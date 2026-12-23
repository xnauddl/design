/* 워커(라이선스 검증기) 테스트 — CORS · Polar validate(B.135 PL-D1–PL-D7) · 계정 묶음(B.126 · B.134 RS-D9 — Durable Object, 가짜는 이름별 진짜 KeyBinding + 차례 줄) · 만료 캡.
   globalThis.fetch를 목으로 가로채 Polar 응답을 시나리오별로 주입한다(가짜 키 저장소 + 덮어쓰기).
   서명은 즉석 생성한 P-256 키쌍으로 검증한다(env.LICENSE_PRIVATE_JWK 주입). */
import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto as crypto } from 'node:crypto';
import worker, { KeyBinding } from '../workers/verify/src/index.js';

const API = 'https://polar.example';
const VALIDATE = `${API}/v1/license-keys/validate`;
const VER = '2027-01';
const DAY = 24 * 60 * 60 * 1000;

let env; // 워커 환경(개인키 포함)
let publicKey; // 토큰 서명 검증용
let keys; // 가짜 Polar 키 저장소: 키 문자열 → { id, status: 'granted'|'revoked'|'disabled', expires_at?, subscription?, order? }
let override; // (req) → { status, body, headers? } — 있으면 저장소 대신
let calls; // Polar 호출 기록 [{ url, headers, body }]
let kv; // 묶음 객체 저장(Map: 객체 이름 → 기록 JSON)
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
    POLAR_API: API,
    POLAR_API_VERSION: VER,
    POLAR_ORGANIZATION_ID: 'org-1',
    POLAR_BENEFIT_ID: 'ben-1',
    POLAR_ACCESS_TOKEN: 'polar-token',
  };
});

const notFound = (detail) => ({ status: 404, body: { error: 'ResourceNotFound', detail } });

/** 가짜 Polar validate — 실제 판정 순서(없음 · 혜택 다름 → Not found, revoked/disabled → no longer active, 지난 expires_at → expired). */
function polarAnswer(body) {
  const k = keys.get(body.key);
  if (!k || body.organization_id !== 'org-1') return notFound('Not found');
  if (body.benefit_id !== 'ben-1') return notFound('License key does not match given benefit.');
  if (k.status !== 'granted') return notFound('License key is no longer active.');
  if (k.expires_at && Date.parse(k.expires_at) < Date.now()) return notFound('License key has expired.');
  return { status: 200, body: { id: k.id, key: body.key, status: k.status, expires_at: k.expires_at ?? null, subscription: k.subscription ?? null, order: k.order ?? null } };
}

