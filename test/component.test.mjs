// Component Generator 분석 규칙(docs/component-system/generator.md §3.1 "분석 규칙" ⓐ–ⓖ — B.106, 2026-12-11 개정).
// 사례 표 m0–m6(테스트 기준) · 컨테이너는 후보 아님 · 근거 2개 · 충돌 · 축 없음 · 찾은 조합만 · 아이콘 두 목록 · 상한.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSnapshot, summaryCounts, candidateNameHint, boundSummary, treeRows, cgWords, CG_TREE_ROWS } from '../dist/pure.mjs';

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
      ...(o.locked ? { locked: true } : {}),
      ...(o.inComp ? { insideComponent: true } : {}),
      ...(o.changed ? { changed: true } : {}),
      bound: o.bound ?? {},
      insideInstance: false,
    });
  }
  return { rootId: 'n0', takenAt: 0, nodes, varNames };
}
const names = (rows) => rows.map((r) => r.label ?? r.name);
const candNames = (a) => a.candidates.map((c) => c.name);
const byName = (a, n) => a.candidates.find((c) => c.name === n);
const nameAt = (s, p) => s.nodes.find((n) => n.path.join('.') === p.join('.')).name;

/* ---------- m0 Button — 루트는 컨테이너(축 없음) ---------- */
const m0 = snap([
  [0, 'Button / Primary', 'FRAME', { auto: 'HORIZONTAL', bound: { fills: 'v1', paddingLeft: 'v2', cornerRadius: 'v3' } }],
  [1, 'Icon / Leading', 'INSTANCE', { main: 'k-lead', mainName: 'Icon / Leading' }],
  [1, 'Label', 'TEXT', { chars: 'Label', bound: { fontSize: 'v4', fills: 'v5' } }],
  [1, 'Badge', 'FRAME', { w: 120 }],
  [2, 'Count', 'TEXT', { chars: '3' }],
  [1, 'Photo', 'RECTANGLE', { image: true }],
  [1, 'Icon / Trailing', 'INSTANCE', { hidden: true, main: 'k-trail', mainName: 'Icon / Trailing', remote: true }],
], { v1: 'color/brand/bg', v2: 'space/4', v3: 'radius/8', v4: 'font/size/14', v5: 'text/on-brand' });

test('m0 Button — 후보는 Badge 하나(루트 아님) · Set 없음 · Text는 Count(Badge 안)만 · Boolean 없음', () => {
  const a = analyzeSnapshot(m0);
  assert.deepEqual(candNames(a), ['Badge']);
  assert.equal(a.groups.length, 0);
  assert.deepEqual(a.singles, [[2]]);
  assert.deepEqual(a.props.texts.map((x) => [x.name, x.owner]), [['Count', [2]]]);
  assert.deepEqual(a.props.booleans, []);
  assert.deepEqual(a.instances.map((g) => [g.label, g.paths.length, g.hidden, g.remote]), [['Icon / Leading', 1, 0, false], ['Icon / Trailing', 1, 1, true]]);
  assert.deepEqual(a.props.imageBlocked, [[3]]);
});

