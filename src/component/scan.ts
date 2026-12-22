/* ============================================================
   component/scan.ts — Component 후보 찾기(순수 · 입력은 FrameSnapshot)
   docs/component-system/generator.md §3.1 ⓐ 노드 분류 · ⓑ 구조 지문 · ⓖ 분석 상태(SCAN · STRUCT).
   선택한 Frame(루트)은 분석 컨테이너 — 후보가 아니다(SCAN-001). 루트 아래 모든 깊이의 FRAME이 후보(SCAN-002–004).
   ============================================================ */

import { isIconFrame, type LikeNode } from '../lib/componentLike';
import type { CgCandidate, FrameSnapshot, LayerPath, SnapNode } from './model';

export const pathKey = (p: LayerPath): string => p.join('.');
export const isUnder = (p: LayerPath, anc: LayerPath): boolean => p.length > anc.length && anc.every((v, i) => p[i] === v);
export const samePath = (a: LayerPath, b: LayerPath): boolean => a.length === b.length && a.every((v, i) => v === b[i]);

/** 스냅샷 경로로 자식을 다시 이어 LikeNode로(아이콘 판정). */
export function likeTree(nodes: SnapNode[]): Map<string, LikeNode> {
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

/** 아이콘 판정 대상(FRAME · GROUP — 후보는 FRAME만, GROUP 아이콘은 Boolean만). */
export function iconPaths(snap: FrameSnapshot): LayerPath[] {
  const like = likeTree(snap.nodes);
  const out: LayerPath[] = [];
  for (const n of snap.nodes) {
    if (!n.path.length || n.insideInstance || n.changed) continue;
    if (out.some((r) => isUnder(n.path, r))) continue; // 아이콘 안의 아이콘은 보지 않음
    if ((n.type === 'FRAME' || n.type === 'GROUP') && isIconFrame(like.get(pathKey(n.path))!)) out.push(n.path);
  }
  return out;
}

/**
 * 구조 지문(§3.1 ⓑ · STRUCT) — 후보 아래 레이어의 type · 계층 · 자식 수 · 형제 순서. 이름 · 크기 · 색 · 글자 · 보이기 · 오토 레이아웃 · 메인은 넣지 않는다.
 * B.138 §3.9 ① — 후보 **아래**의 아이콘(FRAME · GROUP — iconPaths)은 `ICON` 한 칸으로 쓰고 안으로 들어가지 않는다. 아이콘 자신의 지문은 그대로(안쪽 벡터까지).
 */
export function fingerprints(snap: FrameSnapshot): Map<string, string> {
  const kids = new Map<string, SnapNode[]>();
  for (const n of snap.nodes) {
    if (!n.path.length) continue;
    const k = pathKey(n.path.slice(0, -1));
    (kids.get(k) ?? kids.set(k, []).get(k)!).push(n);
  }
  const icons = new Set(iconPaths(snap).map(pathKey));
  const memo = new Map<string, string>();
  const order = (k: string): SnapNode[] => (kids.get(k) ?? []).slice().sort((a, b) => a.path[a.path.length - 1] - b.path[b.path.length - 1]);
  const inner = (n: SnapNode): string => (icons.has(pathKey(n.path)) ? 'ICON' : full(n));
  const full = (n: SnapNode): string => {
    const k = pathKey(n.path);
    const hit = memo.get(k);
    if (hit !== undefined) return hit;
    const ch = order(k);
    const out = ch.length ? `${n.type}(${ch.map(inner).join(',')})` : n.type;
    memo.set(k, out);
    return out;
  };
  for (const n of snap.nodes) full(n);
  return memo;
}

/** 후보 찾기(§3.1 ⓐ). 루트는 넣지 않는다. 숨김 · 잠금은 빼는 이유가 아니다(조상까지 따라간 상태를 적음) — 단 적용한 원본과 그 아래는 뺀다(B.138 §3.9 ⑭). */
export function scanCandidates(snap: FrameSnapshot): CgCandidate[] {
  const byKey = new Map(snap.nodes.map((n) => [pathKey(n.path), n]));
  const fps = fingerprints(snap);
  const icons = new Set(iconPaths(snap).map(pathKey));
  const anc = (n: SnapNode, pick: (a: SnapNode) => boolean): boolean => {
    for (let i = 0; i <= n.path.length; i++) {
      const a = byKey.get(pathKey(n.path.slice(0, i)));
      if (a && pick(a)) return true;
    }
    return false;
  };
  const changedUnder = (n: SnapNode): boolean => snap.nodes.some((x) => x.changed && (samePath(x.path, n.path) || isUnder(x.path, n.path)));
  const out: CgCandidate[] = [];
  for (const n of snap.nodes) {
    if (!n.path.length || n.insideInstance || n.type !== 'FRAME') continue;
    if (anc(n, (a) => !!a.applied)) continue; // B.138 §3.9 ⑭ — 적용한 원본과 그 아래는 후보 아님
    const reasons: CgCandidate['reasons'] = [];
    if (n.insideComponent) reasons.push('insideComponent');
    if (changedUnder(n)) reasons.push('changed');
    out.push({
      path: n.path,
      ...(n.id ? { nodeId: n.id } : { dupRisk: true }),
      name: n.name,
      icon: icons.has(pathKey(n.path)),
      hidden: anc(n, (a) => !a.visible),
      locked: anc(n, (a) => !!a.locked),
      children: [],
      fingerprint: fps.get(pathKey(n.path)) ?? n.type,
      status: reasons.length ? 'held' : 'done',
      reasons,
    });
  }
  // 바뀐 노드 자신(type을 모름)도 후보 자리였을 수 있다 — FRAME으로 확인할 수 없으므로 후보로 세지 않는다.
  // 포함 관계(SCAN-007 · 008) — 가장 가까운 부모 후보 · 바로 아래 자식 후보
  for (const c of out) {
    let best: CgCandidate | undefined;
    for (const p of out) if (isUnder(c.path, p.path) && (!best || p.path.length > best.path.length)) best = p;
    if (best) { c.parent = best.path; best.children.push(c.path); }
  }
  return out;
}
