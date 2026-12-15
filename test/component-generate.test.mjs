// Component Generator 7단계 생성 승인 · 기록(docs/component-system/generator.md §3.3 · §4.5 · §5.3 — B.108 · CG8-D1–D6).
// 의존(전이 닫힘 · 고정점) · 강제 표시 · 받지 않은 Set 멤버(Q1) · 필요 조합 자동 포함(Q2) · 체크(Q3) · 순환 보류(Q5) · 실행 순서 · 기록.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSnapshot, initPlan, takeDraft, buildApprovePlan, initChecks, toggleCheck, approveSummary, finalizeApproval,
  runOrder, variantName, depClosure, genResultSummary, genProgressOf, createGenStore, cgGenKey, GEN_KEEP_MS,
} from '../dist/pure.mjs';

/** 스냅샷 — spec: [깊이, 이름, 종류](component-plan.test.mjs와 같은 꼴, 줄임). */
function snap(spec) {
  const nodes = [];
  const stack = [];
  const cc = new Map();
  for (const [depth, name, type] of spec) {
    let path;
    if (depth === 0) path = [];
    else {
      const parent = stack[depth - 1];
      const k = parent.join('.');
      const i = cc.get(k) ?? 0;
      cc.set(k, i + 1);
      path = [...parent, i];
    }
    stack[depth] = path;
    stack.length = depth + 1;
    nodes.push({
      path, id: `n${nodes.length}`, name, type, visible: true, size: { w: 100, h: 40 },
      ...(type === 'TEXT' ? { text: { characters: name, mixed: false } } : {}),
      bound: {}, insideInstance: false,
    });
  }
  return { rootId: 'n0', takenAt: 0, nodes, varNames: {} };
}

/* Card(안에 Icon) · Panel(안에 Icon) — 단일 후보 넷. */
const S1 = snap([[0, 'Root', 'FRAME'], [1, 'Card / Main', 'FRAME'], [2, 'Icon / Close', 'FRAME'], [3, 'G', 'VECTOR'], [2, 'Title', 'TEXT'], [1, 'Panel / Main', 'FRAME'], [2, 'Icon / Star', 'FRAME'], [3, 'G', 'VECTOR']]);
const A1 = analyzeSnapshot(S1);
/* Bar 안에 Button Set 후보(Small · Large). */
const S2 = snap([[0, 'Root', 'FRAME'], [1, 'Bar / Main', 'FRAME'], [2, 'Button / Small', 'FRAME'], [3, 'Label', 'TEXT'], [2, 'Button / Large', 'FRAME'], [3, 'Label', 'TEXT']]);
const A2 = analyzeSnapshot(S2);
const SET = 'set:0.0|0.1';

test('고른 부모의 안쪽 후보는 강제 의존으로 승인 목록에 나온다(APPROVAL-010 · 1회차 6 A)', () => {
  const p = { ...initPlan(S1, A1), pickSingles: ['0'] };
  const ap = buildApprovePlan(A1, p, 'v1');
  assert.deepEqual(ap.picked, ['single:0']);
  assert.deepEqual(ap.forced, ['single:0.0']);
  assert.deepEqual(ap.plan.units.find((u) => u.id === 'single:0').dependsOn, ['single:0.0']);
  assert.deepEqual(ap.plan.units.find((u) => u.id === 'single:0').links, [{ combo: '', path: [0], unit: 'single:0.0', childCombo: '' }]);
  assert.deepEqual(ap.held, []);
});

test('받지 않은 Set 멤버는 의존이 아니다 — 보통 레이어로 남김(Q1 A)', () => {
  const p = { ...initPlan(S2, A2), pickSingles: ['0'] };
  const ap = buildApprovePlan(A2, p, 'v1');
  assert.deepEqual(ap.plan.units.map((u) => [u.id, u.dependsOn]), [['single:0', []]]);
  assert.deepEqual(ap.forced, []);
});

test('받은 Set 멤버는 의존 · 4단계에서 안 고른 필요 조합은 자동 포함(Q2 A)', () => {
  const p = { ...takeDraft(initPlan(S2, A2), '0.0|0.1'), pickSingles: ['0'], pickSets: {} };
  const ap = buildApprovePlan(A2, p, 'v1');
  assert.deepEqual(ap.forced, [SET]);
  const set = ap.plan.units.find((u) => u.id === SET);
  assert.deepEqual(set.variants.selected, ['0', '1']);
  const parent = ap.plan.units.find((u) => u.id === 'single:0');
  assert.deepEqual(parent.dependsOn, [SET]);
  assert.deepEqual(parent.links.map((l) => [l.path, l.childCombo]), [[[0], '0'], [[1], '1']]);
  assert.equal(variantName(set, '1'), 'Size=Large');
});

