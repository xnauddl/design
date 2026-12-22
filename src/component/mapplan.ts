/* ============================================================
   component/mapplan.ts — 5단계 변수 매핑 표 계산(순수 · figma 의존 없음)
   docs/component-system/generator.md §3.4(B.109 — CG9-D1–CG9-D5 · H1–H3) · §6.
   - 줄 = 단위의 만들 조합마다 그 멤버의 레이어 · 필드(§6.2 B.109 표) 중 후보가 있거나 원본 연결이 있는 것(H1).
   - 후보 = 값 키 · 타입이 같고 용도가 맞는 로컬 변수(H2) — `candidatePool` 셋을 가족 판정 없이 모아 `candidateOrder`(H3).
   - 저장된 결정(`CgPlan.maps`)은 사용자 결정만 이긴다 — 자동 제안은 읽을 때마다 다시 계산(§3.4 ④).
   ============================================================ */

import type { FrameSnapshot, LayerPath, SnapNode } from './model';
import type { CgGenUnit } from './plan';
import { pathKey } from './scan';
import { candidateOrder, candidatePool, scopeFitsPlace, valueKeyOf, type VarInfo } from '../lib/sameValue';
import { FIELD_SCOPE, STROKE_SCOPES, fillScopesFor } from '../lib/scopes';

export type Corner = 'topLeft' | 'topRight' | 'bottomRight' | 'bottomLeft';
export type MapField = 'width' | 'height' | 'paddingTop' | 'paddingRight' | 'paddingBottom' | 'paddingLeft' | 'itemSpacing'
  | 'radius' | `radius.${Corner}` | 'strokeWeight' | `fill.${number}` | `stroke.${number}` | 'fontSize';

/** 한 줄의 결정(§4.6 `CgPlanMapsField`). */
export interface MapPick { on: boolean; variableId: string | null; origin: 'suggested' | 'user' }
export type CgMaps = Record<string, MapPick>;

/** GenUnit.mappings 한 줄(§6.1). match = 그 Variant의 조합 전체(단일은 {}). */
export interface MappingRule { id: string; match: Record<string, string>; layerPath: LayerPath; field: MapField; variableId: string }

export type MapStatus = 'ok' | 'existing' | 'mismatch' | 'scope' | 'missing' | 'unsupported';
export const MAP_ERRORS: readonly MapStatus[] = ['mismatch', 'scope', 'missing', 'unsupported'];

export interface MappingRow {
  key: string;
  unitId: string;
  combo: string;
  /** 멤버 기준 경로(루트 = []). */
  layerPath: LayerPath;
  layerName: string;
  nodeType: string;
  field: MapField;
  /** 분석 값 키(숫자 소수 둘째 · 색 hex+투명도). */
  currentValue: string;
  candidates: string[];
  existingVar?: string;
  pick: MapPick;
  status: MapStatus;
}
export interface MapSection { combo: string; isDefault: boolean; rows: MappingRow[] }
export interface MapUnitTable { unitId: string; sections: MapSection[] }

export const CORNERS: readonly Corner[] = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'];
const PAD = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const;
const STROKE_SIDES = ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'] as const;

/** 레이어 하나에서 매핑 필드(§6.2 B.109 표) — 스냅샷에 값이 있고 조건이 맞는 것만. */
export interface FieldValue { field: MapField; key: string; existing?: string }
export function fieldsOf(n: SnapNode): FieldValue[] {
  const out: FieldValue[] = [];
  const num = (field: MapField, v: number, existing?: string): void => { out.push({ field, key: valueKeyOf('num', v), ...(existing ? { existing } : {}) }); };
  if (n.type !== 'TEXT' && n.exact && n.sizing) {
    if (n.sizing.h === 'FIXED') num('width', n.exact.w, n.bound.width);
    if (n.sizing.v === 'FIXED') num('height', n.exact.h, n.bound.height);
  }
  const al = n.autoLayout;
  if (al) {
    PAD.forEach((f, i) => num(f, al.padding[i], n.bound[f]));
    if ((al.mode === 'HORIZONTAL' || al.mode === 'VERTICAL') && al.align.split('/')[0] !== 'SPACE_BETWEEN') num('itemSpacing', al.gap, n.bound.itemSpacing);
  }
  if (typeof n.radius === 'number' && n.radius) {
    num('radius', n.radius, CORNERS.map((c) => n.bound[`${c}Radius`]).find(Boolean));
  } else if (Array.isArray(n.radius)) {
    n.radius.forEach((r, i) => { if (r) num(`radius.${CORNERS[i]}`, r, n.bound[`${CORNERS[i]}Radius`]); });
  }
  if (typeof n.strokeWeight === 'number' && n.strokes?.some((p) => p.visible)) {
    num('strokeWeight', n.strokeWeight, n.bound.strokeWeight ?? STROKE_SIDES.map((k) => n.bound[k]).find(Boolean));
  }
  const paint = (list: SnapNode['fills'], kind: 'fill' | 'stroke'): void => {
    (list ?? []).forEach((p, i) => {
      if (p.kind !== 'solid' || !p.visible || !p.hex || p.alpha === undefined) return;
      out.push({ field: `${kind}.${i}`, key: valueKeyOf('color', p.hex, p.alpha), ...(p.boundVar ? { existing: p.boundVar } : {}) });
    });
  };
  paint(n.fills, 'fill');
  paint(n.strokes, 'stroke');
  if (n.type === 'TEXT' && typeof n.text?.fontSize === 'number') num('fontSize', n.text.fontSize, n.bound.fontSize);
  return out;
}

