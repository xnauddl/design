/* 워커(라이선스 검증기) 테스트 — CORS · validate · 환불 · 계정 묶음(B.126 · B.134 RS-D9 — Durable Object, 가짜는 이름별 진짜 KeyBinding + 차례 줄) · 만료 캡.
   globalThis.fetch를 목으로 가로채 LemonSqueezy 응답을 시나리오별로 주입한다.
   서명은 즉석 생성한 P-256 키쌍으로 검증한다(env.LICENSE_PRIVATE_JWK 주입). */
import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto as crypto } from 'node:crypto';
import worker, { KeyBinding } from '../workers/verify/src/index.js';

const LS = {
  validate: 'https://api.lemonsqueezy.com/v1/licenses/validate',
};
const ORDERS = 'https://api.lemonsqueezy.com/v1/orders/';
const DAY = 24 * 60 * 60 * 1000;

let env; // 워커 환경(개인키 포함)
let publicKey; // 토큰 서명 검증용
let handlers; // { validate?, order? } → LS 응답(JSON 본문) 또는 그 함수(order는 { status, body })
let kv; // 묶음 객체 저장(Map: 객체 이름 = 키 해시 → 기록 JSON)
let calls; // 호출된 LS 엔드포인트 기록(순서)
const realFetch = globalThis.fetch;

before(async () => {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  publicKey = kp.publicKey;
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  env = {
    LICENSE_PRIVATE_JWK: JSON.stringify(priv),
    LICENSE_ISS: 'design-system-linker-license',
    LICENSE_AUD: 'design-system-linker',
    TOKEN_TTL_DAYS: '30',
    LS_STORE_ID: '11',
    LS_PRODUCT_ID: '22',
    LS_API_KEY: 'test-api-key',
  };
});

beforeEach(() => {
  handlers = { order: { status: 200, body: { data: { attributes: { status: 'paid' } } } } };
  calls = [];
  kv = new Map();
  env.KEY_BINDING = fakeNamespace();
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.startsWith(ORDERS)) {
      calls.push('order');
      const o = typeof handlers.order === 'function' ? handlers.order() : handlers.order;
      return new Response(JSON.stringify(o.body ?? {}), { status: o.status ?? 200, headers: { 'Content-Type': 'application/json' } });
    }
    const name = Object.keys(LS).find((k) => LS[k] === u) || u;
    calls.push(name);
    const h = handlers[name];
    let body = typeof h === 'function' ? h() : h;
    // 성공 응답에 meta가 없으면 우리 스토어 · 상품 meta를 붙인다(대부분 시나리오는 우리 키). 다른 상품 시나리오는 meta를 직접 준다.
    if (body && body.valid === true && !('meta' in body)) body = { ...body, meta: { store_id: 11, product_id: 22, order_id: 7 } };
    return new Response(JSON.stringify(body ?? {}), { status: handlers.validateStatus ?? 200, headers: { 'Content-Type': 'application/json' } });
  };
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

/** 가짜 Durable Object 이름 공간 — 이름마다 진짜 KeyBinding 하나 · 요청은 객체마다 차례로(DO 처리 흉내). */
function fakeNamespace() {
  const objs = new Map();
  return {
    idFromName: (name) => name,
    get(name) {
      let o = objs.get(name);
      if (!o) {
        const storage = {
          get: async (k) => (k === 'rec' && kv.has(name) ? JSON.parse(kv.get(name)) : undefined),
          put: async (k, v) => { if (k === 'rec') kv.set(name, JSON.stringify(v)); },
        };
        o = { inst: new KeyBinding({ storage }, {}), chain: Promise.resolve() };
        objs.set(name, o);
      }
      const obj = o;
      return {
        fetch(url, init) {
          const run = obj.chain.then(() => obj.inst.fetch(new Request(url, init)));
          obj.chain = run.catch(() => {});
          return run;
        },
      };
    },
  };
}

const req = (body, method = 'POST') =>
  new Request('https://worker.example/verify', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });

