/* ============================================================
   component/apply.ts — 8단계 적용: 대상 검사 · 적용 · [원본 되돌리기] · 끝나지 않은 적용(figma 의존)
   docs/component-system/generator.md §3.6 · §8(B.111 — CG-D4 · CG-R2 · CG-R3 · CG11-D1–D5).
   - 원본을 숨기는 것은 Instance 생성 · 검증 · 상호 기록이 모두 끝난 뒤뿐(§8.3).
   - 숨긴 뒤 실패: 원본 먼저 보이게 → 확인 → Instance 지움. 확인이 안 되면 Instance를 남긴다(복구 필요).
   - 파일 루트 `dsl.cg.journal`(진행 중 대상) + clientStorage `cg.apply/`(CgApplyRecord). 기록 저장 뒤에 journal을 지운다.
   ============================================================ */

import type { CgKv } from './store';
import { createGenStore, variantName, type CgGenRecord } from './genplan';
import type { CgGenUnit } from './plan';
import {
  applySummary, createApplyStore, dropJournal, parseJournal, putJournal, recoveryKind, revertTargets,
  type ApplyCheck, type ApplyExclude, type ApplyHint, type ApplyOption, type ApplyReason, type ApplyRecRow,
  type ApplySummary, type ApplyTargetRec, type CgApplyRecord, type JournalEntry, type JournalState,
} from './applyplan';
import { hintSig } from './applyplan';
import { GEN_ICON_KEY, iconKeyOf, type IconKeyNode } from './iconkey';
import { setInstanceValues } from './props';
import { syncVarLinks, sameVarLinks } from './applyvars';

export const JOURNAL_KEY = 'dsl.cg.journal';
export const ORIGINAL_KEY = 'dsl.cg.original';
export const REPLACED_KEY = 'dsl.cg.replacedBy';
export const APPLY_RUN_KEY = 'dsl.cg.run';

type AnyNode = SceneNode & { children?: readonly SceneNode[] };
const alive = (n: BaseNode | null | undefined): n is BaseNode => !!n && !(n as { removed?: boolean }).removed;
const get = async (id: string | null | undefined): Promise<AnyNode | null> => {
  if (!id) return null;
  const n = await figma.getNodeByIdAsync(id).catch(() => null);
  return alive(n) ? (n as AnyNode) : null;
};

/* ---------- 적용 기록(파일 루트) ---------- */
const readJournal = (): JournalEntry[] => parseJournal(figma.root.getPluginData(JOURNAL_KEY));
const writeJournal = (list: JournalEntry[]): void => figma.root.setPluginData(JOURNAL_KEY, list.length ? JSON.stringify(list) : '');
function journalSet(e: JournalEntry): void { writeJournal(putJournal(readJournal(), e)); }
function journalDrop(originalId: string): void { writeJournal(dropJournal(readJournal(), originalId)); }

/* ---------- 생성 실행의 Variant(§8.1 — 생성 기록으로 찾음) ---------- */
export interface RunVariant {
  unitId: string; combo: string; node: ComponentNode; label: string; isDefault: boolean; sourceId: string;
  /** B.138 §3.9 ⑥ — swap 단위의 묶음 멤버 전체(기본 포함 · own 판정 · 시드). */
  sourceIds?: string[];
  /** B.138 — 그 단위의 Icon Component(iconKey → 노드) · Icon 자리 경로. */
  icons?: ReadonlyMap<string, ComponentNode>;
  slots?: number[][];
  /** B.159 §3.11 ⑥ — swap 단위 멤버(sourceIds)의 루트 크기를 비교하지 않을 축. */
  sizeFree?: { w: boolean; h: boolean };
  /** B.159 §3.11 ⑥ — 글 크기 칸(받아들인 크기 차이) — 변수 비교에서 폭 · 높이 값을 보지 않음(swapMembers만). */
  sizeRels?: string[];
}
export async function runVariants(rec: CgGenRecord): Promise<RunVariant[]> {
  const out: RunVariant[] = [];
  const byId = new Map(rec.plan.units.map((u) => [u.id, u]));
  for (const ur of rec.units) {
    if (ur.state !== 'done') continue;
    const u = byId.get(ur.unitId);
    if (!u) continue;
    const nodes = (await Promise.all(ur.nodeIds.map((id) => get(id)))).filter(Boolean) as AnyNode[];
    const icons = new Map<string, ComponentNode>();
    for (const n of nodes) if (n.type === 'COMPONENT' && n.getPluginData(GEN_ICON_KEY)) icons.set(n.getPluginData(GEN_ICON_KEY), n as ComponentNode);
    const extra = u.iconSlots?.length ? { icons, slots: u.iconSlots.map((sl) => sl.path) } : {};
    if (u.kind === 'set') {
      const set = nodes.find((n) => n.type === 'COMPONENT_SET') as ComponentSetNode | undefined;
      if (!set) continue;
      for (const m of u.variants.members) {
        if (!u.variants.selected.includes(m.combo)) continue;
        const vn = variantName(u, m.combo);
        const c = set.children.find((x) => x.type === 'COMPONENT' && x.name === vn) as ComponentNode | undefined;
        if (c) out.push({ unitId: u.id, combo: m.combo, node: c, label: `${set.name} · ${vn}`, isDefault: m.combo === u.variants.defaultCombo, sourceId: m.nodeId, ...extra });
      }
    } else {
      const c = nodes.find((n) => n.type === 'COMPONENT' && !n.getPluginData(GEN_ICON_KEY)) as ComponentNode | undefined;
      const m = u.variants.members[0];
      if (c && m) out.push({ unitId: u.id, combo: m.combo, node: c, label: c.name, isDefault: true, sourceId: m.nodeId, ...(u.swapMembers?.length ? { sourceIds: u.swapMembers.map((s) => s.nodeId) } : {}), ...(u.sizeFree ? { sizeFree: u.sizeFree } : {}), ...(u.sizeRels?.length ? { sizeRels: u.sizeRels } : {}), ...extra });
    }
  }
  return out;
}
/** 묶음 힌트(ⓑ)를 생성 기록의 단위와 맞춰 본다 — 찾은 멤버가 같을 때만 씀(§8.1). */
function hintFits(u: CgGenUnit | undefined, h: ApplyHint): boolean {
  return !!u && u.kind === 'set' && u.variants.selected.includes(h.combo) && hintSig(u.variants.members) === h.sig;
}

