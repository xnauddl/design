/* ============================================================
   Cloudflare Worker — 라이선스 검증기 (수익화 검증 방식 C)
   POST /verify { key, user, pluginId?, confirm? }  (B.126 — 키 1개 = Figma 계정 1개, ia-v4 §4.10)
     · user = SHA-256("{PLUGIN_ID}:{figma.currentUser.id}") base64url(원래 id는 받지 않는다).
     · LS validate(instance 없이 — 상품 Activation limit은 비워 무제한) → 첫 주문 환불 확인(LS API) →
       Durable Object KeyBinding(이름 = SHA-256(key)) 안 { user, boundAt, resets } 로 계정 묶음(B.134 RS-D9 — 한 객체가 차례로 처리).
       처음이면 confirm 없이는 { valid:false, code:'confirm' }, confirm:true면 묶고 토큰.
       다른 user면 { valid:false, code:'taken' }. 토큰 클레임 sub = user.
     CORS: 플러그인 UI iframe에서 호출하므로 모든 응답에 CORS 헤더 + OPTIONS 프리플라이트 처리.
   플러그인은 공개키로 토큰을 검증하고 clientStorage에 캐시(오프라인 grace).
   비밀(개인키·LS 설정)은 Worker secret/vars로만 보관 — 디자인 데이터는 다루지 않음.

   환경(Settings → Variables/Secrets):
     LICENSE_PRIVATE_JWK  (secret) P-256 개인키 JWK(JSON 문자열). scripts/gen-license-keys.mjs로 생성.
     LICENSE_ISS          (var)    licenseConfig.LICENSE_ISS 와 동일.
     LICENSE_AUD          (var)    licenseConfig.LICENSE_AUD 와 동일(= pluginId).
     ADMIN_KEYS           (secret, 선택) 쉼표 구분 오너 관리자 키 — LS 없이 장기 paid 토큰 발급(테스트용).
     TOKEN_TTL_DAYS       (var, 선택) 토큰 수명(기본 30). 플러그인이 주기적으로 재검증.
     LS_STORE_ID          (var)    우리 LemonSqueezy 스토어 id. 이 스토어의 키만 받는다.
     LS_PRODUCT_ID        (var)    우리 상품 id(연 구독). 이 상품의 키만 받는다(다른 판매자 · 다른 상품의 LS 키 거부).
     LS_LIFETIME_PRODUCT_ID (var, 선택) 평생 상품 id(B.126 LA-D8). 이 상품의 키도 받는다.
                                   둘 중 하나라도 비어 있으면 모든 키 검증을 거부한다(설정 누락 — 실패 쪽으로 닫음).
     LS_API_KEY           (secret) LemonSqueezy API 키 — 주문 환불 확인(B.126 LA-D7). 없으면 code server.
     KEY_BINDING          (Durable Object) 키 해시 → 계정 묶음(B.126 LA-D2 · B.134 RS-D9). 옮기기는 README "계정 옮기기".
     UNBIND_SECRET        (secret) POST /admin/unbind 의 Bearer 비밀(판매자 계정 옮기기). 없으면 그 경로는 늘 401.
   ============================================================ */

const LS_VALIDATE = 'https://api.lemonsqueezy.com/v1/licenses/validate';
const LS_ORDERS = 'https://api.lemonsqueezy.com/v1/orders/';
const DAY_MS = 24 * 60 * 60 * 1000;

// 플러그인 UI는 별도 출처(브라우저 iframe)에서 호출하므로 CORS가 필요하다.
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

/** 토큰 발급: tier=paid, exp=min(라이선스 만료, now+TTL).
 *  licenseExpiryMs: 0/유한하지 않음 = 만료 없음(평생 라이선스) → TTL만 적용.
 *  과거 시각이면 그대로 캡 → 토큰이 즉시 만료되어 플러그인이 거부(만료 구독 방어). */
/** keyExpiryMs > 0이면 토큰에 lexp(키 만료, 초)를 담는다 — 플러그인 키 줄 날짜(B.126 LA-D8 Q2). 평생 · 관리자 키는 넣지 않음. */
async function issueToken(env, licenseExpiryMs, user, keyExpiryMs = 0) {
  const ttlDays = Number(env.TOKEN_TTL_DAYS || 30);
  const now = Date.now();
  let exp = now + ttlDays * DAY_MS;
  if (Number.isFinite(licenseExpiryMs) && licenseExpiryMs > 0 && licenseExpiryMs < exp) exp = licenseExpiryMs;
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

/** 우리 스토어 · 상품 설정(문자열). 비어 있으면 null — 그때는 키 검증을 거부한다. */
function productConfig(env) {
  const store = String(env.LS_STORE_ID ?? '').trim();
  const product = String(env.LS_PRODUCT_ID ?? '').trim();
  const lifetime = String(env.LS_LIFETIME_PRODUCT_ID ?? '').trim();
  return store && product ? { store, product, lifetime } : null;
}

/** LS 응답의 키가 우리 스토어 · 상품 것인가. LS는 validate 응답의 meta에 store_id · product_id(숫자)를 준다. */
function isOwnProduct(data, cfg) {
  const meta = (data && data.meta) || {};
  return String(meta.store_id ?? '') === cfg.store && [cfg.product, cfg.lifetime].filter(Boolean).includes(String(meta.product_id ?? ''));
}

async function lsCall(url, params) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  // 한도 초과(429) · LS 장애(5xx)는 키 판정이 아니다 — 던져서 code 'server'(플러그인은 캐시 유지). 4xx(없는 키 404 등)는 본문의 valid로 판정.
  if (r.status === 429 || r.status >= 500) throw new Error(`LemonSqueezy ${r.status}`);
  return r.json();
}