test('체크 — 고른 단위는 켜짐 · 부모를 켜면 의존도 켜짐 · 켠 부모의 자식은 못 끔(Toast) · 끄면 rejected', () => {
  const p = { ...initPlan(S1, A1), pickSingles: ['0'] };
  const ap = buildApprovePlan(A1, p, 'v1');
  let c = initChecks(ap, null);
  assert.deepEqual(c, { 'single:0': true, 'single:0.0': true });
  const r = toggleCheck(ap, c, 'single:0.0');
  assert.equal(r.blocked, true);
  assert.equal(r.checks['single:0.0'], true);
  c = toggleCheck(ap, c, 'single:0').checks;
  assert.deepEqual(c, { 'single:0': false, 'single:0.0': true });
  c = toggleCheck(ap, c, 'single:0.0').checks;
  assert.deepEqual(approveSummary(ap, c), { k: 0, n: 0 });
  c = toggleCheck(ap, c, 'single:0').checks; // 다시 켜면 자식도 켜짐(전이 닫힘)
  assert.deepEqual(c, { 'single:0': true, 'single:0.0': true });
  const off = toggleCheck(ap, initChecks(ap, { 'single:0': false, 'single:0.0': true }), 'single:0').checks;
  const gp = finalizeApproval(ap, { ...off, 'single:0': false }, 5);
  assert.deepEqual(gp.approval, [{ unitId: 'single:0', state: 'rejected', at: 5 }, { unitId: 'single:0.0', state: 'approved', at: 5 }]);
});

test('다시 그리면 남은 단위 체크는 되살리고, 켠 단위의 의존은 다시 켠다(Q3 · 6회차)', () => {
  const p = { ...initPlan(S1, A1), pickSingles: ['0', '1'] };
  const ap = buildApprovePlan(A1, p, 'v1');
  const c = initChecks(ap, { 'single:0': false, 'single:0.0': false, 'single:1': true, gone: true });
  assert.deepEqual(c, { 'single:0': false, 'single:1': true, 'single:0.0': false, 'single:1.0': true });
  assert.deepEqual(approveSummary(ap, c), { k: 2, n: 2 });
});

test('Set 단위 요약은 조합 수로 센다', () => {
  const p = { ...takeDraft(initPlan(S2, A2), '0.0|0.1'), pickSingles: ['0'], pickSets: {} };
  const ap = buildApprovePlan(A2, p, 'v1');
  assert.deepEqual(approveSummary(ap, initChecks(ap, null)), { k: 2, n: 3 });
});

/** 손으로 만든 계획(순환 · 순서). */
const unit = (id, dependsOn = []) => ({ id, kind: 'single', source: [], properties: [], variants: { total: 1, members: [{ combo: '', candidate: [] }], selected: [''], defaultCombo: '' }, dependsOn });

test('실행 순서 — 승인된 단위만 · 자식 먼저(GEN-011 · 012)', () => {
  const plan = { analysisVersion: 'v', createdAt: 0, units: [unit('a', ['b']), unit('b', ['c']), unit('c'), unit('x')], approval: [
    { unitId: 'a', state: 'approved' }, { unitId: 'b', state: 'approved' }, { unitId: 'c', state: 'approved' }, { unitId: 'x', state: 'rejected' }] };
  assert.deepEqual(runOrder(plan).map((u) => u.id), ['c', 'b', 'a']);
  const ap = { plan, picked: ['a'], forced: ['b', 'c'], held: [], parents: { b: ['a'], c: ['b'] } };
  assert.deepEqual(depClosure(ap, 'a').sort(), ['b', 'c']);
});

test('순환 단위는 보류 — 체크 없음 · 요약 · approval에서 빠짐(Q5 A)', () => {
  const ap = { plan: { analysisVersion: 'v', createdAt: 0, units: [unit('a', ['b']), unit('b', ['a']), unit('c')], approval: [] }, picked: ['a', 'c'], forced: ['b'], held: ['a', 'b'], parents: { a: ['b'], b: ['a'] } };
  const c = initChecks(ap, null);
  assert.deepEqual(c, { c: true });
  assert.deepEqual(toggleCheck(ap, c, 'a'), { checks: c, blocked: false });
  assert.deepEqual(approveSummary(ap, c), { k: 1, n: 1 });
  assert.deepEqual(finalizeApproval(ap, c, 1).approval.map((x) => x.unitId), ['c']);
});

