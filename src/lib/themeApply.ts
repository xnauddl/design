/* ============================================================
   themeApply.ts — 다크 모드 연결 (figma 의존 → 목으로 테스트)
   규칙 자체는 순수 darkRules.ts가 맡고, 여기서는 변수 그래프를 읽고 쓴다.

   결정 D-T2(ia-v3 13.7 "다크 — D-T2" · A.30 — DK-D5–DK-D11): 플러그인 Global은 모드 없는 팔레트 하나,
   플러그인 Semantic에 Dark 모드를 더하고 역할마다 Dark가 다른 Global 스텝을 별칭으로 가리킨다.
   재정의 2(A.31 — DK-D12–DK-D20): Dark 목표색은 G의 값으로 계산하고, ΔE ≤ 0.02인 Global이 있으면 그것, 없으면 만든다.
   쓸 역할의 계열은 50–950 전체 스케일(일반 곡선)을 채우고, 만든 스텝에 표시를 달아 다시 누를 때 갱신한다. 칸마다 기록(`dsl.darkPick`)을 남겨 직접 고친 Dark 연결은 지킨다.
   D-T1 파일(플러그인 Global에 Dark 모드)은 확인을 받은 뒤 옮긴다(1–5).
   ============================================================ */
import { t } from './i18n';
import { rgbToHex, hexToRgb } from './tokens';
import { ensureOwnedCollection, ownedCollection, ownedIds, collectionTiers } from './collectionRoles';
import { isManualVar as isManual } from './variables'; // 직접 만든 변수(IA v4 §4.9)
import { IMPORTED_KEY } from './varKind';
import { lightStepOf, darkRuleOf, darkTargetFor, lightRuleOf, lightTargetFor, isDarkSourceBg, isDarkSourceL, isInverseRoleName, isBrandRoleName, isDisabledRoleName, contrastFloorOf, contrastOfHex, DARK_SURFACES, LIGHT_SURFACES, oklabDelta, useOfRoleName, readAsOfRoleName, scaleStepColor, DARK_STEPS, softenToFloor, isSubtleRoleName, type DarkTargetInput, type DarkRule, type LightRule, type LightStep, type ScaleAnchor } from './darkRules';
import { hexToOklch } from './color';
import { scopesOf } from './hiddenScopes'; // 숨긴 Global은 원래 용도(S-3b)
import { nameColorsByHue } from './colorName';

/** 플러그인 Semantic에 만들/재사용할 다크 모드 표시 이름. */
export const DARK_MODE_NAME = 'Dark';
/** 역할마다 Dark 연결 기록 — Semantic 변수 플러그인 데이터(13.7 D-T2 "채운 기록"). */
export const DARK_PICK_KEY = 'dsl.darkPick';
/** D-T1 기록(플러그인 Global 변수) — 옮기기 1에서만 읽고 4에서 지운다. */
export const DARK_FILL_KEY = 'dsl.darkFill';
/** 다크가 만든 Global 스텝 표시(13.7 DK-D20) — 스케일 `scale:#rrggbb`(쓴 값) · 목표 맞추기 `target`. 값이 표시와 같은 스케일 단계만 다시 누를 때 곡선 값으로 갱신. */
export const DARK_SCALE_KEY = 'dsl.darkScale';
/** 별칭 따라가기 한도(변수 탭 따라가기와 같음). */
const MAX_ALIAS_HOPS = 8;

export interface DarkMigrated {
  /** 사용자 Dark 값을 옮긴 역할 a. */
  moved: number;
  /** 그 값으로 새로 만든 Global 스텝 g. */
  added: number;
}

export interface DarkModeResult {
  /** 연결한 역할 n. */
  filled: number;
  /** 그대로 둔 역할 k. */
  kept: number;
  /** 대상 역할 수(0이면 "연결할 역할 없음"). */
  targets: number;
  /** `Dark` 모드를 이번 실행에서 새로 추가했는지. */
  modeCreated?: boolean;
  /** 전체 스케일로 만든 Global 스텝 수(0이면 없음). */
  scaleAdded?: number;
  /** D-T1 파일을 옮겼으면 그 결과. */
  migrated?: DarkMigrated;
  /** D-T1 파일인데 확인 전 — 아무것도 바꾸지 않았다(UI가 팝업을 띄운다). lost = 옮겨지지 않고 사라질 사용자 Dark 값 수. */
  needMigrate?: { lost: number };
  /** 어두운 기준이라 쓰지 않았다(B.103 LS-D2 — `error`에 `dark.errDarkSource`도 싣는다). */
  darkSource?: boolean;
  /** Dark로 쓸 모드 후보가 여럿인데 고르기 전 — 아무것도 바꾸지 않았다(B.154 DU-D7). */
  pickFirst?: true;
  /** 날 색 역할을 같은 색 Global을 가리키게 바꾼 수(DU-D4). */
  raw?: number;
  /** 쓰임 모름이라 건너뛴 역할 수(DU-D3). */
  skipped?: number;
  /** 실행 끝에 Semantic 기본 모드 이름을 Light로 바꿨는지(B.113 ML-D3 — UI는 읽지 않음). */
  renamed?: boolean;
  /** 거절 사유(플러그인 Semantic 없음 · 모드 추가 실패 · 같은 모드 · 어두운 기준). */
  error?: string;
  /** 파일을 바꿨는지(code.ts가 commitUndo 판단에 쓰고 메시지에서는 뺀다). */
  changed?: boolean;
}

/** Light 만들기 결과(B.103 ia-v3 13.7 LS-D7). */
export interface LightModeResult {
  /** 기본 칸을 바꾼 역할(4에서 정한 변수가 G와 다름). */
  filled: number;
  /** Dark 칸을 옮긴 역할(= 대상 역할 전부). */
  moved: number;
  targets: number;
  /** Dark 모드를 고정한 맨 위 레이어 수 · 고정하지 못한 수(LS-D6). */
  frames: number;
  framesFailed: number;
  scaleAdded?: number;
  modeCreated?: boolean;
  renamed?: boolean;
  /** 고르기 전(DU-D7) · 날 색 바꾼 수(DU-D4). */
  pickFirst?: true;
  raw?: number;
  error?: string;
  /** 파일을 바꿨는지(code.ts — 메시지에서는 뺀다). */
  changed?: boolean;
}

/** Light 만들기가 기본 모드에 붙이는 이름(B.103 LS-D3). */
export const LIGHT_MODE_NAME = 'Light';

/** 역할 하나의 Dark 연결 기록. 칸 값은 별칭이면 `alias:{id}`, 색이면 `#RRGGBBAA`. */
export interface DarkPickEntry {
  l: string;
  d: string;
  by: 'calc' | 'user';
}
export type DarkPickRecord = Record<string, DarkPickEntry>;

/** D-T1 기록(옮기기에서 읽기만). */
export interface DarkFillEntry {
  f: string;
  l: string;
  d: string;
  by: 'calc' | 'user';
}
export type DarkFillRecord = Record<string, DarkFillEntry>;

type Modes = ReadonlyArray<{ modeId: string; name: string }>;

function isVariableAlias(raw: unknown): raw is VariableAlias {
  return !!raw && typeof raw === 'object' && 'type' in raw && (raw as VariableAlias).type === 'VARIABLE_ALIAS';
}
function isColor(raw: unknown): raw is RGB | RGBA {
  return !!raw && typeof raw === 'object' && 'r' in raw && 'g' in raw && 'b' in raw;
}

/** 색 값 → `#RRGGBBAA`(채널마다 0–255 반올림, 대문자) — 기록 · 견주기 공통(Figma 소수 오차 무시). */
export function hex8(raw: unknown): string | null {
  if (!isColor(raw)) return null;
  const h = (c: number) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0');
  const a = typeof (raw as RGBA).a === 'number' ? (raw as RGBA).a : 1;
  return `#${h(raw.r)}${h(raw.g)}${h(raw.b)}${h(a)}`.toUpperCase();
}
/** 칸 값 → 기록에 적는 꼴(색은 hex8, 별칭은 `alias:{id}`, 그 밖은 null). */
function cellKey(raw: unknown): string | null {
  if (isVariableAlias(raw)) return `alias:${raw.id}`;
  return hex8(raw);
}

/**
 * 모드 이름 검색 — 앞뒤 공백을 떼고 대소문자 무시(13.7 — 모든 쓰는 곳이 같은 비교).
 * `exceptModeId`(보통 기본 모드)는 빼고 찾는다.
 */
export function findModeByName(modes: Modes, name: string, exceptModeId?: string): { modeId: string; name: string } | undefined {
  const key = name.trim().toLowerCase();
  return modes.find((m) => m.modeId !== exceptModeId && m.name.trim().toLowerCase() === key);
}

/** 고른 Dark 모드 — 플러그인 Semantic 컬렉션 플러그인 데이터(모드 id — B.154 DU-D6 · DU-D7). */
export const DARK_MODE_KEY = 'dsl.darkMode';
/** 후보 낱말 — 이름(소문자)에 들어 있으면(부분 일치) 후보(DU-D6 3). */
const DARK_WORD_RE = /dark|night|dim/i;
/** Dark로 쓸 모드 — 모드 · 'pending'(후보 여럿, 고르기 전) · undefined(없음). */
export type DarkModePick = { modeId: string; name: string } | 'pending' | undefined;

function colData(c: VariableCollection, key: string): string {
  try {
    const fn = (c as unknown as { getPluginData?: (k: string) => string }).getPluginData;
    return typeof fn === 'function' ? fn.call(c, key) || '' : '';
  } catch {
    return '';
  }
}

/** 후보 — 기본이 아니고 이름에 dark · night · dim이 든 모드(모드 목록 순). */
export function darkModeCandidates(semantic: VariableCollection): { modeId: string; name: string }[] {
  return semantic.modes.filter((m) => m.modeId !== semantic.defaultModeId && DARK_WORD_RE.test(m.name)).map((m) => ({ modeId: m.modeId, name: m.name }));
}

/**
 * Dark로 쓸 모드(DU-D6) — ① 기본이 아니고 이름이 정확히 Dark ② 저장된 고른 모드 ③ 후보 하나 ④ 후보 여럿 = 'pending' · 없음 = undefined.
 */
export function darkModeOf(semantic: VariableCollection): DarkModePick {
  const exact = findModeByName(semantic.modes, DARK_MODE_NAME, semantic.defaultModeId);
  if (exact) return exact;
  const picked = colData(semantic, DARK_MODE_KEY);
  if (picked) {
    const m = semantic.modes.find((x) => x.modeId === picked && x.modeId !== semantic.defaultModeId);
    if (m) return { modeId: m.modeId, name: m.name };
  }
  const c = darkModeCandidates(semantic);
  if (c.length === 1) return c[0];
  return c.length > 1 ? 'pending' : undefined;
}

/** `darkModeOf`의 모드만(고르기 전 · 없음이면 undefined). */
export function darkModeIn(semantic: VariableCollection | undefined): { modeId: string; name: string } | undefined {
  const p = semantic ? darkModeOf(semantic) : undefined;
  return p && p !== 'pending' ? p : undefined;
}

