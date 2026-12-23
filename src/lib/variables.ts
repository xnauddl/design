/* ============================================================
   variables.ts — 3계층 변수 생성/갱신 (Global · Semantic · Component)
   불변식: Global만 리터럴, Semantic/Component는 별칭만. upsert로 재실행 안전.
   성능: 로컬 변수를 1회만 페치해 인덱스(Map)로 O(1) upsert.
   ============================================================ */
import { t } from './i18n';
import { perfLog } from './perf'; // B.149 측정판
import { scopesOf, setScopes } from './hiddenScopes'; // S-3b Global 패널 숨김(ia-v4 §2.9b)
import { explainError } from './errors';
import {
  DraftToken,
  PxConversion,
  ResolvedType,
  ScopeName,
  hexToRgb,
  rgbToHex,
  colorKey,
  alphaPct,
  numberTokenName,
  pxConversions,
  resolvedTypeForToken,
  scopesForSources,
  scopesForType,
  scopeForSemanticRole,
  toPx,
  unitDescription,
} from './tokens';
import { paletteFamilyOf } from './palette';
import { resolveGlobalNames, type FileGlobal, type GlobalNameReq, type GlobalNameResult } from './colorName'; // Global 이름 · 덮지 않음(§2.12 12.11)
import { AUTO_NAME_KEY, AUTO_ROLE_KEY, TEXT_STEP_KEY, assignNames, autoNameKept, brandHueOf, brandPickOf, byLegacyOrder, colorRoleBases, colorRoleRef, colorSlotKey, familyRe, legacyStatusGroup, nameKindOf, statusBaseUse, statusOf, valueKey, type BgKind } from './usageRoles'; // 쓰임 역할(§2.12 12.10)
import { collectionTiers, ensureOwnedCollection, ownedCollection, ownedIds, pluginGlobalNames } from './collectionRoles'; // 플러그인 컬렉션 · 내용으로 판단한 계층(§2.13)
import { TextSample, TextStyleSpec, ExistingTextStyle, isIntegerSize, tsSig } from './textStyles';
import { dsRoleOwner, mergeScopes, readVarInfos } from './bind'; // UI 역할 조상 탐색(docs/text-style-krds.md §3.2-1) · 변수 읽기(같은 값 판정의 입력)
import { tokenGroups } from './selCards';
import { aliasCovers, tokenReuse, valueKeyOf, type PlaceInfo } from './sameValue'; // 만들기의 재사용 · Semantic 수(ia-v4 §2.9 S2-P8)
import { MANUAL_KEY, duplicateName } from './varKind'; // 직접 만든 변수(IA v4 §4.9)
import type { EditValue } from './varTable';
import type { TextStyleSkipReason, TextStyleApplySkipReason, TokenState, RoleRow } from '../shared/messages';

export const GLOBAL = 'Global';
export const SEMANTIC = 'Semantic';
export const COMPONENT = 'Component';

/** 직접 만든 변수(새 변수 · 복제, IA v4 §4.9)인가 — 자동 쓰기가 덮어쓰거나 지우지 않는다. */
export function isManualVar(v: Variable): boolean {
  try {
    const fn = (v as unknown as { getPluginData?: (k: string) => string }).getPluginData;
    return typeof fn === 'function' && fn.call(v, MANUAL_KEY) === '1';
  } catch {
    return false;
  }
}

/* ---------- 변수 인덱스(이름+컬렉션 → 변수) ---------- */
type VarIndex = Map<string, Variable>;
/* 복합 키 구분자는 변수 이름에 절대 없는 NUL. 소스에는 반드시 이스케이프(\u0000)로 적는다 —
   raw NUL을 넣으면 git이 이 파일을 바이너리로 판정해 diff가 `Bin … bytes`로만 찍히고
   변경 내역을 리뷰할 수 없게 된다. */
const vkey = (collectionId: string, name: string) => `${collectionId}\u0000${name}`;

async function buildVarIndex(): Promise<VarIndex> {
  const idx: VarIndex = new Map();
  for (const v of await figma.variables.getLocalVariablesAsync()) {
    idx.set(vkey(v.variableCollectionId, v.name), v);
  }
  return idx;
}

interface Upsert {
  variable: Variable;
  created: boolean;
}

/** 이름+컬렉션으로 조회(타입 무관) → 없으면 생성. 인덱스를 갱신해 같은 실행 내 멱등 보장. */
function upsertVariable(name: string, collection: VariableCollection, type: ResolvedType, idx: VarIndex): Upsert {
  const k = vkey(collection.id, name);
  const existing = idx.get(k);
  if (existing) return { variable: existing, created: false };
  const variable = figma.variables.createVariable(name, collection, type);
  idx.set(k, variable);
  return { variable, created: true };
}

/* ---------- 사용자 Global 재사용(§2.13 13.6) ---------- */
export const REUSE_MAP_KEY = 'dsl.reuseMap';

/** 토큰의 Global 리터럴 — 비교 · 쓰기가 같은 값을 쓴다(setGlobalLiteral과 같은 환산). */
function literalOf(t: DraftToken, type: ResolvedType, base: number): string | number {
  if (type === 'COLOR') return colorKey(String(t.value), t.alpha); // 색 값 키(hex + 투명도)
  if (type === 'STRING') return String(t.value);
  return t.unit && t.unit !== 'px' && typeof t.value === 'number' ? toPx(t.value, t.unit, { base, fontSize: t.fontSize ?? base }) : Number(t.value);
}

/** 변수의 기본 모드 직접 값(별칭이면 undefined). */
function directValue(v: Variable, modeOf: Map<string, string>): VariableValue | undefined {
  const raw = v.valuesByMode[modeOf.get(v.variableCollectionId) ?? ''];
  if (raw == null || (typeof raw === 'object' && (raw as VariableAlias).type === 'VARIABLE_ALIAS')) return undefined;
  return raw;
}

function sameLiteral(raw: VariableValue | undefined, lit: string | number, type: ResolvedType): boolean {
  if (raw == null) return false;
  if (type === 'COLOR') {
    if (typeof raw !== 'object' || !('r' in raw)) return false;
    return colorKey(rgbToHex(raw as RGB), (raw as RGBA).a) === lit; // hex · 투명도(소수 둘째 자리) 모두 같아야
  }
  if (type === 'STRING') return typeof raw === 'string' && raw === lit;
  return typeof raw === 'number' && Math.round(raw * 100) === Math.round(Number(lit) * 100);
}

/** 값으로 찾은 재사용 하나(ia-v4 §2.9 S2-P8 ①). */
interface ReusePick {
  /** 첫 빈 묶음에서 고른 변수("있는 변수" 줄의 이름 칩). */
  variable: Variable;
  /** 그 변수가 닿는 원시값 변수 id — 쓰임 역할의 별칭 대상(`globalOf`). */
  rawId: string;
  /** 용도 예외로 고른 플러그인 Global(직접 만든 변수 포함 — SC-D38) — 실행 때 토큰의 용도를 합친다. */
  adds: Variable[];
}

/**
 * 쓰임 목록이 있는 토큰(값)마다 **값으로** 다시 쓸 변수를 찾는다(ia-v4 §2.9 S2-P8 ① — `sameValue.ts` `tokenReuse`).
 * 빈 자리가 있는 용도 묶음(`freeBy`의 키)마다 후보를 고르고, 모든 묶음에 후보가 있으면 재사용이다(사용자 변수 · 플러그인 Global · 별칭 모두 —
 * 이름이 바뀐 플러그인 Global도 값이 같으면 다시 쓴다). 빈 묶음이 0개인 토큰과 쓰임이 없는 토큰(글자 · 팔레트 · 텍스트 스타일)은 고르지 않는다.
 * 같은 이름의 토큰이 여럿이면(채움색 · 그림자색) 묶음을 모아 한 번 판정한다.
 */
async function pickReusable(tokens: readonly DraftToken[], base: number, brandPick?: string, excludeImported = false): Promise<Map<string, ReusePick>> {
  const out = new Map<string, ReusePick>();
  const withUses = tokens.filter((t) => t.uses?.length);
  if (!withUses.length) return out;
  const read = await readVarInfos();
  // 무료 — 가져온 Semantic(`dsl.imported`)은 재사용 후보가 아니다(docs/json-import.md §5 ② — 연결 후보와 같게)
  const infos = read.infos.filter((i) => i.key != null && !(excludeImported && i.imported));
  // 색 밝기 이름 — 지을 역할 이름(`createUsageRoles`)과 같은 결과로 플러그인 역할의 가족을 본다(연결 찾기의 자리 쓰임 이름과 같다, SC-D41)
  const { bases } = colorBasesOf(withUses, semanticIndex(await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getLocalVariablesAsync()).existing, brandPick);
  const byName = new Map<string, DraftToken[]>();
  for (const t of withUses) byName.set(t.name, [...(byName.get(t.name) ?? []), t]);
  for (const [name, list] of byName) {
    const places: PlaceInfo[] = [];
    for (const t of list) {
      const type = resolvedTypeForToken(t);
      const lit = literalOf(t, type, base);
      const key = type === 'FLOAT' ? valueKeyOf('num', Number(lit)) : String(lit);
      // 플러그인이 만든 역할은 그 쓰임 이름의 가족일 때만 후보 — 색은 밝기까지 정한 밑이름(`color/{쓰임}/{밝기}`), 숫자는 쓰임 이름.
      const family = (u: NonNullable<DraftToken['uses']>[number]): string => (u.name.startsWith('color/') ? bases.get(colorBaseKey(u.name, String(t.value), u.bg, t.alpha)) ?? `${u.name}/default` : u.name);
      const okFor = (f: string) => (n: string): boolean => familyRe(f, nameKindOf(f, key)).test(n);
      const tokenName = type === 'FLOAT' ? { tokenName: t.name } : {};
      const uses = t.uses ?? [];
      if (uses.some((u) => u.keys)) {
        // 쓰임 × 빈 자리가 있는 묶음마다 한 자리 — 연결 찾기가 자리마다 자기 쓰임 이름으로 고르는 것과 같은 단위(SC-D41)
        const seen = new Set<string>();
        for (const u of uses) {
          const f = family(u);
          for (const g of u.keys ?? []) {
            if (seen.has(`${f}\u0000${g}`)) continue;
            seen.add(`${f}\u0000${g}`);
            const lu = statusBaseUse(f); // 상태 기본 이름이면 옛 이름 꼴 역할도(ia-v3 12.13)
            places.push({ type, key, allowed: g.split('|'), roleOk: okFor(f), ...tokenName, ...(lu ? { legacyUse: lu } : {}) });
          }
        }
      } else {
        // 쓰임별 묶음을 모르는 옛 토큰 — 묶음마다 쓰임 가운데 하나라도 가족이면(`selCards.ts` tokenGroups — 연결 단계의 거름과 같은 키)
        const fams = uses.map(family);
        const roleOk = (n: string): boolean => fams.some((f) => okFor(f)(n));
        const lu = fams.map(statusBaseUse).find(Boolean);
        for (const g of tokenGroups(t)) places.push({ type, key, allowed: g.split('|'), roleOk, ...tokenName, ...(lu ? { legacyUse: lu } : {}) });
      }
    }
    const picks = tokenReuse(places, infos);
    if (!picks) continue;
    const first = read.byId.get(picks[0].variable.id);
    if (!first) continue;
    const adds = [...new Set(picks.filter((p) => p.scopeAdd).map((p) => read.byId.get(p.variable.id)).filter((v): v is Variable => !!v))];
    out.set(name, { variable: first, rawId: picks[0].variable.rawId ?? first.id, adds });
  }
  return out;
}

