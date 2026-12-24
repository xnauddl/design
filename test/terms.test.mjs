/**
 * 문구 검사(IA v3 §2.9 · §9 · 부록 A.4 "새 검사") — `npm test`라서 CI에서 돈다.
 *
 * 1. STRINGS 값에 한글이 없다 — 화면 글은 영어 하나(ia-v4 §2.4 EN-Q1 · B.125 PR 4에서 한국어 금지어 검사를 바꿈).
 * 2. 연결은 "찾기"다 — `bind.*` · `apply.*`에 "preview"가 없다.
 * 3. `src/ui.html`의 글자 · title · placeholder · aria-label · data-tip 폴백에 한글이 없다
 *    (`<!-- -->` 주석, `<style>`, 개발용 `#devTierRow`는 뺀다).
 * 1en · 3en. 영어 금지어(EN-P2)가 STRINGS 값 · ui.html 보이는 폴백에 없다.
 * 5. 화면 글은 i18n에만(2026-11-04 결정 1): `src/**\/*.ts`(i18n.ts · gallery 제외)의 문자열 리터럴에
 *    한글이 없다 — TypeScript 구문 트리에서 리터럴(문자열 · 템플릿 조각)만 본다. ui.html의 i18n 밖 한글도 없다.
 *
 * FREE / PAID(라이선스 "현재" 줄, §2.9 예외)와 티어 id 'free' · 'paid'는 `\b` · 대소문자 때문에 걸리지 않는다.
 * 실패 메시지에 파일:줄과 문구를 낸다. (먼저 `npm run build` — STRINGS를 dist/pure.mjs에서 읽는다)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { STRINGS } from '../dist/pure.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HANGUL = /[가-힣]/;
/** 영어 금지어(ia-v4 §2.4 EN-P2 — B.125). 자리표시자 · 복수 조각을 지운 뒤 본다. */
const EN_BANNED = /\b(bind|binding|tokens?|paid|premium|instantiate|leverage|utilize|successfully|primitive|tier|scan|please|sorry|oops)\b/i;
const EN_ALONE = /^(invalid|error)$/i;
const EN_EXEMPT = new Set(['export.fmtW3c', 'license.devTier', 'palette.use.error', 'import.formats', 'list.read', 'tools.tsSelZeroHint', 'dark.planNote', 'import.planNote']); // list.read · tools.tsSelZeroHint = 버튼 [Scan](B.150 BS-D3) · planNote 둘 = Figma 요금제 "paid"(B.164 ES-D6)
const stripVars = (v) => v.replace(/\{\w+#[^{}]*\}/g, ' ').replace(/\{\w+\}/g, ' ');
const enBad = (v) => EN_BANNED.test(stripVars(v)) || EN_ALONE.test(v.trim());

const show = (list) => '\n' + list.map((x) => `  ${x}`).join('\n');

/* ---------- 1 · 2. STRINGS ---------- */
test('terms 1 — STRINGS 값에 한글이 없다(화면 글은 영어 — ia-v4 §2.4 EN-Q1 · B.125 PR 4)', () => {
  const bad = Object.entries(STRINGS)
    .filter(([, v]) => HANGUL.test(v))
    .map(([k, v]) => `src/lib/i18n.ts ${k}: ${v}`);
  assert.deepEqual(bad, [], `한글 ${bad.length}건:${show(bad)}`);
});

test('terms 2 — 연결 문구(bind.* · apply.*)에 "preview"가 없다', () => {
  const bad = Object.entries(STRINGS)
    .filter(([k]) => k.startsWith('bind.') || k.startsWith('apply.'))
    .filter(([, v]) => /\bpreview\b/i.test(v))
    .map(([k, v]) => `src/lib/i18n.ts ${k}: ${v}`);
  assert.deepEqual(bad, [], `연결은 "찾기"(§2.9) — ${bad.length}건:${show(bad)}`);
});

/* ---------- 3 · 5. ui.html ---------- */
const HTML_PATH = join(ROOT, 'src', 'ui.html');
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
/** 보이는 속성 → 그 폴백을 i18n이 덮는 표시 속성. */
const SHOWN_ATTRS = { title: 'data-i18n-title', placeholder: 'data-i18n-placeholder', 'aria-label': 'data-i18n-aria-label', 'data-tip': 'data-i18n-tip' };

/** 길이를 지키며 지운다(줄 번호가 원문과 맞게 — 줄바꿈은 남긴다). */
const blank = (s) => s.replace(/[^\n]/g, ' ');

/** 열린 태그의 끝 `>` — 따옴표 안은 건너뛴다. */
function endOfOpenTag(html, from) {
  let quote = '';
  for (let i = from; i < html.length; i++) {
    const c = html[i];
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '>') return i;
  }
  return -1;
}

/** start(‘<’)에서 시작하는 요소의 끝(닫는 태그 뒤) 위치. 같은 이름의 중첩을 센다. */
function endOfElement(html, start) {
  const name = /^<([a-zA-Z][\w-]*)/.exec(html.slice(start, start + 40))[1];
  const open = endOfOpenTag(html, start);
  const re = new RegExp(`</?${name}\\b`, 'gi');
  re.lastIndex = open + 1;
  let depth = 1;
  let m;
  while ((m = re.exec(html))) {
    if (html[m.index + 1] === '/') {
      if (--depth === 0) return html.indexOf('>', m.index) + 1;
    } else {
      const e = endOfOpenTag(html, m.index);
      if (html[e - 1] !== '/') depth++;
      re.lastIndex = e + 1;
    }
  }
  throw new Error(`닫는 태그를 못 찾음: ${name}`);
}

function scrubHtml(raw) {
  let html = raw.replace(/<!--[\s\S]*?-->/g, blank);
  html = html.replace(/<style\b[\s\S]*?<\/style>/gi, blank);
  const dev = html.indexOf('id="devTierRow"');
  assert.ok(dev > 0, '#devTierRow를 찾지 못함 — 검사 범위를 다시 정하세요');
  const s = html.lastIndexOf('<', dev);
  const e = endOfElement(html, s);
  return html.slice(0, s) + blank(html.slice(s, e)) + html.slice(e);
}

const decode = (s) =>
  s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, x) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' })[x]);

