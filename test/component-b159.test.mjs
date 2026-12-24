// B.159 — 틀이 같은 카드는 Component 하나: 사진 차이 근거 · 글 크기 칸 · 기본 카드 · 모양 바뀜 · sizeFree(docs/component-system/generator.md §3.11).
// 실제 값 = test 파일 Ry4eGF270OfQ6i2ETlm2du(2026-12-24 읽기만): Frame 13–16 · container 1–4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSnapshot, initPlan, recommendPlan, buildApprovePlan } from '../dist/pure.mjs';

/** [깊이, 이름, type, { w, h, sz: [가로, 세로] sizing, pos: [x, y], fills, chars }] */
function snap(spec, mapFields = true) {
  const nodes = []; const stack = []; const cc = new Map();
  for (const [depth, name, type, o = {}] of spec) {
    let path;
    if (depth === 0) path = [];
    else { const pa = stack[depth - 1]; const k = pa.join('.'); const i = cc.get(k) ?? 0; cc.set(k, i + 1); path = [...pa, i]; }
    stack[depth] = path; stack.length = depth + 1;
    nodes.push({
      path, id: `n${nodes.length}`, name, type, visible: true, size: { w: o.w ?? 100, h: o.h ?? 40 },
      ...(o.sz && mapFields ? { sizing: { h: o.sz[0], v: o.sz[1] } } : {}),
      ...(o.pos ? { pos: { x: o.pos[0], y: o.pos[1] } } : {}),
      ...(o.fills ? { fills: o.fills } : {}),
      ...(type === 'TEXT' ? { text: { characters: o.chars ?? name, mixed: false } } : {}),
      bound: {}, insideInstance: false,
    });
  }
  return { rootId: 'n0', takenAt: 0, nodes, varNames: {}, ...(mapFields ? { mapFields: 1 } : {}) };
}
const img = (h) => [{ kind: 'image', visible: true, imageHash: h }];
const solid = (hex) => [{ kind: 'solid', visible: true, hex }];

/** Frame 13–16 — 루트 Hug · Frame 11(아이콘 묶음) · Frame 12 FIXED 118 · 118 · 118 · 88 · 글 FILL. */
function frames({ rootSz = ['HUG', 'HUG'], f12 = [118, 118, 118, 88], icons = [2, 1, 3, 3], mapFields = true } = {}) {
  const spec = [[0, 'Search', 'FRAME', { w: 1000, h: 42, sz: ['FIXED', 'FIXED'] }]];
  const titles = [['Location', 'Where are you going'], ['Travelers', 'Add guest'], ['Check in', 'Add date'], ['Check out', 'Add date']];
  ['Frame 13', 'Frame 14', 'Frame 15', 'Frame 16'].forEach((nm, i) => {
    spec.push([1, nm, 'FRAME', { w: 48 + f12[i], h: 42, sz: rootSz }]);
    spec.push([2, 'Frame 11', 'FRAME', { w: 36, h: 42, sz: ['FIXED', 'FIXED'] }]);
    spec.push([3, 'Rectangle 1', 'RECTANGLE', { w: 36, h: 42, pos: [0, 0], fills: solid('#FFFFFF') }]);
    spec.push([3, ['tdesign:location', 'lucide:users', 'solar:calendar-broken', 'solar:calendar-broken'][i], 'FRAME', { w: 24, h: 24, pos: [6, 9], fills: [] }]);
    for (let v = 0; v < icons[i]; v++) spec.push([4, 'Vector', 'VECTOR', { w: 10 + icons[i], h: 10 }]);
    spec.push([2, 'Frame 12', 'FRAME', { w: f12[i], h: 42, sz: ['FIXED', 'HUG'] }]);
    spec.push([3, titles[i][0], 'TEXT', { w: f12[i], h: 22, sz: ['FILL', 'HUG'] }]);
    spec.push([3, titles[i][1], 'TEXT', { w: f12[i], h: 14, sz: ['FILL', 'HUG'] }]);
  });
  return snap(spec, mapFields);
}
/** container 1–4 — 280×360 Fixed · 사진 2곳(배경 y: 1만 −30, 2–4는 −60) · Frame 41(오토 레이아웃) · container 3 제목 FIXED 102. */
function containers({ rootFill = null } = {}) {
  const spec = [[0, 'Cards', 'FRAME', { w: 1200, h: 360, sz: ['FIXED', 'FIXED'] }]];
  const names = [['John Noah', '@johnnoah'], ['Daniel Kim', '@danielkim'], ['Levino gene', '@johnnoah'], ['Cate chen', '@catechen']];
  [0, 1, 2, 3].forEach((i) => {
    spec.push([1, `container ${i + 1}`, 'FRAME', { w: 280, h: 360, sz: ['FIXED', 'FIXED'], ...(rootFill ? { fills: solid(rootFill[i]) } : {}) }]);
    spec.push([2, `unsplash:${i}`, 'RECTANGLE', { w: 280, h: 420, pos: [0, i === 0 ? -30 : -60], fills: img(`photo${i}`), sz: ['FIXED', 'FIXED'] }]);
    spec.push([2, 'Frame 40', 'FRAME', { w: 280, h: 150, pos: [0, 210], sz: ['FIXED', 'FIXED'] }]);
    spec.push([3, 'Ellipse 10', 'ELLIPSE', { w: 60, h: 60, pos: [110, 0], fills: img(`avatar${i}`), sz: ['FIXED', 'FIXED'] }]);
    spec.push([3, 'Exclude', 'VECTOR', { w: 280, h: 120, pos: [0, 30], fills: solid('#FFFFFF'), sz: ['FIXED', 'FIXED'] }]);
    spec.push([3, 'Frame 41', 'FRAME', { w: 86, h: 38, pos: [97, 84], sz: ['FIXED', 'FIXED'] }]);
    spec.push([4, names[i][0], 'TEXT', { w: i === 2 ? 102 : 86, h: 19, sz: [i === 2 ? 'FIXED' : 'FILL', 'HUG'] }]);
    spec.push([4, names[i][1], 'TEXT', { w: 86, h: 14, sz: ['FILL', 'HUG'] }]);
  });
  return snap(spec);
}
const top = (a) => a.groups.filter((g) => g.members.every((m) => m.length === 1));

