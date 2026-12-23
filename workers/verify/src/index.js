/* ============================================================
   Cloudflare Worker — 라이선스 검증기 (수익화 검증 방식 C)
   POST /verify { key, user, pluginId?, confirm? }  (B.126 — 키 1개 = Figma 계정 1개, ia-v4 §4.10)
     · user = SHA-256("{PLUGIN_ID}:{figma.currentUser.id}") base64url(원래 id는 받지 않는다).
     · Polar POST /v1/license-keys/validate(조직 + 혜택 · Polar-Version 고정 — B.135 PL-D2 · PL-D7) →
       Durable Object KeyBinding(이름 = SHA-256("polar:" + Polar 키 id) — 회전해도 같음, B.135 PL-D1) 안 { user, boundAt, resets } 로 계정 묶음(B.134 RS-D9).
       처음이면 confirm 없이는 { valid:false, code:'confirm' }, confirm:true면 묶고 토큰.
       다른 user면 { valid:false, code:'taken' }. 토큰 클레임 sub = user.
     CORS: 플러그인 UI iframe에서 호출하므로 모든 응답에 CORS 헤더 + OPTIONS 프리플라이트 처리.
   플러그인은 공개키로 토큰을 검증하고 clientStorage에 캐시(오프라인 grace).
   비밀(개인키·Polar 토큰)은 Worker secret/vars로만 보관 — 디자인 데이터는 다루지 않음.

   환경(Settings → Variables/Secrets):
     LICENSE_PRIVATE_JWK  (secret) P-256 개인키 JWK(JSON 문자열). scripts/gen-license-keys.mjs로 생성.
     LICENSE_ISS          (var)    licenseConfig.LICENSE_ISS 와 동일.
     LICENSE_AUD          (var)    licenseConfig.LICENSE_AUD 와 동일(= pluginId).
     TOKEN_TTL_DAYS       (var, 선택) 토큰 수명(기본 30). 플러그인이 주기적으로 재검증.
     POLAR_API            (var)    https://api.polar.sh(시험은 https://sandbox-api.polar.sh).
     POLAR_API_VERSION    (var)    Polar-Version 머리(예: 2027-01). 분기마다 갈아 끼운다(README — B.135 PL-D7).
     POLAR_ORGANIZATION_ID (var)   우리 Polar 조직 id. 다른 조직의 키는 Polar가 Not found.
     POLAR_BENEFIT_ID     (var)    License Keys 혜택 id(연 구독 · 평생 두 상품에 같이 붙임 — PL-D2).
     POLAR_ACCESS_TOKEN   (secret) 조직 토큰(license_keys:write).
                                   다섯 중 하나라도 비면 Polar를 부르지 않고 모든 키를 거부(설정 누락 — 실패 쪽으로 닫음).
     KEY_BINDING          (Durable Object) 키 해시 → 계정 묶음(B.126 LA-D2 · B.134 RS-D9). 옮기기는 README "계정 옮기기".
     UNBIND_SECRET        (secret) POST /admin/unbind 의 Bearer 비밀(판매자 계정 옮기기). 없으면 그 경로는 늘 401.
   ============================================================ */

const DAY_MS = 24 * 60 * 60 * 1000;

// 플러그인 UI는 별도 출처(브라우저 iframe)에서 호출하므로 CORS가 필요하다.
// B.142 SE-D7: `*` 그대로 — 플러그인 창은 고정 출처가 없고(null), 서버는 쿠키 · 로그인을 쓰지 않는다. 남용은 요청 한도가 막는다.
// application/x-www-form-urlencoded가 아닌 JSON 본문은 프리플라이트(OPTIONS)를 유발 → 응답마다 CORS 헤더 부여.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...CORS } });

