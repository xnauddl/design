// B.138 — 비슷한 카드 묶기: 지문 아이콘 한 칸 · icon 차이 · Color 축 · swap 묶음 · Icon 자리 · ④-T(docs/component-system/generator.md §3.9).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSnapshot, colorName, iconKeyOf, iconCompName, recommendPlan, rowLocks, buildApprovePlan, propTables, compPropsOf,
  initPlan, togglePreviewSet, previewSummary, thumbItems, validateDraft, singleList,
} from '../dist/pure.mjs';

function snap(spec) {
  const nodes = []; const stack = []; const cc = new Map();
  for (const [depth, name, type, o = {}] of spec) {
    let path;
    if (depth === 0) path = [];
    else { const pa = stack[depth - 1]; const k = pa.join('.'); const i = cc.get(k) ?? 0; cc.set(k, i + 1); path = [...pa, i]; }
    stack[depth] = path; stack.length = depth + 1;
    nodes.push({ path, id: `n${nodes.length}`, name, type, visible: true, size: { w: o.w ?? 100, h: o.h ?? 40 }, ...(o.fills ? { fills: o.fills } : {}), ...(type === 'TEXT' ? { text: { characters: o.chars ?? name, mixed: false } } : {}), bound: {}, insideInstance: false });
  }
  return { rootId: 'n0', takenAt: 0, nodes, varNames: {} };
}
const solid = (hex) => [{ kind: 'solid', visible: true, hex }];
/** test 파일(node 290:1104) 모양 — 카드 3개: 원(색) › 아이콘(벡터 3 · 1 · 3) · 글 묶음(제목 · 설명). */
function cards(colors = ['#5B7CF0', '#E8906C', '#2FDFF2'], vecs = [3, 1, 3]) {
  const spec = [[0, 'Frame 33', 'FRAME', { w: 1200, h: 467 }]];
  ['Frame 29', 'Frame 33', 'Frame 34'].forEach((nm, i) => {
    spec.push([1, nm, 'FRAME', { w: 356, h: 467, fills: solid('#F3F8F8') }]);
    spec.push([2, 'Frame 31', 'FRAME', { w: 133, h: 133, fills: solid(colors[i]) }]);
    spec.push([3, ['solar:calendar-broken', 'ant-design:safety-certificate-outlined', 'tabler:pig-money'][i], 'FRAME', { w: i ? 67 : 56, h: i ? 67 : 56, fills: [] }]);
    for (let v = 0; v < vecs[i]; v++) spec.push([4, 'Vector', 'VECTOR', { w: 30 + i, h: 30 }]);
    spec.push([2, 'Frame 32', 'FRAME', { w: 271, h: 140 }]);
    spec.push([3, 'Title', 'TEXT', { chars: ['Book & relax', 'Smart checklist', 'Save more'][i] }]);
    spec.push([3, 'Body', 'TEXT', { chars: `body ${i}` }]);
  });
  return snap(spec);
}

test('① 지문 아이콘 한 칸 — 벡터 수가 달라도 한 묶음 · ③ Color 축(Blue · Orange · Cyan) · icon 차이는 근거에만', () => {
  const a = analyzeSnapshot(cards());
  assert.equal(a.groups.length, 1);
  const g = a.groups[0];
  assert.deepEqual([g.status, g.label, g.colorAxis], ['set', 'Frame 29', true]);
  assert.deepEqual(g.axes.map((x) => [x.axis, x.values]), [['Color', ['Blue', 'Orange', 'Cyan']]]);
  assert.deepEqual(g.diffs, [], 'Color가 멤버를 모두 나누므로 "차이" 줄 없음');
  assert.ok(g.evidence.some((e) => e.kind === 'propDiff' && /icon:3/.test(e.detail ?? '')));
  assert.deepEqual(g.iconSlots.map((s) => s.rel), ['0.0']);
  assert.equal(new Set(g.iconSlots[0].keys).size, 3);
});

test('⑥ 색이 같고 아이콘(+글)만 다르면 swap 묶음 · 분석 요약 g에 셈', () => {
  const a = analyzeSnapshot(cards(['#5B7CF0', '#5B7CF0', '#5B7CF0']));
  assert.deepEqual(a.groups.map((g) => [g.status, g.heldWhy]), [['swap', undefined]]);
  assert.ok(!a.singles.some((p) => p.length === 1), '멤버는 단일에 없음');
});

