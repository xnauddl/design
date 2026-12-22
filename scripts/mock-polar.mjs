#!/usr/bin/env node
/* 가짜 Polar(B.135 PL-D8) — 배포 전 로컬 확인용. 외부 패키지 없이 Node http, 포트 8788.
   POST /v1/license-keys/validate 에 키 문자열별로 답한다(실제 Polar 답 꼴 — docs/ia-v4.md §4.10 "결제를 Polar로").
     T-LIFE   200 · id L1 · 평생(order paid · subscription 없음)
     T-SUB    200 · id S1 · 연 구독(current_period_end 오늘+30일 · ends_at 없음)
     T-CANCEL 200 · id C1 · 해지 예약(current_period_end = ends_at = 오늘+5일)
     T-NEW1   200 · id N1 · 평생(동시 묶기 시험용)
     그 밖    404 ResourceNotFound "Not found"
   조종(지금 캐시에 든 키 그대로 다시 확인하게):
     POST /__status { key, status }   status = revoked(404 no longer active) · ended(200 + subscription.ends_at 어제) · refunded(200 + order refunded) · ok(처음대로)
     POST /__all { status }           모든 validate 답을 429 · 500 · "404-version"으로. {}이면 되돌림.
     POST /__rotate { key, newKey }   같은 id에 새 문자열 · 옛 문자열은 Not found
   사용: node scripts/mock-polar.mjs   (보통은 npm run dev:license가 함께 띄움) */
import http from 'node:http';
import { pathToFileURL } from 'node:url';

export const MOCK_PORT = 8788;
export const MOCK_ORG = '11111111-1111-4111-8111-111111111111';
export const MOCK_BENEFIT = '22222222-2222-4222-8222-222222222222';
export const MOCK_TOKEN = 'dev';
export const MOCK_VERSION = '2027-01';

const DAY = 24 * 60 * 60 * 1000;
const iso = (ms) => new Date(ms).toISOString();

/** 처음 키들 — 날짜는 띄운 때 기준. */
function initialKeys() {
  const now = Date.now();
  return new Map([
    ['T-LIFE', { id: 'L1', status: 'ok', kind: 'life' }],
    ['T-SUB', { id: 'S1', status: 'ok', kind: 'sub', periodEnd: now + 30 * DAY, endsAt: null, cancel: false }],
    ['T-CANCEL', { id: 'C1', status: 'ok', kind: 'sub', periodEnd: now + 5 * DAY, endsAt: now + 5 * DAY, cancel: true }],
    ['T-NEW1', { id: 'N1', status: 'ok', kind: 'life' }],
  ]);
}

function answerFor(k, key) {
  if (k.status === 'revoked') return [404, { error: 'ResourceNotFound', detail: 'License key is no longer active.' }];
  const now = Date.now();
  let subscription = null;
  if (k.kind === 'sub') {
    subscription = { status: 'active', current_period_end: iso(k.periodEnd), cancel_at_period_end: k.cancel, ends_at: k.endsAt ? iso(k.endsAt) : null };
  }
  if (k.status === 'ended') {
    const y = now - DAY;
    subscription = { status: 'canceled', current_period_end: iso(y), cancel_at_period_end: true, ends_at: iso(y) };
  }
  const order = k.kind === 'life' || k.status === 'refunded' ? { status: k.status === 'refunded' ? 'refunded' : 'paid', paid: true } : null;
  return [200, { id: k.id, key, status: 'granted', expires_at: null, subscription, order }];
}

export function startMockPolar({ port = MOCK_PORT, log = console.log } = {}) {
  let keys = initialKeys();
  let all = null; // 429 · 500 · '404-version'
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      let body = {};
      try { body = raw ? JSON.parse(raw) : {}; } catch { body = {}; }
      const send = (status, obj, version = true) => {
        const h = { 'Content-Type': 'application/json' };
        if (version) h['Polar-Version'] = String(req.headers['polar-version'] ?? '');
        res.writeHead(status, h);
        res.end(JSON.stringify(obj));
        log(`[mock-polar] ${req.method} ${req.url} ${body.key ?? ''} → ${status}${obj.detail ? ` (${obj.detail})` : ''}`);
      };
      if (req.method !== 'POST') return send(405, { detail: 'Method Not Allowed' }, false);
      if (req.url === '/__status') {
        const k = keys.get(body.key);
        if (!k) return send(404, { detail: 'no such key' }, false);
        if (body.status === 'ok') {
          const fresh = [...initialKeys().values()].find((v) => v.id === k.id);
          Object.assign(k, fresh);
        } else if (['revoked', 'ended', 'refunded'].includes(body.status)) k.status = body.status;
        else return send(400, { detail: 'status = revoked | ended | refunded | ok' }, false);
        return send(200, { key: body.key, id: k.id, status: k.status }, false);
      }
      if (req.url === '/__all') {
        all = [429, 500, '404-version'].includes(body.status) ? body.status : null;
        return send(200, { all }, false);
      }
      if (req.url === '/__rotate') {
        const k = keys.get(body.key);
        if (!k || !body.newKey) return send(400, { detail: 'key · newKey' }, false);
        keys.delete(body.key);
        keys.set(body.newKey, k);
        return send(200, { id: k.id, key: body.newKey }, false);
      }
      if (req.url === '/__reset') {
        keys = initialKeys();
        all = null;
        return send(200, { ok: true }, false);
      }
      if (req.url !== '/v1/license-keys/validate') return send(404, { detail: 'Not Found' }, false);
      // 판이 틀리면 판 404 꼴(머리 없음) · 토큰이 틀리면 401 — 실제처럼 키 판정이 아님.
      if (all === '404-version' || req.headers['polar-version'] !== MOCK_VERSION) return send(404, { detail: 'Not Found' }, false);
      if (req.headers.authorization !== `Bearer ${MOCK_TOKEN}`) return send(401, { error: 'Unauthorized', detail: 'Invalid token' });
      if (all === 429) return send(429, { error: 'TooManyRequests', detail: 'Rate limit exceeded' });
      if (all === 500) return send(500, { error: 'InternalServerError', detail: 'Internal Server Error' });
      if (body.organization_id !== MOCK_ORG || body.benefit_id !== MOCK_BENEFIT) return send(404, { error: 'ResourceNotFound', detail: 'Not found' });
      const k = keys.get(body.key);
      if (!k) return send(404, { error: 'ResourceNotFound', detail: 'Not found' });
      const [st, obj] = answerFor(k, body.key);
      return send(st, obj);
    });
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await startMockPolar();
  console.log(`[mock-polar] http://127.0.0.1:${MOCK_PORT} — 키 T-LIFE · T-SUB · T-CANCEL · T-NEW1`);
}