test('ⓜ 실제 Frame 13–16 → swap 4장 · 기본 Frame 13 · Frame 16만 바뀜(루트 · Frame 12) · 아이콘 안쪽 move 없음 · sizeFree w', () => {
  const [g] = top(analyzeSnapshot(frames()));
  assert.deepEqual([g.status, g.members.length, g.label, g.defaultIndex ?? 0], ['swap', 4, 'Frame 13', 0]);
  assert.equal(new Set(g.iconSlots[0].keys).size, 3);
  assert.equal(g.photoRels, undefined);
  assert.deepEqual(g.reshape, [{ member: 3, items: [
    { kind: 'size', layer: 'Frame 16', root: true, axis: 'w', from: 136, to: 166 },
    { kind: 'size', layer: 'Frame 12', axis: 'w', from: 88, to: 118 },
  ] }]);
  assert.deepEqual(g.sizeFree, { w: true, h: false });
  assert.ok(g.sizeRels.includes('1') && !g.sizeRels.includes('0'), JSON.stringify(g.sizeRels)); // Frame 12 · 아이콘 칸은 아님
});

test('ⓝ 실제 container 1–4 → swap 4장 · 사진 2곳 · Icon 없음 · 기본 container 2(CG59-D5) · 1: 사진 move 30 · 3: 제목 102 → 86 wrap · sizeFree 없음', () => {
  const [g] = top(analyzeSnapshot(containers()));
  assert.deepEqual([g.status, g.members.length, g.label, g.defaultIndex ?? 0], ['swap', 4, 'container 2', 1]);
  assert.deepEqual(g.photoRels, ['0', '1.0']);
  assert.equal(g.iconSlots, undefined);
  assert.deepEqual(g.reshape, [
    { member: 0, items: [{ kind: 'move', layer: 'unsplash:0', d: 30 }] },
    { member: 2, items: [{ kind: 'size', layer: 'Levino gene', axis: 'w', from: 102, to: 86, wrap: true }] },
  ]);
  assert.equal(g.sizeFree, undefined);
  assert.ok(g.evidence.some((e) => e.kind === 'propDiff' && e.verdict === 'support' && /image:4/.test(e.detail)));
});

