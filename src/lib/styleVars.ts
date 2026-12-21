/* ============================================================
   styleVars.ts — 도구 탭 스타일 → 변수 계획(ia-v4 §4.11b — B.127 ST-D1–ST-D9 · ST-P1–ST-P6). 순수 — figma 의존 없음.
   로컬 스타일(색 · 글자 · 효과)의 값으로 Global(값)과 Semantic(스타일 이름)을 정하고, 스타일 칸마다 붙일 변수를 정한다.
   읽기(`STV_READ` → 미리보기 줄)와 실행(`STV_RUN` → 만들 변수 · 붙일 칸)이 같은 계획을 쓴다. 읽기 · 쓰기는 `styleVarsIo.ts`.
   ============================================================ */
import { nameColorsByHue, resolveGlobalNames, type FileGlobal, type GlobalNameReq } from './colorName';
import { alphaPct, colorKey, numberTokenName, scopeForSemanticRole, type ResolvedType, type ScopeName } from './tokens';
import { assignNames, valueKey } from './usageRoles';
import { valueKeyOf } from './sameValue';
import { FILL_SCOPES, STROKE_SCOPES, mergeScopes } from './scopes';

export type StvKind = 'color' | 'text' | 'effect';
/** 할 수 없는 · 이미 된 줄의 이유(ia-v4 §4.11b "줄 칸") — connected만 건너뜀 수에 들지 않는다. changed는 실행 결과에만. */
export type StvWhy = 'connected' | 'paint' | 'noShadow' | 'nothing' | 'changed';
export type StvProp = 'size' | 'lh' | 'ls' | 'font';
export type StvField = 'fontSize' | 'lineHeight' | 'letterSpacing' | 'fontFamily';

/** 칠 · 효과 하나(읽은 모습). 효과는 type이 효과 종류(DROP_SHADOW …). alpha = 색 투명도 × 칠 투명도. */
export interface StvPaintIn {
  type: string;
  visible: boolean;
  hex?: string;
  alpha?: number;
  /** 칠 자신의 `boundVariables.color` 또는 스타일 쪽 `boundVariables.paints[i]` · `effects[i]`. */
  bound: boolean;
}
export interface StvTextIn {
  fontSize: number;
  lineHeight: { unit: 'PIXELS' | 'PERCENT' | 'AUTO'; value: number };
  letterSpacing: { unit: 'PIXELS' | 'PERCENT'; value: number };
  family: string;
  bound: Record<StvField, boolean>;
}
/** 스타일 하나(읽은 모습 — `styleVarsIo.ts`가 만든다). swatch는 화면 견본 CSS(값으로 만든 글만). */
export interface StvStyleIn {
  id: string;
  name: string;
  kind: StvKind;
  paints?: StvPaintIn[];
  text?: StvTextIn;
  swatch?: string;
}
/** 변수 하나(읽은 모습). key = 기본 모드에서 별칭을 끝까지 따라간 값 키(못 읽으면 null). scopes = 숨김 규칙을 거친 용도(`scopesOf`). */
export interface StvVarIn {
  id: string;
  name: string;
  type: string;
  /** 컬렉션 계층(1 Global · 2 Semantic · 0 계층 아님 — `collectionTiers`). */
  tier: number;
  pluginGlobal: boolean;
  pluginSemantic: boolean;
  /** 기본 모드 값이 별칭이 아님. */
  raw: boolean;
  key: string | null;
  scopes: readonly string[];
}

/** 칩 하나 — 옅은 칸 "→ {sem}" · 짙은 칸 {glob}. 글꼴은 Semantic 없이 붙으므로 sem 없이 glob을 옅은 칸에(ST-P5). */
export interface StvChip {
  sem?: string;
  glob: string;
}
export interface StvPropRow {
  prop: StvProp;
  chip?: StvChip;
  /** % 줄 높이 · 자간 — 붙이지 않고 "{n}% kept". */
  pct?: number;
}
export interface StvRow {
  id: string;
  name: string;
  kind: StvKind;
  swatch?: string;
  why?: StvWhy;
  chips: StvChip[];
  props: StvPropRow[];
  /** 이 줄이 새로 만들게 하는 변수(계획 안 열쇠) — 켠 줄의 합집합 크기가 요약 c(ST-D9). */
  news: string[];
  /** 읽을 때의 모습(쓰기 직전 다시 확인 — "Changed since read"). */
  sig: string;
}
export interface StvGroup {
  kind: StvKind;
  rows: StvRow[];
}