/* ---------- m1 Card — 안쪽 FRAME 셋은 각자 단일 ---------- */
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
test('m1 Card — Body · Meta · Footer 단일(Meta는 Body 안) · 인스턴스 4줄 · Boolean은 숨긴 Icon / Bookmark + 보이는 인스턴스', () => {
  const a = analyzeSnapshot(m1);
  assert.deepEqual(candNames(a), ['Body', 'Meta', 'Footer']);
  assert.equal(a.groups.length, 0);
  assert.deepEqual(byName(a, 'Meta').parent, [1]);
  assert.deepEqual(byName(a, 'Body').children, [[1, 2]]);
  assert.deepEqual(names(a.instances), ['Avatar', 'Button · Type=Secondary', 'Button · Type=Primary', 'Icon / Bookmark']);
  assert.deepEqual(a.props.texts.map((x) => [x.name, nameAt(m1, x.owner)]), [['Title', 'Body'], ['Description', 'Body'], ['Author', 'Meta']]);
  assert.equal(a.props.texts[0].preview, 'Wireless Headphones Pro …');
  const bm = a.props.booleans.find((b) => b.name === 'Icon / Bookmark');
  assert.deepEqual([bm.why, nameAt(m1, bm.owner)], [['hidden', 'instance'], 'Footer']);
  // Boolean = 후보 자손 중 숨김 · INSTANCE(보이는 것 포함) · 아이콘 — 보이는 Avatar · Button도 든다(§3.1 ⓕ · m1)
  assert.deepEqual(a.props.booleans.map((x) => [x.name, x.why.join('+'), nameAt(m1, x.owner)]), [
    ['Avatar', 'instance', 'Meta'], ['Button / Secondary', 'instance', 'Footer'], ['Button / Primary', 'instance', 'Footer'], ['Icon / Bookmark', 'hidden+instance', 'Footer'],
  ]);
  assert.equal(a.props.swaps.length, 4);
});

/* ---------- m2 Input — 아이콘 두 목록 연결 ---------- */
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
test('m2 Input — Clear는 아이콘 Frame 후보이면서 Boolean(아이콘) — 서로 연결 · Vector는 어느 쪽도 아님', () => {
  const a = analyzeSnapshot(m2);
  assert.deepEqual(candNames(a), ['Field', 'Clear']);
  const clear = byName(a, 'Clear');
  assert.equal(clear.icon, true);
  assert.equal(clear.hidden, true);
  assert.deepEqual(clear.booleanLink, [1, 2]);
  const b = a.props.booleans.find((x) => x.name === 'Clear');
  assert.deepEqual([b.why, b.candidateLink], [['hidden', 'icon'], [1, 2]]);
  assert.ok(!a.props.booleans.some((x) => x.name === 'Vector'));
  assert.deepEqual(a.props.texts.map((x) => x.name), ['Placeholder']);
  assert.deepEqual(a.singles, [[1], [1, 2]]);
});

/* ---------- m3 List — 후보 없음 ---------- */
const m3 = snap([
  [0, 'List / Menu', 'FRAME', { auto: 'VERTICAL' }],
  [1, 'Section Title', 'TEXT', { chars: 'Account' }],
  ...Array.from({ length: 12 }, (_, i) => [1, `Menu Item ${i + 1}`, 'INSTANCE', { main: 'k-menu', mainName: 'Menu Item', hidden: i === 11 }]),
]);
test('m3 List — 후보 0 · Menu Item × 12(숨김 1/12) · 속성 후보 없음(루트 바로 아래)', () => {
  const a = analyzeSnapshot(m3);
  assert.equal(a.candidates.length, 0);
  assert.deepEqual([a.instances[0].label, a.instances[0].paths.length, a.instances[0].hidden], ['Menu Item', 12, 1]);
  assert.deepEqual(a.props.booleans, []);
  assert.deepEqual(summaryCounts(a), { n: 0, g: 0, s: 0, i: 12, h: 0 });
});

