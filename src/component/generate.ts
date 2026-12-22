/* ============================================================
   component/generate.ts — 7단계 생성 실행 · 취소 · 지우기 · 복구(figma 의존)
   docs/component-system/generator.md §3.3 ③–⑥ · §5.1 · §5.3(B.108 — CG8-D1–D6 · 1–9회차).
   - 원본 후보 · 분석 컨테이너는 읽기만 한다(GEN-003 · 025). 새 노드는 `Components` 페이지의 이번 실행 Section에만.
   - 만든 노드마다 pluginData `dsl.cg.genRun = runId`. 실행이 끝나면 Section에 `dsl.cg.genDone`.
   - 진행은 clientStorage `cg.gen/{파일}/{runId}`(CgGenRecord)에 단위마다 저장(GEN-031 · 032).
   - §5.1 순서 7(속성)은 B.110 — props.ts(새 Component에만). 순서 8(매핑)은 B.109 — mapping.ts(새 Variant에만).
   ============================================================ */

import type { FrameSnapshot, LayerPath } from './model';
import type { CgGenerationPlan, CgGenUnit } from './plan';
import { countLayers } from './read';
import {
  createGenStore, genResultSummary, runOrder, variantName,
  type CgGenMemberSig, type CgGenRecord, type CgGenUnitRec, type GenReason,
} from './genplan';
import type { CgKv } from './store';
import type { GenResLine } from './genplan';
import { applyMappings, mappingsStillFit } from './mapping';
import { applyProps, propsStillFit, setInstanceValues, slotKey, type PropMade } from './props';
import { GEN_ICON_KEY, iconCompName, iconKeyOf, type IconKeyNode } from './iconkey';
import { pathKey } from './scan';
import { readVarInfos } from '../lib/bind';
import type { VarInfo } from '../lib/sameValue';

/** 매핑 직전 검사용 변수 읽기 — 켠 매핑이 하나도 없으면 읽지 않음. */
async function varsFor(units: readonly CgGenUnit[]): Promise<ReadonlyMap<string, VarInfo>> {
  if (!units.some((u) => (u.mappings ?? []).length)) return new Map();
  return (await readVarInfos()).infoById;
}

export const GEN_RUN_KEY = 'dsl.cg.genRun';
export const GEN_DONE_KEY = 'dsl.cg.genDone';
/** B.121 — 복제본 · Component · Set의 단위 표시(꺼진 실행의 남은 조각 판정 — generator.md §5.3). */
export const GEN_UNIT_KEY = 'dsl.cg.genUnit';
export const COMPONENTS_PAGE = 'Components';
export { GEN_ICON_KEY };
/** 단위의 Icon 자리 경로 열쇠들. */
const slotPaths = (u: CgGenUnit): LayerPath[] => (u.iconSlots ?? []).map((sl) => sl.path);

type AnyNode = SceneNode & { children?: readonly SceneNode[] };
type Parent = BaseNode & ChildrenMixin;

export interface GenLine { name: string; reason: GenReason }
export type { GenResLine } from './genplan';
export interface GenIo {
  kv: CgKv;
  now: () => number;
  /** 다음 양보 지점(노드 하나 뒤 — GEN-035). */
  yieldNow: () => Promise<void>;
  /** 취소 요청이 왔는가. */
  cancelRequested: () => boolean;
  /** 취소로 멈춘 뒤 묻기 — true = 남기기 · false = 모두 되돌리기(GEN-037). */
  askKeep: () => Promise<boolean>;
  progress: (p: { runId: string; i: number; n: number; name: string }) => void;
}
export interface GenOutcome {
  runId: string;
  /** 'rolled' = 모두 되돌림(7단계 승인으로). */
  kind: 'result' | 'rolled';
  form: 'done' | 'partial' | 'failed';
  ok: number;
  /** 취소로 끝나지 않은 단위 수(B.114 CG14-D3). */
  cancel: number;
  fail: number;
  /** 결과 줄 — 실패 → 취소 → 성공(B.114). */
  lines: GenResLine[];
  /** 지울 노드가 하나라도 있는가 — 없으면 [이번 생성 지우기]를 두지 않음. */
  deletable: boolean;
  /** 되돌리기 · 지우기에서 남은 것(띠 — Q6 A). */
  left: GenLine[];
  /** B.112 G7 · CG12-D3 — 실행 전후 Variable 스냅샷이 다름(결과에 경고 줄만 · 기록에는 적지 않음). */
  varChanged?: true;
}

