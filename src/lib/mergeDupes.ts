/* ============================================================
   mergeDupes.ts — 도구 탭 Merge duplicates 계획(ia-v4 §4.13 — B.143 MG-D1–MG-D15 · MG-P1–MG-P9). 순수 — figma 의존 없음.
   값이 같은 로컬 변수 · 스타일을 묶고(같은 값의 기준), 남길 것 기본 · 건너뜀 이유 · 아래 줄 수를 정한다.
   읽기 · 쓰기는 `mergeIo.ts`.
   ============================================================ */
import { round2, valueKeyOf } from './sameValue';

/** 묶음 종류 — 변수 타입 넷 · 스타일 셋. */
export type MgKind = 'color' | 'num' | 'text' | 'bool' | 'paint' | 'textStyle' | 'effect';
export type MgTab = 'vars' | 'styles';
/** 옮길 수 없는 자리(MG-P6) — 프로토타입 · 컴포넌트 속성 · 그러데이션 정지점 · 확장 컬렉션 덮어쓴 값. */
export type MgWhy = 'proto' | 'prop' | 'gradient' | 'ext';
/** 실행 결과의 건너뜀 이유 — MG-P6 넷 + 읽은 뒤 바뀜. */
export type MgSkipWhy = MgWhy | 'changed';

export interface MgMember {
  id: string;
  name: string;
  /** 쓰임 수 u(이 변수 · 스타일을 가리키는 자리 수 — 이유가 있는 자리 포함). */
  uses: number;
  /** 이 변수 · 스타일을 쓰는 레이어 id(고르기 — 중복 없음). */
  layerIds: string[];
  /** 이 변수 · 스타일을 가리키는 자리 중 옮길 수 없는 것의 이유(중복 없음). */
  why: MgWhy[];
}
export interface MgGroup {
  /** 묶는 열쇠 — 다시 읽어도 같은 묶음이면 같다. */
  key: string;
  tab: MgTab;
  kind: MgKind;
  /** 값 글(색 hex · 숫자 · "→ 이름" · "Inter 16/24" …). */
  label: string;
  /** 견본 색(css) — 색 · 칠 · 효과. */
  swatch?: string;
  /** 컬렉션 이름(변수만). */
  collection?: string;
  /** 컬렉션 순서(변수 탭 사이드바 순서 — 묶음 순서 첫 열쇠). 스타일은 종류 순서. */
  order: number;
  /** 모드 수(변수만 · 1이면 글에 안 씀). */
  modes?: number;
  members: MgMember[];
}

/* ---------- 같은 값의 기준(MG-D3 · MG-D10 · MG-D11) ---------- */

export type ModeValue =
  | { alias: string }
  | { color: { hex: string; alpha: number } }
  | { num: number }
  | { str: string }
  | { bool: boolean };

/** 모드 값 하나의 열쇠 — 별칭은 가리키는 id만(최종 값을 따라가지 않음), 색 · 숫자는 sameValue 함수 하나(MG-P2). */
export function modeKeyOf(v: ModeValue): string {
  if ('alias' in v) return `alias:${v.alias}`;
  if ('color' in v) return `c:${valueKeyOf('color', v.color.hex, v.color.alpha)}`;
  if ('num' in v) return `n:${valueKeyOf('num', v.num)}`;
  if ('str' in v) return `s:${JSON.stringify(v.str)}`;
  return `b:${v.bool ? 1 : 0}`;
}

export interface VarIn {
  id: string;
  name: string;
  collectionId: string;
  type: string;
  /** 컬렉션 모드 순서대로의 값 — 하나라도 없으면(null) 묶지 않는다. */
  values: (ModeValue | null)[];
}

/** 변수 묶는 열쇠 = 컬렉션 · 타입 · 모든 모드 값 열쇠. 값을 못 읽은 모드가 있으면 null. */
export function varGroupKey(v: VarIn): string | null {
  if (!v.values.length || v.values.some((x) => x == null)) return null;
  return `v|${v.collectionId}|${v.type}|${(v.values as ModeValue[]).map(modeKeyOf).join('|')}`;
}

