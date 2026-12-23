/* ============================================================
   licenseCheck.ts — 본체(code.ts)의 라이선스 토큰 확인(B.141 LK-D1).
   UI는 서버 토큰을 확인하지 않고 그대로 넘기고, 본체가 서명 · 클레임을 여기서 본다.
   코어는 licenseToken.ts(checkLicenseTokenWith — 순수), 서명 · 해시는 licenseCrypto.ts(전역 없이).
   ============================================================ */
import { checkLicenseTokenWith, TokenCheck } from './licenseToken';
import { es256Verify, sha256B64url } from './licenseCrypto';
import { LICENSE_ALG, LICENSE_AUD, LICENSE_ISS, LICENSE_PUBLIC_JWK, PLUGIN_ID } from './licenseConfig';

/** 서버로 보내는 사용자 해시와 같은 값 — 토큰 sub(B.126 LA-D1). */
export function licenseSubject(userId: string): string {
  return sha256B64url(`${PLUGIN_ID}:${userId}`);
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
    (si, sig) => es256Verify(si, sig, LICENSE_PUBLIC_JWK),
  );
}

/** 시각 없이 확인(열 때 · 타이머 — 만료는 evaluateLicense가 센다). */
export function readLicenseToken(token: string, userId: string): TokenCheck {
  return checkLicenseToken(token, { userId });
}