test('② iconKey — 이름만 다른 같은 그림은 같음 · 벡터 모양이 다르면 다름 · 크기 포함', () => {
  const v = (data) => ({ type: 'VECTOR', x: 1, y: 2, width: 10, height: 10, vectorPaths: [{ windingRule: 'NONZERO', data }], fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }] });
  const icon = (name, data, w = 24) => ({ type: 'FRAME', name, width: w, height: w, children: [v(data)] });
  assert.equal(iconKeyOf(icon('a:x', 'M0 0L1 1')), iconKeyOf(icon('b:y', 'M0 0L1 1')));
  assert.notEqual(iconKeyOf(icon('a', 'M0 0L1 1')), iconKeyOf(icon('a', 'M0 0L2 2')));
  assert.notEqual(iconKeyOf(icon('a', 'M0 0L1 1')), iconKeyOf(icon('a', 'M0 0L1 1', 32)));
  assert.equal(iconCompName('solar:calendar-broken'), 'Icon / calendar-broken');
  assert.equal(iconCompName('pig'), 'Icon / pig');
  assert.equal(iconCompName(' : '), 'Icon / :');
});

test('③ 색 이름 표 — 경계 14 · 15 · 무채색 · 같은 이름은 " 2"', () => {
  assert.equal(colorName('#FF3B00'), 'Red'); // 13.9° → 14
  assert.equal(colorName('#FF4000'), 'Orange'); // 15.1° → 15
  assert.deepEqual(['#FFFFFF', '#111111', '#808080'].map(colorName), ['White', 'Black', 'Gray']);
  assert.deepEqual(['#5B7CF0', '#E8906C', '#2FDFF2'].map(colorName), ['Blue', 'Orange', 'Cyan']);
  const a = analyzeSnapshot(cards(['#5B7CF0', '#3355FF', '#2FDFF2']));
  assert.deepEqual(a.groups[0].axes[0].values, ['Blue', 'Blue 2', 'Cyan']);
});

test('③ 이름 축이 있으면 Color를 채우지 않음(이름이 정본)', () => {
  const s = snap([[0, 'Row', 'FRAME'], [1, 'Pill / Small', 'FRAME', { w: 80, fills: solid('#FF0000') }], [1, 'Pill / Large', 'FRAME', { w: 120, fills: solid('#0000FF') }]]);
  const g = analyzeSnapshot(s).groups[0];
  assert.deepEqual(g.axes.map((x) => x.axis), ['Size']);
  assert.equal(g.colorAxis, undefined);
});

test('추천 · Icon 자리 잠금 · 강제 의존 좁힘(Icon 자리 단위만) · 속성 줄(Swap Icon 켬 · Text perVariant)', () => {
  const s = cards();
  const a = analyzeSnapshot(s);
  const p = recommendPlan(s, a);
  assert.deepEqual(Object.values(p.pickSets), [['0', '1', '2']]);
  const locks = rowLocks(a, p);
  assert.deepEqual([...locks.singles.keys()], ['0.0.0', '1.0.0', '2.0.0']);
  assert.ok([...locks.singles.values()].every((l) => l.tail === 'icon'));
  const ap = buildApprovePlan(a, p, 'v');
  assert.deepEqual(ap.plan.units.map((u) => [u.kind, u.groupKind]), [['set', 'color']], '안쪽 원 · 아이콘은 강제 의존 아님');
  assert.deepEqual(ap.forced, []);
  const [t] = propTables(s, a, ap.plan.units, {});
  const icon = t.rows.find((r) => r.iconSlot);
  assert.deepEqual([icon.kind, icon.name, icon.on, icon.locked, icon.mainName], ['INSTANCE_SWAP', 'Icon', true, false, 'Icon / calendar-broken']);
  const title = t.rows.find((r) => r.layerName === 'Title');
  assert.deepEqual([title.on, title.locked, title.perVariant, title.text], [true, false, true, 'Book & relax']);
  const cp = compPropsOf(t);
  assert.deepEqual(cp.find((x) => x.iconSlot).iconSlot, { path: [0, 0] });
  assert.equal(cp.find((x) => x.iconSlot).mainKey, undefined);
  // 아이콘 단일을 저장된 계획에서 켜 두어도 Icon 자리가 앞섬(만들지 않음)
  const p2 = { ...p, pickSingles: ['0.0.0'] };
  assert.deepEqual(buildApprovePlan(a, p2, 'v').plan.units.map((u) => u.id), ap.plan.units.map((u) => u.id));
  // 원 Frame을 켜면 링크(사용자가 켠 것만 자식)
  const p3 = { ...p, pickSingles: ['0.0'] };
  const ap3 = buildApprovePlan(a, p3, 'v');
  assert.ok(ap3.plan.units.find((u) => u.groupKind === 'color').links.some((l) => l.unit === 'single:0.0'));
});

