/* ============================================================
   ui.ts — iframe UI 로직 (postMessage 송수신, 폼 상태)
   ============================================================ */
import type { UiToCode, CodeToUi, RenameNode, BindCandidate, BindSkip, VarUpdateError, TokenState, RoleRow, ExistingStyleSig, MainUnitInfo } from './shared/messages';
import { type DraftToken, type Unit, tidyNumberTokens, colorKey, alphaPct } from './lib/tokens';
import { t, hasString } from './lib/i18n';
import { isHexColor } from './lib/bindDisplay';
import { placeKey, carryRowChecks, groupByVarKind, type RowGroup } from './lib/bindGroups';
import { type StyleCluster, type TextStyleSpec, rampToSpecs, tsSig } from './lib/textStyles';
import { headState, headToggleTarget, mergeSameNameTokens, buildRenameTree, type RenameTreeItem } from './lib/treeState';
import { renderTree, focusRow, type TreeItem } from './treeList';
import { type Tier } from './lib/entitlements';
import { extractSignedToken, pickInstanceId, type VerifyResult } from './lib/license';
import { base64UrlToString, verifyLicenseToken } from './lib/licenseToken';
import { VERIFY_URL, PLUGIN_ID, LICENSE_ISS, LICENSE_AUD, LICENSE_ALG, LICENSE_PUBLIC_JWK, licenseLinksConfigured, licenseVerifyConfigured } from './lib/licenseConfig';
import { exportHasTokens, exportStatusTail, cssVarName, type ExportFormat } from './lib/exporters';
import { leafName, lastTwo, varValueText, varTypeMark, orderCollections, tierBadge, tierWhyText, sidebarCollections, paletteGroups, paletteTree, flattenPaletteTree, groupPath, inGroup, tableColWidths, clampNameW, resolveForMode, editToCell, tableValueText, hexToHsv, hsvToHex, parseHexInput, cellKey, normalizeVarName, nameError, groupMove, cssRename, sameCell, colorText, parseColorInput, parseNumberInput, cellInputText, resolveEditValue, aliasCandidates, type SideSel, type VarCell, type VarCollection, type VarRow, type LibraryVar, type EditValue, type PaletteNode } from './lib/varTable';
import { varKind, APPLY_TARGETS, targetAllowed, scopeFits, scopesForNew, type ApplyTarget } from './lib/varKind';
import { createReentryScheduler } from './lib/reread';
import { icon } from './ui/icons';
import { checkbox } from './ui/components/checkbox';
import { normScopes, sameScopes, SCOPE_ORDER, SCOPE_TEXT_GROUP, FILL_PARTS } from './lib/scopes';
import type { ResolvedType, ScopeName } from './lib/tokens';
import { toast, currentToast } from './ui/components/toast';
import type { VarInfo } from './shared/messages';
import { generatePalette, paletteToDraftTokens, type Harmony, type PaletteResult } from './lib/palette';
import { nameColorsByHue } from './lib/colorName';
import { suggestTokenRoles, mergeTokenRoles, semanticMapToText, textToSemanticMap } from './lib/roles';
import { explainError, type FriendlyError } from './lib/errors';
import { nextTabIndex } from './lib/a11y';
import { planMake, makeDoneText, makeCreatedText, hasDarkTarget, darkResultText, MAKE_STEP_ORDER, type MakeStepId, type MakeTotals } from './lib/wizard';
import { cardCounts, fieldKind, libSameGroups, libSameSplit, linkPlacesForMake, onlyItems, skipRowCounts, withoutLibGroups, SEL_KINDS, FIX_SKIP_REASONS, type LibSameSplit, type CardCounts, type MakeItem, type SkipItem, type ReasonCounts, type SelKind } from './lib/selCards';

let lastSentMsg: UiToCode | null = null; // UX7: '다시 시도' 대상(취소는 제외)
function send(msg: UiToCode): void {
  // 고치기 저장은 '다시 시도'로 다시 보내지 않는다(옛 base로 다시 보내면 안 된다 — 팝업 안에서 다룬다).
  if (msg.type !== 'CANCEL' && msg.type !== 'UPDATE_VARIABLE') lastSentMsg = msg;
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

let tokens: DraftToken[] = [];
let isPaid = false; // Free/Paid 2티어 — 유료면 모든 유료 기능 해금
/** 값을 직접 고르기의 `CREATE_TOKENS` — 무료면 Global만(미리보기 포함 — IA v4 §4.3a "무료 — 무료 규칙 PR 뒤", F8). */
const pickGlobalOnly = (): { globalOnly?: true } => (isPaid ? {} : { globalOnly: true });
let colorsCreated = false; // 이 세션에서 색 변수를 만들었는가(토큰 단계 안내용)
// #11: 단계 전제 — Global 변수 존재(역할 매핑) · 연결 가능 변수 존재(변수 연결).
let hasGlobal = false;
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
/** Dark 연결이 없는 역할 수 · D-T1 구조(PREREQ_STATE — ia-v3 13.7 D-T2). 필드가 없으면 0 · 거짓. */
let darkUnfilled = 0;
let darkOld = false;
let lastSelCount = 0; // UX5: 마지막으로 받은 선택 수(빈 상태 문구 분기에 사용)
/* 도구 탭 상태(ia-v4 §4.11a "S-6b") — 시작 때 부르는 updateGates · renderWaitLocks · readScreen이 읽으므로 맨 위에 둔다. */
type ToolId = 'palette' | 'dark' | 'ts';
type ToolScreen = 'list' | 'palette';
let toolScreen: ToolScreen = 'list';
function toolRow(id: ToolId): HTMLElement { return $('toolList').querySelector<HTMLElement>(`[data-tool="${id}"]`)!; }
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
let createFrom: 'colors' | 'tokens' = 'tokens'; // 마지막 CREATE_TOKENS 호출 출처(결과 상태 라우팅)

/**
 * 2.5 시맨틱 카드는 자동 흡수라 늘 숨김(data-always-hidden) — 그 안의 #semStatus에 쓴 글은
 * 화면에 뜨지 않는다. 시맨틱은 색·토큰 카드가 자동으로 부르므로, 결과·오류·유료 안내는
 * 그 실행을 부른 카드의 상태 줄로 돌린다.
 */
let semStatusTarget = 'colorStatus';
/** 그 카드가 이미 띄운 요약 — 시맨틱 결과가 덮어쓰지 않고 뒤에 이어 붙게 한다. */
let semStatusPrefix = '';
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
let lastLinkItems: LinkJob | null = null;
/**
 * SELECT_NODES를 부른 자리의 상태 줄. 레이어 선택은 적용 탭의 스킵 칩만 쓰던 기능이라
 * 결과를 #applyStatus에 고정으로 썼는데, 타이포 단계의 ×N 배지도 같은 메시지를 쓰면서
 * ‘상한 200개에 잘렸다’는 경고가 다른 탭에 적혀 사용자에게 닿지 않는다 — 부른 쪽이 지정한다.
 */
let selectStatusTarget = 'applyStatus';
/** 레이어 선택 요청 — 결과 경고가 돌아올 자리를 함께 기억한다. */
function selectNodes(ids: string[], statusId: string): void {
  selectStatusTarget = statusId;
  if (statusId === 'applyStatus' && activeTab === 'select') bindLayerSelectPending = true; // 사유 칩·레이어 머리
  send({ type: 'SELECT_NODES', ids });
}
/** #semStatus로 향하는 상태 쓰기를 화면에 있는 카드로 옮긴다(그 외 id는 그대로). */
function resolveStatusId(id: string): string {
  return id === 'semStatus' ? semStatusTarget : id;
}

/* ---------- 토큰 목록 렌더 ---------- */
/* ---------- 점진(청크) 렌더 — 대량 목록을 프레임 단위로 나눠 비차단 렌더(§4) ----------
   소량(≤CHUNK)은 즉시 동기 렌더(기존 동작), 대량은 requestAnimationFrame으로 청크 추가.
   같은 mount를 다시 렌더하면 진행 중 청크를 취소(선택 변경·토글 시 잔상 방지). */
const CHUNK = 150;
const chunkPending = new WeakMap<HTMLElement, number>();
function renderChunked<T>(
  mount: HTMLElement,
  items: T[],
  makeRow: (item: T, i: number) => Node,
  onDone?: () => void, // 전체 행이 붙은 뒤 실행(높이 측정처럼 렌더 완료가 전제인 후처리)
): void {
  const prev = chunkPending.get(mount);
  if (prev !== undefined) {
    cancelAnimationFrame(prev);
    chunkPending.delete(mount);
  }
  mount.innerHTML = '';
  if (items.length <= CHUNK) {
    const frag = document.createDocumentFragment();
    items.forEach((it, i) => frag.appendChild(makeRow(it, i)));
    mount.appendChild(frag);
    onDone?.();
    return;
  }
  let i = 0;
  const step = (): void => {
    const frag = document.createDocumentFragment();
    const end = Math.min(i + CHUNK, items.length);
    for (; i < end; i++) frag.appendChild(makeRow(items[i], i));
    mount.appendChild(frag);
    if (i < items.length) chunkPending.set(mount, requestAnimationFrame(step));
    else {
      chunkPending.delete(mount);
      onDone?.();
    }
  };
  chunkPending.set(mount, requestAnimationFrame(step));
}

/**
 * 목록 마운트를 비운다 — **진행 중인 청크를 먼저 취소**한다.
 *
 * `innerHTML = ''`만 하면 rAF에 예약된 다음 청크가 그대로 살아나 이미 무효가 된 행을 계속
 * 붙인다(2000노드 미리보기 중 선택을 바꾸면 안내 문구 아래로 수천 행이 다시 쌓였다).
 */
function clearMount(mount: HTMLElement): void {
  const prev = chunkPending.get(mount);
  if (prev !== undefined) {
    cancelAnimationFrame(prev);
    chunkPending.delete(mount);
  }
  mount.innerHTML = '';
}

/* ---------- #18: 결과 행 — 카드 안에서는 아래 구분선 한 줄(ia-v4 §2.8) ----------
   목록마다 제각각이던 행 문법을 하나로 모은다. 열은 [체크 | 본문(제목·요약) | 메타] 셋뿐이고,
   제목·메타는 문자열 대신 요소를 넘길 수 있다(이름 입력칸·역할 입력칸처럼 편집이 필요한 자리). */
interface ResultCardSpec {
  /** 왼쪽 체크박스/라디오. 없으면 체크 열을 접는다. */
  check?: HTMLElement;
  title: string | HTMLElement;
  titleMono?: boolean;
  summary?: string;
  summaryMono?: boolean;
  /** 오른쪽 끝 메타(개수·상태). 요소가 필요하면 metaEl. */
  meta?: string;
  metaTitle?: string;
  metaEl?: HTMLElement;
  /** 흐리게 — 대상이 아니거나(스킵·잠금) 근거가 약한 행(1×). */
  dim?: boolean;
}

function resultCard(spec: ResultCardSpec): HTMLElement {
  const card = document.createElement('div');
  card.className = spec.dim ? 'r-card dim' : 'r-card';

  const top = document.createElement('div');
  top.className = spec.check ? 'r-top' : 'r-top no-check';
  if (spec.check) top.appendChild(spec.check);

  const main = document.createElement('div');
  main.className = 'r-main';
  const title = document.createElement('div');
  title.className = spec.titleMono ? 'r-title mono' : 'r-title';
  if (typeof spec.title === 'string') {
    title.textContent = spec.title;
    title.title = spec.title; // 한 줄 말줄임 — 잘린 부분은 툴팁으로 읽는다
  } else {
    title.appendChild(spec.title);
  }
  main.appendChild(title);
  if (spec.summary) {
    const sum = document.createElement('div');
    sum.className = spec.summaryMono ? 'r-sum mono' : 'r-sum';
    sum.textContent = spec.summary;
    sum.title = spec.summary;
    main.appendChild(sum);
  }
  top.appendChild(main);

  if (spec.metaEl) top.appendChild(spec.metaEl);
  else if (spec.meta) {
    const meta = document.createElement('span');
    meta.className = 'r-meta';
    meta.textContent = spec.meta;
    if (spec.metaTitle) meta.title = spec.metaTitle;
    top.appendChild(meta);
  }

  card.appendChild(top);
  return card;
}

/** 색 스와치를 제목 앞에 끼운다 — 목록에서 무슨 색인지 눈으로 먼저 찾는다. */
function addSwatch(card: HTMLElement, hex: string): void {
  const title = card.querySelector('.r-title') as HTMLElement;
  const sw = document.createElement('span');
  sw.className = 'r-swatch';
  sw.style.background = hex;
  title.prepend(sw);
  title.classList.add('has-swatch');
}

/** 타입 칩 안의 단위 표기 — 칩이 88px 고정 폭이라 낱말 대신 기호로 줄인다
    (`letterSpacing·percent` 106px → `letterSpacing·%` 81px). 온전한 표기는 칩 title에 남는다.
    추출이 실제로 만드는 비-px 단위는 percent뿐이고(lineHeight·letterSpacing), 나머지는 대비용. */
const UNIT_CHIP: Record<Unit, string> = { px: 'px', percent: '%', em: 'em', rem: 'rem', ratio: '×' };

/* ---------- 생성 대상 선택 ----------
   바인딩 카드가 후보를 골라 적용하듯(bindChecked), 토큰도 골라서 만든다. 색 토큰은 위 ‘색 정리’
   표가 담당하므로 이 선택의 대상이 아니다 — 항상 생성에 포함된다. */
const tokenChecked = new Set<string>();

/** 체크 키 — 이름은 편집 대상이라 값으로 식별한다(추출의 dedup 키와 같은 규칙). */
function tokenKey(t: DraftToken): string {
  // 색은 투명도까지 값(ia-v3 §2.11 "반투명 색 토큰") — 같은 hex의 불투명 · 반투명이 체크를 함께 쓰지 않게.
  const v = typeof t.value === 'string' && t.value.startsWith('#') ? colorKey(t.value, t.alpha) : t.value;
  return `${t.category}|${v}|${t.unit ?? ''}`;
}
/** 투명도 꼬리(" 8%") — 반올림해 100%면 빈 글(ia-v4 §4.6 값 글 · V-D2). */
const alphaTail = (alpha?: number): string => (alpha != null && alpha < 1 && alphaPct(alpha) < 100 ? ` ${alphaPct(alpha)}%` : '');
/** 칩 열 x — 트리 왼쪽 끝 기준(ia-v4 §2.7 TR-D5 · TR-D16). */
const BIND_COL = 88;
const MAKE_COL = 96;
const RENAME_COL = 150;


/** 이 카드가 고르는 대상(색 외 토큰). */
function creatableTokens(): DraftToken[] {
  return tokens.filter((t) => t.category !== 'color');
}

/** 토큰 집합이 바뀌면 전체 선택으로 초기화(새 추출). */
function resetTokenChecked(): void {
  tokenChecked.clear();
  for (const t of creatableTokens()) tokenChecked.add(tokenKey(t));
}

/** 실제로 생성할 토큰 — 색은 전부, 색 외는 체크한 것만. */
/** '토큰' 단계가 만들 것 — 체크된 색 외 토큰만. 색은 '색' 단계의 「색 변수 만들기」가 맡는다. */
function tokensToCreate(): DraftToken[] {
  return creatableTokens().filter((t) => tokenChecked.has(tokenKey(t)));
}

/**
 * 값이 바뀌는 변환(사다리 정리·되돌리기) 앞뒤로 체크 상태를 옮긴다.
 * 키가 값 기반이라 스냅하면 옛 키가 사라진다 — 전체 재선택을 하면 사용자의 '1× 해제'가
 * 되살아나고, 아무것도 안 하면 전부 풀린다. 그래서 **이름**으로 짝을 맞춰 이월한다
 * (스냅은 자동 이름만 갱신하고 개명은 보존하므로 이름이 가장 안정적인 축이다).
 */
function carryTokenChecked(before: readonly DraftToken[], after: readonly DraftToken[]): void {
  const checkedNames = new Set(before.filter((t) => tokenChecked.has(tokenKey(t))).map((t) => t.name));
  // 값이 바뀌면 자동 이름도 바뀌므로, 이름이 안 맞는 건 '체크였던 것끼리 합쳐졌다'고 보고 살린다.
  const beforeNames = new Set(before.map((t) => t.name));
  tokenChecked.clear();
  for (const t of after) {
    if (t.category === 'color') continue;
    if (checkedNames.has(t.name) || !beforeNames.has(t.name)) tokenChecked.add(tokenKey(t));
  }
}

/**
 * 토큰 1행(스와치·이름 입력·타입 칩).
 * 이름 편집은 넘겨받은 토큰 객체를 그대로 고친다 — 목록은 `tokens`를 필터한 배열이라
 * 행 인덱스가 `tokens` 인덱스와 어긋난다(색 토큰이 앞에 있으면 남의 이름을 덮어썼다).
 */
function makeTokenRow(tok: DraftToken): HTMLElement {
  const n = tok.count ?? 0;
  const unit = tok.unit && tok.unit !== 'px' ? ` · ${UNIT_CHIP[tok.unit]}` : '';

  // 이름은 편집 대상이라 제목 자리에 입력칸을 그대로 둔다(말줄임을 못 쓰므로 전체는 title로).
  const input = document.createElement('input');
  input.value = tok.name;
  input.title = tok.name;
  input.addEventListener('input', () => {
    tok.name = input.value;
    input.title = input.value;
  });

  // 체크한 토큰만 생성한다. 키는 이름이 아니라 값(category|value|unit) — 이름은 편집 대상이라
  // 개명하는 순간 체크가 풀린다.
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = tokenChecked.has(tokenKey(tok));
  cb.title = t('create.rowCheckTip');
  cb.addEventListener('change', () => {
    if (cb.checked) tokenChecked.add(tokenKey(tok));
    else tokenChecked.delete(tokenKey(tok));
    updateTokenCreate();
  });

  const card = resultCard({
    check: cb,
    title: input,
    titleMono: true,
    // 값·타입까지 붙여 이름만으로 구분 안 되는 토큰(fontFamily 등)을 요약에서 바로 읽는다.
    summary: `${tok.category}${unit} · ${tok.value}`,
    // 등장 레이어 수 — 무엇을 남길지 고르는 근거. 1×는 대개 일회성 값이라 흐리게.
    meta: n > 0 ? `${n}×` : '',
    metaTitle: n > 0 ? t('create.rowCountTip', { count: n }) : '',
    dim: n === 1,
  });
  // 색 토큰은 renderTokens가 걸러내 여기 오지 않는다(색은 위 ‘색 정리’ 담당) → effectColor만.
  if (tok.category === 'effectColor' && typeof tok.value === 'string') addSwatch(card, tok.value);
  return card;
}

// 버튼 역할 분리: ‘선택에서 토큰 추출’은 색만(colorRevealed), ‘미리보기’는 색 외 토큰만
// (previewRevealed) 노출. 추출은 색·색 외를 한 번에 읽는 단일 동작이라, 어느 버튼을
// 먼저 눌러도 추출이 실행되고(자동 추출) 각자 자기 영역만 펼친다.
let colorRevealed = false;
let previewRevealed = false;
let pendingCreatePreview = false; // ‘미리보기’가 추출을 유발했을 때, 추출 후 생성 미리보기 전송
/* #18: 결과 목록은 흐름 레이아웃 — 목록마다 max-height 스크롤 박스를 두지 않고 패널 body가
   스크롤한다. 상한이 없으니 '행 높이 정수배로 스냅 · 남은 개수 · 모두 펼치기' 기계장치도
   함께 걷었다(반쪽 행은 상한이 만들던 문제였다). 대량 목록의 청크 렌더(renderChunked)는
   렌더 비용을 나누는 별개 장치라 그대로 둔다. */

// ‘토큰 생성’ 카드의 목록 — 색 외 토큰(간격·크기·폰트·효과)만.
function renderTokens(): void {
  const box = $('tokenList');
  const others = creatableTokens();
  const showHint = (msg: string): void => {
    clearMount(box); // 진행 중이던 청크가 안내 문구 아래로 계속 쌓이지 않게
    ($('tokenCtrls') as HTMLElement).style.display = 'none';
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = msg;
    box.appendChild(hint);
    updateTokenCreate();
  };
  if (!tokens.length) {
    showHint(t(lastSelCount > 0 ? 'create.hintPreview' : 'create.hintNoSel'));
    return;
  }
  if (!previewRevealed) {
    showHint(t('create.hintReveal'));
    return;
  }
  // 와이어: 색은 이전 단계에서 이미 변수화됐다는 사실을 이 단계 첫 줄로 알린다.
  const colorN = tokens.length - others.length;
  const banner = $('tokenColorNote');
  banner.style.display = colorsCreated && colorN ? '' : 'none';
  if (colorsCreated && colorN) banner.textContent = t('create.colorsDone', { count: colorN });
  if (!others.length) {
    showHint(t('create.onlyColors'));
    return;
  }
  ($('tokenCtrls') as HTMLElement).style.display = '';
  renderChunked(box, others, makeTokenRow); // §4: 대량 추출도 비차단
  updateTokenCreate();
}

/**
 * 선택 수 반영 — 카드 제목 개수·전체선택 마스터·버튼 활성. 바인딩 카드의 updateBindApply와 같은 역할.
 * 목록이 렌더되기 전(빈 상태)에도 불리므로 DOM 존재만 가정한다.
 */
function updateTokenCreate(): void {
  const others = creatableTokens();
  const sel = others.filter((t) => tokenChecked.has(tokenKey(t))).length;
  $('createCount').textContent = others.length ? t('create.count', { sel, total: others.length }) : '';
  const all = $('tokenAll') as HTMLInputElement;
  all.checked = sel === others.length && others.length > 0;
  all.indeterminate = sel > 0 && sel < others.length;
  // 색만 추출된 경우엔 색 토큰만으로도 생성할 게 있으므로 잠그지 않는다.
  // 무료도 연다 — 무료는 Global만 만든다(`globalOnly` — IA v4 §4.3a "무료 — 무료 규칙 PR 뒤", F8).
  const nothing = others.length > 0 && sel === 0 && !tokens.some((t) => t.category === 'color');
  for (const id of ['btnCreate', 'btnCreateApply']) {
    const el = $(id) as HTMLButtonElement;
    el.disabled = nothing;
  }
}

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


/** 시맨틱 매핑 textarea를 `역할 = 변수명` 줄로 채움(textToSemanticMap의 역방향). */
function setSemMapText(map: Record<string, string>): void {
  ($('semMap') as HTMLTextAreaElement).value = semanticMapToText(map);
}

/** #10·역할 어휘: 전 토큰에서 시맨틱 역할을 추천(매핑이 비어 있을 때만 — 사용자 편집 보존). */
function suggestSemMapFrom(toks: DraftToken[]): void {
  if (($('semMap') as HTMLTextAreaElement).value.trim()) return;
  const base = Number(($('base') as HTMLInputElement).value) || 16;
  const map = suggestTokenRoles(toks, base);
  if (Object.keys(map).length) setSemMapText(map);
}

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

/* ---------- #3 색 편집표 (hue → 역할) ---------- */
/** 색에 붙일 수 있는 Semantic 역할 — 순서는 화면 표시 순서 그대로. */
// property-first 어휘(Atlassian `color.background.brand` · Lightning `$color-text-default`).
// property(background/text/border/icon)가 곧 Figma 스코프라 역할을 고르면 스코프가 따라온다.
const COLOR_ROLES = [
  'color/background/default', 'color/background/subtle', 'color/background/inverse',
  'color/background/brand', 'color/background/brand-bold', 'color/background/brand-subtle', 'color/background/accent',
  'color/background/success', 'color/background/warning', 'color/background/danger', 'color/background/info',
  'color/text/default', 'color/text/subtle', 'color/text/inverse', 'color/text/brand',
  'color/text/success', 'color/text/warning', 'color/text/danger', 'color/text/info',
  'color/border/default', 'color/border/bold', 'color/border/brand', 'color/border/danger',
  'color/icon/default', 'color/icon/subtle', 'color/icon/brand',
] as const;

/**
 * 역할 드롭다운(와이어: `주색 · primary ▾`). 자유 입력이던 것을 목록으로 바꾼 이유는
 * 오타 하나가 그대로 Semantic 변수 이름이 되기 때문 — 어휘는 여기서 닫는다.
 */
function roleSelect(value: string): HTMLElement {
  const sel = roleSelectEl(value);
  if (isPaid) return sel;
  // 무료 — 유료 잠금(왼쪽 🔒 · 흐리게 · 사유 "Semantic 변수는 유료예요" — §4.3a F-D15 · F2 키). 고른 값은 쓰이지 않는다.
  const w = document.createElement('span');
  w.className = 'r-lkw';
  const l = document.createElement('span');
  l.className = 'r-lk';
  l.textContent = PAID_LOCK;
  l.setAttribute('aria-hidden', 'true');
  setLock(sel, 'paid');
  sel.dataset.paidMsg = t('paid.semantic');
  sel.title = t('paid.semantic');
  sel.classList.add('lk');
  w.append(l, sel);
  return w;
}
function roleSelectEl(value: string): HTMLSelectElement {
  const sel = document.createElement('select');
  sel.className = 'r-role';
  const none = document.createElement('option');
  none.value = '';
  none.textContent = t('role.none');
  sel.appendChild(none);
  for (const r of COLOR_ROLES) {
    const o = document.createElement('option');
    o.value = r;
    o.textContent = `${t(`role.${r.replace(/^color\//, '').replace(/\//g, '-')}`)} · ${r}`;
    sel.appendChild(o);
  }
  // 추천이 어휘 밖 역할을 주면(옛 매핑 등) 그 값도 고를 수 있게 남긴다 — 조용히 지우지 않는다.
  if (value && !COLOR_ROLES.includes(value as (typeof COLOR_ROLES)[number])) {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = value;
    sel.appendChild(o);
  }
  sel.value = value;
  return sel;
}

/** 색 토큰을 표로: 스와치 · hue 이름 · 역할 입력(현 semMap에서 prefill). */
function renderColorTable(): void {
  const card = $('colorSection');
  const colors = tokens.filter((t) => t.category === 'color' && typeof t.value === 'string');
  if (!colorRevealed || !colors.length) {
    card.style.display = 'none'; // 색은 ‘선택에서 토큰 추출’(colorRevealed) 후에만 노출
    // 옛 행을 남겨 두면 다음 추출이 색 0개일 때 테두리·‘총 n개’ 줄이 실제와 어긋난 채 되살아난다.
    $('colorTable').innerHTML = '';
    $('paletteRow').innerHTML = '';
    updateEmptyLocks();
    return;
  }
  card.style.display = '';
  // 개수는 상태줄(color.summary)만 말한다 — 제목 배지는 걷었다(ui.html 주석 참고).
  // 표를 자르던 상한도 이제 없어서, 제목이 '보이는 것보다 많다'를 알릴 이유 자체가 사라졌다.
  // 화면에 떠 있는 역할 지정을 먼저 거둔다. 이 드롭다운은 #semMap에 되쓰이지 않고
  // (semMap은 「색 변수 만들기」 때 colorAuthoritativeRoles가 한 번 쓴다) 이 함수가
  // 표를 통째로 다시 그리므로, 여기서 읽어 두지 않으면 되돌리기·재추출 한 번에
  // 사용자가 정한 역할이 전부 ‘없음’으로 조용히 돌아간다.
  const roleByName = new Map<string, string>();
  $('colorTable').querySelectorAll<HTMLSelectElement>('select[data-name]').forEach((sel) => {
    const role = sel.value.trim();
    if (role) roleByName.set(sel.dataset.name as string, role);
  });
  // 화면에 없던 이름은 semMap에서 채운다 — 역할→이름을 이름→역할로 뒤집어 prefill.
  for (const [role, name] of Object.entries(textToSemanticMap(($('semMap') as HTMLTextAreaElement).value))) {
    if (!roleByName.has(name)) roleByName.set(name, role);
  }
  renderPaletteRow(colors);
  renderChunked($('colorTable'), colors, (tok) => {
    const role = roleSelect(roleByName.get(tok.name) ?? '');
    const roleSel = role instanceof HTMLSelectElement ? role : role.querySelector('select')!;
    roleSel.dataset.name = tok.name;
    // 값과 쓰임새 — 스와치는 색만 보여 주고 hue 이름은 계열만 말한다. 정확한 hex와
    // 그 값을 쓰는 레이어 수가 어느 색에 역할을 줄지 고르는 근거다(만들기 화면과 같은 "Layer {n}" — ia-v4 §4.3a-1).
    const used = tok.count ? ' · ' + t('make.layers', { n: tok.count }) : '';
    const card = resultCard({
      title: tok.name,
      titleMono: true,
      summary: `${tok.value}${alphaTail(tok.alpha)}${used}`,
      summaryMono: true,
      metaEl: role,
    });
    roleSel.addEventListener('change', updateColorSummary);
    addSwatch(card, tok.value as string);
    return card;
  });
  updateColorSummary();
  updateEmptyLocks();
}

/** 모아 놓은 색을 한 줄 스와치로 — 팔레트 한 벌이면 목록이 60행을 넘어 램프가 안 보인다. */
function renderPaletteRow(colors: DraftToken[]): void {
  const row = $('paletteRow');
  row.innerHTML = '';
  for (const c of colors) {
    const i = document.createElement('i');
    i.style.background = c.value as string;
    if (c.alpha != null) i.style.opacity = String(c.alpha);
    i.title = `${c.name} · ${c.value}${alphaTail(c.alpha)}`;
    row.appendChild(i);
  }
}

/** 색 카드 상태 줄 — 몇 개를 모았고 역할을 몇 개 정했는지, 아직 변수로 만들기 전인지(와이어). */
function updateColorSummary(): void {
  const colors = tokens.filter((t) => t.category === 'color');
  if (!colorRevealed || !colors.length) return;
  setStatus('colorStatus', t('color.summary', { count: colors.length, roles: Object.keys(colorRoleMap()).length }), '');
}

/** 색 편집표의 역할 입력 → 시맨틱 매핑 textarea로 반영(역할=이름). */
/** 색 목록의 역할 입력 → `역할 = Global변수이름` 맵. 같은 역할이 겹치면 뒤가 이긴다. */
function colorRoleMap(): Record<string, string> {
  const map: Record<string, string> = {};
  $('colorTable').querySelectorAll<HTMLSelectElement>('select[data-name]').forEach((sel) => {
    const role = sel.value.trim();
    if (role) map[role] = sel.dataset.name as string;
  });
  return map;
}

/**
 * 시맨틱 매핑 = 자동 추천(수치·타이포) + **색 목록이 정한 색 역할**.
 *
 * `{...auto, ...picks}`만 하면 사용자가 지운 역할을 지울 방법이 없다 — 「없음」은 키가 빠지는
 * 것이라 자동 추천값이 그대로 살아남아, 지운 역할의 Semantic 별칭이 만들어지고 표를 다시
 * 그리면 그 역할이 드롭다운에 되살아난다. 색 역할만큼은 표가 유일한 출처다.
 * (수치·크기·타이포 역할은 색 목록이 모르므로 자동 추천을 그대로 둔다.)
 */
function colorAuthoritativeRoles(base: number): Record<string, string> {
  const auto = mergeTokenRoles(tokens, base);
  const picks = colorRoleMap();
  // 표가 아직 안 그려졌으면(색 카드 미노출) 지운 것과 구분할 수 없다 — 예전대로 추천을 남긴다.
  if (!$('colorTable').querySelector('select[data-name]')) return { ...auto, ...picks };
  const colorTokenNames = new Set(tokens.filter((t) => t.category === 'color').map((t) => t.name));
  const nonColor: Record<string, string> = {};
  for (const [role, name] of Object.entries(auto)) if (!colorTokenNames.has(name)) nonColor[role] = name;
  return { ...nonColor, ...picks };
}

/* 색 N:1 자동 병합(tidyColors)은 걷었다 — 합쳐진 색의 hex가 사라져 바인딩이 그 레이어를
   `매칭 없음`으로 남겼다. 이제 이름만 정리하고(huefyTokenColors) 색은 전부 변수가 된다. */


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
$('btnExtract').addEventListener('click', () => {
  colorRevealed = true; // 추출 버튼 역할: 색 노출
  previewRevealed = false; // 색 외 토큰은 ‘미리보기’ 클릭 시
  send({ type: 'EXTRACT' });
});

/* 스케일 사다리 정리 — #19로 만들기 단계의 입력·버튼을 없앴다. 미리보기를 만들 때 자동으로
   한 번 돌린다: 손으로 그린 13·15 같은 값이 격자로 모여야 토큰 수가 줄고, 그 수치로 바인딩이
   걸린다. 무엇이 옮겨졌는지는 요약 한 줄로 알린다.
   격자 크기는 설정 탭에서만 고친다(허용오차와 한 쌍이라 거기서 같이 본다). */
const TIDY_GRID_DEFAULT = 8;
const TIDY_RATIO = 0.15; // 값 대비 이 비율 안이면 격자로 이동
/** 설정 탭의 격자 값(없거나 이상하면 기본 8). */
function tidyGrid(): number {
  const v = Math.round(Number(($('grid') as HTMLInputElement).value));
  return isFinite(v) && v >= 1 ? v : TIDY_GRID_DEFAULT;
}

/** 격자 스냅 직전의 토큰 스냅샷(되돌리기용). null이면 되돌릴 것 없음. */
let preNumTidyTokens: DraftToken[] | null = null;

/** 요약 줄을 걷는다 — 남겨두면 다른 추출의 토큰에 옛 요약이 붙는다. */
function clearNumTidy(): void {
  $('numTidySummary').style.display = 'none';
  preNumTidyTokens = null; // 요약이 없으면 되돌릴 대상도 없다
}

/** 여백 토큰을 격자 8 사다리로 스냅(#19). 미리보기 직전에 호출. 크기는 옮기지 않는다(§2.11). */
function tidyNumbers(): void {
  if (!creatableTokens().length) {
    clearNumTidy();
    return;
  }
  const snapshot = tokens.map((t) => ({ ...t, sources: [...t.sources] }));
  const grid = tidyGrid();
  const r = tidyNumberTokens(tokens, { base: grid, ratio: TIDY_RATIO });
  if (!r.snapped) {
    // 스냅은 멱등이라 「미리보기」를 두 번째로 누르면 옮길 게 없다. 그렇다고 먼저 한
    // 스냅의 되돌리기까지 걷으면 원래 13·15px을 재추출 없이는 못 되찾는다 —
    // 이미 잡아 둔 스냅샷이 있으면 요약 줄과 되돌리기를 그대로 둔다.
    // (새 추출은 EXTRACT_RESULT에서 clearNumTidy로 따로 끊는다.)
    if (!preNumTidyTokens) clearNumTidy();
    return;
  }
  tokens = r.tokens;
  preNumTidyTokens = snapshot; // 격자는 이제 설정 값이라 '정책'이 아니다 — 되돌릴 수 있어야 한다
  // 스냅으로 키(값)가 바뀌므로 체크를 그대로 두면 전부 풀린다. 그렇다고 전체 재선택을 하면
  // 사용자의 '1× 해제'가 조용히 되살아난다 → 정리 전 체크 상태를 새 키로 이월한다.
  carryTokenChecked(snapshot, r.tokens);
  $('numTidySummary').style.display = '';
  // 이동과 병합은 다른 일이라 따로 센다 — 옮겼지만 같은 칸이 아니어서 안 합쳐진 토큰도 있다.
  const mergedPart = r.merged ? t('create.tidyMerged', { n: r.merged }) : '';
  // 격자로 옮긴 값의 변수는 원래 레이어와 값이 달라 연결되지 않는다(§2.11 · §4.5). 실제로 옮긴 게 있을 때만 알린다.
  const gapPart = r.snapped ? t('create.snapNoBind', { k: r.snapped }) : '';
  $('numTidyText').textContent = t('create.tidySummary', { before: r.before, after: r.after, grid, n: r.snapped, mergedPart, gapPart });
}

/** 격자 정리 되돌리기 — 스냅 직전 값으로 복원(색 자동 정리의 되돌리기와 같은 모양). */
function undoNumTidy(): void {
  if (!preNumTidyTokens) return;
  const restored = preNumTidyTokens.map((t) => ({ ...t, sources: [...t.sources] }));
  carryTokenChecked(tokens, restored); // 스냅으로 바뀐 키를 원래 값으로 되돌리며 체크를 이월
  tokens = restored;
  clearNumTidy(); // 요약 줄·스냅샷 정리
  renderTokens();
  ($('btnCreateApply') as HTMLButtonElement).style.display = 'none'; // 집합 변경 → 새 미리보기 필요
  setStatus('createStatus', t('create.tidyUndone'), '');
}
$('btnNumTidyUndo').addEventListener('click', undoNumTidy);

// 전체 선택 / 1× 해제 — 목록이 상한에 잘려 있어도 전체에 적용된다(체크는 DOM이 아니라 집합이 보관).
$('tokenAll').addEventListener('change', () => {
  const on = ($('tokenAll') as HTMLInputElement).checked;
  tokenChecked.clear();
  if (on) for (const t of creatableTokens()) tokenChecked.add(tokenKey(t));
  renderTokens();
});
$('btnTokenDropOnce').addEventListener('click', () => {
  const once = creatableTokens().filter((t) => (t.count ?? 0) <= 1);
  for (const t of once) tokenChecked.delete(tokenKey(t));
  renderTokens();
  setStatus('createStatus', once.length ? t('create.onceOff', { n: once.length }) : t('create.onceNone'), '');
});

$('btnCreate').addEventListener('click', () => {
  previewRevealed = true; // 미리보기 버튼 역할: 생성할 색 외 토큰을 펼침
  if (!tokens.length) {
    // 추출 전에 눌러도 동작: 추출을 자동 실행하고, 결과 도착 후 생성 미리보기까지 이어감.
    // (색은 colorRevealed가 false라 노출 안 함 — 추출 버튼의 역할)
    pendingCreatePreview = true;
    send({ type: 'EXTRACT' });
    return;
  }
  tidyNumbers(); // #19: 격자 8 스냅을 먼저 — 미리보기에 정리된 수치가 보이게
  renderTokens();
  const base = Number(($('base') as HTMLInputElement).value) || 16;
  createFrom = 'tokens';
  send({ type: 'CREATE_TOKENS', tokens: tokensToCreate(), base, preview: true, ...pickGlobalOnly(), ...pickBrandOpt() }); // UX1: 미리보기 먼저
});

$('btnCreateApply').addEventListener('click', () => {
  if (!tokens.length) return;
  const base = Number(($('base') as HTMLInputElement).value) || 16;
  createFrom = 'tokens';
  send({ type: 'CREATE_TOKENS', tokens: tokensToCreate(), base, ...pickGlobalOnly(), ...pickBrandOpt() }); // 확인 후 실제 적용
});

// base는 비-px 값(rem·%·em)을 px로 환산하는 기준이라 미리보기 결과가 base에 따라 달라진다.
// 미리보기를 본 뒤 base만 바꾸면 옛 기준 요약이 남은 채 ‘적용’이 새 base로 실행돼 어긋나므로,
// 즉시 ‘적용’을 감추고 새 base로 미리보기를 다시 돌린다(미리보기는 변수를 만들지 않는 읽기).
let basePreviewTimer = 0;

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
      grid: tidyGrid(),
    });
  }, 350);
}