beforeEach(() => {
  keys = new Map([['K', { id: 'id-K', status: 'granted', order: { status: 'paid', paid: true } }]]);
  override = null;
  calls = [];
  kv = new Map();
  env.KEY_BINDING = fakeNamespace();
  globalThis.fetch = async (url, init = {}) => {
    const body = JSON.parse(init.body || '{}');
    calls.push({ url: String(url), headers: init.headers, body });
    const a = override ? override(body) : polarAnswer(body);
    if (a instanceof Error) throw a;
    const headers = { 'Content-Type': 'application/json', 'Polar-Version': VER, ...(a.headers || {}) };
    const text = typeof a.body === 'string' ? a.body : JSON.stringify(a.body ?? {});
    return new Response(text, { status: a.status, headers });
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
const U1 = 'user-hash-1';
const U2 = 'user-hash-2';
const sub = (o = {}) => ({ status: 'active', current_period_end: iso(Date.now() + 200 * DAY), cancel_at_period_end: false, ends_at: null, ...o });
const verify = async (body, e = env) => (await worker.fetch(req(body), e)).json();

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
  const res = await worker.fetch(req({ key: 'K', user: U1 }), env);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
});

/* ---------------- B.135 Polar 부르기(PL-D2 · PL-D7) ---------------- */
test('PL-D7 validate는 JSON 본문 · 조직 토큰 · Polar-Version 머리 · 조직 + 혜택 id', async () => {
  await verify({ key: ' K\n', user: U1 });
  assert.equal(calls.length, 1);
  const c = calls[0];
  assert.equal(c.url, VALIDATE);
  assert.equal(c.headers.Authorization, 'Bearer polar-token');
  assert.equal(c.headers['Polar-Version'], VER);
  assert.equal(c.headers['Content-Type'], 'application/json');
  assert.deepEqual(c.body, { key: 'K', organization_id: 'org-1', benefit_id: 'ben-1' });
});

test('PL-D2 설정 다섯 중 하나라도 비면 Polar를 부르지 않고 500 code server', async () => {
  for (const k of ['POLAR_API', 'POLAR_API_VERSION', 'POLAR_ORGANIZATION_ID', 'POLAR_BENEFIT_ID', 'POLAR_ACCESS_TOKEN']) {
    const res = await worker.fetch(req({ key: 'K', user: U1 }), { ...env, [k]: ' ' });
    assert.equal(res.status, 500, k);
    assert.equal((await res.json()).code, 'server', k);
  }
  assert.deepEqual(calls, []);
});

/* ---------------- B.126 계정 묶음 ---------------- */
test('처음 확인 → code confirm(토큰 없음 · 묶음에 아무것도 안 적음) · error도 실음', async () => {
  const json = await verify({ key: 'K', user: U1 });
  assert.equal(json.valid, false);
  assert.equal(json.code, 'confirm');
  assert.equal(json.error, 'confirm');
  assert.ok(!json.token);
  assert.equal(kv.size, 0);
});

test('confirm:true → 묶고 서명 토큰(sub = user) · 묶음 이름에 키 원문 · id 원문은 없다', async () => {
  keys.set('SECRET-KEY', { id: 'ID-SECRET', status: 'granted' });
  const json = await verify({ key: 'SECRET-KEY', user: U1, confirm: true });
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
});

test('묶인 뒤 같은 user → 확인 없이 토큰', async () => {
  await verify({ key: 'K', user: U1, confirm: true });
  const json = await verify({ key: 'K', user: U1 });
  assert.ok(json.token);
  assert.equal(decodePayload(json.token).sub, U1);
});

test('묶인 뒤 다른 user → taken(confirm:true여도)', async () => {
  await verify({ key: 'K', user: U1, confirm: true });
  for (const confirm of [undefined, true]) {
    const json = await verify({ key: 'K', user: U2, confirm });
    assert.equal(json.valid, false);
    assert.equal(json.code, 'taken');
    assert.ok(!json.token);
  }
  assert.equal(JSON.parse([...kv.values()][0]).user, U1, '묶음은 그대로');
});

test('PL-D1 고객이 키를 회전(같은 id · 새 문자열) → 같은 묶음 — 다른 계정은 taken · 옛 문자열은 invalid', async () => {
  await verify({ key: 'K', user: U1, confirm: true });
  keys.set('K2', keys.get('K'));
  keys.delete('K');
  assert.equal((await verify({ key: 'K2', user: U2, confirm: true })).code, 'taken');
  assert.ok((await verify({ key: 'K2', user: U1 })).token, '같은 계정은 새 키로 바로 토큰');
  assert.equal((await verify({ key: 'K', user: U1 })).code, 'invalid');
  assert.equal(kv.size, 1);
});

test('판매자가 비운 기록(user null) → 없음과 같음 · 새로 묶어도 resets는 남김(LA-D4)', async () => {
  await verify({ key: 'K', user: U1, confirm: true });
  const slot = [...kv.keys()][0];
  kv.set(slot, JSON.stringify({ user: null, boundAt: null, resets: ['2027-01-02'] }));
  assert.equal((await verify({ key: 'K', user: U1 })).code, 'confirm', '옛 계정의 백그라운드 확인도 confirm');
  const json = await verify({ key: 'K', user: U2, confirm: true });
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

test('KEY_BINDING이 없으면 500 code server(Polar 호출 전)', async () => {
  const res = await worker.fetch(req({ key: 'K', user: U1 }), { ...env, KEY_BINDING: undefined });
  assert.equal(res.status, 500);
  assert.equal((await res.json()).code, 'server');
  assert.deepEqual(calls, []);
});

/* ---------------- B.135 PL-D5 거부 사유 code ---------------- */
test('PL-D5 revoked · disabled(no longer active) → inactive · 묶인 키여도', async () => {
  await verify({ key: 'K', user: U1, confirm: true });
  for (const st of ['revoked', 'disabled']) {
    keys.get('K').status = st;
    const json = await verify({ key: 'K', user: U1 });
    assert.equal(json.valid, false);
    assert.equal(json.code, 'inactive', st);
    assert.ok(!json.token);
  }
});

test('PL-D5 지난 expires_at(has expired) → expired', async () => {
  keys.get('K').expires_at = iso(Date.now() - DAY);
  const json = await verify({ key: 'K', user: U1 });
  assert.equal(json.code, 'expired');
  assert.equal(json.error, 'Subscription expired');
});

test('PL-D5 없는 키 · 다른 혜택 · 다른 조직 → invalid(묶음 없음)', async () => {
  assert.equal((await verify({ key: 'NOPE', user: U1, confirm: true })).code, 'invalid');
  assert.equal((await verify({ key: 'K', user: U1, confirm: true }, { ...env, POLAR_BENEFIT_ID: 'ben-2' })).code, 'invalid');
  assert.equal((await verify({ key: 'K', user: U1, confirm: true }, { ...env, POLAR_ORGANIZATION_ID: 'org-2' })).code, 'invalid');
  assert.equal(kv.size, 0);
});

test('PL-D5 판이 틀린 404(Polar-Version 다름 · 모양 다름) → 502 server — 키 판정으로 보지 않는다', async () => {
  override = () => ({ ...notFound('Not found'), headers: { 'Polar-Version': '2026-10' } });
  let res = await worker.fetch(req({ key: 'K', user: U1 }), env);
  assert.equal(res.status, 502);
  assert.equal((await res.json()).code, 'server');
  override = () => ({ status: 404, body: { detail: 'Unknown API version' } });
  res = await worker.fetch(req({ key: 'K', user: U1 }), env);
  assert.equal((await res.json()).code, 'server');
});

test('PL-D5 401 · 403 · 422 · 429 · 500 · 503 · JSON 아님 · 던짐 · 200인데 id 없음 → 502 code server', async () => {
  const cases = [
    () => ({ status: 401, body: { error: 'Unauthorized' } }),
    () => ({ status: 403, body: { error: 'InsufficientScope' } }),
    () => ({ status: 422, body: { detail: [{ msg: 'bad uuid' }] } }),
    () => ({ status: 429, body: { error: 'ResourceNotFound', detail: 'Not found' } }),
    () => ({ status: 500, body: {} }),
    () => ({ status: 503, body: '<html>down</html>' }),
    () => ({ status: 404, body: '<html>nope</html>' }),
    () => new Error('Polar down'),
    () => ({ status: 200, body: { status: 'granted' } }),
  ];
  for (const [i, c] of cases.entries()) {
    override = c;
    const res = await worker.fetch(req({ key: 'K', user: U1 }), env);
    assert.equal(res.status, 502, String(i));
    const json = await res.json();
    assert.equal(json.code, 'server', String(i));
    assert.ok(!json.token);
  }
});

test('deactivate 요청은 더 없다 — user 없으면 400, 있으면 보통 확인', async () => {
  const res = await worker.fetch(req({ action: 'deactivate', key: 'K', instanceId: 'i' }), env);
  assert.equal(res.status, 400);
  const json = await verify({ action: 'deactivate', key: 'K', user: U1 });
  assert.equal(json.code, 'confirm');
});

/* ---------------- B.135 PL-D3 환불 ---------------- */
test('PL-D3 order.status refunded → refunded · 부분 환불 · order 없음(낮은 판)은 통과', async () => {
  keys.get('K').order = { status: 'refunded', paid: true };
  const r = await verify({ key: 'K', user: U1, confirm: true });
  assert.equal(r.code, 'refunded');
  assert.ok(!r.token);
  keys.get('K').order = { status: 'partially_refunded', paid: true };
  assert.ok((await verify({ key: 'K', user: U1, confirm: true })).token);
  keys.get('K').order = undefined;
  assert.ok((await verify({ key: 'K', user: U1 })).token);
});

/* ---------------- B.135 PL-D4 날짜 · 만료 캡 ---------------- */
test('PL-D4 갱신 중인 구독 → lexp = current_period_end · exp는 TTL(줄이지 않음)', async () => {
  const s = sub();
  keys.get('K').subscription = s;
  const pl = decodePayload((await verify({ key: 'K', user: U1, confirm: true })).token);
  assert.equal(pl.lexp, Math.floor(Date.parse(s.current_period_end) / 1000));
  const days = (pl.exp * 1000 - Date.now()) / DAY;
  assert.ok(days > 29 && days <= 30, `TTL ~30일: ${days}`);
});

test('PL-D4 해지 예약(ends_at 5일 뒤) → lexp = ends_at · exp도 ends_at으로 줄임', async () => {
  const endsMs = Date.now() + 5 * DAY;
  keys.get('K').subscription = sub({ cancel_at_period_end: true, ends_at: iso(endsMs) });
  const pl = decodePayload((await verify({ key: 'K', user: U1, confirm: true })).token);
  assert.equal(pl.lexp, Math.floor(endsMs / 1000));
  assert.ok(pl.exp * 1000 <= endsMs + 1000, 'ends_at을 넘지 않아야');
});

test('PL-D4 ends_at이 지났으면 inactive(토큰 없음)', async () => {
  keys.get('K').subscription = sub({ status: 'canceled', ends_at: iso(Date.now() - DAY) });
  const json = await verify({ key: 'K', user: U1, confirm: true });
  assert.equal(json.code, 'inactive');
  assert.ok(!json.token);
});

test('PL-D4 평생 키(subscription 없음) · 지난 current_period_end · 형식 불량 → lexp 없음 · TTL', async () => {
  for (const s of [undefined, sub({ current_period_end: iso(Date.now() - DAY) }), sub({ current_period_end: 'not-a-date', ends_at: 'bad' })]) {
    keys.get('K').subscription = s;
    const pl = decodePayload((await verify({ key: 'K', user: U1, confirm: true })).token);
    assert.equal('lexp' in pl, false);
    assert.ok(Number.isFinite(pl.exp));
    const days = (pl.exp * 1000 - Date.now()) / DAY;
    assert.ok(days > 29 && days <= 30, `TTL ~30일: ${days}`);
  }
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

test('B.142 SE-D1 ADMIN_KEYS가 있어도 읽지 않는다 → Polar로 가서 invalid · 설정이 비면 500', async () => {
  const json = await verify({ key: 'OWNER-1', user: U1 }, { ...env, ADMIN_KEYS: 'OWNER-1, OWNER-2' });
  assert.ok(!json.token);
  assert.equal(json.code, 'invalid');
  assert.equal(calls.length, 1, 'Polar에 물어봄');
  calls = [];
  const res = await worker.fetch(req({ key: 'OWNER-1', user: U1 }), { ...env, ADMIN_KEYS: 'OWNER-1', POLAR_BENEFIT_ID: '' });
  assert.equal(res.status, 500);
  assert.ok(!(await res.json()).token);
  assert.deepEqual(calls, []);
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
  const [a, b] = await Promise.all([U1, U2].map((u) => verify({ key: 'K', user: u, confirm: true })));
  assert.equal([a, b].filter((j) => j.token).length, 1, '토큰은 하나만');
  assert.equal([a, b].find((j) => !j.token).code, 'taken');
  assert.equal(kv.size, 1);
});

const unbindReq = (body, secret = 'S3CRET', method = 'POST') =>
  new Request('https://worker.example/admin/unbind', {
    method,
    headers: { 'Content-Type': 'application/json', ...(secret != null ? { Authorization: `Bearer ${secret}` } : {}) },
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });

test('RS-D9 /admin/unbind — 401 · 400 · 500 · 404 · 200(resets 맨 앞에 오늘) · 먼저 Polar로 id', async () => {
  const e = { ...env, UNBIND_SECRET: 'S3CRET' };
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }, null), e)).status, 401, '헤더 없음');
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }, 'nope'), e)).status, 401, '비밀 틀림');
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }), env)).status, 401, '서버 비밀 없음 = 닫힘');
  assert.equal((await worker.fetch(unbindReq('null'), e)).status, 400);
  assert.equal((await worker.fetch(unbindReq('{bad'), e)).status, 400);
  assert.equal((await worker.fetch(unbindReq({ key: '  ' }), e)).status, 400);
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }), { ...e, KEY_BINDING: undefined })).status, 500);
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }), { ...e, POLAR_ACCESS_TOKEN: '' })).status, 500);
  assert.deepEqual(calls, []);
  const nf = await worker.fetch(unbindReq({ key: 'K' }), e);
  assert.equal(nf.status, 404, '묶이지 않음');
  assert.deepEqual((await nf.json()).resets, []);
  await verify({ key: 'K', user: U1, confirm: true });
  calls = [];
  const ok = await worker.fetch(unbindReq({ key: ' K\n' }), e); // verify처럼 trim
  assert.equal(ok.status, 200);
  const today = new Date().toISOString().slice(0, 10);
  assert.deepEqual((await ok.json()).resets, [today]);
  assert.equal(calls.length, 1, 'Polar validate 한 번(id 얻기)');
  assert.equal(JSON.parse([...kv.values()][0]).user, null);
  const again = await worker.fetch(unbindReq({ key: 'K' }), e);
  assert.equal(again.status, 404);
  assert.deepEqual((await again.json()).resets, [today]);
  assert.equal((await verify({ key: 'K', user: U2 })).code, 'confirm', '새 계정은 확인 띠부터');
});

