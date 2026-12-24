/* ============================================================
   component/plan.ts — 3단계 검토 · 4단계 범위의 계획(순수 · figma 의존 없음)
   docs/component-system/generator.md §3.2 ③–⑥(B.107a — CG7-D1–CG7-D9) · §4.3 조합 · §4.5 생성 계획.
   계획은 화면 메모리에만 둔다(CG7-D5 — 저장은 B.107b). 모든 함수는 새 값을 돌려주고 받은 값을 바꾸지 않는다.
   ============================================================ */

import type { CgMaps, MappingRule } from './mapplan';
import type { CgCompProp, CgProps } from './propplan';
import type { CgAnalysis, CgCandidate, CgGroup, CgReshape, DiffKind, FrameSnapshot, LayerPath } from './model';
import { pathKey } from './scan';
import { diffCells, subtree } from './group';

/** 이름의 출처(§4.2 `Origin`) — 분석이 채움 · 사용자가 고침. */
export type NameOrigin = 'suggested' | 'user';
export interface DraftName { name: string; origin: NameOrigin }
/** 묶음 상태(§3.2 ③) — 정하지 않음 · 받음 · 받지 않음. */
export type DraftState = 'none' | 'yes' | 'no';
/** set = Set 후보 · noAxis = 축을 정하면 Set(CG7-D1) · blocked = 받을 수 없음(충돌 · 분석 중 바뀜 — CG7-D4). */
export type DraftKind = 'set' | 'noAxis' | 'blocked' | 'swap'; // swap = B.138 §3.9 ⑥(Component 하나 + Icon swap)
/** 미리 채운 차이(§3.2 ④ — 인스턴스 메인 이름 → 채움 색, 글자는 쓰지 않음). */
export type PrefillFrom = 'instanceMain' | 'fill';

/** [Set으로 받기]를 누른 때의 값(APPROVAL-003 — 다시 받으면 새 버전). 4단계는 이것만 본다. */
export interface TakenSet {
  axes: { name: string; values: string[] }[];
  byMember: number[][];
  defaultMember: number;
  use: Record<string, number>;
  version: number;
}

export interface GroupDraft {
  /** 멤버 경로 열쇠를 이은 것 — 분석 안에서 묶음 하나를 가리킴. */
  key: string;
  kind: DraftKind;
  state: DraftState;
  /** 지금 입력 칸 값(받지 않음이어도 남음 — 다시 들어오면 보임). */
  axes: { name: DraftName; values: DraftName[] }[];
  /** 멤버(분석 `members` 순서)마다 축마다 값 번호. 축 없음 묶음은 멤버 i → 값 i. */
  byMember: number[][];
  /** 표 순서 — 멤버 번호를 조합(축 값 순서 VAR-012) 순으로. 첫 줄이 처음 기본 Variant. */
  order: number[];
  defaultMember: number;
  /** 같은 조합(VAR-033)에서 쓸 멤버 — 조합 열쇠 → 멤버 번호. */
  use: Record<string, number>;
  /** 축 없음 묶음: 멤버마다 차이를 낸 원래 값(회색 구별 글 — 예 "Row/accent"). */
  hints: string[];
  prefill: PrefillFrom | null;
  taken?: TakenSet;
}

export interface CgPlan {
  drafts: GroupDraft[];
  /** 4단계 Set 고름 — 묶음 열쇠 → 조합 열쇠들(비면 0 — 기본 Variant는 effectiveCombos가 더함). */
  pickSets: Record<string, string[]>;
  /** 4단계 단일 고름 — 후보 경로 열쇠. */
  pickSingles: string[];
  /** 계획 버전(APPROVAL-002 — B.107a는 메모리 번호). */
  version: number;
  /** 5단계 매핑 결정(B.109 §3.4 ④ — 줄 열쇠 → 고름). 없으면 빈 객체. 버전을 올리지 않는다. */
  maps?: CgMaps;
  /** 6단계 속성 결정(B.110 §3.5 ④ — 줄 열쇠 → 켬 · 이름). 없으면 빈 객체. 버전을 올리지 않는다. */
  props?: CgProps;
}