const pad2 = (n: number): string => String(n).padStart(2, '0');
export function sectionNameFor(t: number, existing: string[]): string {
  const d = new Date(t);
  const base = `Component Generator · ${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  if (!existing.includes(base)) return base;
  for (let i = 2; ; i++) if (!existing.includes(`${base} (${i})`)) return `${base} (${i})`; // LAYOUT-004
}

/** 경로(자식 번호 열)로 노드 찾기. */
function nodeAt(root: AnyNode, path: LayerPath): AnyNode | null {
  let n: AnyNode | null = root;
  for (const i of path) {
    const kids: readonly SceneNode[] = n?.children ?? [];
    n = (kids[i] as AnyNode) ?? null;
    if (!n) return null;
  }
  return n;
}
/** 복제본과 그 안의 dsl.cg.* 플러그인 데이터를 지운다(§5.1-4). */
function stripCgData(n: BaseNode): void {
  try { for (const k of n.getPluginDataKeys()) if (k.startsWith('dsl.cg.')) n.setPluginData(k, ''); } catch { /* 읽기 전용 */ }
  if ('children' in n) for (const c of (n as Parent).children) stripCgData(c);
}
const alive = (n: BaseNode | null): n is BaseNode => !!n && !(n as { removed?: boolean }).removed;

async function componentsPage(): Promise<{ page: PageNode; created: boolean }> {
  const found = figma.root.children.find((p) => p.name === COMPONENTS_PAGE);
  if (found) { try { await found.loadAsync(); } catch { /* 이미 불림 */ } return { page: found, created: false }; } // LAYOUT-001
  const page = figma.createPage(); // LAYOUT-002 — 실패하면 위로 던짐(LAYOUT-003)
  page.name = COMPONENTS_PAGE;
  return { page, created: true };
}

/* ---------- B.112 — 만든 뒤 확인(§12.2 ⑦ · CG12-D1–D3) ---------- */

/** G1 — 구조 서명: (경로, type) 열. 루트는 COMPONENT · 자식 단위 자리는 INSTANCE 한 줄(안쪽 세지 않음) · 다른 INSTANCE 안쪽은 내려가지 않음. */
function structSig(root: AnyNode, links: readonly LayerPath[]): string {
  const at = new Set(links.map((p) => p.join('.')));
  const out: string[] = [];
  const walk = (n: AnyNode, path: number[]): void => {
    const k = path.join('.');
    if (path.length && at.has(k)) { out.push(`${k}:INSTANCE`); return; }
    out.push(`${k}:${path.length ? n.type : 'COMPONENT'}`);
    if (n.type === 'INSTANCE') return;
    (n.children ?? []).forEach((c, i) => walk(c as AnyNode, [...path, i]));
  };
  walk(root, []);
  return out.join('|');
}

/** 키를 정렬한 JSON(boundVariables · valuesByMode 비교용). */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}
const r2 = (n: number): number => Math.round(n * 100) / 100;

/** G4 — 보호 서명(자기 값만): boundVariables · 크기 · 자식 수 · 보이기 · 잠금 · 회전. 노드가 없으면 null. */
async function guardSig(id: string): Promise<string | null> {
  const n = (await figma.getNodeByIdAsync(id).catch(() => null)) as (AnyNode & { boundVariables?: unknown; locked?: boolean; rotation?: number }) | null;
  if (!alive(n)) return null;
  return stable([n.boundVariables ?? {}, r2(n.width), r2(n.height), (n.children ?? []).length, n.visible, n.locked === true, r2(n.rotation ?? 0)]);
}

/** G7 — 로컬 Variable 스냅샷(컬렉션 · 모드 · 변수 이름 · 타입 · 용도 · 값). 읽지 못하면 null(비교 안 함). */
async function varSnapshot(): Promise<string | null> {
  try {
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const vars = await figma.variables.getLocalVariablesAsync();
    const c = cols.map((x) => [x.id, x.name, x.modes.map((m) => [m.modeId, m.name])]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    const v = vars.map((x) => [x.id, x.name, x.variableCollectionId, x.resolvedType, [...x.scopes].sort(), x.valuesByMode]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    return stable([c, v]);
  } catch {
    return null;
  }
}

/** G8 — 원본 후보 서명(이름 · 안쪽 레이어 수). */
async function memberSig(nodeId: string): Promise<CgGenMemberSig | null> {
  const live = (await figma.getNodeByIdAsync(nodeId).catch(() => null)) as AnyNode | null;
  if (!alive(live) || live.type !== 'FRAME') return null;
  return { nodeId, name: live.name, layers: countLayers(live) };
}
async function sigStillFits(s: CgGenMemberSig): Promise<boolean> {
  const live = (await figma.getNodeByIdAsync(s.nodeId).catch(() => null)) as AnyNode | null;
  if (!alive(live) || live.type !== 'FRAME' || live.name !== s.name) return false;
  return countLayers(live, s.layers + 1) === s.layers;
}

const overlaps = (a: SceneNode, b: SceneNode): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * 순서 9(§5.1-9 · §7.2 · §12.2 ⑦) — 단위 하나를 만든 뒤 확인. 어긋나면 Error('verify')(그 단위 실패 · 정리 — CG12-D2).
 * G1 Component 다시 읽기 · G2 기본 Variant 자리 + 수 · 이름 · G3 속성 이름 · 기본값 · G4 원본 보호 · G6-ⓐ 단위끼리 겹침.
 */
async function verifyUnit(a: {
  unit: CgGenUnit; top: SceneNode; comps: ReadonlyMap<string, ComponentNode>; base: ReadonlyMap<string, string>;
  made: ReadonlyMap<string, ReadonlyMap<string, ComponentNode>>; props: readonly PropMade[]; section: SectionNode;
  icons: ReadonlyMap<string, ComponentNode>;
  guard: ReadonlyMap<string, string | null>; guardIds: readonly string[]; doneTops: readonly SceneNode[];
}): Promise<void> {
  const { unit, top, comps } = a;
  const bad = (): never => { throw new Error('verify'); };
  // G1
  for (const [combo, c] of comps) {
    if (!alive(c) || c.type !== 'COMPONENT') bad();
    if (unit.kind === 'set' ? c.parent !== top : c.parent !== a.section) bad();
    const links = (unit.links ?? []).filter((x) => x.combo === combo);
    if (structSig(c as AnyNode, [...links.map((x) => x.path), ...slotPaths(unit)]) !== a.base.get(combo)) bad();
    // B.138 — Icon 자리 = INSTANCE · 메인 = 그 자리 Icon Component(자기 것 또는 기본값)
    for (const sl of unit.iconSlots ?? []) {
      const spot = nodeAt(c as AnyNode, sl.path);
      if (!spot || spot.type !== 'INSTANCE') bad();
      const main = await (spot as InstanceNode).getMainComponentAsync().catch(() => null);
      const ok = new Set(Object.values(sl.byCombo).map((k) => a.icons.get(k)?.id));
      if (!main || !ok.has(main.id)) bad();
    }
    for (const ln of links) {
      const spot = nodeAt(c as AnyNode, ln.path);
      if (!spot || spot.type !== 'INSTANCE') bad();
      const main = await (spot as InstanceNode).getMainComponentAsync().catch(() => null);
      if (!main || main.id !== a.made.get(ln.unit)?.get(ln.childCombo)?.id) bad();
    }
  }
  // G2 — 수 · 이름(VERIFY-002 · 003) · 왼쪽 위 = 기본
  if (unit.kind === 'set') {
    const set = top as ComponentSetNode;
    const names = set.children.map((c) => c.name);
    if (set.children.length !== unit.variants.selected.length || unit.variants.selected.some((c) => !names.includes(variantName(unit, c)))) bad();
    const first = [...set.children].sort((p, q) => p.y - q.y || p.x - q.x)[0];
    if (!first || first.name !== variantName(unit, unit.variants.defaultCombo)) bad();
  }
  // G3
  if (a.props.length) {
    const defs = (top as ComponentNode | ComponentSetNode).componentPropertyDefinitions;
    if (Object.values(defs).filter((d) => d.type !== 'VARIANT').length !== a.props.length) bad();
    for (const p of a.props) {
      const d = defs[p.id];
      if (!d || d.type !== p.kind || p.id.split('#')[0] !== p.name || d.defaultValue !== p.def) bad();
    }
  }
  // G4
  for (const id of a.guardIds) if (!a.guard.has(id) || (await guardSig(id)) !== a.guard.get(id)) bad();
  // G6-ⓐ
  for (const o of a.doneTops) if (alive(o) && o !== top && overlaps(top, o)) bad();
}

/** 원본 후보가 분석 때와 같은 구조인가(§5.1-1 · APPROVAL-023 — 이름 · FRAME · 안쪽 레이어 수). */
async function sameAsSnapshot(snap: FrameSnapshot, cand: LayerPath, nodeId: string): Promise<boolean> {
  const live = (await figma.getNodeByIdAsync(nodeId).catch(() => null)) as AnyNode | null;
  if (!alive(live) || live.type !== 'FRAME') return false;
  const key = cand.join('.');
  const me = snap.nodes.find((n) => n.path.join('.') === key);
  if (!me || me.name !== live.name) return false;
  const under = snap.nodes.filter((n) => n.path.length > cand.length && n.path.slice(0, cand.length).join('.') === key).length;
  return countLayers(live, under + 1) === under;
}

/** 실행 — 승인된 단위만 자식 먼저(GEN-011 · 012). resume이면 그 기록의 미완료 단위만(GEN-039). */
export async function runGeneration(
  args: { plan: CgGenerationPlan; names: Record<string, string>; snapshot: FrameSnapshot; fileName: string; resume?: CgGenRecord },
  io: GenIo,
): Promise<GenOutcome> {
  const store = createGenStore(io.kv, io.now);
  const { plan, names, snapshot, fileName } = args;
  const order = runOrder(plan);
  const byId = new Map(plan.units.map((u) => [u.id, u]));
  let rec: CgGenRecord;
  let section: SectionNode;
  let page: PageNode;
  if (args.resume) {
    rec = args.resume;
    const s = (await figma.getNodeByIdAsync(rec.sectionId).catch(() => null)) as SectionNode | null;
    if (!alive(s)) throw new Error('cg.err.genGone');
    section = s;
    page = s.parent as PageNode;
    // B.121 — 남은 조각 판정은 불러온 기록 그대로의 todo(대조 · 되돌리기 전 — §5.3 B.121-2)
    const loadedTodo = new Set(rec.units.filter((u) => u.state === 'todo').map((u) => u.unitId));
    // 기록과 실제 노드 대조 — done인데 노드가 없으면 보류(RECOVERY-007 · 010). 미완료의 남은 노드는 지우고 다시.
    for (const u of rec.units) {
      if (u.state === 'done') {
        const nodes = await Promise.all(u.nodeIds.map((id) => figma.getNodeByIdAsync(id).catch(() => null)));
        if (!nodes.length || nodes.some((n) => !alive(n))) { u.state = 'held'; u.error = 'unclear'; }
        continue;
      }
      if (u.state === 'held') continue;
      // B.121-4 — 노드마다 따로: 다른 runId는 목록에서 뺌 · 못 지우면 그 단위는 보류(다시 만들면 옛 id를 덮어 중복이 됨)
      const keep: string[] = [];
      let stuck = false;
      for (const id of [...u.nodeIds].reverse()) {
        const n = await figma.getNodeByIdAsync(id).catch(() => null);
        if (!alive(n)) { keep.unshift(id); continue; }
        if (n.getPluginData(GEN_RUN_KEY) !== rec.runId) continue;
        keep.unshift(id);
        try { (n as SceneNode).remove(); } catch { stuck = true; }
      }
      if (stuck) { u.nodeIds = keep; u.state = 'held'; u.error = 'unclear'; continue; }
      u.nodeIds = [];
      u.state = 'todo';
      delete u.error;
    }
    await sweepLeftovers(rec, section, loadedTodo); // B.121-4 — 다시 만들기 전 · 남긴 조각은 조용히 둠
    const left = rec.units.filter((u) => u.state === 'todo').map((u) => byId.get(u.unitId)).filter((u): u is CgGenUnit => !!u);
    // B.112 G8 — 원본 구조 직전 검사(기록의 sig · 없으면 옛 기록이라 건너뜀 · 사유 순서 changed > mapChanged > propChanged)
    const cbad = new Set<string>();
    for (const ur of rec.units) {
      if (ur.state !== 'todo' || !ur.sig) continue;
      for (const g of ur.sig) if (!(await sigStillFits(g))) { cbad.add(ur.unitId); break; }
    }
    // 매핑 직전 검사(§3.4 ⑥ — 남은 단위만 · 어긋나면 그 단위와 기대는 남은 조상도 보류)
    const vmap = await varsFor(left);
    const bad = new Set<string>();
    for (const u of left) if (!cbad.has(u.id) && (u.mappings ?? []).length && !(await mappingsStillFit(u, vmap))) bad.add(u.id);
    // 속성 직전 검사(§3.5 ⑥ — 매핑과 같은 범위 · 사유 순서 mapChanged > propChanged)
    const pbad = new Set<string>();
    for (const u of left) if (!cbad.has(u.id) && !bad.has(u.id) && (u.props ?? []).length && !(await propsStillFit(u))) pbad.add(u.id);
    const grow = (s: Set<string>): void => {
      let g = s.size > 0;
      while (g) { g = false; for (const u of left) if (!s.has(u.id) && (u.dependsOn ?? []).some((d) => s.has(d))) { s.add(u.id); g = true; } }
    };
    grow(cbad);
    grow(bad);
    grow(pbad);
    for (const u of rec.units) {
      if (u.state !== 'todo') continue;
      if (cbad.has(u.unitId)) { u.state = 'held'; u.error = 'changed'; } else if (bad.has(u.unitId)) { u.state = 'held'; u.error = 'mapChanged'; } else if (pbad.has(u.unitId)) { u.state = 'held'; u.error = 'propChanged'; }
    }
    rec.state = 'running';
  } else {
    // 직전 검사(§5.1-1) — 구조가 바뀐 단위와 그 조상(전이)은 보류(APPROVAL-023 · 5회차)
    const changed = new Set<string>();
    for (const u of order) {
      for (const m of u.variants.members) {
        if (!u.variants.selected.includes(m.combo)) continue;
        if (!(await sameAsSnapshot(snapshot, m.candidate, m.nodeId))) { changed.add(u.id); break; }
      }
    }
    // 매핑 직전 검사(§3.4 ⑥ · §5.1-1) — 구조가 같은 단위만
    const vmap = await varsFor(order);
    const mapBad = new Set<string>();
    for (const u of order) if (!changed.has(u.id) && (u.mappings ?? []).length && !(await mappingsStillFit(u, vmap))) mapBad.add(u.id);
    const close = (seed: Set<string>): Set<string> => {
      const out = new Set(seed);
      let grew = true;
      while (grew) { grew = false; for (const u of order) if (!out.has(u.id) && (u.dependsOn ?? []).some((d) => out.has(d))) { out.add(u.id); grew = true; } }
      return out;
    };
    // 속성 직전 검사(§3.5 ⑥) — 구조가 같은 단위만
    const propBad = new Set<string>();
    for (const u of order) if (!changed.has(u.id) && (u.props ?? []).length && !(await propsStillFit(u))) propBad.add(u.id);
    const heldChanged = close(changed);
    const heldMap = close(mapBad);
    const held = new Set([...heldChanged, ...heldMap, ...close(propBad)]);
    // 사유 순서 changed > mapChanged > propChanged(§3.5 ⑥)
    const reasonOf = (id: string): GenReason => (heldChanged.has(id) ? 'changed' : heldMap.has(id) ? 'mapChanged' : 'propChanged');
    // B.112 G8 — [이어서 하기]의 직전 검사용 원본 후보 서명(만들 단위만)
    const sigs = new Map<string, CgGenMemberSig[]>();
    for (const u of order) {
      if (held.has(u.id)) continue;
      const list: CgGenMemberSig[] = [];
      for (const m of u.variants.members) {
        if (!u.variants.selected.includes(m.combo)) continue;
        const g = await memberSig(m.nodeId);
        if (g) list.push(g);
      }
      sigs.set(u.id, list);
    }
    const pg = await componentsPage();
    page = pg.page;
    const startedAt = io.now();
    const runId = `r${startedAt.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    section = figma.createSection();
    page.appendChild(section);
    section.name = sectionNameFor(startedAt, page.children.filter((c) => c.type === 'SECTION' && c !== section).map((c) => c.name));
    const right = page.children.filter((c) => c !== section).reduce((mx, c) => Math.max(mx, c.x + c.width), 0);
    section.x = right > 0 ? right + 200 : 0;
    section.y = 0;
    section.setPluginData(GEN_RUN_KEY, runId);
    if (pg.created) page.setPluginData(GEN_RUN_KEY, runId);
    rec = {
      v: 1, runId, fileName, startedAt, savedAt: startedAt, state: 'running', sectionId: section.id, sectionName: section.name, pageCreated: pg.created, plan,
      units: order.map((u) => ({ unitId: u.id, name: names[u.id] ?? u.id, state: held.has(u.id) ? 'held' : 'todo', nodeIds: [], ...(held.has(u.id) ? { error: reasonOf(u.id) } : { sig: sigs.get(u.id) ?? [] }) })),
    };
  }
  const recOf = (id: string): CgGenUnitRec | undefined => rec.units.find((u) => u.unitId === id);
  // B.112 G4 · G7 기준 — 노드를 쓰기 전(새 실행은 Section · 페이지만 만든 뒤 · 원본은 아직 손대지 않음)
  const containerId = args.resume ? rec.plan.analysisVersion.split('@')[0] : snapshot.rootId;
  const guardIdsOf = (u: CgGenUnit): string[] => [...(containerId ? [containerId] : []), ...u.variants.members.filter((m) => u.variants.selected.includes(m.combo)).map((m) => m.nodeId)];
  const guard = new Map<string, string | null>();
  for (const ur of rec.units) {
    const u = ur.state === 'todo' ? byId.get(ur.unitId) : undefined;
    if (u) for (const id of guardIdsOf(u)) if (!guard.has(id)) guard.set(id, await guardSig(id));
  }
  const varsBefore = await varSnapshot();
  let saveOk = true;
  const save = async (): Promise<boolean> => { try { await store.save(rec); return true; } catch { saveOk = false; return false; } };
  if (!(await save())) {
    // 기록을 저장하지 못했으면 아무것도 만들지 않는다(GEN-032)
    const made = [section, ...(rec.pageCreated ? [page] : [])];
    for (const n of made) if (alive(n) && !('children' in n && (n as Parent).children.length)) n.remove();
    throw new Error('cg.err.genSave');
  }

  /** 단위별 만든 Component(조합 → 노드) — 부모 복제본의 자식 자리 교체에 쓴다. */
  const made = new Map<string, Map<string, ComponentNode>>();
  /** B.138 — 단위별 Icon Component(iconKey → 노드). */
  const madeIcons = new Map<string, Map<string, ComponentNode>>();
  // resume — 이미 만든 단위의 Component를 되찾는다
  for (const u of rec.units) {
    if (u.state !== 'done') continue;
    const unit = byId.get(u.unitId);
    if (!unit) continue;
    const m = new Map<string, ComponentNode>();
    const ic = new Map<string, ComponentNode>();
    for (const id of u.nodeIds) {
      const n = await figma.getNodeByIdAsync(id).catch(() => null);
      if (n?.type === 'COMPONENT' && n.getPluginData(GEN_ICON_KEY)) { ic.set(n.getPluginData(GEN_ICON_KEY), n); continue; }
      if (n?.type === 'COMPONENT_SET') for (const c of n.children) { const combo = unit.variants.members.find((x) => variantName(unit, x.combo) === c.name)?.combo; if (combo !== undefined && c.type === 'COMPONENT') m.set(combo, c); }
      if (n?.type === 'COMPONENT' && n.parent?.type !== 'COMPONENT_SET') m.set(unit.variants.selected[0] ?? '', n);
    }
    made.set(u.unitId, m);
    madeIcons.set(u.unitId, ic);
  }
  const iconNames = new Set(section.children.filter((c) => c.getPluginData(GEN_ICON_KEY)).map((c) => c.name));

  const todo = rec.units.filter((u) => u.state === 'todo');
  const n = todo.length;
  let doneCount = 0;
  let y = section.children.reduce((mx, c) => Math.max(mx, c.y + c.height), 0) + (section.children.length ? 80 : 40);
  let canceled = false;
  let half: CgGenUnitRec | null = null;

  const cancelPoint = (): boolean => { if (io.cancelRequested()) canceled = true; return canceled; };

  for (const ur of todo) {
    if (cancelPoint()) break;
    const unit = byId.get(ur.unitId)!;
    io.progress({ runId: rec.runId, i: doneCount + 1, n, name: ur.name });
    // 자식이 실패 · 보류면 부모도 못 만든다
    const badChild = (unit.dependsOn ?? []).some((d) => recOf(d)?.state !== 'done');
    if (badChild) { ur.state = 'failed'; ur.error = 'childFail'; doneCount++; if (!(await save())) break; continue; }
    half = ur;
    const comps = new Map<string, ComponentNode>();
    const base = new Map<string, string>(); // G1 기준 서명(조합 → 원본 후보에서 읽음)
    const icons = new Map<string, ComponentNode>();
    try {
      // B.138 §3.9 ⑤ — Icon Component 먼저(iconKey마다 하나 · 원본은 읽기만)
      if (unit.iconSlots?.length) {
        const sources = unit.swapMembers?.length
          ? unit.swapMembers.map((sm) => ({ nodeId: sm.nodeId, keyAt: (path: LayerPath) => sm.iconKeys[pathKey(path)] }))
          : unit.variants.members.filter((m) => unit.variants.selected.includes(m.combo)).map((m) => ({ nodeId: m.nodeId, keyAt: (path: LayerPath) => slotKey(unit, path, m.combo) }));
        for (const sl of unit.iconSlots) {
          for (const sc of sources) {
            const want = sc.keyAt(sl.path);
            if (!want || icons.has(want)) continue;
            const srcRoot = (await figma.getNodeByIdAsync(sc.nodeId).catch(() => null)) as AnyNode | null;
            const ic = alive(srcRoot) ? nodeAt(srcRoot, sl.path) : null;
            if (!ic || (ic.type !== 'FRAME' && ic.type !== 'GROUP') || iconKeyOf(ic as unknown as IconKeyNode) !== want) throw new Error('changed');
            const copy = ic.clone();
            section.appendChild(copy);
            ur.nodeIds.push(copy.id);
            stripCgData(copy);
            copy.setPluginData(GEN_RUN_KEY, rec.runId);
            copy.setPluginData(GEN_UNIT_KEY, unit.id);
            let comp: ComponentNode;
            try { comp = figma.createComponentFromNode(copy); } catch { throw new Error('childFail'); }
            ur.nodeIds[ur.nodeIds.length - 1] = comp.id;
            let nm = iconCompName(ic.name);
            for (let k = 2; iconNames.has(nm); k++) nm = `${iconCompName(ic.name)} ${k}`;
            iconNames.add(nm);
            comp.name = nm;
            comp.setPluginData(GEN_RUN_KEY, rec.runId);
            comp.setPluginData(GEN_UNIT_KEY, unit.id);
            comp.setPluginData(GEN_ICON_KEY, want);
            icons.set(want, comp);
          }
        }
      }
      const iconIds = [...icons.values()].map((c) => c.id);
      for (const mem of unit.variants.members) {
        if (!unit.variants.selected.includes(mem.combo)) continue;
        const src = (await figma.getNodeByIdAsync(mem.nodeId)) as FrameNode | null;
        if (!alive(src)) throw new Error('changed');
        base.set(mem.combo, structSig(src as AnyNode, [...(unit.links ?? []).filter((x) => x.combo === mem.combo).map((x) => x.path), ...slotPaths(unit)]));
        const clone = src.clone(); // 원본은 읽기만(GEN-003)
        section.appendChild(clone);
        ur.nodeIds.push(clone.id);
        stripCgData(clone);
        clone.setPluginData(GEN_RUN_KEY, rec.runId); // B.121-1 — 넣자마자 표시(꺼져도 남은 조각으로 찾음)
        clone.setPluginData(GEN_UNIT_KEY, unit.id);
        // 자식 자리 → 그 자식 Component의 Instance(GEN-024 — 작업용 복제본 안에서만)
        for (const ln of (unit.links ?? []).filter((x) => x.combo === mem.combo)) {
          const target = nodeAt(clone as AnyNode, ln.path);
          const main = made.get(ln.unit)?.get(ln.childCombo);
          if (!target || !main) throw new Error('childFail');
          const parent = target.parent as Parent & BaseNode;
          const idx = parent.children.indexOf(target as SceneNode);
          const inst = main.createInstance();
          parent.insertChild(idx, inst);
          inst.x = target.x;
          inst.y = target.y;
          inst.visible = target.visible; // 숨긴 자리는 숨긴 Instance로(GEN-026 · B.110 §3.5 ⑥)
          try { if (Math.round(inst.width) !== Math.round(target.width) || Math.round(inst.height) !== Math.round(target.height)) inst.resize(target.width, target.height); } catch { /* 크기 고정 불가 — 그대로 */ }
          // B.138 §3.9 ④-T · ⑤ — 지우기 전에 그 자리 글 · 아이콘을 Text · Swap 속성 값으로
          const childIcons = madeIcons.get(ln.unit) ?? new Map<string, ComponentNode>();
          if ((await setInstanceValues(inst, target as SceneNode, (k) => childIcons.get(k))) !== 'ok') throw new Error('childFail');
          target.remove();
        }
        // B.138 §3.9 ⑤ — Icon 자리 → 그 iconKey의 Icon Component Instance(같은 자리 · x · y · 보이기 · 크기 그대로)
        for (const sl of unit.iconSlots ?? []) {
          const target = nodeAt(clone as AnyNode, sl.path);
          const key = slotKey(unit, sl.path, mem.combo);
          const main = key ? icons.get(key) : undefined;
          if (!target || !main) throw new Error('childFail');
          const parent = target.parent as Parent & BaseNode;
          const idx = parent.children.indexOf(target as SceneNode);
          const inst = main.createInstance();
          parent.insertChild(idx, inst);
          inst.x = target.x;
          inst.y = target.y;
          inst.visible = target.visible;
          // B.138 D6 실기 — 원본 아이콘 크기 그대로(아이콘마다 크기가 다름 · 나중에 swap해도 이 크기 유지)
          try { if (Math.round(inst.width * 100) !== Math.round(target.width * 100) || Math.round(inst.height * 100) !== Math.round(target.height * 100)) inst.resize(target.width, target.height); } catch { /* 크기 고정 불가 — 검증이 잡음 */ }
          target.remove();
        }
        const comp = figma.createComponentFromNode(clone); // GEN-004 · 018
        ur.nodeIds[ur.nodeIds.length - 1] = comp.id;
        comp.name = unit.kind === 'set' ? variantName(unit, mem.combo) : src.name;
        comp.setPluginData(GEN_RUN_KEY, rec.runId);
        comp.setPluginData(GEN_UNIT_KEY, unit.id);
        comps.set(mem.combo, comp);
        await io.yieldNow();
        if (cancelPoint()) throw new Error('cancel');
      }
      let top: SceneNode;
      if (unit.kind === 'set') {
        // 기본 Variant를 왼쪽 위에(§5.2), 나머지는 찾은 순서로 가로(LAYOUT-007 · 008)
        const list = [...comps.entries()].sort((a, b) => (a[0] === unit.variants.defaultCombo ? -1 : b[0] === unit.variants.defaultCombo ? 1 : 0)).map(([, c]) => c);
        let x = 0;
        for (const c of list) { c.x = x; c.y = 0; x += c.width + 24; }
        const set = figma.combineAsVariants(list, section); // GEN-019 · 020 — 빠진 조합은 만들지 않음(GEN-021)
        set.name = ur.name;
        let sx = 24;
        for (const c of list) { c.x = sx; c.y = 24; sx += c.width + 24; }
        set.resizeWithoutConstraints(Math.max(1, sx), Math.max(1, Math.max(...list.map((c) => c.height)) + 48));
        set.setPluginData(GEN_RUN_KEY, rec.runId);
        set.setPluginData(GEN_UNIT_KEY, unit.id);
        ur.nodeIds = [...iconIds, ...list.map((c) => c.id), set.id];
        top = set;
      } else {
        top = [...comps.values()][0];
        ur.nodeIds = [...iconIds, top.id];
      }
      // 순서 7 — 속성(§5.1-7 · B.110): 새 Set · 단일 Component에만 · 붙인 뒤 값 불변 확인
      const propsMade = (unit.props ?? []).length ? await applyProps(unit, top as ComponentNode | ComponentSetNode, comps, icons) : [];
      // 순서 8 — 변수 매핑(§5.1-8 · B.109): 새 Variant에만 · 붙인 뒤 다시 읽어 확인
      if ((unit.mappings ?? []).length) await applyMappings(unit, comps);
      top.x = 40;
      top.y = y;
      y += top.height + 80;
      // B.138 §3.9 ⑤ — 아이콘 줄: 맨 위 노드 24px 아래 · 왼쪽 맞춤 · 가로 24px
      if (icons.size) {
        let ix = top.x;
        const iy = top.y + top.height + 24;
        for (const c of icons.values()) { c.x = ix; c.y = iy; ix += c.width + 24; }
        y = iy + Math.max(...[...icons.values()].map((c) => c.height)) + 80;
      }
      // 순서 9 — 만든 뒤 확인(B.112 §12.2 ⑦ — 수 · 이름도 여기서 · 어긋나면 verify)
      const doneTops: SceneNode[] = [];
      for (const d of rec.units) {
        if (d.state !== 'done' || !d.nodeIds.length) continue;
        const t = await figma.getNodeByIdAsync(d.nodeIds[d.nodeIds.length - 1]).catch(() => null);
        if (alive(t) && (t as SceneNode).parent === section) doneTops.push(t as SceneNode);
      }
      await verifyUnit({ unit, top, comps, base, made, props: propsMade, section, guard, guardIds: guardIdsOf(unit), doneTops, icons });
      made.set(unit.id, comps);
      madeIcons.set(unit.id, icons);
      ur.state = 'done';
      half = null;
      doneCount++;
      if (!(await save())) { ur.state = 'failed'; ur.error = 'save'; break; }
    } catch (e) {
      const code = e instanceof Error ? e.message : 'error';
      if (code === 'cancel') { canceled = true; break; }
      // 그 단위가 이번에 만들던 노드만 지운다(§5.3 6회차) — 지우지 못한 노드는 nodeIds에 남긴다
      const left: string[] = [];
      for (const id of [...ur.nodeIds].reverse()) {
        const nd = await figma.getNodeByIdAsync(id).catch(() => null);
        try { if (alive(nd)) (nd as SceneNode).remove(); } catch { left.push(id); }
      }
      ur.nodeIds = left;
      ur.state = 'failed';
      ur.error = code === 'changed' ? 'changed' : code === 'childFail' ? 'childFail' : code === 'mapFail' ? 'mapFail' : code === 'propFail' ? 'propFail' : code === 'verify' ? 'verify' : 'error';
      half = null;
      doneCount++;
      if (!(await save())) break;
    }
  }
  if (!saveOk) {
    // 기록 저장 실패 — 실행을 멈춘다(GEN-032 · §5.3)
    for (const u of rec.units) if (u.state === 'todo') { u.state = 'failed'; u.error = 'save'; }
  }

  if (canceled) {
    const keep = await io.askKeep();
    if (!keep) {
      const left = await removeRun(rec, page, section);
      if (left.length) { rec.state = 'canceled'; if (alive(section)) section.setPluginData(GEN_DONE_KEY, rec.runId); await save(); }
      else await store.remove(fileName, rec.runId).catch(() => undefined);
      return { runId: rec.runId, kind: 'rolled', form: 'failed', ok: 0, cancel: 0, fail: 0, lines: [], deletable: false, left };
    }
    if (half) { half.state = 'failed'; half.error = 'cancelHalf'; }
    for (const u of rec.units) if (u.state === 'todo') u.error = 'cancelNone';
  }
  const sum = genResultSummary(rec);
  rec.state = canceled ? 'canceled' : sum.form === 'done' ? 'done' : sum.form === 'partial' ? 'partial' : 'failed';
  const hasNodes = rec.units.some((u) => u.nodeIds.length > 0);
  if (!hasNodes) {
    // 만든 것이 없으면 빈 Section(과 이번에 만든 빈 페이지)을 지운다(6회차)
    if (alive(section) && !section.children.length) section.remove();
    if (rec.pageCreated && alive(page) && !page.children.length && figma.root.children.length > 1) page.remove();
  } else if (alive(section)) {
    // G6-ⓑ — Section 크기를 자식에 맞춤(위치는 그대로 · LAYOUT-027 · 028)
    if (section.children.length) {
      const w = Math.max(...section.children.map((c) => c.x + c.width)) + 40;
      const h = Math.max(...section.children.map((c) => c.y + c.height)) + 40;
      try { section.resizeWithoutConstraints(Math.max(1, w), Math.max(1, h)); } catch { /* 크기 못 맞춤 — 단위는 실패시키지 않음 */ }
    }
    section.setPluginData(GEN_DONE_KEY, rec.runId);
  }
  await save();
  // G7 — 실행 전후 Variable 스냅샷(다르면 경고 줄만 · CG12-D3)
  const varsAfter = varsBefore === null ? null : await varSnapshot();
  const varChanged = varsBefore !== null && varsAfter !== null && varsBefore !== varsAfter;
  return { runId: rec.runId, kind: 'result', form: sum.form, ok: sum.ok, cancel: sum.cancel, fail: sum.fail, lines: sum.lines, deletable: hasNodes, left: [], ...(varChanged ? { varChanged: true as const } : {}) };
}

