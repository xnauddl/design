/* ============================================================
   varTable.ts — 변수 관리 화면(Figma Variables 표를 닮은 목록)의 순수 로직 (figma 의존 없음)
   - 이름의 `/`로 그룹을 나눈다(Figma Variables 사이드바와 같은 규칙: 마지막 토막이 변수 이름).
   - 왼쪽 트리(컬렉션 → 그룹)와 오른쪽 표(그룹 머리 + 행)를 만들 데이터, 필터, 복사 문자열.
   ============================================================ */
import { t } from './i18n';
import { alphaPct } from './tokens';
import { varKind, VAR_KIND_ORDER, type VarKind } from './varKind';

export type VarType = 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';

/** 한 모드의 값 표시. 별칭은 가리키는 변수 이름(그 변수가 이 파일에 없으면 aliasId만). */
export type VarCell =
  /** hex는 언제나 6자리(#RRGGBB) — 목록 74px 열·값 복사는 지금처럼 6자리. alpha는 0–1(1/255 단위 반올림), 없으면 1. */
  | { kind: 'color'; hex: string; alpha?: number }
  | { kind: 'number'; text: string }
  | { kind: 'string'; text: string }
  | { kind: 'bool'; text: string }
  | { kind: 'alias'; aliasId: string; aliasName: string; /** 라이브러리(다른 파일) 변수를 가리킴 */ remote?: boolean };

export interface VarRow {
  id: string;
  name: string;
  collectionId: string;
  type: VarType;
  /** modeId → 값 */
  values: Record<string, VarCell>;
  /** 실제 용도 — 상세 팝업 용도 칸 · 층이 보인다. */
  scopes: string[];
  /** S-3b(ia-v4 §2.9b) — 플러그인이 숨긴 Global의 원래 용도(숨김일 때만). UI 판단(종류 · 클릭 연결 · 별칭 고르개)은 `origScopes ?? scopes`. */
  origScopes?: string[];
  description: string;
}

export interface VarCollection {
  id: string;
  name: string;
  /** 계층(1 Global · 2 Semantic · 3 Component · 0 계층 아님) */
  tier: number;
  modes: { modeId: string; name: string }[];
  /** 피그마 기본 모드 — 고른 모드가 없는 컬렉션은 이 값을 보여 준다(§4.4 모드 ▾). */
  defaultModeId?: string;
  /** 계층 판단 근거(§4.4 배지 툴팁). 없으면 툴팁을 달지 않는다. */
  tierWhy?: { kind: 'owned' } | { kind: 'empty' | 'name' | 'ratio'; alias: number; counted: number };
}

/** 라이브러리(다른 파일) 변수 — 이 파일이 쓰는 것만. 읽기 전용(§4.4 LIB 구역). */
export interface LibraryVar {
  id: string;
  name: string;
  collection: string;
  type: VarType;
  /** 라이브러리 기본 모드의 값(별칭이면 가리키는 이름). 못 읽으면 없음. */
  value?: VarCell;
  /** 모든 모드에서 별칭으로 가리키는 변수 id(간접 사용 판정). */
  aliasTargets: string[];
  /** 라이브러리 변수의 스코프 — 선택 탭 상태 5의 "라이브러리와 같은 값" 판정(IA v4 §4.1). 없으면(옛 응답) 스코프를 보지 않고 통과. */
  scopes?: string[];
}

/** 이름의 그룹 경로(마지막 토막 앞부분). `color/background/default` → `color/background`. 그룹 없으면 ''. */
export function groupPath(name: string): string {
  const i = name.lastIndexOf('/');
  return i < 0 ? '' : name.slice(0, i);
}
/** 이름의 마지막 토막(표에 보이는 이름). */
export function leafName(name: string): string {
  const i = name.lastIndexOf('/');
  return i < 0 ? name : name.slice(i + 1);
}

/* ---------- 변수 탭 목록 줄(ia-v4 §4.6 "목록 줄 — V1 뒤" · V-D2 · V-D5) ---------- */
/** 붙은 칩 옅은 칸 — 가리키는 변수 이름의 끝 두 마디("color/gray/0" → "gray/0", "/" 없으면 그대로). */
export function lastTwo(name: string): string {
  return name.split('/').slice(-2).join('/');
}
/** 값 글(V-D2) — 색 "#RRGGBB"(투명도가 반올림해 100% 아니면 " {p}%"), 셀 없음 "—", 숫자 소수 둘째 자리, 글자 · 참거짓 그대로. 별칭은 따라간 셀을 넘긴다. */
export function varValueText(cell: VarCell | null | undefined): string {
  if (!cell) return '—';
  if (cell.kind === 'color') {
    const p = cell.alpha != null ? alphaPct(cell.alpha) : 100;
    return cell.hex.toUpperCase() + (p < 100 ? ` ${p}%` : '');
  }
  if (cell.kind === 'number') { const n = Number(cell.text); return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : cell.text; }
  if (cell.kind === 'alias') return `→ ${cell.aliasName}`;
  return cell.text;
}
/** 색 아닌 줄의 종류 표시(V-D1 · U-a) — 변수 타입으로. */
export function varTypeMark(type: VarType): string {
  return type === 'FLOAT' ? '#' : type === 'STRING' ? 'Aa' : type === 'BOOLEAN' ? '✓' : '';
}



/* =====================================================================
   IA v3 변수 목록(§4.4) — 구역(컬렉션) · 그룹 · 행과 펼침 규칙. 순수 함수라 단위 테스트한다.
   ===================================================================== */

