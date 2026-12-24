/* ============================================================
   component/group.ts — Set 묶음 근거 · Variant 제안(순수)
   docs/component-system/generator.md §3.1 ⓒ Set 묶음(GROUP · Q4 A) · ⓓ Variant 제안(VAR · G-1).
   구조가 같은 후보끼리만 보고, 독립 근거(이름 패턴 · 부모 경로 · 속성 차이) 2개 이상 · 충돌 0 · 축 1개 이상이면 Set 후보.
   충돌이면 보류(conflict), 근거 2개 이상인데 축이 없으면 보류(noAxis), 멤버가 읽는 중 바뀌었으면 보류(changed).
   빠진 조합은 목록에만 둔다 — 만들지 않는다(G-1).
   ============================================================ */

import type { CgAxis, CgCandidate, CgEvidence, CgGroup, CgReshape, DiffKind, FrameSnapshot, LayerPath, ReshapeItem, SnapNode } from './model';
import { iconPaths, pathKey } from './scan';

/** 낱말 → [축, 값] 표(§3.1 ⓓ — 대소문자 무시). */
export const AXIS_WORDS: Record<string, [CgAxis, string]> = {
  xs: ['Size', 'XS'], sm: ['Size', 'Small'], small: ['Size', 'Small'], md: ['Size', 'Medium'], medium: ['Size', 'Medium'],
  lg: ['Size', 'Large'], large: ['Size', 'Large'], xl: ['Size', 'XL'],
  default: ['State', 'Default'], hover: ['State', 'Hover'], pressed: ['State', 'Pressed'], active: ['State', 'Pressed'],
  disabled: ['State', 'Disabled'], focus: ['State', 'Focus'], focused: ['State', 'Focus'], selected: ['State', 'Selected'],
  primary: ['Type', 'Primary'], secondary: ['Type', 'Secondary'], tertiary: ['Type', 'Tertiary'], ghost: ['Type', 'Ghost'],
  outline: ['Type', 'Outline'], outlined: ['Type', 'Outline'],
  horizontal: ['Direction', 'Horizontal'], vertical: ['Direction', 'Vertical'],
};
/** 순서가 분명한 값(VAR-012) — 이 순서로 정렬, 아니면 찾은 순서. */
const SIZE_ORDER = ['XS', 'Small', 'Medium', 'Large', 'XL'];

/** 이름을 `/` `=` `,` `-` `_` 공백과 camelCase 경계로 나눈 낱말(소문자). */
export function cgWords(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\/=,\-_\s]+/)
    .map((w) => w.toLowerCase())
    .filter(Boolean);
}
/** 이름을 `/`로 나눈 단계(앞뒤 공백 뗌). */
export const nameLevels = (name: string): string[] => name.split('/').map((s) => s.trim()).filter(Boolean);
/** 한 단계 값 → 축(첫 낱말이 표에 있을 때). */
function levelAxis(level: string): [CgAxis, string] | null {
  const ws = cgWords(level);
  if (ws.length !== 1) return null;
  return AXIS_WORDS[ws[0]] ?? null;
}

/* ---------- 속성 차이(§3.1 ⓒ 표 셋째 줄) — 같은 상대 경로끼리 비교 ---------- */
/** 후보 아래 노드 — 후보 기준 상대 경로 열쇠 → 노드(plan.ts 미리 채우기도 씀). */
export function subtree(snap: FrameSnapshot, root: LayerPath): Map<string, SnapNode> {
  const m = new Map<string, SnapNode>();
  for (const n of snap.nodes) if (n.path.length >= root.length && root.every((v, i) => n.path[i] === v)) m.set(pathKey(n.path.slice(root.length)), n);
  return m;
}
const paintKey = (n: SnapNode, f: 'fills' | 'strokes'): string => (n[f] ?? []).filter((p) => p.visible).map((p) => `${p.kind}:${p.hex ?? ''}:${p.boundVar ?? ''}`).join('|');
const FIELD: Record<DiffKind, (n: SnapNode) => string> = {
  size: (n) => `${n.size.w}x${n.size.h}`,
  fill: (n) => paintKey(n, 'fills'),
  stroke: (n) => `${paintKey(n, 'strokes')}:${n.strokeWeight ?? ''}`,
  visible: (n) => String(n.visible),
  text: (n) => n.text?.characters ?? '',
  instanceMain: (n) => n.instance?.mainKey ?? '',
  icon: (n) => n.iconKey ?? '',
  image: (n) => (n.fills ?? []).filter((p) => p.visible && p.kind === 'image').map((p) => p.imageHash ?? '').join('|'), // B.159 §3.11 ①
};
const DIFF_ORDER: DiffKind[] = ['size', 'fill', 'stroke', 'visible', 'instanceMain', 'icon', 'image', 'text'];

