/* ============================================================
   component/group.ts — Set 묶음 근거 · Variant 제안(순수)
   docs/component-system/generator.md §3.1 ⓒ Set 묶음(GROUP · Q4 A) · ⓓ Variant 제안(VAR · G-1).
   구조가 같은 후보끼리만 보고, 독립 근거(이름 패턴 · 부모 경로 · 속성 차이) 2개 이상 · 충돌 0 · 축 1개 이상이면 Set 후보.
   충돌이면 보류(conflict), 근거 2개 이상인데 축이 없으면 보류(noAxis), 멤버가 읽는 중 바뀌었으면 보류(changed).
   빠진 조합은 목록에만 둔다 — 만들지 않는다(G-1).
   ============================================================ */

import type { CgAxis, CgCandidate, CgEvidence, CgGroup, DiffKind, FrameSnapshot, LayerPath, SnapNode } from './model';
import { pathKey } from './scan';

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
};
const DIFF_ORDER: DiffKind[] = ['size', 'fill', 'stroke', 'visible', 'instanceMain', 'text'];
/** 차이 난 칸 하나 — 상대 경로 하나 · 필드 하나에서 멤버마다의 값 번호(같은 값 = 같은 번호). */
export type DiffCell = { kind: DiffKind; rel: string; part: number[]; kinds: number };
export function diffCells(snap: FrameSnapshot, members: LayerPath[]): DiffCell[] {
  const trees = members.map((m) => subtree(snap, m));
  const cells: DiffCell[] = [];
  for (const kind of DIFF_ORDER) {
    for (const rel of trees[0].keys()) {
      const ids = new Map<string, number>();
      const part = trees.map((t) => { const n = t.get(rel); const v = n ? FIELD[kind](n) : '∅'; if (!ids.has(v)) ids.set(v, ids.size); return ids.get(v)!; });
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
/** 멤버 사이 차이 — 필드마다 값 종류 수(2 이상만). 같은 지문이므로 상대 경로가 모두 있다. */
export function memberDiffs(snap: FrameSnapshot, members: LayerPath[]): { kind: DiffKind; kinds: number }[] {
  return cellsToDiffs(diffCells(snap, members));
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
    const scattered = scatteredKinds(ntCells);
    const detailOf = (ds: { kind: DiffKind; kinds: number }[]): string => ds.map((d) => `${d.kind}:${d.kinds}`).join(',');
    if (!ntCells.length) evidence.push({ kind: 'propDiff', verdict: 'none', detail: cells.length ? 'textOnly' : 'same' });
    else if (scattered.length) evidence.push({ kind: 'propDiff', verdict: 'conflict', detail: detailOf(cellsToDiffs(ntCells.filter((c) => scattered.includes(c.kind)))) });
    else evidence.push({ kind: 'propDiff', verdict: 'support', detail: detailOf(cellsToDiffs(ntCells)) });

    const support = evidence.filter((e) => e.verdict === 'support').length;
    const conflict = evidence.some((e) => e.verdict === 'conflict');
    const changed = b.some((c) => c.reasons.includes('changed'));
    if (!conflict && support < 2 && !changed) continue; // 근거 부족 — 각자 단일(GROUP-006)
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
    };
    if (changed) g.heldWhy = 'changed';
    else if (conflict) g.heldWhy = 'conflict';
    else if (!axes.length) g.heldWhy = 'noAxis';
    if (g.heldWhy) { g.status = 'held'; g.label = names.join(' · '); }
    else g.label = levels[0][0];
    groups.push(g);
  }
  return groups;
}

/** Set 후보의 멤버가 아닌 done 후보(보류 묶음의 멤버는 여기에 든다). */
export function singleCandidates(cands: CgCandidate[], groups: CgGroup[]): LayerPath[] {
  const inSet = new Set(groups.filter((g) => g.status === 'set').flatMap((g) => g.members.map(pathKey)));
  return cands.filter((c) => c.status === 'done' && !inSet.has(pathKey(c.path))).map((c) => c.path);
}

