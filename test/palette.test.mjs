/* 팔레트 생성 순수 로직 테스트 — `npm test`가 build 후 dist/pure.mjs를 불러온다.
   color.ts(색공간·대비) + palette.ts(스케일·하모니·중립·상태색). figma 의존 없음. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hexToRgb,
  // color
  rgbToOklch,
  oklchToRgb,
  hexToOklch,
  oklchToHex,
  contrastRatio,
  bestOnColor,
  meetsAA,
  meetsAAA,
  clampToGamut,
  // palette
  STEPS,
  LOW_CHROMA,
  buildScale,
  harmonyHexes,
  neutralScale,
  statusScales,
  generatePalette,
  paletteToDraftTokens,
  paletteSemanticMap,
  isPaletteColorName,
  mod360,
  scopeForSemanticRole,
  // colorName (#3)
  classifyColor,
  hueName,
  stepForL,
  nameColorsByHue,
} from '../dist/pure.mjs';

const close = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
const inUnit = (rgb) => [rgb.r, rgb.g, rgb.b].every((c) => c >= 0 && c <= 1);
const isHex = (s) => /^#[0-9a-f]{6}$/.test(s);

/* ================= color.ts ================= */
test('rgbToOklch ↔ oklchToRgb 라운드트립(인-게멋)', () => {
  for (const rgb of [
    { r: 0.2, g: 0.4, b: 1 },
    { r: 1, g: 0, b: 0 },
    { r: 0.5, g: 0.5, b: 0.5 },
  ]) {
    const back = oklchToRgb(rgbToOklch(rgb));
    assert.ok(close(back.r, rgb.r, 0.01) && close(back.g, rgb.g, 0.01) && close(back.b, rgb.b, 0.01));
  }
});

test('hexToOklch ↔ oklchToHex 라운드트립', () => {
  for (const hex of ['#3366ff', '#ff5722', '#10b981']) {
    assert.equal(oklchToHex(hexToOklch(hex)), hex);
  }
});

test('contrastRatio — 흑/백 = 21, 동색 = 1', () => {
  assert.ok(close(contrastRatio(hexToRgb('#000000'), hexToRgb('#ffffff')), 21, 0.05));
  assert.ok(close(contrastRatio(hexToRgb('#777777'), hexToRgb('#777777')), 1, 0.001));
});

test('bestOnColor / meetsAA / meetsAAA', () => {
  assert.equal(bestOnColor('#ffffff'), '#000000');
  assert.equal(bestOnColor('#000000'), '#ffffff');
  assert.equal(meetsAA('#000000', '#ffffff'), true);
  assert.equal(meetsAA('#888888', '#777777'), false);
  assert.equal(meetsAAA('#000000', '#ffffff'), true);
});

test('clampToGamut — 과채도는 c를 줄여 sRGB 안으로', () => {
  const wild = { l: 0.6, c: 0.5, h: 250 }; // sRGB 밖
  const fixed = clampToGamut(wild);
  assert.ok(fixed.c < wild.c);
  assert.ok(inUnit(oklchToRgb(fixed)));
  assert.equal(fixed.h, wild.h); // hue 보존
});

/* ================= palette.ts ================= */
test('buildScale — 스텝 수·hex 유효·L 단조감소·인게멋', () => {
  const sc = buildScale('primary', '#3366ff', { anchor: false });
  assert.equal(sc.family, 'primary');
  assert.equal(sc.swatches.length, STEPS.length);
  for (let i = 0; i < sc.swatches.length; i++) {
    const sw = sc.swatches[i];
    assert.ok(isHex(sw.hex));
    assert.ok(inUnit(oklchToRgb(hexToOklch(sw.hex))));
    if (i > 0) assert.ok(sw.oklch.l < sc.swatches[i - 1].oklch.l); // 밝→어두
  }
});

test('buildScale — anchor면 브랜드색 원본 포함', () => {
  const sc = buildScale('primary', '#3366ff', { anchor: true });
  assert.ok(sc.swatches.some((s) => s.hex === '#3366ff'));
});

test('buildScale — anchor 채도 스파이크 없음(브랜드가 최대 채도)', () => {
  // 어둡고 진한 브랜드: 이웃 스텝이 과채도였다면 한 스텝만 튐 → 브랜드가 유일 최대여야 정상
  const sc = buildScale('primary', '#1a00ff', { anchor: true });
  const cmax = Math.max(...sc.swatches.map((s) => s.oklch.c));
  const brand = sc.swatches.find((s) => s.hex === '#1a00ff');
  assert.equal(brand.oklch.c, cmax);
});

test('mod360 — 음수·360+ 래핑', () => {
  assert.equal(mod360(370), 10);
  assert.equal(mod360(-30), 330);
  assert.equal(mod360(0), 0);
});