test('PL-D1 /admin/unbind — Polar에 없는 키 404 code · 끝난 키 404 inactive · Polar 문제 502', async () => {
  const e = { ...env, UNBIND_SECRET: 'S3CRET' };
  let r = await worker.fetch(unbindReq({ key: 'NOPE' }), e);
  assert.equal(r.status, 404);
  assert.equal((await r.json()).code, 'invalid');
  keys.get('K').status = 'revoked';
  r = await worker.fetch(unbindReq({ key: 'K' }), e);
  assert.equal(r.status, 404);
  assert.equal((await r.json()).code, 'inactive');
  override = () => ({ status: 500, body: {} });
  r = await worker.fetch(unbindReq({ key: 'K' }), e);
  assert.equal(r.status, 502);
});

test('RS-D9 경로 나누기 — 다른 경로 POST는 verify · GET /admin/unbind는 405', async () => {
  const other = new Request('https://worker.example/anything', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'K', user: U1 }) });
  assert.equal((await (await worker.fetch(other, env)).json()).code, 'confirm');
  assert.equal((await worker.fetch(unbindReq(null, 'S3CRET', 'GET'), { ...env, UNBIND_SECRET: 'S3CRET' })).status, 405);
});

test('RS-D9 /admin/unbind check:true — 바꾸지 않고 bound · resets만', async () => {
  const e = { ...env, UNBIND_SECRET: 'S3CRET' };
  await verify({ key: 'K', user: U1, confirm: true });
  const r = await worker.fetch(unbindReq({ key: 'K', check: true }), e);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { bound: true, resets: [] });
  assert.equal(JSON.parse([...kv.values()][0]).user, U1, '그대로');
});