export const cgGroupKey = (g: CgGroup): string => g.members.map(pathKey).join('|');
export const comboKey = (d: Pick<GroupDraft, 'byMember'>, member: number): string => d.byMember[member].join('.');

export function draftKind(g: CgGroup): DraftKind {
  if (g.status === 'set') return 'set';
  if (g.status === 'swap') return 'swap';
  return g.heldWhy === 'noAxis' ? 'noAxis' : 'blocked';
}

/* ---------- 미리 채우기(§3.2 ④ 축 없음 묶음) ---------- */
const lastSeg = (s: string): string => { const parts = s.split('/').map((x) => x.trim()).filter(Boolean); return parts[parts.length - 1] ?? ''; };
const distinct = (xs: string[]): boolean => xs.every((x) => x !== '') && new Set(xs).size === xs.length;

/**
 * 멤버마다 값이 모두 다른 차이를 인스턴스 메인 이름(마지막 "/" 뒤) → 채움 색(hex) 순으로 찾는다.
 * 글자 내용은 쓰지 않는다(VAR-005). 찾지 못하면 null(값 칸은 빈 칸).
 */
export function prefillValues(snap: FrameSnapshot, members: LayerPath[]): { from: PrefillFrom; values: string[]; hints: string[] } | null {
  if (members.length < 2) return null;
  const trees = members.map((m) => subtree(snap, m));
  const cells = diffCells(snap, members).filter((c) => c.kinds === members.length);
  const tryKind = (kind: DiffKind, read: (rel: string, i: number) => [string, string]): { values: string[]; hints: string[] } | null => {
    for (const c of cells.filter((x) => x.kind === kind)) {
      const pairs = members.map((_, i) => read(c.rel, i));
      const values = pairs.map((p) => p[0]);
      if (distinct(values)) return { values, hints: pairs.map((p) => p[1]) };
    }
    return null;
  };
  const inst = tryKind('instanceMain', (rel, i) => { const n = trees[i].get(rel); const full = n?.instance?.mainName ?? ''; return [lastSeg(full), full]; });
  if (inst) return { from: 'instanceMain', ...inst };
  const fill = tryKind('fill', (rel, i) => {
    const hex = trees[i].get(rel)?.fills?.find((f) => f.visible && f.kind === 'solid' && f.hex)?.hex ?? '';
    return [hex, hex];
  });
  if (fill) return { from: 'fill', ...fill };
  return null;
}

/* ---------- 초안 ---------- */
export function initDraft(snap: FrameSnapshot, g: CgGroup): GroupDraft {
  const kind = draftKind(g);
  const key = cgGroupKey(g);
  const n = g.members.length;
  if (kind === 'noAxis') {
    const pf = prefillValues(snap, g.members);
    const values = g.members.map((_, i): DraftName => (pf ? { name: pf.values[i], origin: 'suggested' } : { name: '', origin: 'user' }));
    return {
      key, kind, state: 'none',
      axes: [{ name: { name: '', origin: 'user' }, values }],
      byMember: g.members.map((_, i) => [i]),
      order: g.members.map((_, i) => i),
      defaultMember: 0, use: {},
      hints: pf ? pf.hints : g.members.map(() => ''),
      prefill: pf?.from ?? null,
    };
  }
  if (kind === 'swap') { // 축 없음 — 모든 멤버 조합 '' · 쓸 멤버 = 기본(§3.9 ⑥)
    return { key, kind, state: 'none', axes: [], byMember: g.members.map(() => []), order: g.members.map((_, i) => i), defaultMember: g.defaultIndex ?? 0, use: { '': g.defaultIndex ?? 0 }, hints: g.members.map(() => ''), prefill: null }; // B.159 §3.11 ④
  }
  const axes = g.axes.map((a) => ({ name: { name: a.axis as string, origin: 'suggested' as NameOrigin }, values: a.values.map((v): DraftName => ({ name: v, origin: 'suggested' })) }));
  const byMember = Array.from({ length: n }, (_, i) => g.axes.map((a) => Math.max(0, a.values.indexOf(a.byMember[i] ?? ''))));
  const order = byMember.map((_, i) => i).sort((x, y) => {
    for (let k = 0; k < g.axes.length; k++) if (byMember[x][k] !== byMember[y][k]) return byMember[x][k] - byMember[y][k];
    return x - y;
  });
  return { key, kind, state: 'none', axes, byMember, order, defaultMember: order[0] ?? 0, use: {}, hints: g.members.map(() => ''), prefill: null };
}