/**
 * Dark로 쓸 모드가 있으면 재사용, 없으면 `addMode('Dark')`(DU-D6). 고르기 전이면 던진다(부르는 쪽이 먼저 거른다).
 * Figma 플랜 한도 등으로 실패하면 예외를 그대로 던진다(호출측에서 error로 담음).
 */
export function ensureDarkMode(collection: VariableCollection): { modeId: string; created: boolean } {
  const p = darkModeOf(collection);
  if (p === 'pending') throw new Error(t('dark.pickFirst'));
  if (p) return { modeId: p.modeId, created: false };
  const modeId = collection.addMode(DARK_MODE_NAME);
  return { modeId, created: true };
}

/** 띠에서 고르기(DU-D7) — 모드면 표시만, null이면 `Dark` 모드를 더한다. 쓰기는 부르는 쪽의 ⌘Z 묶음 안에서. */
export async function pickDarkMode(modeId: string | null): Promise<{ changed: boolean; error?: string }> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const semantic = ownedCollection(cols, 'semantic');
  if (!semantic) return { changed: false, error: t('dark.errNoCol') };
  if (modeId === null) {
    if (findModeByName(semantic.modes, DARK_MODE_NAME, semantic.defaultModeId)) return { changed: false };
    try {
      ensureOwnedCollection(cols, 'semantic');
      semantic.addMode(DARK_MODE_NAME);
      return { changed: true };
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      return { changed: false, error: t('dark.errAddMode', { why: why || t('dark.errAddModePlan') }) };
    }
  }
  if (!darkModeCandidates(semantic).some((m) => m.modeId === modeId)) return { changed: false };
  ensureOwnedCollection(cols, 'semantic');
  (semantic as unknown as { setPluginData?: (k: string, v: string) => void }).setPluginData?.(DARK_MODE_KEY, modeId);
  return { changed: true };
}

/** D-T1 구조의 Global Dark 모드(GD) — 플러그인 Global의 기본이 아닌 `Dark`. 없으면 undefined. */
export function globalDarkMode(global: VariableCollection | undefined): { modeId: string; name: string } | undefined {
  return global ? findModeByName(global.modes, DARK_MODE_NAME, global.defaultModeId) : undefined;
}

function readJson<T>(v: Variable, key: string): Record<string, T> {
  try {
    const fn = (v as unknown as { getPluginData?: (k: string) => string }).getPluginData;
    const raw = typeof fn === 'function' ? fn.call(v, key) : '';
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, T>) : {};
  } catch {
    return {};
  }
}
function setData(v: Variable, key: string, val: string): void {
  (v as unknown as { setPluginData?: (k: string, val: string) => void }).setPluginData?.(key, val);
}
/** D-T1 기록 읽기(깨졌으면 빈 기록). */
export function readDarkFill(v: Variable): DarkFillRecord {
  return readJson<DarkFillEntry>(v, DARK_FILL_KEY);
}
/** D-T2 기록 읽기(깨졌으면 빈 기록). */
export function readDarkPick(v: Variable): DarkPickRecord {
  return readJson<DarkPickEntry>(v, DARK_PICK_KEY);
}
function writeDarkPick(v: Variable, rec: DarkPickRecord): void {
  setData(v, DARK_PICK_KEY, JSON.stringify(rec));
}
/** JSON 가져오기로 만든 변수(`dsl.imported`) — 직접 만든 변수(manual)여도 다크 대상 · 후보로 쓴다(ia-v4 §2.20 NS-D7 — B.146). */
function isImported(v: Variable): boolean {
  try {
    const fn = (v as unknown as { getPluginData?: (k: string) => string }).getPluginData;
    return typeof fn === 'function' && fn.call(v, IMPORTED_KEY) === '1';
  } catch {
    return false;
  }
}
/** 다크가 건너뛰는 직접 만든 변수 — 가져온 변수는 빼지 않는다(NS-D7). 값을 덮어쓰는 곳(DK-D20 등)은 그대로 `isManual`. */
const skipManual = (v: Variable): boolean => isManual(v) && !isImported(v);
/** 가져오기가 플러그인 Semantic 색 변수의 Dark 모드 칸에 값을 쓴 뒤 — `user` 기록(ia-v4 §2.20 NS-D8). Dark가 아닌 모드 · 색이 아니면 아무것도 안 함. */
export function recordImportedDark(v: Variable, semantic: VariableCollection, modeId: string): void {
  if (v.resolvedType !== 'COLOR' || modeId === semantic.defaultModeId) return;
  const dm = darkModeIn(semantic);
  if (!dm || dm.modeId !== modeId) return;
  const rec = pruneRecord(readDarkPick(v), new Set(semantic.modes.map((m) => m.modeId)));
  rec[modeId] = { l: cellKey(v.valuesByMode[semantic.defaultModeId]) ?? '', d: cellKey(v.valuesByMode[modeId]) ?? '', by: 'user' };
  writeDarkPick(v, rec);
}
/** 열쇠(to) 모드가 없어진 기록은 버린다. */
function pruneRecord<T>(rec: Record<string, T>, modeIds: Set<string>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, e] of Object.entries(rec)) if (modeIds.has(k) && e && typeof e === 'object') out[k] = e;
  return out;
}

/** 별칭을 대상 컬렉션 기본 모드로 따라가 색으로 푼다(최대 8단계). 못 풀면 null. */
function resolveColor(raw: unknown, byId: Map<string, Variable>, defOf: Map<string, string>): RGBA | null {
  let cur = raw;
  const seen = new Set<string>();
  for (let hop = 0; hop <= MAX_ALIAS_HOPS; hop++) {
    if (isColor(cur)) return { r: cur.r, g: cur.g, b: cur.b, a: typeof (cur as RGBA).a === 'number' ? (cur as RGBA).a : 1 };
    if (!isVariableAlias(cur) || hop === MAX_ALIAS_HOPS || seen.has(cur.id)) return null;
    seen.add(cur.id);
    const tv = byId.get(cur.id);
    if (!tv) return null;
    cur = tv.valuesByMode[defOf.get(tv.variableCollectionId) ?? ''];
  }
  return null;
}

/** 대상 역할 하나(13.7 D-T2 "대상 역할" · 재정의 2 "Dark 목표색" · B.154 DU-D1 팔레트 대상). */
interface Target {
  r: Variable;
  /** 플러그인 대상이면 플러그인 Global G, 팔레트 대상이면 사용자 팔레트 변수 U(B.154 DU-D1). */
  g: Variable;
  kind: 'plugin' | 'palette';
  /** G · U의 계열 · 단계(전체 스케일의 계열 — 플러그인 대상만 씀). */
  ls: LightStep;
  rule: DarkRule | LightRule;
  /** 목표색(`#rrggbb`) — 다크는 Dark 목표(규칙 1 · 2 · 5면 null), Light 만들기(B.103)는 Light 목표(L1 · L2 · L5면 null). null이면 G · U 자신. */
  target: string | null;
  /** 대비 하한(LS-D9 — 0이면 없음). */
  floor: number;
  /** 입력 색(G · U의 값). */
  hex: string;
  alpha: number;
}

/** 한 목표 hex의 하한 = 그 hex를 가진 대상 역할들의 하한 중 가장 큰 것(LS-D9 · 대상 역할 전부로 계산). */
function floorsOf(targets: readonly Target[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const tg of targets) if (tg.target !== null && tg.floor > (m.get(tg.target) ?? 0)) m.set(tg.target, tg.floor);
  return m;
}

const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** 직접 값 · 불투명 색인가. */
function opaqueColor(raw: unknown): raw is RGB | RGBA {
  return isColor(raw) && (typeof (raw as RGBA).a !== 'number' || (raw as RGBA).a >= 1);
}

/** 역할 모양(B.154 ia-v4 §2.23 용어) — 플러그인 대상 · 팔레트 대상 · 날 색. 셋 밖은 모으지 않는다. */
interface Role {
  r: Variable;
  kind: 'plugin' | 'palette' | 'raw';
  /** 플러그인 G · 팔레트 U(날 색이면 null). */
  g: Variable | null;
  /** 팔레트 U의 컬렉션. */
  uCol?: VariableCollection;
  hex: string;
  alpha: number;
  /** 쓰임(DU-D2) — undefined면 쓰임 모름(DU-D3). */
  use: string | undefined;
}

/** 어두운 기준 방향 역할인가(용어 — `collectUserAliasTargets`의 `dir: 'dark'` ① · ②). */
function isDarkDirection(r: Variable, Lraw: unknown, dm: { modeId: string } | undefined): boolean {
  const mark = getData(r, UA_DARK_KEY);
  if (!mark) return false;
  if (isVariableAlias(Lraw) && Lraw.id === mark) return true; // ①
  const rec = dm ? readDarkPick(r)[dm.modeId] : undefined;
  return !!rec && rec.by === 'user' && rec.d === `alias:${mark}`; // ② UA-D2 ②
}

/** 플러그인 Semantic 색 역할을 모양대로 나눈다(직접 만든 변수 제외 — 가져온 변수는 넣음 NS-D7). 어두운 기준 방향 역할은 팔레트 대상에서 뺀다. R 이름 오름차순. */
function classifyRoles(cols: readonly VariableCollection[], semantic: VariableCollection, global: VariableCollection | undefined, vars: readonly Variable[]): Role[] {
  const owned = ownedIds(cols);
  let tiers: Map<string, number> | null = null;
  const colById = new Map(cols.map((c) => [c.id, c]));
  const byId = new Map(vars.map((v) => [v.id, v]));
  const dm = darkModeIn(semantic);
  const out: Role[] = [];
  for (const r of vars) {
    if (r.variableCollectionId !== semantic.id || r.resolvedType !== 'COLOR' || skipManual(r)) continue;
    const L = r.valuesByMode[semantic.defaultModeId];
    const use = useOfRoleName(r.name);
    if (isColor(L)) {
      out.push({ r, kind: 'raw', g: null, hex: rgbToHex(L), alpha: typeof (L as RGBA).a === 'number' ? (L as RGBA).a : 1, use });
      continue;
    }
    if (!isVariableAlias(L)) continue;
    const g = byId.get(L.id);
    if (!g || g.resolvedType !== 'COLOR') continue;
    if (global && g.variableCollectionId === global.id) {
      const gv = g.valuesByMode[global.defaultModeId];
      if (!isColor(gv)) continue;
      out.push({ r, kind: 'plugin', g, hex: rgbToHex(gv), alpha: typeof (gv as RGBA).a === 'number' ? (gv as RGBA).a : 1, use });
      continue;
    }
    if (owned.has(g.variableCollectionId)) continue;
    if (!tiers) tiers = collectionTiers(cols, vars);
    if (tiers.get(g.variableCollectionId) !== 1) continue;
    const uCol = colById.get(g.variableCollectionId);
    if (!uCol || !singleColor(g, uCol) || isDarkDirection(r, L, dm)) continue;
    const uv = g.valuesByMode[uCol.defaultModeId] as RGBA;
    out.push({ r, kind: 'palette', g, uCol, hex: rgbToHex(uv), alpha: typeof uv.a === 'number' ? uv.a : 1, use });
  }
  return out.sort((a, b) => cmpStr(a.r.name, b.r.name));
}