/** B.138 §3.9 ① · ② — 후보 아래 아이콘의 상대 경로 열쇠(후보 자신은 아님). */
export function iconRels(snap: FrameSnapshot, member: LayerPath): Set<string> {
  const out = new Set<string>();
  for (const ip of iconPaths(snap)) if (ip.length > member.length && member.every((v, i) => ip[i] === v)) out.add(pathKey(ip.slice(member.length)));
  return out;
}
const underRel = (rel: string, icons: Set<string>): boolean => { for (const i of icons) if (rel.startsWith(i === '' ? '' : i + '.') && rel !== i) return true; return false; };
/** 스냅샷만으로 만든 아이콘 열쇠(read.ts가 열쇠를 못 넣었을 때 · 순수 테스트) — 크기 + 안쪽 상대 경로 · type · 크기 · 채움 · 선. */
function snapIconKey(tree: Map<string, SnapNode>, rel: string): string {
  const me = tree.get(rel);
  if (!me) return '∅';
  if (me.iconKey) return me.iconKey;
  const parts = [`${me.exact?.w ?? me.size.w}x${me.exact?.h ?? me.size.h}`];
  for (const [k, n] of tree) if (k.startsWith(rel === '' ? '' : rel + '.') && k !== rel) parts.push(`${k.slice(rel.length)}/${n.type}/${n.size.w}x${n.size.h}/${paintKey(n, 'fills')}/${paintKey(n, 'strokes')}`);
  return parts.join('#');
}
/** 차이 난 칸 하나 — 상대 경로 하나 · 필드 하나에서 멤버마다의 값 번호(같은 값 = 같은 번호). */
export type DiffCell = { kind: DiffKind; rel: string; part: number[]; kinds: number };
export function diffCells(snap: FrameSnapshot, members: LayerPath[]): DiffCell[] {
  const trees = members.map((m) => subtree(snap, m));
  const icons = iconRels(snap, members[0]); // B.138 — 같은 지문이라 멤버마다 같은 자리
  const cells: DiffCell[] = [];
  for (const kind of DIFF_ORDER) {
    for (const rel of trees[0].keys()) {
      if (underRel(rel, icons)) continue; // 아이콘 안쪽은 비교하지 않음(§3.9 ②)
      const isIcon = icons.has(rel);
      if (kind === 'icon' ? !isIcon : isIcon && kind === 'size') continue; // 아이콘 자리 크기는 icon 값 안에
      const ids = new Map<string, number>();
      const part = trees.map((t) => { const n = t.get(rel); const v = !n ? '∅' : kind === 'icon' ? snapIconKey(t, rel) : FIELD[kind](n); if (!ids.has(v)) ids.set(v, ids.size); return ids.get(v)!; });
      if (ids.size > 1) cells.push({ kind, rel, part, kinds: ids.size });
    }
  }
  return cells;
}
/** 칸들을 필드마다 "값 종류 수가 가장 많은 칸"으로 줄인다(2 이상만). */
function cellsToDiffs(cells: DiffCell[]): { kind: DiffKind; kinds: number }[] {
  const out: { kind: DiffKind; kinds: number }[] = [];
  for (const kind of DIFF_ORDER) {
    const most = Math.max(1, ...cells.filter((c) => c.kind === kind).map((c) => c.kinds));
    if (most > 1) out.push({ kind, kinds: most });
  }
  return out;
}
/** a가 b를 나누거나 같음 — a에서 같은 번호인 멤버는 b에서도 같은 번호. */
const refines = (a: number[], b: number[]): boolean => {
  const m = new Map<number, number>();
  return a.every((x, i) => (m.has(x) ? m.get(x) === b[i] : (m.set(x, b[i]), true)));
};
/**
 * 속성 차이가 "일관됨"(§3.1 ⓒ 표 셋째 줄) — 필드마다, 차이 난 칸들이 멤버를 나누는 방식이 한 줄로 포개짐
 * (어느 두 칸이든 한쪽이 다른 쪽을 더 잘게 나눔 — 예 바깥 크기 3종 · 안쪽 아이콘 크기 2종은 일관).
 * 서로 포개지지 않는 칸이 있으면(예 멤버 1은 A 경로 채움만, 멤버 2는 B 경로 채움만 다름) 그 필드는 흩어짐 → 충돌.
 * 서로 다른 필드끼리는 비교하지 않는다(축 둘 — 크기 × 종류 — 이 가능하므로).
 */