/* ---------- 구조 지문(실제 노드 — §8.2) ---------- */
const kindOf = (t: string): string => (t === 'COMPONENT' || t === 'COMPONENT_SET' ? 'FRAME' : t);
/** 대상 t와 Variant v의 구조가 같은가 — 종류 · 자식 수 · 자식 순서 · 오토 레이아웃 방향. 루트 FRAME ↔ COMPONENT 같음, Variant 쪽 INSTANCE(자식 단위 자리)는 대상 FRAME과 같음. */
export function sameStructure(t: AnyNode, v: AnyNode, root = true): boolean {
  if (v.type === 'INSTANCE') return t.type === 'INSTANCE' || t.type === 'FRAME' || t.type === 'GROUP' || root; // GROUP = B.138 Icon 자리
  if (kindOf(t.type) !== kindOf(v.type)) return false;
  const lm = (n: AnyNode): string => ('layoutMode' in n ? String((n as FrameNode).layoutMode ?? 'NONE') : 'NONE');
  if (lm(t) !== lm(v)) return false;
  const a = t.children ?? [];
  const b = v.children ?? [];
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!sameStructure(a[i] as AnyNode, b[i] as AnyNode, false)) return false;
  return true;
}
function hasMissingFont(n: AnyNode): boolean {
  if (n.type === 'TEXT' && (n as TextNode).hasMissingFont) return true;
  return (n.children ?? []).some((c) => hasMissingFont(c as AnyNode));
}
const LAYOUT_PARENTS = new Set(['PAGE', 'FRAME', 'SECTION', 'GROUP']);

