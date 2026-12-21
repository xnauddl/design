/* ============================================================
   arrangeIo.ts — Arrange variants 파일 읽기 · 쓰기(ia-v4 §4.12 — B.130).
   선택 → Set 하나로 풀기(②) · 정리(④ ⑤ ⑥ ⑦) · 되돌리기(⑥). 순수 계산은 arrange.ts.
   ============================================================ */
import {
  arrangePlan, avParseUndo, avSameIds, avSetOk, avUndoUsable,
  AV_HEAD_GAP, AV_HEAD_H, AV_KEY_LABELS, AV_KEY_SET, AV_KEY_UNDO, AV_LEFT_GAP, AV_LIMIT,
  type AvBlock, type AvPlan, type AvProp, type AvSetInfo, type AvUndoRec,
} from './arrange';

/** 정리 · 되돌리기 직전에 Set이 화면이 본 것과 달라짐(§4.12 ⑦ — ERROR code 'changed'). */
export class AvChanged extends Error { constructor() { super('changed'); } }

const alive = (n: BaseNode | null | undefined): n is BaseNode => !!n && !n.removed;
function pageOf(n: BaseNode): PageNode | null {
  let p: BaseNode | null = n;
  while (p && p.type !== 'PAGE') p = p.parent;
  return (p as PageNode | null) ?? null;
}

/** 선택 하나 → 그 Set(아니면 사유). */
async function setOfNode(n: SceneNode): Promise<ComponentSetNode | 'notSet' | 'remote'> {
  if (n.type === 'COMPONENT_SET') return n;
  if (n.type === 'COMPONENT') return n.parent?.type === 'COMPONENT_SET' ? (n.parent as ComponentSetNode) : 'notSet';
  if (n.type === 'INSTANCE') {
    const main = await n.getMainComponentAsync().catch(() => null);
    if (!main) return 'notSet';
    if (main.remote) return 'remote';
    return main.parent?.type === 'COMPONENT_SET' ? (main.parent as ComponentSetNode) : 'notSet';
  }
  return 'notSet';
}

/** Set 하나 검사 → 정보(아니면 사유). remote · otherPage · autoLayout · tooMany · setErrors 순. */
export async function inspectSet(set: ComponentSetNode): Promise<AvSetInfo | AvBlock> {
  if (set.remote) return 'remote';
  if (pageOf(set) !== figma.currentPage) return 'otherPage';
  if (set.layoutMode !== 'NONE') return 'autoLayout';
  if (set.children.length > AV_LIMIT) return 'tooMany';
  let props: AvProp[];
  try {
    props = Object.entries(set.componentPropertyDefinitions)
      .filter(([, d]) => d.type === 'VARIANT')
      .map(([name, d]) => ({ name, values: [...(d.variantOptions ?? [])] }));
  } catch {
    return 'setErrors'; // Figma "existing errors"
  }
  const kids = set.children.filter((c): c is ComponentNode => c.type === 'COMPONENT');
  if (kids.length !== set.children.length) return 'setErrors';
  const combo = (c: ComponentNode): Record<string, string> | null => { try { return c.variantProperties; } catch { return null; } };
  const raw = kids.map((c) => ({ id: c.id, combo: combo(c), w: c.width, h: c.height }));
  if (!avSetOk(props, raw)) return 'setErrors';
  let defaultId = '';
  try { defaultId = set.defaultVariant?.id ?? ''; } catch { defaultId = ''; }
  const variants = raw.map((v) => ({ id: v.id, combo: v.combo as Record<string, string>, w: Math.round(v.w), h: Math.round(v.h) }));
  const ids = variants.map((v) => v.id);
  const undo = avUndoUsable(avParseUndo(set.getPluginData(AV_KEY_UNDO)), ids);
  const info: AvSetInfo = { id: set.id, name: set.name, props, variants, defaultId, undo };
  const lf = await ourLabels(set);
  if (lf) info.labelsId = lf.id;
  return info;
}

