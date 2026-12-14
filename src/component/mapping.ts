/* ============================================================
   component/mapping.ts — 변수 매핑 직전 검사 · 연결 · 확인(figma 의존)
   docs/component-system/generator.md §3.4 ⑥ · §5.1-1 · §5.1-8 · §6.3(B.109 — CG9-D4 · CG9-D5).
   - 원본 후보는 읽기만 한다. 연결은 이번 실행이 만든 새 Variant(Component)에만.
   - 변수는 만들거나 바꾸지 않는다(용도 더하기 · 새 Semantic 감싸기 없음).
   ============================================================ */

import type { VarInfo } from '../lib/sameValue';
import type { LayerPath } from './model';
import type { CgGenUnit } from './plan';
import { snapNode } from './read';
import { CORNERS, comboOfMatch, fieldsOf, statusOf, type MapField, type MappingRule } from './mapplan';

type AnyNode = SceneNode & { children?: readonly SceneNode[] };

function nodeAt(root: AnyNode, path: LayerPath): AnyNode | null {
  let n: AnyNode | null = root;
  for (const i of path) {
    n = ((n?.children ?? [])[i] as AnyNode) ?? null;
    if (!n) return null;
  }
  return n;
}
const alive = (n: BaseNode | null): n is BaseNode => !!n && !(n as { removed?: boolean }).removed;

/** 레이어의 그 필드 값 키(지금 노드에서 다시 읽음). 필드가 없으면 null(unsupported). */
async function liveKey(node: SceneNode, field: MapField): Promise<string | null> {
  const snap = await snapNode(node, [], false);
  return fieldsOf(snap).find((f) => f.field === field)?.key ?? null;
}

/**
 * 직전 검사(§3.4 ⑥) — 단위의 켠 줄마다 원본 후보를 다시 읽어 값 같음 · 용도 · 변수 있음 · 필드 있음을 본다.
 * 하나라도 어긋나면 false(그 단위와 기대는 조상은 보류 — 부르는 쪽).
 */
export async function mappingsStillFit(u: CgGenUnit, byId: ReadonlyMap<string, VarInfo>): Promise<boolean> {
  for (const r of u.mappings ?? []) {
    const combo = comboOfMatch(u, r.match);
    const mem = combo === null ? undefined : u.variants.members.find((m) => m.combo === combo);
    if (!mem) return false;
    const src = (await figma.getNodeByIdAsync(mem.nodeId).catch(() => null)) as AnyNode | null;
    const node = alive(src) ? nodeAt(src, r.layerPath) : null;
    if (!node) return false;
    let key: string | null;
    try { key = await liveKey(node, r.field); } catch { return false; }
    if (key === null) return false; // unsupported
    const st = statusOf({ field: r.field, nodeType: node.type, currentValue: key, pick: { on: true, variableId: r.variableId, origin: 'user' } }, byId);
    if (st !== 'ok') return false;
  }
  return true;
}

const idsOf = (v: unknown): string[] => (Array.isArray(v) ? v : v ? [v] : []).map((a) => (a as VariableAlias)?.id).filter((x): x is string => typeof x === 'string');

/** 붙인 뒤 확인(§6.1 · §6.3) — 그 필드가 그 변수에 붙었는가. */
function boundTo(node: SceneNode, field: MapField, id: string): boolean {
  const bv = ((node as { boundVariables?: Record<string, unknown> }).boundVariables ?? {}) as Record<string, unknown>;
  const all = (k: string): boolean => { const ids = idsOf(bv[k]); return ids.length > 0 && ids.every((x) => x === id); };
  if (field === 'radius') return CORNERS.every((c) => all(`${c}Radius`));
  if (field.startsWith('radius.')) return all(`${field.slice(7)}Radius`);
  if (field === 'strokeWeight') return all('strokeWeight') || ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'].every(all);
  if (field.startsWith('fill.') || field.startsWith('stroke.')) {
    const [kind, i] = field.split('.');
    const paints = (node as unknown as Record<string, unknown>)[kind === 'fill' ? 'fills' : 'strokes'];
    const p = Array.isArray(paints) ? (paints[Number(i)] as { boundVariables?: { color?: VariableAlias } } | undefined) : undefined;
    return p?.boundVariables?.color?.id === id;
  }
  return all(field);
}

async function bindOne(node: SceneNode, field: MapField, v: Variable): Promise<void> {
  const n = node as SceneNode & { setBoundVariable: (f: string, v: Variable) => void };
  if (field === 'radius') { for (const c of CORNERS) n.setBoundVariable(`${c}Radius`, v); return; }
  if (field.startsWith('radius.')) { n.setBoundVariable(`${field.slice(7)}Radius`, v); return; }
  if (field.startsWith('fill.') || field.startsWith('stroke.')) {
    const [kind, i] = field.split('.');
    const prop = kind === 'fill' ? 'fills' : 'strokes';
    const g = node as SceneNode & Record<'fills' | 'strokes', readonly Paint[]>;
    const list = [...(g[prop] as readonly Paint[])];
    const idx = Number(i);
    if (!list[idx] || list[idx].type !== 'SOLID') throw new Error('mapFail');
    list[idx] = figma.variables.setBoundVariableForPaint(list[idx] as SolidPaint, 'color', v);
    (g as unknown as Record<string, Paint[]>)[prop] = list; // 다른 칠은 그대로
    return;
  }
  if (field === 'fontSize') {
    const t = node as TextNode;
    if (t.fontName === figma.mixed) await Promise.all(t.getStyledTextSegments(['fontName']).map((s) => figma.loadFontAsync(s.fontName)));
    else await figma.loadFontAsync(t.fontName as FontName);
  }
  n.setBoundVariable(field, v);
}

/**
 * 순서 8(§5.1-8) — 단위의 Variant(조합 → 새 Component)마다 켠 줄을 경로로 찾아 연결하고 다시 읽어 확인한다.
 * 실패하면 Error('mapFail')(그 단위 실패 — 부르는 쪽이 그 단위 노드만 정리).
 */
export async function applyMappings(u: CgGenUnit, comps: ReadonlyMap<string, ComponentNode>, rules: readonly MappingRule[] = u.mappings ?? []): Promise<void> {
  for (const r of rules) {
    const combo = comboOfMatch(u, r.match);
    const comp = combo === null ? undefined : comps.get(combo);
    const node = comp ? nodeAt(comp as AnyNode, r.layerPath) : null;
    if (!node) throw new Error('mapFail');
    try {
      const v = await figma.variables.getVariableByIdAsync(r.variableId);
      if (!v) throw new Error('mapFail');
      const before = await liveKey(node, r.field);
      await bindOne(node, r.field, v);
      const after = await liveKey(node, r.field);
      if (before === null || before !== after || !boundTo(node, r.field, r.variableId)) throw new Error('mapFail');
    } catch {
      throw new Error('mapFail');
    }
  }
}
