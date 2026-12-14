// Component Generator 5단계 변수 매핑 표 계산(docs/component-system/generator.md §3.4 · §6 — B.109 · CG9-D1–D5 · H1–H3).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fieldsOf, candidatesFor, unitTable, mapTables, unitCounts, mapSummary, mapIssues, mappingsOf, comboMatch,
  pickVar, toggleRow, showKey, mapRowKey, validatePlan, isSavedPlan,
} from '../dist/pure.mjs';

const v = (id, name, type, key, extra = {}) => ({
  id, name, type, key, scopes: ['ALL_SCOPES'], hops: 0, collection: 'user', autoRole: false, manual: false, mirror: false, user: true, colIdx: 0, ...extra,
});

/** 버튼 Set 두 멤버(Small · Large) — 루트 FRAME + Label TEXT. */
function fixture() {
  const node = (path, name, type, extra = {}) => ({ path, id: `n${path.join('_')}`, name, type, visible: true, size: { w: 100, h: 32 }, bound: {}, insideInstance: false, ...extra });
  const nodes = [
    node([], 'Container', 'FRAME'),
    node([0], 'Small', 'FRAME', {
      exact: { w: 80, h: 32 }, sizing: { h: 'HUG', v: 'FIXED' },
      autoLayout: { mode: 'HORIZONTAL', padding: [0, 12, 0, 12], gap: 8, align: 'MIN/CENTER', sizing: { h: 'HUG', v: 'FIXED' } },
      radius: 6, fills: [{ kind: 'solid', visible: true, hex: '#0c8ce9', alpha: 1, boundVar: 'vColor' }],
    }),
    node([0, 0], 'Label', 'TEXT', { exact: { w: 40, h: 20 }, sizing: { h: 'HUG', v: 'HUG' }, text: { characters: 'Go', mixed: false, fontSize: 14 } }),
    node([1], 'Large', 'FRAME', {
      exact: { w: 120, h: 48 }, sizing: { h: 'HUG', v: 'FIXED' },
      autoLayout: { mode: 'HORIZONTAL', padding: [0, 16, 0, 16], gap: 8, align: 'SPACE_BETWEEN/CENTER', sizing: { h: 'HUG', v: 'FIXED' } },
      radius: [8, 8, 0, 0], strokes: [{ kind: 'solid', visible: false, hex: '#000000', alpha: 1 }], strokeWeight: 1,
    }),
    node([1, 0], 'Label', 'TEXT', { exact: { w: 40, h: 20 }, sizing: { h: 'HUG', v: 'HUG' }, text: { characters: 'Go', mixed: false, fontSize: 16 } }),
  ];
  const snap = { rootId: 'n', takenAt: 1, nodes, varNames: {}, mapFields: 1 };
  const unit = {
    id: 'set:0|1', kind: 'set',
    properties: [{ kind: 'VARIANT', id: 'p0', name: 'Size', values: [{ id: 'p0v0', name: 'Small' }, { id: 'p0v1', name: 'Large' }], defaultValueId: 'p0v0', origin: 'suggested' }],
    variants: { members: [{ candidate: [0], nodeId: 'n0', combo: '0' }, { candidate: [1], nodeId: 'n1', combo: '1' }], selected: ['0', '1'], defaultCombo: '0', total: 2 },
  };
  const vars = [
    v('vH32', 'size/sm/height', 'FLOAT', '32', { scopes: ['WIDTH_HEIGHT'] }),
    v('vH48', 'size/lg/height', 'FLOAT', '48', { scopes: ['WIDTH_HEIGHT'] }),
    v('vSp12', 'spacing/12', 'FLOAT', '12', { scopes: ['GAP'] }),
    v('vSp12b', 'alias/12', 'FLOAT', '12', { scopes: ['GAP'], hops: 1 }),
    v('vGap8', 'spacing/8', 'FLOAT', '8', { scopes: ['GAP'] }),
    v('vR6', 'radius/6', 'FLOAT', '6', { scopes: ['CORNER_RADIUS'] }),
    v('vR8', 'radius/8', 'FLOAT', '8', { scopes: ['CORNER_RADIUS'] }),
    v('vF14', 'font-size/14', 'FLOAT', '14', { scopes: ['FONT_SIZE'] }),
    v('vF16', 'font-size/16', 'FLOAT', '16', { scopes: ['FONT_SIZE'] }),
    v('vColor', 'color/primary', 'COLOR', '#0c8ce9', { scopes: ['FRAME_FILL'] }),
    v('vColor2', 'brand/blue', 'COLOR', '#0c8ce9', { scopes: ['ALL_FILLS'] }),
    v('vTextOnly', 'text/blue', 'COLOR', '#0c8ce9', { scopes: ['TEXT_FILL'] }),
    v('vMirror', 'spacing/8', 'FLOAT', '8', { hops: 1, mirror: true }),
  ];
  return { snap, unit, vars };
}

