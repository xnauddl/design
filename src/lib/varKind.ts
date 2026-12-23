/* ============================================================
   varKind.ts — 변수 종류 · 용도 판정 (IA v4 §4.6 · §4.7 · §4.8 · §4.9, 순수 — figma 의존 없음)
   ============================================================ */

/** 변수 탭 그룹 순서 · 클릭 연결 속성 목록의 종류. */
export type VarKind = 'gap' | 'radius' | 'size' | 'stroke' | 'opacity' | 'color' | 'text' | 'other';
/** 그룹 순서(§4.6 — B.148 VK-D1): 색 → 간격 → 반경 → 크기 → 선 두께 → 투명도 → 글자 → 기타. */
export const VAR_KIND_ORDER: readonly VarKind[] = ['color', 'gap', 'radius', 'size', 'stroke', 'opacity', 'text', 'other'];

export interface KindInput {
  name: string;
  type: string; // COLOR · FLOAT · STRING · BOOLEAN
  scopes?: readonly string[];
  /** S-3b — 플러그인이 숨긴 Global의 원래 용도(있으면 이것으로 판정 — ia-v4 §2.9b). */
  origScopes?: readonly string[];
}

const FIRST_FLOAT: Record<string, VarKind> = {
  spacing: 'gap', radius: 'radius', size: 'size', 'stroke-width': 'stroke', opacity: 'opacity',
  'font-size': 'text', 'line-height': 'text', 'letter-spacing': 'text', 'font-weight': 'text', // 굵기(B.100 TY-D6)
};
const DIRS = ['top', 'right', 'bottom', 'left'];
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
function lastFloatKind(seg: string): VarKind | null {
  if (['gap', 'row-gap', 'column-gap', 'spacing', 'padding', 'padding-x', 'padding-y'].includes(seg)) return 'gap';
  if (DIRS.some((d) => seg === `padding-${d}`)) return 'gap';
  if (seg === 'radius' || CORNERS.some((c) => seg === `radius-${c}`)) return 'radius';
  if (['size', 'width', 'height'].includes(seg)) return 'size';
  if (seg === 'stroke-width' || DIRS.some((d) => seg === `stroke-width-${d}`)) return 'stroke';
  if (seg === 'opacity') return 'opacity';
  if (['font-size', 'line-height', 'letter-spacing', 'font-weight'].includes(seg)) return 'text';
  return null;
}
/** 판정 3의 말 모두(4b 꼬리 판정의 말 목록 — 각 말은 `lastFloatKind`에서 제 종류). */
const TAIL_WORDS = [
  'gap', 'row-gap', 'column-gap', 'spacing', 'padding', 'padding-x', 'padding-y', ...DIRS.map((d) => `padding-${d}`),
  'radius', ...CORNERS.map((c) => `radius-${c}`),
  'size', 'width', 'height',
  'stroke-width', ...DIRS.map((d) => `stroke-width-${d}`),
  'opacity', 'font-size', 'line-height', 'letter-spacing', 'font-weight',
];
const SCOPE_KIND: Record<string, VarKind> = {
  GAP: 'gap', CORNER_RADIUS: 'radius', WIDTH_HEIGHT: 'size', STROKE_FLOAT: 'stroke', OPACITY: 'opacity',
  FONT_SIZE: 'text', LINE_HEIGHT: 'text', LETTER_SPACING: 'text', FONT_FAMILY: 'text', FONT_WEIGHT: 'text',
};

/** 종류 판정(§4.6, 위에서부터 처음 맞는 것). */
export function varKind(v: KindInput): VarKind {
  if (v.type === 'COLOR') return 'color';
  if (v.type === 'BOOLEAN') return 'other';
  const segs = v.name.split('/').map((s) => s.trim().toLowerCase());
  const first = segs[0] ?? '';
  const last = segs[segs.length - 1] ?? '';
  if (v.type === 'FLOAT' && FIRST_FLOAT[first]) return FIRST_FLOAT[first];
  if (v.type === 'STRING' && first === 'font-family') return 'text';
  if (v.type === 'FLOAT') { const k = lastFloatKind(last); if (k) return k; }
  if (v.type === 'STRING' && last === 'font-family') return 'text';
  if (v.type === 'FLOAT' || v.type === 'STRING') {
    const kinds = new Set((v.origScopes ?? v.scopes ?? []).map((s) => SCOPE_KIND[s]).filter(Boolean));
    if (kinds.size === 1) return [...kinds][0] as VarKind;
  }
  // 4b(B.99 C1 TK-D1 · TK-D2) — 용도로 못 정하면 끝 마디의 말 + `-꼬리`(가장 긴 말 — VF-D22 nameWord).
  if (v.type === 'FLOAT') { const w = nameWord(last, TAIL_WORDS); if (w) return lastFloatKind(w) as VarKind; }
  if (v.type === 'STRING' && nameWord(last, ['font-family'])) return 'text';
  return 'other';
}