function b64urlFromString(s) {
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlFromBytes(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return b64urlFromString(bin);
}

/** ES256(JWT) 서명 — P-256 개인키 JWK. */
async function signJwt(payload, privateJwk) {
  const header = { alg: 'ES256', typ: 'JWT' };
  const signingInput = `${b64urlFromString(JSON.stringify(header))}.${b64urlFromString(JSON.stringify(payload))}`;
  const key = await crypto.subtle.importKey('jwk', privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${b64urlFromBytes(new Uint8Array(sig))}`;
}

/** 토큰 발급: tier=paid, exp=min(capMs, now+TTL).
 *  capMs: 0/유한하지 않음 = 줄이지 않음 → TTL만. B.135 PL-D4: 끝나는 날이 정해진 구독(ends_at)만 넣는다(지난 시각은 부르는 쪽이 inactive로 막음).
 *  keyExpiryMs > 0이면 토큰에 lexp(초) — 플러그인 키 줄 날짜(B.126 LA-D8 Q2 · B.135 PL-D4). 평생 키는 넣지 않음. */
async function issueToken(env, capMs, user, keyExpiryMs = 0) {
  const ttlDays = Number(env.TOKEN_TTL_DAYS || 30);
  const now = Date.now();
  let exp = now + ttlDays * DAY_MS;
  if (Number.isFinite(capMs) && capMs > 0 && capMs < exp) exp = capMs;
  const payload = {
    tier: 'paid',
    iss: env.LICENSE_ISS,
    aud: env.LICENSE_AUD,
    iat: Math.floor(now / 1000),
    exp: Math.floor(exp / 1000),
    sub: user,
  };
  if (Number.isFinite(keyExpiryMs) && keyExpiryMs > 0) payload.lexp = Math.floor(keyExpiryMs / 1000);
  return signJwt(payload, JSON.parse(env.LICENSE_PRIVATE_JWK));
}

/** Polar 설정 다섯(B.135 PL-D2). 하나라도 비면 null — 그때는 키 검증을 거부한다. */
function polarConfig(env) {
  const v = (k) => String(env[k] ?? '').trim();
  const cfg = { api: v('POLAR_API').replace(/\/+$/, ''), version: v('POLAR_API_VERSION'), org: v('POLAR_ORGANIZATION_ID'), benefit: v('POLAR_BENEFIT_ID'), token: v('POLAR_ACCESS_TOKEN') };
  return Object.values(cfg).every(Boolean) ? cfg : null;
}
const SETUP_MISSING = 'Server setup missing (POLAR_API · POLAR_API_VERSION · POLAR_ORGANIZATION_ID · POLAR_BENEFIT_ID · POLAR_ACCESS_TOKEN)';

/** 키 판정 실패(PL-D5) — 서버 code로 넘긴다. */
class KeyRejected extends Error {
  constructor(code, error) {
    super(error);
    this.code = code;
  }
}

/** Polar 판 거절(B.141 LK-D4) — /verify가 이 글만 원문 그대로 싣는다(B.142 SE-D5 예외). */
class PolarVersionRejected extends Error {}

/**
 * Polar validate(B.135 PL-D5). 성공이면 답(JSON). 키 판정 실패면 KeyRejected(inactive · expired · invalid).
 * 그 밖(판 404 · 401 · 403 · 422 · 429 · 5xx · 네트워크 · JSON 아님)은 일반 Error → 부르는 쪽이 server.
 */
async function polarValidate(cfg, key) {
  const r = await fetch(`${cfg.api}/v1/license-keys/validate`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.token}`, 'Polar-Version': cfg.version },
    body: JSON.stringify({ key, organization_id: cfg.org, benefit_id: cfg.benefit }),
  });
  const body = await r.json().catch(() => null);
  if (r.status === 200 && body && typeof body === 'object') return body;
  if (r.status === 404 && body && body.error === 'ResourceNotFound') {
    // 판이 틀린 404와 가르기 — 답 머리 Polar-Version이 있으면 설정한 판과 같아야 키 판정으로 본다.
    const ver = r.headers.get('Polar-Version');
    if (!ver || ver === cfg.version) {
      const detail = String(body.detail ?? '').toLowerCase();
      if (detail.includes('no longer active')) throw new KeyRejected('inactive', 'Key is no longer active');
      if (detail.includes('has expired')) throw new KeyRejected('expired', 'Subscription expired');
      throw new KeyRejected('invalid', 'Invalid license key');
    }
  }
  // B.141 LK-D4: 판이 틀리거나 없어진 판 — Polar는 404 {"detail":"Not Found"}(error 없음 · Polar-Version 머리 없음).
  // 분기마다 판을 바꾸지 않으면 모든 확인이 이렇게 된다 → 로그에 따로 남긴다(Cloudflare Logs · wrangler tail).
  if (r.status === 404 && body && typeof body === 'object' && body.detail === 'Not Found' && !('error' in body)) {
    console.error(`[polar] API version rejected: Polar-Version ${cfg.version} — see README "판 갈아 끼우기"`);
    throw new PolarVersionRejected('Polar API version not accepted');
  }
  throw new Error(`Polar ${r.status}`);
}

