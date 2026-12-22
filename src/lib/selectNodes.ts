/* ============================================================
   selectNodes.ts — 레이어 고르기(SELECT_NODES · SELECT_VAR_USERS)의 부모 · 자식 겹침 (ia-v4 §4.1 "소수 줄(B.140)" SD-D7, 순수)
   Figma는 부모와 그 안쪽 레이어를 함께 고르면 부모만 남긴다 — 고칠 레이어를 찾으려는 단추이므로
   목록 안 다른 레이어의 조상인 레이어는 빼고 안쪽 레이어만 고른다.
   ============================================================ */

/** 목록 안 다른 레이어의 조상인 레이어를 뺀다(순서 그대로). parentOf는 위로 올라가는 부모(없으면 null). */
export function dropAncestors<T>(nodes: readonly T[], idOf: (n: T) => string, parentOf: (n: T) => T | null): T[] {
  const ids = new Set(nodes.map(idOf));
  const ancestors = new Set<string>();
  for (const n of nodes) {
    for (let p = parentOf(n); p; p = parentOf(p)) {
      const id = idOf(p);
      if (ids.has(id)) ancestors.add(id);
    }
  }
  return ancestors.size ? nodes.filter((n) => !ancestors.has(idOf(n))) : nodes.slice();
}