function decodePayload(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
}
async function verifySig(token) {
  const [h, p, s] = token.split('.');
  const data = new TextEncoder().encode(`${h}.${p}`);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, Buffer.from(s, 'base64url'), data);
}
const iso = (ms) => new Date(ms).toISOString();

const OK = (days = 365) => ({ valid: true, license_key: { status: 'active', expires_at: iso(Date.now() + days * DAY) } });
const U1 = 'user-hash-1';
const U2 = 'user-hash-2';

/* ---------------- CORS ---------------- */
test('OPTIONS 프리플라이트 → 204 + CORS 헤더', async () => {
  const res = await worker.fetch(req(null, 'OPTIONS'), env);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.match(res.headers.get('access-control-allow-headers') || '', /content-type/i);
});

test('비-POST(GET) → 405지만 CORS 헤더 유지', async () => {
  const res = await worker.fetch(req(null, 'GET'), env);
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
});

test('confirm 응답에도 CORS 헤더가 붙는다', async () => {
  handlers.validate = OK();
  const res = await worker.fetch(req({ key: 'K', user: U1 }), env);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
});

/* ---------------- B.126 계정 묶음 ---------------- */
test('처음 확인 → code confirm(토큰 없음 · 묶음에 아무것도 안 적음) · error도 실음', async () => {
  handlers.validate = OK();
  const json = await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json();
  assert.equal(json.valid, false);
  assert.equal(json.code, 'confirm');
  assert.equal(json.error, 'confirm');
  assert.ok(!json.token);
  assert.equal(kv.size, 0);
  assert.deepEqual(calls, ['validate', 'order']);
});

test('confirm:true → 묶고 서명 토큰(sub = user) · 묶음 이름에 키 원문은 없다', async () => {
  handlers.validate = OK();
  const json = await (await worker.fetch(req({ key: 'SECRET-KEY', user: U1, confirm: true }), env)).json();
  assert.ok(json.token);
  assert.ok(await verifySig(json.token), '서명이 공개키로 검증되어야 함');
  const pl = decodePayload(json.token);
  assert.equal(pl.tier, 'paid');
  assert.equal(pl.sub, U1);
  assert.equal(pl.iss, env.LICENSE_ISS);
  assert.equal(pl.aud, env.LICENSE_AUD);
  assert.equal(kv.size, 1);
  const [k, v] = [...kv.entries()][0];
  assert.ok(!k.includes('SECRET'), '열쇠는 해시');
  const rec = JSON.parse(v);
  assert.equal(rec.user, U1);
  assert.deepEqual(rec.resets, []);
  assert.ok(!('instanceId' in json));
});

test('묶인 뒤 같은 user → 확인 없이 토큰', async () => {
  handlers.validate = OK();
  await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env);
  const json = await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json();
  assert.ok(json.token);
  assert.equal(decodePayload(json.token).sub, U1);
});

test('묶인 뒤 다른 user → taken(confirm:true여도)', async () => {
  handlers.validate = OK();
  await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env);
  for (const confirm of [undefined, true]) {
    const json = await (await worker.fetch(req({ key: 'K', user: U2, confirm }), env)).json();
    assert.equal(json.valid, false);
    assert.equal(json.code, 'taken');
    assert.ok(!json.token);
  }
  assert.equal(JSON.parse([...kv.values()][0]).user, U1, '묶음은 그대로');
});

test('판매자가 비운 기록(user null) → 없음과 같음 · 새로 묶어도 resets는 남김(LA-D4)', async () => {
  handlers.validate = OK();
  await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env);
  const slot = [...kv.keys()][0];
  kv.set(slot, JSON.stringify({ user: null, boundAt: null, resets: ['2027-01-02'] }));
  assert.equal((await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json()).code, 'confirm', '옛 계정의 백그라운드 확인도 confirm');
  const json = await (await worker.fetch(req({ key: 'K', user: U2, confirm: true }), env)).json();
  assert.ok(json.token);
  const rec = JSON.parse(kv.get(slot));
  assert.equal(rec.user, U2);
  assert.deepEqual(rec.resets, ['2027-01-02']);
});

