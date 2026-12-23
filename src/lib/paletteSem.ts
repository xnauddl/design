/* ============================================================
   paletteSem.ts — 브랜드 팔레트의 기본 Semantic(ia-v4 §4.11 ① "Semantic도 함께 만들기" B.153 PS-D5 · PS-D6)
   역할 이름 → 이번 실행의 Global. 플러그인 Semantic에서 이름마다 한 번 가른다:
   ① 없음 → 만듦(모든 모드 같은 별칭 + 표시 `dsl.paletteRole` = Global id)
   ② 표시 없음 · 직접 만든 표시 → 그대로 둠(kept) ③ 기본 모드가 표시 id 별칭이 아님 → 그대로 둠
   ④ 그 밖 = 팔레트가 만든 것 → 기본 모드 + (Dark 기록 없고 옛 id 별칭인) 다른 모드를 새 Global로.
   ============================================================ */
import { ensureOwnedCollection, ownedCollection } from './collectionRoles';
import { isManualVar } from './variables';
import { scopesOf } from './hiddenScopes';
import { scopeForSemanticRole, scopesForType, type ScopeName } from './tokens';
import { DARK_MODE_NAME, DARK_PICK_KEY, findModeByName } from './themeApply';

export const PALETTE_ROLE_KEY = 'dsl.paletteRole';

/** same = 이미 같은 Global을 가리키는 팔레트 역할(쓰지 않음). 버튼 수 = made + changed + same(PS-D4), Toast 수 = made + changed(PS-D7). */
export interface PaletteSemResult { made: number; changed: number; same: number; kept: string[]; darkMode: boolean }

export type PaletteRoleKind = 'make' | 'kept' | 'same' | 'change';

/** 순수 가르기(PS-D5) — 단위 검사용. exists: 그 이름 변수가 있나 · mark: 표시 id(없으면 '') · manual · defAlias: 기본 모드 별칭 대상 id(별칭 아니면 null) · target: 새 Global id. */
export function paletteRoleKind(o: { exists: boolean; mark: string; manual: boolean; defAlias: string | null; target: string }): PaletteRoleKind {
  if (!o.exists) return 'make';
  if (!o.mark || o.manual) return 'kept';
  if (o.defAlias !== o.mark) return 'kept';
  return o.mark === o.target ? 'same' : 'change';
}

const pd = (v: Variable, k: string): string => {
  try {
    const fn = (v as unknown as { getPluginData?: (k: string) => string }).getPluginData;
    return typeof fn === 'function' ? fn.call(v, k) : '';
  } catch {
    return '';
  }
};
const setPd = (v: Variable, k: string, val: string): void => (v as unknown as { setPluginData?: (k: string, val: string) => void }).setPluginData?.(k, val);
const aliasId = (raw: unknown): string | null => (raw && typeof raw === 'object' && (raw as VariableAlias).type === 'VARIABLE_ALIAS' ? (raw as VariableAlias).id : null);
/** Dark 기록(D-T2 `dsl.darkPick`)이 있는 모드 id들. */
function pickedModes(v: Variable): Set<string> {
  try {
    const raw = pd(v, DARK_PICK_KEY);
    const o = raw ? (JSON.parse(raw) as unknown) : null;
    return new Set(o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o as object).filter((k) => !!(o as Record<string, unknown>)[k]) : []);
  } catch {
    return new Set();
  }
}

/**
 * map: 역할 이름 → Global 이름(`paletteSemanticMap`). targetOf: Global 이름 → 이번 실행이 쓴(미리보기면 쓸) Global — id와 변수
 * (미리보기에서 아직 없는 Global이면 v = null · id는 자리표시 — 새 Global이라 "바뀜"으로 셈). null이면 건너뜀.
 * preview면 쓰지 않고 센다. 쓰기는 부르는 쪽의 ⌘Z 묶음 안에서.
 */
export async function applyPaletteSemantics(map: Record<string, string>, targetOf: (globalName: string) => Promise<{ id: string; v: Variable | null } | null>, preview: boolean): Promise<PaletteSemResult> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  let sem = ownedCollection(cols, 'semantic');
  const darkMode = !!sem && !!findModeByName(sem.modes, DARK_MODE_NAME, sem.defaultModeId);
  const byName = new Map<string, Variable>();
  if (sem) for (const v of await figma.variables.getLocalVariablesAsync()) if (v.variableCollectionId === sem.id && !byName.has(v.name)) byName.set(v.name, v);
  const out: PaletteSemResult = { made: 0, changed: 0, same: 0, kept: [], darkMode };
  for (const [role, gName] of Object.entries(map)) {
    const tg = await targetOf(gName);
    if (!tg) continue;
    const g = tg.v;
    const v = byName.get(role);
    const kind = paletteRoleKind({ exists: !!v, mark: v ? pd(v, PALETTE_ROLE_KEY) : '', manual: v ? isManualVar(v) : false, defAlias: v && sem ? aliasId(v.valuesByMode[sem.defaultModeId]) : null, target: tg.id });
    if (kind === 'kept') { out.kept.push(role); continue; }
    if (kind === 'same') { out.same++; continue; }
    if (kind === 'make') {
      out.made++;
      if (preview || !g) continue;
      if (!sem) sem = ensureOwnedCollection(cols, 'semantic');
      const nv = figma.variables.createVariable(role, sem, g.resolvedType);
      for (const m of sem.modes) nv.setValueForMode(m.modeId, figma.variables.createVariableAlias(g));
      nv.scopes = scopesForType(scopeForSemanticRole(role) ?? (scopesOf(g) as ScopeName[]), g.resolvedType) as VariableScope[];
      setPd(nv, PALETTE_ROLE_KEY, g.id);
      byName.set(role, nv);
      continue;
    }
    // change — 팔레트가 만든 것
    out.changed++;
    if (preview || !v || !sem || !g) continue;
    const old = pd(v, PALETTE_ROLE_KEY);
    const picked = pickedModes(v);
    const alias = figma.variables.createVariableAlias(g);
    v.setValueForMode(sem.defaultModeId, alias);
    for (const m of sem.modes) {
      if (m.modeId === sem.defaultModeId || picked.has(m.modeId)) continue;
      if (aliasId(v.valuesByMode[m.modeId]) === old) v.setValueForMode(m.modeId, alias); // 아직 계산하지 않은 칸만 함께(PS-D5 ④)
    }
    setPd(v, PALETTE_ROLE_KEY, g.id);
  }
  return out;
}
