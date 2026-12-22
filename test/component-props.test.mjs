// Component Generator 6단계 속성 줄 계산(docs/component-system/generator.md §3.5 — B.110 · CG10-D1–D9).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  propTables, propCounts, propSummary, compPropsOf, toggleProp, renameProp, cleanPropName, propRowKey, validatePlan, isSavedPlan,
} from '../dist/pure.mjs';

const node = (path, name, type, extra = {}) => ({ path, id: `n${path.join('_')}`, name, type, visible: true, size: { w: 100, h: 32 }, bound: {}, insideInstance: false, ...extra });
const inst = (key, extra = {}) => ({ mainKey: key, mainName: 'Icon / Plus', remote: false, inSet: false, ...extra });

/**
 * Button Set 두 멤버(Small · Large) — 각자: Content(FRAME 후보 · 만들지 않음) › Label(T) · Caption(T · 글자 다름) · Price(T · 서식 섞임)
 * · Icon / Leading(INSTANCE · 보임) · Icon / Trailing(INSTANCE · 숨김) · Dot(FRAME · Small에서만 숨김).
 */
function fixture() {
  const member = (i, name, caption, dotVisible) => [
    node([i], name, 'FRAME'),
    node([i, 0], 'Content', 'FRAME'),
    node([i, 0, 0], 'Label', 'TEXT', { text: { characters: 'Button', mixed: false } }),
    node([i, 1], 'Caption', 'TEXT', { text: { characters: caption, mixed: false } }),
    node([i, 2], 'Price', 'TEXT', { text: { characters: '₩12,000', mixed: true } }),
    node([i, 3], 'Icon / Leading', 'INSTANCE', { instance: inst('kPlus', { remote: true }) }),
    node([i, 4], 'Icon / Trailing', 'INSTANCE', { visible: false, instance: inst('kChev', { mainName: 'Chevron' }) }),
    node([i, 5], 'Dot', 'FRAME', { visible: dotVisible }),
  ];
  const nodes = [node([], 'Container', 'FRAME'), ...member(0, 'Small', 'Small', false), ...member(1, 'Large', 'Large', true)];
  const snap = { rootId: 'n', takenAt: 1, nodes, varNames: {}, mapFields: 1 };
  const cand = (path, name, children = []) => ({ path, nodeId: `n${path.join('_')}`, name, icon: false, hidden: false, locked: false, children, fingerprint: 'f', status: 'done', reasons: [] });
  const P = (path, name) => ({ path, owner: path.slice(0, path.length === 3 ? 2 : 1), name });
  const analysis = {
    status: 'complete',
    candidates: [cand([0], 'Small', [[0, 0], [0, 5]]), cand([0, 0], 'Content'), cand([0, 5], 'Dot'), cand([1], 'Large', [[1, 0], [1, 5]]), cand([1, 0], 'Content'), cand([1, 5], 'Dot')],
    groups: [], singles: [],
    props: {
      texts: [[0, 0, 0], [0, 1], [0, 2], [1, 0, 0], [1, 1], [1, 2]].map((p) => ({ ...P(p, 'x'), preview: '', mixed: false })),
      booleans: [[0, 3], [0, 4], [0, 5], [1, 3], [1, 4]].map((p) => ({ ...P(p, 'x'), why: ['instance'], visible: true })),
      swaps: [[0, 3], [0, 4], [1, 3], [1, 4]].map((p) => ({ ...P(p, 'x'), mainKey: 'k', remote: false })),
      imageBlocked: [],
    },
    instances: [],
  };
  const unit = {
    id: 'set:0|1', kind: 'set',
    properties: [{ kind: 'VARIANT', id: 'p0', name: 'Size', values: [{ id: 'p0v0', name: 'Small' }, { id: 'p0v1', name: 'Large' }], defaultValueId: 'p0v0', origin: 'suggested' }],
    variants: { members: [{ candidate: [0], nodeId: 'n0', combo: '0' }, { candidate: [1], nodeId: 'n1', combo: '1' }], selected: ['0', '1'], defaultCombo: '0', total: 2 },
    links: [],
  };
  return { snap, analysis, unit };
}
const brief = (t) => t.rows.map((r) => `${r.kind}:${r.name}:${r.on ? 'on' : 'off'}${r.locked ? ':lock' : ''}${r.state !== 'ok' ? `:${r.state}` : ''}`);

