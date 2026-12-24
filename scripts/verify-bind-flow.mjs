#!/usr/bin/env node
/* ============================================================
   verify-bind-flow — 적용 › 연결 카드의 상태 흐름 회귀 검사 (헤드리스 브라우저)
   플러그인(code.ts) 없이 dist/ui.html을 띄우고, 실제 시작 순서·경쟁 상황대로 메시지를
   흘려 넣어 화면 상태를 확인한다. 2026-11 검수에서 재현된 7건이 다시 생기지 않게 한다.
     2 늦게 온 응답(이전 연결 현황·이전 선택의 미리보기)은 버린다
     3 선택을 빠르게 바꿔도 연결 현황 요청은 한 번, 그동안 목록은 비우지 않고 흐리게
     4 첫 전제 상태 전에는 ‘먼저 토큰을 생성…’ 경고를 띄우지 않는다
     5 찾는 중 선택이 바뀌면 진행률을 숨긴다
     6 시작 직후 GET_PREREQ는 한 번
     7 560 폭에서도 ‘다음 →’은 툴바 오른쪽 끝
    11 연결 화면(IA v4 §4.2 · B.2): 자동 찾기 + 텍스트 스타일 미리보기 · 카드 1 숫자 · 종류 머리 · (변수, 종류) 줄 · 스위치 ·
       스타일 먼저 · 모두 켜기/끄기 · 건너뜀 칩 · 연결(textStyles 함께) · 첫 화면 + 상태 줄 · 이어받기 · 취소 · 텍스트 스타일만 · 오류
     9 변수 탭(IA v3 PR 2): 불러오는 중·시작 화면·목록, 칩·펼침·간접·LIB·삭제된 변수, 목록 기준, 큰 선택·[읽기], ↻,
       검색, 행 메뉴(교체 없음)·사용 레이어 선택 200개, 상세, 알약 이동·되돌리기, 키보드, ⋯ 팝업, 시작 시 스크립트 오류 0
    10 IA v3 셸(PR 1): 첫 화면 변수 탭, 탭 전환에 크기 요청 0, 선택 표시줄, 하위 화면 기억, 창 다시 들어옴,
       최소화, 잠금 사유, 버튼 줄 고정, 24×24, §8 목록 높이 실측
    12 변수 고치기(PR 3.5): 열 때 포커스, 이름 오류·바뀌는 것 줄, 별칭 고르개(계층·Global·순환·검색), 값 ↔ 별칭,
       저장(고친 것만 + base), 저장 중 잠금, 성공·일부 실패·다른 곳에서 바뀜·삭제됨·이름 거절, ERROR·10초, 버리기 확인, 닫은 뒤 포커스
    14 할 일 버튼 둘(컴포넌트 삭제 S-1b — IA v4 B.38): [변수 만들기] · [이름 정리] · 컴포넌트 버튼 · 화면 · [베타] 배지 없음
    23 UX 검수 C(IA v4 §4.3a · B.14): 색 Layer · 빈 상태 잠금 · 주 버튼 · 팔레트 띠
    25 라이선스 구매 버튼(IA v4 §4.10 · B.21): 늘 보임 · 자리표시자면 잠금 · 티어별 글 · 툴팁 꼬리
    30 상태 5 만들기 카드(IA v4 §4.1 · B.30): 남은 값 · 같은 값 줄 · 추출 전 · 실패 · 미리보기 다시 보냄 · 만들기 화면 기본 끔
    31 큰 선택 [읽기] — 찾기 중 미룬 만들기 카드 읽기를 찾기가 끝난 뒤 보냄("선택을 읽는 중…" 멈춤 수정)
  B.32 만들기 화면 글자 기본 꺼짐(IA v4 §4.3 · §2.7 키보드): Text Style 기본 끔 · 다시 읽기 이어받기 · 잠금 풀림이 글자를 켜지 않음 ·
       마우스로 누른 뒤 Space · 되풀이 Space는 스위치를 바꾸지 않음(트리 넷 — 연결 · 만들기 · 이름 정리 · 안 쓰는 변수 팝업)
   S-2 "같은 값" 함수 통합(IA v4 §2.9 · B.39): 카드 1 제목 세 모습("연결할 곳 {m}곳 · 새로 만들 값 {n}개") · 버튼 하나([{n}개 만들고 {p}곳 연결 →] ·
       [{m}곳 연결]) · 연결 화면 머리 · 만들기 화면 줄 "{n}곳" · 버튼 표 2 · 5–10 · 결과 문장(g = 0) · noTier 없음(S2-P9).
       SHOT_DIR을 주면 정밀 시안과 대조할 화면을 찍는다(s2-A1 · A2 · A3 · B1–B4 · C · E1).
   S-4 변수 탭 머리 줄 아이콘 · 지정 결과 문장(IA v4 §4.6 · §4.7 "S-4" · B.58): [안 쓰는 변수 찾기] 단추(누름 → 팝업 · 쓰기 잠금 툴팁 · 잠긴 누름 Toast) ·
       [⋯] 메뉴 1개 · Toast 두 문장. SHOT_DIR을 주면 s4-head · s4-menu · s4-toast-color · s4-toast-value를 찍는다.
   S-6c1 도구 탭 다크 · 텍스트 스타일 화면(ia-v4 §4.11a S-6c1): READ_DARK_LIST · DARK_LIST 전제 · 알림 띠 · 비교 목록 · GENERATE_DARK_MODE{reqId} ·
       READ_TEXT_STYLES · 6줄 · "있음" · noVars · 무료 잠금 안내 · 유료 ↔ 무료 · 값을 직접 고르기 단계 줄 · 토큰 · 다크 · 타이포 카드 없음
  B.106 도구 탭 컴포넌트 만들기(generator.md §3.1): 줄 → 1단계 · CG_PEEK 막힘 · 늦은 답 버림 · [분석] → 2단계 · 분석 중 나가도 결과 유지 ·
       실패 뒤 다른 선택이면 오류 지움 · [다시 분석] · 2단계 [다시 시도] 대상 rootId · Esc · ‹ → 도구 목록(포커스 그 줄) · 단계 줄 · 카드 안 카드 없음
  B.116 S-5 남은 버그(ia-v4 B.116): 만들기 아래 줄 글자 꺼짐 안내(보임 · 숨김 · 잠긴 글자 줄 · --foot-h) · 잠금 글 「유료 기능이에요」 + [라이선스 →] · 만들기 카드 줄 "곳" 많은 순
   사용: npm run verify:bind  (Chromium 경로가 다르면 CHROMIUM_PATH로 지정)
   ============================================================ */
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/** B.135 PL-D10 하단 띠 높이(--app-bar-h) — 아래 고정 줄 · 변수 목록 상자 · Toast는 그 위에 선다. */
const AB = 24;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = 'file://' + join(root, 'dist', 'ui.html');
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const fails = [];
const check = (name, cond, detail = '') => {
  console.log(`${cond ? '✓' : '✗'} ${name}${cond || !detail ? '' : ` — ${detail}`}`);
  if (!cond) fails.push(name);
};
/** B.20 UW-D2 — `navigator.platform`을 고정한다(기본 Mac → {undo} = ⌘Z). */
const pinPlatform = (p, plat = 'MacIntel') => p.addInitScript((x) => Object.defineProperty(Navigator.prototype, 'platform', { get: () => x, configurable: true }), plat);

const pageErrors = [];
async function open(width = 560, tab = 'layer') {
  const p = await browser.newPage({ viewport: { width, height: 510 } });
  await pinPlatform(p); // B.20 UW-D2 — {undo}는 Mac 기준(⌘Z)으로 본다
  p.setDefaultTimeout(8000); // 없는 고르개를 30초씩 기다리지 않게
  p.on("pageerror", (e) => { pageErrors.push(e.message); console.log("PAGEERROR", e.message, (e.stack||"").split("\n").slice(0,3).join(" | ")); });
  await p.addInitScript(() => {
    window.__sent = [];
    window.parent.postMessage = (m) => window.__sent.push(m.pluginMessage);
  });
  await p.goto(url);
  if (tab) await goTab(p, tab);
  return p;
}
/** v4 탭 이동 — layer → 선택 탭 › 연결 하위 화면, settings → ⚙, 그 밖은 세그먼트(IA v4 §2.1). */
async function goTab(p, tab) {
  if (tab === 'settings') return p.click('#btnSettings');
  if (tab === 'layer' || ['bind', 'rename', 'make'].includes(tab)) return goSub(p, tab === 'layer' ? 'bind' : tab);
  return p.click(`#tabbtn-${tab}`);
}
/** 선택 탭 하위 화면으로 — [data-go-sub] 위임 링크를 잠깐 붙여 누른다. */
async function goSub(p, sub) {
  await p.evaluate((sub) => { const b = document.createElement('button'); b.dataset.goSub = sub; b.id = '__goSub'; document.body.appendChild(b); b.click(); b.remove(); }, sub);
}
const recv = (p, m) => p.evaluate((m) => window.dispatchEvent(new MessageEvent('message', { data: { pluginMessage: m } })), m);
const sent = (p, type) => p.evaluate((t) => window.__sent.filter((m) => m && m.type === t), type);
/** 만들기 연결 단계의 기존 텍스트 스타일 미리보기(ia-v4 §4.3 B.35 ④)에 답한다 — rows가 있으면 APPLY_SELECTED에도 답한다. */
async function wizTs(p, reqId, rows = [], applied = 0) {
  await p.waitForTimeout(30);
  const pv = (await sent(p, 'PREVIEW_TEXT_STYLES')).filter((m) => m.reqId === reqId).at(-1);
  if (!pv) return null;
  await recv(p, { type: 'TEXT_STYLES_PREVIEW', reqId, rows, skipReasons: {} });
  if (!rows.length) return pv;
  await p.waitForTimeout(30);
  const as = (await sent(p, 'APPLY_SELECTED')).filter((m) => m.reqId === reqId).at(-1);
  if (as) await recv(p, { type: 'APPLY_RESULT', bound: 0, skipped: 0, reasons: {}, reqId, textStylesApplied: applied, textStylesSkipped: 0 });
  return pv;
}
const lastReq = async (p, type) => (await sent(p, type)).at(-1)?.reqId;
/** 우클릭 메뉴 열기 — 510 높이에서는 행이 아래에 있어, 클릭 전 스크롤이 메뉴를 닫지 않게 먼저 화면 안으로. */
async function rightClick(p, selector) {
  const vid = /data-id="([^"]+)"/.exec(selector)?.[1];
  if (vid && !(await p.$(selector))) await showVarRow(p, vid); // B.148 — 다른 컬렉션 줄이면 그 컬렉션을 고름
  await p.$eval(selector, (e) => e.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(100);
  await p.click(selector, { button: 'right' });
}
const tabsOf = (p) => p.$$eval('#makeTabs [role="tab"]:not([hidden])', (e) => e.map((x) => `${x.textContent}${x.getAttribute('aria-selected') === 'true' ? '*' : ''}`));
// 결과 알림 Toast(ia-v4 §4.1b — DS-3b): 공통 상태 줄 대신. 없으면 ''.
const toastText = (p) => p.evaluate(() => document.querySelector('#toastHost .ds-toast__text')?.textContent ?? '');
const toastAct = (p) => p.evaluate(() => document.querySelector('#toastHost .ds-toast__action')?.textContent ?? '');
const toastTip = (p) => p.evaluate(() => document.querySelector('#toastHost .ds-toast__text')?.title ?? '');
const toastTone = (p) => p.evaluate(() => (document.querySelector('#toastHost .ds-toast')?.className.match(/ds-toast--(\w+)/) ?? [])[1] ?? '');
const toastShown = (p) => p.evaluate(() => { const t = document.querySelector('#toastHost .ds-toast'); return !!t && t.getClientRects().length > 0 && t.getBoundingClientRect().width > 0; });
const toastActShown = (p) => p.evaluate(() => !!document.querySelector('#toastHost .ds-toast__action'));
const visible = (p, sel) => p.$eval(sel, (e) => e.offsetParent !== null && getComputedStyle(e).display !== 'none');

const PREREQ = { type: 'PREREQ_STATE', hasGlobal: true, tierVars: 3, otherVars: 0 }; // 연결할 변수가 있는가는 로컬 변수 수(tierVars + otherVars)로 본다(ia-v4 §2.9 S2-P9 — hasBindable 삭제)
// 둘째 인자(옛 bound — 준비 현황용, S-1a에서 메시지에서 뺌)는 읽지 않는다. 부르는 곳이 많아 자리만 남겨 둔다.
const sel = (count, _bound) => ({ type: 'SELECTION_STATE', count, scanned: count * 40, bindable: 12, capped: false, selfSelect: false, firstName: 'Card', ids: Array.from({ length: count }, (_, i) => `s${i}`) });
const nodes = [{ id: 'n1', name: 'card', type: 'FRAME', depth: 0, parentId: null }];
const c = (field, v = 'vA') => ({ nodeId: 'n1', field, currentValue: '8', variableId: v, variableName: 'spacing/8', tier: 1 });
const preview = (reqId) => ({ type: 'APPLY_RESULT', preview: true, bound: 2, skipped: 0, reasons: {}, candidates: [c('itemSpacing'), c('paddingLeft')], nodes, skips: [], reqId });

/** 새로 만들 값 하나(APPLY_RESULT.make — ia-v4 §2.9 S2-P7): 종류 · 값 · 용도 묶음별 자리 수. 카드 1의 n · q는 이 목록에서만 나온다. */
const mkv = (kind, value, by) => ({ kind, value, by });
const FILL_G = 'ALL_FILLS|FRAME_FILL';

/* 연결 화면(IA v4 §4.2) 읽기 도우미 */
const locked = (p, sel) => p.getAttribute(sel, 'aria-disabled').then((v) => v === 'true');
const named = async (p, sel, name) => (await p.getByRole('button', { name, exact: true }).count()) >= 1 && (await p.$eval(sel, (e, n) => e.textContent.trim() === n, name));
const emptyText = (p) => p.$eval('#bindEmpty', (e) => (e.hidden ? null : e.querySelector('.be-text')?.textContent ?? ''));
const lockMsg = async (p, sel) => { await p.click(sel, { force: true }); return toastText(p); };
/** 목록(트리 §2.7) — 머리는 "이름 {n}개", 줄은 [이름(옅은 칸 — "→ " 뺌), 곳 수(왼쪽 글), 켬](TR 뒤 — ia-v4 §2.7 "변수 목록 모양"). */
const bindList = (p) => p.$$eval('#bindTree > .tr', (e) => e.map((x) => (x.classList.contains('tr-head') ? `${x.querySelector('.tr-name').textContent} ${x.querySelector('.tr-cnt').textContent}` : [x.querySelector('.vchip .al').textContent.replace(/^→ /, ''), x.querySelector('.tr-lt').textContent, x.querySelector('.bv-switch').getAttribute('aria-checked') === 'true'])));
const TS0 = { hasStyle: 0, noStyle: 0, ambiguous: 0, mixed: 0, instance: 0 };
const tsPrev = (reqId, rows = [], skipReasons = {}) => ({ type: 'TEXT_STYLES_PREVIEW', reqId, rows, skipReasons: { ...TS0, ...skipReasons } });
/** 찾기 응답(변수 + 텍스트 스타일) — 마지막 APPLY 차례로. */
async function found(p, extra = {}, rows = [], tsSkips = {}) {
  const id = await lastReq(p, 'APPLY');
  await recv(p, { ...preview(id), ...extra });
  await recv(p, tsPrev(id, rows, tsSkips));
}
/** 선택 탭 → 선택 1개 → 자동 찾기까지(응답 전). */
async function openSel(p, prereq = PREREQ) {
  await recv(p, prereq);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, sel(1, 0));
  await p.waitForTimeout(450);
  const u = (await sent(p, 'SCAN_USAGE')).at(-1);
  if (u) await recv(p, usageResult(u.reqId, {}));
}
const cand = (nodeId, field, variableId, variableName, currentValue = '8', extra = {}) => ({ nodeId, field, currentValue, variableId, variableName, tier: 2, ...extra });
const B2_CANDS = [
  cand('n1', 'itemSpacing', 'sp8', 'spacing/8'),
  cand('n2', 'itemSpacing', 'sp8', 'spacing/8'),
  cand('n1', 'topLeftRadius', 'sp8', 'spacing/8'), // 같은 변수 · 다른 종류 → 줄이 따로
  cand('n1', 'fills', 'tx', 'color/text/default', '#111111', { index: 0, variableValue: '#111111' }),
  cand('t1', 'fontSize', 'fs16', 'font/size/16', '16'), // t1은 스타일 후보 → 빠짐
  cand('t3', 'fontSize', 'fs16', 'font/size/16', '16'),
];
const B2_TS = [{ styleId: 'S:body', name: 'body/medium', nodeIds: ['t1', 't2'] }];


/* 9 — 변수 탭(IA v3 §4.2~§4.4) */
const COLS = [
  { id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'm', name: 'Mode 1' }], defaultModeId: 'm', tierWhy: { kind: 'ratio', alias: 0, counted: 4 } },
  { id: 's', name: 'Semantic', tier: 2, modes: [{ modeId: 'l', name: 'Light' }, { modeId: 'd', name: 'Dark' }], defaultModeId: 'l', tierWhy: { kind: 'owned' } },
];
const VARS = [
  { id: 'g0', name: 'color/gray/0', collectionId: 'g', type: 'COLOR', values: { m: { kind: 'color', hex: '#FFFFFF' } }, scopes: [], description: '' },
  { id: 'g9', name: 'color/gray/900', collectionId: 'g', type: 'COLOR', values: { m: { kind: 'color', hex: '#111111' } }, scopes: [], description: '' },
  { id: 'sp8', name: 'spacing/8', collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: '8' } }, scopes: ['GAP'], description: '' },
  { id: 'r4', name: 'radius/4', collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: '4' } }, scopes: [], description: '' },
  { id: 'tx', name: 'color/text/default', collectionId: 's', type: 'COLOR', values: { l: { kind: 'alias', aliasId: 'g9', aliasName: 'color/gray/900' }, d: { kind: 'alias', aliasId: 'g0', aliasName: 'color/gray/0' } }, scopes: [], description: '' },
];
const usageResult = (reqId, usage, extra = {}) => ({ type: 'USAGE_RESULT', reqId, usage, libraryVars: [], deleted: { count: 0, nodeIds: [] }, scanned: 40, ...extra });
/** 알약 탭 모양(VF-D36) — 고른 탭 바탕 · 글이 color-primary · color-text-on-primary인지, 고르지 않은 탭 바탕 없음, 줄 아래 선 없음. */
const pillLook = (p, bar) => p.evaluate((bar) => {
  const tok = (v, prop) => { const d = document.createElement('div'); d.style[prop] = `var(${v})`; document.body.appendChild(d); const c = getComputedStyle(d)[prop]; d.remove(); return c; };
  const el = document.querySelector(bar);
  const tabs = [...el.querySelectorAll('[role="tab"]:not([hidden])')];
  const sel = tabs.find((x) => x.getAttribute('aria-selected') === 'true');
  const other = tabs.find((x) => x.getAttribute('aria-selected') !== 'true');
  const cs = getComputedStyle(sel);
  return { selBg: cs.backgroundColor === tok('--color-primary', 'backgroundColor'), selFg: cs.color === tok('--color-text-on-primary', 'color'), selN: sel.querySelector('.n') ? getComputedStyle(sel.querySelector('.n')).color === tok('--color-text-on-primary', 'color') : true, otherBg: other ? getComputedStyle(other).backgroundColor : null, round: parseFloat(cs.borderTopLeftRadius) >= 14, h: Math.round(sel.getBoundingClientRect().height), line: getComputedStyle(el).borderBottomWidth };
}, bar);
/**
 * 고른 요소들의 CSS 전환(transition)이 끝날 때까지 기다린다 — 고정 시간(waitForTimeout) 대신.
 * 클래스를 바꾼 직후 전환은 다음 프레임이 돌 때까지 시작값(currentTime 0)에 머물러, getComputedStyle이 바뀌기 전 값을 준다
 * (단추 바탕 전환 motion-duration-fast — 프레임이 늦으면 40ms 뒤에도 투명). getAnimations()는 스타일을 먼저 반영하므로 방금 시작한 전환도 잡는다.
 */
const transitionsDone = (p, selector) => p.$$eval(selector, (els) => Promise.allSettled(els.flatMap((x) => x.getAnimations().map((a) => a.finished))).then(() => undefined));
const pillOk = (l) => l.selBg && l.selFg && l.selN && (l.otherBg === null || l.otherBg === 'rgba(0, 0, 0, 0)') && l.round && l.h === 28 && l.line === '0px';
/* 만들기 카드(IA v4 §4.1 상태 6 · B.18) — 카드가 보낸 추출 · 미리보기에 답한다. */
const MC_TOKENS = [
  // freeBy = 그 값의 빈 자리 수(용도 묶음별 — 연결 찾기가 자리로 모으는 것과 같은 것). 값 줄의 "{n}곳"과 버튼의 p가 이 수다(ia-v4 §2.9 S2-P7)
  { name: 'color/101828', category: 'color', value: '#101828', sources: ['fills'], count: 31, freeBy: { 'ALL_FILLS|FRAME_FILL': 30, 'ALL_FILLS|TEXT_FILL': 10 } },
  { name: 'color/FFFFFF', category: 'color', value: '#FFFFFF', sources: ['fills'], count: 24, freeBy: { 'ALL_FILLS|FRAME_FILL': 24 } },
  { name: 'spacing/8', category: 'gap', value: 8, sources: ['itemSpacing'], count: 22, freeBy: { GAP: 30 } },
  { name: 'spacing/4', category: 'gap', value: 4, sources: ['itemSpacing'], count: 18, freeBy: { GAP: 18 } },
  { name: 'radius/8', category: 'radius', value: 8, sources: ['topLeftRadius'], count: 3, freeBy: { CORNER_RADIUS: 12 } },
  { name: 'font-size/16', category: 'fontSize', value: 16, sources: ['fontSize'], count: 9, freeBy: { FONT_SIZE: 9 } },
];
/** 카드의 마지막 EXTRACT에 tokens로 답하고, 이어지는 미리보기에 states로 답한다(roles = r). */
async function cardAnswer(p, tokens = MC_TOKENS, states = null, roles = 4) {
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens });
  await p.waitForTimeout(20);
  const pv = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
  if (pv && pv.reqId > ex.reqId) {
    const st = states ?? Object.fromEntries(pv.tokens.map((tk) => [tk.name, { state: 'new' }]));
    await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: pv.tokens.length, updated: 0, summary: '', roles, skippedManual: 0, tokenStates: st, roleRows: [] });
  }
  await p.waitForTimeout(40);
  return pv;
}
/** 카드 안 카드 찾기(ia-v4 §2.8 · B.12) — 보이는 카드(.step · .sel-card · .modal) 안에서 테두리나 그림자 + 둥근 모서리 + 배경을 모두 가진 요소. */
const swStates = (p, tree) => p.$$eval(`${tree} .bv-switch`, (e) => e.map((x) => x.getAttribute('aria-checked')).join(''));
const nestedCards = (p) => p.evaluate(() => {
  const EX = 'button,input,select,textarea,.tabs,.tag,.swatch,.mk-row .sw,.bv-chip,.bv-sw,.bv-track,.bar,.tr-skel,.alias-pill,.vp-item,.tier-chip,.chip,.ed-field,.bf-swatch,.ed-picker,.vr-sw';
  document.activeElement?.blur?.();
  const clear = (c) => c === 'rgba(0, 0, 0, 0)' || c === 'transparent';
  const isCard = (e) => {
    const s = getComputedStyle(e);
    const border = ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(s[`border${k}Width`]) > 0 && s[`border${k}Style`] !== 'none' && !clear(s[`border${k}Color`]));
    const shadow = s.boxShadow && s.boxShadow !== 'none';
    const round = ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].some((k) => parseFloat(s[`border${k}Radius`]) > 0);
    return (border || shadow) && round && !clear(s.backgroundColor);
  };
  const bad = [];
  for (const card of document.querySelectorAll('.step, .sel-card, .modal')) {
    if (!card.getClientRects().length || card.matches('.step.bind-v4')) continue; // 하위 화면 셋은 카드가 아니다(DS-3c S3-D18)
    for (const e of card.querySelectorAll('*')) {
      if (!e.getClientRects().length || e.closest(EX)) continue;
      if (isCard(e)) bad.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')}#${e.id}`);
    }
  }
  return bad;
});
const rowShape = (p, s) => p.$eval(s, (e) => { const c = getComputedStyle(e); return { top: c.borderTopWidth, bottom: c.borderBottomWidth, radius: c.borderTopLeftRadius, bg: c.backgroundColor, minH: c.minHeight, pl: c.paddingLeft }; });
const rowIds = (p) => p.$$eval('#varTree .vf-n', (e) => e.map((x) => x.dataset.id));
/** 변수 탭 표 모양(V-F1 — §4.6 "변수 탭 표"): 컬렉션 머리(검색) "{{이름}}", 경로 머리 "[경로]", 줄마다 "이름|칸1|칸2…" — 칸은 별칭 알약 글(끝 두 마디) 앞에 "@", 직접 값은 글 그대로. */
const treeShape = (p) => p.$eval('#varTree', (root) => {
  const out = [];
  for (const el of root.querySelectorAll('.vf-colhead, .vf-gh, .vf-r')) {
    if (el.classList.contains('vf-colhead')) out.push(`{${el.textContent.replace(/^[GSC–]/, '').trim()}}`);
    else if (el.classList.contains('vf-gh')) out.push(`[${el.textContent}]`);
    else out.push([el.querySelector('.vf-n .t').textContent, ...[...el.querySelectorAll('.vf-v')].map((c) => (c.querySelector('.vf-pill') ? `@${c.querySelector('.vf-pill .tx').textContent}` : c.querySelector('.vf-pv')?.textContent ?? ''))].join('|'));
  }
  return out;
});
/** 사이드바 항목 [이름, 숫자] (결정 B). */
const sideItems = (p) => p.$$eval('#varSide .vs-item[data-key^="side:col:"]', (e) => e.map((x) => [x.querySelector('.vs-name').textContent, x.querySelector('.vs-num').textContent]));
/** 고른 컬렉션 줄(굵게 — .cur)의 키. aria-selected는 그 컬렉션의 "모든 변수" · 그룹 줄에 있다(V-F1 VF-D3). */
const sideSelected = (p) => p.$eval('#varSide .vs-item.cur', (e) => e.dataset.key).catch(() => null);
// B.139 §3.10 — 켠 Set 줄은 [Edit](edit:{id})로, 나머지는 줄 본문(open:{id})으로 하위 화면에 들어간다
const openRow = async (p, sel) => { const m = /data-key="open:([^"]+)"/.exec(sel); const e = m ? await p.$(sel.replace(`open:${m[1]}`, `edit:${m[1]}`)) : null; if (e) await e.click(); else { const off = await p.$('#cgBody2 [data-key="offMore"][aria-expanded="false"]'); if (off && !(await p.$(sel))) { await off.click(); await p.waitForTimeout(30); } await p.click(sel); } };
const sideAria = (p) => p.$eval('#varSide [aria-selected="true"]', (e) => e.dataset.key).catch(() => null);
{
  // B.3 변수 탭(IA v4 §4.6~§4.9) — 머리 줄 · 사이드바 · 팔레트 · 줄 · 클릭 연결 · 메뉴 · 상세 · 새 변수 · 복제 · 삭제
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  check('9 첫 표 전에는 불러오는 중', await visible(p, '#varLoading'));
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  check('9 로컬 변수 0개 → "아직 변수가 없어요" 빈 상태(v4 §4.6)', (await visible(p, '#varEmpty')) && !(await visible(p, '#varList')));
  check('9 빈 상태 [선택에서 변수 만들기] — 선택 없으면 잠금', await locked(p, '#btnVarEmptyMake'));
  // 선택이 바뀌면 잠금도 따라간다(B.15 — 쓰는 변수 결과로 변수 탭을 다시 그리지 않아도)
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  const unlocked9 = !(await locked(p, '#btnVarEmptyMake'));
  await recv(p, { ...sel(0, 0), scanned: 0, ids: [] });
  check('9 빈 상태 [선택에서 변수 만들기] — 선택을 따라감(선택 1 → 풀림 · 0 → 잠김)', unlocked9 && (await locked(p, '#btnVarEmptyMake')), String(unlocked9));
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  check('9 로컬 변수 있음 → 목록', await visible(p, '#varList'));
  check('9 머리 줄 — 검색 칸 · ＋ · ⋯ (검색 단추 · 목록 제목 없음)', (await visible(p, '#varSearch')) && (await p.$('#btnSearch')) === null && (await p.$('#varMainTitle')) === null);
  check('9 사이드바 = 컬렉션만 · 계층 순서(Global → Semantic — B.148 VK-D2) · 전체 수', JSON.stringify(await sideItems(p)) === JSON.stringify([['Global', '4'], ['Semantic', '1']]), JSON.stringify(await sideItems(p)));
  check('9 사이드바 tree · treeitem(V-F1 VF-D3)', (await p.getAttribute('#varSide', 'role')) === 'tree' && (await p.$$eval('#varSide .vs-item', (e) => e.every((x) => x.getAttribute('role') === 'treeitem'))));
  check('9 처음에는 첫 컬렉션(Global — B.148 VK-D2) · "모든 변수" 고름(aria-selected) · 그 컬렉션만 펼침(VF-P1)', (await sideSelected(p)) === 'side:col:g' && (await sideAria(p)) === 'side:all:g' && (await p.getAttribute('#varSide [data-key="side:col:g"]', 'aria-expanded')) === 'true' && (await p.getAttribute('#varSide [data-key="side:col:s"]', 'aria-expanded')) === 'false');
  await p.click('#varSide [data-key="side:col:s"]');
  check('9 모드 고르개 없음 — 모드는 표의 열(VF-D1) · 열 머리 "이름 · Light 기본 · Dark"', (await p.$('#modeSelect')) === null && JSON.stringify(await p.$$eval('#varTree .vf-head [role="columnheader"]', (e) => e.map((x) => x.textContent))) === JSON.stringify(['Name', 'LightDefault', 'Dark']), JSON.stringify(await p.$$eval('#varTree .vf-head [role="columnheader"]', (e) => e.map((x) => x.textContent))));
  // Semantic = 줄(끝 이름 · 값 알약), 그룹 머리, 사용 칸 없음
  check('9 Semantic 표 — 경로 한 줄 머리(color/text — VF-D6) · 이름 칸 끝 이름 · 모드마다 별칭 알약(값 없음 — VF-D2d)', JSON.stringify(await treeShape(p)) === JSON.stringify(['[color/text]', 'default|@gray/900|@gray/0']), JSON.stringify(await treeShape(p)));
  // Global = 팔레트 — 종류 순서(색 → 간격 → 반경 — B.148 VK-D1), 알약 · 동그라미
  await p.click('#varSide [data-key="side:col:g"]');
  const pal = await treeShape(p);
  check('9 Global 표 — 모든 변수가 줄(알약 · 격자 없음 — VF-D5) · 종류 순서 색 → 간격 → 반경(B.148) · 직접 값 글자만(색은 "#" 없이)', JSON.stringify(pal) === JSON.stringify(['[color/gray]', '0|FFFFFF', '900|111111', '[spacing]', '8|8', '[radius]', '4|4']), JSON.stringify(pal));
  check('9 이름 칸 툴팁 · 접근성 이름 "{전체 이름}" · 값 칸 툴팁 "{모드}: {값}" · 접근성 이름 "{끝 이름} · {모드}, {값}"', (await p.getAttribute('.vf-n[data-id="sp8"]', 'title')) === 'spacing/8' && (await p.getAttribute('.vf-n[data-id="sp8"]', 'aria-label')) === 'spacing/8' && (await p.getAttribute('[data-key="m:m|sp8"]', 'title')) === 'Mode 1: 8' && (await p.getAttribute('[data-key="m:m|sp8"]', 'aria-label')) === '8 · Mode 1, 8');
  const widths = await p.evaluate(() => {
    const w = (sel) => Math.round(document.querySelector(sel)?.getBoundingClientRect().width ?? -1);
    return { win: window.innerWidth, side: w('.vl-side'), hscroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  check('9 §8 폭 — 창 560 · 사이드바 144(V-F1) · 가로 스크롤 0', JSON.stringify(widths) === JSON.stringify({ win: 560, side: 144, hscroll: 0 }), JSON.stringify(widths));
  // 그룹 고름(VF-D3) — 사이드바 그룹 줄 → 표에 그 그룹만, 다시 "모든 변수"
  await p.click('#varSide [data-key="side:grp:g|spacing"]');
  check('9 사이드바 그룹 "spacing" 고름 → 표에 spacing만 · aria-selected 그 그룹 줄', JSON.stringify(await treeShape(p)) === JSON.stringify(['[spacing]', '8|8']) && (await sideAria(p)) === 'side:grp:g|spacing', JSON.stringify(await treeShape(p)));
  await p.click('#varSide [data-key="side:all:g"]');
  check('9 "모든 변수" → 다시 전체', (await treeShape(p)).length === 7);
  // 클릭 = 연결 — 선택 없음이면 보내지 않고 사유
  await p.click('.vf-n[data-id="sp8"]');
  check('9 선택 없음에서 클릭 → 연결 안 함 · "선택이 없어요"', (await sent(p, 'APPLY_VARIABLE')).length === 0 && (await toastText(p)).includes('Nothing selected'));
  await recv(p, { ...sel(1, 2), scanned: 40, firstName: 'Card', ids: ['1:2'] });
  await p.waitForTimeout(450);
  await p.dblclick('.vf-n[data-id="sp8"]');
  const av = await sent(p, 'APPLY_VARIABLE');
  check('9 더블클릭 → 연결 한 번(두 번째 click 버림) · target 없음', av.length === 1 && av[0].id === 'sp8' && !('target' in av[0]), JSON.stringify(av));
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: av[0].reqId, applied: 3, skipped: 1, skipReasons: { 'not-autolayout': 1 }, name: 'spacing/8' });
  check('9 결과 "레이어 3개에 spacing/8 연결 · 1개는 맞지 않아 건너뜀 · ⌘Z로 되돌리기" + 사유 툴팁', (await toastText(p)) === 'Connected “spacing/8” to 3 layers · 1 skipped · ⌘Z to undo' && (await toastTip(p)).includes('Not auto layout 1'), await toastText(p));
  // 연결 중에는 다른 클릭 연결 잠금
  await p.focus('.vf-n[data-id="r4"]');
  await p.keyboard.press(' ');
  const av2 = (await sent(p, 'APPLY_VARIABLE')).at(-1);
  check('9 Space → 연결', av2.id === 'r4' && (await sent(p, 'APPLY_VARIABLE')).length === 2);
  await p.click('.vf-n[data-id="sp8"]');
  check('9 클릭 연결 진행 중 → 쓰기 잠금 사유 · 요청 없음', (await sent(p, 'APPLY_VARIABLE')).length === 2 && (await toastText(p)).includes('Wait for “Connect variable” to finish'), await toastText(p));
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: av2.reqId, applied: 0, skipped: 2, skipReasons: { 'no-prop': 2 }, name: 'radius/4' });
  check('9 하나도 못 붙임 → "선택한 레이어에 radius/4을 붙일 곳이 없어요"', (await toastText(p)) === 'No spots to connect in the selection: radius/4');
  // 키보드(V-F1 — grid): ← → 같은 줄 옆 칸 · ↑ ↓ 같은 열 위 · 아래 줄(경로 머리 건너뜀)
  await p.focus('.vf-n[data-id="g0"]');
  await p.keyboard.press('ArrowRight');
  check('9 이름 칸 → = 같은 줄 값 칸', (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'm:m|g0', await p.evaluate(() => document.activeElement?.dataset?.key));
  await p.keyboard.press('ArrowDown');
  check('9 값 칸 ↓ = 아래 줄 같은 열', (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'm:m|g9');
  await p.keyboard.press('ArrowLeft');
  check('9 ← = 같은 줄 이름 칸', (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'v:g9');
  await p.focus('.vf-n[data-id="r4"]');
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('ArrowUp');
  check('9 ↑ ↑ — 경로 머리를 건너뛰어 위 그룹 줄(radius/4 → spacing/8 → color/gray/900 — B.148 색 먼저)', (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'v:g9', await p.evaluate(() => document.activeElement?.dataset?.key));
  // 우클릭 메뉴 — 다른 곳에 연결 ▸ · 상세… · 복제 · 삭제
  await rightClick(p, '.vf-n[data-id="sp8"]');
  check('9 우클릭 메뉴 항목', JSON.stringify(await p.$$eval('.ctx-menu button', (e) => e.map((x) => x.childNodes[0].textContent))) === JSON.stringify(['Connect elsewhere ▸', 'Details', 'Duplicate', 'Delete']), JSON.stringify(await p.$$eval('.ctx-menu button', (e) => e.map((x) => x.textContent))));
  await p.keyboard.press('ArrowRight');
  const subm = await p.$$eval('.ctx-menu >> nth=1 >> button', (e) => e.map((x) => [x.childNodes[0].textContent, x.getAttribute('aria-disabled')])).catch(async () => p.$$eval('.ctx-menu:last-child button', (e) => e.map((x) => [x.childNodes[0].textContent, x.getAttribute('aria-disabled')])));
  check('9 → 하위 메뉴 — 간격 항목(GAP 용도라 모두 열림)', subm.length === 6 && subm[0][0] === 'Gap' && subm.every((x) => x[1] !== 'true'), JSON.stringify(subm));
  await p.keyboard.press('ArrowLeft');
  check('9 ← 하위 메뉴 닫힘 · 포커스는 그 항목', (await p.$$('.ctx-menu')).length === 1 && (await p.evaluate(() => document.activeElement?.getAttribute('aria-haspopup'))) === 'menu');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  check('9 하위 메뉴 "안쪽 여백(4방향)" → target padding', (await sent(p, 'APPLY_VARIABLE')).at(-1).target === 'padding');
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: (await sent(p, 'APPLY_VARIABLE')).at(-1).reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'spacing/8' });
  // 반경 변수(용도 []) — 하위 항목 전부 aria-disabled
  await rightClick(p, '.vf-n[data-id="r4"]');
  await p.keyboard.press('ArrowRight');
  check('9 용도 [] 변수 → 하위 항목 모두 aria-disabled', (await p.$$eval('.ctx-menu', (ms) => [...ms.at(-1).querySelectorAll('button')].every((b) => b.getAttribute('aria-disabled') === 'true'))));
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
  // 검색 — 모든 컬렉션 · 경로 머리 · 사이드바 흐림 · 결과 없음
  await p.fill('#varSearch', 'color');
  check('9 검색 — 컬렉션마다 표(VF-P6) · 경로 머리는 경로만 · 사이드바 흐림', JSON.stringify(await treeShape(p)) === JSON.stringify(['{Global}', '[color/gray]', '0|FFFFFF', '900|111111', '{Semantic}', '[color/text]', 'default|@gray/900|@gray/0']) && (await p.$eval('#varSide', (e) => e.classList.contains('dim'))) && (await p.$$('#varTree .vf-tbl[role="grid"]')).length === 2, JSON.stringify(await treeShape(p)));
  await p.fill('#varSearch', 'zzz');
  check('9 검색 결과 없음 문구', (await p.textContent('#varTree')).includes('No variables match “zzz”'));
  await p.focus('#varSearch');
  await p.keyboard.press('Escape');
  check('9 Esc로 검색 지움', (await p.inputValue('#varSearch')) === '' && (await p.$('.vf-n[data-id="sp8"]')) !== null);
  // DK-D12 — 변수 탭 [⋯] 없음(항목이 내보내기 하나였음 — 탭 줄 [내보내기]가 맡음) · 옛 준비 현황 · 이름 다시 짓기 없음
  check('9 DK-D12 변수 탭 [⋯](#btnVarMore) 없음 · #readinessPop · #btnTsRename 없음', (await p.$('#btnVarMore')) === null && (await p.$('#readinessPop')) === null && (await p.$('#btnTsRename')) === null);
  // V-F2 — 머리 줄 [＋] 없음(VF-D18) · 하단 [＋ 변수 만들기](VF-D9 · VF-D17)
  check('9 V-F2 머리 줄 [＋] 없음 · 머리 줄 단추는 [내보내기] · [가져오기] · [안 쓰는 변수 찾기](S-4 · DK-D12 [⋯] 없앰 · B.119 EX-D2 · B.128)', (await p.$('#btnAddVar')) === null && JSON.stringify(await p.$$eval('#listHead .lh-row > button', (e) => e.map((x) => x.id))) === JSON.stringify(['btnHeadExport', 'btnHeadImport', 'btnVarUnused']));
  const cf = await p.evaluate(() => {
    const f = document.getElementById('varCreateFoot').getBoundingClientRect();
    const side = document.getElementById('varSide').getBoundingClientRect();
    const main = document.querySelector('.vl-main').getBoundingClientRect();
    const b = document.getElementById('btnCreateVar');
    return { h: Math.round(f.height), bottom: Math.round(f.bottom), win: innerHeight, left: Math.round(f.left), sideR: Math.round(side.right), mainR: Math.round(main.right), right: Math.round(f.right), winW: innerWidth, text: b.textContent.trim(), icon: !!b.querySelector('svg'), line: getComputedStyle(document.getElementById('varCreateFoot')).borderTopWidth };
  });
  check('9 V-F2 하단 [＋ 변수 만들기] — 오른쪽 표 영역 아래(사이드바 오른쪽 ~ 창 오른쪽 끝 — B.98 VB-D8) · 창 바닥 · 높이 40 · 위 1px 선 · 아이콘 + "변수 만들기"', cf.h === 40 && cf.bottom === cf.win - AB && cf.left === cf.sideR && cf.right === cf.winW && cf.text === 'Create variable' && cf.icon && cf.line === '1px', JSON.stringify(cf));
  await p.click('#btnCreateVar');
  check('9 새 변수 팝업 — 컬렉션 · 이름 · 타입 기본(지금 보이는 첫 그룹 = 색 — B.148 VK-D3) · [취소] [만들기]', (await p.textContent('.modal')).includes('G Global') && (await p.inputValue('.modal select.ed-type')) === 'COLOR' && (await p.textContent('.modal')).includes('Create'));
  await p.selectOption('.modal select.ed-type', 'FLOAT');
  await p.fill('.modal .ed-field input >> nth=0', 'spacing/12');
  await p.fill('.modal .ed-field input >> nth=1', '12');
  await p.click('.modal button >> text=Create');
  const cv = (await sent(p, 'CREATE_VARIABLE')).at(-1);
  check('9 [만들기] → CREATE_VARIABLE(컬렉션 · 이름 · 값 · 용도 GAP)', cv?.collectionId === 'g' && cv.name === 'spacing/12' && cv.varType === 'FLOAT' && cv.values.m?.value === 12 && JSON.stringify(cv.scopes) === '["GAP"]', JSON.stringify(cv));
  await recv(p, { type: 'VARIABLE_CREATED', reqId: cv.reqId, id: 'sp12' });
  check('9 만든 뒤 팝업 닫힘', (await p.$('.modal')) === null);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: [...VARS, { id: 'sp12', name: 'spacing/12', collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: '12' } }, scopes: ['GAP'], description: '' }] });
  check('9 새 변수로 포커스', (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'sp12');
  // 복제 → 상세 열고 이름 칸
  await rightClick(p, '.vf-n[data-id="sp8"]');
  await p.click('.ctx-menu button >> text=Duplicate');
  const dv = (await sent(p, 'DUPLICATE_VARIABLE')).at(-1);
  check('9 복제 → DUPLICATE_VARIABLE', dv?.id === 'sp8');
  await recv(p, { type: 'VARIABLE_DUPLICATED', reqId: dv.reqId, newId: 'sp8c' });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: [...VARS, { id: 'sp8c', name: 'spacing/8-copy', collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: '8' } }, scopes: ['GAP'], description: '' }] });
  check('9 복제 뒤 상세 열림 · 이름 칸 포커스', (await p.$('.modal')) !== null && (await p.evaluate(() => document.activeElement?.value)) === 'spacing/8-copy');
  // 복제 전에 읽기 시작한 표가 복사본 없이 늦게 온다. 줄을 지우면 닫을 때 포커스가 첫 그룹 머리로 떨어진다.
  const gvtBefore = (await sent(p, 'GET_VAR_TABLE')).length;
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.keyboard.press('Escape');
  check('9 상세가 열린 동안 버린 표가 있으면 닫을 때 새 표 요청(GET_VAR_TABLE 한 번)', (await sent(p, 'GET_VAR_TABLE')).length === gvtBefore + 1);
  check('9 복제 상세를 닫으면 복사본 줄(늦은 표가 복사본을 빼도 첫 머리가 아님)', (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'sp8c', await p.evaluate(() => `${document.activeElement?.dataset?.key ?? ''} ${document.activeElement?.textContent ?? ''}`));
  // 삭제 — 확인 팝업(처음 포커스 [취소]) · m(가리키는 변수 수)
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await rightClick(p, '.vf-n[data-id="g9"]');
  await p.click('.ctx-menu button >> text=Delete');
  const mt = await p.textContent('.modal');
  check('9 삭제 확인 — 제목 · 가리키는 변수 1개 · 레이어 안내 · 포커스 [취소]', mt.includes('Delete variable “color/gray/900”?') && mt.includes('1 variable pointing here') && mt.includes('will lose this variable') && (await p.evaluate(() => document.activeElement?.textContent)) === 'Cancel', mt);
  await p.click('.modal button.danger');
  const del = (await sent(p, 'DELETE_VARIABLE')).at(-1);
  check('9 [삭제] → DELETE_VARIABLE', del?.id === 'g9');
  await recv(p, { type: 'VARIABLE_DELETED', reqId: del.reqId, id: 'g9' });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS.filter((v) => v.id !== 'g9') });
  check('9 지운 뒤 포커스 — 같은 그룹 이전 항목(color/gray/0)', (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'g0');
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  // 상세 — Enter · 이름 복사 · CSS · 쓰인 곳 직접만 · [모두 선택] · [→]
  await p.click('#varSide [data-key="side:col:s"]');
  await p.focus('.vf-n[data-id="tx"]');
  await p.keyboard.press('Enter');
  const fq = (await sent(p, 'FIND_VAR_USERS')).at(-1);
  check('9 Enter → 상세 · 쓰인 곳은 그 변수 하나만(직접만)', JSON.stringify(fq?.varIds) === '["tx"]' && fq.limit === 50);
  check('9 상세 — [⧉ 이름 복사] · CSS 줄 --color-text-default', (await p.$('.modal .ed-copyname')) !== null && (await p.textContent('.modal .ed-css code')) === '--color-text-default');
  await recv(p, { type: 'VAR_USERS', reqId: fq.reqId, layers: [{ id: 'n1', name: 'Title' }], totalLayers: 60, places: 80 });
  check('9 쓰인 곳 머리 "80곳 · 모두 선택" · 툴팁', (await p.textContent('.modal .uses-head')) === '80 spots · Select all' && (await p.getAttribute('.modal .uses-head span', 'title')) === 'Includes layers inside instances');
  await p.click('#edTabUses'); // VF-D35 — 쓰인 곳은 [쓰인 곳] 탭
  await p.click('.modal .uses-head button');
  check('9 [모두 선택] → SELECT_VAR_USERS(그 변수 · 기준)', JSON.stringify((await sent(p, 'SELECT_VAR_USERS')).at(-1)?.varIds) === '["tx"]');
  await p.click('#edTabProps');
  check('9 별칭 칸에 [→]', (await p.$$('.modal .ed-go')).length === 2);
  const toast0 = await p.$$eval('.ds-toast', (e) => e.length);
  await p.click('.modal .ed-go >> nth=0');
  await p.waitForTimeout(50);
  const jr =await p.evaluate(() => { const r = document.querySelector('.vf-r.jumped'); if (!r) return null; const s = getComputedStyle(r, '::after'); const n = r.querySelector('.vf-n').getBoundingClientRect(); const top = document.elementsFromPoint(n.left + 1, n.top + n.height / 2); return { id: r.dataset.row, n: document.querySelectorAll('.vf-r.jumped').length, ow: s.borderTopWidth, os: s.borderTopStyle, z: Number(s.zIndex) > Number(getComputedStyle(r.querySelector('.vf-n')).zIndex), toasts: document.querySelectorAll('.ds-toast').length }; });
  check('9 [→] → 팝업 닫고 Global의 color/gray/900로 · 그 줄 전체 검은 테두리 2(고정 이름 칸 위) · Toast 없음(되돌리기 없음)', (await p.$('.modal')) === null && (await sideSelected(p)) === 'side:col:g' && (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'g9' && jr?.id === 'g9' && jr.n === 1 && jr.ow === '2px' && jr.os === 'solid' && jr.z && jr.toasts <= toast0 && !(await toastText(p)).includes('moved'), JSON.stringify([!!(await p.$('.modal')), await sideSelected(p), await p.evaluate(() => document.activeElement?.dataset?.id ?? document.activeElement?.className), jr]));
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: [...VARS] });
  await p.waitForTimeout(40);
  check('9 [→] 테두리 — 표를 다시 그려도 남음', (await p.$$eval('.vf-r.jumped', (e) => e.map((x) => x.dataset.row).join(','))) === 'g9');
  await p.focus('.vf-n[data-id="g9"]');
  check('9 [→] 테두리 — 그 줄에 포커스가 돌아와도 남음', (await p.$$('.vf-r.jumped')).length === 1);
  await p.keyboard.press('ArrowUp'); // color/gray/0 줄로
  check('9 [→] 테두리 — 키보드로 다른 줄로 가면 지움', (await p.$$('.vf-r.jumped')).length === 0);
  await p.click('#varSide [data-key="side:col:s"]');
  await p.focus('.vf-n[data-id="tx"]');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(40);
  await p.click('.modal .ed-go >> nth=0');
  await p.waitForTimeout(50);
  await p.click('#varSide [data-key="side:col:s"]');
  check('9 [→] 테두리 — 다른 곳(사이드바)을 누르면 지움 · 돌아가기는 사이드바로', (await p.$$('.vf-r.jumped')).length === 0 && (await sideSelected(p)) === 'side:col:s');
  // 키보드 — 사이드바(tree — VF-D3)
  await p.focus('#varSide [data-key="side:col:s"]');
  await p.keyboard.press('ArrowDown');
  check('9 사이드바 ↓ → 다음 보이는 줄("모든 변수" — 고르지 않음)', (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'side:all:s' && (await sideSelected(p)) === 'side:col:s');
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('ArrowLeft');
  check('9 사이드바 ← 펴진 컬렉션 접기', (await p.getAttribute('#varSide [data-key="side:col:s"]', 'aria-expanded')) === 'false');
  await p.keyboard.press('ArrowRight');
  check('9 사이드바 → 펴기', (await p.getAttribute('#varSide [data-key="side:col:s"]', 'aria-expanded')) === 'true');
  await p.keyboard.press('Home');
  await p.keyboard.press('Enter');
  check('9 사이드바 Home · Enter → 첫 줄의 컬렉션(Global — B.148 VK-D2) 고르기 · Semantic 접힘(VF-P1)', (await sideSelected(p)) === 'side:col:g' && (await p.getAttribute('#varSide [data-key="side:col:s"]', 'aria-expanded')) === 'false', `${await sideSelected(p)}`);
  const tips = await p.$$eval('#varSide .vs-item[data-key^="side:col:"]', (e) => e.map((x) => [x.querySelector('.vs-badge')?.title, x.getAttribute('aria-label')]));
  check('9 계층 배지 툴팁 · 접근성 이름', tips.length === 2 && tips[1][0] === 'Plugin collection' && tips[1][1].endsWith(', Plugin collection') && tips[0][0] === '4 of 4 have direct values, so Global', JSON.stringify(tips));
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b3-vars.png` : '/dev/null' }).catch(() => {});
  await p.close();
}
{
  // B.41 — 사이드바 아래까지 경계선(VO-D2 — V-F1 뒤 x 143px). VO-D1 알약 순서는 V-F1(VF-D5)로 없어짐.
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  const many = [14, 2, 100, 4, 10].map((n) => ({ id: `s${n}`, name: `spacing/${n}`, collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: String(n) } }, scopes: ['GAP'], description: '' }));
  const colors = Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, name: `color/gray/${i}`, collectionId: 'g', type: 'COLOR', values: { m: { kind: 'color', hex: '#' + String(i).padStart(2, '0').repeat(3) } }, scopes: [], description: '' }));
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: [...many, { id: 'sa', name: 'spacing/alias', collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'alias', aliasId: 's2', aliasName: 'spacing/2' } }, scopes: [], description: '' }, ...colors, ...VARS.filter((v) => v.collectionId === 's')] });
  await p.click('#varSide [data-key="side:col:g"]');
  await p.waitForTimeout(30);
  const ids = await p.$$eval('#varTree .vf-n', (e) => e.map((x) => x.dataset.id).filter((x) => /^s\d/.test(x)));
  check('V-F1 Global 숫자 줄 — 기본 모드 값 작은 순(B.41 VO-D1 — VF-P3를 바꿈, 2026-12-14)', JSON.stringify(ids) === JSON.stringify(['s2', 's4', 's10', 's14', 's100']), JSON.stringify(ids));
  const line = await p.evaluate(() => {
    const side = document.querySelector('.vl-side'); const bf = getComputedStyle(document.querySelector('#varList'), '::before');
    const sideR = side.getBoundingClientRect(); const split = document.querySelector('.vl-split').getBoundingClientRect();
    const main = document.querySelector('.vl-main').getBoundingClientRect(); const f = document.getElementById('varCreateFoot').getBoundingClientRect();
    return { sideBorder: getComputedStyle(side).borderRightWidth, before: bf.content, sideRight: Math.round(sideR.right), sideTop: Math.round(sideR.top), sideBottom: Math.round(sideR.bottom), splitTop: Math.round(split.top), vh: innerHeight, pageScroll: document.documentElement.scrollHeight - innerHeight, mainT: Math.round(main.top), mainB: Math.round(main.bottom), mainL: Math.round(main.left), footT: Math.round(f.top), footL: Math.round(f.left), boxCls: document.body.classList.contains('vl-box') };
  });
  // B.98 VB-D3 · VB-D5 · VB-D6 — 창 고정 선(#varList::before) 없음 · 사이드바 border-right 하나가 위 선 아래부터 창 바닥까지 · 페이지 스크롤 0 · 표 상자 = 위 선 아래 ~ 하단 줄 위 끝 + 1
  check('B.98 VB-D3 · VB-D6 경계선 — 창 고정 선 없음 · 사이드바 border-right(x 155)가 위 선 아래(92)부터 창 바닥까지', line.sideBorder === '1px' && line.before === 'none' && line.sideRight - 1 === 155 && line.sideTop === line.splitTop + 1 && line.sideTop === 92 && line.sideBottom === line.vh - AB, JSON.stringify(line));
  check('B.98 VB-D5 표 상자 — 페이지 스크롤 0 · 위 끝 92 · 아래 끝 = 하단 줄 위 끝 + 1 · 하단 줄 왼쪽 끝 = 경계선 x + 1', line.boxCls && line.pageScroll === 0 && line.mainT === 92 && line.mainB === line.footT + 1 && line.mainL === line.sideRight && line.footL === line.sideRight - 1 + 1, JSON.stringify(line));
  await p.close();
}
{
  // 선택 탭 카드(v4 §4.1) — 카드 1 숫자 · 카드 2 직접만 · 카드 3 [선택] · [연결 풀기]
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  const nsCard = () => p.$eval('#selCards .sel-card', (c) => ({ t: c.querySelector('.t')?.textContent, links: Array.from(c.querySelectorAll('.ns-links button')).map((b) => [b.dataset.k, b.textContent]), label: c.querySelector('.ns-links')?.firstChild?.textContent, inGrow: !!c.querySelector('.grow > .ns-links') }));
  const nc = await nsCard();
  check('B.146 NS-D1 · NS-D2 선택 없음 → 제목 "Select layers to connect them to variables" · "No selection?" + 글자 링크 셋(카드 .grow 안)', nc.t === 'Select layers to connect them to variables' && nc.label === 'No selection?' && JSON.stringify(nc.links) === JSON.stringify([['nsCreate', 'Create variable'], ['nsImport', 'Import JSON'], ['nsPalette', 'Brand palette']]) && nc.inGrow, JSON.stringify(nc));
  check('B.146 NS-D3 선택 없음 → 할 일 줄(Create variables · Rename layers) 숨김 · 잠금은 그대로', !(await visible(p, '#btnGoMake')) && !(await visible(p, '#btnGoRename')) && (await locked(p, '#btnGoMake')) && (await locked(p, '#btnGoRename')));
  check('B.146 NS-D2 링크는 글자 링크 모양(link-btn) · 점은 aria-hidden', await p.$$eval('#selCards .ns-links button', (bs) => bs.every((b) => b.classList.contains('link-btn'))) && await p.$$eval('#selCards .ns-links [aria-hidden="true"]', (d) => d.length === 2));
  await recv(p, { ...sel(1, 0), selfSelect: true, ids: ['plug'] }); // 플러그인이 만든 선택만 — 기준 없음
  await p.waitForTimeout(30);
  check('B.76 플러그인이 만든 선택만(기준 없음) → 할 일 두 버튼 잠금', (await locked(p, '#btnGoMake')) && (await locked(p, '#btnGoRename')));
  await recv(p, { ...sel(1, 2), scanned: 40, ids: ['1:2'] });
  check('9 읽는 중 카드 — 제목 "연결할 곳"(S-2 · 시안 E2)', (await p.textContent('#selCards')).includes('Reading selection…') && (await p.textContent('#selCards .sel-card >> nth=0 >> .t')) === 'Spots to connect', await p.textContent('#selCards'));
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  check('9 자동 찾기 — 기준 nodeIds · preview', ap?.preview === true && ap?.nodeIds?.[0] === '1:2');
  await recv(p, { ...preview(ap.reqId), counts: { 'no-match': { color: 2 }, styled: { color: 1 }, 'instance-children': { other: 4 } }, make: [mkv('color', '#111111', { [FILL_G]: 2 })] });
  await recv(p, tsPrev(ap.reqId));
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { tx: { places: 2, layers: 1 }, L1: { places: 1, layers: 1 } }, { libraryVars: [{ id: 'L1', name: 'core/blue/500', collection: 'Core', type: 'COLOR', value: { kind: 'color', hex: '#3366FF' }, aliasTargets: [] }], deleted: { count: 3, nodeIds: ['x'] } }));
  const txt = await p.textContent('#selCards');
  // S-2(§2.9): 제목 "연결할 곳 {m}곳 · 새로 만들 값 {n}개"(n = 값 단위 — 2곳이 한 값) · 둘째 줄은 종류별 연결할 곳만 · 버튼은 [{n}개 만들고 {p}곳 연결 →] 하나([{m}곳 연결] 없음)
  check('9 카드 1 — "연결할 곳 2곳 · 새로 만들 값 1개" · "Spacing 2" · [1개 만들고 4곳 연결 →](주 버튼) · [2곳 연결] 없음', (await p.textContent('#selCards .sel-card .t')) === '2 spots to connect · 1 value to create' && txt.includes('Spacing 2') && !txt.includes('새로 만들 값 2곳') && !txt.includes('변수 없는 값') && (await p.textContent('[data-k="todo-make"]')) === 'Create 1, connect 4 →' && (await p.$eval('[data-k="todo-make"]', (b) => b.classList.contains('primary'))) && (await p.$('#selCards [data-k="todo-link"]')) === null, txt);
  check('9 카드 1 제목 툴팁 그대로', (await p.getAttribute('#selCards .sel-card .t', 'title')) === 'Skips layers inside instances and hidden layers. Includes the instances\' main components.');
  check('9 B.117 VM-D3 선택 이름 — 제목 줄(.sel-tline) 안 · 이름만("레이어 n개" 없음) · 머리 줄 · 카드 밖 머리 없음', (await p.$('.sel-card-head')) === null && !!(await p.$('#selCards > .sel-card.top > .sel-body .sel-tline > b')) && !(await p.textContent('.sel-tline > b')).includes('Layer') && (await p.$('#selHead')) === null, await p.textContent('#selCards .sel-card.top'));
  check('9 카드 2 없음(S3-D5) — "쓰는 변수" 카드 없음', !txt.includes('쓰는 변수'), txt);
  check('9 카드 3 — 삭제된 변수 3곳 · [선택] · [연결 풀기]', txt.includes('3 spots connected to deleted variables') && (await p.$('[data-k="delsel"]')) !== null && (await p.$('[data-k="unbind"]')) !== null);
  // 카드 1 완료 문구(§4.1, 사용자 결정 A) — n = 0 · s > 0이면 "✓ 연결할 곳은 모두 연결됐어요", styled는 s에 안 더함
  const skips9 = [{ nodeId: '1:2', name: 'Box', type: 'FRAME', reason: 'fraction', field: 'paddingLeft' }, { nodeId: '1:3', name: 'Label', type: 'TEXT', reason: 'styled', field: 'fills' }];
  await recv(p, { ...preview(ap.reqId), candidates: [], counts: { fraction: { gap: 2 }, styled: { color: 3 } }, reasons: { fraction: 2, styled: 3 }, skips: skips9 });
  await p.waitForTimeout(30);
  const done1 = await p.textContent('#selCards');
  check('9 카드 1 완료 — n = 0 · s > 0 · 카드 3 "삭제된 변수 3곳" → "새로 연결할 곳은 없어요" + 소수 줄 "2 decimal values skipped · Select layers"(B.65 · B.140 SD-D1 — ✓ 없음 · 스타일 사용 중 3곳은 안 셈) · [보기] 없음', done1.includes('No new spots to connect') && !done1.includes('✓') && done1.includes('2 decimal values skipped · Select layers') && !done1.includes('to fix') && (await p.$('[data-k="skips"]')) === null, done1);
  // B.140 SD-D4 [Select layers] → SELECT_NODES(소수 두 사유 레이어) · 화면 그대로
  const nSel9 = (await sent(p, 'SELECT_NODES')).length;
  await p.click('[data-k="decimal-sel"]');
  await p.waitForTimeout(30);
  check('B.140 SD-D4 [Select layers] → SELECT_NODES ["1:2"] · 첫 화면 그대로 · 툴팁 "Select 1 layer — Box"', (await sent(p, 'SELECT_NODES')).length === nSel9 + 1 && JSON.stringify((await sent(p, 'SELECT_NODES')).at(-1).ids) === '["1:2"]' && (await visible(p, '#selHome')) && (await p.getAttribute('[data-k="decimal-sel"]', 'title')) === 'Select 1 layer — Box', await p.getAttribute('[data-k="decimal-sel"]', 'title'));
  // B.140 SD-D5 연결 화면 m = n = 0 · s > 0 → 모두 연결된 모습(제목 "Connect" · ✓ allLinked · 칩 · 목록 없음 · 포커스 ←) — 건너뛴 곳 모습은 없다
  await goSub(p, 'bind');
  await p.waitForTimeout(60);
  check('B.140 SD-D5 연결 화면 m = n = 0 · s > 0 → 제목 "Connect" · "✓ All connectable spots are connected" · 칩 · 목록 · [연결] 없음 · 오른쪽 이름만 · 포커스 ←', (await p.textContent('#subTitle')) === 'Connect' && (await emptyText(p)) === '✓ All connectable spots are connected' && !(await visible(p, '#bindBadges')) && !(await visible(p, '#bindSkips')) && !(await visible(p, '#bindFoot')) && !(await p.textContent('#subRight')).includes('fix') && (await p.evaluate(() => document.activeElement?.id)) === 'btnSubBack', `${await p.textContent('#subTitle')} / ${await emptyText(p)} / ${await p.textContent('#subRight')} / ${await p.evaluate(() => document.activeElement?.id)}`);
  // 손볼 곳 0(그대로 둬도 되는 곳 사유만) → 모두 연결된 모습(SK-D1 — 전에는 건너뛴 곳 모습에 그대로 둬도 되는 곳 줄)
  await recv(p, { ...preview(ap.reqId), candidates: [], counts: { styled: { color: 3 }, 'instance-children': { other: 4 } }, reasons: { styled: 3, 'instance-children': 4 }, skips: [skips9[1]], skipLayers: { 'instance-children': 4 } });
  await p.waitForTimeout(40);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/sk1-keep-only.png` : '/dev/null' }).catch(() => {});
  check('SK-1 9 그대로 둬도 되는 곳 사유만(s = 0) → 모두 연결된 모습 — 제목 "연결" · ✓ "찾은 값은 모두 연결돼 있어요" · 칩 · 목록 없음', (await p.textContent('#subTitle')) === 'Connect' && (await emptyText(p)) === '✓ All found values are connected' && !(await visible(p, '#bindBadges')) && !(await visible(p, '#bindSkips')) && (await p.$$eval('#bindSkips .skip-row', (e) => e.length)) === 0, `${await p.textContent('#subTitle')} / ${await emptyText(p)}`);
  check('SK-1 9 s = 0 — 포커스는 ←', (await p.evaluate(() => document.activeElement?.id)) === 'btnSubBack', await p.evaluate(() => document.activeElement?.id));
  // 목록까지 비면 모두 연결된 모습 — 제목 "연결" · allBound · 칩 · 목록 · 버튼 줄 없음, 지워진 [선택 ›]의 포커스는 ←
  await recv(p, { ...preview(ap.reqId), candidates: [], counts: { fraction: { gap: 2 }, styled: { color: 3 } }, reasons: { fraction: 2, styled: 3 }, skips: skips9 });
  await p.waitForTimeout(40);
  await recv(p, { ...preview(ap.reqId), candidates: [], counts: {}, reasons: {}, skips: [] });
  await p.waitForTimeout(40);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b7-all-done.png` : '/dev/null' }).catch(() => {});
  check('9 모두 연결된 모습 — 제목 "연결" · ✓ "찾은 값은 모두 연결돼 있어요" · 칩 · 목록 · [연결] 없음 · 포커스 ←', (await p.textContent('#subTitle')) === 'Connect' && (await emptyText(p)) === '✓ All found values are connected' && !(await visible(p, '#bindBadges')) && !(await visible(p, '#bindFoot')) && (await p.evaluate(() => document.activeElement?.id)) === 'btnSubBack', `${await p.textContent('#subTitle')} / ${await emptyText(p)} / ${await p.evaluate(() => document.activeElement?.id)}`);
  await p.click('#btnSubBack');
  await p.waitForTimeout(30);
  await recv(p, { ...preview(ap.reqId), candidates: [], counts: { styled: { color: 3 } } });
  await p.waitForTimeout(30);
  check('9 카드 1 완료 — 스타일 사용 중만 · 카드 3 "삭제된 변수 3곳" → "새로 연결할 곳은 없어요"(B.65 — ✓ 없음 · 버튼 없음)', (await p.textContent('#selCards')).includes('No new spots to connect') && !(await p.textContent('#selCards')).includes('✓') && (await p.$('[data-k="skips"]')) === null, await p.textContent('#selCards'));
  await recv(p, { ...preview(ap.reqId), counts: { 'no-match': { color: 2 }, styled: { color: 1 }, 'instance-children': { other: 4 } } });
  await p.waitForTimeout(30);
  check('9 카드 2 없음 — [data-k="uses"] · 펼침 목록 없음', (await p.$('[data-k="uses"]')) === null && (await p.$('.sel-list')) === null && !(await p.textContent('#selCards')).includes('쓰는 변수'));
  // 선택 탭에서 변수 탭으로 — 모든 로컬 컬렉션 · 전체 수(필터 없음)
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(60);
  check('9 선택 탭에서 변수 탭으로 — 모든 로컬 컬렉션 · 전체 수 · 라이브러리 항목 없음 · "{n}곳" 없음', JSON.stringify(await sideItems(p)) === JSON.stringify([['Global', '4'], ['Semantic', '1']]) && (await p.$('[data-key="side:lib"]')) === null && (await p.$$('#varTree .vr-n')).length === 0, JSON.stringify(await sideItems(p)));
  check('9 필터 줄 없음', (await p.$('#usesFilterBar')) === null && (await p.$('#usesFilterX')) === null);
  // 변수 탭에서 쓰는 변수 결과(내용이 바뀐 응답)가 와도 포커스 · 스크롤 그대로(B.98 VB-D5 — 변수 탭 목록은 표 상자가 스크롤한다)
  await p.click('#varSide [data-key="side:col:g"]');
  await p.waitForTimeout(30);
  await p.setViewportSize({ width: 560, height: 240 });
  await p.focus('.vf-n[data-id="r4"]');
  await p.evaluate(() => { document.querySelector('.vl-main').scrollTop = 40; });
  await p.waitForTimeout(30);
  const y9 = await p.evaluate(() => document.querySelector('.vl-main').scrollTop);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { tx: { places: 2, layers: 1 }, g9: { places: 1, layers: 1 }, L1: { places: 1, layers: 1 } }, { libraryVars: [{ id: 'L1', name: 'core/blue/500', collection: 'Core', type: 'COLOR', value: { kind: 'color', hex: '#3366FF' }, aliasTargets: [] }], deleted: { count: 3, nodeIds: ['x'] } }));
  await p.waitForTimeout(40);
  const y9b = await p.evaluate(() => document.querySelector('.vl-main').scrollTop);
  check('9 변수 탭에서 쓰는 변수 결과가 와도 그대로 — 포커스 · 표 상자 scrollTop(B.98)', y9 > 0 && (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'r4' && y9b === y9 && (await p.evaluate(() => window.scrollY)) === 0, `${y9} / ${y9b} / ${await p.evaluate(() => document.activeElement?.dataset?.id)}`);
  await p.setViewportSize({ width: 560, height: 510 });
  await p.click('#tabbtn-select');
  await p.waitForTimeout(30);
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  check('9 [연결 풀기] → UNBIND_DELETED(기준)', ub?.nodeIds?.[0] === '1:2');
  await recv(p, { type: 'DELETED_UNBOUND', reqId: ub.reqId, unbound: 3, failed: 0, failReasons: {} });
  check('9 연결 풀기 결과 문구', (await toastText(p)).startsWith('Disconnected 3 deleted-variable spots'));
  const ap2 = (await sent(p, 'APPLY')).at(-1);
  check('9 연결 풀기 뒤 다시 읽기(찾기 · 사용 수)', ap2.reqId !== ap.reqId);
  await recv(p, preview(ap2.reqId));
  await recv(p, tsPrev(ap2.reqId));
  await p.click('[data-k="todo-link"]');
  check('9 [2곳 연결] → 연결 하위 화면(← 머리)', (await visible(p, '#subHead')) && !(await visible(p, '#selHome')));
  await p.keyboard.press('Escape');
  check('9 Esc → 첫 화면 · 포커스는 연 버튼', (await visible(p, '#selHome')) && (await p.evaluate(() => document.activeElement?.dataset?.k)) === 'todo-link');
  await p.close();
}
{
  // 9b 큰 선택(300개 초과)을 [읽기]로 끝까지 읽은 기준 — 연결 풀기 뒤 카드 3이 바로 사라지고(결과로 고침) 작업 직후 다시 읽기는 300개 규칙 없이(R9-D1 · 2026-11-30 결정 A)
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 2), scanned: 505, ids: ['9:1'] });
  await p.waitForTimeout(450);
  check('9b 큰 선택 — 자동으로 읽지 않음 · [읽기]', (await p.textContent('#selCards')).includes('Selection is large') && (await p.$('[data-k="read"]')) !== null);
  const nScan = (await sent(p, 'SCAN_USAGE')).length;
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  const su = (await sent(p, 'SCAN_USAGE')).at(-1);
  const apb = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(apb.reqId), counts: { 'no-match': { color: 2 } } });
  await recv(p, tsPrev(apb.reqId));
  await recv(p, usageResult(su.reqId, { tx: { places: 2, layers: 1 } }, { deleted: { count: 840, nodeIds: ['x'] } }));
  await p.waitForTimeout(30);
  check('9b [읽기] 뒤 카드 3 "삭제된 변수 840곳"', (await p.textContent('#selCards')).includes('840 spots connected to deleted variables'));
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await recv(p, { type: 'DELETED_UNBOUND', reqId: ub.reqId, unbound: 840, failed: 0, failReasons: {} });
  await p.waitForTimeout(30);
  check('9b 연결 풀기 결과 → 카드 3 바로 사라짐', !(await p.textContent('#selCards')).includes('connected to deleted variables'), await p.textContent('#selCards'));
  check('9b 끝까지 읽은 큰 기준 — 작업 직후 다시 읽기(쓰는 변수 · 찾기)를 300개 규칙 없이', (await sent(p, 'SCAN_USAGE')).length > nScan + 1 && (await sent(p, 'APPLY')).at(-1).reqId !== apb.reqId);
  // 못 푼 자리가 남으면 카드 3은 그 수로
  const su2 = (await sent(p, 'SCAN_USAGE')).at(-1);
  await recv(p, usageResult(su2.reqId, { tx: { places: 2, layers: 1 } }, { deleted: { count: 5, nodeIds: ['x'] } }));
  await p.waitForTimeout(30);
  await p.click('[data-k="unbind"]');
  const ub2 = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await recv(p, { type: 'DELETED_UNBOUND', reqId: ub2.reqId, unbound: 3, failed: 2, failReasons: { font: 2 } });
  await p.waitForTimeout(30);
  check('9b 못 푼 자리 2 → 카드 3 "삭제된 변수 2곳"', (await p.textContent('#selCards')).includes('2 spots connected to deleted variables'), await p.textContent('#selCards'));
  // 끝까지 읽지 않은 다른 큰 기준은 그대로 300개 규칙
  await recv(p, { ...sel(1, 2), scanned: 600, ids: ['9:2'] });
  await p.waitForTimeout(450);
  check('9b 다른 큰 기준은 다시 300개 규칙 — [읽기]', (await p.$('[data-k="read"]')) !== null);
  // 예전에 읽은 레이어로 돌아와도 다시 [읽기](기준이 바뀌면 읽은 기준을 지움)
  await recv(p, { ...sel(1, 2), scanned: 505, ids: ['9:1'] });
  await p.waitForTimeout(450);
  check('9b 예전에 읽은 기준으로 돌아옴 → 다시 [읽기]', (await p.$('[data-k="read"]')) !== null);
  // 취소한 [읽기]는 읽은 기준이 아니다(R11-D2) — 쓰는 변수 결과가 와도 찾기를 취소하면 작업 직후 다시 읽지 않음
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  const su3 = (await sent(p, 'SCAN_USAGE')).at(-1);
  const ap3 = (await sent(p, 'APPLY')).at(-1);
  await recv(p, usageResult(su3.reqId, { tx: { places: 2, layers: 1 } }, { deleted: { count: 4, nodeIds: ['x'] } }));
  await recv(p, { ...preview(ap3.reqId), cancelled: true });
  await p.waitForTimeout(30);
  const nScan3 = (await sent(p, 'SCAN_USAGE')).length;
  await p.click('[data-k="unbind"]');
  const ub3 = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await recv(p, { type: 'DELETED_UNBOUND', reqId: ub3.reqId, unbound: 4, failed: 0, failReasons: {} });
  await p.waitForTimeout(30);
  check('9b 취소한 [읽기] 기준 — 카드 3은 결과로 사라지고 작업 직후 쓰는 변수는 다시 읽지 않음(300개 규칙)', !(await p.textContent('#selCards')).includes('connected to deleted variables') && (await sent(p, 'SCAN_USAGE')).length === nScan3);
  await p.close();
}
/* ---------- B.64 — 선택 탭 밖 · 최소화 중 · 미룬 동안 끝난 쓰기 작업 뒤 카드 1 다시 찾기(ia-v4 §4.1 카드 1 "카드 1 · 카드 3이 다른 시점의 결과를 섞지 않게") ---------- */
/** 선택 탭 · 작은 선택 · 카드 1 찾기 결과 · 카드 3 "삭제된 변수 3곳"까지. fail이면 첫 찾기를 실패로 끝낸다(카드 1 찾기 실패 + [다시 읽기]). */
async function b64Setup(p, { fail = false } = {}) {
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 2), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  if (fail) await recv(p, { type: 'ERROR', op: 'APPLY', reqId: ap.reqId, message: 'boom' });
  else { await recv(p, { ...preview(ap.reqId), counts: { 'deleted-var': { color: 3 } } }); await recv(p, tsPrev(ap.reqId)); }
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { tx: { places: 2, layers: 1 } }, { deleted: { count: 3, nodeIds: ['x'] } }));
  await p.waitForTimeout(40);
  return ap.reqId;
}
const card1 = (p) => p.$eval('#selCards .sel-card', (e) => e.textContent);
const unbound = (reqId, failed = 0) => ({ type: 'DELETED_UNBOUND', reqId, unbound: 3 - failed, failed, failReasons: failed ? { font: failed } : {} });
// B.75 S5-D4 — 큰 선택 카드 둘째 줄 "레이어 {n}개" · "레이어 1,500개 이상"
async function bigCard(scanned, capped) {
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(3, 0), scanned, capped, ids: ['a', 'b', 'c'], firstName: 'Landing page' });
  await p.waitForTimeout(450);
  return p;
}
for (const [scanned, capped, want] of [[842, false, '842 layers'], [1234, false, '1,234 layers'], [1500, true, '1,500+ layers'], [1500, false, '1,500 layers']]) {
  const p = await bigCard(scanned, capped);
  const subs = await p.$$eval('#selCards .sel-card .s', (e) => e.map((x) => x.textContent));
  check(`B.75 D4 상태 3 카드 둘째 줄 — scanned ${scanned}${capped ? ' · capped' : ''} → "${want}"`, (await p.textContent('#selCards')).includes('Selection is large, so it isn\'t read automatically') && subs.includes(want), JSON.stringify(subs));
  await p.close();
}
{
  const p = await bigCard(1500, true);
  await goSub(p, 'bind');
  await p.waitForTimeout(60);
  const et = await emptyText(p);
  check('B.75 D4 연결 화면의 같은 글(list.big)은 그대로 — 레이어 수 없음', et === 'Selection is large, so it isn\'t read automatically', String(et));
  await p.close();
}
{
  // ⓐ 다른 탭에서 결과 → 돌아오면 다시 찾기 · 그동안 읽는 중 · ⓓ 작업 없이 오가면 다시 찾지 않음
  const p = await open(560, 'select');
  const ap0 = await b64Setup(p);
  check('B.64 준비 — 카드 1 숫자 · 카드 3 "삭제된 변수 3곳"', !(await card1(p)).includes('Reading selection') && (await p.textContent('#selCards')).includes('3 spots connected to deleted variables'), await p.textContent('#selCards'));
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  const nAp = (await sent(p, 'APPLY')).length;
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(40);
  check('B.64 ⓐ 변수 탭에서 결과 — 찾기를 보내지 않음', (await sent(p, 'APPLY')).length === nAp);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  const ap1 = (await sent(p, 'APPLY')).at(-1);
  const c1 = await card1(p);
  const all1 = await p.textContent('#selCards');
  check('B.64 ⓐ 돌아옴 → 새 찾기 1개 · 카드 1 "선택을 읽는 중…" · 카드 3 없음(2곳과 0이 함께 보이지 않음)', (await sent(p, 'APPLY')).length === nAp + 1 && ap1.reqId !== ap0 && ap1.preview === true && c1.includes('Reading selection') && !all1.includes('connected to deleted variables'), `${c1} / ${all1}`);
  await recv(p, { ...preview(ap1.reqId), candidates: [], counts: {} });
  await recv(p, tsPrev(ap1.reqId));
  await p.waitForTimeout(40);
  check('B.64 ⓐ 찾기 응답 → 카드 1 새 결과(읽는 중 아님)', !(await card1(p)).includes('Reading selection'), await card1(p));
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.64 ⓓ 다시 찾은 뒤 작업 없이 탭을 오가면 찾기를 보내지 않음(기억이 지워짐)', (await sent(p, 'APPLY')).length === nAp + 1);
  await p.close();
}
{
  // ⓑ 최소화 중 결과 → 펼칠 때 다시 찾기 · 읽는 중
  const p = await open(560, 'select');
  const ap0 = await b64Setup(p);
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#btnMinimize');
  await p.waitForTimeout(30);
  const nAp = (await sent(p, 'APPLY')).length;
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(40);
  check('B.64 ⓑ 최소화 중 결과 — 찾기를 보내지 않음', (await sent(p, 'APPLY')).length === nAp);
  await p.click('#btnExpand');
  await p.waitForTimeout(40);
  const ap1 = (await sent(p, 'APPLY')).at(-1);
  check('B.64 ⓑ 펼침 → 새 찾기 · 카드 1 "선택을 읽는 중…" · 카드 3 없음', (await sent(p, 'APPLY')).length === nAp + 1 && ap1.reqId !== ap0 && (await card1(p)).includes('Reading selection') && !(await p.textContent('#selCards')).includes('connected to deleted variables'), await p.textContent('#selCards'));
  await p.close();
}
{
  // ⓒ′ 선택 탭 안: 사용자 찾기(쓰기 아닌 작업) 진행 중 [연결 풀기] 결과 → 기억 + 미룸 → 읽는 중 → 찾기가 끝나면 자동 찾기 1개
  const p = await open(560, 'select');
  await b64Setup(p, { fail: true });
  check('B.64 준비 — 카드 1 찾기 실패 · [다시 읽기] · 카드 3', (await card1(p)).includes('Couldn\'t read the selection') && (await p.$('[data-k="read"]')) !== null && (await p.textContent('#selCards')).includes('3 spots connected to deleted variables'), await p.textContent('#selCards'));
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  const u1 = (await sent(p, 'APPLY')).at(-1);
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  const nAp = (await sent(p, 'APPLY')).length;
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(40);
  check('B.64 ⓒ′ 사용자 찾기 중 결과 — 자동 찾기는 미룸(보내지 않음) · 카드 1 읽는 중 · 카드 3 없음', (await sent(p, 'APPLY')).length === nAp && (await card1(p)).includes('Reading selection') && !(await p.textContent('#selCards')).includes('connected to deleted variables'), await p.textContent('#selCards'));
  await recv(p, { ...preview(u1.reqId), counts: { 'deleted-var': { color: 3 } } });
  await recv(p, tsPrev(u1.reqId));
  await p.waitForTimeout(40);
  const ap2 = (await sent(p, 'APPLY')).at(-1);
  check('B.64 ⓒ′ 미루게 한 찾기가 끝남 → 자동 찾기 1개(작업 전 결과를 그리지 않고 읽는 중)', (await sent(p, 'APPLY')).length === nAp + 1 && ap2.reqId !== u1.reqId && ap2.preview === true && (await card1(p)).includes('Reading selection'), await card1(p));
  await recv(p, { ...preview(ap2.reqId), candidates: [], counts: {} });
  await recv(p, tsPrev(ap2.reqId));
  await p.waitForTimeout(40);
  check('B.64 ⓒ′ 응답 → 새 결과 · 더 보내지 않음', !(await card1(p)).includes('Reading selection') && (await sent(p, 'APPLY')).length === nAp + 1);
  await p.close();
}
{
  // ⓒ 다른 탭에서 결과 → 돌아왔을 때 사용자 찾기가 아직 진행 중(미룸) → 끝나면 자동 찾기 1개
  const p = await open(560, 'select');
  await b64Setup(p, { fail: true });
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  const u1 = (await sent(p, 'APPLY')).at(-1);
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(30);
  const nAp = (await sent(p, 'APPLY')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.64 ⓒ 돌아왔을 때 다른 작업 진행 중 → 미룸(보내지 않음) · 카드 1 읽는 중', (await sent(p, 'APPLY')).length === nAp && (await card1(p)).includes('Reading selection'), await card1(p));
  await recv(p, { ...preview(u1.reqId), counts: { 'deleted-var': { color: 3 } } });
  await recv(p, tsPrev(u1.reqId));
  await p.waitForTimeout(40);
  check('B.64 ⓒ 그 작업이 끝남 → 자동 찾기 1개', (await sent(p, 'APPLY')).length === nAp + 1 && (await sent(p, 'APPLY')).at(-1).reqId !== u1.reqId);
  await p.close();
}
{
  // ⓒ″ 기억이 있는 미룸이어도 뒤에 누른 [취소] · 난 실패가 이긴다 — 자동 찾기 없음 · 4′ · 찾기 실패 그대로
  for (const how of ['cancel', 'error']) {
    const p = await open(560, 'select');
    await b64Setup(p, { fail: true });
    await p.click('[data-k="read"]');
    await p.waitForTimeout(30);
    const u1 = (await sent(p, 'APPLY')).at(-1);
    await p.click('[data-k="unbind"]');
    const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
    await recv(p, unbound(ub.reqId));
    await p.waitForTimeout(40);
    const nAp = (await sent(p, 'APPLY')).length;
    if (how === 'cancel') await recv(p, { ...preview(u1.reqId), cancelled: true });
    else await recv(p, { type: 'ERROR', op: 'APPLY', reqId: u1.reqId, message: 'boom' });
    await p.waitForTimeout(60);
    const want = how === 'cancel' ? 'Reading canceled' : 'Couldn\'t read the selection';
    check(`B.64 ⓒ″ 기억 + 미룸에서 ${how === 'cancel' ? '[취소]' : '찾기 실패'} → 자동 찾기 없음 · "${want}" 그대로`, (await sent(p, 'APPLY')).length === nAp && (await card1(p)).includes(want), await card1(p));
    // 남은 기억은 다음 끝나는 때(선택 탭에 돌아옴)에 다시 찾는다
    await p.click('#tabbtn-variables');
    await p.waitForTimeout(30);
    await p.click('#tabbtn-select');
    await p.waitForTimeout(40);
    check(`B.64 ⓒ″ (${how}) 다음 끝나는 때(돌아옴) → 다시 찾기`, (await sent(p, 'APPLY')).length === nAp + 1 && (await card1(p)).includes('Reading selection'), await card1(p));
    await p.close();
  }
}
{
  // ⓒ″ 기억 없는 미룸도 취소 · 실패면 보내지 않음(B.16 ① 작업 끝 미룸 풀기 규칙) — [다시 읽기] 중 탭을 오간 뒤 [취소] · ERROR → 자동 찾기 없음
  for (const how of ['cancel', 'error']) {
    const p = await open(560, 'select');
    await b64Setup(p, { fail: true });
    await p.click('[data-k="read"]');
    await p.waitForTimeout(30);
    const u1 = (await sent(p, 'APPLY')).at(-1);
    await p.click('#tabbtn-variables');
    await p.waitForTimeout(30);
    await p.click('#tabbtn-select');
    await p.waitForTimeout(40);
    const nAp = (await sent(p, 'APPLY')).length;
    if (how === 'cancel') await recv(p, { ...preview(u1.reqId), cancelled: true });
    else await recv(p, { type: 'ERROR', op: 'APPLY', reqId: u1.reqId, message: 'boom' });
    await p.waitForTimeout(60);
    const want = how === 'cancel' ? 'Reading canceled' : 'Couldn\'t read the selection';
    check(`B.64 ⓒ″ 기억 없는 미룸 → ${how === 'cancel' ? '[취소]' : '찾기 실패'} 뒤 자동 찾기 없음 · "${want}" 그대로`, (await sent(p, 'APPLY')).length === nAp && (await card1(p)).includes(want), await card1(p));
    await p.close();
  }
}
{
  // ⓖ 연결 화면(결과 있음) → 변수 탭 클릭 연결 → 연결 화면으로 돌아옴(복귀 찾기) → 응답 전 ← → 새 찾기 · 카드 1 읽는 중
  const p = await open(560, 'select');
  await b64Setup(p);
  await goSub(p, 'bind');
  await p.waitForTimeout(60);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(40);
  await p.click('#varSide [data-key="side:col:g"]');
  await p.waitForTimeout(30);
  await p.click('.vf-n[data-id="sp8"]');
  const av = (await sent(p, 'APPLY_VARIABLE')).at(-1);
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: av.reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'spacing/8' });
  await p.waitForTimeout(40);
  const n0 = (await sent(p, 'APPLY')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  const back = (await sent(p, 'APPLY')).at(-1);
  check('B.64 ⓖ 연결 화면으로 돌아옴 → 복귀 찾기 1개(조용히)', (await visible(p, '#subHead')) && (await sent(p, 'APPLY')).length === n0 + 1 && back.preview === true);
  await p.click('#btnSubBack');
  await p.waitForTimeout(40);
  const home = (await sent(p, 'APPLY')).at(-1);
  check('B.64 ⓖ 응답 전 ← → 첫 화면에서 새 찾기(복귀 찾기는 기억을 지우지 않음) · 카드 1 읽는 중', (await sent(p, 'APPLY')).length === n0 + 2 && home.reqId !== back.reqId && (await card1(p)).includes('Reading selection'), await card1(p));
  await p.close();
}
/** 상태 6(로컬 변수 0개) — 만들기 카드 · Text Style 2곳 · 카드 3 "삭제된 변수 3곳"까지. */
async function b64Setup6(p, tokens = MC_TOKENS) {
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}, { deleted: { count: 3, nodeIds: ['x'] } }));
  await p.waitForTimeout(40);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2 } } });
  await recv(p, tsPrev((await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1).reqId, B2_TS, { hasStyle: 1 }));
  await cardAnswer(p, tokens);
  await p.waitForTimeout(40);
}
const tsLine = async (p) => (await p.textContent('#selCards')).includes('2 text style spots');
const todoLink = async (p) => (await p.$('[data-k="todo-link"]')) !== null;
{
  // ⓔ → B.16 ②에서 뒤집힘 — 다른 탭에서 작업 뒤 돌아옴: 만들기 카드도 EXTRACT 1개 · 응답 전 읽는 중 · 작업 없이 오가면 다시 없음
  //   (Text Style 줄은 다시 찾는 동안 빠졌다 다시 나옴 — R5-2)
  const p = await open(560, 'select');
  await b64Setup6(p);
  check('B.64 ⓔ 준비 — 상태 6 만들기 카드 · Text Style 2곳 · 카드 3', (await p.textContent('#selCards')).includes('No variables in this file yet') && (await tsLine(p)) && (await p.textContent('#selCards')).includes('3 spots connected to deleted variables'), await p.textContent('#selCards'));
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(30);
  const nEx = (await sent(p, 'EXTRACT')).length;
  const nAp = (await sent(p, 'APPLY')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.16 ② 돌아옴(enter) — 카드 1 찾기 다시(APPLY 1) · 만들기 카드 EXTRACT 1개 · 만들기 카드 읽는 중', (await sent(p, 'APPLY')).length === nAp + 1 && (await sent(p, 'EXTRACT')).length === nEx + 1 && (await p.textContent('#selCards')).includes('Reading selection'), await p.textContent('#selCards'));
  check('B.64 ⓔ 다시 찾는 동안 상태 6 Text Style 줄 빠짐(R5-2)', !(await tsLine(p)), await p.textContent('#selCards'));
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2 } } });
  await recv(p, tsPrev((await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1).reqId, B2_TS, { hasStyle: 1 }));
  await cardAnswer(p);
  check('B.64 ⓔ 응답 뒤 Text Style 줄 다시 나옴 · 만들기 카드 읽는 중 아님', (await tsLine(p)) && !(await p.textContent('#selCards')).includes('Reading selection'), await p.textContent('#selCards'));
  const nEx2 = (await sent(p, 'EXTRACT')).length;
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.16 ② 다시 추출한 뒤 작업 없이 탭을 오가면 EXTRACT 없음(기억이 지워짐)', (await sent(p, 'EXTRACT')).length === nEx2);
  await p.close();
}
{
  // ⓔ 최소화 중 작업 뒤 펼칠 때(다른 작업 없음) — 만들기 카드 EXTRACT 1개(지금 코드와 같음)
  const p = await open(560, 'select');
  await b64Setup6(p);
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#btnMinimize');
  await p.waitForTimeout(30);
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(30);
  const nEx = (await sent(p, 'EXTRACT')).length;
  await p.click('#btnExpand');
  await p.waitForTimeout(40);
  check('B.64 ⓔ 펼칠 때 — 만들기 카드 EXTRACT 1개', (await sent(p, 'EXTRACT')).length === nEx + 1);
  await p.close();
}
{
  // ⓕ 끝까지 읽지 않은 큰 기준 — 돌아와도 보내지 않고 상태 3(읽는 중으로 굳지 않음)
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 2), scanned: 505, ids: ['9:1'] });
  await p.waitForTimeout(450);
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  const su = (await sent(p, 'SCAN_USAGE')).at(-1);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, usageResult(su.reqId, { tx: { places: 2, layers: 1 } }, { deleted: { count: 4, nodeIds: ['x'] } }));
  await recv(p, { ...preview(ap.reqId), cancelled: true });
  await p.waitForTimeout(40);
  check('B.64 ⓕ 준비 — 읽지 않은 큰 기준 · 4′ · 카드 3', (await card1(p)).includes('Reading canceled') && (await p.textContent('#selCards')).includes('4 spots connected to deleted variables'), await p.textContent('#selCards'));
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await recv(p, { type: 'DELETED_UNBOUND', reqId: ub.reqId, unbound: 4, failed: 0, failReasons: {} });
  await p.waitForTimeout(30);
  const nAp = (await sent(p, 'APPLY')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.64 ⓕ 읽지 않은 큰 기준 — 돌아와도 찾기 없음 · 상태 3 "선택이 커서" · 읽는 중 아님', (await sent(p, 'APPLY')).length === nAp && (await card1(p)).includes('Selection is large') && !(await card1(p)).includes('Reading selection'), await card1(p));
  await p.close();
}
{
  // ⓕ 끝까지 읽은 큰 기준 — 돌아오면 300개 규칙 없이 다시 찾음
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 2), scanned: 505, ids: ['9:1'] });
  await p.waitForTimeout(450);
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  const su = (await sent(p, 'SCAN_USAGE')).at(-1);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap.reqId), counts: { 'deleted-var': { color: 3 } } });
  await recv(p, tsPrev(ap.reqId));
  await recv(p, usageResult(su.reqId, { tx: { places: 2, layers: 1 } }, { deleted: { count: 3, nodeIds: ['x'] } }));
  await p.waitForTimeout(40);
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(30);
  const nAp = (await sent(p, 'APPLY')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.64 ⓕ 끝까지 읽은 큰 기준 — 돌아오면 규칙 없이 새 찾기 · 카드 1 읽는 중', (await sent(p, 'APPLY')).length === nAp + 1 && (await card1(p)).includes('Reading selection'), await card1(p));
  await p.close();
}
{
  // ⓖ′ 상태 6에서 기억 + 미룸(다른 작업 = 내보내기) 동안 할 일 줄 첫 칸 [{t}곳 연결]을 정하지 않음 → 응답 뒤 정함
  // (고른 토큰 0개 — 할 일 줄 첫 칸이 [{t}곳 연결]인 모습, 20 (c)와 같은 준비)
  const p = await open(560, 'select');
  await b64Setup6(p, [{ name: 'font-size/16', category: 'fontSize', value: 16, sources: ['fontSize'], count: 2 }]);
  check('B.64 ⓖ′ 준비 — 할 일 줄 [2곳 연결]', await todoLink(p), await p.textContent('#selCards'));
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(60);
  await p.evaluate(() => document.getElementById('btnHeadExport').click()); // B.119 — 빈 상태에서는 머리 줄이 숨어 처리기를 직접 부른다(검사용 — EX-D4)
  await p.waitForTimeout(40);
  await p.click('#btnExport');
  const nExp = (await sent(p, 'EXPORT')).length;
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(30);
  const nAp = (await sent(p, 'APPLY')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.64 ⓖ′ 내보내기 진행 중 돌아옴 — 찾기 미룸 · 할 일 줄 [2곳 연결] 정하지 않음 · Text Style 줄 빠짐', nExp >= 1 && (await sent(p, 'APPLY')).length === nAp && !(await todoLink(p)) && !(await tsLine(p)), await p.textContent('#selCards'));
  await recv(p, { type: 'EXPORT_RESULT', format: 'css', content: ':root{}', clashes: [], globalDupes: [] });
  await p.waitForTimeout(40);
  check('B.64 ⓖ′ 내보내기 끝 → 찾기 1개', (await sent(p, 'APPLY')).length === nAp + 1);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2 } } });
  await recv(p, tsPrev((await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1).reqId, B2_TS, { hasStyle: 1 }));
  await cardAnswer(p, [{ name: 'font-size/16', category: 'fontSize', value: 16, sources: ['fontSize'], count: 2 }]); // B.16 ② — 내보내기 끝에 만들기 카드도 다시 추출
  check('B.64 ⓖ′ 응답 뒤 할 일 줄 [2곳 연결] · Text Style 줄 다시', (await todoLink(p)) && (await tsLine(p)), await p.textContent('#selCards'));
  await p.close();
}
/* ---------- B.16 ① — 작업 끝 미룸 풀기 규칙(ia-v4 §4.1 B.64 "미룸" · B.16 ①) ---------- */
/** 변수 탭에서 내보내기를 시작하고(쓰기가 아닌 작업 — opBusy) 선택 탭으로 돌아온다. */
async function b16StartExport(p) {
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(60);
  await p.evaluate(() => document.getElementById('btnHeadExport').click()); // B.119 — 빈 상태에서는 머리 줄이 숨어 처리기를 직접 부른다(검사용 — EX-D4)
  await p.waitForTimeout(40);
  await p.click('#btnExport');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
}
const b16EndExport = async (p) => { await recv(p, { type: 'EXPORT_RESULT', format: 'css', content: ':root{}', clashes: [], globalDupes: [] }); await p.waitForTimeout(60); };
{
  // ⓔ′(B.124) 최소화 중 결과 → 펼칠 때 다른 작업(내보내기)이 아직 진행 중(기억 + 미룸) → 펼치자마자 카드 1 읽는 중(최소화 전 숫자가 남지 않음) → 그 작업이 끝나면 자동 찾기 1개
  const p = await open(560, 'select');
  await b64Setup(p);
  const before = await card1(p);
  check('B.64 ⓔ′ 준비 — 카드 1 숫자(읽는 중 아님)', !before.includes('Reading selection'), before);
  await b16StartExport(p);
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#btnMinimize');
  await p.waitForTimeout(30);
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(30);
  const nAp = (await sent(p, 'APPLY')).length;
  await p.click('#btnExpand');
  await p.waitForTimeout(40);
  const c1 = await card1(p);
  check('B.64 ⓔ′ 펼칠 때 내보내기 진행 중 → 찾기 미룸(보내지 않음) · 카드 1 "선택을 읽는 중…" · 최소화 전 카드 1 글이 남지 않음', (await sent(p, 'APPLY')).length === nAp && c1.includes('Reading selection') && c1 !== before, `${before} → ${c1}`);
  await b16EndExport(p);
  const ap2 = (await sent(p, 'APPLY')).at(-1);
  check('B.64 ⓔ′ 내보내기 끝 → 자동 찾기 1개 · 그동안 읽는 중', (await sent(p, 'APPLY')).length === nAp + 1 && ap2.preview === true && (await card1(p)).includes('Reading selection'), await card1(p));
  await recv(p, { ...preview(ap2.reqId), candidates: [], counts: {} });
  await recv(p, tsPrev(ap2.reqId));
  await p.waitForTimeout(40);
  check('B.64 ⓔ′ 응답 → 새 결과 · 더 보내지 않음', !(await card1(p)).includes('Reading selection') && (await sent(p, 'APPLY')).length === nAp + 1, await card1(p));
  await p.close();
}
{
  // ① 기준이 바뀐 뒤 미룬 찾기 — 쓰기가 아닌 작업(내보내기) 끝에 나감(읽는 중에 머물지 않음)
  const p = await open(560, 'select');
  await b64Setup(p);
  await b16StartExport(p);
  const nAp = (await sent(p, 'APPLY')).length;
  await recv(p, { ...sel(1, 2), scanned: 40, ids: ['1:3'] });
  await p.waitForTimeout(450);
  check('B.16 ① 내보내기 중 기준 바뀜 → 찾기 미룸 · 카드 1 읽는 중', (await sent(p, 'APPLY')).length === nAp && (await card1(p)).includes('Reading selection'), await card1(p));
  await b16EndExport(p);
  check('B.16 ① 내보내기 끝 → 찾기 1개', (await sent(p, 'APPLY')).length === nAp + 1);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap.reqId), candidates: [], counts: {} });
  await recv(p, tsPrev(ap.reqId));
  await p.waitForTimeout(40);
  check('B.16 ① 응답 → 카드 1 새 결과(읽는 중 아님)', !(await card1(p)).includes('Reading selection'), await card1(p));
  await p.close();
}
{
  // ① 작업 중 선택 A → B → A(250ms 넘게 기다림) — 선택 변경이 찾기 결과를 지우므로 작업 끝에 찾기 1개
  const p = await open(560, 'select');
  await b64Setup(p);
  await b16StartExport(p);
  const nAp = (await sent(p, 'APPLY')).length;
  await recv(p, { ...sel(1, 2), scanned: 40, ids: ['1:3'] });
  await p.waitForTimeout(450);
  await recv(p, { ...sel(1, 2), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  check('B.16 ① 내보내기 중 A → B → A → 카드 1 읽는 중 · 찾기 미룸', (await sent(p, 'APPLY')).length === nAp && (await card1(p)).includes('Reading selection'), await card1(p));
  await b16EndExport(p);
  check('B.16 ① A → B → A 뒤 내보내기 끝 → 찾기 1개', (await sent(p, 'APPLY')).length === nAp + 1);
  await p.close();
}
{
  // ① 최소화 중 끝난 작업은 풀지 않음 → 펼칠 때 나감
  const p = await open(560, 'select');
  await b64Setup(p);
  await b16StartExport(p);
  await recv(p, { ...sel(1, 2), scanned: 40, ids: ['1:3'] });
  await p.waitForTimeout(450);
  await p.click('#btnMinimize');
  await p.waitForTimeout(30);
  const nAp = (await sent(p, 'APPLY')).length;
  await b16EndExport(p);
  check('B.16 ① 최소화 중 내보내기 끝 → 찾기 없음', (await sent(p, 'APPLY')).length === nAp);
  await p.click('#btnExpand');
  await p.waitForTimeout(40);
  check('B.16 ① 펼침 → 찾기 1개', (await sent(p, 'APPLY')).length === nAp + 1);
  await p.close();
}
{
  // ① 선택 탭 밖에서 끝난 작업은 풀지 않음 → 선택 탭에 들어올 때 나감
  const p = await open(560, 'select');
  await b64Setup(p);
  await b16StartExport(p);
  await recv(p, { ...sel(1, 2), scanned: 40, ids: ['1:3'] });
  await p.waitForTimeout(450);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  const nAp = (await sent(p, 'APPLY')).length;
  await b16EndExport(p);
  check('B.16 ① 변수 탭에서 내보내기 끝 → 찾기 없음', (await sent(p, 'APPLY')).length === nAp);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.16 ① 선택 탭에 들어옴 → 찾기 1개', (await sent(p, 'APPLY')).length === nAp + 1);
  await p.close();
}
{
  // ① R3-1 — 300개 이하 기준의 찾기 실패에서 [다시 읽기] → 응답 전 탭 오감(기억 없는 미룸) → 성공 → 자동 찾기 없음 · 다음 들어옴에도 없음
  const p = await open(560, 'select');
  await b64Setup(p, { fail: true });
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  const u1 = (await sent(p, 'APPLY')).at(-1);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  const nAp = (await sent(p, 'APPLY')).length;
  await recv(p, { ...preview(u1.reqId), counts: { 'deleted-var': { color: 3 } } });
  await recv(p, tsPrev(u1.reqId));
  await p.waitForTimeout(60);
  check('B.16 ① [다시 읽기] 중 탭 오감 → 성공 → 자동 찾기 없음 · 새 결과', (await sent(p, 'APPLY')).length === nAp && !(await card1(p)).includes('Reading selection'), await card1(p));
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.16 ① 그 뒤 탭을 오가도 찾기 없음 · 읽는 중 안 됨(미룸이 지워짐 — R3-1)', (await sent(p, 'APPLY')).length === nAp && !(await card1(p)).includes('Reading selection'), await card1(p));
  await p.close();
}
{
  // ② 만들기 카드 — 기준이 바뀐 뒤 미룬 추출이 작업 끝에 EXTRACT 1개
  const p = await open(560, 'select');
  await b64Setup6(p);
  await b16StartExport(p);
  const nEx = (await sent(p, 'EXTRACT')).length;
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:3'] });
  await p.waitForTimeout(450);
  check('B.16 ① 만들기 카드 — 내보내기 중 기준 바뀜 → 추출 미룸', (await sent(p, 'EXTRACT')).length === nEx);
  await b16EndExport(p);
  check('B.16 ① 만들기 카드 — 내보내기 끝 → EXTRACT 1개', (await sent(p, 'EXTRACT')).length === nEx + 1);
  await p.close();
}
{
  // ② 만들기 카드 — 추출 실패 모습의 미룬 재시도(F-D4)가 작업 끝에 EXTRACT 1개
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  const ex0 = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'ERROR', message: 'boom', op: 'EXTRACT', reqId: ex0.reqId });
  await p.waitForTimeout(40);
  await b16StartExport(p);
  const nEx = (await sent(p, 'EXTRACT')).length;
  check('B.16 ① 만들기 카드 — 추출 실패 기준에 내보내기 중 들어옴 → 재시도 미룸', nEx === (await sent(p, 'EXTRACT')).filter((m) => m.reqId <= ex0.reqId).length);
  await b16EndExport(p);
  check('B.16 ① 만들기 카드 — 내보내기 끝 → 실패 재시도 EXTRACT 1개', (await sent(p, 'EXTRACT')).length === nEx + 1);
  await p.close();
}
{
  // ② 만들기 카드 — 같은 기준 미룸(내보내기 중 펼침)은 작업 끝에 EXTRACT 없음 → 다음 들어옴에 1개(미룸이 버려지지 않음)
  const p = await open(560, 'select');
  await b64Setup6(p);
  await b16StartExport(p);
  await p.click('#btnMinimize');
  await p.waitForTimeout(30);
  await p.click('#btnExpand');
  await p.waitForTimeout(40);
  const nEx = (await sent(p, 'EXTRACT')).length;
  await b16EndExport(p);
  check('B.16 ① 만들기 카드 — 같은 기준 미룸 → 내보내기 끝에 EXTRACT 없음', (await sent(p, 'EXTRACT')).length === nEx);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.16 ① 만들기 카드 — 다음 들어옴 → EXTRACT 1개', (await sent(p, 'EXTRACT')).length === nEx + 1);
  await p.close();
}
/* ---------- B.16 ② — 만들기 카드 작업 뒤 다시 추출(ia-v4 §4.1 "작업 뒤 다시 추출") ---------- */
/** 카드 3 [연결 풀기] → 변수 탭에서 내보내기 시작 → 연결 풀기 결과(내보내기 진행 중이라 다시 읽기 미룸) → 선택 탭 돌아옴. */
async function b16WorkDuringExport(p) {
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(60);
  await p.evaluate(() => document.getElementById('btnHeadExport').click()); // B.119 — 빈 상태에서는 머리 줄이 숨어 처리기를 직접 부른다(검사용 — EX-D4)
  await p.waitForTimeout(40);
  await p.click('#btnExport');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(30);
}
/** #selCards가 ms 동안 바뀐 횟수 — 미룸 동안 첫 화면 그리기가 되풀이되지 않는지 본다(R2-1). */
const b16Mutations = (p, ms) => p.evaluate((ms) => new Promise((res) => { let n = 0; const o = new MutationObserver((m) => { n += m.length; }); o.observe(document.getElementById('selCards'), { childList: true, subtree: true, characterData: true }); setTimeout(() => { o.disconnect(); res(n); }, ms); }), ms);
{
  // ① 상태 6 — 내보내기 중 작업 뒤 돌아옴 → 추출 미룸 · 만들기 카드 읽는 중 · 그리기 되풀이 없음 → 내보내기 끝에 EXTRACT 1개
  const p = await open(560, 'select');
  await b64Setup6(p);
  await b16WorkDuringExport(p);
  const nEx = (await sent(p, 'EXTRACT')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.16 ② 내보내기 중 작업 뒤 돌아옴 → 추출 미룸 · 만들기 카드 읽는 중(예전 값 줄 없음)', (await sent(p, 'EXTRACT')).length === nEx && (await p.textContent('#selCards')).includes('Reading selection') && (await p.$('.sel-card.mk')) === null, await p.textContent('#selCards'));
  const muts = await b16Mutations(p, 200);
  check('B.16 ② 미룸 동안 다른 메시지 없이 첫 화면이 되풀이해 그려지지 않음(R2-1)', muts === 0, String(muts));
  await b16EndExport(p);
  check('B.16 ② 내보내기 끝 → EXTRACT 1개', (await sent(p, 'EXTRACT')).length === nEx + 1);
  await p.close();
}
{
  // ③ R4-1 — 추출한 적 있는 기준에서 로컬 변수가 생긴 뒤 작업 → 0개 표가 오기 전 들어옴(EXTRACT 없음) → 표 도착 뒤 EXTRACT 1개
  const p = await open(560, 'select');
  await b64Setup6(p);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.waitForTimeout(40);
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(40);
  const nEx = (await sent(p, 'EXTRACT')).length;
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.16 ② R4-1 로컬 변수가 있는 표로 들어옴 → EXTRACT 없음', (await sent(p, 'EXTRACT')).length === nEx);
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await p.waitForTimeout(40);
  check('B.16 ② R4-1 0개 표 도착 → EXTRACT 1개(기억대로)', (await sent(p, 'EXTRACT')).length === nEx + 1);
  await p.close();
}
{
  // B.65 카드 1 — 삭제된 연결이 있으면 "새로 연결할 곳은 없어요"(ia-v4 §4.1 B.65): m = n = 0 · 카드 3의 값(usageMap · deletedUse.count > 0)일 때만
  const title1 = (p) => p.$eval('#selCards .sel-card .t', (e) => e.textContent);
  const cards = (p) => p.textContent('#selCards');
  /** 선택 탭 · 작은 선택 · 찾기 응답까지(쓰는 변수는 usage가 null이면 보내지 않음). */
  async function b65(p, { cands = [], counts = {}, skips = [], reasons = {}, usage = 0 } = {}) {
    await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(1, 2), scanned: 40, ids: ['1:2'] });
    await p.waitForTimeout(450);
    const ap = (await sent(p, 'APPLY')).at(-1);
    await recv(p, { ...preview(ap.reqId), candidates: cands, counts, skips, reasons });
    await recv(p, tsPrev(ap.reqId));
    if (usage !== null) await recv(p, usageResult(await lastReq(p, 'SCAN_USAGE'), {}, { deleted: { count: usage, nodeIds: usage ? ['x'] : [] } }));
    await p.waitForTimeout(40);
    return ap.reqId;
  }
  const DEL3 = { 'deleted-var': { color: 3 } };
  const SK3 = [{ nodeId: '1:2', name: 'Box', type: 'FRAME', reason: 'deleted-var', field: 'fills' }]; // 손볼 곳 목록(skips · reasons) — [보기]가 건너뛴 곳 모습을 그린다
  // ① 카드 3 > 0 · m = n = 0 · s > 0
  let p = await open(560, 'select');
  await b65(p, { counts: DEL3, skips: SK3, reasons: { 'deleted-var': 3 }, usage: 3 });
  let t1 = await cards(p);
  check('B.65 ① 카드 3 > 0 · s > 0(삭제 몫만) → "새로 연결할 곳은 없어요"(✓ 없음) · 둘째 줄 없음(B.140 SD-D2 — 삭제는 카드 3이 맡음) · 카드 3', (await title1(p)) === 'No new spots to connect' && !t1.includes('✓') && !t1.includes('to fix') && !t1.includes('decimal') && (await p.$('[data-k="skips"]')) === null && t1.includes('3 spots connected to deleted variables'), t1);
  // ⑩ 할 일 줄 첫 칸 [변수 보기] 주 · [이름 정리] — ✓ 모습과 같음
  check('B.65 ⑩ 할 일 줄 첫 칸 [변수 보기](주) · [이름 정리]', (await p.textContent('#btnGoMake')) === 'View variables' && (await p.$eval('#btnGoMake', (b) => b.classList.contains('primary'))) && (await p.textContent('#btnGoRename')) === 'Rename layers');
  // ⑤ 같은 기준 재조회 실패 — 직전 성공 값 유지 · 카드 1 새 제목과 카드 3이 함께 · error Toast
  const nU = (await sent(p, 'SCAN_USAGE')).length;
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await p.waitForTimeout(700);
  const uRe = (await sent(p, 'SCAN_USAGE')).at(-1);
  const apRe = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(apRe.reqId), candidates: [], counts: DEL3, skips: SK3, reasons: { 'deleted-var': 3 } });
  await recv(p, tsPrev(apRe.reqId));
  await recv(p, { type: 'ERROR', op: 'SCAN_USAGE', reqId: uRe.reqId, message: 'boom' });
  await p.waitForTimeout(40);
  t1 = await cards(p);
  check('B.65 ⑤ 같은 기준 재조회 실패 → 직전 값 유지 · 새 제목 + 카드 3 "삭제된 변수 3곳" · error Toast', (await sent(p, 'SCAN_USAGE')).length === nU + 1 && (await title1(p)) === 'No new spots to connect' && t1.includes('3 spots connected to deleted variables') && (await toastTone(p)) === 'error', `${t1} / ${await toastTone(p)}`);
  // ⑪ 연결 화면 m = n = 0 · s > 0 → 모두 연결된 모습의 ✓ 글은 allLinked 그대로(B.140 SD-D5 — 건너뛴 곳 모습 없음)
  await goSub(p, 'bind');
  await p.waitForTimeout(40);
  check('B.65 ⑪ 연결 화면 → "✓ 연결할 곳은 모두 연결됐어요" 그대로 · 제목 "Connect"', (await p.textContent('#bindEmpty')).includes('✓ All connectable spots are connected') && (await p.textContent('#subTitle')) === 'Connect', await p.textContent('#bindEmpty'));
  await p.click('#btnSubBack');
  await p.waitForTimeout(40);
  // ⑥ 기준을 바꾼 뒤 새 조회 전 — 앞 기준 deletedUse를 보지 않음
  await recv(p, { ...sel(1, 2), scanned: 40, ids: ['9:9'] });
  await p.waitForTimeout(450);
  const ap6 = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap6.reqId), candidates: [], counts: {} });
  await recv(p, tsPrev(ap6.reqId));
  await p.waitForTimeout(40);
  t1 = await cards(p);
  check('B.65 ⑥ 기준을 바꾼 뒤 새 조회 전 → ✓(앞 기준 삭제 수를 보지 않음) · 카드 3 없음', (await title1(p)) === '✓ All found values are connected' && !t1.includes('connected to deleted variables'), t1);
  await p.close();
  // ② 카드 3 > 0 · s = 0(인스턴스 안쪽 등 — 찾기의 삭제 몫 0)
  p = await open(560, 'select');
  await b65(p, { usage: 2 });
  t1 = await cards(p);
  check('B.65 ② 카드 3 > 0 · s = 0 → "새로 연결할 곳은 없어요" · 둘째 줄 없음', (await title1(p)) === 'No new spots to connect' && !t1.includes('To fix') && t1.includes('2 spots connected to deleted variables'), t1);
  // ⑦ [연결 풀기]로 모두 풂 → 카드 3이 사라지고 다시 찾은 결과로 ✓
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await recv(p, { type: 'DELETED_UNBOUND', reqId: ub.reqId, unbound: 2, failed: 0, failReasons: {} });
  await p.waitForTimeout(40);
  const ap7 = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap7.reqId), candidates: [], counts: {} });
  await recv(p, tsPrev(ap7.reqId));
  await p.waitForTimeout(40);
  t1 = await cards(p);
  check('B.65 ⑦ [연결 풀기]로 모두 풂 → 카드 3 없음 · 다시 찾은 결과로 "✓ 찾은 값은 모두 연결돼 있어요"', (await title1(p)) === '✓ All found values are connected' && !t1.includes('connected to deleted variables'), t1);
  await p.close();
  // ③ 찾기 deleted-var > 0 · 조회 삭제 0 → ✓ + 손볼 곳(새 제목 아님)
  p = await open(560, 'select');
  await b65(p, { counts: DEL3, usage: 0 });
  t1 = await cards(p);
  check('B.65 ③ 찾기 deleted-var > 0 · 조회 삭제 0 → "✓ 연결할 곳은 모두 연결됐어요" · 소수 줄 없음(B.140 SD-D2) · 카드 3 없음', (await title1(p)) === '✓ All connectable spots are connected' && !t1.includes('to fix') && !t1.includes('decimal') && !t1.includes('connected to deleted variables'), t1);
  await p.close();
  // ④ 조회 전 ✓ → 조회가 오면 새 제목 · 이 기준의 첫 조회 실패 → ✓
  p = await open(560, 'select');
  await b65(p, { counts: DEL3, usage: null });
  check('B.65 ④ 쓰는 변수 응답 전 → ✓(카드 3 없음)', (await title1(p)) === '✓ All connectable spots are connected' && !(await cards(p)).includes('connected to deleted variables'), await cards(p));
  await recv(p, usageResult(await lastReq(p, 'SCAN_USAGE'), {}, { deleted: { count: 3, nodeIds: ['x'] } }));
  await p.waitForTimeout(40);
  check('B.65 ④ 쓰는 변수 결과(삭제 3)가 오면 → "새로 연결할 곳은 없어요" + 카드 3', (await title1(p)) === 'No new spots to connect' && (await cards(p)).includes('3 spots connected to deleted variables'), await cards(p));
  await p.close();
  p = await open(560, 'select');
  await b65(p, { counts: DEL3, usage: null });
  await recv(p, { type: 'ERROR', op: 'SCAN_USAGE', reqId: await lastReq(p, 'SCAN_USAGE'), message: 'boom' });
  await p.waitForTimeout(40);
  check('B.65 ④ 이 기준의 첫 조회 실패 → ✓ + 손볼 곳(카드 3 없음)', (await title1(p)) === '✓ All connectable spots are connected' && !(await cards(p)).includes('connected to deleted variables'), await cards(p));
  await p.close();
  // ⑧ m > 0 → 제목 그대로
  p = await open(560, 'select');
  await b65(p, { cands: [c('itemSpacing'), c('paddingLeft')], counts: DEL3, usage: 3 });
  check('B.65 ⑧ m > 0 · 카드 3 > 0 → 제목 "연결할 곳 2곳" 그대로', (await title1(p)) === '2 spots to connect' && (await cards(p)).includes('3 spots connected to deleted variables'), await title1(p));
  await p.close();
  // ⑫ 찾기 실패 카드 + 카드 3 → 그 카드 그대로(새 제목 없음)
  p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 2), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  await recv(p, { type: 'ERROR', op: 'APPLY', reqId: await lastReq(p, 'APPLY'), message: 'boom' });
  await recv(p, usageResult(await lastReq(p, 'SCAN_USAGE'), {}, { deleted: { count: 3, nodeIds: ['x'] } }));
  await p.waitForTimeout(40);
  t1 = await cards(p);
  check('B.65 ⑫ 찾기 실패 + 카드 3 → "선택을 읽지 못했어요 · [다시 읽기]" 그대로 · 새 제목 없음', t1.includes('Couldn\'t read the selection') && !t1.includes('No new spots to connect') && t1.includes('3 spots connected to deleted variables'), t1);
  await p.close();
}
{
  // 상태 5 — 로컬 변수 0개 + 라이브러리만: 카드 2(라이브러리 1)에 버튼 없음 · 변수 탭은 빈 화면 · 사이드바 없음(B.15)
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await recv(p, { ...sel(1, 1), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  const su = (await sent(p, 'SCAN_USAGE')).at(-1);
  await recv(p, usageResult(su.reqId, { L1: { places: 2, layers: 1 } }, { libraryVars: [{ id: 'L1', name: 'core/blue/500', collection: 'Core', type: 'COLOR', value: { kind: 'color', hex: '#3366FF' }, aliasTargets: [] }] }));
  await p.waitForTimeout(40);
  const txt5 = await p.textContent('#selCards');
  check('상태 5 — 안내 카드만(카드 2 없음 — S3-D5)', txt5.includes('Library variables only') && !txt5.includes('쓰는 변수'), txt5);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(60);
  check('상태 5 — 변수 탭은 빈 화면(#varEmpty) · 사이드바 없음', (await visible(p, '#varEmpty')) && !(await visible(p, '#varList')) && (await sideItems(p)).length === 0);
  await p.close();
}

/* 7 — 값을 직접 고르기 없음(ia-v4 §4.11a "S-6c2" · B.62) · 가로 스크롤 없음 */
{
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  check('7 S-6c2 — #varMake · #colorCard · #semMap · #makeMore · #btnMakePick 없음',
    await p.evaluate(() => ['varMake', 'colorCard', 'semMap', 'makeMore', 'btnMakePick', 'btnExtract', 'btnColorVars', 'btnSemantics'].every((id) => !document.getElementById(id))));
  await goSub(p, 'pick'); // 옛 하위 화면 이름 — 이제 받지 않는다(첫 화면 그대로)
  check('7 S-6c2 — 옛 [data-go-sub="pick"]은 무시(탭 · 화면 그대로 — 변수 탭에 남음)', (await p.$eval('.tab-btn.active', (e) => e.id)) === 'tabbtn-variables' && !(await visible(p, '#makeScreen')));
  check('7 가로 스크롤 없음', !(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)));
  await p.close();
}

// 탭 바(+[—])가 한 줄
for (const w of [560]) {
  const p = await open(w);
  const r = await p.evaluate(() => ({ h: Math.round(document.querySelector('.tabs').getBoundingClientRect().height), hs: document.documentElement.scrollWidth > document.documentElement.clientWidth }));
  check(`9 ${w}px 탭 바 한 줄(띠 47 — DK-D12)·가로 스크롤 없음`, r.h <= 47 && !r.hs, `높이 ${r.h}px`);
  await p.close();
}

/* 10 — IA v3 셸(PR 1) */
const count = async (p, type) => (await sent(p, type)).length;
const reenter = (p) => p.evaluate(() => {
  document.documentElement.dispatchEvent(new PointerEvent('pointerleave'));
  document.documentElement.dispatchEvent(new PointerEvent('pointerenter'));
  window.dispatchEvent(new FocusEvent('focus'));
});
// B.75 S-5 S5-D3 — 작업 직후 첫 조용한 다시 찾기는 "후보가 바뀌었어요" 없음(결과 Toast 그대로) · 그 밖의 까닭은 그대로 알림(ia-v4 §4.1 "S-5 작업 직후 알림")
{
  const p = await open(560, 'select');
  await b64Setup(p); // 후보 2곳(itemSpacing · paddingLeft) · 카드 3 "삭제된 변수 3곳"
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  const nAp = (await sent(p, 'APPLY')).length;
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(40);
  const ap1 = (await sent(p, 'APPLY')).at(-1);
  check('B.75 준비 — 작업 직후 조용한 다시 찾기 1개', (await sent(p, 'APPLY')).length === nAp + 1 && ap1.preview === true);
  await recv(p, { ...preview(ap1.reqId), candidates: [], counts: {} });
  await recv(p, tsPrev(ap1.reqId));
  await p.waitForTimeout(40);
  const tw = await toastText(p);
  check('B.75 D3 작업 직후 찾기 — 후보가 2곳 줄어도 "후보가 바뀌었어요" 없음 · 결과 Toast 그대로', !tw.includes('Spots changed') && tw.includes('Disconnected 3 deleted-variable spots'), tw);
  // 그 뒤 창에 다시 들어옴 → 알림 있음(작업 직후 표시는 한 번만)
  await recv(p, PREREQ);
  await reenter(p);
  await p.waitForTimeout(500);
  const ap2 = (await sent(p, 'APPLY')).at(-1);
  check('B.75 D3 창 다시 들어옴 → 조용한 다시 찾기', ap2.reqId !== ap1.reqId && ap2.preview === true);
  await recv(p, { ...preview(ap2.reqId), candidates: [c('itemSpacing')], counts: {} });
  await recv(p, tsPrev(ap2.reqId));
  await p.waitForTimeout(40);
  check('B.75 D3 창 다시 들어옴의 찾기 — 후보가 바뀌면 "후보가 바뀌었어요" 그대로', (await toastText(p)).startsWith('Spots changed · 1 added'), await toastText(p));
  await p.close();
}
{
  // 다른 탭에서 작업이 끝남 → 돌아와 보낸 첫 찾기도 작업 직후(알림 없음)
  const p = await open(560, 'select');
  await b64Setup(p);
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(40);
  await p.evaluate(() => { const t = document.querySelector('#toastHost'); if (t) t.innerHTML = ''; });
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  const ap1 = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap1.reqId), candidates: [], counts: {} });
  await recv(p, tsPrev(ap1.reqId));
  await p.waitForTimeout(40);
  check('B.75 D3 다른 탭에서 끝난 작업 → 돌아와 보낸 첫 찾기도 알림 없음', !(await toastText(p)).includes('Spots changed'), await toastText(p));
  await p.close();
}
{
  // 작업 직후 찾기의 응답 전 겹친 찾기(창 다시 들어옴)도 작업 직후
  const p = await open(560, 'select');
  await b64Setup(p);
  await p.click('[data-k="unbind"]');
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await recv(p, unbound(ub.reqId));
  await p.waitForTimeout(40);
  const ap1 = (await sent(p, 'APPLY')).at(-1);
  await recv(p, PREREQ);
  await reenter(p);
  await p.waitForTimeout(500);
  const ap2 = (await sent(p, 'APPLY')).at(-1);
  if (ap2.reqId !== ap1.reqId) {
    await recv(p, { ...preview(ap2.reqId), candidates: [], counts: {} });
    await recv(p, tsPrev(ap2.reqId));
    await p.waitForTimeout(40);
    check('B.75 D3 응답 전 겹친 찾기도 작업 직후 — 알림 없음', !(await toastText(p)).includes('Spots changed'), await toastText(p));
  } else check('B.75 D3 응답 전 겹친 찾기 — 창 다시 들어옴이 찾기 중에는 보류(겹치지 않음 · 알림 판정 대상 없음)', true);
  await p.close();
}
{
  const p = await open(560, null);
  check('10 처음 열면 선택 탭(v4 §2.1)', (await p.$eval('.tab-btn.active', (e) => e.id)) === 'tabbtn-select');
  check('10 머리 = [선택 | 변수 | 도구] + ⚙ + —', JSON.stringify(await p.$$eval('#tabBar .tab-btn', (e) => e.map((x) => x.textContent))) === JSON.stringify(['Selection', 'Variables', 'Tools']) && (await visible(p, '#btnSettings')) && (await visible(p, '#btnMinimize')));
  check('10 선택 표시줄 없음(탭 바 바로 아래가 탭 내용)', (await p.$('#selBarWrap')) === null);
  await recv(p, PREREQ);
  await recv(p, sel(0, 0));
  // 선택이 없을 때 화면별 안내(§4.1)
  await goTab(p, 'layer');
  check('10 선택 없음 — 연결 화면 대신 첫 화면(선택 없음 안내 — B.146 NS-D1)', (await visible(p, '#selHome')) && (await p.textContent('#selCards')).includes('Select layers to connect them to variables'));
  await goSub(p, 'rename');
  check('10 선택 없음 — 이름 정리 "캔버스에서 레이어를 선택하세요" + [← 돌아가기]', (await p.textContent('#renameEmpty')).includes('Select layers on the canvas') && (await p.textContent('#renameEmpty')).includes('← Back'));
  await recv(p, { ...sel(1, 0), scanned: 43, firstName: 'Card', ids: ['1:2'] });
  await goSub(p, 'bind');
  check('10 선택하면 연결 화면 — "선택을 읽는 중…"', (await emptyText(p)) === 'Reading selection…', String(await emptyText(p)));
  for (const tb of ['layer', 'settings', 'variables', 'layer', 'variables']) await goTab(p, tb);
  check('10 탭 전환 시 크기 요청 0회', (await count(p, 'SET_UI_SIZE')) === 0);
  // 하위 화면·단계 기억(§2.6)
  // (S-6c2 — 값을 직접 고르기 화면이 없어져 이름 정리 화면으로 본다)
  await goSub(p, 'rename');
  await p.click('#tabbtn-variables');
  await p.click('#tabbtn-select');
  check('10 하위 화면 기억(선택 탭 › 이름 정리)', (await visible(p, '.step[data-apply-step="rename"]')) && !(await visible(p, '#selHome')));
  await p.click('#btnSubBack');
  check('10 ← → 선택 탭 첫 화면', (await visible(p, '#selHome')) && !(await visible(p, '.step[data-apply-step="rename"]')) && !(await visible(p, '#makeScreen')));
  await p.click('#btnSettings');
  check('10 ⚙ → 설정 화면 · 세그먼트 둘 다 고르지 않음', (await visible(p, '#tab-settings')) && (await p.$$eval('#tabBar .tab-btn', (e) => e.every((x) => x.getAttribute('aria-selected') === 'false'))));
  await p.keyboard.press('Escape');
  check('10 Esc → 설정을 연 탭으로', (await visible(p, '#selHome')) && (await p.$eval('.tab-btn.active', (e) => e.id)) === 'tabbtn-select');
  check('10 DK-D13 설정 화면에 ← 없음(#btnSettingsBack 없음) · [설정] aria-pressed 꺼짐', (await p.$('#btnSettingsBack')) === null && (await p.getAttribute('#btnSettings', 'aria-pressed')) === 'false');
  await p.click('#btnSettings');
  const pressedOn = await p.getAttribute('#btnSettings', 'aria-pressed');
  await p.click('#btnSettings');
  check('10 DK-D13 [설정] 켜기 → aria-pressed true · 다시 누름 → 연 탭(선택)으로 · 포커스 [설정]', pressedOn === 'true' && (await visible(p, '#selHome')) && (await p.evaluate(() => document.activeElement?.id)) === 'btnSettings');
  await p.close();
}
{
  // 창 다시 들어옴(④): 합쳐서 1번, 2초 안 재진입은 간격 끝에 1번, 창 안 이동 0회, 메뉴 열림 중 보류
  const p = await open(560, "variables");
  await recv(p, PREREQ);
  await recv(p, sel(0, 0));
  await p.waitForTimeout(50);
  const base = await count(p, 'GET_VAR_TABLE');
  await reenter(p);
  await p.waitForTimeout(500);
  check('10 창 다시 들어옴: 두 신호 합쳐 1번', (await count(p, 'GET_VAR_TABLE')) === base + 1, `${(await count(p, 'GET_VAR_TABLE')) - base}번`);
  await recv(p, PREREQ);
  await reenter(p);
  await p.waitForTimeout(500);
  check('10 2초 안 재진입은 바로 읽지 않음', (await count(p, 'GET_VAR_TABLE')) === base + 1);
  await p.waitForTimeout(1600);
  check('10 2초 안 재진입은 간격 끝에 1번', (await count(p, 'GET_VAR_TABLE')) === base + 2, `${(await count(p, 'GET_VAR_TABLE')) - base}번`);
  await recv(p, PREREQ);
  await p.waitForTimeout(2100);
  await p.mouse.move(100, 200);
  await p.mouse.move(200, 300);
  await p.waitForTimeout(500);
  check('10 창 안 이동은 0회', (await count(p, 'GET_VAR_TABLE')) === base + 2);
  // 메뉴 열림 중 보류 → 닫으면 1번
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await rightClick(p, '.vf-n[data-id="g0"]');
  check('10 (메뉴 열림)', (await p.$('.ctx-menu')) !== null);
  await reenter(p);
  await p.waitForTimeout(500);
  check('10 메뉴 열림 중 보류', (await count(p, 'GET_VAR_TABLE')) === base + 2);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(50);
  check('10 메뉴 닫으면 미룬 다시 읽기 1번', (await count(p, 'GET_VAR_TABLE')) === base + 3, `${(await count(p, 'GET_VAR_TABLE')) - base}번`);
  await p.close();
}
{
  // 최소화(§4.9)
  const p = await open(560, 'select');
  await recv(p, PREREQ);
  await recv(p, { ...sel(1, 0), scanned: 400 });
  await p.waitForTimeout(450);
  await p.click('#selCards button'); // [읽기] — 사용자가 시작한 찾기는 결과 전까지 진행 테두리
  await p.click('#btnMinimize');
  const mini = (await sent(p, 'SET_UI_SIZE')).at(-1);
  check('10 최소화 → SET_UI_SIZE mini', mini?.mode === 'mini');
  check('10 최소화: 마크만 보임', (await visible(p, '#btnExpand')) && !(await visible(p, '#tabBar')) && !(await toastShown(p)));
  check('10 최소화: 진행 테두리(작업 중)', await p.$eval('#btnExpand', (e) => e.classList.contains('busy')));
  check('10 최소화: 접근성 이름 "펼치기 · 작업 중"', (await p.getAttribute('#btnExpand', 'aria-label')) === 'Expand · working');
  const markBox = await p.$eval('#btnExpand', (e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height }; });
  check('10 마크 24×24 이상', markBox.w >= 24 && markBox.h >= 24);
  const before = await count(p, 'GET_PREREQ');
  await reenter(p);
  await p.waitForTimeout(500);
  check('10 최소화 중 창 다시 들어옴은 0회', (await count(p, 'GET_PREREQ')) === before);
  // 그 찾기 요청의 reqId로 — reqId 없는 오류는 아무 작업도 끝내지 않는다(ia-v4 §4.11a ③)
  await recv(p, { type: 'ERROR', message: '테스트 실패', op: 'APPLY', reqId: (await sent(p, 'APPLY')).at(-1).reqId });
  check('10 실패 → ⚠ 표시', await visible(p, '#miniBadge') && (await p.$eval('#miniBadge', (e) => e.classList.contains('fail'))));
  await p.waitForTimeout(3300);
  check('10 ⚠는 펼칠 때까지 유지', await visible(p, '#miniBadge'));
  await p.click('#btnExpand');
  check('10 펼치기 → SET_UI_SIZE default', (await sent(p, 'SET_UI_SIZE')).at(-1)?.mode === 'default');
  check('10 펼치면 [—]에 포커스', (await p.evaluate(() => document.activeElement?.id)) === 'btnMinimize');
  check('10 펼치면 다시 읽기 1번', (await count(p, 'GET_PREREQ')) === before + 1, `${(await count(p, 'GET_PREREQ')) - before}번`);
  check('10 펼치면 "실패 · [보기]"', (await toastText(p)).includes('failed') && (await toastActShown(p)));
  // 팝업은 최소화할 때 닫힌다
  await p.click('#tabbtn-variables');
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.waitForTimeout(450);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { tx: { places: 1, layers: 1 } })); // 선택이 있으면 사용 수가 와야 목록이 나온다(§4.2)
  await p.focus('.vf-n[data-id="g0"]');
  await p.keyboard.press('Enter'); // v4: 상세는 Enter(클릭은 연결)
  const hadModal = (await p.$('.modal')) !== null;
  await p.evaluate(() => document.getElementById('btnMinimize').click()); // 팝업 배경이 덮고 있어 직접 누른다
  check('10 최소화하면 팝업 닫힘', hadModal && (await p.$('.modal')) === null);
  await p.close();
}
{
  // 잠금(§2.3): 무료면 도구 탭 다크 화면 몸통 대신 잠금 안내(S-6c1 ②) · 유료 거절 Toast에 사유 + [라이선스 →]
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  // 무료 규칙 PR 뒤 [색 변수 만들기] · 브랜드 팔레트는 무료(F8 · ia-v4 §4.3a) — 유료 잠금의 예는 도구 탭 다크 모드(S-6c1)
  await p.click('#tabbtn-tools');
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(30);
  check('10 무료 다크 화면 — 잠금 안내 #toolLock · 몸통 숨김 · 읽기 안 보냄', (await visible(p, '#toolLock')) && !(await visible(p, '#toolDark')) && (await count(p, 'READ_DARK_LIST')) === 0);
  check('10 잠금 안내의 [라이선스 →]에 포커스', (await p.evaluate(() => document.activeElement?.id)) === 'btnToolLicense');
  await recv(p, { type: 'PREMIUM_REQUIRED' }); // 유료 거절(번호 없음) — 공통 Toast
  check('10 유료 거절 → Toast에 유료 사유 + [라이선스 →]', (await toastText(p)).includes('Pro feature') && (await toastAct(p)) === 'License →');
  await p.keyboard.press('Tab'); // 포커스 이동은 메시지를 지우지 않는다
  check('10 포커스 이동은 상태 줄 메시지를 지우지 않음', await toastActShown(p));
  await p.click('#toastHost .ds-toast__action');
  check('10 [라이선스 →] → 설정 › 키 입력칸 포커스', (await visible(p, '#tab-settings')) && (await p.evaluate(() => document.activeElement?.id)) === 'licenseKey');
  await p.click('#btnSettings'); // DK-D13 — 설정 중 [설정] 다시 누름 = 연 탭으로(키 칸에서는 Esc가 그 칸 몫)
  await p.click('#btnToolLicense');
  check('10 잠금 안내 [라이선스 →] → 설정 › 키 입력칸 포커스', (await visible(p, '#tab-settings')) && (await p.evaluate(() => document.activeElement?.id)) === 'licenseKey');
  // 24×24
  await p.click('#tabbtn-variables');
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  const small = await p.evaluate(() => ['btnMinimize', 'btnSettings', 'btnUiSize', 'btnVarUnused', 'btnHeadExport'].map((id) => {
    const el = document.getElementById(id);
    const r = el.getBoundingClientRect();
    return { id, w: Math.round(r.width), h: Math.round(r.height), shown: el.offsetParent !== null };
  }).filter((x) => x.shown && (x.w < 24 || x.h < 24)));
  check('10 새 컨트롤 24×24 이상', small.length === 0, JSON.stringify(small));
  await p.close();
}
{
  // V-F2 확대 / 축소(ia-v4 §4.6 "변수 탭 — V-F2" VF-D16 · VF-D19 · VF-D20)
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.waitForTimeout(60);
  const order = await p.$$eval('#tabBar > button', (e) => e.map((x) => x.id));
  check('V-F2 · DK-D12 · B.119 탭 줄 차례 [확대] · [설정] · [—] · 이름 "창 크게 보기"', JSON.stringify(order) === JSON.stringify(['btnUiSize', 'btnSettings', 'btnMinimize']) && (await p.getAttribute('#btnUiSize', 'aria-label')) === 'Larger window' && (await p.getAttribute('#btnUiSize', 'title')) === 'Larger window', JSON.stringify(order));
  check('V-F2 작은 창 사이드바 144', (await p.$eval('#varSide', (e) => Math.round(e.getBoundingClientRect().width))) === 144);
  await p.click('#btnUiSize');
  await p.setViewportSize({ width: 880, height: 720 }); // 플러그인이 창을 키운 것처럼
  await p.waitForTimeout(80);
  check('V-F2 [확대] → SET_UI_SIZE large · body.is-large · 이름 "창 작게 보기" · 포커스 그대로', (await sent(p, 'SET_UI_SIZE')).at(-1)?.mode === 'large' && (await p.evaluate(() => document.body.classList.contains('is-large'))) && (await p.getAttribute('#btnUiSize', 'aria-label')) === 'Smaller window' && (await p.evaluate(() => document.activeElement?.id)) === 'btnUiSize');
  const big = await p.evaluate(() => {
    const side = document.getElementById('varSide').getBoundingClientRect();
    const main = document.querySelector('.vl-main').getBoundingClientRect();
    const f = document.getElementById('varCreateFoot').getBoundingClientRect();
    const ln = Math.round(side.right) - 1; // B.98 VB-D3 — 경계선 = 사이드바 border-right
    return { side: Math.round(side.width), mainR: Math.round(main.right), mainB: Math.round(main.bottom), win: innerWidth, fl: Math.round(f.left), fr: Math.round(f.right), ft: Math.round(f.top), sideR: Math.round(side.right), sideB: Math.round(side.bottom), fb: Math.round(f.bottom), wh: innerHeight, ln, border: getComputedStyle(document.getElementById('varSide')).borderRightWidth };
  });
  check('V-F2 · B.98 큰 창 변수 탭 — 표 폭 전체(오른쪽 여백 12) · 사이드바 160 · 경계선 x 171(창 바닥까지) · 하단 줄 사이드바 오른쪽 ~ 창 오른쪽 끝(VB-D8) · 창 바닥 · 표 상자 아래 끝 = 하단 줄 위 끝 + 1', big.side === 160 && big.mainR === big.win - 12 && big.fl === big.sideR && big.fr === big.win && big.fb === big.wh - AB && big.ln === 171 && big.border === '1px' && big.sideB === big.wh - AB && big.mainB === big.ft + 1, JSON.stringify(big));
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  const col = await p.$eval('#tab-select', (e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), l: Math.round(r.left), r: Math.round(innerWidth - r.right) }; });
  check('V-F2 큰 창 선택 탭 — 내용 536 가운데(VF-D20)', col.w === 536 && Math.abs(col.l - col.r) <= 1, JSON.stringify(col));
  check('V-F2 탭을 바꿔도 크기 요청 없음 · 큰 창 그대로', (await count(p, 'SET_UI_SIZE')) === 1 && (await p.evaluate(() => document.body.classList.contains('is-large'))));
  await recv(p, { type: 'ERROR', message: '테스트 알림' });
  await p.waitForTimeout(40);
  const tw = await p.evaluate(() => { const r = document.getElementById('toastHost').getBoundingClientRect(); return { w: Math.round(r.width), l: Math.round(r.left), r: Math.round(innerWidth - r.right) }; });
  check('V-F2 큰 창 Toast 폭 536 가운데', tw.w === 536 && Math.abs(tw.l - tw.r) <= 1, JSON.stringify(tw));
  // 최소화하면 풀림 → 펼치면 560(VF-D19)
  await p.click('#btnMinimize');
  check('V-F2 큰 창에서 최소화 → SET_UI_SIZE mini · is-large 풀림', (await sent(p, 'SET_UI_SIZE')).at(-1)?.mode === 'mini' && !(await p.evaluate(() => document.body.classList.contains('is-large'))));
  await p.click('#btnExpand');
  await p.setViewportSize({ width: 560, height: 510 });
  check('V-F2 펼치면 560(default) · 이름 "창 크게 보기"', (await sent(p, 'SET_UI_SIZE')).at(-1)?.mode === 'default' && (await p.getAttribute('#btnUiSize', 'aria-label')) === 'Larger window');
  // 플러그인 쪽 크기와 다르면 따른다
  await recv(p, { type: 'UI_SIZE', mode: 'large' });
  check('V-F2 UI_SIZE large(경합) → 화면도 큰 창 · 다시 보내지 않음', (await p.evaluate(() => document.body.classList.contains('is-large'))) && (await sent(p, 'SET_UI_SIZE')).at(-1)?.mode === 'default');
  await recv(p, { type: 'UI_SIZE', mode: 'default' });
  check('V-F2 UI_SIZE default → 작은 창', !(await p.evaluate(() => document.body.classList.contains('is-large'))));
  // 칸 편집 창이 열려 있으면 첫 누름은 바깥 누름(먹음)
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(40);
  await p.click('#varTree .vf-v[data-key]');
  await p.waitForTimeout(60);
  const n0 = await count(p, 'SET_UI_SIZE');
  const hadEd = (await p.$('.vf-ced')) !== null;
  await p.click('#btnUiSize');
  await p.waitForTimeout(40);
  check('V-F2 칸 편집 창이 열린 채 [확대] 첫 누름 → 창만 닫힘 · 크기 그대로', hadEd && (await p.$('.vf-ced')) === null && (await count(p, 'SET_UI_SIZE')) === n0 && !(await p.evaluate(() => document.body.classList.contains('is-large'))));
  await p.click('#btnUiSize');
  check('V-F2 다음 누름 → 큰 창', (await count(p, 'SET_UI_SIZE')) === n0 + 1 && (await p.evaluate(() => document.body.classList.contains('is-large'))));
  await p.close();
}
{
  // B.98 VB-D4 — Toast가 떠 있으면 사이드바 안쪽 아래 여백 h + 40 · 표 상자 안쪽 아래 여백 h(상자 높이 그대로) · 페이지 아래 여백 0
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'ERROR', message: 'boom' }); // 동작 없는 Toast(누름에 지워지지 않음) // 불러오는 중에 Toast
  await p.waitForTimeout(60);
  const many = Array.from({ length: 30 }, (_, i) => ({ id: 'm' + i, name: `g${i}/v`, collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: String(i) } }, scopes: [], description: '' }));
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: [...VARS, ...many] }); // 불러오는 중 → 목록(하단 줄이 새로 보임) — 다시 판정
  await p.click('#varSide [data-key="side:col:g"]');
  await p.waitForTimeout(80);
  const rj = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement); const t = document.querySelector('#toastHost .ds-toast'); return { side: cs.getPropertyValue('--toast-space-side').trim(), main: cs.getPropertyValue('--toast-space-main').trim(), body: cs.getPropertyValue('--toast-space-body').trim(), th: t ? Math.round(t.getBoundingClientRect().height) : -1, pad: getComputedStyle(document.body).paddingBottom }; });
  check('B.98 VB-D4 Toast가 떠 있는 동안 불러오는 중 → 목록 — 다시 판정(사이드바 h + 40 · 표 상자 h · 본문 0)', rj.th > 0 && rj.side === `${rj.th + 12 + 40}px` && rj.main === `${rj.th + 12}px` && rj.body === '0px' && rj.pad === `${AB}px`, JSON.stringify(rj));
  await p.evaluate(() => { const s = document.querySelector('.vl-side'); s.scrollTop = s.scrollHeight; const m = document.querySelector('.vl-main'); m.scrollTop = m.scrollHeight; });
  await p.waitForTimeout(80);
  const te = await p.evaluate(() => {
    const t = document.querySelector('#toastHost .ds-toast').getBoundingClientRect();
    const items = [...document.querySelectorAll('#varSide .vs-item')]; const rows = [...document.querySelectorAll('#varTree .vf-r')];
    const side = document.querySelector('.vl-side').getBoundingClientRect(); const main = document.querySelector('.vl-main').getBoundingClientRect(); const f = document.getElementById('varCreateFoot').getBoundingClientRect();
    return { toastTop: Math.round(t.top), lastSide: Math.round(items.at(-1).getBoundingClientRect().bottom), lastRow: Math.round(rows.at(-1).getBoundingClientRect().bottom), sideB: Math.round(side.bottom), mainB: Math.round(main.bottom), footT: Math.round(f.top), vh: innerHeight, page: document.documentElement.scrollHeight - innerHeight, shadow: document.getElementById('varCreateFoot').hasAttribute('data-overlapped') };
  });
  check('B.98 VB-D4 끝까지 내리면 사이드바 마지막 항목 · 마지막 표 줄이 Toast 위(줄은 아래 선 1px 겹침) · 경계선은 창 바닥까지 · 상자 높이 그대로 · 페이지 스크롤 0 · 그림자 없음', te.lastSide <= te.toastTop && te.lastRow <= te.toastTop + 1 && te.sideB === te.vh - AB && te.mainB === te.footT + 1 && te.page === 0 && !te.shadow, JSON.stringify(te));
  await p.click('#toastHost .ds-toast .ds-icbtn');
  await p.waitForTimeout(80);
  const cl = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement); const m = document.querySelector('.vl-main'); return { side: cs.getPropertyValue('--toast-space-side').trim(), main: cs.getPropertyValue('--toast-space-main').trim(), atEnd: m.scrollTop + m.clientHeight >= m.scrollHeight - 1, shadow: document.getElementById('varCreateFoot').hasAttribute('data-overlapped') }; });
  check('B.98 Toast를 닫으면 여백 0 · 표 끝이면 그림자 없음', cl.side === '0px' && cl.main === '0px' && cl.atEnd && !cl.shadow, JSON.stringify(cl));
  // 표 끝에서 Toast가 뜨면 더 내릴 수 있게 되어 그림자가 생긴다(VB-D5 — 판정 뒤 다시 정함)
  await recv(p, { type: 'ERROR', message: 'boom' }); // 동작 없는 Toast(누름에 지워지지 않음)
  await p.waitForTimeout(80);
  check('B.98 표 끝에서 Toast가 뜨면 하단 줄 그림자', await p.$eval('#varCreateFoot', (e) => e.hasAttribute('data-overlapped')));
  await p.close();
}
{
  // V-F2 하단 줄 — 표가 길면 깔릴 때만 그림자 · 끝까지 내리면 마지막 줄 아래 선이 줄 위 선 자리(두 겹 없음)
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  const many = Array.from({ length: 20 }, (_, i) => ({ id: 'm' + i, name: `space/${i}`, collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: String(i) } }, scopes: [], description: '' }));
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: [...VARS, ...many] });
  await p.click('#varSide [data-key="side:col:g"]');
  await p.waitForTimeout(80);
  check('V-F2 표가 줄 밑에 깔리면 하단 줄 그림자', await p.$eval('#varCreateFoot', (e) => e.hasAttribute('data-overlapped')));
  // B.98 VB-D5 · VB-D7 — 상자를 내려도 열 머리는 상자 위 끝(92)에 붙음 · 중간에서도 그림자(상자 기준)
  await p.evaluate(() => { document.querySelector('.vl-main').scrollTop = 120; });
  await p.waitForTimeout(80);
  const mid = await p.evaluate(() => ({ headT: Math.round(document.querySelector('#varTree .vf-head').getBoundingClientRect().top), shadow: document.getElementById('varCreateFoot').hasAttribute('data-overlapped'), page: window.scrollY, foot: getComputedStyle(document.documentElement).getPropertyValue('--foot-h').trim() }));
  check('B.98 상자를 내리면 열 머리가 상자 위 끝(92)에 붙음 · 그림자 있음 · 페이지는 그대로 · --foot-h 0', mid.headT === 92 && mid.shadow && mid.page === 0 && mid.foot === '0px', JSON.stringify(mid));
  await p.evaluate(() => { const m = document.querySelector('.vl-main'); m.scrollTop = m.scrollHeight; });
  await p.waitForTimeout(80);
  const end = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#varTree .vf-r')];
    const last = rows.at(-1).getBoundingClientRect();
    const f = document.getElementById('varCreateFoot');
    return { lastB: Math.round(last.bottom), footT: Math.round(f.getBoundingClientRect().top), shadow: f.hasAttribute('data-overlapped') };
  });
  check('V-F2 끝까지 내리면 그림자 없음 · 마지막 줄 다 보임 · 아래 선이 하단 줄 위 선과 겹침', !end.shadow && end.lastB === end.footT + 1, JSON.stringify(end));
  await p.click('#btnCreateVar');
  await p.waitForTimeout(40);
  check('V-F2 하단 단추 → 새 변수 팝업', (await p.$('.modal')) !== null);
  // B.68 PK-1 — 짧은 팝업(새 변수)에서도 고르개가 본문에 갇히지 않음: 검색 칸이 창 안에 다 보이고 팝업 끝 밖까지 펼칠 수 있음
  await p.click('.modal .ed-dd');
  await p.waitForTimeout(60);
  const pk1 = await p.evaluate(() => {
    const el = document.querySelector('.ed-picker'); const s = document.querySelector('.ed-psearch'); const m = document.querySelector('.modal');
    const r = el.getBoundingClientRect(); const sr = s.getBoundingClientRect(); const mr = m.getBoundingClientRect();
    const hit = document.elementFromPoint(sr.left + 10, sr.top + sr.height / 2);
    return { pos: getComputedStyle(el).position, sTop: Math.round(sr.top), sBot: Math.round(sr.bottom), vh: innerHeight, searchHit: hit === s || s.contains(hit), out: Math.round(r.bottom) > Math.round(mr.bottom) || Math.round(r.top) < Math.round(mr.top), mh: parseInt(el.style.maxHeight, 10) };
  });
  check('B.68 PK-1 새 변수 팝업 고르개 — fixed · 검색 칸이 창 안에 다 보이고 눌림(가려지지 않음) · 팝업 끝 밖까지 펼침 · 최대 400(PK-2)', pk1.pos === 'fixed' && pk1.sTop >= 0 && pk1.sBot <= pk1.vh && pk1.searchHit && pk1.out && pk1.mh >= 160 && pk1.mh <= 400, JSON.stringify(pk1));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(40);
  check('V-F2 팝업 닫으면 포커스 하단 단추', (await p.evaluate(() => document.activeElement?.id)) === 'btnCreateVar');
  await p.close();
}
{
  // V-F3 VF-D28 — 색 아닌 별칭 칸은 고르개를 펼친 채 열림 · 그 Esc는 창까지 닫음 · [▾]로 다시 연 것은 고르개만
  const DC = [
    { id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'm', name: 'Mode 1' }], defaultModeId: 'm' },
    { id: 's', name: 'Semantic', tier: 2, modes: [{ modeId: 'l', name: 'Light' }], defaultModeId: 'l', tierWhy: { kind: 'owned' } },
  ];
  const DV = [
    { id: 'n4', name: 'spacing/4', collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: '4' } }, scopes: [], description: '' },
    { id: 'n8', name: 'spacing/8', collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: '8' } }, scopes: [], description: '' },
    { id: 'gp', name: 'spacing/gap', collectionId: 's', type: 'FLOAT', values: { l: { kind: 'alias', aliasId: 'n4', aliasName: 'spacing/4' } }, scopes: [], description: '' },
  ];
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: DC, vars: DV });
  await p.click('#varSide [data-key="side:col:s"]');
  await p.waitForTimeout(40);
  await p.click('[data-key="m:l|gp"]');
  await p.waitForTimeout(60);
  check('V-F3 별칭 칸 → 칸 편집 창이 고르개를 펼친 채 · 포커스 검색 칸 · 지금 대상 4 바탕', (await p.$('.vf-ced .ed-picker')) !== null && (await p.evaluate(() => document.activeElement?.classList.contains('ed-psearch'))) && (await p.$eval('.vf-ced [role="option"][aria-selected="true"] .ed-onm', (e) => e.textContent)) === '4');
  await p.keyboard.press('Escape');
  check('V-F3 열 때 펼친 고르개 Esc → 창까지 닫힘 · 포커스 값 칸 · 저장 없음', (await p.$('.vf-ced')) === null && (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'm:l|gp' && (await count(p, 'UPDATE_VARIABLE')) === 0);
  await p.click('[data-key="m:l|gp"]');
  await p.waitForTimeout(60);
  await p.click('.vf-ced button[aria-label^="Choose a target for"]'); // [▾] — 접기
  check('V-F3 [▾] → 고르개 접힘 · 창 그대로', (await p.$('.vf-ced .ed-picker')) === null && (await p.$('.vf-ced')) !== null);
  await p.click('.vf-ced button[aria-label^="Choose a target for"]'); // 다시 펼침
  await p.keyboard.press('Escape');
  check('V-F3 [▾]로 다시 연 고르개 Esc → 고르개만 닫힘', (await p.$('.vf-ced .ed-picker')) === null && (await p.$('.vf-ced')) !== null);
  await p.keyboard.press('Escape');
  await p.click('[data-key="m:l|gp"]');
  await p.waitForTimeout(60);
  await p.click('.vf-ced [role="option"]:has-text("8")');
  const up = (await sent(p, 'UPDATE_VARIABLE')).at(-1);
  check('V-F3 펼친 고르개에서 고르면 바로 저장(별칭 → spacing/8)', up?.values?.l?.kind === 'alias' && up.values.l.targetId === 'n8', JSON.stringify(up));
  await p.close();
}
{
  // V-F2 이름 열 끌기(VF-D21) — 포인터 전용 · 모든 표 같은 폭 · 80 ~ 목록 폭 − 88
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.click('#varSide [data-key="side:col:s"]');
  await p.waitForTimeout(60);
  const nameW = () => p.$$eval('#varTree .vf-tbl', (ts) => ts.map((t) => Math.round(t.querySelector('.vf-head > .vf-n').getBoundingClientRect().width)));
  const g0 = await p.$eval('#varTree .vf-grip', (e) => ({ hidden: e.getAttribute('aria-hidden'), tab: e.getAttribute('tabindex'), w: Math.round(e.getBoundingClientRect().width), cur: getComputedStyle(e).cursor }));
  check('V-F2 손잡이 — 머리 이름 칸 안 폭 8 · col-resize · aria-hidden · Tab 정지점 아님', g0.hidden === 'true' && g0.tab === null && g0.w === 8 && g0.cur === 'col-resize', JSON.stringify(g0));
  const [w0] = await nameW();
  const drag = async (dx) => {
    const r = await p.$eval('#varTree .vf-grip', (e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    await p.mouse.move(r.x, r.y);
    await p.mouse.down();
    await p.mouse.move(r.x + dx / 2, r.y, { steps: 3 });
    await p.mouse.move(r.x + dx, r.y, { steps: 3 });
    await p.mouse.up();
    await p.waitForTimeout(40);
  };
  await drag(80);
  const w1 = await nameW();
  check('V-F2 끌면 이름 열 +80 · 값 열은 남는 폭', w1.every((w) => w === w0 + 80), JSON.stringify({ w0, w1 }));
  const treeW = await p.$eval('#varTree', (e) => e.clientWidth);
  await drag(2000);
  check('V-F2 최대 = 목록 폭 − 88', (await nameW()).every((w) => w === treeW - 88), JSON.stringify(await nameW()));
  await drag(-3000);
  check('V-F2 최소 80', (await nameW()).every((w) => w === 80), JSON.stringify(await nameW()));
  check('V-F2 끌기 뒤 칸 편집 창 · 연결 없음', (await p.$('.vf-ced')) === null && (await count(p, 'APPLY_VARIABLE')) === 0);
  // 다른 컬렉션 · 검색 중 여러 표도 같은 폭
  await p.click('#varSide [data-key="side:col:g"]');
  await p.waitForTimeout(40);
  check('V-F2 컬렉션을 바꿔도 같은 폭(세션 동안)', (await nameW()).every((w) => w === 80));
  await p.fill('#varSearch', 'color');
  await p.waitForTimeout(60);
  const ws = await nameW();
  check('V-F2 검색 중 여러 표 모두 같은 폭', ws.length > 1 && ws.every((w) => w === 80), JSON.stringify(ws));
  await p.fill('#varSearch', '');
  await p.waitForTimeout(40);
  // 칸 편집 창이 열려 있으면 첫 누름은 바깥 누름
  await p.click('#varTree .vf-v[data-key]');
  await p.waitForTimeout(60);
  const had = (await p.$('.vf-ced')) !== null;
  await drag(60);
  check('V-F2 칸 편집 창이 열린 채 손잡이 첫 누름 → 창만 닫힘 · 폭 그대로', had && (await p.$('.vf-ced')) === null && (await nameW()).every((w) => w === 80), JSON.stringify(await nameW()));
  await p.close();
}
{
  // 510에서 아래 버튼 줄이 스크롤해도 보임(§2.5 · §4.2 아래 고정) + §8 목록 높이 실측
  const p = await open(560, 'select');
  await openSel(p);
  const many = Array.from({ length: 40 }, (_, i) => cand('n1', 'itemSpacing', `v${i}`, `spacing/${i}`));
  await found(p, { candidates: many });
  await p.click('[data-k="todo-link"]');
  await p.evaluate(() => window.scrollTo(0, 300));
  await p.waitForTimeout(100);
  const tb = await p.evaluate(() => {
    const bar = document.getElementById('bindFoot').getBoundingClientRect();
    const tabs = document.querySelector('.tabs').getBoundingClientRect();
    return { top: Math.round(bar.top), bottom: Math.round(bar.bottom), selBottom: Math.round(tabs.bottom), long: document.getElementById('bindTree').getBoundingClientRect().bottom > 510 };
  });
  check('10 510에서 [n곳 연결] 줄이 스크롤해도 보임 · 창 바닥에 붙음(상태 줄 24 몫 없음 — DS-3b)', tb.long && tb.top >= tb.selBottom && tb.bottom === 510 - AB, JSON.stringify(tb));
  // DS-3b(ia-v4 §4.1b "자리") — 스크롤되는 하위 화면: Toast는 아래 고정 줄 위 끝 + 12, 줄 위 여백을 Toast 높이 + 12만큼 늘림
  await recv(p, { type: 'PREMIUM_REQUIRED', feature: 'tokens', message: '' });
  await p.waitForTimeout(60);
  const tp = await p.evaluate(() => {
    const bar = document.getElementById('bindFoot').getBoundingClientRect();
    const t = document.querySelector('#toastHost .ds-toast').getBoundingClientRect();
    return { barTop: Math.round(bar.top), barH: Math.round(bar.height), barL: Math.round(bar.left), barR: Math.round(bar.right), barB: Math.round(bar.bottom), toastBottom: Math.round(t.bottom), toastH: Math.round(t.height), pad: getComputedStyle(document.body).paddingBottom };
  });
  check('DS-3b 하위 화면 — 아래 고정 줄은 창 바닥 · 가로 전체(0–560) · Toast는 그 위 12 · 본문 아래 여백 = 12 + 줄 높이 + Toast 높이 + 12', tp.barL === 0 && tp.barR === 560 && tp.barB === 510 - AB && Math.abs(tp.barTop - 12 - tp.toastBottom) <= 1 && tp.pad === `${12 + tp.barH + tp.toastH + 12 + AB}px`, JSON.stringify(tp));
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(80);
  const te = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#bindTree [role="row"]')];
    const last = rows.at(-1).getBoundingClientRect();
    const t = document.querySelector('#toastHost .ds-toast').getBoundingClientRect();
    const bar = document.getElementById('bindFoot').getBoundingClientRect();
    return { lastBottom: Math.round(last.bottom), toastTop: Math.round(t.top), toastBottom: Math.round(t.bottom), barTop: Math.round(bar.top) };
  });
  check('DS-3b 하위 화면 끝까지 스크롤 — 마지막 목록 줄이 Toast 위 · Toast는 줄 위 12', te.lastBottom <= te.toastTop && Math.abs(te.barTop - 12 - te.toastBottom) <= 1, JSON.stringify(te));
  const area = await p.evaluate(() => {
    const tabs = document.querySelector('.tabs').getBoundingClientRect();
    return { contentH: Math.round(510 - tabs.bottom - 24) };
  });
  console.log(`  · §8 실측: 탭 내용 영역 ${area.contentH}px (탭 바 아래 · 상태 줄 24px 제외, 선택 표시줄 없음)`);
  await p.close();
}
/* 11 — 연결 화면(IA v4 §4.2 · PR B.2) */
/* B.2 — 연결 화면 ⑦: 자동 찾기 + 텍스트 스타일 미리보기 · 카드 1 숫자 · 줄 · 스위치 · 스타일 먼저 · 건너뜀 칩 · 연결 · 첫 화면 복귀 */
{
  const p = await open(560, 'select');
  await openSel(p);
  const a = await sent(p, 'APPLY');
  const ts = await sent(p, 'PREVIEW_TEXT_STYLES');
  check('B2 선택 → 찾기 1번 + 텍스트 스타일 미리보기 1번(같은 차례 · 기준 nodeIds)', a.length === 1 && ts.length === 1 && ts[0].reqId === a[0].reqId && ts[0].nodeIds?.[0] === 's0' && a[0].preview === true);
  check('B2 텍스트 스타일 미리보기는 조용한 읽기(진행 줄 없음)', !(await visible(p, '#applyProgress')));
  await recv(p, { ...preview(a[0].reqId), candidates: B2_CANDS, counts: { styled: { color: 1 }, hidden: { gap: 2 } }, reasons: { styled: 1, hidden: 2 }, skips: [{ nodeId: 'h1', name: 'Hidden', reason: 'hidden', field: 'itemSpacing' }, { nodeId: 'h2', name: 'Hidden2', reason: 'hidden', field: 'paddingLeft' }] });
  check('B2 찾기 응답만 오면 아직 "읽는 중"(텍스트 스타일 기다림)', (await p.textContent('#selCards')).includes('Reading selection…'));
  await recv(p, tsPrev(a[0].reqId, B2_TS, { noStyle: 3 }));
  const card = await p.textContent('#selCards');
  // m = 변수 줄 5곳(t1 글자 크기 뺌) + 스타일 2곳 = 7, n = 0 → [7곳 연결](연결 화면으로)
  check('B2 카드 1 — 스타일 먼저(한 자리 한 번) · "연결할 곳 7곳" · [7곳 연결] · 텍스트 스타일 종류', (await p.textContent('#selCards .sel-card .t')) === '7 spots to connect' && card.includes('Spacing 2 · Radius 1 · Color 1 · Typography 1 · Text Style 2') && !card.includes('to create') && !card.includes('Gap') && (await p.textContent('[data-k="todo-link"]')) === 'Connect 7 spots', card);
  await p.click('[data-k="todo-link"]');
  check('B2 [7곳 연결] → 연결 화면 · 다시 찾지 않음', (await visible(p, '#subHead')) && (await sent(p, 'APPLY')).length === 1);
  check('B2 들어오면 포커스는 트리 첫 줄(첫 종류 머리)', await p.evaluate(() => document.activeElement === document.querySelector('#bindTree [data-tkey]')));
  check('B2 머리 "← 연결" · 오른쪽 "Card · 연결할 곳 7곳"(이름 · 꼬리 두 span)', (await p.textContent('#subTitle')) === 'Connect' && (await p.textContent('#subRight')) === 'Card · 7 spots to connect' && (await p.textContent('#subRight .sub-right-name')) === 'Card', await p.textContent('#subRight'));
  const list = await bindList(p);
  check('B2 종류 머리(카드 1 순서) · (변수, 종류) 줄 · 텍스트 스타일 머리 맨 끝',
    JSON.stringify(list) === JSON.stringify(['Spacing 2 spots', ['spacing/8', '2 spots', true], 'Radius 1 spot', ['spacing/8', '1 spot', true], 'Color 1 spot', ['color/text/default', '1 spot', true], 'Typography 1 spot', ['font/size/16', '1 spot', true], 'Text Style 2 spots', ['body/medium', '2 spots', true]]),
    JSON.stringify(list));
  check('B2 [7곳 연결] 주 버튼 · 단계 표시 · [찾기] · 필터 없음', (await named(p, '#btnApplyConfirm', 'Connect 7 spots')) && !(await locked(p, '#btnApplyConfirm')) && (await p.$('#bindSteps')) === null && (await p.$('#btnApply')) === null && (await p.$('#bindFilter')) === null);
  check('B2 줄 옅은 칸 — 종류 표시(● · #) 없음(종류는 왼쪽 동그라미 · 표시 — TR-D3)', (await p.$$eval('#bindTree .tr-row .vchip .bv-mark', (e) => e.length)) === 0 && (await p.$$eval('#bindTree .tr-row .vchip .al', (e) => e.length > 0 && e.every((a) => !/[●#T] /.test(a.textContent.replace(/^→ /, ''))))));
  check('B2 목록 treegrid · 접근성 이름 · 머리 줄 = 이름 · 개수 · 스위치만(미리보기 없음)', (await p.getAttribute('#bindTree', 'role')) === 'treegrid' && (await p.getAttribute('#bindTree', 'aria-label')) === 'Variables to connect' && (await p.$$eval('#bindTree .tr-head', (e) => e.every((h) => !h.querySelector('.bv-chip, .vchip') && !!h.querySelector('.bv-switch')))));
  // 스위치 — 줄 단위
  check('TR-D1 트리 머리 줄 — 띠 없음(배경 투명 · .tr-group 없음) · 위 1px 선(첫 머리 0) · 이름 12px 700(DK-D4) --text-2', (await p.$$eval('#bindTree .tr-head', (e) => e.length > 1 && e.every((h, i) => { const cs = getComputedStyle(h); const n = getComputedStyle(h.querySelector('.tr-name')); return !h.classList.contains('tr-group') && cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.borderTopWidth === (i === 0 ? '0px' : '1px') && n.fontSize === '12px' && n.fontWeight === '700' && n.color === 'rgb(179, 179, 179)'; }))));
  await p.hover('#bindTree .tr-row >> nth=0');
  const trHover = await p.$eval('#bindTree .tr-row', (e) => getComputedStyle(e).backgroundColor);
  await p.hover('#bindTree .tr-head >> nth=0');
  const headHover = await p.$eval('#bindTree .tr-head', (e) => getComputedStyle(e).backgroundColor);
  check('B.12 마우스 올림 띠 — 트리 줄은 interactive-hover #444(B.145) · 머리 줄은 그대로(투명 — TR-D1)', trHover === 'rgb(68, 68, 68)' && headHover === 'rgba(0, 0, 0, 0)', `${trHover} / ${headHover}`);
  await p.mouse.move(0, 0);
  await p.click('#bindTree .tr-row >> nth=1 >> .bv-switch'); // 반경 줄
  check('B2 반경 줄만 끔 → 간격 줄은 켠 채 · [6곳 연결]', JSON.stringify((await bindList(p)).filter(Array.isArray).map((x) => x[2])) === JSON.stringify([true, false, true, true, true]) && (await named(p, '#btnApplyConfirm', 'Connect 6 spots')));
  // 스타일 줄을 끄면 t1 글자 크기가 글자 변수 후보로 되돌아온다
  await p.click('#bindTree .tr[data-tkey="ts:S:body"] .bv-switch');
  const l2 = await bindList(p);
  check('B2 스타일 줄 끔 → 글자 줄 2곳(되돌림) · Typography 머리 2곳 · [5곳 연결]', l2.includes('Typography 2 spots') && JSON.stringify(l2.find((x) => Array.isArray(x) && x[0] === 'font/size/16')) === JSON.stringify(['font/size/16', '2 spots', true]) && (await named(p, '#btnApplyConfirm', 'Connect 5 spots')), JSON.stringify(l2));
  check('B2 스타일 줄을 꺼도 포커스는 그 줄', (await p.evaluate(() => document.activeElement?.closest('[data-tkey]')?.dataset.tkey)) === 'ts:S:body');
  await p.click('#bindTree .tr[data-tkey="ts:S:body"] .bv-switch');
  // 모두 끄기 → 잠금 사유, 모두 켜기
  await p.click('#bindAllOff');
  check('B2 모두 끄기 뒤 포커스는 링크', (await p.evaluate(() => document.activeElement?.id)) === 'bindAllOff');
  const offLocked = await locked(p, '#btnApplyConfirm');
  const offMsg = await lockMsg(p, '#btnApplyConfirm');
  check('B2 모두 끄기(스타일 줄 포함) → [연결] 잠금 · 사유', offLocked && offMsg === 'Turn on a variable to connect', `${offLocked} ${offMsg}`);
  await p.click('#bindAllOn');
  check('B2 모두 켜기 → [7곳 연결]', (await named(p, '#btnApplyConfirm', 'Connect 7 spots')) && (await bindList(p)).filter(Array.isArray).every((x) => x[2]));
  // 키보드 — 정지점 1개 · ↓ · Space
  check('B2 트리 정지점 1개 · 스위치는 tabIndex -1', (await p.$$eval('#bindTree [data-tkey]', (e) => e.filter((x) => x.tabIndex === 0).length)) === 1 && (await p.$$eval('#bindTree .bv-switch', (e) => e.every((x) => x.tabIndex === -1))));
  await p.focus('#bindTree [data-tkey]');
  for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Space');
  check('B2 ↓×3 → 반경 줄 · Space → 끔', JSON.stringify((await bindList(p)).filter(Array.isArray).map((x) => x[2])) === JSON.stringify([true, false, true, true, true]));
  await p.keyboard.press('Space');
  // B.32 ⑪ 연결 화면 — 마우스로 줄을 누른 뒤 Space는 바뀌지 않고, ↓로 간 뒤 Space는 바뀜 · 되풀이 Space는 바뀌지 않음
  {
    const s0 = await swStates(p, '#bindTree');
    await p.click('#bindTree .tr-row >> nth=1', { position: { x: 4, y: 8 } });
    await p.keyboard.press('Space');
    const s1 = await swStates(p, '#bindTree');
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('ArrowUp');
    await p.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true, cancelable: true })));
    const s2 = await swStates(p, '#bindTree');
    await p.keyboard.press('Space');
    const s3 = await swStates(p, '#bindTree');
    await p.keyboard.press('Space');
    check('B.32 ⑪ 연결 트리 — 마우스 클릭 뒤 Space 그대로 · 되풀이 Space 그대로 · ↓↑ 뒤 Space 바뀜', s1 === s0 && s2 === s0 && s3 !== s0 && (await swStates(p, '#bindTree')) === s0, JSON.stringify([s0, s1, s2, s3]));
    await p.focus('#bindTree [data-tkey]');
    for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowDown');
  }
  await p.keyboard.press('ArrowUp'); // 반경 머리
  await p.keyboard.press('ArrowLeft');
  check('B2 머리에서 ← → 접힘(줄 숨김) · → 펼침', (await p.getAttribute('#bindTree [data-tkey="kind:radius"]', 'aria-expanded')) === 'false' && (await bindList(p)).filter(Array.isArray).length === 4);
  await p.keyboard.press('ArrowRight');
  await p.click('#bindTree [data-tkey="kind:gap"] .bv-switch');
  check('B2 머리 스위치 → 그 종류 줄 모두 끔', JSON.stringify((await bindList(p)).filter(Array.isArray).map((x) => x[2])) === JSON.stringify([false, true, true, true, true]) && (await p.getAttribute('#bindTree [data-tkey="kind:gap"] .bv-switch', 'aria-checked')) === 'false');
  await p.click('#bindTree [data-tkey="kind:gap"] .bv-switch');
  // 건너뜀 칩(SK-1) — 손볼 곳이 없으면 칩이 없다: 스타일 사용 중 · 숨긴 레이어 · 같은 스타일 없음(그대로 둬도 되는 곳 사유)은 보이지 않는다
  check('SK-1 B2 손볼 곳 0 · 그대로 둬도 되는 곳 사유만 → 칩 · 목록 없음(전의 "건너뛴 곳 ▸" 없음)', !(await visible(p, '#bindBadges')) && !(await visible(p, '#bindSkips')) && (await p.$$eval('#bindSkips .skip-row', (e) => e.length)) === 0, await p.textContent('#bindSkipToggle'));
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b2-bind.png` : '/dev/null' }).catch(() => {});
  // 연결 — 변수 자리 + 켠 스타일 줄을 한 번에
  await p.click('#btnApplyConfirm');
  const req = (await sent(p, 'APPLY_SELECTED')).at(-1);
  check('B2 연결 요청 — 변수 5곳(t1 글자 크기 없음) + textStyles 1줄', req?.items?.length === 5 && !req.items.some((i) => i.nodeId === 't1') && JSON.stringify(req.textStyles) === JSON.stringify([{ styleId: 'S:body', nodeIds: ['t1', 't2'] }]), JSON.stringify(req));
  check('B2 연결 중 — 진행 줄 · 아래 버튼 숨김 · [취소] 없음', (await visible(p, '#applyProgress')) && !(await visible(p, '#bindFoot')) && !(await visible(p, '#btnApplyCancel')));
  await recv(p, { type: 'PROGRESS', op: 'link', done: 3, total: 5 });
  check('B2 연결 중… 3 / 5', (await p.textContent('#applyProgressText')).includes('3 / 5'), await p.textContent('#applyProgressText'));
  const a0 = (await sent(p, 'APPLY')).length;
  await recv(p, { type: 'APPLY_RESULT', bound: 4, skipped: 1, reasons: { 'already-bound': 1 }, skips: [], reqId: req.reqId, textStylesApplied: 2, textStylesSkipped: 0 });
  await p.waitForTimeout(400);
  check('B2 연결 끝 → 첫 화면 · success Toast "6곳 연결 · 건너뜀 1곳 · ⌘Z로 되돌리기"(🔗 없음 — DS-3b)', (await visible(p, '#selHome')) && (await toastText(p)) === 'Connected 6 spots · 1 skipped · ⌘Z to undo' && (await toastTone(p)) === 'success', await toastText(p));
  check('B2 연결 끝 → 카드 다시 읽음(찾기 1번 더)', (await sent(p, 'APPLY')).length === a0 + 1, `${(await sent(p, 'APPLY')).length - a0}`);
  await p.close();
}
{
  // 기준이 같으면 끈 스위치 이어받기(조용한 재계산) · 후보 0 · 취소 · 오류
  const p = await open(560, 'select');
  await openSel(p);
  await found(p, { candidates: B2_CANDS.slice(0, 3) });
  await p.click('[data-k="todo-link"]');
  await p.click('#bindTree .tr-row >> nth=1 >> .bv-switch'); // 반경 줄 끔
  await reenter(p);
  await recv(p, PREREQ);
  await p.waitForTimeout(500);
  check('B2 창 다시 들어옴 → 조용히 다시 찾기(진행 줄 없음)', (await sent(p, 'APPLY')).length === 2 && (await sent(p, 'PREVIEW_TEXT_STYLES')).length === 2 && !(await visible(p, '#applyProgress')));
  await found(p, { candidates: [...B2_CANDS.slice(0, 3), cand('n3', 'topLeftRadius', 'sp8', 'spacing/8')] });
  check('B2 같은 (변수, 종류) 줄은 꺼진 채 이어받음 · 알림', JSON.stringify((await bindList(p)).filter(Array.isArray)) === JSON.stringify([['spacing/8', '2 spots', true], ['spacing/8', '2 spots', false]]) && (await toastText(p)).includes('1 added'), JSON.stringify(await bindList(p)));
  // 후보 0
  await reenter(p);
  await recv(p, PREREQ);
  await p.waitForTimeout(500);
  await found(p, { candidates: [], counts: { 'no-match': { color: 2 } }, make: [mkv('color', '#111111', { [FILL_G]: 2 })] });
  check('B2 후보 0 · 새로 만들 값 있음(n > 0) → "연결할 수 있는 값이 없어요" + [변수 만들기 →] · 머리는 이름만(m = 0)', (await emptyText(p)) === 'No values to connect' && (await p.textContent('#bindEmpty')).includes('Create variables →') && (await locked(p, '#btnApplyConfirm')) && (await p.textContent('#subRight')) === 'Card', await p.textContent('#subRight'));
  // 후보 없는 글자 자리만 남음(no-match는 있지만 make 없음 — SC-D32 ⑥) → 모두 연결된 모습
  await reenter(p);
  await recv(p, PREREQ);
  await p.waitForTimeout(500);
  await found(p, { candidates: [], counts: { 'no-match': { text: 3 } }, reasons: { 'no-match': 3 } });
  check('B2 후보 0 · 글자 no-match만(m = n = 0) → "✓ 찾은 값은 모두 연결돼 있어요"([변수 만들기 →] 없음)', (await emptyText(p)) === '✓ All found values are connected' && !(await p.textContent('#bindEmpty')).includes('Create variables'), await p.textContent('#bindEmpty'));
  await p.close();
}
{
  // [읽기]로 시작한 찾기 — 진행률 · 취소 → "읽기를 취소했어요 · [다시 읽기]"
  const p = await open(560, 'select');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 400 });
  await p.waitForTimeout(450);
  check('B2 큰 선택 → 자동으로 찾지 않음', (await sent(p, 'APPLY')).length === 0 && (await sent(p, 'PREVIEW_TEXT_STYLES')).length === 0);
  await p.click('#selCards button');
  check('B2 [읽기] → 찾기 + 텍스트 스타일 미리보기 · 진행 줄', (await sent(p, 'APPLY')).length === 1 && (await sent(p, 'PREVIEW_TEXT_STYLES')).length === 1);
  await recv(p, { type: 'APPLY_RESULT', preview: true, cancelled: true, bound: 0, skipped: 0, reasons: {}, reqId: await lastReq(p, 'APPLY') });
  check('B2 취소 → "읽기를 취소했어요" + [다시 읽기]', (await toastText(p)) === 'Reading canceled' && (await toastAct(p)).includes('Read again'), await toastText(p));
  await p.close();
}
{
  // B.16 연결 화면 묶음(R9-D1 남은 것 · 큰 선택 상태 · 돌아올 때) — 카드 1 4′ · 찾기 실패 · 미룬 사용자 읽기 · 연결 화면 큰 선택 · 취소 · [기준 바꾸기] · 잠금 사유
  const p = await open(560, 'select');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 400, ids: ['b1'] });
  await p.waitForTimeout(450);
  const card1 = () => p.evaluate(() => { const c = document.querySelector('#selCards .sel-card'); return { t: c?.querySelector('.t')?.textContent ?? '', b: c?.querySelector('[data-k="read"]')?.textContent ?? '' }; });
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  const su = (await sent(p, 'SCAN_USAGE')).at(-1);
  await recv(p, usageResult(su.reqId, {}, { deleted: { count: 4, nodeIds: ['x'] } }));
  await recv(p, { type: 'APPLY_RESULT', preview: true, cancelled: true, bound: 0, skipped: 0, reasons: {}, reqId: await lastReq(p, 'APPLY') });
  await p.waitForTimeout(30);
  let c1 = await card1();
  check('B.16 취소 → 카드 1 자리 "읽기를 취소했어요 · [다시 읽기]"(쓰는 변수 결과가 와도 "읽는 중"에 멈추지 않음) · 카드 3은 그대로', c1.t === 'Reading canceled' && c1.b === 'Read again' && (await p.textContent('#selCards')).includes('4 spots connected to deleted variables'), JSON.stringify(c1));
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, 'b16-home-cancelled.png') });
  check('B.16 취소 글은 #applyStatus에 띄우지 않음(알림만)', (await p.textContent('#applyStatus')).trim() === '' && (await toastText(p)) === 'Reading canceled', await p.textContent('#applyStatus'));
  // 미룬 사용자 읽기 — 다른 작업(연결 풀기) 중에 누른 [다시 읽기]는 그 작업이 끝난 뒤 사용자 찾기로
  await p.click('[data-k="unbind"]');
  const nAp = await count(p, 'APPLY');
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  c1 = await card1();
  check('B.16 다른 작업 중 [다시 읽기] → 미룸(찾기 안 보냄) · 카드 1은 읽는 중 모습(4′ 아님)', (await count(p, 'APPLY')) === nAp && c1.t !== 'Reading canceled' && !(await p.textContent('#selCards')).includes('Selection is large'), JSON.stringify(c1));
  const ub = (await sent(p, 'UNBIND_DELETED')).at(-1);
  await recv(p, { type: 'DELETED_UNBOUND', reqId: ub.reqId, unbound: 4, failed: 0, failReasons: {} });
  await p.waitForTimeout(40);
  check('B.16 작업이 끝나면 미룬 [다시 읽기]를 사용자 찾기로 한 번 보냄(300개 규칙 없이)', (await count(p, 'APPLY')) === nAp + 1, `${await count(p, 'APPLY')} / ${nAp}`);
  // 찾기 실패 → "선택을 읽지 못했어요 · [다시 읽기]" · 옛 찾기의 오류는 거름
  const apF = await lastReq(p, 'APPLY');
  await recv(p, { type: 'ERROR', op: 'APPLY', reqId: apF, message: 'boom' });
  await p.waitForTimeout(30);
  c1 = await card1();
  check('B.16 찾기 실패 → 카드 1 자리 "선택을 읽지 못했어요 · [다시 읽기]"', c1.t === 'Couldn\'t read the selection' && c1.b === 'Read again', JSON.stringify(c1));
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, 'b16-home-failed.png') });
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  const apG = await lastReq(p, 'APPLY');
  await recv(p, { type: 'ERROR', op: 'APPLY', reqId: apF, message: 'old' });
  await p.waitForTimeout(30);
  c1 = await card1();
  check('B.16 [다시 읽기] → 새 찾기 · 늦게 온 옛 찾기 오류는 무시(실패 모습 아님)', apG !== apF && c1.t !== 'Couldn\'t read the selection', JSON.stringify(c1));
  // 창에 다시 들어옴은 4′를 끝냄 → 끝까지 읽지 않은 큰 기준이면 상태 3
  await recv(p, { type: 'APPLY_RESULT', preview: true, cancelled: true, bound: 0, skipped: 0, reasons: {}, reqId: apG });
  await p.waitForTimeout(30);
  check('B.16 다시 취소 → 4′', (await card1()).t === 'Reading canceled');
  await recv(p, PREREQ); // 작업 직후 보낸 준비 상태 응답 — 응답 전에는 창 다시 들어옴이 보류된다
  await reenter(p);
  await p.waitForTimeout(500);
  c1 = await card1();
  check('B.16 창에 다시 들어옴 → 4′ 끝 · 상태 3 "선택이 커서 자동으로 읽지 않아요 · [읽기]"(R11-D2)', c1.t === 'Selection is large, so it isn\'t read automatically' && c1.b === 'Scan', JSON.stringify(c1));
  // 만들기 · 이름 정리 화면 잠금 사유 — 큰 선택
  await goSub(p, 'make');
  await p.waitForTimeout(40);
  check('B.16 만들기 화면 [변수 만들기] 잠금 사유 = 큰 선택 글', (await lockMsg(p, '#btnMakeRun')) === 'Selection is large, so it isn\'t read automatically', await toastText(p));
  await p.keyboard.press('Escape');
  await goSub(p, 'rename');
  await p.waitForTimeout(40);
  check('B.16 이름 정리 화면 [이름 바꾸기] 잠금 사유 = 큰 선택 글', (await lockMsg(p, '#btnRename')) === 'Selection is large, so it isn\'t read automatically', await toastText(p));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(40);
  // 끝까지 읽은 기준 → [기준 바꾸기]로 다른 큰 기준 → 연결 화면은 이전 목록 없이 "큰 선택"
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  await found(p);
  await p.waitForTimeout(30);
  check('B.16 [읽기] 끝 → 카드 1 숫자', (await card1()).t === '2 spots to connect', JSON.stringify(await card1()));
  await recv(p, { ...sel(1, 0), scanned: 500, ids: ['b2'], selfSelect: true });
  await p.waitForTimeout(30);
  await p.click('[data-k="rebase"]');
  await p.waitForTimeout(450);
  const nAp2 = await count(p, 'APPLY');
  await goSub(p, 'bind');
  await p.waitForTimeout(40);
  check('B.16 [기준 바꾸기] 뒤 연결 화면 — 이전 기준의 줄 없음 · "선택이 커서 자동으로 읽지 않아요 · [읽기]" · 찾기 안 보냄', (await bindList(p)).length === 0 && (await emptyText(p)) === 'Selection is large, so it isn\'t read automatically' && (await p.textContent('#bindEmpty button')) === 'Scan' && (await count(p, 'APPLY')) === nAp2, `${JSON.stringify(await bindList(p))} / ${await emptyText(p)}`);
  check('B.16 연결 화면 큰 선택 — 포커스 [읽기] · [연결] 잠금 사유 = 큰 선택 글', (await p.evaluate(() => document.activeElement?.closest('#bindEmpty') != null)) && (await locked(p, '#btnApplyConfirm')) && (await lockMsg(p, '#btnApplyConfirm')) === 'Selection is large, so it isn\'t read automatically', await toastText(p));
  // 연결 화면 [읽기] → [취소] → 목록 자리 "읽기를 취소했어요 · [다시 읽기]"
  await p.click('#bindEmpty button');
  await p.waitForTimeout(30);
  check('B.16 연결 화면 [읽기] → 사용자 찾기', (await count(p, 'APPLY')) === nAp2 + 1);
  await recv(p, { type: 'APPLY_RESULT', preview: true, cancelled: true, bound: 0, skipped: 0, reasons: {}, reqId: await lastReq(p, 'APPLY') });
  await p.waitForTimeout(30);
  check('B.16 연결 화면 취소 → 목록 자리 "읽기를 취소했어요 · [다시 읽기]" · #applyStatus 비움 · [연결] 잠금 사유 = 취소 글', (await emptyText(p)) === 'Reading canceled' && (await p.textContent('#bindEmpty button')) === 'Read again' && (await p.textContent('#applyStatus')).trim() === '' && (await lockMsg(p, '#btnApplyConfirm')) === 'Reading canceled', `${await emptyText(p)} / ${await p.textContent('#applyStatus')}`);
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, 'b16-bind-cancelled.png') });
  // 창에 다시 들어옴 → 취소 끝 → 다시 "큰 선택"
  await recv(p, PREREQ);
  await reenter(p);
  await p.waitForTimeout(2500); // 다시 읽기 사이 최소 간격 2초
  check('B.16 연결 화면 창에 다시 들어옴 → 취소 모습 끝 · "큰 선택"', (await emptyText(p)) === 'Selection is large, so it isn\'t read automatically', await emptyText(p));
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, 'b16-bind-big.png') });
  // [다시 읽기]로 끝까지 읽으면 목록 · ←로 나갔다 들어와도 결과 그대로
  await p.click('#bindEmpty button');
  await p.waitForTimeout(30);
  await found(p);
  await p.waitForTimeout(30);
  check('B.16 연결 화면 [읽기] 끝 → 목록', (await bindList(p)).length > 0, JSON.stringify(await bindList(p)));
  await p.close();
}
{
  // B.16 — 작은 선택: 연결 화면에 결과 없이 들어오면 조용히 찾는다 · 연결이 끝났을 때 다른 탭이면 하위 화면은 첫 화면으로
  const p = await open(560, 'select');
  await openSel(p);
  const nAp = await count(p, 'APPLY');
  // 자동 찾기 응답 전에 선택이 바뀌어 결과가 없음 → 연결 화면에 들어오면 찾기
  await recv(p, { ...sel(1, 0), ids: ['z9'] });
  await goSub(p, 'bind');
  await p.waitForTimeout(40);
  check('B.16 결과 없이 연결 화면에 들어옴 → 조용히 찾기(진행 줄 없음)', (await count(p, 'APPLY')) === nAp + 1 && !(await visible(p, '#applyProgress')), `${await count(p, 'APPLY')} / ${nAp}`);
  await found(p);
  await p.waitForTimeout(30);
  await p.click('#btnApplyConfirm');
  await p.waitForTimeout(20);
  const as = (await sent(p, 'APPLY_SELECTED')).at(-1);
  await p.click('#tabbtn-variables');
  await recv(p, { type: 'APPLY_RESULT', bound: 2, skipped: 0, reasons: {}, reqId: as.reqId });
  await p.waitForTimeout(30);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.16 연결이 다른 탭에서 끝남 → 선택 탭에 돌아오면 첫 화면', (await visible(p, '#selHome')) && !(await visible(p, '#subHead')));
  await p.close();
}
{
  // B.16 연결 화면 포커스(§4.2 "포커스") — 찾는 중에 들어오면 결과가 그려질 때 그 모습의 첫 컨트롤 · 그 사이 옮긴 포커스는 그대로 · 후보 0 [변수 만들기 →] · 찾기 실패 [다시 시도]
  const act = (p) => p.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.closest('[data-tkey]')?.dataset.tkey || a.className || a.tagName) + '|' + (a.textContent ?? '').trim().slice(0, 20) : ''; });
  const enter = async () => { const p = await open(560, 'select'); await openSel(p); await goSub(p, 'bind'); await p.waitForTimeout(30); return p; };
  {
    const p = await enter();
    await found(p);
    await p.waitForTimeout(30);
    check('B.16 포커스 — 찾는 중에 들어옴 → 결과가 그려지면 트리 첫 줄', await p.evaluate(() => document.activeElement === document.querySelector('#bindTree [data-tkey]')), await act(p));
    await p.close();
  }
  {
    const p = await enter();
    await p.focus('#btnSubBack');
    await found(p);
    await p.waitForTimeout(30);
    check('B.16 포커스 — 찾는 동안 사용자가 ←로 옮김 → 결과가 와도 ← 그대로', (await p.evaluate(() => document.activeElement?.id)) === 'btnSubBack', await act(p));
    await p.close();
  }
  {
    const p = await enter();
    await found(p, { candidates: [], counts: { 'no-match': { color: 2 } }, make: [mkv('color', '#111111', { [FILL_G]: 2 })] });
    await p.waitForTimeout(30);
    check('B.16 포커스 — 찾는 중에 들어옴 → 후보 0이면 [변수 만들기 →]', await p.evaluate(() => { const a = document.activeElement; return !!a && a.closest('#bindEmpty') != null && a.tagName === 'BUTTON'; }), await act(p));
    await p.close();
  }
  {
    const p = await enter();
    await recv(p, { type: 'ERROR', op: 'APPLY', reqId: await lastReq(p, 'APPLY'), message: 'boom' });
    await p.waitForTimeout(30);
    check('B.16 포커스 — 찾는 중에 들어옴 → 찾기 실패면 [다시 시도]', await p.evaluate(() => { const a = document.activeElement; return !!a && a.classList.contains('retry-btn') && a.closest('#applyStatus') != null; }), await act(p));
    await p.close();
  }
  {
    // 결과가 있는 채 트리 줄에 포커스 → 같은 기준을 다시 읽다 실패(목록을 지움) → [다시 시도]. 남은 요소(←)에 있었으면 그대로.
    const p = await enter();
    await found(p);
    await p.waitForTimeout(30);
    const ap1 = await lastReq(p, 'APPLY');
    await p.focus('#bindTree [data-tkey]');
    await recv(p, PREREQ);
    await reenter(p);
    await p.waitForTimeout(2500); // 다시 읽기 사이 최소 간격 2초
    const ap2 = await lastReq(p, 'APPLY');
    check('B.16 포커스 — (준비) 창에 다시 들어옴 → 같은 기준 조용한 다시 읽기', ap2 !== ap1, `${ap1} / ${ap2}`);
    await p.focus('#bindTree [data-tkey]');
    await recv(p, { type: 'ERROR', op: 'APPLY', reqId: ap2, message: 'boom' });
    await p.waitForTimeout(30);
    check('B.16 포커스 — 트리 줄에 있다가 다시 읽기 실패로 목록이 지워짐 → [다시 시도]', await p.evaluate(() => document.activeElement?.classList.contains('retry-btn') === true), await act(p));
    await p.close();
  }
}
{
  // S2-P9 — "계층으로 쓸 컬렉션이 없어요"(noTier) 모습은 없다: 로컬 변수가 1개 이상이면(계층으로 판정되지 않는 컬렉션뿐이어도) 늘 찾기를 보내고 카드 1을 그린다
  const p = await open(560, 'select');
  await openSel(p, { ...PREREQ, tierVars: 0, otherVars: 3 });
  check('S2-P9 계층 밖 변수뿐(tierVars 0 · otherVars 3) → 변수 찾기를 보낸다 + 텍스트 스타일 미리보기', (await sent(p, 'APPLY')).length === 1 && (await sent(p, 'PREVIEW_TEXT_STYLES')).length === 1);
  await found(p, {}, B2_TS, { hasStyle: 1 });
  const card = await p.textContent('#selCards');
  check('S2-P9 카드 1은 보통 모습 — "연결할 곳 4곳" · "Spacing 2 · Text Style 2" · [4곳 연결] · noTier 글 없음', (await p.textContent('#selCards .sel-card .t')) === '4 spots to connect' && card.includes('Spacing 2 · Text Style 2') && !card.includes('계층으로 쓸') && (await p.textContent('[data-k="todo-link"]')) === 'Connect 4 spots', card);
  await p.click('[data-k="todo-link"]');
  check('S2-P9 연결 화면도 보통 모습 — 머리 "Card · 연결할 곳 4곳" · 변수 줄 + 스타일 줄', (await p.textContent('#subRight')) === 'Card · 4 spots to connect' && JSON.stringify(await bindList(p)) === JSON.stringify(['Spacing 2 spots', ['spacing/8', '2 spots', true], 'Text Style 2 spots', ['body/medium', '2 spots', true]]), JSON.stringify(await bindList(p)));
  await p.close();
}
{
  // 텍스트 스타일만 모습(§4.2) — 로컬 변수 0개일 때만(S2-P9). 변수 찾기는 보낸다(새로 만들 값) · 만들기 카드 안에 [{t}곳 연결] · 연결 화면은 스타일 줄만
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await recv(p, sel(1, 0));
  await p.waitForTimeout(450);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
  check('B2 로컬 변수 0개 → 변수 찾기 + 텍스트 스타일 미리보기', (await sent(p, 'APPLY')).length === 1 && (await sent(p, 'PREVIEW_TEXT_STYLES')).length === 1);
  await found(p, { candidates: [], bound: 0 }, B2_TS, { hasStyle: 1 });
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  if (ex) await recv(p, { type: 'EXTRACT_RESULT', tokens: [], warnings: [], selection: 1, reqId: ex.reqId });
  await p.waitForTimeout(40);
  check('B2 로컬 변수 0개 카드 안에 "Text Style 2곳" + [2곳 연결]', (await p.textContent('#selCards')).includes('2 text style spots') && (await p.textContent('[data-k="todo-link"]')) === 'Connect 2 spots', await p.textContent('#selCards'));
  check('B11 로컬 변수 0개 카드 — [변수 만들기 →] 없음 · [2곳 연결]은 주 버튼', (await p.$('#selCards [data-k="make"]')) === null && (await p.$eval('[data-k="todo-link"]', (b) => b.classList.contains('primary'))));
  await p.click('[data-k="todo-link"]');
  check('B2 텍스트 스타일만 — 머리 오른쪽 "Card · Text Style 2곳" · 줄은 스타일 줄만 · [2곳 연결]', (await p.textContent('#subRight')) === 'Card · 2 text style spots' && JSON.stringify(await bindList(p)) === JSON.stringify(['Text Style 2 spots', ['body/medium', '2 spots', true]]) && (await named(p, '#btnApplyConfirm', 'Connect 2 spots')), await p.textContent('#subRight'));
  check('SK-1 B2 텍스트 스타일만 — 칩 · 목록 없음(텍스트 스타일 사유 "이미 스타일 있음"은 보이지 않는다)', !(await visible(p, '#bindBadges')) && !(await visible(p, '#bindSkips')) && (await p.$$eval('#bindSkips .skip-row', (e) => e.length)) === 0, await p.textContent('#bindSkips'));
  await p.click('#btnApplyConfirm');
  const req = (await sent(p, 'APPLY_SELECTED')).at(-1);
  check('B2 텍스트 스타일만 연결 — items 0 · textStyles 1줄', req?.items?.length === 0 && req.textStyles?.length === 1);
  await p.close();
}
{
  // 찾기 오류 → 읽는 중에 멈추지 않음 · [다시 시도]는 찾기 / 텍스트 스타일 미리보기 오류는 변수 연결을 막지 않음
  const p = await open(560, 'select');
  await openSel(p);
  const id = await lastReq(p, 'APPLY');
  await recv(p, { ...preview(id), candidates: B2_CANDS.slice(0, 2) });
  await recv(p, { type: 'ERROR', op: 'PREVIEW_TEXT_STYLES', reqId: id - 1, message: 'old' });
  await p.waitForTimeout(20);
  check('B.73 늦게 온 다른 차례의 텍스트 스타일 오류 → 찾기를 끝내지 않음(아직 읽는 중)', (await p.$('[data-k="todo-link"]')) === null, await p.textContent('#selCards'));
  await recv(p, { type: 'ERROR', op: 'PREVIEW_TEXT_STYLES', reqId: id, message: 'boom' });
  check('B2 텍스트 스타일 미리보기 오류 → 변수 줄로 그림 · [2곳 연결]', (await p.textContent('[data-k="todo-link"]')) === 'Connect 2 spots');
  check('B.73 로컬 변수 1개 이상 — 알림 · 오류 띠 · 실패 줄 없음', (await toastText(p)) === '' && (await p.$('#applyStatus .ux.danger')) === null && !(await p.textContent('#selCards')).includes('Couldn\'t read text styles'), await toastText(p));
  await p.close();
}
{
  // B.73 — 로컬 변수 0개 텍스트 스타일 미리보기 실패: 첫 화면 실패 줄 · 연결 화면 찾기 실패 모습 · 다시 읽기
  const FAIL = 'Couldn\'t read text styles';
  const act = (p) => p.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.className || a.tagName) + '|' + (a.textContent ?? '').trim().slice(0, 20) : ''; });
  const setup0 = async (p, { lib = false } = {}) => {
    await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
    await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
    await p.waitForTimeout(450);
    const libraryVars = lib ? [{ id: 'L1', name: 'core/blue/500', collection: 'Core', type: 'COLOR', value: { kind: 'color', hex: '#3366FF' }, aliasTargets: [] }] : [];
    await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, lib ? { L1: { places: 2, layers: 1 } } : {}, { libraryVars }));
    await p.waitForTimeout(40);
  };
  const failNow = async (p) => {
    const id = await lastReq(p, 'APPLY');
    await recv(p, { type: 'ERROR', op: 'PREVIEW_TEXT_STYLES', reqId: id, message: 'boom' });
    await recv(p, { ...preview(id), candidates: [], bound: 0, counts: { 'no-match': { gap: 2 } } });
  };
  {
    // 상태 6 — 만들기 카드 맨 아래 실패 줄 · [{t}곳 연결] 없음 · [다시 읽기] = 사용자 찾기 · 카드는 그대로
    const p = await open(560, 'select');
    await setup0(p);
    await failNow(p);
    await cardAnswer(p);
    await p.waitForTimeout(40);
    const ts = await p.$eval('#selCards .sel-card.mk .mk-ts', (e) => e.textContent).catch(() => '');
    check('B.73 상태 6 — 만들기 카드 맨 아래 "텍스트 스타일을 읽지 못했어요 · 다시 읽기" · [{t}곳 연결] 없음', ts === `${FAIL} Read again` && (await p.$('[data-k="todo-link"]')) === null && (await p.$('#selCards .sel-card.mk .mk-ts:last-child [data-k="tsReread"]')) !== null, ts);
    check('B.73 상태 6 — 알림 없음 · 첫 화면 그대로', (await toastText(p)) === '' && (await p.textContent('#selCards')).includes('No variables in this file yet'), await toastText(p));
    const n0 = (await sent(p, 'APPLY')).length;
    const e0 = (await sent(p, 'EXTRACT')).length;
    await p.click('[data-k="tsReread"]');
    await p.waitForTimeout(30);
    check('B.73 [다시 읽기] → 찾기 + 텍스트 스타일 미리보기(사용자 찾기) · 만들기 카드는 다시 읽지 않음', (await sent(p, 'APPLY')).length === n0 + 1 && (await sent(p, 'PREVIEW_TEXT_STYLES')).length === n0 + 1 && (await sent(p, 'EXTRACT')).length === e0);
    check('B.73 다시 읽는 동안 — 실패 줄 없음 · 만들기 카드 그대로(진행 카드로 안 바뀜)', !(await p.textContent('#selCards')).includes(FAIL) && (await p.$('#selCards .sel-card.mk .mk-lab')) !== null, await p.textContent('#selCards'));
    check('B.73 [다시 읽기] 뒤 포커스 — 대체 포커스(사라진 버튼에 남지 않음)', await p.evaluate(() => document.activeElement !== document.body && document.activeElement?.isConnected === true), await act(p));
    await found(p, { candidates: [], bound: 0 }, B2_TS, { hasStyle: 1 });
    await p.waitForTimeout(30);
    check('B.73 다시 읽기 성공 → "Text Style 2곳"', (await p.textContent('#selCards')).includes('2 text style spots') && !(await p.textContent('#selCards')).includes(FAIL));
    await p.close();
  }
  {
    // 상태 5 — 안내 카드의 텍스트 스타일 줄 자리
    const p = await open(560, 'select');
    await setup0(p, { lib: true });
    await failNow(p);
    await cardAnswer(p);
    await p.waitForTimeout(40);
    const top = await p.textContent('#selCards .sel-card.top');
    check('B.73 상태 5 — 안내 카드에 실패 줄 + [다시 읽기]', top.includes(FAIL) && (await p.$('#selCards .sel-card.top [data-k="tsReread"]')) !== null, top);
    await p.close();
  }
  {
    // 실패 기억이 있으면 들어올 때 찾기 결과가 지금 기준이어도 다시 찾는다
    const p = await open(560, 'select');
    await setup0(p);
    await failNow(p);
    await cardAnswer(p);
    await p.waitForTimeout(40);
    const n0 = (await sent(p, 'APPLY')).length;
    await p.click('#tabbtn-variables');
    await p.click('#tabbtn-select');
    await p.waitForTimeout(40);
    check('B.73 실패 기억 → 선택 탭에 돌아오면 조용히 다시 찾기', (await sent(p, 'APPLY')).length === n0 + 1);
    await p.close();
  }
  {
    // 연결 화면 텍스트 스타일만 모습 — 다시 읽다 실패 → 찾기 실패 모습(첫 화면으로 가지 않음)
    const p = await open(560, 'select');
    await setup0(p);
    await found(p, { candidates: [], bound: 0 }, B2_TS, { hasStyle: 1 });
    const ex = (await sent(p, 'EXTRACT')).at(-1);
    if (ex) await recv(p, { type: 'EXTRACT_RESULT', tokens: [], warnings: [], selection: 1, reqId: ex.reqId });
    await p.waitForTimeout(40);
    await p.click('[data-k="todo-link"]');
    await p.waitForTimeout(30);
    const ap1 = await lastReq(p, 'APPLY');
    await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
    await reenter(p);
    await p.waitForTimeout(2500);
    const ap2 = await lastReq(p, 'APPLY');
    check('B.73 (준비) 연결 화면 — 창에 다시 들어옴 → 조용한 다시 읽기', ap2 !== ap1, `${ap1} / ${ap2}`);
    await p.focus('#bindTree [data-tkey]');
    await recv(p, { type: 'ERROR', op: 'PREVIEW_TEXT_STYLES', reqId: ap2, message: 'boom' });
    check('B.73 오류가 먼저 와도 찾기 응답 전에는 끝내지 않음', await visible(p, '#bindTree [data-tkey]').catch(() => false));
    await recv(p, { ...preview(ap2), candidates: [], bound: 0 });
    await p.waitForTimeout(30);
    check('B.73 연결 화면 실패 — 첫 화면으로 가지 않음 · 머리 오른쪽 "Card"만', (await visible(p, '[data-apply-step="bind"]')) && !(await visible(p, '#selCards')) && (await p.textContent('#subRight')) === 'Card', await p.textContent('#subRight'));
    check('B.73 연결 화면 실패 — 머리 줄 · 메인 줄 · 목록 글 없음', (await p.$eval('#bindAllRow', (e) => e.hidden)) && (await p.$eval('#bindMains', (e) => e.hidden)) && (await emptyText(p)) === null && (await p.$$eval('#bindTree [data-tkey]', (e) => e.length)) === 0, String(await emptyText(p)));
    check('B.73 연결 화면 실패 — 오류 띠 + [다시 시도] · 포커스 [다시 시도]', (await p.$('#applyStatus .ux.danger .retry-btn')) !== null && (await p.evaluate(() => document.activeElement?.classList.contains('retry-btn') === true)), await act(p));
    check('B.73 연결 화면 실패 — [연결] 개수 없음 · 잠금 "선택을 읽지 못했어요"', (await p.textContent('#btnApplyConfirmLabel')) === 'Connect' && (await lockMsg(p, '#btnApplyConfirm')) === 'Couldn\'t read the selection', await toastText(p));
    const n0 = (await sent(p, 'APPLY')).length;
    await p.click('#applyStatus .retry-btn');
    await p.waitForTimeout(30);
    check('B.73 [다시 시도] → 찾기 + 텍스트 스타일 미리보기 · 오류 띠 걷힘', (await sent(p, 'APPLY')).length === n0 + 1 && (await sent(p, 'PREVIEW_TEXT_STYLES')).length === n0 + 1 && (await p.$('#applyStatus .ux.danger')) === null);
    await found(p, { candidates: [], bound: 0 }, B2_TS, { hasStyle: 1 });
    await p.waitForTimeout(30);
    check('B.73 [다시 시도] 성공 → 텍스트 스타일만 모습으로 돌아옴', (await p.textContent('#subRight')) === 'Card · 2 text style spots', await p.textContent('#subRight'));
    await p.close();
  }
}

/* 12 — 변수 고치기(§4.4 고치기 · PR 3.5) */
const ECOLS = [
  ...COLS,
  { id: 'x', name: 'Misc', tier: 0, modes: [{ modeId: 'x1', name: 'Mode 1' }], defaultModeId: 'x1' },
];
const EVARS = [
  ...VARS,
  { id: 'tm', name: 'color/text/muted', collectionId: 's', type: 'COLOR', values: { l: { kind: 'alias', aliasId: 'g9', aliasName: 'color/gray/900' }, d: { kind: 'color', hex: '#888888' } }, scopes: [], description: '' },
  { id: 'xa', name: 'misc/a', collectionId: 'x', type: 'COLOR', values: { x1: { kind: 'alias', aliasId: 'xb', aliasName: 'misc/b' } }, scopes: [], description: '' },
  { id: 'xb', name: 'misc/b', collectionId: 'x', type: 'COLOR', values: { x1: { kind: 'color', hex: '#FF0000' } }, scopes: [], description: '' },
];
const NAME = '.modal input[aria-label="Name (full path)"]';
const edAlert = (p) => p.$eval('.modal .ed-alert', (e) => (e.hidden ? '' : e.textContent));
const edSaveLocked = (p) => p.$eval('.modal .m-foot button.primary', (e) => e.getAttribute('aria-disabled') === 'true');
const edSaveText = (p) => p.textContent('.modal .m-foot button.primary');
const edCloseText = (p) => p.textContent('.modal .m-foot button:not(.primary)');
const activeText = (p) => p.evaluate(() => document.activeElement?.textContent ?? '');
const activeLabel = (p) => p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
const pickerOpts = (p) => p.$$eval('.ed-picker [role="option"]', (e) => e.map((x) => x.textContent));
const pickerNotes = (p) => p.$$eval('.ed-picker .ed-pnote, .ed-picker .ed-pnone', (e) => e.map((x) => x.textContent));
async function openEditList(opts = {}) {
  let p;
  if (opts.clock) {
    // 10초 시간 초과는 가짜 시계로 — 설치는 페이지를 열기 전에.
    p = await browser.newPage({ viewport: { width: 560, height: 510 } });
    await pinPlatform(p); // B.20 UW-D2 — {undo}는 Mac 기준(⌘Z)으로 본다
    p.on('pageerror', (e) => pageErrors.push(e.message));
    await p.clock.install();
    await p.addInitScript(() => {
      window.__sent = [];
      window.parent.postMessage = (m) => window.__sent.push(m.pluginMessage);
    });
    await p.goto(url);
    await goTab(p, 'variables');
  } else p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: ECOLS, vars: EVARS });
  await recv(p, { ...sel(1, 2), scanned: 40, firstName: 'Card', ids: ['1:2'] });
  await p.waitForTimeout(450);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { tx: { places: 8, layers: 5 } }));
  return p;
}
/** B.148 VK-D2 — 첫 컬렉션이 Global이 되어, 다른 컬렉션의 줄은 그 컬렉션을 사이드바에서 골라야 보인다. 줄이 없으면 컬렉션을 차례로 고른다. */
async function showVarRow(p, id) {
  if (await p.$(`#varTree [data-id="${id}"]`)) return;
  for (const k of await p.$$eval('#varSide .vs-item[data-key^="side:col:"]', (e) => e.map((x) => x.dataset.key)).catch(() => [])) {
    await p.click(`#varSide [data-key="${k}"]`);
    if (await p.$(`#varTree [data-id="${id}"]`)) return;
  }
}
/** v4 §4.6 — 상세는 Enter(클릭은 연결). 옛 "고치기…"는 없앴다 — 상세를 열고 이름 칸으로. */
async function openDetailOf(p, id) {
  await showVarRow(p, id);
  await p.focus(`#varTree [data-id="${id}"]`);
  await p.keyboard.press('Enter');
}
async function menuEdit(p, id) {
  await openDetailOf(p, id);
  await p.focus('.modal input[aria-label="Name (full path)"]');
}
async function saveAndGet(p) {
  await p.click('.modal .m-foot button.primary');
  return (await sent(p, 'UPDATE_VARIABLE')).at(-1);
}
{
  const p = await openEditList();
  // 열 때 포커스 — 상세(Enter) → [닫기]
  await openDetailOf(p, 'tx');
  check('12 상세로 열면 [닫기]에 포커스 · [저장] 잠김', (await activeText(p)) === 'Close' && (await edSaveLocked(p)) && (await edCloseText(p)) === 'Close');
  check('12 이름 칸 · 모드마다 값 칸(별칭은 알약) · [▾]', (await p.inputValue(NAME)) === 'color/text/default' && (await p.$$('.modal .ed-pillbtn')).length === 2 && (await p.$$('.modal button.ed-dd')).length === 2);
  await p.click('.modal .m-foot button.primary', { force: true });
  check('12 고친 것 없이 [저장] → 알림 줄 "고친 것이 없어요"(상태 줄 아님)', (await edAlert(p)) === 'Nothing changed');
  await p.keyboard.press('Escape');
  check('12 고친 것 없으면 Esc로 바로 닫힘 · 원래 행으로', (await p.$('.modal')) === null && (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'tx');
  // 고치기… → 이름 칸
  await menuEdit(p, 'tx');
  await p.fill(NAME, 'color//default');
  check('12 빈 토막 → "이름의 \'/\' 사이가 비어 있어요" · [취소] · [저장] 잠김', (await p.textContent('.modal .ed-ferr')) === "Name has an empty part between “/”" && (await edCloseText(p)) === 'Cancel' && (await edSaveLocked(p)));
  await p.fill(NAME, 'color/text/muted');
  check('12 같은 이름 → "이 컬렉션에 같은 이름이 있어요"', (await p.textContent('.modal .ed-ferr')) === 'This collection already has that name');
  await p.click('.modal .m-foot button.primary', { force: true });
  check('12 입력 오류로 [저장] → "입력을 확인해 주세요" + 첫 오류 칸', (await edAlert(p)) === 'Check your input' && (await activeLabel(p)) === 'Name (full path)');
  await p.fill(NAME, ' color / fg /default');
  check('12 칸을 고치면 사건 문구를 지움', (await edAlert(p)) === '');
  const changes = await p.$eval('.modal .ed-changes', (e) => (e.hidden ? '' : e.textContent));
  check('12 바뀌는 것 줄: 그룹 이동(새 그룹) + CSS', changes.includes('Group move: color/text → color/fg') && changes.includes('(new group)') && changes.includes('CSS: --color-text-default → --color-fg-default') && !changes.includes('becomes empty'), changes);
  // 별칭 고르개 — Semantic: Global 색만, 지금 대상 ✓
  await p.click('.modal button[aria-label="Choose a target for Light"]');
  check('12 고르개 열면 검색 칸 포커스 · listbox', (await p.evaluate(() => document.activeElement?.classList.contains('ed-psearch'))) && (await p.$$('.ed-picker [role="listbox"]')).length === 1);
  const opts = await pickerOpts(p);
  const rowsV = await p.$$eval('.ed-picker [role="option"]:not(.ed-raw)', (e) => e.map((x) => ({ nm: x.querySelector('.ed-onm')?.textContent, val: x.querySelector('.ed-oval')?.textContent ?? '', sel: x.getAttribute('aria-selected') === 'true', sq: !!x.querySelector('.ed-osq'), h: Math.round(x.getBoundingClientRect().height) })));
  check('12 후보: 값으로 적기 + 같은 타입 · VF-D29 계층 규칙 없음(낮은 계층 Global 먼저 → 자기 Semantic) · V-F3 이름 + 값(색 Hex) 오른쪽 · 지금 대상은 줄 바탕(✓ 없음) · 줄 32 · 색 네모', opts[0].replace(/\s+/g, ' ').trim() === 'Use value #111111' && JSON.stringify(rowsV.slice(0, 2).map((r) => [r.nm, r.val, r.sel])) === JSON.stringify([['0', 'FFFFFF', false], ['900', '111111', true]]) && rowsV.some((r) => r.nm === 'muted') && rowsV.filter((r) => r.sel).length === 1 && rowsV.every((r) => r.sq && r.h === 32) && !opts.some((x) => x.includes('✓')), JSON.stringify({ opts, rowsV }));
  const hd = await p.$eval('.ed-picker .ed-phead', (e) => ({ path: e.querySelector('.ed-phpath')?.textContent, badge: e.querySelector('.ed-phbadge')?.textContent, col: e.querySelector('.ed-phcol')?.textContent ?? null, title: e.title, h: Math.round(e.getBoundingClientRect().height) }));
  check('12 V-F3 머리 — 경로 "color/gray" + 배지 G · 툴팁 "Global › color/gray" · 같은 머리 없으면 컬렉션 이름 없음 · 라이브러리 안내 줄 없음(PK-3)', hd.path === 'color/gray' && hd.badge === 'G' && hd.col === null && hd.title === 'Global › color/gray' && hd.h === 32 && !(await pickerNotes(p)).some((x) => x.includes('Library')), JSON.stringify(hd));
  const sr = await p.$eval('.ed-picker .ed-psrow', (e) => ({ h: Math.round(e.getBoundingClientRect().height), ic: !!e.querySelector('svg'), clear: e.querySelector('.ed-pclear')?.hidden }));
  check('12 V-F3 검색 줄 40 · 🔍 · 검색어 없으면 [✕] 숨김', sr.h === 40 && sr.ic && sr.clear === true, JSON.stringify(sr));
  await p.fill('.ed-psearch', 'zz');
  check('12 V-F3 검색어 → [✕] 보임', await p.$eval('.ed-pclear', (e) => !e.hidden));
  await p.click('.ed-pclear');
  check('12 V-F3 [✕] → 검색어 비움 · 검색 칸 포커스 · 후보 다시', (await p.inputValue('.ed-psearch')) === '' && (await p.evaluate(() => document.activeElement?.classList.contains('ed-psearch'))) && (await pickerOpts(p)).length === opts.length);
  const layer = await p.$eval('.ed-picker', (e) => ({ pos: getComputedStyle(e).position, max: parseInt(getComputedStyle(e).maxHeight, 10), inDd: e.parentElement?.closest('dd') !== null }));
  check('12 고르개는 덮는 층(PK-1 fixed · 최대 400px(PK-2) · dd 안) — 아래 줄을 밀지 않음', layer.pos === 'fixed' && layer.max <= 400 && layer.max >= 160 && layer.inDd, JSON.stringify(layer));
  await p.focus('.modal button[aria-label="Choose a target for Dark"]');
  check('12 포커스가 층 밖으로 나가면 고르개 닫힘(focusout)', (await p.$$('.ed-picker')).length === 0);
  await p.click('.modal button[aria-label="Choose a target for Dark"]');
  check('12 고르개는 하나만 열림', (await p.$$('.ed-picker')).length === 1 && (await p.$eval('.ed-picker', (e) => !!e.closest('dd')?.querySelector('[aria-label="Choose a target for Dark"]'))));
  await p.keyboard.press('Escape');
  check('12 고르개 Esc → 고르개만 닫고 그 [▾]로', (await p.$$('.ed-picker')).length === 0 && (await p.$('.modal')) !== null && (await activeLabel(p)) === 'Choose a target for Dark');
  // 별칭 → 값으로 적기 → 다시 별칭
  await p.click('.modal button[aria-label="Choose a target for Dark"]');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  check('12 값으로 적기 → 따라간 값(대상 컬렉션 기본 모드)', (await p.inputValue('.modal input[aria-label="Dark value"]')) === '#FFFFFF' && (await activeLabel(p)) === 'Dark value');
  await p.fill('.modal input[aria-label="Dark value"]', '#FFFFF');
  check('12 틀린 색 → "#RRGGBB 형식으로 적어 주세요"', (await p.$$eval('.modal .ed-ferr', (e) => e.map((x) => x.textContent))).includes('Enter as #RRGGBB'));
  await p.fill('.modal input[aria-label="Dark value"]', '#ffffff80');
  // 저장 — 고친 것만, base와 함께
  const u = await saveAndGet(p);
  check('12 저장 → UPDATE_VARIABLE(정리한 이름 · 고친 모드만 · base)', u?.id === 'tx' && u.name === 'color/fg/default' && JSON.stringify(Object.keys(u.values)) === JSON.stringify(['d']) && u.values.d.kind === 'color' && u.values.d.hex === '#FFFFFF' && Math.round(u.values.d.alpha * 255) === 128 && u.base.name === 'color/text/default' && u.base.values.d.aliasId === 'g0' && !('l' in u.base.values), JSON.stringify(u));
  check('12 저장 중: [저장 중…] 잠김 · 칸 잠김', (await edSaveText(p)) === 'Saving…' && (await edSaveLocked(p)) && (await p.$eval(NAME, (e) => e.disabled)));
  await p.keyboard.press('Escape');
  check('12 저장 중에는 Esc로 닫히지 않음 · "저장 중이에요"', (await p.$('.modal')) !== null && (await edAlert(p)) === 'Saving…');
  const tables0 = (await sent(p, 'GET_VAR_TABLE')).length;
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u.reqId, ok: true, applied: ['name', 'd'] });
  check('12 바뀐 응답 → 다시 읽기(GET_VAR_TABLE) · 표가 올 때까지 저장 중 유지', (await sent(p, 'GET_VAR_TABLE')).length === tables0 + 1 && (await edSaveText(p)) === 'Saving…');
  const V2 = EVARS.map((v) => (v.id === 'tx' ? { ...v, name: 'color/fg/default', values: { ...v.values, d: { kind: 'color', hex: '#FFFFFF', alpha: 128 / 255 } } } : v));
  await recv(p, { type: 'VAR_TABLE', collections: ECOLS, vars: V2 });
  check('12 성공 → 문구 없음 · [닫기] 포커스 · [저장] 잠김 · 칸이 새 값', (await edAlert(p)) === '' && (await activeText(p)) === 'Close' && (await edSaveLocked(p)) && (await edSaveText(p)) === 'Save' && (await p.inputValue(NAME)) === 'color/fg/default' && (await p.inputValue('.modal input[aria-label="Dark value"]')) === '#FFFFFF80' && (await p.textContent('.modal h3')).includes('color/fg/default'));
  check('12 성공 뒤 고친 표시 없음', (await p.$$('.modal .ed-field.changed')).length === 0);
  await p.keyboard.press('Escape');
  check('12 닫은 뒤 변수 id로 행 다시 찾아 포커스 · 상태 줄 문구 없음', (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'tx' && !(await toastText(p)).includes('행은'));
  await p.close();
}
{
  // 행이 지금 목록에 없게 됨(그룹 이동) → 오른쪽 목록 머리 + 상태 줄
  const p = await openEditList();
  await p.click('#varSide [data-key="side:col:s"]');
  await p.fill('#varSearch', 'color/text'); // v4: 그룹 항목이 없어 검색으로 좁힌다
  await menuEdit(p, 'tx');
  await p.fill(NAME, 'color/fg/default');
  const u = await saveAndGet(p);
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u.reqId, ok: true, applied: ['name'] });
  await recv(p, { type: 'VAR_TABLE', collections: ECOLS, vars: EVARS.map((v) => (v.id === 'tx' ? { ...v, name: 'color/fg/default' } : v)) });
  await p.click('.modal .m-foot button:not(.primary)');
  check('12 항목이 목록에 없으면 첫 항목으로 · "{새 이름}은 지금 목록에 보이지 않아요"', (await p.evaluate(() => document.activeElement?.closest('#varTree, #listHead') !== null)) && (await toastText(p)) === 'Not in the list now: color/fg/default', await toastText(p));
  // 고르개 후보: Global도 모든 컬렉션(VF-D15) · 계층 없음은 모든 컬렉션(순환 제외)
  await p.click('#varSide [data-key="side:col:g"]');
  await menuEdit(p, 'g9');
  await p.click('.modal button[aria-label="Choose a target for Mode 1"]');
  const go = await p.$$eval('.ed-picker [role="option"]', (e) => e.map((x) => x.title));
  const gn = await pickerNotes(p);
  const gh = await p.$$eval('.ed-picker .ed-phead', (e) => e.map((x) => x.title)); // V-F3 — 머리 툴팁 "{컬렉션} › {경로}"
  check('12 Global → 모든 컬렉션(VF-D15) · Global 먼저 · 자기 · 순환(→ gray/900) 제외 · 안내 줄 없음', go[0] === 'color/gray/0' && gh[0].startsWith('Global ›') && go.includes('misc/b') && !go.includes('color/gray/900') && !go.includes('color/text/muted') && gn.length === 0, JSON.stringify({ go, gh, gn }));
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
  await p.click('#varSide [data-key="side:col:x"]');
  await menuEdit(p, 'xb');
  await p.click('.modal button[aria-label="Choose a target for Mode 1"]');
  const xo = await p.$$eval('.ed-picker [role="option"]', (e) => e.map((x) => x.title));
  check('12 계층 없음 → 모든 컬렉션 · 자기 · 순환(misc/a → misc/b) 제외 · VF-D29 "계층이 없는 컬렉션이라…" 안내 줄 없음', !xo.includes('misc/a') && !xo.includes('misc/b') && xo.includes('color/gray/0') && xo.includes('color/fg/default') && !(await pickerNotes(p)).some((x) => x.includes('계층이 없는')), JSON.stringify(xo));
  await p.fill('.ed-psearch', 'GRAY/9');
  check('12 고르개 검색(전체 경로 · 대소문자 무시)', JSON.stringify(await p.$$eval('.ed-picker [role="option"]', (e) => e.map((x) => x.title))) === JSON.stringify(['color/gray/900']));
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  check('12 후보 고르면 별칭 알약 · 고르개 닫힘', (await p.$$('.ed-picker')).length === 0 && (await p.textContent('.modal .ed-pill')).includes('→ color/gray/900'));
  await p.close();
}
{
  // 일부 실패 · 버리기 확인 · 닫을 때 "일부만 저장됐어요"
  const p = await openEditList();
  await p.click('#varSide [data-key="side:col:s"]');
  await menuEdit(p, 'tm');
  await p.click('.modal button[aria-label="Choose a target for Light"]');
  await p.click('.ed-picker [role="option"][title="color/gray/0"]');
  await p.fill('.modal input[aria-label="Dark value"]', '#777777');
  const u = await saveAndGet(p);
  check('12 별칭으로 바꿈 → {kind:alias, targetId}', u.values.l?.kind === 'alias' && u.values.l.targetId === 'g0' && u.values.d?.hex === '#777777');
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u.reqId, ok: false, applied: ['l'], error: { code: 'value', modeId: 'd', message: 'Invalid value' } });
  await recv(p, { type: 'VAR_TABLE', collections: ECOLS, vars: EVARS.map((v) => (v.id === 'tm' ? { ...v, values: { ...v.values, l: { kind: 'alias', aliasId: 'g0', aliasName: 'color/gray/0' } } } : v)) });
  check('12 일부 실패 → "피그마가 이 값을 받지 않아요 · 일부만 저장됐어요" · 남은 칸만 입력 유지 · 첫 오류 칸', (await edAlert(p)) === 'Figma doesn\'t accept this value · Only part was saved' && (await p.inputValue('.modal input[aria-label="Dark value"]')) === '#777777' && (await activeLabel(p)) === 'Dark value' && !(await edSaveLocked(p)) && (await p.$$('.modal .ed-field.changed')).length === 1);
  check('12 피그마 거절 원문은 툴팁', (await p.getAttribute('.modal .ed-alert', 'title')) === 'Invalid value');
  const u2 = await saveAndGet(p);
  check('12 다시 저장하면 남은 것만 · base는 새 표', JSON.stringify(Object.keys(u2.values)) === JSON.stringify(['d']) && u2.base.values.d.hex === '#888888' && u2.name === undefined);
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u2.reqId, ok: false, applied: [], error: { code: 'value', modeId: 'd', message: 'Invalid value' } });
  check('12 첫 변경부터 실패 → 잠그지 않음 · 다시 읽기 없음', !(await edSaveLocked(p)) && (await edAlert(p)) === 'Figma doesn\'t accept this value');
  await p.keyboard.press('Escape');
  check('12 고친 것이 있으면 Esc → 확인 줄 · [계속 고치기]에 포커스', (await p.$eval('.modal .ed-confirm', (e) => !e.hidden && e.textContent.includes('Discard your changes?'))) && (await activeText(p)) === 'Keep editing');
  check('12 확인 줄이 떠도 알림 줄은 그대로', (await edAlert(p)) === 'Figma doesn\'t accept this value');
  await p.keyboard.press('Escape');
  check('12 확인 줄에서 Esc = [계속 고치기] → 확인 줄 닫고 직전 칸', (await p.$eval('.modal .ed-confirm', (e) => e.hidden)) && (await activeLabel(p)) === 'Dark value');
  await p.keyboard.press('Escape'); // 확인 줄을 다시 띄운 뒤
  await p.click('.modal .m-foot button:not(.primary)'); // [닫기] — V-F2 VF-D24: 확인 줄이 떠 있어도 묻지 않고 닫음(= [버리기])
  check('12 V-F2 확인 줄이 떠 있을 때 [닫기] → 바로 닫힘 · "일부만 저장됐어요"(행 있음) · 원래 행', (await p.$('.modal')) === null && (await toastText(p)) === 'Only part was saved' && (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'tm');
  await p.close();
}
{
  // 다른 곳에서 바뀜 · 삭제됨 · 이름 거절
  const p = await openEditList();
  await menuEdit(p, 'tx');
  await p.fill(NAME, 'color/text/main');
  let u = await saveAndGet(p);
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u.reqId, ok: false, applied: [], error: { code: 'name', message: 'Invalid name' } });
  check('12 이름 거절 → 이름 칸 아래 "피그마가 이 이름을 받지 않아요"(툴팁 원문) · 잠그지 않음 · 이름 칸 포커스', (await p.textContent('.modal .ed-ferr')) === 'Figma doesn\'t accept this name' && (await p.getAttribute('.modal .ed-ferr', 'title')) === 'Invalid name' && !(await edSaveLocked(p)) && (await activeLabel(p)) === 'Name (full path)');
  await p.fill(NAME, 'color/text/main2');
  check('12 이름 칸을 고치면 거절 문구 지움', (await p.$eval('.modal .ed-ferr', (e) => e.hidden)));
  const tables0 = (await sent(p, 'GET_VAR_TABLE')).length;
  u = await saveAndGet(p);
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u.reqId, ok: false, applied: [], error: { code: 'conflict' } });
  check('12 다른 곳에서 바뀜 → 남는 문구 · [저장] 잠김 · 칸 유지 · 다시 읽기 없음', (await edAlert(p)) === 'Changed elsewhere — close and open again' && (await edSaveLocked(p)) && (await p.inputValue(NAME)) === 'color/text/main2' && (await sent(p, 'GET_VAR_TABLE')).length === tables0);
  await p.fill(NAME, 'color/text/main3');
  await p.click('.modal .m-foot button.primary', { force: true });
  check('12 남는 문구는 칸을 고쳐도 · [저장]을 눌러도 그대로', (await edAlert(p)) === 'Changed elsewhere — close and open again' && (await edSaveLocked(p)));
  await p.keyboard.press('Escape');
  await p.click('.modal .ed-confirm button >> text=Discard');
  check('12 바뀐 응답이 없었으면 닫을 때 상태 줄 문구 없음', !(await toastText(p)).includes('Save'));
  await menuEdit(p, 'tx');
  await p.fill(NAME, 'color/text/main');
  u = await saveAndGet(p);
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u.reqId, ok: false, applied: [], error: { code: 'deleted' } });
  check('12 삭제됨 → "변수가 삭제됐어요" · [저장] 잠김', (await edAlert(p)) === 'This variable was deleted' && (await edSaveLocked(p)));
  await p.close();
}
{
  // 응답·표가 오지 않음 — ERROR · 10초 → "저장됐을 수 있어요", 늦은 응답·표로는 팝업을 다시 그리지 않음
  const p = await openEditList({ clock: true });
  await menuEdit(p, 'tx');
  await p.fill(NAME, 'color/text/main');
  let u = await saveAndGet(p);
  await recv(p, { type: 'ERROR', message: 'boom', op: 'UPDATE_VARIABLE' });
  check('12 ERROR(UPDATE_VARIABLE) → "저장됐을 수 있어요 · 닫고 다시 열어 주세요" · [저장] 잠김 · 칸 풀림', (await edAlert(p)) === 'May have saved — close and open again' && (await edSaveLocked(p)) && (await edSaveText(p)) === 'Save' && !(await p.$eval(NAME, (e) => e.disabled)));
  const t0 = (await sent(p, 'GET_VAR_TABLE')).length;
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u.reqId, ok: true, applied: ['name'] });
  await recv(p, { type: 'VAR_TABLE', collections: ECOLS, vars: EVARS.map((v) => (v.id === 'tx' ? { ...v, name: 'color/text/main' } : v)) });
  check('12 늦은 바뀐 응답 → 목록만 다시 읽음 · 팝업은 다시 그리지 않음', (await sent(p, 'GET_VAR_TABLE')).length === t0 + 1 && (await edAlert(p)) === 'May have saved — close and open again' && (await edCloseText(p)) === 'Cancel' && (await p.textContent('.modal h3')).includes('color/text/default'));
  await p.keyboard.press('Escape');
  await p.click('.modal .ed-confirm button >> text=Discard');
  check('12 늦은 응답도 닫을 때 판정에 넣음(행 있음 → 문구 없음) · 닫기는 다시 됨', (await p.$('.modal')) === null && (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'tx');
  // 10초 시간 초과
  await p.click('#varSide [data-key="side:col:s"]');
  await menuEdit(p, 'tm');
  await p.fill('.modal input[aria-label="Dark value"]', '#777777');
  u = await saveAndGet(p);
  await p.clock.fastForward(10100);
  check('12 10초 동안 응답 없음 → "저장됐을 수 있어요"', (await edAlert(p)) === 'May have saved — close and open again' && (await edSaveLocked(p)));
  // 바뀐 응답 뒤 표가 오지 않음(ERROR GET_VAR_TABLE)
  await p.keyboard.press('Escape');
  await p.click('.modal .ed-confirm button >> text=Discard');
  await menuEdit(p, 'tm');
  await p.fill('.modal input[aria-label="Dark value"]', '#777777');
  u = await saveAndGet(p);
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u.reqId, ok: true, applied: ['d'] });
  await recv(p, { type: 'ERROR', message: 'table', op: 'GET_VAR_TABLE' });
  check('12 바뀐 응답 뒤 표 ERROR → "저장됐을 수 있어요"', (await edAlert(p)) === 'May have saved — close and open again' && (await edSaveText(p)) === 'Save');
  await p.close();
}

/* ---------- S-3b 숨긴 Global(ia-v4 §2.9b) — 상세 용도 칸은 실제 빈 용도 · 별칭 고르개 판단은 원래 용도(origScopes) ---------- */
{
  const PCOLS = [
    { id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'm', name: 'Mode 1' }], defaultModeId: 'm' },
    { id: 's', name: 'Semantic', tier: 2, modes: [{ modeId: 'l', name: 'Light' }], defaultModeId: 'l' },
  ];
  const num = (id, name, n, scopes, extra = {}) => ({ id, name, collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: String(n) } }, scopes, description: '', ...extra });
  const PVARS = [
    num('r4', 'radius/4', 4, ['CORNER_RADIUS']),
    num('hr', 'misc/hr', 12, [], { origScopes: ['CORNER_RADIUS'] }), // 플러그인이 숨김(원래 반경)
    num('f12', 'font-size/12', 12, ['FONT_SIZE']),
    { id: 'rc', name: 'radius/card', collectionId: 's', type: 'FLOAT', values: { l: { kind: 'alias', aliasId: 'r4', aliasName: 'radius/4' } }, scopes: ['CORNER_RADIUS'], description: '' },
  ];
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: PCOLS, vars: PVARS });
  await showVarRow(p, 'rc');
  await p.focus('#varTree [data-id="rc"]');
  await p.keyboard.press('Enter');
  await p.click('.modal button[aria-label="Choose a target for Light"]');
  const o = await p.$$eval('.ed-picker [role="option"]', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  check('S-3b 별칭 고르개 — 숨긴 Global(원래 반경)은 용도가 맞는 후보(용도 다름 아님) · 글자 크기는 숨김', o.some((x) => x.startsWith('hr') && !x.includes('용도 다름')) && !o.some((x) => x.includes('12') && !x.startsWith('hr')), JSON.stringify(o));
  await p.close();
}
{
  const PCOLS = [{ id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'm', name: 'Mode 1' }], defaultModeId: 'm' }];
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: PCOLS, vars: [{ id: 'hr', name: 'misc/hr', collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: '12' } }, scopes: [], origScopes: ['CORNER_RADIUS'], description: '' }] });
  await openDetailOf(p, 'hr');
  await p.waitForTimeout(30);
  check('S-3b 숨긴 Global 상세 — 용도 칸은 실제 빈 용도 "없음 — 어떤 속성에도 안 보여요"(표시 따로 없음)', (await p.textContent('.modal')).includes('None — won\'t show in any property'), await p.textContent('.modal'));
  await p.close();
}

/* ---------- 12b 별칭 고르개(IA v4 §4.8 B.3) — 덮는 층 · 용도 거르기 · "용도가 다른 변수도 보기" · [▾]의 Esc · 배경 누름 ---------- */
{
  const PCOLS = [
    { id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'm', name: 'Mode 1' }], defaultModeId: 'm' },
    { id: 's', name: 'Semantic', tier: 2, modes: [{ modeId: 'l', name: 'Light' }, { modeId: 'd', name: 'Dark' }], defaultModeId: 'l' },
  ];
  const num = (id, name, n, scopes) => ({ id, name, collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: String(n) } }, scopes, description: '' });
  const PVARS = [
    num('r4', 'radius/4', 4, ['CORNER_RADIUS']),
    num('r8', 'radius/8', 8, ['CORNER_RADIUS']),
    num('any', 'misc/any', 2, ['ALL_SCOPES']),
    num('f12', 'font-size/12', 12, ['FONT_SIZE']),
    num('f14', 'font-size/14', 14, ['FONT_SIZE']),
    num('hid', 'misc/hidden', 1, []),
    { id: 'rc', name: 'radius/card', collectionId: 's', type: 'FLOAT', values: { l: { kind: 'alias', aliasId: 'r8', aliasName: 'radius/8' }, d: { kind: 'alias', aliasId: 'f14', aliasName: 'font-size/14' } }, scopes: ['CORNER_RADIUS'], description: '' },
  ];
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: PCOLS, vars: PVARS });
  await showVarRow(p, 'rc');
  await p.focus('#varTree [data-id="rc"]');
  await p.keyboard.press('Enter');
  await p.click('.modal button[aria-label="Choose a target for Light"]');
  const names = async () => p.$$eval('.ed-picker [role="option"]', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  const o1 = await names();
  check('12b 용도로 거르기 — 반경 · ALL_SCOPES만(글자 크기 · 빈 용도 숨김) · V-F3 이름 + 값', JSON.stringify(o1) === JSON.stringify(['Use value 8', '44', '88', 'any2']) && (await p.$eval('.ed-picker [aria-selected="true"] .ed-onm', (e) => e.textContent)) === '8', JSON.stringify(o1));
  check('12b PK-4 검색 아래 거름 고르개 [같은 속성 변수 | 모두 보기] · 처음 값 "같은 속성 변수" · 아래 링크 없음', (await p.$eval('.ed-picker .ed-pfilter', (e) => e.value)) === 'fit' && JSON.stringify(await p.$$eval('.ed-picker .ed-pfilter option', (e) => e.map((x) => x.textContent))) === JSON.stringify(['Same property', 'Show all']) && (await p.$eval('.ed-picker', (e) => e.children[1].classList.contains('ed-pfrow'))) && (await p.$('.ed-plink')) === null);
  const before = await p.$eval('.modal dt:nth-of-type(4)', (e) => Math.round(e.getBoundingClientRect().top));
  check('12b 덮어 열기 — 아래 줄 자리 그대로', before > 0);
  await p.selectOption('.ed-picker .ed-pfilter', 'all');
  const o2 = await names();
  check('12b 고르개에서 "모두 보기"를 고르면 숨긴 후보가 표시 없이 섞여 보임(PK-3 "용도 다름" 없음) · 고르개 값 "모두 보기" · 포커스는 고르개(PK-4)', o2.some((x) => x.includes('12')) && o2.some((x) => x.includes('hidden')) && !o2.some((x) => x.includes('용도 다름')) && (await p.$eval('.ed-picker .ed-pfilter', (e) => e.value)) === 'all' && (await p.evaluate(() => document.activeElement?.classList.contains('ed-pfilter'))), JSON.stringify(o2));
  // [▾]에서 Esc → 고르개만 닫음(팝업은 그대로)
  await p.focus('.modal button[aria-label="Choose a target for Light"]');
  check('12b [▾]에 포커스(층 안이라 열린 채)', (await p.$$('.ed-picker')).length === 1);
  await p.keyboard.press('Escape');
  check('12b [▾]의 Esc → 고르개만 닫힘 · 팝업 그대로', (await p.$$('.ed-picker')).length === 0 && (await p.$('.modal')) !== null);
  // 지금 대상이 용도 밖(Dark = font-size/14) → 토글 켠 채 열림 · 제자리 ✓
  await p.click('.modal button[aria-label="Choose a target for Dark"]');
  const o3 = await names();
  check('12b 지금 대상이 용도 밖 → 처음부터 다른 용도도 보임 · 제자리에 ✓("용도 다름" 표시 없음 — PK-3 · 맨 위 ✓ 줄 없음)', (await p.$eval('.ed-picker .ed-pfilter', (e) => e.value)) === 'all' && (await p.$$('.ed-picker [role="option"][aria-selected="true"]')).length === 1 && (await p.$eval('.ed-picker [role="option"][aria-selected="true"]', (e) => e.textContent)).includes('14') && !(await p.$eval('.ed-picker [role="option"][aria-selected="true"]', (e) => e.textContent)).includes('용도 다름') && !o3.some((x) => x.includes('✓')) && !(await p.textContent('.ed-picker')).includes('outside the rules'), JSON.stringify(o3));
  const badPicker = await nestedCards(p);
  check('B.12 카드 안 카드 0 — 상세 팝업(별칭 고르개 펼침 · 고르개 층은 뺌)', badPicker.length === 0, badPicker.join(' · '));
  // 배경 누름 → 고르개만 닫고 팝업은 그대로
  await p.mouse.click(5, 5);
  check('12b 배경 누름 → 고르개만 닫힘 · 팝업 그대로', (await p.$$('.ed-picker')).length === 0 && (await p.$('.modal')) !== null);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b3-picker.png` : '/dev/null' }).catch(() => {});
  await p.close();
}

/* ---------- 16 새 역할 표시 — "N" 배지 · 이미 붙은 연결은 그대로(§4.6 · §2.12, 2026-11-06 결정 B · IA v4 §4.2) ---------- */
{
  const p = await open(560, 'select');
  await openSel(p);
  const nr = { name: 'color/text/inverse', globalId: 'g0', scopes: ['TEXT_FILL'] };
  const newCand = (id) => ({ nodeId: id, field: 'fills', index: 0, currentValue: '#ffffff', variableId: 'new:color/text/inverse', variableName: 'color/text/inverse', tier: 2, variableValue: '#ffffff', newRole: nr, newRoleGlobalName: 'color/gray/0' });
  const keep = { nodeId: 'n1', field: 'paddingLeft', currentValue: '8', variableId: 'vA', variableName: 'spacing/8', tier: 2 };
  await found(p, { candidates: [newCand('n1'), newCand('n2'), keep], bound: 3 });
  await p.click('[data-k="todo-link"]');
  const chips = await p.$$eval('#bindTree .tr-row', (cards) => cards.map((c) => {
    const b = c.querySelector('.bv-new');
    const ch = c.querySelector('.vchip');
    return { name: c.querySelector('.vchip .al')?.lastChild?.textContent, badge: b?.textContent, role: b?.getAttribute('role'), aria: b?.getAttribute('aria-label'), tip: b?.getAttribute('title'), chipTip: ch?.getAttribute('title') ?? null, after: !!b && ch.compareDocumentPosition(b) === Node.DOCUMENT_POSITION_FOLLOWING && b.previousElementSibling === ch };
  }));
  const inv = chips.find((x) => x.name === 'color/text/inverse');
  check('16 새 Semantic 줄 — "N" 배지 · role=img · 읽기 이름 "새 Semantic"', !!inv && inv.badge === 'N' && inv.role === 'img' && inv.aria === 'New Semantic', JSON.stringify(inv));
  check('16 N 배지 툴팁 "color/gray/0을 가리켜요"(TR-P12 — 칩에는 없음) · 배지는 칩 바로 뒤(TR-D9)', inv?.tip === 'Alias of color/gray/0' && inv.chipTip === null && inv.after, JSON.stringify(inv));
  check('16 이미 있는 역할 줄은 "N" 없음', chips.find((x) => x.name === 'spacing/8')?.badge === undefined);
  const badgeStyle = await p.$eval('#bindTree .bv-new', (e) => { const cs = getComputedStyle(e); return [cs.backgroundColor, cs.color, cs.borderTopWidth, cs.fontWeight]; });
  check('16 "N" 배지 — 채운 바탕 color-primary(#0C8CE9 — DK-D10) · 흰 글자 · 테두리 없음 · 700(DS-2 Badge text-caption)', JSON.stringify(badgeStyle) === JSON.stringify(['rgb(12, 140, 233)', 'rgb(255, 255, 255)', '0px', '700']), JSON.stringify(badgeStyle));
  // N 안내 줄(ia-v4 §4.2 "N 안내 줄" · B.79)
  const note = () => p.$eval('#bindNewNote', (e) => {
    const cs = getComputedStyle(e); const b = e.querySelector('.ds-badge'); const r = e.getBoundingClientRect(); const top = document.querySelector('#bindAllRow span').getBoundingClientRect();
    return { hidden: e.hidden || cs.display === 'none', text: e.lastElementChild.textContent, badge: b.textContent, badgeHidden: b.getAttribute('aria-hidden'), badgeBg: getComputedStyle(b).backgroundColor, prev: e.previousElementSibling?.id, next: e.nextElementSibling?.id, border: [cs.borderTopWidth, cs.borderBottomWidth, cs.borderLeftWidth, cs.borderRightWidth].join(' '), bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, size: cs.fontSize, h: Math.round(r.height), left: Math.round(b.getBoundingClientRect().left - top.left), tab: e.querySelectorAll('button, a, [tabindex]').length };
  });
  const n1 = await note();
  check('B.79 N 안내 줄 — N 줄이 있으면 보임 · 문구 · 배지 "N"(aria-hidden · color-primary)', !n1.hidden && n1.text === 'Connects a new Semantic that aliases a Global' && n1.badge === 'N' && n1.badgeHidden === 'true' && n1.badgeBg === 'rgb(12, 140, 233)', JSON.stringify(n1));
  check('B.79 N 안내 줄 — 「모두 켜기」 줄 바로 다음 · 트리 바로 앞 · 배지 왼쪽 끝 = 「켠 곳만 연결해요」 왼쪽 끝', n1.prev === 'bindAllRow' && n1.next === 'bindTree' && n1.left === 0, JSON.stringify(n1));
  check('B.79 N 안내 줄 — 카드 아님(테두리 0 · 배경 투명 · 둥근 모서리 0) · 11px · 560에서 한 줄(높이 20) · 탭 정지점 없음', n1.border === '0px 0px 0px 0px' && n1.bg === 'rgba(0, 0, 0, 0)' && n1.radius === '0px' && n1.size === '11px' && n1.h === 20 && n1.tab === 0, JSON.stringify(n1));
  const badNote = await nestedCards(p);
  check('B.79 카드 안 카드 0 — 연결 화면(N 안내 줄)', badNote.length === 0, badNote.join(' · '));
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b79-on.png` : '/dev/null' }).catch(() => {});
  await p.click('#bindAllOff');
  check('B.79 N 안내 줄 — 모두 꺼도 그대로 보임', !(await note()).hidden && (await p.$$('#bindTree .bv-new')).length === 1);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b79-alloff.png` : '/dev/null' }).catch(() => {});
  await p.click('#bindAllOn');
  // N 줄 없는 결과가 오면 숨김 → N 줄이 다시 오면 보임(같은 요청에 답을 다시 흘려 넣는다)
  {
    const id = await lastReq(p, 'APPLY');
    await recv(p, { ...preview(id), candidates: [keep], bound: 1 });
    await recv(p, tsPrev(id, [], {}));
    const n2 = await note();
    check('B.79 N 안내 줄 — N 줄 없는 결과면 숨김(「모두 켜기」 줄은 보임)', n2.hidden && !(await p.$eval('#bindAllRow', (e) => e.hidden)) && (await p.$$('#bindTree .bv-new')).length === 0, JSON.stringify(n2));
    await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b79-none.png` : '/dev/null' }).catch(() => {});
    await recv(p, { ...preview(id), candidates: [newCand('n1'), newCand('n2'), keep], bound: 3 });
    await recv(p, tsPrev(id, [], {}));
    check('B.79 N 안내 줄 — N 줄이 다시 오면 보임', !(await note()).hidden);
  }
  await p.click('#btnApplyConfirm');
  const items = (await sent(p, 'APPLY_SELECTED')).at(-1).items;
  check('16 연결 요청 — 새 역할 정보만(바꾸기 · 풀기 없음)', items.some((i) => i.newRole?.name === 'color/text/inverse') && items.every((i) => !('fromVariableId' in i) && !('unbind' in i)), JSON.stringify(items));
  await p.close();
}

/* ---------- B.80 연결 중 숨김(ia-v4 §4.2 상태표 "연결 중" · "연결 실패" — LH-D1) ---------- */
{
  const p = await open(560, 'select');
  await openSel(p);
  const nr = { name: 'color/text/inverse', globalId: 'g0', scopes: ['TEXT_FILL'] };
  const newCand = (id) => ({ nodeId: id, field: 'fills', index: 0, currentValue: '#ffffff', variableId: 'new:color/text/inverse', variableName: 'color/text/inverse', tier: 2, variableValue: '#ffffff', newRole: nr, newRoleGlobalName: 'color/gray/0' });
  const keep = { nodeId: 'n1', field: 'paddingLeft', currentValue: '8', variableId: 'vA', variableName: 'spacing/8', tier: 2 };
  await found(p, { candidates: [newCand('n1'), newCand('n2'), keep], bound: 3 });
  await p.click('[data-k="todo-link"]');
  // 끈 줄 하나 · 접은 머리 하나 — 실패 뒤에도 그대로인지 본다
  await p.click('#bindTree .tr-row:has(.bv-new) .bv-switch');
  const heads = await p.$$eval('#bindTree .tr-head', (e) => e.map((h) => h.dataset.tkey));
  const lastHead = heads.at(-1);
  await p.click(`#bindTree .tr-head[data-tkey="${lastHead}"] .tr-car`);
  const before = { list: await bindList(p), foot: await p.textContent('#btnApplyConfirm') };
  const focusedId = () => p.evaluate(() => document.activeElement?.id ?? '');
  const shown = (sel) => p.$eval(sel, (e) => !e.hidden && e.closest('[hidden]') == null && e.getClientRects().length > 0);
  const parts = async () => ({ all: await shown('#bindAllRow'), note: await shown('#bindNewNote'), rows: (await p.$$('#bindTree .tr')).length, foot: await shown('#bindFoot') });
  const b0 = await parts();
  check('B.80 연결 전 — 「모두 켜기」 줄 · N 안내 줄 · 트리 · 아래 고정 버튼 보임', b0.all && b0.note && b0.rows > 0 && b0.foot, JSON.stringify(b0));
  await p.focus('#btnApplyConfirm');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(40);
  check('B.80 연결 요청을 보냄', (await sent(p, 'APPLY_SELECTED')).length === 1);
  const b1 = await parts();
  check('B.80 연결 중 — 스위치를 누르지 않아도 「모두 켜기」 줄 · N 안내 줄 · 트리 · 아래 고정 버튼 숨김 · 진행 띠 "연결 중…"', !b1.all && !b1.note && b1.rows === 0 && !b1.foot && (await shown('#applyProgress')) && (await p.textContent('#applyProgress')).includes('Connecting'), JSON.stringify(b1));
  check('B.80 연결 중 — 포커스는 머리의 ←(btnSubBack)', (await focusedId()) === 'btnSubBack', await focusedId());
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b80-linking.png` : '/dev/null' }).catch(() => {});
  await recv(p, { type: 'ERROR', message: 'Connection failed', op: 'APPLY_SELECTED' });
  await p.waitForTimeout(40);
  const b2 = await parts();
  const after = { list: await bindList(p), foot: await p.textContent('#btnApplyConfirm') };
  check('B.80 연결 실패 뒤 — 「모두 켜기」 줄 · N 안내 줄 · 트리 · 아래 고정 버튼 다시 보임 · 오류 상자 [다시 시도]', b2.all && b2.note && b2.rows === b0.rows && b2.foot && (await shown('#applyStatus .retry-btn')), JSON.stringify(b2));
  check('B.80 연결 실패 뒤 — 끈 줄 · 접힘 · [{o}곳 연결] 그대로(연결 전과 같음)', JSON.stringify(after) === JSON.stringify(before), JSON.stringify({ before, after }));
  check('B.80 연결 실패 뒤 — 포커스는 ←에 그대로', (await focusedId()) === 'btnSubBack', await focusedId());
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b80-failed.png` : '/dev/null' }).catch(() => {});
  const bad = await nestedCards(p);
  check('B.80 카드 안 카드 0 — 연결 실패 뒤 연결 화면', bad.length === 0, bad.join(' · '));
  await p.close();
}

/* ---------- 14 할 일 버튼 둘 — 컴포넌트 기능 없음(ia-v4 §0 "컴포넌트 삭제 S-1b" · §4.1 · B.38) ---------- */
{
  // v4 §4.1 할 일 — [변수 만들기] · [이름 정리] 둘(선택이 없으면 잠금)
  const p = await open(560, 'select');
  const todo = await p.$$eval('#selTools button', (e) => e.map((b) => b.id));
  check('14 할 일 버튼 둘 — [변수 만들기] · [이름 정리]', JSON.stringify(todo) === '["btnGoMake","btnGoRename"]' && (await visible(p, '#btnGoMake')) && (await visible(p, '#btnGoRename')) && !(await p.textContent('#selTools')).includes('할 일'), JSON.stringify(todo));
  // DS-3a S3-D1 — 할 일 줄은 맨 위 카드 안 마지막 줄 · 아래 고정 아님 · 버튼 lg 32 · 같은 폭(±1)
  const tl = await p.$eval('#selTools', (e) => { const bs = Array.from(e.querySelectorAll('button')).map((b) => b.getBoundingClientRect()); return { inTop: !!e.closest('#selCards > .sel-card.top') && e.parentElement.lastElementChild === e, pos: getComputedStyle(e).position, h: bs.map((r) => Math.round(r.height)), w: bs.map((r) => r.width), right: Math.round(bs.at(-1).right), boxRight: Math.round(e.getBoundingClientRect().right) }; });
  check('14 할 일 줄 — 맨 위 카드 마지막 줄 · position ≠ sticky · 높이 32 · B.117 VM-D1 오른쪽 정렬 · 글자만큼 폭', tl.inTop && tl.pos !== 'sticky' && tl.h.every((h) => h === 32) && tl.w.every((w) => w < 200) && Math.abs(tl.right - tl.boxRight) <= 1, JSON.stringify(tl));
  check('14 #btnGoComponents · #structureCard · .beta-badge가 문서에 없다', (await p.$('#btnGoComponents')) === null && (await p.$('#structureCard')) === null && (await p.$$('.beta-badge')).length === 0);
  check('14 설정에 켜기 체크박스 없음', (await p.$('#componentsBeta')) === null);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/s1b-home-nosel.png` : '/dev/null' }).catch(() => {});
  await recv(p, PREREQ);
  await recv(p, sel(1, 0));
  // 컴포넌트 하위 화면으로 가는 길([data-go-sub="structure"])도 없다(§0 S1b-P1 ②)
  await goSub(p, 'structure');
  check('14 [data-go-sub="structure"] 길 없음 — 첫 화면 그대로', (await visible(p, '#selHome')) && (await p.$eval('#subHead', (e) => e.hidden)));
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/s1b-home.png` : '/dev/null' }).catch(() => {});
  await p.click('#btnGoMake');
  await p.waitForTimeout(30);
  check('14 [변수 만들기] → 만들기 화면', (await visible(p, '#makeScreen')) && (await p.textContent('#subTitle')) === 'Create variables');
  await p.click('#btnSubBack');
  check('14 ← → 첫 화면 · 포커스는 [변수 만들기]', (await visible(p, '#selHome')) && (await p.evaluate(() => document.activeElement?.id)) === 'btnGoMake');
  await p.close();
}

/* ---------- 17 변수 만들기 화면(IA v4 §4.3 · B.4) — Global · Semantic · 텍스트 스타일 트리 · 실행 순서 ---------- */
{
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), ids: ['w1'], firstName: 'Card' });
  await goSub(p, 'make');
  await p.waitForTimeout(50);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  const sc = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
  check('17 들어오면 추출 + 텍스트 스타일 후보(조용한 읽기 · 기준 nodeIds · reqId)', ex?.nodeIds?.[0] === 'w1' && typeof ex?.reqId === 'number' && sc?.nodeIds?.[0] === 'w1' && typeof sc?.reqId === 'number' && !(await visible(p, '#applyProgress')));
  check('17 읽는 중 — 위 줄 "선택을 읽는 중…" · 버튼 잠금', (await p.textContent('#makeTopText')) === 'Reading selection…' && (await locked(p, '#btnMakeRun')));
  check('B.12 읽는 중 자리 줄은 머리 띠 없음(배경 투명)', await p.$$eval('#makeTree .tr.tr-head', (e) => e.length > 0 && e.every((r) => !r.classList.contains('tr-group') && getComputedStyle(r).backgroundColor === 'rgba(0, 0, 0, 0)')));
  check('17 머리 "← 변수 만들기" · 오른쪽 "Card에서 찾은 값"', (await p.textContent('#subTitle')) === 'Create variables' && (await p.textContent('#subRight')) === 'Card · values found');
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [
    { name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 4 },
    { name: 'spacing/8', category: 'gap', value: 8, sources: ['itemSpacing'], count: 2 },
    { name: 'font-size/14', category: 'fontSize', value: 14, sources: ['fontSize'], count: 3 },
  ] });
  await p.waitForTimeout(50);
  const mpl = await pillLook(p, '#makeTabs');
  check('VF-D36 만들기 화면 탭 알약 — 고른 탭 검은 채움 · 흰 글 · 고르지 않은 탭 바탕 없음 · 높이 28 · 줄 아래 선 없음', pillOk(mpl), JSON.stringify(mpl));
  const pv = (await sent(p, 'CREATE_TOKENS')).at(-1);
  check('TR-D1 만들기 트리 머리 줄 — 띠 없음 · 위 선(첫 머리 0)', await p.$$eval('#makeTree .tr-head', (e) => e.length > 0 && e.every((h, i) => !h.classList.contains('tr-group') && getComputedStyle(h).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(h).borderTopWidth === (i === 0 ? '0px' : '1px'))));
  check('17 만들 수 미리보기 — preview · reqId · 켠 줄만(글자 종류는 기본 끔)', pv?.preview === true && typeof pv.reqId === 'number' && JSON.stringify(pv.tokens.map((x) => x.name)) === JSON.stringify(['spacing/16', 'spacing/8']), JSON.stringify(pv?.tokens?.map((x) => x.name)));
  await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: 1, updated: 0, summary: '', roles: 1, skippedManual: 0,
    tokenStates: { 'spacing/16': { state: 'new' }, 'spacing/8': { state: 'update' } }, roleRows: [{ name: 'spacing/card/gap', global: 'spacing/16', token: 'spacing/16' }] });
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc.reqId, warnings: [], existing: [{ name: 'body/medium', sig: '99|0|0|Inter|Regular' }],
    styles: [{ name: 'body/medium', fontSize: 14, lineHeight: 20, letterSpacing: 0, family: 'Inter', style: 'Regular', count: 3, nodeIds: ['t1'] }] });
  await p.waitForTimeout(50);
  check('B.32 ① Text Style 후보는 처음 끔 — 만들 수에 " · 스타일" 없음', (await p.textContent('#makeCount')) === '1 Global · 1 Semantic', await p.textContent('#makeCount'));
  check('B.32 ⑥ 처음엔 겹침 점 없음(켠 줄이 없어 겹침 판정 없음) · 실행 잠그지 않음', !(await p.$('#makeTab-ts .mk-dot:not([hidden])')) && !(await locked(p, '#btnMakeRun')), JSON.stringify([await p.$$eval('#makeTab-ts .mk-dot', (e) => e.map((x) => x.outerHTML)), await locked(p, '#btnMakeRun')]));
  check('17 Text Style 탭 줄에 .ts-off 없음 · 요약은 tsSummary 글 그대로(KRDS 크기 표시 없음 — text-style-krds §4)', await p.evaluate(() => { const m = [...document.querySelectorAll('#makeTabs [role="tab"]')].find((x) => x.textContent.startsWith('Text Style')); m?.click(); const sub = document.querySelector('#makeTree .vchip .vl'); const ok = !!sub && document.querySelectorAll('#makeTree .ts-off').length === 0 && sub.children.length === 0 && sub.textContent.startsWith('Inter') && !/[○⚠]/.test(sub.textContent); document.getElementById('makeTab-global')?.click(); return ok; }));
  check('17 탭 — Global*(고름) · Semantic · 텍스트 스타일, 개수 = 총 줄 수', JSON.stringify(await tabsOf(p)) === JSON.stringify(['Global3*', 'Semantic1', 'Text Style1']), JSON.stringify(await tabsOf(p)));
  const heads = await p.$$eval('#makeTree .tr-head', (e) => e.map((x) => `${x.querySelector('.tr-name').textContent} ${x.querySelector('.tr-cnt').textContent}`));
  check('17 Global 탭 — 종류 머리만(묶음 머리 없음) · 글자(꺼져 접힘)', JSON.stringify(heads) === JSON.stringify(['Spacing 2', 'Typography 1']) && (await p.getAttribute('#makeTree [data-tkey="gk:text"]', 'aria-expanded')) === 'false', JSON.stringify(heads));
  check('17 Global 탭 도구 줄 — "켠 값만 만들거나 있는 변수에 연결해요" · ⓘ 없음 · 모두 켜기 · 끄기', (await p.textContent('#makeTopText')) === 'Only turned-on values get created or connected' && !(await visible(p, '#makeInfo')) && (await visible(p, '#makeAllOn')));
  check('17 상태 태그 "있음"(update — 칩 뒤, TR-D9) · "2곳"(S-2 — 그 값의 빈 자리 수) · 옅은 칸에 종류 표시 없음', (await p.textContent('#makeTree [data-tkey="g:spacing/8"]')).includes('Exists') && (await p.$eval('#makeTree [data-tkey="g:spacing/8"] .tr-tag', (e) => e.previousElementSibling?.classList.contains('vchip'))) && (await p.textContent('#makeTree [data-tkey="g:spacing/8"] .tr-lt')) === '2 spots' && (await p.$$eval('#makeTree [data-tkey^="g:"] .vchip .bv-mark', (e) => e.length)) === 0 && (await p.textContent('#makeTree [data-tkey="g:spacing/8"] .vchip .al')) === '→ spacing/8');
  // 탭 키보드 — → 로 Semantic(바로 고름)
  await p.focus('#makeTab-global');
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(20);
  check('17 → 키로 Semantic 탭 — 포커스 · 고름 · 도구 줄 ⓘ · 링크 없음', (await p.evaluate(() => document.activeElement?.id)) === 'makeTab-semantic' && (await p.getAttribute('#makeTab-semantic', 'aria-selected')) === 'true' && (await p.textContent('#makeTopText')) === 'Created along with turned-on Globals' && (await visible(p, '#makeInfo')) && !(await visible(p, '#makeAllOn')) && (await p.getAttribute('#makePanel', 'aria-labelledby')) === 'makeTab-semantic');
  check('17 Semantic 탭 — 종류 머리 › Semantic 줄(왼쪽 숫자 견본 값 "16" — B.117 VM-D5 · 옅은 칸 "→ spacing/16" · "= …" 글 · .bv-mark 없음 — TR-D10)', (await p.textContent('#makeTree .tr-row .tr-lt')) === 'spacing/card/gap' && (await p.textContent('#makeTree .tr-row .vchip .al')) === '→ spacing/16' && (await p.$eval('#makeTree .tr-row .tr-lead', (e) => e.classList.contains('val') && e.textContent === '16' && !e.querySelector('svg'))) && !(await p.textContent('#makeTree')).includes('= spacing/16') && (await p.$$eval('#makeTree .bv-mark', (e) => e.length)) === 0);
  await p.focus('#makeInfo');
  await p.waitForTimeout(20);
  const tipUp = () => p.$eval('#uiTip', (e) => !e.hidden && e.classList.contains('show'));
  const tipShown = await tipUp();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(20);
  check('17 ⓘ 포커스 = 툴팁 · Esc는 툴팁만 닫음(화면에 남음)', tipShown && !(await tipUp()) && (await visible(p, '#makeScreen')), JSON.stringify([tipShown, await tipUp(), await visible(p, '#makeScreen')]));
  await p.click('#makeTab-ts');
  await p.waitForTimeout(20);
  check('17 텍스트 스타일 탭 — 머리 없이 줄 · "켠 스타일만 만들어요" · 모두 켜기 · 끄기', (await p.$$eval('#makeTree .tr-head', (e) => e.length)) === 0 && (await p.$$eval('#makeTree [data-tkey^="t:"]', (e) => e.length)) === 1 && (await p.textContent('#makeTopText')) === 'Only turned-on text styles get created' && (await visible(p, '#makeAllOff')));
  check('B.32 ① Text Style 줄 처음 끔(스위치 · 끈 줄 모양)', (await p.getAttribute('#makeTree [data-tkey^="t:"] .bv-switch', 'aria-checked')) === 'false' && (await p.$eval('#makeTree [data-tkey^="t:"]', (e) => e.classList.contains('off'))));
  await p.click('#makeTree [data-tkey^="t:"] .bv-switch'); // 사용자가 켬(B.32 ②)
  await p.waitForTimeout(20);
  check('B.32 ② 줄 하나 켬 → 켬 · 만들 수 " · 텍스트 스타일 1개"', (await p.getAttribute('#makeTree [data-tkey^="t:"] .bv-switch', 'aria-checked')) === 'true' && (await p.textContent('#makeCount')).endsWith(' · 1 text style'), await p.textContent('#makeCount'));
  await p.click('#makeTab-global');
  await p.waitForTimeout(20);
  check('17 겹침 잠금 중 다른 탭이면 텍스트 스타일 탭에 주황 점(aria-label = 사유)', (await visible(p, '#makeTab-ts .mk-dot')) && (await p.getAttribute('#makeTab-ts .mk-dot', 'aria-label')) === 'A text style with this name exists');
  check('17 만들 수 잘림 없음 · 두 줄 이하', await p.$eval('#makeCount', (e) => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().height <= 32));
  check('17 만들 수 "Global 1개 · Semantic 1개 · 텍스트 스타일 1개" · [변수 1개 만들기]', (await p.textContent('#makeCount')) === '1 Global · 1 Semantic · 1 text style' && (await p.textContent('#btnMakeRun')) === 'Create 1 variable', await p.textContent('#makeCount'));
  check('17 기존 스타일과 이름이 같고 값이 다름 → 실행 잠금 "이미 있는 스타일 이름이에요"', (await locked(p, '#btnMakeRun')) && (await lockMsg(p, '#btnMakeRun')) === 'A text style with this name exists');
  // 이름 고치기 — 더블클릭 → 칸 → Enter 저장
  await p.click('#makeTab-ts');
  await p.waitForTimeout(20);
  await p.dblclick('#makeTree [data-tkey^="t:"] .vchip .al');
  await p.waitForTimeout(30);
  await p.fill('#makeTree input.tr-edit', 'body/base');
  await p.keyboard.press('Enter');
  check('17 이름 고치기 → 잠금 풀림', !(await locked(p, '#btnMakeRun')) && (await p.textContent('#makeTree [data-tkey^="t:"]')).includes('body/base'));
  // 모두 끄기는 고른 탭(텍스트 스타일)의 줄만
  await p.click('#makeAllOff');
  await p.waitForTimeout(20);
  check('17 텍스트 스타일 탭 모두 끄기 — 스타일만 끔(Global 줄 그대로)', (await p.getAttribute('#makeTree [data-tkey^="t:"] .bv-switch', 'aria-checked')) === 'false' && (await p.textContent('#makeCount')) === '1 Global · 1 Semantic');
  await p.click('#makeAllOn');
  await p.click('#makeTab-global');
  await p.waitForTimeout(20);
  check('17 만든 뒤 체크 3개(바로 연결 켬)', (await p.$$eval('#makeOpts input[type="checkbox"]', (e) => e.length)) === 3 && (await p.$eval('#makeOptLink', (e) => e.checked)));
  // 실행: 만들기 → 텍스트 스타일 → 연결
  const exBefore = (await sent(p, 'EXTRACT')).length;
  const scBefore = (await sent(p, 'SCAN_TEXT_STYLES')).length;
  await p.click('#btnMakeRun');
  await p.waitForTimeout(50);
  const cr = (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1);
  check('17 실행 만들기 — 켠 줄 토큰 · reqId · 다시 추출하지 않음', !!cr && cr.tokens.length === 2 && typeof cr.reqId === 'number' && (await sent(p, 'EXTRACT')).length === exBefore, JSON.stringify({ n: cr?.tokens?.length, r: cr?.reqId, ex: (await sent(p, 'EXTRACT')).length }));
  check('17 실행 중 — 트리 잠금 · 진행 "1/3단계" · [취소]', (await visible(p, '#btnMakeCancel')) && (await p.textContent('#makeProgText')).includes('Step 1/3'), await p.textContent('#makeProgText'));
  await recv(p, { ...sel(0, 0), count: 0, ids: [] }); // 실행 중 선택이 풀림 — 기준이 없어져도 진행 화면으로 돌아오는 길은 열림(B.76)
  await p.click('#btnSubBack');
  await p.waitForTimeout(30);
  check('B.76 실행 중 기준 없음 → 할 일 [변수 만들기] 열림 · [이름 정리] 잠금', !(await locked(p, '#btnGoMake')) && (await locked(p, '#btnGoRename')));
  check('B.146 NS-D3 만들기 실행 중 기준 없음 → 링크 줄 숨김 · 할 일 줄 보임 · 제목 그대로', (await p.$$('#selCards .ns-links')).length === 0 && (await visible(p, '#selTools')) && (await p.textContent('#selCards .sel-card .t')) === 'Select layers to connect them to variables');
  await p.click('#btnGoMake');
  await p.waitForTimeout(30);
  check('B.76 실행 중 기준 없음 → [변수 만들기]로 진행 화면에 다시 들어옴', (await visible(p, '#makeScreen')) && (await visible(p, '#btnMakeCancel')));
  await recv(p, { ...sel(1, 0), ids: ['other'] }); // 실행 중 선택이 바뀌어도 기준은 그대로
  await recv(p, { type: 'CREATE_RESULT', reqId: cr.reqId, created: 1, updated: 1, summary: '', roles: 1, skippedManual: 0 });
  await p.waitForTimeout(80);
  const ts = (await sent(p, 'CREATE_TEXT_STYLES')).at(-1);
  check('17 텍스트 스타일 — 다시 스캔 없이 켠 줄(고친 이름) · applyTo = 시작 때 기준', ts?.styles?.[0]?.name === 'body/base' && ts.applyTo?.[0] === 'w1' && (await sent(p, 'SCAN_TEXT_STYLES')).length === scBefore, String((await sent(p, 'SCAN_TEXT_STYLES')).length));
  await recv(p, { type: 'TEXT_STYLES_RESULT', reqId: ts.reqId, created: 1, updated: 0, bound: 1, missing: ['title: couldn\'t load font, skipped values — “Gone Bold”'], notes: [], applied: 3, applySkipped: 0 });
  await p.waitForTimeout(80);
  const ap = (await sent(p, 'APPLY')).filter((m) => m.preview === false).at(-1);
  check('17 연결 — APPLY(preview 아님) · skipTextStyleNodes · 시작 때 기준 · reqId', !!ap && ap.skipTextStyleNodes === true && ap.nodeIds?.[0] === 'w1' && typeof ap.reqId === 'number', JSON.stringify(ap));
  check('17 실행 중 [연결] 잠금', await locked(p, '#btnApplyConfirm'));
  await recv(p, { type: 'APPLY_RESULT', bound: 5, skipped: 0, reasons: {}, preview: false, newRoles: 0, reqId: ap.reqId });
  await wizTs(p, ap.reqId);
  await p.waitForTimeout(120);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b7-make-done-missing.png` : '/dev/null' }).catch(() => {});
  check('17 다 됨 → 첫 화면 · 상태 줄 "… 텍스트 스타일 1개(글자 3개) · 알림 1개 · 5곳 연결"(글꼴 알림이 있어도 연결까지 돈다) · 툴팁에 알림 글', (await visible(p, '#selHome')) && (await toastText(p)) === 'Created 2 Global · 1 Semantic and connected 5 spots · 1 text style (3 text layers) · 1 to check' && (await toastTip(p)).includes("title: couldn't load font") && (await toastTip(p)).includes('“Gone Bold”'), await toastText(p));
  check('17 실행 결과로 연결 화면 글("{n}곳 연결 · ⌘Z로 되돌리기")을 쓰지 않음 — 만들기 문장형', !(await toastText(p)).includes('spots · ⌘Z to undo') && (await toastText(p)).includes('and connected'));
  await p.close();
}
{
  // 일부 실패(연결 0곳) — 결과만 · [닫기] 하나 / 바로 연결 끔 → 상태 줄 [연결하기 →] / 무료
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
  await recv(p, { ...sel(1, 0), ids: ['w2'] });
  await goSub(p, 'make');
  await p.waitForTimeout(30);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 1 }] });
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(p, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles: [] });
  await p.waitForTimeout(30);
  await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).at(-1).reqId, preview: true, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: { 'spacing/16': { state: 'new' } }, roleRows: [] });
  await p.waitForTimeout(30);
  check('17 스타일 후보 0 → 텍스트 스타일 탭 없음 · Semantic 탭은 남음(0)', JSON.stringify(await tabsOf(p)) === JSON.stringify(['Global1*', 'Semantic0']), JSON.stringify(await tabsOf(p)));
  await p.click('#makeTab-semantic');
  await p.waitForTimeout(20);
  check('17 Semantic r = 0 → 탭 안 "만들 Semantic이 없어요"(트리 없음)', (await visible(p, '#makeTabNote')) && (await p.textContent('#makeTabNote')) === 'No Semantic to create' && !(await visible(p, '#makeTree')));
  await p.click('#makeTab-global');
  await p.waitForTimeout(20);
  await p.click('#btnMakeRun');
  await p.waitForTimeout(30);
  await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1).reqId, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0 });
  await p.waitForTimeout(60);
  const ap = (await sent(p, 'APPLY')).filter((m) => m.preview === false).at(-1);
  await recv(p, { type: 'APPLY_RESULT', bound: 0, skipped: 0, reasons: { 'no-match': 2 }, preview: false, reqId: ap.reqId });
  await wizTs(p, ap.reqId);
  await p.waitForTimeout(80);
  const res = await p.$$eval('#makeResults .tr-head', (e) => e.map((x) => x.textContent));
  check('17 일부 실패 — 화면에 남고 단계별 결과 · 끈 단계는 "껐음" · [닫기] 하나', (await visible(p, '#makeResults')) && res.some((x) => x.includes('Connect') && x.includes('no values match a variable')) && res.some((x) => x.includes('Turned off')) && (await p.textContent('#btnMakeRun')) === 'Close' && !(await visible(p, '#makeOpts')), JSON.stringify(res));
  await p.click('#btnMakeRun');
  check('17 [닫기] → 첫 화면', await visible(p, '#selHome'));
  await p.close();
}
{
  // 연결 0곳이어도 이유가 '이미 모두 연결됨'뿐이면 ✓ · 다 됨(2026-11-19 사용자 결정 — ia-v4 §4.3 "연결 0곳 사유")
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
  await recv(p, { ...sel(1, 0), ids: ['w2b'] });
  await goSub(p, 'make');
  await p.waitForTimeout(30);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 1 }] });
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(p, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles: [] });
  await p.waitForTimeout(30);
  await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).at(-1).reqId, preview: true, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: { 'spacing/16': { state: 'new' } }, roleRows: [] });
  await p.waitForTimeout(30);
  check('17b 스타일 후보 0 → 텍스트 스타일 탭 없음 · Semantic 탭은 남음(0)', JSON.stringify(await tabsOf(p)) === JSON.stringify(['Global1*', 'Semantic0']), JSON.stringify(await tabsOf(p)));
  await p.click('#makeTab-semantic');
  await p.waitForTimeout(20);
  check('17b Semantic r = 0 → 탭 안 "만들 Semantic이 없어요"(트리 없음)', (await visible(p, '#makeTabNote')) && (await p.textContent('#makeTabNote')) === 'No Semantic to create' && !(await visible(p, '#makeTree')));
  await p.click('#makeTab-global');
  await p.waitForTimeout(20);
  await p.click('#btnMakeRun');
  await p.waitForTimeout(30);
  await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1).reqId, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0 });
  await p.waitForTimeout(60);
  const ap = (await sent(p, 'APPLY')).filter((m) => m.preview === false).at(-1);
  await recv(p, { type: 'APPLY_RESULT', bound: 0, skipped: 0, reasons: { 'already-bound': 3 }, preview: false, reqId: ap.reqId });
  await wizTs(p, ap.reqId);
  await p.waitForTimeout(80);
  check('17 연결 0곳 · 이미 모두 연결됨 → 결과 화면에 머물지 않고 첫 화면(다 됨)', (await visible(p, '#selHome')) && !(await visible(p, '#makeResults')), await toastText(p));
  await p.close();
}
{
  // B.36 — 끈 값만 남은 연결 0곳(make-off만 · already-bound 없음)도 ✓ · 다 됨(2026-11-24, ia-v4 §4.3 "연결 0곳 사유"). 17과 같은 흐름
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
  await recv(p, { ...sel(1, 0), ids: ['w2c'] });
  await goSub(p, 'make');
  await p.waitForTimeout(30);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 1 }] });
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(p, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles: [] });
  await p.waitForTimeout(30);
  await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).at(-1).reqId, preview: true, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: { 'spacing/16': { state: 'new' } }, roleRows: [] });
  await p.waitForTimeout(30);
  await p.click('#makeTab-semantic');
  await p.waitForTimeout(20);
  await p.click('#makeTab-global');
  await p.waitForTimeout(20);
  await p.click('#btnMakeRun');
  await p.waitForTimeout(30);
  await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1).reqId, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0 });
  await p.waitForTimeout(60);
  const ap = (await sent(p, 'APPLY')).filter((m) => m.preview === false).at(-1);
  await recv(p, { type: 'APPLY_RESULT', bound: 0, skipped: 0, reasons: { 'make-off': 2 }, preview: false, reqId: ap.reqId });
  await wizTs(p, ap.reqId);
  await p.waitForTimeout(80);
  check('B.36 연결 0곳 · 남은 곳은 끈 값(make-off) → ✓ · 결과 화면에 머물지 않고 첫 화면(다 됨)', (await visible(p, '#selHome')) && !(await visible(p, '#makeResults')), await toastText(p));
  await p.close();
}
{
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
  await recv(p, { ...sel(1, 0), ids: ['w3'] });
  await goSub(p, 'make');
  await p.waitForTimeout(30);
  check('17 무료 — 텍스트 스타일 후보를 읽지 않음', (await sent(p, 'SCAN_TEXT_STYLES')).length === 0);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 1 }, { name: 'radius/8', category: 'radius', value: 8, sources: ['topLeftRadius'], count: 1 }] });
  await p.waitForTimeout(30);
  // 무료 규칙(F4 — §4.3 "무료 — 무료 규칙 PR 뒤"): 미리보기는 globalOnly 없이(Semantic 탭 줄 · r을 받으려고)
  const pv = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
  check('17 무료 — 미리보기는 globalOnly 없이', !!pv && pv.globalOnly === undefined, JSON.stringify(pv));
  await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: 2, updated: 0, summary: '', roles: 1, skippedManual: 0, tokenStates: {}, roleRows: [{ name: 'spacing/card/gap', global: 'spacing/16', token: 'spacing/16' }] });
  await p.waitForTimeout(30);
  check('17 무료 — 두 줄 라벨 상자 "무료: Global 변수만" / "🔒 Semantic · 텍스트 스타일 · 다크 모드 · 라이선스 →"', (await visible(p, '#makeFree')) && (await p.$eval('#makeFree', (e) => e.innerText.replace(/\s+/g, ' ').trim())) === 'Free: Global variables only 🔒 Semantic · text styles · Dark mode · License →', await p.$eval('#makeFree', (e) => e.innerText));
  check('17 무료 — Global 탭 스위치 · 모두 켜기 · 끄기 · 도구 줄 "켠 값만 만들거나 있는 변수에 연결해요"', (await p.$$eval('#makeTree .bv-switch', (e) => e.length)) > 0 && (await visible(p, '#makeAllOn')) && (await p.textContent('#makeTopText')) === 'Only turned-on values get created or connected');
  check('17 무료 — 만들 수 "Global 2개" · [변수 2개 만들기] · 다크 잠금', (await p.textContent('#makeCount')) === '2 Global' && (await p.textContent('#btnMakeRun')) === 'Create 2 variables' && !(await locked(p, '#btnMakeRun')) && (await locked(p, '#makeOptDark')), await p.textContent('#makeCount'));
  await p.click('#makeTab-semantic');
  await p.waitForTimeout(20);
  check('17 무료 Semantic 탭 — 보기만(스위치 없음) · "🔒 Semantic은 유료예요 · 라이선스 →" · ⓘ 없음', (await p.$$eval('#makeTree .bv-switch', (e) => e.length)) === 0 && (await p.textContent('#makeTopText')) === '🔒 Semantic variables are Pro · ' && (await visible(p, '#makeSemLic')) && !(await visible(p, '#makeInfo')) && !(await visible(p, '#makeAllOn')));
  await p.click('#makeTab-global');
  await p.click('#makeAllOff');
  await p.waitForTimeout(30);
  check('17 무료 — Global 모두 끄면 [변수 만들기] 잠금(사유 "만들 값을 켜 주세요")', (await lockMsg(p, '#btnMakeRun')) === 'Turn on values to create');
  await p.click('#makeAllOn');
  await p.waitForTimeout(300);
  const pv2 = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
  await recv(p, { type: 'CREATE_RESULT', reqId: pv2.reqId, preview: true, created: 2, updated: 0, summary: '', roles: 1, skippedManual: 0, tokenStates: {}, roleRows: [] });
  await p.waitForTimeout(30);
  await p.click('#makeOptLink'); // 바로 연결 끔
  await p.click('#makeOptRename'); // 이름 정리 켬
  await p.click('#btnMakeRun');
  await p.waitForTimeout(30);
  const cr = (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1);
  check('17 무료 실행 — 만들기(Global만 · globalOnly) 먼저', !!cr && cr.globalOnly === true && cr.tokens.length === 2 && typeof cr.reqId === 'number', JSON.stringify(cr));
  await recv(p, { type: 'CREATE_RESULT', reqId: cr.reqId, created: 2, updated: 0, summary: '', roles: 0, skippedManual: 0 });
  await p.waitForTimeout(60);
  const rn = (await sent(p, 'RENAME')).at(-1);
  check('17 무료 실행 — 이어 이름 정리(기준 nodeIds · reqId) · 다크 없음', rn?.apply === true && rn.nodeIds?.[0] === 'w3' && typeof rn.reqId === 'number' && (await sent(p, 'GENERATE_DARK_MODE')).length === 0);
  await recv(p, { type: 'RENAME_RESULT', reqId: rn.reqId, changes: [{ id: 'a', before: 'Frame', after: 'card' }], nodes: [], applied: true });
  await p.waitForTimeout(100);
  check('17 무료 다 됨 — "Global 2개 · 이름 1개 정리 · 연결은 아직 안 했어요" + [연결하기 →](무료 꼬리 없음)', (await toastText(p)) === 'Created 2 Global variables · Renamed 1 layer · Not connected yet' && (await toastAct(p)) === 'Connect →', await toastText(p));
  await p.close();
}

/* ---------- 18 이름 정리 화면(IA v4 §4.4 · B.4) — 소속 트리 · 스위치 · [k개 이름 바꾸기] ---------- */
{
  const p = await open(560, 'select');
  await recv(p, PREREQ);
  await recv(p, { ...sel(1, 0), ids: ['r0'], firstName: 'Product card' });
  await p.click('#btnGoRename');
  await p.waitForTimeout(30);
  const rq = (await sent(p, 'RENAME')).at(-1);
  check('18 들어오면 미리보기(조용한 읽기 · 기준 nodeIds · reqId)', rq?.apply === false && rq.nodeIds?.[0] === 'r0' && typeof rq.reqId === 'number');
  await recv(p, { type: 'RENAME_RESULT', reqId: rq.reqId, applied: false, changes: [], nodes: [
    { id: 'r0', name: 'Product card', type: 'FRAME', depth: 0, parentId: null, keep: 'root' },
    { id: 'a', name: 'Frame 12', type: 'FRAME', depth: 1, parentId: 'r0', after: 'card-header', role: 'card-header' },
    { id: 'a1', name: 'Ellipse 2', type: 'ELLIPSE', depth: 2, parentId: 'a', after: 'avatar' },
    { id: 'k', name: 'Title', type: 'TEXT', depth: 1, parentId: 'r0', keep: 'text', role: 'title' },
  ] });
  await p.waitForTimeout(30);
  const rows = await p.$$eval('#renameTree .tr', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  check('TR-D1 이름 정리 트리 머리 줄 — 띠 없음 · 이름 12px 700(DK-D4) --text-2(맥락 머리 따로 회색 없음 — .muted 없음)', await p.$$eval('#renameTree .tr-head', (e) => e.length > 0 && e.every((h) => !h.classList.contains('tr-group') && getComputedStyle(h).backgroundColor === 'rgba(0, 0, 0, 0)' && !h.querySelector('.tr-name.muted') && getComputedStyle(h.querySelector('.tr-name')).fontWeight === '700' && getComputedStyle(h.querySelector('.tr-name')).color === 'rgb(179, 179, 179)')));
  check('18 소속 트리 — 그대로 조상 머리 "Product card 2개" · 바꿀 줄 · 보존 줄 숨김', rows.length === 3 && rows[0].includes('Product card') && rows[0].endsWith('2') && rows[1].includes('Frame 12') && rows[1].includes('card-header') && !rows.some((x) => x.includes('Title')), JSON.stringify(rows));
  check('18 머리 오른쪽 "Product card · 바꿀 이름 2개" · [2개 이름 바꾸기]', (await p.textContent('#subRight')) === 'Product card · 2 names to change' && (await p.textContent('#btnRename')) === 'Rename 2');
  await p.click('#renameTree [data-tkey="a1"] .bv-switch');
  check('18 하나 끔 → 머리 스위치 일부 · [1개 이름 바꾸기]', (await p.getAttribute('#renameTree [data-tkey="r0"] .bv-switch', 'aria-checked')) === 'mixed' && (await p.textContent('#btnRename')) === 'Rename 1');
  await p.click('#btnRename');
  const ap = (await sent(p, 'RENAME_APPLY')).at(-1);
  check('18 바꾸기 — 켠 줄 + 이름 그대로인 노드의 역할만(roleOnly) · reqId', !!ap && typeof ap.reqId === 'number' && JSON.stringify(ap.items.map((i) => i.id)) === JSON.stringify(['a', 'k']) && ap.items[1].after === 'Title', JSON.stringify(ap?.items));
  await recv(p, { type: 'RENAME_RESULT', reqId: ap.reqId, applied: true, changes: [{ id: 'a', before: 'Frame 12', after: 'card-header' }], nodes: [] });
  await p.waitForTimeout(60);
  check('18 끝 → 첫 화면 · 상태 줄 "이름 1개 바꿈 · ⌘Z로 되돌리기"', (await visible(p, '#selHome')) && (await toastText(p)) === 'Renamed 1 layer · ⌘Z to undo', await toastText(p));
  await p.close();
}

/* ---------- 18b S-2b 이름 보존(ia-v4 §4.4 "S-2b 이름 보존" · B.44) — 지킨 노드는 머리 줄 · 바꿀 수만 줄어듦 · roleOnly에 kept ---------- */
{
  const p = await open(560, 'select');
  await recv(p, PREREQ);
  await recv(p, { ...sel(1, 0), ids: ['r0'], firstName: 'Landing' });
  await p.click('#btnGoRename');
  await p.waitForTimeout(30);
  const rq = (await sent(p, 'RENAME')).at(-1);
  // 정밀 시안 docs/qa/s2b-mock/s2b-mock-1.png 오른쪽과 같은 장면
  await recv(p, { type: 'RENAME_RESULT', reqId: rq.reqId, applied: false, changes: [], nodes: [
    { id: 'r0', name: 'Landing', type: 'FRAME', depth: 0, parentId: null, keep: 'root' },
    { id: 'h', name: 'Hero banner', type: 'FRAME', depth: 1, parentId: 'r0', role: 'section', kept: true },
    { id: 'h1', name: 'Frame 3', type: 'FRAME', depth: 2, parentId: 'h', after: 'text-group', role: 'text-group' },
    { id: 'h2', name: 'Rectangle 4', type: 'RECTANGLE', depth: 2, parentId: 'h', after: 'image', role: 'image' },
    { id: 'f', name: 'Frame 7', type: 'FRAME', depth: 1, parentId: 'r0', role: 'container' },
    { id: 'c', name: 'Pricing panel', type: 'FRAME', depth: 1, parentId: 'r0', role: 'card', kept: true },
    { id: 'c1', name: 'Frame 8', type: 'FRAME', depth: 2, parentId: 'c', after: 'card-media', role: 'media' },
    { id: 'c2', name: 'Rectangle 1', type: 'RECTANGLE', depth: 3, parentId: 'c1', after: 'card-image', role: 'image' },
    { id: 'b', name: 'Frame 12', type: 'FRAME', depth: 1, parentId: 'r0', after: 'card', role: 'card' },
  ] });
  await p.waitForTimeout(60);
  if (process.env.SHOT_DIR) await p.screenshot({ path: `${process.env.SHOT_DIR}/s2b-after.png` });
  const heads = await p.$$eval('#renameTree .tr-head', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  check('18b S-2b 지킨 노드(사람 이름)는 바뀌는 자식이 있으면 머리 줄 — "Hero banner 2개" · "Pricing panel 2개" · 폴백 Frame 7은 안 보임',
    heads.some((x) => x.includes('Hero banner') && x.endsWith('2')) && heads.some((x) => x.includes('Pricing panel') && x.endsWith('2')) && !(await p.textContent('#renameTree')).includes('Frame 7'), JSON.stringify(heads));
  check('18b S-2b 머리 꼬리 "Landing · 바꿀 이름 5개" · [5개 이름 바꾸기]', (await p.textContent('#subRight')) === 'Landing · 5 names to change' && (await p.textContent('#btnRename')) === 'Rename 5', await p.textContent('#subRight'));
  await p.click('#btnRename');
  const ap = (await sent(p, 'RENAME_APPLY')).at(-1);
  const byId = new Map((ap?.items ?? []).map((i) => [i.id, i]));
  check('18b S-2b 바꾸기 — 지킨 노드는 roleOnly(이름 그대로 · 역할 · kept) · 폴백 노드는 kept 없이 역할만',
    byId.get('h')?.kept === true && byId.get('h')?.after === 'Hero banner' && byId.get('h')?.role === 'section' && byId.get('c')?.kept === true && byId.get('f')?.role === 'container' && byId.get('f')?.kept === undefined && byId.get('b')?.after === 'card' && byId.get('b')?.kept === undefined,
    JSON.stringify(ap?.items));
  await p.close();
}

/* ---------- 19 텍스트 스타일 KRDS(docs/text-style-krds.md §4) — 표시 · 구분선 줄 · [이름 다시 짓기] 없음 ---------- */
{
  const p = await open(560, 'variables');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  // S-6c1 뒤 타이포 단계는 걷어냄 — 도구 탭 › 텍스트 스타일 트리에서 본다
  await p.click('#tabbtn-tools');
  await p.click('#toolList [data-tool="ts"]');
  await p.waitForTimeout(40);
  const rd = (await sent(p, 'READ_TEXT_STYLES')).at(-1);
  await recv(p, { type: 'TEXT_STYLES_EXISTING', reqId: rd?.reqId, existing: [] });
  await p.waitForTimeout(60);
  const tsTxt = await p.textContent('#tsTree');
  check('19 텍스트 스타일 트리 — 줄 6개 · KRDS 크기 꼬리 없음(" · KRDS 밖" · .ts-off · ×n 배지 0)', (await p.$$eval('#tsTree .tr:not(.tr-head)', (e) => e.length)) === 6 && !tsTxt.includes('KRDS') && (await p.$$eval('#tsTree .ts-off, #tsTree .r-badge', (e) => e.length)) === 0, tsTxt);
  check('19 [이름 다시 짓기] 없음(S-1a · ia-v4 B.37)', (await p.$('#btnTsRename')) === null);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/krds-after.png` : '/dev/null' }).catch(() => {});
  await p.close();
}

/* ---------- 20 선택 탭 카드의 [변수 만들기 →] 없앰(IA v4 §4.1 · B.11) — 입구는 할 일 하나 ---------- */
{
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, preview(ap.reqId));
  await recv(p, tsPrev(ap.reqId));
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { tx: { places: 2, layers: 1 } }));
  await p.waitForTimeout(80);
  await p.focus('#selCards [data-k="todo-link"]');
  // 다시 읽은 뒤 m = 0 — [n곳 연결]이 없어진다
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { color: 3, gap: 2 } }, make: [mkv('color', '#111111', { [FILL_G]: 3 }), mkv('gap', 16, { GAP: 2 })] });
  await recv(p, tsPrev(ap.reqId));
  await p.waitForTimeout(80);
  const first = '#selCards .sel-card >> nth=0';
  // S-2(§2.9): m = 0 · n > 0 — 제목 "새로 만들 값 {n}개"(둘째 줄 없음) · 카드 안 주 버튼 [{n}개 만들고 {p}곳 연결 →] 하나 · "변수 만들기 →" 글은 없음
  check('20 (a) m = 0 · n > 0 카드 — "새로 만들 값 2개" · 둘째 줄 없음 · 카드 본문 버튼 0 · 할 일 줄 [2개 만들고 5곳 연결 →] · [이름 정리]([변수 만들기] 없음 — S3-D13)', (await p.locator(first).locator('.t').textContent()) === '2 values to create' && (await p.locator(first).locator('.s').count()) === 0 && (await p.locator(first).locator('.sel-body button').count()) === 0 && (await p.textContent('[data-k="todo-make"]')) === 'Create 2, connect 5 →' && JSON.stringify(await p.$$eval('#selTools button', (e) => e.map((b) => b.dataset.k))) === '["todo-rename","todo-make"]' && !(await p.textContent('#selCards')).includes('Create variables →'), await p.textContent(first));
  check('20 (e) 포커스한 [n곳 연결]이 없어짐 → 카드 영역 첫 버튼([{n}개 만들고 {p}곳 연결 →])', (await p.evaluate(() => document.activeElement?.dataset?.k)) === 'todo-make', await p.evaluate(() => document.activeElement?.dataset?.k ?? document.activeElement?.id ?? ''));
  await p.click('[data-k="todo-make"]');
  await p.waitForTimeout(30);
  check('20 [{n}개 만들고 {p}곳 연결 →] → 만들기 화면으로 이동(실행은 그 화면 버튼 — 만들지 않음)', (await visible(p, '#makeScreen')) && (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).length === 0);
  await p.click('#btnSubBack');
  await p.waitForTimeout(30);
  check('20 할 일 [변수 만들기]는 그대로', (await visible(p, '#btnGoMake')) && !(await locked(p, '#btnGoMake')));
  await p.close();
}
{
  // (c) 상태 6 — 로컬 변수 0개: 만들기 카드(무료 규칙 F3). 텍스트 스타일 후보가 있으면 맨 아래 [{t}곳 연결] — 만들기 버튼이 있으면 보조, 없으면 주 버튼
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
  await p.waitForTimeout(60);
  const first = '#selCards .sel-card >> nth=0';
  check('20 (c) 상태 6 카드 — 읽는 중엔 제목 + "선택을 읽는 중…"만(버튼 없음)', (await p.textContent(first)).includes('No variables in this file yet') && (await p.textContent(first)).includes('Reading selection') && (await p.locator(first).locator('.sel-body button').count()) === 0, await p.textContent(first));
  const pt = (await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1);
  const ap6 = (await sent(p, 'APPLY')).at(-1);
  if (ap6) await recv(p, { ...preview(ap6.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2 } } });
  await recv(p, tsPrev(pt.reqId, B2_TS, { hasStyle: 1 }));
  await cardAnswer(p, [{ name: 'font-size/16', category: 'fontSize', value: 16, sources: ['fontSize'], count: 2 }]);
  check('20 (c) 고른 토큰 0개 — "기본으로 만들 값이 없어요 · 외 1개 보기" · [2곳 연결] 주 버튼', (await p.textContent(first)).includes('No default values') && (await p.$eval('[data-k="todo-link"]', (b) => b.classList.contains('primary'))), await p.textContent(first));
  await p.close();
}

/* ---------- 21 선택 탭 할 일 버튼 강약(IA v4 §4.1 · B.13) — 한 화면에 주 버튼 하나 ---------- */
const makeHot = (p) => p.$eval('#btnGoMake', (b) => b.classList.contains('primary'));
const primaries = (p) => p.evaluate(() => document.querySelectorAll('#selCards button.primary').length); // 할 일 줄도 맨 위 카드 안(S3-D1)
{
  // 상태 7 — S-2(§2.9): 할 일 [변수 만들기]는 늘 보조다(카드에 주 버튼이 늘 있다 — [{m}곳 연결] 또는 [{n}개 만들고 {p}곳 연결 →])
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
  await p.waitForTimeout(60);
  check('21 상태 7 · 카드 1 읽는 중 → 보조', (await p.textContent('#selCards .sel-card >> nth=0')).includes('Reading') && !(await makeHot(p)), await p.textContent('#selCards'));
  await recv(p, preview(ap.reqId));
  await recv(p, tsPrev(ap.reqId));
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { tx: { places: 2, layers: 1 } }));
  await p.waitForTimeout(80);
  check('21 상태 7 · [n곳 연결] 있음 → [변수 만들기] 보조 · 주 버튼 1개', !(await makeHot(p)) && (await primaries(p)) === 1);
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { color: 3, gap: 2 } }, make: [mkv('color', '#111111', { [FILL_G]: 3 }), mkv('gap', 16, { GAP: 2 })] });
  await recv(p, tsPrev(ap.reqId));
  await p.waitForTimeout(80);
  check('21 상태 7 · m = 0 · n > 0 → 할 일 첫 칸 [2개 만들고 5곳 연결 →] 주(S3-D13) · 주 버튼 1개', (await makeHot(p)) && (await p.textContent('#btnGoMake')) === 'Create 2, connect 5 →' && (await primaries(p)) === 1);
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 2, counts: {} });
  await recv(p, tsPrev(ap.reqId));
  await p.waitForTimeout(80);
  check('21 찾은 값이 모두 연결됨(✓) → 첫 칸 [변수 보기] 주(S3-D9) · 주 버튼 1개', (await makeHot(p)) && (await p.textContent('#btnGoMake')) === 'View variables' && (await p.getAttribute('#btnGoMake', 'data-mode')) === 'view' && (await primaries(p)) === 1);
  await p.close();
}
{
  // 상태 6 — 만들기 카드(무료 규칙 F3): 할 일 [변수 만들기]는 상태 6에서 늘 보조(카드 주 버튼이 하나)
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await p.waitForTimeout(60);
  check('21 선택 없음 → [변수 만들기] 보조(잠금)', !(await makeHot(p)));
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  const us = (await sent(p, 'SCAN_USAGE')).at(-1).reqId;
  await recv(p, usageResult(us, {}));
  await p.waitForTimeout(60);
  check('21 상태 6 · 읽는 중 → 보조', (await p.textContent('#selCards')).includes('No variables in this file yet') && !(await makeHot(p)));
  const ap = (await sent(p, 'APPLY')).at(-1);
  const pt = (await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1);
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2, color: 1 } } });
  if (pt) await recv(p, tsPrev(pt.reqId));
  await cardAnswer(p);
  check('21 상태 6 · 보여 줄 토큰 있음 → [변수 만들기] 주 · 주 버튼 1개 · 카드에 만들기 버튼 없음(S3-D6)', (await makeHot(p)) && (await primaries(p)) === 1 && (await p.$('[data-k="mkAll"]')) === null && (await p.$$('.mk-row button')).length === 0);
  if (pt) {
    await recv(p, tsPrev(pt.reqId, B2_TS, { hasStyle: 1 }));
    await p.waitForTimeout(80);
    check('21 상태 6 + 텍스트 스타일 + 보여 줄 토큰 → 주 칸(마지막 — B.117 VM-D6) [{n}개 만들고 {p}곳 연결 →](p에 t 포함) 주 · [{t}곳 연결] 없음(S3-D13)', (await makeHot(p)) && (await primaries(p)) === 1 && (await p.$('[data-k="todo-link"]')) === null && (await p.$eval('#selTools > button:last-of-type', (b) => b.dataset.k === 'todo-make' && /^Create \d+, connect \d+ →$/.test(b.textContent))));
    await recv(p, tsPrev(pt.reqId));
    await p.waitForTimeout(60);
  }
  await recv(p, usageResult(us, {}, { deleted: { count: 3, nodeIds: ['x'] } }));
  await p.waitForTimeout(80);
  check('21 상태 6 + 카드 3(삭제된 변수) → [변수 만들기] 주 · 카드 3 버튼은 보조', (await makeHot(p)) && (await p.$$eval('#selCards .sel-card', (e) => e.length)) >= 2 && (await primaries(p)) === 1);
  await p.close();
}
{
  // 상태 5 — 라이브러리 변수만 씀: 만들 값이 있어도 보조
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { L1: { places: 1, layers: 1 } }, { libraryVars: [{ id: 'L1', name: 'core/blue/500', collection: 'Core', type: 'COLOR', value: { kind: 'color', hex: '#3366FF' }, aliasTargets: [] }] }));
  const ap = (await sent(p, 'APPLY')).at(-1);
  if (ap) await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2 } } });
  const pt = (await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1);
  if (pt) await recv(p, tsPrev(pt.reqId));
  await p.waitForTimeout(80);
  check('21 상태 5(라이브러리만) → 보조', (await p.textContent('#selCards')).includes('Library variables only') && !(await makeHot(p)), await p.textContent('#selCards'));
  await p.close();
}
{
  // S2-P9 — 로컬 변수는 있지만 계층으로 판정되는 컬렉션이 없음: noTier 모습 없이 카드 1을 그린다 · [변수 만들기]는 보조
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 3 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
  const ap = (await sent(p, 'APPLY')).at(-1);
  check('21 S2-P9 계층 밖 변수뿐 → 변수 찾기를 보낸다', !!ap && ap.preview === true);
  if (ap) await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2 } }, make: [mkv('gap', 16, { GAP: 2 })] });
  const pt = (await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1);
  if (pt) await recv(p, tsPrev(pt.reqId));
  await p.waitForTimeout(80);
  check('21 S2-P9 · 찾기 결과 뒤 → noTier 글 없음 · "새로 만들 값 1개" · 첫 칸 [1개 만들고 2곳 연결 →] 주 하나(S3-D13)', !(await p.textContent('#selCards')).includes('계층으로 쓸') && (await p.textContent('#selCards .sel-card .t')) === '1 value to create' && (await makeHot(p)) && (await primaries(p)) === 1 && (await p.textContent('[data-k="todo-make"]')) === 'Create 1, connect 2 →', await p.textContent('#selCards'));
  if (pt) {
    await recv(p, tsPrev(pt.reqId, B2_TS, { hasStyle: 1 }));
    await p.waitForTimeout(80);
    // p에는 기존 텍스트 스타일 후보 레이어 수 t가 든다(§2.9 S2-P7) — 2 + 2
    check('21 S2-P9 + 텍스트 스타일 후보 → "연결할 곳 2곳 · 새로 만들 값 1개" · [1개 만들고 4곳 연결 →] 하나', (await p.textContent('#selCards .sel-card .t')) === '2 spots to connect · 1 value to create' && (await makeHot(p)) && (await primaries(p)) === 1 && (await p.textContent('[data-k="todo-make"]')) === 'Create 1, connect 4 →', await p.textContent('#selCards'));
  }
  await p.close();
}

/* ---------- 22 카드 안 카드 없애기(IA v4 §2.8 · B.12) ---------- */
{
  // 카드 안 목록 줄 모양(아래 구분선 · 모서리 0 · 행 배경 0)은 블록 24가 선택 탭 만들기 카드 줄(.sel-card.mk .mk-row)로 본다
  // — 값을 직접 고르기 색 목록(.r-card)은 S-6c2(ia-v4 §4.11a · B.62)에서 화면과 함께 없앴다. 여기서는 오류 상자 · 진행 띠를 본다.
  // 오류 상자(실제 ERROR 흐름 — 이름 정리 [이름 바꾸기]) — 빨강 띠 · 테두리 0 · ⚠ 아이콘
  const q = await open(560, 'select');
  await recv(q, PREREQ);
  await recv(q, { ...sel(1, 0), ids: ['r0'], firstName: 'Product card' });
  await q.click('#btnGoRename');
  await q.waitForTimeout(30);
  const rq = (await sent(q, 'RENAME')).at(-1);
  await recv(q, { type: 'RENAME_RESULT', reqId: rq.reqId, applied: false, changes: [], nodes: [
    { id: 'r0', name: 'Product card', type: 'FRAME', depth: 0, parentId: null, keep: 'root' },
    { id: 'a', name: 'Frame 12', type: 'FRAME', depth: 1, parentId: 'r0', after: 'card-header', role: 'card-header' },
  ] });
  await q.waitForTimeout(30);
  await q.click('#btnRename');
  const ra = (await sent(q, 'RENAME_APPLY')).at(-1);
  await recv(q, { type: 'ERROR', message: '테스트 실패', op: 'RENAME_APPLY', reqId: ra.reqId });
  await q.waitForTimeout(40);
  const err = await q.$eval('#renameStatus .ux.danger', (e) => { const s = getComputedStyle(e); const b = getComputedStyle(e.querySelector('.ux-h'), '::before'); return { bw: s.borderTopWidth, ic: b.content, w: b.width, shown: e.getClientRects().length > 0 }; });
  check('22 오류 상자 = 빨강 띠(테두리 0) · 앞에 14px 아이콘(이름 정리 화면)', err.shown && err.bw === '0px' && !['none', 'normal'].includes(err.ic) && err.w === '14px', JSON.stringify(err));
  // 진행 띠 — 실제 클래스로 DOM을 채워 모양을 본다(데이터 흐름은 앞 검사들이 지킨다 · 토큰 목록 · 격자 띠는 S-6c1에서 걷어냄)
  await q.evaluate(() => {
    document.getElementById('applyProgress').style.display = '';
  });
  for (const s of ['#applyProgress']) {
    const b = await q.$eval(s, (e) => { const c = getComputedStyle(e); const target = e.id === 'applyProgress' ? e.querySelector('.row') : e; const bf = getComputedStyle(target, '::before'); return { bw: c.borderTopWidth, ic: bf.content, w: bf.width, anim: bf.animationName }; });
    check(`22 ${s} 띠 — 테두리 0 · 14px 아이콘${s === '#applyProgress' ? ' · 도는 고리' : ''}`, b.bw === '0px' && !['none', 'normal'].includes(b.ic) && b.w === '14px' && (s !== '#applyProgress' || b.anim !== 'none'), JSON.stringify(b));
  }
  const bad = await nestedCards(q);
  check('22 카드 안 카드 0 — 이름 정리 화면(오류 상자)', bad.length === 0, bad.join(' · '));
  await q.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/s1b-rename-error.png` : '/dev/null', fullPage: true }).catch(() => {});
  await q.close();
}
{
  // 선택 탭 첫 화면(카드 1~3) · 연결 화면 — 카드 안 카드 0
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, preview(ap.reqId));
  await recv(p, tsPrev(ap.reqId));
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { tx: { places: 2, layers: 1 } }, { deleted: { count: 3, nodeIds: ['x'] } }));
  await p.waitForTimeout(80);
  check('22 선택 탭 카드가 보임', (await p.$$eval('#selCards .sel-card', (e) => e.length)) >= 2);
  const bad1 = await nestedCards(p);
  check('22 카드 안 카드 0 — 선택 탭 첫 화면', bad1.length === 0, bad1.join(' · '));
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b13-select.png` : '/dev/null' }).catch(() => {});
  await p.click('#selCards [data-k="todo-link"]');
  await p.waitForTimeout(80);
  const bad2 = await nestedCards(p);
  check('22 카드 안 카드 0 — 연결 화면', bad2.length === 0, bad2.join(' · '));
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b12-bind.png` : '/dev/null' }).catch(() => {});
  await p.close();
}

{
  // 설정 › 라이선스 오류 화면(값을 직접 고르기 색 목록 검사는 S-6c2에서 화면과 함께 걷음)
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  // 설정 › 라이선스 오류
  await recv(p, { type: 'ERROR', message: '키를 확인하지 못했어요', op: 'SET_LICENSE' });
  await p.click('#btnSettings');
  await p.waitForTimeout(60);
  const le = await p.$eval('#licenseStatus .ux.danger', (e) => ({ bw: getComputedStyle(e).borderTopWidth, w: getComputedStyle(e.querySelector('.ux-h'), '::before').width, shown: e.getClientRects().length > 0 }));
  check('22 설정 › 라이선스 오류 = 빨강 띠(테두리 0) · ⚠', le.shown && le.bw === '0px' && le.w === '14px', JSON.stringify(le));
  const badSet = await nestedCards(p);
  check('22 카드 안 카드 0 — 설정', badSet.length === 0, badSet.join(' · '));
  await p.close();
}
{
  // 내보내기 팝업 오류 — 팝업(.modal) 안 빨강 띠
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.click('#btnHeadExport'); // DK-D12
  await p.waitForTimeout(60);
  await recv(p, { type: 'ERROR', message: '내보내지 못했어요', op: 'EXPORT' });
  await p.waitForTimeout(40);
  const xe = await p.$eval('.modal #exportStatus .ux.danger', (e) => ({ bw: getComputedStyle(e).borderTopWidth, w: getComputedStyle(e.querySelector('.ux-h'), '::before').width }));
  check('22 내보내기 팝업 오류 = 빨강 띠(테두리 0) · ⚠', xe.bw === '0px' && xe.w === '14px', JSON.stringify(xe));
  const badX = await nestedCards(p);
  check('22 카드 안 카드 0 — 내보내기 팝업', badX.length === 0, badX.join(' · '));
  await p.close();
}

/* ---------- 23 UX 검수 C(ia-v4 §4.3a · B.14) — 값을 직접 고르기 › 색 카드 검사는 S-6c2(ia-v4 §4.11a · B.62)에서 화면과 함께 걷었다.
   (색 Layer 요약 · 빈 상태 잠금 · 주 버튼 옮김 · 연결 중 주 버튼 · 무료 주 버튼 — 검사 대상이 없어짐. 남는 규칙은 블록 7 · 24 · 25가 본다.) ---------- */

/* ---------- 24 무료 규칙 · 첫 화면 만들기 카드(ia-v4 B.18 — §4.1 "만들기 카드" · §4.3a · §4.9 · F1–F10) ---------- */
/** 로컬 변수 0개 파일 · 선택 1개 → 찾기 · 쓰는 변수 응답까지. 만들기 카드의 추출은 응답하지 않은 채 돌려준다. */
async function openZero(tier = 'free', { table = { collections: [], vars: [] }, prereq = { ...PREREQ, tierVars: 0, otherVars: 0 } } = {}) {
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier, unlimited: tier === 'paid', source: 'dev' });
  await recv(p, prereq);
  await recv(p, { type: 'VAR_TABLE', ...table });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['f1'], firstName: 'Flightin website' });
  await p.waitForTimeout(450);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
  const ap = (await sent(p, 'APPLY')).at(-1);
  if (ap) await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2, color: 2 } } });
  const pt = (await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1);
  if (pt) await recv(p, tsPrev(pt.reqId));
  await p.waitForTimeout(40);
  return p;
}
// 값 줄 글 — 앞 견본 칸(.sw — B.117 VM-D5 값 글자는 aria-hidden 표시)은 뺀다
const cardRows = (p) => p.$$eval('#selCards .mk-row', (e) => e.map((r) => Array.from(r.children).filter((c) => !c.classList.contains('sw')).map((c) => c.innerText).join(' ').replace(/\s+/g, ' ').trim()));
// 본문만(할 일 줄 제외) — 제목 줄의 선택 이름 · [다시 읽기](B.117 VM-D3 — 옛 머리 줄 자리)도 뺀다
const cardText = (p) => p.$eval('#selCards .sel-card', (e) => { const b = (e.querySelector(':scope > .sel-body') ?? e).cloneNode(true); b.querySelectorAll('.sel-tline > b, .sel-tline > [data-k="rebase"]').forEach((x) => x.remove()); document.body.appendChild(b); const t = b.innerText.replace(/\s+/g, ' ').trim(); b.remove(); return t; });
// B.74 S-5 — 로컬 변수 0개 · 쓰는 변수 읽기 실패(ERROR) · 15초 늦음 → "선택을 읽지 못했어요 · [다시 읽기]"(ia-v4 §4.1 "S-5 로컬 변수 0개")
async function zeroUntilUsage(clock = false, selMsg = null) {
  let p;
  if (clock) {
    p = await browser.newPage({ viewport: { width: 560, height: 510 } });
    await pinPlatform(p); // B.20 UW-D2 — {undo}는 Mac 기준(⌘Z)으로 본다
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => pageErrors.push(e.message));
    await p.clock.install();
    await p.addInitScript(() => { window.__sent = []; window.parent.postMessage = (m) => window.__sent.push(m.pluginMessage); });
    await p.goto(url);
    await goTab(p, 'select');
  } else p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await recv(p, selMsg ?? { ...sel(1, 0), scanned: 40, ids: ['f1'], firstName: 'Flightin website' });
  await p.waitForTimeout(450);
  return p;
}
const s5Card = (p) => p.$eval('#selCards', (e) => e.innerText.replace(/\s+/g, ' ').trim());
const clearToast = (p) => p.evaluate(() => { const t = document.querySelector('#toastHost'); if (t) t.innerHTML = ''; });
{
  // ① 실패 → 카드 · Toast 한 번 · 포커스 그대로
  const p = await zeroUntilUsage();
  const u0 = (await sent(p, 'SCAN_USAGE')).at(-1);
  const focusBefore = await p.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName);
  await recv(p, { type: 'ERROR', op: 'SCAN_USAGE', reqId: u0.reqId, message: 'boom' });
  await p.waitForTimeout(60);
  const t1 = await s5Card(p);
  check('B.74 ① 로컬 0개 + SCAN_USAGE ERROR → "선택을 읽지 못했어요 · [다시 읽기]"(읽는 중에 멈추지 않음)', t1.includes('Couldn\'t read the selection') && !t1.includes('Reading selection') && (await p.$('#selCards [data-k="read"]')) !== null, t1);
  check('B.74 ① 실패 Toast는 그대로 한 번 · 포커스는 옮기지 않음', (await toastText(p)) !== '' && (await p.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName)) === focusBefore);
  check('B.74 ① 할 일 줄 그대로([변수 만들기] · [이름 정리])', t1.includes('Create variables') && t1.includes('Rename layers'), t1);
  // 변수 탭 갔다 돌아옴 → 다시 읽지 않음(같은 기준 조용한 읽기 되풀이 없음) · 카드 그대로
  const nU = (await sent(p, 'SCAN_USAGE')).length;
  await goTab(p, 'variables');
  await p.waitForTimeout(350);
  await goTab(p, 'select');
  await p.waitForTimeout(350);
  check('B.74 ① 탭을 오가도 저절로 다시 읽지 않음 · 카드 그대로', (await sent(p, 'SCAN_USAGE')).length === nU && (await s5Card(p)).includes('Couldn\'t read the selection'), String((await sent(p, 'SCAN_USAGE')).length - nU));
  // [다시 읽기] — 찾기(APPLY)는 진행 중이라 다시 안 보냄 · SCAN_USAGE만
  await clearToast(p);
  // 탭을 오가며 다시 보낸 찾기(APPLY)는 아직 답이 없다 — 진행 중
  const nAp = (await sent(p, 'APPLY')).length;
  await p.click('#selCards [data-k="read"]');
  await p.waitForTimeout(60);
  const u1 = (await sent(p, 'SCAN_USAGE')).at(-1);
  check('B.74 [다시 읽기] → SCAN_USAGE 새로 · 진행 중인 찾기는 다시 안 보냄(APPLY 그대로) · 읽는 중', u1.reqId !== u0.reqId && (await sent(p, 'APPLY')).length === nAp && (await s5Card(p)).includes('Reading selection'), JSON.stringify({ ap: (await sent(p, 'APPLY')).length - nAp, t: await s5Card(p) }));
  // 버린 요청의 늦은 ERROR → Toast 없음 · 카드 그대로(읽는 중)
  await recv(p, { type: 'ERROR', op: 'SCAN_USAGE', reqId: u0.reqId, message: 'late' });
  await p.waitForTimeout(60);
  check('B.74 버린 요청의 늦은 SCAN_USAGE ERROR → Toast 없음 · 읽는 중 그대로', (await toastText(p)) === '' && (await s5Card(p)).includes('Reading selection'), await toastText(p));
  // 다시 실패 → 다시 이 카드
  await recv(p, { type: 'ERROR', op: 'SCAN_USAGE', reqId: u1.reqId, message: 'boom2' });
  await p.waitForTimeout(60);
  check('B.74 다시 실패 → 다시 "선택을 읽지 못했어요"', (await s5Card(p)).includes('Couldn\'t read the selection'));
  // 다시 [다시 읽기] → 결과 → 상태 6
  await p.click('#selCards [data-k="read"]');
  await p.waitForTimeout(40);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2, color: 2 } } });
  const pt = (await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1);
  if (pt) await recv(p, tsPrev(pt.reqId));
  await cardAnswer(p);
  await p.waitForTimeout(60);
  const t6 = await s5Card(p);
  check('B.74 결과가 오면 상태 6 본문(만들기 카드) · 실패 카드 없음', t6.includes('No variables in this file yet') && !t6.includes('Couldn\'t read the selection'), t6);
  await p.close();
}
{
  // ② 15초 늦음 → 같은 카드 · Toast 없음 → 늦은 결과 받아들임
  const p = await zeroUntilUsage(true);
  const u0 = (await sent(p, 'SCAN_USAGE')).at(-1);
  await p.clock.fastForward(14000);
  check('B.74 ② 14초 — 아직 읽는 중', (await s5Card(p)).includes('Reading selection'), await s5Card(p));
  await p.clock.fastForward(1200);
  await p.waitForTimeout(40);
  const t2 = await s5Card(p);
  check('B.74 ② 15초 안에 답 없음 → "선택을 읽지 못했어요 · [다시 읽기]" · Toast 없음', t2.includes('Couldn\'t read the selection') && (await p.$('#selCards [data-k="read"]')) !== null && (await toastText(p)) === '', JSON.stringify({ t2, toast: await toastText(p) }));
  await recv(p, usageResult(u0.reqId, {}));
  await p.waitForTimeout(40);
  const t3 = await s5Card(p);
  check('B.74 ② 늦게 온 같은 요청의 결과 → 받아들임(실패 카드 사라짐)', !t3.includes('Couldn\'t read the selection') && !(await sent(p, 'SCAN_USAGE')).some((m) => m.reqId > u0.reqId), t3);
  await p.close();
}
{
  // ② [다시 읽기]로 대신한 앞 요청의 늦은 결과는 버림 · 새 요청도 15초
  const p = await zeroUntilUsage(true);
  const u0 = (await sent(p, 'SCAN_USAGE')).at(-1);
  await p.clock.fastForward(15200);
  await p.waitForTimeout(40);
  await p.click('#selCards [data-k="read"]');
  await p.waitForTimeout(40);
  const u1 = (await sent(p, 'SCAN_USAGE')).at(-1);
  await recv(p, usageResult(u0.reqId, {}));
  await p.waitForTimeout(40);
  check('B.74 ② [다시 읽기] 뒤 앞 요청의 늦은 결과는 버림(읽는 중 그대로)', u1.reqId !== u0.reqId && (await s5Card(p)).includes('Reading selection'), await s5Card(p));
  await p.clock.fastForward(15200);
  await p.waitForTimeout(40);
  check('B.74 ② 새 요청도 15초 늦으면 다시 이 카드', (await s5Card(p)).includes('Couldn\'t read the selection'), await s5Card(p));
  await p.close();
}
{
  // 큰 선택은 상태 3이 먼저 — 요청을 보내지 않으면 늦음 아님
  const p = await zeroUntilUsage(true, { ...sel(1, 0), scanned: 400, ids: ['f1'], firstName: 'Big' });
  await p.clock.fastForward(15200);
  await p.waitForTimeout(40);
  const tb = await s5Card(p);
  check('B.74 큰 선택 — 상태 3 그대로 · SCAN_USAGE 없음 · 15초 뒤에도 실패 카드 아님', tb.includes('Selection is large') && !tb.includes('Couldn\'t read the selection') && (await sent(p, 'SCAN_USAGE')).length === 0, tb);
  await p.close();
}
{
  // 무료 처음 모습(시안 ①) — 카드 읽기는 찾기와 함께 · 추출 · 미리보기는 조용한 읽기(OPS 밖) · 미리보기는 globalOnly 없이
  const p = await openZero('free');
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  check('24 상태 6 — 찾기와 함께 추출 EXTRACT{reqId, nodeIds(기준)}', !!ex && typeof ex.reqId === 'number' && ex.nodeIds?.[0] === 'f1', JSON.stringify(ex));
  check('24 기억이 없는 카드 — 결과 전엔 제목 + "선택을 읽는 중…"만', (await cardText(p)) === 'No variables in this file yet Reading selection…', await cardText(p));
  check('24 추출은 진행 테두리 대상이 아님(OPS 밖)', !(await p.$eval('#btnExpand', (b) => b.classList.contains('busy'))));
  const pv = await cardAnswer(p);
  check('24 미리보기 — 기본으로 켜지는 토큰(글자 종류 제외) · 이름 정리 뒤 · globalOnly 없음', !!pv && pv.preview === true && pv.globalOnly === undefined && pv.tokens.length === 5 && !pv.tokens.some((tk) => tk.category === 'fontSize') && !pv.tokens.some((tk) => tk.name === 'color/101828'), JSON.stringify(pv?.tokens?.map((tk) => tk.name)));
  const rows = await cardRows(p);
  check('24 무료 처음 — 제목 · 둘째 줄 · 라벨 · 값 줄 4개 · 숫자 "{n}곳"(빈 자리 — S-2) · 줄에 [＋ 만들기] 없음(미리보기만 — S3-D6)', (await cardText(p)).startsWith('No variables in this file yet Creates Global variables from found values · no limit Most-used values · Flightin website') && rows.length === 4 && rows[0].startsWith('#101828') && rows[0].includes('40 spots') && !rows.some((r) => r.includes('Create ＋')) && !rows.some((r) => r.includes('color/101828')), JSON.stringify(rows));
  check('24 미리보기 카드 — "외 1개 — 만들기 화면에서 모두 보고 골라요" · 카드 본문 버튼 0 · [모두 만들기] · [외 보기] · 🔒 줄 없음', (await p.textContent('.mk-more')) === '+ 1 more — see all in “Create variables”' && (await p.$$('#selCards .sel-card.mk .sel-body button')).length === 0 && (await p.$('[data-k="mkAll"]')) === null && (await p.$('[data-k="mkMore"]')) === null && (await p.$('.mk-lock')) === null);
  check('24 할 일 [변수 만들기]가 주(보여 줄 토큰 ≥ 1 — §4.1b 표) · 할 일 줄은 만들기 카드(맨 위 카드) 안', (await p.$eval('#btnGoMake', (b) => b.classList.contains('primary'))) && (await p.$eval('#selTools', (e) => !!e.closest('.sel-card.mk.top'))));
  const rowStyle = await p.$eval('.mk-row', (e) => { const s = getComputedStyle(e); return { b: s.borderTopWidth + s.borderLeftWidth + s.borderRightWidth, r: s.borderTopLeftRadius, bg: s.backgroundColor, bb: s.borderBottomWidth }; });
  check('24 카드 안 카드 없음 — 값 줄은 구분선도 없음(DK-S4)(테두리 · 둥근 모서리 · 행 배경 0)', rowStyle.b === '0px0px0px' && rowStyle.r === '0px' && (rowStyle.bg === 'rgba(0, 0, 0, 0)' || rowStyle.bg === 'transparent') && rowStyle.bb === '0px', JSON.stringify(rowStyle));
  const bad = await nestedCards(p);
  check('24 카드 안 카드 0 — 만들기 카드', bad.length === 0, bad.join(' · '));
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, 'dk-select-home.png') }); // DK-UI 시안 대조(Figma 174:8452)
  check('24 숫자 줄 견본 — 값 "8"(2글자 이하 · 10 굵게 — B.117 VM-D5, S3-D11 바꿈)', await p.$eval('.mk-row .sw.n', (e) => e.classList.contains('val') && e.textContent === '8' && !e.querySelector('svg') && getComputedStyle(e).fontSize === '10px'));
  // 입구는 할 일 [변수 만들기] 하나 — 만들기 화면으로 이동만(만들지 않음)
  await p.click('#btnGoMake');
  await p.waitForTimeout(30);
  check('24 [변수 만들기] → 만들기 화면 · 카드 만들기 요청 없음', (await visible(p, '#makeScreen')) && (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).length === 0);
  await p.close();
}
{
  // 추출 실패(카드 자리만 찾기 실패 모습 — F-D3)
  const p = await openZero('free');
  await cardAnswer(p, MC_TOKENS, null, 0);
  // 추출 실패 — 카드 자리만 "선택을 읽지 못했어요 · [다시 읽기]"
  await p.click('#tabbtn-variables');
  await p.click('#tabbtn-select');
  await p.waitForTimeout(30);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'ERROR', message: 'x', op: 'EXTRACT', reqId: ex.reqId });
  await p.waitForTimeout(30);
  check('24 추출 실패 — 카드 자리 "선택을 읽지 못했어요" + [다시 읽기]', (await cardText(p)) === 'Couldn\'t read the selection Read again', await cardText(p));
  const apN = (await sent(p, 'APPLY')).length;
  await p.click('[data-k="mkReread"]');
  await p.waitForTimeout(20);
  check('24 [다시 읽기] — 찾기 결과가 지금 기준이면 추출만(찾기 다시 안 보냄) · 읽는 중 카드', (await sent(p, 'APPLY')).length === apN && (await cardText(p)).includes('Reading selection…'), String((await sent(p, 'APPLY')).length - apN));
  await cardAnswer(p);
  check('24 다시 읽기 성공 → 만들기 카드로 돌아옴', (await cardRows(p)).length === 4);
  await p.close();
}
{
  // 유료 · 추출 0개
  const p = await openZero('paid');
  await cardAnswer(p);
  check('24 유료 — 둘째 줄 · 카드 본문 버튼 0 · 할 일 첫 칸 [5개 만들고 124곳 연결 →] 주(S3-D13 · S-2 같은 글) · 🔒 줄 없음', (await cardText(p)).includes('Creates Global and Semantic variables and connects them') && (await p.$$('#selCards .sel-card.mk .sel-body button')).length === 0 && (await p.textContent('[data-k="todo-make"]')) === 'Create 5, connect 124 →' && (await p.$('.mk-lock')) === null && (await p.$eval('#btnGoMake', (b) => b.classList.contains('primary'))), await cardText(p));
  check('24 · B.116 C 유료 카드 값 줄 — "{n}곳"(빈 자리 수) 많은 순', JSON.stringify((await cardRows(p)).map((r) => r.match(/(\d+) spots?\b/)?.[1])) === JSON.stringify(['40', '30', '24', '18']), JSON.stringify(await cardRows(p)));
  await p.close();
  // SC-D42 — 빈 자리 0인 값(색 스타일만 붙은 칠 등)은 카드에서도 숨기고 n · p에 세지 않는다(만들기 화면 처음 모습과 같은 판정)
  const p4 = await openZero('paid');
  const pv4 = await cardAnswer(p4, [{ name: 'color/222222', category: 'color', value: '#222222', sources: ['fills'], count: 50, freeBy: { 'ALL_FILLS|FRAME_FILL': 0 } }, ...MC_TOKENS]);
  check('24 SC-D42 빈 자리 0인 값 — 줄에 없음 · 미리보기에도 없음 · 버튼 그대로 [5개 만들고 124곳 연결 →]', !(await cardText(p4)).includes('#222222') && !pv4.tokens.some((tk) => tk.name === 'color/222222') && (await p4.textContent('[data-k="todo-make"]')) === 'Create 5, connect 124 →', await cardText(p4));
  await p4.close();
  const p5 = await openZero('paid');
  await cardAnswer(p5, [{ name: 'color/222222', category: 'color', value: '#222222', sources: ['fills'], count: 50, freeBy: { 'ALL_FILLS|FRAME_FILL': 0 } }]);
  check('24 SC-D42 모두 빈 자리 0 — "기본으로 만들 값이 없어요 — 만들기 화면에서 골라요" · 할 일 [변수 만들기] 보조', (await cardText(p5)).includes('No default values — choose in “Create variables”') && (await p5.textContent('#btnGoMake')) === 'Create variables' && !(await p5.$eval('#btnGoMake', (b) => b.classList.contains('primary'))), await cardText(p5));
  await p5.close();
  // SC-D44 — g = 0(경합: 미리보기가 새로 만들 값 0)이면 [{p}곳 연결 →]
  const p6 = await openZero('paid');
  const ex6 = (await sent(p6, 'EXTRACT')).at(-1);
  await recv(p6, { type: 'EXTRACT_RESULT', reqId: ex6.reqId, warnings: [], selection: 1, tokens: MC_TOKENS });
  await p6.waitForTimeout(20);
  const pv6 = (await sent(p6, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
  await recv(p6, { type: 'CREATE_RESULT', reqId: pv6.reqId, preview: true, created: 0, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: Object.fromEntries(pv6.tokens.map((tk) => [tk.name, { state: 'reuse', varName: tk.name }])), roleRows: [] });
  await p6.waitForTimeout(40);
  check('24 SC-D44 유료 g = 0 — [124곳 연결 →](만들기 화면으로)', (await p6.textContent('[data-k="todo-make"]')) === 'Connect 124 spots →', await p6.textContent('[data-k="todo-make"]'));
  await p6.close();
  const p3 = await openZero('free');
  await cardAnswer(p3, []);
  check('24 추출 0개 — 제목 + "이 선택에서 찾은 값이 없어요"만', (await cardText(p3)) === 'No variables in this file yet No values found in this selection', await cardText(p3));
  await p3.close();
}
{
  // 무료 새 변수 · 복제(F2 · F9 · F10)
  const RATIO = { id: 'u', name: 'Tokens', tier: 2, modes: [{ modeId: 'um', name: 'Mode 1' }], defaultModeId: 'um', tierWhy: { kind: 'ratio', alias: 4, counted: 4 } };
  const UVARS = [{ id: 'u1', name: 'color/brand', collectionId: 'u', type: 'COLOR', values: { um: { kind: 'alias', aliasId: 'g9', aliasName: 'color/gray/900' } }, scopes: [], description: '' }];
  const varsPage = async (collections, vars) => {
    const p = await open(560, 'variables');
    await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections, vars });
    await p.waitForTimeout(450);
    const u = (await sent(p, 'SCAN_USAGE')).at(-1);
    if (u) await recv(p, usageResult(u.reqId, {}));
    await p.waitForTimeout(40);
    return p;
  };
  const openNew = async (p) => { await p.click('#btnCreateVar'); await p.waitForTimeout(30); }; // V-F2 하단 [＋ 변수 만들기]
  const p = await varsPage(COLS, VARS);
  await openNew(p);
  check('24 V-F2 새 변수 — 보고 있는 컬렉션(자동으로 고른 첫 컬렉션 G Global — VF-D23 · B.148 VK-D2) · 알림 줄 없음', (await p.textContent('.modal dd.ed-plain')) === 'G Global' && !(await visible(p, '.modal .ed-alert.paid')), await p.textContent('.modal dd.ed-plain'));
  // VF-D24 — 고친 것이 있어도 [취소]는 묻지 않고 닫음, Esc는 확인 줄
  await p.fill('.modal .ed-field input >> nth=0', 'color/y');
  await p.keyboard.press('Escape');
  check('24 V-F2 고친 것이 있으면 Esc → 확인 줄', await p.$eval('.modal .ed-confirm', (e) => !e.hidden));
  await p.click('.modal .ed-confirm button >> text=Keep editing');
  await p.click('.modal button >> text=Cancel');
  check('24 V-F2 고친 것이 있어도 [취소] → 바로 닫힘 · 포커스 하단 단추', (await p.$('.modal')) === null && (await p.evaluate(() => document.activeElement?.id)) === 'btnCreateVar');
  await p.click('#varSide [data-key="side:col:g"]');
  await openNew(p);
  check('24 V-F2 Global을 보고 있으면 G Global · 잠금 없음', (await p.textContent('.modal dd.ed-plain')) === 'G Global' && !(await locked(p, '.modal .m-foot button.primary, .modal button >> text=Create')));
  await p.keyboard.press('Escape');
  await p.click('#varSide [data-key="side:col:s"]');
  await openNew(p);
  const saveSel = '.modal button:has-text("Create")';
  check('24 Semantic을 직접 고른 뒤 — 팝업 안 알림 줄 "Semantic 변수는 유료예요 · 라이선스 →" · [만들기 🔒] 유료 잠금 · 포커스 이름 칸', (await p.textContent('.modal .ed-alert.paid')).replace(/\s+/g, ' ').trim() === 'Semantic variables are Pro · License →' && (await p.textContent(saveSel)) === 'Create 🔒' && (await locked(p, saveSel)) && (await p.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Name (full path)', await p.textContent('.modal .ed-alert.paid'));
  await p.fill('.modal .ed-field input >> nth=0', 'color/x');
  check('24 칸을 고쳐도 사유 줄은 그대로', await visible(p, '.modal .ed-alert.paid'));
  await p.click(saveSel, { force: true });
  check('24 잠긴 [만들기]를 눌러도 CREATE_VARIABLE 없음 · 공통 상태 줄에 띄우지 않음 · 사유 줄 하나', (await sent(p, 'CREATE_VARIABLE')).length === 0 && !(await toastText(p)).includes('Pro') && (await p.$$('.modal .ed-alert.paid')).length === 1);
  await p.click('.modal .ed-alert.paid button');
  await p.waitForTimeout(30);
  check('24 팝업의 [라이선스 →] → 팝업 닫고 설정 › 키 입력 칸', (await p.$('.modal')) === null && (await p.evaluate(() => document.activeElement?.id)) === 'licenseKey');
  // 복제 — 원본이 플러그인 Semantic이면 늘 잠금
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await rightClick(p, '.vf-n[data-id="tx"]');
  const dupItem = await p.$eval('.ctx-menu', (m) => { const b = [...m.querySelectorAll('button')].find((x) => x.childNodes[0].textContent === 'Duplicate'); return { dis: b.getAttribute('aria-disabled') === 'true' || b.disabled, txt: b.textContent }; });
  check('24 우클릭 › 복제(플러그인 Semantic 변수) — 잠금 + 사유 "Semantic 변수는 유료예요"', dupItem.dis && dupItem.txt.includes('Semantic variables are Pro'), JSON.stringify(dupItem));
  await p.keyboard.press('Escape');
  // 플러그인이 거절(ERROR code 'paid') — 새 변수는 팝업 안 사유 줄
  await p.click('#varSide [data-key="side:col:g"]');
  await openNew(p);
  await p.selectOption('.modal select.ed-type', 'FLOAT'); // B.148 VK-D3 — Global 타입 기본이 색
  await p.fill('.modal .ed-field input >> nth=0', 'spacing/20');
  await p.fill('.modal .ed-field input >> nth=1', '20');
  await p.click(saveSel);
  const cv = (await sent(p, 'CREATE_VARIABLE')).at(-1);
  await recv(p, { type: 'ERROR', message: 'semantic collection is paid', op: 'CREATE_VARIABLE', reqId: cv.reqId, code: 'paid' });
  await p.waitForTimeout(20);
  check('24 플러그인 ERROR{code: paid} → 팝업 안 사유 줄 + [만들기 🔒]', (await visible(p, '.modal .ed-alert.paid')) && (await p.textContent(saveSel)) === 'Create 🔒');
  await p.keyboard.press('Escape');
  await p.close();
  // Semantic만 있는 파일 → 새 Variables
  const p2 = await varsPage([COLS[1]], VARS.filter((v) => v.collectionId === 's'));
  await openNew(p2);
  check('24 V-F2 Semantic만 있는 파일 → 보고 있는 S Semantic · 무료라 알림 줄(VF-D23 — 옛 F9 "새 Variables"는 없앰)', (await p2.textContent('.modal dd.ed-plain')) === 'S Semantic' && (await visible(p2, '.modal .ed-alert.paid')), await p2.textContent('.modal dd.ed-plain'));
  await p2.close();
  // 만드는 중에는 [취소] · Esc로 닫지 않음(VF-D24 새 규칙)
  const pBusy = await varsPage(COLS, VARS);
  await pBusy.click('#varSide [data-key="side:col:g"]');
  await openNew(pBusy);
  await pBusy.selectOption('.modal select.ed-type', 'FLOAT'); // B.148 VK-D3
  await pBusy.fill('.modal .ed-field input >> nth=0', 'spacing/4');
  await pBusy.fill('.modal .ed-field input >> nth=1', '4');
  await pBusy.click(saveSel);
  const cvBusy = (await sent(pBusy, 'CREATE_VARIABLE')).at(-1);
  await pBusy.click('.modal button >> text=Cancel');
  await pBusy.keyboard.press('Escape');
  check('24 V-F2 만드는 중 [취소] · Esc → 닫지 않음 · "만드는 중이에요"', !!cvBusy && (await pBusy.$('.modal')) !== null && (await pBusy.textContent('.modal')).includes('Creating…'));
  await recv(pBusy, { type: 'VARIABLE_CREATED', reqId: cvBusy.reqId, id: 'sp4' });
  check('24 V-F2 응답 뒤 닫힘', (await pBusy.$('.modal')) === null);
  await pBusy.close();
  // 별칭 비율로 Semantic인 사용자 컬렉션 — 잠그지 않고 ②에서 건너뛰지 않는다(F10)
  const p3 = await varsPage([COLS[1], RATIO, COLS[0]], [...VARS, ...UVARS]);
  await p3.click('#varSide [data-key="side:col:u"]'); // V-F2 VF-D23 — 보고 있는 컬렉션
  await openNew(p3);
  check('24 별칭 비율 Semantic 사용자 컬렉션(보고 있음) — 잠금 없음(F10)', (await p3.textContent('.modal dd.ed-plain')).endsWith('Tokens') && !(await p3.$('.modal .ed-alert.paid:not([hidden])')), await p3.textContent('.modal dd.ed-plain'));
  await p3.keyboard.press('Escape');
  await p3.click('#varSide [data-key="side:col:u"]');
  await rightClick(p3, '.vf-n[data-id="u1"]');
  const dup3 = await p3.$eval('.ctx-menu', (m) => { const b = [...m.querySelectorAll('button')].find((x) => x.childNodes[0].textContent === 'Duplicate'); return b.getAttribute('aria-disabled') === 'true' || b.disabled; });
  check('24 별칭 비율 Semantic 사용자 컬렉션의 복제는 잠그지 않음', !dup3);
  await p3.keyboard.press('Escape');
  // F7 — 이미 있는 Semantic 변수 고치기 · 삭제는 무료
  await p3.click('#varSide [data-key="side:col:s"]');
  await p3.focus('.vf-n[data-id="tx"]');
  await p3.keyboard.press('Enter');
  await p3.fill('.modal .ed-field input >> nth=0', 'color/text/strong');
  await p3.click('.modal button:has-text("Save")');
  check('24 무료 — 플러그인 Semantic 변수 고치기(UPDATE_VARIABLE)는 된다(F7)', (await sent(p3, 'UPDATE_VARIABLE')).length === 1);
  await p3.evaluate(() => document.querySelector('.modal-backdrop')?.remove());
  await p3.close();
  const p4 = await varsPage(COLS, VARS);
  await rightClick(p4, '.vf-n[data-id="tx"]');
  await p4.click('.ctx-menu button >> text=Delete');
  await p4.click('.modal button.danger');
  check('24 무료 — 플러그인 Semantic 변수 삭제(DELETE_VARIABLE)는 된다(F7)', (await sent(p4, 'DELETE_VARIABLE')).at(-1)?.id === 'tx');
  await p4.close();
}
// (무료 값을 직접 고르기 › 색(F8) 검사는 S-6c2(ia-v4 §4.11a · B.62)에서 화면과 함께 걷었다 — 무료 Global만 만들기는 만들기 화면 · 브랜드 팔레트 검사가 본다.)

/* ---------- 25 공통 오류 상자 · 주 버튼(ia-v4 §2.8 · §4.3a-2 · §4.11 T-P29 ④ — C-D14) · 컴포넌트 삭제 뒤 스크립트 오류 0(B.38) ---------- */
/** 카드 안 보이는 주 버튼 — id가 없는 [다시 시도]는 'retry'. */
const shownPrimaries = (p, card) => p.$$eval(`${card} button.primary`, (e) => e.filter((x) => x.getClientRects().length).map((x) => (x.classList.contains('retry-btn') ? 'retry' : x.id)));
const activeId = (p) => p.evaluate(() => (document.activeElement?.classList.contains('retry-btn') ? 'retry' : document.activeElement?.id ?? ''));
{
  // S-1b — 쓰기 작업 뒤(다시 읽기) · 목록 기준이 바뀐 뒤에도 스크립트 오류 0(컴포넌트 목록 비우기를 뺀 자리 — ia-v4 B.38)
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await openSel(p);
  const errs0 = pageErrors.length;
  const a = await sent(p, 'APPLY');
  await recv(p, { ...preview(a[0].reqId), candidates: B2_CANDS });
  await recv(p, tsPrev(a[0].reqId, B2_TS));
  await p.click('[data-k="todo-link"]');
  await p.waitForTimeout(40);
  await p.click('#btnApplyConfirm');
  const req = (await sent(p, 'APPLY_SELECTED')).at(-1);
  await recv(p, { type: 'APPLY_RESULT', bound: 4, skipped: 0, reasons: {}, skips: [], reqId: req.reqId, textStylesApplied: 0, textStylesSkipped: 0 });
  await p.waitForTimeout(80);
  check('25 연결(쓰기) 뒤 다시 읽기 — 스크립트 오류 0 · 첫 화면으로 돌아옴', pageErrors.length === errs0 && (await visible(p, '#selHome')), pageErrors.slice(errs0).join(' | '));
  await recv(p, { ...sel(1, 0), ids: ['w2'] });
  await p.waitForTimeout(40);
  check('25 목록 기준이 바뀜 → 스크립트 오류 0 · 할 일 두 버튼 풀림', pageErrors.length === errs0 && !(await locked(p, '#btnGoMake')) && !(await locked(p, '#btnGoRename')), pageErrors.slice(errs0).join(' | '));
  await recv(p, { ...sel(0, 0), count: 0, ids: [] });
  await p.waitForTimeout(40);
  check('25 목록 기준이 없어짐 → 스크립트 오류 0 · 할 일 두 버튼 잠금', pageErrors.length === errs0 && (await locked(p, '#btnGoMake')) && (await locked(p, '#btnGoRename')), pageErrors.slice(errs0).join(' | '));
  await p.close();
}
{
  // C-D14 — 연결 실패: 아래 고정 [{o}곳 연결]은 보조, 다시 연결 결과 뒤 되돌아옴
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await openSel(p);
  const a = await sent(p, 'APPLY');
  await recv(p, { ...preview(a[0].reqId), candidates: B2_CANDS });
  await recv(p, tsPrev(a[0].reqId, B2_TS));
  await p.click('[data-k="todo-link"]');
  await p.waitForTimeout(40);
  await p.click('#btnApplyConfirm');
  await recv(p, { type: 'ERROR', message: 'Connection failed', op: 'APPLY_SELECTED' });
  await p.waitForTimeout(40);
  check('25 연결 실패 → #btnApplyConfirm에 primary 없음 · 주 버튼은 [다시 시도] 하나', !(await p.$eval('#btnApplyConfirm', (e) => e.classList.contains('primary'))) && JSON.stringify(await shownPrimaries(p, '#applyStatus')) === '["retry"]', JSON.stringify(await shownPrimaries(p, '#tab-select')));
  await p.click('#applyStatus .retry-btn');
  const req = (await sent(p, 'APPLY_SELECTED')).at(-1);
  await recv(p, { type: 'APPLY_RESULT', bound: 4, skipped: 0, reasons: {}, skips: [], reqId: req.reqId, textStylesApplied: 0, textStylesSkipped: 0 });
  await p.waitForTimeout(80);
  check('25 다시 연결 결과 뒤 → #btnApplyConfirm primary 되돌아옴', await p.$eval('#btnApplyConfirm', (e) => e.classList.contains('primary')));
  await p.close();
}
{
  // C-D14 — 라이선스 카드 · 내보내기 팝업(주 버튼 하나)
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.click('#btnSettings');
  await p.waitForTimeout(40);
  // B.21 뒤 [결제 · 구독 관리]는 늘 보이고 배포 전에는 잠겨 있다 — 오류 길만 보려고 잠금을 잠시 푼다(링크 준비 뒤 모습)
  await p.evaluate(() => { const b = document.getElementById('btnLicenseLink'); b.removeAttribute('aria-disabled'); delete b.dataset.lock; delete b.dataset.baseLock; });
  await p.click('#btnLicenseLink');
  await recv(p, { type: 'ERROR', message: '열지 못했어요', op: 'OPEN_LICENSE_LINK' });
  await p.waitForTimeout(30);
  const licCard = await p.$eval('#licenseStatus', (e) => e.closest('.step')?.id || '');
  const licPrim = await p.$eval('#licenseStatus', (e) => Array.from(e.closest('.step').querySelectorAll('button.primary')).filter((x) => x.getClientRects().length).map((x) => (x.classList.contains('retry-btn') ? 'retry' : x.id)));
  check('25 라이선스 오류 → 그 카드의 주 버튼은 [다시 시도] 하나(결제 · 구독 관리는 보조)', JSON.stringify(licPrim) === '["retry"]', JSON.stringify({ licCard, licPrim }));
  await p.click('#btnSettings');
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(200);
  await p.click('#btnHeadExport'); // DK-D12
  await p.waitForTimeout(40);
  check('25 내보내기 팝업 — 주 버튼은 [내보내기] 하나([닫기]는 보조)', JSON.stringify(await shownPrimaries(p, '.modal')) === '["btnExport"]', JSON.stringify(await shownPrimaries(p, '.modal')));
  await p.click('#btnExport');
  await recv(p, { type: 'ERROR', message: 'Export failed', op: 'EXPORT' });
  await p.waitForTimeout(30);
  check('25 내보내기 오류 → 팝업의 주 버튼은 [다시 시도] 하나', JSON.stringify(await shownPrimaries(p, '.modal')) === '["retry"]', JSON.stringify(await shownPrimaries(p, '.modal')));
  await p.click('.modal .m-foot button');
  await p.waitForTimeout(30);
  await p.click('#btnHeadExport'); // DK-D12
  await p.waitForTimeout(40);
  check('25 닫았다 다시 열면 상자 없음 · [내보내기] 주 버튼', (await p.$$('.modal .ux.danger')).length === 0 && JSON.stringify(await shownPrimaries(p, '.modal')) === '["btnExport"]', JSON.stringify(await shownPrimaries(p, '.modal')));
  await p.close();
}
{
  // 오류 자리 폴백 — 이름 정리 [이름 바꾸기] · 변수 탭 레이어 선택
  const p = await open(560, 'select');
  await recv(p, PREREQ);
  await recv(p, { ...sel(1, 0), ids: ['r0'], firstName: 'Product card' });
  await p.click('#btnGoRename');
  await p.waitForTimeout(30);
  const rq = (await sent(p, 'RENAME')).at(-1);
  await recv(p, { type: 'RENAME_RESULT', reqId: rq.reqId, applied: false, changes: [], nodes: [
    { id: 'r0', name: 'Product card', type: 'FRAME', depth: 0, parentId: null, keep: 'root' },
    { id: 'a', name: 'Frame 12', type: 'FRAME', depth: 1, parentId: 'r0', after: 'card-header', role: 'card-header' },
  ] });
  await p.waitForTimeout(30);
  await p.click('#btnRename');
  const ra = (await sent(p, 'RENAME_APPLY')).at(-1);
  await recv(p, { type: 'ERROR', message: 'Rename failed', op: 'RENAME_APPLY', reqId: ra.reqId });
  await p.waitForTimeout(30);
  check('25 이름 정리 [이름 바꾸기] 오류 → #renameStatus · 주 버튼 [다시 시도] 하나', (await p.$$('#renameStatus .ux.danger')).length === 1 && (await p.$eval('#renameStatus', (e) => Array.from(e.closest('.step').querySelectorAll('button.primary')).filter((x) => x.getClientRects().length).map((x) => (x.classList.contains('retry-btn') ? 'retry' : x.id)).join(','))) === 'retry');
  await p.close();
}
{
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, sel(1, 0));
  await p.waitForTimeout(300);
  await p.click('#varSide [data-key="side:col:s"]');
  await p.focus('.vf-n[data-id="tx"]');
  await p.keyboard.press('Enter');
  const fq = (await sent(p, 'FIND_VAR_USERS')).at(-1);
  await recv(p, { type: 'VAR_USERS', reqId: fq.reqId, layers: [{ id: 'n1', name: 'Title' }, { id: 'n2', name: 'B6-b · 하위 화면 — 아래 고정 줄 위 끝 + 12 · 스크롤될 때만 그림자 · 아주 긴 레이어 이름이 이어집니다' }], totalLayers: 2, places: 2 });
  await p.waitForTimeout(30);
  // 탭 나누기(§4.8 VF-D35) — 처음 [속성] · 쓰인 곳 줄 없음 · 탭 수
  const t0 = await p.evaluate(() => {
    const tl = document.querySelector('.modal [role="tablist"]');
    const tabs = [...document.querySelectorAll('.modal [role="tab"]')];
    return { label: tl?.getAttribute('aria-label'), tabs: tabs.map((x) => [x.textContent, x.getAttribute('aria-selected'), x.tabIndex]), propsHidden: document.querySelector('#edPanelProps')?.hidden, usesHidden: document.querySelector('#edPanelUses')?.hidden, usesRow: [...document.querySelectorAll('.modal .ed-dl dt')].some((d) => d.textContent === 'Used in'), h: Math.round(document.querySelector('.modal').getBoundingClientRect().height), sticky: getComputedStyle(tl).position };
  });
  check('VF-D35 탭 둘 — [속성] · [쓰인 곳 2](수 = places) · 처음 [속성] · 정지점 하나 · 정의 목록에 쓰인 곳 줄 없음 · 탭 줄 고정 안 함 · aria-label "변수 정보"', JSON.stringify(t0.tabs) === JSON.stringify([['Properties', 'true', 0], ['Used in2', 'false', -1]]) && t0.propsHidden === false && t0.usesHidden === true && !t0.usesRow && t0.sticky !== 'sticky' && t0.label === 'Variable info', JSON.stringify(t0));
  const pl = await pillLook(p, '.modal .ed-tabs');
  check('VF-D36 상세 팝업 탭 알약 — 고른 탭 검은 채움 · 흰 글 · 수 흰색 · 고르지 않은 탭 바탕 없음 · 높이 28 · 둥근 끝 · 줄 아래 선 없음', pillOk(pl), JSON.stringify(pl));
  await p.hover('#edTabProps');
  const ph = await pillLook(p, '.modal .ed-tabs');
  check('VF-D36 고른 탭에 마우스를 올려도 검은 채움 · 흰 글 그대로', ph.selBg && ph.selFg, JSON.stringify(ph));
  await p.mouse.move(0, 0);
  const lay = await p.evaluate(() => {
    const sc = document.querySelector('.modal .m-scroll');
    const go = document.querySelector('.modal .ed-go');
    const gr = go?.getBoundingClientRect();
    const range = document.createRange();
    if (go?.firstChild) range.selectNodeContents(go);
    const tr = go?.firstChild ? range.getBoundingClientRect() : null;
    return { hScroll: sc ? sc.scrollWidth > sc.clientWidth + 1 : null, goOff: gr && tr ? Math.abs((gr.left + gr.right) / 2 - (tr.left + tr.right) / 2) : null, goInside: gr && sc ? gr.right <= sc.getBoundingClientRect().right : null };
  });
  await p.click('#edTabUses');
  const lay2 = await p.evaluate(() => {
    const sc = document.querySelector('.modal .m-scroll');
    const long = [...document.querySelectorAll('.modal .var-use')].at(-1);
    const uses = [...document.querySelectorAll('.modal .var-use')].map((x) => x.getBoundingClientRect());
    const vu = document.querySelector('.ed-usespanel > .var-uses');
    const cs = getComputedStyle(vu);
    const panel = document.querySelector('#edPanelUses').getBoundingClientRect();
    return { oneEach: uses.length === 2 && uses[0].left === uses[1].left && uses[1].top >= uses[0].bottom, hScroll: sc ? sc.scrollWidth > sc.clientWidth + 1 : null, longH: long ? Math.round(long.getBoundingClientRect().height) : 0, shortH: Math.round(document.querySelector('.modal .var-use')?.getBoundingClientRect().height ?? 0), border: cs.borderLeftWidth, ml: cs.marginLeft, full: Math.round(vu.getBoundingClientRect().left) === Math.round(panel.left), fw: getComputedStyle(document.querySelector('.modal .var-use')).fontWeight, h: Math.round(document.querySelector('.modal').getBoundingClientRect().height), focus: document.activeElement?.id };
  });
  check('V-F3 상세 팝업 — [→] 화살표 가로 가운데 · 단추 잘림 없음 · 본문 가로 스크롤 없음', lay.hScroll === false && lay.goOff !== null && lay.goOff <= 1 && lay.goInside === true, JSON.stringify(lay));
  check('V-F3 · VF-D35 [쓰인 곳] 탭 — 레이어 한 줄에 하나씩 · 긴 이름 줄바꿈 · 가로 스크롤 없음 · 폭 전체(왼쪽 선 · 여백 0) · 보통 굵기 · 포커스 고른 탭', lay2.oneEach && lay2.hScroll === false && lay2.longH > lay2.shortH + 8 && lay2.border === '0px' && lay2.ml === '0px' && lay2.full && lay2.fw === '400' && lay2.focus === 'edTabUses', JSON.stringify(lay2));
  check('VF-D35 탭을 바꿔도 팝업 높이 그대로(쓰인 곳이 짧을 때 — 최소 높이 = 열 때 [속성])', lay2.h === t0.h, `${t0.h} → ${lay2.h}`);
  await p.keyboard.press('ArrowLeft');
  check('VF-D35 키보드 ← — [속성]으로 · 포커스 · 패널 바뀜', (await p.evaluate(() => document.activeElement?.id)) === 'edTabProps' && (await p.$eval('#edPanelProps', (e) => !e.hidden)));
  await p.keyboard.press('End');
  check('VF-D35 키보드 End — [쓰인 곳]', (await p.evaluate(() => document.activeElement?.id)) === 'edTabUses' && (await p.$eval('#edPanelUses', (e) => !e.hidden)));
  await p.keyboard.press('ArrowDown');
  check('VF-D35 키보드 ↓ — 탭을 바꾸지 않음(본문 스크롤)', (await p.evaluate(() => document.activeElement?.id)) === 'edTabUses');
  // 선택 모양(§4.8 — V-F4 실기): [모두 선택] → 보이는 줄 모두 · 줄 하나 → 그 줄만 · 성공 알림 없음
  const marks = () => p.$$eval('.modal .var-use', (e) => e.map((x) => (x.classList.contains('selected') && x.getAttribute('aria-pressed') === 'true' ? 1 : 0) + (getComputedStyle(x).backgroundColor !== 'rgba(0, 0, 0, 0)' ? 'b' : '')).join(','));
  check('쓰인 곳 처음 — 선택 모양 없음 · aria-pressed false', (await marks()) === '0,0' && (await p.$$eval('.modal .var-use', (e) => e.every((x) => x.getAttribute('aria-pressed') === 'false'))), await marks());
  const toastsBefore = await p.$$eval('.ds-toast', (e) => e.length);
  await p.click('.modal .uses-head button');
  await p.mouse.move(0, 0);
  const sv = (await sent(p, 'SELECT_VAR_USERS')).at(-1);
  await recv(p, { type: 'SELECT_RESULT', found: 2, requested: 2, capped: false });
  await transitionsDone(p, '.modal .var-use'); // 선택 모양 바탕 전환이 끝난 뒤(프레임이 늦어도 투명으로 읽지 않게)
  check('쓰인 곳 [모두 선택] — SELECT_VAR_USERS · 보이는 줄 모두 선택 모양(바탕 color-surface-selected) · 성공 알림 없음', JSON.stringify(sv?.varIds) === '["tx"]' && (await marks()) === '1b,1b' && (await p.$$eval('.ds-toast', (e) => e.length)) === toastsBefore, await marks());
  await p.click('.modal .var-use >> nth=1');
  await p.mouse.move(0, 0);
  await recv(p, { type: 'SELECT_RESULT', found: 1, requested: 1, capped: false });
  await transitionsDone(p, '.modal .var-use'); // 단추 바탕 전환(motion-duration-fast)이 끝난 뒤
  check('쓰인 곳 줄 하나 누름 — 그 줄만 선택 모양 · SELECT_NODES · 알림 없음', (await marks()) === '0,1b' && JSON.stringify((await sent(p, 'SELECT_NODES')).at(-1)?.ids) === '["n2"]' && (await p.$$eval('.ds-toast', (e) => e.length)) === toastsBefore, await marks());
  await recv(p, { type: 'SELECT_RESULT', found: 0, requested: 1, capped: false });
  await p.waitForTimeout(40);
  check('쓰인 곳 — 못 찾음 경고는 그대로(select.none)', (await p.$$eval('.ds-toast', (e) => e.length)) > toastsBefore);
  await p.click('.modal .var-use');
  const errs0 = pageErrors.length;
  await recv(p, { type: 'ERROR', message: '선택 실패', op: 'SELECT_NODES' });
  await p.waitForTimeout(30);
  check('25 변수 탭 레이어 선택 오류 → 공통 상태 줄 · 콘솔 오류 없음', (await toastText(p)) === '선택 실패' && pageErrors.length === errs0, JSON.stringify({ t: await toastText(p), e: pageErrors.slice(errs0) }));
  await p.close();
}
{
  // 만들기 화면 실행(마법사)이 보낸 요청의 오류는 카드에 띄우지 않음
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
  await recv(p, { ...sel(1, 0), ids: ['w2'] });
  await goSub(p, 'make');
  await p.waitForTimeout(30);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 1 }] });
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(p, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles: [] });
  await p.waitForTimeout(30);
  await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).at(-1).reqId, preview: true, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: { 'spacing/16': { state: 'new' } }, roleRows: [] });
  await p.waitForTimeout(30);
  await p.click('#btnMakeRun');
  await p.waitForTimeout(30);
  const cr = (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1);
  await recv(p, { type: 'ERROR', message: 'Create failed', op: 'CREATE_TOKENS', reqId: cr.reqId });
  await p.waitForTimeout(80);
  const res = await p.$$eval('#makeResults .tr-head', (e) => e.map((x) => x.textContent));
  check('25 마법사 단계 오류 → 만들기 화면 결과에 실패 · 카드 상태 자리에 오류 상자 없음', (await visible(p, '#makeResults')) && res.length > 0 && (await p.$$('.status .ux.danger')).length === 0, JSON.stringify({ res }));
  await p.close();
  {
    // 긴 오류 글(Figma 연결 끊김 등) — 단계 이름이 밀려 사라지지 않고, 글은 줄바꿈해 카드 밖으로 나가지 않는다(ia-v4 §4.3 "일부 실패 · 건너뜀")
    const q = await open(400, 'select');
    await recv(q, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
    await recv(q, { ...PREREQ, tierVars: 3, otherVars: 0 });
    await recv(q, { ...sel(1, 0), ids: ['w2'] });
    await goSub(q, 'make');
    await q.waitForTimeout(30);
    const ex2 = (await sent(q, 'EXTRACT')).at(-1);
    await recv(q, { type: 'EXTRACT_RESULT', reqId: ex2.reqId, warnings: [], selection: 1, tokens: [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 1 }] });
    await recv(q, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(q, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles: [] });
    await q.waitForTimeout(30);
    await recv(q, { type: 'CREATE_RESULT', reqId: (await sent(q, 'CREATE_TOKENS')).at(-1).reqId, preview: true, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: { 'spacing/16': { state: 'new' } }, roleRows: [] });
    await q.waitForTimeout(30);
    await q.click('#btnMakeRun');
    await q.waitForTimeout(30);
    const cr2 = (await sent(q, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1);
    await recv(q, { type: 'ERROR', message: 'Unable to establish connection to Figma after 10 seconds. Please check your internet connection and try again later.', op: 'CREATE_TOKENS', reqId: cr2.reqId });
    await q.waitForTimeout(80);
    const m = await q.evaluate(() => {
      const box = document.getElementById('makeResults');
      const row = Array.from(box.querySelectorAll('.tr-head.mk-res')).find((r) => r.textContent.includes('Unable'));
      if (!row) return null;
      const nm = row.querySelector('.tr-name').getBoundingClientRect();
      const tx = row.querySelector('.tr-cnt').getBoundingClientRect();
      const b = box.getBoundingClientRect();
      return { name: row.querySelector('.tr-name').textContent, nameW: nm.width, txRight: tx.right, boxRight: b.right, txH: tx.height, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
    });
    check('25b 긴 오류 글 — 단계 이름 보임 · 글 줄바꿈 · 카드 밖으로 안 나감 · 가로 스크롤 없음', !!m && m.name === 'Create' && m.nameW > 20 && m.txRight <= m.boxRight + 0.5 && m.txH > 20 && !m.overflow, JSON.stringify(m));
    await q.close();
  }
}

{
  // 26 라이선스 구매 버튼(IA v4 §4.10 · B.21) — 늘 보이고, 결제 링크가 자리표시자면 잠긴다. 글은 티어별.
  const p = await open(560, 'settings');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'none' });
  await p.waitForTimeout(30);
  const lk = () => p.evaluate(() => { const b = document.getElementById('btnLicenseLink'); const r = b.getBoundingClientRect(); return { text: b.textContent, title: b.title, dis: b.getAttribute('aria-disabled'), shown: r.width > 0 && r.height > 0 && getComputedStyle(document.getElementById('licenseLinkRow')).display !== 'none' }; });
  const f = await lk();
  // B.135: 결제 · 포털 주소가 채워짐(2026-12-22) → 잠금 없음(B.21 — 주소를 넣으면 저절로 풀림).
  check('26 무료 · 주소 채움 → [Get Pro] 보임 · 잠금 없음 · 툴팁 그대로', f.shown && f.text === 'Get Pro' && f.dis === null && f.title === 'Opens the checkout page', JSON.stringify(f));
  await p.evaluate(() => { window.__sent.length = 0; });
  await p.click('#btnLicenseLink');
  await p.waitForTimeout(30);
  check('26 [Get Pro] 누름 → OPEN_LICENSE_LINK{purchase}', JSON.stringify((await sent(p, 'OPEN_LICENSE_LINK')).map((m) => m.target)) === '["purchase"]');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'key', status: 'active' });
  await p.waitForTimeout(30);
  const pd = await lk();
  check('26 유료 → [User Info] · 툴팁 바뀜 · 잠금 없음', pd.text === 'User Info' && pd.dis === null && pd.title === 'Opens your purchase and license key page', JSON.stringify(pd));
  await p.evaluate(() => { window.__sent.length = 0; });
  await p.click('#btnLicenseLink');
  await p.waitForTimeout(30);
  check('26 [User Info] 누름 → OPEN_LICENSE_LINK{portal}', JSON.stringify((await sent(p, 'OPEN_LICENSE_LINK')).map((m) => m.target)) === '["portal"]');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'none' });
  await p.waitForTimeout(30);
  check('26 다시 무료 → [유료 구매하기 ↗]', (await lk()).text === 'Get Pro');
  await p.close();
}

{
  // B.135 PL-D9 · PL-D10 — 하단 띠 칩 · 환불 링크
  const p = await open(560, 'settings');
  const st = () => p.evaluate(() => {
    const c = document.getElementById('btnAppChip'); const bar = document.getElementById('appBar').getBoundingClientRect(); const r = document.getElementById('licenseRefund');
    return { chip: c.textContent, pro: c.classList.contains('is-pro'), lock: c.getAttribute('aria-disabled'), tip: c.title, barB: Math.round(bar.bottom), barH: Math.round(bar.height), vh: innerHeight, ver: document.getElementById('appVersion').textContent, refund: !r.hidden, rText: r.textContent, rTip: r.title };
  });
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'none' });
  await p.waitForTimeout(30);
  const f = await st();
  check('B.135 PL-D10 무료 — 띠 창 바닥 · 높이 24 · 옅은 칩 [Get Pro] · 버전 글 · 잠금 없음 · 툴팁 = 구매 버튼 · 환불 링크 없음', f.barB === f.vh && f.barH === 24 && f.chip === 'Get Pro' && !f.pro && f.lock === null && f.tip === 'Opens the checkout page' && /^v\d+\.\d+\.\d+$/.test(f.ver) && !f.refund, JSON.stringify(f));
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'key', status: 'active' });
  await p.waitForTimeout(30);
  const k = await st();
  check('B.135 PL-D9 · PL-D10 유료(키) — 켜진 칩 [PRO] · 환불 링크 글 · 툴팁(메일 주소)', k.chip === 'PRO' && k.pro && k.refund && k.rText === 'Refund within 14 days' && /^Email us within 14 days of purchase for a full refund — \S+@\S+$/.test(k.rTip), JSON.stringify(k));
  await p.evaluate(() => { window.__sent.length = 0; });
  await p.click('#licenseRefund');
  await p.waitForTimeout(30);
  check('B.135 PL-D9 환불 링크 누름 → OPEN_LICENSE_LINK{refund}', JSON.stringify((await sent(p, 'OPEN_LICENSE_LINK')).map((m) => m.target)) === '["refund"]');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await p.waitForTimeout(30);
  const d = await st();
  check('B.135 PL-D9 개발 토글 유료 — 칩은 [PRO] · 환불 링크는 숨김(키로 연 때만)', d.chip === 'PRO' && !d.refund, JSON.stringify(d));
  await p.close();
}

{
  // B.126 키 = Figma 계정 1개(ia-v4 §4.10 LA-D1–LA-D7) — 확인 띠 · 포커스 · Esc · 로그인 없음 · "Tied to" 줄 · 가격 글
  const p = await open(560, 'settings');
  const bodies = [];
  let reply = { valid: false, code: 'confirm', error: 'confirm' };
  await p.route('**/verify', async (r) => { bodies.push(JSON.parse(r.request().postData() || '{}')); await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply) }); });
  const ME = { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'none', userId: 'u-123', userName: '투명군' };
  await recv(p, ME);
  await p.waitForTimeout(30);
  check('B.151 PH-D1 FREE — 안내 · 가격 줄 보임', await p.evaluate(() => ['licenseHint', 'licenseLinkHint'].every((id) => { const e = document.getElementById(id); return !e.hidden && e.getClientRects().length > 0; })));
  check('B.126 가격 글 = PRICE_LABEL', (await p.textContent('#licenseLinkHint')) === 'Pro · Launch price $49.90 once · 1 Figma account', await p.textContent('#licenseLinkHint')); // B.141 LK-D7
  check('B.126 LA-D5 [Remove key] 없음(계정 단위라 이 기기 지우기는 필요 없음)', (await p.$('#btnClearLicense')) === null);
  {
    const PAID = { ...ME, tier: 'paid', unlimited: true, source: 'key', status: 'active', expiresAt: Date.UTC(2027, 0, 17) };
    await recv(p, { ...PAID, licenseExpiresAt: Date.UTC(2027, 11, 18) }); await p.waitForTimeout(20);
    const yr = await p.textContent('#licenseInfo');
    check('B.126 LA-D8 Q2 연 구독 — 키 줄 날짜 = 키 만료(토큰 날짜 아님)', yr.endsWith(' · expires 2027-12-18') && !yr.includes('2027-01-17'), yr);
    await recv(p, PAID); await p.waitForTimeout(20);
    const life = await p.textContent('#licenseInfo');
    check('B.126 LA-D8 Q2 평생 · 모름 — 날짜 글 없음 · lifetime 글 없음', !/expires|lifetime/i.test(life), life);
    // B.151 PH-D1 · PH-D3 — PRO면 구매 안내 두 줄 숨김 · 키 칸 줄 위 여백 0 · FREE로 돌아오면 다시 보임
    const ph = () => p.evaluate(() => { const v = (id) => { const e = document.getElementById(id); return !e.hidden && e.getClientRects().length > 0; }; return { hint: v('licenseHint'), price: v('licenseLinkHint'), mt: getComputedStyle(document.getElementById('licenseKey').closest('.row')).marginTop, text: document.getElementById('licenseLinkHint').textContent }; });
    const phPro = await ph();
    check('B.151 PH-D1 · PH-D3 PRO — 안내 · 가격 줄 숨김(칸 없음) · 키 칸 줄 위 여백 0px', !phPro.hint && !phPro.price && phPro.mt === '0px', JSON.stringify(phPro));
    await recv(p, ME); await p.waitForTimeout(20);
    const phFree = await ph();
    check('B.151 PH-D1 FREE로 돌아옴 — 두 줄 다시 보임 · 가격 글 그대로', phFree.hint && phFree.price && phFree.text === 'Pro · Launch price $49.90 once · 1 Figma account', JSON.stringify(phFree));
  }
  check('B.126 띠는 처음에 숨김', await p.$eval('#licenseTieBand', (e) => e.hidden && e.getClientRects().length === 0));
  await p.fill('#licenseKey', 'KEY-ABC');
  await p.click('#btnVerify');
  await p.waitForFunction(() => !document.getElementById('licenseTieBand').hidden, null, { timeout: 3000 }).catch(() => {});
  const band = await p.$eval('#licenseTieBand', (e) => { const cs = getComputedStyle(e); return { shown: e.getClientRects().length > 0, text: document.getElementById('licenseTieAsk').textContent, focus: document.activeElement?.id, r: cs.borderTopLeftRadius, bl: cs.borderLeftWidth, bt: cs.borderTopWidth, shadow: cs.boxShadow, afterRow: e.previousElementSibling?.contains(document.getElementById('licenseKey')), beforeInfo: e.nextElementSibling?.id }; });
  check('B.126 LA-D3 confirm → 띠 · 글 · 포커스 [Tie key] · 키 줄 아래 · #licenseInfo 위', band.shown && band.text === "Tie this key to 투명군's Figma account? To move it later, contact us." && band.focus === 'btnTie' && band.afterRow && band.beforeInfo === 'licenseInfo', JSON.stringify(band));
  check('B.126 띠가 열리면 상태 줄 비움(확인 중 글 없음)', (await p.textContent('#licenseStatus')).trim() === '', await p.textContent('#licenseStatus'));
  check('B.126 띠는 카드 아님 — 둥근 모서리 0 · 옆 테두리 0 · 그림자 없음 · 위 선 1px', band.r === '0px' && band.bl === '0px' && band.shadow === 'none' && band.bt === '1px', JSON.stringify(band));
  const b0 = bodies[0] || {};
  check('B.126 LA-D1 요청 — user = 해시(원래 id 아님) · confirm 없음', typeof b0.user === 'string' && b0.user.length === 43 && !JSON.stringify(b0).includes('u-123') && !('confirm' in b0) && b0.key === 'KEY-ABC', JSON.stringify(b0));
  const lv = (await sent(p, 'LICENSE_VERIFIED')).at(-1);
  check('B.126 confirm도 LICENSE_VERIFIED로 보냄(캐시 판단은 code)', lv && lv.result.ok === false && lv.result.code === 'confirm', JSON.stringify(lv));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  check('B.126 Esc → 띠 닫힘 · 포커스 [Check key] · 설정 화면 그대로', (await p.$eval('#licenseTieBand', (e) => e.hidden)) && (await p.evaluate(() => document.activeElement?.id)) === 'btnVerify' && (await p.isVisible('#tab-settings')));
  await p.click('#btnVerify');
  await p.waitForFunction(() => !document.getElementById('licenseTieBand').hidden, null, { timeout: 3000 }).catch(() => {});
  await p.click('#btnTieCancel');
  check('B.126 [Cancel] → 띠 닫힘 · 포커스 [Check key] · 상태 줄 비움', (await p.$eval('#licenseTieBand', (e) => e.hidden)) && (await p.evaluate(() => document.activeElement?.id)) === 'btnVerify' && (await p.textContent('#licenseStatus')).trim() === '');
  await p.click('#btnVerify');
  await p.waitForFunction(() => !document.getElementById('licenseTieBand').hidden, null, { timeout: 3000 }).catch(() => {});
  reply = { valid: false, code: 'taken', error: 'x' };
  await p.click('#btnTie');
  await p.waitForTimeout(80);
  const bt = bodies.at(-1) || {};
  check('B.126 [Tie key] → confirm:true로 다시 보냄 · 띠 닫힘 · 포커스 [Check key]', bt.confirm === true && bt.user === b0.user && (await p.$eval('#licenseTieBand', (e) => e.hidden)) && (await p.evaluate(() => document.activeElement?.id)) === 'btnVerify', JSON.stringify(bt));
  // 키 칸을 고치면 띠를 닫는다
  reply = { valid: false, code: 'confirm', error: 'confirm' };
  await p.click('#btnVerify');
  await p.waitForFunction(() => !document.getElementById('licenseTieBand').hidden, null, { timeout: 3000 }).catch(() => {});
  await p.fill('#licenseKey', 'KEY-ABD');
  check('B.126 키 칸을 고치면 띠 닫힘', await p.$eval('#licenseTieBand', (e) => e.hidden));
  // 백그라운드 확인은 confirm을 받아도 띠를 열지 않는다(LA-D6)
  await recv(p, { type: 'REQUEST_VERIFY', key: 'KEY-ABC' });
  await p.waitForTimeout(120);
  check('B.126 백그라운드 confirm → 띠 안 엶 · LICENSE_VERIFIED{confirm, background}(B.141 LK-D3)', (await p.$eval('#licenseTieBand', (e) => e.hidden)) && (await sent(p, 'LICENSE_VERIFIED')).at(-1)?.result?.code === 'confirm' && (await sent(p, 'LICENSE_VERIFIED')).at(-1)?.background === true);
  check('B.141 사용자가 누른 확인에는 background 없음', !('background' in ((await sent(p, 'LICENSE_VERIFIED')).at(-2) ?? {})), JSON.stringify((await sent(p, 'LICENSE_VERIFIED')).at(-2)));
  // 유료 · 키 → "Tied to" 줄
  await recv(p, { ...ME, tier: 'paid', unlimited: true, source: 'key', status: 'active' });
  await p.waitForTimeout(30);
  check('B.126 유료 · 키 → "Tied to 투명군\'s Figma account" 줄', (await p.isVisible('#licenseTied')) && (await p.textContent('#licenseTied')) === "Tied to 투명군's Figma account");
  await recv(p, { ...ME, tier: 'paid', unlimited: true, source: 'dev' });
  await p.waitForTimeout(30);
  check('B.126 개발 티어면 "Tied to" 줄 숨김', !(await p.isVisible('#licenseTied')));
  // 로그인 없음 → 보내지 않고 안내
  await recv(p, { ...ME, userId: null, userName: undefined });
  await p.waitForTimeout(30);
  const n = bodies.length;
  await p.fill('#licenseKey', 'KEY-ABC');
  await p.click('#btnVerify');
  await p.waitForTimeout(80);
  check('B.126 로그인 없음 → "Sign in to Figma to check the key" · 서버에 안 보냄', (await p.textContent('#licenseStatus')).includes('Sign in to Figma to check the key') && bodies.length === n, await p.textContent('#licenseStatus'));
  // 이름 없는 계정의 띠 글
  await recv(p, { ...ME, userName: undefined });
  await p.waitForTimeout(30);
  await p.click('#btnVerify');
  await p.waitForFunction(() => !document.getElementById('licenseTieBand').hidden, null, { timeout: 3000 }).catch(() => {});
  check('B.126 이름 없으면 띠 글 "your Figma account"', (await p.textContent('#licenseTieAsk')) === 'Tie this key to your Figma account? To move it later, contact us.');
  await p.close();
}

{
  // 2026-12-22 배포 실기 — Figma 앱 UI에는 crypto.subtle이 없다. 없어도 해시 · 요청 · 띠가 되고, 답이 없으면 15초 뒤 offline.
  // (file:// · localhost 브라우저는 보안 컨텍스트라 crypto.subtle이 있어 앞 흐름은 이것을 놓쳤다.)
  const p = await browser.newPage({ viewport: { width: 560, height: 510 } });
  await pinPlatform(p);
  p.setDefaultTimeout(8000);
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => {
    Object.defineProperty(window.crypto, 'subtle', { get: () => undefined, configurable: true });
    window.__sent = [];
    window.parent.postMessage = (m) => window.__sent.push(m.pluginMessage);
  });
  await p.goto(url);
  await goTab(p, 'settings');
  check('배포 — 페이지에 crypto.subtle 없음(Figma 앱 흉내)', (await p.evaluate(() => typeof crypto.subtle)) === 'undefined');
  const bodies = [];
  let hang = false;
  await p.route('**/verify', async (r) => {
    bodies.push(JSON.parse(r.request().postData() || '{}'));
    if (hang) return; // 답하지 않음 — 시간 제한 확인
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ valid: false, code: 'confirm', error: 'confirm' }) });
  });
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'none', userId: 'u-123', userName: '투명군' });
  await p.waitForTimeout(30);
  await p.fill('#licenseKey', 'KEY-ABC');
  await p.click('#btnVerify');
  await p.waitForFunction(() => !document.getElementById('licenseTieBand').hidden, null, { timeout: 3000 }).catch(() => {});
  const { createHash } = await import('node:crypto');
  const want = createHash('sha256').update('design-system-linker:u-123').digest('base64url');
  check('배포 — crypto.subtle 없이 [Check key] → 요청 user = 전과 같은 SHA-256 해시 · 확인 띠', bodies[0]?.user === want && !(await p.$eval('#licenseTieBand', (e) => e.hidden)), JSON.stringify(bodies[0]));
  check('배포 — crypto.subtle 없어도 페이지 오류 없음', errs.length === 0, errs.join(' | '));
  // B.141 LK-D1: 서명 토큰이 오면 UI는 확인하지 않고 그대로 {ok:true, token}으로 넘긴다(tier · expiresAt 없음) — 서명 · 클레임은 본체가 본다(가짜 서명 거절은 test/figma.test.mjs B.141 ①).
  await p.unroute('**/verify');
  await p.route('**/verify', async (r) => {
    if (hang) return;
    const h = Buffer.from('{"alg":"ES256","typ":"JWT"}').toString('base64url');
    const pl = Buffer.from(JSON.stringify({ tier: 'paid', iss: 'design-system-linker-license', aud: 'design-system-linker', sub: want, exp: 4102444800 })).toString('base64url');
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ token: `${h}.${pl}.${Buffer.alloc(64, 7).toString('base64url')}` }) });
  });
  await p.click('#btnTieCancel');
  await p.click('#btnVerify');
  await p.waitForTimeout(300);
  const fake = (await sent(p, 'LICENSE_VERIFIED')).at(-1);
  check('배포 — 서명 토큰 → LICENSE_VERIFIED{ok:true, token}만(UI는 tier · expiresAt을 싣지 않음 — B.141 LK-D1)', fake && fake.result.ok === true && typeof fake.result.token === 'string' && !('tier' in fake.result) && !('expiresAt' in fake.result), JSON.stringify(fake));
  // 답이 오지 않으면 15초 뒤 offline으로 보낸다
  hang = true;
  const before = (await sent(p, 'LICENSE_VERIFIED')).length;
  await p.click('#btnVerify');
  await p.waitForTimeout(16000);
  const to = await sent(p, 'LICENSE_VERIFIED');
  check('배포 — 답이 15초 넘게 없으면 LICENSE_VERIFIED{offline}', to.length === before + 1 && to.at(-1).result.offline === true, JSON.stringify(to.at(-1)));
  await p.close();
}

{
  // 2026-12-22 오프라인 실기 — 선택 읽기 답이 오지 않으면 20초 뒤 "Couldn't read the selection · Read again"(진행이 오면 다시 20초).
  const p = await open(560, 'select');
  await p.clock.install();
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 2), scanned: 40, ids: ['1:2'] });
  await p.clock.runFor(600);
  const ap = (await sent(p, 'APPLY')).at(-1);
  check('오프라인 읽기 — 찾기 보냄 · 카드 "Reading selection…"', !!ap && ap.preview === true && (await p.textContent('#selCards')).includes('Reading selection…'), await p.textContent('#selCards'));
  await p.clock.runFor(15000);
  await recv(p, { type: 'PROGRESS', op: 'bind', done: 50, total: 400 }); // 진행 → 다시 20초
  await p.clock.runFor(15000);
  check('오프라인 읽기 — 진행이 온 뒤 20초 안이면 아직 읽는 중', (await p.textContent('#selCards')).includes('Reading selection…'), await p.textContent('#selCards'));
  await p.clock.runFor(6000);
  const txt = await p.textContent('#selCards');
  check('오프라인 읽기 — 답 없이 20초 → "Couldn\'t read the selection" · [Read again]', txt.includes("Couldn't read the selection") && !txt.includes('Reading selection…') && (await p.$$eval('#selCards button', (bs) => bs.some((b) => b.textContent.trim() === 'Read again'))), txt);
  await recv(p, { type: 'APPLY_RESULT', preview: true, reqId: ap.reqId, bound: 0, skipped: 0, candidates: [], counts: {}, skips: [] });
  await recv(p, { type: 'TEXT_STYLES_PREVIEW', reqId: ap.reqId, rows: [] });
  check('오프라인 읽기 — 늦게 온 옛 답은 버림(실패 카드 그대로)', (await p.textContent('#selCards')).includes("Couldn't read the selection"), await p.textContent('#selCards'));
  const n = (await sent(p, 'APPLY')).length;
  await p.click('#selCards button:has-text("Read again")');
  await p.clock.runFor(100);
  check('오프라인 읽기 — [Read again] → 새 찾기 · 읽는 중', (await sent(p, 'APPLY')).length === n + 1 && (await p.textContent('#selCards')).includes('Reading selection…'), await p.textContent('#selCards'));
  // ③ 오프라인 줄 — 글꼴 시간 초과(font-offline) 레이어가 있으면 ✓ 모습이어도 회색 줄 + [Read again]
  const ap2 = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { type: 'APPLY_RESULT', preview: true, reqId: ap2.reqId, bound: 0, skipped: 2, candidates: [], counts: {}, skips: [], skipLayers: { 'font-offline': 2 } });
  await recv(p, { type: 'TEXT_STYLES_PREVIEW', reqId: ap2.reqId, rows: [] });
  await p.clock.runFor(100);
  const off = await p.textContent('#selCards');
  check('오프라인 읽기 ③ — font-offline → 카드 1 "Some text wasn\'t read while offline · Read again"', off.includes("Some text wasn't read while offline · Read again") && off.includes('✓'), off);
  const n2 = (await sent(p, 'APPLY')).length;
  const r2 = (await sent(p, 'FONT_WAIT_RESET')).length;
  await p.click('[data-k="offline-read"]');
  await p.clock.runFor(100);
  check('오프라인 읽기 ③ — [Read again] → 새 찾기', (await sent(p, 'APPLY')).length === n2 + 1);
  check('오프라인 읽기 ④ — [Read again] → 글꼴 기억 지움(FONT_WAIT_RESET)이 찾기보다 먼저', (await sent(p, 'FONT_WAIT_RESET')).length === r2 + 1);
  await p.close();
}

/* ---------- B.119 내보내기 단추 자리 — 변수 탭 머리 줄(ia-v4 §2.13 EX-D1–EX-D5) ---------- */
{
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.waitForTimeout(60);
  const shown = () => p.$eval('#btnHeadExport', (e) => e.getClientRects().length > 0);
  const ex = await p.$eval('#btnHeadExport', (e) => {
    const r = e.getBoundingClientRect();
    return { inHead: !!e.closest('#listHead .lh-row'), inTabBar: !!e.closest('#tabBar'), prev: e.previousElementSibling?.id, next: e.nextElementSibling?.id, w: Math.round(r.width), h: Math.round(r.height), title: e.title, label: e.getAttribute('aria-label'), cls: ['icon-btn', 'ds-btn', 'ds-icbtn', 'ds-btn--ghost', 'ds-btn--sm'].every((c) => e.classList.contains(c)) };
  });
  check('B.119 EX-D1 · EX-D2 [내보내기] — 머리 줄 검색 뒤 · [가져오기](B.128) 앞 · 탭 줄에 없음 · 아이콘 단추 클래스 · 24×24 · 툴팁 · 이름 "코드로 내보내기"', ex.inHead && !ex.inTabBar && ex.prev === 'searchBox' && ex.next === 'btnHeadImport' && ex.cls && ex.w === 24 && ex.h === 24 && ex.title === 'Export as code' && ex.label === 'Export as code', JSON.stringify(ex));
  const svg = await p.$eval('#btnHeadExport svg', (e) => e.innerHTML);
  check('B.119 EX-D2 아이콘 upload(2026-12-22 사용자 — 내보내기 = 위 화살표 + 받침)', /M12 3v12/.test(svg) && !/M12 15V3/.test(svg), svg);
  const impSvg = await p.$eval('#btnHeadImport svg', (e) => e.innerHTML);
  check('B.128 [가져오기] 아이콘 download(2026-12-22 사용자 — 가져오기 = 아래 화살표 + 받침)', /M12 15V3/.test(impSvg) && !/M12 3v12/.test(impSvg), impSvg);
  // EX-D3 — 같은 팝업 · 닫으면 포커스 이 단추
  await p.click('#btnHeadExport');
  await p.waitForTimeout(60);
  check('B.119 EX-D3 누름 → 내보내기 팝업', (await p.$$('.modal')).length === 1 && (await p.$('.modal #btnExport')) !== null);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(60);
  check('B.119 EX-D3 팝업 닫힘 → 포커스 [내보내기]', (await p.$$('.modal')).length === 0 && (await p.evaluate(() => document.activeElement?.id)) === 'btnHeadExport', await p.evaluate(() => document.activeElement?.id));
  // EX-D3 — 팝업을 연 채 변수 0개가 되면 닫을 때 빈 상태 [＋ 변수 만들기]
  await p.click('#btnHeadExport');
  await p.waitForTimeout(60);
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await p.waitForTimeout(60);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(60);
  check('B.119 EX-D3 팝업 연 채 빈 상태 → 닫으면 포커스 #btnVarEmptyCreate', (await p.$$('.modal')).length === 0 && (await p.evaluate(() => document.activeElement?.id)) === 'btnVarEmptyCreate', await p.evaluate(() => document.activeElement?.id));
  // EX-D4 — 빈 상태 · 다른 탭 · 설정에서는 입구 없음
  check('B.119 EX-D4 빈 상태 — [내보내기] 안 보임', !(await shown()));
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.waitForTimeout(60);
  const where = {};
  where.variables = await shown();
  await p.click('#tabbtn-select'); await p.waitForTimeout(40); where.select = await shown();
  await p.click('#tabbtn-tools'); await p.waitForTimeout(40); where.tools = await shown();
  await p.click('#btnSettings'); await p.waitForTimeout(40); where.settings = await shown();
  check('B.119 EX-D4 [내보내기]는 변수 탭 목록에서만 보임(선택 · 도구 · 설정 없음)', where.variables && !where.select && !where.tools && !where.settings, JSON.stringify(where));
  await p.close();
}

/* ---------- B.120 변수 탭 빈 상태 — 주 버튼 하나 + 아래 고정 줄(ia-v4 §2.14 VE-D1–VE-D5) ---------- */
for (const tier of ['paid', 'free']) {
  const p = await open(560, 'variables');
  await recv(p, { type: 'LICENSE_STATUS', tier, unlimited: tier === 'paid', source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await p.waitForTimeout(60);
  const g = await p.evaluate(() => {
    const px = (e) => e.getBoundingClientRect();
    const ve = document.getElementById('varEmpty');
    const make = document.getElementById('btnVarEmptyMake');
    const foot = document.getElementById('varEmptyFoot');
    const cr = document.getElementById('btnVarEmptyCreate');
    const fr = px(foot);
    return {
      title: ve.querySelector('.ve-title')?.textContent, titleFs: getComputedStyle(ve.querySelector('.ve-title')).fontSize,
      desc: document.getElementById('varEmptyDesc').textContent, padTop: getComputedStyle(ve).paddingTop,
      primary: make.classList.contains('primary') && make.classList.contains('ds-btn--primary'), makeH: Math.round(px(make).height),
      dot: [...ve.childNodes].some((n) => n.nodeType === 3 && n.textContent.includes('·')), card: ['border-top-width', 'border-radius'].some((k) => parseFloat(getComputedStyle(ve)[k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())]) > 0),
      footIn: ve.contains(foot) && foot.contains(cr), footCls: foot.classList.contains('vf-create'), footL: Math.round(fr.left), footR: Math.round(fr.right), footB: Math.round(fr.bottom), footH: Math.round(fr.height), winW: innerWidth, winH: innerHeight,
      iconX: Math.round(px(cr.querySelector('svg')).left), crCls: cr.classList.contains('ds-btn--ghost') && !cr.classList.contains('link'), crText: cr.textContent.trim(),
    };
  });
  const wantDesc = tier === 'paid' ? 'Create Global and Semantic from layers, JSON or Brand palette' : 'Create variables from layers, JSON or Brand palette';
  check(`B.120 VE-D1 ${tier} — 제목 13 · 등급별 설명 · 위 여백 40 · 주 버튼 28 · 구분점 없음 · 카드 아님`, g.title === 'No variables yet' && g.titleFs === '13px' && g.desc === wantDesc && g.padTop === '40px' && g.primary && g.makeH === 28 && !g.dot && !g.card, JSON.stringify(g));
  check(`B.120 VE-D3 ${tier} — 아래 고정 줄(.vf-create) 안 [＋ 변수 만들기] · 창 전체 폭 · 바닥 · 높이 40 · 아이콘 x 12(단추 테두리 1 — ±1) · ghost 단추`, g.footIn && g.footCls && g.footL === 0 && g.footR === g.winW && g.footB === g.winH - AB && g.footH === 40 && Math.abs(g.iconX - 12) <= 1 && g.crCls && g.crText === 'Create variable', JSON.stringify(g));
  if (tier === 'paid') {
    // VE-D2 — 기준 없음: 잠김 + 안내 글 · aria-describedby / 기준 있음: 풀림 · 안내 글 숨김
    const hint = () => p.evaluate(() => ({ shown: !document.getElementById('varEmptyHint').hidden && document.getElementById('varEmptyHint').getClientRects().length > 0, text: document.getElementById('varEmptyHint').textContent, desc: document.getElementById('btnVarEmptyMake').getAttribute('aria-describedby') }));
    const h0 = await hint();
    check('B.120 VE-D2 기준 없음 — 주 버튼 잠김 · 안내 글 「선택이 없어요 — …」 · aria-describedby', (await locked(p, '#btnVarEmptyMake')) && h0.shown && h0.text === 'Nothing selected — select layers on the canvas' && h0.desc === 'varEmptyHint', JSON.stringify(h0));
    const ns0 = await p.evaluate(() => { const l = document.querySelector('#varEmpty .ns-links'); return l && { prev: l.previousElementSibling?.id, center: l.classList.contains('is-center') && getComputedStyle(l).justifyContent === 'center', mt: getComputedStyle(l).marginTop, ks: Array.from(l.querySelectorAll('button')).map((b) => b.dataset.k).join(',') }; });
    check('B.146 NS-D2b 기준 없음 — 빈 상태 안내 글 아래 같은 링크 줄(가운데 · 위 16)', !!ns0 && ns0.prev === 'varEmptyHint' && ns0.center && ns0.mt === '16px' && ns0.ks === 'nsCreate,nsImport,nsPalette', JSON.stringify(ns0));
    // VE-D4 — Toast는 아래 줄 위 + 12(52)
    await p.evaluate(() => document.getElementById('btnVarEmptyMake').click()); // aria-disabled는 Playwright가 누르지 않음
    await p.waitForTimeout(80);
    const tb = await p.evaluate(() => document.documentElement.style.getPropertyValue('--toast-bottom'));
    check('B.120 VE-D4 잠긴 주 버튼 누름 → warning Toast · 아래 고정 줄 위 + 12(--toast-bottom 52px + 하단 띠 24)', (await toastTone(p)) === 'warning' && tb === `${52 + AB}px`, tb);
    await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
    await p.waitForTimeout(40);
    const h1 = await hint();
    check('B.120 VE-D2 기준 생김 — 풀림 · 안내 글 숨김 · aria-describedby 없음', !(await locked(p, '#btnVarEmptyMake')) && !h1.shown && h1.desc === null, JSON.stringify(h1));
    check('B.146 NS-D2b 기준 생김 — 링크 줄 없어짐', (await p.$$('#varEmpty .ns-links')).length === 0);
    // VE-D4 — 포커스 순서: 탭 패널 → 주 버튼 → [＋ 변수 만들기]
    await p.focus('#tab-variables');
    await p.keyboard.press('Tab');
    const f1 = await p.evaluate(() => document.activeElement?.id);
    await p.keyboard.press('Tab');
    const f2 = await p.evaluate(() => document.activeElement?.id);
    check('B.120 VE-D4 포커스 순서 — 탭 패널 → [선택에서 변수 만들기] → [＋ 변수 만들기]', f1 === 'btnVarEmptyMake' && f2 === 'btnVarEmptyCreate', JSON.stringify([f1, f2]));
    // 등급이 바뀌면 설명도
    await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
    await p.waitForTimeout(30);
    check('B.120 VE-D1 LICENSE_STATUS로 무료가 되면 설명도 무료 글', (await p.textContent('#varEmptyDesc')) === 'Create variables from layers, JSON or Brand palette', await p.textContent('#varEmptyDesc'));
  }
  await p.close();
}
{
  // VE-D3 큰 창(880) — 아래 줄은 최대 560 가운데
  const p = await open(880, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await p.evaluate(() => document.body.classList.add('is-large'));
  await p.waitForTimeout(60);
  const r = await p.evaluate(() => { const b = document.getElementById('varEmptyFoot').getBoundingClientRect(); return { l: Math.round(b.left), w: Math.round(b.width), win: innerWidth }; });
  check('B.120 VE-D3 큰 창 — 빈 상태 아래 줄 최대 560 · 가운데', r.w === 560 && Math.abs(r.l - (r.win - 560) / 2) <= 1, JSON.stringify(r));
  await p.close();
}

/* ---------- B.146 선택 없음 글자 링크 — 누른 뒤 가는 곳(ia-v4 §2.20 NS-D4 · NS-D5) ---------- */
{
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  const h3 = () => p.evaluate(() => document.querySelector('.modal h3')?.textContent ?? null);
  // 목록을 받기 전에 누르면 변수 탭으로 가고, 팝업은 목록을 받은 뒤 연다
  await p.click('#selCards [data-k="nsImport"]');
  await p.waitForTimeout(30);
  const before = await h3();
  check('B.146 NS-D4 [Import JSON] → 변수 탭 · 목록 받기 전엔 팝업 미룸', (await p.getAttribute('#tabbtn-variables', 'aria-selected')) === 'true' && before === null, String(before));
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await p.waitForTimeout(40);
  check('B.146 NS-D4 목록을 받으면 가져오기 팝업 열림', (await h3()) === 'Import from JSON', String(await h3()));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(40);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(30);
  await p.click('#selCards [data-k="nsCreate"]');
  await p.waitForTimeout(40);
  check('B.146 NS-D4 [Create variable] → 변수 탭 · 새 변수 팝업', (await p.getAttribute('#tabbtn-variables', 'aria-selected')) === 'true' && (await p.$$('.modal')).length === 1 && (await p.$$('.modal .ed-plain')).length >= 1);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(40);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(30);
  await p.click('#selCards [data-k="nsPalette"]');
  await p.waitForTimeout(40);
  check('B.146 NS-D4 [Brand palette] → 도구 탭 › 브랜드 팔레트', (await p.getAttribute('#tabbtn-tools', 'aria-selected')) === 'true' && (await visible(p, '#toolPalette')));
  await p.close();
}

/* ---------- S-4 변수 탭 머리 줄 아이콘 · 지정 결과 문장(IA v4 §4.6 "변수 탭 머리 줄 — S-4" · §4.7 "지정 결과 문장 — S-4" · B.58) ---------- */
{
  const p = await open(560, 'variables');
  const shot = async (name) => { if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, name) }); };
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  const head = await p.evaluate(() => {
    const u = document.getElementById('btnVarUnused');
    const m = document.getElementById('btnHeadExport'); // 같은 모양 비교 대상 — B.119 EX-D2 뒤 같은 머리 줄 [내보내기]
    const r = u.getBoundingClientRect();
    const cls = (e) => [...e.classList].sort().join(' ');
    return {
      order: [...document.querySelectorAll('#listHead .lh-row > *')].map((e) => e.id),
      sameClass: ['ds-btn', 'ds-icbtn', 'ds-btn--ghost', 'ds-btn--sm'].every((c) => u.classList.contains(c) && m.classList.contains(c)), title: u.title, label: u.getAttribute('aria-label'), text: u.textContent.trim(),
      svg: u.querySelectorAll('svg').length, w: Math.round(r.width), h: Math.round(r.height), next: u.nextElementSibling?.id,
    };
  });
  check('S-4 · B.119 · B.128 머리 줄 — 검색 · [내보내기] · [가져오기] · [안 쓰는 변수 찾기] 순서 · 그 뒤 없음(DK-D12 [⋯] 없앰)', JSON.stringify(head.order) === JSON.stringify(['searchBox', 'btnHeadExport', 'btnHeadImport', 'btnVarUnused']) && head.next === undefined, JSON.stringify(head));
  check('S-4 새 단추 — 아이콘 단추 클래스(ds-btn ds-icbtn ghost sm) · 글자 없음 · 아이콘 하나 · 24×24 이상 · 툴팁 · 접근성 이름 "안 쓰는 변수 찾기"', head.sameClass && head.text === '' && head.svg === 1 && head.w >= 24 && head.h >= 24 && head.title === 'Find unused variables' && head.label === 'Find unused variables', JSON.stringify(head));
  await shot('s4-head.png');
  // 포커스 순서 — 검색 → [내보내기](B.119) → [안 쓰는 변수 찾기](검색어가 없어 [✕]는 숨음 · DK-D12 뒤 [⋯] 없음)
  await p.focus('#varSearch');
  await p.keyboard.press('Tab');
  const f0 = await p.evaluate(() => document.activeElement?.id);
  await p.keyboard.press('Tab');
  const fi = await p.evaluate(() => document.activeElement?.id);
  await p.keyboard.press('Tab');
  const f1 = await p.evaluate(() => document.activeElement?.id);
  check('S-4 · B.119 · B.128 포커스 순서 — 검색 → [내보내기] → [가져오기] → [안 쓰는 변수 찾기]', f0 === 'btnHeadExport' && fi === 'btnHeadImport' && f1 === 'btnVarUnused', JSON.stringify([f0, fi, f1]));
  // 누름 → 팝업 · 닫으면 포커스는 그 단추로
  await p.click('#btnVarUnused');
  await p.waitForTimeout(40);
  const scan = (await sent(p, 'SCAN_UNUSED_VARS')).at(-1);
  check('S-4 단추 누름 → SCAN_UNUSED_VARS · "안 쓰는 변수 찾기" 팝업', typeof scan?.reqId === 'number' && (await p.$$('.modal')).length === 1 && (await p.textContent('.modal h3')) === 'Find unused variables');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(60);
  check('S-4 팝업 닫힘 → 포커스는 [안 쓰는 변수 찾기] 단추', (await p.$$('.modal')).length === 0 && (await p.evaluate(() => document.activeElement?.id)) === 'btnVarUnused', await p.evaluate(() => document.activeElement?.id));
  // 쓰기 잠금 — 클릭 연결이 응답을 기다리는 동안(처음 고른 컬렉션은 Semantic — Global로 옮겨 색 · 숫자 줄을 보인다)
  await p.click('#varSide [data-key="side:col:g"]');
  await recv(p, { ...sel(1, 2), scanned: 40, firstName: 'Card', ids: ['1:2'] });
  await p.waitForTimeout(450);
  await p.click('.vf-n[data-id="g0"]');
  const a1 = (await sent(p, 'APPLY_VARIABLE')).at(-1);
  const why = 'Wait for “Connect variable” to finish';
  const lk = await p.$eval('#btnVarUnused', (e) => ({ dis: e.getAttribute('aria-disabled'), title: e.title, label: e.getAttribute('aria-label'), tab: e.tabIndex, disabled: e.disabled }));
  check('S-4 쓰기 잠금 — aria-disabled · 툴팁 "안 쓰는 변수 찾기 · {이유}" · 접근성 이름 그대로 · 포커스는 받음', a1?.id === 'g0' && lk.dis === 'true' && lk.title === `Find unused variables · ${why}` && lk.label === 'Find unused variables' && lk.tab === 0 && !lk.disabled, JSON.stringify(lk));
  const scans = (await sent(p, 'SCAN_UNUSED_VARS')).length;
  check('S-4 잠긴 단추 누름 → 이유 Toast(warning) · 팝업 · 요청 없음', (await lockMsg(p, '#btnVarUnused')) === why && (await toastTone(p)) === 'warning' && (await p.$$('.modal')).length === 0 && (await sent(p, 'SCAN_UNUSED_VARS')).length === scans, await toastText(p));
  await p.focus('#btnVarUnused');
  await p.keyboard.press('Enter');
  check('S-4 잠긴 단추 Enter → 팝업 · 요청 없음', (await p.$$('.modal')).length === 0 && (await sent(p, 'SCAN_UNUSED_VARS')).length === scans);
  // 지정 결과 문장 — 색 변수 · 값이 바뀜
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: a1.reqId, applied: 3, skipped: 0, skipReasons: {}, name: 'color/gray/0', changed: 2 });
  check('S-4 Toast — 색 변수 · changed > 0 → "… 연결 · 색이 바뀌었어요 · ⌘Z로 되돌리기"(success — 바뀐 것만으로 warning 아님)', (await toastText(p)) === 'Connected “color/gray/0” to 3 layers · color changed · ⌘Z to undo' && (await toastTone(p)) === 'success', `${await toastText(p)} / ${await toastTone(p)}`);
  await shot('s4-toast-color.png');
  const ul = await p.$eval('#btnVarUnused', (e) => ({ dis: e.getAttribute('aria-disabled'), title: e.title }));
  check('S-4 응답 뒤 잠금 풀림 — 툴팁 "안 쓰는 변수 찾기"', ul.dis !== 'true' && ul.title === 'Find unused variables', JSON.stringify(ul));
  // 숫자 변수 · 값이 바뀜 + 건너뜀(가장 긴 문장 — 560 폭에서 두 줄 그대로, SC-D63)
  await p.click('.vf-n[data-id="sp8"]');
  const a2 = (await sent(p, 'APPLY_VARIABLE')).at(-1);
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: a2.reqId, applied: 2, skipped: 1, skipReasons: { 'not-autolayout': 1 }, name: 'spacing/8', changed: 1 });
  check('S-4 Toast — 숫자 변수 · 바뀜 + 건너뜀 → "… 연결 · 값이 바뀌었어요 · 1개는 맞지 않아 건너뜀 · ⌘Z로 되돌리기"(warning · 사유 툴팁)', a2?.id === 'sp8' && (await toastText(p)) === 'Connected “spacing/8” to 2 layers · value changed · 1 skipped · ⌘Z to undo' && (await toastTone(p)) === 'warning' && (await toastTip(p)).includes('Not auto layout 1'), `${await toastText(p)} / ${await toastTone(p)}`);
  await shot('s4-toast-value.png');
  // changed 0 · changed 없음 → 지금 문장 그대로
  await p.click('.vf-n[data-id="g0"]');
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: (await sent(p, 'APPLY_VARIABLE')).at(-1).reqId, applied: 3, skipped: 0, skipReasons: {}, name: 'color/gray/0', changed: 0 });
  const t0 = await toastText(p);
  await p.click('.vf-n[data-id="g0"]');
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: (await sent(p, 'APPLY_VARIABLE')).at(-1).reqId, applied: 3, skipped: 0, skipReasons: {}, name: 'color/gray/0' });
  check('S-4 Toast — changed 0 · changed 없음 → 지금 문장 그대로', t0 === 'Connected “color/gray/0” to 3 layers · ⌘Z to undo' && (await toastText(p)) === t0 && (await toastTone(p)) === 'success', `${t0} / ${await toastText(p)}`);
  // 0개 연결 문장은 바뀌지 않음
  await p.click('.vf-n[data-id="g0"]');
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: (await sent(p, 'APPLY_VARIABLE')).at(-1).reqId, applied: 0, skipped: 1, skipReasons: { 'no-prop': 1 }, name: 'color/gray/0', changed: 0 });
  check('S-4 0개 연결 문장 그대로', (await toastText(p)) === 'No spots to connect in the selection: color/gray/0', await toastText(p));
  // "다른 곳에 연결"(target) 길도 같은 문장
  await rightClick(p, '.vf-n[data-id="sp8"]');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  const a3 = (await sent(p, 'APPLY_VARIABLE')).at(-1);
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: a3.reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'spacing/8', changed: 1 });
  check('S-4 "다른 곳에 연결"(target) 길도 같은 문장', a3?.target === 'padding' && (await toastText(p)) === 'Connected “spacing/8” to 1 layer · value changed · ⌘Z to undo', `${JSON.stringify(a3)} ${await toastText(p)}`);
  await p.close();
}
/* ---------- 27 안 쓰는 변수 찾기(docs/unused-vars.md) ---------- */
{
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  const item = await p.$('#btnVarUnused');
  check('27 머리 줄에 [안 쓰는 변수 찾기] 단추(S-4 — ⋯ 메뉴 항목 아님)', !!item && (await visible(p, '#btnVarUnused')));
  await item.click();
  await p.waitForTimeout(40);
  const scan = (await sent(p, 'SCAN_UNUSED_VARS')).at(-1);
  check('27 누르면 SCAN_UNUSED_VARS(reqId) · 팝업 · 처음 포커스 [취소]', typeof scan?.reqId === 'number' && (await p.$$('.modal')).length === 1 && (await p.evaluate(() => document.activeElement?.textContent)) === 'Cancel');
  await recv(p, { type: 'PROGRESS', op: 'unused', done: 0, total: 0 });
  check('27 불러오는 중 띠(role=status)', (await p.textContent('.modal .unused-prog')).includes('Loading pages') && (await p.getAttribute('.modal .unused-prog', 'role')) === 'status');
  await recv(p, { type: 'PROGRESS', op: 'unused', done: 3, total: 12 });
  check('27 읽는 중 "3 / 12 페이지"', (await p.textContent('.modal .unused-prog')).includes('page 3 / 12'));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  const cx = (await sent(p, 'CANCEL')).at(-1);
  check('27 읽는 중 Esc → CANCEL{op:"unused"} · 팝업 닫힘', cx?.op === 'unused' && (await p.$$('.modal')).length === 0);
  await p.click('#btnVarUnused');
  await p.waitForTimeout(40);
  const scan2 = (await sent(p, 'SCAN_UNUSED_VARS')).at(-1);
  await recv(p, { type: 'UNUSED_VARS', reqId: scan.reqId, items: [{ id: 'g0', kind: 'none' }], pages: 1, layers: 1 });
  check('27 지난 요청의 결과는 버림', (await p.$$('.modal .unused-tree')).length === 0);
  await recv(p, { type: 'UNUSED_VARS', reqId: scan2.reqId, items: [{ id: 'g0', kind: 'chain' }, { id: 'sp8', kind: 'none' }, { id: 'nope', kind: 'none' }], pages: 12, layers: 8240 });
  await p.waitForTimeout(40);
  check('27 결과 — 제목은 그린 줄 수(표에 없는 id 뺌) · 요약 · 주의 띠(주황)', (await p.textContent('.modal h3')) === '2 unused variables' && (await p.textContent('.modal .unused-sum')).includes('8,240') && (await p.textContent('.modal .banner.caution')) === 'Can\'t check use in other files', await p.textContent('.modal h3'));
  check('27 트리 — 머리 띠 · 처음 모두 끔', (await p.$$eval('.modal .unused-tree .tr-head', (e) => e.length)) === 1 && (await p.$$eval('.modal .unused-tree .tr-row .bv-switch', (e) => e.every((x) => x.getAttribute('aria-checked') === 'false'))));
  check('27 안 쓰는 변수 트리는 지금 모양 그대로(TR-D12) — .vlike 없음 · 머리 띠(.tr-group · --surface-2) · ▼/▶', await p.$$eval('.modal .unused-tree', (e) => e.length === 1 && !e[0].classList.contains('vlike') && [...e[0].querySelectorAll('.tr-head')].every((h) => h.classList.contains('tr-group') && getComputedStyle(h).backgroundColor === 'rgb(56, 56, 56)' && /[▼▶]/.test(h.querySelector('.tr-car').textContent))));
  check('27 chain 태그', (await p.$$eval('.modal .unused-tree .tr-tag', (e) => e.map((x) => x.textContent))).includes('Points only to unused'));
  check('27 k = 0 → [선택한 0개 지우기] aria-disabled', (await p.getAttribute('.modal [data-unused="delete"]', 'aria-disabled')) === 'true');
  await p.click('.modal .unused-tree .tr-row .bv-switch');
  await p.waitForTimeout(30);
  check('27 하나 켜면 [선택한 1개 지우기] 풀림', (await p.textContent('.modal [data-unused="delete"]')) === 'Delete 1 selected' && (await p.getAttribute('.modal [data-unused="delete"]', 'aria-disabled')) !== 'true');
  {
    // B.32 ⑪ 안 쓰는 변수 팝업 트리 — 마우스로 줄을 누른 뒤 Space 그대로 · ↓↑ 뒤 Space 바뀜(되돌림)
    const s0 = await swStates(p, '.modal .unused-tree');
    await p.click('.modal .unused-tree .tr-row >> nth=1', { position: { x: 4, y: 8 } });
    await p.keyboard.press('Space');
    const s1 = await swStates(p, '.modal .unused-tree');
    await p.keyboard.press('ArrowUp');
    await p.keyboard.press('ArrowDown');
    await p.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true, cancelable: true })));
    const s2 = await swStates(p, '.modal .unused-tree');
    await p.keyboard.press('Space');
    const s3 = await swStates(p, '.modal .unused-tree');
    await p.click('.modal .unused-tree .tr-row >> nth=1 >> .bv-switch'); // 되돌림
    check('B.32 ⑪ 안 쓰는 변수 팝업 트리 — 마우스 클릭 뒤 Space 그대로 · 되풀이 그대로 · ↑↓ 뒤 Space 바뀜', s1 === s0 && s2 === s0 && s3 !== s0 && (await swStates(p, '.modal .unused-tree')) === s0, JSON.stringify([s0, s1, s2, s3]));
  }
  const badU = await nestedCards(p);
  check('27 카드 안 카드 0 — 안 쓰는 변수 팝업', badU.length === 0, badU.join(' · '));
  await p.click('.modal [data-unused="delete"]');
  await p.waitForTimeout(30);
  const del = (await sent(p, 'DELETE_VARIABLES')).at(-1);
  check('27 지우기 → DELETE_VARIABLES(켠 id) · 확인하는 중 잠금', del?.ids?.length === 1 && (await p.textContent('.modal .unused-prog')).includes('Checking before delete') && (await p.$$eval('.modal .unused-tree .bv-switch', (e) => e.every((x) => x.getAttribute('aria-disabled') === 'true'))));
  await recv(p, { type: 'VARIABLES_DELETED', reqId: del.reqId, deleted: 1, skipped: 1, failed: 0 });
  await p.waitForTimeout(40);
  check('27 지운 뒤 팝업 닫힘 · 상태 줄 문구', (await p.$$('.modal')).length === 0 && (await toastText(p)) === '1 variable deleted · ⌘Z to undo · 1 skipped', await toastText(p));
  await p.close();
}

{
  // 28e 브랜드 팔레트 무료(ia-v4 §4.3a · A.18 4 → S-6b 도구 탭) — 무료에서 열림 · Global만(globalOnly · replacePalette) · CREATE_SEMANTICS 없음
  const p = await open(560, 'tools');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#toolList [data-tool="palette"]');
  await p.waitForTimeout(40);
  const pv = (await sent(p, 'CREATE_TOKENS')).at(-1);
  await recv(p, { type: 'CREATE_RESULT', created: 66, updated: 0, summary: '', preview: true, reqId: pv.reqId, tokenStates: {} });
  await p.waitForTimeout(30);
  check('28e 무료 — [변수 66개 만들기] 유료 잠금 없음 · 주 버튼', (await p.getAttribute('#btnPaletteMake', 'data-lock')) === null && (await p.$eval('#btnPaletteMake', (b) => b.classList.contains('primary'))));
  await p.click('#btnPaletteMake');
  const cr = (await sent(p, 'CREATE_TOKENS')).at(-1);
  check('28e 만들기 → CREATE_TOKENS{globalOnly · replacePalette}', cr?.globalOnly === true && cr.replacePalette === true && !cr.preview, JSON.stringify(cr && { g: cr.globalOnly, r: cr.replacePalette }));
  await recv(p, { type: 'CREATE_RESULT', created: 66, updated: 0, changedCount: 0, summary: '66 Global', roles: 0, reqId: cr.reqId });
  await p.waitForTimeout(40);
  check('28e 그 뒤 CREATE_SEMANTICS 없음', (await sent(p, 'CREATE_SEMANTICS')).length === 0);
  await p.close();
}

{
  // S-6c2(ia-v4 §4.11a "S-6c2" · B.62) — 빌드에 CREATE_SEMANTICS 없음 · 시작 때 GET_VARIABLES 없음 · 만들기 화면 [읽기]는 조용한 읽기(T-D21)
  const { readFileSync } = await import('node:fs');
  const built = ['dist/ui.html', 'dist/code.js'].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
  check('S-6c2 빌드(dist/ui.html · dist/code.js)에 CREATE_SEMANTICS · SEMANTICS_RESULT 글자 0', built.every((t) => !t.includes('CREATE_SEMANTICS') && !t.includes('SEMANTICS_RESULT')));
  const p = await open(560, 'select');
  check('S-6c2 시작 때 GET_VARIABLES를 보내지 않음(T-P33 — 받던 곳이 값을 직접 고르기 색 카드뿐)', (await sent(p, 'GET_VARIABLES')).length === 0);
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(10, 0), ids: ['s6c2'] });
  await goSub(p, 'make');
  await p.waitForTimeout(40);
  const nEx = (await sent(p, 'EXTRACT')).length;
  await p.click('#makeEmpty button'); // 큰 선택 [읽기]
  await p.waitForTimeout(20);
  check('S-6c2 만들기 화면 큰 선택 [읽기] → EXTRACT 보냄', (await sent(p, 'EXTRACT')).length === nEx + 1);
  await p.click('#btnMinimize');
  await p.waitForTimeout(20);
  check('S-6c2 [읽기] 응답 전 최소화 → 진행 테두리 없음(조용한 읽기 그대로 — T-D21)', !(await p.$eval('#btnExpand', (e) => e.classList.contains('busy'))));
  await p.close();
}
{
  // S-6c2 T-D23 — OPS CREATE_TOKENS 기본 = 브랜드 팔레트(덮어쓰기 opDefNext 없음): 작업 이름 · [보기] 도착
  const p = await open(560, 'tools');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#toolList [data-tool="palette"]');
  await p.waitForTimeout(40);
  const pv = (await sent(p, 'CREATE_TOKENS')).at(-1);
  await recv(p, { type: 'CREATE_RESULT', created: 66, updated: 0, summary: '', preview: true, reqId: pv.reqId, tokenStates: {} });
  await p.waitForTimeout(30);
  await p.click('#btnPaletteMake');
  const cr = (await sent(p, 'CREATE_TOKENS')).at(-1);
  await p.click('#btnMinimize');
  await p.waitForTimeout(20);
  check('S-6c2 팔레트 [만들기] 중 최소화 → 진행 테두리(OPS 작업)', !cr.preview && (await p.$eval('#btnExpand', (e) => e.classList.contains('busy'))));
  await recv(p, { type: 'ERROR', message: '테스트 실패', op: 'CREATE_TOKENS', reqId: cr.reqId });
  await p.waitForTimeout(30);
  await p.click('#btnExpand');
  await p.waitForTimeout(60);
  check('S-6c2 펼치면 "브랜드 팔레트 실패 · [보기]"', (await toastText(p)).includes('Brand palette failed') && (await toastAct(p)) === 'View', await toastText(p));
  await p.evaluate(() => document.querySelector('#toolHead button')?.click()); // ← 도구 목록으로 옮긴 뒤 [보기]
  await p.waitForTimeout(40);
  check('S-6c2 (준비) 도구 목록으로 돌아옴 · 알림 그대로', (await visible(p, '#toolList')) && (await toastAct(p)) === 'View');
  await p.click('#toastHost .ds-toast__action');
  await p.waitForTimeout(60);
  check('S-6c2 [보기] → 도구 탭 › 브랜드 팔레트 화면', (await p.$eval('.tab-btn.active', (e) => e.id)) === 'tabbtn-tools' && (await visible(p, '#toolPalette')));
  await p.close();
}
{
  // B.62 브랜드 팔레트 회귀(S-6c2 무영향) — 사용자 조작 순서: 렌더 · 세기 요청 payload · 만들기 payload · 결과 처리 · 입력 이벤트 · 지운 화면 의존 없음
  // (Figma 없음 — 플러그인 응답은 이 스크립트가 흉내 낸다. 기대 토큰은 같은 순수 함수(dist/pure.mjs)로 계산)
  const { generatePalette, paletteToDraftTokens } = await import(new URL('../dist/pure.mjs', import.meta.url));
  const expectTokens = (opt) => paletteToDraftTokens(generatePalette({ includeNeutral: true, includeStatus: true, ...opt }));
  const p = await open(560, 'tools');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  check('B.62 팔레트 — 지운 화면 없음(#varMake · #colorCard · #semMap) 상태에서 시작', await p.evaluate(() => ['varMake', 'colorCard', 'semMap', 'btnColorVars'].every((id) => !document.getElementById(id))));
  // ① 렌더
  await p.click('#toolList [data-tool="palette"]');
  await p.waitForTimeout(40);
  const rows = await p.$$eval('#paletteList .pn', (e) => e.map((x) => x.textContent));
  check('B.62 렌더 — 화면 · 제목 · 기준 색 #3366ff · 6계열(blue · gray · green · yellow · red · blue-2) · "6계열 · 66색"',
    (await visible(p, '#toolPalette')) && (await p.inputValue('#brandHex')) === '#3366ff' && JSON.stringify(rows) === JSON.stringify(['blue', 'gray', 'green', 'yellow', 'red', 'blue-2']) && (await p.textContent('#paletteCount')) === '6 families · 66 colors', JSON.stringify(rows));
  // ② 세기 요청(조용한 미리보기) payload
  const pv = (await sent(p, 'CREATE_TOKENS')).at(-1);
  const exp0 = expectTokens({ brand: { primary: '#3366ff' } });
  check('B.62 세기 요청 — CREATE_TOKENS{preview · globalOnly · base 16 · reqId} · 토큰 66개가 기대값과 같음',
    pv?.preview === true && pv.globalOnly === true && pv.base === 16 && typeof pv.reqId === 'number' && !pv.replacePalette && JSON.stringify(pv.tokens) === JSON.stringify(exp0), JSON.stringify(pv && { n: pv.tokens.length, p: pv.preview, g: pv.globalOnly }));
  check('B.62 세기는 진행 테두리 대상 아님(조용함)', !(await p.$eval('#btnExpand', (e) => e.classList.contains('busy'))));
  await recv(p, { type: 'CREATE_RESULT', created: 66, updated: 0, summary: '', preview: true, reqId: pv.reqId, tokenStates: {} });
  await p.waitForTimeout(30);
  check('B.62 세기 결과 — [변수 66개 만들기] 열림 · 주 버튼', (await p.textContent('#btnPaletteMake')) === 'Create 66 variables' && !(await locked(p, '#btnPaletteMake')) && (await p.$eval('#btnPaletteMake', (b) => b.classList.contains('primary'))));
  // ③ 만들기 payload
  const nBefore = (await sent(p, 'CREATE_TOKENS')).length;
  await p.click('#btnPaletteMake');
  const mk = (await sent(p, 'CREATE_TOKENS')).at(-1);
  check('B.62 만들기 — CREATE_TOKENS 1번 · {globalOnly · replacePalette · 미리보기 아님 · base 16} · 토큰이 세기와 같음',
    (await sent(p, 'CREATE_TOKENS')).length === nBefore + 1 && !mk.preview && mk.globalOnly === true && mk.replacePalette === true && mk.base === 16 && JSON.stringify(mk.tokens) === JSON.stringify(exp0), JSON.stringify({ g: mk.globalOnly, r: mk.replacePalette, p: mk.preview }));
  check('B.62 만들기 중 — 쓰기 잠금(다시 누를 수 없음)', await locked(p, '#btnPaletteMake'));
  // ④ 결과 처리
  await recv(p, { type: 'CREATE_RESULT', created: 66, updated: 0, changedCount: 0, summary: '66 Global', roles: 0, reqId: mk.reqId });
  await p.waitForTimeout(60);
  check('B.62 결과 — success Toast "브랜드 팔레트를 만들었어요 · 새로 66개 · 값 바뀜 0개" · 팔레트 화면에 남음',
    (await toastText(p)) === 'Palette created · 66 new · 0 updated' && (await p.$eval('#toastHost .ds-toast', (e) => e.classList.contains('ds-toast--success'))) && (await visible(p, '#toolPalette')), await toastText(p));
  // ⑤ 입력 이벤트 · 데이터 흐름 — 기준 색 바꿈 → 350ms 뒤 새 세기(새 토큰), 중립 끔 → 5계열 · gray 없음, 보조색 켬 → 입력 · 하모니 열림
  await p.fill('#brandHex', '#e11d48');
  await p.dispatchEvent('#brandHex', 'input');
  await p.waitForTimeout(450);
  const pv2 = (await sent(p, 'CREATE_TOKENS')).at(-1);
  check('B.62 기준 색 바꿈 → 새 세기 요청 · 토큰이 새 기준 색의 기대값', pv2.preview === true && pv2.reqId !== pv.reqId && JSON.stringify(pv2.tokens) === JSON.stringify(expectTokens({ brand: { primary: '#e11d48' } })), JSON.stringify(pv2.tokens.slice(0, 1)));
  await p.uncheck('#incNeutral');
  await p.waitForTimeout(450);
  const pv3 = (await sent(p, 'CREATE_TOKENS')).at(-1);
  const rows3 = await p.$$eval('#paletteList .pn', (e) => e.map((x) => x.textContent));
  check('B.62 중립 끔 → 5계열 · gray 없음 · 세기 토큰에 color/gray 없음', rows3.length === 5 && !rows3.includes('gray') && pv3.tokens.every((tk) => !tk.name.startsWith('color/gray/')) && JSON.stringify(pv3.tokens) === JSON.stringify(expectTokens({ brand: { primary: '#e11d48' }, includeNeutral: false })), JSON.stringify(rows3));
  await p.check('#useBrand2');
  await p.waitForTimeout(40);
  check('B.62 보조색 켬 → 보조색 입력 · 하모니 고르개 열림', await p.evaluate(() => ['brand2', 'brand2Hex', 'harmony'].every((id) => !document.getElementById(id).disabled)));
  // ⑥ 흐름 동안 지운 경로를 쓰지 않음
  check('B.62 팔레트 흐름 동안 EXTRACT · CREATE_SEMANTICS · GET_VARIABLES를 보내지 않음', (await sent(p, 'EXTRACT')).length === 0 && (await sent(p, 'CREATE_SEMANTICS')).length === 0 && (await sent(p, 'GET_VARIABLES')).length === 0);
  await p.close();
}
{
  // 28f 소수 크기 흐린 줄(ia-v4 §4.3 "소수 크기 줄" · A.18 3) — 만들기 화면 Text Style 탭
  const S24 = { name: 'heading/medium', fontSize: 24, lineHeight: 36, letterSpacing: 0, family: 'Inter', style: 'Bold', count: 3, nodeIds: ['t1'] };
  const D2667 = { fontSize: 26.67, lineHeight: 36, lineHeightPercent: 0, letterSpacing: 0, letterSpacingPercent: 0, family: 'Inter', style: 'SemiBold', count: 4, uiCount: 0, sample: 'Title', styleIds: [], nodeIds: ['t2'] };
  const openMake = async (styles) => {
    const p = await open(560, 'select');
    await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
    await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(1, 0), ids: ['w1'], firstName: 'Card' });
    await goSub(p, 'make');
    await p.waitForTimeout(50);
    const ex = (await sent(p, 'EXTRACT')).at(-1);
    const sc = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
    await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 4 }] });
    await p.waitForTimeout(40);
    const pv = (await sent(p, 'CREATE_TOKENS')).at(-1);
    await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: { 'spacing/16': { state: 'new' } }, roleRows: [] });
    await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc.reqId, warnings: [], existing: [], styles, decimalRows: [D2667] });
    await p.waitForTimeout(50);
    return p;
  };
  {
    const p = await openMake([S24]);
    check('28f 탭 수 — Text Style 1(흐린 줄은 세지 않음)', (await tabsOf(p)).includes('Text Style1'), JSON.stringify(await tabsOf(p)));
    await p.click('#makeTab-ts');
    await p.waitForTimeout(30);
    const rows = await p.$$eval('#makeTree .tr-row', (e) => e.map((r) => ({ k: r.dataset.tkey, dec: r.classList.contains('ts-decimal'), sw: !!r.querySelector('.bv-switch'), txt: r.textContent, aria: r.getAttribute('aria-label'), col: getComputedStyle(r.querySelector('.ts-aa')).color })));
    check('28f Text Style 탭 줄 2개 — 26.67 흐린 줄이 크기 순서 제자리(먼저) · 스위치 없음 · 오른쪽 글',
      rows.length === 2 && rows[0].dec && !rows[0].sw && rows[0].txt.includes('Font size is a fraction — won\'t create') && rows[0].txt.includes('26.67') && rows[0].txt.includes('4 spots') && !rows[0].txt.includes('Layer') && !rows[1].dec && rows[1].sw, JSON.stringify(rows));
    check('28f 흐린 줄 — Aa · 글 --muted · 접근성 이름 = 값 요약 + 사유', rows[0].col === 'rgb(137, 137, 137)' && rows[0].aria === 'Inter · 26.67 / 36px / 0 · SemiBold · Font size is a fraction — won\'t create', JSON.stringify(rows[0]));
    check('28f 처음엔 스타일 꺼짐 — 만들 수에 스타일 없음(B.32)', !(await p.textContent('#makeCount')).includes('text style'), await p.textContent('#makeCount'));
    await p.click('#makeAllOn');
    await p.waitForTimeout(20);
    check('28f 모두 켜기 → 실행 수는 스타일 1개(흐린 줄은 켜지 않음)', (await p.textContent('#makeCount')).includes('1 text style') && (await p.$$eval('#makeTree .tr-row.ts-decimal .bv-switch', (e) => e.length)) === 0, await p.textContent('#makeCount'));
    // 키보드 — 화살표가 흐린 줄에도 멈추고 Enter · Space는 아무 일 없음
    await p.focus('#makeTree .tr-row[data-tkey^="t:"]');
    await p.keyboard.press('ArrowUp');
    await p.waitForTimeout(20);
    const onDec = await p.evaluate(() => document.activeElement?.closest?.('.tr-row')?.classList.contains('ts-decimal') ?? document.activeElement?.classList.contains('ts-decimal'));
    await p.keyboard.press('Enter');
    await p.keyboard.press(' ');
    await p.waitForTimeout(20);
    check('28f 화살표가 흐린 줄에 멈춤 · Enter · Space 아무 일 없음(고치기 칸 없음 · 줄 그대로)', onDec && (await p.$$eval('#makeTree input.tr-edit', (e) => e.length)) === 0 && (await p.$$eval('#makeTree .tr-row', (e) => e.length)) === 2);
    const bad = await nestedCards(p);
    check('28f 카드 안 카드 0 — Text Style 탭', bad.length === 0, bad.join(' · '));
    await p.close();
  }
  {
    // 소수 크기만 — 탭 수 0 · 빈 상태 없음 · 모두 켜기 · 끄기 없음
    const p = await openMake([]);
    check('28g 만들기 화면 소수 크기만 — Text Style 탭 수 0', (await tabsOf(p)).includes('Text Style0'), JSON.stringify(await tabsOf(p)));
    await p.click('#makeTab-ts');
    await p.waitForTimeout(30);
    check('28g Text Style 탭(소수 크기만) — 흐린 줄 하나 · 빈 상태 없음 · 모두 켜기 · 끄기 없음', (await p.$$eval('#makeTree .tr-row.ts-decimal', (e) => e.length)) === 1 && !(await visible(p, '#makeEmpty')) && !(await visible(p, '#makeAllOn')) && !(await visible(p, '#makeAllOff')));
    await p.close();
  }
}
{
  // 28a · 28b · 28c 인스턴스의 메인 컴포넌트(ia-v4 §4.1 · §4.2 · ia-v3 §2.11 11번 · A.18 1)
  const cm = (field, v, name, mainId, nodeId = 'n1') => ({ nodeId, field, currentValue: '8', variableId: v, variableName: name, tier: 2, ...(mainId ? { mainId } : {}) });
  const MAINS = [{ id: 'S', name: 'Traveler Card', page: 'Components' }, { id: 'M', name: 'Badge', page: 'Components' }];
  const CANDS = [cm('itemSpacing', 'vA', 'spacing/a', 'S', 'm1'), cm('paddingLeft', 'vB', 'spacing/b', 'M', 'm2'), cm('paddingTop', 'vC', 'spacing/c', undefined, 'n1')];
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await openSel(p);
  await found(p, { candidates: CANDS, mains: MAINS, reasons: {}, counts: {} });
  await p.waitForTimeout(40);
  const line = await p.evaluate(() => { const e = [...document.querySelectorAll('#selCards .s.mains')][0]; if (!e) return null; const cs = getComputedStyle(e); const sp = e.querySelector('span'); return { text: e.textContent, tip: sp?.title, bw: cs.borderTopWidth, r: cs.borderTopLeftRadius, bg: cs.backgroundColor, below: e.getBoundingClientRect().top >= e.previousElementSibling.getBoundingClientRect().bottom - 1 }; });
  check('28a 카드 1 — 둘째 줄 아래 "선택 밖 메인 컴포넌트 2개도 함께 연결해요" · 툴팁에 메인 이름 둘', line?.text === 'Also connects 2 main components outside the selection' && line.tip === 'Traveler Card — Components\nBadge — Components' && line.below, JSON.stringify(line));
  check('28a 카드 안 줄 — 테두리 · 둥근 모서리 · 따로 바탕 없음(§2.8)', line?.bw === '0px' && line.r === '0px' && line.bg === 'rgba(0, 0, 0, 0)', JSON.stringify(line));
  check('28a 찾기 툴팁 — 메인 컴포넌트 포함', (await p.$eval('#selCards .sel-card .t', (e) => e.title)) === 'Skips layers inside instances and hidden layers. Includes the instances\' main components.');
  // 28b 연결 화면
  await p.click('[data-k="todo-link"]');
  await p.waitForTimeout(40);
  const bm = () => p.evaluate(() => { const e = document.getElementById('bindMains'); return e.hidden ? null : e.textContent; });
  const pos = await p.evaluate(() => { const m = document.getElementById('bindMains').getBoundingClientRect(); const st = document.getElementById('applyStatus').getBoundingClientRect(); const tree = document.getElementById('bindTree').getBoundingClientRect(); return m.top >= tree.bottom - 1 && m.bottom <= st.top + 1; });
  check('28b 연결 화면 — 아래 고정 줄 위(#applyStatus 위 · 목록 아래) 같은 글', (await bm()) === 'Also connects 2 main components outside the selection' && pos, String(await bm()));
  const toggle = async (name) => { await p.evaluate((n) => { const r = [...document.querySelectorAll('#bindTree .tr-row')].find((x) => x.textContent.includes(n)); r.querySelector('.bv-switch').click(); }, name); await p.waitForTimeout(20); };
  await toggle('spacing/b');
  check('28b 메인 자리만 가진 줄을 끄면 c = 2 → 1', (await bm()) === 'Also connects 1 main component outside the selection', String(await bm()));
  await p.click('#bindAllOff');
  await p.waitForTimeout(20);
  check('28b 모두 끄면 줄 숨김', (await bm()) === null);
  await p.click('#bindAllOn');
  await p.waitForTimeout(20);
  await p.click('#btnApplyConfirm');
  const as = (await sent(p, 'APPLY_SELECTED')).at(-1);
  check('28b 보낸 APPLY_SELECTED.items에 mainId', as?.items?.find((i) => i.variableId === 'vA')?.mainId === 'S' && as.items.find((i) => i.variableId === 'vC')?.mainId === undefined, JSON.stringify(as?.items));
  // 28c 연결 뒤 메인 줄(결정 B)
  await recv(p, { type: 'APPLY_RESULT', reqId: as.reqId, bound: 3, skipped: 0, reasons: {}, skips: [], mainsBound: ['S', 'M'] });
  await p.waitForTimeout(40);
  check('28c 상태 줄에 "메인 컴포넌트" 없음(v4.linked 글 그대로)', (await toastText(p)) === 'Connected 3 spots · ⌘Z to undo', await toastText(p));
  const doneFind = async (extra = {}) => { const id = await lastReq(p, 'APPLY'); await recv(p, { ...preview(id), candidates: [], reasons: {}, counts: {}, ...extra }); await recv(p, tsPrev(id)); await p.waitForTimeout(40); };
  const boundLine = () => p.evaluate(() => [...document.querySelectorAll('#selCards .s.mains')].map((e) => e.textContent).join('|'));
  await p.waitForTimeout(450);
  await doneFind();
  check('28c 다음 찾기 ✓ → 카드 1 ✓ 글 아래 회색 "메인 컴포넌트 2개도 함께 연결했어요"', (await boundLine()) === 'Also connected 2 main components' && (await p.textContent('#selCards')).includes('✓ All found values are connected'), await boundLine());
  // allLinked(s > 0) — ✓ 제목 바로 아래 · "손볼 곳" 줄 위
  await doneFind({ counts: { fraction: { gap: 2 } }, reasons: { fraction: 2 }, skips: [{ nodeId: 'x', name: 'X', type: 'FRAME', reason: 'fraction', field: 'paddingLeft' }] });
  const order = await p.evaluate(() => [...document.querySelectorAll('#selCards .sel-card')[0].querySelectorAll('.t, .s')].map((e) => e.textContent));
  check('28c allLinked 모습 — 줄이 ✓ 제목 바로 아래 · 소수 줄 위(B.140 SD-D3)', JSON.stringify(order) === JSON.stringify(['✓ All connectable spots are connected', 'Also connected 2 main components', '2 decimal values skipped · Select layers']), JSON.stringify(order));
  // B.65 ⑨ 카드 3의 값이 생기면 제목만 "새로 연결할 곳은 없어요" — 메인 줄은 그 바로 아래 · "손볼 곳" 줄 위(✓ 모습과 같은 자리)
  await recv(p, usageResult(await lastReq(p, 'SCAN_USAGE'), {}, { deleted: { count: 2, nodeIds: ['x'] } }));
  await p.waitForTimeout(40);
  const order65 = await p.evaluate(() => [...document.querySelectorAll('#selCards .sel-card')[0].querySelectorAll('.t, .s')].map((e) => e.textContent));
  check('B.65 ⑨ 새 제목 — 메인 줄이 제목 바로 아래 · 소수 줄 위(B.140)', JSON.stringify(order65) === JSON.stringify(['No new spots to connect', 'Also connected 2 main components', '2 decimal values skipped · Select layers']), JSON.stringify(order65));
  // B.102 IK-D2 인스턴스 안쪽 줄 — ✓ 모습(새 제목 포함)이고 k ≥ 1이면 메인 줄 아래 · "손볼 곳" 줄 위, 메인 줄과 같은 모양(.s.mains)
  await doneFind({ counts: { fraction: { gap: 2 }, 'instance-children': { other: 2 }, 'library-main': { other: 1 } }, reasons: { fraction: 2, 'instance-children': 2, 'library-main': 1 }, skips: [{ nodeId: 'x', name: 'X', type: 'FRAME', reason: 'fraction', field: 'paddingLeft' }] });
  const order102 = await p.evaluate(() => [...document.querySelectorAll('#selCards .sel-card')[0].querySelectorAll('.t, .s')].map((e) => e.textContent));
  check('B.102 IK-D2 인스턴스 안쪽 줄 — 메인 줄 아래 · "손볼 곳" 줄 위 · "인스턴스 3개 안쪽은 세지 않았어요"', JSON.stringify(order102) === JSON.stringify(['No new spots to connect', 'Also connected 2 main components', 'Didn\'t count inside 3 instances', '2 decimal values skipped · Select layers']), JSON.stringify(order102));
  check('B.102 IK-D2 줄 모양 — 메인 줄과 같은 회색 줄(.s.mains) · 링크 · 버튼 없음', await p.evaluate(() => { const e = document.querySelector('#selCards [data-k="inst"]')?.closest('.s'); return !!e && e.classList.contains('mains') && !e.querySelector('a, button'); }));
  // n > 0 → 줄 없음 · 기억 지움 → 그 뒤 ✓여도 줄 없음 · 할 일 모습에는 인스턴스 안쪽 줄도 없음(B.102 IK-D2)
  await doneFind({ candidates: CANDS, counts: { 'instance-children': { other: 2 } }, reasons: { 'instance-children': 2 } });
  check('28c 다음 찾기가 ✓가 아니면 줄 없음', !(await boundLine()).includes('Also connected'), await boundLine());
  check('B.102 IK-D2 할 일 모습(k = 2)에는 인스턴스 안쪽 줄 없음', (await p.$('#selCards [data-k="inst"]')) === null);
  await doneFind();
  check('28c 기억을 지운 뒤 ✓가 돼도 줄 없음', !(await boundLine()).includes('Also connected'), await boundLine());
  await p.close();
}
{
  // 28b 텍스트 스타일 줄만(메인 안 글자) → c = 1 · textStyles[].mainIds · 28c 목록 기준이 바뀌면 줄 없음
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await openSel(p);
  await found(p, { candidates: [], mains: [{ id: 'S', name: 'Traveler Card', page: 'Components' }], reasons: {}, counts: {} }, [{ styleId: 'st1', name: 'body/medium', nodeIds: ['t1', 't2'], mainIds: ['S', null] }]);
  await p.waitForTimeout(40);
  await p.click('[data-k="todo-link"], [data-k="todo-link"]');
  await p.waitForTimeout(40);
  check('28b 메인 안 글자만 가진 텍스트 스타일 줄만 켜도 c = 1', (await p.evaluate(() => document.getElementById('bindMains').hidden ? null : document.getElementById('bindMains').textContent)) === 'Also connects 1 main component outside the selection');
  await p.click('#btnApplyConfirm');
  const as = (await sent(p, 'APPLY_SELECTED')).at(-1);
  check('28b textStyles[].mainIds가 실린다', JSON.stringify(as?.textStyles?.[0]?.mainIds) === JSON.stringify(['S', null]), JSON.stringify(as?.textStyles));
  await recv(p, { type: 'APPLY_RESULT', reqId: as.reqId, bound: 0, skipped: 0, reasons: {}, skips: [], textStylesApplied: 2, textStylesSkipped: 0, mainsBound: ['S'] });
  await p.waitForTimeout(40);
  // (S-2 — noTier 모습은 없어졌다, ia-v4 §2.9 S2-P9: "noTier로 그려지면 줄 없음 · 기억 지움" 검사를 뺐다. ✓가 아니면 기억을 지우는 것은 위 28c가 본다)
  // 다시 연결 → 기억 → 목록 기준을 바꾼다 → ✓여도 줄 없음
  await recv(p, { type: 'APPLY_RESULT', reqId: as.reqId, bound: 0, skipped: 0, reasons: {}, skips: [], textStylesApplied: 2, textStylesSkipped: 0, mainsBound: ['S'] });
  await p.waitForTimeout(40);
  await recv(p, { ...sel(2, 0), ids: ['z1', 'z2'] });
  await p.waitForTimeout(450);
  const id = await lastReq(p, 'APPLY');
  await recv(p, { ...preview(id), candidates: [], reasons: {}, counts: {} });
  await recv(p, tsPrev(id));
  await p.waitForTimeout(40);
  check('28c 목록 기준을 바꾸면 줄 없음', !(await p.textContent('#selCards')).includes('Also connected') && (await p.textContent('#selCards')).includes('✓'), await p.textContent('#selCards'));
  await p.close();
}
{
  // 28d 건너뛴 곳(SK-1): 손볼 곳 줄만 · 두 줄 · [선택 ›]
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await openSel(p);
  const sk = [
    { nodeId: 'f1', name: 'Box', type: 'FRAME', reason: 'fraction', field: 'paddingLeft' },
    { nodeId: 'h1', name: 'Hidden', type: 'FRAME', reason: 'hidden' },
    { nodeId: 'l1', name: 'Lib', type: 'INSTANCE', reason: 'library-main' },
    { nodeId: 'd1', name: 'Del', type: 'FRAME', reason: 'deleted-var', field: 'fills' },
  ];
  await found(p, { reasons: { fraction: 2, hidden: 1, 'library-main': 4, 'deleted-var': 1 }, counts: { fraction: { gap: 2 }, 'deleted-var': { color: 1 } }, skips: sk, skipLayers: { hidden: 1, 'library-main': 4, 'deleted-var': 1 } }, [], { noStyle: 1 });
  await p.waitForTimeout(40);
  await p.click('[data-k="todo-link"]');
  await p.waitForTimeout(40);
  await p.click('#bindSkipToggle');
  await p.waitForTimeout(30);
  const rows = await p.$$eval('#bindSkips .skip-row', (rs) => rs.map((r) => {
    const line = r.querySelector('.skip-line').getBoundingClientRect();
    const help = r.querySelector('.skip-help');
    const hb = help?.getBoundingClientRect();
    const sel = r.querySelector('.skip-sel');
    const sb = sel?.getBoundingClientRect();
    const rb = r.getBoundingClientRect();
    const nm = r.querySelector('.skip-name');
    const cs = getComputedStyle(r);
    return {
      name: nm.textContent, nameOneLine: nm.getBoundingClientRect().height < 20, help: help?.textContent ?? null,
      twoLine: !help || hb.top >= line.bottom - 1, sel: r.querySelectorAll('.skip-sel').length,
      selOk: !sb || (sb.bottom <= hb.top + 1 && Math.abs(rb.right - sb.right) < 8),
      noClip: !help || (help.scrollWidth <= help.clientWidth && getComputedStyle(help).textOverflow !== 'ellipsis'),
      card: cs.borderTopWidth !== '0px' || cs.borderTopLeftRadius !== '0px' || cs.backgroundColor !== 'rgba(0, 0, 0, 0)',
    };
  }));
  check('SK-1 28d 목록은 손볼 곳 줄만(소수 값 · 삭제된 변수) — 숨긴 레이어 · 라이브러리 컴포넌트 · 같은 스타일 없음 줄 없음 · 머리 하나', JSON.stringify(rows.map((r) => r.name)) === JSON.stringify(['Fractional value (whole numbers only)', 'Connected to a deleted variable']) && JSON.stringify(await p.$$eval('#bindSkips .skip-head', (e) => e.map((x) => x.textContent))) === JSON.stringify(['To fix']), JSON.stringify(rows.map((r) => r.name)));
  check('SK-1 28d 칩 "손볼 곳 3곳 ▾"', (await p.textContent('#bindSkipToggle')) === 'To fix 3 ▾', await p.textContent('#bindSkipToggle'));
  check('28d 줄은 모두 두 줄(설명이 첫 줄 아래) · 설명 글', rows.every((r) => r.help && r.twoLine) && rows[0].help === 'Round to a whole number to connect' && rows[1].help === 'Use “Disconnect” on the Selection tab', JSON.stringify(rows));
  check('28d 손볼 곳 줄마다 [선택 ›] 1개 — 첫 줄 오른쪽', rows.every((r) => r.sel === 1 && r.selOk), JSON.stringify(rows));
  check('28d 560px — 이름 줄바꿈 없음 · 설명 잘림 없음', rows.every((r) => r.nameOneLine && r.noClip), JSON.stringify(rows));
  check('28d 줄에 테두리 · 둥근 모서리 · 따로 바탕 없음(§2.8)', rows.every((r) => !r.card));
  const stops = await p.$$eval('#bindSkips button, #bindSkips [tabindex]:not([tabindex="-1"]), #bindSkips a, #bindSkips input', (e) => e.map((x) => x.className));
  check('28d 목록 안 탭 정지점은 [선택 ›]뿐', stops.length === 2 && stops.every((c) => c.includes('skip-sel')), JSON.stringify(stops));
  const bad = await nestedCards(p);
  check('28d 카드 안 카드 0 — 건너뛴 곳 목록', bad.length === 0, bad.join(' · '));
  await p.close();
}

{
  // 28c 만들기 실행 — 연결 mainsBound ['a'] + 텍스트 스타일 mainsApplied ['a', 'b'] → 다 됨 줄에 메인 없음 · 카드 1 ✓ 아래 2개
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), ids: ['w9'] });
  await goSub(p, 'make');
  await p.waitForTimeout(40);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 1 }] });
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(p, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles: [{ name: 'body/medium', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular', count: 2, nodeIds: ['t1'] }] });
  await p.waitForTimeout(30);
  await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).at(-1).reqId, preview: true, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: { 'spacing/16': { state: 'new' } }, roleRows: [] });
  await p.waitForTimeout(30);
  await p.click('#makeTab-ts'); // 텍스트 스타일은 기본 끔 — 켜고 실행(B.32)
  await p.click('#makeAllOn');
  await p.waitForTimeout(20);
  await p.click('#btnMakeRun');
  await p.waitForTimeout(30);
  await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1).reqId, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0 });
  await p.waitForTimeout(60);
  const ts = (await sent(p, 'CREATE_TEXT_STYLES')).at(-1);
  await recv(p, { type: 'TEXT_STYLES_RESULT', reqId: ts.reqId, created: 1, updated: 0, bound: 1, missing: [], notes: [], applied: 2, applySkipped: 0, mainsApplied: ['a', 'b'] });
  await p.waitForTimeout(60);
  const ap = (await sent(p, 'APPLY')).filter((m) => m.preview === false).at(-1);
  await recv(p, { type: 'APPLY_RESULT', bound: 3, skipped: 0, reasons: {}, preview: false, newRoles: 0, reqId: ap.reqId, mainsBound: ['a'] });
  await wizTs(p, ap.reqId);
  await p.waitForTimeout(120);
  check('28c 만들기 다 됨 줄에 "메인 컴포넌트" 없음', (await visible(p, '#selHome')) && !(await toastText(p)).includes('main component'), await toastText(p));
  await p.waitForTimeout(450);
  const id = await lastReq(p, 'APPLY');
  await recv(p, { ...preview(id), candidates: [], reasons: {}, counts: {} });
  await recv(p, tsPrev(id));
  await p.waitForTimeout(40);
  check('28c 만들기 뒤 카드 1 ✓ 아래 "메인 컴포넌트 2개도 함께 연결했어요"', (await p.evaluate(() => [...document.querySelectorAll('#selCards .s.mains')].map((e) => e.textContent).join('|'))) === 'Also connected 2 main components', await p.textContent('#selCards'));
  await p.close();
}

{
  /* ---------- 29 #110 검토 ② · ⑤(#158) — 사용 수 읽기 오류 · 조합 키와 상태 줄 버튼 ---------- */
  const p = await open(560, 'select');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, sel(1, 0));
  await p.waitForTimeout(450);
  const u1 = (await sent(p, 'SCAN_USAGE')).at(-1);
  await recv(p, { type: 'ERROR', message: 'boom', op: 'SCAN_USAGE', reqId: u1.reqId });
  const n1 = (await sent(p, 'SCAN_USAGE')).length;
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await p.waitForTimeout(600);
  const n2 = (await sent(p, 'SCAN_USAGE')).length;
  check('29 사용 수 읽기 오류 뒤 같은 기준 — 창 다시 들어옴으로 되풀이하지 않음(경고가 되풀이되지 않게)', n2 === n1, `${n1} → ${n2}`);
  await recv(p, { ...sel(1, 0), ids: ['z9'] });
  await p.waitForTimeout(450);
  const n3 = (await sent(p, 'SCAN_USAGE')).length;
  check('29 새 선택이면 사용 수를 다시 읽음(진행 중 표시가 풀림)', n3 > n2, `${n2} → ${n3}`);
  // 변수 탭 — 오류 뒤에도 창 다시 들어옴 다시 읽기가 보류되지 않는다(전에는 진행 중 표시가 남아 멈췄다).
  await goTab(p, 'variables');
  await p.waitForTimeout(100);
  await recv(p, { type: 'ERROR', message: 'boom', op: 'SCAN_USAGE', reqId: (await sent(p, 'SCAN_USAGE')).at(-1).reqId });
  const v1 = (await sent(p, 'GET_VAR_TABLE')).length;
  await p.waitForTimeout(2100);
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await p.waitForTimeout(600);
  const v2 = (await sent(p, 'GET_VAR_TABLE')).length;
  check('29 변수 탭 — 사용 수 읽기 오류 뒤에도 창 다시 들어옴 다시 읽기(변수 표)가 나감', v2 > v1, `${v1} → ${v2}`);
  // 누를 수 있는 메시지([라이선스 →]) — 유료 거절 응답 경로
  const paid = () => recv(p, { type: 'PREMIUM_REQUIRED', feature: 'tokens', message: '' });
  const actionShown = () => toastActShown(p);
  await paid();
  await p.waitForTimeout(30);
  const shown = await actionShown();
  await p.keyboard.down('Meta');
  await p.keyboard.up('Meta');
  await p.keyboard.down('Control');
  await p.keyboard.press('c');
  await p.keyboard.up('Control');
  await p.waitForTimeout(30);
  check('29 ⌘ · Ctrl · Ctrl+C만으로는 상태 줄 [라이선스 →]가 남음', shown && (await actionShown()), String(shown));
  await p.keyboard.down('Control');
  await p.keyboard.down('Alt');
  await p.keyboard.press('q');
  await p.keyboard.up('Alt');
  await p.keyboard.up('Control');
  await p.waitForTimeout(30);
  check('29 AltGr(Ctrl+Alt)로 친 글자는 조작 — 메시지를 지움', !(await actionShown()));
  await paid();
  await p.waitForTimeout(30);
  await p.keyboard.down('Meta');
  await p.keyboard.press('Enter');
  await p.keyboard.up('Meta');
  await p.waitForTimeout(30);
  check('29 ⌘+Enter(실행)는 조작 — 메시지를 지움', !(await actionShown()));
  await p.close();
}

/* ---------- 30 상태 5 만들기 카드(IA v4 §4.1 "만들기 카드 — 상태 5" · B.30) ---------- */
const LIB30 = [
  { id: 'L1', name: 'core/blue/500', collection: 'Core', type: 'COLOR', value: { kind: 'color', hex: '#3366FF' }, aliasTargets: [], scopes: ['ALL_SCOPES'] },
  { id: 'LS8', name: 'core/space/8', collection: 'Core', type: 'FLOAT', value: { kind: 'number', text: '8' }, aliasTargets: [], scopes: ['GAP'] },
];
const usage30 = (reqId, libs = LIB30) => usageResult(reqId, Object.fromEntries(libs.map((l) => [l.id, { places: 2, layers: 1 }])), { libraryVars: libs });
/** 추출 토큰(freeBy = 변수가 안 붙은 자리 — 허용 스코프 묶음별). 남은 값 5개(n = 15) · 같은 값 2개(L = 13) · free 0 하나 · 글자 하나. */
const T30 = [
  { name: 'color/101828', category: 'color', value: '#101828', sources: ['fills'], count: 31, freeBy: { 'ALL_FILLS|TEXT_FILL': 5 } },
  { name: 'color/3366ff', category: 'color', value: '#3366ff', sources: ['fills'], count: 6, freeBy: { 'ALL_FILLS|FRAME_FILL': 4 } }, // 라이브러리 L1과 같은 값(ALL_SCOPES)
  { name: 'spacing/8', category: 'gap', value: 8, sources: ['itemSpacing'], count: 22, freeBy: { GAP: 9 } }, // 라이브러리 LS8과 같은 값(GAP)
  { name: 'spacing/4', category: 'gap', value: 4, sources: ['itemSpacing'], count: 18, freeBy: { GAP: 3 } },
  { name: 'radius/8', category: 'radius', value: 8, sources: ['topLeftRadius'], count: 3, freeBy: { CORNER_RADIUS: 4 } }, // 값은 8이지만 LS8은 GAP 전용 → 남은 값
  { name: 'opacity/0.5', category: 'opacity', value: 0.5, sources: ['opacity'], count: 1, freeBy: { OPACITY: 1 } },
  { name: 'stroke-width/1', category: 'strokeWidth', value: 1, sources: ['strokeWidth'], count: 2, freeBy: { STROKE_FLOAT: 2 } },
  { name: 'spacing/12', category: 'gap', value: 12, sources: ['itemSpacing'], count: 2, freeBy: {} }, // 이미 모두 변수가 붙음(free 0)
  { name: 'font-size/16', category: 'fontSize', value: 16, sources: ['fontSize'], count: 9 },
];
const isLibSame30 = (tk) => tk.name === 'spacing/8' || String(tk.value).toLowerCase() === '#3366ff';
/** 상태 5로 연다 — 로컬 변수 0개 + 라이브러리 변수 직접 사용. 추출에는 아직 답하지 않는다. */
async function openLib30({ tier = 'free', usage = true, find = true, prereq = { ...PREREQ, tierVars: 0, otherVars: 0 } } = {}) {
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier, unlimited: tier === 'paid', source: 'dev' });
  await recv(p, prereq);
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['f1'], firstName: 'Flightin website' });
  await p.waitForTimeout(450);
  if (usage) await recv(p, usage30((await sent(p, 'SCAN_USAGE')).at(-1).reqId));
  if (find) {
    const ap = (await sent(p, 'APPLY')).at(-1);
    if (ap) await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2 } } });
    const pt = (await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1);
    if (pt) await recv(p, tsPrev(pt.reqId));
  }
  await p.waitForTimeout(40);
  return p;
}
/** 아직 답하지 않은 미리보기에 모두 답한다 — 카드가 보여 줄 집합이 바뀌어 다시 보내면 그것에도(최대 3번). 지난 reqId 응답은 화면이 버린다. */
async function settle30(p) {
  const done = new Set();
  for (let i = 0; i < 3 && !(await p.$('[data-k="mkAll"]')); i++) {
    for (const pv of (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview && !done.has(m.reqId))) {
      done.add(pv.reqId);
      await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: pv.tokens.length, updated: 0, summary: '', roles: 4, skippedManual: 0, tokenStates: Object.fromEntries(pv.tokens.map((tk) => [tk.name, { state: 'new' }])), roleRows: [] });
    }
    await p.waitForTimeout(40);
  }
}
const titles30 = (p) => p.$$eval('#selCards .sel-card', (e) => e.map((x) => x.querySelector('.t')?.textContent ?? ''));
const guideSubs30 = (p) => p.$eval('#selCards .sel-card', (e) => [...e.querySelectorAll('.s')].map((x) => x.textContent));
/** 만들기 화면 Global 탭 — 켜진 줄의 토큰 이름(data-tkey "g:{이름}"). */
const mkOnRows30 = (p) => p.$$eval('#makeTree [data-tkey^="g:"]', (e) => e.filter((r) => r.querySelector('.bv-switch')?.getAttribute('aria-checked') === 'true').map((r) => r.dataset.tkey.slice(2)));
/** 만들기 화면에 들어가 추출에 답하고, 이어 보낸 미리보기(켠 줄)를 돌려준다. */
async function enterMake30(p, how, tokens = T30) {
  const before = (await sent(p, 'EXTRACT')).length;
  if (how === 'more') await p.click('[data-k="mkMore"]');
  else await p.click('#btnGoMake');
  await p.waitForTimeout(40);
  const exs = await sent(p, 'EXTRACT');
  const ex = exs.at(-1);
  if (exs.length > before) await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens });
  await p.waitForTimeout(40);
  return (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
}
/** ← 로 첫 화면에 돌아와 쓰는 변수를 다시 받는다(libs = 직접 쓰는 라이브러리 변수 — []면 상태 6). */
async function backHome30(p, libs) {
  await p.click('#btnSubBack');
  await p.waitForTimeout(40);
  const u = (await sent(p, 'SCAN_USAGE')).at(-1);
  await recv(p, usage30(u.reqId, libs));
  await p.waitForTimeout(40);
}
{
  // B.16 ② 상태 5 — 미룬 (LIB30 · T30 정의 뒤에 둔다) 동안 같은 값 줄 빠짐 · 만들기 카드 읽는 중 → 끝나고 추출 응답 뒤 같은 값 줄 다시
  const p = await openLib30({ usage: false });
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, Object.fromEntries(LIB30.map((l) => [l.id, { places: 2, layers: 1 }])), { libraryVars: LIB30, deleted: { count: 3, nodeIds: ['x'] } }));
  await p.waitForTimeout(40);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: (await sent(p, 'EXTRACT')).at(-1).reqId, warnings: [], selection: 1, tokens: T30 });
  await p.waitForTimeout(40);
  await settle30(p);
  const libLine = async () => (await guideSubs30(p)).some((x) => x.includes(' match the library — '));
  check('B.16 ② 준비 — 상태 5 같은 값 줄 · 만들기 카드 값 줄', (await libLine()) && (await p.$('.sel-card.mk')) !== null, JSON.stringify(await guideSubs30(p)));
  await b16WorkDuringExport(p);
  const nEx = (await sent(p, 'EXTRACT')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  const u = (await sent(p, 'SCAN_USAGE')).at(-1);
  await recv(p, usageResult(u.reqId, Object.fromEntries(LIB30.map((l) => [l.id, { places: 2, layers: 1 }])), { libraryVars: LIB30 }));
  await p.waitForTimeout(40);
  const ts = await titles30(p);
  check('B.16 ② 상태 5 미룬 동안 — 추출 미룸 · 같은 값 줄 빠짐 · 만들기 카드 읽는 중(제목 n은 지난 추출)', (await sent(p, 'EXTRACT')).length === nEx && ts[0].startsWith('Library variables only') && !(await libLine()) && (await p.$('.sel-card.mk')) === null && ts.some((x) => x.endsWith(' without variables')) && (await p.textContent('#selCards')).includes('Reading selection'), JSON.stringify(ts));
  await b16EndExport(p);
  check('B.16 ② 상태 5 내보내기 끝 → EXTRACT 1개', (await sent(p, 'EXTRACT')).length === nEx + 1);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: (await sent(p, 'EXTRACT')).at(-1).reqId, warnings: [], selection: 1, tokens: T30 });
  await p.waitForTimeout(40);
  await settle30(p);
  check('B.16 ② 상태 5 추출 응답 뒤 같은 값 줄 · 값 줄 다시', (await libLine()) && (await p.$('.sel-card.mk')) !== null, JSON.stringify(await guideSubs30(p)));
  await p.close();
}
{
  // ① · ⑤ · ⑥ · ⑩ — 상태 5 + 라이브러리와 다른 날값
  const p = await openLib30();
  // ④ 추출 결과 전 — 만들기 카드 없음 · 같은 값 줄 없음(상태 6처럼 "선택을 읽는 중…" 카드를 먼저 두지 않는다)
  const t0 = await titles30(p);
  check('30 ④ 상태 5 · 추출 결과 전 → 만들기 카드 없음 · 같은 값 줄 없음', t0.length === 1 && t0[0] === 'Library variables only · connect in Figma\'s right panel' && !t0.some((x) => x.endsWith(' without variables')) && (await guideSubs30(p)).length === 0, JSON.stringify(t0));
  const pv = await cardAnswer(p, T30);
  check('30 미리보기 — 남은 값만(라이브러리와 같은 값 · free 0 · 글자 빼고)', !!pv && pv.tokens.length === 5 && !pv.tokens.some(isLibSame30) && !pv.tokens.some((tk) => tk.name === 'spacing/12' || tk.category === 'fontSize'), JSON.stringify(pv?.tokens?.map((tk) => tk.name)));
  const t1 = await titles30(p);
  check('30 ① 카드 순서 — 안내 카드(맨 위 · 할 일 줄) · 만들기 카드 "변수가 연결되지 않은 값 15곳"(서로 형제 · 카드 2 없음)', t1.length === 2 && t1[0].startsWith('Library variables only') && t1[1] === '15 spots without variables' && (await p.$eval('#selTools', (e) => e.parentElement === document.querySelector('#selCards > .sel-card'))), JSON.stringify(t1));
  check('30 ① 안내 카드 둘째 줄 "라이브러리에 같은 값 13곳 — 오른쪽 패널에서 연결해요"', JSON.stringify(await guideSubs30(p)) === JSON.stringify(['13 spots match the library — connect in Figma']), JSON.stringify(await guideSubs30(p)));
  const rows = await cardRows(p);
  check('30 ① 값 줄 — 남은 값 4줄(라이브러리와 같은 값 없음) · [외 1개 보기] · [Global 5개 모두 만들기]', rows.length === 4 && !rows.some((r) => r.includes('spacing/8 ') || r.startsWith('#3366FF')) && (await p.textContent('.mk-more')) === '+ 1 more — see all in “Create variables”' && (await p.$('[data-k="mkAll"]')) === null, JSON.stringify(rows));
  check('30 ① 주 버튼 하나 — 할 일 [변수 만들기](보여 줄 토큰 ≥ 1 · §4.1b 표)', (await primaries(p)) === 1 && (await makeHot(p)));
  check('30 ① 카드 안 카드 0', (await nestedCards(p)).length === 0, (await nestedCards(p)).join(' · '));
  check('30 ① 포커스 대체 = 카드 영역 첫 버튼(할 일 줄 · [다시 읽기] 제외) → 없으면 할 일 줄 주 칸(B.117 VM-D6)', await p.evaluate(() => { const t = document.getElementById('selTools'); const c = Array.from(document.querySelectorAll('#selCards button:not([data-k="rebase"]):not([data-k="newts"])')).find((b) => !t.contains(b)); return (c ?? t.querySelector(':scope > button.primary') ?? t.querySelector('button'))?.id === 'btnGoMake'; }));
  if (process.env.STATE5_SHOT) {
    // 화면 시안 대조용(로컬에서만) — 할 일 줄이 화면 아래에 붙어 있어 전체 높이 창으로 찍는다
    await p.setViewportSize({ width: 560, height: 720 });
    await p.waitForTimeout(60);
    await p.screenshot({ path: process.env.STATE5_SHOT });
    await p.setViewportSize({ width: 560, height: 510 });
    await p.waitForTimeout(60);
  }
  // ⑤ 텍스트 스타일 후보 + 만들기 카드 → [{t}곳 연결]은 안내 카드(같은 값 줄 아래)에 보조
  const pt = (await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1);
  await recv(p, tsPrev(pt.reqId, B2_TS, { hasStyle: 1 }));
  await p.waitForTimeout(60);
  const g5 = await guideSubs30(p);
  check('30 ⑤ 상태 5 + 텍스트 스타일 + 만들기 카드 → 안내 카드 할 일 줄 첫 칸 [{n}개 만들고 {p}곳 연결 →] 주(S3-D13 — 보여 줄 토큰이 있으면 만들기가 앞섬) · "Text Style 2곳"은 같은 값 줄 아래 · 만들기 카드에는 없음', (await p.$eval('#selCards .sel-card >> nth=0', (c) => c.querySelector('#selTools > button:last-of-type.primary')?.dataset.k === 'todo-make')) && (await makeHot(p)) && (await primaries(p)) === 1 && (await p.$('[data-k="todo-link"]')) === null && g5[0].includes(' match the library — ') && g5[1] === '2 text style spots', JSON.stringify(g5));
  await recv(p, tsPrev(pt.reqId));
  await p.waitForTimeout(40);
  // ⑩ 상태 5에서 [외 1개 보기]로 만들기 화면 → 남은 값이 아닌 줄(라이브러리와 같은 값 · free 0)은 기본 끔
  const mp1 = await enterMake30(p, 'go');
  const on1 = await mkOnRows30(p);
  check('30 ⑩ 상태 5 → [변수 만들기] → 처음 켜진 줄 = 카드의 남은 값 5개(같은 값 · free 0 · 글자 끔)', on1.length === 5 && !on1.includes('spacing/8') && !on1.includes('spacing/12') && mp1 && mp1.tokens.length === 5 && !mp1.tokens.some(isLibSame30), `${JSON.stringify(on1)} / ${JSON.stringify(mp1?.tokens?.map((tk) => tk.name))}`);
  check('30 ⑩ 기본 끈 줄도 보이고 켤 수 있음(잠그지 않음)', await p.$eval('#makeTree [data-tkey="g:spacing/8"] .bv-switch', (b) => b.getAttribute('aria-checked') === 'false' && b.getAttribute('aria-disabled') !== 'true' && !b.disabled));
  // 상태 5 → 6: 라이브러리 연결이 없어진 뒤 [변수 만들기]로 들어가면 모두 켬(글자 빼고)
  await backHome30(p, []);
  await enterMake30(p, 'go');
  const on2 = await mkOnRows30(p);
  check('30 ⑩ 상태 5에서 들어갔다 나온 뒤 상태 6에서 [변수 만들기] → 라이브러리가 없어 같은 값 줄은 켬 · 이미 다 붙은 값(spacing/12 — free 0)은 B.35 뒤 상태와 상관없이 끔 · 글자 끔(7줄)', on2.length === 7 && on2.includes('spacing/8') && !on2.includes('spacing/12'), JSON.stringify(on2));
  // 상태 6 → 5: 사용자가 바꾸지 않은 줄은 다시 꺼짐. 상태 6에서 사용자가 켠 줄(spacing/8 — 껐다 켬)은 켜진 채(한계)
  await p.click('#makeTree [data-tkey="g:spacing/8"] .bv-switch');
  await p.click('#makeTree [data-tkey="g:spacing/8"] .bv-switch');
  await p.waitForTimeout(20);
  await backHome30(p, LIB30);
  await enterMake30(p, 'go');
  const on3 = await mkOnRows30(p);
  check('30 ⑩ 상태 6에서 먼저 들어갔다 나온 뒤 상태 5에서 [변수 만들기] → 같은 값 줄 다시 꺼짐(사용자가 안 바꾼 줄)', on3.length === 6 && !on3.includes('spacing/12') && on3.filter((n) => n.startsWith('color/')).length === 1, JSON.stringify(on3));
  check('30 ⑩ 상태 6에서 사용자가 켠 줄(spacing/8)은 상태 5에서도 켜짐(한계 — 사용자가 바꾼 것이 먼저)', on3.includes('spacing/8'), JSON.stringify(on3));
  await p.click('#btnSubBack');
  await p.waitForTimeout(40);
  await recv(p, usage30((await sent(p, 'SCAN_USAGE')).at(-1).reqId));
  await p.waitForTimeout(40);
  await p.close();
}
{
  // ② 날값이 모두 라이브러리와 같음 → 만들기 카드 없음 · 안내 카드 둘째 줄만
  const p = await openLib30();
  const before = (await sent(p, 'CREATE_TOKENS')).length;
  const same = T30.filter((tk) => isLibSame30(tk) || tk.name === 'spacing/12' || tk.category === 'fontSize');
  await cardAnswer(p, same);
  const t2 = await titles30(p);
  check('30 ② 모든 날값이 라이브러리와 같음 → 만들기 카드 없음 · 안내 카드 "라이브러리에 같은 값 13곳 …" · 미리보기 안 보냄', t2.length === 1 && !t2.some((x) => x.endsWith(' without variables')) && JSON.stringify(await guideSubs30(p)) === JSON.stringify(['13 spots match the library — connect in Figma']) && (await sent(p, 'CREATE_TOKENS')).length === before, `${JSON.stringify(t2)} / ${JSON.stringify(await guideSubs30(p))}`);
  check('30 ② 할 일 [변수 만들기]는 보조 그대로', !(await makeHot(p)));
  // ⑩ 만들기 카드가 없어도 상태 5면 기본 끔 — 켜진 줄 0(같은 값 · free 0 · 글자)
  const mp0 = await enterMake30(p, 'go', same);
  check('30 ⑩ 상태 5(만들기 카드 없음) → [변수 만들기] → 켜진 줄 0 · 미리보기 보내지 않음', (await mkOnRows30(p)).length === 0 && (!mp0 || mp0.reqId < (await sent(p, 'EXTRACT')).at(-1).reqId), JSON.stringify(await mkOnRows30(p)));
  await p.close();
}
{
  // ③ 날값 0(모든 토큰의 freeBy 합 = 0) → 지금과 같음
  const p = await openLib30();
  await cardAnswer(p, T30.map((tk) => ({ ...tk, freeBy: {} })));
  const t3 = await titles30(p);
  check('30 ③ 날값 0 → 안내 카드(둘째 줄 없음)만', t3.length === 1 && (await guideSubs30(p)).length === 0, JSON.stringify(t3));
  await p.close();
}
{
  // ⑦ 추출 실패 → 만들기 카드 자리에 실패 카드(같은 값 줄 없음)
  const p = await openLib30();
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'ERROR', message: 'boom', op: 'EXTRACT', reqId: ex.reqId });
  await p.waitForTimeout(40);
  const t7 = await titles30(p);
  check('30 ⑦ 추출 실패 → 안내 카드 · 만들기 카드 자리 "선택을 읽지 못했어요 · [다시 읽기]" · 같은 값 줄 없음', t7.length === 2 && t7[0].startsWith('Library variables only') && t7[1] === 'Couldn\'t read the selection' && !!(await p.$('[data-k="mkReread"]')) && (await guideSubs30(p)).length === 0, JSON.stringify(t7));
  await p.click('[data-k="mkReread"]');
  await p.waitForTimeout(30);
  const t7b = await titles30(p);
  check('30 ⑦ 실패 모습의 [다시 읽기] → 추출 결과가 없으니 제목 "선택을 읽는 중…"만', t7b[1] === 'Reading selection…' && (await p.$eval('#selCards .sel-card >> nth=1', (e) => e.querySelectorAll('.s').length)) === 0, JSON.stringify(t7b));
  await p.close();
}
{
  // ⑦ 남은 값 0 확정 뒤 미리보기 실패 → 화면 그대로(추출이 쓰는 변수 결과보다 먼저 와 고른 토큰 모두로 보낸 미리보기)
  const p = await openLib30({ usage: false });
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: T30.filter(isLibSame30) });
  await p.waitForTimeout(20);
  const pv = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
  await recv(p, usage30((await sent(p, 'SCAN_USAGE')).at(-1).reqId));
  await p.waitForTimeout(20);
  await recv(p, { type: 'ERROR', message: 'boom', op: 'CREATE_TOKENS', reqId: pv.reqId });
  await p.waitForTimeout(40);
  const t7 = await titles30(p);
  check('30 ⑦ 남은 값 0 확정 뒤 미리보기 실패 → 실패 카드 없음 · 같은 값 줄 그대로', !!pv && pv.tokens.length === 2 && t7.length === 1 && !t7.includes('Couldn\'t read the selection') && (await guideSubs30(p))[0] === '13 spots match the library — connect in Figma', JSON.stringify(t7));
  await p.close();
}
{
  // ⑧ 상태 5 찾기만 실패 → 안내 카드 · 만들기 카드 그대로
  const p = await openLib30({ find: false, prereq: { ...PREREQ, tierVars: 0, otherVars: 0 } });
  await cardAnswer(p, T30);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { type: 'ERROR', message: 'boom', op: 'APPLY', reqId: ap.reqId });
  await p.waitForTimeout(40);
  const t8 = await titles30(p);
  check('30 ⑧ 상태 5 찾기만 실패 → 안내 카드(같은 값 줄 그대로) · 만들기 카드 그대로', !!ap && t8[0].startsWith('Library variables only') && t8[1] === '15 spots without variables' && (await cardRows(p)).length > 0 && (await guideSubs30(p))[0]?.includes(' match the library — '), JSON.stringify(t8));
  await p.close();
}
{
  // ⑨ 라이브러리 변수 값만 바뀐 쓰는 변수 결과 → 미리보기 다시 보냄(보여 줄 집합이 바뀜)
  const p = await openLib30();
  await cardAnswer(p, T30);
  const n0 = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).length;
  await goTab(p, 'variables');
  await p.waitForTimeout(40);
  const changed = [{ ...LIB30[0], value: { kind: 'color', hex: '#101828' } }, LIB30[1]]; // id는 같고 값만 — 이제 #101828이 같은 값, #3366ff가 남은 값
  await recv(p, usage30((await sent(p, 'SCAN_USAGE')).at(-1).reqId, changed));
  await goTab(p, 'select');
  await p.waitForTimeout(60);
  const pvs = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview);
  const last = pvs.at(-1);
  check('30 ⑨ 라이브러리 변수 값만 바뀜 → 미리보기 다시 보냄(#101828 빠지고 #3366ff 들어감) · 그동안 읽는 중', pvs.length === n0 + 1 && last.tokens.some((tk) => String(tk.value).toLowerCase() === '#3366ff') && !last.tokens.some((tk) => tk.value === '#101828') && (await titles30(p))[1].endsWith(' without variables') && (await p.$eval('#selCards .sel-card >> nth=1', (e) => e.innerText)).includes('Reading selection…'), JSON.stringify(last?.tokens?.map((tk) => tk.name)));
  await p.close();
}

{
  // 31 큰 선택(300개 넘음) · 로컬 변수 0개 — [읽기]를 누르면 만들기 카드도 읽는다(찾기 APPLY 진행 중이라 미룬 추출을 찾기가 끝난 뒤 보냄 — "선택을 읽는 중…"에 멈추지 않음)
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await recv(p, { ...sel(1, 0), scanned: 4000, ids: ['big1'], firstName: 'PC_main_BK' });
  await p.waitForTimeout(450);
  check('31 큰 선택 — 자동으로 읽지 않음([읽기] 카드 · 추출 없음)', (await p.$('[data-k="read"]')) !== null && (await sent(p, 'EXTRACT')).length === 0);
  await p.click('[data-k="read"]');
  await p.waitForTimeout(30);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, counts: { 'no-match': { gap: 2, color: 2 } } });
  const pt = (await sent(p, 'PREVIEW_TEXT_STYLES')).at(-1);
  if (pt) await recv(p, tsPrev(pt.reqId));
  await p.waitForTimeout(40);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  check('31 [읽기] 뒤 — 만들기 카드 추출 EXTRACT{기준} 보냄', !!ex && ex.nodeIds?.[0] === 'big1', String((await sent(p, 'EXTRACT')).length));
  if (ex) await cardAnswer(p);
  check('31 [읽기] 뒤 — 카드가 "선택을 읽는 중…"에 멈추지 않고 값 줄을 그림', (await cardRows(p)).length === 4 && !(await cardText(p)).includes('Reading selection'), await cardText(p).catch(() => ''));
  await p.close();
}

{
  // 9v V-F1(ia-v4 §4.6 "변수 탭 표 — V-F1" · VF-D2d) — 줄 · 칸 모양 · 별칭 알약 · 직접 값 글 · 특수한 경우 · 라이브러리 값 다시 그리기(미루기 · 포커스) · 사이드바 · 글자 · 폭
  const VC = [
    { id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'm', name: 'Mode 1' }], defaultModeId: 'm' },
    { id: 's', name: 'Semantic', tier: 2, modes: [{ modeId: 'l', name: 'Light' }, { modeId: 'd', name: 'Dark' }], defaultModeId: 'l' },
    { id: 'c', name: 'Comp', tier: 3, modes: [{ modeId: 'k', name: 'Mode 1' }], defaultModeId: 'k' },
  ];
  const Cc = (hex, alpha) => (alpha != null ? { kind: 'color', hex, alpha } : { kind: 'color', hex });
  const Al = (aliasId, aliasName, remote) => ({ kind: 'alias', aliasId, aliasName, ...(remote ? { remote: true } : {}) });
  const gv = (id, name, type, cell, scopes = []) => ({ id, name, collectionId: 'g', type, values: { m: cell }, scopes, description: '' });
  const sv = (id, name, type, cell, scopes = []) => ({ id, name, collectionId: 's', type, values: { l: cell, d: cell }, scopes, description: '' });
  const cv = (id, name, type, cell, scopes = []) => ({ id, name, collectionId: 'c', type, values: { k: cell }, scopes, description: '' });
  const VV = [
    gv('vsp16', 'spacing/16', 'FLOAT', { kind: 'number', text: '16' }, ['GAP']), gv('vsp24', 'spacing/24', 'FLOAT', { kind: 'number', text: '24' }, ['GAP']),
    gv('vg0', 'color/gray/0', 'COLOR', Cc('#FFFFFF')), gv('vg9', 'color/gray/900', 'COLOR', Cc('#101828')), gv('vga', 'color/gray/900-a50', 'COLOR', Cc('#101828', 128 / 255)),
    gv('vgx', 'color/gray/almost', 'COLOR', Cc('#101828', 254 / 255)),
    gv('vgl', 'color/gray/brand-accent', 'COLOR', Al('L2', 'Brand/color/accent', true)), gv('vgd', 'color/gray/gone', 'COLOR', Al('zz', '(deleted variable)')),
    gv('vff', 'font-family/base', 'STRING', { kind: 'string', text: 'Inter' }, ['FONT_FAMILY']),
    sv('vbg', 'color/background/default', 'COLOR', Al('vg0', 'color/gray/0')),
    sv('vlong', 'color/background/disabled-on-inverse-surface-with-a-very-long-name-for-ellipsis', 'COLOR', Al('vg9', 'color/gray/900')),
    sv('vscr', 'color/background/scrim', 'COLOR', Al('vga', 'color/gray/900-a50')), sv('vhov', 'color/background/hover', 'COLOR', Cc('#101828', 20 / 255)),
    sv('vlp', 'color/background/primary', 'COLOR', Al('L1', 'Brand/color/primary', true)), sv('vla', 'color/background/accent', 'COLOR', Al('L2', 'Brand/color/accent', true)),
    sv('vdl', 'color/background/legacy', 'COLOR', Al('zz', '(deleted variable)')),
    { id: 'vnp', name: 'color/background/pressed', collectionId: 's', type: 'COLOR', values: { d: Cc('#53389E') }, scopes: [], description: '' },
    sv('vcg', 'spacing/card/gap', 'FLOAT', Al('vsp16', 'spacing/16'), ['GAP']), sv('vfb', 'spacing/card/family', 'STRING', Al('vff', 'font-family/base')),
    sv('vdn', 'spacing/card/dense', 'BOOLEAN', { kind: 'bool', text: 'false' }),
    cv('vpx', 'button/padding-x', 'FLOAT', { kind: 'number', text: '12' }, ['GAP']),
  ];
  const LIB1 = [{ id: 'L1', name: 'Brand/color/primary', collection: 'Brand', type: 'COLOR', value: Cc('#7F56D9'), aliasTargets: [] }];
  const p = await open(560, 'variables');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: VC, vars: VV });
  await p.click('#varSide [data-key="side:col:s"]');
  const cellOf = (key) => p.$eval(`[data-key="${key}"]`, (c) => {
    const sw = c.querySelector('.vf-sw'); const cs = sw ? getComputedStyle(sw) : null;
    return { pill: !!c.querySelector('.vf-pill'), tx: (c.querySelector('.vf-pill .tx') ?? c.querySelector('.vf-pv'))?.textContent ?? null,
      sw: cs ? { bg: cs.backgroundColor, w: Math.round(sw.getBoundingClientRect().width), h: Math.round(sw.getBoundingClientRect().height), ck: sw.classList.contains('ck'), rad: cs.borderTopLeftRadius, bw: cs.borderTopWidth, ring: getComputedStyle(sw, '::after').boxShadow } : null,
      tb: !!c.querySelector('.vf-tb svg'), title: c.title, aria: c.getAttribute('aria-label'), h: Math.round(c.getBoundingClientRect().height) };
  });
  const geo = await p.evaluate(() => {
    const R = (e) => e.getBoundingClientRect();
    const head = document.querySelector('#varTree .vf-head'); const row = document.querySelector('#varTree .vf-r'); const gh = document.querySelector('#varTree .vf-gh');
    const n = row.querySelector('.vf-n'); const tb = n.querySelector('.vf-tb'); const lk = n.querySelector('.vf-lk');
    return { head: Math.round(R(head).height), row: Math.round(R(row).height), rowLine: getComputedStyle(row).borderBottomWidth, gh: Math.round(R(gh).height), ghFw: getComputedStyle(gh).fontWeight,
      tb: [Math.round(R(tb).width), getComputedStyle(tb).borderTopWidth, tb.getAttribute('aria-hidden')], lk: getComputedStyle(lk).display, vline: getComputedStyle(row.querySelector('.vf-v')).borderLeftWidth,
      grid: document.querySelector('#varTree .vf-tbl').getAttribute('role'), rh: n.getAttribute('role'), ch: head.querySelector('.vf-n').getAttribute('role') };
  });
  check('9v 표 — 열 머리 32 · 줄 40 · 줄 아래 선 · 열 선 · 그룹 머리 44 굵게(VF-D2d) · grid · rowheader · columnheader', geo.head === 32 && geo.row === 40 && geo.rowLine === '1px' && geo.vline === '1px' && geo.gh === 44 && Number(geo.ghFw) >= 600 && geo.grid === 'grid' && geo.rh === 'rowheader' && geo.ch === 'columnheader', JSON.stringify(geo));
  check('9v 이름 칸 종류 상자 14 · 1px · aria-hidden · 연결 아이콘은 hover 전 숨음', geo.tb[0] === 14 && geo.tb[1] === '1px' && geo.tb[2] === 'true' && geo.lk === 'none', JSON.stringify(geo));
  await p.hover('.vf-n[data-id="vbg"]');
  check('9v 이름 칸 hover — 연결 아이콘 보임', (await p.$eval('.vf-n[data-id="vbg"] .vf-lk', (e) => getComputedStyle(e).display)) !== 'none');
  await p.mouse.move(2, 500);
  const bg = await cellOf('m:l|vbg');
  check('9v 별칭 칸 — 테두리 알약 "gray/0"(→ 없음 · 값 없음) · 색 점 16 · 반경 4 · 안쪽 옅은 선(VC-D1 — Figma Variables) #FFFFFF', bg.pill && bg.tx === 'gray/0' && bg.sw?.w === 16 && bg.sw.h === 16 && bg.sw.rad === '4px' && bg.sw.bw === '0px' && /inset/.test(bg.sw.ring) && bg.sw.bg === 'rgb(255, 255, 255)', JSON.stringify(bg));
  check('9v 별칭 칸 툴팁 "Light: → color/gray/0 / #FFFFFF" · 접근성 이름 "default · Light, #FFFFFF, → color/gray/0"', bg.title === 'Light: → color/gray/0 / #FFFFFF' && bg.aria === 'default · Light, #FFFFFF, → color/gray/0', JSON.stringify(bg));
  const scr = await cellOf('m:l|vscr');
  check('9v 투명도 50% 대상 — 색 점 바둑판 · 툴팁 "#101828 50%"', scr.sw?.ck && scr.title.endsWith('/ #101828 50%'), JSON.stringify(scr));
  const hov = await cellOf('m:l|vhov');
  check('9v 직접 값 8% — 글자만 "101828 8%"(# 없음) · 접근성 이름 "#101828 8%"(V-P2)', !hov.pill && hov.tx === '101828 8%' && hov.aria === 'hover · Light, #101828 8%', JSON.stringify(hov));
  const la = await cellOf('m:l|vla');
  check('9v libVars에 없는 라이브러리 대상 — 알약 "color/accent" · 빈 원 · 접근성 이름 값 없음', la.pill && la.tx === 'color/accent' && la.sw?.bg === 'rgba(0, 0, 0, 0)' && la.aria === 'accent · Light, → Brand/color/accent', JSON.stringify(la));
  const dl = await cellOf('m:l|vdl');
  check('9v 삭제된 대상 — 알약 "(삭제된 변수)" · 빈 원', dl.pill && dl.tx === '(deleted variable)' && dl.sw?.bg === 'rgba(0, 0, 0, 0)', JSON.stringify(dl));
  const np = await cellOf('m:l|vnp');
  const npd = await cellOf('m:d|vnp');
  check('9v 셀 없음 — 글자 "—"만(알약 · 색 점 없음) · 다른 모드 칸은 값', !np.pill && np.tx === '—' && np.sw === null && npd.tx === '53389E', JSON.stringify([np, npd]));
  const cg = await cellOf('m:l|vcg');
  check('9v 색 아닌 별칭 — 알약 안 종류 상자 · "spacing/16" · 접근성 이름 "gap · Light, 16, → spacing/16"', cg.pill && cg.tb && cg.tx === 'spacing/16' && cg.aria === 'gap · Light, 16, → spacing/16', JSON.stringify(cg));
  const dn = await cellOf('m:l|vdn');
  check('9v 참거짓 직접 값 — 글자 "false"', !dn.pill && dn.tx === 'false', JSON.stringify(dn));
  const icons = await p.$$eval('#varTree .vf-n', (e) => Object.fromEntries(e.map((x) => [x.dataset.id, !!x.querySelector('.vf-tb svg')])));
  check('9v 이름 칸마다 종류 상자(색 · 숫자 · 글자 · 참거짓)', ['vbg', 'vcg', 'vfb', 'vdn'].every((id) => icons[id]), JSON.stringify(icons));
  const long = await p.$eval('.vf-n[data-id="vlong"]', (c) => { const t = c.querySelector('.t'); const s = getComputedStyle(t); return { nowrap: s.whiteSpace, ell: s.textOverflow, cut: t.scrollWidth > t.clientWidth, h: Math.round(c.parentElement.getBoundingClientRect().height) }; });
  check('9v 긴 이름 — 한 줄 · 말줄임 · 줄 높이 40 그대로', long.nowrap === 'nowrap' && long.ell === 'ellipsis' && long.cut && long.h === 40, JSON.stringify(long));
  const pillCut = await p.$eval('[data-key="m:l|vlp"] .vf-pill .tx', (e) => getComputedStyle(e).direction);
  check('9v 알약 앞쪽 말줄임(direction rtl)', pillCut === 'rtl', pillCut);
  // Component — 모드 1개: 이름 W × 0.45
  await p.click('#varSide [data-key="side:col:c"]');
  const one = await p.evaluate(() => { const w = document.getElementById('varTree').clientWidth; const n = document.querySelector('#varTree .vf-r .vf-n').getBoundingClientRect().width; return [w, Math.round(n)]; });
  const px = await cellOf('m:k|vpx');
  check('9v 모드 1개 — 이름 칸 W × 0.45 · 직접 값 "12"', one[1] === Math.round(one[0] * 0.45) && px.tx === '12', JSON.stringify([one, px]));
  // Global — 모든 변수가 줄(VF-D5), 별칭이면 컬렉션과 상관없이 알약
  await p.click('#varSide [data-key="side:col:g"]');
  const gl = await cellOf('m:m|vgl');
  check('9v Global 별칭 — 알약(따라갈 수 없음 → 빈 원)', gl.pill && gl.tx === 'color/accent' && gl.sw?.bg === 'rgba(0, 0, 0, 0)', JSON.stringify(gl));
  const gx = await cellOf('m:m|vgx');
  check('9v 반올림해 100%면 % 없음 · 바둑판 없음', gx.tx === '101828' && !gx.sw.ck, JSON.stringify(gx));
  check('9v 알약 · 격자 없음(VF-D5)', (await p.$('.vp-line')) === null && (await p.$('.vp-item')) === null);
  // 사이드바(VF-D3)
  const side = await p.$$eval('#varSide .vs-item[data-key^="side:col:"]', (e) => e.map((x) => { const s = getComputedStyle(x); const b = getComputedStyle(x.querySelector('.vs-badge')); return { cur: x.classList.contains('cur'), h: Math.round(x.getBoundingClientRect().height), fs: s.fontSize, fw: s.fontWeight, badgeFs: b.fontSize, badgeBg: b.backgroundColor }; }));
  check('9v 사이드바 컬렉션 줄 — 28 · 12px · 고른 컬렉션 굵게 · 배지 nav-selected-badge-bg #0C8CE9(10px)', side.every((x) => x.h === 28 && x.fs === '12px' && x.badgeFs === '10px') && side.filter((x) => x.cur).every((x) => Number(x.fw) >= 600 && x.badgeBg === 'rgb(12, 140, 233)'), JSON.stringify(side));
  const selRow = await p.$eval('#varSide [aria-selected="true"]', (x) => ({ bg: getComputedStyle(x).backgroundColor, key: x.dataset.key }));
  check('9v 사이드바 고른 줄("모든 변수") 배경 surface-selected #4A4A4A(B.145)', selRow.key === 'side:all:g' && selRow.bg === 'rgb(74, 74, 74)', JSON.stringify(selRow));
  // 11px 아래 글자 0(배지 10px만) · 560 가로 스크롤 0
  const small = await p.evaluate(() => {
    const bad = [];
    const BADGE = /(\.vt-section \.badge|\.tier-chip \.badge|\.vs-badge|\.lib-tag|\.bv-new|\.mini-badge|\.tr-tag|\.bs-dot|\.mk-info|\.mk-row \.sw\.n)/;
    for (const sh of document.styleSheets) for (const r of sh.cssRules) {
      const m = r.style && /^([\d.]+)px$/.exec(r.style.fontSize);
      if (!m) continue;
      const v = parseFloat(m[1]);
      if (v < 10 || (v < 11 && !BADGE.test(r.selectorText))) bad.push(`${r.selectorText} ${v}`);
    }
    return { bad, base: getComputedStyle(document.body).fontSize, hs: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  check('9v 기본 글자 12px · 11px 아래 글자 0(배지 10px만) · 560 가로 스크롤 0', small.base === '12px' && small.bad.length === 0 && small.hs === 0, JSON.stringify(small));

  // 라이브러리 값 다시 그리기 — USAGE_RESULT가 오면 새 libVars로(③), 기준이 없어지면(①) · 큰 선택 기준(②)이면 비움
  await p.click('#varSide [data-key="side:col:s"]');
  const vlOf = (id) => p.$eval(`[data-key="m:l|${id}"]`, (c) => { const sw = c.querySelector('.vf-sw'); const bg = sw ? getComputedStyle(sw).backgroundColor : ''; const m = /rgb\((\d+), (\d+), (\d+)\)/.exec(bg); return `${c.querySelector('.vf-pill .tx')?.textContent ?? ''}|${m ? '#' + m.slice(1).map((x) => Number(x).toString(16).padStart(2, '0')).join('').toUpperCase() : '-'}`; });
  const usage = async (libs = LIB1) => { const u = (await sent(p, 'SCAN_USAGE')).at(-1); await recv(p, usageResult(u.reqId, { vlp: { places: 1, layers: 1 } }, { libraryVars: libs })); await p.waitForTimeout(30); };
  await recv(p, { ...sel(1, 0), ids: ['v1'] });
  await p.waitForTimeout(450);
  await usage();
  check('9v USAGE_RESULT 뒤 — libVars의 라이브러리 별칭 색 점 "#7F56D9"(다시 그림)', (await vlOf('vlp')) === 'color/primary|#7F56D9', await vlOf('vlp'));
  await recv(p, { ...sel(1, 0), ids: ['v1'] });
  await p.waitForTimeout(450);
  check('9v 같은 기준 키로 다시 고름 — 값 그대로', (await vlOf('vlp')) === 'color/primary|#7F56D9', await vlOf('vlp'));
  await recv(p, { ...sel(0, 0), ids: [] });
  await p.waitForTimeout(30);
  check('9v 기준이 없어지면 — 라이브러리 별칭 색 점 숨음(옅은 칸만)', (await vlOf('vlp')) === 'color/primary|-', await vlOf('vlp'));
  await recv(p, { ...sel(1, 0), ids: ['v2'] });
  await p.waitForTimeout(450);
  await usage();
  await recv(p, { ...sel(1, 0), scanned: 4000, ids: ['big'] });
  await p.waitForTimeout(30);
  check('9v 큰 선택 기준 — 라이브러리 별칭 색 점 숨음', (await vlOf('vlp')) === 'color/primary|-', await vlOf('vlp'));
  // 읽는 새 기준(④)도 먼저 비움
  await recv(p, { ...sel(1, 0), ids: ['v3'] });
  await p.waitForTimeout(450);
  await usage();
  await recv(p, { ...sel(1, 0), ids: ['v4'] });
  await p.waitForTimeout(30);
  check('9v 읽는 새 기준 — 응답 전 색 점 비움 · 응답 뒤 다시 보임', (await vlOf('vlp')) === 'color/primary|-' && (await (async () => { await p.waitForTimeout(450); await usage(); return vlOf('vlp'); })()) === 'color/primary|#7F56D9', await vlOf('vlp'));
  /** 새 기준(libVars 비움) → USAGE_RESULT를 받을 준비. */
  let baseN = 10;
  const freshBase = async () => { await recv(p, { ...sel(1, 0), ids: [`b${baseN++}`] }); await p.waitForTimeout(450); };
  const focusedId = () => p.evaluate(() => document.activeElement?.dataset?.id ?? document.activeElement?.className);
  // 메뉴가 열린 채 USAGE_RESULT → 미룸(그대로) → Esc 뒤 다시 그림 · 포커스 같은 줄
  await freshBase();
  await rightClick(p, '.vf-n[data-id="vbg"]');
  await usage();
  const heldMenu = await vlOf('vlp');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  check('9v 메뉴 열린 채 USAGE_RESULT — 미룸 · Esc 뒤 다시 그림 · 포커스 같은 줄', heldMenu === 'color/primary|-' && (await vlOf('vlp')) === 'color/primary|#7F56D9' && (await focusedId()) === 'vbg', JSON.stringify([heldMenu, await vlOf('vlp'), await focusedId()]));
  // 메뉴 → 상세 → 닫기
  await freshBase();
  await rightClick(p, '.vf-n[data-id="vbg"]');
  await usage();
  await p.click('.ctx-menu button >> text=Details');
  await p.waitForTimeout(30);
  const heldModal = await vlOf('vlp');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  check('9v 메뉴 열린 채 USAGE_RESULT → 상세 → 닫기 — 팝업 동안 미룸 · 닫은 뒤 다시 그림 · 포커스 같은 줄', heldModal === 'color/primary|-' && (await p.$('.modal')) === null && (await vlOf('vlp')) === 'color/primary|#7F56D9' && (await focusedId()) === 'vbg', JSON.stringify([heldModal, await vlOf('vlp'), await focusedId()]));
  // 메뉴 → 삭제 → [취소]
  await freshBase();
  await rightClick(p, '.vf-n[data-id="vbg"]');
  await usage();
  await p.click('.ctx-menu button >> text=Delete');
  await p.waitForTimeout(30);
  await p.click('.modal button >> text=Cancel');
  await p.waitForTimeout(30);
  check('9v 메뉴 열린 채 USAGE_RESULT → 삭제 → [취소] — 다시 그림 · 포커스 같은 줄', (await vlOf('vlp')) === 'color/primary|#7F56D9' && (await focusedId()) === 'vbg', JSON.stringify([await vlOf('vlp'), await focusedId()]));
  // 메뉴 → 삭제 → [삭제] → 다음 줄
  await freshBase();
  await rightClick(p, '.vf-n[data-id="vbg"]');
  await usage();
  await p.click('.ctx-menu button >> text=Delete');
  await p.waitForTimeout(30);
  await p.click('.modal button.danger');
  const delV = (await sent(p, 'DELETE_VARIABLE')).at(-1);
  await recv(p, { type: 'VARIABLE_DELETED', reqId: delV.reqId, id: 'vbg' });
  await recv(p, { type: 'VAR_TABLE', collections: VC, vars: VV.filter((v) => v.id !== 'vbg') });
  await p.waitForTimeout(30);
  const afterDel = await focusedId();
  check('9v 메뉴 열린 채 USAGE_RESULT → 삭제 — 포커스 다음 줄', delV.id === 'vbg' && afterDel === 'vlong', String(afterDel));
  await recv(p, { type: 'VAR_TABLE', collections: VC, vars: VV });
  // USAGE_RESULT가 온 뒤 우클릭 → Esc · 복제 · 삭제 → [취소] 각각 포커스 같은 줄
  await freshBase();
  await usage();
  await rightClick(p, '.vf-n[data-id="vscr"]');
  await p.keyboard.press('Escape');
  const f1 = await focusedId();
  await rightClick(p, '.vf-n[data-id="vscr"]');
  await p.click('.ctx-menu button >> text=Duplicate');
  await p.waitForTimeout(30);
  const f2 = await focusedId();
  const dup = (await sent(p, 'DUPLICATE_VARIABLE')).at(-1);
  await recv(p, { type: 'VARIABLE_DUPLICATED', reqId: dup.reqId, newId: 'vscr-copy-none' });
  await p.waitForTimeout(20);
  await p.keyboard.press('Escape').catch(() => {});
  await rightClick(p, '.vf-n[data-id="vscr"]');
  await p.click('.ctx-menu button >> text=Delete');
  await p.click('.modal button >> text=Cancel');
  await p.waitForTimeout(30);
  const f3 = await focusedId();
  check('9v USAGE_RESULT 뒤 우클릭 → Esc · 복제 · 삭제 → [취소] 각각 포커스 같은 줄', f1 === 'vscr' && f2 === 'vscr' && f3 === 'vscr', JSON.stringify([f1, f2, f3]));
  // Tab으로 들어온 줄 포커스 — 다시 그린 뒤에도 같은 줄
  await freshBase();
  await p.focus('#varSide .vs-item[aria-selected="true"]');
  await p.keyboard.press('Tab');
  for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowDown');
  const tabbed = await focusedId();
  await usage();
  check('9v Tab · 화살표로 온 줄 포커스 — 다시 그린 뒤 같은 줄', !!tabbed && (await focusedId()) === tabbed && (await vlOf('vlp')) === 'color/primary|#7F56D9', JSON.stringify([tabbed, await focusedId()]));
  // 메뉴 열린 채 USAGE_RESULT → 다른 줄 클릭 → 그 변수로 APPLY_VARIABLE 한 번, 그 뒤 다시 그림
  await freshBase();
  await rightClick(p, '.vf-n[data-id="vbg"]');
  await usage();
  const nApply = (await sent(p, 'APPLY_VARIABLE')).length;
  await p.click('.vf-n[data-id="vhov"]');
  await p.waitForTimeout(40);
  const ap9 = await sent(p, 'APPLY_VARIABLE');
  check('9v 메뉴 열린 채 USAGE_RESULT → 다른 줄 클릭 — APPLY_VARIABLE 한 번(그 변수) · 다시 그림', ap9.length === nApply + 1 && ap9.at(-1).id === 'vhov' && (await vlOf('vlp')) === 'color/primary|#7F56D9', JSON.stringify([ap9.length - nApply, ap9.at(-1)?.id, await vlOf('vlp')]));
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: ap9.at(-1).reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'color/background/hover' });
  // 포인터 눌림 동안 미룸 — 끌어서 바깥에서 뗌 · 우클릭 뒤에도 다시 그림
  await freshBase();
  const box = await p.$eval('.vf-n[data-id="vhov"]', (e) => { const r = e.getBoundingClientRect(); return { x: r.left + 20, y: r.top + 10 }; });
  await p.mouse.move(box.x, box.y);
  await p.mouse.down();
  await usage();
  const heldPtr = await vlOf('vlp');
  await p.mouse.move(box.x, 4, { steps: 3 });
  await p.mouse.up();
  await p.waitForTimeout(30);
  check('9v 포인터 눌림 동안 미룸 · 끌어서 바깥에서 뗀 뒤 다시 그림', heldPtr === 'color/primary|-' && (await vlOf('vlp')) === 'color/primary|#7F56D9', JSON.stringify([heldPtr, await vlOf('vlp')]));
  await freshBase();
  await p.mouse.move(box.x, box.y);
  await p.mouse.down({ button: 'right' });
  await usage();
  const heldR = await vlOf('vlp');
  await p.mouse.up({ button: 'right' });
  await p.waitForTimeout(30);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  check('9v 우클릭(누름 동안 미룸) 뒤 다시 그림', heldR === 'color/primary|-' && (await vlOf('vlp')) === 'color/primary|#7F56D9', JSON.stringify([heldR, await vlOf('vlp')]));
  check('9v 카드 안 카드 0(변수 탭)', (await nestedCards(p)).length === 0, JSON.stringify(await nestedCards(p)));
  await p.close();
}
{
  // 9v 선택 탭 머리 줄(§4.1 U-b) — 긴 이름 + 기준 다름: 높이 32 · 이름 말줄임 · "지금 선택과 달라요 · [기준 바꾸기]" 한 줄
  const p = await open(560, 'select');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), ids: ['h1'], firstName: 'Flightin website — 홈 화면 · 로그인 상태 · 결제 단계 3 / 모바일 시안 / 아주 긴 이름 — 두 번째 줄로 넘칠 만큼 더 긴 레이어 이름' });
  await p.waitForTimeout(450);
  await recv(p, { ...sel(1, 0), ids: ['h2'], firstName: 'Footer', selfSelect: true });
  await p.waitForTimeout(60);
  const hd = await p.$eval('#selCards .sel-card.top .sel-tline', (h) => { const b = h.querySelector(':scope > b'); const d = h.querySelector('[data-k="rebase"]'); const R = (e) => e.getBoundingClientRect(); return { h: Math.round(R(b).height), inTop: !!h.closest('.sel-card.top > .sel-body') && h.parentElement.firstElementChild === h && h.firstElementChild.classList.contains('t'), clipped: b.scrollWidth > b.clientWidth, nameW: Math.round(R(b).width), nameTip: b.title, nameFs: getComputedStyle(b).fontSize, rb: d?.textContent ?? null, aria: d?.getAttribute('aria-label') ?? null, title: d?.title ?? null, rbH: d ? Math.round(R(d).height) : 0, rbRight: d ? Math.round(R(d).right) : 0, headRight: Math.round(R(h).right), txt: h.textContent }; });
  check('9v B.117 VM-D3 제목 줄 — 긴 이름 + 기준 다름: [제목][이름 11 · 최대 160 말줄임 + title][다시 읽기 오른쪽 끝] · "지금 선택과 달라요" 없음(S3-D4)', hd.inTop && hd.h <= 24 && hd.clipped && hd.nameW <= 160 && hd.nameW > 100 && hd.nameTip.startsWith('Flightin website — 홈 화면') && hd.nameFs === '11px' && hd.rb === 'Read again' && hd.rbH <= 24 && hd.rbRight === hd.headRight && !hd.txt.includes('지금 선택과 달라요'), JSON.stringify(hd));
  check('9v 머리 [다시 읽기] — aria-label · title "지금 캔버스 선택으로 다시 읽기"(S3-P3)', hd.aria === 'Read again from the current canvas selection' && hd.title === hd.aria, JSON.stringify(hd));
  await recv(p, { ...sel(0, 0), ids: [], selfSelect: true });
  await p.waitForTimeout(60);
  check('9v 머리 [다시 읽기] — 캔버스 선택이 없으면 aria-label "캔버스에 선택이 없어요 — 누르면 선택 안내로 바뀌어요"', (await p.getAttribute('[data-k="rebase"]', 'aria-label')) === 'Nothing selected on the canvas — click for selection help', await p.getAttribute('[data-k="rebase"]', 'aria-label'));
  await p.close();
}

{
  // V-F1(ia-v4 §4.6 "변수 탭 표 — V-F1" · B.49) — 모드 열 · 열 폭 · 가로 스크롤 · 따라가기 모드 · 그룹 거름 · 칸 편집 창(저장 · 잠금 · 결과 · 닫힘 · 미룸)
  const FC = [
    { id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'gl', name: 'Light' }, { modeId: 'gd', name: 'Dark' }], defaultModeId: 'gl' },
    { id: 'p', name: 'Prim', tier: 1, modes: [{ modeId: 'pm', name: 'Mode 1' }], defaultModeId: 'pm' },
    { id: 's', name: 'Semantic', tier: 2, modes: [{ modeId: 'sl', name: 'Light' }, { modeId: 'sd', name: 'Dark' }, { modeId: 'sh', name: 'HC' }], defaultModeId: 'sl' },
    { id: 'b', name: 'Brand', tier: 3, modes: [{ modeId: 'b1', name: 'A' }, { modeId: 'b2', name: 'B' }, { modeId: 'b3', name: 'C' }, { modeId: 'b4', name: 'D' }], defaultModeId: 'b1' },
  ];
  const C = (hex) => ({ kind: 'color', hex });
  const A = (id, name) => ({ kind: 'alias', aliasId: id, aliasName: name });
  const FV = [
    { id: 'gx', name: 'color/x', collectionId: 'g', type: 'COLOR', values: { gl: C('#ffffff'), gd: C('#111111') }, scopes: [], description: '' },
    { id: 'px', name: 'color/p', collectionId: 'p', type: 'COLOR', values: { pm: C('#2e90fa') }, scopes: [], description: '' },
    { id: 'n4', name: 'space/4', collectionId: 'p', type: 'FLOAT', values: { pm: { kind: 'number', text: '16' } }, scopes: ['GAP'], description: '' },
    { id: 'fl', name: 'flag/beta', collectionId: 'p', type: 'BOOLEAN', values: { pm: { kind: 'bool', text: 'true' } }, scopes: [], description: '' },
    { id: 'nx', name: 'size/x', collectionId: 'p', type: 'FLOAT', values: { pm: { kind: 'number', text: '8' } }, scopes: [], description: '' },
    { id: 'sa', name: 'color/bg/a', collectionId: 's', type: 'COLOR', values: { sl: A('gx', 'color/x'), sd: A('gx', 'color/x'), sh: A('px', 'color/p') }, scopes: [], description: '' },
    { id: 'sb', name: 'color/bgx/b', collectionId: 's', type: 'COLOR', values: { sl: C('#aaaaaa'), sd: C('#bbbbbb'), sh: C('#cccccc') }, scopes: [], description: '' },
    { id: 'sc', name: 'color/bg/deep/c', collectionId: 's', type: 'COLOR', values: { sl: C('#010101'), sd: C('#020202'), sh: C('#030303') }, scopes: [], description: '' },
    { id: 'ba', name: 'color/brand', collectionId: 'b', type: 'COLOR', values: { b1: A('gx', 'color/x'), b2: A('gx', 'color/x'), b3: A('gx', 'color/x'), b4: A('gx', 'color/x') }, scopes: [], description: '' },
  ];
  const p = await open(560, 'variables');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: FC, vars: FV });
  await p.click('#varSide [data-key="side:col:s"]');
  await p.waitForTimeout(30);
  // 열 폭 — 3모드(W 392 → 이름 112 · 값 93.3, 스크롤 없음)
  const w3 = await p.evaluate(() => { const r = document.querySelector('#varTree .vf-r'); const W = (e) => Math.round(e.getBoundingClientRect().width * 10) / 10; return { W: document.getElementById('varTree').clientWidth, n: W(r.querySelector('.vf-n')), v: W(r.querySelector('.vf-v')), scroll: document.querySelector('#varTree .vf-tbl').classList.contains('scroll') }; });
  check('V-F1 3모드 — 이름 112 · 값 (W − 112) ÷ 3 · 가로 스크롤 없음', w3.n === 112 && Math.abs(w3.v - (w3.W - 112) / 3) < 0.6 && !w3.scroll, JSON.stringify(w3));
  // 따라가기 모드 — Dark 열 → 대상의 Dark · 다른 컬렉션에 같은 이름 모드가 없으면 기본
  const swOf = (key) => p.$eval(`[data-key="${key}"] .vf-sw`, (e) => getComputedStyle(e).backgroundColor);
  check('V-F1 따라가기 모드 — Light 열 #ffffff · Dark 열 #111111 · HC 열(같은 이름 없음) Prim 기본 #2e90fa', (await swOf('m:sl|sa')) === 'rgb(255, 255, 255)' && (await swOf('m:sd|sa')) === 'rgb(17, 17, 17)' && (await swOf('m:sh|sa')) === 'rgb(46, 144, 250)', JSON.stringify([await swOf('m:sl|sa'), await swOf('m:sd|sa'), await swOf('m:sh|sa')]));
  // 그룹 거름 — 마디 단위(color/bg는 color/bgx를 들이지 않음) · 안쪽 단 함께 펴짐 · 바로 든 변수 없는 중간 단은 머리 없음
  await p.click('#varSide [data-key="side:grp:s|color"]');
  await p.waitForTimeout(20);
  check('V-F1 그룹 "color" 고름 — 펴짐(aria-expanded) · 중간 단 color는 표에 머리 없음', (await p.getAttribute('#varSide [data-key="side:grp:s|color"]', 'aria-expanded')) === 'true' && JSON.stringify(await treeShape(p)) === JSON.stringify(['[color/bg]', 'a|@color/x|@color/x|@color/p', '[color/bg/deep]', 'c|010101|020202|030303', '[color/bgx]', 'b|AAAAAA|BBBBBB|CCCCCC']), JSON.stringify(await treeShape(p)));
  await p.click('#varSide [data-key="side:grp:s|color/bg"]');
  await p.waitForTimeout(20);
  check('V-F1 그룹 "color/bg" — 마디 단위(color/bgx 빠짐) · 아래 단(deep) 포함', JSON.stringify(await treeShape(p)) === JSON.stringify(['[color/bg]', 'a|@color/x|@color/x|@color/p', '[color/bg/deep]', 'c|010101|020202|030303']), JSON.stringify(await treeShape(p)));
  // 컬렉션을 바꾸면 "모든 변수"(VF-P2) · VF-P1 · 다시 고르면 안쪽 펼침 되살아남
  await p.click('#varSide [data-key="side:col:g"]');
  await p.waitForTimeout(20);
  check('V-F1 컬렉션 바꿈 → "모든 변수" · 앞 컬렉션 접힘(VF-P1)', (await sideAria(p)) === 'side:all:g' && (await p.getAttribute('#varSide [data-key="side:col:s"]', 'aria-expanded')) === 'false');
  await p.click('#varSide [data-key="side:col:s"]');
  await p.waitForTimeout(20);
  check('V-F1 다시 고름 → 그룹은 "모든 변수"(VF-P2) · 안쪽 펼침(color) 되살아남', (await sideAria(p)) === 'side:all:s' && (await p.getAttribute('#varSide [data-key="side:grp:s|color"]', 'aria-expanded')) === 'true');
  // [▸] 누름 = 펴고 접기만(고르지 않음)
  await p.click('#varSide [data-key="side:grp:s|color"] .vs-chev');
  await p.waitForTimeout(20);
  check('V-F1 [▸/▾] 누름 = 접기만 · 고른 줄 그대로', (await p.getAttribute('#varSide [data-key="side:grp:s|color"]', 'aria-expanded')) === 'false' && (await sideAria(p)) === 'side:all:s');
  // 4모드 — 88씩 가로 스크롤 · 이름 칸 고정 · 열 머리가 따라감
  await p.click('#varSide [data-key="side:col:b"]');
  await p.waitForTimeout(30);
  const sc = await p.evaluate(async () => {
    const main = document.querySelector('.vl-main'); const body = document.querySelector('#varTree .vf-body');
    const hv = document.querySelector('#varTree .vf-head .vf-v'); const v = document.querySelector('#varTree .vf-r .vf-v');
    const hv0 = hv.getBoundingClientRect().left; const v0 = v.getBoundingClientRect().left;
    main.scrollLeft = 50; main.dispatchEvent(new Event('scroll'));
    await new Promise((r) => requestAnimationFrame(r));
    const n = document.querySelector('#varTree .vf-r .vf-n'); const hn = document.querySelector('#varTree .vf-head .vf-n');
    const mL = main.getBoundingClientRect().left;
    return { scroll: document.querySelector('#varTree .vf-tbl').classList.contains('scroll'), v: Math.round(v.getBoundingClientRect().width), left: main.scrollLeft, hd: Math.round(hv0 - hv.getBoundingClientRect().left), vd: Math.round(v0 - v.getBoundingClientRect().left), nPos: getComputedStyle(n).position, nX: Math.round(n.getBoundingClientRect().left - mL), hnX: Math.round(hn.getBoundingClientRect().left - mL), tf: getComputedStyle(document.querySelector('#varTree .vf-head .vf-ms')).transform, over: main.scrollWidth > main.clientWidth, bodyOver: body.scrollWidth > body.clientWidth, hs: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  check('V-F1 · B.98 VB-D7 4모드 — 값 88 · 표 상자(.vl-main)가 가로 스크롤 · 머리 · 몸통이 함께 50 움직임(translateX 없음) · 이름 칸(머리 · 줄) 왼쪽 붙음 · 몸통 넘침 없음 · 페이지 가로 스크롤 0', sc.scroll && sc.v === 88 && sc.left === 50 && sc.hd === 50 && sc.vd === 50 && sc.tf === 'none' && sc.nPos === 'sticky' && sc.nX === 0 && sc.hnX === 0 && sc.over && !sc.bodyOver && sc.hs === 0, JSON.stringify(sc));
  // 칸 편집 창 — Prim(1모드)에서
  await p.click('#varSide [data-key="side:col:p"]');
  await p.waitForTimeout(30);
  await recv(p, { ...sel(1, 0), scanned: 4, ids: ['n1'] });
  await p.waitForTimeout(450);
  await p.click('[data-key="m:pm|nx"]');
  await p.waitForTimeout(80);
  const ced = await p.evaluate(() => { const b = document.querySelector('.vf-ced'); return b && { role: b.getAttribute('role'), modal: b.getAttribute('aria-modal'), label: b.getAttribute('aria-label'), w: Math.round(b.getBoundingClientRect().width), focus: document.activeElement?.tagName, val: document.activeElement?.value, editing: document.querySelector('[data-key="m:pm|nx"]').classList.contains('editing') }; });
  check('V-F1 값 칸 클릭 → 칸 편집 창(dialog · aria-modal false · "{전체 이름} · {모드}" · 폭 260) · 처음 포커스 글 칸', ced?.role === 'dialog' && ced.modal === 'false' && ced.label === 'size/x · Mode 1' && ced.w === 260 && ced.focus === 'INPUT' && ced.val === '8' && ced.editing, JSON.stringify(ced));
  await p.keyboard.press('Escape');
  check('V-F1 Esc — 고치지 않고 닫음 · 포커스 그 값 칸 · 보낸 것 없음', (await p.$('.vf-ced')) === null && (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'm:pm|nx' && (await sent(p, 'UPDATE_VARIABLE')).length === 0);
  await p.keyboard.press('F2');
  await p.waitForTimeout(80);
  check('V-F1 F2 → 칸 편집 창', (await p.$('.vf-ced')) !== null);
  await p.fill('.vf-ced input', 'zz');
  await p.keyboard.press('Enter');
  check('V-F1 입력 오류 + Enter → 창 지킴 · 알림 줄 "숫자를 적어 주세요"', (await p.$('.vf-ced')) !== null && (await p.textContent('.vf-ced .ed-ferr')) === 'Enter a number' && (await sent(p, 'UPDATE_VARIABLE')).length === 0);
  await p.mouse.click(30, 480);
  check('V-F1 입력 오류 + 바깥 누름 → 버리고 닫음', (await p.$('.vf-ced')) === null && (await sent(p, 'UPDATE_VARIABLE')).length === 0);
  await p.click('[data-key="m:pm|nx"]');
  await p.waitForTimeout(80);
  await p.fill('.vf-ced input', '9');
  await p.keyboard.press('Enter');
  const up = (await sent(p, 'UPDATE_VARIABLE')).at(-1);
  check('V-F1 Enter 저장 → UPDATE_VARIABLE 한 모드 · base · 창 바로 닫힘', up?.id === 'nx' && JSON.stringify(up.values) === JSON.stringify({ pm: { kind: 'number', value: 9 } }) && JSON.stringify(up.base) === JSON.stringify({ name: 'size/x', values: { pm: { kind: 'number', text: '8' } } }) && !('name' in up) && (await p.$('.vf-ced')) === null, JSON.stringify(up));
  const busy = await p.$eval('[data-key="m:pm|nx"]', (e) => ({ busy: e.getAttribute('aria-busy'), cls: e.classList.contains('saving'), tx: e.querySelector('.vf-pv').textContent }));
  check('V-F1 저장 중 칸 — 보낸 값으로 그림 · aria-busy · saving', busy.busy === 'true' && busy.cls && busy.tx === '9', JSON.stringify(busy));
  await p.click('.vf-n[data-id="n4"]');
  check('V-F1 저장 중 — 연결(이름 칸 클릭)은 쓰기 잠금(Toast · 요청 없음)', (await sent(p, 'APPLY_VARIABLE')).length === 0 && (await toastText(p)).includes('Wait for “Edit” to finish'), await toastText(p));
  await p.click('[data-key="m:pm|n4"]');
  await p.waitForTimeout(80);
  check('V-F1 저장 중 — 다른 칸 편집 열리지 않음(잠금)', (await p.$('.vf-ced')) === null);
  // 다른 이유로 온 표 — 그 칸은 보낸 값 그대로
  await recv(p, { type: 'VAR_TABLE', collections: FC, vars: FV.map((v) => (v.id === 'n4' ? { ...v, values: { pm: { kind: 'number', text: '17' } } } : v)) });
  await p.waitForTimeout(30);
  check('V-F1 저장 중 다른 표가 와도 그 칸은 보낸 값', (await p.textContent('[data-key="m:pm|nx"] .vf-pv')) === '9' && (await p.textContent('[data-key="m:pm|n4"] .vf-pv')) === '17');
  const gvt0 = (await sent(p, 'GET_VAR_TABLE')).length;
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: up.reqId, ok: true, applied: ['pm'] });
  await p.waitForTimeout(30);
  const ok1 = await p.$eval('[data-key="m:pm|nx"]', (e) => ({ busy: e.getAttribute('aria-busy'), tx: e.querySelector('.vf-pv').textContent }));
  check('V-F1 성공 — 받아 둔 표를 고쳐 바로 끝(보통 모습 · 새 값) · 표 다시 읽음 · Toast 없음', ok1.busy === null && ok1.tx === '9' && (await sent(p, 'GET_VAR_TABLE')).length === gvt0 + 1, JSON.stringify(ok1));
  // 바로 다시 열어 저장 — base는 고친 값(충돌 없음)
  await p.click('[data-key="m:pm|nx"]');
  await p.waitForTimeout(80);
  check('V-F1 성공 뒤 바로 다시 열면 처음 값 = 고친 값', (await p.inputValue('.vf-ced input')) === '9');
  await p.fill('.vf-ced input', '10');
  await p.keyboard.press('Enter');
  const up2 = (await sent(p, 'UPDATE_VARIABLE')).at(-1);
  check('V-F1 다시 저장 base = 고친 값(tableCell 모양)', JSON.stringify(up2.base.values) === JSON.stringify({ pm: { kind: 'number', text: '9' } }), JSON.stringify(up2.base));
  // 충돌 → error Toast · 처음 값으로
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: up2.reqId, ok: false, applied: [], error: { code: 'conflict' } });
  await p.waitForTimeout(30);
  check('V-F1 충돌 → "size/x · Mode 1 — 다른 곳에서 바뀌어 저장하지 않았어요" · 칸은 받아 둔 표 값', (await toastText(p)) === 'size/x · Mode 1 — changed elsewhere, not saved' && (await p.textContent('[data-key="m:pm|nx"] .vf-pv')) === '9', await toastText(p));
  // 실패(사유) · ERROR · 시간 초과
  await p.click('[data-key="m:pm|nx"]');
  await p.waitForTimeout(80);
  await p.fill('.vf-ced input', '11');
  await p.keyboard.press('Enter');
  const up3 = (await sent(p, 'UPDATE_VARIABLE')).at(-1);
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: up3.reqId, ok: false, applied: [], error: { code: 'value', modeId: 'pm', message: 'bad' } });
  await p.waitForTimeout(30);
  check('V-F1 실패(사유) → "size/x · Mode 1 값을 저장하지 못했어요 — bad"', (await toastText(p)) === 'Couldn\'t save size/x · Mode 1 — bad', await toastText(p));
  await p.click('[data-key="m:pm|nx"]');
  await p.waitForTimeout(80);
  await p.fill('.vf-ced input', '12');
  await p.keyboard.press('Enter');
  const up4 = (await sent(p, 'UPDATE_VARIABLE')).at(-1);
  await recv(p, { type: 'ERROR', op: 'UPDATE_VARIABLE', reqId: up4.reqId, message: 'x' });
  await p.waitForTimeout(30);
  check('V-F1 ERROR → warning "… — 저장됐는지 알 수 없어요 · 표를 확인해 주세요" · 잠금 풀림', (await toastText(p)) === 'size/x · Mode 1 — may not have saved, check it' && (await p.$eval('[data-key="m:pm|nx"]', (e) => e.getAttribute('aria-busy'))) === null, await toastText(p));
  // 참거짓 — 스위치 바꿈 = 바로 저장
  await p.click('[data-key="m:pm|fl"]');
  await p.waitForTimeout(80);
  check('V-F1 참거짓 — 처음 포커스 스위치', (await p.evaluate(() => document.activeElement?.getAttribute('role'))) === 'switch');
  await p.keyboard.press(' ');
  const up5 = (await sent(p, 'UPDATE_VARIABLE')).at(-1);
  check('V-F1 참거짓 스위치 → 바로 저장 · 창 닫힘', up5.id === 'fl' && up5.values.pm?.value === false && (await p.$('.vf-ced')) === null, JSON.stringify(up5));
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: up5.reqId, ok: true, applied: ['pm'] });
  await p.waitForTimeout(30);
  // 바깥 누름 — 저장 시도 뒤 닫고 그 누름은 먹음(이름 칸 연결 안 됨)
  await p.click('[data-key="m:pm|n4"]');
  await p.waitForTimeout(80);
  check('V-F1 숫자 칸 편집 창 — 글 칸 "17"', (await p.inputValue('.vf-ced input')) === '17');
  await p.fill('.vf-ced input', '20');
  const nApply = (await sent(p, 'APPLY_VARIABLE')).length;
  await p.click('.vf-n[data-id="px"]');
  await p.waitForTimeout(40);
  const up6 = (await sent(p, 'UPDATE_VARIABLE')).at(-1);
  check('V-F1 바깥 누름 → 저장 · 그 누름은 먹음(연결 없음)', up6.id === 'n4' && up6.values.pm?.value === 20 && (await sent(p, 'APPLY_VARIABLE')).length === nApply && (await p.$('.vf-ced')) === null, JSON.stringify(up6));
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: up6.reqId, ok: true, applied: ['pm'] });
  await p.waitForTimeout(30);
  // 고르개 — 창 안 아래로(덮지 않음) · Esc는 고르개 먼저
  await p.click('[data-key="m:pm|nx"]');
  await p.waitForTimeout(80);
  await p.click('.vf-ced .ed-dd');
  await p.waitForTimeout(30);
  const pk = await p.evaluate(() => { const l = document.querySelector('.vf-ced .ed-picker'); return l && { pos: getComputedStyle(l).position, inBox: !!l.closest('.vf-ced'), focus: document.activeElement?.classList.contains('ed-psearch') }; });
  check('V-F1 고르개 — 창 안 아래로(position static) · 검색 칸 포커스', pk?.pos === 'static' && pk.inBox && pk.focus, JSON.stringify(pk));
  await p.keyboard.press('Escape');
  check('V-F1 고르개 Esc → 고르개만 닫음 · 포커스 [▾]', (await p.$('.vf-ced')) !== null && (await p.$('.vf-ced .ed-picker')) === null && (await p.evaluate(() => document.activeElement?.classList.contains('ed-dd'))));
  // 열린 동안 표 다시 그리기 미룸 → 닫힐 때 그림
  await recv(p, { type: 'VAR_TABLE', collections: FC, vars: FV.map((v) => (v.id === 'n4' ? { ...v, values: { pm: { kind: 'number', text: '21' } } } : v)) });
  await p.waitForTimeout(30);
  const held = (await p.$('.vf-ced')) !== null && (await p.textContent('[data-key="m:pm|n4"] .vf-pv')) === '20';
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  check('V-F1 열린 동안 VAR_TABLE 미룸 · 닫힌 뒤 그림', held && (await p.textContent('[data-key="m:pm|n4"] .vf-pv')) === '21');
  // 탭 바꿈 · 최소화 — 고치지 않고 닫음
  await p.click('[data-key="m:pm|nx"]');
  await p.waitForTimeout(80);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(30);
  check('V-F1 탭 바꿈 → 칸 편집 창 닫힘(저장 없음)', (await p.$('.vf-ced')) === null);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  // Enter = 상세 · Space = 연결(값 칸에서도 지금 뜻)
  await p.focus('[data-key="m:pm|n4"]');
  await p.keyboard.press(' ');
  check('V-F1 값 칸 Space → 연결', (await sent(p, 'APPLY_VARIABLE')).at(-1)?.id === 'n4');
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: (await sent(p, 'APPLY_VARIABLE')).at(-1).reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'space/4' });
  await p.focus('[data-key="m:pm|n4"]');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(40);
  check('V-F1 값 칸 Enter → 상세', (await p.$('.modal')) !== null);
  await p.keyboard.press('Escape');
  // 색 고르개(VF-D11–VF-D13) — 사용자 지정 · 변수 탭 · 바로 저장 이어 보내기
  const ups = async () => sent(p, 'UPDATE_VARIABLE');
  const okUp = async (u) => { await recv(p, { type: 'VARIABLE_UPDATED', reqId: u.reqId, ok: true, applied: [Object.keys(u.values)[0]] }); await p.waitForTimeout(30); };
  await p.click('[data-key="m:pm|px"]');
  await p.waitForTimeout(80);
  const cp0 = await p.evaluate(() => { const b = document.querySelector('.vf-ced.vf-cp'); return b && { w: Math.round(b.getBoundingClientRect().width), tab: b.querySelector('[role="tab"][aria-selected="true"]')?.dataset.tab, hex: b.querySelector('.vf-cp-in input').value, a: b.querySelector('.vf-cp-in input.pct').value, focus: document.activeElement === b.querySelector('.vf-cp-in input'), sv: b.querySelector('.vf-cp-sv').getAttribute('role'), svText: b.querySelector('.vf-cp-sv').getAttribute('aria-valuetext') }; });
  check('V-F1 색 칸 → 색 고르개(폭 240 · [사용자 지정] · Hex "2E90FA" · 100% · 처음 포커스 Hex · 색 면 slider)', cp0?.w === 240 && cp0.tab === 'custom' && cp0.hex === '2E90FA' && cp0.a === '100' && cp0.focus && cp0.sv === 'slider' && /^Saturation \d+% · brightness \d+%$/.test(cp0.svText), JSON.stringify(cp0));
  const n0 = (await ups()).length;
  await p.focus('.vf-cp-al');
  await p.keyboard.press('ArrowLeft');
  const u1 = (await ups()).at(-1);
  check('V-F1 투명도 ← → 바로 저장(창 열린 채) · hex 그대로', (await ups()).length === n0 + 1 && u1.values.pm.hex === '#2E90FA' && u1.values.pm.alpha === 0.99 && (await p.$('.vf-cp')) !== null, JSON.stringify(u1));
  const live1 = await p.$eval('[data-key="m:pm|px"]', (e) => ({ busy: e.getAttribute('aria-busy'), tx: e.querySelector('.vf-pv').textContent }));
  check('V-F1 창이 열린 동안 표 칸은 바로 새 값(흐림 없음)', live1.busy === null && live1.tx === '2E90FA 99%', JSON.stringify(live1));
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('ArrowLeft');
  check('V-F1 저장 중 — 더 바꿔도 한 번에 하나(기다리는 값)', (await ups()).length === n0 + 1);
  await okUp(u1);
  const u2 = (await ups()).at(-1);
  check('V-F1 성공 → 같은 순간 마지막 값만 이어 보냄 · base = 이 창의 마지막 성공(252/255)', (await ups()).length === n0 + 2 && u2.values.pm.alpha === 0.97 && u2.base.values.pm.alpha === 252 / 255, JSON.stringify(u2));
  const gvtC = (await sent(p, 'GET_VAR_TABLE')).length;
  await okUp(u2);
  check('V-F1 이어 보내기가 끝나면 표 다시 읽기 한 번', (await sent(p, 'GET_VAR_TABLE')).length === gvtC + 1 && (await ups()).length === n0 + 2);
  await p.fill('.vf-cp-in input:not(.pct)', '1111110D');
  await p.keyboard.press('Enter');
  const u3 = (await ups()).at(-1);
  check('V-F1 Hex 8자리 → 색 + 투명도로 나눔(#111111 · 5%)', u3.values.pm.hex === '#111111' && u3.values.pm.alpha === 0.05 && (await p.inputValue('.vf-cp-in input.pct')) === '5', JSON.stringify(u3));
  await okUp(u3);
  await p.fill('.vf-cp-in input:not(.pct)', 'zz');
  await p.keyboard.press('Enter');
  check('V-F1 Hex 틀림 → 되돌림 · 저장 없음', (await p.inputValue('.vf-cp-in input:not(.pct)')) === '111111' && (await ups()).length === n0 + 3);
  await p.click('.vf-cp [role="tab"][data-tab="vars"]');
  await p.waitForTimeout(30);
  check('V-F1 [변수] 탭 — 별칭 고르개(검색 칸) · "값으로 적기" 없음 · 몸통 고르개 테두리 · 그림자 없음', (await p.$('.vf-cp .ed-psearch')) !== null && (await p.$('.vf-cp .ed-raw')) === null && (await p.$eval('.vf-cp .ed-picker', (e) => getComputedStyle(e).boxShadow)) === 'none');
  const cpo = await p.$$eval('.vf-cp [role="option"]', (e) => e.map((x) => x.title));
  check('V-F1 Global(Prim) 색 칸 [변수] 탭 — 모든 컬렉션 후보(VF-D15) · 다른 Global(color/x) 먼저 · 순환(color/bg/a → color/p) 제외 · 안내 줄 없음', cpo[0] === 'color/x' && ['color/bgx/b', 'color/bg/deep/c', 'color/brand'].every((n) => cpo.includes(n)) && !cpo.includes('color/bg/a') && !cpo.includes('color/p') && (await p.$$('.vf-cp .ed-pnote')).length === 0, JSON.stringify(cpo));
  await p.keyboard.press('Escape');
  check('V-F1 [변수] 탭 Esc → 창 닫힘 · 되돌리지 않음 · 포커스 값 칸', (await p.$('.vf-cp')) === null && (await ups()).length === n0 + 3 && (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'm:pm|px');
  // 닫혀도 기다리던 값은 감
  await p.click('[data-key="m:pm|px"]');
  await p.waitForTimeout(80);
  await p.focus('.vf-cp-al');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowRight');
  const u4 = (await ups()).at(-1);
  await p.keyboard.press('Escape');
  check('V-F1 닫은 뒤 그 칸은 저장 중 모습(기다리는 값)', (await p.$eval('[data-key="m:pm|px"]', (e) => [e.getAttribute('aria-busy'), e.querySelector('.vf-pv').textContent].join('|'))) === 'true|111111 7%');
  await okUp(u4);
  const u5 = (await ups()).at(-1);
  check('V-F1 닫혀도 기다리던 마지막 값을 이어 보냄', u5 !== u4 && u5.reqId !== u4.reqId && u5.values.pm.alpha === 0.07, JSON.stringify(u5));
  await okUp(u5);
  // 실패 → 창 닫힘 · Toast
  await p.click('[data-key="m:pm|px"]');
  await p.waitForTimeout(80);
  await p.focus('.vf-cp-sv');
  await p.keyboard.press('End');
  const u6 = (await ups()).at(-1);
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u6.reqId, ok: false, applied: [], error: { code: 'conflict' } });
  await p.waitForTimeout(30);
  check('V-F1 색 고르개 저장 실패 → 창 닫힘 · 충돌 Toast', (await p.$('.vf-cp')) === null && (await toastText(p)) === 'color/p · Mode 1 — changed elsewhere, not saved', await toastText(p));
  // Semantic 별칭 칸 → [변수] 탭으로 열림
  await p.click('#varSide [data-key="side:col:s"]');
  await p.waitForTimeout(30);
  await p.click('[data-key="m:sl|sa"]');
  await p.waitForTimeout(80);
  check('V-F1 별칭 칸 → [변수] 탭으로 열림 · 검색 칸 포커스', (await p.$eval('.vf-cp [role="tab"][aria-selected="true"]', (e) => e.dataset.tab)) === 'vars' && (await p.evaluate(() => document.activeElement?.classList.contains('ed-psearch'))));
  await p.keyboard.press('Escape');
  await p.click('#varSide [data-key="side:col:p"]');
  await p.waitForTimeout(30);
  check('V-F1 카드 안 카드 0(표 · 사이드바 트리)', (await nestedCards(p)).length === 0, JSON.stringify(await nestedCards(p)));
  await p.close();
}

/* ---------- 32 트리 3화면 변수 목록 모양(IA v4 §2.7 "변수 목록 모양 — TR 뒤" · B.31 · TR-D1–TR-D17 · TR-P4–TR-P23) ---------- */
/** 트리 줄 재기 — x는 트리 왼쪽 끝 기준. */
const trGeo = (p, sel) => p.$eval(sel, (T) => {
  const tl = T.getBoundingClientRect().left;
  const r = (n) => Math.round(n * 10) / 10;
  const probe = (v) => { const d = document.createElement('i'); d.style.color = `var(${v})`; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
  const rows = [...T.querySelectorAll(':scope > .tr[data-tkey]')].map((e) => {
    const cs = getComputedStyle(e); const b = e.getBoundingClientRect();
    const lt = e.querySelector(':scope > .tr-lt'); const ch = e.querySelector(':scope > .vchip'); const al = ch?.querySelector('.al'); const vl = ch?.querySelector('.vl');
    const tag = e.querySelector(':scope > .tr-tag, :scope > .bv-new'); const sw = e.querySelector(':scope > .bv-switch'); const ld = e.querySelector(':scope > .tr-lead'); const car = e.querySelector(':scope > .tr-car');
    const nm = e.querySelector(':scope > .tr-name');
    return {
      k: e.dataset.tkey, head: e.classList.contains('tr-head'), off: e.classList.contains('off'), h: r(b.height), mt: cs.marginTop, mb: cs.marginBottom, bb: cs.borderBottomWidth, bt: cs.borderTopWidth, bg: cs.backgroundColor, right: r(b.right - tl),
      txt: e.textContent, car: car?.textContent ?? null, carX: car ? r(car.getBoundingClientRect().left - tl) : null,
      nmX: nm ? r(nm.getBoundingClientRect().left - tl) : null, nmFs: nm ? getComputedStyle(nm).fontSize : null, nmFw: nm ? getComputedStyle(nm).fontWeight : null, nmC: nm ? getComputedStyle(nm).color : null,
      ltX: lt ? r(lt.getBoundingClientRect().left - tl) : null, ltW: lt ? r(lt.getBoundingClientRect().width) : null, ltCut: lt ? lt.scrollWidth > lt.clientWidth + 1 : null, ltTitle: lt?.getAttribute('title') ?? null, ltText: lt?.textContent ?? null,
      ltC: lt ? getComputedStyle(lt).color : null, ltFw: lt ? getComputedStyle(lt).fontWeight : null, ltDeco: lt ? getComputedStyle(lt).textDecorationLine : null,
      chX: ch ? r(ch.getBoundingClientRect().left - tl) : null, chR: ch ? r(ch.getBoundingClientRect().right - tl) : null, chTitle: ch?.getAttribute('title') ?? null,
      al: al?.textContent ?? null, alW: al ? r(al.getBoundingClientRect().width) : null, alCut: al ? al.scrollWidth > al.clientWidth + 1 : null, alTitle: al?.getAttribute('title') ?? null, alC: al ? getComputedStyle(al).color : null, alArrowHidden: al ? al.firstElementChild?.getAttribute('aria-hidden') === 'true' : null,
      vl: vl?.textContent ?? null, vlX: vl ? r(vl.getBoundingClientRect().left - tl) : null, vlBg: vl ? getComputedStyle(vl).backgroundColor : null, vlC: vl ? getComputedStyle(vl).color : null,
      tagX: tag ? r(tag.getBoundingClientRect().left - tl) : null, tagR: tag ? r(tag.getBoundingClientRect().right - tl) : null, tagTitle: tag?.getAttribute('title') ?? null,
      swX: sw ? r(sw.getBoundingClientRect().left - tl) : null, swR: sw ? r(sw.getBoundingClientRect().right - tl) : null, swAria: sw?.getAttribute('aria-label') ?? null,
      ld: ld ? { t: ld.dataset.mk === 'hash' && ld.querySelector('svg.ds-ic') ? '#svg' : ld.textContent, sw: ld.classList.contains('vr-sw'), ck: ld.classList.contains('ck'), w: r(ld.getBoundingClientRect().width), x: r(ld.getBoundingClientRect().left - tl), bw: getComputedStyle(ld).borderTopWidth, bc: getComputedStyle(ld).borderTopColor, f: getComputedStyle(ld).filter, o: getComputedStyle(ld).opacity } : null,
      bgPos: e.style.backgroundPosition, bgSize: e.style.backgroundSize,
    };
  });
  return { rows, w: r(T.getBoundingClientRect().width), vlike: T.classList.contains('vlike'), hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth || T.scrollWidth > T.clientWidth,
    text: probe('--color-text-primary'), text2: probe('--color-text-secondary'), muted: probe('--color-text-tertiary'), line: probe('--swatch-border') };
});
const tipWait = (p) => p.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
{
  const p = await open(560, 'select');
  await p.setViewportSize({ width: 560, height: 1400 });
  await openSel(p);
  const tc = (nodeId, field, variableId, variableName, v, resolvedType, extra = {}) => ({ nodeId, field, currentValue: v, variableId, variableName, tier: 2, variableValue: v, resolvedType, ...extra });
  const cands = [];
  for (let i = 0; i < 10000; i++) cands.push(tc('b' + i, 'fills', 'bgd', 'color/background/default', '#FFFFFF', 'COLOR', { index: 0 }));
  cands.push(tc('h1', 'fills', 'new:color/brand/primary-hover', 'color/brand/primary-hover', '#1570EF', 'COLOR', { index: 0, newRole: { name: 'color/brand/primary-hover', globalId: 'g0', scopes: [] }, newRoleGlobalName: 'color/blue/600' }));
  cands.push(tc('h2', 'fills', 'trn', 'color/overlay/scrim', '#000000', 'COLOR', { index: 0, variableAlpha: 0.5 }));
  cands.push(tc('n1', 'paddingLeft', 'ci', 'spacing/card/inset', '8', 'FLOAT'), tc('n2', 'paddingLeft', 'ci', 'spacing/card/inset', '8', 'FLOAT'), tc('n1', 'itemSpacing', 'cg', 'spacing/card/gap', '16', 'FLOAT'));
  cands.push(tc('n1', 'paddingTop', 'lg', 'spacing/a-very-long-semantic-variable-name/for-truncation-check/inset', '24', 'FLOAT'));
  cands.push(tc('n1', 'topLeftRadius', 'rc', 'radius/card', '8', 'FLOAT'));
  cands.push(tc('n3', 'opacity', 'op', 'opacity/label', 'half', 'STRING'), tc('n4', 'visible', 'vb', 'flag/visible', 'true', 'BOOLEAN'));
  await found(p, { candidates: cands, bound: cands.length, skipped: 6, reasons: { fraction: 2, 'size-fraction': 1, 'space-between': 2, 'hug-fill': 1 } }, [{ styleId: 'S:h2', name: 'Heading/H2', nodeIds: ['x1', 'x2'] }]);
  await p.click('[data-k="todo-link"]');
  await p.waitForTimeout(100);
  await p.click('#bindTree [data-tkey="cg|gap"] > .bv-switch');
  await p.click('#bindTree [data-tkey="kind:radius"] > .tr-car');
  await p.mouse.move(1, 1);
  await tipWait(p);
  let g = await trGeo(p, '#bindTree');
  const R = Object.fromEntries(g.rows.map((x) => [x.k, x]));
  const rows = g.rows.filter((x) => !x.head); const heads = g.rows.filter((x) => x.head);
  check('32 연결 트리 .vlike · 줄 · 머리 높이 32 · 아래 테두리 0 · 배경 투명(마우스 올림 아님)', g.vlike && g.rows.every((x) => x.h === 32 && x.bb === '0px' && x.bg === 'rgba(0, 0, 0, 0)'), JSON.stringify(g.rows.map((x) => [x.k, x.h, x.bb, x.bg])));
  check('32 머리 — 위 1px 선(첫 머리 0) · 이름 12px 700(DK-D4) --text-2 · ▾/▸ · 이름 x 22(▾ 칸 8)', heads.every((x, i) => x.bt === (i === 0 ? '0px' : '1px') && x.nmFs === '12px' && x.nmFw === '700' && x.nmC === g.text2 && x.carX === 8 && x.nmX === 22) && R['kind:gap'].car === '▾' && R['kind:radius'].car === '▸', JSON.stringify(heads.map((x) => [x.k, x.bt, x.nmFs, x.nmFw, x.nmC, x.car, x.carX, x.nmX])));
  const swRs = [...new Set(g.rows.map((x) => x.swR).filter((x) => x != null))];
  check('32 머리 스위치 x = 줄 스위치 x(오른쪽 여백 8 — 줄 끝)', swRs.length === 1 && swRs[0] === g.w - 8, JSON.stringify([swRs, g.w]));
  const gapRows = g.rows.slice(g.rows.findIndex((x) => x.k === 'kind:gap') + 1, g.rows.findIndex((x) => x.k === 'kind:radius'));
  check('32 그룹 여백 — 펼친 머리 아래 첫 줄 위 4 · 마지막 줄 아래 16 · 접힌 머리 아래 0', gapRows[0].mt === '4px' && gapRows.at(-1).mb === '16px' && gapRows.slice(0, -1).every((x) => x.mb === '0px') && R['kind:radius'].mb === '0px' && R['kind:color'].mt === '0px', JSON.stringify(gapRows.map((x) => [x.k, x.mt, x.mb])));
  check('32 칩 시작 x 104 — 모든 줄(N 배지 · 넘치는 왼쪽 글 줄 포함, TR-D5 · TR-D16) · 왼쪽 글 x 40 · 폭 56', rows.every((x) => x.chX === 104 && x.ltX === 40 && x.ltW === 56), JSON.stringify(rows.map((x) => [x.k, x.chX, x.ltX, x.ltW])));
  const bd = R['bgd|color'];
  check('32 "10000곳" — 왼쪽 글 말줄임 · title "10000곳" · 줄 글에 전체 개수 · 칩 x 그대로(TR-D11 · TR-D16 — 999곳까지 다 보임)', bd.ltCut && bd.ltTitle === '10000 spots' && bd.txt.includes('10000 spots') && bd.chX === 104, JSON.stringify(bd));
  check('32 "2곳" 잘리지 않음 → title 없음', R['ci|gap'].ltCut === false && R['ci|gap'].ltTitle === null);
  const nr = R['new:color/brand/primary-hover|color'];
  check('32 N 배지 — 칩 끝 + 4 · 툴팁 = 배지 title · 칩 title 없음(TR-D9 · TR-P12)', nr.tagX === nr.chR + 4 && nr.tagTitle === 'Alias of color/blue/600' && nr.chTitle === null, JSON.stringify(nr));
  check('32 태그 · 배지와 스위치 사이 ≥ 8(TR-P22)', rows.filter((x) => x.tagR != null && x.swX != null).every((x) => x.swX - x.tagR >= 8));
  check('32 옅은 칸 = "→ {전체 이름}"("→"는 aria-hidden) · 짙은 칸 = 값 글', R['ci|gap'].al === '→ spacing/card/inset' && R['ci|gap'].alArrowHidden && R['ci|gap'].vl === '8' && bd.vl === '#FFFFFF' && R['trn|color'].vl === '#000000 50%');
  check('32 칩 너비 = 글 길이(넉넉한 줄 — 스위치까지 늘지 않음 · 옅은 칸 잘림 없음)', !R['ci|gap'].alCut && R['ci|gap'].chR < R['ci|gap'].swX - 100, JSON.stringify(R['ci|gap']));
  const lg = R['lg|gap'];
  check('32 긴 이름 — 옅은 칸 최대 230 · 말줄임 · title = 전체 이름(→ 뺌)', lg.alW <= 230 && lg.alCut && lg.alTitle === 'spacing/a-very-long-semantic-variable-name/for-truncation-check/inset', JSON.stringify([lg.alW, lg.alCut, lg.alTitle]));
  const typeRows = Object.values(R).filter((x) => x.ld);
  const byName = (n) => typeRows.find((x) => x.al === `→ ${n}`);
  check('32 종류 표시 — FLOAT 값 "8"(B.117 VM-D5) · STRING "Aa" · BOOLEAN "✓" · COLOR 동그라미 16 · 테두리 1px --swatch-line', byName('spacing/card/inset')?.ld.t === '8' && byName('opacity/label')?.ld.t === 'Aa' && byName('flag/visible')?.ld.t === '✓' && bd.ld.sw && bd.ld.w === 16 && bd.ld.bw === '1px' && bd.ld.bc === g.line && bd.ld.x === 16, JSON.stringify(typeRows.map((x) => [x.al, x.ld])));
  check('32 투명 색 동그라미 — 바둑판(.ck — TR-P4)', R['trn|color'].ld.ck === true);
  const off = R['cg|gap'];
  check('32 끈 줄 — 옅은 칸 · 왼쪽 글 --text-2 · 짙은 칸 배경 --surface-2 · 글 --text-2 · opacity 1(TR-D6)', off.off && off.alC === g.text2 && off.ltC === g.text2 && off.vlBg === 'rgb(56, 56, 56)' && off.vlC === g.text2 && off.ld.o === '1', JSON.stringify(off));
  await p.click('#bindTree [data-tkey="bgd|color"] > .bv-switch');
  await p.mouse.move(1, 1);
  check('32 끈 색 줄 동그라미 흑백(grayscale) · opacity 1', await p.$eval('#bindTree [data-tkey="bgd|color"] .vr-sw', (e) => getComputedStyle(e).filter === 'grayscale(1)' && getComputedStyle(e).opacity === '1'));
  await p.click('#bindTree [data-tkey="bgd|color"] > .bv-switch');
  const ts = R['ts:S:h2'];
  check('32 Text Style 줄 — [Aa] "2곳" · 옅은 칸만 "→ Heading/H2"(짙은 칸 없음 — TR-D14)', ts.ld.t === 'Aa' && ts.ltText === '2 spots' && ts.al === '→ Heading/H2' && ts.vl === null && ts.chX === 104);
  check('32 줄 읽는 순서 — 견본 값 "8"(aria-hidden — B.117 VM-D5) → "2곳" → 이름 → 값(TR-P9) · 스위치 aria-label 그대로', R['ci|gap'].txt.startsWith('82 spots→ spacing/card/inset8') && R['ci|gap'].swAria === 'Connect spacing/card/inset', JSON.stringify(R['ci|gap'].txt));
  check('32 세로 선 0(연결 — 한 단) · 가로 스크롤 0', g.rows.every((x) => !x.bgPos) && !g.hscroll);
  // 건너뛴 곳 묶음 머리(TR-D13 · TR-P14 · TR-P23)
  await p.click('#bindSkipToggle');
  const sk = await p.$$eval('#bindSkips > *', (e) => e.map((x) => { const cs = getComputedStyle(x); const t = x.classList.contains('skip-head') ? x : x.querySelector('.skip-name'); const rg = document.createRange(); rg.selectNodeContents(t); return { head: x.classList.contains('skip-head'), h: Math.round(x.getBoundingClientRect().height), bg: cs.backgroundColor, bt: cs.borderTopWidth, bb: cs.borderBottomWidth, fs: cs.fontSize, fw: cs.fontWeight, c: cs.color, tx: Math.round(rg.getBoundingClientRect().left) }; }));
  const sh = sk.filter((x) => x.head), sr = sk.filter((x) => !x.head);
  check('32 건너뛴 곳 묶음 머리 — 하나뿐(SK-1 — 손볼 곳) · 32 · 배경 투명 · 위 선 0(첫 묶음) · 12px 700(DK-D4) --text-2', sh.length === 1 && sr.length === 2 && sh.every((x, i) => x.h === 32 && x.bg === 'rgba(0, 0, 0, 0)' && x.bt === (i === 0 ? '0px' : '1px') && x.fs === '12px' && x.fw === '700' && x.c === g.text2), JSON.stringify(sh));
  check('32 묶음 머리 글 x = .skip-row 글 x(왼쪽 2)', new Set(sk.map((x) => x.tx)).size === 1, JSON.stringify(sk.map((x) => x.tx)));
  check('32 목록 맨 끝 줄 아래 구분선 0(TR-P23) · 다른 줄은 1px', sk.every((x, i) => x.head || x.bb === ((!sk[i + 1] || sk[i + 1].head) ? '0px' : '1px')) && sr.some((x) => x.bb === '1px'), JSON.stringify(sk.map((x) => [x.head, x.bb])));
  check('32 카드 안 카드 0 — 연결(줄 · 칩 · 배지는 카드 아님)', (await nestedCards(p)).length === 0, JSON.stringify(await nestedCards(p)));
  await p.close();
}
{
  // 만들기 — Global(태그 · 잠긴 줄 · 끈 줄 · 긴 "{n}곳") · Semantic(오른쪽 끝) · Text Style(흐린 소수 크기 줄 · 이름 고치기)
  const p = await open(560, 'select');
  await p.setViewportSize({ width: 560, height: 1200 });
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, { ...sel(1, 0), ids: ['w1'] });
  await goSub(p, 'make');
  await p.waitForTimeout(50);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  const sc = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [
    { name: 'color/gray/50', category: 'color', value: '#F2F4F7', sources: ['fills'], count: 3 },
    { name: 'color/x/500', category: 'color', value: '#7F56D9', alpha: 0.5, sources: ['fills'], count: 100, freeBy: { 'ALL_FILLS|FRAME_FILL': 1234567 } },
    { name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 4 },
    { name: 'spacing/8', category: 'gap', value: 8, sources: ['itemSpacing'], count: 2 },
  ] });
  await p.waitForTimeout(50);
  const pv = (await sent(p, 'CREATE_TOKENS')).at(-1);
  const names = pv.tokens.map((x) => x.name);
  const purple = names.find((n) => n.startsWith('color/') && n !== 'color/gray/50');
  const st = Object.fromEntries(names.map((n) => [n, { state: 'new' }]));
  st['color/gray/50'] = { state: 'update' };
  st[purple] = { state: 'reuse', varName: 'color/brand/primary-container-hover-pressed' };
  await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: 3, updated: 0, summary: '', roles: 1, skippedManual: 0, tokenStates: st, roleRows: [{ name: 'spacing/card/gap', global: 'spacing/16', token: 'spacing/16' }] });
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc.reqId, warnings: [], existing: [],
    styles: [{ name: 'Heading/H2', fontSize: 24, lineHeight: 32, letterSpacing: 0, family: 'Inter', style: 'Bold', count: 6, nodeIds: ['t1'], boundStyleId: 'S:x' }],
    decimalRows: [{ fontSize: 26.67, lineHeight: 36, letterSpacing: 0, family: 'Inter', style: 'SemiBold', count: 4, nodeIds: ['t4'] }] });
  await p.waitForTimeout(50);
  await p.mouse.move(1, 1);
  await tipWait(p);
  let g = await trGeo(p, '#makeTree');
  let rows = g.rows.filter((x) => !x.head);
  const R = Object.fromEntries(g.rows.map((x) => [x.k, x]));
  check('32 만들기 Global — 줄 32 · 구분선 0 · 칩 x 104 · 왼쪽 글 x 40 · 폭 56', g.vlike && g.rows.every((x) => x.h === 32 && x.bb === '0px') && rows.every((x) => x.chX === 104 && x.ltX === 40 && x.ltW === 56), JSON.stringify(rows.map((x) => [x.k, x.chX, x.ltX, x.ltW])));
  const lp = R[`g:${purple}`];
  check('32 만들기 "1234567곳"(S-2 — 줄 숫자는 빈 자리 수) — 말줄임 · title · 줄 글에 전체(TR-D11)', lp.ltCut && lp.ltTitle === '1234567 spots' && lp.txt.includes('1234567 spots'), JSON.stringify(lp));
  check('32 만들기 태그 — 칩 끝 + 4(TR-D9) · 태그 · 스위치 줄지 않음 · 좁으면 옅은 칸 먼저 말줄임(TR-P11)', rows.filter((x) => x.tagX != null).every((x) => x.tagX === x.chR + 4 && x.swX - x.tagR >= 8) && lp.alCut && !lp.vl.endsWith('…') && lp.vl === '#7F56D9 50%', JSON.stringify(rows.map((x) => [x.k, x.chR, x.tagX, x.tagR, x.swX, x.alCut])));
  check('32 만들기 동그라미 — 색 · 투명 바둑판 · 숫자 값 "16"(B.117 VM-D5)', R['g:color/gray/50'].ld.sw && lp.ld.ck && R['g:spacing/16'].ld.t === '16');
  check('32 만들기 머리 스위치 x = 줄 스위치 x · 가로 스크롤 0', new Set(g.rows.map((x) => x.swR).filter((x) => x != null)).size === 1 && !g.hscroll);
  await p.click('#makeTab-semantic');
  await p.waitForTimeout(30);
  g = await trGeo(p, '#makeTree');
  const sr = g.rows.find((x) => !x.head);
  check('32 만들기 Semantic — 칩 오른쪽 끝(줄 끝 − 8, 칩 열 없음 — TR-D10) · 왼쪽 이름 · 스위치 없음', sr.chR === g.w - 8 && sr.ltText === 'spacing/card/gap' && sr.swR === null && sr.al === '→ spacing/16' && sr.vl === '16', JSON.stringify(sr));
  await p.click('#makeTab-ts');
  await p.waitForTimeout(30);
  g = await trGeo(p, '#makeTree');
  const dec = g.rows.find((x) => x.k.startsWith('td:')), tr = g.rows.find((x) => x.k.startsWith('t:'));
  check('32 Text Style 탭 — 머리 없음 · 줄 x 8 · [Aa] "6곳"(S-2 SC-D43) · 칩 x 104 [→ 이름 | 값 요약] · "있음" 칩 뒤', !g.rows.some((x) => x.head) && tr.ld.x === 8 && tr.ld.t === 'Aa' && tr.ltText === '6 spots' && tr.ltW === 64 && tr.chX === 104 && tr.al === '→ Heading/H2' && tr.vl.startsWith('Inter') && tr.tagX === tr.chR + 4, JSON.stringify(tr));
  check('32 흐린 소수 크기 줄 — 짙은 칸만 · 시작 x 104(TR-P21) · 글 --muted · 짙은 칸 배경 --surface-2', dec.al === null && dec.vlX === 104 && dec.ltC === g.muted && dec.vlBg === 'rgb(56, 56, 56)' && dec.vlC === g.muted, JSON.stringify(dec));
  await p.dblclick('#makeTree [data-tkey^="t:"] .vchip .al');
  await p.waitForTimeout(30);
  const ed = await p.$eval('#makeTree input.tr-edit', (e) => { const tl = e.closest('.tree').getBoundingClientRect().left; const b = e.getBoundingClientRect(); return [Math.round(b.left - tl), Math.round(b.width)]; });
  check('32 이름 고치기 칸 = 옅은 칸 자리(x 104 · 폭 230)', ed[0] === 104 && ed[1] === 230, JSON.stringify(ed));
  await p.keyboard.press('Escape');
  check('32 카드 안 카드 0 — 만들기', (await nestedCards(p)).length === 0, JSON.stringify(await nestedCards(p)));
  await p.close();
}
{
  // 이름 정리 — 여러 단(세로 선 · 단마다 9 · 안쪽 머리 · 깊은 줄 말줄임) · 한 단 · 맨 바깥이 바꿀 줄(TR-P13)
  const renameWith = async (nodes) => {
    const p = await open(560, 'select');
    await p.setViewportSize({ width: 560, height: 1200 });
    await recv(p, PREREQ);
    await recv(p, { ...sel(1, 0), ids: ['r0'], firstName: 'Product card' });
    await p.click('#btnGoRename');
    await p.waitForTimeout(30);
    const rq = (await sent(p, 'RENAME')).at(-1);
    await recv(p, { type: 'RENAME_RESULT', reqId: rq.reqId, applied: false, changes: [], nodes });
    await p.waitForTimeout(30);
    await p.mouse.move(1, 1);
    await tipWait(p);
    return p;
  };
  const N = (id, name, depth, parentId, ex = {}) => ({ id, name, type: 'FRAME', depth, parentId, ...ex });
  let p = await renameWith([
    N('r0', 'Product card', 0, null, { keep: 'root' }),
    N('a', 'Frame 12', 1, 'r0', { after: 'card-header' }), N('a1', 'Ellipse 2', 2, 'a', { after: 'avatar' }), N('a2', 'Text 3', 2, 'a', { after: 'name' }),
    N('g', 'Group 7', 1, 'r0'), N('g1', 'Frame 14', 2, 'g', { after: 'meta' }), N('g11', 'Text 5 copy copy copy (final final)', 3, 'g1', { after: 'price-label-discounted-very-long-name-for-check-of-truncation' }),
  ]);
  let g = await trGeo(p, '#renameTree');
  let R = Object.fromEntries(g.rows.map((x) => [x.k, x]));
  check('32 이름 정리 — 줄 32 · 구분선 0 · 칩 x 150(모든 바꿀 줄)', g.vlike && g.rows.every((x) => x.h === 32 && x.bb === '0px') && g.rows.filter((x) => !x.head).every((x) => x.chX === 150), JSON.stringify(g.rows.map((x) => [x.k, x.chX])));
  check('32 이름 정리 여러 단 — 단 2 x 21(▾ 21 · 이름 35) · 단 3 잎 x 30 · 안쪽 머리 위 선 0 · 단 4 x 39', R.a.carX === 21 && R.a.ltX === 35 && R.a1.ltX === 30 && R.g.carX === 21 && R.g.bt === '0px' && R.g1.carX === 30 && R.g11.ltX === 39, JSON.stringify(g.rows.map((x) => [x.k, x.carX, x.ltX, x.bt])));
  check('32 이름 정리 세로 선 — x 12 · 21(줄마다 조각, 1px) · 단 마지막 줄은 16(길이 = 내용 높이 − 16)', R.a.bgPos === '12px 0px' && R.a1.bgPos === '12px 0px, 21px 0px' && R.a1.bgSize === '1px 32px, 1px 32px' && R.a2.bgSize === '1px 32px, 1px 16px' && R.g11.bgSize === '1px 16px, 1px 16px, 1px 16px' && R.r0.bgPos === '', JSON.stringify(g.rows.map((x) => [x.k, x.bgPos, x.bgSize])));
  check('32 이름 정리 지금 이름 — 보통 글(400 · --text · 취소선 없음) · 늘 title · 짙은 칸 없음', g.rows.filter((x) => !x.head).every((x) => x.ltFw === '400' && x.ltC === g.text && x.ltDeco === 'none' && x.ltTitle === x.ltText && x.vl === null), JSON.stringify(g.rows.map((x) => [x.k, x.ltFw, x.ltC, x.ltDeco, x.ltTitle])));
  check('32 이름 정리 새 이름 title — 잘렸을 때만(TR-P12)', R.a.alTitle === null && R.g11.alCut && R.g11.alTitle === 'price-label-discounted-very-long-name-for-check-of-truncation', JSON.stringify([R.a.alTitle, R.g11.alTitle]));
  check('32 이름 정리 깊은 줄 왼쪽 글 말줄임 · 줄 글에 전체 이름(TR-D11) · 맥락 머리 칩 없음', R.g11.ltCut && R.g11.txt.includes('Text 5 copy copy copy (final final)') && R.g.chX === null && R.r0.chX === null);
  check('32 이름 정리 줄 읽기 — 지금 이름 → 새 이름 → 스위치(TR-P9)', R.a.txt.startsWith('▾Frame 12→ card-header') && R.a.swAria === 'Rename to “card-header”', JSON.stringify(R.a.txt));
  // 접힌 단 1 머리 아래 여백 0(TR-P17)
  await p.click('#renameTree [data-tkey="r0"] > .tr-car');
  await p.mouse.move(1, 1);
  g = await trGeo(p, '#renameTree');
  check('32 접힌 단 1 머리 — 내용 · 여백 없음(TR-P17)', g.rows.length === 1 && g.rows[0].mb === '0px' && g.rows[0].car === '▸');
  await p.click('#renameTree [data-tkey="r0"] > .tr-car');
  // 키보드 — ↓ · ← · Space · Enter
  await p.focus('#renameTree [data-tkey="r0"]');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Space');
  check('32 이름 정리 키보드 — ↓↓ Space → 단 3 줄 끔', (await p.getAttribute('#renameTree [data-tkey="a1"] > .bv-switch', 'aria-checked')) === 'false');
  await p.keyboard.press('ArrowLeft');
  check('32 이름 정리 키보드 — ← 부모 줄', (await p.evaluate(() => document.activeElement?.dataset.tkey)) === 'a');
  {
    // B.32 ⑪ 이름 정리 트리 — 마우스로 줄을 누른 뒤 Space 그대로 · 되풀이 그대로 · ↓↑ 뒤 Space 바뀜
    const s0 = await swStates(p, '#renameTree');
    await p.click('#renameTree [data-tkey="a2"] > .tr-lt');
    await p.keyboard.press('Space');
    const s1 = await swStates(p, '#renameTree');
    await p.keyboard.press('ArrowUp');
    await p.keyboard.press('ArrowDown');
    await p.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true, cancelable: true })));
    const s2 = await swStates(p, '#renameTree');
    await p.keyboard.press('Space');
    check('B.32 ⑪ 이름 정리 트리 — 마우스 클릭 뒤 Space 그대로 · 되풀이 그대로 · ↑↓ 뒤 Space → a2 끔', s1 === s0 && s2 === s0 && (await p.getAttribute('#renameTree [data-tkey="a2"] > .bv-switch', 'aria-checked')) === 'false', JSON.stringify([s0, s1, s2, await swStates(p, '#renameTree')]));
  }
  check('32 카드 안 카드 0 — 이름 정리', (await nestedCards(p)).length === 0, JSON.stringify(await nestedCards(p)));
  await p.close();
  p = await renameWith([
    N('r0', 'Product card', 0, null, { keep: 'root' }),
    N('a', 'Rectangle 4', 1, 'r0', { after: 'thumbnail' }), N('b', 'Text 3', 1, 'r0', { after: 'title' }),
  ]);
  g = await trGeo(p, '#renameTree');
  check('32 이름 정리 한 단 — 선 0 · 잎 x 16 · 이름 폭 126(TR-P16) · 칩 x 150', g.rows.every((x) => !x.bgPos) && g.rows.filter((x) => !x.head).every((x) => x.ltX === 16 && x.ltW === 126 && x.chX === 150), JSON.stringify(g.rows.map((x) => [x.k, x.ltX, x.ltW, x.bgPos])));
  await p.close();
  p = await renameWith([
    N('r0', 'Frame 1', 0, null, { after: 'product-card' }),
    N('a', 'Frame 12', 1, 'r0', { after: 'card-header' }), N('a1', 'Ellipse 2', 2, 'a', { after: 'avatar' }), N('b', 'Rectangle 4', 1, 'r0', { after: 'thumbnail' }),
  ]);
  g = await trGeo(p, '#renameTree');
  R = Object.fromEntries(g.rows.map((x) => [x.k, x]));
  check('32 이름 정리 루트가 바꿀 줄(TR-P13) — 위 선 0 · ▾ x 8 · 이름 x 22 · 폭 120 · 내용 선 x 12 · 위 4 · 아래 16', R.r0 && !R.r0.head && R.r0.bt === '0px' && R.r0.carX === 8 && R.r0.ltX === 22 && R.r0.ltW === 120 && R.a.bgPos === '12px 0px' && R.a.mt === '4px' && R.b.mb === '16px' && R.b.ltX === 21, JSON.stringify(g.rows.map((x) => [x.k, x.bt, x.carX, x.ltX, x.ltW, x.bgPos, x.mt, x.mb])));
  await p.close();
  // 단 1 잎 바꿀 줄 x 8 — 선택 루트가 잎(컨테이너 아님)
  p = await renameWith([N('r0', 'Rectangle 9', 0, null, { after: 'thumbnail' })]);
  g = await trGeo(p, '#renameTree');
  check('32 이름 정리 루트 잎 바꿀 줄 — x 8 · 이름 폭 134 · 선 0', g.rows.length === 1 && g.rows[0].ltX === 8 && g.rows[0].ltW === 134 && !g.rows[0].bgPos, JSON.stringify(g.rows));
  await p.close();
}


/* ---------- 40 다크 구조 D-T2(ia-v3 13.7 "다크 — D-T2" · A.30 · ia-v4 §4.11 ② D-T2 블록 · §4.11a S-6c1 ③-a) — 도구 탭 다크 화면 · 알림 띠(DARK_LIST) · 옮기기 팝업 · 결과 Toast ---------- */
{
  const p = await open(560, null);
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(30);
  check('40 다크 화면 — 고르개 없음(#darkCollection · #darkFromMode · #darkToMode 0개)', (await p.$$('#darkCollection, #darkFromMode, #darkToMode')).length === 0 && (await visible(p, '#toolDark')));
  check('40 안내 글 · 툴팁(dark.hint · dark.hintTip)', (await p.textContent('#toolDark .pal-hint')) === 'Connects Semantic to Global steps for Dark' && (await p.getAttribute('#toolDark .pal-hint', 'title')) === 'Backgrounds get dark surfaces, text and borders get flipped lightness. Text keeps 4.5:1 contrast, icons 3:1, and your own Dark edits stay.');
  /** 마지막 READ_DARK_LIST에 답한다. */
  const darkReply = async (extra) => {
    const rq = (await sent(p, 'READ_DARK_LIST')).at(-1);
    await recv(p, { type: 'DARK_LIST', reqId: rq.reqId, hasSemantic: true, hasDarkMode: true, old: false, rows: [], ...extra });
    await p.waitForTimeout(30);
  };
  /** 다시 읽기 — 탭을 오갔다 들어오면 readScreen이 목록을 다시 읽는다. */
  const reread = async () => { await p.evaluate(() => { document.getElementById('tabbtn-select').click(); document.getElementById('tabbtn-tools').click(); }); await p.waitForTimeout(30); };
  const L = (name, hex) => ({ name, hex });
  const NONE3 = ['bg', 'text', 'border'].map((k) => ({ name: `color/${k}/default`, light: L('color/gray/0', '#FFFFFF'), dark: null, state: 'none' }));
  // 플러그인 Semantic 없음 → 전제 띠 · 잠금 · 알림 띠 숨김
  await darkReply({ hasSemantic: false, rows: NONE3 });
  check('40 DARK_LIST{hasSemantic: false} → 띠 dark.prereqNoVars · [다크 만들기] 잠금 · 알림 띠 숨김', (await visible(p, '#darkPrereq')) && (await p.textContent('#darkPrereq .prereq-text')) === 'No plugin Semantic — use Brand palette, JSON, or layers' && (await locked(p, '#btnGenDark')) && (await p.$eval('#darkNotice', (e) => e.hidden)), await p.textContent('#darkPrereq .prereq-text'));
  await reread();
  await darkReply({ rows: NONE3 });
  check('40 DARK_LIST{none 3개 · hasDarkMode} → #darkNotice dark.unfilled · 잠금 없음 · 전제 띠 숨김', (await p.textContent('#darkNotice')) === '3 Semantic without Dark — press “Create Dark”' && (await visible(p, '#darkNotice')) && !(await locked(p, '#btnGenDark')) && !(await visible(p, '#darkPrereq')));
  const look = await p.$eval('#darkNotice', (e) => { const c = getComputedStyle(e); const q = getComputedStyle(document.querySelector('.prereq')); return { color: c.color, pc: q.color, bg: c.backgroundColor, border: c.borderTopWidth, radius: c.borderTopLeftRadius }; });
  check('40 알림 띠 모양 — .prereq와 같은 주황 글 · 옅은 주황 배경 · 테두리 · 둥근 모서리 없음', look.color === look.pc && look.bg === 'rgb(61, 50, 32)' && look.border === '0px' && look.radius === '0px', JSON.stringify(look));
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/dk2-notice.png` : '/dev/null' }).catch(() => {});
  check('40 카드 안 카드 0 — 다크 화면', (await nestedCards(p)).length === 0, JSON.stringify(await nestedCards(p)));
  await reread();
  await darkReply({ old: true, rows: NONE3 });
  check('40 DARK_LIST{old}(D-T1 구조) → dark.needMigrate · 잠금 없음 · 비교 목록 숨김', (await p.textContent('#darkNotice')) === 'Dark is in Global — “Create Dark” moves it to Semantic' && !(await locked(p, '#btnGenDark')) && !(await visible(p, '#darkList')));
  await reread();
  await darkReply({ rows: NONE3.map((r) => ({ ...r, state: 'calc', dark: L('color/gray/950', '#0A0A0A') })) });
  check('40 모두 연결됨 → 띠 없음', await p.$eval('#darkNotice', (e) => e.hidden));
  // [다크 만들기] → GENERATE_DARK_MODE{reqId}(id 없음)
  const pre0 = await count(p, 'GET_PREREQ');
  const rd0 = await count(p, 'READ_DARK_LIST');
  await p.click('#btnGenDark');
  const g1 = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
  check('40 [다크 만들기] → GENERATE_DARK_MODE{reqId}(컬렉션 · 모드 id · migrate 없음)', !!g1 && typeof g1.reqId === 'number' && !('collectionId' in g1) && !('fromModeId' in g1) && !('toModeId' in g1) && !('migrate' in g1), JSON.stringify(g1));
  await recv(p, { type: 'DARK_MODE_RESULT', reqId: g1.reqId, filled: 0, kept: 0, targets: 0, needMigrate: { lost: 0 } });
  await p.waitForTimeout(30);
  const modalBtns = await p.$$eval('.modal .m-foot button', (e) => e.map((x) => x.textContent));
  const MB = 'Global stays one palette without modes. Dark moves to Semantic and points to Global steps. Your Dark edits point to matching steps. The Global Dark mode is removed. Layers connected straight to Global won\'t change in Dark. “Connect” (Pro) can switch them.';
  check('40 needMigrate → 팝업 제목 · 본문(lost 0 → 레이어 알림 · ⌘Z만) · [취소] [옮기고 다크 만들기] · 처음 포커스 [취소]', (await p.textContent('.modal h3')) === 'Move the dark setup?' && (await p.textContent('.modal .m-scroll p')) === MB + ' One ⌘Z undoes it.' && JSON.stringify(modalBtns) === JSON.stringify(['Cancel', 'Move and create']) && (await activeText(p)) === 'Cancel', JSON.stringify(modalBtns));
  check('40 needMigrate는 결과로 치지 않음 — 다시 읽기 없음(GET_PREREQ · READ_DARK_LIST 그대로)', (await count(p, 'GET_PREREQ')) === pre0 && (await count(p, 'READ_DARK_LIST')) === rd0);
  await p.keyboard.press('Escape');
  check('40 Esc = 취소 → 팝업 닫힘 · [다크 만들기] 포커스 · 다크 화면 그대로', (await p.$('.modal')) === null && (await p.evaluate(() => document.activeElement?.id)) === 'btnGenDark' && (await visible(p, '#toolDark')));
  // 작은 창 — needMigrate에 ✓ · ⚠ 없음
  await p.click('#btnGenDark');
  const g1b = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
  await p.click('#btnMinimize');
  await recv(p, { type: 'DARK_MODE_RESULT', reqId: g1b.reqId, filled: 0, kept: 0, targets: 0, needMigrate: { lost: 4 } });
  check('40 작은 창 — needMigrate에 ✓ · ⚠ 없음 · 진행 테두리 끝', g1b.reqId !== g1.reqId && !(await visible(p, '#miniBadge')) && !(await p.$eval('#btnExpand', (e) => e.classList.contains('busy'))));
  check('40 작은 창 — 팝업은 펼칠 때까지 띄우지 않음', (await p.$('.modal')) === null);
  await p.click('#btnExpand');
  await p.waitForTimeout(30);
  check('40 펼치면 팝업 · 처음 포커스 [취소]', (await p.$('.modal')) !== null && (await activeText(p)) === 'Cancel');
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/dk2-popup.png` : '/dev/null' }).catch(() => {});
  check('40 본문 — 잃는 값 수(lost > 0) · ⌘Z는 맨 끝', (await p.textContent('.modal .m-scroll p')) === MB + ' 4 Dark edits in Global with nowhere to move will be removed. One ⌘Z undoes it.');
  await p.click('.modal button.primary');
  const g2 = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
  check('40 [옮기고 다크 만들기] → GENERATE_DARK_MODE{migrate: true · 새 reqId} · 팝업 닫힘', g2?.migrate === true && typeof g2.reqId === 'number' && g2.reqId !== g1b.reqId && (await p.$('.modal')) === null, JSON.stringify(g2));
  // 결과 Toast — 실행마다 새 reqId · 응답은 그 번호로
  const errs0 = pageErrors.length;
  await recv(p, { type: 'VARIABLES', reqId: g2.reqId, vars: [] }); // 실행 뒤 따라오는 목록 — 다크 화면은 삼킨다
  check('40 실행 번호의 VARIABLES — 오류 없음 · 다크 화면 그대로', pageErrors.length === errs0 && (await visible(p, '#toolDark')));
  await recv(p, { type: 'DARK_MODE_RESULT', reqId: g2.reqId, filled: 32, kept: 3, targets: 40, scaleAdded: 18 });
  await p.waitForTimeout(30);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/dk2-result.png` : '/dev/null' }).catch(() => {});
  check('40 결과 — 연결 + 스텝 + 그대로 둠(성공 Toast)', (await toastText(p)) === 'Dark connected for 32 Semantic · 18 Global steps created · 3 edited Semantic kept' && (await toastTone(p)) === 'success', `${await toastText(p)} / ${await toastTone(p)}`);
  check('40 결과 뒤 — Dark 연결 목록 다시 읽기(READ_DARK_LIST)', (await count(p, 'READ_DARK_LIST')) > rd0);
  /** [다크 만들기] → 그 reqId로 결과. */
  const runDark = async (res) => {
    await p.click('#btnGenDark');
    const g = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
    await recv(p, { type: 'DARK_MODE_RESULT', reqId: g.reqId, ...res });
    await p.waitForTimeout(30);
    return { text: await toastText(p), tone: await toastTone(p), g };
  };
  let s0 = await runDark({ filled: 14, kept: 0, targets: 32, modeCreated: true, migrated: { moved: 18, added: 2 } });
  check('40 결과 — 옮기기 줄(옮긴 Semantic · 만든 스텝) · 성공', s0.text === 'Dark setup moved (18 Semantic moved · 2 steps created) · Dark mode added · Dark connected for 14 Semantic' && s0.tone === 'success', JSON.stringify(s0));
  s0 = await runDark({ filled: 0, kept: 0, targets: 4, migrated: { moved: 4, added: 0 } });
  check('40 결과 — 만든 스텝 0 생략 · upToDate', s0.text === 'Dark setup moved (4 Semantic moved) · Dark is all connected' && s0.tone === 'success', JSON.stringify(s0));
  s0 = await runDark({ filled: 0, kept: 1, targets: 4 });
  check('40 결과 — upToDate + 그대로 둠', s0.text === 'Dark is all connected · 1 edited Semantic kept' && s0.tone === 'success', JSON.stringify(s0));
  s0 = await runDark({ filled: 0, kept: 0, targets: 0 });
  check('40 결과 — nothing(경고 Toast)', s0.text === 'No Semantic to connect — none point to Global' && s0.tone === 'warning', JSON.stringify(s0));
  s0 = await runDark({ filled: 0, kept: 0, targets: 0, error: 'Semantic에 모드가 3개 이상이라 옮기지 못했어요 — 피그마에서 모드를 2개로 줄인 뒤 다시 눌러 주세요' });
  check('40 결과 — 거절은 경고 Toast(팝업 없음)', s0.text.startsWith('Semantic에 모드가 3개 이상이라') && s0.tone === 'warning' && (await p.$('.modal')) === null, JSON.stringify(s0));
  // 다른 번호의 결과 — 다크 화면이 받지 않음(Toast 그대로)
  await recv(p, { type: 'DARK_MODE_RESULT', reqId: 99999, filled: 7, kept: 0, targets: 7 });
  await p.waitForTimeout(30);
  check('40 다른 reqId의 DARK_MODE_RESULT — 받지 않음(Toast 그대로)', (await toastText(p)).startsWith('Semantic에 모드가 3개 이상이라'), await toastText(p));
  // ERROR — 오류 Toast + [다시 시도] · 목록 다시 읽기
  await p.click('#btnGenDark');
  const ge = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
  const rd1 = await count(p, 'READ_DARK_LIST');
  await recv(p, { type: 'ERROR', op: 'GENERATE_DARK_MODE', message: 'network timeout', reqId: ge.reqId });
  await p.waitForTimeout(30);
  check('40 실행 ERROR → 오류 Toast · [다시 시도] · 목록 다시 읽기', (await toastTone(p)) === 'error' && (await toastAct(p)) === 'Try again' && (await count(p, 'READ_DARK_LIST')) === rd1 + 1, `${await toastTone(p)} / ${await toastAct(p)}`);
  await p.click('#toastHost .ds-toast__action');
  const gr = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
  check('40 [다시 시도] → 같은 실행을 새 reqId로', gr.reqId !== ge.reqId && !('migrate' in gr));
  await recv(p, { type: 'DARK_MODE_RESULT', reqId: gr.reqId, filled: 2, kept: 0, targets: 2 });
  // 변수 탭 ＋ 메뉴 → 다크 카드 — V-F2에서 ＋째 없앰(VF-D18 — 도구 탭 S-6b에서 다시 입구)
  await p.click('#tabbtn-variables');
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  check('40 V-F2 변수 탭 ＋ 없음 · [⋯] 없음(DK-D12)', (await p.$('#btnAddVar')) === null && (await p.$('#btnVarMore')) === null);
  await p.close();
}

/* ---------- 40b B.103 어두운 기준 → [Light 만들기](ia-v4 §4.11a ③-a "어두운 기준 모습" · ia-v3 13.7 LS-D1 – LS-D8) ---------- */
{
  const p = await open(560, null);
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(30);
  const reply = async (extra) => {
    const rq = (await sent(p, 'READ_DARK_LIST')).at(-1);
    await recv(p, { type: 'DARK_LIST', reqId: rq.reqId, hasSemantic: true, hasDarkMode: true, old: false, rows: ROWS, ...extra });
    await p.waitForTimeout(30);
  };
  /** 탭을 오갔다 들어오면 목록을 새 reqId로 다시 읽는다. */
  const reread = async () => { await p.evaluate(() => { document.getElementById('tabbtn-select').click(); document.getElementById('tabbtn-tools').click(); }); await p.waitForTimeout(30); };
  const L = (name, hex) => ({ name, hex });
  const ROWS = [
    { name: 'color/background/default', light: L('color/gray/900', '#2C2C2C'), dark: L('color/gray/600', '#575757'), state: 'calc' },
    { name: 'color/text/default', light: L('color/gray/100', '#E0E0E0'), dark: null, state: 'none' },
  ];
  await reply({ darkSource: true });
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b103-dark-source.png` : '/dev/null' }).catch(() => {});
  check('40b darkSource → 띠 dark.darkSource 하나(unfilled 띠 대신) · 주 버튼 [Light 만들기] · 목록 그대로', (await p.textContent('#darkNotice')) === 'Default mode is dark — “Create Light” adds Light' && (await p.textContent('#btnGenDark')) === 'Create Light' && (await visible(p, '#darkList')), `${await p.textContent('#darkNotice')} / ${await p.textContent('#btnGenDark')}`);
  const rd0 = await count(p, 'READ_DARK_LIST');
  await p.click('#btnGenDark');
  const g = (await sent(p, 'GENERATE_LIGHT_MODE')).at(-1);
  check('40b [Light 만들기] → GENERATE_LIGHT_MODE{reqId} · 다크는 안 보냄', typeof g?.reqId === 'number' && (await sent(p, 'GENERATE_DARK_MODE')).length === 0, JSON.stringify(g));
  await recv(p, { type: 'LIGHT_MODE_RESULT', reqId: g.reqId, filled: 9, moved: 11, targets: 11, frames: 2, framesFailed: 0, scaleAdded: 3, modeCreated: false, renamed: true });
  await p.waitForTimeout(30);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b103-after-light.png` : '/dev/null' }).catch(() => {});
  check('40b 결과 — Light + 스텝 + 고정 레이어(성공 Toast) · 목록 다시 읽기', (await toastText(p)) === 'Light created for 9 Semantic · 3 Global steps created · 2 layers set to Dark' && (await toastTone(p)) === 'success' && (await count(p, 'READ_DARK_LIST')) > rd0, `${await toastText(p)} / ${await toastTone(p)}`);
  await recv(p, PREREQ); // 작업 직후 다시 읽기(§4.1)의 준비 상태 답
  await p.waitForTimeout(30);
  await reply({ darkSource: false, rows: ROWS.map((r) => ({ ...r, state: 'user' })) });
  check('40b 다시 읽기 뒤 밝은 기준 → 주 버튼 [다크 만들기] · 띠 숨김', (await p.textContent('#btnGenDark')) === 'Create Dark' && (await p.$eval('#darkNotice', (e) => e.hidden)));
  // filled 0 · 고정 실패 → moved 글 · warning
  await reread();
  await reply({ darkSource: true });
  await p.click('#btnGenDark');
  const g2 = (await sent(p, 'GENERATE_LIGHT_MODE')).at(-1);
  await recv(p, { type: 'LIGHT_MODE_RESULT', reqId: g2.reqId, filled: 0, moved: 2, targets: 2, frames: 0, framesFailed: 1 });
  await p.waitForTimeout(30);
  check('40b 결과 — filled 0이면 옮긴 수 · 고정 실패면 warning', (await toastText(p)) === 'Current colors of 2 Semantic moved to Dark · 1 layer couldn\'t be set' && (await toastTone(p)) === 'warning', `${await toastText(p)} / ${await toastTone(p)}`);
  // error → warning Toast · 목록만 다시 읽기
  await reread();
  await reply({ darkSource: true });
  await p.click('#btnGenDark');
  const g3 = (await sent(p, 'GENERATE_LIGHT_MODE')).at(-1);
  const rd1 = await count(p, 'READ_DARK_LIST');
  await recv(p, { type: 'LIGHT_MODE_RESULT', reqId: g3.reqId, filled: 0, moved: 0, targets: 0, frames: 0, framesFailed: 0, error: 'Default mode isn\'t dark — use “Create Dark”' });
  await p.waitForTimeout(30);
  check('40b 결과 error → warning Toast · 목록 다시 읽기', (await toastText(p)).startsWith("Default mode isn't dark") && (await toastTone(p)) === 'warning' && (await count(p, 'READ_DARK_LIST')) === rd1 + 1, `${await toastText(p)} / ${await toastTone(p)}`);
  // [다크 만들기]의 어두운 기준 거절(LS-D2) → warning · 목록 다시 읽기
  await reread();
  await reply({ darkSource: false });
  await p.click('#btnGenDark');
  const gd = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
  const rd2 = await count(p, 'READ_DARK_LIST');
  await recv(p, { type: 'DARK_MODE_RESULT', reqId: gd.reqId, filled: 0, kept: 0, targets: 0, darkSource: true, error: 'Default mode is dark — run “Create Light” first' });
  await p.waitForTimeout(30);
  check('40b DARK_MODE_RESULT{darkSource} → warning Toast · 목록 다시 읽기', (await toastTone(p)) === 'warning' && (await count(p, 'READ_DARK_LIST')) === rd2 + 1, await toastText(p));
  // old면 옮기기 띠가 먼저
  await reread();
  await reply({ darkSource: true, old: true });
  check('40b old + darkSource → 옮기기 띠 · [다크 만들기]', (await p.textContent('#darkNotice')).startsWith('Dark is in Global') && (await p.textContent('#btnGenDark')) === 'Create Dark');
  await p.close();
}

/* ---------- 40c B.154 Dark 대상 넓히기(ia-v4 §2.23 DU-D7 · DU-D8 · DU-D9) — 고르기 띠 · 줄 안내 · 팔레트 두 줄 · Skipped · 결과 꼬리 ---------- */
{
  const p = await open(560, null);
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(30);
  const L = (name, hex) => ({ name, hex });
  const ROWS = [
    { name: 'color/background/default', kind: 'plugin', light: L('color/gray/0', '#FFFFFF'), dark: L('color/gray/950', '#0A0A0A'), state: 'calc' },
    { name: 'color/background/raw', kind: 'raw', light: L('#F4F6FA', '#F4F6FA'), dark: null, state: 'none' },
    { name: 'color/Background/subtle', kind: 'plugin', readAs: 'background', light: L('color/gray/50', '#F7F7F8'), dark: L('color/gray/900', '#18181B'), state: 'calc' },
    { name: 'color/icon/subtle', kind: 'palette', col: 'Brand Primitives 2024 (legacy)', light: L('blue/400', '#60A5FA'), dark: null, state: 'none' },
    { name: 'color/Primary', kind: 'unknown', light: L('color/blue/500', '#3B82F6'), dark: L('color/blue/500', '#3B82F6'), state: 'skipped' },
  ];
  const reply = async (extra) => {
    const rq = (await sent(p, 'READ_DARK_LIST')).at(-1);
    await recv(p, { type: 'DARK_LIST', reqId: rq.reqId, hasSemantic: true, hasDarkMode: true, old: false, rows: ROWS, ...extra });
    await p.waitForTimeout(30);
  };
  const reread = async () => { await p.evaluate(() => { document.getElementById('tabbtn-select').click(); document.getElementById('tabbtn-tools').click(); }); await p.waitForTimeout(30); };
  await reply({});
  const rowInfo = await p.$$eval('#darkList .dk-row', (rs) => rs.map((r) => ({ hint: r.querySelector('.dk-hint')?.textContent ?? '', tip: r.querySelector('.dk-hint')?.title ?? '', muted: !!r.querySelector('.dk-hint.muted'), two: [...r.querySelectorAll('.dk-l .dk-two > span')].map((x) => x.textContent), tag: r.querySelector('.dk-tag')?.textContent ?? '', dark: r.querySelector('.dk-d')?.textContent ?? '', h: Math.round(r.getBoundingClientRect().height), aria: r.getAttribute('aria-label') })));
  check('40c 띠 수 — none 줄만(플러그인 · 팔레트 · 날 색), skipped 빼고 2', (await p.textContent('#darkNotice')) === '2 Semantic without Dark — press “Create Dark”', await p.textContent('#darkNotice'));
  check('40c 안내 — 날 색 · 읽은 쓰임(회색) · 팔레트 None · 쓰임 모름, 해당 없는 줄은 없음', JSON.stringify(rowInfo.map((r) => r.hint)) === JSON.stringify(['', 'Raw color — uses same-color Global step', 'Read as background', 'Your palette — Dark points to a Global step', 'Use unknown — add /background/ or /text/']) && rowInfo[2].muted && !rowInfo[1].muted, JSON.stringify(rowInfo.map((r) => r.hint)));
  check('40c 안내 툴팁 — 전체 글', rowInfo[1].tip === 'Raw color — first points to a same-color Global step' && rowInfo[4].tip === 'Use unknown — rename to color/background/… or color/text/…');
  check('40c 팔레트 줄 — Light 칸 두 줄(U 이름 · 컬렉션)', JSON.stringify(rowInfo[3].two) === JSON.stringify(['blue/400', 'Brand Primitives 2024 (legacy)']), JSON.stringify(rowInfo[3].two));
  check('40c 쓰임 모름 줄 — Skipped · Dark 칸 비움 · aria에 안내', rowInfo[4].tag === 'Skipped' && rowInfo[4].dark === '' && rowInfo[4].aria.includes('Use unknown'), JSON.stringify(rowInfo[4]));
  check('40c 안내 없는 줄 높이 32 · 안내 줄은 늘어남', rowInfo[0].h === 32 && rowInfo[1].h > 32, rowInfo.map((r) => r.h).join(','));
  check('40c 아래 줄 "{s} skipped"', (await visible(p, '#darkSkippedN')) && (await p.textContent('#darkSkippedN')) === '1 skipped');
  const cut = await p.evaluate(() => [...document.querySelectorAll('#toolDark .dk-hint, #toolDark .dk-l .dk-two > span, #darkSkippedN')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  check('40c 폭 560 — 안내 · 팔레트 두 줄 · skipped 잘리지 않음', cut.length === 0, JSON.stringify(cut));
  check('40c 카드 안 카드 0 — 안내 줄', (await nestedCards(p)).length === 0, JSON.stringify(await nestedCards(p)));
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b154-rows.png` : '/dev/null' }).catch(() => {});
  // 결과 꼬리
  await p.click('#btnGenDark');
  const g1 = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
  await recv(p, { type: 'DARK_MODE_RESULT', reqId: g1.reqId, filled: 2, kept: 0, targets: 4, raw: 1, skipped: 1 });
  await p.waitForTimeout(30);
  check('40c 결과 꼬리 — raw · skipped', (await toastText(p)) === 'Dark connected for 2 Semantic · 1 raw color pointed to Global · 1 skipped — use unknown', await toastText(p));
  await reread();
  await reply({});
  await p.click('#btnGenDark');
  const g2 = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
  await recv(p, { type: 'DARK_MODE_RESULT', reqId: g2.reqId, filled: 0, kept: 0, targets: 0, skipped: 3 });
  await p.waitForTimeout(30);
  check('40c 쓰임 모름뿐 → dark.onlyUnknown 경고', (await toastText(p)) === 'Use unknown for all 3 Semantic — rename them' && (await toastTone(p)) === 'warning', await toastText(p));
  // 고르기 띠
  await reread();
  const PEND = ROWS.map((r) => ({ ...r, dark: null, state: r.kind === 'unknown' ? 'skipped' : 'pending' }));
  await reply({ rows: PEND, pick: { modes: [{ modeId: 'm:2', name: 'Dark mode' }, { modeId: 'm:3', name: 'Night' }] } });
  const links = await p.$$eval('#darkNotice .dn-links button', (bs) => bs.map((b) => b.textContent));
  check('40c 고르기 띠 — dark.pickMode · 후보마다 Use · Add a new Dark mode', (await p.textContent('#darkNotice > div')) === 'Semantic has 2 dark modes — which one is Dark?' && JSON.stringify(links) === JSON.stringify(['Use “Dark mode”', 'Use “Night”', 'Add a new Dark mode']), JSON.stringify(links));
  const pend = await p.$$eval('#darkList .dk-row', (rs) => rs.map((r) => (r.querySelector('.dk-d')?.textContent ?? '') + '|' + (r.querySelector('.dk-tag')?.textContent ?? '')));
  check('40c 고르기 전 줄 — Dark 칸 · 상태 칸 비움(쓰임 모름만 Skipped)', JSON.stringify(pend) === JSON.stringify(['|', '|', '|', '|', '|Skipped']), JSON.stringify(pend));
  check('40c 고르기 전 — [Create Dark] 잠그지 않음', !(await locked(p, '#btnGenDark')));
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b154-pick.png` : '/dev/null' }).catch(() => {});
  await p.click('#btnGenDark');
  const g3 = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
  await recv(p, { type: 'DARK_MODE_RESULT', reqId: g3.reqId, filled: 0, kept: 0, targets: 0, pickFirst: true });
  await p.waitForTimeout(30);
  check('40c 고르기 전 실행 → 경고 Toast dark.pickFirst', (await toastText(p)) === 'Pick which mode is Dark first' && (await toastTone(p)) === 'warning', await toastText(p));
  const rd = await count(p, 'READ_DARK_LIST');
  await p.click('#darkNotice .dn-links button:nth-child(2)');
  const pk = (await sent(p, 'PICK_DARK_MODE')).at(-1);
  check('40c Use “Night” → PICK_DARK_MODE{modeId}', pk && pk.modeId === 'm:3' && pk.reqId != null, JSON.stringify(pk));
  await recv(p, { type: 'PICK_DARK_MODE_RESULT', reqId: pk.reqId });
  await p.waitForTimeout(40);
  check('40c 고른 뒤 — Dark 목록 다시 읽기', (await count(p, 'READ_DARK_LIST')) > rd);
  await reply({ rows: PEND });
  await p.click('#darkNotice .dn-links button:last-child').catch(() => {});
  await reread();
  await reply({ rows: PEND, pick: { modes: [{ modeId: 'm:2', name: 'Dark mode' }, { modeId: 'm:3', name: 'Night' }] } });
  await p.click('#darkNotice .dn-links button:last-child');
  const pk2 = (await sent(p, 'PICK_DARK_MODE')).at(-1);
  check('40c Add a new Dark mode → PICK_DARK_MODE{modeId: null}', pk2.modeId === null);
  await recv(p, { type: 'PICK_DARK_MODE_RESULT', reqId: pk2.reqId, error: "Couldn't add Dark mode — Your Figma plan may not allow more modes" });
  await p.waitForTimeout(30);
  check('40c 모드 더하기 실패 → 경고 Toast', (await toastText(p)).startsWith("Couldn't add Dark mode") && (await toastTone(p)) === 'warning', await toastText(p));
  await p.close();
}

/* ---------- B.32 만들기 화면 글자 기본 꺼짐(ia-v4 §4.3 "글자 기본 꺼짐" · 텍스트 스타일 탭 "기본 끔" · §2.7 키보드 "Space는 마지막 포커스가 키보드로 왔을 때만") ---------- */
{
  const T32 = [
    ...['111111', '222222', '333333', '444444', '555555', '666666'].map((h, i) => ({ name: `color/${h}`, category: 'color', value: `#${h}`, sources: ['fills'], count: 6 - i })),
    ...[2, 4, 6, 8, 10, 12].map((v) => ({ name: `spacing/${v}`, category: 'gap', value: v, sources: ['itemSpacing'], count: 3 })),
    ...[12, 14, 16, 18].map((v) => ({ name: `font-size/${v}`, category: 'fontSize', value: v, sources: ['fontSize'], count: 2 })),
  ];
  /** 아직 답하지 않은 미리보기에 답한다(만들 수 = 보낸 토큰 수, states로 상태를 덮어씀). */
  const answered32 = new WeakMap();
  const answerPv32 = async (p, states = {}, again = false) => {
    const done = answered32.get(p) ?? new Set();
    answered32.set(p, done);
    const pv = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
    if (!pv || (done.has(pv.reqId) && !again)) return pv;
    done.add(pv.reqId);
    const st = { ...Object.fromEntries(pv.tokens.map((tk) => [tk.name, { state: 'new' }])), ...states };
    const g = pv.tokens.filter((tk) => st[tk.name]?.state !== 'manual').length;
    await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: g, updated: 0, summary: '', roles: 0, skippedManual: pv.tokens.length - g, tokenStates: st, roleRows: [] });
    await p.waitForTimeout(30);
    return pv;
  };
  /** 첫 화면에서 [변수 만들기]를 실제 마우스로 눌러 들어온다(무료 · 상태 6 — 로컬 변수 0개). */
  const enter32 = async (tokens, tier = 'free', ts = null) => {
    const p = await open(560, 'select');
    await recv(p, { type: 'LICENSE_STATUS', tier, unlimited: tier === 'paid', source: 'dev' });
    await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
    await recv(p, { ...sel(1, 0), ids: ['b32'], firstName: 'Card' });
    await p.waitForTimeout(30);
    const nEx0 = (await sent(p, 'EXTRACT')).length;
    await p.click('#btnGoMake');
    await p.waitForTimeout(40);
    // 들어올 때 나간 추출 모두에 답한다 — 만들기 화면 추출(1개 — B.77) · 첫 화면 만들기 카드 추출(상태 6)의 순서는 정해져 있지 않다
    const nPv0 = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).length;
    for (const ex of (await sent(p, 'EXTRACT')).slice(nEx0)) await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens });
    await p.waitForTimeout(40);
    // 미리보기도 나간 것 모두에 답한다(만들기 화면 · 첫 화면 만들기 카드 — 순서가 정해져 있지 않음)
    for (const pv of (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).slice(nPv0)) {
      if (!answered32.has(p)) answered32.set(p, new Set());
      answered32.get(p).add(pv.reqId);
      await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: pv.tokens.length, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: Object.fromEntries(pv.tokens.map((tk) => [tk.name, { state: 'new' }])), roleRows: [] });
    }
    await p.waitForTimeout(30);
    await answerPv32(p);
    if (ts) await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(p, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], ...ts });
    await p.waitForTimeout(40);
    return p;
  };
  const head = (p, k) => p.$eval(`#makeTree [data-tkey="${k}"]`, (r) => ({ on: r.querySelector(':scope > .bv-switch')?.getAttribute('aria-checked'), open: r.getAttribute('aria-expanded') }));
  const rowOn = (p, k) => p.getAttribute(`#makeTree [data-tkey="${k}"] > .bv-switch`, 'aria-checked');
  const foot = async (p) => `${await p.textContent('#makeCount')} · ${await p.textContent('#btnMakeRun')}`;
  const nPv = async (p) => (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).length;
  const active = (p) => p.evaluate(() => document.activeElement?.closest?.('[data-tkey]')?.dataset.tkey ?? null);
  const spaceRepeat = (p) => p.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', repeat: true, bubbles: true, cancelable: true })));

  // ⑦ 버그 재현 — 무료 · 상태 6 · 색 6 · 간격 6 · 글자 4
  const p = await enter32(T32);
  check('B.32 ⑦ 들어온 뒤 — Typography 머리 끔 · 접힘 · "Global 12개 · 변수 12개 만들기"', JSON.stringify(await head(p, 'gk:text')) === JSON.stringify({ on: 'false', open: 'false' }) && (await foot(p)) === '12 Global · Create 12 variables', `${JSON.stringify(await head(p, 'gk:text'))} ${await foot(p)}`);
  const n0 = await nPv(p);
  await p.click('#makeTree [data-tkey="gk:text"] .tr-name');
  const y0 = await p.evaluate(() => [window.scrollY, document.scrollingElement.scrollTop, document.getElementById('makeTree').closest('.sub-body, .screen, main')?.scrollTop ?? 0].join(','));
  const focusedByMouse = (await active(p)) === 'gk:text';
  await p.keyboard.press(' ');
  await p.waitForTimeout(350);
  const y1 = await p.evaluate(() => [window.scrollY, document.scrollingElement.scrollTop, document.getElementById('makeTree').closest('.sub-body, .screen, main')?.scrollTop ?? 0].join(','));
  check('B.32 ⑦ 머리 줄 이름을 마우스로 누른 뒤 Space → 머리 끔 그대로 · 접힘 · 만들 수 그대로 · 미리보기 안 보냄 · 스크롤 없음', focusedByMouse && JSON.stringify(await head(p, 'gk:text')) === JSON.stringify({ on: 'false', open: 'false' }) && (await foot(p)) === '12 Global · Create 12 variables' && (await nPv(p)) === n0 && y0 === y1, `${focusedByMouse} ${JSON.stringify(await head(p, 'gk:text'))} ${await foot(p)} ${n0}/${await nPv(p)} ${y0}/${y1}`);
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('ArrowDown');
  const back = await active(p);
  await p.keyboard.press(' ');
  await p.waitForTimeout(300);
  await answerPv32(p);
  check('B.32 ⑦ 이어서 ↑ ↓로 돌아온 뒤 Space → 머리 켬 · "Global 16개 · 변수 16개 만들기"', back === 'gk:text' && (await head(p, 'gk:text')).on === 'true' && (await foot(p)) === '16 Global · Create 16 variables', `${back} ${JSON.stringify(await head(p, 'gk:text'))} ${await foot(p)}`);
  // ⑨ 되풀이 Space — 키보드로 왔어도 바꾸지 않음
  await spaceRepeat(p);
  await p.waitForTimeout(20);
  check('B.32 ⑨ 되풀이 Space(repeat) → 바뀌지 않음', (await head(p, 'gk:text')).on === 'true');
  await p.keyboard.press(' ');
  await p.waitForTimeout(300);
  await answerPv32(p);
  check('B.32 ⑦ 다시 Space → 끔 · "Global 12개"', (await head(p, 'gk:text')).on === 'false' && (await foot(p)) === '12 Global · Create 12 variables', await foot(p));
  // ⑧ ↓로 Typography 머리에 간 뒤 Space → 켬
  await p.keyboard.press('Home');
  for (let i = 0; i < 30 && (await active(p)) !== 'gk:text'; i++) await p.keyboard.press('ArrowDown');
  await p.keyboard.press(' ');
  await p.waitForTimeout(300);
  await answerPv32(p);
  check('B.32 ⑧ Home · ↓로 Typography 머리 → Space → 켬(키보드는 그대로)', (await active(p)) === 'gk:text' && (await head(p, 'gk:text')).on === 'true' && (await foot(p)) === '16 Global · Create 16 variables', await foot(p));
  // ⑬ 마우스로 줄을 누른 뒤 Tab으로 나갔다 Shift+Tab으로 돌아와 Space → 바뀜
  await p.click('#makeTree [data-tkey="g:spacing/2"] .tr-lt');
  await p.keyboard.press(' ');
  const keep = await rowOn(p, 'g:spacing/2');
  await p.keyboard.press('Tab');
  const out = await active(p);
  await p.keyboard.press('Shift+Tab');
  const back2 = await active(p);
  await p.keyboard.press(' ');
  await p.waitForTimeout(20);
  check('B.32 ⑬ 줄을 마우스로 누른 뒤 Space는 그대로 → Tab으로 나갔다 Shift+Tab으로 돌아와 Space → 끔', keep === 'true' && out === null && back2 === 'g:spacing/2' && (await rowOn(p, 'g:spacing/2')) === 'false', `${keep} ${out} ${back2} ${await rowOn(p, 'g:spacing/2')}`);
  await p.keyboard.press(' ');
  await p.waitForTimeout(300);
  await answerPv32(p);
  // ⑩ 잠금 풀림 응답(manual → new) — 글자 줄은 켜지지 않음 · 켠 뒤 잠겼다 풀린 줄은 켬 그대로
  await p.keyboard.press('Home');
  for (let i = 0; i < 30 && (await active(p)) !== 'gk:text'; i++) await p.keyboard.press('ArrowDown');
  await p.keyboard.press(' '); // 글자 끔
  await p.waitForTimeout(300);
  await answerPv32(p, { 'spacing/4': { state: 'manual' }, 'font-size/12': { state: 'manual' } });
  const lockedNow = await p.getAttribute('#makeTree [data-tkey="g:spacing/4"] > .bv-switch', 'aria-disabled');
  // ⑨ 마우스로 잠긴 스위치를 누른 뒤 Space → 아무 일 없음
  const n1 = await nPv(p);
  const f1 = await foot(p);
  await p.$eval('#makeTree [data-tkey="g:spacing/4"]', (e) => e.scrollIntoView({ block: 'center' })); // 아래 고정 줄에 가리지 않게
  await p.click('#makeTree [data-tkey="g:spacing/4"] > .bv-switch', { force: true });
  await p.keyboard.press(' ');
  await p.waitForTimeout(300);
  check('B.32 ⑨ 마우스로 잠긴 스위치(직접 만든 변수)를 누른 뒤 Space → 아무 일 없음', lockedNow === 'true' && (await rowOn(p, 'g:spacing/4')) === 'false' && (await nPv(p)) === n1 && (await foot(p)) === f1 && (await head(p, 'gk:text')).on === 'false', `${lockedNow} ${await rowOn(p, 'g:spacing/4')} ${f1}/${await foot(p)}`);
  await answerPv32(p, { 'spacing/4': { state: 'new' }, 'font-size/12': { state: 'new' } }, true);
  await p.click('#makeTree [data-tkey="gk:text"] > .tr-car');
  await p.waitForTimeout(20);
  check('B.32 ⑩ 잠금 풀림 응답 — 글자 줄은 끈 채 · 켠 뒤 잠겼다 풀린 줄(spacing/4)은 켬 · 만들 수 그대로 12', (await rowOn(p, 'g:spacing/4')) === 'true' && (await rowOn(p, 'g:font-size/12')) === 'false' && (await head(p, 'gk:text')).on === 'false' && (await foot(p)) === '12 Global · Create 12 variables', `${await rowOn(p, 'g:spacing/4')} ${await rowOn(p, 'g:font-size/12')} ${await foot(p)}`);
  // 키보드로 줄을 옮긴 뒤 마우스가 창 밖으로 나감 → Space → 그대로(창 다시 들어옴 읽기를 부르지 않게 끝에서)
  await p.keyboard.press('Home');
  for (let i = 0; i < 30 && (await active(p)) !== 'gk:text'; i++) await p.keyboard.press('ArrowDown');
  await p.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' })));
  await p.keyboard.press(' ');
  await p.waitForTimeout(20);
  check('B.32 키보드로 줄을 옮긴 뒤 마우스가 창을 떠남(documentElement pointerleave) → Space → 그대로', (await active(p)) === 'gk:text' && (await head(p, 'gk:text')).on === 'false');
  await p.close();

  // ⑫ 마우스로 [변수 만들기]를 눌러 들어온 직후(스크립트가 첫 줄에 포커스) Space → 첫 줄 그대로(글자만 — 첫 줄 = Typography 머리)
  {
    const q = await enter32(T32.filter((tk) => tk.category === 'fontSize'));
    const first = await active(q);
    await q.keyboard.press(' ');
    await q.waitForTimeout(300);
    check('B.32 ⑫ 마우스로 들어온 직후(첫 줄 = Typography 머리 포커스) Space → 끔 그대로 · 미리보기 없음', first === 'gk:text' && (await head(q, 'gk:text')).on === 'false' && (await locked(q, '#btnMakeRun')), `${first} ${JSON.stringify(await head(q, 'gk:text'))}`);
    await q.close();
  }

  // ①–⑥ 유료 Text Style 탭 — 후보 2
  const S1 = { name: 'body/medium', fontSize: 14, lineHeight: 20, letterSpacing: 0, family: 'Inter', style: 'Regular', count: 3, nodeIds: ['t1'] };
  const S2 = { name: 'heading/small', fontSize: 20, lineHeight: 28, letterSpacing: 0, family: 'Inter', style: 'Bold', count: 2, nodeIds: ['t2'] };
  const S3 = { name: 'heading/large', fontSize: 32, lineHeight: 40, letterSpacing: 0, family: 'Inter', style: 'Bold', count: 1, nodeIds: ['t3'] };
  {
    const q = await enter32(T32.slice(6, 8), 'paid', { styles: [S1, S2] });
    const scReq = (await sent(q, 'SCAN_TEXT_STYLES')).at(-1).reqId;
    const tsOn = () => q.$$eval('#makeTree [data-tkey^="t:"] > .bv-switch', (e) => e.map((x) => x.getAttribute('aria-checked') === 'true'));
    await q.click('#makeTab-ts');
    await q.waitForTimeout(20);
    check('B.32 ① 유료 · 후보 2 → 처음 모두 끔 · 만들 수에 " · 스타일" 없음 · 탭 수 2', JSON.stringify(await tsOn()) === '[false,false]' && !(await q.textContent('#makeCount')).includes('text style') && (await tabsOf(q)).includes('Text Style2*'), `${JSON.stringify(await tsOn())} ${await q.textContent('#makeCount')} ${JSON.stringify(await tabsOf(q))}`);
    await q.click('#makeTree [data-tkey^="t:"] > .bv-switch');
    await q.waitForTimeout(20);
    check('B.32 ② 줄 하나 켬 → " · 텍스트 스타일 1개"', JSON.stringify(await tsOn()) === '[true,false]' && (await q.textContent('#makeCount')).endsWith(' · 1 text style'), await q.textContent('#makeCount'));
    await q.click('#makeAllOn');
    await q.waitForTimeout(20);
    const allOn = (await q.textContent('#makeCount')).endsWith(' · 2 text styles') && JSON.stringify(await tsOn()) === '[true,true]';
    await q.click('#makeAllOff');
    await q.waitForTimeout(20);
    check('B.32 ③ 모두 켜기 → 스타일 2개 · 모두 끄기 → 0(꼬리 없음)', allOn && JSON.stringify(await tsOn()) === '[false,false]' && !(await q.textContent('#makeCount')).includes('text style'), await q.textContent('#makeCount'));
    // ④ 같은 기준 다시 읽기 — S1만 켠 채, 새 후보 S3 · 사라진 S2
    await q.click('#makeTree [data-tkey^="t:"] > .bv-switch');
    await recv(q, { type: 'TEXT_STYLE_CANDIDATES', reqId: scReq, warnings: [], existing: [], styles: [S1, S3] });
    await q.waitForTimeout(30);
    const names = await q.$$eval('#makeTree [data-tkey^="t:"]', (e) => e.map((r) => [r.querySelector('.vchip .al')?.textContent, r.querySelector(':scope > .bv-switch').getAttribute('aria-checked')]));
    check('B.32 ④ 같은 기준 다시 읽기 → 켠 줄(body/medium) 이어받음 · 새 후보(heading/large)는 끔', JSON.stringify(names) === JSON.stringify([['→ body/medium', 'true'], ['→ heading/large', 'false']]) && (await q.textContent('#makeCount')).endsWith(' · 1 text style'), JSON.stringify(names));
    // 사라진 S2가 다시 와도 끔(지운 sig)
    await recv(q, { type: 'TEXT_STYLE_CANDIDATES', reqId: scReq, warnings: [], existing: [], styles: [S1, S2] });
    await q.waitForTimeout(30);
    check('B.32 ④ 사라졌던 후보가 다시 와도 끔(지운 sig는 켬을 잃음)', JSON.stringify(await tsOn()) === '[true,false]', JSON.stringify(await tsOn()));
    await q.close();
  }
  {
    // ⑤ n = 0 · 스타일만 → 주 버튼 잠금 "만들 값을 켜 주세요"(글은 [변수 만들기]) → 켜면 [스타일 1개 만들기]
    const q = await enter32([], 'paid', { styles: [S1] });
    const tabs = await tabsOf(q);
    if (!tabs.some((x) => x.endsWith('*') && x.startsWith('Text Style'))) await q.click('#makeTab-ts');
    await q.waitForTimeout(20);
    const lk = (await locked(q, '#btnMakeRun')) && (await q.textContent('#btnMakeRun')) === 'Create variables' && (await lockMsg(q, '#btnMakeRun')) === 'Turn on values to create';
    await q.click('#makeTree [data-tkey^="t:"] > .bv-switch');
    await q.waitForTimeout(20);
    check('B.32 ⑤ n = 0 · 스타일만 → 처음 잠금 "만들 값을 켜 주세요"([변수 만들기]) → 켜면 [스타일 1개 만들기] 풀림', lk && !(await locked(q, '#btnMakeRun')) && (await q.textContent('#btnMakeRun')) === 'Create 1 text style' && (await q.textContent('#makeCount')) === '1 text style', `${lk} ${JSON.stringify(tabs)} ${await q.textContent('#btnMakeRun')} ${await q.textContent('#makeCount')}`);
    await q.close();
  }
  // B.61 — Text Style 줄: ① Global Typography 동기화 · ② 개별 선택 · 결정 B(noVars) · ③ 무료(ia-v4 §4.3 "Global 동기화 · 개별 선택")
  {
    const tsOnOf = (q) => q.$$eval('#makeTree [data-tkey^="t:"] > .bv-switch', (e) => e.map((x) => x.getAttribute('aria-checked') === 'true'));
    const toTab = async (q, t) => { await q.click(`#makeTab-${t}`); await q.waitForTimeout(30); };
    const typoHead = async (q) => { await toTab(q, 'global'); await q.click('#makeTree [data-tkey="gk:text"] > .bv-switch'); await q.waitForTimeout(40); await answerPv32(q); };
    const headOn = async (q) => { await toTab(q, 'global'); return (await head(q, 'gk:text')).on === 'true'; };
    const scanAnswer = async (q, styles) => { await recv(q, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(q, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles }); await q.waitForTimeout(40); };
    const FS = T32.slice(12, 14); // 글자 종류(font-size) 2줄
    {
      // ① 후보가 늦게 옴 — Typography를 먼저 켜고 후보가 뒤에 와도 켬
      const q = await enter32(FS, 'paid');
      await typoHead(q);
      const on1 = await headOn(q);
      await scanAnswer(q, [S1, S2]);
      await toTab(q, 'ts');
      check('B.61 ① 늦게 온 후보 — Global Typography 켬을 따라 Text Style 줄 모두 켬 · 만들 수 " · 텍스트 스타일 2개"', on1 && JSON.stringify(await tsOnOf(q)) === '[true,true]' && (await q.textContent('#makeCount')).endsWith(' · 2 text styles'), `${on1} ${JSON.stringify(await tsOnOf(q))} ${await q.textContent('#makeCount')}`);
      // ① 머리 스위치 켬 → 끔 → 켬
      await typoHead(q);
      const offHead = !(await headOn(q));
      await toTab(q, 'ts');
      const off = JSON.stringify(await tsOnOf(q));
      await typoHead(q);
      await toTab(q, 'ts');
      check('B.61 ① 머리 스위치 끔 → Text Style 모두 끔 · 다시 켬 → 모두 켬', offHead && off === '[false,false]' && JSON.stringify(await tsOnOf(q)) === '[true,true]', `${offHead} ${off} ${JSON.stringify(await tsOnOf(q))}`);
      // ② 개별 선택 — 첫 줄을 직접 끔 → Global을 껐다 켜도 그 줄만 끔 유지
      await q.click('#makeTree [data-tkey^="t:"] > .bv-switch');
      await q.waitForTimeout(30);
      const u1 = JSON.stringify(await tsOnOf(q));
      await typoHead(q);
      await toTab(q, 'ts');
      const u2 = JSON.stringify(await tsOnOf(q));
      await typoHead(q);
      await toTab(q, 'ts');
      check('B.61 ② 직접 끈 줄은 Global 끔 → 켬에도 끔 유지(건드리지 않은 줄만 따라감)', u1 === '[false,true]' && u2 === '[false,false]' && JSON.stringify(await tsOnOf(q)) === '[false,true]', `${u1} ${u2} ${JSON.stringify(await tsOnOf(q))}`);
      // ② Text Style 탭 모두 끄기 = 모든 줄 개별 선택 → Global 켬이어도 끔
      await q.click('#makeAllOff');
      await q.waitForTimeout(30);
      await typoHead(q);
      await typoHead(q);
      await toTab(q, 'ts');
      check('B.61 ② Text Style 탭 "모두 끄기" 뒤에는 Global을 껐다 켜도 모두 끔', (await headOn(q)) && (await toTab(q, 'ts'), JSON.stringify(await tsOnOf(q))) === '[false,false]', JSON.stringify(await tsOnOf(q)));
      // ② 사라졌다 다시 온 후보 — 개별 선택을 잃고 ①을 따름(Global 켬 → 켬)
      await scanAnswer(q, [S1]);
      await scanAnswer(q, [S1, S2]);
      await toTab(q, 'ts');
      check('B.61 ② 사라졌다 다시 온 후보(heading/small)는 Global 동기화(켬)를 따르고, 남은 후보는 개별 선택(끔) 유지', JSON.stringify(await tsOnOf(q)) === '[false,true]', JSON.stringify(await tsOnOf(q)));
      await q.close();
    }
    {
      // ① 재진입 — 나갔다 들어와도 그 순간의 Global Typography 상태로 계산
      const q = await enter32(FS, 'paid', { styles: [S1, S2] });
      await typoHead(q);
      await q.click('#btnSubBack');
      await q.waitForTimeout(40);
      await q.click('#btnGoMake');
      await q.waitForTimeout(40);
      const ex = (await sent(q, 'EXTRACT')).at(-1);
      await recv(q, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: FS });
      await q.waitForTimeout(40);
      await answerPv32(q);
      await scanAnswer(q, [S1, S2]);
      const h = await headOn(q);
      await toTab(q, 'ts');
      const rows = await tsOnOf(q);
      check('B.61 ① 재진입 — Text Style 줄 켬 = 그 순간 Global Typography 머리 상태', rows.length === 2 && rows.every((x) => x === h), `${h} ${JSON.stringify(rows)}`);
      await q.close();
    }
    {
      // 결정 B — 글자 줄 없음 · Text Style만 직접 켬 → CREATE_TEXT_STYLES{noVars: true}
      const q = await enter32([], 'paid', { styles: [S1] });
      await toTab(q, 'ts');
      await q.click('#makeTree [data-tkey^="t:"] > .bv-switch');
      await q.waitForTimeout(30);
      await q.click('#btnMakeRun');
      await q.waitForTimeout(60);
      const m = (await sent(q, 'CREATE_TEXT_STYLES')).at(-1);
      check('B.61 결정 B — Global 글자 줄 없이 Text Style만 직접 켬 → 실행이 noVars: true로 보냄(스타일만)', !!m && m.noVars === true && m.styles.length === 1, JSON.stringify(m ?? null));
      await q.close();
    }
    {
      // 결정 B 반대 — Global Typography 켬(동기화로 Text Style 켬) → noVars 없음(변수 만들고 연결)
      const q = await enter32(FS, 'paid', { styles: [S1] });
      await typoHead(q);
      await q.click('#btnMakeRun');
      await q.waitForTimeout(60);
      const ct = (await sent(q, 'CREATE_TOKENS')).filter((x) => !x.preview).at(-1);
      if (ct) await recv(q, { type: 'CREATE_RESULT', reqId: ct.reqId, preview: false, created: FS.length, updated: 0, summary: '', roles: 0, skippedManual: 0 });
      await q.waitForTimeout(80);
      const m = (await sent(q, 'CREATE_TEXT_STYLES')).at(-1);
      check('B.61 Global Typography 켬 → 실행에 텍스트 스타일 단계가 생기고 noVars 없음(글자 변수 연결)', !!ct && !!m && m.noVars === undefined && m.styles.length === 1, JSON.stringify({ ct: !!ct, m: m ?? null }));
      await q.close();
    }
    {
      // ③ 무료 — Global Typography를 켜도 Text Style 줄 · 스캔 · 스타일 만들기 없음(글자 변수는 그대로)
      const q = await enter32(FS, 'free');
      await typoHead(q);
      const h = await headOn(q);
      const rows = await q.$$eval('#makeTree [data-tkey^="t:"]', (e) => e.length);
      await q.click('#btnMakeRun');
      await q.waitForTimeout(60);
      const ct = (await sent(q, 'CREATE_TOKENS')).filter((x) => !x.preview).at(-1);
      if (ct) await recv(q, { type: 'CREATE_RESULT', reqId: ct.reqId, preview: false, created: FS.length, updated: 0, summary: '', roles: 0, skippedManual: 0 });
      await q.waitForTimeout(80);
      check('B.61 ③ 무료 — Typography 켬이어도 Text Style 줄 0 · SCAN_TEXT_STYLES 0 · CREATE_TEXT_STYLES 0 · 글자 변수 만들기(CREATE_TOKENS globalOnly)는 감', h && rows === 0 && (await sent(q, 'SCAN_TEXT_STYLES')).length === 0 && (await sent(q, 'CREATE_TEXT_STYLES')).length === 0 && !!ct && ct.globalOnly === true, JSON.stringify({ h, rows, scan: (await sent(q, 'SCAN_TEXT_STYLES')).length, cts: (await sent(q, 'CREATE_TEXT_STYLES')).length, g: ct?.globalOnly }));
      await q.close();
    }
    // B.100 — 굵기 줄(기본 끔 · 곳 수 자리 "스타일만") · 굵기 줄만 켜도 Text Style 켬(①) · 실행 varTokens = 켠 글자 줄 · rowTokens = 글자 줄 모두(ia-v4 §4.3 "굵기 줄" · "켠 속성만")
    {
      const FW = [...FS, { name: 'font-weight/700', category: 'fontWeight', value: 700, sources: ['fontWeight'], count: 3 }];
      const q = await enter32(FW, 'paid', { styles: [S1] });
      await toTab(q, 'global');
      await q.click('#makeTree [data-tkey="gk:text"] > .tr-car'); // 꺼져 접힌 Typography 펼치기(켜지 않음)
      await q.waitForTimeout(30);
      const k = 'g:font-weight/700';
      const off0 = (await rowOn(q, k)) === 'false';
      const tail = await q.$eval(`#makeTree [data-tkey="${k}"]`, (r) => r.textContent);
      const cut = await q.$eval(`#makeTree [data-tkey="${k}"] > .tr-lt`, (e) => e.scrollWidth > e.clientWidth + 1); // 칩 열 96의 왼쪽 글 칸에 잘리지 않음
      const order = await q.$$eval('#makeTree [data-tkey^="g:font-"]', (e) => e.map((r) => r.dataset.tkey));
      await q.click(`#makeTree [data-tkey="${k}"] > .bv-switch`);
      await q.waitForTimeout(40);
      await answerPv32(q);
      await toTab(q, 'ts');
      const tsOn = JSON.stringify(await tsOnOf(q));
      check('B.100 굵기 줄 — 처음 끔 · 곳 수 자리 "스타일만"(곳 수 없음 · 잘리지 않음) · font-size 다음 · 굵기 줄만 켜도 Text Style 줄 켬(①)', off0 && tail.includes('Styles') && !cut && !/\d+ spots?\b/.test(tail) && order.at(-1) === k && tsOn === '[true]', JSON.stringify({ off0, tail, cut, order, tsOn }));
      await q.click('#btnMakeRun');
      await q.waitForTimeout(60);
      const ct = (await sent(q, 'CREATE_TOKENS')).filter((x) => !x.preview).at(-1);
      if (ct) await recv(q, { type: 'CREATE_RESULT', reqId: ct.reqId, preview: false, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0 });
      await q.waitForTimeout(80);
      const m = (await sent(q, 'CREATE_TEXT_STYLES')).at(-1);
      check('B.100 실행 — CREATE_TEXT_STYLES{varTokens: [font-weight/700] · rowTokens: 글자 줄 모두} · noVars 없음 · CREATE_TOKENS는 켠 굵기 줄만', !!m && m.noVars === undefined && JSON.stringify(m.varTokens) === '["font-weight/700"]' && JSON.stringify([...(m.rowTokens ?? [])].sort()) === JSON.stringify(FW.map((x) => x.name).sort()) && !(ct?.tokens ?? []).some((x) => x.name !== 'font-weight/700'), JSON.stringify({ m: m ? { varTokens: m.varTokens, rowTokens: m.rowTokens, noVars: m.noVars } : null, ct: ct?.tokens?.map((x) => x.name) }));
      await q.close();
    }
    // B.101 HS-D7 — Text Style 탭 변수 안내 줄(켠 Global 글자 줄 0 · 켤 수 있는 글자 줄 있음 · 줄 있음 · 트리 보임) · ⓘ 글(ia-v4 §4.3 Text Style 도구 줄)
    {
      const hint = (q) => q.evaluate(() => { const e = document.getElementById('makeTsHint'); return e && !e.hidden && e.offsetParent !== null ? e.textContent : null; });
      const HINT = 'Turn on Typography in Global to connect variables';
      const q = await enter32(FS, 'paid', { styles: [S1, S2] });
      await toTab(q, 'ts');
      const h0 = await hint(q);
      const tip = await q.getAttribute('#makeInfo', 'data-tip');
      const pos = await q.evaluate(() => { const e = document.getElementById('makeTsHint'); const cs = getComputedStyle(e); return { next: e.nextElementSibling?.id, bb: cs.borderBottomWidth, bt: cs.borderTopWidth, bg: cs.backgroundColor, r: cs.borderTopLeftRadius }; });
      check('B.101 HS-D7 ① 글자 줄 끔 → Text Style 탭 트리 위 안내 줄(글 · #makeTabNote 앞 · 아래 1px 선만 — 카드 아님) · ⓘ 새 글', h0 === HINT && pos.next === 'makeTabNote' && pos.bb === '1px' && pos.bt === '0px' && pos.bg === 'rgba(0, 0, 0, 0)' && pos.r === '0px' && tip === 'Double-click a name to edit it. Only properties turned on in Global › Typography get variables.', JSON.stringify({ h0, pos, tip }));
      await typoHead(q);
      const gNone = await hint(q);
      await toTab(q, 'ts');
      const h1 = await hint(q);
      await typoHead(q);
      await toTab(q, 'ts');
      const h2 = await hint(q);
      check('B.101 HS-D7 ② Global 탭엔 없음 · Typography 켬 → 사라짐 · 다시 끔 → 다시 보임', gNone === null && h1 === null && h2 === HINT, JSON.stringify({ gNone, h1, h2 }));
      // ③ Text Style 줄만 켬(개별 선택) → 안내 줄 그대로 · 실행은 값만(noVars). 결과 화면은 showTree 조건으로 숨음(결과 화면 장면은 연결 단계까지 답해야 해 여기서는 보지 않음)
      await q.click('#makeAllOn');
      await q.waitForTimeout(40);
      const h3 = await hint(q);
      await q.click('#btnMakeRun');
      await q.waitForTimeout(60);
      for (const ct of (await sent(q, 'CREATE_TOKENS')).filter((x) => !x.preview)) await recv(q, { type: 'CREATE_RESULT', reqId: ct.reqId, preview: false, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0 });
      await q.waitForTimeout(60);
      const m = (await sent(q, 'CREATE_TEXT_STYLES')).at(-1);
      check('B.101 HS-D7 ③ Text Style 줄 모두 켜도 줄 그대로 · 실행은 그대로 noVars(값만)', h3 === HINT && !!m && m.noVars === true, JSON.stringify({ h3, noVars: m?.noVars }));
      await q.close();
    }
    {
      const hint = (q) => q.evaluate(() => { const e = document.getElementById('makeTsHint'); return !!e && !e.hidden && e.offsetParent !== null; });
      // ④ 켤 수 있는 글자 줄 없음(Global에 글자 종류 0) → 없음
      let q = await enter32(T32.slice(0, 2), 'paid', { styles: [S1] });
      await toTab(q, 'ts');
      const noText = await hint(q);
      await q.close();
      // ⑤ 흐린 줄만(소수 크기) → 없음
      q = await enter32(FS, 'paid', { styles: [], decimalRows: [{ fontSize: 13.5, lineHeight: 20, letterSpacing: 0, family: 'Inter', style: 'Regular', count: 2, nodeIds: ['t9'] }] });
      await toTab(q, 'ts');
      const dec = await hint(q);
      await q.close();
      // ⑥ 세는 중(후보 응답 전) → 없음
      q = await enter32(FS, 'paid');
      await toTab(q, 'ts');
      const counting = (await visible(q, '#makeTabNote')) && !(await hint(q));
      await q.close();
      check('B.101 HS-D7 ④ 글자 줄 없음 · ⑤ 흐린 줄만 · ⑥ 세는 중 → 안내 줄 없음', !noText && !dec && counting, JSON.stringify({ noText, dec, counting }));
    }
  }
}

// B.20 UW-D2 — {undo}는 기기에 따라: Mac ⌘Z · 그 밖 Ctrl+Z(정적 글 rename.footNote로 본다)
{
  const p = await open(560, 'variables');
  const mac = await p.$eval('[data-i18n="rename.footNote"]', (e) => e.textContent);
  await pinPlatform(p, 'Win32');
  await p.reload();
  await p.waitForTimeout(60);
  const win = await p.$eval('[data-i18n="rename.footNote"]', (e) => e.textContent);
  check('B.20 UW-D2 {undo} — Mac "⌘Z로 되돌릴 수 있어요" · Windows "Ctrl+Z로 되돌릴 수 있어요"', mac === 'Only layer names change · ⌘Z to undo' && win === 'Only layer names change · Ctrl+Z to undo', JSON.stringify([mac, win]));
  await p.close();
}

// A.26 → B20-D7 — 내보내기 상태 줄: 겹친 이름이 있어도 늘 "파일을 저장했어요"(ok) — 꼬리 없음(ia-v4 B.20 B20-D7)
{
  const p = await open(560, 'variables');
  const css = ':root {\n  --color-gray-0: #ffffff;\n}\n';
  const st = async (m) => { await recv(p, { type: 'EXPORT_RESULT', format: 'css', content: css, clashes: [], globalDupes: [], ...m }); await p.waitForTimeout(20); return p.$eval('#exportStatus', (e) => [e.textContent, e.className]); };
  const a = await st({});
  const b = await st({ globalDupes: ['color/blue/500', 'color/gray/0'], globalDupesFrom: 'DSL UI 재확인' });
  const c = await st({ globalDupes: ['a', 'b', 'c', 'd', 'e'] });
  const d = await st({ clashes: ['color/primary'], globalDupes: ['a'], globalDupesFrom: 'G' });
  check('B20-D7 내보내기 상태 줄 — 네 경우 모두 "파일을 저장했어요" · status ok',
    [a, b, c, d].every((x) => x[0] === 'File saved' && x[1] === 'status ok'),
    JSON.stringify([a, b, c, d]));
  await p.close();
}

// B.122 SC-D1–SC-D3 — 상태 줄 색: 경고 = warning · 성공 = success · 보통 = text-secondary(계산된 색 · ia-v4 §2.15)
{
  const p = await open(560, 'variables');
  const tok = (name) => p.evaluate((n) => { const e = document.createElement('span'); e.style.color = `var(${n})`; document.body.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c; }, name);
  const col = (sel) => p.$eval(sel, (e) => [e.className, getComputedStyle(e).color]);
  const [warn, ok, plain] = [await tok('--color-state-warning'), await tok('--color-state-success'), await tok('--color-text-secondary')];
  await recv(p, { type: 'EXPORT_RESULT', format: 'css', content: ':root {\n  --color-gray-0: #ffffff;\n}\n', clashes: [], globalDupes: [] });
  await p.waitForTimeout(20);
  const okLine = await col('#exportStatus');
  await goTab(p, 'settings');
  await p.waitForTimeout(40);
  await p.fill('#licenseKey', '');
  await p.click('#btnVerify');
  await p.waitForTimeout(20);
  const warnLine = await col('#licenseStatus');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'none', userId: 'u-1', userName: 'A' }); // B.126 — 로그인돼 있어야 확인 중 글(보통 회색)
  await p.fill('#licenseKey', 'KEY-1');
  await p.click('#btnVerify');
  await p.waitForTimeout(20);
  const plainLine = await col('#licenseStatus');
  const makeWarn = await col('#makeWarn');
  check('B.122 상태 줄 색 — 경고 주황 · 성공 초록 · 보통 회색(#makeWarn도 주황)',
    warnLine[0] === 'status warn' && warnLine[1] === warn && okLine[0] === 'status ok' && okLine[1] === ok && plainLine[1] === plain && makeWarn[1] === warn && warn !== plain && ok !== plain,
    JSON.stringify({ warn, ok, plain, warnLine, okLine, plainLine, makeWarn }));
  await p.close();
}

// S-2(ia-v4 §2.9 · B.39) — 용도 예외는 연결할 곳이다: "용도 맞출 값"(u) · 사유 scope-add · 태그 "있는 변수 · 용도 더함"은 없다(B.33을 대신함)
// 카드 1 세 모습 · 연결 화면 머리 · 만들기 화면 버튼 표 · 결과 문장(g = 0). SHOT_DIR이 있으면 정밀 시안과 대조할 화면을 찍는다(s2-*.png).
const s2Shot = async (p, name) => { if (process.env.SHOT_DIR) await p.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); };
{
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
  const first = '#selCards .sel-card >> nth=0';
  const sub = async (extra) => {
    await recv(p, { ...preview(ap.reqId), candidates: [], bound: 0, ...extra });
    await recv(p, tsPrev(ap.reqId));
    await p.waitForTimeout(80);
    return p.textContent(first);
  };
  const title = () => p.locator(first).locator('.t').textContent();
  const fillCand = (i, extra = {}) => cand(`k${i}`, 'fills', 'new:color/background/default', 'color/background/default', '#111111', { index: 0, variableValue: '#111111', resolvedType: 'COLOR', scopeAdd: 'ALL_FILLS', newRole: { name: 'color/background/default', globalId: 'g9', scopes: ['FRAME_FILL', 'SHAPE_FILL'] }, newRoleGlobalName: 'color/gray/900', ...extra });
  const kNodes = [1, 2, 3].map((i) => ({ id: `k${i}`, name: `k${i}`, type: 'FRAME', depth: 0, parentId: null }));
  // 예 (나) — 선 색만 켠 플러그인 Global + 같은 색 채움 3곳: 연결할 곳만(n = 0)
  const a = await sub({ candidates: [1, 2, 3].map((i) => fillCand(i)), bound: 3, nodes: kNodes });
  check('S-2 카드 1 예 (나) 연결할 곳만 — "연결할 곳 3곳" · "Color 3" · [3곳 연결](주 버튼 → 연결 화면) · "용도 맞출 값" · [data-k="scope"] 없음',
    (await title()) === '3 spots to connect' && a.includes('Color 3') && !a.includes('용도 맞출 값') && !a.includes('to create') && (await p.$('#selCards [data-k="scope"]')) === null && (await p.textContent('[data-k="todo-link"]')) === 'Connect 3 spots' && (await p.$eval('[data-k="todo-link"]', (b) => b.classList.contains('primary'))) && (await p.textContent('#btnGoMake')) === 'Create variables' && !(await makeHot(p)), a);
  await s2Shot(p, 's2-A2');
  await p.click('[data-k="todo-link"]');
  await p.waitForTimeout(60);
  check('S-2 연결 화면 머리 — "Card · 연결할 곳 3곳" · 줄 "color/background/default 3곳"(새 Semantic "N" — 용도를 더하는 줄에 따로 표시 없음)',
    (await p.textContent('#subRight')) === 'Card · 3 spots to connect' && JSON.stringify(await bindList(p)) === JSON.stringify(['Color 3 spots', ['color/background/default', '3 spots', true]]) && (await named(p, '#btnApplyConfirm', 'Connect 3 spots')), `${await p.textContent('#subRight')} ${JSON.stringify(await bindList(p))}`);
  await s2Shot(p, 's2-E1');
  await p.click('#btnApplyConfirm');
  const as = (await sent(p, 'APPLY_SELECTED')).at(-1);
  check('S-2 연결 — APPLY_SELECTED 자리마다 scopeAdd · newRole이 실린다(유료도 용도를 더한다)', as?.items?.length === 3 && as.items.every((it) => it.scopeAdd === 'ALL_FILLS' && it.newRole?.globalId === 'g9'), JSON.stringify(as?.items?.[0]));
  await recv(p, { type: 'APPLY_RESULT', reqId: as.reqId, bound: 3, skipped: 0, reasons: {}, skips: [], newRoles: 1 });
  await p.waitForTimeout(450);
  // 연결할 곳 + 새로 만들 값 — 제목에 둘 다 · 버튼은 [{n}개 만들고 {p}곳 연결 →] 하나(p = 연결할 곳 3 + q 5)
  const ap2 = (await sent(p, 'APPLY')).at(-1);
  const sub2 = async (extra) => { await recv(p, { ...preview(ap2.reqId), candidates: [], bound: 0, ...extra }); await recv(p, tsPrev(ap2.reqId)); await p.waitForTimeout(80); return p.textContent(first); };
  const both = await sub2({ candidates: [c('itemSpacing'), c('paddingLeft'), c('paddingRight')], bound: 3, counts: { 'no-match': { color: 5, text: 4 } }, reasons: { 'no-match': 9 }, make: [mkv('color', '#111111', { [FILL_G]: 3 }), mkv('color', '#ffffff', { [FILL_G]: 2 })] });
  check('S-2 카드 1 둘 다 — "연결할 곳 3곳 · 새로 만들 값 2개" · "Spacing 3" · [2개 만들고 8곳 연결 →] 하나([3곳 연결] 없음 · 글자 no-match 4곳은 세지 않음)',
    (await title()) === '3 spots to connect · 2 values to create' && both.includes('Spacing 3') && (await p.textContent('[data-k="todo-make"]')) === 'Create 2, connect 8 →' && (await p.$('#selCards [data-k="todo-link"]')) === null && (await primaries(p)) === 1 && (await makeHot(p)), both);
  await s2Shot(p, 's2-A1');
  // 새로 만들 값만(m = 0) — 제목 "새로 만들 값 {n}개" · 둘째 줄 없음
  const only = await sub2({ counts: { 'no-match': { color: 5 } }, reasons: { 'no-match': 5 }, make: [mkv('color', '#111111', { [FILL_G]: 3 }), mkv('color', '#ffffff', { [FILL_G]: 2 })] });
  check('S-2 카드 1 만들 값만 — "새로 만들 값 2개" · 둘째 줄 없음 · [2개 만들고 5곳 연결 →]',
    (await title()) === '2 values to create' && (await p.locator(first).locator('.s').count()) === 0 && (await p.textContent('[data-k="todo-make"]')) === 'Create 2, connect 5 →', only);
  await s2Shot(p, 's2-A3');
  // 추출이 토큰을 내지 않는 자리(여백 0 · 소수 간격)는 제목 m에는 들고 버튼 p에서는 빠진다(N1)
  await sub2({ candidates: [cand('n1', 'paddingLeft', 'z0', 'space/0', '0'), cand('n1', 'itemSpacing', 'h', 'space/12.5', '12.5'), c('itemSpacing')], bound: 3, make: [mkv('gap', 16, { GAP: 2 })] });
  check('S-2 카드 1 p — 여백 0 · 소수 간격 후보는 m에 들고 p에서 빠짐: "연결할 곳 3곳 · 새로 만들 값 1개" · [1개 만들고 3곳 연결 →]', (await title()) === '3 spots to connect · 1 value to create' && (await p.textContent('[data-k="todo-make"]')) === 'Create 1, connect 3 →', await p.textContent(first));
  // 글자 no-match만 남음 → ✓(SC-D32 ⑥)
  const txt = await sub2({ counts: { 'no-match': { text: 4 } }, reasons: { 'no-match': 4 } });
  check('S-2 카드 1 글자 값만 남음(m = n = 0) → "✓ 찾은 값은 모두 연결돼 있어요" · 본문 버튼 없음 · 할 일 첫 칸 [변수 보기]', txt.includes('✓ All found values are connected') && (await p.locator(first).locator('.sel-body button').count()) === 0 && (await p.textContent('#btnGoMake')) === 'View variables', txt);
  await p.close();
}
{
  // 만들기 화면 — 줄 "{n}곳" · 태그 · 버튼 표 5–10(§2.9) · 결과 문장(g = 0)
  const openMake = async (tier, tokens, pvAns) => {
    const p = await open(560, 'select');
    await recv(p, { type: 'LICENSE_STATUS', tier, unlimited: tier === 'paid', source: 'dev' });
    await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(1, 0), ids: ['w1'], firstName: 'Card' });
    await p.waitForTimeout(450);
    const su = (await sent(p, 'SCAN_USAGE')).at(-1);
    if (su) await recv(p, usageResult(su.reqId, {}));
    await goSub(p, 'make');
    await p.waitForTimeout(50);
    const ex = (await sent(p, 'EXTRACT')).at(-1);
    await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens });
    const sc = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
    if (sc) await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc.reqId, warnings: [], existing: [], styles: [] });
    await p.waitForTimeout(80);
    await answerPv(p, pvAns);
    return p;
  };
  // 마지막 미리보기에 답한다 — 켠 줄이 없으면(빈 자리 0인 값만 — 기본 끔) 미리보기를 보내지 않으므로 줄을 켠 뒤 다시 부른다.
  // 모두 켜기 — 줄이 모두 꺼져 접힌 머리(▸)는 펼친다(줄 숫자를 읽으려고)
  const allOn = async (p) => {
    await p.click('#makeAllOn');
    await p.$$eval('#makeTree .tr-head[aria-expanded="false"] > .tr-car', (cs) => cs.forEach((c) => c.click()));
    await p.waitForTimeout(250); // 켠 줄로 미리보기를 다시 보낼 때까지
  };
  const answerPv = async (p, pvAns) => {
    const pv = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
    if (pv) await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, summary: '', skippedManual: 0, roleRows: [], ...pvAns });
    await p.waitForTimeout(60);
  };
  const foot = async (p) => `${await p.textContent('#makeCount')} · ${await p.textContent('#btnMakeRun')}`;
  const NEW2 = [
    { name: 'color/gray/950', category: 'color', value: '#111111', sources: ['fill'], count: 3, uses: [{ name: 'color/background', count: 3 }], freeBy: { [FILL_G]: 3 } },
    { name: 'color/gray/0', category: 'color', value: '#FFFFFF', sources: ['fill'], count: 2, uses: [{ name: 'color/background', count: 2 }], freeBy: { [FILL_G]: 2 } },
  ];
  // 예 (가) — 새로 만들 값 2개 · 5곳: 5번 [{g}개 만들고 {p}곳 연결]
  let p = await openMake('paid', NEW2, { created: 2, updated: 0, roles: 2, tokenStates: { 'color/gray/950': { state: 'new' }, 'color/gray/0': { state: 'new' } } });
  check('S-2 만들기 화면 예 (가) — 줄 "3곳" · "2곳"(Layer 없음) · "Global 2개 · Semantic 2개" · 5번 [2개 만들고 5곳 연결]',
    (await p.textContent('#makeTree [data-tkey="g:color/gray/950"] .tr-lt')) === '3 spots' && (await p.textContent('#makeTree [data-tkey="g:color/gray/0"] .tr-lt')) === '2 spots' && !(await p.textContent('#makeTree')).includes('Layer') && (await foot(p)) === '2 Global · 2 Semantic · Create 2, connect 5' && !(await locked(p, '#btnMakeRun')), await foot(p));
  await s2Shot(p, 's2-B1');
  await p.click('#makeOptLink'); // 바로 연결 끔 → 7번
  await p.waitForTimeout(30);
  check('S-2 버튼 7번 — g ≥ 1 · 바로 연결 끔 → [변수 2개 만들기]', (await p.textContent('#btnMakeRun')) === 'Create 2 variables' && !(await locked(p, '#btnMakeRun')));
  await p.click('#makeOptLink');
  await p.waitForTimeout(30);
  // 실행 → 결과 문장 "Global 2개 · Semantic 2개 · 5곳 연결"
  await p.click('#btnMakeRun');
  await p.waitForTimeout(50);
  let cr = (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1);
  await recv(p, { type: 'CREATE_RESULT', reqId: cr.reqId, created: 2, updated: 0, summary: '', roles: 2, skippedManual: 0 });
  await p.waitForTimeout(80);
  let ap = (await sent(p, 'APPLY')).filter((m) => m.preview === false).at(-1);
  check('S-2 예 (가) 실행 연결 단계 — 켠 줄의 값 · 묶음만(only)', JSON.stringify(ap?.only) === JSON.stringify([{ value: '#111111', groups: [FILL_G] }, { value: '#FFFFFF', groups: [FILL_G] }]), JSON.stringify(ap?.only));
  await recv(p, { type: 'APPLY_RESULT', bound: 5, skipped: 0, reasons: {}, preview: false, newRoles: 0, reqId: ap.reqId });
  await wizTs(p, ap.reqId);
  await p.waitForTimeout(150);
  check('S-2 예 (가) 결과 — "Global 2개 · Semantic 2개 · 5곳 연결"', (await toastText(p)) === 'Created 2 Global · 2 Semantic and connected 5 spots', await toastText(p));
  await p.close();
  // 6번 — g ≥ 1 · 바로 연결 켬 · p = 0(빈 자리가 모두 붙은 값 — 기본 꺼진 줄을 켬) → [변수 {g}개 만들기]
  const pv6 = { created: 2, updated: 0, roles: 2, tokenStates: {} };
  p = await openMake('paid', NEW2.map((tk) => ({ ...tk, freeBy: { [FILL_G]: 0 } })), pv6);
  await allOn(p);
  await answerPv(p, pv6);
  check('S-2 버튼 6번 — g ≥ 1 · 바로 연결 켬 · p = 0 → 줄 "0곳" · [변수 2개 만들기]', (await p.textContent('#makeTree [data-tkey="g:color/gray/950"] .tr-lt')) === '0 spots' && (await p.textContent('#btnMakeRun')) === 'Create 2 variables' && !(await locked(p, '#btnMakeRun')), await foot(p));
  await p.close();

  // 예 (나) — 켠 줄이 모두 "있는 변수"(g = 0): 8번 [{p}곳 연결] · 결과 문장 유료 "Semantic 1개 · 3곳 연결" / 무료 "3곳 연결"
  const REUSE = [NEW2[0]];
  for (const tier of ['paid', 'free']) {
    p = await openMake(tier, REUSE, { created: 0, updated: 0, roles: tier === 'paid' ? 1 : 0, tokenStates: { 'color/gray/950': { state: 'reuse', varName: 'color/gray/950' } } });
    const tag = await p.$eval('#makeTree [data-tkey="g:color/gray/950"] .tr-tag', (e) => e.textContent);
    check(`S-2 만들기 화면 예 (나) ${tier} — 줄 "3곳 · 있는 변수"("용도 더함" 꼬리 없음) · "${tier === 'paid' ? 'Global 0개 · Semantic 1개' : 'Global 0개'}" · 8번 [3곳 연결]`,
      tag === 'Reused' && !(await p.textContent('#makeTree')).includes('용도 더함') && (await p.textContent('#makeTree [data-tkey="g:color/gray/950"] .tr-lt')) === '3 spots' && (await foot(p)) === `${tier === 'paid' ? '0 Global · 1 Semantic' : '0 Global'} · Connect 3 spots` && !(await locked(p, '#btnMakeRun')), `${tag} | ${await foot(p)}`);
    if (tier === 'paid') await s2Shot(p, 's2-B2');
    // 10번 — g = 0 · 바로 연결 끔 → 잠금 "만들 변수가 없어요 — 바로 연결을 켜 주세요"
    await p.click('#makeOptLink');
    await p.waitForTimeout(30);
    check(`S-2 버튼 10번 ${tier} — g = 0 · 바로 연결 끔 → [변수 만들기] 잠금 "만들 변수가 없어요 — 바로 연결을 켜 주세요"`, (await p.textContent('#btnMakeRun')) === 'Create variables' && (await locked(p, '#btnMakeRun')) && (await lockMsg(p, '#btnMakeRun')) === 'Nothing to create — turn on “Connect now”', await toastText(p));
    if (tier === 'paid') { await p.waitForTimeout(200); await s2Shot(p, 's2-B4'); } // 시안 B4 — 바로 연결 끔(버튼 전환이 끝난 뒤)
    await p.click('#makeOptLink');
    await p.waitForTimeout(30);
    check(`S-2 ${tier} 바로 연결을 다시 켜면 풀린다 — [3곳 연결]`, (await p.textContent('#btnMakeRun')) === 'Connect 3 spots' && !(await locked(p, '#btnMakeRun')));
    await p.click('#btnMakeRun');
    await p.waitForTimeout(50);
    cr = (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1);
    check(`S-2 예 (나) ${tier} [3곳 연결] 실행 — 만들기 단계도 돈다(다시 판정 · 용도 합치기)${tier === 'free' ? ' · globalOnly' : ''}`, !!cr && cr.tokens.length === 1 && (tier === 'free' ? cr.globalOnly === true : cr.globalOnly === undefined), JSON.stringify(cr && { n: cr.tokens.length, g: cr.globalOnly }));
    await recv(p, { type: 'CREATE_RESULT', reqId: cr.reqId, created: 0, updated: 0, summary: '', roles: tier === 'paid' ? 1 : 0, skippedManual: 0 });
    await p.waitForTimeout(80);
    ap = (await sent(p, 'APPLY')).filter((m) => m.preview === false).at(-1);
    await recv(p, { type: 'APPLY_RESULT', bound: 3, skipped: 0, reasons: {}, preview: false, newRoles: 0, reqId: ap.reqId });
    await wizTs(p, ap.reqId);
    await p.waitForTimeout(150);
    check(`S-2 예 (나) ${tier} 결과 — "${tier === 'paid' ? 'Semantic 변수 1개를 만들고 3곳에 연결했어요' : '3곳에 연결했어요'}"(만든 것이 없는 부분은 뺀다)`, (await toastText(p)) === (tier === 'paid' ? 'Created 1 Semantic variable and connected 3 spots' : 'Connected 3 spots'), await toastText(p));
    await p.close();
  }
  // 예 (다) — 별칭 후보가 있어 Semantic도 만들지 않음: "Global 0개 · Semantic 0개" · [2곳 연결] · 결과 "2곳 연결"
  p = await openMake('paid', [{ ...NEW2[1], count: 2 }], { created: 0, updated: 0, roles: 0, tokenStates: { 'color/gray/0': { state: 'reuse', varName: 'surface/strong' } } });
  check('S-2 만들기 화면 예 (다) — 이름 칩 surface/strong · "Global 0개 · Semantic 0개" · [2곳 연결]', (await p.textContent('#makeTree [data-tkey="g:color/gray/0"] .vchip .al')).includes('surface/strong') && (await foot(p)) === '0 Global · 0 Semantic · Connect 2 spots', await foot(p));
  await p.close();
  // 9번 — g = 0 · 바로 연결 켬 · p = 0(자리가 이미 다 붙은 "있는 변수" 줄을 켬) → 잠금 "만들 변수도 연결할 곳도 없어요"
  const pv9 = { created: 0, updated: 0, roles: 0, tokenStates: { 'color/gray/950': { state: 'reuse', varName: 'color/gray/950' } } };
  p = await openMake('paid', REUSE.map((tk) => ({ ...tk, freeBy: { [FILL_G]: 0 } })), pv9);
  await allOn(p);
  await answerPv(p, pv9);
  check('S-2 버튼 9번 — g = 0 · 바로 연결 켬 · p = 0 → 줄 "0곳" · [변수 만들기] 잠금 "만들 변수도 연결할 곳도 없어요"', (await p.textContent('#makeTree [data-tkey="g:color/gray/950"] .tr-lt')) === '0 spots' && (await p.textContent('#btnMakeRun')) === 'Create variables' && (await locked(p, '#btnMakeRun')) && (await lockMsg(p, '#btnMakeRun')) === 'Nothing to create or connect', await toastText(p));
  await p.waitForTimeout(200);
  await s2Shot(p, 's2-B3'); // 시안 B3 — 만들 변수도 연결할 곳도 없음
  // 2번 — 켠 Global 줄 0개 · 켠 스타일 0개 → "만들 값을 켜 주세요"(그대로)
  await p.click('#makeAllOff');
  await p.waitForTimeout(40);
  check('S-2 버튼 2번 — 켠 줄 0개 → [변수 만들기] 잠금 "만들 값을 켜 주세요"(그대로)', (await locked(p, '#btnMakeRun')) && (await lockMsg(p, '#btnMakeRun')) === 'Turn on values to create');
  await p.close();
}

{
  // SC-D46 — 만들기로 보내는 토큰의 쓰임에서 라이브러리 같은 값 묶음의 몫을 뺀다(연결 단계가 그 묶음을 붙이지 않음 — 밝기 · 쓰임 역할 · 재사용이 같은 자리를 센다)
  const p = await openLib30({ tier: 'paid' });
  const T8 = { name: 'spacing/8', category: 'gap', value: 8, sources: ['itemSpacing', 'topLeftRadius'], count: 5, freeBy: { GAP: 9, CORNER_RADIUS: 4 }, uses: [{ name: 'spacing/gap', count: 9, free: 9, keys: ['GAP'], by: { GAP: 9 } }, { name: 'radius/default', count: 4, free: 4, keys: ['CORNER_RADIUS'], by: { CORNER_RADIUS: 4 } }] };
  const pv = await cardAnswer(p, [T8]);
  const uses = pv?.tokens.find((tk) => tk.value === 8)?.uses;
  check('30 SC-D46 상태 5 카드 미리보기 — 라이브러리 LS8(GAP)과 같은 값 묶음은 쓰임에서 빠짐(spacing/gap free 0) · 반경 쓰임은 그대로', JSON.stringify(uses) === JSON.stringify([{ name: 'spacing/gap', count: 9, free: 0, keys: [], by: {} }, { name: 'radius/default', count: 4, free: 4, keys: ['CORNER_RADIUS'], by: { CORNER_RADIUS: 4 } }]), JSON.stringify(uses));
  await p.close();
}
{
  // SC-D46 — 쓰는 변수 결과(라이브러리 목록)가 카드 미리보기 뒤에 오면 같은 토큰이라도 다시 보낸다(보내는 쓰임이 라이브러리 묶음에 따라 달라짐)
  const p = await openLib30({ tier: 'paid', usage: false });
  const T8 = { name: 'spacing/8', category: 'gap', value: 8, sources: ['itemSpacing', 'topLeftRadius'], count: 5, freeBy: { GAP: 9, CORNER_RADIUS: 4 }, uses: [{ name: 'spacing/gap', count: 9, free: 9, keys: ['GAP'], by: { GAP: 9 } }, { name: 'radius/default', count: 4, free: 4, keys: ['CORNER_RADIUS'], by: { CORNER_RADIUS: 4 } }] };
  const pv1 = await cardAnswer(p, [T8]);
  const n1 = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).length;
  await recv(p, usage30((await sent(p, 'SCAN_USAGE')).at(-1).reqId));
  await p.waitForTimeout(80);
  const pvs = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview);
  const gap = pvs.at(-1)?.tokens.find((tk) => tk.value === 8)?.uses?.[0];
  check('30 SC-D46 라이브러리 결과가 미리보기 뒤에 옴 → 카드가 다시 보냄 · 새 미리보기의 spacing/gap free 0', pv1?.tokens[0].uses[0].free === 9 && pvs.length === n1 + 1 && gap?.free === 0, JSON.stringify({ before: pv1?.tokens[0].uses[0], n1, n: pvs.length, gap }));
  await p.close();
}
// B.35 — 만들기 연결 단계: 켠 줄만(only) · 기존 텍스트 스타일 · 결과 줄 · 상태 7 free 0 끔
{
  const setup = async () => {
    const p = await open(560, 'layer');
    await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
    await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(1, 0), ids: ['w1'], firstName: 'Card' });
    await p.waitForTimeout(450); // 선택 탭 첫 화면이 쓰는 변수를 먼저 읽는다(실제 흐름)
    const su = (await sent(p, 'SCAN_USAGE')).at(-1);
    if (su) await recv(p, usageResult(su.reqId, {}));
    await goSub(p, 'make');
    await p.waitForTimeout(50);
    const ex = (await sent(p, 'EXTRACT')).at(-1);
    await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [
      { name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 4, freeBy: { GAP: 4 } },
      { name: 'spacing/8', category: 'gap', value: 8, sources: ['itemSpacing'], count: 2, freeBy: { GAP: 2 } },
      { name: 'radius/4', category: 'radius', value: 4, sources: ['radius'], count: 3, freeBy: {} }, // 모든 자리가 이미 붙음
    ] });
    const sc = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
    if (sc) await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc.reqId, warnings: [], existing: [], styles: [] });
    await p.waitForTimeout(80);
    const pv = (await sent(p, 'CREATE_TOKENS')).at(-1);
    if (pv) await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: 2, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: {}, roleRows: [] });
    await p.waitForTimeout(60);
    return p;
  };
  const p = await setup();
  const r4 = await p.$eval('#makeTree [data-tkey="gk:radius"] .bv-switch', (b) => b.getAttribute('aria-checked'));
  check('B.35 ③ 상태 7 — 이미 다 붙은 값(free 0) 줄은 처음 꺼짐(Radius 머리 끔 · 접힘) · 다른 줄은 켬', r4 === 'false' && (await p.getAttribute('#makeTree [data-tkey="gk:radius"]', 'aria-expanded')) === 'false' && (await p.$eval('#makeTree [data-tkey="g:spacing/16"] .bv-switch', (b) => b.getAttribute('aria-checked'))) === 'true', r4);
  // spacing/8 끄고 실행
  await p.click('#makeTree [data-tkey="g:spacing/8"] .bv-switch');
  await p.waitForTimeout(40);
  const pv2 = (await sent(p, 'CREATE_TOKENS')).at(-1);
  await recv(p, { type: 'CREATE_RESULT', reqId: pv2.reqId, preview: true, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: {}, roleRows: [] });
  await p.waitForTimeout(40);
  await p.click('#btnMakeRun');
  await p.waitForTimeout(50);
  const cr = (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1);
  await recv(p, { type: 'CREATE_RESULT', reqId: cr.reqId, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0 });
  await p.waitForTimeout(80);
  const ap = (await sent(p, 'APPLY')).filter((m) => m.preview === false).at(-1);
  check('B.35 ① 연결 단계 APPLY.only — 켠 줄(spacing/16)만 · 끈 줄(spacing/8) · free 0 줄 없음', JSON.stringify(ap?.only) === JSON.stringify([{ value: 16, groups: ['GAP'] }]), JSON.stringify(ap?.only));
  check('B.36 APPLY.off — 끈 줄(spacing/8) 실림 · 켠 줄 · free 0 줄(묶음 0개)은 없음', JSON.stringify(ap?.off) === JSON.stringify([{ value: 8, groups: ['GAP'] }]), JSON.stringify(ap?.off));
  await recv(p, { type: 'APPLY_RESULT', bound: 4, skipped: 0, reasons: {}, preview: false, newRoles: 0, reqId: ap.reqId });
  const tsRows = [{ styleId: 'S:1', name: 'body/medium', nodeIds: ['t1', 't2'], summary: '' }];
  const pts = await wizTs(p, ap.reqId, tsRows, 9);
  const as = (await sent(p, 'APPLY_SELECTED')).filter((m) => m.reqId === ap.reqId).at(-1);
  check('B.35 ④ 변수 연결 뒤 PREVIEW_TEXT_STYLES(기준 · 마법사 reqId) → APPLY_SELECTED{items: [], textStyles}', !!pts && pts.nodeIds?.[0] === 'w1' && !!as && as.items.length === 0 && as.textStyles?.[0]?.styleId === 'S:1', JSON.stringify(as));
  await p.waitForTimeout(150);
  check('B.35 다 됨 줄 — "… · 4곳 연결 · Text Style 9곳"', (await visible(p, '#selHome')) && (await toastText(p)).endsWith('connected 4 spots and 9 text style spots'), await toastText(p));
  await p.close();
  // 켠 Global 줄 없음(모두 끄기) + 스타일만 → APPLY 없이 ④ → "Text Style {t}곳 연결"
  const q = await setup();
  await q.click('#makeAllOff');
  await q.waitForTimeout(40);
  const apBefore = (await sent(q, 'APPLY')).filter((m) => m.preview === false).length;
  // 텍스트 스타일 줄이 없어 실행할 게 없으면 버튼이 잠긴다 — 이 경우는 단위 테스트(makeDoneText)로 본다
  check('B.35 켠 줄이 없으면 실행 전 APPLY 없음(대조)', (await sent(q, 'APPLY')).filter((m) => m.preview === false).length === apBefore);
  await q.close();
}

/* ---------- 33 DS-3a 선택 탭 · 만들기 흐름(ia-v4 §4.1b · B.42) — 상태 2 카드 · [변수 보기] 강조 · 아래 고정 줄 그림자 · 가로 스크롤 ---------- */
{
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  // 상태 2 — 그 글을 제목으로 하는 카드 하나 + 할 일 줄 · 머리 없음
  const s2 = await p.$eval('#selCards', (c) => ({ n: c.querySelectorAll(':scope > .sel-card').length, top: !!c.querySelector(':scope > .sel-card.top #selTools'), head: !!c.querySelector('.sel-card-head'), t: c.querySelector('.sel-card .t')?.textContent }));
  check('33 상태 2 — 카드 하나("Select layers to connect them to variables") · 할 일 줄 숨김(B.146 NS-D3) · 머리 없음', s2.n === 1 && s2.top && !(await visible(p, '#selTools')) && !s2.head && s2.t === 'Select layers to connect them to variables', JSON.stringify(s2));
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, preview(ap.reqId));
  await recv(p, tsPrev(ap.reqId));
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { g0: { places: 2, layers: 1 }, g9: { places: 1, layers: 1 }, sp8: { places: 1, layers: 1 } }));
  await p.waitForTimeout(60);
  check('33 m > 0 — 할 일 줄 마지막 칸 [{m}곳 연결] 주(B.117 VM-D6) · 주 버튼 1개', await p.$eval('#selTools > button:last-of-type', (b) => b.dataset.k === 'todo-link' && b.classList.contains('primary')) && (await primaries(p)) === 1);
  const lay = await p.evaluate(() => ({ sx: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
  check('33 560에서 가로 스크롤 0 · 첫 화면 카드 안 카드 0', lay.sx <= 0 && (await nestedCards(p)).length === 0, JSON.stringify(lay));
  // 하위 화면 아래 고정 줄 — 내용이 넘칠 때만 data-overlapped(elevation-sticky)
  await p.click('[data-k="todo-link"]');
  await p.setViewportSize({ width: 560, height: 200 });
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(80);
  const ov1 = await p.$eval('#bindFoot', (e) => ({ o: e.hasAttribute('data-overlapped'), sh: getComputedStyle(e).boxShadow }));
  await p.setViewportSize({ width: 560, height: 1400 });
  await p.waitForTimeout(80);
  const ov2 = await p.$eval('#bindFoot', (e) => ({ o: e.hasAttribute('data-overlapped'), sh: getComputedStyle(e).boxShadow }));
  check('33 아래 고정 줄 — 내용이 밑에 깔리면 그림자 · 다 보이면 없음(S3-D10)', ov1.o && ov1.sh !== 'none' && !ov2.o && ov2.sh === 'none', JSON.stringify([ov1, ov2]));
  await p.setViewportSize({ width: 560, height: 510 });
  await p.click('#btnSubBack');
  await p.waitForTimeout(40);
  // ✓ 모습 → [변수 보기] — 변수 탭 · 목록 순서로 첫 연결 변수(g0)에 포커스 · 그 컬렉션의 보이는 연결 줄 모두 잠깐 강조
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 4, counts: {} });
  await recv(p, tsPrev(ap.reqId));
  await p.waitForTimeout(60);
  check('33 ✓ 모습 — 할 일 줄 마지막 칸 [변수 보기] 주(B.117 VM-D6) · 카드 바탕은 보통 카드', (await p.textContent('#selTools > button:last-of-type')) === 'View variables' && (await p.$eval('#selTools > button:last-of-type', (b) => b.classList.contains('primary'))) && (await p.$eval('#selCards .sel-card', (c) => getComputedStyle(c).backgroundColor === getComputedStyle(document.querySelector('.sel-card') ?? c).backgroundColor && !c.style.background)));
  await p.click('#btnGoMake');
  await p.waitForTimeout(60);
  const vv = await p.evaluate(() => ({ tab: document.querySelector('#tabbtn-variables')?.getAttribute('aria-selected'), focus: document.activeElement?.dataset?.key ?? null, firstDom: [...document.querySelectorAll('#varTree [data-key^="v:"]')].map((e) => e.dataset.key).find((k) => ['v:g0', 'v:g9', 'v:sp8'].includes(k)), hl: [...document.querySelectorAll('#varTree .hl-flash')].map((e) => `v:${e.dataset.row}`).sort(), anim: getComputedStyle(document.querySelector('#varTree .hl-flash') ?? document.body).animationName }));
  check('33 [변수 보기] → 변수 탭 · 목록 순서로 첫 연결 변수에 포커스 · 연결된 보이는 줄(g0 · g9 · sp8)만 강조(hl-flash) · r4 없음', vv.tab === 'true' && vv.focus === vv.firstDom && JSON.stringify(vv.hl) === JSON.stringify(['v:g0', 'v:g9', 'v:sp8']) && vv.anim === 'hl-flash', JSON.stringify(vv));
  await p.waitForTimeout(1700);
  check('33 강조는 motion-duration-highlight(1500ms) 뒤 사라짐 · 배지 없음', (await p.$$('#varTree .hl-flash')).length === 0 && (await p.$$('#varTree .bv-new')).length === 0);
  await p.close();
}
{
  // 쓰는 변수 결과에 로컬 변수가 없으면 [변수 보기]는 탭만 바꾼다
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, { ...preview(ap.reqId), candidates: [], bound: 2, counts: {} });
  await recv(p, tsPrev(ap.reqId));
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
  await p.waitForTimeout(60);
  await p.click('#btnGoMake');
  await p.waitForTimeout(60);
  check('33 [변수 보기] — 연결된 로컬 변수 없음 → 변수 탭으로만 · 강조 없음', (await p.getAttribute('#tabbtn-variables', 'aria-selected')) === 'true' && (await p.$$('#varTree .hl-flash')).length === 0);
  await p.close();
}

/* ---------- DS-3b 상태 줄 → Toast(ia-v4 §4.1b "결과 알림 — Toast 하나" · B.43) ---------- */
{
  const p = await open(560, 'select');
  check('DS-3b 공통 상태 줄 없음 · #toastHost 하나(role="status" · aria-atomic) · body 바로 아래 · #overlayRoot 밖', (await p.$('#statusLine')) === null && (await p.evaluate(() => { const h = document.getElementById('toastHost'); return h.parentElement === document.body && h.getAttribute('role') === 'status' && h.getAttribute('aria-atomic') === 'true' && !document.getElementById('overlayRoot').contains(h); })));
  // warning + 동작(남음)
  await recv(p, { type: 'PREMIUM_REQUIRED', feature: 'tokens', message: '' });
  await p.waitForTimeout(40);
  const look = await p.evaluate(() => {
    const t = document.querySelector('#toastHost .ds-toast');
    const cs = getComputedStyle(t);
    const tx = getComputedStyle(t.querySelector('.ds-toast__text'));
    const close = t.querySelector('.ds-icbtn');
    const r = t.getBoundingClientRect();
    return { n: document.querySelectorAll('#toastHost .ds-toast').length, h: Math.round(r.height), w: Math.round(r.width), bottom: Math.round(innerHeight - r.bottom), radius: cs.borderTopLeftRadius, border: cs.borderTopWidth, shadow: cs.boxShadow !== 'none', color: tx.color, size: tx.fontSize, lh: tx.lineHeight, closeLabel: close?.getAttribute('aria-label'), closeColor: getComputedStyle(close).color, live: document.getElementById('toastHost').getAttribute('aria-live') };
  });
  const prim = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-text-primary').trim());
  check('DS-3b warning Toast 모양 — 한 줄 32 · 너비 536 · 창 아래 12 · radius 6 · 테두리 0 · 그림자 · 글 12/16 · 닫기 "닫기" · polite', look.n === 1 && look.h === 32 && look.w === 536 && look.bottom === 12 + AB && look.radius === '6px' && look.border === '0px' && look.shadow && look.size === '12px' && look.lh === '16px' && look.closeLabel === 'Close' && look.live === 'polite' && (await toastTone(p)) === 'warning' && (await toastAct(p)) === 'License →', JSON.stringify({ ...look, prim }));
  check('DS-3b 첫 화면(아래 고정 줄 없음) — 떠 있는 동안 본문 아래 여백 = 12 + Toast 높이 + 12', (await p.evaluate(() => getComputedStyle(document.body).paddingBottom)) === `${12 + look.h + 12 + AB}px`);
  await p.click('#toastHost .ds-toast__text');
  await p.waitForTimeout(30);
  check('DS-3b Toast 안 클릭은 남는 Toast를 지우지 않음', await toastActShown(p));
  await p.click('#btnMinimize');
  await p.waitForTimeout(40);
  check('DS-3b 최소화 중 Toast 숨김(요소는 남음)', !(await toastShown(p)) && (await p.$('#toastHost .ds-toast')) !== null);
  await p.click('#btnExpand');
  await p.waitForTimeout(60);
  check('DS-3b [—] · 펼치기는 남는 Toast를 지우지 않음 — 펼치면 다시 보임', (await toastActShown(p)) && (await toastShown(p)));
  await p.mouse.click(280, 200);
  await p.waitForTimeout(30);
  check('DS-3b 다른 곳 클릭 → 남는 Toast 사라짐 · 본문 아래 여백 되돌림', (await toastText(p)) === '' && (await p.evaluate(() => getComputedStyle(document.body).paddingBottom)) === `${12 + AB}px`);
  // error(이 화면의 실패) — 4초 · assertive · 툴팁 = Figma 원문
  await recv(p, { type: 'ERROR', op: 'UNBIND_DELETED', message: 'Figma raw message' });
  await p.waitForTimeout(40);
  check('DS-3b error Toast — assertive · 툴팁에 원문 · 동작 없음', (await toastTone(p)) === 'error' && (await p.getAttribute('#toastHost', 'aria-live')) === 'assertive' && (await toastTip(p)) === 'Figma raw message' && !(await toastActShown(p)));
  await p.hover('#toastHost .ds-toast');
  await p.waitForTimeout(4300);
  check('DS-3b 포인터가 위에 있으면 4초 시간이 멈춤', (await toastTone(p)) === 'error');
  await p.mouse.move(280, 150);
  await p.waitForTimeout(4300);
  check('DS-3b 동작 없는 Toast는 떠난 뒤 4초에 사라짐', (await toastText(p)) === '');
  // 긴 글 — 자르지 않음(S3-D15)
  await recv(p, { type: 'PREMIUM_REQUIRED', feature: 'tokens', message: '' });
  await p.waitForTimeout(30);
  const long = await p.evaluate(() => {
    const tx = document.querySelector('#toastHost .ds-toast__text');
    tx.textContent = 'Global 24개 · Semantic 18개를 만들었어요 · 다크 5개 · 텍스트 스타일 3개(글자 18개) · 확인할 것 1개 · 변수를 연결한 곳은 없어요 · 이름 6개 정리 · 직접 만든 변수라 건너뜀 2개 · 문구가 길어도 자르지 않고 줄을 늘려 모두 보여요';
    const t = tx.closest('.ds-toast');
    const cs = getComputedStyle(tx);
    return { h: Math.round(t.getBoundingClientRect().height), clip: tx.scrollHeight > tx.clientHeight + 1, clamp: cs.webkitLineClamp, ov: cs.overflow, ws: cs.whiteSpace };
  });
  check('DS-3b 긴 글은 잘리지 않음 — 여러 줄(높이 > 48) · 말줄임 · line-clamp 없음', long.h > 48 && (long.h - 16) % 16 === 0 && !long.clip && (long.clamp === 'none' || long.clamp === '') && long.ov === 'visible' && long.ws === 'normal', JSON.stringify(long));
  // 닫기 — 포커스는 들어오기 전 요소로
  await p.focus('#btnSettings');
  await p.keyboard.press('Tab');
  await p.evaluate(() => document.querySelector('#toastHost .ds-toast__action').focus());
  await p.evaluate(() => { const b = document.querySelector('#toastHost .ds-icbtn'); b.focus(); });
  await p.keyboard.press('Enter');
  await p.waitForTimeout(30);
  check('DS-3b 닫기(Enter) → Toast 사라짐 · 포커스가 body로 떨어지지 않음', (await toastText(p)) === '' && (await p.evaluate(() => document.activeElement !== document.body && document.activeElement?.isConnected)));
  await p.close();
}
{
  // 짧은 하위 화면 — Toast가 떠도 아래 고정 줄이 움직이지 않음 · Toast는 창 아래
  const p = await open(560, 'select');
  await openSel(p);
  await found(p);
  await p.click('[data-k="todo-link"]');
  await p.waitForTimeout(80);
  const before = await p.evaluate(() => ({ top: Math.round(document.getElementById('bindFoot').getBoundingClientRect().top), scrolls: document.documentElement.scrollHeight > innerHeight }));
  await recv(p, { type: 'PREMIUM_REQUIRED', feature: 'tokens', message: '' });
  await p.waitForTimeout(60);
  const after = await p.evaluate(() => { const t = document.querySelector('#toastHost .ds-toast').getBoundingClientRect(); return { top: Math.round(document.getElementById('bindFoot').getBoundingClientRect().top), toastBottomGap: Math.round(innerHeight - t.bottom), toastTop: Math.round(t.top), barBottom: Math.round(document.getElementById('bindFoot').getBoundingClientRect().bottom) }; });
  check('DS-3b 짧은 하위 화면 — 아래 고정 줄도 창 바닥(510) · Toast가 떠도 움직이지 않음 · Toast는 줄 위', !before.scrolls && before.top === after.top && after.barBottom === 510 - AB && after.toastBottomGap > 12, JSON.stringify({ before, after }));
  await p.close();
}

/* ---------- S-6a 도구 탭 기반(ia-v4 §4.11a · B.45) ---------- */
{
  // ③ 거절 · 오류 · 결과는 그 reqId의 작업만 끝낸다 — 사용자 찾기(OPS APPLY)가 도는 중
  const p = await open(560, 'select');
  await recv(p, PREREQ);
  await recv(p, { ...sel(1, 0), scanned: 400 });
  await p.waitForTimeout(450);
  await p.click('#selCards button'); // [읽기] — OPS 작업
  const ap = (await sent(p, 'APPLY')).at(-1);
  check('S-6a ① 보낸 요청에 reqId가 붙음(OPS 작업)', typeof ap?.reqId === 'number');
  await p.click('#btnMinimize');
  await recv(p, { type: 'PREMIUM_REQUIRED', feature: 'tokens', reqId: ap.reqId + 999 });
  await recv(p, { type: 'ERROR', message: 'other', op: 'APPLY', reqId: ap.reqId + 998 });
  await recv(p, { type: 'APPLY_RESULT', preview: true, bound: 0, skipped: 0, reasons: {}, reqId: ap.reqId + 997 });
  await recv(p, { type: 'ERROR', message: 'no reqId', op: 'APPLY' });
  check('S-6a ③ 다른 reqId의 거절 · 오류 · 같은 종류 결과, reqId 없는 오류는 진행 중인 작업을 끝내지 않음(진행 테두리 그대로 · ⚠ 없음)', (await p.$eval('#btnExpand', (e) => e.classList.contains('busy'))) && !(await p.$eval('#miniBadge', (e) => e.classList.contains('fail') && !e.hidden)));
  await recv(p, { type: 'APPLY_RESULT', preview: true, bound: 0, skipped: 0, reasons: {}, reqId: ap.reqId, candidates: [], nodes: [], skips: [] });
  await p.waitForTimeout(30);
  check('S-6a ③ 자기 reqId 결과로 작업이 끝남', !(await p.$eval('#btnExpand', (e) => e.classList.contains('busy'))));
  await p.close();
}
{
  // ⑤ 상세 [저장]도 쓰기 — 저장 중 다른 쓰기 버튼 잠김 · 최소화로 팝업이 닫혀도 유지 · 응답에서 풀림
  const p = await openEditList();
  await menuEdit(p, 'tx');
  await p.fill(NAME, 'color/text/main2');
  const u = await saveAndGet(p);
  const waitOf = () => p.$eval('#btnRename', (b) => b.dataset.wait ?? '');
  check('S-6a ⑤ 저장 중 — 다른 쓰기 버튼(이름 바꾸기)이 "고치기 작업이 끝나면" 잠김', (await waitOf()).includes('Wait for “Edit”'), await waitOf());
  await p.evaluate(() => document.getElementById('btnMinimize').click()); // 팝업 뒤라 포인터로는 못 누름 — 최소화 경로만 본다
  await p.waitForTimeout(30);
  await p.click('#btnExpand');
  await p.waitForTimeout(60);
  check('S-6a ⑤ 저장 중 최소화로 팝업이 닫혀도 잠금 유지', (await p.$('.modal')) === null && (await waitOf()).includes('Wait for “Edit”'), await waitOf());
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: u.reqId, ok: true, applied: ['name'] });
  await p.waitForTimeout(30);
  check('S-6a ⑤ 저장 응답(팝업 없음)에서 잠금 풀림', (await waitOf()) === '', await waitOf());
  await p.close();
}
{
  // ⑥ Esc — 체크박스에 포커스가 있어도 하위 화면에서 돌아감 · 글자 칸에서는 칸 몫
  const p = await open(560, 'select');
  await openSel(p);
  await found(p);
  await p.click('[data-k="todo-link"]');
  await p.waitForTimeout(80);
  await p.evaluate(() => { const i = document.createElement('input'); i.id = 'escText'; document.getElementById('bindFoot').appendChild(i); });
  await p.focus('#escText');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(40);
  check('S-6a ⑥ 글자 칸(type 없음)에서 Esc → 화면에 남음', await p.$eval('#subHead', (e) => !e.hidden));
  await p.evaluate(() => { const c = document.createElement('input'); c.type = 'checkbox'; c.id = 'escBox'; document.getElementById('bindFoot').appendChild(c); });
  await p.focus('#escBox');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(60);
  check('S-6a ⑥ 체크박스에서 Esc → 하위 화면에서 돌아감', await p.$eval('#subHead', (e) => e.hidden));
  await p.close();
}

/* B.46 S-6a 보충 — 만들기 화면 [읽기] 기준 대조 · 미리보기 실패 "세지 못했어요" */
{
  const bigMake = async (ids) => {
    const p = await open(560, 'select');
    await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(10, 0), ids });
    await goSub(p, 'make');
    await p.waitForTimeout(40);
    return p;
  };
  const gap = (v) => [{ name: `spacing/${v}`, category: 'gap', value: v, sources: ['itemSpacing'], count: 1 }];
  // ① 큰 선택 [읽기] 중 다른 큰 선택으로 바꿈 → 옛 응답이 와도 옛 값 없음 · [읽기] 모습(읽는 중 아님)
  {
    const p = await bigMake(['b46a']);
    await p.click('#makeEmpty button');
    await p.waitForTimeout(20);
    const ex = (await sent(p, 'EXTRACT')).at(-1);
    const sc = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
    check('B.46 만들기 화면 후보 읽기는 SCAN_TEXT_STYLES{make: true} · reqId', sc?.make === true && typeof sc.reqId === 'number', JSON.stringify(sc));
    await recv(p, { ...sel(10, 0), ids: ['b46b'] });
    await p.waitForTimeout(400);
    const n0 = (await sent(p, 'EXTRACT')).length;
    await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 10, tokens: gap(777) });
    await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc.reqId, warnings: [], existing: [], styles: [] });
    await p.waitForTimeout(60);
    const tree = await p.textContent('#makeTree');
    const empty = await p.textContent('#makeEmpty');
    check('B.46 [읽기] 중 다른 큰 선택 → 옛 응답 버림(옛 값 없음) · [읽기] 모습(읽는 중 아님) · 자동으로 읽지 않음', !tree.includes('777') && (await visible(p, '#makeEmpty button')) && !empty.includes('Reading') && (await sent(p, 'EXTRACT')).length === n0, `${tree} / ${empty}`);
    await p.close();
  }
  // ② 큰 선택 [읽기] 중 작은 선택으로 바꾸고 250ms 안에 옛 응답 → 옛 값 없음 · 새 기준으로 다시 읽음
  {
    const p = await bigMake(['b46c']);
    await p.click('#makeEmpty button');
    await p.waitForTimeout(20);
    const ex = (await sent(p, 'EXTRACT')).at(-1);
    const sc = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
    const n0 = (await sent(p, 'EXTRACT')).length;
    await recv(p, { ...sel(1, 0), ids: ['b46d'] });
    await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 10, tokens: gap(777) });
    const waitPair = (await sent(p, 'EXTRACT')).length === n0;
    await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc.reqId, warnings: [], existing: [], styles: [] });
    await p.waitForTimeout(40);
    const re = (await sent(p, 'EXTRACT')).at(-1);
    check('B.46 [읽기] 중 작은 선택 + 옛 응답 → 짝이 끝난 뒤 새 기준으로 한 번 다시 읽음 · 옛 값 없음', waitPair && (await sent(p, 'EXTRACT')).length === n0 + 1 && JSON.stringify(re?.nodeIds) === '["b46d"]' && !(await p.textContent('#makeTree')).includes('777'), JSON.stringify(re));
    await p.waitForTimeout(400);
    check('B.46 다시 읽은 뒤 예약된 자동 읽기가 또 보내지 않음', (await sent(p, 'EXTRACT')).length === n0 + 1);
    await recv(p, { type: 'EXTRACT_RESULT', reqId: re.reqId, warnings: [], selection: 1, tokens: gap(24) });
    const sc2 = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
    await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc2.reqId, warnings: [], existing: [], styles: [] });
    await p.waitForTimeout(60);
    const pv = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
    const tree = await p.textContent('#makeTree');
    check('B.46 새 기준 응답 → 새 값만', tree.includes('24') && !tree.includes('777'), tree);
    // ③ 미리보기 ERROR → "세지 못했어요"(만들 수 자리 · Semantic 탭 안) · 탭 이름만(DK-S10) · 버튼 열림 · error Toast(S-6a)
    const counting = await p.textContent('#makeCount');
    await recv(p, { type: 'ERROR', message: 'preview failed', op: 'CREATE_TOKENS', reqId: pv.reqId });
    await p.waitForTimeout(40);
    const count = await p.textContent('#makeCount');
    const tabs = await tabsOf(p);
    const runOpen = (await p.getAttribute('#btnMakeRun', 'aria-disabled')) !== 'true';
    check('B.46 미리보기 ERROR → 만들 수 "세지 못했어요" · Semantic 탭 이름만(DK-S10 — "…" 없음) · 버튼 열림 · error Toast', counting.includes('Counting') && count === 'Couldn\'t count' && tabs.includes('Semantic') && !tabs.some((x) => x.includes('…')) && runOpen && (await toastTone(p)) === 'error', `${counting} / ${count} / ${JSON.stringify(tabs)} / ${runOpen} / ${await toastTone(p)}`);
    await p.click('#makeTabs [role="tab"] >> text=Semantic');
    await p.waitForTimeout(30);
    check('B.46 Semantic 탭 안 "세지 못했어요"', (await p.textContent('#makeTabNote')) === 'Couldn\'t count', await p.textContent('#makeTabNote'));
    await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b46-make-countfail.png` : '/dev/null' }).catch(() => {});
    await p.close();
  }
}

/* B.47 S-3a Global에서 바꾸기 — 카드 1 "연결할 곳"에 바꿀 자리 · APPLY_SELECTED fromId · 연결 Toast 꼬리 · 만들기 다 됨 글 */
{
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['s3a'] });
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
  // 모두 플러그인 Global에 붙은 선택 — 바꿀 자리 2곳(후보에 fromId)
  const swapCand = (i) => cand(`w${i}`, 'itemSpacing', 'new:spacing/gap', 'spacing/gap', '52', { variableValue: '52', resolvedType: 'FLOAT', fromId: 'g52', newRole: { name: 'spacing/gap', globalId: 'g52', scopes: ['GAP'] } });
  const wNodes = [1, 2].map((i) => ({ id: `w${i}`, name: `w${i}`, type: 'FRAME', depth: 0, parentId: null }));
  await recv(p, { ...preview(ap.reqId), candidates: [swapCand(1), swapCand(2)], bound: 2, nodes: wNodes, reasons: {} });
  await recv(p, tsPrev(ap.reqId));
  await p.waitForTimeout(80);
  const title = await p.locator('#selCards .sel-card >> nth=0').locator('.t').textContent();
  check('B.47 카드 1 — 바꿀 자리도 "연결할 곳 2곳" · [2곳 연결]', title === '2 spots to connect' && (await p.textContent('[data-k="todo-link"]')) === 'Connect 2 spots', `${title} / ${await p.textContent('[data-k="todo-link"]')}`);
  await p.click('[data-k="todo-link"]');
  await p.waitForTimeout(60);
  await p.click('#btnApplyConfirm');
  const as = (await sent(p, 'APPLY_SELECTED')).at(-1);
  check('B.47 연결 — APPLY_SELECTED 항목에 fromId', as?.items?.length === 2 && as.items.every((it) => it.fromId === 'g52'), JSON.stringify(as?.items?.[0]));
  await recv(p, { type: 'APPLY_RESULT', reqId: as.reqId, bound: 2, skipped: 1, reasons: { changed: 1 }, skips: [], newRoles: 1, swapped: 2 });
  await p.waitForTimeout(450);
  const toastT = await toastText(p);
  check('B.47 연결 Toast — "{n}곳 연결 · ⌘Z로 되돌리기" 바로 뒤 · 건너뜀 앞에 "Global 연결 2곳은 Semantic으로 바꿨어요"', toastT === 'Connected 2 spots · switched 2 Global spots to Semantic · 1 skipped · ⌘Z to undo', toastT);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b47-link-toast.png` : '/dev/null' }).catch(() => {});
  await p.close();
}
/* B.69 무료 — 후보 없는 값은 연결할 때 Global로(ia-v4 §2.9c): 만들 값 후보가 m에 · 라이브러리 같은 값 거름(한 곳) · 다시 들어온 줄 켬 · APPLY_SELECTED create · 끝 알림 꼬리 */
{
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['b69'] });
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  const mk = (id, field, value, name, create, extra = {}) => cand(id, field, `new:${create.kind}:${String(value).toLowerCase()}`, name, String(value), { tier: 1, variableValue: String(value), resolvedType: typeof value === 'number' ? 'FLOAT' : 'COLOR', create, ...extra });
  const blue = { kind: 'color', value: '#3b82f6', by: FILL_G, usage: 'background', source: 'fill' };
  const gray = { kind: 'color', value: '#111111', by: FILL_G, usage: 'background', source: 'fill' };
  const r12 = { kind: 'radius', value: 12, by: 'CORNER_RADIUS', usage: 'radius/default', source: 'radius' };
  const cands = [
    cand('k1', 'itemSpacing', 'sp8', 'spacing/8', '8', { variableValue: '8', resolvedType: 'FLOAT' }),
    cand('k2', 'itemSpacing', 'sp8', 'spacing/8', '8', { variableValue: '8', resolvedType: 'FLOAT' }),
    mk('k1', 'fills', '#3b82f6', 'color/blue/400', blue, { index: 0 }),
    mk('k2', 'fills', '#3b82f6', 'color/blue/400', blue, { index: 0 }),
    mk('k1', 'topLeftRadius', 12, 'radius/12', r12),
    mk('k3', 'fills', '#111111', 'color/gray/950', gray, { index: 0 }),
  ];
  const kNodes = ['k1', 'k2', 'k3'].map((id) => ({ id, name: id, type: 'FRAME', depth: 0, parentId: null }));
  await recv(p, { ...preview(ap.reqId), candidates: cands, bound: 6, nodes: kNodes, reasons: {} });
  await recv(p, tsPrev(ap.reqId));
  const su = (await sent(p, 'SCAN_USAGE')).at(-1).reqId;
  const LIB = { libraryVars: [{ id: 'L1', name: 'core/ink', collection: 'Core', type: 'COLOR', value: { kind: 'color', hex: '#111111' }, scopes: ['ALL_FILLS'], aliasTargets: [] }] };
  await recv(p, usageResult(su, { L1: { places: 1, layers: 1 } }, LIB));
  await p.waitForTimeout(80);
  const title = () => p.locator('#selCards .sel-card >> nth=0').locator('.t').textContent();
  const cardT = () => p.locator('#selCards .sel-card >> nth=0').textContent();
  check('B.69 카드 1 — 만들 값 후보가 m에(라이브러리 같은 #111111은 빠짐) · n 없음 · [5곳 연결]', (await title()) === '5 spots to connect' && (await p.textContent('[data-k="todo-link"]')) === 'Connect 5 spots' && !(await cardT()).includes('to create'), `${await title()} / ${await p.textContent('[data-k="todo-link"]')} / ${await cardT()}`);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b69-card1.png` : '/dev/null' }).catch(() => {});
  await p.click('[data-k="todo-link"]');
  await p.waitForTimeout(60);
  const treeT = await p.textContent('#bindTree');
  check('B.69 연결 화면 — 만들 값 줄은 보통 줄 모양(N 배지 없음) · #111111 줄 없음 · [5곳 연결]', treeT.includes('color/blue/400') && treeT.includes('radius/12') && !treeT.includes('color/gray/950') && !/\bN\b/.test(treeT) && (await p.textContent('#btnApplyConfirm')) === 'Connect 5 spots', `${treeT} / ${await p.textContent('#btnApplyConfirm')}`);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b69-bind.png` : '/dev/null' }).catch(() => {});
  // 라이브러리 목록이 줄어 #111111 후보가 다시 들어옴 → 켠 줄 · 카드 m과 버튼 o가 같다
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}, { libraryVars: [] }));
  await p.waitForTimeout(80);
  const tree2 = await p.textContent('#bindTree');
  check('B.69 라이브러리 목록이 줄면 다시 들어온 만들 값 줄은 켬 — [6곳 연결]', tree2.includes('color/gray/950') && (await p.textContent('#btnApplyConfirm')) === 'Connect 6 spots', `${tree2} / ${await p.textContent('#btnApplyConfirm')}`);
  await p.click('#btnApplyConfirm');
  const as = (await sent(p, 'APPLY_SELECTED')).at(-1);
  const made = as?.items?.filter((it) => it.create) ?? [];
  check('B.69 [연결] — 만들 값 항목에 create · variableName(보통 항목엔 없음)', as?.items?.length === 6 && made.length === 4 && made.every((it) => it.variableName && it.variableId.startsWith('new:')) && as.items.filter((it) => !it.create).every((it) => it.variableName === undefined), JSON.stringify(as?.items));
  await recv(p, { type: 'APPLY_RESULT', reqId: as.reqId, bound: 5, skipped: 1, reasons: { 'no-match': 1 }, skips: [], created: 2 });
  await p.waitForTimeout(450);
  const toastT = await toastText(p);
  check('B.69 끝 알림 — "{n}곳 연결 · ⌘Z로 되돌리기" 바로 뒤 · 건너뜀 앞에 " · 변수 {k}개 만듦"', toastT === 'Connected 5 spots · 2 variables created · 1 skipped · ⌘Z to undo', toastT);
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/b69-toast.png` : '/dev/null' }).catch(() => {});
  await p.close();
}
{
  // B.69 — 만들 값 후보가 모두 라이브러리 같은 값이면 거른 뒤 후보 0 → 카드 1 "✓ 찾은 값은 모두 연결돼 있어요"(늦게 온 쓰는 변수 결과)
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(1, 0), scanned: 40, ids: ['b69b'] });
  await p.waitForTimeout(450);
  const ap = (await sent(p, 'APPLY')).at(-1);
  const gray = { kind: 'color', value: '#111111', by: FILL_G, usage: 'background', source: 'fill' };
  const only = [cand('k3', 'fills', 'new:color:#111111', 'color/gray/950', '#111111', { index: 0, tier: 1, variableValue: '#111111', resolvedType: 'COLOR', create: gray })];
  await recv(p, { ...preview(ap.reqId), candidates: only, bound: 1, nodes: [{ id: 'k3', name: 'k3', type: 'FRAME', depth: 0, parentId: null }], reasons: {} });
  await recv(p, tsPrev(ap.reqId));
  await p.waitForTimeout(60);
  const before = await p.locator('#selCards .sel-card >> nth=0').locator('.t').textContent();
  const LIB = { libraryVars: [{ id: 'L1', name: 'core/ink', collection: 'Core', type: 'COLOR', value: { kind: 'color', hex: '#111111' }, scopes: ['ALL_FILLS'], aliasTargets: [] }] };
  await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { L1: { places: 1, layers: 1 } }, LIB));
  await p.waitForTimeout(80);
  const after = await p.locator('#selCards .sel-card >> nth=0').locator('.t').textContent();
  check('B.69 만들 값이 모두 라이브러리 같은 값 → 쓰는 변수 결과가 온 뒤 카드 1 "✓ 찾은 값은 모두 연결돼 있어요"', after.includes('All found values are connected') && (await p.$('[data-k="todo-link"]')) === null, `${before} → ${after}`);
  await p.close();
}
// ── DS-3c(ia-v4 B.48) — 하위 화면 카드 없앰(S3-D18) · 무료 Semantic 🔒(S3-D19) · 유료 ↔ 무료 바뀜 다시 읽기 ──
{
  const box = (p, q) => p.evaluate((q) => { const e = document.querySelector(q); const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return { bw: parseFloat(s.borderTopWidth), pad: parseFloat(s.paddingLeft), rad: parseFloat(s.borderTopLeftRadius), l: Math.round(r.left), r: Math.round(r.right) }; }, q);
  const semTab = (p) => p.evaluate(() => { const b = document.getElementById('makeTab-semantic'); const n = b.querySelector('.n'); return { txt: b.textContent, aria: b.getAttribute('aria-label'), title: b.getAttribute('title'), hid: n.getAttribute('aria-hidden') }; });
  const MK = [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 2, freeBy: { GAP: 4 } }, { name: 'color/101828', category: 'color', value: '#101828', sources: ['fills'], count: 3, freeBy: { 'ALL_FILLS|FRAME_FILL': 6 } }];
  const ROLE = [{ name: 'spacing/card/gap', global: 'spacing/16', token: 'spacing/16' }];
  const STY = [{ name: 'body/medium', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular', count: 2, nodeIds: ['t1'] }];
  const answerMake = async (p, paid) => {
    const ex = (await sent(p, 'EXTRACT')).at(-1);
    await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: MK });
    if (paid) await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(p, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles: STY });
    await p.waitForTimeout(30);
    const pv = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
    await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: 2, updated: 0, summary: '', roles: 1, skippedManual: 0, tokenStates: {}, roleRows: ROLE });
    await p.waitForTimeout(40);
  };
  // 무료 만들기 화면
  const p = await open(560, 'select');
  await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
  await recv(p, { ...sel(1, 0), ids: ['d3c'] });
  await goSub(p, 'make');
  await p.waitForTimeout(40);
  const mk = await box(p, '#makeScreen');
  check('DS-3c 만들기 화면 카드 아님 — 테두리 0 · 안쪽 여백 0 · 둥근 모서리 0 · 좌우 12–548(머리 줄과 같은 선)', mk.bw === 0 && mk.pad === 0 && mk.rad === 0 && mk.l === 12 && mk.r === 548, JSON.stringify(mk));
  // 추출만 오고 미리보기 응답 전(유료라면 "…") — 무료는 그때도 🔒
  await recv(p, { type: 'EXTRACT_RESULT', reqId: (await sent(p, 'EXTRACT')).at(-1).reqId, warnings: [], selection: 1, tokens: MK });
  await p.waitForTimeout(40);
  let st = await semTab(p);
  check('DS-3c 무료 Semantic 탭 — 미리보기 응답 전에도 🔒 · 접근성 이름 "Semantic · 유료" · title make.freeSemTop · 🔒 aria-hidden', st.txt === 'Semantic🔒' && st.aria === 'Semantic · Pro' && st.title === '🔒 Semantic variables are Pro' && st.hid === 'true', JSON.stringify(st));
  const pv0 = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
  await recv(p, { type: 'CREATE_RESULT', reqId: pv0.reqId, preview: true, created: 2, updated: 0, summary: '', roles: 1, skippedManual: 0, tokenStates: {}, roleRows: ROLE });
  await p.waitForTimeout(40);
  st = await semTab(p);
  check('DS-3c 무료 Semantic 탭 — 미리보기 뒤에도 🔒(수 1 대신)', st.txt === 'Semantic🔒', JSON.stringify(st));
  const foot = await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('makeFoot')).paddingLeft));
  check('DS-3c 아래 고정 줄 좌우 안쪽 24 그대로(사용자 결정)', foot === 24, String(foot));
  const tb = await p.evaluate(() => { const e = document.querySelector('.tabs'); const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return { t: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), bt: parseFloat(s.borderTopWidth), bb: parseFloat(s.borderBottomWidth), rad: parseFloat(s.borderTopLeftRadius), iw: document.documentElement.clientWidth }; });
  check('DS-3c S3-D20 맨 위 탭 줄 띠 — 위 0 · 좌우 창 안쪽 폭 전체 · 높이 47(DK-D12) · 아래 선 1 · 위 선 0 · 둥근 모서리 0', tb.t === 0 && tb.l === 0 && tb.r === tb.iw && tb.h === 47 && tb.bb === 1 && tb.bt === 0 && tb.rad === 0, JSON.stringify(tb));
  check('DS-3c 카드 안 카드 0 · 560 가로 스크롤 0', (await nestedCards(p)).length === 0 && (await p.evaluate(() => document.documentElement.scrollWidth)) <= 560, JSON.stringify(await nestedCards(p)));
  // 무료 → 유료(만들기 화면에서): 다시 읽음 · Text Style 후보 읽기 · 수
  const exN = (await sent(p, 'EXTRACT')).length;
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await p.waitForTimeout(30);
  check('DS-3c 무료 → 유료(만들기 화면) — EXTRACT · SCAN_TEXT_STYLES 다시 보냄', (await sent(p, 'EXTRACT')).length === exN + 1 && (await sent(p, 'SCAN_TEXT_STYLES')).length === 1, `${(await sent(p, 'EXTRACT')).length} / ${(await sent(p, 'SCAN_TEXT_STYLES')).length}`);
  await answerMake(p, true);
  st = await semTab(p);
  check('DS-3c 유료 — Semantic 탭 수 · aria-label · title 지움 · Text Style 탭 생김', st.txt === 'Semantic1' && st.aria === null && st.title === null && st.hid === null && (await tabsOf(p)).includes('Text Style1'), `${JSON.stringify(st)} ${JSON.stringify(await tabsOf(p))}`);
  // 유료 → 무료: 🔒 · Text Style 탭 없어짐
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await p.waitForTimeout(30);
  await answerMake(p, false);
  check('DS-3c 유료 → 무료 — Semantic 🔒 · Text Style 탭 없음', JSON.stringify(await tabsOf(p)) === JSON.stringify(['Global2*', 'Semantic🔒']), JSON.stringify(await tabsOf(p)));
  // 추출이 오는 중에 설정 탭에서 유료로 바꾸고, 늦은 옛 응답이 온 뒤 돌아옴 → 다시 읽음(mkFor가 되살아나지 않음)
  await recv(p, { ...sel(1, 0), ids: ['d3c2'] });
  await p.waitForTimeout(400);
  const oldEx = (await sent(p, 'EXTRACT')).at(-1);
  await p.click('#btnSettings');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, { type: 'EXTRACT_RESULT', reqId: oldEx.reqId, warnings: [], selection: 1, tokens: MK });
  const exM = (await sent(p, 'EXTRACT')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('DS-3c 설정 탭에서 유료로 바꾸고 돌아옴(늦은 옛 추출 응답 뒤) — 다시 읽음 · Text Style 후보도', (await sent(p, 'EXTRACT')).length === exM + 1 && (await sent(p, 'SCAN_TEXT_STYLES')).length === 2, `${(await sent(p, 'EXTRACT')).length - exM} / ${(await sent(p, 'SCAN_TEXT_STYLES')).length}`);
  // 설정 카드는 그대로 카드
  await p.click('#btnSettings');
  const sc = await box(p, '#pluginSettingsCard');
  check('DS-3c 설정 카드는 그대로 카드(테두리 1)', sc.bw === 1 && sc.rad > 0, JSON.stringify(sc));
  await p.close();
}
{
  // 연결 · 이름 정리 화면도 카드 아님
  const p = await open(560, 'select');
  await recv(p, PREREQ);
  await recv(p, { ...sel(1, 0), ids: ['d3r'] });
  await goSub(p, 'bind');
  await p.waitForTimeout(40);
  const b = await p.evaluate(() => { const e = document.querySelector('.step.bind-v4[data-apply-step="bind"]'); const s = getComputedStyle(e); return [parseFloat(s.borderTopWidth), parseFloat(s.paddingLeft), Math.round(e.getBoundingClientRect().left)]; });
  check('DS-3c 연결 화면 카드 아님 — 테두리 0 · 안쪽 여백 0 · 왼쪽 12', JSON.stringify(b) === '[0,0,12]', JSON.stringify(b));
  await p.evaluate(() => document.querySelector('.sub-head .back, #btnBack, [data-sub-back]')?.click());
  await goSub(p, 'rename');
  await p.waitForTimeout(40);
  const r = await p.evaluate(() => { const e = document.querySelector('.step.bind-v4[data-apply-step="rename"]'); const s = getComputedStyle(e); return [parseFloat(s.borderTopWidth), parseFloat(s.paddingLeft), Math.round(e.getBoundingClientRect().left)]; });
  check('DS-3c 이름 정리 화면 카드 아님 — 테두리 0 · 안쪽 여백 0 · 왼쪽 12', JSON.stringify(r) === '[0,0,12]', JSON.stringify(r));
  await p.close();
}
{
  // V-F4 상세 팝업 용도 고르기(ia-v4 §4.8 "용도 고르기 — V-F4" · B.52)
  const V4 = [
    ...VARS.filter((v) => v.id !== 'tx'),
    { id: 'tx', name: 'color/text/default', collectionId: 's', type: 'COLOR', values: { l: { kind: 'alias', aliasId: 'g9', aliasName: 'color/gray/900' }, d: { kind: 'alias', aliasId: 'g0', aliasName: 'color/gray/0' } }, scopes: ['SHAPE_FILL', 'FRAME_FILL'], description: '' },
    { id: 'ff', name: 'font/family', collectionId: 'g', type: 'STRING', values: { m: { kind: 'string', text: 'Pretendard' } }, scopes: [], description: '' },
    { id: 'bl', name: 'flag/on', collectionId: 'g', type: 'BOOLEAN', values: { m: { kind: 'bool', text: 'true' } }, scopes: ['ALL_SCOPES'], description: '' },
  ];
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: V4 });
  await recv(p, sel(1, 0));
  await p.waitForTimeout(300);
  const openDetail = async (col, id) => {
    if (await p.$('.modal')) { await p.click('.modal .m-foot button:not(.primary)'); await p.waitForTimeout(30); }
    await p.click(`#varSide [data-key="side:col:${col}"]`);
    await p.focus(`.vf-n[data-id="${id}"]`);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(40);
  };
  const states = () => p.$$eval('.ed-scopes input[data-scope]', (e) => e.map((x) => `${x.dataset.scope}:${x.checked ? 1 : 0}${x.indeterminate ? 'i' : ''}${x.disabled ? 'd' : ''}`).join(' '));
  await openDetail('s', 'tx');
  const dtTop = () => p.evaluate(() => Math.round([...document.querySelectorAll('.modal .ed-dl dt')].find((d) => d.textContent === 'Description').getBoundingClientRect().top));
  const t0 = await dtTop();
  const closed = await p.$eval('.ed-scopebox', (e) => ({ text: e.textContent, h: Math.round(e.getBoundingClientRect().height), exp: e.getAttribute('aria-expanded'), ctl: e.getAttribute('aria-controls'), warn: getComputedStyle(e.querySelector('.ed-swarn')).display }));
  check('V-F4 닫힌 용도 칸 — 요약 "프레임 채움 · 도형 채움"(피그마 순서와 상관없이 목록 순) · 높이 26 · aria-expanded false · aria-controls · ⚠ 숨김', closed.text === 'Frame fill · Shape fill' && closed.h === 26 && closed.exp === 'false' && closed.ctl === 'edScopeLayer' && closed.warn === 'none', JSON.stringify(closed));
  await p.click('.ed-scopebox');
  await p.waitForTimeout(30);
  const geo = await p.evaluate(() => {
    const L = document.querySelector('.ed-scopes'); const r = L.getBoundingClientRect(); const b = document.querySelector('.ed-scopebox').getBoundingClientRect(); const m = document.querySelector('.modal').getBoundingClientRect();
    return { pos: getComputedStyle(L).position, inDd: L.parentElement === document.querySelector('.ed-scopebox').parentElement && L.previousElementSibling === document.querySelector('.ed-scopebox'), top: Math.round(r.top - b.bottom), gapUp: Math.round(b.top - r.bottom), up: L.classList.contains('up'), rtop: Math.round(r.top), left: Math.round(r.left - b.left), w: Math.round(r.width - b.width), bottom: Math.round(r.bottom), vh: innerHeight, pastModal: r.bottom > m.bottom || r.top < m.top, exp: document.querySelector('.ed-scopebox').getAttribute('aria-expanded') };
  });
  // VF-D35 뒤 탭 줄만큼 칸이 내려가 510 창에서는 위로 열릴 수 있다(방향 규칙 — 아래 공간 < 내용 높이면 위)
  check('V-F4 용도 층 — dd 안 칸 바로 뒤 · position: fixed · 칸 아래 2(또는 아래가 모자라면 칸 위 2) · 같은 왼쪽 · 같은 너비 · 창 안(여백 8) · 팝업 끝을 넘어 뜸 · aria-expanded true', geo.pos === 'fixed' && geo.inDd && (geo.up ? geo.gapUp === 2 && geo.rtop >= 8 : geo.top === 2 && geo.bottom <= geo.vh - 8) && geo.left === 0 && geo.w === 0 && (geo.up || geo.pastModal) && geo.exp === 'true', JSON.stringify(geo));
  check('V-F4 층이 아래 줄을 밀지 않음(설명 줄 자리 그대로)', (await dtTop()) === t0);
  check('V-F4 색 층 — 모든 속성 · 채움(중간) · 프레임 · 도형 켬', (await states()) === 'ALL_SCOPES:0 ALL_FILLS:0i FRAME_FILL:1 SHAPE_FILL:1 TEXT_FILL:0 STROKE_COLOR:0 EFFECT_COLOR:0', await states());
  const lay = await p.evaluate(() => ({ rows: [...document.querySelectorAll('.ed-scopes .ed-srow')].map((x) => [x.textContent, Math.round(x.getBoundingClientRect().height), x.classList.contains('sub')]), sep: !!document.querySelector('.ed-scopes .ed-ssep'), note: document.querySelector('.ed-snote').hidden }));
  check('V-F4 색 층 줄 — 한글 이름 · 줄 28 · 채움 하위 들여쓰기 · 구분선 · 안내 줄 숨김', JSON.stringify(lay.rows.map((r) => r[0])) === JSON.stringify(['All properties', 'Fill', 'Frame', 'Shape', 'Text', 'Stroke', 'Effects']) && lay.rows.every((r) => r[1] === 28) && JSON.stringify(lay.rows.map((r) => r[2])) === JSON.stringify([false, false, true, true, true, false, false]) && lay.sep && lay.note, JSON.stringify(lay));
  await p.click('.ed-scopes input[data-scope="ALL_FILLS"]'); // 중간 상태 → 모두 켬
  check('V-F4 채움 중간 상태를 누르면 셋 모두 켬 · 요약 "채움" · 바뀜 표시', (await states()).startsWith('ALL_SCOPES:0 ALL_FILLS:1 FRAME_FILL:1 SHAPE_FILL:1 TEXT_FILL:1') && (await p.textContent('.ed-scopebox')) === 'Fill' && (await p.$eval('.ed-scopebox', (e) => e.classList.contains('changed'))));
  await p.click('.ed-scopes input[data-scope="STROKE_COLOR"]');
  await p.click('.ed-scopes input[data-scope="ALL_SCOPES"]');
  check('V-F4 모든 속성 켬 — 아래 모두 켜진 채 흐림(disabled) · 요약 "모든 속성"', (await states()) === 'ALL_SCOPES:1 ALL_FILLS:1d FRAME_FILL:1d SHAPE_FILL:1d TEXT_FILL:1d STROKE_COLOR:1d EFFECT_COLOR:1d' && (await p.textContent('.ed-scopebox')) === 'All properties', await states());
  await p.click('.ed-scopes input[data-scope="ALL_SCOPES"]');
  check('V-F4 모든 속성 끔 — 아래 상자도 모두 꺼짐(빈 용도) · 안내 줄 · 요약 "없음 — …"', (await states()) === 'ALL_SCOPES:0 ALL_FILLS:0 FRAME_FILL:0 SHAPE_FILL:0 TEXT_FILL:0 STROKE_COLOR:0 EFFECT_COLOR:0' && (await p.textContent('.ed-scopebox')) === 'None — won\'t show in any property' && !(await p.$eval('.ed-snote', (e) => e.hidden)), await states());
  await p.click('.ed-scopes input[data-scope="ALL_FILLS"]');
  await p.click('.ed-scopes input[data-scope="STROKE_COLOR"]'); // 다음 검사를 위해 채움 · 선으로
  // Esc — 층만 닫고 포커스 용도 칸, 팝업 그대로
  await p.focus('.ed-scopes input[data-scope="GAP"], .ed-scopes input[data-scope="EFFECT_COLOR"]');
  await p.keyboard.press('Escape');
  check('V-F4 Esc — 층만 닫음 · 팝업 그대로 · 포커스 용도 칸 · aria-expanded false', !(await p.$('.ed-scopes')) && !!(await p.$('.modal')) && (await p.evaluate(() => document.activeElement?.classList.contains('ed-scopebox'))) && (await p.getAttribute('.ed-scopebox', 'aria-expanded')) === 'false');
  // 다시 열면 고친 것 그대로(층을 열 때 저장 값으로 다시 만들지 않음)
  await p.click('.ed-scopebox');
  check('V-F4 층을 닫았다 열어도 고친 것 그대로', (await states()) === 'ALL_SCOPES:0 ALL_FILLS:1 FRAME_FILL:1 SHAPE_FILL:1 TEXT_FILL:1 STROKE_COLOR:1 EFFECT_COLOR:0', await states());
  // 별칭 고르개와 하나만
  await p.$eval('.modal .ed-dd', (e) => e.click()); // 위로 연 용도 층이 [▾]를 덮을 수 있어(VF-D35 뒤) 단추를 바로 누름
  await p.waitForTimeout(30);
  check('V-F4 [▾]를 누르면 용도 층 닫힘 · 별칭 고르개 열림(하나만)', !(await p.$('.ed-scopes')) && !!(await p.$('.modal .ed-picker:not(.ed-scopes)')));
  await p.$eval('.ed-scopebox', (e) => e.click()); // 고르개 층이 칸을 덮으므로 칸을 바로 누름(키보드 Enter와 같은 길)
  await p.waitForTimeout(30);
  check('V-F4 용도 칸을 누르면 별칭 고르개 닫힘 · 용도 층 열림', !!(await p.$('.ed-scopes')) && !(await p.$('.modal .ed-picker:not(.ed-scopes)')));
  // 바깥 누름(팝업 안 CSS 줄 [⧉] — 층이 위로 열려도 덮지 않는 칸 아래 자리) — 층만 닫음
  await p.click('.modal .ed-copycss');
  check('V-F4 바깥(팝업 안 다른 칸) 누름 — 층만 닫음 · 포커스는 누른 곳', !(await p.$('.ed-scopes')) && !!(await p.$('.modal')) && (await p.evaluate(() => document.activeElement?.classList.contains('ed-copycss'))));
  // 배경 누름 — 층만 닫고 팝업 그대로
  await p.click('.ed-scopebox');
  await p.mouse.click(5, 500);
  await p.waitForTimeout(30);
  check('V-F4 배경 누름 — 층만 닫고 팝업 그대로', !(await p.$('.ed-scopes')) && !!(await p.$('.modal')) && !(await p.$('.modal .ed-confirm:not([hidden])')));
  // 본문 스크롤 — 층 닫음
  await p.click('.ed-scopebox');
  await p.evaluate(() => { const sc = document.querySelector('.modal .m-scroll'); sc.scrollTop = 0; sc.dispatchEvent(new Event('scroll')); });
  await p.waitForTimeout(30);
  check('V-F4 팝업 본문 스크롤 — 층 닫음(고른 것 그대로)', !(await p.$('.ed-scopes')) && (await p.textContent('.ed-scopebox')) === 'Fill · Stroke');
  // 저장 — 정리한 용도 + base.scopes
  await p.click('.modal .m-foot button.primary');
  const up = (await sent(p, 'UPDATE_VARIABLE')).at(-1);
  check('V-F4 [저장] — scopes ["ALL_FILLS","STROKE_COLOR"](채움 셋 → ALL_FILLS) · base.scopes 피그마 값 그대로 · 이름 · 값 없음 · 저장 중 칸 잠김', JSON.stringify(up.scopes) === '["ALL_FILLS","STROKE_COLOR"]' && JSON.stringify(up.base.scopes) === '["SHAPE_FILL","FRAME_FILL"]' && up.name === undefined && up.values === undefined && (await p.$eval('.ed-scopebox', (e) => e.disabled)), JSON.stringify(up));
  const usersBefore = (await sent(p, 'FIND_VAR_USERS')).length;
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: up.reqId, ok: true, applied: ['scopes'] });
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: V4.map((v) => (v.id === 'tx' ? { ...v, scopes: ['STROKE_COLOR', 'ALL_FILLS'] } : v)) });
  await p.waitForTimeout(40);
  check('V-F4 저장 응답 뒤 — 새 값으로 요약 "채움 · 선" · 바뀜 표시 없음 · [저장] 잠김 · 쓰인 곳 다시 찾지 않음(용도만)', (await p.textContent('.ed-scopebox')) === 'Fill · Stroke' && !(await p.$eval('.ed-scopebox', (e) => e.classList.contains('changed') || e.disabled)) && (await p.$eval('.modal .m-foot button.primary', (e) => e.disabled || e.getAttribute('aria-disabled') === 'true')) && (await sent(p, 'FIND_VAR_USERS')).length === usersBefore);
  // 거절
  await p.click('.ed-scopebox');
  await p.click('.ed-scopes input[data-scope="EFFECT_COLOR"]');
  await p.keyboard.press('Escape');
  await p.click('.modal .m-foot button.primary');
  const up2 = (await sent(p, 'UPDATE_VARIABLE')).at(-1);
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: up2.reqId, ok: false, applied: [], error: { code: 'scopes', message: 'invalid scope' } });
  await p.waitForTimeout(30);
  check('V-F4 피그마 거절 — 알림 줄 "피그마가 이 용도를 받지 않아요" · 용도 칸 오류 표시 · 포커스 용도 칸 · 고른 것 그대로', (await p.textContent('.modal .ed-alert')) === 'Figma doesn\'t accept this scope' && (await p.$eval('.ed-scopebox', (e) => e.classList.contains('err'))) && (await p.evaluate(() => document.activeElement?.classList.contains('ed-scopebox'))) && (await p.textContent('.ed-scopebox')) === 'Fill · Stroke · Effects');
  await p.click('.ed-scopebox');
  await p.click('.ed-scopes input[data-scope="EFFECT_COLOR"]');
  check('V-F4 다시 고르면 오류 표시 지움', !(await p.$eval('.ed-scopebox', (e) => e.classList.contains('err'))));
  await p.keyboard.press('Escape');
  // 글자 — 빈 용도 · 짧은 목록은 아래로
  await openDetail('g', 'ff');
  const ec = await p.$eval('.ed-scopebox', (e) => ({ text: e.textContent, warn: getComputedStyle(e.querySelector('.ed-swarn')).display }));
  check('V-F4 빈 용도 — 닫힌 칸 ⚠ + "없음 — 어떤 속성에도 안 보여요"', ec.text === 'None — won\'t show in any property' && ec.warn !== 'none', JSON.stringify(ec));
  await p.click('.ed-scopebox');
  await p.waitForTimeout(30);
  const sg = await p.evaluate(() => { const L = document.querySelector('.ed-scopes'); const r = L.getBoundingClientRect(); const b = document.querySelector('.ed-scopebox').getBoundingClientRect(); return { down: r.top > b.bottom, up: L.classList.contains('up'), rows: [...L.querySelectorAll('.ed-srow')].map((x) => x.textContent), note: !L.querySelector('.ed-snote').hidden, noteText: L.querySelector('.ed-snote').textContent, h: Math.round(r.height) }; });
  check('V-F4 글자 층 — 짧은 목록은 아래로(내용 높이 기준) · 모든 속성 · 글자 내용 · 글꼴 · 글꼴 스타일 · 빈 용도 안내 줄', sg.down && !sg.up && JSON.stringify(sg.rows) === JSON.stringify(['All properties', 'Text content', 'Font family', 'Font style']) && sg.note && sg.noteText === 'This variable won\'t show in any property' && sg.h < 280, JSON.stringify(sg));
  await p.click('.ed-scopes input[data-scope="FONT_FAMILY"]');
  check('V-F4 하나 켜면 안내 줄 · ⚠ 사라짐 · 요약 "글꼴"', (await p.$eval('.ed-snote', (e) => e.hidden)) && (await p.textContent('.ed-scopebox')) === 'Font family');
  await p.click('.ed-scopes input[data-scope="FONT_FAMILY"]');
  check('V-F4 다시 모두 끄면 바뀜 아님(처음도 빈 용도) · 안내 줄 다시', !(await p.$eval('.ed-scopebox', (e) => e.classList.contains('changed'))) && !(await p.$eval('.ed-snote', (e) => e.hidden)));
  await p.keyboard.press('Escape');
  // 숫자 — 머리 글 "글자" · 15줄 · 층 안 스크롤
  await openDetail('g', 'sp8');
  await p.click('.ed-scopebox');
  await p.waitForTimeout(30);
  const nm = await p.evaluate(() => { const L = document.querySelector('.ed-scopes'); const b = L.querySelector('.ed-sbody'); return { n: L.querySelectorAll('input[data-scope]').length, head: L.querySelector('.ed-shead')?.textContent, subs: [...L.querySelectorAll('.ed-srow.sub')].map((x) => x.textContent), scroll: b.scrollHeight > b.clientHeight, h: Math.round(L.getBoundingClientRect().height) }; });
  check('V-F4 숫자 층 — 상자 15 · 머리 글 "글자" 아래 7개 들여쓰기 · 280 이하로 층 안 스크롤', nm.n === 15 && nm.head === 'Text' && nm.subs.length === 7 && nm.subs[0] === 'Text content' && nm.scroll && nm.h <= 280, JSON.stringify(nm));
  await p.keyboard.press('Escape');
  // 참거짓 — 칸 없음
  await openDetail('g', 'bl');
  const bd = await p.evaluate(() => { const dt = [...document.querySelectorAll('.modal .ed-dl dt')].find((d) => d.textContent === 'Scope'); return { text: dt.nextElementSibling.textContent, box: !!document.querySelector('.modal .ed-scopebox') }; });
  check('V-F4 참거짓 — 용도 칸 없이 "참거짓 변수는 용도를 정할 수 없어요"', bd.text === 'Boolean variables can\'t have a scope' && !bd.box, JSON.stringify(bd));
  await p.close();
}
{
  // VF-D35 상세 팝업 탭 — 오류 포커스는 [속성]으로 · [계속 고치기] · 스크롤 맨 위 · 새 변수 팝업 탭 없음 · 큰 선택 늦은 응답(§4.8 "탭 나누기" · B.53)
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, sel(1, 0));
  await p.waitForTimeout(300);
  const openTx = async () => {
    await p.click('#varSide [data-key="side:col:s"]');
    await p.focus('.vf-n[data-id="tx"]');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(40);
  };
  await openTx();
  const r1 = (await sent(p, 'FIND_VAR_USERS')).at(-1);
  const many = Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, name: `Layer ${i}` }));
  await recv(p, { type: 'VAR_USERS', reqId: r1.reqId, layers: many, totalLayers: 30, places: 30 });
  await p.waitForTimeout(30);
  // 고친 이름 → [쓰인 곳]에서 [저장] → 이름 거절 → [속성]으로 · 이름 칸 포커스
  await p.fill('.modal .ed-dl input[type="text"]', 'color/text/x');
  await p.click('#edTabUses');
  await p.evaluate(() => { const sc = document.querySelector('.modal .m-scroll'); sc.scrollTop = sc.scrollHeight; });
  await p.click('#edTabProps');
  check('VF-D35 탭 바꿈 — 본문 스크롤 맨 위(scrollTop 0)', (await p.$eval('.modal .m-scroll', (e) => e.scrollTop)) === 0);
  await p.click('#edTabUses');
  await p.click('.modal .m-foot button.primary');
  const up = (await sent(p, 'UPDATE_VARIABLE')).at(-1);
  await recv(p, { type: 'VARIABLE_UPDATED', reqId: up.reqId, ok: false, applied: [], error: { code: 'name', message: 'bad' } });
  await p.waitForTimeout(30);
  check('VF-D35 [쓰인 곳]에서 저장 → 이름 거절 — [속성]으로 바꾸고 이름 칸 포커스', (await p.$eval('#edPanelProps', (e) => !e.hidden)) && (await p.evaluate(() => document.activeElement?.matches('.modal .ed-dl input[type="text"]'))));
  // 입력 오류(빈 토막) → [쓰인 곳]에서 [저장] → [속성] · 이름 칸
  await p.fill('.modal .ed-dl input[type="text"]', 'color//x');
  await p.click('#edTabUses');
  await p.click('.modal .m-foot button.primary', { force: true }); // 잠긴 [저장]도 눌러 사유를 본다(aria-disabled)
  await p.waitForTimeout(30);
  check('VF-D35 [쓰인 곳]에서 입력 오류 저장 — [속성]으로 · 이름 칸 포커스', (await p.$eval('#edPanelProps', (e) => !e.hidden)) && (await p.evaluate(() => document.activeElement?.matches('.modal .ed-dl input[type="text"]'))));
  // [계속 고치기] — 직전 칸이 [속성]이면 [속성]으로
  await p.click('#edTabUses');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  const keep = await p.$('.modal .ed-confirm:not([hidden]) button:nth-of-type(2)');
  if (keep) await keep.click();
  await p.waitForTimeout(30);
  check('VF-D35 Esc 확인 줄 → [계속 고치기] — 직전 칸(고른 [쓰인 곳] 탭)으로 · 고친 이름 그대로', !!keep && (await p.evaluate(() => document.activeElement?.id)) === 'edTabUses' && (await p.inputValue('.modal .ed-dl input[type="text"]')) === 'color//x');
  await p.click('.modal .m-foot button:not(.primary)');
  await p.waitForTimeout(30);
  // 큰 선택으로 다시 열면 앞 팝업의 늦은 VAR_USERS가 들어가지 않음
  await openTx();
  const r2 = (await sent(p, 'FIND_VAR_USERS')).at(-1);
  await p.click('.modal .m-foot button:not(.primary)');
  await recv(p, { ...sel(1, 0), scanned: 400 });
  await p.waitForTimeout(40);
  await openTx();
  await recv(p, { type: 'VAR_USERS', reqId: r2.reqId, layers: [{ id: 'z', name: 'Late' }], totalLayers: 1, places: 1 });
  await p.waitForTimeout(30);
  const late = await p.evaluate(() => ({ cnt: document.querySelector('#edTabUses .n')?.textContent, late: [...document.querySelectorAll('.modal .var-use')].length, txt: document.querySelector('#edPanelUses')?.textContent ?? '' }));
  check('VF-D35 큰 선택으로 다시 연 팝업 — 늦은 VAR_USERS 안 들어감 · 탭 수 없음 · "선택이 커서 자동으로 찾지 않아요"', late.cnt === '' && late.late === 0 && late.txt.includes('Selection is large'), JSON.stringify(late));
  await p.click('.modal .m-foot button:not(.primary)');
  await p.waitForTimeout(30);
  // 새 변수 팝업 — 탭 없음
  await p.click('#btnCreateVar');
  await p.waitForTimeout(40);
  check('VF-D35 새 변수 팝업 — 탭 줄 없음', !!(await p.$('.modal')) && !(await p.$('.modal [role="tablist"]')));
  await p.close();
}
{
  // S-6b 도구 탭 · 도구 목록 · 브랜드 팔레트(ia-v4 §4.11a "S-6b" · B.56)
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.waitForTimeout(40);
  const tabs = await p.$$eval('.tab-list [role="tab"]', (e) => e.map((x) => x.textContent));
  check('S-6b 탭 줄 [선택 | 변수 | 도구]', JSON.stringify(tabs) === JSON.stringify(['Selection', 'Variables', 'Tools']), JSON.stringify(tabs));
  await p.focus('#tabbtn-variables');
  await p.keyboard.press('ArrowRight');
  check('S-6b → 키로 도구 탭 · 고름 · 포커스', (await p.getAttribute('#tabbtn-tools', 'aria-selected')) === 'true' && (await p.evaluate(() => document.activeElement?.id)) === 'tabbtn-tools' && (await visible(p, '#tab-tools')));
  await p.keyboard.press('ArrowRight');
  check('S-6b 끝에서 → 처음(선택)으로 돈다', (await p.getAttribute('#tabbtn-select', 'aria-selected')) === 'true');
  await p.click('#tabbtn-tools');
  const rows = await p.$$eval('#toolList .tool-row', (e) => e.map((x) => ({ t: x.dataset.tool, a: x.getAttribute('aria-label'), lock: x.querySelector('.tool-lock')?.textContent ?? '', h: Math.round(x.getBoundingClientRect().height), bt: getComputedStyle(x).borderTopWidth, bb: getComputedStyle(x).borderBottomWidth, r: getComputedStyle(x).borderTopLeftRadius })));
  check('S-6b 목록 일곱 줄(B.127 스타일 → 변수 · B.143 Merge duplicates · B.106 컴포넌트 만들기 · B.130 Arrange variants 포함) · 접근성 이름 · 무료면 다크 · 텍스트 스타일만 🔒 · 높이 52 · 아래 선만(카드 아님)',
    rows.length === 7 && rows[6].t === 'arrange' && rows[6].lock === '' && rows[6].a === "Arrange variants · Line up a set's variants in a labeled grid · Free" && rows[3].t === 'stv' && rows[3].lock === '' && rows[4].t === 'merge' && rows[4].lock === '' && rows[5].t === 'component' && rows[5].lock === '' && rows[5].a === 'Create components · Components and sets from frames inside a frame · Beta · Free' && rows[0].a === 'Brand palette · Steps, harmony and neutrals from a base color' && rows[1].a === 'Dark mode · Fills Dark values by flipping Light colors · Pro' && rows[0].lock === '' && rows[1].lock === '🔒' && rows[2].lock === '🔒' && rows.every((r) => r.h === 52 && r.bt === '0px' && r.bb === '1px' && r.r === '0px'), JSON.stringify(rows));
  check('S-6b 안내 글 · 임시 알림 없음(S-6c1)', (await p.textContent('#toolList .tools-intro')) === 'Creates in the file — no selection needed' && (await p.$('#toolList .tools-temp')) === null);
  const badList = await nestedCards(p);
  check('S-6b 카드 안 카드 0 — 도구 목록', badList.length === 0, badList.join(' · '));
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await p.waitForTimeout(20);
  check('S-6b 유료가 되면 🔒 지움 · 접근성 이름에서 " · 유료" 빠짐', (await p.$$eval('#toolList .tool-lock', (e) => e.every((x) => x.textContent === ''))) && (await p.getAttribute('#toolList [data-tool="dark"]', 'aria-label')) === 'Dark mode · Fills Dark values by flipping Light colors');
  // 다크 줄 → 도구 탭 다크 화면(S-6c1) · ←는 도구 목록 그 줄
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(40);
  check('S-6b 다크 줄 → 도구 탭 다크 화면(S-6c1) · 머리 "다크 모드" · 탭 그대로', (await p.getAttribute('#tabbtn-tools', 'aria-selected')) === 'true' && (await visible(p, '#toolDark')) && (await p.textContent('#toolTitle')) === 'Dark mode' && !(await visible(p, '#toolList')));
  await p.click('#btnToolBack');
  await p.waitForTimeout(40);
  check('S-6b ← → 도구 목록 · 포커스 다크 줄', (await p.getAttribute('#tabbtn-tools', 'aria-selected')) === 'true' && (await p.evaluate(() => document.activeElement?.dataset?.tool)) === 'dark' && (await visible(p, '#toolList')));
  await p.click('#toolList [data-tool="ts"]');
  await p.waitForTimeout(40);
  await p.focus('#tsMakeVars');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(40);
  check('S-6b 텍스트 스타일 줄 → 텍스트 스타일 화면 · Esc → 도구 목록 · 포커스 텍스트 스타일 줄', (await p.getAttribute('#tabbtn-tools', 'aria-selected')) === 'true' && (await p.evaluate(() => document.activeElement?.dataset?.tool)) === 'ts');
  // 팔레트 화면
  const n0 = (await sent(p, 'CREATE_TOKENS')).length;
  await p.click('#toolList [data-tool="palette"]');
  await p.waitForTimeout(40);
  const pv1 = (await sent(p, 'CREATE_TOKENS')).at(-1);
  check('S-6b 팔레트 들어가면 조용한 미리보기 1번(globalOnly · preview · 66토큰) · 포커스 기준 색 피커', (await sent(p, 'CREATE_TOKENS')).length === n0 + 1 && pv1.preview === true && pv1.globalOnly === true && !pv1.replacePalette && pv1.tokens.length === 66 && (await p.evaluate(() => document.activeElement?.id)) === 'brand', JSON.stringify({ n: pv1?.tokens?.length }));
  const head = await p.evaluate(() => ({ t: document.querySelector('#toolHead .sub-title')?.textContent, back: document.getElementById('btnToolBack')?.getAttribute('aria-label'), hint: document.querySelector('#toolPalette .pal-hint')?.textContent, seed: document.getElementById('paletteSeedLabel')?.textContent, hexA: document.getElementById('brandHex').getAttribute('aria-label'), b2: document.getElementById('brand2').getAttribute('aria-label'), b2h: document.getElementById('brand2Hex').getAttribute('aria-label'), pickL: document.getElementById('brand').getAttribute('aria-labelledby') }));
  check('S-6b 머리 "← 브랜드 팔레트" · 안내 · 입력 접근성 이름', head.t === 'Brand palette' && head.back === 'Back' && head.hint === 'Creates Global color variables from a base color' && head.seed === 'Base color' && head.hexA === 'Base color hex' && head.b2 === 'Choose second color' && head.b2h === 'Second color hex' && head.pickL === 'paletteSeedLabel', JSON.stringify(head));
  const lst = await p.$$eval('#paletteList .pal-row', (e) => e.map((x) => ({ a: x.getAttribute('aria-label'), n: x.querySelector('.pn').textContent, u: x.querySelector('.pu').textContent, c: x.querySelectorAll('.ps i').length, tip: x.querySelector('.ps i').title, h: Math.round(x.getBoundingClientRect().height) })));
  check('S-6b 계열 줄 6 · 이름 · 쓰임 · 11칸 · 칸 툴팁 · 접근성 이름 · 높이 32', lst.length === 6 && lst[0].n === 'blue' && lst[0].u === 'Primary' && lst[1].u === 'Neutral' && lst[0].a === 'blue · Primary · 11 colors' && lst.every((r) => r.c === 11 && r.h === 32) && lst[0].tip.startsWith('color/blue/50 · #'), JSON.stringify(lst.slice(0, 2)));
  // B.71 DK-S8 돌아가기 ‹(DK-S9 팔레트 견본은 되돌림 — 띠 그대로)
  check('B.71 DK-S8 도구 화면 돌아가기 = chevron-left(‹)', (await p.$eval('#btnToolBack svg', (e) => e.innerHTML)).includes('m15 18-6-6 6-6'));
  check('S-6b 아래 고정 줄 "6계열 · 66색" · [변수 66개 만들기]', (await p.textContent('#paletteCount')) === '6 families · 66 colors' && (await p.textContent('#btnPaletteMake')) === 'Create 66 variables' && (await p.$eval('#paletteFoot', (e) => e.getClientRects().length > 0 && getComputedStyle(e).position === 'fixed')));
  check('S-6b 응답 전 — 세는 중 잠금 · 주 버튼 없음', (await lockMsg(p, '#btnPaletteMake')) === 'Counting changed variables…' && !(await p.$eval('#btnPaletteMake', (b) => b.classList.contains('primary'))) && (await p.textContent('#paletteOverwrite')) === '');
  const names = pv1.tokens.slice(0, 12).map((x) => x.name);
  const st = Object.fromEntries(pv1.tokens.map((x) => [x.name, { state: 'update' }]));
  for (const nm of names) st[nm] = { state: 'update', valueDiffers: true };
  await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 66, summary: '', preview: true, reqId: pv1.reqId, tokenStates: st });
  await p.waitForTimeout(30);
  const ov = await p.$eval('#paletteOverwrite', (e) => ({ t: e.textContent, tip: e.title, c: getComputedStyle(e).color }));
  check('S-6b 바뀌는 값 12개 — "기존 변수 12개의 값이 바뀌어요" · 툴팁 앞 10개 + " 외 2개" · 실행 열림 · 주 버튼 · aria-describedby',
    ov.t === '12 existing variables will change value' && ov.tip.split('\n').length === 10 && ov.tip.endsWith(' +2 more') && !(await locked(p, '#btnPaletteMake')) && (await p.$eval('#btnPaletteMake', (b) => b.classList.contains('primary'))) && (await p.getAttribute('#btnPaletteMake', 'aria-describedby')) === 'paletteOverwrite', JSON.stringify(ov));
  check('S-6b 팔레트 미리보기는 다른 화면 상태 줄에 닿지 않음(상자 0)', (await p.$$('.status .ux')).length === 0);
  // 입력 바꿈 → 350ms 뒤 한 번 · 그 사이 세는 중 잠금
  await p.check('#incStatus').catch(() => {});
  await p.click('#incStatus');
  await p.waitForTimeout(20);
  check('S-6b 입력 바꿈 — 바로 다시 그림(4계열) · 세는 중 잠금 · 알림 비움', (await p.$$eval('#paletteList .pal-row', (e) => e.length)) === 2 && (await locked(p, '#btnPaletteMake')) && (await p.textContent('#paletteOverwrite')) === '');
  const nBefore = (await sent(p, 'CREATE_TOKENS')).length;
  await p.click('#incStatus');
  await p.waitForTimeout(450);
  const pv2 = (await sent(p, 'CREATE_TOKENS')).at(-1);
  check('S-6b 빠르게 두 번 바꿈 → 350ms 뒤 미리보기 1번(마지막 입력)', (await sent(p, 'CREATE_TOKENS')).length === nBefore + 1 && pv2.tokens.length === 66);
  // 두 번 바꿔 처음 입력으로 돌아옴 — 입력 키가 센 키와 같아 잠그지 않음 · 앞 알림 그대로
  check('S-6b 처음 입력으로 돌아옴 — 잠그지 않음 · 앞 알림(12개) 그대로', !(await locked(p, '#btnPaletteMake')) && (await p.textContent('#paletteOverwrite')) === '12 existing variables will change value');
  // 앞 번호 늦은 응답 — 삼킴(메인 처리기 닿지 않음): pv2에 답하기 전에 다시 세기(pv2b)를 보낸 뒤 pv2가 늦게 옴
  await p.evaluate(() => { document.getElementById('tabbtn-select').click(); document.getElementById('tabbtn-tools').click(); });
  await p.waitForTimeout(30);
  const pv2b = (await sent(p, 'CREATE_TOKENS')).at(-1);
  await p.evaluate(() => { document.getElementById('tabbtn-select').click(); document.getElementById('tabbtn-tools').click(); });
  await p.waitForTimeout(30);
  const pv2c = (await sent(p, 'CREATE_TOKENS')).at(-1);
  // 메인 처리기로 새면 상태 줄 상자가 아니라 error Toast로 뜬다(S-6c2 뒤 OP_STATUS에 CREATE_TOKENS 자리 없음) — 둘 다 본다
  const stat0 = { k: (await p.$$('.status .ux')).length, toast: await toastText(p), err: !!(await p.$('#toastHost .ds-toast--error')) };
  await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 0, summary: 'late', preview: true, reqId: pv2.reqId, tokenStates: {} });
  await recv(p, { type: 'ERROR', op: 'CREATE_TOKENS', message: 'x', reqId: pv2b.reqId });
  await p.waitForTimeout(20);
  check('S-6b 앞 번호 늦은 응답(결과 · ERROR) — 삼킴(알림 그대로 · 상태 줄 상자 그대로 · Toast 그대로 · error Toast 없음)', pv2c.reqId !== pv2b.reqId && (await p.textContent('#paletteOverwrite')) === '12 existing variables will change value' && (await p.$$('.status .ux')).length === stat0.k && !stat0.err && (await toastText(p)) === stat0.toast && !(await p.$('#toastHost .ds-toast--error')), JSON.stringify({ stat0, o: await p.textContent('#paletteOverwrite') }));
  await recv(p, { type: 'ERROR', op: 'CREATE_TOKENS', message: 'boom', reqId: pv2c.reqId });
  await p.waitForTimeout(20);
  const cf = await p.$eval('#paletteOverwrite', (e) => ({ t: e.textContent, fail: e.classList.contains('fail') }));
  check('S-6b 미리보기 ERROR — "바뀌는 변수를 세지 못했어요"(회색) · 실행 열림 · Toast 없음', cf.t === 'Couldn\'t count changed variables' && cf.fail && !(await locked(p, '#btnPaletteMake')) && !(await p.$('#toastHost .ds-toast--error')), JSON.stringify(cf));
  // 입력 그대로 다시 세기(창 다시 들어옴과 같은 readScreen) — 잠그지 않음
  await p.evaluate(() => { document.getElementById('tabbtn-select').click(); document.getElementById('tabbtn-tools').click(); });
  await p.waitForTimeout(30);
  const pv3 = (await sent(p, 'CREATE_TOKENS')).at(-1);
  check('S-6b 탭을 오갔다 들어옴 — 다시 세기는 보내지만 잠그지 않음 · 앞 알림 그대로 · 팔레트 화면 그대로', pv3.reqId !== pv2c.reqId && !(await locked(p, '#btnPaletteMake')) && (await p.textContent('#paletteOverwrite')) === 'Couldn\'t count changed variables' && (await visible(p, '#toolPalette')));
  await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 66, summary: '', preview: true, reqId: pv3.reqId, tokenStates: {} });
  await p.waitForTimeout(20);
  check('S-6b 바뀌는 값 0 — 알림 없음', (await p.textContent('#paletteOverwrite')) === '');
  // hex 틀림 — 목록 그대로 · 경고 줄 · 전제 잠금 · 다른 입력 바꿔도 다시 그리지 않음 · 미리보기 없음
  const nHex = (await sent(p, 'CREATE_TOKENS')).length;
  await p.fill('#brandHex', '#3366f');
  await p.waitForTimeout(20);
  await p.click('#incNeutral');
  await p.waitForTimeout(400);
  const note = await p.$eval('#paletteNote', (e) => ({ h: e.hidden, t: e.textContent, c: getComputedStyle(e).color }));
  check('S-6b hex 틀림 — 경고 줄 · 목록 6줄 그대로(중립을 꺼도) · 잠금 사유 = 경고 글 · 주 버튼 없음 · 미리보기 안 보냄',
    !note.h && note.t === 'Enter the base color as #RRGGBB' && (await p.$$eval('#paletteList .pal-row', (e) => e.length)) === 6 && (await lockMsg(p, '#btnPaletteMake')) === 'Enter the base color as #RRGGBB' && !(await p.$eval('#btnPaletteMake', (b) => b.classList.contains('primary'))) && (await sent(p, 'CREATE_TOKENS')).length === nHex, JSON.stringify(note));
  await p.click('#incNeutral');
  await p.fill('#brandHex', '#3366ff');
  await p.waitForTimeout(400);
  check('S-6b hex를 처음 값으로 고침 — 같은 입력 키라 잠그지 않음 · 경고 줄 숨김', !(await locked(p, '#btnPaletteMake')) && (await p.$eval('#paletteNote', (e) => e.hidden)));
  // 만들기 · 쓰기 중 미룸 · 결과 Toast
  await p.click('#btnPaletteMake');
  const mk = (await sent(p, 'CREATE_TOKENS')).at(-1);
  check('S-6b 만들기 → CREATE_TOKENS{replacePalette · globalOnly}(미리보기 아님)', mk.replacePalette === true && mk.globalOnly === true && !mk.preview && mk.tokens.length === 66);
  check('S-6b 만드는 중 — 실행 버튼 쓰기 잠금 "브랜드 팔레트 작업이 끝나면 다시 해 주세요" · 주 버튼 그대로', (await lockMsg(p, '#btnPaletteMake')) === 'Wait for “Brand palette” to finish' && (await p.$eval('#btnPaletteMake', (b) => b.classList.contains('primary'))));
  const nMid = (await sent(p, 'CREATE_TOKENS')).length;
  await p.click('#incStatus');
  await p.waitForTimeout(450);
  check('S-6b 만드는 중 입력 바꿈 — 다시 그림 · 미리보기 미룸(안 보냄)', (await p.$$eval('#paletteList .pal-row', (e) => e.length)) === 2 && (await sent(p, 'CREATE_TOKENS')).length === nMid);
  await recv(p, { type: 'CREATE_RESULT', created: 62, updated: 4, changedCount: 4, summary: 'Global 66개 (생성 62 / 갱신 4)', roles: 0, reqId: mk.reqId });
  await p.waitForTimeout(40);
  const after = (await sent(p, 'CREATE_TOKENS')).slice(nMid);
  check('S-6b 다 됨 — success Toast "브랜드 팔레트를 만들었어요 · 새로 62개 · 값 바뀜 4개" · CREATE_SEMANTICS 없음 · 미룬 미리보기 보냄(지금 입력)',
    (await toastText(p)) === 'Palette created · 62 new · 4 updated' && (await p.$eval('#toastHost .ds-toast', (e) => e.classList.contains('ds-toast--success'))) && (await sent(p, 'CREATE_SEMANTICS')).length === 0 && after.length >= 1 && after.every((m) => m.preview) && after.at(-1).tokens.length === 22, `${await toastText(p)} · ${after.length}`);
  check('S-6b 다 됨 — 화면 그대로(입력 값 유지 — T-D11)', (await visible(p, '#toolPalette')) && !(await p.$eval('#incStatus', (e) => e.checked)));
  const pvA = after.at(-1);
  await recv(p, { type: 'CREATE_RESULT', created: 22, updated: 0, summary: '', preview: true, reqId: pvA.reqId, tokenStates: {} });
  await p.waitForTimeout(20);
  await p.click('#btnPaletteMake');
  const mk2 = (await sent(p, 'CREATE_TOKENS')).at(-1);
  await recv(p, { type: 'CREATE_RESULT', created: 20, updated: 2, changedCount: 0, skippedManual: 2, summary: '', roles: 0, reqId: mk2.reqId });
  await p.waitForTimeout(30);
  check('S-6b 직접 만든 변수 건너뜀 — warning Toast · " · 직접 만든 변수라 건너뜀 2"', (await toastText(p)) === 'Palette created · 20 new · 0 updated · 2 skipped (your own variables)' && (await p.$eval('#toastHost .ds-toast', (e) => e.classList.contains('ds-toast--warning'))), await toastText(p));
  await p.waitForTimeout(20);
  const pvB = (await sent(p, 'CREATE_TOKENS')).at(-1);
  await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 22, summary: '', preview: true, reqId: pvB.reqId, tokenStates: {} });
  await p.waitForTimeout(20);
  await p.click('#btnPaletteMake');
  const mk3 = (await sent(p, 'CREATE_TOKENS')).at(-1);
  await recv(p, { type: 'ERROR', op: 'CREATE_TOKENS', message: 'network timeout', reqId: mk3.reqId });
  await p.waitForTimeout(30);
  check('S-6b 만들기 실패 — error Toast · 상태 줄에 오류 상자 없음', (await p.$eval('#toastHost .ds-toast', (e) => e.classList.contains('ds-toast--error'))) && (await p.$$('.status .ux.danger')).length === 0);
  if (await toastActShown(p)) {
    const nR = (await sent(p, 'CREATE_TOKENS')).length;
    await p.click('#toastHost .ds-toast__action');
    const rr = (await sent(p, 'CREATE_TOKENS')).at(-1);
    check('S-6b [다시 시도] → 같은 만들기를 새 reqId로', (await sent(p, 'CREATE_TOKENS')).length === nR + 1 && rr.replacePalette === true && !rr.preview && rr.reqId !== mk3.reqId);
    await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 22, changedCount: 0, summary: '', roles: 0, reqId: rr.reqId });
    await p.waitForTimeout(30);
  }
  // ← · Esc
  await p.focus('#brandHex');
  await p.keyboard.press('Escape');
  check('S-6b hex 칸 Esc — 그대로(글자 칸)', await visible(p, '#toolPalette'));
  await p.focus('#incNeutral');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(20);
  check('S-6b 체크박스 Esc → 도구 목록 · 포커스 브랜드 팔레트 줄', (await visible(p, '#toolList')) && (await p.evaluate(() => document.activeElement?.dataset?.tool)) === 'palette');
  await p.click('#toolList [data-tool="palette"]');
  await p.waitForTimeout(20);
  check('S-6b 다시 들어오면 입력 값 그대로(T-P6)', !(await p.$eval('#incStatus', (e) => e.checked)) && (await p.$$eval('#paletteList .pal-row', (e) => e.length)) === 2);
  // ⚙ 설정 → ← 도구 탭 팔레트
  await p.click('#btnSettings');
  await p.click('#btnSettings'); // DK-D13 — 다시 누르면 연 탭으로
  await p.waitForTimeout(20);
  check('S-6b ⚙ → ← 도구 탭 팔레트 화면으로', (await p.getAttribute('#tabbtn-tools', 'aria-selected')) === 'true' && (await visible(p, '#toolPalette')));
  const badPal = await nestedCards(p);
  check('S-6b 카드 안 카드 0 — 팔레트 화면', badPal.length === 0, badPal.join(' · '));
  // B.153 팔레트 기본 Semantic(ia-v4 §4.11 ① PS-D1–PS-D8)
  {
    await p.click('#incStatus'); // 6계열(66색 · 역할 22)
    await p.waitForTimeout(450);
    const pvS = (await sent(p, 'CREATE_TOKENS')).at(-1);
    const semUi = async () => p.evaluate(() => ({ on: document.getElementById('palSem').checked, dis: document.getElementById('palSem').getAttribute('aria-disabled'), lock: document.getElementById('palSemLock').hidden, sub: document.getElementById('palSemSub').textContent, note: document.getElementById('palSemNote').hidden ? '' : document.getElementById('palSemNote').textContent, tip: document.getElementById('palSemNote').title, btn: document.getElementById('btnPaletteMake').textContent }));
    check('B.153 ① Pro — 체크 처음 켬 · 잠금 없음 · 미리보기에 역할 22개 · 회색 한 줄', pvS.preview && Object.keys(pvS.paletteSemantics ?? {}).length === 22 && pvS.paletteSemantics['color/background/brand'] === 'color/blue/500' && (await semUi()).on && (await semUi()).dis === null && (await semUi()).lock && (await semUi()).sub === '22 Semantic for background, text, border and icon — Create Dark needs them', JSON.stringify(await semUi()));
    check('B.153 ① 세는 중 — 버튼 글 Create 66 variables', (await semUi()).btn === 'Create 66 variables', (await semUi()).btn);
    await recv(p, { type: 'CREATE_RESULT', created: 66, updated: 0, summary: '', preview: true, reqId: pvS.reqId, tokenStates: {}, paletteSem: { made: 22, changed: 0, kept: [], darkMode: false } });
    await p.waitForTimeout(20);
    check('B.153 ① 센 뒤 — 버튼 "Create 66 variables + 22 Semantic" · 둘째 줄 없음', (await semUi()).btn === 'Create 66 variables + 22 Semantic' && (await semUi()).note === '', JSON.stringify(await semUi()));
    // 체크 끔 → 다시 셈(역할 없이) · 버튼 지금 글
    await p.click('#palSem');
    await p.waitForTimeout(450);
    const pvOff = (await sent(p, 'CREATE_TOKENS')).at(-1);
    await recv(p, { type: 'CREATE_RESULT', created: 66, updated: 0, summary: '', preview: true, reqId: pvOff.reqId, tokenStates: {} });
    await p.waitForTimeout(20);
    check('B.153 체크 끔 — 다시 셈 · 미리보기에 역할 없음 · 버튼 Create 66 variables', pvOff.reqId !== pvS.reqId && !pvOff.paletteSemantics && !(await semUi()).on && (await semUi()).btn === 'Create 66 variables', JSON.stringify(await semUi()));
    // 다시 켬 → kept 2
    await p.click('#palSem');
    await p.waitForTimeout(450);
    const pvK = (await sent(p, 'CREATE_TOKENS')).at(-1);
    await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 66, summary: '', preview: true, reqId: pvK.reqId, tokenStates: {}, paletteSem: { made: 0, changed: 7, same: 13, kept: ['color/text/default', 'color/border/default'], darkMode: true } });
    await p.waitForTimeout(20);
    check('B.153 ③ kept 2 — 둘째 줄 "2 Semantic made elsewhere stay as they are"(툴팁 이름) · 버튼 + 20 Semantic', (await semUi()).note === '2 Semantic made elsewhere stay as they are' && (await semUi()).tip === 'color/text/default\ncolor/border/default' && (await semUi()).btn === 'Create 66 variables + 20 Semantic', JSON.stringify(await semUi()));
    // 만들기(다시 · Dark 있음) → Toast
    await p.click('#btnPaletteMake');
    const mkS = (await sent(p, 'CREATE_TOKENS')).at(-1);
    check('B.153 만들기 — CREATE_TOKENS{globalOnly · paletteSemantics 22}', !mkS.preview && mkS.globalOnly === true && Object.keys(mkS.paletteSemantics ?? {}).length === 22);
    await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 66, changedCount: 9, summary: '', roles: 0, reqId: mkS.reqId, paletteSem: { made: 0, changed: 0, same: 20, kept: ['color/text/default', 'color/border/default'], darkMode: true } });
    await p.waitForTimeout(40);
    check('B.153 ⑤ 다시 · Dark 있음 — warning "Palette updated · 9 Global variables changed · 2 Semantic kept · Dark may be out of date" · [Create Dark →]',
      (await toastText(p)) === 'Palette updated · 9 Global variables changed · 2 Semantic kept · Dark may be out of date' && (await p.$eval('#toastHost .ds-toast', (e) => e.classList.contains('ds-toast--warning'))) && (await p.textContent('#toastHost .ds-toast__action')) === 'Create Dark →', await toastText(p));
    await p.click('#toastHost .ds-toast__action');
    await p.waitForTimeout(40);
    check('B.153 [Create Dark →] → 도구 › Dark mode 화면(만들지 않음)', (await visible(p, '#toolDark')) && (await sent(p, 'GENERATE_DARK_MODE')).length === 0);
    // 빈 파일 결과(만듦 22) · 다시 센 뒤 최신 줄
    await p.click('#btnToolBack');
    await p.click('[data-tool="palette"]');
    await p.waitForTimeout(60);
    const pvE = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
    await recv(p, { type: 'CREATE_RESULT', created: 66, updated: 0, summary: '', preview: true, reqId: pvE.reqId, tokenStates: {}, paletteSem: { made: 22, changed: 0, kept: [], darkMode: false } });
    await p.waitForTimeout(20);
    await p.click('#btnPaletteMake');
    const mkE = (await sent(p, 'CREATE_TOKENS')).at(-1);
    await recv(p, { type: 'CREATE_RESULT', created: 66, updated: 0, changedCount: 0, summary: '', roles: 0, reqId: mkE.reqId, paletteSem: { made: 22, changed: 0, kept: [], darkMode: false } });
    await p.waitForTimeout(40);
    check('B.153 ④ 빈 파일 — success "Palette created · 66 new · 0 updated · 22 Semantic" · [Create Dark →]', (await toastText(p)) === 'Palette created · 66 new · 0 updated · 22 Semantic' && (await p.$eval('#toastHost .ds-toast', (e) => e.classList.contains('ds-toast--success'))) && (await p.textContent('#toastHost .ds-toast__action')) === 'Create Dark →', await toastText(p));
    const pvU = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
    await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 66, summary: '', preview: true, reqId: pvU.reqId, tokenStates: {}, paletteSem: { made: 0, changed: 0, same: 22, kept: [], darkMode: false } });
    await p.waitForTimeout(20);
    check('B.153 ④ 만든 뒤 다시 셈 — 버튼은 다루는 전체 "+ 22 Semantic"(바뀔 것이 없어도) · 둘째 줄 없음', pvU.reqId !== pvE.reqId && (await semUi()).btn === 'Create 66 variables + 22 Semantic' && (await semUi()).note === '', JSON.stringify(await semUi()));
    // PS-D9 — 입력을 바꾸면 팔레트 끝난 Toast를 닫음(실기 4번: 체크 아래 둘째 줄을 가림)
    const tBefore = !!(await p.$('#toastHost .ds-toast'));
    await p.click('#incNeutral');
    await p.waitForTimeout(40);
    const tAfter = !!(await p.$('#toastHost .ds-toast'));
    await p.click('#incNeutral');
    await p.waitForTimeout(450);
    const pvT = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
    await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 66, summary: '', preview: true, reqId: pvT.reqId, tokenStates: {}, paletteSem: { made: 0, changed: 0, same: 22, kept: [], darkMode: false } });
    await p.waitForTimeout(20);
    check('B.153 PS-D9 팔레트 입력을 바꾸면 끝난 Toast 닫힘', tBefore && !tAfter, `${tBefore} → ${tAfter}`);
    // ② 무료 — 체크 끔 · 잠금 · 다시 셈(역할 없음) · 눌러도 그대로
    await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
    await p.waitForTimeout(450);
    const pvF = (await sent(p, 'CREATE_TOKENS')).at(-1);
    await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 66, summary: '', preview: true, reqId: pvF.reqId, tokenStates: {} });
    await p.waitForTimeout(20);
    await p.click('#palSem', { force: true }); // aria-disabled — Playwright는 눌리지 않는 것으로 봄
    await p.waitForTimeout(20);
    const fu = await semUi();
    check('B.153 ② 무료 — 체크 끔 · aria-disabled · 🔒 · 눌러도 그대로 · 다시 셈에 역할 없음 · 버튼 Create 66 variables', pvF.reqId !== pvU.reqId && !pvF.paletteSemantics && !fu.on && fu.dis === 'true' && !fu.lock && fu.note === '' && fu.btn === 'Create 66 variables' && (await p.getAttribute('#palSemLock', 'title')) === 'Pro feature', JSON.stringify(fu));
    await p.click('#btnPaletteMake');
    const mkF = (await sent(p, 'CREATE_TOKENS')).at(-1);
    await recv(p, { type: 'CREATE_RESULT', created: 0, updated: 66, changedCount: 0, summary: '', roles: 0, reqId: mkF.reqId });
    await p.waitForTimeout(40);
    check('B.153 ② 무료 만들기 — paletteSemantics 없음 · Toast "Palette updated · 0 Global variables changed" · 링크 없음', !mkF.paletteSemantics && (await toastText(p)) === 'Palette updated · 0 Global variables changed' && !(await p.$('#toastHost .ds-toast__action')), await toastText(p));
    await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
    await p.waitForTimeout(30);
    check('B.153 Pro로 돌아옴 — 체크 다시 켬', (await semUi()).on && (await semUi()).dis === null);
    const badSem = await nestedCards(p);
    check('B.153 카드 안 카드 0 — 체크 줄', badSem.length === 0, badSem.join(' · '));
  }
  await p.close();
}
{
  // B.158 — 창을 연 뒤 다크 화면에 처음 들어옴: 링크는 응답 뒤에 보이므로 받은 뒤 포커스를 첫 링크로(OC-D1 · AD-D6 · 첫 읽기 실패는 [Try again]). 사용자가 옮겼으면 두지 않는다.
  const firstEntry = async (reply) => {
    const p = await open(560, 'select');
    await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
    await recv(p, PREREQ);
    await p.click('#tabbtn-tools');
    await p.waitForTimeout(20);
    await p.click('#toolList [data-tool="dark"]');
    await p.waitForTimeout(30);
    const before = await p.evaluate(() => document.activeElement?.id);
    const rd = (await sent(p, 'READ_DARK_LIST')).at(-1);
    return { p, before, send: async (moveFirst) => { if (moveFirst) await p.focus('#btnToolBack'); await recv(p, reply(rd.reqId)); await p.waitForTimeout(30); return p.evaluate(() => document.activeElement?.id); } };
  };
  let e = await firstEntry((reqId) => ({ type: 'DARK_LIST', reqId, hasSemantic: false, hasDarkMode: false, old: false, rows: [] }));
  const f1 = await e.send(false);
  check('B.158 첫 진입 — 응답 전 포커스 [Create Dark] → 받은 뒤 [Brand palette →](OC-D1)', e.before === 'btnGenDark' && f1 === 'darkPrereqGotoPalette', `${e.before} → ${f1}`);
  await e.p.close();
  e = await firstEntry((reqId) => ({ type: 'DARK_LIST', reqId, hasSemantic: false, hasDarkMode: false, old: false, rows: [], adoptSemantic: true }));
  const f2 = await e.send(false);
  check('B.158 첫 진입 — 물어볼 Semantic이면 받은 뒤 [Variables →](AD-D6)', f2 === 'darkPrereqGotoAdopt', f2);
  await e.p.close();
  e = await firstEntry((reqId) => ({ type: 'ERROR', op: 'READ_DARK_LIST', message: 'boom', reqId }));
  const f3 = await e.send(false);
  check('B.158 첫 진입 — 첫 읽기 실패면 받은 뒤 [Try again]', f3 === 'btnDarkRetry', f3);
  await e.p.close();
  e = await firstEntry((reqId) => ({ type: 'DARK_LIST', reqId, hasSemantic: false, hasDarkMode: false, old: false, rows: [] }));
  const f4 = await e.send(true);
  check('B.158 첫 진입 — 응답 전에 사용자가 포커스를 옮겼으면 그대로(←)', f4 === 'btnToolBack', f4);
  await e.p.close();
  e = await firstEntry((reqId) => ({ type: 'DARK_LIST', reqId, hasSemantic: true, hasDarkMode: false, old: false, rows: [] }));
  const f5 = await e.send(false);
  check('B.158 첫 진입 — 전제 띠가 없으면 [Create Dark] 그대로', f5 === 'btnGenDark', f5);
  await e.p.close();
}
{
  // S-6c1 도구 탭 다크 모드 화면(ia-v4 §4.11a S-6c1 ①③-a · T-D19 비교 목록) — DARK_LIST · 전제 띠 · 알림 띠 · 실행 · ← / Esc
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(20);
  check('S-6c1 도구 목록 — 임시 알림(.tools-temp) 없음 · 머리 숨김', (await p.$('#toolList .tools-temp')) === null && (await p.$eval('#toolHead', (e) => e.hidden)));
  const opsBefore = await p.evaluate(() => document.querySelectorAll('#toastHost .ds-toast').length);
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(30);
  const rd = await sent(p, 'READ_DARK_LIST');
  check('S-6c1 다크 줄(유료) → #toolDark · 머리 "← 다크 모드" · READ_DARK_LIST{reqId} 1번 · 조용히(Toast · 진행 없음)', (await visible(p, '#toolDark')) && (await visible(p, '#toolHead')) && (await p.textContent('#toolTitle')) === 'Dark mode' && rd.length === 1 && typeof rd[0].reqId === 'number' && (await p.evaluate(() => document.querySelectorAll('#toastHost .ds-toast').length)) === opsBefore && !(await p.$eval('#btnExpand', (e) => e.classList.contains('busy'))));
  check('S-6c1 응답 전 — 전제 띠 "변수 목록을 불러오는 중…" · [다크 만들기] 잠금 · 링크 · 목록 숨김', (await visible(p, '#darkPrereq')) && (await p.textContent('#darkPrereq .prereq-text')) === 'Loading variables…' && (await locked(p, '#btnGenDark')) && !(await visible(p, '#darkPrereqGotoCreate')) && !(await visible(p, '#darkPrereqGotoPalette')) && !(await visible(p, '#darkList')));
  // 첫 읽기 실패 → 빨강 띠 + [다시 시도]
  await recv(p, { type: 'ERROR', op: 'READ_DARK_LIST', message: 'boom', reqId: rd[0].reqId });
  await p.waitForTimeout(30);
  const fail = await p.evaluate(() => { const e = document.getElementById('darkPrereq'); const tok = (v) => { const d = document.createElement('div'); d.style.color = `var(${v})`; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; }; return { t: e.querySelector('.prereq-text').textContent, cls: e.classList.contains('dk-fail'), red: getComputedStyle(e).color === tok('--color-state-error'), c: getComputedStyle(e).color }; });
  check('S-6c1 첫 읽기 ERROR → 띠 "Dark 연결 목록을 읽지 못했어요" · [다시 시도] · 잠금', fail.t === 'Couldn\'t read Dark connections' && fail.cls && (await visible(p, '#btnDarkRetry')) && (await locked(p, '#btnGenDark')), JSON.stringify(fail));
  check('S-6c1 첫 읽기 실패 띠는 빨강(--color-state-error — ia-v4 §4.11a ③-a)', fail.red, JSON.stringify(fail));
  await p.click('#btnDarkRetry');
  await p.waitForTimeout(20);
  const rd2 = (await sent(p, 'READ_DARK_LIST')).at(-1);
  check('S-6c1 [다시 시도] → READ_DARK_LIST 새 reqId · 띠 "불러오는 중…"', rd2.reqId !== rd[0].reqId && (await p.textContent('#darkPrereq .prereq-text')) === 'Loading variables…' && !(await visible(p, '#btnDarkRetry')));
  // 플러그인 Semantic 없음 → 전제 글 + 링크(글 아래 줄)
  await recv(p, { type: 'DARK_LIST', reqId: rd2.reqId, hasSemantic: false, hasDarkMode: false, old: false, rows: [] });
  await p.waitForTimeout(30);
  const pos = await p.evaluate(() => ({ t: document.querySelector('#darkPrereq .prereq-text').getBoundingClientRect().bottom, l: document.getElementById('darkPrereqGotoCreate').getBoundingClientRect().top }));
  check('S-6c1 DARK_LIST{hasSemantic: false} → dark.prereqNoVars · [Import JSON →] 글 아래 줄(B.146 NS-D6) · 목록 숨김 · 잠금', (await p.textContent('#darkPrereq .prereq-text')) === 'No plugin Semantic — use Brand palette, JSON, or layers' && (await visible(p, '#darkPrereqGotoCreate')) && (await p.textContent('#darkPrereqGotoCreate')) === 'Import JSON →' && pos.l >= pos.t && !(await visible(p, '#darkList')) && !(await visible(p, '#darkCols')) && (await locked(p, '#btnGenDark')), JSON.stringify(pos));
  // B.157 OC-D1 — 링크 둘 [Brand palette →] [Import JSON →] 한 줄 · 순서 · 글 아래 · 들어올 때 포커스 첫 링크
  const lk = await p.evaluate(() => { const a = document.getElementById('darkPrereqGotoPalette').getBoundingClientRect(); const b = document.getElementById('darkPrereqGotoCreate').getBoundingClientRect(); return { pal: document.getElementById('darkPrereqGotoPalette').textContent, sameRow: Math.abs(a.top - b.top) < 1, order: a.left < b.left, gap: Math.round(b.left - a.right), below: a.top >= document.querySelector('#darkPrereq .prereq-text').getBoundingClientRect().bottom }; });
  check('B.157 OC-D1 링크 둘 — [Brand palette →] 먼저 · 같은 줄 · 사이 12 · 글 아래', (await visible(p, '#darkPrereqGotoPalette')) && lk.pal === 'Brand palette →' && lk.sameRow && lk.order && lk.gap === 12 && lk.below, JSON.stringify(lk));
  // 다시 들어오면(목록은 이미 받음 — 링크 보임) 포커스는 첫 링크 [Brand palette →]
  await p.click('#btnToolBack');
  await p.waitForTimeout(20);
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(30);
  const focusIn = await p.evaluate(() => document.activeElement?.id);
  const rdF = (await sent(p, 'READ_DARK_LIST')).at(-1);
  await recv(p, { type: 'DARK_LIST', reqId: rdF.reqId, hasSemantic: false, hasDarkMode: false, old: false, rows: [] });
  await p.waitForTimeout(30);
  check('B.157 OC-D1 다크 화면에 들어올 때 링크가 보이면 포커스 = [Brand palette →]', focusIn === 'darkPrereqGotoPalette', String(focusIn));
  await p.keyboard.press('Tab');
  check('B.157 OC-D1 Tab → [Import JSON →]', (await p.evaluate(() => document.activeElement?.id)) === 'darkPrereqGotoCreate', await p.evaluate(() => document.activeElement?.id));
  const mkBefore = (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).length;
  await p.click('#darkPrereqGotoPalette');
  await p.waitForTimeout(40);
  check('B.157 OC-D1 [Brand palette →] → 도구 › 팔레트 화면 · 기준 색 칸 포커스 · 팔레트 실행 안 보냄', (await visible(p, '#toolPalette')) && (await p.evaluate(() => document.activeElement?.id)) === 'brand' && (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).length === mkBefore, await p.evaluate(() => document.activeElement?.id));
  await p.click('#btnToolBack');
  await p.waitForTimeout(20);
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(30);
  const rdH = (await sent(p, 'READ_DARK_LIST')).at(-1);
  await recv(p, { type: 'DARK_LIST', reqId: rdH.reqId, hasSemantic: false, hasDarkMode: false, old: false, rows: [] });
  await p.waitForTimeout(30);
  await p.click('#darkPrereqGotoCreate');
  await p.waitForTimeout(30);
  check('B.146 NS-D6 [Import JSON →] → 변수 탭(목록을 받으면 가져오기 팝업)', (await p.getAttribute('#tabbtn-variables', 'aria-selected')) === 'true' && (await visible(p, '#tab-variables')));
  // 도구 탭으로 돌아옴 — 다크 화면 그대로 · 다시 읽기
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(30);
  const rd3 = (await sent(p, 'READ_DARK_LIST')).at(-1);
  check('S-6c1 도구 탭으로 돌아옴 — 다크 화면 그대로 · 다시 읽기', (await visible(p, '#toolDark')) && rd3.reqId !== rd2.reqId);
  const L = (name, hex) => ({ name, hex });
  const DROWS = [
    { name: 'color/bg/default', light: L('color/gray/0', '#FFFFFF'), dark: L('color/gray/950', '#0A0A0A'), state: 'calc' },
    { name: 'color/text/default', light: L('color/gray/900', '#111111'), dark: L('color/gray/100', '#F5F5F5'), state: 'user' },
    { name: 'color/border/default', light: L('color/gray/200', '#E5E5E5'), dark: null, state: 'none' },
    { name: 'color/text/muted', light: L('color/gray/500', '#737373'), dark: L('color/gray/400', '#A3A3A3'), state: 'none', stale: true },
  ];
  await recv(p, { type: 'DARK_LIST', reqId: rd3.reqId, hasSemantic: true, hasDarkMode: true, old: false, rows: DROWS });
  await p.waitForTimeout(30);
  const dk = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#darkList .dk-row')];
    const l = rows[0].querySelector('.dk-l');
    const d = rows[0].querySelector('.dk-d');
    return { n: rows.length, head: document.getElementById('darkListHead').textContent, lbg: getComputedStyle(l).backgroundColor, dbg: getComputedStyle(d).backgroundColor, tags: rows.map((r) => r.querySelector('.dk-tag')?.textContent ?? ''), stale: rows[3].querySelector('.tr-tag')?.title ?? '', none: rows[2].querySelector('.dk-d')?.textContent ?? '', aria: rows[1].getAttribute('aria-label') };
  });
  check('S-6c1 DARK_LIST{rows} → 열 머리 · 줄 4 · 머리 "Semantic 4개" · 전제 띠 숨김 · 잠금 없음', (await visible(p, '#darkCols')) && dk.n === 4 && dk.head === '4 Semantic' && !(await visible(p, '#darkPrereq')) && !(await locked(p, '#btnGenDark')), JSON.stringify(dk));
  check('S-6c1 Dark 열 칸은 짙은 띠(.dk-d 배경 ≠ .dk-l 배경)', dk.dbg !== dk.lbg && dk.dbg !== 'rgba(0, 0, 0, 0)', JSON.stringify({ l: dk.lbg, d: dk.dbg }));
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, 'dk-dark-compare.png') }); // DK-UI DK-D10
  check('S-6c1 상태 꼬리 — 연결됨은 꼬리 없음 · "직접" · "없음" · 바뀐 Light는 툴팁 "다시 연결" · 연결 없는 칸 "없음"', JSON.stringify(dk.tags) === JSON.stringify(['', 'Custom', 'None', 'None']) && dk.stale === 'Light changed, so it connects again' && dk.none === 'None' && dk.aria === 'color/text/default · Light color/gray/900 · Dark color/gray/100 · Custom', JSON.stringify(dk));
  check('S-6c1 알림 띠 "Dark 연결이 없는 Semantic 2개 — [다크 만들기]로 연결해요"', (await visible(p, '#darkNotice')) && (await p.textContent('#darkNotice')) === '2 Semantic without Dark — press “Create Dark”', await p.textContent('#darkNotice'));
  await p.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/s6c1-dark.png` : '/dev/null', fullPage: true }).catch(() => {});
  const reread = async () => { await p.evaluate(() => { document.getElementById('tabbtn-select').click(); document.getElementById('tabbtn-tools').click(); }); await p.waitForTimeout(30); return (await sent(p, 'READ_DARK_LIST')).at(-1); };
  let rq = await reread();
  await recv(p, { type: 'DARK_LIST', reqId: rq.reqId, hasSemantic: true, hasDarkMode: false, old: false, rows: DROWS.map((r) => ({ ...r, state: 'none', dark: null })) });
  await p.waitForTimeout(30);
  check('S-6c1 hasDarkMode: false → 없음 줄이 있어도 알림 띠 숨김 · 목록은 보임', (await p.$eval('#darkNotice', (e) => e.hidden)) && (await visible(p, '#darkList')));
  rq = await reread();
  await recv(p, { type: 'DARK_LIST', reqId: rq.reqId, hasSemantic: true, hasDarkMode: true, old: true, rows: DROWS });
  await p.waitForTimeout(30);
  check('S-6c1 old: true → 비교 목록 숨김 · 알림 띠 dark.needMigrate', !(await visible(p, '#darkList')) && !(await visible(p, '#darkCols')) && (await p.textContent('#darkNotice')) === 'Dark is in Global — “Create Dark” moves it to Semantic');
  // 앞 번호의 늦은 DARK_LIST — 삼킴
  const rqOld = await reread();
  rq = await reread();
  await recv(p, { type: 'DARK_LIST', reqId: rqOld.reqId, hasSemantic: false, hasDarkMode: false, old: false, rows: [] });
  await p.waitForTimeout(30);
  check('S-6c1 앞 번호의 늦은 DARK_LIST — 삼킴(화면 그대로)', !(await visible(p, '#darkPrereq')) && (await p.textContent('#darkNotice')) === 'Dark is in Global — “Create Dark” moves it to Semantic');
  await recv(p, { type: 'DARK_LIST', reqId: rq.reqId, hasSemantic: true, hasDarkMode: true, old: false, rows: DROWS });
  await p.waitForTimeout(30);
  // [다크 만들기] → GENERATE_DARK_MODE{reqId} → 그 번호의 결과 → 성공 Toast
  await p.click('#btnGenDark');
  const g = (await sent(p, 'GENERATE_DARK_MODE')).at(-1);
  check('S-6c1 [다크 만들기] → GENERATE_DARK_MODE{reqId}', !!g && typeof g.reqId === 'number' && !('migrate' in g), JSON.stringify(g));
  const errs0 = pageErrors.length;
  await recv(p, { type: 'VARIABLES', reqId: g.reqId, vars: [] });
  await recv(p, { type: 'DARK_MODE_RESULT', reqId: g.reqId, filled: 2, kept: 1, targets: 4 });
  await p.waitForTimeout(40);
  check('S-6c1 그 번호의 DARK_MODE_RESULT → 성공 Toast(darkResultText) · VARIABLES{reqId} 오류 없음', (await toastText(p)) === 'Dark connected for 2 Semantic · 1 edited Semantic kept' && (await toastTone(p)) === 'success' && pageErrors.length === errs0, `${await toastText(p)} / ${await toastTone(p)}`);
  // Esc · ← → 도구 목록 · 다크 줄 포커스
  await p.focus('#btnGenDark');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(20);
  check('S-6c1 Esc → 도구 목록 · 포커스 다크 줄 · 머리 숨김', (await visible(p, '#toolList')) && !(await visible(p, '#toolDark')) && (await p.evaluate(() => document.activeElement?.dataset?.tool)) === 'dark' && (await p.$eval('#toolHead', (e) => e.hidden)));
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(20);
  await p.click('#btnToolBack');
  await p.waitForTimeout(20);
  check('S-6c1 ← → 도구 목록 · 포커스 다크 줄', (await visible(p, '#toolList')) && (await p.evaluate(() => document.activeElement?.dataset?.tool)) === 'dark');
  const badT = await nestedCards(p);
  check('S-6c1 카드 안 카드 0 — 도구 탭', badT.length === 0, badT.join(' · '));

  // 텍스트 스타일 화면(③-b)
  const nTs0 = (await sent(p, 'READ_TEXT_STYLES')).length;
  await p.click('#toolList [data-tool="ts"]');
  await p.waitForTimeout(30);
  const rt = (await sent(p, 'READ_TEXT_STYLES')).at(-1);
  check('S-6c1 텍스트 스타일 줄 → #toolTs · 머리 "텍스트 스타일" · READ_TEXT_STYLES{reqId} · 글자 변수 체크 기본 끔', (await visible(p, '#toolTs')) && (await p.textContent('#toolTitle')) === 'Text styles' && (await sent(p, 'READ_TEXT_STYLES')).length === nTs0 + 1 && typeof rt.reqId === 'number' && !(await p.$eval('#tsMakeVars', (e) => e.checked)));
  check('S-6c1 체크 글 "글자 변수도 만들어 연결하기"', (await p.$eval('#tsMakeVars', (e) => e.parentElement.textContent.trim())) === 'Also create and connect text variables', await p.$eval('#tsMakeVars', (e) => e.parentElement.textContent.trim()));
  check('S-6c1 응답 전 — "스타일을 읽는 중…" · 트리 숨김 · 버튼 잠금', (await visible(p, '#tsReading')) && (await p.textContent('#tsReading')) === 'Reading styles…' && !(await visible(p, '#tsTree')) && (await locked(p, '#btnTsMake')));
  await recv(p, { type: 'TEXT_STYLES_EXISTING', reqId: rt.reqId, existing: [{ name: 'heading/large', sig: '32|48|0|Inter|Bold', lineHeightPercent: 150 }] });
  await p.waitForTimeout(40);
  const tsRows = () => p.$$eval('#tsTree .tr-row', (e) => e.map((r) => ({ k: r.dataset.tkey, name: r.querySelector('.vchip .al')?.textContent.replace(/^→ /, '') ?? '', has: r.querySelector('.tr-tag')?.textContent ?? '', on: r.querySelector('.bv-switch')?.getAttribute('aria-checked') === 'true', off: r.classList.contains('off') })));
  let tr = await tsRows();
  check('S-6c1 TEXT_STYLES_EXISTING → 줄 6 · 읽는 중 숨김', tr.length === 6 && !(await visible(p, '#tsReading')) && (await visible(p, '#tsTree')), JSON.stringify(tr));
  check('S-6c1 같은 이름 · 값 · 단위(%) → 줄 2 "있음" · 꺼짐 · [텍스트 스타일 5개 만들기]', tr[1]?.name === 'heading/large' && tr[1].has === 'Exists' && !tr[1].on && tr[1].off && tr.filter((r) => r.on).length === 5 && (await p.textContent('#btnTsMake')) === 'Create 5 text styles' && !(await locked(p, '#btnTsMake')), JSON.stringify(tr[1]));
  // 체크 끔(기본) → noVars: true
  await p.click('#btnTsMake');
  const cm = (await sent(p, 'CREATE_TEXT_STYLES')).at(-1);
  check('S-6c1 [만들기](글자 변수 끔) → CREATE_TEXT_STYLES{styles 5 · reqId · noVars: true}', cm?.noVars === true && cm.styles.length === 5 && typeof cm.reqId === 'number' && !cm.styles.some((s) => s.name === 'heading/large'), JSON.stringify({ noVars: cm?.noVars, n: cm?.styles?.length }));
  await recv(p, { type: 'TEXT_STYLES_RESULT', reqId: cm.reqId, created: 5, updated: 0, bound: 0, missing: [], notes: [] });
  await p.waitForTimeout(40);
  check('S-6c1 TEXT_STYLES_RESULT → Toast "텍스트 스타일을 만들었어요 · 새로 5개 · 갱신 0개"', (await toastText(p)) === 'Text styles created · 5 new · 0 updated' && (await toastTone(p)) === 'success', await toastText(p));
  // 체크 켬 → noVars 없음
  await p.check('#tsMakeVars');
  await p.click('#btnTsMake');
  const cm2 = (await sent(p, 'CREATE_TEXT_STYLES')).at(-1);
  check('S-6c1 [만들기](글자 변수 켬) → noVars 없음 · 새 reqId', cm2.reqId !== cm.reqId && !('noVars' in cm2), JSON.stringify({ noVars: cm2?.noVars }));
  await recv(p, { type: 'TEXT_STYLES_RESULT', reqId: cm2.reqId, created: 0, updated: 5, bound: 5, missing: [], notes: [] });
  await p.waitForTimeout(40);
  // 모두 끔 → 잠금 · 사유
  for (let i = 0; i < 6; i++) {
    const on = await p.$eval(`#tsTree .tr-row[data-tkey="ts:${i}"] .bv-switch`, (e) => e.getAttribute('aria-checked') === 'true');
    if (on) await p.click(`#tsTree .tr-row[data-tkey="ts:${i}"] .bv-switch`);
  }
  await p.waitForTimeout(20);
  check('S-6c1 모든 줄 끔 → [텍스트 스타일 0개 만들기] 잠금(aria-disabled) · 사유 "만들 스타일을 켜 주세요"', (await p.getAttribute('#btnTsMake', 'aria-disabled')) === 'true' && (await p.textContent('#btnTsMake')) === 'Create 0 text styles' && (await lockMsg(p, '#btnTsMake')) === 'Turn on styles to create');
  // 다시 들어옴 — 같은 이름 · 같은 값인데 단위가 px(lineHeightPercent 없음) → 꼬리 이름 · 켜짐
  await p.click('#btnToolBack');
  await p.click('#toolList [data-tool="ts"]');
  await p.waitForTimeout(30);
  const rt2 = (await sent(p, 'READ_TEXT_STYLES')).at(-1);
  await recv(p, { type: 'TEXT_STYLES_EXISTING', reqId: rt2.reqId, existing: [{ name: 'heading/large', sig: '32|48|0|Inter|Bold' }] });
  await p.waitForTimeout(40);
  tr = await tsRows();
  check('S-6c1 같은 값 · 단위 px → "있음" 아님 · 꼬리 이름(heading/large 아님) · 켜짐 · 6개', tr.length === 6 && tr[1].name !== 'heading/large' && tr[1].name.startsWith('heading/large') && tr[1].has === '' && tr[1].on && (await p.textContent('#btnTsMake')) === 'Create 6 text styles', JSON.stringify(tr[1]));
  await p.close();
}
{
  // S-6c1 무료 잠금 안내(②) · 유료 ↔ 무료 · ⚙ #grid 없음 · 값을 직접 고르기 단계 줄 · 토큰 · 다크 카드 없음
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(30);
  check('S-6c1 무료 다크 → #toolLock(설명 tools.darkSub · 🔒 글 · [라이선스 →]) · #toolDark 숨김 · READ_DARK_LIST 0 · 포커스 [라이선스 →]', (await visible(p, '#toolLock')) && !(await visible(p, '#toolDark')) && (await p.textContent('#toolLockDesc')) === 'Fills Dark values by flipping Light colors' && (await p.textContent('#btnToolLicense')) === 'License →' && (await sent(p, 'READ_DARK_LIST')).length === 0 && (await p.evaluate(() => document.activeElement?.id)) === 'btnToolLicense');
  await p.click('#btnToolBack');
  await p.click('#toolList [data-tool="ts"]');
  await p.waitForTimeout(30);
  check('S-6c1 무료 텍스트 스타일 → #toolLock(설명 tools.textStylesSub) · #toolTs 숨김 · READ_TEXT_STYLES 0', (await visible(p, '#toolLock')) && !(await visible(p, '#toolTs')) && (await p.textContent('#toolLockDesc')) === 'Default steps or selected text as text styles' && (await sent(p, 'READ_TEXT_STYLES')).length === 0);
  await p.click('#btnToolLicense');
  await p.waitForTimeout(20);
  check('S-6c1 [라이선스 →] → ⚙ 설정 · #licenseKey 포커스', (await visible(p, '#tab-settings')) && (await p.evaluate(() => document.activeElement?.id)) === 'licenseKey');
  check('S-6c1 ⚙ 설정에 격자 입력(#grid) 없음', (await p.$('#grid')) === null);
  await p.click('#btnSettings'); // DK-D13
  await p.waitForTimeout(20);
  check('S-6c1 ⚙ ← → 도구 탭 텍스트 스타일 잠금 안내', (await visible(p, '#toolLock')) && (await p.textContent('#toolTitle')) === 'Text styles');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await p.waitForTimeout(30);
  check('S-6c1 화면에 있는 채 유료가 됨 → 잠금 안내 숨김 · #toolTs 보임 · READ_TEXT_STYLES 1번', !(await visible(p, '#toolLock')) && (await visible(p, '#toolTs')) && (await sent(p, 'READ_TEXT_STYLES')).length === 1);
  await p.click('#btnToolBack');
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(30);
  const nD = (await sent(p, 'READ_DARK_LIST')).length;
  check('S-6c1 유료 다크 → 몸통 보임 · READ_DARK_LIST 보냄', (await visible(p, '#toolDark')) && !(await visible(p, '#toolLock')) && nD === 1);
  await p.focus('#btnGenDark');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await p.waitForTimeout(30);
  check('S-6c1 화면에 있는 채 무료가 됨 → 잠금 안내 · 몸통 숨김 · 포커스 [라이선스 →]', (await visible(p, '#toolLock')) && !(await visible(p, '#toolDark')) && (await p.evaluate(() => document.activeElement?.id)) === 'btnToolLicense');
  await p.focus('#btnToolLicense');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await p.waitForTimeout(30);
  check('S-6c1 다시 유료 → 잠금 안내 숨김 · READ_DARK_LIST 다시 보냄', !(await visible(p, '#toolLock')) && (await visible(p, '#toolDark')) && (await sent(p, 'READ_DARK_LIST')).length === nD + 1);
  // 값을 직접 고르기 — S-6c2(ia-v4 §4.11a · B.62)에서 통째로 없앰
  await p.click('#tabbtn-select');
  await goSub(p, 'pick');
  await p.waitForTimeout(30);
  check('S-6c2 값을 직접 고르기 없음 — 단계 줄 · 토큰 · 다크 · 타이포 · 색 카드 모두 없음 · 옛 pick 이동은 무시', (await p.$('#makeRail')) === null && (await p.$('#createCard')) === null && (await p.$('#darkCard')) === null && (await p.$('#tsList')) === null && (await p.$('.step-chip')) === null && (await p.$('#colorCard')) === null && (await p.$('#varMake')) === null && (await visible(p, '#selHome')));
  await p.close();
}
{
  // TS-S(ia-v4 §4.11a "TS-S" · B.72) — 도구 › 텍스트 스타일 [읽기]로 선택 글자 후보 · 만들고 바로 연결
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, sel(0, 0));
  await p.click('#tabbtn-tools');
  await p.click('#toolList [data-tool="ts"]');
  await p.waitForTimeout(30);
  const r0 = (await sent(p, 'READ_TEXT_STYLES')).at(-1);
  await recv(p, { type: 'TEXT_STYLES_EXISTING', reqId: r0.reqId, existing: [] });
  await p.waitForTimeout(40);
  const rowsN = () => p.$$eval('#tsTree .tr-row', (e) => e.length);
  check('TS-S 선택 없음 — 6줄 · 읽기 줄 "선택한 글자로 만들려면" + [읽기] 잠금(사유 status.noSelection) · 다른 버튼 없음', (await rowsN()) === 6 && (await p.textContent('#tsReadNote')) === 'To create from selected text' && (await p.textContent('#btnTsRead')) === 'Scan' && (await locked(p, '#btnTsRead')) && (await p.$$eval('#tsReadRow button', (e) => e.length)) === 1);
  check('TS-S 선택 없음 [읽기] → 사유 Toast "선택이 없어요…" · SCAN 0', (await lockMsg(p, '#btnTsRead')) === 'Nothing selected — select layers on the canvas' && (await sent(p, 'SCAN_TEXT_STYLES')).length === 0);
  // 선택이 생김 — [읽기] 잠금만 풀림 · 6줄 그대로 · SCAN 0(자동 읽기 없음 — T-D25)
  await recv(p, sel(2, 0));
  await p.waitForTimeout(400);
  check('TS-S 선택이 생김 → [읽기] 풀림 · 6줄 그대로 · SCAN_TEXT_STYLES 0 · READ_TEXT_STYLES 그대로', !(await locked(p, '#btnTsRead')) && (await rowsN()) === 6 && (await sent(p, 'SCAN_TEXT_STYLES')).length === 0 && (await sent(p, 'READ_TEXT_STYLES')).length === 1);
  check('TS-S [읽기] 전 — 글꼴 줄 · 체크 줄 보임 · 버튼 "텍스트 스타일 6개 만들기"', (await visible(p, '#tsFamilyRow')) && (await visible(p, '#tsVarsRow')) && (await p.textContent('#btnTsMake')) === 'Create 6 text styles');
  // [읽기] → SCAN_TEXT_STYLES{nodeIds, reqId, make: true} · 읽는 중 모습
  await p.click('#btnTsRead');
  await p.waitForTimeout(30);
  const sc = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
  check('TS-S [읽기] → SCAN_TEXT_STYLES{nodeIds: 기준, reqId, make: true} · 진행 테두리 없음', JSON.stringify(sc?.nodeIds) === '["s0","s1"]' && typeof sc.reqId === 'number' && sc.make === true, JSON.stringify(sc));
  check('TS-S 읽는 중 — "선택을 읽는 중…"만 · 글꼴 줄 · 체크 줄 · 트리 숨김 · 실행 · [읽기] 잠금(v4.reading)', (await visible(p, '#tsReading')) && (await p.textContent('#tsReading')) === 'Reading selection…' && !(await visible(p, '#tsFamilyRow')) && !(await visible(p, '#tsVarsRow')) && !(await visible(p, '#tsTree')) && (await locked(p, '#btnTsMake')) && (await locked(p, '#btnTsRead')) && (await p.textContent('#tsReadNote')) === 'To create from selected text');
  check('TS-S 읽는 중 [읽기] 포커스 유지', (await p.evaluate(() => document.activeElement?.id)) === 'btnTsRead');
  // 응답 전 선택이 바뀜 → 보낸 기준의 결과로 그린다
  await recv(p, sel(3, 0));
  await p.waitForTimeout(30);
  const ST = (name, fs, count, extra = {}) => ({ name, family: 'Pretendard', style: 'Bold', fontSize: fs, lineHeight: fs + 12, letterSpacing: 0, count, ...extra });
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc.reqId, styles: [ST('heading/large', 32, 4), ST('heading/small', 24, 6, { boundStyleId: 'S:1' }), ST('body/medium', 16, 18)], decimalRows: [{ family: 'Pretendard', style: 'Regular', fontSize: 13.5, lineHeight: 20, letterSpacing: 0, count: 2 }], warnings: [], existing: [] });
  await p.waitForTimeout(40);
  const selRows = () => p.$$eval('#tsTree .tr-row', (e) => e.map((r) => ({ k: r.dataset.tkey, name: r.querySelector('.vchip .al')?.textContent.replace(/^→ /, '') ?? '', places: r.querySelector('.tr-lt')?.textContent ?? '', has: r.querySelector('.tr-tag')?.textContent ?? '', on: r.querySelector('.bv-switch')?.getAttribute('aria-checked') === 'true', dec: r.classList.contains('ts-decimal') })));
  let sr = await selRows();
  check('TS-S 후보 → 줄 4(흐린 줄 1 포함) · "{n}곳" · "있음"(boundStyleId) · 모두 켬 · 흐린 줄 스위치 없음', sr.length === 4 && sr[0].places === '4 spots' && sr[1].has === 'Exists' && sr.filter((r) => !r.dec).every((r) => r.on) && sr[3].dec && !(await p.$('#tsTree .ts-decimal .bv-switch')), JSON.stringify(sr));
  check('TS-S 읽은 뒤 — 안내 tsHintSel · "Card 외 1개에서 읽은 글자" · [읽기] 그대로 · 글꼴 줄 숨김 · 체크 줄 보임 · [텍스트 스타일 3개 만들고 연결하기]', (await p.textContent('#tsHint')) === 'Styles from read text, connected · double-click to rename' && (await p.textContent('#tsReadFrom')) === 'Card + 1 more · text source' && (await p.textContent('#btnTsRead')) === 'Scan' && !(await visible(p, '#tsFamilyRow')) && (await visible(p, '#tsVarsRow')) && (await p.textContent('#btnTsMake')) === 'Create & connect 3' && !(await locked(p, '#btnTsMake')), await p.textContent('#tsReadFrom'));
  check('TS-S 응답 → 포커스 트리 첫 줄', (await p.evaluate(() => document.activeElement?.dataset?.tkey ?? '')).startsWith('t'));
  // 선택 변경 · 풀림 → 줄 그대로 · SCAN 그대로 · [읽기] 잠금만
  const nScan = (await sent(p, 'SCAN_TEXT_STYLES')).length;
  await recv(p, sel(0, 0));
  await p.waitForTimeout(400);
  check('TS-S 선택 풀림 → 읽은 목록 그대로 · [읽기] 잠금 · 실행 잠그지 않음 · SCAN 그대로', (await rowsN()) === 4 && (await locked(p, '#btnTsRead')) && !(await locked(p, '#btnTsMake')) && (await sent(p, 'SCAN_TEXT_STYLES')).length === nScan && (await p.textContent('#tsReadFrom')) === 'Card + 1 more · text source');
  // 실행 → applyTo = 읽은 ids · noVars(체크 끔)
  await p.click('#btnTsMake');
  const cm = (await sent(p, 'CREATE_TEXT_STYLES')).at(-1);
  check('TS-S 실행 → CREATE_TEXT_STYLES{styles 3 · applyTo: 읽은 ids · noVars: true}', cm?.styles?.length === 3 && JSON.stringify(cm.applyTo) === '["s0","s1"]' && cm.noVars === true, JSON.stringify({ n: cm?.styles?.length, applyTo: cm?.applyTo, noVars: cm?.noVars }));
  const nRead = (await sent(p, 'READ_TEXT_STYLES')).length;
  await recv(p, { type: 'TEXT_STYLES_RESULT', reqId: cm.reqId, created: 2, updated: 1, bound: 0, missing: [], notes: [], applied: 28, mainsApplied: [] });
  await p.waitForTimeout(400);
  check('TS-S 결과 Toast " · 글자 28개에 연결" · 줄 그대로 · 작업 직후 READ · SCAN 0', (await toastText(p)) === 'Text styles created · 2 new · 1 updated · connected to 28 text layers' && (await toastTone(p)) === 'success' && (await rowsN()) === 4 && (await sent(p, 'READ_TEXT_STYLES')).length === nRead && (await sent(p, 'SCAN_TEXT_STYLES')).length === nScan, await toastText(p));
  await reenter(p);
  await p.waitForTimeout(500);
  check('TS-S 창 다시 들어옴 → READ · SCAN 0', (await sent(p, 'READ_TEXT_STYLES')).length === nRead && (await sent(p, 'SCAN_TEXT_STYLES')).length === nScan);
  // 이름 고침 → step 뺌 · 겹침
  await p.dblclick('#tsTree .tr-row[data-tkey^="t:"] .vchip .al');
  await p.waitForTimeout(30);
  await p.fill('#tsTree input.tr-edit', 'body/medium');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(30);
  check('TS-S 이름 고침이 켠 줄과 같음 → dup 잠금(make.tsDup)', (await locked(p, '#btnTsMake')) && (await p.$$eval('#tsTree .vchip.dup', (e) => e.length)) >= 1);
  await p.dblclick('#tsTree .tr-row[data-tkey^="t:"] .vchip .al');
  await p.waitForTimeout(30);
  await p.fill('#tsTree input.tr-edit', 'title/hero');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(30);
  check('TS-S 탭 갔다 옴 → 읽은 모습 그대로 · 고친 이름 그대로', await (async () => { await p.click('#tabbtn-select'); await p.click('#tabbtn-tools'); await p.waitForTimeout(30); const r = await selRows(); return r.length === 4 && r[0].name === 'title/hero' && (await sent(p, 'SCAN_TEXT_STYLES')).length === nScan; })());
  // 다시 [읽기](기준 있음) → 오류 → Toast [다시 시도] → 실패한 기준으로
  await recv(p, sel(1, 0));
  await p.waitForTimeout(30);
  await p.click('#btnTsRead');
  await p.waitForTimeout(30);
  const sc2 = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
  check('TS-S 읽은 모습 읽는 중 — 체크 줄 숨김 · 예전 목록 숨김', !(await visible(p, '#tsVarsRow')) && !(await visible(p, '#tsTree')) && (await visible(p, '#tsReading')));
  await recv(p, sel(2, 0));
  await recv(p, { type: 'ERROR', reqId: sc2.reqId, message: 'boom' });
  await p.waitForTimeout(40);
  check('TS-S 오류 → 예전 읽은 목록 그대로(체크 줄 보임 · 글꼴 숨김) · error Toast "선택한 글자를 읽지 못했어요" + [다시 시도]', (await rowsN()) === 4 && (await visible(p, '#tsVarsRow')) && !(await visible(p, '#tsFamilyRow')) && (await toastText(p)) === 'Couldn\'t read selected text' && (await toastTone(p)) === 'error' && (await toastAct(p)) === 'Try again', await toastText(p));
  await p.click('#toastHost .ds-toast__action');
  await p.waitForTimeout(30);
  const sc3 = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
  check('TS-S [다시 시도] → 실패한 기준(s0)으로 SCAN · 새 reqId', JSON.stringify(sc3.nodeIds) === '["s0"]' && sc3.reqId !== sc2.reqId && sc3.make === true, JSON.stringify(sc3));
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc3.reqId, styles: [], decimalRows: [], warnings: [], existing: [] });
  await p.waitForTimeout(40);
  check('TS-S 후보 0 → 빈 자리 "읽은 선택에 만들 글자가 없어요" · 트리 숨김 · 실행 잠금(tools.tsSelZero)', (await visible(p, '#tsEmpty')) && (await p.textContent('#tsEmpty .be-text')) === 'No text to use in the selection' && !(await visible(p, '#tsTree')) && (await lockMsg(p, '#btnTsMake')) === 'No text to use in the selection');
  const bad = await nestedCards(p);
  check('TS-S 카드 안 카드 0', bad.length === 0, bad.join(' · '));
  // 나갔다 새로 들어옴 → 6줄 기본
  await p.click('#btnToolBack');
  await p.click('#toolList [data-tool="ts"]');
  await p.waitForTimeout(30);
  const r1 = (await sent(p, 'READ_TEXT_STYLES')).at(-1);
  await recv(p, { type: 'TEXT_STYLES_EXISTING', reqId: r1.reqId, existing: [] });
  await p.waitForTimeout(40);
  check('TS-S 나갔다 새로 들어옴 → 기본 6줄 · 안내 tools.tsHint · 읽기 줄 "선택한 글자로 만들려면" · 글꼴 줄 보임 · 빈 자리 숨김', (await rowsN()) === 6 && (await p.textContent('#tsHint')) === 'Default text steps · double-click a name to edit' && (await visible(p, '#tsReadNote')) && (await visible(p, '#tsFamilyRow')) && !(await visible(p, '#tsEmpty')) && (await p.textContent('#btnTsMake')).startsWith('Create'));
  // 큰 선택(300개 넘음)에서 도구 [읽기] — markReadFull 없음: 선택 탭은 그대로 큰 선택 규칙(자동 찾기 0)
  await recv(p, sel(8, 0));
  await p.waitForTimeout(30);
  await p.click('#btnTsRead');
  await p.waitForTimeout(30);
  const scB = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
  check('TS-S 큰 선택도 [읽기]는 보냄(사용자가 누른 읽기 — 300개 규칙 없음)', JSON.stringify(scB.nodeIds) === JSON.stringify(Array.from({ length: 8 }, (_, i) => `s${i}`)));
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: scB.reqId, styles: [ST('heading/large', 32, 4)], decimalRows: [], warnings: [], existing: [] });
  await p.waitForTimeout(30);
  const nApply = (await sent(p, 'APPLY')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(500);
  check('TS-S 도구 [읽기] 뒤 선택 탭 — 큰 선택 규칙 그대로(자동 찾기 APPLY 0 · markReadFull 없음)', (await sent(p, 'APPLY')).length === nApply, `${(await sent(p, 'APPLY')).length - nApply}`);
  await p.close();
}
/* ---------- B.77 — 만들기 · 이름 정리 작업 뒤 다시 읽기 · 다른 탭 · 펼칠 때(ia-v4 §4.3 · §4.4 · §7 · RR-D1–RR-D3) ---------- */
const B77_NODES = [
  { id: '1:2', name: 'Product card', type: 'FRAME', depth: 0, parentId: null, keep: 'root' },
  { id: 'a', name: 'Frame 12', type: 'FRAME', depth: 1, parentId: '1:2', after: 'card-header', role: 'card-header' },
  { id: 'a1', name: 'Ellipse 2', type: 'ELLIPSE', depth: 2, parentId: 'a', after: 'avatar' },
  { id: 'b', name: 'Frame 13', type: 'FRAME', depth: 1, parentId: '1:2', after: 'card-body', role: 'card-body' },
];
/** 변수 탭으로 가서 클릭 연결(쓰기 작업)을 끝낸다 — 작업 직후 다시 읽기(readScreen('work')). */
async function b77Work(p) {
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(40);
  await p.click('#varSide [data-key="side:col:g"]');
  await p.waitForTimeout(30);
  await p.click('.vf-n[data-id="sp8"]');
  const av = (await sent(p, 'APPLY_VARIABLE')).at(-1);
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: av.reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'spacing/8' });
  await p.waitForTimeout(40);
}
const b77Rename = async (p) => { const rq = (await sent(p, 'RENAME')).filter((m) => !m.apply).at(-1); await recv(p, { type: 'RENAME_RESULT', reqId: rq.reqId, applied: false, changes: [], nodes: B77_NODES }); await p.waitForTimeout(40); };
const b77Exp = (p, key) => p.$eval(`#renameTree [data-tkey="${key}"]`, (e) => e.getAttribute('aria-expanded')).catch(() => null);
const b77Rows = (p) => p.$$eval('#renameTree .tr', (e) => e.length);
const b77Empty = (p) => p.evaluate(() => { const e = document.getElementById('renameEmpty'); return e && !e.hidden ? e.textContent : ''; });
const b77Skel = (p) => p.$$eval('#makeTree .tr-skel', (e) => e.length > 0);
{
  // 만들기 화면 — 다른 탭에서 작업 뒤 돌아옴 · 작업 없이 오감 · 펼칠 때
  const p = await open(560, 'select');
  await b64Setup(p);
  await goSub(p, 'make');
  await p.waitForTimeout(40);
  check('B.77 만들기 들어옴 — EXTRACT 1개만(들어옴 다시 읽기와 겹쳐 보내지 않음)', (await sent(p, 'EXTRACT')).length === 1, `${(await sent(p, 'EXTRACT')).length}`);
  await cardAnswer(p);
  check('B.77 만들기 준비 — 트리 · 뼈대 없음', !(await b77Skel(p)));
  await b77Work(p);
  const nEx = (await sent(p, 'EXTRACT')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.77 ① 다른 탭에서 작업 뒤 돌아옴 → EXTRACT 1개 · 응답 전 뼈대', (await sent(p, 'EXTRACT')).length === nEx + 1 && (await b77Skel(p)));
  await cardAnswer(p);
  const nEx2 = (await sent(p, 'EXTRACT')).length;
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.77 ② 작업 없이 탭을 오가면 EXTRACT 없음 · 뼈대 없음', (await sent(p, 'EXTRACT')).length === nEx2 && !(await b77Skel(p)));
  await p.click('#btnMinimize');
  await p.waitForTimeout(30);
  await p.click('#btnExpand');
  await p.waitForTimeout(40);
  check('B.77 ③ 만들기 화면에서 최소화 → 펼침 → EXTRACT 1개', (await sent(p, 'EXTRACT')).length === nEx2 + 1);
  await cardAnswer(p);
  // ④ 최소화 중 쓰기 작업 끝 → 펼침
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(40);
  await p.click('#varSide [data-key="side:col:g"]');
  await p.waitForTimeout(30);
  await p.click('.vf-n[data-id="sp8"]');
  const av = (await sent(p, 'APPLY_VARIABLE')).at(-1);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(30);
  await p.click('#btnMinimize');
  await p.waitForTimeout(30);
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: av.reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'spacing/8' });
  await p.waitForTimeout(30);
  const nEx3 = (await sent(p, 'EXTRACT')).length;
  check('B.77 ④ 최소화 중에는 다시 추출하지 않음', (await sent(p, 'EXTRACT')).length === nEx3);
  await p.click('#btnExpand');
  await p.waitForTimeout(40);
  check('B.77 ④ 최소화 중 작업 끝 → 펼침 → 만들기 EXTRACT 1개 · 뼈대', (await sent(p, 'EXTRACT')).length === nEx3 + 1 && (await b77Skel(p)));
  await p.close();
}
{
  // 이름 정리 — 작업 뒤 지움 · 접기 이어받음 · ← 다시 들어옴은 지난 트리를 둔 채 · 다른 탭에서 바꾸기 끝
  const p = await open(560, 'select');
  await b64Setup(p);
  await goSub(p, 'rename');
  await p.waitForTimeout(40);
  check('B.77 이름 정리 들어옴 — RENAME 1개만', (await sent(p, 'RENAME')).length === 1, `${(await sent(p, 'RENAME')).length}`);
  await b77Rename(p);
  await p.focus('#renameTree [data-tkey="a"]');
  await p.keyboard.press('ArrowLeft');
  await p.waitForTimeout(30);
  check('B.77 준비 — 트리 · "Frame 12" 접음', (await b77Rows(p)) > 0 && (await b77Exp(p, 'a')) === 'false', `${await b77Exp(p, 'a')}`);
  await b77Work(p);
  const nRn = (await sent(p, 'RENAME')).length;
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.77 ⑤ 다른 탭에서 작업 뒤 돌아옴 → RENAME 1개 · 지난 트리 없이 "선택을 읽는 중…" · 버튼 사유 v4.reading', (await sent(p, 'RENAME')).length === nRn + 1 && (await b77Rows(p)) === 0 && (await b77Empty(p)).includes('Reading selection') && (await p.getAttribute('#btnRename', 'data-lock-msg') ?? (await p.getAttribute('#btnRename', 'data-tip')) ?? '').includes('Reading selection'), await b77Empty(p));
  await b77Rename(p);
  check('B.77 ⑧ 작업 뒤 새 트리 — 같은 기준이라 접은 "Frame 12" 그대로(RR-D2)', (await b77Exp(p, 'a')) === 'false', `${await b77Exp(p, 'a')}`);
  // ⑥ 이 화면에 있는 채 작업 직후(최소화 중 끝난 작업 → 펼침으로 흉내 — readScreen('work') 기억 + 펼침)
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(40);
  await p.click('.vf-n[data-id="sp8"]');
  const av = (await sent(p, 'APPLY_VARIABLE')).at(-1);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(30);
  await b77Rename(p); // 돌아옴 다시 읽기(작업 전 기억 없음 — 지난 트리를 둔 채)에 답함
  await p.click('#btnMinimize');
  await p.waitForTimeout(30);
  await recv(p, { type: 'VARIABLE_APPLIED', reqId: av.reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'spacing/8' });
  await p.waitForTimeout(30);
  const nRn2 = (await sent(p, 'RENAME')).length;
  await p.click('#btnExpand');
  await p.waitForTimeout(40);
  check('B.77 ⑥ 최소화 중 작업 끝 → 펼침 → RENAME 1개 · 지난 트리 없이 읽는 중', (await sent(p, 'RENAME')).length === nRn2 + 1 && (await b77Rows(p)) === 0 && (await b77Empty(p)).includes('Reading selection'), await b77Empty(p));
  await b77Rename(p);
  check('B.77 ⑧ 펼침 · 다시 읽기 뒤에도 접은 "Frame 12" 그대로', (await b77Exp(p, 'a')) === 'false');
  // ⑦ ←로 나갔다 같은 기준으로 다시 들어옴(작업 없음) → 지난 트리를 둔 채 RENAME 1개 · 접기는 처음 모습
  await p.click('#btnSubBack');
  await p.waitForTimeout(40);
  const nRn3 = (await sent(p, 'RENAME')).length;
  await p.click('#btnGoRename');
  await p.waitForTimeout(40);
  check('B.77 ⑦ ← 뒤 같은 기준으로 다시 들어옴 → 지난 트리를 둔 채 RENAME 1개', (await sent(p, 'RENAME')).length === nRn3 + 1 && (await b77Rows(p)) > 0, `${(await sent(p, 'RENAME')).length - nRn3} ${await b77Rows(p)}`);
  check('B.77 ⑧ 화면에 새로 들어오면 접기는 처음 모습(펼침)', (await b77Exp(p, 'a')) === 'true', `${await b77Exp(p, 'a')}`);
  await b77Rename(p);
  // ⑨ 이름 바꾸기 응답 전 변수 탭으로 → 응답 → 선택 탭으로 돌아오면 첫 화면
  await p.click('#btnRename');
  const ap = (await sent(p, 'RENAME_APPLY')).at(-1);
  await p.click('#tabbtn-variables');
  await p.waitForTimeout(30);
  await recv(p, { type: 'RENAME_RESULT', reqId: ap.reqId, applied: true, changes: [{ id: 'a', before: 'Frame 12', after: 'card-header' }], nodes: [] });
  await p.waitForTimeout(40);
  await p.click('#tabbtn-select');
  await p.waitForTimeout(40);
  check('B.77 ⑨ 다른 탭에서 이름 바꾸기 끝 → 돌아오면 첫 화면(RR-D3)', (await visible(p, '#selHome')) && (await p.$eval('#subHead', (e) => e.hidden)));
  await p.close();
}
{
  // ⑩ 쓰기가 아닌 작업(내보내기) 중 작업 뒤 기억을 안고 이름 정리 · 만들기 화면에 돌아옴 → 미룬 동안 읽는 중 · 뼈대 → 작업 끝에 1개
  for (const sub of ['rename', 'make']) {
    const p = await open(560, 'select');
    await b64Setup(p);
    await goSub(p, sub);
    await p.waitForTimeout(40);
    if (sub === 'rename') await b77Rename(p); else await cardAnswer(p);
    await b77Work(p);
    await p.click('#btnHeadExport');
    await p.waitForTimeout(40);
    await p.click('#btnExport');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(30);
    const type = sub === 'rename' ? 'RENAME' : 'EXTRACT';
    const n = (await sent(p, type)).length;
    await p.click('#tabbtn-select');
    await p.waitForTimeout(40);
    const waitLook = sub === 'rename' ? ((await b77Rows(p)) === 0 && (await b77Empty(p)).includes('Reading selection')) : (await b77Skel(p));
    check(`B.77 ⑩ ${sub} — 내보내기 중 돌아옴: 보내지 않음 · 미룬 동안 ${sub === 'rename' ? '"선택을 읽는 중…"' : '뼈대'}`, (await sent(p, type)).length === n && waitLook, sub === 'rename' ? await b77Empty(p) : '');
    await recv(p, { type: 'EXPORT_RESULT', format: 'css', content: ':root{}', clashes: [], globalDupes: [] });
    await p.waitForTimeout(40);
    check(`B.77 ⑩ ${sub} — 내보내기 끝 → ${type} 1개`, (await sent(p, type)).filter((m) => !m.apply).length === n + 1, `${(await sent(p, type)).length - n}`);
    await p.close();
  }
}
/* ---------- B.101 첫 화면 맨 위 카드 머리 · 제목 · 새 Text Style 줄(ia-v4 §4.1b HS-D1–HS-D6) ---------- */
{
  const b101 = async (tier, newKeys, extra = { candidates: [], counts: {} }, answerTs = true) => {
    const p = await open(560, 'select');
    await recv(p, { type: 'LICENSE_STATUS', tier, unlimited: tier === 'paid', source: 'dev' });
    await openSel(p);
    const id = await lastReq(p, 'APPLY');
    await recv(p, { ...preview(id), ...extra });
    if (answerTs) await recv(p, { ...tsPrev(id), newKeys });
    await p.waitForTimeout(40);
    return { p, id };
  };
  const line = (p) => p.evaluate(() => {
    const r = document.querySelector('#selCards .sel-card.top > .sel-newts');
    if (!r) return null;
    const b = r.querySelector('button');
    return { text: r.querySelector('.tx').textContent, aa: r.querySelector('.aa').getAttribute('aria-hidden'), link: b?.textContent, k: b?.dataset.k, afterBody: !!r.previousElementSibling?.classList.contains('sel-body'), beforeTools: r.nextElementSibling?.id === 'selTools', toolsLast: document.querySelector('#selCards .sel-card.top').lastElementChild?.id === 'selTools', bodyBtns: document.querySelectorAll('#selCards .sel-card.top > .sel-body button').length, underline: getComputedStyle(b).textDecorationLine, linkW: getComputedStyle(b).fontWeight, border: getComputedStyle(r).borderTopWidth, padTop: getComputedStyle(r).paddingTop, h: Math.round(b.getBoundingClientRect().height) };
  });
  const look = (p) => p.evaluate(() => {
    const top = document.querySelector('#selCards .sel-card.top');
    const hb = top.querySelector(':scope > .sel-body .sel-tline > b');
    const tt = top.querySelector(':scope > .sel-body .sel-tline > .t') ?? top.querySelector(':scope > .sel-body .t');
    const ok = tt.querySelector('.ok');
    const cs = (e) => (e ? `${getComputedStyle(e).fontSize}/${getComputedStyle(e).fontWeight}` : '');
    return { head: cs(hb), title: cs(tt), text: tt.textContent, ok: ok ? `${ok.textContent}/${getComputedStyle(ok).fontWeight}` : '' };
  });
  // ① ✓ 모습 + u = 1 → 줄(본문 다음 · 할 일 줄 앞 · 본문 버튼 0) · 머리 13 굵게 · 제목 12 보통 · ✓만 굵게
  let { p } = await b101('paid', 1);
  let ln = await line(p);
  let lk = await look(p);
  check('B.101 ① ✓ 모습 + u = 1 → "Aa 새 Text Style 1개" · [Text Style 만들기 →](newts · 밑줄 · 굵게 · 높이 24)', !!ln && ln.text === '1 new text style' && ln.aa === 'true' && ln.link === 'Create text styles →' && ln.k === 'newts' && ln.underline === 'underline' && ln.linkW === '700' && ln.h === 24, JSON.stringify(ln));
  check('B.101 ① 줄 자리 — 맨 위 카드 직접 자식 · .sel-body 다음 · #selTools 앞(할 일 줄은 마지막) · 본문 버튼 0 · 위 선 1px · 위 안쪽 12', !!ln && ln.afterBody && ln.beforeTools && ln.toolsLast && ln.bodyBtns === 0 && ln.border === '1px' && ln.padTop === '12px', JSON.stringify(ln));
  check('B.101 ① B.117 VM-D3 선택 이름 11 보통(제목 줄 오른쪽) · ✓ 제목 12 보통(글 그대로) · ✓만 굵게', lk.head === '11px/400' && lk.title === '12px/400' && lk.text === '✓ All found values are connected' && lk.ok === '✓/700', JSON.stringify(lk));
  check('B.101 ① 할 일 줄 [변수 보기](주) · [이름 정리] 그대로', (await p.textContent('#btnGoMake')) === 'View variables' && (await p.getAttribute('#btnGoMake', 'class')).includes('primary'));
  // ② 링크 → 만들기 화면 · 추출이 먼저 와도 후보가 오면 Text Style 탭 · 줄 모두 켬
  await p.click('#selCards [data-k="newts"]');
  await p.waitForTimeout(50);
  const ex = (await sent(p, 'EXTRACT')).at(-1);
  const sc = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
  check('B.101 ② 링크 → 만들기 화면(추출 + 후보 읽기)', (await visible(p, '#makeScreen')) && !!ex && !!sc);
  await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 4 }] });
  await p.waitForTimeout(40);
  const pv = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
  if (pv) await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: { 'spacing/16': { state: 'new' } }, roleRows: [] });
  await p.waitForTimeout(30);
  const tabsBefore = await tabsOf(p);
  await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc.reqId, warnings: [], existing: [],
    styles: [{ name: 'body/medium', fontSize: 14, lineHeight: 20, letterSpacing: 0, family: 'Inter', style: 'Regular', count: 3, nodeIds: ['t1'] }, { name: 'title/large', fontSize: 24, lineHeight: 32, letterSpacing: 0, family: 'Inter', style: 'Bold', count: 1, nodeIds: ['t2'] }] });
  await p.waitForTimeout(40);
  const tabsAfter = await tabsOf(p);
  check('B.101 ② 후보 응답 전 Global(보이는 첫 탭) → 응답 뒤 Text Style 탭', tabsBefore[0]?.endsWith('*') && tabsAfter.some((x) => x.startsWith('Text Style') && x.endsWith('*')), JSON.stringify([tabsBefore, tabsAfter]));
  check('B.101 ② Text Style 줄 모두 켬(개별 선택)', (await swStates(p, '#makeTree')) === 'truetrue', await swStates(p, '#makeTree'));
  // ③ ← 뒤 같은 기준 다시 링크 → 다시 Text Style 탭(줄은 켜진 채 — 개별 선택)
  await p.click('#btnSubBack');
  await p.waitForTimeout(40);
  check('B.101 ③ ← → 첫 화면에 줄 그대로', (await line(p))?.text === '1 new text style');
  await p.close();
  // ④ 할 일 모습 + u = 2 → 줄 · 제목 · 주 버튼 숫자 그대로(u는 세지 않음) · 제목 12 굵게
  ({ p } = await b101('paid', 2, {}));
  ln = await line(p);
  lk = await look(p);
  check('B.101 ④ 할 일 모습 + u = 2 → 줄 "새 Text Style 2개" · 제목 "연결할 곳 2곳" 그대로 · 13 굵게 · 선택 이름 11 보통(B.117 VM-D3)', ln?.text === '2 new text styles' && lk.text === '2 spots to connect' && lk.title === '13px/700' && lk.head === '11px/400', JSON.stringify([ln, lk]));
  await p.close();
  // ⑤ 무료 → 줄 없음(머리 · 제목 모양은 같음)
  ({ p } = await b101('free', 1));
  check('B.101 ⑤ 무료 → 줄 없음', (await line(p)) === null);
  await p.close();
  // ⑥ u = 0 → 줄 없음
  ({ p } = await b101('paid', 0));
  check('B.101 ⑥ u = 0 → 줄 없음', (await line(p)) === null);
  await p.close();
  // ⑦ 읽는 중(미리보기 응답 전) → 줄 없음 · ⑧ 미리보기만 실패 → 줄 없음
  let id;
  ({ p, id } = await b101('paid', 1, { candidates: [], counts: {} }, false));
  check('B.101 ⑦ 미리보기 응답 전 → 줄 없음', (await line(p)) === null);
  await recv(p, { type: 'ERROR', op: 'PREVIEW_TEXT_STYLES', reqId: id, message: 'boom' });
  await p.waitForTimeout(40);
  check('B.101 ⑧ 미리보기만 실패 → ✓ 카드 · 줄 없음', (await look(p)).text === '✓ All found values are connected' && (await line(p)) === null, JSON.stringify(await look(p)));
  await p.close();
  // ⑨ 머리가 없는 맨 위 카드(상태 2 "선택 없음")는 제목 13 굵게 그대로
  p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await recv(p, { ...sel(0, 0), ids: [] });
  await p.waitForTimeout(40);
  lk = await look(p);
  check('B.101 ⑨ 상태 2(머리 없음) 제목 13 굵게 그대로', lk.head === '' && lk.title === '13px/700', JSON.stringify(lk));
  await p.close();
}

/* ---------- B.104 변수 탭 별칭 맞추기 띠(ia-v4 §4.6 "변수 탭 — 별칭 맞추기 띠" · ia-v3 13.7 UA-D6 · UA-D7) ---------- */
{
  const UCOLS = [
    { id: 'b', name: 'Base', tier: 1, modes: [{ modeId: 'bm', name: 'Mode 1' }], defaultModeId: 'bm', tierWhy: { kind: 'ratio', alias: 0, counted: 3 } },
    { id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'm', name: 'Mode 1' }], defaultModeId: 'm', tierWhy: { kind: 'owned' } },
    { id: 's', name: 'Semantic', tier: 2, modes: [{ modeId: 'l', name: 'Light' }, { modeId: 'd', name: 'Dark' }], defaultModeId: 'l', tierWhy: { kind: 'owned' } },
  ];
  const C = (id, name, col, hex) => ({ id, name, collectionId: col, type: 'COLOR', values: { [col === 'b' ? 'bm' : 'm']: { kind: 'color', hex } }, scopes: [], description: '' });
  const A = (id, name) => ({ kind: 'alias', aliasId: id, aliasName: name });
  const S = (id, name, l, d) => ({ id, name, collectionId: 's', type: 'COLOR', values: { l: A(...l), d: A(...d) }, scopes: [], description: '' });
  const base = [C('bw', 'base/white', 'b', '#FFFFFF'), C('b5', 'base/gray-500', 'b', '#949494'), C('b9', 'base/gray-900', 'b', '#1F1F1F'), C('g5', 'color/gray/500', 'g', '#737373'), C('g10', 'color/gray/1000', 'g', '#000000')];
  const before = [...base, S('s3', 'color/icon/default', ['g5', 'color/gray/500'], ['g10', 'color/gray/1000']), S('s4', 'color/icon/subtle', ['bw', 'base/white'], ['bw', 'base/white']), S('s2', 'color/background/card', ['b9', 'base/gray-900'], ['b9', 'base/gray-900'])];
  const after = [...base, S('s3', 'color/icon/default', ['g5', 'color/gray/500'], ['g10', 'color/gray/1000']), S('s4', 'color/icon/subtle', ['b5', 'base/gray-500'], ['bw', 'base/white']), S('s2', 'color/background/card', ['bw', 'base/white'], ['b9', 'base/gray-900'])];
  const pickCol = (p, name) => p.evaluate((n) => [...document.querySelectorAll('#varSide [role="treeitem"]')].find((e) => e.textContent.includes(n) && e.getAttribute('aria-level') === '1')?.click(), name);
  const band = (p) => p.evaluate(() => { const b = document.getElementById('aliasFixNotice'); return { shown: !b.hidden && b.getBoundingClientRect().height > 0, text: document.getElementById('aliasFixText').textContent, btn: document.getElementById('btnAliasFix').textContent.trim(), locked: document.getElementById('btnAliasFix').getAttribute('aria-disabled') === 'true', inMain: b.parentElement?.classList.contains('vl-main') && b.nextElementSibling?.id === 'varTree', border: getComputedStyle(b).borderTopWidth, radius: getComputedStyle(b).borderTopLeftRadius }; });
  const mk = async (tier) => {
    const p = await open(560, 'variables');
    await recv(p, { type: 'LICENSE_STATUS', tier, unlimited: tier === 'paid', source: 'dev' });
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: UCOLS, vars: before, aliasFix: 3 });
    await p.waitForTimeout(40);
    await pickCol(p, 'Semantic');
    await p.waitForTimeout(60);
    return p;
  };
  const shotTo = async (p, name) => { if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, name) }); };
  // 유료 — 띠 보임
  let p = await mk('paid');
  let b = await band(p);
  check('B.104 띠 — Semantic에서 보임 · 글 · 단추 · .vl-main 안 #varTree 위 · 테두리 · 둥근 모서리 없음(§2.8)', b.shown && b.text === '3 colors on your palette have mismatched aliases' && b.btn === 'Match aliases' && !b.locked && b.inMain && b.border === '0px' && b.radius === '0px', JSON.stringify(b));
  await shotTo(p, 'b104-1-band.png');
  await pickCol(p, 'Base');
  await p.waitForTimeout(40);
  check('B.104 띠 — 다른 컬렉션이면 숨김', !(await band(p)).shown);
  await pickCol(p, 'Semantic');
  await p.waitForTimeout(40);
  check('B.104 띠 — Semantic으로 돌아오면 다시 보임', (await band(p)).shown);
  // 누름 → FIX_USER_ALIASES · 결과 Toast(Global 문구 없음) · 작업 직후 다시 읽기
  const tablesBefore = (await sent(p, 'GET_VAR_TABLE')).length;
  await p.focus('#btnAliasFix');
  await p.click('#btnAliasFix');
  await p.waitForTimeout(30);
  const fx = (await sent(p, 'FIX_USER_ALIASES')).at(-1);
  check('B.104 누름 → FIX_USER_ALIASES{reqId}', typeof fx?.reqId === 'number', JSON.stringify(fx));
  await recv(p, { type: 'USER_ALIAS_RESULT', reqId: fx.reqId, written: 3, added: 0 });
  await p.waitForTimeout(40);
  check('B.104 결과 Toast — 사용자 팔레트만이면 "Semantic 3개의 별칭을 맞췄어요"만 · success', (await toastText(p)) === 'Aliases matched for 3 Semantic' && (await toastTone(p)) === 'success', `${await toastText(p)} ${await toastTone(p)}`);
  check('B.104 결과 뒤 작업 직후 다시 읽기(GET_VAR_TABLE)', (await sent(p, 'GET_VAR_TABLE')).length > tablesBefore);
  await recv(p, { type: 'VAR_TABLE', collections: UCOLS, vars: after, aliasFix: 0 });
  await p.waitForTimeout(60);
  check('B.104 새 표 aliasFix 0 → 띠 사라짐 · 포커스는 검색 칸', !(await band(p)).shown && (await p.evaluate(() => document.activeElement?.id)) === 'varSearch');
  await shotTo(p, 'b104-3-after.png');
  // added > 0 → Global 문구
  await recv(p, { type: 'VAR_TABLE', collections: UCOLS, vars: before, aliasFix: 1 });
  await p.waitForTimeout(40);
  await p.click('#btnAliasFix');
  await p.waitForTimeout(30);
  const fx2 = (await sent(p, 'FIX_USER_ALIASES')).at(-1);
  await recv(p, { type: 'USER_ALIAS_RESULT', reqId: fx2.reqId, written: 1, added: 1 });
  await p.waitForTimeout(40);
  check('B.104 결과 Toast — 새 스텝이 있으면 " · Global 스텝 1개를 만들었어요"', (await toastText(p)) === 'Aliases matched for 1 Semantic · 1 Global step created', await toastText(p));
  // 쓰는 중 오류 → 다시 읽기
  await p.click('#btnAliasFix');
  await p.waitForTimeout(30);
  const fx3 = (await sent(p, 'FIX_USER_ALIASES')).at(-1);
  const t3 = (await sent(p, 'GET_VAR_TABLE')).length;
  await recv(p, { type: 'ERROR', op: 'FIX_USER_ALIASES', reqId: fx3.reqId, message: 'boom' });
  await p.waitForTimeout(40);
  check('B.104 쓰는 중 오류(ERROR)에도 작업 직후 다시 읽기', (await sent(p, 'GET_VAR_TABLE')).length > t3);
  await p.close();
  // 무료 — 잠김 · 누르면 이유 Toast · 보내지 않음
  p = await mk('free');
  b = await band(p);
  check('B.104 무료 — 띠는 보이고 단추 잠김(aria-disabled)', b.shown && b.locked, JSON.stringify(b));
  await p.click('#btnAliasFix', { force: true });
  await p.waitForTimeout(40);
  check('B.104 무료 — 누르면 이유 Toast(warning) · FIX_USER_ALIASES 안 보냄', (await sent(p, 'FIX_USER_ALIASES')).length === 0 && (await toastShown(p)), await toastText(p));
  await shotTo(p, 'b104-2-locked.png');
  await p.close();
}
{
  // B.106 도구 탭 "컴포넌트 만들기" — 1단계 분석 · 2단계 결과(docs/component-system/generator.md §3.1)
  const { analyzeSnapshot } = await import('../dist/pure.mjs');
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(40);
  const lastOf = async (type) => (await sent(p, type)).at(-1);
  const frame = { id: 'r1', name: 'Card / Product / Large', w: 320, h: 400, layers: 11 };
  await p.click('[data-tool="component"]');
  await p.waitForTimeout(40);
  const pk0 = await lastOf('CG_PEEK');
  check('B.106 줄 → 1단계 · 머리 "컴포넌트 만들기" · CG_PEEK 보냄 · 읽는 중 · [분석] 잠금 · 포커스 [분석]',
    !!pk0 && (await p.textContent('#toolTitle')) === 'Create components' && (await p.textContent('#cgFrameRow')) === 'Reading selection…' && (await p.getAttribute('#btnCgAnalyze', 'aria-disabled')) === 'true' && (await p.evaluate(() => document.activeElement?.id)) === 'btnCgAnalyze');
  check('B.115 단계 줄 "1 분석 › 2 미리보기 › 3 만들기 › 4 적용"(결과 전 2 · 3 · 4는 버튼 아님)', (await p.textContent('#cgSteps')) === '1 Analyze›2 Preview›3 Create›4 Apply' && (await p.$$('#cgSteps button')).length === 0);
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: pk0.reqId, reason: 'none' });
  await p.waitForTimeout(30);
  check('B.106 막힘 none → "캔버스에서 Frame 하나를 선택하세요" · [분석] 잠금(툴팁 같은 글)', (await p.textContent('#cgFrameRow')) === 'Select a frame on the canvas' && (await p.getAttribute('#btnCgAnalyze', 'title')) === 'Select a frame on the canvas');
  check('B.146 NS-D9 막힘 none → 줄 아래 다음 할 일 한 줄', (await visible(p, '#cgPickHint')) && (await p.textContent('#cgPickHint')) === 'Inner frames become components and sets');
  await recv(p, { type: 'SELECTION_STATE', count: 2, scanned: 2, bindable: 0, capped: false });
  const pk1 = await lastOf('CG_PEEK');
  await recv(p, { type: 'SELECTION_STATE', count: 1, scanned: 1, bindable: 0, capped: false });
  const pk2 = await lastOf('CG_PEEK');
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: pk2.reqId, frame });
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: pk1.reqId, reason: 'multi' }); // 늦은 지난 답
  await p.waitForTimeout(30);
  check('B.146 NS-D9 Frame을 고르면 안내 줄 숨김', !(await visible(p, '#cgPickHint')));
  check('B.106 선택이 바뀌면 다시 읽음 · 지난 번호의 늦은 답은 버림 · 줄 "이름 · FRAME · 레이어 n개 · w × h"',
    pk2.reqId > pk1.reqId && (await p.textContent('#cgFrameRow')) === 'Card / Product / LargeFRAME · 11 layers · 320 × 400' && (await p.getAttribute('#btnCgAnalyze', 'aria-disabled')) === null);
  for (const [reason, text] of [['multi', 'Only one frame can be analyzed'], ['tooMany', 'Too many layers — the limit is 2,000'], ['error', 'Couldn\'t read the selection — select again']]) {
    await recv(p, { type: 'SELECTION_STATE', count: 1, scanned: 1, bindable: 0, capped: false });
    const q = await lastOf('CG_PEEK');
    await recv(p, { type: 'CG_PEEK_RESULT', reqId: q.reqId, reason });
    await p.waitForTimeout(20);
    check(`B.106 막힘 ${reason} → "${text}"`, (await p.textContent('#cgFrameRow')) === text);
  }
  await recv(p, { type: 'SELECTION_STATE', count: 1, scanned: 1, bindable: 0, capped: false });
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, frame });
  await p.waitForTimeout(20);
  await p.click('#btnCgAnalyze');
  await p.waitForTimeout(20);
  const an1 = await lastOf('CG_ANALYZE');
  const peeksBefore = (await sent(p, 'CG_PEEK')).length;
  await recv(p, { type: 'SELECTION_STATE', count: 0, scanned: 0, bindable: 0, capped: false });
  await p.waitForTimeout(20);
  check('B.106 [분석] → CG_ANALYZE{nodeId} · "분석 중…" 잠금 · 분석 중에는 CG_PEEK 안 보냄 · 줄 고정',
    an1?.nodeId === 'r1' && (await p.textContent('#btnCgAnalyze')) === 'Analyzing…' && (await sent(p, 'CG_PEEK')).length === peeksBefore && (await p.textContent('#cgFrameRow')).startsWith('Card / Product / Large'));
  await recv(p, { type: 'ERROR', op: 'CG_ANALYZE', reqId: an1.reqId, message: 'cg.err.gone' });
  await p.waitForTimeout(30);
  const pkAfter = await lastOf('CG_PEEK');
  check('B.106 실패 → 1단계 #cgStatus 오류 상자 · [다시 시도]가 유일한 주 버튼 · 끝나면 다시 CG_PEEK',
    (await p.textContent('#cgStatus .ux-t')) === 'Couldn\'t find the frame to analyze' && !!(await p.$('#cgStatus .retry-btn')) && !(await p.$eval('#btnCgAnalyze', (b) => b.classList.contains('primary'))) && (await sent(p, 'CG_PEEK')).length === peeksBefore + 1);
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: pkAfter.reqId, frame });
  await p.waitForTimeout(20);
  check('B.106 같은 Frame이면 오류 상자 유지', !!(await p.$('#cgStatus .ux.danger')));
  await p.click('#cgStatus .retry-btn');
  const anR = await lastOf('CG_ANALYZE');
  check('B.106 1단계 [다시 시도] → 새 reqId로 지금 줄의 Frame에 CG_ANALYZE', anR.reqId !== an1.reqId && anR.nodeId === 'r1');
  await recv(p, { type: 'ERROR', op: 'CG_ANALYZE', reqId: anR.reqId, message: 'cg.err.gone' });
  await p.waitForTimeout(20);
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, reason: 'notFrame' });
  await p.waitForTimeout(20);
  check('B.106 실패 뒤 선택이 바뀌면(다른 Frame · 막힘) 오류 상자를 지움 · [분석] 주 버튼 되돌림',
    !(await p.$('#cgStatus .ux.danger')) && (await p.$eval('#btnCgAnalyze', (b) => b.classList.contains('primary'))));
  // 분석 중 나가도 결과 유지
  await recv(p, { type: 'SELECTION_STATE', count: 1, scanned: 1, bindable: 0, capped: false });
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, frame });
  await p.waitForTimeout(20);
  await p.click('#btnCgAnalyze');
  const an2 = await lastOf('CG_ANALYZE');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(20);
  check('B.106 Esc → 도구 목록 · 포커스 "컴포넌트 만들기" 줄', !(await p.evaluate(() => document.getElementById('toolList').hidden)) && (await p.evaluate(() => document.activeElement?.dataset?.tool)) === 'component');
  const nodes = [];
  const add = (path, name, type, o = {}) => nodes.push({ path, id: 'n' + nodes.length, name, type, visible: !o.hidden, size: { w: o.w ?? 100, h: o.h ?? 40 }, ...(o.image ? { fills: [{ kind: 'image', visible: true }] } : {}), ...(type === 'TEXT' ? { text: { characters: name, mixed: false } } : {}), ...(type === 'INSTANCE' ? { instance: { mainKey: o.main, mainName: o.mainName ?? name, remote: false, inSet: !!o.variant, ...(o.variant ? { variantName: o.variant } : {}) } } : {}), bound: o.bound ?? {}, insideInstance: false });
  add([], 'Components', 'FRAME', { bound: { fills: 'a', paddingTop: 'b' } });
  add([0], 'Button / Small / Primary', 'FRAME', { w: 80 });
  add([0, 0], 'Label', 'TEXT');
  add([1], 'Button / Small / Secondary', 'FRAME', { w: 81 });
  add([1, 0], 'Label', 'TEXT');
  add([2], 'Button / Large / Primary', 'FRAME', { w: 120 });
  add([2, 0], 'Label', 'TEXT');
  add([3], 'Toolbar', 'FRAME');
  add([3, 0], 'Icon / Close', 'FRAME', { w: 16, h: 16, hidden: true });
  add([3, 0, 0], 'Vector', 'VECTOR', { w: 10, h: 10 });
  add([3, 1], 'Menu Item', 'INSTANCE', { main: 'k3' });
  add([4], 'Thumbnail', 'RECTANGLE', { image: true });
  const snapshot = { rootId: 'r1', takenAt: 0, nodes, varNames: {} };
  await recv(p, { type: 'CG_ANALYSIS', reqId: an2.reqId, snapshot, analysis: analyzeSnapshot(snapshot) });
  await p.waitForTimeout(20);
  await p.click('[data-tool="component"]');
  await p.waitForTimeout(60);
  check('B.106 · B.115 분석 중 나갔다 다시 들어오면 2 미리보기 목록 · 포커스 첫 줄 체크 칸', !(await p.evaluate(() => document.getElementById('cgStep2').hidden)) && (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'cb:set:0|1|2');
  check('B.137 「더 보기」 처음 닫힘 — 분석 자세히 줄 없음 · aria-expanded false', !(await p.$('#cgBody2 [data-key="open:detail"]')) && (await p.getAttribute('#cgBody2 [data-key="more"]', 'aria-expanded')) === 'false'
    && (await p.textContent('#cgBody2 [data-key="more"]')) === '▸More · analysis details');
  await p.click('#cgBody2 [data-key="more"]');
  await p.waitForTimeout(20);
  check('B.137 「더 보기」 펼침 — ▾ · aria-expanded true · 포커스 그 단추 · 분석 자세히 줄', (await p.getAttribute('#cgBody2 [data-key="more"]', 'aria-expanded')) === 'true'
    && (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'more' && !!(await p.$('#cgBody2 [data-key="open:detail"]')));
  await p.click('#cgBody2 [data-key="open:detail"]');
  await p.waitForTimeout(30);
  const cands = await p.$$eval('#cgCands > *', (e) => e.map((x) => x.textContent));
  check('B.115 「분석 자세히」 → 옛 2 결과(트리 · 오른쪽 결과) · 단계 줄 "2 미리보기 › 분석 자세히" · 아래 줄 [‹ 목록으로]만 · 포커스 "레이어 구조" 칸',
    !(await p.$eval('#cgDetail', (x) => x.hidden)) && (await p.$eval('#cgBody2', (x) => x.hidden)) && (await p.textContent('#cgSteps')) === '2 Preview›Analysis details'
      && (await p.$$eval('#cgFoot2 button', (e) => e.filter((x) => !x.hidden).map((x) => x.textContent))).join() === '‹ Back to list' && (await p.evaluate(() => document.activeElement?.id)) === 'cgTree');
  const at = (t) => cands.indexOf(t);
  check('B.106 오른쪽 순서 — 요약 → Set 후보(근거 · 축 · 차이(크기 80 · 81 · 120 — Size 축으로 안 정해짐) · 찾은 3 / 전체 4 · 빠진 조합) → 단일(일반 · 아이콘 Frame 후보) → 기존 Instance → 속성 후보(Boolean에 보이는 인스턴스도) → 보류',
    cands[0] === 'Summary' && cands[1] === 'Found 5 · sets 1 · components 2 · instances 1 · Not included 0Analysis done'
      && at('Component sets found') === 2 && cands[3] === 'Button × 33 clues' && cands[4] === 'Name pattern:Button / {Size} / {Type}' && cands[5] === 'Parent path:Same parent Components' && cands[6] === 'Property differences:3 sizes'
      && cands[7] === 'Variant:Size = Small · Large' && cands[8] === 'Type = Primary · Secondary' && cands[9] === 'Differences:3 sizes' && cands[10] === '3 of 4 variants found' && cands[11] === 'Missing variants:Large / Secondary — won\'t create'
      && at('Components found') < at('Existing instances') && cands.includes('Frames1') && cands.includes('Icon frames1') && cands.includes('▢Icon / CloseHidden · Inside Toolbar · Can also be a Boolean')
      && at('Existing instances') < at('Properties found') && cands.includes('◇Menu ItemVisible · Swap') && cands.includes('▢Icon / CloseHidden now · Icon · In Toolbar · Can also be a component')
      && cands.includes('Boolean2') && cands.includes('◇Menu ItemInstance · In Toolbar')
      && cands.at(-2) === 'Not included' && cands.at(-1) === 'None', JSON.stringify(cands));
  const tree = await p.$$eval('#cgTree .cg-row', (e) => e.length);
  check('B.106 왼쪽 트리 12줄(후보 · 아이콘 · 숨김 꼬리) · 변수 요약 · 사진 채움 안내', tree === 12 && (await p.textContent('#cgTree')).includes('Icon / CloseFound · Icon · Hidden') && (await p.textContent('#cgTree')).includes('2 places use variables — Fill 1 · Padding · gap 1') && (await p.textContent('#cgTree')).includes("Image fills can't be properties"), `${tree} ${await p.textContent('#cgTree')}`);
  check('B.115 하위 화면 단계 줄 — 앞 칸 "2 미리보기"만 버튼', (await p.$$eval('#cgSteps button', (e) => e.map((x) => x.textContent))).join() === '2 Preview');
  await p.click('#btnCgBack2');
  await p.waitForTimeout(30);
  check('B.115 · B.137 [‹ 목록으로] → 목록 · 포커스 「분석 자세히」 줄(더 보기 펼친 채) · 단계 줄 "1 분석" · 추천 켬이라 "3 만들기" 버튼',
    (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'open:detail' && (await p.$$eval('#cgSteps button', (e) => e.map((x) => x.textContent))).join() === '1 Analyze,3 Create', (await p.$$eval('#cgSteps button', (e) => e.map((x) => x.textContent))).join());
  // [다시 분석] · 2단계 실패 · [다시 시도] 대상 rootId
  await p.click('#btnCgReanalyze');
  const an3 = await lastOf('CG_ANALYZE');
  check('B.106 [다시 분석] → 같은 rootId · "분석 중…"', an3.nodeId === 'r1' && (await p.textContent('#btnCgReanalyze')) === 'Analyzing…');
  check('B.115 분석 중 — 단계 줄 2 · 3 · 4 잠금("1 분석"만 버튼) · [3 만들기 →] 잠금 "분석 중…"', (await p.$$eval('#cgSteps button', (e) => e.map((x) => x.textContent))).join() === '1 Analyze' && (await p.getAttribute('#btnCgNext2', 'title')) === 'Analyzing…');
  await recv(p, { type: 'ERROR', op: 'CG_ANALYZE', reqId: an3.reqId, message: 'boom' });
  await p.waitForTimeout(20);
  check('B.106 2단계 실패 → #cgStatus2 오류 상자 · 2단계에 남음', !!(await p.$('#cgStatus2 .ux.danger')) && !(await p.evaluate(() => document.getElementById('cgStep2').hidden)));
  await p.click('#cgStatus2 .retry-btn');
  const an4 = await lastOf('CG_ANALYZE');
  check('B.106 2단계 [다시 시도] → 새 reqId로 snapshot.rootId', an4.reqId !== an3.reqId && an4.nodeId === 'r1');
  const lateBefore = await p.$$eval('#cgBody2 > *', (e) => e.length);
  await recv(p, { type: 'CG_ANALYSIS', reqId: an3.reqId, snapshot: { ...snapshot, nodes: nodes.slice(0, 1) }, analysis: analyzeSnapshot({ ...snapshot, nodes: nodes.slice(0, 1) }) });
  await p.waitForTimeout(20);
  check('B.106 더 새 분석을 보냈으면 옛 답은 버림', (await p.$$eval('#cgBody2 > *', (e) => e.length)) === lateBefore);
  const bad = await nestedCards(p);
  check('B.106 카드 안 카드 없음', bad.length === 0, JSON.stringify(bad));
  // ---------- B.115 2 미리보기(generator.md §3.7 — CG15-D1–D3) — 목록 · 켜기 하나 · 예고 3줄 · 단위 하위 화면(탭) · 잠금 · 다시 분석 ----------
  {
    const n2 = [];
    const a2 = (path, name, type, o = {}) => n2.push({ path, id: 'm' + n2.length, name, type, visible: !o.hidden, size: { w: o.w ?? 100, h: o.h ?? 40 }, ...(type === 'TEXT' ? { text: { characters: name, mixed: false } } : {}), ...(type === 'INSTANCE' ? { instance: { mainKey: o.main, mainName: o.main, remote: false, inSet: false } } : {}), bound: {}, insideInstance: false });
    a2([], 'Components', 'FRAME');
    a2([0], 'Buttons', 'FRAME');
    [['Button / Small / Primary', 80], ['Button / Small / Secondary', 81], ['Button / Large / Primary', 120]].forEach(([nm, w], i) => { a2([0, i], nm, 'FRAME', { w }); a2([0, i, 0], 'Label', 'TEXT'); });
    a2([1], 'Badges', 'FRAME');
    [['Badge / Small', 20], ['Badge / Small', 21], ['Badge / Large', 30]].forEach(([nm, w], i) => { a2([1, i], nm, 'FRAME', { w }); a2([1, i, 0], 'Dot', 'RECTANGLE'); a2([1, i, 1], 'Count', 'TEXT'); });
    a2([2], 'List', 'FRAME');
    ['Row/accent', 'Row/legacy-link', 'Row/family'].forEach((mn, i) => { a2([2, i], 'PillGroup', 'FRAME'); a2([2, i, 0], 'Row', 'INSTANCE', { main: mn }); });
    a2([3], 'Row', 'FRAME');
    a2([3, 0], 'Tag / Small', 'FRAME', { w: 7 }); a2([3, 0, 0], 'Shape', 'ELLIPSE');
    a2([3, 1], 'Chip / Small', 'FRAME', { w: 8 }); a2([3, 1, 0], 'Shape', 'ELLIPSE');
    a2([4], 'Toolbar', 'FRAME');
    a2([4, 0], 'Icon / Close', 'FRAME', { w: 16, h: 16, hidden: true }); a2([4, 0, 0], 'Vector', 'VECTOR', { w: 10, h: 10 });
    const snap2 = { rootId: 'r1', takenAt: 0, nodes: n2, varNames: {} };
    const shot = async (name) => { if (process.env.SHOT_DIR) await p.screenshot({ path: `${process.env.SHOT_DIR}/${name}` }).catch(() => {}); };
    const mapReply = async () => { const r = await lastOf('CG_MAP_READ'); await recv(p, { type: 'CG_MAP_VARS', reqId: r.reqId, vars: [] }); await p.waitForTimeout(30); };
    const reads0 = (await sent(p, 'CG_MAP_READ')).length;
    await recv(p, { type: 'CG_ANALYSIS', reqId: an4.reqId, snapshot: snap2, analysis: analyzeSnapshot(snap2), analysisVersion: 'r1@0' });
    await p.waitForTimeout(30);
    // 줄 글(그림 줄 뺌) · 그림 줄 이름표(B.137 §3.8 ②)
    const list = async () => p.$$eval('#cgBody2 > *', (e) => e.map((x) => { const c = x.cloneNode(true); c.querySelectorAll('.cg-th-row').forEach((t) => t.remove()); return c.textContent; }));
    const row = async (id) => p.$eval(`#cgBody2 [data-key="open:${id}"]`, (x) => { const c = x.cloneNode(true); c.querySelectorAll('.cg-th-row').forEach((t) => t.remove()); return c.textContent; });
    const thumbs = async (id) => p.$$eval(`#cgBody2 [data-key="open:${id}"] .cg-th-row > *`, (e) => e.map((x) => `${x.classList.contains('cg-th-dim') ? '~' : ''}${x.textContent}`).join('|'));
    const cb = (id) => `#cgBody2 input[data-key="cb:${id}"]`;
    const BTN = 'set:0.0|0.1|0.2';
    const BADGE = 'set:1.0|1.1|1.2';
    const PILL = 'set:2.0|2.1|2.2';
    const foot = async () => p.$$eval('#cgFoot2 button', (e) => e.filter((x) => !x.hidden).map((x) => x.textContent).join(','));
    check('B.115 · B.137 분석 끝 → 2 미리보기 목록 · CG_MAP_READ · 머리 · 안내(켠 Set 있음) · 예고 읽는 중 · 포커스 첫 줄 체크 칸',
      (await sent(p, 'CG_MAP_READ')).length === reads0 + 1 && (await p.textContent('#cgSteps')) === '1 Analyze›2 Preview›3 Create›4 Apply'
        && (await list())[0] === 'Frame “Components” · 3 component sets · 11 components' && (await list())[1] === 'Sets that are ready are on. Turn off what you don’t need.'
        && (await row(BTN)).endsWith('Reading variables…') && (await p.evaluate(() => document.activeElement?.dataset?.key)) === `cb:${BTN}`, JSON.stringify(await list()));
    await mapReply();
    let l = await list();
    check('B.137 · B.139 목록 — 추천 켬(Button만) · 켠 Set은 펼침(표 · [Edit]) · 꺼진 검사 실패 줄 "Finish the variants first"(경고) · 꺼진 Components 접힘 · 「더 보기」 닫힘',
      l.join('|') === ['Frame “Components” · 3 component sets · 11 components', 'Sets that are ready are on. Turn off what you don’t need.', 'Component sets · 1 / 3 on',
        '▾Button × 33 variants · 1 missing variant won\'t be createdVariantSizeSmall · LargeVariantTypePrimary · SecondaryTextLabel“Label”No variables to connectEdit',
        'Badge × 3Finish the variants first›', 'PillGroup × 3Finish the variants first›',
        'Components · 0 / 11 on', '▸11 more components (off)', '▸More · 1 can’t combine · analysis details'].join('|')
        && (await p.$eval(cb(BTN), (c) => c.checked)) && !!(await p.$(`#cgBody2 [data-key="open:${BADGE}"] .cg-pv-ln .cg-warn`))
        && (await p.getAttribute(`#cgBody2 [data-key="fold:${BTN}"]`, 'aria-expanded')) === 'true' && !!(await p.$(`#cgBody2 [data-key="edit:${BTN}"]`))
        && (await p.textContent('#cgSum2')) === '1 item · 3 variants' && (await sent(p, 'CG_SAVE_PLAN')).length === 0, JSON.stringify(l));
    await p.click('#cgBody2 [data-key="offMore"]');
    await p.waitForTimeout(30);
    l = await list();
    check('B.139 꺼진 Components 펼침 — 단추 ▾ · 줄 지금 모양 그대로',
      l.join('|') === ['Frame “Components” · 3 component sets · 11 components', 'Sets that are ready are on. Turn off what you don’t need.', 'Component sets · 1 / 3 on',
        '▾Button × 33 variants · 1 missing variant won\'t be createdVariantSizeSmall · LargeVariantTypePrimary · SecondaryTextLabel“Label”No variables to connectEdit',
        'Badge × 3Finish the variants first›', 'PillGroup × 3Finish the variants first›',
        'Components · 0 / 11 on', '▾11 more components (off)', 'ButtonsNo properties · No variables to connect›', 'BadgesText Title · Text Body · Text Body 2 · No variables to connect›', 'ListNo properties · No variables to connect›',
        'PillGroupInside ListBoolean Row · Swap Row 2 · No variables to connect›', 'PillGroupInside ListBoolean Row · Swap Row 2 · No variables to connect›', 'PillGroupInside ListBoolean Row · Swap Row 2 · No variables to connect›',
        'RowNo properties · No variables to connect›', 'Tag / SmallInside Row · Shapes differ from similar framesNo properties · No variables to connect›', 'Chip / SmallInside Row · Shapes differ from similar framesNo properties · No variables to connect›',
        'ToolbarBoolean Icon / Close · No variables to connect›', 'Icon / CloseIcon · Hidden · Inside Toolbar · Can also be a BooleanNo properties · No variables to connect›',
        '▸More · 1 can’t combine · analysis details'].join('|')
        && (await p.$eval(cb(BTN), (c) => c.checked)) && !!(await p.$(`#cgBody2 [data-key="open:${BADGE}"] .cg-pv-ln .cg-warn`))
        && (await p.textContent('#cgSum2')) === '1 item · 3 variants' && (await sent(p, 'CG_SAVE_PLAN')).length === 0, JSON.stringify(l));
    check('B.137 그림 줄 — 켠 Set은 받은 조합 순 · 값 " · "(기본 표시 없음) · 꺼진 축 묶음은 멤버 이름 · 단일은 하나(이름표 없음) · 읽는 중 = 빈 칸',
      (await thumbs(BTN)) === 'Small · Primary|Small · Secondary|Large · Primary' && (await thumbs(PILL)) === 'PillGroup|PillGroup|PillGroup' && (await thumbs('single:4')) === ''
        && (await p.$$(`#cgBody2 [data-key="open:single:4"] .cg-th`)).length === 1 && (await p.$$('#cgBody2 .cg-th-box img')).length === 0, await thumbs(BTN));
    // 그림 찍기(CG_THUMBS) — 보이는 줄만 · 한 번에 12 · 하나씩
    const th1 = (await sent(p, 'CG_THUMBS')).filter((x) => x.ids[0]?.startsWith('m')); // 앞 분석(n…)의 요청은 새 분석에서 버림
    check('B.137 CG_THUMBS — 보이는 줄의 id만 · 12개 이하 · 보낸 답 오기 전 둘째 요청 없음', th1.length === 1 && th1[0].ids.length > 0 && th1[0].ids.length <= 12 && th1[0].ids[0] === 'm2', JSON.stringify(th1.map((x) => x.ids)));
    const PNG1 = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 248, 15, 4, 0, 9, 251, 3, 253, 227, 85, 242, 156, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130];
    if (process.env.SHOT_DIR) { await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(20); }
    await shot('b137-1b-list-loading.png');
    // 그림 — 찍은 화면에서는 칸 크기 그대로 그린 그림(캔버스), 검사만이면 1×1
    await p.evaluate(async ({ reqId, ids, png, nodes, real }) => {
      const draw = async (id) => {
        const n = nodes.find((x) => x.id === id);
        if (!real || !n) return new Uint8Array(png);
        const s = Math.min(192 / n.size.w, 80 / n.size.h, 2);
        const c = new OffscreenCanvas(Math.round(n.size.w * s), Math.round(n.size.h * s));
        const g = c.getContext('2d');
        g.fillStyle = n.name.includes('Secondary') ? '#ffffff' : '#0c8ce9';
        g.strokeStyle = '#c7c7c7';
        g.beginPath(); g.roundRect(1, 1, c.width - 2, c.height - 2, 12); g.fill(); g.stroke();
        g.fillStyle = n.name.includes('Secondary') ? '#1e1e1e' : '#ffffff';
        g.font = `${Math.round(13 * s)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(n.name.split(' / ')[0], c.width / 2, c.height / 2);
        return new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
      };
      const items = [];
      for (const [i, id] of ids.entries()) items.push(i === 1 ? { id } : { id, png: await draw(id) });
      window.dispatchEvent(new MessageEvent('message', { data: { pluginMessage: { type: 'CG_THUMBS_RESULT', reqId, items } } }));
    }, { reqId: th1[0].reqId, ids: th1[0].ids, png: PNG1, nodes: n2, real: !!process.env.SHOT_DIR });
    await p.waitForTimeout(40);
    check('B.137 그림 답 — 받은 칸은 그림 · 못 찍은 칸은 "—" · 다음 묶음 요청(남은 것이 있으면)',
      (await p.$$(`#cgBody2 [data-key="open:${BTN}"] .cg-th-box img`)).length === 2 && (await p.textContent(`#cgBody2 [data-key="open:${BTN}"] .cg-th-none`)) === '—', JSON.stringify({ q: th1.map((x) => [x.reqId, x.ids]), all: (await sent(p, 'CG_THUMBS')).map((x) => [x.reqId, x.ids]), html: await p.$eval(`#cgBody2 [data-key="open:${BTN}"] .cg-th-row`, (x) => x.outerHTML) }));
    if (process.env.SHOT_DIR) { await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(20); }
    await shot('b137-1a-list.png');
    // 옛 B.115 흐름은 모두 끈 상태에서 — Button을 끈다(추천을 끄는 것)
    await p.click(cb(BTN));
    await p.waitForTimeout(30);
    l = await list();
    if (process.env.SHOT_DIR) { await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(20); }
    await shot('b137-1e-list-none-on.png');
    check('B.137 켠 Set을 모두 끄면 안내 "Turn on what to create." 홀로 · 저장', l[1] === 'Turn on what to create.' && l[2] === 'Component sets · 0 / 3 on' && (await sent(p, 'CG_SAVE_PLAN')).length === 1, JSON.stringify(l.slice(0, 3)));
    check('B.115 아래 줄 — 요약 "만들 단위 0 · 조합 0" · [다시 분석] [3 만들기 →](주) · 켠 것 0이면 잠금 "만들 것을 하나 이상 켜세요"',
      (await p.textContent('#cgSum2')) === '0 items · 0 variants' && (await foot()) === 'Refresh,3 Create →' && (await p.$eval('#btnCgNext2', (b) => b.classList.contains('primary')))
        && (await p.getAttribute('#btnCgNext2', 'aria-disabled')) === 'true' && (await p.getAttribute('#btnCgNext2', 'title')) === 'Turn on at least one item', await p.textContent('#cgSum2'));
    check('B.115 구성을 못 정한 줄 — 체크 잠금(aria-disabled) · 툴팁 = 받기 검사 안내', (await p.getAttribute(cb(BADGE), 'aria-disabled')) === 'true' && (await p.getAttribute(cb(BADGE), 'title')) === 'Some frames look the same — pick one for each'
      && (await p.getAttribute(cb(PILL), 'title')) === 'Enter a Variant name' && (await p.getAttribute(cb(BTN), 'aria-disabled')) === null, `${await p.getAttribute(cb(BADGE), 'title')}|${await p.getAttribute(cb(PILL), 'title')}`);
    await shot('b115-1-list.png');
    await p.click(cb(BADGE), { force: true });
    await p.waitForTimeout(20);
    check('B.115 잠긴 체크는 눌러도 그대로 · 저장 없음', !(await p.$eval(cb(BADGE), (c) => c.checked)) && (await sent(p, 'CG_SAVE_PLAN')).length === 1);
    // 켜기 하나(CG15-D3) — 끔 → 받기 + 찾은 조합 전체
    await p.click(cb(BTN));
    await p.click(cb('single:4'));
    await p.waitForTimeout(30);
    l = await list();
    check('B.115 켜기 — Set 켬 = 받기 + 조합 전체 · 단일 켬 · 부분 머리 "켬 1 / 3" · "켬 1 / 11" · 안내에서 "아직 아무것도" 빠짐 · 요약 "만들 단위 2 · 조합 4" · 포커스 그 체크 칸',
      (await p.$eval(cb(BTN), (c) => c.checked)) && l.includes('Component sets · 1 / 3 on') && l.includes('Components · 1 / 11 on') && l[1] === 'Sets that are ready are on. Turn off what you don’t need.'
        && (await p.textContent('#cgSum2')) === '2 items · 4 variants' && (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'cb:single:4', JSON.stringify(l));
    check('B.115 강제 의존 — 안쪽 Icon / Close는 끈 채 "필요 · 하위"(부모 태그 뺌) · 가장 가까운 단위가 바뀌면 예고가 바뀜(Buttons 속성 없음)',
      (await row('single:4.0')).startsWith('Icon / CloseInside another — created with it · Icon · Hidden · Can also be a Boolean') && !(await p.$eval(cb('single:4.0'), (c) => c.checked)) && (await row('single:0')).startsWith('ButtonsNo properties'));
    check('B.115 켜면 [3 만들기 →] 풀림 · 단계 줄 "3 만들기" 버튼', (await p.getAttribute('#btnCgNext2', 'aria-disabled')) === null && !!(await p.$('#cgSteps button >> text=3 Create')));
    await shot('b115-2-list-on.png');
    // 단위 하위 화면 — Set 「구성」
    await openRow(p, `#cgBody2 [data-key="open:${BTN}"]`);
    await p.waitForTimeout(30);
    const tabs = async () => p.$$eval('#cgBody2 [role=tab]', (e) => e.map((x) => `${x.getAttribute('aria-selected') === 'true' ? '*' : ''}${x.textContent}`).join(','));
    const combos = async () => p.$$eval('#cgBody2 .cg-combos .cg-row4', (e) => e.map((x) => { const c = x.querySelector('input'); return `${c.checked ? 'on' : 'off'}${c.disabled ? '!' : ''}:${x.textContent}`; }));
    check('B.115 하위 화면 — 단계 줄 "2 미리보기 › Button × 3" · 예고 띠 3줄 · 탭 「구성」「속성 1」「매핑 0」 · 포커스 지금 탭 · 아래 줄 [‹ 목록으로] [Set으로 만들지 않기](보조)',
      (await p.textContent('#cgSteps')) === '2 Preview›Button × 3' && (await p.$$eval('#cgBody2 .cg-band2 > div', (e) => e.map((x) => x.textContent))).join('|') === 'As a set · Button × 3|Size(2) × Type(2) = 3 variants · default Small / Primary|1 property · No variables to connect'
        && (await tabs()) === '*Variants,Properties 1,Variables 0' && (await p.evaluate(() => document.activeElement?.id)) === 'cgTab-config' && (await foot()) === '‹ Back to list,Don\'t create as set'
        && !(await p.$eval('#btnCgSetOff', (b) => b.classList.contains('primary'))) && (await p.textContent('#cgSum2')) === '', await tabs());
    check('B.115 「구성」 = 옛 3 하위 + "만들 조합 · 3 / 3"(옛 4 하위) · 기본 줄 잠금 툴팁 "…위 멤버 표에서 바꿀 수 있어요" · 빠진 조합 회색',
      (await combos()).join('|') === 'on!:Small / PrimaryButton / Small / Primary · default|on:Small / SecondaryButton / Small / Secondary|on:Large / PrimaryButton / Large / Primary'
        && (await p.textContent('#cgBody2 .cg-combos .cg-sec2')) === 'Variants to create · 3 / 3' && (await p.getAttribute('#cgBody2 .cg-combos .cg-row4 label >> nth=0', 'title')) === 'Default variant can\'t be off — change it above'
        && (await p.textContent('#cgBody2 .cg-combos .cg-line')) === 'Large / Secondary — won\'t create', JSON.stringify(await combos()));
    check('B.137 하위 화면 띠 그림 줄 — 받은 조합 3 · 띠 안 줄바꿈 줄(cg-th-wrap) · 받은 그림은 다시 찍지 않음',
      (await p.$$eval('#cgBody2 .cg-band2 .cg-th-wrap .cg-th-lb', (e) => e.map((x) => x.textContent))).join('|') === 'Small · Primary|Small · Secondary|Large · Primary'
        && (await p.$$('#cgBody2 .cg-band2 .cg-th-box img')).length === 2);
    await shot('b115-3-sub-config.png');
    await shot('b137-2a-sub-variants.png');
    // 켠 동안 고치면 맞을 때마다 받은 값에 반영 — 값 이름
    const saves0 = (await sent(p, 'CG_SAVE_PLAN')).length;
    await (await p.$$('#cgBody2 .cg-ax input'))[4].fill('Main');
    await p.waitForTimeout(30);
    check('B.115 켠 동안 값 이름을 고치면 바로 반영 — 조합 줄 · 예고 띠 · 계획 저장(받은 값 "Main")',
      (await combos())[0].startsWith('on!:Small / Main') && (await p.textContent('#cgBody2 .cg-band2')).includes('default Small / Main')
        && (await sent(p, 'CG_SAVE_PLAN')).length > saves0 && (await lastOf('CG_SAVE_PLAN')).plan.drafts[0].taken.axes[1].values.join() === 'Main,Secondary');
    // 맞지 않으면 받은 값 그대로 · 목록 ⓐ 경고 · [3 만들기 →] 잠금
    await (await p.$$('#cgBody2 .cg-ax input'))[0].fill('');
    await p.waitForTimeout(30);
    check('B.115 축 이름을 비우면 안내 "축 이름을 적어 주세요" · 받은 값 그대로(Size) · 단계 줄 "3 만들기"로 못 감', (await p.textContent('#cgSubMsg')) === 'Enter a Variant name'
      && (await p.textContent('#cgBody2 .cg-band2')).includes('Size(2)') && (await lastOf('CG_SAVE_PLAN')).plan.drafts[0].taken.axes[0].name === 'Size');
    await p.click('#btnCgBack2');
    await p.waitForTimeout(30);
    check('B.115 목록 — 그 줄 ⓐ 끝 " · 구성에서 고칠 것이 있어요"(경고 색) · [3 만들기 →] 잠금 "Set 구성을 고치세요" · 단계 줄 "3 만들기" 버튼 아님 · 포커스 그 줄 체크 칸',
      (await row(BTN)).includes("“Label”No variables to connect · fix the variants") && !!(await p.$(`#cgBody2 [data-key="open:${BTN}"] .cg-warn`))
        && (await p.getAttribute('#btnCgNext2', 'title')) === 'Fix the variants first' && !(await p.$('#cgSteps button >> text=3 Create')) && (await p.evaluate(() => document.activeElement?.dataset?.key)) === `cb:${BTN}`, `${await row(BTN)}|${await p.getAttribute('#btnCgNext2', 'title')}|${!!(await p.$(`#cgBody2 [data-key="open:${BTN}"] .cg-warn`))}`);
    await shot('b115-4-list-fix.png');
    await openRow(p, `#cgBody2 [data-key="open:${BTN}"]`);
    await p.waitForTimeout(30);
    await (await p.$$('#cgBody2 .cg-ax input'))[0].fill('Size');
    await p.waitForTimeout(20);
    // 만들 조합 — 일부만 → 섞임
    await p.click('#cgBody2 input[data-key="combo:1.0"]');
    await p.waitForTimeout(20);
    check('B.115 만들 조합 하나 끄면 "만들 조합 · 2 / 3" · 포커스 그 칸', (await p.textContent('#cgBody2 .cg-combos .cg-sec2')) === 'Variants to create · 2 / 3' && (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'combo:1.0');
    // 탭 이동(← →) — 「속성」 · 「매핑」은 옛 6 · 5 하위
    await p.keyboard.press('Shift+Tab');
    await p.focus('#cgTab-config');
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(30);
    check('B.115 → 키 — 「속성 1」 탭 열림 · 포커스 그 탭 · 옛 6 하위 표(Text · Label) · 아래 줄 [‹ 목록으로]만',
      (await tabs()) === 'Variants,*Properties 1,Variables 0' && (await p.evaluate(() => document.activeElement?.id)) === 'cgTab-props' && (await p.textContent('#cgBody2 .cg-tabpanel')).includes('Label · in Button × 3') && (await foot()) === '‹ Back to list');
    await shot('b115-5-sub-props.png');
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(30);
    check('B.115 → 키 — 「매핑 0」 탭 · Variant마다 부분(옛 5 하위)', (await tabs()) === 'Variants,Properties 1,*Variables 0' && (await p.$$('#cgBody2 .cg-tabpanel .cg-sec2')).length === 2);
    await p.click('#btnCgBack2');
    await p.waitForTimeout(30);
    check('B.115 일부만 고르면 목록 줄 섞임(aria-checked=mixed) · ⓐ "Variant 2 / 3" · 요약 "만들 단위 2 · 조합 3"',
      (await p.getAttribute(cb(BTN), 'aria-checked')) === 'mixed' && (await row(BTN)).startsWith('Button × 32 of 3 variants · 1 missing variant won\'t be createdVariant') && (await thumbs(BTN)) === 'Small · Main|—Small · Secondary|~Large · Main' && (await p.textContent('#cgSum2')) === '2 items · 3 variants', `${await thumbs(BTN)}|${await p.textContent('#cgSum2')}`);
    await openRow(p, `#cgBody2 [data-key="open:${BTN}"]`);
    await p.waitForTimeout(30);
    check('B.115 같은 단위를 다시 열면 마지막 탭(「매핑」)', (await tabs()) === 'Variants,Properties 1,*Variables 0');
    await p.click('#cgTab-config');
    await p.waitForTimeout(20);
    await p.click('#cgBody2 input[data-key="combo:0.1"]');
    await p.waitForTimeout(20);
    await p.click('#cgBody2 input[data-key="combo:0.0"]');
    await p.waitForTimeout(30);
    check('B.115 마지막 조합을 끄면 받지 않음 — "켜면 찾은 조합을 모두 만들어요" · [Set으로 만들기](주) · 포커스 그 버튼',
      (await p.textContent('#cgBody2 .cg-combos')) === 'Turn on to create all found variants' && (await foot()) === '‹ Back to list,Create as set' && (await p.evaluate(() => document.activeElement?.id)) === 'btnCgSetOn'
        && (await lastOf('CG_SAVE_PLAN')).plan.drafts[0].state === 'no');
    await p.click('#btnCgSetOn');
    await p.waitForTimeout(30);
    check('B.115 [Set으로 만들기] → 목록 · 포커스 그 줄 체크 칸 · 켬(찾은 조합 전체)', (await p.evaluate(() => document.activeElement?.dataset?.key)) === `cb:${BTN}` && (await p.$eval(cb(BTN), (c) => c.checked)) && (await row(BTN)).startsWith('Button × 33 variants ·'));
    // 축 없음 묶음 — 「구성」에서 축을 정하고 켜기
    await openRow(p, `#cgBody2 [data-key="open:${PILL}"]`);
    await p.waitForTimeout(30);
    check('B.115 축 없음 묶음 하위 — 탭 「구성」「속성」「매핑」(숫자 없음) · 예고 띠 "구성을 정하면 켤 수 있어요" · [Set으로 만들기] 잠금 "축 이름을 적어 주세요" · 꺼짐 안내',
      (await tabs()) === '*Variants,Properties,Variables' && (await p.$$eval('#cgBody2 .cg-band2 > div', (e) => e.map((x) => x.textContent))).join('|') === 'As a set · PillGroup × 3|Finish the variants first|Properties and variables show once the variants are done' && (await p.$$eval('#cgBody2 .cg-band2 .cg-th-lb', (e) => e.map((x) => x.textContent))).join() === 'PillGroup,PillGroup,PillGroup'
        && (await p.getAttribute('#btnCgSetOn', 'aria-disabled')) === 'true' && (await p.getAttribute('#btnCgSetOn', 'title')) === 'Enter a Variant name' && (await p.textContent('#cgBody2 .cg-combos')) === 'Turn on to create all found variants', `${await tabs()}|${await p.textContent('#cgBody2 .cg-band2')}|${await p.getAttribute('#btnCgSetOn', 'title')}|${await p.textContent('#cgBody2 .cg-combos')}`);
    await shot('b115-6-sub-noaxis.png');
    await p.click('#btnCgSetOn', { force: true });
    await p.waitForTimeout(20);
    check('B.115 잠긴 [Set으로 만들기]는 눌러도 그대로', (await p.textContent('#cgSteps')) === '2 Preview›PillGroup × 3');
    await (await p.$$('#cgBody2 .cg-ax input'))[0].fill('Type');
    await p.waitForTimeout(20);
    check('B.115 축 이름을 적으면 [Set으로 만들기] 풀림 · 예고 띠 "Type(3) = Variant 3"', (await p.getAttribute('#btnCgSetOn', 'aria-disabled')) === null && (await p.textContent('#cgBody2 .cg-band2')).includes('Type(3) = 3 variants · default accent'));
    await p.click('#btnCgSetOn');
    await p.waitForTimeout(30);
    l = await list();
    check('B.115 축 없음 묶음을 켜면 멤버는 단일 부분에서 빠짐 — "단일 Component · 켬 1 / 8" · "Set · 켬 2 / 3"', l.includes('Components · 1 / 8 on') && l.includes('Component sets · 2 / 3 on') && (await p.$eval(cb(PILL), (c) => c.checked)), JSON.stringify(l));
    // 꺼진 단위 — 예고만(체크 · 이름 잠금 + "켜면 고칠 수 있어요")
    await openRow(p, '#cgBody2 [data-key="open:single:1"]');
    await p.waitForTimeout(30);
    check('B.115 꺼진 단일 하위 — 탭 「속성 3」「매핑 0」(구성 없음) · 처음 「속성」 · "켜면 고칠 수 있어요" · 체크 · 이름 잠금 · 아래 줄 [‹ 목록으로]',
      (await tabs()) === '*Properties 3,Variables 0' && (await p.textContent('#cgBody2 .cg-tabpanel .cg-hint')) === 'Turn on to edit' && (await p.$$eval('#cgBody2 .cg-tabpanel input', (e) => e.every((x) => x.disabled)))
        && (await p.textContent('#cgBody2 .cg-band2 > div')) === 'As a component · Badges' && (await foot()) === '‹ Back to list');
    await shot('b115-7-sub-off.png');
    await p.click('#btnCgBack2');
    await p.waitForTimeout(30);
    // 강제 의존 단위 — 끈 채로도 고칠 수 있음
    await openRow(p, '#cgBody2 [data-key="open:single:4.0"]');
    await p.waitForTimeout(30);
    check('B.115 강제 의존 단위 하위 — "켜면 고칠 수 있어요" 없음', !(await p.textContent('#cgBody2 .cg-tabpanel')).includes('Turn on to edit'));
    await p.click('#btnCgBack2');
    await p.waitForTimeout(30);
    // Set으로 만들 수 없는 묶음
    await p.click('#cgBody2 [data-key="more"]'); // 3부분은 「더 보기」 안(B.137)
    await p.waitForTimeout(20);
    if (process.env.SHOT_DIR) { await p.$eval('#cgBody2 [data-key="more"]', (x) => x.scrollIntoView({ block: 'center' })); await shot('b137-1d-list-more-open.png'); }
    await openRow(p, '#cgBody2 [data-key="open:set:3.0|3.1"]');
    await p.waitForTimeout(30);
    check('B.115 Set으로 만들 수 없는 묶음 하위 — 탭 없음 · 안내 "…멤버는 단일 Component 부분에서 켤 수 있어요" · 멤버 · [‹ 목록으로]만 · 포커스 그 버튼',
      !(await p.$('#cgBody2 [role=tab]')) && (await p.textContent('#cgBody2 .cg-hint')) === 'These frames differ too much to combine. Turn them on under Components'
        && (await p.textContent('#cgBody2')).includes('Frames:Tag / Small · Chip / Small') && (await foot()) === '‹ Back to list' && (await p.evaluate(() => document.activeElement?.id)) === 'btnCgBack2', await p.textContent('#cgBody2'));
    await p.click('#btnCgBack2');
    await p.waitForTimeout(30);
    check('B.115 돌아오면 포커스 그 줄', (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'open:set:3.0|3.1');
    // [Set으로 만들지 않기]
    await openRow(p, `#cgBody2 [data-key="open:${PILL}"]`);
    await p.waitForTimeout(30);
    await p.click('#btnCgSetOff');
    await p.waitForTimeout(30);
    check('B.115 [Set으로 만들지 않기] → 목록 · 끔 · 멤버는 단일로 돌아옴(켬 1 / 11) · 포커스 그 줄 체크 칸', !(await p.$eval(cb(PILL), (c) => c.checked)) && (await list()).includes('Components · 1 / 11 on') && (await p.evaluate(() => document.activeElement?.dataset?.key)) === `cb:${PILL}`);
    // 목록 줄 끄기 = 받지 않음
    await p.click(cb(BTN));
    await p.waitForTimeout(30);
    check('B.115 켠 줄을 끄면 받지 않음 · 저장(state no)', !(await p.$eval(cb(BTN), (c) => c.checked)) && (await lastOf('CG_SAVE_PLAN')).plan.drafts[0].state === 'no');
    let bad2 = await nestedCards(p);
    check('B.115 목록 카드 안 카드 없음', bad2.length === 0, JSON.stringify(bad2));
    await openRow(p, `#cgBody2 [data-key="open:${BADGE}"]`);
    await p.waitForTimeout(30);
    bad2 = await nestedCards(p);
    check('B.115 하위 화면 카드 안 카드 없음', bad2.length === 0, JSON.stringify(bad2));
    await p.click('#cgBody2 input[name="cgUse-0"] >> nth=1');
    await p.waitForTimeout(20);
    check('B.115 쓸 멤버를 고르면 [Set으로 만들기] 풀림', (await p.getAttribute('#btnCgSetOn', 'aria-disabled')) === null);
    await p.click('#btnCgSetOn');
    await p.waitForTimeout(30);
    // B.163 CG63-D5 — 2 미리보기 [Refresh]는 정한 것이 있어도 확인 없이 분석 · 실패하면 지금 계획을 다시 저장
    const before = (await sent(p, 'CG_ANALYZE')).length;
    const svBefore = (await sent(p, 'CG_SAVE_PLAN')).length;
    const planNow = (await lastOf('CG_SAVE_PLAN')).plan;
    await p.click('#btnCgReanalyze');
    await p.waitForTimeout(30);
    const anR = await lastOf('CG_ANALYZE');
    check('B.163 [Refresh]는 계획이 추천과 달라도 확인 창 없이 분석(분석한 Frame) · clearPlan 없음',
      !(await p.$('.modal')) && (await sent(p, 'CG_ANALYZE')).length === before + 1 && anR.nodeId === 'r1' && anR.clearPlan === undefined);
    await recv(p, { type: 'ERROR', op: 'CG_ANALYZE', reqId: anR.reqId, message: 'cg.err.save' });
    await p.waitForTimeout(30);
    const svR = await lastOf('CG_SAVE_PLAN');
    check('B.163 [Refresh] 실패 → 지금 계획을 한 번 다시 저장(같은 analysisVersion · 같은 계획) · 목록 그대로',
      (await sent(p, 'CG_SAVE_PLAN')).length === svBefore + 1 && JSON.stringify(svR.plan) === JSON.stringify(planNow) && !!(await p.$('#cgStatus2 .ux.danger')),
      JSON.stringify({ n: (await sent(p, 'CG_SAVE_PLAN')).length - svBefore, same: JSON.stringify(svR.plan) === JSON.stringify(planNow), err: !!(await p.$('#cgStatus2 .ux.danger')) }));
    // 1 분석 [Analyze] 앞 확인은 그대로(B.163 — 2의 [Refresh]와 다름)
    await p.click('#cgSteps button >> text=1 Analyze');
    await p.waitForTimeout(20);
    await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, frame });
    await p.waitForTimeout(20);
    await p.click('#btnCgAnalyze');
    await p.waitForTimeout(30);
    check('B.115 · B.163 정한 것이 있으면 1 분석 [Analyze] 전에 확인 "Refreshing clears what you set in Preview" [Cancel] [Refresh] · 아직 안 보냄',
      (await p.textContent('.modal h3')) === 'Refreshing clears what you set in Preview' && (await p.$$eval('.modal .m-foot button', (e) => e.map((x) => x.textContent))).join() === 'Cancel,Refresh' && (await sent(p, 'CG_ANALYZE')).length === before + 1);
    await p.click('.modal .m-foot button >> text=Cancel');
    await p.waitForTimeout(20);
    check('B.107a [취소] → 보내지 않음', !(await p.$('.modal')) && (await sent(p, 'CG_ANALYZE')).length === before + 1);
    await p.click('#btnCgAnalyze');
    await p.waitForTimeout(20);
    await p.click('.modal .m-foot button.primary');
    await p.waitForTimeout(20);
    const an5 = await lastOf('CG_ANALYZE');
    check('B.107a 확인 → CG_ANALYZE · 분석 중 [Analyze] 잠금', (await sent(p, 'CG_ANALYZE')).length === before + 2 && (await p.getAttribute('#btnCgAnalyze', 'aria-disabled')) === 'true');
    check('B.107b 확인 뒤 분석 → clearPlan: true(분석 전에 계획 기록 지움 — §3.2 ⑧ 2)', an5.clearPlan === true);
    await recv(p, { type: 'CG_ANALYSIS', reqId: an5.reqId, snapshot: snap2, analysis: analyzeSnapshot(snap2), analysisVersion: 'r1@0' });
    await p.waitForTimeout(30);
    await mapReply();
    check('B.115 · B.137 다시 분석하면 계획을 비우고 추천 켬(Button만 · 단일 0 / 11) · 「더 보기」 닫힘', (await list())[1] === 'Sets that are ready are on. Turn off what you don’t need.' && (await list()).includes('Component sets · 1 / 3 on') && (await list()).includes('Components · 0 / 11 on') && (await list()).at(-1) === '▸More · 1 can’t combine · analysis details', JSON.stringify(await list()));
    await p.click('#btnCgReanalyze');
    await p.waitForTimeout(20);
    check('B.107a · B.137 추천 그대로면 확인 없이 바로 분석', !(await p.$('.modal')) && (await sent(p, 'CG_ANALYZE')).length === before + 3);
    check('B.107b CG_ANALYSIS를 받아들인 뒤에는 clearPlan 없음', (await lastOf('CG_ANALYZE')).clearPlan === undefined);
    await recv(p, { type: 'CG_ANALYSIS', reqId: (await lastOf('CG_ANALYZE')).reqId, snapshot: snap2, analysis: analyzeSnapshot(snap2), analysisVersion: 'r1@0' });
    await p.waitForTimeout(30);
  }
  await p.click('#cgSteps button');
  await p.waitForTimeout(20);
  check('B.106 "1 분석" → 1단계 · 포커스 [분석] · CG_PEEK', !(await p.evaluate(() => document.getElementById('cgStep1').hidden)) && (await p.evaluate(() => document.activeElement?.id)) === 'btnCgAnalyze');
  await p.click('#btnToolBack');
  check('B.106 ‹ → 도구 목록 · 포커스 그 줄', !(await p.evaluate(() => document.getElementById('toolList').hidden)) && (await p.evaluate(() => document.activeElement?.dataset?.tool)) === 'component');
  await p.close();
}
{
  // B.137 불러온 계획이 손대지 않은 것이면 그 위에 추천을 켜고 저장(generator.md §3.8 ①(ㄴ))
  const { analyzeSnapshot, initPlan, setAxisName } = await import('../dist/pure.mjs');
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(40);
  const n = [];
  const a = (path, name, type, w = 100) => n.push({ path, id: 'c' + n.length, name, type, visible: true, size: { w, h: 40 }, ...(type === 'TEXT' ? { text: { characters: name, mixed: false } } : {}), bound: {}, insideInstance: false });
  a([], 'Components', 'FRAME');
  a([0], 'Buttons', 'FRAME');
  [['Button / Small / Primary', 80], ['Button / Small / Secondary', 81], ['Button / Large / Primary', 120]].forEach(([nm, w], i) => { a([0, i], nm, 'FRAME', w); a([0, i, 0], 'Label', 'TEXT'); });
  const snap = { rootId: 'r8', takenAt: 3, nodes: n, varNames: {} };
  const analysis = analyzeSnapshot(snap);
  await p.click('[data-tool="component"]');
  await p.waitForTimeout(40);
  const ld = (await sent(p, 'CG_LOAD')).at(-1);
  const named = setAxisName(initPlan(snap, analysis), '0.0|0.1|0.2', 0, 'Scale'); // 이름만 고친 계획(켠 것 없음)
  await recv(p, { type: 'CG_LOADED', reqId: ld.reqId, loaded: { snapshot: snap, analysis, analysisVersion: 'r8@3', plan: named } });
  await p.waitForTimeout(40);
  const sv = (await sent(p, 'CG_SAVE_PLAN')).at(-1);
  check('B.137 켠 것 없는 계획을 불러오면 추천 켬(Button) · 고친 축 이름 유지 · 바로 저장(analysisVersion 그대로) · 「더 보기」 닫힘',
    (await p.$eval('#cgBody2 input[data-key="cb:set:0.0|0.1|0.2"]', (c) => c.checked)) && !!sv && sv.analysisVersion === 'r8@3' && sv.plan.drafts[0].state === 'yes' && sv.plan.drafts[0].axes[0].name.name === 'Scale'
      && (await p.getAttribute('#cgBody2 [data-key="more"]', 'aria-expanded')) === 'false', JSON.stringify(sv?.plan?.drafts?.[0]?.state));
  await p.click('#btnCgReanalyze');
  await p.waitForTimeout(20);
  check('B.137 · B.163 고친 이름이 있어도(새 추천과 다름) 2 미리보기 [Refresh]는 확인 없이 분석', !(await p.$('.modal')) && (await sent(p, 'CG_ANALYZE')).length === 1);
  await p.click('#btnToolBack');
  await p.waitForTimeout(20);
  await p.close();
}
{
  // B.163 2 미리보기 [Refresh]가 고른 Frame을 분석(generator.md §3.12)
  const { analyzeSnapshot } = await import('../dist/pure.mjs');
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(40);
  const lastOf = async (type) => (await sent(p, type)).at(-1);
  const mk = (rootId, rootName) => {
    const n = [];
    const a = (path, name, type, w = 100) => n.push({ path, id: rootId + '-' + n.length, name, type, visible: true, size: { w, h: 40 }, ...(type === 'TEXT' ? { text: { characters: name, mixed: false } } : {}), bound: {}, insideInstance: false });
    a([], rootName, 'FRAME');
    [['Button / Small / Primary', 80], ['Button / Small / Secondary', 81], ['Button / Large / Primary', 120]].forEach(([nm, w], i) => { a([i], nm, 'FRAME', w); a([i, 0], 'Label', 'TEXT'); });
    return { rootId, takenAt: 1, nodes: n, varNames: {} };
  };
  const sA = mk('rA', 'Flightin website');
  const sB = mk('f19', 'Frame 19');
  await p.click('[data-tool="component"]');
  await p.waitForTimeout(40);
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, frame: { id: 'rA', name: 'Flightin website', w: 100, h: 40, layers: 7 } });
  await p.waitForTimeout(20);
  await p.click('#btnCgAnalyze');
  const a1 = await lastOf('CG_ANALYZE');
  const peeks0 = (await sent(p, 'CG_PEEK')).length;
  await recv(p, { type: 'CG_ANALYSIS', reqId: a1.reqId, snapshot: sA, analysis: analyzeSnapshot(sA), analysisVersion: 'rA@1' });
  await p.waitForTimeout(40);
  const note = async () => ((await visible(p, '#cgRefreshNote')) ? await p.textContent('#cgRefreshNote') : null);
  check('B.163 분석 끝 → 2 미리보기에서도 CG_PEEK · 같은 Frame이면 줄 없음', (await sent(p, 'CG_PEEK')).length === peeks0 + 1 && (await note()) === null);
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, frame: { id: 'rA', name: 'Flightin website', w: 100, h: 40, layers: 7 } });
  await p.waitForTimeout(20);
  check('B.163 같은 Frame을 고름 → 줄 없음 · aria-describedby 없음', (await note()) === null && (await p.getAttribute('#btnCgReanalyze', 'aria-describedby')) === null);
  await recv(p, { type: 'SELECTION_STATE', count: 1, scanned: 1, bindable: 0, capped: false });
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, frame: { id: 'f19', name: 'Frame 19', w: 100, h: 40, layers: 7 } });
  await p.waitForTimeout(20);
  const dock = await p.evaluate(() => { const d = document.getElementById('cgDock2'); const cs = getComputedStyle(d); return { pos: cs.position, border: cs.borderTopWidth, radius: cs.borderTopLeftRadius, parentOk: d.contains(document.getElementById('cgStatus2')) }; });
  check('B.163 다른 Frame을 고르면 줄 "Refresh will analyze the selected frame “Frame 19”" · aria-describedby · 목록은 그대로(분석 안 보냄) · 감싸개 sticky · 카드 아님',
    (await note()) === 'Refresh will analyze the selected frame “Frame 19”' && (await p.getAttribute('#btnCgReanalyze', 'aria-describedby')) === 'cgRefreshNote'
      && (await sent(p, 'CG_ANALYZE')).length === 1 && (await p.textContent('#cgBody2')).includes('Flightin website') && dock.pos === 'sticky' && dock.border === '0px' && dock.radius === '0px' && dock.parentOk, JSON.stringify(dock));
  for (const reason of ['none', 'multi', 'notFrame']) {
    await recv(p, { type: 'SELECTION_STATE', count: 1, scanned: 1, bindable: 0, capped: false });
    await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, reason });
    await p.waitForTimeout(20);
    check(`B.163 선택 ${reason} → 줄 없음`, (await note()) === null);
  }
  await recv(p, { type: 'SELECTION_STATE', count: 1, scanned: 1, bindable: 0, capped: false });
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, reason: 'tooMany' });
  await p.waitForTimeout(20);
  check('B.163 너무 큰 Frame → 줄 "The selected frame is too large to analyze · Refresh updates the current analysis"', (await note()) === 'The selected frame is too large to analyze · Refresh updates the current analysis');
  await p.click('#btnCgReanalyze');
  await p.waitForTimeout(20);
  const a2 = await lastOf('CG_ANALYZE');
  check('B.163 너무 큼 → [Refresh]는 지금 분석(rootId) · 분석 중 줄 숨김', a2.nodeId === 'rA' && (await note()) === null);
  await recv(p, { type: 'CG_ANALYSIS', reqId: a2.reqId, snapshot: sA, analysis: analyzeSnapshot(sA), analysisVersion: 'rA@1' });
  await p.waitForTimeout(30);
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, frame: { id: 'f19', name: 'Frame 19', w: 100, h: 40, layers: 7 } });
  await p.waitForTimeout(20);
  // 하위 화면에서는 줄 숨김
  await p.click('#cgBody2 [data-key="more"]');
  await p.waitForTimeout(20);
  await p.click('#cgBody2 [data-key="open:detail"]');
  await p.waitForTimeout(30);
  check('B.163 하위 화면 → 줄 숨김', (await note()) === null);
  await p.click('#btnCgBack2');
  await p.waitForTimeout(20);
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, frame: { id: 'f19', name: 'Frame 19', w: 100, h: 40, layers: 7 } });
  await p.waitForTimeout(20);
  check('B.163 목록으로 돌아오면 CG_PEEK · 줄 다시 보임', (await note()) === 'Refresh will analyze the selected frame “Frame 19”');
  await p.click('#btnCgReanalyze');
  await p.waitForTimeout(20);
  const a3 = await lastOf('CG_ANALYZE');
  check('B.163 [Refresh] → 고른 Frame(f19)에 CG_ANALYZE · 확인 창 없음 · "Analyzing…" · 줄 숨김', a3.nodeId === 'f19' && !(await p.$('.modal')) && (await p.textContent('#btnCgReanalyze')) === 'Analyzing…' && (await note()) === null);
  await recv(p, { type: 'ERROR', op: 'CG_ANALYZE', reqId: a3.reqId, message: 'cg.err.gone' });
  await p.waitForTimeout(30);
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, reason: 'none' });
  await p.waitForTimeout(20);
  await p.click('#cgStatus2 .retry-btn');
  await p.waitForTimeout(20);
  const a4 = await lastOf('CG_ANALYZE');
  check('B.163 다른 Frame 분석 실패 → 목록 그대로 · [Try again]은 실패한 Frame(f19) 그대로(선택이 바뀌어도)', a4.nodeId === 'f19' && a4.reqId !== a3.reqId && (await p.textContent('#cgBody2')).includes('Flightin website'));
  await recv(p, { type: 'CG_ANALYSIS', reqId: a4.reqId, snapshot: sB, analysis: analyzeSnapshot(sB), analysisVersion: 'f19@1' });
  await p.waitForTimeout(40);
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, frame: { id: 'f19', name: 'Frame 19', w: 100, h: 40, layers: 7 } });
  await p.waitForTimeout(20);
  check('B.163 성공 → 머리 Frame “Frame 19” · 줄 사라짐', (await p.textContent('#cgBody2')).includes('Frame “Frame 19”') && (await note()) === null);
  const bad = await nestedCards(p);
  check('B.163 카드 안 카드 없음', bad.length === 0, JSON.stringify(bad));
  await p.close();
}
{
  // B.107b 저장 · 복구(docs/component-system/generator.md §3.2 ⑧) — 불러오기 · 불러옴 띠 · 계획 저장 · 계획 저장 실패
  const { analyzeSnapshot, initPlan, takeDraft } = await import('../dist/pure.mjs');
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(40);
  const lastOf = async (type) => (await sent(p, type)).at(-1);
  const n = [];
  const a = (path, name, type, w = 100) => n.push({ path, id: 'b' + n.length, name, type, visible: true, size: { w, h: 40 }, ...(type === 'TEXT' ? { text: { characters: name, mixed: false } } : {}), bound: {}, insideInstance: false });
  a([], 'Components', 'FRAME');
  a([0], 'Buttons', 'FRAME');
  [['Button / Small / Primary', 80], ['Button / Small / Secondary', 81], ['Button / Large / Primary', 120]].forEach(([nm, w], i) => { a([0, i], nm, 'FRAME', w); a([0, i, 0], 'Label', 'TEXT'); });
  const snap = { rootId: 'r9', takenAt: 7, nodes: n, varNames: {} };
  const analysis = analyzeSnapshot(snap);
  await p.click('[data-tool="component"]');
  await p.waitForTimeout(40);
  const ld = await lastOf('CG_LOAD');
  check('B.107b 들어오면 CG_LOAD 한 번(조용한 읽기)', !!ld && (await sent(p, 'CG_LOAD')).length === 1);
  // 옛 계획 — 받았지만 4 범위에서 고르지 않은 묶음(받음 · 만들 조합 0)
  const oldPlan = takeDraft(initPlan(snap, analysis), '0.0|0.1|0.2');
  await recv(p, { type: 'CG_LOADED', reqId: ld.reqId, loaded: { snapshot: snap, analysis, analysisVersion: 'r9@7', plan: oldPlan } });
  await p.waitForTimeout(40);
  check('B.107b · B.115 불러오면 2 미리보기 목록 · #cgStatus2 회색 띠 "이전에 분석한 결과를 불러왔어요" · CG_MAP_READ · 포커스 첫 줄 체크 칸',
    !(await p.evaluate(() => document.getElementById('cgStep2').hidden)) && (await p.textContent('#cgStatus2')) === 'Loaded the earlier analysis'
      && (await p.getAttribute('#cgStatus2', 'class')) === 'status info' && (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'cb:set:0.0|0.1|0.2' && !!(await lastOf('CG_MAP_READ')));
  check('B.115 옛 계획의 받았지만 고르지 않은 묶음 = 끔(메모리 정리 · 저장 없음)', !(await p.$eval('#cgBody2 input[data-key="cb:set:0.0|0.1|0.2"]', (c) => c.checked)) && (await sent(p, 'CG_SAVE_PLAN')).length === 0);
  await p.click('#btnToolBack');
  await p.click('[data-tool="component"]');
  await p.waitForTimeout(30);
  check('B.107b 다시 들어와도 CG_LOAD를 다시 보내지 않음 · 띠 그대로', (await sent(p, 'CG_LOAD')).length === 1 && (await p.textContent('#cgStatus2')) === 'Loaded the earlier analysis');
  await openRow(p, '#cgBody2 [data-key="open:set:0.0|0.1|0.2"]');
  await p.waitForTimeout(30);
  check('B.107b · B.115 하위 화면에 들어가면 띠를 지움 · 아직 계획 저장 없음', (await p.textContent('#cgStatus2')) === '' && (await sent(p, 'CG_SAVE_PLAN')).length === 0);
  await p.click('#btnCgBack2');
  await p.waitForTimeout(30);
  await p.click('#cgBody2 input[data-key="cb:set:0.0|0.1|0.2"]');
  await p.waitForTimeout(30);
  const sv = await lastOf('CG_SAVE_PLAN');
  check('B.107b · B.115 줄 켜기 → CG_SAVE_PLAN{rootId, analysisVersion, plan(받음 · 다시 받아 버전 2 · 조합 전체)}', !!sv && sv.rootId === 'r9' && sv.analysisVersion === 'r9@7' && sv.plan.version === 2 && sv.plan.drafts[0].state === 'yes' && sv.plan.pickSets['0.0|0.1|0.2'].length === 3);
  await recv(p, { type: 'ERROR', op: 'CG_SAVE_PLAN', reqId: sv.reqId, message: 'cg.err.planSave' });
  await p.waitForTimeout(30);
  const st3 = await p.textContent('#cgStatus2');
  check('B.107b 계획 저장 실패 → #cgStatus2 "정한 것을 저장하지 못했어요" + 다음 할 일 · [다시 시도]만 주 버튼(C-D14) · 켬 그대로',
    st3.includes('Couldn\'t save your choices') && st3.includes('May be lost when the plugin closes — press “Try again”') && !st3.includes('on the canvas')
      && !(await p.$eval('#btnCgNext2', (b) => b.classList.contains('primary'))) && (await p.$eval('#cgBody2 input[data-key="cb:set:0.0|0.1|0.2"]', (c) => c.checked)), st3);
  await p.click('#cgStatus2 button >> text=Try again');
  await p.waitForTimeout(30);
  const sv2 = await lastOf('CG_SAVE_PLAN');
  check('B.107b [다시 시도] → 지금 계획을 다시 저장', sv2.reqId !== sv.reqId && sv2.plan.drafts[0].state === 'yes');
  await recv(p, { type: 'CG_PLAN_SAVED', reqId: sv2.reqId });
  await p.waitForTimeout(30);
  check('B.107b 저장 성공 → 오류 상자 지움 · 주 버튼 되돌림', (await p.textContent('#cgStatus2')) === '' && (await p.$eval('#btnCgNext2', (b) => b.classList.contains('primary'))));
  // 추천(Button만 켬)과 다르게 — 단일 하나를 더 켠다(B.137: 추천 그대로면 확인 없음)
  if (await p.$('#cgBody2 [data-key="offMore"][aria-expanded="false"]')) { await p.click('#cgBody2 [data-key="offMore"]'); await p.waitForTimeout(30); } // B.139 꺼진 Components 펼침
  await p.click('#cgBody2 input[data-key^="cb:single:"] >> nth=0');
  await p.waitForTimeout(30);
  // 1 분석 [Analyze] 확인(B.163 — 확인은 1에만) → 실패 → 2로 돌아와 [Refresh]: 지우기 남음이 켜져 있으면 clearPlan
  await p.click('#cgSteps button >> text=1 Analyze');
  await p.waitForTimeout(20);
  await recv(p, { type: 'CG_PEEK_RESULT', reqId: (await lastOf('CG_PEEK')).reqId, frame: { id: 'r9', name: 'Components', w: 100, h: 40, layers: 8 } });
  await p.waitForTimeout(20);
  await p.click('#btnCgAnalyze');
  await p.waitForTimeout(20);
  await p.click('.modal .m-foot button.primary');
  await p.waitForTimeout(20);
  const an0 = await lastOf('CG_ANALYZE');
  check('B.107b 다시 분석 확인 → clearPlan · 계획 비움은 따로 저장 요청 없음', an0.clearPlan === true && (await sent(p, 'CG_SAVE_PLAN')).length === 3);
  await recv(p, { type: 'ERROR', op: 'CG_ANALYZE', reqId: an0.reqId, message: 'boom' });
  await p.waitForTimeout(20);
  await p.click('#cgSteps button >> text=2 Preview');
  await p.waitForTimeout(30);
  await p.click('#btnCgReanalyze');
  await p.waitForTimeout(20);
  const an = await lastOf('CG_ANALYZE');
  check('B.163 지우기 남음 동안 2 [Refresh]에도 clearPlan(확인 창 없음)', an.clearPlan === true && an.nodeId === 'r9' && !(await p.$('.modal')));
  await recv(p, { type: 'ERROR', op: 'CG_ANALYZE', reqId: an.reqId, message: 'cg.err.save' });
  await p.waitForTimeout(30);
  const st2 = await p.textContent('#cgStatus2');
  check('B.107b 분석 저장 실패 → 2단계에 남음 · "분석 결과를 저장하지 못했어요" / "[다시 시도]를 눌러 보세요"(Frame 다시 고르기 안내 아님)',
    !(await p.evaluate(() => document.getElementById('cgStep2').hidden)) && st2.includes('Couldn\'t save the analysis') && st2.includes('Press “Try again”') && !st2.includes('on the canvas'), st2);
  await p.click('#cgStatus2 button >> text=Try again');
  await p.waitForTimeout(20);
  check('B.107b 지우기 남음 동안 [다시 시도]에도 clearPlan', (await lastOf('CG_ANALYZE')).clearPlan === true);
  await p.close();
}
{
  // B.108 7단계 만들기(docs/component-system/generator.md §3.3 — CG8-D1–D6 · Q1–Q6 A) — 승인 · 강제 의존 · Toast · 진행 · 취소 · 결과 · 지우기 · 복구
  const { analyzeSnapshot, initPlan } = await import('../dist/pure.mjs');
  const p = await open(560, 'select');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(40);
  const lastOf = async (type) => (await sent(p, type)).at(-1);
  const shot = async (name) => { if (process.env.SHOT_DIR) await p.screenshot({ path: `${process.env.SHOT_DIR}/${name}` }).catch(() => {}); };
  const n = [];
  const a = (path, name, type) => n.push({ path, id: 'g' + n.length, name, type, visible: true, size: { w: 100, h: 40 }, ...(type === 'TEXT' ? { text: { characters: name, mixed: false } } : {}), bound: {}, insideInstance: false });
  a([], 'Screen', 'FRAME');
  a([0], 'Card / Main', 'FRAME'); a([0, 0], 'Icon / Close', 'FRAME'); a([0, 0, 0], 'Glyph', 'VECTOR'); a([0, 1], 'Title', 'TEXT');
  a([1], 'Panel / Main', 'FRAME'); a([1, 0], 'Icon / Star', 'FRAME'); a([1, 0, 0], 'Glyph', 'VECTOR');
  const snap = { rootId: 'r8', takenAt: 3, nodes: n, varNames: {} };
  const analysis = analyzeSnapshot(snap);
  await p.click('[data-tool="component"]');
  await p.waitForTimeout(40);
  const scan0 = await lastOf('CG_GEN_SCAN');
  check('B.108 들어오면 CG_GEN_SCAN(끝나지 않은 생성 찾기 — §3.3 ⑥)', !!scan0);
  await recv(p, { type: 'CG_GEN_RECOVERY', reqId: scan0.reqId, rows: [] });
  const ld = await lastOf('CG_LOAD');
  await recv(p, { type: 'CG_LOADED', reqId: ld.reqId, loaded: { snapshot: snap, analysis, analysisVersion: 'r8@3', plan: { ...initPlan(snap, analysis), pickSingles: ['0'] } } });
  await p.waitForTimeout(40);
  check('B.108 복구 줄 없으면 띠 숨김 · 고른 것이 있으면 "3 만들기" 버튼', (await p.$eval('#cgRecover', (x) => x.hidden)) && !!(await p.$('#cgSteps button >> text=3 Create')));
  const mapReply = async (vars = []) => { const r = await lastOf('CG_MAP_READ'); await recv(p, { type: 'CG_MAP_VARS', reqId: r.reqId, vars }); await p.waitForTimeout(30); };
  check('B.115 불러오면 2 미리보기 목록 · CG_MAP_READ · Card 켜짐 · 안쪽 Icon "필요 · 하위"(끈 채) · 예고 "속성 Text Label"(④-N — 레이어 이름 = 글) · 요약 "만들 단위 1 · 조합 1"',
    !!(await lastOf('CG_MAP_READ')) && (await p.$eval('#cgBody2 input[data-key="cb:single:0"]', (c) => c.checked)) && !(await p.$eval('#cgBody2 input[data-key="cb:single:0.0"]', (c) => c.checked))
      && (await p.textContent('#cgBody2 [data-key="open:single:0.0"]')).includes('Inside another — created with it') && (await p.textContent('#cgBody2 [data-key="open:single:0"]')).includes('Text Label')
      && (await p.textContent('#cgSum2')) === '1 item · 1 variant', await p.textContent('#cgBody2'));
  await mapReply();
  await p.click('#btnCgNext2');
  await p.waitForTimeout(30);
  await mapReply();
  const rows7 = async () => p.$$eval('#cgBody7 .cg-row4', (e) => e.map((x) => { const c = x.querySelector('input'); return `${c ? (c.checked ? 'on' : 'off') : '-'}:${x.textContent}`; }));
  let r7 = await rows7();
  check('B.108 · B.115 [3 만들기 →] → 3 만들기 · 고른 Card 켜짐 · 안쪽 Icon 강제 의존 꼬리 "필요 · 하위"(켜짐) · 요약 "만들 단위 2개 · 조합 2개" · [‹ 2 미리보기] [만들기] · 포커스 첫 체크 칸',
    !(await p.$eval('#cgStep7', (x) => x.hidden)) && r7.join('|') === 'on:Card / Main|on:Icon / CloseInside another — created with it' && (await p.textContent('#cgBody7')).includes('2 items · 2 variants to create')
      && (await p.textContent('#btnCgBack7')) === '‹ 2 Preview' && (await p.textContent('#btnCgNext7')) === 'Create' && (await p.getAttribute('#btnCgNext7', 'aria-disabled')) !== 'true'
      && (await p.evaluate(() => document.activeElement?.dataset?.key)) === 'single:0', JSON.stringify(r7));
  await shot('b108-1-approve.png');
  await p.click('#cgBody7 input[data-key="single:0.0"]');
  await p.waitForTimeout(40);
  check('B.108 켠 부모의 자식은 못 끔 — Toast "하위 컴포넌트가 필요해요" · 그대로 켜짐(2회차 A)', (await toastText(p)).includes('It’s inside another — it has to be created too') && (await rows7())[1].startsWith('on:'), await toastText(p));
  await shot('b108-2-toast.png');
  await p.click('#cgBody7 input[data-key="single:0"]');
  await p.click('#cgBody7 input[data-key="single:0.0"]');
  await p.waitForTimeout(30);
  check('B.108 모두 끄면 [만들기] 잠금(툴팁 "만들 단위를 하나 이상 켜세요") · 요약 0', (await p.getAttribute('#btnCgNext7', 'aria-disabled')) === 'true' && (await p.getAttribute('#btnCgNext7', 'title')) === 'Turn on at least one item' && (await p.textContent('#cgBody7')).includes('0 items · 0 variants to create'), `${await p.getAttribute('#btnCgNext7', 'title')}|${await p.textContent('#cgBody7')}`);
  await p.click('#cgBody7 input[data-key="single:0"]');
  await p.waitForTimeout(30);
  check('B.108 부모를 다시 켜면 자식도 켜짐(전이 닫힘)', (await rows7()).every((x) => x.startsWith('on:')));
  let bad = await nestedCards(p);
  check('B.108 7단계 카드 안 카드 없음', bad.length === 0, JSON.stringify(bad));
  await p.click('#btnCgNext7');
  await p.waitForTimeout(30);
  const gen = await lastOf('CG_GENERATE');
  check('B.108 [만들기] → CG_GENERATE{rootId · approval 모두 approved · 강제 의존을 units에 · names}',
    !!gen && gen.rootId === 'r8' && gen.plan.analysisVersion === 'r8@3' && gen.plan.approval.map((x) => `${x.unitId}:${x.state}`).join() === 'single:0:approved,single:0.0:approved'
      && gen.plan.units.find((u) => u.id === 'single:0').dependsOn.join() === 'single:0.0' && gen.names['single:0.0'] === 'Icon / Close', JSON.stringify(gen?.plan?.approval));
  await recv(p, { type: 'CG_GEN_PROGRESS', reqId: gen.reqId, runId: 'run1', i: 1, n: 2, name: 'Icon / Close' });
  await p.waitForTimeout(30);
  check('B.108 진행 — "Icon / Close 만드는 중" · 1/2 · [취소]만 · 포커스 [취소] · 단계 줄 버튼 잠금',
    (await p.textContent('#cgBody7 .cg-prog-n')) === 'Creating Icon / Close' && (await p.textContent('#cgBody7 .cg-prog-c')) === '1/2' && (await p.textContent('#btnCgNext7')) === 'Cancel'
      && (await p.$eval('#btnCgBack7', (b) => b.hidden)) && (await p.evaluate(() => document.activeElement?.id)) === 'btnCgNext7' && (await p.$$('#cgSteps button')).length === 0);
  await shot('b108-3-running.png');
  await p.click('#btnCgNext7');
  await p.waitForTimeout(30);
  check('B.108 [취소] → CG_GEN_CANCEL · "멈추는 중…" · [취소] 잠금', !!(await lastOf('CG_GEN_CANCEL')) && (await p.textContent('#cgBody7 .cg-prog-n')) === 'Stopping…' && (await p.getAttribute('#btnCgNext7', 'aria-disabled')) === 'true');
  await recv(p, { type: 'CG_GEN_STOPPED', reqId: gen.reqId, runId: 'run1' });
  await p.waitForTimeout(30);
  check('B.108 멈추면 묻기 "이번 결과를 남길까요?" [모두 되돌리기] [남기기]', (await p.textContent('.modal h3')) === 'Keep what was created?' && (await p.$$eval('.modal .m-foot button', (e) => e.map((x) => x.textContent))).join() === 'Undo all,Keep');
  await shot('b108-4-cancel-ask.png');
  await p.click('.modal .m-foot button >> text=Keep');
  await p.waitForTimeout(30);
  check('B.108 [남기기] → CG_GEN_DECIDE{keep: true}', (await lastOf('CG_GEN_DECIDE'))?.keep === true);
  await recv(p, { type: 'CG_GEN_RESULT', reqId: gen.reqId, runId: 'run1', kind: 'result', form: 'partial', ok: 1, cancel: 1, fail: 1, lines: [{ name: 'Bar / Main', kind: 'fail', reason: 'verify' }, { name: 'Card / Main', kind: 'cancel', reason: 'cancelNone' }, { name: 'Icon / Close', kind: 'ok' }], deletable: true, left: [], varChanged: true });
  await p.waitForTimeout(30);
  check('B.112 결과 — 실패 줄 "Bar / Main — 만든 뒤 확인이 맞지 않아요"(verify) · 경고 줄 "실행 중 변수가 바뀌었어요"는 머리 줄 바로 아래 · 결과 줄 위(CG12-D2 · D3)',
    (await p.$$eval('#cgBody7 .cg-res > div, #cgBody7 > div', (e) => e.map((x) => x.className))).filter((c) => /cg-res-(h|warn|ln)/.test(c)).slice(0, 3).join() === 'cg-res-h,cg-res-warn,cg-res-ln'
      && (await p.textContent('#cgBody7 .cg-res-warn')) === 'Variables changed during the run');
  check('B.108 · B.114 · B.111 결과 — "일부만 만들었어요 · 성공 1 · 취소 1 · 실패 1"(0 칸 뺌) · 줄 실패 → 취소 → 성공 · [이번 생성 지우기] [처음으로](보조) [4 적용 →](주) · 포커스 [4 적용 →]',
    (await p.textContent('#cgBody7 .cg-res-h')) === 'Only some were created · 1 done · 1 canceled · 1 failed' && (await p.$$eval('#cgBody7 .cg-res-ln', (e) => e.map((x) => x.textContent))).join('|') === 'Bar / Main — Check after creating didn\'t match|Card / Main — Canceled, not created|Icon / Close — Created'
      && (await p.textContent('#btnCgBack7')) === 'Delete this run' && (await p.textContent('#btnCgNext7')) === 'Start over' && (await p.$eval('#btnCgNext7', (b) => !b.classList.contains('primary')))
      && (await p.textContent('#btnCgGo7')) === '4 Apply →' && (await p.$eval('#btnCgGo7', (b) => !b.hidden && b.classList.contains('primary'))) && (await p.evaluate(() => document.activeElement?.id)) === 'btnCgGo7');
  await shot('b108-5-result.png');
  {
    // B.111 8단계 적용(docs/component-system/generator.md §3.6 — CG11-D1–D5 · Q1–Q5)
    check('B.111 단계 줄 — 7단계 결과(성공 ≥ 1)면 "4 적용" 버튼', !!(await p.$('#cgSteps button >> text=4 Apply')));
    await p.click('#btnCgGo7');
    await p.waitForTimeout(30);
    const ck0 = await lastOf('CG_APPLY_CHECK');
    check('B.111 [4 적용 →] → 8단계 · CG_APPLY_CHECK{generationRunId, seed: true} · "대상을 확인하는 중…" · [적용] 잠금 · [‹ 3 만들기]',
      ck0?.generationRunId === 'run1' && ck0.seed === true && !(await p.$eval('#cgStep8', (x) => x.hidden)) && (await p.textContent('#cgBody8')).includes('Checking targets…')
        && (await p.getAttribute('#btnCgNext8', 'aria-disabled')) === 'true' && (await p.textContent('#btnCgBack8')) === '‹ 3 Create' && (await p.textContent('#btnCgNext8')) === 'Apply');
    const opt = (unitId, label, own = false) => ({ unitId, combo: '', label, isDefault: true, own });
    await recv(p, { type: 'CG_APPLY_CHECKED', reqId: ck0.reqId, checks: [], seed: [
      { nodeId: 'n1', name: 'Bar / Main', anc: [], unitId: 'single:0', combo: '', label: 'Bar / Main', ex: null, options: [opt('single:0', 'Bar / Main', true)] },
      { nodeId: 'n2', name: 'Button / Small', anc: ['n1'], unitId: 'set:b', combo: '0', label: 'Button · Size=Small', ex: null, options: [{ unitId: 'set:b', combo: '0', label: 'Button · Size=Small', isDefault: true, own: true }] },
      { nodeId: 'n3', name: 'Icon / Star', anc: [], unitId: 'single:1', combo: '', label: 'Icon / Star', ex: 'locked', options: [] },
    ] });
    await p.waitForTimeout(30);
    const rows8 = async () => p.$$eval('#cgBody8 .cg-row4', (e) => e.map((x) => x.textContent));
    let r8 = await rows8();
    check('B.111 목록 — 안내 · 방식 선택/수동 · 머리 "켬 1 · 제외 2" · 생성 원본 켬 · 안쪽 "Bar / Main 안이라 함께 바뀌어요" · 제외 줄 "—" · [선택에서 넣기] · 안내 · 포커스 첫 체크',
      (await p.textContent('#cgBody8 .cg-hint')) === 'Choose targets. Originals are hidden and instances placed.' && (await p.textContent('#cgBody8 .cg-apply-mode')) === 'MethodSelectionManual'
        && (await p.textContent('#cgBody8 .cg-sec')) === 'Targets · 1 on · 2 left out'
        && r8.join('|') === 'Bar / MainCreated from · Bar / Main›|— Button / SmallLeft out · Inside Bar / Main, changes with it|— Icon / StarLeft out · Locked'
        && (await p.textContent('#btnCgAdd8')) === 'Add selection' && (await p.textContent('#cgBody8')).includes('After applying, “Restore originals” in the result undoes it')
        && (await p.evaluate(() => document.activeElement?.getAttribute('data-key'))) === 'n1' && (await p.getAttribute('#btnCgNext8', 'aria-disabled')) === null, JSON.stringify(r8));
    await shot('b111-1-list.png');
    await p.click('#cgBody8 input[data-key="n1"]');
    await p.waitForTimeout(30);
    r8 = await rows8();
    check('B.111 상위를 끄면 안쪽 줄이 켤 수 있는 줄로(켬) · 머리 "켬 1 · 제외 1"', (await p.textContent('#cgBody8 .cg-sec')) === 'Targets · 1 on · 1 left out' && r8[1] === 'Button / SmallCreated from · Button · Size=Small›', JSON.stringify(r8));
    await p.click('#cgBody8 input[data-key="n1"]');
    await p.waitForTimeout(30);
    await p.click('#cgBody8 input[name="cgApplyMode"] >> nth=1');
    await p.waitForTimeout(30);
    check('B.111 방식 수동 → 넣기 버튼만 [대상 추가] · 목록 그대로', (await p.textContent('#btnCgAdd8')) === 'Add target' && (await rows8()).length === 3);
    await p.click('#btnCgAdd8');
    await p.waitForTimeout(30);
    const pk = await lastOf('CG_APPLY_PICK');
    check('B.111 [대상 추가] → CG_APPLY_PICK{one: true}', pk?.one === true);
    await recv(p, { type: 'CG_APPLY_PICKED', reqId: pk.reqId, one: true, checks: [{ nodeId: 'n4', name: 'Card / Default', anc: [], unitId: null, combo: null, label: '', ex: 'noMatch', options: [opt('single:0', 'Bar / Main'), opt('single:1', 'Icon / Star')] }] });
    await p.waitForTimeout(30);
    check('B.111 하위 화면 — 단계 줄 "4 적용 › Card / Default" · 안내 · 라디오 2 · [‹ 4 적용] · [넣기] 잠금',
      (await p.textContent('#cgSteps')) === '4 Apply›Card / Default' && (await p.textContent('#cgBody8 .cg-hint')) === 'Choose the component for this target' && (await p.$$('#cgBody8 input[type="radio"]')).length === 2
        && (await p.textContent('#btnCgBack8')) === '‹ 4 Apply' && (await p.textContent('#btnCgNext8')) === 'Add' && (await p.getAttribute('#btnCgNext8', 'aria-disabled')) === 'true');
    await p.click('#cgBody8 input[type="radio"] >> nth=0');
    await p.waitForTimeout(30);
    await shot('b111-2-sub.png');
    await p.click('#btnCgNext8');
    await p.waitForTimeout(30);
    const ck1 = await lastOf('CG_APPLY_CHECK');
    r8 = await rows8();
    check('B.111 [넣기] → 목록 · 줄 "수동 · Bar / Main"(켬 — Q1 A) · 다시 검사(seed 없음)', ck1.reqId !== ck0.reqId && ck1.seed === false && ck1.targets.at(-1).unitId === 'single:0');
    await recv(p, { type: 'CG_APPLY_CHECKED', reqId: ck1.reqId, seed: [], checks: [{ nodeId: 'n4', name: 'Card / Default', anc: [], unitId: 'single:0', combo: '', label: 'Bar / Main', ex: null, options: [opt('single:0', 'Bar / Main')] }] });
    await p.waitForTimeout(30);
    r8 = await rows8();
    check('B.111 검사 뒤 머리 "켬 2 · 제외 2" · 넣은 줄 꼬리', (await p.textContent('#cgBody8 .cg-sec')) === 'Targets · 2 on · 2 left out' && r8.at(-1) === 'Card / DefaultManual · Bar / Main›', JSON.stringify(r8));
    await p.click('#btnCgNext8');
    await p.waitForTimeout(30);
    const run = await lastOf('CG_APPLY_RUN');
    check('B.111 [적용] → CG_APPLY_RUN{켠 줄만 · 확인 창 없음}', run?.generationRunId === 'run1' && run.targets.map((x) => x.nodeId).join() === 'n1,n4' && !(await p.$('.modal h3')));
    await recv(p, { type: 'CG_APPLY_PROGRESS', reqId: run.reqId, i: 1, n: 2, name: 'Bar / Main' });
    await p.waitForTimeout(30);
    check('B.111 진행 — "Bar / Main · 1/2" · [취소] · 포커스 [취소] · 단계 줄 잠금',
      (await p.textContent('#cgBody8 .cg-prog-n')) === 'Bar / Main · 1/2' && (await p.textContent('#btnCgNext8')) === 'Cancel' && (await p.$eval('#btnCgBack8', (b) => b.hidden)) && (await p.$$('#cgSteps button')).length === 0);
    await shot('b111-3-running.png');
    await recv(p, { type: 'CG_APPLY_RESULT', reqId: run.reqId, applyRunId: 'a1', form: 'partial', ok: 1, cancel: 0, fail: 1, lines: [{ name: 'Card / Default', kind: 'fail', reason: 'restored' }, { name: 'Bar / Main', kind: 'ok' }], revertable: 1 });
    await p.waitForTimeout(30);
    check('B.111 결과 — "일부만 적용했어요 · 성공 1 · 실패 1" · 줄 실패 → 성공 · [원본 되돌리기] [목록으로] [처음으로] · 포커스 [처음으로]',
      (await p.textContent('#cgBody8 .cg-res-h')) === 'Only some were applied · 1 done · 1 failed' && (await p.$$eval('#cgBody8 .cg-res-ln', (e) => e.map((x) => x.textContent))).join('|') === 'Card / Default — Couldn\'t apply, original shown again|Bar / Main — Applied'
        && (await p.textContent('#btnCgBack8')) === 'Restore originals' && (await p.textContent('#btnCgMid8')) === 'Back to list' && (await p.textContent('#btnCgNext8')) === 'Start over' && (await p.evaluate(() => document.activeElement?.id)) === 'btnCgNext8');
    await shot('b111-4-result.png');
    await p.click('#cgSteps button >> text=3 Create');
    await p.waitForTimeout(30);
    await p.click('#btnCgNext7');
    await p.waitForTimeout(30);
    check('B.111 7단계 [처음으로] — 되돌릴 대상이 있으면 확인 "이 화면을 떠나면 이번 적용을 여기서 되돌릴 수 없어요" [취소] [계속]',
      (await p.textContent('.modal h3')) === 'After leaving, you can\'t restore this here' && (await p.$$eval('.modal .m-foot button', (e) => e.map((x) => x.textContent))).join() === 'Cancel,Continue');
    await shot('b111-5-leave-ask.png');
    await p.click('.modal .m-foot button >> text=Cancel');
    await p.waitForTimeout(30);
    await p.click('#btnCgGo7');
    await p.waitForTimeout(30);
    check('B.111 다시 8 — 결과 그대로', (await p.textContent('#cgBody8 .cg-res-h')) === 'Only some were applied · 1 done · 1 failed');
    await p.click('#btnCgMid8');
    await p.waitForTimeout(30);
    check('B.111 [목록으로] — 확인 "목록으로 가면 이번 적용을 여기서 되돌릴 수 없어요" [취소] [목록으로]',
      (await p.textContent('.modal h3')) === 'Once in the list, you can\'t restore here' && (await p.$$eval('.modal .m-foot button', (e) => e.map((x) => x.textContent))).join() === 'Cancel,Back to list');
    await p.click('.modal .m-foot button >> text=Cancel');
    await p.waitForTimeout(30);
    await p.click('#btnCgBack8');
    await p.waitForTimeout(30);
    check('B.111 [원본 되돌리기] — 확인 "이번에 적용한 1개를 원본으로 되돌려요" [취소] [되돌리기]',
      (await p.textContent('.modal h3')) === 'Restores the 1 applied target to originals' && (await p.$$eval('.modal .m-foot button', (e) => e.map((x) => x.textContent))).join() === 'Cancel,Restore');
    await shot('b111-6-revert-ask.png');
    await p.click('.modal .m-foot button.primary');
    await p.waitForTimeout(30);
    const rv = await lastOf('CG_APPLY_REVERT');
    check('B.111 확인 → CG_APPLY_REVERT{applyRunId}', rv?.applyRunId === 'a1');
    await recv(p, { type: 'CG_APPLY_REVERTED', reqId: rv.reqId, applyRunId: 'a1', left: [{ name: 'Bar / Main', reason: 'mismatch' }], summary: { form: 'partial', ok: 1, cancel: 0, fail: 1, lines: [], revertable: 0 } });
    await p.waitForTimeout(30);
    const ck2 = await lastOf('CG_APPLY_CHECK');
    check('B.111 되돌린 뒤 8단계 목록 · 띠 "1개는 되돌리지 못했어요" + "Bar / Main — 기록이 맞지 않아 그대로 두었어요" · 다시 검사',
      !(await p.$eval('#cgBand8', (x) => x.hidden)) && (await p.textContent('#cgBand8')) === '1 couldn\'t be restoredBar / Main — Record doesn\'t match, left as is' && ck2.reqId !== ck1.reqId && (await p.textContent('#btnCgNext8')) === 'Apply');
    await recv(p, { type: 'CG_APPLY_CHECKED', reqId: ck2.reqId, seed: [], checks: [] });
    await p.waitForTimeout(30);
    await shot('b111-7-revert-band.png');
    await p.click('#btnCgBack8');
    await p.waitForTimeout(30);
    check('B.111 [‹ 3 만들기] → 7단계 결과 그대로', !(await p.$eval('#cgStep7', (x) => x.hidden)) && (await p.textContent('#cgBody7 .cg-res-h')) === 'Only some were created · 1 done · 1 canceled · 1 failed');
  }
  await p.click('#btnCgBack7');
  await p.waitForTimeout(30);
  check('B.108 [이번 생성 지우기] → 확인 "이번 실행으로 만든 Component를 지워요" [취소] [지우기]', (await p.textContent('.modal h3')) === 'Deletes the components this run created' && (await p.$$eval('.modal .m-foot button', (e) => e.map((x) => x.textContent))).join() === 'Cancel,Delete');
  await p.click('.modal .m-foot button.primary');
  await p.waitForTimeout(30);
  const clr = await lastOf('CG_GEN_CLEAR');
  check('B.108 확인 → CG_GEN_CLEAR{runId}', clr?.runId === 'run1');
  await recv(p, { type: 'CG_GEN_CLEARED', reqId: clr.reqId, runId: 'run1', left: [{ name: 'Icon / Close', reason: 'hasInstance' }] });
  await p.waitForTimeout(30);
  check('B.108 지운 뒤 7단계 승인 · 위 띠 "1개는 지우지 못했어요" + "Icon / Close — Instance가 있어 남겼어요"(Q6 A) · 체크 그대로',
    !(await p.$eval('#cgBand7', (x) => x.hidden)) && (await p.textContent('#cgBand7')) === '1 couldn\'t be deletedIcon / Close — Kept because it has instances' && (await rows7()).length === 2 && (await p.textContent('#btnCgNext7')) === 'Create');
  await shot('b108-6-clear-left.png');
  // 복구 띠 — 1단계에서 끝나지 않은 생성 하나
  await p.click('#cgSteps button >> text=1 Analyze');
  await p.waitForTimeout(30);
  check('B.108 다른 단계로 가면 지우지 못함 띠 사라짐', (await p.$eval('#cgBand7', (x) => x.hidden)) || (await p.$eval('#cgStep7', (x) => x.hidden)));
  await p.click('#btnToolBack');
  await p.click('[data-tool="component"]');
  await p.waitForTimeout(30);
  const scan1 = await lastOf('CG_GEN_SCAN');
  check('B.108 다시 들어오면 다시 찾기', scan1.reqId !== scan0.reqId);
  await recv(p, { type: 'CG_GEN_RECOVERY', reqId: scan1.reqId, rows: [{ runId: 'run2', sectionName: 'Component Generator · 2026-12-14 10:00', startedAt: 0, i: 1, m: 3, orphan: false }] });
  await p.waitForTimeout(30);
  check('B.108 복구 띠 "끝나지 않은 생성 1개" [이어서 하기] [지우기]', !(await p.$eval('#cgRecover', (x) => x.hidden)) && (await p.textContent('#cgRecover')) === '1 unfinished runContinueDelete');
  await shot('b108-7-recover.png');
  await recv(p, { type: 'CG_APPLY_RECOVERY', reqId: (await lastOf('CG_APPLY_SCAN')).reqId, rows: [
    { originalId: 'o1', instanceId: 'i1', name: 'Card / Main', kind: 'instOnly' },
    { originalId: 'o2', instanceId: 'i2', name: 'Bar / Main', kind: 'hiddenUnchecked' },
    { originalId: 'o3', instanceId: 'i3', name: 'Icon / Close', kind: 'manual' },
  ] });
  await p.waitForTimeout(30);
  const recRows = await p.$$eval('#cgRecover .cg-rec-row, #cgRecover .cg-rec-head', (e) => e.map((x) => x.textContent));
  check('B.111 끝나지 않은 적용 — 생성 복구 아래 · 머리 "끝나지 않은 적용 3개" · 상태 말 「Instance만 있음」「원본 숨김 · 확인 전」「원본 숨김 · 기록 없음 — 직접 확인해 주세요」 · 버튼',
    recRows.slice(1).join('|') === '3 unfinished applies|Card / Main · Instance onlyDelete instance|Bar / Main · Original hidden · not checkedCheck again|Icon / Close · Original hidden · no record — check it', JSON.stringify(recRows));
  await shot('b111-8-recovery.png');
  await p.click('#cgRecover button >> text=Delete instance');
  await p.waitForTimeout(30);
  check('B.111 [Instance 지우기] — 확인 창 "Card / Main의 Instance를 지워요. 원본은 그대로예요."', (await p.textContent('.modal h3')) === 'Deletes the instance of Card / Main. The original stays.');
  await p.click('.modal .m-foot button.primary');
  await p.waitForTimeout(30);
  const fx = await lastOf('CG_APPLY_FIX');
  check('B.111 확인 → CG_APPLY_FIX{originalId, instanceId, kind: instOnly}', fx?.originalId === 'o1' && fx.instanceId === 'i1' && fx.kind === 'instOnly');
  await recv(p, { type: 'CG_APPLY_FIXED', reqId: fx.reqId, originalId: 'o1', result: 'done' });
  await recv(p, { type: 'CG_APPLY_RECOVERY', reqId: (await lastOf('CG_APPLY_SCAN')).reqId, rows: [] });
  await p.waitForTimeout(30);
  await p.click('#cgRecover button >> text=Continue');
  await p.waitForTimeout(30);
  const rs = await lastOf('CG_GEN_RESUME');
  check('B.108 [이어서 하기] → CG_GEN_RESUME{runId} · 7단계 진행 · 띠 숨김', rs?.runId === 'run2' && !(await p.$eval('#cgStep7', (x) => x.hidden)) && (await p.textContent('#btnCgNext7')) === 'Cancel' && (await p.$eval('#cgRecover', (x) => x.hidden)));
  await recv(p, { type: 'ERROR', op: 'CG_GEN_RESUME', reqId: rs.reqId, message: 'cg.err.genGone' });
  await p.waitForTimeout(30);
  check('B.108 이어서 하기 오류 → 7단계 승인 · #cgStatus7 오류', (await p.textContent('#btnCgNext7')) === 'Create' && (await p.textContent('#cgStatus7')).length > 0, await p.textContent('#cgStatus7'));
  await p.close();
}
{
  // B.109 변수 매핑 — 2 미리보기 「매핑」 탭(docs/component-system/generator.md §3.4 — CG9-D1–D5 · H1–H3) — 목록 예고 · 탭 표 · 자동 · 이미 연결 · 오류 잠금 · 읽기 실패 · 3 만들기 요약 · mappings
  const { analyzeSnapshot, initPlan, takeDraft, toggleSet, cgGroupKey } = await import('../dist/pure.mjs');
  const p = await open(560, 'select');
  await p.setViewportSize({ width: 560, height: 760 });
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(40);
  const lastOf = async (type) => (await sent(p, type)).at(-1);
  const shot = async (name) => { if (process.env.SHOT_DIR) await p.screenshot({ path: `${process.env.SHOT_DIR}/${name}` }).catch(() => {}); };
  const n = [];
  const a = (path, name, type, extra = {}) => n.push({ path, id: 'm' + n.length, name, type, visible: true, size: { w: 100, h: 40 }, bound: {}, insideInstance: false, ...extra });
  const btn = (h, padX, fs) => ({ exact: { w: 80, h }, sizing: { h: 'HUG', v: 'FIXED' }, autoLayout: { mode: 'HORIZONTAL', padding: [0, padX, 0, padX], gap: 0, align: 'MIN/CENTER', sizing: { h: 'HUG', v: 'FIXED' } }, radius: 6, fills: [{ kind: 'solid', visible: true, hex: '#0c8ce9', alpha: 1, boundVar: 'vPrimary' }], _fs: fs });
  const label = (fs) => ({ exact: { w: 40, h: 20 }, sizing: { h: 'HUG', v: 'HUG' }, text: { characters: 'Go', mixed: false, fontSize: fs } });
  a([], 'Screen', 'FRAME');
  a([0], 'Button / Small', 'FRAME', btn(32, 12)); a([0, 0], 'Label', 'TEXT', label(14));
  a([1], 'Button / Large', 'FRAME', btn(48, 20)); a([1, 0], 'Label', 'TEXT', label(16));
  const snap = { rootId: 'r9', takenAt: 4, nodes: n, varNames: { vPrimary: 'color/primary' }, mapFields: 1 };
  const analysis = analyzeSnapshot(snap);
  const g = analysis.groups.find((x) => x.status === 'set');
  check('B.109 시나리오 — Button Set 후보', !!g, JSON.stringify(analysis.groups.map((x) => x.status)));
  const key = cgGroupKey(g);
  let plan0 = takeDraft(initPlan(snap, analysis), key);
  plan0 = toggleSet(plan0, key);
  const v = (id, name, type, k, scopes, extra = {}) => ({ id, name, type, key: k, scopes, hops: 0, collection: 'user', autoRole: false, manual: false, mirror: false, user: true, colIdx: 0, ...extra });
  const vars = [
    v('vSm', 'size/button/sm/height', 'FLOAT', '32', ['WIDTH_HEIGHT']), v('vLg', 'size/button/lg/height', 'FLOAT', '48', ['WIDTH_HEIGHT']),
    v('vS12', 'spacing/12', 'FLOAT', '12', ['GAP']), v('vS20', 'spacing/20', 'FLOAT', '20', ['GAP']), v('vR', 'radius/sm', 'FLOAT', '6', ['CORNER_RADIUS']),
    v('vF14', 'font-size/14', 'FLOAT', '14', ['FONT_SIZE']), v('vF16', 'font-size/16', 'FLOAT', '16', ['FONT_SIZE']), v('vFmd', 'font-size/md', 'FLOAT', '16', ['FONT_SIZE'], { hops: 1 }),
    v('vPrimary', 'color/primary', 'COLOR', '#0c8ce9', ['FRAME_FILL']), v('vBrand', 'brand/blue', 'COLOR', '#0c8ce9', ['ALL_FILLS']),
  ];
  await p.click('[data-tool="component"]');
  await p.waitForTimeout(40);
  await recv(p, { type: 'CG_GEN_RECOVERY', reqId: (await lastOf('CG_GEN_SCAN')).reqId, rows: [] });
  await recv(p, { type: 'CG_LOADED', reqId: (await lastOf('CG_LOAD')).reqId, loaded: { snapshot: snap, analysis, analysisVersion: 'r9@4', plan: plan0 } });
  await p.waitForTimeout(40);
  const rowSel = `#cgBody2 [data-key="open:set:${key}"]`;
  const rd1 = await lastOf('CG_MAP_READ');
  check('B.109 불러오면 2 미리보기 목록 · CG_MAP_READ · 켠 줄 예고 "변수를 읽는 중…"',
    !(await p.$eval('#cgStep2', (x) => x.hidden)) && !!rd1 && (await p.textContent(rowSel)).includes('Reading variables…'), await p.textContent('#cgBody2'));
  await shot('b109-1b-reading.png');
  await recv(p, { type: 'CG_MAP_VARS', reqId: rd1.reqId, vars });
  await p.waitForTimeout(40);
  check('B.109 목록 줄 예고 "변수 연결 10곳" · [3 만들기 →] 풀림',
    (await p.textContent(rowSel)).includes('10 variable links') && (await p.getAttribute('#btnCgNext2', 'aria-disabled')) !== 'true', await p.textContent(rowSel));
  await shot('b109-1-list.png');
  const openMap = async () => { await openRow(p, rowSel); await p.waitForTimeout(30); if (await p.$('#cgTab-map[aria-selected="false"]')) { await p.click('#cgTab-map'); await p.waitForTimeout(30); } };
  await openMap();
  const trs = async () => p.$$eval('#cgTabPanel tbody tr', (e) => e.map((r) => { const c = r.querySelector('input'); const sel = r.querySelector('select'); return `${c.checked ? 'on' : 'off'}|${[...r.querySelectorAll('td')].slice(1).map((td) => (td.querySelector('select') ? sel.options[sel.selectedIndex].text + (sel.classList.contains('cg-mapsel--auto') ? '(자동)' : '') : td.textContent)).join('|')}`; }));
  let tr = await trs();
  check('B.109 하위 「매핑 10」 탭 — 부분 제목 "… · 기본" · 자동 강조 · 이미 연결 끔 · [‹ 목록으로]만',
    (await p.textContent('#cgTab-map')) === 'Variables 10' && (await p.textContent('#cgTabPanel .cg-sec2')).endsWith(' · default')
      && tr[0] === 'on|Root · Height|32|size/button/sm/height(자동)|32|To connect' && tr.includes('off|Root · Fill|#0C8CE9|None|—|Already connected · color/primary')
      && (await p.textContent('#btnCgBack2')) === '‹ Back to list' && (await p.$eval('#btnCgNext2', (b) => b.hidden)), JSON.stringify(tr));
  check('B.109 하위 표 카드 안 카드 없음', (await nestedCards(p)).length === 0);
  await shot('b109-2-sub.png');
  // 이미 연결 줄 — 변수 없이 켜지 않음 · 다른 변수를 고르면 켜짐(사용자)
  const fillIdx = tr.findIndex((x) => x.includes('Root · Fill'));
  await (await p.$$('#cgTabPanel tbody tr input'))[fillIdx].click();
  await p.waitForTimeout(20);
  check('B.109 이미 연결 줄 — 변수 없이 체크해도 켜지지 않음(툴팁 "바꿀 변수를 먼저 고르세요")', (await trs())[fillIdx].startsWith('off|') && (await (await p.$$('#cgTabPanel tbody tr td.cg-col-c'))[fillIdx].getAttribute('title')) === 'Choose a variable first');
  await (await p.$$('#cgTabPanel tbody tr select'))[fillIdx].selectOption('vBrand');
  await p.waitForTimeout(30);
  tr = await trs();
  const sv = await lastOf('CG_SAVE_PLAN');
  check('B.109 다른 변수 고르면 켜짐 · 상태 "연결" · 계획 저장(maps · origin user)', tr[fillIdx] === 'on|Root · Fill|#0C8CE9|brand/blue|#0C8CE9|To connect' && Object.values(sv.plan.maps).some((m) => m.variableId === 'vBrand' && m.on && m.origin === 'user'), JSON.stringify(tr[fillIdx]));
  await shot('b109-2b-sub-existing-change.png');
  // Large 글자 크기를 font-size/md(16)로 고른 뒤 그 변수 값이 18로 바뀜 → 오류
  const lgIdx = tr.findLastIndex((x) => x.includes('Label · Font size'));
  await (await p.$$('#cgTabPanel tbody tr select'))[lgIdx].selectOption('vFmd');
  await p.waitForTimeout(20);
  await p.click('#btnCgBack2');
  await p.waitForTimeout(20);
  check('B.109 하위에서 돌아오면 읽지 않음 · 포커스 그 단위 체크', (await sent(p, 'CG_MAP_READ')).length === 1 && (await p.evaluate(() => document.activeElement?.dataset?.key)) === `cb:set:${key}`);
  // 3 만들기 — 들어오면 다시 읽음(값 18로 바뀜)
  await p.click('#btnCgNext2');
  await p.waitForTimeout(20);
  check('B.109 3 만들기 들어오면 다시 읽음 · 요약 " · 변수를 읽는 중…" · [‹ 2 미리보기] · [만들기] 잠금(툴팁 "변수를 읽은 뒤에 만들 수 있어요")',
    (await sent(p, 'CG_MAP_READ')).length === 2 && (await p.textContent('#cgBody7')).includes('· reading variables…') && (await p.textContent('#btnCgBack7')) === '‹ 2 Preview' && (await p.getAttribute('#btnCgNext7', 'title')) === 'Can create after variables are read');
  await shot('b109-5b-step7-reading.png');
  const vars2 = vars.map((x) => (x.id === 'vFmd' ? { ...x, key: '18' } : x));
  await recv(p, { type: 'CG_MAP_VARS', reqId: (await lastOf('CG_MAP_READ')).reqId, vars: vars2 });
  await p.waitForTimeout(30);
  check('B.109 3 만들기 요약 "만들 단위 1개 · 조합 2개 · 변수 연결 11곳"', (await p.textContent('#cgBody7')).includes('1 item · 2 variants to create · 11 variable links'), await p.textContent('#cgBody7'));
  await p.click('#btnCgNext7');
  await p.waitForTimeout(30);
  check('B.109 켠 오류 줄 → [만들기]는 오류 상자 "맞지 않는 변수 연결이 있어요" · 실행 안 함', (await p.textContent('#cgStatus7')).includes('Some variable connections don\'t match') && !(await lastOf('CG_GENERATE')), await p.textContent('#cgStatus7'));
  await shot('b109-5c-step7-maperr.png');
  // 2 미리보기로 돌아오면 다시 읽음 → 목록 오류 · 잠금
  await p.click('#btnCgBack7');
  await p.waitForTimeout(20);
  await recv(p, { type: 'CG_MAP_VARS', reqId: (await lastOf('CG_MAP_READ')).reqId, vars: vars2 });
  await p.waitForTimeout(30);
  check('B.109 다시 읽으면 고른 줄 그대로 · 값이 달라 오류 — 줄 예고 "변수 연결 11곳 · 오류 1" · [3 만들기 →] 잠금(툴팁 "맞지 않는 연결을 끄거나 다른 변수를 고르세요")',
    (await p.textContent(rowSel)).includes('11 variable links · 1 error') && (await p.getAttribute('#btnCgNext2', 'title')) === 'Turn off mismatched connections or choose other variables', await p.textContent(rowSel));
  await shot('b109-3b-list-error.png');
  await openMap();
  tr = await trs();
  check('B.109 하위 — 탭 "매핑 11 · 오류 1" · "값이 달라요"(오류 색) · 표 아래 안내',
    (await p.textContent('#cgTab-map')) === 'Variables 11 · 1 error' && tr[lgIdx] === 'on|Label · Font size|16|font-size/md|18|Value differs' && !!(await p.$('#cgTabPanel td.cg-err')) && (await p.textContent('#cgTabPanel > .cg-line.cg-err')) === 'Turn off mismatched connections or choose other variables', JSON.stringify(tr[lgIdx]));
  await shot('b109-3-sub-error.png');
  // 읽기 실패 → #cgStatus2 상자 · [다시 시도]
  await p.click('#btnCgBack2');
  await p.click('#cgSteps button >> text=3 Create');
  await p.waitForTimeout(20);
  await p.click('#btnCgBack7');
  await p.waitForTimeout(20);
  await recv(p, { type: 'ERROR', op: 'CG_MAP_READ', reqId: (await lastOf('CG_MAP_READ')).reqId, message: 'cg.err.mapRead' });
  await p.waitForTimeout(30);
  const st2 = await p.textContent('#cgStatus2');
  check('B.109 읽기 실패 — #cgStatus2 "변수를 읽지 못했어요" · "[다시 시도]를 눌러 보세요" · 줄 예고도 실패', st2.includes('Couldn\'t read variables') && st2.includes('Press “Try again”') && (await p.textContent(rowSel)).includes('Couldn\'t read variables'), st2);
  await shot('b109-1c-read-failed.png');
  await p.click('#cgStatus2 button >> text=Try again');
  await p.waitForTimeout(20);
  await recv(p, { type: 'CG_MAP_VARS', reqId: (await lastOf('CG_MAP_READ')).reqId, vars: vars2 });
  await p.waitForTimeout(30);
  check('B.109 [다시 시도] → 다시 읽고 상자 지움', (await p.textContent('#cgStatus2')) === '' && (await p.textContent(rowSel)).includes('11 variable links'), `${await p.textContent('#cgStatus2')}|${await p.textContent(rowSel)}`);
  // 오류 줄 끄고 만들기 → mappings
  await openMap();
  await (await p.$$('#cgTabPanel tbody tr input'))[lgIdx].click();
  await p.waitForTimeout(20);
  await p.click('#btnCgBack2');
  await p.waitForTimeout(20);
  await p.click('#btnCgNext2');
  await p.waitForTimeout(20);
  await recv(p, { type: 'CG_MAP_VARS', reqId: (await lastOf('CG_MAP_READ')).reqId, vars: vars2 });
  await p.waitForTimeout(30);
  check('B.109 오류 줄을 끄면 3 만들기 오류 상자 없음', !(await p.textContent('#cgStatus7')).includes("don't match"));
  await shot('b109-5-step7.png');
  await p.click('#btnCgNext7');
  await p.waitForTimeout(30);
  const gen = await lastOf('CG_GENERATE');
  const ms = gen?.plan.units[0].mappings ?? [];
  check('B.109 [만들기] → units[].mappings = 켠 줄(조합 전체 match · 경로 · 필드 · 변수)',
    ms.length === 10 && ms[0].field === 'height' && ms[0].variableId === 'vSm' && JSON.stringify(ms[0].match) === '{"p0":"p0v0"}' && ms.some((m) => m.field === 'fill.0' && m.variableId === 'vBrand') && !ms.some((m) => m.variableId === 'vFmd'), JSON.stringify(ms.map((m) => `${m.field}:${m.variableId}`)));
  await p.close();
}
{
  // B.110 속성 — 2 미리보기 「속성」 탭(docs/component-system/generator.md §3.5 — CG10-D1–D9) — 목록 · 하위 표 · 잠금 · 섞인 서식 · 자동 순번 · 이름 오류 잠금 · 7단계 요약 · units[].props
  const { analyzeSnapshot, initPlan, takeDraft, toggleSet, cgGroupKey } = await import('../dist/pure.mjs');
  const p = await open(560, 'select');
  await p.setViewportSize({ width: 560, height: 760 });
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(40);
  const lastOf = async (type) => (await sent(p, type)).at(-1);
  const shot = async (name) => { if (process.env.SHOT_DIR) await p.screenshot({ path: `${process.env.SHOT_DIR}/${name}` }).catch(() => {}); };
  const n = [];
  const a = (path, name, type, extra = {}) => n.push({ path, id: 'm' + n.length, name, type, visible: true, size: { w: 100, h: 40 }, bound: {}, insideInstance: false, ...extra });
  const btn = (h, padX) => ({ exact: { w: 80, h }, sizing: { h: 'HUG', v: 'FIXED' }, autoLayout: { mode: 'HORIZONTAL', padding: [0, padX, 0, padX], gap: 0, align: 'MIN/CENTER', sizing: { h: 'HUG', v: 'FIXED' } }, radius: 6, fills: [] });
  const txt = (chars, mixed = false) => ({ exact: { w: 40, h: 20 }, sizing: { h: 'HUG', v: 'HUG' }, text: { characters: chars, mixed, fontSize: 14 } });
  const inst = { exact: { w: 16, h: 16 }, instance: { mainKey: 'kStar', mainName: 'Icon / Star', remote: true, inSet: false } };
  const kids = (i, hint) => { a([i, 0], 'Label', 'TEXT', txt('Go')); a([i, 1], 'Icon', 'INSTANCE', inst); a([i, 2], 'Badge', 'RECTANGLE', { visible: false }); a([i, 3], 'Hint', 'TEXT', txt(hint)); a([i, 4], 'Note', 'TEXT', txt('Mixed', true)); };
  a([], 'Screen', 'FRAME');
  a([0], 'Button / Small', 'FRAME', btn(32, 12)); kids(0, 'Small hint');
  a([1], 'Button / Large', 'FRAME', btn(48, 20)); kids(1, 'Large hint');
  const snap = { rootId: 'r10', takenAt: 5, nodes: n, varNames: {}, mapFields: 1 };
  const analysis = analyzeSnapshot(snap);
  const g = analysis.groups.find((x) => x.status === 'set');
  check('B.110 시나리오 — Button Set 후보', !!g, JSON.stringify(analysis.groups.map((x) => x.status)));
  const key = cgGroupKey(g);
  let plan0 = takeDraft(initPlan(snap, analysis), key);
  plan0 = toggleSet(plan0, key);
  await p.click('[data-tool="component"]');
  await p.waitForTimeout(40);
  await recv(p, { type: 'CG_GEN_RECOVERY', reqId: (await lastOf('CG_GEN_SCAN')).reqId, rows: [] });
  await recv(p, { type: 'CG_LOADED', reqId: (await lastOf('CG_LOAD')).reqId, loaded: { snapshot: snap, analysis, analysisVersion: 'r10@5', plan: plan0 } });
  await p.waitForTimeout(40);
  const rd = await lastOf('CG_MAP_READ');
  if (rd) await recv(p, { type: 'CG_MAP_VARS', reqId: rd.reqId, vars: [] });
  await p.waitForTimeout(30);
  const rowSel = `#cgBody2 [data-key="open:set:${key}"]`;
  const row0 = await p.textContent(rowSel);
  check('B.110 · B.139 2 미리보기 펼친 줄 표 — Text Label “Go” · Text Hint “Small hint”(B.138 ④-T) · Boolean Shown/Hidden · Swap 메인 이름 · [3 만들기 →] 풀림',
    row0.includes('TextLabel“Go”TextHint“Small hint”BooleanIconShownBooleanBadgeHiddenSwapIcon 2Icon / Star') && (await p.getAttribute('#btnCgNext2', 'aria-disabled')) !== 'true', row0);
  await shot('b110-1-list.png');
  const openProps = async () => { await openRow(p, rowSel); await p.waitForTimeout(30); if (await p.$('#cgTab-props[aria-selected="false"]')) { await p.click('#cgTab-props'); await p.waitForTimeout(30); } };
  await openProps();
  const trs = async () => p.$$eval('#cgTabPanel tbody tr', (e) => e.map((x) => { const c = x.querySelector('input[type=checkbox]'); const nm = x.querySelector('input.cg-propname'); return [c.checked ? 'on' : 'off', c.disabled ? 'lock' : '', nm.value, ...[...x.querySelectorAll('td')].slice(2).map((d) => d.textContent)].join('|'); }));
  let tr = await trs();
  const secs = await p.$$eval('#cgTabPanel .cg-sec2', (e) => e.map((x) => x.textContent));
  check('B.110 「속성 5」 탭(B.138 ④-T) — 구역 Text · Boolean · Instance Swap · [‹ 목록으로]', (await p.textContent('#cgTab-props')) === 'Properties 5' && secs.join(',') === 'Text,Boolean,Instance Swap' && (await p.textContent('#btnCgBack2')) === '‹ Back to list' && (await p.$eval('#btnCgNext2', (b) => b.hidden)), JSON.stringify(secs));
  check('B.110 탭 — Label 켬 · Hint 글 다름도 켬 · 잠금 없음(B.138 ④-T) · Note 섞인 서식 끔 · Badge 숨김 Boolean · Icon Boolean · Swap "Icon 2"(Swap+Boolean 동시)',
    tr.some((r) => r.startsWith('on||Label|')) && tr.some((r) => r.startsWith('on||Hint|') && !r.endsWith("Differs by variant")) && tr.some((r) => r.startsWith('off||Note|'))
      && tr.some((r) => r.startsWith('on||Badge|')) && tr.some((r) => r.startsWith('on||Icon|')) && tr.some((r) => r.startsWith('on||Icon 2|')), JSON.stringify(tr));
  check('B.110 탭 카드 안 카드 없음', (await nestedCards(p)).length === 0);
  await shot('b110-2-sub.png');
  // 자동 이름은 사용자 이름에 비킴 — Label을 "Badge"로 고치면 Boolean 자동 이름이 "Badge 2"(오류 아님)
  const setName = async (v) => { const x = await p.$('#cgTabPanel tbody tr:first-child input.cg-propname'); await x.fill(v); await x.dispatchEvent('change'); await p.waitForTimeout(30); };
  await setName('Badge');
  tr = await trs();
  check('B.110 직접 고친 이름과 자동 이름이 같으면 자동 쪽이 순번 "Badge 2" · 오류 없음', tr.some((r) => r.startsWith('on||Badge 2|')) && !(await p.$('#cgTabPanel input.cg-propname--bad')), JSON.stringify(tr));
  // 축 이름과 겹치면 오류 · 목록 잠금
  const axis = Object.values(plan0.drafts)[0].axes[0].name.name;
  await setName(axis);
  tr = await trs();
  check(`B.110 직접 고친 이름이 축 이름("${axis}")과 겹치면 오류 칸 · 탭 " · 오류 1"`, !!(await p.$('#cgTabPanel input.cg-propname--bad')) && (await p.textContent('#cgTab-props')).endsWith(' · 1 error'), JSON.stringify(tr));
  await shot('b110-3-name.png');
  await p.click('#btnCgBack2');
  await p.waitForTimeout(30);
  check('B.110 목록 — 줄 예고 " · 이름 오류 1" · [3 만들기 →] 잠금(툴팁 "속성 이름을 고치세요")', (await p.textContent(rowSel)).includes(' · 1 name error') && (await p.getAttribute('#btnCgNext2', 'aria-disabled')) === 'true' && (await p.getAttribute('#btnCgNext2', 'title')) === 'Fix the property names', (await p.textContent(rowSel)) + ' / ' + (await p.getAttribute('#btnCgNext2', 'title')));
  await shot('b110-4-list-lock.png');
  await openProps();
  await setName('Label');
  await p.click('#btnCgBack2');
  await p.waitForTimeout(30);
  await p.click('#btnCgNext2');
  await p.waitForTimeout(30);
  const r7 = await lastOf('CG_MAP_READ');
  if (r7) await recv(p, { type: 'CG_MAP_VARS', reqId: r7.reqId, vars: [] });
  await p.waitForTimeout(30);
  check('B.110 [3 만들기 →] → 3 만들기 · 요약 " · 속성 n개" · [‹ 2 미리보기]', !(await p.$eval('#cgStep7', (x) => x.hidden)) && /\d+ properties/.test(await p.textContent('#cgBody7')) && (await p.textContent('#btnCgBack7')) === '‹ 2 Preview', await p.textContent('#cgBody7'));
  await shot('b110-5-step7.png');
  await p.click('#btnCgNext7');
  await p.waitForTimeout(30);
  const gen = await lastOf('CG_GENERATE');
  const ps = gen?.plan.units[0].props ?? [];
  check('B.110 [만들기] → units[].props = 켠 · 안 잠긴 줄만(Note 빠짐 · Hint는 perVariant — B.138) · Swap mainKey · Boolean defaultOn',
    ps.some((x) => x.kind === 'TEXT' && x.name === 'Label' && x.defaultText === 'Go') && ps.some((x) => x.name === 'Hint' && x.perVariant === true && x.defaultText === 'Small hint') && !ps.some((x) => x.name === 'Note')
      && ps.some((x) => x.kind === 'INSTANCE_SWAP' && x.mainKey === 'kStar' && x.name === 'Icon 2') && ps.some((x) => x.kind === 'BOOLEAN' && x.name === 'Badge' && x.defaultOn === false), JSON.stringify(ps.map((x) => `${x.kind}:${x.name}`)));
  await p.close();
}
{
  // B.138 비슷한 카드 묶기(docs/component-system/generator.md §3.9 — CG38-D1–D7): test 파일 모양 카드 3개(원 색 · 아이콘 벡터 3 · 1 · 3 · 글)
  // ③ Color Set "Frame 29 × 3"(Blue · Orange · Cyan · 켜짐) · Icon 자리 단일 꼬리 · 잠금 · Swap Icon 켬 · Text perVariant · 3 만들기 " · 3 icons" ·
  // ⑥ 색이 같으면 「Components」 맨 앞 swap 줄 · 안쪽 잠금 "Part of …" · 7 꼬리 "One component · Swap Icon"
  console.log('\n— B.138 카드 3개 — Color Set · Icon swap · swap 묶음');
  const { analyzeSnapshot, initPlan } = await import('../dist/pure.mjs');
  const cards = (colors) => {
    const n = [];
    const a = (path, name, type, extra = {}) => n.push({ path, id: 'k' + n.length, name, type, visible: true, size: { w: 100, h: 40 }, bound: {}, insideInstance: false, ...extra });
    const solid = (hex) => [{ kind: 'solid', visible: true, hex }];
    a([], 'Frame 33', 'FRAME', { size: { w: 1200, h: 467 } });
    ['Frame 29', 'Frame 33', 'Frame 34'].forEach((nm, i) => {
      a([i], nm, 'FRAME', { size: { w: 356, h: 467 }, fills: solid('#F3F8F8') });
      a([i, 0], 'Frame 31', 'FRAME', { size: { w: 133, h: 133 }, fills: solid(colors[i]) });
      a([i, 0, 0], ['solar:calendar-broken', 'ant-design:safety-certificate-outlined', 'tabler:pig-money'][i], 'FRAME', { size: { w: i ? 67 : 56, h: i ? 67 : 56 }, fills: [] });
      for (let v = 0; v < [3, 1, 3][i]; v++) a([i, 0, 0, v], 'Vector', 'VECTOR', { size: { w: 30 + i, h: 30 } });
      a([i, 1], 'Frame 32', 'FRAME', { size: { w: 271, h: 140 } });
      a([i, 1, 0], 'Title', 'TEXT', { text: { characters: ['Book & relax', 'Smart checklist', 'Save more'][i], mixed: false, fontSize: 24 } });
      a([i, 1, 1], 'Body', 'TEXT', { text: { characters: `body ${i}`, mixed: false, fontSize: 14 } });
    });
    return { rootId: 'k0', takenAt: 7, nodes: n, varNames: {}, mapFields: 1 };
  };
  const shot = async (p, name) => { if (process.env.SHOT_DIR) await p.screenshot({ path: `${process.env.SHOT_DIR}/${name}` }).catch(() => {}); };
  const load = async (snap) => {
    const p = await open(560, 'select');
    await p.setViewportSize({ width: 560, height: 900 });
    await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
    await recv(p, PREREQ);
    await p.click('#tabbtn-tools');
    await p.waitForTimeout(40);
    const lastOf = async (type) => (await sent(p, type)).at(-1);
    const analysis = analyzeSnapshot(snap);
    await p.click('[data-tool="component"]');
    await p.waitForTimeout(40);
    await recv(p, { type: 'CG_GEN_RECOVERY', reqId: (await lastOf('CG_GEN_SCAN')).reqId, rows: [] });
    await recv(p, { type: 'CG_LOADED', reqId: (await lastOf('CG_LOAD')).reqId, loaded: { snapshot: snap, analysis, analysisVersion: 'k0@7', plan: initPlan(snap, analysis) } });
    await p.waitForTimeout(40);
    const rd = await lastOf('CG_MAP_READ');
    if (rd) await recv(p, { type: 'CG_MAP_VARS', reqId: rd.reqId, vars: [] });
    await p.waitForTimeout(40);
    return { p, analysis, lastOf };
  };
  const rowText = (p, sel) => p.$eval(sel, (x) => [...x.querySelectorAll('.cg-pv-l1, .cg-pv-ln')].map((e) => e.textContent).join(' / '));
  const labels = (p, sel) => p.$$eval(`${sel} .cg-th-lb`, (e) => e.map((x) => x.textContent));
  {
    const { p, analysis, lastOf } = await load(cards(['#5B7CF0', '#E8906C', '#2FDFF2']));
    const g = analysis.groups[0];
    const key = g.members.map((m) => m.join('.')).join('|');
    const setSel = `#cgBody2 [data-key="open:set:${key}"]`;
    check('B.138 ③ 분석 — 한 묶음 · Color 축 Blue · Orange · Cyan', analysis.groups.length === 1 && g.status === 'set' && g.axes[0]?.axis === 'Color' && g.axes[0].values.join(',') === 'Blue,Orange,Cyan', JSON.stringify(analysis.groups.map((x) => [x.status, x.axes])));
    check('B.138 2 미리보기 — "Frame 29 × 3" 켜짐 · 그림 이름표 Blue · Orange · Cyan',
      (await p.textContent(`${setSel} .cg-pv-name`)) === 'Frame 29 × 3' && (await p.isChecked(`#cgBody2 [data-key="cb:set:${key}"]`)) && (await labels(p, setSel)).join(',') === 'Blue,Orange,Cyan', await rowText(p, setSel));
    await p.click('#cgBody2 [data-key="offMore"]'); // B.139 — 꺼진 Components 펼침
    await p.waitForTimeout(30);
    const iconSel = '#cgBody2 [data-key="open:single:1.0.0"]';
    const iconCb = '#cgBody2 [data-key="cb:single:1.0.0"]';
    check('B.138 아이콘 단일 줄 — 꼬리 "Used as Icon in Frame 29 × 3" · 체크 잠금 · 꺼짐',
      (await p.textContent(`${iconSel} .cg-pv-tail`)) === 'Used as Icon in Frame 29 × 3' && (await p.getAttribute(iconCb, 'aria-disabled')) === 'true' && !(await p.isChecked(iconCb)), await rowText(p, iconSel));
    check('B.138 원 Frame 단일은 강제 의존 꼬리 없음(좁힘)', !(await p.textContent('#cgBody2 [data-key="open:single:0.0"]')).includes('Required'), await rowText(p, '#cgBody2 [data-key="open:single:0.0"]'));
    check('B.138 · B.139 펼친 줄 — "3 variants" · 표 Swap Icon "Icon / calendar-broken +2" · Text Title · Body · Boolean Show Icon', /3 variants/.test(await rowText(p, setSel)) && (await p.textContent(setSel)).includes('SwapIconIcon / calendar-broken +2') && (await p.textContent(setSel)).includes('TextTitle“Book & relax”TextBody“body 0”BooleanShow IconShown'), await p.textContent(setSel));
    await shot(p, 'b138-1-list.png');
    await openRow(p, setSel);
    await p.waitForTimeout(40);
    if (await p.$('#cgTab-config[aria-selected="false"]')) { await p.click('#cgTab-config'); await p.waitForTimeout(30); }
    const vals = await p.$$eval('#cgTabPanel input[type=text], #cgTabPanel input:not([type])', (e) => e.map((x) => x.value));
    check('B.138 「Variants」 탭 — 축 Color · 값 Blue · Orange · Cyan', vals.includes('Color') && ['Blue', 'Orange', 'Cyan'].every((v) => vals.includes(v)), JSON.stringify(vals));
    await shot(p, 'b138-2-variants.png');
    await p.click('#cgTab-props');
    await p.waitForTimeout(30);
    const tr = await p.$$eval('#cgTabPanel tbody tr', (e) => e.map((x) => { const c = x.querySelector('input[type=checkbox]'); const nm = x.querySelector('input.cg-propname'); return [c.checked ? 'on' : 'off', c.disabled ? 'lock' : '', nm.value, ...[...x.querySelectorAll('td')].slice(2).map((d) => d.textContent)].join('|'); }));
    check('B.138 「Properties」 탭 — Swap Icon 켬(기본값 Icon / calendar-broken) · Title · Body 켬(글 다름 — ④-T)',
      tr.some((r) => r.startsWith('on||Icon|solar:calendar-broken') && r.includes('Icon / calendar-broken')) && tr.some((r) => r.startsWith('on||Title|')) && tr.some((r) => r.startsWith('on||Body|')), JSON.stringify(tr));
    check('B.138 탭 카드 안 카드 없음', (await nestedCards(p)).length === 0);
    await shot(p, 'b138-3-props.png');
    await p.click('#btnCgBack2');
    await p.waitForTimeout(30);
    await p.click('#btnCgNext2');
    await p.waitForTimeout(30);
    const r7 = await lastOf('CG_MAP_READ');
    if (r7) await recv(p, { type: 'CG_MAP_VARS', reqId: r7.reqId, vars: [] });
    await p.waitForTimeout(30);
    check('B.138 3 만들기 요약 끝 " · 3 icons"', (await p.textContent('#cgBody7 .cg-cmb')).endsWith(' · 3 icons'), await p.textContent('#cgBody7 .cg-cmb'));
    await shot(p, 'b138-4-make.png');
    await p.click('#btnCgNext7');
    await p.waitForTimeout(30);
    const u = (await lastOf('CG_GENERATE'))?.plan.units ?? [];
    check('B.138 [만들기] → 단위 1(색 Set) · iconSlots 1 · Swap Icon 줄 iconSlot · Title perVariant',
      u.length === 1 && u[0].groupKind === 'color' && u[0].iconSlots?.length === 1 && u[0].props.some((x) => x.iconSlot && x.name === 'Icon') && u[0].props.some((x) => x.name === 'Title' && x.perVariant), JSON.stringify(u.map((x) => [x.id, x.groupKind, (x.props ?? []).map((q) => q.name)])));
    await p.close();
  }
  {
    const { p, analysis, lastOf } = await load(cards(['#5B7CF0', '#5B7CF0', '#5B7CF0']));
    const g = analysis.groups[0];
    const key = g.members.map((m) => m.join('.')).join('|');
    const swSel = `#cgBody2 [data-key="open:swap:${key}"]`;
    check('B.138 ⑥ 분석 — swap 묶음', g?.status === 'swap', JSON.stringify(analysis.groups.map((x) => x.status)));
    const secs = await p.$$eval('#cgBody2 .cg-sec2', (e) => e.map((x) => x.textContent));
    check('B.138 ⑥ 「Components」 맨 앞 swap 줄 "Frame 29 × 3" 켜짐 · 그림 이름표 = 멤버 이름',
      (await p.textContent(`${swSel} .cg-pv-name`)) === 'Frame 29 × 3' && (await p.isChecked(`#cgBody2 [data-key="cb:swap:${key}"]`)) && (await labels(p, swSel)).join(',') === 'Frame 29,Frame 33,Frame 34'
        && (await p.$eval(swSel, (x) => { const r = x.closest('.cg-pv'); let s = r.previousElementSibling; while (s && !s.classList.contains('cg-sec2')) s = s.previousElementSibling; return s?.textContent ?? ''; })).startsWith('Components'), JSON.stringify(secs));
    await p.click('#cgBody2 [data-key="offMore"]'); // B.139 — 잠긴 줄은 접힘 단추 아래
    await p.waitForTimeout(30);
    const inSel = '#cgBody2 [data-key="open:single:1.0"]';
    check('B.138 ⑥ 안쪽 원 Frame 줄 — 꼬리 "Part of Frame 29 × 3" · 잠금 · 아이콘은 "Used as Icon in …"',
      (await p.textContent(`${inSel} .cg-pv-tail`)) === 'Part of Frame 29 × 3' && (await p.getAttribute('#cgBody2 [data-key="cb:single:1.0"]', 'aria-disabled')) === 'true'
        && (await p.textContent('#cgBody2 [data-key="open:single:1.0.0"] .cg-pv-tail')) === 'Used as Icon in Frame 29 × 3', await rowText(p, inSel));
    await shot(p, 'b138-5-swap-list.png');
    await p.click('#btnCgNext2');
    await p.waitForTimeout(30);
    const r7 = await lastOf('CG_MAP_READ');
    if (r7) await recv(p, { type: 'CG_MAP_VARS', reqId: r7.reqId, vars: [] });
    await p.waitForTimeout(30);
    const b7 = await p.textContent('#cgBody7');
    check('B.138 ⑥ 3 만들기 — 꼬리 "One component · Swap Icon" · 요약 " · 3 icons"', b7.includes('One component · Swap Icon') && (await p.textContent('#cgBody7 .cg-cmb')).endsWith(' · 3 icons'), b7);
    await shot(p, 'b138-6-swap-make.png');
    await p.close();
  }
  {
    // B.159 §3.11 — 사진 · 글만 다른 카드(container 1–4)와 Frame 13–16: swap 묶음 · 꼬리 "Photos per instance" · Photos 칸 · 모양 바뀜 한 줄 · 그림 노란 테두리
    const b = (spec) => {
      const nodes = []; const stack = []; const cc = new Map();
      for (const [d, name, type, o = {}] of spec) {
        let path;
        if (d === 0) path = []; else { const pa = stack[d - 1]; const k = pa.join('.'); const i = cc.get(k) ?? 0; cc.set(k, i + 1); path = [...pa, i]; }
        stack[d] = path; stack.length = d + 1;
        nodes.push({ path, id: 'z' + nodes.length, name, type, visible: true, size: { w: o.w ?? 100, h: o.h ?? 40 }, ...(o.sz ? { sizing: { h: o.sz[0], v: o.sz[1] } } : {}), ...(o.pos ? { pos: { x: o.pos[0], y: o.pos[1] } } : {}), ...(o.fills ? { fills: o.fills } : {}), ...(type === 'TEXT' ? { text: { characters: name, mixed: false, fontSize: o.fs ?? 14 } } : {}), bound: {}, insideInstance: false });
      }
      return { rootId: 'z0', takenAt: 9, nodes, varNames: {}, mapFields: 1 };
    };
    const img = (h) => [{ kind: 'image', visible: true, imageHash: h }];
    const solid = (hex) => [{ kind: 'solid', visible: true, hex }];
    const cs = [[0, 'Cards', 'FRAME', { w: 1200, h: 360, sz: ['FIXED', 'FIXED'] }]];
    [['John Noah', '@johnnoah'], ['Daniel Kim', '@danielkim'], ['Levino gene', '@johnnoah'], ['Cate chen', '@catechen']].forEach(([t, h], i) => {
      cs.push([1, `container ${i + 1}`, 'FRAME', { w: 280, h: 360, sz: ['FIXED', 'FIXED'] }]);
      cs.push([2, `unsplash:${i}`, 'RECTANGLE', { w: 280, h: 420, pos: [0, i === 0 ? -30 : -60], fills: img(`photo${i}`), sz: ['FIXED', 'FIXED'] }]);
      cs.push([2, 'Frame 40', 'FRAME', { w: 280, h: 150, pos: [0, 210], sz: ['FIXED', 'FIXED'] }]);
      cs.push([3, 'Ellipse 10', 'ELLIPSE', { w: 60, h: 60, pos: [110, 0], fills: img(`avatar${i}`), sz: ['FIXED', 'FIXED'] }]);
      cs.push([3, 'Exclude', 'VECTOR', { w: 280, h: 120, pos: [0, 30], fills: solid('#FFFFFF'), sz: ['FIXED', 'FIXED'] }]);
      cs.push([3, 'Frame 41', 'FRAME', { w: 86, h: 38, pos: [97, 84], sz: ['FIXED', 'FIXED'] }]);
      cs.push([4, t, 'TEXT', { w: i === 2 ? 102 : 86, h: 19, sz: [i === 2 ? 'FIXED' : 'FILL', 'HUG'], fs: 16 }]);
      cs.push([4, h, 'TEXT', { w: 86, h: 14, sz: ['FILL', 'HUG'], fs: 12 }]);
    });
    {
      const { p, analysis } = await load(b(cs));
      const g = analysis.groups.find((x) => x.members.every((m) => m.length === 1));
      const key = g.members.map((m) => m.join('.')).join('|');
      const sel = `#cgBody2 [data-key="open:swap:${key}"]`;
      check('B.159 container 1–4 — 2 미리보기 swap 줄 "container 2 × 4"(기본 = 바뀌는 카드 최소, CG59-D5)', g?.status === 'swap' && (await p.textContent(`${sel} .cg-pv-name`)) === 'container 2 × 4', await p.textContent(sel));
      await shot(p, 'b159-1-list.png');
      await openRow(p, sel);
      await p.waitForTimeout(40);
      if (await p.$('#cgTab-props')) { await p.click('#cgTab-props'); await p.waitForTimeout(30); }
      const panel = await p.textContent('#cgTabPanel');
      const body = await p.textContent('body');
      check('B.159 하위 화면 — 노란 그림 2(container 1 · 3) · " · Changes" · 한 줄 "2 cards change shape when applied · hover the card to see why"', (await p.$$('.cg-th-chg')).length === 2 && body.includes(' · Changes') && body.includes('2 cards change shape when applied · hover the card to see why'), body.slice(0, 400));
      check('B.159 「Properties」 탭 — Photos 칸 "2 layers" · "Each instance keeps its own photo"', panel.includes('Photos') && panel.includes('2 layers') && panel.includes('Each instance keeps its own photo'), panel);
      check('B.159 탭 카드 안 카드 없음', (await nestedCards(p)).length === 0);
      await shot(p, 'b159-2-props.png');
      await p.close();
    }
    const fs = [[0, 'Search', 'FRAME', { w: 1000, h: 42, sz: ['FIXED', 'FIXED'] }]];
    const f12 = [118, 118, 118, 88];
    [['Location', 'Where are you going'], ['Travelers', 'Add guest'], ['Check in', 'Add date'], ['Check out', 'Add date']].forEach(([t, s2], i) => {
      fs.push([1, `Frame ${13 + i}`, 'FRAME', { w: 48 + f12[i], h: 42, sz: ['HUG', 'HUG'] }]);
      fs.push([2, 'Frame 11', 'FRAME', { w: 36, h: 42, sz: ['FIXED', 'FIXED'] }]);
      fs.push([3, 'Rectangle 1', 'RECTANGLE', { w: 36, h: 42, pos: [0, 0], fills: solid('#FFFFFF') }]);
      fs.push([3, ['tdesign:location', 'lucide:users', 'solar:calendar-broken', 'solar:calendar-broken'][i], 'FRAME', { w: 24, h: 24, pos: [6, 9], fills: [] }]);
      for (let v = 0; v < [2, 1, 3, 3][i]; v++) fs.push([4, 'Vector', 'VECTOR', { w: 10 + [2, 1, 3, 3][i], h: 10 }]);
      fs.push([2, 'Frame 12', 'FRAME', { w: f12[i], h: 42, sz: ['FIXED', 'HUG'] }]);
      fs.push([3, t, 'TEXT', { w: f12[i], h: 22, sz: ['FILL', 'HUG'], fs: 16 }]);
      fs.push([3, s2, 'TEXT', { w: f12[i], h: 14, sz: ['FILL', 'HUG'], fs: 12 }]);
    });
    {
      const { p, analysis, lastOf } = await load(b(fs));
      const g = analysis.groups.find((x) => x.members.every((m) => m.length === 1));
      const key = g.members.map((m) => m.join('.')).join('|');
      const sel = `#cgBody2 [data-key="open:swap:${key}"]`;
      check('B.159 Frame 13–16 — swap 4장 "Frame 13 × 4"', g?.status === 'swap' && (await p.textContent(`${sel} .cg-pv-name`)) === 'Frame 13 × 4', await p.textContent(sel));
      await shot(p, 'b159-3-frames-list.png');
      await p.click('#btnCgNext2');
      await p.waitForTimeout(30);
      const r7 = await lastOf('CG_MAP_READ');
      if (r7) await recv(p, { type: 'CG_MAP_VARS', reqId: r7.reqId, vars: [] });
      await p.waitForTimeout(30);
      const b7 = await p.textContent('#cgBody7');
      check('B.159 3 만들기 — 꼬리 "One component · Swap Icon" · 모양 바뀜 한 줄 "1 card changes shape when applied"', b7.includes('One component · Swap Icon') && b7.includes('1 card changes shape when applied'), b7);
      await shot(p, 'b159-4-create.png');
      await p.click('#btnCgNext7');
      await p.waitForTimeout(30);
      const u = (await lastOf('CG_GENERATE'))?.plan.units ?? [];
      check('B.159 [만들기] → swap 단위 · sizeFree w · reshape Frame 16', u.some((x) => x.sizeFree?.w === true && x.sizeFree?.h === false && x.reshape?.[0]?.items?.[0]?.layer === 'Frame 16'), JSON.stringify(u.map((x) => [x.id, x.sizeFree, x.reshape])));
      await p.close();
    }
  }
  {
    // ⑯ 옛 규칙 · 바뀐 Frame(stale) + 결정 없음 → 옛 결과 대신 저절로 다시 분석
    const snap = cards(['#5B7CF0', '#E8906C', '#2FDFF2']);
    const p = await open(560, 'select');
    await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
    await recv(p, PREREQ);
    await p.click('#tabbtn-tools');
    await p.waitForTimeout(40);
    const analysis = analyzeSnapshot(snap);
    await p.click('[data-tool="component"]');
    await p.waitForTimeout(40);
    await recv(p, { type: 'CG_GEN_RECOVERY', reqId: (await sent(p, 'CG_GEN_SCAN')).at(-1).reqId, rows: [] });
    await recv(p, { type: 'CG_LOADED', reqId: (await sent(p, 'CG_LOAD')).at(-1).reqId, loaded: { snapshot: snap, analysis, analysisVersion: 'k0@7', plan: initPlan(snap, analysis), stale: true } });
    await p.waitForTimeout(40);
    const an = await sent(p, 'CG_ANALYZE');
    check('B.138 ⑯ stale · 결정 없음 → CG_ANALYZE(그 Frame) 저절로 · 옛 목록 안 보임', an.length === 1 && an[0].nodeId === 'k0' && !an[0].clearPlan && !(await p.$('#cgBody2 .cg-pv')), JSON.stringify(an));
    await p.close();
  }
  {
    // B.139 §3.10 — 켠 Set 4개: 첫 Set만 펼침 · 본문 누르면 접힘/펼침(포커스 fold:) · [Edit] = 하위 화면 · 끄면 접힘 · 다시 켜면 사용자가 정한 상태 · 꺼진 Components 접힘
    const n = [];
    const a = (path, name, type, extra = {}) => n.push({ path, id: 'q' + n.length, name, type, visible: true, size: { w: 100, h: 40 }, bound: {}, insideInstance: false, ...extra });
    const solid = (hex) => [{ kind: 'solid', visible: true, hex }];
    a([], 'Cards', 'FRAME', { size: { w: 1200, h: 1800 } });
    [['Feature', 1], ['Promo', 2], ['Plan', 3], ['Stat', 4]].forEach(([nm, k], r) => {
      a([r], `${nm} row`, 'FRAME', { size: { w: 1200, h: 440 } });
      ['#5B7CF0', '#E8906C', '#2FDFF2'].forEach((c, i) => {
        a([r, i], `${nm} ${i + 1}`, 'FRAME', { size: { w: 356, h: 400 }, fills: solid(c) });
        for (let t = 0; t < k; t++) { const ch = ['Heading', 'Caption text', 'Price', 'Note'][t] + ` ${i}`; a([r, i, t], ch, 'TEXT', { text: { characters: ch, mixed: false, fontSize: 24 - t * 4 } }); }
      });
    });
    const { p, analysis } = await load({ rootId: 'q0', takenAt: 7, nodes: n, varNames: {}, mapFields: 1 });
    const ids = analysis.groups.map((g) => `set:${g.members.map((m) => m.join('.')).join('|')}`);
    const exp = async () => p.evaluate((xs) => xs.map((id) => document.querySelector(`#cgBody2 [data-key="fold:${CSS.escape(id)}"]`)?.getAttribute('aria-expanded') ?? '-'), ids);
    check('B.139 켠 Set 4개 → 첫 Set만 펼침 · 줄마다 [Edit] · 펼친 줄 표 Variant Color · Text Label · 꺼진 Components 접힘 단추',
      (await exp()).join() === 'true,false,false,false' && (await p.$$('#cgBody2 [data-key^="edit:set:"]')).length === 4
        && (await p.textContent(`#cgBody2 [data-key="open:${ids[0]}"]`)).includes('VariantColorBlue · Orange · Cyan') && (await p.textContent(`#cgBody2 [data-key="open:${ids[0]}"]`)).includes('TextLabel“Heading 0”')
        && (await p.textContent('#cgBody2 [data-key="offMore"]')) === '▸4 more components (off)', (await exp()).join());
    await p.click(`#cgBody2 [data-key="open:${ids[1]}"]`);
    await p.waitForTimeout(30);
    check('B.139 접힌 켠 줄 본문 누르면 펼침 · 포커스 fold: · 하위 화면으로 가지 않음',
      (await exp()).join() === 'true,true,false,false' && (await p.evaluate(() => document.activeElement?.dataset?.key)) === `fold:${ids[1]}` && !(await p.$eval('#cgBody2', (b) => !!b.querySelector('[role=tab]'))), (await exp()).join());
    await p.click(`#cgBody2 [data-key="fold:${ids[0]}"]`);
    await p.waitForTimeout(30);
    await p.click(`#cgBody2 input[data-key="cb:${ids[1]}"]`);
    await p.waitForTimeout(30);
    const off1 = (await exp()).join();
    await p.click(`#cgBody2 input[data-key="cb:${ids[1]}"]`);
    await p.waitForTimeout(30);
    check('B.139 ▾ 누르면 접힘 · 끈 줄은 펼침 단추 없음(›) · 켠 Set이 3개가 되면 나머지 기본 펼침 · 다시 4개면 첫 Set만(사용자가 정한 것은 그대로)',
      off1 === 'false,-,true,true' && (await exp()).join() === 'false,true,false,false', `${off1} → ${(await exp()).join()}`);
    await p.click(`#cgBody2 [data-key="edit:${ids[2]}"]`);
    await p.waitForTimeout(30);
    check('B.139 [Edit] → 그 Set 하위 화면(탭 Variants)', (await p.$$eval('#cgBody2 [role=tab]', (e) => e.map((x) => x.textContent))).join().startsWith('Variants'));
    await p.close();
  }
}
{
  // B.41 VO-D1 · VO-D4(ia-v4 §4.6 Global 계층 컬렉션 "순서 — V-F1 뒤 적용 범위"): Global 그룹 안 FLOAT 줄 = 기본 모드 값 작은 순 ·
  // FLOAT 아닌 줄 제자리 · 별칭 끝 · Semantic 피그마 순 · 저장으로 줄이 옮겨 가면 포커스가 따라가고 보이는 데까지만 스크롤.
  console.log('\n— B.41 변수 탭 표 FLOAT 순서 · 저장 뒤 포커스');
  const p = await open(560, 'variables');
  const G = { id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'm', name: 'Mode 1' }], defaultModeId: 'm' };
  const S = { id: 's', name: 'Semantic', tier: 2, modes: [{ modeId: 'l', name: 'Light' }], defaultModeId: 'l' };
  const f = (id, name, cell, col = 'g', mode = 'm') => ({ id, name, collectionId: col, type: 'FLOAT', values: { [mode]: cell }, scopes: [], description: '' });
  const n = (t) => ({ kind: 'number', text: t });
  const base = [
    f('s16', 'spacing/16', n('16')), f('s4', 'spacing/4', n('4')),
    { id: 'su', name: 'spacing/unit', collectionId: 'g', type: 'STRING', values: { m: { kind: 'string', text: 'px' } }, scopes: [], description: '' },
    f('s8', 'spacing/8', n('8')), f('sal', 'spacing/gutter', { kind: 'alias', aliasId: 's16', aliasName: 'spacing/16' }), f('s2', 'spacing/2', n('2')),
    ...Array.from({ length: 14 }, (_, i) => f(`sx${i}`, `spacing/x${i}`, n(String(20 + i)))),
    f('t9', 'sem/9', n('9'), 's', 'l'), f('t3', 'sem/3', n('3'), 's', 'l'),
  ];
  await recv(p, { type: 'VAR_TABLE', collections: [G, S], vars: base });
  await p.waitForTimeout(80);
  await p.evaluate(() => [...document.querySelectorAll('.vs-name')].find((e) => e.textContent.trim() === 'Global')?.click());
  await p.waitForTimeout(80);
  const names = () => p.$$eval('#varTree .vf-r > .vf-n', (e) => e.map((x) => x.textContent.trim()));
  const nm = await names();
  check('B.41 Global spacing = 2 · 4 · unit · 8 · 16 · x0… · gutter(숫자 작은 순 · STRING 제자리 · 별칭 끝)',
    nm.slice(0, 5).join(',') === '2,4,unit,8,16' && nm[nm.length - 1] === 'gutter', nm.join(','));
  await p.evaluate(() => [...document.querySelectorAll('.vs-name')].find((e) => e.textContent.trim() === 'Semantic')?.click());
  await p.waitForTimeout(80);
  check('B.41 Semantic은 피그마 순(9 · 3)', (await names()).join(',') === '9,3', (await names()).join(','));
  await p.evaluate(() => [...document.querySelectorAll('.vs-name')].find((e) => e.textContent.trim() === 'Global')?.click());
  await p.waitForTimeout(80);
  // 맨 위 줄(2)의 값 칸에 포커스 → 값이 50으로 바뀐 표가 오면(저장 뒤 다시 읽기) 그 줄은 끝 쪽(화면 밖)으로 옮겨 간다
  // 키보드로 값 칸에 간다(이름 칸 → →) — 실제 저장(closeCellEd)처럼 focusKey가 그 칸이 된다
  const goValue = async (id) => { await p.evaluate((id) => document.querySelector(`#varTree [data-key="v:${id}"]`).focus({ preventScroll: true }), id); await p.keyboard.press('ArrowRight'); };
  const keys = ['m:m|s2'];
  await goValue('s2');
  const before = await p.evaluate(() => document.querySelector('.vl-main').scrollTop);
  await recv(p, { type: 'VAR_TABLE', collections: [G, S], vars: base.map((v) => (v.id === 's2' ? f('s2', 'spacing/2', n('50')) : v)) });
  await p.waitForTimeout(120);
  const st = await p.evaluate(() => {
    const a = document.activeElement, m = document.querySelector('.vl-main');
    const r = a.getBoundingClientRect(), b = m.getBoundingClientRect();
    return { key: a.dataset.key ?? '', top: r.top - b.top, bottom: b.bottom - r.bottom, scroll: m.scrollTop };
  });
  check('B.41 VO-D4 저장으로 옮겨 간 줄에 포커스가 따라감', st.key === keys[0], JSON.stringify(st));
  check('B.41 VO-D4 그 줄이 표 상자 안에 보임(열 머리 32 아래 · 바닥 위) · 스크롤됨', st.top >= 32 - 1 && st.bottom >= -1 && st.scroll > before, JSON.stringify(st));
  // 줄이 옮겨 가지 않는 다시 그리기는 스크롤을 바꾸지 않는다
  await p.evaluate(() => { document.querySelector('.vl-main').scrollTop = 0; });
  await goValue('s4');
  await p.evaluate(() => { document.querySelector('.vl-main').scrollTop = 200; });
  await recv(p, { type: 'VAR_TABLE', collections: [G, S], vars: base.map((v) => (v.id === 's2' ? f('s2', 'spacing/2', n('50')) : v)) });
  await p.waitForTimeout(120);
  check('B.41 VO-D4 줄이 그대로면 스크롤 그대로(화면 밖 포커스 줄로 끌어오지 않음)', await p.evaluate(() => Math.abs(document.querySelector('.vl-main').scrollTop - 200) <= 1));
  await p.close();
}
{
  const t_candChanged = 'Spots changed';
  const t_reading = 'Reading selection…';
  console.log('\n— B.16 A 연결 화면 정확성(ia-v4 §4.2 "끈 줄 기억" · "작업 뒤" · 상태표 "연결 실패")');
  const A_CANDS = [
    cand('n1', 'itemSpacing', 'sp8', 'spacing/8'),
    cand('n1', 'paddingLeft', 'sp8', 'spacing/8'),
    cand('n2', 'topLeftRadius', 'r4', 'radius/4', '4'),
    cand('n3', 'fills', 'g9', 'color/gray/900', '#111111', { index: 0 }),
  ];
  const A_TS = [{ styleId: 'S:body', name: 'body/medium', nodeIds: ['t1'] }];
  const aNodes = [{ id: 'n1', name: 'card', type: 'FRAME', depth: 0, parentId: null }, { id: 'n2', name: 'thumb', type: 'FRAME', depth: 1, parentId: 'n1' }, { id: 'n3', name: 'title', type: 'TEXT', depth: 1, parentId: 'n1' }];
  const aAnswer = async (p, cands = A_CANDS, rows = A_TS) => {
    const id = await lastReq(p, 'APPLY');
    await recv(p, { type: 'APPLY_RESULT', preview: true, bound: 0, skipped: 0, reasons: {}, candidates: cands, nodes: aNodes, skips: [], reqId: id });
    await recv(p, tsPrev(id, rows));
    await p.waitForTimeout(60);
  };
  const aOpen = async () => {
    const p = await open(560, 'select');
    await openSel(p);
    await goSub(p, 'bind');
    await p.waitForTimeout(60);
    return p;
  };
  const aOff = async (p, name) => {
    await p.evaluate((name) => { const r = [...document.querySelectorAll('#bindTree .tr')].find((x) => !x.classList.contains('tr-head') && x.textContent.includes(name)); r?.querySelector('.bv-switch')?.click(); }, name);
    await p.waitForTimeout(40);
  };
  /** 줄 켬 — 변수 줄은 변수 이름, 머리는 "H:{이름}"(끈 줄만인 묶음은 처음에 접혀 줄이 숨는다). */
  const aOn = (p) => p.$$eval('#bindTree .tr', (e) => Object.fromEntries(e.map((x) => [x.classList.contains('tr-head') ? 'H:' + x.querySelector('.tr-name')?.textContent.trim() : (x.querySelector('.vchip .al')?.textContent.replace(/^→ /, '') ?? x.querySelector('.tr-name')?.textContent.trim()), x.querySelector('.bv-switch')?.getAttribute('aria-checked') === 'true'])));
  const aOffR = (on) => on['radius/4'] === false || (on['radius/4'] === undefined && on['H:Radius'] === false);
  const aOffTs = (on) => on['body/medium'] === false || (on['body/medium'] === undefined && Object.entries(on).some(([k, v]) => k.startsWith('H:') && /text|스타일/i.test(k) && v === false));
  const aReenter = async (p) => { await p.click('#btnSubBack'); await p.waitForTimeout(40); await goSub(p, 'bind'); await p.waitForTimeout(60); };
  const nApply = async (p) => (await sent(p, 'APPLY')).length;
  const aRetry = (p) => p.$('#applyStatus button');
  {
    // ① A1 — 조용한 찾기 실패 뒤 끈 줄 기억
    const p = await aOpen();
    await aAnswer(p);
    await aOff(p, 'radius/4');
    await aOff(p, 'body/medium');
    let on = await aOn(p);
    check('B.16 A1 준비 — radius · 스타일 줄 끔', aOffR(on) && aOffTs(on) && on['spacing/8'] === true, JSON.stringify(on));
    let n0 = await nApply(p);
    await aReenter(p);
    check('B.16 A1 다시 들어옴 — 조용한 찾기 1개', (await nApply(p)) === n0 + 1 && (await sent(p, 'APPLY')).at(-1).preview);
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY', reqId: await lastReq(p, 'APPLY') });
    await p.waitForTimeout(60);
    check('B.16 A1 조용한 찾기 실패 — 목록 지움 · [다시 시도]', (await p.$$eval('#bindTree .tr', (e) => e.length)) === 0 && !!(await aRetry(p)));
    n0 = await nApply(p);
    await aReenter(p);
    check('B.16 A1 실패 뒤 다시 들어옴 — 조용한 찾기 1개', (await nApply(p)) === n0 + 1);
    await aAnswer(p);
    on = await aOn(p);
    check('B.16 A1 같은 기준 조용한 찾기 성공 — 끈 줄 · 끈 스타일 줄 그대로 꺼짐, 나머지 켬', aOffR(on) && aOffTs(on) && on['spacing/8'] === true && on['color/gray/900'] !== false, JSON.stringify(on));
    check('B.16 A1 — 「후보가 바뀌었어요」 알림 없음', !(await toastText(p)).includes(t_candChanged));
    // 기억은 한 번 쓰면 지움 — 다시 실패 뒤 [다시 시도](사용자 찾기)는 모두 켬
    await aReenter(p);
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY', reqId: await lastReq(p, 'APPLY') });
    await p.waitForTimeout(60);
    await (await aRetry(p)).click();
    await p.waitForTimeout(60);
    check('B.16 A1 [다시 시도] = 사용자 찾기(진행 띠)', await visible(p, '#applyProgress'));
    await aAnswer(p);
    on = await aOn(p);
    check('B.16 A1 [다시 시도] 뒤 — 모두 켬(끈 줄 기억 지움)', Object.values(on).every(Boolean), JSON.stringify(on));
    await p.close();
  }
  {
    // ② A2 — 연결 실패 [다시 시도] = 지금 켠 줄
    const p = await aOpen();
    await aAnswer(p, A_CANDS, []);
    await aOff(p, 'radius/4');
    await p.click('#btnApplyConfirm');
    await p.waitForTimeout(40);
    const first = (await sent(p, 'APPLY_SELECTED')).at(-1);
    check('B.16 A2 준비 — 첫 연결 3곳', first.items.length === 3, `${first.items.length}`);
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY_SELECTED' });
    await p.waitForTimeout(60);
    await aOff(p, 'color/gray/900');
    const btn = await aRetry(p);
    check('B.16 A2 연결 실패 — [다시 시도] 있음', !!btn);
    await btn.click();
    await p.waitForTimeout(40);
    const again = (await sent(p, 'APPLY_SELECTED')).at(-1);
    check('B.16 A2 [다시 시도] — 지금 켠 줄만(spacing 2곳, 끈 color · radius 없음)', again !== first && again.items.length === 2 && again.items.every((x) => x.variableId === 'sp8'), JSON.stringify(again.items.map((x) => x.variableId)));
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY_SELECTED' });
    await p.waitForTimeout(60);
    await p.click('#bindAllOff');
    await p.waitForTimeout(40);
    const on = await aOn(p);
    const allOff = Object.values(on).every((v) => !v);
    const nSel = (await sent(p, 'APPLY_SELECTED')).length;
    await (await aRetry(p)).click();
    await p.waitForTimeout(40);
    check('B.16 A2 모두 끈 뒤 [다시 시도] — 보내지 않음 · 잠금 사유', allOff && (await sent(p, 'APPLY_SELECTED')).length === nSel && (await p.$eval('#applyStatus', (e) => e.textContent)).length > 0, JSON.stringify(on));
    await p.close();
  }
  {
    // ③ A3 — 다른 탭에서 작업 뒤 돌아옴
    const p = await aOpen();
    await aAnswer(p);
    await aOff(p, 'radius/4');
    await b77Work(p);
    const n0 = await nApply(p);
    await p.click('#tabbtn-select');
    await p.waitForTimeout(80);
    check('B.16 A3 작업 뒤 돌아옴 — 목록 지움 · "선택을 읽는 중…" · 진행 띠 없음', (await p.$$eval('#bindTree .tr', (e) => e.length)) === 0 && (await emptyText(p)) === t_reading && !(await visible(p, '#applyProgress')), `${await emptyText(p)}`);
    check('B.16 A3 — [연결] 잠김', await locked(p, '#btnApplyConfirm'));
    check('B.16 A3 — 조용한 찾기 1개', (await nApply(p)) === n0 + 1 && (await sent(p, 'APPLY')).at(-1).preview, `${(await nApply(p)) - n0}`);
    await recv(p, { type: 'PROGRESS', op: 'bind', done: 10, total: 100 });
    await p.waitForTimeout(30);
    check('B.16 A5 조용한 찾기 진행 — 진행 띠 숨김', !(await visible(p, '#applyProgress')));
    await aAnswer(p);
    const on = await aOn(p);
    check('B.16 A3 응답 뒤 — 끈 줄 이어받음 · 알림 없음', aOffR(on) && on['spacing/8'] === true && !(await toastText(p)).includes(t_candChanged), JSON.stringify(on));
    // 연결 성공 → 첫 화면 → 다시 들어가면 모두 켬
    await p.click('#btnApplyConfirm');
    await p.waitForTimeout(40);
    const ls = (await sent(p, 'APPLY_SELECTED')).at(-1);
    await recv(p, { type: 'APPLY_RESULT', bound: ls.items.length, skipped: 0, reasons: {}, reqId: ls.reqId });
    await p.waitForTimeout(60);
    await goSub(p, 'bind');
    await p.waitForTimeout(60);
    await aAnswer(p);
    const on2 = await aOn(p);
    check('B.16 A3 연결 성공 뒤 다시 들어옴 — 모두 켬', Object.values(on2).every(Boolean), JSON.stringify(on2));
    await p.close();
  }
  {
    // ③ A3 — 연결 화면에 있는 채 작업이 끝남 · 포커스 → ←
    const p = await aOpen();
    await aAnswer(p);
    await p.click('#tabbtn-variables');
    await p.waitForTimeout(40);
    await p.click('#varSide [data-key="side:col:g"]');
    await p.waitForTimeout(30);
    await p.click('.vf-n[data-id="sp8"]');
    const av = (await sent(p, 'APPLY_VARIABLE')).at(-1);
    await p.click('#tabbtn-select');
    await p.waitForTimeout(60);
    // 같은 기준 · 결과 있음 — 돌아와 조용히 다시 찾은 것에 답해 트리를 둔다
    if ((await p.$$eval('#bindTree .tr', (e) => e.length)) === 0) await aAnswer(p);
    await p.evaluate(() => document.querySelector('#bindTree [data-tkey][tabindex="0"]')?.focus());
    const before = await p.evaluate(() => !!document.activeElement?.closest('#bindTree'));
    const n0 = await nApply(p);
    await recv(p, { type: 'VARIABLE_APPLIED', reqId: av.reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'spacing/8' });
    await p.waitForTimeout(60);
    check('B.16 A3 연결 화면에서 작업 끝 — 바로 지움 · 조용한 찾기 1개', (await p.$$eval('#bindTree .tr', (e) => e.length)) === 0 && (await nApply(p)) === n0 + 1, `${(await nApply(p)) - n0}`);
    check('B.16 A3 트리 줄 포커스 → ←', before && (await p.evaluate(() => document.activeElement?.id)) === 'btnSubBack');
    await aAnswer(p);
    check('B.16 A3 응답 뒤에도 포커스 ←', (await p.evaluate(() => document.activeElement?.id)) === 'btnSubBack');
    await p.close();
  }
  {
    // ③ A3 — [읽기](사용자 찾기) 진행 중에 작업이 끝남 → 끝까지 받고 그리지 않음 → 두 응답 뒤 조용히 1번
    const p = await aOpen();
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY', reqId: await lastReq(p, 'APPLY') });
    await p.waitForTimeout(40);
    await (await aRetry(p)).click(); // 사용자 찾기 — 나가 있음
    await p.waitForTimeout(40);
    await p.click('#tabbtn-variables');
    await p.waitForTimeout(40);
    await p.click('#varSide [data-key="side:col:g"]');
    await p.waitForTimeout(30);
    await p.click('.vf-n[data-id="sp8"]');
    await p.waitForTimeout(30);
    const av = (await sent(p, 'APPLY_VARIABLE')).at(-1);
    await p.click('#tabbtn-select');
    await p.waitForTimeout(40);
    const userReq = await lastReq(p, 'APPLY');
    const n0 = await nApply(p);
    await recv(p, { type: 'VARIABLE_APPLIED', reqId: av.reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'spacing/8' });
    await p.waitForTimeout(60);
    check('B.16 A3 사용자 찾기 중 작업 끝 — 그 찾기 그대로(진행 띠 · APPLY 추가 없음)', (await nApply(p)) === n0 && await visible(p, '#applyProgress'), `${(await nApply(p)) - n0}`);
    await recv(p, { type: 'APPLY_RESULT', preview: true, bound: 0, skipped: 0, reasons: {}, candidates: A_CANDS, nodes: aNodes, skips: [], reqId: userReq });
    await p.waitForTimeout(40);
    check('B.16 A3 변수 응답 뒤 · 스타일 응답 전 — APPLY 추가 없음', (await nApply(p)) === n0, `${(await nApply(p)) - n0}`);
    await recv(p, tsPrev(userReq, []));
    await p.waitForTimeout(60);
    check('B.16 A3 두 응답 뒤 — 그리지 않음 · 조용한 APPLY 1개', (await p.$$eval('#bindTree .tr', (e) => e.length)) === 0 && (await nApply(p)) === n0 + 1 && (await sent(p, 'APPLY')).at(-1).reqId !== userReq, `${(await nApply(p)) - n0}`);
    await p.close();
  }
  {
    // ④ A4 — 최소화 중 작업 끝 → 펼침
    const p = await aOpen();
    await aAnswer(p);
    await aOff(p, 'radius/4');
    await p.click('#tabbtn-variables');
    await p.waitForTimeout(40);
    await p.click('#varSide [data-key="side:col:g"]');
    await p.waitForTimeout(30);
    await p.click('.vf-n[data-id="sp8"]');
    const av = (await sent(p, 'APPLY_VARIABLE')).at(-1);
    await p.click('#tabbtn-select');
    await p.waitForTimeout(60);
    if ((await p.$$eval('#bindTree .tr', (e) => e.length)) === 0) await aAnswer(p);
    await p.click('#btnMinimize');
    await p.waitForTimeout(40);
    await recv(p, { type: 'VARIABLE_APPLIED', reqId: av.reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'spacing/8' });
    await p.waitForTimeout(40);
    const n0 = await nApply(p);
    const v0 = (await sent(p, 'GET_VAR_TABLE')).length;
    await p.click('#btnExpand');
    await p.waitForTimeout(80);
    check('B.16 A4 펼침 — 목록 지움 · 조용한 찾기 1개 · 진행 띠 없음', (await p.$$eval('#bindTree .tr', (e) => e.length)) === 0 && (await nApply(p)) === n0 + 1 && !(await visible(p, '#applyProgress')), `${(await nApply(p)) - n0}`);
    check('B.16 A4 펼침 — GET_VAR_TABLE 1개', (await sent(p, 'GET_VAR_TABLE')).length === v0 + 1, `${(await sent(p, 'GET_VAR_TABLE')).length - v0}`);
    await aAnswer(p);
    const on = await aOn(p);
    check('B.16 A4 응답 뒤 — 끈 줄 이어받음', aOffR(on) && on['spacing/8'] === true, JSON.stringify(on));
    await p.close();
  }
  {
    // ⑥ A6 — 목록 기준이 없으면(플러그인이 만든 선택만) 연결 화면에 들어가지 않고 찾지 않는다
    const p = await open(560, 'select');
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(1, 0), selfSelect: true });
    await p.waitForTimeout(450);
    const base = await p.evaluate(() => document.querySelector('#selBase')?.textContent ?? '');
    const n0 = (await sent(p, 'APPLY')).length;
    await goSub(p, 'bind');
    await p.waitForTimeout(60);
    check('B.16 A6 기준 없음 + 선택 있음 → 첫 화면 · APPLY 없음', (await visible(p, '#selHome')) && (await sent(p, 'APPLY')).length === n0, `base=${base} apply=${(await sent(p, 'APPLY')).length - n0}`);
    await p.close();
  }
  {
    // ⑤ A5 — 사용자 찾기면 진행 띠 보임
    const p = await aOpen();
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY', reqId: await lastReq(p, 'APPLY') });
    await p.waitForTimeout(40);
    await (await aRetry(p)).click();
    await p.waitForTimeout(40);
    await recv(p, { type: 'PROGRESS', op: 'bind', done: 10, total: 100 });
    await p.waitForTimeout(30);
    check('B.16 A5 사용자 찾기 진행 — 진행 띠 · 진행 글', (await visible(p, '#applyProgress')) && (await p.$eval('#applyProgressText', (e) => e.textContent)).includes('10'));
    await p.close();
  }
}
/* ---------- B.16 B — 만들기 결과 · 문구(ia-v4 B.16 "B — 만들기 결과 · 문구 PR" ①–⑧) ---------- */
{
  console.log('\n— B.16 B 만들기 결과 · 문구(ia-v4 §2.6 · §4.3 · §4.6)');
  const T1 = [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 1 }];
  const STY1 = [{ name: 'body/medium', fontSize: 14, lineHeight: 20, letterSpacing: 0, family: 'Inter', style: 'Regular', count: 3, nodeIds: ['t1'] }];
  const DKV = { type: 'VARIABLES', vars: [{ id: 'v1', name: 'spacing/card/gap', owned: 'semantic', resolvedType: 'FLOAT' }], collections: [] };
  const reply = async (p, type, m) => { await p.waitForTimeout(30); const q = (await sent(p, type)).filter((x) => !x.preview).at(-1); await recv(p, { ...m, reqId: q?.reqId }); };
  const setOpt = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.checked !== v) e.click(); }, [id, v]);
  const resRows = (p) => p.$$eval('#makeResults .mk-res', (e) => e.map((x) => [x.querySelector('.tr-name')?.textContent ?? '', x.querySelector('.tr-cnt')?.textContent ?? '', x.title || x.querySelector('[title]')?.getAttribute('title') || '']));
  const created = { type: 'CREATE_RESULT', created: 1, updated: 0, summary: '', roles: 1, skippedManual: 0 };
  const darkWarn = { type: 'DARK_MODE_RESULT', targets: 0, filled: 0 };
  /** 유료 · 만들기 화면 · 추출 + 후보 + 미리보기까지. styleOn이면 텍스트 스타일 줄을 켠다. */
  async function bReady(p, { tokens = T1, styles = [], styleOn = false, ids = ['bw1'] } = {}) {
    await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
    await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
    await recv(p, { ...sel(1, 0), ids });
    await goSub(p, 'make');
    await p.waitForTimeout(30);
    await recv(p, { type: 'EXTRACT_RESULT', reqId: (await sent(p, 'EXTRACT')).at(-1).reqId, warnings: [], selection: 1, tokens });
    await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(p, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles });
    await p.waitForTimeout(30);
    if (tokens.length) await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).at(-1).reqId, preview: true, created: tokens.length, updated: 0, summary: '', roles: 1, skippedManual: 0, tokenStates: Object.fromEntries(tokens.map((tk) => [tk.name, { state: 'new' }])), roleRows: [] });
    await p.waitForTimeout(30);
    if (styleOn) {
      await p.click('#makeTab-ts'); await p.waitForTimeout(20);
      await p.click('#makeTree [data-tkey^="t:"] .bv-switch'); await p.waitForTimeout(20);
      if (tokens.length) { await p.click('#makeTab-global'); await p.waitForTimeout(20); }
    }
  }

  // ① B1 — 연결 중 카드 3 [연결 풀기] 잠금 사유 = bind.waitLink
  {
    const p = await open(560, 'select');
    await b64Setup(p);
    await p.click('[data-k="todo-link"]');
    await p.waitForTimeout(40);
    await p.click('#btnApplyConfirm');
    await p.waitForTimeout(40);
    const linking = (await sent(p, 'APPLY_SELECTED')).length === 1;
    await p.click('#btnSubBack');
    await p.waitForTimeout(40);
    const msg = await lockMsg(p, '[data-k="unbind"]');
    check('B.16 B1 연결 중 카드 3 [연결 풀기] — 잠금 · 사유 "연결이 끝나면 다시 해 주세요"', linking && (await locked(p, '[data-k="unbind"]')) && msg === 'Wait for “Connect” to finish' && (await sent(p, 'UNBIND_DELETED')).length === 0, `${linking} / ${msg}`);
    await p.close();
  }
  // ② B3 — 최소화 중 [읽기] 찾기 실패 → "찾기 실패"
  {
    const p = await open(560, 'select');
    await recv(p, { ...PREREQ, tierVars: 5, otherVars: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(1, 2), scanned: 505, ids: ['b3:1'] });
    await p.waitForTimeout(450);
    await p.click('[data-k="read"]');
    await p.waitForTimeout(30);
    const ap = (await sent(p, 'APPLY')).at(-1);
    await p.click('#btnMinimize');
    await p.waitForTimeout(30);
    await recv(p, { type: 'ERROR', op: 'APPLY', reqId: ap.reqId, message: 'boom' });
    await p.waitForTimeout(30);
    await p.click('#btnExpand');
    await p.waitForTimeout(60);
    check('B.16 B3 최소화 중 [읽기] 찾기 실패 → 펼친 뒤 Toast "찾기 실패"(연결 실패 아님)', (await toastText(p)) === 'Find failed', await toastText(p));
    await p.close();
  }
  // ② B2 — 실행 중 잠금 사유 · 최소화 중 실행 실패 줄 "변수 만들기" / ⑧ B9 — 결과 화면이 있으면 [보기]가 가드 없이
  {
    const p = await open(560, 'select');
    await bReady(p);
    await setOpt(p, 'makeOptDark', true); await setOpt(p, 'makeOptLink', false); await setOpt(p, 'makeOptRename', false);
    await p.click('#btnMakeRun');
    await reply(p, 'CREATE_TOKENS', created);
    await reply(p, 'GET_VARIABLES', DKV);
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await p.click('#tabbtn-variables');
    await p.waitForTimeout(40);
    const why = await lockMsg(p, '#btnVarUnused');
    check('B.16 B2 실행 중 다른 쓰기 버튼 잠금 사유 "변수 만들기 작업이 끝나면 다시 해 주세요"', why === 'Wait for “Create variables” to finish', why);
    await p.click('#tabbtn-select');
    await p.waitForTimeout(30);
    await p.click('#btnMinimize');
    await p.waitForTimeout(30);
    await recv(p, { ...sel(0, 0), count: 0, ids: [] }); // 선택 풀림 — 기준 없음
    await reply(p, 'GENERATE_DARK_MODE', darkWarn);
    await p.waitForTimeout(60);
    await p.click('#btnExpand');
    await p.waitForTimeout(60);
    check('B.16 B2 최소화 중 실행 실패 → 펼친 뒤 Toast "변수 만들기 실패"', (await toastText(p)) === 'Create variables failed', await toastText(p));
    await p.evaluate(() => [...document.querySelectorAll('#toastHost button')].find((b) => b.textContent.includes('View'))?.click());
    await p.waitForTimeout(60);
    check('B.16 B9 기준 없음 · 결과 화면 있음 → [보기] = 만들기 결과 화면("선택이 없어요" Toast 없음)', (await visible(p, '#makeResults')) && !(await toastText(p)).includes('Nothing selected'), await toastText(p));
    await p.close();
  }
  // ③ B4 — (가) 결과 줄 툴팁 = noRow → missing → notes (나) 다 됨 Toast 툴팁 = missing → notes · notes만이면 글에 "알림" 없음
  {
    const tsRes = (extra) => ({ type: 'TEXT_STYLES_RESULT', created: 1, updated: 0, bound: 0, applied: 0, applySkipped: 0, ...extra });
    const p = await open(560, 'select');
    await bReady(p, { styles: STY1, styleOn: true });
    await setOpt(p, 'makeOptDark', true); await setOpt(p, 'makeOptLink', false); await setOpt(p, 'makeOptRename', false);
    await p.click('#btnMakeRun');
    await reply(p, 'CREATE_TOKENS', created);
    await reply(p, 'GET_VARIABLES', DKV);
    await reply(p, 'GENERATE_DARK_MODE', darkWarn);
    await reply(p, 'CREATE_TEXT_STYLES', tsRes({ noRow: 1, missing: ['F'], notes: ['a'] }));
    await p.waitForTimeout(80);
    const tsRow = (await resRows(p)).find((r) => r[0] === 'Text styles');
    check('B.16 B4 (가) 결과 줄 툴팁 = noRow 줄 · F · a(빈 줄로 나눔)', tsRow?.[2] === '1 text style uses plain values — no Global row\n\nF\n\na', JSON.stringify(tsRow));
    await p.close();
    for (const [extra, tip, hasAlert] of [[{ missing: ['F'], notes: ['a'] }, 'F\n\na', true], [{ missing: [], notes: ['a'] }, 'a', false]]) {
      const q = await open(560, 'select');
      await bReady(q, { styles: STY1, styleOn: true });
      await setOpt(q, 'makeOptDark', false); await setOpt(q, 'makeOptLink', false); await setOpt(q, 'makeOptRename', false);
      await q.click('#btnMakeRun');
      await reply(q, 'CREATE_TOKENS', created);
      await reply(q, 'CREATE_TEXT_STYLES', tsRes({ noRow: 1, ...extra }));
      await q.waitForTimeout(100);
      check(`B.16 B4 (나) 다 됨 Toast 툴팁 = ${JSON.stringify(tip)}(noRow 없음) · "확인할 것" ${hasAlert ? '있음' : '없음'}`, (await toastTip(q)) === tip && (await toastText(q)).includes('to check') === hasAlert, `${await toastText(q)} / ${JSON.stringify(await toastTip(q))}`);
      await q.close();
    }
  }
  // ④ B5 — 트리가 있는 만들기 화면에서 다시 읽기 → 만들 수 비움 · [변수 만들기], 선택 없음도 같음
  {
    const p = await open(560, 'select');
    await bReady(p);
    const before = [await p.textContent('#makeCount'), await p.textContent('#btnMakeRun')];
    await recv(p, { ...sel(1, 0), ids: ['bw5'] }); // 기준이 바뀜 → 다시 읽기
    await p.waitForTimeout(400);
    const reading = [await p.textContent('#makeCount'), await p.textContent('#btnMakeRun'), await lockMsg(p, '#btnMakeRun')];
    await recv(p, { ...sel(0, 0), count: 0, ids: [] });
    await p.waitForTimeout(400);
    const none = [await p.textContent('#makeCount'), await p.textContent('#btnMakeRun')];
    check('B.16 B5 다시 읽는 중 — 만들 수 비움 · 버튼 "변수 만들기" · 사유 "선택을 읽는 중…"', before[0] !== '' && before[1] !== 'Create variables' && reading[0] === '' && reading[1] === 'Create variables' && reading[2] === 'Reading selection…', JSON.stringify({ before, reading }));
    check('B.16 B5 선택 없음 — 만들 수 비움 · 버튼 "변수 만들기"', none[0] === '' && none[1] === 'Create variables', JSON.stringify(none));
    await p.close();
  }
  // ⑤ B6 — 유료 추출 0개 응답이 먼저 → 뼈대 → 후보 0 응답 뒤 make.zero
  {
    const p = await open(560, 'select');
    await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
    await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
    await recv(p, { ...sel(1, 0), ids: ['bw6'] });
    await goSub(p, 'make');
    await p.waitForTimeout(30);
    await recv(p, { type: 'EXTRACT_RESULT', reqId: (await sent(p, 'EXTRACT')).at(-1).reqId, warnings: [], selection: 1, tokens: [] });
    await p.waitForTimeout(30);
    const early = await p.$eval('#makeEmpty', (e) => !e.hidden && e.textContent.includes('No values found'));
    await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(p, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles: [] });
    await p.waitForTimeout(30);
    const late = await p.$eval('#makeEmpty', (e) => !e.hidden && e.textContent.includes('No values found in this selection'));
    check('B.16 B6 추출 0개가 먼저 와도 후보 응답 전에는 "찾은 값 없음" 아님 → 후보 0 응답 뒤 make.zero', !early && late, JSON.stringify({ early, late }));
    await p.close();
  }
  // ⑥ B7 — "껐음"은 끈 단계만: (가) 켠 Global 0 · 스타일 ≥1 (나) Global ≥1 · 스타일 0, 둘 다 바로 연결 끔 · 다크 ⚠
  for (const [label, opts, want] of [['(가) 켠 Global 0 · 스타일 1', { tokens: [], styles: STY1, styleOn: true }, 'Create'], ['(나) Global 1 · 켠 스타일 0', { styles: STY1 }, 'Text styles']]) {
    const p = await open(560, 'select');
    await bReady(p, opts);
    await setOpt(p, 'makeOptDark', true); await setOpt(p, 'makeOptLink', false); await setOpt(p, 'makeOptRename', false);
    await p.click('#btnMakeRun');
    if (opts.tokens?.length !== 0) await reply(p, 'CREATE_TOKENS', created);
    await reply(p, 'GET_VARIABLES', DKV);
    await reply(p, 'GENERATE_DARK_MODE', darkWarn);
    if (opts.styleOn) await reply(p, 'CREATE_TEXT_STYLES', { type: 'TEXT_STYLES_RESULT', created: 1, updated: 0, bound: 0, missing: [], notes: [], applied: 0, applySkipped: 0 });
    await p.waitForTimeout(80);
    const rows = await resRows(p);
    const names = rows.map((r) => r[0]);
    check(`B.16 B7 ${label} — 돌지 않은 ${want} 줄 없음 · 연결 · 이름 정리만 "껐음"`, !names.includes(want) && rows.filter((r) => r[1] === 'Turned off').map((r) => r[0]).join(',') === 'Connect,Rename layers', JSON.stringify(rows));
    await p.close();
  }
  // ⑦ B8 — GENERATE_DARK_MODE 대기 중 [취소] → ⚠ → 남은 켠 단계 "취소해서 건너뜀" · 취소 경고 줄 없음 / ERROR면 stoppedPrev
  for (const err of [false, true]) {
    const p = await open(560, 'select');
    await bReady(p, { styles: STY1, styleOn: true });
    await setOpt(p, 'makeOptDark', true); await setOpt(p, 'makeOptLink', true); await setOpt(p, 'makeOptRename', true);
    await p.click('#btnMakeRun');
    await reply(p, 'CREATE_TOKENS', created);
    await reply(p, 'GET_VARIABLES', DKV);
    await p.waitForTimeout(30);
    await p.click('#btnMakeCancel');
    if (err) await recv(p, { type: 'ERROR', op: 'GENERATE_DARK_MODE', reqId: (await sent(p, 'GENERATE_DARK_MODE')).at(-1).reqId, message: 'boom' });
    else await reply(p, 'GENERATE_DARK_MODE', darkWarn);
    await p.waitForTimeout(80);
    const rows = await resRows(p);
    const rest = rows.filter((r) => ['Text styles', 'Connect', 'Rename layers'].includes(r[0])).map((r) => r[1]);
    const want = err ? 'Skipped — previous step stopped' : 'Skipped — canceled';
    check(`B.16 B8 다크 대기 중 [취소] → ${err ? 'ERROR' : '⚠'} → 결과 화면 · 텍스트 스타일 · 연결 · 이름 정리 "${want}" · 취소 경고 줄 없음`, (await visible(p, '#makeResults')) && rest.length === 3 && rest.every((x) => x === want) && !(await visible(p, '#makeWarn')) && (await sent(p, 'CREATE_TEXT_STYLES')).length === 0, JSON.stringify(rows));
    await p.close();
  }
}

/* ---------- B.16 C 변수 탭 빈 상태 · 삭제 뒤 포커스(ia-v4 §4.6 "빈 상태" · §4.9 "삭제" · B.16 C) ---------- */
{
  const CG = { id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'm', name: 'Mode 1' }], defaultModeId: 'm', tierWhy: { kind: 'owned' } };
  const CS = { id: 's', name: 'Semantic', tier: 2, modes: [{ modeId: 'l', name: 'Light' }], defaultModeId: 'l', tierWhy: { kind: 'owned' } };
  const col = (id, name, hex) => ({ id, name, collectionId: 'g', type: 'COLOR', values: { m: { kind: 'color', hex } }, scopes: [], description: '' });
  const GV = [col('g0', 'color/gray/0', '#FFFFFF'), col('g5', 'color/gray/500', '#667085'), col('g9', 'color/gray/900', '#111111'), col('b5', 'color/blue/500', '#2E90FA')];
  const TX = { id: 'tx', name: 'color/text/default', collectionId: 's', type: 'COLOR', values: { l: { kind: 'alias', aliasId: 'g9', aliasName: 'color/gray/900' } }, scopes: [], description: '' };
  const act = (p) => p.evaluate(() => { const a = document.activeElement; return a?.id || a?.dataset?.key || a?.tagName || ''; });
  const modalText = (p) => p.evaluate(() => document.querySelector('.modal .ed-plain')?.textContent ?? '');
  const createLocked = (p) => p.evaluate(() => [...document.querySelectorAll('.modal button')].find((b) => b.textContent.startsWith('Create'))?.getAttribute('aria-disabled') === 'true');
  const cancelModal = (p) => p.click('.modal button >> text=Cancel');
  /** 행 메뉴 › 삭제 › [삭제] → DELETE_VARIABLE · VARIABLE_DELETED. 표는 부르는 쪽이 보낸다. */
  async function delVar(p, id) {
    await rightClick(p, `.vf-n[data-id="${id}"]`);
    await p.click('.ctx-menu button >> text=Delete');
    await p.click('.modal button.danger');
    const d = (await sent(p, 'DELETE_VARIABLE')).at(-1);
    await recv(p, { type: 'VARIABLE_DELETED', reqId: d.reqId, id });
    await p.waitForTimeout(30);
  }
  {
    // ① (가) 컬렉션 · 변수 0개 · 선택 없음 → 안내 줄 [＋ 변수 만들기] · (라) 만든 뒤 새 줄 · (마) 열린 채 목록으로 바뀐 뒤 [취소]
    const p = await open(560, 'variables');
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
    await p.waitForTimeout(30);
    check('B.16 C1 (가) 빈 상태 [＋ 변수 만들기] 보임 · plus 아이콘 · 잠기지 않음 · 머리 줄 · 하단 줄 숨김', (await visible(p, '#btnVarEmptyCreate')) && (await p.$('#btnVarEmptyCreate svg')) !== null && !(await locked(p, '#btnVarEmptyCreate')) && !(await visible(p, '#varSearch')) && !(await visible(p, '#btnCreateVar')));
    check('B.16 C1 (가) 선택 없음 — [선택에서 변수 만들기]만 잠김', await locked(p, '#btnVarEmptyMake'));
    await p.click('#btnVarEmptyCreate');
    await p.waitForTimeout(30);
    check('B.16 C1 (가) 누르면 새 변수 팝업 · 컬렉션 "Variables (새로 만듦)"', (await modalText(p)).includes('Variables (new)'), await modalText(p));
    await cancelModal(p);
    await p.waitForTimeout(30);
    check('B.16 C1 (가) [취소] → 포커스 빈 상태 [＋ 변수 만들기]', (await act(p)) === 'btnVarEmptyCreate', await act(p));
    // (라)
    await p.click('#btnVarEmptyCreate');
    await p.fill('.modal .ed-field input >> nth=0', 'spacing/8');
    await p.fill('.modal .ed-field input >> nth=1', '8');
    await p.click('.modal button >> text=Create');
    const cv = (await sent(p, 'CREATE_VARIABLE')).at(-1);
    if (cv) {
      await recv(p, { type: 'VARIABLE_CREATED', reqId: cv.reqId, id: 'n1' });
      await recv(p, { type: 'VAR_TABLE', collections: [CG], vars: [{ id: 'n1', name: 'spacing/8', collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: '8' } }, scopes: [], description: '' }] });
      await p.waitForTimeout(40);
    }
    check('B.16 C1 (라) 만든 뒤 표 → 목록 · 새 줄 이름 칸 포커스', !!cv && (await visible(p, '#varList')) && (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'n1', `${JSON.stringify(cv)} ${await act(p)}`);
    // (마) 빈 상태에서 팝업을 연 채 다른 곳에서 변수가 생김 → 목록 → [취소] → 하단 단추
    await recv(p, { type: 'VAR_TABLE', collections: [CG], vars: [] });
    await p.waitForTimeout(30);
    await p.click('#btnVarEmptyCreate');
    await p.waitForTimeout(30);
    await recv(p, { type: 'VAR_TABLE', collections: [CG], vars: [GV[0]] });
    await p.waitForTimeout(30);
    await cancelModal(p);
    await p.waitForTimeout(30);
    check('B.16 C1 (마) 연 단추가 숨으면 [취소] 뒤 보이는 하단 [＋ 변수 만들기]', (await act(p)) === 'btnCreateVar', await act(p));
    await p.close();
  }
  {
    // ① (나) 유료 · Global 고른 뒤 마지막 변수 삭제(Semantic도 0) → 빈 상태 단추 포커스 · 새 변수 컬렉션 = Global
    const p = await open(560, 'variables');
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: [CS, CG], vars: [GV[0]] });
    await p.click('#varSide [data-key="side:col:g"]');
    await p.fill('#varSearch', 'gray');
    await p.waitForTimeout(30);
    await delVar(p, 'g0');
    await recv(p, { type: 'VAR_TABLE', collections: [CS, CG], vars: [] });
    await p.waitForTimeout(40);
    check('B.16 C3 (다) 마지막 변수 삭제 → 빈 상태 [＋ 변수 만들기] 포커스 · 검색어 지움', (await act(p)) === 'btnVarEmptyCreate' && (await p.inputValue('#varSearch')) === '', `${await act(p)} "${await p.inputValue('#varSearch')}"`);
    await p.click('#btnVarEmptyCreate');
    await p.waitForTimeout(30);
    check('B.16 C1 (나) 유료 — 새 변수 컬렉션 = 기억한 고른 컬렉션(Global)', (await modalText(p)).includes('Global') && !(await createLocked(p)), await modalText(p));
    await p.close();
  }
  {
    // ① (다) 무료 · 플러그인 Semantic + 플러그인 Global만(변수 0) → Global · 잠기지 않음
    const p = await open(560, 'variables');
    await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: [CS, CG], vars: [] });
    await p.waitForTimeout(30);
    await p.click('#btnVarEmptyCreate');
    await p.waitForTimeout(30);
    const mt = await modalText(p);
    check('B.16 C1 (다) 무료 빈 상태 — 플러그인 Semantic을 피해 Global · [만들기] 잠기지 않음', mt.includes('Global') && !(await createLocked(p)), mt);
    await p.close();
  }
  {
    // ② C2 · ③ C3 (가)(나)(라)
    const p = await open(560, 'variables');
    await recv(p, PREREQ);
    const T = (vars) => recv(p, { type: 'VAR_TABLE', collections: [CS, CG], vars });
    await T([TX, ...GV]);
    await p.click('#varSide [data-key="side:col:g"]');
    await p.waitForTimeout(30);
    const grpKey = await p.$eval('#varSide [data-key^="side:grp:g|color"]', (e) => e.dataset.key).catch(() => null);
    if (grpKey) await p.click(`#varSide [data-key="${grpKey}"]`);
    await p.fill('#varSearch', 'gray');
    await p.waitForTimeout(30);
    const selBefore = await sideAria(p);
    await delVar(p, 'g5');
    await T([TX, ...GV].filter((v) => v.id !== 'g5'));
    await p.waitForTimeout(40);
    check('B.16 C2 검색 중 삭제 — 검색어 "gray" · 고른 컬렉션 · 그룹 거름 그대로 · 다음 줄(900) 포커스', (await p.inputValue('#varSearch')) === 'gray' && (await sideSelected(p)) === 'side:col:g' && (await sideAria(p)) === selBefore && (await p.evaluate(() => document.activeElement?.dataset?.id)) === 'g9', `${await p.inputValue('#varSearch')} ${await sideSelected(p)} ${selBefore}→${await sideAria(p)} ${await act(p)}`);
    // 다음 · 이전이 같은 그룹이 아님 → 첫 항목
    await p.fill('#varSearch', '500');
    await T([TX, ...GV]);
    await p.waitForTimeout(30);
    await delVar(p, 'g5');
    // (라) 지운 id가 남은 표가 먼저 오면 기다림
    await T([TX, ...GV]);
    await p.waitForTimeout(30);
    const pending = await p.evaluate(() => document.activeElement?.dataset?.id);
    await T([TX, ...GV].filter((v) => v.id !== 'g5'));
    await p.waitForTimeout(40);
    const first = await p.evaluate(() => document.querySelector('#varTree [data-key^="v:"]')?.dataset.key);
    check('B.16 C2 다음 · 이전이 같은 그룹 아님 → 첫 항목 · 검색어 그대로', first === 'v:b5' && (await act(p)) === 'v:b5' && (await p.inputValue('#varSearch')) === '500', `${first} ${await act(p)}`);
    check('B.16 C3 (라) 지운 id가 남은 표에서는 포커스를 옮기지 않음', pending !== 'b5', String(pending));
    // ③ (가) 검색 중 마지막 결과 삭제 → 검색 칸
    await p.fill('#varSearch', 'gray/9');
    await p.waitForTimeout(30);
    await delVar(p, 'g9');
    await T([TX, GV[0], GV[3]]);
    await p.waitForTimeout(40);
    check('B.16 C3 (가) 검색 중 마지막 결과 삭제 → 검색 칸', (await act(p)) === 'varSearch' && (await p.inputValue('#varSearch')) === 'gray/9', await act(p));
    // ③ (나) 고른 컬렉션의 마지막 변수(다른 컬렉션엔 남음) → 사이드바 "모든 변수"(펴 있음)
    await p.click('#btnSearchClear');
    await p.click('#varSide [data-key="side:col:s"]');
    await p.waitForTimeout(30);
    await delVar(p, 'tx');
    await T([GV[0], GV[3]]);
    await p.waitForTimeout(40);
    check('B.16 C3 (나) 고른 컬렉션만 빔 → 사이드바 side:all:s', (await act(p)) === 'side:all:s', await act(p));
    // 회귀: 복제 뒤는 검색을 지움(revealVar 그대로)
    await p.close();
  }
  {
    // ③ (마) [안 쓰는 변수 찾기]로 모두 지워 0개 → 빈 상태 [＋ 변수 만들기]
    const p = await open(560, 'variables');
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: [CG], vars: [GV[0]] });
    await p.click('#btnVarUnused');
    await p.waitForTimeout(30);
    const scan = (await sent(p, 'SCAN_UNUSED_VARS')).at(-1);
    await recv(p, { type: 'UNUSED_VARS', reqId: scan.reqId, items: [{ id: 'g0', kind: 'none' }], pages: 1, layers: 1 });
    await p.waitForTimeout(30);
    await p.click('.modal .unused-tree .tr-row .bv-switch');
    await p.click('.modal [data-unused="delete"]');
    await p.waitForTimeout(30);
    const del = (await sent(p, 'DELETE_VARIABLES')).at(-1);
    await recv(p, { type: 'VARIABLES_DELETED', reqId: del.reqId, deleted: 1, skipped: 0, failed: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: [CG], vars: [] });
    await p.waitForTimeout(40);
    check('B.16 C3 (마) 안 쓰는 변수로 모두 지워 0개 → 빈 상태 [＋ 변수 만들기] 포커스', (await act(p)) === 'btnVarEmptyCreate', await act(p));
    await p.close();
  }
}


/* ---------- B.16 D 포커스(ia-v4 B.16 D · §4.2 · §4.3 · §4.4 "포커스") ---------- */
{
  console.log('\n— B.16 D 포커스(ia-v4 §4.2 · §4.3 · §4.4)');
  const foc = (p) => p.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return 'BODY';
    if (a.classList.contains('retry-btn')) return 'retry:' + (a.closest('[id]')?.id ?? '');
    if (a.closest('#renameEmpty')) return 'renameEmpty:' + a.textContent.trim();
    if (a.closest('#makeEmpty')) return 'makeEmpty:' + a.textContent.trim();
    if (a.closest('#bindEmpty')) return 'bindEmpty:' + a.textContent.trim();
    const row = a.closest('[data-tkey]');
    if (row && a.closest('.tr')) return 'row:' + row.closest('[id]').id;
    return a.id || a.dataset?.k || a.className || a.tagName;
  });
  const D_CANDS = [cand('n1', 'itemSpacing', 'sp8', 'spacing/8'), cand('n1', 'paddingLeft', 'sp8', 'spacing/8')];
  const dAnswer = async (p, cands = D_CANDS, rows = []) => {
    const id = await lastReq(p, 'APPLY');
    await recv(p, { type: 'APPLY_RESULT', preview: true, bound: 0, skipped: 0, reasons: {}, candidates: cands, nodes, skips: [], reqId: id });
    await recv(p, tsPrev(id, rows));
    await p.waitForTimeout(60);
  };
  const dBind = async () => {
    const p = await open(560, 'select');
    await openSel(p);
    await goSub(p, 'bind');
    await p.waitForTimeout(60);
    await dAnswer(p);
    return p;
  };
  // ① D1 — 연결 실패 [다시 시도] → 다시 실패 → 새 [다시 시도]
  {
    const p = await dBind();
    await p.click('#btnApplyConfirm');
    await p.waitForTimeout(40);
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY_SELECTED' });
    await p.waitForTimeout(40);
    await p.focus('#applyStatus .retry-btn');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(40);
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY_SELECTED' });
    await p.waitForTimeout(40);
    check('B.16 D1 [다시 시도] 뒤 다시 연결 실패 → 포커스 새 [다시 시도]', (await foc(p)) === 'retry:applyStatus', await foc(p));
    await p.keyboard.press('Enter');
    await p.waitForTimeout(40);
    await recv(p, { type: 'ERROR', message: 'read-only', op: 'APPLY_SELECTED' });
    await p.waitForTimeout(40);
    check('B.16 D1 다시 할 수 없는 오류 → 판정 주 버튼 [{o}곳 연결]', (await p.$('#applyStatus .retry-btn')) === null && (await foc(p)) === 'btnApplyConfirm', await foc(p));
    await p.click('#btnApplyConfirm');
    await p.waitForTimeout(40);
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY_SELECTED' });
    await p.waitForTimeout(40);
    await p.focus('#bindTree [data-tkey][tabindex="0"]');
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY_SELECTED' });
    await p.waitForTimeout(40);
    check('B.16 D1 포커스가 상자 밖(트리 줄)이면 그대로', (await foc(p)) === 'row:bindTree', await foc(p));
    await p.close();
  }
  // ② D2 — 연결 화면 → 첫 화면 대체 포커스
  {
    const p = await dBind();
    await p.click('#btnApplyConfirm');
    await p.waitForTimeout(40);
    const as = (await sent(p, 'APPLY_SELECTED')).at(-1);
    await recv(p, { type: 'APPLY_RESULT', bound: 2, skipped: 0, reasons: {}, reqId: as.reqId });
    await p.waitForTimeout(60);
    const f = await foc(p);
    const inHome = await p.evaluate(() => !!document.activeElement?.closest('#selHome'));
    check('B.16 D2 (가) 연결 성공 → 첫 화면 · 포커스 첫 화면 버튼(body 아님)', (await visible(p, '#selHome')) && f !== 'BODY' && inHome, f);
    await p.close();
  }
  {
    const p = await dBind();
    await p.focus('#bindTree [data-tkey][tabindex="0"]');
    await recv(p, { ...sel(0, 0), count: 0, ids: [] });
    await p.waitForTimeout(60);
    check('B.16 D2 (나) 연결 화면에서 선택 풀림 → 카드의 [Create variable] 링크(B.146 NS-D5)', (await visible(p, '#selHome')) && (await foc(p)) === 'nsCreate', await foc(p));
    await p.close();
  }
  {
    const p = await open(560, 'select');
    await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
    await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
    await p.waitForTimeout(450);
    await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
    await goSub(p, 'bind');
    await p.waitForTimeout(40);
    await found(p, { candidates: [], bound: 0 }, []);
    await p.waitForTimeout(60);
    check('B.16 D2 (다) 로컬 변수 0개 · 텍스트 스타일만 후보 0 → 첫 화면 대체 포커스', (await visible(p, '#selHome')) && (await p.evaluate(() => !!document.activeElement?.closest('#selHome'))), await foc(p));
    await p.close();
  }
  {
    const p = await dBind();
    await p.click('#btnApplyConfirm');
    await p.waitForTimeout(40);
    const as = (await sent(p, 'APPLY_SELECTED')).at(-1);
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await p.click('#tabbtn-variables');
    await p.waitForTimeout(40);
    await p.focus('#tabbtn-variables');
    await recv(p, { type: 'APPLY_RESULT', bound: 2, skipped: 0, reasons: {}, reqId: as.reqId });
    await p.waitForTimeout(60);
    check('B.16 D2 (라) 변수 탭에 있는 동안 연결 성공 → 포커스 옮기지 않음', (await foc(p)) === 'tabbtn-variables', await foc(p));
    await p.close();
  }
  // ③ D3 — 연결 화면 사용자 찾기 → [취소]
  {
    const p = await open(560, 'select');
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(1, 0), scanned: 400 });
    await p.waitForTimeout(450);
    await goSub(p, 'bind');
    await p.waitForTimeout(60);
    check('B.16 D3 (준비) 큰 선택 — 포커스 목록 자리 [읽기]', (await foc(p)) === 'bindEmpty:Scan', await foc(p));
    await p.keyboard.press('Enter');
    await p.waitForTimeout(40);
    check('B.16 D3 큰 선택 [읽기] → 포커스 [취소]', (await foc(p)) === 'btnApplyCancel', await foc(p));
    const ap = (await sent(p, 'APPLY')).at(-1);
    await recv(p, { ...preview(ap.reqId), cancelled: true });
    await recv(p, tsPrev(ap.reqId));
    await p.waitForTimeout(60);
    await p.focus('#bindEmpty button');
    check('B.16 D3 (준비) 취소된 모습 [다시 읽기]', (await foc(p)) === 'bindEmpty:Read again', await foc(p));
    await p.keyboard.press('Enter');
    await p.waitForTimeout(40);
    check('B.16 D3 취소된 모습 [다시 읽기] → [취소]', (await foc(p)) === 'btnApplyCancel', await foc(p));
    const ap2 = (await sent(p, 'APPLY')).at(-1);
    await recv(p, { type: 'ERROR', message: 'timeout', op: 'APPLY', reqId: ap2.reqId });
    await p.waitForTimeout(60);
    await p.focus('#applyStatus .retry-btn');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(40);
    check('B.16 D3 찾기 실패 [다시 시도] → 오류 상자 걷힘 · [취소]', (await p.$('#applyStatus .ux.danger')) === null && (await foc(p)) === 'btnApplyCancel', await foc(p));
    await p.close();
  }
  {
    // 텍스트 스타일만 실패 [다시 시도] → [취소]
    const p = await open(560, 'select');
    await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
    await recv(p, { ...sel(1, 0), scanned: 40, ids: ['1:2'] });
    await p.waitForTimeout(450);
    await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, {}));
    await goSub(p, 'bind');
    await p.waitForTimeout(40);
    const id = await lastReq(p, 'APPLY');
    await recv(p, { type: 'ERROR', op: 'PREVIEW_TEXT_STYLES', reqId: id, message: 'boom' });
    await recv(p, { ...preview(id), candidates: [], bound: 0 });
    await p.waitForTimeout(60);
    const had = (await foc(p)) === 'retry:applyStatus';
    await p.keyboard.press('Enter');
    await p.waitForTimeout(40);
    check('B.16 D3 텍스트 스타일만 실패 [다시 시도] → [취소]', had && (await foc(p)) === 'btnApplyCancel' && (await p.$('#applyStatus .ux.danger')) === null, await foc(p));
    await p.close();
  }
  {
    // 다른 쓰기 중 [읽기] → 미뤄짐 → [취소] 아님
    const p = await open(560, 'select');
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(1, 0), scanned: 400 });
    await p.waitForTimeout(450);
    await goSub(p, 'bind');
    await p.waitForTimeout(60);
    await b16StartExport(p);
    await p.waitForTimeout(40);
    await p.focus('#bindEmpty button').catch(() => {});
    const n0 = (await sent(p, 'APPLY')).length;
    await p.keyboard.press('Enter');
    await p.waitForTimeout(40);
    check('B.16 D3 다른 작업 중 [읽기] → 미뤄짐(찾기 안 보냄) · [취소] 아님', (await sent(p, 'APPLY')).length === n0 && (await foc(p)) !== 'btnApplyCancel', await foc(p));
    await p.close();
  }
  // ④ D4 — 만들기 결과 화면 다시 들어옴 [닫기] · 옮긴 포커스 유지
  const T1 = [{ name: 'spacing/16', category: 'gap', value: 16, sources: ['itemSpacing'], count: 1 }];
  const mkOpen = async (ids = ['d4']) => {
    const p = await open(560, 'select');
    await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
    await recv(p, { ...PREREQ, tierVars: 3, otherVars: 0 });
    await recv(p, { ...sel(1, 0), ids });
    await goSub(p, 'make');
    await p.waitForTimeout(30);
    return p;
  };
  const mkAnswer = async (p) => {
    await recv(p, { type: 'EXTRACT_RESULT', reqId: (await sent(p, 'EXTRACT')).at(-1).reqId, warnings: [], selection: 1, tokens: T1 });
    await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: (await sent(p, 'SCAN_TEXT_STYLES')).at(-1).reqId, warnings: [], existing: [], styles: [] });
    await p.waitForTimeout(30);
    await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).at(-1).reqId, preview: true, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: { 'spacing/16': { state: 'new' } }, roleRows: [] });
    await p.waitForTimeout(40);
  };
  {
    const p = await mkOpen();
    await mkAnswer(p);
    await p.click('#btnMakeRun');
    await p.waitForTimeout(30);
    await recv(p, { type: 'CREATE_RESULT', reqId: (await sent(p, 'CREATE_TOKENS')).filter((m) => !m.preview).at(-1).reqId, created: 1, updated: 0, summary: '', roles: 0, skippedManual: 0 });
    await p.waitForTimeout(60);
    const ap = (await sent(p, 'APPLY')).filter((m) => m.preview === false).at(-1);
    await recv(p, { type: 'APPLY_RESULT', bound: 0, skipped: 0, reasons: { 'no-match': 2 }, preview: false, reqId: ap.reqId });
    await wizTs(p, ap.reqId);
    await p.waitForTimeout(80);
    const res = (await visible(p, '#makeResults')) && (await p.textContent('#btnMakeRun')) === 'Close';
    await p.click('#btnSubBack');
    await p.waitForTimeout(40);
    await p.click('#btnGoMake');
    await p.waitForTimeout(60);
    check('B.16 D4 일부 실패 결과 화면 — ←로 나갔다 다시 들어옴 → [닫기]', res && (await visible(p, '#makeResults')) && (await foc(p)) === 'btnMakeRun', await foc(p));
    await p.close();
  }
  {
    const p = await mkOpen();
    check('B.16 D4 (준비) 읽는 중에 들어옴 → "만든 뒤" 첫 체크', (await foc(p)) === 'makeOptLink', await foc(p));
    await p.focus('#makeOptRename');
    await mkAnswer(p);
    check('B.16 D4 둘째 체크로 옮긴 뒤 추출 결과 → 그대로', (await foc(p)) === 'makeOptRename', await foc(p));
    await p.close();
  }
  {
    const p = await mkOpen();
    await mkAnswer(p);
    check('B.16 D4 첫 체크에 두었으면 결과 → 트리 첫 줄', (await foc(p)) === 'row:makeTree', await foc(p));
    // ⑥ D6 — 트리 줄에 포커스 · 다른 기준으로 다시 읽기(뼈대) → "만든 뒤" 첫 체크 → 결과 → 트리 첫 줄
    await recv(p, { ...sel(1, 0), ids: ['d6'] });
    await p.waitForTimeout(400);
    check('B.16 D6 만들기 트리 줄 → 다시 읽는 중 → "만든 뒤" 첫 체크', (await foc(p)) === 'makeOptLink', await foc(p));
    await mkAnswer(p);
    check('B.16 D6 만들기 결과 → 트리 첫 줄(규칙이 옮긴 것은 "사용자가 옮김" 아님)', (await foc(p)) === 'row:makeTree', await foc(p));
    await p.focus('#btnMakeRun');
    await recv(p, { ...sel(1, 0), ids: ['d6b'] });
    await p.waitForTimeout(400);
    check('B.16 D6 실행 버튼에 있으면 다시 읽어도 그대로', (await foc(p)) === 'btnMakeRun', await foc(p));
    await p.close();
  }
  // ⑤ D5 — 이름 정리 트리 없는 모습 · 옮긴 포커스 유지
  const RN_NODES = [
    { id: 'r0', name: 'Product card', type: 'FRAME', depth: 0, parentId: null, keep: 'root' },
    { id: 'a', name: 'Frame 12', type: 'FRAME', depth: 1, parentId: 'r0', after: 'card-header', role: 'card-header' },
  ];
  const rnOpen = async (scanned = 40) => {
    const p = await open(560, 'select');
    await recv(p, PREREQ);
    await recv(p, { ...sel(1, 0), ids: ['r0'], scanned, firstName: 'Product card' });
    await p.waitForTimeout(scanned > 300 ? 450 : 0);
    await goSub(p, 'rename');
    await p.waitForTimeout(40);
    return p;
  };
  const rnAnswer = async (p, nodesR = RN_NODES) => {
    const rq = (await sent(p, 'RENAME')).at(-1);
    await recv(p, { type: 'RENAME_RESULT', reqId: rq.reqId, applied: false, changes: [], nodes: nodesR });
    await p.waitForTimeout(40);
  };
  {
    const p = await rnOpen(400);
    check('B.16 D5 큰 선택으로 들어옴 → [읽기]', (await foc(p)) === 'renameEmpty:Scan', await foc(p));
    await p.close();
  }
  {
    const p = await rnOpen();
    check('B.16 D5 읽는 중에 들어옴 → ←', (await foc(p)) === 'btnSubBack', await foc(p));
    await rnAnswer(p, [RN_NODES[0]]);
    check('B.16 D5 바꿀 이름 0개 → ← 그대로', (await foc(p)) === 'btnSubBack', await foc(p));
    await p.close();
  }
  {
    const p = await rnOpen();
    await p.focus('#btnRename');
    await rnAnswer(p);
    check('B.16 D5 ←에서 [이름 바꾸기](잠김)로 옮긴 뒤 결과 → 그대로', (await foc(p)) === 'btnRename', await foc(p));
    await p.close();
  }
  {
    const p = await rnOpen();
    await rnAnswer(p);
    check('B.16 D5 ←에 두었으면 결과 → 트리 첫 줄', (await foc(p)) === 'row:renameTree', await foc(p));
    await recv(p, { ...sel(0, 0), count: 0, ids: [] });
    await p.waitForTimeout(60);
    check('B.16 D6 이름 정리 트리 줄 → 선택이 풀림 → [← 돌아가기]', (await foc(p)) === 'renameEmpty:← Back', await foc(p));
    await recv(p, { ...sel(0, 0), count: 0, ids: [] });
    await p.waitForTimeout(60);
    check('B.16 D6 같은 모습을 다시 그려 버튼이 새로 만들어져도 새 [← 돌아가기]', (await foc(p)) === 'renameEmpty:← Back', await foc(p));
    await p.close();
  }
}

/* ---------- B.16 E 남은 작은 차이(ia-v4 B.16 E · §4.1 · §4.2 · §7 · §2.6) ---------- */
{
  console.log('\n— B.16 E 남은 작은 차이(ia-v4 B.16 E)');
  const selText = (p) => p.$eval('#selCards', (e) => e.textContent);
  // ① E1 — 소수 크기 건너뜀 글
  {
    const p = await open(560, 'select');
    await openSel(p);
    await found(p, { candidates: [cand('n1', 'itemSpacing', 'sp8', 'spacing/8')], bound: 1, skipped: 1, reasons: { 'size-fraction': 1 } });
    await p.waitForTimeout(60);
    await goSub(p, 'bind');
    await p.waitForTimeout(60);
    if (await visible(p, '#bindSkipToggle')) await p.click('#bindSkipToggle');
    await p.waitForTimeout(40);
    const names = await p.$$eval('#bindSkips .skip-name', (e) => e.map((x) => x.textContent));
    check('B.16 E1 소수 크기 건너뜀 → "소수 크기(정수만)"', names.includes('Fractional size (whole numbers only)') && !names.some((n) => n.includes('정확 일치만')), JSON.stringify(names));
    await p.close();
  }
  // ② E3 — 상태 5 · 조용히 다시 읽는 동안 "Text Style {t}곳" 뺌
  {
    const p = await open(560, 'select');
    await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
    await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
    await recv(p, { ...sel(1, 1), scanned: 40, ids: ['1:2'] });
    await p.waitForTimeout(450);
    const lib = { libraryVars: [{ id: 'L1', name: 'core/blue/500', collection: 'Core', type: 'COLOR', value: { kind: 'color', hex: '#3366FF' }, aliasTargets: [] }] };
    await recv(p, usageResult((await sent(p, 'SCAN_USAGE')).at(-1).reqId, { L1: { places: 2, layers: 1 } }, lib));
    await found(p, { candidates: [], bound: 0 }, B2_TS, { hasStyle: 1 });
    const ex = (await sent(p, 'EXTRACT')).at(-1);
    if (ex) await recv(p, { type: 'EXTRACT_RESULT', tokens: [], warnings: [], selection: 1, reqId: ex.reqId });
    await p.waitForTimeout(80);
    check('B.16 E3 상태 5 결과 — "Text Style 2곳" 보임', (await selText(p)).includes('2 text style spots'), await selText(p));
    const n0 = (await sent(p, 'APPLY')).length;
    await reenter(p);
    await p.waitForTimeout(600);
    const during = await selText(p);
    check('B.16 E3 창 다시 들어옴(조용한 찾기 나감) 동안 — "Text Style" 줄 없음', (await sent(p, 'APPLY')).length === n0 + 1 && !during.includes('Text Style'), `${(await sent(p, 'APPLY')).length - n0} ${during}`);
    await found(p, { candidates: [], bound: 0 }, B2_TS, { hasStyle: 1 });
    await p.waitForTimeout(80);
    check('B.16 E3 응답 뒤 — 다시 보임', (await selText(p)).includes('2 text style spots'), await selText(p));
    await p.close();
  }
  // ③ E4 — 찾기 실패는 늘 [다시 시도] · 연결 실패는 그대로
  {
    const p = await open(560, 'select');
    await openSel(p);
    await goSub(p, 'bind');
    await p.waitForTimeout(60);
    await recv(p, { type: 'ERROR', op: 'APPLY', reqId: await lastReq(p, 'APPLY'), message: 'read-only' });
    await p.waitForTimeout(40);
    check('B.16 E4 찾기 실패(read-only) → [다시 시도] 있음', (await p.$('#applyStatus .retry-btn')) !== null);
    const n0 = (await sent(p, 'APPLY')).length;
    await p.click('#applyStatus .retry-btn');
    await p.waitForTimeout(40);
    check('B.16 E4 [다시 시도] → 사용자 찾기(APPLY 1개 · 진행 띠)', (await sent(p, 'APPLY')).length === n0 + 1 && await visible(p, '#applyProgress'), `${(await sent(p, 'APPLY')).length - n0}`);
    await found(p, { candidates: [cand('n1', 'itemSpacing', 'sp8', 'spacing/8')], bound: 0 });
    await p.waitForTimeout(60);
    await p.click('#btnApplyConfirm');
    await p.waitForTimeout(40);
    await recv(p, { type: 'ERROR', op: 'APPLY_SELECTED', reqId: await lastReq(p, 'APPLY_SELECTED'), message: 'read-only' });
    await p.waitForTimeout(40);
    check('B.16 E4 연결 실패(read-only) → [다시 시도] 없음(그대로)', (await p.$('#applyStatus .retry-btn')) === null && (await p.$('#applyStatus .ux.danger, #applyStatus .danger')) !== null);
    await p.close();
  }
  // ④ E5 — 최소화 중 작업 뒤 펼침 → 쓰는 변수 실패 기억이 있어도 SCAN_USAGE
  const e5 = async (work) => {
    const p = await open(560, 'select');
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, sel(1, 0));
    await p.waitForTimeout(450);
    await recv(p, { type: 'ERROR', op: 'SCAN_USAGE', reqId: await lastReq(p, 'SCAN_USAGE'), message: 'boom' });
    await found(p);
    await p.waitForTimeout(60);
    let av = null;
    if (work) {
      await p.click('#tabbtn-variables');
      await p.waitForTimeout(40);
      await p.click('#varSide [data-key="side:col:g"]');
      await p.waitForTimeout(30);
      await p.click('.vf-n[data-id="sp8"]');
      av = (await sent(p, 'APPLY_VARIABLE')).at(-1);
      await p.click('#tabbtn-select');
      await p.waitForTimeout(60);
    }
    await p.click('#btnMinimize');
    await p.waitForTimeout(40);
    if (av) await recv(p, { type: 'VARIABLE_APPLIED', reqId: av.reqId, applied: 1, skipped: 0, skipReasons: {}, name: 'spacing/8' });
    await p.waitForTimeout(40);
    const u0 = (await sent(p, 'SCAN_USAGE')).length;
    await p.click('#btnExpand');
    await p.waitForTimeout(80);
    const d = (await sent(p, 'SCAN_USAGE')).length - u0;
    await p.close();
    return d;
  };
  { const d = await e5(true); check('B.16 E5 최소화 중 작업 → 펼침 — 실패 기억이 있어도 SCAN_USAGE 1개', d === 1, String(d)); }
  { const d = await e5(false); check('B.16 E5 작업 없이 펼침 — 실패 기억이면 보내지 않음(그대로)', d === 0, String(d)); }
  // ⑤ E6 — 최소화 중 찾기 실패 [보기] → 누른 화면
  const e6 = async (onBind) => {
    const p = await open(560, 'select');
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(1, 0), scanned: 400 });
    await p.waitForTimeout(450);
    if (onBind) { await goSub(p, 'bind'); await p.waitForTimeout(60); }
    await p.click(onBind ? '#bindEmpty button' : '#selCards [data-k="read"]');
    await p.waitForTimeout(40);
    const ap = (await sent(p, 'APPLY')).at(-1);
    await p.click('#btnMinimize');
    await p.waitForTimeout(40);
    await recv(p, { type: 'ERROR', op: 'APPLY', reqId: ap.reqId, message: 'boom' });
    await p.waitForTimeout(40);
    await p.click('#btnExpand');
    await p.waitForTimeout(100);
    if (!onBind) { await goSub(p, 'bind'); await p.waitForTimeout(60); } // 다른 화면에 있다가(탭 · ←는 알림을 걷음)
    const act = await toastAct(p);
    await p.click('#toastHost .ds-toast__action');
    await p.waitForTimeout(80);
    const where = await p.evaluate(() => (document.querySelector('#subTitle')?.offsetParent ? 'sub:' + document.querySelector('#subTitle').textContent : 'home'));
    await p.close();
    return { act, where };
  };
  { const r = await e6(false); check('B.16 E6 첫 화면 [읽기] → 최소화 중 실패 → [보기] → 첫 화면', r.act === 'View' && r.where === 'home', JSON.stringify(r)); }
  { const r = await e6(true); check('B.16 E6 연결 화면 [읽기]로 시작 → [보기] → 연결 화면', r.act === 'View' && r.where.startsWith('sub:'), JSON.stringify(r)); }
}

/* ---------- B.116 S-5 남은 버그(ia-v4 B.116) — A 글자 꺼짐 안내 · B 잠금 글 「유료 기능이에요」 · C 카드 줄 순서 ---------- */
{
  // C — 4줄 고르기도 "곳" 기준: count는 작아도 곳이 많은 토큰이 들어온다
  {
    const p = await openZero('free');
    const toks = [...MC_TOKENS, { name: 'spacing/2', category: 'gap', value: 2, sources: ['itemSpacing'], count: 1, freeBy: { GAP: 35 } }];
    await cardAnswer(p, toks);
    const rows = await cardRows(p);
    check('B.116 C 카드 4줄 = 곳 많은 순(40 · 35 · 30 · 24) — count 1이어도 곳 35면 들어옴', JSON.stringify(rows.map((r) => r.match(/(\d+) spots?\b/)?.[1])) === JSON.stringify(['40', '35', '30', '24']), JSON.stringify(rows));
    await p.close();
  }
  // A — 만들기 화면 아래 줄
  const openMake = async (states = null) => {
    const p = await openZero('free');
    await cardAnswer(p);
    await goSub(p, 'make');
    await p.waitForTimeout(60);
    const ex = (await sent(p, 'EXTRACT')).at(-1);
    await recv(p, { type: 'EXTRACT_RESULT', reqId: ex.reqId, warnings: [], selection: 1, tokens: MC_TOKENS });
    await p.waitForTimeout(40);
    const pv = (await sent(p, 'CREATE_TOKENS')).filter((m) => m.preview).at(-1);
    const st = { ...Object.fromEntries(pv.tokens.map((tk) => [tk.name, { state: 'new' }])), ...(states ?? {}) };
    await recv(p, { type: 'CREATE_RESULT', reqId: pv.reqId, preview: true, created: pv.tokens.length, updated: 0, summary: '', roles: 0, skippedManual: 0, tokenStates: st, roleRows: [] });
    const sc = (await sent(p, 'SCAN_TEXT_STYLES')).at(-1);
    if (sc) await recv(p, { type: 'TEXT_STYLE_CANDIDATES', reqId: sc.reqId, warnings: [], existing: [], styles: [] });
    await p.waitForTimeout(80);
    return p;
  };
  {
    const p = await openMake();
    const footH = () => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--foot-h'));
    const realH = () => p.evaluate(() => `${Math.round(document.querySelector('#makeFoot').getBoundingClientRect().height)}px`);
    check('B.116 A 글자 줄 모두 꺼짐 → 만들 수 아래 "글자 줄은 꺼져 있어 이번에 만들지 않아요"', (await visible(p, '#makeTextOff')) && (await p.textContent('#makeTextOff')) === 'Text rows are off — not created this time');
    check('B.116 A 안내 줄은 .make-act 아래 형제 줄', await p.evaluate(() => document.querySelector('#makeTextOff').previousElementSibling?.classList.contains('make-act')));
    check('B.116 A --foot-h = 아래 고정 줄 실제 높이(안내 줄 포함)', (await footH()) === (await realH()), `${await footH()} vs ${await realH()}`);
    const h1 = await footH();
    await p.click('#makeTree [data-tkey="gk:text"] .bv-switch');
    await p.waitForTimeout(60);
    check('B.116 A 글자 줄을 켜면 안내 없음 · --foot-h 다시 잼', !(await visible(p, '#makeTextOff')) && (await footH()) === (await realH()) && (await footH()) !== h1, `${h1} → ${await footH()} (${await realH()})`);
    await p.click('#makeTab-semantic');
    await p.waitForTimeout(40);
    await p.click('#makeTab-global');
    await p.click('#makeTree [data-tkey="gk:text"] .bv-switch');
    await p.waitForTimeout(60);
    await p.click('#makeTab-semantic');
    await p.waitForTimeout(40);
    check('B.116 A 다른 탭(Semantic)에서도 보임(아래 줄은 탭 공통)', await visible(p, '#makeTextOff'));
    check('B.116 A 카드 안 카드 없음', (await nestedCards(p)).length === 0, JSON.stringify(await nestedCards(p)));
    await p.close();
  }
  {
    const p = await openMake({ 'font-size/16': { state: 'manual' } });
    check('B.116 A 글자 줄이 모두 잠김(직접 만든 변수) → 안내 없음', !(await visible(p, '#makeTextOff')));
    await p.close();
  }
  // B — 잠금 글
  {
    const p = await openZero('free');
    await p.click('#tabbtn-tools');
    await p.waitForTimeout(40);
    const tip = await p.getAttribute('.tool-row[data-tool="dark"] .tool-lock', 'title');
    check('B.116 B 도구 줄 🔒 툴팁 "유료 기능이에요"', tip === 'Pro feature', tip);
    await p.click('.tool-row[data-tool="dark"]');
    await p.waitForTimeout(60);
    check('B.116 B 도구 잠금 안내 "유료 기능이에요" + [라이선스 →] 보임', (await p.textContent('#toolLock .tl-note')).trim() === '🔒 Pro feature' && (await visible(p, '#btnToolLicense')), await p.textContent('#toolLock .tl-note'));
    await p.close();
  }
  {
    const p = await openMake();
    const t0 = await p.getAttribute('#btnGenDark', 'title'); // PAID_FIELDS — setLockTitle
    check('B.116 B 잠긴 버튼 툴팁 꼬리 " · 유료 기능이에요"(또는 그 글 하나)', !!t0 && (t0 === 'Pro feature' || t0.endsWith(' · Pro feature') || t0.endsWith('. Pro feature.')) && !t0.includes('Settings › License'), t0);
    await p.locator('#makeOptDark').dispatchEvent('click');
    await p.waitForTimeout(60);
    const txt = await p.evaluate(() => document.querySelector('#toastHost .ds-toast__text')?.textContent ?? '');
    check('B.116 B 유료 잠금 Toast "유료 기능이에요" + [라이선스 →]', txt === 'Pro feature' && (await toastAct(p)) === 'License →', `${txt} | ${await toastAct(p)}`);
    await p.close();
  }
}

/* ---------- B.117 보이는 모양(ia-v4 §2.11 VM-D1–VM-D8) — 할 일 줄 오른쪽 한 쌍 · 제목 줄 · 값 줄 32 · 숫자 견본 값 · 설정 격자 · 내보내기 아래 줄 ---------- */
{
  const tools = (p) => p.$eval('#selTools', (e) => { const bs = Array.from(e.querySelectorAll(':scope > button')); const R = (x) => x.getBoundingClientRect(); return { k: bs.map((b) => b.dataset.k), prim: bs.map((b) => b.classList.contains('primary')), lock: bs.map((b) => b.getAttribute('aria-disabled') === 'true'), h: bs.map((b) => Math.round(R(b).height)), w: bs.map((b) => Math.round(R(b).width)), right: Math.round(R(bs.at(-1)).right), boxRight: Math.round(R(e).right), txt: e.textContent }; });
  // VM-D1 — 기준 없음(상태 2): 오른쪽 한 쌍 · [변수 만들기][이름 정리] · 잠김 · 「할 일」 글 없음
  {
    const p = await open(560, 'select');
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await recv(p, { ...sel(0, 0), ids: [] });
    await p.waitForTimeout(60);
    const a = await tools(p);
    check('B.117 VM-D1 기준 없음(B.146 NS-D3로 바뀜) — 할 일 줄 숨김 · 잠금 유지 · 대신 카드 안 글자 링크 셋', JSON.stringify(a.k) === '["todo-make","todo-rename"]' && a.lock.every(Boolean) && a.h.every((h) => h === 0) && !(await visible(p, '#selTools')) && (await p.$$('#selCards .sel-card .ns-links button')).length === 3 && (await p.$('#selToolsHead, .sel-tools.rows')) === null, JSON.stringify(a));
    await p.close();
  }
  // VM-D2 · VM-D3 · VM-D5 · VM-D6 — 상태 6 만들기 카드
  {
    const p = await openZero('free');
    await cardAnswer(p, [...MC_TOKENS.slice(0, 3), { name: 'size/120', category: 'gap', value: 120, sources: ['itemSpacing'], count: 40, freeBy: { GAP: 40 } }, { name: 'opacity/50', category: 'opacity', value: 50, unit: 'percent', sources: ['opacity'], count: 35, freeBy: { OPACITY: 35 } }]);
    const mk = await p.evaluate(() => {
      const top = document.querySelector('#selCards .sel-card.top');
      const line = top.querySelector(':scope > .sel-body > .sel-tline');
      const R = (x) => x.getBoundingClientRect();
      const rows = Array.from(top.querySelectorAll('.mk-row')).map((r) => { const sw = r.querySelector('.sw'); return { v: r.querySelector('.v').textContent, h: Math.round(R(r).height), mark: sw.classList.contains('n') ? (sw.querySelector('svg') ? '#' : sw.textContent) : 'color' }; });
      const b = line?.querySelector(':scope > b');
      return { head: !!top.querySelector('.sel-card-head'), first: line?.firstElementChild?.className, tFont: line ? `${getComputedStyle(line.firstElementChild).fontSize}/${getComputedStyle(line.firstElementChild).fontWeight}` : '', name: b?.textContent, nameColor: b ? getComputedStyle(b).color : '', rows };
    });
    const tert = await p.evaluate(() => { const d = document.createElement('div'); d.style.color = 'var(--color-text-tertiary)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
    check('B.117 VM-D3 만들기 카드 — 머리 줄 없음 · 제목 줄 [제목 13 굵게][선택 이름 tertiary]', !mk.head && mk.first === 't' && mk.tFont === '13px/700' && mk.name === 'Flightin website' && mk.nameColor === tert, JSON.stringify(mk));
    check('B.117 VM-D2 값 줄 높이 32', mk.rows.length >= 4 && mk.rows.every((r) => r.h === 32), JSON.stringify(mk.rows));
    const byV = Object.fromEntries(mk.rows.map((r) => [r.v, r.mark]));
    check('B.117 VM-D5 만들기 카드 견본 — "8" 값 · "120" · "50%"는 hash · 색은 동그라미', byV['8'] === '8' && byV['120'] === '#' && byV['50%'] === '#' && byV['#101828'] === 'color', JSON.stringify(byV));
    const a = await tools(p);
    check('B.117 VM-D6 기준 있음 — [이름 정리][{n}개 만들고 …](주 맨 끝) · 오른쪽 정렬', JSON.stringify(a.k) === '["todo-rename","todo-make"]' && JSON.stringify(a.prim) === '[false,true]' && Math.abs(a.right - a.boxRight) <= 1, JSON.stringify(a));
    // 대체 포커스 — 카드에 다른 버튼이 없으면 할 일 줄 주 칸(보조 칸 [이름 정리]를 먼저 잡지 않는다)
    await p.click('#tabbtn-variables');
    await p.waitForTimeout(30);
    await p.click('#tabbtn-select');
    await p.waitForTimeout(30);
    await p.evaluate(() => document.activeElement?.blur?.());
    await p.click('#btnGoRename');
    await p.waitForTimeout(60);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(60);
    check('B.117 ← 돌아옴 — 연 버튼([이름 정리])으로', (await p.evaluate(() => document.activeElement?.id)) === 'btnGoRename', await p.evaluate(() => document.activeElement?.id));
    // 만들기 트리 — 3글자 이상은 hash, 2글자 이하는 값(퍼센트 "50%"는 hash)
    await p.click('[data-k="todo-make"]');
    await p.waitForTimeout(80);
    await cardAnswer(p, [...MC_TOKENS.slice(0, 3), { name: 'size/120', category: 'gap', value: 120, sources: ['itemSpacing'], count: 40, freeBy: { GAP: 40 } }, { name: 'opacity/50', category: 'opacity', value: 50, unit: 'percent', sources: ['opacity'], count: 35, freeBy: { OPACITY: 35 } }]);
    await p.waitForTimeout(80);
    const tr = await p.$$eval('#makeTree .tr-row', (e) => Object.fromEntries(e.map((r) => { const l = r.querySelector('.tr-lead'); return [r.querySelector('.vchip .vl')?.textContent ?? '', l?.querySelector('svg') ? '#' : l?.classList.contains('vr-sw') ? 'color' : l?.textContent]; })));
    check('B.117 VM-D5 만들기 트리 — "8" 값 · "120" · "50%" hash · 색 동그라미', tr['8'] === '8' && tr['120'] === '#' && tr['50%'] === '#' && tr['#101828'] === 'color', JSON.stringify(tr));
    await p.close();
  }
  // VM-D7 설정 — 두 줄 격자(이름 110 · 입력 64 · 단위 24)
  {
    const p = await open(560, 'settings');
    await p.waitForTimeout(60);
    const g = await p.evaluate(() => { const R = (x) => x.getBoundingClientRect(); const b = document.getElementById('base'); const d = document.getElementById('depth'); const u = document.querySelectorAll('#pluginSettingsCard .set-grid > .u'); return { bw: Math.round(R(b).width), dw: Math.round(R(d).width), bh: Math.round(R(b).height), sameX: Math.round(R(b).left) === Math.round(R(d).left), rows: R(d).top > R(b).bottom - 1, u: Array.from(u).map((x) => x.textContent) }; });
    check('B.117 VM-D7 설정 — 한 줄에 칸 하나 · 입력 64 · 높이 28 · 입력 왼쪽 끝 같음 · 단위 ["px",""]', g.bw === 64 && g.dw === 64 && g.bh === 28 && g.sameX && g.rows && JSON.stringify(g.u) === '["px",""]', JSON.stringify(g));
    await p.close();
  }
  // VM-D8 내보내기 — [닫기][내보내기](주 맨 끝) 아래 줄 · 오류 상자 때 primary 없음 · 닫으면 본문 자리로
  {
    const p = await open(560, 'variables');
    await recv(p, PREREQ);
    await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
    await p.click('#btnHeadExport');
    await p.waitForTimeout(60);
    const foot = await p.$$eval('.modal .m-foot > button', (e) => e.map((b) => `${b.id || b.textContent}${b.classList.contains('primary') ? '*' : ''}`));
    check('B.117 VM-D8 아래 줄 [닫기][내보내기*]', JSON.stringify(foot) === '["Close","btnExport*"]', JSON.stringify(foot));
    await p.click('#btnExport');
    await p.waitForTimeout(30);
    const ex = (await sent(p, 'EXPORT')).at(-1);
    await recv(p, { type: 'ERROR', op: 'EXPORT', reqId: ex?.reqId, message: 'boom' });
    await p.waitForTimeout(60);
    check('B.117 VM-D8 오류 상자 — [내보내기] primary 뗌(C-D14) · 자리는 아래 줄', (await p.$eval('#btnExport', (b) => !b.classList.contains('primary') && !!b.closest('.m-foot'))) && (await p.$$eval('.modal button.primary', (e) => e.length)) === 1);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(60);
    check('B.117 VM-D8 닫은 뒤 — [내보내기]는 본문 고르기 줄로 돌아감 · primary 풀림', await p.$eval('#btnExport', (b) => b.closest('#exportPopBody .row') !== null && b.parentElement.lastElementChild === b));
    await p.click('#btnHeadExport');
    await p.waitForTimeout(60);
    check('B.117 VM-D8 다시 열면 — 아래 줄 [내보내기*] · 오류 상자 없음', (await p.$eval('#btnExport', (b) => !!b.closest('.m-foot') && b.classList.contains('primary'))) && (await p.$$('.modal .ux.danger')).length === 0);
    await p.close();
  }
}

{
  // B.127 스타일 → 변수(ia-v4 §4.11b) — 무료도 읽기 · 줄(칩 · 이유 · 글자 속성 줄) · 요약 · 끈 줄 · 실행 · 결과 · [Done] 다시 읽기
  const { planStv } = await import(new URL('../dist/pure.mjs', import.meta.url));
  const pt = (hex, o = {}) => ({ type: 'SOLID', visible: true, hex, alpha: 1, bound: false, ...o });
  const styles = [
    { id: 'c1', name: 'Primary/Default', kind: 'color', paints: [pt('#1c6ef2')] },
    { id: 'c3', name: 'Hero/Gradient', kind: 'color', paints: [{ type: 'GRADIENT_LINEAR', visible: true, bound: false }] },
    { id: 't1', name: 'Body/Medium', kind: 'text', text: { fontSize: 16, lineHeight: { unit: 'PERCENT', value: 150 }, letterSpacing: { unit: 'PIXELS', value: 0 }, family: 'Inter', bound: { fontSize: false, lineHeight: false, letterSpacing: false, fontFamily: false } } },
  ];
  const plan = planStv(styles, []);
  const p = await open(560, 'tools');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  const aria = await p.getAttribute('#toolList [data-tool="stv"]', 'aria-label');
  check('B.127 도구 줄 — 🔒 없음 · 접근성 이름 "{이름} · {설명}"', aria === 'Styles to variables · Connect variables to local styles' && (await p.$$('#toolList [data-tool="stv"] .tool-lock')).length === 0, aria);
  await p.click('#toolList [data-tool="stv"]');
  await p.waitForTimeout(40);
  const rd = (await sent(p, 'STV_READ')).at(-1);
  check('B.127 무료도 들어오면 STV_READ(ST-P1) · 읽는 중 글', !!rd && (await visible(p, '#stvReading')) && !(await visible(p, '#toolLock')));
  await recv(p, { type: 'STV_PLAN', reqId: rd.reqId, groups: plan.groups, skipped: plan.skipped });
  await p.waitForTimeout(40);
  const rows = await p.$$eval('#stvTree .tr', (e) => e.map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
  check('B.127 줄 — 머리 · 칩 · 이유 · 글자 속성 줄(% kept)', rows.some((r) => r.includes('Primary/Default') && r.includes('color/Primary/Default')) && rows.some((r) => r.includes('Hero/Gradient') && r.includes('Not a solid color')) && rows.some((r) => r.includes('Line height') && r.includes('150% kept')) && rows.some((r) => r.startsWith('▾Color')), JSON.stringify(rows));
  check('B.127 속성 줄은 화살표 이동에서 빠짐(data-tkey 없음)', (await p.$$eval('#stvTree .tr.stv-prop[data-tkey]', (e) => e.length)) === 0);
  const sum = async () => p.$eval('#stvSum', (e) => e.textContent);
  const runText = async () => p.$eval('#btnStvRun', (e) => e.textContent);
  check('B.127 요약 · 주 버튼', (await sum()) === '5 new variables · 1 skipped' && (await runText()) === 'Connect 2 styles', `${await sum()} | ${await runText()}`);
  await p.click('#stvTree [data-tkey="stv:t1"] .bv-switch');
  await p.waitForTimeout(30);
  check('B.127 줄 끄기 → 요약 · 버튼 수 줄어듦', (await sum()) === '2 new variables · 1 skipped' && (await runText()) === 'Connect 1 style', `${await sum()} | ${await runText()}`);
  await p.click('#btnStvRun');
  await p.waitForTimeout(30);
  const run = (await sent(p, 'STV_RUN')).at(-1);
  check('B.127 실행 → STV_RUN{켠 스타일 · 서명}(무료 — 유료 거절 없음)', run && run.styles.length === 1 && run.styles[0].id === 'c1' && typeof run.styles[0].sig === 'string', JSON.stringify(run));
  check('B.127 실행 중 — 버튼 잠김 · 진행 글', (await p.getAttribute('#btnStvRun', 'aria-disabled')) === 'true' && (await sum()) === 'Connecting styles…');
  await recv(p, { type: 'STV_RESULT', reqId: run.reqId, connected: 1, created: 2, reused: 0, skipped: [{ name: 'Hero/Gradient', why: 'paint' }], failed: [] });
  await p.waitForTimeout(40);
  const res = await p.$$eval('#stvResult .tr', (e) => e.map((r) => r.textContent));
  check('B.127 결과 — ✓ 줄 · skipped 이름 · 안내 · [View variables] [Done]', res[0] === '✓ 1 style connected · 2 new variables' && res.includes('1 skipped · Hero/Gradient') && res.at(-1) === 'Layers using these styles now use the variables' && (await visible(p, '#btnStvView')) && (await runText()) === 'Done', JSON.stringify(res));
  const nRead = (await sent(p, 'STV_READ')).length;
  await p.click('#btnStvRun');
  await p.waitForTimeout(30);
  check('B.127 [Done] → 목록을 다시 읽음', (await sent(p, 'STV_READ')).length === nRead + 1 && !(await visible(p, '#stvResult')));
  const rd2 = (await sent(p, 'STV_READ')).at(-1);
  await recv(p, { type: 'STV_PLAN', reqId: rd2.reqId, groups: [], skipped: 0 });
  await p.waitForTimeout(30);
  check('B.127 빈 상태 — 점선 글 · 아래 줄 없음', (await visible(p, '#stvEmpty')) && !(await visible(p, '#stvFoot')) && (await p.$eval('#stvEmpty', (e) => e.textContent.trim())) === 'No local color, text or effect styles');
  await p.close();
}

{
  // B.143 Merge duplicates(ia-v4 §4.13) — 🔒 없는 도구 줄 · 무료도 읽기 · 탭 · 주의 띠 · 묶음 · 라디오 다시 계산 · 건너뜀 · 무료 [Merge] 🔒 · 실행 · 결과 · 빈 상태
  const shot = async (p, name) => { if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, name) }); };
  const m = (id, name, uses, o = {}) => ({ id, name, uses, layerIds: [`L-${id}`], why: [], ...o });
  const VARS_G = [
    { key: 'v1', tab: 'vars', kind: 'color', label: '#3B82F6', swatch: '#3b82f6', collection: 'Brand', order: 0, modes: 1, members: [m('a1', 'color/blue/500', 128), m('a2', 'primary', 14), m('a3', 'blue-copy', 2)] },
    { key: 'v2', tab: 'vars', kind: 'color', label: '#111827', swatch: '#111827', collection: 'Brand', order: 0, modes: 1, members: [m('b1', 'gray/900', 60), m('b2', 'text-dark', 9)] },
    { key: 'v3', tab: 'vars', kind: 'color', label: '→ color/red/500', swatch: '#ef4444', collection: 'Semantic', order: 1, modes: 2, members: [m('c1', 'color/danger', 22), m('c2', 'color/error', 3)] },
    { key: 'v4', tab: 'vars', kind: 'num', label: '16', collection: 'Spacing', order: 2, modes: 1, members: [m('d1', 'space/16', 40), m('d2', 'gap-md', 0, { layerIds: [] })] },
    { key: 'v5', tab: 'vars', kind: 'color', label: '#F59E0B', swatch: '#f59e0b', collection: 'Brand', order: 0, modes: 1, members: [m('e1', 'amber/500', 12), m('e2', 'warning', 4, { why: ['proto'] })] },
  ];
  const STY_G = [
    { key: 's1', tab: 'styles', kind: 'paint', label: '#1C6EF2', swatch: '#1c6ef2', order: 0, members: [m('p1', 'Primary/Default', 210), m('p2', 'Brand/Blue', 18)] },
    { key: 's2', tab: 'styles', kind: 'textStyle', label: 'Inter 16/24', order: 1, members: [m('t1', 'Body/Medium', 96), m('t2', 'Paragraph', 31), m('t3', 'body copy', 2)] },
    { key: 's3', tab: 'styles', kind: 'effect', label: 'Drop shadow +1', swatch: 'rgba(0,0,0,.25)', order: 2, members: [m('f1', 'Elevation/2', 33), m('f2', 'Card shadow', 6)] },
  ];
  const p = await open(560, 'tools');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await p.waitForTimeout(30);
  await shot(p, 'b143-1-tools-list-free.png');
  const aria = await p.getAttribute('#toolList [data-tool="merge"]', 'aria-label');
  check('B.143 도구 줄 — 🔒 없음 · 접근성 이름 "{이름} · {설명}"', aria === 'Merge duplicates · One variable or style for each repeated value' && (await p.$$('#toolList [data-tool="merge"] .tool-lock')).length === 0, aria);
  await p.click('#toolList [data-tool="merge"]');
  await p.waitForTimeout(40);
  const rd = (await sent(p, 'MERGE_READ')).at(-1);
  check('B.143 무료도 들어오면 MERGE_READ(MG-D5) · 잠금 안내 없음 · 주의 띠 늘', !!rd && !(await visible(p, '#toolLock')) && (await visible(p, '#toolMerge .mg-warn')) && (await p.textContent('#toolMerge .mg-warn')) === 'Other files using this library lose removed items');
  await recv(p, { type: 'PROGRESS', op: 'merge-read', done: 3, total: 12 });
  await p.waitForTimeout(30);
  check('B.143 읽는 중 — 진행 띠 글 · [Cancel]', (await p.textContent('#mgProg .row .muted')) === 'Reading file… page 3 / 12' && (await visible(p, '#btnMgCancel')));
  await shot(p, 'b143-2-reading.png');
  await p.click('#btnMgCancel');
  check('B.143 [Cancel] → CANCEL{op: merge-read}', (await sent(p, 'CANCEL')).some((x) => x.op === 'merge-read'));
  await recv(p, { type: 'MERGE_PLAN', reqId: rd.reqId, vars: [], styles: [], cancelled: true });
  await p.waitForTimeout(30);
  check('B.143 멈춤 — "Reading stopped" + [Read again]', (await visible(p, '#mgStopped')) && (await visible(p, '#btnMgReread')));
  await p.click('#btnMgReread');
  await p.waitForTimeout(30);
  const rd2 = (await sent(p, 'MERGE_READ')).at(-1);
  await recv(p, { type: 'MERGE_PLAN', reqId: rd2.reqId, vars: VARS_G, styles: STY_G });
  await p.waitForTimeout(40);
  const tabs = await p.$$eval('#mgTabs [role="tab"]', (e) => e.map((b) => b.textContent));
  check('B.143 탭 — "Variables 4" · "Styles 3"(건너뜀은 숫자에 안 듦)', JSON.stringify(tabs) === JSON.stringify(['Variables4', 'Styles3']), JSON.stringify(tabs));
  const heads = await p.$$eval('#mgList .mg-gh', (e) => e.map((x) => x.textContent));
  check('B.143 묶음 순서(컬렉션 순 → 지울 쓰임 합) · 머리 글', heads[0].startsWith('#3B82F6Brand · 3 variables') && heads[1].startsWith('#F59E0B') === false && heads[1].startsWith('#111827') && heads[2].startsWith('→ color/red/500Semantic · 2 variables · 2 modes') && heads[3].startsWith('16Spacing'), JSON.stringify(heads));
  check('B.143 안내 · 건너뜀 머리 · 이유 글 · 건너뜀은 Keep/Remove 없음', (await p.textContent('#mgHint')) === 'Same value in every mode — pick one' && (await p.textContent('#mgList .mg-skh')) === 'Skipped 1' && heads[4].includes('Used in a prototype') && (await p.$$eval('#mgList .mg-skh ~ .mg-m .mg-st', (e) => e.map((x) => x.textContent).join(''))) === '');
  const sum = async () => p.$eval('#mgSum', (e) => e.textContent);
  const runText = async () => p.$eval('#btnMgRun', (e) => e.textContent);
  check('B.143 아래 줄 요약 · 무료 🔒 [Merge 4 groups]', (await sum()) === 'Remove 5 · reconnect 28 uses' && (await runText()) === '🔒 Merge 4 groups' && (await p.getAttribute('#btnMgRun', 'aria-disabled')) === 'true', `${await sum()} | ${await runText()}`);
  await shot(p, 'b143-5-free-locked.png');
  await p.click('#btnMgRun', { force: true });
  await p.waitForTimeout(30);
  check('B.143 무료 [Merge] → 유료 사유 · MERGE_RUN 안 보냄', (await sent(p, 'MERGE_RUN')).length === 0 && (await toastText(p)).length > 0);
  check('B.143 [⌖] 지울 것 쓰는 레이어 0이면 잠김', (await p.$eval('#mgList [data-mgf="pick:vars:v4"]', (e) => e.getAttribute('aria-disabled'))) === 'true');
  await p.click('#mgList [data-mgf="pick:vars:v1"]');
  const selm = (await sent(p, 'SELECT_NODES')).at(-1);
  check('B.143 [⌖] → SELECT_NODES(지울 것 레이어만)', selm && JSON.stringify(selm.ids) === JSON.stringify(['L-a2', 'L-a3']), JSON.stringify(selm));
  await p.click('#mgList [data-mgf="r:vars:v1:a2"]');
  await p.waitForTimeout(30);
  const st1 = await p.$$eval('#mgList .mg-m', (e) => e.slice(0, 3).map((x) => x.querySelector('.mg-st').textContent));
  check('B.143 라디오 → Keep/Remove · 요약 바로 다시 셈(다시 읽지 않음)', JSON.stringify(st1) === JSON.stringify(['Remove', 'Keep', 'Remove']) && (await sum()) === 'Remove 5 · reconnect 142 uses' && (await sent(p, 'MERGE_READ')).length === 2, `${JSON.stringify(st1)} ${await sum()}`);
  await p.click('#mgList [data-mgf="r:vars:v5:e2"]');
  await p.waitForTimeout(30);
  check('B.143 건너뜀 묶음 — 이유를 남길 것으로 → 위로 · 꺼진 채', (await p.$$('#mgList .mg-skh')).length === 0 && (await p.$eval('#mgList [data-mgf="sw:vars:v5"]', (e) => e.getAttribute('aria-checked'))) === 'false' && (await runText()) === '🔒 Merge 4 groups');
  await p.click('#mgList [data-mgf="r:vars:v5:e1"]');
  await p.waitForTimeout(30);
  await p.click('#mgList [data-mgf="r:vars:v1:a1"]');
  await p.waitForTimeout(30);
  // 유료로 — [Merge] 풀림
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await p.waitForTimeout(30);
  check('B.143 유료 — 🔒 없음 · 잠금 풀림', (await runText()) === 'Merge 4 groups' && (await p.getAttribute('#btnMgRun', 'aria-disabled')) === null, await runText());
  await shot(p, 'b143-3-vars.png');
  await p.evaluate(() => window.scrollTo(0, 9999));
  await p.waitForTimeout(30);
  await shot(p, 'b143-3b-vars-scrolled-skipped.png');
  await p.click('#mgList [data-mgf="sw:vars:v4"]');
  await p.waitForTimeout(30);
  check('B.143 스위치 끄기 → 수 줄어듦', (await runText()) === 'Merge 3 groups' && (await sum()) === 'Remove 4 · reconnect 28 uses', `${await runText()} ${await sum()}`);
  await p.click('#mgTabStyles');
  await p.waitForTimeout(30);
  check('B.143 Styles 탭 — 다시 읽지 않음 · 안내 · 종류 글', (await sent(p, 'MERGE_READ')).length === 2 && (await p.textContent('#mgHint')) === 'Same properties — pick one' && (await p.$$eval('#mgList .mg-gh', (e) => e.map((x) => x.textContent))).join('|').includes('Text · 3 styles') && (await runText()) === 'Merge 3 groups');
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, 'b143-4-styles.png');
  check('B.143 카드 안 카드 0', (await nestedCards(p)).length === 0, (await nestedCards(p)).join(' · '));
  await p.click('#mgTabVars');
  await p.waitForTimeout(30);
  await p.click('#btnMgRun');
  await p.waitForTimeout(30);
  const run = (await sent(p, 'MERGE_RUN')).at(-1);
  check('B.143 실행 → MERGE_RUN{tab · 켠 묶음 · 남길 것 · 지울 것}', run && run.tab === 'vars' && run.groups.length === 3 && run.groups[0].key === 'v1' && run.groups[0].keepId === 'a1' && JSON.stringify(run.groups[0].removeIds) === JSON.stringify(['a2', 'a3']) && !run.groups.some((g) => g.key === 'v4' || g.key === 'v5'), JSON.stringify(run));
  await recv(p, { type: 'PROGRESS', op: 'merge', done: 1, total: 3 });
  await p.waitForTimeout(30);
  check('B.143 실행 중 — 진행 띠 "Merging… 1 / 3 groups" · 버튼 잠김 · 탭 잠김', (await p.textContent('#mgProg .row .muted')) === 'Merging… 1 / 3 groups' && (await p.getAttribute('#btnMgRun', 'aria-disabled')) === 'true' && (await p.getAttribute('#mgTabStyles', 'aria-disabled')) === 'true' && !(await visible(p, '#btnMgCancel')));
  const nRead = (await sent(p, 'MERGE_READ')).length;
  await recv(p, { type: 'MERGE_RESULT', reqId: run.reqId, tab: 'vars', merged: 2, removed: 3, moved: 25, skipped: [{ name: 'color/danger', why: 'changed' }], failed: [], rows: [{ keep: 'color/blue/500', removed: ['primary', 'blue-copy'], moved: 16 }, { keep: 'gray/900', removed: ['text-dark'], moved: 9 }] });
  await p.waitForTimeout(40);
  const res = await p.$$eval('#mgResult .mg-res', (e) => e.map((r) => r.textContent));
  check('B.143 결과 — ✓ 줄 · skipped 이유 · ⌘Z 안내(MG-P9 실기 ② 통과) · 묶음 줄 · [View variables] [Done] · 다시 읽지 않음', res[0] === '✓ Merged 2 groups · removed 3 · reconnected 25 uses' && res[1] === '1 skipped · Changed since read' && res[2] === 'Press ⌘Z to undo the whole merge' && res[3] === 'color/blue/500primary · blue-copy→ 16 uses' && (await visible(p, '#btnMgView')) && (await runText()) === 'Done' && (await sent(p, 'MERGE_READ')).length === nRead, JSON.stringify(res));
  await shot(p, 'b143-7-result.png');
  await p.click('#btnMgRun');
  await p.waitForTimeout(30);
  check('B.143 [Done] → 목록을 다시 읽음', (await sent(p, 'MERGE_READ')).length === nRead + 1 && !(await visible(p, '#mgResult')));
  const rd3 = (await sent(p, 'MERGE_READ')).at(-1);
  await recv(p, { type: 'MERGE_PLAN', reqId: rd3.reqId, vars: [], styles: STY_G });
  await p.waitForTimeout(30);
  check('B.143 빈 상태 — 점선 글 · 아래 줄 없음 · 주의 띠는 남음', (await visible(p, '#mgEmpty')) && !(await visible(p, '#mgFoot')) && (await p.textContent('#mgEmptyText')) === 'No variables with the same value' && (await visible(p, '#toolMerge .mg-warn')));
  await shot(p, 'b143-6-empty.png');
  // 실행 중 묶음 밖 예외 → 실패 Toast · 목록 다시 읽음(MG-P7 예외)
  await p.click('#mgTabStyles');
  await p.waitForTimeout(30);
  await p.click('#btnMgRun');
  await p.waitForTimeout(30);
  const run2 = (await sent(p, 'MERGE_RUN')).at(-1);
  const nRead2 = (await sent(p, 'MERGE_READ')).length;
  await recv(p, { type: 'ERROR', op: 'MERGE_RUN', reqId: run2.reqId, message: 'boom' });
  await p.waitForTimeout(40);
  check('B.143 실행 ERROR → "Merge duplicates failed" · 목록 다시 읽음', (await toastText(p)).includes('Merge duplicates failed') && (await sent(p, 'MERGE_READ')).length === nRead2 + 1);
  const rd4 = (await sent(p, 'MERGE_READ')).at(-1);
  await recv(p, { type: 'MERGE_PLAN', reqId: rd4.reqId, vars: VARS_G, styles: STY_G });
  await p.waitForTimeout(30);
  await p.click('#btnMgRun');
  await p.waitForTimeout(30);
  const run3 = (await sent(p, 'MERGE_RUN')).at(-1);
  await recv(p, { type: 'MERGE_RESULT', reqId: run3.reqId, tab: 'styles', merged: 0, removed: 0, moved: 0, skipped: [], failed: [{ name: 'Paragraph', message: 'x', unrestored: 1 }, { name: 'Card shadow', message: 'y' }], rows: [] });
  await p.waitForTimeout(30);
  const res2 = await p.$$eval('#mgResult .mg-res', (e) => e.map((r) => r.textContent));
  check('B.143 g = 0 — "Nothing merged" · "2 failed" · ⌘Z 안내 없음 · Styles는 [View variables] 없음', res2[0] === 'Nothing merged' && res2[1] === '2 failed' && res2.length === 2 && !(await visible(p, '#btnMgView')), JSON.stringify(res2));
  await shot(p, 'b143-9-result-none.png');
  await p.close();
}

/* ---------- B.128 JSON 가져오기(docs/json-import.md) — 입구 · 팝업 ①–⑤ · 무료 🔒 · 등급 바뀜 · ③c · 결과 · 포커스 ---------- */
{
  const p = await open(560, 'variables');
  const shot = async (name) => { if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, name) }); };
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  const head = await p.evaluate(() => {
    const b = document.getElementById('btnHeadImport');
    return { order: [...document.querySelectorAll('#listHead .lh-row > *')].map((e) => e.id), title: b.title, label: b.getAttribute('aria-label'), svg: b.querySelectorAll('svg').length, text: b.textContent.trim(), cls: ['ds-btn', 'ds-icbtn', 'ds-btn--ghost', 'ds-btn--sm'].every((c) => b.classList.contains(c)) };
  });
  check('B.128 머리 줄 — [내보내기] 뒤 · [안 쓰는 변수 찾기] 앞 [가져오기] · 아이콘 단추 · 툴팁 "Import from JSON"', JSON.stringify(head.order) === JSON.stringify(['searchBox', 'btnHeadExport', 'btnHeadImport', 'btnVarUnused']) && head.title === 'Import from JSON' && head.label === 'Import from JSON' && head.svg === 1 && !head.text && head.cls, JSON.stringify(head));
  await p.click('#btnHeadImport');
  await p.waitForTimeout(40);
  check('B.128 ① 팝업 제목 · [Cancel] [Read] · 안내 글', (await p.textContent('.modal h3')) === 'Import from JSON' && (await p.$$eval('.modal .m-foot button', (e) => e.map((b) => b.textContent))).join('|') === 'Cancel|Read' && (await p.textContent('.modal .import-fmt')) === 'W3C Design Tokens JSON · Tokens Studio · Figma export' && (await p.getAttribute('.modal textarea', 'placeholder')) === 'Paste JSON here');
  check('B.128 ① 빈 칸 [Read] 잠김 → 누르면 사유 Toast', (await p.getAttribute('[data-import="read"]', 'aria-disabled')) === 'true' && (await lockMsg(p, '[data-import="read"]')) === 'Choose a file or paste JSON' && (await sent(p, 'IMPORT_PREVIEW')).length === 0);
  // ⑤ 읽기 오류 → [Back] → ①(글 그대로)
  await p.fill('.modal textarea', '{ "a": ');
  await p.click('[data-import="read"]');
  await p.waitForTimeout(30);
  const err = await p.textContent('.modal .ux.danger');
  check('B.128 ⑤ JSON 오류 — 빨강 띠 "Couldn’t read JSON — …" · [Back]만', err.startsWith('Couldn\'t read JSON — ') && (await p.$$eval('.modal .m-foot button', (e) => e.map((b) => b.textContent))).join('|') === 'Back' && (await sent(p, 'IMPORT_PREVIEW')).length === 0, err);
  await p.click('.modal .m-foot button');
  await p.waitForTimeout(30);
  check('B.128 [Back] → ① · 칸의 글 그대로', (await p.inputValue('.modal textarea')) === '{ "a": ');
  // B.142 SE-D4 — 64겹 넘는 JSON → 같은 빨강 띠 "This file is nested too deeply to read." · [Back]만(멈추지 않음)
  await p.fill('.modal textarea', '{"a":'.repeat(20000) + '1' + '}'.repeat(20000));
  await p.click('[data-import="read"]');
  await p.waitForTimeout(60);
  const deep = await p.textContent('.modal .ux.danger').catch(() => '');
  check('B.142 SE-D4 깊은 JSON — 빨강 띠 "This file is nested too deeply to read." · [Back]만', deep.trim() === 'This file is nested too deeply to read.' && (await p.$$eval('.modal .m-foot button', (e) => e.map((b) => b.textContent))).join('|') === 'Back' && (await sent(p, 'IMPORT_PREVIEW')).length === 0, deep);
  await p.click('.modal .m-foot button');
  await p.waitForTimeout(30);
  const json = JSON.stringify({ $metadata: { tokenSetOrder: ['global', 'semantic'] }, global: { color: { primary: { 500: { $value: '#3B82F6', $type: 'color' } } } }, semantic: { bg: { default: { $value: '{color.primary.500}', $type: 'color' } } } });
  await p.fill('.modal textarea', json);
  check('B.128 글을 넣으면 [Read] 풀림', (await p.getAttribute('[data-import="read"]', 'aria-disabled')) !== 'true');
  await p.click('[data-import="read"]');
  await p.waitForTimeout(30);
  const pv = (await sent(p, 'IMPORT_PREVIEW')).at(-1);
  check('B.128 ② [Read] → IMPORT_PREVIEW{items 2} · 읽는 중 띠 · [Cancel]', pv?.items.length === 2 && pv.items[1].value.t === 'alias' && (await p.textContent('.modal .unused-prog')).includes('Reading JSON…') && (await p.$$eval('.modal .m-foot button', (e) => e.map((b) => b.textContent))).join('|') === 'Cancel', JSON.stringify(pv?.items));
  const C = (hex) => ({ t: 'color', r: parseInt(hex.slice(1, 3), 16) / 255, g: parseInt(hex.slice(3, 5), 16) / 255, b: parseInt(hex.slice(5, 7), 16) / 255, a: 1 });
  const R = (o) => ({ mode: null, modeName: null, tier: 'global', kind: 'COLOR', ...o });
  const ROWS = [
    R({ id: 'n1', group: 'new', name: 'color/primary/500', value: C('#3B82F6') }),
    R({ id: 'n2', group: 'new', name: 'space/4', kind: 'FLOAT', value: { t: 'num', n: 16 } }),
    R({ id: 'n3', group: 'new', name: 'bg/default', tier: 'semantic', value: { t: 'alias', target: 'color/primary/500' }, dep: 'n1', depName: 'color/primary/500' }),
    R({ id: 'n4', group: 'new', name: 'bg/default', tier: 'semantic', mode: 'dark', modeName: 'Dark', value: { t: 'alias', target: 'color/gray/900' } }),
    R({ id: 'd1', group: 'diff', name: 'color/ink', value: C('#0F0F0F'), old: C('#111111'), varId: 'g9' }),
    R({ id: 's1', group: 'same', name: 'color/gray/0', value: C('#FFFFFF'), old: C('#FFFFFF'), varId: 'g0' }),
    R({ id: 'b1', group: 'bad', name: 'radius/sm', kind: 'FLOAT', reason: { key: 'import.rsKind', vars: { file: 'number', now: 'color' } } }),
  ];
  await recv(p, { type: 'IMPORT_PREVIEW_RESULT', reqId: pv.reqId, rows: ROWS });
  await p.waitForTimeout(40);
  const heads = await p.$$eval('.modal .import-tree .tr-head', (e) => e.map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
  check('B.128 ③ 묶음 New → Different → Same(접힘) → Can’t import · 요약 줄', heads.join('|') === '▼New4|▼Different1|▶Same1|▼Can\'t import1' && (await p.textContent('[data-import="sum"]')) === 'Found 7 items · 2 sets', JSON.stringify(heads) + (await p.textContent('[data-import="sum"]')));
  check('B.128 ③ 무료 안내 줄 "Updates and Semantic auto-connect need Pro" · 툴팁', (await p.textContent('[data-import="proNote"]')) === 'Updates and Semantic auto-connect need Pro' && (await p.getAttribute('[data-import="proNote"]', 'title')).startsWith('On Free, existing values'));
  const d1 = await p.$eval('[data-tkey="ir:d1"]', (r) => ({ lock: r.querySelector('.import-lock')?.textContent, dis: r.querySelector('.bv-switch')?.getAttribute('aria-disabled'), on: r.querySelector('.bv-switch')?.getAttribute('aria-checked'), text: r.textContent }));
  check('B.128 무료 Different 줄 — 🔒 · 스위치 잠김 · 꺼짐 · "지금 → 파일" 값', d1.lock === '🔒' && d1.dis === 'true' && d1.on === 'false' && d1.text.includes('#111111') && d1.text.includes('#0F0F0F'), JSON.stringify(d1));
  await p.click('[data-tkey="ir:d1"] .bv-switch', { force: true });
  check('B.128 잠긴 Different 스위치 누름 → 유료 사유 Toast(warning)', (await toastTone(p)) === 'warning' && /Pro/.test(await toastText(p)), await toastText(p));
  check('B.128 무료도 Semantic · 모드 New 줄은 켜짐(잠금 없음) · [Import 4]', (await p.getAttribute('[data-tkey="ir:n3"] .bv-switch', 'aria-checked')) === 'true' && (await p.getAttribute('[data-tkey="ir:n4"] .bv-switch', 'aria-disabled')) !== 'true' && (await p.textContent('[data-import="apply"]')) === 'Import 4');
  const bad = await p.$eval('[data-tkey="ir:b1"]', (r) => ({ sw: !!r.querySelector('.bv-switch'), text: r.textContent }));
  check('B.128 Can’t import 줄 — 스위치 없음 · 사유 글', !bad.sw && bad.text.includes('Type differs — number in file, color now'), JSON.stringify(bad));
  // Needs — 대상 끄면 따라 잠김
  await p.click('[data-tkey="ir:n1"] .bv-switch');
  await p.waitForTimeout(20);
  const n3 = await p.$eval('[data-tkey="ir:n3"]', (r) => ({ dis: r.querySelector('.bv-switch').getAttribute('aria-disabled'), on: r.querySelector('.bv-switch').getAttribute('aria-checked'), text: r.textContent }));
  check('B.128 대상 끄면 가리키는 줄 끔 · 잠금 · "Needs “color/primary/500”" · [Import 2]', n3.dis === 'true' && n3.on === 'false' && n3.text.includes('Needs “color/primary/500”') && (await p.textContent('[data-import="apply"]')) === 'Import 2', JSON.stringify(n3));
  await p.click('[data-tkey="ir:n1"] .bv-switch');
  await p.waitForTimeout(20);
  check('B.128 대상 다시 켜면 처음 켬 상태로', (await p.getAttribute('[data-tkey="ir:n3"] .bv-switch', 'aria-checked')) === 'true');
  // [All off] · [All on] — 잠긴 Different는 건너뜀
  await p.click('[data-import-all="off"]');
  check('B.128 [All off] → [Import 0] 잠김', (await p.textContent('[data-import="apply"]')) === 'Import 0' && (await p.getAttribute('[data-import="apply"]', 'aria-disabled')) === 'true');
  await p.click('[data-import-all="on"]');
  check('B.128 [All on] → 잠긴 Different는 그대로 꺼짐 · [Import 4]', (await p.textContent('[data-import="apply"]')) === 'Import 4' && (await p.getAttribute('[data-tkey="ir:d1"] .bv-switch', 'aria-checked')) === 'false');
  await shot('b128-preview-free.png');
  // 등급 바뀜 → 다시 그림
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await p.waitForTimeout(30);
  check('B.128 Pro로 바뀜 → 안내 줄 없음 · Different 잠금 풀림(꺼진 채)', (await p.$$('[data-import="proNote"]')).length === 0 && (await p.$$('[data-tkey="ir:d1"] .import-lock')).length === 0 && (await p.getAttribute('[data-tkey="ir:d1"] .bv-switch', 'aria-disabled')) !== 'true' && (await p.getAttribute('[data-tkey="ir:d1"] .bv-switch', 'aria-checked')) === 'false');
  await p.click('[data-tkey="ir:d1"] .bv-switch');
  await p.click('[data-import="apply"]');
  await p.waitForTimeout(30);
  check('B.128 ③c 켠 Different → 주의 띠 "Update 1 value?" · [Cancel] [Update] · 처음 포커스 [Cancel] · 목록 잠김', (await p.textContent('[data-import="confirm"]')) === 'Update 1 value?Layers using them will change' && (await p.$$eval('.modal .m-foot button', (e) => e.map((b) => b.textContent))).join('|') === 'Cancel|Update' && (await p.evaluate(() => document.activeElement?.textContent)) === 'Cancel' && (await p.getAttribute('[data-import-all="on"]', 'aria-disabled')) === 'true' && (await sent(p, 'IMPORT_APPLY')).length === 0);
  await shot('b128-confirm.png');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  check('B.128 ③c Esc → ③(팝업 그대로 · 켠 상태 그대로)', (await p.$$('.modal')).length === 1 && (await p.$$('[data-import="confirm"]')).length === 0 && (await p.textContent('[data-import="apply"]')) === 'Import 5');
  await p.click('[data-import="apply"]');
  await p.waitForTimeout(20);
  await p.click('.modal .m-foot button.primary');
  await p.waitForTimeout(30);
  const ap = (await sent(p, 'IMPORT_APPLY')).at(-1);
  check('B.128 [Update] → IMPORT_APPLY{켠 줄 5 · Different 포함 · items · fields}', ap && ap.on.length === 5 && ap.on.some((x) => x.id === 'd1' && x.group === 'diff') && ap.items.length === 2 && Array.isArray(ap.fields), JSON.stringify(ap?.on));
  await recv(p, { type: 'PROGRESS', op: 'import', done: 3, total: 5 });
  await p.waitForTimeout(20);
  check('B.128 ④ 진행 띠 "Importing… 3 / 5" · [Cancel]만', (await p.textContent('.modal .unused-prog')).includes('Importing… 3 / 5') && (await p.$$eval('.modal .m-foot button', (e) => e.map((b) => b.textContent))).join('|') === 'Cancel');
  check('B.128 ④ 쓰기 잠금 — 머리 줄 [가져오기] 잠김', (await p.getAttribute('#btnHeadImport', 'aria-disabled')) === 'true');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  check('B.128 ④ Esc → CANCEL{op:"import"} · 팝업 닫힘', (await sent(p, 'CANCEL')).at(-1)?.op === 'import' && (await p.$$('.modal')).length === 0);
  await recv(p, { type: 'IMPORT_RESULT', reqId: ap.reqId, created: 3, updated: 0, skipped: 2, failed: [], canceled: 2 });
  await p.waitForTimeout(30);
  check('B.128 결과 Toast — "3 new · 0 updated · 2 skipped · 2 canceled · ⌘Z to undo"(success)', (await toastText(p)) === '3 new · 0 updated · 2 skipped · 2 canceled · ⌘Z to undo' && (await toastTone(p)) === 'success', `${await toastText(p)} / ${await toastTone(p)}`);
  check('B.128 결과 뒤 잠금 풀림', (await p.getAttribute('#btnHeadImport', 'aria-disabled')) !== 'true');
  await p.close();
}
{
  // 실패 Toast · 쓴 것 0이면 ⑤ · 모두 같음 ③′ · 가져오기 뒤 포커스 · 빈 상태 입구
  const p = await open(560, 'variables');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, { ...PREREQ, tierVars: 0, otherVars: 0 });
  await recv(p, { type: 'VAR_TABLE', collections: [], vars: [] });
  await p.waitForTimeout(40);
  const foot = await p.$$eval('#varEmptyFoot button', (e) => e.map((b) => `${b.id}:${b.textContent.trim()}:${b.querySelectorAll('svg').length}`));
  check('B.128 빈 상태 아래 줄 — [＋ Create variable] 뒤 [Import JSON](아이콘)', foot.join('|') === 'btnVarEmptyCreate:Create variable:1|btnVarEmptyImport:Import JSON:1', JSON.stringify(foot));
  await p.focus('#btnVarEmptyCreate');
  await p.keyboard.press('Tab');
  check('B.128 빈 상태 포커스 순서 — [＋ 변수 만들기] → [Import JSON]', (await p.evaluate(() => document.activeElement?.id)) === 'btnVarEmptyImport');
  const read = async (rows) => {
    await p.click('#btnVarEmptyImport');
    await p.waitForTimeout(30);
    await p.fill('.modal textarea', '{"color":{"a":{"$value":"#ffffff","$type":"color"}}}');
    await p.click('[data-import="read"]');
    await p.waitForTimeout(20);
    const pv = (await sent(p, 'IMPORT_PREVIEW')).at(-1);
    await recv(p, { type: 'IMPORT_PREVIEW_RESULT', reqId: pv.reqId, rows });
    await p.waitForTimeout(30);
  };
  const W = { t: 'color', r: 1, g: 1, b: 1, a: 1 };
  await read([{ id: 's', group: 'same', name: 'color/a', tier: 'global', mode: null, modeName: null, kind: 'COLOR', value: W, old: W }]);
  check('B.128 ③′ 모두 같음 — "Nothing to import — it all matches" · [Back] [Close]', (await p.textContent('.modal .unused-none')) === 'Nothing to import — it all matches' && (await p.$$eval('.modal .m-foot button', (e) => e.map((b) => b.textContent))).join('|') === 'Back|Close');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  check('B.128 가져오기 없이 닫힘 → 포커스는 연 단추', (await p.evaluate(() => document.activeElement?.id)) === 'btnVarEmptyImport');
  await read([{ id: 'n', group: 'new', name: 'color/a', tier: 'global', mode: null, modeName: null, kind: 'COLOR', value: W }]);
  check('B.128 Pro — 안내 줄 없음', (await p.$$('[data-import="proNote"]')).length === 0);
  await p.click('[data-import="apply"]');
  await p.waitForTimeout(20);
  let ap = (await sent(p, 'IMPORT_APPLY')).at(-1);
  await recv(p, { type: 'IMPORT_RESULT', reqId: ap.reqId, created: 0, updated: 0, skipped: 0, failed: [{ name: 'color/a', reason: { key: 'import.failMode', vars: { mode: 'Dark' } } }], canceled: 0 });
  await p.waitForTimeout(30);
  check('B.128 쓴 것 0 · 실패만 → 팝업 그대로 ⑤ "Couldn’t import anything" + 첫 사유', (await p.$$('.modal')).length === 1 && (await p.textContent('.modal .ux.danger')) === 'Couldn\'t import anythingCouldn\'t add mode “Dark” — Figma plan limit', await p.textContent('.modal .ux.danger'));
  await p.click('.modal .m-foot button');
  await p.fill('.modal textarea', '{"color":{"a":{"$value":"#ffffff","$type":"color"}}}');
  await p.click('[data-import="read"]');
  await p.waitForTimeout(20);
  const pv2 = (await sent(p, 'IMPORT_PREVIEW')).at(-1);
  await recv(p, { type: 'IMPORT_PREVIEW_RESULT', reqId: pv2.reqId, rows: [{ id: 'n', group: 'new', name: 'color/a', tier: 'global', mode: null, modeName: null, kind: 'COLOR', value: W }, { id: 'n2', group: 'new', name: 'color/b', tier: 'global', mode: null, modeName: null, kind: 'COLOR', value: W }] });
  await p.waitForTimeout(30);
  await p.click('[data-import="apply"]');
  await p.waitForTimeout(20);
  ap = (await sent(p, 'IMPORT_APPLY')).at(-1);
  const fails = Array.from({ length: 6 }, (_, i) => ({ name: `x/${i}`, reason: { key: 'import.failChanged' } }));
  await recv(p, { type: 'IMPORT_RESULT', reqId: ap.reqId, created: 1, updated: 0, skipped: 0, failed: fails, canceled: 0 });
  await p.waitForTimeout(30);
  const tip = await toastTip(p);
  check('B.128 실패 있음 → warning Toast "1 new · 0 updated · 6 failed · ⌘Z to undo" · 툴팁 처음 5개 + …', (await p.$$('.modal')).length === 0 && (await toastText(p)) === '1 new · 0 updated · 6 failed · ⌘Z to undo' && (await toastTone(p)) === 'warning' && tip.split('\n').length === 6 && tip.startsWith('x/0 — Changed since preview — read again') && tip.endsWith('…'), `${await toastText(p)} | ${tip}`);
  // 다시 읽은 표 — 빈 상태 → 목록이면 포커스는 머리 줄 [가져오기]
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.waitForTimeout(40);
  check('B.128 가져오기 뒤 다시 읽은 표로 목록이 되면 포커스 → 머리 줄 [가져오기]', (await p.evaluate(() => document.activeElement?.id)) === 'btnHeadImport', await p.evaluate(() => document.activeElement?.id));
  await p.close();
}
{
  // B.130 Arrange variants(ia-v4 §4.12) — 줄 · 읽기(AV_PEEK) · 막힘 · 고르개(서로 바꿈) · 칸 수 · 실행 · Toast · 되돌리기 · changed 오류
  const p = await open(560, 'tools');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'free', unlimited: false, source: 'dev' });
  await recv(p, PREREQ);
  check('B.130 도구 줄 — 맨 아래 · 🔒 없음 · "Free"', (await p.$$eval('#toolList .tool-row', (e) => e.at(-1).dataset.tool)) === 'arrange' && (await p.$eval('#toolList [data-tool="arrange"] .tool-beta', (e) => e.textContent)) === 'Free');
  await p.click('#toolList [data-tool="arrange"]');
  await p.waitForTimeout(40);
  const pk = (await sent(p, 'AV_PEEK')).at(-1);
  check('B.130 들어오면 AV_PEEK · 읽는 중 글 · [Arrange] 잠김', !!pk && (await p.$eval('#avEmptyText', (e) => e.textContent)) === 'Reading selection…' && (await p.getAttribute('#btnAvRun', 'aria-disabled')) === 'true' && (await p.textContent('#toolTitle')) === 'Arrange variants');
  await recv(p, { type: 'AV_STATE', reqId: pk.reqId, reason: 'setErrors' });
  await p.waitForTimeout(30);
  check('B.130 막힘 — 점선 글 · Set 줄 숨김 · 왼쪽 수 없음', (await visible(p, '#avEmpty')) && !(await visible(p, '#avBody')) && (await p.$eval('#avEmptyText', (e) => e.textContent)) === "Fix the set's variant names in Figma first" && (await p.$eval('#avFootCount', (e) => e.textContent)) === '');
  check('B.146 NS-D9 막힘이 none이 아니면 안내 줄 없음', !(await visible(p, '#avNoneHint')));
  {
    await recv(p, { type: 'SELECTION_STATE', count: 0, nodes: [] });
    await p.waitForTimeout(30);
    await recv(p, { type: 'AV_STATE', reqId: (await sent(p, 'AV_PEEK')).at(-1).reqId, reason: 'none' });
    await p.waitForTimeout(30);
    check('B.146 NS-D9 아무것도 안 고름(none) → 둘째 줄 "Its variants then line up in a labeled grid"', (await visible(p, '#avNoneHint')) && (await p.textContent('#avNoneHint')) === 'Its variants then line up in a labeled grid');
  }
  const props = [{ name: 'Size', values: ['S', 'M'] }, { name: 'Type', values: ['Primary', 'Ghost', 'Link'] }, { name: 'State', values: ['Default', 'Hover', 'Pressed'] }];
  const variants = [];
  let i = 0;
  for (const sz of ['S', 'M']) for (const ty of ['Primary', 'Ghost', 'Link']) for (const st of ['Default', 'Hover', 'Pressed']) if (i++ < 16) variants.push({ id: `v${i}`, combo: { Size: sz, Type: ty, State: st }, w: 100, h: 40 });
  const set = { id: 's1', name: 'Button', props, variants, defaultId: 'v1', undo: false };
  // 선택이 바뀌면 다시 읽는다(② ㉡)
  const n0 = (await sent(p, 'AV_PEEK')).length;
  await recv(p, { type: 'SELECTION_STATE', count: 1, nodes: [] });
  await p.waitForTimeout(30);
  const pk2 = (await sent(p, 'AV_PEEK')).at(-1);
  check('B.130 SELECTION_STATE → AV_PEEK 다시', (await sent(p, 'AV_PEEK')).length === n0 + 1);
  await recv(p, { type: 'AV_STATE', reqId: pk2.reqId, set });
  await p.waitForTimeout(30);
  const txt = async (id) => p.$eval(id, (e) => e.textContent);
  check('B.130 Set 줄 · 처음 축(값 많은 축 = 열, 같으면 Figma 순서) · 묶음 · 칸 수 · 빈칸 안내 · 아래 수',
    (await txt('#avSetName')) === 'Button' && (await txt('#avSetMeta')) === 'Size · Type · State · 16 variants'
    && (await p.$eval('#avCols', (e) => e.value)) === 'Type' && (await p.$eval('#avRows', (e) => e.value)) === 'State'
    && (await txt('#avGroups')) === 'Size (2)' && (await txt('#avCells')) === '18 cells · 2 empty' && (await visible(p, '#avEmptyNote'))
    && (await txt('#avFootCount')) === '16 variants' && !(await visible(p, '#avUndoLine')) && (await p.getAttribute('#btnAvRun', 'aria-disabled')) === null,
    `${await txt('#avSetMeta')} | ${await txt('#avCells')}`);
  await p.selectOption('#avCols', 'State');
  await p.waitForTimeout(20);
  check('B.130 같은 축을 고르면 서로 바꿈', (await p.$eval('#avCols', (e) => e.value)) === 'State' && (await p.$eval('#avRows', (e) => e.value)) === 'Type');
  await p.selectOption('#avRows', '');
  await p.waitForTimeout(20);
  check('B.130 Rows None → 묶음 2축 · 칸 18', (await txt('#avGroups')) === 'Size (2) · Type (3)' && (await txt('#avCells')) === '18 cells · 2 empty');
  await p.click('#avLabels');
  await p.click('#btnAvRun');
  await p.waitForTimeout(30);
  const run = (await sent(p, 'AV_ARRANGE')).at(-1);
  check('B.130 [Arrange] → AV_ARRANGE{setId · cols · rows null · labels 끔 · sig}', run && run.setId === 's1' && run.cols === 'State' && run.rows === null && run.labels === false && run.sig.length === 16, JSON.stringify(run));
  check('B.130 실행 중 — [Arrange] 대기 잠금', (await p.getAttribute('#btnAvRun', 'aria-disabled')) === 'true');
  await recv(p, { type: 'AV_ARRANGE_RESULT', reqId: run.reqId, n: 16, e: 2, labels: 'skipFont' });
  await p.waitForTimeout(40);
  const toast = async () => p.$eval('.ds-toast', (e) => ({ t: e.querySelector('.ds-toast__text')?.textContent, tip: e.querySelector('.ds-toast__text')?.getAttribute('title') ?? e.querySelector('[data-tip]')?.getAttribute('data-tip') ?? '', cls: e.className, act: e.querySelector('.ds-toast__action')?.textContent ?? '' })).catch(() => null);
  const t1 = await toast();
  check('B.130 경고 Toast — 글 · " — labels skipped" · 동작 [Undo arrange]', t1 && t1.t === 'Arranged 16 variants · 2 empty — labels skipped' && /warning/.test(t1.cls) && t1.act === 'Undo arrange', JSON.stringify(t1));
  const pk3 = (await sent(p, 'AV_PEEK')).at(-1);
  check('B.130 정리 뒤 다시 읽기', pk3.reqId > run.reqId);
  await recv(p, { type: 'AV_STATE', reqId: pk3.reqId, set: { ...set, undo: true } });
  await p.waitForTimeout(30);
  check('B.130 같은 Set 다시 읽기 — 고른 축 유지 · 체크 기억 · 되돌리기 줄', (await p.$eval('#avCols', (e) => e.value)) === 'State' && (await p.$eval('#avRows', (e) => e.value)) === '' && !(await p.$eval('#avLabels', (e) => e.checked)) && (await visible(p, '#avUndoLine')));
  // B.135 PL-D10: 하단 띠(24)만큼 Toast가 올라가 510 창에서 이 버튼을 가린다 — 누름 동작만 본다(위치는 Toast 자리 검사들이 본다).
  await p.$eval('#btnAvUndo', (e) => e.click());
  const un = (await sent(p, 'AV_UNDO')).at(-1);
  check('B.130 [Undo arrange] → AV_UNDO{setId}', un && un.setId === 's1');
  await recv(p, { type: 'ERROR', op: 'AV_UNDO', reqId: un.reqId, message: 'changed', code: 'changed' });
  await p.waitForTimeout(40);
  const t2 = await toast();
  check('B.130 되돌리기 changed — 오류 Toast · [Try again] 없음 · 다시 읽기', t2 && t2.t === "The set changed — can't undo" && t2.act === '' && (await sent(p, 'AV_PEEK')).at(-1).reqId > un.reqId, JSON.stringify(t2));
  const pk4 = (await sent(p, 'AV_PEEK')).at(-1);
  await recv(p, { type: 'AV_STATE', reqId: pk4.reqId, set: { ...set, id: 's2', undo: true } });
  await p.waitForTimeout(30);
  check('B.130 다른 Set — 처음 축으로', (await p.$eval('#avCols', (e) => e.value)) === 'Type' && (await p.$eval('#avRows', (e) => e.value)) === 'State');
  await p.click('#btnAvUndo');
  await p.waitForTimeout(30);
  const un2 = (await sent(p, 'AV_UNDO')).at(-1);
  await recv(p, { type: 'AV_UNDONE', reqId: un2.reqId, n: 16 });
  await p.waitForTimeout(40);
  check('B.130 되돌리기 성공 Toast', (await toast())?.t === 'Put 16 variants back');
  const pk5 = (await sent(p, 'AV_PEEK')).at(-1);
  await recv(p, { type: 'AV_STATE', reqId: pk5.reqId, set: { ...set, id: 's2' } });
  await p.waitForTimeout(30);
  await p.click('#btnAvRun');
  await p.waitForTimeout(30);
  const run2 = (await sent(p, 'AV_ARRANGE')).at(-1);
  await recv(p, { type: 'ERROR', op: 'AV_ARRANGE', reqId: run2.reqId, message: 'changed', code: 'changed' });
  await p.waitForTimeout(40);
  const t3 = await toast();
  check('B.130 정리 changed — 오류 Toast · [Try again] 없음', t3 && t3.t === 'The set changed — check it and arrange again' && t3.act === '', JSON.stringify(t3));
  if (process.env.SHOT_DIR) {
    const pk6 = (await sent(p, 'AV_PEEK')).at(-1);
    await recv(p, { type: 'AV_STATE', reqId: pk6.reqId, set: { ...set, id: 's2', undo: true } });
    await p.waitForTimeout(30);
    await p.screenshot({ path: `${process.env.SHOT_DIR}/b130-arrange.png` });
  }
  await p.close();
}

/* ---------- B.142 SE-D3 escapeHtml 따옴표 — 이름에 " · ' 가 든 변수가 별칭 고르개(.ed-onm)에 같은 글로 ---------- */
{
  const DC = [
    { id: 'g', name: 'Global', tier: 1, modes: [{ modeId: 'm', name: 'Mode 1' }], defaultModeId: 'm', tierWhy: { kind: 'owned' } },
    { id: 's', name: 'Semantic', tier: 2, modes: [{ modeId: 'l', name: 'Light' }], defaultModeId: 'l', tierWhy: { kind: 'owned' } },
  ];
  const DV = [
    { id: 'q1', name: 'spacing/a"b', collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: '4' } }, scopes: [], description: '' },
    { id: 'q2', name: "spacing/it's", collectionId: 'g', type: 'FLOAT', values: { m: { kind: 'number', text: '8' } }, scopes: [], description: '' },
    { id: 'gp', name: 'spacing/gap', collectionId: 's', type: 'FLOAT', values: { l: { kind: 'alias', aliasId: 'q1', aliasName: 'spacing/a"b' } }, scopes: [], description: '' },
  ];
  const p = await open(560, 'variables');
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: DC, vars: DV });
  await p.click('#varSide [data-key="side:col:s"]');
  await p.waitForTimeout(40);
  await p.click('[data-key="m:l|gp"]');
  await p.waitForTimeout(60);
  const names = await p.$$eval('.vf-ced .ed-picker [role="option"] .ed-onm', (e) => e.map((x) => x.textContent));
  check('B.142 SE-D3 이름의 따옴표 — 별칭 고르개 줄이 같은 글(a"b · it\'s) · &quot; 같은 글자 안 보임', names.includes('a"b') && names.includes("it's") && !names.some((n) => n.includes('&')), JSON.stringify(names));
  await p.close();
}

/* ---------- B.155 이어받기 묻기 띠 · B.156 요금제 회색 줄(ia-v4 §2.25 · §2.26) ---------- */
{
  const p = await open(560, 'variables');
  await recv(p, { type: 'LICENSE_STATUS', tier: 'paid', unlimited: true, source: 'dev' });
  await recv(p, PREREQ);
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS, adopt: { names: ['Global', 'Semantic'] } });
  await p.waitForTimeout(40);
  const band = await p.evaluate(() => { const b = document.getElementById('adoptNotice'); const m = document.querySelector('.vl-main'); const first = [...m.children].find((e) => e.offsetParent !== null); return { first: first?.id, text: document.getElementById('adoptText').textContent, use: document.getElementById('btnAdoptUse').textContent, keep: document.getElementById('btnAdoptKeep').textContent, role: b.getAttribute('role') }; });
  check('B.155 AD-D3 띠 — .vl-main 맨 위 · 두 이름 글 · [Use them with the plugin] [Keep as mine] · role=status', (await visible(p, '#adoptNotice')) && band.first === 'adoptNotice' && band.text === '“Global” and “Semantic” weren\'t made by this plugin, so it won\'t change them.' && band.use === 'Use them with the plugin' && band.keep === 'Keep as mine' && band.role === 'status', JSON.stringify(band));
  const nc = await nestedCards(p);
  check('B.155 카드 안 카드 0 — 띠', nc.length === 0, nc.join(' · '));
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, 'b155-band.png') });
  await p.click('#btnAdoptUse');
  await p.waitForTimeout(20);
  const ad = (await sent(p, 'ADOPT_COLLECTIONS')).at(-1);
  check('B.155 AD-D4 [Use them] → ADOPT_COLLECTIONS{use: true}', ad?.use === true, JSON.stringify(ad));
  await recv(p, { type: 'ADOPT_RESULT', reqId: ad?.reqId, use: true, names: ['Global', 'Semantic'] });
  await p.waitForTimeout(30);
  check('B.155 AD-D4 Toast "“Global” and “Semantic” now work with the plugin"', (await toastText(p)) === '“Global” and “Semantic” now work with the plugin', await toastText(p));
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.waitForTimeout(30);
  check('B.155 다시 읽은 표에 adopt 없음 → 띠 숨김', !(await visible(p, '#adoptNotice')));
  // 한 이름 — 글 · 단추 글이 단수
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS, adopt: { names: ['Semantic'] } });
  await p.waitForTimeout(30);
  check('B.155 AD-D3 한 이름 — "“Semantic” wasn\'t made…" · [Use it with the plugin]', (await p.textContent('#adoptText')) === '“Semantic” wasn\'t made by this plugin, so it won\'t change it.' && (await p.textContent('#btnAdoptUse')) === 'Use it with the plugin', await p.textContent('#adoptText'));
  await p.click('#btnAdoptKeep');
  await p.waitForTimeout(20);
  const ak = (await sent(p, 'ADOPT_COLLECTIONS')).at(-1);
  check('B.155 AD-D4 [Keep as mine] → ADOPT_COLLECTIONS{use: false}', ak?.use === false, JSON.stringify(ak));
  await recv(p, { type: 'ADOPT_RESULT', reqId: ak?.reqId, use: false, names: ['Semantic'] });
  await p.waitForTimeout(30);
  check('B.155 AD-D4 Toast "Kept as yours — the plugin uses its own collections"', (await toastText(p)) === 'Kept as yours — the plugin uses its own collections', await toastText(p));
  // 다크 화면 — 아직 고르지 않은 Semantic → 전제 띠 글 + 링크 하나 · 요금제 회색 줄
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS, adopt: { names: ['Semantic'] } });
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(20);
  await p.click('#toolList [data-tool="dark"]');
  await p.waitForTimeout(30);
  check('B.156 PL-D2 목록 받기 전 — 요금제 줄 숨김', !(await visible(p, '#darkPlanNote')));
  let rd = (await sent(p, 'READ_DARK_LIST')).at(-1);
  await recv(p, { type: 'DARK_LIST', reqId: rd.reqId, hasSemantic: false, hasDarkMode: false, old: false, rows: [], adoptSemantic: true, multiMode: false });
  await p.waitForTimeout(30);
  check('B.155 AD-D6 전제 띠 "“Semantic” isn\'t linked…" · 링크 [Variables →] 하나', (await p.textContent('#darkPrereq .prereq-text')) === '“Semantic” isn\'t linked to the plugin — choose in Variables' && (await visible(p, '#darkPrereqGotoAdopt')) && (await p.textContent('#darkPrereqGotoAdopt')) === 'Variables →' && !(await visible(p, '#darkPrereqGotoPalette')) && !(await visible(p, '#darkPrereqGotoCreate')), await p.textContent('#darkPrereq .prereq-text'));
  const pn = await p.evaluate(() => { const n = document.getElementById('darkPlanNote'); const h = document.querySelector('#toolDark .pal-hint:not(.dk-plan)'); const pr = document.getElementById('darkPrereq'); return { t: n.textContent, belowHint: !h || n.getBoundingClientRect().top >= h.getBoundingClientRect().bottom, abovePrereq: n.getBoundingClientRect().bottom <= pr.getBoundingClientRect().top + 1 }; });
  check('B.156 PL-D2 요금제 회색 줄 — 글 · 안내 아래 · 전제 띠 위', (await visible(p, '#darkPlanNote')) && pn.t === 'Needs a Figma plan with modes: Professional, Education, Organization, Government or Enterprise' && pn.belowHint && pn.abovePrereq, JSON.stringify(pn));
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, 'b155-dark.png') });
  await p.click('#darkPrereqGotoAdopt');
  await p.waitForTimeout(30);
  check('B.155 AD-D6 [Variables →] → 변수 탭', (await p.getAttribute('#tabbtn-variables', 'aria-selected')) === 'true');
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS, adopt: { names: ['Semantic'] } });
  await p.waitForTimeout(40);
  check('B.155 AD-D6 표를 받으면 포커스 = [Use it with the plugin]', (await p.evaluate(() => document.activeElement?.id)) === 'btnAdoptUse', await p.evaluate(() => document.activeElement?.id));
  // 모드 2개 컬렉션이 있으면 요금제 줄 숨김
  await p.click('#tabbtn-tools');
  await p.waitForTimeout(30);
  rd = (await sent(p, 'READ_DARK_LIST')).at(-1);
  await recv(p, { type: 'DARK_LIST', reqId: rd.reqId, hasSemantic: false, hasDarkMode: false, old: false, rows: [], multiMode: true });
  await p.waitForTimeout(30);
  check('B.156 PL-D1 multiMode → 요금제 줄 숨김 · 전제 띠는 B.157 링크 둘', !(await visible(p, '#darkPlanNote')) && (await visible(p, '#darkPrereqGotoPalette')) && !(await visible(p, '#darkPrereqGotoAdopt')));
  // PL-D2b 만들기 화면 [Dark mode] 툴팁
  const tip = await p.evaluate(() => document.getElementById('makeOptDark').closest('[title]')?.getAttribute('title') ?? '');
  check('B.156 PL-D2b 만들기 [Dark mode] 줄 툴팁 = dark.planNote', tip === 'Needs a Figma plan with modes: Professional, Education, Organization, Government or Enterprise', tip);
  // PL-D3 · JS-D2 가져오기 미리보기
  await p.click('#tabbtn-variables');
  await recv(p, { type: 'VAR_TABLE', collections: COLS, vars: VARS });
  await p.waitForTimeout(30);
  const importWith = async (multiMode, rows) => {
    await p.click('#btnHeadImport');
    await p.waitForTimeout(30);
    await p.fill('.modal textarea', JSON.stringify({ global: { color: { a: { $value: '#ffffff', $type: 'color' } } } }));
    await p.click('[data-import="read"]');
    await p.waitForTimeout(30);
    const pv = (await sent(p, 'IMPORT_PREVIEW')).at(-1);
    await recv(p, { type: 'IMPORT_PREVIEW_RESULT', reqId: pv.reqId, rows, multiMode });
    await p.waitForTimeout(40);
  };
  const W = { t: 'color', r: 1, g: 1, b: 1, a: 1 };
  const MR = [
    { id: 'n1', group: 'new', name: 'bg/default', tier: 'semantic', mode: null, modeName: null, kind: 'COLOR', value: W },
    { id: 'n2', group: 'new', name: 'bg/default', tier: 'semantic', mode: 'dark', modeName: 'Dark', kind: 'COLOR', value: W, addsMode: true },
    { id: 'b1', group: 'bad', name: 'fg/default', tier: 'semantic', mode: 'dark', modeName: 'Dark', kind: 'COLOR', reason: { key: 'import.rsNoBaseSet' } },
  ];
  await importWith(false, MR);
  const plan = await p.$eval('[data-import="planNote"]', (e) => e.textContent).catch(() => null);
  check('B.156 PL-D3 모드를 더할 줄 + 모드 없는 파일 → 회색 줄 "Mode rows need a Figma plan…"', plan === 'Mode rows need a Figma plan with modes: Professional, Education, Organization, Government or Enterprise', String(plan));
  const bad = await p.evaluate(() => [...document.querySelectorAll('.modal .import-bad')].map((e) => e.textContent));
  check('B.156 JS-D2 Can\'t 사유 "Add a light or base set"', bad.includes('Add a light or base set'), JSON.stringify(bad));
  if (process.env.SHOT_DIR) await p.screenshot({ path: join(process.env.SHOT_DIR, 'b156-import.png') });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  await importWith(true, MR);
  check('B.156 PL-D3 multiMode → 회색 줄 없음', (await p.$$('[data-import="planNote"]')).length === 0);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  await importWith(false, MR.map((r) => ({ ...r, addsMode: undefined })));
  check('B.156 PL-D3 모드를 더할 줄이 없으면 회색 줄 없음', (await p.$$('[data-import="planNote"]')).length === 0);
  await p.close();
}

await browser.close();
if (fails.length) {
  console.error(`\n✗ ${fails.length}건 실패`);
  process.exit(1);
}
console.log('\n✓ 연결 카드 흐름 — 전부 통과');
