/* ============================================================
   component/props.ts — 속성 직전 검사 · 만들기 · 참조 붙이기 · 확인(figma 의존)
   docs/component-system/generator.md §3.5 ⑥ · §5.1-1 · §5.1-7(B.110 — CG10-D3 · D5 · D7).
   - 원본 후보는 읽기만 한다. 속성은 이번 실행이 만든 새 Component(Set · 단일)에만.
   - 붙인 뒤 각 Variant의 글자 · 보이기 · 메인이 붙이기 전과 같은지 확인한다(같은 값만 켜므로 바뀌면 실패).
   ============================================================ */

import type { LayerPath } from './model';
import type { CgGenUnit } from './plan';
import type { CgCompProp } from './propplan';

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

/** 그 자리의 지금 값(글자 · 보이기 · 메인 key). 종류가 맞지 않으면 null. */
async function valueOf(node: AnyNode, p: CgCompProp): Promise<string | boolean | null> {
  if (p.kind === 'TEXT') return node.type === 'TEXT' ? (node as TextNode).characters : null;
  if (p.kind === 'BOOLEAN') return node.visible;
  if (node.type !== 'INSTANCE') return null;
  const main = await (node as InstanceNode).getMainComponentAsync().catch(() => null);
  return main?.key ?? null;
}
const expected = (p: CgCompProp): string | boolean | undefined => (p.kind === 'TEXT' ? p.defaultText : p.kind === 'BOOLEAN' ? p.defaultOn : p.mainKey);

/**
 * 직전 검사(§3.5 ⑥) — 승인 단위의 원본 후보(만들 멤버)마다 켠 속성 자리를 다시 읽어 종류 · 값이 분석과 같은지 본다.
 * 하나라도 어긋나면 false(그 단위와 기대는 조상은 보류 — 부르는 쪽).
 */
export async function propsStillFit(u: CgGenUnit): Promise<boolean> {
  for (const mem of u.variants.members) {
    if (!u.variants.selected.includes(mem.combo)) continue;
    const src = (await figma.getNodeByIdAsync(mem.nodeId).catch(() => null)) as AnyNode | null;
    if (!alive(src)) return false;
    for (const p of u.props ?? []) {
      const node = nodeAt(src, p.layerPath);
      if (!node) return false;
      if ((await valueOf(node, p)) !== expected(p)) return false;
    }
  }
  return true;
}

async function loadFonts(t: TextNode): Promise<void> {
  if (t.fontName === figma.mixed) await Promise.all(t.getRangeAllFontNames(0, t.characters.length).map((f) => figma.loadFontAsync(f)));
  else await figma.loadFontAsync(t.fontName as FontName);
}

const FIELD: Record<CgCompProp['kind'], 'characters' | 'visible' | 'mainComponent'> = { TEXT: 'characters', BOOLEAN: 'visible', INSTANCE_SWAP: 'mainComponent' };

/**
 * 순서 7(§5.1-7) — top(Set 또는 단일 Component)에 켠 속성을 만들고, 각 Variant(조합 → 새 Component)의 같은 경로 레이어에 참조를 붙인 뒤 확인한다.
 * 실패하면 Error('propFail')(그 단위 실패 — 부르는 쪽이 그 단위 노드만 정리).
 */
/** B.112 G3 — 붙인 속성(순서 9에서 이름 · 기본값 다시 읽기). */
export interface PropMade { id: string; name: string; kind: CgCompProp['kind']; def: string | boolean }

export async function applyProps(u: CgGenUnit, top: ComponentNode | ComponentSetNode, comps: ReadonlyMap<string, ComponentNode>): Promise<PropMade[]> {
  const list = u.props ?? [];
  const made: PropMade[] = [];
  if (!list.length) return made;
  try {
    const defComp = comps.get(u.variants.defaultCombo) ?? [...comps.values()][0];
    for (const p of list) {
      const targets: AnyNode[] = [];
      for (const c of comps.values()) {
        const n = nodeAt(c as AnyNode, p.layerPath);
        if (!n) throw new Error('propFail');
        targets.push(n);
      }
      const before = await Promise.all(targets.map((n) => valueOf(n, p)));
      if (before.some((v) => v === null || v !== expected(p))) throw new Error('propFail');
      let id: string;
      let defVal: string | boolean;
      if (p.kind === 'TEXT') id = top.addComponentProperty(p.name, 'TEXT', (defVal = p.defaultText ?? ''));
      else if (p.kind === 'BOOLEAN') id = top.addComponentProperty(p.name, 'BOOLEAN', (defVal = p.defaultOn === true));
      else {
        const inst = defComp ? nodeAt(defComp as AnyNode, p.layerPath) : null;
        const main = inst?.type === 'INSTANCE' ? await (inst as InstanceNode).getMainComponentAsync() : null;
        if (!main) throw new Error('propFail');
        const pref: InstanceSwapPreferredValue = main.parent?.type === 'COMPONENT_SET' ? { type: 'COMPONENT_SET', key: (main.parent as ComponentSetNode).key } : { type: 'COMPONENT', key: main.key };
        id = top.addComponentProperty(p.name, 'INSTANCE_SWAP', (defVal = main.id), { preferredValues: [pref] });
      }
      made.push({ id, name: p.name, kind: p.kind, def: defVal });
      const field = FIELD[p.kind];
      for (const n of targets) {
        if (p.kind === 'TEXT') await loadFonts(n as TextNode);
        n.componentPropertyReferences = { ...(n.componentPropertyReferences ?? {}), [field]: id };
      }
      // 확인(§7.2) — 정의 · 참조 · 값 불변
      const def = top.componentPropertyDefinitions[id];
      if (!def || def.type !== p.kind) throw new Error('propFail');
      const after = await Promise.all(targets.map((n) => valueOf(n, p)));
      if (targets.some((n, i) => n.componentPropertyReferences?.[field] !== id || after[i] !== before[i])) throw new Error('propFail');
    }
    return made;
  } catch {
    throw new Error('propFail');
  }
}
