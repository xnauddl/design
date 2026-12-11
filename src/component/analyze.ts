/* ============================================================
   component/analyze.ts — 분석 후보 규칙(순수 · 입력은 FrameSnapshot)
   docs/component-system/generator.md §3.1 "역할 구분" · "후보 규칙" · "변수 요약".
   A 컴포넌트 자체 Variant 축 / B 내부 요소(Text · 인스턴스 · Boolean) / C 반복 묶음(표시만).
   ============================================================ */

import { isIconFrame, type LikeNode } from '../lib/componentLike';
import { CG_TREE_ROWS, type Candidates, type CgAxis, type CgAxisFrom, type CgBoolWhy, type FrameSnapshot, type LayerPath, type SnapNode } from './model';

export const pathKey = (p: LayerPath): string => p.join('.');

/** 낱말 → [축, 값] 표(§3.1 — 대소문자 무시). */
const AXIS_WORDS: Record<string, [CgAxis, string]> = {
  xs: ['Size', 'XS'], sm: ['Size', 'Small'], small: ['Size', 'Small'], md: ['Size', 'Medium'], medium: ['Size', 'Medium'],
  lg: ['Size', 'Large'], large: ['Size', 'Large'], xl: ['Size', 'XL'],
  default: ['State', 'Default'], hover: ['State', 'Hover'], pressed: ['State', 'Pressed'], active: ['State', 'Pressed'],
  disabled: ['State', 'Disabled'], focus: ['State', 'Focus'], focused: ['State', 'Focus'], selected: ['State', 'Selected'],
  primary: ['Type', 'Primary'], secondary: ['Type', 'Secondary'], tertiary: ['Type', 'Tertiary'], ghost: ['Type', 'Ghost'],
  outline: ['Type', 'Outline'], outlined: ['Type', 'Outline'],
  horizontal: ['Direction', 'Horizontal'], vertical: ['Direction', 'Vertical'],
};

/** 이름을 `/` `=` `,` `-` `_` 공백과 camelCase 경계로 나눈 낱말(소문자). */
export function cgWords(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\/=,\-_\s]+/)
    .map((w) => w.toLowerCase())
    .filter(Boolean);
}

/** 스냅샷 경로로 자식을 다시 이어 LikeNode로(§3.1 Boolean 후보 ③). */
function likeTree(nodes: SnapNode[]): Map<string, LikeNode> {
  const map = new Map<string, LikeNode>();
  for (const n of nodes) {
    map.set(pathKey(n.path), {
      type: n.type,
      width: n.size.w,
      height: n.size.h,
      fills: (n.fills ?? []).map((f) => ({ visible: f.visible, type: f.kind === 'image' ? 'IMAGE' : f.kind === 'solid' ? 'SOLID' : f.kind === 'gradient' ? 'GRADIENT_LINEAR' : 'OTHER' })),
      children: [],
    });
  }
  for (const n of nodes) {
    if (!n.path.length) continue;
    const parent = map.get(pathKey(n.path.slice(0, -1)));
    if (parent) (parent.children as LikeNode[]).push(map.get(pathKey(n.path))!);
  }
  return map;
}

const hasImage = (n: SnapNode): boolean => (n.fills ?? []).some((f) => f.visible && f.kind === 'image');
const isUnder = (p: LayerPath, anc: LayerPath): boolean => p.length > anc.length && anc.every((v, i) => p[i] === v);

/** 24자 말줄임. */
const clip24 = (s: string): string => {
  const one = s.replace(/[\n\r\u2028]+/g, ' ');
  return one.length > 24 ? `${one.slice(0, 24)}…` : one;
};

/** 같은 표시 이름이 둘 이상이면 " ({순번})"(트리 순서로 1부터). */
function numberDupes(labels: string[]): string[] {
  const total = new Map<string, number>();
  for (const l of labels) total.set(l, (total.get(l) ?? 0) + 1);
  const seen = new Map<string, number>();
  return labels.map((l) => {
    if ((total.get(l) ?? 0) < 2) return l;
    const k = (seen.get(l) ?? 0) + 1;
    seen.set(l, k);
    return `${l} (${k})`;
  });
}