($('base') as HTMLInputElement).addEventListener('input', saveSettings);
($('depth') as HTMLInputElement).addEventListener('input', saveSettings);
($('grid') as HTMLInputElement).addEventListener('input', saveSettings);

($('base') as HTMLInputElement).addEventListener('input', () => {
  const applyBtn = $('btnCreateApply') as HTMLButtonElement;
  if (applyBtn.style.display === 'none') return; // 아직 미리보기 전 — 무효화할 결과가 없음
  applyBtn.style.display = 'none';
  const base = Number(($('base') as HTMLInputElement).value) || 16;
  setStatus('createStatus', t('create.baseChanged', { base }), '');
  clearTimeout(basePreviewTimer);
  basePreviewTimer = window.setTimeout(() => {
    if (!tokens.length) return;
    createFrom = 'tokens';
    send({ type: 'CREATE_TOKENS', tokens: tokensToCreate(), base: Number(($('base') as HTMLInputElement).value) || 16, preview: true, ...pickGlobalOnly(), ...pickBrandOpt() });
  }, 350); // 타이핑 중 매 키마다 보내지 않도록
});


/* 「색 변수 만들기」 — 이 단계의 결론. 역할 입력을 시맨틱 매핑에 반영하고, 색 토큰만
   Global(hue)로 만든 뒤 결과가 오면 역할 별칭(Semantic)까지 이어서 만든다(#3·#10).
   팔레트로 만든 색이면 이전 팔레트 색을 함께 정리한다(replacePalette). */
$('btnColorVars').addEventListener('click', () => {
  const colors = tokens.filter((t) => t.category === 'color');
  if (!colors.length) return; // 빈 상태는 잠금(updateEmptyLocks)이 사유를 띄운다 — 여기 오지 않는다
  // 색 목록이 정한 역할을 매핑에 싣는다(2.5 카드는 숨김이라 이 textarea가 단일 출처).
  // 통째로 갈아끼우면 추출 때 채워 둔 간격·크기·타이포 역할이 같이 날아간다 — 색만 덮어쓴다.
  setSemMapText(colorAuthoritativeRoles(Number(($('base') as HTMLInputElement).value) || 16));
  createFrom = 'colors';
  send({
    type: 'CREATE_TOKENS',
    tokens: colors,
    base: Number(($('base') as HTMLInputElement).value) || 16,
    ...pickGlobalOnly(),
    ...pickBrandOpt(),
  });
  setStatus('colorStatus', t('common.applyingVars'), '');
});

$('btnSemantics').addEventListener('click', () => {
  const map: Record<string, string> = {};
  for (const line of ($('semMap') as HTMLTextAreaElement).value.split('\n')) {
    const m = /^\s*([^=]+?)\s*=\s*(.+?)\s*$/.exec(line);
    if (m) map[m[1]] = m[2];
  }
  if (!Object.keys(map).length) {
    setStatus(semStatusTarget, t('semantic.formatHint'), 'warn');
    return;
  }
  send({ type: 'CREATE_SEMANTICS', map });
});

/* ---------- 2.6 · 텍스트 스타일 (Phase C) ---------- */
/** 폰트는 행별 폰트 셀로 보존(스캔 행 읽기 전용). 수동 행/폴백의 기본 패밀리만 상수로 둔다. */
const DEFAULT_TS_FAMILY = 'Inter';

/** 표 1행 생성(스펙 → 입력 행). 폰트는 행별 셀로 보존(패밀리가 행마다 다를 수 있음).
   locked=true(스캔 행): 폰트·크기·행간·자간·스타일은 읽기 전용(이미 디자인된 사실) — 이름(role)만 편집. */
/* #17: 텍스트 스타일은 표가 아니라 리스트다. 열 폭을 두고 폰트·크기·행간·자간이 싸우는 대신
   이름(편집) · 요약 한 줄 · ×N 배지로 읽는다. 스캔 값은 어차피 편집 대상이 아니라 요약이면 되고,
   ×N을 누르면 그 글자들을 캔버스에서 선택한다(1개면 그리로 이동). */

/** 편집 중인 스타일 목록 — 카드가 곧 편집기라 이름 외에는 이 배열이 단일 출처다. */
let tsSpecs: TextStyleSpec[] = [];
/** 앵커 없는 소수 크기 후보(TEXT_STYLE_CANDIDATES.decimalRows) — 만들지 않는 흐린 카드(ia-v4 §4.3 "소수 크기 줄"). 수에 넣지 않는다. */
let tsDecimal: StyleCluster[] = [];
/** 후보 읽기를 했는가 — [등록] 0개 잠금(`textStyle.noRegistrable`)은 "읽었는데 흐린 줄만 있음"일 때만. */
let tsRead = false;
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

/**
 * 값을 고칠 수 있는 행인가 — 텍스트를 못 찾아 채운 기본 램프.
 * 스캔 행은 캔버스에서 읽은 사실이라 읽기 전용으로 둔다(고치면 화면과 스타일이 어긋난다).
 * 두 부류 모두 세고 있는 글자(count)도, 이미 묶인 스타일(boundStyleId)도 없다.
 */
function isEditableTextRow(s: TextStyleSpec): boolean {
  return !s.boundStyleId && !(s.count ?? 0);
}

/** 값 입력 줄 — 스캔 행 요약과 같은 순서(`폰트 · 크기 / 행간 / 자간 · 굵기`). */
function textStyleEditRow(s: TextStyleSpec): HTMLElement {
  const row = document.createElement('div');
  row.className = 'ts-edit';
  const sep = (ch: string): HTMLElement => {
    const el = document.createElement('span');
    el.className = 'ts-sep';
    el.textContent = ch;
    return el;
  };
  const text = (cls: string, width: string, value: string, title: string, set: (v: string) => void): HTMLInputElement => {
    const el = document.createElement('input');
    el.type = 'text'; // 명시해야 기본 입력 스타일(input[type="text"])이 걸린다
    el.className = cls;
    el.value = value;
    el.title = title;
    if (width) el.style.width = width;
    el.addEventListener('input', () => set(el.value));
    return el;
  };
  const num = (width: string, value: number, title: string, min: string, set: (n: number) => void): HTMLInputElement => {
    const el = document.createElement('input');
    el.type = 'number';
    el.step = 'any';
    if (min) el.min = min;
    el.value = String(value);
    el.title = title;
    el.style.width = width;
    el.addEventListener('input', () => {
      const v = Number(el.value);
      if (el.value !== '' && isFinite(v)) set(v);
    });
    return el;
  };

  row.appendChild(text('ts-family', '', s.family, t('ts.family'), (v) => (s.family = v)));
  row.appendChild(sep('·'));
  row.appendChild(num('40px', s.fontSize, t('ts.size'), '1', (n) => (s.fontSize = n)));
  row.appendChild(sep('/'));
  // 행간·자간을 손으로 넣으면 %가 아니라 px다 — 남아 있던 %는 지워야 요약과 등록이 어긋나지 않는다.
  row.appendChild(num('44px', s.lineHeight, t('ts.lineHeight'), '0', (n) => {
    s.lineHeight = n;
    delete s.lineHeightPercent;
  }));
  row.appendChild(sep('/'));
  row.appendChild(num('44px', s.letterSpacing, t('ts.letterSpacing'), '', (n) => {
    s.letterSpacing = n;
    delete s.letterSpacingPercent;
  }));
  row.appendChild(sep('·'));
  row.appendChild(text('', '72px', s.style, t('ts.weight'), (v) => (s.style = v)));
  return row;
}

