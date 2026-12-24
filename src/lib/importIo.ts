/* ============================================================
   importIo.ts — JSON 가져오기 견주기 · 쓰기(docs/json-import.md §4 · §6 — B.128). figma 의존.
   읽기 · 견주기 규칙은 importers.ts(순수).
   ============================================================ */
import { classifyImport, type ExistingCollections, type ExistingVar, type ImportKind, type ImportReason, type ImportRow, type ImportValue, type ParsedImport, type TextField } from './importers';
import { ensureOwnedCollection, ownedCollections } from './collectionRoles';
import { exportModeKey } from './exporters';
import { fontStyleForWeight } from './textStyles';
import { scopesOf, setScopes } from './hiddenScopes';
import { IMPORTED_KEY, MANUAL_KEY, scopesForNew } from './varKind';
import { recordImportedDark, darkModeOf } from './themeApply';

type Alias = { type?: string; id?: string };
const isAlias = (x: unknown): x is VariableAlias => !!x && typeof x === 'object' && (x as Alias).type === 'VARIABLE_ALIAS';

function toImportValue(v: VariableValue | undefined, byId: Map<string, Variable>): ImportValue | undefined {
  if (v == null) return undefined;
  if (isAlias(v)) {
    const t = byId.get(v.id);
    return t ? { t: 'alias', target: t.name } : undefined;
  }
  if (typeof v === 'number') return { t: 'num', n: v };
  if (typeof v === 'string') return { t: 'str', s: v };
  if (typeof v === 'boolean') return { t: 'bool', b: v };
  if (typeof v === 'object' && 'r' in v) {
    const c = v as RGBA;
    return { t: 'color', r: c.r, g: c.g, b: c.b, a: 'a' in c && typeof c.a === 'number' ? c.a : 1 };
  }
  return undefined;
}

interface Read {
  existing: ExistingVar[];
  cols: ExistingCollections;
  all: VariableCollection[];
  byId: Map<string, Variable>;
}
/** 로컬 변수 → 견주기 입력(§7 `existing`). 모드 키는 Figma modeId. */
async function readExisting(): Promise<Read> {
  const all = await figma.variables.getLocalVariableCollectionsAsync();
  const list = await figma.variables.getLocalVariablesAsync();
  const owned = ownedCollections(all);
  const byId = new Map(list.map((v) => [v.id, v]));
  const colById = new Map(all.map((c) => [c.id, c]));
  const existing: ExistingVar[] = list.map((v) => {
    const col = colById.get(v.variableCollectionId);
    const modes: Record<string, ImportValue> = {};
    for (const [mid, val] of Object.entries(v.valuesByMode)) {
      const x = toImportValue(val, byId);
      if (x) modes[mid] = x;
    }
    return {
      id: v.id,
      name: v.name,
      collection: owned.global?.id === v.variableCollectionId ? 'pluginGlobal' : owned.semantic?.id === v.variableCollectionId ? 'pluginSemantic' : 'other',
      type: v.resolvedType as ImportKind,
      scopes: [...((scopesOf(v) ?? []) as string[])],
      ...(col && modes[col.defaultModeId] ? { value: modes[col.defaultModeId] } : {}),
      modes,
    };
  });
  const colInfo = (c: VariableCollection | undefined): ExistingCollections['global'] => (c ? { modes: c.modes.map((m) => ({ key: m.modeId, name: m.name })), defaultKey: c.defaultModeId } : null);
  // B.154 DU-D6 — Semantic은 Dark로 쓸 모드 · 고르기 전도 싣는다(미리보기 · 쓰기가 같은 판정).
  const sem = colInfo(owned.semantic);
  const semCols: ExistingCollections['semantic'] = sem && owned.semantic ? { ...sem } : null;
  if (semCols && owned.semantic) {
    const pick = darkModeOf(owned.semantic);
    if (pick === 'pending') semCols.darkPending = true;
    else if (pick) semCols.darkKey = pick.modeId;
  }
  return { existing, cols: { global: colInfo(owned.global), semantic: semCols }, all, byId };
}

/** 견주기(IMPORT_PREVIEW) — 쓰지 않는다. */
export async function previewImport(parsed: Pick<ParsedImport, 'items' | 'fields'>): Promise<ImportRow[]> {
  const r = await readExisting();
  return classifyImport(parsed, r.existing, r.cols);
}

