// 오프라인 선택 읽기(2026-12-22 실기) — 답 없는 loadFontAsync를 시간 제한으로 끊는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';

let calls = 0;
let mode = 'hang';
globalThis.figma = {
  loadFontAsync: () => { calls++; return mode === 'hang' ? new Promise(() => {}) : mode === 'fail' ? Promise.reject(new Error('missing')) : Promise.resolve(); },
};
const { loadFontWithin } = await import('../dist/figma-lib.mjs');

test('loadFontWithin — 답 없는 글꼴은 시간 제한 뒤 throw · 같은 글꼴은 다시 기다리지 않음', async () => {
  const f = { family: 'Web Font', style: 'Regular' };
  const t0 = Date.now();
  await assert.rejects(loadFontWithin(f, 50), /timed out/);
  assert.ok(Date.now() - t0 < 1000);
  const n = calls;
  await assert.rejects(loadFontWithin(f, 50), /timed out/); // 바로 — figma를 다시 부르지 않음
  assert.equal(calls, n);
});

test('loadFontWithin — 되는 글꼴은 그대로 · 없는 글꼴은 원래 오류', async () => {
  mode = 'ok';
  await loadFontWithin({ family: 'Inter', style: 'Regular' }, 50);
  mode = 'fail';
  await assert.rejects(loadFontWithin({ family: 'Gone', style: 'Bold' }, 50), /missing/);
});

test('loadFontWithin — 한 글꼴이 시간을 넘기면 다른 글꼴은 짧게만 기다림(굵기마다 쌓이지 않음)', async () => {
  mode = 'hang';
  await assert.rejects(loadFontWithin({ family: 'A', style: 'Regular' }, 300), /timed out/);
  const t0 = Date.now();
  await assert.rejects(loadFontWithin({ family: 'A', style: 'Bold' }, 5000), /timed out/);
  assert.ok(Date.now() - t0 < 1500, `${Date.now() - t0}ms`);
});
