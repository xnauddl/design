// 라이선스 해시 · 서명 확인(순수 JS) — Figma 앱 UI에 crypto.subtle이 없어도 되게(2026-12-22 배포 실기).
// 기대값은 Node WebCrypto로 만들어 "전과 같은 값 · Worker 서명과 맞음"을 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { sha256B64url, es256Verify, verifyLicenseToken } from '../dist/pure.mjs';

const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const enc = new TextEncoder();

test('sha256B64url — WebCrypto SHA-256 base64url과 같은 값(이미 묶인 키의 사용자 해시가 바뀌지 않음)', async () => {
  for (const s of ['design-system-linker:123456789', 'design-system-linker:', 'design-system-linker:한글 id ✓']) {
    const want = b64url(new Uint8Array(await webcrypto.subtle.digest('SHA-256', enc.encode(s))));
    assert.equal(sha256B64url(s), want);
    assert.equal(want.length, 43);
  }
});

test('es256Verify — Worker와 같은 WebCrypto 서명(높은 s 포함)을 받고, 고친 글 · 서명 · 다른 키는 거부', async () => {
  const { publicKey, privateKey } = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await webcrypto.subtle.exportKey('jwk', publicKey);
  const other = await webcrypto.subtle.exportKey('jwk', (await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])).publicKey);
  // WebCrypto 서명은 s를 낮추지 않는다 — 40번이면 높은 s가 거의 확실히 섞인다(lowS 요구 금지 확인).
  for (let i = 0; i < 40; i++) {
    const input = `${b64url(enc.encode('{"alg":"ES256","typ":"JWT"}'))}.${b64url(enc.encode(JSON.stringify({ tier: 'paid', n: i })))}`;
    const sig = b64url(new Uint8Array(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, enc.encode(input))));
    assert.equal(es256Verify(input, sig, jwk), true, `서명 ${i}`);
    assert.equal(es256Verify(`${input}x`, sig, jwk), false);
    assert.equal(es256Verify(input, sig, other), false);
    const bad = Buffer.from(sig, 'base64url');
    bad[10] ^= 1;
    assert.equal(es256Verify(input, b64url(bad), jwk), false);
  }
  assert.equal(es256Verify('a.b', 'AAAA', jwk), false); // 길이 틀린 서명
});

test('verifyLicenseToken + es256Verify — WebCrypto로 서명한 토큰이 통과', async () => {
  const { publicKey, privateKey } = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await webcrypto.subtle.exportKey('jwk', publicKey);
  const now = Date.UTC(2027, 0, 1);
  const payload = { tier: 'paid', iss: 'design-system-linker-license', aud: 'design-system-linker', sub: 'u', iat: now / 1000, exp: now / 1000 + 86400 };
  const input = `${b64url(enc.encode('{"alg":"ES256","typ":"JWT"}'))}.${b64url(enc.encode(JSON.stringify(payload)))}`;
  const sig = b64url(new Uint8Array(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, enc.encode(input))));
  const r = await verifyLicenseToken(`${input}.${sig}`, now, { issuer: payload.iss, audience: payload.aud, subject: 'u' }, async (si, s) => es256Verify(si, s, jwk));
  assert.equal(r.ok, true);
});

test('B.141 LK-D1 — 본체처럼 TextEncoder · atob · btoa가 없어도 해시 · 서명 확인 값이 같다', async () => {
  const { publicKey, privateKey } = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await webcrypto.subtle.exportKey('jwk', publicKey);
  const input = `${b64url(enc.encode('{"alg":"ES256"}'))}.${b64url(enc.encode('{"tier":"paid","n":"한글 ✓ 😀"}'))}`;
  const sig = b64url(new Uint8Array(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, enc.encode(input))));
  const ids = ['design-system-linker:123456789', 'design-system-linker:한글 id ✓ 😀', 'design-system-linker:\ud800x'];
  const want = await Promise.all(ids.map(async (s) => b64url(new Uint8Array(await webcrypto.subtle.digest('SHA-256', enc.encode(s))))));
  const saved = { TextEncoder: globalThis.TextEncoder, atob: globalThis.atob, btoa: globalThis.btoa };
  try {
    delete globalThis.TextEncoder;
    delete globalThis.atob;
    delete globalThis.btoa;
    // 쿼리를 붙여 새로 평가 — 이미 불러온 dist/pure.mjs는 다시 평가되지 않는다
    const m = await import('../dist/pure.mjs?no-globals');
    assert.deepEqual(ids.map((s) => m.sha256B64url(s)), want);
    assert.equal(m.es256Verify(input, sig, jwk), true);
    assert.equal(m.es256Verify(`${input}x`, sig, jwk), false);
    assert.equal(m.es256Verify(input, '!!!', jwk), false, 'base64 틀림 → false(던지지 않음)');
  } finally {
    Object.assign(globalThis, saved);
  }
});

test('B.141 LK-D1 — checkLicenseTokenWith + es256Verify: WebCrypto 서명 토큰 통과 · 고친 토큰 bad', async () => {
  const { publicKey, privateKey } = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await webcrypto.subtle.exportKey('jwk', publicKey);
  const { checkLicenseTokenWith } = await import('../dist/pure.mjs');
  const now = Date.UTC(2027, 0, 1);
  const payload = { tier: 'paid', iss: 'i', aud: 'a', sub: 'u', iat: now / 1000, exp: now / 1000 + 86400 };
  const input = `${b64url(enc.encode('{"alg":"ES256","typ":"JWT"}'))}.${b64url(enc.encode(JSON.stringify(payload)))}`;
  const sig = b64url(new Uint8Array(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, enc.encode(input))));
  const o = { now, alg: 'ES256', issuer: 'i', audience: 'a', subject: 'u' };
  const v = (si, s) => es256Verify(si, s, jwk);
  assert.equal(checkLicenseTokenWith(`${input}.${sig}`, o, v).ok, true);
  const forged = `${b64url(enc.encode('{"alg":"ES256","typ":"JWT"}'))}.${b64url(enc.encode(JSON.stringify({ ...payload, tier: 'paid', exp: payload.exp + 1e6 })))}`;
  assert.equal(checkLicenseTokenWith(`${forged}.${sig}`, o, v).kind, 'bad');
});
