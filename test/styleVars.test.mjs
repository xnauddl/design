/* 스타일 → 변수 계획(ia-v4 §4.11b — B.127) — 순수 계획 planStv · stvNewCount. dist/pure.mjs(npm test가 먼저 빌드). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planStv, stvNewCount, stvSig } from '../dist/pure.mjs';

const paint = (hex, o = {}) => ({ type: 'SOLID', visible: true, hex, alpha: 1, bound: false, ...o });
const color = (id, name, paints) => ({ id, name, kind: 'color', paints });
const effect = (id, name, paints) => ({ id, name, kind: 'effect', paints });
const text = (id, name, o = {}) => ({
  id,
  name,
  kind: 'text',
  text: {
    fontSize: 16,
    lineHeight: { unit: 'PIXELS', value: 24 },
    letterSpacing: { unit: 'PIXELS', value: 0 },
    family: 'Inter',
    bound: { fontSize: false, lineHeight: false, letterSpacing: false, fontFamily: false },
    ...o,
  },
});
const gvar = (id, name, type, key, o = {}) => ({ id, name, type, tier: 1, pluginGlobal: true, pluginSemantic: false, raw: true, key, scopes: ['ALL_SCOPES'], ...o });
const svar = (id, name, type, key, o = {}) => ({ id, name, type, tier: 2, pluginGlobal: false, pluginSemantic: true, raw: false, key, scopes: ['ALL_SCOPES'], ...o });
const rowOf = (plan, id) => plan.groups.flatMap((g) => g.rows).find((r) => r.id === id);

test('색 스타일 — 새 Global color/{hue}/{step} · Semantic color/{스타일 이름} · 스타일엔 Semantic(ST-D3)', () => {
  const p = planStv([color('s1', 'Primary/Default', [paint('#1c6ef2')])], []);
  const r = rowOf(p, 's1');
  assert.equal(r.chips.length, 1);
  assert.equal(r.chips[0].sem, 'color/Primary/Default');
  assert.match(r.chips[0].glob, /^color\/[a-z]+\/\d+$/);
  assert.equal(r.news.length, 2);
  assert.equal(p.binds[0].items[0].ref, p.semantics[0].ref);
  assert.equal(p.semantics[0].target, p.globals[0].ref);
  assert.deepEqual(p.globals[0].scopes, ['ALL_FILLS', 'STROKE_COLOR']);
});

test('같은 값 Global은 원시값만 다시 쓴다 — 플러그인 Global 먼저 · 별칭은 아님(ST-P2)', () => {
  const vars = [
    gvar('u1', 'brand/blue', 'COLOR', '#1c6ef2', { pluginGlobal: false }),
    gvar('g1', 'color/blue/500', 'COLOR', '#1c6ef2'),
    svar('a1', 'color/alias', 'COLOR', '#1c6ef2', { tier: 1 }), // 별칭(raw 아님) — 후보 아님
  ];
  const p = planStv([color('s1', 'Primary/Default', [paint('#1c6ef2')])], vars);
  assert.equal(p.globals[0].reuseId, 'g1');
  assert.equal(rowOf(p, 's1').news.length, 1); // Semantic만 새로
});

test('사용자 Global은 용도가 맞을 때만 — 플러그인 Global은 용도를 더해 쓴다(S2-P3)', () => {
  const user = gvar('u1', 'brand/blue', 'COLOR', '#1c6ef2', { pluginGlobal: false, scopes: ['EFFECT_COLOR'] });
  const p1 = planStv([color('s1', 'A', [paint('#1c6ef2')])], [user]);
  assert.equal(p1.globals[0].reuseId, undefined);
  const plug = gvar('g1', 'color/blue/500', 'COLOR', '#1c6ef2', { scopes: ['EFFECT_COLOR'] });
  const p2 = planStv([color('s1', 'A', [paint('#1c6ef2')])], [plug]);
  assert.equal(p2.globals[0].reuseId, 'g1');
  assert.deepEqual(p2.globals[0].addScopes, ['ALL_FILLS']);
});

test('같은 이름 Semantic이 다른 값이면 -2, 같은 값이면 다시 쓴다', () => {
  const vars = [svar('x', 'color/Primary/Default', 'COLOR', '#000000')];
  const p = planStv([color('s1', 'Primary/Default', [paint('#1c6ef2')])], vars);
  assert.equal(rowOf(p, 's1').chips[0].sem, 'color/Primary/Default-2');
  const p2 = planStv([color('s1', 'Primary/Default', [paint('#1c6ef2')])], [svar('x', 'color/Primary/Default', 'COLOR', '#1c6ef2')]);
  assert.equal(p2.semantics[0].reuseId, 'x');
});

test('Semantic 용도(ST-P6) — 역할 말 Surface → ALL_FILLS + STROKE_COLOR · 역할 말 없음 + Global ALL_SCOPES → ALL_SCOPES', () => {
  const p = planStv([color('s1', 'Surface/Muted', [paint('#e9ecef')]), color('s2', 'Primary/Default', [paint('#1c6ef2')])], [gvar('g1', 'color/blue/500', 'COLOR', '#1c6ef2')]);
  const sem = (n) => p.semantics.find((s) => s.name === n);
  assert.deepEqual(sem('color/Surface/Muted').scopes, ['ALL_FILLS', 'STROKE_COLOR']);
  assert.deepEqual(sem('color/Primary/Default').scopes, ['ALL_SCOPES']);
});

test('그러데이션 · 이미지 칠은 통째로 건너뜀 · 이미 붙은 칠만이면 Already connected(ST-D5)', () => {
  const p = planStv(
    [
      color('g', 'Hero/Gradient', [{ type: 'GRADIENT_LINEAR', visible: true, bound: false }]),
      color('c', 'Surface/Muted', [paint('#e9ecef', { bound: true })]),
      color('h', 'Hidden', [paint('#ffffff', { visible: false })]),
    ],
    [],
  );
  assert.equal(rowOf(p, 'g').why, 'paint');
  assert.equal(rowOf(p, 'c').why, 'connected');
  assert.equal(rowOf(p, 'h'), undefined); // 숨김 · 투명뿐 — 줄 없음
  assert.equal(p.skipped, 1);
  assert.equal(p.binds.length, 0);
});

test('칠이 여럿이면 /1 · /2(첫째부터)', () => {
  const p = planStv([color('s1', 'Brand', [paint('#1c6ef2'), paint('#ff0000')])], []);
  assert.deepEqual(rowOf(p, 's1').chips.map((c) => c.sem), ['color/Brand/1', 'color/Brand/2']);
  assert.deepEqual(p.binds[0].items.map((i) => i.index), [0, 1]);
});

test('그림자 — 색만 · 반투명은 -a{%} · 보이는 그림자 없으면 No shadow color', () => {
  const p = planStv(
    [
      effect('e1', 'Shadow/Card', [{ type: 'DROP_SHADOW', visible: true, hex: '#101828', alpha: 0.2, bound: false }]),
      effect('e2', 'Blur', [{ type: 'LAYER_BLUR', visible: true, bound: false }]),
    ],
    [],
  );
  const r = rowOf(p, 'e1');
  assert.equal(r.chips[0].sem, 'color/Shadow/Card');
  assert.match(r.chips[0].glob, /-a20$/);
  assert.deepEqual(p.semantics[0].scopes, ['EFFECT_COLOR']);
  assert.equal(rowOf(p, 'e2').why, 'noShadow');
});

test('글자 — 속성 줄 순서 · 글꼴은 Global만 · % 줄 높이는 kept 줄 · 자간 0은 줄 없음(ST-D8 · ST-P5)', () => {
  const p = planStv([text('t1', 'Body/Medium', { lineHeight: { unit: 'PERCENT', value: 150 } })], [gvar('f', 'font-family/Inter', 'STRING', 'Inter')]);
  const r = rowOf(p, 't1');
  assert.deepEqual(r.props.map((x) => x.prop), ['size', 'lh', 'font']);
  assert.equal(r.props[0].chip.sem, 'font-size/Body/Medium');
  assert.equal(r.props[0].chip.glob, 'font-size/16');
  assert.equal(r.props[1].pct, 150);
  assert.deepEqual(r.props[2].chip, { glob: 'font-family/Inter' });
  assert.equal(r.news.length, 2); // 글자 크기 Global + Semantic(글꼴은 다시 씀)
  assert.deepEqual(p.binds[0].items.map((i) => i.field), ['fontSize', 'fontFamily']);
});

test('글자 — 글꼴 Global이 없으면 새로 만든다 · 이미 붙은 칸은 줄 없음 · 다 붙었으면 Already connected(속성 줄 없음)', () => {
  const p = planStv([text('t1', 'Body', { bound: { fontSize: true, lineHeight: false, letterSpacing: false, fontFamily: false } })], []);
  const r = rowOf(p, 't1');
  assert.deepEqual(r.props.map((x) => x.prop), ['lh', 'font']);
  assert.ok(p.globals.some((g) => g.name === 'font-family/Inter' && !g.reuseId));
  const all = { fontSize: true, lineHeight: true, letterSpacing: true, fontFamily: true };
  const p2 = planStv([text('t2', 'Done', { bound: all })], []);
  assert.equal(rowOf(p2, 't2').why, 'connected');
  assert.deepEqual(rowOf(p2, 't2').props, []);
  assert.equal(p2.skipped, 0);
});

test('글자 — 소수 크기 · Auto · 0만이면 Nothing to connect(건너뜀)', () => {
  const p = planStv([text('t1', 'Odd', { fontSize: 15.5, lineHeight: { unit: 'AUTO', value: 0 }, family: '' })], []);
  assert.equal(rowOf(p, 't1').why, 'nothing');
  assert.equal(p.skipped, 1);
});

test('글자 Semantic 이름은 assignNames 꼬리 — 같은 기본 이름이 다른 값이면 -lg/-sm 꼴', () => {
  const vars = [svar('x', 'font-size/Body', 'FLOAT', '14', { scopes: ['FONT_SIZE'] })];
  const p = planStv([text('t1', 'Body')], vars);
  const name = rowOf(p, 't1').props[0].chip.sem;
  assert.notEqual(name, 'font-size/Body');
  assert.ok(name.startsWith('font-size/Body'));
});

test('요약 c — 켠 줄의 새 변수 합집합(같은 Global을 두 줄이 쓰면 하나)', () => {
  const p = planStv([color('a', 'A', [paint('#1c6ef2')]), color('b', 'B', [paint('#1c6ef2')])], []);
  assert.equal(p.globals.length, 1);
  assert.equal(stvNewCount(p.groups, () => true), 3);
  assert.equal(stvNewCount(p.groups, (r) => r.id === 'a'), 2);
});

test('only — 실행은 켠 스타일만 · 서명은 견본을 빼고 본다', () => {
  const styles = [color('a', 'A', [paint('#1c6ef2')]), color('b', 'B', [paint('#ff0000')])];
  const p = planStv(styles, [], new Set(['b']));
  assert.deepEqual(p.binds.map((b) => b.styleId), ['b']);
  assert.equal(stvSig({ ...styles[0], swatch: 'red' }), stvSig(styles[0]));
  assert.notEqual(stvSig(styles[0]), stvSig({ ...styles[0], name: 'A2' }));
});