/* ---------------- B.141 ---------------- */
test('B.141 LK-D4 판이 없어진 404 {"detail":"Not Found"}(머리 없음) → 502 server · 판 글 · console.error', async () => {
  override = () => ({ status: 404, body: { detail: 'Not Found' } });
  const logs = [];
  const orig = console.error;
  console.error = (...a) => logs.push(a.join(' '));
  try {
    const res = await worker.fetch(req({ key: 'K', user: U1 }), env);
    assert.equal(res.status, 502);
    const json = await res.json();
    assert.equal(json.code, 'server');
    assert.equal(json.error, 'Server error: Polar API version not accepted');
  } finally {
    console.error = orig;
  }
  assert.ok(logs.some((l) => l.includes('[polar] API version rejected') && l.includes(VER)), JSON.stringify(logs));
});

test('B.141 LK-D5 요청 한도 — success:false → 429 server(Polar 안 부름) · IP 머리로 셈 · 바인딩 없으면 그대로', async () => {
  const seen = [];
  const limited = { ...env, VERIFY_LIMIT: { limit: async ({ key }) => { seen.push(key); return { success: false }; } } };
  const r = new Request('https://worker.example/verify', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '1.2.3.4' }, body: JSON.stringify({ key: 'K', user: U1 }) });
  const res = await worker.fetch(r, limited);
  assert.equal(res.status, 429);
  const json = await res.json();
  assert.equal(json.code, 'server');
  assert.equal(json.valid, false);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
  assert.deepEqual(seen, ['1.2.3.4']);
  assert.equal(calls.length, 0);
  // 머리 없음 → 'unknown'
  await worker.fetch(req({ key: 'K', user: U1 }), limited);
  assert.equal(seen[1], 'unknown');
  // 한도 안 · 바인딩 없음 → 보통 확인(confirm)
  const ok = { ...env, VERIFY_LIMIT: { limit: async () => ({ success: true }) } };
  assert.equal((await verify({ key: 'K', user: U1 }, ok)).code, 'confirm');
  assert.equal((await verify({ key: 'K', user: U1 })).code, 'confirm');
});