/** 대상 하나의 제외 사유(nested 빼고 — §8.2 순서). */
async function excludeOf(n: AnyNode | null, containerId: string | null, v: RunVariant | null): Promise<ApplyExclude | null> {
  if (!n) return 'gone';
  if (n.id === containerId) return 'container';
  if (n.getPluginData(ORIGINAL_KEY)) return 'applied';
  const rb = n.getPluginData(REPLACED_KEY);
  if (rb && (await get(rb))) return 'applied';
  if (n.type === 'INSTANCE') return 'isInstance';
  if (n.type === 'COMPONENT' || n.type === 'COMPONENT_SET') return 'inComponent';
  let hidden = n.visible === false;
  let lockedUp = (n as { locked?: boolean }).locked === true;
  for (let p = n.parent; p && p.type !== 'PAGE' && p.type !== 'DOCUMENT'; p = p.parent) {
    if (p.type === 'COMPONENT' || p.type === 'COMPONENT_SET') return 'inComponent';
    if (p.type === 'INSTANCE') return 'inInstance';
    if ((p as SceneNode).visible === false) hidden = true;
    if ((p as { locked?: boolean }).locked === true) lockedUp = true;
  }
  if (hidden) return 'hidden';
  if (lockedUp) return 'locked';
  if (!v) return 'noMatch';
  if (!sameStructure(n, v.node as AnyNode)) return 'structure';
  if (!n.parent || !LAYOUT_PARENTS.has(n.parent.type) || Math.round(('rotation' in n ? (n as FrameNode).rotation : 0) || 0) !== 0) return 'layout';
  if (hasMissingFont(n)) return 'values';
  // B.138 §3.9 ⑧ — Icon 자리 원본 아이콘에 맞는 Icon Component가 있어야 함
  for (const sp of v.slots ?? []) {
    let x: AnyNode | null = n;
    for (const i of sp) x = ((x?.children ?? [])[i] as AnyNode) ?? null;
    if (!x || (x.type !== 'FRAME' && x.type !== 'GROUP') || !v.icons?.has(iconKeyOf(x as unknown as IconKeyNode))) return 'iconMissing';
  }
  return null;
}
function ancestors(n: AnyNode | null): string[] {
  const out: string[] = [];
  for (let p = n?.parent; p && p.type !== 'PAGE' && p.type !== 'DOCUMENT'; p = p.parent) out.push(p.id);
  return out;
}
function optionsFor(n: AnyNode | null, vs: readonly RunVariant[]): ApplyOption[] {
  if (!n || !('children' in n)) return [];
  return vs.filter((v) => sameStructure(n, v.node as AnyNode)).map((v) => ({ unitId: v.unitId, combo: v.combo, label: v.label, isDefault: v.isDefault, own: v.sourceId === n.id || !!v.sourceIds?.includes(n.id) }));
}

export interface ApplyCtx { fileName: string; generationRunId: string; containerId: string | null; kv: CgKv; now: () => number }
async function loadRun(c: ApplyCtx): Promise<{ rec: CgGenRecord; vs: RunVariant[] }> {
  const rec = await createGenStore(c.kv, c.now).get(c.fileName, c.generationRunId);
  if (!rec) throw new Error('cg.err.genGone');
  return { rec, vs: await runVariants(rec) };
}
async function checkOne(c: ApplyCtx, vs: readonly RunVariant[], nodeId: string, pick: { unitId: string | null; combo: string | null }): Promise<ApplyCheck> {
  const n = await get(nodeId);
  const v = pick.unitId ? vs.find((x) => x.unitId === pick.unitId && x.combo === pick.combo) ?? null : null;
  return {
    nodeId, name: n?.name ?? '', anc: ancestors(n),
    unitId: v?.unitId ?? null, combo: v?.combo ?? null, label: v?.label ?? '',
    ex: await excludeOf(n, c.containerId, v),
    options: optionsFor(n, vs),
  };
}

/** 대상 검사(§3.6 ③ — 읽기만). seed = 생성 원본 줄을 앞에 만들어 넣음(CG11-D1). */
export async function checkTargets(c: ApplyCtx, targets: readonly { nodeId: string; unitId: string | null; combo: string | null }[], seed: boolean): Promise<{ seed: ApplyCheck[]; checks: ApplyCheck[] }> {
  const { vs } = await loadRun(c);
  const seeds: ApplyCheck[] = [];
  if (seed) for (const v of vs) for (const id of v.sourceIds ?? [v.sourceId]) seeds.push(await checkOne(c, vs, id, v)); // ⑥ = 멤버마다
  const checks: ApplyCheck[] = [];
  for (const t of targets) checks.push(await checkOne(c, vs, t.nodeId, t));
  return { seed: seeds, checks };
}

/** 지금 선택 읽기(§3.6 ⑤) — B는 자동 조합, D는 하나만(조합은 사용자). */
export async function pickTargets(c: ApplyCtx, one: boolean, hints: Readonly<Record<string, ApplyHint>>): Promise<{ error?: 'none' | 'notOne'; checks: ApplyCheck[] }> {
  const sel = figma.currentPage.selection;
  if (!sel.length) return { error: one ? 'notOne' : 'none', checks: [] };
  if (one && sel.length !== 1) return { error: 'notOne', checks: [] };
  const { rec, vs } = await loadRun(c);
  const byId = new Map(rec.plan.units.map((u) => [u.id, u]));
  const checks: ApplyCheck[] = [];
  for (const s of sel) {
    const n = s as AnyNode;
    const opts = optionsFor(n, vs);
    let pick: { unitId: string | null; combo: string | null } = { unitId: null, combo: null };
    if (!one) {
      const h = hints[n.id];
      const own = opts.find((o) => o.own);
      const hinted = h && hintFits(byId.get(h.unitId), h) ? opts.find((o) => o.unitId === h.unitId && o.combo === h.combo) : undefined;
      const first = opts[0]?.unitId;
      const auto = own ?? hinted ?? opts.find((o) => o.unitId === first && o.isDefault) ?? opts[0];
      if (auto) pick = auto;
    }
    checks.push(await checkOne(c, vs, n.id, pick));
  }
  return { checks };
}

