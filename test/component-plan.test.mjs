// Component Generator 3단계 검토 · 4단계 범위 계획(docs/component-system/generator.md §3.2 — B.107a · CG7-D1–CG7-D9).
// 받기 조건 · 미리 채운 값 · 단일 목록 · 조합 고르기 · 생성 계획 검사.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSnapshot, initPlan, initDraft, prefillValues, validateDraft, validatePlan, planTouched, dupeCombos, comboKey,
  setAxisName, setValueName, setDefault, setUse, takeDraft, rejectDraft, takenCombos, effectiveCombos, setCheck,
  toggleSet, toggleCombo, comboLocked, singleList, toggleSingle, scopeSummary, buildPlan,
} from '../dist/pure.mjs';

/** 스냅샷 — spec: [깊이, 이름, 종류, 옵션](component.test.mjs와 같은 꼴). */
function snap(spec) {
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
      path, id: `n${nodes.length}`, name, type, visible: !o.hidden,
      size: { w: o.w ?? 100, h: o.h ?? 40 },
      ...(o.fills ? { fills: o.fills } : {}),
      ...(type === 'TEXT' ? { text: { characters: o.chars ?? name, mixed: false } } : {}),
      ...(type === 'INSTANCE' ? { instance: { mainKey: o.main ?? name, mainName: o.mainName ?? o.main ?? name, remote: false, inSet: false } } : {}),
      ...(o.changed ? { changed: true } : {}),
      bound: {},
      insideInstance: false,
    });
  }
  return { rootId: 'n0', takenAt: 0, nodes, varNames: {} };
}
const fill = (hex) => [{ kind: 'solid', visible: true, hex }];
const pill = (main, o = {}, d = o.d ?? 1) => [[d, 'PillGroup', 'FRAME', o.fr ?? {}], [d + 1, 'Row', 'INSTANCE', { main, mainName: o.mainName ?? main }], [d + 1, 'Label', 'TEXT', { chars: o.chars ?? 'x' }]];

/* 사례: Button × 3(축 둘 · 빠진 조합 1) · Badge × 3(같은 조합 둘) · PillGroup × 3(축 없음) · Tag / Chip(충돌) · Toolbar · Icon / Close(단일). */
const btn = (name, w, hex) => [[2, name, 'FRAME', { w, fills: fill(hex) }], [3, 'Label', 'TEXT']];
const badge = (name, w, hex) => [[2, name, 'FRAME', { w, fills: fill(hex) }], [3, 'Dot', 'RECTANGLE'], [3, 'Count', 'TEXT']];
const S = snap([
  [0, 'Components', 'FRAME'],
  [1, 'Buttons', 'FRAME'],
  ...btn('Button / Small / Primary', 80, '#0c8ce9'), ...btn('Button / Small / Secondary', 80, '#ffffff'), ...btn('Button / Large / Primary', 120, '#0c8ce9'),
  [1, 'Badges', 'FRAME'],
  ...badge('Badge / Small', 20, '#111111'), ...badge('Badge / Small', 20, '#222222'), ...badge('Badge / Large', 30, '#111111'),
  [1, 'List', 'FRAME'],
  ...pill('Row/accent', { d: 2 }), ...pill('Row/legacy-link', { d: 2 }), ...pill('Row/family', { d: 2 }),
  [1, 'Row', 'FRAME'],
  [2, 'Tag / Small', 'FRAME', { w: 7, fills: fill('#333333') }], [3, 'Shape', 'ELLIPSE'],
  [2, 'Chip / Small', 'FRAME', { w: 7, fills: fill('#444444') }], [3, 'Shape', 'ELLIPSE'],
  [1, 'Toolbar', 'FRAME'],
  [2, 'Icon / Close', 'FRAME', { w: 16, h: 16, hidden: true }], [3, 'Glyph', 'VECTOR'],
]);
const A = analyzeSnapshot(S);
const G = (label) => A.groups.findIndex((g) => g.label.startsWith(label));
const keyOf = (label) => initPlan(S, A).drafts[G(label)].key;
const names = (list) => list.map((s) => S.nodes.find((n) => n.path.join('.') === s.path.join('.')).name);