test('scopeForSemanticRole — 역할별 스코프(미지정은 undefined)', () => {
  assert.deepEqual(scopeForSemanticRole('text'), ['TEXT_FILL']);
  assert.deepEqual(scopeForSemanticRole('text/muted'), ['TEXT_FILL']);
  assert.deepEqual(scopeForSemanticRole('border'), ['STROKE_COLOR']);
  assert.deepEqual(scopeForSemanticRole('surface/muted'), ['FRAME_FILL', 'SHAPE_FILL']);
  assert.equal(scopeForSemanticRole('primary'), undefined);
  // property-first: 둘째 세그먼트가 property
  assert.deepEqual(scopeForSemanticRole('color/text/danger'), ['TEXT_FILL']);
  assert.deepEqual(scopeForSemanticRole('color/background/brand-bold'), ['FRAME_FILL', 'SHAPE_FILL']);
  assert.deepEqual(scopeForSemanticRole('color/border/default'), ['STROKE_COLOR']);
  // 아이콘은 채움과 선 모두(§2.12 12.6) · 쓰임 숫자 역할
  assert.deepEqual(scopeForSemanticRole('color/icon/brand'), ['SHAPE_FILL', 'STROKE_COLOR']);
  assert.deepEqual(scopeForSemanticRole('color/shadow/default'), ['EFFECT_COLOR']);
  assert.deepEqual(scopeForSemanticRole('spacing/card/gap'), ['GAP']);
  assert.deepEqual(scopeForSemanticRole('radius/button'), ['CORNER_RADIUS']);
  assert.deepEqual(scopeForSemanticRole('stroke-width/input'), ['STROKE_FLOAT']);
  assert.deepEqual(scopeForSemanticRole('size/icon'), ['WIDTH_HEIGHT']);
  assert.deepEqual(scopeForSemanticRole('opacity/default'), ['OPACITY']);
  assert.equal(scopeForSemanticRole('font-size/body'), undefined); // 글자 묶음은 Global 용도 상속
});

test('harmonyHexes — complementary는 hue ≈ +180', () => {
  const baseH = hexToOklch('#3366ff').h;
  const [comp] = harmonyHexes('#3366ff', 'complementary');
  const diff = ((hexToOklch(comp).h - baseH) % 360 + 360) % 360;
  assert.ok(close(diff, 180, 12));
  assert.equal(harmonyHexes('#3366ff', 'triadic').length, 2);
  assert.equal(harmonyHexes('#3366ff', 'tetradic').length, 3);
});

test('neutralScale — 전 스텝 저채도', () => {
  const sc = neutralScale('#3366ff');
  assert.equal(sc.family, 'neutral');
  for (const sw of sc.swatches) assert.ok(sw.oklch.c <= LOW_CHROMA);
});

test('statusScales — success/warning/error/info', () => {
  const fams = statusScales().map((s) => s.family);
  assert.deepEqual(fams, ['success', 'warning', 'error', 'info']);
});

test('generatePalette — 무채색 브랜드는 경고', () => {
  const p = generatePalette({ brand: { primary: '#808080' } });
  assert.ok(p.warnings.length >= 1);
  assert.match(p.warnings[0], /gray/);
});