/* ---------- m4 Card 모음 — Set(축 하나 · m = p) · 안쪽 Body는 단일 ---------- */
const m4 = snap([
  [0, 'Cards', 'FRAME'],
  [1, 'Card / Small', 'FRAME', { w: 200 }], [2, 'Body', 'FRAME', { w: 180 }], [3, 'Title', 'TEXT'],
  [1, 'Card / Medium', 'FRAME', { w: 280 }], [2, 'Body', 'FRAME', { w: 260 }], [3, 'Title', 'TEXT'],
  [1, 'Card / Large', 'FRAME', { w: 360 }], [2, 'Body', 'FRAME', { w: 340 }], [3, 'Title', 'TEXT'],
]);
test('m4 — Card × 3 Set(근거 3개) · Size = Small · Medium · Large · 찾은 3 / 전체 3 · 안쪽 Body는 각자 단일', () => {
  const a = analyzeSnapshot(m4);
  const sets = a.groups.filter((g) => g.status === 'set');
  assert.equal(sets.length, 1);
  const g = sets[0];
  assert.equal(g.label, 'Card');
  assert.deepEqual(g.evidence.map((e) => [e.kind, e.verdict]), [['namePattern', 'support'], ['parentPath', 'support'], ['propDiff', 'support']]);
  assert.deepEqual(g.axes.map((x) => [x.axis, x.values]), [['Size', ['Small', 'Medium', 'Large']]]);
  assert.deepEqual(g.combos, { total: 3, found: 3, missing: [], dupes: 0 });
  assert.deepEqual(g.diffs, []); // 크기 차이는 Size 축으로 정해짐 → "차이:" 줄 없음
  assert.deepEqual(a.singles.map((p) => nameAt(m4, p)), ['Body', 'Body', 'Body']);
  assert.equal(candidateNameHint(a, [0, 0]), 'Card / Small');
});

/* ---------- m5 2축 — 빠진 조합은 표시만 ---------- */
const m5 = snap([
  [0, 'Buttons', 'FRAME'],
  [1, 'Button / Small / Primary', 'FRAME', { w: 80, fills: [{ kind: 'solid', visible: true, hex: '#0c8ce9' }] }],
  [1, 'Button / Small / Secondary', 'FRAME', { w: 80, fills: [{ kind: 'solid', visible: true, hex: '#ffffff' }] }],
  [1, 'Button / Large / Primary', 'FRAME', { w: 120, fills: [{ kind: 'solid', visible: true, hex: '#0c8ce9' }] }],
]);
test('m5 — Button × 3 · 축 둘 · 찾은 3 / 전체 4 · 빠진 Large / Secondary(만들지 않음)', () => {
  const a = analyzeSnapshot(m5);
  const g = a.groups[0];
  assert.equal(g.status, 'set');
  assert.equal(g.pattern, 'Button / {Size} / {Type}');
  assert.deepEqual(g.axes.map((x) => [x.axis, x.values]), [['Size', ['Small', 'Large']], ['Type', ['Primary', 'Secondary']]]);
  assert.deepEqual(g.combos, { total: 4, found: 3, missing: [['Large', 'Secondary']], dupes: 0 });
  assert.deepEqual(g.diffs, []); // 크기는 Size, 채움은 Type 축으로 정해짐 — 필드가 달라 흩어짐이 아님
  assert.deepEqual(summaryCounts(a), { n: 3, g: 1, s: 0, i: 0, h: 0 });
});