/**
 * 이번 실행이 만든 노드를 거꾸로 지운다(ROLLBACK · [이번 생성 지우기] · 복구 [지우기]).
 * 부모 단위부터 지우므로 자식 Component의 Instance가 이번 실행 밖에 남아 있을 때만 그 Component를 남긴다(Q6 A — 사유 hasInstance).
 */
export async function removeRun(rec: CgGenRecord, page: PageNode | null, section: SectionNode | null): Promise<GenLine[]> {
  // B.121-5 — 남은 조각을 기록 노드보다 먼저(부모 조각 안의 자식 Instance가 자식 Component를 붙잡지 않게)
  const left: GenLine[] = section ? await sweepLeftovers(rec, section, new Set(rec.units.filter((u) => u.state === 'todo').map((u) => u.unitId))) : [];
  for (const u of [...rec.units].reverse()) {
    if (!u.nodeIds.length) continue;
    const nodes = (await Promise.all(u.nodeIds.map((id) => figma.getNodeByIdAsync(id).catch(() => null)))).filter(alive) as SceneNode[];
    const comps = nodes.filter((x): x is ComponentNode => x.type === 'COMPONENT');
    const own = new Set(nodes.map((x) => x.id));
    /** B.138 — 아이콘은 같은 단위 Variant(· ⑥ Component) 안의 Instance를 세지 않는다. */
    const inOwn = (i: BaseNode): boolean => { for (let p = i.parent; p; p = p.parent) if (own.has(p.id)) return true; return false; };
    let used = false;
    for (const c of comps) {
      const inst = await c.getInstancesAsync().catch(() => [] as InstanceNode[]);
      const icon = !!c.getPluginData(GEN_ICON_KEY);
      if (inst.some((i) => alive(i) && !(icon && inOwn(i)))) { used = true; break; }
    }
    if (used) { left.push({ name: u.name, reason: 'hasInstance' }); continue; }
    let failed = false;
    for (const nd of [...nodes].reverse()) {
      if (!alive(nd)) continue;
      if (nd.getPluginData(GEN_RUN_KEY) !== rec.runId) continue; // 이번 실행 표시가 없는 노드는 지우지 않음
      try { nd.remove(); } catch { failed = true; }
    }
    if (failed) left.push({ name: u.name, reason: 'deleteFail' });
    else u.nodeIds = [];
  }
  if (alive(section) && section.getPluginData(GEN_RUN_KEY) === rec.runId && !section.children.length) section.remove();
  if (rec.pageCreated && alive(page) && !page.children.length && page.getPluginData(GEN_RUN_KEY) === rec.runId && figma.root.children.length > 1) page.remove();
  return left;
}