/** 계층 배지 — 계층이면 G/S/C, 계층 아님은 "–"(§2.13 — 지정이 없어져 "?"는 없다). */
export function tierBadge(c: Pick<VarCollection, 'tier'>): 'G' | 'S' | 'C' | '–' {
  if (c.tier === 1) return 'G';
  if (c.tier === 2) return 'S';
  if (c.tier === 3) return 'C';
  return '–';
}

/** 계층 판단 근거 한 줄(§4.4 사이드바 배지 툴팁). 근거가 없으면 undefined(툴팁을 달지 않는다). */
export function tierWhyText(c: Pick<VarCollection, 'tier' | 'tierWhy'>): string | undefined {
  const w = c.tierWhy;
  if (!w) return undefined;
  if (w.kind === 'owned') return t('vm.tierWhyOwned');
  if (w.kind === 'empty') return t('vm.tierWhyEmpty');
  if (w.kind === 'name') return t('vm.tierWhyName');
  if (c.tier === 1) return t('vm.tierWhyDirect', { d: w.counted - w.alias, n: w.counted });
  return t('vm.tierWhyAlias', { a: w.alias, n: w.counted, tier: c.tier === 2 ? 'Semantic' : t('vm.noTier') });
}

/** 칩·구역 순서 — Component → Semantic → Global → 계층 없음. 같은 계층 안은 피그마 순서(안정 정렬). */
export function orderCollections<T extends Pick<VarCollection, 'tier'>>(cols: readonly T[]): T[] {
  const rank = (t: number): number => (t === 3 ? 0 : t === 2 ? 1 : t === 1 ? 2 : 3);
  return cols.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c.tier) - rank(b.c.tier) || a.i - b.i).map((x) => x.c);
}

/** 그룹 이름 — 이름에 "/"가 없으면 "(그룹 없음)". 그룹 키는 컬렉션 + 경로. */
export const NO_GROUP = t('list.noGroup');
export function groupKey(collectionId: string, name: string): string {
  return `${collectionId}|${groupPath(name)}`;
}

/** 검색 — 전체 경로에 검색어가 들어 있으면 맞는다. 대소문자 무시. 값·별칭 대상은 보지 않는다. */
export function matchesQuery(name: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  return !q || name.toLowerCase().includes(q);
}



export type RowState = 'direct' | 'indirect' | 'unused' | 'none';

export type ListEntry =
  | { kind: 'section'; collection: VarCollection; used: number; total: number }
  | { kind: 'group'; key: string; collectionId: string; path: string; label: string; used: number; total: number; expanded: boolean; unused: number; showingUnused: boolean }
  | { kind: 'row'; v: VarRow; state: RowState; groupKey: string }
  | { kind: 'unusedGroups'; collectionId: string; count: number };

export interface ListInput {
  collections: readonly VarCollection[];
  vars: readonly VarRow[];
  /** 'all' 또는 컬렉션 id */
  chip: string;
  query: string;
  /** 직접 사용 변수 id → 곳. null = 사용 판정 없음(선택 없음 · 아직 안 읽음). */
  direct: ReadonlyMap<string, number> | null;
  /** 간접 사용 변수 id(직접 제외). */
  indirect: ReadonlySet<string>;
  /** 사용자가 직접 펼치거나(true) 접은(false) 그룹. */
  userExpanded: ReadonlyMap<string, boolean>;
  /** "+n 안 씀"을 펼친 그룹. */
  showUnusedIn: ReadonlySet<string>;
  /** "안 쓰는 그룹 n개"를 펼친 구역(컬렉션 id). */
  showUnusedGroups: ReadonlySet<string>;
}

/**
 * 목록 줄 — 구역 머리 → 그룹 머리 → 행 → (구역 끝) "안 쓰는 그룹 n개".
 * 펼침 규칙(§4.4):
 *  - 사용 판정이 있으면: 쓰는(직접·간접) 그룹은 펼치고 쓰는 행만. 안 쓰는 그룹은 구역 끝 한 줄로 모은다.
 *  - 없으면: 지금 칩에 보이는 그룹이 10개 이하면 모두 펼치고, 넘으면 모두 접는다.
 *  - 직접 펼치거나 접은 그룹은 그 기억을 따른다(사용 판정이 있을 때는 쓰는 그룹과, 펼쳐 보인 안 쓰는 그룹에).
 *  - 검색어가 있으면 접힘과 "쓰는 것만"을 무시하고 맞는 행을 모두 보인다.
 */