test('fieldsOf — §6.2 B.109 필드 조건(FIXED 축 · 사이 간격 자동 제외 · 숨긴 선 · 모서리 넷)', () => {
  const { snap } = fixture();
  const small = fieldsOf(snap.nodes[1]).map((f) => f.field);
  assert.deepEqual(small, ['height', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'itemSpacing', 'radius', 'fill.0']);
  const large = fieldsOf(snap.nodes[3]).map((f) => f.field);
  assert.ok(!large.includes('itemSpacing'), 'SPACE_BETWEEN은 간격 줄 없음');
  assert.ok(!large.includes('strokeWeight'), '보이는 선이 없으면 선 두께 줄 없음');
  assert.deepEqual(large.filter((f) => f.startsWith('radius')), ['radius.topLeft', 'radius.topRight']);
  assert.deepEqual(fieldsOf(snap.nodes[2]).map((f) => f.field), ['fontSize'], '글자는 너비 · 높이 없음');
  assert.equal(fieldsOf(snap.nodes[1]).find((f) => f.field === 'fill.0').existing, 'vColor');
  // B.109 전 스냅샷(exact · sizing · alpha 없음) — 크기 · 색 줄 없음
  const old = { ...snap.nodes[1], exact: undefined, sizing: undefined, fills: [{ kind: 'solid', visible: true, hex: '#0c8ce9' }] };
  assert.deepEqual(fieldsOf(old).map((f) => f.field).filter((f) => f === 'height' || f.startsWith('fill')), []);
});

test('candidatesFor — 값 · 타입 · 용도 · 거울 제외 · 별칭 먼저(H2 · H3)', () => {
  const { vars } = fixture();
  assert.deepEqual(candidatesFor('paddingRight', 'FRAME', '12', vars), ['vSp12b', 'vSp12']);
  assert.deepEqual(candidatesFor('itemSpacing', 'FRAME', '8', vars), ['vGap8'], '거울 · 용도 다른 radius/8 제외');
  assert.deepEqual(candidatesFor('fill.0', 'FRAME', '#0c8ce9', vars, 'vColor'), ['vColor2'], 'TEXT_FILL 변수 · 이미 붙은 변수 제외');
  assert.deepEqual(candidatesFor('fill.0', 'TEXT', '#0c8ce9', vars), ['vColor2', 'vTextOnly']);
});

test('unitTable — 조합 부분 · 처음 값(자동 켬 · existing 끔) · H1', () => {
  const { snap, unit, vars } = fixture();
  const t = unitTable(snap, unit, vars, {});
  assert.deepEqual(t.sections.map((s) => [s.combo, s.isDefault]), [['0', true], ['1', false]]);
  const s0 = t.sections[0].rows;
  assert.deepEqual(s0.map((r) => `${r.layerName}:${r.field}`), ['Small:height', 'Small:paddingRight', 'Small:paddingLeft', 'Small:itemSpacing', 'Small:radius', 'Small:fill.0', 'Label:fontSize'], '후보 없는 0 여백 줄은 없음');
  const h = s0[0];
  assert.deepEqual(h.pick, { on: true, variableId: 'vH32', origin: 'suggested' });
  assert.equal(h.status, 'ok');
  assert.equal(h.key, mapRowKey('set:0|1', [0], [], 'height'));
  const fill = s0.find((r) => r.field === 'fill.0');
  assert.deepEqual(fill.pick, { on: false, variableId: null, origin: 'suggested' });
  assert.equal(fill.status, 'existing');
  assert.deepEqual(unitCounts(t), { a: 10, e: 1, x: 0, rows: 11 });
});

test('사용자 결정이 이김 · 다시 읽으면 상태만 다시(missing · mismatch · scope)', () => {
  const { snap, unit, vars } = fixture();
  let t = unitTable(snap, unit, vars, {});
  const row = t.sections[1].rows.find((r) => r.field === 'fontSize');
  let maps = pickVar({}, row, 'vF16');
  // 변수 값이 18로 바뀜
  const changed = vars.map((x) => (x.id === 'vF16' ? { ...x, key: '18' } : x));
  t = unitTable(snap, unit, changed, maps);
  const r2 = t.sections[1].rows.find((r) => r.field === 'fontSize');
  assert.equal(r2.status, 'mismatch', '후보가 없어져도 사용자 줄은 남음');
  assert.deepEqual(mapIssues([t]), { 'set:0|1': 1 });
  // 지워짐
  t = unitTable(snap, unit, vars.filter((x) => x.id !== 'vF16'), maps);
  assert.equal(t.sections[1].rows.find((r) => r.field === 'fontSize').status, 'missing');
  // 용도가 바뀜
  t = unitTable(snap, unit, vars.map((x) => (x.id === 'vF16' ? { ...x, scopes: ['GAP'] } : x)), maps);
  assert.equal(t.sections[1].rows.find((r) => r.field === 'fontSize').status, 'scope');
  // 끄면 오류 아님
  maps = toggleRow(maps, r2).maps;
  t = unitTable(snap, unit, changed, maps);
  assert.deepEqual(mapIssues([t]), {});
  assert.deepEqual(validatePlan({ analysisVersion: 'a', planVersion: 0, units: [unit], approval: [] }, { 'set:0|1': 1 }).map((x) => x.code), ['mapping']);
});