export function initPlan(snap: FrameSnapshot, a: CgAnalysis): CgPlan {
  return { drafts: a.groups.map((g) => initDraft(snap, g)), pickSets: {}, pickSingles: [], version: 0 };
}

/** 계획에 받음 · 받지 않음 · 고름이 하나라도 있음 — 다시 분석 전에 확인을 받는다(§3.2 ⑥). */
export function planTouched(p: CgPlan): boolean {
  return p.drafts.some((d) => d.state !== 'none') || p.pickSingles.length > 0 || Object.values(p.pickSets).some((v) => v.length > 0);
}

/** 같은 조합의 멤버들(VAR-033) — 조합 열쇠 → 멤버 번호(둘 이상만, 표 순서). */
export function dupeCombos(d: Pick<GroupDraft, 'byMember' | 'order'>): Record<string, number[]> {
  const m: Record<string, number[]> = {};
  for (const i of d.order) (m[comboKey(d, i)] ??= []).push(i);
  for (const k of Object.keys(m)) if (m[k].length < 2) delete m[k];
  return m;
}

/* ---------- 초안 고치기 ---------- */
const withDraft = (p: CgPlan, key: string, f: (d: GroupDraft) => GroupDraft): CgPlan => ({ ...p, drafts: p.drafts.map((d) => (d.key === key ? f(d) : d)) });

export function setAxisName(p: CgPlan, key: string, axis: number, name: string): CgPlan {
  return withDraft(p, key, (d) => ({ ...d, axes: d.axes.map((a, i) => (i === axis ? { ...a, name: { name, origin: 'user' } } : a)) }));
}
export function setValueName(p: CgPlan, key: string, axis: number, value: number, name: string): CgPlan {
  return withDraft(p, key, (d) => ({ ...d, axes: d.axes.map((a, i) => (i === axis ? { ...a, values: a.values.map((v, j) => (j === value ? { name, origin: 'user' } : v)) } : a)) }));
}
export function setDefault(p: CgPlan, key: string, member: number): CgPlan {
  return withDraft(p, key, (d) => ({ ...d, defaultMember: member, ...(d.kind === 'swap' ? { use: { '': member } } : {}) }));
}
export function setUse(p: CgPlan, key: string, combo: string, member: number): CgPlan {
  return withDraft(p, key, (d) => ({ ...d, use: { ...d.use, [combo]: member } }));
}
/** [Set으로 받기] — 검사(validate.ts)를 통과한 뒤에만 부른다. 계획 버전이 오른다. */
export function takeDraft(p: CgPlan, key: string): CgPlan {
  const version = p.version + 1;
  return {
    ...withDraft(p, key, (d) => ({
      ...d, state: 'yes',
      taken: { axes: d.axes.map((a) => ({ name: a.name.name.trim(), values: a.values.map((v) => v.name.trim()) })), byMember: d.byMember, defaultMember: d.defaultMember, use: { ...d.use }, version },
    })),
    version,
  };
}
/** [받지 않기] — 고친 이름은 남긴다. 받았던 값 · 4단계 고름은 지운다. */
export function rejectDraft(p: CgPlan, key: string): CgPlan {
  const { [key]: _drop, ...rest } = p.pickSets;
  return { ...withDraft(p, key, (d) => { const { taken: _t, ...r } = d; return { ...r, state: 'no' }; }), pickSets: rest, version: p.version + 1 };
}

