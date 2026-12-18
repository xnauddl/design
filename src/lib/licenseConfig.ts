/* ============================================================
   licenseConfig.ts — 라이선스 검증 설정(자리표시). UI(검증 수행)·code(식별자) 공용.
   배포 시 실제 검증 서버 URL·공개키로 교체하고 manifest.allowedDomains와 일치시킨다.
   ============================================================ */

export const PLUGIN_ID = 'design-system-linker';

/** 검증 서버 엔드포인트(미배포 자리표시). manifest.networkAccess.allowedDomains와 일치해야 함. */
export const VERIFY_URL = 'https://license.example.com/verify';

/** 서명 토큰(JWT) 발급자/대상 — 클레임 검증용(자리표시). */
export const LICENSE_ISS = 'design-system-linker-license';
export const LICENSE_AUD = PLUGIN_ID;

/** 서명 알고리즘. */
export const LICENSE_ALG = 'ES256';

/** 검증 서버 공개키(JWK, ES256/P-256) — 자리표시. 배포 시 실제 공개키로 교체. */
export const LICENSE_PUBLIC_JWK = { kty: 'EC', crv: 'P-256', x: 'PLACEHOLDER', y: 'PLACEHOLDER' };

/** 화면 가격 글의 값(`license.priceHint`의 {price} — B.126). 가격을 바꾸면 여기만 고친다. */
export const PRICE_LABEL = '$49';
/** 평생 키 가격(B.126 LA-D8 — 2026-12-18 사용자 결정 연 $49 + 평생 $129). 화면 글 쓰임은 LA-D8 Q1 답 뒤. */
export const LIFETIME_PRICE_LABEL = '$129';

/** 구매(체크아웃) 페이지 — LemonSqueezy 결제 링크(자리표시). 배포 시 교체. */
export const PURCHASE_URL = 'https://example.lemonsqueezy.com/buy/PLACEHOLDER';

/** 구독·결제 관리(LemonSqueezy Customer Portal, 자리표시). 배포 시 교체. */
export const PORTAL_URL = 'https://app.lemonsqueezy.com/my-orders';

/**
 * 아직 자리표시자인가 — 결제 링크를 눌러도 없는 페이지로 가는 상태.
 * UI가 이걸로 구매 버튼을 잠근다(숨기지 않음 — ia-v4 §4.10 · B.21. 배포 시 URL을 갈아끼우면 저절로 풀린다).
 */
export function licenseLinksConfigured(): boolean {
  return !PURCHASE_URL.includes('PLACEHOLDER') && !PURCHASE_URL.includes('example.');
}

/** 검증 서버·공개키가 실제 값으로 교체됐는가 — 미설정이면 키 검증이 항상 실패한다. */
export function licenseVerifyConfigured(): boolean {
  return !VERIFY_URL.includes('example.') && LICENSE_PUBLIC_JWK.x !== 'PLACEHOLDER';
}
