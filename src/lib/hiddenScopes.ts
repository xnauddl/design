/* ============================================================
   hiddenScopes.ts — S-3b Global 패널 숨김 (ia-v4 §2.9b · SB-D1–SB-D6, figma 의존).
   Figma는 용도(scopes)가 빈 변수를 변수 고르는 창에서 보이지 않게 한다. 플러그인 Semantic이 직접 가리키는
   플러그인 Global은 (유료) 용도를 비워 숨기고 원래 용도는 pluginData `dsl.origScopes`에 둔다.
   숨김 상태 = `dsl.origScopes`가 있고 지금 용도가 빈 용도. 플러그인의 용도 판단 · 합치기는 원래 용도로 한다(`scopesOf` · `setScopes`).
   ============================================================ */
import { adoptState, ownedCollection } from './collectionRoles';

export const ORIG_SCOPES_KEY = 'dsl.origScopes';
export const SCOPE_KEPT_KEY = 'dsl.scopeKept';
/** 용도를 지원하는 타입 — BOOLEAN은 숨기지 않는다. */
const HIDE_TYPES: ReadonlySet<string> = new Set(['COLOR', 'FLOAT', 'STRING']);

type PdHost = { getPluginData?: (k: string) => string; setPluginData?: (k: string, v: string) => void };
type ScopeVar = Pick<Variable, 'scopes'> & PdHost;

function pd(v: PdHost, k: string): string {
  try {
    return typeof v.getPluginData === 'function' ? v.getPluginData(k) || '' : '';
  } catch {
    return '';
  }
}
function setPd(v: PdHost, k: string, val: string): void {
  if (typeof v.setPluginData === 'function') v.setPluginData(k, val);
}
/** 저장된 원래 용도 — 없으면 undefined, 읽지 못하면(JSON 오류 · 배열 아님) null. */
function readOrig(v: PdHost): VariableScope[] | null | undefined {
  const raw = pd(v, ORIG_SCOPES_KEY);
  if (!raw) return undefined;
  try {
    const a: unknown = JSON.parse(raw);
    return Array.isArray(a) && a.every((x) => typeof x === 'string') ? (a as VariableScope[]) : null;
  } catch {
    return null;
  }
}
const emptyScopes = (v: Pick<Variable, 'scopes'>): boolean => (v.scopes ?? []).length === 0;

/** 플러그인이 숨긴 변수인가 — 원래 용도를 읽을 수 있고 지금 용도가 빈 용도(§2.9b "숨김 상태"). */
export function isAutoHidden(v: ScopeVar): boolean {
  return emptyScopes(v) && !!readOrig(v);
}
/** 플러그인 판단에 쓰는 용도 — 숨김이면 원래 용도, 아니면 지금 용도(그대로 — undefined일 수 있음). */
export function scopesOf<T extends ScopeVar>(v: T): T['scopes'] {
  if (emptyScopes(v)) {
    const o = readOrig(v);
    if (o) return o as T['scopes'];
  }
  return v.scopes;
}
/** 용도를 더하거나 합치는 쓰기 — 숨김이면 원래 용도만 바꾸고 지금 용도는 빈 채(§2.9b SB-D6). */
export function setScopes(v: ScopeVar & { scopes: VariableScope[] }, s: readonly VariableScope[]): void {
  if (isAutoHidden(v)) setPd(v, ORIG_SCOPES_KEY, JSON.stringify([...s]));
  else v.scopes = [...s];
}
/** 사람이 용도를 고름(§2.9b SB-D3) — 숨김 표시를 지우고 다시 숨기지 않게. */
export function keepScopes(v: PdHost): void {
  setPd(v, ORIG_SCOPES_KEY, '');
  setPd(v, SCOPE_KEPT_KEY, '1');
}

type AliasLike = { type?: string; id?: string };
const isAlias = (x: unknown): x is { type: 'VARIABLE_ALIAS'; id: string } =>
  !!x && typeof x === 'object' && (x as AliasLike).type === 'VARIABLE_ALIAS' && typeof (x as AliasLike).id === 'string';

/**
 * 맞추기(§2.9b) — ① 표시 정리 ② 되돌리기(가리킴 조건 불만족) ③ 숨기기(유료만). 바꾼 변수 수를 돌려준다.
 * 가리킴 조건: 플러그인 Global 컬렉션의 COLOR · FLOAT · STRING이고, 플러그인 Semantic 컬렉션의 변수가 어느 모드에서든 직접 별칭으로 가리키며, `dsl.scopeKept`가 없음.
 */
export async function syncGlobalHiding(paid: boolean): Promise<number> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const vars = await figma.variables.getLocalVariablesAsync();
  const glob = ownedCollection(cols, 'global');
  const sem = ownedCollection(cols, 'semantic');
  const pointed = new Set<string>();
  if (glob && sem) {
    for (const v of vars) {
      if (v.variableCollectionId !== sem.id) continue;
      for (const val of Object.values(v.valuesByMode ?? {})) if (isAlias(val)) pointed.add(val.id);
    }
  }
  const meets = (v: Variable): boolean =>
    !!glob && v.variableCollectionId === glob.id && HIDE_TYPES.has(v.resolvedType) && pointed.has(v.id) && !pd(v, SCOPE_KEPT_KEY);
  // 아직 고르지 않은 컬렉션(B.155 AD-D5)은 ① ② 모두 건너뛴다 — [Use them]을 누르기 전에는 쓰지 않는다
  const skip = new Set(adoptState(cols, vars).unchosen.map((c) => c.id));
  let n = 0;
  for (const v of vars) {
    if (skip.has(v.variableCollectionId)) continue;
    const orig = readOrig(v);
    if (orig !== undefined) {
      const empty = emptyScopes(v);
      // ① 표시 정리 — 읽지 못함 / 사람이 플러그인 밖에서 용도를 켬
      if (orig === null || !empty) {
        if (!empty) setPd(v, SCOPE_KEPT_KEY, '1');
        else v.scopes = ['ALL_SCOPES'];
        setPd(v, ORIG_SCOPES_KEY, '');
        n++;
        continue;
      }
      // ② 되돌리기 — 더 이상 가리킴 조건을 만족하지 않음
      if (!meets(v)) {
        v.scopes = [...orig];
        setPd(v, ORIG_SCOPES_KEY, '');
        n++;
      }
      continue;
    }
    // ③ 숨기기 — 유료 · 가리킴 조건 · 지금 용도가 빈 용도가 아님(사람이 비운 것은 그대로)
    if (paid && meets(v) && !emptyScopes(v)) {
      setPd(v, ORIG_SCOPES_KEY, JSON.stringify([...(v.scopes ?? [])]));
      v.scopes = [];
      n++;
    }
  }
  return n;
}
