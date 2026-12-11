// Component Generator 분석 후보 규칙(docs/component-system/generator.md §3.1 — B.106).
// 사례 표 m0–m3(테스트 기준)와 역할 구분 · 같은 메인 판정 · 축 출처 제한.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSnapshot, booleanAreaRows, boundSummary, treeRows, cgWords, CG_TREE_ROWS } from '../dist/pure.mjs';

/** 스냅샷 만들기 — spec: [깊이, 이름, 종류, 옵션]. 경로는 깊이로 이어 붙인다. */
function snap(spec, varNames = {}) {
  const nodes = [];
  const stack = [];
  const childCount = new Map();
  for (const [depth, name, type, o = {}] of spec) {
    let path;
    if (depth === 0) path = [];
    else {
      const parent = stack[depth - 1];
      const k = parent.join('.');
      const i = childCount.get(k) ?? 0;
      childCount.set(k, i + 1);
      path = [...parent, i];
    }
    stack[depth] = path;
    stack.length = depth + 1;
    nodes.push({
      path, id: `n${nodes.length}`, name, type, visible: o.hidden ? false : true,
      size: { w: o.w ?? 100, h: o.h ?? 40 },
      ...(o.auto ? { autoLayout: { mode: o.auto, padding: [0, 0, 0, 0], gap: 0, align: '', sizing: { h: 'FIXED', v: 'FIXED' } } } : {}),
      ...(o.image ? { fills: [{ kind: 'image', visible: true }] } : o.fills ? { fills: o.fills } : {}),
      ...(type === 'TEXT' ? { text: { characters: o.chars ?? name, mixed: !!o.mixed } } : {}),
      ...(type === 'INSTANCE' ? { instance: o.main === null ? { remote: false, inSet: false } : { mainKey: o.main ?? name, mainName: o.mainName ?? name, remote: !!o.remote, inSet: !!o.variant, ...(o.variant ? { variantName: o.variant } : {}) } } : {}),
      bound: o.bound ?? {},
      insideInstance: false,
    });
  }
  return { rootId: 'n0', takenAt: 0, nodes, varNames };
}
const names = (rows) => rows.map((r) => r.label ?? r.name);
const axes = (c) => c.axes.map((a) => `${a.axis}=${a.value}:${a.from}`);

/* ---------- m0 Button ---------- */
const m0 = snap([
  [0, 'Button / Primary', 'FRAME', { auto: 'HORIZONTAL', bound: { fills: 'v1', paddingLeft: 'v2', cornerRadius: 'v3' } }],
  [1, 'Icon / Leading', 'INSTANCE', { main: 'k-lead', mainName: 'Icon / Leading' }],
  [1, 'Label', 'TEXT', { chars: 'Label', bound: { fontSize: 'v4', fills: 'v5' } }],
  [1, 'Badge', 'FRAME', { w: 120 }],
  [2, 'Count', 'TEXT', { chars: '3' }],
  [1, 'Photo', 'RECTANGLE', { image: true }],
  [1, 'Icon / Trailing', 'INSTANCE', { hidden: true, main: 'k-trail', mainName: 'Icon / Trailing', remote: true }],
], { v1: 'color/brand/bg', v2: 'space/4', v3: 'radius/8', v4: 'font/size/14', v5: 'text/on-brand' });

test('m0 Button — A Type = Primary(Frame 이름에서)만 · 인스턴스 2줄 · 숨긴 Trailing은 Boolean에도', () => {
  const c = analyzeSnapshot(m0);
  assert.deepEqual(axes(c), ['Type=Primary:frame']);
  assert.deepEqual(names(c.texts), ['Label', 'Count']);
  assert.deepEqual(c.instanceGroups.map((g) => [g.label, g.paths.length, g.hidden, g.swap, g.remote]), [['Icon / Leading', 1, 0, true, false], ['Icon / Trailing', 1, 1, true, true]]);
  assert.deepEqual(names(booleanAreaRows(c)), ['Icon / Trailing']);
  assert.deepEqual(booleanAreaRows(c)[0].why, ['hidden', 'instance']);
  assert.deepEqual(c.imageBlocked, [[3]]);
  assert.equal(treeRows(m0).rows.length, 7);
});