function readReuseMap(): Record<string, string> {
  try {
    const raw = (figma as unknown as { root?: { getPluginData?: (k: string) => string } }).root?.getPluginData?.(REUSE_MAP_KEY);
    const o = raw ? (JSON.parse(raw) as unknown) : {};
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeReuseMap(map: Record<string, string>): void {
  try {
    (figma as unknown as { root?: { setPluginData?: (k: string, v: string) => void } }).root?.setPluginData?.(REUSE_MAP_KEY, JSON.stringify(map));
  } catch {
    /* 못 남겨도 이번 만들기는 끝난다 — 역할 매핑 표가 그 이름을 못 찾을 뿐 */
  }
}

export interface CreateSummary {
  created: number;
  updated: number;
  /** 이미 있던 변수 가운데 값이 실제로 바뀐 수(실행만 — ia-v4 §4.11a "S-6b" 팔레트 결과 Toast). updated는 값이 같아도 센다. */
  changedCount: number;
  globals: number;
  semantics: number;
  /** base(px)로 px 환산되는 토큰들 — 미리보기가 base 반영 결과를 보여주는 데 쓴다. */
  conversions: PxConversion[];
  /** 토큰 이름 → 고른 Global id(재사용한 사용자 Global 또는 플러그인 Global) — 쓰임 역할이 별칭 대상으로 쓴다(13.6). */
  globalOf: Map<string, string>;
  /** 같은 이름의 직접 만든 변수가 값이 달라 만들지 않은 토큰 수(§4.9). 그 토큰을 가리킬 역할도 만들지 않는다. */
  skippedManual: number;
  /** 그 토큰 이름들 — 부르는 쪽이 쓰임 역할에서 뺀다. */
  skippedManualNames: Set<string>;
  /** 토큰별 상태(미리보기만, IA v4 §4.3 상태 태그) — new · update(같은 이름 있음) · reuse(있는 변수 씀 + 그 이름) · manual(값 다른 직접 만든 변수). */
  tokenStates?: Map<string, TokenState>;
  /** 쓰임 있는 토큰의 토큰 이름 → 최종 Global 이름(ia-v3 §2.12 12.11 — 파일과 견줘 바뀌었거나 재사용한 이름). */
  finalName: Map<string, string>;
}

/** 플러그인 Global의 이름 → 값 키 · hex(12.11 파일과 견주기). */
function fileGlobalsOf(col: VariableCollection | undefined, vars: readonly Variable[]): Map<string, FileGlobal> {
  const out = new Map<string, FileGlobal>();
  if (!col) return out;
  const mode = col.defaultModeId;
  for (const v of vars) {
    if (v.variableCollectionId !== col.id) continue;
    const raw = v.valuesByMode[mode];
    if (raw && typeof raw === 'object' && 'r' in raw) {
      const hex = rgbToHex(raw as RGB);
      out.set(v.name, { key: colorKey(hex, (raw as RGBA).a), hex });
    } else if (typeof raw === 'number') out.set(v.name, { key: valueKey(raw) });
    else if (typeof raw === 'string') out.set(v.name, { key: raw });
    else out.set(v.name, { key: null, hex: null }); // 별칭 · 못 읽음 → 차 있음
  }
  return out;
}

/** 쓰임 있는 토큰(사용자 Global 재사용 제외)의 최종 Global 이름(12.11) — createTokens · previewCreateTokens가 같이 쓴다. */
function resolveUsesNames(tokens: readonly DraftToken[], skip: ReadonlyMap<string, unknown>, base: number, file: ReadonlyMap<string, FileGlobal>): Map<string, GlobalNameResult> {
  const reqs: GlobalNameReq[] = [];
  for (const t of tokens) {
    if (!t.uses?.length || skip.has(t.name)) continue;
    const type = resolvedTypeForToken(t);
    const lit = literalOf(t, type, base);
    if (type === 'COLOR') {
      const hex = String(t.value).toLowerCase();
      reqs.push({ name: t.name, key: String(lit), hex, ...(t.alpha != null && t.alpha < 1 ? { alphaPct: alphaPct(t.alpha) } : {}) });
    } else reqs.push({ name: t.name, key: typeof lit === 'number' ? valueKey(lit) : String(lit) });
  }
  return resolveGlobalNames(reqs, file);
}

/**
 * Global(원시) 생성. Semantic은 **역할 별칭만**(createSemanticAliases) — 예전의 1:1 거울
 * (`color/gray/950` 같은 Global 이름을 Semantic에도 복사)은 걷었다. 디자이너가 보는 Semantic이
 * Global 복사본 106개 + 역할 4개로 보여 "시맨틱이 아니다"가 됐고, Lightning·Atlassian 어느 쪽도
 * 거울 계층을 두지 않는다. 역할 없는 값은 바인딩이 Global에 직접 붙는다(bind.ts).
 * Semantic 컬렉션은 역할 단계가 쓸 수 있게 미리 만들어 둔다(빈 컬렉션).
 */
/**
 * 새로 만드는 Global의 순서(IA v4 §4.3 B.41 VO-D3) — 그룹(이름 첫 마디)은 처음 나온 순서, 그룹 안에서 숫자 아닌 토큰이
 * 있던 자리는 그대로 두고 FLOAT 토큰끼리만 만들 px 값(`literalOf`) 작은 순(안정)으로 채운다.
 */
export function creationOrder(tokens: readonly DraftToken[], base: number): DraftToken[] {
  const groups = new Map<string, DraftToken[]>();
  for (const t of tokens) {
    const g = t.name.split('/')[0];
    const arr = groups.get(g);
    if (arr) arr.push(t);
    else groups.set(g, [t]);
  }
  const out: DraftToken[] = [];
  for (const arr of groups.values()) {
    const isNum = arr.map((t) => resolvedTypeForToken(t) === 'FLOAT');
    const nums = arr
      .map((t, i) => ({ t, i, v: Number(literalOf(t, 'FLOAT', base)) }))
      .filter((x) => isNum[x.i])
      .sort((a, b) => (Number.isFinite(a.v) && Number.isFinite(b.v) ? a.v - b.v : 0) || a.i - b.i);
    let k = 0;
    arr.forEach((t, i) => out.push(isNum[i] ? nums[k++].t : t));
  }
  return out;
}

export async function createTokens(tokens: DraftToken[], base: number, brandPick?: string, excludeImported = false): Promise<CreateSummary> {
  const reuse = await pickReusable(tokens, base, brandPick, excludeImported);
  const summary: CreateSummary = { created: 0, updated: 0, changedCount: 0, globals: 0, semantics: 0, conversions: pxConversions(tokens, base), globalOf: new Map(), skippedManual: 0, skippedManualNames: new Set(), finalName: new Map() };
  const reuseMap = readReuseMap();
  const toCreate = tokens.filter((t) => !reuse.has(t.name));
  for (const [name, r] of reuse) {
    summary.globalOf.set(name, r.rawId);
    reuseMap[name] = r.rawId;
    // 용도 예외로 고른 플러그인 Global(직접 만든 변수 포함 — SC-D38)은 값은 그대로 두고 토큰의 용도를 합친다(12.11 — 아래 ②와 같은 합치기).
    for (const v of r.adds) {
      const type = v.resolvedType as ResolvedType;
      const scopes = scopesForType(scopesForSources(tokens.filter((t) => t.name === name).flatMap((t) => t.sources)), type);
      setScopes(v, mergeScopes(scopesOf(v) as string[], scopes, type) as VariableScope[]); // 숨긴 Global이면 원래 용도에(S-3b)
    }
  }
  if (toCreate.length) {
    // 플러그인 Global은 실제로 만들 때만 만든다(13.2-3 — 모두 재사용이면 생기지 않는다).
    const globalCol = ensureOwnedCollection(await figma.variables.getLocalVariableCollectionsAsync(), 'global');
    const gMode = globalCol.defaultModeId;
    const idx = await buildVarIndex();
    // 쓰임 있는 토큰은 파일과 견줘 덮지 않는다(12.11) — 최종 이름 · 재사용.
    const named = resolveUsesNames(toCreate, reuse, base, fileGlobalsOf(globalCol, [...idx.values()]));
    // 같은 실행에서 같은 이름이 두 번 오면(채움색 #000 + 그림자색 #000) 스코프를 덮지 않고 합친다.
    const touched = new Set<string>();
    for (const t of creationOrder(toCreate, base)) {
      const type = resolvedTypeForToken(t);
      const nm = named.get(t.name);
      if (nm) {
        summary.finalName.set(t.name, nm.name);
        const g = upsertVariable(nm.name, globalCol, type, idx);
        const key = vkey(globalCol.id, nm.name);
        const scopes = scopesForType(scopesForSources(t.sources), type);
        summary.globalOf.set(t.name, g.variable.id);
        delete reuseMap[t.name];
        if (nm.reuse) {
          // 값은 바꾸지 않고 용도는 합친다(12.11)
          setScopes(g.variable, mergeScopes(scopesOf(g.variable) as string[], scopes, type) as VariableScope[]);
          touched.add(key);
          continue;
        }
        if (g.created) {
          summary.created++;
          summary.globals++;
          setGlobalLiteral(g.variable, globalCol, true, t, type, base);
          g.variable.hiddenFromPublishing = true;
          const desc = unitDescription(t);
          if (desc) g.variable.description = desc;
        }
        setScopes(g.variable, (touched.has(key) ? scopesForType([...new Set([...(scopesOf(g.variable) as ScopeName[]), ...scopes])], type) : scopes) as VariableScope[]);
        touched.add(key);
        continue;
      }
      // 같은 이름의 직접 만든 변수(§4.9): 값이 같으면 그 변수를 이 토큰의 Global로 쓰고(재사용), 다르면 건너뛴다.
      const mine = idx.get(vkey(globalCol.id, t.name));
      if (mine && isManualVar(mine)) {
        if (!summary.skippedManualNames.has(t.name) && mine.resolvedType === type && sameLiteral(mine.valuesByMode[gMode], literalOf(t, type, base), type)) {
          summary.globalOf.set(t.name, mine.id);
          delete reuseMap[t.name];
        } else if (!summary.skippedManualNames.has(t.name)) {
          summary.globalOf.delete(t.name);
          summary.skippedManualNames.add(t.name);
          summary.skippedManual++;
        }
        continue;
      }
      const g = upsertVariable(t.name, globalCol, type, idx);
      summary[g.created ? 'created' : 'updated']++;
      if (!g.created && !sameLiteral(g.variable.valuesByMode[gMode], literalOf(t, type, base), type)) summary.changedCount++;
      summary.globals++;
      summary.globalOf.set(t.name, g.variable.id);
      delete reuseMap[t.name];
      // Global 값 = 리터럴(#16: 비-px lineHeight/letterSpacing은 px FLOAT + 원본 단위는 description)
      setGlobalLiteral(g.variable, globalCol, g.created, t, type, base);
      const scopes = scopesForType(scopesForSources(t.sources), type);
      const key = vkey(globalCol.id, t.name);
      const merged = touched.has(key) ? scopesForType([...new Set([...(scopesOf(g.variable) as ScopeName[]), ...scopes])], type) : scopes;
      touched.add(key);
      setScopes(g.variable, merged as VariableScope[]);
      g.variable.hiddenFromPublishing = true; // 직접 사용 방지(3계층 규칙 보강)
      const desc = unitDescription(t);
      if (desc) g.variable.description = desc; // 예: "160%" — 내보내기·Figma 패널 표시
    }
  }
  writeReuseMap(reuseMap);
  return summary;
}

/** UX1: 토큰 생성 미리보기 — 변수를 만들지 않고 생성/갱신 예정 수만 집계(읽기 전용).
   createTokens 의 이름/부수 변수(px 스냅샷) 규칙을 그대로 모사한다.
   base는 값 환산(비-px → px)에만 쓰이므로 개수는 안 바뀌지만, 무엇이 얼마로 환산될지를
   conversions로 돌려줘 미리보기가 base 변경을 보여줄 수 있게 한다. */
export async function previewCreateTokens(tokens: DraftToken[], base: number, brandPick?: string, excludeImported = false): Promise<CreateSummary> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const gId = ownedCollection(cols, 'global')?.id ?? '#G';
  const reuse = await pickReusable(tokens, base, brandPick, excludeImported);
  const existing = new Set<string>();
  const byKey = new Map<string, Variable>();
  for (const v of await figma.variables.getLocalVariablesAsync()) {
    const k = vkey(v.variableCollectionId, v.name);
    existing.add(k);
    if (!byKey.has(k)) byKey.set(k, v);
  }

  const states = new Map<string, TokenState>();
  const summary: CreateSummary = { created: 0, updated: 0, changedCount: 0, globals: 0, semantics: 0, conversions: pxConversions(tokens, base), globalOf: new Map(), skippedManual: 0, skippedManualNames: new Set(), tokenStates: states, finalName: new Map() };
  // 같은 이름이 두 번 오면 첫 판정을 그대로 둔다(태그는 이름당 하나).
  const setState = (name: string, st: TokenState): void => {
    if (!states.has(name)) states.set(name, st);
  };
  const seen = new Set<string>();
  const tally = (colId: string, name: string, kind: 'globals' | 'semantics'): void => {
    const k = vkey(colId, name);
    summary[kind]++;
    if (seen.has(k)) {
      summary.updated++; // 같은 실행 내 중복 이름 → 두 번째부터는 갱신
      return;
    }
    seen.add(k);
    summary[existing.has(k) ? 'updated' : 'created']++;
  };

  // 같은 이름의 직접 만든 변수(§4.9) — createTokens와 같은 판정(값이 같으면 재사용, 다르면 건너뜀).
  const gCol = cols.find((c) => c.id === gId);
  const manualByName = new Map<string, Variable>();
  if (gCol) for (const v of await figma.variables.getLocalVariablesAsync()) if (v.variableCollectionId === gId && isManualVar(v)) manualByName.set(v.name, v);
  // 쓰임 있는 토큰은 파일과 견줘 최종 이름(12.11) — createTokens와 같은 함수.
  const allVars = await figma.variables.getLocalVariablesAsync();
  const named = resolveUsesNames(tokens, reuse, base, fileGlobalsOf(gCol, allVars));
  // 토큰당 Global 1개(거울 없음 — createTokens와 동일). 재사용하는 사용자 Global은 세지 않는다(13.6).
  for (const t of tokens) {
    const r = reuse.get(t.name);
    if (r) {
      summary.globalOf.set(t.name, r.rawId);
      setState(t.name, { state: 'reuse', varName: r.variable.name });
      continue;
    }
    const nm = named.get(t.name);
    if (nm) {
      summary.finalName.set(t.name, nm.name);
      if (nm.reuse) {
        const v = allVars.find((x) => x.variableCollectionId === gId && x.name === nm.name);
        if (v) summary.globalOf.set(t.name, v.id);
        setState(t.name, { state: 'reuse', varName: nm.name }); // 실행이 용도를 합쳐도 태그는 "있는 변수" 하나다(ia-v4 §2.9)
        continue;
      }
      setState(t.name, nm.name !== t.name ? { state: 'new', varName: nm.name } : { state: 'new' });
      tally(gId, nm.name, 'globals');
      continue;
    }
    const mine = manualByName.get(t.name);
    if (mine && gCol) {
      const type = resolvedTypeForToken(t);
      if (!summary.skippedManualNames.has(t.name) && mine.resolvedType === type && sameLiteral(mine.valuesByMode[gCol.defaultModeId], literalOf(t, type, base), type)) {
        summary.globalOf.set(t.name, mine.id);
        setState(t.name, { state: 'reuse', varName: mine.name });
      } else if (!summary.skippedManualNames.has(t.name)) {
        summary.globalOf.delete(t.name);
        summary.skippedManualNames.add(t.name);
        summary.skippedManual++;
        states.set(t.name, { state: 'manual' }); // 같은 실행의 두 번째가 값이 달라도 건너뜀이 이긴다(위 판정과 같게)
      }
      continue;
    }
    const cur = byKey.get(vkey(gId, t.name));
    if (cur && gCol) {
      // 값이 실제로 바뀌는지(ia-v4 §4.11a "S-6b" T-D6 — 팔레트 "기존 변수 {n}개의 값이 바뀌어요")
      const type = resolvedTypeForToken(t);
      const differs = cur.resolvedType !== type || !sameLiteral(cur.valuesByMode[gCol.defaultModeId], literalOf(t, type, base), type);
      setState(t.name, differs ? { state: 'update', valueDiffers: true } : { state: 'update' });
    } else setState(t.name, { state: existing.has(vkey(gId, t.name)) ? 'update' : 'new' });
    tally(gId, t.name, 'globals');
  }
  return summary;
}

/**
 * 만들 값 후보의 최종 Global 이름(ia-v4 §2.9c "이름" — B.69). 읽기만 — 만들지 않는다. `createTokens`와 같은 판정(`previewCreateTokens` —
 * 같은 값 재사용 → 그 변수 이름 · 쓰임 있는 토큰의 파일 대조 `resolveUsesNames` → 같은 값의 플러그인 Global 이름 · 차 있으면 꼬리).
 * 토큰 이름 → 최종 이름. 같은 이름의 직접 만든 변수와 값이 다르면(실행이 건너뛸 값) 이름 그대로.
 */
export async function plannedGlobalNames(tokens: DraftToken[], base = 16, excludeImported = false): Promise<Map<string, string>> {
  const s = await previewCreateTokens(tokens, base, undefined, excludeImported);
  const out = new Map<string, string>();
  for (const t of tokens) out.set(t.name, s.tokenStates?.get(t.name)?.varName ?? s.finalName.get(t.name) ?? t.name);
  return out;
}

/**
 * 이미 있는 Semantic 이름(§2.12 12.5) — Semantic 계층 전부(플러그인 · 사용자)의 이름 → 값 키 묶음(같은 이름이면 사용자 컬렉션 먼저 · 목록 순, 13.5)과
 * 재사용 판정용 이름 → (값 키 · 변수). `createUsageRoles`와 만들기의 재사용(`pickReusable` — 색 밝기의 기준색)이 함께 쓴다.
 */
function semanticIndex(cols: readonly VariableCollection[], vars: readonly Variable[]): { existing: Map<string, string[]>; semByName: Map<string, { key: string; v: Variable }[]> } {
  const tiers = collectionTiers(cols as VariableCollection[], vars as Variable[]);
  const owned = ownedIds(cols as VariableCollection[]);
  const byId = new Map(vars.map((v) => [v.id, v]));
  const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
  const resolve = (v: Variable): VariableValue | undefined => {
    let cur: Variable | undefined = v;
    for (let i = 0; i < 12 && cur; i++) {
      const val: VariableValue | undefined = cur.valuesByMode[modeOf.get(cur.variableCollectionId) ?? ''];
      if (val && typeof val === 'object' && (val as VariableAlias).type === 'VARIABLE_ALIAS') cur = byId.get((val as VariableAlias).id);
      else return val;
    }
    return undefined;
  };
  const keyOfValue = (val: VariableValue | undefined): string => {
    if (val == null) return '';
    if (typeof val === 'object' && 'r' in val) return colorKey(rgbToHex(val as RGB), (val as RGBA).a); // 색 값 키
    return typeof val === 'number' || typeof val === 'string' ? valueKey(val) : '';
  };
  const colIdx = new Map(cols.map((c, i) => [c.id, i]));
  const rank = (id: string): number => (owned.has(id) ? 1e6 : 0) + (colIdx.get(id) ?? 0);
  const existing = new Map<string, string[]>();
  const semByName = new Map<string, { key: string; v: Variable }[]>(); // 재사용 판정용(12.5 — 같은 값 · 맞는 용도 · 거울 아님)
  for (const v of vars.filter((x) => tiers.get(x.variableCollectionId) === 2).sort((a, b) => rank(a.variableCollectionId) - rank(b.variableCollectionId))) {
    const k = keyOfValue(resolve(v));
    const arr = existing.get(v.name);
    if (!arr) existing.set(v.name, k ? [k] : []);
    else if (k && !arr.includes(k)) arr.push(k);
    semByName.set(v.name, [...(semByName.get(v.name) ?? []), { key: k, v }]);
  }
  return { existing, semByName };
}

/** 쓰임의 곳 수 — 빈 자리 수를 실은 토큰(S-2 뒤 추출)은 빈 자리 수, 옛 토큰은 `count`(붙은 자리 포함). 밝기 이름 · 쓰임 역할의 입력(SC-D45). */
const usePlaces = (t: DraftToken, u: NonNullable<DraftToken['uses']>[number]): number => ((t.uses ?? []).some((x) => x.free != null) ? u.free ?? 0 : u.count);

/** 색 쓰임 밝기 찾기 키 — (쓰임, 색 값 · 배경 종류 · 투명도). */
const colorBaseKey = (use: string, hex: string, bg: BgKind | undefined, alpha: number | undefined): string => `${use}\u0000${colorSlotKey(String(hex).toLowerCase(), bg, alpha)}`;

/**
 * 쓰임별 색 밝기 이름(12.4)과 기준색 — 키(`colorBaseKey`) → 역할 밑이름 `{쓰임}/{밝기}`. 입력은 쓰임이 있는 토큰 전부(곳 수 = 쓰임의 곳 수)와
 * 이미 있는 `{쓰임}/default`의 값. `createUsageRoles`(지을 이름)와 `pickReusable`(플러그인 역할의 가족 판정)이 같은 결과를 쓴다 —
 * 연결 찾기(`bind.ts` resolveSlots)도 그 쓰임의 연결 안 된 색 자리 전부로 같은 함수를 부른다(§2.9 SC-D40 · SC-D41).
 */
/** 브랜드 색상 이름(ia-v3 12.13 SN-D8) — 파일 `color/background/brand` → 추출의 브랜드 셈(`brandPick`) → 없으면(팔레트 색 등) 토큰 `uses`의 빈 자리 곳 수. */
function brandHueFor(withUses: readonly DraftToken[], existing: ReadonlyMap<string, string[]>, brandPick?: string): string | undefined {
  let pick = brandPick;
  if (!pick) {
    const counts = new Map<string, number>();
    for (const t of withUses) for (const u of t.uses ?? []) if (u.name.startsWith('color/') && u.name !== 'color/shadow') counts.set(String(t.value).toLowerCase(), (counts.get(String(t.value).toLowerCase()) ?? 0) + (usePlaces(t, u) || 0));
    pick = brandPickOf(counts);
  }
  return brandHueOf(existing.get('color/background/brand')?.[0] || undefined, pick);
}

function colorBasesOf(withUses: readonly DraftToken[], existing: ReadonlyMap<string, string[]>, brandPick?: string): { bases: Map<string, string>; refs: Map<string, string | undefined>; brandHue?: string } {
  const colorUses = new Map<string, { token: DraftToken; count: number; bg?: BgKind }[]>();
  for (const t of withUses) {
    for (const u of t.uses ?? []) {
      if (!u.name.startsWith('color/')) continue;
      const n = usePlaces(t, u);
      if (!(n > 0)) continue; // 자리가 모두 붙은 쓰임 — 연결 찾기에도 그 자리는 없다(SC-D45)
      const arr = colorUses.get(u.name) ?? [];
      arr.push({ token: t, count: n, bg: u.bg });
      colorUses.set(u.name, arr);
    }
  }
  const bases = new Map<string, string>();
  const refs = new Map<string, string | undefined>();
  const brandHue = brandHueFor(withUses, existing, brandPick);
  for (const [use, list] of colorUses) {
    // 입력 = (hex · 배경 종류 · 곳 수) — inverse 여부는 함수 안에서 기준색을 정한 뒤 판정한다(12.4).
    const defKey = existing.get(`${use}/default`)?.[0];
    const input = list.map((x) => ({ hex: String(x.token.value), count: x.count, bg: x.bg, alpha: x.token.alpha }));
    const b = colorRoleBases(input, defKey || undefined, use.slice('color/'.length), brandHue); // 색 값 키여도 colorRoleBases가 hex만 본다
    refs.set(use, colorRoleRef(input, defKey || undefined, use.slice('color/'.length), brandHue)); // 쓰임별 기준값(12.12 N-D4)
    for (const x of list) bases.set(colorBaseKey(use, String(x.token.value), x.bg, x.token.alpha), `${use}/${b.get(colorSlotKey(String(x.token.value).toLowerCase(), x.bg, x.token.alpha)) ?? 'default'}`);
  }
  return { bases, refs, ...(brandHue ? { brandHue } : {}) };
}

/**
 * 쓰임 역할 만들기(§2.12 12.10) — 토큰의 쓰임(`uses`)마다 Semantic 역할을 만든다(같은 처리 · 같은 ⌘Z).
 * 숫자는 쓰임 이름 그대로, 색은 쓰임별 밝기 이름(colorRoleBases). 이름 꼬리(12.5): 같은 값 · 맞는 용도가 이미 있으면 그 이름을
 * 쓰고(만들지 않음), 다른 값이 차지했으면 후보 목록의 다음 꼬리. 이미 있는 역할의 값은 바꾸지 않는다.
 * preview면 만들지 않고 만들 수만 센다. 반환 = 새로 만든(만들) 역할 수.
 * rowsOut을 주면 preview일 때 셀 역할마다 {이름, 가리킬 Global 이름, 만든 토큰 이름}을 넣는다(IA v4 §4.3 `roleRows` — 길이 = 반환값).
 */
/** 상태 이름 옮기기 입력(ia-v3 12.13 SN-D6 · SN-D8) — 같은 추출의 브랜드 셈 hex · 붙은 자리. */
export interface UsageRoleExtras {
  brandPick?: string;
  boundUses?: Record<string, Record<string, number>>;
}

export async function createUsageRoles(tokens: readonly DraftToken[], preview = false, globalOf?: ReadonlyMap<string, string>, rowsOut?: RoleRow[], finalName?: ReadonlyMap<string, string>, extras: UsageRoleExtras = {}): Promise<number> {
  const withUses = tokens.filter((t) => t.uses?.length);
  const boundUses = extras.boundUses ?? {};
  if (!withUses.length && !Object.keys(boundUses).length) return 0;
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const vars = await figma.variables.getLocalVariablesAsync();
  const byId = new Map(vars.map((v) => [v.id, v]));
  const { existing, semByName } = semanticIndex(cols, vars);
  const globalNames = pluginGlobalNames(cols, vars); // 거울(12.7 — 플러그인 Global 컬렉션의 이름과 같은 별칭, ia-v4 §2.9 S2-P4)
  const covers = (v: Variable, need: readonly string[] | null | undefined): boolean => {
    if (!need) return true;
    const sc = (v.scopes ?? []) as string[];
    return sc.includes('ALL_SCOPES') || need.every((x) => sc.includes(x));
  };
  const canReuse = (name: string, value: string, base: string): boolean => {
    if (globalNames.has(name)) return false; // 거울(12.7)
    const need = scopeForSemanticRole(base);
    return (semByName.get(name) ?? []).some(({ key, v }) => key === value && covers(v, need));
  };
  // 별칭 대상 — createTokens가 고른 Global(사용자 것일 수 있다). 없으면 플러그인 Global에서 이름으로.
  const pluginGlobal = ownedCollection(cols, 'global');
  const globalFor = (t: DraftToken): Variable | undefined => {
    const id = globalOf?.get(t.name);
    if (id) return byId.get(id);
    const nm = finalName?.get(t.name) ?? t.name; // 파일과 견줘 바뀐 최종 이름(12.11)
    return pluginGlobal ? vars.find((v) => v.variableCollectionId === pluginGlobal.id && v.name === nm) : undefined;
  };

  // 요청 — 숫자는 쓰임 이름(토큰 순), 그다음 색은 쓰임별 밝기 이름(쓰임이 처음 나온 순 · 그 안은 토큰 순 — `colorBasesOf`, 만들기의 재사용과 같은 결과).
  // token이 없는 요청은 붙은 자리(SN-D6 (a))에서만 온 것 — 이름 · 기준값만 정하고 새로 만들지 않는다(옮기기만).
  const reqs: { base: string; value: string; count: number; token?: DraftToken; refHex?: string }[] = [];
  const { bases, refs, brandHue } = colorBasesOf(withUses, existing, extras.brandPick);
  const colorUses = new Map<string, { token: DraftToken; count: number; bg?: BgKind }[]>();
  for (const t of withUses) {
    for (const u of t.uses ?? []) {
      // 자리가 모두 붙은 쓰임은 역할을 만들지 않는다 — 붙일 자리가 없어 안 쓰는 Semantic이 된다(SC-D45). 곳 수 = 빈 자리 수.
      const n = usePlaces(t, u);
      if (!(n > 0)) continue;
      if (u.name.startsWith('color/')) {
        const arr = colorUses.get(u.name) ?? [];
        arr.push({ token: t, count: n, bg: u.bg });
        colorUses.set(u.name, arr);
      } else reqs.push({ base: u.name, value: valueKey(t.value), count: n, token: t });
    }
  }
  for (const [use, list] of colorUses) {
    const refHex = refs.get(use);
    for (const x of list) {
      // 값 = 색 값 키 — 같은 hex · 다른 투명도는 다른 값이라 투명도 단계로 갈린다(default · default-subtle, 12.5)
      reqs.push({ base: bases.get(colorBaseKey(use, String(x.token.value), x.bg, x.token.alpha)) ?? `${use}/default`, value: colorKey(String(x.token.value).toLowerCase(), x.token.alpha), count: x.count, token: x.token, ...(refHex ? { refHex } : {}) });
    }
  }

  // 옮길 대상(ia-v3 12.13 SN-D5 · SN-D6) — 플러그인 Semantic 안 · 플러그인 표시 · 직접 만든 변수 아님 · 이름 그대로 · 옛 이름 꼴 · 거울 아님 · 값이 그 쓰임에서 상태.
  const semCol = ownedCollection(cols, 'semantic');
  const flag = (v: Variable, k: string): string => {
    try {
      const fn = (v as unknown as { getPluginData?: (key: string) => string }).getPluginData;
      return typeof fn === 'function' ? fn.call(v, k) || '' : '';
    } catch {
      return '';
    }
  };
  const keyOfVar = (v: Variable): string => (semByName.get(v.name) ?? []).find((x) => x.v.id === v.id)?.key ?? '';
  type Movable = { v: Variable; use: string; key: string; base: string };
  const movableOf = (v: Variable | undefined): Movable | undefined => {
    if (!v || !semCol || v.variableCollectionId !== semCol.id || v.resolvedType !== 'COLOR') return undefined;
    if (flag(v, AUTO_ROLE_KEY) !== '1' || flag(v, MANUAL_KEY) === '1' || !autoNameKept(v.name, flag(v, AUTO_NAME_KEY))) return undefined;
    if (globalNames.has(v.name)) return undefined; // 거울
    const use = v.name.split('/')[1];
    if (!use || use === 'shadow' || legacyStatusGroup(v.name, use) < 0) return undefined;
    const key = keyOfVar(v);
    if (!key) return undefined;
    const st = statusOf(key, brandHue);
    return st ? { v, use, key, base: `color/${use}/${st}` } : undefined;
  };
  const movables = semCol ? vars.map(movableOf).filter((m): m is Movable => !!m) : [];
  // (a) 붙은 자리 — 그 변수마다 요청 하나(곳 수 = 붙은 자리 수 · 같은 기본 이름 · 값이면 합침)
  const boundMov = new Set<string>();
  for (const [useName, ids] of Object.entries(boundUses)) {
    const use = useName.startsWith('color/') ? useName.slice('color/'.length) : '';
    for (const [id, n] of Object.entries(ids)) {
      const m = movables.find((x) => x.v.id === id);
      if (!m || m.use !== use || !(n > 0)) continue;
      boundMov.add(id);
      const same = reqs.find((r) => r.base === m.base && r.value === m.key);
      if (same) same.count += n;
      else reqs.push({ base: m.base, value: m.key, count: n });
    }
  }

  const names = assignNames(reqs, existing, { canReuse });
  // Semantic 수 r(ia-v4 §2.9 S2-P8) — 지은 역할 이름마다, 값 키가 같고 그 역할의 용도를 모두 덮는 별칭 후보가 이미 있으면
  // (사용자 별칭은 이름과 상관없이, 플러그인이 만든 역할은 가족일 때) 세지도 만들지도 않는다 — 안 쓰는 Semantic을 남기지 않는다.
  const infos = (await readVarInfos()).infos;
  const toMake = new Map<string, DraftToken>();
  const toMove = new Map<Variable, string>(); // 옮길 변수 → 새 이름(12.13 SN-D5)
  const moved = new Set<string>();
  for (const r of reqs) {
    const name = names.get(`${r.base}\u0000${r.value}`) ?? r.base;
    if (existing.has(name) || toMake.has(name) || [...toMove.values()].includes(name)) continue; // 재사용(같은 값 · 맞는 용도) — 차지된 이름은 assignNames가 피했다
    const type = r.token ? resolvedTypeForToken(r.token) : 'COLOR';
    const gScopes = (gv: Variable | undefined): string[] | undefined => (gv ? (scopesOf(gv) as string[] | undefined) : undefined); // 숨긴 Global은 원래 용도(S-3b)
    const need = (scopeForSemanticRole(name) ?? (r.token ? (gScopes(globalFor(r.token)) ?? scopesForType(scopesForSources(r.token.sources), type)) : [])) as string[];
    const key = r.token ? (type === 'COLOR' ? colorKey(String(r.token.value), r.token.alpha) : type === 'FLOAT' ? valueKeyOf('num', Number(r.token.value)) : String(r.token.value)) : r.value;
    if (aliasCovers(infos, { type, key, need, base: r.base })) continue;
    // 옮기기(12.13) — 상태 기본 이름의 새 이름이면 같은 값의 옮길 대상(붙은 자리 (a) 또는 용도를 덮는 같은 값 (b)) 하나의 이름을 바꾼다
    const lu = statusBaseUse(r.base);
    if (lu) {
      const need2 = scopeForSemanticRole(r.base);
      const cand = movables
        .filter((m) => !moved.has(m.v.id) && m.base === r.base && m.key === r.value && (boundMov.has(m.v.id) || covers(m.v, need2)))
        .sort((a, b) => byLegacyOrder(lu)(a.v.name, b.v.name))[0];
      if (cand) {
        moved.add(cand.v.id);
        toMove.set(cand.v, name);
        continue;
      }
    }
    if (r.token) toMake.set(name, r.token); // 붙은 자리에서만 온 요청은 새로 만들지 않는다(SC-D45)
  }
  if (!preview) {
    for (const [v, name] of toMove) {
      try {
        v.name = name;
        (v as unknown as { setPluginData?: (k: string, val: string) => void }).setPluginData?.(AUTO_NAME_KEY, name);
      } catch {
        /* 이름을 못 바꾸면 옛 이름 그대로 둔다 */
      }
    }
  }
  if (preview) {
    if (rowsOut) {
      for (const [name, t] of toMake) {
        const id = globalOf?.get(t.name);
        rowsOut.push({ name, global: (id && byId.get(id)?.name) || finalName?.get(t.name) || t.name, token: t.name });
      }
    }
    return toMake.size;
  }
  if (!toMake.size) return 0;
  const col = ensureOwnedCollection(cols, 'semantic'); // 쓰임 역할은 플러그인 Semantic에만(13.6)
  let made = 0;
  for (const [name, t] of toMake) {
    const g = globalFor(t);
    if (!g) continue;
    const v = figma.variables.createVariable(name, col, g.resolvedType);
    for (const m of col.modes) v.setValueForMode(m.modeId, figma.variables.createVariableAlias(g));
    v.scopes = scopesForType(scopeForSemanticRole(name) ?? (scopesOf(g) as ScopeName[]), g.resolvedType as ResolvedType) as VariableScope[];
    try {
      (v as unknown as { setPluginData?: (k: string, val: string) => void }).setPluginData?.(AUTO_ROLE_KEY, '1');
      (v as unknown as { setPluginData?: (k: string, val: string) => void }).setPluginData?.(AUTO_NAME_KEY, name); // 플러그인이 붙인 이름(12.13)
    } catch {
      /* 표시를 못 남겨도 역할은 쓴다 */
    }
    made++;
  }
  return made;
}

/**
 * Global 리터럴 쓰기 — 모드 규칙(ia-v3 13.7 "나중에 만든 Global"): **새로 만든 변수**는 색이든 아니든 모든 모드에 같은 값
 * (Dark 칸은 [다크 만들기]를 다시 누를 때 채운다), **이미 있는 변수**의 값 바꾸기는 색이든 아니든 기본 모드만
 * (사용자가 다른 모드에 직접 넣은 값을 덮지 않는다).
 */
function setGlobalLiteral(v: Variable, col: VariableCollection, created: boolean, t: DraftToken, type: ResolvedType, base: number): void {
  const modeIds = created ? col.modes.map((m) => m.modeId) : [col.defaultModeId];
  for (const modeId of modeIds) setGlobalLiteralFor(v, modeId, t, type, base);
}
function setGlobalLiteralFor(v: Variable, modeId: string, t: DraftToken, type: ResolvedType, base: number): void {
  if (type === 'COLOR') {
    const { r, g, b } = hexToRgb(String(t.value));
    v.setValueForMode(modeId, { r, g, b, a: t.alpha ?? 1 }); // 반투명 색은 투명도를 담은 Global
  } else if (type === 'STRING') {
    v.setValueForMode(modeId, String(t.value)); // fontFamily 등
  } else {
    // FLOAT — #16: 비-px lineHeight/letterSpacing은 px로 환산해 바인딩 가능하게(원본 단위는 description).
    // 토큰이 자기 폰트 크기를 알면 그것으로 환산한다 — 텍스트 스타일 등록은 역할마다 크기가 달라
    // base(16)로 환산하면 `150% @ 24px`가 36이 아니라 24로 굳어진다.
    const num =
      t.unit && t.unit !== 'px' && typeof t.value === 'number'
        ? toPx(t.value, t.unit, { base, fontSize: t.fontSize ?? base })
        : Number(t.value);
    v.setValueForMode(modeId, num);
  }
}

/* ============================================================
   Phase 2 — 시맨틱 별칭 매핑
   의미 토큰(예: surface, text, primary)을 Global 원시 변수에 별칭으로 연결.
   Component → Semantic → Global 단방향 규칙 준수. 리터럴 금지(별칭만).
   스코프는 역할에 맞게 부여(text→TEXT_FILL 등), 미지정 역할은 원시 스코프 상속.
   ============================================================ */
export interface SemanticSummary {
  created: number;
  updated: number;
  aliased: number;
  /** 참조 대상 Global 변수가 없어 건너뛴 이름들. */
  missing: string[];
  /** 같은 이름의 직접 만든 변수라 덮어쓰지 않고 건너뛴 역할 수(§4.9). */
  skippedManual: number;
}

/** 팔레트 재적용 시 이전 색 정리: 이번에 (재)생성하는 **hue 패밀리** 안에서 keep에 없는
   이전 스텝만 삭제(#3). 다른 패밀리·추출 hex 색·사용자 변수는 보존. 반환=삭제 수.
   `globalOnly`: 플러그인 Global 컬렉션 안에서만 지운다 — 무료 실행은 Semantic을 만들지도 지우지도 않는다(ia-v4 §4.3a). */
export async function prunePaletteColors(keep: string[], opts: { globalOnly?: boolean } = {}): Promise<number> {
  const keepSet = new Set(keep);
  // 이번 팔레트가 쓰는 hue 패밀리(이 안에서만 정리 — 무관 색 보존).
  const keepFamilies = new Set(keep.map(paletteFamilyOf).filter((f): f is string => f !== null));
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  // 플러그인 Global · Semantic 안에서만 — 사용자 컬렉션의 색은 지우지 않는다(13.7). globalOnly면 Global만.
  const palIds = opts.globalOnly
    ? new Set([ownedCollection(cols, 'global')?.id].filter((x): x is string => !!x))
    : ownedIds(cols);
  let removed = 0;
  for (const v of await figma.variables.getLocalVariablesAsync()) {
    if (!palIds.has(v.variableCollectionId)) continue;
    if (isManualVar(v)) continue; // 직접 만든 변수는 지우지 않는다(§4.9)
    const fam = paletteFamilyOf(v.name);
    if (fam && keepFamilies.has(fam) && !keepSet.has(v.name)) {
      v.remove();
      removed++;
    }
  }
  return removed;
}

/** map: 시맨틱 이름 → Global 변수 이름(예: {'surface':'color/neutral/50'}). */
export async function createSemanticAliases(map: Record<string, string>): Promise<SemanticSummary> {
  const summary: SemanticSummary = { created: 0, updated: 0, aliased: 0, missing: [], skippedManual: 0 };
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const vars = await figma.variables.getLocalVariablesAsync();
  const tiers = collectionTiers(cols, vars);
  const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
  const pluginGlobalId = ownedCollection(cols, 'global')?.id;
  const colIdx = new Map(cols.map((c, i) => [c.id, i]));
  // Global 이름은 Global 계층 전부의 직접 값 변수에서 — 플러그인 Global 먼저, 그다음 목록 순(13.7). 별칭 변수는 쓰지 않는다.
  const globals = vars
    .filter((v) => tiers.get(v.variableCollectionId) === 1 && directValue(v, modeOf) !== undefined)
    .sort((a, b) => Number(b.variableCollectionId === pluginGlobalId) - Number(a.variableCollectionId === pluginGlobalId) || (colIdx.get(a.variableCollectionId) ?? 0) - (colIdx.get(b.variableCollectionId) ?? 0));
  const byName = new Map<string, Variable>();
  for (const v of globals) if (!byName.has(v.name)) byName.set(v.name, v);
  const okIds = new Map(globals.map((v) => [v.id, v]));
  const reuseMap = readReuseMap(); // 재사용된 토큰 이름(13.6) — 낡은 항목(없음 · Global 아님 · 별칭)은 okIds에 없어 버려진다
  let semanticCol: VariableCollection | undefined;
  let idx: VarIndex | undefined;

  for (const [semName, globalName] of Object.entries(map)) {
    const g = byName.get(globalName) ?? okIds.get(reuseMap[globalName] ?? '');
    if (!g) {
      summary.missing.push(globalName);
      continue;
    }
    if (!semanticCol || !idx) {
      semanticCol = ensureOwnedCollection(cols, 'semantic'); // 역할은 플러그인 Semantic에만
      idx = await buildVarIndex();
    }
    const sMode = semanticCol.defaultModeId;
    const mine = idx.get(vkey(semanticCol.id, semName));
    if (mine && isManualVar(mine)) {
      summary.skippedManual++; // 직접 만든 변수는 덮어쓰지 않는다(§4.9)
      continue;
    }
    const u = upsertVariable(semName, semanticCol, g.resolvedType, idx);
    // 별칭만 — 새로 만든 변수는 모든 모드에 같은 별칭(Dark 칸이 Light와 같아야 다시 누를 때 채워진다 — ia-v3 13.7 D-T2
    // "나중에 만든 역할"), 이미 있는 변수의 값을 바꿀 때는 기본 모드만.
    for (const m of u.created ? semanticCol.modes.map((x) => x.modeId) : [sMode]) u.variable.setValueForMode(m, figma.variables.createVariableAlias(g));
    // 역할 기반, 없으면 원시 상속 — 단 변수 타입에 유효한 스코프만(STRING에 LINE_HEIGHT 등 금지)
    u.variable.scopes = scopesForType(scopeForSemanticRole(semName) ?? (scopesOf(g) as ScopeName[]), g.resolvedType) as VariableScope[];
    summary[u.created ? 'created' : 'updated']++;
    summary.aliased++;
  }
  return summary;
}

/* ============================================================
   텍스트 스타일 (Phase C) — 화면 텍스트 → 변수 → 텍스트 스타일 end-to-end.
   스캔(시그니처 수집)은 순수 입력만 받고, 등록은 변수 보장(구 Phase B 흡수) →
   createTextStyle + 시맨틱 바인딩 → (옵션) 원본 노드에 스타일 적용 순.
   ============================================================ */
const roundN = (n: number, p = 2) => Math.round(n * 10 ** p) / 10 ** p;

/**
 * 보이는 텍스트를 모은다. `instanceOut`을 주면 인스턴스 안쪽으로는 내려가지 않고, 그 안의 보이는
 * 텍스트는 `instanceOut`에 따로 모은다(연결은 인스턴스 안쪽을 건드리지 않는다 — §2.11, 건너뜀으로 센다).
 * 주지 않으면(스캔) 예전처럼 인스턴스 안쪽까지 모은다.
 */
function walkText(node: SceneNode, out: TextNode[], instanceOut?: TextNode[]): void {
  if (node.visible === false) return; // 숨김 노드(및 그 하위)는 스캔/적용 대상에서 제외 — '보이는 텍스트만'
  if (node.type === 'TEXT') out.push(node);
  else if (instanceOut && node.type === 'INSTANCE') walkText(node, instanceOut);
  else if ('children' in node) for (const c of node.children) walkText(c, out, instanceOut);
}

export interface TextScanResult {
  samples: TextSample[];
  warnings: string[];
  /** 표본 글자 id → 노드(만들기 탭 RT-D5 판정 — 다시 읽지 않는다). */
  nodeById?: Map<string, TextNode>;
}

/** 노드/세그먼트 행간 → px 시그니처 + 원본 %. */
function measureLineHeight(fontSize: number, lh: LineHeight | typeof figma.mixed): { px: number; pct: number } {
  if (lh === figma.mixed || !lh || lh.unit === 'AUTO') return { px: 0, pct: 0 };
  const unit = String(lh.unit).toUpperCase();
  if (unit === 'PERCENT') {
    return { px: roundN((fontSize * lh.value) / 100), pct: roundN(lh.value) };
  }
  const v = roundN(lh.value);
  // 스타일 없는 텍스트에서 단위가 PIXELS로 떨어지고 값만 150처럼 % 숫자인 경우 보정.
  //
  // 판정 기준은 **그 값을 px로 읽으면 말이 되는가**다. 폰트 대비 0.8~3배면 진짜 px 행간이므로
  // 손대지 않는다 — 96px 활자에 104px 행간 같은 큰 램프가 여기 걸려 104%(=99.84px)로 바뀌었다.
  // (예전 검사는 `asPx = fontSize*v/100` 을 같은 배율 범위와 비교했는데, 그건 fontSize가 약분돼
  //  `80 ≤ v ≤ 300` 이라는 항등식이라 바깥 조건에 이미 포함돼 있었다 — 아무것도 거르지 못했다.)
  if (unit === 'PIXELS' && fontSize > 0) {
    const pxRatio = v / fontSize; // 값을 px 행간으로 읽었을 때의 배율
    const plausibleAsPx = pxRatio >= 0.8 && pxRatio <= 3;
    const plausibleAsPct = v >= 100 && v <= 300; // %로 읽으면 0.8~3배가 되는 구간
    if (!plausibleAsPx && plausibleAsPct) return { px: roundN((fontSize * v) / 100), pct: v };
  }
  // 여기서 멈춘다 — 폰트 대비 비율이 흔한 %(16/24=150%)라는 이유만으로 px를 %로 뒤집지 않는다.
  // 그 보정은 램프의 절반(16/24·24/36·32/48…)을 %로 만들고, %로 등록된 스타일은 행간 변수
  // 바인딩이 생략돼(Figma가 바인딩 시 px를 강제) 같은 램프에서 24/32는 변수가 있고 24/36은
  // 없는 상태가 됐다. 무엇보다 24px 의도와 150% 의도는 이 값만으로 구분할 수 없다 —
  // 진짜 %가 PIXELS로 떨어지는 경우는 위 판정(px로 읽으면 말이 안 되는 값)과 변수
  // description·스타일 단위 복구가 맡는다. 자간의 `authoredPx` 가드와 같은 원칙:
  // **추측이 사용자가 만든 사실을 이기면 안 된다.**
  return { px: v, pct: 0 };
}

function measureLetterSpacing(fontSize: number, ls: LetterSpacing | typeof figma.mixed): { px: number; pct: number } {
  if (ls === figma.mixed || !ls) return { px: 0, pct: 0 };
  const unit = String(ls.unit).toUpperCase();
  if (unit === 'PERCENT') {
    return { px: roundN((fontSize * ls.value) / 100), pct: roundN(ls.value) };
  }
  const px = roundN(ls.value);
  // 스타일 없는 텍스트: UI는 -2%인데 API가 -0.32px만 주는 경우.
  //
  // px과 %는 이 폰트 크기에서 같은 값을 가리키므로 수치로는 못 가른다. 대신 **어느 쪽으로
  // 읽어야 사람이 적어 넣은 값처럼 보이는가**를 본다 — 손으로 넣는 자간은 0.5 단위(1px·-0.5px)이고,
  // %가 px로 환산돼 나온 값은 -0.32처럼 어중간하다. 0.5 배수면 px 의도로 보고 손대지 않는다.
  // (`back` 검사는 pct가 정수면 거의 항상 통과라 혼자서는 아무것도 거르지 못한다 —
  //  20px 활자에 1px 자간이 5%로 뒤집혀 변수 바인딩까지 끊겼다.)
  if (unit === 'PIXELS' && fontSize > 0 && px !== 0) {
    const authoredPx = Math.abs(px * 2 - Math.round(px * 2)) < 1e-9; // 0.5 단위 = 직접 넣은 px
    const pct = roundN((px / fontSize) * 100);
    const back = roundN((fontSize * pct) / 100);
    const common = pct === Math.trunc(pct) && Math.abs(pct) >= 1 && Math.abs(pct) <= 10;
    if (!authoredPx && common && Math.abs(back - px) <= 0.011) return { px: back, pct };
  }
  return { px, pct: 0 };
}

/**
 * 텍스트 노드의 균일 타이포.
 * 지정 단위(PERCENT)는 노드 필드에 있고 getStyledTextSegments는 해석된 px만 돌려주는 경우가
 * 있어 노드 필드를 읽는다.
 *
 * 부분 서식(mixed)은 null — 가장 긴 세그먼트로 대표시켜 세어 보기도 했으나, 두 적용 경로가
 * 모두 mixed 노드를 건너뛴다(스타일을 붙이면 구간 서식이 뭉개진다). 세기만 하면 (옛) ×N 배지와
 * '레이어 선택'이 손댈 수 없는 레이어를 가리키게 되므로 스캔도 같이 뺀다.
 */
function readNodeTypography(t: TextNode): {
  fontSize: number;
  family: string;
  style: string;
  lineHeight: LineHeight | typeof figma.mixed;
  letterSpacing: LetterSpacing | typeof figma.mixed;
} | null {
  if (t.fontSize === figma.mixed || t.fontName === figma.mixed) return null;
  return {
    fontSize: t.fontSize,
    family: t.fontName.family,
    style: t.fontName.style,
    lineHeight: t.lineHeight,
    letterSpacing: t.letterSpacing,
  };
}

/** 변수 description("150%" / "-2%")에서 % 숫자 추출. 별칭이면 Global까지 따라간다. */
async function percentFromVariableDescription(
  varId: string,
  cache: Map<string, Variable | null>,
): Promise<number | undefined> {
  let id: string | undefined = varId;
  const seen = new Set<string>();
  while (id && !seen.has(id)) {
    seen.add(id);
    let v = cache.get(id);
    if (v === undefined) {
      v = await figma.variables.getVariableByIdAsync(id);
      cache.set(id, v);
    }
    if (!v) return undefined;
    const desc = (v.description ?? '').trim();
    const m = /^(-?\d+(?:\.\d+)?)%$/.exec(desc);
    if (m) return roundN(Number(m[1]));
    const modeIds = Object.keys(v.valuesByMode);
    const raw = modeIds.length ? v.valuesByMode[modeIds[0]] : undefined;
    if (raw && typeof raw === 'object' && (raw as VariableAlias).type === 'VARIABLE_ALIAS') {
      id = (raw as VariableAlias).id;
      continue;
    }
    return undefined;
  }
  return undefined;
}

/** 노드에 행간/자간 변수가 묶여 있으면(해석값은 px) description의 %를 복구. */
async function percentFromNodeBinding(
  t: TextNode,
  field: 'lineHeight' | 'letterSpacing',
  cache: Map<string, Variable | null>,
): Promise<number | undefined> {
  const entry = t.boundVariables?.[field];
  if (!entry) return undefined;
  const alias = Array.isArray(entry) ? entry[0] : entry;
  if (!alias?.id) return undefined;
  return percentFromVariableDescription(alias.id, cache);
}

/** label 분류의 UI 역할(docs/text-style-krds.md §3.2-1). */
const UI_ROLES: ReadonlySet<string> = new Set(['button', 'chip', 'input', 'field', 'tab', 'checkbox', 'radio', 'toggle', 'search-bar', 'select', 'textarea', 'slider', 'label', 'segment']); // tab — ia-v4 TB-D6 · 폼 컨트롤 — B.84 · segment — B.86 LR-D38

/**
 * 글자 레이어가 UI 역할 안에 있나(docs/text-style-krds.md §3.2-1) — 부모부터 위로 올라가며
 * `dsRoleOwner`가 처음 값을 주는 조상에서 **멈추고**, 그 역할이 button · chip · input · field면 true.
 * 다른 역할이면 false(더 올라가지 않는다). 글자 레이어 자신은 `tab`일 때만 보고(TB-D7), 인스턴스 경계는 넘는다.
 */
function inUiRole(node: SceneNode, cache: Map<BaseNode, string | undefined>): boolean {
  const own = dsRoleOwner(node);
  if (own === 'tab' || own === 'segment') return true; // 글자만 탭 · 글자만 SegmentedControl의 글자 — 글자 자신의 역할(ia-v4 TB-D7 · LR-D38)
  let cur: BaseNode | null = node.parent;
  while (cur && cur.type !== 'PAGE' && cur.type !== 'DOCUMENT') {
    let role: string | undefined;
    if (cache.has(cur)) role = cache.get(cur);
    else {
      role = dsRoleOwner(cur as SceneNode);
      cache.set(cur, role);
    }
    if (role) return UI_ROLES.has(role);
    cur = cur.parent;
  }
  return false;
}

/** 선택 트리의 TEXT 노드에서 타이포 시그니처 수집. 부분 서식(mixed)은 스킵+경고.
   단위 우선순위: (1) 노드 지정 % (2) 묶인 변수의 description % (3) 텍스트 스타일 정의 % (4) px. */
export async function scanTextStyles(nodes: readonly SceneNode[]): Promise<TextScanResult> {
  const texts: TextNode[] = [];
  for (const n of nodes) walkText(n, texts);
  const samples: TextSample[] = [];
  const warnings = new Set<string>();
  const styleCache = new Map<string, TextStyle | null>();
  const varCache = new Map<string, Variable | null>();
  const styleOf = async (id: string): Promise<TextStyle | null> => {
    if (styleCache.has(id)) return styleCache.get(id) ?? null;
    const raw = await figma.getStyleByIdAsync(id);
    const st = raw && raw.type === 'TEXT' ? (raw as TextStyle) : null;
    styleCache.set(id, st);
    return st;
  };
  const ownerCache = new Map<BaseNode, string | undefined>();
  for (const node of texts) {
    const typo = readNodeTypography(node);
    if (!typo) {
      warnings.add(t('textStyle.warnMixed'));
      continue;
    }
    const fontSize = roundN(typo.fontSize);
    const { family, style } = { family: typo.family, style: typo.style };
    const lhMeas = measureLineHeight(fontSize, typo.lineHeight);
    let lineHeight = lhMeas.px;
    let lineHeightPercent = lhMeas.pct;
    const lsMeas = measureLetterSpacing(fontSize, typo.letterSpacing);
    let letterSpacing = lsMeas.px;
    let letterSpacingPercent = lsMeas.pct;

    // 변수 바인딩 → 해석 px만 남는 경우 description("%")으로 복구(스타일 없는 텍스트 포함).
    if (lineHeightPercent === 0) {
      const fromVar = await percentFromNodeBinding(node, 'lineHeight', varCache);
      if (fromVar !== undefined && fromVar > 0) {
        lineHeightPercent = fromVar;
        lineHeight = roundN((fontSize * fromVar) / 100);
      }
    }
    if (letterSpacingPercent === 0) {
      const fromVar = await percentFromNodeBinding(node, 'letterSpacing', varCache);
      if (fromVar !== undefined && fromVar !== 0) {
        letterSpacingPercent = fromVar;
        letterSpacing = roundN((fontSize * fromVar) / 100);
      }
    }

    // 이미 바인딩된 로컬 텍스트 스타일 id(혼합/없음=''). 재스캔 rename 앵커로 군집에 전달.
    const sid = node.textStyleId;
    const styleId = sid === figma.mixed ? '' : sid;
    if (styleId) {
      const st = await styleOf(styleId);
      if (st) {
        const stLh = measureLineHeight(fontSize, st.lineHeight);
        const stLs = measureLetterSpacing(fontSize, st.letterSpacing);
        if (lineHeightPercent === 0 && stLh.pct > 0) {
          lineHeightPercent = stLh.pct;
          lineHeight = stLh.px;
        }
        if (letterSpacingPercent === 0 && stLs.pct !== 0) {
          letterSpacingPercent = stLs.pct;
          letterSpacing = stLs.px;
        }
      }
    }
    let characters = '';
    try { characters = node.characters; } catch { characters = ''; }
    // HORIZONTAL 부모 = 행. 안쪽 H 행 단위 라벨 짝짓기용.
    let rowId: string | undefined;
    let indexInParent: number | undefined;
    const parent = node.parent;
    if (
      parent &&
      'layoutMode' in parent &&
      (parent as FrameNode).layoutMode === 'HORIZONTAL' &&
      'children' in parent
    ) {
      rowId = parent.id;
      indexInParent = parent.children.indexOf(node);
      if (indexInParent < 0) indexInParent = undefined;
    }
    // 굵기(ia-v4 §4.3 "굵기 값" — B.100 TY-D3): 정수일 때만(추출 굵기 줄과 같은 기준). 같은 군집은 글꼴 스타일이 같아 굵기도 같다.
    const fwRaw = (node as { fontWeight?: number | symbol }).fontWeight;
    const fontWeight = typeof fwRaw === 'number' && fwRaw > 0 && Number.isInteger(roundN(fwRaw)) ? roundN(fwRaw) : undefined;
    samples.push({
      fontSize, lineHeight, lineHeightPercent, letterSpacing, letterSpacingPercent, family, style,
      ...(fontWeight != null ? { fontWeight } : {}),
      layerName: node.name, styleId, characters, id: node.id, rowId, indexInParent,
      uiRole: inUiRole(node, ownerCache),
    });
  }
  return { samples, warnings: [...warnings], nodeById: new Map(texts.map((t) => [t.id, t])) };
}

/** 스타일/노드의 행간을 있는 그대로 px 환산(AUTO/혼합=0) — 값을 기록하는 경로용. */
function lhPxOf(fontSize: number, lh: LineHeight | typeof figma.mixed): number {
  if (lh === figma.mixed || lh.unit === 'AUTO') return 0;
  return lh.unit === 'PERCENT' ? roundN((fontSize * lh.value) / 100) : roundN(lh.value);
}
/** 행간이 %면 그 값(150 = 150%), 아니면 0. 등록 단위 결정·보존 판정의 단일 기준. */
function lhPctOf(lh: LineHeight | typeof figma.mixed): number {
  if (lh === figma.mixed || lh.unit !== 'PERCENT') return 0;
  return roundN(lh.value);
}
function lsPxOf(fontSize: number, ls: LetterSpacing | typeof figma.mixed): number {
  if (ls === figma.mixed) return 0;
  return ls.unit === 'PERCENT' ? roundN((fontSize * ls.value) / 100) : roundN(ls.value);
}
/** 자간이 %면 그 값(2 = 2%, 음수 가능), 아니면 0(px 원본). */
function lsPctOf(ls: LetterSpacing | typeof figma.mixed): number {
  if (ls === figma.mixed || ls.unit !== 'PERCENT') return 0;
  return roundN(ls.value);
}

/** 로컬 텍스트 스타일 → 시그니처 매칭용 목록(행간·자간 px 환산 + 원본 %). 스캔 후보의 '이미 등록' 인식에 사용. */
export async function scanExistingTextStyles(): Promise<ExistingTextStyle[]> {
  return (await figma.getLocalTextStylesAsync()).map(existingOf);
}

/** 로컬 텍스트 스타일 하나 → 시그니처 매칭 모양(scanExistingTextStyles가 쓴다 — `tsSig`와 같은 값). */
function existingOf(s: TextStyle): ExistingTextStyle {
  const fontSize = roundN(s.fontSize);
  const lineHeightPercent = lhPctOf(s.lineHeight);
  const letterSpacingPercent = lsPctOf(s.letterSpacing);
  return {
    id: s.id,
    name: s.name,
    fontSize,
    // 등록된 스타일은 사실이라 원값으로 잰다(applyExistingTextStyles의 인덱스와 같은 이유).
    // 스캔이 %로 등록해 둔 스타일은 lhPxOf가 %→px로 환산하므로 클러스터 측정값과 그대로 만난다.
    lineHeight: lhPxOf(fontSize, s.lineHeight),
    letterSpacing: lsPxOf(fontSize, s.letterSpacing),
    family: s.fontName.family,
    style: s.fontName.style,
    ...(lineHeightPercent ? { lineHeightPercent } : {}),
    ...(letterSpacingPercent !== 0 ? { letterSpacingPercent } : {}),
  };
}

/**
 * 글꼴 이름 → 값이 같은 Global STRING 변수(계층이 Global인 컬렉션 — 플러그인 Global · 사용자 Global 모두).
 * 여럿이면 플러그인 Global 먼저, 그다음 이름 순(IA v4 §4.3 "스타일의 글꼴 변수"). 없으면 undefined.
 */
async function globalFamilyVars(): Promise<(family: string) => Variable | undefined> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const vars = await figma.variables.getLocalVariablesAsync();
  const tiers = collectionTiers(cols, vars);
  const pluginGlobalId = ownedCollection(cols, 'global')?.id;
  const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
  const list = vars
    .filter((v) => v.resolvedType === 'STRING' && tiers.get(v.variableCollectionId) === 1)
    .sort((a, b) => {
      const pa = a.variableCollectionId === pluginGlobalId ? 0 : 1;
      const pb = b.variableCollectionId === pluginGlobalId ? 0 : 1;
      return pa - pb || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    });
  return (family) => list.find((v) => directValue(v, modeOf) === family);
}