test('user 없음 → 400 · code 없음(옛 플러그인)', async () => {
  const res = await worker.fetch(req({ key: 'K' }), env);
  assert.equal(res.status, 400);
  const json = await res.json();
  assert.equal(json.valid, false);
  assert.ok(!('code' in json));
  assert.deepEqual(calls, []);
});

test('KEY_BINDING이 없으면 500 code server(LS 호출 전)', async () => {
  const res = await worker.fetch(req({ key: 'K', user: U1 }), { ...env, KEY_BINDING: undefined });
  assert.equal(res.status, 500);
  assert.equal((await res.json()).code, 'server');
  assert.deepEqual(calls, []);
});

/* ---------------- 환불(LA-D7) ---------------- */
test('첫 주문 환불 → refunded(묶인 키여도)', async () => {
  handlers.validate = OK();
  await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env);
  handlers.order = { status: 200, body: { data: { attributes: { status: 'refunded', refunded: true } } } };
  const json = await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json();
  assert.equal(json.valid, false);
  assert.equal(json.code, 'refunded');
  assert.ok(!json.token);
});

test('부분 환불(partial_refund) → 통과', async () => {
  handlers.validate = OK();
  handlers.order = { status: 200, body: { data: { attributes: { status: 'partial_refund', refunded: true } } } };
  const json = await (await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env)).json();
  assert.ok(json.token);
});

test('주문 조회 실패(401 · 던짐 · API 키 없음) → 502 code server', async () => {
  handlers.validate = OK();
  handlers.order = { status: 401, body: {} };
  assert.equal((await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json()).code, 'server');
  handlers.order = () => { throw new Error('down'); };
  assert.equal((await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json()).code, 'server');
  handlers.order = { status: 200, body: { data: { attributes: { status: 'paid' } } } };
  const res = await worker.fetch(req({ key: 'K', user: U1 }), { ...env, LS_API_KEY: '' });
  assert.equal(res.status, 502);
  assert.equal((await res.json()).code, 'server');
});

test('주문 조회는 첫 주문 id로 · Bearer 키', async () => {
  handlers.validate = { ...OK(), meta: { store_id: 11, product_id: 22, order_id: 4242 } };
  let seen;
  const f = globalThis.fetch;
  globalThis.fetch = async (url, init) => { if (String(url).startsWith(ORDERS)) seen = { url: String(url), auth: init.headers.Authorization }; return f(url, init); };
  await worker.fetch(req({ key: 'K', user: U1 }), env);
  assert.equal(seen.url, ORDERS + '4242');
  assert.equal(seen.auth, 'Bearer test-api-key');
});

/* ---------------- 거부 사유 code ---------------- */
test('만료 키 → expired(원문 사유 유지)', async () => {
  handlers.validate = { valid: false, license_key: { status: 'expired' } };
  const json = await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json();
  assert.equal(json.valid, false);
  assert.equal(json.code, 'expired');
  assert.equal(json.error, 'Subscription expired');
});

test('없는 키 → invalid(LS 원문 유지)', async () => {
  handlers.validate = { valid: false, error: 'license_key not found' };
  const json = await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json();
  assert.equal(json.code, 'invalid');
  assert.equal(json.error, 'license_key not found');
  assert.deepEqual(calls, ['validate'], '무효 키면 주문 조회를 하지 않는다');
});

test('LS 호출이 던지면 502 + code server', async () => {
  handlers.validate = () => { throw new Error('LS down'); };
  const res = await worker.fetch(req({ key: 'K', user: U1 }), env);
  assert.equal(res.status, 502);
  const json = await res.json();
  assert.equal(json.code, 'server');
  assert.match(json.error, /LS down/);
});