function textStyleCard(s: TextStyleSpec): HTMLElement {
  const name = document.createElement('input');
  name.value = s.name;
  name.placeholder = t('textStyle.namePlaceholder');
  const kept = { name: s.name, step: s.step }; // 크기 단계(12.12 N-D2)는 지은 이름 그대로일 때만 — 고친 이름은 스타일 이름 전체로 역할 변수를 짓는다
  name.addEventListener('input', () => {
    s.name = name.value;
    if (kept.step && s.name.trim() === kept.name) s.step = kept.step;
    else delete s.step;
  });
  if (s.boundStyleId) {
    name.classList.add('ts-bound');
    name.title = t('textStyle.nameBoundTip');
  } else {
    name.classList.add('ts-new');
    name.title = t('textStyle.nameNewTip');
  }

  // 고칠 수 있는 행은 요약 대신 그 값을 그대로 입력칸으로 — 같은 자리, 같은 순서.
  const editable = isEditableTextRow(s);
  const card = resultCard(editable ? { title: name } : { title: name, summary: tsSummary(s), summaryMono: true });
  if (editable) card.appendChild(textStyleEditRow(s));

  // 스캔 줄(쓰는 글자가 있는 줄)은 줄 끝에 아무것도 없다 — ×n 배지(§6 결정 B)와 KRDS 크기 표시(§4)를 없앴다.
  const scanned = (s.count ?? 0) > 0 && !!s.nodeIds?.length;
  if (!scanned) {
    // 램프 행은 셀 글자가 없다 — 대신 지울 수 있어야 한다.
    const del = document.createElement('button');
    del.className = 'link ds-btn--link';
    del.textContent = t('textStyle.rowDelete');
    del.addEventListener('click', () => {
      tsSpecs = tsSpecs.filter((x) => x !== s);
      renderTextStyles();
    });
    (card.querySelector('.r-top') as HTMLElement).appendChild(del);
  }
  return card;
}

/** 스캔만 알 수 있는 부가 정보 — 표를 편집해도 그 스캔의 사실이라 남는다(이름 출처·경고). */
let tsScanNote = { namePart: '', warnings: [] as string[] };

/** 소수 크기 흐린 카드(ia-v4 §4.3 "소수 크기 줄") — 이름 입력 자리에 회색 사유, 아래 줄 값 요약. 입력 · [삭제] 없음. */
function decimalCard(c: StyleCluster): HTMLElement {
  const card = resultCard({ title: t('textStyle.decimalRow'), summary: tsSummary(c), summaryMono: true });
  card.classList.add('ts-decimal');
  return card;
}

function renderTextStyles(): void {
  renderChunked($('tsList'), withDecimals(tsSpecs, tsDecimal), (x) => ('decimal' in x ? decimalCard(x.decimal) : textStyleCard(x)));
  updateEmptyLocks(); // [등록] 0개 잠금(흐린 줄만 있음)
  if (!tsSpecs.length) {
    setTsStatus('', ''); // 마지막 행까지 지웠다 — 남은 개수 요약은 거짓말이 된다
    return;
  }
  // 개수는 상태줄 한 곳에서만 — 제목 배지(#tsCount)는 걷었다(ui.html 주석 참고).
  // 표에서 세므로 줄 삭제가 바로 반영된다(스캔 시점 스냅샷이던 옛 상태줄의 문제).
  const fresh = tsSpecs.filter((s) => !s.boundStyleId).length;
  setTsStatus(
    t('textStyle.scanSummary', { a: fresh, b: tsSpecs.length - fresh }) +
      tsScanNote.namePart +
      t('textStyle.scanLhPct', { n: tsSpecs.filter((s) => s.lineHeightPercent).length }) +
      t('textStyle.scanLsPct', { n: tsSpecs.filter((s) => (s.letterSpacingPercent ?? 0) !== 0).length }) +
      (tsScanNote.warnings.length ? ' · ' + tsScanNote.warnings.join(' ') : ''),
    tsScanNote.warnings.length ? 'warn' : 'ok',
  );
}

/** 등록에 넘길 스펙 — 이름이 빈 행은 뺀다. */
function readTextStyleRows(): TextStyleSpec[] {
  // 폰트가 빈 채로 넘어가면 code가 createTextStyle로 스타일을 먼저 만든 뒤
  // loadFontAsync({family:''})에서 던져, 값도 변수도 없는 껍데기 스타일이 파일에
  // 영구히 남는다. 편집 행은 입력칸을 그대로 s.family에 쓰므로(지우면 '') 여기서 받는다.
  return tsSpecs
    .filter((s) => s.name.trim())
    .map((s) => ({
      ...s,
      name: s.name.trim(),
      family: s.family?.trim() || DEFAULT_TS_FAMILY,
      style: s.style?.trim() || 'Regular',
    }));
}

/** 마지막 스캔에 실어 보낸 nodeIds(§4.3 "타이포 등록") — [등록]의 바로 연결 대상. */
let tsScanIds: string[] | null = null;
$('btnScanText').addEventListener('click', () => {
  // 기준 nodeIds, 없으면 지금 선택, 둘 다 없으면 nodeIds 없이(코드가 선택을 읽음).
  const ids = baseline?.ids.length ? baseline.ids : curSel.ids.length ? curSel.ids : null;
  tsScanIds = ids ? ids.slice() : null;
  send(ids ? { type: 'SCAN_TEXT_STYLES', nodeIds: ids } : { type: 'SCAN_TEXT_STYLES' });
  renderTsLink();
});
/** [✓] 레이어에 바로 연결 — 기억한 nodeIds가 없으면 잠금. */
function renderTsLink(): void {
  setLock($('tsLinkNow') as HTMLInputElement, tsScanIds ? null : 'prereq', t('textStyle.linkNeedScan'));
}
// 스캔 후 액션 — 눌러야 생기는 이름이라, 스캔이 표를 채우기 전엔 잠가 둔다(TEXT_STYLE_CANDIDATES에서 해제).
$('btnTsRowLabels').addEventListener('click', () => {
  setTsStatus(t('textStyle.renaming'), 'ok');
  send({ type: 'NAME_TEXT_STYLES_BY_ROW' });
});

/** 타이포 상태 줄(#tsStatus) — KRDS 크기 꼬리는 없앴다(docs/text-style-krds.md §4). tip = 알림 목록 툴팁. */
function setTsStatus(text: string, cls: 'ok' | 'warn' | '', tip?: string): void {
  setStatus('tsStatus', text, cls, tip);
}
/** 이 파일의 로컬 텍스트 스타일 이름(TEXT_STYLE_CANDIDATES.existing) — 기본 램프의 예약 이름. */
let tsExistingNames: string[] = [];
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
  const box = openModal(unusedTitle, unusedBody, [cancel], () => opener, () => {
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
$('btnTextStyles').addEventListener('click', () => {
  const styles = readTextStyleRows();
  if (!styles.length) {
    setTsStatus(t('textStyle.needSpecs'), 'warn');
    return;
  }
  // 바로 연결(§4.3 "타이포 등록", 2026-11-10 A+C) — 켜져 있고 스캔 대상이 있으면 등록하면서 그 글자에 붙인다.
  const link = ($('tsLinkNow') as HTMLInputElement).checked && !!tsScanIds;
  send(link ? { type: 'CREATE_TEXT_STYLES', styles, applyTo: tsScanIds! } : { type: 'CREATE_TEXT_STYLES', styles });
});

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
/** 다른 작업 중이라 미룬 사용자 찾기의 기준 — 그 작업이 끝나면 사용자 찾기로 보낸다(만들기 카드 mcDeferUserFor와 같게). */
let selFindDeferUserFor: string | null = null;
let bindTsPending = false;
/** 찾기 실행 — 변수 찾기(APPLY preview) + 텍스트 스타일 미리보기. silent = 조용한 읽기(§7) — 진행률 · 테두리 없이. */
function runBindPreview(silent = false): void {
  bindHereSel = false;
  bindLeftSince = false;
  // 찾기 대상 = 목록 기준(IA v4 §2.5) — 플러그인이 만든 선택이어도 기준으로 센다.
  const base = baseline ?? curSel;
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
    bindCandidates = [];
    bindCounts = undefined;
    bindMake = [];
    bindSkips = [];
    bindSkipLayers = {};
    bindSkipReasons = {};
  }
  bindPreviewSel = base.ids.slice();
  renderBindChrome();
}
/** 두 응답이 다 왔다 — 결과를 그리고 카드 1을 맞춘다. */
function bindFindSettle(): void {
  if (bindVarPending || bindTsPending) return;
  bindPreviewed = true;
  selFindFor = bindPreviewSel ? bindPreviewSel.join(',') : null;
  selFindInFlight = false;
  if (selFindFor === selFindUserBase) markReadFull(selFindUserBase); // 첫 화면 [읽기]의 찾기가 끝까지 끝남(F-D5 · R9-D1)
  selFindUserBase = null;
  renderBindTree();
  // 텍스트 스타일만 모습에서 후보가 없으면 첫 화면으로(§4.2 상태표).
  if (activeTab === 'select' && selSub === 'bind' && bindTsOnly() && !bindTsRows.length) showSelSub('home');
  renderSelHome();
  // 만들기 화면 버튼의 p에는 지금 기준 찾기 결과의 t가 든다(§2.9 버튼 표) — 찾기가 끝나면 버튼을 다시 그린다.
  if (activeTab === 'select' && selSub === 'make' && !mkRunning && !mkResults && !mkEditSig) renderMakeScreen();
}

$('btnApplyConfirm').addEventListener('click', () => {
  // #6: 켠 변수의 곳만 직접 연결(WYSIWYG). 플러그인이 각 자리를 다시 확인한다.
  const eff = bindTsOnly() ? [] : effCandidates();
  const items = eff
    .filter((c) => bindChecked.has(candKey(c)))
    .map((c) => ({ nodeId: c.nodeId, field: c.field, index: c.index, variableId: c.variableId, ...(c.newRole ? { newRole: c.newRole } : {}), ...(c.mainId ? { mainId: c.mainId } : {}), ...(c.pillFrom != null ? { pillFrom: c.pillFrom } : {}), ...(c.scopeAdd ? { scopeAdd: c.scopeAdd } : {}), ...(c.fromId ? { fromId: c.fromId } : {}) }));
  const textStyles = bindTsRows.filter((r) => !bindTsOff.has(r.styleId)).map((r) => ({ styleId: r.styleId, nodeIds: r.nodeIds, ...(r.mainIds?.some(Boolean) ? { mainIds: r.mainIds } : {}) }));
  if (!items.length && !textStyles.length) return;
  startLink({ items, textStyles });
});
/** 연결 보내기 — 진행 줄을 열고 "연결 중" 플래그를 세운다(§4.6 "찾기 · 연결의 수"). [다시 시도]도 이 길로. */
function startLink(job: LinkJob): void {
  if (bindLinking) return;
  // [다시 시도]는 버튼 잠금을 거치지 않는다 — 같은 사유로 여기서 막는다(다른 쓰기 작업 중 → [🔗 연결] 전제).
  const other = otherWriteOp();
  if (other) { setStatus('applyStatus', t('bind.waitOp', { op: other }), 'warn'); return; }
  updateBindApply();
  const confirm = $('btnApplyConfirm');
  if (isLocked(confirm)) { setStatus('applyStatus', confirm.dataset.lockMsg ?? '', 'warn'); return; }
  lastLinkItems = job;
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

$('btnVerify').addEventListener('click', () => {
  const key = ($('licenseKey') as HTMLInputElement).value.trim();
  if (!key) {
    setStatus('licenseStatus', t('license.needKey'), 'warn');
    return;
  }
  setStatus('licenseStatus', t('common.verifying'), '');
  void verifyAndReport(key);
});

/* ---------- 라이선스 검증 (UI에서 수행 — WebCrypto·fetch 가용) ---------- */
function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const bin = base64UrlToString(s);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xff;
  return out;
}

/** ES256(JWT) 서명 검증 — UI 아이프레임의 WebCrypto 사용. */
async function subtleVerify(signingInput: string, signatureB64: string, alg: string): Promise<boolean> {
  if (alg !== LICENSE_ALG) return false;
  const key = await crypto.subtle.importKey(
    'jwk',
    LICENSE_PUBLIC_JWK as JsonWebKey,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  );
  const data = new TextEncoder().encode(signingInput);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64urlToBytes(signatureB64), data);
}

/** 검증 서버 호출 + 서명/클레임 검증 → 결과를 code로 보고(code가 캐시·적용).
 *  instanceId: 이전 활성화에서 받아 캐시에 보관한 기기 식별자(있으면 같은 기기로 validate). */
async function verifyAndReport(key: string, instanceId?: string): Promise<void> {
  let json: unknown;
  try {
    const resp = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, pluginId: PLUGIN_ID, instanceId }),
    });
    // 네트워크 도달 이후의 실패는 '오프라인'이 아니다 — grace 유지로 페일오픈되지 않게 여기서부터 분리한다.
    json = await resp.json().catch(() => null);
  } catch {
    // fetch 자체 실패(DNS·연결·CORS)만 오프라인 → 기존 캐시를 grace로 유지.
    // 문구는 넘기지 않는다 — offline이면 code가 자기 문구(license.noteGrace · noteOffline)를 쓴다.
    send({ type: 'LICENSE_VERIFIED', key, result: { ok: false, offline: true } });
    return;
  }

  let result: VerifyResult;
  try {
    // 서명 토큰(JWT)만 신뢰한다 — 서명 없는 평문 응답은 페이월 우회 경로라 수용하지 않는다(M2.1).
    const ext = extractSignedToken(json);
    if (!ext.ok) {
      // 서버 거부 사유(code)는 그대로 넘긴다. 머리말("검증 실패:")은 붙이지 않는다 — 화면 줄은 code가 고른다.
      send({ type: 'LICENSE_VERIFIED', key, result: ext.code ? { ok: false, error: ext.error, code: ext.code } : { ok: false, error: ext.error } });
      return;
    }
    const parsed = await verifyLicenseToken(ext.token, Date.now(), { issuer: LICENSE_ISS, audience: LICENSE_AUD }, subtleVerify);
    result = parsed.ok
      ? { ok: true, tier: parsed.tier, expiresAt: parsed.expiresAt, instanceId: pickInstanceId(json, instanceId) }
      : { ok: false, error: parsed.error };
  } catch (e) {
    // 서명·클레임·응답 형식 오류 → offline 아님(검증 실패로 확정 처리).
    result = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  send({ type: 'LICENSE_VERIFIED', key, result });
}

/** 라이선스 키 제거 시 이 기기의 LS 활성화 슬롯을 반납(best-effort). 실패해도 로컬 제거는 진행됨. */
async function deactivateInstance(key: string, instanceId: string): Promise<void> {
  try {
    await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'deactivate', key, instanceId, pluginId: PLUGIN_ID }),
    });
  } catch {
    /* 오프라인 등 실패는 무시 — 슬롯은 만료/재활성화로 회수됨. */
  }
}

/* ---------- 유료(Paid) 기능 게이트 ----------
   Free/Paid 2티어. Paid에서 해금: 팔레트·토큰 생성(미리보기+적용)·다크 테마 생성·시맨틱·
   텍스트 스타일.
   Free: 추출·색 정리·바인딩·리네임·내보내기. */
const PAID_LOCK = '🔒'; // 와이어의 잠금 배지는 자물쇠 하나 — 사유는 버튼·배지 툴팁(setLockTitle)
// 사전 잠금 대상 유료 버튼 전체(시맨틱은 전제 가드와 결합돼 아래에서 별도 처리).
// 미리보기도 함께 잠근다: '적용'이 Paid인 카드에서 미리보기만 열어두면, 눌러도 적용이 회색이라
// 이유를 알 수 없는 막다른 길이 된다. 브랜드 팔레트(도구 탭 — ia-v4 §4.11a "S-6b")는 무료다
// (2026-11-18 — ia-v4 §4.3a "브랜드 팔레트 무료": 무료의 [색 변수 만들기]가 Global 색만 만든다).
const PAID_FIELDS = [
  // [색 변수 만들기] · 토큰 [미리보기] · [적용]은 무료(Global만 — F8)
  'btnScanText', 'btnTextStyles', // 스캔(미리보기)도 잠금 — 등록이 Paid라 스캔만 열면 막다른 길
  'btnGenDark', // 다크 Global을 새로 만드니 토큰 생성과 같은 등급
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
  // 색 카드는 Free('선택에서 추출')와 Paid('팔레트 생성'·'색 변수 만들기')가 한 툴바에 섞여
  // 있어 카드 배지만으로는 어느 쪽이 잠긴 건지 알 수 없다 → 두 버튼 모두에 자물쇠를 붙인다
  // (와이어 rev k). 400px에서 툴바가 두 줄이 되는 건 감수 — 결론 버튼의 잠금이 먼저다.
  for (const id of ['darkLock', 'semLock', 'tsLock']) {
    $(id).textContent = isPaid ? '' : PAID_LOCK;
  }
  // 색 변수화 · 토큰 만들기 · 브랜드 팔레트는 무료(F8 · ia-v4 §4.3a) — 🔒 없음(색 카드 제목의 🔒도 — F-D9).
  for (const id of ['paletteLock', 'colorVarsLock', 'createLock']) $(id).textContent = '';
  renderToolRows(); // 도구 목록 🔒(ia-v4 §4.11a "S-6b" — 다크 · 텍스트 스타일, 무료만)
  // 다크 채우기는 Paid에 더해 플러그인 Global이 있어야 한다. PAID_FIELDS 루프가
  // 방금 disabled를 티어만 보고 덮었으니, 전제를 여기서 다시 적용해야 한다(순서 의존).
  refreshDarkPrereq();

  // 전제 미충족 가드(#11) — Global 없으면 시맨틱 매핑, 바인딩 변수 없으면 바인딩을 잠근다.
  setPrereq('btnSemantics', 'semPrereq', hasGlobal, t('semantic.needGlobal'));
  if (!isPaid) setLock($('btnSemantics'), 'paid'); // 유료 잠금이 전제보다 우선(§2.3)
  renderBindPrereq();
  updateEmptyLocks(); // 빈 상태 잠금 · 주 버튼 — 유료 잠금 뒤에(유료가 먼저, ia-v4 §4.3a-2)
}

/* ---------- 빈 상태 잠금 · 주 버튼(ia-v4 §4.3a-2 — 색 카드만) ----------
   할 것이 없을 때 누르면 아무 일도 없던 실행 버튼을 전제 잠금으로 두고, 그때는 찾기 · 추출 버튼을 주 버튼으로.
   유료 잠금이 먼저다(무료는 PAID_FIELDS 루프의 'paid' 그대로). 잠긴 버튼에는 primary를 두지 않는다 —
   판정은 dataset.baseLock(유료 · 전제)만 본다. 대기 잠금(setWait)은 잠깐이라 주 버튼을 옮기지 않는다. */
const baseLocked = (el: HTMLElement): boolean => !!el.dataset.baseLock;
/** 유료 잠금이 아니면 전제 잠금을 걸거나 푼다. */
function setEmptyLock(el: HTMLElement, msg: string | null): void {
  if (el.dataset.baseLock === 'paid') return; // 유료 잠금이 이미 걸려 있다(updateGates) — 그 버튼만 건너뛴다(F8)
  setLock(el, msg ? 'prereq' : null, msg ?? '');
}
/** 후보 가운데 처음으로 잠기지 않은 버튼 하나에 primary — 나머지는 끈다. */
function setCardPrimary(all: HTMLElement[], order: HTMLElement[]): void {
  const pick = order.find((el) => !baseLocked(el)) ?? null;
  // 그 카드에 [다시 시도]가 있는 오류 상자가 떠 있으면 primary를 달지 않고 판정만 기억한다(C-D14 — 상자가 사라질 때 되돌림).
  const card = all[0] ? cardOf(all[0]) : null;
  const held = !!retryIn(card);
  for (const el of all) {
    if (held) {
      el.classList.remove('primary', 'ds-btn--primary');
      if (el === pick) el.dataset.primaryHeld = '1';
      else delete el.dataset.primaryHeld;
    } else {
      el.classList.toggle('primary', el === pick);
      el.classList.toggle('ds-btn--primary', el === pick);
      delete el.dataset.primaryHeld;
    }
  }
}
/** 색 단계의 보이는 색이 있는지 — 색 목록이 숨어 있으면(토큰 단계 [미리보기]만으로 추출) 보지 못한 색이다. */
const colorsVisible = (): boolean => colorRevealed && tokens.some((tk) => tk.category === 'color' && typeof tk.value === 'string');
function updateEmptyLocks(): void {
  // 타이포 [등록] — 읽었는데 흐린 줄(소수 크기)만 있으면 0개 잠금(ia-v4 §4.3 "소수 크기 줄"). 유료 잠금이 먼저(setEmptyLock이 건너뜀).
  setEmptyLock($('btnTextStyles'), tsRead && !tsSpecs.length && tsDecimal.length ? t('textStyle.noRegistrable') : null);
  // 색
  const extract = $('btnExtract');
  const colorVars = $('btnColorVars');
  setEmptyLock(colorVars, colorsVisible() ? null : t('color.needColors'));
  setCardPrimary([extract, colorVars], baseLocked(colorVars) ? [extract] : [colorVars, extract]);
}

/** 유료 잠금 사유를 툴팁으로. 원래 문구(기능 설명)는 dataset에 1회 백업해 보존·복원한다. */
function setLockTitle(el: HTMLElement, locked: boolean): void {
  if (el.dataset.baseTip === undefined) el.dataset.baseTip = el.getAttribute('title') ?? '';
  const base = el.dataset.baseTip;
  // 툴팁은 기존 설명 뒤에 " · 유료 기능 · 설정 › 라이선스"를 붙인다(IA v3 §2.3).
  const note = t('lock.tipSuffix');
  el.setAttribute('title', locked ? (base ? `${base} · ${note}` : note) : base);
  reapplyWaitTip(el);
}
/** 툴팁을 새로 쓴 뒤 — 연결 중 대기 꼬리가 있었으면 다시 붙인다(§4.6 "연결 중의 다른 일"). */
function reapplyWaitTip(el: HTMLElement): void {
  if (!el.dataset.wait) return;
  delete el.dataset.waitTail;
  setWait(el, el.dataset.wait, el.dataset.waitTarget ?? '');
}

/** 전제 충족 여부로 버튼 활성/안내(+바로가기) 토글. */
function setPrereq(btnId: string, noticeId: string, okRaw: boolean, msg: string): void {
  // 첫 PREREQ_STATE 전에는 '모름' — 변수가 있는 파일에서도 '먼저 토큰을 생성…' 경고가 번쩍이고
  // 카드 높이가 출렁이지 않게, 모를 때는 경고를 띄우지 않고 버튼도 막지 않는다.
  const ok = okRaw || !prereqKnown;
  setLock($(btnId), ok ? null : 'prereq', msg);
  const notice = $(noticeId);
  notice.style.display = ok ? 'none' : '';
  const text = notice.querySelector('.prereq-text');
  if (text) text.textContent = ok ? '' : msg;
}