export interface TextStyleResult {
  created: number;
  updated: number;
  bound: number;
  /** 화면 노드에 스타일을 붙인 수 — `applyExistingTextStyles`만 채운다(등록은 생성까지, 결정 2026-08-06). */
  applied: number;
  missing: string[];
  /** 경고가 아닌 알림(의도된 미바인딩 등). missing과 섞으면 정상 동작이 경고로 읽힌다. */
  notes: string[];
  /** 이번에 만들거나 고친 스타일 id(바로 연결이 이 스타일만 붙인다 — IA v4 §4.3 "타이포 등록"). */
  styleIds: string[];
  /** Global 줄이 없어 값만 넣은 스타일 수(ia-v4 §4.3 B.100 — `rowTokens`가 있을 때만 센다). */
  noRow?: number;
}

/* ---------- 텍스트 스타일 역할 변수(ia-v3 §2.12 12.12 N-D2 · N-D2a · N-D3) ---------- */

/** 변수의 새 규칙 표시(`dsl.textStep`) — 크기 단계로 지은 역할 변수면 그 단계 이름, 아니면 ''. 목 변수는 API가 없을 수 있다. */
function textStepOf(v: Variable | null | undefined): string {
  const fn = (v as unknown as { getPluginData?: (k: string) => string } | null | undefined)?.getPluginData;
  try {
    return typeof fn === 'function' ? fn.call(v, TEXT_STEP_KEY) || '' : '';
  } catch {
    return '';
  }
}