function scatteredKinds(cells: DiffCell[]): DiffKind[] {
  const out: DiffKind[] = [];
  for (const kind of DIFF_ORDER) {
    const ps = cells.filter((c) => c.kind === kind).map((c) => c.part);
    const ok = ps.every((a, i) => ps.slice(i + 1).every((b) => refines(a, b) || refines(b, a)));
    if (!ok) out.push(kind);
  }
  return out;
}
/** 축으로 설명되는 칸 — 어떤 축에서 값이 같은 멤버끼리 그 칸 값도 같음(축 값으로 칸 값이 정해짐). */
const coveredByAxis = (c: DiffCell, axes: CgGroup['axes']): boolean =>
  axes.some((ax) => { const ids = new Map<string, number>(); return refines(ax.byMember.map((v) => (ids.has(v!) ? ids.get(v!)! : (ids.set(v!, ids.size), ids.size - 1))), c.part); });

/* ---------- B.159 §3.11 ② · ③ 내용 크기 · 글 크기 칸 ---------- */
type Ax = 'w' | 'h';
const AXES: Ax[] = ['w', 'h'];
const parentRel = (rel: string): string | null => (rel === '' ? null : rel.includes('.') ? rel.slice(0, rel.lastIndexOf('.')) : '');
const sizingOf = (n: SnapNode | undefined, ax: Ax): string | undefined => n?.sizing?.[ax === 'w' ? 'h' : 'v'];
/**
 * 글 크기 칸 판정기(§3.11 ③) — 멤버 나무들을 받아 "그 경로 · 그 축의 크기 차이가 글 크기 차이인가"를 답한다.
 * ⓐ TEXT ⓑ 글만 감싼 FRAME(루트 아님) ⓒ 내용 크기(② — TEXT · FRAME만, HUG · 루트 FILL · 내용 차이 부모를 따라간 FILL).
 */
export function textSizeJudge(trees: Map<string, SnapNode>[]): { differs: (rel: string, ax: Ax) => boolean; textCell: (rel: string, ax: Ax) => boolean; content: (rel: string, ax: Ax) => boolean } {
  const val = (n: SnapNode | undefined, ax: Ax): number | null => (n ? n.size[ax] : null);
  const differs = (rel: string, ax: Ax): boolean => new Set(trees.map((t) => val(t.get(rel), ax))).size > 1;
  const textOnlyFrame = (rel: string): boolean => rel !== '' && trees.every((t) => {
    const n = t.get(rel);
    if (!n || n.type !== 'FRAME') return false;
    const pre = rel + '.';
    let any = false;
    for (const [k, d] of t) if (k.startsWith(pre)) { if (d.type !== 'TEXT') return false; any = true; }
    return any;
  });
  const memo = new Map<string, boolean>();
  const content = (rel: string, ax: Ax): boolean => {
    const key = `c${ax}:${rel}`;
    if (memo.has(key)) return memo.get(key)!;
    memo.set(key, false); // 순환 막기
    let ok = trees.every((t) => { const n = t.get(rel); return !!n && (n.type === 'TEXT' || n.type === 'FRAME'); });
    if (ok) {
      const sz = trees.map((t) => sizingOf(t.get(rel), ax));
      if (sz.every((x) => x === 'HUG')) ok = true;
      else if (sz.every((x) => x === 'HUG' || x === 'FILL')) {
        if (rel === '') ok = true;
        else { const p = parentRel(rel)!; ok = differs(p, ax) && (content(p, ax) || textCell(p, ax)); }
      } else ok = false;
    }
    memo.set(key, ok);
    return ok;
  };
  const textCell = (rel: string, ax: Ax): boolean => {
    if (rel !== '' && trees.every((t) => t.get(rel)?.type === 'TEXT')) return true;
    if (textOnlyFrame(rel)) return true;
    return content(rel, ax);
  };
  return { differs, textCell, content };
}
/** 글 크기 칸인 size 칸의 경로(§3.11 ③) — 다른 축이 모두 글 크기 차이. 옛 스냅샷(mapFields 없음)은 빈 집합. */
export function textSizeRels(snap: FrameSnapshot, members: LayerPath[], cells: DiffCell[]): Set<string> {
  const out = new Set<string>();
  if (!snap.mapFields) return out;
  const trees = members.map((m) => subtree(snap, m));
  const j = textSizeJudge(trees);
  for (const c of cells) if (c.kind === 'size' && AXES.every((ax) => !j.differs(c.rel, ax) || j.textCell(c.rel, ax))) out.add(c.rel);
  return out;
}

