/* ============================================================
   entitlements.ts — 요금제 티어·기능 게이팅 (순수, figma 의존 없음)
   수익화: Free / Paid 2단계. 기능 기반 게이팅(회당 횟수 제한 없음).
   - Free: 찾기·연결·이름 정리·내보내기·변수 탭 + Global 변수 만들기·브랜드 팔레트(개수 제한 없음).
   - Paid: 위 전부 + Semantic 변수·다크 모드·텍스트 스타일(후보 읽기 포함).
   경계 정본은 ia-v4 §6 "유료 잠금"(무료 규칙 F1–F10).
   ============================================================ */

export type Tier = 'free' | 'paid';

/** Paid에서 해금되는 유료 기능. (게이팅 메시지 라우팅 키로도 사용) */
export type Feature =
  | 'tokens' // 토큰(3계층 변수) 생성
  | 'textStyles' // 텍스트 스타일 등록·적용
  | 'merge'; // 도구 탭 Merge duplicates 합치기(ia-v4 §4.13 MG-D5 — 찾기는 무료)

export const TIERS: Tier[] = ['free', 'paid'];

/** 해당 티어가 기능을 사용할 수 있는가. 모든 유료 기능은 Paid에서 해금. */
export function hasEntitlement(tier: Tier, _feature: Feature): boolean {
  return tier === 'paid';
}

/** 런타임 값이 유효한 Tier인지(저장소/메시지/토큰 클레임 입력 검증용). */
export function isTier(v: unknown): v is Tier {
  return v === 'free' || v === 'paid';
}

/** 구 3티어(pro/team) → Paid 2티어. 알 수 없는 값은 null. */
export function normalizeLegacyTier(v: unknown): Tier | null {
  if (v === 'free' || v === 'paid') return v;
  if (v === 'pro' || v === 'team') return 'paid';
  return null;
}
