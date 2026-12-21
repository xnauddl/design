/* ============================================================
   naming.ts — 레이어 네이밍 규칙 (figma.* 의존 없음 → node --test 가능)
   형식: kebab-case 소문자, 구분자 '-'. 구조: {상위 맥락}-{로컬 역할}.
   ============================================================ */

/**
 * 검출기가 실제로 레이어 이름으로 "출력하는" 역할.
 * rename.ts `resolveRole()` 반환 후보 + 이름 힌트 역할(ia-v4 §4.4 "이름 힌트") — 여기 없는 이름을 출력하면 어휘와 어긋난다.
 * (예외: 이색 노드 타입의 `kebab(node.type)` 폴백)
 */
export const EMITTED_ROLES = [
  // 구조 폴백(역할을 못 정했을 때)
  'container',
  'wrapper',
  'stack-x', // 가로 오토레이아웃 묶음(ia-v3 §2.12 12.12 N-D6) — container처럼 맥락 없음 · 맥락 통과
  'stack-y', // 세로 오토레이아웃 묶음
  'shape',
  // HTML 랜드마크
  'header',
  'footer',
  'main',
  'aside',
  'nav',
  'section',
  'hero', // 본문 첫 블록(큰 제목 + 이미지) — section보다 구체적
  'logo', // 헤더 첫 자리의 작은 묶음(마크·워드마크)
  'actions', // 헤더 끝의 링크/버튼 2~3개(Sign in · Sign up)
  'article',
  'figure',
  // 역할 세분화 1차(ia-v4 §4.4 B1–B3) — 폴백 자리에서만, 자식에게는 맥락을 통과시킨다
  'row', // 이름표 글자 + 값 한 줄
  'text-group', // 글자만 2개 이상
  'media', // 사진(+ 작은 아이콘)만 담은 상자
  // 이름 힌트로만 붙는 역할(ia-v4 §4.4 "이름 힌트" · B.28) — 구조 판정은 없다
  'breadcrumb',
  // 이름 힌트 + Layer Renamer 구조 판정(ia-v4 §4.4 LR-D11 · LR-D12 · B.81)
  'tabs',
  'tab',
  'button-group', // 버튼 묶음 — Layer Renamer 구조 판정만(LR-D13)
  // 폼 컨트롤 — 이름 힌트 + Layer Renamer 구조 판정(ia-v4 §4.4 "폼 컨트롤" LR-D22 · LR-D28 · B.84)
  'checkbox',
  'radio',
  'toggle',
  'search-bar',
  'select',
  'textarea',
  'slider',
  'label', // 라벨 글자 — 인식 전용에서 옮김(LR-D25)
  // 탐색 역할 — 이름 힌트 + Layer Renamer 구조 판정(ia-v4 §4.4 "탐색 역할" LR-D30 · B.85). 부품 ellipsis · prev · next는 넣지 않는다.
  'pagination',
  'links',
  'icon-group',
  'menu',
  // 탐색 역할 2(ia-v4 §4.4 "탐색 역할 2" LR-D38 · B.86) — segment는 텍스트 스타일 label 판정이 읽는다. 부품 step · connector는 넣지 않는다.
  'segmented-control',
  'stepper',
  'segment',
  // 데이터 표시 역할(ia-v4 §4.4 "데이터 표시 역할" LR-D59 · B.88) — table은 아래 컴포넌트에 있음. 부품은 넣지 않는다.
  'accordion',
  'carousel',
  // 컴포넌트
  'button',
  'chip',
  'card',
  'table',
  'list',
  'item',
  'field',
  'input',
  'modal',
  'overlay',
  'progress',
  'indicator',
  // 요소
  'icon',
  'image',
  'thumbnail',
  'background',
  'swatch',
  'border',
  'divider',
  'badge',
  'status',
  'avatar',
] as const;