/* ---------- 색 이름(B.138 §3.9 ③) ---------- */
/** hex(#RRGGBB) → 기본 색 이름. HSL(CSS 표준) · 색상은 반올림한 정수 °, 투명도는 보지 않음. */
export function colorName(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  if (!m) return 'Color';
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (sat * 100 < 12) return l * 100 >= 92 ? 'White' : l * 100 <= 12 ? 'Black' : 'Gray';
  let h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = Math.round(h * 60); if (h < 0) h += 360; if (h === 360) h = 0;
  const T: [number, string][] = [[14, 'Red'], [40, 'Orange'], [65, 'Yellow'], [90, 'Lime'], [150, 'Green'], [175, 'Teal'], [200, 'Cyan'], [250, 'Blue'], [275, 'Indigo'], [300, 'Purple'], [340, 'Pink'], [360, 'Red']];
  return T.find(([up]) => h <= up)![1];
}
/** 첫 보이는 채움이 단색이면 hex, 아니면 null(그라데이션 · 사진 · 채움 없음). */
const solidHex = (n: SnapNode | undefined): string | null => { const p = (n?.fills ?? []).find((f) => f.visible); return p && p.kind === 'solid' && p.hex ? p.hex.toUpperCase() : null; };
/** §3.9 ③ — 이름 축이 0일 때 색 자리 하나가 멤버마다 모두 다른 단색이면 Color 축. */
function colorAxis(snap: FrameSnapshot, members: LayerPath[], cells: DiffCell[]): CgGroup['axes'][number] | null {
  const trees = members.map((m) => subtree(snap, m));
  const cand = cells.filter((c) => c.kind === 'fill').map((c) => ({ c, hexes: trees.map((t) => solidHex(t.get(c.rel))) }))
    .filter(({ hexes }) => hexes.every(Boolean) && new Set(hexes).size === hexes.length);
  if (!cand.length) return null;
  const depth = (rel: string): number => (rel === '' ? 0 : rel.split('.').length);
  const order = [...trees[0].keys()];
  cand.sort((a, b) => depth(a.c.rel) - depth(b.c.rel) || order.indexOf(a.c.rel) - order.indexOf(b.c.rel));
  const seen = new Map<string, number>();
  const byMember = cand[0].hexes.map((h) => { const nm = colorName(h!); const k = (seen.get(nm) ?? 0) + 1; seen.set(nm, k); return k > 1 ? `${nm} ${k}` : nm; });
  return { axis: 'Color', values: [...byMember], byMember };
}

/* ---------- 묶음 ---------- */
/** 부모 노드 이름 경로(루트 제외 — 루트는 같은 컨테이너라 늘 같음). */
function parentNamePath(byKey: Map<string, SnapNode>, p: LayerPath): string {
  const names: string[] = [];
  for (let i = 1; i < p.length; i++) names.push(byKey.get(pathKey(p.slice(0, i)))?.name ?? '?');
  return names.join(' › ');
}

/** 같은 지문의 후보를 이름 모양으로 나눈다 — 단계 2 이상은 단계 수마다, 단계 1은 부모 이름 경로마다. */
function buckets(snap: FrameSnapshot, cands: CgCandidate[]): CgCandidate[][] {
  const byKey = new Map(snap.nodes.map((n) => [pathKey(n.path), n]));
  const map = new Map<string, CgCandidate[]>();
  for (const c of cands) {
    if (c.status === 'held' && c.reasons.includes('insideComponent')) continue; // 기존 Component 안은 묶지 않음
    const lv = nameLevels(c.name).length;
    const shape = lv >= 2 ? `n${lv}` : `p:${parentNamePath(byKey, c.path)}`;
    const k = `${c.fingerprint}#${shape}`;
    (map.get(k) ?? map.set(k, []).get(k)!).push(c);
  }
  return [...map.values()].filter((b) => b.length >= 2);
}