/* ---------- m1 Card ---------- */
const m1 = snap([
  [0, 'Card / Product / Large', 'FRAME', { auto: 'VERTICAL', w: 320, h: 400 }],
  [1, 'Thumbnail', 'RECTANGLE', { image: true, w: 320, h: 180 }],
  [1, 'Body', 'FRAME', { auto: 'VERTICAL', w: 320, h: 160 }],
  [2, 'Title', 'TEXT', { chars: 'Wireless Headphones Pro Max 2' }],
  [2, 'Description', 'TEXT', { chars: 'Noise cancelling' }],
  [2, 'Meta', 'FRAME', { auto: 'HORIZONTAL', w: 280 }],
  [3, 'Avatar', 'INSTANCE', { main: 'k-avatar', remote: true }],
  [3, 'Author', 'TEXT', { chars: 'Kim' }],
  [1, 'Footer', 'FRAME', { auto: 'HORIZONTAL', w: 320 }],
  [2, 'Button / Secondary', 'INSTANCE', { main: 'k-btn-sec', mainName: 'Button', variant: 'Type=Secondary' }],
  [2, 'Button / Primary', 'INSTANCE', { main: 'k-btn-pri', mainName: 'Button', variant: 'Type=Primary' }],
  [2, 'Icon / Bookmark', 'INSTANCE', { hidden: true, main: 'k-bookmark' }],
]);

test('m1 Card — Size = Large만(안쪽 Button / Primary에서 Type을 뽑지 않음)', () => {
  const c = analyzeSnapshot(m1);
  assert.deepEqual(axes(c), ['Size=Large:frame']);
});
test('m1 Card — 인스턴스 4줄(같은 Set의 다른 Variant는 다른 줄 · 트리 순서) · Boolean Bookmark · 사진 채움', () => {
  const c = analyzeSnapshot(m1);
  assert.deepEqual(names(c.texts), ['Title', 'Description', 'Author']);
  assert.equal(c.texts[0].preview, 'Wireless Headphones Pro …');
  assert.deepEqual(names(c.instanceGroups), ['Avatar', 'Button · Type=Secondary', 'Button · Type=Primary', 'Icon / Bookmark']);
  assert.deepEqual(c.instanceGroups.map((g) => g.hidden), [0, 0, 0, 1]);
  assert.equal(c.instanceGroups[0].remote, true);
  assert.deepEqual(names(booleanAreaRows(c)), ['Icon / Bookmark']);
  // 원자료는 종류별로 따로 — 인스턴스 4개 모두 Boolean · Swap 후보(한 줄 = 후보 둘)
  assert.equal(c.booleans.filter((b) => b.why.includes('instance')).length, 4);
  assert.equal(c.swaps.length, 4);
  assert.deepEqual(c.imageBlocked, [[0]]);
  assert.equal(treeRows(m1).rows.length, 12);
});

/* ---------- m2 Input ---------- */
const m2 = snap([
  [0, 'Input / Text Field / Disabled', 'FRAME', { auto: 'VERTICAL' }],
  [1, 'Label', 'TEXT', { chars: 'Email' }],
  [1, 'Field', 'FRAME', { auto: 'HORIZONTAL', bound: { strokes: 'v1' } }],
  [2, 'Icon / Search', 'INSTANCE', { main: 'k-search' }],
  [2, 'Placeholder', 'TEXT', { chars: 'name@example.com' }],
  [2, 'Clear', 'FRAME', { hidden: true, w: 16, h: 16 }],
  [3, 'Vector', 'VECTOR', { w: 10, h: 10 }],
  [1, 'Helper Text', 'TEXT', { chars: 'We never share your email' }],
], { v1: 'input/outline/border' });

test('m2 Input — State = Disabled(Frame) · Type = Outline(변수) · Clear는 FRAME이라 Boolean(아이콘) · Vector는 후보 아님', () => {
  const c = analyzeSnapshot(m2);
  assert.deepEqual(axes(c), ['State=Disabled:frame', 'Type=Outline:variable']);
  assert.deepEqual(names(c.texts), ['Label', 'Placeholder', 'Helper Text']);
  assert.deepEqual(names(c.instanceGroups), ['Icon / Search']);
  const area = booleanAreaRows(c);
  assert.deepEqual(names(area), ['Clear']);
  assert.deepEqual(area[0].why, ['hidden', 'icon']);
  assert.ok(!c.booleans.some((b) => b.name === 'Vector'));
  assert.equal(treeRows(m2).rows.length, 8);
});

/* ---------- m3 List ---------- */
const m3 = snap([
  [0, 'List / Menu', 'FRAME', { auto: 'VERTICAL' }],
  [1, 'Section Title', 'TEXT', { chars: 'Account' }],
  ...Array.from({ length: 12 }, (_, i) => [1, `Menu Item ${i + 1}`, 'INSTANCE', { main: 'k-menu', mainName: 'Menu Item', hidden: i === 11 }]),
]);

