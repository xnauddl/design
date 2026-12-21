/* ============================================================
   exporters.ts — 디자인 토큰(변수) → 코드 내보내기 (순수)
   형식: W3C DTCG JSON · CSS 커스텀 프로퍼티. 형식은 호출 시 택1.
   값/별칭/단위 처리만 담당. figma 변수 읽기는 code.ts.
   ============================================================ */
import { ResolvedType } from './tokens';

export type ExportFormat = 'w3c' | 'css';

export type TokenKind =
  | 'color'
  | 'fontSize'
  | 'spacing'
  | 'radius'
  | 'size'
  | 'strokeWidth'
  | 'effectFloat'
  | 'lineHeight'
  | 'letterSpacing'
  | 'fontFamily'
  | 'fontWeight'
  | 'opacity'
  | 'other';

export interface ExportToken {
  /** 슬래시 경로 이름. 예: 'color/primary/500', 'surface'. */
  name: string;
  collection: 'Global' | 'Semantic';
  type: ResolvedType;
  kind: TokenKind;
  /** Global 리터럴. COLOR=#hex, FLOAT=px 숫자, STRING=문자("Inter"). */
  value?: string | number;
  /** Semantic 별칭 대상 토큰 이름. */
  aliasOf?: string;
  /** #16: 원본 단위 표기(Variable.description). lineHeight/letterSpacing 출력 시 px보다 우선("160%"). */
  description?: string;
  /** 원래 변수 id(내부용 — 모드 블록이 기본 모드의 남는 변수와 짝을 맞출 때). 출력에 쓰지 않는다. */
  id?: string;
}

/**
 * 텍스트 스타일 — 행간·자간 %의 집(변수는 px 정수만, A안). 내보내기는 %를 **그대로** 낸다:
 * W3C는 `typography` 복합 토큰(lineHeight "150%", letterSpacing "2%"), CSS는 속성별 커스텀 프로퍼티.
 */
export interface ExportTextStyle {
  /** 스타일 이름(슬래시 경로 가능: 'body', 'heading/h1'). */
  name: string;
  fontFamily: string;
  /** Figma 스타일 문자열("Semi Bold Italic") 또는 숫자. */
  fontStyle: string | number;
  fontSize: number;
  lineHeight: { unit: 'percent' | 'px' | 'auto'; value: number };
  letterSpacing: { unit: 'percent' | 'px'; value: number };
  /** B.131 TV-P1: 칸 → 연결된 변수 id(`TextStyle.boundVariables` — 굵기는 fontWeight, 없으면 fontStyle). `code.ts`가 채운다. */
  refs?: TextStyleRefs;
  /** B.131 TV-D2: 칸 → 가리킬 남는 변수의 Figma 이름(`resolveTextStyleRefs`가 채운다). 출력이 쓰는 것은 이것. */
  refNames?: TextStyleRefs;
}

/** 텍스트 스타일에서 내보내는 다섯 칸(B.131 TV-P1). */
export type TextStyleField = 'fontFamily' | 'fontSize' | 'fontWeight' | 'lineHeight' | 'letterSpacing';
export type TextStyleRefs = Partial<Record<TextStyleField, string>>;
const TS_FIELDS: readonly TextStyleField[] = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing'];

export interface ExportOptions {
  format: ExportFormat;
  /** 폰트 크기를 px/rem 중 선택. */
  fontSizeUnit: 'px' | 'rem';
  /** rem 환산 기준 px. */
  base: number;
}

/* ---------- 폰트 weight/style(이탤릭) 분리 ---------- */
const WEIGHT_NAMES: Record<string, number> = {
  thin: 100,
  hairline: 100,
  extralight: 200,
  ultralight: 200,
  light: 300,
  regular: 400,
  normal: 400,
  medium: 500,
  semibold: 600,
  demibold: 600,
  bold: 700,
  extrabold: 800,
  ultrabold: 800,
  black: 900,
  heavy: 900,
};

/** 숫자(400) 또는 스타일 문자열("Semi Bold Italic") → { weight, italic }. */
export function splitWeightStyle(value: string | number): { weight: number; italic: boolean } {
  if (typeof value === 'number') return { weight: value, italic: false };
  const s = String(value);
  const italic = /italic|oblique/i.test(s);
  const cleaned = s.replace(/italic|oblique/gi, '').replace(/[\s_-]/g, '').toLowerCase();
  const weight = WEIGHT_NAMES[cleaned] ?? (Number(cleaned) || 400);
  return { weight, italic };
}

/**
 * 스타일 이름에서 굵기를 실제로 읽어 내는가(ia-v4 §4.7 "글자 세부" — B.100 TY-D6 클릭 연결 굵기 후보).
 * 이탤릭 말을 뺀 나머지가(대소문자 · 공백 · `-` · `_` 무시) `WEIGHT_NAMES`의 말 · 숫자이거나, 이탤릭 말만 있으면(400 이탤릭) 읽음.
 * `splitWeightStyle`이 모르는 이름을 400으로 치는 것("Book" · "Condensed" · "Display Bold")은 null.
 */
export function readWeightStyle(style: string): { weight: number; italic: boolean } | null {
  const italic = /italic|oblique/i.test(style);
  const cleaned = style.replace(/italic|oblique/gi, '').replace(/[\s_-]/g, '').toLowerCase();
  if (!cleaned) return italic ? { weight: 400, italic } : null;
  if (WEIGHT_NAMES[cleaned] != null) return { weight: WEIGHT_NAMES[cleaned], italic };
  return /^\d+$/.test(cleaned) ? { weight: Number(cleaned), italic } : null;
}

/* ---------- 치수 표현 ---------- */
/** 내보내는 숫자는 소수 셋째 자리까지(RA-D11 — Figma float32 0.1 → 0.10000000149011612). */
export const num3 = (n: number): number => Number(n.toFixed(3));
/** 투명도 토큰 값(Figma 0–100) → 내보내는 0–1(RA-D11). */
const opacity01 = (v: unknown): number => num3(Number(v) / 100);

/** FLOAT(px) 토큰 값을 형식 문자열로. fontSize만 rem 옵션 적용, 나머지 px. */
function dimension(token: ExportToken, opts: ExportOptions): string {
  const n = Number(token.value);
  if (token.kind === 'fontSize' && opts.fontSizeUnit === 'rem') {
    const r = n / opts.base;
    return `${Number(r.toFixed(4))}rem`;
  }
  return `${num3(n)}px`;
}