/* ---------- m6 충돌 · 축 없음 · 근거 부족 ---------- */
test('m6 — 기본 이름이 다르면 충돌 보류 · 멤버는 단일에도', () => {
  const s = snap([[0, 'Row', 'FRAME'], [1, 'Card / Small', 'FRAME', { w: 80 }], [1, 'Chip / Small', 'FRAME', { w: 60 }]]);
  const a = analyzeSnapshot(s);
  assert.deepEqual(a.groups.map((g) => [g.status, g.heldWhy, g.label]), [['held', 'conflict', 'Card / Small · Chip / Small']]);
  assert.deepEqual(a.groups[0].evidence[0], { kind: 'namePattern', verdict: 'conflict', detail: 'Card ≠ Chip' });
  assert.equal(a.singles.length, 2);
  assert.equal(summaryCounts(a).h, 1);
});
test('축 없음 — 부모 경로 + 속성 차이(근거 2)인데 이름 단계 1 → 보류(축 없음) · 단색이 아니면(B.138 §3.9 ③ 조건 밖)', () => {
  const s = snap([[0, 'Page', 'FRAME'], [1, 'Panel A', 'FRAME', { fills: [{ kind: 'solid', visible: true, hex: '#111111' }] }], [1, 'Panel B', 'FRAME', { fills: [{ kind: 'gradient', visible: true }] }]]);
  const a = analyzeSnapshot(s);
  assert.deepEqual(a.groups.map((g) => [g.status, g.heldWhy]), [['held', 'noAxis']]);
  assert.deepEqual(a.groups[0].evidence.map((e) => e.verdict), ['none', 'support', 'support']);
});
test('B.138 §3.9 ③ — 이름 단계 1 · 한 자리 단색이 멤버마다 다르면 Color 축 Set 후보(값 = 색 이름)', () => {
  const s = snap([[0, 'Page', 'FRAME'], [1, 'Panel A', 'FRAME', { fills: [{ kind: 'solid', visible: true, hex: '#111111' }] }], [1, 'Panel B', 'FRAME', { fills: [{ kind: 'solid', visible: true, hex: '#222222' }] }], [1, 'Panel C', 'FRAME', { fills: [{ kind: 'solid', visible: true, hex: '#000000' }] }]]);
  const a = analyzeSnapshot(s);
  assert.deepEqual(a.groups.map((g) => [g.status, g.colorAxis]), [['set', true]]);
  assert.deepEqual(a.groups[0].axes.map((x) => [x.axis, x.values]), [['Color', ['Black', 'Gray', 'Black 2']]]);
});
test('단계 수가 다른 멤버는 묶지 않음 — "이름 단계 1"은 모두 단계 1일 때만(generator.md §3.1 ④ · 이름 패턴)', () => {
  const fill = (hex) => ({ fills: [{ kind: 'solid', visible: true, hex }] });
  const one = analyzeSnapshot(snap([[0, 'Page', 'FRAME'], [1, 'Panel A', 'FRAME', fill('#111111')], [1, 'Panel B', 'FRAME', fill('#222222')]]));
  assert.deepEqual(one.groups[0].evidence[0], { kind: 'namePattern', verdict: 'none', detail: 'singleLevel' });
  for (const pair of [['Panel', 'Panel / Small'], ['Panel / Small', 'Panel'], ['Tag / Small', 'Tag / Small / Primary']]) {
    const a = analyzeSnapshot(snap([[0, 'Page', 'FRAME'], [1, pair[0], 'FRAME', fill('#111111')], [1, pair[1], 'FRAME', fill('#222222')]]));
    assert.equal(a.groups.length, 0, pair.join(' + '));
    assert.equal(a.singles.length, 2, pair.join(' + '));
  }
});
test('근거 하나 이하 — 구조가 같고 같은 부모여도 차이가 없거나 글자만 다르면 묶지 않음', () => {
  const s = snap([[0, 'Page', 'FRAME'], [1, 'Item', 'FRAME'], [2, 'T', 'TEXT', { chars: 'a' }], [1, 'Item', 'FRAME'], [2, 'T', 'TEXT', { chars: 'b' }]]);
  const a = analyzeSnapshot(s);
  assert.equal(a.groups.length, 0);
  assert.equal(a.singles.length, 2);
});
test('구조가 다르면 이름이 맞아도 묶지 않음(GROUP-001)', () => {
  const s = snap([[0, 'P', 'FRAME'], [1, 'Tag / Small', 'FRAME'], [2, 'T', 'TEXT'], [1, 'Tag / Large', 'FRAME']]);
  assert.equal(analyzeSnapshot(s).groups.length, 0);
});
test('같은 조합 멤버 둘 — dupes로 표시', () => {
  const s = snap([[0, 'P', 'FRAME'], [1, 'Tag / Small', 'FRAME', { w: 1 }], [1, 'Tag / Small', 'FRAME', { w: 2 }], [1, 'Tag / Large', 'FRAME', { w: 3 }]]);
  const g = analyzeSnapshot(s).groups[0];
  assert.deepEqual(g.combos, { total: 2, found: 2, missing: [], dupes: 2 });
});