/**
 * 대상 역할 — R 이름 오름차순. 다크는 쓰임을 아는 플러그인 대상 + 팔레트 대상(DU-D1), Light 만들기는 플러그인 대상만(DU-D5).
 * 서피스 순번(규칙 3)은 대상 역할 전체의 서로 다른 입력 색을 L 내림차순(같으면 hex 오름차순)으로.
 */
function collectTargets(cols: readonly VariableCollection[], semantic: VariableCollection, global: VariableCollection | undefined, vars: readonly Variable[], kind: 'dark' | 'light' = 'dark'): Target[] {
  const pre: { r: Variable; g: Variable; kind: 'plugin' | 'palette'; ls: LightStep; rule: DarkRule | LightRule; hex: string; alpha: number; inp: DarkTargetInput }[] = [];
  for (const x of classifyRoles(cols, semantic, global, vars)) {
    if (!x.use || !x.g || x.kind === 'raw' || (kind === 'light' && x.kind !== 'plugin')) continue;
    const inp = { use: x.use, inverse: isInverseRoleName(x.r.name), brand: isBrandRoleName(x.r.name), alpha: x.alpha, hex: x.hex, disabled: isDisabledRoleName(x.r.name) };
    const rule = kind === 'light' ? lightRuleOf(inp) : darkRuleOf(inp);
    pre.push({ r: x.r, g: x.g, kind: x.kind, ls: lightStepOf(x.g.name, x.hex), rule, hex: x.hex, alpha: x.alpha, inp });
  }
  // 서피스 순번 — 다크 규칙 3: L 내림차순 · Light L3(B.103 LS-D4): L 오름차순(같으면 hex 오름차순).
  const surfRule = kind === 'light' ? 'L3' : '3';
  const dir = kind === 'light' ? 1 : -1;
  const surf = [...new Set(pre.filter((x) => x.rule === surfRule).map((x) => x.hex))].sort(
    (p, q) => dir * (hexToOklch(p).l - hexToOklch(q).l) || cmpStr(p, q),
  );
  return pre
    .map((x) => {
      const k = x.rule === surfRule ? surf.indexOf(x.hex) : 0;
      const target = kind === 'light' ? lightTargetFor(x.inp, k) : darkTargetFor(x.inp, k);
      return { r: x.r, g: x.g, kind: x.kind, ls: x.ls, rule: x.rule, target, floor: target === null ? 0 : contrastFloorOf(x.inp, kind), hex: x.hex, alpha: x.alpha };
    })
    .sort((a, b) => cmpStr(a.r.name, b.r.name));
}

/** 플러그인 대상만(스케일 · DK-D20 · 옮기기 — Global 값을 읽는 곳). */
const pluginOnly = (tgs: readonly Target[]): Target[] => tgs.filter((tg) => tg.kind === 'plugin');

/**
 * 어두운 기준(B.103 ia-v3 13.7 LS-D1 · B.154 DU-D5) — 쓰임을 아는 플러그인 대상 · 팔레트 대상 · 날 색 역할 중 쓰임 background · 불투명 · 무채인 역할의 입력 L
 * (같은 G · U · hex 한 번) 중앙값 ≤ 0.35. 플러그인 Global이 없어도 판정한다. 플러그인 Semantic이 없거나 D-T1 구조면 거짓.
 */
function darkSourceOf(cols: readonly VariableCollection[], semantic: VariableCollection | undefined, global: VariableCollection | undefined, vars: readonly Variable[]): boolean {
  if (!semantic || globalDarkMode(global)) return false;
  const ls = new Map<string, number>();
  for (const x of classifyRoles(cols, semantic, global, vars)) {
    if (!x.use) continue;
    if (isDarkSourceBg({ use: x.use, alpha: x.alpha, hex: x.hex })) ls.set(x.g ? x.g.id : `raw:${x.hex}`, hexToOklch(x.hex).l);
  }
  return isDarkSourceL([...ls.values()]);
}

/** 어두운 기준인가(읽기만 — B.103 LS-D1). */
export function darkSource(cols: readonly VariableCollection[], vars: readonly Variable[]): boolean {
  return darkSourceOf(cols, ownedCollection(cols, 'semantic'), ownedCollection(cols, 'global'), vars);
}

/**
 * 전체 스케일(13.7 DK-D7 · 실행 순서 ②) — 쓸 역할(목표 있는 것)의 계열마다 없는 단계를 만들고 `scale:#hex` 표시.
 * 다크 · Light 만들기(B.103 LS-D3 4)가 함께 쓴다. 만든 수를 돌려준다.
 */
function ensureScales(global: VariableCollection, vars: readonly Variable[], targets: readonly Target[], writes: readonly Target[], gByName: Map<string, Variable>, markGlobal: () => void): number {
  let added = 0;
  const famFirst = new Map<string, Target>(); // 계열 → R 이름 오름차순 첫째(writes는 이미 이름순)
  for (const tg of writes) if (tg.target !== null && !famFirst.has(tg.ls.family)) famFirst.set(tg.ls.family, tg);
  for (const fam of [...famFirst.keys()].sort(cmpStr)) {
    const first = famFirst.get(fam)!;
    const anchors = scaleAnchors(fam, global, vars, targets, true);
    for (const s of DARK_STEPS) {
      const name = `color/${fam}/${s}`;
      const hex = scaleStepColor(s, anchors);
      if (gByName.has(name)) continue; // 이미 있는 이름은 그대로(표시 있는 단계의 갱신은 ① 앞에서 했다)
      markGlobal();
      const nv = createGlobalColor(global, name, { ...hexToRgb(hex), a: 1 }, scopesOf(first.g));
      setData(nv, DARK_SCALE_KEY, `scale:${hex}`);
      gByName.set(name, nv);
      added++;
    }
  }
  return added;
}

/**
 * 목표색 → Global(13.7 DK-D17 · 실행 순서 ③ 앞부분) — `after`에 없는 쓸 역할의 목표를 남은 후보(reserved 제외)로 맞추고, 없으면 만든다(`target` 표시).
 * 다크 · Light 만들기가 함께 쓴다. 만든 수를 돌려준다(`after`를 채움).
 */
async function resolveTargets(global: VariableCollection, writes: readonly Target[], after: Map<string, Variable>, gByName: Map<string, Variable>, markGlobal: () => void, floors: ReadonlyMap<string, number>, bg: string): Promise<number> {
  const reserved = new Set([...after.values()].map((v) => v.id));
  const rest = writes.filter((tg) => tg.target !== null && !after.has(tg.target)).map((tg) => tg.target!);
  const cands = matchCandidates(global, await figma.variables.getLocalVariablesAsync()).filter((c) => !reserved.has(c.v.id));
  for (const [h, v] of matchTargets(rest, cands, floors, bg)) after.set(h, v);
  const taken = new Set(gByName.keys());
  let added = 0;
  for (const tg of writes) {
    if (tg.target === null || after.has(tg.target)) continue;
    markGlobal();
    const name = nameColorsByHue([tg.target], 1, taken)[0];
    taken.add(name);
    const nv = createGlobalColor(global, name, { ...hexToRgb(tg.target), a: 1 }, scopesOf(tg.g));
    setData(nv, DARK_SCALE_KEY, 'target');
    gByName.set(name, nv);
    after.set(tg.target, nv);
    added++;
  }
  return added;
}

/** 목표 맞추기 후보 — 플러그인 Global의 직접 값 · 불투명 색 변수(`isManual` · `dark/` 이름 제외). */
function matchCandidates(global: VariableCollection, vars: readonly Variable[]): { v: Variable; hex: string }[] {
  const out: { v: Variable; hex: string }[] = [];
  for (const v of vars) {
    if (v.variableCollectionId !== global.id || v.resolvedType !== 'COLOR' || skipManual(v) || v.name.startsWith('dark/')) continue;
    const val = v.valuesByMode[global.defaultModeId];
    if (opaqueColor(val)) out.push({ v, hex: rgbToHex(val) });
  }
  return out.sort((a, b) => cmpStr(a.v.name, b.v.name));
}

/** 다크가 만든 Global 표시(DK-D20) — `scale:#rrggbb` · `target` · 없으면 ''. */
function darkMark(v: Variable): string {
  try {
    return v.getPluginData(DARK_SCALE_KEY) || '';
  } catch {
    return '';
  }
}

/**
 * 전체 스케일 기준(13.7 DK-D7 · DK-D20) — 그 계열 정수 단계 변수 중 직접 값 · 불투명 · 표시 없는 것.
 * 없으면 그 계열 대상 역할의 G 중 표시 없는 것. 만들 때(`forCreate`)는 그것도 없으면 G 전부(갱신 때는 빈 목록 — 갱신하지 않음).
 */
function scaleAnchors(fam: string, global: VariableCollection, vars: readonly Variable[], targets: readonly Target[], forCreate: boolean): ScaleAnchor[] {
  const out: ScaleAnchor[] = [];
  const byName = new Map(vars.filter((v) => v.variableCollectionId === global.id).map((v) => [v.name, v]));
  for (const s of DARK_STEPS) {
    const v = byName.get(`color/${fam}/${s}`);
    if (!v || v.resolvedType !== 'COLOR' || darkMark(v)) continue;
    const val = v.valuesByMode[global.defaultModeId];
    if (opaqueColor(val)) out.push({ step: s, hex: rgbToHex(val), name: v.name });
  }
  if (out.length) return out;
  const fromG = (tgs: readonly Target[]) =>
    tgs.map((tg) => ({ step: tg.ls.step, hex: rgbToHex(tg.g.valuesByMode[global.defaultModeId] as RGBA), name: tg.g.name }));
  const fam_ = targets.filter((tg) => tg.ls.family === fam);
  const plain = fromG(fam_.filter((tg) => !darkMark(tg.g)));
  if (plain.length || !forCreate) return plain;
  return fromG(fam_);
}

/** 회색 경계(13.7 DK-D21 — 서피스 무채 기준과 같음). 이보다 C가 작은 목표는 같은 회색 후보만 쓴다. */
const NEUTRAL_C = 0.008;

/** ΔE 한도(13.7 "목표색 → Global" — DK-D17). */
const MATCH_DE = 0.02;

/**
 * 목표색 → Global(13.7 DK-D17 · DK-D12). 서로 다른 목표색은 서로 다른 변수 — 목표를 가까운 후보와의 ΔE 오름차순(같으면 hex)으로 차례로 정하고
 * 이미 가진 변수는 빼며, ΔE가 같은 후보는 이름 오름차순 첫째. 회색 목표(C < 0.008)는 회색 후보만(DK-D21). ΔE > 0.02면 맞는 변수가 없다(지도에 없음 — 새로 만들 목표).
 */
