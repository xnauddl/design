// B.109 변수 매핑 직전 검사 · 연결(figma 목) — docs/component-system/generator.md §3.4 ⑥ · §5.1-8 · §6.3.
// 새 Variant에만 붙임 · 붙인 뒤 다시 읽어 확인 · 칠은 그 칠만 · 모서리는 네 곳 · 값이 바뀐 원본은 직전 검사에서 어긋남.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyMappings, mappingsStillFit } from '../dist/figma-lib.mjs';

const MIXED = Symbol('mixed');
function makeFigma() {
  const byId = new Map();
  const vars = new Map();
  let seq = 0;
  const loaded = [];
  class N {
    constructor(type, name, props = {}) {
      this.id = `${++seq}:0`; this.type = type; this.name = name; this.visible = true; this.width = 80; this.height = 32;
      this.boundVariables = {}; this.removed = false;
      if (type !== 'TEXT') this.children = [];
      Object.assign(this, props);
      byId.set(this.id, this);
    }
    appendChild(c) { this.children.push(c); c.parent = this; }
    setBoundVariable(f, v) {
      if (f === 'strokeWeight') for (const k of ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight']) this.boundVariables[k] = { type: 'VARIABLE_ALIAS', id: v.id };
      else this.boundVariables[f] = f === 'fontSize' ? [{ type: 'VARIABLE_ALIAS', id: v.id }] : { type: 'VARIABLE_ALIAS', id: v.id };
    }
  }
  const figma = {
    mixed: MIXED, _N: N, _vars: vars, _loaded: loaded,
    async getNodeByIdAsync(id) { const n = byId.get(id); return n && !n.removed ? n : null; },
    async loadFontAsync(f) { loaded.push(f.family); },
    variables: {
      async getVariableByIdAsync(id) { return vars.get(id) ?? null; },
      setBoundVariableForPaint(p, field, v) { return { ...p, boundVariables: { [field]: { type: 'VARIABLE_ALIAS', id: v.id } } }; },
    },
  };
  return figma;
}
const info = (id, type, key, scopes = ['ALL_SCOPES']) => ({ id, name: id, type, key, scopes, hops: 0, collection: 'user', autoRole: false, manual: false, mirror: false, user: true, colIdx: 0 });
const solid = (r, g, b, opacity = 1) => ({ type: 'SOLID', visible: true, opacity, color: { r, g, b } });

function scene(figma) {
  const frameProps = {
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'FIXED', height: 32, cornerRadius: 6, topLeftRadius: 6, topRightRadius: 6, bottomRightRadius: 6, bottomLeftRadius: 6,
    fills: [solid(0, 0, 0), solid(12 / 255, 140 / 255, 233 / 255)], strokes: [], strokeWeight: 1,
  };
  const src = new figma._N('FRAME', 'Small', frameProps);
  src.appendChild(new figma._N('TEXT', 'Label', { fontSize: 14, fontName: { family: 'Inter', style: 'Regular' }, characters: 'Go', textStyleId: '', lineHeight: {}, letterSpacing: {}, fills: [], layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' }));
  const comp = new figma._N('COMPONENT', 'Size=Small', structuredClone({ ...frameProps }));
  comp.appendChild(new figma._N('TEXT', 'Label', { fontSize: 14, fontName: { family: 'Inter', style: 'Regular' }, characters: 'Go', textStyleId: '', lineHeight: {}, letterSpacing: {}, fills: [], layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' }));
  const unit = {
    id: 'set:x', kind: 'set',
    properties: [{ kind: 'VARIANT', id: 'p0', name: 'Size', values: [{ id: 'p0v0', name: 'Small' }], defaultValueId: 'p0v0', origin: 'suggested' }],
    variants: { members: [{ candidate: [0], nodeId: src.id, combo: '0' }], selected: ['0'], defaultCombo: '0', total: 1 },
    mappings: [
      { id: 'a', match: { p0: 'p0v0' }, layerPath: [], field: 'height', variableId: 'vH' },
      { id: 'b', match: { p0: 'p0v0' }, layerPath: [], field: 'radius', variableId: 'vR' },
      { id: 'c', match: { p0: 'p0v0' }, layerPath: [], field: 'fill.1', variableId: 'vC' },
      { id: 'd', match: { p0: 'p0v0' }, layerPath: [0], field: 'fontSize', variableId: 'vF' },
    ],
  };
  for (const id of ['vH', 'vR', 'vC', 'vF']) figma._vars.set(id, { id });
  const byId = new Map([info('vH', 'FLOAT', '32', ['WIDTH_HEIGHT']), info('vR', 'FLOAT', '6'), info('vC', 'COLOR', '#0c8ce9', ['FRAME_FILL']), info('vF', 'FLOAT', '14', ['FONT_SIZE'])].map((v) => [v.id, v]));
  return { src, comp, unit, byId };
}

test('직전 검사 — 맞으면 true · 원본 값이 바뀌면 false · 변수 지워지면 false · 크기 방식이 바뀌면 false', async () => {
  const figma = makeFigma();
  globalThis.figma = figma;
  const { src, unit, byId } = scene(figma);
  assert.equal(await mappingsStillFit(unit, byId), true);
  src.height = 33;
  assert.equal(await mappingsStillFit(unit, byId), false, 'mismatch');
  src.height = 32;
  const gone = new Map(byId); gone.delete('vF');
  assert.equal(await mappingsStillFit(unit, gone), false, 'missing');
  src.layoutSizingVertical = 'HUG';
  assert.equal(await mappingsStillFit(unit, byId), false, 'unsupported');
});

test('연결 — 새 Variant에만 · 모서리 넷 · 그 칠만 · 글꼴 불러온 뒤 글자 크기 · 원본 그대로', async () => {
  const figma = makeFigma();
  globalThis.figma = figma;
  const { src, comp, unit } = scene(figma);
  await applyMappings(unit, new Map([['0', comp]]));
  assert.equal(comp.boundVariables.height.id, 'vH');
  for (const k of ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius']) assert.equal(comp.boundVariables[k].id, 'vR');
  assert.equal(comp.fills[1].boundVariables.color.id, 'vC');
  assert.equal(comp.fills[0].boundVariables, undefined, '다른 칠은 그대로');
  assert.equal(comp.children[0].boundVariables.fontSize[0].id, 'vF');
  assert.deepEqual(figma._loaded, ['Inter']);
  assert.deepEqual(src.boundVariables, {}, '원본은 바꾸지 않음');
});

test('연결 실패 — 변수가 없거나 경로가 없으면 mapFail', async () => {
  const figma = makeFigma();
  globalThis.figma = figma;
  const { comp, unit } = scene(figma);
  figma._vars.delete('vH');
  await assert.rejects(applyMappings(unit, new Map([['0', comp]])), /mapFail/);
  const { comp: c2, unit: u2 } = scene(figma);
  await assert.rejects(applyMappings({ ...u2, mappings: [{ id: 'z', match: { p0: 'p0v0' }, layerPath: [5], field: 'height', variableId: 'vR' }] }, new Map([['0', c2]])), /mapFail/);
});
