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
/** 누적 시간(같은 이름을 여러 번) — perfDump로 한 줄에 찍고 비운다. */
const acc = new Map<string, { ms: number; n: number }>();
export function perfAdd(name: string, ms: number): void {
  const a = acc.get(name) ?? { ms: 0, n: 0 };
  a.ms += ms;
  a.n++;
  acc.set(name, a);
}
export function perfSync<T>(name: string, fn: () => T): T {
  const s = Date.now();
  try {
    return fn();
  } finally {
    perfAdd(name, Date.now() - s);
  }
}
export async function perfAsync<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const s = Date.now();
  try {
    return await fn();
  } finally {
    perfAdd(name, Date.now() - s);
  }
}
export function perfDump(label: string): void {
  const parts = [...acc.entries()].sort((a, b) => b[1].ms - a[1].ms).map(([k, v]) => `${k}=${v.ms}ms/${v.n}`);
  acc.clear();
  perfLog(`${label} · ${parts.join(' ')}`);
}
