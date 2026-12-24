// Component Generator 2 미리보기(docs/component-system/generator.md §3.7 — B.115 · CG15-D1–D3).
// 줄 켜기 합침 · 마지막 조합 끔 · 켠 Set 고치기 · 불러올 때 정리 · 예고 계획 · 요약.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSnapshot, initPlan, setAxisName, setUse, setDefault, takeDraft, effectiveCombos, setCheck, singleList, toggleSingle, planTouched,
  setOn, fixKeys, togglePreviewSet, togglePreviewCombo, syncOnSet, normalizeLoaded, planWithOn, previewSummary, buildApprovePlan,
  recommendPlan, needsReanalyzeConfirm, samePlanDecisions, thumbItems, refreshTarget,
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


test('B.115 줄 켜기 — 끔 → 받기 + 찾은 조합 전체 · 켬 → 받지 않음 · 섞임 → 전체 · 검사 실패면 그대로', () => {
  let p = initPlan(S, A);
  const [bt, bd, pg, tg] = p.drafts.map((d) => d.key);
  assert.equal(setOn(p, p.drafts[0]), false);
  p = togglePreviewSet(p, bt);
  assert.equal(p.drafts[0].state, 'yes');
  assert.equal(setCheck(p, p.drafts[0]), 'on');
  assert.equal(effectiveCombos(p, p.drafts[0]).length, 3);
  assert.equal(p.version, 1);
  // 섞임 → 전체
  const mixed = togglePreviewCombo(p, bt, effectiveCombos(p, p.drafts[0])[2]);
  assert.equal(setCheck(mixed, mixed.drafts[0]), 'mixed');
  assert.equal(setCheck(togglePreviewSet(mixed, bt), mixed.drafts[0]), 'on');
  // 켬 → 받지 않음(고른 조합 지움)
  const off = togglePreviewSet(p, bt);
  assert.equal(off.drafts[0].state, 'no');
  assert.equal(off.pickSets[bt], undefined);
  assert.equal(setOn(off, off.drafts[0]), false);
  // 받지 않음에서 다시 켜면 지금 입력값으로 다시 받음
  const renamed = setAxisName(off, bt, 0, 'Scale');
  const back = togglePreviewSet(renamed, bt);
  assert.equal(back.drafts[0].taken.axes[0].name, 'Scale');
  // 검사 실패(같은 조합 쓸 멤버 · 축 이름 없음) · 충돌 묶음 — 그대로
  assert.equal(togglePreviewSet(p, bd), p);
  assert.equal(togglePreviewSet(p, pg), p);
  assert.equal(togglePreviewSet(p, tg), p);
  const pOk = togglePreviewSet(setAxisName(p, pg, 0, 'Type'), pg);
  assert.equal(setOn(pOk, pOk.drafts[2]), true);
  // 축 없음 묶음을 켜면 멤버가 단일 목록에서 빠지고, 끄면 돌아옴
  const n0 = singleList(A, p).length;
  assert.equal(singleList(A, pOk).length, n0 - 3);
  assert.equal(singleList(A, togglePreviewSet(pOk, pg)).length, n0);
});

test('B.115 마지막 조합 끔 = 받지 않음 · 기본 Variant만 남으면 끌 수 있음', () => {
  let p = togglePreviewSet(initPlan(S, A), initPlan(S, A).drafts[0].key);
  const bt = p.drafts[0].key;
  const combos = effectiveCombos(p, p.drafts[0]);
  const def = combos[0];
  for (const c of combos.slice(1)) p = togglePreviewCombo(p, bt, c);
  assert.deepEqual(effectiveCombos(p, p.drafts[0]), [def]);
  p = togglePreviewCombo(p, bt, def);
  assert.equal(p.drafts[0].state, 'no');
  assert.equal(p.pickSets[bt], undefined);
});

