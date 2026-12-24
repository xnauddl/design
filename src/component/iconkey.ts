/* ============================================================
   component/iconkey.ts — 아이콘 열쇠(B.138 §3.9 ② — 순수, figma 전역 없음)
   같은 함수를 분석(read.ts — 살아 있는 노드) · 만들기 · 적용에서 함께 쓴다.
   열쇠 = 자기 크기(w×h, 소수 둘째) + 안쪽 노드마다(상대 위치 · 크기 · type · 채움 · 선 · 벡터 모양 해시 · 불리언 연산 · 꼭짓점 수).
   채움 · 선은 그라데이션 정지점 · 방향 · 이미지 hash도 넣는다(B.158 ia-v4 §2.27 FX-D3 — 단색 글은 그대로).
   이름은 넣지 않는다 — 이름만 다른 같은 그림은 같은 아이콘.
   ============================================================ */

/** B.138 §3.9 ⑤ — Icon Component 표시(pluginData 값 = iconKey). */
export const GEN_ICON_KEY = 'dsl.cg.genIcon';

/** 열쇠를 만들 때 읽는 노드 모양(Figma SceneNode가 이 모양을 만족). */
export interface IconKeyNode {
  type: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  visible?: boolean;
  fills?: unknown;
  strokes?: unknown;
  strokeWeight?: unknown;
  vectorPaths?: unknown;
  booleanOperation?: unknown;
  pointCount?: unknown;
  children?: readonly IconKeyNode[];
}

const r2 = (v: unknown): string => (typeof v === 'number' ? String(Math.round(v * 100) / 100) : '');
/** 짧은 해시(FNV-1a 32비트) — 긴 경로 글을 열쇠에 그대로 넣지 않으려고. */
export function hash32(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
/** B.158 FX-D3 — 그라데이션(정지점 색 · 위치 · 방향) · 이미지(hash · scaleMode) 꼬리. 단색 · 그 밖의 칠은 ''(열쇠 글이 고치기 전과 같게). */
const paintTail = (q: { type?: string; gradientStops?: unknown; gradientTransform?: unknown; imageHash?: unknown; scaleMode?: unknown }): string => {
  if (typeof q.type === 'string' && q.type.startsWith('GRADIENT_')) {
    const stops = Array.isArray(q.gradientStops)
      ? q.gradientStops.map((st) => { const x = st as { position?: number; color?: { r: number; g: number; b: number; a?: number } }; const c = x.color; return `${c ? `${r2(c.r)},${r2(c.g)},${r2(c.b)},${r2(c.a ?? 1)}` : ''}@${r2(x.position)}`; }).join(';')
      : '';
    const tf = Array.isArray(q.gradientTransform) ? (q.gradientTransform as unknown[]).flat().map(r2).join(',') : '';
    return `:g[${stops}][${tf}]`;
  }
  if (q.type === 'IMAGE') return `:i[${typeof q.imageHash === 'string' ? q.imageHash : ''}][${typeof q.scaleMode === 'string' ? q.scaleMode : ''}]`;
  return '';
};
const paintsKey = (v: unknown): string => {
  if (!Array.isArray(v)) return '';
  return v.filter((p) => p && (p as { visible?: boolean }).visible !== false).map((p) => {
    const q = p as { type?: string; color?: { r: number; g: number; b: number }; opacity?: number };
    const c = q.color ? `${r2(q.color.r)},${r2(q.color.g)},${r2(q.color.b)}` : '';
    return `${q.type ?? ''}:${c}:${r2(q.opacity ?? 1)}${paintTail(q)}`;
  }).join('|');
};
const pathsKey = (v: unknown): string => {
  if (!Array.isArray(v) || !v.length) return '';
  return hash32(v.map((p) => `${(p as { windingRule?: string }).windingRule ?? ''}:${(p as { data?: string }).data ?? ''}`).join(';'));
};

/** 아이콘 노드(살아 있는 Figma 노드 또는 같은 모양)의 열쇠. */
export function iconKeyOf(icon: IconKeyNode): string {
  const parts: string[] = [`${r2(icon.width)}x${r2(icon.height)}`];
  const walk = (n: IconKeyNode, depth: number): void => {
    for (const c of n.children ?? []) {
      parts.push([depth, c.type, r2(c.x), r2(c.y), r2(c.width), r2(c.height), c.visible === false ? 'h' : '', paintsKey(c.fills), paintsKey(c.strokes), r2(c.strokeWeight), pathsKey(c.vectorPaths), String(c.booleanOperation ?? ''), r2(c.pointCount)].join('/'));
      walk(c, depth + 1);
    }
  };
  walk(icon, 0);
  return parts.join('#');
}

/** Icon Component 이름(§3.9 ⑤) — "Icon / " + 레이어 이름의 마지막 `:` 뒤(비면 이름 전체 · 그래도 비면 "Icon"). */
export function iconCompName(layerName: string): string {
  const tail = layerName.slice(layerName.lastIndexOf(':') + 1).trim();
  const base = tail || layerName.trim();
  return base ? `Icon / ${base}` : 'Icon';
}