/** 토큰의 리터럴 값을 CSS 문자열로(별칭 제외). */
function cssLiteral(token: ExportToken, opts: ExportOptions): string {
  switch (token.kind) {
    case 'color':
      return String(token.value);
    case 'fontFamily':
      return String(token.value);
    case 'opacity':
      return String(opacity01(token.value));
    case 'lineHeight':
    case 'letterSpacing':
      // #16: 원본 단위(description, "160%")가 있으면 우선, 없으면 px.
      return token.description ?? `${num3(Number(token.value))}px`;
    case 'fontWeight':
      return String(num3(splitWeightStyle(token.value as string | number).weight));
    case 'fontSize':
    case 'spacing':
    case 'radius':
    case 'size':
    case 'strokeWidth':
    case 'effectFloat':
      return dimension(token, opts);
    default:
      return typeof token.value === 'number' ? String(num3(token.value)) : String(token.value); // 종류 없는 숫자도 셋째 자리(RA-D11)
  }
}

/* ---------- CSS 내보내기 ---------- */
/**
 * CSS 전용 kebab(ia-v4 §2.16 CN-D2 — B.123). `naming.ts` `kebab`과 같되 "기타 문자" 단계는 ASCII 안에서만:
 * 한글 · 한자 · 이모지 등 ASCII 밖 글자는 그대로 둔다. 레이어 이름 정리는 `kebab`을 그대로 쓴다.
 */
