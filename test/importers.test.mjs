/* JSON 가져오기 읽기 · 견주기(docs/json-import.md §3 · §4 — B.128). dist/pure.mjs(npm test가 먼저 빌드). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseImport, classifyImport, setRole, fontFieldOfPath, importValueText } from '../dist/pure.mjs';

const NO_COLS = { global: null, semantic: null };
const COLS = {
  global: { modes: [{ key: 'm', name: 'Mode 1' }], defaultKey: 'm' },
  semantic: { modes: [{ key: 'l', name: 'Light' }, { key: 'd', name: 'Dark' }], defaultKey: 'l' },
};
const col = (r, g, b, a = 1) => ({ t: 'color', r: r / 255, g: g / 255, b: b / 255, a });
const gv = (id, name, type, value, o = {}) => ({ id, name, collection: 'pluginGlobal', type, scopes: [], value, modes: { m: value }, ...o });
const sv = (id, name, type, l, d, o = {}) => ({ id, name, collection: 'pluginSemantic', type, scopes: [], value: l, modes: { l, ...(d ? { d } : {}) }, ...o });
const byName = (rows, name) => rows.find((r) => r.name === name);
const run = (doc, existing = [], cols = NO_COLS, opts = {}) => {
  const p = parseImport(typeof doc === 'string' ? doc : JSON.stringify(doc), opts);
  return { p, rows: p.error ? [] : classifyImport(p, existing, cols) };
};

const OURS = {
  $metadata: { tokenSetOrder: ['global', 'semantic', 'semantic-dark', 'typography'] },
  global: {
    color: { gray: { 50: { $value: '#F9FAFB', $type: 'color' }, 900: { $value: '#111827', $type: 'color' } }, primary: { 500: { $value: '#3B82F6', $type: 'color' } } },
    space: { 4: { $value: '16px', $type: 'dimension' } },
    'font-size': { 32: { $value: '2rem', $type: 'fontSize' } },
    'font-weight': { 700: { $value: 700, $type: 'fontWeight' } },
  },
  semantic: { bg: { default: { $value: '{color.gray.50}', $type: 'color' } } },
  'semantic-dark': { bg: { default: { $value: '{color.gray.900}', $type: 'color' } } },
  typography: { heading: { h1: { $type: 'typography', $value: { fontFamily: 'Inter', fontSize: '32px', fontWeight: 700, lineHeight: 1.2, letterSpacing: '0px' } } } },
};

test('우리 내보내기 — 세트 · 계층 · 모드 · rem(§3.2 · §3.4 · §3.7)', () => {
  const { p, rows } = run(OURS);
  assert.equal(p.error, undefined);
  assert.equal(p.sets, 4);
  assert.equal(byName(rows, 'color/primary/500').tier, 'global');
  assert.equal(byName(rows, 'space/4').value.n, 16);
  assert.equal(byName(rows, 'font-size/32').value.n, 32);
  const bg = rows.filter((r) => r.name === 'bg/default');
  assert.equal(bg.length, 2);
  assert.deepEqual(bg.map((r) => [r.tier, r.mode, r.modeName]), [['semantic', null, null], ['semantic', 'dark', 'Dark']]);
  assert.ok(rows.every((r) => r.group === 'new'));
});

test('묶음 글자 칸 — 같은 값 파일 잎을 따르고 줄 높이 배율 · 자간 0은 건너뜀(§3.8)', () => {
  const { rows } = run(OURS);
  assert.equal(rows.filter((r) => r.from).length, 1, '글꼴만 새 줄');
  const fam = rows.find((r) => r.from);
  assert.equal(fam.name, 'font-family/Inter');
  assert.equal(fam.from, 'heading/h1');
  assert.equal(rows.filter((r) => r.name === 'font-size/32').length, 1);
});

test('묶음 칸 — 지금 플러그인 Global에 같은 값이면 Same 한 줄, 이름 겹침 + 다른 값은 rsTaken', () => {
  const doc = { heading: { $type: 'typography', $value: { fontSize: '24px', fontFamily: 'Inter' } } };
  const { rows } = run(doc, [gv('a', 'font-size/body-lg', 'FLOAT', { t: 'num', n: 24 }, { scopes: ['FONT_SIZE'] }), gv('b', 'font-family/Inter', 'STRING', { t: 'str', s: 'Roboto' })], COLS);
  const same = rows.find((r) => r.group === 'same');
  assert.equal(same.name, 'font-size/body-lg');
  assert.equal(same.from, 'heading');
  const taken = rows.find((r) => r.group === 'bad');
  assert.equal(taken.reason.key, 'import.rsTaken');
});

test('Different는 같은 이름 · 다른 값, Same은 8비트 반올림 같음, 종류 다름은 rsKind(§4)', () => {
  const doc = { global: { a: { $value: '#111111', $type: 'color' }, b: { $value: '#FFFFFF', $type: 'color' }, c: { $value: 4, $type: 'number' } } };
  const ex = [gv('1', 'a', 'COLOR', col(15, 15, 15)), gv('2', 'b', 'COLOR', { t: 'color', r: 0.9999, g: 1, b: 1, a: 1 }), gv('3', 'c', 'COLOR', col(0, 0, 0))];
  const { rows } = run(doc, ex, COLS);
  assert.equal(byName(rows, 'a').group, 'diff');
  assert.equal(importValueText(byName(rows, 'a').old), '#0F0F0F');
  assert.equal(byName(rows, 'b').group, 'same');
  assert.equal(byName(rows, 'c').reason.key, 'import.rsKind');
  assert.deepEqual(byName(rows, 'c').reason.vars, { file: 'number', now: 'color' });
  assert.deepEqual(rows.map((r) => r.group), ['diff', 'same', 'bad']);
});

test('굵기 — 지금 글 변수와 (굵기, 기울임)으로 견줌(§3.5)', () => {
  const doc = { global: { w: { $value: 'SemiBold', $type: 'fontWeight' }, x: { $value: 700, $type: 'fontWeight' } } };
  const { rows } = run(doc, [gv('1', 'w', 'STRING', { t: 'str', s: 'Semi Bold' }), gv('2', 'x', 'STRING', { t: 'str', s: 'Book' })], COLS);
  assert.equal(byName(rows, 'w').group, 'same');
  assert.equal(byName(rows, 'x').group, 'diff');
});

test('Tokens Studio 옛 형식 — value/type · 세트 역할 다른 이름 표 · light/dark(§3.2 · §3.4 JI-D3 · JI-D5)', () => {
  const doc = {
    $metadata: { tokenSetOrder: ['core', 'theme/light', 'theme/dark'] },
    core: { blue: { value: '#0000FF', type: 'color' }, fontSizes: { lg: { value: '20', type: 'fontSizes' } } },
    'theme/light': { accent: { value: '{blue}', type: 'color' }, paper: { value: '#FFFFFF', type: 'color' } },
    'theme/dark': { accent: { value: '{blue}', type: 'color' }, ink: { value: '#000000', type: 'color' } },
  };
  const { rows } = run(doc);
  assert.equal(byName(rows, 'blue').tier, 'global');
  assert.equal(byName(rows, 'fontSizes/lg').value.n, 20);
  assert.equal(byName(rows, 'fontSizes/lg').field, 'fontSize');
  assert.equal(byName(rows, 'paper').tier, 'semantic', 'light 세트의 날 값도 Semantic');
  const acc = rows.filter((r) => r.name === 'accent');
  assert.deepEqual(acc.map((r) => r.mode), [null, 'dark']);
  assert.equal(byName(rows, 'ink').reason.key, 'import.rsNoBase');
});

test('setRole 예 줄(§3.4)', () => {
  assert.deepEqual(setRole('core/colors'), { tier: 'global', mode: null });
  assert.deepEqual(setRole('theme/dark'), { tier: 'semantic', mode: 'dark' });
  assert.deepEqual(setRole('dark/colors'), { tier: 'semantic', mode: 'dark' });
  assert.deepEqual(setRole('core/dark'), { tier: 'global', mode: 'dark' });
  assert.deepEqual(setRole('global/colors'), { tier: 'global', mode: null });
  assert.deepEqual(setRole('semantic-dark'), { tier: 'semantic', mode: 'dark' });
  assert.deepEqual(setRole('Semantic-High contrast'.toLowerCase()), { tier: 'semantic', mode: 'high contrast' });
  assert.deepEqual(setRole('typography'), { tier: null, mode: null });
  assert.deepEqual(setRole(null), { tier: null, mode: null });
});

test('$metadata 없음 — 세트 이름 꼴이 아니면 세트 없는 나무(그룹 이름 유지 §3.2)', () => {
  const { p, rows } = run({ palette: { blue: { $value: '#0000FF', $type: 'color' } } });
  assert.equal(p.sets, 0);
  assert.equal(rows[0].name, 'palette/blue');
  const r2 = run({ global: { a: { $value: 1, $type: 'number' } }, semantic: { b: { $value: '{a}', $type: 'number' } } });
  assert.equal(r2.p.sets, 2);
  assert.equal(byName(r2.rows, 'a').name, 'a');
});

test('세트 덮기 — 뒤 세트가 이기고 overridden에 셈(§3.2)', () => {
  const doc = { $metadata: { tokenSetOrder: ['core', 'brand'] }, core: { a: { $value: '#000000', $type: 'color' } }, brand: { a: { $value: '#FFFFFF', $type: 'color' } } };
  const { p, rows } = run(doc);
  assert.equal(p.overridden, 1);
  assert.equal(rows.length, 1);
  assert.equal(importValueText(rows[0].value), '#FFFFFF');
});

test('별칭 — 못 찾음 · 고리 · 종류 다름 · Needs dep · 지금 변수 대상(§3.6)', () => {
  const doc = {
    a: { $value: '{missing}', $type: 'color' },
    b: { $value: '{c}' },
    c: { $value: '{b}' },
    d: { $value: '{n}', $type: 'color' },
    n: { $value: 4, $type: 'number' },
    e: { $value: '{n}' },
    f: { $value: '{gray}' },
  };
  const { rows } = run(doc, [gv('g', 'gray', 'COLOR', col(1, 1, 1))], COLS);
  assert.equal(byName(rows, 'a').reason.key, 'import.rsAlias');
  assert.equal(byName(rows, 'b').reason.key, 'import.rsAlias');
  assert.equal(byName(rows, 'c').reason.key, 'import.rsAlias');
  assert.equal(byName(rows, 'd').reason.key, 'import.rsAliasType');
  assert.equal(byName(rows, 'e').dep, byName(rows, 'n').id);
  assert.equal(byName(rows, 'e').kind, 'FLOAT');
  assert.equal(byName(rows, 'f').dep, undefined);
  assert.equal(byName(rows, 'f').tier, 'semantic');
});

test('Figma 내보내기 — aliasData 이름 · srgb 객체 색(§3.5 · §3.6)', () => {
  const doc = {
    base: { $type: 'color', $value: { colorSpace: 'srgb', components: [1, 0, 0], alpha: 1, hex: '#FF0000' } },
    ref: { $type: 'color', $value: { colorSpace: 'srgb', components: [1, 0, 0], alpha: 1 }, $extensions: { 'com.figma.aliasData': { targetVariableName: 'base', targetVariableId: 'x' } } },
  };
  const { rows } = run(doc);
  assert.equal(importValueText(byName(rows, 'base').value), '#FF0000');
  assert.equal(byName(rows, 'ref').value.t, 'alias');
  assert.equal(byName(rows, 'ref').tier, 'semantic');
});

test('못 받는 값 · 종류 · 이름(§3.3 · §3.5)', () => {
  const doc = {
    s: { $value: [{ color: '#000' }], $type: 'shadow' },
    p: { $value: '50%', $type: 'dimension' },
    lh: { $value: '150%', $type: 'lineHeight' },
    part: { $value: '{a} * 2', $type: 'dimension' },
    'x.y': { $value: 1, $type: 'number' },
    tc: { $value: 'uppercase', $type: 'textCase' },
    rgb: { $value: 'rgb(0,0,0)', $type: 'color' },
  };
  const { rows } = run(doc);
  assert.equal(byName(rows, 's').reason.key, 'import.rsType');
  assert.equal(byName(rows, 'p').reason.key, 'import.rsValue');
  assert.equal(byName(rows, 'lh').reason.key, 'import.rsPercent');
  assert.equal(byName(rows, 'part').reason.key, 'import.rsValue');
  assert.equal(byName(rows, 'x.y').reason.key, 'import.rsName');
  assert.equal(byName(rows, 'tc').reason.key, 'import.rsType');
  assert.equal(byName(rows, 'rgb').reason.key, 'import.rsValue');
});

test('읽기 오류 — JSON · 비었음 · 2 MB · 5,000(§3.6)', () => {
  assert.equal(parseImport('{').error.key, 'import.errJson');
  assert.ok(parseImport('{').error.detail);
  assert.equal(parseImport('{"a":{"b":1}}').error.key, 'import.errEmpty');
  assert.equal(parseImport(`"${'x'.repeat(2 * 1024 * 1024)}"`).error.key, 'import.errSize');
  const many = {};
  for (let i = 0; i < 5001; i++) many[`v${i}`] = { $value: i, $type: 'number' };
  assert.equal(parseImport(JSON.stringify(many)).error.key, 'import.errMany');
});

test('모드 줄 — 지금 변수에 모드가 있으면 견주고 없으면 New(§3.7)', () => {
  const doc = { semantic: { bg: { $value: '{gray}', $type: 'color' } }, 'semantic-dark': { bg: { $value: '{black}', $type: 'color' } } };
  const ex = [gv('g', 'gray', 'COLOR', col(1, 1, 1)), gv('k', 'black', 'COLOR', col(0, 0, 0)), sv('s', 'bg', 'COLOR', { t: 'alias', target: 'gray' }, { t: 'alias', target: 'gray' })];
  const { rows } = run(doc, ex, COLS);
  assert.equal(rows.find((r) => r.name === 'bg' && !r.mode).group, 'same');
  const dark = rows.find((r) => r.name === 'bg' && r.mode === 'dark');
  assert.equal(dark.group, 'diff');
  assert.equal(dark.modeName, 'Dark');
});

test('fontFieldOfPath 이름 규칙(§3.8)', () => {
  assert.equal(fontFieldOfPath('font/size/lg'), 'fontSize');
  assert.equal(fontFieldOfPath('fontSizes/lg'), 'fontSize');
  assert.equal(fontFieldOfPath('line-height/24'), 'lineHeight');
  assert.equal(fontFieldOfPath('type/letterspacing/tight'), 'letterSpacing');
  assert.equal(fontFieldOfPath('space/4'), null);
});

test('굵기 italic 짝 잎 — 합치고 짝 잎은 rsType fontStyle', () => {
  const doc = { global: { 'font-weight': { 700: { $value: 700, $type: 'fontWeight' }, '700-style': { $value: 'italic', $type: 'fontStyle' } } } };
  const { rows } = run(doc);
  assert.deepEqual(byName(rows, 'font-weight/700').weight, { w: 700, italic: true });
  assert.equal(byName(rows, 'font-weight/700-style').reason.key, 'import.rsType');
});

test('B.142 SE-D4 64겹 통과 · 65겹 errDeep · 20만 겹도 예외 없이 · 배열 겹도 셈 · 확인 순서', () => {
  // 맨 위 객체가 1겹 — n겹 객체 사슬 끝에 DTCG 잎 하나(잎 객체도 한 겹)
  const nest = (n) => { let s = '{"$value":"#ffffff","$type":"color"}'; for (let i = 1; i < n; i++) s = `{"a${i}":${s}}`; return s; };
  const ok = parseImport(nest(64));
  assert.equal(ok.error, undefined, JSON.stringify(ok.error));
  assert.equal(ok.items.length, 1);
  assert.equal(parseImport(nest(65)).error.key, 'import.errDeep');
  const huge = '{"a":'.repeat(200000) + '1' + '}'.repeat(200000);
  assert.equal(parseImport(huge).error.key, 'import.errDeep');
  assert.equal(parseImport('{"a":' + '['.repeat(70) + ']'.repeat(70) + '}').error.key, 'import.errDeep');
  // 순서: 문법 오류가 먼저 · 깊이가 잎 0개보다 먼저
  assert.equal(parseImport('{"a":' + '{"b":'.repeat(80)).error.key, 'import.errJson');
  assert.equal(parseImport('[' + '['.repeat(80) + ']'.repeat(80) + ']').error.key, 'import.errDeep');
});

/* ---------- B.156 JS-D1 · JS-D2 · PL-D3(ia-v4 §2.26) ---------- */
const ctok = (v) => ({ $value: v, $type: 'color' });
const G2 = { color: { gray: { 50: ctok('#F7F7F8'), 900: ctok('#18181B') } } };
const SL = { bg: { default: ctok('{color.gray.50}') } };
const SD = { bg: { default: ctok('{color.gray.900}') } };