test('ⓒ 카드 루트 Fixed 폭이 다르면 swap 아님(축 없는 보류)', () => {
  const [g] = top(analyzeSnapshot(frames({ rootSz: ['FIXED', 'FIXED'] })));
  assert.deepEqual([g.status, g.heldWhy], ['held', 'noAxis']);
});

test('ⓕ 글만 다름 + Hug 폭만 다름 → 지금처럼 축 없는 보류', () => {
  const [g] = top(analyzeSnapshot(frames({ icons: [2, 2, 2, 2] })));
  assert.deepEqual([g.status, g.heldWhy], ['held', 'noAxis']);
});

test('ⓛ 옛 스냅샷(sizing · mapFields 없음) → 지금 결과와 같음(보류)', () => {
  const [g] = top(analyzeSnapshot(frames({ mapFields: false })));
  assert.deepEqual([g.status, g.heldWhy], ['held', 'noAxis']);
});

test('ⓙ 색 축 + 사진 다름 → Color Set 그대로(사진은 축이 아님)', () => {
  const [g] = top(analyzeSnapshot(containers({ rootFill: ['#5B7CF0', '#E8906C', '#2FDFF2', '#33CC33'] })));
  assert.deepEqual([g.status, g.colorAxis], ['set', true]);
  assert.equal(g.photoRels, undefined);
});

test('ⓠ 기본 카드 = 글 크기 다수 쪽 — 첫 멤버가 혼자 다르면 둘째 멤버 · label도', () => {
  const [g] = top(analyzeSnapshot(frames({ f12: [88, 118, 118, 118] })));
  assert.deepEqual([g.status, g.defaultIndex, g.label], ['swap', 1, 'Frame 14']);
  assert.deepEqual(g.reshape.map((r) => r.member), [0]);
});

test('CG59-D5 기본 카드 — 글 크기 다수 쪽 가운데 바뀌는 카드가 가장 적은 것 · 같으면 앞 · 다수 쪽 밖은 고르지 않음', () => {
  // 사진 자리가 container 3만 다르면(처음 추정 값) 다수 쪽 1 · 2 · 4 모두 바뀜 1장 → 앞(container 1)
  const s = containers();
  s.nodes.filter((n) => n.name.startsWith('unsplash:')).forEach((n, i) => { n.pos = { x: 0, y: i === 2 ? -60 : -30 }; });
  const [g] = top(analyzeSnapshot(s));
  assert.deepEqual([g.defaultIndex ?? 0, g.reshape.map((r) => r.member)], [0, [2]]);
  // container 3(제목 102)은 다수 쪽 밖 — 사진 자리 셋이 3과 같아도 기본은 다수 쪽에서
  s.nodes.filter((n) => n.name.startsWith('unsplash:')).forEach((n, i) => { n.pos = { x: 0, y: i === 0 ? -30 : -60 }; });
  const [g2] = top(analyzeSnapshot(s));
  assert.deepEqual([g2.defaultIndex, g2.reshape.map((r) => r.member)], [1, [0, 2]]);
});

test('계획 — 초안 기본 멤버 = defaultIndex · swap 단위에 photoPaths · reshape · sizeFree', () => {
  const s = containers();
  const a = analyzeSnapshot(s);
  const gi = a.groups.findIndex((g) => g.status === 'swap');
  assert.equal(initPlan(s, a).drafts[gi].defaultMember, 1);
  const u = buildApprovePlan(a, recommendPlan(s, a), 'v').plan.units.find((x) => x.groupKind === 'swap');
  assert.deepEqual(u.photoPaths, [[0], [1, 0]]);
  assert.deepEqual(u.reshape.map((r) => r.member), [0, 2]);
  assert.equal(u.sizeFree, undefined);
  assert.ok(u.sizeRels.includes('1.2.0'), JSON.stringify(u.sizeRels)); // container 3 제목
  const s2 = frames({ f12: [88, 118, 118, 118] });
  const a2 = analyzeSnapshot(s2);
  const gi2 = a2.groups.findIndex((g) => g.status === 'swap');
  assert.equal(initPlan(s2, a2).drafts[gi2].defaultMember, 1);
  const u2 = buildApprovePlan(a2, recommendPlan(s2, a2), 'v').plan.units.find((x) => x.groupKind === 'swap');
  assert.deepEqual(u2.sizeFree, { w: true, h: false });
  assert.equal(u2.variants.members[0].candidate.join('.'), '1');
});