test('m3 List — Menu Item × 12 한 줄(숨김 1/12) · 축 없음 · Boolean은 숨긴 1개만 따로 · 트리 14줄', () => {
  const c = analyzeSnapshot(m3);
  assert.deepEqual(c.axes, []);
  assert.equal(c.instanceGroups.length, 1);
  assert.deepEqual([c.instanceGroups[0].label, c.instanceGroups[0].paths.length, c.instanceGroups[0].hidden], ['Menu Item', 12, 1]);
  assert.deepEqual(names(booleanAreaRows(c)), ['Menu Item 12']);
  // 묶어도 개별 정보 보존 — 경로마다 Boolean · Swap 항목
  assert.equal(c.booleans.length, 12);
  assert.equal(c.swaps.length, 12);
  assert.equal(treeRows(m3).rows.length, 14);
});

/* ---------- 같은 메인 판정 · 구별 붙임 ---------- */
test('같은 이름 · 다른 key는 다른 줄(" (n)") · 메인 못 읽음은 경로마다 · Swap 없음', () => {
  const s = snap([
    [0, 'Row', 'FRAME'],
    [1, 'Icon', 'INSTANCE', { main: 'k-local', mainName: 'Icon' }],
    [1, 'Icon', 'INSTANCE', { main: 'k-lib', mainName: 'Icon', remote: true }],
    [1, 'Ghost', 'INSTANCE', { main: null }],
    [1, 'Ghost', 'INSTANCE', { main: null, hidden: true }],
    [1, 'Icon', 'INSTANCE', { main: 'k-local', mainName: 'Icon' }],
  ]);
  const c = analyzeSnapshot(s);
  assert.deepEqual(c.instanceGroups.map((g) => [g.label, g.paths.length, g.swap]), [['Icon (1)', 2, true], ['Icon (2)', 1, true], ['Ghost (1)', 1, false], ['Ghost (2)', 1, false]]);
  assert.equal(c.swaps.length, 3);
  // Boolean 영역의 같은 이름도 순번
  assert.deepEqual(names(booleanAreaRows(c)), ['Ghost']);
});

test('Variant 이름 붙임 순서 — 이름 → Variant 이름(개수는 화면이 붙임)', () => {
  const s = snap([
    [0, 'Bar', 'FRAME'],
    ...Array.from({ length: 3 }, () => [1, 'b', 'INSTANCE', { main: 'k-p', mainName: 'Button', variant: 'Type=Primary' }]),
    [1, 'b', 'INSTANCE', { main: 'k-s', mainName: 'Button', variant: 'Type=Secondary' }],
  ]);
  assert.deepEqual(analyzeSnapshot(s).instanceGroups.map((g) => [g.label, g.paths.length]), [['Button · Type=Primary', 3], ['Button · Type=Secondary', 1]]);
});

/* ---------- 축 낱말 · 출처 순서 ---------- */
test('cgWords — / = , - _ 공백 · camelCase 경계', () => {
  assert.deepEqual(cgWords('btnPrimary/Size=lg,state-hover_x y'), ['btn', 'primary', 'size', 'lg', 'state', 'hover', 'x', 'y']);
});
test('축 제안 — 축마다 처음 찾은 값 하나 · 루트 → 레이어 → 변수 순 · 인스턴스 이름 · 변수 제외', () => {
  const s = snap([
    [0, 'Chip', 'FRAME', { bound: { fills: 'v1' } }],
    [1, 'Hover Layer', 'FRAME'],
    [1, 'Small Instance', 'INSTANCE', { main: 'k', bound: { fills: 'v2' } }],
    [1, 'Pressed', 'RECTANGLE'],
  ], { v1: 'chip/size/lg', v2: 'other/vertical' });
  assert.deepEqual(axes(analyzeSnapshot(s)), ['State=Hover:layer', 'Size=Large:variable']);
});

