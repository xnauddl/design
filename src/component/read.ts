/* ============================================================
   component/read.ts — 기준 Frame 읽기(figma 의존 · 읽기만)
   docs/component-system/generator.md §3.1 ③ — CG_PEEK(가벼운 선택 읽기) · CG_ANALYZE(스냅샷).
   노드 · 플러그인 데이터 · 선택 · 뷰포트 어느 것도 바꾸지 않는다. 인스턴스 안으로 들어가지 않는다.
   ============================================================ */

import { CG_LAYER_LIMIT, type CgPeekFrame, type CgPeekReason, type FrameSnapshot, type LayerPath, type PaintSummary, type SnapNode } from './model';

/** 분석 실패 사유 — UI가 i18n 키로 바꾼다(`cg.err.*`). */
export class CgReadError extends Error {
  constructor(public code: 'gone' | 'notFrame' | 'tooMany') {
    super(`cg.err.${code}`);
  }
}

type AnyNode = SceneNode & { children?: readonly SceneNode[] };

/** 루트 아래 레이어 수(인스턴스 자신은 세고 그 안쪽은 세지 않음) — limit + 1에서 멈춘다. */
export function countLayers(root: AnyNode, limit = CG_LAYER_LIMIT): number {
  let n = 0;
  const stack: SceneNode[] = [...(root.children ?? [])];
  while (stack.length) {
    const c = stack.pop()!;
    n++;
    if (n > limit) return n;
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
  if (p.type === 'SOLID') out.hex = `#${hex2(p.color.r)}${hex2(p.color.g)}${hex2(p.color.b)}`;
  const bv = (p as { boundVariables?: { color?: VariableAlias } }).boundVariables?.color;
  if (bv?.id) out.boundVar = bv.id;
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

async function snapNode(node: SceneNode, path: LayerPath): Promise<SnapNode> {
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
  if ('cornerRadius' in node) {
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

/** 기준 Frame 스냅샷(CG_ANALYZE) — 깊이 우선. 인스턴스 안쪽은 넣지 않는다. */
export async function readFrameSnapshot(nodeId: string): Promise<FrameSnapshot> {
  const root = (await figma.getNodeByIdAsync(nodeId)) as AnyNode | null;
  if (!root || root.removed) throw new CgReadError('gone');
  if (root.type !== 'FRAME') throw new CgReadError('notFrame');
  if (countLayers(root) > CG_LAYER_LIMIT) throw new CgReadError('tooMany');
  const nodes: SnapNode[] = [];
  const walk = async (node: SceneNode, path: LayerPath): Promise<void> => {
    nodes.push(await snapNode(node, path));
    if (node.type === 'INSTANCE' || !('children' in node)) return;
    const kids = (node as AnyNode).children ?? [];
    for (let i = 0; i < kids.length; i++) await walk(kids[i], [...path, i]);
  };
  await walk(root, []);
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
  return { rootId: root.id, takenAt: Date.now(), nodes, varNames };
}