test('사례 — 묶음 넷(Set 둘 · 축 없음 · 충돌) · 초안 종류', () => {
  assert.deepEqual(A.groups.map((g) => [g.label, g.status, g.heldWhy ?? '']), [
    ['Button', 'set', ''], ['Badge', 'set', ''], ['PillGroup · PillGroup · PillGroup', 'held', 'noAxis'], ['Tag / Small · Chip / Small', 'held', 'conflict'],
  ]);
  const p = initPlan(S, A);
  assert.deepEqual(p.drafts.map((d) => [d.kind, d.state]), [['set', 'none'], ['set', 'none'], ['noAxis', 'none'], ['blocked', 'none']]);
  assert.equal(planTouched(p), false);
  // Set 후보: 분석이 제안한 축 · 값(자동) · 표 순서 = 축 값 순서 · 기본 = 첫 줄
  const b = p.drafts[0];
  assert.deepEqual(b.axes.map((a) => [a.name, a.values.map((v) => v.name)]), [[{ name: 'Size', origin: 'suggested' }, ['Small', 'Large']], [{ name: 'Type', origin: 'suggested' }, ['Primary', 'Secondary']]]);
  assert.deepEqual(b.order, [0, 1, 2]);
  assert.equal(b.defaultMember, 0);
});

test('받기 조건 — 축 이름 · 값 · = , · 같은 조합 쓸 멤버 · 받을 수 없는 묶음', () => {
  let p = initPlan(S, A);
  const [bt, bd, pg, tg] = p.drafts.map((d) => d.key);
  assert.equal(validateDraft(p.drafts[0]), null);
  assert.equal(validateDraft(setAxisName(p, bt, 0, ' ').drafts[0]), 'axisEmpty');
  assert.equal(validateDraft(setAxisName(p, bt, 1, 'Size').drafts[0]), 'axisDup');
  assert.equal(validateDraft(setValueName(p, bt, 1, 1, 'Primary').drafts[0]), 'values');
  assert.equal(validateDraft(setValueName(p, bt, 1, 1, '').drafts[0]), 'values');
  assert.equal(validateDraft(setValueName(p, bt, 0, 0, 'size=lg').drafts[0]), 'badChar');
  assert.equal(validateDraft(setAxisName(p, bt, 0, 'a,b').drafts[0]), 'badChar');
  // 고친 칸은 사용자 값 — 지워도 자동으로 돌아가지 않음
  const ed = setValueName(p, bt, 1, 0, '').drafts[0].axes[1].values[0];
  assert.deepEqual(ed, { name: '', origin: 'user' });
  // Badge — 같은 조합(Small) 둘: 쓸 멤버를 고르기 전에는 받을 수 없음
  const d = p.drafts[1];
  assert.deepEqual(dupeCombos(d), { 0: [0, 1] });
  assert.equal(validateDraft(d), 'dupPick');
  p = setUse(p, bd, '0', 1);
  assert.equal(validateDraft(p.drafts[1]), null);
  // 축 없음 — 축 이름 빈 칸에서 시작
  assert.equal(validateDraft(p.drafts[2]), 'axisEmpty');
  assert.equal(validateDraft(setAxisName(p, pg, 0, 'Type').drafts[2]), null);
  assert.equal(validateDraft(setValueName(setAxisName(p, pg, 0, 'Type'), pg, 0, 2, 'accent').drafts[2]), 'values');
  // 충돌 묶음은 Set으로 받을 수 없음(CG7-D4)
  assert.equal(validateDraft(p.drafts[3]), 'blocked');
  void tg;
});

test('미리 채운 값 — 인스턴스 메인 이름(마지막 / 뒤) → 채움 hex · 글자는 쓰지 않음 · 모두 다를 때만', () => {
  const d = initDraft(S, A.groups[G('PillGroup')]);
  assert.equal(d.prefill, 'instanceMain');
  assert.deepEqual(d.axes[0].values, [{ name: 'accent', origin: 'suggested' }, { name: 'legacy-link', origin: 'suggested' }, { name: 'family', origin: 'suggested' }]);
  assert.deepEqual(d.hints, ['Row/accent', 'Row/legacy-link', 'Row/family']);
  assert.deepEqual(d.axes[0].name, { name: '', origin: 'user' });
  // 인스턴스 메인이 모두 다르지 않으면 채움 색
  const f = snap([[0, 'P', 'FRAME'], ...pill('Row/a', { fr: { fills: fill('#111111') } }), ...pill('Row/a', { fr: { fills: fill('#222222') } }), ...pill('Row/b', { fr: { fills: fill('#333333') } })]);
  const pf = prefillValues(f, analyzeSnapshot(f).groups[0].members);
  assert.deepEqual(pf, { from: 'fill', values: ['#111111', '#222222', '#333333'], hints: ['#111111', '#222222', '#333333'] });
  // 마지막 단계가 같으면(메인 key는 달라도) 그 차이는 쓰지 않음 → 빈 칸
  const same = snap([[0, 'P', 'FRAME'], ...pill('A/row', { chars: 'one' }), ...pill('B/row', { chars: 'two' })]);
  const g = analyzeSnapshot(same).groups[0];
  assert.equal(g.heldWhy, 'noAxis');
  assert.equal(prefillValues(same, g.members), null, '글자 차이(one · two)는 값으로 쓰지 않는다');
  const e = initDraft(same, g);
  assert.deepEqual(e.axes[0].values.map((v) => v.name), ['', '']);
  assert.equal(e.prefill, null);
});