function matchTargets(targetHexes: readonly string[], cands: readonly { v: Variable; hex: string }[], floors: ReadonlyMap<string, number> = new Map(), bg: string = DARK_SURFACES[0]): Map<string, Variable> {
  const hexes = [...new Set(targetHexes)];
  /** 이 목표가 고를 수 있는 후보인가 — 회색 목표는 회색 후보만(DK-D21) · 하한이 있는 hex는 기준 배경 대비 하한 이상만(LS-D9). */
  const fits = (h: string, c: { hex: string }): boolean =>
    (hexToOklch(h).c >= NEUTRAL_C || hexToOklch(c.hex).c < NEUTRAL_C) && contrastOfHex(c.hex, bg) >= (floors.get(h) ?? 0);
  const nearest = new Map(hexes.map((h) => [h, cands.reduce((m, c) => (fits(h, c) ? Math.min(m, oklabDelta(h, c.hex)) : m), Infinity)]));
  hexes.sort((p, q) => nearest.get(p)! - nearest.get(q)! || cmpStr(p, q));
  const taken = new Set<string>();
  const out = new Map<string, Variable>();
  for (const h of hexes) {
    let best: { v: Variable; d: number } | null = null;
    for (const c of cands) {
      if (taken.has(c.v.id) || !fits(h, c)) continue; // 회색 목표는 회색 후보만(DK-D21)
      const d = oklabDelta(h, c.hex);
      if (!best || d < best.d) best = { v: c.v, d }; // cands는 이름순 — 같은 ΔE면 앞의 것
    }
    if (best && best.d <= MATCH_DE) {
      out.set(h, best.v);
      taken.add(best.v.id);
    }
  }
  return out;
}

/**
 * Dark 연결이 없는 역할 수(13.7 D-T2 · B.154 DU-D8 — 쓰임을 아는 플러그인 · 팔레트 · 날 색 역할). Dark로 쓸 모드가 없거나 고르기 전이면 0.
 * 지금 모드를 열쇠로 한 기록이 user이거나, calc이고 Light = `l`이면 연결된 역할. 기록 없이 Dark ≠ Light도 연결된 역할.
 */
export function countDarkUnfilled(cols: readonly VariableCollection[], vars: readonly Variable[]): number {
  const semantic = ownedCollection(cols, 'semantic');
  if (!semantic || semantic.modes.length < 2 || !darkModeIn(semantic)) return 0;
  const global = ownedCollection(cols, 'global');
  const modeIds = new Set(semantic.modes.map((m) => m.modeId));
  const others = semantic.modes.map((m) => m.modeId).filter((m) => m !== semantic.defaultModeId);
  let n = 0;
  for (const x of classifyRoles(cols, semantic, global, vars)) {
    if (!x.use) continue;
    const L = cellKey(x.r.valuesByMode[semantic.defaultModeId]);
    const rec = readDarkPick(x.r);
    const recorded = Object.entries(rec).some(([to, e]) => modeIds.has(to) && !!e && (e.by === 'user' || (e.by === 'calc' && e.l === L)));
    if (recorded) continue;
    const anyNoRecordDiff = others.some((m) => !rec[m] && x.r.valuesByMode[m] != null && cellKey(x.r.valuesByMode[m]) !== L);
    if (!anyNoRecordDiff) n++;
  }
  return n;
}

/** 다크 화면 알림 띠에 쓰는 다크 상태(code.ts `postPrereq`). darkOld = D-T1 구조(옮기기 전). darkOldManual은 늘 거짓(필드만 남김). */
export function darkPrereq(cols: readonly VariableCollection[], vars: readonly Variable[]): { hasDarkMode: boolean; darkUnfilled: number; darkOld: boolean; darkOldManual: boolean } {
  const global = ownedCollection(cols, 'global');
  const semantic = ownedCollection(cols, 'semantic');
  const darkOld = !!globalDarkMode(global);
  return {
    hasDarkMode: (semantic?.modes.length ?? 0) > 1 || darkOld,
    darkUnfilled: countDarkUnfilled(cols, vars),
    darkOld,
    darkOldManual: false,
  };
}

/** 다크 비교 목록 한 줄(ia-v4 §4.11a S-6c1 T-D19 · B.154 DU-D8) — `messages.ts` `DarkListRow`와 같은 모양. */
export interface DarkListRowOut {
  name: string;
  light: { name: string; hex: string };
  dark: { name: string; hex: string } | null;
  state: 'calc' | 'user' | 'none' | 'skipped' | 'pending';
  stale?: boolean;
  kind: 'plugin' | 'palette' | 'raw' | 'unknown';
  /** 팔레트 대상의 컬렉션 이름(Light 칸 둘째 줄). */
  col?: string;
  /** 표 낱말 · 대문자로 읽은 쓰임("Read as {use}"). */
  readAs?: string;
}

/**
 * 다크 화면 비교 목록(ia-v4 §4.11a S-6c1 T-D19 · B.154 DU-D8). 줄 = 플러그인 대상 · 팔레트 대상 · 날 색 · 쓰임 모름(직접 만든 변수 제외).
 * Dark 모드 = `darkModeOf`(고르기 전이면 모든 줄 `pending`). 상태는 그 모드 열쇠의 기록 하나만 본다:
 * calc(기록 calc · l = 지금 Light) · user(기록 user, 또는 기록 없이 Dark ≠ Light) · none(그 밖 — 모드 없음 · Dark = Light · calc인데 Light가 바뀜 = stale) · skipped(쓰임 모름).
 */
export function darkList(cols: readonly VariableCollection[], vars: readonly Variable[]): { hasSemantic: boolean; hasDarkMode: boolean; old: boolean; darkSource: boolean; rows: DarkListRowOut[]; pick?: { modes: { modeId: string; name: string }[] } } {
  const semantic = ownedCollection(cols, 'semantic');
  const global = ownedCollection(cols, 'global');
  const old = !!globalDarkMode(global);
  const hasSemantic = !!semantic && vars.some((v) => v.variableCollectionId === semantic.id);
  if (!semantic) return { hasSemantic, hasDarkMode: false, old, darkSource: false, rows: [] };
  const pickState = darkModeOf(semantic);
  const pending = pickState === 'pending';
  const dm = pending ? undefined : pickState;
  const byId = new Map(vars.map((v) => [v.id, v]));
  const defOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
  const short = (n: string): string => (n.startsWith('color/') ? n.slice(6) : n);
  const hexOf = (raw: unknown): string => {
    const c = resolveColor(raw, byId, defOf);
    return c ? rgbToHex(c) : '';
  };
  const rows: DarkListRowOut[] = [];
  for (const x of classifyRoles(cols, semantic, global, vars)) {
    const Lraw = x.r.valuesByMode[semantic.defaultModeId];
    const L = cellKey(Lraw);
    const light = { name: x.g ? short(x.g.name) : x.hex.toUpperCase(), hex: hexOf(Lraw) };
    const kind: DarkListRowOut['kind'] = x.use ? x.kind : 'unknown';
    const extra: Partial<DarkListRowOut> = {};
    if (x.kind === 'palette' && x.uCol) extra.col = x.uCol.name;
    const readAs = x.use ? readAsOfRoleName(x.r.name) : undefined;
    if (readAs) extra.readAs = readAs;
    if (!x.use || pending) {
      rows.push({ name: x.r.name, light, dark: null, state: x.use ? 'pending' : 'skipped', kind, ...extra });
      continue;
    }
    let dark: DarkListRowOut['dark'] = null;
    let state: DarkListRowOut['state'] = 'none';
    let stale = false;
    if (dm) {
      const Draw = x.r.valuesByMode[dm.modeId];
      const D = Draw == null ? null : cellKey(Draw);
      const rec = readDarkPick(x.r)[dm.modeId];
      if (rec && rec.by === 'user') state = 'user';
      else if (rec && rec.by === 'calc') {
        if (rec.l === L) state = 'calc';
        else stale = true;
      } else if (D != null && D !== L) state = 'user';
      if (Draw != null && (D !== L || state !== 'none' || stale)) {
        const dv = isVariableAlias(Draw) ? byId.get(Draw.id) : undefined;
        dark = { name: dv ? short(dv.name) : '', hex: hexOf(Draw) };
      }
    }
    rows.push({ name: x.r.name, light, dark, state, kind, ...extra, ...(stale ? { stale: true } : {}) });
  }
  rows.sort((a, b) => cmpStr(a.name.toLowerCase(), b.name.toLowerCase()) || cmpStr(a.name, b.name)); // 보이는 순서는 대소문자 무시(B.154 시안 v3)
  const out: ReturnType<typeof darkList> = { hasSemantic, hasDarkMode: !!dm || pending, old, darkSource: darkSourceOf(cols, semantic, global, vars), rows };
  if (pending) out.pick = { modes: darkModeCandidates(semantic) };
  return out;
}

/** 표식 — 쓰기 중에 예외가 나면 그때까지 바꾼 것이 있는지(code.ts가 commitUndo로 묶는다). */
const CHANGED_FLAG = '__darkChanged';
export function darkChangedBeforeError(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as Record<string, unknown>)[CHANGED_FLAG] === true;
}

/** D-T1 옮기기 1 — X의 사용자 Dark 값인가(기록 user · calc인데 GD ≠ d · 기록 없이 GD ≠ 기본 칸). */
function hasUserDark(x: Variable, global: VariableCollection, gdId: string): boolean {
  const D = x.valuesByMode[gdId];
  if (D === undefined || D === null) return false;
  const rec = readDarkFill(x)[gdId];
  if (rec?.by === 'user') return true;
  if (rec?.by === 'calc') return cellKey(D) !== rec.d;
  return cellKey(D) !== cellKey(x.valuesByMode[global.defaultModeId]);
}

/** 옮기기 3 — X의 GD 칸을 가리킬 대상으로(쓸 수 있는 별칭 대상 · 같은 값 변수 · 새로 만들 색). 못 풀면 null. */
function migrateTarget(
  x: Variable,
  global: VariableCollection,
  gdId: string,
  vars: readonly Variable[],
  byId: Map<string, Variable>,
  defOf: Map<string, string>,
): { use: Variable } | { make: RGBA } | null {
  const D = x.valuesByMode[gdId];
  if (isVariableAlias(D)) {
    const tv = byId.get(D.id);
    if (tv && tv.resolvedType === 'COLOR' && tv.variableCollectionId === global.id && isColor(tv.valuesByMode[global.defaultModeId])) return { use: tv };
  }
  const col = resolveColor(D, byId, defOf);
  if (!col) return null;
  const h = hex8(col);
  const same = vars.filter((v) => v.variableCollectionId === global.id && v.resolvedType === 'COLOR' && hex8(v.valuesByMode[global.defaultModeId]) === h);
  if (same.some((v) => v.id === x.id)) return { use: x };
  const plain = same.filter((v) => !skipManual(v) && !v.name.startsWith('dark/')).sort((a, b) => cmpStr(a.name, b.name));
  const rest = same.filter((v) => !plain.includes(v)).sort((a, b) => cmpStr(a.name, b.name));
  const first = plain[0] ?? rest[0];
  return first ? { use: first } : { make: col };
}

function createGlobalColor(global: VariableCollection, name: string, rgba: RGBA, scopes: readonly VariableScope[] | undefined): Variable {
  const v = figma.variables.createVariable(name, global, 'COLOR');
  v.setValueForMode(global.defaultModeId, rgba);
  if (scopes) {
    try {
      v.scopes = [...scopes];
    } catch {
      // 용도를 못 쓰면 기본(ALL_SCOPES) 그대로
    }
  }
  return v;
}