test('결과 요약 · 복구 줄 i/m(6 · 7회차)', () => {
  const units = [
    { unitId: 'a', name: 'A', state: 'done', nodeIds: [] },
    { unitId: 'b', name: 'B', state: 'failed', nodeIds: [], error: 'childFail' },
    { unitId: 'c', name: 'C', state: 'held', nodeIds: [], error: 'changed' },
    { unitId: 'd', name: 'D', state: 'todo', nodeIds: [] },
  ];
  // B.114 CG14-D3 — 사유 없는 todo = 취소(cancelNone) · held = 실패 · 줄 실패 → 취소 → 성공
  assert.deepEqual(genResultSummary({ units }), { ok: 1, cancel: 1, fail: 2, form: 'partial', lines: [
    { name: 'B', kind: 'fail', reason: 'childFail' }, { name: 'C', kind: 'fail', reason: 'changed' },
    { name: 'D', kind: 'cancel', reason: 'cancelNone' }, { name: 'A', kind: 'ok' }] });
  assert.deepEqual(genProgressOf({ units }), { i: 2, m: 3 });
  assert.equal(genResultSummary({ units: [units[0]] }).form, 'done');
  assert.equal(genResultSummary({ units: [units[1]] }).form, 'failed');
});

test('B.112 verify — 실패로 셈 · 줄 순서 실패 → 성공(CG12-D2 · CG14-D3)', () => {
  const units = [{ unitId: 'a', name: 'A', state: 'done', nodeIds: ['1'] }, { unitId: 'b', name: 'B', state: 'failed', nodeIds: [], error: 'verify' }];
  const r = genResultSummary({ units });
  assert.deepEqual([r.ok, r.cancel, r.fail, r.form], [1, 0, 1, 'partial']);
  assert.deepEqual(r.lines.map((l) => [l.name, l.kind, l.reason]), [['B', 'fail', 'verify'], ['A', 'ok', undefined]]);
});

test('B.114 결과 세는 법 — 만들다 만 = 취소 · 기록 저장 실패 = 실패 · 모두 성공 · 취소만(CG14-D2 · D3)', () => {
  const U = (id, state, error) => ({ unitId: id, name: id, state, nodeIds: [], ...(error ? { error } : {}) });
  const mixed = [U('ok1', 'done'), U('half', 'failed', 'cancelHalf'), U('save', 'failed', 'save'), U('none', 'todo', 'cancelNone'), U('ok2', 'done'), U('map', 'held', 'mapChanged'), U('x', 'failed')];
  const r = genResultSummary({ units: mixed });
  assert.deepEqual([r.ok, r.cancel, r.fail, r.form], [2, 2, 3, 'partial']);
  assert.deepEqual(r.lines.map((l) => `${l.kind}:${l.name}:${l.reason ?? ''}`), [
    'fail:save:save', 'fail:map:mapChanged', 'fail:x:error', 'cancel:half:cancelHalf', 'cancel:none:cancelNone', 'ok:ok1:', 'ok:ok2:']);
  const done = genResultSummary({ units: [U('a', 'done'), U('b', 'done')] });
  assert.deepEqual([done.ok, done.cancel, done.fail, done.form, done.lines.map((l) => l.kind).join()], [2, 0, 0, 'done', 'ok,ok']);
  const canc = genResultSummary({ units: [U('a', 'failed', 'cancelHalf'), U('b', 'todo', 'cancelNone')] });
  assert.deepEqual([canc.ok, canc.cancel, canc.fail, canc.form], [0, 2, 0, 'failed']);
});

function memKv() {
  const m = new Map();
  return { m, getAsync: async (k) => m.get(k), setAsync: async (k, v) => { m.set(k, structuredClone(v)); }, deleteAsync: async (k) => { m.delete(k); }, keysAsync: async () => [...m.keys()] };
}
const rec = (runId, o = {}) => ({ v: 1, runId, fileName: 'F/1', startedAt: 1, savedAt: 1, state: 'running', sectionId: 's', sectionName: 'S', pageCreated: false, plan: { analysisVersion: 'v', createdAt: 0, units: [], approval: [] }, units: [], ...o });

test('생성 기록 — 파일별 열쇠 · 목록 · 30일 지난 끝난 기록만 정리(RECOVERY-014 · 015)', async () => {
  const kv = memKv();
  let t = 100;
  const st = createGenStore(kv, () => t);
  await st.save(rec('r1', { startedAt: 1 }));
  await st.save(rec('r2', { startedAt: 2, state: 'done' }));
  await st.save({ ...rec('r3'), fileName: 'Other' });
  assert.ok(kv.m.has(cgGenKey('F/1', 'r1')));
  assert.equal(cgGenKey('F/1', 'r1'), 'cg.gen/F%2F1/r1');
  assert.deepEqual((await st.list('F/1')).map((r) => r.runId), ['r2', 'r1']);
  assert.equal((await st.get('F/1', 'r2')).savedAt, 100);
  t = 100 + GEN_KEEP_MS + 1;
  await st.prune('F/1');
  assert.deepEqual((await st.list('F/1')).map((r) => r.runId), ['r1']); // running은 지우지 않음
  await st.remove('F/1', 'r1');
  assert.equal(await st.get('F/1', 'r1'), null);
});