/**
 * 검출기 없이 "인식"에만 쓰는 어휘 — 디자이너가 이미 이 이름을 썼을 때
 * 맥락(pickScope)으로 존중한다. 우리가 먼저 지어내지는 않는다.
 * `sidebar`는 `aside`(HTML 랜드마크, 출력 캐논)의 인식용 별칭.
 * `sheet`/`drawer`/`dialog`/`popup`은 페이지 랜드마크 오검출을 막기 위한 인식 전용.
 */
export const RECOGNIZED_ROLES = [
  'content',
  'group',
  'body',
  'leading',
  'trailing',
  'sidebar',
  'sheet',
  'drawer',
  'dialog',
  'popup',
  'title',
] as const;

/** 역할 어휘 전체(출력 + 인식). */
export const ROLE_VOCAB = [...EMITTED_ROLES, ...RECOGNIZED_ROLES] as const;

/**
 * 리네임이 판정한 역할을 노드에 남기는 pluginData 키.
 * 이름 정리 자신(전에 지은 이름 판정)과 텍스트 스타일 label 판정(`bind.ts` `dsRoleOwner`)이 읽는다 — 이름 텍스트만으로는
 * 사람이 지은 복합 명사(`nav-button`)와 리네임이 지은 `{맥락}-{역할}`(`card-thumbnail`)을 구분할 수 없다.
 */
export const ROLE_KEY = 'dsRole';

/**
 * 이름 정리가 보이는 이름에서 루트 접두사를 뗐을 때(ia-v4 §4.4 "맨 위 이름은 보이는 이름에 붙이지 않는다")
 * 떼기 전 이름을 남기는 pluginData 키. 이름 힌트로 이름을 둔 노드의 키 판정(`rename.ts` — `nameKeyFor`)이 읽는다.
 */
export const NAME_KEY = 'dsNameKey';
/** 사람이 지은 이름을 지켰을 때 그 이름(ia-v4 §4.4 "S-2b 이름 보존" SC-D51) — 지금 이름과 같으면(`kebab` 비교) 역할 기록과 맞는 이름(ⓐ)으로 보지 않는다. */
export const KEPT_KEY = 'dsKept';

/** `dsNameKey`가 지금 이름에 맞는 키인가 — `-{지금 이름}`으로 끝나야 한다(대소문자까지 정확, 두 마디 이상). */
export function nameKeyFor(name: string, stored: string | null | undefined): string | undefined {
  if (!stored || !name) return undefined;
  return stored.length > name.length + 1 && stored.endsWith('-' + name) ? stored : undefined;
}

/** 역할 어휘 집합(맥락 추출 시 의미 있는 세그먼트 판별용). */
const ROLE_SET: ReadonlySet<string> = new Set(ROLE_VOCAB);

/** 세그먼트가 알려진 역할 어휘인지. */
export function isKnownRole(seg: string): boolean {
  return ROLE_SET.has(seg);
}

/** 세분화 1차 역할(ia-v4 §4.4 B1–B3) — 자식에게 맥락을 통과시키는 이름 전용 역할. */
const REFINED_ROLES = new Set(['row', 'text-group', 'media']);

/**
 * 맥락 판정용 역할 낱말인지 — 역할 어휘이되 세분화 1차 역할은 보통 낱말로 본다.
 * `pickScope` · 페이지 부모 · 루트 접두사 검사가 쓴다(맥락이 세분화 전과 같게 — ia-v4 §4.4).
 */
export function isScopeRole(seg: string): boolean {
  return ROLE_SET.has(seg) && !REFINED_ROLES.has(seg);
}

export type Role = (typeof ROLE_VOCAB)[number];

/** 임의 문자열 → kebab-case 소문자. 카멜/공백/슬래시를 '-'로 정규화.
 *  '_'는 숫자 사이(소수점 표기 `1_5`)면 보존하고, 그 외 위치에서는 '-'로. */