/** 텍스트 스타일 필드에 붙은 로컬 변수(없거나 지워졌으면 null). */
async function styleBoundVar(st: TextStyle, field: 'fontSize' | 'lineHeight' | 'letterSpacing'): Promise<Variable | null> {
  const a = (st.boundVariables as Record<string, VariableAlias | undefined> | undefined)?.[field];
  if (!a || typeof a !== 'object' || !a.id) return null;
  try {
    return await figma.variables.getVariableByIdAsync(a.id);
  } catch {
    return null;
  }
}

/** Semantic 계층 전부(플러그인 · 사용자)의 이름 → 값 키 · 변수(13.5 순서 — 사용자 컬렉션 먼저 · 목록 순), Global 이름(거울 판정). */
async function readSemanticIndex(): Promise<{ cols: VariableCollection[]; existing: Map<string, string[]>; byName: Map<string, { key: string; v: Variable }[]>; globalNames: Set<string> }> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const vars = await figma.variables.getLocalVariablesAsync();
  const tiers = collectionTiers(cols, vars);
  const owned = ownedIds(cols);
  const varById = new Map(vars.map((v) => [v.id, v]));
  const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
  const resolve = (v: Variable): VariableValue | undefined => {
    let cur: Variable | undefined = v;
    for (let i = 0; i < 12 && cur; i++) {
      const val: VariableValue | undefined = cur.valuesByMode[modeOf.get(cur.variableCollectionId) ?? ''];
      if (val && typeof val === 'object' && (val as VariableAlias).type === 'VARIABLE_ALIAS') cur = varById.get((val as VariableAlias).id);
      else return val;
    }
    return undefined;
  };
  const colIdx = new Map(cols.map((c, i) => [c.id, i]));
  const rank = (id: string): number => (owned.has(id) ? 1e6 : 0) + (colIdx.get(id) ?? 0);
  const existing = new Map<string, string[]>();
  const byName = new Map<string, { key: string; v: Variable }[]>();
  for (const v of vars.filter((x) => tiers.get(x.variableCollectionId) === 2).sort((a, b) => rank(a.variableCollectionId) - rank(b.variableCollectionId))) {
    const val = resolve(v);
    const k = typeof val === 'number' || typeof val === 'string' ? valueKey(val) : '';
    const arr = existing.get(v.name);
    if (!arr) existing.set(v.name, k ? [k] : []);
    else if (k && !arr.includes(k)) arr.push(k);
    byName.set(v.name, [...(byName.get(v.name) ?? []), { key: k, v }]);
  }
  const globalNames = pluginGlobalNames(cols, vars); // 거울 판정은 한 정의로(ia-v4 §2.9 S2-P4)
  return { cols, existing, byName, globalNames };
}

