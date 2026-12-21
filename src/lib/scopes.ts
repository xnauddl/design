/* ============================================================
   scopes.ts — 바인딩 필드 ↔ 변수 용도(scope)·타입 규칙 (순수, figma 의존 없음)
   자동 바인딩(bind.ts)이 쓰는 용도 규칙을 한 곳에 둔다.
   여백(GAP) 변수가 행간에, 채움 색이 선 색에 붙는 오매칭을 막는 기준이다.
   ============================================================ */

import { scopesForType, type ScopeName, type ResolvedType } from './tokens';

/**
 * 바인딩 대상 필드 → 요구 변수 스코프. 변수 `scopes`가 이 스코프(또는 `ALL_SCOPES`)를
 * 포함할 때만 매칭한다. 여백(GAP)이 line-height/letter-spacing(LINE_HEIGHT/LETTER_SPACING)
 * 변수에 값만 비슷하다고 잘못 연결되는 오매칭을 막는다. (Figma의 GAP 스코프는 gap+padding 공용.)
 */
export const FIELD_SCOPE: Record<string, VariableScope> = {
  width: 'WIDTH_HEIGHT',
  height: 'WIDTH_HEIGHT',
  itemSpacing: 'GAP',
  counterAxisSpacing: 'GAP',
  gridRowGap: 'GAP',
  gridColumnGap: 'GAP',
  paddingLeft: 'GAP',
  paddingRight: 'GAP',
  paddingTop: 'GAP',
  paddingBottom: 'GAP',
  topLeftRadius: 'CORNER_RADIUS',
  topRightRadius: 'CORNER_RADIUS',
  bottomLeftRadius: 'CORNER_RADIUS',
  bottomRightRadius: 'CORNER_RADIUS',
  strokeWeight: 'STROKE_FLOAT',
  strokeTopWeight: 'STROKE_FLOAT',
  strokeRightWeight: 'STROKE_FLOAT',
  strokeBottomWeight: 'STROKE_FLOAT',
  strokeLeftWeight: 'STROKE_FLOAT',
  fontSize: 'FONT_SIZE',
  lineHeight: 'LINE_HEIGHT',
  letterSpacing: 'LETTER_SPACING',
  opacity: 'OPACITY',
};

/** 색상 필드별 허용 스코프 — 변수 scopes가 이 중 하나(또는 ALL_SCOPES)를 포함해야 매칭. */
export const FILL_SCOPES: readonly VariableScope[] = ['ALL_FILLS', 'FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL'];
export const STROKE_SCOPES: readonly VariableScope[] = ['STROKE_COLOR'];