test('generatePalette + paletteToDraftTokens — DraftToken 형식', () => {
  const p = generatePalette({
    brand: { primary: '#3366ff', secondary: '#ff5722' },
    harmony: 'complementary',
    includeNeutral: true,
    includeStatus: true,
  });
  const tokens = paletteToDraftTokens(p);
  assert.ok(tokens.length > 0);
  // primary + secondary + accent-1 + neutral + 상태색 4 = 8 패밀리 × 11 스텝
  assert.equal(tokens.length, 8 * STEPS.length);
  for (const t of tokens) {
    assert.equal(t.category, 'color');
    assert.deepEqual(t.sources, ['fill']);
    assert.match(t.name, /^color\/[a-z0-9-]+\/\d+$/);
    assert.match(String(t.value), /^#[0-9a-f]{6}$/);
  }
});

test('paletteSemanticMap(#3) — Global=hue, 역할은 Semantic, 동일 hue 충돌 접미사', () => {
  const p = generatePalette({ brand: { primary: '#3366ff' }, includeNeutral: true, includeStatus: true });
  const pf = classifyColor('#3366ff').family;
  const map = paletteSemanticMap(p);
  assert.equal(map['color/background/brand'], `color/${pf}/500`);
  assert.equal(map['color/background/brand-bold'], `color/${pf}/700`);
  assert.equal(map['color/background/brand-subtle'], `color/${pf}/100`);
  assert.equal(map['color/background/default'], 'color/gray/50'); // neutral(저채도) → gray
  assert.equal(map['color/text/default'], 'color/gray/900');
  assert.equal(map['color/border/default'], 'color/gray/200');
  assert.equal(map['color/background/success'], 'color/green/500');
  assert.equal(map['color/text/success'], 'color/green/700');
  assert.equal(map['color/background/danger'], 'color/red/500'); // error → danger
  assert.equal(map['color/background/accent'], undefined); // secondary 미생성
  // primary가 blue면 info(h250)도 blue → 충돌 접미사
  if (pf === 'blue') assert.equal(map['color/background/info'], 'color/blue-2/500');
  // 모든 Global 토큰은 hue 패밀리 이름
  for (const t of paletteToDraftTokens(p)) assert.equal(isPaletteColorName(t.name), true);

  // neutral/status 제외 시 역할도 빠짐
  const map2 = paletteSemanticMap(generatePalette({ brand: { primary: '#3366ff' } }));
  assert.equal(map2['color/background/default'], undefined);
  assert.equal(map2['color/background/success'], undefined);
  assert.equal(map2['color/background/brand'], `color/${pf}/500`);
});

test('nameColorsByHue(#3) — hue-Global 이름 + 같은 (hue,step)은 반 단계(ia-v3 §2.12 12.11)', () => {
  // 같은 파랑 두 개(거의 같은 명도) → 하나는 단계, 다른 하나는 반 단계. 빨강·무채는 독립.
  const names = nameColorsByHue(['#3366ff', '#3366fe', '#ff0000', '#808080']);
  const step = classifyColor('#3366ff').step;
  assert.deepEqual(new Set(names.slice(0, 2).map((n) => Number(n.split('/')[2]))).has(step), true); // 하나는 단계 주인
  assert.equal(names[0] === names[1], false);
  assert.equal(names[0].split('/')[1], names[1].split('/')[1]); // 같은 hue 패밀리
  assert.ok(!names[1].endsWith('-2') && !names[0].endsWith('-2'), '반 단계를 쓰고 -2를 붙이지 않는다');
  assert.equal(names[2], `color/red/${classifyColor('#ff0000').step}`);
  assert.equal(names[3].startsWith('color/gray/'), true);
  // 정수 단계 이름만 팔레트 이름(정리 대상) — 반 단계는 추출 경로의 것
  for (const n of names) assert.equal(isPaletteColorName(n), [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].includes(Number(n.split('/')[2])));
});

test('isPaletteColorName — hue 패밀리(+충돌 접미사)만 정리 대상', () => {
  assert.equal(isPaletteColorName('color/blue/500'), true);
  assert.equal(isPaletteColorName('color/blue-2/700'), true);
  assert.equal(isPaletteColorName('color/gray/50'), true);
  assert.equal(isPaletteColorName('color/brandish/500'), false); // 사용자 패밀리
  assert.equal(isPaletteColorName('color/0066ff'), false); // 추출 hex 색(2토막)
  assert.equal(isPaletteColorName('spacing/16'), false); // 비색
});

test('classifyColor / hueName / stepForL (#3) — hue·스텝·무채색', () => {
  assert.equal(classifyColor('#ff0000').family, 'red');
  assert.equal(classifyColor('#00ff00').family, 'green');
  assert.equal(classifyColor('#0000ff').family, 'blue');
  const g = classifyColor('#808080');
  assert.equal(g.family, 'gray');
  assert.equal(g.achromatic, true);
  // 밝기 → 스텝(밝을수록 작은 step)
  assert.equal(classifyColor('#ffffff').step, 0); // 순백 끝점(Atlassian Neutral0)
  assert.equal(classifyColor('#f5f5f5').step, 50);
  assert.equal(classifyColor('#000000').step, 1000); // 순흑 끝점
  assert.equal(classifyColor('#141414').step, 950);
  assert.ok(stepForL(0.5) >= 400 && stepForL(0.5) <= 600);
  assert.equal(typeof hueName(250), 'string');
});

test('classifyColor — 순백/순흑은 gray/0·gray/1000 끝점(50-4·950-2가 아니다)', () => {
  assert.deepEqual(nameColorsByHue(['#ffffff', '#f3f3f3', '#000000', '#111111']), ['color/gray/0', 'color/gray/50', 'color/gray/1000', 'color/gray/950']);
});

/* B.153 PS-D3 — 기본 Semantic 22개 · Light 대비(글자 ≥ 4.5 · 아이콘 ≥ 3, background/default 위) */
import { paletteSemanticMap as b153Map, generatePalette as b153Gen, contrastRatio as b153Cr, hexToRgb as b153Rgb } from '../dist/pure.mjs';
test('B.153 팔레트 기본 Semantic — 22개 · 글자 대비 5.87–16.06(4색)', () => {
  let lo = Infinity, hi = 0;
  for (const seed of ['#3366ff', '#ffcc00', '#00c2a8', '#ff5722']) {
    const p = b153Gen({ brand: { primary: seed }, includeNeutral: true, includeStatus: true });
    const m = b153Map(p);
    assert.equal(Object.keys(m).length, 22);
    const hex = {};
    for (const s of p.scales) for (const w of s.swatches) hex[`color/${s.family}/${w.step}`] = w.hex;
    const bg = b153Rgb(hex[m['color/background/default']]);
    for (const [role, g] of Object.entries(m)) {
      const c = b153Cr(b153Rgb(hex[g]), bg);
      if (role.startsWith('color/text/') && role !== 'color/text/inverse') { assert.ok(c >= 4.5, `${seed} ${role} ${c}`); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      if (role.startsWith('color/icon/')) assert.ok(c >= 3, `${seed} ${role} ${c}`);
    }
  }
  assert.equal(lo.toFixed(2), '5.87');
  assert.equal(hi.toFixed(2), '16.06');
});
