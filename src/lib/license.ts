/* ============================================================
   license.ts — 라이선스 캐시 평가 / 검증 응답 파싱 (순수, figma·network 의존 없음)
   M2: 외부 키 검증의 "두뇌". 실제 fetch·clientStorage는 code.ts(부수효과)에서.
   원칙: 만료 전이면 적용, 오프라인이면 grace 동안 유지, grace 초과 시 강등(free).
   ============================================================ */
import { t } from './i18n';
import { Tier, normalizeLegacyTier } from './entitlements';

export interface LicenseCache {
  /** 사용자 라이선스 키. */
  key: string;
  /** 검증 서버가 부여한 티어. */
  tier: Tier;
  /** 구독 만료 시각(ms epoch). */
  expiresAt: number;
  /** 마지막 성공 검증 시각(ms epoch). */
  lastVerified: number;
  /** 묶인 Figma 사용자 id(원래 값 — 이 기기에만 있고 서버로 보내지 않는다. B.126 LA-D6). 지금 사용자와 다르면 쓰지 않는다. */
  userId: string;
  /** 키(구독)의 진짜 만료(ms) — 키 줄 날짜(B.126 LA-D8). 없으면 날짜 글 없음. 유료 판정에는 쓰지 않는다. */
  licenseExpiresAt?: number;
}

/** 이 주기보다 오래되면 온라인 시 재검증 권장. */
export const REVERIFY_MS = 24 * 60 * 60 * 1000; // 24시간
/** 재검증 실패(오프라인) 시 캐시 티어를 유지하는 최대 기간. */
export const GRACE_MS = 14 * 24 * 60 * 60 * 1000; // 14일

export type LicenseStatus = 'active' | 'grace' | 'expired' | 'none';

export interface LicenseEval {
  /** 실제 적용할 티어. */
  tier: Tier;
  status: LicenseStatus;
  /** 온라인 시 재검증이 필요한가. */
  stale: boolean;
}

/**
 * 캐시 + 현재시각 → 적용 티어/상태.
 * - 캐시 없음 → free/none
 * - 구독 만료(now>expiresAt) → free/expired
 * - 만료 전 & 최근 검증 → active
 * - 만료 전 & 검증 오래됨(≤grace) → grace(티어 유지, 재검증 필요)
 * - 만료 전 & grace 초과 → free/expired(장기 미검증 강등)
 */
export function evaluateLicense(cache: LicenseCache | null, now: number): LicenseEval {
  if (!cache) return { tier: 'free', status: 'none', stale: false };
  if (now > cache.expiresAt) return { tier: 'free', status: 'expired', stale: true };

  const age = now - cache.lastVerified;
  // 마지막 확인이 미래(기기 시계를 뒤로 돌림) — 등급은 두고 바로 다시 확인한다(B.134 RS-D8).
  if (age < 0) return { tier: cache.tier, status: 'active', stale: true };
  if (age <= REVERIFY_MS) return { tier: cache.tier, status: 'active', stale: false };
  if (age <= GRACE_MS) return { tier: cache.tier, status: 'grace', stale: true };
  return { tier: 'free', status: 'expired', stale: true };
}

export interface VerifyOk {
  ok: true;
  tier: Tier;
  expiresAt: number;
  /** 키(구독)의 진짜 만료(ms) — 토큰 lexp(B.126 LA-D8 Q2). 평생 · 모름이면 없음. */
  licenseExpiresAt?: number;
}
/** 서버가 붙여 보내는 거부 사유(workers/verify) — 화면 줄 문구 license.err.server.{code}를 고른다. */
/** B.126: taken = 다른 Figma 계정에 묶인 키 · refunded = 환불 · confirm = 처음 묶기 전 확인(오류 아님 — 글 없음). limit 없앰. B.135: inactive = Polar 키 회수(구독 끝 · 환불 · 판매자가 끔). */
export type VerifyErrCode = 'expired' | 'invalid' | 'inactive' | 'taken' | 'refunded' | 'confirm' | 'server';
export const VERIFY_ERR_CODES: readonly VerifyErrCode[] = ['expired', 'invalid', 'inactive', 'taken', 'refunded', 'confirm', 'server'];
/** 이 사유로 거절되면 저장해 둔 라이선스를 지운다(LA-D6). server · 오프라인은 남긴다(grace). */
export const DROP_CACHE_CODES: readonly VerifyErrCode[] = ['expired', 'invalid', 'inactive', 'taken', 'refunded', 'confirm'];

/**
 * 서버 거절 뒤 캐시를 지울까(LA-D6) — 사유가 DROP_CACHE_CODES이고, 그 키가 캐시의 키이며, 캐시 주인이 지금 사용자일 때만.
 * (같은 컴퓨터에서 다른 계정이 남의 키를 확인해도 주인의 캐시는 지우지 않는다.)
 */
