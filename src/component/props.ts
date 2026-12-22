/* ============================================================
   component/props.ts — 속성 직전 검사 · 만들기 · 참조 붙이기 · 확인(figma 의존)
   docs/component-system/generator.md §3.5 ⑥ · §5.1-1 · §5.1-7(B.110 — CG10-D3 · D5 · D7).
   - 원본 후보는 읽기만 한다. 속성은 이번 실행이 만든 새 Component(Set · 단일)에만.
   - 붙인 뒤 각 Variant의 글자 · 보이기 · 메인이 붙이기 전과 같은지 확인한다(같은 값만 켜므로 바뀌면 실패).
   ============================================================ */

import type { LayerPath } from './model';
import type { CgGenUnit } from './plan';
import type { CgCompProp } from './propplan';
import { iconKeyOf, type IconKeyNode } from './iconkey';
import { pathKey } from './scan';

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
      if (p.iconSlot) { // B.138 §3.9 ⑤ — 원본 자리가 아이콘이고 iconKey가 기록과 같음
        const want = slotKey(u, p.layerPath, mem.combo);
        if ((node.type !== 'FRAME' && node.type !== 'GROUP') || !want || iconKeyOf(node as unknown as IconKeyNode) !== want) return false;
        continue;
      }
      if (p.perVariant) { // ④-T — 멤버마다 그 조합의 분석 글
        if (node.type !== 'TEXT' || (node as TextNode).characters !== (p.textByCombo?.[mem.combo] ?? p.defaultText)) return false;
        continue;
      }
      if ((await valueOf(node, p)) !== expected(p)) return false;
    }
  }
  return true;
}

