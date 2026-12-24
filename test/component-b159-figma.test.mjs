// B.159 §3.11 ⑥ — 적용: 루트 크기 맞추기(FIXED 축만 resize · HUG · FILL은 sizing) · sizeFree 축은 루트 크기를 비교하지 않음.
import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyBeforeHide, fitRoot, sameVarLinks, copyValues } from '../dist/figma-lib.mjs';

let seq = 0;
class N {
  constructor(type, name = '', w = 100, h = 40, sz = ['FIXED', 'FIXED']) {
    this.id = `${++seq}:0`; this.type = type; this.name = name; this.x = 0; this.y = 0; this.width = w; this.height = h;
    this.visible = true; this.pd = {}; this.parent = null; this.children = [];
    this.layoutSizingHorizontal = sz[0]; this.layoutSizingVertical = sz[1];
  }
  appendChild(c) { this.children.push(c); c.parent = this; return c; }
  resize(w, h) { this.width = w; this.height = h; this.layoutSizingHorizontal = 'FIXED'; this.layoutSizingVertical = 'FIXED'; } // Figma: resize는 두 축을 Fixed로
  setPluginData(k, v) { this.pd[k] = v; }
  getPluginData(k) { return this.pd[k] ?? ''; }
}

test('fitRoot — HUG 가로 + FIXED 세로: 세로만 resize · 가로는 HUG로 남음', () => {
  const o = new N('FRAME', 'Frame 16', 136, 50, ['HUG', 'FIXED']);
  const made = new N('INSTANCE', 'Frame 13', 166, 42, ['HUG', 'FIXED']);
  fitRoot(made, o);
  assert.deepEqual([made.width, made.height, made.layoutSizingHorizontal], [166, 50, 'HUG']);
});

test('fitRoot — 두 축 FIXED면 지금처럼 원본 크기로 resize', () => {
  const o = new N('FRAME', 'Card', 280, 360);
  const made = new N('INSTANCE', 'Card', 300, 340);
  fitRoot(made, o);
  assert.deepEqual([made.width, made.height], [280, 360]);
});

test('verifyBeforeHide — sizeFree w면 루트 폭 차이 통과 · 높이 차이와 채움 차이는 막음', async () => {
  const o = new N('FRAME', 'Frame 16', 136, 42, ['HUG', 'HUG']);
  const i = new N('INSTANCE', 'Frame 13', 166, 42, ['HUG', 'HUG']);
  assert.equal(await verifyBeforeHide(o, i), false, '지금처럼 — 폭이 다르면 막음');
  assert.equal(await verifyBeforeHide(o, i, true, { w: true, h: false }), true);
  i.height = 50;
  assert.equal(await verifyBeforeHide(o, i, true, { w: true, h: false }), false);
  i.height = 42; o.fills = [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 } }]; i.fills = [{ type: 'SOLID', color: { r: 0, g: 0, b: 1 } }];
  assert.equal(await verifyBeforeHide(o, i, true, { w: true, h: false }), false);
});

test('H4 실기 — 변수 비교(sameVarLinks): 글 크기 칸(Frame 12 Fixed 88 ↔ 118)은 sizeOk면 폭 값 차이 통과 · 연결 차이는 막음 · 다른 칸은 막음', async () => {
  const mk = (type, name, w, h, sz) => { const n = new N(type, name, w, h, sz); n.boundVariables = {}; return n; };
  const o = mk('FRAME', 'Frame 16', 136, 42, ['HUG', 'HUG']);
  o.appendChild(mk('FRAME', 'Frame 11', 36, 42));
  o.appendChild(mk('FRAME', 'Frame 12', 88, 42, ['FIXED', 'HUG']));
  const i = mk('INSTANCE', 'Frame 13', 166, 42, ['HUG', 'HUG']);
  i.appendChild(mk('FRAME', 'Frame 11', 36, 42));
  i.appendChild(mk('FRAME', 'Frame 12', 118, 42, ['FIXED', 'HUG']));
  assert.equal(await sameVarLinks(o, i), false, '고치기 전 — kept(Couldn\'t apply)');
  assert.equal(await sameVarLinks(o, i, true, new Set(['', '1'])), true);
  assert.equal(await sameVarLinks(o, i, true, new Set(['0'])), false, '글 크기 칸이 아닌 칸이면 막음');
  i.children[1].boundVariables = { width: { type: 'VARIABLE_ALIAS', id: 'v1' } };
  assert.equal(await sameVarLinks(o, i, true, new Set(['', '1'])), false, '연결 차이는 막음');
});

test('H4 실기 — 값 옮기기: 글 정렬(가운데 Component → 왼쪽 원본)을 원본대로 · 검증은 정렬이 다르면 막음', async () => {
  globalThis.figma = { mixed: Symbol('mixed'), loadFontAsync: async () => {} };
  const txt = (chars, align) => { const t = new N('TEXT', chars, 118, 14, ['FILL', 'HUG']); Object.assign(t, { characters: chars, fontName: { family: 'Inter', style: 'Regular' }, textAlignHorizontal: align, textAlignVertical: 'CENTER', getRangeAllFontNames: () => [{ family: 'Inter', style: 'Regular' }] }); delete t.children; return t; };
  const o = new N('FRAME', 'Frame 14', 166, 42, ['HUG', 'HUG']); o.appendChild(txt('Add guest', 'LEFT'));
  const i = new N('INSTANCE', 'Frame 13', 166, 42, ['HUG', 'HUG']); i.appendChild(txt('Where are you going', 'CENTER'));
  assert.equal(await verifyBeforeHide(o, i), false);
  await copyValues(o, i);
  assert.deepEqual([i.children[0].characters, i.children[0].textAlignHorizontal], ['Add guest', 'LEFT']);
  assert.equal(await verifyBeforeHide(o, i), true);
  i.children[0].textAlignHorizontal = 'CENTER';
  assert.equal(await verifyBeforeHide(o, i), false, '정렬만 달라도 막음');
  let loaded = 0; globalThis.figma.loadFontAsync = async () => { loaded++; };
  await copyValues(o, i);
  assert.deepEqual([i.children[0].textAlignHorizontal, loaded], ['LEFT', 1], '글자는 같고 정렬만 다름 — 글꼴 불러온 뒤 정렬만');
});
