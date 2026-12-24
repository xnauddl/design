/* ============================================================
   code.ts — 샌드박스 엔트리 & 메시지 라우터 (모든 figma.* 호출 지점)
   ============================================================ */
import { createSharedRead } from './lib/sharedMains';
import type { UiToCode, CodeToUi, RenameChange, VarInfo, VarMode, VarUpdateError, RoleRow, TokenState } from './shared/messages';
import { post } from './shared/messages';
import { t } from './lib/i18n'; // 화면에 보이는 문구는 i18n 한 곳에서(PR 4) — 플러그인 쪽도 같은 표를 쓴다
import { extractFromSelection } from './lib/extract';
import { dropAncestors } from './lib/selectNodes'; // 부모 · 자식이 겹치면 안쪽만(ia-v4 §4.1 B.140 SD-D7)
import { createDraftTokens, nameCreateCandidates, type CreateItem } from './lib/createMissing'; // 무료 — 후보 없는 값은 연결할 때 Global로(ia-v4 §2.9c — B.69)
import { createTokens, previewCreateTokens, plannedGlobalNames, createUsageRoles, scanTextStyles, scanExistingTextStyles, createSemanticTextStyles, applyTextStyleRows, planExistingTextStyles, applyRegisteredTextStyles, textStyleCandidateTest, dropRemoteClusters, prunePaletteColors, editValueToFigma, createManualVariable, duplicateVariable, deleteVariable, VarNameError, VarGoneError } from './lib/variables';
import { applyVariableToNodes } from './lib/applyVar';
import { clusterTextStyles, nameTextStyles, splitDecimalClusters, tsSig, anchorOfFor } from './lib/textStyles';
import { bindSelection, bindSelectedItems, collectLiveVarIds, collectLocalMains, countDeleted, countUsage, findUsers, readVarInfos, resetFontWait, resetRemoteMemo, rememberedRemote, noteRemote, unbindDeleted, type LocalMains } from './lib/bind';
import { userRadiusKeys } from './lib/sameValue';
import { deleteUnusedVariables, scanUnusedVariables } from './lib/unusedVars'; // 안 쓰는 변수 찾기(docs/unused-vars.md)
import { readMergePlan, runMerge } from './lib/mergeIo'; // 도구 탭 Merge duplicates(ia-v4 §4.13 — B.143)
import { adoptCollections, adoptState, collectionTiers, collectionTierInfo, ownedCollection, ownedCollections, ownedIds } from './lib/collectionRoles';
import { renameSelection, writeRole, writeRoleFromName, writeNameKey, writeKept, clearRole } from './lib/rename';
// ResolvedType·ScopeName은 변수 편집기(toValueCell)와 함께 걷혔다 — origin/main은 그 자리를
// 건드리지 않았으므로 import만 이쪽(삭제본)을 따른다.
import { rgbToHex, exportColorHex } from './lib/tokens';
import { ExportCollectionInput, ExportModeValue, ExportTextStyle, ExportVarInput, TextStyleRefs, TokenKind, compareNameNum, exportClashes, exportGlobalDupes, exportTokens, resolveExportModes, resolveExportTokens, resolveTextStyleRefs } from './lib/exporters';
import { applyPaletteSemantics } from './lib/paletteSem'; // B.153 팔레트 기본 Semantic(ia-v4 §4.11 ①)
import { generateDarkMode, generateLightFromDark, darkPrereq, darkChangedBeforeError, darkList, countUserAliasFix, fixUserAliases, pickDarkMode } from './lib/themeApply';
import { Tier, Feature, isTier } from './lib/entitlements';
import { LicenseCache, LicenseStatus, evaluateLicense, cacheFromVerify, normalizeLicenseCache, isVerifyErrCode, shouldDropCache, withTokenClaims, touchSeenAt, normalizeLicenseFloor, belowFloor, type LicenseFloor } from './lib/license';
import { checkLicenseToken, readLicenseToken } from './lib/licenseCheck'; // B.141 LK-D1 — 본체가 서버 토큰을 직접 확인
import { PURCHASE_URL, PORTAL_URL, supportConfigured, refundMailto } from './lib/licenseConfig';
import { commitUndo } from './lib/undo';
import { readStvPlan, runStv } from './lib/styleVarsIo'; // 도구 탭 스타일 → 변수(ia-v4 §4.11b — B.127)
import { previewImport, applyImport } from './lib/importIo'; // JSON 가져오기(docs/json-import.md — B.128)
import { AvChanged, peekArrange, runArrange, runUndo } from './component/arrangeIo'; // 도구 탭 Arrange variants(ia-v4 §4.12 — B.130)
import { peekSelection, readFrameSnapshot } from './component/read'; // Component Generator 분석(generator.md §3.1 — B.106, 읽기만)
import { analyzeSnapshot } from './component/analyze';
import { recommendPlan } from './component/preview';
import { createCgStore, cgAnalysisKey, isSavedAnalysis } from './component/store'; // 분석 · 계획 기록(generator.md §3.2 ⑧ — B.107b, clientStorage만)
import { runGeneration, clearRun, scanRecovery, type GenIo } from './component/generate'; // 7단계 생성(generator.md §3.3 — B.108)
import { createGenStore } from './component/genplan';
import { checkTargets, pickTargets, runApply, revertApply, scanApplyRecovery, fixApplyRow, type ApplyIo } from './component/apply'; // 8단계 적용(generator.md §3.6 — B.111)
import { syncGlobalHiding, scopesOf, isAutoHidden, keepScopes } from './lib/hiddenScopes'; // S-3b Global 패널 숨김(ia-v4 §2.9b)
import { UI_SIZE_KEY, UI_WIDTH, normalizeUiSize, uiHeight, uiWidth } from './lib/uiSize';
import type { VarCell, VarCollection, VarRow, VarType, LibraryVar } from './lib/varTable';
import { sameCell } from './lib/varTable';
import { sameScopes } from './lib/scopes';

/* IA v3: 창은 560 × 510 고정(2026-12-01 W-D1 → 560 × 570, 2026-11-06 가로 400 → 480, 2026-11-12 V2 480 → 560), [—]로 최소화(140 × 104, 펼치기 버튼만). 높이 전환(660 ↔ 860)과 넓은 창(760)은 없앴다.
   최소화는 기억하지 않는다 — 다시 열면 늘 펼친 크기다. 긴 목록은 패널 body가 스크롤한다(#18). */
figma.showUI(__html__, { width: UI_WIDTH, height: uiHeight('default'), themeColors: true });
// 예전 높이 전환이 남긴 저장값('large')은 더 이상 쓰지 않는다 — 지워 둔다.
figma.clientStorage.deleteAsync(UI_SIZE_KEY).catch(() => {});

const selection = () => figma.currentPage.selection;

/* ---------- 라이선스/티어 ----------
   M1: 개발용 강제 티어 토글 · M2: 외부 키 캐시/grace · M2.1: 서명(JWT) 검증 ·
   M2.2: 네트워크(서버 호출)는 UI 아이프레임에서 하고 결과(LICENSE_VERIFIED)를 받는다.
   B.141 LK-D1: UI 메시지는 꾸밀 수 있으므로 서버 토큰의 서명 · 클레임은 여기(본체)서 확인하고,
   캐시에 토큰을 두어 열 때 · 켜 둔 동안(10분 타이머 — LK-D3) 다시 확인한다. 옛 토큰은 floor(LK-D1b)로 막는다. */
const DEV_TIER_KEY = 'dsl.devTier';
const CACHE_KEY = 'dsl.licenseCache';
/** 사용자 id → 받지 않을 토큰 iat 상한(초) — 캐시를 지워도 남는다(B.141 LK-D1b). */
const FLOOR_KEY = 'dsl.licenseFloor';
/** 켜 둔 동안 라이선스 타이머 한 칸(B.141 LK-D3). */
const LICENSE_TICK_MS = 10 * 60 * 1000;
/** stale일 때 다시 확인을 보내는 칸 간격(6칸 = 60분 — LK-D3 ②). */
const VERIFY_EVERY_TICKS = 6;
// #19: 기준 크기·리네임 맥락 깊이는 설정 탭에서만 바꾸고 이 파일에 기억한다(입력을 단계에 두지 않으므로).
const SETTINGS_KEY = 'dsl.settings';
// 허용오차는 없앴다(IA v3 §4.8, 2026-11-03) — 연결은 언제나 "같은 값"만 찾는다. 예전 버전이 저장한
// `tolerance` · `grid`(격자 — S-6c1에서 토큰 단계와 함께 없앰, Q3-1) 필드는 읽지도 쓰지도 않는다.
const SETTINGS_DEFAULT = { base: 16, maxDepth: 8 };

let devTier: Tier = 'free'; // 개발용 강제 티어(검증 키가 없을 때만 적용)
let cache: LicenseCache | null = null; // 검증된 라이선스 캐시(우선)
let bindCancel = false; // UX6: 진행 중 바인딩 취소 플래그
let importCancel = false; // JSON 가져오기 쓰기 취소(docs/json-import.md §2 ④)
let mergeCancel = false; // Merge duplicates 읽기 취소(ia-v4 §4.13 — CANCEL{op: 'merge-read'}, unusedCancel과 따로)
let unusedCancel = false; // 안 쓰는 변수 읽기 · 다시 확인 취소(docs/unused-vars.md §5 — bindCancel과 따로)
let bindCancelTurn = 0; // B.134 RS-D3 — [취소]가 온 때의 찾기 차례. 잠금을 기다리던 찾기도 이 차례 이하면 걷지 않는다
let bindFindTurn = 0; // 찾기(preview) 요청 차례(IA v4 §7) — 더 새 찾기가 있을 때만 앞 찾기를 버린다
/** 찾기 · 연결 요청 줄(IA v4 §7) — 앞 요청이 끝나야 다음이 돈다. 겹쳐 깨어나지 않는다. */
let bindChain: Promise<void> = Promise.resolve();
function acquireBind(): Promise<() => void> {
  const prev = bindChain;
  let release: () => void = () => {};
  bindChain = new Promise<void>((res) => (release = res));
  return prev.then(() => release);
}
/** 실제 연결(APPLY preview 아님 · APPLY_SELECTED)이 도는 중 — 찾기가 이것을 취소하지 않는다. */
let bindLinkRunning = false;

function effective(): {
  tier: Tier;
  source: 'key' | 'dev' | 'none';
  status?: LicenseStatus;
  expiresAt?: number;
  licenseExpiresAt?: number;
} {
  // B.126: 캐시는 묶인 사용자가 지금 로그인한 사용자일 때만 쓴다(로그인 없음 · 다른 계정이면 무료).
  if (cache && cache.userId === currentUserId()) {
    const ev = evaluateLicense(cache, Date.now());
    return { tier: ev.tier, source: 'key', status: ev.status, expiresAt: cache.expiresAt, licenseExpiresAt: cache.licenseExpiresAt };
  }
  if (devTier !== 'free') return { tier: devTier, source: 'dev' };
  // 개발 빌드에선 강제 티어 토글이 활성 출처(free 포함) — UI가 토글 상태를 숨기지 않도록.
  if (__DEV__) return { tier: 'free', source: 'dev' };
  return { tier: 'free', source: 'none' };
}

const currentTier = (): Tier => effective().tier;
/** Free/Paid 2티어 — 유료면 모든 유료 기능 해금. */
/**
 * 한 읽기(같은 reqId · 같은 nodeIds)의 텍스트 스타일 미리보기와 찾기(APPLY preview)가 메인 모으기를 함께 쓴다(ia-v4 §7 "읽기 속도" SP-D4).
 * 진행 중 작업을 그대로 나눠 받고(순서 무관), 둘 다 받았거나 다른 reqId가 오면 버린다. 취소하지 않는다.
 */
const sharedLocalMains = createSharedRead((sel: readonly SceneNode[]) => collectLocalMains(sel));

/**
 * 목록 기준 + 인스턴스의 메인 컴포넌트(ia-v3 §2.11 11번) — 추출 · 텍스트 스타일 세 길이 함께 쓴다.
 * roots: 목록 기준(메인 루트 안에 든 것은 메인 쪽이 덮으므로 뺀다) + 메인 단위 루트. unitOf: 메인 안 레이어 id → 메인 단위 id.
 */
async function withLocalMains(sel: readonly SceneNode[], given?: Promise<LocalMains>): Promise<{ mains: LocalMains; roots: SceneNode[]; unitOf: Map<string, string> }> {
  const mains = await (given ?? collectLocalMains(sel));
  const unitRoots = mains.units.flatMap((u) => u.roots);
  if (!unitRoots.length) return { mains, roots: [...sel], unitOf: new Map() };
  const rootIds = new Set(unitRoots.map((r) => r.id));
  const insideUnit = (n: BaseNode): boolean => {
    for (let p: BaseNode | null = n; p; p = p.parent) if (rootIds.has(p.id)) return true;
    return false;
  };
  const unitOf = new Map<string, string>();
  for (const u of mains.units) {
    const stack: SceneNode[] = [...u.roots];
    while (stack.length) {
      const n = stack.pop() as SceneNode;
      if (!unitOf.has(n.id)) unitOf.set(n.id, u.id);
      if ('children' in n) for (const c of (n as ChildrenMixin).children as readonly SceneNode[]) stack.push(c);
    }
  }
  return { mains, roots: [...sel.filter((r) => !insideUnit(r)), ...unitRoots], unitOf };
}
/** 글자 id들의 서로 다른 메인 단위 id(처음 나온 순서). */
const unitsOfIds = (ids: readonly string[] | undefined, unitOf: ReadonlyMap<string, string>): string[] => {
  const out: string[] = [];
  for (const id of ids ?? []) {
    const u = unitOf.get(id);
    if (u && !out.includes(u)) out.push(u);
  }
  return out;
};

const isPaid = (): boolean => currentTier() === 'paid';
/** S-3b(ia-v4 §2.9b) — 변수 쓰기 작업이 성공해 끝날 때 commitUndo 직전에 맞춘다. 바꾼 수(실패하면 0 — 작업 결과는 그대로). */
async function syncHiding(): Promise<number> {
  try {
    return await syncGlobalHiding(isPaid());
  } catch (e) {
    console.warn('[S-3b] syncGlobalHiding', e);
    return 0;
  }
}

/** 무료와 Semantic 컬렉션(IA v4 §4.9 · F2 · F10) — 무료면 플러그인 Semantic 컬렉션(`ownedCollection(…, 'semantic')`)에
    새 변수를 만들거나 그 안의 변수를 복제하지 못한다. 별칭 비율로 Semantic 계층인 사용자 컬렉션은 막지 않는다. */
async function paidSemanticTarget(collectionId: string | undefined): Promise<boolean> {
  if (isPaid() || !collectionId) return false;
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  return ownedCollection(cols, 'semantic')?.id === collectionId;
}

/** Merge duplicates 끝(ia-v4 §4.13 "끝") — 쓰기가 있었으면 syncHiding(변수 탭) → commitUndo 한 번(MG-D8). */
async function finishMerge(tab: 'vars' | 'styles', wrote: boolean): Promise<void> {
  if (!wrote) return;
  try {
    if (tab === 'vars') await syncHiding(); // S-3b
  } finally {
    commitUndo(figma);
  }
}

/** Paid 게이트: 아니면 PREMIUM_REQUIRED 안내 후 false. (미리보기/탐색은 호출 전에 허용) */
function requirePaid(feature: Feature, reqId?: number): boolean {
  if (isPaid()) return true;
  post({ type: 'PREMIUM_REQUIRED', feature, ...(reqId != null ? { reqId } : {}) }); // 거절도 그 요청의 reqId(ia-v4 §4.11a ②)
  return false;
}

