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
import { ensureOwnedCollection, ownedCollection } from './collectionRoles';
import { isManualVar as isManual } from './variables'; // 직접 만든 변수(IA v4 §4.9)
import { lightStepOf, darkRuleOf, darkTargetFor, isInverseRoleName, isBrandRoleName, oklabDelta, useOfRoleName, scaleStepColor, DARK_STEPS, type DarkRule, type LightStep, type ScaleAnchor } from './darkRules';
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
  /** 거절 사유(플러그인 Semantic 없음 · 모드 추가 실패 · 같은 모드). */
  error?: string;
  /** 파일을 바꿨는지(code.ts가 commitUndo 판단에 쓰고 메시지에서는 뺀다). */
  changed?: boolean;
}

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

/**
 * 컬렉션에 기본이 아닌 `Dark` 모드가 있으면 재사용, 없으면 `addMode('Dark')`.
 * Figma 플랜 한도 등으로 실패하면 예외를 그대로 던진다(호출측에서 error로 담음).
 */
export function ensureDarkMode(collection: VariableCollection): { modeId: string; created: boolean } {
  const existing = findModeByName(collection.modes, DARK_MODE_NAME, collection.defaultModeId);
  if (existing) return { modeId: existing.modeId, created: false };
  const modeId = collection.addMode(DARK_MODE_NAME);
  return { modeId, created: true };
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

/** 대상 역할 하나(13.7 D-T2 "대상 역할" · 재정의 2 "Dark 목표색"). */
interface Target {
  r: Variable;
  g: Variable;
  /** G의 계열 · 단계(전체 스케일의 계열). */
  ls: LightStep;
  rule: DarkRule;
  /** Dark 목표색(`#rrggbb`). 규칙 1 · 2 · 5면 null — Light와 같은 G. */
  target: string | null;
}

const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** 직접 값 · 불투명 색인가. */
function opaqueColor(raw: unknown): raw is RGB | RGBA {
  return isColor(raw) && (typeof (raw as RGBA).a !== 'number' || (raw as RGBA).a >= 1);
}

/** 대상 역할 — R 이름 오름차순. 서피스 순번(규칙 3)은 대상 역할 전체의 서로 다른 G 값을 L 내림차순(같으면 hex 오름차순)으로. */
function collectTargets(semantic: VariableCollection, global: VariableCollection | undefined, vars: readonly Variable[]): Target[] {
  if (!global) return [];
  const byId = new Map(vars.map((v) => [v.id, v]));
  const pre: { r: Variable; g: Variable; ls: LightStep; rule: DarkRule; hex: string; alpha: number }[] = [];
  for (const r of vars) {
    if (r.variableCollectionId !== semantic.id || r.resolvedType !== 'COLOR' || isManual(r)) continue;
    const L = r.valuesByMode[semantic.defaultModeId];
    if (!isVariableAlias(L)) continue;
    const g = byId.get(L.id);
    if (!g || g.variableCollectionId !== global.id || g.resolvedType !== 'COLOR') continue;
    const gv = g.valuesByMode[global.defaultModeId];
    if (!isColor(gv)) continue;
    const alpha = typeof (gv as RGBA).a === 'number' ? (gv as RGBA).a : 1;
    const hex = rgbToHex(gv);
    const rule = darkRuleOf({ use: useOfRoleName(r.name), inverse: isInverseRoleName(r.name), brand: isBrandRoleName(r.name), alpha, hex });
    pre.push({ r, g, ls: lightStepOf(g.name, hex), rule, hex, alpha });
  }
  const surf = [...new Set(pre.filter((x) => x.rule === '3').map((x) => x.hex))].sort(
    (p, q) => hexToOklch(q).l - hexToOklch(p).l || cmpStr(p, q),
  );
  return pre
    .map((x) => ({
      r: x.r,
      g: x.g,
      ls: x.ls,
      rule: x.rule,
      target: darkTargetFor(
        { use: useOfRoleName(x.r.name), inverse: isInverseRoleName(x.r.name), brand: isBrandRoleName(x.r.name), alpha: x.alpha, hex: x.hex },
        x.rule === '3' ? surf.indexOf(x.hex) : 0,
      ),
    }))
    .sort((a, b) => cmpStr(a.r.name, b.r.name));
}

/** 목표 맞추기 후보 — 플러그인 Global의 직접 값 · 불투명 색 변수(`isManual` · `dark/` 이름 제외). */
function matchCandidates(global: VariableCollection, vars: readonly Variable[]): { v: Variable; hex: string }[] {
  const out: { v: Variable; hex: string }[] = [];
  for (const v of vars) {
    if (v.variableCollectionId !== global.id || v.resolvedType !== 'COLOR' || isManual(v) || v.name.startsWith('dark/')) continue;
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
function matchTargets(targetHexes: readonly string[], cands: readonly { v: Variable; hex: string }[]): Map<string, Variable> {
  const hexes = [...new Set(targetHexes)];
  /** 이 목표가 고를 수 있는 후보인가 — 회색 목표는 회색 후보만(DK-D21). */
  const fits = (h: string, c: { hex: string }): boolean => hexToOklch(h).c >= NEUTRAL_C || hexToOklch(c.hex).c < NEUTRAL_C;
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
 * Dark 연결이 없는 역할 수(13.7 D-T2). 플러그인 Semantic 모드가 하나면 0.
 * 지금 모드를 열쇠로 한 기록이 user이거나, calc이고 Light = `l`이면 연결된 역할. 기록 없이 Dark ≠ Light도 연결된 역할.
 */
export function countDarkUnfilled(cols: readonly VariableCollection[], vars: readonly Variable[]): number {
  const semantic = ownedCollection(cols, 'semantic');
  if (!semantic || semantic.modes.length < 2) return 0;
  const global = ownedCollection(cols, 'global');
  const modeIds = new Set(semantic.modes.map((m) => m.modeId));
  const others = semantic.modes.map((m) => m.modeId).filter((m) => m !== semantic.defaultModeId);
  let n = 0;
  for (const tg of collectTargets(semantic, global, vars)) {
    const L = cellKey(tg.r.valuesByMode[semantic.defaultModeId]);
    const rec = readDarkPick(tg.r);
    const recorded = Object.entries(rec).some(([to, e]) => modeIds.has(to) && !!e && (e.by === 'user' || (e.by === 'calc' && e.l === L)));
    if (recorded) continue;
    const anyNoRecordDiff = others.some((m) => !rec[m] && tg.r.valuesByMode[m] != null && cellKey(tg.r.valuesByMode[m]) !== L);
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

/** 다크 비교 목록 한 줄(ia-v4 §4.11a S-6c1 T-D19) — `messages.ts` `DarkListRow`와 같은 모양. */
export interface DarkListRowOut {
  name: string;
  light: { name: string; hex: string };
  dark: { name: string; hex: string } | null;
  state: 'calc' | 'user' | 'none';
  stale?: boolean;
}

/**
 * 다크 화면 비교 목록(ia-v4 §4.11a S-6c1 T-D19). 대상 = `collectTargets`(플러그인 Global을 가리키는 직접 만들지 않은 Semantic 색).
 * Dark 모드 = 이름이 `Dark`인 기본이 아닌 모드(실행 `generateDarkMode`와 같은 판정). 상태는 그 모드 열쇠의 기록 하나만 본다:
 * calc(기록 calc · l = 지금 Light) · user(기록 user, 또는 기록 없이 Dark ≠ Light) · none(그 밖 — 모드 없음 · Dark = Light · calc인데 Light가 바뀜 = stale).
 */
export function darkList(cols: readonly VariableCollection[], vars: readonly Variable[]): { hasSemantic: boolean; hasDarkMode: boolean; old: boolean; rows: DarkListRowOut[] } {
  const semantic = ownedCollection(cols, 'semantic');
  const global = ownedCollection(cols, 'global');
  const old = !!globalDarkMode(global);
  const hasSemantic = !!semantic && vars.some((v) => v.variableCollectionId === semantic.id);
  if (!semantic) return { hasSemantic, hasDarkMode: false, old, rows: [] };
  const dm = findModeByName(semantic.modes, DARK_MODE_NAME, semantic.defaultModeId);
  const byId = new Map(vars.map((v) => [v.id, v]));
  const defOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
  const short = (n: string): string => (n.startsWith('color/') ? n.slice(6) : n);
  const hexOf = (raw: unknown): string => {
    const c = resolveColor(raw, byId, defOf);
    return c ? rgbToHex(c) : '';
  };
  const rows: DarkListRowOut[] = [];
  for (const tg of collectTargets(semantic, global, vars)) {
    const Lraw = tg.r.valuesByMode[semantic.defaultModeId];
    const L = cellKey(Lraw);
    const light = { name: short(tg.g.name), hex: hexOf(Lraw) };
    let dark: DarkListRowOut['dark'] = null;
    let state: DarkListRowOut['state'] = 'none';
    let stale = false;
    if (dm) {
      const Draw = tg.r.valuesByMode[dm.modeId];
      const D = Draw == null ? null : cellKey(Draw);
      const rec = readDarkPick(tg.r)[dm.modeId];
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
    rows.push({ name: tg.r.name, light, dark, state, ...(stale ? { stale: true } : {}) });
  }
  rows.sort((a, b) => cmpStr(a.name, b.name));
  return { hasSemantic, hasDarkMode: !!dm, old, rows };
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
  const plain = same.filter((v) => !isManual(v) && !v.name.startsWith('dark/')).sort((a, b) => cmpStr(a.name, b.name));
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
  const global = ownedCollection(cols, 'global');
  const gd = globalDarkMode(global);
  let vars = await figma.variables.getLocalVariablesAsync();
  const defOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));

  // 옮기기 판정(읽기만) — 역할마다 첫 갈래(이미 Semantic Dark ≠ Light)인지 · 옮길 X.
  const semDarkBefore = findModeByName(semantic.modes, DARK_MODE_NAME, from);
  const keepFirst = (r: Variable, modeCreated: boolean, to: string | undefined): boolean => {
    if (modeCreated || !to) return false;
    const D = r.valuesByMode[to];
    return D !== undefined && D !== null && cellKey(D) !== cellKey(r.valuesByMode[from]);
  };
  if (gd && global && !migrate) {
    const byId = new Map(vars.map((v) => [v.id, v]));
    const tgs = collectTargets(semantic, global, vars);
    let lost = 0;
    for (const x of vars) {
      if (x.variableCollectionId !== global.id || x.resolvedType !== 'COLOR' || !hasUserDark(x, global, gd.modeId)) continue;
      const roles = tgs.filter((tg) => tg.g.id === x.id && !keepFirst(tg.r, !semDarkBefore, semDarkBefore?.modeId));
      if (!roles.length || !migrateTarget(x, global, gd.modeId, vars, byId, defOf)) lost++;
    }
    return { filled: 0, kept: 0, targets: 0, needMigrate: { lost } };
  }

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
      if (!globalMarked) ensureOwnedCollection(cols, 'global');
      globalMarked = true;
    };

    // 옮기기 3–4(승인 때)
    if (gd && global) {
      markGlobal();
      const byId = new Map(vars.map((v) => [v.id, v]));
      const taken = new Set(vars.filter((v) => v.variableCollectionId === global.id).map((v) => v.name));
      const tgs = collectTargets(semantic, global, vars);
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

    // (먼저) DK-D20 — 표시 있는 스케일 단계를 곡선 값으로 갱신(값이 표시와 같을 때만), 그다음 다시 읽는다.
    if (global) {
      const pre = collectTargets(semantic, global, vars);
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

    // 실행 순서 ① 판정(쓰지 않음) — 규칙 값은 이미 있는 변수로만 맞춘다.
    const targets = collectTargets(semantic, global, vars);
    const gByName = new Map(global ? vars.filter((v) => v.variableCollectionId === global.id).map((v) => [v.name, v]) : []);
    const goalHexes = targets.filter((tg) => tg.target !== null).map((tg) => tg.target!);
    const before = global ? matchTargets(goalHexes, matchCandidates(global, vars)) : new Map<string, Variable>();
    const ruleValue = (tg: Target): string | null => {
      if (tg.target === null) return `alias:${tg.g.id}`;
      const v = before.get(tg.target);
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
          scaleAdded++;
          changed = true;
        }
      }
    }

    // ③ 목표색 → Global(②로 생긴 변수까지 다시 맞추고, 없으면 만든다) → 쓸 역할에 별칭 · 기록
    let filled = 0;
    if (writes.length && global) {
      // 쓰지 않는 역할의 목표가 ①에서 받은 변수는 잡아 두고, 쓸 역할의 목표만 남은 후보로 다시 맞춘다.
      const writing = new Set(writes.map((tg) => tg.r.id));
      const after = new Map<string, Variable>();
      for (const tg of targets) {
        if (writing.has(tg.r.id) || tg.target === null) continue;
        const v = before.get(tg.target);
        if (v) after.set(tg.target, v);
      }
      const reserved = new Set([...after.values()].map((v) => v.id));
      const rest = writes.filter((tg) => tg.target !== null && !after.has(tg.target)).map((tg) => tg.target!);
      const cands = matchCandidates(global, await figma.variables.getLocalVariablesAsync()).filter((c) => !reserved.has(c.v.id));
      for (const [h, v] of matchTargets(rest, cands)) after.set(h, v);
      const taken = new Set(gByName.keys());
      for (const tg of writes) {
        if (tg.target === null || after.has(tg.target)) continue;
        markGlobal();
        const name = nameColorsByHue([tg.target], 1, taken)[0];
        taken.add(name);
        const nv = createGlobalColor(global, name, { ...hexToRgb(tg.target), a: 1 }, scopesOf(tg.g));
        setData(nv, DARK_SCALE_KEY, 'target');
        gByName.set(name, nv);
        after.set(tg.target, nv);
        scaleAdded++;
        changed = true;
      }
      for (const tg of writes) {
        const r = tg.r;
        const target = tg.target === null ? tg.g : after.get(tg.target);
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
    const out: DarkModeResult = { filled, kept, targets: targets.length, changed };
    if (modeCreated) out.modeCreated = true;
    if (scaleAdded) out.scaleAdded = scaleAdded;
    if (migrated) out.migrated = migrated;
    return out;
  } catch (e) {
    if (changed && e && typeof e === 'object') (e as Record<string, unknown>)[CHANGED_FLAG] = true;
    throw e;
  }
}
