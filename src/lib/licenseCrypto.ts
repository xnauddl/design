/* ============================================================
   licenseCrypto.ts — 라이선스 확인의 해시 · 서명 확인(순수 JS).
   Figma 데스크톱 앱의 플러그인 UI에는 `crypto.subtle`이 없다(2026-12-22 배포 실기 —
   "Cannot read properties of undefined (reading 'digest')"). 그래서 WebCrypto에 기대지 않고
   @noble/hashes(SHA-256) · @noble/curves(P-256 ECDSA)로 계산한다. 결과는 WebCrypto와 같다.
   ============================================================ */
import { sha256 } from '@noble/hashes/sha2.js';
import { p256 } from '@noble/curves/nist.js';

const enc = new TextEncoder();

function bytesToB64url(d: Uint8Array): string {
  let bin = '';
  for (const b of d) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xff;
  return out;
}

/** SHA-256(text) → base64url(패딩 없음). 서버에 보내는 사용자 해시(B.126 LA-D1)와 같은 값. */
export function sha256B64url(text: string): string {
  return bytesToB64url(sha256(enc.encode(text)));
}

/**
 * ES256(JWS) 서명 확인 — signingInput = "{header}.{payload}", 서명 = r‖s 64바이트 base64url.
 * 공개키는 JWK(P-256 x · y). 서명은 Worker의 WebCrypto가 만들어 s가 높을 수 있으므로 lowS를 요구하지 않는다.
 */
export function es256Verify(signingInput: string, signatureB64: string, jwk: { x: string; y: string }): boolean {
  const x = b64urlToBytes(jwk.x);
  const y = b64urlToBytes(jwk.y);
  const sig = b64urlToBytes(signatureB64);
  if (x.length !== 32 || y.length !== 32 || sig.length !== 64) return false;
  const pub = new Uint8Array(65);
  pub[0] = 0x04;
  pub.set(x, 1);
  pub.set(y, 33);
  try {
    return p256.verify(sig, enc.encode(signingInput), pub, { prehash: true, lowS: false });
  } catch {
    return false;
  }
}
