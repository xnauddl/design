/* 빌드 타임 상수(esbuild define). 개발 빌드에서만 true.
   true일 때만 개발용 티어 강제 토글(SET_LICENSE)이 활성 — 배포 빌드 백도어 차단. */
declare const __DEV__: boolean;
/* B.135 PL-D8 — `npm run dev:local-license` 빌드에서만 로컬 검증 서버(wrangler dev) 설정. 그 밖 모든 빌드는 null. */
declare const __DEV_LICENSE__: { verifyUrl: string; publicJwk: { kty: string; crv: string; x: string; y: string } } | null;
/* B.135 PL-D10 — package.json version(하단 띠 버전 글). */
declare const __APP_VERSION__: string;