test('단일 목록 — Set 후보 멤버는 정하지 않음 · 받지 않음 모두 빠짐 · 받은 축 없음 멤버 빠짐 · 꼬리 아이콘 맨 앞', () => {
  let p = initPlan(S, A);
  const base = singleList(A, p);
  assert.deepEqual(names(base), ['Buttons', 'Badges', 'List', 'PillGroup', 'PillGroup', 'PillGroup', 'Row', 'Tag / Small', 'Chip / Small', 'Toolbar', 'Icon / Close']);
  assert.deepEqual(base.find((s) => s.key === base[7].key).tags, [{ k: 'parent', path: [3] }, { k: 'conflict' }]);
  assert.deepEqual(base[10].tags.map((t) => t.k), ['icon', 'hidden', 'parent', 'bool']); // 시안 "아이콘 · 숨김 · 부모 후보 Toolbar 안 · Boolean 후보에도 있음"
  // Button을 받지 않아도 멤버는 단일로 돌아오지 않음(CG7-D9)
  p = rejectDraft(p, keyOf('Button'));
  assert.equal(singleList(A, p).length, 11);
  // 축 없음 묶음을 받으면 멤버 수만큼 준다(3단계 단일 개수 = 4단계 줄 수)
  const pg = keyOf('PillGroup');
  p = takeDraft(setAxisName(p, pg, 0, 'Type'), pg);
  assert.deepEqual(names(singleList(A, p)), ['Buttons', 'Badges', 'List', 'Row', 'Tag / Small', 'Chip / Small', 'Toolbar', 'Icon / Close']);
  // 받음을 풀면 다시 는다 · 그 사이 고른 단일은 목록에 없으면 세지 않는다
  assert.equal(singleList(A, rejectDraft(p, pg)).length, 11);
});

test('분석 중 바뀜 — 바뀐 후보 자신은 단일 목록에 없음 · done 멤버는 꼬리 "분석 중 바뀜" · 받을 수 없음', () => {
  const s = snap([[0, 'P', 'FRAME'], [1, 'Card / Small', 'FRAME', { w: 1, changed: true }], [1, 'Card / Large', 'FRAME', { w: 2 }]]);
  const a = analyzeSnapshot(s);
  assert.equal(a.groups[0].heldWhy, 'changed');
  const p = initPlan(s, a);
  assert.equal(validateDraft(p.drafts[0]), 'blocked');
  const list = singleList(a, p);
  assert.deepEqual(list.map((x) => [x.key, x.tags]), [['1', [{ k: 'changed' }]]]);
});