export function kebab(input: string): string {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2') // camelCase 경계
    .replace(/[\s/]+/g, '-') // 공백·슬래시
    .replace(/_/g, (_m, i, s) => (/\d/.test(s[i - 1] || '') && /\d/.test(s[i + 1] || '') ? '_' : '-')) // 소수점 '_'만 보존
    .replace(/[^a-zA-Z0-9_-]+/g, '-') // 기타 문자('_'는 위에서 처리 → 보존)
    .replace(/-+/g, '-') // 중복 하이픈
    .replace(/^-+|-+$/g, '') // 양끝 하이픈
    .toLowerCase();
}

/** 흔한 UI 약어 → 전체 단어(PascalCase 세트 이름 정규화용). */
const ABBR: Readonly<Record<string, string>> = {
  btn: 'button',
  img: 'image',
  txt: 'text',
  msg: 'message',
  ico: 'icon',
  pic: 'picture',
  pwd: 'password',
};

/**
 * 임의 문자열 → PascalCase(컴포넌트/세트 이름 관례). 토큰별로 약어를 전체 단어로 펴고
 * 첫 글자를 대문자화해 이어붙인다. 예: `btn` → `Button`, `card-header` → `CardHeader`.
 * 펼 토큰이 없으면 원본을 그대로 반환(빈 결과 방지).
 */