test('B.115 켠 Set 고치기 — 맞을 때마다 받은 값에 반영(고른 조합 그대로) · 틀린 동안은 받은 값 유지 · fixKeys', () => {
  let p = togglePreviewSet(initPlan(S, A), initPlan(S, A).drafts[0].key);
  const bt = p.drafts[0].key;
  const picks = p.pickSets[bt];
  p = syncOnSet(setAxisName(p, bt, 1, 'Tone'), bt);
  assert.equal(p.drafts[0].taken.axes[1].name, 'Tone');
  assert.deepEqual(p.pickSets[bt], picks);
  const bad = setAxisName(p, bt, 1, '');
  assert.equal(syncOnSet(bad, bt), bad);
  assert.equal(bad.drafts[0].taken.axes[1].name, 'Tone');
  assert.deepEqual(fixKeys(bad), [bt]);
  assert.deepEqual(fixKeys(p), []);
  // 꺼진 줄은 고쳐도 반영하지 않음 · fixKeys에 들지 않음
  const off = togglePreviewSet(p, bt);
  assert.deepEqual(fixKeys(setAxisName(off, bt, 0, '')), []);
  assert.equal(syncOnSet(setDefault(off, bt, 2), bt).drafts[0].state, 'no');
});

test('B.115 불러올 때 정리 — 받음 · 만들 조합 0 → 받지 않음(버전 · 확인 조건 그대로) · 바꿀 것 없으면 같은 객체', () => {
  const p0 = initPlan(S, A);
  const bt = p0.drafts[0].key;
  const taken = takeDraft(p0, bt); // 옛 계획 — 3단계에서 받았지만 4단계에서 고르지 않음
  assert.equal(normalizeLoaded(p0), p0);
  const n = normalizeLoaded(taken);
  assert.equal(n.drafts[0].state, 'no');
  assert.equal(n.drafts[0].taken, undefined);
  assert.equal(n.version, taken.version);
  assert.equal(planTouched(n), planTouched(taken));
  const on = togglePreviewSet(p0, bt);
  assert.equal(normalizeLoaded(on), on);
});

test('B.115 예고 계획 — 꺼진 줄을 켠 것으로 친 계획 · 켤 수 없으면 null · 요약은 강제 의존 빼고', () => {
  const p = initPlan(S, A);
  const [bt, bd] = p.drafts.map((d) => d.key);
  const q = planWithOn(A, p, `set:${bt}`);
  assert.ok(q && setOn(q, q.drafts[0]));
  assert.equal(planWithOn(A, p, `set:${bd}`), null);
  const sg = singleList(A, p)[0].key;
  const q2 = planWithOn(A, p, `single:${sg}`);
  assert.ok(q2.pickSingles.includes(sg));
  assert.equal(planWithOn(A, q2, `single:${sg}`), q2);
  assert.ok(buildApprovePlan(A, q, 'v').plan.units.some((u) => u.id === `set:${bt}`));
  assert.deepEqual(previewSummary(A, p), { k: 0, n: 0 });
  assert.deepEqual(previewSummary(A, toggleSingle(q, sg)), { k: 2, n: 4 });
  void setUse;
});


/* ---------- B.137 추천 켜기 · 다시 분석 확인 · 그림 줄(generator.md §3.8 ① · ②) ---------- */
test('B.137 추천 — 검사 통과 + 조합 2+ Set만 켬(Badge 같은 조합 · 축 없음 · 충돌은 끔) · 단일은 끔', () => {
  const p = recommendPlan(S, A);
  const on = p.drafts.filter((d) => setOn(p, d)).map((d) => d.key);
  assert.deepEqual(on, [keyOf('Button')]);
  assert.equal(effectiveCombos(p, p.drafts[G('Button')]).length, 3);
  assert.deepEqual(p.pickSingles, []);
  assert.equal(planTouched(p), true);
});

test('B.137 추천 — 받은 계획 위에(고친 이름 유지) · 이미 받은 Set은 건드리지 않음', () => {
  const k = keyOf('Button');
  const base = setAxisName(initPlan(S, A), k, 0, 'Size2');
  const p = recommendPlan(S, A, base);
  assert.equal(p.drafts[G('Button')].axes[0].name.name, 'Size2');
  assert.equal(setOn(p, p.drafts[G('Button')]), true);
  const again = recommendPlan(S, A, p);
  assert.equal(again, p);
});