/* ---------- 4단계 — 받은 Set의 조합 ---------- */
export interface FoundCombo { combo: string; member: number; label: string; isDefault: boolean }
/** 받은 Set의 찾은 조합(쓸 멤버로 고른 것 하나씩 — 표 순서) · 빠진 조합 이름. */
export function takenCombos(d: GroupDraft): { found: FoundCombo[]; missing: string[]; total: number } {
  const tk = d.taken;
  if (!tk) return { found: [], missing: [], total: 0 };
  const seen = new Map<string, number>();
  for (const i of d.order) {
    const c = comboKey(tk, i);
    const chosen = tk.use[c];
    if (chosen !== undefined ? chosen === i : !seen.has(c)) seen.set(c, i); // 같은 조합은 쓸 멤버 하나만
  }
  const labelOf = (idx: number[]): string => idx.map((v, k) => tk.axes[k].values[v]).join(' / ');
  const defCombo = comboKey(tk, tk.defaultMember);
  const found = [...seen.entries()].map(([combo, member]) => ({ combo, member, label: labelOf(tk.byMember[member]), isDefault: combo === defCombo }));
  const total = tk.axes.reduce((s, a) => s * a.values.length, 1);
  const missing: string[] = [];
  const walk = (k: number, acc: number[]): void => {
    if (k === tk.axes.length) { if (!seen.has(acc.join('.'))) missing.push(labelOf(acc)); return; }
    for (let v = 0; v < tk.axes[k].values.length; v++) walk(k + 1, [...acc, v]);
  };
  if (tk.axes.length) walk(0, []);
  return { found, missing, total };
}
/** 실제로 만들 조합 — 고른 것이 있으면 기본 Variant를 늘 넣는다(§4.3 defaultCombo ⊂ selected). */
export function effectiveCombos(p: CgPlan, d: GroupDraft): string[] {
  const { found } = takenCombos(d);
  const picked = new Set(p.pickSets[d.key] ?? []);
  const sel = found.filter((f) => picked.has(f.combo));
  if (!sel.length) return [];
  const def = found.find((f) => f.isDefault);
  return found.filter((f) => picked.has(f.combo) || f === def).map((f) => f.combo);
}
export type CheckState = 'on' | 'off' | 'mixed';
export function setCheck(p: CgPlan, d: GroupDraft): CheckState {
  const n = effectiveCombos(p, d).length;
  return n === 0 ? 'off' : n === takenCombos(d).found.length ? 'on' : 'mixed';
}
/** Set 줄 체크 — 켜면 찾은 조합 전체, 끄면 0. 섞임에서 누르면 전체. */
export function toggleSet(p: CgPlan, key: string): CgPlan {
  const d = p.drafts.find((x) => x.key === key);
  if (!d?.taken) return p;
  const all = takenCombos(d).found.map((f) => f.combo);
  const next = setCheck(p, d) === 'on' ? [] : all;
  return { ...p, pickSets: { ...p.pickSets, [key]: next } };
}
/** 기본 Variant 줄은 다른 조합을 하나라도 고른 동안 끌 수 없다(§3.2 ⑤). */
export function comboLocked(p: CgPlan, d: GroupDraft, combo: string): boolean {
  const def = takenCombos(d).found.find((f) => f.isDefault)?.combo;
  return combo === def && effectiveCombos(p, d).some((c) => c !== def);
}
export function toggleCombo(p: CgPlan, key: string, combo: string): CgPlan {
  const d = p.drafts.find((x) => x.key === key);
  if (!d?.taken || comboLocked(p, d, combo)) return p;
  const cur = new Set(effectiveCombos(p, d));
  if (cur.has(combo)) cur.delete(combo); else cur.add(combo);
  return { ...p, pickSets: { ...p.pickSets, [key]: [...cur] } };
}

/* ---------- 4단계 — 단일 목록 ---------- */
export type SingleTag = { k: 'icon' } | { k: 'hidden' } | { k: 'locked' } | { k: 'parent'; path: LayerPath } | { k: 'bool' } | { k: 'conflict' } | { k: 'changed' };
/**
 * 4단계 단일 목록(§3.2 ⑤) — 분석의 singles(Set 후보 멤버가 아닌 done 후보 — CG7-D9)에서
 * "받음"인 축 없음 묶음의 멤버를 뺀다(그 Set의 Variant가 됨). 꼬리는 아이콘이 맨 앞.
 */
