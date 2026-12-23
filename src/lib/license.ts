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
  /** 서버가 서명한 토큰(B.141 LK-D1) — 열 때 본체가 다시 확인하고 tier · expiresAt · iat을 여기서 다시 읽는다. */
  token: string;
  /** 본체가 본 가장 늦은 기기 시각(ms, B.141 LK-D2) — 시계를 되돌려도 나이 · 만료는 이 시각으로 센다. */
  seenAt: number;
  /** 토큰 발급 시각(초, B.141 LK-D1b) — 옛 토큰 다시 보내기 막기(floor)와 견준다. */
  iat: number;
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
/** 시계가 이만큼 넘게 뒤로 가면(지금 < seenAt − 이 값) 바로 다시 확인한다(B.141 LK-D2). */
export const CLOCK_BACK_MS = 10 * 60 * 1000;

export function evaluateLicense(cache: LicenseCache | null, now: number): LicenseEval {
  if (!cache) return { tier: 'free', status: 'none', stale: false };
  // B.141 LK-D2: 시각은 지금과 본 가장 늦은 시각 중 늦은 쪽으로 센다(시계를 되돌려도 나이가 줄지 않음).
  const t = Math.max(now, cache.seenAt);
  if (t > cache.expiresAt) return { tier: 'free', status: 'expired', stale: true };
  const age = t - cache.lastVerified;
  const back = now < cache.seenAt - CLOCK_BACK_MS; // 시계가 뒤로 감 — 등급은 두고 바로 다시 확인(RS-D8을 대신함)
  if (age <= REVERIFY_MS) return { tier: cache.tier, status: 'active', stale: back };
  if (age <= GRACE_MS) return { tier: cache.tier, status: 'grace', stale: true };
  return { tier: 'free', status: 'expired', stale: true };
}

/** 본 시각을 앞으로만 옮긴다(B.141 LK-D2) — 바뀌었으면 새 캐시, 아니면 같은 캐시. */
export function touchSeenAt(cache: LicenseCache, now: number): LicenseCache {
  return now > cache.seenAt ? { ...cache, seenAt: now } : cache;
}

/** 토큰에서 읽은 값(B.141 LK-D1 — 옛 VerifyOk). expiresAt · licenseExpiresAt은 ms, iat은 초. */
export interface TokenClaims {
  tier: Tier;
  expiresAt: number;
  /** 키(구독)의 진짜 만료(ms) — 토큰 lexp(B.126 LA-D8 Q2). 평생 · 모름이면 없음. */
  licenseExpiresAt?: number;
  /** 발급 시각(초) — floor와 같은 단위(LK-D1b). */
  iat: number;
}
/** UI → 본체 성공 메시지(B.141 LK-D1) — UI는 토큰을 확인하지 않고 그대로 넘긴다. 본체가 서명 · 클레임을 본다. */
export interface VerifyMsgOk {
  ok: true;
  token: string;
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
export type VerifyResult = VerifyMsgOk | (VerifyErr & { offline?: boolean });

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

/** 확인한 토큰 + 키 + 현재시각 + 지금 Figma 사용자 id → 저장할 캐시(B.126 · B.141 — 확인에 성공하면 seenAt = now). */
export function cacheFromVerify(key: string, c: TokenClaims, token: string, now: number, userId: string): LicenseCache {
  return {
    key,
    tier: c.tier,
    expiresAt: c.expiresAt,
    lastVerified: now,
    userId,
    ...(c.licenseExpiresAt ? { licenseExpiresAt: c.licenseExpiresAt } : {}),
    token,
    seenAt: now,
    iat: c.iat,
  };
}

/** 저장된 캐시의 값을 토큰에서 다시 읽은 값으로 바꾼다(B.141 LK-D1 — 저장된 tier · 날짜는 믿지 않음). */
export function withTokenClaims(cache: LicenseCache, c: TokenClaims): LicenseCache {
  const { licenseExpiresAt: _old, ...rest } = cache;
  return { ...rest, tier: c.tier, expiresAt: c.expiresAt, iat: c.iat, ...(c.licenseExpiresAt ? { licenseExpiresAt: c.licenseExpiresAt } : {}) };
}

/** 사용자 id → 받지 않을 토큰 iat 상한(초) 표(B.141 LK-D1b, 저장소 `dsl.licenseFloor`). */
export type LicenseFloor = Record<string, number>;
export function normalizeLicenseFloor(raw: unknown): LicenseFloor {
  const out: LicenseFloor = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  return out;
}
/** 이 사용자의 floor 이하 iat이면 받지 않는다(키와 상관없이). */
export function belowFloor(floor: LicenseFloor, userId: string, iat: number): boolean {
  const f = floor[userId];
  return typeof f === 'number' && iat <= f;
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
  // B.141 LK-D1 · LK-D2: 토큰 · 본 시각이 없는 캐시(옛 모양)는 버린다 — 출시 전이라 실제 사용자는 판매자 시험 계정뿐.
  if (typeof o.token !== 'string' || !o.token) return null;
  if (typeof o.seenAt !== 'number' || !Number.isFinite(o.seenAt)) return null;
  const iat = typeof o.iat === 'number' && Number.isFinite(o.iat) ? o.iat : 0; // 열 때 토큰에서 다시 읽는다
  const lic = typeof o.licenseExpiresAt === 'number' && o.licenseExpiresAt > 0 ? { licenseExpiresAt: o.licenseExpiresAt } : {};
  return { key: o.key, tier, expiresAt: o.expiresAt, lastVerified: o.lastVerified, userId: o.userId, ...lic, token: o.token, seenAt: o.seenAt, iat };
}
