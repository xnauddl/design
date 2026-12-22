// B.138 D6 실기(2026-12-22) 회귀 — 아이콘마다 크기가 다른 카드(달력 55.56 · 방패 · 돼지 66.67):
// 속성을 붙이며 Figma가 Variant의 Icon 자리를 기본 Icon(55.56)으로 바꿔도 Variant마다 원래 Icon · 크기로 되돌리고,
// 적용 때 Instance의 Icon 자리는 원본 아이콘 크기 · 자리로 맞추며, 크기가 다르면 숨기기 전 검증이 막는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyProps, copyValues, verifyBeforeHide } from '../dist/figma-lib.mjs';
import { GEN_ICON_KEY, iconKeyOf } from '../dist/pure.mjs';

let seq = 0;
class N {
  constructor(type, name = '', w = 100, h = 40) {
    this.id = `${++seq}:0`; this.type = type; this.name = name; this.x = 0; this.y = 0; this.width = w; this.height = h;
    this.visible = true; this.pd = {}; this.parent = null; this.key = `k${seq}`;
    if (['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'GROUP'].includes(type)) this.children = [];
  }
  appendChild(c) { this.children.push(c); c.parent = this; return c; }
  resize(w, h) { this.width = w; this.height = h; }
  setPluginData(k, v) { this.pd[k] = v; }
  getPluginData(k) { return this.pd[k] ?? ''; }
  async getMainComponentAsync() { return this.main ?? null; }
  swapComponent(m) { this.main = m; } // 크기 override가 있으면 유지(Figma와 같음)
}
const r2 = (v) => Math.round(v * 100) / 100;
/** 아이콘 FRAME(크기 · 벡터 하나). */
function iconFrame(name, w, vx) { const f = new N('FRAME', name, w, w); const v = f.appendChild(new N('VECTOR', 'Vector', vx, vx)); v.x = 2; v.y = 2; return f; }
function iconComp(src) { const c = new N('COMPONENT', `Icon / ${src.name}`, src.width, src.height); c.setPluginData(GEN_ICON_KEY, iconKeyOf(src)); return c; }
function inst(main, w = main.width, h = main.height) { const i = new N('INSTANCE', main.name, w, h); i.main = main; return i; }

test('D6 속성 붙이기 — Figma가 기본 Icon(55.56)으로 바꿔도 Variant마다 원래 Icon · 크기 · 자리로 되돌림', async () => {
  const srcs = [iconFrame('calendar', 55.56, 40), iconFrame('shield', 66.67, 50), iconFrame('pig', 66.67, 52)];
  const icons = new Map(srcs.map((s) => [iconKeyOf(s), iconComp(s)]));
  const keys = [...icons.keys()];
  const combos = ['0', '1', '2'];
  const comps = new Map(); const slots = [];
  const top = { componentPropertyDefinitions: {}, addComponentProperty(name, type, def) { const id = `${name}#1`; this.componentPropertyDefinitions[id] = { type, defaultValue: def }; return id; } };
  const defIcon = icons.get(keys[0]);
  combos.forEach((c, i) => {
    const comp = new N('COMPONENT', `Color=${c}`);
    const circle = comp.appendChild(new N('FRAME', 'Frame 31', 133, 133));
    const s = circle.appendChild(inst(icons.get(keys[i])));
    s.x = i ? 33 : 38.7; s.y = s.x;
    // Figma 흉내: 참조를 붙이면 기본 Icon으로 바뀌고 크기도 그 Icon 크기가 됨(실기에서 본 55.56)
    let refs = {};
    Object.defineProperty(s, 'componentPropertyReferences', { get: () => refs, set: (v) => { refs = v; if (v.mainComponent) { s.main = defIcon; s.width = defIcon.width; s.height = defIcon.height; } } });
    comps.set(c, comp); slots.push(s);
  });
  const u = { id: 'set:x', kind: 'set', variants: { defaultCombo: '0', selected: combos, members: [] }, iconSlots: [{ path: [0, 0], byCombo: Object.fromEntries(combos.map((c, i) => [c, keys[i]])) }],
    props: [{ kind: 'INSTANCE_SWAP', name: 'Icon', layerPath: [0, 0], iconSlot: { path: [0, 0] }, origin: 'suggested' }] };
  const made = await applyProps(u, top, comps, icons);
  assert.equal(made.length, 1);
  assert.deepEqual(slots.map((s) => [s.main.name, r2(s.width), r2(s.x)]), [['Icon / calendar', 55.56, 38.7], ['Icon / shield', 66.67, 33], ['Icon / pig', 66.67, 33]]);
});

test('D6 적용 — Instance의 Icon 자리를 원본 아이콘 크기 · 자리로 맞춤 · 크기가 다르면 숨기기 전 검증 실패', async () => {
  const shield = iconFrame('shield', 66.67, 50);
  shield.x = 33; shield.y = 33;
  const orig = new N('FRAME', 'Frame 33', 356, 467);
  orig.appendChild(new N('FRAME', 'Frame 31', 133, 133)).appendChild(shield);
  const main = iconComp(shield);
  const made = new N('INSTANCE', 'Frame 29', 356, 467);
  const slot = made.appendChild(new N('FRAME', 'Frame 31', 133, 133)).appendChild(inst(main, 55.56, 55.56));
  slot.x = 38.7; slot.y = 38.7;
  assert.equal(await verifyBeforeHide(orig, made), false, '크기가 다르면 숨기지 않음(실기에서는 통과했음)');
  await copyValues(orig, made);
  assert.deepEqual([r2(slot.width), r2(slot.height), r2(slot.x), r2(slot.y)], [66.67, 66.67, 33, 33]);
  assert.equal(await verifyBeforeHide(orig, made), true);
});