interface LicenseNote { text: string; kind: 'ok' | 'warn'; tip?: string }

/** 지금 Figma 사용자 id(B.126 LA-D1). 로그인 없음 · 권한 없음이면 null. */
function currentUserId(): string | null {
  try {
    const u = figma.currentUser;
    return u && typeof u.id === 'string' && u.id ? u.id : null;
  } catch {
    return null;
  }
}
function currentUserName(): string | undefined {
  try {
    const n = figma.currentUser?.name;
    return typeof n === 'string' && n ? n : undefined;
  } catch {
    return undefined;
  }
}

/** 마지막으로 보낸 LICENSE_STATUS의 등급(B.141 LK-D3 ③ — 켜 둔 채 바뀌면 다시 알림). */
let lastPostedTier: Tier | null = null;
function postLicense(note?: LicenseNote, reqId?: number): void {
  const e = effective();
  lastPostedTier = e.tier;
  post({
    type: 'LICENSE_STATUS',
    ...(reqId != null ? { reqId } : {}), // 요청에 답할 때만(ia-v4 §4.11a ①) — 밀어 보내는 알림은 없음
    tier: e.tier,
    unlimited: e.tier === 'paid', // Free/Paid 2티어 — 유료면 모든 기능 해금
    source: e.source,
    status: e.status,
    expiresAt: e.expiresAt,
    licenseExpiresAt: e.licenseExpiresAt,
    note: note?.text,
    noteKind: note?.kind,
    noteTip: note?.tip,
    userId: currentUserId(),
    userName: currentUserName(),
  });
}

async function readFloor(): Promise<LicenseFloor> {
  try {
    return normalizeLicenseFloor(await figma.clientStorage.getAsync(FLOOR_KEY));
  } catch {
    return {};
  }
}
/** floor[userId] = max(지금 값, iat) — 캐시를 지우기 전에 먼저 적는다(B.141 LK-D1b). */
async function raiseFloor(userId: string, iat: number): Promise<void> {
  const f = await readFloor();
  if (typeof f[userId] === 'number' && f[userId] >= iat) return;
  f[userId] = iat;
  try {
    await figma.clientStorage.setAsync(FLOOR_KEY, f);
  } catch {
    /* 저장 실패 — 다음 거절 때 다시 적는다 */
  }
}
async function saveCache(c: LicenseCache): Promise<void> {
  try {
    await figma.clientStorage.setAsync(CACHE_KEY, c);
  } catch {
    /* 저장 실패해도 세션 동안은 적용 */
  }
}
async function deleteCache(): Promise<void> {
  try {
    await figma.clientStorage.deleteAsync(CACHE_KEY);
  } catch {
    /* 무시 */
  }
}

/**
 * 저장소의 캐시를 받아들일지(B.141 LK-D1 — 열 때 · 타이머가 다른 값을 받을 때). 토큰을 캐시 주인으로 다시 확인하고
 * tier · 날짜 · iat은 토큰에서 다시 읽는다. bad · floor 이하 · 옛 모양 → drop(저장소에서 지움). error → 저장소는 두고 이번엔 받지 않음.
 */
async function acceptStored(raw: unknown): Promise<{ cache: LicenseCache | null; drop: boolean; error?: string }> {
  if (raw == null) return { cache: null, drop: false };
  const n = normalizeLicenseCache(raw);
  if (!n) return { cache: null, drop: true };
  const chk = readLicenseToken(n.token, n.userId);
  if (!chk.ok) return chk.kind === 'error' ? { cache: null, drop: false, error: chk.error } : { cache: null, drop: true };
  if (belowFloor(await readFloor(), n.userId, chk.claims.iat)) return { cache: null, drop: true };
  return { cache: withTokenClaims(n, chk.claims), drop: false };
}

async function loadLicense(): Promise<void> {
  try {
    const dt = await figma.clientStorage.getAsync(DEV_TIER_KEY);
    if (__DEV__ && isTier(dt)) devTier = dt; // 개발용 강제 티어는 dev 빌드에서만 로드(배포 백도어 차단)
    const raw = await figma.clientStorage.getAsync(CACHE_KEY);
    const r = await acceptStored(raw);
    if (r.drop) await deleteCache();
    if (r.error) console.error('[license] token check failed:', r.error);
    cache = r.cache ? touchSeenAt(r.cache, Date.now()) : null; // 본 시각을 앞으로(LK-D2)
    if (cache) await saveCache(cache);
  } catch {
    /* 저장소 접근 실패 시 free 유지 */
  }
}

/** 마지막 REQUEST_VERIFY(또는 열기) 뒤 지난 타이머 칸 수(B.141 LK-D3 ② — 시계가 아니라 칸으로 센다). */
let ticksSinceVerify = 0;
/** 켜 둔 동안 10분마다(B.141 LK-D3): ① 저장소와 맞추고 본 시각 저장 · floor 검사 ② stale이면 6칸에 한 번 다시 확인 ③ 등급이 바뀌면 알림. */
async function licenseTick(): Promise<void> {
  ticksSinceVerify++;
  const now = Date.now();
  try {
    const raw = await figma.clientStorage.getAsync(CACHE_KEY);
    const stored = normalizeLicenseCache(raw);
    if (cache && stored && stored.key === cache.key && stored.token === cache.token) {
      // 같은 값 — 본 시각만 저장(다른 창이 더 늦게 본 시각이면 그것을 따름). 그래도 floor는 칸마다 본다.
      if (belowFloor(await readFloor(), cache.userId, cache.iat)) {
        cache = null;
        await deleteCache();
      } else {
        const next = touchSeenAt(touchSeenAt(cache, stored.seenAt), now);
        cache = next;
        if (next.seenAt !== stored.seenAt) await saveCache(next);
      }
    } else {
      // 다른 값(다른 파일의 플러그인 창이 바꿈 · 지움 · 열 때 error였음) — 저장소 값을 다시 확인해 받아들인다.
      const r = await acceptStored(raw);
      if (r.drop) await deleteCache();
      if (r.error) console.error('[license] token check failed:', r.error);
      cache = r.cache ? touchSeenAt(r.cache, now) : null;
      if (cache && cache.seenAt !== r.cache?.seenAt) await saveCache(cache);
    }
  } catch {
    /* 저장소 접근 실패 — 다음 칸에 */
  }
  if (cache && cache.userId === currentUserId() && evaluateLicense(cache, now).stale && ticksSinceVerify >= VERIFY_EVERY_TICKS) {
    ticksSinceVerify = 0;
    post({ type: 'REQUEST_VERIFY', key: cache.key });
  }
  if (lastPostedTier !== null && currentTier() !== lastPostedTier) postLicense(); // reqId · note 없음
}

/**
 * #11: 단계 전제 상태를 UI에 보고 — Global 변수 존재(시맨틱 매핑 가능) ·
 * 바인딩 가능 변수(Semantic/Component) 존재(바인딩 가능). 전제 미충족 카드는
 * UI가 비활성+안내로 가드한다. 토큰/시맨틱 변경 후·시작 시·요청 시 호출.
 */
async function postPrereq(reqId?: number): Promise<void> {
  try {
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const vars = await figma.variables.getLocalVariablesAsync();
    // 계층: 플러그인 컬렉션은 그 역할, 사용자 컬렉션은 내용으로 판단(§2.13 13.3 · 13.4).
    const tiers = collectionTiers(cols, vars);
    const globalIds = new Set(cols.filter((c) => tiers.get(c.id) === 1).map((c) => c.id));
    // 거울 폐지 후 바인딩 대상은 3계층 전부 — 역할 없는 값은 Global에 붙는다(bind.ts).
    const bindableIds = new Set(cols.filter((c) => (tiers.get(c.id) ?? 0) > 0).map((c) => c.id));
    const globals = vars.filter((v) => globalIds.has(v.variableCollectionId));
    const hasGlobal = globals.length > 0;
    // Dark 값이 없는 색 수 · 옛 구조(Semantic에 Dark 모드) 여부(ia-v3 13.7 D-T1) — 다크 화면 알림 띠가 읽는다.
    const { darkUnfilled, darkOld, darkOldManual } = darkPrereq(cols, vars);
    // '이미 변수가 있다'를 먼저 알리는 안내용 개수 — 계층 안/밖을 나눠 센다(밖이면 연결에 못 쓴다).
    const tierVarList = vars.filter((v) => bindableIds.has(v.variableCollectionId));
    const tierVars = tierVarList.length;
    const tierColorVars = tierVarList.filter((v) => v.resolvedType === 'COLOR').length;
    const otherVars = vars.length - tierVars;
    post({ type: 'PREREQ_STATE', ...(reqId != null ? { reqId } : {}), hasGlobal, tierVars, tierColorVars, otherVars, darkUnfilled, darkOld, darkOldManual });
  } catch {
    /* 저장소 접근 실패 시 보고 생략(UI는 마지막 상태 유지) */
  }
}

/** 예외에서 사람이 읽을 메시지 추출(진단 노출용). */
function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/* ---------- 변수 목록(다크 테마 생성의 컬렉션·모드 선택용) ---------- */

// 3계층(이름 또는 지정된 역할)만 목록 대상 — 계층이 아닌 컬렉션은 다루지 않는다.
function toVarInfo(v: Variable, col: VariableCollection, tier: number, owned?: 'global' | 'semantic'): VarInfo {
  const modes: VarMode[] = col.modes.map((m) => ({ modeId: m.modeId, name: m.name }));
  return { id: v.id, name: v.name, collectionId: col.id, collection: col.name, tier, ...(owned ? { owned } : {}), modes };
}

/**
 * 변수 표의 값 한 칸 — 변수 표를 만들 때와 고치기의 base 비교(§4.4 고치기 2단계)가 같은 변환을 쓴다.
 * 색은 #RRGGBB(6자리) + 투명도(1/255 단위 반올림, 1이면 생략). 숫자는 소수 셋째 자리 반올림 글자.
 * aliasInfo: 별칭 대상의 이름(로컬이 아니면 remote, 못 읽으면 name null = 삭제된 변수).
 */
function tableCell(raw: VariableValue | undefined, aliasInfo: (id: string) => { name: string | null; remote: boolean }): VarCell | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw === 'object' && 'type' in raw && (raw as VariableAlias).type === 'VARIABLE_ALIAS') {
    const id = (raw as VariableAlias).id;
    const info = aliasInfo(id);
    if (info.name !== null && !info.remote) return { kind: 'alias', aliasId: id, aliasName: info.name };
    return { kind: 'alias', aliasId: id, aliasName: info.name ?? t('edit.deletedTarget'), remote: info.name ? true : undefined };
  }
  if (typeof raw === 'object' && 'r' in raw) {
    const a = 'a' in raw && typeof (raw as RGBA).a === 'number' ? Math.round((raw as RGBA).a * 255) / 255 : 1;
    return a < 1 ? { kind: 'color', hex: rgbToHex(raw as RGB), alpha: a } : { kind: 'color', hex: rgbToHex(raw as RGB) };
  }
  if (typeof raw === 'number') return { kind: 'number', text: String(Math.round(raw * 1000) / 1000) };
  if (typeof raw === 'boolean') return { kind: 'bool', text: raw ? 'true' : 'false' };
  return { kind: 'string', text: String(raw) };
}

/** 변수 관리 표 — 로컬 컬렉션·변수 전부(계층 아닌 것도 — 관리 대상은 파일의 변수 전체다). */
async function collectVarTable(): Promise<{ collections: VarCollection[]; vars: VarRow[]; aliasFix: number; adopt?: { names: string[] } }> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const all = await figma.variables.getLocalVariablesAsync();
  const tierInfo = collectionTierInfo(cols, all);
  const nameById = new Map(all.map((v) => [v.id, v.name]));
  const colById = new Map(cols.map((c) => [c.id, c]));
  // 로컬에 없는 별칭 대상은 라이브러리 변수일 수 있다 — 이름을 실제로 읽는다(§12.1, 91/91 검증).
  const remoteName = new Map<string, string | null>();
  for (const v of all) {
    for (const raw of Object.values(v.valuesByMode)) {
      if (raw && typeof raw === 'object' && 'type' in raw && (raw as VariableAlias).type === 'VARIABLE_ALIAS') {
        const id = (raw as VariableAlias).id;
        if (nameById.has(id) || remoteName.has(id)) continue;
        const rv = await figma.variables.getVariableByIdAsync(id).catch(() => null);
        remoteName.set(id, rv?.remote ? rv.name : null); // 로컬 목록에 없고 원격도 아니면 지운 로컬 변수(피그마가 지운 변수도 id로 돌려준다)
      }
    }
  }
  const cell = (raw: VariableValue | undefined): VarCell | undefined =>
    tableCell(raw, (id) => {
      const local = nameById.get(id);
      if (local !== undefined) return { name: local, remote: false };
      const rn = remoteName.get(id);
      return { name: rn ?? null, remote: !!rn };
    });
  const vars: VarRow[] = [];
  for (const v of all) {
    const col = colById.get(v.variableCollectionId);
    if (!col) continue;
    const values: Record<string, VarCell> = {};
    for (const m of col.modes) {
      const c = cell(v.valuesByMode[m.modeId]);
      if (c) values[m.modeId] = c;
    }
    vars.push({ id: v.id, name: v.name, collectionId: col.id, type: v.resolvedType as VarType, values, scopes: [...(v.scopes ?? [])], ...(isAutoHidden(v) ? { origScopes: [...(scopesOf(v) ?? [])] } : {}), description: v.description ?? '' });
  }
  const collections: VarCollection[] = cols.map((c) => ({
    id: c.id,
    name: c.name,
    tier: tierInfo.get(c.id)?.tier ?? 0,
    modes: c.modes.map((m) => ({ modeId: m.modeId, name: m.name })),
    defaultModeId: c.defaultModeId,
    tierWhy: tierInfo.get(c.id)?.why,
  }));
  // B.104 UA-D7 — 별칭 맞추기 띠의 수(읽기만). 실패해도 표는 보낸다.
  let aliasFix = 0;
  try {
    aliasFix = countUserAliasFix(cols, all);
  } catch {
    aliasFix = 0;
  }
  // B.155 AD-D3 — 물어볼 컬렉션(표시 없는 Global · Semantic) 이름
  const ask = adoptState(cols, all).ask;
  return { collections, vars, aliasFix, ...(ask.length ? { adopt: { names: ask.map((c) => c.name) } } : {}) };
}

/** 목록 기준 노드 id → 지금 있는 노드(지워진 것은 뺀다). 비었으면 지금 선택. */
async function resolveRoots(nodeIds: readonly string[] | undefined): Promise<SceneNode[]> {
  if (!nodeIds || !nodeIds.length) return selection().slice();
  const out: SceneNode[] = [];
  for (const id of nodeIds) {
    const n = await figma.getNodeByIdAsync(id).catch(() => null);
    if (n && n.type !== 'PAGE' && n.type !== 'DOCUMENT' && (n as SceneNode).parent) out.push(n as SceneNode);
  }
  return out;
}