/** 고른 것 읽기(AV_PEEK — §4.12 ②). */
export async function peekArrange(): Promise<{ set?: AvSetInfo; reason?: AvBlock }> {
  try {
    const sel = figma.currentPage.selection;
    if (!sel.length) return { reason: 'none' };
    let target: ComponentSetNode | null = null;
    for (const n of sel) {
      const s = await setOfNode(n);
      if (s === 'remote' || s === 'notSet') return { reason: sel.length > 1 ? 'multi' : s };
      if (target && target.id !== s.id) return { reason: 'multi' };
      target = s;
    }
    const r = await inspectSet(target!);
    return typeof r === 'string' ? { reason: r } : { set: r };
  } catch {
    return { reason: 'error' };
  }
}

async function liveSet(setId: string): Promise<ComponentSetNode> {
  const n = await figma.getNodeByIdAsync(setId).catch(() => null);
  if (!alive(n) || n.type !== 'COMPONENT_SET') throw new AvChanged();
  return n;
}

type LabelOut = 'made' | 'redrawn' | 'removed' | 'off' | 'skipFont' | 'skipParent';

async function loadLabelFont(): Promise<FontName | null> {
  for (const f of [{ family: 'Inter', style: 'Regular' }, { family: 'Roboto', style: 'Regular' }] as FontName[]) {
    try { await figma.loadFontAsync(f); return f; } catch { /* 다음 글꼴 */ }
  }
  return null;
}
const GRAY = { r: 0x8a / 255, g: 0x8a / 255, b: 0x8a / 255 };
const DARK = { r: 0x55 / 255, g: 0x55 / 255, b: 0x55 / 255 };

async function ourLabels(set: ComponentSetNode): Promise<FrameNode | null> {
  const lid = set.getPluginData(AV_KEY_LABELS);
  if (!lid) return null;
  const lf = await figma.getNodeByIdAsync(lid).catch(() => null);
  return alive(lf) && lf.type === 'FRAME' && lf.getPluginData(AV_KEY_SET) === set.id ? lf : null;
}

/** 라벨 Frame 그리기(§4.12 ⑤) — Set과 같은 부모 · 바로 아래 층 · 글자는 모두 Set 바깥. */
async function drawLabels(set: ComponentSetNode, plan: AvPlan): Promise<LabelOut> {
  const parent = set.parent as (BaseNode & ChildrenMixin) | null;
  if (!parent) return 'skipParent';
  if ('layoutMode' in parent && (parent as FrameNode).layoutMode !== 'NONE') return 'skipParent';
  const font = await loadLabelFont();
  if (!font) return 'skipFont';
  let frame = await ourLabels(set);
  const out: LabelOut = frame ? 'redrawn' : 'made';
  if (!frame) {
    frame = figma.createFrame();
    frame.setPluginData(AV_KEY_SET, set.id);
    set.setPluginData(AV_KEY_LABELS, frame.id);
  }
  for (const c of [...frame.children]) c.remove();
  frame.name = `${set.name} — labels`;
  frame.fills = [];
  frame.strokes = [];
  frame.clipsContent = false;
  const mk = (text: string, color: RGB): TextNode => {
    const t = figma.createText();
    t.fontName = font;
    t.fontSize = 12;
    t.characters = text;
    t.fills = [{ type: 'SOLID', color }];
    t.textAutoResize = 'WIDTH_AND_HEIGHT';
    frame!.appendChild(t);
    return t;
  };
  const heads = plan.colHeads.map((c) => ({ c, t: mk(c.text, GRAY) }));
  const rows = plan.rowLabels.map((r) => ({ r, t: mk(r.text, GRAY) }));
  const groups = plan.groupHeads.map((g) => ({ g, t: mk(g.text, DARK) }));
  const leftW = Math.ceil(Math.max(0, ...rows.map((x) => x.t.width), ...groups.map((x) => x.t.width)));
  const top = plan.colHeads.length ? AV_HEAD_GAP + AV_HEAD_H : 0;
  const left = leftW ? leftW + AV_LEFT_GAP : 0;
  // 글자 자리 — Frame 왼쪽 위 기준(Set 왼쪽 위 = (left, top))
  for (const { c, t } of heads) { t.x = left + c.x + (c.w - t.width) / 2; t.y = 0; }
  for (const { r, t } of rows) { t.x = leftW - t.width; t.y = top + r.y + (r.h - t.height) / 2; }
  for (const { g, t } of groups) { t.x = leftW - t.width; t.y = top + g.y; }
  // 부모 · 층 · 자리 · 크기(사용자가 옮겼어도 다시 맞춤)
  const idx = parent.children.indexOf(set);
  parent.insertChild(Math.max(0, idx), frame);
  frame.x = set.x - left;
  frame.y = set.y - top;
  frame.resizeWithoutConstraints(Math.max(1, left + plan.w), Math.max(1, top + plan.h));
  return out;
}