export function buildList(inp: ListInput): ListEntry[] {
  const known = inp.direct !== null;
  const searching = inp.query.trim() !== '';
  const cols = orderCollections(inp.collections).filter((c) => inp.chip === 'all' || c.id === inp.chip);
  const stateOf = (v: VarRow): RowState =>
    !known ? 'none' : (inp.direct!.get(v.id) ?? 0) > 0 ? 'direct' : inp.indirect.has(v.id) ? 'indirect' : 'unused';
  // 그룹 모으기(컬렉션별, 첫 등장 순서)
  type G = { key: string; path: string; rows: VarRow[] };
  const byCol = new Map<string, G[]>();
  for (const c of cols) byCol.set(c.id, []);
  const idx = new Map<string, G>();
  for (const v of inp.vars) {
    const list = byCol.get(v.collectionId);
    if (!list) continue;
    if (searching && !matchesQuery(v.name, inp.query)) continue;
    const key = groupKey(v.collectionId, v.name);
    let g = idx.get(key);
    if (!g) {
      g = { key, path: groupPath(v.name), rows: [] };
      idx.set(key, g);
      list.push(g);
    }
    g.rows.push(v);
  }
  const groupCount = [...byCol.values()].reduce((n, gs) => n + gs.length, 0);
  const out: ListEntry[] = [];
  for (const c of cols) {
    const groups = byCol.get(c.id) ?? [];
    if (searching && !groups.length) continue;
    const all = inp.vars.filter((v) => v.collectionId === c.id);
    const usedIn = (rows: readonly VarRow[]): number => rows.filter((v) => { const s = stateOf(v); return s === 'direct' || s === 'indirect'; }).length;
    out.push({ kind: 'section', collection: c, used: known ? usedIn(all) : 0, total: all.length });
    const unusedGroups: G[] = [];
    for (const g of groups) {
      const used = usedIn(g.rows);
      const unused = known ? g.rows.length - used : 0;
      const label = g.path || NO_GROUP;
      if (searching) {
        out.push({ kind: 'group', key: g.key, collectionId: c.id, path: g.path, label, used, total: g.rows.length, expanded: true, unused: 0, showingUnused: true });
        for (const v of g.rows) out.push({ kind: 'row', v, state: stateOf(v), groupKey: g.key });
        continue;
      }
      if (known && used === 0) { unusedGroups.push(g); continue; }
      const auto = known ? true : groupCount <= 10;
      const expanded = inp.userExpanded.get(g.key) ?? auto;
      const showingUnused = inp.showUnusedIn.has(g.key);
      out.push({ kind: 'group', key: g.key, collectionId: c.id, path: g.path, label, used, total: g.rows.length, expanded, unused, showingUnused });
      if (!expanded) continue;
      for (const v of g.rows) {
        const st = stateOf(v);
        if (known && st === 'unused' && !showingUnused) continue;
        out.push({ kind: 'row', v, state: st, groupKey: g.key });
      }
    }
    if (unusedGroups.length) {
      if (inp.showUnusedGroups.has(c.id)) {
        for (const g of unusedGroups) {
          const expanded = inp.userExpanded.get(g.key) ?? false;
          out.push({ kind: 'group', key: g.key, collectionId: c.id, path: g.path, label: g.path || NO_GROUP, used: 0, total: g.rows.length, expanded, unused: g.rows.length, showingUnused: true });
          if (expanded) for (const v of g.rows) out.push({ kind: 'row', v, state: 'unused', groupKey: g.key });
        }
      } else out.push({ kind: 'unusedGroups', collectionId: c.id, count: unusedGroups.length });
    }
  }
  return out;
}

/* ============================================================
   결정 B(2026-11-03) — 사이드바(★ Inspect · 컬렉션 › 그룹 · LIB · 삭제된 변수) + 오른쪽 목록
   ============================================================ */

/** 사이드바에서 고른 것. */
export type SideSel =
  | { kind: 'inspect' }
  | { kind: 'col'; id: string }
  | { kind: 'grp'; key: string }
  | { kind: 'lib' }
  | { kind: 'deleted' };

export const sideSelKey = (s: SideSel): string =>
  s.kind === 'col' ? `col:${s.id}` : s.kind === 'grp' ? `grp:${s.key}` : s.kind;

export interface SideCount {
  used: number;
  total: number;
  direct: number;
  indirect: number;
}
export interface SideGroup extends SideCount {
  key: string;
  path: string;
  label: string;
}
export interface SideCollection extends SideCount {
  collection: VarCollection;
  groups: SideGroup[];
}

/** 행 상태 — 사용 판정이 없으면 'none'. */
export function rowState(id: string, direct: ReadonlyMap<string, number> | null, indirect: ReadonlySet<string>): RowState {
  if (!direct) return 'none';
  if ((direct.get(id) ?? 0) > 0) return 'direct';
  if (indirect.has(id)) return 'indirect';
  return 'unused';
}

function countOf(vars: readonly VarRow[], direct: ReadonlyMap<string, number> | null, indirect: ReadonlySet<string>): SideCount {
  let d = 0;
  let i = 0;
  if (direct) for (const v of vars) {
    const s = rowState(v.id, direct, indirect);
    if (s === 'direct') d++;
    else if (s === 'indirect') i++;
  }
  return { used: d + i, total: vars.length, direct: d, indirect: i };
}

/** 사이드바 컬렉션·그룹 — 계층 순서, 그룹은 피그마(변수) 순서의 첫 등장 순. */
export function sidebarCollections(
  cols: readonly VarCollection[],
  vars: readonly VarRow[],
  direct: ReadonlyMap<string, number> | null,
  indirect: ReadonlySet<string>,
): SideCollection[] {
  return orderCollections(cols).map((c) => {
    const cv = vars.filter((v) => v.collectionId === c.id);
    const byKey = new Map<string, VarRow[]>();
    for (const v of cv) {
      const k = groupKey(c.id, v.name);
      const arr = byKey.get(k);
      if (arr) arr.push(v);
      else byKey.set(k, [v]);
    }
    const groups: SideGroup[] = [...byKey.entries()].map(([key, gv]) => {
      const path = groupPath(gv[0].name);
      return { key, path, label: path || NO_GROUP, ...countOf(gv, direct, indirect) };
    });
    return { collection: c, groups, ...countOf(cv, direct, indirect) };
  });
}

/** ★ Inspect 숫자 — 쓰는 로컬 변수 수(라이브러리 제외). */
export function inspectCount(vars: readonly VarRow[], direct: ReadonlyMap<string, number> | null, indirect: ReadonlySet<string>): number {
  return countOf(vars, direct, indirect).used;
}

export type RightEntry = { kind: 'path'; label: string; collectionId: string } | { kind: 'row'; v: VarRow; state: RowState };