/* ---------- 변수 요약 · 트리 ---------- */
test('변수 요약 — (노드, 필드) 한 쌍 = 자리 하나 · 묶음 표', () => {
  const s = snap([
    [0, 'F', 'FRAME', { bound: { fills: 'a', strokes: 'b', paddingTop: 'c', itemSpacing: 'd', topLeftRadius: 'e', width: 'f', opacity: 'g' } }],
    [1, 'T', 'TEXT', { bound: { fontSize: 'h', characters: 'i', fills: 'j' } }],
  ]);
  const r = boundSummary(s);
  assert.equal(r.total, 10);
  assert.deepEqual(r.groups, { fill: 2, stroke: 1, space: 2, radius: 1, size: 1, text: 2, other: 1 });
});
test('트리 — 표시 · 꼬리 · 500줄 상한', () => {
  const t = treeRows(m1);
  assert.deepEqual(t.rows[0].tails, [{ k: 'auto', mode: 'VERTICAL' }]);
  assert.equal(t.rows[1].mark, 'image');
  assert.deepEqual(t.rows[11].tails, [{ k: 'instance' }, { k: 'hidden' }]);
  const big = snap([[0, 'Big', 'FRAME'], ...Array.from({ length: 700 }, (_, i) => [1, `r${i}`, 'RECTANGLE'])]);
  const tb = treeRows(big);
  assert.equal(tb.rows.length, CG_TREE_ROWS);
  assert.equal(tb.more, 201);
});
test('Text — 서식 섞임 표시', () => {
  const s = snap([[0, 'F', 'FRAME'], [1, 'T', 'TEXT', { mixed: true }]]);
  assert.equal(analyzeSnapshot(s).texts[0].mixed, true);
});

/* ---------- 읽기(figma 목) — 분석 전후 원본 불변 · 인스턴스 안으로 들어가지 않음 ---------- */
test('readFrameSnapshot · peekSelection — 속성 대입 0 · 인스턴스 안쪽 안 읽음 · 상한', async () => {
  const sets = [];
  const MIXED = Symbol('mixed');
  const guard = (o) => new Proxy(o, { set(t, k) { sets.push(String(k)); return false; }, defineProperty(t, k) { sets.push(String(k)); return false; } });
  let insideRead = 0;
  const mk = (o) => guard({ visible: true, width: 10, height: 10, boundVariables: {}, removed: false, ...o });
  const main = { key: 'K1', name: 'Type=Primary', id: 'm1', remote: false, parent: { type: 'COMPONENT_SET', name: 'Button' } };
  const instKids = new Proxy([], { get(t, k) { if (k !== 'length' && k !== Symbol.iterator) insideRead++; return Reflect.get(t, k); } });
  const inst = mk({ id: 'i1', name: 'Button / Primary', type: 'INSTANCE', children: instKids, getMainComponentAsync: async () => main });
  const text = mk({ id: 't1', name: 'Label', type: 'TEXT', characters: 'Hi', fontSize: 12, fontName: {}, textStyleId: '', lineHeight: {}, letterSpacing: {}, fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, visible: true }], boundVariables: { fontSize: { id: 'VariableID:1' } } });
  const root = mk({ id: 'r1', name: 'Card / Large', type: 'FRAME', layoutMode: 'VERTICAL', paddingTop: 1, paddingRight: 2, paddingBottom: 3, paddingLeft: 4, itemSpacing: 5, cornerRadius: 8, fills: [], strokes: [], children: [inst, text] });
  globalThis.figma = {
    mixed: MIXED,
    currentPage: { selection: [root] },
    getNodeByIdAsync: async (id) => (id === 'r1' ? root : null),
    variables: { getVariableByIdAsync: async (id) => (id === 'VariableID:1' ? { name: 'font/size/lg' } : null) },
  };
  const { readFrameSnapshot, peekSelection } = await import('../dist/figma-lib.mjs');
  assert.deepEqual(peekSelection(), { frame: { id: 'r1', name: 'Card / Large', w: 10, h: 10, layers: 2 } });
  const s = await readFrameSnapshot('r1');
  assert.equal(s.nodes.length, 3);
  assert.deepEqual(s.nodes[1].instance, { mainKey: 'K1', mainName: 'Button', mainId: 'm1', remote: false, inSet: true, variantName: 'Type=Primary' });
  assert.deepEqual(s.varNames, { 'VariableID:1': 'font/size/lg' });
  assert.equal(insideRead, 0, '인스턴스 안쪽을 읽지 않는다');
  assert.deepEqual(sets, [], '읽기만 — 속성 대입 0');
  await assert.rejects(readFrameSnapshot('nope'), /cg\.err\.gone/);
  globalThis.figma.currentPage.selection = [];
  assert.deepEqual(peekSelection(), { reason: 'none' });
  globalThis.figma.currentPage.selection = [text];
  assert.deepEqual(peekSelection(), { reason: 'notFrame' });
  globalThis.figma.currentPage.selection = [root, text];
  assert.deepEqual(peekSelection(), { reason: 'multi' });
  const many = mk({ id: 'big', name: 'Big', type: 'FRAME', children: Array.from({ length: 2001 }, (_, i) => mk({ id: `x${i}`, name: 'x', type: 'RECTANGLE' })) });
  globalThis.figma.currentPage.selection = [many];
  assert.deepEqual(peekSelection(), { reason: 'tooMany' });
});