test('propTable — 줄 · 처음 값(D2) · 잠금(D7) · 섞임(D9) · 순번(D8 — Swap이 " 2") · 표 순서 · 글 다름은 켬(B.138 ④-T)', () => {
  const { snap, analysis, unit } = fixture();
  const [t] = propTables(snap, analysis, [unit], {});
  assert.deepEqual(brief(t), [
    'TEXT:Label:on', 'TEXT:Caption:on', 'TEXT:Price:off:mixed',
    'BOOLEAN:Icon / Leading:on', 'BOOLEAN:Icon / Trailing:on', 'BOOLEAN:Dot:off:lock:differs',
    'INSTANCE_SWAP:Icon / Leading 2:on', 'INSTANCE_SWAP:Icon / Trailing 2:on',
  ]);
  const label = t.rows[0];
  assert.deepEqual(label.layerPath, [0, 0]);
  assert.deepEqual(label.ownerPath, [0, 0], 'Label의 가장 가까운 후보 = Content(꼬리 "· Content 안")');
  assert.equal(t.rows[3].ownerPath, null, '멤버 자신이면 null(단위 이름)');
  assert.equal(t.rows[4].visible, false);
  assert.equal(t.rows[6].remote, true);
  // B.138 §3.9 ④-T(CG38-D7) — 글이 Variant마다 달라도 켬 · perVariant · 기본값 = 기본 Variant 글
  assert.equal(t.rows[1].perVariant, true);
  assert.equal(t.rows[1].text, 'Small');
  assert.deepEqual(t.rows[1].textByCombo, { 0: 'Small', 1: 'Large' });
  assert.equal(t.rows[0].perVariant, undefined, '글이 같은 줄은 그대로');
  assert.deepEqual(propCounts(t), { t: 2, b: 2, w: 2, x: 0, rows: 8 });
  assert.deepEqual(propSummary([t]), { p: 6, x: 0 });
});

test('Dot — B 쪽 Boolean 후보 목록에 없어도 줄이 되고 값이 달라 잠김(합집합 · ④)', () => {
  const { snap, analysis, unit } = fixture();
  const [t] = propTables(snap, analysis, [unit], {});
  const dot = t.rows.find((r) => r.layerName === 'Dot');
  assert.ok(dot && dot.locked && dot.key === propRowKey('set:0|1', 'BOOLEAN', [5]));
});

test('자식 단위 자리 — 안쪽은 줄 없음 · 자리 자체 Boolean은 남음(D6)', () => {
  const { snap, analysis, unit } = fixture();
  const u = { ...unit, links: [{ combo: '0', path: [0], unit: 'single:0.0', childCombo: '' }, { combo: '1', path: [0], unit: 'single:0.0', childCombo: '' }] };
  const [t] = propTables(snap, analysis, [u], {});
  assert.ok(!t.rows.some((r) => r.layerName === 'Label'), 'Content 단위 안쪽 Label은 부모에 없음');
  // Content 자리 자체는 Boolean 후보가 아님(보임 · 인스턴스 아님) — 숨긴 자리면 남는다
  const snap2 = { ...snap, nodes: snap.nodes.map((n) => (n.name === 'Content' ? { ...n, visible: false } : n)) };
  const an2 = { ...analysis, props: { ...analysis.props, booleans: [...analysis.props.booleans, { path: [0, 0], owner: [0], name: 'Content', why: ['hidden'], visible: false }] } };
  const [t2] = propTables(snap2, an2, [u], {});
  assert.ok(t2.rows.some((r) => r.kind === 'BOOLEAN' && r.layerName === 'Content' && r.on && r.visible === false));
});

test('제외 조건(§3.1 ⓕ)은 모든 Variant에 — 한쪽이 인스턴스 안쪽이면 줄 없음', () => {
  const { snap, analysis, unit } = fixture();
  const snap2 = { ...snap, nodes: snap.nodes.map((n) => (n.path.join() === '1,1' ? { ...n, insideInstance: true } : n)) };
  const [t] = propTables(snap2, analysis, [unit], {});
  assert.ok(!t.rows.some((r) => r.layerName === 'Caption'));
});