/* ---------- 실행(§8.3) ---------- */
export interface ApplyIo {
  kv: CgKv;
  now: () => number;
  yieldNow: () => Promise<void>;
  cancelRequested: () => boolean;
  progress: (p: { i: number; n: number; name: string }) => void;
}
export interface ApplyOutcome extends ApplySummary { applyRunId: string }
/** 마지막 적용(이 세션) — [원본 되돌리기]가 쓴다(저장 실패 대상 포함 — §3.6 ⑧). */
let lastApply: CgApplyRecord | null = null;
export const lastApplyRecord = (): CgApplyRecord | null => lastApply;

const round = (x: number): number => Math.round(x);
type Box = { x: number; y: number; width: number; height: number } | null;
type Free = { w: boolean; h: boolean } | null | undefined;
/** 숨긴 뒤 자리 확인 — B.159 §3.11 ⑥: 참인 축은 크기와 자리를 함께 뺀다(폭이 바뀌면 정렬에 따라 x도 움직임). */
const sameBox = (a: Box, b: Box, free?: Free): boolean => !!a && !!b && (!!free?.w || (round(a.x) === round(b.x) && round(a.width) === round(b.width))) && (!!free?.h || (round(a.y) === round(b.y) && round(a.height) === round(b.height)));
const paintsKey = (n: AnyNode, k: 'fills' | 'strokes'): string => { try { const v = (n as unknown as Record<string, unknown>)[k]; return typeof v === 'symbol' ? 'mixed' : JSON.stringify(v ?? null); } catch { return ''; } };

/** 안쪽 Instance 메인 읽기(B.112 G5) — 못 읽으면 null. */
async function mainOf(n: AnyNode): Promise<ComponentNode | null> {
  if (n.type !== 'INSTANCE') return null;
  try { return await (n as InstanceNode).getMainComponentAsync(); } catch { return null; }
}
const mainSig = (m: ComponentNode | null): string | null => (m ? (m.key || m.id) : null);

/** 원본 → Instance 값 옮기기(덮어쓰기 — 보임 · 글자 · 칠 · 선). 같은 구조 순서로 짝지음.
 *  B.112 G5(CG12-D4): 루트가 아닌 자리에서 둘 다 INSTANCE이고 메인이 다르면 원본 메인으로 바꾼 뒤 값을 옮기고 자식을 다시 읽는다. */
