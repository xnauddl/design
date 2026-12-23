/* ============================================================
   licenseCheck.ts — 본체(code.ts)의 라이선스 토큰 확인(B.141 LK-D1).
   UI는 서버 토큰을 확인하지 않고 그대로 넘기고, 본체가 서명 · 클레임을 여기서 본다.
   코어는 licenseToken.ts(checkLicenseTokenWith — 순수), 서명 · 해시는 licenseCrypto.ts(전역 없이).
   ============================================================ */
import { checkLicenseTokenWith, TokenCheck } from './licenseToken';
import type * as LicenseCryptoModule from './licenseCrypto';
import { LICENSE_ALG, LICENSE_AUD, LICENSE_ISS, LICENSE_PUBLIC_JWK, PLUGIN_ID } from './licenseConfig';

/*
 * licenseCrypto(@noble)는 처음 쓸 때 불러온다. @noble/curves는 모듈을 불러오는 순간 BigInt를 부르므로,
 * Figma 본체에 BigInt가 없으면 위에서 import할 때 dist/code.js 전체가 뜨지 않는다. 늦게 불러오면 그때
 * 던진 예외가 확인 결과 error(그 세션 FREE · console.error)가 되고 플러그인의 나머지는 그대로 돈다.
 */
declare const require: (id: string) => unknown;
let cryptoMod: typeof LicenseCryptoModule | null = null;
function licenseCrypto(): typeof LicenseCryptoModule {
  if (!cryptoMod) cryptoMod = require('./licenseCrypto') as typeof LicenseCryptoModule;
  return cryptoMod;
}

/** 서버로 보내는 사용자 해시와 같은 값 — 토큰 sub(B.126 LA-D1). */
export function licenseSubject(userId: string): string {
  return licenseCrypto().sha256B64url(`${PLUGIN_ID}:${userId}`);
}

/** 토큰 확인 — now를 주면 exp · nbf도 본다. 결과 bad = 토큰이 틀림 · error = 확인할 수 없음(환경). */
export function checkLicenseToken(token: string, opts: { now?: number; userId: string }): TokenCheck {
  let subject: string;
  try {
    subject = licenseSubject(opts.userId);
  } catch (e) {
    return { ok: false, kind: 'error', error: e instanceof Error ? e.message : String(e) };
  }
  return checkLicenseTokenWith(
    token,
    { now: opts.now, alg: LICENSE_ALG, issuer: LICENSE_ISS, audience: LICENSE_AUD, subject },
    (si, sig) => licenseCrypto().es256Verify(si, sig, LICENSE_PUBLIC_JWK),
  );
}

/** 시각 없이 확인(열 때 · 타이머 — 만료는 evaluateLicense가 센다). */
export function readLicenseToken(token: string, userId: string): TokenCheck {
  return checkLicenseToken(token, { userId });
}
