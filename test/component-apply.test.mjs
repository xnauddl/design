// B.111 8단계 적용 순수 계산 — docs/component-system/generator.md §3.6 · §8.1 · §8.4(applyplan.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  nestedOf, rowExclude, applyCounts, addRows, mergeChecks, toggleApplyRow, autoOption, hintSig,
  applySummary, revertTargets, recoveryKind, parseJournal, putJournal, dropJournal,
  createApplyStore, cgApplyKey, APPLY_KEEP_MS,
} from '../dist/pure.mjs';

const row = (nodeId, anc = [], o = {}) => ({ nodeId, name: nodeId, anc, unitId: 'u', combo: '', label: 'L', ex: null, options: [], source: 'gen', on: true, ...o });

test('안쪽 대상 — 켠 줄의 자손은 nested · 가장 바깥 켠 줄만 · 상위를 끄면 돌아옴', () => {
  const rows = [row('bar'), row('btn', ['bar']), row('lbl', ['btn', 'bar'])];
  let n = nestedOf(rows);
  assert.equal(n.get('btn'), 'bar');
  assert.equal(n.get('lbl'), 'bar', '여러 겹이면 가장 바깥');
  assert.equal(rowExclude(rows[1], n), 'nested');
  assert.deepEqual(applyCounts(rows), { a: 1, x: 2, run: [rows[0]] });
  const off = toggleApplyRow(rows, 'bar');
  n = nestedOf(off);
  assert.equal(n.has('btn'), false, '상위를 끄면 다시 켤 수 있음');
  assert.equal(n.get('lbl'), 'btn');
  assert.equal(applyCounts(off).a, 1);
});

test('안쪽 대상 — 상위가 다른 사유로 제외면 nested 아님', () => {
  const rows = [row('bar', [], { ex: 'locked' }), row('btn', ['bar'])];
  assert.equal(nestedOf(rows).size, 0);
  assert.equal(applyCounts(rows).a, 1);
});

test('제외 줄은 체크가 바뀌지 않음 · 넣기는 이미 있는 노드 건너뜀 · 다시 검사는 체크 · 출처 유지', () => {
  const rows = [row('a', [], { ex: 'hidden' }), row('b')];
  assert.equal(toggleApplyRow(rows, 'a')[0].on, true);
  assert.equal(toggleApplyRow(rows, 'b')[1].on, false);
  const r = addRows(rows, [row('b'), row('c', [], { source: 'selection' })]);
  assert.equal(r.added, 1);
  assert.deepEqual(r.rows.map((x) => x.nodeId), ['a', 'b', 'c']);
  const m = mergeChecks([{ ...rows[1], on: false, source: 'manual' }], [{ nodeId: 'b', name: 'B2', anc: [], unitId: 'v', combo: 'x', label: 'V', ex: 'structure', options: [] }]);
  assert.equal(m[0].on, false);
  assert.equal(m[0].source, 'manual');
  assert.equal(m[0].ex, 'structure');
  assert.equal(m[0].name, 'B2');
});

test('자동 조합 — ⓐ 생성 원본 → ⓑ 힌트 → ⓒ 첫 단위 기본 → 첫 맞는 것', () => {
  const o = (unitId, combo, isDefault = false, own = false) => ({ unitId, combo, label: `${unitId}:${combo}`, isDefault, own });
  const opts = [o('s1', 'a'), o('s1', 'b', true), o('s2', 'x', true)];
  assert.equal(autoOption([...opts, o('s2', 'y', false, true)]).combo, 'y');
  assert.equal(autoOption(opts, { unitId: 's2', combo: 'x' }).combo, 'x');
  assert.equal(autoOption(opts, { unitId: 's9', combo: 'x' }).combo, 'b', '힌트가 맞지 않으면 ⓒ');
  assert.equal(autoOption([o('s1', 'a'), o('s1', 'c')]).combo, 'a', '기본이 맞지 않으면 그 Set의 첫 것');
  assert.equal(autoOption([]), null);
  assert.equal(hintSig([{ nodeId: '2', combo: 'b' }, { nodeId: '1', combo: 'a' }]), '1=a|2=b');
});