test('이름 — 다듬기 · 사용자 이름이 이기고 자동이 비킴 · 축 이름과 겹치면 오류', () => {
  assert.equal(cleanPropName(' A=b, c ', 'TEXT'), 'Ab c');
  assert.equal(cleanPropName('=,', 'BOOLEAN'), 'Boolean');
  const { snap, analysis, unit } = fixture();
  let [t] = propTables(snap, analysis, [unit], {});
  const trailing = t.rows[4];
  // Icon / Trailing을 "Icon / Leading"으로 고침 → 자동 Boolean "Icon / Leading"이 " 2"로 비킴 · 오류 없음
  let props = renameProp({}, trailing, 'Icon / Leading');
  [t] = propTables(snap, analysis, [unit], props);
  assert.equal(t.rows[3].name, 'Icon / Leading 2');
  assert.equal(t.rows[4].name, 'Icon / Leading');
  assert.equal(t.rows[4].origin, 'user');
  assert.equal(propCounts(t).x, 0);
  // 축 이름 Size와 겹치면 오류
  props = renameProp({}, trailing, 'Size');
  [t] = propTables(snap, analysis, [unit], props);
  assert.equal(t.rows[4].nameIssue, 'propDup');
  assert.equal(propCounts(t).x, 1);
  // 빈칸 · = 오류
  [t] = propTables(snap, analysis, [unit], renameProp({}, trailing, '  '));
  assert.equal(t.rows[4].nameIssue, 'propName');
  [t] = propTables(snap, analysis, [unit], renameProp({}, trailing, 'a=b'));
  assert.equal(t.rows[4].nameIssue, 'propBadChar');
  // 자동 이름과 같게 쓰면 결정을 지움
  assert.deepEqual(renameProp({}, trailing, 'Icon / Trailing'), {});
});

test('결정 — 사용자 결정만 적음 · 잠금이 저장된 결정보다 앞섬 · 꺼진 줄은 순번에서 빠짐', () => {
  const { snap, analysis, unit } = fixture();
  let [t] = propTables(snap, analysis, [unit], {});
  const p1 = toggleProp({}, t.rows[3]); // Icon / Leading Boolean 끔
  assert.deepEqual(p1[t.rows[3].key], { on: false, name: 'Icon / Leading', origin: 'suggested' });
  [t] = propTables(snap, analysis, [unit], p1);
  assert.equal(t.rows[6].name, 'Icon / Leading', '꺼진 Boolean과 겹치지 않으므로 Swap은 순번 없음');
  assert.deepEqual(toggleProp(p1, t.rows[3]), {}, '다시 켜면 처음 값 — 결정 지움');
  assert.deepEqual(toggleProp({}, t.rows[5]), {}, '잠긴 줄은 바뀌지 않음(Dot — Boolean이 Variant마다 다름)');
  // 앞서 켠 결정이 있어도 잠긴 줄은 끔
  [t] = propTables(snap, analysis, [unit], { [t.rows[5].key]: { on: true, name: 'Dot', origin: 'user' } });
  assert.equal(t.rows[5].on, false);
  // 섞인 줄은 켤 수 있고 경고는 남음
  const p2 = toggleProp({}, t.rows[2]);
  [t] = propTables(snap, analysis, [unit], p2);
  assert.ok(t.rows[2].on && t.rows[2].state === 'mixed');
});

test('compPropsOf · validatePlan(이름 · VARIANT와 함께) · isSavedPlan props', () => {
  const { snap, analysis, unit } = fixture();
  let [t] = propTables(snap, analysis, [unit], {});
  const cp = compPropsOf(t);
  assert.deepEqual(cp.map((p) => `${p.kind}:${p.name}`), ['TEXT:Label', 'TEXT:Caption', 'BOOLEAN:Icon / Leading', 'BOOLEAN:Icon / Trailing', 'INSTANCE_SWAP:Icon / Leading 2', 'INSTANCE_SWAP:Icon / Trailing 2']);
  assert.equal(cp[0].defaultText, 'Button');
  assert.deepEqual([cp[1].perVariant, cp[1].textByCombo], [true, { 0: 'Small', 1: 'Large' }]);
  assert.equal(cp[3].defaultOn, false);
  assert.equal(cp[4].mainKey, 'kPlus');
  const plan = (props) => ({ analysisVersion: 'a', planVersion: 1, approval: [], units: [{ ...unit, props }] });
  assert.deepEqual(validatePlan(plan(cp)), []);
  assert.deepEqual(validatePlan(plan([...cp, { ...cp[0], name: 'Size' }])).map((x) => x.code), ['propDup']);
  assert.deepEqual(validatePlan(plan([{ ...cp[0], name: ' ' }])).map((x) => x.code), ['propName']);
  const saved = (props) => ({ v: 1, analysisVersion: 'a', planVersion: 1, plan: { drafts: [], pickSets: {}, pickSingles: [], version: 1, props } });
  assert.equal(isSavedPlan(saved({ k: { on: true, name: 'x', origin: 'user' } })), true);
  assert.equal(isSavedPlan(saved({ k: { on: 'yes', name: 'x', origin: 'user' } })), false);
  assert.equal(isSavedPlan(saved(undefined)), true);
});