test('LS 429 · 5xx(JSON 본문이어도) → 502 code server — invalid로 바꾸지 않는다(출시 전 검수 S1)', async () => {
  for (const st of [429, 500, 503]) {
    handlers.validate = { valid: false, error: 'Too Many Attempts.' };
    handlers.validateStatus = st;
    const res = await worker.fetch(req({ key: 'K', user: U1 }), env);
    assert.equal(res.status, 502, String(st));
    const json = await res.json();
    assert.equal(json.code, 'server', String(st));
    assert.match(json.error, new RegExp(`LemonSqueezy ${st}`));
  }
});

test('LS 404 없는 키 → 그대로 invalid', async () => {
  handlers.validate = { valid: false, error: 'license_key not found' };
  handlers.validateStatus = 404;
  const json = await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json();
  assert.equal(json.code, 'invalid');
});

test('deactivate 요청은 더 없다 — user 없으면 400, 있으면 보통 확인', async () => {
  const res = await worker.fetch(req({ action: 'deactivate', key: 'K', instanceId: 'i' }), env);
  assert.equal(res.status, 400);
  handlers.validate = OK();
  const json = await (await worker.fetch(req({ action: 'deactivate', key: 'K', user: U1 }), env)).json();
  assert.equal(json.code, 'confirm');
  assert.ok(!calls.includes('deactivate'));
});

/* ---------------- 만료 캡(issueToken) ---------------- */
test('라이선스 만료가 TTL보다 가까우면 토큰 exp를 만료에 캡', async () => {
  const expMs = Date.now() + 5 * DAY;
  handlers.validate = { valid: true, license_key: { status: 'active', expires_at: iso(expMs) } };
  const pl = decodePayload((await (await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env)).json()).token);
  assert.ok(pl.exp * 1000 <= expMs + 1000, '만료를 넘지 않아야');
  assert.ok(pl.exp * 1000 < Date.now() + 29 * DAY, 'TTL(30일)보다 분명히 짧아야');
});

test('형식 불량 expires_at(NaN) → TTL 적용(토큰 시각 오염 없음)', async () => {
  handlers.validate = { valid: true, license_key: { status: 'active', expires_at: 'not-a-date' } };
  const pl = decodePayload((await (await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env)).json()).token);
  assert.ok(Number.isFinite(pl.exp));
  const days = (pl.exp * 1000 - Date.now()) / DAY;
  assert.ok(days > 29 && days <= 30, `TTL ~30일이어야: ${days}`);
});

test('과거 만료 → 토큰 exp도 과거(즉시 무효)', async () => {
  const past = Date.now() - DAY;
  handlers.validate = { valid: true, license_key: { status: 'active', expires_at: iso(past) } };
  const pl = decodePayload((await (await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env)).json()).token);
  assert.ok(pl.exp * 1000 <= past + 1000, '과거 만료로 캡되어야');
});

/* ---------------- 입력 검증 ---------------- */
test('키 없음 → 400', async () => {
  const res = await worker.fetch(req({ key: '', user: U1 }), env);
  assert.equal(res.status, 400);
  assert.equal((await res.json()).valid, false);
});

test('잘못된 JSON 본문 → 400', async () => {
  const res = await worker.fetch(
    new Request('https://worker.example/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' }),
    env,
  );
  assert.equal(res.status, 400);
});

test('ADMIN_KEYS는 LS · 묶음 없이 장기 토큰 발급(sub 포함 · 묶지 않음)', async () => {
  const res = await worker.fetch(req({ key: 'OWNER-1', user: U1 }), { ...env, ADMIN_KEYS: 'OWNER-1, OWNER-2' });
  const json = await res.json();
  assert.ok(json.token);
  assert.deepEqual(calls, [], 'LS를 호출하지 않아야');
  const pl = decodePayload(json.token);
  assert.equal(pl.tier, 'paid');
  assert.equal(pl.sub, U1);
  assert.equal(kv.size, 0);
});

