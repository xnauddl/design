/* ============================================================
   component/analyze.ts — 분석 결과 조립(순수 · 입력은 FrameSnapshot)
   docs/component-system/generator.md §3.1 "분석 규칙" ⓐ–ⓖ · §4.1 CgAnalysis.
   후보(scan) → 묶음 · Variant(group) → 속성 후보(그 레이어를 품은 가장 가까운 후보 기준) · 기존 Instance · 트리 줄 · 변수 요약.
   ============================================================ */

import { CG_TREE_ROWS, type CgAnalysis, type CgBoolWhy, type CgCandidate, type FrameSnapshot, type LayerPath, type SnapNode } from './model';
import { iconPaths, isUnder, pathKey, samePath, scanCandidates } from './scan';
import { groupCandidates, singleCandidates } from './group';

const hasImage = (n: SnapNode): boolean => (n.fills ?? []).some((f) => f.visible && f.kind === 'image');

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

/** 가장 가까운 후보(엄격한 조상) — 없으면 undefined(분석 컨테이너는 Component가 아님). */
function ownerOf(path: LayerPath, cands: CgCandidate[]): LayerPath | undefined {
  let best: LayerPath | undefined;
  for (const c of cands) if (isUnder(path, c.path) && (!best || c.path.length > best.length)) best = c.path;
  return best;
}

export function analyzeSnapshot(snap: FrameSnapshot): CgAnalysis {
  const nodes = snap.nodes;
  const candidates = scanCandidates(snap);
  const groups = groupCandidates(snap, candidates);
  const singles = singleCandidates(candidates, groups);
  const icons = iconPaths(snap);
  const isIcon = (p: LayerPath): boolean => icons.some((r) => samePath(r, p));
  const inIcon = (p: LayerPath): boolean => icons.some((r) => isUnder(p, r));
  const candByKey = new Map(candidates.map((c) => [pathKey(c.path), c]));
  // B.138 §3.9 ⑭ — 적용한 원본(자기 · 조상)은 속성 · 기존 Instance · 사진 채움에서도 뺀다
  const appliedRoots = nodes.filter((n) => n.applied).map((n) => n.path);
  const inApplied = (p: LayerPath): boolean => appliedRoots.some((r) => samePath(p, r) || isUnder(p, r));

  // 속성 후보 대상 — 어떤 후보의 자손 · 인스턴스 안 아님 · 기존 Component 안 아님 · 아이콘의 자손 아님 · 바뀜 아님(§3.1 ⓕ)
  const owned: { n: SnapNode; owner: LayerPath }[] = [];
  for (const n of nodes) {
    if (!n.path.length || n.insideInstance || n.insideComponent || n.changed || inIcon(n.path) || inApplied(n.path)) continue;
    if (n.type === 'COMPONENT' || n.type === 'COMPONENT_SET') continue;
    const owner = ownerOf(n.path, candidates);
    if (owner) owned.push({ n, owner });
  }
  const texts = owned.filter(({ n }) => n.type === 'TEXT').map(({ n, owner }) => ({ path: n.path, owner, name: n.name, preview: clip24(n.text?.characters ?? ''), mixed: n.text?.mixed === true }));
  const booleans: CgAnalysis['props']['booleans'] = [];
  for (const { n, owner } of owned) {
    const why: CgBoolWhy[] = [];
    if (!n.visible) why.push('hidden');
    if (n.type === 'INSTANCE') why.push('instance');
    if (isIcon(n.path)) why.push('icon');
    if (!why.length) continue;
    const cand = candByKey.get(pathKey(n.path));
    booleans.push({ path: n.path, owner, name: n.name, why, visible: n.visible, ...(cand ? { candidateLink: cand.path } : {}) });
    if (cand && why.includes('icon')) cand.booleanLink = n.path; // 아이콘 두 목록 연결(Q5 A)
  }
  const swaps = owned.filter(({ n }) => n.type === 'INSTANCE' && n.instance?.mainKey).map(({ n, owner }) => ({ path: n.path, owner, name: n.name, mainKey: n.instance!.mainKey!, remote: n.instance!.remote }));
  const imageBlocked = nodes.filter((n) => !n.insideInstance && hasImage(n) && !inApplied(n.path)).map((n) => n.path);

  // 기존 Instance(§3.1 ⓔ) — 같은 메인 key(이름이 아님). 메인을 못 읽으면 경로마다 한 줄. 기존 Component 안은 세지 않음.
  type G = { base: string; variant?: string; mainKey?: string; paths: LayerPath[]; hidden: number; swap: boolean; remote: boolean };
  const igroups: G[] = [];
  const byMain = new Map<string, G>();
  for (const n of nodes) {
    if (n.type !== 'INSTANCE' || !n.path.length || n.insideInstance || n.insideComponent || inApplied(n.path)) continue;
    const inst = n.instance;
    const key = inst?.mainKey;
    let g = key ? byMain.get(key) : undefined;
    if (!g) {
      g = { base: key ? inst?.mainName ?? n.name : n.name, variant: key && inst?.inSet ? inst.variantName : undefined, mainKey: key, paths: [], hidden: 0, swap: !!key, remote: !!key && !!inst?.remote };
      igroups.push(g);
      if (key) byMain.set(key, g);
    }
    g.paths.push(n.path);
    if (!n.visible) g.hidden++;
  }
  const baseCount = new Map<string, number>();
  for (const g of igroups) baseCount.set(g.base, (baseCount.get(g.base) ?? 0) + 1);
  const withVariant = igroups.map((g) => ((baseCount.get(g.base) ?? 0) > 1 && g.variant ? `${g.base} · ${g.variant}` : g.base));
  const labels = numberDupes(withVariant);
  const instances = igroups.map((g, i) => ({ label: labels[i], ...(g.mainKey ? { mainKey: g.mainKey } : {}), paths: g.paths, hidden: g.hidden, swap: g.swap, remote: g.remote }));

  // B.138 §3.9 ⑭ — 뺀 적용한 원본 수(맨 위 것만)
  const appliedTops = nodes.filter((n) => n.applied && !n.insideComponent && !nodes.some((m) => m.applied && isUnder(n.path, m.path))).length;
  return { status: 'complete', candidates, groups, singles, props: { texts, booleans, swaps, imageBlocked }, instances, ...(appliedTops ? { applied: appliedTops } : {}) };
}