/** 고른 항목이 사라졌으면 대체 항목(§4.4). 그룹 → 같은 컬렉션 → 처음 규칙. */
export function validSideSel(
  sel: SideSel,
  cols: readonly VarCollection[],
  vars: readonly VarRow[],
  hasLib: boolean,
  hasDeleted: boolean,
  initial: () => SideSel,
): SideSel {
  if (sel.kind === 'inspect') return sel;
  if (sel.kind === 'col') return cols.some((c) => c.id === sel.id) ? sel : initial();
  if (sel.kind === 'grp') {
    if (vars.some((v) => groupKey(v.collectionId, v.name) === sel.key)) return sel;
    const colId = sel.key.slice(0, sel.key.indexOf('|'));
    return cols.some((c) => c.id === colId) ? { kind: 'col', id: colId } : initial();
  }
  if (sel.kind === 'lib') return hasLib ? sel : initial();
  return hasDeleted ? sel : initial();
}

/* ============================================================
   변수 고치기(PR 3.5, §4.4 고치기) — 이름 검사 · 바뀌는 것 줄 재료 · 별칭 후보 · 값으로 적기 · 입력 검사
   ============================================================ */

/** UI → 플러그인 고친 값(UPDATE_VARIABLE). hex는 #RRGGBB, alpha는 0–1. */
export type EditValue =
  | { kind: 'color'; hex: string; alpha: number }
  | { kind: 'number'; value: number }
  | { kind: 'string'; text: string }
  | { kind: 'bool'; value: boolean }
  | { kind: 'alias'; targetId: string };

/** 이름 정리 — 앞뒤 공백과 토막마다 앞뒤 공백을 뗀다(`color/ text` → `color/text`). */
export function normalizeVarName(name: string): string {
  return name.trim().split('/').map((s) => s.trim()).join('/');
}

export type NameError = 'emptySegment' | 'duplicate';
/**
 * 이름 칸 검사(정리한 이름으로). 비었거나 "/" 사이가 빔 → emptySegment.
 * 같은 컬렉션에 같은 이름(대소문자까지 같을 때)인 다른 변수 → duplicate.
 */
export function nameError(name: string, self: Pick<VarRow, 'id' | 'collectionId'>, vars: readonly Pick<VarRow, 'id' | 'name' | 'collectionId'>[]): NameError | null {
  const n = normalizeVarName(name);
  if (!n || n.split('/').some((s) => !s)) return 'emptySegment';
  if (vars.some((v) => v.id !== self.id && v.collectionId === self.collectionId && v.name === n)) return 'duplicate';
  return null;
}

/** 그룹 표시 이름 — 마지막 "/" 앞 경로, 없으면 "(그룹 없음)". */
export const groupLabel = (name: string): string => groupPath(name) || NO_GROUP;

/** 같은 컬렉션의 다른 변수 중 그룹 g(경로)에 드는 것이 있나 — 이름이 `{g}/`로 시작(그룹 없음이면 "/"가 없는 이름). */
function groupHasOthers(g: string, self: Pick<VarRow, 'id' | 'collectionId'>, vars: readonly Pick<VarRow, 'id' | 'name' | 'collectionId'>[]): boolean {
  return vars.some((v) => v.id !== self.id && v.collectionId === self.collectionId && (g ? v.name.startsWith(`${g}/`) : !v.name.includes('/')));
}

export interface GroupMove {
  from: string;
  to: string;
  /** 새 그룹에 다른 변수가 없다 → "(새 그룹)". */
  newGroup: boolean;
  /** 이전 그룹에 다른 변수가 없다 → "· {이전} 그룹은 비어서 사라져요". */
  emptied: boolean;
}
/** 바뀌는 것 줄 — 그룹 이동(그룹이 바뀔 때만, 아니면 null). 이름은 정리한 것으로 본다. */
export function groupMove(oldName: string, newName: string, self: Pick<VarRow, 'id' | 'collectionId'>, vars: readonly Pick<VarRow, 'id' | 'name' | 'collectionId'>[]): GroupMove | null {
  const from = groupPath(oldName);
  const to = groupPath(normalizeVarName(newName));
  if (from === to) return null;
  return { from: from || NO_GROUP, to: to || NO_GROUP, newGroup: !groupHasOthers(to, self, vars), emptied: !groupHasOthers(from, self, vars) };
}

export interface CssRename {
  from: string;
  to: string;
  /** 같은 CSS 이름이 되는 다른 로컬 변수(모든 컬렉션)의 이름 — 경고만. */
  clash?: string;
}
/** 바뀌는 것 줄 — CSS 이름(코드 내보내기와 같은 규칙)이 다를 때만. cssName은 exporters.cssVarName. */
export function cssRename(oldName: string, newName: string, selfId: string, vars: readonly Pick<VarRow, 'id' | 'name'>[], cssName: (n: string) => string): CssRename | null {
  const from = cssName(oldName);
  const to = cssName(normalizeVarName(newName));
  if (from === to) return null;
  const other = vars.find((v) => v.id !== selfId && cssName(v.name) === to);
  return other ? { from, to, clash: other.name } : { from, to };
}

