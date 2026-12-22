// B.136 적용 때 변수 연결 옮기기 · 비교(figma 목) — docs/component-system/generator.md §8.3-3 · 4 · §11 B.136 줄 · CG36-D1–D3.
import test from 'node:test';
import assert from 'node:assert/strict';
import { syncVarLinks, sameVarLinks, keysFor } from '../dist/figma-lib.mjs';
import { GEN_ICON_KEY } from '../dist/pure.mjs';

const vars = new Map();
const failBind = { on: false };
globalThis.figma = {
  mixed: Symbol('mixed'),
  variables: { async getVariableByIdAsync(id) { return vars.get(id) ?? null; } },
  async loadFontAsync() {},
};
const V = (id, value) => { const v = { id, value }; vars.set(id, v); return v; };
const alias = (v) => ({ type: 'VARIABLE_ALIAS', id: v.id });

let seq = 0;
class N {
  constructor(type, props = {}) {
    this.id = `${++seq}:0`; this.type = type; this.visible = true; this.boundVariables = {}; this.pd = {};
    if (type !== 'TEXT' && type !== 'VECTOR') this.children = [];
    Object.assign(this, props);
  }
  add(c) { this.children.push(c); return c; }
  setBoundVariable(k, v) {
    if (failBind.on) throw new Error('bind boom');
    if (k === 'fontSize' && this.type === 'TEXT') {
      this.segs = [{ start: 0, end: this.characters.length, fontSize: v ? v.value : this.segs[0].fontSize, ...(v ? { boundVariables: { fontSize: alias(v) } } : {}) }];
      return;
    }
    if (v) { this.boundVariables[k] = alias(v); this[k] = v.value; } else delete this.boundVariables[k];
    if (k === 'strokeWeight') for (const s of ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight']) { if (v) { this.boundVariables[s] = alias(v); this[s] = v.value; } else delete this.boundVariables[s]; }
  }
  getStyledTextSegments() { return this.segs.map((s) => ({ ...s, characters: this.characters.slice(s.start, s.end) })); }
  getRangeAllFontNames() { return [{ family: 'Inter', style: 'Regular' }]; }
  getPluginData(k) { return this.pd[k] ?? ''; }
  async getMainComponentAsync() { return this.main ?? null; }
}
/** 오토 레이아웃 FRAME(간격 · 여백 · 모서리). */
const frame = (p = {}) => new N('FRAME', {
  layoutMode: 'HORIZONTAL', primaryAxisAlignItems: 'MIN', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
  width: 100, height: 40, itemSpacing: 8, paddingTop: 4, paddingRight: 4, paddingBottom: 4, paddingLeft: 4,
  topLeftRadius: 0, topRightRadius: 0, bottomLeftRadius: 0, bottomRightRadius: 0, strokes: [], strokeWeight: 1,
  strokeTopWeight: 1, strokeRightWeight: 1, strokeBottomWeight: 1, strokeLeftWeight: 1, ...p,
});
const text = (chars, segs) => new N('TEXT', { characters: chars, fontName: { family: 'Inter', style: 'Regular' }, fontSize: segs.length === 1 ? segs[0].fontSize : figma.mixed, segs, width: 50, height: 20 });
const seg = (start, end, fontSize, v) => ({ start, end, fontSize, ...(v ? { boundVariables: { fontSize: alias(v) } } : {}) });
const run = async (t, i) => { await syncVarLinks(t, i); return sameVarLinks(t, i); };

const space8 = V('space/8', 8); const gapSm = V('gap/sm', 8); const textMd = V('text/md', 16); const textBody = V('text/body', 16);
const radNone = V('radius/none', 0); const stroke1 = V('stroke/1', 1); const stroke2 = V('stroke/2', 1);

test('1 원본 · Variant 같은 변수 → 적용(바꾸지 않음)', async () => {
  const t = frame({ boundVariables: { itemSpacing: alias(space8) } }); const i = frame({ boundVariables: { itemSpacing: alias(space8) } });
  assert.equal(await run(t, i), true);
  assert.equal(i.boundVariables.itemSpacing.id, 'space/8');
});
test('2 원본 다른 변수(같은 값) → Instance를 원본 변수로 옮겨 적용 · 원본 불변', async () => {
  const t = frame({ boundVariables: { itemSpacing: alias(gapSm) } }); const i = frame({ boundVariables: { itemSpacing: alias(space8) } });
  assert.equal(await run(t, i), true);
  assert.equal(i.boundVariables.itemSpacing.id, 'gap/sm');
  assert.equal(t.boundVariables.itemSpacing.id, 'gap/sm');
});
test('3 원본 연결 없음 → Instance 연결 풀어 적용', async () => {
  const t = frame(); const i = frame({ boundVariables: { itemSpacing: alias(space8) } });
  assert.equal(await run(t, i), true);
  assert.equal(i.boundVariables.itemSpacing, undefined);
});
test('4 안쪽 TEXT 글자 크기 다른 변수(같은 값) → 원본 변수로 옮겨 적용', async () => {
  const t = frame(); t.add(text('Hello', [seg(0, 5, 16, textMd)]));
  const i = frame(); i.add(text('Hello', [seg(0, 5, 16, textBody)]));
  assert.equal(await run(t, i), true);
  assert.equal(i.children[0].segs[0].boundVariables.fontSize.id, 'text/md');
});
test('5 원본 TEXT 일부 구간만 연결 → 옮기지 않음 · kept', async () => {
  const t = text('Hello', [seg(0, 2, 16, textMd), seg(2, 5, 16)]); const i = text('Hello', [seg(0, 5, 16, textMd)]);
  assert.equal(await run(t, i), false);
});
test('5b 원본 TEXT 구간마다 다른 변수 → kept', async () => {
  const t = text('Hello', [seg(0, 2, 16, textMd), seg(2, 5, 16, textBody)]); const i = text('Hello', [seg(0, 5, 16, textMd)]);
  assert.equal(await run(t, i), false);
});
test('6 원본 fontSize 섞임 · 모든 구간 같은 변수 · 구간 값 다름 → kept', async () => {
  const t = text('Hello', [seg(0, 2, 16, textMd), seg(2, 5, 20, textMd)]); const i = text('Hello', [seg(0, 5, 16, textBody)]);
  assert.equal(await run(t, i), false);
});
test('7 원본 변수 못 읽음 → kept', async () => {
  const t = frame({ boundVariables: { itemSpacing: { type: 'VARIABLE_ALIAS', id: 'gone' } } }); const i = frame({ boundVariables: { itemSpacing: alias(space8) } });
  assert.equal(await run(t, i), false);
});
test('7b 붙이기 오류 → kept', async () => {
  const t = frame({ boundVariables: { itemSpacing: alias(gapSm) } }); const i = frame({ boundVariables: { itemSpacing: alias(space8) } });
  failBind.on = true;
  try { assert.equal(await run(t, i), false); } finally { failBind.on = false; }
});
test('8 연결은 같지만 값 다름(여백 12 vs 16) → kept', async () => {
  assert.equal(await run(frame({ paddingLeft: 12 }), frame({ paddingLeft: 16 })), false);
});
test('9 안쪽 FIXED 크기 다름 → kept · HUG면 보지 않음', async () => {
  const t = frame(); t.add(frame({ layoutSizingHorizontal: 'FIXED', width: 120 }));
  const i = frame(); i.add(frame({ layoutSizingHorizontal: 'FIXED', width: 100 }));
  assert.equal(await run(t, i), false);
  const t2 = frame(); t2.add(frame({ width: 120 })); const i2 = frame(); i2.add(frame({ width: 100 }));
  assert.equal(await run(t2, i2), true);
});
test('10 · 11 숨은 값만 다름(SPACE_BETWEEN 간격 · 오토 레이아웃 아닌 여백 · 보이는 선 없는 두께) → 적용', async () => {
  assert.equal(await run(frame({ primaryAxisAlignItems: 'SPACE_BETWEEN', itemSpacing: 4 }), frame({ primaryAxisAlignItems: 'SPACE_BETWEEN', itemSpacing: 8 })), true);
  assert.equal(await run(frame({ layoutMode: 'NONE', paddingTop: 12 }), frame({ layoutMode: 'NONE', paddingTop: 0 })), true);
  assert.equal(await run(frame({ strokeWeight: 3, strokeTopWeight: 3 }), frame()), true);
  assert.deepEqual(keysFor(frame({ layoutMode: 'NONE' }), frame()).filter((k) => k.startsWith('padding') || k === 'itemSpacing'), []);
});
test('12 모서리 0이 변수에 연결 · Instance 연결 없음 → 옮겨 적용', async () => {
  const t = frame({ boundVariables: { topLeftRadius: alias(radNone) } }); const i = frame();
  assert.equal(await run(t, i), true);
  assert.equal(i.boundVariables.topLeftRadius.id, 'radius/none');
});
test('13 strokeWeight 섞임 · 위쪽만 다른 변수 → 방향만 옮겨 적용 · strokeWeight는 보지 않음', async () => {
  const on = [{ type: 'SOLID', visible: true }];
  const t = frame({ strokes: on, strokeWeight: figma.mixed, boundVariables: { strokeTopWeight: alias(stroke2), strokeRightWeight: alias(stroke1), strokeBottomWeight: alias(stroke1), strokeLeftWeight: alias(stroke1) } });
  const i = frame({ strokes: on, boundVariables: { strokeWeight: alias(stroke1), strokeTopWeight: alias(stroke1), strokeRightWeight: alias(stroke1), strokeBottomWeight: alias(stroke1), strokeLeftWeight: alias(stroke1) } });
  assert.ok(!keysFor(t, i).includes('strokeWeight'));
  assert.equal(await run(t, i), true);
  assert.equal(i.boundVariables.strokeTopWeight.id, 'stroke/2');
});
test('B.138 Icon 자리와 그 안쪽은 보지 않음 · TEXT 크기 · 글 길이 차이로 실패하지 않음', async () => {
  const iconMain = new N('COMPONENT'); iconMain.pd[GEN_ICON_KEY] = 'k1';
  const t = frame(); t.add(frame({ layoutSizingHorizontal: 'FIXED', width: 55.6, height: 55.6 })); t.add(text('Short', [seg(0, 5, 16)]));
  const i = frame(); const spot = i.add(new N('INSTANCE', { width: 66.7, height: 66.7, layoutSizingHorizontal: 'FIXED' })); spot.main = iconMain;
  i.add(text('Short', [seg(0, 5, 16)])); i.children[1].height = 60;
  assert.equal(await run(t, i), true);
});
test('비교 키 밖(counterAxisSpacing) 차이는 보지 않음 · 원본 boundVariables 불변', async () => {
  const t = frame({ counterAxisSpacing: 4, boundVariables: { itemSpacing: alias(gapSm) } }); const before = JSON.stringify(t.boundVariables);
  const i = frame({ counterAxisSpacing: 12 });
  assert.equal(await run(t, i), true);
  assert.equal(JSON.stringify(t.boundVariables), before);
});