/** 만들거나 다시 쓸 Global. value: 색 {hex, alpha} · 숫자 · 글꼴 이름. */
export interface StvGlobalOp {
  ref: string;
  name: string;
  type: 'COLOR' | 'FLOAT' | 'STRING';
  value: { hex: string; alpha: number } | number | string;
  scopes: ScopeName[];
  reuseId?: string;
  /** 다시 쓰는 플러그인 Global에 더할 용도(S2-P3 예외 — `scopeAdd`). */
  addScopes?: string[];
}
export interface StvSemOp {
  ref: string;
  name: string;
  type: 'COLOR' | 'FLOAT';
  target: string;
  scopes: ScopeName[];
  reuseId?: string;
}
export interface StvBindItem {
  index?: number;
  field?: StvField;
  ref: string;
}
export interface StvBindOp {
  styleId: string;
  name: string;
  kind: StvKind;
  items: StvBindItem[];
}
export interface StvPlan {
  groups: StvGroup[];
  /** 건너뜀 줄 수(paint · noShadow · nothing). */
  skipped: number;
  globals: StvGlobalOp[];
  semantics: StvSemOp[];
  binds: StvBindOp[];
}

/** 스타일 모습 서명 — 쓰기 직전 다시 확인에 쓴다(견본은 빼고 값 · 칠 종류 · 붙은 칸 · 이름). */
export function stvSig(s: StvStyleIn): string {
  return JSON.stringify([s.name, s.kind, s.paints ?? null, s.text ?? null]);
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const isInt = (n: number): boolean => Number.isInteger(round2(n));
const cmpName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** 칸 종류마다 — 다시 쓰기 용도 맞춤(allowed, 첫째가 scopeAdd) · 새 변수 용도 · Global 이름 묶음. */
interface SlotKind {
  allowed: readonly string[];
  scopes: ScopeName[];
  group: string;
}
const FILL: SlotKind = { allowed: [...FILL_SCOPES, ...STROKE_SCOPES], scopes: ['ALL_FILLS', 'STROKE_COLOR'], group: 'color' };
const SHADOW: SlotKind = { allowed: ['EFFECT_COLOR'], scopes: ['EFFECT_COLOR'], group: 'color' };
const PROP_KIND: Record<StvProp, SlotKind> = {
  size: { allowed: ['FONT_SIZE'], scopes: ['FONT_SIZE'], group: 'font-size' },
  lh: { allowed: ['LINE_HEIGHT'], scopes: ['LINE_HEIGHT'], group: 'line-height' },
  ls: { allowed: ['LETTER_SPACING'], scopes: ['LETTER_SPACING'], group: 'letter-spacing' },
  font: { allowed: ['FONT_FAMILY'], scopes: ['FONT_FAMILY'], group: 'font-family' },
};
const PROP_FIELD: Record<StvProp, StvField> = { size: 'fontSize', lh: 'lineHeight', ls: 'letterSpacing', font: 'fontFamily' };

/** 붙일 칸 하나(계획 안). */
interface Slot {
  style: StvStyleIn;
  kind: SlotKind;
  type: 'COLOR' | 'FLOAT' | 'STRING';
  key: string;
  value: StvGlobalOp['value'];
  index?: number;
  prop?: StvProp;
  /** Semantic 기본 이름(글꼴은 없음 — Global을 바로 붙인다). */
  semBase?: string;
  gref?: string;
  sref?: string;
}

const fits = (scopes: readonly string[], allowed: readonly string[]): boolean => scopes.includes('ALL_SCOPES') || allowed.some((s) => scopes.includes(s));

/**
 * 계획(ia-v4 §4.11b) — 줄(미리보기) · 만들 변수 · 붙일 칸. only가 있으면 그 스타일만(실행 — 쓰기 직전 다시 읽은 모습으로).
 * 줄 순서 = 종류(색 · 글자 · 효과) 안에서 받은 순서(Figma 스타일 패널 순서).
 */
export function planStv(styles: readonly StvStyleIn[], vars: readonly StvVarIn[], only?: ReadonlySet<string>): StvPlan {
  const rows = new Map<string, StvRow>();
  const slots: Slot[] = [];
  let skipped = 0;
  for (const s of styles) {
    if (only && !only.has(s.id)) continue;
    const row: StvRow = { id: s.id, name: s.name, kind: s.kind, ...(s.swatch ? { swatch: s.swatch } : {}), chips: [], props: [], news: [], sig: stvSig(s) };
    if (s.kind === 'text' && s.text) {
      const tx = s.text;
      const add = (prop: StvProp, type: Slot['type'], key: string, value: StvGlobalOp['value']): void => {
        slots.push({ style: s, kind: PROP_KIND[prop], type, key, value, prop, ...(prop !== 'font' ? { semBase: `${PROP_KIND[prop].group}/${s.name}` } : {}) });
        row.props.push({ prop });
      };
      const fs = round2(tx.fontSize);
      if (!tx.bound.fontSize && fs > 0 && isInt(fs)) add('size', 'FLOAT', valueKeyOf('num', fs), fs);
      const lh = tx.lineHeight;
      if (!tx.bound.lineHeight) {
        if (lh.unit === 'PIXELS' && lh.value > 0 && isInt(lh.value)) add('lh', 'FLOAT', valueKeyOf('num', lh.value), round2(lh.value));
        else if (lh.unit === 'PERCENT' && lh.value > 0) row.props.push({ prop: 'lh', pct: Math.round(lh.value) });
      }
      const ls = tx.letterSpacing;
      if (!tx.bound.letterSpacing && round2(ls.value) !== 0) {
        if (ls.unit === 'PIXELS' && isInt(ls.value)) add('ls', 'FLOAT', valueKeyOf('num', ls.value), round2(ls.value));
        else if (ls.unit === 'PERCENT') row.props.push({ prop: 'ls', pct: round2(ls.value) });
      }
      if (!tx.bound.fontFamily && tx.family) add('font', 'STRING', tx.family, tx.family);
      if (!row.props.some((p) => p.pct == null)) {
        // 붙일 속성이 없다 — 이미 붙은 칸이 있으면 Already connected, 아니면 건너뜀 Nothing to connect. 잠긴 줄은 속성 줄을 내지 않는다.
        row.why = Object.values(tx.bound).some(Boolean) ? 'connected' : 'nothing';
        row.props = [];
      }
    } else {
      const ps = s.paints ?? [];
      const color = s.kind === 'color';
      const shadow = (p: StvPaintIn): boolean => p.type === 'DROP_SHADOW' || p.type === 'INNER_SHADOW';
      const items = color ? ps : ps.filter(shadow);
      if (color && ps.some((p) => p.type !== 'SOLID')) row.why = 'paint';
      else {
        const use = items.map((p, i) => ({ p, i: color ? i : ps.indexOf(p) })).filter(({ p }) => p.visible && !p.bound && p.hex && (p.alpha ?? 1) > 0);
        if (!use.length) {
          if (items.some((p) => p.bound)) row.why = 'connected';
          else if (color) continue; // 투명 · 숨김뿐인 칠 스타일 — 줄을 내지 않는다
          else row.why = 'noShadow';
        } else {
          use.forEach(({ p, i }, n) => {
            const alpha = round2(p.alpha ?? 1);
            const hex = (p.hex as string).toLowerCase();
            slots.push({
              style: s,
              kind: color ? FILL : SHADOW,
              type: 'COLOR',
              key: colorKey(hex, alpha),
              value: { hex, alpha },
              index: i,
              semBase: `color/${s.name}${use.length > 1 ? `/${n + 1}` : ''}`,
            });
          });
        }
      }
    }
    if (row.why && row.why !== 'connected') skipped++;
    rows.set(s.id, row);
  }

  // ① Global — 다시 쓰기(ST-P2: 계층 Global 컬렉션의 원시값만 · 플러그인 Global 먼저 → 이름 순, 사용자 변수는 용도가 맞을 때만)
  const raws = vars.filter((v) => v.tier === 1 && v.raw && v.key != null).sort((a, b) => Number(b.pluginGlobal) - Number(a.pluginGlobal) || cmpName(a.name, b.name));
  const globals: StvGlobalOp[] = [];
  const gByKey = new Map<string, StvGlobalOp>();
  const newSlots: Slot[] = [];
  for (const sl of slots) {
    const same = raws.filter((v) => v.type === sl.type && v.key === sl.key);
    const fit = same.find((v) => fits(v.scopes, sl.kind.allowed));
    const tokenName = sl.type === 'FLOAT' ? numberTokenName(sl.kind.group, sl.value as number) : null;
    // 용도 예외(S2-P3) — 맞는 후보가 없을 때만 플러그인 Global(색 · 글꼴은 값만, 숫자는 이름이 토큰 이름과 같을 때만)
    const ex = fit ? undefined : same.find((v) => v.pluginGlobal && (sl.type !== 'FLOAT' || v.name === tokenName));
    const pick = fit ?? ex;
    if (!pick) {
      newSlots.push(sl);
      continue;
    }
    const k = `r\u0000${pick.id}`;
    let g = gByKey.get(k);
    if (!g) {
      g = { ref: `g${globals.length}`, name: pick.name, type: sl.type, value: sl.value, scopes: [...pick.scopes] as ScopeName[], reuseId: pick.id };
      globals.push(g);
      gByKey.set(k, g);
    }
    if (ex) {
      const add = sl.kind.allowed[0];
      if (!g.addScopes?.includes(add)) g.addScopes = [...(g.addScopes ?? []), add];
      g.scopes = mergeScopes(g.scopes, [add], sl.type as ResolvedType);
    }
    sl.gref = g.ref;
  }
  // 새 Global 이름(ST-P2 — 지금 만들기와 같은 이름: color/{hue}/{step}(-a{%}) · {묶음}/{값} · font-family/{글꼴}, 파일과 견줘 덮지 않음)
  const fileGlobals = new Map<string, FileGlobal>();
  const byNameAll = new Map<string, StvVarIn>();
  for (const v of vars) {
    if (!v.pluginGlobal) continue;
    byNameAll.set(v.name, v);
    const hex = v.type === 'COLOR' && v.raw && v.key ? v.key.split('@')[0] : null;
    fileGlobals.set(v.name, { key: v.raw ? v.key : null, ...(v.type === 'COLOR' ? { hex } : {}) });
  }
  const colorNew = newSlots.filter((s) => s.type === 'COLOR');
  const opaqueHex = [...new Set(colorNew.filter((s) => (s.value as { alpha: number }).alpha >= 1).map((s) => (s.value as { hex: string }).hex))];
  const alphaHex = [...new Set(colorNew.map((s) => (s.value as { hex: string }).hex))].filter((h) => !opaqueHex.includes(h));
  const hueNames = nameColorsByHue([...opaqueHex, ...alphaHex], opaqueHex.length);
  const hueOf = new Map([...opaqueHex, ...alphaHex].map((h, i) => [h, hueNames[i]]));
  const reqs: GlobalNameReq[] = [];
  const nameOfSlot = new Map<Slot, string>();
  for (const sl of newSlots) {
    let name: string;
    if (sl.type === 'COLOR') {
      const { hex, alpha } = sl.value as { hex: string; alpha: number };
      const base = hueOf.get(hex) as string;
      name = alpha < 1 ? `${base}-a${alphaPct(alpha)}` : base;
      reqs.push({ name, key: sl.key, hex, ...(alpha < 1 ? { alphaPct: alphaPct(alpha) } : {}) });
    } else {
      name = sl.type === 'FLOAT' ? numberTokenName(sl.kind.group, sl.value as number) : `font-family/${sl.value as string}`;
      reqs.push({ name, key: sl.key });
    }
    nameOfSlot.set(sl, name);
  }
  const resolved = resolveGlobalNames(reqs, fileGlobals);
  for (const sl of newSlots) {
    const res = resolved.get(nameOfSlot.get(sl) as string);
    const name = res?.name ?? (nameOfSlot.get(sl) as string);
    const fileVar = res?.reuse ? byNameAll.get(name) : undefined;
    const k = fileVar ? `r\u0000${fileVar.id}` : `n\u0000${name}`;
    let g = gByKey.get(k);
    if (!g) {
      g = fileVar
        ? { ref: `g${globals.length}`, name, type: sl.type, value: sl.value, scopes: [...fileVar.scopes] as ScopeName[], reuseId: fileVar.id }
        : { ref: `g${globals.length}`, name, type: sl.type, value: sl.value, scopes: [] };
      globals.push(g);
      gByKey.set(k, g);
    }
    if (fileVar) {
      if (!fits(g.scopes, sl.kind.allowed)) {
        const add = sl.kind.allowed[0];
        if (!g.addScopes?.includes(add)) g.addScopes = [...(g.addScopes ?? []), add];
        g.scopes = mergeScopes(g.scopes, [add], sl.type as ResolvedType);
      }
    } else g.scopes = mergeScopes(g.scopes, sl.kind.scopes, sl.type as ResolvedType);
    sl.gref = g.ref;
  }
  const gByRef = new Map(globals.map((g) => [g.ref, g]));

  // ② Semantic(ST-P3 — `{앞말}/{스타일 이름 원문}`) — 계층 Semantic의 같은 이름 · 같은 값은 다시 쓰고, 다른 값이면 색은 -2 · 글자는 assignNames 꼬리
  const semList = vars.filter((v) => v.tier === 2);
  const semByName = new Map<string, StvVarIn[]>();
  for (const v of semList) semByName.set(v.name, [...(semByName.get(v.name) ?? []), v]);
  const pluginGlobalNames = new Set(vars.filter((v) => v.pluginGlobal).map((v) => v.name));
  const semantics: (StvSemOp & { key: string })[] = [];
  const planned = new Map<string, StvSemOp & { key: string }>();
  const semScopes = (name: string, g: StvGlobalOp, sl: Slot): ScopeName[] => mergeScopes(scopeForSemanticRole(name) ?? g.scopes, sl.kind.scopes, sl.type as ResolvedType);
  const useSem = (sl: Slot, name: string): void => {
    const g = gByRef.get(sl.gref as string) as StvGlobalOp;
    const hit = (semByName.get(name) ?? []).find((v) => v.key === sl.key && v.type === sl.type);
    const pk = planned.get(name);
    if (pk) {
      sl.sref = pk.ref;
      return;
    }
    const op: StvSemOp & { key: string } = hit
      ? { ref: `s${semantics.length}`, name, type: sl.type as 'COLOR' | 'FLOAT', target: g.ref, scopes: [...hit.scopes] as ScopeName[], reuseId: hit.id, key: sl.key }
      : { ref: `s${semantics.length}`, name, type: sl.type as 'COLOR' | 'FLOAT', target: g.ref, scopes: semScopes(name, g, sl), key: sl.key };
    semantics.push(op);
    planned.set(name, op);
    sl.sref = op.ref;
  };
  for (const sl of slots) {
    if (sl.type !== 'COLOR' || !sl.semBase) continue;
    const free = (n: string): boolean => {
      if (pluginGlobalNames.has(n)) return false;
      const pk = planned.get(n);
      if (pk) return pk.key === sl.key;
      const ex = semByName.get(n);
      return !ex || ex.some((v) => v.key === sl.key && v.type === sl.type);
    };
    let name = sl.semBase;
    for (let i = 2; !free(name); i++) name = `${sl.semBase}-${i}`;
    useSem(sl, name);
  }
  const textSlots = slots.filter((sl) => sl.type === 'FLOAT' && sl.semBase);
  if (textSlots.length) {
    const existing = new Map<string, string[]>();
    for (const v of semList) {
      const arr = existing.get(v.name) ?? [];
      if (v.key && v.type === 'FLOAT') arr.push(valueKey(Number(v.key)));
      existing.set(v.name, arr);
    }
    // 텍스트 스타일 도구(`placeTextRoleVars`)와 같은 재사용 조건 — 기본 이름 그대로 · 거울 아님 · 같은 값 · 맞는 용도
    const canReuse = (name: string, value: string, base: string): boolean => {
      if (pluginGlobalNames.has(name) || name !== base) return false;
      const need = scopeForSemanticRole(base);
      return (semByName.get(name) ?? []).some((v) => v.type === 'FLOAT' && v.key != null && valueKey(Number(v.key)) === value && (!need || v.scopes.includes('ALL_SCOPES') || need.every((x) => v.scopes.includes(x))));
    };
    const names = assignNames(
      textSlots.map((sl) => ({ base: sl.semBase as string, value: valueKey(sl.value as number), count: 1 })),
      existing,
      { canReuse },
    );
    for (const sl of textSlots) useSem(sl, names.get(`${sl.semBase}\u0000${valueKey(sl.value as number)}`) ?? (sl.semBase as string));
  }
  const sByRef = new Map(semantics.map((s) => [s.ref, s]));

  // ③ 줄 칩 · 새 변수 · 붙일 칸
  const binds: StvBindOp[] = [];
  const bindOf = new Map<string, StvBindOp>();
  for (const sl of slots) {
    const row = rows.get(sl.style.id) as StvRow;
    const g = gByRef.get(sl.gref as string) as StvGlobalOp;
    const sem = sl.sref ? sByRef.get(sl.sref) : undefined;
    const chip: StvChip = sem ? { sem: sem.name, glob: g.name } : { glob: g.name };
    if (sl.prop) {
      const pr = row.props.find((p) => p.prop === sl.prop && p.pct == null);
      if (pr) pr.chip = chip;
    } else row.chips.push(chip);
    if (!g.reuseId && !row.news.includes(g.ref)) row.news.push(g.ref);
    if (sem && !sem.reuseId && !row.news.includes(sem.ref)) row.news.push(sem.ref);
    let b = bindOf.get(sl.style.id);
    if (!b) {
      b = { styleId: sl.style.id, name: sl.style.name, kind: sl.style.kind, items: [] };
      binds.push(b);
      bindOf.set(sl.style.id, b);
    }
    b.items.push({ ...(sl.index != null ? { index: sl.index } : {}), ...(sl.prop ? { field: PROP_FIELD[sl.prop] } : {}), ref: sem ? sem.ref : g.ref });
  }
  // 글자 속성 줄은 붙일 순서(Font size → Line height → Letter spacing → Font — ST-D8)
  const order: StvProp[] = ['size', 'lh', 'ls', 'font'];
  for (const r of rows.values()) r.props.sort((a, b) => order.indexOf(a.prop) - order.indexOf(b.prop));
  const groups: StvGroup[] = (['color', 'text', 'effect'] as StvKind[])
    .map((kind) => ({ kind, rows: [...rows.values()].filter((r) => r.kind === kind) }))
    .filter((g) => g.rows.length);
  return { groups, skipped, globals, semantics: semantics.map(({ key: _k, ...s }) => s), binds };
}

/** 켠 줄의 새 변수 수(요약 c — ST-D9). */
export function stvNewCount(groups: readonly StvGroup[], on: (row: StvRow) => boolean): number {
  const set = new Set<string>();
  for (const g of groups) for (const r of g.rows) if (!r.why && on(r)) for (const n of r.news) set.add(n);
  return set.size;
}