const TEXT_SCOPE: Record<string, string> = {
  'font-size': 'FONT_SIZE', 'line-height': 'LINE_HEIGHT', 'letter-spacing': 'LETTER_SPACING', 'font-family': 'FONT_FAMILY', 'font-weight': 'FONT_WEIGHT',
};
/** 글자 속성의 말(§4.7 "글자" · §4.9) — 끝 마디 · 첫 마디 같은 말, 없으면 끝 마디 말 + `-꼬리`(B.99 TK-D4 · 가장 긴 말). */
const TEXT_WORDS = Object.keys(TEXT_SCOPE);
function textWordOf(segs: readonly string[], tail: boolean): string | null {
  for (const s of [segs[segs.length - 1], segs[0]]) if (s && TEXT_SCOPE[s]) return s;
  return tail ? nameWord(segs[segs.length - 1] ?? '', TEXT_WORDS) : null;
}
/** 글자 속성 — 이름 끝 마디 · 첫 마디 같은 말 → 용도(종류 판정 4) → 끝 마디 꼬리(B.99 TK-D4 — 꼬리는 용도 다음, §4.7 "글자"). */
export function textFieldOf(name: string, scopes: readonly string[]): string | null {
  const segs = name.split('/').map((s) => s.trim().toLowerCase());
  const byName: Record<string, string> = { 'font-size': 'fontSize', 'line-height': 'lineHeight', 'letter-spacing': 'letterSpacing', 'font-family': 'fontFamily', 'font-weight': 'fontWeight' };
  const exact = textWordOf(segs, false);
  if (exact) return byName[exact];
  const byScope: Record<string, string> = { FONT_SIZE: 'fontSize', LINE_HEIGHT: 'lineHeight', LETTER_SPACING: 'letterSpacing', FONT_FAMILY: 'fontFamily', FONT_WEIGHT: 'fontWeight' };
  for (const s of scopes) if (byScope[s]) return byScope[s];
  const tail = textWordOf(segs, true);
  return tail ? byName[tail] : null;
}

/** 글자 속성 이름 → 용도(§4.9). 끝 마디 같은 말 → 첫 마디 같은 말 → 끝 마디 꼬리(용도는 보지 않음). */
function textScope(name: string): string | null {
  const w = textWordOf(name.split('/').map((s) => s.trim().toLowerCase()), true);
  return w ? TEXT_SCOPE[w] : null;
}
/**
 * 새 변수의 용도(§4.9) — 최종 이름의 종류(판정 1~3 · 4b, 용도 판정 4는 쓰지 않는다)로.
 * undefined = 용도를 설정하지 않음(피그마 기본값 ALL_SCOPES — 기타 · 참거짓 · 글자 속성을 못 정함).
 */
export function scopesForNew(name: string, type: string): string[] | undefined {
  const k = varKind({ name, type });
  switch (k) {
    case 'gap': return ['GAP'];
    case 'radius': return ['CORNER_RADIUS'];
    case 'size': return ['WIDTH_HEIGHT'];
    case 'stroke': return ['STROKE_FLOAT'];
    case 'opacity': return ['OPACITY'];
    case 'color': return ['ALL_FILLS', 'STROKE_COLOR', 'EFFECT_COLOR'];
    case 'text': { const s = textScope(name); return s ? [s] : undefined; }
    default: return undefined;
  }
}

const FILL_SUB = ['FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL'];
function expand(scopes: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const s of scopes) {
    if (s === 'ALL_FILLS') FILL_SUB.forEach((x) => out.add(x));
    else out.add(s);
  }
  return out;
}
/**
 * 별칭 고르개 용도 거르기(§4.8). 피그마 뜻: ALL_SCOPES = 모든 곳, [] = 어느 고르개에도 안 나옴.
 * 1 자기 용도가 ALL_SCOPES를 포함하거나 비었으면 모두 맞음 · 2 후보가 ALL_SCOPES면 맞음 · 3 후보가 비었으면 안 맞음 · 4 펼쳐서 겹치면 맞음.
 */