test('⑥ swap 단위 — kind single · 멤버 = 기본 · swapMembers 3 · 안쪽 잠금 · walk 멈춤 · 그림 = 멤버마다', () => {
  const s = cards(['#5B7CF0', '#5B7CF0', '#5B7CF0']);
  const a = analyzeSnapshot(s);
  const base = initPlan(s, a);
  assert.equal(base.drafts[0].kind, 'swap');
  assert.equal(validateDraft(base.drafts[0]), null);
  const p = recommendPlan(s, a);
  assert.deepEqual(Object.values(p.pickSets), [['']]);
  const ap = buildApprovePlan(a, p, 'v');
  const u = ap.plan.units[0];
  assert.deepEqual([ap.plan.units.length, u.id.startsWith('swap:'), u.kind, u.groupKind, u.variants.members.length, u.swapMembers.length], [1, true, 'single', 'swap', 1, 3]);
  assert.deepEqual(u.links, []);
  const locks = rowLocks(a, p);
  assert.equal(locks.singles.get('1.0').tail, 'swapInner');
  assert.equal(locks.singles.get('1.0.0').tail, 'icon');
  // 잠긴 단일은 저장 값이 켬이어도 만들지 않고, swap을 끄면 저장 값대로
  const kept = { ...p, pickSingles: ['1.0'] };
  assert.equal(buildApprovePlan(a, kept, 'v').plan.units.length, 1);
  assert.deepEqual(previewSummary(a, kept), { k: 1, n: 1 });
  const off = togglePreviewSet(kept, p.drafts[0].key);
  assert.deepEqual(off.pickSingles, ['1.0']);
  assert.ok(buildApprovePlan(a, off, 'v').plan.units.some((x) => x.id === 'single:1.0'));
  assert.ok(singleList(a, off).every((x) => x.path.length > 1));
  assert.deepEqual(thumbItems(s, a, p, p, u.id).map((x) => x.label), ['Frame 29', 'Frame 33', 'Frame 34']);
});

test('⑥ 부모 단위 walk는 켠 swap 멤버 자리에서 멈춤', () => {
  const s = cards(['#5B7CF0', '#5B7CF0', '#5B7CF0']);
  const a = analyzeSnapshot(s);
  const p = recommendPlan(s, a);
  // 분석 컨테이너 자체는 후보가 아니므로, 바깥 Frame을 단일로 켠 경우를 흉내 낼 후보가 없다 — swap 멤버가 어떤 단위의 링크 대상도 아님만 본다
  const ap = buildApprovePlan(a, { ...p, pickSingles: ['0.0', '0.1'] }, 'v');
  assert.equal(ap.plan.units.length, 1, '⑥ 안쪽 단일은 잠겨 만들지 않음');
});

test('⑭ 적용한 원본(숨김 · replacedBy)은 그 아래까지 후보에서 빠지고 applied 수 · 남은 둘이 새 Color 묶음', () => {
  const s = cards();
  const top = s.nodes.find((n) => n.path.length === 1 && n.path[0] === 0);
  top.visible = false;
  top.applied = true;
  const a = analyzeSnapshot(s);
  assert.equal(a.applied, 1);
  assert.ok(!a.candidates.some((c) => c.path[0] === 0));
  assert.deepEqual(a.groups.map((g) => [g.status, g.axes[0]?.values]), [['set', ['Orange', 'Cyan']]]);
  assert.equal(analyzeSnapshot(cards()).applied, undefined);
});