export function singleList(a: CgAnalysis, p: CgPlan): { path: LayerPath; key: string; tags: SingleTag[] }[] {
  const taken = new Set<string>();
  const why = new Map<string, 'conflict' | 'changed'>();
  a.groups.forEach((g, i) => {
    const d = p.drafts[i];
    if (d && d.kind === 'noAxis' && d.state === 'yes') for (const m of g.members) taken.add(pathKey(m));
    if (g.heldWhy === 'conflict' || g.heldWhy === 'changed') for (const m of g.members) why.set(pathKey(m), g.heldWhy);
  });
  const byKey = new Map(a.candidates.map((c) => [pathKey(c.path), c]));
  const out: { path: LayerPath; key: string; tags: SingleTag[] }[] = [];
  for (const path of a.singles) {
    const key = pathKey(path);
    const c: CgCandidate | undefined = byKey.get(key);
    if (!c || taken.has(key)) continue;
    const tags: SingleTag[] = [];
    if (c.icon) tags.push({ k: 'icon' });
    if (c.hidden) tags.push({ k: 'hidden' });
    if (c.locked) tags.push({ k: 'locked' });
    if (c.parent) tags.push({ k: 'parent', path: c.parent });
    if (c.booleanLink) tags.push({ k: 'bool' });
    const w = why.get(key);
    if (w) tags.push({ k: w });
    out.push({ path, key, tags });
  }
  return out;
}
export function toggleSingle(p: CgPlan, key: string): CgPlan {
  const has = p.pickSingles.includes(key);
  return { ...p, pickSingles: has ? p.pickSingles.filter((k) => k !== key) : [...p.pickSingles, key] };
}

/** 4단계 요약 "만들 것 {n}개 · Set {a} · 단일 {b}"(생성 단위 수). */
export function scopeSummary(a: CgAnalysis, p: CgPlan): { n: number; a: number; b: number } {
  const locks = rowLocks(a, p);
  const sets = p.drafts.filter((d) => d.state === 'yes' && effectiveCombos(p, d).length > 0 && !locks.sets.has(d.key)).length;
  const list = new Set(singleList(a, p).map((s) => s.key));
  const singles = p.pickSingles.filter((k) => list.has(k) && !locks.singles.has(k)).length;
  return { n: sets + singles, a: sets, b: singles };
}

/* ---------- B.138 §3.9 ⑤ · ⑥ — 켠 Icon 자리 · swap 묶음이 잠그는 줄 ---------- */
const isInside = (inner: LayerPath, outer: LayerPath): boolean => inner.length > outer.length && outer.every((x, i) => inner[i] === x);
/** swap 초안이 켜졌나(pickSets[key] = [''] — 섞임 없음). */
export function swapOn(p: CgPlan, d: GroupDraft): boolean {
  return d.kind === 'swap' && d.state === 'yes' && !!d.taken && (p.pickSets[d.key] ?? []).includes('');
}
/** 잠긴 줄 — 단일 열쇠 · Set 초안 열쇠 → 꼬리(icon = cg.iconSlotTail · swapInner = cg.swapInnerTail)와 그 단위 id. 끈 것으로 보고 만들지 않는다(저장 값은 그대로). */
export interface RowLocks { singles: Map<string, { tail: 'icon' | 'swapInner'; unit: string }>; sets: Map<string, { tail: 'swapInner'; unit: string }> }
export function rowLocks(a: CgAnalysis, p: CgPlan): RowLocks {
  const singles: RowLocks['singles'] = new Map();
  const sets: RowLocks['sets'] = new Map();
  const swapRoots: { path: LayerPath; unit: string }[] = [];
  a.groups.forEach((g, gi) => {
    const d = p.drafts[gi];
    if (!d) return;
    if (swapOn(p, d)) {
      const unit = `swap:${d.key}`;
      for (const m of g.members) {
        swapRoots.push({ path: m, unit });
        for (const sl of g.iconSlots ?? []) singles.set(pathKey([...m, ...sl.rel.split('.').map(Number)]), { tail: 'icon', unit });
      }
      return;
    }
    if (d.kind === 'set' && g.colorAxis && g.iconSlots?.length && d.state === 'yes' && effectiveCombos(p, d).length) {
      const unit = `set:${d.key}`;
      for (const f of takenCombos(d).found) for (const sl of g.iconSlots) singles.set(pathKey([...g.members[f.member], ...sl.rel.split('.').map(Number)]), { tail: 'icon', unit });
    }
  });
  if (swapRoots.length) {
    for (const c of a.candidates) {
      const k = pathKey(c.path);
      if (singles.has(k)) continue;
      const r = swapRoots.find((x) => isInside(c.path, x.path));
      if (r) singles.set(k, { tail: 'swapInner', unit: r.unit });
    }
    a.groups.forEach((g, gi) => {
      const d = p.drafts[gi];
      if (!d || d.kind === 'swap' || !g.members.length) return;
      const rs = g.members.map((m) => swapRoots.find((x) => isInside(m, x.path)));
      if (rs.every(Boolean)) sets.set(d.key, { tail: 'swapInner', unit: rs[0]!.unit });
    });
  }
  return { singles, sets };
}