export function scopeFits(selfScopes: readonly string[], candScopes: readonly string[]): boolean {
  if (!selfScopes.length || selfScopes.includes('ALL_SCOPES')) return true;
  if (candScopes.includes('ALL_SCOPES')) return true;
  if (!candScopes.length) return false;
  const a = expand(selfScopes);
  for (const s of expand(candScopes)) if (a.has(s)) return true;
  return false;
}

/** 다른 곳에 연결(§4.7) — target 값. */
export type ApplyTarget =
  | 'fill' | 'stroke' | 'text' | 'shadow'
  | 'gap' | 'padding' | 'padding-top' | 'padding-right' | 'padding-bottom' | 'padding-left'
  | 'radius' | 'radius-tl' | 'radius-tr' | 'radius-bl' | 'radius-br';
/** 종류별 "다른 곳에 연결" 항목(§4.7). 그 밖의 종류는 없음. */
export const APPLY_TARGETS: Partial<Record<VarKind, readonly ApplyTarget[]>> = {
  color: ['fill', 'stroke', 'text', 'shadow'],
  gap: ['gap', 'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right'],
  radius: ['radius', 'radius-tl', 'radius-tr', 'radius-bl', 'radius-br'],
};
/** target이 쓰는 용도(그중 하나만 있으면 된다). */
const TARGET_SCOPES: Record<ApplyTarget, readonly string[]> = {
  fill: ['FRAME_FILL', 'SHAPE_FILL'], text: ['TEXT_FILL'], stroke: ['STROKE_COLOR'], shadow: ['EFFECT_COLOR'],
  gap: ['GAP'], padding: ['GAP'], 'padding-top': ['GAP'], 'padding-right': ['GAP'], 'padding-bottom': ['GAP'], 'padding-left': ['GAP'],
  radius: ['CORNER_RADIUS'], 'radius-tl': ['CORNER_RADIUS'], 'radius-tr': ['CORNER_RADIUS'], 'radius-bl': ['CORNER_RADIUS'], 'radius-br': ['CORNER_RADIUS'],
};
/** 변수 용도가 그 target을 허용하나(§4.7 — ALL_SCOPES = 모두, [] = 없음). */
export function targetAllowed(scopes: readonly string[], target: ApplyTarget): boolean {
  if (scopes.includes('ALL_SCOPES')) return true;
  const ex = expand(scopes);
  return TARGET_SCOPES[target].some((s) => ex.has(s));
}

/**
 * 이름 끝 마디의 말(ia-v4 §4.6 "변수 탭 — V-F2" VF-D22) — 끝 마디가 그 말과 같거나 그 말 + `-` + 꼬리면 맞음.
 * 여러 말이 맞으면 가장 긴 말(`padding-bottom-xl` → `padding-bottom`, `padding-xl` → `padding` — `padding-x`는 뒤가 `-`가 아니라 아님).
 */
export function nameWord(last: string, words: readonly string[]): string | null {
  let best: string | null = null;
  for (const w of words) if ((last === w || last.startsWith(`${w}-`)) && (!best || w.length > best.length)) best = w;
  return best;
}
const DIR_RE = /(?:^|-)(top|right|bottom|left)(?:-|$)/;
/** 선 두께 방향(VF-D22) — 끝 마디가 `{방향}`이거나 `…-{방향}`, 그 뒤에 `-꼬리`가 붙어도(`top` · `top-sm` · `stroke-width-top-sm`). */
export function strokeDirOf(last: string): 'top' | 'right' | 'bottom' | 'left' | null {
  const m = DIR_RE.exec(last);
  return m ? (m[1] as 'top' | 'right' | 'bottom' | 'left') : null;
}

/** 직접 만든 변수 표시(§4.9). */
export const MANUAL_KEY = 'dsl.manual';
/** JSON 가져오기가 새로 만든 플러그인 Semantic 변수(docs/json-import.md §5 ② — B.128 JI-D10). 무료 자동 연결 · 만들기 재사용 후보에서 뺀다. */
export const IMPORTED_KEY = 'dsl.imported';

/** 복제 이름(§4.9) — `{이름}-copy`, 있으면 `-copy-2` · `-copy-3`(대소문자까지 같을 때 겹침). */
export function duplicateName(name: string, taken: ReadonlySet<string>): string {
  const base = `${name}-copy`;
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}