test('B.156 JS-D1 — 기본 세트가 없으면 semantic-light가 기본 · dark는 그 모드 줄(모드를 더함)', () => {
  const { p, rows } = run({ $metadata: { tokenSetOrder: ['global', 'semantic-light', 'semantic-dark'] }, global: G2, 'semantic-light': SL, 'semantic-dark': SD });
  assert.equal(p.items.find((i) => i.name === 'bg/default' && !i.mode)?.tier, 'semantic');
  const base = rows.find((r) => r.name === 'bg/default' && !r.mode);
  const dark = rows.find((r) => r.name === 'bg/default' && r.mode === 'dark');
  assert.equal(base.group, 'new');
  assert.equal(dark.group, 'new');
  assert.equal(dark.addsMode, true, '컬렉션이 없으면 모드를 더함');
  assert.equal(base.addsMode, undefined);
  // 대소문자 · tokenSetOrder 없이도(세트 이름 꼴)
  const r2 = run({ Global: G2, 'Semantic-Light': SL, 'semantic-dark': SD }).rows;
  assert.equal(r2.find((r) => r.name === 'bg/default' && r.mode === 'dark').group, 'new');
});

test('B.156 JS-D1 — 바꾸지 않는 경우: 기본 세트가 있음(semantic-light는 light 모드) · 계층 없는 기본 세트(colors · typography)가 있음', () => {
  let rows = run({ $metadata: { tokenSetOrder: ['global', 'semantic', 'semantic-light'] }, global: G2, semantic: SL, 'semantic-light': SD }).rows;
  assert.equal(rows.find((r) => r.name === 'bg/default' && r.mode === 'light')?.group, 'new');
  rows = run({ $metadata: { tokenSetOrder: ['colors', 'semantic-light', 'semantic-dark'] }, colors: G2, 'semantic-light': SL, 'semantic-dark': SD }).rows;
  assert.ok(rows.some((r) => r.mode === 'light'), 'colors가 있으면 light 모드 세트 그대로');
  rows = run({ $metadata: { tokenSetOrder: ['global', 'typography', 'semantic-light', 'semantic-dark'] }, global: G2, typography: {}, 'semantic-light': SL, 'semantic-dark': SD }).rows;
  const bad = rows.filter((r) => r.group === 'bad');
  assert.ok(bad.length >= 2);
  assert.ok(bad.every((r) => r.reason.key === 'import.rsNoBase'), 'typography(계층 없음)가 있으면 지금처럼 rsNoBase');
});