/** 칸 비교 열쇠 — 같은 값이면 같은 문자열. 색은 대문자 hex + 투명도(0–255 정수), 숫자는 읽은 수, 별칭은 대상 id. */
export function cellKey(c: VarCell | EditValue | undefined | null): string {
  if (!c) return '';
  switch (c.kind) {
    case 'color': return `c:${c.hex.toUpperCase()}:${Math.round((c.alpha ?? 1) * 255)}`;
    case 'number': return `n:${Number('value' in c ? c.value : c.text)}`;
    case 'string': return `s:${c.text}`;
    case 'bool': return `b:${'value' in c ? String(c.value) : c.text}`;
    case 'alias': return `a:${'targetId' in c ? c.targetId : c.aliasId}`;
  }
}
/** 같은 값인가(변수 표 칸끼리, 또는 표 칸과 고친 값). 별칭은 대상 id만 본다(대상 이름이 바뀐 것은 이 변수의 변경이 아니다). */
export const sameCell = (a: VarCell | EditValue | undefined | null, b: VarCell | EditValue | undefined | null): boolean => cellKey(a) === cellKey(b);

/** 색 칸 글자 — 불투명이면 #RRGGBB, 투명도가 있으면 #RRGGBBAA. */
export function colorText(hex: string, alpha = 1): string {
  const a = Math.round(alpha * 255);
  return a >= 255 ? hex.toUpperCase() : `${hex.toUpperCase()}${a.toString(16).padStart(2, '0').toUpperCase()}`;
}
/** 색 입력 — #RRGGBB(불투명) 또는 #RRGGBBAA. 앞 "#"는 없어도 된다. 틀리면 null. */
export function parseColorInput(s: string): { hex: string; alpha: number } | null {
  const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s.trim());
  if (!m) return null;
  return { hex: `#${m[1].toUpperCase()}`, alpha: m[2] ? Math.round((parseInt(m[2], 16) / 255) * 1e6) / 1e6 : 1 };
}
/** 숫자 입력 — 빈 칸·숫자가 아님 → null. */
export function parseNumberInput(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
/** 표 칸 → 칸에 보일 글자(값일 때). */
export function cellInputText(c: VarCell | undefined): string {
  if (!c || c.kind === 'alias') return '';
  if (c.kind === 'color') return colorText(c.hex, c.alpha);
  return c.text;
}

/**
 * 값으로 적기 · 견본 색(§4.4 고치기) — 그 모드 줄의 칸에서 시작해, 별칭 대상은 **대상 컬렉션의 기본 모드** 값을 본다.
 * 로컬 별칭만 최대 5단계. 따라갈 수 없으면(라이브러리 · 삭제된 대상 · 더 깊음) null.
 */
export function resolveEditValue(cell: VarCell | undefined, cols: readonly VarCollection[], vars: readonly VarRow[], maxDepth = 5): Exclude<VarCell, { kind: 'alias' }> | null {
  let c = cell;
  for (let d = 0; c && c.kind === 'alias'; d++) {
    if (d >= maxDepth) return null;
    const id = c.aliasId;
    const t = vars.find((v) => v.id === id);
    if (!t) return null;
    const col = cols.find((x) => x.id === t.collectionId);
    c = t.values[col?.defaultModeId ?? col?.modes[0]?.modeId ?? ''];
  }
  return c ?? null;
}

/** 변수 v의 별칭을 어느 모드든 따라가면 target에 닿는가(순환 판정). */
function reaches(fromId: string, targetId: string, vars: readonly VarRow[]): boolean {
  const byId = new Map(vars.map((v) => [v.id, v]));
  const seen = new Set<string>();
  const stack = [fromId];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === targetId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    const v = byId.get(id);
    if (!v) continue;
    for (const c of Object.values(v.values)) if (c.kind === 'alias') stack.push(c.aliasId);
  }
  return false;
}

export interface AliasCandidateGroup {
  collection: VarCollection;
  /** 경로 머리("G Global › gray"). */
  label: string;
  /** 경로만(V-F3 VF-D25 — 고르개 머리 글). 이름에 "/"가 없는 묶음은 빈 글(머리는 컬렉션 이름). */
  path: string;
  rows: VarRow[];
}
export interface AliasCandidates {
  /** Global(1) — 모든 로컬 컬렉션에서, Global 먼저(VF-D15 — 안내 줄 없음). */
  global: boolean;
  groups: AliasCandidateGroup[];
}
/**
 * 별칭 후보(§4.4 고치기) — 같은 타입의 로컬 변수만, 자기 자신과 순환이 생기는 변수는 뺀다.
 * 계층 규칙 없음(2026-11-30 VF-D29 — 고치기에서만. 연결 · 만들기는 계층 규칙 그대로): 모든 로컬 컬렉션.
 * 순서: 낮은 계층 → 자기 컬렉션 → 같은 계층의 다른 컬렉션 → 나머지, 묶음 안은 사이드바 순서(계층 순서 → 그룹 첫 등장 → 피그마 순서). query는 전체 경로에 들어 있으면 맞음(대소문자 무시).
 */
export function aliasCandidates(self: VarRow, cols: readonly VarCollection[], vars: readonly VarRow[], query = ''): AliasCandidates {
  const own = cols.find((c) => c.id === self.collectionId);
  const tier = own?.tier ?? 0;
  const groups: AliasCandidateGroup[] = [];
  for (const side of sidebarCollections(cols, vars, null, new Set())) {
    const badge = tierBadge(side.collection);
    for (const g of side.groups) {
      const rows = vars.filter((v) =>
        v.collectionId === side.collection.id && groupKey(v.collectionId, v.name) === g.key &&
        v.id !== self.id && v.type === self.type && matchesQuery(v.name, query) && !reaches(v.id, self.id, vars));
      if (rows.length) groups.push({ collection: side.collection, label: `${badge} ${side.collection.name} › ${g.label}`, path: g.path, rows });
    }
  }
  // 순서(VF-D29) — 낮은 계층 → 자기 컬렉션 → 같은 계층의 다른 컬렉션 → 나머지. 안정 정렬이라 묶음 안은 사이드바 순서.
  const rank = (g: AliasCandidateGroup): number => {
    const t = g.collection.tier;
    if (tier > 0 && t >= 1 && t < tier) return 0;
    if (g.collection.id === self.collectionId) return 1;
    if (tier > 0 && t === tier) return 2;
    return 3;
  };
  groups.sort((a, b) => rank(a) - rank(b));
  return { global: tier === 1, groups };
}

