// B.143 Merge duplicates 실행(figma 목) — ia-v4 §4.13 "실행" ③ · ⑤ · ⑥, 부록 B.143 실기 ⑩(글꼴 못 불러온 묶음은 Failed · 연결 그대로) 대신 확인.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runMerge, readMergePlan } from '../dist/figma-lib.mjs';

const alias = (id) => ({ type: 'VARIABLE_ALIAS', id });
const BLUE = { r: 0.23, g: 0.51, b: 0.96, a: 1 };
const removed = [];
function mkVar(id, col, value) {
  return { id, name: id, resolvedType: 'COLOR', variableCollectionId: col, remote: false, valuesByMode: { M: value }, setValueForMode(m, v) { this.valuesByMode[m] = v; }, remove() { removed.push(id); } };
}
function setup({ withText }) {
  removed.length = 0;
  const a = mkVar('a', 'C1', { ...BLUE });
  const b = mkVar('b', 'C1', { ...BLUE });
  const c = mkVar('c', 'C2', alias('b')); // 다른 컬렉션 별칭(MG-D9)
  const rect = { id: '1:1', type: 'RECTANGLE', boundVariables: {}, fills: [{ type: 'SOLID', color: BLUE, boundVariables: { color: alias('b') } }], strokes: [] };
  const text = {
    id: '1:2', type: 'TEXT', characters: 'Hi', boundVariables: {}, strokes: [], fontName: { family: 'Spoqa Han Sans Neo', style: 'Regular' },
    getStyledTextSegments: () => [{ start: 0, end: 2, boundVariables: { fontSize: alias('b') }, fills: [] }],
    getRangeAllFontNames: () => [{ family: 'Spoqa Han Sans Neo', style: 'Regular' }],
    setRangeBoundVariable() { throw new Error('must not write without the font'); },
  };
  globalThis.figma = {
    mixed: Symbol('mixed'),
    root: { children: [{ children: withText ? [text, rect] : [rect] }] }, // 걷기는 뒤에서부터 — 사각형이 먼저 옮겨진 뒤 글자에서 실패
    async loadAllPagesAsync() {},
    async loadFontAsync(f) { if (f.family === 'Spoqa Han Sans Neo') throw new Error(`The font "${f.family} ${f.style}" could not be loaded`); },
    async getLocalPaintStylesAsync() { return []; },
    async getLocalTextStylesAsync() { return []; },
    async getLocalEffectStylesAsync() { return []; },
    async getLocalGridStylesAsync() { return []; },
    variables: {
      async getLocalVariablesAsync() { return [a, b, c]; },
      async getLocalVariableCollectionsAsync() { return [{ id: 'C1', name: 'Brand', remote: false, modes: [{ modeId: 'M', name: 'Mode 1' }], defaultModeId: 'M' }, { id: 'C2', name: 'Semantic', remote: false, modes: [{ modeId: 'M', name: 'Mode 1' }], defaultModeId: 'M' }]; },
      setBoundVariableForPaint: (p, f, v) => ({ ...p, boundVariables: { [f]: alias(v.id) } }),
      createVariableAlias: (v) => alias(v.id),
    },
  };
  return { a, b, c, rect };
}

test('B.143 읽기 — 같은 값 a · b 한 묶음 · 쓰임 수(별칭 · 칠 · 글자 구간)', async () => {
  setup({ withText: true });
  const plan = await readMergePlan({});
  assert.equal(plan.vars.length, 1);
  const g = plan.vars[0];
  assert.deepEqual(g.members.map((m) => [m.id, m.uses]).sort(), [['a', 0], ['b', 3]]);
});

test('B.143 ③ ⑥ — 별칭 · 칠을 남길 것으로 옮긴 뒤 지운다', async () => {
  const { c, rect } = setup({ withText: false });
  const plan = await readMergePlan({});
  const r = await runMerge('vars', [{ key: plan.vars[0].key, keepId: 'a', removeIds: ['b'] }], {});
  assert.equal(r.merged, 1);
  assert.equal(r.failed.length, 0);
  assert.equal(c.valuesByMode.M.id, 'a');
  assert.equal(rect.fills[0].boundVariables.color.id, 'a');
  assert.deepEqual(removed, ['b']);
});