/* ---------- 분류 우선순위 · 보류 후보 ---------- */
test('기존 Component 안 FRAME은 보류 후보 · 그 안 인스턴스는 기존 Instance에서 뺌 · 트리 꼬리', () => {
  const s = snap([
    [0, 'Page', 'FRAME'],
    [1, 'Old', 'COMPONENT'],
    [2, 'Inner', 'FRAME', { inComp: true }],
    [3, 'Icon', 'INSTANCE', { inComp: true, main: 'k' }],
    [1, 'Box', 'FRAME', { locked: true }],
    [2, 'Deep', 'FRAME'],
  ]);
  const a = analyzeSnapshot(s);
  assert.deepEqual(a.candidates.map((c) => [c.name, c.status, c.reasons, c.locked]), [['Inner', 'held', ['insideComponent'], false], ['Box', 'done', [], true], ['Deep', 'done', [], true]]);
  assert.equal(a.instances.length, 0);
  assert.deepEqual(summaryCounts(a), { n: 3, g: 0, s: 2, i: 0, h: 1 });
  const t = treeRows(s, a);
  assert.deepEqual(t.rows[1].tails, [{ k: 'component' }]);
  assert.deepEqual(t.rows[5].tails, [{ k: 'cand' }, { k: 'locked' }]);
});
test('읽는 중 바뀐 노드 — 그 후보와 기대는 묶음만 보류(changed)', () => {
  const s = snap([[0, 'P', 'FRAME'], [1, 'Tag / Small', 'FRAME', { w: 1 }], [2, '', 'UNKNOWN', { changed: true }], [1, 'Tag / Large', 'FRAME', { w: 2 }], [2, 'x', 'RECTANGLE'], [1, 'Other', 'FRAME']]);
  const a = analyzeSnapshot(s);
  assert.deepEqual(a.candidates.map((c) => [c.name, c.status]), [['Tag / Small', 'held'], ['Tag / Large', 'done'], ['Other', 'done']]);
});

/* ---------- 낱말 · 변수 요약 · 트리 ---------- */
test('cgWords — / = , - _ 공백 · camelCase 경계', () => {
  assert.deepEqual(cgWords('btnPrimary/Size=lg,state-hover_x y'), ['btn', 'primary', 'size', 'lg', 'state', 'hover', 'x', 'y']);
});
test('변수 요약 — (노드, 필드) 한 쌍 = 자리 하나 · 묶음 표 · 기존 Component 안 제외', () => {
  const s = snap([
    [0, 'F', 'FRAME', { bound: { fills: 'a', strokes: 'b', paddingTop: 'c', itemSpacing: 'd', topLeftRadius: 'e', width: 'f', opacity: 'g' } }],
    [1, 'T', 'TEXT', { bound: { fontSize: 'h', characters: 'i', fills: 'j' } }],
    [1, 'X', 'TEXT', { inComp: true, bound: { fills: 'k' } }],
  ]);
  const r = boundSummary(s);
  assert.equal(r.total, 10);
  assert.deepEqual(r.groups, { fill: 2, stroke: 1, space: 2, radius: 1, size: 1, text: 2, other: 1 });
});
test('트리 — 꼬리(후보 · 아이콘 · 숨김) · 500줄 상한', () => {
  const a = analyzeSnapshot(m2);
  const t = treeRows(m2, a);
  assert.deepEqual(t.rows[5].tails, [{ k: 'cand' }, { k: 'icon' }, { k: 'hidden' }]);
  const big = snap([[0, 'Big', 'FRAME'], ...Array.from({ length: 700 }, (_, i) => [1, `r${i}`, 'RECTANGLE'])]);
  const tb = treeRows(big);
  assert.equal(tb.rows.length, CG_TREE_ROWS);
  assert.equal(tb.more, 201);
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
  // 상한 — 안쪽까지 합쳐 센다 · 2,000개 딱은 통과 · 넘으면 2,001번째를 읽기 전에 멈춤
  let touched = 0;
  const leaf = (i) => new Proxy({ id: `x${i}`, type: 'RECTANGLE' }, { get(t, k) { if (k === 'type') touched++; return Reflect.get(t, k); } });
  const nest = (n) => [mk({ id: 'g', name: 'g', type: 'FRAME', children: Array.from({ length: n - 1 }, (_, i) => leaf(i)) })];
  const ok = mk({ id: 'ok', name: 'Ok', type: 'FRAME', children: nest(2000) });
  globalThis.figma.currentPage.selection = [ok];
  assert.equal(peekSelection().frame.layers, 2000);
  touched = 0;
  const many = mk({ id: 'big', name: 'Big', type: 'FRAME', children: nest(2001) });
  globalThis.figma.currentPage.selection = [many];
  assert.deepEqual(peekSelection(), { reason: 'tooMany' });
  assert.equal(touched, 1999, '2,001번째 레이어는 읽지 않는다');
  globalThis.figma.getNodeByIdAsync = async () => many;
  await assert.rejects(readFrameSnapshot('big'), /cg\.err\.tooMany/);
});

