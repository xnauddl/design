/* ============================================================
   licenseConfig.ts — 라이선스 검증 설정(자리표시). UI(검증 수행)·code(식별자) 공용.
   배포 시 실제 검증 서버 URL·공개키로 교체하고 manifest.allowedDomains와 일치시킨다.
   ============================================================ */

/**
 * 라이선스용 고정 이름 — manifest.json `id`(Figma가 게시 때 준 숫자 id)와 **따로** 둔다(1.0.0 게시 준비, 2026-12-23).
 * 사용자 해시 SHA-256("{PLUGIN_ID}:{user id}") · 토큰 aud(= workers/verify/wrangler.toml `LICENSE_AUD`)에 쓰이므로,
 * 바꾸면 이미 묶인 키가 다른 계정으로 보이고 서버가 낸 토큰이 모두 거절된다. manifest id를 바꿔도 이 값은 그대로 둔다.
 */
export const PLUGIN_ID = 'design-system-linker';

/** B.135 PL-D8 — `npm run dev:local-license` 빌드에서만 채워지는 로컬 서버 설정(그 밖 빌드는 null · 개발 빌드가 아니면 쓰지 않음). */
const DEV_LICENSE = typeof __DEV__ !== 'undefined' && __DEV__ && typeof __DEV_LICENSE__ !== 'undefined' ? __DEV_LICENSE__ : null;

/** 검증 서버 엔드포인트(Cloudflare Worker `dsl-license-verify` — 2026-12-22 배포). manifest.networkAccess.allowedDomains와 일치해야 함. */
export const VERIFY_URL = DEV_LICENSE ? DEV_LICENSE.verifyUrl : 'https://dsl-license-verify.rushlex.workers.dev/verify';

/** 서명 토큰(JWT) 발급자/대상 — 클레임 검증용(자리표시). */
export const LICENSE_ISS = 'design-system-linker-license';
export const LICENSE_AUD = PLUGIN_ID;

/** 서명 알고리즘. */
export const LICENSE_ALG = 'ES256';

/** 검증 서버 공개키(JWK, ES256/P-256 — 2026-12-22 `scripts/gen-license-keys.mjs`로 만든 키쌍, 개인키는 Worker secret LICENSE_PRIVATE_JWK). */
export const LICENSE_PUBLIC_JWK: { kty: string; crv: string; x: string; y: string } = DEV_LICENSE
  ? DEV_LICENSE.publicJwk
  : { kty: 'EC', crv: 'P-256', x: 'uyLO0I0djGEz567EZjhgJ44kRD1q6gyJ4t7k-HUEtLM', y: '-VwmLubyWxJz9-CWNcAgq8BZrQ6aSd-kUdv2Ogc-yiE' };

/**
 * 화면 가격 글의 값(`license.priceHint`의 {price} — B.126). B.141 LK-D7(2026-12-23): 평생권만 판다 · 출시가 $49.90.
 * 정가($129.90)는 판 적이 없으므로 화면에 줄 그어 보이지 않는다. 출시가를 끝내고 올릴 때 이 값 · 소개 페이지 · Polar 상품 가격을 함께 바꾼다.
 * 연 구독($49.90/year)은 닫았다 — 다시 열 때 이 줄 · `license.priceHint` · `license.manageTip` · 소개 페이지를 함께 고친다.
 */
export const PRICE_LABEL = '$49.90';

/** 구매(체크아웃) 페이지 — Polar 체크아웃 링크(B.135 PL-D6). B.141 LK-D7: 평생 상품만 든다(연 구독은 링크에서 뺌). */
export const PURCHASE_URL = 'https://buy.polar.sh/polar_cl_9d7iWjsNgNJiino880iJxjZqWbJiq3b3jQn7L49XuXC';

/** 구매 · 라이선스 키 보기(Polar 고객 포털 `https://polar.sh/{조직 slug}/portal`). */
export const PORTAL_URL = 'https://polar.sh/rushlex/portal';

/** 환불 · 지원 메일(B.135 PL-D9 — 2026-12-21 사용자 결정). 자리표시(example.)로 되돌리면 환불 링크 줄을 숨긴다. */
export const SUPPORT_EMAIL = 'rushxoxo84@gmail.com';

/**
 * 아직 자리표시자인가 — 결제 링크를 눌러도 없는 페이지로 가는 상태.
 * UI가 이걸로 구매 버튼을 잠근다(숨기지 않음 — ia-v4 §4.10 · B.21. 배포 시 URL을 갈아끼우면 저절로 풀린다).
 */
export function licenseLinksConfigured(): boolean {
  return !PURCHASE_URL.includes('PLACEHOLDER') && !PURCHASE_URL.includes('example.');
}

/** 지원 메일이 실제 값인가(B.135 PL-D9) — 아니면 환불 링크를 숨기고 code도 메일을 열지 않는다. */
export function supportConfigured(): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(SUPPORT_EMAIL) && !SUPPORT_EMAIL.includes('example.');
}

/** 환불 메일 링크(code가 openExternal로 연다 — UI는 target만 보냄). */
export function refundMailto(): string {
  return `mailto:${SUPPORT_EMAIL}?subject=Refund%20request`;
}

/** 검증 서버·공개키가 실제 값으로 교체됐는가 — 미설정이면 키 검증이 항상 실패한다. */
export function licenseVerifyConfigured(): boolean {
  return !VERIFY_URL.includes('example.') && LICENSE_PUBLIC_JWK.x !== 'PLACEHOLDER';
}
