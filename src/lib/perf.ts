/* B.149 측정판 — 단계별 시간을 콘솔에 찍는다(병합하지 않는 진단용 브랜치).
   본체 · UI 둘 다 같은 모양: "[DSL perf] <쪽> t=<시각 끝 6자리> +<시작 뒤 ms> <이름> (<걸린 ms>)" — t로 두 쪽 순서를 맞춘다. */
const t0 = Date.now();
let side = 'code';
export function perfSide(s: string): void {
  side = s;
}
export function perfLog(label: string, ms?: number): void {
  const now = Date.now();
  // eslint-disable-next-line no-console
  console.log(`[DSL perf] ${side} t=${now % 1000000} +${now - t0}ms ${label}${ms != null ? ` (${ms}ms)` : ''}`);
}
export async function perfTime<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const s = Date.now();
  try {
    return await fn();
  } finally {
    perfLog(label, Date.now() - s);
  }
}