export function shouldDropCache(cache: LicenseCache | null, key: string, code: VerifyErrCode | undefined, userId: string | null): boolean {
  if (!cache || !code || !userId) return false;
  return DROP_CACHE_CODES.includes(code) && cache.key === key && cache.userId === userId;
}
export function isVerifyErrCode(v: unknown): v is VerifyErrCode {
  return typeof v === 'string' && (VERIFY_ERR_CODES as readonly string[]).includes(v);
}
export interface VerifyErr {
  ok: false;
  /** 원문 사유(서버 error · 플러그인 쪽 기술 사유 · 예외 메시지) — 화면에서는 툴팁으로만. 오프라인이면 없다. */
  error?: string;
  /** 서버가 알려 준 거부 사유. 없거나 모르는 값이면 화면 줄은 license.verifyFailed. */
  code?: VerifyErrCode;
}

/**
 * UI(검증 수행) → code(캐시·적용)로 전달되는 검증 결과.
 * `offline: true`는 **캐시 티어를 grace로 유지하라**는 신호이므로, 서버에 도달한 뒤의 실패
 * (서명 불일치·클레임 오류·5xx·비JSON 응답)에는 절대 붙이지 않는다 — 페이월 페일오픈이 된다.
 * 오직 fetch 자체가 실패(연결 불가)했을 때만 붙인다.
 */
export type VerifyResult = VerifyOk | (VerifyErr & { offline?: boolean });

/**
 * 검증 서버 응답에서 서명 토큰(JWT)을 꺼낸다.
 * 서명 없는 평문 응답(`{valid:true,tier:'paid'}`)은 페이월 우회 경로이므로 수용하지 않는다(M2.1).
 *
 * 다만 서버가 **명시적으로 거부**한 경우(`{valid:false,error}`)엔 그 사유를 그대로 전한다.
 * Worker는 만료·기기 활성화 한도 초과를 이 형태(status 200)로 알려주는데, 뭉뚱그려
 * "서명 토큰이 없는 응답"이라고만 하면 사용자가 무엇을 해야 할지 알 수 없다.
 * 실패 문구만 바꿀 뿐 `ok:true`로 승격시키지 않으므로 서명 없는 응답을 수용하는 것과 무관하다.
 */
export function extractSignedToken(
  json: unknown,
): { ok: true; token: string } | { ok: false; error: string; code?: VerifyErrCode } {
  if (!json || typeof json !== 'object') return { ok: false, error: t('license.err.badBody') };
  const o = json as { token?: unknown; valid?: unknown; error?: unknown; code?: unknown };
  if (typeof o.token === 'string' && o.token) return { ok: true, token: o.token };
  if (o.valid === false) {
    const error = typeof o.error === 'string' && o.error ? o.error : '';
    // 서버가 알려진 code를 붙였으면 error 유무와 상관없이 넘긴다(B.126 — confirm은 오류 글이 없다).
    if (isVerifyErrCode(o.code)) return { ok: false, error: error || o.code, code: o.code };
    if (error) return { ok: false, error };
  }
  return { ok: false, error: t('license.err.noToken') };
}

/** 성공 응답 + 키 + 현재시각 + 지금 Figma 사용자 id → 저장할 캐시(B.126). */
export function cacheFromVerify(key: string, v: VerifyOk, now: number, userId: string): LicenseCache {
  return { key, tier: v.tier, expiresAt: v.expiresAt, lastVerified: now, userId, ...(v.licenseExpiresAt ? { licenseExpiresAt: v.licenseExpiresAt } : {}) };
}

/**
 * clientStorage에서 읽은 캐시 정규화. 구 3티어(pro/team)는 paid로 승격.
 * 필수 필드(userId 포함 — B.126)가 없거나 tier를 알 수 없으면 null(손상 캐시 무시).
 */
export function normalizeLicenseCache(raw: unknown): LicenseCache | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.key !== 'string') return null;
  const tier = normalizeLegacyTier(o.tier);
  if (!tier) return null;
  if (typeof o.expiresAt !== 'number' || typeof o.lastVerified !== 'number') return null;
  // B.126: 사용자 id가 없는 캐시(옛 기기 방식)는 버린다 — 출시 전이라 실제 사용자는 없다.
  if (typeof o.userId !== 'string' || !o.userId) return null;
  const lic = typeof o.licenseExpiresAt === 'number' && o.licenseExpiresAt > 0 ? { licenseExpiresAt: o.licenseExpiresAt } : {};
  return { key: o.key, tier, expiresAt: o.expiresAt, lastVerified: o.lastVerified, userId: o.userId, ...lic };
}