/** 값 한 칸(라이브러리 변수용 · 고치기 base 비교) — 별칭이면 대상을 읽는다. 변수 표와 같은 변환(tableCell). */
async function libCell(raw: VariableValue | undefined): Promise<VarCell | undefined> {
  let info: { name: string | null; remote: boolean } = { name: null, remote: false };
  if (raw && typeof raw === 'object' && 'type' in raw && (raw as VariableAlias).type === 'VARIABLE_ALIAS') {
    const t = await figma.variables.getVariableByIdAsync((raw as VariableAlias).id).catch(() => null);
    info = { name: t ? t.name : null, remote: !!t?.remote };
  }
  return tableCell(raw, () => info);
}

/**
 * 변수 고치기(§4.4 고치기 · PR 3.5) — 1 변수 확인 → 2 base 비교(변수 표와 같은 변환) → 3 이름 → 값(첫 실패에서 멈춤)
 * → 4 하나라도 바꿨으면 commitUndo → 5 VARIABLE_UPDATED. 변수 표는 보내지 않는다(UI가 다시 읽는다).
 */
async function updateVariable(msg: Extract<UiToCode, { type: 'UPDATE_VARIABLE' }>): Promise<void> {
  const done = async (applied: string[], error?: VarUpdateError): Promise<void> => {
    if (applied.length) {
      // S-3b(ia-v4 §2.9b) — 용도를 썼거나 고친 모드의 새 값 · 고치기 전 값이 별칭이면 맞춘다(바로 저장마다 훑지 않게).
      const isAlias = (c: { kind?: string } | null | undefined): boolean => c?.kind === 'alias';
      const aliasTouched = applied.some((m) => isAlias(msg.values?.[m] as { kind?: string } | undefined) || isAlias(msg.base.values[m]));
      if (applied.includes('scopes') || aliasTouched) await syncHiding();
      commitUndo(figma);
    }
    post({ type: 'VARIABLE_UPDATED', reqId: msg.reqId, ok: !error, applied, error });
  };
  const v = await figma.variables.getVariableByIdAsync(msg.id).catch(() => null);
  if (!v || v.remote) return done([], { code: 'deleted' });
  // 2 — 지금 이름과 고친 모드의 값이 base와 같아야 한다(팝업이 열린 동안 피그마에서 바뀐 것은 저장할 때 알린다).
  if (v.name !== msg.base.name) return done([], { code: 'conflict' });
  // 용도도 base와 같아야 한다(V-F4 — 변수 표와 같은 `?? []` · 집합 비교).
  if (msg.base.scopes && !sameScopes([...(v.scopes ?? [])], msg.base.scopes)) return done([], { code: 'conflict' });
  for (const [modeId, b] of Object.entries(msg.base.values)) {
    const now = await libCell(v.valuesByMode[modeId]);
    if (!sameCell(now, b)) return done([], { code: 'conflict' });
  }
  // 3 — 이름 → 값. 중간에 실패하면 멈추고 이미 바뀐 것과 사유를 돌려준다.
  const applied: string[] = [];
  if (msg.name !== undefined && msg.name !== v.name) {
    try {
      v.name = msg.name;
      applied.push('name');
    } catch (e) {
      return done(applied, { code: 'name', message: errText(e) });
    }
  }
  // 이름 → 용도 → 값(§4.8 V-F4).
  if (msg.scopes && !sameScopes([...(v.scopes ?? [])], msg.scopes)) {
    try {
      const hadOrig = !!v.getPluginData('dsl.origScopes'); // B.155 AD-D5 — 바꾸기 전 dsl.origScopes가 있었나
      v.scopes = msg.scopes as VariableScope[];
      applied.push('scopes');
      // 사람이 고른 용도(SB-D3) — 플러그인 Global이거나 숨긴 표시가 있으면(B.155 AD-D5 — 아직 고르지 않은 컬렉션도) 표시를 지우고 다시 숨기지 않게
      if (ownedCollection(await figma.variables.getLocalVariableCollectionsAsync(), 'global')?.id === v.variableCollectionId || hadOrig) keepScopes(v);
    } catch (e) {
      return done(applied, { code: 'scopes', message: errText(e) });
    }
  }
  for (const [modeId, ev] of Object.entries(msg.values ?? {})) {
    try {
      v.setValueForMode(modeId, await editValueToFigma(ev));
      applied.push(modeId);
    } catch (e) {
      return done(applied, { code: 'value', modeId, message: errText(e) });
    }
  }
  await done(applied);
}

/**
 * 새 변수 · 복제 · 삭제(IA v4 §4.9). 실패는 ERROR{op, reqId, code?} — 이름 거절 'name' · 유료(무료의 플러그인 Semantic 컬렉션 — F2) 'paid' · 지워짐 'deleted'.
 * 성공하면 ⌘Z 한 번(commitUndo) 뒤 준비 상태를 다시 보낸다.
 */
async function manualVariableOp(msg: Extract<UiToCode, { type: 'CREATE_VARIABLE' | 'DUPLICATE_VARIABLE' | 'DELETE_VARIABLE' }>): Promise<void> {
  const fail = (message: string, code?: 'name' | 'paid' | 'deleted'): void =>
    post({ type: 'ERROR', message, op: msg.type, reqId: msg.reqId, ...(code ? { code } : {}) });
  try {
    if (msg.type === 'DELETE_VARIABLE') {
      await deleteVariable(msg.id);
      await syncHiding();
      commitUndo(figma);
      post({ type: 'VARIABLE_DELETED', reqId: msg.reqId, id: msg.id });
    } else {
      if (msg.type === 'CREATE_VARIABLE') {
        if (await paidSemanticTarget(msg.collectionId)) return fail('semantic collection is paid', 'paid');
        const { variable } = await createManualVariable({ collectionId: msg.collectionId, name: msg.name, varType: msg.varType, values: msg.values, scopes: msg.scopes });
        await syncHiding();
        commitUndo(figma);
        post({ type: 'VARIABLE_CREATED', reqId: msg.reqId, id: variable.id });
      } else {
        const src = await figma.variables.getVariableByIdAsync(msg.id);
        if (src && (await paidSemanticTarget(src.variableCollectionId))) return fail('semantic collection is paid', 'paid');
        const nv = await duplicateVariable(msg.id);
        await syncHiding();
        commitUndo(figma);
        post({ type: 'VARIABLE_DUPLICATED', reqId: msg.reqId, newId: nv.id });
      }
    }
  } catch (e) {
    if (e instanceof VarNameError) return fail(e.message, 'name');
    if (e instanceof VarGoneError) return fail(e.message, 'deleted');
    return fail(errText(e));
  }
  await postPrereq();
}

/** 이 범위에서 쓰는 변수 중 삭제된 것(로컬도 라이브러리도 아닌 id). */
async function deletedVarIds(roots: readonly SceneNode[]): Promise<Set<string>> {
  const { usage } = countUsage(roots);
  const local = new Set((await figma.variables.getLocalVariablesAsync()).map((v) => v.id));
  const out = new Set<string>();
  for (const id of usage.keys()) {
    if (local.has(id)) continue;
    const v = await figma.variables.getVariableByIdAsync(id).catch(() => null);
    if (!v?.remote) out.add(id); // 지운 로컬 변수도 id로 읽히므로 원격(라이브러리)만 살아 있다고 본다
  }
  return out;
}

/**
 * 변수 사용 조회(IA v4 §4.1 카드 2 · 3) — 직접 연결만. 로컬이 아닌 id를 라이브러리 / 삭제됨으로 가른다.
 * 간접(별칭이 가리키는 변수)은 세지 않는다 — 별칭 사슬을 따라가지 않는다.
 * 삭제된 변수 자리 수는 연결 풀기와 같은 자리(deletedBindings)로 센다.
 */
async function collectUsage(nodeIds: readonly string[] | undefined): Promise<Omit<Extract<CodeToUi, { type: 'USAGE_RESULT' }>, 'type' | 'reqId'>> {
  const roots = await resolveRoots(nodeIds);
  const { usage, scanned } = countUsage(roots);
  const local = new Set((await figma.variables.getLocalVariablesAsync()).map((v) => v.id));
  const out: Record<string, { places: number; layers: number }> = {};
  const libraryVars: LibraryVar[] = [];
  const deletedIds = new Set<string>();
  // 로컬 밖 id — 기억된 잔상은 묻지 않고, 나머지는 한꺼번에 읽는다(ia-v4 §7 "읽기 속도" SP-D2). 라이브러리 이름 · 값은 매번 새로.
  const entries = [...usage];
  const ask = entries.filter(([id]) => !local.has(id) && rememberedRemote(id) !== false).map(([id]) => id);
  const got = new Map<string, Variable | null>();
  (await Promise.all(ask.map((id) => figma.variables.getVariableByIdAsync(id).catch(() => null)))).forEach((v, i) => {
    got.set(ask[i], v);
    noteRemote(ask[i], v);
  });
  const libJobs: Promise<LibraryVar>[] = [];
  for (const [id, u] of entries) {
    if (local.has(id)) { out[id] = u; continue; }
    const v = got.get(id) ?? null;
    if (!v?.remote) { deletedIds.add(id); continue; } // 지운 로컬 변수도 id로 읽힌다 — 원격만 라이브러리
    out[id] = u;
    libJobs.push((async () => {
      const col = await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId).catch(() => null);
      const modeId = col?.defaultModeId ?? Object.keys(v.valuesByMode)[0];
      return { id: v.id, name: v.name, collection: col?.name ?? '', type: v.resolvedType as VarType, value: await libCell(modeId ? v.valuesByMode[modeId] : undefined), aliasTargets: [], scopes: [...(v.scopes ?? [])] };
    })());
  }
  libraryVars.push(...(await Promise.all(libJobs))); // 순서는 지금 그대로(usage 순)
  return { usage: out, libraryVars, deleted: countDeleted(roots, deletedIds), scanned };
}

async function collectVars(): Promise<VarInfo[]> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const colById = new Map(cols.map((c) => [c.id, c]));
  const vars = await figma.variables.getLocalVariablesAsync();
  const tiers = collectionTiers(cols, vars);
  const owned = ownedCollections(cols);
  const out: VarInfo[] = [];
  for (const v of vars) {
    const col = colById.get(v.variableCollectionId);
    const tier = col ? tiers.get(col.id) ?? 0 : 0;
    if (!col || !tier) continue;
    out.push(toVarInfo(v, col, tier, owned.global === col ? 'global' : owned.semantic === col ? 'semantic' : undefined));
  }
  out.sort((a, b) => a.collection.localeCompare(b.collection) || a.name.localeCompare(b.name));
  return out;
}

/** Paid 게이트(텍스트 스타일): 아니면 PREMIUM_REQUIRED 안내 후 false. */
function requireTextStyles(reqId?: number): boolean {
  return requirePaid('textStyles', reqId);
}

/** 변수 → 내보내기 kind 분류(scope 우선, 이름 폴백 — STRING line-height 등 scope 비어있음 대비). */
/** B.131 TV-P1 — 텍스트 스타일 칸에 연결된 변수 id(굵기는 fontWeight, 없으면 fontStyle). 없으면 빈 객체. */
function tsRefsOf(st: TextStyle): { refs?: TextStyleRefs } {
  const bv = st.boundVariables ?? {};
  const refs: TextStyleRefs = {};
  if (bv.fontFamily) refs.fontFamily = bv.fontFamily.id;
  if (bv.fontSize) refs.fontSize = bv.fontSize.id;
  const w = bv.fontWeight ?? bv.fontStyle;
  if (w) refs.fontWeight = w.id;
  if (bv.lineHeight) refs.lineHeight = bv.lineHeight.id;
  if (bv.letterSpacing) refs.letterSpacing = bv.letterSpacing.id;
  return Object.keys(refs).length ? { refs } : {};
}

function kindOf(v: Variable): TokenKind {
  if (v.resolvedType === 'COLOR') return 'color';
  const sc = scopesOf(v) ?? []; // 숨긴 Global은 원래 용도로 — CSS 묶음이 바뀌지 않게(S-3b)
  if (sc.includes('FONT_SIZE')) return 'fontSize';
  if (sc.includes('GAP')) return 'spacing';
  if (sc.includes('CORNER_RADIUS')) return 'radius';
  if (sc.includes('WIDTH_HEIGHT')) return 'size';
  if (sc.includes('STROKE_FLOAT')) return 'strokeWidth';
  if (sc.includes('LINE_HEIGHT')) return 'lineHeight';
  if (sc.includes('LETTER_SPACING')) return 'letterSpacing';
  if (sc.includes('OPACITY')) return 'opacity';
  if (sc.includes('EFFECT_FLOAT')) return 'effectFloat';
  if (sc.includes('FONT_WEIGHT')) return 'fontWeight';
  if (sc.includes('FONT_FAMILY')) return 'fontFamily';
  const n = v.name;
  if (n.startsWith('line-height')) return 'lineHeight';
  if (n.startsWith('letter-spacing')) return 'letterSpacing';
  if (n.startsWith('font-size')) return 'fontSize';
  if (n.startsWith('spacing')) return 'spacing';
  if (n.startsWith('radius')) return 'radius';
  if (n.startsWith('stroke-width')) return 'strokeWidth';
  if (n.startsWith('shadow-') || n.startsWith('blur')) return 'effectFloat';
  if (n.startsWith('size')) return 'size';
  if (n.includes('font') && n.includes('weight')) return 'fontWeight';
  if (n.includes('font') && n.includes('family')) return 'fontFamily';
  if (n.includes('opacity')) return 'opacity';
  return 'other';
}

loadLicense().then(() => {
  postLicense();
  // 캐시가 오래됐으면 UI에 백그라운드 재검증 요청(서버 호출은 UI에서). 로그인돼 있고 캐시 주인이 지금 사용자일 때만(B.126 LA-D6).
  ticksSinceVerify = 0; // 열 때 칸 수 = 0(보냈든 안 보냈든 — LK-D3)
  if (cache && cache.userId === currentUserId() && evaluateLicense(cache, Date.now()).stale) {
    post({ type: 'REQUEST_VERIFY', key: cache.key });
  }
  // B.141 LK-D3 — 켜 둔 동안 10분마다. 창을 닫으면 멈춘다.
  const licenseTimer = setInterval(() => void licenseTick(), LICENSE_TICK_MS);
  figma.on('close', () => clearInterval(licenseTimer));
});

/* ---------- UX5: 실시간 선택 동기화 ----------
   선택이 바뀔 때마다 선택 수·하위 요소 수·바인딩 후보 수를 UI에 알린다.
   대규모 선택에서도 안전하도록 스캔을 상한(SCAN_CAP)으로 제한한다. */
const SCAN_CAP = 1500;
/** 스킵 사유 칩 한 번에 선택할 레이어 상한 — 직렬 조회·대량 선택으로 멈추지 않게. */
const SELECT_CAP = 200;
function isBindableCandidate(n: SceneNode): boolean {
  const fills = (n as { fills?: unknown }).fills;
  const hasFills = Array.isArray(fills) && fills.some((p) => (p as Paint).type === 'SOLID' && (p as Paint).visible !== false);
  const strokes = (n as { strokes?: unknown }).strokes;
  const hasStrokes = Array.isArray(strokes) && strokes.length > 0;
  const r = (n as { cornerRadius?: unknown }).cornerRadius;
  const hasRadius = typeof r === 'number' && r > 0;
  const hasFont = typeof (n as { fontSize?: unknown }).fontSize === 'number';
  const lm = (n as { layoutMode?: string }).layoutMode;
  const hasGap = !!lm && lm !== 'NONE' && typeof (n as { itemSpacing?: number }).itemSpacing === 'number';
  return hasFills || hasStrokes || hasRadius || hasFont || hasGap;
}
/**
 * 이번 selectionchange가 플러그인 자신이 만든 것인가(스킵 칩 → 레이어 이동).
 * UI는 선택이 바뀌면 바인딩 미리보기를 버리는데, 칩이 그 미리보기에서 나온 것이라
 * 그대로 두면 칩 한 번 누르는 순간 칩 줄 자체가 사라진다.
 */
