// B.149 선택 읽기 빠르게(ia-v4 §7 "읽기 속도" SP-D2 · SP-D3 · SP-D4 · SP-D5) — 결과는 그대로, 다시 묻지 않기만.
import { test } from 'node:test';
import assert from 'node:assert/strict';

let fontCalls = 0;
let fontMode = 'ok';
const varCalls = [];
const vars = { r: { remote: true }, d: { remote: false } }; // n → null · e → 오류
globalThis.figma = {
  loadFontAsync: () => { fontCalls++; return fontMode === 'ok' ? Promise.resolve() : Promise.reject(new Error('missing')); },
  variables: {
    getVariableByIdAsync: (id) => { varCalls.push(id); return id === 'e' ? Promise.reject(new Error('boom')) : Promise.resolve(vars[id] ?? null); },
  },
};
const { loadFontWithin, resetFontWait, remoteFlags, resetRemoteMemo, rememberedRemote, modeComboOf, nearestExplicitModes } = await import('../dist/figma-lib.mjs');
const { createSharedRead } = await import('../dist/pure.mjs');

test('SP-D3 걷기(memo)에서 불러온 글꼴은 다시 부르지 않음 · 쓰기 길(memo 없음)은 매번', async () => {
  const f = { family: 'Inter', style: 'Regular' };
  fontCalls = 0;
  await loadFontWithin(f, 500, true);
  await loadFontWithin(f, 500, true);
  assert.equal(fontCalls, 1);
  await loadFontWithin(f, 500);
  await loadFontWithin(f, 500);
  assert.equal(fontCalls, 3);
});

test('SP-D3 실패한 글꼴은 기억하지 않음 · resetFontWait 뒤에도 불러온 기억은 남음', async () => {
  const g = { family: 'Gone', style: 'Bold' };
  fontMode = 'fail';
  fontCalls = 0;
  await assert.rejects(loadFontWithin(g, 500, true), /missing/);
  await assert.rejects(loadFontWithin(g, 500, true), /missing/);
  assert.equal(fontCalls, 2);
  fontMode = 'ok';
  const h = { family: 'Kept', style: 'Medium' };
  await loadFontWithin(h, 500, true);
  resetFontWait();
  fontCalls = 0;
  await loadFontWithin(h, 500, true);
  assert.equal(fontCalls, 0);
});

test('SP-D2 원격 · 잔상은 기억, null · 오류는 기억 안 함 · 지우면 다시 물음', async () => {
  varCalls.length = 0;
  const a = await remoteFlags(['r', 'd', 'n', 'e']);
  assert.deepEqual([...a], [['r', true], ['d', false], ['n', null], ['e', null]]);
  assert.deepEqual(varCalls.sort(), ['d', 'e', 'n', 'r']);
  assert.equal(rememberedRemote('r'), true);
  assert.equal(rememberedRemote('d'), false);
  assert.equal(rememberedRemote('n'), undefined);
  varCalls.length = 0;
  const b = await remoteFlags(['r', 'd', 'n', 'e']);
  assert.deepEqual([...b], [['r', true], ['d', false], ['n', null], ['e', null]]);
  assert.deepEqual(varCalls.sort(), ['e', 'n']);
  resetRemoteMemo();
  varCalls.length = 0;
  await remoteFlags(['r']);
  assert.deepEqual(varCalls, ['r']);
});

// 모드 트리: page(P) › frame(F: c1=dark) › group(G: c1=light(기본), c2=x(없는 모드)) › rect(R) · 다른 가지 F › text(T)
const cols = [
  { id: 'c1', defaultModeId: 'light', modes: [{ modeId: 'light' }, { modeId: 'dark' }] },
  { id: 'c2', defaultModeId: 'a', modes: [{ modeId: 'a' }, { modeId: 'b' }] },
  { id: 'c3', defaultModeId: 'p', modes: [{ modeId: 'p' }, { modeId: 'q' }] },
];
const node = (id, type, explicit, parent, resolved = {}) => ({ id, type, parent, explicitVariableModes: explicit, resolvedVariableModes: resolved });
const P = node('P', 'PAGE', { c3: 'q' }, null);
const F = node('F', 'FRAME', { c1: 'dark' }, P);
const G = node('G', 'GROUP', { c1: 'light', c2: 'x' }, F);
const R = node('R', 'RECTANGLE', {}, G);
const T = node('T', 'TEXT', { c2: 'b' }, F, { c3: 'p' });
const U = node('U', 'FRAME', {}, R); // 메인 단위 루트처럼 부모를 걷지 않은 레이어도 같은 값

test('SP-D5 부모에게서 이어받은 모드 = 옛 계산(기본 모드 explicit · 없는 모드 · resolved 먼저 · 순서 무관)', () => {
  for (const order of [[R, T, U, G, F], [U, F, G, T, R]]) {
    const memo = new Map();
    for (const n of order) assert.deepEqual(modeComboOf(n, cols, memo), modeComboOf(n, cols), n.id);
  }
  assert.deepEqual(modeComboOf(R, cols), { c3: 'q' }); // G의 c1=light(기본)에서 멈춤 · c2=x는 없는 모드라 빠짐
  assert.deepEqual(modeComboOf(T, cols), { c1: 'dark', c2: 'b' }); // c3는 resolved(p = 기본)가 먼저
  assert.deepEqual(nearestExplicitModes(R, new Map()), { c3: 'q', c1: 'light', c2: 'x' });
});

test('SP-D4 같은 reqId + nodeIds만 메인 모으기를 함께 씀 · 순서 무관 · 둘 다 받으면 버림', async () => {
  let n = 0;
  const shared = createSharedRead(async (x) => ({ n: ++n, x }));
  const a1 = await shared(1, ['a'], 'pts', 's');
  const a2 = await shared(1, ['a'], 'find', 's');
  assert.equal(a1, a2);
  assert.equal(n, 1);
  const b1 = await shared(2, ['a'], 'find', 's'); // 찾기가 먼저 와도
  const b2 = await shared(2, ['a'], 'pts', 's');
  assert.equal(b1, b2);
  assert.equal(n, 2);
  await shared(3, ['a'], 'pts', 's');
  await shared(3, ['b'], 'find', 's'); // nodeIds가 다르면 따로
  assert.equal(n, 4);
  await shared(4, ['a'], 'pts', 's'); // 마법사처럼 미리보기만 — 다음 reqId가 오면 버려짐
  await shared(5, ['a'], 'find', 's');
  assert.equal(n, 6);
  await shared(undefined, ['a'], 'pts', 's');
  await shared(undefined, ['a'], 'find', 's'); // reqId 없음 — 나누지 않음
  assert.equal(n, 8);
});
