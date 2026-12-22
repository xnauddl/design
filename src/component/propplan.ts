/* ============================================================
   component/propplan.ts — 6단계 속성 줄 계산(순수 · figma 의존 없음)
   docs/component-system/generator.md §3.5(B.110 — CG10-D1–CG10-D9) · §4.2 · §4.5 · §4.6.
   - 줄 = 단위의 만들 Variant 중 하나에서라도 그 종류 후보이고, 모든 만들 Variant의 같은 상대 경로에
     노드가 있으며 §3.1 ⓕ 제외 조건 · 자식 단위 자리 안쪽이 아닌 것(D6 · ④).
   - Variant마다 값이 다르면 잠금(D7) · 서식 섞임은 끔 + 경고(D9) · 나머지는 처음 켬(D2).
   - 자동 이름 = 레이어 이름 다듬기(`=` `,` 빼기 · 비면 종류 이름) + 켠 자동 이름끼리 표 순서로 순번(D8).
   - 저장된 결정(`CgPlan.props`)은 사용자 결정만 적는다 — 자동 값은 그릴 때마다 계산(④).
   ============================================================ */

import type { CgAnalysis, FrameSnapshot, LayerPath, SnapNode } from './model';
import type { CgGenUnit } from './plan';
import { iconPaths, isUnder, pathKey } from './scan';
import { iconCompName } from './iconkey';

export type PropKind = 'TEXT' | 'BOOLEAN' | 'INSTANCE_SWAP';
export const PROP_KINDS: readonly PropKind[] = ['TEXT', 'BOOLEAN', 'INSTANCE_SWAP'];

/** 한 줄의 결정(§4.6 `CgPlanPropsField`) — origin = 이름의 출처('user' = 사용자가 고친 이름). */
export interface PropPick { on: boolean; name: string; origin: 'suggested' | 'user' }
export type CgProps = Record<string, PropPick>;

/** GenUnit.props 한 줄(§4.5 `CgCompProp`). layerPath = 멤버 기준. */
export interface CgCompProp {
  kind: PropKind;
  key: string;
  name: string;
  layerPath: LayerPath;
  defaultText?: string;
  defaultOn?: boolean;
  mainKey?: string;
  origin: 'suggested' | 'user';
  /** B.138 §3.9 ④ — Icon 자리 Swap 줄(mainKey 없음 — 아직 만들지 않은 Icon Component). */
  iconSlot?: { path: LayerPath };
  /** B.138 §3.9 ④-T — 멤버마다 글이 다른 Text 줄(조합 → 분석 글). */
  perVariant?: true;
  textByCombo?: Record<string, string>;
}

export type PropState = 'ok' | 'differs' | 'mixed';
export type PropNameIssue = 'propName' | 'propBadChar' | 'propDup';

export interface PropRow {
  key: string;
  unitId: string;
  kind: PropKind;
  /** 멤버 기준 경로. */
  layerPath: LayerPath;
  /** 기본 Variant의 레이어 이름. */
  layerName: string;
  /** 가장 가까운 분석 후보(꼬리 "· {이름} 안") — 그 단위의 멤버면 null(단위 이름을 씀). */
  ownerPath: LayerPath | null;
  /** 기본값(기본 Variant 기준). */
  text?: string;
  visible?: boolean;
  mainKey?: string;
  mainName?: string;
  variantName?: string;
  remote?: boolean;
  /** B.138 §3.9 ④ — Icon 자리 줄(기본값 이름 = mainName "Icon / …"). */
  iconSlot?: { path: LayerPath };
  /** B.138 §3.9 ④-N — 자동 이름 바탕(순번 전). 레이어 이름이 글 내용 그대로면 Title · Body · Label. */
  baseName?: string;
  /** B.138 §3.9 ④-N — 기본 Variant 글자 크기(이름 순서). */
  fontSize?: number;
  /** B.138 §3.9 ④-T — 글이 멤버마다 다른 Text 줄(잠그지 않음). */
  perVariant?: true;
  textByCombo?: Record<string, string>;
  /** differs = Variant마다 다름(잠금 · D7) · mixed = 서식 섞임(끔 + 경고 · D9). */
  state: PropState;
  locked: boolean;
  on: boolean;
  name: string;
  /** 자동 이름(순번 포함 — 꺼진 줄은 순번 없음). */
  autoName: string;
  origin: 'suggested' | 'user';
  nameIssue?: PropNameIssue;
}
export interface PropUnitTable { unitId: string; rows: PropRow[] }

const BAD = /[=,]/;
const KIND_NAME: Record<PropKind, string> = { TEXT: 'Text', BOOLEAN: 'Boolean', INSTANCE_SWAP: 'Swap' };

/** 줄 열쇠(§3.5 ④) — 나누어 읽지 않는다. */
export const propRowKey = (unitId: string, kind: PropKind, layer: LayerPath): string => `${unitId}|${kind}|${pathKey(layer)}`;

