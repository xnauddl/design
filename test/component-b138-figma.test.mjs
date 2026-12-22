// B.138 ⑰ D6 실기(2026-12-22) 회귀 — 아이콘마다 크기가 다른 카드(달력 55.56 · 방패 · 돼지 66.67).
// 실제 Figma 재현(빈 파일): 참조를 붙이면 모든 Variant의 Icon이 기본 Icon · 크기로 바뀌고, 한 Variant에서 swap하면 모든 Variant가 바뀐다.
// Instance 안쪽 Instance의 resize는 무시된다. 그래서 Variant마다 메인은 기본 Icon 그대로 · 크기 · 자리만 원래대로 되돌린다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyProps, copyValues, verifyBeforeHide } from '../dist/figma-lib.mjs';
import { GEN_ICON_KEY, iconKeyOf } from '../dist/pure.mjs';

let seq = 0;
const swaps = [];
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
  swapComponent(m) { swaps.push(this.id); this.main = m; }
}
const r2 = (v) => Math.round(v * 100) / 100;
/** 아이콘 FRAME(크기 · 벡터 하나). */
function iconFrame(name, w, vx) { const f = new N('FRAME', name, w, w); const v = f.appendChild(new N('VECTOR', 'Vector', vx, vx)); v.x = 2; v.y = 2; return f; }
function iconComp(src) { const c = new N('COMPONENT', `Icon / ${src.name}`, src.width, src.height); c.setPluginData(GEN_ICON_KEY, iconKeyOf(src)); return c; }
function inst(main, w = main.width, h = main.height) { const i = new N('INSTANCE', main.name, w, h); i.main = main; return i; }

test('⑰ 속성 붙이기 — 기본 Icon(55.56)으로 바뀐 Variant마다 원래 크기 · 자리로 되돌림 · swap하지 않음(Set 안에서 모두 바뀌므로)', async () => {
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
  assert.deepEqual(slots.map((s) => [s.main.name, r2(s.width), r2(s.x)]), [['Icon / calendar', 55.56, 38.7], ['Icon / calendar', 66.67, 33], ['Icon / calendar', 66.67, 33]]);
  assert.deepEqual(swaps, [], 'Variant에서 swap하지 않음');
});

test('⑰ 숨기기 전 검증 — Icon 자리 크기가 원본과 다르면 실패(실기에서 통과했던 것) · 같으면 통과', async () => {
  const shield = iconFrame('shield', 66.67, 50);
  shield.x = 33; shield.y = 33;
  const orig = new N('FRAME', 'Frame 33', 356, 467);
  orig.appendChild(new N('FRAME', 'Frame 31', 133, 133)).appendChild(shield);
  const main = iconComp(shield);
  const made = new N('INSTANCE', 'Frame 29', 356, 467);
  const slot = made.appendChild(new N('FRAME', 'Frame 31', 133, 133)).appendChild(inst(main, 55.56, 55.56));
  slot.x = 33; slot.y = 33;
  await copyValues(orig, made);
  assert.equal(await verifyBeforeHide(orig, made), false, '크기가 다르면 숨기지 않음');
  slot.resize(66.67, 66.67);
  assert.equal(await verifyBeforeHide(orig, made), true);
});
