/* ============================================================
   ui.ts — iframe UI 로직 (postMessage 송수신, 폼 상태)
   ============================================================ */
import type { UiToCode, CodeToUi, RenameNode, BindCandidate, BindSkip, VarUpdateError, TokenState, RoleRow, ExistingStyleSig, MainUnitInfo, DarkListRow } from './shared/messages';
import { type DraftToken, alphaPct } from './lib/tokens';
import { t, setUndoKey, hasString } from './lib/i18n';
import { isHexColor } from './lib/bindDisplay';
import { placeKey, carryRowChecks, offRowKeys, checksFromOffRows, groupByVarKind, type RowGroup } from './lib/bindGroups';
import { type StyleCluster, type TextStyleSpec, rampToSpecs, tsSig } from './lib/textStyles';
import { stvNewCount, type StvGroup, type StvRow, type StvWhy } from './lib/styleVars';
import { keepOf, skipWhy, removesOf, removeLayerIds, mergeSums, type MgGroup, type MgTab, type MgWhy, type MgSkipWhy } from './lib/mergeDupes';
import { avAutoAxes, avAxesValid, avCounts, avGroupProps, avPick, type AvBlock, type AvSetInfo } from './component/arrange';
import { headState, headToggleTarget, mergeSameNameTokens, buildRenameTree, type RenameTreeItem } from './lib/treeState';
import { renderTree, focusRow, type TreeItem } from './treeList';
import { type Tier } from './lib/entitlements';
import { extractSignedToken, type VerifyResult } from './lib/license';
import { sha256B64url } from './lib/licenseCrypto';
import { VERIFY_URL, PLUGIN_ID, PRICE_LABEL, SUPPORT_EMAIL, licenseLinksConfigured, licenseVerifyConfigured, supportConfigured } from './lib/licenseConfig';
import { exportHasTokens, cssVarName, type ExportFormat } from './lib/exporters';
import { parseImport, importValueText, IMPORT_MAX_BYTES, type ParsedImport, type ImportRow, type ImportGroup, type ImportValue, type ImportReason } from './lib/importers';
import { leafName, lastTwo, varValueText, varTypeMark, orderCollections, tierBadge, tierWhyText, sidebarCollections, paletteGroups, paletteTree, flattenPaletteTree, groupPath, inGroup, tableColWidths, clampNameW, resolveForMode, editToCell, tableValueText, hexToHsv, hsvToHex, parseHexInput, cellKey, normalizeVarName, nameError, groupMove, cssRename, sameCell, colorText, parseColorInput, parseNumberInput, cellInputText, resolveEditValue, aliasCandidates, type SideSel, type VarCell, type VarCollection, type VarRow, type LibraryVar, type EditValue, type PaletteNode } from './lib/varTable';
import { varKind, APPLY_TARGETS, targetAllowed, scopeFits, scopesForNew, type ApplyTarget } from './lib/varKind';
import { createReentryScheduler } from './lib/reread';
import { icon } from './ui/icons';
import { createGenerator } from './ui/generator/screen';
import { checkbox } from './ui/components/checkbox';
import { normScopes, sameScopes, SCOPE_ORDER, SCOPE_TEXT_GROUP, FILL_PARTS } from './lib/scopes';
import type { ResolvedType, ScopeName } from './lib/tokens';
import { toast, currentToast } from './ui/components/toast';
import { generatePalette, paletteSemanticMap, paletteToDraftTokens, type Harmony, type PaletteResult } from './lib/palette';
import { nameColorsByHue } from './lib/colorName';
import { explainError, type FriendlyError } from './lib/errors';
import { nextTabIndex } from './lib/a11y';
import { planMake, makeDoneText, makeDoneTip, joinTip, userOffSteps, makeCreatedText, hasDarkTarget, darkResultText, darkTailText, MAKE_STEP_ORDER, type MakeStepId, type MakeTotals } from './lib/wizard';
import { cardCounts, decimalSkipLine, fieldKind, libSameGroups, libSameSplit, linkPlacesForMake, onlyItems, skipRowCounts, withoutLibGroups, withoutLibSameCreates, SEL_KINDS, FIX_SKIP_REASONS, instanceSkipCount, type LibSameSplit, type CardCounts, type MakeItem, type SkipItem, type ReasonCounts, type SelKind } from './lib/selCards';

let lastSentMsg: UiToCode | null = null; // UX7: '다시 시도' 대상(취소는 제외)
function send(msg: UiToCode): void {
  // 고치기 저장은 '다시 시도'로 다시 보내지 않는다(옛 base로 다시 보내면 안 된다 — 팝업 안에서 다룬다).
  // 컴포넌트 만들기의 조용한 선택 읽기(CG_PEEK)도 대상이 아니다(generator.md §3.1 ③). 그림 찍기(CG_THUMBS · §3.8 ④)도. Arrange variants 읽기(AV_PEEK)도(ia-v4 §4.12 ②).
  if (msg.type !== 'CANCEL' && msg.type !== 'UPDATE_VARIABLE' && msg.type !== 'CG_PEEK' && msg.type !== 'CG_THUMBS' && msg.type !== 'AV_PEEK' && msg.type !== 'FONT_WAIT_RESET') lastSentMsg = msg;
  opSent(msg); // 최소화 진행 테두리(§4.9) — 사용자가 일으킨 작업만 센다
  parent.postMessage({ pluginMessage: msg }, '*');
}

const HEX6 = /^#[0-9a-fA-F]{6}$/;

const $ = <T extends HTMLElement = HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

function readMaxDepth(): number {
  // 빈 칸은 '0'이 아니라 '아직 안 정함' — Number('')=0을 그대로 받으면 깊이 1이 파일에 굳어
  // 이후 모든 세션이 맥락 없는 이름(`button`)을 만든다(설정은 바뀔 때마다 저장된다).
  const raw = ($('depth') as HTMLInputElement).value.trim();
  const value = Number(raw);
  return raw && Number.isFinite(value) ? Math.max(1, Math.round(value)) : 8;
}

let isPaid = false; // Free/Paid 2티어 — 유료면 모든 유료 기능 해금
/** 로컬 변수 수(계층 있음 + 없음) — 연결할 변수가 없을 때 안내 4행(§4.6)을 가른다. */
let prereqLocalVars = 0;
/** 첫 PREREQ_STATE를 받았는가 — 받기 전엔 전제를 '모름'으로 보고 경고를 띄우지 않는다. */
let prereqKnown = false;
/** GET_PREREQ 응답 대기 중 — 시작 직후 같은 요청이 여러 번 겹쳐 나가지 않게. */
let prereqInFlight = false;
function requestPrereq(): void {
  if (prereqInFlight) return;
  prereqInFlight = true;
  send({ type: 'GET_PREREQ' });
  // 응답이 끝내 안 오면(플러그인 쪽 오류) 다음 요청이 영영 막히지 않게 풀어 둔다.
  setTimeout(() => { prereqInFlight = false; }, 3000);
}
/* 도구 탭 상태(ia-v4 §4.11a "S-6b") — 시작 때 부르는 updateGates · renderWaitLocks · readScreen이 읽으므로 맨 위에 둔다. */
type ToolId = 'palette' | 'dark' | 'ts' | 'stv' | 'merge' | 'component' | 'arrange';
type ToolScreen = 'list' | 'palette' | 'dark' | 'ts' | 'stv' | 'merge' | 'component' | 'arrange';
let toolScreen: ToolScreen = 'list';
/** 다크 · 텍스트 스타일 화면의 조용한 읽기를 쓰기 중에 미뤘는가(ia-v4 §4.11a S-6c1 ①). */
let toolDeferred = false;
/** 잠금 안내가 보이는가 — 유료가 되면 들어올 때 읽는 것을 읽는다(②). */
let toolLockShown = false;
/* 다크 비교 목록(③-a · T-D19) — DARK_LIST가 전제 · 알림 띠 · 목록의 출처다. */
let darkListLoaded = false;
/** B.158 — 첫 읽기 전에 다크 화면에 들어옴(받은 뒤 포커스를 첫 링크로 옮길지). */
let darkFocusPending = false;
let darkHasSemantic = false;
let darkHasMode = false;
let darkOld = false;
/** 어두운 기준(B.103 LS-D1) — 보이는 조건은 darkSourceShown(). */
let darkSource = false;
let darkRows: DarkListRow[] = [];
/** Dark로 쓸 모드 후보 — 여럿이고 고르기 전일 때만(B.154 DU-D7). */
let darkPick: { modeId: string; name: string }[] | null = null;
/** B.156 PL-D1 — 모드 2개 이상 컬렉션이 있음(DARK_LIST). 받기 전에는 참(회색 줄 숨김). */
let darkMultiMode = true;
/** B.155 AD-D6 — 물어볼 Semantic이 있음(DARK_LIST). */
let darkAdopt = false;
let darkReadReq = 0;
const darkReadOwned = new Set<number>();
let darkReadFailed = false;
/** 다크 실행 번호들 — 결과 뒤 따라오는 VARIABLES도 이 번호로 삼킨다. */
const darkRunOwned = new Set<number>();
type DarkRunMsg = Extract<UiToCode, { type: 'GENERATE_DARK_MODE' | 'GENERATE_LIGHT_MODE' }>;
let darkRunMsg: DarkRunMsg | null = null;
/* 텍스트 스타일(③-b) — 줄은 기본 단계 순번 열쇠로 든다(T-P25). */
let tsExisting: ExistingStyleSig[] = [];
let tsReadReq = 0;
const tsReadOwned = new Set<number>();
let tsReading = false;
let tsReadFailed = false;
/** 다음 응답이 오면 줄을 새로 짓는가(새로 들어옴 — T-P11). */
let tsRebuild = false;
let tsRows: { name: string; on: boolean }[] | null = null;
let tsEditIdx: number | null = null;
let tsMakeReq = 0;
let tsMakeMsg: Extract<UiToCode, { type: 'CREATE_TEXT_STYLES' }> | null = null;
let tsRunning = false;
/** 읽는 중에 들어와 ←에 둔 포커스를 트리가 생기면 첫 줄로 옮기는가. */
let tsFocusPending = false;
const tsCollapsed = new Set<string>();
/* TS-S 읽은 모습(§4.11a "TS-S" T-D24–T-D28) — [읽기]로 읽은 기준의 글자 후보. null = 기본(6줄) 모습. */
type TsSelBase = { ids: string[]; key: string; label: string };
let tsSel: (TsSelBase & { styles: TextStyleSpec[]; decimal: StyleCluster[]; existing: ExistingStyleSig[] }) | null = null;
/** 읽은 목록 스위치(sig → 켬, 없으면 켬) · 고친 이름(sig → 이름 — 새로 들어와도 남음). 만들기 화면 mkTsUser · mkTsNames와 따로. */
const tsSelUser = new Map<string, boolean>();
const tsSelNames = new Map<string, string>();
let tsSelEditSig: string | null = null;
/** 지금 [읽기] 번호 · 보낸 기준(응답은 이 기준으로 그린다 — T-D25). 0 = 읽는 중 아님. */
let tsSelReq = 0;
let tsSelSent: TsSelBase | null = null;
const tsSelOwned = new Set<number>();
/** 실행을 보낸 읽은 기준(rememberMainsBound) — 기본 모습 실행이면 null. */
let tsMakeBase: string | null = null;
/* 스타일 → 변수(ia-v4 §4.11b — B.127) — 읽은 계획 · 끈 줄 · 실행 · 결과. 전부 무료(ST-D6). */
let stvGroups: StvGroup[] | null = null;
let stvSkipped = 0;
let stvReadReq = 0;
const stvReadOwned = new Set<number>();
let stvReading = false;
let stvReadFailed = false;
/** 끈 스타일 id(기본 켬 — 다시 읽어도 남음). */
const stvOff = new Set<string>();
let stvRunReq = 0;
let stvRunMsg: Extract<UiToCode, { type: 'STV_RUN' }> | null = null;
let stvRunning = false;
type StvResultMsg = Extract<CodeToUi, { type: 'STV_RESULT' }>;
let stvResult: StvResultMsg | null = null;
const stvCollapsed = new Set<string>();
let stvFocusPending = false;
/* Merge duplicates(ia-v4 §4.13 — B.143) — 읽은 묶음 · 탭 · 켬 · 남길 것 기억 · 실행 · 결과. 찾기 무료 · [Merge] Pro(MG-D5). */
let mgPlan: { vars: MgGroup[]; styles: MgGroup[] } | null = null;
let mgTab: MgTab = 'vars';
let mgReadReq = 0;
const mgReadOwned = new Set<number>();
let mgReading = false;
let mgReadErr: string | null = null;
let mgStopped = false;
/** 읽는 중 · 실행 중 진행(PROGRESS) — op별 글. */
let mgProg: { op: 'merge-read' | 'merge-check' | 'merge'; done: number; total: number } | null = null;
/** 꺼 둔 묶음 열쇠(탭마다 — 다시 읽으면 비움, 건너뜀이던 묶음은 꺼진 채로 넣는다). */
const mgOff: Record<MgTab, Set<string>> = { vars: new Set(), styles: new Set() };
/** 사용자가 고른 남길 것(묶음 열쇠 → id, 탭마다 — 다시 읽어도 그 id가 묶음에 있으면 남는다 MG-P5). */
const mgKeep: Record<MgTab, Map<string, string>> = { vars: new Map(), styles: new Map() };
/** 읽은 때의 묶음 순서(남길 것을 바꿔도 줄이 뛰지 않게 — 건너뜀에서 올라오면 이 제자리로). */
const mgRank = new Map<string, number>();
let mgRunReq = 0;
let mgRunning = false;
type MgResultMsg = Extract<CodeToUi, { type: 'MERGE_RESULT' }>;
let mgResult: MgResultMsg | null = null;
function toolRow(id: ToolId): HTMLElement { return $('toolList').querySelector<HTMLElement>(`[data-tool="${id}"]`)!; }
/* 컴포넌트 만들기(docs/component-system/generator.md §3.1 — B.106) — 1단계 분석 · 2단계 결과. 상태는 screen.ts가 든다. */
const cg = createGenerator({
  t,
  send: (msg, quiet) => {
    const reqId = ++bindReqSeq;
    msg.reqId = reqId;
    if (quiet) opSilent = true; // 조용한 읽기 — 진행 테두리 밖(T-P24)
    send(msg);
    if (quiet) opSilent = false;
    return reqId;
  },
  writeLockReason: () => writeLockReason(),
  visible: () => activeTab === 'tools' && toolScreen === 'component' && !isMini,
  showError: (slot, raw, onRetry) => {
    const el = $(slot);
    dropErrorBox(el);
    el.className = 'status';
    el.replaceChildren();
    // 다음 할 일은 오류 키마다(`cg.errAction.{키}`가 있으면 그것 — B.107b 저장 실패), 없으면 공통 `cg.errAction`.
    const ek = raw.slice('cg.err.'.length);
    const f: FriendlyError = raw.startsWith('cg.err.') ? { message: t(`cg.err.${ek}`), action: hasString(`cg.errAction.${ek}`) ? t(`cg.errAction.${ek}`) : t('cg.errAction'), retryable: true } : explainError(raw);
    const { box, retry } = errorBox(f, f.retryable ? onRetry : null);
    el.appendChild(box);
    const card = cardOf(el);
    if (retry && card) holdPrimaries(card, retry); // C-D14 — 상자가 있는 동안 [다시 시도]가 그 카드의 유일한 주 버튼
  },
  dropError: (slot) => {
    const el = $(slot);
    dropErrorBox(el);
    el.replaceChildren();
    el.className = 'status';
  },
  setWarn: (slot, text) => setStatus(slot, text, 'warn'),
  setInfo: (slot, text) => setStatus(slot, text, 'info'),
  switchStep: (apply) => {
    const on = activeTab === 'tools' && toolScreen === 'component';
    if (on) screenScroll.set(screenKey(), window.scrollY);
    apply();
    if (on) { const y = screenScroll.get(screenKey()) ?? 0; requestAnimationFrame(() => window.scrollTo(0, y)); }
  },
  confirm: (text, ok, onOk) => {
    const cancel = modalButton(t('common.cancel'), () => closeModal());
    const go = modalButton(ok, () => { closeModal(); onOk(); }, true);
    openModal(text, document.createElement('div'), [cancel, go], undefined, undefined, { focus: cancel });
  },
  choose: (text, a, b, onA, onB) => {
    // 둘 중 하나(B.108 취소 뒤 묻기) — 닫기(Esc · 바깥)는 b(주 버튼 · 남기기)로 본다: 지우는 쪽을 실수로 고르지 않게.
    let picked = false;
    const ba = modalButton(a, () => { picked = true; closeModal(); onA(); });
    const bb = modalButton(b, () => { picked = true; closeModal(); onB(); }, true);
    openModal(text, document.createElement('div'), [ba, bb], undefined, () => { if (!picked) { picked = true; onB(); } }, { focus: bb });
  },
  toast: (text) => notify(text, 'warning'),
});
let palP: PaletteResult | null = null;
/** 지금 목록을 그린 입력의 키 · 마지막으로 지금 번호 응답을 받은 입력의 키 — 다르면 "세는 중" 잠금. */
let palKey = '';
let palCountedKey: string | null = null;
/** hex가 틀렸을 때의 경고 글(목록은 마지막으로 맞던 값). */
let palInvalid: string | null = null;
let palPreviewReq = 0;
const palOwned = new Set<number>();
const palReqKey = new Map<number, string>();
let palCount: { n: number; names: string[] } | 'fail' | null = null;
let palDeferred = false;
let palTimer = 0;
let palMakeReq = 0;
let palMakeMsg: Extract<UiToCode, { type: 'CREATE_TOKENS' }> | null = null;
/** B.153 PS-D1 — Pro일 때 사용자가 고른 체크 값(이번 창 동안 기억 — 저장하지 않음). 요금제가 바뀌면 Pro = 켬 · 무료 = 끔. */
let palSemPick = true;
/** B.153 PS-D4 — 마지막으로 센 기본 Semantic(s = 이번에 다루는 전체 = 만듦 + 바뀜 + 그대로, kept 뺌 · kept 이름). 체크가 꺼졌거나 세기 전이면 null. */
let palSemCount: { s: number; kept: string[] } | null = null;

/**
 * 연결 중(§4.6 "찾기 · 연결의 수") — 그 연결(APPLY_SELECTED)의 reqId, 아니면 0.
 * 보낼 때 세우고, 그 reqId의 APPLY_RESULT나 op: 'APPLY_SELECTED'인 ERROR에서 내린다.
 * opPending은 쓰지 않는다 — 다른 작업의 ERROR가 오면 opReceived가 통째로 비운다.
 * 초기화 중 setLock이 읽으므로 맨 위에 둔다.
 */
let bindLinking = 0;
/** 연결 중에 사용자가 선택을 바꿨다 — 결과 지우기를 미뤄 뒀다(연결이 성공하면 결과 카드, 아니면 그때 지운다). */
let bindSelChangedDuringLink = false;
/** 마지막으로 보낸 연결 자리 — 연결 오류의 [다시 시도]가 쓴다(lastSentMsg는 그 뒤 다른 요청으로 바뀔 수 있다). */
type LinkJob = { items: Extract<UiToCode, { type: 'APPLY_SELECTED' }>['items']; textStyles: { styleId: string; nodeIds: string[]; mainIds?: (string | null)[] }[] };
/**
 * SELECT_NODES 결과(SELECT_RESULT) 경고가 돌아올 자리. `selectNodes`를 부르는 연결 화면 건너뛴 곳의
 * [레이어 선택]은 'applyStatus'(상태 줄), 변수 상세 [쓰인 곳] 레이어 줄은 'list'(Toast)로 지정한다.
 * 카드 3 [선택](SELECT_NODES 직접) · `selectVarUsers`(SELECT_VAR_USERS — 결과는 같은 SELECT_RESULT)는 'list'로 정한다.
 */
let selectStatusTarget = 'applyStatus';
/** 레이어 선택 요청 — 결과 경고가 돌아올 자리를 함께 기억한다. */
function selectNodes(ids: string[], statusId: string): void {
  selectStatusTarget = statusId;
  if (statusId === 'applyStatus' && activeTab === 'select') bindLayerSelectPending = true; // 사유 칩·레이어 머리
  send({ type: 'SELECT_NODES', ids });
}

/**
 * 목록 마운트를 비운다(점진 렌더는 값을 직접 고르기 색 표뿐이라 S-6c2에서 함께 없앰).
 */
function clearMount(mount: HTMLElement): void {
  mount.innerHTML = '';
}

/** 투명도 꼬리(" 8%") — 반올림해 100%면 빈 글(ia-v4 §4.6 값 글 · V-D2). */
const alphaTail = (alpha?: number): string => (alpha != null && alpha < 1 && alphaPct(alpha) < 100 ? ` ${alphaPct(alpha)}%` : '');
/** 칩 열 x — 트리 왼쪽 끝 기준(ia-v4 §2.7 TR-D5 · TR-D16). */
const BIND_COL = 104;
const MAKE_COL = 104;
const RENAME_COL = 150;


/* ---------- 0 · 브랜드 팔레트 ---------- */
const brandColor = $('brand') as HTMLInputElement;
const brandHex = $('brandHex') as HTMLInputElement;
// 컬러 피커 ↔ HEX 텍스트 동기화
brandColor.addEventListener('input', () => {
  brandHex.value = brandColor.value;
});
brandHex.addEventListener('input', () => {
  if (HEX6.test(brandHex.value)) brandColor.value = brandHex.value.toLowerCase();
});
// 보조색도 같은 피커 ↔ HEX 쌍(와이어 시드 둘째 줄). 피커만 두면 브랜드 가이드에 적힌
// 코드를 그대로 넣을 방법이 없다 — 주색과 같은 입력 수단을 준다.
const brand2Color = $('brand2') as HTMLInputElement;
const brand2Hex = $('brand2Hex') as HTMLInputElement;
brand2Color.addEventListener('input', () => {
  brand2Hex.value = brand2Color.value;
});
brand2Hex.addEventListener('input', () => {
  if (HEX6.test(brand2Hex.value)) brand2Color.value = brand2Hex.value.toLowerCase();
});


/** #3: 색 토큰 이름을 hue-Global(`color/blue/500`, 겹치면 반 단계 `450` · `550` — §2.12 12.11)로 변환 — 추출 hex명 정규화. */
function huefyTokenColors(toks: DraftToken[]): void {
  const idx: number[] = [];
  const hexes: string[] = [];
  toks.forEach((t, i) => {
    // 그림자 색(effectColor)도 같은 `color/` 이름 공간이다 — 빼면 `color/000000`이 hex 이름으로 남는다.
    if ((t.category === 'color' || t.category === 'effectColor') && typeof t.value === 'string') {
      idx.push(i);
      hexes.push(t.value);
    }
  });
  if (!idx.length) return;
  // 같은 hex는 같은 이름 — 채움색과 그림자색이 둘 다 #000000이면 `gray/950`·`gray/950-2` 두 변수가
  // 아니라 한 변수(스코프 합집합)가 돼야 한다. 고유 hex만 이름 짓고 되돌려 붙인다.
  // 불투명 토큰의 hex를 먼저 — 반투명 때문에 불투명 색 이름이 `-2`로 밀리지 않게(ia-v3 §2.11 "반투명 색 토큰").
  const opaqueFirst = [...idx.filter((ti) => toks[ti].alpha == null), ...idx.filter((ti) => toks[ti].alpha != null)];
  const uniq = [...new Set(opaqueFirst.map((ti) => (toks[ti].value as string).toLowerCase()))];
  const opaqueCount = new Set(idx.filter((ti) => toks[ti].alpha == null).map((ti) => (toks[ti].value as string).toLowerCase())).size;
  const names = nameColorsByHue(uniq, opaqueCount); // 겹치면 반 단계(§2.12 12.11)
  const nameOf = new Map(uniq.map((h, i) => [h, names[i]]));
  idx.forEach((ti, k) => {
    const base = nameOf.get(hexes[k].toLowerCase());
    const a = toks[ti].alpha;
    if (base) toks[ti].name = a != null && a < 1 ? `${base}-a${alphaPct(a)}` : base;
  });
}

// 보조색 사용 토글 → 보조색·하모니 입력 활성/비활성 동기화.
function syncSecondaryControls(): void {
  const on = ($('useBrand2') as HTMLInputElement).checked;
  brand2Color.disabled = !on;
  brand2Hex.disabled = !on;
  ($('harmony') as HTMLSelectElement).disabled = !on;
}
$('useBrand2').addEventListener('change', syncSecondaryControls);
syncSecondaryControls();

// 팔레트 ‘적용’ — 생성된 팔레트를 변수에 직접 커밋(생성=미리보기 / 적용=커밋).

/* ---------- 버튼 ---------- */
/* #19: 설정은 설정 탭에만 있고, 바뀌면 곧바로 파일에 기억한다(저장 버튼 없음).
   타이핑 중 매 키마다 보내지 않도록 한 박자 늦춘다. */
let settingsSaveTimer = 0;
function saveSettings(): void {
  clearTimeout(settingsSaveTimer);
  settingsSaveTimer = window.setTimeout(() => {
    send({
      type: 'SET_SETTINGS',
      base: Number(($('base') as HTMLInputElement).value) || 16,
      maxDepth: readMaxDepth(),
    });
  }, 350);
}

($('base') as HTMLInputElement).addEventListener('input', saveSettings);
($('depth') as HTMLInputElement).addEventListener('input', saveSettings);


/* ---------- 2.6 · 텍스트 스타일 (Phase C) ---------- */
/** 폰트는 행별 폰트 셀로 보존(스캔 행 읽기 전용). 수동 행/폴백의 기본 패밀리만 상수로 둔다. */
const DEFAULT_TS_FAMILY = 'Inter';

/** 크기 순서 제자리에 흐린 줄을 끼운 목록(보통 줄 순서는 그대로). */
function withDecimals<T extends { fontSize: number }, D extends { fontSize: number }>(rows: readonly T[], dec: readonly D[]): (T | { decimal: D })[] {
  const out: (T | { decimal: D })[] = [];
  const ds = [...dec].sort((a, b) => b.fontSize - a.fontSize);
  let i = 0;
  for (const r of rows) {
    while (i < ds.length && ds[i].fontSize > r.fontSize) out.push({ decimal: ds[i++] });
    out.push(r);
  }
  while (i < ds.length) out.push({ decimal: ds[i++] });
  return out;
}

/** 요약 한 줄 — "Inter · 32 / 120% / 0 · Bold". 행간·자간은 원본 단위로 보여준다. */
function tsSummary(s: Pick<TextStyleSpec, 'family' | 'fontSize' | 'lineHeight' | 'lineHeightPercent' | 'letterSpacing' | 'letterSpacingPercent' | 'style'>): string {
  const lh = s.lineHeight > 0 ? (s.lineHeightPercent ? `${s.lineHeightPercent}%` : `${s.lineHeight}px`) : 'AUTO';
  const ls = s.letterSpacingPercent ? `${s.letterSpacingPercent}%` : `${s.letterSpacing}`;
  return `${s.family} · ${s.fontSize} / ${lh} / ${ls} · ${s.style}`;
}

/* ---------- 안 쓰는 변수 찾기(docs/unused-vars.md) — 변수 탭 ⋯ 메뉴 · 팝업 하나 ---------- */
type UnusedState = 'loading' | 'reading' | 'result' | 'checking' | 'error';
let unusedState: UnusedState | null = null;
let unusedReq = 0;
let unusedDelReq = 0;
let unusedItems: { id: string; kind: 'none' | 'chain' }[] = [];
let unusedMeta = { pages: 0, layers: 0 };
let unusedProg = { done: 0, total: 0 };
let unusedErr = '';
let unusedLastIds: string[] = [];
const unusedOn = new Set<string>();
const unusedCollapsed = new Set<string>();
let unusedTitle: HTMLElement | null = null;
let unusedBody: HTMLElement | null = null;
let unusedFoot: HTMLElement | null = null;
let unusedWarn: HTMLElement | null = null;
/** 읽기 · 다시 확인 중(닫힘 = 취소 — §1). */
const unusedBusy = (): boolean => unusedState === 'loading' || unusedState === 'reading' || unusedState === 'checking';
function openUnused(opener: HTMLElement): void {
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  unusedItems = [];
  unusedOn.clear();
  unusedCollapsed.clear();
  unusedProg = { done: 0, total: 0 };
  unusedState = 'loading';
  unusedTitle = document.createElement('span');
  unusedBody = document.createElement('div');
  unusedBody.className = 'unused-body';
  unusedWarn = document.createElement('div');
  unusedWarn.className = 'ux danger';
  unusedWarn.hidden = true;
  const cancel = modalButton(t('common.cancel'), () => requestCloseModal('button'));
  cancel.dataset.unused = 'cancel';
  // 닫은 뒤 포커스 = 연 단추, 지워서 로컬 변수가 0개면(빈 상태 — 머리 줄 없음) 빈 상태 [＋ 변수 만들기](unused-vars.md §3 · B.16 C3).
  const box = openModal(unusedTitle, unusedBody, [cancel], () => (varScreen() === 'empty' ? $('btnVarEmptyCreate') : opener), () => {
    if (unusedBusy()) send({ type: 'CANCEL', op: 'unused' }); // ①②④에서 닫힘 = 취소(Esc · 바깥 · 최소화 포함)
    unusedState = null;
    unusedTitle = unusedBody = unusedFoot = unusedWarn = null;
  }, { focus: cancel, footTop: [unusedWarn] });
  unusedFoot = box.querySelector('.m-foot');
  unusedReq = ++bindReqSeq;
  send({ type: 'SCAN_UNUSED_VARS', reqId: unusedReq });
  unusedRender();
}
/** 아래 고정 줄 단추를 바꿔 끼운다 — [취소]에 포커스가 있었으면 정한 자리로(§3 구현 메모). */
function unusedSetFoot(btns: HTMLButtonElement[], focusTo: () => HTMLElement | null): void {
  const foot = unusedFoot;
  if (!foot) return;
  const hadCancel = (document.activeElement as HTMLElement | null)?.dataset.unused === 'cancel';
  foot.replaceChildren(...btns);
  if (hadCancel) (focusTo() ?? btns[btns.length - 1])?.focus();
}
function unusedProgressBand(text: string): HTMLElement {
  const u = document.createElement('div');
  u.className = 'ux unused-prog';
  u.setAttribute('role', 'status');
  u.setAttribute('aria-live', 'polite');
  const bar = document.createElement('div');
  bar.className = 'bar';
  const fill = document.createElement('div');
  fill.className = 'bar-fill';
  fill.style.width = unusedProg.total ? `${Math.round((unusedProg.done / unusedProg.total) * 100)}%` : '0%';
  bar.appendChild(fill);
  const row = document.createElement('div');
  row.className = 'row';
  const sp = document.createElement('span');
  sp.className = 'muted';
  sp.textContent = text;
  row.appendChild(sp);
  u.append(bar, row);
  return u;
}
/** 그릴 줄 — 지금 변수 표에 있는 것만(§3), 컬렉션은 사이드바 순서 · 이름 순. */
function unusedRows(): { col: VarCollection; rows: { v: VarRow; kind: 'none' | 'chain' }[] }[] {
  const byId = new Map(vmVars.map((v) => [v.id, v]));
  const out: { col: VarCollection; rows: { v: VarRow; kind: 'none' | 'chain' }[] }[] = [];
  for (const col of vmCols) {
    const rows = unusedItems
      .map((x) => ({ v: byId.get(x.id), kind: x.kind }))
      .filter((x): x is { v: VarRow; kind: 'none' | 'chain' } => !!x.v && x.v.collectionId === col.id)
      .sort((a, b) => (a.v.name < b.v.name ? -1 : a.v.name > b.v.name ? 1 : 0));
    if (rows.length) out.push({ col, rows });
  }
  return out;
}
/** 변수를 직접 가리키는 서로 다른 로컬 변수 id(어느 모드든). */
function unusedPointers(id: string): Set<string> {
  const out = new Set<string>();
  for (const v of vmVars) for (const c of Object.values(v.values)) if (c.kind === 'alias' && c.aliasId === id && v.id !== id) out.add(v.id);
  return out;
}
function unusedRender(): void {
  const body = unusedBody;
  if (!body || !unusedTitle || !unusedState) return;
  const st = unusedState;
  const groups = st === 'result' || st === 'checking' ? unusedRows() : [];
  const n = groups.reduce((a, g) => a + g.rows.length, 0);
  unusedTitle.textContent = (st === 'result' || st === 'checking') && n ? t('unused.titleN', { n }) : t('unused.title');
  clearMount(body);
  const cancelBtn = (): HTMLButtonElement => { const b = modalButton(t('common.cancel'), () => requestCloseModal('button')); b.dataset.unused = 'cancel'; return b; };
  if (unusedWarn) unusedWarn.hidden = true;
  if (st === 'loading' || st === 'reading') {
    body.appendChild(unusedProgressBand(st === 'loading' ? t('unused.loading') : t('unused.reading', { done: unusedProg.done, total: unusedProg.total })));
    return;
  }
  if (st === 'error') {
    const box = document.createElement('div');
    box.className = 'ux danger';
    const h = document.createElement('div');
    h.className = 'ux-h';
    const ttl = document.createElement('span');
    ttl.className = 'ux-t';
    ttl.textContent = t('unused.readFail');
    h.appendChild(ttl);
    box.appendChild(h);
    if (unusedErr) { const g = document.createElement('div'); g.className = 'hint'; g.textContent = unusedErr; box.appendChild(g); }
    body.appendChild(box);
    const retry = modalButton(t('common.retry'), () => {
      if (unusedLastIds.length) unusedStartDelete(unusedLastIds);
      else { unusedState = 'loading'; unusedProg = { done: 0, total: 0 }; unusedReq = ++bindReqSeq; send({ type: 'SCAN_UNUSED_VARS', reqId: unusedReq }); unusedRender(); }
    }, true);
    unusedSetFoot([modalButton(t('common.close'), () => requestCloseModal('button')), retry], () => retry);
    return;
  }
  const summary = document.createElement('div');
  summary.className = 'muted unused-sum';
  summary.textContent = t('unused.summary', { p: unusedMeta.pages, l: unusedMeta.layers.toLocaleString('en-US') });
  if (!n) {
    body.appendChild(summary);
    const z = document.createElement('div');
    z.className = 'unused-none';
    z.textContent = t('unused.none');
    body.appendChild(z);
    const close = modalButton(t('common.close'), () => requestCloseModal('button'));
    unusedSetFoot([close], () => close);
    return;
  }
  const locked = st === 'checking';
  if (locked) body.appendChild(unusedProgressBand(t('unused.checking', { done: unusedProg.done, total: unusedProg.total })));
  const note = document.createElement('div');
  note.className = 'banner caution';
  note.textContent = t('unused.libNote');
  body.append(note, summary);
  // 목록 위 줄(§2.7)
  const top = document.createElement('div');
  top.className = 'tree-top';
  const lbl = document.createElement('span');
  lbl.textContent = t('unused.top');
  const grow = document.createElement('span');
  grow.className = 'grow';
  const links = document.createElement('span');
  const all = groups.flatMap((g) => g.rows.map((r) => r.v.id));
  const link = (label: string, on: boolean, key: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'link link-btn ds-btn--link';
    b.textContent = label;
    b.dataset.unusedAll = key;
    if (locked) b.setAttribute('aria-disabled', 'true');
    b.addEventListener('click', () => { if (locked) return; for (const id of all) on ? unusedOn.add(id) : unusedOn.delete(id); unusedRender(); });
    return b;
  };
  links.append(link(t('bind.allOn'), true, 'on'), ' · ', link(t('bind.allOff'), false, 'off'));
  top.append(lbl, grow, links);
  body.appendChild(top);
  const tree = document.createElement('div');
  tree.className = 'tree unused-tree';
  tree.setAttribute('aria-label', t('unused.title'));
  body.appendChild(tree);
  const items: TreeItem[] = groups.map((g) => {
    const hs = headState(g.rows.map((r) => ({ on: unusedOn.has(r.v.id) })));
    return {
      key: `uc:${g.col.id}`, head: true, group: true, name: g.col.name, countText: t('tree.count', { n: g.rows.length }), indent: 0,
      sw: { state: hs, label: t('tree.headAria', { name: g.col.name }), onToggle: () => { const to = headToggleTarget(hs); for (const r of g.rows) to ? unusedOn.add(r.v.id) : unusedOn.delete(r.v.id); unusedRender(); } },
      children: g.rows.map((r) => {
        const cell = r.v.values[g.col.defaultModeId ?? g.col.modes[0]?.modeId ?? ''];
        const val = cell?.kind === 'color' ? cell.hex : cell ? cellText(cell) : '';
        const markVal = r.v.type === 'COLOR' ? '#000000' : r.v.type === 'FLOAT' ? '0' : 'a'; // 종류 표시는 변수 타입으로(별칭도 ● · #)
        const cells: HTMLElement[] = [varChip(r.v.name, markVal), cell?.kind === 'alias' ? Object.assign(document.createElement('span'), { className: 'tr-sub', textContent: cellText(cell) }) : valueChip(val, cell?.kind === 'color' ? cell.alpha : undefined)];
        const right: HTMLElement[] = [];
        if (r.kind === 'chain') {
          const tag = mkTag(t('unused.chainTag'), t('unused.chainTip', { m: unusedPointers(r.v.id).size }));
          tag.setAttribute('aria-label', `${t('unused.chainTag')} — ${tag.title}`);
          right.push(tag);
        }
        const on = unusedOn.has(r.v.id);
        return { key: `uv:${r.v.id}`, indent: 24, cells, right, off: !on, sw: { state: on, label: r.v.name, onToggle: () => { on ? unusedOn.delete(r.v.id) : unusedOn.add(r.v.id); unusedRender(); } } } as TreeItem;
      }),
    } as TreeItem;
  });
  const hadTree = document.activeElement?.closest?.('.unused-tree') ? (document.activeElement as HTMLElement).dataset.tkey : null;
  renderTree(tree, items, { collapsed: unusedCollapsed, rerender: unusedRender, expandLabel: t('tree.expand'), collapseLabel: t('tree.collapse'), locked });
  if (hadTree) focusRow(tree, hadTree);
  // 빨강 띠 — 켠 변수를 가리키는데 켜지 않은 로컬 변수 수(§3 {m})
  const keep = new Set<string>();
  for (const id of unusedOn) for (const p of unusedPointers(id)) if (!unusedOn.has(p)) keep.add(p);
  if (unusedWarn) {
    unusedWarn.hidden = !keep.size || locked;
    unusedWarn.replaceChildren();
    const h = document.createElement('div');
    h.className = 'ux-h';
    const tt = document.createElement('span');
    tt.className = 'ux-t';
    tt.textContent = t('unused.keepWarn', { m: keep.size });
    h.appendChild(tt);
    unusedWarn.appendChild(h);
  }
  if (locked) { unusedSetFoot([cancelBtn()], () => null); return; }
  const k = [...unusedOn].filter((id) => all.includes(id)).length;
  const del = modalButton(t('unused.deleteBtn', { k }), () => {
    if (del.getAttribute('aria-disabled') === 'true') return;
    unusedStartDelete([...unusedOn].filter((id) => all.includes(id)));
  });
  del.className = 'danger ds-btn--danger';
  del.dataset.unused = 'delete';
  const lock = writeLockReason();
  setLock(del, lock || !k ? 'prereq' : null, lock ?? t('unused.deleteNeed'));
  const close = modalButton(t('common.close'), () => requestCloseModal('button'));
  if (!unusedFoot?.querySelector('[data-unused="delete"]') || unusedFoot.children.length !== 2) unusedSetFoot([close, del], () => tree.querySelector<HTMLElement>('.tr') ?? close);
  else {
    // 단추만 새로(포커스 유지) — 지우기 단추 글 · 잠금
    const old = unusedFoot.querySelector<HTMLButtonElement>('[data-unused="delete"]')!;
    const wasFocus = document.activeElement === old;
    old.replaceWith(del);
    if (wasFocus) del.focus();
  }
}
function unusedStartDelete(ids: string[]): void {
  if (!ids.length) return;
  unusedLastIds = ids;
  unusedState = 'checking';
  unusedProg = { done: 0, total: 0 };
  unusedDelReq = ++bindReqSeq;
  send({ type: 'DELETE_VARIABLES', reqId: unusedDelReq, ids });
  unusedRender();
}
function onUnusedProgress(op: 'unused' | 'unused-delete', done: number, total: number): void {
  if (!unusedState) return;
  if (op === 'unused' && (unusedState === 'loading' || unusedState === 'reading')) unusedState = total ? 'reading' : 'loading';
  unusedProg = { done, total };
  unusedRender();
}
function onUnusedVars(msg: Extract<CodeToUi, { type: 'UNUSED_VARS' }>): void {
  if (msg.reqId !== unusedReq || !unusedState || msg.cancelled) return;
  unusedItems = msg.items;
  unusedMeta = { pages: msg.pages, layers: msg.layers };
  unusedLastIds = [];
  unusedState = 'result';
  send({ type: 'GET_VAR_TABLE' }); // 낡은 표 대비 — 새 표가 오면 다시 그린다(onVarTable)
  unusedRender();
}
function onVariablesDeleted(msg: Extract<CodeToUi, { type: 'VARIABLES_DELETED' }>): void {
  if (msg.reqId !== unusedDelReq || msg.cancelled) return;
  if (unusedState) { unusedState = null; closeModal(); }
  const tail = (msg.skipped ? t('unused.skippedTail', { s: msg.skipped }) : '') + (msg.failed ? t('unused.failedTail', { f: msg.failed }) : '');
  const text = (msg.deleted ? t('unused.deleted', { d: msg.deleted }) : t('unused.deletedNone')) + tail;
  // tone(§4.1b 표 2): 못 지움 0 — 지운 수 > 0 success · 0 info / 못 지움 > 0 — 지운 수 > 0 warning · 0 error. 건너뜀은 tone에 넣지 않는다.
  notify(text, msg.failed ? (msg.deleted ? 'warning' : 'error') : msg.deleted ? 'success' : 'info', msg.skipped ? { tip: t('unused.skippedTip') } : {});
}
/** 읽기 · 지우기 오류(§1) — 팝업이 열려 있으면 ⑤, 닫힌 뒤면 상태 줄(최소화는 쓰기 작업 규칙). true = 처리함. */
function onUnusedError(msg: Extract<CodeToUi, { type: 'ERROR' }>): boolean {
  if (msg.op !== 'SCAN_UNUSED_VARS' && msg.op !== 'DELETE_VARIABLES') return false;
  if (unusedState) {
    unusedState = 'error';
    unusedErr = explainError(msg.message).message;
    unusedRender();
    return true;
  }
  if (msg.op === 'DELETE_VARIABLES' && !isMini) notify(t('unused.deleteFail'), 'error', { tip: explainError(msg.message).message });
  return true;
}
/* ---------- JSON 가져오기(docs/json-import.md — B.128) — 변수 탭 머리 줄 [⤒] · 빈 상태 [Import JSON] · 팝업 하나 ---------- */
type ImportState = 'input' | 'reading' | 'preview' | 'confirm' | 'applying' | 'error';
let importState: ImportState | null = null;
let importText = '';
let importParsed: ParsedImport | null = null;
let importRows: ImportRow[] = [];
const importOn = new Set<string>();
const importCollapsed = new Set<string>();
let importReq = 0;
let importApplyReq = 0;
let importProg = { done: 0, total: 0 };
let importErr = '';
let importErrDetail = '';
let importOpener: HTMLElement | null = null;
let importTitle: HTMLElement | null = null;
let importBody: HTMLElement | null = null;
let importFoot: HTMLElement | null = null;
/** 가져오기 뒤 닫힘 — 다시 읽은 표로 그릴 때 입구 단추로 포커스(§1 "닫은 뒤 포커스"). */
let importFocusPending = false;
/** importFocusPending이 선 뒤 첫 VAR_TABLE이 renderVarScreen을 부르는 동안만 참. */
let importFocusArm = false;
/** 사유 글(§8) — 키 + 자리 값. */
const importReasonText = (r: ImportReason | undefined): string => (r ? t(r.key, r.vars) : '');
function openImport(opener: HTMLElement): void {
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  importFocusPending = false;
  importOpener = opener;
  importState = 'input';
  importParsed = null;
  importRows = [];
  importOn.clear();
  importCollapsed.clear();
  importTitle = document.createElement('span');
  importTitle.textContent = t('import.title');
  importBody = document.createElement('div');
  importBody.className = 'unused-body import-body';
  const cancel = modalButton(t('common.cancel'), () => requestCloseModal('button'));
  // 닫은 뒤 포커스 = 연 단추(가져오기 뒤에는 importFocusPending이 표를 다시 읽은 뒤 정한다 — §1).
  const box = openModal(importTitle, importBody, [cancel], () => (importOpener && importOpener.offsetParent ? importOpener : varScreen() === 'empty' ? $('btnVarEmptyImport') : $('btnHeadImport')), () => {
    if (importState === 'applying') send({ type: 'CANCEL', op: 'import' }); // ④에서 닫힘 = 취소(§2 "닫힘")
    importState = null;
    importTitle = importBody = importFoot = null;
  }, {
    // ③c의 Esc만 ③으로(§6.1) — ✕ · 바깥 누름은 닫는다.
    beforeClose: (how) => {
      if (how === 'esc' && importState === 'confirm') { importState = 'preview'; importRender(); return false; }
      return true;
    },
  });
  importFoot = box.querySelector('.m-foot');
  importRender();
}
function importSetFoot(btns: HTMLButtonElement[], focus?: HTMLElement | null): void {
  if (!importFoot) return;
  const hadFoot = !!document.activeElement && importFoot.contains(document.activeElement);
  importFoot.replaceChildren(...btns);
  if (focus) focus.focus();
  else if (hadFoot) btns[btns.length - 1]?.focus();
}
/** 진행 띠(§2.8) — 안 쓰는 변수 팝업과 같은 모양. */
function importProgressBand(text: string, pct: number): HTMLElement {
  const u = document.createElement('div');
  u.className = 'ux unused-prog';
  u.setAttribute('role', 'status');
  u.setAttribute('aria-live', 'polite');
  const bar = document.createElement('div');
  bar.className = 'bar';
  const fill = document.createElement('div');
  fill.className = 'bar-fill';
  fill.style.width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
  bar.appendChild(fill);
  const row = document.createElement('div');
  row.className = 'row';
  const sp = document.createElement('span');
  sp.className = 'muted';
  sp.textContent = text;
  row.appendChild(sp);
  u.append(bar, row);
  return u;
}
/** 읽기(§2 ①→②) — 순수 parseImport 뒤 견주기를 플러그인에 묻는다. */
function importRead(): void {
  const text = importText;
  if (!text.trim()) return;
  const base = Number(($('base') as HTMLInputElement).value) || 16;
  const parsed = parseImport(text, { base });
  if (parsed.error) {
    importState = 'error';
    importErr = parsed.error.key === 'import.errJson' ? t('import.errJson', { detail: parsed.error.detail ?? '' }) : t(parsed.error.key);
    importErrDetail = '';
    importRender();
    return;
  }
  importParsed = parsed;
  importState = 'reading';
  importReq = ++bindReqSeq;
  send({ type: 'IMPORT_PREVIEW', reqId: importReq, items: parsed.items, fields: parsed.fields });
  importRender();
}
/** B.156 PL-D1 — 미리보기 때 모드 2개 이상 컬렉션이 있었는가(없으면 참 — 줄 숨김). */
let importMultiMode = true;
function onImportPreview(msg: Extract<CodeToUi, { type: 'IMPORT_PREVIEW_RESULT' }>): void {
  if (msg.reqId !== importReq || importState !== 'reading') return;
  importRows = msg.rows;
  importMultiMode = msg.multiMode !== false;
  importOn.clear();
  for (const r of importRows) if (r.group === 'new') importOn.add(r.id); // New 켬 · Different 끔(JI-D4)
  importCollapsed.clear();
  importCollapsed.add('ig:same'); // Same 묶음은 처음 접힘(§4)
  if (!importRows.length) {
    importState = 'error';
    importErr = t('import.errEmpty');
    importErrDetail = '';
  } else importState = 'preview';
  importRender();
}
const importIsDiffLocked = (r: ImportRow): boolean => r.group === 'diff' && !isPaid;
/** "Needs" 잠금(§3.6) — 대상 파일 줄이 꺼졌거나 잠겼다. */
function importNeedsLocked(r: ImportRow, seen = new Set<string>()): boolean {
  if (!r.dep || seen.has(r.id)) return false;
  seen.add(r.id);
  const d = importRows.find((x) => x.id === r.dep);
  if (!d) return false;
  return !importRowOn(d, seen);
}
/** 실제로 켜진 줄인가 — 켠 상태이고 잠기지 않음. */
function importRowOn(r: ImportRow, seen = new Set<string>()): boolean {
  if (r.group !== 'new' && r.group !== 'diff') return false;
  if (importIsDiffLocked(r)) return false;
  return importOn.has(r.id) && !importNeedsLocked(r, seen);
}
const importOnRows = (): ImportRow[] => importRows.filter((r) => importRowOn(r));
function importRender(): void {
  const body = importBody;
  const st = importState;
  if (!body || !st) return;
  clearMount(body);
  const cancelBtn = (): HTMLButtonElement => modalButton(t('common.cancel'), () => requestCloseModal('button'));
  const backBtn = (): HTMLButtonElement => modalButton(t('import.back'), () => { importState = 'input'; importRender(); });
  if (st === 'input') {
    const wrap = document.createElement('div');
    wrap.className = 'import-in';
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = '.json,application/json';
    file.hidden = true;
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'ds-btn ds-btn--secondary';
    pick.dataset.import = 'file';
    pick.textContent = t('import.chooseFile');
    pick.addEventListener('click', () => file.click());
    const ta = document.createElement('textarea');
    ta.rows = 9;
    ta.placeholder = t('import.pastePh');
    ta.setAttribute('aria-label', t('import.pastePh'));
    ta.spellcheck = false;
    ta.value = importText;
    const fmt = document.createElement('div');
    fmt.className = 'muted import-fmt';
    fmt.textContent = t('import.formats');
    const pickRow = document.createElement('div');
    pickRow.append(pick, file);
    wrap.append(pickRow, ta, fmt);
    body.appendChild(wrap);
    const read = modalButton(t('import.read'), () => { if (!isLocked(read)) importRead(); }, true);
    read.dataset.import = 'read';
    const syncRead = (): void => setLock(read, importText.trim() ? null : 'prereq', t('import.needInput'));
    ta.addEventListener('input', () => { importText = ta.value; syncRead(); });
    file.addEventListener('change', () => {
      const f = file.files?.[0];
      if (!f) return;
      if (f.size > IMPORT_MAX_BYTES) { importText = ''; importState = 'error'; importErr = t('import.errSize'); importErrDetail = ''; importRender(); return; }
      const fr = new FileReader();
      fr.onload = () => { if (importState !== 'input') return; importText = String(fr.result ?? ''); ta.value = importText; importRead(); };
      fr.readAsText(f);
    });
    syncRead();
    importSetFoot([cancelBtn(), read]);
    return;
  }
  if (st === 'reading') {
    body.appendChild(importProgressBand(t('import.reading'), 35));
    importSetFoot([cancelBtn()]);
    return;
  }
  if (st === 'error') {
    const box = document.createElement('div');
    box.className = 'ux danger';
    box.setAttribute('role', 'alert');
    const h = document.createElement('div');
    h.className = 'ux-h';
    const ttl = document.createElement('span');
    ttl.className = 'ux-t';
    ttl.textContent = importErr;
    h.appendChild(ttl);
    box.appendChild(h);
    if (importErrDetail) { const g = document.createElement('div'); g.className = 'hint'; g.textContent = importErrDetail; box.appendChild(g); }
    body.appendChild(box);
    const back = backBtn();
    importSetFoot([back], back);
    return;
  }
  // ③ · ③c · ④ — 미리보기 목록
  const parsed = importParsed;
  const cnt = { new: 0, diff: 0, same: 0, bad: 0 };
  for (const r of importRows) cnt[r.group]++;
  const sum = document.createElement('div');
  sum.className = 'muted unused-sum';
  sum.dataset.import = 'sum';
  sum.textContent = t('import.sum', { n: importRows.length, setsPart: parsed && parsed.sets >= 2 ? t('import.setsPart', { s: parsed.sets }) : '' }) + (parsed?.overridden ? t('import.sumOverridden', { n: parsed.overridden }) : '');
  if (!cnt.new && !cnt.diff && !cnt.bad) {
    // ③′ 모두 같음
    body.appendChild(sum);
    const z = document.createElement('div');
    z.className = 'unused-none';
    z.textContent = t('import.nothing');
    body.appendChild(z);
    const close = modalButton(t('common.close'), () => requestCloseModal('button'));
    importSetFoot([backBtn(), close], close);
    return;
  }
  const locked = st === 'confirm' || st === 'applying';
  const onRows = importOnRows();
  const dOn = onRows.filter((r) => r.group === 'diff').length;
  if (st === 'confirm') {
    const note = document.createElement('div');
    note.className = 'banner caution';
    note.dataset.import = 'confirm';
    note.setAttribute('role', 'alert');
    const a = document.createElement('div');
    const b = document.createElement('b');
    b.textContent = t('import.confirmTitle', { d: dOn });
    a.appendChild(b);
    const c = document.createElement('div');
    c.textContent = t('import.confirmBody');
    note.append(a, c);
    body.appendChild(note);
  }
  if (st === 'applying') body.appendChild(importProgressBand(t('import.applying', { done: importProg.done, total: importProg.total }), importProg.total ? (importProg.done / importProg.total) * 100 : 0));
  body.appendChild(sum);
  if (!isPaid && (cnt.diff > 0 || importRows.some((r) => r.group === 'new' && r.tier === 'semantic'))) {
    const pn = document.createElement('div');
    pn.className = 'muted unused-sum';
    pn.dataset.import = 'proNote';
    pn.textContent = t('import.proNote');
    pn.title = t('import.proTip');
    body.appendChild(pn);
  }
  if (!importMultiMode && importRows.some((r) => r.addsMode)) {
    // B.156 PL-D3 — 모드를 더할 줄이 있고 모드 있는 파일이 아님(회색 정보 줄 · 잠금 아님)
    const pl = document.createElement('div');
    pl.className = 'muted unused-sum';
    pl.dataset.import = 'planNote';
    pl.textContent = t('import.planNote');
    body.appendChild(pl);
  }
  // 맨 위 한 줄(§4) — 링크 둘은 New · Different의 잠기지 않은 줄에만
  const top = document.createElement('div');
  top.className = 'tree-top';
  const lbl = document.createElement('span');
  lbl.textContent = t('import.onlyOn');
  const grow = document.createElement('span');
  grow.className = 'grow';
  const links = document.createElement('span');
  const togglable = importRows.filter((r) => (r.group === 'new' || r.group === 'diff') && !importIsDiffLocked(r));
  const link = (label: string, on: boolean, key: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'link link-btn ds-btn--link';
    b.textContent = label;
    b.dataset.importAll = key;
    if (locked) b.setAttribute('aria-disabled', 'true');
    b.addEventListener('click', () => { if (locked) return; for (const r of togglable) on ? importOn.add(r.id) : importOn.delete(r.id); importRender(); });
    return b;
  };
  links.append(link(t('bind.allOn'), true, 'on'), ' · ', link(t('bind.allOff'), false, 'off'));
  top.append(lbl, grow, links);
  body.appendChild(top);
  const tree = document.createElement('div');
  tree.className = 'tree unused-tree import-tree';
  if (locked) tree.dataset.locked = '';
  tree.setAttribute('aria-label', t('import.title'));
  body.appendChild(tree);
  const grpKey: Record<ImportGroup, string> = { new: 'import.grpNew', diff: 'import.grpDiff', same: 'import.grpSame', bad: 'import.grpBad' };
  const markOf = (r: ImportRow): string => (r.kind === 'COLOR' ? '#000000' : r.kind === 'FLOAT' ? '0' : r.kind ? 'a' : '');
  const valCell = (v: ImportValue | undefined): HTMLElement => {
    if (v?.t === 'alias') return Object.assign(document.createElement('span'), { className: 'tr-sub', textContent: `→ ${v.target}` });
    if (v?.t === 'color') return valueChip(importValueText({ ...v, a: 1 }), v.a < 1 ? v.a : undefined);
    return valueChip(importValueText(v));
  };
  const sub = (text: string, cls = ''): HTMLElement => Object.assign(document.createElement('span'), { className: `tr-sub${cls ? ` ${cls}` : ''}`, textContent: text });
  const lockedKeys: { key: string; paid: boolean; msg: string }[] = [];
  const items: TreeItem[] = (['new', 'diff', 'same', 'bad'] as ImportGroup[]).filter((g) => cnt[g] > 0).map((g) => {
    const rows = importRows.filter((r) => r.group === g);
    return {
      key: `ig:${g}`, head: true, group: true, name: t(grpKey[g]), countText: String(rows.length), indent: 0, sw: null,
      children: rows.map((r) => {
        const cells: HTMLElement[] = [varChip(r.name, markOf(r))];
        if (g === 'diff') cells.push(valCell(r.old), sub('→'), valCell(r.value));
        else if (g === 'bad') {
          const why = sub(importReasonText(r.reason), 'import-bad');
          why.title = r.reason?.key === 'import.rsPickDark' ? t('import.rsPickDarkTip') : why.textContent ?? ''; // B.154 DU-D6 — 짧은 사유 + 갈 곳 툴팁
          cells.push(why);
        }
        else cells.push(valCell(r.value));
        if (r.from && g !== 'bad') cells.push(sub(t('import.fromStyle', { style: r.from })));
        const needs = importNeedsLocked(r);
        if (needs) cells.push(sub(t('import.needs', { target: r.depName ?? '' })));
        const right: HTMLElement[] = [];
        if (g !== 'bad') right.push(sub(r.mode ? r.modeName ?? r.mode : r.tier === 'global' ? 'Global' : 'Semantic', 'import-where'));
        const paidLock = importIsDiffLocked(r);
        if (paidLock) {
          const l = Object.assign(document.createElement('span'), { className: 'import-lock', textContent: PAID_LOCK });
          l.title = t('common.paidTag');
          l.setAttribute('aria-hidden', 'true');
          right.push(l);
        }
        const toggle = g === 'new' || g === 'diff';
        const on = importRowOn(r);
        if (paidLock) lockedKeys.push({ key: `ir:${r.id}`, paid: true, msg: '' });
        else if (needs) lockedKeys.push({ key: `ir:${r.id}`, paid: false, msg: t('import.needs', { target: r.depName ?? '' }) });
        return {
          key: `ir:${r.id}`, indent: 24, cells, right, off: toggle ? !on : false,
          sw: toggle ? {
            state: on, label: paidLock ? `${r.name} · ${t('common.paidTag')}` : r.name, disabled: paidLock || needs,
            onLocked: paidLock ? showPaidReason : needs ? () => notify(t('import.needs', { target: r.depName ?? '' }), 'warning') : undefined,
            onToggle: () => { importOn.has(r.id) ? importOn.delete(r.id) : importOn.add(r.id); importRender(); },
          } : null,
        } as TreeItem;
      }),
    } as TreeItem;
  });
  const hadTree = document.activeElement?.closest?.('.import-tree') ? (document.activeElement as HTMLElement).dataset.tkey : null;
  renderTree(tree, items, { collapsed: importCollapsed, rerender: importRender, expandLabel: t('tree.expand'), collapseLabel: t('tree.collapse'), locked });
  // 잠긴 스위치를 누르면 사유(§4 · §5) — 문서 잠금 가로채기(onLockedActivate)가 읽는 표시
  for (const lk of lockedKeys) {
    const sw = tree.querySelector<HTMLElement>(`.tr[data-tkey="${CSS.escape(lk.key)}"] > .bv-switch`);
    if (!sw || locked) continue;
    if (lk.paid) sw.dataset.lock = 'paid';
    else { sw.dataset.lock = 'prereq'; sw.dataset.lockMsg = lk.msg; }
  }
  if (hadTree) focusRow(tree, hadTree);
  if (st === 'applying') { importSetFoot([cancelBtn()]); return; }
  if (st === 'confirm') {
    const cancel = modalButton(t('common.cancel'), () => { importState = 'preview'; importRender(); });
    const ok = modalButton(t('import.confirmOk'), () => importStartApply(), true);
    importSetFoot([cancel, ok], cancel); // 처음 포커스 [Cancel](§6.1)
    return;
  }
  const k = onRows.length;
  const go = modalButton(t('import.applyN', { k }), () => {
    if (isLocked(go)) return;
    if (dOn > 0) { importState = 'confirm'; importRender(); return; }
    importStartApply();
  }, true);
  go.dataset.import = 'apply';
  const wl = writeLockReason();
  setLock(go, wl || !k ? 'prereq' : null, wl ?? t('import.noneOn'));
  const back = backBtn();
  const keepGo = !!importFoot?.querySelector('[data-import="apply"]') && document.activeElement === importFoot?.querySelector('[data-import="apply"]');
  importSetFoot([back, go], keepGo ? go : undefined);
}
function importStartApply(): void {
  const parsed = importParsed;
  if (!parsed) return;
  const on = importOnRows().map((r) => ({ id: r.id, group: r.group }));
  if (!on.length) return;
  importState = 'applying';
  importProg = { done: 0, total: on.length };
  importApplyReq = ++bindReqSeq;
  send({ type: 'IMPORT_APPLY', reqId: importApplyReq, items: parsed.items, fields: parsed.fields, on });
  importRender();
}
function onImportProgress(done: number, total: number): void {
  if (importState !== 'applying') return;
  importProg = { done, total };
  importRender();
}
function onImportResult(msg: Extract<CodeToUi, { type: 'IMPORT_RESULT' }>): void {
  if (msg.reqId !== importApplyReq) return;
  const written = msg.created + msg.updated;
  const f = msg.failed.length;
  // 쓴 것 0 · 실패만 — 팝업을 닫지 않고 ⑤(§6.3)
  if (!written && f && !msg.canceled && importState) {
    importState = 'error';
    importErr = t('import.errAll');
    importErrDetail = importReasonText(msg.failed[0].reason);
    importRender();
    return;
  }
  if (importState) {
    if (written) importFocusPending = true;
    importState = null;
    closeModal();
  }
  const text = (written ? t('import.done', { c: msg.created, u: msg.updated }) : t('import.doneNone'))
    + (msg.skipped ? t('import.skippedPart', { s: msg.skipped }) : '')
    + (f ? t('import.failedPart', { f }) : '')
    + (msg.canceled ? t('import.canceledPart', { x: msg.canceled }) : '')
    + (written ? t('import.undoPart') : '');
  const tip = f ? msg.failed.slice(0, 5).map((x) => `${x.name} — ${importReasonText(x.reason)}`).join('\n') + (f > 5 ? '\n…' : '') : undefined;
  notify(text, f ? (written ? 'warning' : 'error') : written ? 'success' : 'info', tip ? { tip } : {});
}
/** 읽기 왕복 · 가져오기 오류(§7) — 팝업이 열려 있으면 ⑤, 닫힌 뒤면 Toast. true = 처리함. */
function onImportError(msg: Extract<CodeToUi, { type: 'ERROR' }>): boolean {
  if (msg.op !== 'IMPORT_APPLY' && msg.op !== 'IMPORT_PREVIEW') return false;
  importFocusPending = false;
  if (importState) {
    importState = 'error';
    importErr = msg.op === 'IMPORT_APPLY' ? t('import.errApply') : explainError(msg.message).message;
    importErrDetail = msg.op === 'IMPORT_APPLY' ? explainError(msg.message).message : '';
    importRender();
    return true;
  }
  if (msg.op === 'IMPORT_APPLY' && !isMini) notify(t('import.errApply'), 'error', { tip: explainError(msg.message).message });
  return true;
}
/** 등급이 바뀌면 ③을 다시(§5) — 무료로 내려가면 켠 Different를 끈다. ③c · ④는 그대로. */
function onImportTierChange(): void {
  if (!isPaid) for (const r of importRows) if (r.group === 'diff') importOn.delete(r.id);
  if (importState === 'preview') importRender();
}
/** 선택이 멎은 뒤 이만큼 기다렸다 연결 현황을 읽는다 — 드래그 선택 중 매 이벤트마다 목록이 비었다 찼다 하지 않게. */
const AUTO_SCAN_DELAY = 250;

/* 연결 카드 요청 번호 — 연결 현황·미리보기·연결·교체 응답이 순서 없이 와도(플러그인은 요청을
   동시에 처리한다) 마지막 요청의 응답만 화면에 그린다. 선택이 바뀌면 번호를 올려 진행 중이던
   요청의 응답을 무효로 만든다(이전 선택의 미리보기가 새 선택 위에 그려지지 않게). */
let bindReqSeq = 0;
let bindLatest = 0;
let autoScanTimer: ReturnType<typeof setTimeout> | null = null;
function nextBindReq(): number {
  if (autoScanTimer) { clearTimeout(autoScanTimer); autoScanTimer = null; } // 새 요청이 예약된 자동 조회보다 우선
  bindLatest = ++bindReqSeq;
  return bindLatest;
}
/** 응답이 지금 화면이 기다리는 요청의 것인가. reqId가 없는 응답(마법사 등 다른 경로)은 예전처럼 받는다. */
function isCurrentBindReply(reqId: number | undefined): boolean {
  return reqId === undefined || reqId === bindLatest;
}
/** 변수 찾기 · 텍스트 스타일 미리보기 응답을 기다린다 — 둘 다 오면 결과를 그린다(§4.2). */
let bindVarPending = false;
/** 연결 화면에 들어왔고 첫 스위치 포커스를 기다린다(§4.2). */
let bindFocusPending = false;
/** 연결 화면에 들어올 때 포커스가 있던 요소 — 그 뒤 사용자가 다른 곳으로 옮겼는지 가린다(§4.2 "포커스"). */
let bindFocusFrom: Element | null = null;
/** 찾기를 취소한 기준 · 실패한 기준(§2.6 · §4.1 4′ · §4.2 — 보낼 때의 기준 키). 끝나는 때(사용자 찾기 · 기준이 바뀜 · 선택 탭 다시 읽기)에 지운다.
 *  둘 중 나중에 생긴 쪽 하나만 남는다. 실패면 연결 화면 빈 상태 글을 띄우지 않는다(오류 줄이 말한다). */
let findCancelledFor: string | null = null;
let findFailedFor: string | null = null;
function findCancelledHere(): boolean { return !!baseline && findCancelledFor === baseline.ids.join(','); }
function findFailedHere(): boolean { return !!baseline && findFailedFor === baseline.ids.join(','); }
function clearFindEnd(): void { findCancelledFor = null; findFailedFor = null; }
/** 로컬 변수 0개 모습에서 텍스트 스타일 미리보기가 실패한 기준(ia-v4 §4.1 "텍스트 스타일 미리보기 실패" — B.73) · 그 오류 글.
 *  찾기는 성공했으므로 결과 · 읽은 기준은 그대로다. `clearFindEnd`가 지우지 않는다 — 다시 찾기를 실제로 보낼 때 · 사용자 찾기 · 기준이 바뀜 · 찾기 실패 · 취소에서 지운다. */
let tsFailedFor: string | null = null;
let tsFailErr: FriendlyError | null = null;
function tsFailedHere(): boolean { return !!baseline && tsFailedFor === baseline.ids.join(','); }
/** 실패 기억을 지운다. 지금 기준의 실패였으면 오류 띠를 걷고 결과 있음 표시만 내린다(연결 화면 "찾는 중") —
 *  찾은 기준 · 지난 후보 · 끈 줄 기억은 남겨 조용한 다시 읽기가 이어받는다(§4.2 "끈 스위치" · `clearBindPreview`를 부르지 않음). */
function dropTsFailed(): void {
  if (tsFailedFor == null) return;
  const here = tsFailedHere();
  tsFailedFor = null;
  tsFailErr = null;
  if (!here) return;
  bindPreviewed = false;
  setStatus('applyStatus', '', '');
}
/** 다른 작업 중이라 미룬 사용자 찾기의 기준 — 그 작업이 끝나면 사용자 찾기로 보낸다(만들기 카드 mcDeferUserFor와 같게). */
let selFindDeferUserFor: string | null = null;
let bindTsPending = false;
/** 끈 줄 기억(ia-v4 §4.2 "끈 줄 기억" — B.16 A1): 결과를 지우지만 끈 줄은 이어받아야 할 때 ⓐ 조용한 찾기 실패 ⓑ 작업 뒤 지움 —
 *  끈 (변수, 종류) 줄 · 끈 텍스트 스타일 줄을 기준과 함께 남긴다. 같은 기준의 다음 조용한 찾기 성공에 이어받고 지운다.
 *  사용자 찾기를 누름 · 기준이 바뀜 · 연결 성공이면 지운다. */
let bindOffMem: { base: string; rows: Set<string>; ts: Set<string> } | null = null;
function rememberOffRows(): void {
  if (!bindPreviewSel) return;
  const base = bindPreviewSel.join(',');
  const rows = offRowKeys(bindCandRaw, bindChecked);
  if (bindOffMem && bindOffMem.base === base) {
    for (const k of rows) bindOffMem.rows.add(k);
    for (const k of bindTsOff) bindOffMem.ts.add(k);
  } else bindOffMem = { base, rows, ts: new Set(bindTsOff) };
}
/** 작업이 끝날 때 나가 있던 지금 기준의 사용자 찾기(B.16 A3) — 끝까지 받되 결과는 그리지 않고, 두 응답 뒤 조용히 한 번 다시 찾는다. */
let bindUserWorkReq = 0;
/** 지금 기준의 사용자 찾기가 나가 있다(두 응답이 다 오기 전) — 이 동안 조용한 찾기는 미룬다(§4.2 "작업 뒤"). */
function userFindOut(): boolean {
  return !!selFindUserBase && selFindUserBase === baseKey() && (bindVarPending || bindTsPending);
}
/** 작업 직후 다시 읽기 때 이 기준의 연결 화면 결과를 지운다(ia-v4 §4.2 "작업 뒤" — B.16 A3 · A4). 최소화 중에도. */
function bindWorkClear(): void {
  if (bindLinking) return; // 연결 중이면 지우지 않는다 — 그 작업이 연결 자신이다
  if (userFindOut()) { bindUserWorkReq = bindLatest; return; }
  bindPreviewMini = false; // 작업 전에 보낸 찾기의 것 — 펼칠 때 다시 찾는다
  if (!bindPreviewed && !bindVarPending && !bindTsPending && !bindCandRaw.length) return;
  const onBind = !isMini && activeTab === 'select' && selSub === 'bind';
  const was = onBind ? document.activeElement : null;
  rememberOffRows(); // 끈 줄 기억 ⓑ
  bindLatest = ++bindReqSeq; // 나가 있던 조용한 찾기의 옛 응답을 버린다(예약된 자동 조회는 그대로)
  bindSilentReq = 0;
  bindTsReq = 0;
  selFindInFlight = false; // 옛 찾기가 "한 번에 하나" 막음에 걸려 다시 찾기를 막지 않게
  clearBindPreview();
  if (was instanceof HTMLElement && was !== document.body && goneEl(was)) $('btnSubBack').focus({ preventScroll: true });
}
/** 찾기 실행 — 변수 찾기(APPLY preview) + 텍스트 스타일 미리보기. silent = 조용한 읽기(§7) — 진행률 · 테두리 없이. */
function runBindPreview(silent = false): void {
  dropTsFailed(); // 실제로 보낼 때 — 보내기 · bindSilentCarry · 기다림 표시 전(B.73)
  // S5-D3 — 작업 직후 표시는 어느 찾기든 보낼 때 지우고, 조용한 찾기일 때만 작업 직후로 친다(응답 전 겹친 찾기는 표시가 남아 그대로 작업 직후).
  if (workFindPending) { workFindPending = false; if (silent) workFindReq = true; }
  bindHereSel = false;
  bindLeftSince = false;
  // 찾기 대상 = 목록 기준(IA v4 §2.5) — 플러그인이 만든 선택이어도 기준으로 센다.
  if (!baseline) return; // 찾기 대상은 목록 기준만(B.16 A6)
  const base = baseline;
  if (!silent) bindOffMem = null; // 사용자 찾기 — 모두 켬(끈 줄 기억 지움)
  // 변수 찾기는 늘 보낸다(ia-v4 §2.9 S2-P9 — 계층으로 쓸 컬렉션이 없는 모습은 없다. 로컬 변수 0개도 찾는다 — 새로 만들 값).
  const doVars = true;
  if (!silent && doVars) {
    bindFinding = true;
    showApplyProgress(t('bind.finding')); // UX6
  }
  const reqId = nextBindReq();
  bindSilentReq = silent ? reqId : 0;
  bindSilentCarry = silent && !!bindPreviewSel && sameIds(bindPreviewSel, base.ids);
  if (!bindSilentCarry) bindTsOff.clear(); // 다른 기준 — 끈 스타일 줄을 이어받지 않는다
  if (silent && bindOffMem && bindOffMem.base === base.ids.join(',')) for (const k of bindOffMem.ts) bindTsOff.add(k); // 끈 줄 기억(B.16 A1)
  bindVarPending = doVars;
  bindTsPending = true;
  bindTsReq = reqId;
  // 텍스트 스타일 미리보기를 먼저 보낸다 — [다시 시도]가 가리키는 마지막 요청이 찾기(APPLY)가 되게.
  send({ type: 'PREVIEW_TEXT_STYLES', reqId, nodeIds: base.ids });
  if (doVars) {
    opSilent = silent;
    send({ type: 'APPLY', preview: true, reqId, nodeIds: base.ids });
    opSilent = false;
  } else {
    bindCandRaw = [];
    bindCounts = undefined;
    bindMake = [];
    bindSkips = [];
    bindSkipLayers = {};
    bindSkipReasons = {};
  }
  bindPreviewSel = base.ids.slice();
  armFindTimeout(reqId);
  renderBindChrome();
}
/** 선택 읽기(찾기)를 기다리는 최대 시간(ms) — 넘으면 찾기 실패와 같이 "Couldn't read the selection · Read again".
 *  오프라인에서 Figma 요청(글꼴 등)이 답 없이 기다리면 카드가 "Reading selection…"에 멈췄다(2026-12-22 실기 — ia-v4 §4.1 "오프라인 읽기"). */
const FIND_TIMEOUT_MS = 20000;
let findTimer: ReturnType<typeof setTimeout> | null = null;
function armFindTimeout(reqId: number): void {
  if (findTimer) clearTimeout(findTimer);
  findTimer = setTimeout(() => {
    findTimer = null;
    if (reqId !== bindLatest || (!bindVarPending && !bindTsPending)) return; // 이미 끝났거나 다른 찾기로 바뀜
    // 코드가 보냈을 오류를 대신 넣는다 — 실패 처리(작업 추적 · 카드 · 연결 화면)가 진짜 오류와 같은 길을 탄다.
    const op = bindVarPending ? 'APPLY' : 'PREVIEW_TEXT_STYLES';
    window.onmessage?.({ data: { pluginMessage: { type: 'ERROR', op, reqId, message: 'Timed out reading the selection' } } } as MessageEvent);
    if (reqId === bindLatest) bindLatest = ++bindReqSeq; // 늦게 온 진짜 답은 옛 답으로 버린다
  }, FIND_TIMEOUT_MS);
}
/** 두 응답이 다 왔다 — 결과를 그리고 카드 1을 맞춘다. */
function bindFindSettle(): void {
  if (bindVarPending || bindTsPending) return;
  if (bindUserWorkReq && bindUserWorkReq === bindLatest) {
    // 작업 전에 시작한 사용자 찾기(B.16 A3) — 끝까지 받았으니 읽은 기준은 세우되 결과는 그리지 않고 조용히 다시 찾는다.
    bindUserWorkReq = 0;
    selFindInFlight = false;
    markReadFull(bindPreviewSel && selFindUserBase === bindPreviewSel.join(',') ? selFindUserBase : null);
    selFindUserBase = null;
    tsFailedFor = null; // 텍스트 스타일만 실패(B.73)도 다시 찾는다
    tsFailErr = null;
    selFindStale = true;
    clearBindPreview();
    readSelFind(true); // 선택 탭이 아니거나 최소화 중이면 기억대로 들어올 때 · 펼칠 때
    renderSelHome();
    return;
  }
  bindPreviewed = true;
  selFindFor = bindPreviewSel ? bindPreviewSel.join(',') : null;
  selFindInFlight = false;
  if (selFindFor === selFindUserBase) markReadFull(selFindUserBase); // 첫 화면 [읽기]의 찾기가 끝까지 끝남(F-D5 · R9-D1)
  selFindUserBase = null;
  // 텍스트 스타일만 모습의 미리보기 실패(B.73) — 포커스는 다시 그리기 전에 적어 둔다(찾기 실패와 같은 규칙).
  const tsFail = tsFailedHere() ? tsFailErr : null;
  const onBind = activeTab === 'select' && selSub === 'bind';
  const was = tsFail && onBind ? document.activeElement : null;
  renderBindTree();
  if (tsFail) {
    // 오류 띠는 늘 쓴다(그때 연결 화면이 아니어도 — 찾기 결과가 #applyStatus를 비운 뒤라 남는다). [다시 시도] = 사용자 찾기.
    showError('applyStatus', tsFail, 'PREVIEW_TEXT_STYLES');
    const btn = onBind ? bindRetryBtn() : null;
    if (btn && (bindFocusPending || document.activeElement === document.body || (was instanceof HTMLElement && was !== document.body && goneEl(was)))) { bindFocusPending = false; btn.focus({ preventScroll: true }); }
  }
  // 텍스트 스타일만 모습에서 후보가 없으면 첫 화면으로(§4.2 상태표).
  const tsHome = activeTab === 'select' && selSub === 'bind' && bindTsOnly() && !bindTsRows.length && !tsFailedHere();
  if (tsHome) showSelSub('home');
  renderSelHome();
  if (tsHome && !isMini) homeFocusFromBind(); // B.16 D2
  // 만들기 화면 버튼의 p에는 지금 기준 찾기 결과의 t가 든다(§2.9 버튼 표) — 찾기가 끝나면 버튼을 다시 그린다.
  if (activeTab === 'select' && selSub === 'make' && !mkRunning && !mkResults && !mkEditSig) renderMakeScreen();
}

$('btnApplyConfirm').addEventListener('click', () => linkOnRows(false));
/** 켠 줄로 연결 — 아래 고정 [{o}곳 연결]과 연결 실패의 [다시 시도](B.16 A2 — 누르는 순간 켠 줄로 모은다. 잠겨 있으면 그 사유). */
function linkOnRows(retry: boolean): void {
  // #6: 켠 변수의 곳만 직접 연결(WYSIWYG). 플러그인이 각 자리를 다시 확인한다.
  const eff = bindTsOnly() ? [] : effCandidates();
  const items = eff
    .filter((c) => bindChecked.has(candKey(c)))
    .map((c) => ({ nodeId: c.nodeId, field: c.field, index: c.index, variableId: c.variableId, ...(c.newRole ? { newRole: c.newRole } : {}), ...(c.mainId ? { mainId: c.mainId } : {}), ...(c.pillFrom != null ? { pillFrom: c.pillFrom } : {}), ...(c.scopeAdd ? { scopeAdd: c.scopeAdd } : {}), ...(c.fromId ? { fromId: c.fromId } : {}), ...(c.create ? { create: c.create, variableName: c.variableName } : {}), ...(c.range ? { range: c.range } : {}) }));
  const textStyles = bindTsRows.filter((r) => !bindTsOff.has(r.styleId)).map((r) => ({ styleId: r.styleId, nodeIds: r.nodeIds, ...(r.mainIds?.some(Boolean) ? { mainIds: r.mainIds } : {}) }));
  if (!retry && !items.length && !textStyles.length) return;
  startLink({ items, textStyles });
}
/** 연결 보내기 — 진행 줄을 열고 "연결 중" 플래그를 세운다(§4.6 "찾기 · 연결의 수"). [다시 시도]도 이 길로. */
function startLink(job: LinkJob): void {
  if (bindLinking) return;
  // [다시 시도]는 버튼 잠금을 거치지 않는다 — 같은 사유로 여기서 막는다(다른 쓰기 작업 중 → [🔗 연결] 전제).
  const other = otherWriteOp();
  if (other) { setStatus('applyStatus', t('bind.waitOp', { op: other }), 'warn'); return; }
  updateBindApply();
  const confirm = $('btnApplyConfirm');
  if (isLocked(confirm)) { setStatus('applyStatus', confirm.dataset.lockMsg ?? '', 'warn'); return; }
  if (!job.items.length && !job.textStyles.length) return;
  bindFinding = false;
  // 첫 진행 메시지 전에는 "연결 중…", 그 뒤로 "연결 중… {done} / {total}".
  // 연결은 중간에 멈추지 않으므로 [취소]를 숨긴다.
  showApplyProgress(t('bind.linking'), false);
  const reqId = nextBindReq();
  bindLinking = reqId;
  send({ type: 'APPLY_SELECTED', items: job.items, ...(job.textStyles.length ? { textStyles: job.textStyles } : {}), reqId });
  onBindLinkingChanged();
}
/** 연결이 결과 카드 없이 끝났다(오류 · 버린 응답) — 연결 중에 미뤄 둔 선택 변경의 지우기를 이제 한다. */
function flushLinkSelClear(): void {
  if (!bindSelChangedDuringLink) return;
  bindSelChangedDuringLink = false;
  nextBindReq();
  hideApplyProgress();
  clearBindPreview();
}


$('btnApplyCancel').addEventListener('click', () => {
  send({ type: 'CANCEL' }); // UX6: 취소 요청
  setStatus('applyStatus', t('apply.cancelRequested'), 'warn');
});

/* ============================================================
   시스템화 마법사 — 기존 메시지(추출→생성→시맨틱→바인딩→정돈→검수)를
   순서대로 호출하는 UI 시퀀서. 신규 로직은 lib/wizard.ts(순수)에 분리.
   기존 window.onmessage 스위치는 그대로 두고, 별도 리스너로 단계 완료를 await한다.
   ============================================================ */
let wizardRunning = false;
// 한 번에 하나의 단계만 await(순차 실행)하므로 단일 대기자로 충분.
/** 마법사 단계가 유료 잠금에 걸림 — 실패 줄은 공통 잠금 문구(status.paid)를 쓴다(§2.3). */
class PaidRequiredError extends Error {}

let wizardWaiter: { types: string[]; reqId?: number; resolve: (m: CodeToUi) => void; reject: (e: Error) => void } | null = null;
/** 마법사 단계가 받아 실패로 끝낸 ERROR — 메인 처리기는 이것을 카드 상태 자리에 띄우지 않는다(ia-v4 §2.8). */
let wizardErrorMsg: CodeToUi | null = null;
/** 마법사 연결 요청의 reqId — 메인 처리기는 이 결과로 연결 화면을 다시 그리지 않는다(§4.3). */
let wizBindReq = 0;
/** 마법사 연결이 응답을 기다리는 중. */
let wizBindPending = false;

window.addEventListener('message', (event: MessageEvent) => {
  const m = (event.data as { pluginMessage?: CodeToUi }).pluginMessage;
  if (!m) return;
  // 바인딩 진행률(UX6)은 마법사 자체 진행바로 표시(‘적용’ 탭 진행바는 안 보임).
  if (!wizardWaiter) return;
  // 오류/유료요구는 그 단계의 reqId일 때만 단계 실패(ia-v4 §4.11a ① — 다른 요청의 오류는 메인 처리기로).
  if (m.type === 'ERROR' || m.type === 'PREMIUM_REQUIRED') {
    if (m.reqId !== wizardWaiter.reqId) return;
    const w = wizardWaiter;
    wizardWaiter = null;
    if (m.type === 'ERROR') wizardErrorMsg = m; // 메인 처리기가 같은 ERROR를 카드에 그리지 않게
    w.reject(m.type === 'PREMIUM_REQUIRED' ? new PaidRequiredError() : new Error(m.message));
    return;
  }
  if (wizardWaiter.types.includes(m.type) && m.reqId === wizardWaiter.reqId) {
    const w = wizardWaiter;
    wizardWaiter = null;
    // 메인 핸들러(window.onmessage)가 같은 메시지를 **다 처리한 뒤** 깨운다. 이 리스너가 먼저
    // 등록돼 있어, 바로 resolve하면 리스너 사이의 마이크로태스크 체크포인트에서 마법사가 재개돼
    // EXTRACT_RESULT의 hue 이름 정규화(`color/0066ff`→`color/blue/500`)·색 정리·역할 추천이
    // 적용되기 전의 raw 토큰으로 CREATE_TOKENS를 보냈다 — Semantic에 hex 이름이 남던 원인.
    setTimeout(() => w.resolve(m), 0);
  }
});

/** 메시지를 보내고 기대 응답(또는 오류)까지 기다린다. 결과 타입은 expect로 좁혀진다. */
function wizardRequest<T extends CodeToUi['type']>(msg: UiToCode, expect: T[], reqId?: number): Promise<Extract<CodeToUi, { type: T }>> {
  // 모든 단계 요청이 reqId를 싣고 그 reqId로만 응답을 받는다(ia-v4 §4.11a ①).
  const id = reqId ?? msg.reqId ?? ++bindReqSeq;
  msg.reqId = id;
  return new Promise<Extract<CodeToUi, { type: T }>>((resolve, reject) => {
    wizardWaiter = {
      types: [...expect],
      reqId: id,
      resolve: (m) => resolve(m as Extract<CodeToUi, { type: T }>),
      reject,
    };
    send(msg);
  });
}

// 개발용 강제 티어 토글 — 개발 빌드에서만 노출/동작(배포 빌드 백도어 차단).
// HTML은 기본 display:none(배포 안전). dev 빌드에서만 여기서 노출한다.
if (__DEV__) {
  $('devTierRow').style.display = '';
  $('tier').addEventListener('change', () => {
    send({ type: 'SET_LICENSE', tier: ($('tier') as HTMLSelectElement).value as Tier });
  });
} else {
  $('devTierRow').style.display = 'none';
}

/* ---------- B.126 키 = Figma 계정 1개(ia-v4 §4.10 LA-D1–LA-D7) ---------- */
/** 마지막 LICENSE_STATUS의 지금 사용자(로그인 없으면 null) · 이름. */
let licUserId: string | null = null;
let licUserName = '';
/** 확인 띠가 기다리는 키(띠가 닫혀 있으면 ''). */
let tiePendingKey = '';

/** 서버에 보낼 사용자 해시 — SHA-256("{PLUGIN_ID}:{id}") base64url(원래 id는 보내지 않는다 — LA-D1).
 *  WebCrypto가 없는 Figma 앱에서도 되게 순수 JS(licenseCrypto) — 값은 전과 같다. */
function userHash(id: string): string {
  return sha256B64url(`${PLUGIN_ID}:${id}`);
}

function openTieBand(key: string): void {
  tiePendingKey = key;
  $('licenseTieAsk').textContent = licUserName ? t('license.tieAsk', { name: licUserName }) : t('license.tieAskNoName');
  $('licenseTieBand').hidden = false;
  ($('btnTie') as HTMLButtonElement).focus({ preventScroll: true });
}
/** 띠를 닫는다. focusCheck: 띠 안에 포커스가 있었으면 [Check key]로(포커스가 body로 빠지지 않게). */
function closeTieBand(focusCheck = false): void {
  const had = $('licenseTieBand').contains(document.activeElement);
  tiePendingKey = '';
  $('licenseTieBand').hidden = true;
  if (focusCheck || had) ($('btnVerify') as HTMLButtonElement).focus({ preventScroll: true });
}

$('btnVerify').addEventListener('click', () => {
  const key = ($('licenseKey') as HTMLInputElement).value.trim();
  if (!$('licenseTieBand').hidden) closeTieBand();
  if (!key) {
    setStatus('licenseStatus', t('license.needKey'), 'warn');
    return;
  }
  if (!licUserId) {
    setStatus('licenseStatus', t('license.signIn'), 'warn'); // 로그인 없음 — 서버에 보내지 않는다(LA-D1)
    return;
  }
  setStatus('licenseStatus', t('common.verifying'), '');
  void verifyAndReport(key);
});
$('btnTie').addEventListener('click', () => {
  const key = tiePendingKey;
  closeTieBand(true);
  if (!key || !licUserId) return;
  setStatus('licenseStatus', t('common.verifying'), '');
  void verifyAndReport(key, { confirm: true });
});
$('btnTieCancel').addEventListener('click', () => {
  closeTieBand(true);
  setStatus('licenseStatus', '', '');
});
$('licenseTieBand').addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  e.preventDefault();
  e.stopPropagation();
  closeTieBand(true);
  setStatus('licenseStatus', '', '');
});
$('licenseKey').addEventListener('input', () => {
  if (!$('licenseTieBand').hidden) closeTieBand();
});

/* ---------- 라이선스 확인 (서버 호출은 UI에서 — 서명 · 클레임 확인은 본체에서, B.141 LK-D1) ---------- */
/** 검증 서버 답을 기다리는 최대 시간(ms). 넘으면 오프라인과 같이 처리한다. */
const VERIFY_TIMEOUT_MS = 15000;

/** 검증 서버 호출 → 결과를 code로 보고(B.141 LK-D1: 토큰은 확인하지 않고 그대로 — code가 서명 · 클레임을 보고 캐시·적용).
 *  background: code가 보낸 다시 확인(REQUEST_VERIFY) — confirm을 받아도 띠를 열지 않는다(LA-D6).
 *  confirm: 확인 띠의 [Tie key] — 처음 묶기를 허락한다(LA-D3). */
async function verifyAndReport(key: string, opts: { background?: boolean; confirm?: boolean } = {}): Promise<void> {
  if (!licUserId) return; // 로그인 없음 — 보내지 않는다(LA-D1)
  const bg = opts.background ? { background: true } : {}; // B.141 LK-D3 — 모든 결과 갈래에 싣는다
  let user: string;
  try {
    user = userHash(licUserId);
  } catch (e) {
    // 해시 실패(드묾)도 결과를 보낸다 — 보내지 않으면 상태 줄이 "Checking key…"에 머문다.
    send({ type: 'LICENSE_VERIFIED', key, result: { ok: false, error: e instanceof Error ? e.message : String(e) }, ...bg });
    return;
  }
  let json: unknown;
  // 답이 오지 않으면 VERIFY_TIMEOUT_MS 뒤 끊고 오프라인으로 본다(상태 줄이 "Checking key…"에 머물지 않게).
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), VERIFY_TIMEOUT_MS);
  try {
    const resp = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(opts.confirm ? { key, user, pluginId: PLUGIN_ID, confirm: true } : { key, user, pluginId: PLUGIN_ID }),
      signal: ctrl.signal,
    });
    // 네트워크 도달 이후의 실패는 '오프라인'이 아니다 — grace 유지로 페일오픈되지 않게 여기서부터 분리한다.
    json = await resp.json().catch(() => null);
  } catch {
    // fetch 자체 실패(DNS·연결·CORS)만 오프라인 → 기존 캐시를 grace로 유지.
    // 문구는 넘기지 않는다 — offline이면 code가 자기 문구(license.noteGrace · noteOffline)를 쓴다.
    send({ type: 'LICENSE_VERIFIED', key, result: { ok: false, offline: true }, ...bg });
    return;
  } finally {
    clearTimeout(timer);
  }

  let result: VerifyResult;
  try {
    // 서명 토큰(JWT)만 신뢰한다 — 서명 없는 평문 응답은 페이월 우회 경로라 수용하지 않는다(M2.1).
    const ext = extractSignedToken(json);
    if (!ext.ok) {
      // 서버 거부 사유(code)는 그대로 넘긴다. 머리말("검증 실패:")은 붙이지 않는다 — 화면 줄은 code가 고른다.
      // confirm도 늘 보낸다 — 캐시를 지울지는 code가 가린다(LA-D3 · LA-D6. UI는 캐시 키를 모른다).
      send({ type: 'LICENSE_VERIFIED', key, result: ext.code ? { ok: false, error: ext.error, code: ext.code } : { ok: false, error: ext.error }, ...bg });
      if (ext.code === 'confirm' && !opts.background) {
        setStatus('licenseStatus', '', ''); // 확인 중 글을 지운다(LA-D3 — 띠가 대신 말한다)
        openTieBand(key);
      }
      return;
    }
    // B.141 LK-D1: 토큰은 확인하지 않고 그대로 넘긴다 — 본체가 서명 · 클레임을 본다(UI 메시지는 꾸밀 수 있으므로).
    result = { ok: true, token: ext.token };
  } catch (e) {
    // 서명·클레임·응답 형식 오류 → offline 아님(검증 실패로 확정 처리).
    result = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  send({ type: 'LICENSE_VERIFIED', key, result, ...bg });
}


/* ---------- 유료(Paid) 기능 게이트 ----------
   Free/Paid 2티어. Paid에서 해금: Semantic 변수·다크 모드·텍스트 스타일.
   Free: 찾기·연결·이름 정리·내보내기·변수 탭 + Global 변수 만들기·브랜드 팔레트.
   경계 정본은 ia-v4 §6 "유료 잠금" — `lib/entitlements.ts` 머리 주석과 같다. */
const PAID_LOCK = '🔒'; // 와이어의 잠금 배지는 자물쇠 하나 — 사유는 버튼·배지 툴팁(setLockTitle)
// 사전 잠금 대상 유료 버튼 전체(시맨틱은 전제 가드와 결합돼 아래에서 별도 처리).
// 미리보기도 함께 잠근다: '적용'이 Paid인 카드에서 미리보기만 열어두면, 눌러도 적용이 회색이라
// 이유를 알 수 없는 막다른 길이 된다. 브랜드 팔레트(도구 탭 — ia-v4 §4.11a "S-6b")는 무료다
// (2026-11-18 — ia-v4 §4.3a "브랜드 팔레트 무료": 무료의 [색 변수 만들기]가 Global 색만 만든다).
const PAID_FIELDS = [
  'btnGenDark', // 다크 Global을 새로 만드니 토큰 생성과 같은 등급(텍스트 스타일 [만들기]는 무료면 화면이 잠금 안내 — ia-v4 §4.11a S-6c1)
  'btnAliasFix', // 변수 탭 [별칭 맞추기](B.104 — [다크 만들기]와 같은 등급)
];

/**
 * 통합 게이트(#11·#12) — 유료 잠금(Paid)과 전제 미충족(Global/바인딩 변수 없음)을
 * 한 메커니즘으로: 해당 버튼 disabled + 배지/안내(+바로가기) 표시.
 */
function updateGates(): void {
  // 유료 잠금(#12) — Free는 유료 버튼을 클릭 전에 사전 비활성 + 🔒 배지(클릭-후-거부 방지).
  for (const id of PAID_FIELDS) {
    const el = $(id) as HTMLButtonElement;
    setLock(el, isPaid ? null : 'paid'); // aria-disabled — 포커스는 받고, 누르면 Toast에 사유(§2.3)
    setLockTitle(el, !isPaid); // 카드 배지를 못 본 채 회색 버튼만 보는 경우 대비
  }
  renderToolRows(); // 도구 목록 🔒(ia-v4 §4.11a "S-6b" — 다크 · 텍스트 스타일, 무료만)
  renderToolLock(); // 다크 · 텍스트 스타일 화면의 잠금 안내(§4.11a S-6c1 ②)
  if (toolScreen === 'merge') renderMgScreen(); // [Merge] 🔒 — 유료 상태가 바뀌면 바로(§4.13 "아래 고정 줄")
  // 다크 채우기는 Paid에 더해 플러그인 Global이 있어야 한다. PAID_FIELDS 루프가
  // 방금 disabled를 티어만 보고 덮었으니, 전제를 여기서 다시 적용해야 한다(순서 의존).
  refreshDarkPrereq();

  // 전제 미충족 가드(#11) — 바인딩 변수 없으면 바인딩을 잠근다.
  renderBindPrereq();
}

/** 유료 · 전제 잠금이 걸린 버튼인가(대기 잠금 setWait은 보지 않는다) — ⚙ 설정 카드 주 버튼 · 브랜드 팔레트가 쓴다. */
const baseLocked = (el: HTMLElement): boolean => !!el.dataset.baseLock;
/** 유료 잠금 사유를 툴팁으로. 원래 문구(기능 설명)는 dataset에 1회 백업해 보존·복원한다. */
function setLockTitle(el: HTMLElement, locked: boolean): void {
  if (el.dataset.baseTip === undefined) el.dataset.baseTip = el.getAttribute('title') ?? '';
  const base = el.dataset.baseTip;
  // 툴팁은 기존 설명 뒤에 " · 유료 기능이에요"를 붙인다(IA v3 §2.3 · ia-v4 B.116).
  const note = t('lock.tipSuffix');
  // 여러 문장 툴팁(끝이 ".")이면 문장으로 잇는다(ia-v4 부록 B.125 PR 2 메모 ⑧).
  const joined = base.endsWith('.') ? `${base} ${note}.` : `${base} · ${note}`;
  el.setAttribute('title', locked ? (base ? joined : note) : base);
  reapplyWaitTip(el);
}
/** 툴팁을 새로 쓴 뒤 — 연결 중 대기 꼬리가 있었으면 다시 붙인다(§4.6 "연결 중의 다른 일"). */
function reapplyWaitTip(el: HTMLElement): void {
  if (!el.dataset.wait) return;
  delete el.dataset.waitTail;
  setWait(el, el.dataset.wait, el.dataset.waitTarget ?? '');
}

/* ---------- 다크 테마 생성 ---------- */

// 대상 · 모드는 플러그인이 정한다(플러그인 Semantic, 기본 모드 → Dark — ia-v3 13.7 D-T2).
// 전제 · 알림 띠 · 비교 목록은 모두 DARK_LIST(ia-v4 §4.11a S-6c1 ③-a · T-D19)로 그린다.
/** 전제 판정 — "읽는 중" · "읽지 못함" · "플러그인 Semantic 없음"과 버튼 잠금. 그 밖이면 띠 숨김 · 잠금 없음. */
function refreshDarkPrereq(): void {
  const ok = darkListLoaded && darkHasSemantic;
  const failed = !darkListLoaded && darkReadFailed;
  // 유료 잠금이 전제보다 먼저(§2.3). 전제 사유는 아래 안내 문구와 같다.
  const notice = $('darkPrereq');
  notice.style.display = ok ? 'none' : '';
  notice.classList.toggle('dk-fail', failed);
  const text = notice.querySelector('.prereq-text')!;
  const adopt = !ok && darkListLoaded && darkAdopt; // B.155 AD-D6 — 물어볼 Semantic이 있으면 그 모습(링크 하나)
  text.textContent = ok ? '' : failed ? t('tools.darkReadFail') : !darkListLoaded ? t('dark.prereqLoading') : adopt ? t('dark.prereqAdopt') : t('dark.prereqNoVars');
  $('darkPrereqLinks').style.display = !ok && darkListLoaded ? '' : 'none'; // B.157 OC-D1 — 링크 둘을 함께
  $('darkPrereqGotoPalette').hidden = adopt;
  $('darkPrereqGotoCreate').hidden = adopt;
  $('darkPrereqGotoAdopt').hidden = !adopt;
  $('darkPlanNote').hidden = !darkListLoaded || darkMultiMode; // B.156 PL-D2 — 읽기 전 · 실패 · 모드 있는 파일이면 숨김
  $('btnDarkRetry').hidden = !failed;
  setLock($('btnGenDark'), !isPaid ? 'paid' : ok ? null : 'prereq', text.textContent || t('status.noSelection'));
  renderDarkNotice();
  renderDarkList();
}

/** 알림 띠 `#darkNotice` — D-T1 구조(옮기기 전) · Dark 연결이 없는 역할(Dark 모드가 없으면 0 — T-D19). 전제 띠가 보이는 동안은 숨긴다. */
function renderDarkNotice(): void {
  const el = $('darkNotice');
  const prereqShown = $('darkPrereq').style.display !== 'none';
  const unfilled = darkHasMode ? darkRows.filter((r) => r.state === 'none').length : 0;
  const ds = darkSourceShown();
  let text = '';
  const pick = !prereqShown && !darkOld && darkListLoaded && darkHasSemantic && darkPick ? darkPick : null;
  if (!prereqShown) {
    if (darkOld) text = t('dark.needMigrate');
    else if (pick) text = t('dark.pickMode', { n: pick.length }); // B.154 DU-D7 — 옮기기 다음 · 어두운 기준 앞
    else if (ds) text = t('dark.darkSource'); // 한 띠에 한 글 — 어두운 기준이 먼저(B.103)
    else if (unfilled > 0) text = t('dark.unfilled', { n: unfilled });
  }
  if (pick) {
    // 글 + 링크 줄(후보마다 "Use “{mode}”" · "Add a new Dark mode") — 누르면 PICK_DARK_MODE
    const tx = document.createElement('div');
    tx.textContent = text;
    const links = document.createElement('div');
    links.className = 'dn-links';
    const mk = (label: string, modeId: string | null): HTMLButtonElement => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'link ds-btn--link';
      b.textContent = label;
      b.addEventListener('click', () => send({ type: 'PICK_DARK_MODE', modeId }));
      return b;
    };
    for (const m of pick) links.appendChild(mk(t('dark.useMode', { mode: m.name }), m.modeId));
    links.appendChild(mk(t('dark.addMode'), null));
    el.replaceChildren(tx, links);
  } else el.textContent = text;
  el.hidden = !text;
  // 주 버튼 글 — data-i18n 재적용에 되돌아가지 않게 그릴 때마다 정한다(ia-v4 §4.11a ③-a 어두운 기준 모습).
  $('btnGenDark').textContent = t(ds ? 'dark.genLight' : 'dark.genBtn');
}
/** 어두운 기준 모습(B.103 LS-D1) — 목록을 받았고 · Semantic이 있고 · 옛 구조가 아니고 · 줄이 있을 때만. */
function darkSourceShown(): boolean {
  return darkSource && darkListLoaded && darkHasSemantic && !darkOld && darkRows.length > 0;
}

/** 라이트 · 다크 비교 목록(T-D19) — 받았고 · Semantic이 있고 · 옛 구조가 아닐 때. 줄은 보기만(정지점 아님). */
function renderDarkList(): void {
  const show = darkListLoaded && darkHasSemantic && !darkOld;
  const has = show && darkRows.length > 0;
  $('darkCols').hidden = !has;
  $('darkEmpty').hidden = !(show && !darkRows.length);
  const list = $('darkList');
  list.hidden = !has;
  list.replaceChildren();
  renderDarkSkipped();
  if (!has) return;
  $('darkListHead').textContent = t('tools.darkListHead', { n: darkRows.length });
  for (const r of darkRows) {
    const row = document.createElement('div');
    row.className = 'dk-row';
    row.setAttribute('role', 'img');
    const darkTxt = r.dark ? r.dark.name || r.dark.hex : '';
    const blank = r.state === 'skipped' || r.state === 'pending'; // B.154 DU-D7 · DU-D8 — Dark 칸 비움
    const stateTxt = r.state === 'pending' ? '' : t(r.state === 'calc' ? 'tools.darkCalc' : r.state === 'user' ? 'tools.darkUser' : r.state === 'skipped' ? 'tools.darkSkipped' : 'tools.darkNone');
    const hint = darkRowHint(r);
    const lightAria = r.col ? `${r.light.name} · ${r.col}` : r.light.name;
    row.setAttribute('aria-label', t('tools.darkRowAria', { name: r.name, light: lightAria, dark: blank ? '' : darkTxt || t('tools.darkNone'), state: stateTxt }) + (hint ? ` · ${hint.text}` : ''));
    const nm = document.createElement('span');
    nm.className = 'dk-nm';
    const nmIn = document.createElement('span');
    nmIn.textContent = r.name;
    nmIn.title = r.name;
    nm.appendChild(nmIn);
    if (hint) {
      // 안내 한 줄 — 이름 아래 둘째 줄(그 경우에만 · 한 줄에 하나 · 전체 글은 툴팁)
      const h = document.createElement('span');
      h.className = hint.warn ? 'dk-hint' : 'dk-hint muted';
      h.textContent = hint.text;
      h.title = hint.tip;
      nm.appendChild(h);
      row.classList.add('has-hint');
    }
    const cell = (cls: string, sw: string | null, txt: string, tip: string): HTMLElement => {
      const c = document.createElement('span');
      c.className = cls;
      c.title = tip;
      const i = document.createElement('i');
      i.className = sw ? 'dk-sw' : 'dk-sw none';
      if (sw) i.style.background = sw;
      const tx = document.createElement('span');
      tx.textContent = txt;
      if (!sw) tx.className = 'dk-muted';
      c.append(i, tx);
      return c;
    };
    const l = cell('dk-l', r.light.hex || null, r.light.name, `Light ${r.light.name}${r.col ? ` · ${r.col}` : ''} · ${r.light.hex}`);
    if (r.col) {
      // 팔레트 대상 — Light 칸 두 줄(U 이름 · 회색 컬렉션 이름), 자르지 않고 줄바꿈(B.154 DU-D8 · 시안 v3)
      const tx = l.lastElementChild as HTMLElement;
      const two = document.createElement('span');
      two.className = 'dk-two';
      const a = document.createElement('span');
      a.textContent = r.light.name;
      const b = document.createElement('span');
      b.className = 'dk-col2';
      b.textContent = r.col;
      two.append(a, b);
      tx.replaceWith(two);
      row.classList.add('has-two');
    }
    const d = blank ? document.createElement('span') : r.dark ? cell('dk-d', r.dark.hex || null, darkTxt, `Dark ${darkTxt} · ${r.dark.hex}`) : cell('dk-d', null, t('tools.darkNone'), t('tools.darkNoLink'));
    if (blank) d.className = 'dk-d';
    const tag = document.createElement('span');
    tag.className = 'dk-tag';
    if (r.state === 'user') tag.appendChild(mkTag(t('tools.darkUser'), t('tools.darkUserTip')));
    else if (r.state === 'none') tag.appendChild(mkTag(t('tools.darkNone'), t(r.stale ? 'tools.darkStaleTip' : 'tools.darkNoneTip'), true));
    else if (r.state === 'skipped') {
      const sk = document.createElement('span');
      sk.className = 'dk-skip';
      sk.textContent = t('tools.darkSkipped');
      tag.appendChild(sk);
    }
    row.append(nm, l, d, tag);
    list.appendChild(row);
  }
}

/** 줄 안내 한 줄(B.154 DU-D8) — 쓰임 모름 › 날 색 › 팔레트(None) › 읽은 쓰임. 해당 없으면 null. */
function darkRowHint(r: DarkListRow): { text: string; tip: string; warn: boolean } | null {
  if (r.kind === 'unknown') return { text: t('dark.hintUnknown'), tip: t('dark.hintUnknownTip'), warn: true };
  if (r.kind === 'raw') return { text: t('dark.hintRaw'), tip: t('dark.hintRawTip'), warn: true };
  if (r.kind === 'palette' && r.state === 'none') return { text: t('dark.hintPalette'), tip: t('dark.hintPalette'), warn: true };
  if (r.readAs) { const s = t('dark.hintReadAs', { use: r.readAs }); return { text: s, tip: s, warn: false }; }
  return null;
}
/** 아래 줄 "{s} skipped"(B.154 DU-D8) — 쓰임 모름 줄이 있을 때만. */
function renderDarkSkipped(): void {
  const el = $('darkSkippedN');
  const show = darkListLoaded && darkHasSemantic && !darkOld;
  const s = show ? darkRows.filter((r) => r.state === 'skipped').length : 0;
  el.textContent = s ? t('tools.darkSkippedN', { s }) : '';
  el.hidden = !s;
}

/** [다크 만들기] · 옮기기 확인 · [다시 시도] — 실행 번호를 적어 응답을 toolTakes가 받는다. */
function darkSend(m: DarkRunMsg): void {
  const reqId = ++bindReqSeq;
  darkRunOwned.add(reqId);
  darkRunMsg = m;
  send({ ...m, reqId });
}
$('btnGenDark').addEventListener('click', (e) => {
  if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true') return; // 사유는 잠금 처리기가(§2.3)
  darkSend(darkSourceShown() ? { type: 'GENERATE_LIGHT_MODE' } : { type: 'GENERATE_DARK_MODE' }); // B.103 어두운 기준이면 [Light 만들기]
});
$('darkPrereqGotoPalette').addEventListener('click', () => {
  // B.157 OC-D1 — 도구 › Brand palette 화면만 연다(실행하지 않음 · 쓰기 잠금으로 막지 않음 — NS-D4).
  goTool('palette');
});
$('darkPrereqGotoAdopt').addEventListener('click', () => {
  // B.155 AD-D6 — 늘 변수 탭으로(탭만 바꾸는 링크 — 쓰기 중에도 막지 않음). 포커스는 표를 받아 띠를 그린 뒤 첫 링크.
  adoptFocusPending = true;
  adoptTableSeen = false;
  showTab('variables');
  renderAdopt();
});
$('darkPrereqGotoCreate').addEventListener('click', () => {
  // B.146 NS-D6 — 변수 탭 가져오기 팝업으로(선택 탭으로 보내지 않음). 쓰기 중이면 탭을 바꾸지 않고 사유 Toast.
  nsGoVars('import');
});
$('btnDarkRetry').addEventListener('click', () => {
  darkReadFailed = false;
  refreshDarkPrereq();
  toolRead();
});

/** 작은 창에서 받은 옮기기 확인 — 펼칠 때 띄운다. */
let darkMigrateLater: { lost: number } | null = null;
/** 옛 구조 옮기기 확인 팝업(ia-v4 §4.11 ②) — 처음 포커스 [취소], Esc = 취소. */
/** 미뤄 둔 다크 옮기기 팝업 — 다른 팝업 · 칸 편집기가 닫힌 뒤 연다(RA-D8 ②). 작은 창이면 펼칠 때(expand). */
function flushDarkMigrate(): void {
  if (!darkMigrateLater || isMini || modalEl || cellEd) return;
  const need = darkMigrateLater;
  darkMigrateLater = null;
  openDarkMigrate(need); // 첫 단추 [취소]에 초점
}
function openDarkMigrate(need: { lost: number }): void {
  const body = document.createElement('div');
  const para = document.createElement('p');
  // 본문 + 레이어 알림(늘) + 잃는 값(있을 때) + ⌘Z(맨 끝) — ia-v4 §4.11 ② D-T2 블록
  para.textContent = t('dark.migrateBody') + t('dark.migrateLayers') + (need.lost > 0 ? t('dark.migrateLost', { x: need.lost }) : '') + t('dark.migrateUndo');
  body.appendChild(para);
  const btn = $('btnGenDark');
  let going = false;
  const cancel = modalButton(t('common.cancel'), () => closeModal());
  const go = modalButton(
    t('dark.migrateGo'),
    () => {
      going = true;
      closeModal();
      darkSend({ type: 'GENERATE_DARK_MODE', migrate: true });
    },
    true,
  );
  // [취소] · Esc · 바깥 누름 — 바뀐 것 없음. 포커스는 [다크 만들기](returnFocus).
  void going;
  openModal(t('dark.migrateTitle'), body, [cancel, go], () => btn, undefined, { focus: cancel });
}

/* ---------- 내보내기 (코드) ---------- */
$('btnExport').addEventListener('click', () => {
  const format = ($('exportFormat') as HTMLSelectElement).value as ExportFormat;
  const fontSizeUnit = ($('exportFontUnit') as HTMLSelectElement).value as 'px' | 'rem';
  const base = Number(($('base') as HTMLInputElement).value) || 16;
  setStatus('exportStatus', t('common.exporting'), '');
  send({ type: 'EXPORT', format, fontSizeUnit, base });
});

/** 내보낸 코드를 그대로 파일로 저장 — 패널에 미리보기를 두지 않으므로 결과는 파일뿐이다. */
function saveExportFile(content: string, format: ExportFormat): void {
  const css = format === 'css';
  const blob = new Blob([content], { type: css ? 'text/css' : 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = css ? 'tokens.css' : 'tokens.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}


// 결제·구독 관리는 Polar 위임(B.135) — URL은 code가 licenseConfig에서 해석해 openExternal로 연다.
// 목적지는 티어가 정한다: Free면 결제, Paid면 포털. 버튼이 하나라 클릭 시점의 isPaid를 읽는다
// (검증 직후 티어가 바뀌어도 다음 클릭부터 바로 반영된다). 하단 띠 칩도 같은 길(PL-D10).
const openLicenseLink = () => send({ type: 'OPEN_LICENSE_LINK', target: isPaid ? 'portal' : 'purchase' });
$('btnLicenseLink').addEventListener('click', openLicenseLink);
$('btnAppChip').addEventListener('click', openLicenseLink);
// 환불 메일(PL-D9) — URL은 code가 만든다(UI는 target만).
$('licenseRefund').addEventListener('click', () => send({ type: 'OPEN_LICENSE_LINK', target: 'refund' }));
/** 유료이고 키에서 온 라이선스인가(LICENSE_STATUS — 환불 링크는 이때만, PL-D9). */
let licPaidKey = false;
$('appVersion').textContent = `v${typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''}`;

// 구매 버튼(ia-v4 §4.10 · B.21) — 늘 보인다. 글 · 툴팁은 티어에 따라(무료 [유료 구매하기 ↗] / 유료 [구독 관리 ↗]).
// 배포 전(자리표시자 URL)에는 숨기지 않고 전제 잠금 — 누르면 상태 줄에 사유, 밖 페이지는 열지 않는다.
// 툴팁 꼬리는 이 버튼만의 예외(" — " + 사유, 매번 처음부터 — setWait · setLockTitle을 쓰지 않는다).
// URL을 실제 값으로 갈아끼우면 잠금이 저절로 풀린다. 정적 i18n 뒤 · LICENSE_STATUS 때 부른다.
function renderLicenseLink(): void {
  const btn = $('btnLicenseLink');
  btn.textContent = isPaid ? t('license.manage') : t('license.buy');
  const tip = isPaid ? t('license.manageTip') : t('license.buyTip');
  const ready = licenseLinksConfigured();
  btn.title = ready ? tip : `${tip} — ${t('license.linkPending')}`;
  setLock(btn, ready ? null : 'prereq', t('license.linkPending'));
  // 하단 띠 칩(PL-D10) — 같은 툴팁 · 같은 잠금. 무료 옅은 [Get Pro] · 유료 켜진 [PRO].
  const chip = $('btnAppChip');
  chip.textContent = isPaid ? t('footer.pro') : t('footer.getPro');
  chip.classList.toggle('is-pro', isPaid);
  chip.classList.toggle('is-free', !isPaid);
  chip.title = btn.title;
  setLock(chip, ready ? null : 'prereq', t('license.linkPending'));
  // 환불 링크(PL-D9) — 유료 · 키 · 지원 메일이 채워졌을 때만(자리표시면 숨김 — 잠긴 메일 링크는 쓸모가 없음).
  const refund = $('licenseRefund');
  refund.hidden = !(licPaidKey && supportConfigured());
  refund.title = t('license.refundTip', { email: SUPPORT_EMAIL });
  $('licenseLinkHint').textContent = t('license.priceHint', { price: PRICE_LABEL }); // 가격은 설정값(B.126)
  // B.151 PH-D1 — PRO면 구매 안내 두 줄(카드 안내 · 가격 줄)을 숨긴다. 조건은 버튼 글 · 칩과 같은 isPaid.
  $('licenseHint').hidden = isPaid;
  $('licenseLinkHint').hidden = isPaid;
}
// 검증 서버·공개키가 미설정이면 키를 넣어도 반드시 '서명 검증 실패'가 난다. 그 이유를 미리 밝힌다.
if (!licenseVerifyConfigured()) $('licenseSetupHint').style.display = '';

/* ---------- code → ui ---------- */
window.onmessage = (event: MessageEvent) => {
  const msg = event.data.pluginMessage as CodeToUi | undefined;
  if (!msg) return;
  // 조용한 reqId의 응답은 작업 추적(opReceived)을 건너뛰고 먼저 화면이 받는다(ia-v4 §4.11a ④) — 받지 않으면 아래로 진행.
  const silent = msg.reqId != null && silentReqs.delete(msg.reqId);
  if (!silent) opReceived(msg); // 진행 테두리·✓/⚠·작업 직후 다시 읽기
  if (toolTakes(msg)) return; // 도구 탭 팔레트의 reqId 응답(ia-v4 §4.11a "S-6b") — 메인 CREATE_RESULT · ERROR에 닿지 않게
  if (makeTakes(msg)) return; // 만들기 화면의 reqId 응답(§4.3) — 메인 처리기를 타지 않는다
  if (mcTakes(msg)) return; // 선택 탭 만들기 카드의 reqId 응답(§4.1) — 메인 처리기를 타지 않는다
  switch (msg.type) {
    case 'SELECTION_STATE': {
      onSelectionForList(msg); // 변수 목록 기준(③) — 플러그인이 만든 선택은 기준을 바꾸지 않는다
      // 연결 현황 자동 읽기 — 선택이 작고(≤ AUTO_SCAN_MAX) 바인딩이 있을 때만(Tokens Studio처럼 선택 기준 표시).
      // 큰 선택은 버튼으로(Design Lint 방식) — 선택만 바꿔도 플러그인이 버벅이면 안 된다.
      // 스킵 칩이 만든 선택 변경(selfSelect)이면 미리보기를 유지한다 — 지우면 칩을 한 번 누르는 순간
      // 칩 줄과 체크해둔 후보가 통째로 사라져 두 번째 사유를 볼 수 없다.
      if (!msg.selfSelect) {
        // 사용자의 선택 변경 → 진행 중이던 연결 카드 요청은 무효(이전 선택의 결과가 늦게 와도 버린다).
        // 단 연결 중에는 진행 줄과 결과를 그대로 둔다 — 마지막 APPLY_RESULT가 결과 카드를 그린다(§4.6 "연결 중의 다른 일").
        if (!bindLinking) {
          nextBindReq();
          hideApplyProgress();
          clearBindPreview();
        } else bindSelChangedDuringLink = true; // 연결이 결과 없이 끝나면 그때 지운다
        layerLibUse = null; // 라이브러리 사용 여부는 새 선택으로 다시 읽는다(§4.6 ②)
        if (activeTab === 'select') readLayerLibUse();
      } else if (bindLayerSelectPending) {
        bindHereSel = true; // 이 화면이 만든 선택(사유 칩·레이어 머리) — 복귀해도 아무것도 하지 않는다
      }
      // v4 §2.5: 플러그인이 만든 선택은 기준을 바꾸지 않는다 — 기준으로 센 찾기 결과는 그대로 유효하다.
      bindLayerSelectPending = false;
      renderBindPrereq();
      cg.reread(); // 컴포넌트 만들기 1단계 — 고른 것 다시 읽기(generator.md §3.1 ③ ㉡)
      if (activeTab === 'tools' && toolScreen === 'arrange') toolRead(); // Arrange variants(§4.12 ② ㉡)
      break;
    }
    case 'PROGRESS':
      if (msg.op === 'unused' || msg.op === 'unused-delete') { onUnusedProgress(msg.op, msg.done, msg.total); break; }
      if (msg.op === 'import') { onImportProgress(msg.done, msg.total); break; }
      if (msg.op === 'merge-read' || msg.op === 'merge-check' || msg.op === 'merge') { onMgProgress(msg.op, msg.done, msg.total); break; }
      if (msg.op === 'bind') { if (findTimer) armFindTimeout(bindLatest); if (!wizBindPending && bindFinding) updateApplyProgress(msg.done, msg.total); } // 진행이 오는 동안은 기다린다 — 20초는 '답 없음' 시간(오프라인 읽기) // UX6 — 사용자 찾기만(조용한 찾기 · 마법사 연결은 띄우지 않는다 — §4.2 · §4.3, B.16 A5)
      else if (msg.op === 'link' && bindLinking) updateLinkProgress(msg.done, msg.total);
      break;
    case 'APPLY_RESULT': {
      // 연결이 끝났다 — 잠금을 푼다(화면을 그리는지와 무관하게).
      const linkEnded = bindLinking !== 0 && msg.reqId === bindLinking;
      if (linkEnded) bindLinking = 0;
      if (msg.reqId !== undefined && msg.reqId === wizBindReq) break; // 마법사 연결 — 마법사가 받는다(§4.3)
      if (!isCurrentBindReply(msg.reqId)) {
        // 선택이 바뀐 뒤 도착한 이전 요청의 결과
        if (linkEnded) { flushLinkSelClear(); onBindLinkingChanged(); }
        break;
      }
      if (linkEnded) bindSelChangedDuringLink = false; // 결과 카드를 그린다 — 미뤄 둔 지우기는 하지 않는다
      hideApplyProgress(); // UX6
      const silent = msg.preview && msg.reqId !== undefined && msg.reqId === bindSilentReq;
      bindSilentReq = 0;
      // S5-D3 — 지금 찾기의 응답이 오면 작업 직후 찾기 표시를 지운다(결과 · 취소 모두).
      const afterWork = msg.preview ? workFindReq : false;
      if (msg.preview) workFindReq = false;
      if (isMini && msg.preview) bindPreviewMini = true; // 최소화 중에 끝난 미리보기 — 펼쳐도 다시 계산하지 않는다
      bindSkips = msg.skips ?? [];
      bindSkipLayers = msg.skipLayers ?? {};
      // 스킵 목록은 상한에서 잘린다(bind.ts SKIP_PREVIEW_CAP) — 잘림 꼬리는 줄마다(renderSkipReasons, §4.2).
      if (msg.cancelled) {
        // 읽기 취소(§4.2 상태표) — 목록 자리 · 카드 1 자리 "읽기를 취소했어요 · [다시 읽기]"(#applyStatus에는 띄우지 않는다 — 두 번 보이지 않게).
        const sentFor = bindPreviewSel ? bindPreviewSel.join(',') : null; // clearBindPreview가 지우기 전에 — 보낼 때의 기준
        bindTsReq = 0; // 늦게 온 텍스트 스타일 미리보기가 결과를 되살리지 않게
        selFindInFlight = false;
        selFindUserBase = null; // 취소한 읽기는 읽은 기준이 아니다(R11-D2)
        findCancelledFor = sentFor;
        findFailedFor = null;
        bindUserWorkReq = 0; // 취소가 이긴다 — 그 자리에서 다시 찾지 않는다(B.16 A3)
        tsFailedFor = null; // 취소가 앞선다(B.73)
        tsFailErr = null;
        reentry.cancel(); // 찾는 동안 보류된 창 다시 들어옴 신호가 바로 4′를 끝내지 않게
        clearBindPreview();
        setStatus('applyStatus', '', '');
        notify(t('v4.readCancelled'), 'warning', { action: { label: t('v4.reread'), run: () => userFind() } });
      } else if (msg.preview) {
        // 찾은 곳을 변수 카드로. 처음에는 모든 변수를 켠다.
        const prev = bindCandRaw;
        const prevShown = bindCands();
        const prevChecked = new Set(bindChecked);
        bindCandRaw = msg.candidates ?? [];
        bindMains = msg.mains ?? [];
        bindCounts = msg.counts as ReasonCounts | undefined;
        bindMake = msg.make ?? []; // 새로 만들 값(ia-v4 §2.9 S2-P7 — 카드의 n · q)
        bindNodeTypes = new Map((msg.nodes ?? []).map((x) => [x.id, x.type]));
        bindVarPending = false;
        bindChecked.clear();
        renderSkipReasons(msg.reasons ?? {});
        if (silent) {
          // 조용한 재계산: 스위치는 변수 단위로 이어받고, 달라졌을 때만 알린다(§4.6 ⑧). 건너뜀 펼침은 그대로.
          // 켬 · 끔은 받은 그대로의 목록으로 이어받고(거른 만들 값 후보도 — §2.9c D5), 바뀐 수는 보이는 목록으로 센다.
          const r = carryRowChecks(prev, prevChecked, bindCandRaw);
          for (const k of r.checked) bindChecked.add(k);
          const shown = prevShown === prev && bindCands() === bindCandRaw ? r : carryRowChecks(prevShown, prevChecked, bindCands());
          if (bindSilentCarry && !afterWork && (shown.added || shown.removed)) notify(t('bind.candChanged', { a: shown.added, b: shown.removed }), 'info');
          // 끈 줄 기억(B.16 A1) — 같은 기준이면 그 줄만 꺼서 이어받고 지운다(알림 없음 — 견줄 지난 목록이 없다).
          if (bindOffMem && bindPreviewSel && bindOffMem.base === bindPreviewSel.join(',')) {
            bindChecked.clear();
            for (const k of checksFromOffRows(bindCandRaw, bindOffMem.rows)) bindChecked.add(k);
            bindOffMem = null;
          }
        } else {
          bindSkipsOpen = false;
          // 거른 만들 값 후보(라이브러리 같은 값)도 켬으로 — 라이브러리 목록이 줄어 다시 들어오면 켠 줄로 보인다(§2.9c D5).
          for (const c of bindCandRaw) bindChecked.add(candKey(c));
        }
        setStatus('applyStatus', '', '');
        bindFindSettle();
      } else {
        // 연결 후(§4.2) — 첫 화면으로 돌아오고 Toast "{n}곳 연결 · ⌘Z로 되돌리기"(+ 건너뜀). 카드는 다시 읽는다.
        const n = msg.bound + (msg.textStylesApplied ?? 0);
        const m = msg.skipped + (msg.textStylesSkipped ?? 0);
        rememberMainsBound(msg.mainsBound ?? []); // 상태 줄 글은 그대로 — 메인 수는 카드 1 ✓ 아래 줄만(결정 B)
        bindOffMem = null; // 연결 성공 — 끈 줄 기억도 지운다(R17-D1)
        clearBindPreview();
        setStatus('applyStatus', '', '');
        if (selSub === 'bind' && activeTab === 'select' && !isMini) linkHomeFocus = true; // 첫 화면을 다시 그린 뒤 대체 포커스(B.16 D2)
        if (selSub === 'bind') showSelSub('home'); // 다른 탭에 있어도 하위 화면은 첫 화면으로(탭은 바꾸지 않음 — §4.2)
        // Global에서 바꾼 자리(ia-v4 §2.9a — SC-D58): "{n}곳 연결" 바로 뒤 · 건너뜀 앞
        // 만든 변수(ia-v4 §2.9c — B.69): "{n}곳 연결" 바로 뒤 · 건너뜀 앞(무료라 swappedTail과 함께 나오지 않는다)
        notify(t('v4.linked', { n }) + (msg.created ? t('bind.createdTail', { k: msg.created }) : '') + (msg.swapped ? t('bind.swappedTail', { k: msg.swapped }) : '') + (m ? t('v4.linkedSkipped', { m }) : '') + t('apply.undo'), 'success');
        selFindFor = null;
      }
      if (linkEnded) onBindLinkingChanged();
      if (!msg.preview) { selFindInFlight = false; renderSelHome(); }
      if (linkHomeFocus) { linkHomeFocus = false; homeFocusFromBind(); }
      break;
    }
    case 'DELETED_UNBOUND':
      onDeletedUnbound(msg);
      break;
    case 'VAR_TABLE':
      onVarTable(msg);
      break;
    case 'IMPORT_PREVIEW_RESULT':
      onImportPreview(msg);
      break;
    case 'IMPORT_RESULT':
      onImportResult(msg);
      break;
    case 'USER_ALIAS_RESULT':
      onUserAliasResult(msg);
      break;
    case 'ADOPT_RESULT':
      onAdoptResult(msg);
      break;
    case 'PICK_DARK_MODE_RESULT':
      if (msg.error) notify(msg.error, 'warning'); // B.154 DU-D7 — 모드를 더하지 못함(다시 읽기는 작업 직후 읽기가)
      break;
    case 'USAGE_RESULT':
      onUsageResult(msg);
      break;
    case 'VAR_USERS':
      onVarUsers(msg);
      break;
    case 'VARIABLE_UPDATED':
      onVariableUpdated(msg);
      break;
    case 'VARIABLE_APPLIED':
      onVariableApplied(msg);
      break;
    case 'VARIABLE_CREATED':
      onVariableCreated(msg);
      break;
    case 'VARIABLE_DUPLICATED':
      onVariableDuplicated(msg);
      break;
    case 'VARIABLE_DELETED':
      onVariableDeleted(msg);
      break;
    case 'UNUSED_VARS':
      onUnusedVars(msg);
      break;
    case 'VARIABLES_DELETED':
      onVariablesDeleted(msg);
      break;
    case 'SELECT_RESULT':
      // 변수 탭에서 고른 레이어 선택 — 결과는 Toast(§4.4: 한 번에 최대 200개).
      if (selectStatusTarget === 'list') {
        if (msg.capped) notify(t('select.capped', { found: msg.found, requested: msg.requested }), 'warning');
        else if (!msg.found) notify(t('select.none'), 'warning');
        else if (msg.found < msg.requested) notify(t('select.partial', { found: msg.found, missing: msg.requested - msg.found }), 'warning');
        break;
      }
      // 미리보기 이후 레이어가 지워졌거나 다른 페이지로 옮겨졌으면 그만큼 못 찾는다 — 조용히 실패하지 않게.
      if (msg.capped) {
        setStatus(selectStatusTarget, t('select.capped', { found: msg.found, requested: msg.requested }), 'warn');
      } else if (msg.found < msg.requested) {
        setStatus(selectStatusTarget, msg.found
          ? t('select.partial', { found: msg.found, missing: msg.requested - msg.found })
          : t('select.none'), 'warn');
      }
      break;
    case 'RENAME_RESULT':
      renderRenameResult(msg);
      break;
    case 'TEXT_STYLES_PREVIEW': {
      // 텍스트 스타일 미리보기(§4.2) — 같은 찾기 차례의 응답만.
      if (msg.reqId !== bindTsReq || msg.reqId !== bindLatest) break;
      bindTsRows = msg.rows;
      bindNewKeys = msg.newKeys ?? 0; // 옛 응답(필드 없음) = 0
      // 사라진 스타일 줄의 끔은 잊는다.
      const ids = new Set(bindTsRows.map((x) => x.styleId));
      for (const id of [...bindTsOff]) if (!ids.has(id)) bindTsOff.delete(id);
      bindTsPending = false;
      renderSkipReasons(bindSkipReasons);
      bindFindSettle();
      break;
    }
    case 'COLLECTIONS':
      // 존재 확인용 프로브(별도 UI 없음).
      break;
    case 'PREREQ_STATE':
      // #11: 단계 전제 갱신 → 통합 게이트 재평가.
      prereqKnown = true;
      prereqInFlight = false;
      reentry.release();
      prereqLocalVars = (msg.tierVars ?? 0) + (msg.otherVars ?? 0);
      if (activeTab === 'select') queueMicrotask(readLayerLibUse); // 로컬 변수 0개가 확인되면 ② 판정용으로 읽는다
      updateGates();
      break;
    case 'LICENSE_STATUS': {
      // 상태값(active/grace/expired)은 한국어로(결정 5-(b)). FREE/PAID는 그대로(§2.9 예외).
      const statusPart = msg.status ? t('license.srcKeyStatus', { status: t(`license.status.${msg.status}`) }) : '';
      const source =
        msg.source === 'key' ? t('license.srcKey', { statusPart }) : msg.source === 'dev' ? t('license.srcDev') : t('license.srcNone');
      // B.126 LA-D8 Q2: 키(구독)의 진짜 만료일만 — 토큰 날짜(≤30일)는 보이지 않는다. 평생 · 모름이면 날짜 글 없음.
      const expPart = msg.licenseExpiresAt ? t('license.expires', { date: new Date(msg.licenseExpiresAt).toISOString().slice(0, 10) }) : '';
      $('licenseInfo').textContent = t('license.current', { tier: msg.tier === 'paid' ? 'PRO' : msg.tier.toUpperCase(), source, expPart });
      // B.126: 지금 사용자 · "Tied to {name}'s Figma account"(유료 · 키에서 온 라이선스 · 이름 있을 때만). 확인 띠는 건드리지 않는다.
      licUserId = msg.userId ?? null;
      licUserName = msg.userName ?? '';
      licPaidKey = msg.tier === 'paid' && msg.source === 'key';
      const tied = licPaidKey && !!licUserName;
      $('licenseTied').hidden = !tied;
      $('licenseTied').textContent = tied ? t('license.tiedTo', { name: licUserName }) : '';
      // 개발용 토글은 검증 키가 없을 때만 의미가 있으므로, 키가 적용 중이면 표시만 동기화
      if (__DEV__ && msg.source !== 'key') ($('tier') as HTMLSelectElement).value = msg.tier;
      if (msg.note) {
        setStatus('licenseStatus', msg.note, msg.noteKind ?? 'ok');
        // 원문 사유는 툴팁으로(setStatus가 title을 비운 뒤에 단다 — 없는 알림이면 비운 채로).
        if (msg.noteTip) $('licenseStatus').title = msg.noteTip;
      }
      // Free/Paid 2티어 — 유료면 모든 유료 기능 해금.
      const tierChanged = isPaid !== msg.unlimited;
      isPaid = msg.unlimited;
      updateGates();
      if (tierChanged) onMakeTierChange();
      if (tierChanged) onPaletteTierChange(); // B.153 PS-D2 — 기본 Semantic 체크 · 다시 세기
      if (tierChanged) onImportTierChange(); // JSON 가져오기 ③ 다시(docs/json-import.md §5)
      renderLicenseLink(); // 티어가 바뀌면 구매 버튼 글 · 툴팁도(B.21)
      renderVarEmptyDesc(); // B.120 VE-D1 — 빈 상태 설명도 등급별
      break;
    }
    case 'EXPORT_RESULT': {
      // 변수가 없으면 껍데기만 남는다('{}' / ':root {}'). 빈 파일을 조용히 떨어뜨리면
      // 저장된 줄 알고 넘어가니, 파일 대신 이유를 말한다.
      if (!exportHasTokens(msg.content, msg.format)) {
        setStatus('exportStatus', t('export.empty'), 'warn');
        break;
      }
      saveExportFile(msg.content, msg.format);
      // 저장 글만 보인다 — 겹친 이름 꼬리는 보이지 않는다(B20-D7, 2026-12-16 — ia-v3 §4.4 A.26 알림을 바꿈)
      setStatus('exportStatus', t('export.saved'), 'ok');
      break;
    }
    case 'UI_SIZE': {
      // 최소화 · 펼치기 · 큰 창 확인 — 화면은 setMini · setLarge가 이미 바꿨다. 다른 값이면(드문 경합) code 쪽을 따른다.
      if ((msg.mode === 'mini') !== isMini) setMini(msg.mode === 'mini', false);
      if (!isMini && (msg.mode === 'large') !== isLarge) setLarge(msg.mode === 'large', false);
      break;
    }
    case 'SETTINGS': {
      ($('base') as HTMLInputElement).value = String(msg.base);
      ($('depth') as HTMLInputElement).value = String(msg.maxDepth);
      break;
    }
    case 'PREMIUM_REQUIRED': {
      // 기능에 맞는 카드 영역으로 라우팅 — 거부 안내는 사용자가 누른 카드에 떠야 한다.
      // IA v3: 잠금 사유는 Toast로(§2.3). 카드 상태 영역은 그 카드 작업의 결과 요약만 남긴다.
      showPaidReason();
      break;
    }
    case 'REQUEST_VERIFY':
      // code가 캐시된 키의 백그라운드 (재)검증을 요청 — confirm을 받아도 띠는 열지 않는다(B.126 LA-D6).
      void verifyAndReport(msg.key, { background: true });
      break;
    case 'ERROR': {
      /** 찾기 실패 때 연결 화면에서 포커스가 있던 요소(undefined = 찾기 실패 아님) — showError 뒤 [다시 시도]로 옮길지 가린다. */
      let failFocusWas: Element | null | undefined;
      // 고치기 저장 중 응답·표가 오지 않음(§4.4 고치기) — "저장됐을 수 있어요". 고치기 오류는 팝업 안에서만 알린다.
      if (msg.op === 'UPDATE_VARIABLE' && msg.reqId != null) clearUpdSaving(msg.reqId); // 저장 중 쓰기 잠금 풂(§4.11a ⑤)
      if (msg.op === 'UPDATE_VARIABLE' && msg.reqId != null && cellSave?.reqId === msg.reqId) cellMaybe(msg.reqId); // 칸 편집 창(§4.6 V-F1)
      else if (msg.op === 'UPDATE_VARIABLE') edMaybeSaved(msg.reqId ?? undefined); // 그 요청만(RA-D8 ① — 늦은 오류가 지금 저장을 '저장됐을 수 있음'으로 바꾸지 않게)
      else if (msg.op === 'GET_VAR_TABLE') edMaybeSaved();
      if (msg.op === 'UPDATE_VARIABLE') break;
      // 사용 수 읽기 실패 — 진행 중 표시를 풀어 다음 읽기 · 창 다시 들어옴 다시 읽기가 막히지 않게(#110 검토 ②). 알림은 아래 Toast 그대로.
      if (msg.op === 'SCAN_USAGE' && msg.reqId != null) {
        // 버린 요청([다시 읽기] · 작업 직후 읽기 · 기준 바뀜으로 대신된 앞 요청)의 늦은 실패는 Toast 없이 버린다(ia-v4 §4.1 "S-5 로컬 변수 0개" 실패 Toast).
        if (msg.reqId !== vmUsageReq && msg.reqId !== layerLibReq) break;
        // 같은 기준에서는 저절로 다시 보내지 않는다 — 실패가 이어지면 창에 들어올 때마다 같은 경고가 뜬다. [읽기] · 작업 직후 · 기준이 바뀌면 다시.
        if (msg.reqId === vmUsageReq) { vmUsageInFlight = false; usageFailedFor = baseKey(); reentry.release(); renderSelHome(); } // 로컬 변수 0개 첫 화면의 실패 카드(S5-D2)
        if (msg.reqId === layerLibReq) { layerLibReq = 0; layerLibUse = false; } // 판정 못 함 = 라이브러리 안 씀으로 두고 새 선택에서 다시 읽는다
      }
      if (onUnusedError(msg)) break;
      if (onImportError(msg)) break;
      if (onVarOpError(msg)) break;
      if (msg.op === 'PREVIEW_TEXT_STYLES' && wizardErrorMsg !== msg) {
        // 텍스트 스타일 미리보기 실패 — 지금 기다리는 차례의 오류만(늦게 온 오류가 찾기를 앞당겨 끝내지 않게 — B.73).
        // 로컬 변수 1개 이상이면 스타일 줄 없이 그린다(알림 없음). 로컬 변수 0개면 실패를 기억해 실패 줄 · 오류 띠를 둔다.
        if (!bindTsPending || msg.reqId !== bindTsReq || msg.reqId !== bindLatest) break;
        bindTsPending = false;
        bindTsRows = [];
        bindNewKeys = 0; // 미리보기만 실패 — 새 Text Style 줄 없음(B.101 HS-D5)
        if (bindTsOnly() && bindPreviewSel) { tsFailedFor = bindPreviewSel.join(','); tsFailErr = explainError(msg.message); }
        bindFindSettle();
        break;
      }
      // 기준이 바뀐 뒤 온 옛 찾기의 오류는 화면 처리 전체를 건너뛴다(작업 추적 opReceived는 위에서 이미 — B.16 3회차 중대 1).
      if (msg.op === 'APPLY' && wizardErrorMsg !== msg && !isCurrentBindReply(msg.reqId)) break;
      if (msg.op === 'APPLY' && bindVarPending) {
        // 찾기 실패 — "읽는 중"에 멈추지 않게. 연결 화면은 지난 목록을 비우고 오류 줄 + [다시 시도], 카드 1 자리는 "선택을 읽지 못했어요 · [다시 읽기]".
        const sentFor = bindPreviewSel ? bindPreviewSel.join(',') : null;
        failFocusWas = activeTab === 'select' && selSub === 'bind' ? document.activeElement : null;
        // 끈 줄 기억 ⓐ(B.16 A1) — 조용한 찾기의 실패면 지우기 전에 끈 줄을 남긴다(사용자 찾기는 보낼 때 이미 모두 켬).
        if (bindSilentReq !== 0 && bindSilentReq === bindLatest) rememberOffRows();
        bindSilentReq = 0;
        bindUserWorkReq = 0; // 실패가 이긴다 — 그 자리에서 다시 찾지 않는다(B.16 A3)
        bindTsReq = 0;
        selFindInFlight = false;
        selFindUserBase = null; // 실패한 찾기는 읽은 기준이 아니다(R11-D2) — 텍스트 스타일 미리보기가 나중에 와도 표시하지 않게
        findFailedFor = sentFor;
        findCancelledFor = null;
        tsFailedFor = null; // 찾기 실패가 앞선다(B.73)
        tsFailErr = null;
        workFindReq = false; // S5-D3 — 지금 찾기의 응답(실패)
        reentry.cancel();
        clearBindPreview();
        renderSelHome();
      }
      // 만들기 화면 실행(마법사)이 보낸 요청의 오류는 만들기 화면 결과에만 — 카드 상태 자리에는 띄우지 않는다(ia-v4 §2.8).
      const fromWizard = wizardErrorMsg === msg;
      if (fromWizard) wizardErrorMsg = null;
      // UX7: 실패한 작업 영역에 친절한 메시지 + 복구 행동 + (가능하면) 다시 시도.
      // 레이어 선택은 부른 자리가 여럿이라 표를 못 쓴다 — 마지막으로 부른 쪽을 따른다.
      // 상태 자리가 없는 작업(삭제된 변수 연결 풀기 · 변수 탭 레이어 선택 · 그 밖의 읽기)은 Toast(ia-v4 §2.8).
      const mapped = msg.op === 'SELECT_NODES' ? selectStatusTarget : msg.op ? OP_STATUS[msg.op] : undefined;
      const statusId = mapped && mapped !== STATUS_LINE ? mapped : STATUS_LINE;
      if (msg.op === 'APPLY') hideApplyProgress();
      if (msg.op === 'APPLY_SELECTED' && bindLinking) {
        // 연결 실패 — 진행 줄을 닫고 잠금을 푼다(ERROR에는 reqId가 없지만 연결은 한 번에 하나뿐).
        bindLinking = 0;
        hideApplyProgress();
        flushLinkSelClear();
        onBindLinkingChanged();
      }
      // 이름 정리 미리보기 실패(RA-D6) — "읽는 중"에서 풀고, 같은 기준에서는 자동으로 다시 읽지 않는다.
      if (msg.op === 'RENAME' && !fromWizard && msg.reqId != null && msg.reqId === renameReq && renameReading) {
        renameReading = false;
        renameUserBase = null;
        renameFailedFor = baseKey();
        renameFailMsg = explainError(msg.message).message;
        renderRenameScreen();
      }
      if (fromWizard) break;
      if (statusId === STATUS_LINE) { notify(explainError(msg.message).message, 'error', { tip: msg.message }); break; }
      showError(statusId, explainError(msg.message), msg.op);
      // 찾기 실패 — 지워진 요소(트리 줄 · 칩 · [선택 ›] · 진행 띠 [취소] 등)에 있던 포커스, 들어와 기다리던 첫 포커스는 [다시 시도]로(§4.2 "찾기 실패")
      if (msg.op === 'APPLY' && failFocusWas !== undefined) {
        const was = failFocusWas;
        failFocusWas = undefined;
        const btn = bindRetryBtn();
        if (btn && (bindFocusPending || document.activeElement === document.body || (was instanceof HTMLElement && was !== document.body && goneEl(was)))) { bindFocusPending = false; btn.focus({ preventScroll: true }); }
      }
      break;
    }
  }
};

/* ---------- UX7: 오류 라우팅/표시 ---------- */
/** 상태 자리 대신 Toast(`notify` — DS-3b)로 — 카드가 아니라 C-D14 대상이 아니다(ia-v4 §2.8). */
const STATUS_LINE = 'list';
/** 그 작업을 시작한 화면의 상태 자리(ia-v4 §2.8 "오류 상자가 뜨는 곳"). 없는 작업은 Toast. */
const OP_STATUS: Record<string, string> = {
  PREVIEW_TEXT_STYLES: 'applyStatus',
  APPLY: 'applyStatus',
  APPLY_SELECTED: 'applyStatus', // 연결 오류도 연결 카드에(§4.6 "연결 중의 다른 일")
  // 실제 자리는 부른 쪽이 정한다(selectStatusTarget) — 여기 값은 부른 쪽이 없을 때의 폴백일 뿐이다.
  SELECT_NODES: 'applyStatus',
  RENAME: 'renameStatus',
  EXPORT: 'exportStatus',
  RENAME_APPLY: 'renameStatus', // 이름 정리 [이름 바꾸기]
  UNBIND_DELETED: STATUS_LINE, // 선택 탭 삭제된 변수 카드 — 결과 DELETED_UNBOUND와 같은 자리
  OPEN_LICENSE_LINK: 'licenseStatus',
  SET_LICENSE: 'licenseStatus',
  LICENSE_VERIFIED: 'licenseStatus',
  GET_LICENSE: 'licenseStatus',
};

/* ---------- 오류 상자의 [다시 시도]가 그 카드의 유일한 주 버튼(2026-11-17 사용자 결정 C-D14 — ia-v4 §4.3a-2) ----------
   공통 오류 상자(빨강 띠)에 [다시 시도]가 있는 동안은 그 카드(상태 자리를 담은 `.step` · `.modal` — 연결 · 만들기 · 이름 정리는
   DS-3c 뒤 카드 모양이 없는 `.step` 화면, 카드가 없는 화면은 그 화면 패널)의 다른 버튼에서 `primary`를 떼고(잠긴 버튼 포함) `data-primary-held`로 기억한다. 상자가 사라질 때
   (같은 상태 자리를 덮는 setStatus · 다음 showError · 내보내기 팝업 닫기) 되돌리고 다시 판정한다. */
const RETRY_CLS = 'retry-btn';
/** 상태 자리 · 버튼이 속한 카드. */
function cardOf(el: HTMLElement): HTMLElement | null {
  return el.closest<HTMLElement>('.step, .modal') ?? el.closest<HTMLElement>('.tool-panel') ?? el.parentElement;
}
/** 그 카드에 떠 있는 오류 상자의 [다시 시도]. */
function retryIn(card: ParentNode | null): HTMLElement | null {
  return card?.querySelector<HTMLElement>(`.ux.danger .${RETRY_CLS}`) ?? null;
}
function holdPrimaries(card: HTMLElement, keep: HTMLElement): void {
  for (const b of Array.from(card.querySelectorAll<HTMLElement>('button.primary'))) {
    if (b === keep) continue;
    b.classList.remove('primary', 'ds-btn--primary');
    b.dataset.primaryHeld = '1';
  }
}
function releasePrimaries(card: HTMLElement): void {
  for (const b of Array.from(card.querySelectorAll<HTMLElement>('[data-primary-held]'))) {
    b.classList.add('primary', 'ds-btn--primary');
    delete b.dataset.primaryHeld;
  }
}
/** 그 카드의 주 버튼(오류 동안은 [다시 시도]) — 잠기지 않은 것만. */
function cardPrimary(card: HTMLElement | null): HTMLElement | null {
  if (!card) return null;
  const retry = retryIn(card);
  if (retry) return retry;
  return Array.from(card.querySelectorAll<HTMLElement>('button.primary')).find((b) => !baseLocked(b) && b.offsetParent !== null) ?? null;
}
/** 상자가 사라질 때 [다시 시도]에 있던 포커스 — 판정 주 버튼, 없으면 그 화면에 들어올 때의 자리(하위 화면은 ←). */
function focusAfterRetryGone(card: HTMLElement | null): void {
  const next = cardPrimary(card) ?? (!$('subHead').hidden && card?.closest('#tab-select') ? $('btnSubBack') : null);
  next?.focus({ preventScroll: true });
}
/**
 * 상태 자리의 오류 상자를 걷는다(글을 바꾸기 전에 부른다). [다시 시도]가 있었으면 그 카드의 `primary`를 되돌린다
 * (`releasePrimaries`). 포커스가 [다시 시도]에 있었으면 되돌린 주 버튼으로.
 */
function dropErrorBox(el: HTMLElement): void {
  if (!el.querySelector('.ux.danger')) return;
  const retry = el.querySelector<HTMLElement>(`.${RETRY_CLS}`);
  const hadFocus = !!retry && document.activeElement === retry;
  el.replaceChildren();
  const card = cardOf(el);
  if (card && !retryIn(card)) releasePrimaries(card);
  if (hadFocus) focusAfterRetryGone(card);
}
/** 빨강 띠 오류 상자 — 제목 · 할 일 · (있으면) [다시 시도]. */
function errorBox(f: FriendlyError, onRetry: (() => void) | null): { box: HTMLElement; retry: HTMLButtonElement | null } {
  // 에러 = 빨강 콜아웃 박스(캐논 108:2 패턴) + (가능하면) 다시 시도.
  const box = document.createElement('div');
  box.className = 'ux danger';
  const h = document.createElement('div');
  h.className = 'ux-h';
  const title = document.createElement('span');
  title.className = 'ux-t';
  title.textContent = f.message;
  h.appendChild(title);
  box.appendChild(h);
  if (f.action) {
    const g = document.createElement('div');
    g.className = 'hint';
    g.textContent = f.action;
    box.appendChild(g);
  }
  let retry: HTMLButtonElement | null = null;
  if (onRetry) {
    retry = document.createElement('button');
    retry.className = `primary ds-btn--primary ${RETRY_CLS}`;
    retry.textContent = t('common.retry');
    retry.addEventListener('click', onRetry);
    box.appendChild(retry);
  }
  return { box, retry };
}

function showError(id: string, f: FriendlyError, op?: string): void {
  const el = $(id);
  // 옛 상자의 [다시 시도]에 포커스가 있었나 — 있었으면 새 상자의 [다시 시도]로(B.16 D1 · §4.2 "연결 실패" · C-D14 따름).
  const act = document.activeElement;
  const hadRetryFocus = act instanceof HTMLElement && act.classList.contains(RETRY_CLS) && el.contains(act);
  dropErrorBox(el);
  el.className = 'status';
  el.innerHTML = '';
  if (id === 'licenseStatus') el.removeAttribute('title'); // 이전 알림의 툴팁(noteTip)이 오류 박스에 남지 않게
  // [다시 시도] — 연결 오류는 아래 고정 [{o}곳 연결]과 같은 길(지금 켠 줄 — ia-v4 §4.2 "연결 실패" · B.16 A2).
  // 오류의 종류가 마지막 요청과 다르면 무엇을 다시 할지 모르므로 숨긴다.
  const linkRetry = op === 'APPLY_SELECTED';
  // 찾기 실패는 마지막 요청이 그 뒤 바뀌었어도 [다시 시도] — [읽기]와 같은 사용자 찾기 길로(§4.2 "찾기 실패").
  const findRetry = op === 'APPLY' || op === 'PREVIEW_TEXT_STYLES'; // 텍스트 스타일 미리보기 실패(B.73)도 사용자 찾기로
  const retry = linkRetry || findRetry ? null : op && lastSentMsg && op !== lastSentMsg.type ? null : lastSentMsg;
  const onRetry = findRetry || (f.retryable && (linkRetry || retry)) ? // 찾기 실패는 늘 — ←밖에 길이 없지 않게(§4.2 "찾기 실패" · B.16 E4)
     (): void => {
    if (linkRetry) { linkOnRows(true); return; }
    if (findRetry) { bindUserFind(); return; }
    if (!retry) return;
    // 쓰기 작업은 다른 쓰기가 진행 중이면 다시 보내지 않는다(ia-v4 §4.11a ⑤ — 미리보기는 쓰기가 아님).
    if (OPS[retry.type]?.write && !(retry.type === 'CREATE_TOKENS' && retry.preview)) {
      const wl = writeLockReason();
      if (wl) { setStatus(id, wl, 'warn'); return; }
    }
    send(retry);
  } : null;
  const { box, retry: retryBtn } = errorBox(f, onRetry);
  el.appendChild(box);
  // C-D14 — [다시 시도]가 있는 동안 그 카드의 다른 주 버튼은 보조 모양(잠긴 버튼 포함).
  const card = cardOf(el);
  if (retryBtn && card) holdPrimaries(card, retryBtn);
  if (hadRetryFocus && retryBtn && !goneEl(retryBtn)) retryBtn.focus({ preventScroll: true }); // 없으면 dropErrorBox가 옮긴 자리(판정 주 버튼 → ←)
}

/* ---------- 이름 정리(IA v4 §4.4): 소속 트리 + [k개 이름 바꾸기] ---------- */
let renameNodes: RenameNode[] = []; // 마지막 미리보기 서브트리
/** 끈 바꿀 줄(레이어 id) — 같은 레이어면 다시 읽어도 꺼진 채 이어받는다. */
const renameOff = new Set<string>();
const renameCollapsed = new Set<string>();
let renameTreeFresh = true;
/** 이름 정리 접기를 정한 기준(RR-D2 — ia-v4 §2 "접기" · B.77). 작업 뒤 결과를 지워도 같은 기준이면 접기를 이어받는다. */
let renameTreeBase: string | null = null;
/** 작업 뒤 이름 정리 다시 읽기 기억(B.77 — §4.4 "작업 뒤 다시 읽기"). `readScreen('work')`가 세우고 미리보기를 보낼 때 지운다. */
let renameStale = false;
/** 이 화면의 미리보기 · 바꾸기 reqId — 맞는 응답만 받는다. */
let renameReq = 0;
let renameApplyReq = 0;
/** 미리보기를 만든 기준(baseKey) · 읽는 중 · 미리보기를 받았나. */
let renameFor: string | null = null;
let renameReading = false;
/** 사용자 [읽기]로 보낸 이름 정리 미리보기의 기준(R9-D1). */
let renameUserBase: string | null = null;
/** 미리보기가 실패한 기준(RA-D6 — 찾기의 findFailedFor처럼) · 그 오류 글(잠금 설명). 자동 다시 읽기는 같은 기준이면 다시 보내지 않는다. */
let renameFailedFor: string | null = null;
let renameFailMsg = '';
const renameFailedHere = (): boolean => !!baseline && renameFailedFor === baseKey();
let renameTimer: ReturnType<typeof setTimeout> | null = null;

const renameRows = (): RenameNode[] => renameNodes.filter((n) => n.after !== undefined);
const renameOnCount = (): number => renameRows().filter((n) => !renameOff.has(n.id)).length;

/** 미리보기 다시 하기(조용한 읽기 · 300개 규칙 — §2.6). user = [읽기]. */
function readRename(user = false): void {
  if (renameTimer) { clearTimeout(renameTimer); renameTimer = null; }
  if (!baseline || isMini || activeTab !== 'select' || selSub !== 'rename') { renderRenameScreen(); return; }
  if (!user && bigUnread()) { renameFor = null; renameNodes = []; renderRenameScreen(); return; }
  if (!user && renameFailedHere()) { renderRenameScreen(); return; } // 같은 기준의 실패 — 자동으로는 다시 읽지 않는다(RA-D6)
  if (renameFailedFor !== null && renameFailedFor !== baseKey()) renameFailedFor = null; // 기준이 바뀜 — 실패를 지움
  // 작업 뒤(B.77 — R16-D1): 작업 전 결과를 지우고 "읽는 중"을 거친다. 미뤄도 읽는 중(지운 채).
  if (renameStale) { renameFor = null; renameNodes = []; }
  if (opBusy() || wizardRunning) { if (renameStale) renderRenameScreen(); return; } // 쓰기 중 — 끝난 뒤 작업 직후 다시 읽기 · 미룸 풀기가 부른다
  renameStale = false;
  renameReq = ++bindReqSeq;
  renameUserBase = user ? baseKey() : null;
  renameReading = true;
  opSilent = !user;
  send({ type: 'RENAME', apply: false, maxDepth: readMaxDepth(), nodeIds: baseline.ids, reqId: renameReq });
  opSilent = false;
  renderRenameScreen();
}
function scheduleRename(): void {
  if (renameTimer) clearTimeout(renameTimer);
  renameTimer = setTimeout(() => { renameTimer = null; readRename(); }, AUTO_SCAN_DELAY);
}

function renderRenameScreen(): void {
  const empty = $('renameEmpty');
  clearMount(empty);
  let text = '';
  let action: [string, () => void] | null = null;
  if (!baseline) { text = t('v4.noSel'); action = [t('v4.backHome'), subBack]; }
  else if (renameFor !== baseKey() && !renameReading && bigUnread()) { text = t('list.big'); action = [t('list.read'), () => readRename(true)]; }
  else if ((renameReading || renameStale) && renameFor !== baseKey()) text = t('v4.reading');
  else if (renameFailedHere() && !renameRows().length) text = ''; // 실패 — 오류 상자만(RA-D6, rename.none 안 냄)
  else if (!renameRows().length) text = t('rename.none');
  empty.hidden = !text;
  if (text) {
    const d = document.createElement('div');
    d.className = 'be-text';
    d.textContent = text;
    empty.appendChild(d);
    if (action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'link link-btn ds-btn--link';
      b.textContent = action[0];
      b.addEventListener('click', action[1]);
      empty.appendChild(b);
    }
  }
  const failOnly = !!baseline && !text && renameFailedHere() && !renameRows().length;
  const show = !text && !failOnly;
  $('renameTop').hidden = !show;
  const roots = show ? buildRenameTree(renameNodes) : [];
  const toItem = (it: RenameTreeItem): TreeItem => {
    const children = it.children.map(toItem);
    if (it.kind === 'head') {
      const st = headState(it.descendants.map((id) => ({ on: !renameOff.has(id) })));
      return {
        key: it.id, head: true, name: it.name, countText: t('tree.count', { n: it.descendants.length }), indent: it.level * 9, children,
        sw: { state: st, label: t('tree.headAria', { name: it.name }), onToggle: () => { const to = headToggleTarget(st); for (const id of it.descendants) to ? renameOff.delete(id) : renameOff.add(id); renderRenameScreen(); } },
      };
    }
    const on = !renameOff.has(it.id);
    // [▾] {지금 이름 — 보통 글 · 늘 title} … [→ 새 이름](옅은 칸만 — 잘렸을 때만 title) … 스위치(ia-v4 §4.4 TR 뒤)
    const old = trLeft(it.name);
    old.title = it.name;
    old.dataset.tipFixed = '1';
    const cells: HTMLElement[] = [old, trChip(it.after ?? '', null)];
    return {
      key: it.id, indent: it.level * 9, off: !on, cells, children,
      sw: { state: on, label: t('rename.switchAria', { name: it.after ?? '' }), onToggle: () => { on ? renameOff.add(it.id) : renameOff.delete(it.id); renderRenameScreen(); } },
    };
  };
  const items = roots.map(toItem);
  if (show && renameTreeFresh) {
    renameTreeFresh = false;
    renameCollapsed.clear();
    const walk = (list: TreeItem[]): void => { for (const it of list) { if (it.head && it.sw?.state === false) renameCollapsed.add(it.key); if (it.children) walk(it.children); } };
    walk(items);
  }
  renderTree($('renameTree'), items, { collapsed: renameCollapsed, rerender: renderRenameScreen, expandLabel: t('tree.expand'), collapseLabel: t('tree.collapse'), look: 'vlike', col: RENAME_COL });
  tipTruncatedNames($('renameTree'));
  const k = show ? renameOnCount() : 0;
  const btn = $('btnRename');
  btn.textContent = show && renameRows().length ? t('rename.applyN', { k }) : t('rename.applyBtn');
  const rnBig = renameFor !== baseKey() && !renameReading && bigUnread();
  const rnReading = (renameReading || renameStale) && renameFor !== baseKey();
  setLock(btn, !show ? 'prereq' : !k ? 'prereq' : null, !baseline ? t('status.noSelection') : !show ? (rnBig ? t('list.big') : rnReading ? t('v4.reading') : failOnly ? renameFailMsg : t('rename.none')) : t('rename.needOn'));
  if (activeTab === 'select' && selSub === 'rename') renderSubHead();
  if (activeTab === 'select' && selSub === 'rename' && !isMini) {
    // §4.4 "포커스"(B.16 D5 · D6) — 트리 첫 줄, 트리가 없으면 큰 선택 [읽기] · 기준 없음 [← 돌아가기] · 읽는 중 · 0개 ←.
    const row = show ? $('renameTree').querySelector<HTMLElement>('[data-tkey][tabindex="0"]') : null;
    const a = document.activeElement;
    const lost = !renameFocusEnter && !!lastRenameFocus && goneEl(lastRenameFocus) && (!(a instanceof HTMLElement) || a === document.body || goneEl(a));
    if (renameFocusEnter || lost) {
      renameFocusEnter = false;
      const target = show ? row : action ? empty.querySelector<HTMLElement>('button') : $('btnSubBack');
      if (target && !goneEl(target)) { target.focus({ preventScroll: true }); renameFocusFrom = target; }
      renameFocusPending = !row;
    } else if (renameFocusPending && row) {
      renameFocusPending = false;
      const moved = a instanceof HTMLElement && a !== document.body && a !== renameFocusFrom && !goneEl(a);
      if (!moved) row.focus({ preventScroll: true });
    }
  }
}
/** 트리가 생기면 첫 줄로 가는 기다림(§4.4). */
let renameFocusPending = false;
/** 이름 정리 화면에 막 들어옴(B.16 D5). */
let renameFocusEnter = false;
/** 규칙이 포커스를 둔 요소(B.16 D5 — `mkFocusFrom`과 같은 판정). */
let renameFocusFrom: Element | null = null;
/** 만들기 · 이름 정리 화면에서 마지막으로 포커스를 받은 요소 — 다시 그려 지워지거나 숨었는지 가린다(B.16 D6, 연결 화면 `lastBindFocus`와 같게). */
let lastMkFocus: HTMLElement | null = null;
let lastRenameFocus: HTMLElement | null = null;
function trackScreenFocus(root: Element | null, set: (el: HTMLElement | null) => void): void {
  root?.addEventListener('focusin', (e) => set(e.target instanceof HTMLElement ? e.target : null));
  // 화면 밖 다른 요소로 옮기면 잊는다(지워져서 빠진 포커스만 되돌린다).
  root?.addEventListener('focusout', (e) => {
    const to = (e as FocusEvent).relatedTarget;
    if (to instanceof Node && !(e.currentTarget as HTMLElement).contains(to)) set(null);
  });
}
trackScreenFocus(document.getElementById('makeScreen'), (el) => { lastMkFocus = el; });
trackScreenFocus(document.querySelector('[data-apply-step="rename"]'), (el) => { lastRenameFocus = el; });

/** 미리보기 응답(이 화면 reqId) · 바꾸기 응답. */
function renderRenameResult(msg: Extract<CodeToUi, { type: 'RENAME_RESULT' }>): void {
  if (msg.reqId != null && msg.reqId === renameApplyReq && msg.applied) {
    renameApplyReq = 0;
    renameNodes = [];
    renameFor = null;
    if (selSub === 'rename') showSelSub('home'); // 다른 탭 · 설정에 있어도 하위 화면은 첫 화면으로(RR-D3 — §4.4 "아래 고정")
    notify(t('rename.doneStatus', { k: msg.changes.length }), 'success');
    return;
  }
  if (msg.reqId == null || msg.reqId !== renameReq || msg.applied) return;
  markReadFull(renameUserBase);
  renameUserBase = null;
  renameReading = false;
  const sameBase = renameTreeBase === baseKey(); // 지운 renameFor가 아니라 접기를 정한 기준으로(RR-D2)
  renameNodes = msg.nodes;
  renameFor = baseKey();
  renameTreeBase = baseKey();
  // 끈 줄은 같은 레이어면 이어받는다 — 없어진 레이어 id는 버린다.
  const ids = new Set(renameRows().map((n) => n.id));
  for (const id of Array.from(renameOff)) if (!ids.has(id)) renameOff.delete(id);
  if (!sameBase) renameTreeFresh = true;
  renderRenameScreen();
}

$('btnRename').addEventListener('click', () => {
  if ($('btnRename').getAttribute('aria-disabled') === 'true') return;
  const items = renameRows()
    .filter((n) => !renameOff.has(n.id))
    .map((n) => ({ id: n.id, before: n.name, after: n.after as string, role: n.role, ...(n.nameKey ? { nameKey: n.nameKey } : {}) }));
  if (!items.length) return;
  // 이름이 그대로인 노드도 역할은 남긴다(§4.4 — 세지 않음).
  const roleOnly = renameNodes
    .filter((n) => n.after === undefined && (n.role || n.nameKey || n.clearRole))
    .map((n) => ({ id: n.id, before: n.name, after: n.name, role: n.role, ...(n.nameKey ? { nameKey: n.nameKey } : {}), ...(n.kept ? { kept: true } : {}), ...(n.clearRole ? { clearRole: true } : {}) })); // clearRole — B.94 LR-D68 옛 역할 지우기 // kept — 사람 이름을 지킨 노드(dsKept, §4.4 S-2b)
  renameApplyReq = ++bindReqSeq;
  send({ type: 'RENAME_APPLY', items: [...items, ...roleOnly], reqId: renameApplyReq });
});
$('renameAllOn').addEventListener('click', () => { renameOff.clear(); renderRenameScreen(); $('renameAllOn').focus(); });
$('renameAllOff').addEventListener('click', () => { for (const n of renameRows()) renameOff.add(n.id); renderRenameScreen(); $('renameAllOff').focus(); });

/** 종류 이름(§2.7) — 영어 고유 이름, 번역하지 않는다(트리 머리 · 탭 · 카드 종류별 수 공용). */
const KIND_HEAD: Record<string, string> = {
  gap: 'Spacing', radius: 'Radius', size: 'Size', stroke: 'Stroke', opacity: 'Opacity', color: 'Color', text: 'Typography', other: 'Other', textStyle: 'Text Style',
};

/* ---------- 변수 만들기(IA v4 §4.3): Global · Semantic · 텍스트 스타일 묶음 트리 + 실행 ---------- */
type MakeKind = 'color' | 'gap' | 'radius' | 'size' | 'stroke' | 'opacity' | 'text';
const MAKE_KINDS: readonly MakeKind[] = ['color', 'gap', 'radius', 'size', 'stroke', 'opacity', 'text'];
const MAKE_KIND_OF: Partial<Record<DraftToken['category'], MakeKind>> = {
  color: 'color', effectColor: 'color', gap: 'gap', radius: 'radius', size: 'size', strokeWidth: 'stroke', opacity: 'opacity',
  fontSize: 'text', lineHeight: 'text', letterSpacing: 'text', fontFamily: 'text', fontWeight: 'text', // 굵기 줄(ia-v4 §4.3 B.100 TY-D3)
};
/** 추출 결과(색 이름 정리 · 같은 이름 합치기 뒤, 이 화면 종류만). */
let mkTokens: DraftToken[] = [];
let mkFor: string | null = null;
let mkExtractReq = 0;
let mkReading = false;
/** 줄 스위치(토큰 이름 → 켬). 같은 토큰 이름이면 다시 읽어도 이어받는다. */
const mkOn = new Map<string, boolean>();
/**
 * 기본 끔(§4.1 상태 5 "만들기 화면 — 그 줄은 기본으로 끔" · §4.3 Global 탭 "기본") — 첫 화면이 상태 5 · 거르는 남긴 카드일 때
 * 남은 값이 아닌 토큰 이름. mkOn에 적지 않고 들어갈 때 · 추출할 때마다 다시 정한다.
 */
const mkOffByLib = new Set<string>();
/** 사용자가 직접 바꾼 줄(줄 스위치 · 종류 머리 스위치 · 모두 켜기 · 끄기). 잠금 풀림은 mkOn을 쓰지 않으므로 표시할 일도 없다(B.32). */
const mkTouched = new Set<string>();
const mkCollapsed = new Set<string>();
let mkTreeFresh = true;
/** 작업 뒤 만들기 화면 다시 추출 기억(B.77 — §4.3 "작업 뒤 다시 추출"). `readScreen('work')`가 세우고 `EXTRACT`를 보낼 때 지운다. */
let mkScreenStale = false;
/** 만들기 탭(§4.3) — null = 보이는 첫 탭(들어올 때). */
type MkTab = 'global' | 'semantic' | 'ts';
let mkTab: MkTab | null = null;
let mkStates: Record<string, TokenState> = {};
let mkRoleRows: RoleRow[] = [];
/** 만들 수(미리보기 응답) — null = 아직(세는 중) 또는 보내지 않음. */
let mkPreview: { g: number; r: number; m: number } | null = null;
let mkPreviewReq = 0;
let mkPreviewTimer: ReturnType<typeof setTimeout> | null = null;
/** 마지막 미리보기가 켠 Global 0개(잠긴 줄만)였다 — 응답은 태그에만 쓴다. */
let mkPreviewTagsOnly = false;
/** 텍스트 스타일 후보(유료). */
let mkTs: TextStyleSpec[] = [];
/** 앵커 없는 소수 크기 후보 — 흐린 줄(ia-v4 §4.3 "소수 크기 줄"). 켠 목록 · 탭 수 · 실행 수에 넣지 않는다. */
let mkTsDecimal: StyleCluster[] = [];
let mkTsExisting: ExistingStyleSig[] = [];
let mkTsFor: string | null = null;
let mkScanReq = 0;
let mkTsReading = false;
/**
 * 텍스트 스타일 줄 켬의 ② 개별 사용자 선택(sig → 켬) — Text Style 탭의 줄 스위치 · "모두 켜기/끄기"만 쓴다.
 * Global 탭 조작은 이 맵을 읽지도 쓰지도 않는다. 맵에 없는 줄은 ① Global 동기화(`mkTypoOn`)를 따른다(ia-v4 §4.3 B.61).
 */
const mkTsUser = new Map<string, boolean>();
/**
 * 첫 화면 새 Text Style 줄 링크로 들어옴(B.101 HS-D2) — 누를 때의 기준 · Text Style 탭 고르기 · 줄 모두 켬.
 * renderMakeScreen이 "읽기가 끝난 그리기"에서 한 번 쓰고 지운다. 무료 · 기준 바뀜이면 버린다. 다른 입구 · selSub가 make에서 바뀌면 지운다.
 */
let mkWant: { base: string; tab: boolean; on: boolean } | null = null;
const mkTsNames = new Map<string, string>(); // sig → 고친 이름
let mkEditSig: string | null = null;
/** 이름을 고치는 동안 미룬 후보 응답 — 보낸 때의 기준 · reqId와 함께(풀 때 다시 대조 — ia-v4 §4.11a ② · B.46). */
let mkTsPending: { msg: Extract<CodeToUi, { type: 'TEXT_STYLE_CANDIDATES' }>; rid: number; base: string } | null = null;
/** 추출 · 후보 읽기를 보낸 때의 목록 기준(reqId → baseKey) — 응답 때 지금 기준과 다르면 버린다(§4.11a ② "기준 대조" · B.46). */
const mkReqBase = new Map<number, string>();
/** 마지막 미리보기가 ERROR로 끝남 — "세는 중…" 자리에 "세지 못했어요"(§4.3 "만들 수" · `make.countFail`). `mkSendPreview`가 지운다. */
let mkPreviewFailed = false;
/** 이 화면이 보낸 요청 reqId — 메인 처리기는 이 응답을 건드리지 않는다. */
const mkOwned = new Set<number>();
let mkReadTimer: ReturnType<typeof setTimeout> | null = null;
let mkFocusPending = false;
/** 만들기 화면에 막 들어옴 — 다음 그리기에서 그 모습의 들어올 때 자리에 포커스(B.16 D4). */
let mkFocusEnter = false;
/** 규칙이 포커스를 둔 요소 — 트리가 생길 때 사용자가 옮겼는지 가린다(B.16 D4 · §4.3 "트리가 생길 때"). */
let mkFocusFrom: Element | null = null;
/** 실행 상태. */
let mkRunning = false;
let mkCancelReq = false;
let mkProg: { steps: MakeStepId[]; i: number; done: MakeStepId[] } | null = null;
let mkResults: { id: MakeStepId; mark: 'ok' | 'warn' | 'off'; text: string; tip?: string }[] | null = null;
let mkResultsCreated = false;
let mkCancelNote = '';

const mkNextReq = (): number => { const id = ++bindReqSeq; mkOwned.add(id); return id; };
const mkKind = (tk: DraftToken): MakeKind | undefined => MAKE_KIND_OF[tk.category];
const mkLocked = (tk: DraftToken): boolean => mkStates[tk.name]?.state === 'manual';
/** 기본 끔을 뺀 켬 — 새 줄 규칙("그 종류가 지금 모두 꺼져 있으면 새 줄 끔")의 판정에 쓴다. */
/** mkOn에 이름이 없을 때의 값 — 글자 종류는 끔(§4.3 "글자 기본 꺼짐 — 켜는 길은 사용자 조작뿐"). */
const mkOnDefault = (tk: DraftToken): boolean => mkKind(tk) !== 'text';
const mkOnNoLib = (tk: DraftToken): boolean => !mkLocked(tk) && (mkOn.get(tk.name) ?? mkOnDefault(tk));
/** 줄이 켜졌는가 — 사용자가 바꾼 값 > 기본 끔(mkOffByLib) > 지금 기본(mkOn에 적힌 기본 · 새 줄 규칙). */
const mkIsOn = (tk: DraftToken): boolean => !mkLocked(tk) && (mkTouched.has(tk.name) || !mkOffByLib.has(tk.name)) && (mkOn.get(tk.name) ?? mkOnDefault(tk));
/** 사용자가 줄 켬을 바꿈 — mkOn에 적고 바꾼 줄로 표시한다. */
function mkSetOn(name: string, on: boolean): void {
  if (mkWant) mkWant.tab = false; // 사용자가 조작함 — 탭을 빼앗지 않는다(B.101 HS-D2)
  mkOn.set(name, on);
  mkTouched.add(name);
}
/**
 * 기본 끔 다시 정하기 — 들어갈 때 · 추출할 때마다 그때 첫 화면 상태로. 첫 화면이 상태 5(만들기 카드가 있든 없든) 또는
 * 거르는 남긴 카드면 남은 값이 아닌 토큰(글자 종류 제외 — 이미 끔), 아니면(상태 6 · 7 · 첫 화면 상태를 모름) 비운다.
 */
function mkRecalcOffByLib(): void {
  mkOffByLib.clear();
  if (!baseline || !usageMap) return; // 쓰는 변수 결과 전 · 기준이 바뀐 뒤 결과 전 — 거르지 않는다(판정할 수 없음)
  // B.35 뒤 — 첫 화면 상태와 상관없이 늘, 라이브러리 목록이 비어도 free = 0 토큰은 끔(ia-v4 §4.3 Global 탭 "B.30 PR 뒤")
  const libs = libDirectNow();
  const toks = mkTokens.filter((tk) => mkKind(tk) !== 'text');
  const left = new Set(libSameSplit(toks, libs).left.map((tk) => tk.name));
  for (const tk of toks) if (!left.has(tk.name)) mkOffByLib.add(tk.name);
}
const mkGlobalsOn = (): DraftToken[] => mkTokens.filter(mkIsOn);
const mkSendTokens = (): DraftToken[] => mkTokens.filter((tk) => mkIsOn(tk) || mkLocked(tk));
/** 상태 이름(ia-v3 12.13) — 만들기 화면 추출의 붙은 자리 · 브랜드 셈 hex(줄 켬과 무관하게 미리보기 · 실행이 함께 싣는다). 카드는 mc…(팔레트 입력 `brandHex`와 이름이 겹치지 않게). */
let mkBoundUses: Record<string, Record<string, number>> = {};
let mkBrandPick: string | undefined;
let mcBoundUses: Record<string, Record<string, number>> = {};
let mcBrandPick: string | undefined;
const mkStatusOpt = (): { brandPick?: string; boundUses: Record<string, Record<string, number>> } => ({ ...(mkBrandPick ? { brandPick: mkBrandPick } : {}), boundUses: mkBoundUses });
const mkTsName = (s: TextStyleSpec): string => mkTsNames.get(tsSig(s)) ?? s.name;
/** ① Global 동기화 — 켠 Global 글자(Typography) 줄이 하나라도 있나. 저장하지 않고 늘 지금 Global 탭 상태로 계산한다. */
const mkTypoOn = (): boolean => mkGlobalsOn().some((tk) => mkKind(tk) === 'text');
/**
 * 글자 꺼짐 안내(ia-v4 §4.3 "글자 꺼짐 안내" · B.116 S5-D6) — 결과 · 실행 중이 아니고 읽을 준비가 됐고, 잠기지 않은 글자 줄이 있고 모두 꺼졌을 때만.
 * 보임이 바뀌면 아래 고정 줄 높이가 바뀌므로 --foot-h · Toast 자리를 다시 잰다(고정 줄은 body 크기를 바꾸지 않는다).
 */
function syncTextOffNote(showResults: boolean): void {
  const el = $('makeTextOff');
  const show = !showResults && !mkRunning && mkReady() && mkTokens.some((tk) => mkKind(tk) === 'text' && !mkLocked(tk)) && !mkTypoOn();
  if (el.hidden === !show) return;
  el.hidden = !show;
  if (show) el.title = el.textContent ?? '';
  syncFootShadow();
  placeToast();
}
/** 텍스트 스타일 줄이 켜졌나 — ② 개별 선택이 있으면 그 값, 없으면 ①. ③ 무료 제한은 `mkTsOnList` · 줄 그리기가 지킨다. */
const mkTsIsOn = (sig: string): boolean => mkTsUser.get(sig) ?? mkTypoOn();
const mkTsOnList = (): TextStyleSpec[] => (isPaid ? mkTs.filter((s) => mkTsIsOn(tsSig(s))) : []);
const mkReady = (): boolean => !!baseline && mkFor === baseKey() && !mkReading && (!isPaid || (mkTsFor === baseKey() && !mkTsReading));

/** 이름 겹침(§4.3 텍스트 스타일 묶음) — 'dup' 켠 줄끼리 · 'exists' 값이 다른 기존 스타일 이름. */
function mkTsConflict(s: TextStyleSpec): 'dup' | 'exists' | null {
  if (!mkTsIsOn(tsSig(s))) return null;
  const name = mkTsName(s);
  const sig = tsSig(s);
  if (mkTsOnList().some((o) => o !== s && mkTsName(o) === name)) return 'dup';
  if (mkTsExisting.some((e) => e.name === name && e.sig !== sig)) return 'exists';
  return null;
}

/** 사용자 [읽기]로 보낸 만들기 추출의 기준(R9-D1). */
let mkUserBase: string | null = null;
/** 추출 · 후보 읽기(조용한 읽기 · 300개 규칙 — §2.6). user = [읽기]. */
function readMake(user = false): void {
  if (mkReadTimer) { clearTimeout(mkReadTimer); mkReadTimer = null; }
  if (!baseline || isMini || activeTab !== 'select' || selSub !== 'make' || mkRunning) { renderMakeScreen(); return; }
  if (!user && bigUnread()) { renderMakeScreen(); return; }
  if (opBusy() || wizardRunning) { if (mkScreenStale || mkFor === baseKey()) renderMakeScreen(); return; } // 미룬 동안도 기억이 있으면 뼈대(B.77) · 같은 기준 지난 목록이면 그린다(B.101 HS-D2)
  mkScreenStale = false;
  mkExtractReq = mkNextReq();
  mkUserBase = user ? baseKey() : null;
  mkReqBase.set(mkExtractReq, baseKey());
  mkReading = true;
  opSilent = true;
  send({ type: 'EXTRACT', nodeIds: baseline.ids, reqId: mkExtractReq });
  if (isPaid) {
    mkScanReq = mkNextReq();
    mkReqBase.set(mkScanReq, baseKey());
    mkTsReading = true;
    send({ type: 'SCAN_TEXT_STYLES', nodeIds: baseline.ids, reqId: mkScanReq, make: true });
  }
  opSilent = false;
  renderMakeScreen();
}
/**
 * 유료 ↔ 무료가 바뀜(DS-3c S3-D19 — ia-v4 §4.1b "유료 ↔ 무료가 바뀌면" 1–4). 만들기 화면의 무료 상자 · 도구 줄 · 스위치 · 탭(🔒 · Text Style)이
 * 모두 티어에 달려 있으므로 읽은 기준과 오는 중인 읽기를 버리고 다시 읽는다 — 늦게 온 옛 티어 응답은 reqId가 맞지 않아 makeTakes가 버린다.
 */
function onMakeTierChange(): void {
  const was = mkFor === baseKey() || mkReading; // 큰 선택을 [읽기]로 읽는 중이었으면 이어서 읽는다
  mkFor = null; mkTsFor = null;
  mkExtractReq = 0; mkScanReq = 0;
  mkReading = false; mkTsReading = false;
  mkReqBase.clear(); mkTsPending = null; mkEditSig = null;
  if (activeTab !== 'select' || selSub !== 'make') return; // 열려 있지 않으면 돌아올 때 readScreen('enter') · 들어올 때 늘 읽음
  if (mkRunning || mkResults) { renderMakeScreen(); return; }
  readMake(was);
  if (!mkReading) renderMakeScreen(); // 다른 작업 중이라 미뤘으면 뼈대(작업이 끝나면 readScreen('work')가 읽음)
}
function scheduleMake(): void {
  if (mkReadTimer) clearTimeout(mkReadTimer);
  mkReadTimer = setTimeout(() => { mkReadTimer = null; readMake(); }, AUTO_SCAN_DELAY);
}

/** 만들 수 다시 계산(250ms 합침) — 보내는 토큰 = 켠 줄 + 잠긴 직접 만든 변수 줄. */
/** 만들기 화면 미리보기를 보낼 때의 라이브러리 같은 값 묶음(SC-D46) — 쓰는 변수 결과가 늦게 오거나 바뀌면 다시 보낸다(`mkLibChanged`). */
let mkSentLibSig = '';
const mkLibSig = (toks: readonly DraftToken[]): string => { const libs = libDirectNow(); return JSON.stringify(toks.map((tk) => (libs.length ? libSameGroups(tk, libs) : []))); };
/** 쓰는 변수 결과를 받은 뒤 — 만들기 화면 첫 모습(실행 중 · 결과 · 이름 고치는 중이 아님)이고 보낸 미리보기의 라이브러리 묶음이 지금과 다르면 다시 보낸다.
    이름 고치기가 끝나면 다시 본다. 줄의 기본 끔(`mkRecalcOffByLib`)은 들어갈 때 · 추출할 때만 정한다(§4.1 상태 5 — 결과가 늦게 와도 다시 정하지 않음). */
function mkLibChanged(): void {
  if (activeTab !== 'select' || selSub !== 'make' || mkRunning || mkResults || mkEditSig || !mkPreviewReq) return;
  if (mkLibSig(mkSendTokens()) !== mkSentLibSig) mkPreviewSoon();
}
function mkPreviewSoon(): void {
  if (mkPreviewTimer) clearTimeout(mkPreviewTimer);
  mkPreviewTimer = setTimeout(() => { mkPreviewTimer = null; mkSendPreview(); }, AUTO_SCAN_DELAY);
}
function mkSendPreview(): void {
  const toks = mkSendTokens();
  mkPreview = null;
  mkPreviewFailed = false;
  if (!toks.length) { mkRoleRows = []; mkPreviewReq = 0; renderMakeScreen(); return; }
  mkPreviewTagsOnly = !mkGlobalsOn().length;
  if (mkPreviewTagsOnly) mkRoleRows = [];
  mkPreviewReq = mkNextReq();
  const base = Number(($('base') as HTMLInputElement).value) || 16;
  opSilent = true;
  mkSentLibSig = mkLibSig(toks);
  send({ type: 'CREATE_TOKENS', tokens: withoutLibGroups(toks, libDirectNow()), base, preview: true, reqId: mkPreviewReq, ...mkStatusOpt() }); // 라이브러리 같은 값 묶음은 쓰임에서 뺌(SC-D46)
  opSilent = false;
  renderMakeScreen();
}

/** 이 화면의 응답이면 받고 true(메인 처리기는 건드리지 않는다). */
function makeTakes(msg: CodeToUi): boolean {
  const rid = (msg as { reqId?: number }).reqId;
  if (rid == null || !mkOwned.has(rid)) return false;
  // 기준 대조(§4.11a ② · B.46) — 보낸 때의 목록 기준이 지금과 다르면 결과 · 오류 · 거절을 모두 버리고 읽기 표시만 내린다.
  const sentFor = mkReqBase.get(rid);
  mkReqBase.delete(rid);
  if ((rid === mkExtractReq || rid === mkScanReq) && sentFor !== undefined && sentFor !== baseKey()) { onMakeReadStale(rid === mkScanReq); return true; }
  if (msg.type === 'PREMIUM_REQUIRED' || msg.type === 'ERROR') { onMakeReadFail(msg, rid); return true; }
  if (msg.type === 'EXTRACT_RESULT' && rid === mkExtractReq) {
    markReadFull(mkUserBase); // [읽기]가 끝까지 읽음(R9-D1)
    mkUserBase = null;
    onMakeExtract(msg);
  }
  else if (msg.type === 'CREATE_RESULT' && rid === mkPreviewReq && msg.preview) onMakePreview(msg);
  else if (msg.type === 'TEXT_STYLE_CANDIDATES' && rid === mkScanReq) onMakeScan(msg, sentFor);
  return true; // 실행 단계 응답은 wizardRequest가 받는다
}

/**
 * 보낸 뒤 목록 기준이 바뀐 읽기의 응답(§4.11a ② · B.46) — 값 · 후보 · Toast 없이 그 읽기의 표시만 내린다. 한 번에 보낸 읽기가
 * 모두 끝나면(무료는 추출만) 지금 기준으로 한 번 다시 읽고 그린다 — 다른 작업 중이라 못 읽으면 옛 값 없이(뼈대 · 큰 선택이면 [읽기]).
 */
function onMakeReadStale(scan: boolean): void {
  if (scan) { mkScanReq = 0; mkTsReading = false; mkTsPending = null; }
  else { mkExtractReq = 0; mkReading = false; }
  if (mkReading || mkTsReading) return; // 짝 읽기를 기다린다(그것도 옛 기준이라 버려진 뒤 다시 읽는다)
  readMake();
  renderMakeScreen();
}
/** 이름 고치기가 끝나 미룬 후보 응답을 푼다(§4.11a ② · B.46) — 지금 읽기가 아니면 버리기만, 기준이 바뀌었으면 위 버림 규칙. */
function resumeMakeScan(p: NonNullable<typeof mkTsPending>): void {
  if (p.rid !== mkScanReq) { renderMakeScreen(); return; } // 고치는 사이 새 읽기를 보냄 — 새 읽기의 "읽는 중"은 그대로
  if (p.base !== baseKey()) { onMakeReadStale(true); return; }
  onMakeScan(p.msg);
}

/** 만들기 화면 조용한 읽기의 거절 · 오류(ia-v4 §4.11a ② · T-P28). 실행 단계 응답은 마법사가 받으므로 여기서는 읽기 셋만. */
function onMakeReadFail(msg: Extract<CodeToUi, { type: 'ERROR' | 'PREMIUM_REQUIRED' }>, rid: number): void {
  const err = msg.type === 'ERROR' ? msg : null;
  const say = (): void => { if (err) notify(explainError(err.message).message, 'error', { tip: err.message }); };
  if (rid === mkScanReq) {
    // 텍스트 스타일 후보 읽기 — 거절(플러그인은 무료로 봄)이면 후보 0개(Toast 없음), 오류면 후보 0개 + error Toast.
    onMakeScan({ type: 'TEXT_STYLE_CANDIDATES', styles: [], decimalRows: [], warnings: [], existing: [] });
    say();
  } else if (rid === mkExtractReq) {
    mkReading = false; // 다음 때에 다시 읽을 수 있게(화면 글은 받아들임 — S-6c)
    say();
    renderMakeScreen();
  } else if (rid === mkPreviewReq) {
    // "세는 중…" 자리에 "세지 못했어요"(§4.3 "만들 수" · B.46) — 태그만 받는 미리보기(켠 Global 0개)는 그리지 않는다(①이 앞선다).
    if (!mkPreviewTagsOnly) mkPreviewFailed = true;
    say();
    renderMakeScreen();
  }
}

function onMakeExtract(msg: Extract<CodeToUi, { type: 'EXTRACT_RESULT' }>): void {
  mkReading = false;
  const sameBase = mkFor === baseKey();
  const raw = msg.tokens.map((x) => ({ ...x }));
  huefyTokenColors(raw);
  const prevByKind = new Map<MakeKind, boolean[]>();
  // 새 줄 규칙의 "모두 꺼짐"은 기본 끔을 빼고 판정한다 — 기본 끔 때문에 새 줄이 mkOn에 끔으로 적혀 상태 6에서도 꺼진 채 남지 않게.
  for (const tk of mkTokens) { const k = mkKind(tk); if (k) prevByKind.set(k, [...(prevByKind.get(k) ?? []), mkOnNoLib(tk)]); }
  mkTokens = mergeSameNameTokens(raw).filter((tk) => mkKind(tk));
  mkBoundUses = msg.boundUses ?? {}; // 상태 이름(ia-v3 12.13) — 같은 추출의 붙은 자리 · 브랜드 셈, 줄 켬과 무관
  mkBrandPick = msg.brandPick;
  for (const tk of mkTokens) {
    if (mkOn.has(tk.name)) continue;
    const k = mkKind(tk)!;
    const prev = prevByKind.get(k);
    // 새 줄: 그 종류가 지금 모두 꺼져 있으면 끔, 아니면 켬. 처음 보는 종류는 기본값(글자만 끔).
    mkOn.set(tk.name, prev ? prev.some(Boolean) : k !== 'text');
  }
  mkFor = baseKey();
  mkRecalcOffByLib(); // 추출할 때마다 그때 첫 화면 상태로(§4.1 상태 5 "만들기 화면")
  if (!sameBase) mkTreeFresh = true;
  renderMakeScreen();
  mkSendPreview();
}
function onMakePreview(msg: Extract<CodeToUi, { type: 'CREATE_RESULT' }>): void {
  mkStates = { ...mkStates, ...(msg.tokenStates ?? {}) };
  // 잠금이 풀려도(manual이 아니게 됨) mkOn은 쓰지 않는다 — 잠기기 전 켬 값 그대로(§4.3 "직접 만든 변수" · B.32).
  if (mkPreviewTagsOnly) { mkPreview = null; mkRoleRows = []; }
  else {
    mkPreview = { g: msg.created + msg.updated, r: msg.roles ?? 0, m: msg.skippedManual ?? 0 };
    mkRoleRows = msg.roleRows ?? [];
  }
  renderMakeScreen();
}
function onMakeScan(msg: Extract<CodeToUi, { type: 'TEXT_STYLE_CANDIDATES' }>, sentFor?: string): void {
  if (mkEditSig) { mkTsPending = { msg, rid: mkScanReq, base: sentFor ?? baseKey() }; return; } // 고치는 동안은 칸을 닫을 때까지 미룬다(풀 때 기준 · reqId 대조)
  mkTsReading = false;
  mkTs = msg.styles;
  mkTsDecimal = msg.decimalRows ?? [];
  mkTsExisting = msg.existing ?? [];
  const sigs = new Set(mkTs.map(tsSig));
  // 지금 후보에 없는 sig의 개별 선택만 지운다 — 남은 sig는 선택을 이어받고, 새 sig · 다시 나타난 sig는 Global 동기화를 따른다(B.61).
  for (const k of Array.from(mkTsUser.keys())) if (!sigs.has(k)) mkTsUser.delete(k);
  mkTsFor = baseKey();
  renderMakeScreen();
}

/** 만들기 줄 값 글(V-D2) — 투명도 토큰은 "50%"처럼 단위, 색은 "#RRGGBB {p}%". */
function mkValueText(tk: DraftToken): string {
  const v = typeof tk.value === 'number' && tk.unit === 'percent' ? `${tk.value}%` : String(tk.value);
  return trValueText(v, tk.alpha);
}
/** 만들기 줄 앞 표시(TR-D3) — 색 · effectColor 동그라미, fontFamily "Aa", 나머지 숫자 "#". */
function mkLead(tk: DraftToken): HTMLElement {
  const color = (tk.category === 'color' || tk.category === 'effectColor') && isHexColor(String(tk.value));
  const type: TrType = color ? 'COLOR' : tk.category === 'fontFamily' ? 'STRING' : 'FLOAT';
  return trLead(type, String(tk.value), tk.alpha, type === 'FLOAT' ? mkValueText(tk) : undefined); // B.117 VM-D5 — 값 칸 글(퍼센트면 "50%")
}
function mkTag(text: string, tip: string, warn = false): HTMLElement {
  const s = document.createElement('span');
  s.className = `tr-tag${warn ? ' warn' : ''}`;
  s.textContent = text;
  s.title = tip;
  return s;
}
/** 왼쪽 글 "Layer {n}"(TR-D4) — Text Style 탭 줄(글자 레이어 수). */
/** 왼쪽 글 "{n}곳" — Text Style 탭 줄(글자 레이어 수 — 텍스트 스타일은 레이어마다 한 곳, §2.9 SC-D43). */
const mkTsPlaces = (n: number | undefined): HTMLElement => trLeft(t('tree.places', { n: n ?? 0 }));
/** 토큰의 빈 자리 수(ia-v4 §2.9 S2-P7 — `freeBy` 합: 연결 찾기가 자리로 모으는 것과 같은 것). freeBy가 없으면(옛 응답) 레이어 수. */
const tokenFree = (tk: DraftToken): number => (tk.freeBy ? Object.values(tk.freeBy).reduce((a, b) => a + (b > 0 ? b : 0), 0) : tk.count ?? 0);
/** 왼쪽 글 "{n}곳" — Global 탭 줄(그 값의 빈 자리 수). */
// 굵기 줄은 레이어에 붙이지 않으므로 곳 수 대신 "스타일만"(ia-v4 §4.3 "굵기 줄" — B.100 TY-D3)
const mkPlaces = (tk: DraftToken): HTMLElement => trLeft(tk.category === 'fontWeight' ? t('make.styleOnly') : t('tree.places', { n: tokenFree(tk) }));
/** 만들기 실행 텍스트 스타일 결과 줄 tip — noRow 줄 → missing 목록 → notes 목록, 문단 사이 빈 줄(ia-v4 §4.3 B.100 · "알림 글" R4-D2 · B.16 B4). */
function tsTip(r: { missing: string[]; notes?: string[]; noRow?: number }): string {
  return joinTip(r.noRow ? t('wizard.seq.textStylesNoRow', { n: r.noRow }) : '', r.missing, r.notes ?? []);
}
/** 실행이 붙일 그 토큰의 자리 수 — 빈 자리에서 라이브러리 같은 값 묶음을 뺀다(B.35 ② — 연결 단계의 거름 `onlyItems`와 같은 판정). */
function tokenLinkPlaces(tk: DraftToken, libs: readonly LibraryVar[]): number {
  if (!tk.freeBy) return 0;
  const lib = libs.length ? new Set(libSameGroups(tk, libs)) : null;
  let n = 0;
  for (const [g, places] of Object.entries(tk.freeBy)) if (places > 0 && !lib?.has(g)) n += places;
  return n;
}
/** 만들기 화면 버튼의 p(§2.9 버튼 표) — 켠 줄의 빈 자리 수 합(라이브러리 같은 값 묶음 뺌) + 지금 기준의 찾기 결과가 있으면 t. */
function mkLinkPlaces(): number {
  const libs = libDirectNow();
  let p = 0;
  for (const tk of mkGlobalsOn()) p += tokenLinkPlaces(tk, libs);
  return p + linkTsPlaces();
}
/** p에 더하는 t — 지금 기준의 찾기 결과가 와 있으면(다시 찾는 중이면 0) 텍스트 스타일 후보 레이어 수. 만들기 화면 · 만들기 카드가 같은 조건(§2.9). */
const linkTsPlaces = (): number => (baseline && bindPreviewed && selFindFor === baseKey() && !selFindInFlight ? tsAllNodes().size : 0);

/** 보이는 만들기 탭(§4.3 "보이는 탭"). */
function mkTabsVisible(): MkTab[] {
  const out: MkTab[] = [];
  if (mkTokens.length) out.push('global', 'semantic');
  if (isPaid && (mkTs.length || mkTsDecimal.length || (mkTsReading && mkTsFor !== baseKey()))) out.push('ts');
  return out;
}
/** Semantic 탭 모습(§4.3 ①~③) — none 켠 Global 0개 · counting 응답 전 · failed 미리보기 ERROR(make.countFail — B.46) · zero r = 0 · rows. */
function mkSemState(): 'none' | 'counting' | 'failed' | 'zero' | 'rows' {
  if (!mkGlobalsOn().length) return 'none';
  if (mkPreview == null) return mkPreviewFailed ? 'failed' : 'counting';
  return mkRoleRows.length ? 'rows' : 'zero';
}
const mkTabName = (tab: MkTab): string => (tab === 'global' ? 'Global' : tab === 'semantic' ? 'Semantic' : KIND_HEAD.textStyle);

/** 고른 탭의 트리 아이템(§4.3) — 종류 머리 › 줄 한 단(텍스트 스타일은 줄만). */
function makeTreeItems(tab: MkTab): TreeItem[] {
  const items: TreeItem[] = [];
  if (tab === 'global') {
    for (const k of MAKE_KINDS) {
      const list = mkTokens.filter((tk) => mkKind(tk) === k);
      if (!list.length) continue;
      const rows: TreeItem[] = list.map((tk) => {
        const st = mkStates[tk.name];
        const locked = mkLocked(tk);
        const on = mkIsOn(tk);
        const name = st?.varName ? st.varName : tk.name; // reuse = 그 변수 이름, new = 파일과 견줘 바뀐 최종 이름(ia-v3 §2.12 12.11)
        // [동그라미 · 종류 표시] "{n}곳" … [→ 이름 | 값] [태그 — 칩 뒤, TR-D9] … 스위치(ia-v4 §4.3 TR 뒤 · §2.9 — 그 값의 빈 자리 수)
        const cells: HTMLElement[] = [mkLead(tk), mkPlaces(tk), trChip(name, mkValueText(tk))];
        if (st?.state === 'update') cells.push(mkTag(t('make.tagHas'), t('make.tagHasTip')));
        else if (st?.state === 'reuse') cells.push(mkTag(t('make.tagReuse'), t('make.tagReuseTip'))); // 용도를 더하는 줄도 "있는 변수" 하나다(§2.9)
        else if (st?.state === 'manual') cells.push(mkTag(t('make.tagManual'), t('make.tagManualTip'), true));
        return {
          key: `g:${tk.name}`, indent: 16, off: !on, cells,
          sw: { state: on, disabled: locked, label: t('make.rowAria', { name }), onToggle: () => { mkSetOn(tk.name, !on); mkPreviewSoon(); renderMakeScreen(); } },
        };
      });
      const hs = headState(list.map((tk) => ({ on: mkIsOn(tk), locked: mkLocked(tk) })));
      items.push({
        key: `gk:${k}`, head: true, name: KIND_HEAD[k], countText: t('tree.count', { n: list.length }), indent: 0, children: rows,
        sw: { state: hs, label: t('tree.headAria', { name: KIND_HEAD[k] }), onToggle: () => { const to = headToggleTarget(hs); for (const tk of list) if (!mkLocked(tk)) mkSetOn(tk.name, to); mkPreviewSoon(); renderMakeScreen(); } },
      });
    }
  } else if (tab === 'semantic') {
    if (mkSemState() !== 'rows') return items;
    const byTok = new Map(mkTokens.map((tk) => [tk.name, tk]));
    for (const k of MAKE_KINDS) {
      const rows = mkRoleRows.filter((r) => { const tk = byTok.get(r.token); return tk && mkKind(tk) === k; });
      if (!rows.length) continue;
      items.push({
        key: `sk:${k}`, head: true, name: KIND_HEAD[k], countText: t('tree.count', { n: rows.length }), indent: 0,
        children: rows.map((r) => {
          const tk = byTok.get(r.token)!;
          // [동그라미 · 종류 표시] {Semantic 이름}(남는 폭) … [→ Global 이름 | 값](오른쪽 끝 — 칩 열 없음, TR-D10)
          return { key: `s:${r.name}`, indent: 16, cells: [mkLead(tk), trLeft(r.name, true), trChip(r.global, mkValueText(tk))] };
        }),
      });
    }
  } else {
    if (!isPaid || mkTsFor !== baseKey()) return items;
    for (const x of withDecimals(mkTs, mkTsDecimal)) {
      if ('decimal' in x) {
        // 흐린 줄 — "Aa" · (이름 칩 없음) · 값 요약 · "Layer {n}" · 스위치 자리에 사유. 고치기 · 켜기 없음.
        // [Aa] "{n}곳" … [짙은 칸만 — 값 요약, 열 96 — TR-P21] · 스위치 자리에 사유
        const c = x.decimal;
        const sum = tsSummary(c);
        const why = document.createElement('span');
        why.className = 'tr-sub ts-why';
        why.textContent = t('textStyle.decimalRow');
        items.push({ key: `td:${tsSig(c)}`, indent: 8, cls: 'ts-decimal', cells: [trLeadAa(), mkTsPlaces(c.count), trChip(null, sum)], right: [why], aria: `${sum} · ${t('textStyle.decimalRow')}` });
        continue;
      }
      const s = x;
      const sig = tsSig(s);
      const on = mkTsIsOn(sig);
      // [Aa] "{n}곳" … [→ 스타일 이름 | 값 요약] ["있음"] … 스위치(TR-D14) — 이름 고치기 칸은 옅은 칸 자리
      const cells: HTMLElement[] = [trLeadAa(), mkTsPlaces(s.count)];
      if (mkEditSig === sig) cells.push(mkEditInput(s));
      else {
        const chip = trChip(mkTsName(s), tsSummary(s)); // 값 요약 — KRDS 크기 표시 없음(docs/text-style-krds.md §4)
        const c = mkTsConflict(s);
        if (c) { chip.classList.add('dup'); chip.title = t(c === 'dup' ? 'make.tsDup' : 'make.tsExists'); }
        chip.querySelector('.al')!.addEventListener('dblclick', () => { if (!mkRunning) mkStartEdit(sig); });
        cells.push(chip);
      }
      if (s.boundStyleId) cells.push(mkTag(t('make.tagHas'), t('make.tsHasTip')));
      items.push({
        key: `t:${sig}`, indent: 8, off: !on, cells, onEdit: () => mkStartEdit(sig),
        sw: { state: on, label: t('make.rowAria', { name: mkTsName(s) }), onToggle: () => { if (mkWant) mkWant.tab = false; mkTsUser.set(sig, !on); renderMakeScreen(); } }, // 직접 바꾼 줄 = 개별 선택(Global 동기화가 덮지 않음)
      });
    }
  }
  return items;
}

/** 탭 줄 그리기 — 개수(총 줄 수, 모르면 빈 칸 — DK-S10) · 고른 탭 · 텍스트 스타일 겹침 점. */
function renderMakeTabs(vis: readonly MkTab[]): void {
  const sem = mkSemState();
  const conflict = isPaid ? mkTs.map(mkTsConflict).find((c) => c) ?? null : null;
  for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('#makeTabs [data-mtab]'))) {
    const tab = b.dataset.mtab as MkTab;
    b.hidden = !vis.includes(tab);
    const sel = tab === mkTab;
    b.setAttribute('aria-selected', String(sel));
    b.tabIndex = sel ? 0 : -1;
    // DK-S10 — 개수를 모르면(세는 중 · 실패 · 아직 안 읽음) "…" 대신 숫자 칸을 비운다(말줄임처럼 보여 탭 이름이 잘린 듯했음).
    const n = tab === 'global' ? String(mkTokens.length)
      : tab === 'semantic' ? (sem === 'counting' || sem === 'failed' ? '' : String(sem === 'rows' ? mkRoleRows.length : 0))
      : mkTsFor === baseKey() ? String(mkTs.length) : '';
    const nEl = b.querySelector<HTMLElement>('.n')!;
    // 무료면 Semantic 탭 개수 자리는 늘 🔒(응답 전에도 — DS-3c S3-D19). 🔒는 읽지 않고 접근성 이름 "Semantic · 유료", 툴팁 title.
    const semLock = tab === 'semantic' && !isPaid;
    nEl.textContent = semLock ? PAID_LOCK : n;
    if (semLock) nEl.setAttribute('aria-hidden', 'true'); else nEl.removeAttribute('aria-hidden');
    if (semLock) { b.setAttribute('aria-label', `Semantic · ${t('common.paidTag')}`); b.title = t('make.freeSemTop'); }
    else if (tab === 'semantic') { b.removeAttribute('aria-label'); b.removeAttribute('title'); }
    const dot = b.querySelector<HTMLElement>('.mk-dot');
    if (dot) {
      dot.hidden = !(conflict && !sel);
      dot.setAttribute('aria-label', conflict ? t(conflict === 'dup' ? 'make.tsDup' : 'make.tsExists') : '');
    }
  }
}
function mkSelectTab(tab: MkTab): void {
  if (mkWant) mkWant.tab = false; // 사용자가 탭을 고름(B.101 HS-D2)
  mkTab = tab;
  renderMakeScreen();
  $(`makeTab-${tab}`).focus();
}

/** 이름 고치기 칸(§4.3) — Enter · 칸 밖 = 저장, Esc = 취소, 빈 이름은 되돌림. */
function mkEditInput(s: TextStyleSpec): HTMLElement {
  const sig = tsSig(s);
  const inp = document.createElement('input');
  inp.className = 'tr-edit';
  inp.value = mkTsName(s);
  inp.setAttribute('aria-label', t('make.tsEditAria'));
  let done = false;
  const finish = (save: boolean): void => {
    if (done) return;
    done = true;
    const v = inp.value.trim();
    if (save && v) { if (v === s.name) mkTsNames.delete(sig); else mkTsNames.set(sig, v); }
    mkEditSig = null;
    if (mkTsPending) { const p = mkTsPending; mkTsPending = null; resumeMakeScan(p); } else renderMakeScreen();
    focusRow($('makeTree'), `t:${sig}`);
    mkLibChanged(); // 고치는 동안 미룬 라이브러리 묶음 다시 보내기(SC-D46)
  };
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
  });
  inp.addEventListener('blur', () => finish(true));
  requestAnimationFrame(() => { inp.focus(); inp.select(); });
  return inp;
}
function mkStartEdit(sig: string): void {
  if (mkRunning) return;
  mkEditSig = sig;
  renderMakeScreen();
}
/** 실행 버튼을 누를 때 열린 칸은 먼저 저장한다. */
function mkCommitEdit(): void {
  const inp = $('makeTree').querySelector<HTMLInputElement>('input.tr-edit');
  if (inp) inp.blur();
}

function renderMakeScreen(): void {
  if (!curSel) return;
  const tree = $('makeTree');
  const empty = $('makeEmpty');
  clearMount(empty);
  const showResults = !!mkResults;
  $('makeResults').hidden = !showResults;
  $('makeWarn').hidden = !mkCancelNote || showResults;
  $('makeWarn').textContent = mkCancelNote;
  let emptyText = '';
  let emptyAction: [string, () => void] | null = null;
  let skeleton = false;
  if (!showResults) {
    if (!baseline && !mkRunning) { emptyText = t('v4.noSel'); emptyAction = [t('v4.backHome'), subBack]; }
    else if (!mkRunning && mkFor !== baseKey() && !mkReading && baseline && bigUnread()) { emptyText = t('list.big'); emptyAction = [t('list.read'), () => readMake(true)]; }
    else if (!mkRunning && (mkFor !== baseKey() || mkReading || (mkScreenStale && !bigUnread()))) skeleton = true; // 작업 뒤 미룬 동안도 뼈대(B.77)
    else if (!mkTokens.length && !mkTs.length && !(isPaid && mkTsDecimal.length)) {
      // 유료는 후보 응답까지 받은 뒤에 "찾은 값 없음" — 그 전에는 읽는 중 뼈대(§4.3 "추출 0개" · B.16 B6)
      if (!mkRunning && !mkReady()) skeleton = true;
      else emptyText = t('make.zero');
    }
  }
  empty.hidden = !emptyText;
  if (emptyText) {
    const d = document.createElement('div');
    d.className = 'be-text';
    d.textContent = emptyText;
    empty.appendChild(d);
    if (emptyAction) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'link link-btn ds-btn--link';
      b.textContent = emptyAction[0];
      b.addEventListener('click', emptyAction[1]);
      empty.appendChild(b);
    }
  }
  const showTree = !showResults && !emptyText && !skeleton;
  // 새 Text Style 줄 링크로 들어옴(B.101 HS-D2) — 무료 · 기준 바뀜이면 버리고, 읽기가 끝난 그리기(트리 또는 make.zero ·
  // 이 기준 후보 · 읽는 중 아님 · 낡지 않음 · 실행 중 · 결과 아님)에서 한 번: 줄 모두 켬(개별 선택) · Text Style 탭.
  let wantTs = false;
  if (mkWant) {
    if (!isPaid || !baseline || baseKey() !== mkWant.base) mkWant = null;
    else if (!showResults && !mkRunning && !skeleton && (showTree || emptyText === t('make.zero')) && mkTsFor === mkWant.base && !mkTsReading && !mkScreenStale) {
      if (mkWant.on) for (const st of mkTs) mkTsUser.set(tsSig(st), true); // [모두 켜기]와 같은 결과 — mkSetAll은 ts 탭일 때만 동작해 직접 쓴다
      wantTs = mkWant.tab;
      mkWant = null;
    }
  }
  // 탭(§4.3) — 탭 줄이 없는 상태에서는 고른 탭을 그대로 두고, 다시 보일 때 없으면 보이는 첫 탭.
  const vis = showTree ? mkTabsVisible() : [];
  let tabMoved = false;
  if (showTree && vis.length && (!mkTab || !vis.includes(mkTab))) {
    const act = document.activeElement as HTMLElement | null;
    tabMoved = !!mkTab && !!act && ($('makePanel').contains(act) || $('makeTabs').contains(act));
    mkTab = vis[0];
  }
  if (wantTs && vis.includes('ts') && mkTab !== 'ts') {
    const act = document.activeElement as HTMLElement | null;
    tabMoved = tabMoved || (!!act && ($('makePanel').contains(act) || $('makeTabs').contains(act)));
    mkTab = 'ts';
  }
  const tab: MkTab = mkTab ?? 'global';
  $('makeTabs').hidden = !showTree || !vis.length;
  if (showTree && vis.length) {
    renderMakeTabs(vis);
    $('makePanel').setAttribute('role', 'tabpanel');
    $('makePanel').setAttribute('aria-labelledby', `makeTab-${tab}`);
  } else { $('makePanel').removeAttribute('role'); $('makePanel').removeAttribute('aria-labelledby'); }
  $('makeTop').hidden = showResults || (!showTree && !skeleton);
  $('makeFree').hidden = isPaid || !showTree;
  // 도구 줄 — 탭마다 안내 · ⓘ · 그 탭의 모두 켜기 · 끄기.
  // 무료도 Global 탭은 유료와 같다(스위치 · 모두 켜기 · 끄기 — F4). Semantic 탭은 무료면 "🔒 Semantic은 유료예요 · [라이선스 →]"(ⓘ 없음).
  let topText = t('make.top');
  let info = '';
  let links = true;
  const semLic = !skeleton && !isPaid && tab === 'semantic';
  if (skeleton) { topText = t('v4.reading'); links = false; }
  else if (semLic) { topText = t('make.freeSemTop') + ' · '; links = false; }
  else if (tab === 'semantic') { topText = t('make.semTop'); info = t('make.semNote'); links = false; }
  else if (tab === 'ts') { topText = t('make.tsTop'); info = t('make.tsNote'); if (!mkTs.length) links = false; } // 흐린 줄뿐이면 켤 것이 없다
  $('makeTopText').textContent = topText;
  $('makeSemLic').hidden = !semLic;
  const infoBtn = $('makeInfo');
  if (infoBtn.hidden !== !info || infoBtn.dataset.tip !== info) hideUiTip();
  infoBtn.hidden = !info;
  infoBtn.dataset.tip = info;
  infoBtn.setAttribute('aria-label', info);
  $('makeAllOn').hidden = mkRunning || !links;
  $('makeAllOff').hidden = mkRunning || !links;
  $('makeAllSep').hidden = mkRunning || !links;
  $('makeTopRight').hidden = !links;
  $('makeTopRight').querySelector<HTMLElement>('.make-lockmsg')?.remove();
  if (mkRunning && links) {
    const m = document.createElement('span');
    m.className = 'make-lockmsg';
    m.textContent = t('make.runLocked');
    $('makeTopRight').appendChild(m);
  }
  // 탭 안 글(트리 없이) — Semantic 빈 모습 · 세는 중, 텍스트 스타일 세는 중.
  const note = $('makeTabNote');
  let noteText = '';
  if (showTree && tab === 'semantic') {
    const st = mkSemState();
    if (st === 'none') noteText = t('make.semNone');
    else if (st === 'counting') noteText = t('make.counting');
    else if (st === 'failed') noteText = t('make.countFail');
    else if (st === 'zero') noteText = t('make.semZero');
  } else if (showTree && tab === 'ts' && mkTsFor !== baseKey()) noteText = t('make.counting');
  note.hidden = !noteText;
  note.textContent = noteText;
  tree.hidden = !!noteText;
  // B.101 HS-D7: 켠 Global 글자 줄이 없으면 스타일은 값만(결정 B) — 켤 수 있는 글자 줄이 있을 때 트리 위에 알린다.
  $('makeTsHint').hidden = !(isPaid && showTree && !skeleton && !noteText && tab === 'ts' && mkTs.length > 0 && mkTokens.some((tk) => mkKind(tk) === 'text' && !mkLocked(tk)) && !mkTypoOn());
  if (skeleton) {
    tree.hidden = false;
    tree.replaceChildren();
    for (const w of [[30, 120], [40, 90], [34, 60], [28, 40]]) {
      const r = document.createElement('div');
      r.className = 'tr tr-head';
      r.innerHTML = `<span style="width:22px"></span><span class="tr-skel" style="width:${w[0]}px"></span><span class="tr-skel" style="width:${w[1]}px;margin-left:var(--space-3)"></span><span class="grow"></span><span class="tr-skel" style="width:28px;height:16px;border-radius:var(--radius-medium)"></span>`;
      tree.appendChild(r);
    }
  } else if (showTree && !noteText) {
    const items = makeTreeItems(tab);
    if (mkTreeFresh) {
      mkTreeFresh = false;
      mkCollapsed.clear();
      // 처음 접기(§2.7): Global 종류 머리가 "모두 끔"이면 접힘. Semantic 머리는 모두 펼침.
      for (const k of MAKE_KINDS) {
        const list = mkTokens.filter((tk) => mkKind(tk) === k);
        if (list.length && headState(list.map((tk) => ({ on: mkIsOn(tk), locked: mkLocked(tk) }))) === false) mkCollapsed.add(`gk:${k}`);
      }
    }
    // 실행 중에는 모두 접는다(끝나면 실행 전 접기 상태로).
    const collapsed = mkRunning ? new Set(items.map((i) => i.key)) : mkCollapsed;
    tree.setAttribute('aria-label', mkTabName(tab));
    renderTree(tree, items, { collapsed, rerender: renderMakeScreen, expandLabel: t('tree.expand'), collapseLabel: t('tree.collapse'), locked: mkRunning, look: 'vlike', col: tab === 'semantic' ? undefined : MAKE_COL });
    tipTruncatedNames(tree);
  } else tree.replaceChildren();
  if (tabMoved) $(`makeTab-${tab}`).focus();
  if (showResults) renderMakeResults();
  renderMakeFoot(showResults);
  if (activeTab === 'select' && selSub === 'make') renderSubHead();
  if (activeTab === 'select' && selSub === 'make' && !isMini) {
    // §4.3 "포커스"(B.16 D4 · D6) — 들어올 때 · 화면에 있는 채 포커스 요소가 사라질 때는 그 모습의 들어올 때 자리,
    // 트리가 생기면 첫 줄(그 사이 사용자가 옮겼으면 그대로).
    const firstRow = (): HTMLElement | null => (tree.hidden ? null : tree.querySelector<HTMLElement>('[data-tkey][tabindex="0"]')) ?? $(`makeTab-${tab}`);
    const a = document.activeElement;
    const lost = !mkFocusEnter && !!lastMkFocus && goneEl(lastMkFocus) && (!(a instanceof HTMLElement) || a === document.body || goneEl(a));
    if (mkFocusEnter || lost) {
      mkFocusEnter = false;
      const target = showResults ? $('btnMakeRun') : showTree ? firstRow() : emptyAction ? empty.querySelector<HTMLElement>('button') : $('makeOptLink'); // 읽는 중 · 추출 0개 = "만든 뒤" 첫 체크
      if (target && !goneEl(target)) { target.focus({ preventScroll: true }); mkFocusFrom = target; }
      mkFocusPending = !showTree && !showResults;
    } else if (mkFocusPending && showTree) {
      mkFocusPending = false;
      const moved = a instanceof HTMLElement && a !== document.body && a !== mkFocusFrom && !goneEl(a);
      if (!moved) firstRow()?.focus({ preventScroll: true });
    }
  }
}

function renderMakeResults(): void {
  const box = $('makeResults');
  box.replaceChildren();
  const top = document.createElement('div');
  top.className = 'tree-top';
  top.innerHTML = `<b style="color:var(--color-text-primary)">${escapeHtml(t('make.partialTitle'))}</b>`;
  box.appendChild(top);
  for (const r of mkResults ?? []) {
    const row = document.createElement('div');
    row.className = 'tr tr-head mk-res';
    const mark = document.createElement('span');
    mark.className = 'tr-car';
    mark.style.color = r.mark === 'ok' ? 'var(--color-state-success)' : r.mark === 'warn' ? 'var(--color-state-warning)' : 'var(--color-text-secondary)';
    mark.textContent = r.mark === 'ok' ? '✓' : r.mark === 'warn' ? '⚠' : '—';
    const nm = document.createElement('span');
    nm.className = `tr-name${r.mark === 'off' ? ' muted' : ''}`;
    nm.textContent = t(`wizard.step.${r.id}`);
    const tx = document.createElement('span');
    tx.className = 'tr-cnt';
    if (r.mark === 'warn') tx.style.color = 'var(--color-state-warning)';
    tx.textContent = r.text;
    if (r.tip) row.title = r.tip; // 텍스트 스타일 알림 목록(§4.3 "글꼴")
    row.append(mark, nm, tx);
    box.appendChild(row);
  }
  if (mkResultsCreated) {
    const n = document.createElement('div');
    n.className = 'make-more';
    n.textContent = t('make.partialKept');
    box.appendChild(n);
  }
}

function renderMakeFoot(showResults: boolean): void {
  const run = $('btnMakeRun');
  if (mkFootClose !== showResults) { mkFootClose = showResults; renderWaitLocks(); } // [닫기] ↔ 실행 버튼 — 쓰기 잠금을 다시 맞춘다
  const opts = $('makeOpts');
  opts.hidden = showResults;
  const dark = $('makeOptDark') as HTMLInputElement;
  $('makeDarkPaid').hidden = isPaid;
  if (!isPaid) dark.checked = false;
  for (const id of ['makeOptLink', 'makeOptRename', 'makeOptDark']) setLock($(id) as HTMLInputElement, mkRunning ? 'prereq' : id === 'makeOptDark' && !isPaid ? 'paid' : null, t('make.runLocked'));
  $('btnMakeCancel').hidden = !mkRunning;
  $('makeProg').hidden = !mkRunning;
  $('makeCount').hidden = mkRunning;
  run.hidden = mkRunning;
  syncTextOffNote(showResults);
  if (showResults) {
    run.textContent = t('common.close');
    setLock(run, null);
    $('makeCount').textContent = '';
    return;
  }
  if (mkRunning && mkProg) {
    const { steps, i, done } = mkProg;
    const cur = steps[i];
    $('makeProgText').innerHTML = `${escapeHtml(cur ? t(`make.run.${cur}`) : '')} <span class="muted">${escapeHtml(t('make.stepOf', { i: i + 1, n: steps.length }))}${done.length ? ' · ' + escapeHtml(done.map((d) => `${t(`wizard.step.${d}`)} ✓`).join(' ')) : ''}</span>`;
    ($('makeProgFill') as HTMLElement).style.width = `${Math.round((done.length / Math.max(1, steps.length)) * 100)}%`;
    return;
  }
  const gOn = mkGlobalsOn().length;
  const tsOn = mkTsOnList().length;
  const tsTail = tsOn ? t('make.countStyles', { t: tsOn }) : '';
  let count = '';
  // 무료 만들 수는 "Global {g}개"(Semantic은 만들지 않아 세지 않는다 — F4).
  if (gOn) count = mkPreview ? (isPaid ? t('make.countGR', { g: mkPreview.g, r: mkPreview.r }) : t('make.globalN', { g: mkPreview.g })) + (mkPreview.m ? t('create.sumManual', { n: mkPreview.m }) : '') : t(mkPreviewFailed ? 'make.countFail' : 'make.counting');
  // 읽는 중 · 큰 선택 안 읽음 · 선택 없음(!mkReady())이면 지난 만들 수 · 버튼 글을 쓰지 않는다(§4.3 "읽는 중" · B.16 B5).
  const ready = mkReady();
  $('makeCount').textContent = !ready ? '' : count ? count + tsTail : tsTail.replace(/^ · /, '');
  $('makeCount').title = $('makeCount').textContent ?? '';
  // 버튼 표(ia-v4 §2.9 "만들기 화면 버튼" 2–10 — 위에서부터 먼저 맞는 줄). g = 미리보기 created + updated, p = 켠 줄의 빈 자리 수 합 + t.
  const linkOn = ($('makeOptLink') as HTMLInputElement).checked;
  const g = mkPreview?.g ?? 0;
  const p = gOn && mkPreview && linkOn ? mkLinkPlaces() : 0;
  let label = t('make.run');
  let nothing = ''; // 8–10번의 잠금 사유(켠 스타일이 없을 때)
  if (!gOn) label = tsOn ? t('make.runStyles', { t: tsOn }) : t('make.run'); // 2 · 3
  else if (!mkPreview) label = t('make.run'); // 4
  else if (g >= 1) label = linkOn && p >= 1 ? t('make.runLinkN', { g, p }) : t('make.runN', { g }); // 5 · 6 · 7
  else if (linkOn && p >= 1) label = t('bind.linkN', { n: p }); // 8
  else if (tsOn) label = t('make.runStyles', { t: tsOn }); // 9 · 10 — 켠 스타일이 있으면 3번
  else nothing = linkOn ? t('make.nothing') : t('make.needLink'); // 9 · 10
  run.textContent = ready ? label : t('make.run');
  const conflict = mkTsOnList().map(mkTsConflict).find(Boolean);
  // 텍스트 스타일 이름 겹침 · 기준 없음 · 읽는 중 잠금은 이 표보다 먼저다.
  const mkBig = !mkRunning && mkFor !== baseKey() && !mkReading && bigUnread(); // 큰 선택 모습(renderMakeScreen 빈 상태와 같은 조건)
  const reason = !baseline ? t('status.noSelection') : !mkReady() ? (mkBig ? t('list.big') : t('v4.reading')) : !gOn && !tsOn ? t('make.needOn') : conflict === 'dup' ? t('make.tsDup') : conflict === 'exists' ? t('make.tsExists') : nothing;
  setLock(run, reason ? 'prereq' : null, reason);
}

/** 실행(§4.3 실행 순서) — 기준은 시작할 때 한 번 정한다, 다시 추출하지 않는다. */
async function runMake(): Promise<void> {
  if (mkRunning || wizardRunning) return;
  mkCommitEdit();
  renderMakeScreen();
  if ($('btnMakeRun').getAttribute('aria-disabled') === 'true') return;
  if (mkResults) { mkResults = null; showSelSub('home'); return; } // [닫기]
  const mkBase = baseline ? baseKey() : null; // 연결 뒤 메인 기억의 목록 기준(§4.1 결정 B)
  const mkMainsDone: string[] = []; // 연결 단계 mainsBound ∪ 텍스트 스타일 단계 mainsApplied
  const link = ($('makeOptLink') as HTMLInputElement).checked;
  const plan = { isPaid, globalsOn: mkGlobalsOn().length, stylesOn: mkTsOnList().length, link, rename: ($('makeOptRename') as HTMLInputElement).checked, dark: isPaid && ($('makeOptDark') as HTMLInputElement).checked };
  const steps = planMake(plan);
  if (!steps.length || !baseline) return;
  const ids = baseline.ids.slice();
  const toks = mkSendTokens();
  // 라이브러리 목록은 실행 시작 때 한 번 — 만들기 단계(쓰임에서 뺌, SC-D46)와 연결 단계(거름, B.35 ②)가 같은 목록을 쓴다(실행 중 쓰는 변수 결과가 바뀌어도)
  const libs = libDirectNow();
  // 고친 이름(mkTsNames)은 사용자가 지은 이름 — 크기 단계를 싣지 않는다(역할 변수 = 스타일 이름 전체, ia-v3 §2.12 12.12 N-D2).
  const styles = mkTsOnList().map((s) => {
    const name = mkTsName(s);
    if (name === s.name) return { ...s };
    const { step: _step, ...rest } = s;
    return { ...rest, name };
  });
  const base = Number(($('base') as HTMLInputElement).value) || 16;
  mkRunning = true;
  updateTodoLock();
  mkCancelReq = false;
  mkCancelNote = '';
  mkResults = null;
  mkProg = { steps, i: 0, done: [] };
  wizardRunning = true;
  opWizardStart();
  renderMakeScreen();
  const totals: MakeTotals = {};
  const results: { id: MakeStepId; mark: 'ok' | 'warn' | 'off'; text: string; tip?: string }[] = [];
  let stay = false;
  let stopped = false;
  let cancelAt = -1; // [취소]로 멈춘 자리 — 이 단계부터 돌지 않음(R9-D2 · B.16 B8)
  for (let i = 0; i < steps.length; i++) {
    const id = steps[i];
    if (mkCancelReq) { stopped = true; cancelAt = i; break; }
    mkProg = { steps, i, done: mkProg.done };
    renderMakeScreen();
    try {
      if (id === 'create') {
        const rid = mkNextReq();
        // 무료는 Global만(`globalOnly` — Semantic을 만들지 않는다, F4).
        const r = await wizardRequest({ type: 'CREATE_TOKENS', tokens: withoutLibGroups(toks, libs), base, reqId: rid, ...(isPaid ? {} : { globalOnly: true }), ...mkStatusOpt() }, ['CREATE_RESULT'], rid);
        totals.created = { g: r.created + r.updated, r: r.roles ?? 0, m: r.skippedManual ?? 0 };
        results.push({ id, mark: 'ok', text: t('wizard.seq.createDone', { created: r.created, updated: r.updated }) });
      } else if (id === 'dark') {
        const vars = await wizardRequest({ type: 'GET_VARIABLES' }, ['VARIABLES']);
        if (!hasDarkTarget(vars.vars)) results.push({ id, mark: 'ok', text: t('wizard.seq.darkNoTarget') });
        else {
          // 대상 · 모드는 플러그인이 정한다(ia-v3 13.7). 옛 구조면 옮기지 않고 ⚠로 멈춘다(옮기기는 다크 화면에서만).
          const r = await wizardRequest({ type: 'GENERATE_DARK_MODE' }, ['DARK_MODE_RESULT']);
          const keptPart = r.kept ? t('wizard.seq.darkKept', { n: r.kept }) : '';
          const scalePart = r.scaleAdded ? t('wizard.seq.darkScale', { g: r.scaleAdded }) : '';
          const tail = darkTailText(r); // B.154 DU-D9 — 날 색 · 건너뜀 꼬리
          if (r.error) { results.push({ id, mark: 'warn', text: r.error }); stay = true; }
          else if (r.needMigrate) { results.push({ id, mark: 'warn', text: t('wizard.seq.darkMigrate') }); stay = true; }
          else if (r.pickFirst) { results.push({ id, mark: 'warn', text: t('wizard.seq.darkPickFirst') }); stay = true; } // B.154 DU-D7
          else if (!r.targets) { results.push({ id, mark: 'warn', text: r.skipped ? t('dark.onlyUnknown', { s: r.skipped }) : t('wizard.seq.darkNothing') }); stay = true; }
          else if (!r.filled) results.push({ id, mark: 'ok', text: t('wizard.seq.darkUpToDate') + scalePart + keptPart + tail }); // 다 됨 줄의 다크 부분은 뺀다
          else {
            totals.darkFilled = r.filled;
            results.push({ id, mark: 'ok', text: t('wizard.seq.dark', { filled: r.filled }) + scalePart + (r.modeCreated ? t('wizard.seq.darkModeCreated') : '') + keptPart + tail });
          }
        }
      } else if (id === 'textStyles') {
        const rid = mkNextReq();
        // 결정 B(ia-v4 §4.3 B.61): 켠 Global 글자 줄이 없으면(Text Style만 직접 켬) 스타일은 값만 — 글자 변수를 만들지도 · 붙이지도 않는다.
        // 켠 속성만(B.100 TY-D1 · TY-D5): 켠 글자 줄 이름(varTokens — 잠긴 줄은 켬이 아님)과 글자 줄 이름 모두(rowTokens — noRow 세기).
        const vars = mkTypoOn()
          ? { varTokens: mkGlobalsOn().filter((tk) => mkKind(tk) === 'text').map((tk) => tk.name), rowTokens: mkTokens.filter((tk) => mkKind(tk) === 'text').map((tk) => tk.name) }
          : { noVars: true as const };
        const r = await wizardRequest({ type: 'CREATE_TEXT_STYLES', styles, reqId: rid, ...(link ? { applyTo: ids } : {}), ...vars }, ['TEXT_STYLES_RESULT'], rid);
        totals.styles = { s: r.created + r.updated, a: r.applied ?? 0, ...(r.missing.length ? { missing: r.missing } : {}), ...(r.notes?.length ? { notes: r.notes } : {}) };
        mkMainsDone.push(...(r.mainsApplied ?? []));
        results.push({ id, mark: 'ok', text: t('wizard.seq.textStyles', { created: r.created, updated: r.updated }) + (r.applied ? t('wizard.seq.textStylesLinked', { a: r.applied }) : '') + (r.missing.length ? t('wizard.seq.textStylesMissing', { k: r.missing.length }) : ''), ...(tsTip(r) ? { tip: tsTip(r) } : {}) });
      } else if (id === 'bind') {
        wizBindReq = ++bindReqSeq;
        wizBindPending = true;
        try {
          // ① 켠 줄의 값만 · ② 라이브러리와 같은 값 묶음은 뺌(ia-v4 §4.3 "B.35 뒤 연결 단계")
          const sendToks = mkSendTokens();
          const only = onlyItems(sendToks, libs);
          // 꺼진 줄(보내지 않은 추출 토큰)의 값 — 끈 값만 남은 0곳을 가린다(B.36). ②로 빼지 않는다.
          const off = onlyItems(mkTokens.filter((tk) => !sendToks.includes(tk)), []);
          // 켠 값이 없으면 변수 연결은 건너뛴다(④는 돈다) — 단 유료는 Global에서 바꿀 자리를 위해 빈 거름(`only: []` — 바꿀 자리만 지남)으로
          // 보내고, 바꾼 것이 없으면 보내지 않은 것과 같게 본다(ia-v4 §2.9a — SC-D54).
          const sent = only.length || isPaid
            ? await wizardRequest({ type: 'APPLY', preview: false, nodeIds: ids, reqId: wizBindReq, skipTextStyleNodes: true, only, ...(off.length ? { off } : {}) }, ['APPLY_RESULT'], wizBindReq)
            : null;
          const r = sent && (only.length || sent.bound > 0) ? sent : null;
          const n = r?.bound ?? 0;
          if (r) {
            totals.bound = r.bound;
            if (r.swapped) totals.swapped = r.swapped; // Global에서 바꾼 자리(ia-v4 §2.9a — 다 됨 글 나머지 맨 앞)
            mkMainsDone.push(...(r.mainsBound ?? []));
          }
          // ④ 기존 텍스트 스타일도 붙인다 — 실패해도 단계를 실패로 보지 않는다(변수 결과는 남김)
          let ts = 0;
          let tsFail = false;
          try {
            const pv = await wizardRequest({ type: 'PREVIEW_TEXT_STYLES', reqId: wizBindReq, nodeIds: ids }, ['TEXT_STYLES_PREVIEW'], wizBindReq);
            if (pv.rows.length) {
              const textStyles = pv.rows.map((row) => ({ styleId: row.styleId, nodeIds: row.nodeIds, ...(row.mainIds?.some(Boolean) ? { mainIds: row.mainIds } : {}) }));
              const ar = await wizardRequest({ type: 'APPLY_SELECTED', items: [], textStyles, reqId: wizBindReq }, ['APPLY_RESULT'], wizBindReq);
              ts = ar.textStylesApplied ?? 0;
              mkMainsDone.push(...(ar.mainsBound ?? []));
            }
          } catch {
            tsFail = true;
          }
          if (ts) totals.tsBound = ts;
          const reasons = r?.reasons ?? {};
          const tsTail = (ts ? t('wizard.seq.bindTs', { t: ts }) : '') + (tsFail ? t('wizard.seq.bindTsFail') : '');
          if (n) results.push({ id, mark: tsFail ? 'warn' : 'ok', text: t('wizard.seq.bindDone', { n }) + (r?.newRoles ? t('wizard.seq.bindRoles', { k: r.newRoles }) : '') + tsTail });
          else if (ts) results.push({ id, mark: tsFail ? 'warn' : 'ok', text: t('wizard.seq.bindTsOnly', { t: ts }) + (tsFail ? t('wizard.seq.bindTsFail') : '') });
          else if (!r) results.push({ id, mark: tsFail ? 'warn' : 'ok', text: t('wizard.seq.bindNoneOn') + (tsFail ? t('wizard.seq.bindTsFail') : '') });
          else {
            const noMatch = reasons['no-match'] ?? 0;
            const zero = !noMatch && (reasons['make-off'] ?? 0) > 0 ? 'wizard.seq.bindAllOff' : (reasons['already-bound'] ?? 0) > 0 && !noMatch ? 'wizard.seq.bindAllBound' : 'wizard.seq.bindNone';
            // 이미 모두 연결됨이면 할 일이 없었던 것 — 실패가 아니라 ✓, 결과도 "다 됨"(2026-11-19 사용자 결정, ia-v4 §4.3 "연결 0곳 사유")
            // 끈 값만 남았으면 사용자가 끈 것이라 ✓(2026-11-24, B.36)
            if ((zero === 'wizard.seq.bindAllBound' || zero === 'wizard.seq.bindAllOff') && !tsFail) results.push({ id, mark: 'ok', text: t(zero) });
            else {
              results.push({ id, mark: 'warn', text: t(zero) + (tsFail ? t('wizard.seq.bindTsFail') : '') });
              stay = true;
            }
          }
          if (tsFail) stay = true;
        } finally {
          wizBindPending = false;
        }
      } else if (id === 'rename') {
        const rid = mkNextReq();
        const r = await wizardRequest({ type: 'RENAME', apply: true, maxDepth: readMaxDepth(), nodeIds: ids, reqId: rid }, ['RENAME_RESULT'], rid);
        totals.renamed = r.changes.length;
        results.push({ id, mark: 'ok', text: t('wizard.seq.renameDone', { count: r.changes.length }) });
      }
      mkProg = { steps, i, done: [...mkProg.done, id] };
    } catch (e) {
      const fe = e instanceof PaidRequiredError ? { message: t('status.paid'), action: '' } : explainError(e instanceof Error ? e.message : String(e));
      results.push({ id, mark: 'warn', text: `${fe.message}${fe.action ? ` — ${fe.action}` : ''}` });
      stay = true;
      stopped = true;
      for (const rest of steps.slice(i + 1)) results.push({ id: rest, mark: 'off', text: t('wizard.seq.stoppedPrev') });
      break;
    }
  }
  const finishedSteps = mkProg?.done ?? [];
  rememberMainsBound(mkMainsDone, mkBase); // 만들기 실행이 끝남 — 다 됨 줄 글은 그대로(결정 B)
  mkRunning = false;
  updateTodoLock();
  if (!baseline) renderSelHome(); // B.146 NS-D3 — 상태 2면 링크 줄 모습으로(첫 화면이 보일 때만 그린다)
  mkProg = null;
  wizardRunning = false;
  opWizardEnd(stay ? 'fail' : stopped ? 'cancel' : 'ok');
  if (stopped && !stay) {
    // 취소됨 — 화면에 남고 경고 줄.
    const last = finishedSteps[finishedSteps.length - 1];
    mkCancelNote = last
      ? t('make.cancelledUpTo', { step: t(`wizard.step.${last}`) }) + ((): string => {
          // 괄호 안 — 만든 것이 없으면 만들기 부분을 뺀다(§2.9 "결과 문장")
          const done = [totals.created ? makeCreatedText(totals.created, isPaid) : '', totals.styles ? t('make.done.styles', { s: totals.styles.s }) : ''].filter(Boolean);
          return totals.created && done.length ? ` (${done.join(' · ')})` : '';
        })()
      : t('make.cancelled');
    renderMakeScreen();
    return;
  }
  if (stay) {
    // 끈 단계만 "껐음"(R8-D2 · B.16 B7), [취소]로 돌지 않은 켠 단계는 "취소해서 건너뜀"(R9-D2 · B.16 B8 — 결과 화면이 이김).
    for (const sid of userOffSteps(plan)) results.push({ id: sid, mark: 'off', text: t('make.stepOff') });
    if (cancelAt >= 0) for (const rest of steps.slice(cancelAt)) results.push({ id: rest, mark: 'off', text: t('make.stepCancelled') });
    results.sort((a, b) => MAKE_STEP_ORDER.indexOf(a.id) - MAKE_STEP_ORDER.indexOf(b.id));
    mkResults = results;
    mkResultsCreated = !!totals.created;
    if (!(activeTab === 'select' && selSub === 'make')) notify(t('make.partialStatus'), 'warning', { action: { label: t('common.view'), run: () => { showTab('select'); showSelSub('make'); } } });
    renderMakeScreen();
    if (activeTab === 'select' && selSub === 'make') $('btnMakeRun').focus();
    return;
  }
  // 다 됨 — 하위 화면을 첫 화면으로(탭은 바꾸지 않음) + 결과 Toast.
  const linkOff = !link;
  // 포커스는 todo-make 키의 버튼(§4.1b · B.117 VM-D6 — 다시 읽어 ✓가 되면 같은 버튼이 [변수 보기], 키 todo-make로 남음)
  if (selSub === 'make') { showSelSub('home'); if (activeTab === 'select') (baseline ? $('btnGoMake') : selFallbackFocus()).focus(); } // 상태 2는 할 일 줄이 숨음 — 카드 링크(NS-D5)
  const doneTip = makeDoneTip(totals); // missing → notes(§4.3 "알림 글" · B.16 B4)
  notify(makeDoneText(totals, { isPaid, linkOff }), 'success', { ...(doneTip ? { tip: doneTip } : {}), ...(linkOff ? { action: { label: t('wizard.toBind'), run: () => { showTab('select'); showSelSub('bind'); } } } : {}) });
}
$('btnMakeRun').addEventListener('click', () => void runMake());
$('btnMakeCancel').addEventListener('click', () => { mkCancelReq = true; send({ type: 'CANCEL' }); });
$('makeLicense').addEventListener('click', () => goToLicense());
$('makeSemLic').addEventListener('click', () => goToLicense());
/** 모두 켜기 · 끄기 — 고른 탭의 줄만(잠긴 줄은 그대로, §4.3 도구 줄). */
function mkSetAll(on: boolean): void {
  if (mkWant) mkWant.tab = false; // B.101 HS-D2
  if (mkTab === 'ts') { for (const s of mkTs) mkTsUser.set(tsSig(s), on); } // Text Style 탭 모두 켜기/끄기 = 모든 줄을 개별 선택으로
  else { for (const tk of mkTokens) if (!mkLocked(tk)) mkSetOn(tk.name, on); mkPreviewSoon(); }
  renderMakeScreen();
}
$('makeAllOn').addEventListener('click', () => { mkSetAll(true); $('makeAllOn').focus(); });
$('makeAllOff').addEventListener('click', () => { mkSetAll(false); $('makeAllOff').focus(); });
for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('#makeTabs [data-mtab]'))) {
  b.addEventListener('click', () => mkSelectTab(b.dataset.mtab as MkTab));
  b.addEventListener('keydown', (e) => {
    const vis = mkTabsVisible();
    const ni = nextTabIndex(e.key, vis.indexOf(b.dataset.mtab as MkTab), vis.length);
    if (ni < 0 || e.key === 'ArrowUp' || e.key === 'ArrowDown') return;
    e.preventDefault();
    mkSelectTab(vis[ni]);
  });
}
// ⓘ: 툴팁이 떠 있으면 Esc는 툴팁만 닫는다(하위 화면 돌아가기보다 먼저).
$('makeInfo').addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('uiTip').hidden) { e.preventDefault(); hideUiTip(); }
});
for (const id of ['makeOptLink', 'makeOptRename', 'makeOptDark']) $(id).addEventListener('change', () => renderMakeScreen());

/* ---------- 연결 화면(IA v4 §4.2): 종류 머리 · (변수, 종류) 줄 · 스위치 · 텍스트 스타일 줄 · [n곳 연결] ---------- */
/** 찾기 응답의 후보 그대로(만들 값 후보의 라이브러리 같은 값 포함 — ia-v4 §2.9c D5). 읽을 때는 `bindCands()`. */
let bindCandRaw: BindCandidate[] = [];
let bindCandsMemo: { raw: BindCandidate[]; libVars: unknown; usageMap: unknown; out: readonly BindCandidate[] } | null = null;
/**
 * 후보 목록 하나(ia-v4 §2.9c "UI" D5 — B.69): 받은 후보에서 라이브러리 같은 값인 만들 값 후보를 뺀 것. 카드 1 · 연결 화면 · [연결]이 모두 이것을 읽는다.
 * 라이브러리 목록(`libDirectNow` — `libVars` · `usageMap`)이 바뀌면 다시 거른다. 같은 입력이면 같은 배열(화면 기억이 다시 세지 않게).
 */
function bindCands(): readonly BindCandidate[] {
  const m = bindCandsMemo;
  if (m && m.raw === bindCandRaw && m.libVars === libVars && m.usageMap === usageMap) return m.out;
  const out = withoutLibSameCreates(bindCandRaw, libDirectNow());
  bindCandsMemo = { raw: bindCandRaw, libVars, usageMap, out };
  return out;
}
/** 켠 곳의 키 — 스위치는 (변수, 종류) 줄 단위라 한 줄의 키가 모두 들어 있거나 모두 빠져 있다. */
const bindChecked = new Set<string>();

/** 후보 고유 키 — 같은 곳 = 같은 레이어 · 같은 속성 · 같은 변수. */
const candKey = placeKey;

/** 찾은 결과가 있는가(연결 후보가 떠 있음). */
function hasBindPreview(): boolean {
  return bindCands().length > 0 || bindTsRows.length > 0;
}
/** 찾기를 마쳤는가(찾은 곳이 0이어도 참). */
let bindPreviewed = false;
/** 진행률이 보이는 찾기([읽기] · [다시 읽기]). 조용한 재계산은 아니다. */
let bindFinding = false;
/** (건너뜀 ▸) 펼침. */
let bindSkipsOpen = false;
/** 건너뜀 사유별 수(찾을 때 또는 연결 후 다시 확인). */
let bindSkipReasons: Record<string, number> = {};
/* 복귀 규칙 상태 */
let bindPreviewSel: string[] | null = null; // 찾기를 만든 기준
let bindLeftSince = false; // 찾은 뒤 창·탭을 떠났었다
let bindHereSel = false; // 이 화면이 만든 선택 직후
let bindLayerSelectPending = false; // 이 화면이 레이어 선택을 요청했다(다음 selfSelect가 그것)
let bindPreviewMini = false; // 최소화 중에 끝난 찾기
let bindSilentReq = 0;
/** 조용한 찾기가 같은 기준의 다시 계산인가 — 다르면 스위치 이어받기 알림을 띄우지 않는다. */
let bindSilentCarry = false;
/** 찾기 결과의 사유 × 종류(카드 1 숫자, IA v4 §4.1). */
let bindCounts: ReasonCounts | undefined;
/** 찾기 결과의 새로 만들 값 목록(값 단위 — 카드 1의 n · q, IA v4 §2.9 S2-P7). */
let bindMake: MakeItem[] = [];
/** 찾기 결과의 레이어 id → 종류(카드 p — 칠 자리의 용도 묶음은 레이어 종류를 따른다). */
let bindNodeTypes = new Map<string, string>();
/** 라이브러리 사용 여부(로컬 변수 0개일 때 ② 판정) — null = 아직 모름. */
let layerLibUse: boolean | null = null;
let layerLibReq = 0;
/** 텍스트 스타일 미리보기(§4.2) — 스타일 줄 · 사유(레이어 단위) · 끈 줄. */
type BindTsRow = { styleId: string; name: string; nodeIds: string[]; mainIds?: (string | null)[] };
/** 찾기가 함께 걸은 선택 밖 메인 컴포넌트 단위(APPLY_RESULT.mains — ia-v3 §2.11 11번). */
let bindMains: MainUnitInfo[] = [];
/** 연결 뒤 메인 기억(ia-v4 §4.1 "연결 뒤 메인 줄" — 결정 B): 그때의 목록 기준 + 붙인 메인 단위 id. */
let lastMainsBound: { base: string; ids: string[] } | null = null;
/** 메인 단위 수 — 후보의 mainId와 스타일 줄의 mainIds를 합친 서로 다른 단위 id. */
function mainUnitIds(cands: readonly BindCandidate[], rows: readonly BindTsRow[]): string[] {
  const out = new Set<string>();
  for (const c of cands) if (c.mainId) out.add(c.mainId);
  for (const r of rows) for (const m of r.mainIds ?? []) if (m) out.add(m);
  return [...out];
}
/** 메인 줄 툴팁 — "{이름} — {페이지}" 한 줄에 하나, 10개까지 + "외 {n}개". */
function mainsTip(ids: readonly string[]): string {
  const byId = new Map(bindMains.map((m) => [m.id, m]));
  const lines = ids.map((id) => byId.get(id)).filter((m): m is MainUnitInfo => !!m).map((m) => (m.page ? `${m.name} — ${m.page}` : m.name));
  return lines.slice(0, 10).join('\n') + (lines.length > 10 ? '\n' + t('v4.mainsMore', { n: lines.length - 10 }) : '');
}
/** 회색 메인 줄(카드 1 · 연결 화면 공통 글 · 툴팁). */
function mainsLineEl(ids: readonly string[]): HTMLElement {
  const sp = document.createElement('span');
  sp.textContent = t('v4.mainsLine', { c: ids.length });
  sp.title = mainsTip(ids);
  return sp;
}
let bindTsRows: BindTsRow[] = [];
/** 첫 화면 새 Text Style 줄의 u(B.101 HS-D4) — 미리보기 응답의 newKeys. 미리보기 오류 · 결과 지움이면 0(HS-D5). */
let bindNewKeys = 0;
const bindTsOff = new Set<string>();
let bindTsReq = 0;

/** 켠 스타일 줄의 글자 레이어 — 이 레이어의 글자 종류 자리는 변수 후보에서 뺀다(§4.2 "텍스트 스타일이 먼저다"). */
function tsOnNodes(): Set<string> {
  return new Set(bindTsRows.filter((r) => !bindTsOff.has(r.styleId)).flatMap((r) => r.nodeIds));
}
/** 스타일 후보가 있는 모든 글자 레이어(켬 · 끔 무관) — 카드 숫자용(스위치는 모두 켬). */
function tsAllNodes(): Set<string> {
  return new Set(bindTsRows.flatMap((r) => r.nodeIds));
}
/** 지금 보일 변수 후보 — 켠 스타일 줄 레이어의 글자 종류 자리를 뺀다. */
function effCandidates(): BindCandidate[] {
  const ts = tsOnNodes();
  const cands = bindCands();
  return ts.size ? cands.filter((c) => !(fieldKind(c.field) === 'text' && ts.has(c.nodeId))) : (cands as BindCandidate[]);
}
let bindRowsSrc: readonly BindCandidate[] | null = null;
let bindRowsSig = '';
let bindRowsAll: RowGroup[] = [];
/** (변수, 종류) 줄 — 후보 · 끈 스타일 줄이 바뀔 때만 다시 만든다. */
function bindRows(): RowGroup[] {
  const sig = [...bindTsOff].sort().join(',') + '|' + bindTsRows.length;
  if (bindRowsSrc !== bindCands() || sig !== bindRowsSig) {
    bindRowsAll = groupByVarKind(effCandidates());
    bindRowsSrc = bindCands();
    bindRowsSig = sig;
  }
  return bindRowsAll;
}
const rowOn = (g: RowGroup): boolean => g.keys.every((k) => bindChecked.has(k));
/** 켠 곳 수 — 켠 변수 줄의 곳 + 켠 스타일 줄의 레이어(§4.2 — 한 자리는 한 번만). */
function bindOnCount(): number {
  const eff = new Set(effCandidates().map(candKey));
  let n = 0;
  for (const k of bindChecked) if (eff.has(k)) n++;
  for (const r of bindTsRows) if (!bindTsOff.has(r.styleId)) n += r.nodeIds.length;
  return n;
}
/** 텍스트 스타일만 모습(§4.2 상태표 — 로컬 변수 0개일 때만, ia-v4 §2.9 S2-P9). 첫 화면 상태 5 · 6(`renderSelHome`)과 같은 판정(B.55). */
const bindTsOnly = (): boolean => localVarsZero();

/** 숫자 기억 — 같은 찾기 결과(배열 · 객체는 바꿀 때마다 새로 넣는다)면 다시 세지 않는다(한 번 그릴 때 여러 번 부름). */
/** 카드 1 · 연결 화면 숫자 — t = 텍스트 스타일 후보 레이어 수, p = 만들기를 실행하면 붙는 곳(§2.9 S2-P7). */
type BindCardCounts = CardCounts & { t: number; p: number; inst: number }; // inst = 인스턴스 안쪽 줄의 k(ia-v4 §4.1 B.102 IK-D3)
let bindCountsMemo: { src: readonly unknown[]; val: BindCardCounts } | null = null;
function bindCardCounts(): BindCardCounts {
  const src = [bindCands(), bindCounts, bindSkips, bindTsRows, bindMake, usageMap, libVars];
  if (bindCountsMemo && bindCountsMemo.src.every((x, i) => x === src[i])) return bindCountsMemo.val;
  const val = countBindCards();
  bindCountsMemo = { src, val };
  return val;
}
/**
 * 카드 1 · 연결 화면 공통 숫자(§4.1 · §2.9 S2-P7) — 텍스트 스타일 줄 반영.
 * m = 연결할 곳(자리) · n = 새로 만들 값(값 — 찾기 응답의 `make`, 글자 종류 없음) · q = 그 값들의 자리 · s = 손볼 곳 ·
 * p = (연결할 곳 가운데 글자 종류가 아닌 변수 자리 − 라이브러리 같은 값 묶음 − 추출이 토큰을 내지 않는 자리) + q + t.
 */
function countBindCards(): BindCardCounts {
  const ts = tsAllNodes();
  const libs = libDirectNow();
  const fields = bindCands().filter((c) => !(fieldKind(c.field) === 'text' && ts.has(c.nodeId))).map((c) => c.field);
  const c = cardCounts(fields, bindCounts, bindMake, libs);
  // 스타일 후보 레이어의 글자 종류 자리는 s에서도 뺀다(§4.1) — 사유 목록(bindSkips, 레이어 × 사유)으로 센다.
  let ds = 0;
  for (const s of bindSkips) {
    if (!ts.has(s.nodeId) || fieldKind(s.field) !== 'text') continue;
    if (FIX_SKIP_REASONS.includes(s.reason)) ds++;
  }
  const t = ts.size;
  const m = c.m + t;
  const byKind = [...c.byKind];
  if (t) byKind.push({ kind: 'textStyle' as SelKind, n: t });
  const p = linkPlacesForMake(bindCands(), (id) => bindNodeTypes.get(id), libs) + c.q + t;
  return { ...c, m, s: Math.max(0, c.s - ds), byKind, t, p, inst: instanceSkipCount(bindCounts) };
}

/** 타입 표시 — ● 색 · # 숫자 · T 글자. */
function typeMark(value: string): string {
  return isHexColor(value) ? '●' : /^-?\d/.test(value) ? '#' : 'T';
}
/** 값 칩 — 색은 견본 + #RRGGBB, 숫자는 숫자. */
function valueChip(value: string, alpha?: number): HTMLElement {
  const chip = document.createElement('span');
  chip.className = 'bv-chip bv-val';
  if (isHexColor(value)) {
    const sw = document.createElement('span');
    sw.className = 'bv-sw';
    sw.style.background = value;
    if (alpha != null && alpha < 1) sw.style.opacity = String(alpha);
    chip.append(sw, value.toUpperCase());
    // 반투명 색 — hex 뒤 회색 "8%"(ia-v3 §2.11 "반투명 색 토큰")
    if (alpha != null && alpha < 1) {
      const a = document.createElement('span');
      a.className = 'bv-alpha';
      a.textContent = alphaTail(alpha);
      chip.appendChild(a);
    }
  } else chip.textContent = value;
  return chip;
}
/** 변수 이름 칩(안 쓰는 변수 팝업 — ia-v4 §2.7 TR-D12, 그대로) — 종류 표시(● · # · T) + 이름(길면 말줄임 + 툴팁). */
function varChip(name: string, value: string): HTMLElement {
  const chip = document.createElement('span');
  chip.className = 'bv-chip bv-var';
  const mk = document.createElement('span');
  mk.className = 'bv-mark';
  mk.setAttribute('aria-hidden', 'true');
  mk.textContent = typeMark(value);
  const nm = document.createElement('span');
  nm.className = 'bv-name';
  nm.textContent = name;
  chip.append(mk, nm);
  return chip;
}

/* ---------- 트리 3화면 줄 부품(ia-v4 §2.7 "변수 목록 모양 — TR 뒤" · TR-D3–TR-D6) ---------- */
type TrType = 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';
/** 줄 앞 16 칸 — 색이면 동그라미(투명도가 100%가 아니면 바둑판 위 — TR-P4, 변수 탭 vr-sw와 같음), 아니면 종류 표시(V-D1).
 *  숫자 줄은 값 글(valueText)이 2글자 이하면 그 글(B.117 VM-D5), 아니면 hash. */
function trLead(type: TrType, hex?: string, alpha?: number, valueText?: string): HTMLElement {
  const l = document.createElement('span');
  l.setAttribute('aria-hidden', 'true');
  if (type === 'COLOR' && hex) {
    l.className = 'tr-lead vr-sw';
    paintSwatch(l, { kind: 'color', hex, ...(alpha != null && alpha < 1 ? { alpha } : {}) });
  } else {
    l.className = 'tr-lead vr-mk';
    if ((type === 'FLOAT' || type === 'COLOR') && valueMark(l, valueText)) return l;
    putTypeMark(l, type === 'COLOR' ? 'FLOAT' : type);
  }
  return l;
}
/** 색 아닌 줄의 종류 표시 — 숫자는 `hash` 아이콘(DS-3a S3-D11), 글자 · 참거짓은 글자(Aa · ✓). */
function putTypeMark(el: HTMLElement, type: 'FLOAT' | 'STRING' | 'BOOLEAN', size: 'sm' | 'md' = 'md'): void {
  if (type === 'FLOAT') { el.textContent = ''; el.dataset.mk = 'hash'; el.appendChild(icon('hash', size)); }
  else el.textContent = varTypeMark(type);
}
/** 숫자 견본 값 글(B.117 VM-D5) — 2글자 이하면 칸에 그 글을 넣고(.val) true, 아니면 false(부르는 쪽이 hash). */
function valueMark(el: HTMLElement, text?: string): boolean {
  if (text == null || text === '' || text.length > 2) return false;
  el.textContent = text;
  el.classList.add('val');
  return true;
}
/** 텍스트 스타일 줄 앞 "Aa"(.ts-aa — 칸 폭 16 그대로). */
function trLeadAa(): HTMLElement {
  const aa = document.createElement('span');
  aa.className = 'tr-lead ts-aa';
  aa.setAttribute('aria-hidden', 'true');
  aa.textContent = 'Aa';
  return aa;
}
/** 값 글로 가르는 타입(연결 후보에 타입이 없을 때 — TR-18): "#"로 시작하는 hex면 색, 아니면 숫자. */
const typeOfValue = (v: string): TrType => (isHexColor(v) ? 'COLOR' : 'FLOAT');
/** 왼쪽 글(TR-D5) — 폭은 renderTree가 칩 열로 정한다(`fill`이면 남는 폭 — 만들기 Semantic 탭, TR-D10). 잘리면 title(tipTruncatedNames). */
function trLeft(text: string, fill = false): HTMLElement {
  const s = document.createElement('span');
  s.className = `tr-lt${fill ? ' fill' : ''}`;
  s.textContent = text;
  return s;
}
/** 붙은 칩(TR-D3 · TR-D4) — 옅은 칸 "→ {전체 이름}"("→"는 aria-hidden) · 짙은 칸 값 글. 어느 쪽이든 null이면 그 칸 없음. */
function trChip(name: string | null, value: string | null): HTMLElement {
  const chip = document.createElement('span');
  chip.className = 'vchip';
  if (name != null) {
    const al = document.createElement('span');
    al.className = 'al';
    const ar = document.createElement('span');
    ar.setAttribute('aria-hidden', 'true');
    ar.textContent = '→ ';
    al.append(ar, name);
    chip.appendChild(al);
  }
  if (value != null) {
    const vl = document.createElement('span');
    vl.className = 'vl';
    vl.textContent = value;
    chip.appendChild(vl);
  }
  return chip;
}
/** 짙은 칸 값 글(V-D2) — 색 "#RRGGBB"(투명도가 100%가 아니면 " {p}%"), 그 밖은 그대로. */
const trValueText = (value: string, alpha?: number): string => (isHexColor(value) ? value.toUpperCase() + alphaTail(alpha) : value);
/** 말줄임된 글에만 툴팁(그리고 난 뒤 잰다) — 트리 왼쪽 글 · 옅은 칸(이름만) · 짙은 칸(TR-D11 · TR-P12 · TR-D17). 늘 툴팁인 글(data-tip-fixed)은 그대로. */
function tipTruncatedNames(root: HTMLElement): void {
  requestAnimationFrame(() => {
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('.tr-lt, .vchip .al, .vchip .vl'))) {
      if (el.dataset.tipFixed) continue;
      if (el.scrollWidth > el.clientWidth + 1) el.title = el.classList.contains('al') ? (el.lastChild?.textContent ?? '') : el.textContent ?? '';
      else el.removeAttribute('title');
    }
  });
}

/** 빈 상태 · 읽는 중(§4.2 상태표). */
function renderBindEmpty(): void {
  const box = $('bindEmpty');
  clearMount(box);
  let text = '';
  let action: [string, () => void] | null = null;
  const zero = bindZero();
  box.classList.toggle('done', zero);
  if (bindLinking) text = '';
  else if (!bindPreviewed) {
    // 결과 없음(§4.2 상태표) — 찾기 실패는 비움(오류 줄 · [다시 시도]), 취소 · 큰 선택은 목록 자리 글 + 링크 버튼, 그 밖은 찾는 중.
    const st = bindWaitState();
    if (st === 'failed' || bindFinding) text = '';
    else if (st === 'cancelled') { text = t('v4.readCancelled'); action = [t('v4.reread'), () => bindUserFind()]; }
    else if (st === 'big') { text = t('list.big'); action = [t('list.read'), () => bindUserFind()]; }
    else text = t('v4.reading');
  }
  // 모두 연결된 모습(§4.2 — B.140 SD-D5: 건너뛴 곳 모습은 없앰)
  else if (tsFailedHere()) text = ''; // 텍스트 스타일만 모습의 미리보기 실패 — 찾기 실패처럼 비움(B.73)
  else if (zero) text = skipListAny() ? t('v4.allLinked') : t('v4.allBound'); // 모두 연결된 모습 — 손볼 곳이 있으면 allLinked(카드 1과 같은 갈래 · B.140 SD-D5)
  else if (!hasBindPreview() || (bindTsOnly() && !bindTsRows.length)) {
    text = t('v4.nothingToLink');
    if (bindCardCounts().n > 0) action = [t('v4.makeArrow'), () => showMakeScreen()]; // 새로 만들 값이 있음(§2.9)
  }
  box.hidden = !text;
  if (!text) return;
  const d = document.createElement('div');
  d.className = 'be-text';
  d.textContent = text;
  box.appendChild(d);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'link link-btn ds-btn--link';
    b.textContent = action[0];
    b.addEventListener('click', action[1]);
    box.appendChild(b);
  }
}
/** 연결 화면 결과가 없을 때의 모습(§4.2 상태표) — 찾는 중(미룬 사용자 읽기 포함) · 찾기 실패 · 읽기 취소 · 큰 선택(끝까지 읽지 않은 큰 기준). */
function bindWaitState(): 'reading' | 'failed' | 'cancelled' | 'big' {
  if (bindFinding || selFindInFlight || bindVarPending || (!!baseline && selFindDeferUserFor === baseKey())) return 'reading';
  if (findFailedHere()) return 'failed';
  if (findCancelledHere()) return 'cancelled';
  if (bigUnread()) return 'big';
  return 'reading';
}
/** 목록 자리의 [읽기] · [다시 읽기](보일 때만). */
function bindEmptyBtn(): HTMLElement | null {
  const box = $('bindEmpty');
  return box.hidden ? null : box.querySelector<HTMLElement>('button');
}
/** 찾기를 마쳤고 연결할 곳(m) · 새로 만들 값(n)이 모두 0(텍스트 스타일만 모습 제외 — 후보 없는 글자 자리는 보지 않는다) — 모두 연결된 모습(§4.2 · §2.9, B.140 SD-D5). */
function bindZero(): boolean {
  return bindPreviewed && !bindLinking && !bindTsOnly() && !hasBindPreview() && bindCardCounts().n === 0;
}
/** 건너뛴 곳 목록의 줄(§4.2) — 손볼 곳 사유만(스타일 후보 글자 자리를 뺀 셈, `skipRowCounts` — SK-D1). 칩 · 목록 · 카드 1 소수 줄(B.140)이 함께 쓴다. */
function skipListRows(): ReturnType<typeof skipRowCounts> {
  return skipRowCounts(bindSkipReasons, bindSkips, tsAllNodes(), bindTsOnly());
}
function skipListAny(): boolean {
  return skipListRows().fix.length > 0;
}
/** 건너뛴 곳 칩(§4.2 SK-1) — 손볼 곳 줄이 있으면 "[손볼 곳 {s}곳 ▸]", 없으면 칩 없음. m = n = 0이면 칩 · 목록 없음(B.140 SD-D5). */
function renderBindBadges(): void {
  const any = skipListAny(); // 칩 조건 = 손볼 곳 줄이 있음(§4.2 "줄 수 = 칩 수와 같은 셈")
  // m = n = 0이면 모두 연결된 모습 — 칩 · 목록 없음(B.140 SD-D5 — 건너뛴 곳 모습은 없앰)
  const show = !bindLinking && bindPreviewed && any && !bindZero();
  $('bindBadges').hidden = !show;
  const skip = $('bindSkipToggle');
  skip.textContent = `${t('v4.fixPlacesChip', { s: bindCardCounts().s })} ${bindSkipsOpen ? '▾' : '▸'}`;
  skip.setAttribute('aria-expanded', String(show && bindSkipsOpen));
  $('bindSkips').hidden = !(show && bindSkipsOpen);
}

/** 연결 화면 그리기. */
function renderBindTree(): void {
  const tree = $('bindTree');
  const rows = bindTsOnly() ? [] : bindRows();
  const showList = bindPreviewed && !bindLinking && (rows.length > 0 || bindTsRows.length > 0);
  $('bindAllRow').hidden = !showList;
  // N 안내 줄(ia-v4 §4.2 B.79) — 「모두 켜기」 줄이 보이고 N 줄이 있으면(켬 · 끔 무관)
  $('bindNewNote').hidden = !(showList && rows.some((g) => g.newRoleOf != null));
  const items: TreeItem[] = [];
  if (showList) {
    for (const kind of [...SEL_KINDS, 'other' as const]) {
      const list = rows.filter((g) => g.kind === kind);
      if (!list.length) continue;
      const children: TreeItem[] = list.map((g) => {
        const on = rowOn(g);
        // [동그라미 · 종류 표시] "{e}곳" … [→ 변수 이름 | 값] [N 배지] … 스위치(ia-v4 §4.2 TR 뒤 — 종류는 붙을 변수 타입, TR-P19)
        const cells: HTMLElement[] = [trLead(g.resolvedType ?? typeOfValue(g.variableValue), g.variableValue, g.variableAlpha, trValueText(g.variableValue, g.variableAlpha)), trLeft(t('bind.count', { k: g.count })), trChip(g.variableName, trValueText(g.variableValue, g.variableAlpha))];
        if (g.newRoleOf != null) {
          // 새 역할(§2.12) — 연결할 때 Semantic에 만든다. 배지는 칩 뒤(TR-D9), 툴팁도 배지에(TR-P12).
          const badge = document.createElement('span');
          badge.className = 'bv-new ds-badge ds-badge--solid';
          badge.textContent = t('bind.newRole');
          badge.setAttribute('role', 'img');
          badge.setAttribute('aria-label', t('bind.newRoleAria'));
          badge.title = t('bind.newRoleTip', { global: g.newRoleOf });
          cells.push(badge);
        }
        return {
          key: g.rowKey,
          indent: 16,
          off: !on,
          cells,
          sw: { state: on, label: t('bind.switchAria', { name: g.variableName }), onToggle: () => { for (const k of g.keys) on ? bindChecked.delete(k) : bindChecked.add(k); renderBindTree(); } },
        };
      });
      const st = headState(list.map((g) => ({ on: rowOn(g) })));
      items.push({
        key: `kind:${kind}`, head: true, name: KIND_HEAD[kind], countText: t('tree.places', { n: list.reduce((a, g) => a + g.count, 0) }), indent: 0, children,
        sw: { state: st, label: t('tree.headAria', { name: KIND_HEAD[kind] }), onToggle: () => { const to = headToggleTarget(st); for (const g of list) for (const k of g.keys) to ? bindChecked.add(k) : bindChecked.delete(k); renderBindTree(); } },
      });
    }
    if (bindTsRows.length) {
      const tsToggle = (r: BindTsRow, on: boolean): void => {
        on ? bindTsOff.delete(r.styleId) : bindTsOff.add(r.styleId);
        // 스타일 줄을 끄면 그 레이어의 글자 변수 자리가 되살아난다 — 그 줄은 켜진 상태로(같은 줄의 스위치를 따른다).
        if (!on) for (const c of bindCandRaw) if (fieldKind(c.field) === 'text' && r.nodeIds.includes(c.nodeId)) bindChecked.add(candKey(c));
      };
      const children: TreeItem[] = bindTsRows.map((r) => {
        const on = !bindTsOff.has(r.styleId);
        // [Aa] "{e}곳" … [→ 스타일 이름](옅은 칸만 — TR-D14)
        return { key: `ts:${r.styleId}`, indent: 16, off: !on, cells: [trLeadAa(), trLeft(t('bind.count', { k: r.nodeIds.length })), trChip(r.name, null)], sw: { state: on, label: t('bind.switchAria', { name: r.name }), onToggle: () => { tsToggle(r, !on); renderBindTree(); } } };
      });
      const st = headState(bindTsRows.map((r) => ({ on: !bindTsOff.has(r.styleId) })));
      items.push({
        key: 'kind:textStyle', head: true, name: KIND_HEAD.textStyle, countText: t('tree.places', { n: bindTsRows.reduce((a, r) => a + r.nodeIds.length, 0) }), indent: 0, children,
        sw: { state: st, label: t('tree.headAria', { name: KIND_HEAD.textStyle }), onToggle: () => { const to = headToggleTarget(st); for (const r of bindTsRows) tsToggle(r, to); renderBindTree(); } },
      });
    }
    // 처음 모습(§2.7): 모두 펼침, 머리 스위치가 "모두 끔"인 머리는 접힘 — 화면에 들어와 처음 그릴 때만.
    if (bindTreeFresh) {
      bindTreeFresh = false;
      bindCollapsed.clear();
      for (const it of items) if (it.sw?.state === false) bindCollapsed.add(it.key);
    }
  }
  renderTree(tree, items, { collapsed: bindCollapsed, rerender: renderBindTree, expandLabel: t('tree.expand'), collapseLabel: t('tree.collapse'), look: 'vlike', col: BIND_COL });
  tipTruncatedNames(tree);
  renderBindChrome();
  bindFocusFirst();
}
/** 연결 화면 트리의 접힌 머리(그 화면에 있는 동안 기억). */
const bindCollapsed = new Set<string>();
/** 화면에 들어온 뒤 아직 트리를 그리지 않았다 — 처음 접기 규칙을 쓴다. */
let bindTreeFresh = true;
/** 줄은 그대로 두고 빈 상태 · 칩 · 버튼 · 머리만 맞춘다. */
function renderBindChrome(): void {
  if (!curSel) return;
  renderBindEmpty();
  renderBindBadges();
  updateBindApply();
  if (activeTab === 'select' && selSub === 'bind') renderSubHead();
  renderSelHome();
  restoreBindFocus();
}
/** 연결 화면에서 마지막으로 포커스를 받은 요소(다시 그릴 때의 포커스, §4.2). */
let lastBindFocus: HTMLElement | null = null;
document.querySelector('[data-apply-step="bind"]')?.addEventListener('focusin', (e) => {
  lastBindFocus = e.target instanceof HTMLElement ? e.target : null;
});
// 사용자가 포커스를 화면 밖 다른 요소로 옮기면 잊는다(지워져서 빠진 포커스만 되돌린다).
document.querySelector('[data-apply-step="bind"]')?.addEventListener('focusout', (e) => {
  const to = (e as FocusEvent).relatedTarget;
  if (to instanceof Node && !(e.currentTarget as HTMLElement).contains(to)) lastBindFocus = null;
});
const goneEl = (el: HTMLElement): boolean => !el.isConnected || el.closest('[hidden]') != null;
/** 다시 그려 포커스가 있던 요소가 지워졌거나 숨었으면(포커스가 body로 빠짐) 규칙대로 옮긴다(§4.2 "목록을 다시 그릴 때의 포커스"). */
function restoreBindFocus(): void {
  const was = lastBindFocus;
  if (!was || activeTab !== 'select' || selSub !== 'bind') return;
  const active = document.activeElement;
  if ((active && active !== document.body && !goneEl(active as HTMLElement)) || !goneEl(was)) return;
  lastBindFocus = null;
  const list = $('bindSkips');
  const sels = list.hidden ? [] : Array.from(list.querySelectorAll<HTMLElement>('.skip-sel'));
  const chip = $('bindSkipToggle');
  const chipOn = !chip.hidden && !$('bindBadges').hidden;
  const reason = was.classList.contains('skip-sel') ? was.dataset.reason : undefined;
  let to: HTMLElement | null;
  if (reason != null && sels.length) to = sels.find((b) => b.dataset.reason === reason) ?? sels[0];
  else if (tsFailedHere()) to = bindRetryBtn(); // 텍스트 스타일만 모습 실패 — 찾기 실패와 같게 [다시 시도](B.73)
  else if (bindZero()) to = null;
  else if (reason != null) to = chipOn ? chip : bindEmptyBtn(); // 칩이 없으면 후보 0의 [변수 만들기 →](보통 모습은 ←)
  else to = $('bindTree').querySelector<HTMLElement>('[data-tkey][tabindex="0"]') ?? bindEmptyBtn();
  (to ?? $('btnSubBack')).focus({ preventScroll: true });
}
$('bindSkipToggle').addEventListener('click', () => {
  bindSkipsOpen = !bindSkipsOpen;
  renderBindBadges();
});
// 모두 켜기 · 모두 끄기(§4.2) — 변수 줄과 스타일 줄 모두. 포커스는 누른 링크에 남는다.
function setAllBind(on: boolean): void {
  // 스타일 줄을 먼저 — 끄면 되살아나는 글자 자리까지 아래에서 함께 끈다.
  for (const r of bindTsRows) on ? bindTsOff.delete(r.styleId) : bindTsOff.add(r.styleId);
  for (const g of bindRows()) for (const k of g.keys) on ? bindChecked.add(k) : bindChecked.delete(k);
  renderBindTree();
}
$('bindAllOn').addEventListener('click', () => { setAllBind(true); $('bindAllOn').focus(); });
$('bindAllOff').addEventListener('click', () => { setAllBind(false); $('bindAllOff').focus(); });

/** [n곳 연결] 이름 · 잠금(§4.2). */
function updateBindApply(): void {
  if (!curSel) return;
  const confirm = $('btnApplyConfirm');
  const n = bindOnCount();
  $('btnApplyConfirmLabel').textContent = bindPreviewed && hasBindPreview() ? t('bind.linkN', { n }) : t('bind.link');
  $('bindFoot').hidden = !!bindLinking || bindZero(); // 건너뛴 곳 · 모두 연결된 모습은 연결할 곳이 0 — 버튼 줄 없음
  // 메인 컴포넌트 줄(§4.2) — 켠 줄의 자리가 든 서로 다른 메인 단위 수. 연결 중 · 찾는 중 · 후보 0 · 건너뛴 곳 · 모두 연결된 모습엔 없음.
  {
    const eff = bindTsOnly() ? [] : effCandidates();
    const ids = mainUnitIds(eff.filter((c) => bindChecked.has(candKey(c))), bindTsRows.filter((r) => !bindTsOff.has(r.styleId)));
    const box = $('bindMains');
    const show = !bindLinking && !bindFinding && bindPreviewed && hasBindPreview() && !bindZero() && ids.length > 0;
    box.hidden = !show;
    if (show) box.replaceChildren(mainsLineEl(ids));
    else box.replaceChildren();
  }
  if (!curSel.count && !baseline) setLock(confirm, 'prereq', t('status.noSelection'));
  else if (!bindPreviewed) { const st = bindWaitState(); setLock(confirm, 'prereq', st === 'big' ? t('list.big') : st === 'cancelled' ? t('v4.readCancelled') : st === 'failed' ? t('bind.findFailedLock') : t('v4.reading')); }
  else if (tsFailedHere()) setLock(confirm, 'prereq', t('mkc.readFailed')); // B.73
  else if (!hasBindPreview()) setLock(confirm, 'prereq', t('bind.nothing'));
  else if (!n) setLock(confirm, 'prereq', t('bind.needOn'));
  else setLock(confirm, null);
}

/** 찾은 결과를 지운다(기준 변경 · 취소) — "읽는 중"으로. */
function clearBindPreview(): void {
  bindPreviewSel = null;
  selFindFor = null; // 결과 있음 = bindPreviewed && selFindFor === 기준 — 함께 지운다(B.16)
  bindHereSel = false;
  bindPreviewed = false;
  bindCandRaw = [];
  bindMake = [];
  bindSkips = [];
  bindSkipLayers = {};
  bindSkipReasons = {};
  bindSkipsOpen = false;
  bindTsRows = [];
  bindNewKeys = 0;
  bindMains = [];
  bindVarPending = false;
  bindTsPending = false;
  clearMount($('bindSkips'));
  bindChecked.clear();
  renderBindTree();
}

/** UX3: 스킵 사유 키 → 한글 라벨. */
/**
 * 사유별 레이어(미리보기 dry-run에서만 채워짐). 숫자만 있으면 원인 레이어를 찾을 길이 없어,
 * 사유 칩을 눌러 캔버스에서 선택할 수 있게 보관한다.
 */
let bindSkips: BindSkip[] = [];
/** 사유별 건너뛴 레이어 수(상한 전) — 손볼 곳 [선택 ›]의 잘림 꼬리를 정한다(§4.2). */
let bindSkipLayers: Record<string, number> = {};

/** 건너뛴 곳 목록(§4.2 SK-1) — 칩을 펼치면 보인다(B.140 — 건너뛴 곳 모습은 없앰). 묶음 하나 "손볼 수 있는 곳" · 줄 "{사유} {n}곳" + 설명.
    레이어 목록이 있는 줄만 [선택 ›](누르면 캔버스 선택). 그대로 둬도 되는 곳 사유는 보이지 않는다(SK-D1). */
function renderSkipReasons(reasons: Record<string, number>): void {
  bindSkipReasons = { ...reasons };
  const box = $('bindSkips');
  clearMount(box);
  // 줄 하나 = 사유 하나(§4.2 건너뛴 곳 목록): 첫 줄 = 이름 · 수 · [선택 ›], 둘째 줄 = 설명.
  const row = (label: string, count: string, help: string, items: readonly SkipItem[], key: string): HTMLElement => {
    const ids = [...new Set(items.map((x) => x.nodeId))];
    const r = document.createElement('div');
    r.className = 'skip-row';
    const line = document.createElement('div');
    line.className = 'skip-line';
    const nm = document.createElement('span');
    nm.className = 'skip-name';
    nm.textContent = label;
    const n = document.createElement('span');
    n.className = 'skip-n';
    n.textContent = count;
    const grow = document.createElement('span');
    grow.className = 'grow';
    line.append(nm, n, grow);
    r.appendChild(line);
    if (ids.length) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'link link-btn skip-sel ds-btn--link';
      btn.dataset.reason = key; // 다시 그린 뒤 같은 줄로 포커스를 돌려줄 열쇠(§4.2)
      btn.textContent = t('bind.skipSelectBtn');
      const names = items.slice(0, 5).map((x) => x.name).join(', ');
      // 잘림 꼬리는 그 사유의 실어 온 레이어가 상한 전 수(skipLayers)보다 적을 때만(§4.2)
      const got = new Set(bindSkips.filter((x) => x.reason === key).map((x) => x.nodeId)).size;
      const capNote = got < (bindSkipLayers[key] ?? 0) ? t('bind.skipCappedTip', { shown: ids.length }) : '';
      btn.title = t(ids.length > 5 ? 'bind.skipChipTipMore' : 'bind.skipChipTip', { count: ids.length, names }) + capNote;
      btn.addEventListener('click', () => {
        bindLayerSelectPending = true;
        selectNodes(ids, 'applyStatus');
        setStatus('applyStatus', t('bind.skipSelected', { reason: t('reason.' + key), n: ids.length }), '');
      });
      line.appendChild(btn);
    }
    if (help) {
      const h = document.createElement('div');
      h.className = 'skip-help';
      h.textContent = help;
      r.appendChild(h);
    }
    return r;
  };
  const { fix } = skipListRows(); // 칩 · 모습과 같은 셈(§4.2 "줄 수 = 칩 수와 같은 셈")
  if (!fix.length) return;
  const h = document.createElement('div');
  h.className = 'skip-head';
  h.textContent = t('v4.skipFixHead');
  box.appendChild(h);
  for (const r of fix) box.appendChild(row(t('reason.' + r.key), t('bind.count', { k: r.n }), t('reasonHelp.' + r.key), r.items, r.key));
  // 목록 맨 끝 줄은 아래 구분선을 뺀다(카드 아래 선과 두 줄 — TR-P14 · TR-P23)
  box.lastElementChild?.classList.add('skip-nb');
}


/* ---------- UX6: 진행률 바 ---------- */
/** 진행 줄을 연다. cancellable=false면 [취소]를 숨긴다 — 연결(APPLY_SELECTED)은 취소를 보지 않는다(§4.6 · 2026-11-04 결정 2). */
function showApplyProgress(label: string, cancellable = true): void {
  $('applyProgress').style.display = '';
  ($('applyBarFill') as HTMLElement).style.width = '0%';
  $('applyProgressText').textContent = label;
  $('btnApplyCancel').hidden = !cancellable;
}
function updateApplyProgress(done: number, total: number): void {
  $('applyProgress').style.display = '';
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  ($('applyBarFill') as HTMLElement).style.width = `${pct}%`;
  $('applyProgressText').textContent = total > 0 ? t('bind.progressOf', { done, total, pct }) : t('bind.progressCount', { done });
}
/** 연결 진행(PROGRESS op: 'link') — "연결 중… {done} / {total}", 막대는 done/total. */
function updateLinkProgress(done: number, total: number): void {
  $('applyProgress').style.display = '';
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  ($('applyBarFill') as HTMLElement).style.width = `${pct}%`;
  $('applyProgressText').textContent = t('bind.linkingOf', { done, total });
}
function hideApplyProgress(): void {
  $('applyProgress').style.display = 'none';
  bindFinding = false;
  if (curSel) renderBindChrome(); // 찾는 중 표시를 거둔다
}

function setStatus(id: string, text: string, cls: 'ok' | 'warn' | 'info' | '', tip?: string): void {
  const el = $(id);
  dropErrorBox(el); // 오류 상자가 사라진다 — C-D14로 뗀 주 버튼을 되돌린다(ia-v4 §4.3a-2 "상자가 사라지는 때")
  el.textContent = text;
  el.className = `status ${cls}`;
  // 툴팁은 쓸 때마다 새로 — 옛 목록 · 라이선스 원문 사유(noteTip, 부른 쪽이 뒤에 단다)가 다음 문구에 남지 않게.
  if (tip) el.title = tip;
  else el.removeAttribute('title');
}

function escapeHtml(s: string): string {
  // B.142 SE-D3 — 따옴표도 바꾼다(속성 안에 들어가도 안전하게).
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

/* ---------- 캐논 패턴: 카드 접기(아코디언) + 주 버튼 타이틀 줄 이동 ---------- */
/**
 * sticky 오프셋 동기화 — 탭 바·선택 바의 '실제' 높이를 CSS 변수로 넘긴다.
 * 카드 헤더(주 버튼 포함)가 그 아래에 정확히 붙어야 가려지지 않는다. 폭이 좁아져 선택 바가
 * 두 줄이 되거나 창을 리사이즈해도 따라간다(하드코딩 41px/71px은 그 경우 어긋남).
 */
function syncStickyOffsets(): void {
  const tabs = document.querySelector<HTMLElement>('.tabs');
  if (!tabs) return;
  const tabsH = Math.round(tabs.getBoundingClientRect().height);
  const root = document.documentElement;
  // 선택 표시줄은 없앴다(§4.1) — 탭 바 바로 아래부터 탭 내용이다.
  const headTop = tabsH;
  root.style.setProperty('--tabs-h', `${tabsH}px`);
  root.style.setProperty('--head-top', `${headTop}px`);
  // 변수 목록(결정 B): 사이드바·오른쪽 목록 머리는 머리줄 바로 아래에 고정(§4.4).
  const lh = document.getElementById('listHead');
  if (lh && lh.offsetParent) root.style.setProperty('--side-top', `${headTop + Math.round(lh.getBoundingClientRect().height)}px`);
}

/** 모든 .step 카드를 접이식으로 + 주 버튼을 타이틀 줄로. 노드 이동이라 id/리스너 보존, 멱등. */
function applyCardChrome(): void {
  document.querySelectorAll<HTMLElement>('.step').forEach((card) => {
    const h2 = card.querySelector('h2');
    if (!h2 || card.querySelector('.step-head')) return; // 멱등
    const head = document.createElement('div');
    head.className = 'step-head';
    const body = document.createElement('div');
    body.className = 'step-body';
    while (h2.nextSibling) body.appendChild(h2.nextSibling); // h2 이후 형제를 body로
    card.insertBefore(head, h2);
    // 캐논 순서: chevron(왼쪽) · 타이틀 · 주 버튼(오른쪽)
    const chev = document.createElement('span');
    chev.className = 'chev';
    chev.textContent = '›';
    head.appendChild(chev);
    head.appendChild(h2);
    card.appendChild(body);
    head.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return; // 버튼 클릭은 토글 제외
      card.classList.toggle('collapsed');
    });
  });
}

/** 커스텀 툴팁(data-tip) — fixed #uiTip을 패널 안으로 클램프한다.
 *  버튼 ::after는 줄바꿈·가장자리에서 잘리고 가로 스크롤을 만든다. */

const TIP_PAD = 8;

function hideUiTip(): void {
  const tip = $('uiTip');
  tip.classList.remove('show');
  tip.hidden = true;
  tip.textContent = '';
}

function placeUiTip(anchor: HTMLElement, text: string): void {
  const tip = $('uiTip');
  tip.textContent = text;
  tip.hidden = false;
  tip.classList.remove('show'); // 측정만 — 아직 안 보이게
  tip.style.left = '0px';
  tip.style.top = '0px';
  const rect = anchor.getBoundingClientRect();
  const tw = tip.offsetWidth;
  const th = tip.offsetHeight;
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  let left = rect.left + (rect.width - tw) / 2;
  left = Math.max(TIP_PAD, Math.min(left, vw - tw - TIP_PAD));
  let top = rect.bottom + 6;
  if (top + th > vh - TIP_PAD) top = rect.top - th - 6;
  top = Math.max(TIP_PAD, Math.min(top, vh - th - TIP_PAD));
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;
  tip.classList.add('show');
}

function applyButtonTips(): void {
  document.querySelectorAll<HTMLElement>('[data-tip]').forEach((el) => {
    const show = () => {
      const text = el.getAttribute('data-tip');
      if (text) placeUiTip(el, text);
    };
    el.addEventListener('mouseenter', show);
    el.addEventListener('focus', show);
    el.addEventListener('mouseleave', hideUiTip);
    el.addEventListener('blur', hideUiTip);
  });
  window.addEventListener('scroll', hideUiTip, true);
}

/** 정적 HTML 라벨 외부화: [data-i18n]=textContent, [data-i18n-html]=innerHTML(신뢰된 자체 문자열).
 *  텍스트 전용 요소는 data-i18n, <b>/<code> 등 마크업이 있으면 data-i18n-html을 쓴다.
 *  뱃지 span(예: …Lock)이 함께 있는 요소는 텍스트만 <span data-i18n>로 감싸 뱃지를 보존한다.
 *  `<option>`도 textContent라 data-i18n으로 족하다 — value는 코드가 읽는 키라 건드리지 않는다.
 *  보이는 문자열이 속성인 것(title 툴팁·placeholder·aria-label·커스텀 툴팁 data-tip)은
 *  data-i18n-title/-placeholder/-aria-label/-tip으로 같은 표를 쓴다. */
function applyStaticI18n(root: ParentNode = document): void {
  // 정의된 키만 덮어쓴다 — 오타/누락 키에서 t()가 키 문자열을 반환해 HTML 원문을 파괴하지 않도록.
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n as string;
    if (hasString(key)) el.textContent = t(key);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    const key = el.dataset.i18nHtml as string;
    if (hasString(key)) el.innerHTML = t(key);
  });
  // [data-i18n-X] → 속성 Y. 짝(Y)은 같은 태그의 인라인 폴백이다(verify-i18n의 ATTR_FORMS와 같은 표).
  for (const [form, attr] of [
    ['title', 'title'],
    ['placeholder', 'placeholder'],
    ['aria-label', 'aria-label'],
    ['tip', 'data-tip'], // 커스텀 툴팁(applyButtonTips가 호버 때 읽는다)
  ] as const) {
    root.querySelectorAll<HTMLElement>(`[data-i18n-${form}]`).forEach((el) => {
      const key = el.getAttribute(`data-i18n-${form}`) as string;
      if (hasString(key)) el.setAttribute(attr, t(key));
    });
  }
}

/* ---------- 결과 알림 — Toast 하나(ia-v4 §4.1b "결과 알림" — DS-3b, S3-D7 · S3-D14–S3-D17) ----------
   Toast을 없애고 결과 · 실패 · 잠금 사유를 Toast로. 한 번에 하나. tone · 동작 · 툴팁은 §4.1b "부르는 곳 37곳" 표.
   동작이 있으면 남고(누르거나 닫거나 다른 조작까지), 없으면 4초. */
interface StatusAction { label: string; run: () => void }
type NotifyTone = 'success' | 'error' | 'warning' | 'info';
function notify(text: string, tone: NotifyTone, o: { action?: StatusAction; tip?: string } = {}): void {
  toast({
    tone,
    text,
    ...(o.tip ? { tip: o.tip } : {}),
    closeLabel: t('common.close'),
    ...(o.action ? { action: { label: o.action.label, onClick: o.action.run } } : {}),
    fallbackFocus: () => document.querySelector<HTMLElement>('.tab-section.active[role="tabpanel"]'),
    onChange: () => judgeToastSpace(),
  });
}
/** 창 바닥에 고정된 줄 — 하위 화면(연결 · 이름 정리 `.sub-foot` · 만들기 `.make-foot`) · 변수 탭 하단 [＋ 변수 만들기](V-F2). */
const FOOT_IDS = ['bindFoot', 'renameFoot', 'makeFoot', 'varCreateFoot', 'varEmptyFoot', 'paletteFoot', 'darkFoot', 'tsFoot', 'stvFoot', 'mgFoot', 'avFoot'];
/** Toast가 피해 뜨는 줄 — 위 줄들 + 컴포넌트 만들기 아래 줄(generator.md — 본문 여백은 screen.ts가 따로 잼, 2026-12-21 검수: Toast가 [만들기]를 가림). */
const TOAST_FOOT_IDS = [...FOOT_IDS, 'cgFoot1', 'cgFoot2', 'cgFoot7', 'cgFoot8'];
/** 지금 화면의 보이는 아래 고정 줄. */
function visibleFoot(ids: readonly string[] = FOOT_IDS): HTMLElement | null {
  for (const id of ids) { const f = $(id); if (f.getClientRects().length && f.getBoundingClientRect().height > 0) return f; } // 창에 고정된 줄은 offsetParent가 늘 null — 크기로 본다
  return null;
}
const cssPx = (name: string): number => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
/** 변수 목록 표 상자(ia-v4 §4.6 B.98 VB-D5). */
const varMain = (): HTMLElement => document.querySelector<HTMLElement>('#varList .vl-main')!;
const varListShown = (): boolean => $('varList').getClientRects().length > 0;
/** 변수 목록이 보이는 동안 페이지는 스크롤하지 않는다(B.98 VB-D5) — body.vl-box(본문 아래 여백 0) · 상자 위 끝 --vl-top을 잰다. 보이면 true. */
function syncVarBox(): boolean {
  const on = varListShown();
  document.body.classList.toggle('vl-box', on);
  if (on) {
    const split = document.querySelector<HTMLElement>('#varList .vl-split');
    if (split) {
      const top = `${Math.round(split.getBoundingClientRect().top + window.scrollY) + split.clientTop}px`; // 위 1px 선 바로 아래(560 창 92)
      if (document.documentElement.style.getPropertyValue('--vl-top') !== top) document.documentElement.style.setProperty('--vl-top', top);
    }
  }
  return on;
}
/** 가리지 않게 비우는 자리(§4.1b "자리") — Toast를 띄우거나 닫을 때 · 탭이나 하위 화면이 바뀔 때 · 변수 목록 표시가 바뀔 때 판정한다. */
function judgeToastSpace(): void {
  const st = document.documentElement.style;
  const root = currentToast()?.root;
  const box = syncVarBox();
  for (const v of ['--toast-space-body', '--toast-space-side', '--toast-space-main']) st.setProperty(v, '0px');
  if (root && root.isConnected) {
    const h = root.offsetHeight + cssPx('--space-3');
    if (box) {
      // 변수 목록(B.98 VB-D4): 페이지 아래 여백은 쓰지 않는다(페이지 스크롤이 생김). 사이드바는 상자 높이를 그대로 두고 안쪽 아래 여백 h + 하단 줄 40,
      // 표 상자는 안쪽 아래 여백 h — 끝까지 내리면 마지막 항목 · 마지막 표 줄이 Toast 위로 온다.
      st.setProperty('--toast-space-side', `${h + Math.round($('varCreateFoot').getBoundingClientRect().height)}px`);
      st.setProperty('--toast-space-main', `${h}px`);
    } else {
      // 아래 고정 줄은 창 바닥에 고정이라(S3-D10) 줄이 있어도 없어도 본문 아래 여백만 늘린다 — 줄은 움직이지 않는다.
      st.setProperty('--toast-space-body', `${h}px`);
    }
  }
  placeToast();
  syncFootShadow(); // 표 상자 아래 여백이 바뀌어도 상자 · 본문 크기는 그대로라 크기 감시가 부르지 않는다(B.98 VB-D5 그림자)
}
/** 아래 띄움(--toast-bottom) — 보이는 아래 고정 줄이 Toast 자리와 겹치면 그 줄의 실제 위 끝 + space-3, 아니면 space-3. 스크롤 · 크기 바뀜 때도. */
function placeToast(): void {
  const st = document.documentElement.style;
  const root = currentToast()?.root;
  const s3 = cssPx('--space-3');
  const foot = root ? visibleFoot(TOAST_FOOT_IDS) : null;
  const base = s3 + cssPx('--app-bar-h'); // 하단 띠(B.135 PL-D10) 위
  let bottom = base;
  if (root && foot) {
    const r = foot.getBoundingClientRect();
    if (r.bottom > window.innerHeight - (root.offsetHeight + s3 + base)) bottom = Math.max(base, window.innerHeight - r.top + s3);
  }
  st.setProperty('--toast-bottom', `${Math.round(bottom)}px`);
}
window.addEventListener('scroll', placeToast, { passive: true });
window.addEventListener('resize', placeToast);
new ResizeObserver(placeToast).observe(document.body);
// 동작이 있는 Toast를 지우는 조작: 클릭, 실행 · 글자 입력, 탭 전환(클릭). 지우지 않는 조작: 포커스 이동(Tab · 화살표),
// 포인터 이동 · hover, 스크롤, 캔버스 선택 변경(지우는 코드 없음), Toast 안의 조작, [—] 최소화 · 펼치기(§4.1b "남는 시간").
function dismissStickyOnAction(e: Event): void {
  const cur = currentToast();
  if (!cur || !cur.sticky) return;
  const target = e.target as HTMLElement | null;
  if (target && target.closest('#toastHost, #btnMinimize, #btnExpand')) return;
  if (e.type === 'keydown') {
    const k = (e as KeyboardEvent).key;
    if (k === 'Tab' || k.startsWith('Arrow') || k === 'Shift' || k === 'Home' || k === 'End' || k === 'PageUp' || k === 'PageDown' || k === 'Escape') return;
    // ⌘ · Ctrl · Alt(조합 키 시작 · 창 전환)은 조작이 아니다 — 남는 알림을 지우지 않는다(#110 검토 ⑤).
    const ke = e as KeyboardEvent;
    if (k === 'Control' || k === 'Meta' || k === 'Alt' || k === 'AltGraph') return;
    // 조합 키와 함께여도 조작인 것: Enter(⌘ · Ctrl+Enter 실행) · Option · AltGr로 친 글자(AltGr은 Ctrl+Alt로 온다).
    const altText = k.length === 1 && ke.altKey && !ke.metaKey;
    if (k !== 'Enter' && !altText && (ke.ctrlKey || ke.metaKey || ke.altKey)) return;
  }
  cur.close();
}
document.addEventListener('pointerdown', dismissStickyOnAction, true);
document.addEventListener('keydown', dismissStickyOnAction, true);

/** 유료 잠금 사유(§2.3) — [라이선스 →]는 설정 › 라이선스 키 입력칸으로. */
function showPaidReason(): void {
  notify(t('status.paid'), 'warning', { action: { label: t('status.paidAction'), run: goToLicense } });
}
function goToLicense(): void {
  showTab('settings');
  // 포커스는 바로 준다 — 누른 [라이선스 →]가 상태 줄과 함께 사라져 포커스가 body로 떨어진 채
  // 한 프레임을 기다리지 않게(키보드 사용자는 그 사이 입력을 잃는다). 스크롤은 하지 않는다(preventScroll).
  ($('licenseKey') as HTMLInputElement).focus({ preventScroll: true });
  // 스크롤만 다음 프레임에 — showTab이 rAF로 탭의 지난 스크롤 위치를 되돌리므로 그 뒤에 와야 한다.
  requestAnimationFrame(() => $('licenseKey').scrollIntoView({ block: 'center' }));
}

/* ---------- 잠금(§2.3) — aria-disabled: 포커스는 받고, 누르면 동작 대신 사유 ---------- */
type LockReason = 'paid' | 'prereq';
/**
 * 버튼·체크박스 잠금. reason이 null이면 푼다. prereqMsg는 전제 미충족 사유(Toast 문구).
 * 그 화면의 사유(base)는 따로 기억하고, 대기 사유(setWait — 연결 중 · 다른 쓰기 작업 중)와 합쳐 건다.
 * 순서: 유료 → 대기 → 전제(§2 원칙 3 · §4.6 버튼 절).
 */
function setLock(el: HTMLElement, reason: LockReason | null, prereqMsg = ''): void {
  if (reason) {
    el.dataset.baseLock = reason;
    if (reason === 'prereq') el.dataset.baseLockMsg = prereqMsg;
    else delete el.dataset.baseLockMsg;
  } else {
    delete el.dataset.baseLock;
    delete el.dataset.baseLockMsg;
  }
  applyLock(el);
}
function applyLock(el: HTMLElement): void {
  const base = el.dataset.baseLock as LockReason | undefined;
  const wait = el.dataset.wait;
  const reason: LockReason | undefined = base === 'paid' ? 'paid' : wait ? 'prereq' : base;
  if (reason) {
    el.setAttribute('aria-disabled', 'true');
    el.dataset.lock = reason;
    if (reason === 'prereq') el.dataset.lockMsg = wait || el.dataset.baseLockMsg || '';
    else delete el.dataset.lockMsg;
  } else {
    el.removeAttribute('aria-disabled');
    delete el.dataset.lock;
    delete el.dataset.lockMsg;
  }
}
/**
 * 대기 잠금(§4.6 "연결 중의 다른 일") — msg가 있으면 걸고 툴팁 뒤에 " · {msg}"를 붙인다. null이면 푼다.
 * target이 있으면 누를 때 사유를 그 카드 상태 줄에, 없으면 Toast에 띄운다.
 */
function setWait(el: HTMLElement, msg: string | null, target = ''): void {
  const attr = el.hasAttribute('data-tip') ? 'data-tip' : 'title';
  let tip = el.getAttribute(attr) ?? '';
  const prevTail = el.dataset.waitTail ?? '';
  if (prevTail && tip.endsWith(prevTail)) tip = tip.slice(0, tip.length - prevTail.length);
  if (msg) {
    const tail = tip ? ` · ${msg}` : msg;
    el.setAttribute(attr, tip + tail);
    el.dataset.waitTail = tail;
    el.dataset.wait = msg;
    if (target) el.dataset.waitTarget = target;
    else delete el.dataset.waitTarget;
  } else {
    if (prevTail) {
      if (tip) el.setAttribute(attr, tip);
      else el.removeAttribute(attr);
    }
    delete el.dataset.waitTail;
    delete el.dataset.wait;
    delete el.dataset.waitTarget;
  }
  applyLock(el);
}
function isLocked(el: HTMLElement): boolean {
  return el.getAttribute('aria-disabled') === 'true';
}
// 잠긴 컨트롤의 클릭·실행은 동작 대신 사유를 띄운다(캡처 단계에서 가로채 기존 리스너가 돌지 않게).
function onLockedActivate(e: Event): void {
  const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[aria-disabled="true"]');
  if (!el) return;
  if (e.type === 'mousedown') { if (el.tagName === 'SELECT') e.preventDefault(); return; } // 잠긴 고르개는 목록을 열지 않는다
  if (e.type === 'keydown') {
    const k = (e as KeyboardEvent).key;
    // 잠긴 고르개는 화살표 · 글자로 값을 바꾸지 않는다(Tab · Esc는 그대로).
    if (el.tagName === 'SELECT' && k !== 'Tab' && k !== 'Escape' && k !== 'Enter' && k !== ' ') { e.preventDefault(); return; }
    if (k !== 'Enter' && k !== ' ') return;
  }
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.type === 'click' || e.type === 'keydown') {
    if (el.dataset.lock === 'paid' && el.dataset.paidMsg) notify(el.dataset.paidMsg, 'warning', { action: { label: t('status.paidAction'), run: goToLicense } });
    else if (el.dataset.lock === 'paid') showPaidReason();
    else if (el.dataset.lock === 'edit') edLockedSave(); // 고치기 [저장] — 사유는 팝업 안 알림 줄에
    else if (el.dataset.wait && el.dataset.waitTarget) setStatus(el.dataset.waitTarget, el.dataset.wait, 'warn'); // 연결 카드 버튼 — 카드 상태 줄
    else if (el.dataset.lockMsg) notify(el.dataset.lockMsg, 'warning');
  }
}
document.addEventListener('click', onLockedActivate, true);
document.addEventListener('keydown', onLockedActivate, true);
document.addEventListener('mousedown', onLockedActivate, true);

/* ---------- 최소화(§4.9) — 140×104, 펼치기 버튼만. 기억하지 않는다. ---------- */
let isMini = false;
/** 큰 창(880 × 720 — V-F2 VF-D16). 기억하지 않고, 최소화하면 풀린다(VF-D19). */
let isLarge = false;
/** 최소화 중 실패한 작업 — 펼칠 때 "{작업} 실패 · [보기]". */
let miniFailure: { label: string; go: () => void } | null = null;
let miniOkTimer: ReturnType<typeof setTimeout> | null = null;

function setMini(on: boolean, tellCode = true): void {
  if (on === isMini) return;
  isMini = on;
  if (on) {
    if (isLarge) applyLarge(false); // 최소화하면 큰 창이 풀린다 — 펼치면 늘 560(VF-D19)
    closeCellEd(); // 최소화 — 고치지 않고 닫음(§4.6 V-F1)
    closeMenu();
    closeModal();
    hideUiTip();
    reentry.cancel();
  }
  document.body.classList.toggle('is-mini', on);
  $('miniView').hidden = !on;
  if (tellCode) send({ type: 'SET_UI_SIZE', mode: on ? 'mini' : 'default' });
  if (on) {
    renderMiniMark();
    ($('btnExpand') as HTMLButtonElement).focus();
    return;
  }
  // 펼칠 때: ⚠가 있었으면 Toast로 "{작업} 실패 · [보기]". 보던 화면 유지, 포커스는 [—], 다시 읽기 1번.
  const fail = miniFailure;
  miniFailure = null;
  if (miniOkTimer) { clearTimeout(miniOkTimer); miniOkTimer = null; }
  $('miniBadge').hidden = true;
  if (fail) notify(t('status.failed', { op: fail.label }), 'error', { action: { label: t('status.view'), run: fail.go } });
  syncStickyOffsets();
  ($('btnMinimize') as HTMLButtonElement).focus();
  readScreen('expand');
  if (darkMigrateLater) {
    const need = darkMigrateLater;
    darkMigrateLater = null;
    openDarkMigrate(need);
  }
}

function renderMiniMark(): void {
  const mark = $('btnExpand');
  const busy = opBusy();
  mark.classList.toggle('busy', busy);
  const prog = opProgress();
  mark.classList.toggle('spin', busy && prog === null);
  mark.style.setProperty('--prog', `${prog === null ? 25 : Math.round(prog * 100)}%`);
  const label = miniFailure ? t('ui.expandFail') : busy ? t('ui.expandBusy') : t('ui.expand');
  mark.setAttribute('aria-label', label);
  mark.title = label;
}
function showMiniResult(ok: boolean, fail?: { label: string; go: () => void }): void {
  if (!isMini) return;
  const badge = $('miniBadge');
  if (miniOkTimer) { clearTimeout(miniOkTimer); miniOkTimer = null; }
  if (ok) {
    if (miniFailure) return; // ⚠는 펼칠 때까지 유지 — ✓가 덮지 않는다
    badge.className = 'mini-badge ok ds-badge ds-badge--dot ds-badge--success';
    badge.textContent = '✓';
    badge.hidden = false;
    miniOkTimer = setTimeout(() => { badge.hidden = true; miniOkTimer = null; }, 3000);
  } else if (fail) {
    miniFailure = fail;
    badge.className = 'mini-badge fail ds-badge ds-badge--dot ds-badge--error';
    badge.textContent = '!';
    badge.hidden = false;
  }
  renderMiniMark();
}
/** 창 크게 / 작게(V-F2 — ia-v4 §4.6 "변수 탭 — V-F2"). 화면 쪽만 바꾼다(body.is-large · 단추 이름 · 아이콘). */
function applyLarge(on: boolean): void {
  isLarge = on;
  document.body.classList.toggle('is-large', on);
  const btn = $('btnUiSize');
  const label = t(on ? 'ui.shrink' : 'ui.enlarge');
  btn.setAttribute('aria-label', label);
  btn.title = label;
  btn.replaceChildren(icon(on ? 'minimize-2' : 'maximize-2'));
}
function setLarge(on: boolean, tellCode = true): void {
  if (on === isLarge || isMini) return;
  applyLarge(on);
  if (tellCode) send({ type: 'SET_UI_SIZE', mode: on ? 'large' : 'default' });
  syncStickyOffsets();
}
$('btnUiSize').addEventListener('click', () => setLarge(!isLarge));
$('btnMinimize').addEventListener('click', () => setMini(true));
$('btnExpand').addEventListener('click', () => setMini(false));

/* ---------- 작업 추적 — 진행 테두리·✓/⚠(§4.9)와 작업 직후 다시 읽기(§4.1) ----------
   사용자가 일으킨 작업 요청을 보내고 결과가 올 때까지. 조용한 다시 읽기는 대상이 아니다. */
type OpGo = () => void;
interface OpDef { results: CodeToUi['type'][]; label: string; go: OpGo; write: boolean; /** 보낸 요청의 reqId — 응답을 이것으로 맞춘다(ia-v4 §4.11a ③) */ reqId?: number; /** 쓰는 중 오류(ERROR)에도 작업 직후 다시 읽기(B.104 — 일부를 썼을 수 있음) */ rereadOnError?: boolean }
const goLayer = (step: ApplyStep): OpGo => () => { showTab('select'); showApplyStep(step); };
/** 선택 탭 첫 화면 — 첫 화면에서 누른 찾기의 실패 [보기](B.16 E6). */
const goSelHome: OpGo = () => { showTab('select'); showSelSub('home'); };
const OPS: Partial<Record<UiToCode['type'], OpDef>> = {
  // 추출 — 보내는 곳(만들기 화면 · 선택 탭 카드)이 모두 조용한 읽기라 실제로 뜨지 않는다. 도착은 만들기 화면(ia-v4 §4.11a "S-6c2" T-D21).
  EXTRACT: { results: ['EXTRACT_RESULT'], label: 'op.extract', go: () => showMakeScreen(), write: false },
  // 남는 OPS CREATE_TOKENS는 도구 탭 브랜드 팔레트 [만들기]뿐(미리보기 · 만들기 실행은 조용함 — S-6c2 T-D23).
  // goPalette는 아래에서 만드는 const라 화살표로 감싼다(그대로 쓰면 이 표를 만들 때 아직 없다).
  CREATE_TOKENS: { results: ['CREATE_RESULT'], label: 'op.palette', go: () => goPalette(), write: true },
  // 도구 탭 다크 · 텍스트 스타일(ia-v4 §4.11a S-6c1) — [보기]는 그 도구 화면
  GENERATE_DARK_MODE: { results: ['DARK_MODE_RESULT'], label: 'op.dark', go: () => goTool('dark'), write: true },
  GENERATE_LIGHT_MODE: { results: ['LIGHT_MODE_RESULT'], label: 'op.light', go: () => goTool('dark'), write: true },
  PICK_DARK_MODE: { results: ['PICK_DARK_MODE_RESULT'], label: 'op.pickDarkMode', go: () => goTool('dark'), write: true, rereadOnError: true }, // B.154 DU-D7
  // 변수 탭 [별칭 맞추기](B.104 ia-v4 §4.6) — 표는 작업 직후 다시 읽기로. 쓰는 중 오류에도 다시 읽는다.
  FIX_USER_ALIASES: { results: ['USER_ALIAS_RESULT'], label: 'op.aliasFix', go: () => showTab('variables'), write: true, rereadOnError: true },
  ADOPT_COLLECTIONS: { results: ['ADOPT_RESULT'], label: 'op.adopt', go: () => showTab('variables'), write: true, rereadOnError: true }, // B.155 AD-D4
  CREATE_TEXT_STYLES: { results: ['TEXT_STYLES_RESULT'], label: 'op.textStyles', go: () => goTool('ts'), write: true },
  STV_RUN: { results: ['STV_RESULT'], label: 'op.stv', go: () => goTool('stv'), write: true }, // 스타일 → 변수(§4.11b — B.127)
  MERGE_RUN: { results: ['MERGE_RESULT'], label: 'op.merge', go: () => goTool('merge'), write: true, rereadOnError: true }, // Merge duplicates(§4.13 — B.143)
  // Arrange variants(§4.12 ⑦ — B.130)
  AV_ARRANGE: { results: ['AV_ARRANGE_RESULT'], label: 'op.avArrange', go: () => goTool('arrange'), write: true },
  AV_UNDO: { results: ['AV_UNDONE'], label: 'op.avUndo', go: () => goTool('arrange'), write: true },
  APPLY: { results: ['APPLY_RESULT'], label: 'op.find', go: goLayer('bind'), write: false }, // 찾기 — 실패 줄 "찾기 실패"(ia-v4 §2.6 · B.16 B3)
  APPLY_SELECTED: { results: ['APPLY_RESULT'], label: 'op.bind', go: goLayer('bind'), write: true },
  // IA v4 §4.6 쓰기 잠금 — 클릭 연결 · 새 변수 · 복제 · 삭제
  APPLY_VARIABLE: { results: ['VARIABLE_APPLIED'], label: 'op.applyVar', go: () => showTab('variables'), write: true },
  CREATE_VARIABLE: { results: ['VARIABLE_CREATED'], label: 'op.createVar', go: () => showTab('variables'), write: true },
  DUPLICATE_VARIABLE: { results: ['VARIABLE_DUPLICATED'], label: 'op.dupVar', go: () => showTab('variables'), write: true },
  DELETE_VARIABLE: { results: ['VARIABLE_DELETED'], label: 'op.delVar', go: () => showTab('variables'), write: true },
  // 안 쓰는 변수 지우기(docs/unused-vars.md §5) — 읽기(SCAN_UNUSED_VARS)는 팝업이 진행을 보이므로 OPS가 아니다
  DELETE_VARIABLES: { results: ['VARIABLES_DELETED'], label: 'op.deleteUnused', go: () => showTab('variables'), write: true },
  // JSON 가져오기(docs/json-import.md §7 — B.128) — 견주기(IMPORT_PREVIEW)는 팝업이 진행을 보이므로 OPS가 아니다
  IMPORT_APPLY: { results: ['IMPORT_RESULT'], label: 'op.import', go: () => showTab('variables'), write: true, rereadOnError: true },
  RENAME: { results: ['RENAME_RESULT'], label: 'op.rename', go: goLayer('rename'), write: false },
  RENAME_APPLY: { results: ['RENAME_RESULT'], label: 'op.rename', go: goLayer('rename'), write: true },
  EXPORT: { results: ['EXPORT_RESULT'], label: 'op.export', go: () => showTab('variables'), write: false },
  // 컴포넌트 만들기 7단계(generator.md §3.3 — B.108) — 생성 · 이어서 하기 · 지우기는 쓰기(다른 쓰기와 함께 돌지 않음)
  CG_GENERATE: { results: ['CG_GEN_RESULT'], label: 'op.cgGenerate', go: () => goTool('component'), write: true },
  CG_GEN_RESUME: { results: ['CG_GEN_RESULT'], label: 'op.cgGenerate', go: () => goTool('component'), write: true },
  CG_GEN_CLEAR: { results: ['CG_GEN_CLEARED'], label: 'op.cgClear', go: () => goTool('component'), write: true },
  // 8단계 적용(generator.md §3.6 — B.111) — 적용 · 되돌리기 · 끝나지 않은 적용 정리는 쓰기
  CG_APPLY_RUN: { results: ['CG_APPLY_RESULT'], label: 'op.cgApply', go: () => goTool('component'), write: true },
  CG_APPLY_REVERT: { results: ['CG_APPLY_REVERTED'], label: 'op.cgRevert', go: () => goTool('component'), write: true },
  CG_APPLY_FIX: { results: ['CG_APPLY_FIXED'], label: 'op.cgApply', go: () => goTool('component'), write: true },
  UNBIND_DELETED: { results: ['DELETED_UNBOUND'], label: 'op.unbind', go: () => { showTab('select'); showSelSub('home'); }, write: true },
};
/** 결과를 기다리는 작업(요청 종류별). 마법사는 단계 요청을 따로 세지 않고 한 작업으로 본다. */
const opPending = new Map<UiToCode['type'], OpDef>();
let opWizard = false;

/* ---------- 연결 중 잠금(§4.6 "연결 중의 다른 일") ----------
   연결 중에는 쓰기 작업 버튼을 aria-disabled로 두고 사유 bind.waitLink를 띄운다.
   반대로 다른 쓰기 작업 중에는 [🔗 연결]을 bind.waitOp로 잠근다. 읽기 요청(write: false)은 막지 않는다. */
/** OPS write: true 요청의 버튼 + 마법사 [전체 실행] — 사유는 Toast. */
const WAIT_LINK_IDS = [
  'btnGenDark', // GENERATE_DARK_MODE — 도구 탭 다크
  'btnTsMake', // CREATE_TEXT_STYLES — 도구 탭 텍스트 스타일
  'btnTsRead', // 도구 탭 텍스트 스타일 [읽기](TS-S ③ — 읽기지만 쓰기 중에는 잠근다)
  'btnStvRun', // STV_RUN — 도구 탭 스타일 → 변수(§4.11b — B.127)
  'btnMgRun', // MERGE_RUN — 도구 탭 Merge duplicates(§4.13 — B.143)
  'btnAvRun', // AV_ARRANGE — 도구 탭 Arrange variants(§4.12 — B.130)
  'btnAvUndo', // AV_UNDO
  'btnRename', // RENAME_APPLY
  'btnMakeRun', // 만들기 화면 실행(§4.3)
  'btnPaletteMake', // 도구 탭 브랜드 팔레트(ia-v4 §4.11a "S-6b")
  'btnHeadImport', // 변수 탭 머리 줄 [가져오기](docs/json-import.md §1 — B.128)
  'btnVarEmptyImport', // 변수 탭 빈 상태 [Import JSON](같은 곳)
  'btnVarUnused', // 변수 탭 머리 줄 [안 쓰는 변수 찾기](ia-v4 §4.6 "변수 탭 머리 줄 — S-4")
  'btnAliasFix', // 변수 탭 [별칭 맞추기](B.104 ia-v4 §4.6)
];
/** 연결 화면의 [n곳 연결] — 사유는 화면 상태 줄(#applyStatus). */
const WAIT_CARD_IDS = ['btnApplyConfirm'];
/** 지금 진행 중인 다른 쓰기 작업의 이름(op.* 라벨) — 없으면 null. 연결 자신은 빼고 본다.
 *  상세 [저장](UPDATE_VARIABLE)도 쓰기다(ia-v4 §4.11a ⑤) — skipReq가 그 저장의 reqId면(열린 팝업 자기 저장) 뺀다. */
function otherWriteOp(skipReq?: number): string | null {
  if (opWizard || wizardRunning) return t('op.wizard');
  for (const [type, def] of opPending) if (type !== 'APPLY_SELECTED' && def.write) return t(def.label);
  if (updSaving && updSaving.reqId !== skipReq) return t('op.updateVar');
  return null;
}
/** 상세 [저장]이 응답을 기다리는 중 — 팝업과 따로 둔다(최소화로 팝업이 닫혀도 남음, §4.11a ⑤). */
let updSaving: { reqId: number; timer: ReturnType<typeof setTimeout> } | null = null;
function setUpdSaving(reqId: number): void {
  if (updSaving) clearTimeout(updSaving.timer);
  updSaving = { reqId, timer: setTimeout(() => clearUpdSaving(reqId), EDIT_TIMEOUT) };
  renderWaitLocks();
}
function clearUpdSaving(reqId: number): void {
  if (!updSaving || updSaving.reqId !== reqId) return;
  clearTimeout(updSaving.timer);
  updSaving = null;
  renderWaitLocks();
}
/** 만들기 화면 아래 고정 줄이 결과 화면의 [닫기]인가(renderMakeFoot이 정함) — [닫기]는 쓰기가 아니라 잠그지 않는다. */
let mkFootClose = false;
function renderWaitLocks(): void {
  const link = bindLinking ? t('bind.waitLink') : null;
  // 어느 쓰기 작업이든 진행 중이면 다른 쓰기 버튼을 잠근다(ia-v4 §4.11a ⑤ · T-D8) — 예외: 결과 화면의 [닫기].
  const anyWrite = otherWriteOp();
  const writeLock = link ?? (anyWrite ? t('bind.waitOp', { op: anyWrite }) : null);
  for (const id of WAIT_LINK_IDS) setWait($(id), id === 'btnMakeRun' && mkFootClose ? null : writeLock);
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-k="nsImport"]'))) setWait(el, writeLock); // B.146 NS-D2 — 링크 줄 Import JSON(선택 탭 · 변수 탭 빈 상태)
  if (ed) edChrome(); // 상세 [저장] 잠금도 맞춘다(다른 쓰기가 오류로 끝나도 잠긴 채 남지 않게)
  const other = link ? null : otherWriteOp();
  const wiz = opWizard || wizardRunning ? t('bind.waitOp', { op: t('op.wizard') }) : null;
  for (const id of WAIT_CARD_IDS) {
    // 마법사 중에는 찾기 · 다시 찾기도 막는다(§4.3 — 마법사 연결과 겹치지 않게).
    const msg = link ?? (id === 'btnApplyConfirm' && other ? t('bind.waitOp', { op: other }) : wiz);
    setWait($(id), msg, 'applyStatus');
  }
  // 쓰기 중에 미룬 팔레트 미리보기 — 잠금이 풀렸고 그 화면이 보일 때만 1번(ia-v4 §4.11a "S-6b" T-P24 ①)
  if (palDeferred && !writeLockReason() && activeTab === 'tools' && toolScreen === 'palette' && !isMini) palRequestCount();
  // 다크 · 텍스트 스타일 화면의 미룬 읽기도 같은 때 1번(§4.11a S-6c1 ①)
  if (toolDeferred && !writeLockReason() && activeTab === 'tools' && (((toolScreen === 'dark' || toolScreen === 'ts') && isPaid) || toolScreen === 'stv' || toolScreen === 'merge' || toolScreen === 'arrange') && !isMini) toolRead();
  cg.onLocks(); // 컴포넌트 만들기 — [분석] 잠금 · 미룬 선택 읽기
}
/** 연결 중 플래그가 바뀐 뒤 — 잠금 · 단계 표시 · 상세 팝업 [저장]을 다시 맞춘다.
 *  트리도 다시 그린다 — 연결 중에는 「모두 켜기」 줄 · 트리 · N 안내 줄을 곧바로 숨기고, 실패하면 되살린다(ia-v4 §4.2 상태표 "연결 중" · B.80). 끝에서 renderBindChrome을 부른다. */
function onBindLinkingChanged(): void {
  renderWaitLocks();
  renderBindTree();
  if (ed) edChrome();
}
let opProg: number | null = null;
const opBusy = (): boolean => opWizard || opPending.size > 0;
const opProgress = (): number | null => opProg;

/** 조용한 다시 계산(복귀 때 미리보기) — 진행 테두리 대상이 아니다(§4.9). */
let opSilent = false;
/** 조용한 reqId(ia-v4 §4.11a ④) — opSilent로 보낸 요청 · 마법사 단계 요청. 응답은 opReceived보다 먼저 받는다. */
const silentReqs = new Set<number>();
function opSent(msg: UiToCode): void {
  // 모든 요청이 reqId를 싣는다(§4.11a ①) — 화면이 정한 것이 없으면 여기서 붙인다(마법사 · 조용한 읽기 · OPS 밖 포함).
  if (msg.reqId == null) msg.reqId = ++bindReqSeq;
  if (wizardRunning || opSilent) { silentReqs.add(msg.reqId); return; } // 마법사 단계 요청은 마법사 한 작업으로 센다
  let def = OPS[msg.type];
  if (!def) return;
  if (msg.type === 'CREATE_TOKENS' && msg.preview) {
    // 미리보기는 쓰기가 아니다(§4.11a ⑤) — 진행 중인 쓰기 항목이 있으면 덮어쓰지 않고 OPS에 적지 않는다.
    if (opPending.get('CREATE_TOKENS')?.write) return;
    def = { ...def, write: false };
  }
  // 찾기 실패 [보기] — 그 찾기를 누른 화면으로(§2.6 · B.16 E6). 보낼 때 값을 잡아 뒤 찾기가 바꾸지 않게.
  if (msg.type === 'APPLY') def = { ...def, go: userFindFrom === 'bind' ? goLayer('bind') : goSelHome };
  opPending.set(msg.type, { ...def, reqId: msg.reqId });
  if (msg.type === 'APPLY_SELECTED' || msg.type === 'APPLY') opProg = null;
  if (isMini) renderMiniMark();
  if (def.write) renderWaitLocks(); // 다른 쓰기 작업 중 [🔗 연결] 잠금(§4.6 "반대 방향")
}
/** 결과 메시지 → 끝난 작업 판정. 실패 조건(§4.9): 오류 응답, 유료 잠금 응답, 다크 생성 오류,
 *  안 쓰는 변수 지우기 실패 1건 이상. 취소는 표시 없음. */
function opReceived(m: CodeToUi): void {
  if (m.type === 'PROGRESS') {
    if (m.op === 'unused' || m.op === 'merge-read') return; // Merge duplicates 읽기도 조용한 읽기(§4.13) · 안 쓰는 변수 읽기는 팝업 안에서 — 전역 진행을 덮지 않는다(docs/unused-vars.md §5)
    opProg = m.total > 0 ? Math.min(1, m.done / m.total) : null;
    if (isMini) renderMiniMark();
    return;
  }
  const rid = m.reqId;
  if (m.type === 'ERROR' || m.type === 'PREMIUM_REQUIRED') {
    // 거절 · 오류는 그 reqId를 적은 작업만 끝낸다(§4.11a ③) — ERROR는 op도 맞아야 한다. 맞는 작업이 없으면(OPS 밖 요청) 아무것도 끝내지 않는다.
    if (rid == null) { console.warn('[op] rejection or error without reqId — ending no op', m); return; }
    const op = m.type === 'ERROR' ? (m.op as UiToCode['type'] | undefined) : undefined;
    const hit = [...opPending].find(([type, d]) => d.reqId === rid && (!op || op === type));
    if (!hit) return;
    opPending.delete(hit[0]);
    opProg = null;
    renderWaitLocks();
    opFinished(false, hit[1]);
    if (m.type === 'ERROR' && hit[1].rereadOnError) readScreen('work'); // B.104 — 일부를 쓴 뒤 실패했을 수 있다
    setTimeout(flushDeferredUserRead, 0); // 이 메시지를 화면이 받은 뒤
    return;
  }
  for (const [type, def] of opPending) {
    if (!def.results.includes(m.type)) continue;
    if (rid != null && def.reqId !== rid) continue; // 같은 종류의 다른 요청 응답(예 조용한 미리보기)은 이 작업을 끝내지 않는다
    opPending.delete(type);
    opProg = null;
    if (def.write) renderWaitLocks();
    setTimeout(flushDeferredUserRead, 0); // 미룬 사용자 읽기 — 이 메시지를 화면이 받은 뒤
    let failed = false;
    let cancelled = false;
    if ((m.type === 'DARK_MODE_RESULT' || m.type === 'LIGHT_MODE_RESULT' || m.type === 'USER_ALIAS_RESULT' || m.type === 'PICK_DARK_MODE_RESULT') && m.error) failed = true;
    if (m.type === 'APPLY_RESULT' && m.cancelled) cancelled = true;
    // 옮기기 확인 전 응답 — 작업은 끝내되 결과로 치지 않는다(✓ · ⚠ 없음 · 다시 읽기 없음 — 바뀐 것이 없다, ia-v4 §4.11 ②).
    if (m.type === 'DARK_MODE_RESULT' && m.needMigrate) { if (isMini) renderMiniMark(); return; }
    if (m.type === 'VARIABLES_DELETED') { if (m.cancelled) cancelled = true; if (m.failed > 0) failed = true; }
    if (m.type === 'IMPORT_RESULT') { if (m.canceled > 0) cancelled = true; else if (m.failed.length > 0) failed = true; } // docs/json-import.md §6.3
    if (cancelled) { if (isMini) renderMiniMark(); }
    else opFinished(!failed, def);
    // 작업 직후 다시 읽기(§4.1) — 파일을 바꾼 작업만. 준비 상태 + 변수 표 + 지금 화면의 표.
    const reread = m.type === 'VARIABLES_DELETED' ? m.deleted > 0 : m.type === 'IMPORT_RESULT' ? m.created + m.updated > 0 : !failed;
    if (def.write && reread) readScreen('work');
    return;
  }
}
function opFinished(ok: boolean, def: OpDef): void {
  if (!isMini) return;
  if (ok) showMiniResult(true);
  else showMiniResult(false, { label: t(def.label), go: def.go });
  renderMiniMark();
}
/** 마법사 실행 시작·끝 — 실패는 단계 실패가 있을 때, 취소는 표시 없음. */
function opWizardStart(): void {
  opWizard = true;
  if (isMini) renderMiniMark();
  renderWaitLocks();
}
function opWizardEnd(result: 'ok' | 'fail' | 'cancel'): void {
  opWizard = false;
  opProg = null;
  renderWaitLocks();
  // [보기]를 누를 때 결과 화면이 떠 있으면 가드 없이 그 화면(일부 실패 Toast [보기]와 같은 길 — ia-v4 §2.6 · §4.3 "선택" · B.16 B9).
  if (result !== 'cancel') opFinished(result === 'ok', { results: [], label: 'op.wizard', go: () => { if (mkResults) { showTab('select'); showSelSub('make'); } else showMakeScreen(); }, write: true });
  else if (isMini) renderMiniMark();
  readScreen('work');
  reentry.release();
}

/* ---------- 다시 읽기(§4.1) ----------
   때: 탭·하위 화면에 들어갈 때 / 작업 직후 / 창에 다시 들어올 때(400ms 합침, 2초 간격) / 펼칠 때.
   때마다 읽는 것은 ia-v4 §7 "다시 읽기" 표가 정본(↻ 버튼은 없다 — 큰 선택의 [읽기]만 사용자가 누름). */
type ReadWhy = 'enter' | 'work' | 'reentry' | 'expand';
/** 최소화 중에 작업이 끝났다 — 펼칠 때 변수 표를 받는다(§7 "펼칠 때" — B.16 A4). */
let varTableOnExpand = false;
function readScreen(why: ReadWhy): void {
  // 작업 직후 — 카드 1 찾기 결과가 작업 전 것이라고 기억(ia-v4 §4.1 B.64 · R2-2). 실제로 찾기를 보낼 때 지운다.
  // 최소화 중 · 다른 탭 · 다른 작업 때문에 미뤄도 같은 규칙 — 다음 선택 탭 읽기가 기억대로 다시 찾는다.
  // 만들기 카드도 같은 규칙(B.16 ② — §4.1 "작업 뒤 다시 추출"). 실제로 EXTRACT를 보낼 때 지운다.
  if (why === 'work') { selFindStale = true; mcStale = true; workFindPending = true; mkScreenStale = true; renameStale = true; } // workFindPending — S5-D3 작업 직후 첫 찾기는 "후보가 바뀌었어요" 없음
  if (why === 'work') bindWorkClear(); // 연결 화면 결과는 작업 전 것 — 어느 탭이든 · 최소화 중이어도 바로 지운다(B.16 A3 · A4)
  if (why === 'work' && isMini) varTableOnExpand = true; // 펼칠 때 변수 표도 받는다(B.16 A4)
  if (isMini) return;
  // 최소화 중 끝난 작업이 있으면 펼칠 때 쓰는 변수 읽기도 작업 뒤처럼(§7 "펼칠 때" · B.16 E5) — 아래에서 기억을 지우기 전에 잡는다.
  const usageWhy: 'work' | 'quiet' = why === 'work' || (why === 'expand' && varTableOnExpand) ? 'work' : 'quiet'; // 최소화 상태에서는 다시 읽지 않는다
  if (activeTab !== 'settings' || why === 'work') requestPrereq();
  if (activeTab === 'variables') {
    send({ type: 'GET_VAR_TABLE' });
    requestManagerUsage(usageWhy);
  }
  if ((why === 'work' || (why === 'expand' && varTableOnExpand)) && activeTab !== 'variables') send({ type: 'GET_VAR_TABLE' });
  if (why !== 'enter') varTableOnExpand = false;
  if (activeTab === 'tools' && toolScreen === 'palette') palRequestCount(); // 바뀌는 값 다시 세기(T-D6 — 입력 키가 같으면 잠그지 않음)
  if (activeTab === 'tools' && (toolScreen === 'dark' || toolScreen === 'ts' || toolScreen === 'stv' || toolScreen === 'arrange')) toolRead(); // Dark 연결 목록 · 기존 스타일(목록만 — T-P11)
  if (activeTab === 'tools' && toolScreen === 'component') cg.reread(true); // 탭 · 최소화에서 돌아옴(generator.md §3.1 ③ ㉢ · 2 미리보기는 변수 다시 읽기 §3.7 ③)
  if (activeTab === 'select') {
    clearFindEnd(); // 선택 탭 다시 읽기는 취소 · 실패 모습을 끝낸다(§2.6 · §4.1 4′ · §4.2) — 그 뒤 막히면 상태 3 · "큰 선택"
    // B.77 — 작업 뒤 기억이 있으면 들어올 때도 다시 읽고, 만들기는 펼칠 때도 다시 추출한다(§4.3 · §4.4 · §7).
    const renameWasFailed = renameFailedHere();
    renameFailedFor = null; // 실패 모습을 끝낸다 — 다시 들어오기 · 창에 다시 들어오기가 다시 시도하는 길(RA-D6)
    if (selSub === 'rename' && (why !== 'enter' || renameStale || renameWasFailed || (renameFor !== baseKey() && !renameReading))) readRename();
    if (selSub === 'make' && !mkResults && (why !== 'enter' || mkScreenStale || (mkFor !== baseKey() && !mkReading))) readMake();
    // 선택 탭 데이터(IA v4 §7): 찾기 + 쓰는 변수 + 삭제된 변수(300개 규칙, 조용히).
    // 연결 하위 화면의 복귀는 bindOnReturn이 조용히 다시 찾는다(§4.2) — 찾기를 두 번 보내지 않는다.
    const bindReturn = why !== 'work' && selSub === 'bind';
    readSelData(why, !bindReturn, usageWhy);
    readLayerLibUse();
    if (bindReturn) bindOnReturn();
  }
}

// 보류(④): 메뉴·팝업 열림, 포인터 눌림, 진행 테두리 대상 작업 실행 중, 같은 종류 직전 요청 미완료.
let pointerDown = false;
// 같은 종류의 직전 요청 — 변수 목록의 사용 수는 변수 탭에 있을 때만 이 화면의 요청이다(응답이 오면 풀린다).
const reentryHeld = (): boolean => !!menuEl || !!modalEl || !!cellEd || pointerDown || opBusy() || prereqInFlight || (activeTab === 'variables' && vmUsageInFlight);
const reentry = createReentryScheduler(() => readScreen('reentry'), reentryHeld, {
  now: () => Date.now(),
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
});
// 포인터가 나갔다 들어옴 + 창 포커스 회복 — 두 신호를 합쳐 400ms 뒤 한 번. 창 안 이동은 신호가 아니다.
let pointerOutside = false;
document.documentElement.addEventListener('pointerleave', () => { pointerOutside = true; });
document.documentElement.addEventListener('pointerenter', () => {
  if (!pointerOutside) return;
  pointerOutside = false;
  if (!isMini) reentry.signal();
});
window.addEventListener('focus', () => { if (!isMini) reentry.signal(); });
document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
document.addEventListener('pointerup', () => { pointerDown = false; reentry.release(); setTimeout(releaseLibRedraw, 0); }, true);
document.addEventListener('pointercancel', () => { pointerDown = false; reentry.release(); setTimeout(releaseLibRedraw, 0); }, true);

// 초기: 컬렉션·전제·라이선스 조회. 유료 카드는 Paid 확인 전까지, 전제 카드는 변수 생성 전까지 잠금.
setUndoKey();
applyStaticI18n(); // 정적 라벨 외부화(캐논 변형 전에 원본 요소에 적용)
applyCardChrome(); // 캐논: 카드 접기 + 버튼 타이틀 이동
applyButtonTips(); // 커스텀 툴팁(data-tip)
renderLicenseLink(); // 정적 i18n이 data-i18n 글로 덮은 뒤에 티어 글 · 잠금(B.21)
syncStickyOffsets(); // 카드 헤더 sticky 오프셋(탭 바 + 선택 바 높이)
// 선택 바는 문구가 바뀌며 높이가 변하고, 창 리사이즈로 두 바 모두 접힐 수 있다 → 계속 추적.
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => syncStickyOffsets());
  const tabsEl = document.querySelector('.tabs');
  if (tabsEl) ro.observe(tabsEl);
  ro.observe($('listHead')); // 변수 목록 머리줄이 보이면 사이드바 고정 위치를 잰다
}
window.addEventListener('resize', syncStickyOffsets);

// 목록 상한은 패널 높이 비례(40vh)라 리사이즈하면 몇 행이 들어가는지가 바뀐다 → 다시 스냅.
// 목록마다 리스너를 달면 드래그 중 리사이즈 1회에 목록 수만큼 레이아웃이 돌아 끊긴다 →
// 하나로 모아 디바운스한다(드래그가 멎은 뒤 한 번만 재계산해도 결과는 같다).
updateGates();
send({ type: 'GET_COLLECTIONS' });
requestPrereq(); // #11: 단계 전제 상태
send({ type: 'GET_LICENSE' });
send({ type: 'GET_SETTINGS' }); // #19: 기준 크기·맥락 깊이는 파일에 기억된 값으로 시작
refreshDarkPrereq(); // 응답 전 ‘불러오는 중…’ 안내(오안내 ‘토큰 생성으로’ 방지)

// #11: 전제 안내의 ‘토큰 생성으로’ 바로가기.

/* ---------- 탭 내비게이션 (IA v4 §2.1: [선택 | 변수] + ⚙) ---------- */
const TABS = ['select', 'variables', 'tools'] as const;
type SegTab = (typeof TABS)[number];
/** settings = ⚙ 설정 화면(탭 밖). */
type TabName = SegTab | 'settings';
/** 선택 탭의 하위 화면(§2.1). */
type SelSub = 'home' | 'bind' | 'rename' | 'make';
let activeTab: TabName = 'select';
let selSub: SelSub = 'home';
/** ⚙ 설정을 연 탭 — ←로 돌아간다. */
let settingsReturn: SegTab = 'select';
/** 하위 화면을 연 버튼 — ←로 돌아오면 포커스(§2.1). */
let subOpener: HTMLElement | null = null;
/** 플러그인이 열려 있는 동안 기억(§2.6) — 탭·하위 화면별 스크롤. 다시 열면 처음 상태. */
const screenScroll = new Map<string, number>();
const screenKey = (): string => (activeTab === 'select' ? `select:${selSub}` : activeTab === 'tools' ? (toolScreen === 'component' ? `tools:component:${cg.scrollKey()}` : `tools:${toolScreen}`) : activeTab);

function showTab(name: TabName): void {
  const changed = name !== activeTab;
  if (changed) screenScroll.set(screenKey(), varListShown() ? varMain().scrollTop : window.scrollY); // 변수 목록은 표 상자 자리(B.98 VB-D5)
  if (changed && activeTab === 'select' && selSub === 'bind' && bindPreviewed) bindLeftSince = true; // 찾은 뒤 탭을 떠남(⑧ — 후보 0이어도)
  if (name === 'settings' && activeTab !== 'settings') settingsReturn = activeTab as SegTab;
  activeTab = name;
  for (const tb of TABS) {
    $(`tab-${tb}`).classList.toggle('active', tb === name);
    const btn = $(`tabbtn-${tb}`);
    const on = tb === name;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', String(on));
    // 정지점 1개 — 설정 화면 중에는 둘 다 고르지 않은 모양이라 [선택]이 정지점(§2.1).
    btn.tabIndex = on || (name === 'settings' && tb === 'select') ? 0 : -1;
  }
  $('tab-settings').classList.toggle('active', name === 'settings');
  $('btnSettings').setAttribute('aria-pressed', String(name === 'settings')); // DK-D13 — [설정]은 켜고 끄는 단추
  syncManagerVisibility(false);
  syncStickyOffsets();
  if (changed) {
    const y = screenScroll.get(screenKey()) ?? 0;
    // 변수 목록은 표 상자를 곧바로 되돌린다 — 뒤에 오는 줄 찾아가기(revealVar · [변수 보기]의 scrollIntoView)를 덮지 않게(B.98).
    if (syncVarBox()) varMain().scrollTop = y;
    else requestAnimationFrame(() => window.scrollTo(0, y));
    readScreen('enter');
  }
  renderSelHome();
  if (currentToast()) judgeToastSpace(); // 탭이 바뀌면 비우는 자리를 다시 판정(§4.1b "자리")
}

/** 선택 탭 하위 화면 전환(§2.1). 탭은 바꾸지 않는다(부르는 쪽이 showTab). */
function showSelSub(sub: SelSub, opener?: HTMLElement | null): void {
  // 연결 화면은 기준이 있어야 한다 — 선택이 없으면 첫 화면(선택 없음 안내, §4.2 상태표).
  if (sub === 'bind' && !baseline?.count) sub = 'home'; // 목록 기준만(B.16 A6)
  const changed = sub !== selSub;
  if (changed && activeTab === 'select') screenScroll.set(screenKey(), window.scrollY);
  if (changed && selSub === 'bind' && bindPreviewed) bindLeftSince = true;
  if (sub !== 'home' && opener !== undefined) subOpener = opener;
  const mkReqBefore = mkExtractReq; // 들어옴 다시 읽기(readScreen('enter'))가 이미 보냈으면 다시 보내지 않는다(B.77)
  const renameReqBefore = renameReq;
  if (changed && selSub === 'make') mkWant = null; // 만들기 화면을 떠남(← · 결과 [닫기] · 만들기 끝 뒤 첫 화면 — B.101 HS-D2)
  selSub = sub;
  $('selHome').style.display = sub === 'home' ? '' : 'none';
  $('subHead').hidden = sub === 'home';
  $('makeScreen').style.display = sub === 'make' ? '' : 'none';
  if (sub === 'bind' || sub === 'rename') showStep(sub);
  else for (const el of Array.from(document.querySelectorAll<HTMLElement>('.step[data-apply-step]'))) el.style.display = 'none';
  renderSubHead();
  syncStickyOffsets();
  if (changed && activeTab === 'select') {
    const y = screenScroll.get(screenKey()) ?? 0;
    requestAnimationFrame(() => window.scrollTo(0, y));
    readScreen('enter');
  }
  renderSelHome();
  // 연결 화면에 들어오면 첫 스위치에 포커스(§4.2) — 목록이 아직 없으면 결과가 그려질 때.
  if (changed && sub === 'bind') { bindFocusPending = true; bindFocusFrom = document.activeElement; bindTreeFresh = true; $('bindTree').dataset.focusKey = ''; if (bindPreviewed) renderBindTree(); }
  if (changed && sub === 'make') {
    mkFocusEnter = true; mkFocusPending = false; mkFocusFrom = null; mkTreeFresh = true; mkTab = null; mkCancelNote = '';
    mkRecalcOffByLib(); // 들어갈 때마다 그때 첫 화면 상태로 기본 끔을 다시 정한다(입구 셋 모두 — §4.1 상태 5 "만들기 화면")
    if (!mkRunning && !mkResults && mkExtractReq === mkReqBefore) readMake(); else renderMakeScreen();
    if (mkFocusEnter) renderMakeScreen(); // 읽기가 미뤄져 그리지 않았으면 — 들어올 때 포커스(B.16 D4)
  }
  if (changed && sub === 'rename') {
    renameFocusEnter = true; renameFocusPending = false; renameFocusFrom = null; renameTreeFresh = true;
    if (renameReq === renameReqBefore) readRename(); else renderRenameScreen(); // 작업이 끼지 않았으면 지난 트리를 둔 채(R16-D1 · B.77)
    if (renameFocusEnter) renderRenameScreen(); // 읽기가 미뤄져 그리지 않았으면 — 들어올 때 포커스(B.16 D5)
  }
  bindFocusFirst();
}
/** 연결 화면에 들어온 뒤 첫 스위치에 포커스를 한 번 준다. */
function bindFocusFirst(): void {
  if (!bindFocusPending || activeTab !== 'select' || selSub !== 'bind') return;
  // 들어온 뒤 사용자가 포커스를 옮겼으면(보이는 다른 요소) 그대로 둔다 — §4.2 "포커스"
  const a = document.activeElement;
  if (a instanceof HTMLElement && a !== document.body && a !== bindFocusFrom && !goneEl(a)) { bindFocusPending = false; return; }
  // 모두 연결된 모습은 ← — §4.2(B.140 SD-D5)
  // 트리 줄이 없으면 목록 자리의 버튼 — 후보 0 [변수 만들기 →] · 큰 선택 [읽기] · 취소 [다시 읽기](B.16), 찾기 실패는 [다시 시도]
  const row = bindZero()
    ? $('btnSubBack') // 모두 연결된 모습은 ←만(B.140 SD-D5)
    : $('bindTree').querySelector<HTMLElement>('[data-tkey][tabindex="0"]') ?? bindEmptyBtn() ?? bindRetryBtn();
  if (!row) return;
  bindFocusPending = false;
  row.focus({ preventScroll: true });
}
/** 찾기 실패의 [다시 시도](연결 화면 오류 줄 — 결과가 없고 이 기준의 찾기가 실패했을 때만, §4.2 상태표 "찾기 실패"). */
function bindRetryBtn(): HTMLElement | null {
  if (!tsFailedHere() && (bindPreviewed || bindWaitState() !== 'failed')) return null;
  const st = $('applyStatus');
  const b = st.querySelector<HTMLElement>(`.${RETRY_CLS}`);
  return b && !goneEl(b) ? b : null;
}
/** 연결 화면 머리 오른쪽 꼬리(§4.2 · §2.9) — "연결할 곳 {m}곳"(m = 0이면 이름만), 텍스트 스타일만 모습이면 "Text Style {t}곳". 없으면 ''. */
function bindHeadTail(): string {
  if (!bindPreviewed) return '';
  const c = bindCardCounts();
  if (bindTsOnly()) return c.t ? t('v4.tsPlaces', { t: c.t }) : '';
  return c.m ? t('v4.linkPlaces', { m: c.m }) : '';
}
/** 머리 오른쪽 = 이름(넘치면 이것만 줄임) + 꼬리(늘 보임, §4.2). */
function setSubRight(name: string, tail: string, sep: string): void {
  const box = $('subRight');
  box.replaceChildren();
  if (!name && !tail) return;
  const nm = document.createElement('span');
  nm.className = 'sub-right-name';
  nm.textContent = name;
  box.appendChild(nm);
  if (tail) {
    const tl = document.createElement('span');
    tl.className = 'sub-right-tail';
    tl.textContent = (name ? sep : '') + tail;
    box.appendChild(tl);
  }
  requestAnimationFrame(() => { nm.title = nm.scrollWidth > nm.clientWidth ? name : ''; });
}
/** 하위 화면 머리 — 제목 · 오른쪽 보조 글(§4.2~§4.5). */
function renderSubHead(): void {
  const titles: Record<Exclude<SelSub, 'home'>, string> = { bind: 'v4.subBind', rename: 'v4.rename', make: 'make.title' };
  if (selSub === 'home') return;
  $('subTitle').textContent = t(titles[selSub]);
  const name = baseline ? baseLabel() : '';
  if (selSub === 'make') setSubRight(name, name ? t('make.subRight') : '', '');
  else if (selSub === 'rename') setSubRight(name, renameFor === baseKey() ? t('rename.subRight', { n: renameRows().length }) : '', ' · ');
  else if (selSub === 'bind') setSubRight(name, bindHeadTail(), ' · ');
  else setSubRight('', '', '');
}
/** ← · Esc — 첫 화면으로, 포커스는 연 버튼(없으면 첫 카드 버튼, §2.1). */
function subBack(): void {
  showSelSub('home');
  // 연 버튼(할 일 줄은 다시 그려져도 같은 동작 키 — 연결 todo-link · 만들기 todo-make · 이름 정리 todo-rename), 없으면 할 일 줄 첫 칸(§4.1b).
  if (currentToast()) judgeToastSpace(); // 하위 화면이 바뀌면 비우는 자리를 다시 판정(§4.1b "자리")
  const key = subOpener?.dataset.k;
  const byKey = key ? $('selCards').querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`) : null;
  const target = byKey ?? (subOpener && document.body.contains(subOpener) && subOpener.offsetParent ? subOpener : null);
  (target ?? selFallbackFocus(true)).focus();
}
$('btnSubBack').addEventListener('click', subBack);
/** 하위 화면 아래 고정 줄(§4.1b S3-D10) — 그 아래로 내용이 깔릴 때만 data-overlapped(→ elevation-sticky). 스크롤 · 크기 바뀜 · 표를 다시 그릴 때 다시 정한다. */
function syncFootShadow(): void {
  const doc = document.documentElement;
  const box = syncVarBox();
  // 창 바닥에 고정된 줄의 높이만큼 본문 아래 여백(--foot-h) — 마지막 줄이 줄 밑에 숨지 않게.
  // 변수 목록은 0 — 표 상자가 하단 줄 위 끝 + 1에서 끝나 마지막 표 줄 아래 선이 줄 위 선 자리에 온다(B.98 VB-D5 · 두 겹 선 없음).
  const foot = visibleFoot();
  const fh = `${box || !foot ? 0 : Math.round(foot.getBoundingClientRect().height)}px`;
  if (doc.style.getPropertyValue('--foot-h') !== fh) doc.style.setProperty('--foot-h', fh);
  const m = box ? varMain() : null;
  const over = m ? m.scrollTop + m.clientHeight < m.scrollHeight - 1 : window.scrollY + window.innerHeight < doc.scrollHeight - 1;
  for (const id of FOOT_IDS) {
    const el = $(id);
    el.toggleAttribute('data-overlapped', over && el === foot);
  }
}
window.addEventListener('scroll', syncFootShadow, { passive: true });
window.addEventListener('resize', syncFootShadow);
new ResizeObserver(syncFootShadow).observe(document.body);
varMain().addEventListener('scroll', syncFootShadow, { passive: true }); // 변수 목록 표 상자(B.98 VB-D5)
// [data-go-sub] — 선택 탭 하위 화면으로 가는 링크(위임). 카드 버튼과 같은 이동.
document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-go-sub]');
  if (!el) return;
  const sub = el.dataset.goSub as SelSub;
  if (!['home', 'bind', 'rename', 'make'].includes(sub)) return;
  showTab('select');
  showSelSub(sub, el);
});
// [설정] — 누르면 설정, 설정 중에 다시 누르면 연 탭으로(DK-D13 — 설정 화면에 ← 없음). 포커스는 단추에 그대로.
$('btnSettings').addEventListener('click', () => { showTab(activeTab === 'settings' ? settingsReturn : 'settings'); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || menuEl || modalEl || e.defaultPrevented) return;
  // 글자를 넣는 칸에서만 Esc가 그 칸 몫(ia-v4 §4.11a ⑥ · T-D7) — 체크박스 · 라디오 · 색 피커 · 닫힌 고르개에서는 돌아간다.
  if (isTextEntry(e.target as HTMLElement)) return;
  if (activeTab === 'settings') { e.preventDefault(); showTab(settingsReturn); $('btnSettings').focus(); }
  else if (activeTab === 'select' && selSub !== 'home') { e.preventDefault(); subBack(); }
  else if (activeTab === 'tools' && toolScreen !== 'list') { e.preventDefault(); toolBack(); }
});

/** 글자를 넣는 칸인가 — input(type 없음 · text · number · search · email · url · password · tel) · textarea · contenteditable. */
function isTextEntry(el: HTMLElement | null): boolean {
  if (!el) return false;
  if (el.closest('textarea, [contenteditable=""], [contenteditable="true"]')) return true;
  if (el instanceof HTMLInputElement) return ['text', 'number', 'search', 'email', 'url', 'password', 'tel'].includes(el.type);
  return false;
}

/** 변수 만들기 화면으로(§4.3) — 목록 기준이 없으면 들어갈 수 없다(실행 중은 진행 화면으로 돌아오는 길이라 예외 — R5-D2 · B.76). */
function showMakeScreen(opener?: HTMLElement | null, fromNewTs = false): void {
  if (!fromNewTs) mkWant = null; // 다른 입구(B.101 HS-D2)
  if (!baseline && !mkRunning) { mkWant = null; notify(t('status.noSelection'), 'warning'); return; }
  showTab('select');
  showSelSub('make', opener ?? (document.activeElement as HTMLElement | null));
}

TABS.forEach((tb, i) => {
  const btn = $(`tabbtn-${tb}`);
  btn.addEventListener('click', () => showTab(tb));
  // UX8: 화살표/Home/End로 탭 이동(포커스 따라가며 활성화).
  btn.addEventListener('keydown', (e) => {
    const ni = nextTabIndex(e.key, i, TABS.length);
    if (ni < 0) return;
    e.preventDefault();
    const target = TABS[ni];
    showTab(target);
    $(`tabbtn-${target}`).focus();
  });
});
$('btnGoMake').addEventListener('click', (e) => {
  if (!baseline && !mkRunning) return;
  if ((e.currentTarget as HTMLElement).dataset.mode === 'view') { viewSelVars(); return; } // ✓ 모습 — [변수 보기](S3-D9)
  showMakeScreen(e.currentTarget as HTMLElement);
});
$('btnGoRename').addEventListener('click', (e) => { if (!baseline) return; showSelSub('rename', e.currentTarget as HTMLElement); });
$('btnVarEmptyMake').addEventListener('click', (e) => { if (!baseline) return; showMakeScreen(e.currentTarget as HTMLElement); });

/* ---------- 도구 탭(ia-v4 §4.11a "S-6b" — B.56) — 도구 목록 · 브랜드 팔레트 ---------- */
/** 도구 목록 줄 — 🔒(무료 · 다크 · 텍스트 스타일만, T-D2) · 접근성 이름 "{이름} · {설명}"(+ " · 유료"). */
function renderToolRows(): void {
  const rows: [ToolId, string, string, boolean][] = [['palette', 'tools.palette', 'tools.paletteSub', false], ['dark', 'tools.dark', 'tools.darkSub', true], ['ts', 'tools.textStyles', 'tools.textStylesSub', true], ['stv', 'tools.stv', 'tools.stvSub', false]];
  for (const [id, nm, sub, paid] of rows) {
    const row = toolRow(id);
    const locked = paid && !isPaid;
    const lock = row.querySelector('.tool-lock');
    if (lock) lock.textContent = locked ? PAID_LOCK : '';
    row.setAttribute('aria-label', `${t(nm)} · ${t(sub)}${locked ? ` · ${t('common.paidTag')}` : ''}`);
  }
  // 컴포넌트 만들기 — 베타 동안 전부 무료(CG6-D1 · 🔒 없음). .tool-end가 aria-hidden이라 버튼 이름에 싣는다.
  toolRow('component').setAttribute('aria-label', `${t('tools.component')} · ${t('tools.componentSub')} · ${t('tools.beta')}`);
  toolRow('merge').setAttribute('aria-label', `${t('tools.merge')} · ${t('tools.mergeSub')}`); // §4.13 — 🔒 없음(찾기 무료)
  toolRow('arrange').setAttribute('aria-label', `${t('tools.arrange')} · ${t('tools.arrangeSub')} · ${t('tools.free')}`); // §4.12 ①
}
const TOOL_TITLE: Record<Exclude<ToolScreen, 'list'>, string> = { palette: 'tools.palette', dark: 'tools.dark', ts: 'tools.textStyles', stv: 'tools.stv', merge: 'tools.merge', component: 'tools.component', arrange: 'tools.arrange' };
/** 도구 탭 안 화면 바꾸기 — 목록 · 팔레트 · 다크 · 텍스트 스타일. 머리 하나를 함께 쓴다(§4.11a S-6c1 ①). 스크롤은 화면 열쇠 `tools:*`로 기억(T-P3). */
function showToolScreen(sc: ToolScreen): void {
  const prev = toolScreen;
  const changed = sc !== prev;
  if (changed && activeTab === 'tools') screenScroll.set(screenKey(), window.scrollY);
  if (changed && prev === 'palette') palDeferred = false; // 화면을 떠나면 미룸을 내린다(들어올 때 다시 보냄)
  if (changed) toolDeferred = false;
  if (changed && prev === 'component') cg.leave(); // B.137 그림 기억 비움(generator.md §3.8 ④)
  if (changed && sc === 'ts') { tsRebuild = true; tsSelReset(); } // 새로 들어옴 — 응답이 오면 줄을 새로 짓는다(T-P11) · 읽은 모습은 기본으로(T-D28)
  toolScreen = sc;
  $('toolList').hidden = sc !== 'list';
  $('toolHead').hidden = sc === 'list';
  if (sc !== 'list') $('toolTitle').textContent = t(TOOL_TITLE[sc]);
  $('toolPalette').hidden = sc !== 'palette';
  $('toolComponent').hidden = sc !== 'component';
  $('toolStv').hidden = sc !== 'stv';
  $('toolMerge').hidden = sc !== 'merge';
  $('toolArrange').hidden = sc !== 'arrange';
  renderToolLock();
  syncFootShadow();
  if (!changed || activeTab !== 'tools') return;
  const y = screenScroll.get(screenKey()) ?? 0;
  requestAnimationFrame(() => window.scrollTo(0, y));
  if (currentToast()) judgeToastSpace();
  if (sc === 'palette') { palRedraw(); palRequestCount(); }
  if (sc === 'dark' || sc === 'ts') { if (sc === 'ts') renderTsScreen(); toolRead(); }
  if (sc === 'stv') { stvResult = null; renderStvScreen(); toolRead(); } // 들어올 때마다 읽는다(§4.11b "읽기 때")
  if (sc === 'merge') { mgResult = null; renderMgScreen(); toolRead(); } // 들어올 때마다 읽는다(§4.13 "읽기 때")
  if (sc === 'component') cg.enter();
  if (sc === 'arrange') { avEnter(); toolRead(); } // 들어올 때마다 읽는다(§4.12 ② ㉠)
}
/** 잠금 안내(§4.11a S-6c1 ②) — UI가 무료로 알 때 다크 · 텍스트 스타일 화면 몸통 대신. 유료가 되면 들어올 때 읽는 것을 읽는다. */
function renderToolLock(): void {
  const paidTool = toolScreen === 'dark' || toolScreen === 'ts';
  const lock = paidTool && !isPaid;
  const lockEl = $('toolLock');
  const wasShown = toolLockShown;
  const focusIn = (el: HTMLElement): boolean => !!document.activeElement && el.contains(document.activeElement);
  const hadFocusInBody = (toolScreen === 'dark' && focusIn($('toolDark'))) || (toolScreen === 'ts' && focusIn($('toolTs')));
  const hadFocusOnLock = focusIn(lockEl);
  toolLockShown = lock;
  lockEl.hidden = !lock;
  if (lock) $('toolLockDesc').textContent = t(toolScreen === 'dark' ? 'tools.darkSub' : 'tools.textStylesSub');
  $('toolDark').hidden = toolScreen !== 'dark' || lock;
  $('toolTs').hidden = toolScreen !== 'ts' || lock;
  if (lock && hadFocusInBody) $('btnToolLicense').focus(); // 무료가 됨 — 숨는 요소의 포커스는 [라이선스 →](T-P23)
  if (wasShown && !lock && paidTool && activeTab === 'tools') {
    // 유료가 됨 — 보통 모습 + 들어올 때 읽는 것(텍스트 스타일은 줄이 없으면 줄 짓기)
    if (toolScreen === 'ts') renderTsScreen();
    toolRead();
    if (hadFocusOnLock) toolEnterFocus();
  }
}
/** 그 도구 화면이 들어올 때 정한 포커스. */
function toolEnterFocus(): void {
  if (toolScreen === 'palette') { brandColor.focus(); return; }
  if (toolScreen === 'component') { cg.enterFocus(); return; }
  if (toolLockShown) { $('btnToolLicense').focus(); return; }
  if (toolScreen === 'dark') {
    darkFocusPending = !darkListLoaded && !darkReadFailed; // B.158 — 첫 읽기 전이면 받은 뒤 첫 링크 · [다시 시도]로(OC-D1 · AD-D6)
    const links = $('darkPrereqLinks');
    const retry = $('btnDarkRetry');
    if (!retry.hidden) retry.focus();
    else if (links.style.display !== 'none' && $('darkPrereq').style.display !== 'none') (links.querySelector<HTMLElement>('button:not([hidden])') ?? $('btnGenDark')).focus(); // B.157 OC-D1 · B.155 AD-D6 첫 링크
    else $('btnGenDark').focus();
    return;
  }
  if (toolScreen === 'arrange') { avEnterFocus(); return; }
  if (toolScreen === 'merge') { $(mgTab === 'vars' ? 'mgTabVars' : 'mgTabStyles').focus(); return; }
  if (toolScreen === 'stv') {
    const first = $('stvTree').querySelector<HTMLElement>('[data-tkey]');
    if (first?.dataset.tkey && !$('stvTree').hidden) focusRow($('stvTree'), first.dataset.tkey);
    else { stvFocusPending = !stvGroups; $('btnToolBack').focus(); }
    return;
  }
  if (toolScreen === 'ts') {
    if (!$('tsFail').hidden) { $('btnTsRetry').focus(); return; }
    if (!tsRows) { tsFocusPending = true; $('btnToolBack').focus(); return; } // 읽는 중 — 트리가 생기면 첫 줄로
    focusRow($('tsTree'), 'ts:0');
  }
}
/** 다크 · 텍스트 스타일 화면의 조용한 읽기 — 무료(잠금 안내) · 작은 창이면 보내지 않고, 쓰기 중이면 미룬다(T-P24 ①). */
function toolRead(): void {
  if (isMini || activeTab !== 'tools') return;
  if (toolScreen === 'stv') { stvRead(); return; } // 무료도 읽는다(ST-P1)
  if (toolScreen === 'merge') { mgRead(); return; } // 무료도 읽는다(MG-D5)
  if (toolScreen === 'arrange') { avRead(); return; } // 무료(§4.12 ②)
  if (!isPaid) return;
  if (toolScreen !== 'dark' && toolScreen !== 'ts') return;
  if (toolScreen === 'ts' && (tsSel || tsSelReq)) { toolDeferred = false; return; } // 읽은 모습 · [읽기] 읽는 중은 조용히 다시 읽지 않는다(T-D25)
  if (writeLockReason()) { toolDeferred = true; return; }
  toolDeferred = false;
  const reqId = ++bindReqSeq;
  opSilent = true;
  if (toolScreen === 'dark') {
    darkReadReq = reqId;
    darkReadOwned.add(reqId);
    send({ type: 'READ_DARK_LIST', reqId });
  } else {
    tsReadReq = reqId;
    tsReadOwned.add(reqId);
    tsReading = true;
    send({ type: 'READ_TEXT_STYLES', reqId });
  }
  opSilent = false;
  if (toolScreen === 'ts') renderTsScreen();
}
function toolBack(): void {
  const from = toolScreen === 'list' ? null : toolScreen;
  showToolScreen('list');
  if (from) toolRow(from === 'palette' ? 'palette' : from).focus();
}
$('btnToolBack').addEventListener('click', toolBack);
$('btnToolLicense').addEventListener('click', goToLicense);
$('toolList').addEventListener('click', (e) => {
  const row = (e.target as HTMLElement).closest<HTMLElement>('[data-tool]');
  if (!row) return;
  const id = row.dataset.tool as ToolId;
  showToolScreen(id);
  toolEnterFocus();
});
/** OPS [보기] — 도구 탭 그 화면으로(T-D5 — ←는 도구 목록). */
function goTool(id: 'palette' | 'dark' | 'ts' | 'stv' | 'merge' | 'component' | 'arrange'): void {
  showTab('tools');
  showToolScreen(id);
  toolEnterFocus();
}

/* ---------- 스타일 → 변수(ia-v4 §4.11b — B.127) ----------
   읽기(STV_READ) → 미리보기 트리 · 아래 요약 · [Connect {s} styles] → STV_RUN → 결과(목록 자리). 전부 무료(ST-D6). */
const STV_GROUP_KEY: Record<StvGroup['kind'], string> = { color: 'stv.grpColor', text: 'stv.grpText', effect: 'stv.grpEffect' };
const STV_WHY_KEY: Record<StvWhy, string> = { connected: 'stv.whyConnected', paint: 'stv.whyPaint', noShadow: 'stv.whyNoShadow', nothing: 'stv.whyNothing', changed: 'stv.whyChanged' };
const STV_PROP_KEY = { size: 'stv.propSize', lh: 'stv.propLh', ls: 'stv.propLs', font: 'stv.propFont' } as const;
/** 이름 칸 열 — 줄 왼쪽 글 폭 120(시안 v3). */
const STV_COL = 168;
const stvOn = (r: StvRow): boolean => !r.why && !stvOff.has(r.id);
/** 조용한 읽기 — 작은 창 · 결과 화면 · 실행 중이면 보내지 않고, 다른 쓰기 중이면 미룬다(T-P24 ①). */
function stvRead(): void {
  if (stvResult || stvRunning) { toolDeferred = false; return; }
  if (writeLockReason()) { toolDeferred = true; return; }
  toolDeferred = false;
  const reqId = ++bindReqSeq;
  stvReadReq = reqId;
  stvReadOwned.add(reqId);
  stvReading = true;
  opSilent = true;
  send({ type: 'STV_READ', reqId });
  opSilent = false;
  renderStvScreen();
}
function stvSwatch(r: StvRow): HTMLElement {
  if (r.kind === 'text') return trLeadAa();
  const l = document.createElement('span');
  l.className = 'tr-lead vr-sw';
  l.setAttribute('aria-hidden', 'true');
  if (r.swatch) l.style.background = r.swatch;
  return l;
}
function stvName(text: string): HTMLElement {
  const n = document.createElement('span');
  n.className = 'tr-lt';
  n.textContent = text;
  return n;
}
function stvWhyEl(text: string): HTMLElement {
  const w = document.createElement('span');
  w.className = 'stv-why';
  w.textContent = text;
  return w;
}
const stvChipText = (c: { sem?: string; glob: string }): string => (c.sem ? `${c.sem}, ${c.glob}` : c.glob);
function renderStvScreen(): void {
  const tree = $('stvTree');
  const res = stvResult;
  $('stvReading').hidden = !(stvReading && !stvGroups && !res);
  const failShown = !stvReading && stvReadFailed && !stvGroups && !res;
  $('stvFail').hidden = !failShown;
  if (failShown) $('stvFailText').textContent = t('stv.readFail');
  const empty = !res && !!stvGroups && stvGroups.length === 0;
  $('stvEmpty').hidden = !empty;
  $('btnStvReread').hidden = !!res || stvReading || !stvGroups || stvRunning;
  const items: TreeItem[] = [];
  if (stvGroups && !res) {
    for (const g of stvGroups) {
      const kids: TreeItem[] = [];
      for (const r of g.rows) {
        const cells: HTMLElement[] = [stvSwatch(r), stvName(r.name)];
        const parts: string[] = [r.name];
        if (r.why) {
          const w = t(STV_WHY_KEY[r.why]);
          cells.push(stvWhyEl(w));
          parts.push(w);
        } else for (const c of r.chips) { cells.push(trChip(c.sem ?? c.glob, c.sem ? c.glob : null)); parts.push(stvChipText(c)); }
        const props = r.why ? [] : r.props;
        for (const p of props) parts.push(`${t(STV_PROP_KEY[p.prop])} ${p.pct != null ? t('stv.pctKept', { n: p.pct }) : p.chip ? stvChipText(p.chip) : ''}`.trim());
        const on = stvOn(r);
        kids.push({
          key: `stv:${r.id}`, indent: 8, off: !on, cls: r.why ? 'stv-locked' : undefined, cells, aria: parts.join(', '),
          sw: { state: r.why ? null : on, label: parts.join(', '), onToggle: () => { if (stvRunning || r.why) return; if (stvOff.has(r.id)) stvOff.delete(r.id); else stvOff.add(r.id); renderStvScreen(); } },
        });
        for (const p of props) {
          const pc: HTMLElement[] = [];
          const lead = document.createElement('span');
          lead.className = 'tr-lead';
          lead.setAttribute('aria-hidden', 'true');
          pc.push(lead, stvName(t(STV_PROP_KEY[p.prop])));
          if (p.pct != null) pc.push(stvWhyEl(t('stv.pctKept', { n: p.pct })));
          else if (p.chip) pc.push(trChip(p.chip.sem ?? p.chip.glob, p.chip.sem ? p.chip.glob : null));
          kids.push({ key: `stvp:${r.id}:${p.prop}`, indent: 8, off: !on, cls: 'stv-prop', cells: pc });
        }
      }
      const n = g.rows.length;
      items.push({ key: `stvg:${g.kind}`, head: true, name: t(STV_GROUP_KEY[g.kind]), countText: t('stv.grpCount', { n }), indent: 8, children: kids });
    }
  }
  tree.hidden = !stvGroups || !!res || empty;
  renderTree(tree, items, { collapsed: stvCollapsed, rerender: renderStvScreen, expandLabel: t('tree.expand'), collapseLabel: t('tree.collapse'), locked: stvRunning, look: 'vlike', col: STV_COL });
  // 스타일 줄 · 속성 줄은 머리와 같은 왼쪽 끝(시안 v3) — 트리의 깊이 들여쓰기(인라인)를 덮는다.
  for (const row of Array.from(tree.querySelectorAll<HTMLElement>('.tr[aria-level="2"], .tr.stv-prop'))) row.style.paddingLeft = 'var(--space-2)';
  // 속성 줄(ST-D8)은 스위치 · 정지점이 없다 — 화살표 이동에서 뺀다(스타일 줄 접근성 이름에 그 글을 이었다).
  for (const row of Array.from(tree.querySelectorAll<HTMLElement>('.tr.stv-prop'))) {
    row.removeAttribute('data-tkey');
    row.removeAttribute('tabindex');
    row.setAttribute('role', 'presentation');
    row.setAttribute('aria-hidden', 'true');
  }
  tipTruncatedNames(tree);
  renderStvResult();
  // 아래 고정 줄 — 요약 · [Connect {s} styles] / 결과면 [View variables] · [Done]
  const sum = $('stvSum');
  const run = $('btnStvRun') as HTMLButtonElement;
  $('stvFoot').hidden = empty;
  $('btnStvView').hidden = !res;
  if (res) {
    sum.textContent = '';
    run.textContent = t('stv.doneBtn');
    setLock(run, null);
    run.classList.add('primary', 'ds-btn--primary');
  } else {
    const s = stvGroups ? stvGroups.reduce((a, g) => a + g.rows.filter(stvOn).length, 0) : 0;
    const c = stvGroups ? stvNewCount(stvGroups, stvOn) : 0;
    sum.textContent = !stvGroups ? '' : stvRunning ? t('stv.running') : (c ? t('stv.sum', { c }) : t('stv.sumNone')) + (stvSkipped ? t('stv.sumSkip', { h: stvSkipped }) : '');
    run.textContent = t('stv.run', { s });
    const reason = stvRunning ? t('stv.running') : !stvGroups ? t('stv.reading') : s === 0 ? t('stv.needOn') : null;
    setLock(run, reason ? 'prereq' : null, reason ?? '');
    run.classList.toggle('primary', !reason);
    run.classList.toggle('ds-btn--primary', !reason);
  }
  if (stvFocusPending && stvGroups) {
    stvFocusPending = false;
    if (document.activeElement === $('btnToolBack')) toolEnterFocus();
  }
  syncFootShadow();
}
/** 결과(§4.11b "결과") — 목록 자리에 첫 줄(초록) · reused · skipped(주황, 이유 처음 3개) · failed · 안내. */
function renderStvResult(): void {
  const box = $('stvResult');
  const r = stvResult;
  box.hidden = !r;
  box.replaceChildren();
  if (!r) return;
  const line = (text: string, head: boolean, tone?: 'ok' | 'warn' | 'err', tip?: string): void => {
    const row = document.createElement('div');
    row.className = `tr mk-res stv-res${head ? ' tr-head' : ''}`;
    const sp = document.createElement('span');
    sp.className = `${head ? 'tr-name' : 'tr-cnt'}${tone ? ` stv-${tone}` : ''}`;
    sp.textContent = text;
    if (tip) sp.title = tip;
    row.appendChild(sp);
    box.appendChild(row);
  };
  line(t('stv.done', { s: r.connected, c: r.created }), true, 'ok');
  if (r.reused > 0) line(t('stv.reused', { r: r.reused }), false);
  if (r.skipped.length) {
    const names = r.skipped.slice(0, 3).map((x) => x.name || t(STV_WHY_KEY[x.why]));
    line(t('stv.skipped', { h: r.skipped.length }) + names.map((n) => ` · ${n}`).join(''), false, 'warn', r.skipped.map((x) => `${x.name} — ${t(STV_WHY_KEY[x.why])}`).join('\n'));
  }
  if (r.failed.length) line(t('stv.failed', { f: r.failed.length }), false, 'err', r.failed.map((x) => `${x.name} — ${x.message}`).join('\n'));
  line(t('stv.doneHint'), false);
}
function stvSendRun(m: Extract<UiToCode, { type: 'STV_RUN' }>): void {
  const reqId = ++bindReqSeq;
  stvRunReq = reqId;
  stvRunMsg = m;
  stvRunning = true;
  send({ ...m, reqId });
  renderStvScreen();
}
$('btnStvRun').addEventListener('click', (e) => {
  if (stvResult) { stvResult = null; stvGroups = null; renderStvScreen(); toolRead(); return; } // [Done] — 목록을 다시 읽는다
  if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true' || stvRunning || !stvGroups) return; // 사유는 잠금 처리기가(§2.3)
  const styles = stvGroups.flatMap((g) => g.rows.filter(stvOn).map((r) => ({ id: r.id, sig: r.sig })));
  if (!styles.length) return;
  stvSendRun({ type: 'STV_RUN', styles });
});
$('btnStvReread').addEventListener('click', () => toolRead());
$('btnStvRetry').addEventListener('click', () => { stvReadFailed = false; toolRead(); });
$('btnStvView').addEventListener('click', () => {
  // 변수 탭 · 플러그인 Global 컬렉션으로(§4.11b "결과")
  const g = vmCols.find((c) => c.tier === 1 && c.tierWhy?.kind === 'owned');
  if (g) { sideSel = { kind: 'col', id: g.id }; grpFilter = null; openOnlyCol(g.id); }
  showTab('variables');
});
function stvRetry(): void {
  if (!stvRunMsg) return;
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  stvSendRun(stvRunMsg);
}
/** 스타일 → 변수 응답 — 받으면 true. 옛 번호의 읽기 응답은 삼킨다. */
function toolTakesStv(msg: CodeToUi, rid: number): boolean {
  if (stvReadOwned.has(rid)) {
    stvReadOwned.delete(rid);
    if (rid !== stvReadReq) return true;
    stvReading = false;
    if (msg.type === 'STV_PLAN') {
      stvGroups = msg.groups;
      stvSkipped = msg.skipped;
      stvReadFailed = false;
    } else if (msg.type === 'ERROR') {
      if (!stvGroups) stvReadFailed = true;
      else notify(t('stv.readFail'), 'warning', { tip: msg.message });
    } else return true;
    if (activeTab === 'tools' && toolScreen === 'stv') renderStvScreen();
    return true;
  }
  if (stvRunReq && rid === stvRunReq) {
    if (msg.type === 'STV_RESULT') {
      stvResult = msg;
      if (msg.failed.length) notify(t('stv.failed', { f: msg.failed.length }), 'warning', { tip: msg.failed.map((x) => `${x.name} — ${x.message}`).join('\n') });
    } else if (msg.type === 'ERROR') {
      const fe = explainError(msg.message);
      notify(fe.message, 'error', { tip: msg.message, ...(fe.retryable ? { action: { label: t('common.retry'), run: stvRetry } } : {}) });
    } else return true;
    stvRunReq = 0;
    stvRunning = false;
    renderStvScreen();
    if (stvResult && activeTab === 'tools' && toolScreen === 'stv') ($('btnStvRun') as HTMLButtonElement).focus();
    return true;
  }
  return false;
}

/* ---------- Merge duplicates(ia-v4 §4.13 — B.143) ----------
   읽기(MERGE_READ — 무료) → 탭 알약 · 주의 띠(늘) · 묶음 목록(라디오로 남길 것 · 스위치로 켬) · 아래 줄 → [Merge](Pro — MERGE_RUN) → 결과(목록 자리).
   카드 없음(§2.8) — 묶음 머리는 위 1px 선, 줄은 높이로만. */
const MG_WHY_KEY: Record<MgSkipWhy, string> = { proto: 'mg.whyProto', prop: 'mg.whyProp', gradient: 'mg.whyGradient', ext: 'mg.whyExt', changed: 'mg.whyChanged' };
const MG_STYLE_KIND: Partial<Record<MgGroup['kind'], string>> = { paint: 'stv.grpColor', textStyle: 'stv.grpText', effect: 'stv.grpEffect' };
const mgRankKey = (g: MgGroup): string => `${g.tab}\n${g.key}`;
const mgKeepId = (g: MgGroup): string => keepOf(g, mgKeep[g.tab].get(g.key));
const mgWhyOf = (g: MgGroup): MgWhy | null => skipWhy(g, mgKeepId(g));
const mgOn = (g: MgGroup): boolean => !mgWhyOf(g) && !mgOff[g.tab].has(g.key);
/** 그 탭 묶음 — 읽은 때 순서(mgRank)로, 켤 수 있는 것 · 건너뜀으로 나눔. */
function mgSplit(tab: MgTab): { open: MgGroup[]; skipped: MgGroup[] } {
  const gs = mgPlan ? [...mgPlan[tab]].sort((a, b) => (mgRank.get(mgRankKey(a)) ?? 0) - (mgRank.get(mgRankKey(b)) ?? 0)) : [];
  return { open: gs.filter((g) => !mgWhyOf(g)), skipped: gs.filter((g) => !!mgWhyOf(g)) };
}
/** 조용한 읽기 — 결과 화면 · 실행 중 · 읽는 중이면 보내지 않고, 다른 쓰기 중이면 미룬다(T-P24 ① · MG-P7). */
function mgRead(): void {
  if (mgResult || mgRunning || mgReading) { toolDeferred = false; return; }
  if (writeLockReason()) { toolDeferred = true; return; }
  toolDeferred = false;
  const reqId = ++bindReqSeq;
  mgReadReq = reqId;
  mgReadOwned.add(reqId);
  mgReading = true;
  mgStopped = false;
  mgReadErr = null;
  mgProg = { op: 'merge-read', done: 0, total: 0 };
  opSilent = true;
  send({ type: 'MERGE_READ', reqId });
  opSilent = false;
  renderMgScreen();
}
/** 읽은 계획 넣기 — 켬은 기본(건너뜀은 꺼진 채 — 올라와도 꺼짐), 남길 것 기억은 묶음에 그 id가 있을 때만(MG-P5). */
function mgApplyPlan(vars: MgGroup[], styles: MgGroup[]): void {
  mgPlan = { vars, styles };
  mgRank.clear();
  for (const tab of ['vars', 'styles'] as const) {
    const gs = mgPlan[tab];
    const keys = new Set(gs.map((g) => g.key));
    for (const [k, id] of [...mgKeep[tab]]) { const g = gs.find((x) => x.key === k); if (!keys.has(k) || !g?.members.some((m) => m.id === id)) mgKeep[tab].delete(k); }
    mgOff[tab].clear();
    for (const g of gs) if (mgWhyOf(g)) mgOff[tab].add(g.key);
    // 묶음 순서(§4.13): 컬렉션(종류) 순 → 지울 것 쓰임 합 큰 순 → 남길 이름 순 — 읽은 때 한 번 정한다.
    const lsum = (g: MgGroup): number => removesOf(g, mgKeepId(g)).reduce((a, m) => a + m.uses, 0);
    const kname = (g: MgGroup): string => g.members.find((m) => m.id === mgKeepId(g))?.name ?? '';
    const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
    [...gs].sort((a, b) => a.order - b.order || lsum(b) - lsum(a) || byCode(kname(a), kname(b)) || byCode(a.key, b.key)).forEach((g, i) => mgRank.set(mgRankKey(g), i));
  }
}
function onMgProgress(op: 'merge-read' | 'merge-check' | 'merge', done: number, total: number): void {
  if (op === 'merge-read' ? !mgReading : !mgRunning) return;
  mgProg = { op, done, total };
  if (activeTab === 'tools' && toolScreen === 'merge') renderMgProg();
}
/** 목록 자리 진행 띠(§2.8 파랑 띠 + 도는 고리) — 읽기는 [Cancel]. */
function renderMgProg(): void {
  const box = $('mgProg');
  const show = mgReading || mgRunning;
  box.hidden = !show;
  if (!show) { box.replaceChildren(); return; }
  const p = mgProg ?? { op: mgRunning ? 'merge-check' : 'merge-read', done: 0, total: 0 };
  const text = p.op === 'merge' ? t('mg.running', { done: p.done, total: p.total }) : !p.total ? t('unused.loading') : p.op === 'merge-check' ? t('mg.checking', { done: p.done, total: p.total }) : t('unused.reading', { done: p.done, total: p.total });
  let u = box.querySelector<HTMLElement>('.ux');
  if (!u) {
    u = document.createElement('div');
    u.className = 'ux unused-prog';
    u.setAttribute('role', 'status');
    u.setAttribute('aria-live', 'polite');
    const bar = document.createElement('div');
    bar.className = 'bar';
    const fill = document.createElement('div');
    fill.className = 'bar-fill';
    bar.appendChild(fill);
    const row = document.createElement('div');
    row.className = 'row';
    const sp = document.createElement('span');
    sp.className = 'muted';
    row.appendChild(sp);
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'link ds-btn--link';
    cancel.id = 'btnMgCancel';
    cancel.textContent = t('common.cancel');
    cancel.addEventListener('click', () => { if (mgReading) send({ type: 'CANCEL', op: 'merge-read' }); });
    row.appendChild(cancel);
    u.append(bar, row);
    box.replaceChildren(u);
  }
  (u.querySelector('.bar-fill') as HTMLElement).style.width = p.total ? `${Math.round((p.done / p.total) * 100)}%` : '0%';
  (u.querySelector('.row .muted') as HTMLElement).textContent = text;
  ($('btnMgCancel') as HTMLElement).hidden = !mgReading;
}
function mgSwatch(g: MgGroup): HTMLElement {
  const s = document.createElement('span');
  s.setAttribute('aria-hidden', 'true');
  s.className = 'mg-sw';
  if (g.kind === 'textStyle') { s.classList.add('mg-aa'); s.textContent = 'Aa'; }
  else if (g.kind === 'effect') s.classList.add('mg-fx');
  else if (g.swatch) s.style.background = g.swatch;
  else s.classList.add('mg-none');
  return s;
}
function mgMeta(g: MgGroup): string {
  const n = g.members.length;
  const parts = g.tab === 'vars' ? [g.collection ?? '', t('mg.nVars', { n })] : [t(MG_STYLE_KIND[g.kind] ?? 'stv.grpColor'), t('mg.nStyles', { n })];
  if (g.modes && g.modes > 1) parts.push(t('mg.modes', { m: g.modes }));
  return parts.filter(Boolean).join(' · ');
}
/** 묶음 하나 — 머리 줄(견본 · 값 · 컬렉션 · 수 · [⌖] · 스위치) + 구성원 줄(라디오 · 이름 · 쓰임 · Keep/Remove). */
function mgGroupEls(g: MgGroup, gi: number): HTMLElement[] {
  const keep = mgKeepId(g);
  const why = mgWhyOf(g);
  const on = mgOn(g);
  const head = document.createElement('div');
  head.className = `mg-gh${on ? '' : ' mg-off'}`;
  const val = document.createElement('span');
  val.className = 'mg-val';
  val.textContent = g.label;
  val.title = g.label;
  const meta = document.createElement('span');
  meta.className = 'mg-meta';
  meta.textContent = mgMeta(g);
  head.append(mgSwatch(g), val, meta);
  const label = `${g.label} · ${mgMeta(g)}`;
  if (why) {
    const w = document.createElement('span');
    w.className = 'mg-why';
    w.textContent = t(MG_WHY_KEY[why]);
    head.appendChild(w);
  } else {
    const ids = removeLayerIds(g, keep);
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'mg-pick';
    pick.dataset.mgf = `pick:${g.tab}:${g.key}`;
    pick.title = t('mg.select');
    pick.setAttribute('aria-label', `${t('mg.select')} · ${label}`);
    pick.appendChild(icon('crosshair', 'sm'));
    if (!ids.length) pick.setAttribute('aria-disabled', 'true');
    pick.addEventListener('click', () => { if (ids.length) selectNodes(ids, 'list'); });
    head.appendChild(pick);
  }
  const sw = document.createElement('button');
  sw.type = 'button';
  sw.className = 'bv-switch';
  sw.dataset.mgf = `sw:${g.tab}:${g.key}`;
  sw.setAttribute('role', 'switch');
  sw.setAttribute('aria-checked', String(on));
  sw.setAttribute('aria-label', why ? `${label} · ${t(MG_WHY_KEY[why])}` : label);
  const track = document.createElement('span');
  track.className = 'bv-track';
  track.setAttribute('aria-hidden', 'true');
  sw.appendChild(track);
  if (why) setLock(sw, 'prereq', t(MG_WHY_KEY[why]));
  sw.addEventListener('click', () => {
    if (mgRunning || mgWhyOf(g)) return;
    if (mgOff[g.tab].has(g.key)) mgOff[g.tab].delete(g.key);
    else mgOff[g.tab].add(g.key);
    renderMgScreen();
  });
  head.appendChild(sw);
  const els: HTMLElement[] = [head];
  for (const m of g.members) {
    const row = document.createElement('label');
    row.className = 'mg-m';
    const r = document.createElement('input');
    r.type = 'radio';
    r.name = `mg-${g.tab}-${gi}`;
    r.checked = m.id === keep;
    r.dataset.mgf = `r:${g.tab}:${g.key}:${m.id}`;
    const uses = t('mg.uses', { u: m.uses });
    const st = why ? '' : t(m.id === keep ? 'mg.keep' : 'mg.remove');
    r.setAttribute('aria-label', st ? `${m.name}, ${uses}, ${st}` : `${m.name}, ${uses}`);
    r.addEventListener('change', () => {
      if (mgRunning) return;
      const before = !!mgWhyOf(g);
      mgKeep[g.tab].set(g.key, m.id);
      if (before !== !!mgWhyOf(g)) mgOff[g.tab].add(g.key); // 건너뜀 ↔ 위 목록 — 옮겨 가면 꺼진 채(§4.13 MG-P6)
      renderMgScreen();
    });
    const nm = document.createElement('span');
    nm.className = 'mg-name';
    nm.textContent = m.name;
    nm.title = m.name;
    const us = document.createElement('span');
    us.className = 'mg-uses';
    us.textContent = uses;
    const stEl = document.createElement('span');
    stEl.className = `mg-st${!why && m.id === keep ? ' mg-keep' : ''}`;
    stEl.textContent = st;
    row.append(r, nm, us, stEl);
    els.push(row);
  }
  return els;
}
function renderMgScreen(): void {
  const res = mgResult;
  const busy = mgReading || mgRunning;
  const { open, skipped } = mgSplit(mgTab);
  const listShown = !!mgPlan && !busy && !res;
  // 탭 알약 — 숫자 = 켤 수 있는 묶음 수(건너뜀은 넣지 않음), 모르면 이름만
  for (const tab of ['vars', 'styles'] as const) {
    const b = $(tab === 'vars' ? 'mgTabVars' : 'mgTabStyles');
    const key = tab === 'vars' ? 'mg.tabVars' : 'mg.tabStyles';
    (b.querySelector('.mg-tl') as HTMLElement).textContent = t(key, { n: '' }).trim();
    (b.querySelector('.n') as HTMLElement).textContent = mgPlan && !mgReading ? String(mgSplit(tab).open.length) : '';
    b.setAttribute('aria-selected', String(mgTab === tab));
    b.tabIndex = mgTab === tab ? 0 : -1;
    if (mgRunning || res) b.setAttribute('aria-disabled', 'true');
    else b.removeAttribute('aria-disabled');
  }
  $('btnMgReread').hidden = !!res || busy || !!mgReadErr || !(mgPlan || mgStopped);
  const hint = $('mgHint');
  hint.hidden = !listShown || open.length === 0;
  hint.textContent = t(mgTab === 'vars' ? 'mg.sumVars' : 'mg.sumStyles');
  renderMgProg();
  $('mgStopped').hidden = !(mgStopped && !busy && !res);
  const failShown = !!mgReadErr && !busy && !res;
  $('mgFail').hidden = !failShown;
  if (failShown) $('mgFailText').textContent = `${t('mg.readErr')} — ${explainError(mgReadErr!).message}`;
  const empty = listShown && open.length === 0 && skipped.length === 0;
  $('mgEmpty').hidden = !empty;
  $('mgEmptyText').textContent = t(mgTab === 'vars' ? 'mg.emptyVars' : 'mg.emptyStyles');
  // 목록 — 다시 그려도 포커스는 같은 요소로
  const list = $('mgList');
  const focusKey = (document.activeElement as HTMLElement | null)?.dataset?.mgf;
  const els: HTMLElement[] = [];
  if (listShown && !empty) {
    open.forEach((g, i) => els.push(...mgGroupEls(g, i)));
    if (skipped.length) {
      const sh = document.createElement('div');
      sh.className = 'mg-skh';
      sh.textContent = t('mg.skippedHead', { k: skipped.length });
      els.push(sh);
      skipped.forEach((g, i) => els.push(...mgGroupEls(g, open.length + i)));
    }
  }
  list.replaceChildren(...els);
  list.hidden = !els.length;
  if (focusKey) list.querySelector<HTMLElement>(`[data-mgf="${CSS.escape(focusKey)}"]`)?.focus();
  tipTruncatedNames(list);
  renderMgResult();
  // 아래 고정 줄 — 요약 · [Merge {g} groups](무료 🔒) / 결과면 [View variables] · [Done]
  const foot = $('mgFoot');
  foot.hidden = !(listShown && !empty) && !mgRunning && !res;
  const sum = $('mgSum');
  const run = $('btnMgRun') as HTMLButtonElement;
  $('btnMgView').hidden = !res || res.tab !== 'vars';
  if (res) {
    sum.textContent = '';
    run.textContent = t('stv.doneBtn');
    setLock(run, null);
  } else {
    const s = mergeSums(open, mgOn, mgKeepId);
    sum.textContent = mgRunning ? '' : t('mg.sum', { r: s.r, l: s.l });
    run.textContent = `${isPaid ? '' : `${PAID_LOCK} `}${t('mg.run', { g: s.g })}`;
    const reason = mgRunning ? t('op.merge') : s.g === 0 ? '' : null;
    setLock(run, !isPaid ? 'paid' : reason != null ? 'prereq' : null, reason ?? '');
  }
  syncFootShadow();
}
/** 결과(§4.13 "결과") — 첫 줄 초록(g = 0이면 주황 Nothing merged) · skipped · failed · ⌘Z 안내(합친 것이 있을 때) · 묶음마다 줄(처음 20). */
function renderMgResult(): void {
  const box = $('mgResult');
  const r = mgResult;
  box.hidden = !r;
  box.replaceChildren();
  if (!r) return;
  const line = (text: string, tone: 'ok' | 'warn' | null, tip?: string): void => {
    const row = document.createElement('div');
    row.className = 'mg-res';
    const sp = document.createElement('span');
    sp.className = tone === 'ok' ? 'mg-ok' : tone === 'warn' ? 'mg-warn2' : 'mg-dim'; // 안내 줄은 회색(§4.13 "결과")
    sp.textContent = text;
    if (tip) sp.title = tip;
    row.appendChild(sp);
    box.appendChild(row);
  };
  if (r.merged > 0) line(t('mg.done', { g: r.merged, r: r.removed, l: r.moved }), 'ok');
  else line(t('mg.doneNone'), 'warn');
  if (r.skipped.length) {
    const whys = [...new Set(r.skipped.map((x) => t(MG_WHY_KEY[x.why])))];
    line(t('mg.skipped', { h: r.skipped.length }) + whys.map((w) => ` · ${w}`).join(''), 'warn', r.skipped.map((x) => `${x.name} — ${t(MG_WHY_KEY[x.why])}`).join('\n'));
  }
  if (r.failed.length) {
    const tip = r.failed.map((x) => `${x.name} — ${x.message}${x.unrestored ? ` · ${t('mg.restoreFail', { n: x.unrestored })}` : ''}`).join('\n');
    line(t('mg.failed', { f: r.failed.length }), 'warn', tip);
  }
  if (r.merged > 0) line(t('mg.undoHint'), null); // MG-P9 — 실기 ②(⌘Z 한 번에 전부 돌아옴) 통과 뒤 넣음(2026-12-23)
  const CAP = 20;
  for (const row of r.rows.slice(0, CAP)) {
    const el = document.createElement('div');
    el.className = 'mg-res';
    const k = document.createElement('span');
    k.className = 'mg-k';
    k.textContent = row.keep;
    k.title = row.keep;
    const gone = document.createElement('span');
    gone.className = 'mg-gone';
    gone.textContent = row.removed.join(' · ');
    gone.title = row.removed.join('\n');
    const mv = document.createElement('span');
    mv.className = 'mg-mv';
    mv.textContent = t('mg.resMoved', { l: row.moved });
    el.append(k, gone, mv);
    box.appendChild(el);
  }
  if (r.rows.length > CAP) {
    const more = document.createElement('div');
    more.className = 'mg-res';
    const sp = document.createElement('span');
    sp.className = 'mg-more';
    sp.textContent = t('mg.more', { k: r.rows.length - CAP });
    more.appendChild(sp);
    box.appendChild(more);
  }
}
function mgSetTab(tab: MgTab): void {
  if (mgRunning || mgResult || tab === mgTab) return;
  mgTab = tab;
  renderMgScreen();
}
$('mgTabs').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-mg-tab]');
  if (b) mgSetTab(b.dataset.mgTab as MgTab);
});
$('mgTabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  mgSetTab(mgTab === 'vars' ? 'styles' : 'vars');
  $(mgTab === 'vars' ? 'mgTabVars' : 'mgTabStyles').focus();
});
$('btnMgRun').addEventListener('click', (e) => {
  if (mgResult) { mgResult = null; renderMgScreen(); toolRead(); return; } // [Done] — 목록을 다시 읽는다
  if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true' || mgRunning || !mgPlan) return; // 사유는 잠금 처리기가(§2.3 — 무료면 showPaidReason)
  const groups = mgSplit(mgTab).open.filter(mgOn).map((g) => {
    const keepId = mgKeepId(g);
    return { key: g.key, keepId, removeIds: removesOf(g, keepId).map((m) => m.id) };
  });
  if (!groups.length) return;
  const reqId = ++bindReqSeq;
  mgRunReq = reqId;
  mgRunning = true;
  mgProg = { op: 'merge-check', done: 0, total: 0 };
  send({ type: 'MERGE_RUN', reqId, tab: mgTab, groups });
  renderMgScreen();
});
$('btnMgReread').addEventListener('click', () => toolRead());
$('btnMgRetry').addEventListener('click', () => { mgReadErr = null; toolRead(); });
$('btnMgView').addEventListener('click', () => showTab('variables'));
/** Merge duplicates 응답 — 받으면 true. 옛 번호의 읽기 응답은 삼킨다. */
function toolTakesMerge(msg: CodeToUi, rid: number): boolean {
  if (mgReadOwned.has(rid)) {
    mgReadOwned.delete(rid);
    if (rid !== mgReadReq) return true;
    mgReading = false;
    mgProg = null;
    if (msg.type === 'MERGE_PLAN') {
      if (msg.cancelled) { mgStopped = true; mgPlan = null; }
      else mgApplyPlan(msg.vars, msg.styles);
    } else if (msg.type === 'ERROR') {
      mgReadErr = msg.message;
      mgPlan = null;
    } else return true;
    if (activeTab === 'tools' && toolScreen === 'merge') renderMgScreen();
    return true;
  }
  if (mgRunReq && rid === mgRunReq) {
    mgRunReq = 0;
    mgRunning = false;
    mgProg = null;
    if (msg.type === 'MERGE_RESULT') {
      mgResult = msg;
      mgTab = msg.tab;
    } else if (msg.type === 'ERROR') {
      notify(t('status.failed', { op: t('op.merge') }), 'error', { tip: msg.message });
      // 묶음 밖 예외 — 앞 묶음은 이미 합쳐졌을 수 있다. 이 화면에 있으면 목록을 다시 읽는다(MG-P7 예외).
      if (activeTab === 'tools' && toolScreen === 'merge') { renderMgScreen(); toolRead(); return true; }
    } else if (msg.type === 'PREMIUM_REQUIRED') showPaidReason();
    else { mgRunReq = rid; mgRunning = true; return true; }
    if (activeTab === 'tools' && toolScreen === 'merge') {
      renderMgScreen();
      if (mgResult) ($('btnMgRun') as HTMLButtonElement).focus();
    }
    return true;
  }
  return false;
}

/* ---------- Arrange variants(ia-v4 §4.12 — B.130) ----------
   고른 것 조용히 읽기(AV_PEEK) → Set 줄 · 고르개 · 칸 수 → [Arrange](AV_ARRANGE) · [Undo arrange](AV_UNDO). 결과는 Toast(T-D10). 전부 무료(AV-D1). */
let avSet: AvSetInfo | null = null;
let avReason: AvBlock | null = null;
let avAxes: { cols: string; rows: string | null } | null = null;
let avAxesFor = '';
let avLabelsOn = true; // 세션 기억(§4.12 ③ — 창을 다시 열면 켬)
let avReadReq = 0;
const avReadOwned = new Set<number>();
let avRunReq = 0;
let avRunMsg: Extract<UiToCode, { type: 'AV_ARRANGE' }> | null = null;
let avUndoReq = 0;
function avEnter(): void {
  avSet = null;
  avReason = null;
  renderAvScreen();
}
function avEnterFocus(): void {
  if (avSet) ($('avCols') as HTMLSelectElement).focus();
  else $('btnToolBack').focus();
}
/** 조용한 읽기 — 쓰기 중이면 미룬다(T-P24 ①). toolRead가 작은 창 · 탭을 본다. */
function avRead(): void {
  if (writeLockReason()) { toolDeferred = true; return; }
  toolDeferred = false;
  const reqId = ++bindReqSeq;
  avReadReq = reqId;
  avReadOwned.add(reqId);
  opSilent = true;
  send({ type: 'AV_PEEK', reqId });
  opSilent = false;
}
const avAxisLabel = (s: AvSetInfo, name: string): string => `${name} (${s.props.find((p) => p.name === name)?.values.length ?? 0})`;
function avFillSelect(sel: HTMLSelectElement, s: AvSetInfo, value: string | null, withNone: boolean): void {
  const opts: [string, string][] = s.props.map((p) => [p.name, avAxisLabel(s, p.name)]);
  if (withNone) opts.unshift(['', t('av.none')]);
  sel.replaceChildren(...opts.map(([v, txt]) => { const o = document.createElement('option'); o.value = v; o.textContent = txt; return o; }));
  sel.value = value ?? '';
}
function renderAvScreen(): void {
  const s = avSet;
  const reading = !s && !avReason;
  const blockText = reading ? t('av.reading') : avReason ? t(`av.block.${avReason}`) : '';
  $('avEmpty').hidden = !!s;
  $('avEmptyText').textContent = blockText;
  $('avNoneHint').hidden = !!s || reading || avReason !== 'none'; // B.146 NS-D9 — 선택 없음일 때만
  $('avBody').hidden = !s;
  $('avFootCount').textContent = s ? t('av.footCount', { n: s.variants.length }) : '';
  if (s && avAxes) {
    $('avSetName').textContent = s.name;
    const names = s.props.map((p) => p.name);
    const shown = names.length > 4 ? `${names.slice(0, 3).join(' · ')} +${names.length - 3}` : names.join(' · ');
    $('avSetMeta').textContent = t('av.setMeta', { props: shown, n: s.variants.length });
    $('avSetName').title = s.name;
    avFillSelect($('avCols') as HTMLSelectElement, s, avAxes.cols, false);
    avFillSelect($('avRows') as HTMLSelectElement, s, avAxes.rows, true);
    const g = avGroupProps(s.props, avAxes.cols, avAxes.rows);
    $('avGroups').textContent = g.length ? g.map((p) => avAxisLabel(s, p.name)).join(' · ') : t('av.none');
    ($('avLabels') as HTMLInputElement).checked = avLabelsOn;
    const { cells, empty } = avCounts(s, avAxes.cols, avAxes.rows);
    $('avCells').textContent = t('av.cells', { c: cells }) + (empty ? t('av.emptyPart', { e: empty }) : '');
    $('avEmptyNote').hidden = !empty;
    $('avUndoLine').hidden = !s.undo;
  }
  const run = $('btnAvRun');
  const reason = s ? null : blockText;
  setLock(run, reason ? 'prereq' : null, reason ?? '');
  run.classList.toggle('primary', !reason);
  run.classList.toggle('ds-btn--primary', !reason);
  syncFootShadow();
}
$('avCols').addEventListener('change', (e) => {
  if (!avAxes) return;
  avAxes = avPick(avAxes, 'cols', (e.currentTarget as HTMLSelectElement).value);
  renderAvScreen();
});
$('avRows').addEventListener('change', (e) => {
  if (!avAxes) return;
  const v = (e.currentTarget as HTMLSelectElement).value;
  avAxes = avPick(avAxes, 'rows', v === '' ? null : v);
  renderAvScreen();
});
$('avLabels').addEventListener('change', (e) => { avLabelsOn = (e.currentTarget as HTMLInputElement).checked; });
function avSendRun(m: Extract<UiToCode, { type: 'AV_ARRANGE' }>): void {
  const reqId = ++bindReqSeq;
  avRunReq = reqId;
  avRunMsg = m;
  send({ ...m, reqId });
}
function avSendUndo(setId: string): void {
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; } // Toast 동작은 대기 잠금에 넣을 수 없어 여기서(§4.12 ⑥)
  const reqId = ++bindReqSeq;
  avUndoReq = reqId;
  send({ type: 'AV_UNDO', reqId, setId });
}
$('btnAvRun').addEventListener('click', (e) => {
  if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true' || !avSet || !avAxes) return; // 사유는 잠금 처리기가(§2.3)
  avSendRun({ type: 'AV_ARRANGE', setId: avSet.id, cols: avAxes.cols, rows: avAxes.rows, labels: avLabelsOn, sig: avSet.variants.map((v) => v.id) });
});
$('btnAvUndo').addEventListener('click', (e) => {
  if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true' || !avSet) return;
  avSendUndo(avSet.id);
});
function avRetry(): void {
  if (!avRunMsg) return;
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  avSendRun(avRunMsg);
}
/** 지금 화면이 보이면 다시 읽는다(오류 'changed' 뒤 — AV-P16). */
function avReread(): void {
  if (activeTab === 'tools' && toolScreen === 'arrange') toolRead();
}
/** Arrange variants 응답 — 받으면 true. 옛 번호의 읽기 응답은 삼킨다. */
function toolTakesAv(msg: CodeToUi, rid: number): boolean {
  if (avReadOwned.has(rid)) {
    avReadOwned.delete(rid);
    if (rid !== avReadReq) return true;
    if (msg.type === 'AV_STATE') {
      avSet = msg.set ?? null;
      avReason = msg.set ? null : msg.reason ?? 'error';
      if (avSet) {
        // 같은 Set이면 고른 축을 둔다(없어진 축이면 처음 값) · 다른 Set이면 처음 값(AV-D4)
        if (!avAxes || avAxesFor !== avSet.id || !avAxesValid(avSet.props, avAxes)) avAxes = avAutoAxes(avSet.props);
        avAxesFor = avSet.id;
      }
    } else if (msg.type === 'ERROR') {
      avSet = null;
      avReason = 'error';
    } else return true;
    if (activeTab === 'tools' && toolScreen === 'arrange') renderAvScreen();
    return true;
  }
  if (avRunReq && rid === avRunReq) {
    if (msg.type === 'AV_ARRANGE_RESULT') {
      const setId = avRunMsg?.setId ?? '';
      const skipped = msg.labels === 'skipFont' || msg.labels === 'skipParent';
      const text = t('av.done', { n: msg.n }) + (msg.e ? t('av.donePart', { e: msg.e }) : '') + (skipped ? t('av.warn.skipped') : '');
      const tip = msg.labels === 'skipFont' ? t('av.warn.font') : msg.labels === 'skipParent' ? t('av.warn.parentLayout') : '';
      notify(text, skipped ? 'warning' : 'success', { action: { label: t('av.undo'), run: () => avSendUndo(setId) }, ...(tip ? { tip } : {}) });
    } else if (msg.type === 'ERROR') {
      if (msg.code === 'changed') { notify(t('av.err.changed'), 'error'); avReread(); }
      else {
        const fe = explainError(msg.message);
        notify(fe.message, 'error', { tip: msg.message, ...(fe.retryable ? { action: { label: t('common.retry'), run: avRetry } } : {}) });
      }
    } else return true;
    avRunReq = 0;
    return true;
  }
  if (avUndoReq && rid === avUndoReq) {
    if (msg.type === 'AV_UNDONE') notify(t('av.undone', { n: msg.n }), 'success');
    else if (msg.type === 'ERROR') {
      if (msg.code === 'changed') { notify(t('av.err.undoChanged'), 'error'); avReread(); }
      else { const fe = explainError(msg.message); notify(fe.message, 'error', { tip: msg.message }); }
    } else return true;
    avUndoReq = 0;
    return true;
  }
  return false;
}

/* 텍스트 스타일 도구(§4.11a S-6c1 ③-b) — 기본 단계 6줄 · 줄 열쇠는 순번 · 글꼴 · "글자 변수도 만들어 붙이기"(기본 끔). */
const tsFamily = (): string => ($('tsFamily') as HTMLInputElement).value.trim() || DEFAULT_TS_FAMILY;
/** 줄 i의 지금 값(이름은 그 줄의 고친 이름). */
function tsSpecAt(i: number): TextStyleSpec {
  const base = rampToSpecs(tsFamily())[i];
  return { ...base, name: tsRows?.[i]?.name ?? base.name };
}
/** 같은 스타일 — 이름 · 값(tsSig) · 단위가 모두 같다(T-P20 — tsSig는 줄 높이를 px로 환산하므로 단위를 따로 본다). */
function tsSame(e: ExistingStyleSig, sp: TextStyleSpec): boolean {
  return e.name === sp.name && e.sig === tsSig(sp) && (e.lineHeightPercent ?? 0) === (sp.lineHeightPercent ?? 0) && (e.letterSpacingPercent ?? 0) === (sp.letterSpacingPercent ?? 0);
}
/** 줄 짓기(T-P20) — 기본 단계와 같은 스타일은 예약에서 빼고 "있음"으로 처음 끔. */
function tsBuild(): void {
  const base = rampToSpecs(tsFamily());
  const reserved = tsExisting.filter((e) => !base.some((b) => tsSame(e, b))).map((e) => e.name);
  const specs = rampToSpecs(tsFamily(), reserved);
  tsRows = specs.map((sp) => ({ name: sp.name, on: !tsExisting.some((e) => tsSame(e, sp)) }));
  tsEditIdx = null;
}
const tsHas = (i: number): boolean => tsExisting.some((e) => tsSame(e, tsSpecAt(i)));
/** 켠 줄의 겹침 — 켠 줄끼리 같은 이름(dup) · 같은 스타일이 아닌 기존 이름(exists). 끈 줄은 보지 않는다. */
function tsConflict(i: number): 'dup' | 'exists' | null {
  if (!tsRows?.[i]?.on) return null;
  const sp = tsSpecAt(i);
  if (tsRows.some((r, j) => j !== i && r.on && r.name === sp.name)) return 'dup';
  if (tsExisting.some((e) => e.name === sp.name && !tsSame(e, sp))) return 'exists';
  return null;
}
function tsEditInput(i: number): HTMLElement {
  const inp = document.createElement('input');
  inp.className = 'tr-edit';
  inp.value = tsRows![i].name;
  inp.setAttribute('aria-label', t('make.tsEditAria'));
  let done = false;
  const finish = (save: boolean): void => {
    if (done) return;
    done = true;
    const v = inp.value.trim();
    if (save && v && tsRows?.[i]) tsRows[i].name = v;
    tsEditIdx = null;
    renderTsScreen();
    focusRow($('tsTree'), `ts:${i}`);
  };
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
  });
  inp.addEventListener('blur', () => finish(true));
  requestAnimationFrame(() => { inp.focus(); inp.select(); });
  return inp;
}
function tsStartEdit(i: number): void {
  if (tsRunning) return;
  tsEditIdx = i;
  renderTsScreen();
}
/** 화면 그리기 — 읽는 중 · 첫 읽기 실패 · 트리 · 아래 고정 버튼(잠금 순서: 읽는 중 → 실패 → 켠 줄 0 → dup → exists). */
function renderTsScreen(): void {
  if (tsSel || tsSelReq) { renderTsSel(); return; }
  tsShowMode(false, false);
  const tree = $('tsTree');
  tsSetReadingText(false);
  $('tsReading').hidden = !(tsReading && !tsRows);
  $('tsFail').hidden = !(!tsReading && tsReadFailed && !tsRows);
  ($('tsFamily') as HTMLInputElement).readOnly = tsRunning;
  ($('tsMakeVars') as HTMLInputElement).disabled = tsRunning;
  const items: TreeItem[] = [];
  if (tsRows) {
    tsRows.forEach((r, i) => {
      const sp = tsSpecAt(i);
      const cells: HTMLElement[] = [trLeadAa()];
      if (tsEditIdx === i) cells.push(tsEditInput(i));
      else {
        const chip = trChip(r.name, tsSummary(sp));
        const c = tsConflict(i);
        if (c) { chip.classList.add('dup'); chip.title = t(c === 'dup' ? 'make.tsDup' : 'make.tsExists'); }
        chip.querySelector('.al')!.addEventListener('dblclick', () => tsStartEdit(i));
        cells.push(chip);
      }
      if (tsHas(i)) cells.push(mkTag(t('make.tagHas'), t('tools.tsHasTip')));
      items.push({
        key: `ts:${i}`, indent: 8, off: !r.on, cells, onEdit: () => tsStartEdit(i),
        sw: { state: r.on, label: t('make.rowAria', { name: r.name }), onToggle: () => { if (tsRunning || !tsRows) return; tsRows[i].on = !tsRows[i].on; renderTsScreen(); } },
      });
    });
  }
  tree.hidden = !tsRows;
  renderTree(tree, items, { collapsed: tsCollapsed, rerender: renderTsScreen, expandLabel: t('tree.expand'), collapseLabel: t('tree.collapse'), locked: tsRunning, look: 'vlike', col: MAKE_COL });
  const k = tsRows ? tsRows.filter((r) => r.on).length : 0;
  const btn = $('btnTsMake') as HTMLButtonElement;
  btn.textContent = t('tools.tsMake', { k });
  const conflict = tsRows ? tsRows.map((_, i) => tsConflict(i)).find((c) => c) ?? null : null;
  const reason = !tsRows ? (tsReadFailed && !tsReading ? t('tools.tsReadFail') : t('tools.tsReading')) : k === 0 ? t('tools.tsNeedOn') : conflict === 'dup' ? t('make.tsDup') : conflict === 'exists' ? t('make.tsExists') : null;
  setLock(btn, reason ? 'prereq' : null, reason ?? '');
  btn.classList.toggle('primary', !reason);
  btn.classList.toggle('ds-btn--primary', !reason);
  if (tsFocusPending && tsRows) {
    tsFocusPending = false;
    if (document.activeElement === $('btnToolBack')) focusRow(tree, 'ts:0');
  }
}
($('tsFamily') as HTMLInputElement).addEventListener('input', () => renderTsScreen()); // 값 요약 · "있음" · 겹침만 다시(T-P25 — 이름 · 스위치는 그대로)
$('btnTsRetry').addEventListener('click', () => {
  tsReadFailed = false;
  toolRead();
});
/* ---------- TS-S [읽기] · 읽은 모습(§4.11a "TS-S") ---------- */
const tsSelOn = (sig: string): boolean => tsSelUser.get(sig) ?? true;
const tsSelName = (sp: TextStyleSpec): string => tsSelNames.get(tsSig(sp)) ?? sp.name;
/** 새로 들어옴 — 읽은 모습 · 읽던 번호를 버린다(고친 이름만 남음 — T-D28). */
function tsSelReset(): void {
  tsSel = null;
  tsSelReq = 0;
  tsSelSent = null;
  tsSelUser.clear();
  tsSelEditSig = null;
}
/** [읽기] 잠금만 — 목록 기준이 바뀔 때도 이것만 부른다(줄 · 이름 칸은 그대로). */
function tsReadLock(): void {
  const reason = tsSelReq ? t('v4.reading') : !baseline ? t('status.noSelection') : null;
  setLock($('btnTsRead'), reason ? 'prereq' : null, reason ?? '');
}
/** 모습별 보이는 줄 — 안내 글 · 읽기 줄 글 · 글꼴 줄(읽은 뒤 · 읽는 중 숨김) · 체크 줄(읽는 중 숨김). */
function tsShowMode(sel: boolean, reading: boolean): void {
  const hint = $('tsHint');
  const hk = sel ? 'tools.tsHintSel' : 'tools.tsHint';
  hint.dataset.i18n = hk;
  hint.textContent = t(hk);
  $('tsReadNote').hidden = sel;
  $('tsReadFrom').hidden = !sel;
  if (sel && tsSel) { $('tsReadName').textContent = tsSel.label; $('tsReadFrom').title = tsSel.label + t('tools.tsReadFrom'); }
  $('tsFamilyRow').hidden = sel || reading;
  $('tsVarsRow').hidden = reading;
  $('tsEmpty').hidden = true;
  tsReadLock();
}
/** "…읽는 중" 글 — 기본 첫 읽기 "스타일을 읽는 중…" / [읽기] "선택을 읽는 중…"(data-i18n도 바꿔 정적 라벨 다시 넣기가 덮지 않게). */
function tsSetReadingText(sel: boolean): void {
  const el = $('tsReading');
  const k = sel ? 'v4.reading' : 'tools.tsReading';
  el.dataset.i18n = k;
  el.textContent = t(k);
}
/** [읽기] 보내기 — 조용히(OPS 밖) · 300개 규칙 없음 · markReadFull 부르지 않음(R9-D1 읽은 기준 아님). */
function tsSelSend(base: TsSelBase): void {
  const reqId = ++bindReqSeq;
  tsSelReq = reqId;
  tsSelSent = base;
  tsSelOwned.add(reqId);
  tsSelEditSig = null;
  opSilent = true;
  send({ type: 'SCAN_TEXT_STYLES', nodeIds: base.ids, reqId, make: true });
  opSilent = false;
  renderTsScreen();
}
/** 오류 Toast [다시 시도] — 실패한 읽기의 기준으로(그 사이 기준이 바뀌었어도). 쓰기 중이면 사유만. */
function tsSelRetry(base: TsSelBase): void {
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  if (activeTab !== 'tools' || toolScreen !== 'ts' || !isPaid || isMini || tsRunning || tsSelReq) return;
  tsSelSend(base);
}
$('btnTsRead').addEventListener('click', (e) => {
  if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true' || tsRunning || tsSelReq || !baseline) return; // 사유는 잠금 처리기가(§2.3)
  const open = $('tsTree').querySelector<HTMLInputElement>('input.tr-edit');
  if (open) open.blur();
  tsSelSend({ ids: baseline.ids.slice(), key: baseKey(), label: baseLabel() });
});
function tsSelConflict(sp: TextStyleSpec): 'dup' | 'exists' | null {
  if (!tsSel) return null;
  const sig = tsSig(sp);
  if (!tsSelOn(sig)) return null;
  const name = tsSelName(sp);
  if (tsSel.styles.some((o) => o !== sp && tsSelOn(tsSig(o)) && tsSelName(o) === name)) return 'dup';
  if (tsSel.existing.some((ex) => ex.name === name && ex.sig !== sig)) return 'exists';
  return null;
}
function tsSelEditInput(sp: TextStyleSpec): HTMLElement {
  const sig = tsSig(sp);
  const inp = document.createElement('input');
  inp.className = 'tr-edit';
  inp.value = tsSelName(sp);
  inp.setAttribute('aria-label', t('make.tsEditAria'));
  let done = false;
  const finish = (save: boolean): void => {
    if (done) return;
    done = true;
    const v = inp.value.trim();
    if (save && v) { if (v === sp.name) tsSelNames.delete(sig); else tsSelNames.set(sig, v); }
    tsSelEditSig = null;
    renderTsScreen();
    focusRow($('tsTree'), `t:${sig}`);
  };
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
  });
  inp.addEventListener('blur', () => finish(true));
  requestAnimationFrame(() => { inp.focus(); inp.select(); });
  return inp;
}
function tsSelStartEdit(sig: string): void {
  if (tsRunning || tsSelReq) return;
  tsSelEditSig = sig;
  renderTsScreen();
}
/** 읽은 모습 · [읽기] 읽는 중 그리기(③ · ④) — 줄은 만들기 화면 Text Style 탭과 같은 모양. 잠금 순서: 읽는 중 → 만들 글자 없음 → 켠 줄 0 → dup → exists. */
function renderTsSel(): void {
  const reading = !!tsSelReq;
  const sel = !!tsSel;
  tsShowMode(sel, reading);
  tsSetReadingText(true);
  $('tsReading').hidden = !reading;
  $('tsFail').hidden = true; // 기본 모습의 첫 읽기 실패 띠 — [읽기]가 오류로 끝나 기본으로 돌아오면 renderTsScreen 기본 길이 다시 보인다
  ($('tsMakeVars') as HTMLInputElement).disabled = tsRunning;
  const tree = $('tsTree');
  const items: TreeItem[] = [];
  const zero = !!tsSel && !tsSel.styles.length;
  if (tsSel && !reading) {
    for (const x of withDecimals(tsSel.styles, tsSel.decimal)) {
      if ('decimal' in x) {
        const c = x.decimal;
        const sum = tsSummary(c);
        const why = document.createElement('span');
        why.className = 'tr-sub ts-why';
        why.textContent = t('textStyle.decimalRow');
        items.push({ key: `td:${tsSig(c)}`, indent: 8, cls: 'ts-decimal', cells: [trLeadAa(), mkTsPlaces(c.count), trChip(null, sum)], right: [why], aria: `${sum} · ${t('textStyle.decimalRow')}` });
        continue;
      }
      const sp = x;
      const sig = tsSig(sp);
      const on = tsSelOn(sig);
      const cells: HTMLElement[] = [trLeadAa(), mkTsPlaces(sp.count)];
      if (tsSelEditSig === sig) cells.push(tsSelEditInput(sp));
      else {
        const chip = trChip(tsSelName(sp), tsSummary(sp));
        const c = tsSelConflict(sp);
        if (c) { chip.classList.add('dup'); chip.title = t(c === 'dup' ? 'make.tsDup' : 'make.tsExists'); }
        chip.querySelector('.al')!.addEventListener('dblclick', () => tsSelStartEdit(sig));
        cells.push(chip);
      }
      if (sp.boundStyleId) cells.push(mkTag(t('make.tagHas'), t('make.tsHasTip')));
      items.push({
        key: `t:${sig}`, indent: 8, off: !on, cells, onEdit: () => tsSelStartEdit(sig),
        sw: { state: on, label: t('make.rowAria', { name: tsSelName(sp) }), onToggle: () => { if (tsRunning || tsSelReq) return; tsSelUser.set(sig, !on); renderTsScreen(); } },
      });
    }
  }
  $('tsEmpty').hidden = reading || !tsSel || tsSel.styles.length > 0 || tsSel.decimal.length > 0;
  tree.hidden = reading || !items.length;
  renderTree(tree, items, { collapsed: tsCollapsed, rerender: renderTsScreen, expandLabel: t('tree.expand'), collapseLabel: t('tree.collapse'), locked: tsRunning, look: 'vlike', col: MAKE_COL });
  const k = tsSel ? tsSel.styles.filter((sp) => tsSelOn(tsSig(sp))).length : tsRows ? tsRows.filter((r) => r.on).length : 0;
  const btn = $('btnTsMake') as HTMLButtonElement;
  btn.textContent = t(sel ? 'tools.tsMakeLink' : 'tools.tsMake', { k });
  const conflict = tsSel ? tsSel.styles.map(tsSelConflict).find((c) => c) ?? null : null;
  const reason = reading ? t('v4.reading') : zero ? t('tools.tsSelZero') : k === 0 ? t('tools.tsNeedOn') : conflict === 'dup' ? t('make.tsDup') : conflict === 'exists' ? t('make.tsExists') : null;
  setLock(btn, reason ? 'prereq' : null, reason ?? '');
  btn.classList.toggle('primary', !reason);
  btn.classList.toggle('ds-btn--primary', !reason);
}
function tsSendMake(m: Extract<UiToCode, { type: 'CREATE_TEXT_STYLES' }>): void {
  const reqId = ++bindReqSeq;
  tsMakeReq = reqId;
  tsMakeMsg = m;
  tsRunning = true;
  send({ ...m, reqId });
  renderTsScreen();
}
$('btnTsMake').addEventListener('click', (e) => {
  // 이름 칸이 열려 있으면 먼저 저장하고 잠금을 다시 본다
  const open = $('tsTree').querySelector<HTMLInputElement>('input.tr-edit');
  if (open) open.blur();
  if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true' || tsRunning) return; // 사유는 잠금 처리기가(§2.3)
  const noVars = !($('tsMakeVars') as HTMLInputElement).checked;
  if (tsSel) {
    // 읽은 모습 — 켠 후보를 만들고 읽은 레이어에 바로 붙인다(T-D26 · 같은 ⌘Z 한 번). 고친 이름은 step을 뺀다(ia-v3 §2.12 12.12 N-D2).
    if (tsSelReq) return;
    const styles = tsSel.styles.filter((sp) => tsSelOn(tsSig(sp))).map((sp) => {
      const name = tsSelName(sp);
      if (name === sp.name) return { ...sp };
      const { step: _step, ...rest } = sp;
      return { ...rest, name };
    });
    tsMakeBase = tsSel.key;
    tsSendMake({ type: 'CREATE_TEXT_STYLES', styles, applyTo: tsSel.ids.slice(), ...(noVars ? { noVars: true } : {}) });
    return;
  }
  if (!tsRows) return;
  const styles = tsRows.map((r, i) => (r.on ? tsSpecAt(i) : null)).filter((x): x is TextStyleSpec => !!x);
  tsMakeBase = null;
  tsSendMake({ type: 'CREATE_TEXT_STYLES', styles, ...(noVars ? { noVars: true } : {}) });
});
function tsRetry(): void {
  if (!tsMakeMsg) return;
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  tsSendMake(tsMakeMsg);
}
function darkRetry(): void {
  if (!darkRunMsg) return;
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  darkSend(darkRunMsg);
}
/** 다크 · 텍스트 스타일 응답(§4.11a S-6c1) — 받으면 true. 옛 번호의 읽기 응답은 삼킨다. */
function toolTakesDarkTs(msg: CodeToUi, rid: number): boolean {
  if (darkReadOwned.has(rid)) {
    darkReadOwned.delete(rid);
    if (rid !== darkReadReq) return true;
    if (msg.type === 'DARK_LIST') {
      darkListLoaded = true;
      darkReadFailed = false;
      darkHasSemantic = msg.hasSemantic;
      darkHasMode = msg.hasDarkMode;
      darkOld = msg.old;
      darkSource = msg.darkSource === true;
      darkRows = msg.rows;
      darkPick = msg.pick?.modes.length ? msg.pick.modes : null;
      darkMultiMode = msg.multiMode !== false;
      darkAdopt = msg.adoptSemantic === true;
    } else if (msg.type === 'ERROR' || msg.type === 'PREMIUM_REQUIRED') {
      if (!darkListLoaded) darkReadFailed = true;
      else notify(t('tools.darkRefreshFail'), 'warning', { tip: msg.type === 'ERROR' ? msg.message : t('status.paid') });
    } else return true;
    refreshDarkPrereq();
    // B.158 — 창을 연 뒤 처음 들어왔을 때는 링크가 응답 뒤에 보인다. 들어온 뒤 사용자가 포커스를 옮기지 않았으면 그때 첫 링크로(stvFocusPending과 같은 꼴).
    if (darkFocusPending) {
      darkFocusPending = false;
      if (activeTab === 'tools' && toolScreen === 'dark' && document.activeElement === $('btnGenDark')) toolEnterFocus();
    }
    return true;
  }
  if (darkRunOwned.has(rid)) {
    if (msg.type === 'VARIABLES') return true; // 실행 뒤 따라오는 목록 — 다크 화면은 DARK_LIST로 본다
    if (msg.type === 'DARK_MODE_RESULT') {
      darkRunOwned.delete(rid);
      if (msg.error) {
        notify(msg.error, 'warning');
        if (msg.darkSource && activeTab === 'tools' && toolScreen === 'dark') toolRead(); // 어두운 기준 거절(B.103 LS-D2) — [Light 만들기] 모습으로
      }
      else if (msg.pickFirst) notify(t('dark.pickFirst'), 'warning'); // B.154 DU-D7 — 바꾼 것 없음
      else if (msg.needMigrate) {
        if (isMini || modalEl || cellEd) darkMigrateLater = msg.needMigrate; // 작은 창은 펼칠 때 · 다른 팝업 · 칸 편집기가 열려 있으면 닫힌 뒤(RA-D8 ②)
        else openDarkMigrate(msg.needMigrate);
      } else {
        const res = darkResultText(msg);
        notify(res.text, res.cls === 'warn' ? 'warning' : 'success', res.tip ? { tip: res.tip } : undefined);
      }
      return true;
    }
    if (msg.type === 'LIGHT_MODE_RESULT') {
      darkRunOwned.delete(rid);
      if (msg.error) {
        notify(msg.error, 'warning');
        if (activeTab === 'tools' && toolScreen === 'dark') toolRead(); // 작업 직후 다시 읽기가 없으니 목록만(errNotDarkSource면 보통 모습으로)
      } else if (msg.pickFirst) notify(t('dark.pickFirst'), 'warning'); // B.154 DU-D7
      else {
        const text =
          (msg.filled > 0 ? t('dark.lightDone', { n: msg.filled }) : t('dark.lightMovedOnly', { m: msg.moved })) +
          (msg.scaleAdded ? t('dark.scalePart', { g: msg.scaleAdded }) : '') +
          darkTailText({ raw: msg.raw }) +
          (msg.frames > 0 ? t('dark.lightFrames', { f: msg.frames }) : '') +
          (msg.framesFailed > 0 ? t('dark.lightFramesFail', { u: msg.framesFailed }) : '');
        notify(text, msg.framesFailed > 0 ? 'warning' : 'success', { tip: t('dark.lightDoneTip') });
      }
      return true;
    }
    if (msg.type === 'ERROR') {
      darkRunOwned.delete(rid);
      const fe = explainError(msg.message);
      notify(fe.message, 'error', { tip: msg.message, ...(fe.retryable ? { action: { label: t('common.retry'), run: darkRetry } } : {}) });
      if (activeTab === 'tools' && toolScreen === 'dark') toolRead(); // 작업 직후 다시 읽기가 돌지 않으므로 — 일부를 바꾼 뒤 오류일 수 있다
      return true;
    }
    if (msg.type === 'PREMIUM_REQUIRED') { darkRunOwned.delete(rid); showPaidReason(); return true; }
    return true;
  }
  if (tsSelOwned.has(rid)) {
    tsSelOwned.delete(rid);
    if (rid !== tsSelReq) return true; // 옛 번호 · 새로 들어와 버린 읽기는 삼킨다
    const sent = tsSelSent!;
    if (msg.type === 'TEXT_STYLE_CANDIDATES') {
      const sigs = new Set(msg.styles.map(tsSig));
      for (const k of Array.from(tsSelUser.keys())) if (!sigs.has(k)) tsSelUser.delete(k); // 새 sig는 켬(없음 = 켬)
      tsSel = { ...sent, styles: msg.styles, decimal: msg.decimalRows ?? [], existing: msg.existing ?? [] };
      tsSelEditSig = null;
    } else if (msg.type === 'ERROR') {
      notify(t('tools.tsSelReadFail'), 'error', { tip: msg.message, action: { label: t('common.retry'), run: () => tsSelRetry(sent) } });
    } else if (msg.type === 'PREMIUM_REQUIRED') showPaidReason();
    else return true;
    tsSelReq = 0;
    tsSelSent = null;
    const focusTree = msg.type === 'TEXT_STYLE_CANDIDATES' && document.activeElement === $('btnTsRead');
    renderTsScreen();
    if (focusTree && tsSel && (tsSel.styles.length || tsSel.decimal.length)) {
      const first = $('tsTree').querySelector<HTMLElement>('[data-tkey]');
      if (first?.dataset.tkey) focusRow($('tsTree'), first.dataset.tkey);
    }
    return true;
  }
  if (tsReadOwned.has(rid)) {
    tsReadOwned.delete(rid);
    if (rid !== tsReadReq) return true;
    tsReading = false;
    if (msg.type === 'TEXT_STYLES_EXISTING') {
      tsExisting = msg.existing;
      tsReadFailed = false;
      if (tsRebuild || !tsRows) tsBuild();
      tsRebuild = false;
    } else if (msg.type === 'ERROR' || msg.type === 'PREMIUM_REQUIRED') {
      if (msg.type === 'PREMIUM_REQUIRED') showPaidReason();
      if (!tsRows) tsReadFailed = true;
      else if (msg.type === 'ERROR') notify(t('tools.tsRefreshFail'), 'warning', { tip: msg.message });
    } else return true;
    renderTsScreen();
    return true;
  }
  if (tsMakeReq && rid === tsMakeReq) {
    if (msg.type === 'TEXT_STYLES_RESULT') {
      const tip = [msg.missing.join('\n'), msg.notes.join('\n')].filter(Boolean).join('\n\n');
      const text = t('tools.tsDone', { c: msg.created, u: msg.updated }) + (msg.bound > 0 ? t('tools.tsDoneBound', { b: msg.bound }) : '') + (msg.applied ? t('wizard.seq.textStylesLinked', { a: msg.applied }) : '') + (msg.missing.length ? t('textStyle.missingN', { k: msg.missing.length }) : '');
      notify(text, msg.missing.length ? 'warning' : 'success', tip ? { tip } : undefined);
      if (tsMakeBase != null) rememberMainsBound(msg.mainsApplied ?? [], tsMakeBase); // 만들기 화면과 같다(§4.1 결정 B)
    } else if (msg.type === 'ERROR') {
      const fe = explainError(msg.message);
      notify(fe.message, 'error', { tip: msg.message, ...(fe.retryable ? { action: { label: t('common.retry'), run: tsRetry } } : {}) });
    } else if (msg.type === 'PREMIUM_REQUIRED') showPaidReason();
    else return true;
    tsMakeReq = 0;
    tsRunning = false;
    renderTsScreen();
    return true;
  }
  return false;
}
const goPalette = (): void => { showTab('tools'); showToolScreen('palette'); };

/* 브랜드 팔레트 — 바꾸면 바로 다시 그림(T-P8) · 바뀌는 값 세기(T-D6) · [변수 {k}개 만들기](Global만 — E1). */
const palBase = (): number => Number(($('base') as HTMLInputElement).value) || 16;
/** 기본 Semantic을 함께 만드는가(B.153 — Pro · 체크 켬). */
const palSemActive = (): boolean => isPaid && palSemPick;
/** 목록 이름 표 — 한 줄 하나 · 앞 10개 + " +{m} more"(T-D6와 같은 모양). */
const palNameTip = (names: readonly string[]): string => names.slice(0, 10).join('\n') + (names.length > 10 ? t('palette.overwriteMore', { m: names.length - 10 }) : '');
/** 입력을 읽어 다시 그린다 — hex가 틀리면 목록 · 키 · 수 그대로(틀린 동안 다른 입력이 바뀌어도). */
function palRedraw(): void {
  const primary = brandHex.value.trim();
  const use2 = ($('useBrand2') as HTMLInputElement).checked;
  const secondary = brand2Hex.value.trim();
  palInvalid = !HEX6.test(primary) ? t('palette.invalidHex') : use2 && !HEX6.test(secondary) ? t('palette.invalidHex2') : null;
  if (!palInvalid) {
    const harmony = ($('harmony') as HTMLSelectElement).value as Harmony;
    const neutral = ($('incNeutral') as HTMLInputElement).checked;
    const status = ($('incStatus') as HTMLInputElement).checked;
    palP = generatePalette({ brand: { primary, secondary: use2 ? secondary : undefined }, harmony: use2 ? harmony : undefined, includeNeutral: neutral, includeStatus: status });
    // 세는 키에 기본 Semantic(체크 · 요금제)도 — 바뀌면 다시 센다(B.153 PS-D4)
    const key = [primary.toLowerCase(), neutral, status, use2 ? `${secondary.toLowerCase()}|${harmony}` : '-', palSemActive() ? 'S' : '-'].join('|');
    if (key !== palKey) {
      palKey = key;
      clearTimeout(palTimer);
      if (palCountedKey !== null || palPreviewReq) palTimer = window.setTimeout(() => palRequestCount(), 350); // 타이핑 중 매번 보내지 않게
    }
  }
  palRender();
}
/** 바뀌는 값 세기 — 조용한 미리보기(OPS 밖). 쓰기 중이면 미뤘다가 잠금이 풀릴 때 1번(renderWaitLocks). */
function palRequestCount(): void {
  clearTimeout(palTimer);
  if (!palP || palInvalid || isMini) return;
  if (writeLockReason()) { palDeferred = true; palRender(); return; }
  palDeferred = false;
  const reqId = ++bindReqSeq;
  palPreviewReq = reqId;
  palOwned.add(reqId);
  palReqKey.set(reqId, palKey);
  opSilent = true;
  send({ type: 'CREATE_TOKENS', tokens: paletteToDraftTokens(palP), base: palBase(), globalOnly: true, preview: true, reqId, ...(palSemActive() ? { paletteSemantics: paletteSemanticMap(palP) } : {}) });
  opSilent = false;
  palRender();
}
function palRender(): void {
  const p = palP;
  const list = $('paletteList');
  list.replaceChildren();
  if (p) {
    const roleOf = new Map(p.roles.map((r) => [r.family, r.role]));
    for (const sc of p.scales) {
      const use = roleOf.get(sc.family);
      const useTxt = use ? t(`palette.use.${use}`) : '';
      const row = document.createElement('div');
      row.className = 'pal-row';
      row.setAttribute('role', 'img');
      row.setAttribute('aria-label', t('palette.rowAria', { family: sc.family, use: useTxt }));
      const nm = document.createElement('span'); nm.className = 'pn'; nm.textContent = sc.family; nm.title = sc.family;
      const us = document.createElement('span'); us.className = 'pu'; us.textContent = useTxt;
      const strip = document.createElement('span'); strip.className = 'ps';
      for (const sw of sc.swatches) {
        const cell = document.createElement('i');
        cell.style.background = sw.hex;
        cell.title = `color/${sc.family}/${sw.step} · ${sw.hex}`;
        strip.appendChild(cell);
      }
      row.append(nm, us, strip);
      list.appendChild(row);
    }
  }
  const note = palInvalid ?? (p?.warnings.join(' ') || '');
  $('paletteNote').textContent = note;
  $('paletteNote').hidden = !note;
  const f = p?.scales.length ?? 0;
  const k = f * 11;
  $('paletteCount').textContent = t('palette.count', { f, k });
  const btn = $('btnPaletteMake');
  const counting = palKey !== palCountedKey;
  // B.153 PS-D1 · PS-D2 · PS-D4 — 체크 줄 · 버튼 글(세기 전 · s = 0이면 palette.make)
  const semOn = palSemActive();
  const semBox = $('palSem') as HTMLInputElement;
  semBox.checked = semOn;
  if (isPaid) semBox.removeAttribute('aria-disabled'); else semBox.setAttribute('aria-disabled', 'true');
  semBox.title = isPaid ? '' : t('status.paid');
  $('palSemLock').hidden = isPaid;
  $('palSemSub').textContent = t('palette.semanticSub', { r: p ? Object.keys(paletteSemanticMap(p)).length : 0 });
  const sc = semOn && !counting ? palSemCount : null;
  const semNote = $('palSemNote');
  semNote.removeAttribute('title');
  if (sc && sc.kept.length) { semNote.textContent = t('palette.semKeptN', { n: sc.kept.length }); semNote.title = palNameTip(sc.kept); semNote.hidden = false; }
  else { semNote.textContent = ''; semNote.hidden = true; }
  btn.textContent = sc && sc.s > 0 ? t('palette.makeSem', { k, s: sc.s }) : t('palette.make', { k });
  const over = $('paletteOverwrite');
  over.classList.remove('fail');
  over.removeAttribute('title');
  over.textContent = '';
  if (!counting && palCount === 'fail') { over.textContent = t('palette.countFail'); over.classList.add('fail'); }
  else if (!counting && typeof palCount === 'object' && palCount && palCount.n > 0) {
    const pc = palCount;
    over.textContent = t('palette.overwriteN', { n: pc.n });
    over.title = pc.names.slice(0, 10).join('\n') + (pc.names.length > 10 ? t('palette.overwriteMore', { m: pc.names.length - 10 }) : '');
  }
  // 전제 사유 하나 — hex 틀림이 세는 중보다 앞. 대기(쓰기 잠금)는 applyLock이 먼저 보인다.
  setLock(btn, palInvalid || counting ? 'prereq' : null, palInvalid ?? t('palette.counting'));
  const primary = !baseLocked(btn);
  btn.classList.toggle('primary', primary);
  btn.classList.toggle('ds-btn--primary', primary);
}
/** 앞 만들기의 결과 Toast(B.153 PS-D9) — 입력을 바꾸면 닫는다(체크 아래 줄 · 바뀌는 값 글을 가리지 않게). */
let palToast: ReturnType<typeof currentToast> = null;
function palUserInput(): void {
  if (palToast && currentToast() === palToast) palToast.close();
  palToast = null;
  palRedraw();
}
for (const id of ['brand', 'brandHex', 'brand2', 'brand2Hex']) $(id).addEventListener('input', palUserInput);
for (const id of ['incNeutral', 'incStatus', 'useBrand2', 'harmony']) $(id).addEventListener('change', palUserInput);
// B.153 PS-D2 — 무료면 잠금(누르면 바뀌지 않음, 사유는 툴팁). Pro면 고른 값을 기억하고 다시 센다.
$('palSem').addEventListener('click', (e) => { if (!isPaid) e.preventDefault(); });
$('palSem').addEventListener('change', (e) => {
  if (!isPaid) { (e.currentTarget as HTMLInputElement).checked = false; return; }
  palSemPick = (e.currentTarget as HTMLInputElement).checked;
  palUserInput();
});
/** 요금제가 바뀜(B.153 PS-D2) — Pro = 켬 · 무료 = 끔, 다시 셈(세는 키에 요금제가 있음). */
function onPaletteTierChange(): void {
  palSemPick = isPaid;
  palRedraw();
}
function palSendMake(m: Extract<UiToCode, { type: 'CREATE_TOKENS' }>): void {
  const reqId = ++bindReqSeq;
  palMakeReq = reqId;
  palMakeMsg = m;
  send({ ...m, reqId });
}
$('btnPaletteMake').addEventListener('click', (e) => {
  if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true' || !palP) return; // 사유는 잠금 처리기가(§2.3)
  palSendMake({ type: 'CREATE_TOKENS', tokens: paletteToDraftTokens(palP), base: palBase(), replacePalette: true, globalOnly: true, ...(palSemActive() ? { paletteSemantics: paletteSemanticMap(palP) } : {}) });
});
function palRetry(): void {
  if (!palMakeMsg) return;
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  palSendMake(palMakeMsg);
}
/** 이 화면의 응답이면 받고 true — 조용한 미리보기(지금 번호는 쓰고 앞 번호는 삼킴) · 만들기. */
function toolTakes(msg: CodeToUi): boolean {
  const rid = (msg as { reqId?: number }).reqId;
  if (rid == null) return false;
  if (cg.takes(msg)) return true; // 컴포넌트 만들기(generator.md §3.1)
  if (toolTakesDarkTs(msg, rid)) return true;
  if (toolTakesStv(msg, rid)) return true;
  if (toolTakesMerge(msg, rid)) return true;
  if (toolTakesAv(msg, rid)) return true;
  if (palOwned.has(rid)) {
    palOwned.delete(rid);
    const key = palReqKey.get(rid);
    palReqKey.delete(rid);
    if (rid !== palPreviewReq) return true; // 앞 번호의 늦은 응답 — 처리 없이 삼킨다
    if (msg.type === 'CREATE_RESULT') {
      const names = Object.entries(msg.tokenStates ?? {}).filter(([, st]) => st.state === 'update' && st.valueDiffers).map(([nm]) => nm);
      palCount = { n: names.length, names };
      palSemCount = msg.paletteSem ? { s: msg.paletteSem.made + msg.paletteSem.changed + (msg.paletteSem.same ?? 0), kept: msg.paletteSem.kept } : null;
    } else if (msg.type === 'ERROR' || msg.type === 'PREMIUM_REQUIRED') { palCount = 'fail'; palSemCount = null; }
    else return true;
    palCountedKey = key ?? null;
    palRender();
    return true;
  }
  if (palMakeReq && rid === palMakeReq) {
    if (msg.type === 'CREATE_RESULT' && !msg.preview) {
      palMakeReq = 0;
      const manual = msg.skippedManual ?? 0;
      const u = msg.changedCount ?? 0;
      // B.153 PS-D7 · PS-D8 — 첫 마디(새로 만든 것이 0이면 updated) → 건너뜀 → Semantic → kept → Dark 알림, [Create Dark →]
      let text = (msg.created > 0 ? t('palette.done', { c: msg.created, u }) : t('palette.doneUpdate', { u })) + (manual ? t('create.sumManual', { n: manual }) : '');
      const ps = msg.paletteSem;
      let stale = false;
      if (ps) {
        const sN = ps.made + ps.changed;
        if (sN > 0) text += t('palette.doneSem', { s: sN });
        if (ps.kept.length) text += t('palette.doneKept', { n: ps.kept.length });
        stale = ps.darkMode && (sN > 0 || u > 0);
        if (stale) text += t('palette.darkStale');
      }
      notify(text, manual || stale ? 'warning' : 'success', ps ? { action: { label: t('palette.gotoDark'), run: () => goTool('dark') }, ...(ps.kept.length ? { tip: palNameTip(ps.kept) } : {}) } : {});
      palToast = currentToast();
    } else if (msg.type === 'ERROR' || msg.type === 'PREMIUM_REQUIRED') {
      palMakeReq = 0;
      const raw = msg.type === 'ERROR' ? msg.message : t('status.paid');
      const fe = explainError(raw);
      notify(fe.message, 'error', { tip: raw, ...(fe.retryable ? { action: { label: t('common.retry'), run: palRetry } } : {}) });
    } else return true;
    palRender();
    return true;
  }
  return false;
}

/* ---------- #5: 적용 단계 — 한 화면에 한 단계 ---------- */
// 카드는 마크업의 data-apply-step으로 묶여 있다(만들기 단계 · 값을 직접 고르기는 S-6c2에서 없앰 — ia-v4 §4.11a).
const APPLY_STEPS = ['bind', 'rename'] as const;
type ApplyStep = (typeof APPLY_STEPS)[number];
let currentApplyStep: ApplyStep = 'bind';

function showStep(step: ApplyStep): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('.step[data-apply-step]'))) {
    el.style.display = el.getAttribute('data-apply-step') === step ? '' : 'none';
  }
  const changed = currentApplyStep !== step;
  currentApplyStep = step;
  if (changed) syncStickyOffsets();
}
const showApplyStep = (s: ApplyStep): void => showSelSub(s);

showStep('bind');
// 첫 화면에서는 하위 화면 카드를 숨긴다(§2.1) — 들어갈 때 showSelSub가 보인다.
for (const el of Array.from(document.querySelectorAll<HTMLElement>('.step[data-apply-step]'))) el.style.display = 'none';





/* =====================================================================
   공용 — 우클릭 메뉴 · 팝업
   ===================================================================== */
interface MenuItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  separatorBefore?: boolean;
  /** 잠긴 항목의 보조 문구(aria-disabled 항목 아래 작은 글씨). */
  note?: string;
  /** 고르면 다른 곳으로 포커스가 가는 항목(§2.10 예외) — 여는 버튼으로 되돌리지 않는다. */
  focusElsewhere?: boolean;
  /** 하위 메뉴(§4.7 다른 곳에 연결 ▸) — → · 클릭으로 열고 ← · Esc로 닫는다(포커스는 그 항목으로). */
  submenu?: MenuItem[];
}
let menuOnClose: (() => void) | null = null;
let menuEl: HTMLElement | null = null;
let menuSubEl: HTMLElement | null = null;
function closeSubmenu(): void {
  menuSubEl?.remove();
  menuSubEl = null;
}
function closeMenu(): void {
  if (!menuEl) return;
  closeSubmenu();
  menuEl.remove();
  menuEl = null;
  const cb = menuOnClose;
  menuOnClose = null;
  cb?.();
  reentry.release(); // 메뉴가 열려 있어 미뤄 둔 다시 읽기
  queueMicrotask(releaseLibRedraw); // 메뉴 항목 처리(onSelect · 포커스 돌려주기)가 끝난 뒤
}
/** (x, y)에 메뉴. 창 밖으로 안 넘치게 당기고, ↑↓·Enter·Esc, 바깥 클릭·스크롤·크기 변경에 닫는다. */
function openMenu(x: number, y: number, items: MenuItem[], returnFocus?: HTMLElement, onClose?: () => void): void {
  closeMenu();
  menuOnClose = onClose ?? null;
  const m = buildMenu(items, returnFocus, false);
  $('overlayRoot').appendChild(m.el);
  const r = m.el.getBoundingClientRect();
  m.el.style.left = `${Math.max(4, Math.min(x, window.innerWidth - r.width - 4))}px`;
  m.el.style.top = `${Math.max(4, Math.min(y, window.innerHeight - r.height - 4))}px`;
  m.buttons[0]?.focus();
  menuEl = m.el;
}
/** 메뉴 한 장(최상위 · 하위 공통). */
function buildMenu(items: MenuItem[], returnFocus: HTMLElement | undefined, isSub: boolean, parentBtn?: HTMLButtonElement): { el: HTMLElement; buttons: HTMLButtonElement[] } {
  const m = document.createElement('div');
  m.className = 'ctx-menu';
  m.setAttribute('role', 'menu');
  const buttons: HTMLButtonElement[] = [];
  const openSub = (it: MenuItem, b: HTMLButtonElement): void => {
    if (!it.submenu || it.disabled) return;
    closeSubmenu();
    const sub = buildMenu(it.submenu, returnFocus, true, b);
    $('overlayRoot').appendChild(sub.el);
    const br = b.getBoundingClientRect();
    const sr = sub.el.getBoundingClientRect();
    const right = br.right + 2 + sr.width <= window.innerWidth - 4;
    sub.el.style.left = `${right ? br.right + 2 : Math.max(4, br.left - sr.width - 2)}px`;
    sub.el.style.top = `${Math.max(4, Math.min(br.top, window.innerHeight - sr.height - 4))}px`;
    b.setAttribute('aria-expanded', 'true');
    menuSubEl = sub.el;
    sub.buttons[0]?.focus();
  };
  for (const it of items) {
    if (it.separatorBefore) m.appendChild(document.createElement('hr'));
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    b.textContent = it.label + (it.submenu ? ' ▸' : '');
    if (it.submenu) { b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); }
    // 잠긴 항목은 aria-disabled(포커스는 받음) + 보조 문구.
    if (it.disabled) {
      b.setAttribute('aria-disabled', 'true');
      if (it.note) {
        const n = document.createElement('span');
        n.className = 'menu-note';
        n.textContent = it.note;
        b.appendChild(n);
      }
    }
    b.addEventListener('click', () => {
      if (it.disabled) return;
      if (it.submenu) { openSub(it, b); return; }
      closeMenu();
      if (!it.focusElsewhere) returnFocus?.focus();
      it.onSelect();
    });
    b.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' && it.submenu) { e.preventDefault(); e.stopPropagation(); openSub(it, b); } });
    m.appendChild(b);
    buttons.push(b);
  }
  m.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); buttons[(i + 1) % buttons.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); buttons[(i - 1 + buttons.length) % buttons.length]?.focus(); }
    else if (isSub && (e.key === 'ArrowLeft' || e.key === 'Escape')) { e.preventDefault(); e.stopPropagation(); closeSubmenu(); parentBtn?.setAttribute('aria-expanded', 'false'); parentBtn?.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeMenu(); returnFocus?.focus(); }
    else if (e.key === 'Tab') { e.preventDefault(); }
  });
  return { el: m, buttons };
}
document.addEventListener('pointerdown', (e) => { if (menuEl && !menuEl.contains(e.target as Node) && !menuSubEl?.contains(e.target as Node)) closeMenu(); }, true);
window.addEventListener('resize', closeMenu);
document.addEventListener('scroll', closeMenu, true);

let modalEl: HTMLElement | null = null;
let modalReturnFocus: HTMLElement | (() => HTMLElement | null | undefined) | null = null;
let modalOnClose: (() => void) | null = null;
/** 닫기 전 확인(§4.4 고치기) — Esc · 바깥 누름 · requestCloseModal을 가로챈다. false면 닫지 않는다. */
let modalBeforeClose: ((how: CloseHow) => boolean) | null = null;
function closeModal(): void {
  if (!modalEl) return;
  const cb = modalOnClose;
  modalOnClose = null;
  modalBeforeClose = null;
  cb?.(); // 팝업에 빌려 온 요소를 원래 자리로 — 지우기 전에
  modalEl.remove();
  modalEl = null;
  const rf = modalReturnFocus;
  modalReturnFocus = null;
  (typeof rf === 'function' ? rf() : rf)?.focus();
  reentry.release();
  queueMicrotask(releaseLibRedraw); // 포커스를 돌려준 뒤 — 미룬 라이브러리 값 다시 그리기
  queueMicrotask(flushDarkMigrate); // 미룬 다크 옮기기 팝업(RA-D8 ②)
}
/** 닫기 요청 — 닫기 전 확인이 있으면 그것을 거친다(Esc · 바깥 누름 · [취소]는 모두 같다). */
function requestCloseModal(how: CloseHow): void {
  if (modalBeforeClose && !modalBeforeClose(how)) return;
  closeModal();
}
/** 팝업 닫기 이유 — 'cancel' = 편집 팝업의 [취소] · [닫기] 단추(V-F2 VF-D24 — 묻지 않고 닫음), 'button' = 그 밖의 단추 길(상세 [→] 등). */
type CloseHow = 'esc' | 'backdrop' | 'button' | 'cancel';
interface ModalOpts {
  /** 처음 포커스(없으면 첫 입력 칸 → 주 버튼 → 첫 버튼). */
  focus?: HTMLElement;
  /** 닫기 전 확인 — false를 돌려주면 닫지 않는다. */
  beforeClose?: (how: CloseHow) => boolean;
  /** 단추 줄 위(팝업 아래 고정)에 둘 줄들 — 오류 줄 · 확인 줄. */
  footTop?: HTMLElement[];
}
/** 창 안 오버레이 팝업 — Esc·바깥 클릭으로 닫힘, Tab은 팝업 안에서만 돈다. 내용은 안에서 스크롤하고 단추 줄은 아래에 고정. */
function openModal(title: HTMLElement | string, body: HTMLElement, foot: HTMLElement[], returnFocus?: HTMLElement | (() => HTMLElement | null | undefined), onClose?: () => void, opts: ModalOpts = {}): HTMLElement {
  closeModal();
  closeMenu();
  modalReturnFocus = returnFocus ?? (document.activeElement as HTMLElement | null);
  modalOnClose = onClose ?? null;
  modalBeforeClose = opts.beforeClose ?? null;
  const back = document.createElement('div');
  back.className = 'modal-backdrop';
  const box = document.createElement('div');
  box.className = 'modal';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  const h = document.createElement('h3');
  if (typeof title === 'string') h.textContent = title;
  else h.appendChild(title);
  const scroll = document.createElement('div');
  scroll.className = 'm-scroll';
  scroll.append(h, body);
  const fw = document.createElement('div');
  fw.className = 'm-foot-wrap';
  const f = document.createElement('div');
  f.className = 'm-foot';
  f.append(...foot);
  fw.append(...(opts.footTop ?? []), f);
  box.append(scroll, fw);
  back.appendChild(box);
  back.addEventListener('pointerdown', (e) => { if (e.target === back) requestCloseModal('backdrop'); });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); requestCloseModal('esc'); return; }
    if (e.key !== 'Tab') return;
    const focusables = Array.from(box.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), input:not(:disabled), [tabindex="0"]')).filter((x) => !x.closest('[hidden]'));
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  $('overlayRoot').appendChild(back);
  modalEl = back;
  (opts.focus ?? box.querySelector<HTMLElement>('select, input, button.primary, button') ?? box).focus();
  return box;
}
function modalButton(label: string, onClick: () => void, primary = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  if (primary) b.className = 'primary ds-btn--primary';
  b.addEventListener('click', onClick);
  return b;
}

/** 클립보드 복사 — 플러그인 창은 navigator.clipboard가 막힐 수 있어 execCommand로 한 번 더 시도한다. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* 권한 없음 — 아래로 */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

/* =====================================================================
   변수 탭(IA v3 §4.2~§4.4) — 불러오는 중 / 시작 화면 / 변수 목록
   - 목록은 항상 전체: [모두] + 컬렉션 칩, 계층 순서 구역(C → S → G → 계층 없음).
   - 선택(목록 기준)이 쓰는 변수(직접 + ↳ 간접)만 펼친다. 사용 수 단위는 "곳"(인스턴스 안쪽 포함).
   - 목록 기준(③): 플러그인이 만든 선택은 기준을 바꾸지 않는다. [기준 바꾸기]·캔버스 직접 선택으로만.
   ===================================================================== */
const BIG_SELECTION = 300; // ⑤ 이보다 크면 자동으로 읽지 않는다(사용자 [읽기]는 규칙 없이 읽음)
/** 사용자 [읽기]로 끝까지 읽은 기준(baseKey) — 이 기준의 조용한 읽기는 300개 규칙을 건너뛴다(ia-v4 §2.6 R9-D1 · B.16). 기준이 바뀌면 지운다. */
let readFullKey: string | null = null;
/** 지금 기준이 큰 선택이고 아직 끝까지 읽은 적이 없는가(300개 규칙이 막는가). */
function bigUnread(): boolean {
  return !!baseline && baseline.scanned > BIG_SELECTION && readFullKey !== baseKey();
}
/** 사용자 [읽기]가 끝까지 읽었다 — 보낼 때의 기준이 지금 기준일 때만(늦게 온 옛 기준 응답은 세지 않음). */
function markReadFull(sentFor: string | null): void {
  if (sentFor && sentFor === baseKey()) readFullKey = sentFor;
}
const DETAIL_LIMIT = 50; // 상세 "쓰인 곳" 이름 최대 수

let vmOpen = false; // 변수 탭 첫 화면(시작 화면·목록)이 보이는가
let vmCols: VarCollection[] = [];
let vmVars: VarRow[] = [];
let vmTableKnown = false;
let vmTableSig = '';
let libVars: LibraryVar[] = [];
/** 변수 목록을 다시 그린 횟수 — 미룬 라이브러리 값 다시 그리기가 그 사이 이미 다시 그려졌는지 본다. */
let varListGen = 0;
/** 미룬 라이브러리 값 다시 그리기(§4.6 "따라가기" 미루기) — 있으면 미룰 때의 varListGen. */
let libRedrawAt: number | null = null;
/** 직접 사용(변수 id → 곳·레이어). null = 판정 없음(기준 없음 · 아직 안 읽음). */
let usageMap: Map<string, { places: number; layers: number }> | null = null;
let deletedUse: { count: number; nodeIds: string[] } = { count: 0, nodeIds: [] };
let vmUsageReq = 0;
/** 사용 수 조회가 응답을 기다리는 중 — 겹쳐 보내지 않고, 창 다시 들어옴은 보류한다. */
let vmUsageInFlight = false;
/** 사용 수 읽기가 실패한 목록 기준(baseKey) — 같은 기준의 조용한 다시 읽기는 보내지 않는다. */
let usageFailedFor: string | null = null;
/** S-5 늦음(S5-D5) — 이 시간 안에 쓰는 변수 읽기의 답이 없으면 로컬 변수 0개 첫 화면에 실패 카드(요청은 그대로 기다림 — ia-v4 §4.1 "S-5 로컬 변수 0개" ②). */
const USAGE_SLOW_MS = 15000;
/** 15초를 넘긴 쓰는 변수 읽기 요청 번호(0 = 없음) — 요청 번호에 묶어 새 요청 · `setBaseline`의 `vmUsageReq = 0`으로 함께 풀린다. */
let usageSlowReq = 0;
let usageSlowTimer: ReturnType<typeof setTimeout> | null = null;
/** 지금 요청이 15초를 넘겨 아직 답이 없다. */
const usageSlowHere = (): boolean => usageSlowReq !== 0 && usageSlowReq === vmUsageReq && vmUsageInFlight;
let vmUsageSig = '';

interface SelInfo { ids: string[]; count: number; scanned: number; name: string; /** 1,500에서 세기를 멈춤(`SELECTION_STATE.capped` — S5-D4) */ capped: boolean }
let curSel: SelInfo = { ids: [], count: 0, scanned: 0, name: '', capped: false };
/** 목록 기준(③) — 사용 수를 셀 레이어. 플러그인이 만든 선택은 이것을 바꾸지 않는다. */
let baseline: SelInfo | null = null;

/** 사이드바에서 고른 항목(결정 B). null = 아직 안 정함(처음 규칙). */
let sideSel: SideSel | null = null;
let query = '';
/** 키보드 포커스 줄 — 다시 그려도 지킨다. */
let focusKey: string | null = null;

const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
const localVarCount = (): number => vmVars.length;
/** 로컬 변수 0개 — 변수 표가 왔으면 그 수, 아니면 준비 현황(첫 화면 상태 5 · 6 · 만들기 카드 · 연결 화면 텍스트 스타일만 모습이 같은 판정 — B.55). */
function localVarsZero(): boolean {
  return vmTableKnown ? localVarCount() === 0 : prereqKnown && prereqLocalVars === 0;
}

/* ---------- 화면 고르기(§4.2·§4.3) ---------- */
type VarScreen = 'loading' | 'empty' | 'list';
function varScreen(): VarScreen {
  if (!vmTableKnown) return 'loading';
  if (localVarCount() === 0) return 'empty'; // 로컬 변수 0개(컬렉션이 있어도) — §4.6 빈 상태
  return 'list';
}
function renderVarScreen(): void {
  const scr = varScreen();
  // 목록 안(머리 줄 [안 쓰는 변수 찾기] 등)에 있던 포커스가 빈 상태로 바뀌어 숨으면 빈 상태 [＋ 변수 만들기]로(unused-vars.md §3 · B.16 C3).
  const lostToEmpty = scr === 'empty' && $('varList').style.display !== 'none' && $('varList').contains(document.activeElement);
  // 가져오기 뒤 다시 읽은 표 — 포커스가 body · 숨는 빈 상태 · 연 단추에 있을 때만 입구로(docs/json-import.md §1). 숨기기 전에 잰다.
  const act = document.activeElement;
  const impMove = importFocusArm && (!act || act === document.body || $('varEmpty').contains(act) || act === importOpener);
  importFocusArm = false;
  $('varLoading').style.display = scr === 'loading' ? '' : 'none';
  $('varEmpty').style.display = scr === 'empty' ? '' : 'none';
  $('varList').style.display = scr === 'list' ? '' : 'none';
  // 빈 상태에는 검색 칸이 없다 — 거름이 남아 목록이 돌아왔을 때 일부만 보이지 않게 지운다(§4.6 "빈 상태" · B.16 C1).
  if (scr === 'empty' && query) { query = ''; ($('varSearch') as HTMLInputElement).value = ''; }
  updateVarEmptyLock();
  if (scr === 'empty') renderVarEmptyDesc();
  if (scr === 'list') renderVarList();
  if (lostToEmpty) $('btnVarEmptyCreate').focus();
  if (impMove && scr === 'list') $('btnHeadImport').focus();
  else if (impMove && scr === 'empty') $('btnVarEmptyImport').focus();
  renderSelHome();
  // 하단 줄 · 표 상자가 새로 보이거나 숨으면(불러오는 중 → 목록 등) Toast 자리 · 그림자를 다시 정한다(B.98 VB-D4 · VB-D5).
  if (currentToast()) judgeToastSpace();
  else syncFootShadow();
}
/** 빈 화면 [선택에서 변수 만들기] 잠금 — 선택이 바뀔 때도 따로 정한다(쓰는 변수 결과로 변수 탭을 다시 그리지 않으므로). */
function updateVarEmptyLock(): void {
  setLock($('btnVarEmptyMake'), baseline ? null : 'prereq', t('status.noSelection'));
  // B.120 VE-D2 — 잠겼을 때만 버튼 아래 안내 글 · aria-describedby
  $('varEmptyHint').hidden = !!baseline;
  // B.146 NS-D2b — 기준 없음일 때 링크 줄(한 번 만들고 이어지는 동안 둔다). 기준이 생기면 숨기고, 포커스가 안에 있었으면 주 버튼으로.
  const old = $('varEmpty').querySelector<HTMLElement>('.ns-links');
  if (baseline) {
    if (old) { const had = old.contains(document.activeElement); old.remove(); if (had) $('btnVarEmptyMake').focus(); }
  } else if (!old) $('varEmptyHint').after(nsLinks(true));
  if (baseline) $('btnVarEmptyMake').removeAttribute('aria-describedby');
  else $('btnVarEmptyMake').setAttribute('aria-describedby', 'varEmptyHint');
}
/** B.120 VE-D1 — 빈 상태 설명은 등급별(무료 만들기는 Global만). 그릴 때 · 등급이 바뀔 때 다시 정한다. */
function renderVarEmptyDesc(): void {
  $('varEmptyDesc').textContent = t(isPaid ? 'v4.varEmptyDescPaid' : 'v4.varEmptyDescFree');
}

/** 할 일 잠금(ia-v4 §4.1 "할 일" · R5-D2 · B.76) — 목록 기준이 없으면 둘 다 잠근다. [변수 만들기]는 만들기 실행 중이면 열어 둔다(진행 화면으로 돌아오는 길). */
function updateTodoLock(): void {
  setLock($('btnGoMake'), baseline || mkRunning ? null : 'prereq', t('make.noSelTip'));
  setLock($('btnGoRename'), baseline ? null : 'prereq', t('status.noSelection'));
}

/** 변수 첫 화면이 보이는가 = 변수 탭 + 첫 화면. 보이게 될 때 표와 사용 수를 읽는다(부르는 쪽이 read). */
function syncManagerVisibility(read: boolean): void {
  const want = activeTab === 'variables';
  if (want && !vmOpen) {
    vmOpen = true;
    renderVarScreen();
    if (read) { send({ type: 'GET_VAR_TABLE' }); requestManagerUsage('quiet'); }
  } else if (!want && vmOpen) {
    leaveManagerUi();
  }
}
function leaveManagerUi(): void {
  closeCellEd(); // 탭 바꿈 — 고치지 않고 닫음(§4.6 V-F1)
  vmOpen = false;
  if (vmUsageTimer) { clearTimeout(vmUsageTimer); vmUsageTimer = null; }
  closeMenu();
  closeModal();
  // 시작 화면 고정(①): 요약을 본 뒤 변수 탭을 떠나면 푼다.
}

/* ---------- 선택과 목록 기준 ---------- */
function onSelectionForList(m: { count: number; scanned: number; capped?: boolean; ids?: string[]; firstName?: string; selfSelect?: boolean }): void {
  curSel = { ids: m.ids ?? [], count: m.count, scanned: m.scanned, name: m.firstName ?? '', capped: !!m.capped };
  if (m.selfSelect) { renderSelBase(); return; } // 플러그인이 만든 선택 — 기준 유지
  setBaseline(curSel.count ? { ...curSel } : null);
}
function rebaseToCurrent(): void {
  setBaseline(curSel.count ? { ...curSel } : null);
}
function setBaseline(b: SelInfo | null): void {
  const prevKey = baseKey();
  baseline = b;
  updateVarEmptyLock(); // 빈 화면 [선택에서 변수 만들기] — 기준이 바뀐 뒤에 정한다(ia-v4 §4.6 · B.76)
  const keyChanged = baseKey() !== prevKey;
  if (keyChanged) { readFullKey = null; clearFindEnd(); tsFailedFor = null; tsFailErr = null; bindOffMem = null; bindUserWorkReq = 0; } // 예전에 읽은 레이어로 돌아와도 다시 [읽기](R9-D1) · 취소 · 실패도 A → B → A로 되살아나지 않게
  if (keyChanged && !bindLinking) {
    // 이전 기준의 찾기 · 연결 결과를 버린다(선택이 바뀔 때와 같게 — [기준 바꾸기] 포함). 옛 응답은 reqId로 걸러진다.
    nextBindReq();
    hideApplyProgress();
    clearBindPreview();
  }
  if (mcFor !== baseKey()) mcInFlight = false; // 앞 기준의 카드 읽기는 버린다(응답은 기준으로 걸러진다)
  selFindInFlight = false; // 앞 기준의 찾기는 버린다(응답은 reqId로 걸러진다)
  workFindReq = false; // S5-D3 — 목록 기준이 바뀌면 작업 직후 찾기 표시를 지운다
  renderSelBase();
  if (toolScreen === 'ts') tsReadLock(); // 도구 › 텍스트 스타일 [읽기] 잠금만(TS-S ③ — 줄 · 읽은 목록은 그대로, 읽기를 보내지 않음)
  if (vmUsageTimer) { clearTimeout(vmUsageTimer); vmUsageTimer = null; }
  vmUsageReq = 0;
  vmUsageInFlight = false;
  const homeFromBind = !b && activeTab === 'select' && selSub === 'bind' && !bindLinking && !isMini; // B.16 D2 — 포커스는 첫 화면을 다시 그린 뒤
  if (!b && activeTab === 'select' && selSub === 'bind' && !bindLinking) showSelSub('home');
  if (activeTab === 'select' && selSub === 'rename') { if (b && !bigUnread()) scheduleRename(); else renderRenameScreen(); }
  if (activeTab === 'select' && selSub === 'make' && !mkRunning) { if (b && !bigUnread()) scheduleMake(); else renderMakeScreen(); }
  if (!b) {
    usageMap = null;
    clearLibVars(); // ① 지난 기준의 라이브러리 값이 목록에 남지 않게(§4.6 "따라가기")
    deletedUse = { count: 0, nodeIds: [] };
    vmUsageSig = '';
    renderSelHome();
    if (homeFromBind) homeFocusFromBind();
    return;
  }
  // 목록은 비우지 않는다 — 응답이 오면 한 번에 바꾼다. 큰 선택·마법사 중이면 자동으로 읽지 않는다.
  if (bigUnread() || wizardRunning) {
    usageMap = null;
    selFindFor = null;
    if (keyChanged) clearLibVars(); // ② 읽지 않는 새 기준
    renderSelHome();
    return;
  }
  usageMap = null; // 새 기준 — 카드는 "읽는 중"(§4.1 상태 4)
  if (keyChanged) clearLibVars(); // ④ 읽는 새 기준 — 응답이 오면 ③
  renderSelHome();
  if (!usageVisible() || isMini) return; // 보이지 않으면 들어올 때 읽는다
  vmUsageTimer = setTimeout(() => { vmUsageTimer = null; requestManagerUsage('selection'); readSelFind(); mcRead(); }, AUTO_SCAN_DELAY);
}
let vmUsageTimer: ReturnType<typeof setTimeout> | null = null;

/** 사용 수 요청 — why: quiet(진입·창 다시 들어옴) / work(작업 직후) / selection(선택 변경) / user([읽기]). */
function requestManagerUsage(why: 'quiet' | 'work' | 'selection' | 'user' = 'quiet'): void {
  if (!baseline) {
    usageMap = null;
    renderSelHome();
    return;
  }
  const auto = why !== 'user';
  if (auto && (bigUnread() || wizardRunning)) {
    renderSelHome();
    return;
  }
  if (vmUsageInFlight && why !== 'user' && why !== 'work') return; // 같은 종류의 직전 요청이 아직 끝나지 않았다(보류) — 작업 직후는 새로 보내 앞 요청을 대신한다(옛 결과가 바로 고친 카드 3을 덮지 않게)
  if ((why === 'quiet' || why === 'selection') && usageFailedFor === baseKey()) return; // 이 기준에서 실패했다 — 저절로 되풀이하지 않는다(#158 검토)
  usageFailedFor = null;
  vmUsageReq = ++bindReqSeq;
  vmUsageInFlight = true;
  send({ type: 'SCAN_USAGE', reqId: vmUsageReq, nodeIds: baseline.ids });
  // S-5 늦음 — 15초 타이머는 250ms 자동 읽기 지연(vmUsageTimer)과 따로, 요청마다 다시 센다(§4.1 "S-5 로컬 변수 0개" ②).
  const req = vmUsageReq;
  if (usageSlowTimer) clearTimeout(usageSlowTimer);
  usageSlowTimer = setTimeout(() => {
    usageSlowTimer = null;
    if (vmUsageReq !== req || !vmUsageInFlight) return;
    usageSlowReq = req;
    renderSelHome();
  }, USAGE_SLOW_MS);
}

function onUsageResult(msg: Extract<CodeToUi, { type: 'USAGE_RESULT' }>): void {
  if (msg.reqId === layerLibReq) {
    // 레이어 › 연결의 ② 판정 — 지금 선택이 라이브러리 변수를 쓰는가.
    layerLibReq = 0;
    layerLibUse = msg.libraryVars.length > 0;
    renderBindPrereq();
    return;
  }
  if (msg.reqId !== vmUsageReq) return; // 늦게 온 이전 기준의 응답
  vmUsageInFlight = false;
  // 조용한 반영 — 응답이 이전과 같으면 다시 그리지 않는다(스크롤·포커스 행 유지).
  // 값 · 스코프도 본다 — 상태 5 만들기 카드의 "라이브러리와 같은 값" 판정이 쓴다(IA v4 §4.1 "쓰는 변수 결과의 변경 비교").
  const sig = JSON.stringify([msg.usage, msg.libraryVars.map((l) => [l.id, l.value ?? null, l.scopes ?? null]), msg.deleted.count]);
  const changed = sig !== vmUsageSig || usageMap === null;
  vmUsageSig = sig;
  const candsBefore = bindCands(); // 라이브러리 목록이 바뀌면 만들 값 후보 거름도 바뀐다(ia-v4 §2.9c D5)
  if (changed) {
    usageMap = new Map(Object.entries(msg.usage));
    const libChanged = libSig(msg.libraryVars) !== libSig(libVars);
    libVars = msg.libraryVars;
    deletedUse = msg.deleted;
    if (libChanged) libRedraw(); // ③ 새 libVars로 변수 목록을 다시(§4.6 "따라가기")
    mkLibChanged(); // 만들기 화면 미리보기의 쓰임은 라이브러리 묶음을 뺀 것(SC-D46) — 묶음이 바뀌었으면 다시 보낸다
  }
  renderSelHome();
  // 연결 화면이 떠 있으면 거른 후보 목록으로 다시 그린다(다시 들어온 만들 값 줄은 켬 — §2.9c D5)
  if (selSub === 'bind' && bindPreviewed && bindCands() !== candsBefore) renderBindTree();
  reentry.release();
}

/* ---------- 라이브러리 값 다시 그리기(§4.6 "따라가기") ---------- */
const libSig = (l: LibraryVar[]): string => JSON.stringify(l.map((x) => [x.id, x.value ?? null]));
/** libVars를 비우고(비어 있지 않았으면) 변수 목록을 다시 그린다 — 새 기준마다(① ② ④). */
function clearLibVars(): void {
  if (!libVars.length) return;
  libVars = [];
  libRedraw();
}
/** 미루는 보류 — 메뉴 · 어느 팝업이든 · 포인터 눌림(`reentryHeld`와 같은 것 가운데). */
const libRedrawHeld = (): boolean => !!menuEl || !!modalEl || pointerDown || !!cellEd; // 칸 편집 창이 열린 동안도(§4.6 V-F1)
/** 변수 탭이 열려 있으면 다시 그린다. 보류 중이면 표시만 하고 풀릴 때 한 번(releaseLibRedraw). */
function libRedraw(): void {
  if (!vmOpen || varScreen() !== 'list') return;
  if (libRedrawHeld()) { if (libRedrawAt === null) libRedrawAt = varListGen; return; }
  doLibRedraw();
}
function doLibRedraw(): void {
  libRedrawAt = null;
  // 포커스 지키기 — Tab으로 들어온 포커스도 같은 변수 줄에 남게.
  const a = document.activeElement as HTMLElement | null;
  if (a && $('varTree').contains(a) && a.dataset.key) focusKey = a.dataset.key;
  renderVarList();
}
/** 보류가 풀리는 때 — 메뉴 · 팝업은 queueMicrotask, 포인터는 setTimeout(0)로 부른다. 그 사이 목록이 다시 그려졌으면 버린다. */
function releaseLibRedraw(): void {
  if (libRedrawAt === null || libRedrawHeld()) return;
  if (libRedrawAt !== varListGen || !vmOpen) { libRedrawAt = null; return; }
  doLibRedraw();
}

/** 상세가 열린 동안 버린 표가 있었는지 — 닫을 때 새 표를 한 번 받는다(그 변수가 밖에서 지워졌으면 목록에 남지 않게). */
let varTableDropped = false;
function onVarTable(msg: Extract<CodeToUi, { type: 'VAR_TABLE' }>): void {
  // 가져오기 뒤 첫 표 — 그리든 안 그리든 표시를 지우고, 이 표로 그릴 때만 입구로 포커스(docs/json-import.md §1)
  const impArm = importFocusPending;
  importFocusPending = false;
  // 상세가 열린 변수가 없는 표는 그 변수가 생기기 전에 읽기 시작한 낡은 표다.
  // 적용하면 줄이 사라지고, 복제 상세를 닫을 때 포커스가 첫 머리(color 그룹)로 떨어진다(§4.9).
  // 저장 뒤 표를 기다리는 중이면 빠짐(지워짐)도 받아야 하므로 그대로 둔다.
  const openId = ed && !ed.create && !ed.saving?.awaitingTable ? ed.v.id : null;
  if (openId && !msg.vars.some((v) => v.id === openId)) { varTableDropped = true; return; }
  aliasFixN = msg.aliasFix ?? 0; // B.104 띠의 수 — 표가 같아도 수만 바뀔 수 있다
  adoptNames = msg.adopt?.names ?? []; // B.155 AD-D3
  adoptTableSeen = true;
  const sig = JSON.stringify([msg.collections, msg.vars, aliasFixN, adoptNames]);
  const edRebase = !!ed?.saving?.awaitingTable;
  const first = !vmTableKnown;
  const zeroBefore = localVarsZero(); // 표를 받기 전의 로컬 변수 0개 여부(B.16 ② — 아래 첫 화면 다시 그리기)
  vmTableKnown = true;
  if (sig === vmTableSig && !first) {
    renderAliasFix();
    if (edRebase) edOnVarTable(msg); // 고치기 저장 뒤 첫 표는 직전과 같아도 팝업 base를 새로 잡는다(§4.4 고치기)
    nsFlush(); // B.146 NS-D4
    return;
  }
  vmTableSig = sig;
  vmCols = msg.collections;
  vmVars = msg.vars;
  if (cellEd && !first) cellRedrawPending = true; // 칸 편집 창이 열린 동안은 미루고 닫힐 때 그린다(§4.6 V-F1)
  else if (vmOpen || first) { importFocusArm = impArm; renderVarScreen(); importFocusArm = false; }
  // 로컬 변수 0개 여부가 바뀌면 선택 탭 화면을 다시 그린다 — 그 안의 mcKick이 기억대로 추출(ia-v4 §4.1 "작업 뒤 다시 추출" R4-1, B.16 ②).
  const drew = !(cellEd && !first) && (vmOpen || first);
  if (!drew && !isMini && activeTab === 'select' && localVarsZero() !== zeroBefore) selRedraw();
  if (unusedState === 'result') unusedRender(); // 안 쓰는 변수 팝업 — 새 표로 다시(낡은 줄 빼기, docs/unused-vars.md §3)
  if (edRebase) edOnVarTable(msg); // 목록을 새 표로 그린 뒤(이름 검사 · 후보도 새 표로)
  runAfterTable(); // 새 변수 · 복제 · 삭제 뒤 포커스 · 상세(§4.9)
  nsFlush(); // B.146 NS-D4 — 선택 탭 · 다크 링크에서 미룬 팝업
}

/* ---------- 목록 기준 다름(§4.1 · §4.4) — 상황 안내 줄 맨 앞 ---------- */
/** 목록 기준이 지금 선택과 다른가(지금 선택이 없을 때도 포함). */
function baseDiffers(): boolean {
  return !!baseline && !!curSel && !sameIds(baseline.ids, curSel.ids);
}
/** 목록 기준이 바뀌거나 선택이 바뀌면 상황 안내 줄(목록)과 시작 화면의 기준 줄을 다시 그린다. */
function renderSelBase(): void {
  if (!vmCols) return; // 첫 화면 전(초기화 순서)
  renderSelHome();
}
/** [기준 바꾸기](§2.5) — 지금 선택을 기준으로 삼고 읽는다. 버튼이 사라지면 카드 영역 첫 버튼(없으면 [변수 만들기])으로. */
function doRebase(): void {
  rebaseToCurrent();
  selFallbackFocus().focus();
}

/* ---------- 사이드바 — 컬렉션 + 그룹 트리(IA v4 §4.6 "변수 탭 표 — V-F1" VF-D3) ---------- */
/** 지금 고른 컬렉션(IA v4 §4.6) — 처음에는 첫 컬렉션, 사라지면 첫 컬렉션. 고른 그룹은 따로(grpFilter). */
function currentSel(): SideSel {
  const sides = sidebarCollections(vmCols, vmVars, null, new Set());
  const cur = sideSel;
  if (!cur || cur.kind !== 'col' || !sides.some((x) => x.collection.id === cur.id)) {
    const first = sides[0];
    if (cur && document.activeElement?.closest('#varSide') && first) focusSideKey = `side:all:${first.collection.id}`;
    sideSel = first ? { kind: 'col', id: first.collection.id } : { kind: 'inspect' };
    grpFilter = null;
    if (first) openOnlyCol(first.collection.id);
  }
  // 고른 그룹이 사라지면(그 경로와 마디 단위로 맞는 변수 0개) "모든 변수"(VF-D3).
  const sel = sideSel!;
  if (grpFilter && (sel.kind !== 'col' || !vmVars.some((v) => v.collectionId === sel.id && inGroup(v.name, grpFilter)))) grpFilter = null;
  return sel;
}
let focusSideKey: string | null = null;
/** 고른 그룹(VF-D3) — 경로, null = "모든 변수". 컬렉션마다 기억하지 않는다(컬렉션을 바꾸면 null — VF-P2). */
let grpFilter: string | null = null;
/** 사이드바 펼친 키(VF-D3) — 컬렉션 줄은 `{컬렉션 id}`, 그룹 줄은 `{컬렉션 id}|{경로}`. 세션 동안 기억. */
const sideOpen = new Set<string>();
/** 컬렉션 하나만 펼침(VF-P1) — 고른 컬렉션이 바뀌는 모든 때. 그룹 단 키는 지우지 않는다(다시 고르면 안쪽 펼침이 되살아남). */
function openOnlyCol(colId: string): void {
  for (const k of [...sideOpen]) if (!k.includes('|')) sideOpen.delete(k);
  sideOpen.add(colId);
}
/** 컬렉션 · 그룹 고름. 검색 중이면 검색을 지우고 그 항목(§4.4). */
function pickSide(colId: string, grp: string | null, focusKey_: string): void {
  if (query) clearSearch(false);
  const changed = !(sideSel?.kind === 'col' && sideSel.id === colId);
  sideSel = { kind: 'col', id: colId };
  if (changed) openOnlyCol(colId);
  grpFilter = grp;
  if (grp && vmVars.some((v) => v.collectionId === colId && groupPath(v.name).startsWith(grp + '/'))) sideOpen.add(`${colId}|${grp}`); // 안쪽 단이 있으면 함께 편다
  focusSideKey = focusKey_;
  focusKey = null;
  renderVarList();
}
function toggleSideOpen(key: string, focusKey_: string): void {
  if (sideOpen.has(key)) sideOpen.delete(key); else sideOpen.add(key);
  focusSideKey = focusKey_;
  renderSidebar(currentSel());
}
const CHEV_OPEN = '▾';
const CHEV_SHUT = '▸';
function renderSidebar(sel: SideSel): void {
  // VF-D3 — 단 1 컬렉션 줄 · 단 2 "모든 변수" + 그룹 단(tree, 정지점 1개).
  const nav = $('varSide');
  nav.setAttribute('role', 'tree');
  const hadFocus = nav.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key ?? null : null;
  clearMount(nav);
  const sides = sidebarCollections(vmCols, vmVars, null, new Set());
  const selCol = sel.kind === 'col' ? sel.id : null;
  const mkRow = (key: string, level: number, label: string, opts: { expanded?: boolean; selected?: boolean; cur?: boolean; grp?: boolean }): HTMLElement => {
    const d = document.createElement('div');
    d.className = `vs-item vs-tree lv${Math.min(level, 6)}${opts.grp ? ' grp' : ''}${opts.cur ? ' cur' : ''}`;
    d.dataset.key = key;
    d.dataset.level = String(level);
    d.setAttribute('role', 'treeitem');
    d.setAttribute('aria-level', String(level));
    d.setAttribute('aria-selected', String(!!opts.selected));
    if (opts.expanded !== undefined) d.setAttribute('aria-expanded', String(opts.expanded));
    d.style.setProperty('--vs-indent', `${(level - 1) * 14}px`);
    d.tabIndex = -1;
    const ch = document.createElement('span');
    ch.className = 'vs-chev';
    ch.setAttribute('aria-hidden', 'true');
    ch.textContent = opts.expanded === undefined ? '' : opts.expanded ? CHEV_OPEN : CHEV_SHUT;
    d.appendChild(ch);
    d.title = label;
    return d;
  };
  for (const side of sides) {
    const c = side.collection;
    const open = sideOpen.has(c.id);
    const d = mkRow(`side:col:${c.id}`, 1, c.name, { expanded: open, cur: c.id === selCol });
    const badge = tierBadge(c);
    const why = tierWhyText(c);
    d.setAttribute('aria-label', t('list.sideColAria', { name: c.name, badge, num: String(side.total) }) + (why ? `, ${why}` : ''));
    const b = document.createElement('span');
    b.className = 'vs-badge ds-badge';
    b.setAttribute('aria-hidden', 'true');
    b.textContent = badge;
    if (why) b.title = why; // 계층 판단 근거(§4.4 — 사이드바 배지에만)
    const nm = document.createElement('span');
    nm.className = 'vs-name';
    nm.textContent = c.name;
    const n = document.createElement('span');
    n.className = 'vs-num';
    n.textContent = String(side.total);
    d.append(b, nm, n);
    wireSideRow(d, () => pickSide(c.id, null, `side:col:${c.id}`), c.id);
    nav.appendChild(d);
    if (!open) continue;
    // 단 2 — "모든 변수" + 그룹 단(V-D6 단 나누기 · 종류 순서 그대로 — paletteTree).
    const all = mkRow(`side:all:${c.id}`, 2, t('list.allVars'), { selected: c.id === selCol && !grpFilter, grp: true });
    all.classList.add('vs-all'); // "모든 변수"는 가로 가운데(2026-12-03 사용자 결정 VS-D1 — B.76)
    const an = document.createElement('span');
    an.className = 'vs-name';
    an.textContent = t('list.allVars');
    all.appendChild(an);
    wireSideRow(all, () => pickSide(c.id, null, `side:all:${c.id}`));
    nav.appendChild(all);
    const walk = (node: PaletteNode): void => {
      const key = `${c.id}|${node.path}`;
      const hasKids = node.children.length > 0;
      const nOpen = hasKids && sideOpen.has(key);
      const g = mkRow(`side:grp:${key}`, node.depth + 1, node.path, { expanded: hasKids ? nOpen : undefined, selected: c.id === selCol && grpFilter === node.path, grp: true });
      const gn = document.createElement('span');
      gn.className = 'vs-name';
      gn.textContent = node.label;
      g.appendChild(gn);
      wireSideRow(g, () => pickSide(c.id, node.path, `side:grp:${key}`), hasKids ? key : undefined);
      nav.appendChild(g);
      if (nOpen) node.children.forEach(walk);
    };
    for (const node of paletteTree(vmCols, vmVars, c.id)) if (node.depth > 0) walk(node);
  }
  const items = Array.from(nav.querySelectorAll<HTMLElement>('.vs-item'));
  const want = focusSideKey ?? hadFocus;
  const target = (want && items.find((x) => x.dataset.key === want)) || items.find((x) => x.getAttribute('aria-selected') === 'true') || items[0];
  if (target) target.tabIndex = 0;
  if (want && target && (focusSideKey || hadFocus)) target.focus({ preventScroll: true });
  focusSideKey = null;
}
/** 사이드바 줄 — 이름 누름 = 고르기, [▸/▾] 누름 = 펴고 접기만(openKey가 있을 때). */
function wireSideRow(d: HTMLElement, pick: () => void, openKey?: string): void {
  d.addEventListener('click', (e) => {
    if (openKey && (e.target as HTMLElement).closest('.vs-chev')) { toggleSideOpen(openKey, d.dataset.key ?? ''); return; }
    pick();
  });
  d.addEventListener('keydown', (ev) => sideKey(ev, d, pick, openKey));
}
/** 사이드바 키(tree — §2.7과 같음): ↑↓ 보이는 줄 · → 펴기(펴 있으면 첫 아이) · ← 접기(접혔으면 부모) · Home/End · Enter/Space 고르기. */
function sideKey(ev: KeyboardEvent, el: HTMLElement, pick: () => void, openKey?: string): void {
  const items = Array.from($('varSide').querySelectorAll<HTMLElement>('.vs-item'));
  const i = items.indexOf(el);
  const lv = Number(el.dataset.level);
  const go = (target: HTMLElement | undefined): void => {
    if (!target) return;
    items.forEach((x) => (x.tabIndex = -1));
    target.tabIndex = 0;
    target.focus();
  };
  const k = ev.key;
  const expanded = el.getAttribute('aria-expanded');
  if (k === 'ArrowDown') go(items[i + 1]);
  else if (k === 'ArrowUp') go(items[i - 1]);
  else if (k === 'Home') go(items[0]);
  else if (k === 'End') go(items[items.length - 1]);
  else if (k === 'ArrowRight') {
    if (expanded === 'false' && openKey) toggleSideOpen(openKey, el.dataset.key ?? '');
    else if (expanded === 'true') go(items[i + 1]);
  } else if (k === 'ArrowLeft') {
    if (expanded === 'true' && openKey) toggleSideOpen(openKey, el.dataset.key ?? '');
    else { for (let j = i - 1; j >= 0; j--) if (Number(items[j].dataset.level) < lv) { go(items[j]); break; } }
  } else if (k === 'Enter' || k === ' ') pick();
  else return;
  ev.preventDefault();
}

/* ---------- 값 글 · 견본 ---------- */
const swatchHtml = (hex: string | null): string => (hex ? `<span class="bf-swatch" style="background:${escapeHtml(hex)}"></span>` : '');
/** 별칭 대상 이름의 글(V-D5) — 다른 곳(연결 트리 등)에서도 쓴다. */
function cellText(cell: VarCell | undefined): string {
  if (!cell) return '—';
  if (cell.kind === 'alias') return `→ ${leafName(cell.aliasName)}`;
  if (cell.kind === 'color') return cell.hex.toUpperCase();
  if (cell.kind === 'number') { const n = Number(cell.text); return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : cell.text; }
  return cell.text;
}
/** 동그라미 칠(V-P1) — 색 칸(이미 따라간 값), 투명도가 100% 아니면 바둑판 위에(안쪽 <i>), 색이 아니거나 없으면 빈 원. */
function paintSwatch(el: HTMLElement, cell: VarCell | null | undefined): void {
  const r = cell && cell.kind !== 'alias' ? cell : null;
  if (!r || r.kind !== 'color') { el.style.background = 'transparent'; return; }
  const pct = r.alpha != null ? alphaPct(r.alpha) : 100;
  if (pct >= 100) { el.style.background = r.hex; return; }
  el.classList.add('ck');
  const i = document.createElement('i');
  i.style.background = r.hex;
  i.style.opacity = String(r.alpha);
  el.appendChild(i);
}
/** 칸의 따라간 값(§4.6 V-F1 "따라가기 모드"). */
const cellResolved = (v: VarRow, modeId: string, cell?: VarCell): Exclude<VarCell, { kind: 'alias' }> | null =>
  resolveForMode(cell ?? v.values[modeId], v.collectionId, modeId, vmCols, vmVars, libVars);

/* ---------- 오른쪽 표(VF-D1 · VF-D2d · VF-D5 · VF-D6) ---------- */
const TYPE_ICON: Record<VarRow['type'], Parameters<typeof icon>[0]> = { FLOAT: 'hash-plain', COLOR: 'contrast', STRING: 'type', BOOLEAN: 'toggle-right' };
/** 이름 칸 · 알약의 종류 상자(VF-D2d) — 14 상자 + 아이콘 9, aria-hidden. */
function typeBox(type: VarRow['type']): HTMLElement {
  const b = document.createElement('span');
  b.className = 'vf-tb';
  b.setAttribute('aria-hidden', 'true');
  b.appendChild(icon(TYPE_ICON[type], 'sm'));
  return b;
}
/** 칸 편집이 보낸 값(저장 중 — §4.6 V-F1 "저장 중 칸 모습"). 표가 다시 와도 그 칸은 이것으로 그린다. */
function pendingCell(v: VarRow, modeId: string): VarCell | undefined {
  if (cellQueue && cellQueue.id === v.id && cellQueue.modeId === modeId) return cellQueue.cell; // 기다리는 값이 보낸 값보다 앞(색 고르개 — §4.6 V-F1)
  return cellSave && cellSave.id === v.id && cellSave.modeId === modeId ? cellSave.cell : undefined;
}
/** 색 고르개가 열린 칸의 지금 값(끄는 동안 — 저장 중 모습 없이 바로 그 색). */
function liveCell(v: VarRow, modeId: string): VarCell | undefined {
  return cellEd?.cp && cellEd.v.id === v.id && cellEd.modeId === modeId ? cellEd.cp.live ?? undefined : undefined;
}
/* ---------- B.104 별칭 맞추기 띠(ia-v4 §4.6 "변수 탭 — 별칭 맞추기 띠") ---------- */
let aliasFixN = 0;
/** 띠 — 플러그인 Semantic을 골랐고 n > 0일 때만. 숨을 때 포커스가 단추에 있었으면 검색 칸으로. */
/* ---------- B.155 이어받기 묻기 띠(ia-v4 §2.25 AD-D3 · AD-D4) ---------- */
let adoptNames: string[] = [];
/** 이번 탭 들어옴 뒤 VAR_TABLE을 받았는가 — Dark 링크 포커스를 표를 받은 뒤로 미룬다. */
let adoptTableSeen = false;
let adoptFocusPending = false;
function renderAdopt(): void {
  const box = $('adoptNotice');
  const show = !!vmCols && vmOpen && varScreen() === 'list' && adoptNames.length > 0;
  if (!show) {
    if (!box.hidden && box.contains(document.activeElement)) $('varSearch').focus();
    box.hidden = true;
  } else {
    const two = adoptNames.length >= 2;
    const text = two ? t('list.adoptTwo') : t('list.adoptOne', { name: adoptNames[0] });
    if ($('adoptText').textContent !== text) $('adoptText').textContent = text;
    $('btnAdoptUse').textContent = t(two ? 'list.adoptUse' : 'list.adoptUseOne');
    box.hidden = false;
  }
  if (adoptFocusPending && adoptTableSeen && activeTab === 'variables') {
    adoptFocusPending = false;
    (show ? $('btnAdoptUse') : $('tabbtn-variables')).focus();
  }
}
function adoptSend(use: boolean): void {
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  send({ type: 'ADOPT_COLLECTIONS', use });
}
$('btnAdoptUse').addEventListener('click', () => adoptSend(true));
$('btnAdoptKeep').addEventListener('click', () => adoptSend(false));
/** [Use them] · [Keep as mine] 결과(AD-D4) — Toast. 표 · 띠는 작업 직후 다시 읽기가 고친다. */
function onAdoptResult(msg: Extract<CodeToUi, { type: 'ADOPT_RESULT' }>): void {
  if (!msg.names.length) return;
  if ($('adoptNotice').contains(document.activeElement)) $('varSearch').focus(); // 띠가 사라지기 전에 포커스를 옮긴다
  if (!msg.use) notify(t('list.adoptKept'), 'success');
  else notify(msg.names.length >= 2 ? t('list.adoptUsedTwo') : t('list.adoptUsedOne', { name: msg.names[0] }), 'success');
}

function renderAliasFix(): void {
  renderAdopt();
  const box = $('aliasFixNotice');
  const btn = $('btnAliasFix');
  const sel = vmCols && vmOpen && varScreen() === 'list' ? currentSel() : null;
  const col = sel && sel.kind === 'col' ? vmCols.find((c) => c.id === sel.id) : undefined;
  const show = !!col && col.tier === 2 && col.tierWhy?.kind === 'owned' && aliasFixN > 0;
  if (!show) {
    if (!box.hidden && document.activeElement === btn) $('varSearch').focus();
    box.hidden = true;
    return;
  }
  const text = t('list.aliasFixNotice', { n: aliasFixN });
  if (box.hidden) {
    box.hidden = false; // 라이브 영역이 먼저 보인 뒤 글을 넣는다(읽히게)
    $('aliasFixText').textContent = '';
    setTimeout(() => { if (!box.hidden) $('aliasFixText').textContent = t('list.aliasFixNotice', { n: aliasFixN }); }, 0);
  } else if ($('aliasFixText').textContent !== text) $('aliasFixText').textContent = text;
}
$('btnAliasFix').addEventListener('click', () => send({ type: 'FIX_USER_ALIASES' }));
/** [별칭 맞추기] 결과(UA-D6) — Toast. 표 · 띠는 작업 직후 다시 읽기가 고친다. */
function onUserAliasResult(msg: Extract<CodeToUi, { type: 'USER_ALIAS_RESULT' }>): void {
  if (msg.error) notify(msg.error, 'warning');
  else if (msg.written <= 0) notify(t('list.aliasFixNone'), 'info');
  else notify(t('list.aliasFixed', { n: msg.written }) + (msg.added > 0 ? t('dark.scalePart', { g: msg.added }) : ''), 'success');
}

function renderVarList(): void {
  renderAliasFix();
  if (!vmOpen || varScreen() !== 'list') return;
  closeCellEd(); // 다시 그리면 칸이 바뀐다 — 열린 칸 편집 창은 고치지 않고 닫는다(열린 동안은 미뤄 여기 오지 않음)
  const sel = currentSel();
  renderSidebar(sel);
  const tree = $('varTree');
  const main = varMain();
  const prevScroll = main.scrollTop; // 표 상자 세로 자리(B.98 VB-D5 — 페이지는 스크롤하지 않음)
  const hadFocus = tree.contains(document.activeElement);
  // B.41 VO-D4: 저장으로 줄이 옮겨 갔는지 — 포커스 칸의 표 상자 안 세로 자리를 그리기 전후로 견준다
  const prevFocusTop = hadFocus ? (document.activeElement as HTMLElement).getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop : null;
  clearMount(tree);
  const searching = !!query.trim();
  $('varSide').classList.toggle('dim', searching);
  ($('btnSearchClear') as HTMLElement).hidden = !query;
  const colId = sel.kind === 'col' ? sel.id : null;
  const blocks: HTMLElement[] = [];
  if (searching) {
    // 검색 중(VF-P6) — 컬렉션마다 표 하나(사이드바 순서), 경로 머리는 경로만.
    const groups = paletteGroups(vmCols, vmVars, colId, query);
    const byCol = new Map<string, { path: string; rows: VarRow[] }[]>();
    for (const g of groups) {
      const path = g.key.slice(g.collectionId.length + 1);
      const arr = byCol.get(g.collectionId) ?? [];
      arr.push({ path, rows: g.rows });
      byCol.set(g.collectionId, arr);
    }
    for (const [cid, gs] of byCol) {
      const col = vmCols.find((c) => c.id === cid);
      if (!col) continue;
      const head = document.createElement('div');
      head.className = 'vf-colhead';
      const bd = document.createElement('span');
      bd.className = 'ds-badge vs-badge';
      bd.setAttribute('aria-hidden', 'true');
      bd.textContent = tierBadge(col);
      head.append(bd, col.name);
      blocks.push(head);
      blocks.push(varTableEl(col, gs, col.name));
    }
  } else if (colId) {
    const col = vmCols.find((c) => c.id === colId);
    const gs: { path: string; rows: VarRow[] }[] = [];
    for (const n of flattenPaletteTree(paletteTree(vmCols, vmVars, colId))) {
      if (!n.rows.length) continue; // 바로 든 변수가 없는 중간 단은 머리가 없다(VF-D6)
      if (grpFilter && !(n.path === grpFilter || n.path.startsWith(grpFilter + '/'))) continue;
      gs.push({ path: n.path, rows: n.rows });
    }
    if (col && gs.length) blocks.push(varTableEl(col, gs, t('list.gridAria')));
  }
  if (!blocks.length) {
    const d = document.createElement('div');
    d.className = 'vt-empty';
    if (searching) {
      d.append(t('list.noMatch', { q: query.trim() }), ' · ');
      const b = document.createElement('button');
      b.className = 'link link-btn ds-btn--link';
      b.type = 'button';
      b.textContent = t('list.searchClear');
      b.addEventListener('click', () => clearSearch(true));
      d.appendChild(b);
    } else d.textContent = t('v4.colEmpty');
    blocks.push(d);
  }
  tree.append(...blocks);
  sizeVarTables();
  varListGen++;
  // 키보드: 정지점 1개(roving tabindex — 모든 표 통틀어). 그 열이 없어지면 이름 칸, 그 줄이 없으면 첫 칸.
  const focusables = gridItems();
  let target = focusKey ? focusables.find((x) => x.dataset.key === focusKey) : undefined;
  if (!target && focusKey?.startsWith('m:')) { const id = focusKey.slice(focusKey.indexOf('|') + 1); target = focusables.find((x) => x.dataset.key === `v:${id}`); }
  for (const f of focusables) f.tabIndex = -1;
  target = target ?? focusables[0];
  target?.setAttribute('tabindex', '0');
  if (target && hadFocus) target.focus({ preventScroll: true });
  if (Math.abs(main.scrollTop - prevScroll) > 1) main.scrollTop = prevScroll;
  // VO-D4(ia-v4 §4.6 "저장 뒤 줄이 옮겨 갈 때"): 포커스가 있던 줄이 다른 자리로 옮겨 갔으면, 되돌린 스크롤 뒤에
  // 그 칸이 보이는 데까지만 스크롤한다(이미 보이면 그대로 — scroll-padding이 sticky 열 머리 · Toast를 비킨다).
  if (target && hadFocus && prevFocusTop !== null) {
    const nowTop = target.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
    if (Math.abs(nowTop - prevFocusTop) > 1) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  syncFootShadow();
}
/** 표 하나(grid) — 열 머리(표 상자 위에 붙음) + 몸통(경로 머리 · 줄). 위아래 · 좌우 스크롤은 표 상자(.vl-main)가 맡는다(B.98 VB-D5 · VB-D7). */
function varTableEl(col: VarCollection, groups: { path: string; rows: VarRow[] }[], label: string): HTMLElement {
  const modes = col.modes;
  const wrap = document.createElement('div');
  wrap.className = 'vf-tbl';
  wrap.setAttribute('role', 'grid');
  wrap.setAttribute('aria-label', label);
  wrap.setAttribute('aria-colcount', String(modes.length + 1));
  wrap.dataset.modes = String(modes.length);
  const head = document.createElement('div');
  head.className = 'vf-head';
  head.setAttribute('role', 'row');
  const hn = document.createElement('div');
  hn.className = 'vf-c vf-n';
  hn.setAttribute('role', 'columnheader');
  hn.textContent = t('list.colName');
  hn.appendChild(colGripEl()); // 이름 열 폭 끌기(V-F2 VF-D21)
  const hm = document.createElement('div');
  hm.className = 'vf-ms';
  for (const m of modes) {
    const c = document.createElement('div');
    c.className = 'vf-c vf-v';
    c.setAttribute('role', 'columnheader');
    const nm = document.createElement('span');
    nm.className = 't';
    nm.textContent = m.name;
    c.appendChild(nm);
    if (modes.length > 1 && m.modeId === (col.defaultModeId ?? modes[0]?.modeId)) {
      const tag = document.createElement('span');
      tag.className = 'vf-def';
      tag.textContent = t('list.modeDefaultTag');
      c.appendChild(tag);
    }
    c.title = m.name;
    hm.appendChild(c);
  }
  head.append(hn, hm);
  const body = document.createElement('div');
  body.className = 'vf-body';
  for (const g of groups) {
    if (g.path) {
      const gh = document.createElement('div');
      gh.className = 'vf-gh';
      gh.setAttribute('role', 'row');
      const gc = document.createElement('div');
      gc.setAttribute('role', 'gridcell');
      gc.setAttribute('aria-colspan', String(modes.length + 1));
      gc.textContent = g.path;
      gc.title = g.path;
      gh.appendChild(gc);
      body.appendChild(gh);
    }
    for (const v of g.rows) body.appendChild(varRowEl(v, col));
  }
  wrap.append(head, body);
  return wrap;
}
/** 열 폭(VF-D2d · tableColWidths) — 목록 폭이 바뀔 때(창 크기 · 세로 스크롤 막대)도 다시. */
/** 사용자가 끈 이름 열 폭(V-F2 VF-D21) — 목록의 모든 표에 같은 폭. 기억하지 않는다(플러그인을 다시 열면 기본). */
let nameColW: number | null = null;
/** 이름 머리 칸 안쪽 오른쪽 8의 끌기 손잡이 — 포인터 전용(키보드 조절 없음 · aria-hidden). 포인터를 붙잡아 창 밖에서도 받는다. */
function colGripEl(): HTMLElement {
  const g = document.createElement('div');
  g.className = 'vf-grip';
  g.setAttribute('aria-hidden', 'true');
  g.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const head = g.parentElement as HTMLElement;
    const x0 = e.clientX;
    const w0 = head.getBoundingClientRect().width;
    g.setPointerCapture(e.pointerId);
    g.classList.add('dragging');
    document.body.classList.add('col-resizing');
    const move = (ev: PointerEvent): void => {
      nameColW = clampNameW(w0 + ev.clientX - x0, $('varTree').clientWidth);
      sizeVarTables();
    };
    const end = (): void => {
      g.classList.remove('dragging');
      document.body.classList.remove('col-resizing');
      g.removeEventListener('pointermove', move);
      g.removeEventListener('pointerup', end);
      g.removeEventListener('pointercancel', end);
      g.removeEventListener('lostpointercapture', end);
    };
    g.addEventListener('pointermove', move);
    g.addEventListener('pointerup', end);
    g.addEventListener('pointercancel', end); // 붙잡기를 잃거나 취소되면 마지막 폭에서 끝(되돌리지 않음)
    g.addEventListener('lostpointercapture', end);
  });
  g.addEventListener('click', (e) => e.stopPropagation()); // 끌기 뒤 클릭이 다른 동작으로 이어지지 않게
  return g;
}
function sizeVarTables(): void {
  const tree = $('varTree');
  const w = tree.clientWidth;
  if (!w) return;
  for (const tb of Array.from(tree.querySelectorAll<HTMLElement>('.vf-tbl'))) {
    const cw = tableColWidths(w, Number(tb.dataset.modes) || 1, nameColW);
    tb.style.setProperty('--vf-name', `${cw.name}px`);
    tb.style.setProperty('--vf-val', `${cw.val}px`);
    tb.classList.toggle('scroll', cw.scroll);
  }
}
let varTreeRO: ResizeObserver | null = null;
function watchVarTreeSize(): void {
  if (varTreeRO || typeof ResizeObserver === 'undefined') return;
  varTreeRO = new ResizeObserver(() => sizeVarTables());
  varTreeRO.observe($('varTree'));
}
/** 줄 하나(row) — 이름 칸(rowheader, data-key `v:{id}`) + 모드마다 값 칸(gridcell, data-key `m:{modeId}|{id}`). */
function varRowEl(v: VarRow, col: VarCollection): HTMLElement {
  const row = document.createElement('div');
  row.className = 'vf-r';
  row.setAttribute('role', 'row');
  row.dataset.row = v.id;
  if (v.id === jumpedId) row.classList.add('jumped'); // [→]로 옮겨 간 줄(§4.8)
  const n = document.createElement('div');
  n.className = 'vf-c vf-n';
  n.setAttribute('role', 'rowheader');
  n.dataset.key = `v:${v.id}`;
  n.dataset.id = v.id;
  const tx = document.createElement('span');
  tx.className = 't';
  tx.textContent = leafName(v.name);
  const lk = document.createElement('span');
  lk.className = 'vf-lk';
  lk.setAttribute('aria-hidden', 'true');
  lk.appendChild(icon('link', 'sm'));
  n.append(typeBox(v.type), tx, lk);
  n.title = v.name;
  n.setAttribute('aria-label', v.name);
  wireNameCell(n, v);
  const ms = document.createElement('div');
  ms.className = 'vf-ms';
  for (const m of col.modes) ms.appendChild(valueCellEl(v, m));
  row.append(n, ms);
  return row;
}
/** 값 칸(VF-D2d) — 별칭 = 테두리 알약(색 점 또는 종류 상자 + 끝 두 마디, 값 없음), 직접 값 = 글자만(색은 점 + "FFFFFF"). */
function valueCellEl(v: VarRow, m: { modeId: string; name: string }): HTMLElement {
  const c = document.createElement('div');
  c.className = 'vf-c vf-v';
  c.setAttribute('role', 'gridcell');
  c.dataset.key = `m:${m.modeId}|${v.id}`;
  c.dataset.id = v.id;
  c.dataset.mode = m.modeId;
  const live = liveCell(v, m.modeId);
  const pend = live ? undefined : pendingCell(v, m.modeId);
  const cell = live ?? pend ?? v.values[m.modeId];
  const r = cellResolved(v, m.modeId, cell);
  if (pend) { c.classList.add('saving'); c.setAttribute('aria-busy', 'true'); }
  if (cell?.kind === 'alias') {
    const pill = document.createElement('span');
    pill.className = 'vf-pill';
    if (v.type === 'COLOR') { const sw = document.createElement('span'); sw.className = 'vf-sw'; sw.setAttribute('aria-hidden', 'true'); paintSwatch(sw, r); pill.appendChild(sw); }
    else pill.appendChild(typeBox(v.type));
    const tx = document.createElement('span');
    tx.className = 'tx';
    const bdi = document.createElement('bdi');
    bdi.textContent = lastTwo(cell.aliasName);
    tx.appendChild(bdi);
    pill.appendChild(tx);
    c.appendChild(pill);
  } else {
    if (v.type === 'COLOR' && cell) { const sw = document.createElement('span'); sw.className = 'vf-sw'; sw.setAttribute('aria-hidden', 'true'); paintSwatch(sw, cell); c.appendChild(sw); }
    const pv = document.createElement('span');
    pv.className = 'vf-pv';
    pv.textContent = tableValueText(cell);
    c.appendChild(pv);
  }
  // 툴팁 · 접근성 이름(VF-P9) — 값은 "#FFFFFF 50%"처럼 varValueText, 별칭은 "→ {대상 전체 이름}[ / {따라간 값}]".
  const val = cell?.kind === 'alias' ? (r ? `→ ${cell.aliasName} / ${varValueText(r)}` : `→ ${cell.aliasName}`) : cellTipText(cell);
  c.title = t('list.cellTip', { mode: m.name, value: val });
  const aria = cell?.kind === 'alias' ? (r ? `${varValueText(r)}, → ${cell.aliasName}` : `→ ${cell.aliasName}`) : varValueText(cell);
  c.setAttribute('aria-label', `${leafName(v.name)} · ${m.name}, ${aria}`);
  c.setAttribute('aria-describedby', 'vfCellHint');
  wireValueCell(c, v, m.modeId);
  return c;
}
/** 툴팁 · 접근성 이름의 값 — 별칭은 "→ {전체 이름}", 직접 값은 값 글(V-P2 — 색은 "#RRGGBB {p}%"). */
function cellTipText(cell: VarCell | undefined): string {
  if (!cell) return '—';
  if (cell.kind === 'alias') return `→ ${cell.aliasName}`;
  return varValueText(cell);
}
/** 오른쪽 표의 포커스 가능한 칸(이름 칸 · 값 칸), 화면 순서. */
function gridItems(): HTMLElement[] {
  return Array.from($('varTree').querySelectorAll<HTMLElement>('[data-key]'));
}
function focusGridItem(target: HTMLElement | undefined): void {
  if (!target) return;
  gridItems().forEach((x) => (x.tabIndex = -1));
  target.tabIndex = 0;
  focusKey = target.dataset.key ?? null;
  target.focus();
  target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/* ---------- 조작(§4.6 V-F1 조작 표) ---------- */
function wireCommon(el: HTMLElement, v: VarRow): void {
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); openVarMenuFor(v, el, e.clientX, e.clientY); });
  // 키보드 포커스에도 툴팁 내용을 띄운다(§4.6).
  el.addEventListener('focus', () => { if (el.matches(':focus-visible')) showItemTip(el); });
  el.addEventListener('blur', hideItemTip);
}
/** 이름 칸 — 클릭 = 연결(더블클릭도 한 번), Enter = 상세, Space = 연결. */
function wireNameCell(el: HTMLElement, v: VarRow): void {
  el.addEventListener('click', (e) => {
    focusKey = el.dataset.key ?? null;
    gridItems().forEach((x) => (x.tabIndex = -1));
    el.tabIndex = 0;
    if (e.detail > 1) return;
    applyVar(v);
  });
  el.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); openDetail({ local: v }, el); return; }
    if (ev.key === ' ') { ev.preventDefault(); applyVar(v); return; }
    if (ev.key === 'ContextMenu' || (ev.key === 'F10' && ev.shiftKey)) { ev.preventDefault(); openVarMenuFor(v, el); return; }
    gridKey(ev, el);
  });
  wireCommon(el, v);
}
/** 값 칸 — 클릭 · F2 = 그 모드 값 고치기(칸 편집 창), Enter = 상세, Space = 연결. */
function wireValueCell(el: HTMLElement, v: VarRow, modeId: string): void {
  el.addEventListener('click', (e) => {
    focusKey = el.dataset.key ?? null;
    gridItems().forEach((x) => (x.tabIndex = -1));
    el.tabIndex = 0;
    if (e.detail > 1) return;
    openCellEd(v, modeId, el);
  });
  el.addEventListener('keydown', (ev) => {
    if (ev.key === 'F2') { ev.preventDefault(); openCellEd(v, modeId, el); return; }
    if (ev.key === 'Enter') { ev.preventDefault(); openDetail({ local: v }, el); return; }
    if (ev.key === ' ') { ev.preventDefault(); applyVar(v); return; }
    if (ev.key === 'ContextMenu' || (ev.key === 'F10' && ev.shiftKey)) { ev.preventDefault(); openVarMenuFor(v, el); return; }
    gridKey(ev, el);
  });
  wireCommon(el, v);
}
let itemTip: HTMLElement | null = null;
function showItemTip(el: HTMLElement): void {
  hideItemTip();
  const tip = document.createElement('div');
  tip.className = 'vt-tip';
  tip.setAttribute('aria-hidden', 'true');
  tip.textContent = el.title;
  $('overlayRoot').appendChild(tip);
  const r = el.getBoundingClientRect();
  const w = tip.offsetWidth;
  tip.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - w - 4))}px`;
  tip.style.top = `${r.bottom + 4 + tip.offsetHeight > window.innerHeight - 24 ? r.top - tip.offsetHeight - 4 : r.bottom + 4}px`;
  itemTip = tip;
}
function hideItemTip(): void {
  itemTip?.remove();
  itemTip = null;
}

/** 표 키(§4.6 V-F1 키보드 — grid) — ↑↓ 같은 열의 위 · 아래 줄(경로 머리 건너뜀 · 표 넘어 — 그 열이 없으면 마지막 열),
 *  ←→ 같은 줄의 옆 칸, Home/End 줄의 처음 · 끝 칸, PageUp/Down 10줄, Esc 검색 지우기. */
function gridKey(ev: KeyboardEvent, el: HTMLElement): void {
  const rows = Array.from($('varTree').querySelectorAll<HTMLElement>('.vf-r'));
  const cellsOf = (r: HTMLElement): HTMLElement[] => Array.from(r.querySelectorAll<HTMLElement>('[data-key]'));
  const row = el.closest<HTMLElement>('.vf-r');
  if (!row) return;
  const ri = rows.indexOf(row);
  const cells = cellsOf(row);
  const ci = cells.indexOf(el);
  const toRow = (j: number): void => {
    const r = rows[Math.max(0, Math.min(rows.length - 1, j))];
    if (!r) return;
    const cs = cellsOf(r);
    focusGridItem(cs[Math.min(ci, cs.length - 1)]);
  };
  const k = ev.key;
  if (k === 'ArrowDown') toRow(ri + 1);
  else if (k === 'ArrowUp') toRow(ri - 1);
  else if (k === 'ArrowRight') focusGridItem(cells[Math.min(cells.length - 1, ci + 1)]);
  else if (k === 'ArrowLeft') focusGridItem(cells[Math.max(0, ci - 1)]);
  else if (k === 'Home') focusGridItem(cells[0]);
  else if (k === 'End') focusGridItem(cells[cells.length - 1]);
  else if (k === 'PageDown') toRow(ri + 10);
  else if (k === 'PageUp') toRow(ri - 10);
  else if (k === 'Escape' && query) clearSearch(true);
  else return;
  ev.preventDefault();
}

/* ---------- 클릭 연결(§4.7) ---------- */
let applyVarReq = 0;
/** 보낸 변수가 색인가 — 결과 문장의 "색이 / 값이 바뀌었어요"를 가른다(이름으로 다시 찾지 않는다 — §4.7 S-4). */
let applyVarKind: ReturnType<typeof varKind> = 'other';
/** 쓰기 작업 잠금 사유(§4.6 쓰기 잠금) — 없으면 null. */
function writeLockReason(skipReq?: number): string | null {
  if (bindLinking) return t('bind.waitLink');
  const other = otherWriteOp(skipReq);
  return other ? t('bind.waitOp', { op: other }) : null;
}
function applyVar(v: VarRow, target?: ApplyTarget): void {
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  if (!curSel.count) { notify(t('status.noSelection'), 'warning'); return; }
  if (!target && varKind(v) === 'other') { notify(t('apply.otherKind'), 'warning'); return; }
  applyVarReq = ++bindReqSeq;
  applyVarKind = varKind(v);
  send({ type: 'APPLY_VARIABLE', reqId: applyVarReq, id: v.id, ...(target ? { target } : {}) });
}
function onVariableApplied(msg: Extract<CodeToUi, { type: 'VARIABLE_APPLIED' }>): void {
  if (msg.reqId !== applyVarReq) return;
  const tip = Object.entries(msg.skipReasons).filter(([, n]) => n > 0).map(([k, n]) => `${t('apply.reason.' + k)} ${n}`).join(' · ');
  if (!msg.applied) { notify(t('apply.none', { name: msg.name }), 'warning', { tip }); return; }
  // 값이 바뀐 레이어가 있을 때만 덧붙인다(§4.7 "지정 결과 문장 — S-4") — 등급은 건너뜀만 본다.
  const changed = (msg.changed ?? 0) > 0 ? t(applyVarKind === 'color' ? 'apply.changedColor' : 'apply.changedValue') : '';
  notify(t('apply.done', { n: msg.applied, name: msg.name }) + changed + (msg.skipped ? t('apply.skipped', { m: msg.skipped }) : '') + t('apply.undo'), msg.skipped ? 'warning' : 'success', { tip });
}

/* ---------- 행 메뉴(§4.6 우클릭) ---------- */
function openVarMenuFor(v: VarRow, el: HTMLElement, x?: number, y?: number): void {
  const r = el.getBoundingClientRect();
  focusKey = el.dataset.key ?? null; // 메뉴 뒤 다시 그려도 그 줄에 포커스(§4.6 포커스 지키기)
  el.classList.add('menu-open');
  const kind = varKind(v);
  const targets = APPLY_TARGETS[kind] ?? [];
  const items: MenuItem[] = [];
  if (targets.length) {
    const sub: MenuItem[] = targets.map((tg) => {
      const ok = targetAllowed(judgeScopes(v), tg);
      return { label: t('apply.t.' + tg), disabled: !ok, note: ok ? undefined : t('apply.notInScope'), onSelect: () => applyVar(v, tg) };
    });
    items.push({ label: t('apply.elsewhere'), submenu: sub, disabled: !curSel.count, note: curSel.count ? undefined : t('status.noSelection'), onSelect: () => {} });
  }
  items.push({ label: t('vm.detail'), onSelect: () => openDetail({ local: v }, el), focusElsewhere: true });
  const lock = dupPaidReason(v);
  items.push({ label: t('vm.duplicate'), disabled: !!lock, note: lock ?? undefined, onSelect: () => duplicateVar(v) });
  items.push({ label: t('vm.delete'), separatorBefore: true, onSelect: () => confirmDeleteVar(v, el), focusElsewhere: true });
  openMenu(x ?? r.left + 24, y ?? r.bottom, items, el, () => el.classList.remove('menu-open'));
}

/* ---------- 검색 ---------- */
function clearSearch(render = true): void {
  query = '';
  ($('varSearch') as HTMLInputElement).value = '';
  if (render) { renderVarList(); ($('varSearch') as HTMLElement).focus(); }
}

/* ---------- 상세 팝업 · 고치기(§4.4 상세 팝업 · 고치기, PR 3.5) ---------- */
let detailReq = 0;
let detailBox: HTMLElement | null = null;
let detailUsesEl: HTMLElement | null = null;
/** 상세 [쓰인 곳 {n}] 탭 글의 수 칸(§4.8 VF-D35) — 찾는 중 · 기준 없음 · 큰 선택이면 비움. */
let detailUsesCount: HTMLElement | null = null;

/** 닫은 뒤 포커스(§4.8) — 변수 탭의 그 변수(새 자리). 보이지 않으면 첫 항목 + present=false. */
function focusAfterDetail(id: string): { el: HTMLElement; present: boolean } {
  const items = gridItems();
  const hit = items.find((x) => x.dataset.key === `v:${id}`);
  // 검색 · 그룹 거름으로 숨었으면 첫 항목(§4.8).
  const el = hit ?? items[0] ?? $('varSearch');
  items.forEach((x) => (x.tabIndex = -1));
  el.tabIndex = 0;
  focusKey = el.dataset.key ?? null;
  return { el, present: !!hit };
}

/** "쓰인 곳"(§4.8) — 목록 기준 안에서 **직접 연결만**(FIND_VAR_USERS에 그 변수 id 하나). run()은 다시 찾기(값이 바뀐 뒤). */
let detailVarId: string | null = null;
function usesBlock(id: string): { box: HTMLElement; list: HTMLElement; run: () => void } {
  const usesBox = document.createElement('div');
  usesBox.className = 'var-uses';
  const usesList = document.createElement('div');
  usesBox.appendChild(usesList);
  const findUses = (): void => {
    if (!baseline) return;
    detailReq = ++bindReqSeq;
    detailVarId = id;
    usesList.textContent = t('common.running');
    send({ type: 'FIND_VAR_USERS', reqId: detailReq, varIds: [id], nodeIds: baseline.ids, limit: DETAIL_LIMIT });
  };
  const run = (): void => {
    detailReq = 0; // 앞 팝업의 늦은 VAR_USERS가 들어오지 않게(§4.8 VF-D35)
    if (detailUsesCount) detailUsesCount.textContent = '';
    clearMount(usesList);
    if (!baseline) usesList.textContent = t('detail.usesNoSel');
    else if (baseline.scanned > BIG_SELECTION) {
      usesList.append(t('list.detailBig'), ' ');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'link ds-btn--link';
      b.textContent = t('list.find');
      b.addEventListener('click', findUses);
      usesList.appendChild(b);
    } else findUses();
  };
  return { box: usesBox, list: usesList, run };
}

/** focusName: "고치기…"로 열면 이름 칸, "상세"(Enter · 더블클릭 · 메뉴)면 [닫기](§2.10). */
function openDetail(ref: RowRef, returnEl: HTMLElement, focusName = false): void {
  void returnEl; // 닫은 뒤 포커스는 focusAfterDetail이 변수 탭 목록에서 찾는다
  openEditor(ref.local, focusName);
}

function onVarUsers(msg: Extract<CodeToUi, { type: 'VAR_USERS' }>): void {
  if (msg.reqId !== detailReq || !detailUsesEl || !detailBox || !modalEl) return;
  const box = detailUsesEl;
  clearMount(box);
  if (detailUsesCount) detailUsesCount.textContent = String(msg.places); // [쓰인 곳 {n}] 탭(VF-D35)
  // 머리 "{n}곳 · [모두 선택]"(§4.8) — n = 0이면 [모두 선택]은 aria-disabled.
  const head = document.createElement('div');
  head.className = 'uses-head';
  const cnt = document.createElement('span');
  cnt.textContent = t('v4.places', { n: msg.places });
  cnt.title = t('v4.usesTip');
  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'link link-btn ds-btn--link';
  all.textContent = t('detail.selectAll');
  const id = detailVarId;
  if (!msg.places || !id) setLock(all, 'prereq', t('vm.dNoUses'));
  // 누르면 보이는 레이어 줄 모두 선택 모양(§4.8 "선택 모양" — 이미 캔버스에서 선택돼 있어도 눌렀다는 것이 보이게). 성공 알림은 없다.
  const markUses = (only?: HTMLElement): void => {
    for (const x of Array.from(box.querySelectorAll<HTMLElement>('.var-use'))) {
      const on = !only || x === only;
      x.classList.toggle('selected', on);
      x.setAttribute('aria-pressed', String(on));
    }
  };
  all.addEventListener('click', () => { if (id && msg.places && !isLocked(all)) { markUses(); selectVarUsers([id]); } });
  head.append(cnt, ' · ', all);
  box.appendChild(head);
  for (const l of msg.layers) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'var-use';
    b.title = t('bind.layerSelectTip');
    b.innerHTML = `<span class="vu-layer">${escapeHtml(l.name)}</span>`;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { markUses(b); selectNodes([l.id], 'list'); }); // 그 줄만 선택 모양
    box.appendChild(b);
  }
  if (msg.totalLayers > msg.layers.length) {
    const more = document.createElement('div');
    more.className = 'hint';
    more.textContent = t('list.usesMore', { n: msg.totalLayers - msg.layers.length });
    box.appendChild(more);
  }
}
function selectVarUsers(varIds: string[]): void {
  if (!baseline) return;
  selectStatusTarget = 'list';
  send({ type: 'SELECT_VAR_USERS', varIds, nodeIds: baseline.ids });
}

/* ---------- 고치기 상태 ---------- */
interface EdField {
  modeId: string;
  modeName: string;
  /** 열 때(또는 마지막 저장 응답 뒤)의 칸. 값 없는 모드는 undefined. */
  base: VarCell | undefined;
  mode: 'value' | 'alias';
  /** 값일 때 글자(색 · 숫자 · 글자). */
  text: string;
  bool: boolean;
  /** 별칭일 때 대상 id. */
  aliasId: string | null;
  /** 값 칸에 손댔다(손대지 않은 칸은 표시값이 달라도 고친 것이 아니다). */
  touched: boolean;
  /** "값으로 적기"를 따라갈 수 없어 칸을 비웠다 → "값을 적어 주세요". */
  needValue: boolean;
  /** 피그마가 거절한 원문(저장 응답). 칸을 고치면 지운다. */
  figmaErr: string | null;
  dd: HTMLElement;
  /** 칸의 첫 컨트롤(입력 · 스위치 · 알약) — 첫 오류 칸 포커스용. */
  ctl: HTMLElement | null;
  ddBtn: HTMLButtonElement | null;
}
type EdSticky = 'deleted' | 'conflict' | 'maybe';
interface Editor {
  v: VarRow;
  nameText: string;
  nameFigmaErr: string | null;
  fields: EdField[];
  saving: { reqId: number; awaitingTable: boolean; res?: Extract<CodeToUi, { type: 'VARIABLE_UPDATED' }> } | null;
  timer: ReturnType<typeof setTimeout> | null;
  sticky: EdSticky | null;
  event: { text: string; err: boolean; tip?: string } | null;
  confirm: boolean;
  /** 별칭 고르개(§4.8) — selfScopes: 용도 거르기의 자기 용도, other: "용도가 다른 변수도 보기" 켬. */
  picker: { modeId: string; query: string; selfScopes: string[]; other: boolean } | null;
  lastField: HTMLElement | null;
  /** 시간 초과 · ERROR 뒤의 요청(늦은 응답은 목록만 맞춘다). */
  dead: Set<number>;
  /** 팝업을 연 뒤 무엇이든 바뀐 응답이 있었나 · 마지막 그런 응답이 일부 실패였나(닫을 때 상태 줄). */
  appliedAny: boolean;
  lastPartial: boolean;
  title: HTMLElement;
  nameInput: HTMLInputElement;
  nameField: HTMLElement;
  nameErr: HTMLElement;
  changes: HTMLElement;
  alert: HTMLElement;
  confirmRow: HTMLElement;
  btnKeep: HTMLButtonElement;
  btnClose: HTMLButtonElement;
  btnSave: HTMLButtonElement;
  usesRun: () => void;
  /** 새 변수 팝업(§4.9) — 있으면 [만들기]가 CREATE_VARIABLE을 보낸다. */
  create?: { collectionId?: string; label: string; opener: HTMLElement | null; reqId: number | null; paidLocked?: boolean };
  /** 유료 잠금 사유 줄(§4.9 F2) — 팝업이 열린 동안 늘 보인다(`event`와 따로). */
  paidAlert?: HTMLElement;
  /** 새 변수의 용도(별칭 고르개의 자기 용도, §4.8) — 고르개를 열 때 지금 이름 칸으로. */
  newScopes?: () => string[];
  /** [→] 이동을 닫기 전 확인 뒤에 한다(§4.8). */
  pendingJump?: string | null;
  /** 용도 고르기(§4.8 V-F4) — 참거짓 · 새 변수 팝업은 없음. */
  scope?: EdScope;
  /** 탭 [속성] · [쓰인 곳](§4.8 "탭 나누기" VF-D35) — 새 변수 팝업은 없음. */
  tabs?: EdTabs;
}
interface EdTabs {
  cur: 'props' | 'uses';
  props: HTMLElement;
  uses: HTMLElement;
  btnProps: HTMLButtonElement;
  btnUses: HTMLButtonElement;
  wrap: HTMLElement;
}
/** 상세 팝업 용도 칸 · 층(§4.8 "용도 고르기 — V-F4"). pick = 정리한 고른 것(normScopes). */
interface EdScope {
  pick: ScopeName[];
  err: string | null;
  open: boolean;
  dd: HTMLElement;
  box: HTMLButtonElement;
  label: HTMLElement;
  warn: SVGSVGElement;
  layer: HTMLElement | null;
  offScroll: (() => void) | null;
}
let ed: Editor | null = null;
/** 닫은 뒤에도 늦게 올 수 있는 시간 초과 요청 — 바뀐 응답이면 목록만 다시 읽는다. */
const edDeadReqs = new Set<number>();
const EDIT_TIMEOUT = 10000;

/** 별칭 대상의 표시(이름 · LIB · 삭제됨) — 로컬이면 지금 표의 이름, 아니면 base 칸의 이름. */
function edTarget(f: EdField, id: string): { name: string; remote: boolean; deleted: boolean } {
  const local = vmVars.find((v) => v.id === id);
  if (local) return { name: local.name, remote: false, deleted: false };
  const b = f.base?.kind === 'alias' && f.base.aliasId === id ? f.base : undefined;
  if (b?.remote) return { name: b.aliasName, remote: true, deleted: false };
  return { name: t('edit.deletedTarget'), remote: false, deleted: true };
}
/** 견본 색(고치기) — 그 모드 줄에서 시작해 대상 컬렉션의 기본 모드 값, 로컬 별칭 최대 5단계(목록 견본과 다름). */
function edSwatch(cell: VarCell | undefined): string | null {
  const r = resolveEditValue(cell, vmCols, vmVars);
  return r && r.kind === 'color' ? r.hex : null;
}

/** 한 칸의 판정 — 고친 것인가 · 입력 오류 · 보낼 값. */
function edDraft(f: EdField, type: VarRow['type']): { changed: boolean; err: string | null; value?: EditValue } {
  if (f.mode === 'alias') {
    const changed = !(f.base?.kind === 'alias' && f.base.aliasId === f.aliasId);
    return { changed, err: null, value: { kind: 'alias', targetId: f.aliasId ?? '' } };
  }
  if (!f.touched) return { changed: false, err: null };
  if (type === 'BOOLEAN') {
    if (f.needValue) return { changed: true, err: t('edit.errNeedValue') };
    const value: EditValue = { kind: 'bool', value: f.bool };
    return { changed: !sameCell(f.base, value), err: null, value };
  }
  const raw = f.text;
  if (f.needValue && raw === '') return { changed: true, err: t('edit.errNeedValue') };
  if (!f.base && raw.trim() === '') return { changed: false, err: null }; // 값 없는 모드를 비운 채로 둠
  let value: EditValue;
  if (type === 'COLOR') {
    const p = parseColorInput(raw);
    if (!p) return { changed: true, err: t('edit.errColor') };
    value = { kind: 'color', hex: p.hex, alpha: p.alpha };
  } else if (type === 'FLOAT') {
    const n = parseNumberInput(raw);
    if (n === null) return { changed: true, err: t('edit.errNumber') };
    value = { kind: 'number', value: n };
  } else value = { kind: 'string', text: raw };
  return { changed: !sameCell(f.base, value), err: null, value };
}
function edNameState(e: Editor): { changed: boolean; err: string | null; name: string } {
  const name = normalizeVarName(e.nameText);
  const changed = name !== normalizeVarName(e.v.name);
  const ne = changed ? nameError(e.nameText, e.v, vmVars) : null;
  return { changed, err: ne === 'emptySegment' ? t('edit.nameEmptySeg') : ne === 'duplicate' ? t('edit.nameDup') : null, name };
}
function edState(e: Editor): { changed: boolean; hasErr: boolean; firstErr: HTMLElement | null } {
  const n = edNameState(e);
  let changed = n.changed;
  let firstErr: HTMLElement | null = n.err ? e.nameInput : null;
  if (edScopeChanged(e)) changed = true; // 용도(§4.8 V-F4)
  for (const f of e.fields) {
    const d = edDraft(f, e.v.type);
    if (d.changed) changed = true;
    if (d.err && !firstErr) firstErr = f.ctl;
  }
  return { changed, hasErr: !!firstErr, firstErr };
}
/** 첫 오류 칸(입력 오류 + 피그마 거절). */
function edFirstErrorCtl(e: Editor): HTMLElement | null {
  if (edNameState(e).err || e.nameFigmaErr !== null) return e.nameInput;
  if (e.scope && e.scope.err !== null) return e.scope.box; // 이름 → 용도 → 값(§4.8 V-F4)
  for (const f of e.fields) if (edDraft(f, e.v.type).err || f.figmaErr !== null) return f.ctl;
  return null;
}

/** 단추 · 알림 줄 · 확인 줄 · 칸 표시 · 바뀌는 것 줄을 지금 상태로. */
function edChrome(): void {
  const e = ed;
  if (!e) return;
  const st = edState(e);
  const saving = !!e.saving;
  // 이름 칸
  const n = edNameState(e);
  e.nameField.classList.toggle('changed', n.changed);
  e.nameField.classList.toggle('err', !!n.err || e.nameFigmaErr !== null);
  e.nameInput.disabled = saving;
  e.nameErr.textContent = n.err ?? (e.nameFigmaErr !== null ? t('edit.nameRejected') : '');
  e.nameErr.title = !n.err && e.nameFigmaErr ? e.nameFigmaErr : '';
  e.nameErr.hidden = !e.nameErr.textContent;
  // 값 칸
  for (const f of e.fields) {
    const d = edDraft(f, e.v.type);
    const wrap = f.dd.querySelector<HTMLElement>('.ed-field');
    wrap?.classList.toggle('changed', d.changed);
    wrap?.classList.toggle('err', !!d.err || f.figmaErr !== null);
    f.dd.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button').forEach((x) => { if (!x.closest('.ed-picker')) x.disabled = saving; });
    const errEl = f.dd.querySelector<HTMLElement>('.ed-ferr');
    if (errEl) {
      errEl.textContent = d.err ?? (f.figmaErr !== null ? t('edit.valueRejected') : '');
      errEl.title = !d.err && f.figmaErr ? f.figmaErr : '';
      errEl.hidden = !errEl.textContent;
    }
    if (f.mode === 'value' && e.v.type === 'COLOR') {
      const sw = f.dd.querySelector<HTMLElement>('.ed-field > .bf-swatch');
      const p = parseColorInput(f.text);
      if (sw) sw.style.background = p ? p.hex : 'transparent';
    }
  }
  edScopeSync(e); // 용도 칸(§4.8 V-F4)
  // 바뀌는 것 줄 — 이름이 바뀔 때만(그룹 이동 · CSS 이름)
  clearMount(e.changes);
  // 빈 토막이면 경로가 성립하지 않아 보이지 않는다. 같은 이름 오류는 그대로 보인다(시안 ④).
  const showCh = !e.create && n.changed && n.err !== t('edit.nameEmptySeg');
  const gm = showCh ? groupMove(e.v.name, n.name, e.v, vmVars) : null;
  const cr = showCh ? cssRename(e.v.name, n.name, e.v.id, vmVars, cssVarName) : null;
  if (gm || cr) {
    const h = document.createElement('span');
    h.className = 'ed-ch-h';
    h.textContent = t('edit.changesHead');
    e.changes.appendChild(h);
    if (gm) {
      const d = document.createElement('div');
      d.append(`· ${t('edit.groupMove', { from: gm.from, to: gm.to })}`);
      if (gm.newGroup) { const m = document.createElement('span'); m.className = 'muted'; m.textContent = ` ${t('edit.newGroup')}`; d.appendChild(m); }
      if (gm.emptied) { const m = document.createElement('span'); m.className = 'muted'; m.textContent = ` ${t('edit.groupEmptied', { group: gm.from })}`; d.appendChild(m); }
      e.changes.appendChild(d);
    }
    if (cr) {
      const d = document.createElement('div');
      d.append(`· ${t('edit.cssLabel')} `);
      const m = document.createElement('span');
      m.className = 'mono';
      m.textContent = `${cr.from} → ${cr.to}`;
      d.appendChild(m);
      if (cr.clash) { const w = document.createElement('span'); w.className = 'w'; w.textContent = ` ${t('edit.cssClash', { name: cr.clash })}`; d.appendChild(w); }
      e.changes.appendChild(d);
    }
  }
  e.changes.hidden = !(gm || cr);
  // 알림 줄 — 남는 상태 문구가 사건 문구보다 앞선다.
  const stickyText = e.sticky === 'deleted' ? t('edit.deleted') : e.sticky === 'conflict' ? t('edit.conflict') : e.sticky === 'maybe' ? t('edit.maybeSaved') : null;
  const text = stickyText ?? e.event?.text ?? '';
  e.alert.textContent = text;
  e.alert.title = !stickyText && e.event?.tip ? e.event.tip : '';
  e.alert.hidden = !text;
  e.alert.classList.toggle('err', !!stickyText || !!e.event?.err);
  e.confirmRow.hidden = !e.confirm;
  // 단추 — 고친 것이 없으면 [닫기] + [저장](잠김), 있으면 [취소] + [저장].
  // 새 변수 팝업(§4.9)은 늘 [취소] [만들기] — 입력 검사는 [만들기]를 누를 때(edCreate).
  e.btnClose.textContent = e.create || st.changed ? t('common.cancel') : t('common.close');
  e.btnSave.textContent = e.create ? (e.create.reqId ? t('newVar.creating') : t('newVar.create')) : saving ? t('edit.savingBtn') : t('edit.save');
  // 유료 잠금(§4.9 F2 — 무료 · 플러그인 Semantic 컬렉션)이 연결 중 잠금보다 먼저다. 사유 줄은 늘 보인다.
  const paid = !!e.create?.paidLocked;
  if (e.paidAlert) e.paidAlert.hidden = !paid;
  if (paid) {
    e.btnSave.textContent = `${t('newVar.create')} 🔒`;
    e.btnSave.setAttribute('aria-disabled', 'true');
    e.btnSave.dataset.lock = 'edit';
    e.btnSave.title = t('paid.semantic');
    return;
  }
  // 연결 중에도 잠근다(§4.6 "연결 중의 다른 일") — 툴팁 꼬리 · 누르면 팝업 안 알림 줄에 bind.waitLink.
  // [저장]은 어느 쓰기 작업이든 진행 중이면 잠근다(ia-v4 §4.11a ⑤ — 자기 저장 reqId만 뺌). 새 변수 [만들기]는 지금처럼 연결 중만.
  const wl = e.create ? (bindLinking ? t('bind.waitLink') : null) : writeLockReason(e.saving?.reqId);
  const locked = e.create ? !!e.create.reqId || !!wl : saving || !!e.sticky || !st.changed || st.hasErr || !!wl;
  if (locked) { e.btnSave.setAttribute('aria-disabled', 'true'); e.btnSave.dataset.lock = 'edit'; }
  else { e.btnSave.removeAttribute('aria-disabled'); delete e.btnSave.dataset.lock; }
  e.btnSave.title = wl ?? '';
}
/** 잠긴 [만들기 🔒]를 눌렀다 — 늘 보이는 사유 줄을 그대로 둔 채 화면 읽기 프로그램에 다시 알린다(줄을 더 띄우지 않음 — F-D11). */
function edPaidPing(e: Editor): void {
  const a = e.paidAlert;
  if (!a) return;
  const txt = a.querySelector<HTMLElement>('.ed-paid-text');
  if (!txt) return;
  txt.textContent = '';
  requestAnimationFrame(() => { txt.textContent = t('paid.semantic') + ' · '; });
}
/** 칸을 고쳤다 — 사건 문구를 지우고 다시 판정. */
function edEdited(): void {
  if (!ed) return;
  ed.event = null;
  edChrome();
}
/** 잠긴 [저장]을 눌렀다 — 사유는 팝업 안 알림 줄에(상태 줄은 팝업 뒤에 가려진다). */
function edLockedSave(): void {
  const e = ed;
  if (e?.create?.paidLocked) { edPaidPing(e); return; } // 유료 잠금 — Toast이 아니라 팝업 안 사유 줄(§4.9 F2)
  if (!e || e.saving || e.sticky) return; // 저장 중 · 남는 상태 문구는 그대로
  const st = edState(e);
  const wl = writeLockReason();
  if (wl) e.event = { text: wl, err: false }; // 연결 중 · 다른 쓰기 중(§4.6 · §4.11a ⑤)
  else if (!st.changed) e.event = { text: t('edit.noChange'), err: false };
  else if (st.hasErr) { e.event = { text: t('edit.checkInput'), err: true }; edFocusCtl(st.firstErr); }
  edChrome();
}

/** 칸 한 줄(값 · 별칭) 다시 그리기 — 고르개가 열려 있으면 그 아래에. */
function edRenderField(f: EdField): void {
  const e = ed!;
  clearMount(f.dd);
  const wrap = document.createElement('div');
  wrap.className = 'ed-field';
  f.ctl = null;
  if (f.mode === 'alias' && f.aliasId) {
    const tg = edTarget(f, f.aliasId);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ed-pillbtn';
    b.setAttribute('aria-label', t('edit.valueAria', { mode: f.modeName }));
    const pill = document.createElement('span');
    pill.className = `ed-pill${tg.deleted ? ' warn' : ''}`;
    const hex = e.v.type === 'COLOR' && !tg.deleted ? edSwatch({ kind: 'alias', aliasId: f.aliasId, aliasName: tg.name }) : null;
    pill.innerHTML = `${swatchHtml(hex)}→ ${escapeHtml(tg.name)}${tg.remote ? ' <span class="lib-tag ds-badge ds-badge--outline">LIB</span>' : ''}`;
    pill.title = tg.name;
    b.appendChild(pill);
    b.addEventListener('click', () => edTogglePicker(f));
    wrap.appendChild(b);
    f.ctl = b;
  } else if (e.v.type === 'BOOLEAN') {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'bv-switch';
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-checked', String(f.bool));
    sw.setAttribute('aria-label', t('edit.valueAria', { mode: f.modeName }));
    const track = document.createElement('span');
    track.className = 'bv-track';
    track.setAttribute('aria-hidden', 'true');
    sw.appendChild(track);
    sw.addEventListener('click', () => {
      f.bool = !f.bool;
      f.touched = true;
      f.needValue = false;
      f.figmaErr = null;
      sw.setAttribute('aria-checked', String(f.bool));
      edEdited();
    });
    const grow = document.createElement('span');
    grow.className = 'ed-grow';
    wrap.append(sw, grow);
    f.ctl = sw;
  } else {
    if (e.v.type === 'COLOR') {
      const sw = document.createElement('span');
      sw.className = 'bf-swatch';
      const p = parseColorInput(f.text);
      sw.style.background = p ? p.hex : 'transparent';
      wrap.appendChild(sw);
    }
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = f.text;
    inp.placeholder = '—';
    inp.spellcheck = false;
    inp.setAttribute('aria-label', t('edit.valueAria', { mode: f.modeName }));
    inp.addEventListener('input', () => {
      f.text = inp.value;
      f.touched = true;
      f.needValue = false;
      f.figmaErr = null;
      edEdited();
    });
    wrap.appendChild(inp);
    f.ctl = inp;
  }
  const dd = document.createElement('button');
  dd.type = 'button';
  dd.className = 'ed-dd';
  const open = e.picker?.modeId === f.modeId;
  dd.textContent = open ? '▴' : '▾';
  dd.setAttribute('aria-label', t('edit.pickAria', { mode: f.modeName }));
  dd.setAttribute('aria-haspopup', 'listbox');
  dd.setAttribute('aria-expanded', String(open));
  dd.addEventListener('click', () => edTogglePicker(f));
  // 고르개가 열려 있으면 [▾]에서 누른 Esc도 고르개만 닫는다(§4.8).
  dd.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ed?.picker?.modeId === f.modeId) { ev.preventDefault(); ev.stopPropagation(); edClosePicker(true); } });
  wrap.appendChild(dd);
  f.ddBtn = dd;
  // [→] 가리키는 변수로(§4.8) — 별칭이고 대상이 삭제되지 않았을 때.
  if (f.mode === 'alias' && f.aliasId && !edTarget(f, f.aliasId).deleted) {
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'ed-go';
    go.textContent = '→';
    go.title = t('edit.goTarget');
    go.setAttribute('aria-label', t('edit.goTarget'));
    const target = f.aliasId;
    go.addEventListener('click', () => edGoTarget(target));
    wrap.appendChild(go);
  }
  f.dd.appendChild(wrap);
  const err = document.createElement('div');
  err.className = 'ed-ferr';
  err.hidden = true;
  f.dd.appendChild(err);
  if (f.mode === 'alias' && f.aliasId && edTarget(f, f.aliasId).deleted) {
    const w = document.createElement('div');
    w.className = 'ed-fwarn';
    w.textContent = t('edit.targetDeleted');
    f.dd.appendChild(w);
  }
  if (open) {
    // 층은 [▾] 바로 뒤(DOM 순서) — 층 안 순서: [▾] → 검색 → 목록 → 링크 → [→].
    const layer = edPicker(f, edPickerCtx(f));
    const goBtn = wrap.querySelector('.ed-go');
    if (goBtn) wrap.insertBefore(layer, goBtn); else wrap.appendChild(layer);
    edPlacePicker(f, layer);
  }
}

/** 고르개 열기 · 닫기 — 한 번에 하나만. */
/** S-3b(ia-v4 §2.9b) — UI가 용도로 판단할 때 쓰는 용도: 플러그인이 숨긴 Global은 원래 용도. 표시는 실제 `scopes`. */
function judgeScopes(v: { scopes: string[]; origScopes?: string[] }): string[] {
  return v.origScopes ?? v.scopes;
}
function edTogglePicker(f: EdField): void {
  const e = ed;
  if (!e || e.saving) return;
  const prev = e.picker ? e.fields.find((x) => x.modeId === e.picker!.modeId) : undefined;
  if (prev === f) { edClosePicker(true); return; }
  edCloseScopes('none'); // 용도 층과 한 번에 하나만(§4.8 V-F4)
  // 지금 대상이 용도만 다르면(규칙 안) 처음부터 "용도가 다른 변수도 보기"를 켠 채 연다(§4.8).
  // 자기 용도 — 상세는 팝업의 지금 고른 용도(저장 전이어도 — V-F4), 참거짓은 e.v.scopes, 새 변수는 이름으로.
  // S-3b — 플러그인이 숨긴 Global은 용도 층에서 바꾸지 않았으면 원래 용도로(ia-v4 §2.9b "UI 판단")
  const selfScopes = e.newScopes ? e.newScopes() : e.scope ? (edScopeChanged(e) ? e.scope.pick : (e.v.origScopes ?? e.scope.pick)) : judgeScopes(e.v);
  const cur = f.mode === 'alias' && f.aliasId ? vmVars.find((x) => x.id === f.aliasId) : undefined;
  const inRules = !!cur && aliasCandidates(e.v, vmCols, vmVars).groups.some((g) => g.rows.some((r) => r.id === cur.id));
  e.picker = { modeId: f.modeId, query: '', selfScopes, other: !!cur && inRules && !scopeFits(selfScopes, judgeScopes(cur)) };
  if (prev) edRenderField(prev);
  edRenderField(f);
  edChrome();
  f.dd.querySelector<HTMLInputElement>('.ed-psearch')?.focus();
}
function edClosePicker(focusDd: boolean): void {
  const e = ed;
  if (!e?.picker) return;
  const f = e.fields.find((x) => x.modeId === e.picker!.modeId);
  e.picker = null;
  if (!f) return;
  edRenderField(f);
  edChrome();
  if (focusDd) f.ddBtn?.focus();
}
/** 별칭 대상을 고름 → 칸은 별칭, 고르개 닫힘. */
function edPick(f: EdField, id: string): void {
  f.mode = 'alias';
  f.aliasId = id;
  f.touched = true;
  f.needValue = false;
  f.figmaErr = null;
  ed!.event = null;
  edClosePicker(true);
}
/** "값으로 적기" — 따라간 실제 값을 칸에. 따라갈 수 없으면(라이브러리 · 삭제된 대상) 비우고 "값을 적어 주세요". */
function edWriteValue(f: EdField): void {
  const r = f.aliasId ? resolveEditValue({ kind: 'alias', aliasId: f.aliasId, aliasName: '' }, vmCols, vmVars) : null;
  f.mode = 'value';
  f.touched = true;
  f.figmaErr = null;
  if (r) {
    f.text = cellInputText(r);
    f.bool = r.kind === 'bool' && r.text === 'true';
    f.needValue = false;
  } else {
    f.text = '';
    f.bool = false;
    f.needValue = true;
  }
  ed!.event = null;
  edClosePicker(false);
  f.ctl?.focus();
}
/** 별칭 고르개 상태(§4.8) — selfScopes: 용도 거르기의 자기 용도, other: "용도가 다른 변수도 보기" 켬. */
interface PickerState { query: string; selfScopes: string[]; other: boolean }
/** 고르개를 쓰는 곳(상세 · 칸 편집 창 — §4.6 V-F1)이 넘기는 것. resolveAlias = 대상 id의 따라간 값(상세는 기본 모드, 칸 편집은 그 열의 모드). */
interface PickerCtx {
  v: VarRow;
  pk: PickerState;
  resolveAlias: (id: string) => Exclude<VarCell, { kind: 'alias' }> | null;
  pick: (id: string) => void;
  /** "값으로 적기" — b는 참거짓 두 줄(boolSplit)에서 고른 값. */
  writeValue: (b?: boolean) => void;
  close: (focusDd: boolean) => void;
  /** 따라갈 값이 없는 참거짓의 "값으로 적기"를 true / false 두 줄로(칸 편집 창 — 스위치를 바꾸는 것이 곧 저장이라). */
  boolSplit?: boolean;
  /** "값으로 적기" 줄을 두지 않음(색 고르개 [변수] 탭 — [사용자 지정] 탭이 그 일). */
  noWriteValue?: boolean;
}
/** 상세 팝업의 고르개 맥락. */
function edPickerCtx(f: EdField): PickerCtx {
  const e = ed!;
  return {
    v: e.v,
    pk: e.picker!,
    resolveAlias: (id) => resolveEditValue({ kind: 'alias', aliasId: id, aliasName: '' }, vmCols, vmVars),
    pick: (id) => edPick(f, id),
    writeValue: () => edWriteValue(f),
    close: (focusDd) => edClosePicker(focusDd),
  };
}
/** 별칭 고르개(listbox) — 검색 칸 → (값으로 적기) → (규칙 밖 지금 대상) → 후보(경로 머리) → 안내 줄. */
function edPicker(f: EdField, ctx: PickerCtx): HTMLElement {
  const e = { v: ctx.v };
  const pk = ctx.pk;
  // 덮는 층(§4.8) — 값 칸 dd(position: relative) 안 absolute. 고정은 검색 칸 · 링크뿐, 그 사이가 스크롤 영역.
  const el = document.createElement('div');
  el.className = 'ed-picker';
  const search = document.createElement('input');
  search.type = 'text';
  search.className = 'ed-psearch';
  search.placeholder = t('edit.pickSearch');
  search.setAttribute('aria-label', t('edit.pickSearch'));
  search.value = pk.query;
  // 검색 줄(V-F3 VF-D27) — 40 · 앞 🔍 · 검색어가 있으면 [✕](비우고 검색 칸에 포커스)
  const srow = document.createElement('div');
  srow.className = 'ed-psrow';
  const sIc = icon('search', 'md');
  sIc.setAttribute('aria-hidden', 'true');
  const sClear = document.createElement('button');
  sClear.type = 'button';
  sClear.className = 'ds-btn ds-icbtn ds-btn--ghost ds-btn--sm ed-pclear';
  sClear.setAttribute('aria-label', t('list.searchClear'));
  sClear.title = t('list.searchClear');
  sClear.appendChild(icon('x', 'sm'));
  sClear.hidden = !pk.query;
  sClear.addEventListener('click', () => { search.value = ''; pk.query = ''; sClear.hidden = true; render(); search.focus(); });
  srow.append(sIc, search, sClear);
  const body = document.createElement('div');
  body.className = 'ed-pbody';
  const lb = document.createElement('div');
  lb.setAttribute('role', 'listbox');
  lb.setAttribute('aria-label', t('edit.pickAria', { mode: f.modeName }));
  const notes = document.createElement('div');
  body.append(lb, notes);
  // PK-4(2026-12-03 — Figma 변수 고르개의 "All libraries ▾" 자리): 검색 줄 아래 고르개 [같은 속성 변수 | 모두 보기]. 아래 링크를 대신한다.
  const frow = document.createElement('div');
  frow.className = 'ed-pfrow';
  const filter = document.createElement('select');
  filter.className = 'ed-pfilter';
  filter.setAttribute('aria-label', t('edit.pickFilterAria'));
  for (const [v, k] of [['fit', 'edit.pickFilterFit'], ['all', 'edit.pickFilterAll']] as const) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = t(k);
    filter.appendChild(o);
  }
  frow.appendChild(filter);
  const opts: HTMLElement[] = [];
  const option = (cls: string, html: string, title: string, onPick: (() => void) | null, selected = false): HTMLElement => {
    const o = document.createElement('div');
    o.className = `ed-opt${cls ? ` ${cls}` : ''}`;
    o.setAttribute('role', 'option');
    o.setAttribute('aria-selected', String(selected));
    o.tabIndex = -1;
    o.innerHTML = html;
    if (title) o.title = title;
    if (!onPick) o.setAttribute('aria-disabled', 'true');
    else o.addEventListener('click', onPick);
    o.addEventListener('keydown', (ev) => {
      const i = opts.indexOf(o);
      if (ev.key === 'ArrowDown') opts[Math.min(opts.length - 1, i + 1)]?.focus();
      else if (ev.key === 'ArrowUp') (i <= 0 ? search : opts[i - 1]).focus();
      else if ((ev.key === 'Enter' || ev.key === ' ') && onPick) onPick();
      else return;
      ev.preventDefault();
    });
    opts.push(o);
    return o;
  };
  const curId = f.mode === 'alias' ? f.aliasId : null;
  /** 후보 줄 안쪽(V-F3 VF-D25 · VF-D26) — [종류 상자 / 색 둥근 네모] + 이름 + (태그) + 값(오른쪽, 색은 Hex). */
  const rowHtml = (id: string, name: string, tag = ''): string => {
    const r = ctx.resolveAlias(id);
    let lead: string;
    if (e.v.type === 'COLOR') {
      const c = r && r.kind === 'color' ? r : null;
      const pct = c?.alpha != null ? alphaPct(c.alpha) : 100;
      // 투명하면 왼쪽 반은 불투명 · 오른쪽 반은 바둑판 위 그 색(Figma처럼)
      lead = !c ? '<span class="ed-osq"></span>'
        : pct < 100 ? `<span class="ed-osq ck"><i class="l" style="background:${escapeHtml(c.hex)}"></i><i class="r" style="background:${escapeHtml(c.hex)};opacity:${c.alpha}"></i></span>`
        : `<span class="ed-osq" style="background:${escapeHtml(c.hex)}"></span>`;
    } else lead = typeBox(e.v.type).outerHTML;
    const val = r ? tableValueText(r) : '';
    return `${lead}<span class="ed-onm">${escapeHtml(name)}</span>${tag}${val ? `<span class="ed-oval">${escapeHtml(val)}</span>` : ''}`;
  };
  const render = (): void => {
    clearMount(lb);
    clearMount(notes);
    opts.length = 0;
    const q = pk.query;
    if (curId && !ctx.noWriteValue) {
      const r = ctx.resolveAlias(curId);
      if (ctx.boolSplit && ctx.v.type === 'BOOLEAN' && !r) {
        for (const b of [true, false]) lb.appendChild(option('ed-raw', `${escapeHtml(t('edit.writeValue'))} <span class="mono">${b}</span>`, '', () => ctx.writeValue(b)));
      } else {
        const preview = r ? (r.kind === 'color' ? colorText(r.hex, r.alpha) : r.text) : '—';
        lb.appendChild(option('ed-raw', `${escapeHtml(t('edit.writeValue'))} <span class="mono">${escapeHtml(preview)}</span>`, '', () => ctx.writeValue()));
      }
    }
    const all = aliasCandidates(e.v, vmCols, vmVars);
    const inRules = !!curId && all.groups.some((g) => g.rows.some((r) => r.id === curId));
    const note = (text: string): void => { const d = document.createElement('div'); d.className = 'ed-pnote'; d.textContent = text; notes.appendChild(d); };
    if (curId && !inRules) {
      const tg = edTarget(f, curId);
      lb.appendChild(option('', `${e.v.type === 'COLOR' ? '<span class="ed-osq"></span>' : typeBox(e.v.type).outerHTML}<span class="ed-onm">${escapeHtml(tg.name)}</span>${tg.remote ? ' <span class="lib-tag ds-badge ds-badge--outline">LIB</span>' : ''}`, tg.name, null, true));
    }
    let hidden = 0;
    {
      const cands = aliasCandidates(e.v, vmCols, vmVars, q);
      let shown = 0;
      // 보이는 묶음(용도 거르기 뒤) — 같은 머리(경로 + 배지)가 둘 이상이면 그 머리에만 " · {컬렉션}"(V-F3 VF-D25)
      const vis = cands.groups.map((g) => ({ g, rows: g.rows.filter((r) => {
        const fit = scopeFits(pk.selfScopes, judgeScopes(r));
        if (!fit) hidden++;
        return fit || pk.other;
      }) })).filter((x) => x.rows.length);
      const headKey = (g: (typeof cands.groups)[number]): string => `${g.path || g.collection.name}|${tierBadge(g.collection)}`;
      const headCount = new Map<string, number>();
      for (const x of vis) headCount.set(headKey(x.g), (headCount.get(headKey(x.g)) ?? 0) + 1);
      for (const { g, rows } of vis) {
        const h = document.createElement('div');
        h.className = 'ed-phead';
        h.setAttribute('role', 'presentation');
        const path = g.path || g.collection.name;
        h.title = `${g.collection.name} › ${path}`;
        const pt = document.createElement('span');
        pt.className = 'ed-phpath';
        pt.textContent = path;
        h.appendChild(pt);
        const badge = tierBadge(g.collection);
        if (badge && g.collection.tier > 0) {
          const b = document.createElement('span');
          b.className = 'ed-phbadge';
          b.textContent = badge;
          h.appendChild(b);
        }
        if ((headCount.get(headKey(g)) ?? 0) > 1) {
          const cn = document.createElement('span');
          cn.className = 'ed-phcol';
          cn.textContent = ` · ${g.collection.name}`;
          h.appendChild(cn);
        }
        lb.appendChild(h);
        for (const r of rows) {
          // PK-3(2026-12-03) — 용도가 다른 후보에도 "용도 다름" 표시를 달지 않는다(링크로 켠 뒤에도 표시 없이 섞여 보임).
          const o = option('', rowHtml(r.id, leafName(r.name)), r.name, () => ctx.pick(r.id), r.id === curId);
          lb.appendChild(o);
          shown++;
        }
      }
      if (!shown) {
        const d = document.createElement('div');
        d.className = 'ed-pnone';
        d.textContent = t('edit.pickNoMatch');
        lb.appendChild(d);
      }
    }
    if (curId && !inRules) note(t('edit.pickOutOfRules'));
    // PK-3 — "라이브러리 변수는 대상으로 고를 수 없어요" 안내 줄 없음(2026-12-03 사용자 결정)
    // 거름 고르개(PK-4) — 늘 보임. 지금 상태를 고른 값으로.
    filter.value = pk.other ? 'all' : 'fit';
    opts.forEach((o, i) => (o.tabIndex = i === 0 ? 0 : -1));
  };
  filter.addEventListener('change', () => {
    pk.other = filter.value === 'all';
    render();
    filter.focus();
  });
  search.addEventListener('input', () => {
    pk.query = search.value;
    sClear.hidden = !pk.query;
    render();
    requestAnimationFrame(() => tipCutValues(lb));
  });
  search.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); opts[0]?.focus(); }
  });
  // Esc는 고르개만 닫고 그 [▾]로(팝업까지 올리지 않는다).
  el.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();
    ctx.close(true);
  });
  render();
  el.append(srow, frow, body);
  // 값이 잘린 줄은 툴팁에 값을 덧붙인다(V-F3 — 값 최대 45%). 그린 뒤 한 번 잰다.
  requestAnimationFrame(() => tipCutValues(lb));
  return el;
}
/** 값이 말줄임된 후보 줄 — 툴팁 "{경로} · {값}". */
function tipCutValues(lb: HTMLElement): void {
  for (const v of Array.from(lb.querySelectorAll<HTMLElement>('.ed-oval'))) {
    const o = v.closest<HTMLElement>('.ed-opt');
    if (o && v.scrollWidth > v.clientWidth + 1 && !o.title.endsWith(` · ${v.textContent}`)) o.title = `${o.title} · ${v.textContent}`;
  }
}
/** 층 높이 · 방향(§4.8) — 팝업 본문(.m-scroll)의 보이는 영역 기준. 열 때 한 번. */
const PICKER_MAX = 400; // PK-2(2026-12-03 — "적어도 Figma Variables처럼"): 검색 40 + 머리 · 줄 32 × 약 11. V-F3 때 280(약 6줄)
const PICKER_MIN = 180; // 검색 40 + 거름 고르개 줄 44(PK-4) + 줄 3개 96
/** 고르개 층이 본문 스크롤을 따라가게 하는 처리기 — 한 번에 하나(층은 다시 그릴 때마다 새로 만든다). */
let edPickerFollow: { scroller: HTMLElement; h: () => void } | null = null;
function edPlacePicker(f: EdField, el: HTMLElement): void {
  const field = f.dd.querySelector<HTMLElement>('.ed-field');
  const scroller = f.dd.closest<HTMLElement>('.m-scroll');
  if (!field || !scroller) return;
  // PK-1(ia-v4 §4.8 "덮어 열기 — 자리"): 층은 dd 안 DOM 순서 그대로 두고 position: fixed — 팝업 본문(.m-scroll · .modal overflow)에
  // 잘리지 않게 플러그인 창(뷰포트) 기준으로 놓는다. 전에는 본문 보이는 영역 안에서만 열어 짧은 팝업(새 변수)에서 목록이 3줄로 줄고 검색 칸이 위에서 잘렸다.
  const fr = field.getBoundingClientRect();
  const below = window.innerHeight - 8 - (fr.bottom + 2);
  const above = fr.top - 2 - 8;
  let up = false;
  let h = PICKER_MAX;
  if (below >= PICKER_MAX) up = false;
  else if (above >= PICKER_MAX) up = true;
  else { up = above > below; h = Math.max(PICKER_MIN, Math.min(PICKER_MAX, up ? above : below)); }
  el.classList.add('fixed');
  el.style.maxHeight = `${h}px`;
  const place = (): void => {
    const r = field.getBoundingClientRect();
    el.style.left = `${r.left}px`;
    el.style.width = `${r.width}px`;
    if (up) { el.style.top = 'auto'; el.style.bottom = `${window.innerHeight - r.top + 2}px`; }
    else { el.style.top = `${r.bottom + 2}px`; el.style.bottom = 'auto'; }
  };
  place();
  el.classList.toggle('up', up);
  // 본문을 스크롤하면 칸을 따라간다(방향은 열 때 한 번 — 그대로).
  if (edPickerFollow) edPickerFollow.scroller.removeEventListener('scroll', edPickerFollow.h);
  const h2 = (): void => { if (el.isConnected) place(); else if (edPickerFollow) { edPickerFollow.scroller.removeEventListener('scroll', edPickerFollow.h); edPickerFollow = null; } };
  scroller.addEventListener('scroll', h2);
  edPickerFollow = { scroller, h: h2 };
}

/* ---------- 칸 편집 창(IA v4 §4.6 "변수 탭 표 — V-F1" VF-D4) ---------- */
interface CellEd {
  v: VarRow;
  modeId: string;
  modeName: string;
  cellEl: HTMLElement;
  box: HTMLElement;
  f: EdField;
  pk: PickerState | null;
  err: string | null;
  /** 색 고르개(COLOR 칸 — §4.6 V-F1 VF-D11). 없으면 숫자 · 글자 · 참거짓 칸 편집 창. */
  cp?: ColorPick | null;
  /** 창을 열 때 펼친 별칭 고르개(V-F3 VF-D28) — 그 고르개의 Esc는 창까지 닫는다. [▾]로 접거나 다시 열면 지운다. */
  pkAuto?: boolean;
}
/** 열린 칸 편집 창 — 한 번에 하나. 보낸 저장은 따로(cellSave). */
let cellEd: CellEd | null = null;
/** 보낸 칸 저장(§4.6 V-F1 "저장") — 창이 닫혀도 남고, 쓰기 잠금이라 한 번에 하나. 지우는 때 = 잠금이 풀리는 때. */
let cellSave: { reqId: number; id: string; modeId: string; modeName: string; name: string; cell: VarCell; value: EditValue; timer: ReturnType<typeof setTimeout> } | null = null;
/** 칸 편집 창이 열린 동안 미룬 표 다시 그리기. */
let cellRedrawPending = false;

function openCellEd(v: VarRow, modeId: string, el: HTMLElement): void {
  if (cellEd?.cellEl === el) return;
  if (cellEd) { if (cellEd.cp) closeCellEd(); else if (!cellCommit('outside')) return; } // 다른 값 칸 — 앞 창을 저장 · 닫은 뒤(VF-P7). 색 고르개는 이미 저장했으므로 닫기만
  if (modalEl) return; // 상세 · 다른 팝업(모달)이 열려 있으면 열지 않는다
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  const col = vmCols.find((c) => c.id === v.collectionId);
  const m = col?.modes.find((x) => x.modeId === modeId);
  if (!m) return;
  // 칸을 보이게 하는 스크롤은 창을 열기 전에(여는 스크롤이 창을 닫지 않게) — 스크롤이 끝난 다음 프레임에 놓는다.
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!el.isConnected || cellEd || modalEl) return;
    const f: EdField = { modeId, modeName: m.name, base: undefined, mode: 'value', text: '', bool: false, aliasId: null, touched: false, needValue: false, figmaErr: null, dd: document.createElement('div'), ctl: null, ddBtn: null };
    edResetField(f, v.values[modeId], v.type);
    const box = document.createElement('div');
    box.className = 'vf-ced';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'false');
    box.setAttribute('aria-label', t('list.cellEdAria', { name: v.name, mode: m.name }));
    const hd = document.createElement('div');
    hd.className = 'vf-ced-hd';
    const nm = document.createElement('span');
    nm.textContent = `${v.name} · `;
    const mb = document.createElement('b');
    mb.textContent = m.name;
    hd.append(nm, mb);
    hd.title = `${v.name} · ${m.name}`;
    f.dd.className = 'vf-ced-body';
    box.append(hd, f.dd);
    cellEd = { v, modeId, modeName: m.name, cellEl: el, box, f, pk: null, err: null };
    el.classList.add('editing');
    box.addEventListener('keydown', cellEdKey);
    $('overlayRoot').appendChild(box);
    if (v.type === 'COLOR') {
      // 색 고르개(VF-D11) — 별칭이면 [변수], 아니면 [사용자 지정]으로 연다.
      openColorPick(v, m, el, f, box);
      cpSetTab(cellEd.cp!.tab, false);
      placeCellEd();
      (cellEd.cp!.tab === 'custom' ? cellEd.cp!.hexIn : box.querySelector<HTMLElement>('.ed-psearch'))?.focus();
      return;
    }
    cellRenderField();
    placeCellEd();
    if (f.mode === 'alias') {
      // 별칭 칸 — 고르개를 펼친 채 연다(VF-D28 — Figma처럼). 포커스 검색 칸.
      cellEd.pk = cellPickState(cellEd);
      cellEd.pkAuto = true;
      cellRenderField(true);
      f.dd.querySelector<HTMLInputElement>('.ed-psearch')?.focus();
      return;
    }
    f.ctl?.focus();
  }));
}
/** 놓는 자리(§4.6 V-F1 "모양") — 칸 왼쪽 끝 · 칸 아래(모자라면 위, 그래도 모자라면 플러그인 창 아래 끝 − 8), 가로는 창 안쪽 8 안. */
function placeCellEd(): void {
  const c = cellEd;
  if (!c) return;
  const r = c.cellEl.getBoundingClientRect();
  const W = c.box.offsetWidth || 260;
  const h = c.box.offsetHeight;
  let top = r.bottom + 4;
  if (top + h > window.innerHeight - 8) top = r.top - 4 - h >= 8 ? r.top - 4 - h : Math.max(8, window.innerHeight - 8 - h);
  c.box.style.top = `${top}px`;
  c.box.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - 8 - W))}px`;
}
/** 고치지 않고 닫는다(Esc와 같음). focusCell이면 포커스를 그 값 칸으로. */
function closeCellEd(focusCell = false): void {
  const c = cellEd;
  if (!c) return;
  if (c.cp) cpAcceptInputs(); // 적던 Hex · 투명도 글은 닫기 전에 blur와 같이(유효하면 저장 — VF-D12)
  cellEd = null;
  c.box.remove();
  c.cellEl.classList.remove('editing');
  if (c.cp) repaintCell(c.v.id, c.modeId); // 닫힌 뒤 — 기다리는 값 · 보낸 값이면 저장 중 모습
  if (focusCell && c.cellEl.isConnected) { focusKey = c.cellEl.dataset.key ?? null; c.cellEl.focus({ preventScroll: true }); }
  if (cellRedrawPending) { cellRedrawPending = false; queueMicrotask(() => { if (!cellEd) renderVarList(); }); }
  queueMicrotask(releaseLibRedraw);
  reentry.release();
  queueMicrotask(flushDarkMigrate); // 미룬 다크 옮기기 팝업(RA-D8 ②)
}
/** 컨트롤 한 줄 — 상세 값 칸(§4.8)과 같은 모양. 고르개는 덮지 않고 창 안 아래로. */
/** keepEdge — 고르개를 펴고 접을 때(VF-D28) 창이 칸 위 · 아래로 튀지 않게, 칸 위면 아래 끝 · 칸 아래면 위 끝을 지킨다(색 고르개 탭 바꿈과 같은 규칙). */
function cellRenderField(keepEdge = false): void {
  const c = cellEd!;
  const { v, f } = c;
  const r0 = keepEdge ? c.box.getBoundingClientRect() : null;
  const cr = keepEdge ? c.cellEl.getBoundingClientRect() : null;
  clearMount(f.dd);
  const wrap = document.createElement('div');
  wrap.className = 'ed-field';
  f.ctl = null;
  if (f.mode === 'alias' && f.aliasId) {
    const tg = edTarget(f, f.aliasId);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ed-pillbtn';
    b.setAttribute('aria-label', t('edit.valueAria', { mode: f.modeName }));
    const pill = document.createElement('span');
    pill.className = `ed-pill${tg.deleted ? ' warn' : ''}`;
    const r = v.type === 'COLOR' && !tg.deleted ? cellResolved(v, c.modeId, { kind: 'alias', aliasId: f.aliasId, aliasName: tg.name }) : null;
    pill.innerHTML = `${swatchHtml(r && r.kind === 'color' ? r.hex : null)}→ ${escapeHtml(tg.name)}${tg.remote ? ' <span class="lib-tag ds-badge ds-badge--outline">LIB</span>' : ''}`;
    pill.title = tg.name;
    b.appendChild(pill);
    b.addEventListener('click', () => cellTogglePicker());
    wrap.appendChild(b);
    f.ctl = b;
  } else if (v.type === 'BOOLEAN') {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'bv-switch';
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-checked', String(f.bool));
    sw.setAttribute('aria-label', t('edit.valueAria', { mode: f.modeName }));
    const track = document.createElement('span');
    track.className = 'bv-track';
    track.setAttribute('aria-hidden', 'true');
    sw.appendChild(track);
    // 참거짓은 바꾸는 것이 곧 저장(누름 · Space · Enter 모두 — 버튼이라 Enter · Space가 click).
    sw.addEventListener('click', () => { f.bool = !f.bool; f.touched = true; f.needValue = false; cellCommit('switch'); });
    const grow = document.createElement('span');
    grow.className = 'ed-grow';
    wrap.append(sw, grow);
    f.ctl = sw;
  } else {
    if (v.type === 'COLOR') {
      const sw = document.createElement('span');
      sw.className = 'bf-swatch';
      const p = parseColorInput(f.text);
      sw.style.background = p ? p.hex : 'transparent';
      wrap.appendChild(sw);
    }
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = f.text;
    inp.placeholder = '—';
    inp.spellcheck = false;
    inp.setAttribute('aria-label', t('edit.valueAria', { mode: f.modeName }));
    inp.addEventListener('input', () => {
      f.text = inp.value;
      f.touched = true;
      f.needValue = false;
      c.err = null;
      const sw = wrap.querySelector<HTMLElement>('.bf-swatch');
      if (sw) { const p = parseColorInput(f.text); sw.style.background = p ? p.hex : 'transparent'; }
      cellErrLine();
    });
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); cellCommit('enter'); } });
    wrap.appendChild(inp);
    f.ctl = inp;
  }
  const dd = document.createElement('button');
  dd.type = 'button';
  dd.className = 'ed-dd';
  const open = !!c.pk;
  dd.textContent = open ? '▴' : '▾';
  dd.setAttribute('aria-label', t('edit.pickAria', { mode: f.modeName }));
  dd.setAttribute('aria-haspopup', 'listbox');
  dd.setAttribute('aria-expanded', String(open));
  dd.addEventListener('click', () => cellTogglePicker());
  wrap.appendChild(dd);
  f.ddBtn = dd;
  f.dd.appendChild(wrap);
  const err = document.createElement('div');
  err.className = 'ed-ferr';
  err.setAttribute('role', 'alert');
  err.hidden = true;
  f.dd.appendChild(err);
  if (f.mode === 'alias' && f.aliasId && edTarget(f, f.aliasId).deleted) {
    const w = document.createElement('div');
    w.className = 'ed-fwarn';
    w.textContent = t('edit.targetDeleted');
    f.dd.appendChild(w);
  }
  if (open) {
    const layer = edPicker(f, cellPickerCtx());
    layer.classList.add('inline');
    f.dd.appendChild(layer);
    // 고르개 목록 최대 PICKER_MAX(400 — PK-2)는 플러그인 창 안에 남는 높이에 맞춰 줄어든다(최소 PICKER_MIN).
    const room = window.innerHeight - 16 - (c.box.offsetHeight - layer.offsetHeight);
    layer.style.maxHeight = `${Math.max(PICKER_MIN, Math.min(PICKER_MAX, room))}px`;
  }
  cellErrLine();
  if (r0 && cr && r0.height) {
    const above = r0.bottom <= cr.top + 1 || (r0.top < cr.bottom - 1 && r0.bottom > cr.top + 1);
    const h = c.box.offsetHeight;
    let top = above ? r0.bottom - h : r0.top;
    top = Math.max(8, Math.min(top, window.innerHeight - 8 - h));
    c.box.style.top = `${top}px`;
  } else placeCellEd();
}
function cellErrLine(): void {
  const c = cellEd;
  const el = c?.f.dd.querySelector<HTMLElement>('.ed-ferr');
  if (!c || !el) return;
  el.textContent = c.err ?? (c.f.needValue ? t('edit.errNeedValue') : '');
  el.hidden = !el.textContent;
  c.f.dd.querySelector('.ed-field')?.classList.toggle('err', !!el.textContent);
}
function cellPickerCtx(): PickerCtx {
  const c = cellEd!;
  return {
    v: c.v,
    pk: c.pk!,
    // 고르개의 값 미리보기 · "값으로 적기"도 그 열의 모드(§4.6 V-F1 "따라가기 모드").
    resolveAlias: (id) => cellResolved(c.v, c.modeId, { kind: 'alias', aliasId: id, aliasName: '' }),
    pick: (id) => { c.f.mode = 'alias'; c.f.aliasId = id; c.f.touched = true; c.f.needValue = false; c.pk = null; cellCommit('pick'); },
    writeValue: (b) => cellWriteValue(b),
    // 열 때 펼친 고르개(VF-D28)면 Esc가 창까지 닫는다. [▾]로 다시 연 것은 고르개만.
    close: (focusDd) => { if (c.pkAuto) { closeCellEd(true); return; } c.pk = null; cellRenderField(true); if (focusDd) c.f.ddBtn?.focus(); },
    boolSplit: true,
  };
}
function cellTogglePicker(): void {
  const c = cellEd;
  if (!c) return;
  c.pkAuto = false; // [▾]로 접거나 연 고르개는 Esc가 고르개만(VF-D28)
  if (c.pk) { c.pk = null; cellRenderField(true); c.f.ddBtn?.focus(); return; }
  c.pk = cellPickState(c);
  cellRenderField(true);
  c.f.dd.querySelector<HTMLInputElement>('.ed-psearch')?.focus();
}
/** 고르개 처음 상태 — 지금 대상이 규칙 안이고 용도 밖이면 "용도가 다른 변수도" 켠 채. */
function cellPickState(c: CellEd): PickerState {
  const cur = c.f.mode === 'alias' && c.f.aliasId ? vmVars.find((x) => x.id === c.f.aliasId) : undefined;
  const inRules = !!cur && aliasCandidates(c.v, vmCols, vmVars).groups.some((g) => g.rows.some((r) => r.id === cur.id));
  return { query: '', selfScopes: judgeScopes(c.v), other: !!cur && inRules && !scopeFits(judgeScopes(c.v), judgeScopes(cur)) };
}
/** "값으로 적기"(§4.6 V-F1) — 색 · 숫자 · 글자는 글 칸에 옮기기만(저장 없음), 참거짓은 바로 저장. 따라갈 수 없으면 값 모드 + needValue(참거짓은 두 줄로 b가 옴). */
function cellWriteValue(b?: boolean): void {
  const c = cellEd;
  if (!c) return;
  const f = c.f;
  const r = f.aliasId ? cellResolved(c.v, c.modeId, { kind: 'alias', aliasId: f.aliasId, aliasName: '' }) : null;
  f.mode = 'value';
  f.touched = true;
  c.pk = null;
  if (c.v.type === 'BOOLEAN') {
    f.bool = b ?? (r?.kind === 'bool' && r.text === 'true');
    f.needValue = false;
    cellCommit('switch');
    return;
  }
  if (r) { f.text = cellInputText(r); f.needValue = false; } else { f.text = ''; f.needValue = true; }
  cellRenderField();
  f.ctl?.focus();
}
/** 창 안 키 — Esc(고르개가 열려 있으면 고르개만), Tab은 창 안에서만 돈다. */
function cellEdKey(ev: KeyboardEvent): void {
  const c = cellEd;
  if (!c) return;
  if (ev.key === 'Escape') {
    ev.preventDefault();
    ev.stopPropagation();
    if (c.cp) { closeCellEd(true); return; } // 색 고르개 — 어느 탭이든 창을 닫음(VF-D12)
    if (c.pk) { c.pk = null; cellRenderField(); c.f.ddBtn?.focus(); return; }
    closeCellEd(true);
    return;
  }
  if (ev.key === 'Tab') {
    const fs = Array.from(c.box.querySelectorAll<HTMLElement>('input, button, [tabindex="0"]')).filter((x) => !x.hidden && !(x as HTMLButtonElement).disabled);
    if (!fs.length) return;
    const i = fs.indexOf(document.activeElement as HTMLElement);
    const next = ev.shiftKey ? (i <= 0 ? fs.length - 1 : i - 1) : (i >= fs.length - 1 ? 0 : i + 1);
    ev.preventDefault();
    fs[next].focus();
  }
}
/**
 * 저장 시도(§4.6 V-F1 "저장") — 바뀐 것이 없으면 닫기. 입력 오류면 Enter는 창을 지키고(알림 줄), 바깥 누름은 버리고 닫음.
 * 그 밖이면 UPDATE_VARIABLE(한 모드)을 보내고 창을 바로 닫는다. 창이 닫혔으면(저장했든 버렸든) true.
 */
function cellCommit(why: 'enter' | 'switch' | 'pick' | 'outside'): boolean {
  const c = cellEd;
  if (!c) return true;
  if (c.cp) { closeCellEd(true); return true; } // 색 고르개는 이미 저장했다 — 닫기만(VF-D12)
  const d = edDraft(c.f, c.v.type);
  if (!d.changed || !d.value) {
    if (d.err && why === 'enter') { c.err = d.err; cellErrLine(); return false; }
    closeCellEd(true);
    return true;
  }
  if (d.err) {
    if (why === 'enter') { c.err = d.err; cellErrLine(); return false; }
    closeCellEd(true);
    return true;
  }
  const lock = writeLockReason();
  if (lock) {
    if (why === 'enter') { c.err = lock; cellErrLine(); return false; }
    notify(lock, 'warning');
    closeCellEd(true);
    return true;
  }
  const reqId = ++bindReqSeq;
  const value = d.value;
  cellSave = { reqId, id: c.v.id, modeId: c.modeId, modeName: c.modeName, name: c.v.name, cell: editToCell(value, vmVars), value, timer: setTimeout(() => cellMaybe(reqId), EDIT_TIMEOUT) };
  setUpdSaving(reqId); // 쓰기 작업(§4.11a ⑤) — 잠금이 풀리는 때도 상세와 같다(응답 · 시간 초과)
  send({ type: 'UPDATE_VARIABLE', reqId, id: c.v.id, values: { [c.modeId]: value }, base: { name: c.v.name, values: { [c.modeId]: c.f.base ?? null } } });
  const id = c.v.id;
  const modeId = c.modeId;
  closeCellEd(true);
  repaintCell(id, modeId);
  return true;
}
/* ---------- 색 고르개 — 색 칸의 칸 편집 창(IA v4 §4.6 V-F1 VF-D11–VF-D13) ---------- */
interface ColorPick {
  tab: 'custom' | 'vars';
  /** 받아들인 색(6자리) · HSV(소수) · 투명도(0–100 정수) — 투명도만 바꾸면 hex 그대로(§4.6 "창 상태"). */
  hex: string;
  h: number;
  s: number;
  v: number;
  a: number;
  /** 시작 투명도(0–1, 반올림 전) — 투명도를 건드리기 전에는 이 값을 그대로 보낸다(hex만 바꿔도 투명도가 조금 바뀌지 않게). */
  a0: number;
  aTouched: boolean;
  /** 이 창이 마지막으로 보내거나 기다리게 둔 RGBA의 열쇠(처음 = 시작 값). */
  last: string;
  /** 표 칸에 바로 그릴 지금 값(끄는 동안). 아무것도 안 바꿨으면 null. */
  live: VarCell | null;
  body: HTMLElement;
  sv?: HTMLElement;
  hue?: HTMLElement;
  al?: HTMLElement;
  hexIn?: HTMLInputElement;
  aIn?: HTMLInputElement;
}
/** 보낼 차례를 기다리는 값 하나(마지막 값만 — 창 밖에 둔다, 창이 닫혀도 이어 보냄). */
let cellQueue: { id: string; modeId: string; modeName: string; name: string; value: EditValue; cell: VarCell } | null = null;
const cpAlpha = (cp: Pick<ColorPick, 'a' | 'a0' | 'aTouched'>): number => (cp.aTouched ? cp.a / 100 : cp.a0);
const cpKey = (hex: string, alpha: number): string => cellKey({ kind: 'color', hex, alpha });
/** 칸 하나를 저장한다(이어 보내기 — 보낸 저장이 있으면 기다리는 값에 덮어 둠). base는 열린 창의 처음 값, 닫혔으면 받아 둔 표. */
function sendCell(v: VarRow, modeId: string, modeName: string, value: EditValue): void {
  const cell = editToCell(value, vmVars);
  if (cellSave) { cellQueue = { id: v.id, modeId, modeName, name: v.name, value, cell }; return; }
  const open = cellEd && cellEd.v.id === v.id && cellEd.modeId === modeId ? cellEd : null;
  const base = open ? open.f.base : vmVars.find((x) => x.id === v.id)?.values[modeId];
  const reqId = ++bindReqSeq;
  cellSave = { reqId, id: v.id, modeId, modeName, name: v.name, cell, value, timer: setTimeout(() => cellMaybe(reqId), EDIT_TIMEOUT) };
  setUpdSaving(reqId);
  send({ type: 'UPDATE_VARIABLE', reqId, id: v.id, values: { [modeId]: value }, base: { name: v.name, values: { [modeId]: base ?? null } } });
}
function openColorPick(v: VarRow, m: { modeId: string; name: string }, el: HTMLElement, f: EdField, box: HTMLElement): void {
  const cur = v.values[m.modeId];
  const start = cur?.kind === 'alias' ? cellResolved(v, m.modeId, cur) : cur ?? null;
  const hex = start?.kind === 'color' ? start.hex.toUpperCase() : '#000000';
  const a0 = start?.kind === 'color' ? start.alpha ?? 1 : 1;
  const a = alphaPct(a0);
  const hsv = hexToHsv(hex);
  box.classList.add('vf-cp');
  const body = document.createElement('div');
  const cp: ColorPick = { tab: cur?.kind === 'alias' ? 'vars' : 'custom', hex, h: hsv.h, s: hsv.s, v: hsv.v, a, a0, aTouched: false, last: cpKey(hex, a0), live: null, body };
  // 시작 값이 따라갈 수 없는 별칭이면 같은 색을 다시 고를 수 없게 처음 열쇠는 그대로(값이 바뀔 때만 보냄).
  if (cur?.kind === 'alias' && !start) cp.last = '';
  cellEd!.cp = cp;
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'vf-cp-x icon-btn ds-btn ds-icbtn ds-btn--ghost ds-btn--sm';
  x.setAttribute('aria-label', t('common.close'));
  x.title = t('common.close');
  x.appendChild(icon('x', 'sm'));
  x.addEventListener('click', () => closeCellEd(true));
  box.querySelector('.vf-ced-hd')!.appendChild(x);
  const tabs = document.createElement('div');
  tabs.className = 'vf-cp-tabs';
  tabs.setAttribute('role', 'tablist');
  const mkTab = (id: 'custom' | 'vars', label: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.dataset.tab = id;
    b.id = `vfCpTab-${id}`;
    b.setAttribute('aria-controls', 'vfCpBody');
    b.textContent = label;
    b.addEventListener('click', () => cpSetTab(id, true));
    b.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      ev.preventDefault();
      cpSetTab(id === 'custom' ? 'vars' : 'custom', true);
    });
    return b;
  };
  tabs.append(mkTab('custom', t('list.cpCustom')), mkTab('vars', t('list.cpVars')));
  body.id = 'vfCpBody';
  body.setAttribute('role', 'tabpanel');
  box.append(tabs, body);
  f.dd.remove();
  void el;
}
/** 탭 바꿈 — 저장하지 않음. 창 높이가 달라지면 칸 아래면 위 끝, 칸 위면 아래 끝을 지켜 다시 놓는다. */
function cpSetTab(tab: 'custom' | 'vars', focus: boolean): void {
  const c = cellEd;
  const cp = c?.cp;
  if (!c || !cp) return;
  const r0 = c.box.getBoundingClientRect();
  const cr = c.cellEl.getBoundingClientRect();
  // 칸 위면 아래 끝, 칸 아래면 위 끝을 지킴. 위 · 아래 모두 모자라 칸을 덮은 자리(플러그인 창 아래 끝에 맞춤)면 아래 끝을 지킴.
  const above = r0.bottom <= cr.top + 1 || (r0.top < cr.bottom - 1 && r0.bottom > cr.top + 1);
  cp.tab = tab;
  for (const b of Array.from(c.box.querySelectorAll<HTMLElement>('.vf-cp-tabs [role="tab"]'))) {
    const on = b.dataset.tab === tab;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    b.classList.toggle('on', on);
  }
  cp.body.setAttribute('aria-labelledby', `vfCpTab-${tab}`);
  clearMount(cp.body);
  if (tab === 'custom') cpRenderCustom();
  else cpRenderVars();
  if (r0.height) {
    const h = c.box.offsetHeight;
    let top = above ? r0.bottom - h : r0.top;
    top = Math.max(8, Math.min(top, window.innerHeight - 8 - h));
    c.box.style.top = `${top}px`;
  }
  if (focus) c.box.querySelector<HTMLElement>(`.vf-cp-tabs [data-tab="${tab}"]`)?.focus();
}
function cpRenderCustom(): void {
  const c = cellEd!;
  const cp = c.cp!;
  const mkSlider = (cls: string, label: string, min: number, max: number): HTMLElement => {
    const d = document.createElement('div');
    d.className = cls;
    d.setAttribute('role', 'slider');
    d.tabIndex = 0;
    d.setAttribute('aria-label', label);
    d.setAttribute('aria-valuemin', String(min));
    d.setAttribute('aria-valuemax', String(max));
    const k = document.createElement('i');
    k.setAttribute('aria-hidden', 'true');
    d.appendChild(k);
    return d;
  };
  const sv = mkSlider('vf-cp-sv', t('list.cpSv'), 0, 100);
  const hue = mkSlider('vf-cp-hue', t('list.cpHue'), 0, 360);
  const al = mkSlider('vf-cp-al ck', t('list.cpAlpha'), 0, 100);
  // 색 공간 그림 — 디자인 값이 아니라 계산한 색(채도 · 밝기 면은 흰 → 그 색상, 위 → 검정 / 색상 막대는 0°–360°).
  const white = hsvToHex(0, 0, 100);
  const black = hsvToHex(0, 0, 0);
  sv.style.backgroundImage = `linear-gradient(to top, ${black}, transparent), linear-gradient(to right, ${white}, transparent)`;
  hue.style.backgroundImage = `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 360].map((h) => hsvToHex(h, 100, 100)).join(', ')})`;
  const alFill = document.createElement('span');
  alFill.className = 'fill';
  al.prepend(alFill);
  const bars = document.createElement('div');
  bars.className = 'vf-cp-bars';
  bars.append(hue, al);
  const row = document.createElement('div');
  row.className = 'vf-cp-in';
  const lb = document.createElement('span');
  lb.className = 'vf-cp-fmt';
  lb.textContent = t('list.cpHex');
  const hexIn = document.createElement('input');
  hexIn.type = 'text';
  hexIn.spellcheck = false;
  hexIn.setAttribute('aria-label', t('list.cpHex'));
  const aIn = document.createElement('input');
  aIn.type = 'text';
  aIn.className = 'pct';
  aIn.setAttribute('aria-label', t('list.cpAlpha'));
  const pc = document.createElement('span');
  pc.className = 'vf-cp-pc';
  pc.textContent = '%';
  row.append(lb, hexIn, aIn, pc);
  cp.body.append(sv, bars, row);
  Object.assign(cp, { sv, hue, al, hexIn, aIn });
  // 끌기 — 포인터 잡기(창 밖으로 끌어도 계속)
  const drag = (el: HTMLElement, onAt: (fx: number, fy: number) => void): void => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.focus();
      el.setPointerCapture(e.pointerId);
      const at = (ev: PointerEvent): void => {
        const r = el.getBoundingClientRect();
        onAt(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)));
      };
      at(e);
      const move = (ev: PointerEvent): void => at(ev);
      const up = (): void => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  };
  drag(sv, (fx, fy) => { cp.s = fx * 100; cp.v = (1 - fy) * 100; cpFromHsv(); });
  drag(hue, (fx) => { cp.h = fx * 360; cpFromHsv(); });
  drag(al, (fx) => { cp.a = Math.round(fx * 100); cp.aTouched = true; cpApply(); });
  const keys = (el: HTMLElement, f: (k: string, step: number) => boolean): void => {
    el.addEventListener('keydown', (ev) => {
      const step = ev.shiftKey ? 10 : 1;
      if (f(ev.key, step)) ev.preventDefault();
    });
  };
  const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
  keys(sv, (k, st) => {
    if (k === 'ArrowLeft') cp.s = clamp(cp.s - st, 0, 100); else if (k === 'ArrowRight') cp.s = clamp(cp.s + st, 0, 100);
    else if (k === 'ArrowUp') cp.v = clamp(cp.v + st, 0, 100); else if (k === 'ArrowDown') cp.v = clamp(cp.v - st, 0, 100);
    else if (k === 'Home') cp.s = 0; else if (k === 'End') cp.s = 100;
    else if (k === 'PageUp') cp.v = clamp(cp.v + 10, 0, 100); else if (k === 'PageDown') cp.v = clamp(cp.v - 10, 0, 100);
    else return false;
    cpFromHsv();
    return true;
  });
  keys(hue, (k, st) => {
    if (k === 'ArrowLeft' || k === 'ArrowDown') cp.h = clamp(cp.h - st, 0, 360); else if (k === 'ArrowRight' || k === 'ArrowUp') cp.h = clamp(cp.h + st, 0, 360);
    else if (k === 'Home') cp.h = 0; else if (k === 'End') cp.h = 360;
    else if (k === 'PageUp') cp.h = clamp(cp.h + 10, 0, 360); else if (k === 'PageDown') cp.h = clamp(cp.h - 10, 0, 360);
    else return false;
    cpFromHsv();
    return true;
  });
  keys(al, (k, st) => {
    if (k === 'ArrowLeft' || k === 'ArrowDown') cp.a = clamp(cp.a - st, 0, 100); else if (k === 'ArrowRight' || k === 'ArrowUp') cp.a = clamp(cp.a + st, 0, 100);
    else if (k === 'Home') cp.a = 0; else if (k === 'End') cp.a = 100;
    else if (k === 'PageUp') cp.a = clamp(cp.a + 10, 0, 100); else if (k === 'PageDown') cp.a = clamp(cp.a - 10, 0, 100);
    else return false;
    cp.aTouched = true;
    cpApply();
    return true;
  });
  hexIn.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); cpAcceptInputs(); } });
  aIn.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); cpAcceptInputs(); } });
  hexIn.addEventListener('blur', () => cpAcceptInputs());
  aIn.addEventListener('blur', () => cpAcceptInputs());
  cpPaint();
}
/** HSV를 움직였다 — hex = HSV에서 만든 값. */
function cpFromHsv(): void {
  const cp = cellEd?.cp;
  if (!cp) return;
  cp.hex = hsvToHex(cp.h, cp.s, cp.v);
  cpApply();
}
/** Hex · 투명도 칸 받아들이기(Enter · blur · 닫기 전) — 틀리면 마지막 값으로 되돌림. */
function cpAcceptInputs(): void {
  const cp = cellEd?.cp;
  if (!cp || !cp.hexIn || !cp.aIn) return;
  const p = parseHexInput(cp.hexIn.value);
  let changed = false;
  if (p && p.hex !== cp.hex) {
    cp.hex = p.hex;
    const n = hexToHsv(p.hex);
    if (n.v > 0) { if (n.s > 0) cp.h = n.h; cp.s = n.s; } // 채도 0 · 밝기 0이면 정해지지 않는 성분은 앞 값을 지킴(손잡이가 튀지 않게)
    cp.v = n.v;
    changed = true;
  }
  if (p?.alpha != null && p.alpha !== cp.a) { cp.a = p.alpha; cp.aTouched = true; changed = true; }
  const av = cp.aIn.value.trim().replace(/%$/, '');
  const an = av === '' ? NaN : Number(av);
  if (p?.alpha == null && Number.isFinite(an)) { const r = Math.max(0, Math.min(100, Math.round(an))); if (r !== cp.a) { cp.a = r; cp.aTouched = true; changed = true; } }
  if (changed) cpApply(); else cpPaint();
  // 받아들인 뒤 두 칸은 늘 지금 값으로(틀린 글은 되돌림 — 포커스가 칸에 있어도)
  cp.hexIn.value = cp.hex.slice(1);
  cp.aIn.value = String(cp.a);
}
/** 창 그림(손잡이 · 바탕 · 칸 글 · aria). */
function cpPaint(): void {
  const cp = cellEd?.cp;
  if (!cp || !cp.sv || !cp.hue || !cp.al || !cp.hexIn || !cp.aIn) return;
  cp.sv.style.backgroundColor = hsvToHex(cp.h, 100, 100);
  const svK = cp.sv.querySelector<HTMLElement>('i')!;
  svK.style.left = `${cp.s}%`;
  svK.style.top = `${100 - cp.v}%`;
  cp.sv.setAttribute('aria-valuenow', String(Math.round(cp.s)));
  cp.sv.setAttribute('aria-valuetext', t('list.cpSvText', { s: String(Math.round(cp.s)), v: String(Math.round(cp.v)) }));
  cp.hue.querySelector<HTMLElement>('i')!.style.left = `${(cp.h / 360) * 100}%`;
  cp.hue.setAttribute('aria-valuenow', String(Math.round(cp.h)));
  cp.hue.setAttribute('aria-valuetext', `${Math.round(cp.h)}°`);
  cp.al.querySelector<HTMLElement>('i')!.style.left = `${cp.a}%`;
  cp.al.querySelector<HTMLElement>('.fill')!.style.background = `linear-gradient(to right, transparent, ${cp.hex})`;
  cp.al.setAttribute('aria-valuenow', String(cp.a));
  cp.al.setAttribute('aria-valuetext', `${cp.a}%`);
  if (document.activeElement !== cp.hexIn) cp.hexIn.value = cp.hex.slice(1);
  if (document.activeElement !== cp.aIn) cp.aIn.value = String(cp.a);
}
/** 값이 바뀜 — 표 칸을 바로 그리고(요소 그대로), 반올림한 RGBA가 마지막과 다르면 저장(바로 저장 — VF-D12). */
function cpApply(): void {
  const c = cellEd;
  const cp = c?.cp;
  if (!c || !cp) return;
  cpPaint();
  const alpha = cpAlpha(cp);
  const key = cpKey(cp.hex, alpha);
  if (key === cp.last) return;
  cp.last = key;
  const value: EditValue = { kind: 'color', hex: cp.hex, alpha };
  cp.live = editToCell(value, vmVars);
  repaintCell(c.v.id, c.modeId);
  if (cellSave && cellSave.id !== c.v.id) return; // 다른 칸의 저장 중(열 때 잠금이라 일어나지 않음)
  sendCell(c.v, c.modeId, c.modeName, value);
}
function cpRenderVars(): void {
  const c = cellEd!;
  const cp = c.cp!;
  const f = c.f;
  if (!c.pk) {
    const cur = f.mode === 'alias' && f.aliasId ? vmVars.find((x) => x.id === f.aliasId) : undefined;
    const inRules = !!cur && aliasCandidates(c.v, vmCols, vmVars).groups.some((g) => g.rows.some((r) => r.id === cur.id));
    c.pk = { query: '', selfScopes: judgeScopes(c.v), other: !!cur && inRules && !scopeFits(judgeScopes(c.v), judgeScopes(cur)) };
  }
  if (f.mode === 'alias' && f.aliasId && edTarget(f, f.aliasId).deleted) {
    const w = document.createElement('div');
    w.className = 'ed-fwarn';
    w.textContent = t('edit.targetDeleted');
    cp.body.appendChild(w);
  }
  const layer = edPicker(f, {
    v: c.v,
    pk: c.pk,
    resolveAlias: (id) => cellResolved(c.v, c.modeId, { kind: 'alias', aliasId: id, aliasName: '' }),
    pick: (id) => {
      const value: EditValue = { kind: 'alias', targetId: id };
      if (!(f.base?.kind === 'alias' && f.base.aliasId === id)) sendCell(c.v, c.modeId, c.modeName, value);
      closeCellEd(true);
    },
    writeValue: () => {},
    close: () => closeCellEd(true),
    noWriteValue: true,
  });
  layer.classList.add('inline');
  cp.body.appendChild(layer);
  const room = window.innerHeight - 16 - (c.box.offsetHeight - layer.offsetHeight);
  layer.style.maxHeight = `${Math.max(PICKER_MIN, Math.min(PICKER_MAX, room))}px`;
}

/** 값 칸 하나만 다시 그린다(저장 중 · 결과). */
function repaintCell(id: string, modeId: string): void {
  const key = `m:${modeId}|${id}`;
  const old = gridItems().find((x) => x.dataset.key === key);
  const v = vmVars.find((x) => x.id === id);
  const m = vmCols.find((c) => c.id === v?.collectionId)?.modes.find((x) => x.modeId === modeId);
  if (!old || !v || !m) return;
  // 요소는 그대로 두고 안 내용 · 속성만 바꾼다(색 고르개가 붙은 칸 — 놓는 자리 · 같은 칸 판정 · 포커스가 지켜지게, §4.6 V-F1).
  const el = valueCellEl(v, m);
  old.replaceChildren(...Array.from(el.childNodes));
  old.title = el.title;
  old.setAttribute('aria-label', el.getAttribute('aria-label') ?? '');
  old.classList.toggle('saving', el.classList.contains('saving'));
  if (el.hasAttribute('aria-busy')) old.setAttribute('aria-busy', 'true'); else old.removeAttribute('aria-busy');
}
/** cellSave를 지우고 그 칸을 다시 그린다. */
function endCellSave(): { id: string; modeId: string; modeName: string; name: string } | null {
  const s = cellSave;
  if (!s) return null;
  clearTimeout(s.timer);
  cellSave = null;
  repaintCell(s.id, s.modeId);
  return s;
}
/** 저장 응답(VARIABLE_UPDATED — cellSave.reqId). */
function onCellUpdated(msg: Extract<CodeToUi, { type: 'VARIABLE_UPDATED' }>): void {
  const s = cellSave;
  if (!s) return;
  if (msg.applied.length) {
    // 성공 — 받아 둔 표의 그 칸을 보낸 값으로 고치고(tableCell과 같은 반올림), 서명을 비워 다음 표는 늘 그린다(§4.6 V-F1).
    const v = vmVars.find((x) => x.id === s.id);
    if (v) v.values = { ...v.values, [s.modeId]: s.cell };
    vmTableSig = '';
    if (cellEd && cellEd.v.id === s.id && cellEd.modeId === s.modeId) cellEd.f.base = s.cell; // 색 고르개 base = 이 창의 마지막 성공(VF-D12)
    const q = cellQueue;
    endCellSave();
    if (q && v) {
      // 이어 보내기 — 같은 순간 다음 저장(잠금 단추가 꺼졌다 켜져 보이지 않게). 표 다시 읽기는 끝난 뒤 한 번.
      cellQueue = null;
      sendCell(v, q.modeId, q.modeName, q.value);
      repaintCell(q.id, q.modeId);
      return;
    }
    readScreen('work');
    return;
  }
  const dropped = cellQueue;
  cellQueue = null;
  if (cellEd?.cp && cellEd.v.id === s.id && cellEd.modeId === s.modeId) closeCellEd(true); // 실패 — 창 값이 실제와 달라지므로 닫음
  endCellSave();
  if (dropped) repaintCell(dropped.id, dropped.modeId);
  const err = msg.error;
  const who = { name: s.name, mode: s.modeName };
  if (err?.code === 'conflict') { notify(t('list.cellConflict', who), 'error'); readScreen('work'); }
  else if (err?.code === 'deleted') { notify(t('list.cellDeleted', { name: s.name }), 'error'); readScreen('work'); }
  else notify(err?.message ? t('list.cellSaveFailedWhy', { ...who, reason: err.message }) : t('list.cellSaveFailed', who), 'error');
}
/** ERROR{op:'UPDATE_VARIABLE'} · 시간 초과 — 결과를 알 수 없다(상세의 edMaybeSaved와 같음). 늦은 응답은 edDeadReqs가 받는다. */
function cellMaybe(reqId: number): void {
  const s = cellSave;
  if (!s || s.reqId !== reqId) return;
  clearUpdSaving(reqId);
  edDeadReqs.add(reqId);
  cellQueue = null;
  if (cellEd?.cp && cellEd.v.id === s.id && cellEd.modeId === s.modeId) closeCellEd(true);
  endCellSave();
  notify(t('list.cellMaybe', { name: s.name, mode: s.modeName }), 'warning');
  readScreen('work');
}
/** 바깥 누름 — 저장 시도 뒤 닫고 그 누름은 먹는다(첫 누름은 창만 닫음). 다른 값 칸이면 그 칸의 편집을 연다(click이 openCellEd로). */
document.addEventListener('pointerdown', (e) => {
  const c = cellEd;
  if (!c) return;
  const tg = e.target as HTMLElement | null;
  if (tg && c.box.contains(tg)) return;
  const other = tg?.closest<HTMLElement>('#varTree .vf-v[data-key]');
  if (other && other !== c.cellEl) return; // 다른 값 칸 — click → openCellEd가 앞 창을 저장 · 닫고 연다
  if (other === c.cellEl) { e.preventDefault(); return; } // 같은 칸 — 그대로
  e.preventDefault();
  e.stopPropagation();
  cellCommit('outside');
  const eat = (ev: Event): void => { ev.preventDefault(); ev.stopPropagation(); };
  document.addEventListener('click', eat, { capture: true, once: true });
  setTimeout(() => document.removeEventListener('click', eat, { capture: true }), 400);
}, true);
/** 페이지(문서) 세로 스크롤 · 창 크기 바뀜 — 고치지 않고 닫음. 편집 창 안(고르개 목록 등)의 스크롤은 닫지 않는다. 표 몸통 가로 스크롤은 varTableEl에서. */
// 페이지 · 표 상자(B.98 VB-D5 — 세로 · 가로) 스크롤 — 고치지 않고 닫음(§4.6 V-F1). 편집 창 안(고르개 목록 등)의 스크롤은 닫지 않는다.
window.addEventListener('scroll', (e) => { if (cellEd && (e.target === document || e.target === document.documentElement || e.target === varMain())) closeCellEd(); }, true);
window.addEventListener('resize', () => closeCellEd());

/** 열 때 · 저장 응답 뒤 칸 하나를 표 칸으로 되돌린다. */
function edResetField(f: EdField, base: VarCell | undefined, type: VarRow['type']): void {
  f.base = base;
  f.mode = base?.kind === 'alias' ? 'alias' : 'value';
  f.aliasId = base?.kind === 'alias' ? base.aliasId : null;
  f.text = cellInputText(base);
  f.bool = type === 'BOOLEAN' && base?.kind === 'bool' && base.text === 'true';
  f.touched = false;
  f.needValue = false;
  f.figmaErr = null;
}
function edTitle(e: Editor): void {
  const col = vmCols.find((c) => c.id === e.v.collectionId);
  const first = e.v.values[col?.defaultModeId ?? col?.modes[0]?.modeId ?? ''];
  e.title.innerHTML = `${e.v.type === 'COLOR' ? swatchHtml(edSwatch(first)) : ''}<span class="vm-val">${escapeHtml(e.v.name)}</span>`;
}

/** 로컬 행 상세 = 고치기 팝업(§4.4 고치기). 칸은 처음부터 고칠 수 있다. */
function openEditor(v: VarRow, focusName: boolean, create?: { collectionId?: string; label: string; opener: HTMLElement | null; paidLocked?: boolean }): void {
  const col = vmCols.find((c) => c.id === v.collectionId);
  // 제목 줄 — 이름 + 오른쪽 [⧉ 이름 복사](§4.8). 새 변수는 복사 단추 없음.
  const titleWrap = document.createElement('span');
  titleWrap.className = 'ed-titlewrap';
  const title = document.createElement('span');
  titleWrap.appendChild(title);
  if (!create) titleWrap.appendChild(copyBtn(t('vm.copyName'), () => vmVars.find((x) => x.id === v.id)?.name ?? v.name, 'ed-copyname'));
  const body = document.createElement('div');
  const dl = document.createElement('dl');
  dl.className = 'ed-dl';
  const row = (k: string, val: HTMLElement | string, cls = ''): HTMLElement => {
    const dt = document.createElement('dt');
    dt.textContent = k;
    dt.title = k;
    const dd = document.createElement('dd');
    if (cls) dd.className = cls;
    if (typeof val === 'string') dd.textContent = val; else dd.appendChild(val);
    dl.append(dt, dd);
    return dd;
  };
  if (create) row(t('vm.dCollection'), create.label, 'ed-plain');
  else if (col) {
    const tierName = col.tier ? ['', 'Global', 'Semantic', 'Component'][col.tier] : t('vm.noTier');
    row(t('vm.dCollection'), col.name === tierName ? col.name : `${col.name} · ${tierName}`, 'ed-plain');
  }
  // 이름 칸
  const nameField = document.createElement('div');
  nameField.className = 'ed-field';
  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.value = v.name;
  nameInput.spellcheck = false;
  nameInput.setAttribute('aria-label', t('edit.nameAria'));
  nameField.appendChild(nameInput);
  const nameErr = document.createElement('div');
  nameErr.className = 'ed-ferr';
  nameErr.hidden = true;
  const nameBox = document.createElement('div');
  nameBox.append(nameField, nameErr);
  row(t('edit.name'), nameBox);
  // 새 변수 — 타입(색 · 숫자 · 글자 · 참거짓). 바꾸면 값 칸을 비우고 다시 그린다.
  let typeSel: HTMLSelectElement | null = null;
  if (create) {
    typeSel = document.createElement('select');
    typeSel.className = 'ed-type';
    typeSel.setAttribute('aria-label', t('newVar.type'));
    for (const [val, key] of [['COLOR', 'newVar.tColor'], ['FLOAT', 'newVar.tNumber'], ['STRING', 'newVar.tString'], ['BOOLEAN', 'newVar.tBool']] as const) {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = t(key);
      typeSel.appendChild(o);
    }
    typeSel.value = v.type;
    row(t('newVar.type'), typeSel);
  }
  // 값 칸 — 컬렉션의 모든 모드, 한 줄씩
  const fields: EdField[] = [];
  // 컬렉션 없이 `Variables`를 새로 만들 때(§4.9 F9 ③)는 새 컬렉션의 기본 모드 하나('*' — 플러그인이 기본 모드에 넣는다).
  const modes = col?.modes ?? (create ? [{ modeId: '*', name: 'Mode 1' }] : []);
  for (const m of modes) {
    const dd = row(m.name, '');
    const f: EdField = { modeId: m.modeId, modeName: m.name, base: undefined, mode: 'value', text: '', bool: false, aliasId: null, touched: false, needValue: false, figmaErr: null, dd, ctl: null, ddBtn: null };
    edResetField(f, v.values[m.modeId], v.type);
    fields.push(f);
  }
  const uses = create ? { box: document.createElement('div'), list: document.createElement('div'), run: () => {} } : usesBlock(v.id);
  let scope: EdScope | undefined;
  if (!create) {
    // 용도 칸(§4.8 V-F4) — 누르면 창 위에 뜨는 용도 층. 참거짓은 글만.
    if (v.type === 'BOOLEAN') row(t('vm.dScopes'), t('scope.boolNone'), 'ed-text');
    else scope = edScopeRow(row(t('vm.dScopes'), ''), v);
    row(t('vm.dDesc'), v.description || '—', 'ed-text');
    // CSS 줄 `--{css 이름}` + [⧉](§4.8)
    const css = document.createElement('span');
    css.className = 'ed-css';
    const code = document.createElement('code');
    code.textContent = cssVarName(v.name);
    css.append(code, copyBtn(t('vm.copyCss'), () => cssVarName(vmVars.find((x) => x.id === v.id)?.name ?? v.name), 'ed-copycss', '⧉'));
    row('CSS', css, 'ed-text');
  }
  const changes = document.createElement('div');
  changes.className = 'ed-changes';
  changes.hidden = true;
  // 탭 [속성] · [쓰인 곳 {n}](§4.8 "탭 나누기" VF-D35) — 새 변수 팝업은 탭 없이 지금 그대로.
  let tabs: EdTabs | undefined;
  if (create) body.append(dl, changes);
  else tabs = edTabsBuild(body, dl, changes, uses.box);
  // 단추 줄 — 알림 줄 · 확인 줄 · [닫기]/[취소] · [저장]
  const alert = document.createElement('div');
  alert.className = 'ed-alert';
  alert.setAttribute('role', 'status');
  alert.hidden = true;
  // 유료 잠금 사유 줄(§4.9 F2) — "Semantic 변수는 유료예요 · [라이선스 →]", 다른 알림은 그 아래.
  let paidAlert: HTMLElement | undefined;
  if (create) {
    paidAlert = document.createElement('div');
    paidAlert.className = 'ed-alert paid';
    paidAlert.setAttribute('role', 'status');
    paidAlert.setAttribute('aria-live', 'polite');
    paidAlert.hidden = true;
    const pt = document.createElement('span');
    pt.className = 'ed-paid-text';
    pt.textContent = t('paid.semantic') + ' · ';
    const lic = document.createElement('button');
    lic.type = 'button';
    lic.className = 'link link-btn ds-btn--link';
    lic.textContent = t('status.paidAction');
    lic.addEventListener('click', () => { closeModal(); goToLicense(); }); // 입력은 버린다(확인 없음)
    paidAlert.append(pt, lic);
  }
  const confirmRow = document.createElement('div');
  confirmRow.className = 'ed-confirm';
  confirmRow.hidden = true;
  const cq = document.createElement('span');
  cq.textContent = t('edit.confirm');
  const btnDiscard = modalButton(t('edit.discard'), () => closeModal());
  const btnKeep = modalButton(t('edit.keep'), () => edKeepEditing());
  confirmRow.append(cq, btnDiscard, btnKeep);
  const btnClose = modalButton(create ? t('common.cancel') : t('common.close'), () => requestCloseModal('cancel')); // VF-D24 — 묻지 않고 닫음
  const btnSave = modalButton(create ? t('newVar.create') : t('edit.save'), () => edSave(), true);
  const e: Editor = {
    v, nameText: v.name, nameFigmaErr: null, fields, saving: null, timer: null, sticky: null, event: null, confirm: false, picker: null,
    lastField: null, dead: new Set(), appliedAny: false, lastPartial: false,
    title, nameInput, nameField, nameErr, changes, alert, confirmRow, btnKeep, btnClose, btnSave, usesRun: uses.run, ...(paidAlert ? { paidAlert } : {}),
    ...(create ? { create: { ...create, reqId: null }, newScopes: () => scopesForNew(normalizeVarName(e.nameText), e.v.type) ?? ['ALL_SCOPES'] } : {}),
    ...(scope ? { scope } : {}),
    ...(tabs ? { tabs } : {}),
  };
  if (typeSel) {
    const ts = typeSel;
    ts.addEventListener('change', () => {
      if (e.picker) edClosePicker(false);
      e.v = { ...e.v, type: ts.value as VarRow['type'] };
      for (const f of e.fields) { edResetField(f, undefined, e.v.type); edRenderField(f); }
      edChrome();
    });
  }
  ed = e;
  edTitle(e);
  for (const f of fields) edRenderField(f);
  nameInput.addEventListener('input', () => {
    e.nameText = nameInput.value;
    e.nameFigmaErr = null;
    edEdited();
  });
  // 확인 줄의 [계속 고치기]는 직전 칸으로 포커스를 돌린다.
  body.addEventListener('focusin', (ev) => { e.lastField = ev.target as HTMLElement; });
  const box = openModal(titleWrap, body, [btnClose, btnSave], () => edAfterClose(e), () => edCleanup(e), {
    focus: focusName ? nameInput : btnClose,
    beforeClose: (how) => edBeforeClose(e, how),
    footTop: paidAlert ? [paidAlert, alert, confirmRow] : [alert, confirmRow],
  });
  detailBox = box;
  detailUsesEl = uses.list;
  if (tabs) edTabsMinHeight(box, tabs); // 열 때 [속성] 높이로 최소 높이 — uses.run() 전
  edChrome();
  uses.run();
}
/** 탭 줄 + 두 패널(§4.8 VF-D35). 탭 줄은 고정하지 않는다(제목과 함께 스크롤). */
function edTabsBuild(body: HTMLElement, dl: HTMLElement, changes: HTMLElement, usesBox: HTMLElement): EdTabs {
  const bar = document.createElement('div');
  bar.className = 'mk-tabs ed-tabs';
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', t('edit.tabsAria'));
  const mkTab = (id: string, panelId: string, label: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', panelId);
    b.append(label);
    return b;
  };
  const btnProps = mkTab('edTabProps', 'edPanelProps', t('edit.tabProps'));
  const btnUses = mkTab('edTabUses', 'edPanelUses', t('list.dUses'));
  const cnt = document.createElement('span');
  cnt.className = 'n';
  btnUses.appendChild(cnt);
  detailUsesCount = cnt;
  bar.append(btnProps, btnUses);
  const mkPanel = (id: string, tabId: string): HTMLElement => {
    const p = document.createElement('div');
    p.id = id;
    p.setAttribute('role', 'tabpanel');
    p.setAttribute('aria-labelledby', tabId);
    return p;
  };
  const props = mkPanel('edPanelProps', 'edTabProps');
  props.append(dl, changes);
  const uses = mkPanel('edPanelUses', 'edTabUses');
  uses.className = 'ed-usespanel';
  uses.appendChild(usesBox);
  const wrap = document.createElement('div');
  wrap.className = 'ed-tabpanels';
  wrap.append(props, uses);
  body.append(bar, wrap);
  const tabs: EdTabs = { cur: 'props', props, uses, btnProps, btnUses, wrap };
  edTabsSync(tabs);
  btnProps.addEventListener('click', () => edShowTab('props', true));
  btnUses.addEventListener('click', () => edShowTab('uses', true));
  // ← → Home End(끝에서 돈다) — ↑↓는 본문 스크롤이라 받지 않는다(만들기 화면 탭과 같음). Esc는 팝업 규칙 그대로.
  bar.addEventListener('keydown', (ev) => {
    const order: Array<'props' | 'uses'> = ['props', 'uses'];
    const ni = nextTabIndex(ev.key, order.indexOf(tabs.cur), order.length);
    if (ni < 0 || ev.key === 'ArrowUp' || ev.key === 'ArrowDown') return;
    ev.preventDefault();
    edShowTab(order[ni], true);
  });
  return tabs;
}
function edTabsSync(tb: EdTabs): void {
  const on = (b: HTMLButtonElement, sel: boolean): void => {
    b.setAttribute('aria-selected', String(sel));
    b.tabIndex = sel ? 0 : -1;
  };
  on(tb.btnProps, tb.cur === 'props');
  on(tb.btnUses, tb.cur === 'uses');
  tb.props.hidden = tb.cur !== 'props';
  tb.uses.hidden = tb.cur !== 'uses';
}
/** 탭 바꾸기 — 고르개 · 용도 층 닫음 · 본문 맨 위로 · (누른 것이면) 포커스 고른 탭. 고친 내용 · 단추 줄은 그대로. */
function edShowTab(which: 'props' | 'uses', focusTab: boolean): void {
  const e = ed;
  const tb = e?.tabs;
  if (!e || !tb) return;
  if (tb.cur !== which) {
    if (e.picker) edClosePicker(false);
    edCloseScopes('none');
    tb.cur = which;
    edTabsSync(tb);
    const sc = tb.wrap.closest<HTMLElement>('.m-scroll');
    if (sc) sc.scrollTop = 0;
  }
  if (focusTab) (which === 'props' ? tb.btnProps : tb.btnUses).focus();
}
/** 최소 높이 = min(열 때 [속성] 패널 높이, 패널 위 끝부터 본문 보이는 아래 끝(안쪽 여백 안)까지). 다시 재지 않는다. */
function edTabsMinHeight(box: HTMLElement, tb: EdTabs): void {
  const sc = box.querySelector<HTMLElement>('.m-scroll');
  if (!sc) return;
  const avail = sc.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(sc).paddingBottom) || 0) - tb.wrap.getBoundingClientRect().top;
  const h = Math.max(0, Math.min(tb.props.offsetHeight, avail));
  tb.wrap.style.minHeight = `${Math.round(h)}px`;
}
/** [속성] 칸으로 포커스 — 지금 탭이 [쓰인 곳]이면 먼저 [속성]으로(숨긴 패널 안 focus()는 조용히 실패 — §4.8 VF-D35). */
function edFocusCtl(el: HTMLElement | null | undefined): void {
  if (!el) return;
  const tb = ed?.tabs;
  if (tb && tb.cur === 'uses' && tb.props.contains(el)) edShowTab('props', false);
  el.focus();
}
/** 닫기 전 확인 — Esc · 바깥 누름 · [→]는 고친 것이 있으면 확인 줄. [취소] · [닫기](cancel)는 묻지 않고 닫는다(V-F2 VF-D24). */
function edBeforeClose(e: Editor, how: CloseHow): boolean {
  if (e.create?.reqId) {
    // 만드는 중 — 응답 전에 닫으면 포커스 · Toast가 없어진다(VF-D24 새 규칙). 최소화는 이 길을 거치지 않는다(받아들임).
    e.event = { text: t('newVar.busy'), err: false };
    edChrome();
    return false;
  }
  if (e.saving) {
    e.event = { text: t('edit.saving'), err: false };
    edChrome();
    return false;
  }
  if (how === 'cancel') return true; // [취소] · [닫기] — 고친 것은 버림(확인 줄이 떠 있어도 = [버리기])
  if (e.confirm) {
    if (how === 'esc') edKeepEditing(); // 확인 줄이 떠 있을 때 Esc = [계속 고치기]
    else e.btnKeep.focus();
    return false;
  }
  if (!edState(e).changed) return true;
  e.confirm = true;
  edChrome();
  e.btnKeep.focus();
  return false;
}
function edKeepEditing(): void {
  const e = ed;
  if (!e) return;
  e.pendingJump = null; // [계속 고치기] — 이동하지 않는다
  e.confirm = false;
  edChrome();
  // 먼저 [속성]으로 바꾼 뒤 [hidden] 검사 — 숨긴 탭 패널 때문에 직전 칸을 버리지 않게(§4.8 VF-D35).
  const last = e.lastField && e.lastField.isConnected ? e.lastField : null;
  if (last && e.tabs?.cur === 'uses' && e.tabs.props.contains(last)) edShowTab('props', false);
  const back = last && !last.closest('[hidden]') ? last : e.nameInput;
  edFocusCtl(back);
}
function edCleanup(e: Editor): void {
  e.scope?.offScroll?.(); // 용도 층 본문 scroll 처리기(§4.8 V-F4)
  if (e.pendingJump) { const id = e.pendingJump; setTimeout(() => varJump(id), 0); }
  if (e.timer) clearTimeout(e.timer);
  e.timer = null;
  if (ed === e) ed = null;
  if (varTableDropped) { varTableDropped = false; send({ type: 'GET_VAR_TABLE' }); }
  detailUsesEl = null;
  detailUsesCount = null;
  detailBox = null;
}
/** 닫은 뒤 — 변수 id로 행을 다시 찾아 포커스, 바뀐 응답이 있었으면 상태 줄(§4.4 고치기 "닫을 때 상태 줄"). */
function edAfterClose(e: Editor): HTMLElement {
  if (e.create) {
    // 연 단추가 화면이 바뀌어(빈 상태 ↔ 목록) 숨었으면 지금 보이는 쪽 단추(§4.9 "삭제" · B.16 C1) — DOM에 남아도 숨은 단추로 보내지 않는다.
    const o = e.create.opener;
    if (o && document.body.contains(o) && o.getClientRects().length > 0) return o;
    return varScreen() === 'empty' ? $('btnVarEmptyCreate') : $('btnCreateVar');
  }
  const { el: target, present } = focusAfterDetail(e.v.id);
  if (e.appliedAny) {
    const name = vmVars.find((x) => x.id === e.v.id)?.name ?? e.v.name;
    if (e.lastPartial) notify(present ? t('edit.partial') : t('edit.closedPartialMissing', { name }), 'warning');
    else if (!present) notify(t('edit.closedMissing', { name }), 'info');
  }
  return target;
}

/** [저장] — 고친 것만 한 번에(UPDATE_VARIABLE). 잠긴 [저장]은 edLockedSave로 간다. */
function edSave(): void {
  const e = ed;
  if (!e || e.saving || e.sticky) return;
  if (e.create?.paidLocked) { edPaidPing(e); return; }
  if (e.create) { edCreate(e); return; }
  const st = edState(e);
  if (writeLockReason() || !st.changed || st.hasErr) { edLockedSave(); return; }
  const n = edNameState(e);
  const values: Record<string, EditValue> = {};
  const baseValues: Record<string, VarCell | null> = {};
  for (const f of e.fields) {
    const d = edDraft(f, e.v.type);
    if (!d.changed || !d.value) continue;
    values[f.modeId] = d.value;
    baseValues[f.modeId] = f.base ?? null;
  }
  const reqId = ++bindReqSeq;
  e.saving = { reqId, awaitingTable: false };
  e.event = null;
  e.confirm = false;
  if (e.picker) edClosePicker(false);
  edCloseScopes('none');
  e.timer = setTimeout(() => edMaybeSaved(reqId), EDIT_TIMEOUT);
  setUpdSaving(reqId); // 저장 중은 쓰기 작업 — 팝업이 닫혀도 응답 · 시간 초과까지 남는다(§4.11a ⑤)
  const msg: UiToCode = { type: 'UPDATE_VARIABLE', reqId, id: e.v.id, base: { name: e.v.name, values: baseValues } };
  if (n.changed) msg.name = n.name;
  if (e.scope && edScopeChanged(e)) { msg.scopes = [...e.scope.pick]; msg.base.scopes = [...e.v.scopes]; } // §4.8 V-F4
  if (Object.keys(values).length) msg.values = values;
  send(msg);
  edChrome();
}
/** 저장 중 끝. */
function edEndSaving(e: Editor): void {
  e.saving = null;
  if (e.timer) clearTimeout(e.timer);
  e.timer = null;
}
function edSetSticky(e: Editor, s: EdSticky): void {
  if (e.sticky === 'deleted') return; // "변수가 삭제됐어요"가 가장 앞선다
  e.sticky = s;
}
/** 응답이나 표가 오지 않음(ERROR · 10초) — 결과를 알 수 없다: 저장 중 끝, [저장]은 닫을 때까지 잠금. */
function edMaybeSaved(reqId?: number): void {
  if (reqId !== undefined) clearUpdSaving(reqId); // 번호가 맞을 때 · 시간 초과만 내린다(번호 없는 부름은 GET_VAR_TABLE 오류에서도 온다)
  const e = ed;
  if (!e?.saving || (reqId !== undefined && e.saving.reqId !== reqId)) return;
  e.dead.add(e.saving.reqId);
  edDeadReqs.add(e.saving.reqId);
  edEndSaving(e);
  edSetSticky(e, 'maybe');
  edChrome();
}
function edReasonText(err: VarUpdateError | undefined): { text: string; tip?: string } {
  if (!err) return { text: '' };
  if (err.code === 'name') return { text: t('edit.nameRejected'), tip: err.message };
  if (err.code === 'value') return { text: t('edit.valueRejected'), tip: err.message };
  if (err.code === 'scopes') return { text: t('edit.scopeRejected'), tip: err.message };
  return { text: t('edit.saveFailed'), tip: err.message };
}
/** 저장 응답(VARIABLE_UPDATED). */
function onVariableUpdated(msg: Extract<CodeToUi, { type: 'VARIABLE_UPDATED' }>): void {
  clearUpdSaving(msg.reqId); // 맨 앞에서 — 늦은 응답 · 팝업 없음 갈래보다 먼저(§4.11a ⑤)
  const e = ed;
  if (edDeadReqs.has(msg.reqId)) {
    // 시간 초과 뒤 늦은 응답 — 팝업은 다시 그리지 않는다. 바뀌었으면 목록을 실제와 맞추고 닫을 때 판정에 넣는다.
    edDeadReqs.delete(msg.reqId);
    if (msg.applied.length) {
      readScreen('work');
      if (e && e.dead.has(msg.reqId)) { e.appliedAny = true; e.lastPartial = !!msg.error; }
    }
    return;
  }
  if (cellSave && cellSave.reqId === msg.reqId) { onCellUpdated(msg); return; } // 칸 편집 창의 저장(§4.6 V-F1)
  if (!e?.saving || e.saving.reqId !== msg.reqId) return;
  if (!msg.applied.length) {
    // 1·2·3단계에서 아무것도 안 바뀜 — 응답을 받을 때 바로 '저장 중' 끝.
    edEndSaving(e);
    const err = msg.error;
    let focus: HTMLElement | null = null;
    if (err?.code === 'deleted') edSetSticky(e, 'deleted');
    else if (err?.code === 'conflict') edSetSticky(e, 'conflict');
    else {
      if (err?.code === 'name') { e.nameFigmaErr = err.message ?? ''; focus = e.nameInput; }
      else if (err?.code === 'scopes' && e.scope) { e.scope.err = err.message ?? ''; focus = e.scope.box; }
      else if (err?.code === 'value') {
        const f = e.fields.find((x) => x.modeId === err.modeId);
        if (f) { f.figmaErr = err.message ?? ''; focus = f.ctl; }
      }
      const r = edReasonText(err);
      e.event = { text: r.text, err: true, tip: r.tip };
      if (!focus) focus = e.btnSave;
    }
    edChrome();
    edFocusCtl(focus); // [쓰인 곳]에서 저장했으면 [속성]으로(VF-D35)
    return;
  }
  // 하나라도 바뀜 — 응답 뒤 첫 변수 표를 받아 다시 그릴 때까지 '저장 중' 유지.
  e.appliedAny = true;
  e.lastPartial = !!msg.error;
  e.saving.awaitingTable = true;
  e.saving.res = msg;
  readScreen('work');
}
/** 응답 뒤 첫 변수 표 — 직전 표와 같아도 base를 새로 잡는다(onVarTable의 같은 표 조기 반환보다 앞). */
function edOnVarTable(msg: Extract<CodeToUi, { type: 'VAR_TABLE' }>): void {
  const e = ed;
  if (!e?.saving?.awaitingTable || !e.saving.res) return;
  const res = e.saving.res;
  edEndSaving(e);
  const row = msg.vars.find((x) => x.id === e.v.id);
  if (!row) { edSetSticky(e, 'deleted'); edChrome(); return; }
  const applied = new Set(res.applied);
  const prev = e.v;
  const remaining = new Map<string, boolean>();
  for (const f of e.fields) remaining.set(f.modeId, !applied.has(f.modeId) && edDraft(f, prev.type).changed);
  const nameRemains = !applied.has('name') && normalizeVarName(e.nameText) !== normalizeVarName(prev.name);
  const scopeRemains = !!e.scope && !applied.has('scopes') && edScopeChanged(e);
  e.v = row;
  if (e.scope) {
    // 용도 — 실패해서 남은 경우만 고른 것 유지, 아니면 새 값으로.(§4.8 V-F4).
    if (!scopeRemains) e.scope.pick = normScopes(row.scopes, row.type as ResolvedType);
    e.scope.err = scopeRemains && res.error?.code === 'scopes' ? res.error.message ?? '' : null;
  }
  e.nameFigmaErr = null;
  if (!nameRemains) { e.nameText = row.name; e.nameInput.value = row.name; }
  for (const f of e.fields) {
    const base = row.values[f.modeId];
    if (remaining.get(f.modeId)) {
      f.base = base; // 실패해서 남은 칸만 입력을 그대로 둔다
      if (res.error?.code === 'value' && res.error.modeId === f.modeId) f.figmaErr = res.error.message ?? '';
    } else edResetField(f, base, row.type);
    edRenderField(f);
  }
  edTitle(e);
  let focus: HTMLElement | null;
  if (res.error) {
    const r = edReasonText(res.error);
    e.event = { text: `${r.text} · ${t('edit.partial')}`, err: true, tip: r.tip };
    focus = edFirstErrorCtl(e) ?? e.btnSave;
  } else {
    e.event = null; // 성공 — 문구 없음. 칸이 새 값으로, [닫기] · [저장] 잠김이 저장된 표시다.
    focus = e.btnClose;
  }
  edChrome();
  edFocusCtl(focus);
  if (res.applied.some((k) => k !== 'name' && k !== 'scopes')) e.usesRun(); // 값·별칭이 바뀌면 쓰인 곳을 다시 찾는다(용도만이면 아님 — V-F4)
}

/* ---------- 상세 팝업 용도 고르기(IA v4 §4.8 "용도 고르기 — V-F4") ---------- */
const SCOPE_MAX = 280;
const SCOPE_MIN = 160;
/** 용도 칸 — `.ed-field` 모양 button(요약 · 빈 용도 ⚠ · chevron). 누르면 창 위에 뜨는 용도 층. */
function edScopeRow(dd: HTMLElement, v: VarRow): EdScope {
  const box = document.createElement('button');
  box.type = 'button';
  box.className = 'ed-field ed-scopebox';
  box.setAttribute('aria-label', t('vm.dScopes'));
  box.setAttribute('aria-expanded', 'false');
  box.setAttribute('aria-controls', 'edScopeLayer');
  const warn = icon('triangle-alert', 'sm');
  warn.classList.add('ed-swarn');
  warn.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'ed-slabel';
  const chev = icon('chevron-down', 'sm');
  chev.setAttribute('aria-hidden', 'true');
  box.append(warn, label, chev);
  dd.appendChild(box);
  box.addEventListener('click', () => {
    const sc = ed?.scope;
    if (!sc) return;
    if (sc.open) edCloseScopes('box');
    else edOpenScopes();
  });
  // 층 안 · 칸에서 누른 Esc는 층만 닫는다(팝업까지 닫지 않음 — 별칭 고르개와 같음).
  dd.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && ed?.scope?.open) { ev.preventDefault(); ev.stopPropagation(); edCloseScopes('box'); }
  });
  return { pick: normScopes(v.scopes, v.type as ResolvedType), err: null, open: false, dd, box, label, warn, layer: null, offScroll: null };
}
/** 요약 글 — "모든 속성" 또는 한글 이름을 " · "로(채움 하위는 "프레임 채움" 등). */
function scopeSummary(pick: readonly string[]): string {
  if (pick.includes('ALL_SCOPES')) return t('scope.ALL_SCOPES');
  return pick.map((k) => (FILL_PARTS.includes(k as ScopeName) ? t(`scope.sum.${k}`) : t(`scope.${k}`))).join(' · ');
}
/** 고른 것을 상자 단위로 펼침(`ALL_FILLS` → 채움 하위 셋). */
function scopeExpand(pick: readonly string[]): Set<string> {
  const set = new Set(pick);
  if (set.delete('ALL_FILLS')) for (const f of FILL_PARTS) set.add(f);
  return set;
}
/** 용도가 바뀌었나 — 정리한 지금 값과 집합 비교(순서 무시). */
function edScopeChanged(e: Editor): boolean {
  return !!e.scope && !sameScopes(e.scope.pick, normScopes(e.v.scopes, e.v.type as ResolvedType));
}
/** 용도 칸 글 · 표시와 (열렸으면) 층 상자 상태를 지금 고른 것으로. */
function edScopeSync(e: Editor): void {
  const sc = e.scope;
  if (!sc) return;
  const empty = !sc.pick.length;
  sc.label.textContent = empty ? t('scope.none') : scopeSummary(sc.pick);
  sc.box.title = sc.label.textContent;
  sc.warn.style.display = empty ? '' : 'none';
  sc.box.classList.toggle('changed', edScopeChanged(e));
  sc.box.classList.toggle('err', sc.err !== null);
  sc.box.disabled = !!e.saving;
  sc.box.setAttribute('aria-expanded', String(sc.open));
  if (!sc.layer) return;
  const all = sc.pick.includes('ALL_SCOPES');
  const ex = scopeExpand(sc.pick);
  for (const c of Array.from(sc.layer.querySelectorAll<HTMLInputElement>('input[data-scope]'))) {
    const k = c.dataset.scope!;
    c.indeterminate = false;
    if (k === 'ALL_SCOPES') { c.checked = all; c.disabled = false; continue; }
    c.disabled = all; // "모든 속성"이면 아래는 켜진 채 흐림(VF-D32)
    if (k === 'ALL_FILLS') {
      const n = FILL_PARTS.filter((f) => ex.has(f)).length;
      c.checked = all || n === FILL_PARTS.length;
      c.indeterminate = !all && n > 0 && n < FILL_PARTS.length;
    } else c.checked = all || ex.has(k);
  }
  const note = sc.layer.querySelector<HTMLElement>('.ed-snote');
  if (note) note.hidden = !empty;
}
/** 상자 하나를 누름 — 바로 반영(VF-D34). 피그마 쓰기는 팝업 [저장]. */
function edScopeToggle(k: string): void {
  const e = ed;
  const sc = e?.scope;
  if (!e || !sc || e.saving) return;
  const type = e.v.type as ResolvedType;
  if (k === 'ALL_SCOPES') {
    sc.pick = sc.pick.includes('ALL_SCOPES') ? [] : ['ALL_SCOPES']; // 끄면 아래도 모두 꺼짐(빈 용도 — V-F4 실기 뒤)
  } else if (!sc.pick.includes('ALL_SCOPES')) {
    const ex = scopeExpand(sc.pick);
    if (k === 'ALL_FILLS') {
      const allOn = FILL_PARTS.every((f) => ex.has(f)); // 중간 상태면 모두 켬
      for (const f of FILL_PARTS) { if (allOn) ex.delete(f); else ex.add(f); }
    } else if (ex.has(k)) ex.delete(k);
    else ex.add(k);
    sc.pick = normScopes([...ex], type);
  }
  sc.err = null;
  e.event = null;
  edChrome();
}
/** 용도 층 열기 — 용도 칸 dd 안 position: fixed(창 위에 뜸 — 팝업 본문에 잘리지 않음). */
function edOpenScopes(): void {
  const e = ed;
  const sc = e?.scope;
  if (!e || !sc || e.saving || sc.open) return;
  if (e.picker) edClosePicker(false); // 한 번에 하나만
  const type = e.v.type as ResolvedType;
  const L = document.createElement('div');
  L.className = 'ed-picker ed-scopes';
  L.id = 'edScopeLayer';
  L.setAttribute('role', 'group');
  L.setAttribute('aria-label', t('vm.dScopes'));
  const body = document.createElement('div');
  body.className = 'ed-sbody';
  const addRow = (k: string, sub: boolean): void => {
    const l = checkbox({ label: t(`scope.${k}`) });
    l.classList.add('ed-srow');
    if (sub) l.classList.add('sub');
    const c = l.querySelector('input')!;
    c.dataset.scope = k;
    c.addEventListener('change', () => edScopeToggle(k));
    body.appendChild(l);
  };
  addRow('ALL_SCOPES', false);
  const sep = document.createElement('div');
  sep.className = 'ed-ssep';
  body.appendChild(sep);
  for (const k of SCOPE_ORDER[type]) {
    if (type === 'FLOAT' && k === 'TEXT_CONTENT') {
      const h = document.createElement('div');
      h.className = 'ed-shead';
      h.textContent = t('scope.textHead');
      body.appendChild(h);
    }
    addRow(k, (type === 'COLOR' && FILL_PARTS.includes(k)) || (type === 'FLOAT' && SCOPE_TEXT_GROUP.has(k)));
  }
  const note = document.createElement('div');
  note.className = 'ed-snote';
  const ni = icon('triangle-alert', 'sm');
  ni.setAttribute('aria-hidden', 'true');
  const nt = document.createElement('span');
  nt.textContent = t('scope.emptyNote');
  note.append(ni, nt);
  note.hidden = true;
  L.append(body, note);
  sc.box.after(L); // DOM 순서 = 용도 칸 바로 뒤(Tab · 포커스 가둠 · Esc가 .modal 안 그대로)
  sc.layer = L;
  sc.open = true;
  edScopeSync(e);
  edPlaceScopes(sc);
  // 칸이 움직이면 닫는다 — 본문 scroll(capture 없음: 층 목록 자체의 스크롤에는 안 닫힘)
  const scroller = sc.dd.closest<HTMLElement>('.m-scroll');
  if (scroller) {
    const h = (): void => edCloseScopes('auto');
    scroller.addEventListener('scroll', h);
    sc.offScroll = () => scroller.removeEventListener('scroll', h);
  }
}
/** 높이 · 방향 — 내용 높이 H(안내 줄 늘 포함) 기준 최대 min(H,280) · 최소 min(H,160), 창(뷰포트) 기준 여백 8. 열 때 한 번. */
function edPlaceScopes(sc: EdScope): void {
  const L = sc.layer;
  if (!L) return;
  const note = L.querySelector<HTMLElement>('.ed-snote');
  const wasHidden = note?.hidden ?? true;
  if (note) note.hidden = false;
  L.style.maxHeight = 'none';
  L.style.top = '0px';
  L.style.bottom = 'auto';
  const H = L.offsetHeight;
  if (note) note.hidden = wasHidden;
  const r = sc.box.getBoundingClientRect();
  const max = Math.min(H, SCOPE_MAX);
  const min = Math.min(H, SCOPE_MIN);
  const below = window.innerHeight - 8 - (r.bottom + 2);
  const above = r.top - 2 - 8;
  let up = false;
  let h = max;
  if (below >= max) up = false;
  else if (above >= max) up = true;
  else { up = above > below; h = Math.max(min, Math.min(max, up ? above : below)); }
  L.style.left = `${r.left}px`;
  L.style.width = `${r.width}px`;
  L.style.maxHeight = `${h}px`;
  if (up) { L.style.top = 'auto'; L.style.bottom = `${window.innerHeight - r.top + 2}px`; }
  else { L.style.top = `${r.bottom + 2}px`; L.style.bottom = 'auto'; }
  L.classList.toggle('up', up);
}
/** 용도 층 닫기 — 'box' 포커스 용도 칸 · 'none' 그대로(바깥 누름 · focusout) · 'auto' 포커스가 층 안이었으면 칸으로(스크롤 · resize). */
function edCloseScopes(focus: 'box' | 'none' | 'auto'): void {
  const e = ed;
  const sc = e?.scope;
  if (!e || !sc?.open) return;
  const inLayer = !!sc.layer && sc.layer.contains(document.activeElement);
  sc.offScroll?.();
  sc.offScroll = null;
  sc.layer?.remove();
  sc.layer = null;
  sc.open = false;
  edScopeSync(e);
  if (focus === 'box' || (focus === 'auto' && inLayer)) sc.box.focus();
}
document.addEventListener('pointerdown', (ev) => {
  const sc = ed?.scope;
  if (!sc?.open) return;
  const tg = ev.target as Node;
  if (sc.dd.contains(tg)) return;
  // 배경을 누르면 층만 닫고 팝업은 그대로(별칭 고르개와 같음).
  if ((tg as HTMLElement).classList?.contains('modal-backdrop')) { ev.stopPropagation(); ev.preventDefault(); }
  edCloseScopes('none');
}, true);
document.addEventListener('focusout', (ev) => {
  const sc = ed?.scope;
  if (!sc?.open) return;
  const to = (ev as FocusEvent).relatedTarget as Node | null;
  if (!to || !sc.dd.contains(ev.target as Node)) return;
  if (!sc.dd.contains(to)) edCloseScopes('none');
});
window.addEventListener('resize', () => edCloseScopes('auto'));

/* ---------- 상세에서 쓰는 작은 것들 · 이동 · 새 변수 · 복제 · 삭제(IA v4 §4.8 · §4.9) ---------- */
type RowRef = { local: VarRow };

/** [⧉] 복사 단추 — 누르면 단추 글자가 1.5초 "복사됨", 포커스는 그 단추에 남는다(상태 줄은 팝업 뒤라 쓰지 않음). */
function copyBtn(label: string, text: () => string, cls: string, face?: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `ed-copy ${cls}`;
  const idle = face ? face : `⧉ ${label}`;
  b.textContent = idle;
  b.title = label;
  b.setAttribute('aria-label', label);
  let timer: ReturnType<typeof setTimeout> | null = null;
  b.addEventListener('click', () => {
    void copyText(text()).then((ok) => {
      b.textContent = ok ? t('vm.copiedShort') : t('vm.copyFailedShort');
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { b.textContent = idle; }, 1500);
    });
  });
  return b;
}

/** [→] 가리키는 변수로(§4.8) — 고친 것이 있으면 닫기 전 확인을 거친 뒤 이동. */
function edGoTarget(targetId: string): void {
  const e = ed;
  if (!e) return;
  e.pendingJump = targetId;
  requestCloseModal('button');
  // 바로 닫혔으면 edCleanup이 이동을 했다. 확인 줄이 떴으면 [버리기] 뒤 edCleanup이, [계속 고치기]면 취소.
}
/** 변수 탭의 그 변수로 이동 + 그 줄 검은 테두리(§4.8 — V-F4 실기 뒤 Toast · 되돌리기 없음). */
function varJump(id: string): void {
  const v = vmVars.find((x) => x.id === id);
  if (!v) { notify(t('list.libVar'), 'info'); return; }
  // 상세는 변수 탭에서만 열린다(§4.8).
  showTab('variables');
  query = '';
  ($('varSearch') as HTMLInputElement).value = '';
  showVarCol(v);
  focusKey = `v:${v.id}`;
  jumpedId = v.id; // 줄 테두리(다시 그려도 남게 — varRowEl)
  renderVarList();
  const item = gridItems().find((x) => x.dataset.key === focusKey);
  if (item) {
    gridItems().forEach((x) => (x.tabIndex = -1));
    item.tabIndex = 0;
    item.scrollIntoView({ block: 'center' });
    item.focus({ preventScroll: true });
  }
}
/** [→]로 옮겨 간 줄 — 줄 전체 검은 테두리(§4.8 — Toast · 되돌리기 대신). 누르거나 포커스가 그 줄 밖으로 가면 지운다. */
let jumpedId: string | null = null;
function clearJumped(): void {
  if (!jumpedId) return;
  jumpedId = null;
  for (const r of Array.from(document.querySelectorAll('.vf-r.jumped'))) r.classList.toggle('jumped', false);
}
document.addEventListener('pointerdown', () => clearJumped(), true);
document.addEventListener('focusin', (ev) => {
  if (!jumpedId) return;
  const row = (ev.target as HTMLElement | null)?.closest?.<HTMLElement>('.vf-r');
  if (row?.dataset.row !== jumpedId) clearJumped();
});

/* ---------- 무료와 Semantic 컬렉션(§4.9 · F2 · F9 · F10) ---------- */
/** 플러그인 Semantic 컬렉션(F10 — `tier` 2 · `tierWhy.kind` 'owned'). 별칭 비율로 Semantic인 사용자 컬렉션은 아니다. */
const isPluginSemantic = (c: VarCollection | undefined): boolean => !!c && c.tier === 2 && c.tierWhy?.kind === 'owned';
/** 복제가 유료로 잠겼으면 그 사유 — 무료이고 원본이 플러그인 Semantic 컬렉션에 있을 때(F2). */
function dupPaidReason(v: VarRow): string | null {
  return !isPaid && isPluginSemantic(vmCols.find((c) => c.id === v.collectionId)) ? t('paid.semantic') : null;
}
/**
 * 새 변수 팝업의 컬렉션(§4.9 "기본 컬렉션"). 유료는 지금 `currentSel`. 무료는 ① 사이드바에서 직접 고른 컬렉션(아직 있을 때 ·
 * 빈 상태 제외) ② 플러그인 Semantic 컬렉션이 아닌 첫 컬렉션(사이드바 순서) ③ 없으면 undefined(`Variables`를 새로 만듦).
 */
/** 새 변수 컬렉션(V-F2 VF-D23) — 등급과 상관없이 지금 보고 있는(사이드바에서 고른) 컬렉션. 무료 플러그인 Semantic이면 팝업이 F2 잠금.
 *  단 빈 상태(사이드바 없음)의 무료는 다른 컬렉션을 고를 길이 없으므로 플러그인 Semantic이 아닌 첫 컬렉션(사이드바 순서), 없으면
 *  undefined(`Variables`를 새로 만듦) — 옛 F9 ② · ③을 빈 상태에만(§4.6 "빈 상태" · B.16 C1). */
function newVarCollection(): VarCollection | undefined {
  const sel = currentSel();
  const col = sel.kind === 'col' ? vmCols.find((c) => c.id === sel.id) : undefined;
  if (isPaid || varScreen() !== 'empty' || !isPluginSemantic(col)) return col;
  return sidebarCollections(vmCols, vmVars, null, new Set()).map((x) => x.collection).find((c) => !isPluginSemantic(c));
}

/** 표가 온 뒤 할 일(새 변수 · 복제 · 삭제 뒤) — 그 항목으로 포커스 · 상세 열기. pick = 그 컬렉션을 직접 고름으로(새 변수 · 복제 — §4.9 F9).
 *  del = 삭제 뒤(§4.9 "삭제" · B.16 C2 · C3) — 지운 id, 같은 그룹의 다음(없으면 이전) 키. */
let afterTable: { focus?: string; openDetail?: string; del?: { id: string; next: string | null } } | null = null;
/** 삭제 뒤 포커스(§4.9 "삭제" · B.16 C2 · C3) — `revealVar`를 거치지 않는다(검색어 · 고른 컬렉션 · 그룹 거름 그대로).
 *  다음 → 이전 → 오른쪽 첫 항목 → 변수 0개면 빈 상태 [＋ 변수 만들기] → 검색 중이면 검색 칸 → 사이드바의 고른 컬렉션 줄. */
function focusAfterDelete(next: string | null): void {
  if (varScreen() === 'empty') { $('btnVarEmptyCreate').focus(); return; }
  if (activeTab !== 'variables' || cellEd) return;
  const items = gridItems();
  const item = (next && items.find((x) => x.dataset.key === next)) || items[0];
  if (item) {
    items.forEach((x) => (x.tabIndex = -1));
    item.tabIndex = 0;
    focusKey = item.dataset.key ?? null;
    item.scrollIntoView({ block: 'nearest' });
    item.focus({ preventScroll: true });
    return;
  }
  if (query) { ($('varSearch') as HTMLElement).focus(); return; }
  const sel = currentSel();
  if (sel.kind !== 'col') return;
  focusSideKey = sideOpen.has(sel.id) ? `side:all:${sel.id}` : `side:col:${sel.id}`;
  renderSidebar(sel);
}
function runAfterTable(): void {
  if (viewVarsPending) { viewSelVars(); return; } // [변수 보기]를 누른 뒤 온 첫 표(§4.1b)
  const job = afterTable;
  if (!job) return;
  if (job.del) {
    if (vmVars.some((x) => x.id === job.del!.id)) return; // 지운 id가 아직 있는 표 — 다음 표를 기다린다
    afterTable = null;
    focusAfterDelete(job.del.next);
    return;
  }
  if (job.openDetail) {
    const v = vmVars.find((x) => x.id === job.openDetail);
    if (!v) return; // 아직 이 표에 없음 — 다음 표를 기다린다
    afterTable = null;
    revealVar(v);
    openEditor(v, true);
    return;
  }
  if (job.focus) {
    const id = job.focus.startsWith('v:') ? job.focus.slice(2) : null;
    const v = id ? vmVars.find((x) => x.id === id) : undefined;
    if (id && !v) return;
    afterTable = null;
    if (v) revealVar(v);
    else { focusKey = job.focus; renderVarList(); }
    const item = gridItems().find((x) => x.dataset.key === job.focus) ?? gridItems()[0];
    if (item) {
      gridItems().forEach((x) => (x.tabIndex = -1));
      item.tabIndex = 0;
      item.scrollIntoView({ block: 'nearest' });
      item.focus({ preventScroll: true });
    }
  }
}
/** [변수 보기](§4.1b S3-D9) — 표가 아직 없으면 표가 온 뒤 같은 일을 한다. */
let viewVarsPending = false;
/** 변수 탭 표 순서로 ids 가운데 첫 변수 — 컬렉션 순서(orderCollections) · 경로 머리 순서 → 그룹 안 피그마 순서(renderVarList와 같음). */
function firstVarInListOrder(ids: ReadonlySet<string>): VarRow | undefined {
  for (const c of orderCollections(vmCols)) {
    if (!vmVars.some((v) => v.collectionId === c.id && ids.has(v.id))) continue;
    for (const n of flattenPaletteTree(paletteTree(vmCols, vmVars, c.id))) {
      const hit = n.rows.find((v) => ids.has(v.id));
      if (hit) return hit;
    }
  }
  return undefined;
}
/** [변수 보기] — 변수 탭으로 바꾸고, 이 선택(목록 기준)에 직접 연결된 로컬 변수 가운데 목록 순서로 첫 변수를 보이게 · 포커스.
 *  그 컬렉션의 보이는 연결 줄 모두를 color-state-success-subtle → motion-duration-highlight에 걸쳐 원래 바탕으로(배지 없음).
 *  쓰는 변수 결과가 없거나 연결된 로컬 변수가 없으면 탭만 바꾼다. prefers-reduced-motion이면 강조 없이 포커스만. */
function viewSelVars(): void {
  if (!vmTableKnown) { viewVarsPending = true; showTab('variables'); return; }
  viewVarsPending = false;
  const ids = new Set(usageMap ? vmVars.filter((v) => (usageMap!.get(v.id)?.places ?? 0) > 0).map((v) => v.id) : []);
  const first = firstVarInListOrder(ids);
  if (!first) { showTab('variables'); return; }
  grpFilter = null; // [변수 보기]는 늘 "모든 변수"(§4.6 V-F1) — 그 컬렉션의 연결된 줄이 모두 보이고 강조된다
  revealVar(first);
  const items = gridItems();
  const item = items.find((x) => x.dataset.key === `v:${first.id}`);
  if (item) {
    for (const x of items) x.tabIndex = -1;
    item.tabIndex = 0;
    item.scrollIntoView({ block: 'nearest' });
    item.focus({ preventScroll: true });
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const el of items) {
    const k = el.dataset.key;
    if (!k?.startsWith('v:') || !ids.has(k.slice(2))) continue;
    if (vmVars.find((x) => x.id === k.slice(2))?.collectionId !== first.collectionId) continue;
    const row = el.closest<HTMLElement>('.vf-r') ?? el; // 줄 전체(이름 칸 + 값 칸)
    row.classList.remove('hl-flash');
    void row.offsetWidth; // 다시 누르면 처음부터
    row.classList.add('hl-flash');
    row.addEventListener('animationend', () => row.classList.remove('hl-flash'), { once: true });
  }
}
/** 그 변수의 컬렉션을 고른다(§4.6 V-F1 "그 변수를 보이게") — 고른 그룹은 그 변수가 거름 안이면 그대로, 밖이면 "모든 변수". 컬렉션이 바뀌면 VF-P1. */
function showVarCol(v: VarRow, keepGroup = true): void {
  const changed = !(sideSel?.kind === 'col' && sideSel.id === v.collectionId);
  sideSel = { kind: 'col', id: v.collectionId };
  if (changed) { openOnlyCol(v.collectionId); grpFilter = null; }
  if (!keepGroup || !inGroup(v.name, grpFilter)) grpFilter = null;
}
/** 그 변수의 컬렉션 · 그룹을 보이게(검색은 지움). 포커스는 그 줄의 이름 칸. */
function revealVar(v: VarRow): void {
  if (activeTab !== 'variables') showTab('variables');
  query = '';
  ($('varSearch') as HTMLInputElement).value = '';
  showVarCol(v);
  focusKey = `v:${v.id}`;
  renderVarList();
}

/* ---------- 새 변수(§4.9) ---------- */
function openNewVar(opener: HTMLElement | null): void {
  // 컬렉션: 유료는 사이드바에서 고른 컬렉션, 무료는 F9 기본 컬렉션(§4.9).
  const col = newVarCollection();
  // 타입 기본값: 지금 보이는 첫 그룹의 첫 변수 타입, 그룹이 없으면 숫자.
  const first = paletteGroups(vmCols, vmVars, col?.id ?? null, '')[0]?.rows[0];
  const type: VarRow['type'] = first?.type ?? 'FLOAT';
  const v: VarRow = { id: '__new', name: '', collectionId: col?.id ?? '__new', type, values: {}, scopes: [], description: '' } as VarRow;
  const label = col ? `${tierBadge(col)} ${col.name}` : t('newVar.newCollection');
  // F2 — 무료이고 그 컬렉션이 플러그인 Semantic 컬렉션이면(무료는 사이드바에서 직접 고른 때뿐) 알림 줄 + [만들기] 유료 잠금.
  openEditor(v, true, { collectionId: col?.id, label, opener, paidLocked: !isPaid && isPluginSemantic(col) });
}
/** [만들기] — 이름 · 기본 모드 값 필수, 다른 모드는 비우면 기본 모드 값(플러그인 쪽). */
function edCreate(e: Editor): void {
  const c = e.create!;
  if (c.reqId) return;
  const n = normalizeVarName(e.nameText);
  const ne = nameError(e.nameText, e.v, vmVars);
  const col = vmCols.find((x) => x.id === c.collectionId);
  const defMode = col ? col.defaultModeId ?? col.modes[0]?.modeId : '*';
  const values: Record<string, EditValue> = {};
  let firstErr: HTMLElement | null = ne ? e.nameInput : null;
  for (const f of e.fields) {
    const d = edDraft(f, e.v.type);
    if (d.err && !firstErr) firstErr = f.ctl;
    if (d.value && d.changed) values[col ? f.modeId : '*'] = d.value;
  }
  if (!values[defMode ?? '*'] && !firstErr) {
    const f = e.fields.find((x) => x.modeId === defMode) ?? e.fields[0];
    if (f) { f.needValue = true; f.touched = true; firstErr = f.ctl; }
  }
  if (firstErr) { e.event = { text: t('edit.checkInput'), err: true }; edChrome(); firstErr.focus(); return; }
  const lock = writeLockReason();
  if (lock) { e.event = { text: lock, err: false }; edChrome(); return; }
  const scopes = scopesForNew(n, e.v.type);
  c.reqId = ++bindReqSeq;
  send({ type: 'CREATE_VARIABLE', reqId: c.reqId, ...(c.collectionId ? { collectionId: c.collectionId } : {}), name: n, varType: e.v.type, values, ...(scopes ? { scopes } : {}) });
  e.event = { text: t('newVar.creating'), err: false };
  edChrome();
}
function onVariableCreated(msg: Extract<CodeToUi, { type: 'VARIABLE_CREATED' }>): void {
  const e = ed;
  if (!e?.create || e.create.reqId !== msg.reqId) return;
  afterTable = { focus: `v:${msg.id}` };
  e.create.opener = null;
  closeModal();
  notify(t('newVar.created'), 'success');
}

/* ---------- 복제 · 삭제(§4.9) ---------- */
let dupReq = 0;
function duplicateVar(v: VarRow): void {
  const paid = dupPaidReason(v);
  if (paid) { notify(paid, 'warning', { action: { label: t('status.paidAction'), run: goToLicense } }); return; }
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  dupReq = ++bindReqSeq;
  send({ type: 'DUPLICATE_VARIABLE', reqId: dupReq, id: v.id });
}
function onVariableDuplicated(msg: Extract<CodeToUi, { type: 'VARIABLE_DUPLICATED' }>): void {
  if (msg.reqId !== dupReq) return;
  afterTable = { openDetail: msg.newId }; // 만든 뒤 상세를 열고 이름 칸에 포커스
}
let delReq = 0;
function confirmDeleteVar(v: VarRow, el: HTMLElement): void {
  const lock = writeLockReason();
  if (lock) { notify(lock, 'warning'); return; }
  // {m} — 이 변수를 가리키는 로컬 변수(모든 모드의 별칭 대상).
  const m = vmVars.filter((x) => x.id !== v.id && Object.values(x.values).some((c) => c?.kind === 'alias' && c.aliasId === v.id)).length;
  // 지운 뒤 포커스 — 같은 그룹의 다음 항목, 없으면 이전, 그것도 없으면 오른쪽 첫 항목(focusAfterDelete — B.16 C2 · C3).
  const cut = v.name.lastIndexOf('/');
  const gKey = `${v.collectionId}|${cut < 0 ? '' : v.name.slice(0, cut)}`;
  const items = gridItems().filter((x) => x.dataset.key?.startsWith('v:')); // 줄마다 이름 칸 하나(V-F1 표)
  const i = items.findIndex((x) => x.dataset.id === v.id);
  const sameGroup = (x: HTMLElement | undefined): boolean => {
    const id = x?.dataset.id;
    const o = id ? vmVars.find((y) => y.id === id) : undefined;
    if (!o) return false;
    const c2 = o.name.lastIndexOf('/');
    return `${o.collectionId}|${c2 < 0 ? '' : o.name.slice(0, c2)}` === gKey;
  };
  const next = sameGroup(items[i + 1]) ? items[i + 1] : sameGroup(items[i - 1]) ? items[i - 1] : null;
  const after = next?.dataset.key ?? null;
  const title = document.createElement('span');
  title.textContent = t('del.title', { name: v.name });
  const body = document.createElement('div');
  if (m) { const p = document.createElement('p'); p.textContent = t('del.aliases', { m }); body.appendChild(p); }
  const p2 = document.createElement('p');
  p2.textContent = t('del.layers');
  body.appendChild(p2);
  const cancel = modalButton(t('common.cancel'), () => closeModal());
  const del = modalButton(t('del.confirm'), () => {
    delReq = ++bindReqSeq;
    afterTable = { del: { id: v.id, next: after } };
    send({ type: 'DELETE_VARIABLE', reqId: delReq, id: v.id });
    closeModal();
  });
  del.classList.add('danger', 'ds-btn--danger');
  openModal(title, body, [cancel, del], () => el, undefined, { focus: cancel });
}
function onVariableDeleted(msg: Extract<CodeToUi, { type: 'VARIABLE_DELETED' }>): void {
  if (msg.reqId !== delReq) return;
  notify(t('del.done'), 'success');
}
/** 새 변수 · 복제 · 삭제 · 클릭 연결의 ERROR(§4.9) — code로 문구를 정한다. */
function onVarOpError(msg: Extract<CodeToUi, { type: 'ERROR' }>): boolean {
  const e = ed;
  if (msg.op === 'CREATE_VARIABLE' && e?.create && e.create.reqId === msg.reqId) {
    e.create.reqId = null;
    if (msg.code === 'name') { e.nameFigmaErr = msg.message; e.event = { text: t('edit.nameRejected'), err: true, tip: msg.message }; edChrome(); e.nameInput.focus(); }
    else if (msg.code === 'paid') { e.create.paidLocked = true; edChrome(); edPaidPing(e); } // 플러그인도 막음(F2) — 팝업 안 사유 줄 + [라이선스 →]
    else { e.event = { text: t('newVar.failed'), err: true, tip: msg.message }; edChrome(); }
    return true;
  }
  if (msg.op === 'DUPLICATE_VARIABLE' && msg.reqId === dupReq) {
    if (msg.code === 'paid') notify(t('paid.semantic'), 'warning', { action: { label: t('status.paidAction'), run: goToLicense } });
    else notify(msg.code === 'deleted' ? t('edit.deleted') : t('newVar.dupFailed'), 'error', { tip: msg.message });
    return true;
  }
  if (msg.op === 'DELETE_VARIABLE' && msg.reqId === delReq) {
    afterTable = null;
    notify(msg.code === 'deleted' ? t('edit.deleted') : t('del.failed'), 'error', { tip: msg.message });
    return true;
  }
  if (msg.op === 'APPLY_VARIABLE' && msg.reqId === applyVarReq) {
    notify(msg.code === 'deleted' ? t('edit.deleted') : t('apply.failed'), 'error', { tip: msg.message });
    return true;
  }
  return false;
}

/* ---------- 별칭 고르개 — 바깥 누름 · 배경 누름 · focusout(§4.8) ---------- */
document.addEventListener('pointerdown', (ev) => {
  const e = ed;
  if (!e?.picker) return;
  const f = e.fields.find((x) => x.modeId === e.picker!.modeId);
  const tg = ev.target as Node;
  if (!f || f.dd.contains(tg)) return;
  // 배경을 누르면 고르개만 닫고 팝업은 그대로. 다른 곳은 고르개만 닫고 포커스는 누른 곳.
  if ((tg as HTMLElement).classList?.contains('modal-backdrop')) { ev.stopPropagation(); ev.preventDefault(); }
  edClosePicker(false);
}, true);
document.addEventListener('focusout', (ev) => {
  const e = ed;
  if (!e?.picker) return;
  const f = e.fields.find((x) => x.modeId === e.picker!.modeId);
  const to = (ev as FocusEvent).relatedTarget as Node | null;
  if (!f || !to || !f.dd.contains(ev.target as Node)) return;
  if (!f.dd.contains(to)) edClosePicker(false);
});

/* ---------- 계층 팝업 · 내보내기 팝업(⋯) ---------- */
function openPopupFrom(storeId: string, title: string, returnFocus: HTMLElement | (() => HTMLElement | null | undefined), footMove?: HTMLElement): void {
  const content = $(storeId);
  const body = document.createElement('div');
  body.appendChild(content);
  content.hidden = false;
  // footMove(B.117 VM-D8) — 본문 버튼을 아래 줄 맨 오른쪽으로 옮기고, 닫을 때 몸체를 #popupStore로 돌리기 전에 제자리로 돌려놓는다.
  const home = footMove ? { parent: footMove.parentElement, next: footMove.nextSibling } : null;
  // [닫기]는 보조 — 팝업의 주 버튼은 [내보내기] 하나(ia-v4 §4.3a-2 "팝업의 주 버튼은 하나" — C-D14 따름 원칙).
  const foot: HTMLElement[] = [modalButton(t('common.close'), closeModal)];
  if (footMove) foot.push(footMove);
  openModal(title, body, foot, returnFocus, () => {
    if (footMove && home?.parent) home.parent.insertBefore(footMove, home.next);
    // 팝업을 닫으면 오류 상자를 지운다 — 다시 열면 상자 없이 [내보내기]가 주 버튼(§4.3a-2 "상자가 사라지는 때" ③).
    for (const st of Array.from(content.querySelectorAll<HTMLElement>('.status'))) {
      if (st.querySelector('.ux.danger')) setStatus(st.id, '', '');
    }
    releasePrimaries(content);
    content.hidden = true;
    $('popupStore').appendChild(content); // 팝업이 지워지기 전에 원래 자리로
  });
}
function openExportPopup(returnFocus: HTMLElement | (() => HTMLElement | null | undefined)): void {
  openPopupFrom('exportPopBody', t('export.title'), returnFocus, $('btnExport')); // B.117 VM-D8 — [닫기][내보내기] 아래 줄
}
/* ---------- 리스너 ---------- */
// 하단 [＋ 변수 만들기](V-F2 VF-D17) — 고른 컬렉션에 새 변수(지금 새 변수와 같음). 잠그지 않는다(§4.9 F2 — 잠금은 팝업이).
$('btnCreateVar').addEventListener('click', () => openNewVar($('btnCreateVar')));
$('btnVarEmptyCreate').addEventListener('click', () => openNewVar($('btnVarEmptyCreate'))); // 빈 상태 새 변수 입구 — 잠그지 않음(§4.6 "빈 상태" · B.16 C1)
// 변수 탭 머리 줄 [내보내기](B.119 EX-D1–EX-D3 — 탭 줄에서 옮김). 닫을 때 빈 상태가 됐으면 빈 상태 [＋ 변수 만들기]로(openUnused와 같음).
$('btnHeadExport').addEventListener('click', () => openExportPopup(() => (varScreen() === 'empty' ? $('btnVarEmptyCreate') : $('btnHeadExport'))));
// 안 쓰는 변수 찾기(docs/unused-vars.md) — 파일 전체, 무료. 쓰기 잠금은 WAIT_LINK_IDS(setWait)가 건다.
$('btnVarUnused').addEventListener('click', () => openUnused($('btnVarUnused')));
// JSON 가져오기(docs/json-import.md) — 들여오기는 무료(JI-D1). 쓰기 잠금은 WAIT_LINK_IDS(setWait)가 건다.
$('btnHeadImport').addEventListener('click', () => openImport($('btnHeadImport')));
$('btnVarEmptyImport').addEventListener('click', () => openImport($('btnVarEmptyImport')));
$('varSearch').addEventListener('input', () => { query = ($('varSearch') as HTMLInputElement).value; renderVarList(); });
$('varSearch').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); clearSearch(); } });
$('btnSearchClear').addEventListener('click', () => clearSearch(true));
watchVarTreeSize(); // 열 폭 — 목록 폭이 바뀌면(창 크기 · 세로 스크롤 막대) 다시(§4.6 V-F1)
/* =====================================================================
   레이어 › 연결(IA v3 §4.6)
   ===================================================================== */
/** 준비 상태가 바뀐 뒤 연결 화면을 맞춘다 — 연결할 변수가 없으면 "텍스트 스타일만" 모습(§4.2). */
function renderBindPrereq(): void {
  // 시작 직후 updateGates가 목록 상태보다 먼저 부를 수 있다 — 그때는 건너뛰고 첫 선택 상태에서 그린다.
  if (!curSel) return;
  renderBindChrome();
}
/** ② 판정용 — 로컬 변수가 없고 선택이 300개 이하일 때만 라이브러리 사용을 읽는다. */
function readLayerLibUse(): void {
  // 연결할 변수가 없고 로컬 변수도 0개일 때만 필요하다(② 판정).
  if (!prereqKnown || prereqLocalVars > 0 || !curSel.count || curSel.scanned > BIG_SELECTION || layerLibUse !== null || layerLibReq) return;
  layerLibReq = ++bindReqSeq;
  send({ type: 'SCAN_USAGE', reqId: layerLibReq, nodeIds: curSel.ids });
}

/** 연결 화면에 들어옴 · 다른 탭에서 돌아옴 · 창에 다시 들어옴 · 펼칠 때(§4.2 · §7) — 한 함수.
 *  결과 있음: 최소화 중 결과 → 이 화면의 선택 → 떠난 적이 있으면 조용히 다시 찾기(끈 스위치 이어받음).
 *  결과 없음: 찾는 중이 아니면 조용히 찾는다(300개 규칙 · 끝까지 읽은 기준은 규칙 없이 · 쓰기 중이면 미룸) — 막히면 "큰 선택" 모습. */
function bindOnReturn(): void {
  if (bindLinking) return; // 연결 중의 복귀는 아무것도 하지 않는다 — 끝난 뒤 1번(§4.2)
  if (activeTab !== 'select' || selSub !== 'bind') return;
  if (!bindPreviewed || selFindFor !== baseKey() || tsFailedHere()) {
    if (bindFinding || selFindInFlight || bindVarPending) return; // 한 번에 하나(§7)
    if (tsFailedHere()) bindPreviewMini = false; // 다시 찾으므로 최소화 중 결과 표시를 지운다 — 다음 복귀를 건너뛰지 않게(B.73)
    readSelFind(true);
    return;
  }
  if (bindPreviewMini) { bindPreviewMini = false; return; }
  if (bindHereSel) { bindHereSel = false; return; }
  if (!bindLeftSince) return;
  bindLeftSince = false;
  if (baseline ? bigUnread() : curSel.scanned > BIG_SELECTION) return; // 300개 규칙 — 자동으로 읽지 않는다(끝까지 읽은 기준은 건너뜀 R9-D1)
  runBindPreview(true);
}
document.documentElement.addEventListener('pointerleave', () => { if (bindPreviewed) bindLeftSince = true; });
window.addEventListener('blur', () => { if (bindPreviewed) bindLeftSince = true; });

/** 찾기·연결이 실행 중인가. 연결 쪽은 bindLinking(§4.6 "연결 중의 다른 일"). */

/* =====================================================================
   선택 탭 첫 화면(IA v4 §4.1) — 머리 줄 · 상태표 · 카드 1(변수 없는 값) · 카드 2(쓰는 변수) · 카드 3(삭제된 변수)
   ===================================================================== */
/** 카드 1 숫자가 가리키는 기준(id를 이은 글) — 다르면 "읽는 중". */
let selFindFor: string | null = null;
/** 자동 찾기를 보냈고 응답을 기다린다. */
let selFindInFlight = false;
/** 사용자 [읽기]로 보낸 첫 화면 찾기의 기준(R9-D1 — 끝까지 끝나면 읽은 기준). */
let selFindUserBase: string | null = null;
/** 쓰기 작업 중이라 미룬 자동 찾기(§7). */
let selFindDeferred = false;
/** 작업 직후 다시 읽기 뒤 카드 1 찾기를 아직 보내지 못함(ia-v4 §4.1 B.64) — 찾기를 실제로 보낼 때 지운다.
 *  연결 화면에서 결과가 있을 때의 복귀 찾기(`bindOnReturn` → `runBindPreview(true)`)는 지우지 않는다(R1-2). */
let selFindStale = false;
/** S-5 S5-D3 작업 직후 표시 — `readScreen('work')`가 세우고 다음 찾기(`runBindPreview` — 조용하든 사용자 찾기든)를 보낼 때 지운다(한 번만). `selFindStale`(카드 1 다시 찾기용)과 따로(ia-v4 §4.1 "S-5 작업 직후 알림"). */
let workFindPending = false;
/** S-5 S5-D3 작업 직후 찾기 표시 — 작업 직후로 친 조용한 찾기를 보낼 때 세우고, 지금 찾기의 응답(결과 · 실패 · 취소) · `setBaseline`에서 지운다. 서 있는 동안 받은 결과는 "후보가 바뀌었어요"를 내지 않는다. */
let workFindReq = false;
/** 카드 1 "찾는 중"(ia-v4 §4.1 B.64 · R1-1 · R2-3) — 찾기가 나가 있음, 또는 기억이 있는 찾기가 다른 작업 때문에 미뤄짐.
 *  첫 화면이 카드 1 찾기 결과를 쓸지 보는 곳(`findReady` · `findHere` · `findArrived`)이 이것을 쓴다. */
const findPending = (): boolean => selFindInFlight || (selFindStale && selFindDeferred);
/** 선택 탭 첫 화면 · 연결 화면 다시 그리기(`readSelFind`의 미룸 갈래와 같은 갈래). */
function selRedraw(): void {
  if (selSub === 'bind') renderBindChrome();
  else renderSelHome();
}
/** 카드 2 펼침(세션 동안 기억). */
let unbindReq = 0;
/** 연결 풀기를 보낸 기준 — 결과로 바로 고치기는 같은 기준일 때만. */
let unbindBase: string | null = null;

const baseKey = (): string => (baseline ? baseline.ids.join(',') : '');
/** 기준 이름 — "{첫 이름}" / "{첫 이름} 외 {k}개". */
function baseLabel(): string {
  const b = baseline ?? curSel;
  if (!b.count) return '';
  const first = b.name || t('sel.unnamed');
  return b.count === 1 ? first : t('v4.selMany', { name: first, k: b.count - 1 });
}
/** 사용 수를 읽어야 하는 화면이 보이는가(변수 탭 · 선택 탭). */
function usageVisible(): boolean {
  return vmOpen || activeTab === 'select';
}
/** 선택 탭 데이터 읽기(§7) — 찾기 + 쓰는 변수 · 삭제된 변수. */
function readSelData(why: ReadWhy, find = true, usageWhy: 'work' | 'quiet' = why === 'work' ? 'work' : 'quiet'): void {
  if (!baseline) return;
  requestManagerUsage(usageWhy);
  if (find) readSelFind(why === 'work' || why === 'reentry' || selFindDeferred || selFindStale || selFindFor !== baseKey() || tsFailedHere()); // 텍스트 스타일 실패면 다시(B.73)
  // 만들기 카드(§4.1 "읽기") — 카드 1 찾기와 같은 때. 추출 · 미리보기가 실패한 카드 자리면 들어올 때마다 다시(F-D4).
  if (why === 'work' || why === 'reentry' || why === 'expand' || mcDeferred || mcStale || mcFor !== baseKey() || mcFailedFor === baseKey()) mcRead();
}
/** 카드 1 자동 찾기 — 조용한 읽기, 300개 규칙, 쓰기 중이면 미룬다, 한 번에 하나(§2.6 · §7). */
function readSelFind(force = true, user = false): void {
  if (!baseline || isMini || activeTab !== 'select') return;
  if (selFindDeferUserFor === baseKey()) user = true; // 미룬 사용자 읽기 — 300개 규칙 없이(끝나면 읽은 기준)
  if (!force && !user && selFindFor === baseKey()) return;
  if (!user && bigUnread()) { selRedraw(); return; } // 연결 화면이면 "큰 선택" 모습으로
  // 지금 기준의 사용자 찾기가 나가 있으면 조용한 찾기는 미룬다 — 두 응답 뒤(작업이 끼었으면 bindFindSettle이 보냄, §4.2 "작업 뒤" · B.16 A3)
  if (!user && userFindOut()) { selFindDeferred = true; if (selFindStale) selRedraw(); return; }
  if (bindLinking || opBusy() || wizardRunning) {
    selFindDeferred = true;
    if (user) { selFindDeferUserFor = baseKey(); selRedraw(); } // 미룬 동안은 읽는 중 모습
    else if (selFindStale) selRedraw(); // 기억이 있는 미룸도 읽는 중(B.64 R5-3 — 펼칠 때 최소화 전 화면이 남지 않게)
    return;
  }
  selFindDeferred = false;
  selFindStale = false;
  selFindDeferUserFor = null;
  selFindInFlight = true;
  selFindUserBase = user ? baseKey() : null;
  if (user) runBindPreview(); else runBindPreview(true);
  renderSelHome();
}

/** 사용자 찾기 공용 길 — 카드 · 목록 자리의 [읽기] · [다시 읽기], 알림의 [다시 읽기], 찾기 실패 [다시 시도].
 *  맨 앞에서 취소 · 실패 기준을 지운다(다른 작업 중이라 미루더라도 — §2.6 · §4.1 4′ · §4.2 "끝나는 때"). */
function userFind(): void {
  userFindFrom = activeTab === 'select' && selSub === 'bind' ? 'bind' : 'home'; // 실패 [보기] 도착 — 누른 때 화면(미뤄져도 · §2.6 · B.16 E6)
  clearFindEnd();
  send({ type: 'FONT_WAIT_RESET' }); // 글꼴 시간 초과 기억 지움 — 인터넷을 켠 뒤 [Read again]이 글꼴을 다시 기다린다(ia-v4 §4.1 "오프라인 읽기" ④)
  bindOffMem = null; // 사용자 찾기 — 모두 켬(끈 줄 기억 지움, 미뤄져도 누르는 순간 — B.16 A1)
  // 텍스트 스타일 실패 기억 — 보내거나 미룰 수 있을 때만 누르는 순간 지운다(readSelFind 가드와 같은 조건 — B.73).
  if (baseline && !isMini && activeTab === 'select') dropTsFailed();
  readSelFind(true, true);
}
/** 사용자 찾기를 누른 화면 — 연결 화면이면 'bind', 그 밖은 선택 탭 첫 화면(B.16 E6). 보낼 때 그 찾기의 [보기]로 옮긴다(`opSent`). */
let userFindFrom: 'bind' | 'home' = 'bind';
/** 연결 화면에서 누른 사용자 찾기(목록 자리 [읽기] · [다시 읽기] · 찾기 실패 [다시 시도] — B.16 D3 · §4.2 "포커스").
 *  바로 나가면 오류 상자를 걷고 진행 띠 [취소]로. 미뤄졌거나 연결 화면이 아니면 지금처럼. */
function bindUserFind(): void {
  const before = bindLatest;
  userFind();
  if (activeTab !== 'select' || selSub !== 'bind' || bindLatest === before || !bindFinding) return;
  setStatus('applyStatus', '', ''); // 찾기 실패 "다시 읽는 동안" — 오류 상자를 걷는다
  const cancel = $('btnApplyCancel');
  if (!goneEl(cancel) && $('applyProgress').style.display !== 'none') cancel.focus({ preventScroll: true });
}
/** 작업이 끝날 때마다(쓰기든 아니든) 미룬 사용자 읽기를 확인해 보낸다. */
function flushDeferredUserRead(): void {
  if (!baseline || opBusy() || bindLinking || wizardRunning) return;
  if (selFindDeferUserFor === baseKey()) readSelFind(true, true);
  if (mcDeferUserFor === baseKey()) mcRead(true);
  // B.77 — 만들기 · 이름 정리 화면의 미룬 다시 읽기(쓰기가 아닌 작업으로 미뤘을 때 — 쓰기면 작업 직후 다시 읽기가 먼저 보냄).
  if (!isMini && activeTab === 'select') {
    if (selSub === 'make' && !mkResults && !mkRunning && !mkReading && (mkScreenStale || mkFor !== baseKey() || (isPaid && mkTsFor !== baseKey() && !mkTsReading))) readMake(); // 후보만 다른 기준으로 남음도(B.101 검토 5회차 ①)
    if (selSub === 'rename' && !renameReading && (renameStale || renameFor !== baseKey())) readRename();
  }
  // 작업 끝 미룸 풀기 규칙(ia-v4 §4.1 B.64 "미룸" — B.16 ①). 선택 탭 · 최소화 아님일 때만, 미룸을 조건 없이 내보내지 않는다(R11-D2).
  if (isMini || activeTab !== 'select') return;
  // 카드 1: (기억 또는 기준 바뀜) + 취소 · 실패 아님 → 보냄. 취소 · 실패 → 미룸만 지움(기억은 남김 — 뒤에 누른 [취소] · 난 실패가 이긴다).
  // 기준 바뀜 = 찾기 결과도, 나가 있는 찾기도 지금 기준이 아님. 그 밖(결과 또는 나가 있는 찾기가 지금 기준 · 기억 없음)은
  // 보내지 않고 미룸을 지운다 — 그 결과가 곧 오거나 이미 왔다(쓰기였다면 기억이 서서 위에서 보냄 — R3-1).
  // readScreen이 아니므로 취소 · 실패 기준(clearFindEnd)은 지우지 않는다.
  if (selFindDeferred) {
    const outHere = (bindVarPending || bindTsPending) && !!bindPreviewSel && bindPreviewSel.join(',') === baseKey();
    if (findCancelledHere() || findFailedHere()) { selFindDeferred = false; selRedraw(); }
    else if (selFindStale || tsFailedHere() || (selFindFor !== baseKey() && !outHere)) readSelFind(true); // 텍스트 스타일 실패 기억도 보냄(B.73)
    else selFindDeferred = false;
  }
  // 만들기 카드: 기억(B.16 ② 작업 뒤 다시 추출) · 기준 바뀜 · 추출 · 미리보기 실패(F-D4 재시도) → 보냄. 그 밖에는 미룸을 지우지 않는다.
  if (mcDeferred && (mcStale || mcFor !== baseKey() || mcFailedFor === baseKey())) mcRead();
}

/** S-5 실패 · 늦음 카드의 [다시 읽기] — 쓰는 변수 읽기를 다시 보내고, 진행 중이거나 미뤄진 찾기 · 만들기 카드 읽기는 그대로 둔다(실패한 것 · 지금 기준이 아닌 것만 — F-D6, ia-v4 §4.1 "S-5 로컬 변수 0개"). */
function usageRetry(): void {
  requestManagerUsage('user');
  if (!baseline) return;
  const base = baseKey();
  const free = !opBusy() && !bindLinking && !wizardRunning; // 다른 작업이 끝났는데 미룸 표시만 남은 경우는 다시 보낸다
  const findBusy = bindFinding || selFindInFlight || bindVarPending || (!free && (selFindDeferUserFor === base || selFindDeferred));
  if (!findBusy && (selFindFor !== base || findFailedHere() || findCancelledHere())) userFind();
  const mcBusy = mcInFlight || (!free && (mcDeferred || mcDeferUserFor === base));
  if (!mcBusy && (mcFor !== base || mcFailedFor === base)) mcRead(true);
  renderSelHome();
}

/** 카드 한 장. */
function selCard(opts: { title: string; subs?: (string | Node)[]; cls?: string; actions?: HTMLElement[] }): HTMLElement {
  const d = document.createElement('div');
  d.className = `sel-card${opts.cls ? ' ' + opts.cls : ''}`;
  const g = document.createElement('div');
  g.className = 'grow';
  const tt = document.createElement('div');
  tt.className = 't';
  tt.textContent = opts.title;
  g.appendChild(tt);
  for (const sub of opts.subs ?? []) {
    const sd = document.createElement('div');
    sd.className = 's';
    sd.append(sub);
    g.appendChild(sd);
  }
  d.appendChild(g);
  if (opts.actions?.length) {
    const a = document.createElement('div');
    a.className = 'acts';
    a.append(...opts.actions);
    d.appendChild(a);
  }
  return d;
}
function selBtn(label: string, onClick: (b: HTMLButtonElement) => void, primary = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  if (primary) b.className = 'primary ds-btn--primary';
  b.addEventListener('click', () => { if (!isLocked(b)) onClick(b); });
  return b;
}
function selLink(label: string, onClick: (b: HTMLButtonElement) => void): HTMLButtonElement {
  const b = selBtn(label, onClick);
  b.className = 'link link-btn ds-btn--link';
  return b;
}
const kindLabel = (k: SelKind): string => KIND_HEAD[k];

/* ---------- 선택 없이 되는 길(ia-v4 §2.20 NS-D2 · NS-D2b · NS-D4 — B.146) ---------- */
/** 변수 탭 화면이 정해지면(목록을 받은 뒤) 열 팝업 — 다른 탭으로 가면 지운다(NS-D4). */
let nsPending: 'create' | 'import' | null = null;
/** 링크 줄 "No selection? Create variable · Import JSON · Brand palette". inVars = 변수 탭 빈 상태(그 자리에서 바로 엶 · 가운데). */
function nsLinks(inVars: boolean): HTMLElement {
  const line = document.createElement('div');
  line.className = inVars ? 'ns-links is-center' : 'ns-links';
  const lab = document.createElement('span');
  lab.textContent = t('v4.noSelStart');
  line.appendChild(lab);
  const items: [string, string, (b: HTMLButtonElement) => void][] = [
    ['nsCreate', 'list.createVar', (b) => (inVars ? openNewVar(b) : nsGoVars('create'))],
    ['nsImport', 'import.emptyBtn', (b) => (inVars ? openImport(b) : nsGoVars('import'))],
    ['nsPalette', 'tools.palette', () => goTool('palette')],
  ];
  items.forEach(([k, key, run], i) => {
    if (i) { const dot = document.createElement('span'); dot.textContent = '·'; dot.setAttribute('aria-hidden', 'true'); line.appendChild(dot); }
    const b = selLink(t(key), run);
    b.dataset.k = k;
    if (k === 'nsImport') setWait(b, writeLockReason()); // 만든 자리에서 지금 쓰기 잠금(NS-D2)
    line.appendChild(b);
  });
  return line;
}
/** 선택 탭 · 다크 화면에서 — 변수 탭으로 가서 화면이 정해지면 팝업(NS-D4). Import는 쓰기 중이면 탭을 바꾸지 않는다. */
function nsGoVars(kind: 'create' | 'import'): void {
  if (kind === 'import') { const lock = writeLockReason(); if (lock) { notify(lock, 'warning'); return; } }
  nsPending = kind;
  showTab('variables');
  nsFlush();
}
/** 미룬 팝업 — 변수 탭이고 화면이 정해졌을 때만(목록 받기 뒤). */
function nsFlush(): void {
  if (!nsPending) return;
  if (activeTab !== 'variables') { nsPending = null; return; }
  const scr = varScreen();
  if (scr === 'loading') return;
  const kind = nsPending;
  nsPending = null;
  if (kind === 'create') openNewVar(null);
  else openImport(scr === 'empty' ? $('btnVarEmptyImport') : $('btnHeadImport'));
}

/* ---------- 만들기 카드(IA v4 §4.1 "만들기 카드" — 상태 6 · 무료 규칙 F3) ----------
   추출 · 미리보기는 만들기 화면 상태(mkTokens · mkFor)와 따로 둔다 — 카드는 기본으로 켜지는 토큰만 쓰고,
   만들기 화면의 스위치 · 탭 · 실행 상태와 섞이지 않게(두 화면이 서로의 reqId 응답을 받지 않는다). */
/** 추출 결과(색 이름 정리 · 같은 이름 합치기 뒤, 만들기 화면 종류만). */
let mcTokens: DraftToken[] = [];
/** mcTokens의 기준 · 미리보기가 끝난 기준(같으면 줄 상태 · g · r을 안다). */
let mcFor: string | null = null;
let mcPrevFor: string | null = null;
let mcStates: Record<string, TokenState> = {};
/** 카드 미리보기의 새로 만듦 수(유료 첫 칸 [{n}개 만들고 {p}곳 연결 →]의 n — §2.9). */
let mcG = 0;
let mcExtractReq = 0;
let mcPreviewReq = 0;
/** 추출 · 미리보기를 기다린다(조용한 읽기 — OPS 밖, 진행 테두리 없음). */
let mcInFlight = false;
let mcSendBase = '';
/** 쓰기 중이라 미룬 카드 읽기(§7). */
let mcDeferred = false;
/** 작업 직후 다시 읽기 뒤 만들기 카드 추출을 아직 보내지 못함(ia-v4 §4.1 "작업 뒤 다시 추출" — B.16 ②, 카드 1 `selFindStale`과 같은 규칙).
 *  `readScreen('work')`에서 세우고 `mcRead`가 EXTRACT를 실제로 보낼 때 지운다. */
let mcStale = false;
/** 만들기 카드 읽는 중 — 추출 · 미리보기가 나가 있음, 또는 기억이 있는 추출이 다른 작업 때문에 미뤄짐(B.16 ②). */
const mcPending = (): boolean => mcInFlight || (mcStale && mcDeferred);
/** 미룬 카드 읽기가 사용자가 누른 읽기였던 기준 — 큰 선택(300개 넘음)에서 [읽기]가 찾기(APPLY)와 함께 나가 미뤄져도
 *  찾기가 끝난 뒤 사용자 읽기로 다시 보낸다(자동 읽기 규칙에 막혀 "선택을 읽는 중…"에 멈추지 않게). 보내면 지운다. */
let mcDeferUserFor: string | null = null;
/** 추출 · 미리보기가 ERROR로 끝난 기준 — 카드 자리만 찾기 실패 모습(F-D3). 성공하면 지운다. */
let mcFailedFor: string | null = null;
/** 마지막으로 미리보기를 보낸 토큰 집합(이름 · 값)과, 그 응답을 받은 집합 — 지금 보여 줄 집합과 다르면 다시 보낸다(§4.1 "만들기 카드 — 상태 5"). */
let mcSendSig = '';
let mcPrevSig = '';
const mcOwned = new Set<number>();
const mcNextReq = (): number => { const id = ++bindReqSeq; mcOwned.add(id); return id; };
/** 고른 토큰 — 만들기 화면 Global 탭의 기본으로 켜지는 것(글자 종류 제외 — §4.3 "기본"). */
const mcPicked = (): DraftToken[] => mcTokens.filter((tk) => { const k = mkKind(tk); return !!k && k !== 'text'; });
/** 지금 직접 쓰는 라이브러리 변수(마지막으로 받은 쓰는 변수 결과에서 자리 수 > 0). 결과가 없으면 빈 목록. */
const libDirectNow = (): LibraryVar[] => (usageMap ? libVars.filter((l) => (usageMap!.get(l.id)?.places ?? 0) > 0) : []);
/** 라이브러리와 같은 값 거르기(§4.1 "만들기 카드 — 상태 5") — 직접 쓰는 라이브러리 변수가 1개 이상일 때만. 아니면 null(거르지 않음 · freeBy도 보지 않음). */
function mcLibSplit(): LibSameSplit<DraftToken> | null {
  const libs = libDirectNow();
  return libs.length ? libSameSplit(mcPicked(), libs) : null;
}
/** 지금 보여 줄 토큰 — 거르면 남은 값, 아니면 고른 토큰(값 줄 · g · k · 미리보기 · 만들기가 이 집합으로). 쓰는 변수 결과가 와 있으면 라이브러리 목록이
    비어도 빈 자리 0인 토큰(색 스타일만 붙은 칠 등)은 뺀다 — 만들기 화면 처음 모습(`mkRecalcOffByLib`)과 같은 판정(§2.9 SC-D42). */
const mcShown = (): DraftToken[] => mcLibSplit()?.left ?? (baseline && usageMap ? libSameSplit(mcPicked(), []).left : mcPicked());
/** 토큰 집합의 표시(이름 · 값 · 투명도) — 미리보기를 다시 보낼지 견준다. */
/** 라이브러리 같은 값 묶음까지 — 보내는 쓰임이 그 묶음을 뺀 것이라(SC-D46) 라이브러리 목록 · 스코프가 바뀌면 다시 보낸다. */
const mcSigOf = (toks: readonly DraftToken[]): string => { const libs = libDirectNow(); return JSON.stringify(toks.map((tk) => [tk.name, tk.value, tk.alpha ?? 1, libs.length ? libSameGroups(tk, libs) : []])); };
/** 추출 중인가(같은 기준 다시 읽기 포함) — 미리보기를 기다리는 동안은 아니다. */
const mcExtracting = (): boolean => mcInFlight && mcPreviewReq === 0;
/** 줄 상태(미리보기 응답). */
const mcState = (name: string): TokenState['state'] | undefined => mcStates[name]?.state;
/** 카드 읽기가 필요한가 — 로컬 변수 0개(상태 5 · 6을 가리기 전). 만들기 카드는 미리보기만이라 남기지 않는다(DS-3a S3-D6). */
function mcNeed(): boolean {
  if (!baseline) return false;
  return localVarsZero();
}
/** 카드 읽기 — 추출(+ 결과가 오면 미리보기). 카드 1 찾기와 같은 때 · 같은 규칙(조용한 읽기 · 300개 규칙 — §4.1 "읽기"). */
function mcRead(user = false): void {
  if (!baseline || isMini || activeTab !== 'select' || !mcNeed()) return;
  if (mcDeferUserFor === baseKey()) user = true;
  if (!user && bigUnread()) return;
  if (bindLinking || opBusy() || wizardRunning) {
    const was = mcDeferred;
    mcDeferred = true;
    if (user) mcDeferUserFor = baseKey();
    // 기억이 있는 미룸은 읽는 중 모습(B.16 ②) — 미룸이 막 생길 때만 그린다(첫 화면 그리기 → mcKick → mcRead 되풀이를 막음).
    if (mcStale && !was) selRedraw();
    return;
  }
  mcDeferred = false;
  mcStale = false;
  mcDeferUserFor = null;
  mcInFlight = true;
  mcSendBase = baseKey();
  mcExtractReq = mcNextReq();
  mcPreviewReq = 0;
  opSilent = true; // OPS 밖 — 진행 테두리 대상이 아니다(§4.1 "사용자가 누른 읽기" · §2.6)
  send({ type: 'EXTRACT', nodeIds: baseline.ids, reqId: mcExtractReq });
  opSilent = false;
}
/** 카드의 reqId 응답이면 받고 true — 메인 처리기를 타지 않는다. */
function mcTakes(msg: CodeToUi): boolean {
  const rid = (msg as { reqId?: number }).reqId;
  if (rid == null || !mcOwned.has(rid)) return false;
  if (msg.type === 'EXTRACT_RESULT' && rid === mcExtractReq) onMcExtract(msg);
  else if (msg.type === 'CREATE_RESULT' && msg.preview && rid === mcPreviewReq) onMcPreview(msg);
  else if (msg.type === 'ERROR') {
    if (rid === mcExtractReq || rid === mcPreviewReq) {
      // 추출 · 미리보기 실패 — 카드 자리만 찾기 실패 모습. 찾기 결과 · 남긴 카드의 기억은 지우지 않는다(F-D3).
      mcInFlight = false;
      const extractFailed = rid === mcExtractReq && mcPreviewReq === 0;
      // 남은 값이 0으로 확정된 뒤의 미리보기 실패(상태 5 — 거르기 전 고른 토큰 모두로 보낸 미리보기 · SC-D42 뒤 상태 6에서 빈 자리 0인 값만 남음)는 무시한다(§4.1 상태 5 "실패" ②).
      if (!extractFailed && mcSendBase === baseKey() && mcFor === baseKey() && !mcShown().length) {
        mcPrevFor = mcFor;
        mcPrevSig = mcSigOf([]);
        renderSelHome();
        return true;
      }
      if (mcSendBase === baseKey()) {
        mcFailedFor = mcSendBase;
        if (extractFailed) mcFor = null; // 이 기준의 추출 결과가 없다 — 같은 값 줄 없음 · 다시 읽는 중 카드는 제목 없이(상태 5 "실패" ①)
      }
      renderSelHome();
    }
  }
  return true;
}
function onMcExtract(msg: Extract<CodeToUi, { type: 'EXTRACT_RESULT' }>): void {
  if (mcSendBase !== baseKey()) { mcInFlight = false; return; } // 늦게 온 앞 기준의 결과
  const raw = msg.tokens.map((x) => ({ ...x }));
  huefyTokenColors(raw); // 값 줄 이름 · 보내는 토큰은 만들기 화면과 같은 정리 뒤 토큰(§4.3 "추출 뒤 정리")
  mcTokens = mergeSameNameTokens(raw).filter((tk) => mkKind(tk));
  mcBoundUses = msg.boundUses ?? {}; // 상태 이름(ia-v3 12.13) — 같은 추출의 붙은 자리 · 브랜드 셈
  mcBrandPick = msg.brandPick;
  mcFor = mcSendBase;
  const shown = mcShown();
  if (!shown.length) { // 추출 0개 · 고른 토큰 0개 · (상태 5) 남은 값 0개 — 미리보기 없음
    mcStates = {};
    mcPrevFor = mcFor;
    mcPrevSig = mcSigOf([]);
    mcInFlight = false;
    mcFailedFor = null;
    renderSelHome();
    return;
  }
  mcSendPreview(shown);
  renderSelHome(); // 상태 5 — 같은 값 줄 · 만들기 카드(읽는 중)는 추출 결과가 오면 그린다
}
/** 카드 미리보기 — 지금 보여 줄 토큰 집합으로(상태 5 · 거르는 남긴 카드는 남은 값). 무엇을 보냈는지 기억한다. */
function mcSendPreview(toks: DraftToken[]): void {
  mcSendSig = mcSigOf(toks);
  mcInFlight = true;
  mcSendBase = baseKey();
  mcPreviewReq = mcNextReq();
  opSilent = true;
  send({ type: 'CREATE_TOKENS', tokens: withoutLibGroups(toks, libDirectNow()), base: Number(($('base') as HTMLInputElement).value) || 16, preview: true, reqId: mcPreviewReq, ...(mcBrandPick ? { brandPick: mcBrandPick } : {}), boundUses: mcBoundUses });
  opSilent = false;
}
/**
 * 보여 줄 집합이 마지막으로 미리보기한 집합과 다르면 다시 보낸다 — 무엇 때문이든(상태 5 ↔ 6 · 라이브러리 집합 · 값 · 스코프 ·
 * 남긴 카드의 거르기 켜짐/꺼짐, §4.1 "미리보기 · 만들기 토큰"). 보여 줄 집합이 비면 보내지 않고 기억만 바꾼다. true = 아직 맞지 않음(읽는 중).
 */
function mcResync(): boolean {
  const base = baseKey();
  if (mcFor !== base || mcPrevFor !== base || mcFailedFor === base) return false;
  if (mcInFlight) return true;
  const shown = mcShown();
  const sig = mcSigOf(shown);
  if (sig === mcPrevSig) return false;
  if (!shown.length) { mcPrevSig = sig; return false; }
  mcSendPreview(shown);
  return true;
}
function onMcPreview(msg: Extract<CodeToUi, { type: 'CREATE_RESULT' }>): void {
  mcInFlight = false;
  if (mcSendBase !== baseKey()) return;
  mcPrevSig = mcSendSig;
  mcStates = msg.tokenStates ?? {};
  mcPrevFor = mcFor;
  mcFailedFor = null;
  mcG = msg.created + msg.updated;
  renderSelHome();
}
/** 보이는 값 줄 — 보여 줄 토큰(거르면 남은 값)을 레이어 수 많은 순(같으면 추출 순서)으로 최대 4개. */
function mcRows(): DraftToken[] {
  // B.116 S5-D8 — 줄에 보이는 "{n}곳"(tokenFree) 많은 순 → count 많은 순 → 추출 순서(ia-v4 §4.1 "만들기 카드 줄 순서")
  return mcShown().map((tk, i) => ({ tk, i })).sort((a, b) => tokenFree(b.tk) - tokenFree(a.tk) || (b.tk.count ?? 0) - (a.tk.count ?? 0) || a.i - b.i).slice(0, 4).map((x) => x.tk);
}
/**
 * 만들기 카드 — 상태 6 · 상태 5(lib — 안내 카드 아래, 제목 "변수가 안 붙은 값 {n}곳", 텍스트 스타일 줄은 안내 카드에).
 * 미리보기만(DS-3a S3-D6): 많이 쓴 값 최대 4줄 + "외 {k}개 — 만들기 화면에서 모두 보고 골라요". 입구는 할 일 [변수 만들기] 하나.
 * n = null이면 이 기준의 추출 결과가 없음(추출 실패).
 */
function renderMakeCard(put: (el: HTMLElement) => void, lib?: { n: number | null }): void {
  const base = baseKey();
  const title = lib ? (lib.n != null ? t('mkc.titleLib', { n: lib.n }) : t('v4.reading')) : t('v4.noVarsFile');
  const findHere = selFindFor === base && !findPending();
  // 텍스트 스타일만 연결하기(§4.1) — 상태 6은 카드 본문에 "Text Style {t}곳", [{t}곳 연결]은 할 일 줄 첫 칸(S3-D2). 상태 5는 안내 카드에.
  const tsText = (into: (content: (string | Node)[]) => void, failLine = true): void => {
    if (failLine && !lib && bindPreviewed && findHere && tsFailedHere()) { into(tsFailNodes()); return; } // B.73 실패 줄
    const n = bindPreviewed && findHere && !lib ? tsAllNodes().size : 0;
    if (!n) return;
    into([t('v4.tsPlaces', { t: n })]);
    selTodo.link = n;
  };
  // 추출 · 미리보기 실패(F-D3) — 카드 자리만 "선택을 읽지 못했어요 · [다시 읽기]"(카드 안 유일한 버튼). 거기서 시작한 다시 읽기는 읽는 중 카드(F-D13).
  if (mcFailedFor === base) {
    if (mcInFlight) { put(lib && lib.n == null ? selCard({ title }) : selCard({ title, subs: [t('v4.reading')] })); return; }
    const rd = selBtn(t('v4.reread'), () => {
      // 찾기 결과가 지금 기준의 것이면 추출 + 미리보기만(F-D6), 없으면 찾기도(F-D12).
      // 상태 6에서 텍스트 스타일 미리보기도 실패했으면 찾기도(B.73 — 실패 줄을 따로 두지 않으므로).
      if (selFindFor !== base || (!lib && tsFailedHere())) { requestManagerUsage('user'); userFind(); }
      mcRead(true);
      renderSelHome();
    });
    rd.dataset.k = 'mkReread';
    const subs: (string | Node)[] = [];
    tsText((c) => subs.push(...c), false); // 실패면 찾기 결과만으로 정한다(§4.1b "주 버튼을 정하는 때") · 텍스트 스타일 실패 줄은 두지 않음(한 카드에 [다시 읽기] 하나 — B.73)
    put(selCard({ title: t('mkc.readFailed'), subs, actions: [rd] }));
    selTodo.mcDone = true;
    return;
  }
  // 보여 줄 집합이 마지막으로 미리보기한 집합과 다르면 다시 보낸다(§4.1 상태 5 "미리보기 · 만들기 토큰") — 그동안 읽는 중.
  // 기억이 있는 추출이 미뤄진 동안은 읽는 중 — 예전 추출로 미리보기를 다시 보내지 않게 mcResync보다 먼저(B.16 ②).
  if (mcStale && mcDeferred) { put(selCard({ title, subs: [t('v4.reading')] })); return; }
  const resending = mcResync();
  const ready = mcFor === base && mcPrevFor === base && !resending;
  // 결과 전 · 같은 기준을 조용히 다시 읽는 동안 제목 + "선택을 읽는 중…"만.
  if (!ready || mcInFlight) { put(selCard({ title, subs: [t('v4.reading')] })); return; }
  selTodo.mcDone = true;
  const card = document.createElement('div');
  card.className = 'sel-card mk';
  const tt = document.createElement('div');
  tt.className = 't';
  tt.textContent = title;
  card.appendChild(tt);
  const sub = (content: (string | Node)[]): void => { const d = document.createElement('div'); d.className = 's'; d.append(...content); card.appendChild(d); };
  const tsLine = (): void => tsText((c) => { const d = document.createElement('div'); d.className = 'mk-ts'; d.append(...c); card.appendChild(d); });
  // 추출 0개 · 고른 토큰 0개 — 라벨 · 값 줄 없이. 보여 줄 토큰은 거르면 남은 값(상태 5).
  const picked = mcShown();
  if (!mcTokens.length) { sub([t('make.zero')]); tsLine(); put(card); return; }
  if (!picked.length) { sub([t('mkc.noDefault')]); tsLine(); put(card); return; }
  sub([isPaid ? t('mkc.subPaid') : t('mkc.subFree')]);
  const lab = document.createElement('div');
  lab.className = 'mk-lab';
  lab.textContent = t('mkc.label', { name: baseLabel() });
  card.appendChild(lab);
  const rows = mcRows();
  // 줄 상태 칸(이미 있음 · 값이 다름 · 직접 만듦)은 그런 줄이 하나라도 있을 때만 — 새로 만들 줄뿐이면 오른쪽 빈 칸을 두지 않는다
  const tagged = !isPaid && rows.some((tk) => { const st = mcState(tk.name); return st === 'reuse' || st === 'update' || st === 'manual'; });
  for (const tk of rows) {
    const row = document.createElement('div');
    row.className = 'mk-row';
    const isColor = typeof tk.value === 'string' && /^#[0-9a-f]{6}$/i.test(tk.value);
    const sw = document.createElement('span');
    sw.className = isColor ? 'sw' : 'sw n';
    if (isColor) { sw.style.background = tk.value as string; if (tk.alpha != null && tk.alpha < 1) sw.style.opacity = String(tk.alpha); }
    sw.setAttribute('aria-hidden', 'true');
    const v = document.createElement('span');
    v.className = 'v';
    v.textContent = isColor ? (tk.value as string).toUpperCase() + alphaTail(tk.alpha) : typeof tk.value === 'number' && tk.unit === 'percent' ? `${tk.value}%` : String(tk.value);
    // B.117 VM-D5 — 숫자 값은 2글자 이하면 칸에 그 값(그 줄 .v 글), 그 밖(3글자 이상 · 숫자 아닌 비색 값)은 hash
    if (!isColor && !(typeof tk.value === 'number' && valueMark(sw, v.textContent))) putTypeMark(sw, 'FLOAT', 'sm');
    const st = mcStates[tk.name];
    const name = st?.varName ?? tk.name;
    const nm = document.createElement('span');
    nm.className = 'nm';
    nm.textContent = name;
    nm.title = name;
    const cnt = document.createElement('span');
    cnt.className = 'c';
    cnt.textContent = t('tree.places', { n: tokenFree(tk) }); // 그 값의 빈 자리 수(§2.9 — 무료 · 유료 카드 모두)
    row.append(sw, v, nm, cnt);
    if (tagged) {
      // 줄 상태 표시(이미 있음 · 값이 다름 · 직접 만듦) — 새로 만들 줄은 빈 칸(줄 [＋ 만들기]는 없앰 — S3-D6)
      const state = mcState(tk.name);
      const s = document.createElement('span');
      s.className = 'st';
      if (state === 'reuse') s.appendChild(mkTag(t('make.tagReuse'), t('make.tagReuseTip')));
      else if (state === 'update') s.appendChild(mkTag(t('make.tagHas'), t('make.tagHasTip')));
      else if (state === 'manual') s.appendChild(mkTag(t('make.tagManual'), t('make.tagManualTip'), true));
      row.appendChild(s);
    }
    card.appendChild(row);
  }
  const k = picked.length - rows.length;
  if (k > 0) { const d = document.createElement('div'); d.className = 'mk-more'; d.textContent = t('mkc.moreNote', { k }); card.appendChild(d); }
  // 할 일 줄 첫 칸(§4.1b S3-D13) — [{n}개 만들고 {p}곳 연결 →](카드 1 · 만들기 화면과 같은 글 — §2.9). n = 무료는 고른 토큰 가운데 new 수,
  // 유료는 이 카드 미리보기의 새로 만듦 수. p = 보여 줄 토큰의 빈 자리 수 합(라이브러리 같은 값 묶음 뺌) + t. n = 0이면 [{p}곳 연결 →](§2.9 SC-D44).
  const g = isPaid ? mcG : picked.filter((tk) => mcState(tk.name) === 'new').length;
  const libs = libDirectNow();
  const pp = picked.reduce((a, tk) => a + tokenLinkPlaces(tk, libs), 0) + linkTsPlaces();
  selTodo.makeGo = g > 0 ? t('v4.makeLinkN', { n: g, p: pp }) : pp > 0 ? t('mkc.link', { o: pp }) : null;
  tsLine();
  put(card);
}

/** 할 일 줄(§4.1b S3-D1 · S3-D2) — renderSelHome이 그리는 동안 모으고, finishSelFocus가 맨 위 카드 마지막 줄로 그린다.
 *  link = [{n}곳 연결]의 n(카드 1 m · 텍스트 스타일 t — 0이면 없음) · makeGo = 첫 칸 만들기 입구의 글([{n}개 만들고 {p}곳 연결 →] — 있으면 [변수 만들기] 대신, S3-D13) · view = ✓ 모습([변수 보기]) ·
 *  wait = 상태 5 · 6(찾기 + 만들기 카드의 추출 · 미리보기가 모두 온 뒤 정함) · mcDone = 만들기 카드 결과(실패 · 미리보기 없음 포함)가 옴. */
const selTodo: { link: number; makeGo: string | null; view: boolean; wait: boolean; mcDone: boolean; newTs: number } = { link: 0, makeGo: null, view: false, wait: false, mcDone: false, newTs: 0 };
/** 맨 위 카드 선택 이름 · [다시 읽기] — renderSelHome이 만들고 buildSelTop이 제목 줄 오른쪽으로 넣는다(B.117 VM-D3 — HS-D3 머리 줄 없앰). */
let selHeadEl: HTMLElement | null = null;
const SEL_TOOLS = $('selTools');

function renderSelHome(): void {
  if (activeTab !== 'select' || selSub !== 'home' || !curSel) return;
  const cards = $('selCards');
  // 카드 영역 안 버튼에 포커스가 있었으면 그 data-k와 할 일 줄 칸 번호를 기억 — 없는 버튼(data-k 없음)은 ''로(대체 규칙만 탄다).
  const act = document.activeElement as HTMLElement | null;
  const hadFocus = act && cards.contains(act) ? act.dataset.k ?? '' : null;
  const slot = act && SEL_TOOLS.contains(act) ? Array.from(SEL_TOOLS.querySelectorAll('button')).indexOf(act as HTMLButtonElement) : -1;
  const wasPrimary = slot >= 0 && !!act?.classList.contains('primary');
  $('selHome').appendChild(SEL_TOOLS); // 카드를 지우기 전에 할 일 줄을 빼 둔다(늘 있는 요소 — 맨 위 카드로 다시 옮긴다)
  clearMount(cards);
  Object.assign(selTodo, { link: 0, makeGo: null, view: false, wait: false, mcDone: false, newTs: 0 });
  const noSel = !baseline;
  updateTodoLock();
  SEL_TOOLS.hidden = false; // 상태 2(만들기 실행 중 빼고)만 숨김 — 아래(B.146 NS-D3)
  // 머리(S3-D3) — 선택 이름 · 기준이 지금 선택과 다르면 [다시 읽기](S3-D4)
  selHeadEl = null;
  if (baseline) {
    const h = document.createElement('div'); // 담는 그릇만 — 자식(선택 이름 · [다시 읽기])을 buildSelTop이 제목 줄 .sel-tline로 옮긴다(B.117 VM-D3)
    const b = document.createElement('b');
    b.textContent = baseLabel();
    b.title = baseLabel();
    h.append(b);
    if (baseDiffers()) {
      const rb = selLink(t('list.rebase'), () => doRebase());
      rb.dataset.k = 'rebase';
      const tip = curSel.count ? t('v4.rebaseTip') : t('v4.rebaseTipEmpty');
      rb.setAttribute('aria-label', tip);
      rb.title = tip;
      h.appendChild(rb);
    }
    selHeadEl = h;
  }
  const put = (el: HTMLElement): void => { cards.appendChild(el); };
  const done = (): void => finishSelFocus(hadFocus, slot, wasPrimary);
  const localZero = localVarsZero();
  // 1 첫 정보 전
  if (!vmTableKnown && !prereqKnown) { put(selCard({ title: t('v4.loading') })); return done(); }
  // 2 선택 없음 — 그 글을 제목으로 하는 카드 하나 + 할 일 줄(§4.1b)
  if (noSel) {
    const card = selCard({ title: t('v4.noSelConnect'), subs: localZero ? [t('v4.noVarsFile')] : [] });
    // B.146 NS-D2 · NS-D3 — 링크 줄(.s가 아님 — .grow에 바로) · 할 일 줄 숨김. 만들기 실행 중이면 그 전 모습(링크 숨김 · 할 일 줄).
    if (!mkRunning) { card.querySelector('.grow')!.appendChild(nsLinks(false)); SEL_TOOLS.hidden = true; }
    put(card);
    return done();
  }
  const findReady = selFindFor === baseKey() && !findPending();
  const usageReady = !!usageMap;
  const deferUser = selFindDeferUserFor === baseKey();
  const failed = findFailedHere();
  const cancelled = findCancelledHere();
  // 찾기 실패 → 4′(읽기 취소) — 카드 1 자리만, 카드 2 · 3은 온 대로(§4.1). 로컬 변수 0개(상태 5 · 6)에서는 그리지 않는다.
  if (!localZero && !selFindInFlight && !deferUser && (failed || cancelled)) {
    const rd = selBtn(t('v4.reread'), () => { requestManagerUsage('user'); userFind(); mcRead(true); });
    rd.dataset.k = 'read';
    put(selCard({ title: failed ? t('mkc.readFailed') : t('v4.readCancelled'), actions: [rd] }));
    renderDeletedCard(put);
    return done();
  }
  // 3 큰 선택, 아직 안 읽음 — 결과 없음 · 찾는 중 아님 · 미룬 사용자 읽기 아님 · 실패 · 취소 아님(쓰는 변수 결과와 무관 — R11-D2)
  if (bigUnread() && !findReady && !selFindInFlight && !deferUser && !failed && !cancelled) {
    const rd = selBtn(t('list.read'), () => { requestManagerUsage('user'); userFind(); mcRead(true); });
    rd.dataset.k = 'read';
    // S5-D4 — 둘째 줄 "레이어 {n}개"(아래 레이어까지 센 수 · 1,500에서 멈췄으면 "이상"). 첫 화면 카드에만.
    const nLayers = baseline ? baseline.scanned.toLocaleString('en-US') : '0';
    const bigSub = baseline?.capped ? t('list.bigCountCapped', { n: nLayers }) : t('list.bigCount', { n: nLayers });
    put(selCard({ title: t('list.big'), subs: [bigSub], actions: [rd] }));
    return done();
  }
  const counts = findReady ? bindCardCounts() : null;
  const reading = (): HTMLElement => selCard({ title: t('v4.reading') });
  // 5 · 6 로컬 변수 0개 — 쓰는 변수 결과가 온 뒤 가린다(오기 전에는 4 읽는 중).
  if (localZero) {
    mcKick(); // 만들기 카드 읽기는 쓰는 변수 결과를 기다리지 않는다(§4.1 "읽기")
    // S-5 — 쓰는 변수 읽기가 실패했거나(①) 15초 늦으면(②) 읽는 중에 멈추지 않고 실패 카드(S5-D2 · S5-D5 — ia-v4 §4.1 "S-5 로컬 변수 0개").
    if (!usageReady && (usageFailedFor === baseKey() || usageSlowHere())) {
      const rd = selBtn(t('v4.reread'), usageRetry);
      rd.dataset.k = 'read';
      put(selCard({ title: t('mkc.readFailed'), actions: [rd] }));
      return done();
    }
    if (!usageReady) { put(reading()); return done(); }
    selTodo.wait = true;
    const libDirect = libDirectNow();
    if (libDirect.length) {
      // 상태 5 — 안내 카드(같은 값 줄 → 텍스트 스타일 줄) → 남은 값 ≥ 1이면 만들기 카드 → 카드 3.
      const base = baseKey();
      const split = mcFor === base ? mcLibSplit() : null; // 이 기준의 추출 결과가 오기 전에는 판정하지 않는다
      const makeShown = mcFailedFor === base ? !split || split.left.length > 0 : !!split && split.left.length > 0;
      // 만들기 카드가 없으면(남은 값 0) 추출 · 미리보기는 끝난 것이다 — 미리보기를 보내지 않음(§4.1b "주 버튼을 정하는 때").
      if (!makeShown && split && !mcPending()) selTodo.mcDone = true;
      if (mcFailedFor === base && !mcInFlight) selTodo.mcDone = true;
      const subs: (string | Node)[] = [];
      if (split && split.L > 0 && !(mcExtracting() || (mcStale && mcDeferred))) subs.push(t('v4.libSame', { k: split.L }));
      // 텍스트 스타일 줄 — 찾기만 실패하면 뺀다(상태 5 "실패" ③).
      if (!findFailedHere()) tsOnlyExtra(subs);
      put(selCard({ title: t('v4.libOnly'), subs }));
      if (makeShown) renderMakeCard(put, { n: split ? split.n : null });
    } else {
      // 상태 6 — 만들기 카드(미리보기만)가 맨 위 카드.
      renderMakeCard(put);
    }
    renderDeletedCard(put);
    return done();
  }
  // 7 카드들
  renderFindCard(put, counts);
  renderDeletedCard(put);
  done();
}
/** 할 일 줄을 맨 위 카드 마지막 줄로(§4.1b) — 오른쪽 한 쌍 · 주 버튼은 마지막 칸(B.117 VM-D6). 선택 이름은 제목 줄 오른쪽(VM-D3). */
function buildSelTop(): void {
  const top = $('selCards').querySelector<HTMLElement>(':scope > .sel-card');
  const make = $('btnGoMake') as HTMLButtonElement;
  const rename = $('btnGoRename') as HTMLButtonElement;
  SEL_TOOLS.querySelector('[data-k="todo-link"]')?.remove();
  // 상태 5 · 6은 찾기와 만들기 카드의 추출 · 미리보기가 모두 온 뒤 정한다 — 실패도 온 것(§4.1b).
  const findArrived = !findPending() && (selFindFor === baseKey() || findFailedHere());
  const settled = !selTodo.wait || (findArrived && selTodo.mcDone);
  const linkN = settled ? selTodo.link : 0;
  const view = selTodo.view;
  // 만들기가 주인 모습(카드 1 n > 0 · 만들기 카드 보여 줄 토큰 ≥ 1)이면 [변수 만들기] 칸이 [{n}개 만들고 {p}곳 연결 →]가 된다(같은 만들기 입구 — S3-D13).
  const makeGo = settled && baseline ? selTodo.makeGo : null;
  make.textContent = view ? t('v4.viewVars') : makeGo ?? t('make.title');
  make.title = make.textContent;
  make.dataset.mode = view ? 'view' : 'make';
  rename.title = rename.textContent ?? '';
  let primary: HTMLButtonElement | null = null;
  SEL_TOOLS.append(make, rename); // 기본 순서 [변수 만들기][이름 정리] — 주 버튼이 있으면 맨 끝으로(B.117 VM-D6, row-reverse 없이 DOM 순서 = 보이는 순서)
  if (makeGo) {
    primary = make;
  } else if (linkN > 0) {
    const go = selBtn(t('v4.linkN', { n: linkN }), (el) => { showSelSub('bind', el); }, true);
    go.dataset.k = 'todo-link';
    go.classList.add('ds-btn--lg');
    go.title = go.textContent ?? '';
    primary = go;
  } else if (view) primary = make;
  if (primary) SEL_TOOLS.appendChild(primary);
  for (const b of [make, rename]) { const on = b === primary; b.classList.toggle('primary', on); b.classList.toggle('ds-btn--primary', on); }
  if (!top) return;
  top.classList.add('top');
  // 본문(제목 · 둘째 줄 · 상태 버튼)을 한 묶음으로 — 머리 · 본문 · 할 일 줄 사이 space-4(카드 lg — §4.1b "카드 치수")
  const body = document.createElement('div');
  body.className = 'sel-body';
  body.append(...Array.from(top.childNodes));
  top.append(body);
  if (selHeadEl) {
    // B.117 VM-D3 — 제목 줄 = [제목 .t][선택 이름][다시 읽기]. .acts 카드는 .grow 안 .t만 감싼다.
    const host = body.querySelector<HTMLElement>(':scope > .grow') ?? body;
    const title = host.querySelector<HTMLElement>(':scope > .t');
    const line = document.createElement('div');
    line.className = 'sel-tline';
    if (title) { title.before(line); line.appendChild(title); } else body.prepend(line);
    line.append(...Array.from(selHeadEl.childNodes));
  }
  if (selTodo.newTs > 0) top.appendChild(newTsLine(selTodo.newTs)); // B.101 HS-D2 — 본문 다음 · 할 일 줄 앞
  top.appendChild(SEL_TOOLS);
}
/** 새 Text Style 줄(B.101 HS-D2) — "Aa" · "새 Text Style {u}개" · [Text Style 만들기 →](만들기 화면 Text Style 탭 · 줄 모두 켬). 대기 잠금 없음([변수 만들기]와 같음). */
function newTsLine(u: number): HTMLElement {
  const row = document.createElement('div');
  row.className = 'sel-newts';
  const aa = document.createElement('span');
  aa.className = 'aa';
  aa.textContent = 'Aa';
  aa.setAttribute('aria-hidden', 'true');
  const tx = document.createElement('span');
  tx.className = 'tx';
  tx.textContent = t('v4.newTs', { u });
  tx.title = tx.textContent;
  const go = selLink(t('v4.newTsGo'), (el) => {
    mkWant = { base: baseKey(), tab: true, on: true }; // showMakeScreen 안의 readMake가 곧바로 그릴 수 있어 먼저 세운다
    showMakeScreen(el, true);
  });
  go.dataset.k = 'newts';
  row.append(aa, tx, go);
  return row;
}
/** 연결 성공으로 첫 화면에 돌아옴 — `APPLY_RESULT` 끝에서 대체 포커스(B.16 D2). */
let linkHomeFocus = false;
/** 연결 화면에서 첫 화면으로 바뀐 뒤(선택 탭 · 최소화 아님 — 부르는 쪽이 확인) 대체 포커스(B.16 D2 · §4.2 "아래 고정"). */
function homeFocusFromBind(): void {
  if (activeTab !== 'select' || selSub !== 'home' || isMini) return;
  selFallbackFocus().focus({ preventScroll: true });
}
/** 할 일 줄 주 칸(B.117 VM-D6) — 주 버튼이 있으면 그 버튼(마지막 칸), 없으면 첫 칸. */
function selPrimarySlot(): HTMLElement {
  return SEL_TOOLS.querySelector<HTMLElement>(':scope > button.primary') ?? SEL_TOOLS.querySelector<HTMLElement>('button') ?? $('btnGoMake');
}
/** 대체 포커스(§4.1b "포커스") — 카드 영역 위에서 첫 버튼(제목 줄 [다시 읽기] · 할 일 줄 제외), 끝 자리는 할 일 줄 주 칸(B.117 VM-D6). */
function selFallbackFocus(skipCards = false): HTMLElement {
  const slot = selPrimarySlot();
  if (skipCards) return slot;
  const inCards = Array.from($('selCards').querySelectorAll<HTMLElement>('button:not([data-k="rebase"]):not([data-k="newts"])')).find((b) => !SEL_TOOLS.contains(b)); // 새 Text Style 링크도 넣지 않는다(B.101 HS-D2)
  return inCards ?? slot;
}
/** 다시 그린 뒤 포커스(§4.1b) — 같은 data-k(할 일 줄은 동작 키 todo-link · todo-make · todo-rename), 할 일 줄에서 같은 키가 없으면
 *  같은 칸 번호(줄었으면 마지막 칸), 그 밖에는 대체 포커스. 없어진 것이 [연결 풀기]면 바로 할 일 줄 첫 칸. */
function finishSelFocus(key: string | null, slot = -1, wasPrimary = false): void {
  buildSelTop();
  if (key === null) return;
  const cards = $('selCards');
  const same = key ? cards.querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`) : null;
  let target = same;
  // B.117 VM-D6 — 사라진 것이 주 칸이었으면 새 주 칸(마지막 칸 주 버튼이 사라져 보조 칸으로 떨어지지 않게), 그 밖에는 같은 칸 번호 → 마지막 칸
  const toolsShown = !SEL_TOOLS.hidden; // B.146 NS-D5 — 숨은 할 일 줄 칸에 포커스를 주지 않는다
  if (!target && slot >= 0 && wasPrimary && toolsShown) target = selPrimarySlot();
  if (!target && slot >= 0 && toolsShown) { const bs = Array.from(SEL_TOOLS.querySelectorAll<HTMLElement>('button')); target = bs[Math.min(slot, bs.length - 1)] ?? null; }
  (target ?? selFallbackFocus(key === 'unbind' && toolsShown)).focus({ preventScroll: true });
}
/** 로컬 변수 0개인데 이 기준의 카드 읽기가 없으면 시작한다(쓰는 변수 결과를 기다리지 않는다 — §4.1 "읽기"). */
function mcKick(): void {
  // 기억(B.16 ②)이 있으면 추출 결과가 지금 기준의 것이어도 다시 읽는다 — 두 조건 모두.
  if (!baseline || mcInFlight || (mcFor === baseKey() && !mcStale) || mcFailedFor === baseKey() || (bigUnread() && mcDeferUserFor !== baseKey())) return;
  queueMicrotask(() => { if (!mcInFlight && (mcFor !== baseKey() || mcStale)) { mcRead(); if (mcInFlight) renderSelHome(); } });
}
/** 텍스트 스타일만 연결하기(§4.1) — 상태 5 안내 카드 안에 "Text Style {t}곳", [{t}곳 연결]은 할 일 줄 첫 칸(§4.1b S3-D2). */
function tsOnlyExtra(subs: (string | Node)[]): void {
  if (bindPreviewed && selFindFor === baseKey() && tsFailedHere()) { subs.push(...tsFailNodes()); return; } // B.73 실패 줄
  if (findPending()) return; // 찾기가 나가 있는 동안은 뺀다 — ④ 카드 줄 · 할 일과 같게(§4.1 상태표 4 · B.16 E3)
  const n = bindPreviewed && selFindFor === baseKey() ? tsAllNodes().size : 0;
  if (!n) return;
  subs.push(t('v4.tsPlaces', { t: n }));
  selTodo.link = n;
}
/** 텍스트 스타일 미리보기 실패 줄(로컬 변수 0개 — ia-v4 §4.1 B.73) — "텍스트 스타일을 읽지 못했어요" + [다시 읽기](사용자 찾기). */
function tsFailNodes(): (string | Node)[] {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'link link-btn ds-btn--link';
  b.textContent = t('v4.reread');
  b.dataset.k = 'tsReread';
  b.addEventListener('click', () => userFind());
  const line = document.createElement('span'); // 한 줄로 — 안내 카드는 subs 하나가 한 줄이다
  line.append(`${t('v4.tsReadFailed')} `, b);
  return [line];
}
/** 연결 · 만들기 실행이 끝날 때 붙인 메인 단위를 기억한다(§4.1 결정 B) — 0이면 지운다. */
function rememberMainsBound(ids: readonly string[], base: string | null = baseline ? baseKey() : null): void {
  const uniq = [...new Set(ids)];
  lastMainsBound = uniq.length && base ? { base, ids: uniq } : null;
}
/** 카드 1 — 연결할 곳 · 새로 만들 값(§4.1 · §2.9 "화면별 문구"). 주 버튼은 할 일 줄 첫 칸(§4.1b S3-D13). */
function renderFindCard(put: (el: HTMLElement) => void, counts: BindCardCounts | null): void {
  if (!counts) {
    put(selCard({ title: t('v4.find0'), subs: [t('v4.reading')] }));
    return;
  }
  const { m, s, n, p } = counts;
  // 새 Text Style 줄(B.101 HS-D1 · HS-D5) — 유료 · 이 기준의 찾기 결과일 때만(counts가 있음). 줄은 buildSelTop이 넣는다(카드 자식은 .sel-body로 옮겨지므로).
  selTodo.newTs = isPaid ? bindNewKeys : 0;
  // ✓ 모습 제목 — 첫 글자 "✓"만 span(초록 굵게 — HS-D3). 글(textContent)은 그대로.
  const markOk = (card: HTMLElement): HTMLElement => {
    const tt = card.querySelector<HTMLElement>('.t');
    const txt = tt?.textContent ?? '';
    if (tt && txt.startsWith('✓')) { const ok = document.createElement('span'); ok.className = 'ok'; ok.textContent = '✓'; tt.textContent = txt.slice(1); tt.prepend(ok); }
    return card;
  };
  // 연결 뒤 메인 줄(§4.1 결정 B) — ✓ 모습이고 기억의 목록 기준이 지금과 같을 때만. ✓가 아니면 기억을 지운다.
  const boundMains = (): HTMLElement[] => {
    if (lastMainsBound && lastMainsBound.base !== baseKey()) lastMainsBound = null; // 목록 기준이 바뀜 — 지운다
    if (!lastMainsBound) return [];
    const sp = document.createElement('span');
    sp.textContent = t('v4.allBoundMains', { c: lastMainsBound.ids.length });
    return [sp];
  };
  const mainsSub = (card: HTMLElement): HTMLElement => {
    // 회색 줄 — selCard의 둘째 줄(.s)과 같은 자리 규칙, 클래스만 더한다
    for (const el of Array.from(card.querySelectorAll<HTMLElement>('.s'))) if (el.querySelector('[data-mains]')) el.classList.add('mains');
    return card;
  };
  const markMains = (els: HTMLElement[]): HTMLElement[] => { for (const e of els) e.dataset.mains = '1'; return els; };
  // 인스턴스 안쪽 줄(§4.1 "인스턴스 안쪽 줄(B.102)" IK-D2) — ✓ 모습에서 k ≥ 1이면 메인 줄 아래 · 손볼 곳 줄 위. 모양은 메인 줄과 같다(.s.mains).
  const instLine = (): HTMLElement[] => {
    if (!counts.inst) return [];
    const sp = document.createElement('span');
    sp.dataset.mains = '1';
    sp.dataset.k = 'inst';
    sp.textContent = t('v4.instSkipped', { k: counts.inst });
    return [sp];
  };
  // 오프라인 읽기 줄(ia-v4 §4.1 "오프라인 읽기" ③ · 2026-12-22 사용자 A) — 글꼴이 시간을 넘겨 글자 속성을 읽지 못한 레이어가 있으면 회색 한 줄 + [Read again].
  const offLine = (): HTMLElement[] => {
    if (!(bindSkipLayers['font-offline'] > 0)) return [];
    const sp = document.createElement('span');
    sp.dataset.k = 'offline';
    const rd = selLink(t('v4.reread'), () => userFind());
    rd.dataset.k = 'offline-read';
    sp.append(`${t('v4.offlineText')} · `, rd);
    return [sp];
  };
  // 소수 줄(ia-v4 §4.1 "소수 줄(B.140)" SD-D1–SD-D4) — 소수 값 · 소수 크기 건너뜀을 회색 한 줄 + [Select layers](캔버스 선택만, 화면 이동 없음).
  // 삭제된 변수는 세지 않는다(카드 3이 맡음 — SD-D2). 줄 수 · 레이어는 연결 화면 건너뛴 곳 줄과 같은 셈(skipRowCounts).
  const decimalLine = (): HTMLElement[] => {
    const dl = decimalSkipLine(skipListRows().fix, (k) => new Set(bindSkips.filter((x) => x.reason === k).map((x) => x.nodeId)).size < (bindSkipLayers[k] ?? 0));
    if (!(dl.d > 0)) return [];
    const sp = document.createElement('span');
    sp.dataset.k = 'decimal';
    sp.append(t('v4.decimalSkipped', { d: dl.d }));
    if (dl.ids.length) {
      const ids = dl.ids;
      const a = selLink(t('bind.skipSelectBtn'), () => { selectStatusTarget = 'list'; send({ type: 'SELECT_NODES', ids }); });
      a.dataset.k = 'decimal-sel';
      const names = dl.names.slice(0, 5).join(', ');
      a.title = t(ids.length > 5 ? 'bind.skipChipTipMore' : 'bind.skipChipTip', { count: ids.length, names }) + (dl.capped ? t('bind.skipCappedTip', { shown: ids.length }) : '');
      sp.append(' · ', a);
    }
    return [sp];
  };
  // 삭제된 연결이 있으면 ✓ 대신 "새로 연결할 곳은 없어요"(ia-v4 §4.1 B.65) — 카드 3이 그려지는 값과 같은 값(renderDeletedCard).
  // 찾기의 deleted-var는 보지 않는다(고른 프레임 안만 — 사용자 결정 ① A안). 제목만 바꾸고 둘째 줄 · 메인 줄 · 할 일 줄은 ✓ 모습 그대로.
  const doneTitle = (key: 'v4.allBound' | 'v4.allLinked'): string => (usageMap && deletedUse.count > 0 ? t('v4.noNewLinks') : t(key));
  // m = n = 0 — 후보 없는 글자 자리만 남아도 이 모습이다(SC-D32 ⑥). 할 일 첫 칸 [변수 보기](주 — S3-D9). 카드 바탕은 보통 카드.
  if (m === 0 && n === 0 && s === 0) {
    selTodo.view = true;
    const mb = markMains(boundMains());
    put(markOk(mainsSub(selCard({ title: doneTitle('v4.allBound'), cls: 'done', subs: [...mb, ...instLine(), ...offLine()] }))));
    return;
  }
  if (m === 0 && n === 0) {
    selTodo.view = true;
    const mb = markMains(boundMains());
    put(markOk(mainsSub(selCard({ title: doneTitle('v4.allLinked'), cls: 'done', subs: [...mb, ...instLine(), ...decimalLine(), ...offLine()] }))));
    return;
  }
  lastMainsBound = null; // ✓가 아님 — 기억을 지운다(한 번 지우면 그 뒤 ✓가 돼도 보이지 않는다)
  // 제목: "연결할 곳 {m}곳 · 새로 만들 값 {n}개" — 0인 쪽은 뺀다.
  const title = [m > 0 ? t('v4.linkPlaces', { m }) : '', n > 0 ? t('v4.makeValues', { n }) : ''].filter(Boolean).join(' · ');
  // 둘째 줄: 종류별 연결할 곳만(합 = m, Other 제외). m = 0이면 둘째 줄 없음.
  const parts = m > 0 ? counts.byKind.filter((x) => x.kind !== 'other').map((x) => `${kindLabel(x.kind)} ${x.n}`) : [];
  const subs: (string | Node)[] = [];
  if (parts.length) {
    const sub = document.createElement('span');
    sub.textContent = parts.join(' · ');
    subs.push(sub);
  }
  // 주 버튼은 할 일 줄 첫 칸(§4.1b S3-D13): n > 0 → [{n}개 만들고 {p}곳 연결 →](만들기 화면 — [변수 만들기]는 두지 않음), n = 0 → [{m}곳 연결].
  if (n > 0) selTodo.makeGo = t('v4.makeLinkN', { n, p });
  else selTodo.link = m;
  // 메인 컴포넌트 줄(§4.1) — m > 0 · c > 0이면 둘째 줄 아래 회색 줄 + 툴팁(메인 단위 이름 — 페이지).
  const mainIds = m > 0 ? mainUnitIds(bindCands(), bindTsRows) : [];
  if (mainIds.length) subs.push(...markMains([mainsLineEl(mainIds)]));
  subs.push(...offLine());
  const card = mainsSub(selCard({ title, subs }));
  (card.querySelector('.t') as HTMLElement).title = t('v4.findTip');
  put(card);
}
/** 카드 3 — 삭제된 변수(§4.1) · [선택] · [연결 풀기]. */
function renderDeletedCard(put: (el: HTMLElement) => void): void {
  if (!usageMap || !deletedUse.count) return;
  const sel = selBtn(t('v4.select'), () => { selectStatusTarget = 'list'; send({ type: 'SELECT_NODES', ids: deletedUse.nodeIds }); });
  sel.dataset.k = 'delsel';
  const un = selBtn(t('v4.unbind'), () => unbindDeleted());
  un.id = 'btnUnbindDeleted';
  un.dataset.k = 'unbind';
  // 다른 쓰기 중이면 그 작업 이름, 연결 중이면 연결 잠금 글(ia-v4 §4.6 "쓰기 잠금" 카드 3 · B.16 B1).
  const other = otherWriteOp();
  if (other) setWait(un, t('bind.waitOp', { op: other }));
  else if (bindLinking) setWait(un, t('bind.waitLink'));
  put(selCard({ title: t('v4.deletedN', { n: deletedUse.count }), cls: 'warn', actions: [sel, un] }));
}
/** [연결 풀기] — 기준 안 삭제된 변수 연결만 뗀다(§2.3-5). */
function unbindDeleted(): void {
  if (!baseline) return;
  unbindReq = ++bindReqSeq;
  unbindBase = baseKey();
  send({ type: 'UNBIND_DELETED', reqId: unbindReq, nodeIds: baseline.ids });
}
function onDeletedUnbound(msg: Extract<CodeToUi, { type: 'DELETED_UNBOUND' }>): void {
  if (msg.reqId !== unbindReq) return;
  unbindReq = 0;
  let text = t('v4.unbound', { k: msg.unbound });
  if (msg.failed) text += t('v4.unboundFailed', { m: msg.failed });
  const tip = Object.entries(msg.failReasons).map(([k, n]) => `${t('v4.unbindFail.' + k)} ${n}`).join(' · ');
  // tone(§4.1b 표 37): 못 풂 0 success / 못 풂 > 0 — 푼 수 > 0 warning · 0 error.
  notify(text, msg.failed ? (msg.unbound ? 'warning' : 'error') : 'success', tip ? { tip } : {});
  // 결과로 바로 고침(§4.1 카드 3 — 2026-11-30 결정 A): 남은 자리 = 못 푼 수. 다시 읽기 결과가 오면 그것이 이긴다.
  if (unbindBase === baseKey()) {
    deletedUse = msg.failed ? { count: msg.failed, nodeIds: deletedUse.nodeIds } : { count: 0, nodeIds: [] };
    vmUsageSig = '';
    renderSelHome();
  }
  unbindBase = null;
  // 카드가 사라지면 포커스는 할 일 줄 첫 칸(§4.1b "포커스").
  if (document.activeElement === document.body || !document.activeElement?.isConnected) selFallbackFocus(true).focus();
  queueMicrotask(() => { if (!$('selCards').contains(document.activeElement)) selFallbackFocus(true).focus(); });
}

/* ---------- 첫 화면 — 변수 탭(IA v3) ----------
   파일 맨 끝에서 부른다: 첫 화면이 변수 관리를 그리고 사용 수를 읽으므로, 그 상태 변수가 모두 선언된 뒤여야 한다.
   처음 한 번은 탭이 '바뀌지' 않으므로 activeTab을 비켜 두어 들어올 때 읽기가 돌게 한다. */
activeTab = 'variables';
showTab('select'); // v4 §2.1 — 창을 열면 선택 탭