/** 자동 이름 다듬기(D8) — `=` `,` 빼기 · 앞뒤 공백 떼기 · 비면 종류 이름. */
export function cleanPropName(layerName: string, kind: PropKind): string {
  const s = layerName.replace(/[=,]/g, '').replace(/\s+/g, ' ').trim();
  return s || KIND_NAME[kind];
}

/** B.138 §3.9 ④-N — 레이어 이름이 글 내용 그대로(Figma가 이름을 글로 따라 붙임)인가. 공백 차이는 무시. */
const squash = (x: string): string => x.replace(/\s+/g, ' ').trim();
export function contentNamed(layerName: string, text: string): boolean {
  const n = squash(layerName);
  return n !== '' && n === squash(text);
}
/** 자동 이름 바탕(순번 전). */
const baseOf = (r: Pick<PropRow, 'iconSlot' | 'baseName' | 'layerName' | 'kind'>): string => r.iconSlot ? 'Icon' : r.baseName ?? cleanPropName(r.layerName, r.kind);

const cmpPath = (a: LayerPath, b: LayerPath): number => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
};

/** 속성 후보 대상이 될 수 있는 노드(§3.1 ⓕ 제외 조건 — analyze.ts와 같음). */
function eligibleKeys(snap: FrameSnapshot): Set<string> {
  const icons = iconPaths(snap);
  const out = new Set<string>();
  for (const n of snap.nodes) {
    if (!n.path.length || n.insideInstance || n.insideComponent || n.changed) continue;
    if (n.type === 'COMPONENT' || n.type === 'COMPONENT_SET') continue;
    if (icons.some((r) => isUnder(n.path, r))) continue;
    out.add(pathKey(n.path));
  }
  return out;
}

interface Ctx { snap: FrameSnapshot; a: CgAnalysis; byKey: Map<string, SnapNode>; ok: Set<string> }
export function propContext(snap: FrameSnapshot, a: CgAnalysis): Ctx {
  return { snap, a, byKey: new Map(snap.nodes.map((n) => [pathKey(n.path), n])), ok: eligibleKeys(snap) };
}

/** 가장 가까운 분석 후보(엄격한 조상). */
function ownerOf(path: LayerPath, a: CgAnalysis): LayerPath | null {
  let best: LayerPath | null = null;
  for (const c of a.candidates) if (isUnder(path, c.path) && (!best || c.path.length > best.length)) best = c.path;
  return best;
}

const strictlyUnder = (p: LayerPath, root: LayerPath): boolean => p.length > root.length && root.every((x, i) => p[i] === x);