/* ---------- 속성 차이 — 일관 · 흩어짐(충돌) · 축으로 못 만든 차이 ---------- */
const fill = (hex) => ({ fills: [{ kind: 'solid', visible: true, hex }] });
test('속성 차이 흩어짐 — 멤버마다 다른 경로의 채움이 다르면 충돌 → 보류(충돌)', () => {
  const s = snap([
    [0, 'P', 'FRAME'],
    [1, 'Tag / Small', 'FRAME'], [2, 'A', 'FRAME', fill('#111111')], [2, 'B', 'FRAME', fill('#aaaaaa')],
    [1, 'Tag / Large', 'FRAME'], [2, 'A', 'FRAME', fill('#222222')], [2, 'B', 'FRAME', fill('#aaaaaa')],
    [1, 'Tag / Medium', 'FRAME'], [2, 'A', 'FRAME', fill('#111111')], [2, 'B', 'FRAME', fill('#bbbbbb')],
  ]);
  const g = analyzeSnapshot(s).groups[0];
  assert.deepEqual([g.status, g.heldWhy], ['held', 'conflict']);
  assert.deepEqual(g.evidence[2], { kind: 'propDiff', verdict: 'conflict', detail: 'fill:2' });
});
test('속성 차이 일관 — 바깥 크기 3종 · 안쪽 크기 2종(포개짐)은 지지', () => {
  const s = snap([
    [0, 'P', 'FRAME'],
    [1, 'Tag / Small', 'FRAME', { w: 80 }], [2, 'Icon', 'FRAME', { w: 16 }],
    [1, 'Tag / Medium', 'FRAME', { w: 100 }], [2, 'Icon', 'FRAME', { w: 16 }],
    [1, 'Tag / Large', 'FRAME', { w: 120 }], [2, 'Icon', 'FRAME', { w: 24 }],
  ]);
  const g = analyzeSnapshot(s).groups[0];
  assert.equal(g.status, 'set');
  assert.deepEqual(g.evidence[2], { kind: 'propDiff', verdict: 'support', detail: 'size:3' });
  assert.deepEqual(g.diffs, []);
});
test('축으로 못 만든 차이 — 같은 Size 값끼리 채움이 다르면 "차이:"에 채움 2종', () => {
  const s = snap([[0, 'P', 'FRAME'], [1, 'Tag / Small', 'FRAME', { w: 80, ...fill('#111111') }], [1, 'Tag / Small', 'FRAME', { w: 80, ...fill('#222222') }], [1, 'Tag / Large', 'FRAME', { w: 120, ...fill('#111111') }]]);
  const g = analyzeSnapshot(s).groups[0];
  assert.equal(g.status, 'set');
  assert.deepEqual(g.diffs, [{ kind: 'fill', kinds: 2 }]);
});