export function cssKebab(input: string): string {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2') // camelCase 경계
    .replace(/[\s/]+/g, '-') // 공백(유니코드 공백 포함) · 슬래시
    .replace(/_/g, (_m, i, s) => (/\d/.test(s[i - 1] || '') && /\d/.test(s[i + 1] || '') ? '_' : '-')) // 소수점 '_'만 보존
    .replace(/[\x00-\x2c\x2e\x2f\x3a-\x40\x5b-\x5e\x60\x7b-\x7f]+/g, '-') // ASCII 안의 [a-zA-Z0-9_-] 밖 글자만
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

/** 바탕 이름(CN-D2) — 꼬리 `-n` 없음. */
const cssVar = (name: string): string => `--${cssKebab(name)}`;
/** 변수 이름 → CSS 변수명의 바탕 이름(CN-D7 — 겹칠 때 붙는 `-2`는 계산하지 않음). 변수 관리의 ‘CSS 변수명 복사’ · 이름 바뀜 줄이 쓴다. */
export function cssVarName(name: string): string {
  return cssVar(name);
}

/** 정한 CSS 이름표(CN-D5) — Figma 변수 이름 → 바탕 이름 · 텍스트 스타일(이름순 자리) → 바탕 이름. */
interface CssNames {
  vars: Map<string, string>;
  styles: string[];
}
const varCss = (names: CssNames, name: string): string => names.vars.get(name) ?? cssVar(name);

const STYLE_LINES = ['-font-family', '-font-size', '-font-weight', '-font-style', '-line-height', '-letter-spacing'] as const;

/**
 * 이름표 만들기(CN-D3 · CN-D4). 묶음 = 변수 하나(`fontWeight`면 `-style` 짝 줄 포함) · 텍스트 스타일 하나(6줄).
 * 파일 순서(GLOBAL → SEMANTIC → TEXT STYLES, 블록 안 종류 묶음 · 이름순)로 보고, 앞 묶음이 가진 줄과 겹치면
 * 바탕 이름 끝에 `-n`(n ≥ 2 — 줄이 모두 정한 줄에도, 모든 묶음의 본래 줄에도 없는 첫 n).
 */
function cssNamesOf(tokens: readonly ExportToken[], sortedStyles: readonly ExportTextStyle[]): CssNames {
  type Unit = { base: string; tails: readonly string[]; set: (b: string) => void };
  const names: CssNames = { vars: new Map(), styles: [] };
  const units: Unit[] = [];
  for (const tier of ['Global', 'Semantic'] as const) {
    const mine = tokens.filter((t) => t.collection === tier);
    for (const g of CSS_GROUP_ORDER) {
      for (const t of mine.filter((x) => (CSS_GROUP_OF[x.kind] ?? 'Other') === g).sort(byName)) {
        units.push({ base: cssVar(t.name), tails: t.kind === 'fontWeight' ? ['', '-style'] : [''], set: (b) => names.vars.set(t.name, b) });
      }
    }
  }
  sortedStyles.forEach((st, i) => {
    units.push({ base: cssVar(`${TYPO_PREFIX}/${st.name}`), tails: STYLE_LINES, set: (b) => { names.styles[i] = b; } });
  });
  const natural = new Set<string>();
  for (const u of units) for (const tl of u.tails) natural.add(u.base + tl);
  const taken = new Set<string>();
  for (const u of units) {
    let base = u.base;
    if (u.tails.some((tl) => taken.has(base + tl))) {
      for (let n = 2; ; n++) {
        const b = `${u.base}-${n}`;
        if (u.tails.every((tl) => !taken.has(b + tl) && !natural.has(b + tl))) { base = b; break; }
      }
    }
    for (const tl of u.tails) taken.add(base + tl);
    u.set(base);
  }
  return names;
}

/** 한 변수의 CSS 줄(italic 굵기면 짝 줄 `-style: italic`이 바로 아래). 이름은 이름표(CN-D5). */
function tokenCssLines(t: ExportToken, opts: ExportOptions, names: CssNames): string[] {
  const me = varCss(names, t.name);
  if (t.aliasOf) return [`  ${me}: var(${varCss(names, t.aliasOf)});`];
  const out = [`  ${me}: ${cssLiteral(t, opts)};`];
  if (t.kind === 'fontWeight' && splitWeightStyle(t.value as string | number).italic) {
    out.push(`  ${me}-style: italic;`);
  }
  return out;
}

/*
 * CSS 파일 모양(ia-v3 §4.4 "CSS 파일 모양" — 2026-11-20 사용자 결정):
 * 계층 먼저(GLOBAL → SEMANTIC → TEXT STYLES 블록마다 `:root`), 블록 안은 종류 묶음,
 * 묶음 안은 Figma 이름 숫자 비교 순(`compareNameNum` — B.118 WJ-D5). 빈 묶음 · 빈 블록은 주석까지 생략.
 * 머리 주석은 코드 상수(번역하지 않음 — 내보낸 파일은 코드).
 */
const CSS_RULE = '='.repeat(74);
const cssBlockHead = (title: string): string[] => [`/* ${CSS_RULE}`, `   ${title}`, `   ${CSS_RULE} */`];
const CSS_HEAD = {
  Global: 'GLOBAL (Primitive) — raw values. Do not use directly in components.',
  Semantic: 'SEMANTIC — UI roles mapped to Global. Use these in components.',
  textStyles: 'TEXT STYLES',
} as const;

/** 종류 묶음 순서(사용자 예시 · 시안 순서 — 화면 종류 순서와 일부러 다름, ia-v4 §2.7). */
const CSS_GROUP_ORDER = ['Color', 'Typography', 'Spacing', 'Radius', 'Size', 'Stroke', 'Opacity', 'Other'] as const;
type CssGroup = (typeof CSS_GROUP_ORDER)[number];

/** 종류 → 묶음. `Record`라서 종류가 늘면 여기를 채우지 않는 한 타입 검사가 실패한다(CSS에서 조용히 빠지지 않게). */
const CSS_GROUP_OF: Record<TokenKind, CssGroup> = {
  color: 'Color',
  fontSize: 'Typography',
  lineHeight: 'Typography',
  letterSpacing: 'Typography',
  fontFamily: 'Typography',
  fontWeight: 'Typography',
  spacing: 'Spacing',
  radius: 'Radius',
  size: 'Size',
  strokeWidth: 'Stroke',
  opacity: 'Opacity',
  effectFloat: 'Other',
  other: 'Other',
};

/**
 * 이름 비교 — 이름 안 숫자를 값으로 본다(ia-v4 §2.12 WJ-D5). 앞에서부터 한 글자씩 견주고,
 * 두 쪽 모두 그 자리가 ASCII 숫자면 이어진 숫자 덩어리를 값으로(앞의 0을 뗀 길이 → 코드 단위),
 * 그 밖은 그 글자를 코드 단위로 견준다. 한쪽이 먼저 끝나면 작다. 끝까지 같고 글이 다르면(`01` · `1`)
 * 전체 글의 코드 단위로 — 0은 같은 글일 때만. 언어 설정과 무관(`localeCompare`를 쓰지 않는다).
 */
const isDigit = (c: number): boolean => c >= 48 && c <= 57;
export function compareNameNum(a: string, b: string): number {
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const ca = a.charCodeAt(i);
    const cb = b.charCodeAt(j);
    if (isDigit(ca) && isDigit(cb)) {
      let ie = i;
      while (ie < a.length && isDigit(a.charCodeAt(ie))) ie++;
      let je = j;
      while (je < b.length && isDigit(b.charCodeAt(je))) je++;
      let is = i;
      while (is < ie - 1 && a.charCodeAt(is) === 48) is++;
      let js = j;
      while (js < je - 1 && b.charCodeAt(js) === 48) js++;
      const na = a.slice(is, ie);
      const nb = b.slice(js, je);
      if (na.length !== nb.length) return na.length - nb.length;
      if (na !== nb) return na < nb ? -1 : 1;
      i = ie;
      j = je;
      continue;
    }
    if (ca !== cb) return ca - cb;
    i++;
    j++;
  }
  if (i < a.length) return 1;
  if (j < b.length) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** 이름순 — `compareNameNum`(B.118 WJ-D5). */
const byName = <T extends { name: string }>(a: T, b: T): number => compareNameNum(a.name, b.name);

/** 한 계층의 블록 — 변수가 없으면 null. */
/** 종류 묶음으로 나눈 블록 몸통(`/* Color *\/` 묶음 · 묶음 안 이름순 · 묶음 사이 빈 줄). */
function groupBody(mine: readonly ExportToken[], opts: ExportOptions, names: CssNames): string[] {
  const body: string[] = [];
  for (const g of CSS_GROUP_ORDER) {
    // `?? 'Other'`는 타입 밖 값(검사를 거치지 않은 메시지 등)에 대한 런타임 안전망 — 타입 안에서는 위 Record가 빠짐없음을 보장한다.
    const inGroup = mine.filter((t) => (CSS_GROUP_OF[t.kind] ?? 'Other') === g).sort(byName);
    if (!inGroup.length) continue;
    if (body.length) body.push('');
    body.push(`  /* ${g} */`);
    for (const t of inGroup) body.push(...tokenCssLines(t, opts, names));
  }
  return body;
}

function tierBlock(tokens: readonly ExportToken[], tier: 'Global' | 'Semantic', opts: ExportOptions, names: CssNames): string[] | null {
  const mine = tokens.filter((t) => t.collection === tier);
  if (!mine.length) return null;
  return [...cssBlockHead(CSS_HEAD[tier]), ':root {', ...groupBody(mine, opts, names), '}'];
}

const TIER_UPPER = { Global: 'GLOBAL', Semantic: 'SEMANTIC' } as const;

/**
 * 모드에서 바뀐 토큰 — 기본 모드의 남는 변수(`base`, dedupe 뒤 · 이름순)마다 그 모드로 푼 토큰을 `id`로 짝짓고,
 * 출력 글(`sig` — CSS 줄 · W3C 잎)이 기본과 다를 때만. 짝이 없으면(③) 뺀다. 순서는 `base` 순서.
 * CSS 모드 블록(ia-v3 §4.4)과 W3C 모드 세트(ia-v4 §2.12 WJ-D3)가 함께 쓴다.
 */
function modeChanged(base: readonly ExportToken[], mode: ExportModeSet, tier: 'Global' | 'Semantic', sig: (t: ExportToken) => string): ExportToken[] {
  const byId = new Map(mode.tokens.filter((t) => t.id !== undefined).map((t) => [t.id as string, t]));
  const changed: ExportToken[] = [];
  for (const b of base) {
    if (b.collection !== tier || b.id === undefined) continue;
    const m = byId.get(b.id);
    if (!m) continue; // ③ — 이 모드에서는 끝까지 풀리지 않음: 여기서만 뺀다
    if (sig(m) !== sig(b)) changed.push(m);
  }
  return changed;
}
const cssAttr = (v: string): string => v.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/**
 * 한 계층의 모드 블록(ia-v3 §4.4 "모드 블록") — 기본 모드의 남는 변수(`base`, dedupe 뒤)마다
 * 그 모드의 줄이 기본 줄과 다를 때만. 넣을 것이 없으면 null.
 */
function modeBlock(base: readonly ExportToken[], mode: ExportModeSet, tier: 'Global' | 'Semantic', opts: ExportOptions, names: CssNames): string[] | null {
  const changed = modeChanged(base, mode, tier, (t) => tokenCssLines(t, opts, names).join('\n'));
  if (!changed.length) return null;
  const title = `${TIER_UPPER[tier]} — ${mode.titles[tier].replace(/\*\//g, '*\\/')} mode (only values that differ)`;
  return [...cssBlockHead(title), `[data-theme="${cssAttr(mode.key)}"] {`, ...groupBody(changed, opts, names), '}'];
}

function toCss(tokens: ExportToken[], opts: ExportOptions, textStyles: readonly ExportTextStyle[], modes: readonly ExportModeSet[]): string {
  const blocks: string[][] = [];
  const sorted = [...textStyles].sort(byName);
  const names = cssNamesOf(tokens, sorted); // CN-D4 — 파일 순서로 한 번
  for (const tier of ['Global', 'Semantic'] as const) {
    const b = tierBlock(tokens, tier, opts, names);
    if (!b) continue;
    blocks.push(b);
    for (const m of modes) {
      const mb = modeBlock(tokens, m, tier, opts, names); // 계층 블록 바로 뒤, 블록 키 순
      if (mb) blocks.push(mb);
    }
  }
  if (sorted.length) {
    blocks.push([...cssBlockHead(CSS_HEAD.textStyles), ':root {', ...textStylesToCss(sorted, opts, names, tokens), '}']);
  }
  if (!blocks.length) return ':root {\n}'; // 껍데기 — 저장 전에 exportHasTokens가 거른다
  return blocks.map((b) => b.join('\n')).join('\n\n');
}

/* ---------- W3C DTCG JSON 내보내기 ---------- */
const W3C_TYPE: Partial<Record<TokenKind, string>> = {
  color: 'color',
  fontSize: 'dimension',
  spacing: 'dimension',
  radius: 'dimension',
  size: 'dimension',
  strokeWidth: 'dimension',
  effectFloat: 'dimension',
  fontFamily: 'fontFamily',
  fontWeight: 'fontWeight',
  opacity: 'number',
  lineHeight: 'lineHeight', // 비표준(DTCG 미정의) — 단위 보존 위해 문자열 값
  letterSpacing: 'letterSpacing', // 비표준
};

/** `$root` 판정 집합(RA-D1) — 파일 전체 이름 가운데 다른 이름의 앞 경로인 이름(`/`로 이은 정규 경로). */
type W3CRooted = ReadonlySet<string>;
const segsOf = (name: string): string[] => name.split('/').filter(Boolean);
/** 파일 전체 이름 집합 → 다른 이름의 앞 경로인 이름들(DTCG 2025.10 `$root`). */
function rootedNames(names: Iterable<string>): Set<string> {
  const all = new Set<string>();
  const prefixes = new Set<string>();
  for (const n of names) {
    const segs = segsOf(n);
    all.add(segs.join('/'));
    for (let i = 1; i < segs.length; i++) prefixes.add(segs.slice(0, i).join('/'));
  }
  return new Set([...all].filter((n) => prefixes.has(n)));
}
/** 토큰 이름 → 나무 안 경로(그룹이기도 한 이름이면 끝에 `$root`). */
const w3cPath = (name: string, rooted: W3CRooted): string[] => {
  const segs = segsOf(name);
  return rooted.has(segs.join('/')) ? [...segs, '$root'] : segs;
};
/** 별칭 대상 이름 → W3C 참조 `{a.b.c}`(대상이 `$root`면 `{a.b.$root}`). */
const w3cRef = (name: string, rooted: W3CRooted): string => `{${w3cPath(name, rooted).join('.')}}`;

function w3cValue(token: ExportToken, opts: ExportOptions, rooted: W3CRooted): string | number {
  if (token.aliasOf) return w3cRef(token.aliasOf, rooted);
  switch (token.kind) {
    case 'color':
    case 'fontFamily':
      return String(token.value);
    case 'lineHeight':
    case 'letterSpacing':
      return token.description ?? `${num3(Number(token.value))}px`; // #16: 원본 단위 우선
    case 'opacity':
      return opacity01(token.value); // 0–1(RA-D11)
    case 'fontWeight':
      return num3(splitWeightStyle(token.value as string | number).weight);
    case 'fontSize':
    case 'spacing':
    case 'radius':
    case 'size':
    case 'strokeWidth':
    case 'effectFloat':
      return dimension(token, opts);
    default:
      return typeof token.value === 'number' ? num3(token.value) : token.value ?? ''; // RA-D11
  }
}

interface W3CLeaf {
  $type?: string;
  $value: string | number;
}
type W3CNode = { [key: string]: W3CNode | W3CLeaf };

/** 한 토큰의 W3C 잎(+ italic 짝 잎 — 비표준 fontStyle). */
function w3cLeaves(t: ExportToken, opts: ExportOptions, rooted: W3CRooted): { leaf: W3CLeaf; style?: W3CLeaf } {
  const leaf: W3CLeaf = { $value: w3cValue(t, opts, rooted) };
  const ty = W3C_TYPE[t.kind];
  if (ty) leaf.$type = ty;
  const italic = !t.aliasOf && t.kind === 'fontWeight' && splitWeightStyle(t.value as string | number).italic;
  return italic ? { leaf, style: { $type: 'fontStyle', $value: 'italic' } } : { leaf };
}

/**
 * 나무에 잎 하나를 넣는다. 이름이 그룹이기도 하면 `{이름}.$root`(RA-D1 — 잎 안에 자식을 넣지 않음).
 * `sibling`(italic 짝)은 `$root`가 아니라 부모 안 `{이름}-style` 형제 키.
 */
function w3cPut(root: W3CNode, name: string, rooted: W3CRooted, leaf: W3CLeaf, sibling?: W3CLeaf): void {
  const segs = segsOf(name);
  const path = w3cPath(name, rooted);
  let node = root;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    const cur = node[key];
    if (!cur) node[key] = {};
    else if ('$value' in cur) node[key] = { $root: cur as W3CLeaf }; // 판정 밖에서 겹쳐도 잎 안 자식은 만들지 않음
    node = node[key] as W3CNode;
  }
  node[path[path.length - 1]] = leaf;
  if (sibling) {
    let parent = root;
    for (let i = 0; i < segs.length - 1; i++) parent = parent[segs[i]] as W3CNode;
    parent[`${segs[segs.length - 1]}-style`] = sibling;
  }
}

