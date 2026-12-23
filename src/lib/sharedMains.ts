/* 한 읽기의 메인 모으기를 함께 쓰기(ia-v4 §7 "읽기 속도" SP-D4).
   선택 탭의 한 읽기는 텍스트 스타일 미리보기(pts)와 찾기(find — APPLY preview)를 같은 reqId · 같은 nodeIds로 보낸다.
   먼저 온 쪽이 시작한 진행 중 작업을 나중 쪽이 그대로 받는다(순서 무관). 둘 다 받았거나 다른 reqId · nodeIds가 오면 버린다.
   함께 쓰는 모으기는 취소하지 않는다. reqId가 없으면 나누지 않는다. */
export type SharedWho = 'pts' | 'find';
export function createSharedRead<T, A>(collect: (arg: A) => Promise<T>): (reqId: number | undefined, nodeIds: readonly string[] | undefined, who: SharedWho, arg: A) => Promise<T> {
  let cur: { reqId: number; key: string; p: Promise<T>; pts: boolean; find: boolean } | null = null;
  return (reqId: number | undefined, nodeIds: readonly string[] | undefined, who: SharedWho, arg: A): Promise<T> => {
    if (reqId == null) return collect(arg);
    const key = (nodeIds ?? []).join(',');
    if (!cur || cur.reqId !== reqId || cur.key !== key) cur = { reqId, key, p: collect(arg), pts: false, find: false };
    const s = cur;
    s[who] = true;
    if (s.pts && s.find) cur = null;
    return s.p;
  };
}
