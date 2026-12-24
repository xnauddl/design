/* ============================================================
   component/read.ts — 분석할 Frame(분석 컨테이너) 읽기(figma 의존 · 읽기만)
   docs/component-system/generator.md §3.1 ③ — CG_PEEK(가벼운 선택 읽기) · CG_ANALYZE(스냅샷).
   노드 · 플러그인 데이터 · 선택 · 뷰포트 어느 것도 바꾸지 않는다. 인스턴스 안으로 들어가지 않는다.
   ============================================================ */

import { iconKeyOf, type IconKeyNode } from './iconkey';
import { iconPaths } from './scan';
import { roundAlpha } from '../lib/tokens';
import { round2 } from '../lib/sameValue';
import { CG_LAYER_LIMIT, type CgPeekFrame, type CgPeekReason, type FrameSnapshot, type LayerPath, type PaintSummary, type SnapNode } from './model';

/** 분석 실패 사유 — UI가 i18n 키로 바꾼다(`cg.err.*`). */
export class CgReadError extends Error {
  constructor(public code: 'gone' | 'notFrame' | 'tooMany') {
    super(`cg.err.${code}`);
  }
}

type AnyNode = SceneNode & { children?: readonly SceneNode[] };

/** 루트 아래 탐색 대상 전체의 레이어 수(모든 깊이 · 인스턴스 자신은 세고 그 안쪽은 세지 않음 · 루트 자신은 세지 않음).
 *  limit개를 센 뒤 탐색 대상이 하나라도 더 남아 있으면 limit + 1번째는 읽지 않고 limit + 1을 돌려준다(§3.1 ③). */
export function countLayers(root: AnyNode, limit = CG_LAYER_LIMIT): number {
  let n = 0;
  const stack: SceneNode[] = [...(root.children ?? [])];
  while (stack.length) {
    if (n === limit) return limit + 1; // 남은 것이 있음 — 다음 레이어를 읽기 전에 멈춤
    const c = stack.pop()!;
    n++;
    if (c.type !== 'INSTANCE' && 'children' in c) stack.push(...(c as AnyNode).children!);
  }
  return n;
}

/** 지금 선택을 가볍게 읽는다(CG_PEEK). */
export function peekSelection(): { frame?: CgPeekFrame; reason?: CgPeekReason } {
  try {
    const sel = figma.currentPage.selection;
    if (!sel.length) return { reason: 'none' };
    if (sel.length > 1) return { reason: 'multi' };
    const node = sel[0] as AnyNode;
    if (node.type !== 'FRAME') return { reason: 'notFrame' };
    const layers = countLayers(node);
    if (layers > CG_LAYER_LIMIT) return { reason: 'tooMany' };
    return { frame: { id: node.id, name: node.name, w: Math.round(node.width), h: Math.round(node.height), layers } };
  } catch {
    return { reason: 'error' };
  }
}

const MIXED = (): symbol => figma.mixed;
const hex2 = (v: number): string => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');

function paintSummary(p: Paint): PaintSummary {
  const out: PaintSummary = {
    kind: p.type === 'SOLID' ? 'solid' : p.type === 'IMAGE' ? 'image' : p.type.startsWith('GRADIENT') ? 'gradient' : 'other',
    visible: p.visible !== false,
  };
  if (p.type === 'SOLID') {
    out.hex = `#${hex2(p.color.r)}${hex2(p.color.g)}${hex2(p.color.b)}`;
    out.alpha = roundAlpha(p.opacity);
  }
  const bv = (p as { boundVariables?: { color?: VariableAlias } }).boundVariables?.color;
  if (bv?.id) out.boundVar = bv.id;
  if (p.type === 'IMAGE' && p.imageHash) out.imageHash = p.imageHash; // B.159 §3.11 ①
  return out;
}
function paints(v: unknown): PaintSummary[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return (v as Paint[]).map(paintSummary);
}