/** Component(Set이면 그 안 Variant)에 살아 있는 Instance가 있는가. */
async function hasInstances(n: SceneNode): Promise<boolean> {
  const comps = n.type === 'COMPONENT' ? [n] : n.type === 'COMPONENT_SET' ? n.children.filter((c): c is ComponentNode => c.type === 'COMPONENT') : [];
  for (const c of comps) {
    const inst = await c.getInstancesAsync().catch(() => [] as InstanceNode[]);
    if (inst.some((i) => alive(i))) return true;
  }
  return false;
}

/**
 * B.121 — 꺼진 실행의 남은 조각(generator.md §5.3): Section 바로 아래 자식 중 이번 runId 표시 · 단위 표시가 todo 단위 ·
 * 기록 어느 nodeIds에도 없는 노드를 지운다. Instance가 있으면 남긴다. 남긴 · 못 지운 줄을 돌려준다(이름 = 단위 이름).
 */
async function sweepLeftovers(rec: CgGenRecord, section: SectionNode, todo: ReadonlySet<string>): Promise<GenLine[]> {
  const left: GenLine[] = [];
  if (!alive(section) || !todo.size) return left;
  const tracked = new Set(rec.units.flatMap((u) => u.nodeIds));
  const nameOf = new Map(rec.units.map((u) => [u.unitId, u.name]));
  // B.138 — 아이콘(GEN_ICON_KEY)은 맨 뒤에(같은 단위의 복제본 · Variant를 먼저 지운 뒤)
  const kids = [...section.children].sort((x, y) => Number(!!x.getPluginData(GEN_ICON_KEY)) - Number(!!y.getPluginData(GEN_ICON_KEY)));
  for (const c of kids) {
    if (!alive(c) || tracked.has(c.id) || c.getPluginData(GEN_RUN_KEY) !== rec.runId) continue;
    const unitId = c.getPluginData(GEN_UNIT_KEY);
    if (!unitId || !todo.has(unitId)) continue;
    const name = nameOf.get(unitId) ?? c.name;
    if (await hasInstances(c)) { left.push({ name, reason: 'hasInstance' }); continue; }
    try { c.remove(); } catch { left.push({ name, reason: 'deleteFail' }); }
  }
  return left;
}