/** 토큰들 → 이름 경로 나무(세트 하나의 몸통 — ia-v4 §2.12 WJ-D2). 넣는 순서 = 받은 순서. */
function w3cTree(tokens: readonly ExportToken[], opts: ExportOptions, rooted: W3CRooted): W3CNode {
  const root: W3CNode = {};
  for (const t of tokens) {
    const { leaf, style } = w3cLeaves(t, opts, rooted);
    w3cPut(root, t.name, rooted, leaf, style);
  }
  return root;
}

/**
 * W3C 파일 — 맨 위 = 세트(ia-v4 §2.12 WJ-D1): global · semantic · typography · 블록 키마다 global-{키} · semantic-{키},
 * 빈 세트는 뺀다. 마지막에 `$metadata.tokenSetOrder`(낸 세트 순서). 모두 비면 `{}`.
 */
function toW3C(tokens: readonly ExportToken[], opts: ExportOptions, textStyles: readonly ExportTextStyle[], modes: readonly ExportModeSet[]): string {
  const root: Record<string, unknown> = {};
  const order: string[] = [];
  const put = (name: string, node: W3CNode): void => {
    if (!Object.keys(node).length) return;
    root[name] = node;
    order.push(name);
  };
  // `$root` 판정은 파일 전체 이름 집합 하나로(RA-D1 — 세트 · 모드 세트 · 별칭 참조가 같은 경로).
  const rooted = rootedNames([
    ...tokens.map((t) => t.name),
    ...modes.flatMap((m) => m.tokens.map((t) => t.name)),
    ...textStyles.map((st) => `${TYPO_PREFIX}/${st.name}`),
  ]);
  const TIERS = [['Global', 'global'], ['Semantic', 'semantic']] as const;
  for (const [tier, set] of TIERS) put(set, w3cTree(tokens.filter((t) => t.collection === tier), opts, rooted));
  const typo: W3CNode = {};
  textStylesToW3C([...textStyles].sort(byName), opts, typo, tokens, rooted);
  put('typography', typo);
  const sig = (t: ExportToken): string => JSON.stringify(w3cLeaves(t, opts, rooted));
  for (const m of modes) {
    for (const [tier, set] of TIERS) put(`${set}-${m.key}`, w3cTree(modeChanged(tokens, m, tier, sig), opts, rooted));
  }
  if (order.length) root.$metadata = { tokenSetOrder: order };
  return JSON.stringify(root, null, 2);
}

