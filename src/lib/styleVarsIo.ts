/* ============================================================
   styleVarsIo.ts — 도구 탭 스타일 → 변수 읽기 · 쓰기(ia-v4 §4.11b — B.127). figma 의존. 계획은 styleVars.ts(순수).
   ============================================================ */
import { planStv, stvSig, type StvField, type StvGroup, type StvPaintIn, type StvStyleIn, type StvVarIn, type StvWhy } from './styleVars';
import { collectionTiers, ensureOwnedCollection, ownedCollections } from './collectionRoles';
import { colorKey, rgbToHex } from './tokens';
import { valueKeyOf } from './sameValue';
import { scopesOf, setScopes } from './hiddenScopes';
import { mergeScopes } from './scopes';
import type { ResolvedType } from './tokens';

type Alias = { type?: string; id?: string };
const isAlias = (x: unknown): x is VariableAlias => !!x && typeof x === 'object' && (x as Alias).type === 'VARIABLE_ALIAS';
const r2 = (n: number): number => Math.round(n * 100) / 100;
const hexA = (c: RGB | RGBA, opacity = 1): { hex: string; alpha: number } => ({ hex: rgbToHex(c), alpha: r2(('a' in c ? c.a : 1) * opacity) });

/** 칠 하나 → 읽은 모습. 스타일 쪽 붙은 칸(`boundVariables.paints[i]`)도 본다. */
function paintIn(p: Paint, styleBound: unknown): StvPaintIn {
  const own = (p as { boundVariables?: { color?: unknown } }).boundVariables?.color;
  const bound = !!own || !!styleBound;
  if (p.type !== 'SOLID') return { type: p.type, visible: p.visible !== false, bound };
  return { type: 'SOLID', visible: p.visible !== false, ...hexA(p.color, p.opacity ?? 1), bound };
}
function effectIn(e: Effect, styleBound: unknown): StvPaintIn {
  const own = (e as { boundVariables?: { color?: unknown } }).boundVariables?.color;
  const bound = !!own || !!styleBound;
  if (e.type !== 'DROP_SHADOW' && e.type !== 'INNER_SHADOW') return { type: e.type, visible: e.visible !== false, bound };
  return { type: e.type, visible: e.visible !== false, ...hexA(e.color), bound };
}
const cssColor = (hex: string, alpha = 1): string => {
  const n = parseInt(hex.slice(1), 16);
  return alpha >= 1 ? hex : `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};
/** 화면 견본 — 첫 칠(그러데이션은 정지점 색으로, 이미지 · 동영상은 회색). */
function swatchOf(paints: readonly Paint[]): string | undefined {
  const p = paints[0];
  if (!p) return undefined;
  if (p.type === 'SOLID') return cssColor(rgbToHex(p.color), r2(p.opacity ?? 1));
  if (p.type.startsWith('GRADIENT')) {
    const stops = (p as GradientPaint).gradientStops.map((s) => cssColor(rgbToHex(s.color), r2(s.color.a)));
    return stops.length > 1 ? `linear-gradient(90deg, ${stops.join(', ')})` : stops[0];
  }
  return '#8a8a8a';
}

/** 로컬 스타일 셋(색 · 글자 · 효과)을 읽는다 — 순서는 Figma 스타일 패널 순서. */
async function readStyles(): Promise<{ styles: StvStyleIn[]; byId: Map<string, BaseStyle> }> {
  const styles: StvStyleIn[] = [];
  const byId = new Map<string, BaseStyle>();
  for (const s of await figma.getLocalPaintStylesAsync()) {
    byId.set(s.id, s);
    const sb = (s.boundVariables as { paints?: unknown[] } | undefined)?.paints ?? [];
    styles.push({ id: s.id, name: s.name, kind: 'color', paints: s.paints.map((p, i) => paintIn(p, sb[i])), ...(swatchOf(s.paints) ? { swatch: swatchOf(s.paints) } : {}) });
  }
  for (const s of await figma.getLocalTextStylesAsync()) {
    byId.set(s.id, s);
    const bv = (s.boundVariables ?? {}) as Record<string, unknown>;
    const lh = s.lineHeight;
    const ls = s.letterSpacing;
    styles.push({
      id: s.id,
      name: s.name,
      kind: 'text',
      text: {
        fontSize: r2(s.fontSize),
        lineHeight: lh.unit === 'AUTO' ? { unit: 'AUTO', value: 0 } : { unit: lh.unit, value: r2(lh.value) },
        letterSpacing: { unit: ls.unit, value: r2(ls.value) },
        family: s.fontName.family,
        bound: { fontSize: !!bv.fontSize, lineHeight: !!bv.lineHeight, letterSpacing: !!bv.letterSpacing, fontFamily: !!bv.fontFamily },
      },
    });
  }
  for (const s of await figma.getLocalEffectStylesAsync()) {
    byId.set(s.id, s);
    const sb = (s.boundVariables as { effects?: unknown[] } | undefined)?.effects ?? [];
    const sh = s.effects.find((e) => (e.type === 'DROP_SHADOW' || e.type === 'INNER_SHADOW') && e.visible !== false) as DropShadowEffect | undefined;
    styles.push({ id: s.id, name: s.name, kind: 'effect', paints: s.effects.map((e, i) => effectIn(e, sb[i])), ...(sh ? { swatch: cssColor(rgbToHex(sh.color), r2(sh.color.a)) } : {}) });
  }
  return { styles, byId };
}

/** 로컬 변수 → 읽은 모습(계층 · 플러그인 컬렉션 · 원시값 · 별칭을 따라간 값 키 · 숨김 규칙을 거친 용도). */
async function readVars(): Promise<{ vars: StvVarIn[]; cols: VariableCollection[]; byId: Map<string, Variable> }> {
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  const list = await figma.variables.getLocalVariablesAsync();
  const tiers = collectionTiers(cols, list);
  const owned = ownedCollections(cols);
  const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
  const byId = new Map(list.map((v) => [v.id, v]));
  const keyOf = (v: Variable): string | null => {
    let cur: Variable | undefined = v;
    for (let i = 0; i < 12 && cur; i++) {
      const val: VariableValue | undefined = cur.valuesByMode[modeOf.get(cur.variableCollectionId) ?? ''];
      if (isAlias(val)) { cur = byId.get(val.id); continue; }
      if (val && typeof val === 'object' && 'r' in val) return colorKey(rgbToHex(val as RGB), (val as RGBA).a);
      if (typeof val === 'number') return valueKeyOf('num', val);
      if (typeof val === 'string') return val;
      return null;
    }
    return null;
  };
  const vars: StvVarIn[] = list.map((v) => ({
    id: v.id,
    name: v.name,
    type: v.resolvedType,
    tier: tiers.get(v.variableCollectionId) ?? 0,
    pluginGlobal: owned.global?.id === v.variableCollectionId,
    pluginSemantic: owned.semantic?.id === v.variableCollectionId,
    raw: !isAlias(v.valuesByMode[modeOf.get(v.variableCollectionId) ?? '']),
    key: keyOf(v),
    scopes: [...((scopesOf(v) ?? []) as string[])],
  }));
  return { vars, cols, byId };
}

/** 읽기(STV_READ) — 미리보기 줄. 쓰지 않는다. */
export async function readStvPlan(): Promise<{ groups: StvGroup[]; skipped: number }> {
  const { styles } = await readStyles();
  const { vars } = await readVars();
  const p = planStv(styles, vars);
  return { groups: p.groups, skipped: p.skipped };
}

export interface StvRunResult {
  connected: number;
  created: number;
  reused: number;
  skipped: { name: string; why: StvWhy }[];
  failed: { name: string; message: string }[];
  /** 무엇이든 바꿨는가(syncHiding · commitUndo). */
  changed: boolean;
}

const yieldTick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const BATCH = 50;

/**
 * 실행(STV_RUN) — 켠 스타일만. 쓰기 직전 다시 읽어 읽을 때와 다르면(지워짐 포함) "Changed since read"로 건너뛴다.
 * 순서: Global → Semantic → 스타일 칸 붙이기. 스타일 하나의 실패는 그 스타일만 Failed(만든 변수는 남김).
 */
export async function runStv(sent: readonly { id: string; sig: string }[]): Promise<StvRunResult> {
  const res: StvRunResult = { connected: 0, created: 0, reused: 0, skipped: [], failed: [], changed: false };
  const { styles, byId: styleById } = await readStyles();
  const now = new Map(styles.map((s) => [s.id, s]));
  const only = new Set<string>();
  for (const x of sent) {
    const s = now.get(x.id);
    if (!s || stvSig(s) !== x.sig) res.skipped.push({ name: s?.name ?? '', why: 'changed' });
    else only.add(x.id);
  }
  const { vars, cols, byId: varById } = await readVars();
  const plan = planStv(styles, vars, only);
  for (const g of plan.groups) for (const r of g.rows) if (r.why && r.why !== 'connected') res.skipped.push({ name: r.name, why: r.why });

  // ① Global
  const made = new Map<string, Variable>();
  let gCol: VariableCollection | undefined;
  let k = 0;
  for (const g of plan.globals) {
    if (g.reuseId) {
      const v = varById.get(g.reuseId);
      if (!v) continue;
      if (g.addScopes?.length) {
        const cur = (scopesOf(v) ?? ['ALL_SCOPES']) as string[];
        const next = mergeScopes(cur, g.addScopes, v.resolvedType as ResolvedType);
        if (next.join() !== cur.join()) { setScopes(v, next as VariableScope[]); res.changed = true; }
      }
      made.set(g.ref, v);
      res.reused++;
      continue;
    }
    gCol ??= ensureOwnedCollection(cols, 'global');
    const v = figma.variables.createVariable(g.name, gCol, g.type);
    const value: VariableValue = typeof g.value === 'object' ? { ...hexToRgb(g.value.hex), a: g.value.alpha } : g.value;
    for (const m of gCol.modes) v.setValueForMode(m.modeId, value);
    v.hiddenFromPublishing = true; // 직접 사용 방지(지금 Global 만들기와 같음)
    setScopes(v, g.scopes as VariableScope[]);
    made.set(g.ref, v);
    res.created++;
    res.changed = true;
    if (++k % BATCH === 0) await yieldTick();
  }
  // ② Semantic — 모든 모드에서 그 Global을 가리키는 별칭. 표시(dsl.autoRole)는 달지 않는다(ST-P4).
  let sCol: VariableCollection | undefined;
  for (const s of plan.semantics) {
    if (s.reuseId) {
      const v = varById.get(s.reuseId);
      if (v) { made.set(s.ref, v); res.reused++; }
      continue;
    }
    const target = made.get(s.target);
    if (!target) continue;
    sCol ??= ensureOwnedCollection(cols, 'semantic');
    const v = figma.variables.createVariable(s.name, sCol, s.type);
    for (const m of sCol.modes) v.setValueForMode(m.modeId, figma.variables.createVariableAlias(target));
    setScopes(v, s.scopes as VariableScope[]);
    made.set(s.ref, v);
    res.created++;
    res.changed = true;
    if (++k % BATCH === 0) await yieldTick();
  }
  // ③ 스타일 칸 붙이기
  let n = 0;
  for (const b of plan.binds) {
    const st = styleById.get(b.styleId);
    try {
      if (!st) throw new Error('style not found');
      const vOf = (ref: string): Variable => {
        const v = made.get(ref);
        if (!v) throw new Error('variable not found');
        return v;
      };
      if (b.kind === 'color') {
        const ps = st as PaintStyle;
        const paints = ps.paints.slice();
        for (const it of b.items) paints[it.index as number] = figma.variables.setBoundVariableForPaint(paints[it.index as number] as SolidPaint, 'color', vOf(it.ref));
        ps.paints = paints;
      } else if (b.kind === 'effect') {
        const es = st as EffectStyle;
        const effects = es.effects.slice();
        for (const it of b.items) effects[it.index as number] = figma.variables.setBoundVariableForEffect(effects[it.index as number], 'color', vOf(it.ref));
        es.effects = effects;
      } else {
        const ts = st as TextStyle;
        await figma.loadFontAsync(ts.fontName); // 글꼴을 불러오지 않은 스타일에는 쓸 수 없다
        for (const it of b.items) ts.setBoundVariable(it.field as StvField as VariableBindableTextField, vOf(it.ref));
      }
      res.connected++;
      res.changed = true;
    } catch (e) {
      res.failed.push({ name: b.name, message: e instanceof Error ? e.message : String(e) });
    }
    if (++n % BATCH === 0) await yieldTick();
  }
  return res;
}

function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace('#', ''), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}