/** B.138 — Icon 자리(Instance 메인이 Icon Component · 원본은 FRAME/GROUP 아이콘)인가. */
async function iconSpot(t: AnyNode, i: AnyNode): Promise<ComponentNode | null> {
  if (i.type !== 'INSTANCE' || (t.type !== 'FRAME' && t.type !== 'GROUP')) return null;
  const m = await mainOf(i);
  return m && m.getPluginData(GEN_ICON_KEY) ? m : null;
}
const TEXT_ALIGN = ['textAlignHorizontal', 'textAlignVertical'] as const;
export async function copyValues(t: AnyNode, i: AnyNode, root = true): Promise<void> {
  if (!root && (await iconSpot(t, i))) { if (i.visible !== t.visible) i.visible = t.visible; return; } // 안쪽은 건너뜀(swap이 먼저 맞춤) · 크기 · 자리는 Variant가 정함(B.138 ⑰ — Instance 안쪽 Instance의 resize는 Figma가 무시)
  if (!root && t.type === 'INSTANCE' && i.type === 'INSTANCE') {
    const tm = await mainOf(t);
    const im = await mainOf(i);
    if (tm && mainSig(tm) !== mainSig(im)) {
      try { (i as InstanceNode).swapComponent(tm); } catch { /* 검증이 다르다고 보아 kept */ }
    }
  }
  if (i.visible !== t.visible) i.visible = t.visible;
  if (t.type === 'TEXT' && i.type === 'TEXT') {
    const tt = t as TextNode; const it = i as TextNode;
    const align = TEXT_ALIGN.filter((k) => tt[k] !== it[k]); // B.159 §3.11 ⑥ — 글 정렬도 원본대로(실기 H4: 가운데 정렬 Component → 왼쪽 정렬 원본)
    if (tt.characters !== it.characters || align.length) {
      const fonts = it.characters.length ? it.getRangeAllFontNames(0, it.characters.length) : (it.fontName === figma.mixed ? [] : [it.fontName as FontName]);
      for (const f of fonts) await figma.loadFontAsync(f);
      if (tt.characters !== it.characters) it.characters = tt.characters;
      for (const k of align) { try { (it as unknown as Record<string, unknown>)[k] = tt[k]; } catch { /* 검증이 다르다고 보아 kept */ } }
    }
  }
  for (const k of ['fills', 'strokes'] as const) {
    if (!(k in t) || !(k in i)) continue;
    const tv = (t as unknown as Record<string, unknown>)[k];
    if (typeof tv === 'symbol') continue;
    if (paintsKey(t, k) !== paintsKey(i, k)) (i as unknown as Record<string, unknown>)[k] = tv;
  }
  const a = t.children ?? [];
  const b = i.children ?? [];
  for (let x = 0; x < Math.min(a.length, b.length); x++) await copyValues(a[x] as AnyNode, b[x] as AnyNode, false);
}
/** B.159 §3.11 ⑥ — Instance 루트 크기를 원본에 맞춘다: 다른 축만, FIXED 축은 그 축만 resize(먼저) → HUG · FILL 축은 sizing을 원본 값으로(실패하면 resize). */
export function fitRoot(made: InstanceNode, o: FrameNode): void {
  const key = { w: 'layoutSizingHorizontal', h: 'layoutSizingVertical' } as const;
  const sz = (ax: 'w' | 'h'): string | undefined => (o as unknown as Record<string, string | undefined>)[key[ax]];
  const diff = (ax: 'w' | 'h'): boolean => (ax === 'w' ? round(made.width) !== round(o.width) : round(made.height) !== round(o.height));
  const soft = (ax: 'w' | 'h'): boolean => sz(ax) === 'HUG' || sz(ax) === 'FILL';
  const fix = { w: diff('w') && !soft('w'), h: diff('h') && !soft('h') };
  const resize = (w: boolean, h: boolean): void => { if (w || h) { try { made.resize(w ? o.width : made.width, h ? o.height : made.height); } catch { /* 검증이 가린다 */ } } };
  resize(fix.w, fix.h);
  const again = { w: false, h: false };
  for (const ax of ['w', 'h'] as const) {
    if (!soft(ax)) continue;
    try { if ((made as unknown as Record<string, string>)[key[ax]] !== sz(ax)) (made as unknown as Record<string, string>)[key[ax]] = sz(ax)!; } catch { again[ax] = diff(ax); }
  }
  resize(again.w, again.h);
}
/** 검증(숨기기 전 — §8.3-4): 크기 · 오토 레이아웃 자식 설정 · 보이는 값 · 안쪽 Instance 메인(B.112 G5). 위치는 보지 않는다. */
export async function verifyBeforeHide(t: AnyNode, i: AnyNode, root = true, free?: Free): Promise<boolean> {
  if (root) {
    if ((!free?.w && round(t.width) !== round(i.width)) || (!free?.h && round(t.height) !== round(i.height))) return false; // B.159 §3.11 ⑥
    for (const k of ['layoutAlign', 'layoutGrow', 'layoutPositioning'] as const) {
      if (k in t && (t as unknown as Record<string, unknown>)[k] !== (i as unknown as Record<string, unknown>)[k]) return false;
    }
  }
  if (!root) { // B.138 — Icon 자리: 메인 = 원본 iconKey의 Icon Component면 같음(안쪽은 보지 않음)
    const im = await iconSpot(t, i);
    if (im) return t.visible === i.visible && im.getPluginData(GEN_ICON_KEY) === iconKeyOf(t as unknown as IconKeyNode)
      && round(t.width) === round(i.width) && round(t.height) === round(i.height); // B.138 D6 — 크기가 다르면 숨기지 않음
  }
  if (!root && t.type === 'INSTANCE' && i.type === 'INSTANCE') {
    const tm = mainSig(await mainOf(t));
    if (!tm || tm !== mainSig(await mainOf(i))) return false;
  }
  if (t.visible !== i.visible) return false;
  if (t.type === 'TEXT' && i.type === 'TEXT' && (t as TextNode).characters !== (i as TextNode).characters) return false;
  if (t.type === 'TEXT' && i.type === 'TEXT' && TEXT_ALIGN.some((k) => (t as TextNode)[k] !== (i as TextNode)[k])) return false; // B.159 §3.11 ⑥
  for (const k of ['fills', 'strokes'] as const) if (k in t && k in i && paintsKey(t, k) !== paintsKey(i, k)) return false;
  const a = t.children ?? [];
  const b = i.children ?? [];
  for (let x = 0; x < Math.min(a.length, b.length); x++) if (!(await verifyBeforeHide(a[x] as AnyNode, b[x] as AnyNode, false))) return false;
  return true;
}