/** 텍스트 스타일 역할 변수 요청 하나 — 기본 이름 `{종류}/{step 또는 스타일 이름}` · 값(px). */
interface TextRoleReq {
  base: string;
  value: number;
  /** 크기 단계 이름 — 있으면 새 규칙(표시를 달고, 재사용은 표시 있는 변수만). */
  step?: string;
  /** 별칭 대상 Global을 찾을 토큰 이름(`createTokens`의 globalOf 키). */
  token: string;
}

/**
 * 역할 변수 최종 이름 · 변수(12.12 N-D2 — `assignNames`: 파일 Semantic = 차지, 같은 값 가족 = 재사용, 이름으로 덮어쓰지 않음).
 * 재사용: step 요청은 새 규칙 표시가 있는 같은 값 가족 변수만, step 없는 요청(스타일 이름 전체 — 옛 규칙)은 같은 이름 · 같은 값 변수만.
 * 곳 수 = 요청 수(스타일 수). 새로 만드는 변수는 플러그인 Semantic에, 별칭 = `globalOf(토큰)`, step 요청이면 표시(`dsl.textStep`).
 * 돌려주는 값은 reqs와 같은 순서 — 별칭 대상 Global이 없으면 v = null.
 */
async function placeTextRoleVars(reqs: readonly TextRoleReq[], globalOf: (token: string) => Variable | null | undefined): Promise<{ name: string; v: Variable | null }[]> {
  if (!reqs.length) return [];
  const idx = await readSemanticIndex();
  const stepBases = new Set(reqs.filter((r) => r.step).map((r) => r.base));
  const canReuse = (name: string, value: string, base: string): boolean => {
    if (idx.globalNames.has(name)) return false; // 거울(12.7)
    const step = stepBases.has(base);
    if (!step && name !== base) return false;
    const need = scopeForSemanticRole(base);
    return (idx.byName.get(name) ?? []).some(({ key, v }) => key === value && (!step || !!textStepOf(v)) && (!need || ((v.scopes ?? []) as string[]).includes('ALL_SCOPES') || need.every((x) => ((v.scopes ?? []) as string[]).includes(x))));
  };
  const names = assignNames(reqs.map((r) => ({ base: r.base, value: valueKey(r.value), count: 1 })), idx.existing, { canReuse });
  let col: VariableCollection | undefined;
  const made = new Map<string, Variable | null>();
  return reqs.map((r) => {
    const value = valueKey(r.value);
    const name = names.get(`${r.base}\u0000${value}`) ?? r.base;
    if (idx.existing.has(name)) {
      // 재사용 — 같은 값(step 요청이면 표시 있는) 변수, 13.5 순서 첫 번째
      const hit = (idx.byName.get(name) ?? []).find(({ key, v }) => key === value && (!r.step || !!textStepOf(v)));
      return { name, v: hit?.v ?? null };
    }
    if (made.has(name)) return { name, v: made.get(name) ?? null };
    const g = globalOf(r.token);
    if (!g) {
      made.set(name, null);
      return { name, v: null };
    }
    col ??= ensureOwnedCollection(idx.cols, 'semantic'); // 역할은 플러그인 Semantic에만
    const v = figma.variables.createVariable(name, col, g.resolvedType);
    for (const m of col.modes) v.setValueForMode(m.modeId, figma.variables.createVariableAlias(g));
    v.scopes = scopesForType(scopeForSemanticRole(name) ?? (scopesOf(g) as ScopeName[]), g.resolvedType as ResolvedType) as VariableScope[];
    if (r.step) {
      try {
        (v as unknown as { setPluginData?: (k: string, val: string) => void }).setPluginData?.(TEXT_STEP_KEY, r.step);
      } catch {
        /* 표시를 못 달아도 변수는 쓴다 */
      }
    }
    made.set(name, v);
    return { name, v };
  });
}

/**
 * 변수 보장 → 텍스트 스타일 upsert + 시맨틱 바인딩. 화면 연결은 하지 않는다.
 * 「등록 시 화면에 적용」 옵션 폐기(결정 2026-08-06) — 등록은 라이브러리를 만드는 일이고,
 * 화면에 붙이는 일은 「기존만 연결」(`applyExistingTextStyles`)이 맡는다. 한 버튼이 둘 다 하면
 * 되돌릴 때 무엇까지 되돌려야 하는지가 흐려진다.
 */