/** 전제 미충족 안내의 ‘토큰 생성으로’ 바로가기 — 토큰 탭으로 이동 + 생성 카드 포커스. */
function goToCreate(): void {
  showPick('token'); // 토큰 생성은 '토큰' 단계에 있다 — 단계를 안 맞추면 빈 화면으로 보낸다
  $('createCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
  ($('btnCreate') as HTMLButtonElement).focus();
}

/* ---------- 다크 테마 생성 ---------- */
// 문서의 3계층 변수 목록 — 다크 카드가 컬렉션·모드 선택지를 여기서 읽는다(값 편집은 Figma Variables 몫).
let allVars: VarInfo[] = [];
/** GET_VARIABLES 응답을 한 번이라도 받았는지 — 다크 카드가 ‘목록 미로드’와 ‘토큰 없음’을 구분한다. */
let varsLoaded = false;

// 대상 · 모드는 플러그인이 정한다(플러그인 Semantic, 기본 모드 → Dark — ia-v3 13.7 D-T2, 2026-11-20 "고르개 완전히 없앰").
// 카드는 전제(목록을 받았나 · 플러그인 Semantic이 있나)만 보고, 알림 띠는 PREREQ_STATE의 수 · D-T1 구조로 그린다.
/** 전제 판정 — "읽는 중" · "플러그인 Semantic 없음" 두 갈래와 버튼 잠금(ia-v4 §4.11 ② D-T2 블록). 그 밖이면 띠 숨김 · 잠금 없음. */
function refreshDarkPrereq(): void {
  const hasSemanticCol = allVars.some((v) => v.owned === 'semantic');
  const ok = varsLoaded && hasSemanticCol;
  // 유료 잠금이 전제보다 먼저(§2.3). 전제 사유는 아래 안내 문구와 같다.
  const notice = $('darkPrereq');
  const gotoCreate = $('darkPrereqGotoCreate') as HTMLButtonElement;
  notice.style.display = ok ? 'none' : '';
  const text = notice.querySelector('.prereq-text');
  if (!ok && text) {
    // 목록을 아직 안 받았으면 ‘토큰 없음’이 아니라 로딩 — 오안내(토큰 생성으로)를 막는다.
    if (!varsLoaded) {
      text.textContent = t('dark.prereqLoading');
      gotoCreate.style.display = 'none';
    } else {
      text.textContent = t('dark.prereqNoVars');
      gotoCreate.style.display = '';
    }
  }
  setLock($('btnGenDark'), !isPaid ? 'paid' : ok ? null : 'prereq', (text?.textContent ?? '') || t('status.noSelection'));
  renderDarkNotice();
}

/** 알림 띠 `#darkNotice`(ia-v4 §4.11 ② D-T2) — D-T1 구조(옮기기 전) · Dark 연결이 없는 역할. 전제 안내 띠가 보이는 동안은 숨긴다. */
function renderDarkNotice(): void {
  const el = $('darkNotice');
  const prereqShown = $('darkPrereq').style.display !== 'none';
  let text = '';
  if (!prereqShown) {
    if (darkOld) text = t('dark.needMigrate');
    else if (darkUnfilled > 0) text = t('dark.unfilled', { n: darkUnfilled });
  }
  el.textContent = text;
  el.hidden = !text;
}

$('btnGenDark').addEventListener('click', () => {
  setStatus('darkStatus', t('dark.running'), '');
  send({ type: 'GENERATE_DARK_MODE' });
});

/** 작은 창에서 받은 옮기기 확인 — 펼칠 때 띄운다. */
let darkMigrateLater: { lost: number } | null = null;
/** 옛 구조 옮기기 확인 팝업(ia-v4 §4.11 ②) — 처음 포커스 [취소], Esc = 취소. */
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
      setStatus('darkStatus', t('dark.running'), '');
      send({ type: 'GENERATE_DARK_MODE', migrate: true });
    },
    true,
  );
  // [취소] · Esc · 바깥 누름 — "만드는 중"을 지운다. 포커스는 [다크 만들기](returnFocus).
  openModal(t('dark.migrateTitle'), body, [cancel, go], () => btn, () => { if (!going) setStatus('darkStatus', '', ''); }, { focus: cancel });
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

$('btnClearLicense').addEventListener('click', () => {
  ($('licenseKey') as HTMLInputElement).value = '';
  send({ type: 'CLEAR_LICENSE' });
});