const FRAME_LIKE = new Set(['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'SECTION']);
const TEXT_FILLS: readonly VariableScope[] = ['ALL_FILLS', 'TEXT_FILL'];
const FRAME_FILLS: readonly VariableScope[] = ['ALL_FILLS', 'FRAME_FILL'];
const SHAPE_FILLS: readonly VariableScope[] = ['ALL_FILLS', 'SHAPE_FILL'];

/**
 * 칠하기 용도는 레이어 종류를 따른다(§2.11, QA #4 불합격 1) — 글자 TEXT_FILL · 프레임류 FRAME_FILL ·
 * 그 밖 SHAPE_FILL(ALL_FILLS는 전부). ALL_SCOPES는 부르는 쪽(colorScopeOk)이 통과시킨다.
 * 예전 FILL_SCOPES는 종류와 무관하게 넷 중 하나면 통과해 흰 글자가 배경 역할에 붙었다.
 */
export function fillScopesFor(nodeType: string): readonly VariableScope[] {
  if (nodeType === 'TEXT') return TEXT_FILLS;
  if (FRAME_LIKE.has(nodeType)) return FRAME_FILLS;
  return SHAPE_FILLS;
}
export const EFFECT_SCOPES: readonly VariableScope[] = ['EFFECT_COLOR'];

/** 필드가 받아들이는 스코프 목록. 규칙이 없는 필드(visible·characters 등)는 null. */
export function fieldScopes(field: string): readonly VariableScope[] | null {
  if (field === 'fills') return FILL_SCOPES;
  if (field === 'strokes') return STROKE_SCOPES;
  if (field === 'effects') return EFFECT_SCOPES;
  if (field === 'fontFamily') return ['FONT_FAMILY'];
  const s = FIELD_SCOPE[field];
  return s ? [s] : null;
}


/** 변수 scopes가 이 필드에 쓰일 수 있는가. 규칙이 없는 필드는 스코프를 따지지 않는다. */
export function scopeFitsField(field: string, scopes: readonly VariableScope[]): boolean {
  const need = fieldScopes(field);
  if (!need) return true;
  return scopes.includes('ALL_SCOPES') || need.some((s) => scopes.includes(s));
}


/* ---------- 상세 팝업 용도 고르기(ia-v4 §4.8 "용도 고르기 — V-F4") ---------- */

/** 용도 층의 줄 순서(타입별) — `ALL_SCOPES` 다음. 숫자의 글자 묶음은 `TEXT_CONTENT`부터(머리 글 "글자"). */
export const SCOPE_ORDER: Record<ResolvedType, readonly ScopeName[]> = {
  COLOR: ['ALL_FILLS', 'FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR', 'EFFECT_COLOR'],
  FLOAT: ['CORNER_RADIUS', 'WIDTH_HEIGHT', 'GAP', 'STROKE_FLOAT', 'OPACITY', 'COLOR_OPACITY', 'EFFECT_FLOAT', 'TEXT_CONTENT', 'FONT_WEIGHT', 'FONT_SIZE', 'LINE_HEIGHT', 'LETTER_SPACING', 'PARAGRAPH_SPACING', 'PARAGRAPH_INDENT'],
  STRING: ['TEXT_CONTENT', 'FONT_FAMILY', 'FONT_STYLE'],
  BOOLEAN: [],
};
/** 숫자 용도 층에서 머리 글 "글자" 아래(들여쓰기)로 가는 용도. */
export const SCOPE_TEXT_GROUP: ReadonlySet<string> = new Set(['TEXT_CONTENT', 'FONT_WEIGHT', 'FONT_SIZE', 'LINE_HEIGHT', 'LETTER_SPACING', 'PARAGRAPH_SPACING', 'PARAGRAPH_INDENT']);
/** 채움 하위 셋(`ALL_FILLS` = 셋 모두). */
export const FILL_PARTS: readonly ScopeName[] = ['FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL'];

/**
 * 고른 용도 정리 — ① `ALL_SCOPES`면 그 하나 ② 색: 채움 셋이 다 있거나 `ALL_FILLS`면 셋을 빼고 `ALL_FILLS`
 * ③ 타입에 허용되지 않는 것은 뺌 ④ `SCOPE_ORDER` 순. 피그마 규칙("ALL_SCOPES · ALL_FILLS는 다른 것과 함께 못 씀")에 맞는 값.
 */
export function normScopes(picked: readonly string[], type: ResolvedType): ScopeName[] {
  const set = new Set(scopesForType([...new Set(picked)] as ScopeName[], type));
  if (set.has('ALL_SCOPES')) return ['ALL_SCOPES'];
  if (type === 'COLOR' && (set.has('ALL_FILLS') || FILL_PARTS.every((s) => set.has(s)))) {
    for (const s of FILL_PARTS) set.delete(s);
    set.add('ALL_FILLS');
  }
  return SCOPE_ORDER[type].filter((s) => set.has(s));
}
/** 두 용도 목록이 같은 집합인가(순서 무시 — 바뀜 판정 · 저장 base 비교). */
export function sameScopes(a: readonly string[], b: readonly string[]): boolean {
  const sa = new Set(a);
  const sb = new Set(b);
  return sa.size === sb.size && [...sa].every((x) => sb.has(x));
}

/** 개별 칠 용도 — `ALL_FILLS`가 모두 담는다. */
const MERGE_PART_FILLS: readonly string[] = ['FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL'];

/**
 * 용도 합치기(ia-v4 §2.3-7 · ia-v3 12.11) — 이미 있거나 `ALL_SCOPES`면 그대로, `ALL_FILLS`가 들어가면 개별 칠 용도는 뺀다.
 * 타입에 맞지 않는 용도는 버린다(`scopesForType`).
 */
export function mergeScopes(current: readonly string[], add: readonly string[], type: ResolvedType): ScopeName[] {
  if (current.includes('ALL_SCOPES')) return [...current] as ScopeName[];
  const set = new Set<string>([...current, ...add]);
  if (set.has('ALL_FILLS')) for (const p of MERGE_PART_FILLS) set.delete(p);
  return scopesForType([...set] as ScopeName[], type);
}