/* ---------- 변수 탭 오른쪽 목록(IA v4 §4.6) ---------- */
export interface PaletteGroup {
  /** 접기 기억 키 — `{collectionId}|{경로}`. */
  key: string;
  /** 머리 글 — 경로(검색 중이면 "{배지} {컬렉션} › {경로}"). 경로가 없으면 빈 글. */
  label: string;
  collectionId: string;
  /** 머리가 있나 — "/"가 없는 변수 묶음은 머리 없이 맨 위(검색 중에는 컬렉션 머리로 보인다). */
  head: boolean;
  kind: VarKind;
  rows: VarRow[];
}
/**
 * B.41 VO-D1(V-F1 뒤 — ia-v4 §4.6 Global 계층 컬렉션 "순서 — V-F1 뒤 적용 범위"): Global(tier 1) 한 그룹의 줄 순서.
 * FLOAT가 아닌 줄은 제자리, FLOAT 줄이 있던 자리끼리만 기본 모드 값(defaultModeId — 없으면 첫 모드)으로 채운다:
 * 유한한 숫자(작은 순) → 그 밖(값 없음 · 숫자로 읽히지 않음) → 별칭. 각 묶음 안은 들어온(피그마) 순서. 다른 계층은 그대로.
 */
export function floatOrder<T extends Pick<VarRow, 'type' | 'values'>>(rows: readonly T[], col: Pick<VarCollection, 'tier' | 'defaultModeId' | 'modes'> | undefined): T[] {
  if (!col || col.tier !== 1) return [...rows];
  const mode = col.defaultModeId ?? col.modes[0]?.modeId ?? '';
  const slots: number[] = [];
  const nums: { v: T; n: number }[] = [];
  const other: T[] = [];
  const alias: T[] = [];
  rows.forEach((v, i) => {
    if (v.type !== 'FLOAT') return;
    slots.push(i);
    const c = v.values[mode];
    if (c?.kind === 'alias') { alias.push(v); return; }
    const n = c?.kind === 'number' ? Number(c.text) : NaN;
    if (Number.isFinite(n)) nums.push({ v, n }); else other.push(v);
  });
  if (!slots.length) return [...rows];
  nums.sort((a, b) => a.n - b.n); // 안정 정렬 — 같은 값은 피그마 순서
  const order = [...nums.map((x) => x.v), ...other, ...alias];
  const out = [...rows];
  slots.forEach((at, k) => { out[at] = order[k]; });
  return out;
}

/**
 * 오른쪽 목록 그룹(§4.6) — colId 하나(검색이면 모든 로컬 컬렉션, 사이드바 순서).
 * 그룹 = 이름의 마지막 "/" 앞 경로. 그룹 순서는 종류 순서(그룹 첫 변수의 종류), 같은 종류 안은 피그마 순서(첫 등장). "/" 없는 변수는 맨 위.
 */
export function paletteGroups(cols: readonly VarCollection[], vars: readonly VarRow[], colId: string | null, query = ''): PaletteGroup[] {
  const q = query.trim();
  const order = q ? sidebarCollections(cols, vars, null, new Set()).map((s) => s.collection) : cols.filter((c) => c.id === colId);
  const out: PaletteGroup[] = [];
  for (const col of order) {
    const rows = vars.filter((v) => v.collectionId === col.id && (!q || matchesQuery(v.name, q)));
    const byPath = new Map<string, VarRow[]>();
    for (const v of rows) {
      const i = v.name.lastIndexOf('/');
      const path = i < 0 ? '' : v.name.slice(0, i);
      const arr = byPath.get(path);
      if (arr) arr.push(v); else byPath.set(path, [v]);
    }
    const groups = [...byPath.entries()].map(([path, rs], idx) => ({ path, rs, idx, kind: varKind(rs[0]) }));
    groups.sort((a, b) => {
      if ((a.path === '') !== (b.path === '')) return a.path === '' ? -1 : 1;
      const k = VAR_KIND_ORDER.indexOf(a.kind) - VAR_KIND_ORDER.indexOf(b.kind);
      return k || a.idx - b.idx;
    });
    const badge = tierBadge(col);
    for (const g of groups) {
      const label = q ? `${badge} ${col.name}${g.path ? ` › ${g.path}` : ''}` : g.path;
      out.push({ key: `${col.id}|${g.path}`, label, collectionId: col.id, head: q ? true : g.path !== '', kind: g.kind, rows: floatOrder(g.rs, col) });
    }
  }
  return out;
}