test('④-N 이름을 바꾸지 않은 글(레이어 이름 = 글) — 글자 크기 순 Title · Body · 하나면 Label · 바꾼 이름은 그대로', async () => {
  const { contentNamed } = await import('../dist/pure.mjs');
  assert.equal(contentNamed('Book & relax', 'Book  &\nrelax'), true);
  assert.equal(contentNamed('Title', 'Book & relax'), false);
  const s = cards();
  // 실제 test 파일처럼: 레이어 이름 = 글 · 설명이 더 작음
  for (const n of s.nodes) if (n.type === 'TEXT') { n.name = n.text.characters; n.text.fontSize = /^body/.test(n.text.characters) ? 12 : 16; }
  // 설명을 먼저 둬도(나무 순서) 큰 글이 Title
  const a = analyzeSnapshot(s);
  const ap = buildApprovePlan(a, recommendPlan(s, a), 'v');
  const [t] = propTables(s, a, ap.plan.units, {});
  const texts = t.rows.filter((r) => r.kind === 'TEXT');
  assert.deepEqual(texts.map((r) => [r.text, r.name]), [['Book & relax', 'Title'], ['body 0', 'Body']]);
  // 한 글만 이름 그대로 · 다른 글은 바꾼 이름 → 바꾼 이름은 그대로, 남은 하나는 Label
  const s2 = cards();
  for (const n of s2.nodes) if (n.type === 'TEXT' && n.name === 'Body') n.name = n.text.characters;
  const a2 = analyzeSnapshot(s2);
  const [t2] = propTables(s2, a2, buildApprovePlan(a2, recommendPlan(s2, a2), 'v').plan.units, {});
  assert.deepEqual(t2.rows.filter((r) => r.kind === 'TEXT').map((r) => r.name), ['Title', 'Label']);
});

test('B.139 §3.10 ⑦ Icon 자리를 보이고 숨기는 Boolean은 "Show Icon"', () => {
  const s = cards();
  const a = analyzeSnapshot(s);
  const [t] = propTables(s, a, buildApprovePlan(a, recommendPlan(s, a), 'v').plan.units, {});
  const b = t.rows.filter((r) => r.kind === 'BOOLEAN');
  assert.ok(b.length >= 1, JSON.stringify(t.rows.map((r) => [r.kind, r.layerName])));
  const slot = b.find((r) => r.layerPath.join('.') === '0.0');
  assert.equal(slot?.name, 'Show Icon');
});

// B.158 FX-D3 — 아이콘 열쇠가 그라데이션 · 이미지 채움을 구분(단색 글은 그대로)
test('B.158 FX-D3 — 그라데이션 색 · 방향 · 이미지 hash가 다르면 다른 열쇠, 단색 열쇠 글은 고치기 전과 같다', () => {
  const tf = [[1, 0, 0], [0, 1, 0]];
  const grad = (c, t = tf) => ({ type: 'GRADIENT_LINEAR', visible: true, opacity: 1, gradientTransform: t, gradientStops: [{ position: 0, color: { r: c, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } }] });
  const img = (h) => ({ type: 'IMAGE', visible: true, opacity: 1, imageHash: h, scaleMode: 'FILL' });
  const ic = (fill) => ({ type: 'FRAME', width: 24, height: 24, children: [{ type: 'VECTOR', x: 2, y: 2, width: 20, height: 20, fills: [fill], strokes: [], strokeWeight: 1, vectorPaths: [{ windingRule: 'NONZERO', data: 'M0 0L1 1' }] }] });
  assert.notEqual(iconKeyOf(ic(grad(1))), iconKeyOf(ic(grad(0.5))));
  assert.notEqual(iconKeyOf(ic(grad(1))), iconKeyOf(ic(grad(1, [[0, 1, 0], [-1, 0, 1]]))));
  assert.equal(iconKeyOf(ic(grad(1))), iconKeyOf(ic(grad(1))));
  assert.notEqual(iconKeyOf(ic(img('aaa'))), iconKeyOf(ic(img('bbb'))));
  assert.notEqual(iconKeyOf(ic(img(null))), iconKeyOf(ic(img('bbb'))));
  // 단색 — 고치기 전 글(B.138)과 한 글자도 같음
  const solidIc = ic({ type: 'SOLID', visible: true, opacity: 1, color: { r: 1, g: 0.5, b: 0 } });
  assert.equal(iconKeyOf(solidIc), '24x24#0/VECTOR/2/2/20/20//SOLID:1,0.5,0:1//1/191d2b9//'); // main 13054f4 dist로 계산한 글
});