test('결과 — 실패 → 취소 → 성공 · 0 칸 · 꼴 · 되돌릴 대상(성공 + 기록 저장 실패 + 복구 필요)', () => {
  const t = (name, state, o = {}) => ({ originalId: name, instanceId: 'i', name, state, originalVisible: true, ...o });
  const s = applySummary([t('A', 'done'), t('B', 'canceled', { error: 'cancel' }), t('C', 'failed', { error: 'kept' }), t('D', 'failed', { error: 'save', hiddenLeft: true }), t('E', 'restore', { error: 'restore' })]);
  assert.equal(s.form, 'partial');
  assert.deepEqual([s.ok, s.cancel, s.fail], [1, 1, 3]);
  assert.deepEqual(s.lines.map((l) => `${l.name}:${l.kind}:${l.reason ?? ''}`), ['C:fail:kept', 'D:fail:save', 'E:fail:restore', 'B:cancel:cancel', 'A:ok:']);
  assert.equal(s.revertable, 3, 'Instance가 남은 대상 — done · save · restore');
  assert.equal(applySummary([t('E', 'restore', { error: 'restore' })]).revertable, 1, '실패 꼴이어도 되돌릴 대상이 있으면 버튼');
  assert.equal(applySummary([t('A', 'done')]).form, 'done');
  assert.equal(applySummary([t('A', 'failed', { error: 'changed' })]).form, 'failed');
  assert.equal(revertTargets([t('A', 'reverted'), t('D', 'reverted', { hiddenLeft: true })]).length, 0, '이미 되돌린 것은 뺌');
});

test('끝나지 않은 적용 — 상태별 줄 · 기록만 지우기', () => {
  const k = (journal, originalAlive, originalVisible, instanceAlive, mutual = false) => recoveryKind({ journal, originalAlive, originalVisible, instanceAlive, mutual });
  assert.equal(k('placed', true, true, true), 'instOnly');
  assert.equal(k('linked', true, true, true, true), 'instOnly');
  assert.equal(k('hidden', true, false, true, true), 'hiddenUnchecked');
  assert.equal(k('hidden', true, false, false), 'manual');
  assert.equal(k('placed', false, true, true), 'drop', '원본이 없으면 기록만');
  assert.equal(k('hidden', true, true, false), 'drop', '되돌렸는데 기록만 남음');
  assert.equal(k(null, true, true, true, false), 'instOnly', '기록 없는 Instance · 상호 아님');
  assert.equal(k(null, true, true, true, true), 'none', '상호 기록이 맞으면 끝난 적용');
  assert.equal(k(null, true, false, true, false), 'manual', '원본 숨김 · 기록 없음');
});

test('journal — 읽기 · 넣기(같은 원본은 바꿈) · 빼기 · 망가진 글', () => {
  const e = (id, state) => ({ runId: 'r', originalId: id, instanceId: null, state, originalVisible: true, name: id });
  let j = putJournal([], e('a', 'started'));
  j = putJournal(j, e('a', 'placed'));
  j = putJournal(j, e('b', 'started'));
  assert.deepEqual(j.map((x) => `${x.originalId}:${x.state}`), ['a:placed', 'b:started']);
  assert.deepEqual(dropJournal(j, 'a').map((x) => x.originalId), ['b']);
  assert.deepEqual(parseJournal(JSON.stringify(j)), j);
  assert.deepEqual(parseJournal('{oops'), []);
  assert.deepEqual(parseJournal(''), []);
});

test('적용 기록 — 저장 · 목록 · 끝난 기록만 30일 뒤 지움', async () => {
  const m = new Map();
  const kv = { getAsync: async (k) => structuredClone(m.get(k)), setAsync: async (k, v) => { m.set(k, structuredClone(v)); }, deleteAsync: async (k) => { m.delete(k); }, keysAsync: async () => [...m.keys()] };
  let now = 1000;
  const st = createApplyStore(kv, () => now);
  const rec = (id, state) => ({ v: 1, applyRunId: id, generationRunId: 'g', fileName: 'F', startedAt: now, savedAt: now, state, targets: [] });
  await st.save(rec('a1', 'done'));
  await st.save(rec('a2', 'running'));
  assert.ok(m.has(cgApplyKey('F', 'a1')));
  assert.equal((await st.list('F')).length, 2);
  now += APPLY_KEEP_MS + 1;
  await st.prune('F');
  assert.deepEqual((await st.list('F')).map((r) => r.applyRunId), ['a2'], 'running은 남김');
});