test('B.141 LK-D6 분쟁 패배 · 사전 환불(키 revoked) → inactive', async () => {
  await verify({ key: 'K', user: U1, confirm: true });
  keys.get('K').status = 'revoked';
  keys.get('K').order = { status: 'paid', paid: true }; // 분쟁은 주문 상태가 그대로일 수 있다
  assert.equal((await verify({ key: 'K', user: U1 })).code, 'inactive');
});

/* ---------------- B.142 보안 고침 ---------------- */
test('B.142 SE-D2 /admin/unbind 요청 한도 — 여섯 번째 429 · 틀린 비밀도 셈 · IP 머리 · 바인딩 없으면 건너뜀', async () => {
  const seen = [];
  let n = 0;
  const e = { ...env, UNBIND_SECRET: 'S3CRET', UNBIND_LIMIT: { limit: async ({ key }) => { seen.push(key); n += 1; return { success: n <= 5 }; } } };
  for (let i = 0; i < 5; i++) assert.equal((await worker.fetch(unbindReq({ key: 'K' }, 'nope'), e)).status, 401, String(i));
  const r = await worker.fetch(new Request('https://worker.example/admin/unbind', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer S3CRET', 'CF-Connecting-IP': '9.9.9.9' }, body: JSON.stringify({ key: 'K' }) }), e);
  assert.equal(r.status, 429, '맞는 비밀이어도 한도 넘으면 429');
  assert.equal((await r.json()).error, 'Too many requests — try again in a minute');
  assert.deepEqual(seen.slice(0, 5), ['unknown', 'unknown', 'unknown', 'unknown', 'unknown']);
  assert.equal(seen[5], '9.9.9.9');
  assert.deepEqual(calls, [], 'Polar 안 부름');
  // /verify 한도와 따로 — VERIFY_LIMIT만 있으면 unbind는 세지 않음
  const onlyVerify = { ...env, UNBIND_SECRET: 'S3CRET', VERIFY_LIMIT: { limit: async () => ({ success: false }) } };
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }, 'nope'), onlyVerify)).status, 401);
  // 바인딩 없음 → 보통(401)
  assert.equal((await worker.fetch(unbindReq({ key: 'K' }, 'nope'), { ...env, UNBIND_SECRET: 'S3CRET' })).status, 401);
});