/** 요약 숫자(§3.1 ④-1). h = 보류 후보 + 보류 묶음. i = 기존 Instance 노드 수. */
export function summaryCounts(a: CgAnalysis): { n: number; g: number; s: number; i: number; h: number } {
  return {
    n: a.candidates.length,
    g: a.groups.filter((g) => g.status === 'set' || g.status === 'swap').length,
    s: a.singles.length,
    i: a.instances.reduce((t, g) => t + g.paths.length, 0),
    h: a.candidates.filter((c) => c.status === 'held').length + a.groups.filter((g) => g.status === 'held').length,
  };
}

/** 같은 이름 후보 구별 — 이름이 같은 다른 후보가 있으면 가장 가까운 부모 후보 이름(시안 "Body 안 (Card / Small)"). */
export function candidateNameHint(a: CgAnalysis, path: LayerPath): string | undefined {
  const c = a.candidates.find((x) => samePath(x.path, path));
  if (!c) return undefined;
  const same = a.candidates.filter((x) => x.name === c.name);
  if (same.length < 2 || !c.parent) return undefined;
  return a.candidates.find((x) => samePath(x.path, c.parent!))?.name;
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
    if (n.insideInstance || n.insideComponent) continue;
    for (const f of Object.keys(n.bound)) { groups[FIELD_GROUP[f] ?? 'other']++; total++; }
  }
  return { total, groups };
}

/* ---------- 왼쪽 트리 줄(§3.1 ④) ---------- */
export type TreeMark = 'frame' | 'text' | 'instance' | 'image' | 'other';
export type TreeTail = { k: 'auto'; mode: 'HORIZONTAL' | 'VERTICAL' | 'GRID' } | { k: 'cand' } | { k: 'icon' } | { k: 'instance' } | { k: 'hidden' } | { k: 'locked' } | { k: 'image' } | { k: 'vars'; n: number } | { k: 'component' };
const FRAMEISH = new Set(['FRAME', 'GROUP', 'COMPONENT', 'COMPONENT_SET', 'SECTION']);
export function treeRows(snap: FrameSnapshot, a?: CgAnalysis): { rows: { path: LayerPath; depth: number; name: string; mark: TreeMark; tails: TreeTail[] }[]; more: number } {
  const all = snap.nodes.filter((n) => !n.insideInstance);
  const cands = new Map((a?.candidates ?? []).map((c) => [pathKey(c.path), c]));
  const rows = all.slice(0, CG_TREE_ROWS).map((n) => {
    const img = hasImage(n);
    const mark: TreeMark = img ? 'image' : n.type === 'TEXT' ? 'text' : n.type === 'INSTANCE' ? 'instance' : FRAMEISH.has(n.type) ? 'frame' : 'other';
    const c = cands.get(pathKey(n.path));
    const tails: TreeTail[] = [];
    if (n.autoLayout) tails.push({ k: 'auto', mode: n.autoLayout.mode });
    if (c) tails.push({ k: 'cand' });
    if (c?.icon) tails.push({ k: 'icon' });
    if (n.type === 'INSTANCE') tails.push({ k: 'instance' });
    if (c ? c.hidden : !n.visible) tails.push({ k: 'hidden' });
    if (c ? c.locked : !!n.locked) tails.push({ k: 'locked' });
    if (n.path.length && (n.type === 'COMPONENT' || n.type === 'COMPONENT_SET') && !n.insideComponent) tails.push({ k: 'component' });
    if (img) tails.push({ k: 'image' });
    const nv = Object.keys(n.bound).length;
    if (nv) tails.push({ k: 'vars', n: nv });
    return { path: n.path, depth: n.path.length, name: n.name, mark, tails };
  });
  return { rows, more: Math.max(0, all.length - CG_TREE_ROWS) };
}