/** 변수 탭 오른쪽 목록의 단(V-D6 — §4.6 "그룹 — 경로 마디마다 머리"). */
export interface PaletteNode {
  /** 접기 기억 키 — `{collectionId}|{그 단까지의 경로}`. 머리 없는 맨 위는 `{collectionId}|`. */
  key: string;
  /** 머리 글 — 마디 하나(V-P8). 머리 없는 맨 위는 빈 글. */
  label: string;
  /** 그 단까지의 경로 전체(툴팁 — V-P8). */
  path: string;
  collectionId: string;
  /** 단(1부터). 머리 없는 맨 위는 0. */
  depth: number;
  /** 윗단 머리 키들(바깥 → 안). */
  ancestors: string[];
  /** 그 경로에 바로 든 변수(피그마 순서 — Global이면 FLOAT 줄만 floatOrder, B.41). */
  rows: VarRow[];
  /** 아래 단(V-P7 순서). */
  children: PaletteNode[];
  /** 이 단이 든 나무(단 1 그룹)에 안쪽 단이 있나 — 있으면 나무의 모든 단에 세로 막대. */
  bar: boolean;
}
/**
 * 경로 마디 나무(V-D6 — 검색이 아닐 때). 컬렉션 colId 하나.
 * 단 안 순서 = 바로 든 변수 → 아래 단(종류 순서 — 그 단 아래 피그마 순서 첫 변수의 종류, 같으면 그 첫 변수 순서).
 * 맨 위 = "/" 없는 변수(머리 없음, depth 0) → 단 1. 아래 단이 하나뿐이어도 합치지 않음 · 깊이 제한 없음.
 */
export function paletteTree(cols: readonly VarCollection[], vars: readonly VarRow[], colId: string | null): PaletteNode[] {
  const col = cols.find((c) => c.id === colId);
  if (!col) return [];
  type Work = PaletteNode & { first: number; firstKind: VarKind; kids: Map<string, Work> };
  const mk = (path: string, label: string, depth: number, ancestors: string[], first: number, firstKind: VarKind): Work =>
    ({ key: `${col.id}|${path}`, label, path, collectionId: col.id, depth, ancestors, rows: [], children: [], bar: false, first, firstKind, kids: new Map() });
  let top: Work | null = null;
  const roots = new Map<string, Work>();
  vars.forEach((v, idx) => {
    if (v.collectionId !== col.id) return;
    const cut = v.name.lastIndexOf('/');
    const path = cut < 0 ? '' : v.name.slice(0, cut);
    const kind = varKind(v);
    if (!path) { (top ??= mk('', '', 0, [], idx, kind)).rows.push(v); return; }
    const segs = path.split('/');
    let level = roots;
    let node: Work | null = null;
    const anc: string[] = [];
    for (let i = 0; i < segs.length; i++) {
      const p = segs.slice(0, i + 1).join('/');
      let n = level.get(segs[i]);
      if (!n) { n = mk(p, segs[i], i + 1, [...anc], idx, kind); level.set(segs[i], n); }
      anc.push(n.key);
      node = n;
      level = n.kids;
    }
    node!.rows.push(v);
  });
  const sortKids = (m: Map<string, Work>): Work[] => [...m.values()].sort((a, b) =>
    (VAR_KIND_ORDER.indexOf(a.firstKind) - VAR_KIND_ORDER.indexOf(b.firstKind)) || a.first - b.first);
  const finish = (n: Work, bar: boolean): PaletteNode => {
    const children = sortKids(n.kids).map((k) => finish(k, bar));
    return { key: n.key, label: n.label, path: n.path, collectionId: n.collectionId, depth: n.depth, ancestors: n.ancestors, rows: floatOrder(n.rows, col), children, bar };
  };
  const out: PaletteNode[] = [];
  if (top) out.push(finish(top, false));
  for (const r of sortKids(roots)) out.push(finish(r, r.kids.size > 0));
  return out;
}
/** 나무를 미리 순서(머리 → 바로 든 변수 → 아래 단)로 편 목록. */
export function flattenPaletteTree(nodes: readonly PaletteNode[]): PaletteNode[] {
  const out: PaletteNode[] = [];
  const walk = (n: PaletteNode): void => { out.push(n); n.children.forEach(walk); };
  nodes.forEach(walk);
  return out;
}
/** 그 변수의 윗단 머리 키들(바깥 → 안 — 마지막이 바로 담은 머리). "/" 없는 변수는 빈 배열. */
export function varAncestorKeys(v: Pick<VarRow, 'collectionId' | 'name'>): string[] {
  const cut = v.name.lastIndexOf('/');
  if (cut <= 0) return [];
  const segs = v.name.slice(0, cut).split('/');
  return segs.map((_, i) => `${v.collectionId}|${segs.slice(0, i + 1).join('/')}`);
}

/* ---------- 변수 탭 표(V-F1 — IA v4 §4.6 "변수 탭 표 — V-F1") ---------- */

/** 그룹 거름(VF-D3) — 이름의 그룹 경로가 g와 같거나 마디 단위로 g 아래인가(`color/bg`는 `color/bgx`를 들이지 않음). g 없음 = 모든 변수. */
export function inGroup(name: string, g: string | null): boolean {
  if (!g) return true;
  const p = groupPath(name);
  return p === g || p.startsWith(g + '/');
}

/** 표 열 폭(VF-D2d) — 모드 1개: 이름 W × 0.45 · 값 나머지. 2개 이상: 이름 112 · 값 (W − 112) ÷ n, 최소 88(넘치면 가로 스크롤).
 * nameW(V-F2 VF-D21 — 사용자가 끈 이름 열 폭)가 있으면 이름 = nameW를 [80, W − 88]로 당긴 값, 값 = 나머지 ÷ n(최소 88). */
export const TABLE_NAME_W = 112;
export const TABLE_VAL_MIN = 88;
export const TABLE_NAME_MIN = 80;
export function tableColWidths(w: number, modes: number, nameW?: number | null): { name: number; val: number; scroll: boolean } {
  const n = Math.max(1, modes);
  const name = nameW != null ? clampNameW(nameW, w) : n === 1 ? Math.round(w * 0.45) : TABLE_NAME_W;
  const fit = (w - name) / n;
  return fit >= TABLE_VAL_MIN ? { name, val: fit, scroll: false } : { name, val: TABLE_VAL_MIN, scroll: true };
}
/** 이름 열 끌기 범위(VF-D21) — 최소 80, 최대 목록 폭 − 88(값 열 하나는 보이게). */
export function clampNameW(nameW: number, w: number): number {
  return Math.round(Math.max(TABLE_NAME_MIN, Math.min(nameW, w - TABLE_VAL_MIN)));
}

