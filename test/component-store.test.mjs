// Component Generator 분석 · 계획 기록(docs/component-system/generator.md §3.2 ⑧ · §4.6 — B.107b).
// clientStorage 목으로 저장 · 불러오기 · 대조 · 공간 부족 · 쓰기 줄을 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCgStore, cgAnalysisKey, cgPlanKey, cgFilePrefix, cgAnalysisVersion, isSavedAnalysis, isSavedPlan, cgFrameMatches,
} from '../dist/pure.mjs';

/** clientStorage 목 — fail(key)가 참이면 setAsync 실패, cap = 저장할 수 있는 항목 수(공간 부족 흉내). */
function kv({ fail = () => false, cap = Infinity, delay = 0 } = {}) {
  const m = new Map();
  const log = [];
  return {
    m, log,
    async getAsync(k) { return m.has(k) ? structuredClone(m.get(k)) : undefined; },
    async setAsync(k, v) {
      if (delay) await new Promise((r) => setTimeout(r, delay));
      if (fail(k)) throw new Error('quota');
      if (!m.has(k) && m.size >= cap) throw new Error('quota');
      m.set(k, structuredClone(v)); log.push(['set', k]);
    },
    async deleteAsync(k) { m.delete(k); log.push(['del', k]); },
    async keysAsync() { return [...m.keys()]; },
  };
}
const snap = (rootId = '1:2', takenAt = 100, name = 'Components', w = 1200, h = 860) => ({
  rootId, takenAt, varNames: {},
  nodes: [{ path: [], id: rootId, name, type: 'FRAME', visible: true, size: { w, h }, bound: {}, insideInstance: false }],
});
const analysis = { status: 'complete', candidates: [], groups: [], singles: [], props: { texts: [], booleans: [], swaps: [], imageBlocked: [] }, instances: [] };
const plan = (version = 0, picks = []) => ({ drafts: [], pickSets: {}, pickSingles: picks, version });
const live = (name = 'Components', w = 1200, h = 860, type = 'FRAME') => async () => ({ type, name, width: w, height: h });

test('열쇠 — 파일 이름은 인코딩 · 분석 버전 = rootId@takenAt', () => {
  assert.equal(cgFilePrefix('a/b c'), 'cg.saved/a%2Fb%20c/');
  assert.equal(cgAnalysisKey('F', '1:2'), 'cg.saved/F/1:2/analysis');
  assert.equal(cgPlanKey('F', '1:2'), 'cg.saved/F/1:2/plan');
  assert.equal(cgAnalysisVersion(snap()), '1:2@100');
});

test('분석 저장 — 빈 계획 → 분석 순서 · 버전을 돌려줌 · 불러오면 같은 것', async () => {
  const s = kv();
  const st = createCgStore(s, () => 5);
  const v = await st.saveAnalysis('F', snap(), analysis, plan());
  assert.equal(v, '1:2@100');
  assert.deepEqual(s.log.map((x) => x[1]), [cgPlanKey('F', '1:2'), cgAnalysisKey('F', '1:2')]);
  const st2 = createCgStore(s); // 다시 열기
  assert.equal(st2.current(), null);
  const l = await st2.load('F', live());
  assert.equal(l.analysisVersion, v);
  assert.deepEqual(l.plan, plan());
  assert.equal(st2.current(), v, '불러오면 계획을 쓸 버전을 맞춤');
  assert.equal(await st2.savePlan('F', '1:2', v, plan(1, ['a'])), 'ok');
  assert.deepEqual((await createCgStore(s).load('F', live())).plan, plan(1, ['a']));
});

test('분석 저장 실패(어느 쪽이든) → cg.err.save · 버전 그대로', async () => {
  for (const which of ['/plan', '/analysis']) {
    const s = kv({ fail: (k) => k.endsWith(which) });
    const st = createCgStore(s);
    await assert.rejects(st.saveAnalysis('F', snap(), analysis, plan()), /cg\.err\.save/);
    assert.equal(st.current(), null);
    assert.equal(await createCgStore(s).load('F', live()), null, '새 분석이 저장소에 남지 않음');
  }
});

