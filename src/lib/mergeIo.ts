/* ============================================================
   mergeIo.ts — 도구 탭 Merge duplicates 읽기 · 쓰기(ia-v4 §4.13 — B.143). figma 의존. 계획(묶기 · 수)은 mergeDupes.ts(순수).
   읽기: 파일 전체 걷기(walkFile — 안 쓰는 변수 찾기와 같은 걷기) + 로컬 스타일 · 변수 → 자리(쓰임)와 묶음.
   쓰기: 다시 읽기 → 묶음마다 자리 옮기기(본체 먼저 · 인스턴스 안쪽은 다시 읽어 남은 것만) → 실패면 그 묶음 되돌림 → 확인 뒤 지우기.
   commitUndo는 부르는 쪽(code.ts)이 finally에서 한 번(MG-D8).
   ============================================================ */
import { ID_RECORD_KEYS, rewriteIdRecord, groupByKey, normColors, skipWhy, styleGroupKey, varGroupKey, type MgGroup, type MgKind, type MgMember, type MgSkipWhy, type MgWhy, type ModeValue, type VarIn } from './mergeDupes';
import { collectAliasIds, readProp, walkFile, type ScanHooks } from './unusedVars';
import { loadFontWithin } from './bind';
import { rgbToHex } from './tokens';

type Alias = { type?: string; id?: string };
const isAlias = (x: unknown): x is VariableAlias => !!x && typeof x === 'object' && (x as Alias).type === 'VARIABLE_ALIAS' && typeof (x as Alias).id === 'string';
const r2 = (n: number): number => Math.round(n * 100) / 100;
/** 한 묶음 지울 것 하나의 고르기 레이어 id 상한 — 메시지가 커지지 않게(고르기 자체는 200개 상한 — SELECT_CAP). */
const LAYER_CAP = 500;

/* ---------- 자리 ---------- */

type PaintProp = 'fills' | 'strokes';
type StyleProp = 'fillStyleId' | 'strokeStyleId' | 'effectStyleId' | 'textStyleId';
/** 변수 자리 — 옮길 수 있는 것. */
export type VarSpot =
  | { t: 'field'; node: SceneNode; field: string; id: string }
  | { t: 'paint'; node: SceneNode; prop: PaintProp; i: number; id: string }
  | { t: 'effect'; node: SceneNode; i: number; field: string; id: string }
  | { t: 'grid'; node: SceneNode; i: number; field: string; id: string }
  | { t: 'range'; node: TextNode; start: number; end: number; field: string; id: string }
  | { t: 'rangeFill'; node: TextNode; start: number; end: number; i: number; id: string }
  | { t: 'stylePaint'; style: PaintStyle; i: number; id: string }
  | { t: 'styleEffect'; style: EffectStyle; i: number; field: string; id: string }
  | { t: 'styleGrid'; style: GridStyle; i: number; field: string; id: string }
  | { t: 'styleText'; style: TextStyle; field: string; id: string }
  | { t: 'alias'; v: Variable; modeId: string; id: string };
/** 스타일 자리. */
export type StyleSpot =
  | { t: 'sid'; node: SceneNode; prop: StyleProp; id: string }
  | { t: 'rsid'; node: TextNode; start: number; end: number; prop: 'textStyleId' | 'fillStyleId'; id: string };