test('B.143 ⑤ — 글꼴을 못 불러온 묶음은 Failed · 옮긴 별칭 · 칠을 되돌리고 지우지 않음(MG-D14 · 실기 ⑩)', async () => {
  const { c, rect } = setup({ withText: true });
  const plan = await readMergePlan({});
  const r = await runMerge('vars', [{ key: plan.vars[0].key, keepId: 'a', removeIds: ['b'] }], {});
  assert.equal(r.merged, 0);
  assert.equal(r.failed.length, 1);
  assert.match(r.failed[0].message, /could not be loaded/);
  assert.equal(r.failed[0].unrestored, undefined);
  assert.equal(r.wrote, true); // 되돌린 쓰기도 쓰기 — commitUndo 한 번(MG-D8)
  assert.equal(c.valuesByMode.M.id, 'b');
  assert.equal(rect.fills[0].boundVariables.color.id, 'b');
  assert.deepEqual(removed, []);
});

// B.158 FX-D1 · MG-D16 — 지우기 전에 변수 id 기록(dsl.darkPick Light · Dark 칸 · dsl.paletteRole · dsl.uaDark)을 남길 것으로
function withPd(v, init = {}) {
  const store = new Map(Object.entries(init));
  v.getPluginData = (k) => store.get(k) ?? '';
  v.setPluginData = (k, val) => { store.set(k, val); };
  return v;
}
const recs = (v) => ({ pick: JSON.parse(v.getPluginData('dsl.darkPick') || '{}'), role: v.getPluginData('dsl.paletteRole'), ua: v.getPluginData('dsl.uaDark') });
const REC0 = { 'dsl.darkPick': JSON.stringify({ D: { l: 'alias:b', d: 'alias:b', by: 'calc' }, E: { l: 'alias:x', d: 'alias:b', by: 'user' } }), 'dsl.paletteRole': 'b', 'dsl.uaDark': 'b' };

test('B.158 FX-D1 — 합치면 다른 변수의 Dark · 팔레트 · 별칭 맞추기 기록이 남길 것 id로', async () => {
  const { a, b, c } = setup({ withText: false });
  withPd(c, REC0);
  withPd(a, { 'dsl.paletteRole': 'zz' }); // 상관없는 값은 그대로
  withPd(b, REC0); // 지울 변수 자신의 기록은 건드리지 않음
  const out = await runMerge('vars', [{ key: (await readMergePlan({})).vars[0].key, keepId: 'a', removeIds: ['b'] }], {});
  assert.equal(out.merged, 1);
  assert.deepEqual(removed, ['b']);
  const r = recs(c);
  assert.deepEqual(r.pick, { D: { l: 'alias:a', d: 'alias:a', by: 'calc' }, E: { l: 'alias:x', d: 'alias:a', by: 'user' } });
  assert.equal(r.role, 'a');
  assert.equal(r.ua, 'a');
  assert.equal(a.getPluginData('dsl.paletteRole'), 'zz');
  assert.equal(b.getPluginData('dsl.paletteRole'), 'b');
});

test('B.158 FX-D1 — 묶음이 실패하면 기록도 되돌린다(MG-D14)', async () => {
  const { a, b, c } = setup({ withText: true });
  withPd(c, REC0);
  withPd(a); withPd(b);
  const out = await runMerge('vars', [{ key: (await readMergePlan({})).vars[0].key, keepId: 'a', removeIds: ['b'] }], {});
  assert.equal(out.failed.length, 1);
  assert.deepEqual(removed, []);
  assert.equal(c.getPluginData('dsl.darkPick'), REC0['dsl.darkPick']);
  assert.equal(c.getPluginData('dsl.paletteRole'), 'b');
  assert.equal(c.getPluginData('dsl.uaDark'), 'b');
});
