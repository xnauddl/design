/* ============================================================
   arrange.ts — Arrange variants 순수 계산(ia-v4 §4.12 — B.130). figma 의존 없음(테스트 대상).
   Set 안 variant를 열 × 줄 × 묶음 표로 놓을 자리 · Set 크기 · 라벨 자리 · 되돌리기 기록 판정.
   ============================================================ */

/** 막힘 사유(§4.12 ② — 판정 순서 none → multi → notSet → remote → otherPage → autoLayout → tooMany → setErrors). */
export type AvBlock = 'none' | 'multi' | 'notSet' | 'remote' | 'otherPage' | 'autoLayout' | 'tooMany' | 'setErrors' | 'error';
export const AV_BLOCKS: readonly AvBlock[] = ['none', 'multi', 'notSet', 'remote', 'otherPage', 'autoLayout', 'tooMany', 'setErrors', 'error'];

/** variant 상한(AV-P3 — 실기로 조정). */
export const AV_LIMIT = 400;
/** 간격(AV-P8 — 컴포넌트 만들기 LAYOUT의 24와 맞춤) · 라벨 자리(§4.12 ⑤ · AV-P14). */
export const AV_PAD = 24;
export const AV_GAP = 24;
export const AV_GROUP_GAP = 48;
export const AV_HEAD_H = 16;
export const AV_HEAD_GAP = 8;
export const AV_LEFT_GAP = 12;
/** pluginData 열쇠(§4.12 ⑤ ⑥). */
export const AV_KEY_SET = 'av:set';
export const AV_KEY_LABELS = 'av:labels';
export const AV_KEY_UNDO = 'av:undo';

export interface AvProp { name: string; values: string[] }
export interface AvVariant { id: string; combo: Record<string, string>; w: number; h: number }
export interface AvSetInfo {
  id: string;
  name: string;
  props: AvProp[];
  variants: AvVariant[];
  defaultId: string;
  /** 되돌리기 기록이 있고 쓸 수 있음(⑥ — variant 집합이 같음). */
  undo: boolean;
  /** 이 Set의 라벨 Frame이 살아 있으면 그 id. */
  labelsId?: string;
}

/** 처음 축 배정(AV-D4): 값 수가 가장 많은 축 = 열, 다음 = 줄(축 하나면 없음) — 같으면 Figma 순서가 앞. */
export function avAutoAxes(props: readonly AvProp[]): { cols: string; rows: string | null } {
  const order = props.map((p, i) => ({ p, i })).sort((a, b) => b.p.values.length - a.p.values.length || a.i - b.i);
  return { cols: order[0]?.p.name ?? '', rows: order[1]?.p.name ?? null };
}

/** 고르개 바꾸기 — 같은 축을 고르면 다른 쪽과 서로 바꾼다(§4.12 ③). */
export function avPick(cur: { cols: string; rows: string | null }, which: 'cols' | 'rows', value: string | null): { cols: string; rows: string | null } {
  if (which === 'cols') {
    if (value == null || value === cur.cols) return cur;
    return { cols: value, rows: value === cur.rows ? cur.cols : cur.rows };
  }
  if (value === cur.rows) return cur;
  if (value != null && value === cur.cols) return cur.rows == null ? cur : { cols: cur.rows, rows: value };
  return { cols: cur.cols, rows: value };
}

/** 지금 배정이 이 축들에 맞는가(없어진 축이면 처음 값으로 — §4.12 ③). */
export function avAxesValid(props: readonly AvProp[], a: { cols: string; rows: string | null }): boolean {
  const has = (n: string): boolean => props.some((p) => p.name === n);
  return has(a.cols) && (a.rows == null || (has(a.rows) && a.rows !== a.cols));
}

/** 묶음 축 — 열 · 줄에 쓰지 않은 나머지(Figma 순서). */
export function avGroupProps(props: readonly AvProp[], cols: string, rows: string | null): AvProp[] {
  return props.filter((p) => p.name !== cols && p.name !== rows);
}

/** 축의 값 순서 — variantOptions 순서, 기본 variant의 값이 맨 앞(AV-P7). */
export function avOrderValues(p: AvProp, defaultCombo: Record<string, string> | undefined): string[] {
  const d = defaultCombo?.[p.name];
  return d != null && p.values.includes(d) ? [d, ...p.values.filter((v) => v !== d)] : [...p.values];
}

/** 조합 열쇠(축 이름 순서 고정). */
const comboKey = (props: readonly AvProp[], c: Record<string, string>): string => props.map((p) => c[p.name] ?? '').join('\u0000');

/** Set이 정리할 수 있는 모양인가 — 축 ≥ 1 · 모든 variant가 모든 축 값을 가짐(목록 안) · 조합이 서로 다름(§4.12 ② setErrors). */
export function avSetOk(props: readonly AvProp[], variants: readonly { combo: Record<string, string> | null }[]): boolean {
  if (!props.length) return false;
  const seen = new Set<string>();
  for (const v of variants) {
    if (!v.combo) return false;
    for (const p of props) if (!p.values.includes(v.combo[p.name])) return false;
    const k = comboKey(props, v.combo);
    if (seen.has(k)) return false;
    seen.add(k);
  }
  return true;
}