test('B.137 추천 — 조합 1개뿐인 Set은 켜지 않음', () => {
  const S1 = snap([[0, 'F', 'FRAME'], [1, 'G', 'FRAME'], ...btn('Button / Small / Primary', 80, '#0c8ce9'), ...btn('Button / Small / Primary', 80, '#0c8ce9')]);
  const A1 = analyzeSnapshot(S1);
  const p = recommendPlan(S1, A1);
  assert.equal(p.drafts.some((d) => setOn(p, d)), false);
});

test('B.137 다시 분석 확인 — 손대지 않음 · 추천 그대로면 묻지 않음, 다르면 물음(version 무시)', () => {
  const r = recommendPlan(S, A);
  assert.equal(needsReanalyzeConfirm(S, A, initPlan(S, A)), false);
  assert.equal(needsReanalyzeConfirm(S, A, r), false);
  assert.equal(needsReanalyzeConfirm(S, A, { ...r, version: r.version + 5 }), false);
  assert.equal(samePlanDecisions({ ...r, props: undefined }, { ...r, props: {} }), true);
  const off = togglePreviewSet(r, keyOf('Button'));
  assert.equal(needsReanalyzeConfirm(S, A, off), true);
  const single = toggleSingle(r, singleList(A, r)[0].key);
  assert.equal(needsReanalyzeConfirm(S, A, single), true);
});

test('B.137 그림 줄 — 켠 Set은 받은 조합 순 · 이름표 " · " · 섞이면 끈 조합 흐림', () => {
  const k = keyOf('Button');
  const r = recommendPlan(S, A);
  const id = `set:${k}`;
  const items = thumbItems(S, A, r, r, id);
  assert.equal(items.length, 3);
  assert.equal(items.every((x) => x.label && !x.label.includes(' / ') && !x.dim), true);
  assert.deepEqual(items.map((x) => S.nodes.find((n) => n.id === x.id).name).sort(), ['Button / Large / Primary', 'Button / Small / Primary', 'Button / Small / Secondary']);
  const mixed = togglePreviewCombo(r, k, effectiveCombos(r, r.drafts[G('Button')])[2]);
  const m = thumbItems(S, A, mixed, r, id);
  assert.equal(m.filter((x) => x.dim).length, 1);
});

test('B.137 그림 줄 — 축 없는 묶음은 멤버마다(레이어 이름) · 단일은 하나(이름표 없음)', () => {
  const p = initPlan(S, A);
  const pg = thumbItems(S, A, p, null, `set:${keyOf('PillGroup')}`);
  assert.equal(pg.length, 3);
  assert.deepEqual(pg.map((x) => x.label), ['PillGroup', 'PillGroup', 'PillGroup']);
  const sg = singleList(A, p)[0];
  const one = thumbItems(S, A, p, null, `single:${sg.key}`);
  assert.equal(one.length, 1);
  assert.equal(one[0].label, null);
});

test('B.163 refreshTarget — 고른 Frame 하나가 다르면 그 Frame · 너무 크면 안내 · 그 밖은 분석한 Frame(generator.md §3.12 ①)', () => {
  const f19 = { id: 'f19', name: 'Frame 19', w: 1000, h: 165, layers: 30 };
  assert.deepEqual(refreshTarget({ frame: f19 }, 'r1'), { id: 'f19', frame: f19, note: 'other' });
  assert.deepEqual(refreshTarget({ frame: { ...f19, id: 'r1' } }, 'r1'), { id: 'r1', frame: null, note: null });
  assert.deepEqual(refreshTarget({ reason: 'tooMany' }, 'r1'), { id: 'r1', frame: null, note: 'tooLarge' });
  for (const reason of ['none', 'multi', 'notFrame', 'error']) assert.deepEqual(refreshTarget({ reason }, 'r1'), { id: 'r1', frame: null, note: null }, reason);
  assert.deepEqual(refreshTarget(null, 'r1'), { id: 'r1', frame: null, note: null });
});