/**
 * 따라가기 모드(§4.6 V-F1 "값 칸 — 따라가기 모드") — 컬렉션 startColId · 모드 modeId 칸의 별칭을 최대 8단계 따라간 값.
 * 대상이 같은 컬렉션이면 modeId, 다른 로컬 컬렉션이면 이름이 같은 모드 → 없으면 기본 모드. 라이브러리 대상은 그 기본 값(libVars).
 * 따라갈 수 없으면(삭제된 대상 · 없는 라이브러리 변수 · 8단계 넘음) null.
 */
export function resolveForMode(cell: VarCell | undefined, startColId: string, modeId: string, cols: readonly VarCollection[], vars: readonly VarRow[], libVars: readonly Pick<LibraryVar, 'id' | 'value'>[], maxDepth = 8): Exclude<VarCell, { kind: 'alias' }> | null {
  const modeName = cols.find((c) => c.id === startColId)?.modes.find((m) => m.modeId === modeId)?.name;
  let c = cell;
  for (let i = 0; i < maxDepth && c; i++) {
    if (c.kind !== 'alias') return c;
    const id = c.aliasId;
    const local = vars.find((v) => v.id === id);
    if (local) {
      const col = cols.find((x) => x.id === local.collectionId);
      let m: string | undefined;
      if (local.collectionId === startColId) m = modeId;
      else m = (modeName != null ? col?.modes.find((x) => x.name === modeName)?.modeId : undefined) ?? col?.defaultModeId ?? col?.modes[0]?.modeId;
      c = local.values[m ?? ''];
      continue;
    }
    c = libVars.find((l) => l.id === id)?.value;
  }
  return c && c.kind !== 'alias' ? c : null;
}

/**
 * 보낸 값 → 표 칸(§4.6 V-F1 "성공 = 받아 둔 표를 고쳐 바로 끝냄") — code.ts tableCell과 같은 반올림이라 Figma가 다시 읽은 칸과 cellKey가 같다.
 * 숫자는 Math.fround(Figma FLOAT는 32비트) 뒤 소수 셋째 자리, 색 hex 소문자 · 투명도 1/255(1이면 뺌), 별칭 이름은 로컬 vars에서.
 */
export function editToCell(ev: EditValue, vars: readonly Pick<VarRow, 'id' | 'name'>[]): VarCell {
  switch (ev.kind) {
    case 'color': {
      const a = Math.round(ev.alpha * 255) / 255;
      const hex = ev.hex.toLowerCase();
      return a < 1 ? { kind: 'color', hex, alpha: a } : { kind: 'color', hex };
    }
    case 'number': return { kind: 'number', text: String(Math.round(Math.fround(ev.value) * 1000) / 1000) };
    case 'string': return { kind: 'string', text: ev.text };
    case 'bool': return { kind: 'bool', text: ev.value ? 'true' : 'false' };
    case 'alias': {
      const t = vars.find((v) => v.id === ev.targetId);
      return { kind: 'alias', aliasId: ev.targetId, aliasName: t ? t.name : ev.targetId };
    }
  }
}

/** 표 칸의 직접 값 글(VF-D2d) — 색은 "#" 없이 대문자(+ " {p}%"), 숫자 소수 둘째 자리, 그 밖은 글 그대로. 칸 없음 "—". */
export function tableValueText(c: VarCell | null | undefined): string {
  if (!c) return '—';
  if (c.kind === 'alias') return lastTwo(c.aliasName);
  return varValueText(c).replace(/^#/, '');
}

/* ---------- 색 고르개(V-F1 VF-D11 — §4.6 "색 고르개") ---------- */
/** "#RRGGBB" → HSV(h 0–360, s · v 0–100) — **소수 그대로**(반올림은 표시에만 — 왕복해도 RGB가 바뀌지 않게, §4.6 V-F1 "창 상태"). */
export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s: max ? (d / max) * 100 : 0, v: max * 100 };
}
/** HSV(h 0–360, s · v 0–100) → "#RRGGBB"(대문자). */
export function hsvToHex(h: number, s: number, v: number): string {
  const S = s / 100, V = v / 100;
  const f = (k: number): number => { const x = (k + h / 60) % 6; return V - V * S * Math.max(0, Math.min(x, 4 - x, 1)); };
  const to = (x: number): string => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${to(f(5))}${to(f(3))}${to(f(1))}`.toUpperCase();
}
/** Hex 칸 입력 — "#" 선택, 6자리 · 3자리 단축 → { hex }, 8자리 → { hex: 앞 6자리, alpha: 뒤 2자리를 반올림한 % }. 아니면 null. */
export function parseHexInput(s: string): { hex: string; alpha?: number } | null {
  const t = s.trim().replace(/^#/, '');
  if (/^[0-9a-f]{8}$/i.test(t)) return { hex: `#${t.slice(0, 6).toUpperCase()}`, alpha: Math.round((parseInt(t.slice(6), 16) / 255) * 100) };
  if (/^[0-9a-f]{6}$/i.test(t)) return { hex: `#${t.toUpperCase()}` };
  if (/^[0-9a-f]{3}$/i.test(t)) return { hex: `#${t.split('').map((c) => c + c).join('').toUpperCase()}` };
  return null;
}