/**
 * 이름 중복 제거 — Semantic은 Global의 1:1 미러(동일 이름)라 그대로 두면
 * 충돌/자기참조가 생긴다. 같은 이름이면 Global(리터럴) 우선, Semantic 미러는 버린다.
 * 이름이 고유한 시맨틱 역할(primary·surface·space/md 등)은 유지된다.
 */
function dedupeByName(tokens: ExportToken[]): ExportToken[] {
  const seen = new Map<string, ExportToken>();
  for (const t of tokens) {
    const prev = seen.get(t.name);
    if (!prev || (prev.collection === 'Semantic' && t.collection === 'Global')) seen.set(t.name, t);
  }
  return [...seen.values()];
}

/* ---------- 별칭 풀기 · 같은 이름 알림 (ia-v3 §4.4 · A.23) ---------- */

/** 내보내기 입력 — 로컬 변수 하나(내보내지 않는 것도 — 별칭 사슬을 따라가려고). 값은 그 변수 컬렉션의 기본 모드. */
export interface ExportVarInput {
  id: string;
  name: string;
  /** 13.4 계층 번호 — 1 Global · 2 Semantic만 내보낸다(0 · 3은 남지 않는 변수). */
  tier: number;
  type: ResolvedType;
  kind: TokenKind;
  description?: string;
  /** 기본 모드 값이 별칭이면 대상 변수 id. */
  alias?: string;
  /** 별칭이 아니면 값(색은 이미 `#rrggbb[aa]`). */
  value?: string | number | boolean;
  /** 속한 컬렉션 id(모드 블록용). */
  collectionId?: string;
  /** 기본이 아닌 모드 값(모드 id → 값). 모드 블록용. */
  modeValues?: Record<string, ExportModeValue>;
  /** 속한 컬렉션 이름(같은 이름 Global끼리 알림용). */
  collectionName?: string;
}

/** 원래 변수를 포함해 읽는 상한(연결 쪽 `bind.ts` `resolveValue`와 같다). */
const ALIAS_READ_LIMIT = 12;

/**
 * 변수 목록(13.5 순서 — 사용자 컬렉션 먼저 · 목록 순) → 내보낼 토큰(dedupe 전).
 * ⓪ 사슬이 실제 값에 닿지 않는 변수(없는 대상 · 순환 · 12번 초과)를 빼고 → 남는 변수를 정하고 →
 * ① 남는 변수를 만나면 그 이름을 가리키고 ② 아니면 값까지 따라가 값을 낸다.
 * 이름 · 계층 · 종류는 원래 변수, 설명은 ①이면 원래 · ②면 값을 준 변수.
 */
export function resolveExportTokens(vars: readonly ExportVarInput[]): ExportToken[] {
  return resolveWith(vars, (v) => v);
}

/** 한 변수의 한 모드 값(별칭 대상 id 또는 값). */
export interface ExportModeValue {
  alias?: string;
  value?: string | number | boolean;
}

/** 내보내기 입력 — 로컬 컬렉션 하나(13.5 순서 — 사용자 컬렉션 먼저 · 목록 순으로 넘긴다). */
export interface ExportCollectionInput {
  id: string;
  tier: number;
  defaultModeId: string;
  modes: readonly { modeId: string; name: string }[];
}

/** 모드 블록 하나의 재료 — 블록 키 · 계층별 머리 이름 · 그 모드로 푼 토큰(dedupe 전, `id` 있음). */
export interface ExportModeSet {
  key: string;
  titles: { Global: string; Semantic: string };
  tokens: ExportToken[];
}