/* ---------------- 우리 스토어 · 상품의 키만(2026-11-16 배포 준비 1번) ---------------- */
test('다른 상품의 키 → invalid(주문 조회 · 묶음 없음)', async () => {
  handlers.validate = { ...OK(), meta: { store_id: 11, product_id: 99, order_id: 1 } };
  const json = await (await worker.fetch(req({ key: 'OTHER', user: U1, confirm: true }), env)).json();
  assert.equal(json.valid, false);
  assert.equal(json.code, 'invalid');
  assert.ok(!json.token, '다른 상품 키에 토큰을 주면 안 됨');
  assert.deepEqual(calls, ['validate']);
  assert.equal(kv.size, 0);
});

test('다른 스토어의 키 → 거부', async () => {
  handlers.validate = { ...OK(), meta: { store_id: 5, product_id: 22 } };
  const json = await (await worker.fetch(req({ key: 'OTHER', user: U1 }), env)).json();
  assert.equal(json.valid, false);
  assert.ok(!json.token);
});

test('B.126 LA-D8 연 구독 + 평생 상품 — 둘 중 하나면 받고, 평생 키(expires_at null)도 토큰', async () => {
  const env2 = { ...env, LS_LIFETIME_PRODUCT_ID: '33' };
  handlers.validate = { ...OK(), license_key: { ...OK().license_key, expires_at: null }, meta: { store_id: 11, product_id: 33, order_id: 7 } };
  const json = await (await worker.fetch(req({ key: 'LIFE', user: U1, confirm: true }), env2)).json();
  assert.ok(json.token, '평생 키도 토큰');
  assert.equal('lexp' in decodePayload(json.token), false, '평생 키 토큰엔 lexp 없음 — 키 줄 날짜 글 없음(LA-D8 Q2)');
  handlers.validate = { ...OK(), meta: { store_id: 11, product_id: 44, order_id: 7 } };
  const bad = await (await worker.fetch(req({ key: 'OTHER', user: U1, confirm: true }), env2)).json();
  assert.equal(bad.code, 'invalid');
});

test('meta가 없는 성공 응답 → 거부(우리 것인지 알 수 없음)', async () => {
  handlers.validate = { ...OK(), meta: null };
  const json = await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json();
  assert.equal(json.valid, false);
  assert.ok(!json.token);
});

test('LS_STORE_ID · LS_PRODUCT_ID가 없으면 LS를 부르지 않고 거부(500, code server)', async () => {
  handlers.validate = OK();
  const res = await worker.fetch(req({ key: 'K', user: U1 }), { ...env, LS_PRODUCT_ID: '' });
  const json = await res.json();
  assert.equal(res.status, 500);
  assert.equal(json.code, 'server');
  assert.ok(!json.token);
  assert.deepEqual(calls, [], '설정이 없으면 LS 호출 전에 막는다');
});

test('ADMIN_KEYS는 스토어 설정과 상관없이 동작(오너 스모크 테스트)', async () => {
  const json = await (await worker.fetch(req({ key: 'OWNER', user: U1 }), { ...env, ADMIN_KEYS: 'OWNER', LS_STORE_ID: '' })).json();
  assert.ok(json.token);
});

test('B.126 LA-D8 Q2 연 구독 키 토큰엔 lexp = 키 만료(초) · 관리자 키엔 없음', async () => {
  handlers.validate = OK(200);
  const json = await (await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env)).json();
  const pl = decodePayload(json.token);
  assert.ok(pl.lexp > pl.exp, '키 만료(200일)는 토큰 만료(30일)보다 뒤');
  const adm = await (await worker.fetch(req({ key: 'OWNER', user: U1 }), { ...env, ADMIN_KEYS: 'OWNER' })).json();
  assert.equal('lexp' in decodePayload(adm.token), false);
});

test('B.132 RA-D8 ③ — 본문이 객체가 아니면(null · 문자열 · 배열) 400 Bad request body + CORS', async () => {
  for (const body of [null, 'K', ['K']]) {
    const res = await worker.fetch(req(body), env);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    assert.equal((await res.json()).error, 'Bad request body');
  }
});