test('반만 저장(계획만 써짐) — 같은 Frame이면 앞 분석을 빈 계획으로', async () => {
  let failA = false;
  const s = kv({ fail: (k) => failA && k.endsWith('/analysis') });
  const st = createCgStore(s);
  const v1 = await st.saveAnalysis('F', snap('1:2', 100), analysis, plan());
  await st.savePlan('F', '1:2', v1, plan(2, ['x']));
  failA = true;
  await assert.rejects(st.saveAnalysis('F', snap('1:2', 200), analysis, plan()));
  const l = await createCgStore(s).load('F', live());
  assert.equal(l.analysisVersion, v1);
  assert.equal(l.plan, undefined, '계획 버전이 달라 쓰지 않음 → 빈 계획');
});

test('반만 저장 — 다른 Frame이면 짝 없는 계획은 불러오지 않고 앞 Frame을 불러옴', async () => {
  let failA = false;
  const s = kv({ fail: (k) => failA && k.endsWith('/analysis') });
  const st = createCgStore(s);
  const v1 = await st.saveAnalysis('F', snap('1:2', 100), analysis, plan());
  failA = true;
  await assert.rejects(st.saveAnalysis('F', snap('9:9', 200, 'Other'), analysis, plan()));
  const l = await createCgStore(s).load('F', live());
  assert.equal(l.analysisVersion, v1);
});

test('다른 Frame 분석 성공 → 같은 파일 이름의 앞 Frame 기록 지움 · 다른 파일은 그대로', async () => {
  const s = kv();
  const st = createCgStore(s);
  await st.saveAnalysis('F', snap('1:2'), analysis, plan());
  await st.saveAnalysis('G', snap('1:2'), analysis, plan());
  await st.saveAnalysis('F', snap('3:4', 300, 'B'), analysis, plan());
  const keys = [...s.m.keys()].sort();
  assert.deepEqual(keys, [cgAnalysisKey('F', '3:4'), cgAnalysisKey('G', '1:2'), cgPlanKey('F', '3:4'), cgPlanKey('G', '1:2')].sort());
});

test('같은 이름 기록이 둘이면 savedAt이 가장 최근인 것', async () => {
  const s = kv();
  s.m.set(cgAnalysisKey('F', '1:2'), { v: 1, fileName: 'F', analysisVersion: '1:2@1', savedAt: 1, snapshot: snap('1:2', 1), analysis });
  s.m.set(cgAnalysisKey('F', '5:5'), { v: 1, fileName: 'F', analysisVersion: '5:5@2', savedAt: 9, snapshot: snap('5:5', 2), analysis });
  const l = await createCgStore(s).load('F', live());
  assert.equal(l.analysisVersion, '5:5@2');
});

test('같은 이름의 다른 파일은 같은 파일로 봄(CG7b-D6 한계)', async () => {
  const s = kv();
  await createCgStore(s).saveAnalysis('Untitled', snap('1:2'), analysis, plan());
  await createCgStore(s).saveAnalysis('Untitled', snap('7:7', 1, 'X'), analysis, plan()); // 다른 파일에서
  assert.equal(s.m.has(cgAnalysisKey('Untitled', '1:2')), false, '한쪽 분석이 다른 쪽 기록을 지움');
});

test('Frame 대조 — FRAME · 이름 · 반올림 크기가 같을 때만 불러옴', async () => {
  const s = kv();
  await createCgStore(s).saveAnalysis('F', snap('1:2', 1, 'Components', 1200, 860), analysis, plan());
  assert.ok(await createCgStore(s).load('F', live('Components', 1200.4, 859.6)));
  assert.equal(await createCgStore(s).load('F', live('Renamed')), null);
  assert.equal(await createCgStore(s).load('F', live('Components', 1201, 860)), null);
  assert.equal(await createCgStore(s).load('F', live('Components', 1200, 860, 'GROUP')), null);
  assert.equal(await createCgStore(s).load('F', async () => null), null, 'Frame 없음');
  assert.ok(s.m.has(cgAnalysisKey('F', '1:2')), '안 불러와도 기록은 지우지 않음');
  assert.equal(await createCgStore(s).load('Other', live()), null, '파일 이름이 다르면 못 찾음');
});

test('형식이 맞지 않는 기록은 불러오지 않음', async () => {
  const s = kv();
  s.m.set(cgAnalysisKey('F', '1:2'), { v: 2, fileName: 'F', analysisVersion: 'x', savedAt: 1, snapshot: snap(), analysis });
  assert.equal(await createCgStore(s).load('F', live()), null);
  assert.equal(isSavedAnalysis({ v: 1 }), false);
  assert.equal(isSavedPlan({ v: 1, analysisVersion: 'a', planVersion: 0, plan: { drafts: [] } }), false);
  assert.equal(cgFrameMatches({ snapshot: snap() }, null), false);
});