/** SHA-256 → base64url(묶음 객체 이름 — 키 원문을 저장하지 않는다). */
async function sha256b64url(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return b64urlFromBytes(new Uint8Array(d));
}

/** 첫 주문이 환불됐나(LA-D7). 'refunded' | 'ok'. 호출 실패는 throw(→ server). 부분 환불(partial_refund)은 통과. */
async function orderRefunded(env, orderId) {
  if (!env.LS_API_KEY) throw new Error('LS_API_KEY missing');
  if (orderId == null || orderId === '') throw new Error('order_id missing');
  const r = await fetch(LS_ORDERS + encodeURIComponent(String(orderId)), {
    headers: { Accept: 'application/vnd.api+json', Authorization: `Bearer ${env.LS_API_KEY}` },
  });
  if (!r.ok) throw new Error(`order lookup ${r.status}`);
  const j = await r.json();
  const st = j && j.data && j.data.attributes ? j.data.attributes.status : undefined;
  return st === 'refunded' ? 'refunded' : 'ok';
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

/** 묶음 객체 부르기 — 이름 = 키의 SHA-256 base64url. */
async function callBinding(env, key, path, body) {
  const ns = env.KEY_BINDING;
  const stub = ns.get(ns.idFromName(await sha256b64url(key)));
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

/** POST /admin/unbind { key } — 판매자 계정 옮기기(LA-D4 · RS-D9). 1년 1번은 답의 resets로 판매자가 본다(코드는 막지 않음). LS는 부르지 않는다. */
async function adminUnbind(request, env) {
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
  if (!env.KEY_BINDING) return json({ error: 'Server setup missing (KEY_BINDING)', code: 'server' }, 500);
  try {
    // 먼저 보기(check: true) — 바꾸지 않고 묶임 여부와 resets만(판매자가 1년 1번을 보고 정한다).
    if (req.check === true) return json(await callBinding(env, key, '/peek', {}));
    const r = await callBinding(env, key, '/unbind', {});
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

    // 오너 관리자 키(선택) — LS 없이 장기 paid 토큰(스모크 테스트용). 묶지 않지만 sub는 넣는다(플러그인이 sub를 본다).
    const adminKeys = (env.ADMIN_KEYS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (adminKeys.includes(key)) {
      const token = await issueToken(env, Date.now() + 365 * DAY_MS, user);
      return json({ token });
    }

    // 우리 스토어 · 상품 설정이 없으면 어떤 키도 받지 않는다(설정 누락으로 아무 LS 키나 통과하는 일을 막음).
    const cfg = productConfig(env);
    if (!cfg) return json({ valid: false, error: 'Server setup missing (LS_STORE_ID · LS_PRODUCT_ID)', code: 'server' }, 500);
    if (!env.KEY_BINDING) return json({ valid: false, error: 'Server setup missing (KEY_BINDING)', code: 'server' }, 500);

    try {
      // 1) 키 자체 확인 — instance 없이(상품 Activation limit 비움 = 무제한). activate는 쓰지 않는다(B.126).
      const data = await lsCall(LS_VALIDATE, { license_key: key });
      const lk = data.license_key || {};
      if (lk.status === 'expired') return json({ valid: false, error: 'Subscription expired', code: 'expired' }, 200);
      if (data.valid !== true) return json({ valid: false, error: data.error || 'Invalid license key', code: 'invalid' }, 200);
      if (!isOwnProduct(data, cfg)) return json({ valid: false, error: 'Not a license key for this plugin', code: 'invalid' }, 200);

      // 2) 첫 주문 환불 확인(LA-D7). 조회 실패는 아래 catch → server(플러그인은 캐시 유지).
      if ((await orderRefunded(env, data.meta && data.meta.order_id)) === 'refunded') {
        return json({ valid: false, error: 'Key was refunded', code: 'refunded' }, 200);
      }

      // 3) 계정 묶음(LA-D2 · LA-D3). user가 null이면 판매자가 옮기기로 비운 것 — 없음과 같다(LA-D4).
      //    읽기 · 판정 · 쓰기는 묶음 객체 하나가 차례로 한다(B.134 RS-D9 — KV는 동시에 둘 다 묶일 수 있었음).
      const b = await callBinding(env, key, '/bind', { user, confirm });
      if (b.result === 'confirm') return json({ valid: false, error: 'confirm', code: 'confirm' }, 200);
      if (b.result === 'taken') return json({ valid: false, error: 'Key is tied to another Figma account', code: 'taken' }, 200);
      if (b.result !== 'ok') throw new Error('binding result');

      // 라이선스 만료(구독 종료일). 형식 불량(NaN)은 0(만료 없음)으로 처리해 토큰 시각이 오염되지 않게 한다.
      const parsedExpiry = lk.expires_at ? Date.parse(lk.expires_at) : 0;
      const expiryMs = Number.isNaN(parsedExpiry) ? 0 : parsedExpiry;
      const token = await issueToken(env, expiryMs, user, expiryMs);
      return json({ token });
    } catch (e) {
      return json({ valid: false, error: `Server error: ${e && e.message ? e.message : e}`, code: 'server' }, 502);
    }
  },
};