test('B.142 SE-D5 /verify 500 · 502는 고정 글(원문 없음) · 원문은 console.error · 판 거절 글은 그대로', async () => {
  const logs = [];
  const realErr = console.error;
  console.error = (...a) => logs.push(a.join(' '));
  try {
    let res = await worker.fetch(req({ key: 'K', user: U1 }), { ...env, POLAR_ACCESS_TOKEN: '' });
    let json = await res.json();
    assert.equal(res.status, 500);
    assert.equal(json.error, 'Server setup missing');
    assert.ok(!json.error.includes('POLAR'));
    res = await worker.fetch(req({ key: 'K', user: U1 }), { ...env, KEY_BINDING: undefined });
    assert.equal((await res.json()).error, 'Server setup missing');
    override = () => ({ status: 500, body: {} });
    res = await worker.fetch(req({ key: 'K', user: U1 }), env);
    json = await res.json();
    assert.equal(res.status, 502);
    assert.equal(json.error, 'Server error');
    assert.equal(json.code, 'server');
    assert.ok(logs.some((l) => l.includes('Polar 500')), '원인은 로그에');
    override = () => ({ status: 404, body: { detail: 'Not Found' }, headers: { 'Polar-Version': '' } });
    json = await (await worker.fetch(req({ key: 'K', user: U1 }), env)).json();
    assert.equal(json.error, 'Server error: Polar API version not accepted');
    // /admin/unbind는 판매자만 보므로 원문 그대로
    const r = await worker.fetch(unbindReq({ key: 'K' }), { ...env, UNBIND_SECRET: 'S3CRET', POLAR_ACCESS_TOKEN: '' });
    assert.ok((await r.json()).error.includes('POLAR_ACCESS_TOKEN'));
  } finally {
    console.error = realErr;
  }
});

test('B.142 SE-D8 200인데 status가 granted 아님 → inactive(묶지 않음) · status 없음 → 지금처럼 통과', async () => {
  for (const st of ['revoked', 'disabled']) {
    override = (b) => ({ status: 200, body: { id: 'id-K', key: b.key, status: st, subscription: null, order: null } });
    const json = await verify({ key: 'K', user: U1, confirm: true });
    assert.equal(json.code, 'inactive', st);
    assert.ok(!json.token);
  }
  assert.equal(kv.size, 0, '묶음에 적지 않음');
  override = (b) => ({ status: 200, body: { id: 'id-K', key: b.key } });
  assert.ok((await verify({ key: 'K', user: U1, confirm: true })).token, 'status 없음 → 통과');
});
