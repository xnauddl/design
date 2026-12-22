#!/usr/bin/env node
/* 로컬 라이선스 확인 준비(B.135 PL-D8) — npm run dev:license
   1) 개발용 ES256 키쌍을 만든다(이 컴퓨터에만 — 매번 새로).
   2) workers/verify/.dev.vars(wrangler dev가 [vars]를 덮음) · dev-license.local.json(플러그인 개발 빌드용 공개키 · 주소)을 쓴다.
      두 파일은 .gitignore에 있다(개인키가 커밋되지 않게).
   3) 가짜 Polar(scripts/mock-polar.mjs)를 띄운다 — 끄려면 Ctrl+C.
   그다음: 다른 터미널 ① cd workers/verify && npx wrangler dev  ② npm run dev:local-license → Figma 데스크톱 앱에서 개발 플러그인 열기. */
import { webcrypto as crypto } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { startMockPolar, MOCK_PORT, MOCK_ORG, MOCK_BENEFIT, MOCK_TOKEN, MOCK_VERSION } from './mock-polar.mjs';

const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pub = await crypto.subtle.exportKey('jwk', publicKey);
const priv = await crypto.subtle.exportKey('jwk', privateKey);

const vars = {
  POLAR_API: `http://127.0.0.1:${MOCK_PORT}`,
  POLAR_API_VERSION: MOCK_VERSION,
  POLAR_ORGANIZATION_ID: MOCK_ORG,
  POLAR_BENEFIT_ID: MOCK_BENEFIT,
  POLAR_ACCESS_TOKEN: MOCK_TOKEN,
  LICENSE_PRIVATE_JWK: JSON.stringify(priv),
  UNBIND_SECRET: 'dev-unbind',
  ADMIN_KEYS: 'T-ADMIN',
};
const dotVars = Object.entries(vars).map(([k, v]) => `${k}='${v}'`).join('\n') + '\n'; // 작은따옴표 = 그대로(JSON 개인키의 큰따옴표가 풀리지 않게)
await writeFile('workers/verify/.dev.vars', dotVars);
await writeFile(
  'dev-license.local.json',
  JSON.stringify({ verifyUrl: 'http://localhost:8787/verify', publicJwk: { kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y } }, null, 2) + '\n',
);
console.log('[dev-license] workers/verify/.dev.vars · dev-license.local.json 썼어요(커밋 안 됨).');
await startMockPolar();
console.log(`[dev-license] 가짜 Polar http://127.0.0.1:${MOCK_PORT} — 키 T-LIFE · T-SUB · T-CANCEL · T-NEW1 · 관리자 T-ADMIN`);
console.log('[dev-license] 다음: (터미널 2) cd workers/verify && npx wrangler dev   (터미널 3) npm run dev:local-license');