/** 팔레트 대상 맞추기 후보(DU-D1 · UA-D5 순서) — ① 팔레트 대상들의 U 컬렉션(컬렉션 목록 순 · 이름순, 값 하나인 불투명 색) ② 플러그인 Global 후보. */
function paletteCands(cols: readonly VariableCollection[], vars: readonly Variable[], pal: readonly Target[], global: VariableCollection | undefined): { v: Variable; hex: string }[] {
  const colIds = new Set(pal.map((tg) => tg.g.variableCollectionId));
  const out: { v: Variable; hex: string }[] = [];
  for (const col of cols) {
    if (!colIds.has(col.id)) continue;
    const mine = vars
      .filter((v) => v.variableCollectionId === col.id && v.resolvedType === 'COLOR' && singleColor(v, col) && opaqueColor(v.valuesByMode[col.defaultModeId]))
      .sort((a, b) => cmpStr(a.name, b.name));
    for (const v of mine) out.push({ v, hex: rgbToHex(v.valuesByMode[col.defaultModeId] as RGB) });
  }
  if (global) out.push(...matchCandidates(global, vars));
  return out;
}

/**
 * B.154 DU-D4 — 쓰임을 아는 날 색 역할마다 기본 칸과 `colorKey`(hex · 투명도)가 같은 플러그인 Global 색(직접 만든 변수 · `dark/` 제외, 가져온 변수 포함, 이름순 첫 것)을,
 * 없으면 새로 만들어(같은 색은 한 변수) 그 별칭을 기본 칸과 옛 기본 값과 같은 기록 없는 다른 모드 칸에 쓴다. 바꾼 역할 수.
 */
function pointRawToGlobal(cols: readonly VariableCollection[], semantic: VariableCollection, global: VariableCollection | undefined, vars: readonly Variable[], needGlobal: () => VariableCollection): number {
  const roles = classifyRoles(cols, semantic, global, vars).filter((x) => x.kind === 'raw' && !!x.use);
  if (!roles.length) return 0;
  const gl = needGlobal();
  const byKey = new Map<string, Variable>();
  const gvars = vars
    .filter((v) => v.variableCollectionId === gl.id && v.resolvedType === 'COLOR' && !skipManual(v) && !v.name.startsWith('dark/'))
    .sort((a, b) => cmpStr(a.name, b.name));
  for (const v of gvars) {
    const k = hex8(v.valuesByMode[gl.defaultModeId]);
    if (k && !byKey.has(k)) byKey.set(k, v);
  }
  const taken = new Set(vars.filter((v) => v.variableCollectionId === gl.id).map((v) => v.name));
  const def = semantic.defaultModeId;
  let n = 0;
  for (const x of roles) {
    const Lraw = x.r.valuesByMode[def] as RGBA;
    const k = hex8(Lraw);
    if (!k) continue;
    let g = byKey.get(k);
    if (!g) {
      const name = nameColorsByHue([x.hex], 1, taken)[0];
      taken.add(name);
      g = createGlobalColor(gl, name, { r: Lraw.r, g: Lraw.g, b: Lraw.b, a: x.alpha }, scopesOf(x.r));
      setData(g, DARK_SCALE_KEY, 'target');
      byKey.set(k, g);
    }
    const al = figma.variables.createVariableAlias(g);
    const rec = readDarkPick(x.r);
    for (const m of semantic.modes) {
      if (m.modeId === def) continue;
      if (!rec[m.modeId] && hex8(x.r.valuesByMode[m.modeId]) === k) x.r.setValueForMode(m.modeId, al);
    }
    x.r.setValueForMode(def, al);
    n++;
  }
  return n;
}

/**
 * 다크 만들기(13.7 "다크 — D-T2"). 대상은 늘 플러그인 Semantic(인자로 받지 않음).
 * 판정 순서: 플러그인 Semantic 없음 → Semantic 기본 모드 이름이 Dark뿐 → D-T1 구조이고 `migrate`가 없으면 `needMigrate`(쓰기 없음)
 * → (쓰기) 모드 ensure → 옮기기 3–4(승인 때) → DK-D20 스케일 갱신 → 실행 순서 ①–④.
 */