export async function createSemanticTextStyles(
  allSpecs: TextStyleSpec[],
  opts: { noVars?: boolean; varTokens?: readonly string[]; rowTokens?: readonly string[] } = {},
): Promise<TextStyleResult> {
  // noVars(도구 탭 "글자 변수도 만들어 붙이기" 끔 — ia-v4 §4.11a S-6c1 T-D17): 변수를 만들지도 · 붙이지도 · 떼지도 않는다.
  const noVars = opts.noVars === true;
  // 켠 속성만(ia-v4 §4.3 B.100 TY-D1 · TY-D2): varTokens(켠 Global 글자 줄 이름)에 그 값의 토큰 이름이 있는 속성만 변수를 만들고 붙인다.
  // varTokens가 없으면(도구 ③ 체크 켬) 다섯 모두 켬. 끈 속성은 만들지도 · 붙이지도 · 떼지도 않는다.
  const varSet = !noVars && opts.varTokens ? new Set(opts.varTokens) : null;
  const rowSet = !noVars && opts.rowTokens ? new Set(opts.rowTokens) : null;
  const on = (tok: string | null): boolean => !noVars && tok != null && (!varSet || varSet.has(tok));
  const fsTokOf = (v: number): string => numberTokenName('font-size', v);
  const lhTokOf = (v: number): string => numberTokenName('line-height', v);
  const lsTokOf = (v: number): string => numberTokenName('letter-spacing', v);
  const famTokOf = (family: string): string => `font-family/${family}`;
  const fwTokOf = (spec: TextStyleSpec): string | null => (spec.fontWeight != null ? numberTokenName('font-weight', spec.fontWeight) : null);
  const res: TextStyleResult = { created: 0, updated: 0, bound: 0, applied: 0, missing: [], notes: [], styleIds: [] };
  if (!allSpecs.length) return res;

  // 0) 재스캔 rename 준비: boundStyleId가 **실제로 존재하는** 스타일을 가리킬 때만 rename.
  //    역할 이름 변경(old→new) 시 시맨틱 별칭 `{category}/{role}`도 옮긴다(대상이 비어 있을 때만).
  //    대상 역할이 이미 있으면 이동을 건너뛰고, 아래 역할 변수 요청도 그 이름을 덮어쓰지 않는다(이름은 assignNames — 12.12 N-D2).
  const existing = await figma.getLocalTextStylesAsync();
  const styleById = new Map<string, TextStyle>(existing.map((s) => [s.id, s]));
  const styleByName = new Map<string, TextStyle>(existing.map((s) => [s.name, s]));
  // 유효 앵커: id로 스타일을 찾은 스펙만 rename(이름만). stale id는 이름 폴백·신규와 같이 취급.
  const anchoredStyle = (spec: TextStyleSpec): TextStyle | undefined =>
    spec.boundStyleId ? styleById.get(spec.boundStyleId) : undefined;
  // 글자 크기도 정수만(§2.11 11번 — A.18 3): 앵커 없는 소수 크기 스펙은 스타일 · 변수(글자 크기 · 줄 높이 · 자간 · 별칭)를
  // 만들지도 쓰지도 않는다(이름이 같은 스타일이 있어도). 앵커(이미 등록된 스타일)면 지금처럼 이름 맞춤 길.
  const specs: TextStyleSpec[] = [];
  for (const spec of allSpecs) {
    if (!anchoredStyle(spec) && !isIntegerSize(spec.fontSize)) {
      res.missing.push(t('textStyle.missDecimal', { name: spec.name, size: roundN(spec.fontSize) }));
      continue;
    }
    specs.push(spec);
  }
  /** 앵커된 스타일의 지금 글자 크기가 소수인가 — 그 크기의 변수를 만들지도, 없다고 알리지도 않는다. */
  const decimalAnchor = (st: TextStyle | undefined): boolean => !!st && !isIntegerSize(roundN(st.fontSize));

  // 대상 이름을 다른 스타일이 이미 쓰면 rename 충돌 — 이름·시맨틱·바인딩을 건드리지 않고 보고만.
  const renameBlocked = new Set<string>(); // boundStyleId (또는 name) 키
  const roleRenames: Array<{ from: string; to: string }> = [];
  const roleSpecs: TextStyleSpec[] = []; // roleRenames와 같은 순서 — 3단계 뒤 되돌림(docs/text-style-krds.md §6 "등록 순서")
  for (const spec of specs) {
    const st = anchoredStyle(spec);
    if (!st || st.name === spec.name) continue;
    const occupant = styleByName.get(spec.name);
    if (occupant && occupant.id !== st.id) {
      renameBlocked.add(spec.boundStyleId as string);
      res.missing.push(t('textStyle.missRename', { from: st.name, to: spec.name }));
      continue;
    }
    if (noVars) continue; // 변수 이름은 건드리지 않는다
    // 역할 변수 이름을 함께 바꾸는 것은 옛 규칙 변수(표시 없음 · 이름 = `font-size/{지금 이름}`)에 연결된 스타일만(12.12 N-D2).
    // 새 규칙 변수(표시 있음)는 여러 스타일이 쓰므로 이름을 바꾸지 않고, 연결도 그대로 둔다(새 단계 변수로 옮겨 연결하지 않는다).
    const fsBound = await styleBoundVar(st, 'fontSize');
    if (!fsBound || textStepOf(fsBound) || fsBound.name !== `font-size/${st.name}`) continue;
    roleRenames.push({ from: st.name, to: spec.name });
    roleSpecs.push(spec);
  }
  // 역할 변수 이름을 **먼저** 바꾼다 — 3단계가 `font-size/{새 이름}`으로 변수를 찾아 붙이므로(docs/text-style-krds.md §6
  // "등록 순서"). 공용 함수 `renameTextRoleVars`(직접 만든 변수 · 사용자 컬렉션은 건드리지 않음,
  // 최종 집합 밖의 다른 변수와 이름이 겹치면 건너뜀 — 기존 역할 토큰을 스캔 값으로 덮지 않기 위함).
  const roleMoved = roleRenames.length ? (await renameTextRoleVars(roleRenames)).moved : [];

  // 1) 변수 보장: 신규·수동 행만 스캔 스펙으로 Global/Semantic upsert.
  //    rename(유효 앵커)은 이름만 바꾸므로 역할 변수 요청에 넣지 않음 — 기존 역할 시맨틱을 덮어쓰지 않음.
  const tokens: DraftToken[] = [];
  const seen = new Set<string>();
  const pushTok = (t: DraftToken) => {
    if (!seen.has(t.name)) {
      seen.add(t.name);
      tokens.push(t);
    }
  };
  // 행간 토큰은 이름(=px)이 같아도 원본이 갈릴 수 있다(24px 역할 + 16px의 150% 역할).
  // description은 이름당 하나뿐이라 한쪽의 "150%"가 다른 역할의 내보내기까지 오염시키므로,
  // 원본이 어긋나면 px 스냅샷으로 통일하고(설명 없음) 알림만 남긴다.
  const lhTokens = new Map<string, DraftToken>();
  const pushLineHeightTok = (name: string, px: number, pct: number, fontSize: number) => {
    const prev = lhTokens.get(name);
    if (!prev) {
      const t: DraftToken =
        pct > 0
          ? { name, category: 'lineHeight', value: pct, unit: 'percent', fontSize, sources: ['lineHeight'] }
          : { name, category: 'lineHeight', value: px, unit: 'px', sources: ['lineHeight'] };
      lhTokens.set(name, t);
      pushTok(t);
      return;
    }
    const prevPct = prev.unit === 'percent' ? Number(prev.value) : 0;
    if (prevPct === pct && (pct === 0 || prev.fontSize === fontSize)) return; // 같은 원본 → 그대로
    prev.value = px;
    prev.unit = 'px';
    prev.fontSize = undefined;
    res.notes.push(t('textStyle.noteLhPx', { name }));
  };
  // 자간도 행간과 같이 이름(=px)이 같아도 원본이 갈릴 수 있다(0.32px 역할 + 16px의 2% 역할).
  const lsTokens = new Map<string, DraftToken>();
  const pushLetterSpacingTok = (name: string, px: number, pct: number, fontSize: number) => {
    const prev = lsTokens.get(name);
    if (!prev) {
      const t: DraftToken =
        pct !== 0
          ? { name, category: 'letterSpacing', value: pct, unit: 'percent', fontSize, sources: ['letterSpacing'] }
          : { name, category: 'letterSpacing', value: px, unit: 'px', sources: ['letterSpacing'] };
      lsTokens.set(name, t);
      pushTok(t);
      return;
    }
    const prevPct = prev.unit === 'percent' ? Number(prev.value) : 0;
    if (prevPct === pct && (pct === 0 || prev.fontSize === fontSize)) return; // 같은 원본 → 그대로
    prev.value = px;
    prev.unit = 'px';
    prev.fontSize = undefined;
    res.notes.push(t('textStyle.noteLsPx', { name }));
  };
  // 역할 변수 요청(12.12 N-D2) — 기본 이름은 크기 단계(`font-size/{step}`), step이 없으면 스타일 이름 전체(지금과 같음).
  // 최종 이름은 아래 placeTextRoleVars(assignNames)가 정한다 — 이름으로 덮어쓰지 않는다.
  const roleReqs: { spec: TextStyleSpec; cat: (typeof ROLE_VAR_CATS)[number]; req: TextRoleReq }[] = [];
  const pushAlias = (
    spec: TextStyleSpec,
    role: string,
    step: string | undefined,
    fontSize: number,
    lineHeight: number,
    letterSpacing: number,
    lineHeightPercent = 0,
    letterSpacingPercent = 0,
  ) => {
    const fsTok = fsTokOf(fontSize);
    if (on(fsTok)) {
      pushTok({ name: fsTok, category: 'fontSize', value: fontSize, sources: ['fontSize'] });
      roleReqs.push({ spec, cat: 'font-size', req: { base: `font-size/${role}`, value: fontSize, token: fsTok, ...(step ? { step } : {}) } });
    }
    // 행간·자간 변수는 **px 정수로 직접 지정된 스타일만**(A안). %는 스타일이 보관하고 변수를 만들지
    // 않는다 — 글자 크기마다 px가 달라 역할 하나에 변수 하나가 성립하지 않고(19.2·28.8 소수),
    // 스타일마다 변수가 생겨 49개까지 불었다(extract.ts 같은 자리의 설명 참고).
    if (lineHeight > 0 && lineHeightPercent === 0 && Number.isInteger(lineHeight) && on(lhTokOf(lineHeight))) {
      const lhName = lhTokOf(lineHeight);
      pushLineHeightTok(lhName, lineHeight, 0, fontSize);
      roleReqs.push({ spec, cat: 'line-height', req: { base: `line-height/${role}`, value: lineHeight, token: lhName, ...(step ? { step } : {}) } });
    }
    if (letterSpacing !== 0 && letterSpacingPercent === 0 && Number.isInteger(letterSpacing) && on(lsTokOf(letterSpacing))) {
      const lsName = lsTokOf(letterSpacing);
      pushLetterSpacingTok(lsName, letterSpacing, 0, fontSize);
      roleReqs.push({ spec, cat: 'letter-spacing', req: { base: `letter-spacing/${role}`, value: letterSpacing, token: lsName, ...(step ? { step } : {}) } });
    }
  };
  /** 스타일 → 최종 역할 변수 이름(3단계 연결이 이 표로 찾는다 — 12.12 N-D2). 없으면 `{종류}/{스타일 이름}`. */
  const finalOf = new Map<TextStyleSpec, Partial<Record<(typeof ROLE_VAR_CATS)[number], string>>>();
  for (const s of noVars ? [] : specs) {
    if (anchoredStyle(s)) continue; // rename: 스캔 값으로 시맨틱 upsert 금지
    pushAlias(s, s.step ?? s.name, s.step, s.fontSize, s.lineHeight, s.letterSpacing, s.lineHeightPercent ?? 0, s.letterSpacingPercent ?? 0);
  }
  // rename인데 이동/기존 모두 없어 시맨틱이 비면, 스타일 **현재 값**으로만 생성(스캔 오버라이드 아님).
  {
    const cols0 = await figma.variables.getLocalVariableCollectionsAsync();
    const semId0 = ownedCollection(cols0, 'semantic')?.id;
    const semNames = new Set<string>();
    if (semId0)
      for (const v of await figma.variables.getLocalVariablesAsync())
        if (v.variableCollectionId === semId0) semNames.add(v.name);
    for (const s of noVars ? [] : specs) {
      const st = anchoredStyle(s);
      if (!st) continue;
      // 새 규칙 변수(표시 있음)에 연결된 앵커는 그 연결을 그대로 둔다(12.12 N-D2 — 여러 스타일이 한 변수를 씀).
      const fsBound = await styleBoundVar(st, 'fontSize');
      if (fsBound && textStepOf(fsBound)) {
        const lhBound = await styleBoundVar(st, 'lineHeight');
        const lsBound = await styleBoundVar(st, 'letterSpacing');
        finalOf.set(s, { 'font-size': fsBound.name, ...(lhBound ? { 'line-height': lhBound.name } : {}), ...(lsBound ? { 'letter-spacing': lsBound.name } : {}) });
        continue;
      }
      if (semNames.has(`font-size/${s.name}`)) continue; // 이미 있음(이동됐거나 대상 역할 존재) → 덮지 않음
      if (decimalAnchor(st)) continue; // 소수 크기 앵커 — 이름 · 값 그대로, 변수는 만들지 않는다
      const fontSize = roundN(st.fontSize);
      // 스펙(스캔)이 아니라 **스타일의 현재 단위**가 기준 — 앵커 행은 타이포를 건드리지 않으므로. 앵커 스펙은 step이 없다(스타일 이름 전체).
      pushAlias(s, s.name, undefined, fontSize, lhPxOf(fontSize, st.lineHeight), lsPxOf(fontSize, st.letterSpacing), lhPctOf(st.lineHeight), lsPctOf(st.letterSpacing));
    }
  }
  // 굵기 Global(ia-v4 §4.3 "굵기 Global 만들기" — B.100 TY-D3): 켠 굵기만 크기 · 줄 높이 · 자간과 같은 길로 upsert하고 globalOf로 받는다.
  for (const s of noVars ? [] : specs) {
    const fwTok = fwTokOf(s);
    if (fwTok && on(fwTok)) pushTok({ name: fwTok, category: 'fontWeight', value: s.fontWeight as number, sources: ['fontWeight'] });
  }
  const made = tokens.length ? await createTokens(tokens, 16) : null;
  // 최종 이름 · 변수(재사용 또는 새로 만듦) — 스타일 → 이름 표와 이름 → 변수(3단계가 찾는다).
  const varOfName = new Map<string, Variable>();
  if (roleReqs.length) {
    const allVars = new Map((await figma.variables.getLocalVariablesAsync()).map((v) => [v.id, v]));
    const placed = await placeTextRoleVars(
      roleReqs.map((r) => r.req),
      (token) => {
        const id = made?.globalOf.get(token);
        return id ? allVars.get(id) : undefined;
      },
    );
    roleReqs.forEach((r, i) => {
      const p = placed[i];
      finalOf.set(r.spec, { ...(finalOf.get(r.spec) ?? {}), [r.cat]: p.name });
      if (p.v) varOfName.set(p.name, p.v);
    });
  }

  // 2) 시맨틱 변수 인덱스(이름→변수). 기존 텍스트 스타일 맵은 step 0에서 준비됨.
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const semId = ownedCollection(cols, 'semantic')?.id;
  const semByName = new Map<string, Variable>();
  if (semId)
    for (const v of await figma.variables.getLocalVariablesAsync())
      if (v.variableCollectionId === semId) semByName.set(v.name, v);
  const familyVarFor = await globalFamilyVars();
  const roleVar = (name: string): Variable | undefined => varOfName.get(name) ?? semByName.get(name);

  // 3) 텍스트 스타일 upsert + 시맨틱 바인딩. 유효 boundStyleId만 rename(이름만, 타이포 보존).
  //    이름 충돌로 막힌 rename은 스타일·바인딩을 그대로 두고 스킵(위에서 missing 보고됨).
  for (const spec of specs) {
    const anchored = anchoredStyle(spec);
    if (anchored && spec.boundStyleId && renameBlocked.has(spec.boundStyleId)) {
      continue; // 충돌 rename 보류 — 동명 스타일·잘못된 시맨틱 바인딩 방지
    }
    let style: TextStyle | undefined = anchored ?? styleByName.get(spec.name);
    const created = !style;
    // 앵커 id로 실제 스타일을 찾았을 때만 rename. stale boundStyleId는 이름 폴백/신규처럼 타이포 기록.
    const isRename = !!anchored;
    const setName = (st: TextStyle): void => {
      if (st.name === spec.name) return;
      styleByName.delete(st.name); // 옛 이름 인덱스 제거 — 이후 동명 행이 rename된 스타일을 가로채지 않도록.
      st.name = spec.name; // 신규=이름 지정 / 바인딩=rename (이름 쓰기는 글꼴 없이 된다)
    };
    // 스타일 하나의 오류로 단계가 멈추지 않게 — 그 행만 건너뛴다(IA v4 §4.3 "글꼴").
    try {
    // 피그마는 글꼴을 불러오지 않은 스타일에 값 쓰기를 막는다 — 쓰기 전에 글꼴부터(§4.3 "글꼴").
    let loaded: FontName | null = null;
    let regularFallback = false; // 글꼴 스타일을 못 불러와 Regular로 대신함 — 굵기 변수를 붙이지 않는다(B.100 "굵기 값")
    if (!isRename) {
      const wanted: FontName = { family: spec.family, style: spec.style };
      try {
        await figma.loadFontAsync(wanted);
        loaded = wanted;
      } catch {
        try {
          const fb: FontName = { family: spec.family, style: 'Regular' };
          await figma.loadFontAsync(fb);
          loaded = fb;
          regularFallback = true;
          res.missing.push(t('textStyle.missStyle', { name: spec.name, style: spec.style }));
        } catch {
          res.missing.push(t('textStyle.missFamily', { name: spec.name, family: spec.family }));
          continue; // 새 스타일은 아직 만들지 않았다 — 빈 스타일이 남지 않는다
        }
      }
    } else {
      // 이미 있는 스타일(앵커) — 지금 글꼴을 불러온다. Regular로 대신하지 않는다(타이포 보존).
      const fn = (style as TextStyle).fontName;
      try {
        await figma.loadFontAsync(fn);
      } catch {
        setName(style as TextStyle);
        res.missing.push(t('textStyle.missFontKeep', { name: spec.name, font: `${fn.family} ${fn.style}` }));
        styleByName.set(spec.name, style as TextStyle);
        continue; // 값 · 연결은 건너뛰고, updated · styleIds에도 넣지 않는다
      }
    }
    if (!style) style = figma.createTextStyle();
    setName(style);
    // 신규·수동 행: 타이포 전체 기록. rename: 이름만 바꾸되, 스캔이 %를 실어 오면
    // 예전에 px(+변수)로 굳은 스타일을 %로 교정한다(바인딩은 px 강제 → 반드시 해제).
    const lhPct = spec.lineHeightPercent ?? 0;
    const lsPct = spec.letterSpacingPercent ?? 0;
    // 속성마다 켬(ia-v4 §4.3 "켠 속성만(B.100)") — 앵커가 아니면 스펙 값, 앵커는 스타일의 지금 값(아래 연결 때 다시 본다).
    const fwTok = fwTokOf(spec);
    const fwOn = on(fwTok);
    let wroteFontName = false;
    if (!isRename && loaded) {
      // 이미 있는 스타일을 갱신할 때 끈 속성 칸에 변수가 붙어 있으면 그 칸에 값을 쓰지 않는다 — 쓰면 연결이 풀린다(떼지 않는다, T-D17 · B.100 TY-D2).
      // noVars는 다섯 모두 끔이라 지금과 같다. fontName은 끈 글꼴 · 끈 굵기 · fontStyle(플러그인이 붙이지 않는 칸) 칸 가운데 하나라도 붙어 있으면 쓰지 않는다.
      const bv: Record<string, unknown> = !created ? ((style.boundVariables ?? {}) as Record<string, unknown>) : {};
      const keep = (field: string, isOn: boolean): boolean => !!bv[field] && !isOn;
      if (!keep('fontFamily', on(famTokOf(spec.family))) && !keep('fontWeight', fwOn) && !bv.fontStyle) {
        style.fontName = loaded;
        wroteFontName = true;
      }
      if (!keep('fontSize', on(fsTokOf(spec.fontSize)))) style.fontSize = spec.fontSize;
      // 순서 주의: 값을 먼저 쓰고 바인딩은 나중 — 나중에 대입하면 바인딩이 풀린다.
      if (!keep('lineHeight', on(lhTokOf(spec.lineHeight))))
        style.lineHeight =
          spec.lineHeight > 0
            ? lhPct > 0
              ? { value: lhPct, unit: 'PERCENT' }
              : { value: spec.lineHeight, unit: 'PIXELS' }
            : { unit: 'AUTO' };
      // 원본이 %면 %로 등록(음수 가능). 0도 기록해 잔여 자간을 클리어한다.
      if (!keep('letterSpacing', on(lsTokOf(spec.letterSpacing))))
        style.letterSpacing =
          lsPct !== 0
            ? { value: lsPct, unit: 'PERCENT' }
            : { value: spec.letterSpacing, unit: 'PIXELS' };
    } else if (lhPct > 0 || lsPct !== 0) {
      // rename인데 스캔 %가 있으면 단위만 교정(폰트·크기는 기존 유지).
      //
      // 단, **이미 변수가 묶여 있으면 손대지 않는다**. 그 연결은 사용자가(또는 이 플러그인이
      // 지난 실행에서) 만든 명시적 사실이고, %는 px 값을 보고 세운 추측이다. 추측이 사실을
      // 지우면 되돌릴 방법이 없다 — 값을 안 바꾼 재스캔·재등록만으로 디자인 시스템 연결이
      // 끊기던 자리다. 바인딩이 없을 때만 단위를 교정한다.
      if (lhPct > 0) {
        if (style.boundVariables?.lineHeight) res.notes.push(t('textStyle.noteKeepLh', { name: spec.name, n: lhPct }));
        else style.lineHeight = { value: lhPct, unit: 'PERCENT' };
      }
      if (lsPct !== 0) {
        if (style.boundVariables?.letterSpacing) res.notes.push(t('textStyle.noteKeepLs', { name: spec.name, n: lsPct }));
        else style.letterSpacing = { value: lsPct, unit: 'PERCENT' };
      }
    }

    if (!noVars) {
      const bindRole = style.name; // rename 후 실제 이름(충돌 스킵은 위에서 continue)
      const fin = finalOf.get(spec) ?? {};
      // 맞춰 보는 값 — 앵커는 스타일의 지금 값, 아니면 스펙 값(B.100 "앵커").
      const fsNow = isRename ? roundN(style.fontSize) : spec.fontSize;
      const lhNow = isRename ? lhPxOf(fsNow, style.lineHeight) : spec.lineHeight;
      const lsNow = isRename ? lsPxOf(fsNow, style.letterSpacing) : spec.letterSpacing;
      const famNow = isRename ? style.fontName.family : spec.family;
      // Global 줄이 없는 값(B.100 — rowTokens가 있을 때만): 실제로 변수를 붙이려 했던 속성의 토큰 이름이 줄 목록에 없으면 이 스타일을 한 번 센다.
      let noRowHit = false;
      const target = (tok: string): void => {
        if (rowSet && !rowSet.has(tok)) noRowHit = true;
      };
      if (!(isRename && decimalAnchor(style))) target(fsTokOf(fsNow));
      if (on(fsTokOf(fsNow))) {
        const fsName = fin['font-size'] ?? `font-size/${bindRole}`;
        const fsVar = roleVar(fsName);
        if (fsVar) {
          style.setBoundVariable('fontSize', fsVar);
          res.bound++;
        } else if (!(isRename && decimalAnchor(style))) res.missing.push(t('textStyle.missVar', { name: bindRole, var: fsName }));
      }
      if (lhNow > 0 && Number.isInteger(lhNow) && lhPctOf(style.lineHeight) === 0) target(lhTokOf(lhNow));
      if ((spec.lineHeight > 0 || isRename) && on(lhTokOf(lhNow))) {
        // 지금 스타일에 들어 있는 단위가 기준 — 신규는 방금 쓴 값, rename은 교정 후 값.
        // Figma는 행간에 변수를 바인딩하면 단위를 PIXELS로 강제한다(실측). %를 지키려면 바인딩을 포기해야 하고,
        // 반대로 여기서 바인딩하면 사용자가 %로 만들어 둔 기존 스타일이 px로 뭉개진다.
        const pctNow = lhPctOf(style.lineHeight);
        if (pctNow > 0) {
          // 예전에 묶여 있던 px 변수가 남아 있으면 다시 풀린다(rename 교정 경로와 동일).
          if (style.boundVariables?.lineHeight) style.setBoundVariable('lineHeight', null);
          res.notes.push(t('textStyle.noteLhPct', { role: bindRole, n: pctNow }));
        } else {
          // rename은 스펙 lineHeight가 스캔값일 수 있어, 스타일에 바인딩할 시맨틱은 역할명 기준.
          // lineHeight>0인 신규만 필수; rename은 역할에 lh 별칭이 있으면 연결.
          const lhName = fin['line-height'] ?? `line-height/${bindRole}`;
          const lhVar = roleVar(lhName);
          if (lhVar) {
            style.setBoundVariable('lineHeight', lhVar);
            res.bound++;
          } else if (spec.lineHeight > 0 && Number.isInteger(spec.lineHeight) && !(isRename && decimalAnchor(style))) res.missing.push(t('textStyle.missVar', { name: bindRole, var: lhName })); // 소수 px는 변수를 안 만드는 게 규칙이라 누락이 아니다
        }
      }
      if (lsNow !== 0 && Number.isInteger(lsNow) && lsPctOf(style.letterSpacing) === 0) target(lsTokOf(lsNow));
      if ((spec.letterSpacing !== 0 || isRename) && on(lsTokOf(lsNow))) {
        // Figma는 자간 변수 바인딩도 PIXELS로 강제한다(행간과 동일). %를 지키려면 바인딩 생략.
        const lsPctNow = lsPctOf(style.letterSpacing);
        if (lsPctNow !== 0) {
          if (style.boundVariables?.letterSpacing) style.setBoundVariable('letterSpacing', null);
          res.notes.push(t('textStyle.noteLsPct', { role: bindRole, n: lsPctNow }));
        } else {
          const lsName = fin['letter-spacing'] ?? `letter-spacing/${bindRole}`;
          const lsVar = roleVar(lsName);
          if (lsVar) {
            style.setBoundVariable('letterSpacing', lsVar);
            res.bound++;
          } else if (spec.letterSpacing !== 0 && Number.isInteger(spec.letterSpacing) && !(isRename && decimalAnchor(style))) res.missing.push(t('textStyle.missVar', { name: bindRole, var: lsName }));
        }
      }
      // 글꼴 — 켰을 때만, 값이 같은 Global STRING 변수가 있으면 붙인다(IA v4 §4.3 "스타일의 글꼴 변수"). 없으면 만들지 않는다.
      target(famTokOf(famNow));
      if (on(famTokOf(famNow))) {
        const famVar = familyVarFor(style.fontName.family);
        if (famVar) {
          style.setBoundVariable('fontFamily', famVar);
          res.bound++;
        }
      }
      // 굵기(B.100 "굵기 값" · "굵기 Global 만들기") — Regular로 대신한 스타일 · fontName을 쓰지 않은 기존 스타일 ·
      // fontStyle 변수가 붙은 앵커는 붙이지 않는다(알림 없음). globalOf에 없으면 missVar.
      const fwAllowed = fwTok != null && !regularFallback && (isRename ? !style.boundVariables?.fontStyle : wroteFontName);
      if (fwAllowed) {
        target(fwTok as string);
        if (fwOn) {
          const id = made?.globalOf.get(fwTok as string);
          const fwVar = id ? await figma.variables.getVariableByIdAsync(id) : null;
          let ok = false;
          if (fwVar) {
            try {
              style.setBoundVariable('fontWeight', fwVar);
              res.bound++;
              ok = true;
            } catch {
              /* 피그마가 거절 — 아래 missVar로 알린다 */
            }
          }
          if (!ok) res.missing.push(t('textStyle.missVar', { name: bindRole, var: fwTok as string }));
        }
      }
      if (noRowHit) res.noRow = (res.noRow ?? 0) + 1;
    }
    res[created ? 'created' : 'updated']++;
    if (!res.styleIds.includes(style.id)) res.styleIds.push(style.id);
    styleByName.set(style.name, style);
    } catch (e) {
      // 도중 오류 — 쓴 값은 그대로(⌘Z 한 번에 단계 전체), 세지 않는다. 만든 스타일은 같은 이름 뒤 행이 또 만들지 않게 기억.
      res.missing.push(t('textStyle.missError', { name: spec.name, error: explainError(e instanceof Error ? e.message : String(e)).message }));
      if (style) styleByName.set(style.name, style);
    }
  }

  // 0단계에서 변수 이름을 바꿨는데 3단계에서 그 스타일 이름 바꾸기가 끝나지 않았으면(보류 · 이름을 쓰기 전 오류)
  // 그 스타일의 변수를 되돌린다 — 변수 이름만 바뀌고 스타일 이름은 그대로 남지 않게(docs/text-style-krds.md §6 "등록 순서").
  // missFontKeep은 이름을 바꾸므로 여기 걸리지 않는다.
  for (let i = 0; i < roleSpecs.length; i++) {
    const spec = roleSpecs[i];
    const st = anchoredStyle(spec);
    const ids = new Set(roleMoved.filter((m) => m.pair === i).map((m) => m.id));
    if (!st || !ids.size || st.name === spec.name) continue;
    const orig = roleRenames[i].from;
    await renameTextRoleVars([{ from: spec.name, to: orig }], { onlyIds: ids });
    const want = new Set(ROLE_VAR_CATS.map((c) => `${c}/${orig}`));
    const stuck: string[] = [];
    for (const id of ids) {
      const v = await figma.variables.getVariableByIdAsync(id);
      if (v && !want.has(v.name)) stuck.push(v.name);
    }
    if (stuck.length) res.missing.push(t('textStyle.missRoleStuck', { name: st.name, vars: stuck.join(', ') }));
  }

  // 화면 연결 단계는 여기 없다 — 「기존만 연결」이 시그니처로 붙인다(위 주석 참고).
  return res;
}

/* ============================================================
   이름 바꾸기 공용 — 최종 이름 집합 고정점 · 임시 이름 2단계 · 실패 되돌림(docs/text-style-krds.md §6 "등록 순서")
   역할 변수(renameTextRoleVars — 텍스트 스타일 등록이 쓴다)가 이 방식으로 바꾼다.
   ============================================================ */

/** 텍스트 스타일 등록이 스타일 이름으로 만드는 역할 변수 3종(`{종류}/{스타일 이름}`). */
const ROLE_VAR_CATS = ['font-size', 'line-height', 'letter-spacing'] as const;

/**
 * 최종 이름 집합으로 겹침 판정 — 이름을 하나라도 바꾸기 전에 끝낸다. (후보가 아닌 것의 지금 이름) ∪ (후보의 `to`)에서
 * `to`가 겹치는 후보를 빼고, 빠진 후보는 지금 이름(`from`)이 남으므로 더 빠지는 후보가 없을 때까지 반복한다(고정점).
 * 돌려주는 값 = 빠진 후보의 key.
 */
function finalNameTaken<K>(cands: readonly { key: K; from: string; to: string }[], others: readonly string[]): Set<K> {
  const out = new Set<K>();
  for (;;) {
    const count = new Map<string, number>();
    const add = (n: string): void => void count.set(n, (count.get(n) ?? 0) + 1);
    for (const n of others) add(n);
    for (const c of cands) add(out.has(c.key) ? c.from : c.to);
    let grew = false;
    for (const c of cands)
      if (!out.has(c.key) && (count.get(c.to) ?? 0) > 1) {
        out.add(c.key);
        grew = true;
      }
    if (!grew) return out;
  }
}

type RenameStatus = 'renamed' | 'error' | 'error-chain' | 'error-stuck';
interface RenameJob<K> {
  key: K;
  from: string;
  to: string;
  tmp: string;
  get(): string;
  set(name: string): void;
}