/** 모드 키 — 앞뒤 공백을 떼고 소문자, 공백 묶음은 `-`(ia-v3 §4.4 "선택자"). 한글 등은 그대로. */
export function exportModeKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-');
}

/**
 * 기본이 아닌 모드마다 푼 토큰(ia-v3 §4.4 "모드 블록"). 블록 키 = 로컬 컬렉션 전부의 기본이 아닌 모드 키
 * (자기 기본 모드와 같은 키 · 빈 키는 뺌, 한 컬렉션 안 같은 키는 목록 순 첫 것). 각 변수는 자기 컬렉션에
 * 그 키 모드가 있으면 그 값, 없으면 기본 모드 값. ⓪ · 남는 변수는 기본 모드 기준 그대로. 키 순(코드 단위).
 */
export function resolveExportModes(vars: readonly ExportVarInput[], cols: readonly ExportCollectionInput[]): ExportModeSet[] {
  const modeOfKey = new Map<string, Map<string, string>>(); // 컬렉션 id → 키 → 모드 id
  const keys: string[] = [];
  const titles = new Map<string, { Global?: string; Semantic?: string; any?: string }>();
  for (const c of cols) {
    const def = c.modes.find((m) => m.modeId === c.defaultModeId);
    const defKey = def ? exportModeKey(def.name) : '';
    const mine = new Map<string, string>();
    for (const m of c.modes) {
      if (m.modeId === c.defaultModeId) continue;
      const k = exportModeKey(m.name);
      if (!k || k === defKey || mine.has(k)) continue;
      mine.set(k, m.modeId);
      if (!keys.includes(k)) keys.push(k);
      const ti = titles.get(k) ?? {};
      if (ti.any === undefined) ti.any = m.name;
      if (c.tier === 1 && ti.Global === undefined) ti.Global = m.name;
      if (c.tier === 2 && ti.Semantic === undefined) ti.Semantic = m.name;
      titles.set(k, ti);
    }
    modeOfKey.set(c.id, mine);
  }
  keys.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return keys.map((k) => {
    const ti = titles.get(k) ?? {};
    const tokens = resolveWith(vars, (v) => {
      const mid = v.collectionId !== undefined ? modeOfKey.get(v.collectionId)?.get(k) : undefined;
      const mv = mid !== undefined ? v.modeValues?.[mid] : undefined;
      return mv ? { ...v, alias: mv.alias, value: mv.value } : v;
    });
    return { key: k, titles: { Global: ti.Global ?? ti.any ?? k, Semantic: ti.Semantic ?? ti.any ?? k }, tokens };
  });
}

/**
 * 공통 풀기 — ⓪(기본 모드 사슬) · 남는 변수는 늘 기본 모드로 정하고, ① · ②는 `read`가 돌려준 값으로 따라간다.
 * `read`로 따라가다 끝까지 풀리지 않으면(③) 그 변수는 이 결과에서만 뺀다.
 */
function resolveWith(vars: readonly ExportVarInput[], read: (v: ExportVarInput) => ExportVarInput): ExportToken[] {
  const byId = new Map(vars.map((v) => [v.id, v]));
  const ok = passing(vars, byId);
  const winner = winnersOf(ok);
  const survivors = new Set([...winner.values()].map((v) => v.id));
  /** ①–② 규칙으로 하나를 푼다. `prime`이면 ②′(같은 이름 Global에 진 대상 — ia-v3 §4.4)도 본다. */
  const resolveOne = (v: ExportVarInput, prime: boolean): ExportToken => {
    const tok: ExportToken = { id: v.id, name: v.name, collection: v.tier === 1 ? 'Global' : 'Semantic', type: v.type, kind: v.kind };
    let cur = read(v);
    while (cur.alias !== undefined) {
      const next = byId.get(cur.alias) as ExportVarInput; // 닿는 것을 확인함
      let point = survivors.has(next.id); // ①
      if (!point && prime && next.tier === 1) {
        const s = winner.get(next.name);
        // ②′ — 진 Global T와 남은 Global S를 ②′ 없이 풀어 견준다. S가 이 모드에서 ③이면 다름.
        if (s && s.id !== next.id && s.tier === 1 && reaches(s, read, byId)) point = sameOutput(resolveOne(next, false), resolveOne(s, false));
      }
      if (point) {
        tok.aliasOf = next.name;
        if (v.description) tok.description = v.description;
        return tok;
      }
      cur = read(next);
    }
    tok.value = cur.value as string | number; // ② (참거짓도 그대로)
    if (cur.description) tok.description = cur.description;
    return tok;
  };
  const out: ExportToken[] = [];
  const primed = new Map<ExportToken, ExportVarInput>(); // ②′로 별칭이 된 토큰 → 원래 변수
  for (const v of ok) {
    if (!reaches(v, read, byId)) continue; // ③ (이 모드에서만)
    const tok = resolveOne(v, true);
    const plain = resolveOne(v, false);
    if (tok.aliasOf !== undefined && plain.aliasOf !== tok.aliasOf) primed.set(tok, v);
    out.push(tok);
  }
  // ②′ 별칭이 고리를 만들면(엇갈린 두 쌍 — CSS에서 둘 다 무효) 고리 안의 ②′ 줄은 ② 결과로 되돌린다.
  const outOf = new Map<string, ExportToken>();
  for (const tk of out) {
    const w = winner.get(tk.name);
    if (w && w.id === tk.id) outOf.set(tk.name, tk);
  }
  for (const start of out) {
    const path: ExportToken[] = [];
    let cur: ExportToken | undefined = start;
    while (cur && cur.aliasOf !== undefined && !path.includes(cur)) {
      path.push(cur);
      cur = outOf.get(cur.aliasOf);
    }
    if (!cur || !path.includes(cur)) continue;
    for (const tk of path.slice(path.indexOf(cur))) {
      const v = primed.get(tk);
      if (!v) continue;
      const plain = resolveOne(v, false);
      delete tk.aliasOf;
      delete tk.description;
      Object.assign(tk, plain);
      primed.delete(tk);
    }
  }
  return out;
}

