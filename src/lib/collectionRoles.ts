/* ============================================================
   collectionRoles.ts — 플러그인 컬렉션 · 계층 판정 (figma 의존). 판정 규칙은 tiers.ts(순수).
   §2.13: 플러그인이 자동으로 만드는 변수는 플러그인 컬렉션(표시 `dsl.owned`)에만 넣는다.
   사용자 컬렉션은 고치지 않되, 내용으로 판단한 계층에서 찾아 쓴다.
   예전 계층 지정(figma.root `dsl.collectionRoles`)은 읽지도 쓰지도 지우지도 않는다(13.3).
   ============================================================ */
import { CANONICAL_NAME, TIER_NUM, adoptPick, judgeUserTier, newOwnedName, pickOwned, type OwnedRole, type TierInfo, type TierSample } from './tiers';

export const OWNED_KEY = 'dsl.owned';

/** 컬렉션의 플러그인 표시('' = 없음). 목 환경에서 API가 없으면 ''. */
export function ownedMarker(c: VariableCollection): string {
  try {
    const fn = (c as unknown as { getPluginData?: (k: string) => string }).getPluginData;
    return typeof fn === 'function' ? fn.call(c, OWNED_KEY) || '' : '';
  } catch {
    return '';
  }
}

/** 플러그인 컬렉션 둘(읽기만 — 표시를 달지 않는다). */
export function ownedCollections(cols: readonly VariableCollection[]): Record<OwnedRole, VariableCollection | undefined> {
  return pickOwned(cols, ownedMarker);
}

/** 그 역할의 플러그인 컬렉션(없으면 undefined). 읽기 전용. */
export function ownedCollection(cols: readonly VariableCollection[], role: OwnedRole): VariableCollection | undefined {
  return ownedCollections(cols)[role];
}

/** 쓰기 직전에 부른다 — 그 역할의 플러그인 컬렉션, 없으면 새로 만들어 표시를 단다. 이름은 `Global` · `Semantic`, 이미 있으면 `DSL Global` · `DSL Semantic`(B.155 AD-D2). */
export function ensureOwnedCollection(cols: readonly VariableCollection[], role: OwnedRole): VariableCollection {
  const found = ownedCollection(cols, role);
  const col = found ?? figma.variables.createVariableCollection(newOwnedName(role, cols.map((c) => c.name)));
  if (ownedMarker(col) !== role) {
    try {
      (col as unknown as { setPluginData?: (k: string, v: string) => void }).setPluginData?.(OWNED_KEY, role);
    } catch {
      /* 표시를 못 달아도 이번 쓰기는 이 컬렉션에 한다 */
    }
  }
  return col;
}