// 결제·구독 관리는 LemonSqueezy 위임 — URL은 code가 licenseConfig에서 해석해 openExternal로 연다.
// 목적지는 티어가 정한다: Free면 결제, Paid면 포털. 버튼이 하나라 클릭 시점의 isPaid를 읽는다
// (검증 직후 티어가 바뀌어도 다음 클릭부터 바로 반영된다).
$('btnLicenseLink').addEventListener('click', () =>
  send({ type: 'OPEN_LICENSE_LINK', target: isPaid ? 'portal' : 'purchase' }),
);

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
  if (makeTakes(msg)) return; // 만들기 화면의 reqId 응답(§4.3) — 값을 직접 고르기 처리기를 건드리지 않는다
  if (mcTakes(msg)) return; // 선택 탭 만들기 카드의 reqId 응답(§4.1) — 메인 처리기를 타지 않는다
  switch (msg.type) {
    case 'EXTRACT_RESULT': {
      tokens = msg.tokens;
      pickBrandPick = msg.brandPick; // 상태 이름의 브랜드 셈(ia-v3 12.13) — 값을 직접 고르기는 이것만 싣는다(붙은 자리 옮기기 없음)
      colorsCreated = false;
      resetTokenChecked(); // 새 추출 = 새 집합 → 전체 선택으로 시작
      clearNumTidy(); // 이전 추출의 정리 스냅샷으로 되돌아가지 않게
      // #3: 추출 색을 hue-Global 이름으로 정규화. **이름만** 정리하고 색은 합치지 않는다 —
      // 같은 hue·단계에 떨어진 색은 `color/gray/100`, `color/gray/100-2`로 각자 변수가 된다.
      // (예전 N:1 병합은 합쳐진 색의 hex를 버려, 바인딩이 그 레이어를 `매칭 없음`으로 남겼다.
      //  "변수가 몇 개 더 생긴다"보다 "내 색이 연결 안 됐다/바뀌었다"가 훨씬 큰 불만이다.)
      huefyTokenColors(tokens);
      ($('btnCreateApply') as HTMLButtonElement).style.display = 'none'; // 토큰 집합 변경 → 새 미리보기 필요
      // #10: 추출 색에서도 시맨틱 매핑 추천(비어 있을 때만 — 사용자 편집 보존).
      suggestSemMapFrom(tokens);
      renderColorTable(); // colorRevealed면 색 표(추출 버튼이 켬)
      renderTokens(); // previewRevealed면 색 외 목록(미리보기 버튼이 켬)
      const colorN = tokens.filter((tk) => tk.category === 'color').length;
      $('selInfo').textContent = t('color.selInfo', { n: msg.selection, c: colorN, o: tokens.length - colorN });
      // 경고가 있으면 그걸, 없는데 빈손이면 최소한 빈손이라는 말을. 둘 다 아니면
      // renderColorTable이 쓴 요약 줄을 그대로 남긴다.
      // (#colorStatus는 #colorSection 밖이라 색이 0개여도 보인다.)
      if (msg.warnings.length) setStatus('colorStatus', msg.warnings.join(' '), 'warn');
      else if (!tokens.length) setStatus('colorStatus', t('color.extractEmpty'), 'warn');
      if (pendingCreatePreview) {
        // ‘미리보기’가 추출을 유발 → 추출 완료 후 생성 미리보기까지 이어감.
        pendingCreatePreview = false;
        tidyNumbers(); // #19: 버튼 경로와 같게 격자 8 스냅 후 미리보기
        renderTokens();
        const base = Number(($('base') as HTMLInputElement).value) || 16;
        createFrom = 'tokens';
        send({ type: 'CREATE_TOKENS', tokens: tokensToCreate(), base, preview: true, ...pickGlobalOnly(), ...pickBrandOpt() });
      }
      break;
    }
    case 'SELECTION_STATE': {
      lastSelCount = msg.count;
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
      if (!tokens.length) renderTokens(); // 선택 변화에 맞춰 빈 상태 문구 갱신
      renderMakeNoSel(); // 선택 변화에 맞춰 만들기 화면의 선택 없음 안내 갱신
      break;
    }
    case 'CREATE_RESULT': {
      const applyBtn = $('btnCreateApply') as HTMLButtonElement;
      if (msg.preview) {
        // UX1: 변경 요약을 먼저 보여주고 ‘적용’ 버튼 노출.
        setStatus('createStatus', t('create.preview', { summary: msg.summary }), '');
        applyBtn.style.display = '';
      } else if (createFrom === 'colors') {
        // 「색 변수 만들기」 결과 — Global(hue)까지 끝났으니 역할 별칭(Semantic)을 이어서.
        createFrom = 'tokens';
        colorsCreated = true;
        const semMap = textToSemanticMap(($('semMap') as HTMLTextAreaElement).value);
        semStatusTarget = 'colorStatus'; // 이어지는 시맨틱 결과는 방금 누른 색 카드에 뜬다
        if (!wizardRunning && isPaid && Object.keys(semMap).length) { // 무료는 Global만 — Semantic 매핑을 보내지 않는다(F8)
          semStatusPrefix = msg.summary;
          send({ type: 'CREATE_SEMANTICS', map: semMap });
        }
        setStatus('colorStatus', msg.summary, 'ok');
        renderTokens(); // 토큰 단계의 '색 변수 N개 이미 생성됨' 안내 갱신
      } else {
        setStatus('createStatus', msg.summary, 'ok');
        applyBtn.style.display = 'none';
        // 2.5 카드 숨김(자동 흡수): 토큰 생성 적용 시 자동 추천 매핑으로 역할 별칭(Semantic)도 자동 생성.
        // 마법사는 자체 semantics 단계가 있어 제외(메인 핸들러와 동시 수신 → 이중 생성 방지).
        if (!wizardRunning && isPaid) { // 무료는 Global만 — Semantic 매핑을 보내지 않는다(F8)
          const semMap = textToSemanticMap(($('semMap') as HTMLTextAreaElement).value);
          semStatusTarget = 'createStatus'; // 이어지는 시맨틱 결과는 방금 누른 토큰 카드에 뜬다
          if (Object.keys(semMap).length) {
            semStatusPrefix = msg.summary;
            send({ type: 'CREATE_SEMANTICS', map: semMap });
          }
        }
      }
      break;
    }
    case 'PROGRESS':
      if (msg.op === 'unused' || msg.op === 'unused-delete') { onUnusedProgress(msg.op, msg.done, msg.total); break; }
      if (msg.op === 'bind' && !wizBindPending) updateApplyProgress(msg.done, msg.total); // UX6 — 마법사 연결의 진행은 연결 화면에 띄우지 않는다(§4.3)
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
        reentry.cancel(); // 찾는 동안 보류된 창 다시 들어옴 신호가 바로 4′를 끝내지 않게
        clearBindPreview();
        setStatus('applyStatus', '', '');
        notify(t('v4.readCancelled'), 'warning', { action: { label: t('v4.reread'), run: () => userFind() } });
      } else if (msg.preview) {
        // 찾은 곳을 변수 카드로. 처음에는 모든 변수를 켠다.
        const prev = bindCandidates;
        const prevChecked = new Set(bindChecked);
        bindCandidates = msg.candidates ?? [];
        bindMains = msg.mains ?? [];
        bindCounts = msg.counts as ReasonCounts | undefined;
        bindMake = msg.make ?? []; // 새로 만들 값(ia-v4 §2.9 S2-P7 — 카드의 n · q)
        bindNodeTypes = new Map((msg.nodes ?? []).map((x) => [x.id, x.type]));
        bindVarPending = false;
        bindChecked.clear();
        renderSkipReasons(msg.reasons ?? {});
        if (silent) {
          // 조용한 재계산: 스위치는 변수 단위로 이어받고, 달라졌을 때만 알린다(§4.6 ⑧). 건너뜀 펼침은 그대로.
          const r = carryRowChecks(prev, prevChecked, bindCandidates);
          for (const k of r.checked) bindChecked.add(k);
          if (bindSilentCarry && (r.added || r.removed)) notify(t('bind.candChanged', { a: r.added, b: r.removed }), 'info');
        } else {
          bindSkipsOpen = false;
          for (const c of bindCandidates) bindChecked.add(candKey(c));
        }
        setStatus('applyStatus', '', '');
        bindFindSettle();
      } else {
        // 연결 후(§4.2) — 첫 화면으로 돌아오고 Toast "{n}곳 연결 · ⌘Z로 되돌리기"(+ 건너뜀). 카드는 다시 읽는다.
        const n = msg.bound + (msg.textStylesApplied ?? 0);
        const m = msg.skipped + (msg.textStylesSkipped ?? 0);
        rememberMainsBound(msg.mainsBound ?? []); // 상태 줄 글은 그대로 — 메인 수는 카드 1 ✓ 아래 줄만(결정 B)
        clearBindPreview();
        setStatus('applyStatus', '', '');
        if (selSub === 'bind') showSelSub('home'); // 다른 탭에 있어도 하위 화면은 첫 화면으로(탭은 바꾸지 않음 — §4.2)
        // Global에서 바꾼 자리(ia-v4 §2.9a — SC-D58): "{n}곳 연결" 바로 뒤 · 건너뜀 앞
        notify(t('v4.linked', { n }) + (msg.swapped ? t('bind.swappedTail', { k: msg.swapped }) : '') + (m ? t('v4.linkedSkipped', { m }) : ''), 'success');
        selFindFor = null;
      }
      if (linkEnded) onBindLinkingChanged();
      if (!msg.preview) { selFindInFlight = false; renderSelHome(); }
      break;
    }
    case 'DELETED_UNBOUND':
      onDeletedUnbound(msg);
      break;
    case 'VAR_TABLE':
      onVarTable(msg);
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
    case 'SEMANTICS_RESULT':
      // 마법사가 돌려도 만들기 탭의 역할 카드에 결과를 남긴다 — 탭을 열었을 때 "무슨 일이 있었나"가 보여야 한다.
      setStatus(
        semStatusTarget,
        (semStatusPrefix ? `${semStatusPrefix} · ` : '') +
          t('semantic.result', { aliased: msg.aliased, created: msg.created, updated: msg.updated }) +
          (msg.missing.length ? t('semantic.missing', { names: msg.missing.join(', ') }) : '') +
          (msg.skippedManual ? t('create.sumManual', { n: msg.skippedManual }) : ''),
        msg.missing.length ? 'warn' : 'ok',
      );
      semStatusPrefix = '';
      break;
    case 'TEXT_STYLE_CANDIDATES': {
      // 「왼쪽 글자로 이름 채우기」는 스캔이 실제 표본을 물어왔을 때만 누를 것이 있다.
      // 램프 폴백(styles 0)은 캔버스에서 온 글자가 아니라 행 라벨을 찾을 데가 없다.
      ($('btnTsRowLabels') as HTMLButtonElement).disabled = !msg.styles.length;
      tsExistingNames = (msg.existing ?? []).map((e) => e.name); // 예약 이름(docs/text-style-krds.md §3.4 — 기본 램프)
      tsDecimal = msg.decimalRows ?? []; // 소수 크기 흐린 줄 — 이름 채우기 응답도 이 값대로 다시 그린다
      tsRead = true;
      if (!msg.styles.length && tsDecimal.length) {
        // 흐린 줄뿐 — 기본 램프로 가지 않는다(textStyle.fallbackRamp 없음). [등록]은 0개 잠금.
        tsSpecs = [];
        tsScanNote = { namePart: '', warnings: msg.warnings };
        renderTextStyles();
      } else if (msg.styles.length) {
        tsSpecs = msg.styles.map((x) => ({ ...x }));
        // 이름 출처는 「왼쪽 글자로 이름 채우기」를 누른 뒤에만 적는다 — 맨 스캔은 전부 크기 순이라
        // `왼쪽 글자 0`이 실패처럼 읽힌다. 와이어 상태 줄: 신규 · 등록됨 · 왼쪽 글자 · 크기 순.
        tsScanNote = {
          namePart: msg.labeled != null ? t('textStyle.nameSplit', { a: msg.labeled, b: msg.fallback ?? 0 }) : '',
          warnings: msg.warnings,
        };
        renderTextStyles(); // 상태줄까지 여기서 쓴다
      } else {
        tsSpecs = rampToSpecs(DEFAULT_TS_FAMILY, tsExistingNames);
        tsScanIds = null; // 기본 램프 — 붙일 글자가 없다
        renderTsLink();
        tsScanNote = { namePart: '', warnings: [] };
        renderTextStyles();
        // 램프는 스캔 결과가 아니라 폴백 — 개수 요약 대신 무슨 일이 있었는지를 덮어쓴다.
        setTsStatus(t('textStyle.fallbackRamp'), 'warn');
      }
      break;
    }
    case 'TEXT_STYLES_RESULT': {
      // 툴팁: 못 붙인 글자 사유별 수 → 빈 줄 → 알림 목록(IA v4 §4.3 "결과")
      const why = Object.entries(msg.applyReasons ?? {}).filter(([, n]) => (n ?? 0) > 0).map(([k, n]) => `${t('tsSkip.' + k)} ${t('v4.layerCount', { n })}`);
      const tsTip = [why.join('\n'), msg.missing.join('\n')].filter(Boolean).join('\n\n');
      setTsStatus(
        t('textStyle.registered', { n: msg.created + msg.updated, c: msg.created, u: msg.updated, b: msg.bound }) +
          (msg.applied ? t('textStyle.linkedN', { a: msg.applied }) : '') +
          (msg.applySkipped ? t('textStyle.linkSkipped', { k: msg.applySkipped }) : '') +
          // 알림은 경고와 분리 — 행간 %처럼 '의도된 미바인딩'을 미연결로 적으면 정상 동작이 경고로 읽힌다.
          (msg.notes.length ? ` · ${msg.notes.join(' · ')}` : '') +
          (msg.missing.length ? t('textStyle.missingN', { k: msg.missing.length }) : ''),
        msg.missing.length ? 'warn' : 'ok',
        tsTip || undefined,
      );
      break;
    }
    case 'TEXT_STYLES_PREVIEW': {
      // 텍스트 스타일 미리보기(§4.2) — 같은 찾기 차례의 응답만.
      if (msg.reqId !== bindTsReq || msg.reqId !== bindLatest) break;
      bindTsRows = msg.rows;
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
      hasGlobal = msg.hasGlobal;
      prereqLocalVars = (msg.tierVars ?? 0) + (msg.otherVars ?? 0);
      if (activeTab === 'select') queueMicrotask(readLayerLibUse); // 로컬 변수 0개가 확인되면 ② 판정용으로 읽는다
      darkUnfilled = msg.darkUnfilled ?? 0;
      darkOld = msg.darkOld ?? false;
      updateGates();
      break;
    case 'LICENSE_STATUS': {
      // 상태값(active/grace/expired)은 한국어로(결정 5-(b)). FREE/PAID는 그대로(§2.9 예외).
      const statusPart = msg.status ? t('license.srcKeyStatus', { status: t(`license.status.${msg.status}`) }) : '';
      const source =
        msg.source === 'key' ? t('license.srcKey', { statusPart }) : msg.source === 'dev' ? t('license.srcDev') : t('license.srcNone');
      const expPart = msg.expiresAt ? t('license.expires', { date: new Date(msg.expiresAt).toISOString().slice(0, 10) }) : '';
      $('licenseInfo').textContent = t('license.current', { tier: msg.tier.toUpperCase(), source, expPart });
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
      renderLicenseLink(); // 티어가 바뀌면 구매 버튼 글 · 툴팁도(B.21)
      break;
    }
    case 'EXPORT_RESULT': {
      const label = msg.format === 'css' ? 'CSS' : 'W3C JSON';
      // 변수가 없으면 껍데기만 남는다('{}' / ':root {}'). 빈 파일을 조용히 떨어뜨리면
      // 저장된 줄 알고 넘어가니, 파일 대신 이유를 말한다.
      if (!exportHasTokens(msg.content, msg.format)) {
        setStatus('exportStatus', t('export.empty'), 'warn');
        break;
      }
      saveExportFile(msg.content, msg.format);
      const saved = t('export.saved', { format: label, file: msg.format === 'css' ? 'tokens.css' : 'tokens.json' });
      // 같은 이름 Semantic을 Global 값만 냈거나 Global끼리 앞의 것만 냈으면 꼬리를 붙이고 경고색(ia-v3 §4.4)
      const tail = exportStatusTail(msg.clashes ?? [], msg.globalDupes ?? [], msg.globalDupesFrom);
      setStatus('exportStatus', tail ? `${saved} ${tail}` : saved, tail ? 'warn' : 'ok');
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
      ($('grid') as HTMLInputElement).value = String(msg.grid);
      break;
    }
    case 'VARIABLES': {
      varsLoaded = true;
      allVars = msg.vars;
      refreshDarkPrereq();
      // 만들기 탭이 비어 보이지 않게 — 파일에 이미 있는 변수 수를 카드 상태 줄에(목록은 다음 버전).
      if (!tokens.length) {
        const globals = allVars.filter((v) => v.tier === 1);
        const colors = globals.filter((v) => v.name.startsWith('color/')).length;
        const others = globals.length - colors;
        const roles = allVars.filter((v) => v.tier === 2).length;
        if (globals.length) {
          setStatus('colorStatus', t('color.fileVars', { n: colors, roles }), '');
          setStatus('createStatus', t('create.fileVars', { n: others }), '');
        }
      }
      break;
    }
    case 'DARK_MODE_RESULT': {
      if (msg.error) {
        setStatus('darkStatus', msg.error, 'warn');
        break;
      }
      if (msg.needMigrate) {
        // 만들기 화면 실행의 다크 단계는 팝업을 띄우지 않는다(⚠ wizard.seq.darkMigrate — 그 단계가 그린다).
        // 작은 창이면 펼칠 때 띄운다(작은 창에서는 팝업을 볼 수도 닫을 수도 없다 — A.25 구현 메모).
        if (!wizardRunning) {
          if (isMini) darkMigrateLater = msg.needMigrate;
          else openDarkMigrate(msg.needMigrate);
        }
        break;
      }
      const res = darkResultText(msg);
      setStatus('darkStatus', res.text, res.cls, res.tip);
      break;
    }
    case 'PREMIUM_REQUIRED': {
      // 기능에 맞는 카드 영역으로 라우팅 — 거부 안내는 사용자가 누른 카드에 떠야 한다.
      // IA v3: 잠금 사유는 Toast로(§2.3). 카드 상태 영역은 그 카드 작업의 결과 요약만 남긴다.
      showPaidReason();
      break;
    }
    case 'REQUEST_VERIFY':
      // code가 캐시된 키의 (재)검증을 요청 — 보관된 instanceId로 같은 기기에 validate 후 보고.
      void verifyAndReport(msg.key, msg.instanceId);
      break;
    case 'REQUEST_DEACTIVATE':
      // 키 제거 시 이 기기의 LS 활성화 슬롯 반납(best-effort).
      void deactivateInstance(msg.key, msg.instanceId);
      break;
    case 'ERROR': {
      /** 찾기 실패 때 연결 화면에서 포커스가 있던 요소(undefined = 찾기 실패 아님) — showError 뒤 [다시 시도]로 옮길지 가린다. */
      let failFocusWas: Element | null | undefined;
      // 고치기 저장 중 응답·표가 오지 않음(§4.4 고치기) — "저장됐을 수 있어요". 고치기 오류는 팝업 안에서만 알린다.
      if (msg.op === 'UPDATE_VARIABLE' && msg.reqId != null) clearUpdSaving(msg.reqId); // 저장 중 쓰기 잠금 풂(§4.11a ⑤)
      if (msg.op === 'UPDATE_VARIABLE' && msg.reqId != null && cellSave?.reqId === msg.reqId) cellMaybe(msg.reqId); // 칸 편집 창(§4.6 V-F1)
      else if (msg.op === 'UPDATE_VARIABLE' || msg.op === 'GET_VAR_TABLE') edMaybeSaved();
      if (msg.op === 'UPDATE_VARIABLE') break;
      // 사용 수 읽기 실패 — 진행 중 표시를 풀어 다음 읽기 · 창 다시 들어옴 다시 읽기가 막히지 않게(#110 검토 ②). 알림은 아래 Toast 그대로.
      if (msg.op === 'SCAN_USAGE' && msg.reqId != null) {
        // 같은 기준에서는 저절로 다시 보내지 않는다 — 실패가 이어지면 창에 들어올 때마다 같은 경고가 뜬다. [읽기] · 작업 직후 · 기준이 바뀌면 다시.
        if (msg.reqId === vmUsageReq) { vmUsageInFlight = false; usageFailedFor = baseKey(); reentry.release(); }
        if (msg.reqId === layerLibReq) { layerLibReq = 0; layerLibUse = false; } // 판정 못 함 = 라이브러리 안 씀으로 두고 새 선택에서 다시 읽는다
      }
      if (onUnusedError(msg)) break;
      if (onVarOpError(msg)) break;
      if (msg.op === 'PREVIEW_TEXT_STYLES' && wizardErrorMsg !== msg) {
        // 텍스트 스타일 미리보기 실패 — 변수 연결은 막지 않는다(스타일 줄 없이 그린다).
        if (bindTsPending) { bindTsPending = false; bindTsRows = []; bindFindSettle(); }
        break;
      }
      // 기준이 바뀐 뒤 온 옛 찾기의 오류는 화면 처리 전체를 건너뛴다(작업 추적 opReceived는 위에서 이미 — B.16 3회차 중대 1).
      if (msg.op === 'APPLY' && wizardErrorMsg !== msg && !isCurrentBindReply(msg.reqId)) break;
      if (msg.op === 'APPLY' && bindVarPending) {
        // 찾기 실패 — "읽는 중"에 멈추지 않게. 연결 화면은 지난 목록을 비우고 오류 줄 + [다시 시도], 카드 1 자리는 "선택을 읽지 못했어요 · [다시 읽기]".
        const sentFor = bindPreviewSel ? bindPreviewSel.join(',') : null;
        failFocusWas = activeTab === 'select' && selSub === 'bind' ? document.activeElement : null;
        bindTsReq = 0;
        selFindInFlight = false;
        selFindUserBase = null; // 실패한 찾기는 읽은 기준이 아니다(R11-D2) — 텍스트 스타일 미리보기가 나중에 와도 표시하지 않게
        findFailedFor = sentFor;
        findCancelledFor = null;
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
      const statusId = mapped && mapped !== STATUS_LINE ? resolveStatusId(mapped) : STATUS_LINE;
      if (msg.op === 'APPLY') hideApplyProgress();
      if (msg.op === 'APPLY_SELECTED' && bindLinking) {
        // 연결 실패 — 진행 줄을 닫고 잠금을 푼다(ERROR에는 reqId가 없지만 연결은 한 번에 하나뿐).
        bindLinking = 0;
        hideApplyProgress();
        flushLinkSelClear();
        onBindLinkingChanged();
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
  EXTRACT: 'colorStatus',
  CREATE_TOKENS: 'createStatus',
  CREATE_SEMANTICS: 'semStatus',
  SCAN_TEXT_STYLES: 'tsStatus',
  NAME_TEXT_STYLES_BY_ROW: 'tsStatus',
  CREATE_TEXT_STYLES: 'tsStatus',
  PREVIEW_TEXT_STYLES: 'applyStatus',
  APPLY: 'applyStatus',
  APPLY_SELECTED: 'applyStatus', // 연결 오류도 연결 카드에(§4.6 "연결 중의 다른 일")
  // 실제 자리는 부른 쪽이 정한다(selectStatusTarget) — 여기 값은 resolveStatusId가 못 받는
  // 경로를 위한 폴백일 뿐이다.
  SELECT_NODES: 'applyStatus',
  RENAME: 'renameStatus',
  EXPORT: 'exportStatus',
  RENAME_APPLY: 'renameStatus', // 이름 정리 [이름 바꾸기]
  GENERATE_DARK_MODE: 'darkStatus', // 도구 탭 PR 뒤에는 다크 화면 상태 줄(§4.11 T-P7)
  UNBIND_DELETED: STATUS_LINE, // 선택 탭 삭제된 변수 카드 — 결과 DELETED_UNBOUND와 같은 자리
  OPEN_LICENSE_LINK: 'licenseStatus',
  SET_LICENSE: 'licenseStatus',
  LICENSE_VERIFIED: 'licenseStatus',
  CLEAR_LICENSE: 'licenseStatus',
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
 * 상태 자리의 오류 상자를 걷는다(글을 바꾸기 전에 부른다). [다시 시도]가 있었으면 그 카드의 `primary`를 되돌리고
 * 다시 판정한다(`updateEmptyLocks`). 포커스가 [다시 시도]에 있었으면 판정 주 버튼으로.
 */
function dropErrorBox(el: HTMLElement): void {
  if (!el.querySelector('.ux.danger')) return;
  const retry = el.querySelector<HTMLElement>(`.${RETRY_CLS}`);
  const hadFocus = !!retry && document.activeElement === retry;
  el.replaceChildren();
  const card = cardOf(el);
  if (card && !retryIn(card)) releasePrimaries(card);
  updateEmptyLocks();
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
  dropErrorBox(el);
  el.className = 'status';
  el.innerHTML = '';
  if (id === 'licenseStatus') el.removeAttribute('title'); // 이전 알림의 툴팁(noteTip)이 오류 박스에 남지 않게
  // [다시 시도] — 연결 오류는 마지막 연결 자리(lastLinkItems)로 연결 길을 다시 탄다(§4.6 "연결 중의 다른 일").
  // 오류의 종류가 마지막 요청과 다르면 무엇을 다시 할지 모르므로 숨긴다.
  const linkRetry = op === 'APPLY_SELECTED' ? lastLinkItems : null;
  // 찾기 실패는 마지막 요청이 그 뒤 바뀌었어도 [다시 시도] — [읽기]와 같은 사용자 찾기 길로(§4.2 "찾기 실패").
  const findRetry = op === 'APPLY';
  const retry = linkRetry || findRetry ? null : op && lastSentMsg && op !== lastSentMsg.type ? null : lastSentMsg;
  const onRetry = f.retryable && (linkRetry || findRetry || retry) ? (): void => {
    if (linkRetry) { startLink(linkRetry); return; }
    if (findRetry) { userFind(); return; }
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
}

/* ---------- 이름 정리(IA v4 §4.4): 소속 트리 + [k개 이름 바꾸기] ---------- */
let renameNodes: RenameNode[] = []; // 마지막 미리보기 서브트리
/** 끈 바꿀 줄(레이어 id) — 같은 레이어면 다시 읽어도 꺼진 채 이어받는다. */
const renameOff = new Set<string>();
const renameCollapsed = new Set<string>();
let renameTreeFresh = true;
/** 이 화면의 미리보기 · 바꾸기 reqId — 맞는 응답만 받는다. */
let renameReq = 0;
let renameApplyReq = 0;
/** 미리보기를 만든 기준(baseKey) · 읽는 중 · 미리보기를 받았나. */
let renameFor: string | null = null;
let renameReading = false;
/** 사용자 [읽기]로 보낸 이름 정리 미리보기의 기준(R9-D1). */
let renameUserBase: string | null = null;
let renameTimer: ReturnType<typeof setTimeout> | null = null;

const renameRows = (): RenameNode[] => renameNodes.filter((n) => n.after !== undefined);
const renameOnCount = (): number => renameRows().filter((n) => !renameOff.has(n.id)).length;

/** 미리보기 다시 하기(조용한 읽기 · 300개 규칙 — §2.6). user = [읽기]. */
function readRename(user = false): void {
  if (renameTimer) { clearTimeout(renameTimer); renameTimer = null; }
  if (!baseline || isMini || activeTab !== 'select' || selSub !== 'rename') { renderRenameScreen(); return; }
  if (!user && bigUnread()) { renameFor = null; renameNodes = []; renderRenameScreen(); return; }
  if (opBusy() || wizardRunning) return; // 쓰기 중 — 끝난 뒤 작업 직후 다시 읽기가 부른다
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
  else if (renameReading && renameFor !== baseKey()) text = t('v4.reading');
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
  const show = !text;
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
  const rnReading = renameReading && renameFor !== baseKey();
  setLock(btn, !show ? 'prereq' : !k ? 'prereq' : null, !baseline ? t('status.noSelection') : !show ? (rnBig ? t('list.big') : rnReading ? t('v4.reading') : t('rename.none')) : t('rename.needOn'));
  if (activeTab === 'select' && selSub === 'rename') renderSubHead();
  if (renameFocusPending && show) {
    const row = $('renameTree').querySelector<HTMLElement>('[data-tkey][tabindex="0"]');
    if (row) { renameFocusPending = false; row.focus({ preventScroll: true }); }
  }
}
let renameFocusPending = false;

/** 미리보기 응답(이 화면 reqId) · 바꾸기 응답. */
function renderRenameResult(msg: Extract<CodeToUi, { type: 'RENAME_RESULT' }>): void {
  if (msg.reqId != null && msg.reqId === renameApplyReq && msg.applied) {
    renameApplyReq = 0;
    renameNodes = [];
    renameFor = null;
    if (activeTab === 'select' && selSub === 'rename') showSelSub('home');
    notify(t('rename.doneStatus', { k: msg.changes.length }), 'success');
    return;
  }
  if (msg.reqId == null || msg.reqId !== renameReq || msg.applied) return;
  markReadFull(renameUserBase);
  renameUserBase = null;
  renameReading = false;
  const sameBase = renameFor === baseKey();
  renameNodes = msg.nodes;
  renameFor = baseKey();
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
    .filter((n) => n.after === undefined && (n.role || n.nameKey))
    .map((n) => ({ id: n.id, before: n.name, after: n.name, role: n.role, ...(n.nameKey ? { nameKey: n.nameKey } : {}), ...(n.kept ? { kept: true } : {}) })); // kept — 사람 이름을 지킨 노드(dsKept, §4.4 S-2b)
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
  fontSize: 'text', lineHeight: 'text', letterSpacing: 'text', fontFamily: 'text',
};
/** 추출 결과(색 이름 정리 · 같은 이름 합치기 뒤, 이 화면 종류만). 값을 직접 고르기의 `tokens`와 따로. */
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
/** 켠 텍스트 스타일 줄(sig — 포함 모음). 처음 보는 후보는 끔(ia-v4 §4.3 텍스트 스타일 탭 "기본 끔" · B.32). */
const mkTsOn = new Set<string>(); // sig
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
/** 상태 이름(ia-v3 12.13) — 만들기 화면 추출의 붙은 자리 · 브랜드 셈 hex(줄 켬과 무관하게 미리보기 · 실행이 함께 싣는다). 카드는 mc…, 값을 직접 고르기는 pick…(팔레트 입력 `brandHex`와 이름이 겹치지 않게). */
let mkBoundUses: Record<string, Record<string, number>> = {};
let mkBrandPick: string | undefined;
let mcBoundUses: Record<string, Record<string, number>> = {};
let mcBrandPick: string | undefined;
let pickBrandPick: string | undefined;
const mkStatusOpt = (): { brandPick?: string; boundUses: Record<string, Record<string, number>> } => ({ ...(mkBrandPick ? { brandPick: mkBrandPick } : {}), boundUses: mkBoundUses });
/** 값을 직접 고르기 — 화면에서 뽑은 색이면 브랜드 셈만(팔레트에서 온 색이면 없음). */
const pickBrandOpt = (): { brandPick?: string } => (pickBrandPick ? { brandPick: pickBrandPick } : {});
const mkTsName = (s: TextStyleSpec): string => mkTsNames.get(tsSig(s)) ?? s.name;
const mkTsOnList = (): TextStyleSpec[] => (isPaid ? mkTs.filter((s) => mkTsOn.has(tsSig(s))) : []);
const mkReady = (): boolean => !!baseline && mkFor === baseKey() && !mkReading && (!isPaid || (mkTsFor === baseKey() && !mkTsReading));

/** 이름 겹침(§4.3 텍스트 스타일 묶음) — 'dup' 켠 줄끼리 · 'exists' 값이 다른 기존 스타일 이름. */
function mkTsConflict(s: TextStyleSpec): 'dup' | 'exists' | null {
  if (!mkTsOn.has(tsSig(s))) return null;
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
  if (opBusy() || wizardRunning) return;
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
  // 지금 후보에 없는 sig만 지운다 — 남은 sig는 켠 채 이어받고 새 sig는 끔(B.32).
  for (const k of Array.from(mkTsOn)) if (!sigs.has(k)) mkTsOn.delete(k);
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
  return trLead(color ? 'COLOR' : tk.category === 'fontFamily' ? 'STRING' : 'FLOAT', String(tk.value), tk.alpha);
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
const mkPlaces = (tk: DraftToken): HTMLElement => trLeft(t('tree.places', { n: tokenFree(tk) }));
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
      const on = mkTsOn.has(sig);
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
        sw: { state: on, label: t('make.rowAria', { name: mkTsName(s) }), onToggle: () => { on ? mkTsOn.delete(sig) : mkTsOn.add(sig); renderMakeScreen(); } },
      });
    }
  }
  return items;
}

/** 탭 줄 그리기 — 개수(총 줄 수, 응답 전 "…") · 고른 탭 · 텍스트 스타일 겹침 점. */
function renderMakeTabs(vis: readonly MkTab[]): void {
  const sem = mkSemState();
  const conflict = isPaid ? mkTs.map(mkTsConflict).find((c) => c) ?? null : null;
  for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('#makeTabs [data-mtab]'))) {
    const tab = b.dataset.mtab as MkTab;
    b.hidden = !vis.includes(tab);
    const sel = tab === mkTab;
    b.setAttribute('aria-selected', String(sel));
    b.tabIndex = sel ? 0 : -1;
    const n = tab === 'global' ? String(mkTokens.length)
      : tab === 'semantic' ? (sem === 'counting' || sem === 'failed' ? '…' : String(sem === 'rows' ? mkRoleRows.length : 0))
      : mkTsFor === baseKey() ? String(mkTs.length) : '…';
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
    else if (!mkRunning && (mkFor !== baseKey() || mkReading)) skeleton = true;
    else if (!mkTokens.length && !mkTs.length && !(isPaid && mkTsDecimal.length)) emptyText = t('make.zero');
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
  // 탭(§4.3) — 탭 줄이 없는 상태에서는 고른 탭을 그대로 두고, 다시 보일 때 없으면 보이는 첫 탭.
  const vis = showTree ? mkTabsVisible() : [];
  let tabMoved = false;
  if (showTree && vis.length && (!mkTab || !vis.includes(mkTab))) {
    const act = document.activeElement as HTMLElement | null;
    tabMoved = !!mkTab && !!act && ($('makePanel').contains(act) || $('makeTabs').contains(act));
    mkTab = vis[0];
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
  $('makeMore').hidden = showResults || !!(emptyText && emptyText !== t('make.zero')) || skeleton;
  setLock($('btnMakePick'), mkRunning ? 'prereq' : null, t('make.runLocked'));
  renderMakeFoot(showResults);
  if (activeTab === 'select' && selSub === 'make') renderSubHead();
  if (mkFocusPending && activeTab === 'select' && selSub === 'make') {
    const target = showTree ? (tree.hidden ? null : tree.querySelector<HTMLElement>('[data-tkey][tabindex="0"]')) ?? $(`makeTab-${tab}`) : emptyAction ? empty.querySelector<HTMLElement>('button') : skeleton ? $('makeOptLink') : null;
    if (target) { mkFocusPending = showTree || !!emptyAction ? false : mkFocusPending; target.focus({ preventScroll: true }); if (showTree) mkFocusPending = false; }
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
  $('makeCount').textContent = count ? count + tsTail : tsTail.replace(/^ · /, '');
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
  run.textContent = label;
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
  const steps = planMake({ isPaid, globalsOn: mkGlobalsOn().length, stylesOn: mkTsOnList().length, link, rename: ($('makeOptRename') as HTMLInputElement).checked, dark: isPaid && ($('makeOptDark') as HTMLInputElement).checked });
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
  for (let i = 0; i < steps.length; i++) {
    const id = steps[i];
    if (mkCancelReq) { stopped = true; break; }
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
          if (r.error) { results.push({ id, mark: 'warn', text: r.error }); stay = true; }
          else if (r.needMigrate) { results.push({ id, mark: 'warn', text: t('wizard.seq.darkMigrate') }); stay = true; }
          else if (!r.targets) { results.push({ id, mark: 'warn', text: t('wizard.seq.darkNothing') }); stay = true; }
          else if (!r.filled) results.push({ id, mark: 'ok', text: t('wizard.seq.darkUpToDate') + scalePart + keptPart }); // 다 됨 줄의 다크 부분은 뺀다
          else {
            totals.darkFilled = r.filled;
            results.push({ id, mark: 'ok', text: t('wizard.seq.dark', { filled: r.filled }) + scalePart + (r.modeCreated ? t('wizard.seq.darkModeCreated') : '') + keptPart });
          }
        }
      } else if (id === 'textStyles') {
        const rid = mkNextReq();
        const r = await wizardRequest({ type: 'CREATE_TEXT_STYLES', styles, reqId: rid, ...(link ? { applyTo: ids } : {}) }, ['TEXT_STYLES_RESULT'], rid);
        totals.styles = { s: r.created + r.updated, a: r.applied ?? 0, ...(r.missing.length ? { missing: r.missing } : {}) };
        mkMainsDone.push(...(r.mainsApplied ?? []));
        results.push({ id, mark: 'ok', text: t('wizard.seq.textStyles', { created: r.created, updated: r.updated }) + (r.applied ? t('wizard.seq.textStylesLinked', { a: r.applied }) : '') + (r.missing.length ? t('wizard.seq.textStylesMissing', { k: r.missing.length }) : ''), ...(r.missing.length ? { tip: r.missing.join('\n') } : {}) });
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
    for (const sid of MAKE_STEP_ORDER) if (!steps.includes(sid) && (isPaid || sid === 'bind' || sid === 'rename')) results.push({ id: sid, mark: 'off', text: t('make.stepOff') });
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
  // 포커스는 할 일 줄 첫 칸(§4.1b — 다시 읽어 ✓가 되면 같은 칸의 [변수 보기], 키 todo-make로 남음)
  if (selSub === 'make') { showSelSub('home'); if (activeTab === 'select') selFallbackFocus(true).focus(); }
  const doneTip = totals.styles?.missing?.join('\n'); // 텍스트 스타일 알림 목록(§4.3 "글꼴")
  notify(makeDoneText(totals, { isPaid, linkOff }), 'success', { ...(doneTip ? { tip: doneTip } : {}), ...(linkOff ? { action: { label: t('wizard.toBind'), run: () => { showTab('select'); showSelSub('bind'); } } } : {}) });
}
$('btnMakeRun').addEventListener('click', () => void runMake());
$('btnMakeCancel').addEventListener('click', () => { mkCancelReq = true; send({ type: 'CANCEL' }); });
$('btnMakePick').addEventListener('click', (e) => { if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true') return; showPick(undefined, 'make'); });
$('makeLicense').addEventListener('click', () => goToLicense());
$('makeSemLic').addEventListener('click', () => goToLicense());
/** 모두 켜기 · 끄기 — 고른 탭의 줄만(잠긴 줄은 그대로, §4.3 도구 줄). */
function mkSetAll(on: boolean): void {
  if (mkTab === 'ts') { if (on) for (const s of mkTs) mkTsOn.add(tsSig(s)); else mkTsOn.clear(); }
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
let bindCandidates: BindCandidate[] = [];
/** 켠 곳의 키 — 스위치는 (변수, 종류) 줄 단위라 한 줄의 키가 모두 들어 있거나 모두 빠져 있다. */
const bindChecked = new Set<string>();

/** 후보 고유 키 — 같은 곳 = 같은 레이어 · 같은 속성 · 같은 변수. */
const candKey = placeKey;

/** 찾은 결과가 있는가(연결 후보가 떠 있음). */
function hasBindPreview(): boolean {
  return bindCandidates.length > 0 || bindTsRows.length > 0;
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
  return ts.size ? bindCandidates.filter((c) => !(fieldKind(c.field) === 'text' && ts.has(c.nodeId))) : bindCandidates;
}
let bindRowsSrc: BindCandidate[] | null = null;
let bindRowsSig = '';
let bindRowsAll: RowGroup[] = [];
/** (변수, 종류) 줄 — 후보 · 끈 스타일 줄이 바뀔 때만 다시 만든다. */
function bindRows(): RowGroup[] {
  const sig = [...bindTsOff].sort().join(',') + '|' + bindTsRows.length;
  if (bindRowsSrc !== bindCandidates || sig !== bindRowsSig) {
    bindRowsAll = groupByVarKind(effCandidates());
    bindRowsSrc = bindCandidates;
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
type BindCardCounts = CardCounts & { t: number; p: number };
let bindCountsMemo: { src: readonly unknown[]; val: BindCardCounts } | null = null;
function bindCardCounts(): BindCardCounts {
  const src = [bindCandidates, bindCounts, bindSkips, bindTsRows, bindMake, usageMap, libVars];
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
  const fields = bindCandidates.filter((c) => !(fieldKind(c.field) === 'text' && ts.has(c.nodeId))).map((c) => c.field);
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
  const p = linkPlacesForMake(bindCandidates, (id) => bindNodeTypes.get(id), libs) + c.q + t;
  return { ...c, m, s: Math.max(0, c.s - ds), byKind, t, p };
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
/** 줄 앞 16 칸 — 색이면 동그라미(투명도가 100%가 아니면 바둑판 위 — TR-P4, 변수 탭 vr-sw와 같음), 아니면 종류 표시(V-D1). */
function trLead(type: TrType, hex?: string, alpha?: number): HTMLElement {
  const l = document.createElement('span');
  l.setAttribute('aria-hidden', 'true');
  if (type === 'COLOR' && hex) {
    l.className = 'tr-lead vr-sw';
    paintSwatch(l, { kind: 'color', hex, ...(alpha != null && alpha < 1 ? { alpha } : {}) });
  } else {
    l.className = 'tr-lead vr-mk';
    putTypeMark(l, type === 'COLOR' ? 'FLOAT' : type);
  }
  return l;
}
/** 색 아닌 줄의 종류 표시 — 숫자는 `hash` 아이콘(DS-3a S3-D11), 글자 · 참거짓은 글자(Aa · ✓). */
function putTypeMark(el: HTMLElement, type: 'FLOAT' | 'STRING' | 'BOOLEAN', size: 'sm' | 'md' = 'md'): void {
  if (type === 'FLOAT') { el.textContent = ''; el.dataset.mk = 'hash'; el.appendChild(icon('hash', size)); }
  else el.textContent = varTypeMark(type);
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
    else if (st === 'cancelled') { text = t('v4.readCancelled'); action = [t('v4.reread'), () => userFind()]; }
    else if (st === 'big') { text = t('list.big'); action = [t('list.read'), () => userFind()]; }
    else text = t('v4.reading');
  }
  // 건너뛴 곳 모습 · 모두 연결된 모습(§4.2) — 손볼 곳이 있으면 allLinked, 없으면 카드 1과 같은 allBound
  else if (zero) text = bindSkipMode() ? t('v4.allLinked') : t('v4.allBound');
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
/** 찾기를 마쳤고 연결할 곳(m) · 새로 만들 값(n)이 모두 0(텍스트 스타일만 모습 제외 — 후보 없는 글자 자리는 보지 않는다) — 건너뛴 곳 모습 · 모두 연결된 모습(§4.2 · §2.9). */
function bindZero(): boolean {
  return bindPreviewed && !bindLinking && !bindTsOnly() && !hasBindPreview() && bindCardCounts().n === 0;
}
/** 건너뛴 곳 목록의 줄(§4.2) — 손볼 곳 사유만(스타일 후보 글자 자리를 뺀 셈, `skipRowCounts` — SK-D1). 칩 · 목록 · 모습이 함께 쓴다. */
function skipListRows(): ReturnType<typeof skipRowCounts> {
  return skipRowCounts(bindSkipReasons, bindSkips, tsAllNodes(), bindTsOnly());
}
function skipListAny(): boolean {
  return skipListRows().fix.length > 0;
}
/** 건너뛴 곳 모습(§4.2) — m = k = 0이고 손볼 곳 줄이 있다(s > 0). */
function bindSkipMode(): boolean {
  return bindZero() && skipListAny();
}
/** 건너뛴 곳 칩(§4.2 SK-1) — 손볼 곳 줄이 있으면 "[손볼 곳 {s}곳 ▸]", 없으면 칩 없음. 건너뛴 곳 모습에서는 칩 없이 목록을 펼친 채. */
function renderBindBadges(): void {
  const any = skipListAny(); // 칩 조건 = 손볼 곳 줄이 있음(§4.2 "줄 수 = 칩 수와 같은 셈")
  const skipMode = bindZero() && any;
  const show = !bindLinking && bindPreviewed && any;
  $('bindBadges').hidden = !show;
  const skip = $('bindSkipToggle');
  skip.hidden = skipMode;
  skip.textContent = `${t('v4.fixPlacesChip', { s: bindCardCounts().s })} ${bindSkipsOpen ? '▾' : '▸'}`;
  skip.setAttribute('aria-expanded', String(show && bindSkipsOpen));
  $('bindSkips').hidden = !(show && (bindSkipsOpen || skipMode));
}

/** 연결 화면 그리기. */
function renderBindTree(): void {
  const tree = $('bindTree');
  const rows = bindTsOnly() ? [] : bindRows();
  const showList = bindPreviewed && !bindLinking && (rows.length > 0 || bindTsRows.length > 0);
  $('bindAllRow').hidden = !showList;
  const items: TreeItem[] = [];
  if (showList) {
    for (const kind of [...SEL_KINDS, 'other' as const]) {
      const list = rows.filter((g) => g.kind === kind);
      if (!list.length) continue;
      const children: TreeItem[] = list.map((g) => {
        const on = rowOn(g);
        // [동그라미 · 종류 표시] "{e}곳" … [→ 변수 이름 | 값] [N 배지] … 스위치(ia-v4 §4.2 TR 뒤 — 종류는 붙을 변수 타입, TR-P19)
        const cells: HTMLElement[] = [trLead(g.resolvedType ?? typeOfValue(g.variableValue), g.variableValue, g.variableAlpha), trLeft(t('bind.count', { k: g.count })), trChip(g.variableName, trValueText(g.variableValue, g.variableAlpha))];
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
        if (!on) for (const c of bindCandidates) if (fieldKind(c.field) === 'text' && r.nodeIds.includes(c.nodeId)) bindChecked.add(candKey(c));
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
  else if (bindSkipMode()) to = sels[0] ?? null;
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
  else if (!bindPreviewed) { const st = bindWaitState(); setLock(confirm, 'prereq', st === 'big' ? t('list.big') : st === 'cancelled' ? t('v4.readCancelled') : t('v4.reading')); }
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
  bindCandidates = [];
  bindMake = [];
  bindSkips = [];
  bindSkipLayers = {};
  bindSkipReasons = {};
  bindSkipsOpen = false;
  bindTsRows = [];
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

/** 건너뛴 곳 목록(§4.2 SK-1) — 칩을 펼치거나 건너뛴 곳 모습이면 보인다. 묶음 하나 "손볼 수 있는 곳" · 줄 "{사유} {n}곳" + 설명.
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

function setStatus(id: string, text: string, cls: 'ok' | 'warn' | '', tip?: string): void {
  const el = $(id);
  dropErrorBox(el); // 오류 상자가 사라진다 — C-D14로 뗀 주 버튼을 되돌린다(ia-v4 §4.3a-2 "상자가 사라지는 때")
  el.textContent = text;
  el.className = `status ${cls}`;
  // 툴팁은 쓸 때마다 새로 — 옛 목록 · 라이선스 원문 사유(noteTip, 부른 쪽이 뒤에 단다)가 다음 문구에 남지 않게.
  if (tip) el.title = tip;
  else el.removeAttribute('title');
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));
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
  // 버튼 줄은 카드 머리 바로 아래에 고정(§2.5). 카드 머리 높이는 카드마다 같다(제목 한 줄 + 아래 8px).
  // 제목이 없는 카드(레이어 › 연결, §4.6 그림 개편)는 버튼 줄이 탭 바 바로 아래에 붙는다.
  const shownCard = Array.from(document.querySelectorAll<HTMLElement>('.tab-section.active .step:not(.collapsed)')).find((c) => c.offsetParent);
  const head = document.querySelector<HTMLElement>('.tab-section.active .step:not(.collapsed) .step-head');
  const headH = shownCard && !shownCard.querySelector('.step-head') ? 0 : head && head.offsetParent ? Math.round(head.getBoundingClientRect().height) : 26;
  root.style.setProperty('--toolbar-top', `${headTop + headH}px`);
  // 변수 목록(결정 B): 사이드바·오른쪽 목록 머리는 머리줄 바로 아래에 고정(§4.4).
  const lh = document.getElementById('listHead');
  if (lh && lh.offsetParent) root.style.setProperty('--side-top', `${headTop + Math.round(lh.getBoundingClientRect().height)}px`);
  // 목록 머리(레이어 › 연결)는 버튼 줄 바로 아래에 고정 — 버튼 줄 높이를 잰다(두 겹, §2.5).
  const bar2 = document.querySelector<HTMLElement>('.tab-section.active .step:not(.collapsed) .toolbar');
  if (bar2 && bar2.offsetParent) root.style.setProperty('--toolbar-h', `${Math.round(bar2.getBoundingClientRect().height)}px`);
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
const FOOT_IDS = ['bindFoot', 'renameFoot', 'makeFoot', 'varCreateFoot', 'paletteFoot'];
/** 지금 화면의 보이는 아래 고정 줄. */
function visibleFoot(): HTMLElement | null {
  for (const id of FOOT_IDS) { const f = $(id); if (f.getClientRects().length && f.getBoundingClientRect().height > 0) return f; } // 창에 고정된 줄은 offsetParent가 늘 null — 크기로 본다
  return null;
}
const cssPx = (name: string): number => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
/** 가리지 않게 비우는 자리(§4.1b "자리") — Toast를 띄울 때 · 탭이나 하위 화면이 바뀔 때만 판정한다. */
function judgeToastSpace(): void {
  const st = document.documentElement.style;
  const root = currentToast()?.root;
  for (const v of ['--toast-space-body', '--toast-space-side']) st.setProperty(v, '0px');
  if (root && root.isConnected) {
    // 아래 고정 줄은 창 바닥에 고정이라(S3-D10) 줄이 있어도 없어도 본문 아래 여백만 늘린다 — 줄은 움직이지 않는다.
    const h = root.offsetHeight + cssPx('--space-3');
    st.setProperty('--toast-space-body', `${h}px`);
    st.setProperty('--toast-space-side', `${h}px`);
  }
  placeToast();
}
/** 아래 띄움(--toast-bottom) — 보이는 아래 고정 줄이 Toast 자리와 겹치면 그 줄의 실제 위 끝 + space-3, 아니면 space-3. 스크롤 · 크기 바뀜 때도. */
function placeToast(): void {
  const st = document.documentElement.style;
  const root = currentToast()?.root;
  const s3 = cssPx('--space-3');
  const foot = root ? visibleFoot() : null;
  let bottom = s3;
  if (root && foot) {
    const r = foot.getBoundingClientRect();
    if (r.bottom > window.innerHeight - (root.offsetHeight + 2 * s3)) bottom = Math.max(s3, window.innerHeight - r.top + s3);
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
interface OpDef { results: CodeToUi['type'][]; label: string; go: OpGo; write: boolean; /** 보낸 요청의 reqId — 응답을 이것으로 맞춘다(ia-v4 §4.11a ③) */ reqId?: number }
const goLayer = (step: ApplyStep): OpGo => () => { showTab('select'); showApplyStep(step); };
const OPS: Partial<Record<UiToCode['type'], OpDef>> = {
  EXTRACT: { results: ['EXTRACT_RESULT'], label: 'op.extract', go: () => showPick('color'), write: false },
  CREATE_TOKENS: { results: ['CREATE_RESULT'], label: 'op.create', go: () => showPick('token'), write: true },
  CREATE_SEMANTICS: { results: ['SEMANTICS_RESULT'], label: 'op.semantics', go: () => showPick('token'), write: true },
  GENERATE_DARK_MODE: { results: ['DARK_MODE_RESULT'], label: 'op.dark', go: () => showPick('theme'), write: true },
  SCAN_TEXT_STYLES: { results: ['TEXT_STYLE_CANDIDATES'], label: 'op.textScan', go: () => showPick('type'), write: false },
  CREATE_TEXT_STYLES: { results: ['TEXT_STYLES_RESULT'], label: 'op.textStyles', go: () => showPick('type'), write: true },
  APPLY: { results: ['APPLY_RESULT'], label: 'op.bind', go: goLayer('bind'), write: false },
  APPLY_SELECTED: { results: ['APPLY_RESULT'], label: 'op.bind', go: goLayer('bind'), write: true },
  // IA v4 §4.6 쓰기 잠금 — 클릭 연결 · 새 변수 · 복제 · 삭제
  APPLY_VARIABLE: { results: ['VARIABLE_APPLIED'], label: 'op.applyVar', go: () => showTab('variables'), write: true },
  CREATE_VARIABLE: { results: ['VARIABLE_CREATED'], label: 'op.createVar', go: () => showTab('variables'), write: true },
  DUPLICATE_VARIABLE: { results: ['VARIABLE_DUPLICATED'], label: 'op.dupVar', go: () => showTab('variables'), write: true },
  DELETE_VARIABLE: { results: ['VARIABLE_DELETED'], label: 'op.delVar', go: () => showTab('variables'), write: true },
  // 안 쓰는 변수 지우기(docs/unused-vars.md §5) — 읽기(SCAN_UNUSED_VARS)는 팝업이 진행을 보이므로 OPS가 아니다
  DELETE_VARIABLES: { results: ['VARIABLES_DELETED'], label: 'op.deleteUnused', go: () => showTab('variables'), write: true },
  RENAME: { results: ['RENAME_RESULT'], label: 'op.rename', go: goLayer('rename'), write: false },
  RENAME_APPLY: { results: ['RENAME_RESULT'], label: 'op.rename', go: goLayer('rename'), write: true },
  EXPORT: { results: ['EXPORT_RESULT'], label: 'op.export', go: () => showTab('variables'), write: false },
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
  'btnCreate', 'btnCreateApply', 'btnColorVars', // CREATE_TOKENS
  'btnSemantics', // CREATE_SEMANTICS
  'btnGenDark', // GENERATE_DARK_MODE
  'btnTextStyles', // CREATE_TEXT_STYLES
  'btnRename', // RENAME_APPLY
  'btnMakeRun', // 만들기 화면 실행(§4.3)
  'btnPaletteMake', // 도구 탭 브랜드 팔레트(ia-v4 §4.11a "S-6b")
  'btnVarUnused', // 변수 탭 머리 줄 [안 쓰는 변수 찾기](ia-v4 §4.6 "변수 탭 머리 줄 — S-4")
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
}
/** 연결 중 플래그가 바뀐 뒤 — 잠금 · 단계 표시 · 상세 팝업 [저장]을 다시 맞춘다. */
function onBindLinkingChanged(): void {
  renderWaitLocks();
  renderBindChrome();
  if (ed) edChrome();
}
let opProg: number | null = null;
const opBusy = (): boolean => opWizard || opPending.size > 0;
const opProgress = (): number | null => opProg;

/** 조용한 다시 계산(복귀 때 미리보기) — 진행 테두리 대상이 아니다(§4.9). */
let opSilent = false;
/** 다음 OPS 요청 하나의 이름 · 도착 덮어쓰기(같은 요청 종류를 다른 화면이 보낼 때). */
let opDefNext: Pick<OpDef, 'label' | 'go'> | null = null;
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
  // 같은 열쇠를 다른 화면이 보낼 때 이름 · 도착을 바꾼다(브랜드 팔레트 — ia-v4 §4.11a "S-6b")
  if (opDefNext) { def = { ...def, ...opDefNext }; opDefNext = null; }
  opPending.set(msg.type, { ...def, reqId: msg.reqId });
  if (msg.type === 'APPLY_SELECTED' || msg.type === 'APPLY') opProg = null;
  if (isMini) renderMiniMark();
  if (def.write) renderWaitLocks(); // 다른 쓰기 작업 중 [🔗 연결] 잠금(§4.6 "반대 방향")
}
/** 결과 메시지 → 끝난 작업 판정. 실패 조건(§4.9): 오류 응답, 유료 잠금 응답, 다크 생성 오류,
 *  안 쓰는 변수 지우기 실패 1건 이상. 취소는 표시 없음. */
function opReceived(m: CodeToUi): void {
  if (m.type === 'PROGRESS') {
    if (m.op === 'unused') return; // 안 쓰는 변수 읽기는 팝업 안에서 — 전역 진행을 덮지 않는다(docs/unused-vars.md §5)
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
    if (m.type === 'DARK_MODE_RESULT' && m.error) failed = true;
    if (m.type === 'APPLY_RESULT' && m.cancelled) cancelled = true;
    // 옮기기 확인 전 응답 — 작업은 끝내되 결과로 치지 않는다(✓ · ⚠ 없음 · 다시 읽기 없음 — 바뀐 것이 없다, ia-v4 §4.11 ②).
    if (m.type === 'DARK_MODE_RESULT' && m.needMigrate) { if (isMini) renderMiniMark(); return; }
    if (m.type === 'VARIABLES_DELETED') { if (m.cancelled) cancelled = true; if (m.failed > 0) failed = true; }
    if (cancelled) { if (isMini) renderMiniMark(); }
    else opFinished(!failed, def);
    // 작업 직후 다시 읽기(§4.1) — 파일을 바꾼 작업만. 준비 상태 + 변수 표 + 지금 화면의 표.
    const reread = m.type === 'VARIABLES_DELETED' ? m.deleted > 0 : !failed;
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
  if (result !== 'cancel') opFinished(result === 'ok', { results: [], label: 'op.wizard', go: () => showMakeScreen(), write: true });
  else if (isMini) renderMiniMark();
  readScreen('work');
  reentry.release();
}

/* ---------- 다시 읽기(§4.1) ----------
   때: 탭·하위 화면에 들어갈 때 / 작업 직후 / 창에 다시 들어올 때(400ms 합침, 2초 간격) / ↻ / 펼칠 때.
   화면별로 읽는 것: 변수 첫 화면 = 준비 상태 + 변수 표 + 사용 수(300개 규칙),
   변수 › 만들기 = 준비 상태 + 다크 카드용 컬렉션, 레이어 = 준비 상태, 설정 = 없음(계층은 팝업을 열 때 읽는다). */
type ReadWhy = 'enter' | 'work' | 'reentry' | 'expand';
function readScreen(why: ReadWhy): void {
  if (isMini) return; // 최소화 상태에서는 다시 읽지 않는다
  if (activeTab !== 'settings' || why === 'work') requestPrereq();
  if (activeTab === 'variables') {
    send({ type: 'GET_VAR_TABLE' });
    requestManagerUsage(why === 'work' ? 'work' : 'quiet');
  }
  if (why === 'work' && activeTab !== 'variables') send({ type: 'GET_VAR_TABLE' });
  if (activeTab === 'tools' && toolScreen === 'palette') palRequestCount(); // 바뀌는 값 다시 세기(T-D6 — 입력 키가 같으면 잠그지 않음)
  if (activeTab === 'select') {
    clearFindEnd(); // 선택 탭 다시 읽기는 취소 · 실패 모습을 끝낸다(§2.6 · §4.1 4′ · §4.2) — 그 뒤 막히면 상태 3 · "큰 선택"
    if (selSub === 'rename' && (why !== 'enter' || (renameFor !== baseKey() && !renameReading))) readRename();
    if (selSub === 'make' && !mkResults && (why === 'work' || why === 'reentry' || (why === 'enter' && mkFor !== baseKey() && !mkReading))) readMake();
    // 선택 탭 데이터(IA v4 §7): 찾기 + 쓰는 변수 + 삭제된 변수(300개 규칙, 조용히).
    // 연결 하위 화면의 복귀는 bindOnReturn이 조용히 다시 찾는다(§4.2) — 찾기를 두 번 보내지 않는다.
    const bindReturn = why !== 'work' && selSub === 'bind';
    readSelData(why, !bindReturn);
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
renderTsLink(); // 타이포 [✓] 레이어에 바로 연결 — 스캔 전에는 잠금
renderTokens(); // UX4: 시작 시 빈 상태 안내 표시
renderMakeNoSel(); // 시작 시 만들기 화면의 선택 없음 안내
send({ type: 'GET_COLLECTIONS' });
requestPrereq(); // #11: 단계 전제 상태
send({ type: 'GET_LICENSE' });
send({ type: 'GET_VARIABLES' }); // 다크 카드의 컬렉션·모드 선택지
send({ type: 'GET_SETTINGS' }); // #19: 기준 크기·맥락 깊이는 파일에 기억된 값으로 시작
refreshDarkPrereq(); // 응답 전 ‘불러오는 중…’ 안내(오안내 ‘토큰 생성으로’ 방지)

// #11: 전제 안내의 ‘토큰 생성으로’ 바로가기.
document.querySelectorAll<HTMLButtonElement>('[data-goto="create"]').forEach((b) => b.addEventListener('click', goToCreate));

/* ---------- 탭 내비게이션 (IA v4 §2.1: [선택 | 변수] + ⚙) ---------- */
const TABS = ['select', 'variables', 'tools'] as const;
type SegTab = (typeof TABS)[number];
/** settings = ⚙ 설정 화면(탭 밖). */
type TabName = SegTab | 'settings';
/** 선택 탭의 하위 화면(§2.1). */
type SelSub = 'home' | 'bind' | 'rename' | 'make' | 'pick';
let activeTab: TabName = 'select';
let selSub: SelSub = 'home';
/** ⚙ 설정을 연 탭 — ←로 돌아간다. */
let settingsReturn: SegTab = 'select';
/** 하위 화면을 연 버튼 — ←로 돌아오면 포커스(§2.1). */
let subOpener: HTMLElement | null = null;
/** 플러그인이 열려 있는 동안 기억(§2.6) — 탭·하위 화면별 스크롤. 다시 열면 처음 상태. */
const screenScroll = new Map<string, number>();
const screenKey = (): string => (activeTab === 'select' ? `select:${selSub}` : activeTab === 'tools' ? `tools:${toolScreen}` : activeTab);

function showTab(name: TabName): void {
  const changed = name !== activeTab;
  if (changed) screenScroll.set(screenKey(), window.scrollY);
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
  syncManagerVisibility(false);
  syncStickyOffsets();
  if (changed) {
    const y = screenScroll.get(screenKey()) ?? 0;
    requestAnimationFrame(() => window.scrollTo(0, y));
    readScreen('enter');
  }
  renderSelHome();
  if (currentToast()) judgeToastSpace(); // 탭이 바뀌면 비우는 자리를 다시 판정(§4.1b "자리")
}

/** 선택 탭 하위 화면 전환(§2.1). 탭은 바꾸지 않는다(부르는 쪽이 showTab). */
function showSelSub(sub: SelSub, opener?: HTMLElement | null): void {
  // 연결 화면은 기준이 있어야 한다 — 선택이 없으면 첫 화면(선택 없음 안내, §4.2 상태표).
  if (sub === 'bind' && !(baseline ?? curSel)?.count) sub = 'home';
  const changed = sub !== selSub;
  if (changed && activeTab === 'select') screenScroll.set(screenKey(), window.scrollY);
  if (changed && selSub === 'bind' && bindPreviewed) bindLeftSince = true;
  if (sub !== 'home' && opener !== undefined) subOpener = opener;
  selSub = sub;
  $('selHome').style.display = sub === 'home' ? '' : 'none';
  $('subHead').hidden = sub === 'home';
  $('varMake').style.display = sub === 'pick' ? '' : 'none';
  $('makeScreen').style.display = sub === 'make' ? '' : 'none';
  if (sub === 'bind' || sub === 'rename') showStep('apply', sub);
  else for (const el of Array.from(document.querySelectorAll<HTMLElement>('.step[data-apply-step]'))) el.style.display = 'none';
  if (sub === 'pick') showMakeStep(curMakeStep);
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
    mkFocusPending = true; mkTreeFresh = true; mkTab = null; mkCancelNote = '';
    mkRecalcOffByLib(); // 들어갈 때마다 그때 첫 화면 상태로 기본 끔을 다시 정한다(입구 셋 모두 — §4.1 상태 5 "만들기 화면")
    if (!mkRunning && !mkResults) readMake(); else renderMakeScreen();
  }
  if (changed && sub === 'rename') { renameFocusPending = true; renameTreeFresh = true; renameFor = null; renameNodes = []; readRename(); }
  bindFocusFirst();
}
/** 연결 화면에 들어온 뒤 첫 스위치에 포커스를 한 번 준다. */
function bindFocusFirst(): void {
  if (!bindFocusPending || activeTab !== 'select' || selSub !== 'bind') return;
  // 들어온 뒤 사용자가 포커스를 옮겼으면(보이는 다른 요소) 그대로 둔다 — §4.2 "포커스"
  const a = document.activeElement;
  if (a instanceof HTMLElement && a !== document.body && a !== bindFocusFrom && !goneEl(a)) { bindFocusPending = false; return; }
  // 건너뛴 곳 모습은 첫 손볼 곳 [선택 ›](없으면 ←), 모두 연결된 모습은 ← — §4.2
  // 트리 줄이 없으면 목록 자리의 버튼 — 후보 0 [변수 만들기 →] · 큰 선택 [읽기] · 취소 [다시 읽기](B.16), 찾기 실패는 [다시 시도]
  const row = bindZero()
    ? $('bindSkips').querySelector<HTMLElement>('.skip-sel') ?? $('btnSubBack')
    : $('bindTree').querySelector<HTMLElement>('[data-tkey][tabindex="0"]') ?? bindEmptyBtn() ?? bindRetryBtn();
  if (!row) return;
  bindFocusPending = false;
  row.focus({ preventScroll: true });
}
/** 찾기 실패의 [다시 시도](연결 화면 오류 줄 — 결과가 없고 이 기준의 찾기가 실패했을 때만, §4.2 상태표 "찾기 실패"). */
function bindRetryBtn(): HTMLElement | null {
  if (bindPreviewed || bindWaitState() !== 'failed') return null;
  const st = $('applyStatus');
  const b = st.querySelector<HTMLElement>(`.${RETRY_CLS}`);
  return b && !goneEl(b) ? b : null;
}
/** 연결 화면 머리 오른쪽 꼬리(§4.2 · §2.9) — "연결할 곳 {m}곳"(m = 0이면 이름만), 텍스트 스타일만 모습이면 "Text Style {t}곳". 없으면 ''. */
function bindHeadTail(): string {
  if (!bindPreviewed) return '';
  const c = bindCardCounts();
  if (bindTsOnly()) return c.t ? t('v4.tsPlaces', { t: c.t }) : '';
  if (bindSkipMode()) return t('v4.fixPlaces', { s: c.s }); // 건너뛴 곳 모습 — 손볼 곳 수(s > 0)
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
  const titles: Record<Exclude<SelSub, 'home'>, string> = { bind: 'v4.subBind', rename: 'v4.rename', make: 'make.title', pick: 'v4.subMake' };
  if (selSub === 'home') return;
  $('subTitle').textContent = selSub === 'bind' && bindSkipMode() ? t('v4.skippedTitle') : t(titles[selSub]);
  const name = baseline ? baseLabel() : '';
  if (selSub === 'make') setSubRight(name, name ? t('make.subRight') : '', '');
  else if (selSub === 'rename') setSubRight(name, renameFor === baseKey() ? t('rename.subRight', { n: renameRows().length }) : '', ' · ');
  else if (selSub === 'bind') setSubRight(name, bindHeadTail(), ' · ');
  else setSubRight('', '', '');
}
/** ← · Esc — 첫 화면으로, 포커스는 연 버튼(없으면 첫 카드 버튼, §2.1). */
function subBack(): void {
  if (selSub === 'pick') {
    if (pickFrom === 'make' && (baseline ?? curSel)?.count) { showSelSub('make'); $('btnMakePick').focus(); return; }
    showSelSub('home');
    if (pickFrom === 'vars') { showTab('variables'); return; }
    // 도구 목록 줄에서 왔으면 도구 목록 그 줄로(ia-v4 §4.11a "S-6b" — S-6c까지의 임시 연결)
    if (pickFrom === 'tools') { showTab('tools'); showToolScreen('list'); toolRow(pickTool).focus(); return; }
  }
  showSelSub('home');
  // 연 버튼(할 일 줄은 다시 그려져도 같은 동작 키 — 연결 todo-link · 만들기 todo-make · 이름 정리 todo-rename), 없으면 할 일 줄 첫 칸(§4.1b).
  if (currentToast()) judgeToastSpace(); // 하위 화면이 바뀌면 비우는 자리를 다시 판정(§4.1b "자리")
  const key = subOpener?.dataset.k;
  const byKey = key ? $('selCards').querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`) : null;
  const target = byKey ?? (subOpener && document.body.contains(subOpener) && subOpener.offsetParent ? subOpener : null);
  (target ?? selFallbackFocus(true)).focus();
}
$('btnSubBack').addEventListener('click', subBack);
/** 하위 화면 아래 고정 줄(§4.1b S3-D10) — 그 아래로 내용이 깔릴 때만 data-overlapped(→ elevation-sticky). 스크롤 · 크기 바뀜 때 다시 정한다. */
function syncFootShadow(): void {
  const doc = document.documentElement;
  // 창 바닥에 고정된 줄의 높이만큼 본문 아래 여백(--foot-h) — 마지막 줄이 줄 밑에 숨지 않게.
  const foot = visibleFoot();
  // 변수 탭 하단 줄은 표 끝 아래 여백을 줄 높이 − 1로(본문 아래 여백 12 포함) — 마지막 표 줄 아래 선이 줄 위 선 자리에 와 두 겹이 되지 않게(V-F2).
  const fhRaw = foot ? Math.round(foot.getBoundingClientRect().height) : 0;
  const fh = `${foot?.id === 'varCreateFoot' ? Math.max(0, fhRaw - 1 - cssPx('--space-3')) : fhRaw}px`;
  if (doc.style.getPropertyValue('--foot-h') !== fh) doc.style.setProperty('--foot-h', fh);
  const over = window.scrollY + window.innerHeight < doc.scrollHeight - 1;
  for (const id of FOOT_IDS) {
    const el = $(id);
    el.toggleAttribute('data-overlapped', over && el === foot);
  }
}
window.addEventListener('scroll', syncFootShadow, { passive: true });
window.addEventListener('resize', syncFootShadow);
new ResizeObserver(syncFootShadow).observe(document.body);
// [data-go-sub] — 선택 탭 하위 화면으로 가는 링크(위임). 카드 버튼과 같은 이동.
document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-go-sub]');
  if (!el) return;
  const sub = el.dataset.goSub as SelSub;
  if (!['home', 'bind', 'rename', 'make', 'pick'].includes(sub)) return;
  showTab('select');
  showSelSub(sub, el);
});
$('btnSettings').addEventListener('click', () => { showTab('settings'); $('btnSettingsBack').focus(); });
$('btnSettingsBack').addEventListener('click', () => { showTab(settingsReturn); $('btnSettings').focus(); });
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

/** 값을 직접 고르기(v3 만들기 4단계)로 — from: 돌아갈 곳(만들기 화면 · 변수 탭). */
let pickFrom: 'make' | 'vars' | 'tools' = 'make';
/** 도구 목록에서 값을 직접 고르기로 간 줄(←로 돌아올 포커스). */
let pickTool: ToolId = 'dark';
function showPick(step?: MakeStep, from: 'make' | 'vars' | 'tools' = 'vars'): void {
  const opener = document.activeElement as HTMLElement | null;
  pickFrom = from;
  showTab('select');
  showSelSub('pick', opener);
  if (step) showMakeStep(step);
}
/** 변수 만들기 화면으로(§4.3) — 선택이 없으면 들어갈 수 없다. */
function showMakeScreen(opener?: HTMLElement | null): void {
  if (!(baseline ?? curSel)?.count) { notify(t('status.noSelection'), 'warning'); return; }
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
  if (!(baseline ?? curSel).count) return;
  if ((e.currentTarget as HTMLElement).dataset.mode === 'view') { viewSelVars(); return; } // ✓ 모습 — [변수 보기](S3-D9)
  showMakeScreen(e.currentTarget as HTMLElement);
});
$('btnGoRename').addEventListener('click', (e) => { if (!(baseline ?? curSel).count) return; showSelSub('rename', e.currentTarget as HTMLElement); });
$('btnVarEmptyMake').addEventListener('click', (e) => { if (!curSel.count) return; showMakeScreen(e.currentTarget as HTMLElement); });

/* ---------- 도구 탭(ia-v4 §4.11a "S-6b" — B.56) — 도구 목록 · 브랜드 팔레트 ---------- */
/** 도구 목록 줄 — 🔒(무료 · 다크 · 텍스트 스타일만, T-D2) · 접근성 이름 "{이름} · {설명}"(+ " · 유료"). */
function renderToolRows(): void {
  const rows: [ToolId, string, string, boolean][] = [['palette', 'tools.palette', 'tools.paletteSub', false], ['dark', 'tools.dark', 'tools.darkSub', true], ['ts', 'tools.textStyles', 'tools.textStylesSub', true]];
  for (const [id, nm, sub, paid] of rows) {
    const row = toolRow(id);
    const locked = paid && !isPaid;
    const lock = row.querySelector('.tool-lock');
    if (lock) lock.textContent = locked ? PAID_LOCK : '';
    row.setAttribute('aria-label', `${t(nm)} · ${t(sub)}${locked ? ` · ${t('common.paidTag')}` : ''}`);
  }
}
/** 도구 탭 안 화면 바꾸기 — 목록 ↔ 팔레트. 스크롤은 화면 열쇠 `tools:*`로 기억(T-P3). */
function showToolScreen(sc: ToolScreen): void {
  const changed = sc !== toolScreen;
  if (changed && activeTab === 'tools') screenScroll.set(screenKey(), window.scrollY);
  if (changed && toolScreen === 'palette') palDeferred = false; // 화면을 떠나면 미룸을 내린다(들어올 때 다시 보냄)
  toolScreen = sc;
  $('toolList').hidden = sc !== 'list';
  $('toolPalette').hidden = sc !== 'palette';
  syncFootShadow();
  if (!changed || activeTab !== 'tools') return;
  const y = screenScroll.get(screenKey()) ?? 0;
  requestAnimationFrame(() => window.scrollTo(0, y));
  if (currentToast()) judgeToastSpace();
  if (sc === 'palette') { palRedraw(); palRequestCount(); }
}
function toolBack(): void {
  const from = toolScreen === 'palette' ? 'palette' : null;
  showToolScreen('list');
  if (from) toolRow(from).focus();
}
$('btnToolBack').addEventListener('click', toolBack);
$('toolList').addEventListener('click', (e) => {
  const row = (e.target as HTMLElement).closest<HTMLElement>('[data-tool]');
  if (!row) return;
  const id = row.dataset.tool as ToolId;
  if (id === 'palette') { showToolScreen('palette'); brandColor.focus(); return; }
  // S-6c까지 임시 — 값을 직접 고르기의 그 단계로(T-D13). ←는 도구 목록 그 줄로.
  pickTool = id;
  showPick(id === 'dark' ? 'theme' : 'type', 'tools');
});
const goPalette = (): void => { showTab('tools'); showToolScreen('palette'); };

/* 브랜드 팔레트 — 바꾸면 바로 다시 그림(T-P8) · 바뀌는 값 세기(T-D6) · [변수 {k}개 만들기](Global만 — E1). */
const palBase = (): number => Number(($('base') as HTMLInputElement).value) || 16;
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
    const key = [primary.toLowerCase(), neutral, status, use2 ? `${secondary.toLowerCase()}|${harmony}` : '-'].join('|');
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
  send({ type: 'CREATE_TOKENS', tokens: paletteToDraftTokens(palP), base: palBase(), globalOnly: true, preview: true, reqId });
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
  btn.textContent = t('palette.make', { k });
  const counting = palKey !== palCountedKey;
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
for (const id of ['brand', 'brandHex', 'brand2', 'brand2Hex']) $(id).addEventListener('input', palRedraw);
for (const id of ['incNeutral', 'incStatus', 'useBrand2', 'harmony']) $(id).addEventListener('change', palRedraw);
function palSendMake(m: Extract<UiToCode, { type: 'CREATE_TOKENS' }>): void {
  const reqId = ++bindReqSeq;
  palMakeReq = reqId;
  palMakeMsg = m;
  opDefNext = { label: 'op.palette', go: goPalette };
  send({ ...m, reqId });
}
$('btnPaletteMake').addEventListener('click', (e) => {
  if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true' || !palP) return; // 사유는 잠금 처리기가(§2.3)
  palSendMake({ type: 'CREATE_TOKENS', tokens: paletteToDraftTokens(palP), base: palBase(), replacePalette: true, globalOnly: true });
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
  if (palOwned.has(rid)) {
    palOwned.delete(rid);
    const key = palReqKey.get(rid);
    palReqKey.delete(rid);
    if (rid !== palPreviewReq) return true; // 앞 번호의 늦은 응답 — 처리 없이 삼킨다
    if (msg.type === 'CREATE_RESULT') {
      const names = Object.entries(msg.tokenStates ?? {}).filter(([, st]) => st.state === 'update' && st.valueDiffers).map(([nm]) => nm);
      palCount = { n: names.length, names };
    } else if (msg.type === 'ERROR' || msg.type === 'PREMIUM_REQUIRED') palCount = 'fail';
    else return true;
    palCountedKey = key ?? null;
    palRender();
    return true;
  }
  if (palMakeReq && rid === palMakeReq) {
    if (msg.type === 'CREATE_RESULT' && !msg.preview) {
      palMakeReq = 0;
      const manual = msg.skippedManual ?? 0;
      notify(t('palette.done', { c: msg.created, u: msg.changedCount ?? 0 }) + (manual ? t('create.sumManual', { n: manual }) : ''), manual ? 'warning' : 'success');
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

/* ---------- #5: 단계 레일 — 한 화면에 한 단계 ---------- */
// 만들기 4단계·적용 3단계. 카드는 마크업의 data-make-step / data-apply-step으로 묶여 있고,
// 레일은 그중 한 묶음만 보여준다.
const MAKE_STEPS = ['color', 'token', 'theme', 'type'] as const;
const APPLY_STEPS = ['bind', 'rename'] as const;
type MakeStep = (typeof MAKE_STEPS)[number];
type ApplyStep = (typeof APPLY_STEPS)[number];

function showStep(attr: 'make' | 'apply', step: string): void {
  const key = attr === 'make' ? 'data-make-step' : 'data-apply-step';
  const rail = attr === 'make' ? $('makeRail') : null;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(`.step[${key}]`))) {
    // 시맨틱 매핑처럼 원래부터 숨은 카드(자동 흡수)는 단계가 맞아도 계속 숨긴다.
    if (el.dataset.alwaysHidden !== undefined) continue;
    el.style.display = el.getAttribute(key) === step ? '' : 'none';
  }
  for (const b of Array.from(rail?.querySelectorAll<HTMLElement>('.step-chip') ?? [])) {
    const on = b.getAttribute(key) === step;
    if (b.classList.contains('subtab')) {
      // 레이어 하위 탭: tablist, 정지점 1개(§4.1)
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    } else if (on) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  }
  if (attr === 'apply') {
    const changed = currentApplyStep !== step;
    currentApplyStep = step as ApplyStep;
    if (changed) syncStickyOffsets();
  }
}
let currentApplyStep: ApplyStep = 'bind';

let curMakeStep: MakeStep = 'color';
const showMakeStep = (s: MakeStep): void => {
  curMakeStep = s;
  showStep('make', s);
  renderMakeNoSel();
};
/** 만들기 — 선택이 없으면 지금 단계 카드의 버튼 줄 아래에 안내(§4.1, 선택 표시줄이 없으므로). */
function renderMakeNoSel(): void {
  let hint = document.getElementById('makeNoSel');
  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'makeNoSel';
    hint.className = 'hint';
    hint.textContent = t('make.noSel');
  }
  const card = document.querySelector<HTMLElement>(`#varMake .step[data-make-step="${curMakeStep}"]:not([data-always-hidden])`);
  const bar = card?.querySelector<HTMLElement>('.toolbar');
  if (bar && hint.previousElementSibling !== bar) bar.after(hint);
  hint.hidden = lastSelCount > 0;
}
const showApplyStep = (s: ApplyStep): void => showSelSub(s);

for (const b of Array.from(document.querySelectorAll<HTMLElement>('#makeRail .step-chip'))) {
  b.addEventListener('click', () => showMakeStep(b.dataset.makeStep as MakeStep));
}
showMakeStep('color');
showStep('apply', 'bind');
// 첫 화면에서는 하위 화면 카드를 숨긴다(§2.1) — 들어갈 때 showSelSub가 보인다.
for (const el of Array.from(document.querySelectorAll<HTMLElement>('.step[data-apply-step]'))) el.style.display = 'none';

// 카드 툴바의 '다음 →' — 레일 칩과 같은 이동을 카드 안에서(일이 끝난 자리에서 바로 다음으로).
for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-next-make]'))) {
  b.addEventListener('click', () => showMakeStep(b.dataset.nextMake as MakeStep));
}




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
const BIG_SELECTION = 300; // ⑤ 이보다 크면 자동으로 읽지 않는다(↻·[읽기]는 무시)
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
let vmUsageSig = '';

interface SelInfo { ids: string[]; count: number; scanned: number; name: string }
let curSel: SelInfo = { ids: [], count: 0, scanned: 0, name: '' };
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
  $('varLoading').style.display = scr === 'loading' ? '' : 'none';
  $('varEmpty').style.display = scr === 'empty' ? '' : 'none';
  $('varList').style.display = scr === 'list' ? '' : 'none';
  updateVarEmptyLock();
  if (scr === 'list') renderVarList();
  renderSelHome();
}
/** 빈 화면 [선택에서 변수 만들기] 잠금 — 선택이 바뀔 때도 따로 정한다(쓰는 변수 결과로 변수 탭을 다시 그리지 않으므로). */
function updateVarEmptyLock(): void {
  setLock($('btnVarEmptyMake'), curSel.count ? null : 'prereq', t('status.noSelection'));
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
function onSelectionForList(m: { count: number; scanned: number; ids?: string[]; firstName?: string; selfSelect?: boolean }): void {
  curSel = { ids: m.ids ?? [], count: m.count, scanned: m.scanned, name: m.firstName ?? '' };
  updateVarEmptyLock();
  if (m.selfSelect) { renderSelBase(); return; } // 플러그인이 만든 선택 — 기준 유지
  setBaseline(curSel.count ? { ...curSel } : null);
}
function rebaseToCurrent(): void {
  setBaseline(curSel.count ? { ...curSel } : null);
}
function setBaseline(b: SelInfo | null): void {
  const prevKey = baseKey();
  baseline = b;
  const keyChanged = baseKey() !== prevKey;
  if (keyChanged) { readFullKey = null; clearFindEnd(); } // 예전에 읽은 레이어로 돌아와도 다시 [읽기](R9-D1) · 취소 · 실패도 A → B → A로 되살아나지 않게
  if (keyChanged && !bindLinking) {
    // 이전 기준의 찾기 · 연결 결과를 버린다(선택이 바뀔 때와 같게 — [기준 바꾸기] 포함). 옛 응답은 reqId로 걸러진다.
    nextBindReq();
    hideApplyProgress();
    clearBindPreview();
  }
  updateEmptyLocks();
  renderMakeNoSel();
  if (mcFor !== baseKey()) mcInFlight = false; // 앞 기준의 카드 읽기는 버린다(응답은 기준으로 걸러진다)
  selFindInFlight = false; // 앞 기준의 찾기는 버린다(응답은 reqId로 걸러진다)
  renderSelBase();
  if (vmUsageTimer) { clearTimeout(vmUsageTimer); vmUsageTimer = null; }
  vmUsageReq = 0;
  vmUsageInFlight = false;
  if (!b && activeTab === 'select' && selSub === 'bind' && !bindLinking) showSelSub('home');
  if (activeTab === 'select' && selSub === 'rename') { if (b && !bigUnread()) scheduleRename(); else renderRenameScreen(); }
  if (activeTab === 'select' && selSub === 'make' && !mkRunning) { if (b && !bigUnread()) scheduleMake(); else renderMakeScreen(); }
  if (!b) {
    usageMap = null;
    clearLibVars(); // ① 지난 기준의 라이브러리 값이 목록에 남지 않게(§4.6 "따라가기")
    deletedUse = { count: 0, nodeIds: [] };
    vmUsageSig = '';
    renderSelHome();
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

/** 사용 수 요청 — why: quiet(진입·창 다시 들어옴) / work(작업 직후) / selection(선택 변경) / user(↻·[읽기]). */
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
  if (changed) {
    usageMap = new Map(Object.entries(msg.usage));
    const libChanged = libSig(msg.libraryVars) !== libSig(libVars);
    libVars = msg.libraryVars;
    deletedUse = msg.deleted;
    if (libChanged) libRedraw(); // ③ 새 libVars로 변수 목록을 다시(§4.6 "따라가기")
    mkLibChanged(); // 만들기 화면 미리보기의 쓰임은 라이브러리 묶음을 뺀 것(SC-D46) — 묶음이 바뀌었으면 다시 보낸다
  }
  renderSelHome();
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
  // 상세가 열린 변수가 없는 표는 그 변수가 생기기 전에 읽기 시작한 낡은 표다.
  // 적용하면 줄이 사라지고, 복제 상세를 닫을 때 포커스가 첫 머리(color 그룹)로 떨어진다(§4.9).
  // 저장 뒤 표를 기다리는 중이면 빠짐(지워짐)도 받아야 하므로 그대로 둔다.
  const openId = ed && !ed.create && !ed.saving?.awaitingTable ? ed.v.id : null;
  if (openId && !msg.vars.some((v) => v.id === openId)) { varTableDropped = true; return; }
  const sig = JSON.stringify([msg.collections, msg.vars]);
  const edRebase = !!ed?.saving?.awaitingTable;
  const first = !vmTableKnown;
  vmTableKnown = true;
  if (sig === vmTableSig && !first) {
    if (edRebase) edOnVarTable(msg); // 고치기 저장 뒤 첫 표는 직전과 같아도 팝업 base를 새로 잡는다(§4.4 고치기)
    return;
  }
  vmTableSig = sig;
  vmCols = msg.collections;
  vmVars = msg.vars;
  if (cellEd && !first) cellRedrawPending = true; // 칸 편집 창이 열린 동안은 미루고 닫힐 때 그린다(§4.6 V-F1)
  else if (vmOpen || first) renderVarScreen();
  if (unusedState === 'result') unusedRender(); // 안 쓰는 변수 팝업 — 새 표로 다시(낡은 줄 빼기, docs/unused-vars.md §3)
  if (edRebase) edOnVarTable(msg); // 목록을 새 표로 그린 뒤(이름 검사 · 후보도 새 표로)
  runAfterTable(); // 새 변수 · 복제 · 삭제 뒤 포커스 · 상세(§4.9)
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
function renderVarList(): void {
  if (!vmOpen || varScreen() !== 'list') return;
  closeCellEd(); // 다시 그리면 칸이 바뀐다 — 열린 칸 편집 창은 고치지 않고 닫는다(열린 동안은 미뤄 여기 오지 않음)
  const sel = currentSel();
  renderSidebar(sel);
  const tree = $('varTree');
  const prevScroll = window.scrollY;
  const hadFocus = tree.contains(document.activeElement);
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
  if (Math.abs(window.scrollY - prevScroll) > 1) window.scrollTo(0, prevScroll);
}
/** 표 하나(grid) — 열 머리(가로 스크롤 그릇 밖 · sticky) + 몸통(경로 머리 · 줄, 넘치면 가로 스크롤). */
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
  body.addEventListener('scroll', () => {
    hm.style.transform = `translateX(${-body.scrollLeft}px)`;
    if (cellEd && body.contains(cellEd.cellEl)) closeCellEd(); // 표 몸통 가로 스크롤 — 고치지 않고 닫음(§4.6 V-F1)
  }, { passive: true });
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
  const link = document.createElement('button');
  link.type = 'button';
  link.className = 'ed-plink';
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
      if (ev.key === 'ArrowDown') { if (i >= opts.length - 1 && !link.hidden) link.focus(); else opts[Math.min(opts.length - 1, i + 1)]?.focus(); }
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
          const other = !scopeFits(pk.selfScopes, judgeScopes(r));
          const tag = other ? `<span class="ed-ptag">${escapeHtml(t('edit.pickOtherScope'))}</span>` : '';
          const o = option('', rowHtml(r.id, leafName(r.name), tag), r.name, () => ctx.pick(r.id), r.id === curId);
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
    if (!all.global) note(t('edit.pickNoLib')); // Global은 안내 줄 없음(VF-D15 — 규칙 밖 지금 대상 줄만)
    // 링크(§4.8) — 숨긴 후보가 있을 때만. 켠 상태면 "용도가 맞는 변수만 보기".
    link.hidden = !pk.other && hidden === 0;
    link.textContent = pk.other ? t('edit.pickShowFit') : t('edit.pickShowOther', { n: hidden });
    opts.forEach((o, i) => (o.tabIndex = i === 0 ? 0 : -1));
  };
  link.addEventListener('click', () => {
    pk.other = !pk.other;
    render();
    link.focus();
  });
  link.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowUp') { ev.preventDefault(); opts[opts.length - 1]?.focus(); } });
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
  el.append(srow, body, link);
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
const PICKER_MAX = 280; // V-F3 — 줄 32(지금 대상 바탕 · 값 오른쪽)라 240이면 약 6줄
const PICKER_MIN = 160; // 검색 40 + 링크 24 + 줄 3개 96
function edPlacePicker(f: EdField, el: HTMLElement): void {
  const field = f.dd.querySelector<HTMLElement>('.ed-field');
  const scroller = f.dd.closest<HTMLElement>('.m-scroll');
  if (!field || !scroller) return;
  const fr = field.getBoundingClientRect();
  const sr = scroller.getBoundingClientRect();
  const below = sr.bottom - fr.bottom - 4;
  const above = fr.top - sr.top - 4;
  let up = false;
  let h = PICKER_MAX;
  if (below >= PICKER_MAX) up = false;
  else if (above >= PICKER_MAX) up = true;
  else { up = above > below; h = Math.max(PICKER_MIN, Math.min(PICKER_MAX, up ? above : below)); }
  el.style.maxHeight = `${h}px`;
  if (up) { el.style.bottom = `${f.dd.offsetHeight - field.offsetTop + 2}px`; el.style.top = 'auto'; }
  else { el.style.top = `${field.offsetTop + field.offsetHeight + 2}px`; el.style.bottom = 'auto'; }
  el.classList.toggle('up', up);
  // 최소 높이로도 잘리면 층이 다 보이게 본문을 스크롤한다.
  const er = el.getBoundingClientRect();
  if (er.top < sr.top || er.bottom > sr.bottom) el.scrollIntoView({ block: 'nearest' });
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
    // 고르개 목록 최대 PICKER_MAX(280)는 플러그인 창 안에 남는 높이에 맞춰 줄어든다(최소 PICKER_MIN).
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
window.addEventListener('scroll', (e) => { if (cellEd && (e.target === document || e.target === document.documentElement)) closeCellEd(); }, true);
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
  if (e.create) return e.create.opener && document.body.contains(e.create.opener) ? e.create.opener : $('btnCreateVar');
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
/** 새 변수 컬렉션(V-F2 VF-D23) — 등급과 상관없이 지금 보고 있는(사이드바에서 고른) 컬렉션. 무료 플러그인 Semantic이면 팝업이 F2 잠금. */
function newVarCollection(): VarCollection | undefined {
  const sel = currentSel();
  return sel.kind === 'col' ? vmCols.find((c) => c.id === sel.id) : undefined;
}

/** 표가 온 뒤 할 일(새 변수 · 복제 · 삭제 뒤) — 그 항목으로 포커스 · 상세 열기. pick = 그 컬렉션을 직접 고름으로(새 변수 · 복제 — §4.9 F9). */
let afterTable: { focus?: string; openDetail?: string } | null = null;
function runAfterTable(): void {
  if (viewVarsPending) { viewSelVars(); return; } // [변수 보기]를 누른 뒤 온 첫 표(§4.1b)
  const job = afterTable;
  if (!job) return;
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
  // 지운 뒤 포커스 — 같은 그룹의 다음 항목, 없으면 이전, 그것도 없으면 그룹 머리.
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
  const after = next?.dataset.key ?? `g:${gKey}`;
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
    afterTable = { focus: after };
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
function openPopupFrom(storeId: string, title: string, returnFocus: HTMLElement): void {
  const content = $(storeId);
  const body = document.createElement('div');
  body.appendChild(content);
  content.hidden = false;
  // [닫기]는 보조 — 팝업의 주 버튼은 본문의 [내보내기] 하나(ia-v4 §4.3a-2 "팝업의 주 버튼은 하나" — C-D14 따름 원칙).
  openModal(title, body, [modalButton(t('common.close'), closeModal)], returnFocus, () => {
    // 팝업을 닫으면 오류 상자를 지운다 — 다시 열면 상자 없이 [내보내기]가 주 버튼(§4.3a-2 "상자가 사라지는 때" ③).
    for (const st of Array.from(content.querySelectorAll<HTMLElement>('.status'))) {
      if (st.querySelector('.ux.danger')) setStatus(st.id, '', '');
    }
    releasePrimaries(content);
    content.hidden = true;
    $('popupStore').appendChild(content); // 팝업이 지워지기 전에 원래 자리로
  });
}
function openExportPopup(returnFocus: HTMLElement): void {
  openPopupFrom('exportPopBody', t('export.title'), returnFocus);
}
function openMoreMenu(): void {
  const btn = $('btnVarMore');
  const r = btn.getBoundingClientRect();
  openMenu(r.left, r.bottom + 2, [
    // 항목은 하나다(S-4 SC-D60) — "안 쓰는 변수 찾기"는 머리 줄 단추(#btnVarUnused)로 나갔다.
    { label: t('list.menuExport'), onSelect: () => openExportPopup(btn), focusElsewhere: true },
  ], btn);
}
/* ---------- 리스너 ---------- */
// 하단 [＋ 변수 만들기](V-F2 VF-D17) — 고른 컬렉션에 새 변수(지금 새 변수와 같음). 잠그지 않는다(§4.9 F2 — 잠금은 팝업이).
$('btnCreateVar').addEventListener('click', () => openNewVar($('btnCreateVar')));
$('btnVarMore').addEventListener('click', openMoreMenu);
// 안 쓰는 변수 찾기(docs/unused-vars.md) — 파일 전체, 무료. 쓰기 잠금은 WAIT_LINK_IDS(setWait)가 건다.
$('btnVarUnused').addEventListener('click', () => openUnused($('btnVarUnused')));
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
  if (!bindPreviewed || selFindFor !== baseKey()) {
    if (bindFinding || selFindInFlight || bindVarPending) return; // 한 번에 하나(§7)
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
function readSelData(why: ReadWhy, find = true): void {
  if (!baseline) return;
  requestManagerUsage(why === 'work' ? 'work' : 'quiet');
  if (find) readSelFind(why === 'work' || why === 'reentry' || selFindDeferred || selFindFor !== baseKey());
  // 만들기 카드(§4.1 "읽기") — 카드 1 찾기와 같은 때. 추출 · 미리보기가 실패한 카드 자리면 들어올 때마다 다시(F-D4).
  if (why === 'work' || why === 'reentry' || why === 'expand' || mcDeferred || mcFor !== baseKey() || mcFailedFor === baseKey()) mcRead();
}
/** 카드 1 자동 찾기 — 조용한 읽기, 300개 규칙, 쓰기 중이면 미룬다, 한 번에 하나(§2.6 · §7). */
function readSelFind(force = true, user = false): void {
  if (!baseline || isMini || activeTab !== 'select') return;
  if (selFindDeferUserFor === baseKey()) user = true; // 미룬 사용자 읽기 — 300개 규칙 없이(끝나면 읽은 기준)
  if (!force && !user && selFindFor === baseKey()) return;
  const redraw = (): void => { if (selSub === 'bind') renderBindChrome(); else renderSelHome(); };
  if (!user && bigUnread()) { redraw(); return; } // 연결 화면이면 "큰 선택" 모습으로
  if (bindLinking || opBusy() || wizardRunning) {
    selFindDeferred = true;
    if (user) { selFindDeferUserFor = baseKey(); redraw(); } // 미룬 동안은 읽는 중 모습
    return;
  }
  selFindDeferred = false;
  selFindDeferUserFor = null;
  selFindInFlight = true;
  selFindUserBase = user ? baseKey() : null;
  if (user) runBindPreview(); else runBindPreview(true);
  renderSelHome();
}

/** 사용자 찾기 공용 길 — 카드 · 목록 자리의 [읽기] · [다시 읽기], 알림의 [다시 읽기], 찾기 실패 [다시 시도].
 *  맨 앞에서 취소 · 실패 기준을 지운다(다른 작업 중이라 미루더라도 — §2.6 · §4.1 4′ · §4.2 "끝나는 때"). */
function userFind(): void {
  clearFindEnd();
  readSelFind(true, true);
}
/** 작업이 끝날 때마다(쓰기든 아니든) 미룬 사용자 읽기를 확인해 보낸다. */
function flushDeferredUserRead(): void {
  if (!baseline || opBusy() || bindLinking || wizardRunning) return;
  if (selFindDeferUserFor === baseKey()) readSelFind(true, true);
  if (mcDeferUserFor === baseKey()) mcRead(true);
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
  if (bindLinking || opBusy() || wizardRunning) { mcDeferred = true; if (user) mcDeferUserFor = baseKey(); return; }
  mcDeferred = false;
  mcDeferUserFor = null;
  mcInFlight = true;
  mcSendBase = baseKey();
  mcExtractReq = mcNextReq();
  mcPreviewReq = 0;
  opSilent = true; // OPS 밖 — 진행 테두리 대상이 아니다(§4.1 "사용자가 누른 읽기" · §2.6)
  send({ type: 'EXTRACT', nodeIds: baseline.ids, reqId: mcExtractReq });
  opSilent = false;
}
/** 카드의 reqId 응답이면 받고 true — 메인 처리기(값을 직접 고르기의 tokens · #createStatus · #semMap)를 타지 않는다. */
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
  return mcShown().map((tk, i) => ({ tk, i })).sort((a, b) => (b.tk.count ?? 0) - (a.tk.count ?? 0) || a.i - b.i).slice(0, 4).map((x) => x.tk);
}
/**
 * 만들기 카드 — 상태 6 · 상태 5(lib — 안내 카드 아래, 제목 "변수가 안 붙은 값 {n}곳", 텍스트 스타일 줄은 안내 카드에).
 * 미리보기만(DS-3a S3-D6): 많이 쓴 값 최대 4줄 + "외 {k}개 — 만들기 화면에서 모두 보고 골라요". 입구는 할 일 [변수 만들기] 하나.
 * n = null이면 이 기준의 추출 결과가 없음(추출 실패).
 */
function renderMakeCard(put: (el: HTMLElement) => void, lib?: { n: number | null }): void {
  const base = baseKey();
  const title = lib ? (lib.n != null ? t('mkc.titleLib', { n: lib.n }) : t('v4.reading')) : t('v4.noVarsFile');
  const findHere = selFindFor === base && !selFindInFlight;
  // 텍스트 스타일만 연결하기(§4.1) — 상태 6은 카드 본문에 "Text Style {t}곳", [{t}곳 연결]은 할 일 줄 첫 칸(S3-D2). 상태 5는 안내 카드에.
  const tsText = (into: (content: (string | Node)[]) => void): void => {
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
      if (selFindFor !== base) { requestManagerUsage('user'); userFind(); }
      mcRead(true);
      renderSelHome();
    });
    rd.dataset.k = 'mkReread';
    const subs: (string | Node)[] = [];
    tsText((c) => subs.push(...c)); // 실패면 찾기 결과만으로 정한다(§4.1b "주 버튼을 정하는 때")
    put(selCard({ title: t('mkc.readFailed'), subs, actions: [rd] }));
    selTodo.mcDone = true;
    return;
  }
  // 보여 줄 집합이 마지막으로 미리보기한 집합과 다르면 다시 보낸다(§4.1 상태 5 "미리보기 · 만들기 토큰") — 그동안 읽는 중.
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
    else putTypeMark(sw, 'FLOAT', 'sm');
    sw.setAttribute('aria-hidden', 'true');
    const v = document.createElement('span');
    v.className = 'v';
    v.textContent = isColor ? (tk.value as string).toUpperCase() + alphaTail(tk.alpha) : typeof tk.value === 'number' && tk.unit === 'percent' ? `${tk.value}%` : String(tk.value);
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
const selTodo: { link: number; makeGo: string | null; view: boolean; wait: boolean; mcDone: boolean } = { link: 0, makeGo: null, view: false, wait: false, mcDone: false };
/** 맨 위 카드 머리(선택 이름 · [다시 읽기]) — renderSelHome이 만들고 finishSelFocus가 맨 위 카드 첫 줄로 넣는다. */
let selHeadEl: HTMLElement | null = null;
const SEL_TOOLS = $('selTools');

function renderSelHome(): void {
  if (activeTab !== 'select' || selSub !== 'home' || !curSel) return;
  const cards = $('selCards');
  // 카드 영역 안 버튼에 포커스가 있었으면 그 data-k와 할 일 줄 칸 번호를 기억 — 없는 버튼(data-k 없음)은 ''로(대체 규칙만 탄다).
  const act = document.activeElement as HTMLElement | null;
  const hadFocus = act && cards.contains(act) ? act.dataset.k ?? '' : null;
  const slot = act && SEL_TOOLS.contains(act) ? Array.from(SEL_TOOLS.querySelectorAll('button')).indexOf(act as HTMLButtonElement) : -1;
  $('selHome').appendChild(SEL_TOOLS); // 카드를 지우기 전에 할 일 줄을 빼 둔다(늘 있는 요소 — 맨 위 카드로 다시 옮긴다)
  clearMount(cards);
  Object.assign(selTodo, { link: 0, makeGo: null, view: false, wait: false, mcDone: false });
  const noSel = !baseline;
  // 할 일 — 목록 기준이 없으면 잠금.
  for (const id of ['btnGoMake', 'btnGoRename']) setLock($(id), (baseline ?? curSel).count ? null : 'prereq', t('status.noSelection'));
  // 머리(S3-D3) — 선택 이름 · 기준이 지금 선택과 다르면 [다시 읽기](S3-D4)
  selHeadEl = null;
  if (baseline) {
    const h = document.createElement('div');
    h.className = 'sel-card-head';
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
  const done = (): void => finishSelFocus(hadFocus, slot);
  const localZero = localVarsZero();
  // 1 첫 정보 전
  if (!vmTableKnown && !prereqKnown) { put(selCard({ title: t('v4.loading') })); return done(); }
  // 2 선택 없음 — 그 글을 제목으로 하는 카드 하나 + 할 일 줄(§4.1b)
  if (noSel) {
    put(selCard({ title: t('v4.noSel'), subs: localZero ? [t('v4.noVarsFile')] : [] }));
    return done();
  }
  const findReady = selFindFor === baseKey() && !selFindInFlight;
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
    put(selCard({ title: t('list.big'), actions: [rd] }));
    return done();
  }
  const counts = findReady ? bindCardCounts() : null;
  const reading = (): HTMLElement => selCard({ title: t('v4.reading') });
  // 5 · 6 로컬 변수 0개 — 쓰는 변수 결과가 온 뒤 가린다(오기 전에는 4 읽는 중).
  if (localZero) {
    mcKick(); // 만들기 카드 읽기는 쓰는 변수 결과를 기다리지 않는다(§4.1 "읽기")
    if (!usageReady) { put(reading()); return done(); }
    selTodo.wait = true;
    const libDirect = libDirectNow();
    if (libDirect.length) {
      // 상태 5 — 안내 카드(같은 값 줄 → 텍스트 스타일 줄) → 남은 값 ≥ 1이면 만들기 카드 → 카드 3.
      const base = baseKey();
      const split = mcFor === base ? mcLibSplit() : null; // 이 기준의 추출 결과가 오기 전에는 판정하지 않는다
      const makeShown = mcFailedFor === base ? !split || split.left.length > 0 : !!split && split.left.length > 0;
      // 만들기 카드가 없으면(남은 값 0) 추출 · 미리보기는 끝난 것이다 — 미리보기를 보내지 않음(§4.1b "주 버튼을 정하는 때").
      if (!makeShown && split && !mcInFlight) selTodo.mcDone = true;
      if (mcFailedFor === base && !mcInFlight) selTodo.mcDone = true;
      const subs: (string | Node)[] = [];
      if (split && split.L > 0 && !mcExtracting()) subs.push(t('v4.libSame', { k: split.L }));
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
/** 할 일 줄을 맨 위 카드 마지막 줄로(§4.1b) — 첫 칸이 늘 주 버튼 자리(S3-D2). 머리는 맨 위 카드 첫 줄로(S3-D3). */
function buildSelTop(): void {
  const top = $('selCards').querySelector<HTMLElement>(':scope > .sel-card');
  const make = $('btnGoMake') as HTMLButtonElement;
  const rename = $('btnGoRename') as HTMLButtonElement;
  SEL_TOOLS.querySelector('[data-k="todo-link"]')?.remove();
  // 상태 5 · 6은 찾기와 만들기 카드의 추출 · 미리보기가 모두 온 뒤 정한다 — 실패도 온 것(§4.1b).
  const findArrived = !selFindInFlight && (selFindFor === baseKey() || findFailedHere());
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
  if (makeGo) {
    SEL_TOOLS.insertBefore(make, SEL_TOOLS.firstChild);
    primary = make;
  } else if (linkN > 0) {
    const go = selBtn(t('v4.linkN', { n: linkN }), (el) => { showSelSub('bind', el); }, true);
    go.dataset.k = 'todo-link';
    go.classList.add('ds-btn--lg');
    go.title = go.textContent ?? '';
    SEL_TOOLS.insertBefore(go, make);
    primary = go;
  } else if (view) primary = make;
  for (const b of [make, rename]) { const on = b === primary; b.classList.toggle('primary', on); b.classList.toggle('ds-btn--primary', on); }
  if (!top) return;
  top.classList.add('top');
  // 본문(제목 · 둘째 줄 · 상태 버튼)을 한 묶음으로 — 머리 · 본문 · 할 일 줄 사이 space-4(카드 lg — §4.1b "카드 치수")
  const body = document.createElement('div');
  body.className = 'sel-body';
  body.append(...Array.from(top.childNodes));
  top.append(body);
  if (selHeadEl) top.prepend(selHeadEl);
  top.appendChild(SEL_TOOLS);
}
/** 대체 포커스(§4.1b "포커스") — 카드 영역 위에서 첫 버튼(머리 [다시 읽기] 제외), 끝 자리는 할 일 줄 첫 칸. */
function selFallbackFocus(skipCards = false): HTMLElement {
  const first = SEL_TOOLS.querySelector<HTMLElement>('button') ?? $('btnGoMake');
  if (skipCards) return first;
  return $('selCards').querySelector<HTMLElement>('button:not([data-k="rebase"])') ?? first;
}
/** 다시 그린 뒤 포커스(§4.1b) — 같은 data-k(할 일 줄은 동작 키 todo-link · todo-make · todo-rename), 할 일 줄에서 같은 키가 없으면
 *  같은 칸 번호(줄었으면 마지막 칸), 그 밖에는 대체 포커스. 없어진 것이 [연결 풀기]면 바로 할 일 줄 첫 칸. */
function finishSelFocus(key: string | null, slot = -1): void {
  buildSelTop();
  if (key === null) return;
  const cards = $('selCards');
  const same = key ? cards.querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`) : null;
  let target = same;
  if (!target && slot >= 0) { const bs = Array.from(SEL_TOOLS.querySelectorAll<HTMLElement>('button')); target = bs[Math.min(slot, bs.length - 1)] ?? null; }
  (target ?? selFallbackFocus(key === 'unbind')).focus({ preventScroll: true });
}
/** 로컬 변수 0개인데 이 기준의 카드 읽기가 없으면 시작한다(쓰는 변수 결과를 기다리지 않는다 — §4.1 "읽기"). */
function mcKick(): void {
  if (!baseline || mcInFlight || mcFor === baseKey() || mcFailedFor === baseKey() || (bigUnread() && mcDeferUserFor !== baseKey())) return;
  queueMicrotask(() => { if (!mcInFlight && mcFor !== baseKey()) { mcRead(); if (mcInFlight) renderSelHome(); } });
}
/** 텍스트 스타일만 연결하기(§4.1) — 상태 5 안내 카드 안에 "Text Style {t}곳", [{t}곳 연결]은 할 일 줄 첫 칸(§4.1b S3-D2). */
function tsOnlyExtra(subs: (string | Node)[]): void {
  const n = bindPreviewed && selFindFor === baseKey() ? tsAllNodes().size : 0;
  if (!n) return;
  subs.push(t('v4.tsPlaces', { t: n }));
  selTodo.link = n;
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
  // m = n = 0 — 후보 없는 글자 자리만 남아도 이 모습이다(SC-D32 ⑥). 할 일 첫 칸 [변수 보기](주 — S3-D9). 카드 바탕은 보통 카드.
  if (m === 0 && n === 0 && s === 0) {
    selTodo.view = true;
    const mb = markMains(boundMains());
    put(mainsSub(selCard({ title: t('v4.allBound'), cls: 'done', subs: mb })));
    return;
  }
  if (m === 0 && n === 0) {
    selTodo.view = true;
    // 손볼 곳 [보기]는 둘째 줄 끝 링크(할 일 줄에 넣지 않는다 — §4.1b 표)
    const v = selLink(t('v4.view'), (el) => { bindSkipsOpen = true; showSelSub('bind', el); renderBindTree(); });
    v.dataset.k = 'skips';
    const fix = document.createElement('span');
    fix.className = 'fix-line';
    fix.append(`${t('v4.fixPlaces', { s })} · `, v);
    const mb = markMains(boundMains());
    put(mainsSub(selCard({ title: t('v4.allLinked'), cls: 'done', subs: [...mb, fix] })));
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
  const mainIds = m > 0 ? mainUnitIds(bindCandidates, bindTsRows) : [];
  if (mainIds.length) subs.push(...markMains([mainsLineEl(mainIds)]));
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
  const other = otherWriteOp() ?? (bindLinking ? t('op.bind') : null);
  if (other) setWait(un, t('bind.waitOp', { op: other }));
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