/** boundVariables → 필드 → 변수 id(배열 필드는 처음 것). */
function boundOf(node: SceneNode): Record<string, string> {
  const out: Record<string, string> = {};
  const bv = (node as { boundVariables?: Record<string, unknown> }).boundVariables;
  if (!bv) return out;
  for (const [field, val] of Object.entries(bv)) {
    const first = Array.isArray(val) ? val.find((a) => a && (a as VariableAlias).id) : val;
    const id = (first as VariableAlias | undefined)?.id;
    if (typeof id === 'string') out[field] = id;
  }
  return out;
}

export async function snapNode(node: SceneNode, path: LayerPath, insideComponent: boolean): Promise<SnapNode> {
  const n = node as SceneNode & Record<string, unknown>;
  const s: SnapNode = {
    path,
    id: node.id,
    name: node.name,
    type: node.type,
    visible: node.visible !== false,
    size: { w: 'width' in node ? Math.round(node.width) : 0, h: 'height' in node ? Math.round(node.height) : 0 },
    bound: boundOf(node),
    insideInstance: false,
  };
  if ('width' in node) s.exact = { w: round2(node.width), h: round2(node.height) };
  if ('layoutSizingHorizontal' in node) {
    const l = node as SceneNode & { layoutSizingHorizontal: string; layoutSizingVertical: string };
    s.sizing = { h: String(l.layoutSizingHorizontal), v: String(l.layoutSizingVertical) };
  }
  { // B.159 §3.11 ⑦ — 오토 레이아웃이 아닌 부모 안(또는 ABSOLUTE)만 자리를 적는다
    const par = node.parent as (BaseNode & { layoutMode?: string }) | null;
    const abs = (node as { layoutPositioning?: string }).layoutPositioning === 'ABSOLUTE';
    if (path.length && 'x' in node && (abs || !par || !par.layoutMode || par.layoutMode === 'NONE')) s.pos = { x: Math.round(node.x), y: Math.round(node.y) };
  }
  if ('locked' in node && node.locked) s.locked = true;
  if (insideComponent) s.insideComponent = true;
  if ('layoutMode' in node && node.layoutMode && node.layoutMode !== 'NONE') {
    const f = node as FrameNode;
    s.autoLayout = {
      mode: f.layoutMode as 'HORIZONTAL' | 'VERTICAL' | 'GRID',
      padding: [f.paddingTop, f.paddingRight, f.paddingBottom, f.paddingLeft],
      gap: f.itemSpacing,
      ...(typeof f.counterAxisSpacing === 'number' ? { counterGap: f.counterAxisSpacing } : {}),
      align: `${f.primaryAxisAlignItems}/${f.counterAxisAlignItems}`,
      sizing: { h: String(f.layoutSizingHorizontal), v: String(f.layoutSizingVertical) },
    };
  }
  if ('topLeftRadius' in node) { // 모서리 넷이 있는 레이어만(RA-D3)
    const r = n.cornerRadius;
    if (r === MIXED()) s.radius = [Number(n.topLeftRadius) || 0, Number(n.topRightRadius) || 0, Number(n.bottomRightRadius) || 0, Number(n.bottomLeftRadius) || 0];
    else if (typeof r === 'number' && r) s.radius = r;
  }
  const fills = 'fills' in node ? paints(n.fills) : undefined;
  if (fills) s.fills = fills;
  const strokes = 'strokes' in node ? paints(n.strokes) : undefined;
  if (strokes?.length) s.strokes = strokes;
  if (typeof n.strokeWeight === 'number' && strokes?.length) s.strokeWeight = n.strokeWeight;
  if (node.type === 'TEXT') {
    const t = node as TextNode;
    const mixed = [t.fontSize, t.fontName, t.textStyleId, t.lineHeight, t.letterSpacing, t.fills].some((v) => v === MIXED());
    s.text = { characters: t.characters, mixed };
    if (typeof t.textStyleId === 'string' && t.textStyleId) s.text.styleId = t.textStyleId;
    if (typeof t.fontSize === 'number') s.text.fontSize = t.fontSize;
  }
  if (node.type === 'INSTANCE') {
    s.instance = { remote: false, inSet: false };
    try {
      const main = await (node as InstanceNode).getMainComponentAsync();
      if (main) {
        const inSet = main.parent?.type === 'COMPONENT_SET';
        s.instance = { mainKey: main.key, mainName: inSet ? main.parent!.name : main.name, mainId: main.id, remote: main.remote, inSet, ...(inSet ? { variantName: main.name } : {}) };
      }
    } catch {
      /* 메인을 못 읽음 — mainKey 없음(§3.1 "메인 이름") */
    }
  }
  return s;
}