export function pascalCase(input: string): string {
  const tokens = kebab(input).split('-').filter(Boolean);
  const out = tokens.map((t) => {
    const w = Object.prototype.hasOwnProperty.call(ABBR, t) ? ABBR[t] : t; // 자기 키만(RA-D2)
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join('');
  return out || input;
}

/** 첫 글자만 대문자(속성명 관례: `size` → `Size`). 나머지는 보존. */
export function capitalize(input: string): string {
  return input ? input.charAt(0).toUpperCase() + input.slice(1) : input;
}

/** 스타일 말단 세그먼트(노드 이름에 불필요한 역할). 기본 보존, 옵션으로 제거. */
// 'border'는 ROLE_VOCAB의 유효 역할이므로 스타일 말단에서 제외(역할 우선, 이중 의미 해소).
const STYLE_LEAVES = new Set([
  'fill',
  'color',
  'stroke',
  'bg',
  'text',
]);

export interface LayerNameOptions {
  /** 토큰 경로의 스타일 말단(`/fill` 등)을 제거할지. 기본 false(경로 보존). */
  stripStyleLeaf?: boolean;
  /** 맥락 경로 최대 단계 수. 기본 3. */
  maxDepth?: number;
}

/**
 * 토큰 보유 레이어 이름 — 변수 전체 경로를 kebab으로(맥락+역할 보존).
 * 예: 'button/primary/background' → 'button-primary-background'.
 */
export function layerNameFromToken(tokenName: string, opts: LayerNameOptions = {}): string {
  let segs = tokenName.split('/').filter(Boolean);
  if (opts.stripStyleLeaf && segs.length > 1 && STYLE_LEAVES.has(segs[segs.length - 1].toLowerCase())) {
    segs = segs.slice(0, -1);
  }
  segs = limitDepth(segs, opts.maxDepth);
  return segs.map(kebab).filter(Boolean).join('-');
}

/**
 * 토큰 없는 비텍스트 레이어 이름 — 상위 맥락 + 역할.
 * 예: layerNameFromRole('button-primary','icon') → 'button-primary-icon'.
 */
export function layerNameFromRole(
  ancestorName: string | null,
  role: string,
  opts: LayerNameOptions = {},
): string {
  const ctx = ancestorName ? kebab(ancestorName) : '';
  const parts = limitDepth([...(ctx ? ctx.split('-') : []), kebab(role)], opts.maxDepth);
  return parts.filter(Boolean).join('-');
}

function limitDepth(segs: string[], maxDepth = 8): string[] {
  if (segs.length <= maxDepth) return segs;
  // 뒤쪽(로컬 역할)을 보존하고 앞쪽 맥락을 자른다.
  return segs.slice(segs.length - maxDepth);
}

/* ---------- 보존형 리네임: 기본/자동 생성 이름 판별 ---------- */
/**
 * Figma가 자동으로 붙인 의미 없는 기본명(교체 대상)인지.
 * 사람이 지은 이름은 보존하고 맥락으로만 쓰기 위한 게이트.
 * 대소문자는 Figma 기본 표기(PascalCase)에 맞춰 정확히 일치 — 의도적 소문자명은 보존.
 */
const DEFAULT_NAME_RE =
  /^(Frame|Group|Rectangle|Ellipse|Line|Polygon|Star|Vector|Component|Instance|Slice|Section|Union|Subtract|Intersect|Exclude|Mask|Arrow)( ?\d+)?( copy( \d+)?)?$/;

export function isDefaultName(name: string): boolean {
  const n = name.trim();
  if (!n) return true; // 빈 이름도 교체 대상
  return DEFAULT_NAME_RE.test(n);
}

/* ---------- 토큰 이름 → 역할/맥락 신호 파싱 ---------- */
/** Global/원시 토큰 네임스페이스 — 이름 신호 없음(레이어명에 쓰지 않음). */
const PRIMITIVE_NS = new Set([
  'color', 'colour', 'spacing', 'space', 'gap', 'padding', 'size', 'sizing',
  'radius', 'border-radius', 'opacity', 'font', 'font-size', 'font-weight',
  'line-height', 'letter-spacing', 'number', 'dimension', 'width', 'height',
  'elevation', 'shadow', 'z',
]);

/**
 * 토큰 경로 말단(leaf)이 역할 어휘일 때의 매핑(핵심 어휘).
 * Map으로 둔다 — 키가 디자이너가 정하는 토큰 세그먼트라, 객체 리터럴이면
 * `constructor` 같은 Object.prototype 키가 역할 대신 함수로 해석돼 리네임 전체가 죽는다.
 */
const LEAF_ROLE = new Map<string, Role>([
  ['background', 'background'], ['bg', 'background'], ['fill', 'background'], ['surface', 'background'],
  ['swatch', 'swatch'], ['sample', 'swatch'],
  ['border', 'border'], ['stroke', 'border'], ['outline', 'border'],
  ['icon', 'icon'], ['glyph', 'icon'],
  ['divider', 'divider'], ['separator', 'divider'], ['rule', 'divider'],
  ['image', 'image'], ['img', 'image'], ['picture', 'image'],
  ['thumbnail', 'thumbnail'], ['thumb', 'thumbnail'],
  ['avatar', 'avatar'],
  ['badge', 'badge'], ['dot', 'badge'],
  ['status', 'status'],
  ['indicator', 'indicator'], ['progress', 'progress'],
  ['overlay', 'overlay'], ['scrim', 'overlay'], ['backdrop', 'overlay'],
  ['input', 'input'],
]);

export interface ParsedToken {
  /** 토큰 말단이 역할 어휘이면 그 역할(아니면 null). */
  roleLeaf: Role | null;
  /** 역할 말단을 뗀 경로 접두사의 kebab(맥락 폴백용, 없으면 null). */
  context: string | null;
  /** Global/원시 토큰(첫 세그먼트가 원시 네임스페이스)이면 true — 이름 신호 없음. */
  primitive: boolean;
}

/**
 * 바인딩된 변수 이름을 레이어 네이밍 "신호"로만 파싱한다(경로 복사 금지).
 * 예: 'button/primary/background' → {roleLeaf:'background', context:'button-primary'}.
 *     'color/blue-500' → {primitive:true} (역할·맥락 신호 없음).
 */
export function parseTokenName(tokenName: string): ParsedToken {
  const segs = tokenName.split('/').map((s) => s.trim()).filter(Boolean);
  if (!segs.length) return { roleLeaf: null, context: null, primitive: false };
  if (PRIMITIVE_NS.has(kebab(segs[0]))) return { roleLeaf: null, context: null, primitive: true };

  const roleLeaf = LEAF_ROLE.get(kebab(segs[segs.length - 1])) ?? null;
  const ctxSegs = roleLeaf ? segs.slice(0, -1) : segs;
  const context = ctxSegs.length ? ctxSegs.map(kebab).filter(Boolean).join('-') : null;
  return { roleLeaf, context, primitive: false };
}

/** 토큰 값에 붙는 단위 어휘(스냅샷 토큰 이름의 꼬리). */
const UNIT_WORDS = new Set(['percent', 'px', 'em', 'rem', 'ratio', 'pt']);

/** 토큰 값 꼴(색 6자리 hex, 또는 숫자·단위 세그먼트)인지. */
function isTokenValue(v: string): boolean {
  if (/^[0-9a-f]{6}$/.test(v)) return true; // 색: 121210, 0066ff
  // 숫자/단위: 16 · 1-5 · 0-percent-px · 150-percent-px · 1-5-em
  return v.split('-').every((s) => /^\d+$/.test(s) || UNIT_WORDS.has(s));
}

/** 식별력이 없는 일반 구조 어휘 — 맥락 접두사로 쓰지 않는다(container-header 같은 군더더기 방지). */
const GENERIC_ROLES = new Set(['frame', 'container', 'wrapper', 'stack-x', 'stack-y', 'content', 'group', 'section', 'body', 'main', 'shape']);
/** 구조 폴백 이름(이름 전체) — 맥락이 없다(ia-v3 §2.12 12.12 N-D6: `stack-x`에서 `x`를 맥락으로 뽑지 않게). */
const STRUCT_FALLBACK_WHOLE = new Set(['container', 'wrapper', 'stack-x', 'stack-y']);

/**
 * 이름에서 깨끗한 "맥락 1단계"를 뽑는다 — 숫자·단위·hex·일반 구조어를 버리고,
 * 식별력 있는 역할/단어 하나를 반환(없으면 null → 맥락 없이 역할만).
 * 예: 'card-header' → 'header' · 'button-primary' → 'button' · 'container' → null · 'wrapper-2' → null.
 */
export function pickScope(name: string): string | null {
  // 이름 전체가 구조 폴백 이름이면(같은 부모 안 겹침 꼬리 `-2` 포함) 맥락 없음.
  if (STRUCT_FALLBACK_WHOLE.has(kebab(name).replace(/(?:-\d+)+$/, ''))) return null;
  const segs = kebab(name)
    .split('-')
    .filter((s) => s && !/^\d+$/.test(s) && !UNIT_WORDS.has(s) && !/^[0-9a-f]{6}$/.test(s) && !GENERIC_ROLES.has(s));
  if (!segs.length) return null;
  const known = segs.filter(isScopeRole);
  return known.length ? known[known.length - 1] : segs[segs.length - 1];
}

/**
 * 구(舊) 리네임이 원시 토큰 경로를 그대로 베껴 만든 의미 없는 이름인지(교체 대상).
 * 예: 'color-121210'(=color/121210) · 'spacing-16' · 'line-height-1-5'.
 * 'color-picker'·'size-large'처럼 값이 단어면 사람 이름으로 보고 보존(false).
 */
export function isTokenEchoName(name: string): boolean {
  const n = name.trim().toLowerCase();
  for (const ns of PRIMITIVE_NS) {
    if (n.startsWith(ns + '-')) {
      const value = n.slice(ns.length + 1);
      if (value && isTokenValue(value)) return true;
    }
  }
  return false;
}

/**
 * 같은 부모 내 이름 충돌 해소 — 순서대로 -2, -3 … 접미사.
 * `taken`은 이미 확정된 이름 집합(호출자가 누적).
 */
export function dedupeName(name: string, taken: Set<string>): string {
  if (!taken.has(name)) {
    taken.add(name);
    return name;
  }
  let i = 2;
  while (taken.has(`${name}-${i}`)) i++;
  const out = `${name}-${i}`;
  taken.add(out);
  return out;
}