/** Icon 자리의 조합 → iconKey(⑥ 단위는 조합 ''). */
export function slotKey(u: CgGenUnit, path: LayerPath, combo: string): string | undefined {
  return u.iconSlots?.find((sl) => pathKey(sl.path) === pathKey(path))?.byCombo[combo];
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

export async function applyProps(u: CgGenUnit, top: ComponentNode | ComponentSetNode, comps: ReadonlyMap<string, ComponentNode>, icons: ReadonlyMap<string, ComponentNode> = new Map()): Promise<PropMade[]> {
  const list = u.props ?? [];
  const made: PropMade[] = [];
  if (!list.length) return made;
  try {
    const defComp = comps.get(u.variants.defaultCombo) ?? [...comps.values()][0];
    for (const p of list) {
      const targets: AnyNode[] = [];
      const combos: string[] = [];
      for (const [combo, c] of comps) {
        const n = nodeAt(c as AnyNode, p.layerPath);
        if (!n) throw new Error('propFail');
        targets.push(n);
        combos.push(combo);
      }
      const before = await Promise.all(targets.map((n) => valueOf(n, p)));
      // B.138 — Icon 자리 · ④-T 줄은 붙이기 전 "모든 Variant 값 같음" 검사를 하지 않는다(종류만)
      const loose = !!p.iconSlot || !!p.perVariant;
      if (before.some((v) => v === null || (!loose && v !== expected(p)))) throw new Error('propFail');
      let id: string;
      let defVal: string | boolean;
      const defCombo = u.variants.defaultCombo;
      /** 붙인 뒤 받아들일 값(조합마다) — 보통 줄은 붙이기 전 값 그대로. */
      let okAfter: (i: number, v: string | boolean | null) => boolean = (i, v) => v === before[i];
      if (p.kind === 'TEXT') {
        id = top.addComponentProperty(p.name, 'TEXT', (defVal = p.defaultText ?? ''));
        if (p.perVariant) okAfter = (i, v) => (combos[i] === defCombo ? v === p.defaultText : v === p.defaultText || v === before[i]);
      } else if (p.kind === 'BOOLEAN') id = top.addComponentProperty(p.name, 'BOOLEAN', (defVal = p.defaultOn === true));
      else if (p.iconSlot) { // B.138 §3.9 ⑤ — 기본값 = 기본 멤버의 Icon Component · preferred = 그 자리 Icon 모두(만든 순서)
        const sl = u.iconSlots?.find((x) => pathKey(x.path) === pathKey(p.iconSlot!.path));
        const defKey = sl?.byCombo[defCombo] ?? sl?.byCombo[combos[0]];
        const defIcon = defKey ? icons.get(defKey) : undefined;
        if (!sl || !defIcon) throw new Error('propFail');
        const keys = [...icons.keys()].filter((k) => Object.values(sl.byCombo).includes(k));
        id = top.addComponentProperty(p.name, 'INSTANCE_SWAP', (defVal = defIcon.id), { preferredValues: keys.map((k) => ({ type: 'COMPONENT' as const, key: icons.get(k)!.key })) });
        okAfter = (i, v) => (combos[i] === defCombo ? v === defIcon.key : v === defIcon.key || v === before[i]);
      } else {
        const inst = defComp ? nodeAt(defComp as AnyNode, p.layerPath) : null;
        const main = inst?.type === 'INSTANCE' ? await (inst as InstanceNode).getMainComponentAsync() : null;
        if (!main) throw new Error('propFail');
        const pref: InstanceSwapPreferredValue = main.parent?.type === 'COMPONENT_SET' ? { type: 'COMPONENT_SET', key: (main.parent as ComponentSetNode).key } : { type: 'COMPONENT', key: main.key };
        id = top.addComponentProperty(p.name, 'INSTANCE_SWAP', (defVal = main.id), { preferredValues: [pref] });
      }
      made.push({ id, name: p.name, kind: p.kind, def: defVal });
      const field = FIELD[p.kind];
      const sizes = targets.map((n) => ({ w: (n as SceneNode & { width: number }).width, h: (n as SceneNode & { height: number }).height, x: (n as SceneNode & { x: number }).x, y: (n as SceneNode & { y: number }).y }));
      for (const n of targets) {
        if (p.kind === 'TEXT') await loadFonts(n as TextNode);
        n.componentPropertyReferences = { ...(n.componentPropertyReferences ?? {}), [field]: id };
      }
      if (p.iconSlot) { // B.138 D6 실기 — 붙이면 Figma가 기본 Icon으로 바꾸며 크기도 바뀔 수 있음 → Variant마다 원래 Icon · 크기 · 자리로 되돌림
        const sl = u.iconSlots?.find((x) => pathKey(x.path) === pathKey(p.iconSlot!.path));
        for (let i = 0; i < targets.length; i++) {
          const n = targets[i] as unknown as InstanceNode;
          const want = sl ? icons.get(sl.byCombo[combos[i]]) : undefined;
          try { if (want && (await n.getMainComponentAsync())?.id !== want.id) n.swapComponent(want); } catch { /* 기본 Icon 그대로 — okAfter가 받음 */ }
          if (n.componentPropertyReferences?.mainComponent !== id) n.componentPropertyReferences = { ...(n.componentPropertyReferences ?? {}), mainComponent: id }; // swap이 참조를 풀었으면 다시(기본 Icon · 크기만 되돌림)
          try { if (Math.round(n.width * 100) !== Math.round(sizes[i].w * 100) || Math.round(n.height * 100) !== Math.round(sizes[i].h * 100)) n.resize(sizes[i].w, sizes[i].h); } catch { /* 검증이 잡음 */ }
          try { n.x = sizes[i].x; n.y = sizes[i].y; } catch { /* 오토 레이아웃 자식 */ }
        }
      }
      // 확인(§7.2) — 정의 · 참조 · 값 불변
      const def = top.componentPropertyDefinitions[id];
      if (!def || def.type !== p.kind) throw new Error('propFail');
      const after = await Promise.all(targets.map((n) => valueOf(n, p)));
      if (targets.some((n, i) => n.componentPropertyReferences?.[field] !== id || !okAfter(i, after[i]))) throw new Error('propFail');
    }
    return made;
  } catch {
    throw new Error('propFail');
  }
}

/**
 * B.138 §3.9 ④-T · ⑤ · ⑧ — 새 Instance에 원본 자리의 값을 속성으로 넣는다(값 옮기기 전).
 * Text 속성(characters 참조) = 원본 같은 경로 TEXT의 글(글꼴을 먼저 불러옴) · Icon swap(mainComponent 참조 · 원본 자리가 FRAME/GROUP 아이콘) = 원본 iconKey의 Icon Component.
 * 다른 Instance 안쪽은 내려가지 않는다. 결과: ok · iconMissing(맞는 Icon 없음) · font(글꼴을 못 불러옴).
 */
export async function setInstanceValues(inst: InstanceNode, src: SceneNode, iconOf: (key: string) => ComponentNode | undefined): Promise<'ok' | 'iconMissing' | 'font'> {
  const vals: Record<string, string> = {};
  const texts: TextNode[] = [];
  let res: 'ok' | 'iconMissing' | 'font' = 'ok';
  const walk = (n: AnyNode, s: AnyNode | null, top: boolean): void => {
    if (!top) {
      const refs = n.componentPropertyReferences ?? {};
      if (refs.characters && n.type === 'TEXT' && s?.type === 'TEXT') { vals[refs.characters] = (s as TextNode).characters; texts.push(n as TextNode); }
      if (refs.mainComponent && n.type === 'INSTANCE' && s && (s.type === 'FRAME' || s.type === 'GROUP')) {
        const comp = iconOf(iconKeyOf(s as unknown as IconKeyNode));
        if (comp) vals[refs.mainComponent] = comp.id; else res = 'iconMissing';
      }
      if (n.type === 'INSTANCE') return;
    }
    (n.children ?? []).forEach((c, i) => walk(c as AnyNode, s ? (((s.children ?? [])[i] as AnyNode) ?? null) : null, false));
  };
  walk(inst as AnyNode, src as AnyNode, true);
  if (res !== 'ok') return res;
  if (!Object.keys(vals).length) return 'ok';
  try { for (const t of texts) await loadFonts(t); } catch { return 'font'; }
  try { inst.setProperties(vals); } catch { return 'font'; }
  return 'ok';
}