/** 분석할 Frame 스냅샷(CG_ANALYZE) — 깊이 우선. 인스턴스 안쪽은 넣지 않는다. 상한을 넘으면 전체를 거절(부분 결과 없음). */
export async function readFrameSnapshot(nodeId: string): Promise<FrameSnapshot> {
  const root = (await figma.getNodeByIdAsync(nodeId)) as AnyNode | null;
  if (!root || root.removed) throw new CgReadError('gone');
  if (root.type !== 'FRAME') throw new CgReadError('notFrame');
  if (countLayers(root) > CG_LAYER_LIMIT) throw new CgReadError('tooMany');
  const nodes: SnapNode[] = [];
  const walk = async (node: SceneNode, path: LayerPath, inComp: boolean): Promise<void> => {
    let snap: SnapNode;
    try {
      if (path.length && node.removed) throw new Error('removed');
      snap = await snapNode(node, path, inComp);
    } catch {
      // 읽는 도중 사라지거나 읽지 못함 — 이 노드와 그 아래만 "바뀜"(§3.1 ⓖ · SCAN-015–017)
      if (!path.length) throw new CgReadError('gone');
      nodes.push({ path, id: '', name: '', type: 'UNKNOWN', visible: true, size: { w: 0, h: 0 }, bound: {}, insideInstance: false, changed: true, ...(inComp ? { insideComponent: true } : {}) });
      return;
    }
    nodes.push(snap);
    if (node.type === 'INSTANCE' || !('children' in node)) return;
    const kids = (node as AnyNode).children ?? [];
    const childIn = inComp || (path.length > 0 && (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET'));
    for (let i = 0; i < kids.length; i++) await walk(kids[i], [...path, i], childIn);
  };
  await walk(root, [], false);
  // B.138 §3.9 ⑭ — 적용한 원본(숨긴 FRAME · replacedBy가 살아 있는 노드)
  for (const sn of nodes) {
    if (!sn.path.length || !sn.id || sn.type !== 'FRAME' || sn.visible) continue;
    try {
      const live = await figma.getNodeByIdAsync(sn.id);
      const rb = live && !live.removed ? live.getPluginData('dsl.cg.replacedBy') : '';
      const inst = rb ? await figma.getNodeByIdAsync(rb) : null;
      if (inst && !inst.removed) sn.applied = true;
    } catch { /* 못 읽으면 보통 노드로 */ }
  }
  // B.138 §3.9 ② — 아이콘 노드에 열쇠(벡터 모양은 살아 있는 노드에서만 읽힘)
  for (const ip of iconPaths({ rootId: root.id, takenAt: 0, nodes, varNames: {} })) {
    const sn = nodes.find((x) => x.path.length === ip.length && x.path.every((v, i) => v === ip[i]));
    if (!sn?.id) continue;
    try {
      const live = await figma.getNodeByIdAsync(sn.id);
      if (live && !live.removed) sn.iconKey = iconKeyOf(live as unknown as IconKeyNode);
    } catch { /* 못 읽으면 열쇠 없음 — group.ts가 스냅샷으로 대신 계산 */ }
  }
  const varNames: Record<string, string> = {};
  const ids = new Set<string>();
  for (const n of nodes) for (const id of Object.values(n.bound)) ids.add(id);
  for (const id of ids) {
    try {
      const v = await figma.variables.getVariableByIdAsync(id);
      if (v) varNames[id] = v.name;
    } catch {
      /* 이름을 못 읽은 변수는 넣지 않는다 */
    }
  }
  return { rootId: root.id, takenAt: Date.now(), nodes, varNames, mapFields: 1 };
}