/** [이번 생성 지우기] · 복구 [지우기] — 기록 기반. 다 지웠으면 기록도 지우고, 남으면 canceled + genDone(9회차). */
export async function clearRun(fileName: string, runId: string, kv: CgKv, now: () => number): Promise<GenLine[]> {
  const store = createGenStore(kv, now);
  const rec = await store.get(fileName, runId);
  if (!rec) throw new Error('cg.err.genGone');
  const section = (await figma.getNodeByIdAsync(rec.sectionId).catch(() => null)) as SectionNode | null;
  const page = alive(section) ? (section.parent as PageNode) : figma.root.children.find((p) => p.name === COMPONENTS_PAGE) ?? null;
  const left = await removeRun(rec, page, alive(section) ? section : null);
  if (!left.length) await store.remove(fileName, runId).catch(() => undefined);
  else {
    rec.state = 'canceled';
    if (alive(section)) section.setPluginData(GEN_DONE_KEY, rec.runId);
    await store.save(rec).catch(() => undefined);
  }
  return left;
}

export interface GenRecoveryRow { runId: string; sectionName: string; startedAt?: number; i?: number; m?: number; orphan: boolean }
/** 다시 열 때 — 끝나지 않은 실행(running) + 고아 결과(기록 없는 genRun Section — §3.3 ⑥). */
export async function scanRecovery(fileName: string, kv: CgKv, now: () => number): Promise<GenRecoveryRow[]> {
  const store = createGenStore(kv, now);
  await store.prune(fileName).catch(() => undefined);
  const recs = await store.list(fileName);
  const page = figma.root.children.find((p) => p.name === COMPONENTS_PAGE);
  const sections: SectionNode[] = [];
  if (page) {
    try { await page.loadAsync(); } catch { /* 이미 불림 */ }
    for (const c of page.children) if (c.type === 'SECTION' && c.getPluginData(GEN_RUN_KEY) && !c.getPluginData(GEN_DONE_KEY)) sections.push(c);
  }
  const rows: GenRecoveryRow[] = [];
  for (const s of sections) {
    const runId = s.getPluginData(GEN_RUN_KEY);
    const r = recs.find((x) => x.runId === runId);
    if (!r) { rows.push({ runId, sectionName: s.name, orphan: true }); continue; }
    // 같은 이름의 다른 파일에서 Section을 못 봐 failed로 바꾼 기록 — Section이 보이는 이 파일에서 되돌린다(RA-D7).
    if (r.state === 'failed' && r.lostSection) {
      r.state = 'running';
      delete r.lostSection;
      await store.save(r).catch(() => undefined);
    }
    if (r.state !== 'running') continue;
    const p = r.units.filter((u) => u.state !== 'held');
    rows.push({ runId, sectionName: s.name, startedAt: r.startedAt, i: r.units.filter((u) => u.state === 'done' || u.state === 'failed').length, m: p.length, orphan: false });
  }
  // 기록은 running인데 Section이 없으면 줄 없이 failed로(5회차)
  for (const r of recs) {
    if (r.state !== 'running' || sections.some((s) => s.getPluginData(GEN_RUN_KEY) === r.runId)) continue;
    const s = await figma.getNodeByIdAsync(r.sectionId).catch(() => null);
    if (alive(s)) continue; // 다른 페이지로 옮겨졌을 수 있음 — 건드리지 않음
    r.state = 'failed';
    r.lostSection = true; // 사용자가 끝낸 failed와 가른다(RA-D7)
    await store.save(r).catch(() => undefined);
  }
  return rows.sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0));
}

export type { CgGenUnit };