/** B.159 §3.11 ④ ⑤ ⑥ ⑦ — swap 묶음에 붙는 값(사진 경로 · 기본 멤버 · 모양 바뀜 · 루트 크기 비교 뺄 축). */
function swapExtras(snap: FrameSnapshot, members: LayerPath[], ntCells: DiffCell[], tsz: Set<string>): Pick<CgGroup, 'photoRels' | 'defaultIndex' | 'reshape' | 'sizeFree' | 'sizeRels'> {
  const out: Pick<CgGroup, 'photoRels' | 'defaultIndex' | 'reshape' | 'sizeFree' | 'sizeRels'> = {};
  const photo = [...new Set(ntCells.filter((c) => c.kind === 'image').map((c) => c.rel))];
  if (photo.length) out.photoRels = photo;
  const tcells = ntCells.filter((c) => c.kind === 'size' && tsz.has(c.rel));
  if (!tcells.length) return out;
  out.sizeRels = [...new Set(tcells.map((c) => c.rel))];
  const sig = members.map((_, i) => tcells.map((c) => c.part[i]).join(','));
  const count = new Map<string, number>();
  for (const x of sig) count.set(x, (count.get(x) ?? 0) + 1);
  const top = Math.max(...count.values());
  const trees = members.map((m) => subtree(snap, m));
  const icons = iconRels(snap, members[0]);
  const j = textSizeJudge(trees);
  const reshapeFor = (def: number): CgReshape => {
  const D = trees[def];
  const reshape: CgReshape = [];
  trees.forEach((t, i) => {
    if (i === def) return;
    const items: ReshapeItem[] = [];
    for (const ax of AXES) { // 루트 크기
      const a = t.get('')!.size[ax]; const b = D.get('')!.size[ax];
      if (a !== b) items.push({ kind: 'size', layer: t.get('')!.name, root: true, axis: ax, from: a, to: b });
    }
    for (const c of tcells) {
      if (c.rel === '' || c.part[i] === c.part[def]) continue;
      const n = t.get(c.rel); const dn = D.get(c.rel);
      if (!n || !dn) continue;
      for (const ax of AXES) {
        if (n.size[ax] === dn.size[ax]) continue;
        const sz = sizingOf(n, ax);
        const wrap = n.type === 'TEXT' && ax === 'w' && n.size.w > dn.size.w;
        if ((sz === undefined || sz === 'FIXED') || wrap) items.push({ kind: 'size', layer: n.name, axis: ax, from: n.size[ax], to: dn.size[ax], ...(wrap ? { wrap: true as const } : {}) });
      }
    }
    for (const [rel, dn] of D) { // 자리(아이콘 안쪽 · 루트 뺌)
      if (rel === '' || underRel(rel, icons)) continue;
      const n = t.get(rel);
      if (!n?.pos || !dn.pos) continue;
      const d = Math.max(Math.abs(n.pos.x - dn.pos.x), Math.abs(n.pos.y - dn.pos.y));
      if (d) items.push({ kind: 'move', layer: n.name, d });
    }
    if (items.length) reshape.push({ member: i, items });
  });
  return reshape;
  };
  // 기본 카드(§3.11 ④ · CG59-D5) = 글 크기 다수 쪽 멤버 가운데 바뀌는 카드가 가장 적은 것, 같으면 나무 순서 앞
  let def = -1; let reshape: CgReshape = [];
  sig.forEach((x, i) => {
    if (count.get(x) !== top || (def >= 0 && !reshape.length)) return; // 바뀌는 카드 0이면 더 볼 것 없음
    const r = reshapeFor(i);
    if (def < 0 || r.length < reshape.length) { def = i; reshape = r; }
  });
  if (def) out.defaultIndex = def;
  if (reshape.length) out.reshape = reshape;
  const free = (ax: Ax): boolean => trees.every((t) => { const x = sizingOf(t.get(''), ax); return x === 'HUG' || x === 'FILL'; }) && tcells.some((c) => j.differs(c.rel, ax));
  const sf = { w: free('w'), h: free('h') };
  if (sf.w || sf.h) out.sizeFree = sf;
  return out;
}