/* ---------- 생성 계획(§4.5 — B.107a는 VARIANT 속성 · 조합만, 값 · 매핑 · 승인은 뒤 B) ---------- */
export interface CgVariantProp { kind: 'VARIANT'; id: string; name: string; values: { id: string; name: string }[]; defaultValueId: string; origin: NameOrigin }
/** B.138 §3.9 ④ — Icon 자리: 멤버 기준 상대 경로 · 조합(또는 ⑥ 멤버)마다 아이콘 열쇠. */
export interface CgIconSlot { path: LayerPath; byCombo: Record<string, string> }
/** B.138 §3.9 ⑥ — swap 묶음의 멤버 전체(기본 포함) · Icon 자리마다 아이콘 열쇠(자리 경로 열쇠 → 열쇠). */
export interface CgSwapMember { candidate: LayerPath; nodeId: string; iconKeys: Record<string, string> }
export interface CgGenUnit {
  id: string;
  kind: 'set' | 'single';
  /** B.138 — color = §3.9 ③ 색 축 Set · swap = ⑥ 묶음(kind single). 없으면 지금 단위. */
  groupKind?: 'color' | 'swap';
  iconSlots?: CgIconSlot[];
  swapMembers?: CgSwapMember[];
  /** B.159 §3.11 ⑤ · ⑥ · ⑦ — swap 단위만: 사진 차이 경로 · 모양 바뀜(swapMembers 순서의 멤버 번호) · 루트 크기를 비교하지 않을 축. */
  photoPaths?: LayerPath[];
  reshape?: CgReshape;
  sizeFree?: { w: boolean; h: boolean };
  sizeRels?: string[];
  properties: CgVariantProp[];
  variants: { members: { candidate: LayerPath; nodeId: string; combo: string }[]; selected: string[]; defaultCombo: string; total: number };
  /** 바로 의존하는 단위 id(B.108 — genplan.ts가 채움 · GEN-011 · 012). */
  dependsOn?: string[];
  /** 자식 자리 — 이 단위의 조합(멤버) 안 경로(멤버 기준) → 그 자리에 둘 자식 단위 · 조합(GEN-024). */
  links?: { combo: string; path: LayerPath; unit: string; childCombo: string }[];
  /** 변수 매핑(B.109 §4.5 — 켠 단위의 만들 조합에서 계산된 줄 중 켠 것). 없으면 빈 배열. */
  mappings?: MappingRule[];
  /** TEXT · BOOLEAN · INSTANCE_SWAP 속성(B.110 §4.5 — 켠 줄). VARIANT는 properties 그대로. 없으면 빈 배열. */
  props?: CgCompProp[];
}
/** 7단계 승인(§4.5 — B.108은 pending을 쓰지 않음 · 체크 = approved · 끔 = rejected). */
export interface CgApproval { unitId: string; state: 'pending' | 'approved' | 'rejected'; at?: number }
export interface CgGenerationPlan { analysisVersion: string; planVersion: number; units: CgGenUnit[]; approval: CgApproval[] }