/** ui.html을 훑어 { kind: 'text' | 'attr', line, text, allowed(한글 허용 여부), where } 목록을 만든다. */
function htmlPieces() {
  const raw = readFileSync(HTML_PATH, 'utf8');
  const html = scrubHtml(raw);
  const lineAt = (i) => raw.slice(0, i).split('\n').length;
  const pieces = [];
  const stack = []; // { name, i18n }
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    const textEnd = lt < 0 ? html.length : lt;
    const text = html.slice(i, textEnd);
    if (text.trim()) {
      const inI18n = stack.some((e) => e.i18n);
      const key = [...stack].reverse().find((e) => e.key)?.key ?? '';
      pieces.push({ kind: 'text', line: lineAt(i + text.search(/\S/)), text: decode(text.trim()), allowed: inI18n, where: stack.at(-1)?.name ?? '', key });
    }
    if (lt < 0) break;
    if (html[lt + 1] === '/') {
      const name = /^<\/([a-zA-Z][\w-]*)/.exec(html.slice(lt, lt + 40))?.[1]?.toLowerCase();
      const at = stack.map((e) => e.name).lastIndexOf(name);
      if (at >= 0) stack.length = at;
      i = html.indexOf('>', lt) + 1;
      continue;
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') {
      i = html.indexOf('>', lt) + 1; // <!doctype>
      continue;
    }
    const end = endOfOpenTag(html, lt);
    const tag = html.slice(lt, end + 1);
    const name = /^<([a-zA-Z][\w-]*)/.exec(tag)?.[1]?.toLowerCase();
    if (!name) {
      i = lt + 1;
      continue;
    }
    const attrs = {};
    for (const m of tag.matchAll(/\s([\w:-]+)(?:="([^"]*)"|='([^']*)')?/g)) attrs[m[1]] = m[2] ?? m[3] ?? '';
    for (const [attr, val] of Object.entries(attrs)) {
      if (attr.startsWith('data-i18n')) continue; // 키(ASCII)
      if (!HANGUL.test(val) && !enBad(val)) continue;
      const shown = attr in SHOWN_ATTRS;
      pieces.push({
        kind: 'attr',
        shown,
        line: lineAt(lt),
        text: decode(val),
        allowed: shown && SHOWN_ATTRS[attr] in attrs,
        where: `<${name}${attrs.id ? `#${attrs.id}` : ''}> ${attr}`,
        key: shown ? attrs[SHOWN_ATTRS[attr]] ?? '' : '',
      });
    }
    const selfClose = tag.endsWith('/>') || VOID.has(name);
    if (!selfClose) stack.push({ name, i18n: 'data-i18n' in attrs || 'data-i18n-html' in attrs, key: attrs['data-i18n'] ?? attrs['data-i18n-html'] ?? '' });
    i = end + 1;
  }
  return pieces;
}

