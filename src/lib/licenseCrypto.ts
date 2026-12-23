/* ============================================================
   licenseCrypto.ts — 라이선스 확인의 해시 · 서명 확인(순수 JS).
   Figma 데스크톱 앱의 플러그인 UI에는 `crypto.subtle`이 없다(2026-12-22 배포 실기 —
   "Cannot read properties of undefined (reading 'digest')"). 그래서 WebCrypto에 기대지 않고
   @noble/hashes(SHA-256) · @noble/curves(P-256 ECDSA)로 계산한다. 결과는 WebCrypto와 같다.
   B.141 LK-D1: 본체(code.ts)도 이 파일로 토큰을 확인한다. Figma 본체 쪽에는 TextEncoder · atob · btoa가
   없을 수 있으므로 UTF-8 · base64는 이 파일 안의 순수 함수로 만든다(값은 전과 같다 — 테스트로 고정).
   ============================================================ */
import { sha256 } from '@noble/hashes/sha2.js';
import { p256 } from '@noble/curves/nist.js';

const B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64_INDEX: Record<string, number> = {};
for (let i = 0; i < 64; i++) B64_INDEX[B64URL[i]] = i;
B64_INDEX['+'] = 62;
B64_INDEX['/'] = 63;

/** 문자열 → UTF-8 바이트(TextEncoder와 같은 값 — 짝 없는 대리 문자는 U+FFFD). */
export function utf8Bytes(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let c = text.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (d >= 0xdc00 && d <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      } else c = 0xfffd;
    } else if (c >= 0xdc00 && c <= 0xdfff) c = 0xfffd;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return new Uint8Array(out);
}

/** 바이트 → base64url(패딩 없음). btoa를 쓰지 않는다. */
export function bytesToB64url(d: Uint8Array): string {
  let s = '';
  for (let i = 0; i < d.length; i += 3) {
    const n = (d[i] << 16) | ((d[i + 1] ?? 0) << 8) | (d[i + 2] ?? 0);
    s += B64URL[(n >> 18) & 63] + B64URL[(n >> 12) & 63];
    if (i + 1 < d.length) s += B64URL[(n >> 6) & 63];
    if (i + 2 < d.length) s += B64URL[n & 63];
  }
  return s;
}

/** base64url(또는 base64, 패딩 있어도 됨) → 바이트. 틀린 글자 · 길이면 null(던지지 않음). atob를 쓰지 않는다. */
export function b64urlToBytes(s: string): Uint8Array | null {
  const t = s.replace(/=+$/, '');
  if (t.length % 4 === 1) return null;
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (let i = 0; i < t.length; i++) {
    const v = B64_INDEX[t[i]];
    if (v === undefined) return null;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}

/** SHA-256(text) → base64url(패딩 없음). 서버에 보내는 사용자 해시(B.126 LA-D1)와 같은 값. */
export function sha256B64url(text: string): string {
  return bytesToB64url(sha256(utf8Bytes(text)));
}

/**
 * ES256(JWS) 서명 확인 — signingInput = "{header}.{payload}", 서명 = r‖s 64바이트 base64url.
 * 공개키는 JWK(P-256 x · y). 서명은 Worker의 WebCrypto가 만들어 s가 높을 수 있으므로 lowS를 요구하지 않는다.
 * B.141 LK-D1: base64 · 길이가 틀리면 false. `p256.verify`가 던진 예외(환경 문제)는 그대로 위로 보낸다 —
 * 부르는 쪽이 "토큰이 틀림(bad)"과 "확인할 수 없음(error)"을 가른다.
 */
export function es256Verify(signingInput: string, signatureB64: string, jwk: { x: string; y: string }): boolean {
  const x = b64urlToBytes(jwk.x);
  const y = b64urlToBytes(jwk.y);
  const sig = b64urlToBytes(signatureB64);
  if (!x || !y || !sig || x.length !== 32 || y.length !== 32 || sig.length !== 64) return false;
  const pub = new Uint8Array(65);
  pub[0] = 0x04;
  pub.set(x, 1);
  pub.set(y, 33);
  return p256.verify(sig, utf8Bytes(signingInput), pub, { prehash: true, lowS: false });
}