/** 노드 배열 필드 · 글자 필드 — 한 값 필드 자리로 세지 않는다(따로 센다). */
const NODE_ARRAY_FIELDS = new Set(['fills', 'strokes', 'effects', 'layoutGrids', 'componentProperties', 'textRangeFills']);
const TEXT_FIELDS = new Set(['fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'letterSpacing', 'lineHeight', 'paragraphSpacing', 'paragraphIndent']);

interface Refs {
  vars: VarSpot[];
  styles: StyleSpot[];
  /** 옮길 수 없는 자리 — 대상 id · 이유(쓰임 수에도 든다). */
  blocked: { id: string; why: MgWhy; node?: SceneNode }[];
}
const newRefs = (): Refs => ({ vars: [], styles: [], blocked: [] });

const arr = (x: unknown): readonly unknown[] => (Array.isArray(x) ? x : []);
const gradientIds = (p: unknown): string[] => {
  const out: string[] = [];
  for (const s of arr((p as { gradientStops?: unknown }).gradientStops)) {
    const c = (s as { boundVariables?: { color?: unknown } }).boundVariables?.color;
    if (isAlias(c)) out.push(c.id);
  }
  return out;
};
const strId = (x: unknown): string | null => (typeof x === 'string' && x ? x : null);

/** 칠 배열 하나의 변수 자리(단색 color) · 그러데이션 이유. */
function paintRefs(paints: unknown, push: (i: number, id: string) => void, blocked: (id: string) => void): void {
  arr(paints).forEach((p, i) => {
    const c = (p as { boundVariables?: { color?: unknown } }).boundVariables?.color;
    if (isAlias(c)) push(i, c.id);
    for (const g of gradientIds(p)) blocked(g);
  });
}
/** 효과 · 격자 배열의 필드마다 자리. */
function fieldRefs(list: unknown, push: (i: number, field: string, id: string) => void): void {
  arr(list).forEach((e, i) => {
    const bv = (e as { boundVariables?: Record<string, unknown> }).boundVariables ?? {};
    for (const f of Object.keys(bv)) if (isAlias(bv[f])) push(i, f, (bv[f] as VariableAlias).id);
  });
}

/** 한 레이어의 자리(ia-v4 §4.13 "쓰임 수") — 글자 레이어의 글자 필드 · 칠 · 글자 · 칠 스타일은 구간으로만. */
export function nodeRefs(n: SceneNode, into: Refs): void {
  const isText = n.type === 'TEXT';
  const bv = (readProp(n, 'boundVariables') ?? {}) as Record<string, unknown>;
  for (const f of Object.keys(bv)) {
    if (NODE_ARRAY_FIELDS.has(f)) continue;
    if (isText && TEXT_FIELDS.has(f)) continue;
    const a = bv[f];
    if (isAlias(a)) into.vars.push({ t: 'field', node: n, field: f, id: a.id });
  }
  // 컴포넌트 속성 — 인스턴스 속성 연결 · 속성 정의(세트 · 세트 밖 컴포넌트만 — 세트 안 베리언트는 읽으면 예외)
  const cp = new Set<string>();
  collectAliasIds(bv.componentProperties, cp);
  const isSet = n.type === 'COMPONENT_SET';
  const isLoneComp = n.type === 'COMPONENT' && (n.parent as BaseNode | null)?.type !== 'COMPONENT_SET';
  if (isSet || isLoneComp) collectAliasIds(readProp(n, 'componentPropertyDefinitions'), cp);
  for (const id of cp) into.blocked.push({ id, why: 'prop', node: n });
  // 프로토타입
  const rx = new Set<string>();
  collectAliasIds(readProp(n, 'reactions'), rx);
  for (const id of rx) into.blocked.push({ id, why: 'proto', node: n });
  const gb = (id: string): void => { into.blocked.push({ id, why: 'gradient', node: n }); };
  if (!isText) paintRefs(readProp(n, 'fills'), (i, id) => into.vars.push({ t: 'paint', node: n, prop: 'fills', i, id }), gb);
  paintRefs(readProp(n, 'strokes'), (i, id) => into.vars.push({ t: 'paint', node: n, prop: 'strokes', i, id }), gb);
  fieldRefs(readProp(n, 'effects'), (i, field, id) => into.vars.push({ t: 'effect', node: n, i, field, id }));
  fieldRefs(readProp(n, 'layoutGrids'), (i, field, id) => into.vars.push({ t: 'grid', node: n, i, field, id }));
  // 스타일 연결
  const props: StyleProp[] = isText ? ['strokeStyleId', 'effectStyleId'] : ['fillStyleId', 'strokeStyleId', 'effectStyleId'];
  for (const p of props) {
    const id = strId(readProp(n, p));
    if (id) into.styles.push({ t: 'sid', node: n, prop: p, id });
  }
  if (isText) {
    const tn = n as TextNode;
    let segs: { start: number; end: number; boundVariables?: Record<string, unknown>; fills?: readonly Paint[]; textStyleId?: string; fillStyleId?: string }[] = [];
    try {
      segs = tn.getStyledTextSegments(['boundVariables', 'fills', 'textStyleId', 'fillStyleId']) as typeof segs;
    } catch {
      segs = [];
    }
    for (const s of segs) {
      const sbv = s.boundVariables ?? {};
      for (const f of Object.keys(sbv)) if (isAlias(sbv[f])) into.vars.push({ t: 'range', node: tn, start: s.start, end: s.end, field: f, id: (sbv[f] as VariableAlias).id });
      paintRefs(s.fills, (i, id) => into.vars.push({ t: 'rangeFill', node: tn, start: s.start, end: s.end, i, id }), gb);
      const ts = strId(s.textStyleId);
      if (ts) into.styles.push({ t: 'rsid', node: tn, start: s.start, end: s.end, prop: 'textStyleId', id: ts });
      const fs = strId(s.fillStyleId);
      if (fs) into.styles.push({ t: 'rsid', node: tn, start: s.start, end: s.end, prop: 'fillStyleId', id: fs });
    }
  }
}

/** 스타일 안 변수 자리. */
function styleRefs(paints: readonly PaintStyle[], effects: readonly EffectStyle[], grids: readonly GridStyle[], texts: readonly TextStyle[], into: Refs): void {
  for (const s of paints) paintRefs(s.paints, (i, id) => into.vars.push({ t: 'stylePaint', style: s, i, id }), (id) => into.blocked.push({ id, why: 'gradient' }));
  for (const s of effects) fieldRefs(s.effects, (i, field, id) => into.vars.push({ t: 'styleEffect', style: s, i, field, id }));
  for (const s of grids) fieldRefs(s.layoutGrids, (i, field, id) => into.vars.push({ t: 'styleGrid', style: s, i, field, id }));
  for (const s of texts) {
    const bv = (s.boundVariables ?? {}) as Record<string, unknown>;
    for (const f of Object.keys(bv)) if (isAlias(bv[f])) into.vars.push({ t: 'styleText', style: s, field: f, id: (bv[f] as VariableAlias).id });
  }
}

/* ---------- 묶음 ---------- */

type ExtCol = VariableCollection & { isExtension?: boolean; rootVariableCollectionId?: string; parentVariableCollectionId?: string; variableOverrides?: unknown };

function modeValueOf(type: string, x: unknown): ModeValue | null {
  if (isAlias(x)) return { alias: x.id };
  if (type === 'COLOR' && x && typeof x === 'object' && 'r' in (x as object)) {
    const c = x as RGBA;
    return { color: { hex: rgbToHex(c), alpha: typeof c.a === 'number' ? c.a : 1 } };
  }
  if (type === 'FLOAT' && typeof x === 'number') return { num: x };
  if (type === 'STRING' && typeof x === 'string') return { str: x };
  if (type === 'BOOLEAN' && typeof x === 'boolean') return { bool: x };
  return null;
}
const KIND_OF: Record<string, MgKind> = { COLOR: 'color', FLOAT: 'num', STRING: 'text', BOOLEAN: 'bool' };
const cssColor = (hex: string, alpha = 1): string => {
  const n = parseInt(hex.slice(1), 16);
  return alpha >= 1 ? hex : `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${r2(alpha)})`;
};
const hexLabel = (hex: string, a: number): string => `${hex.toUpperCase()}${a < 1 ? ` ${Math.round(a * 100)}%` : ''}`;

/** 쓰임 표 — 대상 id → 쓰임 수 · 레이어 · 이유. */
interface UseRow { uses: number; layers: Set<string>; why: Set<MgWhy> }
function useTable(refs: Refs): Map<string, UseRow> {
  const m = new Map<string, UseRow>();
  const row = (id: string): UseRow => {
    let r = m.get(id);
    if (!r) { r = { uses: 0, layers: new Set(), why: new Set() }; m.set(id, r); }
    return r;
  };
  const layerOf = (s: VarSpot | StyleSpot): SceneNode | undefined => ('node' in s ? s.node : undefined);
  for (const s of [...refs.vars, ...refs.styles]) {
    const r = row(s.id);
    r.uses++;
    const n = layerOf(s);
    if (n && r.layers.size < LAYER_CAP) r.layers.add(n.id);
  }
  for (const b of refs.blocked) {
    const r = row(b.id);
    r.uses++;
    r.why.add(b.why);
    if (b.node && r.layers.size < LAYER_CAP) r.layers.add(b.node.id);
  }
  return m;
}
const memberOf = (id: string, name: string, t: Map<string, UseRow>): MgMember => {
  const r = t.get(id);
  return { id, name, uses: r?.uses ?? 0, layerIds: r ? [...r.layers] : [], why: r ? [...r.why] : [] };
};

interface Read {
  refs: Refs;
  groups: MgGroup[];
  vars: Map<string, Variable>;
  styles: Map<string, BaseStyle>;
  cancelled: boolean;
}

/** 파일 전체를 읽어 자리 · 묶음을 만든다(읽기 · 실행 ① 공통). */
async function readAll(hooks: ScanHooks): Promise<Read> {
  const refs = newRefs();
  const w = await walkFile((n) => nodeRefs(n, refs), hooks);
  if (w.cancelled) return { refs, groups: [], vars: new Map(), styles: new Map(), cancelled: true };
  const [paints, texts, effects, grids] = await Promise.all([
    figma.getLocalPaintStylesAsync(),
    figma.getLocalTextStylesAsync(),
    figma.getLocalEffectStylesAsync(),
    figma.getLocalGridStylesAsync(),
  ]);
  styleRefs(paints, effects, grids, texts, refs);
  const cols = (await figma.variables.getLocalVariableCollectionsAsync()) as ExtCol[];
  const allVars = await figma.variables.getLocalVariablesAsync();
  for (const v of allVars) {
    for (const modeId of Object.keys(v.valuesByMode)) {
      const x = v.valuesByMode[modeId];
      if (isAlias(x)) refs.vars.push({ t: 'alias', v, modeId, id: x.id });
    }
  }
  // 확장 컬렉션(MG-P8) — 덮어쓴 값의 별칭은 이유로만(쓰임 수에 넣지 않음 — 아래에서 uses를 되돌림)
  const extIds = new Set<string>();
  const extBases = new Set<string>();
  for (const c of cols) {
    if (!c.isExtension) continue;
    extIds.add(c.id);
    if (c.rootVariableCollectionId) extBases.add(c.rootVariableCollectionId);
    if (c.parentVariableCollectionId) extBases.add(c.parentVariableCollectionId);
  }
  const extRefs = new Set<string>();
  for (const c of cols) if (c.isExtension) collectAliasIds(c.variableOverrides, extRefs);
  const table = useTable(refs);
  for (const id of extRefs) {
    const r = table.get(id) ?? { uses: 0, layers: new Set<string>(), why: new Set<MgWhy>() };
    r.why.add('ext');
    table.set(id, r);
  }
  const groups: MgGroup[] = [];
  const vars = new Map<string, Variable>();
  // 변수 묶음
  const colOrder = new Map(cols.map((c, i) => [c.id, i]));
  const colById = new Map(cols.map((c) => [c.id, c]));
  const vin: (VarIn & { v: Variable })[] = [];
  for (const v of allVars) {
    vars.set(v.id, v);
    const c = colById.get(v.variableCollectionId);
    if (!c || v.remote || c.remote || extIds.has(c.id) || extBases.has(c.id)) continue;
    vin.push({ id: v.id, name: v.name, collectionId: c.id, type: v.resolvedType, values: c.modes.map((m) => modeValueOf(v.resolvedType, v.valuesByMode[m.modeId])), v });
  }
  for (const g of groupByKey(vin, varGroupKey)) {
    const first = g.items[0];
    const c = colById.get(first.collectionId) as VariableCollection;
    const dv = first.values[Math.max(0, c.modes.findIndex((m) => m.modeId === c.defaultModeId))] as ModeValue;
    let label = '';
    let swatch: string | undefined;
    if ('alias' in dv) {
      const t = vars.get(dv.alias);
      label = `→ ${t?.name ?? '?'}`;
    } else if ('color' in dv) {
      label = hexLabel(dv.color.hex, dv.color.alpha);
      swatch = cssColor(dv.color.hex, dv.color.alpha);
    } else if ('num' in dv) label = String(r2(dv.num));
    else if ('str' in dv) label = dv.str;
    else label = dv.bool ? 'true' : 'false';
    if (first.type === 'COLOR' && 'alias' in dv) {
      const t = vars.get(dv.alias);
      const tv = t ? modeValueOf('COLOR', t.valuesByMode[Object.keys(t.valuesByMode)[0]]) : null;
      if (tv && 'color' in tv) swatch = cssColor(tv.color.hex, tv.color.alpha);
    }
    groups.push({
      key: g.key, tab: 'vars', kind: KIND_OF[first.type] ?? 'text', label, ...(swatch ? { swatch } : {}),
      collection: c.name, order: colOrder.get(c.id) ?? 0, modes: c.modes.length,
      members: g.items.map((x) => memberOf(x.id, x.name, table)),
    });
  }
  // 스타일 묶음(MG-D12)
  const styles = new Map<string, BaseStyle>();
  const hexOf = (c: { r: number; g: number; b: number }): string => rgbToHex(c);
  const sk = (s: BaseStyle): boolean => !(s as { remote?: boolean }).remote;
  const paintIn = paints.filter(sk).map((s) => { styles.set(s.id, s); return { s, key: styleGroupKey('paint', normColors({ paints: s.paints, bv: s.boundVariables ?? null }, hexOf)) }; });
  const TEXT_PROPS = ['fontName', 'fontSize', 'lineHeight', 'letterSpacing', 'paragraphSpacing', 'paragraphIndent', 'listSpacing', 'hangingPunctuation', 'hangingList', 'textCase', 'textDecoration', 'textDecorationStyle', 'textDecorationOffset', 'textDecorationThickness', 'textDecorationColor', 'textDecorationSkipInk', 'leadingTrim', 'fontVariations', 'boundVariables'];
  const textIn = texts.filter(sk).map((s) => {
    styles.set(s.id, s);
    const o: Record<string, unknown> = {};
    for (const k of TEXT_PROPS) { const v = readProp(s, k); if (v !== undefined && typeof v !== 'symbol') o[k] = v; }
    return { s, key: styleGroupKey('textStyle', normColors(o, hexOf)) };
  });
  const effIn = effects.filter(sk).map((s) => { styles.set(s.id, s); return { s, key: styleGroupKey('effect', normColors({ effects: s.effects, bv: s.boundVariables ?? null }, hexOf)) }; });
  const EFFECT_NAME: Record<string, string> = { DROP_SHADOW: 'Drop shadow', INNER_SHADOW: 'Inner shadow', LAYER_BLUR: 'Layer blur', BACKGROUND_BLUR: 'Background blur', NOISE: 'Noise', TEXTURE: 'Texture', GLASS: 'Glass' };
  const more = (n: number): string => (n > 1 ? ` +${n - 1}` : '');
  for (const g of groupByKey(paintIn, (x) => x.key)) {
    const p = g.items[0].s.paints[0];
    const solid = p && p.type === 'SOLID' ? (p as SolidPaint) : null;
    const label = (solid ? hexLabel(rgbToHex(solid.color), r2(solid.opacity ?? 1)) : p ? p.type.toLowerCase().replace(/_/g, ' ') : '—') + more(g.items[0].s.paints.length);
    groups.push({ key: g.key, tab: 'styles', kind: 'paint', label, ...(solid ? { swatch: cssColor(rgbToHex(solid.color), r2(solid.opacity ?? 1)) } : {}), order: 0, members: g.items.map((x) => memberOf(x.s.id, x.s.name, table)) });
  }
  for (const g of groupByKey(textIn, (x) => x.key)) {
    const s = g.items[0].s;
    const lh = s.lineHeight.unit === 'AUTO' ? 'Auto' : s.lineHeight.unit === 'PERCENT' ? `${r2(s.lineHeight.value)}%` : String(r2(s.lineHeight.value));
    groups.push({ key: g.key, tab: 'styles', kind: 'textStyle', label: `${s.fontName.family} ${r2(s.fontSize)}/${lh}`, order: 1, members: g.items.map((x) => memberOf(x.s.id, x.s.name, table)) });
  }
  for (const g of groupByKey(effIn, (x) => x.key)) {
    const e = g.items[0].s.effects[0];
    const shadow = e && (e.type === 'DROP_SHADOW' || e.type === 'INNER_SHADOW') ? (e as DropShadowEffect) : null;
    groups.push({ key: g.key, tab: 'styles', kind: 'effect', label: (e ? EFFECT_NAME[e.type] ?? e.type : '—') + more(g.items[0].s.effects.length), ...(shadow ? { swatch: cssColor(rgbToHex(shadow.color), r2(shadow.color.a)) } : {}), order: 2, members: g.items.map((x) => memberOf(x.s.id, x.s.name, table)) });
  }
  return { refs, groups, vars, styles, cancelled: false };
}

/** 읽기(MERGE_READ) — 묶음만(자리는 버림). */
export async function readMergePlan(hooks: ScanHooks): Promise<{ vars: MgGroup[]; styles: MgGroup[]; cancelled: boolean }> {
  const r = await readAll(hooks);
  return { vars: r.groups.filter((g) => g.tab === 'vars'), styles: r.groups.filter((g) => g.tab === 'styles'), cancelled: r.cancelled };
}

/* ---------- 쓰기 ---------- */

type Undo = () => Promise<void> | void;
/** pluginData 읽기(목 변수는 API가 없을 수 있음). */
function readPd(v: Variable, key: string): string {
  try {
    const fn = (v as unknown as { getPluginData?: (k: string) => string }).getPluginData;
    return typeof fn === 'function' ? fn.call(v, key) : '';
  } catch {
    return '';
  }
}
const isInner = (n: SceneNode): boolean => n.id.includes(';');

async function loadNodeFonts(n: TextNode): Promise<void> {
  const len = n.characters.length;
  if (len === 0) {
    if (typeof n.fontName !== 'symbol') await loadFontWithin(n.fontName);
    return;
  }
  for (const f of n.getRangeAllFontNames(0, len)) await loadFontWithin(f);
}

/** 변수 자리 하나를 keep으로 — 되돌림을 돌려준다. */
async function moveVarSpot(s: VarSpot, keep: Variable, old: Variable): Promise<Undo> {
  const V = figma.variables;
  switch (s.t) {
    case 'field': {
      const n = s.node as SceneNode & { setBoundVariable: (f: string, v: Variable | null) => void };
      n.setBoundVariable(s.field, keep);
      return () => n.setBoundVariable(s.field, old);
    }
    case 'paint': {
      const n = s.node as SceneNode & Record<PaintProp, readonly Paint[]>;
      const before = n[s.prop];
      const next = [...before];
      next[s.i] = V.setBoundVariableForPaint(next[s.i] as SolidPaint, 'color', keep);
      n[s.prop] = next;
      return () => { n[s.prop] = before; };
    }
    case 'effect': {
      const n = s.node as SceneNode & { effects: readonly Effect[] };
      const before = n.effects;
      const next = [...before];
      next[s.i] = V.setBoundVariableForEffect(next[s.i], s.field as VariableBindableEffectField, keep);
      n.effects = next;
      return () => { n.effects = before; };
    }
    case 'grid': {
      const n = s.node as SceneNode & { layoutGrids: readonly LayoutGrid[] };
      const before = n.layoutGrids;
      const next = [...before];
      next[s.i] = V.setBoundVariableForLayoutGrid(next[s.i], s.field as VariableBindableLayoutGridField, keep);
      n.layoutGrids = next;
      return () => { n.layoutGrids = before; };
    }
    case 'range': {
      s.node.setRangeBoundVariable(s.start, s.end, s.field as VariableBindableTextField, keep);
      return () => s.node.setRangeBoundVariable(s.start, s.end, s.field as VariableBindableTextField, old);
    }
    case 'rangeFill': {
      const before = s.node.getRangeFills(s.start, s.end);
      if (typeof before === 'symbol') throw new Error('mixed fills');
      const next = [...before];
      next[s.i] = V.setBoundVariableForPaint(next[s.i] as SolidPaint, 'color', keep);
      s.node.setRangeFills(s.start, s.end, next);
      return () => s.node.setRangeFills(s.start, s.end, before);
    }
    case 'stylePaint': {
      const before = s.style.paints;
      const next = [...before];
      next[s.i] = V.setBoundVariableForPaint(next[s.i] as SolidPaint, 'color', keep);
      s.style.paints = next;
      return () => { s.style.paints = before; };
    }
    case 'styleEffect': {
      const before = s.style.effects;
      const next = [...before];
      next[s.i] = V.setBoundVariableForEffect(next[s.i], s.field as VariableBindableEffectField, keep);
      s.style.effects = next;
      return () => { s.style.effects = before; };
    }
    case 'styleGrid': {
      const before = s.style.layoutGrids;
      const next = [...before];
      next[s.i] = V.setBoundVariableForLayoutGrid(next[s.i], s.field as VariableBindableLayoutGridField, keep);
      s.style.layoutGrids = next;
      return () => { s.style.layoutGrids = before; };
    }
    case 'styleText': {
      s.style.setBoundVariable(s.field as VariableBindableTextField, keep);
      return () => s.style.setBoundVariable(s.field as VariableBindableTextField, old);
    }
    case 'alias': {
      s.v.setValueForMode(s.modeId, V.createVariableAlias(keep));
      return () => s.v.setValueForMode(s.modeId, V.createVariableAlias(old));
    }
  }
}

const STYLE_SETTER: Record<StyleProp, 'setFillStyleIdAsync' | 'setStrokeStyleIdAsync' | 'setEffectStyleIdAsync' | 'setTextStyleIdAsync'> = {
  fillStyleId: 'setFillStyleIdAsync', strokeStyleId: 'setStrokeStyleIdAsync', effectStyleId: 'setEffectStyleIdAsync', textStyleId: 'setTextStyleIdAsync',
};
async function moveStyleSpot(s: StyleSpot, keepId: string): Promise<Undo> {
  if (s.t === 'sid') {
    const n = s.node as unknown as Record<string, (id: string) => Promise<void>>;
    const fn = STYLE_SETTER[s.prop];
    await n[fn](keepId);
    return () => n[fn](s.id);
  }
  const fn = s.prop === 'textStyleId' ? 'setRangeTextStyleIdAsync' : 'setRangeFillStyleIdAsync';
  await s.node[fn](s.start, s.end, keepId);
  return () => s.node[fn](s.start, s.end, s.id);
}

const nodeOfSpot = (s: VarSpot | StyleSpot): SceneNode | null => ('node' in s ? s.node : null);

export interface MergeReq { key: string; keepId: string; removeIds: string[] }
export interface MergeOutcome {
  merged: number;
  removed: number;
  moved: number;
  skipped: { name: string; why: MgSkipWhy }[];
  failed: { name: string; message: string; unrestored?: number }[];
  /** 쓰기가 한 번이라도 있었나(되돌림 포함) — commitUndo 판단(MG-D8). */
  wrote: boolean;
  /** 결과 줄(처음 20묶음 — UI가 자른다). */
  rows: { keep: string; removed: string[]; moved: number }[];
}

/**
 * 실행(MERGE_RUN — ia-v4 §4.13 "실행"). ① 다시 읽기 → ② 묶음마다 ③/④ 자리 옮기기 → ⑤ 실패면 되돌림 → ⑥ 확인 뒤 지우기.
 * onGroup(done, total) — 묶음 진행. 예외는 묶음 안에서만 잡는다(묶음 밖 예외는 부르는 쪽 — finally에서 commitUndo).
 */
export async function runMerge(tab: 'vars' | 'styles', reqs: readonly MergeReq[], hooks: ScanHooks & { onGroup?: (done: number, total: number) => void; wrote?: () => void }): Promise<MergeOutcome> {
  const out: MergeOutcome = { merged: 0, removed: 0, moved: 0, skipped: [], failed: [], wrote: false, rows: [] };
  const fresh = await readAll(hooks);
  const byKey = new Map(fresh.groups.filter((g) => g.tab === tab).map((g) => [g.key, g]));
  const mark = (): void => { out.wrote = true; hooks.wrote?.(); };
  const goneIds = new Set<string>(); // 이 실행에서 지운 변수(B.158 — 기록 옮기기에서 건너뜀)
  for (let gi = 0; gi < reqs.length; gi++) {
    const q = reqs[gi];
    hooks.onGroup?.(gi, reqs.length);
    const g = byKey.get(q.key);
    const ids = [q.keepId, ...q.removeIds];
    const nameOf = (id: string): string => (tab === 'vars' ? fresh.vars.get(id)?.name : fresh.styles.get(id)?.name) ?? '';
    const keepName = nameOf(q.keepId);
    // ① 다시 읽기 확인 — 구성원 · 열쇠 · 건너뜀 이유
    if (!g || !ids.every((id) => g.members.some((m) => m.id === id)) || !q.removeIds.length) {
      out.skipped.push({ name: keepName, why: 'changed' });
      continue;
    }
    const sub: MgGroup = { ...g, members: g.members.filter((m) => ids.includes(m.id)) };
    const w = skipWhy(sub, q.keepId);
    if (w) { out.skipped.push({ name: keepName, why: w }); continue; }
    const removeSet = new Set(q.removeIds);
    const undos: Undo[] = [];
    let moved = 0;
    try {
      if (tab === 'vars') {
        const keep = fresh.vars.get(q.keepId) as Variable;
        const spots = fresh.refs.vars.filter((s) => removeSet.has(s.id));
        // 본체 먼저: 별칭 · 스타일 안 · 인스턴스 밖 레이어 → 인스턴스 안쪽(다시 읽어 남은 것만)
        const rank = (s: VarSpot): number => (s.t === 'alias' ? 0 : s.t.startsWith('style') ? 1 : 2);
        const outer = spots.filter((s) => { const n = nodeOfSpot(s); return !n || !isInner(n); }).sort((a, b) => rank(a) - rank(b));
        const innerNodes = new Set(spots.map(nodeOfSpot).filter((n): n is SceneNode => !!n && isInner(n)));
        const loaded = new Set<string>();
        const fontsFor = async (n: SceneNode | null): Promise<void> => {
          if (!n || n.type !== 'TEXT' || loaded.has(n.id)) return;
          await loadNodeFonts(n as TextNode);
          loaded.add(n.id);
        };
        for (const s of outer) {
          await fontsFor(nodeOfSpot(s));
          mark();
          undos.push(await moveVarSpot(s, keep, fresh.vars.get(s.id) as Variable));
          moved++;
        }
        for (const n of innerNodes) {
          const again = newRefs();
          nodeRefs(n, again);
          for (const s of again.vars.filter((x) => removeSet.has(x.id))) {
            await fontsFor(n);
            mark();
            undos.push(await moveVarSpot(s, keep, fresh.vars.get(s.id) as Variable));
          }
        }
        moved = spots.length; // 쓰임 = 지울 것을 가리키던 자리(본체를 따라 바뀐 인스턴스 안쪽 포함 — ⑥)
        // B.158 FX-D1 · MG-D16 — 지우기 바로 전에 변수 id를 적은 기록(Dark 칸 · 팔레트 표시 · 별칭 맞추기 표시)을 남길 것으로(되돌림 목록에)
        for (const v of fresh.vars.values()) {
          if (removeSet.has(v.id) || goneIds.has(v.id)) continue; // 지울 변수 자신의 기록은 함께 사라진다 · 앞 묶음에서 지운 것은 건너뜀
          for (const key of ID_RECORD_KEYS) {
            const before = readPd(v, key);
            const next = rewriteIdRecord(key, before, removeSet, keep.id);
            if (next === null) continue;
            mark();
            v.setPluginData(key, next);
            undos.push(() => { v.setPluginData(key, before); });
          }
        }
        // ⑥ 확인 뒤 지우기
        for (const id of q.removeIds) {
          mark();
          (fresh.vars.get(id) as Variable).remove();
          goneIds.add(id);
        }
      } else {
        const spots = fresh.refs.styles.filter((s) => removeSet.has(s.id));
        const keepStyle = fresh.styles.get(q.keepId);
        const outer = spots.filter((s) => !isInner(s.node));
        const innerNodes = new Set(spots.filter((s) => isInner(s.node)).map((s) => s.node));
        const loaded = new Set<string>();
        const fontsFor = async (n: SceneNode): Promise<void> => {
          if (n.type !== 'TEXT' || loaded.has(n.id)) return;
          await loadNodeFonts(n as TextNode);
          if (keepStyle && keepStyle.type === 'TEXT') await loadFontWithin((keepStyle as TextStyle).fontName);
          loaded.add(n.id);
        };
        for (const s of outer) {
          await fontsFor(s.node);
          mark();
          undos.push(await moveStyleSpot(s, q.keepId));
        }
        for (const n of innerNodes) {
          const again = newRefs();
          nodeRefs(n, again);
          for (const s of again.styles.filter((x) => removeSet.has(x.id))) {
            await fontsFor(n);
            mark();
            undos.push(await moveStyleSpot(s, q.keepId));
          }
        }
        moved = spots.length;
        for (const id of q.removeIds) {
          mark();
          (fresh.styles.get(id) as BaseStyle).remove();
        }
      }
      out.merged++;
      out.removed += q.removeIds.length;
      out.moved += moved;
      out.rows.push({ keep: keepName, removed: q.removeIds.map(nameOf), moved });
    } catch (e) {
      // ⑤ 그 묶음 되돌림(거꾸로) — 지우기 전이므로 지울 것이 아직 있다
      let unrestored = 0;
      for (let i = undos.length - 1; i >= 0; i--) {
        try {
          await undos[i]();
        } catch {
          unrestored++;
        }
      }
      out.failed.push({ name: keepName, message: e instanceof Error ? e.message : String(e), ...(unrestored ? { unrestored } : {}) });
    }
  }
  hooks.onGroup?.(reqs.length, reqs.length);
  return out;
}