/**
 * 임시 이름 2단계로 바꾼다 — 모두 `tmp`로(1단계) → 모두 `to`로(2단계). 오류가 난 항목이 있으면 되돌릴 집합을
 * 닫힘으로 계산하고(오류 항목 + 그 `from`을 `to`로 원하던 항목 …) 그 집합을 다시 `tmp` → `from` 2단계로 되돌린다.
 * 직접 오류 = 'error', 함께 되돌림 = 'error-chain', 되돌리지 못함(끝난 뒤 이름이 `from`이 아님) = 'error-stuck'.
 */
function twoPhaseRename<K>(jobs: readonly RenameJob<K>[]): Map<K, RenameStatus> {
  const trySet = (j: RenameJob<K>, name: string): boolean => {
    try {
      j.set(name);
      return true;
    } catch {
      return false;
    }
  };
  const status = new Map<K, RenameStatus>();
  const failed = new Set<K>();
  for (const j of jobs) if (!trySet(j, j.tmp)) failed.add(j.key);
  for (const j of jobs) if (!failed.has(j.key) && !trySet(j, j.to)) failed.add(j.key);
  for (const j of jobs) status.set(j.key, 'renamed');
  if (!failed.size) return status;
  // 되돌릴 집합(닫힘) — 되돌려질 항목의 `from`을 `to`로 가진 항목도 함께(같은 이름이 둘 생기지 않게).
  const back = new Set(failed);
  for (let grew = true; grew; ) {
    grew = false;
    const reclaim = new Set(jobs.filter((j) => back.has(j.key)).map((j) => j.from));
    for (const j of jobs)
      if (!back.has(j.key) && reclaim.has(j.to)) {
        back.add(j.key);
        grew = true;
      }
  }
  const backJobs = jobs.filter((j) => back.has(j.key));
  const cur = (j: RenameJob<K>): string => {
    try {
      return j.get();
    } catch {
      return '';
    }
  };
  // 되돌림도 2단계 — 이미 `from`인 항목(1단계에서 실패해 그대로)은 옮기지 않는다.
  for (const j of backJobs) if (cur(j) !== j.from) trySet(j, j.tmp);
  for (const j of backJobs) if (cur(j) !== j.from) trySet(j, j.from);
  for (const j of backJobs) status.set(j.key, cur(j) !== j.from ? 'error-stuck' : failed.has(j.key) ? 'error' : 'error-chain');
  return status;
}

/** 변수 임시 이름 — 피그마 변수 이름에 못 쓰는 글자(`.` 등)가 id에 섞이지 않게 영숫자 · `_` · `-`만. */
const varTmpName = (id: string): string => `__dsl_tmp_${id.replace(/[^A-Za-z0-9_-]/g, '_')}`;

export interface RoleVarRenameResult {
  /** 바꾼 변수 수. */
  renamed: number;
  /** 최종 집합 밖의 다른 변수와 이름이 겹쳐 건너뛴 변수 수(그 스타일은 옛 이름의 변수에 묶인 채로 남는다). */
  taken: number;
  /** 바꾸기 오류로 되돌린 변수 수(error · error-chain · error-stuck). */
  error: number;
  /** 되돌리지 못한 변수의 지금 이름. */
  stuck: string[];
  /** 바꾼 변수 id와 그 짝의 순번(pairs 안) — 등록 경로의 되돌림(docs/text-style-krds.md §6 "등록 순서")이 쓴다. */
  moved: { id: string; pair: number }[];
}

/**
 * 역할 변수 `font-size/{from}` · `line-height/{from}` · `letter-spacing/{from}`을 `{to}`로 바꾼다
 * (docs/text-style-krds.md §6 "등록 순서"). 플러그인 Semantic 컬렉션 안에서만 — 사용자 컬렉션 · 직접 만든 변수(`isManualVar`)는
 * 건드리지 않는다. 바꾸는 방식은 최종 이름 집합 고정점 · 임시 이름 2단계 · 실패 시 되돌림.
 * `onlyIds`를 주면 그 변수만(등록 경로의 되돌림이 0단계에서 옮긴 변수만 되돌린다).
 */
export async function renameTextRoleVars(
  pairs: readonly { from: string; to: string }[],
  opts: { onlyIds?: ReadonlySet<string> } = {},
): Promise<RoleVarRenameResult> {
  const res: RoleVarRenameResult = { renamed: 0, taken: 0, error: 0, stuck: [], moved: [] };
  if (!pairs.length) return res;
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const semId = ownedCollection(cols, 'semantic')?.id;
  if (!semId) return res;
  const vars = (await figma.variables.getLocalVariablesAsync()).filter((v) => v.variableCollectionId === semId);
  const byName = new Map<string, Variable>();
  for (const v of vars) if (!byName.has(v.name)) byName.set(v.name, v);
  const cands: { key: string; from: string; to: string; v: Variable; pair: number }[] = [];
  const picked = new Set<string>();
  pairs.forEach((p, pair) => {
    if (p.from === p.to) return;
    for (const cat of ROLE_VAR_CATS) {
      const v = byName.get(`${cat}/${p.from}`);
      // 새 규칙 변수(표시 있음 — 크기 단계 이름, 여러 스타일이 씀)는 스타일 이름을 따라가지 않는다(12.12 N-D2).
      if (!v || picked.has(v.id) || isManualVar(v) || textStepOf(v) || (opts.onlyIds && !opts.onlyIds.has(v.id))) continue;
      picked.add(v.id);
      cands.push({ key: v.id, from: v.name, to: `${cat}/${p.to}`, v, pair });
    }
  });
  if (!cands.length) return res;
  const taken = finalNameTaken(cands, vars.filter((v) => !picked.has(v.id)).map((v) => v.name));
  res.taken = taken.size;
  const live = cands.filter((c) => !taken.has(c.key));
  const status = twoPhaseRename(
    live.map((c) => ({
      key: c.key,
      from: c.from,
      to: c.to,
      tmp: varTmpName(c.v.id),
      get: () => c.v.name,
      set: (n: string) => {
        c.v.name = n;
      },
    })),
  );
  for (const c of live) {
    const st = status.get(c.key);
    if (st === 'renamed') {
      res.renamed++;
      res.moved.push({ id: c.v.id, pair: c.pair });
    } else {
      res.error++;
      if (st === 'error-stuck') res.stuck.push(c.v.name);
    }
  }
  return res;
}

/** [기존 스타일 연결] 결과(IA v3 §4.6). skipped = 건너뛴 텍스트 레이어 수 = skipReasons 합. */
export interface ApplyTextStylesResult {
  applied: number;
  skipped: number;
  skipReasons: Record<TextStyleSkipReason, number>;
  /** 스타일을 붙인 글자 id(applyTextStyleRows만 — 메인 단위 수를 셀 때). */
  appliedIds?: string[];
}

/** 텍스트 스타일 비교 키 — 스타일이 정하는 모든 글자 속성(§2.11). 숫자는 소수 2자리. */
interface TypoFields {
  fontSize: number;
  fontName: FontName;
  lineHeight: LineHeight | typeof figma.mixed;
  letterSpacing: LetterSpacing | typeof figma.mixed;
  textCase?: TextCase | typeof figma.mixed;
  textDecoration?: TextDecoration | typeof figma.mixed;
  paragraphSpacing?: number;
  paragraphIndent?: number;
}

/**
 * 스타일·글자 모두 같은 식으로 키를 만든다. 줄 높이·자간은 px로 환산해 비교한다 —
 * 단위만 다르고 실제 높이가 같으면 같다(16px 글자의 24px ↔ 150%). 원값을 그대로 환산하고
 * 추측(PIXELS 150 → 150%)은 하지 않는다: 숫자를 다른 단위로 읽어야만 맞는 경우는 모양이 달라진다.
 * 없는 필드(오래된 목·환경)는 기본값(ORIGINAL · NONE · 0 · 0)으로 본다.
 */
function typoKey(t: TypoFields): string {
  const fontSize = roundN(t.fontSize);
  const lh = t.lineHeight !== figma.mixed && t.lineHeight && t.lineHeight.unit === 'AUTO' ? 'auto' : String(lhPxOf(fontSize, t.lineHeight));
  return [
    fontSize,
    lh,
    lsPxOf(fontSize, t.letterSpacing),
    t.fontName.family,
    t.fontName.style,
    t.textCase ?? 'ORIGINAL',
    t.textDecoration ?? 'NONE',
    roundN(t.paragraphSpacing ?? 0),
    roundN(t.paragraphIndent ?? 0),
  ].join('|');
}

/** 이 텍스트가 섞인 서식인가(구간마다 크기·글꼴·줄 높이·자간·대소문자·밑줄이 다름). */
function isMixedTypography(t: TextNode): boolean {
  return (
    t.fontSize === figma.mixed ||
    t.fontName === figma.mixed ||
    t.lineHeight === figma.mixed ||
    t.letterSpacing === figma.mixed ||
    (t as { textCase?: unknown }).textCase === figma.mixed ||
    (t as { textDecoration?: unknown }).textDecoration === figma.mixed
  );
}