export function groupCandidates(snap: FrameSnapshot, cands: CgCandidate[]): CgGroup[] {
  const byKey = new Map(snap.nodes.map((n) => [pathKey(n.path), n]));
  const groups: CgGroup[] = [];
  for (const b of buckets(snap, cands)) {
    const members = b.map((c) => c.path);
    const names = b.map((c) => c.name);
    const levels = names.map(nameLevels);
    const evidence: CgEvidence[] = [];
    // ① 이름 패턴
    let pattern: string | undefined;
    const axes: CgGroup['axes'] = [];
    const lv = levels[0].length;
    if (lv >= 2 && levels.every((l) => l.length === lv)) {
      const bases = new Set(levels.map((l) => l[0]));
      if (bases.size > 1) {
        evidence.push({ kind: 'namePattern', verdict: 'conflict', detail: [...bases].join(' ≠ ') });
      } else {
        const parts: string[] = [levels[0][0]];
        let axisPos = 0;
        for (let i = 1; i < lv; i++) {
          const hits = levels.map((l) => levelAxis(l[i]));
          const axis = hits[0]?.[0];
          const ok = !!axis && hits.every((h) => h && h[0] === axis) && !axes.some((a) => a.axis === axis);
          const distinct = new Set(levels.map((l) => l[i]));
          if (ok && distinct.size > 1) {
            const byMember = hits.map((h) => h![1]);
            let values = [...new Set(byMember)];
            if (axis === 'Size') values = values.sort((x, y) => SIZE_ORDER.indexOf(x) - SIZE_ORDER.indexOf(y));
            axes.push({ axis: axis!, values, byMember });
            parts.push(`{${axis}}`);
            axisPos++;
          } else parts.push(distinct.size === 1 ? levels[0][i] : '…');
        }
        pattern = parts.join(' / ');
        evidence.push(axisPos ? { kind: 'namePattern', verdict: 'support', detail: pattern } : { kind: 'namePattern', verdict: 'none', detail: 'noAxisWords' });
      }
    } else {
      evidence.push({ kind: 'namePattern', verdict: 'none', detail: 'singleLevel' });
    }
    // ② 부모 경로
    const parents = new Set(members.map((m) => pathKey(m.slice(0, -1))));
    const parentNames = new Set(members.map((m) => parentNamePath(byKey, m)));
    if (parents.size === 1) {
      const p = members[0].slice(0, -1);
      evidence.push({ kind: 'parentPath', verdict: 'support', detail: byKey.get(pathKey(p))?.name ?? '' });
    } else if (parentNames.size === 1) {
      evidence.push({ kind: 'parentPath', verdict: 'support', detail: [...parentNames][0] });
    } else evidence.push({ kind: 'parentPath', verdict: 'none', detail: '' });
    // ③ 속성 차이 — 같은 경로 · 같은 필드 묶음에서 일관되면 지지, 멤버마다 다른 경로 · 필드에 흩어지면 충돌.
    //    글자만 다르거나 차이가 없으면 지지하지 않음(VAR-005).
    const cells = diffCells(snap, members);
    const ntCells = cells.filter((c) => c.kind !== 'text');
    // B.159 §3.11 ① — 사진은 흩어짐 판정에 넣지 않고, 이름 근거가 지지가 아닐 때만 근거로 센다
    const nameSupport = evidence.some((e) => e.kind === 'namePattern' && e.verdict === 'support');
    const evCells = nameSupport ? ntCells.filter((c) => c.kind !== 'image') : ntCells;
    const scatterCells = ntCells.filter((c) => c.kind !== 'image');
    const scattered = scatteredKinds(scatterCells);
    const detailOf = (ds: { kind: DiffKind; kinds: number }[]): string => ds.map((d) => `${d.kind}:${d.kinds}`).join(',');
    if (!evCells.length) evidence.push({ kind: 'propDiff', verdict: 'none', detail: cells.length ? 'textOnly' : 'same' });
    else if (scattered.length) evidence.push({ kind: 'propDiff', verdict: 'conflict', detail: detailOf(cellsToDiffs(scatterCells.filter((c) => scattered.includes(c.kind)))) });
    else evidence.push({ kind: 'propDiff', verdict: 'support', detail: detailOf(cellsToDiffs(evCells)) });

    // B.159 §3.11 ⑤ — Component 하나 후보: 글 · 글 크기 칸을 빼면 아이콘 · 사진뿐(흩어짐도 그 둘 · 글 크기 칸을 빼고 봄)
    const tsz = textSizeRels(snap, members, ntCells);
    const isTsz = (c: DiffCell): boolean => c.kind === 'size' && tsz.has(c.rel);
    const oneCells = ntCells.filter((c) => !isTsz(c));
    const swapCand = !axes.length && oneCells.length > 0 && oneCells.every((c) => c.kind === 'icon' || c.kind === 'image')
      && !scatteredKinds(scatterCells.filter((c) => !isTsz(c))).length && !evidence.some((e) => e.kind === 'namePattern' && e.verdict === 'conflict');
    const pd = evidence.findIndex((e) => e.kind === 'propDiff');
    if (swapCand && evidence[pd].verdict === 'conflict') evidence[pd] = { kind: 'propDiff', verdict: 'support', detail: detailOf(cellsToDiffs(evCells)) }; // 글 크기 때문에만 생긴 충돌

    const support = evidence.filter((e) => e.verdict === 'support').length;
    const conflict = evidence.some((e) => e.verdict === 'conflict');
    const changed = b.some((c) => c.reasons.includes('changed'));
    if (!conflict && support < 2 && !changed) continue; // 근거 부족 — 각자 단일(GROUP-006)
    // B.138 §3.9 ③ · ⑥ — 이름 축 0 · 근거 2+ · 충돌 0일 때만
    let colorSet = false;
    let swapOnly = false;
    if (!axes.length && !conflict && !changed && support >= 2) {
      const ax = colorAxis(snap, members, ntCells);
      if (ax) { axes.push(ax); colorSet = true; }
      else if (swapCand) swapOnly = true;
    }
    const iconSlots = colorSet || swapOnly ? [...new Set(ntCells.filter((c) => c.kind === 'icon').map((c) => c.rel))].map((rel) => ({ rel, keys: members.map((m) => snapIconKey(subtree(snap, m), rel)) })) : [];
    // 조합(늘 계산 — 축이 없으면 1/1)
    const total = axes.reduce((p, a) => p * a.values.length, 1);
    const combos = members.map((_, i) => axes.map((a) => a.byMember[i]!));
    const seen = new Map<string, number>();
    for (const c of combos) seen.set(c.join('\u0000'), (seen.get(c.join('\u0000')) ?? 0) + 1);
    const missing: string[][] = [];
    const walk = (i: number, acc: string[]): void => {
      if (i === axes.length) { if (!seen.has(acc.join('\u0000'))) missing.push(acc); return; }
      for (const v of axes[i].values) walk(i + 1, [...acc, v]);
    };
    if (axes.length) walk(0, []);
    const dupes = [...seen.values()].filter((n) => n > 1).reduce((s, n) => s + n, 0);
    const g: CgGroup = {
      label: '',
      members,
      fingerprint: b[0].fingerprint,
      evidence,
      status: 'set',
      ...(pattern ? { pattern } : {}),
      axes,
      diffs: cellsToDiffs(cells.filter((c) => !coveredByAxis(c, axes))), // 축으로 만들지 못한 차이(VAR-008 — "차이:" 줄)
      combos: { total, found: axes.length ? seen.size : 1, missing, dupes: axes.length ? dupes : 0 },
      ...(colorSet ? { colorAxis: true as const } : {}),
      ...(iconSlots.length ? { iconSlots } : {}),
    };
    if (changed) g.heldWhy = 'changed';
    else if (conflict) g.heldWhy = 'conflict';
    else if (swapOnly) { g.status = 'swap'; Object.assign(g, swapExtras(snap, members, ntCells, tsz)); } // §3.9 ⑥ · §3.11 ⑤
    else if (!axes.length) g.heldWhy = 'noAxis';
    if (g.heldWhy) { g.status = 'held'; g.label = names.join(' · '); }
    else g.label = levels[g.defaultIndex ?? 0][0]; // 이름 1단계 묶음은 기본 멤버 이름(§3.9 ⑦ · §3.11 ④)
    groups.push(g);
  }
  return groups;
}

/** Set 후보의 멤버가 아닌 done 후보(보류 묶음의 멤버는 여기에 든다). */
export function singleCandidates(cands: CgCandidate[], groups: CgGroup[]): LayerPath[] {
  const inSet = new Set(groups.filter((g) => g.status === 'set' || g.status === 'swap').flatMap((g) => g.members.map(pathKey)));
  return cands.filter((c) => c.status === 'done' && !inSet.has(pathKey(c.path))).map((c) => c.path);
}