/** 단위 하나의 표(§3.5 ③ · ④). axisNames = 단위의 VARIANT 이름(순번 계산 · 겹침 검사에 씀). */
export function propTable(c: Ctx, u: CgGenUnit, props: CgProps): PropUnitTable {
  const mems = u.variants.members.filter((m) => u.variants.selected.includes(m.combo));
  const def = mems.find((m) => m.combo === u.variants.defaultCombo) ?? mems[0];
  if (!def) return { unitId: u.id, rows: [] };
  const memberKeys = new Set(mems.map((m) => pathKey(m.candidate)));
  // 후보(합집합) — 분석의 속성 후보 중 만들 멤버 아래(멤버 자신은 아님)
  const seeds: Record<PropKind, Map<string, LayerPath>> = { TEXT: new Map(), BOOLEAN: new Map(), INSTANCE_SWAP: new Map() };
  const add = (kind: PropKind, path: LayerPath): void => {
    for (const m of mems) if (strictlyUnder(path, m.candidate)) { const rel = path.slice(m.candidate.length); seeds[kind].set(pathKey(rel), rel); }
  };
  for (const x of c.a.props.texts) add('TEXT', x.path);
  for (const x of c.a.props.booleans) add('BOOLEAN', x.path);
  for (const x of c.a.props.swaps) add('INSTANCE_SWAP', x.path);

  const raw: Omit<PropRow, 'on' | 'name' | 'autoName' | 'origin' | 'nameIssue'>[] = [];
  for (const kind of PROP_KINDS) {
    const rels = [...seeds[kind].values()].sort(cmpPath);
    for (const rel of rels) {
      const nodes: SnapNode[] = [];
      let fine = true;
      for (const m of mems) {
        const abs = [...m.candidate, ...rel];
        const n = c.byKey.get(pathKey(abs));
        const skip = (u.links ?? []).filter((l) => l.combo === m.combo).some((l) => strictlyUnder(rel, l.path)); // 자식 단위 자리 안쪽(D6)
        if (!n || skip || !c.ok.has(pathKey(abs))) { fine = false; break; }
        if (kind === 'TEXT' && n.type !== 'TEXT') { fine = false; break; }
        if (kind === 'INSTANCE_SWAP' && (n.type !== 'INSTANCE' || !n.instance?.mainKey)) { fine = false; break; }
        nodes.push(n);
      }
      if (!fine || !nodes.length) continue;
      const d = nodes[mems.indexOf(def)];
      // ⑥ swap 단위 — 글 · 섞임은 묶음 멤버 전체로 본다(B.138 §3.9 ④-T)
      const others = kind === 'TEXT' ? (u.swapMembers ?? []).map((sm) => c.byKey.get(pathKey([...sm.candidate, ...rel]))).filter((n): n is SnapNode => !!n && n.type === 'TEXT') : [];
      const same = kind === 'TEXT' ? true // ④-T(CG38-D7) — 글이 달라도 잠그지 않음
        : kind === 'BOOLEAN' ? nodes.every((n) => n.visible === d.visible)
          : nodes.every((n) => n.instance?.mainKey === d.instance?.mainKey);
      const mixed = kind === 'TEXT' && [...nodes, ...others].some((n) => n.text?.mixed === true);
      const state: PropState = mixed ? 'mixed' : !same ? 'differs' : 'ok';
      const textDiffers = kind === 'TEXT' && [...nodes, ...others].some((n) => n.text?.characters !== d.text?.characters);
      const own = ownerOf([...def.candidate, ...rel], c.a);
      raw.push({
        key: propRowKey(u.id, kind, rel), unitId: u.id, kind, layerPath: rel, layerName: d.name,
        ownerPath: own && !memberKeys.has(pathKey(own)) ? own : null,
        ...(kind === 'TEXT' ? { text: d.text?.characters ?? '', ...(typeof d.text?.fontSize === 'number' ? { fontSize: d.text.fontSize } : {}) } : {}),
        ...(textDiffers ? { perVariant: true as const, textByCombo: Object.fromEntries(mems.map((m, i) => [m.combo, nodes[i].text?.characters ?? ''])) } : {}),
        ...(kind === 'BOOLEAN' ? { visible: d.visible } : {}),
        ...(kind === 'INSTANCE_SWAP' ? { mainKey: d.instance?.mainKey, mainName: d.instance?.mainName ?? d.name, ...(d.instance?.inSet && d.instance.variantName ? { variantName: d.instance.variantName } : {}), remote: d.instance?.remote === true } : {}),
        state, locked: state === 'differs',
      });
    }
  }
  // B.138 §3.9 ④ — Icon 자리 줄(Swap 부분 · 켬 · 상태 없음 · CG10-D7 예외)
  for (const sl of u.iconSlots ?? []) {
    const n = c.byKey.get(pathKey([...def.candidate, ...sl.path]));
    if (!n) continue;
    raw.push({
      key: propRowKey(u.id, 'INSTANCE_SWAP', sl.path), unitId: u.id, kind: 'INSTANCE_SWAP', layerPath: sl.path, layerName: n.name,
      ownerPath: null, mainName: iconCompName(n.name), iconSlot: { path: sl.path }, state: 'ok', locked: false,
    });
  }
  raw.sort((x, y) => PROP_KINDS.indexOf(x.kind) - PROP_KINDS.indexOf(y.kind) || cmpPath(x.layerPath, y.layerPath));
  // B.138 §3.9 ④-N(CG38-D9) — 이름을 바꾸지 않은 글(레이어 이름 = 글 내용)은 글자 크기 순 Title · Body(하나뿐이면 Label)
  const plain = raw.filter((r) => r.kind === 'TEXT' && contentNamed(r.layerName, r.text ?? ''));
  const bySize = [...plain].sort((x, y) => (y.fontSize ?? 0) - (x.fontSize ?? 0) || cmpPath(x.layerPath, y.layerPath));
  bySize.forEach((r, i) => { r.baseName = plain.length === 1 ? 'Label' : i === 0 ? 'Title' : 'Body'; });
  // B.139 §3.10 ⑦(2026-12-22 사용자 「Show Icon으로」) — Icon 자리를 보이고 숨기는 Boolean은 "Show Icon"(레이어 이름이 아이콘 이름이라 뜻을 알기 어려움)
  const slotKeys = new Set((u.iconSlots ?? []).map((sl) => pathKey(sl.path)));
  for (const r of raw) if (r.kind === 'BOOLEAN' && slotKeys.has(pathKey(r.layerPath))) r.baseName = 'Show Icon';
  // 결정 · 이름(D2 · D7 · D9 · D8)
  const axis = u.properties.map((p) => p.name.trim());
  const rows: PropRow[] = raw.map((r) => {
    const saved = props[r.key];
    const on = r.locked ? false : saved ? saved.on : r.state !== 'mixed';
    const base = baseOf(r); // B.138 §3.9 ④ — Icon 자리 줄 이름 "Icon" · ④-N 글 이름
    const user = saved?.origin === 'user';
    return { ...r, on, name: user ? saved!.name : base, autoName: base, origin: user ? 'user' : 'suggested' };
  });
  // 순번 — 켠 자동 이름끼리 표 순서(VARIANT 이름 · 켠 사용자 이름은 먼저 차지)
  const taken = new Set<string>([...axis, ...rows.filter((r) => r.on && r.origin === 'user').map((r) => r.name.trim())]);
  for (const r of rows) {
    if (!r.on || r.origin === 'user') continue;
    let nm = r.autoName;
    for (let k = 2; taken.has(nm); k++) nm = `${r.autoName} ${k}`;
    taken.add(nm);
    r.autoName = nm;
    r.name = nm;
  }
  // 이름 오류(켠 줄만 · VARIANT 이름 포함)
  const count = new Map<string, number>();
  for (const n of axis) count.set(n, (count.get(n) ?? 0) + 1);
  for (const r of rows) if (r.on) { const n = r.name.trim(); count.set(n, (count.get(n) ?? 0) + 1); }
  for (const r of rows) {
    if (!r.on) continue;
    const n = r.name.trim();
    if (!n) r.nameIssue = 'propName';
    else if (BAD.test(r.name)) r.nameIssue = 'propBadChar';
    else if ((count.get(n) ?? 0) > 1) r.nameIssue = 'propDup';
  }
  return { unitId: u.id, rows };
}

