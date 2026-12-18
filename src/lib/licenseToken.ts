/* ============================================================
   licenseToken.ts — 서명된 라이선스 토큰(JWT) 검증 코어 (순수, crypto 의존 없음)
   M2.1: 위변조 방지. 서명 검증 원시연산은 호스트(WebCrypto)에서 주입(verifySig).
   - 서버는 비대칭 서명(예: ES256/EdDSA) JWT를 발급, 플러그인은 공개키로 검증.
   - 클레임(만료·발급자·대상·티어)은 여기서 순수 검사 → node --test로 검증.
   - 페이로드는 ASCII JSON 가정(라이선스 클레임: tier·날짜·식별자).
   ============================================================ */
import { isTier, Tier } from './entitlements';
import { t } from './i18n';
import type { VerifyOk, VerifyErr } from './license';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP: Record<string, number> = {};
for (let i = 0; i < B64.length; i++) LOOKUP[B64[i]] = i;

/** base64url → 바이트의 latin1 문자열(ASCII JSON 가정). atob/Buffer 비의존 — 어디서나 동작. */
export function base64UrlToString(input: string): string {
  let b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const rem = b64.length % 4;
  if (rem === 1) throw new Error(t('license.err.b64Len'));
  if (rem === 2) b64 += '==';
  else if (rem === 3) b64 += '=';
  let out = '';
  for (let i = 0; i < b64.length; i += 4) {
    const c0 = LOOKUP[b64[i]];
    const c1 = LOOKUP[b64[i + 1]];
    const e2 = b64[i + 2];
    const e3 = b64[i + 3];
    const c2 = e2 === '=' ? -1 : LOOKUP[e2];
    const c3 = e3 === '=' ? -1 : LOOKUP[e3];
    if (c0 === undefined || c1 === undefined || (e2 !== '=' && c2 === undefined) || (e3 !== '=' && c3 === undefined)) {
      throw new Error(t('license.err.b64Char'));
    }
    out += String.fromCharCode((c0 << 2) | (c1 >> 4));
    if (c2 !== -1) out += String.fromCharCode(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 !== -1) out += String.fromCharCode(((c2 & 3) << 6) | c3);
  }
  return out;
}

export interface Jwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  /** 서명 대상: `${headerB64}.${payloadB64}`. */
  signingInput: string;
  /** base64url 서명. */
  signatureB64: string;
}

/** JWT 문자열 → 구조 분해(서명 검증 전). 형식·디코드 오류는 throw. */
export function decodeJwt(token: string): Jwt {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error(t('license.err.notJwt'));
  const [h, p, s] = parts;
  const header = JSON.parse(base64UrlToString(h)) as Record<string, unknown>;
  const payload = JSON.parse(base64UrlToString(p)) as Record<string, unknown>;
  return { header, payload, signingInput: `${h}.${p}`, signatureB64: s };
}

export interface ClaimOpts {
  issuer?: string;
  audience?: string;
  /** 토큰 sub가 이 값(지금 사용자 해시)과 같아야 한다(B.126 LA-D6). */
  subject?: string;
}

/** 서명과 별개로 클레임 정책 검사(만료·nbf·iss·aud·sub·tier). exp/nbf는 초 단위(JWT 표준). */
export function validateLicenseClaims(
  payload: Record<string, unknown>,
  now: number,
  opts: ClaimOpts = {},
): VerifyOk | VerifyErr {
  if (typeof payload.exp !== 'number') return { ok: false, error: t('license.err.noExp') };
  const expiresAt = payload.exp * 1000;
  if (now >= expiresAt) return { ok: false, error: t('license.err.expired') };
  if (typeof payload.nbf === 'number' && now < payload.nbf * 1000) {
    return { ok: false, error: t('license.err.notYet') };
  }
  if (opts.issuer && payload.iss !== opts.issuer) return { ok: false, error: t('license.err.iss') };
  if (opts.audience && payload.aud !== opts.audience) return { ok: false, error: t('license.err.aud') };
  if (opts.subject && payload.sub !== opts.subject) return { ok: false, error: t('license.err.sub') };
  if (!isTier(payload.tier)) return { ok: false, error: t('license.err.tier') };
  // B.126 LA-D8 Q2: lexp(키 만료, 초)가 양수면 키 줄 날짜로 쓴다. 없으면(평생 · 옛 토큰) 날짜 글 없음.
  const lexp = typeof payload.lexp === 'number' && payload.lexp > 0 ? { licenseExpiresAt: payload.lexp * 1000 } : {};
  return { ok: true, tier: payload.tier as Tier, expiresAt, ...lexp };
}

/** 서명 검증 원시연산(호스트 WebCrypto 등에서 주입). signingInput/서명/alg → 유효 여부. */
export type SignatureVerifier = (signingInput: string, signatureB64: string, alg: string) => Promise<boolean>;

/**
 * 서명 검증 + 클레임 검사 통합. alg=none은 거부(다운그레이드 공격 방지).
 * verifySig가 false면 즉시 실패 — 위변조 토큰을 신뢰하지 않는다.
 */
export async function verifyLicenseToken(
  token: string,
  now: number,
  opts: ClaimOpts,
  verifySig: SignatureVerifier,
): Promise<VerifyOk | VerifyErr> {
  let jwt: Jwt;
  try {
    jwt = decodeJwt(token);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : t('license.err.decode') };
  }
  const alg = typeof jwt.header.alg === 'string' ? jwt.header.alg : '';
  if (!alg || alg.toLowerCase() === 'none') return { ok: false, error: t('license.err.alg') };

  let sigOk = false;
  try {
    sigOk = await verifySig(jwt.signingInput, jwt.signatureB64, alg);
  } catch {
    sigOk = false;
  }
  if (!sigOk) return { ok: false, error: t('license.err.sig') };

  return validateLicenseClaims(jwt.payload, now, opts);
}