/** 거울 ⓑ와 같은 견줌 — 둘 다 별칭이면 대상, 둘 다 값이면 값 · 설명 · 종류, 한쪽만 별칭이면 다름. */
function sameOutput(a: ExportToken, b: ExportToken): boolean {
  if (a.aliasOf !== undefined || b.aliasOf !== undefined) return a.aliasOf !== undefined && a.aliasOf === b.aliasOf;
  return a.value === b.value && a.description === b.description && a.kind === b.kind;
}

/** 사슬이 실제 값에 닿는가(없는 대상 · 순환 · 12번 초과면 아니다). */
function reaches(start: ExportVarInput, rd: (v: ExportVarInput) => ExportVarInput, byId: ReadonlyMap<string, ExportVarInput>): boolean {
  const seen = new Set([start.id]);
  let cur = rd(start);
  for (let reads = 1; cur.alias !== undefined; reads++) {
    if (reads >= ALIAS_READ_LIMIT) return false;
    const next = byId.get(cur.alias);
    if (!next || seen.has(next.id)) return false;
    seen.add(next.id);
    cur = rd(next);
  }
  return true;
}

/** ⓪ — 계층 1 · 2이고 기본 모드 사슬이 값에 닿는 변수(입력 순서 그대로). */
function passing(vars: readonly ExportVarInput[], byId: ReadonlyMap<string, ExportVarInput>): ExportVarInput[] {
  return vars.filter((v) => (v.tier === 1 || v.tier === 2) && reaches(v, (x) => x, byId));
}

/** 남는 변수 — dedupeByName과 같은 규칙(같은 이름이면 Global, 같은 계층이면 앞의 것). 이름 → 승자. */
function winnersOf(ok: readonly ExportVarInput[]): Map<string, ExportVarInput> {
  const winner = new Map<string, ExportVarInput>();
  for (const v of ok) {
    const prev = winner.get(v.name);
    if (!prev || (prev.tier === 2 && v.tier === 1)) winner.set(v.name, v);
  }
  return winner;
}

const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * 같은 이름 Global끼리(ia-v3 §4.4 "같은 이름 Global끼리") — ⓪을 통과한 Global 가운데 같은 이름이 둘 이상인 이름
 * (값이 같아도 셈 · 이름순). `from` = 겹친 이름마다 남은 변수의 컬렉션 이름이 모두 있고 모두 같을 때 그 이름.
 */
export function exportGlobalDupes(vars: readonly ExportVarInput[]): { names: string[]; from?: string } {
  const byId = new Map(vars.map((v) => [v.id, v]));
  const first = new Map<string, ExportVarInput>();
  const dup = new Set<string>();
  for (const v of passing(vars, byId)) {
    if (v.tier !== 1) continue;
    const prev = first.get(v.name);
    if (!prev) first.set(v.name, v);
    else if (prev.id !== v.id) dup.add(v.name);
  }
  const names = [...dup].sort(byCode);
  const cols = new Set(names.map((n) => first.get(n)?.collectionName));
  const only = cols.size === 1 ? [...cols][0] : undefined;
  return only ? { names, from: only } : { names };
}

/**
 * Global과 이름이 같은데 거울이 아닌 Semantic이 있는 이름(중복 없음 · 코드 단위 이름순).
 * 거울: ⓐ 자기 이름을 가리키는 별칭 ⓑ 둘 다 별칭이면 같은 대상, 둘 다 값이면 값 · 설명 · 종류가 같음.
 * 견줄 Global은 남는 것(앞의 것). 같은 계층 안 겹침은 세지 않는다.
 */