/* ---------------- B.134 RS-D9 — Durable Object 묶음 · 판매자 옮기기 ---------------- */
test('RS-D9 거의 동시에 두 계정이 confirm → 한쪽만 묶이고 다른 쪽 taken', async () => {
  handlers.validate = OK();
  const [a, b] = await Promise.all([U1, U2].map(async (u) => (await worker.fetch(req({ key: 'K', user: u, confirm: true }), env)).json()));
  const tokens = [a, b].filter((j) => j.token).length;
  assert.equal(tokens, 1, '토큰은 하나만');
  assert.equal([a, b].find((j) => !j.token).code, 'taken');
  assert.equal(kv.size, 1);
});

const unbindReq = (body, secret = 'S3CRET', method = 'POST') =>
  new Request('https://worker.example/admin/unbind', {
    method,
    headers: { 'Content-Type': 'application/json', ...(secret != null ? { Authorization: `Bearer ${secret}` } : {}) },
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });

test('RS-D9 /admin/unbind — 401 · 400 · 404 · 500 · 200(resets 맨 앞에 오늘) · LS 안 부름', async () => {
  const e = { ...env, UNBIND_SECRET: 'S3CRET' };
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }, null), e)).status, 401, '헤더 없음');
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }, 'nope'), e)).status, 401, '비밀 틀림');
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }), env)).status, 401, '서버 비밀 없음 = 닫힘');
  assert.equal((await worker.fetch(unbindReq('null'), e)).status, 400);
  assert.equal((await worker.fetch(unbindReq('{bad'), e)).status, 400);
  assert.equal((await worker.fetch(unbindReq({ key: '  ' }), e)).status, 400);
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }), { ...e, KEY_BINDING: undefined })).status, 500);
  const nf = await worker.fetch(unbindReq({ key: 'K' }), e);
  assert.equal(nf.status, 404);
  assert.deepEqual((await nf.json()).resets, []);
  assert.deepEqual(calls, [], 'LS를 부르지 않음');
  handlers.validate = OK();
  await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env);
  calls = [];
  const ok = await worker.fetch(unbindReq({ key: ' K\n' }), e); // verify처럼 trim
  assert.equal(ok.status, 200);
  const today = new Date().toISOString().slice(0, 10);
  assert.deepEqual((await ok.json()).resets, [today]);
  assert.deepEqual(calls, []);
  assert.equal(JSON.parse([...kv.values()][0]).user, null);
  // 다시 비우면 이미 null → 404(resets는 그대로 실음) — 1년 1번은 판매자가 본다(막지 않음)
  const again = await worker.fetch(unbindReq({ key: 'K' }), e);
  assert.equal(again.status, 404);
  assert.deepEqual((await again.json()).resets, [today]);
  // 새 계정은 확인 띠부터
  assert.equal((await (await worker.fetch(req({ key: 'K', user: U2 }), env)).json()).code, 'confirm');
});

test('RS-D9 경로 나누기 — 다른 경로 POST는 verify · GET /admin/unbind는 405', async () => {
  handlers.validate = OK();
  const other = new Request('https://worker.example/anything', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'K', user: U1 }) });
  assert.equal((await (await worker.fetch(other, env)).json()).code, 'confirm');
  assert.equal((await worker.fetch(unbindReq(null, 'S3CRET', 'GET'), { ...env, UNBIND_SECRET: 'S3CRET' })).status, 405);
});

test('RS-D9 /admin/unbind check:true — 바꾸지 않고 bound · resets만', async () => {
  const e = { ...env, UNBIND_SECRET: 'S3CRET' };
  handlers.validate = OK();
  await worker.fetch(req({ key: 'K', user: U1, confirm: true }), env);
  const r = await worker.fetch(unbindReq({ key: 'K', check: true }), e);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { bound: true, resets: [] });
  assert.equal(JSON.parse([...kv.values()][0]).user, U1, '그대로');
});