/** 텍스트 스타일이 정하는 글자 속성 중 변수를 붙일 수 있는 것(IA v4 §2.3-6의 8가지). */
const STYLE_TEXT_VAR_FIELDS = ['fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'letterSpacing', 'lineHeight', 'paragraphSpacing', 'paragraphIndent'] as const;

/**
 * 스타일을 붙이기 직전 — 그 글자의 글자 속성 변수 연결을 모두 뗀다(전체 · 구간, IA v4 §2.3-6).
 * 값이 스타일과 같은 글자만 오므로 모습은 바뀌지 않는다. 구간 연결을 풀려면 글꼴이 불려 있어야 한다(부르는 쪽이 부른다).
 */
function unbindStyleTextVars(t: TextNode): void {
  const bv = (t as unknown as { boundVariables?: Record<string, unknown> }).boundVariables;
  if (!bv) return;
  const len = typeof t.characters === 'string' ? t.characters.length : 0;
  const node = t as unknown as {
    setBoundVariable?: (f: string, v: null) => void;
    setRangeBoundVariable?: (s: number, e: number, f: string, v: null) => void;
  };
  for (const f of STYLE_TEXT_VAR_FIELDS) {
    const e = bv[f];
    if (!(Array.isArray(e) ? e.length > 0 : !!e)) continue;
    if (len > 0 && node.setRangeBoundVariable) node.setRangeBoundVariable(0, len, f, null);
    try {
      node.setBoundVariable?.(f, null);
    } catch {
      /* 구간으로 이미 뗐다 — 전체 연결이 없는 속성은 피그마가 거절할 수 있다 */
    }
  }
}

/** 이 글자의 모든 글꼴을 불러온다(구간 연결 풀기 · 스타일 붙이기 전). */
async function loadTextFonts(t: TextNode, loaded: Set<string>): Promise<void> {
  const len = typeof t.characters === 'string' ? t.characters.length : 0;
  const fonts: FontName[] =
    len > 0 && typeof (t as { getRangeAllFontNames?: unknown }).getRangeAllFontNames === 'function'
      ? t.getRangeAllFontNames(0, len)
      : t.fontName !== figma.mixed
        ? [t.fontName as FontName]
        : [];
  for (const fn of fonts) {
    const k = `${fn.family} ${fn.style}`;
    if (loaded.has(k)) continue;
    await figma.loadFontAsync(fn);
    loaded.add(k);
  }
}

/** 글자 변수 연결을 떼고 스타일을 붙인다(IA v4 §2.3-6). 글꼴을 못 불러오면 던진다. */
async function attachTextStyle(t: TextNode, styleId: string, loaded: Set<string>): Promise<void> {
  await loadTextFonts(t, loaded);
  unbindStyleTextVars(t);
  await t.setTextStyleIdAsync(styleId);
}

/** 텍스트 스타일이 붙어 있는가(원격 스타일·일부 구간(mixed) 포함). */
function hasTextStyle(t: TextNode): boolean {
  const id = (t as { textStyleId?: unknown }).textStyleId;
  return id === figma.mixed || (typeof id === 'string' && id !== '');
}

/** 조상 중에 인스턴스가 있는가(선택 루트가 인스턴스 안쪽인 경우). */
function insideInstance(node: SceneNode): boolean {
  for (let p: BaseNode | null = node.parent; p; p = p.parent) if (p.type === 'INSTANCE') return true;
  return false;
}

/**
 * 적용만(생성 없음, IA v3 §4.6): 선택 텍스트를 모든 글자 속성이 같은 **기존** 로컬 스타일에 연결한다.
 * 건너뛰는 글자(§2.11): 이미 텍스트 스타일이 있음 · 인스턴스 안쪽 ·
 * 서식이 섞임 · 같은 스타일이 없음 · 같은 모양 스타일이 둘 이상. 글자 변수가 붙은 글자는 연결을 떼고 붙인다(IA v4 §2.3-6). 스타일·변수는 만들거나 고치지 않는다.
 */
/** 텍스트 스타일 미리보기의 줄 — 스타일 하나와 붙을 글자 레이어들(IA v4 §4.2). */
export interface TextStylePlanRow {
  styleId: string;
  name: string;
  nodeIds: string[];
}
/** 노드가 있는 페이지(없으면 null). */
function pageOfNode(n: BaseNode): PageNode | null {
  let p: BaseNode | null = n;
  while (p && p.type !== 'PAGE') p = p.parent;
  return (p as PageNode | null) ?? null;
}

/**
 * 원격 목록(IA v4 §4.2 B.40 RT-D1) — 현재 페이지와 루트가 있는 페이지들의 글자에 글자 전체로 붙은 원격 텍스트 스타일
 * (+ extraIds — 다시 확인의 줄 스타일). 현재 페이지가 아니면 훑기 전에 loadAsync(dynamic-page).
 * 비용(받아들임): 그 페이지들의 모든 글자를 훑는다.
 */
export async function remoteTextStyles(roots: readonly BaseNode[], extraIds: readonly string[] = []): Promise<TextStyle[]> {
  const cur = (figma as { currentPage?: PageNode }).currentPage;
  const pages = new Set<PageNode>();
  if (cur) pages.add(cur);
  for (const r of roots) {
    const pg = pageOfNode(r);
    if (pg) pages.add(pg);
  }
  const ids = new Set<string>(extraIds.filter((x) => typeof x === 'string' && x !== ''));
  for (const pg of pages) {
    if (typeof (pg as { findAllWithCriteria?: unknown }).findAllWithCriteria !== 'function') continue; // 테스트 목
    if (pg !== cur) {
      try { await pg.loadAsync(); } catch { /* 이미 불렸거나 동적 페이지가 아님 */ }
    }
    for (const t of pg.findAllWithCriteria({ types: ['TEXT'] })) {
      const id = (t as { textStyleId?: unknown }).textStyleId;
      if (typeof id === 'string' && id !== '') ids.add(id); // 구간마다 다른 스타일(figma.mixed)은 모으지 않는다
    }
  }
  const out: TextStyle[] = [];
  for (const id of ids) {
    try {
      const st = await figma.getStyleByIdAsync(id);
      if (st && st.type === 'TEXT' && (st as { remote?: boolean }).remote) out.push(st as TextStyle);
    } catch {
      /* 없는 스타일 */
    }
  }
  return out;
}

/**
 * 스타일 키 인덱스(같은 키 2개 이상 = 같은 모양 스타일이 여럿 → 모호, null).
 * 로컬을 먼저 넣고, 원격(B.40)은 그 키에 로컬이 없을 때만 — 원격끼리 다른 스타일이 둘 이상이면 모호.
 */
async function textStyleIndex(remote: readonly TextStyle[] = []): Promise<Map<string, TextStyle | null>> {
  const styleByKey = new Map<string, TextStyle | null>();
  for (const s of await figma.getLocalTextStylesAsync()) {
    const k = typoKey(s as unknown as TypoFields);
    styleByKey.set(k, styleByKey.has(k) ? null : s);
  }
  const localKeys = new Set(styleByKey.keys());
  for (const s of remote) {
    const k = typoKey(s as unknown as TypoFields);
    if (localKeys.has(k)) continue; // 로컬 우선(RT-D3)
    const ex = styleByKey.get(k);
    if (ex === undefined) styleByKey.set(k, s);
    else if (ex && ex.id !== s.id) styleByKey.set(k, null);
  }
  return styleByKey;
}
/** 루트들 안의 글자 — 인스턴스 밖(texts)과 안쪽(inInstance)으로 나눈다(계획 · 바로 연결 공통). */
function planTexts(nodes: readonly SceneNode[]): { texts: TextNode[]; inInstance: TextNode[] } {
  const texts: TextNode[] = [];
  const inInstance: TextNode[] = [];
  for (const n of nodes) {
    if (insideInstance(n)) walkText(n, inInstance);
    else walkText(n, texts, inInstance);
  }
  return { texts, inInstance };
}
/** 이 글자에 붙일 수 있는 스타일(없으면 건너뜀 사유). */
function textStyleFor(t: TextNode, styleByKey: Map<string, TextStyle | null>): TextStyle | TextStyleSkipReason {
  if (hasTextStyle(t)) return 'hasStyle';
  // 글자 변수가 붙어 있어도 후보다 — 붙일 때 그 연결을 뗀다(IA v4 §2.3-6).
  if (isMixedTypography(t)) return 'mixed';
  const hit = styleByKey.get(typoKey(t as unknown as TypoFields));
  if (hit === undefined) return 'noStyle';
  if (hit === null) return 'ambiguous'; // 같은 모양 스타일 2개 이상 → 어느 것에 붙일지 모호
  return hit;
}
/**
 * 기존 스타일 연결 미리보기(IA v4 §4.2) — 쓰지 않고 스타일별로 붙을 글자를 모은다.
 * 사유는 레이어 단위로 센다(연결 화면 건너뜀 칩 "레이어 n개").
 */
export async function planExistingTextStyles(nodes: readonly SceneNode[]): Promise<{ rows: TextStylePlanRow[]; skipReasons: Record<TextStyleSkipReason, number>; newKeys: number }> {
  const skipReasons: Record<TextStyleSkipReason, number> = { hasStyle: 0, noStyle: 0, ambiguous: 0, mixed: 0, instance: 0 };
  let __t = Date.now();
  const __lap = (n: string): void => { const x = Date.now(); perfLog(`planExistingTextStyles · ${n}`, x - __t); __t = x; };
  const __remote = await remoteTextStyles(nodes);
  __lap(`remoteTextStyles n=${__remote.length}`);
  const styleByKey = await textStyleIndex(__remote);
  __lap('textStyleIndex');
  const { texts, inInstance } = planTexts(nodes);
  __lap(`planTexts texts=${texts.length}`);
  skipReasons.instance += inInstance.length;
  const rows = new Map<string, TextStylePlanRow>();
  const noStyle: TextNode[] = [];
  for (const t of texts) {
    const r = textStyleFor(t, styleByKey);
    if (typeof r === 'string') { skipReasons[r]++; if (r === 'noStyle') noStyle.push(t); continue; }
    const row = rows.get(r.id) ?? { styleId: r.id, name: r.name, nodeIds: [] };
    row.nodeIds.push(t.id);
    rows.set(r.id, row);
  }
  __lap('textStyleFor loop');
  const __nk = await newTextStyleKeys(noStyle);
  __lap(`newTextStyleKeys noStyle=${noStyle.length}`);
  return { rows: [...rows.values()], skipReasons, newKeys: __nk };
}
/**
 * 새 Text Style 줄의 u(IA v4 §4.1b B.101 HS-D4) — 같은 값 스타일이 없는 글자의 서로 다른 `tsSig` 수.
 * 만들기 Text Style 탭과 같은 열쇠 · 환산(스캔 표본과 같음 — 줄 높이 AUTO = 0, 변수 description의 % 복구).
 * 소수 크기(`isIntegerSize` 아님)와 기존 로컬 스타일과 `tsSig`가 같은 글자(탭에서 "있음")는 뺀다.
 */
async function newTextStyleKeys(texts: readonly TextNode[]): Promise<number> {
  if (!texts.length) return 0;
  const local = new Set((await figma.getLocalTextStylesAsync()).map((s) => tsSig(existingOf(s))));
  const varCache = new Map<string, Variable | null>();
  const keys = new Set<string>();
  for (const node of texts) {
    const typo = readNodeTypography(node);
    if (!typo) continue;
    const fontSize = roundN(typo.fontSize);
    if (!isIntegerSize(fontSize)) continue;
    const lhMeas = measureLineHeight(fontSize, typo.lineHeight);
    let lineHeight = lhMeas.px;
    if (lhMeas.pct === 0) {
      const fromVar = await percentFromNodeBinding(node, 'lineHeight', varCache);
      if (fromVar !== undefined && fromVar > 0) lineHeight = roundN((fontSize * fromVar) / 100);
    }
    const lsMeas = measureLetterSpacing(fontSize, typo.letterSpacing);
    let letterSpacing = lsMeas.px;
    if (lsMeas.pct === 0) {
      const fromVar = await percentFromNodeBinding(node, 'letterSpacing', varCache);
      if (fromVar !== undefined && fromVar !== 0) letterSpacing = roundN((fontSize * fromVar) / 100);
    }
    const sig = tsSig({ fontSize, lineHeight, letterSpacing, family: typo.family, style: typo.style });
    if (!local.has(sig)) keys.add(sig);
  }
  return keys.size;
}
/**
 * 켠 스타일 줄만 붙인다(IA v4 §4.2 — 연결 직전 다시 확인). 그 사이 스타일이 붙었거나 값이 달라진 글자는 건너뛴다.
 * 반환: 붙인 레이어 수 · 건너뛴 사유.
 */
export async function applyTextStyleRows(rows: readonly { styleId: string; nodeIds: readonly string[] }[], index?: Map<string, TextStyle | null>): Promise<ApplyTextStylesResult> {
  const skipReasons: Record<TextStyleSkipReason, number> = { hasStyle: 0, noStyle: 0, ambiguous: 0, mixed: 0, instance: 0 };
  const res: ApplyTextStylesResult = { applied: 0, skipped: 0, skipReasons };
  // 글자를 먼저 읽는다 — 다시 확인의 원격 목록 루트 = 줄의 글자 + 줄의 스타일 id(B.40 — APPLY_SELECTED에는 기준이 없다)
  const nodeById = new Map<string, BaseNode | null>();
  for (const row of rows) for (const id of row.nodeIds) if (!nodeById.has(id)) nodeById.set(id, await figma.getNodeByIdAsync(id).catch(() => null));
  const styleByKey = index ?? (await textStyleIndex(await remoteTextStyles([...nodeById.values()].filter((n): n is BaseNode => !!n), rows.map((r) => r.styleId))));
  const loaded = new Set<string>();
  for (const row of rows) {
    for (const id of row.nodeIds) {
      const t = nodeById.get(id) ?? null;
      if (!t || t.type !== 'TEXT') { skipReasons.noStyle++; res.skipped++; continue; }
      const r = textStyleFor(t as TextNode, styleByKey);
      if (typeof r === 'string' || r.id !== row.styleId) { skipReasons[typeof r === 'string' ? r : 'noStyle']++; res.skipped++; continue; }
      try {
        await attachTextStyle(t as TextNode, r.id, loaded);
        res.applied++;
        (res.appliedIds ??= []).push(id);
      } catch {
        /* 폰트를 못 불러옴 */
      }
    }
  }
  return res;
}

/**
 * 만들기 Text Style 탭(IA v4 §4.2 B.40 RT-D5) — 로컬 앵커 없는 묶음 가운데 표본 글자가 모두 같은 원격 스타일 하나로
 * 정해지는 묶음을 뺀다. 정해짐 = 인스턴스 안쪽이 아니고, 그 원격 스타일이 붙어 있으며 typoKey도 같거나,
 * 스타일이 없고 연결의 인덱스(로컬 우선 · 같은 키 원격 둘 이상이면 모호)가 그 원격 스타일을 고름.
 */
export async function dropRemoteClusters<C extends { nodeIds?: string[] }>(
  clusters: C[],
  nodeById: ReadonlyMap<string, TextNode>,
  roots: readonly SceneNode[],
  anchored: (c: C) => boolean,
): Promise<C[]> {
  const remote = await remoteTextStyles(roots);
  if (!remote.length) return clusters;
  const index = await textStyleIndex(remote);
  const keyOfRemote = new Map(remote.map((r) => [r.id, typoKey(r as unknown as TypoFields)]));
  const resolved = (t: TextNode): string | null => {
    if (insideInstance(t)) return null;
    const sid = (t as { textStyleId?: unknown }).textStyleId;
    if (typeof sid === 'string' && sid !== '') {
      if (!keyOfRemote.has(sid) || isMixedTypography(t)) return null;
      return typoKey(t as unknown as TypoFields) === keyOfRemote.get(sid) ? sid : null;
    }
    const r = textStyleFor(t, index);
    return typeof r !== 'string' && keyOfRemote.has(r.id) ? r.id : null;
  };
  return clusters.filter((c) => {
    if (anchored(c)) return true;
    const ids = c.nodeIds ?? [];
    if (!ids.length) return true;
    let one: string | null = null;
    for (const id of ids) {
      const t = nodeById.get(id);
      const got = t ? resolved(t) : null;
      if (!got || (one && one !== got)) return true;
      one = got;
    }
    return false;
  });
}

/**
 * 텍스트 스타일 후보 판정(연결의 "텍스트 스타일이 먼저" — IA v4 §4.2 · §4.3 `APPLY.skipTextStyleNodes`).
 * `planExistingTextStyles`가 줄에 넣을 글자(인스턴스 밖 · 붙일 로컬 스타일이 하나로 정해짐)면 true.
 */
export async function textStyleCandidateTest(roots: readonly SceneNode[] = []): Promise<(t: TextNode) => boolean> {
  // 선택에 글자가 없으면 판정할 글자도 없다 — 페이지 전체 글자를 훑는 원격 스타일 목록(`remoteTextStyles`)을 읽지 않는다(선택이 바뀔 때마다 도는 EXTRACT 비용).
  // 찾아보는 함수가 없는 노드(테스트 목)는 글자가 있다고 본다.
  const hasText = roots.some((r) => r.type === 'TEXT' || (typeof (r as { findAllWithCriteria?: unknown }).findAllWithCriteria === 'function' ? (r as ChildrenMixin).findAllWithCriteria({ types: ['TEXT'] }).length > 0 : 'children' in r));
  if (roots.length && !hasText) return () => false;
  const styleByKey = await textStyleIndex(await remoteTextStyles(roots));
  return (t) => !insideInstance(t) && typeof textStyleFor(t, styleByKey) !== 'string';
}

/** 타이포 등록 · 바로 연결 결과(IA v4 §4.3 "타이포 등록"). */
export interface ApplyRegisteredResult {
  applied: number;
  /** 스타일을 붙인 글자 id(메인 단위 수를 셀 때 — ia-v3 §2.11 11번 ②). */
  appliedIds?: string[];
  applySkipped: number;
  applyReasons: Record<TextStyleApplySkipReason, number>;
}

/**
 * 방금 등록 · 갱신한 스타일(styleIds)만 roots 안 글자에 붙인다(IA v4 §4.3 "타이포 등록" — 연결 화면과 같은 계획 ·
 * §2.3-6대로 글자 변수 연결을 떼고). 세는 범위는 값(`typoKey`)이 그 스타일과 같은 글자뿐: 이미 바로 그 스타일이
 * 붙은 글자는 세지 않고, 못 붙인 글자는 다른 스타일이 붙음(hasStyle) · 인스턴스 안쪽(instance) · 같은 모양 스타일
 * 여럿(ambiguous)으로 센다. 서식이 섞인 글자는 값이 하나로 정해지지 않아 범위 밖이다.
 */
export async function applyRegisteredTextStyles(roots: readonly SceneNode[], styleIds: readonly string[]): Promise<ApplyRegisteredResult> {
  const applyReasons: Record<TextStyleApplySkipReason, number> = { hasStyle: 0, instance: 0, ambiguous: 0 };
  const out: ApplyRegisteredResult = { applied: 0, applySkipped: 0, applyReasons };
  if (!styleIds.length) return out;
  const ids = new Set(styleIds);
  // 방금 스타일의 값 열쇠 → 스타일 id
  const idByKey = new Map<string, string>();
  for (const st of await figma.getLocalTextStylesAsync()) if (ids.has(st.id)) idByKey.set(typoKey(st as unknown as TypoFields), st.id);
  if (!idByKey.size) return out;
  const keyOf = (t: TextNode): string | undefined => (isMixedTypography(t) ? undefined : typoKey(t as unknown as TypoFields));
  const plan = planTexts(roots);
  const skipped = (k: TextStyleApplySkipReason): void => {
    applyReasons[k]++;
    out.applySkipped++;
  };
  for (const t of plan.inInstance) if (idByKey.has(keyOf(t) ?? '\u0000')) skipped('instance');
  const rows = new Map<string, string[]>();
  const styleByKey = await textStyleIndex(await remoteTextStyles(roots)); // 한 요청 안 한 번 — 아래 applyTextStyleRows에 넘긴다(B.40)
  for (const t of plan.texts) {
    const k = keyOf(t);
    if (k === undefined || !idByKey.has(k)) continue; // 범위 밖(값이 방금 스타일과 다름 · 섞인 서식)
    const r = textStyleFor(t, styleByKey);
    if (r === 'hasStyle') {
      if ((t as { textStyleId?: unknown }).textStyleId !== idByKey.get(k)) skipped('hasStyle'); // 바로 그 스타일이면 세지 않음
      continue;
    }
    if (r === 'ambiguous') { skipped('ambiguous'); continue; }
    if (typeof r === 'string' || !ids.has(r.id)) continue;
    const arr = rows.get(r.id) ?? [];
    arr.push(t.id);
    rows.set(r.id, arr);
  }
  if (rows.size) {
    const r = await applyTextStyleRows([...rows].map(([styleId, nodeIds]) => ({ styleId, nodeIds })), styleByKey);
    out.applied = r.applied;
    if (r.appliedIds?.length) out.appliedIds = r.appliedIds;
  }
  return out;
}

export async function applyExistingTextStyles(nodes: readonly SceneNode[]): Promise<ApplyTextStylesResult> {
  const skipReasons: Record<TextStyleSkipReason, number> = { hasStyle: 0, noStyle: 0, ambiguous: 0, mixed: 0, instance: 0 };
  const res: ApplyTextStylesResult = { applied: 0, skipped: 0, skipReasons };
  const skipText = (k: TextStyleSkipReason): void => {
    skipReasons[k]++;
    res.skipped++;
  };
  const styleByKey = await textStyleIndex(await remoteTextStyles(nodes));

  const texts: TextNode[] = [];
  const inInstance: TextNode[] = [];
  for (const n of nodes) {
    if (insideInstance(n)) walkText(n, inInstance);
    else walkText(n, texts, inInstance);
  }
  for (let i = 0; i < inInstance.length; i++) skipText('instance');

  const loaded = new Set<string>();

  for (const t of texts) {
    if (hasTextStyle(t)) {
      skipText('hasStyle');
      continue;
    }
    // 글자 변수가 붙은 글자도 붙인다 — 연결을 떼고(IA v4 §2.3-6).
    if (isMixedTypography(t)) {
      skipText('mixed');
      continue;
    }
    const hit = styleByKey.get(typoKey(t as unknown as TypoFields));
    if (hit === undefined) {
      skipText('noStyle');
      continue;
    }
    if (hit === null) {
      skipText('ambiguous'); // 같은 모양 스타일 2개 이상 → 어느 것에 붙일지 모호
      continue;
    }
    try {
      await attachTextStyle(t, hit.id, loaded);
      res.applied++;
    } catch {
      /* 폰트를 못 불러옴 — 적용 수에 넣지 않는다(결과 줄은 적용 수 + 건너뜀 사유만 보인다) */
    }
  }
  return res;
}

/* ============================================================
   새 변수 · 복제 · 삭제(IA v4 §4.9) — 사용자가 직접 하는 일. 직접 만든 변수에는 MANUAL_KEY를 단다.
   무료 개수 제한(세기 · 막기)은 부르는 쪽(code.ts)이 한다.
   ============================================================ */

/** 피그마가 이름을 거절함 — ERROR code 'name'. */
export class VarNameError extends Error {}
/** 대상 변수 · 컬렉션이 없음(지워짐 · 라이브러리) — ERROR code 'deleted'. */
export class VarGoneError extends Error {}

/** 사용자 컬렉션 이름(로컬 컬렉션이 없을 때 새로 만든다 — 플러그인 표시 없음). */
export const USER_COLLECTION_NAME = 'Variables';

/** 고치기 · 새 변수 칸의 값 → 피그마 값. 별칭 대상이 없으면 던진다. */
export async function editValueToFigma(ev: EditValue): Promise<VariableValue> {
  if (ev.kind === 'color') return { ...hexToRgb(ev.hex), a: Math.max(0, Math.min(1, ev.alpha)) };
  if (ev.kind === 'number') return ev.value;
  if (ev.kind === 'string') return ev.text;
  if (ev.kind === 'bool') return ev.value;
  const target = await figma.variables.getVariableByIdAsync(ev.targetId).catch(() => null);
  if (!target) throw new Error('alias target not found');
  return figma.variables.createVariableAlias(target);
}

function markManual(v: Variable): void {
  try {
    (v as unknown as { setPluginData?: (k: string, val: string) => void }).setPluginData?.(MANUAL_KEY, '1');
  } catch {
    /* 표시를 못 달아도 변수는 만들었다 */
  }
}

function dropQuietly(x: { remove?: () => void } | null | undefined): void {
  try {
    x?.remove?.();
  } catch {
    /* 못 지우면 그대로 둔다 */
  }
}

export interface NewVariableInput {
  collectionId?: string;
  name: string;
  varType: 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';
  /** 모드 id → 값. '*' = 기본 모드(새 컬렉션처럼 모드 id를 모를 때). 비운 모드는 기본 모드 값. */
  values: Record<string, EditValue>;
  scopes?: string[];
}

/**
 * 새 변수(§4.9). collectionId가 없으면 사용자 컬렉션 `Variables`를 새로 만든다(플러그인 표시 없음).
 * 실패하면 이번에 만든 변수 · 컬렉션을 걷고 던진다(이름 거절은 VarNameError).
 */
export async function createManualVariable(input: NewVariableInput): Promise<{ variable: Variable; newCollection: boolean }> {
  let col: VariableCollection | undefined;
  let newCollection = false;
  if (input.collectionId) {
    col = (await figma.variables.getLocalVariableCollectionsAsync()).find((c) => c.id === input.collectionId);
    if (!col) throw new VarGoneError('collection not found');
  } else {
    col = figma.variables.createVariableCollection(USER_COLLECTION_NAME);
    newCollection = true;
  }
  let v: Variable;
  try {
    v = figma.variables.createVariable(input.name, col, input.varType);
  } catch (e) {
    if (newCollection) dropQuietly(col as unknown as { remove?: () => void });
    throw new VarNameError(e instanceof Error ? e.message : String(e));
  }
  try {
    const def = col.defaultModeId;
    const defVal = input.values[def] ?? input.values['*'];
    if (!defVal) throw new Error('default mode value required');
    for (const m of col.modes) {
      const ev = m.modeId === def ? defVal : input.values[m.modeId] ?? defVal;
      v.setValueForMode(m.modeId, await editValueToFigma(ev));
    }
    if (input.scopes) v.scopes = input.scopes as VariableScope[];
    markManual(v);
  } catch (e) {
    dropQuietly(v as unknown as { remove?: () => void });
    if (newCollection) dropQuietly(col as unknown as { remove?: () => void });
    throw e;
  }
  return { variable: v, newCollection };
}

/**
 * 복제(§4.9) — 같은 컬렉션에 모든 모드 값(별칭 포함) · 용도 · 설명 · 게시 숨김 · 코드 문법을 복사.
 * `dsl.autoRole` 같은 플러그인 데이터는 복사하지 않고 MANUAL_KEY를 단다. 이름은 duplicateName(대소문자까지 같을 때 겹침).
 */
export async function duplicateVariable(id: string): Promise<Variable> {
  const src = await figma.variables.getVariableByIdAsync(id).catch(() => null);
  if (!src || src.remote) throw new VarGoneError('variable not found');
  const col = (await figma.variables.getLocalVariableCollectionsAsync()).find((c) => c.id === src.variableCollectionId);
  if (!col) throw new VarGoneError('collection not found');
  const taken = new Set((await figma.variables.getLocalVariablesAsync()).filter((v) => v.variableCollectionId === col.id).map((v) => v.name));
  const nv = figma.variables.createVariable(duplicateName(src.name, taken), col, src.resolvedType);
  try {
    for (const [modeId, raw] of Object.entries(src.valuesByMode)) {
      if (raw === undefined || raw === null) continue;
      const val = typeof raw === 'object' && (raw as VariableAlias).type === 'VARIABLE_ALIAS' ? { type: 'VARIABLE_ALIAS' as const, id: (raw as VariableAlias).id } : raw;
      nv.setValueForMode(modeId, val as VariableValue);
    }
    nv.scopes = [...(scopesOf(src) ?? [])]; // 숨긴 Global의 복제본은 표시 없이 원래 용도로(S-3b)
    nv.description = src.description ?? '';
    nv.hiddenFromPublishing = !!src.hiddenFromPublishing;
    const cs = (src as unknown as { codeSyntax?: Record<string, string> }).codeSyntax ?? {};
    for (const [platform, value] of Object.entries(cs)) {
      if (value) nv.setVariableCodeSyntax(platform as CodeSyntaxPlatform, value);
    }
    markManual(nv);
  } catch (e) {
    dropQuietly(nv as unknown as { remove?: () => void });
    throw e;
  }
  return nv;
}

/** 삭제(§4.9) — 지운 변수의 이름을 돌려준다. 없으면 VarGoneError. */
export async function deleteVariable(id: string): Promise<string> {
  const v = await figma.variables.getVariableByIdAsync(id).catch(() => null);
  if (!v || v.remote) throw new VarGoneError('variable not found');
  const name = v.name;
  v.remove();
  return name;
}