/** 칸 수 · 빈칸 수(§4.12 ③ "칸 세기"). */
export function avCounts(info: Pick<AvSetInfo, 'props' | 'variants'>, cols: string, rows: string | null): { cells: number; empty: number } {
  const n = (name: string | null): number => (name == null ? 1 : info.props.find((p) => p.name === name)?.values.length ?? 1);
  const g = avGroupProps(info.props, cols, rows).reduce((a, p) => a * p.values.length, 1);
  const cells = n(cols) * n(rows) * g;
  return { cells, empty: Math.max(0, cells - info.variants.length) };
}

export interface AvPlan {
  /** variant id → Set 안 새 자리. */
  pos: Record<string, [number, number]>;
  w: number;
  h: number;
  cells: number;
  empty: number;
  /** 라벨 자리 — Set 왼쪽 위 기준(음수 = Set 바깥). 줄 · 묶음 글의 x는 글 폭을 안 뒤 정한다(오른쪽 맞춤). */
  colHeads: { text: string; x: number; w: number; y: number }[];
  rowLabels: { text: string; y: number; h: number }[];
  groupHeads: { text: string; y: number }[];
}

/** 배치(§4.12 ④). */
export function arrangePlan(info: Pick<AvSetInfo, 'props' | 'variants' | 'defaultId'>, cols: string, rows: string | null): AvPlan {
  const def = info.variants.find((v) => v.id === info.defaultId)?.combo;
  const colP = info.props.find((p) => p.name === cols);
  const rowP = rows == null ? null : info.props.find((p) => p.name === rows) ?? null;
  const gProps = avGroupProps(info.props, cols, rows);
  const colVals = colP ? avOrderValues(colP, def) : [''];
  const rowVals = rowP ? avOrderValues(rowP, def) : [null];
  // 묶음 조합 — 앞 축이 바깥
  let groups: Record<string, string>[] = [{}];
  for (const p of gProps) {
    const vals = avOrderValues(p, def);
    groups = groups.flatMap((g) => vals.map((v) => ({ ...g, [p.name]: v })));
  }
  const byKey = new Map<string, AvVariant>();
  for (const v of info.variants) byKey.set(comboKey(info.props, v.combo), v);
  const at = (g: Record<string, string>, r: string | null, c: string): AvVariant | undefined => {
    const combo: Record<string, string> = { ...g, [cols]: c };
    if (rowP && r != null) combo[rowP.name] = r;
    return byKey.get(comboKey(info.props, combo));
  };
  const maxH = info.variants.reduce((m, v) => Math.max(m, v.h), 0);
  // 열 폭 — 모든 묶음에서 같은 열은 같은 폭
  const colW = colVals.map((c) => {
    let w = 0;
    for (const g of groups) for (const r of rowVals) { const v = at(g, r, c); if (v) w = Math.max(w, v.w); }
    return w;
  });
  const colX: number[] = [];
  let x = AV_PAD;
  colVals.forEach((_, i) => { colX.push(x); x += colW[i] + (i < colVals.length - 1 ? AV_GAP : 0); });
  const pos: Record<string, [number, number]> = {};
  const rowLabels: AvPlan['rowLabels'] = [];
  const groupHeads: AvPlan['groupHeads'] = [];
  let y = AV_PAD;
  groups.forEach((g, gi) => {
    if (gi > 0) y += AV_GROUP_GAP;
    const gMax = rowVals.reduce((m, r) => colVals.reduce((mm, c) => Math.max(mm, at(g, r, c)?.h ?? 0), m), 0) || maxH;
    if (gProps.length) groupHeads.push({ text: gProps.map((p) => `${p.name}: ${g[p.name]}`).join(' · '), y: y - AV_HEAD_H });
    rowVals.forEach((r, ri) => {
      if (ri > 0) y += AV_GAP;
      const rh = colVals.reduce((m, c) => Math.max(m, at(g, r, c)?.h ?? 0), 0) || gMax;
      colVals.forEach((c, ci) => { const v = at(g, r, c); if (v) pos[v.id] = [colX[ci], y]; });
      if (r != null) rowLabels.push({ text: r, y, h: rh });
      y += rh;
    });
  });
  const { cells, empty } = avCounts(info, cols, rows);
  return {
    pos,
    w: x + AV_PAD,
    h: y + AV_PAD,
    cells,
    empty,
    colHeads: colP ? colVals.map((c, i) => ({ text: c, x: colX[i], w: colW[i], y: -(AV_HEAD_GAP + AV_HEAD_H) })) : [],
    rowLabels,
    groupHeads,
  };
}

/** 되돌리기 기록(§4.12 ⑥). */
export interface AvUndoRec { v: 1; at: number; w: number; h: number; pos: Record<string, [number, number]> }
export function avParseUndo(raw: string): AvUndoRec | null {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as AvUndoRec;
    if (r && r.v === 1 && typeof r.w === 'number' && typeof r.h === 'number' && r.pos && typeof r.pos === 'object') return r;
  } catch { /* 깨진 기록 — 없는 것으로 */ }
  return null;
}
/** 쓸 수 있는 기록 — variant id 집합이 지금 Set과 같다(AV-P10). */
export function avUndoUsable(rec: AvUndoRec | null, ids: readonly string[]): boolean {
  if (!rec) return false;
  const keys = Object.keys(rec.pos);
  if (keys.length !== ids.length) return false;
  const s = new Set(keys);
  return ids.every((id) => s.has(id));
}
/** 화면이 본 variant 목록과 같은가(⑦ sig). */
export function avSameIds(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const s = new Set(a);
  return b.every((id) => s.has(id));
}