export async function generateDarkMode(migrate?: boolean): Promise<DarkModeResult> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const semantic = ownedCollection(cols, 'semantic');
  if (!semantic) return { filled: 0, kept: 0, targets: 0, error: t('dark.errNoCol') };
  const from = semantic.defaultModeId;
  const defMode = semantic.modes.find((m) => m.modeId === from);
  if (defMode && findModeByName([defMode], DARK_MODE_NAME) && !findModeByName(semantic.modes, DARK_MODE_NAME, from)) {
    return { filled: 0, kept: 0, targets: 0, error: t('dark.errSameMode') };
  }
  let global = ownedCollection(cols, 'global');
  const gd = globalDarkMode(global);
  let vars = await figma.variables.getLocalVariablesAsync();
  const defOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));

  // 옮기기 판정(읽기만) — 역할마다 첫 갈래(이미 Semantic Dark ≠ Light)인지 · 옮길 X.
  const semDarkBefore = darkModeIn(semantic);
  const keepFirst = (r: Variable, modeCreated: boolean, to: string | undefined): boolean => {
    if (modeCreated || !to) return false;
    const D = r.valuesByMode[to];
    return D !== undefined && D !== null && cellKey(D) !== cellKey(r.valuesByMode[from]);
  };
  if (gd && global && !migrate) {
    const byId = new Map(vars.map((v) => [v.id, v]));
    const tgs = pluginOnly(collectTargets(cols, semantic, global, vars));
    let lost = 0;
    for (const x of vars) {
      if (x.variableCollectionId !== global.id || x.resolvedType !== 'COLOR' || !hasUserDark(x, global, gd.modeId)) continue;
      const roles = tgs.filter((tg) => tg.g.id === x.id && !keepFirst(tg.r, !semDarkBefore, semDarkBefore?.modeId));
      if (!roles.length || !migrateTarget(x, global, gd.modeId, vars, byId, defOf)) lost++;
    }
    return { filled: 0, kept: 0, targets: 0, needMigrate: { lost } };
  }
  // B.154 DU-D7 — Dark로 쓸 모드 후보가 여럿인데 고르기 전이면 아무것도 바꾸지 않는다.
  if (darkModeOf(semantic) === 'pending') return { filled: 0, kept: 0, targets: 0, pickFirst: true };
  // B.103 LS-D2 — 어두운 기준이면 쓰지 않는다(D-T1 구조면 판정하지 않음 — 옮기기 승인은 그대로 지나감, 받아들임).
  if (!gd && darkSourceOf(cols, semantic, global, vars)) return { filled: 0, kept: 0, targets: 0, darkSource: true, error: t('dark.errDarkSource') };

  // 모드 ensure — 실패하면 아무것도 바뀌지 않는다.
  let to: string;
  let modeCreated = false;
  try {
    ensureOwnedCollection(cols, 'semantic'); // 이어받은 컬렉션이면 쓰기 직전에 표시를 단다(13.2-3)
    const ensured = ensureDarkMode(semantic);
    to = ensured.modeId;
    modeCreated = ensured.created;
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    return { filled: 0, kept: 0, targets: 0, error: t('dark.errAddMode', { why: why || t('dark.errAddModePlan') }) };
  }
  let changed = modeCreated;
  try {
    // 모드를 더하면 Figma가 칸을 채울 수 있으니 다시 읽는다.
    vars = await figma.variables.getLocalVariablesAsync();
    const modeIds = new Set(semantic.modes.map((m) => m.modeId));
    const alias = (v: Variable) => figma.variables.createVariableAlias(v);
    const done = new Set<string>(); // 옮기기 3에서 기록한 역할
    let migrated: DarkMigrated | undefined;
    let globalMarked = false;
    const markGlobal = () => {
      if (!globalMarked) global = ensureOwnedCollection(cols, 'global');
      globalMarked = true;
    };
    /** 쓸 Global — 없으면 만든다(팔레트 대상 · 날 색이 새 단계를 만들 때 — DU-D1 · DU-D4). */
    const needGlobal = (): VariableCollection => {
      markGlobal();
      return global!;
    };

    // 옮기기 3–4(승인 때)
    if (gd && global) {
      markGlobal();
      const byId = new Map(vars.map((v) => [v.id, v]));
      const taken = new Set(vars.filter((v) => v.variableCollectionId === global!.id).map((v) => v.name));
      const tgs = pluginOnly(collectTargets(cols, semantic, global, vars));
      const chosen = new Map<string, Variable | null>(); // X id → 대상(null = 못 풂)
      let moved = 0;
      let added = 0;
      for (const tg of tgs) {
        const r = tg.r;
        const L = cellKey(r.valuesByMode[from]) ?? '';
        if (keepFirst(r, modeCreated, to)) {
          const rec = pruneRecord(readDarkPick(r), modeIds);
          rec[to] = { l: L, d: cellKey(r.valuesByMode[to]) ?? '', by: 'user' };
          writeDarkPick(r, rec);
          done.add(r.id);
          changed = true;
          continue;
        }
        const x = tg.g;
        if (!hasUserDark(x, global, gd.modeId)) continue;
        if (!chosen.has(x.id)) {
          const m = migrateTarget(x, global, gd.modeId, vars, byId, defOf);
          if (!m) chosen.set(x.id, null);
          else if ('use' in m) chosen.set(x.id, m.use);
          else {
            const name = nameColorsByHue([rgbToHex(m.make)], 1, taken)[0];
            taken.add(name);
            const nv = createGlobalColor(global, name, m.make, scopesOf(x));
            added++;
            chosen.set(x.id, nv);
          }
        }
        const target = chosen.get(x.id);
        if (!target) continue; // 못 풂 — 아래 보통 실행이 규칙 값
        r.setValueForMode(to, alias(target));
        const rec = pruneRecord(readDarkPick(r), modeIds);
        rec[to] = { l: L, d: `alias:${target.id}`, by: 'user' };
        writeDarkPick(r, rec);
        done.add(r.id);
        moved++;
        changed = true;
      }
      // 4 — Global Dark 모드 지우기 · D-T1 기록 지우기
      global.removeMode(gd.modeId);
      for (const v of vars) if (v.variableCollectionId === global.id && readDarkFill(v) && Object.keys(readDarkFill(v)).length) setData(v, DARK_FILL_KEY, '');
      changed = true;
      migrated = { moved, added };
      vars = await figma.variables.getLocalVariablesAsync();
    }

    // B.154 DU-D4 — 쓰임을 아는 날 색 역할은 먼저 같은 색 플러그인 Global을 가리키게(보이는 색은 같다).
    const raw = pointRawToGlobal(cols, semantic, global, vars, needGlobal);
    if (raw) {
      changed = true;
      vars = await figma.variables.getLocalVariablesAsync();
    }

    // (먼저) DK-D20 — 표시 있는 스케일 단계를 곡선 값으로 갱신(값이 표시와 같을 때만), 그다음 다시 읽는다.
    if (global) {
      const pre = pluginOnly(collectTargets(cols, semantic, global, vars));
      const byFam = new Map<string, { v: Variable; step: number; stored: string }[]>();
      for (const v of vars) {
        if (v.variableCollectionId !== global.id || v.resolvedType !== 'COLOR' || isManual(v)) continue;
        const m = darkMark(v);
        if (!m.startsWith('scale:')) continue;
        const parts = v.name.split('/');
        const step = Number(parts[2]);
        if (parts.length !== 3 || parts[0] !== 'color' || !(DARK_STEPS as readonly number[]).includes(step)) continue;
        const list = byFam.get(parts[1]) ?? [];
        list.push({ v, step, stored: m.slice(6) });
        byFam.set(parts[1], list);
      }
      for (const fam of [...byFam.keys()].sort(cmpStr)) {
        const anchors = scaleAnchors(fam, global, vars, pre, false);
        if (!anchors.length) continue;
        for (const { v, step, stored } of byFam.get(fam)!) {
          const cur = v.valuesByMode[global.defaultModeId];
          if (!opaqueColor(cur) || rgbToHex(cur) !== stored) continue; // 직접 고친 값 — 그대로
          const hex = scaleStepColor(step, anchors);
          if (hex === stored) continue;
          markGlobal();
          v.setValueForMode(global.defaultModeId, { ...hexToRgb(hex), a: 1 });
          setData(v, DARK_SCALE_KEY, `scale:${hex}`);
          changed = true;
        }
      }
      vars = await figma.variables.getLocalVariablesAsync();
    }

    // 실행 순서 ① 판정(쓰지 않음) — 규칙 값은 이미 있는 변수로만 맞춘다. 맞추기는 대상 종류별로 따로(DU-D1).
    const targets = collectTargets(cols, semantic, global, vars);
    const skipped = classifyRoles(cols, semantic, global, vars).filter((x) => !x.use).length;
    const plug = pluginOnly(targets);
    const pal = targets.filter((tg) => tg.kind === 'palette');
    const g0 = global;
    const gByName = new Map(g0 ? vars.filter((v) => v.variableCollectionId === g0.id).map((v) => [v.name, v]) : []);
    const goals = (tgs: readonly Target[]): string[] => tgs.filter((tg) => tg.target !== null).map((tg) => tg.target!);
    const floors = floorsOf(plug);
    const floorsU = floorsOf(pal);
    const beforeP = g0 ? matchTargets(goals(plug), matchCandidates(g0, vars), floors, DARK_SURFACES[0]) : new Map<string, Variable>();
    const beforeU = pal.length ? matchTargets(goals(pal), paletteCands(cols, vars, pal, g0), floorsU, DARK_SURFACES[0]) : new Map<string, Variable>();
    const beforeOf = (tg: Target): Map<string, Variable> => (tg.kind === 'plugin' ? beforeP : beforeU);
    const ruleValue = (tg: Target): string | null => {
      if (tg.target === null) return `alias:${tg.g.id}`;
      const v = beforeOf(tg).get(tg.target);
      return v ? `alias:${v.id}` : null;
    };
    const writes: Target[] = [];
    const toUser: Target[] = [];
    let kept = 0;
    for (const tg of targets) {
      if (done.has(tg.r.id)) continue;
      const r = tg.r;
      const L = cellKey(r.valuesByMode[from]);
      const D = r.valuesByMode[to];
      const entry = pruneRecord(readDarkPick(r), modeIds)[to];
      if (modeCreated || D === undefined || D === null) writes.push(tg);
      else if (entry?.by === 'user') kept++;
      else if (entry?.by === 'calc') {
        const rv = ruleValue(tg);
        if (cellKey(D) !== entry.d) toUser.push(tg);
        else if (L !== entry.l || rv === null || entry.d !== rv) writes.push(tg);
      } else if (cellKey(D) === L) writes.push(tg);
      else toUser.push(tg);
    }

    // ② 쓸 역할(규칙 1 · 2 · 5 제외)의 계열마다 전체 스케일 — 없는 단계만 만들고 `scale:#hex` 표시(DK-D20).
    let scaleAdded = 0;
    if (global) {
      const n = ensureScales(global, vars, plug, pluginOnly(writes), gByName, markGlobal);
      scaleAdded += n;
      if (n) changed = true;
    }

    // ③ 목표색 → Global(②로 생긴 변수까지 다시 맞추고, 없으면 만든다) → 쓸 역할에 별칭 · 기록
    let filled = 0;
    if (writes.length) {
      // 쓰지 않는 역할의 목표가 ①에서 받은 변수는 잡아 두고, 쓸 역할의 목표만 남은 후보로 다시 맞춘다(종류별로 따로).
      const writing = new Set(writes.map((tg) => tg.r.id));
      const afterP = new Map<string, Variable>();
      const afterU = new Map<string, Variable>();
      for (const tg of targets) {
        if (writing.has(tg.r.id) || tg.target === null) continue;
        const v = beforeOf(tg).get(tg.target);
        if (v) (tg.kind === 'plugin' ? afterP : afterU).set(tg.target, v);
      }
      const wP = pluginOnly(writes);
      const wU = writes.filter((tg) => tg.kind === 'palette');
      if (wP.length && global) {
        const made = await resolveTargets(global, wP, afterP, gByName, markGlobal, floors, DARK_SURFACES[0]);
        scaleAdded += made;
        if (made) changed = true;
      }
      if (wU.length) {
        // 팔레트 대상 — ① 그 사용자 컬렉션 ② 플러그인 Global 후보(UA-D5 순서), 없으면 플러그인 Global에 새 단계(DU-D1).
        const reserved = new Set([...afterU.values()].map((v) => v.id));
        const rest = wU.filter((tg) => tg.target !== null && !afterU.has(tg.target)).map((tg) => tg.target!);
        const cands = paletteCands(cols, await figma.variables.getLocalVariablesAsync(), pal, global).filter((c) => !reserved.has(c.v.id));
        for (const [h, v] of matchTargets(rest, cands, floorsU, DARK_SURFACES[0])) afterU.set(h, v);
        const taken = new Set(gByName.keys());
        for (const tg of wU) {
          if (tg.target === null || afterU.has(tg.target)) continue;
          const gl = needGlobal();
          const name = nameColorsByHue([tg.target], 1, taken)[0];
          taken.add(name);
          const nv = createGlobalColor(gl, name, { ...hexToRgb(tg.target), a: 1 }, scopesOf(tg.g));
          setData(nv, DARK_SCALE_KEY, 'target');
          gByName.set(name, nv);
          afterU.set(tg.target, nv);
          scaleAdded++;
          changed = true;
        }
      }
      for (const tg of writes) {
        const r = tg.r;
        const target = tg.target === null ? tg.g : (tg.kind === 'plugin' ? afterP : afterU).get(tg.target);
        if (!target) continue;
        r.setValueForMode(to, alias(target));
        const rec = pruneRecord(readDarkPick(r), modeIds);
        rec[to] = { l: cellKey(r.valuesByMode[from]) ?? '', d: `alias:${target.id}`, by: 'calc' };
        writeDarkPick(r, rec);
        filled++;
        changed = true;
      }
    }
    // ④ 그대로 둘 역할 중 기록을 user로
    for (const tg of toUser) {
      const r = tg.r;
      const rec = pruneRecord(readDarkPick(r), modeIds);
      rec[to] = { l: cellKey(r.valuesByMode[from]) ?? '', d: cellKey(r.valuesByMode[to]) ?? '', by: 'user' };
      writeDarkPick(r, rec);
      kept++;
      changed = true;
    }
    kept += [...done].length - (migrated?.moved ?? 0); // 옮기기 3의 첫 갈래(그대로 둠)도 k

    // 새로 만든 모드에 쓴 칸이 하나도 없으면 지운다(빈 Dark 모드가 '다크 있음'으로 남지 않게).
    if (modeCreated && filled === 0 && (migrated?.moved ?? 0) === 0) {
      try {
        semantic.removeMode(to);
        modeCreated = false;
      } catch {
        // 못 지우면 그대로 둔다
      }
    }
    // B.113 ML-D1 — 실행 끝: 기본이 아닌 Dark가 남음 · 대상 역할 있음 · 기본 이름이 Light 아님 · 다른 모드에 Light 없음 → 기본을 Light로.
    let renamed = false;
    const defName = semantic.modes.find((m) => m.modeId === from)?.name ?? '';
    if (
      darkModeIn(semantic) &&
      targets.length > 0 &&
      !findModeByName([{ modeId: from, name: defName }], LIGHT_MODE_NAME) &&
      !findModeByName(semantic.modes, LIGHT_MODE_NAME, from)
    ) {
      try {
        semantic.renameMode(from, LIGHT_MODE_NAME);
        renamed = true;
        changed = true;
      } catch {
        // ML-D3 — 못 바꾸면 그대로(실행은 성공)
      }
    }
    const out: DarkModeResult = { filled, kept, targets: targets.length, changed };
    if (raw) out.raw = raw;
    if (skipped) out.skipped = skipped;
    if (renamed) out.renamed = true;
    if (modeCreated) out.modeCreated = true;
    if (scaleAdded) out.scaleAdded = scaleAdded;
    if (migrated) out.migrated = migrated;
    return out;
  } catch (e) {
    if (changed && e && typeof e === 'object') (e as Record<string, unknown>)[CHANGED_FLAG] = true;
    throw e;
  }
}

/* ---------- B.103 어두운 기준 → Light 만들기(ia-v3 13.7 LS-D3 – LS-D7) ---------- */