/** 받은 Set 하나의 생성 단위(selected는 그대로 — 비어도 만든다). */
export function makeSetUnit(a: CgAnalysis, g: CgGroup, d: GroupDraft, selected: string[]): CgGenUnit | null {
  const tk = d.taken;
  if (!tk) return null;
  const nodeId = (path: LayerPath): string => a.candidates.find((c) => pathKey(c.path) === pathKey(path))?.nodeId ?? '';
  const { found, total } = takenCombos(d);
  const defCombo = comboKey(tk, tk.defaultMember);
  return {
    id: `set:${d.key}`,
    kind: 'set',
    properties: tk.axes.map((ax, k) => ({
      kind: 'VARIANT', id: `p${k}`, name: ax.name,
      values: ax.values.map((v, j) => ({ id: `p${k}v${j}`, name: v })),
      defaultValueId: `p${k}v${tk.byMember[tk.defaultMember][k]}`,
      origin: d.axes[k]?.name.origin === 'suggested' && d.axes[k].values.every((v) => v.origin === 'suggested') ? 'suggested' : 'user',
    })),
    variants: { members: found.map((f) => ({ candidate: g.members[f.member], nodeId: nodeId(g.members[f.member]), combo: f.combo })), selected, defaultCombo: defCombo, total },
    ...(g.colorAxis ? { groupKind: 'color' as const } : {}),
    ...(g.colorAxis && g.iconSlots?.length ? { iconSlots: g.iconSlots.map((sl) => ({ path: sl.rel.split('.').map(Number), byCombo: Object.fromEntries(found.map((f) => [f.combo, sl.keys[f.member]])) })) } : {}),
  };
}
/** B.138 §3.9 ⑥ — swap 묶음 단위(kind single · 멤버 = 기본 멤버 · swapMembers = 전체). */
export function makeSwapUnit(a: CgAnalysis, g: CgGroup, d: GroupDraft): CgGenUnit | null {
  const tk = d.taken;
  if (!tk) return null;
  const nodeId = (path: LayerPath): string => a.candidates.find((c) => pathKey(c.path) === pathKey(path))?.nodeId ?? '';
  const def = g.members[tk.defaultMember] ?? g.members[0];
  const slots = g.iconSlots ?? [];
  return {
    id: `swap:${d.key}`,
    kind: 'single',
    properties: [],
    variants: { members: [{ candidate: def, nodeId: nodeId(def), combo: '' }], selected: [''], defaultCombo: '', total: 1 },
    groupKind: 'swap',
    iconSlots: slots.map((sl) => ({ path: sl.rel.split('.').map(Number), byCombo: { '': sl.keys[tk.defaultMember] ?? sl.keys[0] } })),
    swapMembers: g.members.map((m, i) => ({ candidate: m, nodeId: nodeId(m), iconKeys: Object.fromEntries(slots.map((sl) => [sl.rel, sl.keys[i]])) })),
    ...(g.photoRels?.length ? { photoPaths: g.photoRels.map((r) => (r === '' ? [] : r.split('.').map(Number))) } : {}),
    ...(g.reshape?.length && tk.defaultMember === (g.defaultIndex ?? 0) ? { reshape: g.reshape } : {}),
    ...(g.sizeFree && (g.sizeFree.w || g.sizeFree.h) ? { sizeFree: g.sizeFree } : {}),
    ...(g.sizeRels?.length ? { sizeRels: g.sizeRels } : {}),
  };
}
export function makeSingleUnit(c: CgCandidate): CgGenUnit {
  const key = pathKey(c.path);
  return { id: `single:${key}`, kind: 'single', properties: [], variants: { members: [{ candidate: c.path, nodeId: c.nodeId ?? '', combo: '' }], selected: [''], defaultCombo: '', total: 1 } };
}

export function buildPlan(a: CgAnalysis, p: CgPlan, analysisVersion = 'memory'): CgGenerationPlan {
  const units: CgGenUnit[] = [];
  const locks = rowLocks(a, p);
  a.groups.forEach((g, gi) => {
    const d = p.drafts[gi];
    if (!d || d.state !== 'yes' || !d.taken || locks.sets.has(d.key)) return;
    const sel = effectiveCombos(p, d);
    if (!sel.length) return;
    const u = d.kind === 'swap' ? makeSwapUnit(a, g, d) : makeSetUnit(a, g, d, sel);
    if (u) units.push(u);
  });
  const list = new Set(singleList(a, p).map((s) => s.key));
  for (const c of a.candidates) {
    const key = pathKey(c.path);
    if (!list.has(key) || !p.pickSingles.includes(key) || locks.singles.has(key)) continue;
    units.push(makeSingleUnit(c));
  }
  return { analysisVersion, planVersion: p.version, units, approval: [] };
}
