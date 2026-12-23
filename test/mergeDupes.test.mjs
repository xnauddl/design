/* Merge duplicates 계획(ia-v4 §4.13 — B.143) — 같은 값의 기준 · 남길 것 · 건너뜀 · 수 · 순서. dist/pure.mjs(npm test가 먼저 빌드). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { varGroupKey, styleGroupKey, normColors, groupByKey, defaultKeep, keepOf, skipWhy, removeLayerIds, mergeSums, sortGroups, splitGroups } from '../dist/pure.mjs';

const c = (hex, alpha = 1) => ({ color: { hex, alpha } });
const v = (id, values, o = {}) => ({ id, name: id, collectionId: 'C1', type: 'COLOR', values, ...o });
const keyOfVars = (list) => groupByKey(list, varGroupKey).map((g) => g.items.map((x) => x.id));
const mem = (id, uses, o = {}) => ({ id, name: id, uses, layerIds: [], why: [], ...o });
const grp = (key, members, o = {}) => ({ key, tab: 'vars', kind: 'color', label: key, order: 0, members, ...o });

test('MG-D10 — 모드 하나라도 다르면 중복 아님', () => {
  assert.deepEqual(keyOfVars([v('a', [c('#3B82F6'), c('#111111')]), v('b', [c('#3B82F6'), c('#111112')])]), []);
  assert.deepEqual(keyOfVars([v('a', [c('#3B82F6'), c('#111111')]), v('b', [c('#3b82f6'), c('#111111')])]), [['a', 'b']]);
});

test('MG-D11 — 별칭은 같은 대상일 때만 같다 · 별칭과 직접 값은 다르다', () => {
  assert.deepEqual(keyOfVars([v('a', [{ alias: 'X' }]), v('b', [{ alias: 'X' }])]), [['a', 'b']]);
  assert.deepEqual(keyOfVars([v('a', [{ alias: 'X' }]), v('b', [{ alias: 'Y' }])]), []);
  assert.deepEqual(keyOfVars([v('a', [{ alias: 'X' }]), v('b', [c('#3B82F6')])]), []);
});

test('MG-P2 — 숫자 · 투명도는 소수 둘째 자리까지 같으면 같다', () => {
  const n = (id, x) => v(id, [{ num: x }], { type: 'FLOAT' });
  assert.deepEqual(keyOfVars([n('a', 16), n('b', 16.004)]), [['a', 'b']]);
  assert.deepEqual(keyOfVars([n('a', 16), n('b', 16.02)]), []);
  assert.deepEqual(keyOfVars([v('a', [c('#000000', 0.5)]), v('b', [c('#000000', 0.504)])]), [['a', 'b']]);
});

test('MG-D3 — 컬렉션 · 타입이 다르면 묶지 않음 · 값 못 읽은 모드는 빠짐', () => {
  assert.deepEqual(keyOfVars([v('a', [c('#FFFFFF')]), v('b', [c('#FFFFFF')], { collectionId: 'C2' })]), []);
  assert.deepEqual(keyOfVars([v('a', [{ str: '16' }], { type: 'STRING' }), v('b', [{ num: 16 }], { type: 'FLOAT' })]), []);
  assert.equal(varGroupKey(v('a', [c('#FFFFFF'), null])), null);
  assert.deepEqual(keyOfVars([v('a', [{ str: 'Inter' }], { type: 'STRING' }), v('b', [{ str: 'inter' }], { type: 'STRING' })]), []);
});

test('MG-D12 — 효과 목록 전체(순서 · 보임 포함)가 같을 때만', () => {
  const hex = ({ r, g, b }) => '#' + [r, g, b].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
  const sh = (o = {}) => ({ type: 'DROP_SHADOW', visible: true, radius: 4, spread: 0, offset: { x: 0, y: 2 }, color: { r: 0, g: 0, b: 0, a: 0.25 }, blendMode: 'NORMAL', ...o });
  const bl = { type: 'LAYER_BLUR', visible: true, radius: 8 };
  const k = (effects) => styleGroupKey('effect', normColors(effects, hex));
  assert.equal(k([sh(), bl]), k([sh(), bl]));
  assert.notEqual(k([sh(), bl]), k([bl, sh()]));
  assert.notEqual(k([sh()]), k([sh({ visible: false })]));
  assert.equal(k([sh()]), k([sh({ color: { r: 0, g: 0, b: 0, a: 0.251 } })]));
  assert.notEqual(k([sh()]), k([sh(), bl]));
});

test('MG-P5 — 남길 것 기본 = 쓰임 큰 것, 같으면 이름 순 · 기억은 묶음에 있을 때만', () => {
  const g = grp('k', [mem('b', 3), mem('a', 3), mem('c', 1)]);
  assert.equal(defaultKeep(g.members), 'a');
  assert.equal(defaultKeep([mem('x', 1), mem('y', 9)]), 'y');
  assert.equal(keepOf(g, 'c'), 'c');
  assert.equal(keepOf(g, 'zzz'), 'a');
});

test('MG-P6 — 건너뜀 이유는 지울 것 쪽만 본다', () => {
  const g = grp('k', [mem('keep', 10, { why: ['proto'] }), mem('rm', 2)]);
  assert.equal(skipWhy(g, 'keep'), null);
  assert.equal(skipWhy(g, 'rm'), 'proto');
  const g2 = grp('k2', [mem('a', 1, { why: ['ext', 'gradient'] }), mem('b', 1)]);
  assert.equal(skipWhy(g2, 'b'), 'gradient');
});

test('아래 줄 수 · 고르기 레이어 · 순서', () => {
  const g1 = grp('g1', [mem('a', 10, { layerIds: ['n1'] }), mem('b', 4, { layerIds: ['n2', 'n3'] }), mem('c', 2, { layerIds: ['n3'] })]);
  const g2 = grp('g2', [mem('d', 5), mem('e', 9)], { order: 1 });
  const keep = (g) => defaultKeep(g.members);
  assert.deepEqual(mergeSums([g1, g2], () => true, keep), { g: 2, r: 3, l: 11 });
  assert.deepEqual(mergeSums([g1, g2], (g) => g.key === 'g1', keep), { g: 1, r: 2, l: 6 });
  assert.deepEqual(removeLayerIds(g1, 'a'), ['n2', 'n3']);
  const g0 = grp('g0', [mem('x', 1), mem('y', 50)]);
  assert.deepEqual(sortGroups([g2, g0, g1], keep).map((g) => g.key), ['g1', 'g0', 'g2']);
  const gs = grp('gs', [mem('p', 1), mem('q', 1, { why: ['prop'] })]);
  const sp = splitGroups([gs, g1], keep);
  assert.deepEqual(sp.open.map((g) => g.key), ['g1']);
  assert.deepEqual(sp.skipped.map((g) => g.key), ['gs']);
});