/** "내 것으로 둠" 기록(figma.root `dsl.adoptKeep` — 컬렉션 id 배열, B.155 AD-D4). */
export const ADOPT_KEEP_KEY = 'dsl.adoptKeep';
export function adoptKept(): Set<string> {
  try {
    const raw = typeof figma.root.getPluginData === 'function' ? figma.root.getPluginData(ADOPT_KEEP_KEY) : '';
    const a: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}
/** 아직 고르지 않은 컬렉션 · 물어볼 컬렉션(B.155 AD-D1). */
export function adoptState(cols: readonly VariableCollection[], vars: readonly Variable[]): { unchosen: VariableCollection[]; ask: VariableCollection[] } {
  const n = new Map<string, number>();
  for (const v of vars) n.set(v.variableCollectionId, (n.get(v.variableCollectionId) ?? 0) + 1);
  return adoptPick(cols, ownedMarker, adoptKept(), (c) => n.get(c.id) ?? 0);
}
/**
 * [Use them] · [Keep as mine](B.155 AD-D4) — 받을 때의 물어볼 컬렉션을 다시 판정해 쓴다. 돌려준 이름(목록 순)이 0이면 아무것도 하지 않음.
 * use: 각 컬렉션에 그 이름의 역할 표시. keep: 물어본 각 이름의 아직 고르지 않은 컬렉션 모두를 기록.
 */
export function adoptCollections(cols: readonly VariableCollection[], vars: readonly Variable[], use: boolean): string[] {
  const { unchosen, ask } = adoptState(cols, vars);
  if (!ask.length) return [];
  const names = ask.map((c) => c.name);
  if (use) {
    for (const c of ask) (c as unknown as { setPluginData?: (k: string, v: string) => void }).setPluginData?.(OWNED_KEY, c.name === CANONICAL_NAME.global ? 'global' : 'semantic');
  } else {
    const kept = adoptKept();
    for (const c of unchosen) if (names.includes(c.name)) kept.add(c.id);
    figma.root.setPluginData(ADOPT_KEEP_KEY, JSON.stringify([...kept]));
  }
  return names;
}

/** 변수 → 판단용 요약(기본 모드 값이 별칭인가, 대상 컬렉션). */
function samplesByCollection(cols: readonly VariableCollection[], vars: readonly Variable[]): Map<string, TierSample[]> {
  const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
  const colOfVar = new Map(vars.map((v) => [v.id, v.variableCollectionId]));
  const out = new Map<string, TierSample[]>();
  for (const v of vars) {
    const raw = v.valuesByMode?.[modeOf.get(v.variableCollectionId) ?? ''];
    const isAlias = !!raw && typeof raw === 'object' && (raw as VariableAlias).type === 'VARIABLE_ALIAS';
    const s: TierSample = isAlias ? { alias: true, targetCollection: colOfVar.get((raw as VariableAlias).id) ?? null } : { alias: false };
    const arr = out.get(v.variableCollectionId);
    if (arr) arr.push(s);
    else out.set(v.variableCollectionId, [s]);
  }
  return out;
}

/** 컬렉션 id → 계층 번호와 근거(13.4). 플러그인 컬렉션은 그 역할, 사용자 컬렉션은 13.3 판단. */
export function collectionTierInfo(cols: readonly VariableCollection[], vars: readonly Variable[]): Map<string, TierInfo> {
  const owned = ownedCollections(cols);
  const samples = samplesByCollection(cols, vars);
  const out = new Map<string, TierInfo>();
  for (const c of cols) {
    const role = owned.global === c ? 'global' : owned.semantic === c ? 'semantic' : null;
    out.set(c.id, role ? { tier: TIER_NUM[role], why: { kind: 'owned' } } : judgeUserTier(c.name, c.id, samples.get(c.id) ?? []));
  }
  return out;
}

/** 컬렉션 id → 계층 번호(0 = 계층 아님). */
export function collectionTiers(cols: readonly VariableCollection[], vars: readonly Variable[]): Map<string, number> {
  return new Map([...collectionTierInfo(cols, vars)].map(([id, i]) => [id, i.tier]));
}

/** 플러그인 컬렉션 id 모음(사용자 컬렉션 먼저 정렬 등에). */
export function ownedIds(cols: readonly VariableCollection[]): Set<string> {
  const o = ownedCollections(cols);
  return new Set([o.global?.id, o.semantic?.id].filter((x): x is string => !!x));
}

/**
 * 플러그인 Global 컬렉션의 변수 이름 — 거울 판정(ia-v3 12.7 · ia-v4 §2.9 S2-P4 "뺀다"): 플러그인 Global 컬렉션 밖의 별칭 변수가
 * 이 이름과 같으면 거울이다. 찾기(`bind.ts` readVarInfos) · `createRole` · `createUsageRoles` · `readSemanticIndex`가 같은 정의를 쓴다.
 */
export function pluginGlobalNames(cols: readonly VariableCollection[], vars: readonly Variable[]): Set<string> {
  const gId = ownedCollections(cols).global?.id;
  return new Set(gId ? vars.filter((v) => v.variableCollectionId === gId).map((v) => v.name) : []);
}
