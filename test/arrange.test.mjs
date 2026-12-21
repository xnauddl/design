/* Arrange variants 배치 계산(ia-v4 §4.12 — B.130) — dist/pure.mjs(npm test가 먼저 빌드). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  arrangePlan, avAutoAxes, avPick, avAxesValid, avGroupProps, avOrderValues, avSetOk, avCounts,
  avParseUndo, avUndoUsable, avSameIds,
} from '../dist/pure.mjs';

const props = [
  { name: 'Size', values: ['S', 'M'] },
  { name: 'State', values: ['Default', 'Hover', 'Pressed'] },
];
const v = (id, combo, w = 100, h = 40) => ({ id, combo, w, h });
const full = () => {
  const out = [];
  let i = 0;
  for (const s of ['S', 'M']) for (const st of ['Default', 'Hover', 'Pressed']) out.push(v(`v${i++}`, { Size: s, State: st }, s === 'M' ? 120 : 100, s === 'M' ? 48 : 40));
  return out;
};

test('처음 축 — 값 많은 축이 열, 다음이 줄(AV-D4)', () => {
  assert.deepEqual(avAutoAxes(props), { cols: 'State', rows: 'Size' });
  assert.deepEqual(avAutoAxes([{ name: 'A', values: ['x'] }]), { cols: 'A', rows: null });
  assert.deepEqual(avAutoAxes([{ name: 'A', values: ['x', 'y'] }, { name: 'B', values: ['p', 'q'] }]), { cols: 'A', rows: 'B' });
});

test('고르개 — 같은 축을 고르면 서로 바꿈', () => {
  const cur = { cols: 'State', rows: 'Size' };
  assert.deepEqual(avPick(cur, 'cols', 'Size'), { cols: 'Size', rows: 'State' });
  assert.deepEqual(avPick(cur, 'rows', 'State'), { cols: 'Size', rows: 'State' });
  assert.deepEqual(avPick(cur, 'rows', null), { cols: 'State', rows: null });
  assert.deepEqual(avPick({ cols: 'State', rows: null }, 'rows', 'State'), { cols: 'State', rows: null });
  assert.equal(avAxesValid(props, cur), true);
  assert.equal(avAxesValid(props, { cols: 'Gone', rows: null }), false);
  assert.equal(avAxesValid(props, { cols: 'State', rows: 'State' }), false);
});

test('값 순서 — 기본 variant 값이 맨 앞(AV-P7)', () => {
  assert.deepEqual(avOrderValues(props[1], { State: 'Hover' }), ['Hover', 'Default', 'Pressed']);
  assert.deepEqual(avOrderValues(props[1], undefined), ['Default', 'Hover', 'Pressed']);
});

test('setErrors — 축 없음 · 값 빠짐 · 조합 겹침 · variantProperties null', () => {
  assert.equal(avSetOk(props, full()), true);
  assert.equal(avSetOk([], full()), false);
  assert.equal(avSetOk(props, [{ combo: null }]), false);
  assert.equal(avSetOk(props, [{ combo: { Size: 'S' } }]), false);
  assert.equal(avSetOk(props, [{ combo: { Size: 'S', State: 'Default' } }, { combo: { Size: 'S', State: 'Default' } }]), false);
});

test('칸 세기 · 빈칸', () => {
  const vs = full().slice(0, 5);
  assert.deepEqual(avCounts({ props, variants: vs }, 'State', 'Size'), { cells: 6, empty: 1 });
  const three = [...props, { name: 'Icon', values: ['On', 'Off'] }];
  assert.deepEqual(avGroupProps(three, 'State', 'Size').map((p) => p.name), ['Icon']);
  assert.deepEqual(avCounts({ props: three, variants: vs }, 'State', null), { cells: 12, empty: 7 });
});

test('배치 — 열 폭 = 열 최대 · 줄 높이 = 줄 최대 · PAD/GAP 24', () => {
  const info = { props, variants: full(), defaultId: 'v0' };
  const p = arrangePlan(info, 'State', 'Size');
  // 열 폭 120(M) · 줄 높이 S=40 M=48
  assert.deepEqual(p.pos.v0, [24, 24]);
  assert.deepEqual(p.pos.v1, [24 + 120 + 24, 24]);
  assert.deepEqual(p.pos.v3, [24, 24 + 40 + 24]);
  assert.equal(p.w, 24 + 120 * 3 + 24 * 2 + 24);
  assert.equal(p.h, 24 + 40 + 24 + 48 + 24);
  assert.deepEqual(p.colHeads.map((c) => c.text), ['Default', 'Hover', 'Pressed']);
  assert.equal(p.colHeads[0].y, -24);
  assert.deepEqual(p.rowLabels.map((r) => [r.text, r.y, r.h]), [['S', 24, 40], ['M', 88, 48]]);
  assert.deepEqual(p.groupHeads, []);
  assert.equal(p.empty, 0);
});

test('배치 — 기본 variant 값이 왼쪽 위 · 빈칸은 자리만', () => {
  const vs = full().filter((x) => x.id !== 'v4'); // M/Hover 없음
  const p = arrangePlan({ props, variants: vs, defaultId: 'v4x' }, 'State', 'Size');
  assert.equal(p.empty, 1);
  assert.equal(p.pos.v4, undefined);
  assert.deepEqual(p.pos.v5, [24 + 120 + 24 + 100 + 24, 88]); // Hover 열은 S만 있어 폭 100
  const q = arrangePlan({ props, variants: full(), defaultId: 'v4' }, 'State', 'Size');
  assert.deepEqual(q.pos.v4, [24, 24]); // M/Hover가 왼쪽 위
  assert.deepEqual(q.colHeads.map((c) => c.text), ['Hover', 'Default', 'Pressed']);
});

test('배치 — 묶음은 GROUP_GAP 48 · 머리 글 "축: 값"', () => {
  const three = [{ name: 'Icon', values: ['On', 'Off'] }, ...props];
  const vs = [];
  let i = 0;
  for (const ic of ['On', 'Off']) for (const s of ['S', 'M']) for (const st of ['Default', 'Hover', 'Pressed']) vs.push(v(`g${i++}`, { Icon: ic, Size: s, State: st }));
  const p = arrangePlan({ props: three, variants: vs, defaultId: 'g0' }, 'State', 'Size');
  assert.deepEqual(p.groupHeads.map((g) => g.text), ['Icon: On', 'Icon: Off']);
  const g2y = 24 + 40 + 24 + 40 + 48;
  assert.deepEqual(p.pos.g6, [24, g2y]);
  assert.equal(p.groupHeads[1].y, g2y - 16);
  assert.equal(p.h, g2y + 40 + 24 + 40 + 24);
});

test('배치 — 줄 없음(None)이면 한 줄', () => {
  const p = arrangePlan({ props: [props[1]], variants: full().slice(0, 3).map((x) => ({ ...x, combo: { State: x.combo.State } })), defaultId: '' }, 'State', null);
  assert.deepEqual(p.rowLabels, []);
  assert.equal(p.h, 24 + 40 + 24);
});

test('되돌리기 기록 — 읽기 · 쓸 수 있음 · sig', () => {
  const rec = { v: 1, at: 1, w: 10, h: 10, pos: { a: [0, 0], b: [1, 1] } };
  assert.deepEqual(avParseUndo(JSON.stringify(rec)), rec);
  assert.equal(avParseUndo(''), null);
  assert.equal(avParseUndo('{bad'), null);
  assert.equal(avParseUndo('{"v":2}'), null);
  assert.equal(avUndoUsable(rec, ['b', 'a']), true);
  assert.equal(avUndoUsable(rec, ['a']), false);
  assert.equal(avUndoUsable(rec, ['a', 'c']), false);
  assert.equal(avUndoUsable(null, []), false);
  assert.equal(avSameIds(['a', 'b'], ['b', 'a']), true);
  assert.equal(avSameIds(['a', 'b'], ['a', 'c']), false);
});