test('조합 고르기 — 처음 0 · Set 체크 전체/0/섞임 · 기본 Variant 함께 · 잠금 · 빠진 조합 · 쓸 멤버로 안 고른 멤버는 만들지 않음', () => {
  let p = initPlan(S, A);
  const bt = keyOf('Button');
  const bd = keyOf('Badge');
  p = takeDraft(p, bt);
  p = takeDraft(setUse(p, bd, '0', 1), bd);
  assert.equal(p.version, 2);
  const d = () => p.drafts[0];
  const { found, missing, total } = takenCombos(d());
  assert.deepEqual(found.map((f) => [f.label, f.isDefault]), [['Small / Primary', true], ['Small / Secondary', false], ['Large / Primary', false]]);
  assert.deepEqual([missing, total], [['Large / Secondary'], 4]);
  assert.equal(setCheck(p, d()), 'off'); // CG7-D3 — 처음엔 아무것도 고르지 않음
  assert.deepEqual(scopeSummary(A, p), { n: 0, a: 0, b: 0 });
  p = toggleSet(p, bt);
  assert.equal(setCheck(p, d()), 'on');
  p = toggleSet(p, bt);
  assert.equal(setCheck(p, d()), 'off');
  // 기본이 아닌 조합 하나 → 기본 Variant가 함께 들어감 · 섞임 · 기본 줄은 잠김
  p = toggleCombo(p, bt, found[2].combo);
  assert.deepEqual(effectiveCombos(p, d()), [found[0].combo, found[2].combo]);
  assert.equal(setCheck(p, d()), 'mixed');
  assert.equal(comboLocked(p, d(), found[0].combo), true);
  assert.deepEqual(effectiveCombos(toggleCombo(p, bt, found[0].combo), d()), effectiveCombos(p, d()), '잠긴 기본 줄은 끌 수 없음');
  // 섞임에서 Set 체크 → 전체
  assert.equal(setCheck(toggleSet(p, bt), d()), 'on');
  // 다른 것을 끄면 기본만 남고, 그때는 끌 수 있음
  p = toggleCombo(p, bt, found[2].combo);
  assert.equal(comboLocked(p, d(), found[0].combo), false);
  p = toggleCombo(p, bt, found[0].combo);
  assert.equal(setCheck(p, d()), 'off');
  // Badge — 같은 조합 Small에서 두 번째 멤버를 씀 · 첫 번째 멤버는 만들지 않음
  p = toggleSet(p, bd);
  p = toggleSet(p, bt);
  const single = singleList(A, p).find((s) => S.nodes.find((n) => n.path.join('.') === s.key).name === 'Toolbar');
  p = toggleSingle(p, single.key);
  assert.deepEqual(scopeSummary(A, p), { n: 3, a: 2, b: 1 });
  assert.equal(planTouched(p), true);
  const plan = buildPlan(A, p);
  assert.deepEqual(plan.units.map((u) => [u.kind, u.variants.members.length, u.variants.selected.length]), [['set', 3, 3], ['set', 2, 2], ['single', 1, 1]]);
  const badge = plan.units[1];
  assert.deepEqual(badge.variants.members.map((m) => m.nodeId), ['n12', 'n15'], 'Badge / Small 첫 멤버(n9)는 만들지 않음');
  assert.deepEqual(badge.properties.map((x) => [x.name, x.values.map((v) => v.name), x.defaultValueId]), [['Size', ['Small', 'Large'], 'p0v0']]);
  assert.deepEqual(validatePlan(plan), []);
});

test('받지 않기 — 받은 값 · 4단계 고름을 지우고 고친 이름은 남김 · 다시 받으면 새 버전 · 기본 Variant 바꾸면 고름에 따라감', () => {
  const bt = keyOf('Button');
  let p = takeDraft(setValueName(initPlan(S, A), bt, 1, 0, 'Main'), bt);
  p = toggleSet(p, bt);
  assert.equal(takenCombos(p.drafts[0]).found[0].label, 'Small / Main');
  const r = rejectDraft(p, bt);
  assert.equal(r.drafts[0].state, 'no');
  assert.equal(r.drafts[0].taken, undefined);
  assert.equal(r.pickSets[bt], undefined);
  assert.equal(r.drafts[0].axes[1].values[0].name, 'Main');
  assert.equal(buildPlan(A, r).units.length, 0, '받지 않은 Set 후보는 만들지 않음');
  // 기본 Variant를 Large / Primary로 바꿔 다시 받음 → 고른 조합에 새 기본이 들어감
  let q = takeDraft(setDefault(p, bt, 2), bt);
  assert.equal(q.version, 2);
  q = { ...q, pickSets: { [bt]: [comboKey(q.drafts[0].taken, 1)] } };
  assert.deepEqual(effectiveCombos(q, q.drafts[0]).sort(), ['0.1', '1.0']);
  assert.equal(buildPlan(A, q).units[0].variants.defaultCombo, '1.0');
});

test('validatePlan — §7.1 속성 · 조합 줄', () => {
  const bt = keyOf('Button');
  const p = toggleSet(takeDraft(initPlan(S, A), bt), bt);
  const plan = buildPlan(A, p);
  assert.deepEqual(validatePlan(plan), []);
  const u = structuredClone(plan.units[0]);
  u.properties[1].name = 'Size';
  u.properties[0].values[1].name = 'Small';
  u.variants.selected = ['1.1', ...u.variants.selected.filter((c) => c !== '0.0')];
  assert.deepEqual(validatePlan({ ...plan, units: [u] }).map((x) => x.code).sort(), ['defaultOutside', 'notFound', 'propDup', 'valueDup']);
});