export interface AvRunResult { n: number; e: number; labels: LabelOut }

/** 정리(AV_ARRANGE — §4.12 ④–⑦). 바꾸기 전 Set이 화면이 본 것과 다르면 AvChanged(아무것도 바꾸지 않음). */
export async function runArrange(m: { setId: string; cols: string; rows: string | null; labels: boolean; sig: string[] }): Promise<AvRunResult> {
  const set = await liveSet(m.setId);
  const info = await inspectSet(set);
  if (typeof info === 'string' || !avSameIds(info.variants.map((v) => v.id), m.sig)) throw new AvChanged();
  if (!info.props.some((p) => p.name === m.cols) || (m.rows != null && !info.props.some((p) => p.name === m.rows))) throw new AvChanged();
  const plan = arrangePlan(info, m.cols, m.rows);
  const kids = set.children as ComponentNode[];
  // 이번 정리 직전 배치(중간 실패 되돌리기용 — AV-P15로 av:undo가 처음 배치일 수 있어 따로)
  const before: AvUndoRec = { v: 1, at: Date.now(), w: set.width, h: set.height, pos: Object.fromEntries(kids.map((c) => [c.id, [c.x, c.y] as [number, number]])) };
  // 처음 배치 지키기(AV-P15) — 쓸 수 있는 기록이 없을 때만 새로 적는다(적지 못하면 바꾸지 않고 실패)
  const wrote = !info.undo;
  if (wrote) set.setPluginData(AV_KEY_UNDO, JSON.stringify(before));
  try {
    for (const c of kids) { const p = plan.pos[c.id]; if (p) { c.x = p[0]; c.y = p[1]; } }
    set.resizeWithoutConstraints(Math.max(1, plan.w), Math.max(1, plan.h));
    let labels: LabelOut;
    if (m.labels) labels = await drawLabels(set, plan);
    else {
      const old = await ourLabels(set);
      if (old) { old.remove(); set.setPluginData(AV_KEY_LABELS, ''); labels = 'removed'; } else labels = 'off';
    }
    return { n: kids.length, e: plan.empty, labels };
  } catch (err) {
    // 중간 실패(AV-P12) — 이번 정리 직전으로 되돌린다. 되돌리기도 실패하면 기록을 남겨 [Undo arrange]가 보이게.
    try {
      for (const c of kids) { const p = before.pos[c.id]; if (p && !c.removed) { c.x = p[0]; c.y = p[1]; } }
      set.resizeWithoutConstraints(Math.max(1, before.w), Math.max(1, before.h));
      if (wrote) set.setPluginData(AV_KEY_UNDO, '');
    } catch { /* 기록 유지 */ }
    throw err;
  }
}

/** 되돌리기(AV_UNDO — §4.12 ⑥). 쓸 수 있는 기록이 없으면 AvChanged. */
export async function runUndo(m: { setId: string }): Promise<{ n: number }> {
  const set = await liveSet(m.setId);
  const kids = set.children.filter((c): c is ComponentNode => c.type === 'COMPONENT');
  const rec = avParseUndo(set.getPluginData(AV_KEY_UNDO));
  if (!rec || kids.length !== set.children.length || !avUndoUsable(rec, kids.map((c) => c.id))) throw new AvChanged();
  for (const c of kids) { const p = rec.pos[c.id]; c.x = p[0]; c.y = p[1]; }
  set.resizeWithoutConstraints(Math.max(1, rec.w), Math.max(1, rec.h));
  const lf = await ourLabels(set);
  if (lf) lf.remove();
  set.setPluginData(AV_KEY_LABELS, '');
  set.setPluginData(AV_KEY_UNDO, '');
  return { n: kids.length };
}
