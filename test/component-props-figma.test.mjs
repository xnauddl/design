// B.110 속성 직전 검사 · 만들기(figma 목) — docs/component-system/generator.md §3.5 ⑥ · §5.1-7.
// 새 Set에만 만듦 · 모든 Variant 같은 경로에 참조 · Swap 선호 = Set key · 값이 바뀌면 실패 · 원본이 바뀌면 직전 검사에서 어긋남.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyProps, propsStillFit } from '../dist/figma-lib.mjs';

function makeFigma() {
  const byId = new Map();
  let seq = 0;
  const loaded = [];
  class N {
    constructor(type, name, props = {}) {
      this.id = `${++seq}:0`; this.type = type; this.name = name; this.visible = true; this.removed = false; this.componentPropertyReferences = null;
      if (type !== 'TEXT') this.children = [];
      Object.assign(this, props);
      byId.set(this.id, this);
    }
    appendChild(c) { this.children.push(c); c.parent = this; return c; }
    async getMainComponentAsync() { return this.main ?? null; }
  }
  class Top extends N {
    constructor(type, name) { super(type, name); this.componentPropertyDefinitions = {}; }
    addComponentProperty(name, type, def, opts) { const id = `${name}#${++seq}:0`; this.componentPropertyDefinitions[id] = { type, defaultValue: def, ...(opts ?? {}) }; return id; }
  }
  const figma = {
    mixed: Symbol('mixed'), _N: N, _Top: Top, _loaded: loaded,
    async getNodeByIdAsync(id) { const n = byId.get(id); return n && !n.removed ? n : null; },
    async loadFontAsync(f) { loaded.push(f.family); },
  };
  return figma;
}

function scene(figma) {
  const set = new figma._Top('COMPONENT_SET', 'Icons');
  set.key = 'kIcons';
  const plus = new figma._N('COMPONENT', 'Name=Plus', { key: 'kPlus' });
  set.appendChild(plus);
  const mk = (type, name) => {
    const f = new figma._N(type, name);
    f.appendChild(new figma._N('TEXT', 'Label', { characters: 'Go', fontName: { family: 'Inter', style: 'Regular' } }));
    f.appendChild(new figma._N('INSTANCE', 'Icon', { main: plus }));
    f.appendChild(new figma._N('FRAME', 'Dot', { visible: false }));
    return f;
  };
  const srcA = mk('FRAME', 'Small'), srcB = mk('FRAME', 'Large');
  const top = new figma._Top('COMPONENT_SET', 'Button');
  const cA = top.appendChild(mk('COMPONENT', 'Size=Small'));
  const cB = top.appendChild(mk('COMPONENT', 'Size=Large'));
  const unit = {
    id: 'set:x', kind: 'set', properties: [],
    variants: { members: [{ candidate: [0], nodeId: srcA.id, combo: '0' }, { candidate: [1], nodeId: srcB.id, combo: '1' }], selected: ['0', '1'], defaultCombo: '0', total: 2 },
    props: [
      { kind: 'TEXT', key: 't', name: 'Label', layerPath: [0], defaultText: 'Go', origin: 'suggested' },
      { kind: 'BOOLEAN', key: 'b', name: 'Dot', layerPath: [2], defaultOn: false, origin: 'suggested' },
      { kind: 'INSTANCE_SWAP', key: 's', name: 'Icon', layerPath: [1], mainKey: 'kPlus', origin: 'suggested' },
    ],
  };
  return { srcA, srcB, top, cA, cB, unit, comps: new Map([['0', cA], ['1', cB]]) };
}

test('applyProps — 정의 · 참조(모든 Variant) · Swap 선호 = Set key · 글꼴 불러옴 · 원본 그대로', async () => {
  globalThis.figma = makeFigma();
  const { srcA, top, cA, cB, unit, comps } = scene(globalThis.figma);
  await applyProps(unit, top, comps);
  const defs = Object.entries(top.componentPropertyDefinitions);
  assert.deepEqual(defs.map(([k, d]) => `${k.split('#')[0]}:${d.type}`), ['Label:TEXT', 'Dot:BOOLEAN', 'Icon:INSTANCE_SWAP']);
  const swap = defs[2][1];
  assert.deepEqual(swap.preferredValues, [{ type: 'COMPONENT_SET', key: 'kIcons' }]);
  for (const c of [cA, cB]) {
    assert.equal(c.children[0].componentPropertyReferences.characters, defs[0][0]);
    assert.equal(c.children[2].componentPropertyReferences.visible, defs[1][0]);
    assert.equal(c.children[1].componentPropertyReferences.mainComponent, defs[2][0]);
  }
  assert.ok(globalThis.figma._loaded.includes('Inter'));
  assert.equal(srcA.children[0].componentPropertyReferences, null, '원본은 바뀌지 않음');
});

test('applyProps — 붙이기 전 값이 계획과 다르면 propFail', async () => {
  globalThis.figma = makeFigma();
  const { top, cB, unit, comps } = scene(globalThis.figma);
  cB.children[0].characters = 'Other';
  await assert.rejects(() => applyProps(unit, top, comps), /propFail/);
});

test('propsStillFit — 원본 자리 값이 바뀌면 false', async () => {
  globalThis.figma = makeFigma();
  const { srcB, unit } = scene(globalThis.figma);
  assert.equal(await propsStillFit(unit), true);
  srcB.children[2].visible = true;
  assert.equal(await propsStillFit(unit), false);
});