/** 성공 답의 Polar 키 id(묶음 이름 — PL-D1). 빈 아닌 문자열이 아니면 throw(→ server). */
function polarKeyId(data) {
  if (typeof data.id !== 'string' || !data.id) throw new Error('Polar response has no key id');
  return data.id;
}

/** ISO 시각 → ms. 없거나 못 읽으면 0. */
const toMs = (v) => {
  const t = typeof v === 'string' && v ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? 0 : t;
};

/** SHA-256 → base64url(묶음 이름 — 원문을 저장하지 않는다). */
async function sha256b64url(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return b64urlFromBytes(new Uint8Array(d));
}

/** ISO 날짜(UTC YYYY-MM-DD). */
const today = () => new Date().toISOString().slice(0, 10);

/**
 * 키 하나 = 객체 하나(B.134 RS-D9). 메서드 안에서는 본문을 먼저 읽고, 그 뒤 storage 말고는 기다리지 않는다 —
 * 그래서 같은 객체에 온 요청은 하나씩 처리된다(두 계정이 동시에 와도 먼저 온 쪽만 묶임).
 *   POST /bind { user, confirm } → { result: 'ok' | 'confirm' | 'taken' }
 *   POST /unbind {}              → { result: 'ok' | 'none', resets }
 *   POST /peek {}                → { bound, resets }(바꾸지 않음)
 */
export class KeyBinding {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const body = await request.json().catch(() => ({}));
    const raw = await this.ctx.storage.get('rec');
    const rec = raw && typeof raw === 'object' ? raw : null;
    const resets = rec && Array.isArray(rec.resets) ? rec.resets : [];
    const bound = rec && typeof rec.user === 'string' && rec.user ? rec.user : '';
    const out = (o) => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json' } });
    if (path === '/peek') return out({ bound: !!bound, resets });
    if (path === '/unbind') {
      if (!bound) return out({ result: 'none', resets });
      const next = [today(), ...resets];
      await this.ctx.storage.put('rec', { user: null, boundAt: null, resets: next });
      return out({ result: 'ok', resets: next });
    }
    // /bind — user null(판매자가 비움)은 없음과 같다(LA-D4).
    const user = typeof body.user === 'string' ? body.user : '';
    if (!bound) {
      if (body.confirm !== true) return out({ result: 'confirm' });
      await this.ctx.storage.put('rec', { user, boundAt: new Date().toISOString(), resets });
      return out({ result: 'ok' });
    }
    return out({ result: bound === user ? 'ok' : 'taken' });
  }
}

/** 묶음 객체 부르기 — 이름 = SHA-256("polar:" + Polar 키 id) base64url(B.135 PL-D1 — 회전해도 같은 묶음). */
async function callBinding(env, keyId, path, body) {
  const ns = env.KEY_BINDING;
  const stub = ns.get(ns.idFromName(await sha256b64url(`polar:${keyId}`)));
  const r = await stub.fetch(`https://do${path}`, { method: 'POST', body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`binding ${r.status}`);
  return r.json();
}

/** 일정 시간 비교 — 두 값을 SHA-256한 뒤 바이트 XOR 누적(node · Workers 모두). */
async function sameSecret(a, b) {
  const [x, y] = await Promise.all([a, b].map(async (v) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))));
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