test('terms 1en — STRINGS 값에 영어 금지어가 없다(EN-P2 — 자리표시자는 빼고 봄)', () => {
  const bad = Object.entries(STRINGS)
    .filter(([k, v]) => !EN_EXEMPT.has(k) && enBad(v))
    .map(([k, v]) => `src/lib/i18n.ts ${k}: ${v}`);
  assert.deepEqual(bad, [], `영어 금지어 ${bad.length}건:${show(bad)}`);
});

test('terms 3en — ui.html 보이는 폴백에 영어 금지어가 없다(EN-P2)', () => {
  const bad = htmlPieces()
    .filter((p) => (p.kind === 'text' || p.shown) && !EN_EXEMPT.has(p.key) && enBad(p.text))
    .map((p) => `src/ui.html:${p.line} ${p.where}: ${p.text}`);
  assert.deepEqual(bad, [], `영어 금지어 ${bad.length}건:${show(bad)}`);
});

/* ---------- B.164 쉬운 글 길이(ia-v4 §2.28 ES-D1 · ES-Q4 · ES-D6) ---------- */
/** 부록 B.164 표의 키(ES-D5 길이 예외 `dark.migrateBody` · `dark.migrateLost`는 뺌). 표 밖 키는 보지 않는다. */
const B164_KEYS = [
  'apply.notInScope', 'apply.otherKind', 'apply.reason.no-prop', 'apply.reason.no-scope', 'apply.reason.other-kind',
  'av.block.autoLayout', 'av.block.otherPage', 'av.block.remote', 'av.emptyNote', 'av.err.changed', 'av.hint',
  'av.noneHint', 'bind.findFailedLock', 'bind.layerSelectTip', 'bind.newNote', 'bind.newRoleTip',
  'bind.progressCount', 'bind.progressOf', 'cg.anPhotoTail', 'cg.anSwapPhotoTail', 'cg.applyEmpty',
  'cg.applyEx.layout', 'cg.applyHint', 'cg.applyLeaveAsk', 'cg.applyNote', 'cg.applyReason.restore',
  'cg.applyRecCheckAsk', 'cg.applyToListAsk', 'cg.backList', 'cg.blocked.conflict', 'cg.blockedHint.conflict',
  'cg.defaultLocked', 'cg.dupes', 'cg.err.tooMany', 'cg.tooMany', 'cg.errAction.planSave', 'cg.evConflictDiff',
  'cg.genReason.mapChanged', 'cg.heldMembersNote', 'cg.imageNote', 'cg.issue.dupPick', 'cg.loadedStale',
  'cg.makeHint', 'cg.makeSetTail', 'cg.mapLockErr', 'cg.mapNoOther', 'cg.mapOld', 'cg.mapSt.scope', 'cg.mapSubHint',
  'cg.needChild', 'cg.noAxisNote', 'cg.planIssue.defaultOutside', 'cg.previewHint', 'cg.propDiffersTip',
  'cg.propSubHint', 'cg.pvAfterConfig', 'cg.pvCombosOff', 'cg.pvDetail', 'cg.pvMoreBtn', 'cg.readOnlyNote',
  'cg.reanalyzeConfirm', 'cg.revertAsk', 'cg.secInstances', 'cg.setOff', 'cg.setOn', 'cg.subHintNoAxis',
  'cg.subHintNoAxisPlain', 'cg.subHintSet', 'dark.darkSource', 'dark.errAddModePlan', 'dark.errDarkSource',
  'dark.errLightOld', 'dark.errNotDarkSource', 'dark.errSameMode', 'dark.hint', 'dark.hintPalette',
  'dark.hintRawTip', 'dark.hintTip', 'dark.hintUnknownTip', 'dark.lightDoneTip', 'dark.lightMovedOnly',
  'dark.migrateLayers', 'dark.nothing', 'dark.onlyUnknown', 'dark.pickMode', 'dark.prereqAdopt', 'dark.unfilled',
  'del.aliases', 'del.layers', 'edit.closedPartialMissing', 'edit.groupEmptied', 'edit.maybeSaved',
  'edit.nameEmptySeg', 'edit.pickOutOfRules', 'edit.scopeRejected', 'err.fontAction', 'err.networkAction',
  'err.prop', 'err.propAction', 'err.readonly', 'err.readonlyAction', 'err.scope', 'err.scopeAction', 'export.empty',
  'export.fontUnitTip', 'extract.skipFraction', 'extract.skipGradient', 'extract.skipHidden', 'extract.skipInstance',
  'import.errDeep', 'import.failMode', 'import.proTip', 'import.rsKind', 'import.rsPickDarkTip',
  'license.err.server.server', 'license.err.server.taken', 'license.manageTip', 'license.noteGrace',
  'license.refund', 'license.refundTip', 'license.setupHint', 'license.signIn', 'license.tieAsk',
  'license.tieAskNoName', 'license.verifyFailed', 'list.adoptKeep', 'list.adoptKept', 'list.adoptOne',
  'list.adoptTwo', 'list.adoptUsedTwo', 'list.aliasFix', 'list.aliasFixDarkSource', 'list.aliasFixNoDark',
  'list.aliasFixNone', 'list.aliasFixNotice', 'list.aliasFixOld', 'list.aliasFixPickMode', 'list.aliasFixTip',
  'list.aliasFixed', 'list.cellMaybe', 'list.detailBig', 'list.libVar', 'make.needLink', 'make.noSelTip',
  'make.partialKept', 'make.semNone', 'make.semNote', 'make.tagHasTip', 'make.tagManualTip', 'make.tagReuseTip',
  'make.top', 'make.tsExists', 'make.tsHasTip', 'make.tsNote', 'make.tsVarHint', 'mg.libWarn', 'mg.sumStyles',
  'mg.sumVars', 'mg.undoHint', 'mkc.moreNote', 'mkc.noDefault', 'mkc.subFree', 'mkc.subPaid', 'op.aliasFix',
  'palette.lowChroma', 'palette.overwriteN', 'palette.semanticSub', 'reasonHelp.fraction', 'rename.footNote',
  'scope.boolNone', 'scope.emptyNote', 'scope.none', 'select.none', 'settings.hint', 'status.noSelection',
  'stv.doneHint', 'stv.empty', 'stv.hint', 'textStyle.decimalRow', 'textStyle.missDecimal', 'textStyle.missError',
  'textStyle.missFontKeep', 'textStyle.missRename', 'textStyle.missRoleStuck', 'textStyle.noteKeepLh',
  'textStyle.noteKeepLs', 'textStyle.noteLhPct', 'textStyle.noteLsPct', 'textStyle.noteLhPx', 'textStyle.noteLsPx',
  'tools.componentSub', 'tools.darkSub', 'tools.darkUserTip', 'tools.intro', 'tools.mergeSub', 'tools.paletteHint',
  'tools.paletteSub', 'tools.textStylesSub', 'tools.tsDone', 'tools.tsHasTip', 'tools.tsHint', 'tools.tsHintSel',
  'tools.tsReadFail', 'tools.tsRefreshFail', 'tools.tsSelZero', 'tools.tsVarsTip', 'unused.chainTip',
  'unused.keepWarn', 'unused.skippedTip', 'v4.findTip', 'v4.libOnly', 'v4.libSame', 'v4.mainsLine', 'v4.makeFromSel',
  'v4.noSelConnect', 'v4.rebaseTip', 'v4.rebaseTipEmpty', 'v4.unbound', 'vm.dScopes', 'vm.tierWhyAlias',
  'vm.tierWhyDirect', 'wizard.seq.bindAllOff', 'wizard.seq.bindNone', 'wizard.seq.darkMigrate',
  'wizard.seq.darkNothing', 'wizard.seq.darkPickFirst', 'wizard.seq.textStylesNoRow', 'dark.planNote',
  'import.planNote',
];
const B164_BUTTONS = new Set(['cg.backList', 'cg.setOn', 'cg.setOff', 'cg.pvMoreBtn', 'license.refund', 'list.adoptKeep', 'list.aliasFix', 'op.aliasFix', 'v4.makeFromSel']);
/** ES-D1: 기호 · 숫자는 세지 않고, 복수 조각은 한 낱말, 버튼에서는 개수 자리표시자도 세지 않는다. */
const COUNT_VAR = /^\{(n|k|m|c|s|g|p|a|b|d|i|j|o|r|x|u|t|done|total|pct|found|requested|missing|size)\}%?$/;
const b164Words = (s, button) =>
  s.replace(/\{\w+#[^{}]*\}/g, ' X ').replace(/[‹→↗▸▾🔒✓⚠…·—()/:›“”]/g, ' ').split(/\s+/)
    .filter((w) => w && !/^[\d.,%]+(px)?$/.test(w) && !(button && COUNT_VAR.test(w))).length;
test('terms B.164 — 쉬운 글 길이(버튼 2 · 한 줄 6 · 여러 문장은 2문장 · 문장마다 6단어)', () => {
  const bad = [];
  for (const k of B164_KEYS) {
    const v = STRINGS[k];
    if (v === undefined) { bad.push(`${k}: 키 없음`); continue; }
    const button = B164_BUTTONS.has(k);
    const sents = /[.?!]\s/.test(v) ? v.trim().split(/(?<=[.?!])\s+/) : [v];
    const max = Math.max(...sents.map((s) => b164Words(s, button)));
    if (max > (button ? 2 : 6) || sents.length > 2) bad.push(`${k}: ${v}`);
  }
  assert.deepEqual(bad, [], `길이 넘침 ${bad.length}건:${show(bad)}`);
});

test('terms 3 — ui.html 글자 · title · placeholder · aria-label · data-tip 폴백에 한글이 없다(B.125 PR 4)', () => {
  const bad = htmlPieces()
    .filter((p) => (p.kind === 'text' || p.shown) && HANGUL.test(p.text))
    .map((p) => `src/ui.html:${p.line} ${p.where}: ${p.text}`);
  assert.deepEqual(bad, [], `한글 ${bad.length}건:${show(bad)}`);
});

test('terms 5a — ui.html 한글은 i18n이 덮는 폴백에만(data-i18n 요소 글자 · data-i18n-* 짝 속성)', () => {
  const pieces = htmlPieces();
  assert.ok(pieces.filter((p) => p.allowed).length > 100, '스캐너가 폴백을 거의 못 찾았다 — 파서를 확인하세요');
  const bad = pieces.filter((p) => !p.allowed && HANGUL.test(p.text)).map((p) => `src/ui.html:${p.line} ${p.where}: ${p.text}`);
  assert.deepEqual(bad, [], `i18n 밖 한글 ${bad.length}건 — STRINGS에 키를 두고 data-i18n(-*)을 붙이세요:${show(bad)}`);
});

/* ---------- 4 · 5. TypeScript 문자열 리터럴 ---------- */
function tsFiles(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    // src/gallery — 개발용 모음 화면(design-system §6.10, 플러그인에 들어가지 않음)은 화면 문구 규칙 밖.
    if (statSync(p).isDirectory()) { if (p !== join(ROOT, 'src', 'gallery')) tsFiles(p, out); }
    else if (p.endsWith('.ts') && !p.endsWith('.d.ts') && p !== join(ROOT, 'src', 'lib', 'i18n.ts')) out.push(p);
  }
  return out;
}

/** 파일마다 문자열 리터럴 · 템플릿 조각 { file, line, text }. */
function tsLiterals() {
  const out = [];
  for (const file of tsFiles(join(ROOT, 'src'))) {
    const src = readFileSync(file, 'utf8');
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)
      ) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
        out.push({ file: relative(ROOT, file), line, text: node.text });
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return out;
}

test('terms 5b — src/**/*.ts 문자열 리터럴에 한글이 없다(화면 문구는 i18n.ts에만)', () => {
  const bad = tsLiterals()
    .filter((l) => HANGUL.test(l.text))
    .map((l) => `${l.file}:${l.line}: ${JSON.stringify(l.text)}`);
  assert.deepEqual(bad, [], `i18n.ts 밖 한글 리터럴 ${bad.length}건 — STRINGS에 키를 두고 t()로 부르세요:${show(bad)}`);
});