test('toggleRow · pickVar — existing은 변수 없이 켜지지 않음 · 끄면 변수 남음 · 다시 켜면 첫 후보', () => {
  const { snap, unit, vars } = fixture();
  const t = unitTable(snap, unit, vars, {});
  const fill = t.sections[0].rows.find((r) => r.field === 'fill.0');
  assert.equal(toggleRow({}, fill).blocked, true);
  const m1 = pickVar({}, fill, 'vColor2');
  assert.deepEqual(m1[fill.key], { on: true, variableId: 'vColor2', origin: 'user' });
  const h = t.sections[0].rows[0];
  const off = toggleRow({}, h).maps;
  assert.deepEqual(off[h.key], { on: false, variableId: 'vH32', origin: 'user' });
  const none = pickVar({}, h, null);
  const t2 = unitTable(snap, unit, vars, none);
  const h2 = t2.sections[0].rows[0];
  assert.deepEqual(h2.pick, { on: false, variableId: null, origin: 'user' });
  const back = toggleRow(none, h2);
  assert.equal(back.blocked, false);
  assert.equal(back.maps[h.key], undefined, '자동 제안으로 돌아감');
});

test('자식 단위 자리 · 인스턴스 · changed 줄 없음 · 빠진 조합 없음', () => {
  const { snap, unit, vars } = fixture();
  const u = { ...unit, variants: { ...unit.variants, selected: ['0'] }, links: [{ combo: '0', path: [0], unit: 'single:x', childCombo: '' }] };
  const t = unitTable(snap, u, vars, {});
  assert.equal(t.sections.length, 1);
  assert.ok(!t.sections[0].rows.some((r) => r.layerName === 'Label'));
  const s2 = { ...snap, nodes: snap.nodes.map((n) => (n.name === 'Label' ? { ...n, type: 'INSTANCE' } : n)) };
  assert.ok(!unitTable(s2, unit, vars, {}).sections.flatMap((s) => s.rows).some((r) => r.layerName === 'Label'));
});

test('요약 · mappingsOf · comboMatch · showKey', () => {
  const { snap, unit, vars } = fixture();
  const tables = mapTables(snap, [unit], vars, {});
  assert.deepEqual(mapSummary(tables), { r: 10, x: 0 });
  assert.deepEqual(mapSummary(tables, new Set()), { r: 0, x: 0 });
  const rules = mappingsOf(unit, tables[0]);
  assert.equal(rules.length, 10);
  assert.deepEqual(rules[0], { id: mapRowKey('set:0|1', [0], [], 'height'), match: { p0: 'p0v0' }, layerPath: [], field: 'height', variableId: 'vH32' });
  assert.deepEqual(comboMatch({ ...unit, kind: 'single' }, ''), {});
  assert.equal(showKey('#0c8ce9@0.5'), '#0C8CE9 · 50%');
  assert.equal(showKey('#0c8ce9'), '#0C8CE9');
  assert.equal(showKey('12.5'), '12.5');
});

test('isSavedPlan — maps 형식(§4.6)', () => {
  const base = { v: 1, analysisVersion: 'a', planVersion: 0, plan: { drafts: [], pickSets: {}, pickSingles: [], version: 0 } };
  assert.equal(isSavedPlan(base), true);
  assert.equal(isSavedPlan({ ...base, plan: { ...base.plan, maps: { k: { on: true, variableId: 'v', origin: 'user' } } } }), true);
  assert.equal(isSavedPlan({ ...base, plan: { ...base.plan, maps: { k: { on: 'y', variableId: 'v', origin: 'user' } } } }), false);
  assert.equal(isSavedPlan({ ...base, plan: { ...base.plan, maps: { k: { on: true, variableId: 1, origin: 'user' } } } }), false);
  assert.equal(isSavedPlan({ ...base, plan: { ...base.plan, maps: [] } }), false);
});