let selfSelect = false;

function postSelection(): void {
  const sel = selection();
  let scanned = 0;
  let bindable = 0;
  let capped = false;
  const stack: SceneNode[] = sel.slice();
  while (stack.length) {
    if (scanned >= SCAN_CAP) {
      capped = true;
      break;
    }
    const n = stack.pop() as SceneNode;
    // bind.ts의 walk와 같은 기준으로 세야 헤더의 '바인딩 후보 N개'와 실제 결과가 어긋나지 않는다.
    if (n.visible === false) continue;
    scanned++;
    if (isBindableCandidate(n)) bindable++;
    if (n.type === 'INSTANCE') continue; // 인스턴스 내부는 바인딩 대상이 아니다
    if ('children' in n) for (const c of (n as SceneNode & ChildrenMixin).children) stack.push(c as SceneNode);
  }
  // 선택 표시줄 문구(§4.1)와 목록 기준 비교(PR 2)용 — 첫 레이어 이름과 선택 노드 ID.
  const firstName = sel[0]?.name ?? '';
  const ids = sel.map((n) => n.id);
  post({ type: 'SELECTION_STATE', count: sel.length, scanned, bindable, capped, selfSelect, firstName, ids });
  selfSelect = false;
}
figma.on('selectionchange', postSelection);

/** 그 요청의 reqId를 응답에 싣는다(ia-v4 §4.11a ① — 요청에 답하는 모든 메시지). */
const rid = (m: { reqId?: number }): { reqId?: number } => (m.reqId != null ? { reqId: m.reqId } : {});
/** Component Generator 분석 · 계획 기록(B.107b — 쓰기 줄 · 지금 분석 버전을 들고 있음). */
const cgStore = createCgStore(figma.clientStorage);
/** 7단계 생성 실행 중(B.108 — 하나만). cancel = [취소] · decide = 취소 뒤 묻기 답(GEN-037). */
let cgGen: { cancel: boolean; decide: ((keep: boolean) => void) | null } | null = null;
function cgGenIo(msg: { reqId?: number }): GenIo {
  const run = cgGen!;
  return {
    kv: figma.clientStorage,
    now: () => Date.now(),
    yieldNow: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
    cancelRequested: () => run.cancel,
    askKeep: () => new Promise<boolean>((resolve) => { run.decide = resolve; post({ type: 'CG_GEN_STOPPED', ...rid(msg) }); }),
    progress: (p) => post({ type: 'CG_GEN_PROGRESS', ...rid(msg), ...p }),
  };
}

/** 8단계 적용 실행 중(B.111 — 하나만, 생성과 겹치지 않음). */
let cgApply: { cancel: boolean } | null = null;
function cgApplyIo(msg: { reqId?: number }): ApplyIo {
  const run = cgApply!;
  return {
    kv: figma.clientStorage,
    now: () => Date.now(),
    yieldNow: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
    cancelRequested: () => run.cancel,
    progress: (p) => post({ type: 'CG_APPLY_PROGRESS', ...rid(msg), ...p }),
  };
}