/** POST /admin/unbind { key, check? } — 판매자 계정 옮기기(LA-D4 · RS-D9). 1년 1번은 답의 resets로 판매자가 본다(코드는 막지 않음).
 *  B.135 PL-D1: 묶음 이름이 Polar 키 id라 먼저 Polar validate로 id를 얻는다. 키 판정 실패 404 · Polar 문제 502. */
async function adminUnbind(request, env) {
  // B.142 SE-D2: 요청 한도 — IP마다 60초에 5번. 비밀을 보기 전에 센다(틀린 비밀도 한 번). 바인딩이 없으면(로컬 · 테스트) 건너뛴다.
  if (env.UNBIND_LIMIT && typeof env.UNBIND_LIMIT.limit === 'function') {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const { success } = await env.UNBIND_LIMIT.limit({ key: ip });
    if (!success) return json({ error: 'Too many requests — try again in a minute' }, 429);
  }
  const auth = request.headers.get('Authorization') || '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!env.UNBIND_SECRET || !given || !(await sameSecret(given, env.UNBIND_SECRET))) return json({ error: 'Unauthorized' }, 401);
  let req;
  try {
    req = await request.json();
  } catch {
    return json({ error: 'Bad request body' }, 400);
  }
  if (!req || typeof req !== 'object' || Array.isArray(req)) return json({ error: 'Bad request body' }, 400);
  const key = typeof req.key === 'string' ? req.key.trim() : '';
  if (!key) return json({ error: 'Missing key' }, 400);
  const cfg = polarConfig(env);
  if (!cfg) return json({ error: SETUP_MISSING, code: 'server' }, 500);
  if (!env.KEY_BINDING) return json({ error: 'Server setup missing (KEY_BINDING)', code: 'server' }, 500);
  try {
    let keyId;
    try {
      keyId = polarKeyId(await polarValidate(cfg, key));
    } catch (e) {
      if (e instanceof KeyRejected) return json({ error: 'Key not found at Polar', code: e.code }, 404);
      throw e;
    }
    // 먼저 보기(check: true) — 바꾸지 않고 묶임 여부와 resets만(판매자가 1년 1번을 보고 정한다).
    if (req.check === true) return json(await callBinding(env, keyId, '/peek', {}));
    const r = await callBinding(env, keyId, '/unbind', {});
    if (r.result !== 'ok') return json({ error: 'Not bound', resets: r.resets || [] }, 404);
    return json({ ok: true, resets: r.resets });
  } catch (e) {
    return json({ error: `Server error: ${e && e.message ? e.message : e}`, code: 'server' }, 502);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return json({ valid: false, error: 'POST only' }, 405);
    if (new URL(request.url).pathname === '/admin/unbind') return adminUnbind(request, env);

    // B.141 LK-D5: /verify 요청 한도 — IP마다 60초에 30번(Workers Rate Limiting). 바인딩이 없으면(로컬 · 테스트) 건너뛴다.
    if (env.VERIFY_LIMIT && typeof env.VERIFY_LIMIT.limit === 'function') {
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const { success } = await env.VERIFY_LIMIT.limit({ key: ip });
      if (!success) return json({ valid: false, error: 'Too many requests — try again in a minute', code: 'server' }, 429);
    }

    let req;
    try {
      req = await request.json();
    } catch {
      return json({ valid: false, error: 'Bad request body' }, 400);
    }
    // 본문이 객체가 아니면(null · 문자열 · 배열) 같은 400(RA-D8 ③).
    if (!req || typeof req !== 'object' || Array.isArray(req)) return json({ valid: false, error: 'Bad request body' }, 400);
    const key = typeof req.key === 'string' ? req.key.trim() : '';
    if (!key) return json({ valid: false, error: 'No license key' }, 400);
    // 사용자 해시(B.126). 없으면 옛 플러그인의 요청 — code 없이 거절.
    const user = typeof req.user === 'string' && req.user ? req.user : '';
    if (!user) return json({ valid: false, error: 'No user info — update the plugin' }, 400);
    const confirm = req.confirm === true;

    // B.142 SE-D1: 관리자 키(ADMIN_KEYS)는 없앴다 — 값이 남아 있어도 읽지 않는다(그 키도 Polar로 간다).

    // Polar 설정이 없으면 어떤 키도 받지 않는다(설정 누락으로 아무 키나 통과하는 일을 막음 — PL-D2).
    const cfg = polarConfig(env);
    // B.142 SE-D5: 답에는 고정 글만 — 무엇이 빠졌는지는 로그로(Cloudflare Logs · wrangler tail).
    if (!cfg) {
      console.error(`[verify] ${SETUP_MISSING}`);
      return json({ valid: false, error: 'Server setup missing', code: 'server' }, 500);
    }
    if (!env.KEY_BINDING) {
      console.error('[verify] Server setup missing (KEY_BINDING)');
      return json({ valid: false, error: 'Server setup missing', code: 'server' }, 500);
    }

    try {
      // 1) 키 확인 — 조직 + 혜택(우리 상품의 키만). activate는 쓰지 않는다(Limit Activations 끔 — PL-D1).
      let data;
      try {
        data = await polarValidate(cfg, key);
      } catch (e) {
        if (e instanceof KeyRejected) return json({ valid: false, error: e.message, code: e.code }, 200);
        throw e;
      }
      const keyId = polarKeyId(data);
      // B.142 SE-D8: 성공 답의 키 상태 — 문자열인데 granted가 아니면(revoked · disabled) 끊긴 키. 없으면(옛 판) 지나간다.
      if (typeof data.status === 'string' && data.status !== 'granted') {
        return json({ valid: false, error: 'Key is no longer active', code: 'inactive' }, 200);
      }

      // 2) 구독 끝(PL-D4) · 환불(PL-D3). 판이 낮아 subscription · order가 없으면 그냥 지나간다(키 상태는 Polar가 이미 봄).
      const sub = data.subscription && typeof data.subscription === 'object' ? data.subscription : null;
      const endsMs = sub ? toMs(sub.ends_at) : 0;
      const now = Date.now();
      if (endsMs && endsMs <= now) return json({ valid: false, error: 'Key is no longer active', code: 'inactive' }, 200);
      if (data.order && typeof data.order === 'object' && data.order.status === 'refunded') {
        return json({ valid: false, error: 'Key was refunded', code: 'refunded' }, 200);
      }

      // 3) 계정 묶음(LA-D2 · LA-D3). user가 null이면 판매자가 옮기기로 비운 것 — 없음과 같다(LA-D4).
      //    읽기 · 판정 · 쓰기는 묶음 객체 하나가 차례로 한다(B.134 RS-D9).
      const b = await callBinding(env, keyId, '/bind', { user, confirm });
      if (b.result === 'confirm') return json({ valid: false, error: 'confirm', code: 'confirm' }, 200);
      if (b.result === 'taken') return json({ valid: false, error: 'Key is tied to another Figma account', code: 'taken' }, 200);
      if (b.result !== 'ok') throw new Error('binding result');

      // 4) 토큰(PL-D4): lexp = ends_at ?? 다음 갱신일(지난 시각이면 없음) · exp는 ends_at만으로 줄인다.
      const periodMs = sub ? toMs(sub.current_period_end) : 0;
      const lexpMs = endsMs || (periodMs > now ? periodMs : 0);
      const token = await issueToken(env, endsMs, user, lexpMs);
      return json({ token });
    } catch (e) {
      // B.142 SE-D5: 원문은 로그로만. 예외 — Polar 판 거절(LK-D4)은 판매자가 툴팁으로도 알아보게 그 글을 싣는다.
      if (e instanceof PolarVersionRejected) return json({ valid: false, error: `Server error: ${e.message}`, code: 'server' }, 502);
      console.error('[verify] server error:', e && e.message ? e.message : e);
      return json({ valid: false, error: 'Server error', code: 'server' }, 502);
    }
  },
};