/** 모드를 고정할 수 있는 맨 위 레이어 종류(LS-D6). */
const PIN_TYPES = new Set(['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'SECTION']);

/** 노드가 ids 중 하나에 연결됐는가 — 칠 · 선 · 효과의 색 · 칠이 섞인 글자 구간(LS-D6). */
function boundToAny(n: SceneNode, ids: ReadonlySet<string>): boolean {
  const hit = (a: unknown): boolean => !!a && typeof a === 'object' && ids.has((a as { id?: string }).id ?? '');
  const bv = (n as { boundVariables?: Record<string, unknown> }).boundVariables;
  if (bv) {
    for (const k of ['fills', 'strokes', 'effects', 'textRangeFills']) {
      const v = bv[k];
      if (Array.isArray(v) ? v.some(hit) : hit(v)) return true;
    }
  }
  for (const k of ['fills', 'strokes', 'effects']) {
    const arr = (n as unknown as Record<string, unknown>)[k];
    if (!Array.isArray(arr)) continue; // figma.mixed 등
    for (const p of arr) if (hit((p as { boundVariables?: { color?: unknown } }).boundVariables?.color)) return true;
  }
  return false;
}

/** 맨 위 레이어(LS-D6) — 페이지 바로 아래 노드, 섹션이면 섹션이 아닌 첫 조상까지 내려감(섹션뿐이면 가장 깊은 섹션). */
function topLayerOf(n: BaseNode, page: BaseNode): SceneNode | null {
  const chain: BaseNode[] = [];
  for (let p: BaseNode | null = n; p && p !== page; p = p.parent) chain.push(p);
  chain.reverse();
  if (!chain.length) return null;
  const firstNonSection = chain.find((x) => x.type !== 'SECTION');
  if (firstNonSection) return firstNonSection as SceneNode;
  return chain[chain.length - 1] as SceneNode;
}

/** 지금 페이지에서 ids에 연결된 레이어의 맨 위 레이어마다 Semantic을 Dark로 고정(LS-D6). 인스턴스 안쪽까지 찾는다. */
function pinDarkOnPage(semantic: VariableCollection, darkModeId: string, ids: ReadonlySet<string>): { frames: number; failed: number } {
  const page = (figma as { currentPage?: PageNode }).currentPage;
  if (!page || !Array.isArray((page as { children?: unknown }).children)) return { frames: 0, failed: 0 };
  const tops = new Set<SceneNode>();
  const walk = (n: SceneNode): void => {
    if (boundToAny(n, ids)) {
      const top = topLayerOf(n, page);
      if (top) tops.add(top);
    }
    const kids = (n as { children?: readonly SceneNode[] }).children;
    if (kids) for (const c of kids) walk(c);
  };
  for (const c of page.children) walk(c);
  let frames = 0;
  let failed = 0;
  for (const top of tops) {
    const em = (top as { explicitVariableModes?: Record<string, string> }).explicitVariableModes ?? {};
    if (em[semantic.id]) continue; // 사용자 고정 존중
    if (!PIN_TYPES.has(top.type)) { failed++; continue; }
    try {
      (top as FrameNode).setExplicitVariableModeForCollection(semantic, darkModeId);
      frames++;
    } catch {
      failed++;
    }
  }
  return { frames, failed };
}

/**
 * [Light 만들기](B.103 ia-v3 13.7 LS-D3) — 어두운 기준이면 대상 역할의 지금 기본 칸을 Dark로 옮기고, 기본 칸에 계산한 Light(LS-D4)를 넣는다.
 * 기본 모드 이름은 Light로. 지금 페이지의 맨 위 레이어에 Dark를 고정(LS-D6). 한 번의 실행(code.ts가 commitUndo).
 */
export async function generateLightFromDark(): Promise<LightModeResult> {
  const zero: LightModeResult = { filled: 0, moved: 0, targets: 0, frames: 0, framesFailed: 0 };
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const semantic = ownedCollection(cols, 'semantic');
  if (!semantic) return { ...zero, error: t('dark.errNoCol') };
  let global = ownedCollection(cols, 'global');
  if (globalDarkMode(global)) return { ...zero, error: t('dark.errLightOld') };
  if (darkModeOf(semantic) === 'pending') return { ...zero, pickFirst: true }; // B.154 DU-D7
  let vars = await figma.variables.getLocalVariablesAsync();
  if (!darkSourceOf(cols, semantic, global, vars)) return { ...zero, error: t('dark.errNotDarkSource') };
  const from = semantic.defaultModeId;
  const defName = (): string => semantic.modes.find((m) => m.modeId === from)?.name ?? '';
  const oldName = defName();
  let renamed = false;
  // 0 — 기본 모드가 Dark(다른 Dark 없음)면 먼저 Light로(그래야 ensure가 새 Dark를 만든다).
  if (findModeByName([{ modeId: from, name: oldName }], DARK_MODE_NAME) && !findModeByName(semantic.modes, DARK_MODE_NAME, from)) {
    if (findModeByName(semantic.modes, LIGHT_MODE_NAME, from)) return { ...zero, error: t('dark.errSameMode') };
    semantic.renameMode(from, LIGHT_MODE_NAME);
    renamed = true;
  }
  // 1 — Dark 모드 ensure(실패하면 0을 되돌리고 바뀐 것 없음).
  let to: string;
  let modeCreated = false;
  try {
    ensureOwnedCollection(cols, 'semantic');
    const ensured = ensureDarkMode(semantic);
    to = ensured.modeId;
    modeCreated = ensured.created;
  } catch (e) {
    if (renamed) {
      try {
        semantic.renameMode(from, oldName);
      } catch {
        // 되돌리지 못하면 그대로
      }
    }
    const why = e instanceof Error ? e.message : String(e);
    return { ...zero, error: t('dark.errAddMode', { why: why || t('dark.errAddModePlan') }) };
  }
  let changed = renamed || modeCreated;
  try {
    // 2 — 기본 모드 이름(0에서 바꾸지 않았으면).
    if (!renamed && !findModeByName([{ modeId: from, name: defName() }], LIGHT_MODE_NAME) && !findModeByName(semantic.modes, LIGHT_MODE_NAME, from)) {
      semantic.renameMode(from, LIGHT_MODE_NAME);
      renamed = true;
      changed = true;
    }
    let globalMarked = false;
    const markGlobal = (): void => {
      if (!globalMarked) global = ensureOwnedCollection(cols, 'global');
      globalMarked = true;
    };
    // B.154 DU-D4 — 날 색 역할은 먼저 같은 색 Global을 가리키게(그 뒤 플러그인 대상).
    vars = await figma.variables.getLocalVariablesAsync();
    const raw = pointRawToGlobal(cols, semantic, global, vars, () => {
      markGlobal();
      return global!;
    });
    if (raw) changed = true;
    // 3 · 4 — 목표 계산 · 목표색 → Global(다크와 같은 규칙 — 스케일 · 맞추기 · 만들기. DK-D20 갱신은 하지 않음). 플러그인 대상만(DU-D5).
    vars = await figma.variables.getLocalVariablesAsync();
    const targets = collectTargets(cols, semantic, global, vars, 'light');
    const modeIds = new Set(semantic.modes.map((m) => m.modeId));
    let scaleAdded = 0;
    const after = new Map<string, Variable>();
    const gl = global;
    if (gl && targets.length) {
      const gByName = new Map(vars.filter((v) => v.variableCollectionId === gl.id).map((v) => [v.name, v]));
      scaleAdded += ensureScales(gl, vars, targets, targets, gByName, markGlobal);
      scaleAdded += await resolveTargets(gl, targets, after, gByName, markGlobal, floorsOf(targets), LIGHT_SURFACES[0]);
    }
    if (scaleAdded) changed = true;
    // 5 — 옮기고 쓰기: Dark ← 지금 기본 칸(G) · 기본 ← Light 목표 · 기록 user.
    const alias = (v: Variable) => figma.variables.createVariableAlias(v);
    let filled = 0;
    let moved = 0;
    for (const tg of targets) {
      const r = tg.r;
      r.setValueForMode(to, alias(tg.g));
      const lightVar = tg.target === null ? tg.g : after.get(tg.target) ?? tg.g;
      if (lightVar.id !== tg.g.id) {
        r.setValueForMode(from, alias(lightVar));
        filled++;
      }
      const rec = pruneRecord(readDarkPick(r), modeIds);
      rec[to] = { l: cellKey(r.valuesByMode[from]) ?? '', d: `alias:${tg.g.id}`, by: 'user' };
      writeDarkPick(r, rec);
      moved++;
      changed = true;
    }
    // 5b — B.104 UA-D2 · B.154 DU-D5: 팔레트 대상(Light · 어두운 기준 방향 모두, 쓰임 모름 제외)에 [Light 만들기] 표시(그때의 U id) — 플러그인 대상 수와 상관없이.
    for (const ua of collectUserAliasTargets(cols, await figma.variables.getLocalVariablesAsync(), { all: true })) {
      if (getData(ua.r, UA_DARK_KEY) !== ua.u.id) {
        setData(ua.r, UA_DARK_KEY, ua.u.id);
        changed = true;
      }
    }
    // 6 — 맨 위 레이어 Dark 고정(LS-D6).
    const pin = pinDarkOnPage(semantic, to, new Set(targets.map((tg) => tg.r.id)));
    if (pin.frames) changed = true;
    const out: LightModeResult = { filled, moved, targets: targets.length, frames: pin.frames, framesFailed: pin.failed, changed };
    if (raw) out.raw = raw;
    if (scaleAdded) out.scaleAdded = scaleAdded;
    if (modeCreated) out.modeCreated = true;
    if (renamed) out.renamed = true;
    return out;
  } catch (e) {
    if (changed && e && typeof e === 'object') (e as Record<string, unknown>)[CHANGED_FLAG] = true;
    throw e;
  }
}

/* ============================================================
   B.104 — 사용자 팔레트를 가리키는 Semantic [별칭 맞추기](ia-v3 13.7 UA-D1–UA-D10 · ia-v4 §4.6)
   ============================================================ */

/** [Light 만들기] 때 있던 별칭 맞출 역할에 다는 표시 — 값은 그때의 U id(UA-D2). */
export const UA_DARK_KEY = 'dsl.uaDark';

/** 별칭 맞출 역할 하나. dir 'light' = 밝은 기준(Dark 계산) · 'dark' = 어두운 기준(Light 계산). */
export interface UaTarget {
  r: Variable;
  u: Variable;
  uCol: VariableCollection;
  dir: 'light' | 'dark';
  /** 목표색(UA-D10 보정 뒤). null = 맞출 것 없음. */
  target: string | null;
  floor: number;
  /** 맞춰짐(UA-D4) — 규칙 값 비교 전. calc 기록이면 `calc`. */
  state: 'matched' | 'calc' | 'open';
}

function getData(v: Variable, key: string): string {
  try {
    const fn = (v as unknown as { getPluginData?: (k: string) => string }).getPluginData;
    return typeof fn === 'function' ? fn.call(v, key) || '' : '';
  } catch {
    return '';
  }
}

/** 값이 모드와 상관없이 하나인 직접 값 색인가(UA-D1 ④⑤). */
function singleColor(v: Variable, col: VariableCollection): boolean {
  const def = v.valuesByMode[col.defaultModeId];
  if (!isColor(def)) return false;
  const k = cellKey(def);
  return col.modes.every((m) => cellKey(v.valuesByMode[m.modeId]) === k);
}

/**
 * 별칭 맞출 역할(UA-D1 · UA-D2 · UA-D3 목표 · UA-D10) — R 이름 오름차순. Dark 모드가 없어도 모은다(수 세기는 따로 0).
 * B.154 DU-D11: 보통은 어두운 기준 방향(`dir: 'dark'`)만 — Light 방향은 [Create Dark]가 맡는다. `all`이면 둘 다([Create Light] 5b 표시). 쓰임 모름은 뺀다(DU-D3).
 */
export function collectUserAliasTargets(cols: readonly VariableCollection[], vars: readonly Variable[], opts: { all?: boolean } = {}): UaTarget[] {
  const semantic = ownedCollection(cols, 'semantic');
  if (!semantic) return [];
  const owned = ownedIds(cols);
  const tiers = collectionTiers(cols, vars);
  const colById = new Map(cols.map((c) => [c.id, c]));
  const byId = new Map(vars.map((v) => [v.id, v]));
  const defOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
  const dm = darkModeIn(semantic);
  type Pre = { r: Variable; u: Variable; uCol: VariableCollection; dir: 'light' | 'dark'; inp: DarkTargetInput; hex: string; state: UaTarget['state'] };
  const pre: Pre[] = [];
  for (const r of vars) {
    if (r.variableCollectionId !== semantic.id || r.resolvedType !== 'COLOR' || isManual(r)) continue;
    const Lraw = r.valuesByMode[semantic.defaultModeId];
    const rec = dm ? readDarkPick(r)[dm.modeId] : undefined;
    const mark = getData(r, UA_DARK_KEY);
    let uId: string;
    let dir: 'light' | 'dark';
    if (mark && rec && rec.by === 'user' && rec.d === `alias:${mark}`) {
      uId = mark; // UA-D2 ② — 이미 어두운 기준으로 맞춘 역할
      dir = 'dark';
    } else if (isVariableAlias(Lraw)) {
      uId = Lraw.id;
      dir = mark === uId ? 'dark' : 'light';
    } else continue;
    if (dir === 'light' && !opts.all) continue;
    if (!useOfRoleName(r.name)) continue;
    const u = byId.get(uId);
    if (!u || u.resolvedType !== 'COLOR' || owned.has(u.variableCollectionId) || tiers.get(u.variableCollectionId) !== 1) continue;
    const uCol = colById.get(u.variableCollectionId);
    if (!uCol || !singleColor(u, uCol)) continue;
    const uv = u.valuesByMode[uCol.defaultModeId] as RGBA;
    const alpha = typeof uv.a === 'number' ? uv.a : 1;
    const hex = rgbToHex(uv);
    const inp: DarkTargetInput = { use: useOfRoleName(r.name), inverse: isInverseRoleName(r.name), brand: isBrandRoleName(r.name), alpha, hex, disabled: isDisabledRoleName(r.name) };
    // 맞춰짐(UA-D4 — Dark 열쇠 하나만)
    let state: UaTarget['state'] = 'open';
    if (dm) {
      const L = cellKey(Lraw);
      const Draw = r.valuesByMode[dm.modeId];
      const D = Draw == null ? null : cellKey(Draw);
      if (rec && rec.by === 'user') state = 'matched';
      else if (rec && rec.by === 'calc') state = rec.d !== D ? 'matched' : rec.l === L ? 'calc' : 'open';
      else if (!rec && D != null && D !== L) state = 'matched';
    }
    pre.push({ r, u, uCol, dir, inp, hex, state });
  }
  // 서피스 순번 — 같은 방향의 별칭 맞출 역할 전부(UA-D3).
  const rank = (dir: 'light' | 'dark'): string[] => {
    const surfRule = dir === 'dark' ? 'L3' : '3';
    const sign = dir === 'dark' ? 1 : -1;
    return [...new Set(pre.filter((x) => x.dir === dir && (dir === 'dark' ? lightRuleOf(x.inp) : darkRuleOf(x.inp)) === surfRule).map((x) => x.hex))].sort(
      (p, q) => sign * (hexToOklch(p).l - hexToOklch(q).l) || cmpStr(p, q),
    );
  };
  const surf = { light: rank('light'), dark: rank('dark') };
  const out: UaTarget[] = pre.map((x) => {
    const k = Math.max(0, surf[x.dir].indexOf(x.hex));
    const target = x.dir === 'dark' ? lightTargetFor(x.inp, k) : darkTargetFor(x.inp, k);
    return { r: x.r, u: x.u, uCol: x.uCol, dir: x.dir, target, floor: target === null ? 0 : contrastFloorOf(x.inp, x.dir === 'dark' ? 'light' : 'dark'), state: x.state };
  });
  // UA-D10 — 어두운 기준의 L6 subtle은 같은 쓰임 default보다 옅게(마지막 단계).
  const semVars = new Map(vars.filter((v) => v.variableCollectionId === semantic.id).map((v) => [v.name, v]));
  const byR = new Map(out.map((tg) => [tg.r.id, tg]));
  for (let i = 0; i < out.length; i++) {
    const tg = out[i];
    const x = pre[i];
    if (tg.dir !== 'dark' || tg.target === null || !tg.floor || x.inp.disabled || lightRuleOf(x.inp) !== 'L6' || !isSubtleRoleName(tg.r.name)) continue;
    if (x.inp.use !== 'text' && x.inp.use !== 'icon') continue;
    const dv = semVars.get(`color/${x.inp.use}/default`);
    if (!dv) continue;
    const dt = byR.get(dv.id);
    let defHex: string | null = null;
    if (dt && dt.dir === 'dark' && dt.target !== null) defHex = dt.target;
    else {
      const c = resolveColor(dv.valuesByMode[semantic.defaultModeId], byId, defOf);
      defHex = c ? rgbToHex(c) : null;
    }
    if (!defHex) continue;
    if (contrastOfHex(tg.target, LIGHT_SURFACES[0]) > contrastOfHex(defHex, LIGHT_SURFACES[0])) tg.target = softenToFloor(tg.target, LIGHT_SURFACES[0], tg.floor);
  }
  return out.sort((a, b) => cmpStr(a.r.name, b.r.name));
}

/** 후보 목록(UA-D5) — ① 별칭 맞출 역할들의 U 컬렉션(컬렉션 목록 순 · 이름순, 값이 하나인 불투명 색) + ② 플러그인 Global 후보. */
function uaCandidates(cols: readonly VariableCollection[], vars: readonly Variable[], targets: readonly UaTarget[], global: VariableCollection | undefined): { v: Variable; hex: string }[] {
  const colIds = new Set(targets.map((tg) => tg.uCol.id));
  const out: { v: Variable; hex: string }[] = [];
  for (const col of cols) {
    if (!colIds.has(col.id)) continue;
    const mine = vars
      .filter((v) => v.variableCollectionId === col.id && v.resolvedType === 'COLOR' && singleColor(v, col) && opaqueColor(v.valuesByMode[col.defaultModeId]))
      .sort((a, b) => cmpStr(a.name, b.name));
    for (const v of mine) out.push({ v, hex: rgbToHex(v.valuesByMode[col.defaultModeId] as RGB) });
  }
  if (global) out.push(...matchCandidates(global, vars));
  return out;
}

/** 방향 하나의 맞추기(이미 있는 변수만) — 목표 hex → 변수. */
function uaMatch(targets: readonly UaTarget[], dir: 'light' | 'dark', cands: readonly { v: Variable; hex: string }[]): Map<string, Variable> {
  const mine = targets.filter((tg) => tg.dir === dir && tg.target !== null);
  const floors = new Map<string, number>();
  for (const tg of mine) if (tg.floor > (floors.get(tg.target!) ?? 0)) floors.set(tg.target!, tg.floor);
  return matchTargets(mine.map((tg) => tg.target!), cands, floors, dir === 'dark' ? LIGHT_SURFACES[0] : DARK_SURFACES[0]);
}

/** 맞춰야 할 역할(UA-D4 — calc 기록은 규칙 값 비교). `matchBy`: 방향별 맞추기 결과. */
function uaOpen(targets: readonly UaTarget[], matchBy: Record<'light' | 'dark', Map<string, Variable>>, darkModeId: string): UaTarget[] {
  return targets.filter((tg) => {
    if (tg.target === null || tg.state === 'matched') return false;
    if (tg.state === 'open') return true;
    const rv = matchBy[tg.dir].get(tg.target);
    const rec = readDarkPick(tg.r)[darkModeId];
    return !rv || rec?.d !== `alias:${rv.id}`; // calc — 규칙 값과 다르면 다시
  });
}

interface UaState {
  semantic: VariableCollection;
  global: VariableCollection | undefined;
  dm: { modeId: string; name: string };
  targets: UaTarget[];
  cands: { v: Variable; hex: string }[];
  matchBy: Record<'light' | 'dark', Map<string, Variable>>;
  open: UaTarget[];
}

/** 띠 · 실행이 함께 쓰는 판정. 맞출 수 없는 상태면 그 이유 키. */
function uaState(cols: readonly VariableCollection[], vars: readonly Variable[]): UaState | { reason: string } {
  const semantic = ownedCollection(cols, 'semantic');
  if (!semantic) return { reason: 'dark.errNoCol' };
  const global = ownedCollection(cols, 'global');
  if (globalDarkMode(global)) return { reason: 'list.aliasFixOld' };
  const pick = darkModeOf(semantic);
  if (pick === 'pending') return { reason: 'list.aliasFixPickMode' };
  const dm = pick;
  if (!dm) return { reason: 'list.aliasFixNoDark' };
  if (darkSourceOf(cols, semantic, global, vars)) return { reason: 'list.aliasFixDarkSource' };
  const targets = collectUserAliasTargets(cols, vars);
  const cands = uaCandidates(cols, vars, targets, global);
  const matchBy = { light: uaMatch(targets, 'light', cands), dark: uaMatch(targets, 'dark', cands) };
  return { semantic, global, dm, targets, cands, matchBy, open: uaOpen(targets, matchBy, dm.modeId) };
}

/** 띠의 수 n(UA-D4 · UA-D7 — 읽기만). 맞출 수 없는 상태면 0. */
export function countUserAliasFix(cols: readonly VariableCollection[], vars: readonly Variable[]): number {
  const s = uaState(cols, vars);
  return 'reason' in s ? 0 : s.open.length;
}

export interface UserAliasResult {
  written: number;
  added: number;
  changed?: boolean;
  error?: string;
}

/** [별칭 맞추기](UA-D6). 쓰는 중 예외는 바뀐 것이 있으면 `darkChangedBeforeError` 표식을 달아 던진다. */
export async function fixUserAliases(): Promise<UserAliasResult> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const vars = await figma.variables.getLocalVariablesAsync();
  const s = uaState(cols, vars);
  if ('reason' in s) return { written: 0, added: 0, error: t(s.reason) };
  if (!s.open.length) return { written: 0, added: 0 };
  let changed = false;
  try {
    ensureOwnedCollection(cols, 'semantic');
    const def = s.semantic.defaultModeId;
    const modeIds = new Set(s.semantic.modes.map((m) => m.modeId));
    let added = 0;
    let global = s.global;
    const taken = new Set(vars.filter((v) => global && v.variableCollectionId === global.id).map((v) => v.name));
    const alias = (v: Variable) => figma.variables.createVariableAlias(v);
    for (const dir of ['light', 'dark'] as const) {
      const after = s.matchBy[dir];
      for (const tg of s.open) {
        if (tg.dir !== dir || tg.target === null || after.has(tg.target)) continue;
        if (!global) global = ensureOwnedCollection(cols, 'global');
        else ensureOwnedCollection(cols, 'global');
        const name = nameColorsByHue([tg.target], 1, taken)[0];
        taken.add(name);
        const nv = createGlobalColor(global, name, { ...hexToRgb(tg.target), a: 1 }, scopesOf(tg.u));
        setData(nv, DARK_SCALE_KEY, 'target');
        after.set(tg.target, nv);
        added++;
        changed = true;
      }
    }
    let written = 0;
    for (const tg of s.open) {
      const v = s.matchBy[tg.dir].get(tg.target!)!;
      const r = tg.r;
      const rec = pruneRecord(readDarkPick(r), modeIds);
      if (tg.dir === 'light') {
        r.setValueForMode(s.dm.modeId, alias(v));
        rec[s.dm.modeId] = { l: cellKey(r.valuesByMode[def]) ?? '', d: `alias:${v.id}`, by: 'user' };
        if (getData(r, UA_DARK_KEY)) setData(r, UA_DARK_KEY, '');
      } else {
        r.setValueForMode(s.dm.modeId, alias(tg.u));
        r.setValueForMode(def, alias(v));
        rec[s.dm.modeId] = { l: cellKey(r.valuesByMode[def]) ?? '', d: `alias:${tg.u.id}`, by: 'user' };
        setData(r, UA_DARK_KEY, tg.u.id);
      }
      writeDarkPick(r, rec);
      written++;
      changed = true;
    }
    return { written, added, changed };
  } catch (e) {
    if (changed && e && typeof e === 'object') (e as Record<string, unknown>)[CHANGED_FLAG] = true;
    throw e;
  }
}
