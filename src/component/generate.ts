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
  type CgGenRecord, type CgGenUnitRec, type GenReason,
} from './genplan';
import type { CgKv } from './store';
import type { GenResLine } from './genplan';
import { applyMappings, mappingsStillFit } from './mapping';
import { applyProps, propsStillFit } from './props';
import { readVarInfos } from '../lib/bind';
import type { VarInfo } from '../lib/sameValue';

/** 매핑 직전 검사용 변수 읽기 — 켠 매핑이 하나도 없으면 읽지 않음. */
async function varsFor(units: readonly CgGenUnit[]): Promise<ReadonlyMap<string, VarInfo>> {
  if (!units.some((u) => (u.mappings ?? []).length)) return new Map();
  return (await readVarInfos()).infoById;
}

export const GEN_RUN_KEY = 'dsl.cg.genRun';
export const GEN_DONE_KEY = 'dsl.cg.genDone';
export const COMPONENTS_PAGE = 'Components';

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
    // 기록과 실제 노드 대조 — done인데 노드가 없으면 보류(RECOVERY-007 · 010). 미완료의 남은 노드는 지우고 다시.
    for (const u of rec.units) {
      if (u.state === 'done') {
        const nodes = await Promise.all(u.nodeIds.map((id) => figma.getNodeByIdAsync(id).catch(() => null)));
        if (!nodes.length || nodes.some((n) => !alive(n))) { u.state = 'held'; u.error = 'unclear'; }
        continue;
      }
      if (u.state === 'held') continue;
      for (const id of [...u.nodeIds].reverse()) { const n = await figma.getNodeByIdAsync(id).catch(() => null); if (alive(n) && 'remove' in n) (n as SceneNode).remove(); }
      u.nodeIds = [];
      u.state = 'todo';
      delete u.error;
    }
    // 매핑 직전 검사(§3.4 ⑥ — 남은 단위만 · 어긋나면 그 단위와 기대는 남은 조상도 보류)
    const left = rec.units.filter((u) => u.state === 'todo').map((u) => byId.get(u.unitId)).filter((u): u is CgGenUnit => !!u);
    const vmap = await varsFor(left);
    const bad = new Set<string>();
    for (const u of left) if ((u.mappings ?? []).length && !(await mappingsStillFit(u, vmap))) bad.add(u.id);
    // 속성 직전 검사(§3.5 ⑥ — 매핑과 같은 범위 · 사유 순서 mapChanged > propChanged)
    const pbad = new Set<string>();
    for (const u of left) if (!bad.has(u.id) && (u.props ?? []).length && !(await propsStillFit(u))) pbad.add(u.id);
    const grow = (s: Set<string>): void => {
      let g = s.size > 0;
      while (g) { g = false; for (const u of left) if (!s.has(u.id) && (u.dependsOn ?? []).some((d) => s.has(d))) { s.add(u.id); g = true; } }
    };
    grow(bad);
    grow(pbad);
    for (const u of rec.units) if (bad.has(u.unitId)) { u.state = 'held'; u.error = 'mapChanged'; } else if (pbad.has(u.unitId)) { u.state = 'held'; u.error = 'propChanged'; }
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
      units: order.map((u) => ({ unitId: u.id, name: names[u.id] ?? u.id, state: held.has(u.id) ? 'held' : 'todo', nodeIds: [], ...(held.has(u.id) ? { error: reasonOf(u.id) } : {}) })),
    };
  }
  const recOf = (id: string): CgGenUnitRec | undefined => rec.units.find((u) => u.unitId === id);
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
  // resume — 이미 만든 단위의 Component를 되찾는다
  for (const u of rec.units) {
    if (u.state !== 'done') continue;
    const unit = byId.get(u.unitId);
    if (!unit) continue;
    const m = new Map<string, ComponentNode>();
    for (const id of u.nodeIds) {
      const n = await figma.getNodeByIdAsync(id).catch(() => null);
      if (n?.type === 'COMPONENT_SET') for (const c of n.children) { const combo = unit.variants.members.find((x) => variantName(unit, x.combo) === c.name)?.combo; if (combo !== undefined && c.type === 'COMPONENT') m.set(combo, c); }
      if (n?.type === 'COMPONENT' && n.parent?.type !== 'COMPONENT_SET') m.set(unit.variants.selected[0] ?? '', n);
    }
    made.set(u.unitId, m);
  }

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
    try {
      for (const mem of unit.variants.members) {
        if (!unit.variants.selected.includes(mem.combo)) continue;
        const src = (await figma.getNodeByIdAsync(mem.nodeId)) as FrameNode | null;
        if (!alive(src)) throw new Error('changed');
        const clone = src.clone(); // 원본은 읽기만(GEN-003)
        section.appendChild(clone);
        ur.nodeIds.push(clone.id);
        stripCgData(clone);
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
          target.remove();
        }
        const comp = figma.createComponentFromNode(clone); // GEN-004 · 018
        ur.nodeIds[ur.nodeIds.length - 1] = comp.id;
        comp.name = unit.kind === 'set' ? variantName(unit, mem.combo) : src.name;
        comp.setPluginData(GEN_RUN_KEY, rec.runId);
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
        ur.nodeIds = [...list.map((c) => c.id), set.id];
        top = set;
        // 검증(§5.1-9 — B.108 범위: Variant 수 · 이름)
        const names2 = set.children.map((c) => c.name);
        if (set.children.length !== unit.variants.selected.length || unit.variants.selected.some((c) => !names2.includes(variantName(unit, c)))) throw new Error('error');
      } else {
        top = [...comps.values()][0];
        ur.nodeIds = [top.id];
      }
      // 순서 7 — 속성(§5.1-7 · B.110): 새 Set · 단일 Component에만 · 붙인 뒤 값 불변 확인
      if ((unit.props ?? []).length) await applyProps(unit, top as ComponentNode | ComponentSetNode, comps);
      // 순서 8 — 변수 매핑(§5.1-8 · B.109): 새 Variant에만 · 붙인 뒤 다시 읽어 확인
      if ((unit.mappings ?? []).length) await applyMappings(unit, comps);
      top.x = 40;
      top.y = y;
      y += top.height + 80;
      made.set(unit.id, comps);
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
      ur.error = code === 'changed' ? 'changed' : code === 'childFail' ? 'childFail' : code === 'mapFail' ? 'mapFail' : code === 'propFail' ? 'propFail' : 'error';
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
  } else if (alive(section)) section.setPluginData(GEN_DONE_KEY, rec.runId);
  await save();
  return { runId: rec.runId, kind: 'result', form: sum.form, ok: sum.ok, cancel: sum.cancel, fail: sum.fail, lines: sum.lines, deletable: hasNodes, left: [] };
}

/**
 * 이번 실행이 만든 노드를 거꾸로 지운다(ROLLBACK · [이번 생성 지우기] · 복구 [지우기]).
 * 부모 단위부터 지우므로 자식 Component의 Instance가 이번 실행 밖에 남아 있을 때만 그 Component를 남긴다(Q6 A — 사유 hasInstance).
 */
export async function removeRun(rec: CgGenRecord, page: PageNode | null, section: SectionNode | null): Promise<GenLine[]> {
  const left: GenLine[] = [];
  for (const u of [...rec.units].reverse()) {
    if (!u.nodeIds.length) continue;
    const nodes = (await Promise.all(u.nodeIds.map((id) => figma.getNodeByIdAsync(id).catch(() => null)))).filter(alive) as SceneNode[];
    const comps = nodes.filter((x): x is ComponentNode => x.type === 'COMPONENT');
    let used = false;
    for (const c of comps) {
      const inst = await c.getInstancesAsync().catch(() => [] as InstanceNode[]);
      if (inst.some((i) => alive(i))) { used = true; break; }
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
    await store.save(r).catch(() => undefined);
  }
  return rows.sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0));
}

export type { CgGenUnit };