export interface ImportApplyResult {
  created: number;
  updated: number;
  skipped: number;
  failed: { name: string; reason: ImportReason }[];
  canceled: number;
  /** 무엇이든 썼는가(syncHiding · commitUndo · 다시 읽기). */
  changed: boolean;
}

const FIELD_SCOPE: Record<TextField, VariableScope> = { fontSize: 'FONT_SIZE', fontWeight: 'FONT_WEIGHT', fontFamily: 'FONT_FAMILY', lineHeight: 'LINE_HEIGHT', letterSpacing: 'LETTER_SPACING' };
const yieldTick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const capMode = (key: string): string => (key ? key[0].toUpperCase() + key.slice(1) : key);

/**
 * 가져오기(IMPORT_APPLY — §6.2). 켠 줄만. 미리보기 뒤 바뀐 것은 다시 견줘 막는다(§7):
 * 이제 Same이면 건너뜀 · 이제 Can't import면 실패(사유 그대로) · New였는데 Different가 됐으면 실패 failChanged ·
 * 무료면 Different는 실패 failPro(JI-D10 — 사유 순서 failChanged 먼저).
 * 순서: Global → Semantic → 모드. 줄 하나의 실패는 그 줄만.
 */
export async function applyImport(
  parsed: Pick<ParsedImport, 'items' | 'fields'>,
  on: readonly { id: string; group: string }[],
  o: { paid: boolean; cancelled: () => boolean; onProgress: (done: number, total: number) => void },
): Promise<ImportApplyResult> {
  const read = await readExisting();
  const rows = classifyImport(parsed, read.existing, read.cols);
  const byRowId = new Map(rows.map((r) => [r.id, r]));
  const res: ImportApplyResult = { created: 0, updated: 0, skipped: 0, failed: [], canceled: 0, changed: false };
  const todo: ImportRow[] = [];
  const onIds = new Set(on.map((x) => x.id));
  for (const x of on) {
    const r = byRowId.get(x.id);
    if (!r || r.group === 'same') { res.skipped++; continue; }
    if (r.group === 'bad') { res.failed.push({ name: r.name, reason: r.reason ?? { key: 'import.failChanged' } }); continue; }
    if (x.group === 'new' && r.group === 'diff') { res.failed.push({ name: r.name, reason: { key: 'import.failChanged' } }); continue; }
    if (r.group === 'diff' && !o.paid) { res.failed.push({ name: r.name, reason: { key: 'import.failPro' } }); continue; }
    todo.push(r);
  }
  res.skipped += rows.filter((r) => !onIds.has(r.id)).length;
  const rank = (r: ImportRow): number => (r.mode ? 2 : r.tier === 'global' ? 0 : 1);
  todo.sort((a, b) => rank(a) - rank(b));
  // 별칭 대상이 이번에 함께 만들어지면 대상 먼저(같은 계층 안 Global → Global · Semantic → Semantic 별칭 — §3.6 ①)
  {
    const baseByName = new Map(todo.filter((r) => !r.mode).map((r) => [r.name, r]));
    const ordered: ImportRow[] = [];
    const seen = new Set<ImportRow>();
    const visit = (r: ImportRow, depth: number): void => {
      if (seen.has(r) || depth > 50) return;
      seen.add(r);
      const tg = r.value?.t === 'alias' ? baseByName.get(r.value.target) : undefined;
      if (tg && !r.mode && rank(tg) === rank(r)) visit(tg, depth + 1);
      ordered.push(r);
    };
    for (const r of todo) visit(r, 0);
    todo.splice(0, todo.length, ...ordered);
  }
  const made = new Map<string, Variable>(); // 이번에 만든 변수(이름 → 변수) — 별칭 대상 ①
  const varById = read.byId;
  const findVar = (name: string): Variable | undefined => {
    const m = made.get(name);
    if (m) return m;
    const pick = (c: ExistingVar['collection']): ExistingVar | undefined => read.existing.find((v) => v.collection === c && v.name === name);
    const e = pick('pluginGlobal') ?? pick('pluginSemantic') ?? pick('other');
    return e ? varById.get(e.id) : undefined;
  };
  const colFor: Partial<Record<'global' | 'semantic', VariableCollection>> = {};
  const getCol = (tier: 'global' | 'semantic'): VariableCollection => (colFor[tier] ??= ensureOwnedCollection(read.all, tier));
  const badModes = new Set<string>();
  const toValue = (r: ImportRow, existingType?: string): VariableValue | null => {
    const v = r.value;
    if (!v) return null;
    if (v.t === 'alias') {
      const t = findVar(v.target);
      return t ? figma.variables.createVariableAlias(t) : null;
    }
    if (v.t === 'color') return { r: v.r, g: v.g, b: v.b, a: v.a };
    if (v.t === 'num') return existingType === 'STRING' && r.weight ? fontStyleForWeight(r.weight.w, r.weight.italic) : v.n;
    if (v.t === 'str') return v.s;
    return v.b;
  };
  const modeIdFor = (col: VariableCollection, key: string, tier: 'global' | 'semantic'): string | null => {
    if (tier === 'semantic' && key === 'dark' && read.cols.semantic?.darkKey) return read.cols.semantic.darkKey; // B.154 DU-D6 — Dark로 쓸 모드
    if (tier === 'semantic' && read.cols.semantic?.darkPending && (key === 'dark' || /dark|night|dim/i.test(key)) && !col.modes.some((m) => exportModeKey(m.name) === key)) return null; // 고르기 전 — 모드를 더하지 않는다
    const found = col.modes.find((m) => exportModeKey(m.name) === key);
    if (found) return found.modeId;
    if (badModes.has(`${col.id}|${key}`)) return null;
    try {
      res.changed = true;
      return col.addMode(capMode(key));
    } catch {
      badModes.add(`${col.id}|${key}`);
      return null;
    }
  };
  let done = 0;
  for (const r of todo) {
    if (o.cancelled()) { res.canceled = todo.length - done; break; }
    try {
      const col = getCol(r.tier);
      const exVar = r.varId ? varById.get(r.varId) : r.mode ? findVar(r.name) : undefined;
      const value = toValue(r, exVar?.resolvedType);
      if (value == null) { res.failed.push({ name: r.name, reason: { key: 'import.rsAlias', vars: { target: r.value?.t === 'alias' ? r.value.target : '' } } }); continue; }
      if (r.mode) {
        const target = exVar ?? made.get(r.name);
        if (!target) { res.failed.push({ name: `${r.name} · ${r.modeName ?? r.mode}`, reason: { key: 'import.rsNoBase' } }); continue; }
        const mid = modeIdFor(col, r.mode, r.tier === 'semantic' ? 'semantic' : 'global');
        if (!mid) { res.failed.push({ name: `${r.name} · ${r.modeName ?? r.mode}`, reason: { key: 'import.failMode', vars: { mode: capMode(r.mode) } } }); continue; }
        target.setValueForMode(mid, value);
        if (r.tier === 'semantic') recordImportedDark(target, col, mid); // JSON의 Dark 값은 [Create Dark]가 덮어쓰지 않게(B.146 NS-D8)
        if (r.group === 'diff') res.updated++;
        else res.created++;
      } else if (r.group === 'diff' && exVar) {
        exVar.setValueForMode(col.defaultModeId, value);
        if (r.description != null) exVar.description = r.description;
        res.updated++;
      } else {
        const kind = (r.kind ?? 'STRING') as VariableResolvedDataType;
        const v = figma.variables.createVariable(r.name, col, kind);
        for (const m of col.modes) v.setValueForMode(m.modeId, value);
        const scopes = r.field && kind === (r.field === 'fontFamily' ? 'STRING' : 'FLOAT') ? [FIELD_SCOPE[r.field]] : scopesForNew(r.name, kind);
        if (scopes) setScopes(v, scopes as VariableScope[]);
        if (r.description) v.description = r.description;
        const pd = v as unknown as { setPluginData?: (k: string, val: string) => void };
        pd.setPluginData?.(MANUAL_KEY, '1');
        pd.setPluginData?.(IMPORTED_KEY, '1'); // Semantic(JI-D10) · Global(다크 후보 — B.146 NS-D7)
        made.set(r.name, v);
        res.created++;
      }
      res.changed = true;
    } catch (e) {
      res.failed.push({ name: r.name, reason: { key: 'import.failError', vars: { message: e instanceof Error ? e.message : String(e) } } });
    } finally {
      done++;
      if (done % 20 === 0 || done === todo.length) {
        o.onProgress(done, todo.length);
        await yieldTick();
      }
    }
  }
  return res;
}