/** 필드의 변수 타입 · 허용 용도(§6.2 `MapField` → Figma 표). */
export function placeOf(field: MapField, nodeType: string): { type: string; allowed: readonly string[] } {
  if (field.startsWith('fill.')) return { type: 'COLOR', allowed: fillScopesFor(nodeType) };
  if (field.startsWith('stroke.')) return { type: 'COLOR', allowed: STROKE_SCOPES };
  if (field === 'radius' || field.startsWith('radius.')) return { type: 'FLOAT', allowed: [FIELD_SCOPE.topLeftRadius] };
  return { type: 'FLOAT', allowed: [FIELD_SCOPE[field]] };
}

/** 그 자리의 후보(H2 · H3) — 값 · 타입 · 용도가 맞는 변수, 거울 · 옛 단계 별칭 제외, 가족 판정 없음. */
export function candidatesFor(field: MapField, nodeType: string, key: string, vars: readonly VarInfo[], exclude?: string): string[] {
  const pl = placeOf(field, nodeType);
  const pool = candidatePool({ type: pl.type, key, allowed: pl.allowed }, vars);
  return [...pool.aliases, ...pool.raws, ...pool.roles].sort(candidateOrder).map((v) => v.id).filter((id) => id !== exclude);
}

/** 켠 줄의 상태(§6.1 — missing → mismatch → scope → ok). 꺼진 줄은 existing · ok. */
export function statusOf(row: Pick<MappingRow, 'field' | 'nodeType' | 'currentValue' | 'existingVar' | 'pick'>, byId: ReadonlyMap<string, VarInfo>): MapStatus {
  if (!row.pick.on) return row.existingVar ? 'existing' : 'ok';
  const v = row.pick.variableId ? byId.get(row.pick.variableId) : undefined;
  if (!v) return 'missing';
  const pl = placeOf(row.field, row.nodeType);
  if (v.type !== pl.type || v.key == null || v.key !== row.currentValue) return 'mismatch';
  if (!scopeFitsPlace(v.scopes, pl.allowed)) return 'scope';
  return 'ok';
}

export const isMapError = (r: Pick<MappingRow, 'pick' | 'status'>): boolean => r.pick.on && MAP_ERRORS.includes(r.status);

/** 줄 열쇠(§3.4 ④) — 나누어 읽지 않는다. */
export const mapRowKey = (unitId: string, member: LayerPath, layer: LayerPath, field: MapField): string => `${unitId}|${pathKey(member)}|${pathKey(layer)}|${field}`;

const startsWith = (p: LayerPath, pre: LayerPath): boolean => p.length >= pre.length && pre.every((x, i) => p[i] === x);

/** 단위 하나의 표 — 만들 조합(`variants.selected` 순서)마다 부분. */
export function unitTable(snap: FrameSnapshot, u: CgGenUnit, vars: readonly VarInfo[], maps: CgMaps): MapUnitTable {
  const byId = new Map(vars.map((v) => [v.id, v]));
  const sections: MapSection[] = [];
  for (const combo of u.variants.selected) {
    const mem = u.variants.members.find((m) => m.combo === combo);
    const rows: MappingRow[] = [];
    if (mem) {
      const root = mem.candidate;
      const skip = [...(u.links ?? []).filter((l) => l.combo === combo).map((l) => l.path), ...(u.iconSlots ?? []).map((sl) => sl.path)]; // B.138 — Icon 자리도 링크처럼
      for (const n of snap.nodes) {
        if (!startsWith(n.path, root)) continue;
        const rel = n.path.slice(root.length);
        if (n.changed || n.type === 'INSTANCE' || n.insideInstance) continue;
        if (skip.some((s) => startsWith(rel, s))) continue; // 자식 단위 자리와 그 아래(§6.1)
        for (const f of fieldsOf(n)) {
          const key = mapRowKey(u.id, root, rel, f.field);
          const cands = candidatesFor(f.field, n.type, f.key, vars, f.existing);
          const saved = maps[key];
          const user = saved?.origin === 'user' ? saved : undefined;
          if (!cands.length && !f.existing && !(user && user.variableId)) continue; // H1
          let pick: MapPick;
          if (user) pick = user;
          else if (f.existing || !cands.length) pick = { on: false, variableId: null, origin: 'suggested' };
          else pick = { on: true, variableId: cands[0], origin: 'suggested' };
          const row: MappingRow = {
            key, unitId: u.id, combo, layerPath: rel, layerName: n.name, nodeType: n.type, field: f.field,
            currentValue: f.key, candidates: cands, ...(f.existing ? { existingVar: f.existing } : {}), pick, status: 'ok',
          };
          row.status = statusOf(row, byId);
          rows.push(row);
        }
      }
    }
    sections.push({ combo, isDefault: u.kind === 'set' && combo === u.variants.defaultCombo, rows });
  }
  return { unitId: u.id, sections };
}