export function analyzeSnapshot(snap: FrameSnapshot): Candidates {
  const nodes = snap.nodes;
  const like = likeTree(nodes);
  const targets = nodes.filter((n) => n.path.length > 0 && !n.insideInstance);
  // 아이콘 프레임과 그 자손(자손은 후보에서 뺀다)
  const iconRoots: LayerPath[] = [];
  for (const n of targets) {
    if (iconRoots.some((r) => isUnder(n.path, r))) continue;
    if ((n.type === 'FRAME' || n.type === 'GROUP') && isIconFrame(like.get(pathKey(n.path))!)) iconRoots.push(n.path);
  }
  const inIcon = (n: SnapNode): boolean => iconRoots.some((r) => isUnder(n.path, r));
  const cands = targets.filter((n) => !inIcon(n));

  const texts = cands.filter((n) => n.type === 'TEXT').map((n) => ({ path: n.path, name: n.name, preview: clip24(n.text?.characters ?? ''), mixed: n.text?.mixed === true }));

  const booleans: Candidates['booleans'] = [];
  for (const n of cands) {
    const why: CgBoolWhy[] = [];
    if (!n.visible) why.push('hidden');
    if (n.type === 'INSTANCE') why.push('instance');
    if (iconRoots.some((r) => pathKey(r) === pathKey(n.path))) why.push('icon');
    if (why.length) booleans.push({ path: n.path, name: n.name, why, visible: n.visible });
  }

  const swaps = cands.filter((n) => n.type === 'INSTANCE' && n.instance?.mainKey).map((n) => ({ path: n.path, name: n.name, mainKey: n.instance!.mainKey!, remote: n.instance!.remote }));

  const imageBlocked = nodes.filter((n) => !n.insideInstance && hasImage(n)).map((n) => n.path);

  // A — Variant 축 제안: 루트 이름 → 레이어 이름 → 붙은 변수 이름. 출처는 루트와 인스턴스가 아닌 대상뿐.
  const axes: Candidates['axes'] = [];
  const found = new Set<CgAxis>();
  const take = (name: string, from: CgAxisFrom): void => {
    for (const w of cgWords(name)) {
      const hit = AXIS_WORDS[w];
      if (!hit || found.has(hit[0])) continue;
      found.add(hit[0]);
      axes.push({ axis: hit[0], value: hit[1], from });
    }
  };
  const root = nodes[0];
  const axisNodes = [root, ...targets.filter((n) => n.type !== 'INSTANCE')].filter(Boolean);
  if (root) take(root.name, 'frame');
  for (const n of targets) if (n.type !== 'INSTANCE') take(n.name, 'layer');
  for (const n of axisNodes) for (const id of Object.values(n.bound)) { const nm = snap.varNames[id]; if (nm) take(nm, 'variable'); }

  // C — 인스턴스 묶음(같은 메인 key — 이름이 아님). 메인을 못 읽으면 경로마다 한 줄.
  type G = { base: string; variant?: string; mainKey?: string; paths: LayerPath[]; hidden: number; swap: boolean; remote: boolean };
  const groups: G[] = [];
  const byKey = new Map<string, G>();
  for (const n of cands) {
    if (n.type !== 'INSTANCE') continue;
    const inst = n.instance;
    const key = inst?.mainKey;
    let g = key ? byKey.get(key) : undefined;
    if (!g) {
      g = { base: key ? inst?.mainName ?? n.name : n.name, variant: key && inst?.inSet ? inst.variantName : undefined, mainKey: key, paths: [], hidden: 0, swap: !!key, remote: !!key && !!inst?.remote };
      groups.push(g);
      if (key) byKey.set(key, g);
    }
    g.paths.push(n.path);
    if (!n.visible) g.hidden++;
  }
  // 같은 표시 이름 → " · {Variant 이름}" → 그래도 같으면 " ({순번})"
  const baseCount = new Map<string, number>();
  for (const g of groups) baseCount.set(g.base, (baseCount.get(g.base) ?? 0) + 1);
  const withVariant = groups.map((g) => ((baseCount.get(g.base) ?? 0) > 1 && g.variant ? `${g.base} · ${g.variant}` : g.base));
  const labels = numberDupes(withVariant);
  const instanceGroups = groups.map((g, i) => ({ label: labels[i], ...(g.mainKey ? { mainKey: g.mainKey } : {}), paths: g.paths, hidden: g.hidden, swap: g.swap, remote: g.remote }));

  return { texts, booleans, swaps, imageBlocked, axes, instanceGroups };
}