figma.ui.onmessage = async (msg: UiToCode) => {
  try {
    switch (msg.type) {
      case 'EXTRACT': {
        const sel = await resolveRoots(msg.nodeIds);
        // 인스턴스의 메인 컴포넌트 안 값도 뽑는다(ia-v3 §2.11 11번) — 메인을 더한 인스턴스는 "인스턴스 안쪽" 건너뜀을 남기지 않는다.
        const wm = await withLocalMains(sel);
        // 연결 찾기와 같은 자리 판정(ia-v4 §2.9 S2-P2 · S2-P7): 알약 반경 판정 집합(찾기 색인과 같은 변수 읽기) · 메인을 따르는 인스턴스 루트 자리 ·
        // 텍스트 스타일 후보 글자.
        // 살아 있는 변수 id(ia-v3 12.13) — 찾기와 같은 방법으로 이 추출만의 집합(bind.ts 전역은 찾기 전이면 비어 있고 겹치면 틀어진다)
        const liveVarIds = await collectLiveVarIds(wm.roots, new Set((await figma.variables.getLocalVariablesAsync()).map((v) => v.id)));
        const { tokens, warnings, boundUses, brandPick } = extractFromSelection(wm.roots, new Set(wm.mains.mainOf.keys()), {
          userRadiusKeys: userRadiusKeys((await readVarInfos()).infos),
          mainOf: wm.mains.mainOf,
          textStyleNode: await textStyleCandidateTest(wm.roots),
          liveVarIds,
        }); // 쓰임 이름은 주인을 쓰지 않는다(§2.12 12.12 N-D1)
        post({ type: 'EXTRACT_RESULT', tokens, warnings, selection: sel.length, boundUses, ...(brandPick ? { brandPick } : {}), ...(msg.reqId != null ? { reqId: msg.reqId } : {}) });
        break;
      }
      case 'CREATE_TOKENS': {
        // 실제 변수 생성 중 Semantic까지 만드는 것만 Paid(미리보기는 비파괴 읽기라 허용). globalOnly(무료 규칙 — Global만,
        // `createUsageRoles`를 돌리지 않음)는 무료도 통과한다(IA v4 §4.3 "무료 — 무료 규칙 PR 뒤" · F1 · F4 · F8).
        if (!msg.preview && !msg.globalOnly && !requirePaid('tokens', msg.reqId)) break;
        // B.153 PS-D6 — 팔레트 기본 Semantic은 Pro(실행만 — 미리보기는 비파괴 읽기). 막기는 아무것도 쓰기 전.
        if (!msg.preview && msg.paletteSemantics && !requirePaid('tokens', msg.reqId)) break;
        // UX1: preview면 변수를 만들지 않고 예정 수만 집계. base는 값 환산에 쓰이므로 양쪽 다 전달.
        // 무료면 가져온 Semantic(dsl.imported)은 재사용 후보가 아니다(docs/json-import.md §5 ② — B.128 JI-D10)
        try {
          const s = msg.preview ? await previewCreateTokens(msg.tokens, msg.base, msg.brandPick, !isPaid()) : await createTokens(msg.tokens, msg.base, msg.brandPick, !isPaid());
          // 쓰임 역할 — Global을 만든 직후 같은 처리 · 같은 ⌘Z 안에서(§2.12 12.10). 미리보기는 만들 수만 센다.
          // 같은 이름의 직접 만든 변수라 건너뛴 토큰은 그 토큰을 가리킬 역할도 만들지 않는다(§4.9).
          const roleTokens = s.skippedManual ? msg.tokens.filter((x) => !s.skippedManualNames.has(x.name)) : msg.tokens;
          const roleRows: RoleRow[] = [];
          const roles = msg.globalOnly ? 0 : await createUsageRoles(roleTokens, !!msg.preview, s.globalOf, msg.preview ? roleRows : undefined, s.finalName, { brandPick: msg.brandPick, boundUses: msg.boundUses });
          // 팔레트 재적용(replacePalette): 이번 팔레트에 없는 이전 팔레트 색 변수 정리(사용자 변수 보존).
          // 무료는 Global 안에서만 지운다(Semantic을 건드리지 않음 — ia-v4 §4.3a "브랜드 팔레트 무료").
          // B.153 PS-D5 — 팔레트 기본 Semantic. 가리킬 Global = 이번 실행의 globalOf(미리보기에서 같은 이름의 플러그인 Global이 있으면 그 변수).
          let paletteSem: { made: number; changed: number; same: number; kept: string[]; darkMode: boolean } | undefined;
          if (msg.paletteSemantics) {
            const gCol = ownedCollection(await figma.variables.getLocalVariableCollectionsAsync(), 'global');
            const gByName = new Map<string, Variable>();
            if (gCol) for (const v of await figma.variables.getLocalVariablesAsync()) if (v.variableCollectionId === gCol.id && !gByName.has(v.name)) gByName.set(v.name, v);
            paletteSem = await applyPaletteSemantics(msg.paletteSemantics, async (name) => {
              if (s.skippedManualNames.has(name)) return null;
              const id = s.globalOf.get(name);
              const v = (id ? await figma.variables.getVariableByIdAsync(id) : null) ?? gByName.get(name) ?? null;
              if (v) return { id: v.id, v };
              return msg.preview ? { id: `new:${name}`, v: null } : null; // 미리보기 — 아직 없는 Global(새로 만들 것)
            }, !!msg.preview);
          }
          const pruned = !msg.preview && msg.replacePalette ? await prunePaletteColors(msg.tokens.map((t) => t.name), { globalOnly: !isPaid() }) : 0;
          let summary = t('create.sumGlobals', { n: s.globals, c: s.created, u: s.updated });
          if (roles) summary += t('create.sumRoles', { n: roles });
          if (pruned) summary += t('create.sumPruned', { n: pruned });
          // base 반영 — 비-px 값이 실제로 얼마가 되는지 요약에 노출. base를 바꾸면 이 줄이 바뀐다.
          if (s.conversions.length) {
            const px = (n: number): string => String(Math.round(n * 100) / 100);
            const ex = s.conversions.slice(0, 2).map((c) => `${c.from}→${px(c.to)}px`).join(', ');
            const morePart = s.conversions.length > 2 ? t('create.sumBaseMore') : '';
            summary += t('create.sumBase', { base: msg.base, n: s.conversions.length, examples: ex, morePart });
          }
          if (s.skippedManual) summary += t('create.sumManual', { n: s.skippedManual });
          // 미리보기는 토큰별 상태 · Semantic 줄을 함께 싣는다(IA v4 §4.3 — 만들기 화면의 상태 태그 · Semantic 묶음).
          const tokenStates: Record<string, TokenState> | undefined = msg.preview && s.tokenStates ? Object.fromEntries(s.tokenStates) : undefined;
          post({
            type: 'CREATE_RESULT',
            created: s.created,
            updated: s.updated,
            ...(msg.preview ? {} : { changedCount: s.changedCount }),
            summary,
            preview: msg.preview,
            roles,
            ...(s.skippedManual ? { skippedManual: s.skippedManual } : {}),
            ...(msg.reqId != null ? { reqId: msg.reqId } : {}),
            ...(msg.preview ? { tokenStates: tokenStates ?? {}, roleRows } : {}),
            ...(paletteSem ? { paletteSem } : {}),
          });
          if (!msg.preview) {
            await syncHiding(); // S-3b
            commitUndo(figma); // UX2: 토큰 생성 전체를 단일 Undo로
            await postPrereq(); // #11: 토큰 생성 → 시맨틱/바인딩 전제 충족 갱신
          }
        } catch (e) {
          if (!msg.preview) commitUndo(figma); // B.134 RS-D2 — 도중 예외여도 쓴 것을 한 묶음으로 닫는다
          throw e;
        }
        break;
      }
      case 'APPLY': {
        // 찾기는 한 번에 하나(IA v4 §7) — 앞 찾기를 멈추고 끝날 때까지 기다린다.
        // liveVarIds · bindCancel이 모듈 전역이라 겹쳐 돌면 판정과 취소가 틀어진다.
        // 실제 연결(preview 아님 · APPLY_SELECTED)은 취소하지 않고 끝나길 기다린다(마법사 연결 — §4.3).
        // 차례는 찾기(preview)끼리만 비교한다 — 연결이 끼어들어도 마지막 찾기는 버리지 않는다(응답이 늘 온다).
        const myTurn = msg.preview ? ++bindFindTurn : bindFindTurn;
        if (!bindLinkRunning) bindCancel = true; // 돌던 찾기를 멈춘다(실제 연결은 멈추지 않는다)
        const release = await acquireBind();
        if (msg.preview && myTurn !== bindFindTurn) {
          // 기다리는 사이 더 새 요청이 왔다 — 이 찾기는 버린다(실제 연결은 버리지 않는다). 버린 찾기에도 "취소됨"으로 답한다 —
          // UI는 낡은 reqId라 화면에 쓰지 않고, 작업 추적(opReceived)은 그 reqId 작업을 끝낸다(ia-v4 §4.11a ① "밀려난 찾기에도 답한다").
          release();
          post({ type: 'APPLY_RESULT', preview: true, cancelled: true, bound: 0, skipped: 0, reasons: {}, ...rid(msg) });
          break;
        }
        if (msg.preview && myTurn <= bindCancelTurn) {
          // 잠금을 기다리는 사이 [취소]가 왔다(B.134 RS-D3) — 걷지 않고 "취소됨"으로 답한다(밀려난 찾기와 같은 꼴).
          release();
          post({ type: 'APPLY_RESULT', preview: true, cancelled: true, bound: 0, skipped: 0, reasons: {}, ...rid(msg) });
          break;
        }
        bindCancel = false; // UX6: 새 작업 시작 시 취소 플래그 초기화
        bindLinkRunning = !msg.preview;
        try {
        // UX1: preview면 dry-run(바인딩 없이 집계). UX3: 사유별 스킵(reasons). UX6: 진행률·취소.
        const sel = await resolveRoots(msg.nodeIds);
        // 찾기는 같은 읽기의 텍스트 스타일 미리보기와 메인 모으기를 함께 쓴다(SP-D4). 실제 연결은 따로 모은다.
        const sharedM = msg.preview ? await sharedLocalMains(msg.reqId, msg.nodeIds, 'find', sel) : undefined;
        const r = await bindSelection(
          sel,
          !msg.preview,
          {
            onProgress: (done, total) => post({ type: 'PROGRESS', op: 'bind', done, total }),
            shouldCancel: () => bindCancel,
            yieldToEvents: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
          },
          {
            // 만들기 실행의 연결(IA v4 §4.3) — 텍스트 스타일 후보 글자의 글자 자리는 붙이지 않는다(실제 연결만).
            ...(msg.skipTextStyleNodes && !msg.preview ? { skipTextStyleNode: await textStyleCandidateTest((await withLocalMains(sel)).roots) } : {}), // 원격 목록 범위 = 미리보기와 같은 루트(B.40)
            // 무료 자동 연결은 새 Semantic을 만들지 않는다 — 찾기 · 실제 연결 · 카드 1의 m이 같은 규칙(IA v4 §2.3-7 · F6).
            ...(isPaid() ? {} : { noNewRoles: true }),
            // 만들기 실행의 연결 단계 — 켠 줄의 값만(IA v4 §4.3 B.35 ①)
            ...(msg.only && !msg.preview ? { only: msg.only } : {}),
            // 꺼진 줄의 값 — 거름에서 버린 자리 가운데 이것과 맞는 자리만 make-off로 센다(IA v4 §4.3 B.36)
            ...(msg.only && msg.off?.length && !msg.preview ? { off: msg.off } : {}),
            ...(sharedM ? { mains: sharedM } : {}),
          },
        );
        // 만들 값 후보의 이름(ia-v4 §2.9c "이름" — B.69): 만들기와 같은 규칙으로 지은 뒤 파일과 견줘 최종 이름(읽기만)
        const creates = (r.candidates ?? []).filter((c) => c.create);
        if (creates.length) {
          nameCreateCandidates(creates);
          const names = await plannedGlobalNames(createDraftTokens(creates as CreateItem[]), 16, !isPaid()); // B.128 JI-D10 — 무료는 가져온 Semantic 재사용 안 함
          for (const c of creates) c.variableName = names.get(c.variableName) ?? c.variableName;
        }
        post({
          type: 'APPLY_RESULT',
          bound: r.bound,
          skipped: r.skipped,
          reasons: r.reasons,
          preview: msg.preview,
          cancelled: r.cancelled,
          candidates: r.candidates, // #6: 미리보기 후보(dry-run만)
          nodes: r.nodes, // #13: 미리보기 트리 맥락
          skips: r.skips, // 사유별 건너뛴 레이어(늘 · 상한까지)
          skipLayers: r.skipLayers, // 사유별 레이어 수(상한 전) — 건너뛴 곳 목록의 "레이어 {n}개"(미리보기에서 쓴다)
          reqId: msg.reqId, // UI가 낡은 응답을 가려낸다
          newRoles: r.newRoles,
          ...(r.swapped ? { swapped: r.swapped } : {}), // Global에서 바꾼 자리 수(ia-v4 §2.9a)
          counts: r.counts as Record<string, Record<string, number>> | undefined, // 사유 × 종류(카드 숫자, IA v4 §4.1)
          ...(r.mains ? { mains: r.mains } : {}), // 함께 걸은 선택 밖 메인 컴포넌트 단위(ia-v3 §2.11 11번)
          ...(r.mainsBound ? { mainsBound: r.mainsBound } : {}),
          ...(r.make ? { make: r.make } : {}), // 새로 만들 값(ia-v4 §2.9 S2-P7 — 카드의 n · q)
        });
        if (!msg.preview) {
          await syncHiding(); // S-3b — 잠금 안(release 전)
          commitUndo(figma); // UX2: 바인딩(취소 시 부분 포함)을 단일 Undo로
          selfSelect = true; // 선택이 바뀐 게 아니다 — UI가 방금 그린 결과 트리를 지우지 않게
          postSelection(); // 선택 상태 갱신(선택은 그대로라 selectionchange가 안 온다)
        }
        } catch (e) {
          if (!msg.preview) commitUndo(figma); // B.134 RS-D2 — 도중 예외여도 쓴 것을 한 묶음으로 닫는다(잠금 안)
          throw e;
        } finally {
          bindLinkRunning = false;
          release();
        }
        break;
      }
      case 'UNBIND_DELETED': {
        // 삭제된 변수 연결 풀기(IA v4 §4.1 카드 3) — 세기와 같은 자리(deletedBindings)만.
        const roots = await resolveRoots(msg.nodeIds);
        const deletedIds = await deletedVarIds(roots);
        const r = await unbindDeleted(roots, deletedIds);
        if (r.unbound) commitUndo(figma);
        post({ type: 'DELETED_UNBOUND', reqId: msg.reqId, ...r });
        if (r.unbound) await postPrereq();
        break;
      }
      case 'SCAN_USAGE': {
        // 변수 목록의 사용 수(보기 전용) — 연결 카드의 미리보기·결과와 무관하다.
        post({ type: 'USAGE_RESULT', reqId: msg.reqId, ...(await collectUsage(msg.nodeIds)) });
        break;
      }
      case 'FIND_VAR_USERS': {
        const r = findUsers(await resolveRoots(msg.nodeIds), new Set(msg.varIds));
        post({ type: 'VAR_USERS', reqId: msg.reqId, layers: r.nodes.slice(0, msg.limit).map((n) => ({ id: n.id, name: n.name })), totalLayers: r.nodes.length, places: r.places });
        break;
      }
      case 'SELECT_VAR_USERS': {
        // 그때 새로 찾아서 고른다 — 선택은 최대 200개(SELECT_CAP).
        const r = findUsers(await resolveRoots(msg.nodeIds), new Set(msg.varIds));
        // 지금 페이지 것만 거른 뒤 200개(B.134 RS-D1 — 다른 페이지 노드를 selection에 넣으면 런타임이 거부한다).
        const onPage = r.nodes.filter((n) => {
          for (let p: BaseNode | null = n; p; p = p.parent) if (p.id === figma.currentPage.id) return true;
          return false;
        });
        // 부모 · 자식이 겹치면 안쪽만(B.140 SD-D7) — 상한은 뺀 뒤에 센다.
        const pick = dropAncestors(onPage.slice(0, SELECT_CAP), (n) => n.id, (n) => (n.parent && n.parent.type !== 'PAGE' && n.parent.type !== 'DOCUMENT' ? (n.parent as SceneNode) : null));
        if (pick.length) {
          const cur = figma.currentPage.selection;
          if (pick.length !== cur.length || pick.some((n, i) => cur[i] !== n)) selfSelect = true;
          figma.currentPage.selection = pick;
          figma.viewport.scrollAndZoomIntoView(pick);
        }
        post({ type: 'SELECT_RESULT', ...rid(msg), found: Math.min(onPage.length, SELECT_CAP), requested: r.nodes.length, capped: onPage.length > SELECT_CAP });
        break;
      }
      case 'FONT_WAIT_RESET': {
        resetFontWait(); // 사용자 찾기 — 글꼴을 처음부터 다시 기다린다(ia-v4 §4.1 "오프라인 읽기" ④)
        resetRemoteMemo(); // 사용자 찾기 — 원격 여부 기억도 지운다(ia-v4 §7 "읽기 속도" SP-D2)
        break;
      }
      case 'CANCEL': {
        if (msg.op === 'import') {
          importCancel = true; // JSON 가져오기 — 이미 만든 것은 남기고 남은 줄은 하지 않는다(docs/json-import.md §2)
          break;
        }
        if (msg.op === 'merge-read') {
          mergeCancel = true; // Merge duplicates 읽기만(ia-v4 §4.13 — 실행은 취소 없음)
          break;
        }
        if (msg.op === 'unused') {
          unusedCancel = true; // 안 쓰는 변수 읽기 · 확인만 — 찾기(bindCancel)는 건드리지 않는다(docs/unused-vars.md §5)
          break;
        }
        bindCancelTurn = bindFindTurn; // RS-D3 — 연결 검사 앞에서 적는다(잠금을 기다리는 찾기도 취소)
        if (bindLinkRunning) break; // 실제 연결은 취소하지 않는다(IA v4 §4.3 — 마법사 연결)
        bindCancel = true; // UX6: 다음 양보 지점에서 중단
        break;
      }
      case 'SELECT_NODES': {
        // 스킵 사유 → 원인 레이어로 이동(읽기 전용). 삭제·페이지 이동으로 사라진 id는 조용히 무시하고,
        // 현재 페이지에 남은 것만 선택한다(다른 페이지 노드를 selection에 넣으면 런타임이 거부).
        // 상한 — 사유 하나에 수천 건이 걸릴 수 있다(자유 배치 프레임이 많은 페이지). 전부 조회하면
        // 직렬 await로 플러그인이 수 초간 멈추고, 전체 선택 + scrollAndZoomIntoView는 페이지 전체로
        // 축소돼 오히려 원인을 못 찾는다. 앞에서부터 잘라 보여주고 몇 개를 생략했는지 알린다.
        const ids = msg.ids.slice(0, SELECT_CAP);
        const found: SceneNode[] = [];
        for (const id of ids) {
          const n = await figma.getNodeByIdAsync(id);
          if (n && n.type !== 'PAGE' && n.type !== 'DOCUMENT' && (n as SceneNode).parent) found.push(n as SceneNode);
        }
        const onPage = found.filter((n) => {
          for (let p: BaseNode | null = n; p; p = p.parent) if (p.id === figma.currentPage.id) return true;
          return false;
        });
        // 부모와 그 안쪽 레이어가 함께 있으면 Figma가 부모만 남긴다 — 안쪽 레이어만 고른다(B.140 SD-D7). found는 찾은 수 그대로(뺀 부모도 찾음).
        const inner = dropAncestors(onPage, (n) => n.id, (n) => (n.parent && n.parent.type !== 'PAGE' && n.parent.type !== 'DOCUMENT' ? (n.parent as SceneNode) : null));
        if (inner.length) {
          const cur = figma.currentPage.selection;
          // 선택이 실제로 바뀔 때만 표시한다 — 안 바뀌면 selectionchange가 안 와서 플래그가 남는다.
          if (inner.length !== cur.length || inner.some((n, i) => cur[i] !== n)) selfSelect = true;
          figma.currentPage.selection = inner;
          figma.viewport.scrollAndZoomIntoView(inner);
        }
        post({ type: 'SELECT_RESULT', ...rid(msg), found: onPage.length, requested: msg.ids.length, capped: msg.ids.length > SELECT_CAP });
        break;
      }
      case 'APPLY_SELECTED': {
        // #6: 체크한 후보만 연결 — 연결 직전 자리마다 다시 확인해, 그 사이 붙었거나(일부 구간 포함)
        // 스타일이 생겼거나 값이 달라진 곳은 건너뛰고 사유로 돌려준다(IA v3 §4.6 "찾는 범위" · "연결 후").
        // 300곳씩 묶어 연결하고 묶음마다 진행률을 보낸다(§4.6 "찾기 · 연결의 수"). [취소]는 없다.
        // 중간에 예외가 나도 이미 쓴 자리가 있으면 ⌘Z 한 번으로 풀리게 finally에서 묶음을 닫는다(오류는 맨 끝 catch가 보낸다).
        let written = 0;
        let made = 0;
        let committed = false;
        let makeStarted = false; // 만들 값의 변수 만들기를 시작함(ia-v4 §2.9c 되돌리기 D4 — createTokens 안에서 예외가 나도 한 묶음으로 닫는다)
        // 찾기와 겹쳐 돌지 않게(IA v4 §7) — 돌던 찾기를 멈추고 끝나길 기다린 뒤 연결한다.
        if (!bindLinkRunning) bindCancel = true;
        const releaseLink = await acquireBind();
        bindCancel = false;
        bindLinkRunning = true;
        try {
          // 텍스트 스타일이 먼저(IA v4 §4.2) — 켠 스타일 줄의 글자에 스타일을 붙인 뒤 변수 자리를 연결한다. 한 번의 ⌘Z.
          const ts = msg.textStyles?.length ? await applyTextStyleRows(msg.textStyles) : null;
          if (ts?.applied) written += ts.applied;
          // 만들 값 항목(ia-v4 §2.9c — B.69): 붙이기 전에 플러그인 Global에 변수를 만들고(Semantic 없이) 그 id로 붙인다.
          // 실행 때 유료면(D13) · 만들지 못한 값(같은 이름의 직접 만든 변수와 값이 다름 등)이면 건너뜀(no-match).
          let items = msg.items;
          let created = 0;
          let createSkipped = 0;
          const createItems = items.filter((it): it is typeof it & CreateItem => !!it.create && !!it.variableName);
          if (createItems.length) {
            let globalOf = new Map<string, string>();
            if (!isPaid()) {
              makeStarted = true;
              const sum = await createTokens(createDraftTokens(createItems), 16, undefined, true); // 무료 길 — 가져온 Semantic 재사용 안 함(B.128 JI-D10)
              created = sum.created;
              globalOf = sum.globalOf;
            }
            items = items.flatMap((it) => {
              if (!it.create) return [it];
              const id = it.variableName ? globalOf.get(it.variableName) : undefined;
              if (!id) {
                createSkipped++;
                return [];
              }
              const { create: _c, variableName: _n, ...rest } = it;
              return [{ ...rest, variableId: id }];
            });
          }
          // 무료면 새 Semantic을 만들지 않는다(RA-D5 · F6) — 유료 때 찾은 목록이어도 실행 때 등급으로 가른다.
          // 새 역할 줄은 그 역할이 가리킬 Global에 붙이고, 갈아 끼우기 줄(fromId + newRole)은 붙이지 않고 already-bound로 센다.
          let freeSwapSkipped = 0;
          if (!isPaid()) {
            items = items.flatMap((it) => {
              if (!it.newRole) return [it];
              if (it.fromId) {
                freeSwapSkipped++;
                return [];
              }
              const { newRole, ...rest } = it;
              return [{ ...rest, variableId: newRole.globalId }];
            });
          }
          const r = await bindSelectedItems(items, {
            onProgress: (done, total) => post({ type: 'PROGRESS', op: 'link', done, total }),
            yieldToEvents: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
            onBound: (n) => { written = (ts?.applied ?? 0) + n; },
            onCreated: (n) => { made = n; },
          });
          // 붙인 메인 단위(ia-v3 §2.11 11번) — 변수 자리 ∪ 스타일을 붙인 글자(textStyles[].mainIds, nodeIds와 같은 순서)
          const mainsBound = [...r.mainsBound];
          if (ts?.appliedIds?.length && msg.textStyles) {
            const mainOfText = new Map<string, string>();
            for (const row of msg.textStyles) row.nodeIds.forEach((id, i) => { const m = row.mainIds?.[i]; if (m) mainOfText.set(id, m); });
            for (const id of ts.appliedIds) { const m = mainOfText.get(id); if (m && !mainsBound.includes(m)) mainsBound.push(m); }
          }
          if (freeSwapSkipped) {
            r.skipped += freeSwapSkipped;
            r.reasons['already-bound'] = (r.reasons['already-bound'] ?? 0) + freeSwapSkipped;
          }
          if (createSkipped) {
            r.skipped += createSkipped;
            r.reasons['no-match'] = (r.reasons['no-match'] ?? 0) + createSkipped;
          }
          post({ type: 'APPLY_RESULT', bound: r.bound, skipped: r.skipped, reasons: r.reasons, skips: r.skips, reqId: msg.reqId, newRoles: r.newRoles, ...(created ? { created } : {}), ...(r.swapped ? { swapped: r.swapped } : {}), ...(ts ? { textStylesApplied: ts.applied, textStylesSkipped: ts.skipped } : {}), ...(mainsBound.length ? { mainsBound } : {}) });
          // 역할을 하나라도 만들었으면 아무것도 붙이지 못했어도 묶음을 닫는다 — 연결 한 번 = ⌘Z 한 번(§2.12 12.9).
          const hid = await syncHiding(); // S-3b — 잠금 안 · 쓴 것이 없어도 바꿨으면 커밋
          if (r.bound || r.newRoles || ts?.applied || hid || makeStarted) {
            commitUndo(figma); // UX2: 선택 바인딩 전체(마지막 묶음 뒤 한 번)를 단일 Undo로
            committed = true;
            selfSelect = true;
            postSelection();
          }
        } finally {
          if ((written > 0 || made > 0 || makeStarted) && !committed) commitUndo(figma);
          bindLinkRunning = false;
          releaseLink();
        }
        break;
      }
      case 'RENAME': {
        const r = await renameSelection(await resolveRoots(msg.nodeIds), {
          apply: msg.apply,
          maxDepth: msg.maxDepth,
          strategy: 'layer-renamer',
        });
        post({ type: 'RENAME_RESULT', changes: r.changes, nodes: r.nodes, applied: r.applied, ...(msg.reqId != null ? { reqId: msg.reqId } : {}) });
        if (r.applied && (r.changes.length || r.recordWrites)) {
          commitUndo(figma); // UX2: 리네임 전체를 단일 Undo로 — 이름은 그대로고 기록만 바뀌어도(B.134 RS-D5)
        }
        if (r.applied) {
          selfSelect = true;
          postSelection(); // 선택 상태 갱신(선택은 그대로라 selectionchange가 안 온다)
        }
        break;
      }
      case 'RENAME_APPLY': {
        // #7: 미리보기 트리에서 체크한 항목만 직접 적용(재계산 없이 id→after 그대로).
        // 이름과 함께 dsRole도 기록 — 이름 정리 자신과 텍스트 스타일 label 판정(`dsRoleOwner`)이 읽는다.
        const changes: RenameChange[] = [];
        let roleWrites = 0; // 이름은 그대로면서 역할만 새로 기록된 노드 수(undo 묶음 판단용)
        for (const { id, before: expectedBefore, after, role, nameKey, kept, clearRole: clear } of msg.items) {
          const node = await figma.getNodeByIdAsync(id);
          if (!node || !('name' in node)) continue; // 소실 노드는 graceful skip
          const before = node.name;
          if (before !== expectedBefore) continue; // 미리보기 이후 이름이 바뀐 노드는 stale 적용 방지
          if (before !== after) node.name = after;
          // 이름만 바꾸면 역할 기록이 남지 않는다 — 마법사 경로(renameSelection)는
          // 이미 남기므로 판넬 경로도 같이 남긴다.
          // **이름이 그대로인 노드에도** 기록한다(멱등) — 옛 리네임 결과·손으로 지은 이름에
          // 역할을 채워 넣는 유일한 경로다. 다만 '바뀐 것'으로 세지는 않는다.
          // 두 브랜치가 같은 구멍을 다르게 막았다 — 둘 다 남긴다. 미리보기가 이미 역할을
          // 정해 보냈으면(role) 그 값을 그대로 쓰고, 없을 때만 origin/main의 이름 기반
          // 추론으로 물러선다. 이름에서 뽑는 쪽은 알려진 역할 토큰으로 끝나는 이름만
          // 건지므로, 앞의 경로를 이걸로 대체하면 그 외 이름의 역할이 도로 안 남는다.
          // B.94 LR-D68 — clearRole이면 옛 역할을 지우고 이름에서 되읽지 않는다.
          if (role ? writeRole(node as SceneNode, role) : clear ? clearRole(node as SceneNode) : writeRoleFromName(node as SceneNode, after)) {
            roleWrites++;
          }
          // 떼기 전 이름(ia-v4 §4.4) — 있으면 기록, 없으면 지운다. 바뀌었으면 역할 기록처럼 센다(undo 묶음).
          if (writeNameKey(node as SceneNode, nameKey ?? null)) roleWrites++;
          // 지킨 이름 표시(ia-v4 §4.4 "S-2b 이름 보존" SC-D51) — 사람 이름을 지킨 항목이면 지금 이름을, 아니면 지운다. 바뀌었으면 센다(undo 묶음).
          if (writeKept(node as SceneNode, kept ? after : null)) roleWrites++;
          // node.name은 위(before !== after)에서 이미 썼다 — origin/main이 여기 둔 대입은
          // 그 줄과 겹쳐서 걷는다.
          if (before === after) continue;
          changes.push({ id, before, after });
        }
        post({ type: 'RENAME_RESULT', changes, nodes: [], applied: true, ...(msg.reqId != null ? { reqId: msg.reqId } : {}) });
        selfSelect = true;
        postSelection();
        // 이름이 하나도 안 바뀌어도 역할을 새로 기록했으면 커밋한다. 안 하면 그 pluginData
        // 쓰기가 다음에 undo를 커밋하는 **무관한 작업**의 묶음에 접혀 들어가, 그 작업을
        // 되돌릴 때 역할 기록까지 조용히 함께 revert된다.
        if (changes.length || roleWrites) {
          commitUndo(figma); // UX2: 선택 리네임 전체를 단일 Undo로
        }
        break;
      }
      case 'SCAN_TEXT_STYLES': {
        // 스캔(미리보기)도 Paid — 등록이 Paid라 스캔만 열어두면 막다른 길(ROADMAP §5).
        // 마법사의 텍스트 스타일 단계도 Paid 전용이라 Free 마법사는 여기 오지 않는다.
        if (!requirePaid('textStyles', msg.reqId)) break;
        // 이름은 언제나 KRDS 규칙(heading/large… — docs/text-style-krds.md).
        // nodeIds: 목록 기준(없으면 지금 선택). make 스캔은 만들기 화면의 조용한 후보 읽기 — 「왼쪽 글자로 이름 채우기」가
        // 쓸 표본(lastTextSamples)을 덮어쓰지 않는다(IA v4 §4.3 — S-6a 뒤 reqId는 모든 요청에 실려 make로 가린다, §4.11a ① · B.46).
        // ① 후보 읽기 — 인스턴스의 메인 컴포넌트 안 글자도 표본으로(ia-v3 §2.11 11번)
        const scanRoots = (await withLocalMains(await resolveRoots(msg.nodeIds))).roots;
        const { samples, warnings, nodeById } = await scanTextStyles(scanRoots);
        const existing = await scanExistingTextStyles();
        // 앵커 없는 소수 크기 군집은 이름 짓기에서 빼 흐린 줄로(§2.11 11번 "글자 크기도 정수만")
        const { rest, decimalRows } = splitDecimalClusters(clusterTextStyles(samples), existing);
        // 만들기 탭(make) — 원격 스타일과 같은 묶음은 후보에서 뺀다(IA v4 §4.2 B.40 RT-D5). 타이포 화면 스캔은 그대로.
        const anchorOf = anchorOfFor(existing);
        const kept = msg.make && nodeById ? await dropRemoteClusters(rest, nodeById, scanRoots, (c) => anchorOf(c) !== undefined) : rest;
        const styles = nameTextStyles(kept, existing);
        // existing은 reqId 없는 스캔에도 싣는다 — 기본 램프(rampToSpecs)의 예약 이름(docs/text-style-krds.md §6).
        const existingSigs = existing.map((e) => ({ name: e.name, sig: tsSig(e) }));
        if (msg.reqId != null) {
          post({ type: 'TEXT_STYLE_CANDIDATES', styles, decimalRows, warnings, reqId: msg.reqId, existing: existingSigs });
        } else post({ type: 'TEXT_STYLE_CANDIDATES', ...rid(msg), styles, decimalRows, warnings, existing: existingSigs });
        break;
      }
      case 'READ_TEXT_STYLES': {
        // 도구 탭 텍스트 스타일 — 로컬 스타일 이름 · 값 · 단위만(선택은 읽지 않는다, ia-v4 §4.11a S-6c1 ③-b).
        if (!requirePaid('textStyles', msg.reqId)) break;
        const existing = await scanExistingTextStyles();
        post({
          type: 'TEXT_STYLES_EXISTING',
          ...rid(msg),
          existing: existing.map((e) => ({ name: e.name, sig: tsSig(e), ...(e.lineHeightPercent ? { lineHeightPercent: e.lineHeightPercent } : {}), ...(e.letterSpacingPercent ? { letterSpacingPercent: e.letterSpacingPercent } : {}) })),
        });
        break;
      }
      case 'CG_PEEK': {
        // 컴포넌트 만들기 1단계 — 지금 선택을 가볍게 읽는다(실패도 reason으로 — ERROR · Toast 없음, generator.md §3.1 ③).
        post({ type: 'CG_PEEK_RESULT', ...rid(msg), ...peekSelection() });
        break;
      }
      case 'CG_ANALYZE': {
        // 분석할 Frame(분석 컨테이너) 분석 — 읽기만(노드 · 선택 · 뷰포트를 바꾸지 않음). 실패는 아래 catch가 ERROR{op: CG_ANALYZE}로.
        // B.107b: 확인 뒤 비움이면 분석 전에 계획 기록을 지우고, 결과는 빈 계획 → 분석 순서로 저장한 뒤에만 보낸다(실패 = cg.err.save — §3.2 ⑧).
        const fileName = figma.root.name;
        if (msg.clearPlan) await cgStore.clearPlans(fileName);
        const snapshot = await readFrameSnapshot(msg.nodeId);
        const analysis = analyzeSnapshot(snapshot);
        const analysisVersion = await cgStore.saveAnalysis(fileName, snapshot, analysis, recommendPlan(snapshot, analysis)); // B.137 — 추천 Set을 켠 계획(§3.8 ①)
        post({ type: 'CG_ANALYSIS', ...rid(msg), snapshot, analysis, analysisVersion });
        break;
      }
      case 'CG_LOAD': {
        // 다시 열 때 — 이 파일 이름의 기록을 Frame 대조 뒤 보낸다(읽기만 — 선택 · 뷰포트를 바꾸지 않음, §3.2 ⑧ 4).
        const loaded = await cgStore.load(figma.root.name, async (id) => {
          const n = await figma.getNodeByIdAsync(id);
          return n && 'width' in n ? { type: n.type, name: n.name, width: n.width, height: n.height } : null;
        }).catch(() => null);
        // B.138 §3.9 ⑮ — 후보 · 적용한 원본이 지금과 다르면(없음 · 이름 · 보이기 · 적용 풀림) stale
        if (loaded) {
          const ids = new Set(loaded.analysis.candidates.map((c) => c.nodeId).filter((x): x is string => !!x));
          for (const sn of loaded.snapshot.nodes) {
            if (!sn.id || (!ids.has(sn.id) && !sn.applied)) continue;
            const live = await figma.getNodeByIdAsync(sn.id).catch(() => null);
            let bad = !live || live.removed || live.name !== sn.name || ('visible' in live && (live as SceneNode).visible !== sn.visible);
            if (!bad && sn.applied) { const rb = live!.getPluginData('dsl.cg.replacedBy'); const inst = rb ? await figma.getNodeByIdAsync(rb).catch(() => null) : null; bad = !inst || inst.removed; }
            if (bad) { loaded.stale = true; break; }
          }
        }
        post({ type: 'CG_LOADED', ...rid(msg), ...(loaded ? { loaded } : {}) });
        break;
      }
      case 'CG_THUMBS': {
        // B.137 2 미리보기 그림 — 읽기만(exportAsync는 파일을 바꾸지 않음). 못 찍으면 그 id만 png 없음(generator.md §3.8 ④).
        const items: { id: string; png?: Uint8Array }[] = [];
        for (const id of (msg.ids ?? []).slice(0, 12)) {
          try {
            const n = await figma.getNodeByIdAsync(id);
            if (!n || !('exportAsync' in n) || !('width' in n) || ('visible' in n && !n.visible) || !n.width || !n.height) { items.push({ id }); continue; }
            const s = Math.min(192 / n.width, 80 / n.height, 2);
            items.push({ id, png: await (n as SceneNode).exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: s } }) });
          } catch { items.push({ id }); }
        }
        post({ type: 'CG_THUMBS_RESULT', ...rid(msg), items });
        break;
      }
      case 'CG_MAP_READ': {
        // 5 · 7단계 변수 읽기(§3.4 ② — 로컬 변수 · 기본 모드 값 · 용도, 읽기만). 실패 = ERROR{op: CG_MAP_READ, message: cg.err.mapRead}.
        let vars;
        try { vars = (await readVarInfos()).infos; } catch { throw new Error('cg.err.mapRead'); }
        post({ type: 'CG_MAP_VARS', ...rid(msg), vars });
        break;
      }
      case 'CG_SAVE_PLAN': {
        // 3 · 4단계 계획 저장 — 실패는 ERROR{op: CG_SAVE_PLAN, message: cg.err.planSave}(§3.2 ⑧ 3).
        await cgStore.savePlan(figma.root.name, msg.rootId, msg.analysisVersion, msg.plan);
        post({ type: 'CG_PLAN_SAVED', ...rid(msg) });
        break;
      }
      case 'CG_GENERATE': {
        // 7단계 [만들기](§3.3 ③) — 최신 분석 기록인지 본 뒤(APPROVAL-007) 승인 단위만 자식 먼저. 원본은 읽기만(GEN-003).
        if (cgGen || cgApply) throw new Error('cg.err.genBusy');
        const fileName = figma.root.name;
        const saved = await figma.clientStorage.getAsync(cgAnalysisKey(fileName, msg.rootId)).catch(() => null);
        if (!isSavedAnalysis(saved) || saved.analysisVersion !== msg.plan.analysisVersion) throw new Error('cg.err.planStale');
        cgGen = { cancel: false, decide: null };
        try {
          const out = await runGeneration({ plan: msg.plan, names: msg.names, snapshot: saved.snapshot, fileName }, cgGenIo(msg));
          commitUndo(figma); // 목표: 실행 하나 = ⌘Z 한 번(실기 확인 전에는 화면에 쓰지 않음 — CG8-D5)
          post({ type: 'CG_GEN_RESULT', ...rid(msg), ...out });
        } finally { cgGen = null; }
        break;
      }
      case 'CG_GEN_RESUME': {
        // 복구 [이어서 하기](§3.3 ⑥) — 그 실행의 미완료 단위만(GEN-039 · RECOVERY-005–007).
        if (cgGen || cgApply) throw new Error('cg.err.genBusy');
        const fileName = figma.root.name;
        const rec = await createGenStore(figma.clientStorage).get(fileName, msg.runId);
        if (!rec) throw new Error('cg.err.genGone');
        cgGen = { cancel: false, decide: null };
        try {
          const names = Object.fromEntries(rec.units.map((u) => [u.unitId, u.name]));
          const out = await runGeneration({ plan: rec.plan, names, snapshot: { rootId: '', takenAt: 0, nodes: [], varNames: {} }, fileName, resume: rec }, cgGenIo(msg));
          commitUndo(figma);
          post({ type: 'CG_GEN_RESULT', ...rid(msg), ...out });
        } finally { cgGen = null; }
        break;
      }
      case 'CG_GEN_CANCEL': {
        if (cgGen) cgGen.cancel = true; // 다음 양보 지점에서 멈춘다(GEN-035 · 036)
        break;
      }
      case 'CG_GEN_DECIDE': {
        const d = cgGen?.decide;
        if (d) { cgGen!.decide = null; d(msg.keep); }
        break;
      }
      case 'CG_GEN_CLEAR': {
        // [이번 생성 지우기] · 복구 [지우기](§5.3) — genRun이 이 runId인 노드만.
        if (cgGen || cgApply) throw new Error('cg.err.genBusy');
        const left = await clearRun(figma.root.name, msg.runId, figma.clientStorage, () => Date.now());
        commitUndo(figma);
        post({ type: 'CG_GEN_CLEARED', ...rid(msg), runId: msg.runId, left });
        break;
      }
      case 'CG_GEN_SCAN': {
        // 다시 열 때 — 끝나지 않은 생성 · 고아 결과(읽기 · 30일 지난 끝난 기록만 정리 — §3.3 ⑥).
        const rows = await scanRecovery(figma.root.name, figma.clientStorage, () => Date.now());
        post({ type: 'CG_GEN_RECOVERY', ...rid(msg), rows });
        break;
      }
      case 'CG_APPLY_CHECK': {
        // 8단계 대상 검사(§3.6 ③ — 읽기만). seed = 생성 원본 줄(CG11-D1).
        const ctx = { fileName: figma.root.name, generationRunId: msg.generationRunId, containerId: msg.containerId, kv: figma.clientStorage, now: () => Date.now() };
        const out = await checkTargets(ctx, msg.targets, msg.seed);
        post({ type: 'CG_APPLY_CHECKED', ...rid(msg), ...out });
        break;
      }
      case 'CG_APPLY_PICK': {
        // [선택에서 넣기] · [대상 추가](§3.6 ⑤) — 지금 선택을 읽기만.
        const ctx = { fileName: figma.root.name, generationRunId: msg.generationRunId, containerId: msg.containerId, kv: figma.clientStorage, now: () => Date.now() };
        const out = await pickTargets(ctx, msg.one, msg.hints);
        post({ type: 'CG_APPLY_PICKED', ...rid(msg), one: msg.one, ...out });
        break;
      }
      case 'CG_APPLY_RUN': {
        // [적용](§3.6 ⑥ · §8.3) — 원본 숨김은 Instance 검증 · 상호 기록 뒤(CG-R2).
        if (cgApply || cgGen) throw new Error('cg.err.applyBusy');
        cgApply = { cancel: false };
        try {
          const out = await runApply({ fileName: figma.root.name, generationRunId: msg.generationRunId, containerId: msg.containerId, kv: figma.clientStorage, now: () => Date.now(), targets: msg.targets }, cgApplyIo(msg));
          commitUndo(figma);
          post({ type: 'CG_APPLY_RESULT', ...rid(msg), ...out });
        } finally { cgApply = null; }
        break;
      }
      case 'CG_APPLY_CANCEL': {
        if (cgApply) cgApply.cancel = true; // 지금 대상을 끝낸 뒤 멈춤(§3.6 ⑥)
        break;
      }
      case 'CG_APPLY_REVERT': {
        // [원본 되돌리기](§3.6 ⑧ · §8.5) — 멱등.
        if (cgApply || cgGen) throw new Error('cg.err.applyBusy');
        const out = await revertApply(msg.applyRunId, figma.clientStorage, () => Date.now());
        commitUndo(figma);
        post({ type: 'CG_APPLY_REVERTED', ...rid(msg), applyRunId: msg.applyRunId, ...out });
        break;
      }
      case 'CG_APPLY_SCAN': {
        const rows = await scanApplyRecovery(figma.root.name, figma.clientStorage, () => Date.now());
        post({ type: 'CG_APPLY_RECOVERY', ...rid(msg), rows });
        break;
      }
      case 'CG_APPLY_FIX': {
        if (cgApply || cgGen) throw new Error('cg.err.applyBusy');
        const result = await fixApplyRow({ originalId: msg.originalId, instanceId: msg.instanceId, kind: msg.kind });
        commitUndo(figma);
        post({ type: 'CG_APPLY_FIXED', ...rid(msg), originalId: msg.originalId, result });
        break;
      }
      case 'READ_DARK_LIST': {
        // 도구 탭 다크 — Semantic 역할의 Light / Dark 비교 목록(읽기만 — 유료를 보지 않는다, ia-v4 §4.11a S-6c1 T-D19).
        const cols = await figma.variables.getLocalVariableCollectionsAsync();
        const vars = await figma.variables.getLocalVariablesAsync();
        // B.156 PL-D1 multiMode(모드 2개 이상 컬렉션이 있음) · B.155 AD-D6 adoptSemantic(물어볼 Semantic이 있음)
        const adoptSemantic = adoptState(cols, vars).ask.some((c) => c.name === 'Semantic');
        post({ type: 'DARK_LIST', ...rid(msg), ...darkList(cols, vars), multiMode: cols.some((c) => c.modes.length >= 2), ...(adoptSemantic ? { adoptSemantic: true } : {}) });
        break;
      }
      case 'STV_READ': {
        // 스타일 → 변수 미리보기(ia-v4 §4.11b — 읽기만 · 무료도 읽는다 ST-P1).
        post({ type: 'STV_PLAN', ...rid(msg), ...(await readStvPlan()) });
        break;
      }
      case 'STV_RUN': {
        // 스타일 → 변수 실행 — 전부 무료(ST-D6): requirePaid를 거치지 않는다. 끝에 syncHiding(무료는 Global 숨김 없음) → ⌘Z 한 번.
        const r = await runStv(msg.styles);
        if (r.changed) {
          await syncHiding(); // S-3b
          commitUndo(figma);
        }
        post({ type: 'STV_RESULT', ...rid(msg), connected: r.connected, created: r.created, reused: r.reused, skipped: r.skipped, failed: r.failed });
        if (r.changed) await postPrereq();
        break;
      }
      case 'MERGE_READ': {
        // Merge duplicates 읽기(ia-v4 §4.13 — 무료 · 쓰지 않음). 진행 PROGRESS{op: 'merge-read'} · 취소 CANCEL{op: 'merge-read'}.
        mergeCancel = false;
        const r = await readMergePlan({ onProgress: (done, total) => post({ type: 'PROGRESS', op: 'merge-read', done, total }), cancelled: () => mergeCancel });
        post({ type: 'MERGE_PLAN', ...rid(msg), vars: r.vars, styles: r.styles, ...(r.cancelled ? { cancelled: true as const } : {}) });
        break;
      }
      case 'MERGE_RUN': {
        // 합치기(Pro — MG-D5). ① 다시 읽기 → 묶음마다 옮기기 · 되돌림 · 지우기. finally = syncHiding · commitUndo 한 번(MG-D8),
        // 정상 끝이면 결과 → postPrereq(STV_RUN과 같은 순서). 묶음 밖 예외는 ERROR(실패 Toast — UI가 목록을 다시 읽는다).
        if (!requirePaid('merge', msg.reqId)) break;
        resetFontWait(); // 글꼴을 처음부터 다시 기다린다(ia-v4 §4.13 "글꼴")
        let wrote = false;
        try {
          const r = await runMerge(msg.tab, msg.groups, {
            onProgress: (done, total) => post({ type: 'PROGRESS', op: 'merge-check', done, total }),
            onGroup: (done, total) => post({ type: 'PROGRESS', op: 'merge', done, total }),
            wrote: () => { wrote = true; },
          });
          await finishMerge(msg.tab, wrote);
          wrote = false;
          post({ type: 'MERGE_RESULT', ...rid(msg), tab: msg.tab, merged: r.merged, removed: r.removed, moved: r.moved, skipped: r.skipped, failed: r.failed, rows: r.rows });
          if (r.merged || r.failed.length) await postPrereq();
        } finally {
          if (wrote) await finishMerge(msg.tab, true);
        }
        break;
      }
      case 'AV_PEEK': {
        // Arrange variants 읽기(ia-v4 §4.12 ② — 읽기만 · 무료).
        post({ type: 'AV_STATE', ...rid(msg), ...(await peekArrange()) });
        break;
      }
      case 'AV_ARRANGE':
      case 'AV_UNDO': {
        // 정리 · 되돌리기(§4.12 ⑥ ⑦ — 무료, requirePaid 안 거침). Set이 화면이 본 것과 다르면 code 'changed'(Try again 없음).
        try {
          if (msg.type === 'AV_ARRANGE') {
            const r = await runArrange(msg);
            commitUndo(figma);
            post({ type: 'AV_ARRANGE_RESULT', ...rid(msg), ...r });
          } else {
            const r = await runUndo(msg);
            commitUndo(figma);
            post({ type: 'AV_UNDONE', ...rid(msg), ...r });
          }
        } catch (e) {
          if (!(e instanceof AvChanged)) throw e;
          post({ type: 'ERROR', message: 'changed', op: msg.type, reqId: msg.reqId, code: 'changed' });
        }
        break;
      }
      case 'CREATE_TEXT_STYLES': {
        if (!requireTextStyles(msg.reqId)) break;
        try {
          const r = await createSemanticTextStyles(msg.styles, { noVars: msg.noVars === true, ...(msg.varTokens ? { varTokens: msg.varTokens } : {}), ...(msg.rowTokens ? { rowTokens: msg.rowTokens } : {}) });
          // 바로 연결(IA v4 §4.3 "타이포 등록") — 방금 등록 · 갱신한 스타일만 그 루트들의 글자에 붙인다. 같은 메시지라 ⌘Z 한 번.
          // ② 바로 연결 — 메인 안 글자에도 붙이고, 붙인 글자의 메인 단위를 mainsApplied로(ia-v3 §2.11 11번)
          const wm = msg.applyTo ? await withLocalMains(await resolveRoots(msg.applyTo)) : null;
          const ap = wm ? await applyRegisteredTextStyles(wm.roots, r.styleIds) : null;
          const mainsApplied = wm && ap ? unitsOfIds(ap.appliedIds, wm.unitOf) : [];
          post({
            type: 'TEXT_STYLES_RESULT',
            created: r.created,
            updated: r.updated,
            bound: r.bound,
            missing: r.missing,
            notes: r.notes,
            ...(msg.reqId != null ? { reqId: msg.reqId } : {}),
            ...(ap ? { applied: ap.applied, applySkipped: ap.applySkipped, applyReasons: ap.applyReasons } : {}),
            ...(mainsApplied.length ? { mainsApplied } : {}),
            ...(r.noRow ? { noRow: r.noRow } : {}),
          });
          await syncHiding(); // S-3b
          commitUndo(figma); // UX2: 변수+스타일 생성(+ 바로 연결)을 단일 Undo로
          await postPrereq(); // 스타일·시맨틱 변수 생성 반영 → 「기존만 연결」 등 전제 게이트 갱신
        } catch (e) {
          commitUndo(figma); // B.134 RS-D2 — 도중 예외여도 쓴 것을 한 묶음으로 닫는다
          throw e;
        }
        break;
      }
      case 'PREVIEW_TEXT_STYLES': {
        // 기존 스타일 연결 미리보기(IA v4 §4.2) — 쓰지 않는다.
        // ③ 연결 화면 — 메인 안 글자도 줄에, 글자마다 메인 단위 id(c를 셀 때 — ia-v3 §2.11 11번)
        const ptsRoots = await resolveRoots(msg.nodeIds);
        const wm = await withLocalMains(ptsRoots, sharedLocalMains(msg.reqId, msg.nodeIds, 'pts', ptsRoots)); // SP-D4
        const r = await planExistingTextStyles(wm.roots);
        const rows = wm.unitOf.size ? r.rows.map((row) => ({ ...row, mainIds: row.nodeIds.map((id) => wm.unitOf.get(id) ?? null) })) : r.rows;
        post({ type: 'TEXT_STYLES_PREVIEW', reqId: msg.reqId, rows, skipReasons: r.skipReasons, newKeys: r.newKeys }); // newKeys — 첫 화면 새 Text Style 줄(B.101 HS-D4)
        break;
      }
      case 'GET_COLLECTIONS': {
        const cols = await figma.variables.getLocalVariableCollectionsAsync();
        post({ type: 'COLLECTIONS', ...rid(msg), collections: cols.map((c) => ({ id: c.id, name: c.name })) });
        postSelection(); // UI 초기화 시점 — 현재 선택 상태도 함께 전송(UX5).
        break;
      }
      case 'GET_PREREQ': {
        await postPrereq(msg.reqId); // #11: 단계 전제 상태(시작·탭 전환 시) — 요청에 답할 때만 reqId
        break;
      }
      case 'GET_LICENSE': {
        postLicense(undefined, msg.reqId);
        break;
      }
      case 'SET_LICENSE': {
        if (!__DEV__) break; // 개발 빌드 전용 — 배포 빌드에선 페이월 우회 백도어 차단
        devTier = msg.tier;
        try {
          await figma.clientStorage.setAsync(DEV_TIER_KEY, devTier);
        } catch {
          /* 저장 실패해도 세션 동안은 적용 */
        }
        postLicense(undefined, msg.reqId);
        break;
      }
      case 'LICENSE_VERIFIED': {
        // UI가 서버에 물은 결과 — 토큰은 여기서 확인해 캐시·적용한다(B.141 LK-D1).
        // background(REQUEST_VERIFY에서 온 확인)면 등급이 바뀐 때만 상태 줄 글을 싣는다(LK-D3).
        const tierBefore = currentTier();
        const reply = (note?: LicenseNote): void =>
          postLicense(msg.background && currentTier() === tierBefore ? undefined : note, msg.reqId);
        if (msg.result.ok) {
          const uid = currentUserId();
          if (!uid) {
            // 확인 도중 로그아웃(드묾) — 누구에게 묶을지 몰라 저장하지 않는다(LA-D1).
            reply({ text: t('license.signIn'), kind: 'warn' });
            break;
          }
          const now = Date.now();
          const chk = checkLicenseToken(msg.result.token, { now, userId: uid });
          if (!chk.ok) {
            // 틀린 토큰 · 확인할 수 없음 — 저장하지 않고 캐시도 지우지 않는다(code 없는 거절과 같음).
            if (chk.kind === 'error') console.error('[license] token check failed:', chk.error);
            reply({ text: t('license.verifyFailed'), kind: 'warn', tip: chk.error });
            break;
          }
          if (belowFloor(await readFloor(), uid, chk.claims.iat)) {
            // 환불 · 해지 뒤 예전 토큰을 다시 보냄(LK-D1b) — 키와 상관없이 받지 않는다.
            reply({ text: t('license.verifyFailed'), kind: 'warn', tip: t('license.err.sig') });
            break;
          }
          cache = cacheFromVerify(msg.key, chk.claims, msg.result.token, now, uid);
          await saveCache(cache);
          reply({ text: t('license.noteApplied'), kind: 'ok' });
        } else if (msg.result.offline) {
          // 오프라인 — 기존 캐시(grace) 유지, 변경 없음.
          reply({ text: t(cache ? 'license.noteGrace' : 'license.noteOffline'), kind: 'warn' });
        } else {
          const { code, error } = msg.result;
          const vcode = isVerifyErrCode(code) ? code : undefined;
          const uid = currentUserId();
          // 서버가 거절했으면 저장해 둔 라이선스를 지운다(B.126 LA-D6). 메모리 캐시가 없어도(열 때 error 세션)
          // 저장소 값이 같은 키 · 같은 사용자이면 같게 한다. 지우기 전에 floor를 먼저 적는다(B.141 LK-D1b).
          let target: LicenseCache | null = shouldDropCache(cache, msg.key, vcode, uid) ? cache : null;
          if (!target) {
            let stored: LicenseCache | null = null;
            try {
              stored = normalizeLicenseCache(await figma.clientStorage.getAsync(CACHE_KEY));
            } catch {
              stored = null;
            }
            if (shouldDropCache(stored, msg.key, vcode, uid)) target = stored;
          }
          if (target) {
            await raiseFloor(target.userId, target.iat);
            if (cache && cache.key === target.key && cache.userId === target.userId) cache = null;
            await deleteCache();
          }
          // confirm = 처음 묶기 전 확인(UI가 띠를 연다) — 상태 줄 글 없음.
          if (code === 'confirm') {
            postLicense(undefined, msg.reqId);
            break;
          }
          // 알려진 서버 사유면 해요체 문구, 아니면 한 줄 + 원문 툴팁(결정 5-(b)). 머리말은 붙이지 않는다.
          reply({
            text: vcode ? t(`license.err.server.${vcode}`) : t('license.verifyFailed'),
            kind: 'warn',
            tip: error || undefined,
          });
        }
        break;
      }
      case 'OPEN_LICENSE_LINK': {
        // URL은 여기서만 해석 — UI가 임의 주소를 넘길 수 없게 한다.
        // refund = 환불 메일(B.135 PL-D9) — 지원 메일이 자리표시면 열지 않는다(UI도 줄을 숨김).
        if (msg.target === 'refund') {
          if (supportConfigured()) figma.openExternal(refundMailto());
        } else figma.openExternal(msg.target === 'purchase' ? PURCHASE_URL : PORTAL_URL);
        break;
      }
      case 'EXPORT': {
        // 모든 디자인 시스템 변수(Global+Semantic)를 코드로 내보내기. (현재 Free; 추후 게이팅 가능)
        const cols = await figma.variables.getLocalVariableCollectionsAsync();
        const colById = new Map(cols.map((c) => [c.id, c]));
        const vars = await figma.variables.getLocalVariablesAsync();
        const tiers = collectionTiers(cols, vars);
        // 같은 이름은 내보내기에서 앞의 것 하나만 남는다(dedupeByName) — 같은 계층 안에서는 사용자 컬렉션 먼저 · 목록 순(§2.13 13.5).
        const owned = ownedIds(cols);
        const colIdx = new Map(cols.map((c, i) => [c.id, i]));
        const rank = (id: string): number => (owned.has(id) ? 1e6 : 0) + (colIdx.get(id) ?? 0);
        // 로컬 변수 전부(내보내지 않는 것도 — 별칭 사슬을 따라가려고), 값은 그 컬렉션의 기본 모드(ia-v3 §4.4 "별칭 대상이 내보내지 않는 변수일 때").
        const inputs: ExportVarInput[] = [];
        for (const v of [...vars].sort((a, b) => rank(a.variableCollectionId) - rank(b.variableCollectionId))) {
          const col = colById.get(v.variableCollectionId);
          if (!col) continue;
          // 한 모드 값 → 별칭 대상 id 또는 값(색은 투명도가 있으면 #rrggbbaa — 변수 탭과 같은 기준, ia-v3 §2.11)
          const read = (raw: VariableValue | undefined): ExportModeValue => {
            if (raw && typeof raw === 'object' && 'type' in raw && (raw as VariableAlias).type === 'VARIABLE_ALIAS') return { alias: (raw as VariableAlias).id };
            if (v.resolvedType === 'COLOR' && raw && typeof raw === 'object' && 'r' in raw) return { value: exportColorHex(raw as RGBA) };
            return { value: raw as string | number | boolean };
          };
          const inp: ExportVarInput = { id: v.id, name: v.name, tier: tiers.get(col.id) ?? 0, type: v.resolvedType, kind: kindOf(v), collectionId: col.id, collectionName: col.name, ...read(v.valuesByMode[col.defaultModeId]) };
          if (v.description) inp.description = v.description; // #16: 원본 단위("160%") 내보내기 우선
          // 기본이 아닌 모드 값 — 모드 블록(ia-v3 §4.4 "모드 블록")
          const others = col.modes.filter((m) => m.modeId !== col.defaultModeId);
          if (others.length) inp.modeValues = Object.fromEntries(others.map((m) => [m.modeId, read(v.valuesByMode[m.modeId])]));
          inputs.push(inp);
        }
        const tokens = resolveExportTokens(inputs); // 내보내는 계층(1 · 2)만, 별칭은 남는 변수를 가리키거나 값으로 풂
        const modeCols: ExportCollectionInput[] = [...cols]
          .sort((a, b) => rank(a.id) - rank(b.id)) // 13.5 순서 — 모드 블록 머리 이름의 "첫 컬렉션"
          .map((c) => ({ id: c.id, tier: tiers.get(c.id) ?? 0, defaultModeId: c.defaultModeId, modes: c.modes }));
        const modes = resolveExportModes(inputs, modeCols);
        // 이름순은 숫자 비교(compareNameNum — ia-v4 §2.12 WJ-D5, 언어 설정 무관 · exporters.ts와 같은 기준). W3C 넣는 순서를 정하고, CSS는 exporters가 묶음마다 다시 정렬한다.
        // 같은 이름끼리는 안정 정렬이라 13.5 순서(위 rank)가 남는다 — dedupe가 그 첫 것을 쓴다.
        tokens.sort((a, b) => compareNameNum(a.name, b.name));
        // 텍스트 스타일도 함께 — 행간·자간 %는 변수가 아니라 스타일에 있다(A안). %는 그대로 낸다.
        const styles: ExportTextStyle[] = (await figma.getLocalTextStylesAsync()).map((st) => ({
          name: st.name,
          fontFamily: st.fontName.family,
          fontStyle: st.fontName.style,
          fontSize: st.fontSize,
          lineHeight:
            st.lineHeight.unit === 'AUTO'
              ? { unit: 'auto', value: 0 }
              : { unit: st.lineHeight.unit === 'PERCENT' ? 'percent' : 'px', value: st.lineHeight.value },
          letterSpacing: { unit: st.letterSpacing.unit === 'PERCENT' ? 'percent' : 'px', value: st.letterSpacing.value },
          ...tsRefsOf(st),
        }));
        styles.sort((a, b) => compareNameNum(a.name, b.name)); // 위와 같은 숫자 비교
        const content = exportTokens(tokens, {
          format: msg.format,
          fontSizeUnit: msg.fontSizeUnit,
          base: msg.base,
        }, resolveTextStyleRefs(styles, inputs), modes); // B.131 TV-D2 — 연결된 칸이 가리킬 남는 변수
        // 같은 이름 Global끼리 — 앞의 것만 냈음을 알린다(ia-v3 §4.4 "같은 이름 Global끼리")
        const dupes = exportGlobalDupes(inputs);
        post({ type: 'EXPORT_RESULT', ...rid(msg), format: msg.format, content, clashes: exportClashes(tokens, modes), globalDupes: dupes.names, ...(dupes.from !== undefined ? { globalDupesFrom: dupes.from } : {}) });
        break;
      }
      case 'GET_VAR_TABLE': {
        post({ type: 'VAR_TABLE', ...rid(msg), ...(await collectVarTable()) });
        break;
      }
      case 'UPDATE_VARIABLE': {
        await updateVariable(msg);
        break;
      }
      case 'APPLY_VARIABLE': {
        // 클릭 연결(IA v4 §4.7) — 지금 선택의 레이어만, ⌘Z 한 번.
        const v = await figma.variables.getVariableByIdAsync(msg.id).catch(() => null);
        if (!v) {
          post({ type: 'ERROR', message: 'variable not found', op: msg.type, reqId: msg.reqId, code: 'deleted' });
          break;
        }
        const r = await applyVariableToNodes(selection().slice(), v, msg.target);
        if (r.applied) commitUndo(figma);
        post({ type: 'VARIABLE_APPLIED', reqId: msg.reqId, applied: r.applied, skipped: r.skipped, skipReasons: r.skipReasons, name: v.name, changed: r.changed });
        break;
      }
      case 'CREATE_VARIABLE':
      case 'DUPLICATE_VARIABLE':
      case 'DELETE_VARIABLE': {
        await manualVariableOp(msg);
        break;
      }
      case 'IMPORT_PREVIEW': {
        // JSON 가져오기 견주기(docs/json-import.md §4) — 쓰지 않는다.
        const rows = await previewImport({ items: msg.items, fields: msg.fields });
        const multiMode = (await figma.variables.getLocalVariableCollectionsAsync()).some((c) => c.modes.length >= 2); // B.156 PL-D1
        post({ type: 'IMPORT_PREVIEW_RESULT', reqId: msg.reqId, rows, multiMode });
        break;
      }
      case 'IMPORT_APPLY': {
        // JSON 가져오기(docs/json-import.md §6) — 들여오기는 무료(JI-D1): requirePaid를 거치지 않는다. 있는 값 바꾸기는 Pro(JI-D10 — applyImport가 막음).
        importCancel = false;
        const r = await applyImport({ items: msg.items, fields: msg.fields }, msg.on, { paid: isPaid(), cancelled: () => importCancel, onProgress: (done, total) => post({ type: 'PROGRESS', op: 'import', done, total }) });
        importCancel = false;
        if (r.changed) {
          await syncHiding(); // S-3b
          commitUndo(figma);
        }
        post({ type: 'IMPORT_RESULT', reqId: msg.reqId, created: r.created, updated: r.updated, skipped: r.skipped, failed: r.failed, canceled: r.canceled });
        if (r.changed) await postPrereq();
        break;
      }
      case 'SCAN_UNUSED_VARS': {
        unusedCancel = false; // 남은 플래그가 이 요청을 멈추지 않게
        const r = await scanUnusedVariables({ onProgress: (done, total) => post({ type: 'PROGRESS', op: 'unused', done, total }), cancelled: () => unusedCancel });
        post({ type: 'UNUSED_VARS', reqId: msg.reqId, items: r.items, pages: r.pages, layers: r.layers, ...(r.cancelled ? { cancelled: true as const } : {}) });
        break;
      }
      case 'DELETE_VARIABLES': {
        unusedCancel = false;
        const r = await deleteUnusedVariables(msg.ids, { onProgress: (done, total) => post({ type: 'PROGRESS', op: 'unused-delete', done, total }), cancelled: () => unusedCancel });
        const hidU = r.deleted > 0 ? await syncHiding() : 0; // S-3b — 가리키던 Semantic을 지웠으면 되돌림
        if (r.deleted > 0 || hidU) commitUndo(figma); // 지운 것이 있을 때만 ⌘Z 한 번
        post({ type: 'VARIABLES_DELETED', reqId: msg.reqId, deleted: r.deleted, skipped: r.skipped, failed: r.failed, ...(r.cancelled ? { cancelled: true as const } : {}) });
        if (r.deleted > 0) await postPrereq();
        break;
      }
      case 'SET_UI_SIZE': {
        // 최소화 · 기본 · 큰 창(V-F2) — 저장하지 않는다.
        const mode = normalizeUiSize(msg.mode);
        figma.ui.resize(uiWidth(mode), uiHeight(mode));
        post({ type: 'UI_SIZE', ...rid(msg), mode });
        break;
      }
      case 'GET_SETTINGS': {
        let s = SETTINGS_DEFAULT;
        try {
          const raw = await figma.clientStorage.getAsync(SETTINGS_KEY);
          if (raw && typeof raw === 'object') {
            const o = raw as Record<string, unknown>;
            s = {
              base: typeof o.base === 'number' && isFinite(o.base) && o.base > 0 ? o.base : SETTINGS_DEFAULT.base,
              maxDepth: typeof o.maxDepth === 'number' && isFinite(o.maxDepth) && o.maxDepth >= 1 ? Math.round(o.maxDepth) : SETTINGS_DEFAULT.maxDepth,
            };
          }
        } catch {
          /* 저장소 접근 실패 → 기본값 */
        }
        post({ type: 'SETTINGS', ...rid(msg), base: s.base, maxDepth: s.maxDepth });
        break;
      }
      case 'SET_SETTINGS': {
        try {
          await figma.clientStorage.setAsync(SETTINGS_KEY, { base: msg.base, maxDepth: msg.maxDepth });
        } catch {
          /* 보관 실패해도 이번 세션 동작에는 영향 없음 */
        }
        break;
      }
      case 'GET_VARIABLES': {
        post({ type: 'VARIABLES', ...rid(msg), vars: await collectVars() });
        break;
      }
      case 'GENERATE_DARK_MODE': {
        // 다크 값을 새로 쓰는 작업이라 토큰 생성과 같은 등급으로 잠근다.
        if (!requirePaid('tokens', msg.reqId)) break;
        // 대상 · 모드는 플러그인이 정한다(플러그인 Global · 기본 모드 → Dark — ia-v3 13.7).
        let res;
        try {
          res = await generateDarkMode(msg.migrate === true);
        } catch (e) {
          // 옮기기 + 채우기 중간에 예외 — 바꾼 것이 있으면 한 묶음으로(⌘Z 한 번) 커밋한 뒤 ERROR.
          if (darkChangedBeforeError(e)) {
            commitUndo(figma);
            await postPrereq();
            post({ type: 'VARIABLES', ...rid(msg), vars: await collectVars() }); // 성공 때처럼 목록 갱신(모드가 바뀌었을 수 있다)
          }
          throw e;
        }
        const { changed, ...r } = res;
        post({ type: 'DARK_MODE_RESULT', ...rid(msg), ...r });
        const hidD = r.needMigrate ? 0 : await syncHiding(); // S-3b — Dark 모드 별칭이 가리키는 Global도 · 옮길지 묻는 응답(쓰기 없음)은 맞추지 않음
        if (changed || hidD) {
          commitUndo(figma); // UX2: 옮기기 + 모드 추가 + 채움 전체를 단일 Undo로
          await postPrereq();
        }
        if (!r.needMigrate) post({ type: 'VARIABLES', ...rid(msg), vars: await collectVars() }); // 모드가 바뀌었을 수 있으니 목록 갱신
        break;
      }
      case 'GENERATE_LIGHT_MODE': {
        // B.103 어두운 기준 → Light 만들기(ia-v3 13.7 LS-D3) — 다크 만들기와 같은 등급 · 같은 Undo 규칙.
        if (!requirePaid('tokens', msg.reqId)) break;
        let lres;
        try {
          lres = await generateLightFromDark();
        } catch (e) {
          if (darkChangedBeforeError(e)) {
            commitUndo(figma);
            await postPrereq();
            post({ type: 'VARIABLES', ...rid(msg), vars: await collectVars() });
          }
          throw e;
        }
        const { changed: lChanged, ...lr } = lres;
        post({ type: 'LIGHT_MODE_RESULT', ...rid(msg), ...lr });
        const hidL = lr.error ? 0 : await syncHiding();
        if (lChanged || hidL) {
          commitUndo(figma); // 이름 바꾸기 + Dark 옮기기 + Light 채우기 + 레이어 고정을 단일 Undo로
          await postPrereq();
        }
        post({ type: 'VARIABLES', ...rid(msg), vars: await collectVars() });
        break;
      }
      case 'PICK_DARK_MODE': {
        // B.154 DU-D7 — Dark로 쓸 모드 고르기(표시만) · null = Dark 모드 더하기. 유료 잠금 없음 · ⌘Z 한 번.
        const pr = await pickDarkMode(msg.modeId);
        post({ type: 'PICK_DARK_MODE_RESULT', ...rid(msg), ...(pr.error ? { error: pr.error } : {}) });
        if (pr.changed) {
          commitUndo(figma);
          await postPrereq();
          post({ type: 'VARIABLES', ...rid(msg), vars: await collectVars() }); // 모드가 바뀌었을 수 있으니 목록 갱신
        }
        break;
      }
      case 'FIX_USER_ALIASES': {
        // B.104 [별칭 맞추기](ia-v3 13.7 UA-D6) — 다크 만들기와 같은 등급. 변수 표는 UI가 작업 직후 다시 읽는다.
        if (!requirePaid('tokens', msg.reqId)) break;
        let ures;
        try {
          ures = await fixUserAliases();
        } catch (e) {
          if (darkChangedBeforeError(e)) {
            commitUndo(figma);
            await postPrereq();
          }
          throw e;
        }
        const { changed: uChanged, ...ur } = ures;
        post({ type: 'USER_ALIAS_RESULT', ...rid(msg), ...ur });
        const hidU = ur.error ? 0 : await syncHiding();
        if (uChanged || hidU) {
          commitUndo(figma);
          await postPrereq();
        }
        break;
      }
      case 'ADOPT_COLLECTIONS': {
        // B.155 AD-D4 [Use them] · [Keep as mine] — 무료 · 유료 모두. 표시 · 기록 → 결과 → syncHiding → ⌘Z 한 번 → postPrereq.
        const cols = await figma.variables.getLocalVariableCollectionsAsync();
        const vars = await figma.variables.getLocalVariablesAsync();
        const names = adoptCollections(cols, vars, msg.use);
        post({ type: 'ADOPT_RESULT', ...rid(msg), use: msg.use, names });
        if (names.length) {
          await syncHiding();
          commitUndo(figma);
          await postPrereq();
        }
        break;
      }
    }
  } catch (err) {
    // UX7: 실패한 작업 종류(op)도 함께 보내 UI가 해당 영역에 친절한 메시지를 띄운다.
    post({ type: 'ERROR', message: err instanceof Error ? err.message : String(err), op: msg?.type, reqId: (msg as { reqId?: number } | undefined)?.reqId });
  }
};