export function mapTables(snap: FrameSnapshot, units: readonly CgGenUnit[], vars: readonly VarInfo[], maps: CgMaps): MapUnitTable[] {
  return units.map((u) => unitTable(snap, u, vars, maps));
}

const rowsOf = (t: MapUnitTable): MappingRow[] => t.sections.flatMap((s) => s.rows);

/** 단위 줄 꼬리 셈(§3.4 ②) — 켠 줄 a · 끈 existing e · 켠 오류 x · 줄 수. */
export function unitCounts(t: MapUnitTable): { a: number; e: number; x: number; rows: number } {
  const rows = rowsOf(t);
  return { a: rows.filter((r) => r.pick.on).length, e: rows.filter((r) => !r.pick.on && r.status === 'existing').length, x: rows.filter(isMapError).length, rows: rows.length };
}

/** 요약 r · 오류 x(§3.4 ② — only = 셀 단위 id, 없으면 모두). */
export function mapSummary(tables: readonly MapUnitTable[], only?: ReadonlySet<string>): { r: number; x: number } {
  let r = 0, x = 0;
  for (const t of tables) {
    if (only && !only.has(t.unitId)) continue;
    const c = unitCounts(t);
    r += c.a;
    x += c.x;
  }
  return { r, x };
}

/** validatePlan 둘째 인자(§7.1) — 단위 id → 켠 오류 줄 수(0은 넣지 않음). */
export function mapIssues(tables: readonly MapUnitTable[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of tables) { const x = unitCounts(t).x; if (x) out[t.unitId] = x; }
  return out;
}

/** 조합 → match(VARIANT 속성 id → 값 id). 단일은 {}. */
export function comboMatch(u: CgGenUnit, combo: string): Record<string, string> {
  if (u.kind !== 'set') return {};
  const idx = combo.split('.').map(Number);
  const out: Record<string, string> = {};
  u.properties.forEach((p, k) => { const v = p.values[idx[k]]; if (v) out[p.id] = v.id; });
  return out;
}

/** match → 조합 열쇠(comboMatch의 거꾸로). 못 찾으면 null. */
export function comboOfMatch(u: CgGenUnit, match: Record<string, string>): string | null {
  if (u.kind !== 'set') return u.variants.selected[0] ?? '';
  const idx = u.properties.map((p) => p.values.findIndex((x) => x.id === match[p.id]));
  return idx.some((i) => i < 0) ? null : idx.join('.');
}

/** GenUnit.mappings — 켠 줄(§4.5). 오류 줄은 validate가 막으므로 여기서 거르지 않는다. */
export function mappingsOf(u: CgGenUnit, t: MapUnitTable): MappingRule[] {
  return rowsOf(t).filter((r) => r.pick.on && r.pick.variableId).map((r) => ({ id: r.key, match: comboMatch(u, r.combo), layerPath: r.layerPath, field: r.field, variableId: r.pick.variableId! }));
}

/* ---------- 화면 편집(§3.4 ③ 동작) — 새 maps를 돌려줌 ---------- */
/** 변수를 고름 — null = "고르지 않음"(끔). */
export function pickVar(maps: CgMaps, row: MappingRow, variableId: string | null): CgMaps {
  return { ...maps, [row.key]: variableId ? { on: true, variableId, origin: 'user' } : { on: false, variableId: null, origin: 'user' } };
}
/** 체크 바꾸기 — existing 줄에 고른 변수가 없으면 켜지 않음(blocked). */
export function toggleRow(maps: CgMaps, row: MappingRow): { maps: CgMaps; blocked: boolean } {
  if (row.pick.on) return { maps: { ...maps, [row.key]: { on: false, variableId: row.pick.variableId, origin: 'user' } }, blocked: false };
  if (row.pick.variableId) return { maps: { ...maps, [row.key]: { on: true, variableId: row.pick.variableId, origin: 'user' } }, blocked: false };
  if (row.existingVar || !row.candidates.length) return { maps, blocked: true };
  // H3 첫 후보를 다시 고름(suggested) — 자동 제안은 저장하지 않고 다시 계산하므로 결정을 지운다
  const next = { ...maps };
  delete next[row.key];
  return { maps: next, blocked: false };
}

/* ---------- 표시 ---------- */
/** 값 키 → 화면 글(숫자 그대로 · 색 #RRGGBB · 투명도 %). */
export function showKey(key: string): string {
  if (!key.startsWith('#')) return key;
  const [hex, a] = key.split('@');
  return a === undefined ? hex.toUpperCase() : `${hex.toUpperCase()} · ${Math.round(Number(a) * 100)}%`;
}