test('B.156 JS-D2 — 기본 세트 없는 계층의 모드 줄은 rsNoBaseSet · 기본은 있는데 이름만 없으면 rsNoBase', () => {
  let rows = run({ $metadata: { tokenSetOrder: ['global', 'semantic-dark'] }, global: G2, 'semantic-dark': SD }).rows;
  assert.equal(rows.find((r) => r.name === 'bg/default').reason.key, 'import.rsNoBaseSet');
  rows = run({ global: G2, 'semantic-dark': SD }).rows; // tokenSetOrder 없이도 세트 이름 꼴
  assert.equal(rows.find((r) => r.name === 'bg/default').reason.key, 'import.rsNoBaseSet');
  rows = run({ $metadata: { tokenSetOrder: ['global', 'semantic', 'semantic-dark'] }, global: G2, semantic: { other: ctok('{color.gray.50}') }, 'semantic-dark': SD }).rows;
  assert.equal(rows.find((r) => r.name === 'bg/default').reason.key, 'import.rsNoBase');
});

test('B.156 PL-D3 addsMode — 있는 모드에 쓰는 줄은 세지 않음 · B.154 darkKey로 찾은 Dark도 있음', () => {
  const doc = { $metadata: { tokenSetOrder: ['global', 'semantic', 'semantic-dark'] }, global: G2, semantic: SL, 'semantic-dark': SD };
  // Light · Dark가 있는 Semantic → 모드를 더하지 않음
  let rows = run(doc, [], COLS).rows;
  assert.equal(rows.find((r) => r.mode === 'dark').addsMode, undefined);
  // 모드 하나뿐인 Semantic → Dark를 더함
  const one = { global: COLS.global, semantic: { modes: [{ key: 'l', name: 'Light' }], defaultKey: 'l' } };
  rows = run(doc, [], one).rows;
  assert.equal(rows.find((r) => r.mode === 'dark').addsMode, true);
  // 기본 모드 이름이 Light인 Semantic에 semantic + semantic-light → 있는 모드라 세지 않음
  rows = run({ $metadata: { tokenSetOrder: ['global', 'semantic', 'semantic-light'] }, global: G2, semantic: SD, 'semantic-light': SL }, [], one).rows;
  assert.equal(rows.find((r) => r.mode === 'light').addsMode, undefined);
  // B.154 — 이름이 Dark가 아니어도 고른 Dark 모드(darkKey)
  const picked = { global: COLS.global, semantic: { modes: [{ key: 'l', name: 'Light' }, { key: 'n', name: 'Night' }], defaultKey: 'l', darkKey: 'n' } };
  rows = run(doc, [], picked).rows;
  assert.equal(rows.find((r) => r.mode === 'dark').addsMode, undefined);
});