test('계획 저장 — 버전이 다르면 버림 · 실패는 cg.err.planSave', async () => {
  let fail = false;
  const s = kv({ fail: (k) => fail && k.endsWith('/plan') });
  const st = createCgStore(s);
  assert.equal(await st.savePlan('F', '1:2', 'x', plan()), 'stale', '분석 전');
  const v = await st.saveAnalysis('F', snap(), analysis, plan());
  assert.equal(await st.savePlan('F', '1:2', 'old', plan(1)), 'stale');
  fail = true;
  await assert.rejects(st.savePlan('F', '1:2', v, plan(1)), /cg\.err\.planSave/);
});

test('쓰기 줄 — 받은 순서대로 쓰고 마지막 것이 남음 · 지우기는 먼저 받은 쓰기 뒤', async () => {
  const s = kv({ delay: 2 });
  const st = createCgStore(s);
  const v = await st.saveAnalysis('F', snap(), analysis, plan());
  const a = st.savePlan('F', '1:2', v, plan(1, ['a']));
  const b = st.savePlan('F', '1:2', v, plan(2, ['b']));
  const c = st.clearPlans('F');
  await Promise.all([a, b, c]);
  assert.equal(s.m.has(cgPlanKey('F', '1:2')), false, '지운 계획이 늦게 다시 써지지 않음');
  await st.savePlan('F', '1:2', v, plan(3, ['c']));
  const d = st.savePlan('F', '1:2', v, plan(4, ['d']));
  await d;
  assert.deepEqual(s.m.get(cgPlanKey('F', '1:2')).plan.pickSingles, ['d']);
});

test('clearPlans — 이 파일 이름의 계획만 지움 · 분석은 남아 빈 계획으로 불러옴', async () => {
  const s = kv();
  const st = createCgStore(s);
  const v = await st.saveAnalysis('F', snap(), analysis, plan());
  await st.savePlan('F', '1:2', v, plan(1, ['a']));
  await createCgStore(s).saveAnalysis('G', snap(), analysis, plan());
  await st.clearPlans('F');
  const l = await createCgStore(s).load('F', live());
  assert.equal(l.plan, undefined);
  assert.ok(s.m.has(cgPlanKey('G', '1:2')));
});

test('공간 부족 — 다른 파일 기록을 오래된 것부터 지우고 다시 · 지금 파일은 지우지 않음', async () => {
  const s = kv({ cap: 4 });
  let t = 0;
  const st = createCgStore(s, () => ++t);
  await st.saveAnalysis('A', snap(), analysis, plan()); // savedAt 1
  await st.saveAnalysis('B', snap(), analysis, plan()); // savedAt 2 — 이제 4칸 가득
  await st.saveAnalysis('C', snap(), analysis, plan()); // A부터 지움
  assert.equal(s.m.has(cgAnalysisKey('A', '1:2')), false);
  assert.ok(s.m.has(cgAnalysisKey('B', '1:2')));
  assert.ok(s.m.has(cgAnalysisKey('C', '1:2')));
  const tight = kv({ cap: 1 });
  await assert.rejects(createCgStore(tight).saveAnalysis('C', snap(), analysis, plan()), /cg\.err\.save/, '지울 것이 없으면 실패');
});

test('B.158 FX-D3 · B.159 ⑨ — 규칙 버전 4: rules 3(B.158 빌드) · 2로 저장된 분석은 stale(저절로 다시 분석) · 새 저장은 rules 4', async () => {
  const s = kv();
  await createCgStore(s, () => 5).saveAnalysis('F', snap(), analysis, plan());
  assert.equal(s.m.get(cgAnalysisKey('F', '1:2')).rules, 4);
  assert.equal((await createCgStore(s).load('F', live())).stale, undefined);
  s.m.get(cgAnalysisKey('F', '1:2')).rules = 3;
  assert.equal((await createCgStore(s).load('F', live())).stale, true);
  s.m.get(cgAnalysisKey('F', '1:2')).rules = 2;
  assert.equal((await createCgStore(s).load('F', live())).stale, true);
});