export function propTables(snap: FrameSnapshot, a: CgAnalysis, units: readonly CgGenUnit[], props: CgProps): PropUnitTable[] {
  const c = propContext(snap, a);
  return units.map((u) => propTable(c, u, props));
}

/** 단위 줄 꼬리 셈(§3.5 ②) — 켠 줄 종류별 · 켠 줄 이름 오류 · 줄 수. */
export function propCounts(t: PropUnitTable): { t: number; b: number; w: number; x: number; rows: number } {
  const on = t.rows.filter((r) => r.on);
  return { t: on.filter((r) => r.kind === 'TEXT').length, b: on.filter((r) => r.kind === 'BOOLEAN').length, w: on.filter((r) => r.kind === 'INSTANCE_SWAP').length, x: on.filter((r) => r.nameIssue).length, rows: t.rows.length };
}
/** 요약 p · 오류 x(only = 셀 단위 id, 없으면 모두). */
export function propSummary(tables: readonly PropUnitTable[], only?: ReadonlySet<string>): { p: number; x: number } {
  let p = 0, x = 0;
  for (const t of tables) {
    if (only && !only.has(t.unitId)) continue;
    const c = propCounts(t);
    p += c.t + c.b + c.w;
    x += c.x;
  }
  return { p, x };
}

/** GenUnit.props(§4.5 · §3.5 ⑤) — 잠기지 않고 켠 줄. 이름 오류는 validatePlan이 막는다. */
export function compPropsOf(t: PropUnitTable): CgCompProp[] {
  return t.rows.filter((r) => r.on && !r.locked).map((r) => ({
    kind: r.kind, key: r.key, name: r.name.trim(), layerPath: r.layerPath, origin: r.origin,
    ...(r.kind === 'TEXT' ? { defaultText: r.text ?? '' } : {}),
    ...(r.perVariant ? { perVariant: true as const, textByCombo: { ...r.textByCombo } } : {}),
    ...(r.kind === 'BOOLEAN' ? { defaultOn: r.visible === true } : {}),
    ...(r.kind === 'INSTANCE_SWAP' && !r.iconSlot ? { mainKey: r.mainKey } : {}),
    ...(r.iconSlot ? { iconSlot: { path: r.iconSlot.path } } : {}),
  }));
}

/* ---------- 화면 편집(§3.5 ③ 동작) — 새 props를 돌려줌 ---------- */
/** 결정이 처음 값과 같으면 지운다(사용자 결정만 적음 — ④). */
function settle(props: CgProps, r: PropRow, next: PropPick): CgProps {
  const out = { ...props };
  const defOn = r.state !== 'mixed';
  if (next.origin === 'suggested' && next.on === defOn) delete out[r.key];
  else out[r.key] = next;
  return out;
}
export function toggleProp(props: CgProps, r: PropRow): CgProps {
  if (r.locked) return props;
  return settle(props, r, { on: !r.on, name: r.name, origin: r.origin });
}
/** 이름 고치기 — 자동 이름과 같게 쓰면 자동으로 돌아감. */
export function renameProp(props: CgProps, r: PropRow, name: string): CgProps {
  if (r.locked) return props;
  const auto = name === r.autoName || name === baseOf(r);
  return settle(props, r, { on: r.on, name: auto ? r.autoName : name, origin: auto ? 'suggested' : 'user' });
}