/** Boolean 영역 줄 — `booleans` 중 why에 hidden · icon이 있는 것(보이는 INSTANCE는 인스턴스 줄의 "보임"이 그 후보). */
export function booleanAreaRows(c: Candidates): { path: LayerPath; label: string; why: CgBoolWhy[] }[] {
  const rows = c.booleans.filter((b) => b.why.includes('hidden') || b.why.includes('icon'));
  const labels = numberDupes(rows.map((r) => r.name));
  return rows.map((r, i) => ({ path: r.path, label: labels[i], why: r.why }));
}

/* ---------- 변수 요약(cg.boundSummary) — (노드, 필드) 한 쌍 = 자리 하나 ---------- */
export type BoundGroup = 'fill' | 'stroke' | 'space' | 'radius' | 'size' | 'text' | 'other';
export const BOUND_GROUPS: BoundGroup[] = ['fill', 'stroke', 'space', 'radius', 'size', 'text', 'other'];
const FIELD_GROUP: Record<string, BoundGroup> = {
  fills: 'fill',
  strokes: 'stroke', strokeWeight: 'stroke', strokeTopWeight: 'stroke', strokeRightWeight: 'stroke', strokeBottomWeight: 'stroke', strokeLeftWeight: 'stroke',
  paddingTop: 'space', paddingRight: 'space', paddingBottom: 'space', paddingLeft: 'space', itemSpacing: 'space', counterAxisSpacing: 'space', gridRowGap: 'space', gridColumnGap: 'space',
  cornerRadius: 'radius', topLeftRadius: 'radius', topRightRadius: 'radius', bottomLeftRadius: 'radius', bottomRightRadius: 'radius',
  width: 'size', height: 'size', minWidth: 'size', maxWidth: 'size', minHeight: 'size', maxHeight: 'size',
  fontSize: 'text', lineHeight: 'text', letterSpacing: 'text', fontWeight: 'text', fontFamily: 'text', fontStyle: 'text', paragraphSpacing: 'text', paragraphIndent: 'text', characters: 'text',
};
export function boundSummary(snap: FrameSnapshot): { total: number; groups: Record<BoundGroup, number> } {
  const groups = Object.fromEntries(BOUND_GROUPS.map((g) => [g, 0])) as Record<BoundGroup, number>;
  let total = 0;
  for (const n of snap.nodes) {
    if (n.insideInstance) continue;
    for (const f of Object.keys(n.bound)) { groups[FIELD_GROUP[f] ?? 'other']++; total++; }
  }
  return { total, groups };
}

/* ---------- 왼쪽 트리 줄(§3.1 ④) ---------- */
export type TreeMark = 'frame' | 'text' | 'instance' | 'image' | 'other';
export type TreeTail = { k: 'auto'; mode: 'HORIZONTAL' | 'VERTICAL' | 'GRID' } | { k: 'instance' } | { k: 'hidden' } | { k: 'image' } | { k: 'vars'; n: number };
const FRAMEISH = new Set(['FRAME', 'GROUP', 'COMPONENT', 'COMPONENT_SET', 'SECTION']);
export function treeRows(snap: FrameSnapshot): { rows: { path: LayerPath; depth: number; name: string; mark: TreeMark; tails: TreeTail[] }[]; more: number } {
  const all = snap.nodes.filter((n) => !n.insideInstance);
  const rows = all.slice(0, CG_TREE_ROWS).map((n) => {
    const img = hasImage(n);
    const mark: TreeMark = img ? 'image' : n.type === 'TEXT' ? 'text' : n.type === 'INSTANCE' ? 'instance' : FRAMEISH.has(n.type) ? 'frame' : 'other';
    const tails: TreeTail[] = [];
    if (n.autoLayout) tails.push({ k: 'auto', mode: n.autoLayout.mode });
    if (n.type === 'INSTANCE') tails.push({ k: 'instance' });
    if (!n.visible) tails.push({ k: 'hidden' });
    if (img) tails.push({ k: 'image' });
    const nv = Object.keys(n.bound).length;
    if (nv) tails.push({ k: 'vars', n: nv });
    return { path: n.path, depth: n.path.length, name: n.name, mark, tails };
  });
  return { rows, more: Math.max(0, all.length - CG_TREE_ROWS) };
}