export function exportClashes(tokens: readonly ExportToken[], modes: readonly ExportModeSet[] = []): string[] {
  // 모드마다도 거울을 본다 — 하나라도 거울이 아니면 겹침(ia-v3 §4.4 "같은 이름 Global · Semantic" › 모드)
  if (modes.length) return [...new Set([tokens, ...modes.map((m) => m.tokens)].flatMap((l) => exportClashes(l)))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const globalOf = new Map<string, ExportToken>();
  for (const tk of tokens) if (tk.collection === 'Global' && !globalOf.has(tk.name)) globalOf.set(tk.name, tk);
  const out = new Set<string>();
  for (const s of tokens) {
    if (s.collection !== 'Semantic') continue;
    const g = globalOf.get(s.name);
    if (!g) continue;
    const mirror =
      s.aliasOf === s.name ||
      (s.aliasOf !== undefined && g.aliasOf !== undefined
        ? s.aliasOf === g.aliasOf
        : s.aliasOf === undefined && g.aliasOf === undefined && s.value === g.value && s.description === g.description && s.kind === g.kind);
    if (!mirror) out.add(s.name);
  }
  return [...out].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * B.131 TV-D2 — 텍스트 스타일 칸에 연결된 변수 id → 가리킬 남는 변수 이름. 변수 별칭의 ① 걸음(②′ 없음):
 * 남는 변수(⓪ 통과 · dedupe 승자)면 그 이름, 아니면 기본 모드 별칭을 따라간다. 값 · 없는 변수 · 고리 ·
 * `ALIAS_READ_LIMIT`이면 이름 없음(값으로 냄). 종류 · 풀린 값 견주기(TV-P2)는 출력 때 한다.
 */
export function resolveTextStyleRefs(styles: readonly ExportTextStyle[], vars: readonly ExportVarInput[]): ExportTextStyle[] {
  const byId = new Map(vars.map((v) => [v.id, v]));
  const survivors = new Set([...winnersOf(passing(vars, byId)).values()].map((v) => v.id));
  const walk = (id: string): string | undefined => {
    const seen = new Set<string>();
    let cur = byId.get(id);
    for (let reads = 1; cur; reads++) {
      if (reads > ALIAS_READ_LIMIT || seen.has(cur.id)) return undefined;
      seen.add(cur.id);
      if (survivors.has(cur.id)) return cur.name;
      if (cur.alias === undefined) return undefined;
      cur = byId.get(cur.alias);
    }
    return undefined;
  };
  return styles.map((st) => {
    if (!st.refs) return st;
    const refNames: TextStyleRefs = {};
    for (const f of TS_FIELDS) {
      const id = st.refs[f];
      const name = id === undefined ? undefined : walk(id);
      if (name !== undefined) refNames[f] = name;
    }
    return Object.keys(refNames).length ? { ...st, refNames } : st;
  });
}

/**
 * B.131 TV-P2 — 칸을 참조로 낼 이름(없으면 값). 대상 토큰의 종류가 칸과 같고, 파일 안 `aliasOf`를 값 토큰까지
 * 따라간 출력(`lit`)이 스타일 칸 출력(`own`)과 같을 때만.
 */
function styleRef(st: ExportTextStyle, f: TextStyleField, own: string | number, byTok: ReadonlyMap<string, ExportToken>, lit: (t: ExportToken) => string | number): string | undefined {
  const name = st.refNames?.[f];
  if (name === undefined) return undefined;
  const t = byTok.get(name);
  if (!t || t.kind !== f) return undefined;
  let cur: ExportToken | undefined = t;
  const seen = new Set<ExportToken>();
  while (cur && cur.aliasOf !== undefined && !seen.has(cur)) {
    seen.add(cur);
    cur = byTok.get(cur.aliasOf);
  }
  if (!cur || cur.aliasOf !== undefined) return undefined;
  return lit(cur) === own ? name : undefined;
}

/* ---------- 텍스트 스타일(typography) ---------- */
const TYPO_PREFIX = 'typography';
// 숫자는 모두 셋째 자리(RA-D11 — 전에는 % · 행간 · 자간 둘째 자리, 글자 크기 px 반올림 없음). rem은 넷째 자리.
const pct = (n: number): string => `${num3(n)}%`;
const lineHeightStr = (lh: ExportTextStyle['lineHeight']): string =>
  lh.unit === 'auto' ? 'normal' : lh.unit === 'percent' ? pct(lh.value) : `${num3(lh.value)}px`;
const letterSpacingStr = (ls: ExportTextStyle['letterSpacing']): string =>
  ls.unit === 'percent' ? pct(ls.value) : `${num3(ls.value)}px`;
const fontSizeStr = (px: number, opts: ExportOptions): string =>
  opts.fontSizeUnit === 'rem' ? `${Number((px / opts.base).toFixed(4))}rem` : `${num3(px)}px`;

/** 한 스타일 다섯 칸의 지금 출력(값) — 형식마다 같은 값 글. 굵기만 W3C는 수. */
function styleOwn(st: ExportTextStyle, opts: ExportOptions): Record<TextStyleField, string> & { weightNum: number; italic: boolean } {
  const { weight, italic } = splitWeightStyle(st.fontStyle);
  return {
    fontFamily: st.fontFamily,
    fontSize: fontSizeStr(st.fontSize, opts),
    fontWeight: String(num3(weight)),
    lineHeight: lineHeightStr(st.lineHeight),
    letterSpacing: letterSpacingStr(st.letterSpacing),
    weightNum: num3(weight),
    italic,
  };
}

function textStylesToCss(styles: readonly ExportTextStyle[], opts: ExportOptions, names: CssNames, tokens: readonly ExportToken[]): string[] {
  const lines: string[] = [];
  const byTok = new Map(tokens.map((t) => [t.name, t]));
  for (const [i, st] of styles.entries()) {
    const base = names.styles[i] ?? cssVar(`${TYPO_PREFIX}/${st.name}`);
    const own = styleOwn(st, opts);
    const v = (f: TextStyleField): string => {
      const ref = styleRef(st, f, own[f], byTok, (t) => cssLiteral(t, opts));
      return ref === undefined ? own[f] : `var(${varCss(names, ref)})`;
    };
    lines.push(`  ${base}-font-family: ${v('fontFamily')};`);
    lines.push(`  ${base}-font-size: ${v('fontSize')};`);
    lines.push(`  ${base}-font-weight: ${v('fontWeight')};`);
    if (own.italic) lines.push(`  ${base}-font-style: italic;`);
    lines.push(`  ${base}-line-height: ${v('lineHeight')};`);
    lines.push(`  ${base}-letter-spacing: ${v('letterSpacing')};`);
  }
  return lines;
}

function textStylesToW3C(styles: readonly ExportTextStyle[], opts: ExportOptions, root: W3CNode, tokens: readonly ExportToken[], rooted: W3CRooted): void {
  const byTok = new Map(tokens.map((t) => [t.name, t]));
  for (const st of styles) {
    const own = styleOwn(st, opts);
    const v = (f: TextStyleField): string | number => {
      const mine = f === 'fontWeight' ? own.weightNum : own[f];
      const ref = styleRef(st, f, mine, byTok, (t) => w3cValue(t, opts, rooted));
      return ref === undefined ? mine : w3cRef(ref, rooted); // B.131 TV-D1 · RA-D1 `$root`
    };
    const value: Record<string, string | number> = {
      fontFamily: v('fontFamily'),
      fontSize: v('fontSize'),
      fontWeight: v('fontWeight'),
      lineHeight: v('lineHeight'), // DTCG는 number(배율)를 권하지만 원본 %를 그대로 보존(2026-10-28 결정)
      letterSpacing: v('letterSpacing'),
    };
    if (own.italic) value.fontStyle = 'italic'; // TV-P1 — 늘 값
    w3cPut(root, `${TYPO_PREFIX}/${st.name}`, rooted, { $type: 'typography', $value: value as unknown as string });
  }
}

/** 형식에 따라 토큰(+텍스트 스타일)을 코드 문자열로 내보낸다. */
export function exportTokens(
  tokens: ExportToken[],
  opts: ExportOptions,
  textStyles: readonly ExportTextStyle[] = [],
  modes: readonly ExportModeSet[] = [],
): string {
  const list = dedupeByName(tokens);
  if (opts.format === 'css') return toCss(list, opts, textStyles, modes);
  return toW3C(list, opts, textStyles, modes); // 세트 · 모드 세트(ia-v4 §2.12 — B.118)
}

/**
 * 내보낸 문자열에 토큰이 하나라도 담겼는가. 대상 변수가 없으면 형식별 껍데기
 * (`{}` · `:root {\n}`)만 나오는데, 그걸 파일로 저장하면 "내보냈다"는 신호만 남고
 * 내용은 비어 있다. 저장 전에 이걸로 거른다.
 */
export function exportHasTokens(content: string, format: ExportFormat): boolean {
  if (format === 'css') return /--[^\s:;{}()]+\s*:/.test(content); // CN-D6 — 한글 이름 줄도
  try {
    const root: unknown = JSON.parse(content);
    return !!root && typeof root === 'object' && Object.keys(root as object).length > 0;
  } catch {
    return false;
  }
}