/** 숨긴 뒤 실패 — 원본 먼저 보이게 · 확인 → Instance 지움 → replacedBy 지움. 확인이 안 되면 Instance를 남긴다(CG-R2). */
async function restoreAfterHide(orig: AnyNode, inst: AnyNode | null, originalVisible: boolean): Promise<boolean> {
  try { orig.visible = originalVisible; } catch { /* 아래 확인이 가린다 */ }
  const again = await get(orig.id);
  if (!again || again.visible !== originalVisible) return false;
  if (inst && alive(inst)) { try { inst.remove(); } catch { return false; } }
  try { orig.setPluginData(REPLACED_KEY, ''); } catch { /* 읽기 전용 */ }
  return true;
}

export async function runApply(c: ApplyCtx & { targets: { nodeId: string; unitId: string; combo: string; name: string }[] }, io: ApplyIo): Promise<ApplyOutcome> {
  const store = createApplyStore(io.kv, io.now);
  const applyRunId = `a${io.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  const rec: CgApplyRecord = {
    v: 1, applyRunId, generationRunId: c.generationRunId, fileName: c.fileName, startedAt: io.now(), savedAt: io.now(), state: 'running',
    targets: c.targets.map((t) => ({ originalId: t.nodeId, instanceId: null, name: t.name, state: 'todo', originalVisible: true })),
  };
  const { vs } = await loadRun(c);
  // 실행 전에 먼저 저장 — 실패하면 아무 대상도 시작하지 않는다(§8.4)
  try { await store.save(rec); } catch { throw new Error('cg.err.applySave'); }
  lastApply = rec;
  let stopped = false;
  for (let k = 0; k < c.targets.length; k++) {
    const t = c.targets[k];
    const tr = rec.targets[k];
    if (stopped || io.cancelRequested()) { tr.state = 'canceled'; tr.error = 'cancel'; continue; }
    io.progress({ i: k + 1, n: c.targets.length, name: t.name });
    const orig = await get(t.nodeId);
    const v = vs.find((x) => x.unitId === t.unitId && x.combo === t.combo) ?? null;
    // 직전 검사(§3.6 ⑥) — 그새 달라졌으면 실행하지 않음
    if (!orig || (await excludeOf(orig, c.containerId, v)) || !v) { tr.state = 'failed'; tr.error = 'changed'; continue; }
    tr.originalVisible = orig.visible;
    const before: Box = orig.absoluteBoundingBox ? { ...orig.absoluteBoundingBox } : null;
    const free: Free = v.sizeFree && v.sourceIds?.includes(orig.id) ? v.sizeFree : null; // B.159 §3.11 ⑥ — swap 멤버만(선택에서 넣은 대상은 엄격)
    const entry: JournalEntry = { runId: applyRunId, originalId: orig.id, instanceId: null, state: 'started', originalVisible: orig.visible, name: t.name, ...(free ? { sizeFree: free } : {}) };
    let inst: AnyNode | null = null;
    let hidden = false;
    try {
      journalSet(entry); // 1 적용 기록 시작
      // 2 Instance — 원본 다음 자리 · 바로 표시(사이에 await 없음)
      const parent = orig.parent as BaseNode & ChildrenMixin;
      const idx = parent.children.indexOf(orig as SceneNode);
      const made = v.node.createInstance();
      parent.insertChild(idx + 1, made);
      made.setPluginData(ORIGINAL_KEY, orig.id);
      made.setPluginData(APPLY_RUN_KEY, applyRunId);
      inst = made as AnyNode;
      tr.instanceId = made.id;
      journalSet({ ...entry, instanceId: made.id, state: 'placed' });
      const o = orig as FrameNode;
      for (const key of ['layoutAlign', 'layoutGrow', 'layoutPositioning', 'constraints'] as const) {
        try { if (key in o) (made as unknown as Record<string, unknown>)[key] = (o as unknown as Record<string, unknown>)[key]; } catch { /* 부모에 맞지 않음 */ }
      }
      made.x = o.x; made.y = o.y;
      fitRoot(made, o); // B.159 §3.11 ⑥ — FIXED 축만 resize · HUG · FILL 축은 sizing을 원본대로
      // 2-b B.138 §3.9 ⑧ — Icon swap · Text 속성 값 먼저(값 옮기기 전)
      if ((await setInstanceValues(made, orig as SceneNode, (k) => v.icons?.get(k))) !== 'ok') throw new Error('verify');
      // 3 값 옮기기
      await copyValues(orig, inst);
      await syncVarLinks(orig, inst); // B.136 §8.3-3 — 변수 연결 옮기기(값 옮기기가 모두 끝난 뒤)
      // 4 검증(숨기기 전)
      if (!(await verifyBeforeHide(orig, inst, true, free))) throw new Error('verify');
      const sizeOk = v.sizeRels && v.sourceIds?.includes(orig.id) ? new Set(v.sizeRels) : undefined; // B.159 §3.11 ⑥ — 글 크기 칸 폭 · 높이 값은 받아들인 차이
      if (!(await sameVarLinks(orig, inst, true, sizeOk))) throw new Error('verify'); // B.136 §8.3-4 — 연결 · 값
      // 5 상호 기록
      orig.setPluginData(REPLACED_KEY, made.id);
      journalSet({ ...entry, instanceId: made.id, state: 'linked' });
      // 6 원본 숨김 · 위치 확인
      orig.visible = false;
      hidden = true;
      journalSet({ ...entry, instanceId: made.id, state: 'hidden' });
      await io.yieldNow(); // 오토 레이아웃이 숨긴 원본을 흐름에서 뺀 뒤에 자리를 읽는다
      const o2 = await get(orig.id);
      const i2 = await get(made.id);
      if (!o2 || o2.visible !== false || !i2 || !sameBox(before, i2.absoluteBoundingBox, free)) throw new Error('verify');
      tr.state = 'done';
      try { await store.save(rec); } catch {
        // 기록 저장 실패 — 완료로 치지 않고 journal(hidden)을 남긴 채 멈춘다(§8.4)
        tr.state = 'failed'; tr.error = 'save'; tr.hiddenLeft = true;
        stopped = true;
        continue;
      }
      journalDrop(orig.id);
    } catch {
      if (!hidden) {
        // 숨기기 전 실패 — Instance만 지우고 원본은 그대로
        try { if (inst && alive(inst)) inst.remove(); } catch { /* 아래 복구 필요로 */ }
        try { orig.setPluginData(REPLACED_KEY, ''); } catch { /* 읽기 전용 */ }
        journalDrop(orig.id);
        tr.state = 'failed'; tr.error = 'kept'; tr.instanceId = null;
      } else if (await restoreAfterHide(orig, inst, entry.originalVisible)) {
        journalDrop(orig.id);
        tr.state = 'failed'; tr.error = 'restored'; tr.instanceId = null;
      } else {
        tr.state = 'restore'; tr.error = 'restore'; // 복구 필요 — Instance 남김 · journal 남김
      }
    }
    await io.yieldNow();
  }
  const sum = applySummary(rec.targets);
  rec.state = rec.targets.some((x) => x.state === 'canceled') ? 'canceled' : sum.form === 'done' ? 'done' : sum.form === 'partial' ? 'partial' : 'failed';
  await store.save(rec).catch(() => undefined);
  return { applyRunId, ...sum };
}

/* ---------- [원본 되돌리기](§8.5 · §3.6 ⑧) ---------- */
export type RevertReason = 'restore' | 'mismatch' | 'error' | 'saveOnly';
export interface RevertLine { name: string; reason: RevertReason }
export async function revertApply(applyRunId: string, kv: CgKv, now: () => number): Promise<{ left: RevertLine[]; summary: ApplySummary }> {
  const rec = lastApply;
  if (!rec || rec.applyRunId !== applyRunId) throw new Error('cg.err.applyGone');
  const store = createApplyStore(kv, now);
  const left: RevertLine[] = [];
  for (const tr of revertTargets(rec.targets)) {
    const orig = await get(tr.originalId);
    const inst = await get(tr.instanceId);
    if (!orig) { left.push({ name: tr.name, reason: 'error' }); continue; }
    const rb = orig.getPluginData(REPLACED_KEY);
    if (inst) {
      if ((rb && rb !== inst.id) || inst.getPluginData(ORIGINAL_KEY) !== orig.id) { left.push({ name: tr.name, reason: 'mismatch' }); continue; }
      if (!(await restoreAfterHide(orig, inst, tr.originalVisible))) { left.push({ name: tr.name, reason: 'restore' }); continue; }
    } else if (orig.visible !== tr.originalVisible) {
      // Instance 없이 원본이 숨겨져 있음 — 기록이 맞지 않음(지울 것도 없음)
      left.push({ name: tr.name, reason: 'mismatch' });
      continue;
    } else {
      try { orig.setPluginData(REPLACED_KEY, ''); } catch { /* 읽기 전용 */ } // 멱등 — 이미 되돌림
    }
    tr.state = 'reverted';
    tr.hiddenLeft = false;
    // ⑤ 기록 저장 먼저 → journal 지우기. 저장 실패면 journal을 남긴다(다시 열면 기록만 정리 — §8.4)
    try { await store.save(rec); journalDrop(orig.id); } catch { left.push({ name: tr.name, reason: 'saveOnly' }); }
  }
  return { left, summary: applySummary(rec.targets) };
}

/* ---------- 끝나지 않은 적용(§8.4 · §3.6 ⑨) ---------- */
/** 다시 열 때 — journal 대상 + 지금 페이지의 기록 없는 적용 Instance. 기록만 지울 줄은 여기서 지운다(노드는 바꾸지 않음). */
export async function scanApplyRecovery(fileName: string, kv: CgKv, now: () => number): Promise<ApplyRecRow[]> {
  await createApplyStore(kv, now).prune(fileName).catch(() => undefined);
  const rows: ApplyRecRow[] = [];
  let journal = readJournal();
  const seen = new Set<string>();
  for (const e of [...journal]) {
    const orig = await get(e.originalId);
    const inst = await get(e.instanceId);
    seen.add(e.originalId);
    if (inst) seen.add(inst.id);
    const k = recoveryKind({ journal: e.state, originalAlive: !!orig, originalVisible: orig?.visible !== false, instanceAlive: !!inst, mutual: !!orig && !!inst && orig.getPluginData(REPLACED_KEY) === inst.id });
    if (k === 'drop') {
      if (orig && orig.getPluginData(REPLACED_KEY) && !inst) { try { orig.setPluginData(REPLACED_KEY, ''); } catch { /* 읽기 전용 */ } }
      journal = dropJournal(journal, e.originalId);
      continue;
    }
    if (k !== 'none') rows.push({ originalId: e.originalId, instanceId: inst?.id ?? null, name: e.name, kind: k });
  }
  writeJournal(journal);
  // 기록 없는 적용 Instance(지금 페이지만 — §8.4)
  // B.121 — 키가 있는 INSTANCE만 찾는다(모든 노드를 함수로 훑지 않음 — 범위 · 결과는 같음)
  const found = figma.currentPage.findAllWithCriteria({ types: ['INSTANCE'], pluginData: { keys: [ORIGINAL_KEY] } }).filter((n) => !!n.getPluginData(ORIGINAL_KEY));
  for (const inst of found) {
    if (seen.has(inst.id)) continue;
    const orig = await get(inst.getPluginData(ORIGINAL_KEY));
    if (!orig) continue;
    const k = recoveryKind({ journal: null, originalAlive: true, originalVisible: orig.visible !== false, instanceAlive: true, mutual: orig.getPluginData(REPLACED_KEY) === inst.id });
    if (k === 'instOnly' || k === 'manual') rows.push({ originalId: orig.id, instanceId: inst.id, name: orig.name, kind: k });
  }
  return rows;
}
/** 줄 정리 — instOnly = 그 Instance만 지움(원본 그대로) · hiddenUnchecked = 다시 확인(맞으면 완료, 아니면 원본 먼저 복구). */
export async function fixApplyRow(row: { originalId: string; instanceId: string | null; kind: 'instOnly' | 'hiddenUnchecked' }): Promise<'done' | 'restore' | 'gone' | 'deleteFail'> {
  const orig = await get(row.originalId);
  const inst = await get(row.instanceId);
  const entry = readJournal().find((e) => e.originalId === row.originalId);
  if (!orig) { journalDrop(row.originalId); return 'gone'; }
  if (row.kind === 'instOnly') {
    // B.121 — 지우지 못하면 기록 · replacedBy는 그대로(§8.4) · 화면은 「지우지 못했어요」
    if (inst) { try { inst.remove(); } catch { return 'deleteFail'; } }
    if (orig.getPluginData(REPLACED_KEY) === row.instanceId) orig.setPluginData(REPLACED_KEY, '');
    journalDrop(row.originalId);
    return 'done';
  }
  // 다시 확인 — 원본 숨김 · 상호 기록 · 구조가 그대로면 완료
  const ok = !!inst && orig.visible === false && orig.getPluginData(REPLACED_KEY) === inst.id && inst.getPluginData(ORIGINAL_KEY) === orig.id
    && (!!entry?.sizeFree?.w || round(inst.width) === round(orig.width)) && (!!entry?.sizeFree?.h || round(inst.height) === round(orig.height)); // B.159 §3.11 ⑥
  if (ok) { journalDrop(row.originalId); return 'done'; }
  if (await restoreAfterHide(orig, inst, entry?.originalVisible ?? true)) { journalDrop(row.originalId); return 'done'; }
  return 'restore';
}

export type { ApplyCheck, ApplyHint, ApplyOption, ApplyRecRow, ApplyReason, ApplyTargetRec, JournalState };