/** 값을 열쇠 정렬 JSON으로 — 숫자는 round2, 객체 열쇠는 이름 순(모르는 효과 종류도 같은 꼴로 견준다). */
export function stableJson(x: unknown): string {
  if (x == null) return 'null';
  if (typeof x === 'number') return String(round2(x));
  if (typeof x === 'string' || typeof x === 'boolean') return JSON.stringify(x);
  if (Array.isArray(x)) return `[${x.map(stableJson).join(',')}]`;
  if (typeof x === 'object') {
    const o = x as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableJson(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(String(x));
}

/** 색 객체({r,g,b,a?})를 같은 값 열쇠로 바꾼 사본 — 스타일 열쇠 안의 색도 sameValue 함수 하나로(MG-P2). */
export function normColors(x: unknown, hexOf: (c: { r: number; g: number; b: number }) => string): unknown {
  if (Array.isArray(x)) return x.map((y) => normColors(y, hexOf));
  if (!x || typeof x !== 'object') return x;
  const o = x as Record<string, unknown>;
  if (typeof o.r === 'number' && typeof o.g === 'number' && typeof o.b === 'number' && Object.keys(o).every((k) => 'rgba'.includes(k))) {
    return valueKeyOf('color', hexOf(o as { r: number; g: number; b: number }), typeof o.a === 'number' ? o.a : 1);
  }
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(o)) out[k] = normColors(o[k], hexOf);
  return out;
}

/** 스타일 묶는 열쇠 — 종류 + 견줄 속성 묶음(MG-D12 — 효과는 목록 전체). */
export function styleGroupKey(kind: 'paint' | 'textStyle' | 'effect', props: unknown): string {
  return `s|${kind}|${stableJson(props)}`;
}

/** 열쇠가 같은 것이 2개 이상인 묶음만(들어온 순서 유지). */
export function groupByKey<T>(items: readonly T[], keyOf: (x: T) => string | null): { key: string; items: T[] }[] {
  const m = new Map<string, T[]>();
  for (const it of items) {
    const k = keyOf(it);
    if (k == null) continue;
    const list = m.get(k);
    if (list) list.push(it);
    else m.set(k, [it]);
  }
  return [...m].filter(([, l]) => l.length > 1).map(([key, l]) => ({ key, items: l }));
}

/* ---------- 남길 것 · 건너뜀 · 수 ---------- */

const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** MG-P5 — 쓰임 수가 가장 큰 것, 같으면 이름 코드 단위 순 첫째. */
export function defaultKeep(members: readonly MgMember[]): string {
  const s = [...members].sort((a, b) => b.uses - a.uses || byCode(a.name, b.name) || byCode(a.id, b.id));
  return s[0].id;
}

/** 남길 것 — 기억한 id가 그 묶음에 있으면 그것, 아니면 기본(MG-P5 끝). */
export function keepOf(g: MgGroup, remembered: string | undefined): string {
  return remembered && g.members.some((m) => m.id === remembered) ? remembered : defaultKeep(g.members);
}

/** 건너뜀 이유(MG-P6) — 지울 것이 가진 첫 이유(MgWhy 순서). 없으면 null. */
export function skipWhy(g: MgGroup, keepId: string): MgWhy | null {
  const order: MgWhy[] = ['proto', 'prop', 'gradient', 'ext'];
  const has = new Set<MgWhy>();
  for (const m of g.members) if (m.id !== keepId) for (const w of m.why) has.add(w);
  return order.find((w) => has.has(w)) ?? null;
}

/** 그 묶음에서 지울 것(남길 것 빼고). */
export const removesOf = (g: MgGroup, keepId: string): MgMember[] => g.members.filter((m) => m.id !== keepId);

/** 지울 것을 쓰는 레이어 id(고르기 — 중복 없음, 순서 유지). */
export function removeLayerIds(g: MgGroup, keepId: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of removesOf(g, keepId)) for (const id of m.layerIds) if (!seen.has(id)) { seen.add(id); out.push(id); }
  return out;
}

/** 아래 고정 줄 수 — g = 켠 묶음 수, r = 지울 것 수, l = 옮길 쓰임 수. */
export function mergeSums(groups: readonly MgGroup[], isOn: (g: MgGroup) => boolean, keep: (g: MgGroup) => string): { g: number; r: number; l: number } {
  let g = 0;
  let r = 0;
  let l = 0;
  for (const gr of groups) {
    if (!isOn(gr)) continue;
    g++;
    for (const m of removesOf(gr, keep(gr))) { r++; l += m.uses; }
  }
  return { g, r, l };
}

/** 묶음 순서 — 컬렉션(종류) 순 → 지울 것 쓰임 합 큰 순 → 남길 것 이름 순. */
export function sortGroups(groups: readonly MgGroup[], keep: (g: MgGroup) => string): MgGroup[] {
  const lsum = (g: MgGroup): number => removesOf(g, keep(g)).reduce((a, m) => a + m.uses, 0);
  const kname = (g: MgGroup): string => g.members.find((m) => m.id === keep(g))?.name ?? '';
  return [...groups].sort((a, b) => a.order - b.order || lsum(b) - lsum(a) || byCode(kname(a), kname(b)) || byCode(a.key, b.key));
}

/** 묶음을 켤 수 있는 것 · 건너뜀으로 나눈다(각각 sortGroups 순서). */
export function splitGroups(groups: readonly MgGroup[], keep: (g: MgGroup) => string): { open: MgGroup[]; skipped: MgGroup[] } {
  const sorted = sortGroups(groups, keep);
  return { open: sorted.filter((g) => !skipWhy(g, keep(g))), skipped: sorted.filter((g) => !!skipWhy(g, keep(g))) };
}

/* ---------- B.158 FX-D1 — 합칠 때 변수 id를 적은 기록도 옮긴다(ia-v4 §2.27 · §4.13 MG-D16) ---------- */
/** 변수 id를 담는 pluginData 키(값 꼴). `dsl.darkPick` = 모드마다 `{l, d, by}`의 `alias:{id}` · 나머지 = id 그대로. */
export const ID_RECORD_KEYS = ['dsl.darkPick', 'dsl.paletteRole', 'dsl.uaDark'] as const;
export type IdRecordKey = (typeof ID_RECORD_KEYS)[number];

/** 기록 값에서 지울 id를 남길 id로 바꾼 새 값 — 바뀐 것이 없으면(또는 깨진 JSON이면) null. 순수. */
export function rewriteIdRecord(key: IdRecordKey, raw: string, removeIds: ReadonlySet<string>, keepId: string): string | null {
  if (!raw) return null;
  if (key !== 'dsl.darkPick') return removeIds.has(raw) ? keepId : null;
  let o: unknown;
  try { o = JSON.parse(raw); } catch { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const fix = (s: unknown): unknown => (typeof s === 'string' && s.startsWith('alias:') && removeIds.has(s.slice(6)) ? `alias:${keepId}` : s);
  let changed = false;
  const out: Record<string, unknown> = {};
  for (const [m, e] of Object.entries(o as Record<string, unknown>)) {
    if (e && typeof e === 'object' && !Array.isArray(e)) {
      const r = e as Record<string, unknown>;
      const l = fix(r.l);
      const d = fix(r.d);
      if (l !== r.l || d !== r.d) changed = true;
      out[m] = { ...r, l, d };
    } else out[m] = e;
  }
  return changed ? JSON.stringify(out) : null;
}
