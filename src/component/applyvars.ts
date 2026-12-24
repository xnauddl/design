/**
 * B.136 — 적용 때 변수 연결 옮기기 · 비교(docs/component-system/generator.md §8.3-3 · 4 · CG36-D1–D3).
 * 원본 · Instance를 같은 구조 순서로 짝지어(자식 수가 다르면 짧은 쪽까지) 비교 키의 연결을 원본에 맞추고,
 * 숨기기 전에 연결과 값이 같은지 본다. 바꾸는 것은 Instance뿐(원본 · Variant · 변수 불변).
 */
import { GEN_ICON_KEY } from './iconkey';

type AnyNode = SceneNode & { children?: readonly SceneNode[] };
type Rec = Record<string, unknown>;

/** 비교 키(B.109 매핑 필드의 Figma 키) — 이 순서로 다룬다(`strokeWeight`가 방향 넷보다 먼저). */
export const VAR_KEYS = [
  'width', 'height', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'itemSpacing',
  'topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius',
  'strokeWeight', 'strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight', 'fontSize',
] as const;
type VarKey = typeof VAR_KEYS[number];
const PAD = new Set<VarKey>(['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft']);
const SIDES = new Set<VarKey>(['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight']);
const CORNERS = new Set<VarKey>(['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']);

const r2 = (x: number): number => Math.round(x * 100) / 100;
const get = (n: AnyNode, k: string): unknown => { try { return (n as unknown as Rec)[k]; } catch { return undefined; } };
const has = (n: AnyNode, k: string): boolean => { try { return k in n; } catch { return false; } };

/** 키를 보는 조건(§8.3-3 — 원본 기준, `fieldsOf` 기준 + 예외). */
export function keysFor(t: AnyNode, i: AnyNode): VarKey[] {
  const out: VarKey[] = [];
  const lm = String(get(t, 'layoutMode') ?? 'NONE');
  const strokeOn = Array.isArray(get(t, 'strokes')) && (get(t, 'strokes') as Paint[]).some((p) => p && p.visible !== false);
  const sw = get(t, 'strokeWeight');
  for (const k of VAR_KEYS) {
    if (!has(t, k) || !has(i, k)) continue;
    if (k === 'width' || k === 'height') {
      if (t.type === 'TEXT') continue;
      const sizing = get(t, k === 'width' ? 'layoutSizingHorizontal' : 'layoutSizingVertical');
      if (sizing !== 'FIXED') continue;
    } else if (PAD.has(k)) {
      if (lm === 'NONE') continue;
    } else if (k === 'itemSpacing') {
      if ((lm !== 'HORIZONTAL' && lm !== 'VERTICAL') || get(t, 'primaryAxisAlignItems') === 'SPACE_BETWEEN') continue;
    } else if (k === 'strokeWeight') {
      if (!strokeOn || typeof sw !== 'number') continue; // 섞였으면 방향 넷만
    } else if (SIDES.has(k)) {
      if (!strokeOn) continue;
    } else if (k === 'fontSize') {
      if (t.type !== 'TEXT' || i.type !== 'TEXT') continue;
    } else if (CORNERS.has(k)) {
      // 0도 본다(조건 없음)
    }
    out.push(k);
  }
  return out;
}

const idsOf = (v: unknown): string[] => (Array.isArray(v) ? v : v ? [v] : []).map((a) => (a as VariableAlias)?.id).filter((x): x is string => typeof x === 'string');

interface Seg { start: number; end: number; size: number | null; id: string | null }
/** TEXT 글자 크기 구간(시작 · 끝 · 크기 · 변수 id 또는 null). 구간을 못 읽으면 노드 전체 하나로 본다. */
function textSegs(n: AnyNode): Seg[] {
  const t = n as unknown as TextNode;
  try {
    if (typeof t.getStyledTextSegments === 'function' && t.characters.length) {
      return t.getStyledTextSegments(['fontSize', 'boundVariables']).map((s) => ({
        start: s.start, end: s.end, size: typeof s.fontSize === 'number' ? r2(s.fontSize) : null,
        id: (s.boundVariables as { fontSize?: VariableAlias } | undefined)?.fontSize?.id ?? null,
      }));
    }
  } catch { /* 아래 */ }
  const fs = get(n, 'fontSize');
  const ids = idsOf((get(n, 'boundVariables') as Rec | undefined)?.fontSize);
  return [{ start: 0, end: -1, size: typeof fs === 'number' ? r2(fs) : null, id: ids.length === 1 ? ids[0] : ids.length ? ids.join(',') : null }];
}

/** 키 하나의 연결 서명 · 값 서명. */
function linkOf(n: AnyNode, k: VarKey): string {
  if (k === 'fontSize' && n.type === 'TEXT') return JSON.stringify(textSegs(n).map((s) => [s.start, s.end, s.id]));
  const ids = idsOf((get(n, 'boundVariables') as Rec | undefined)?.[k]);
  return JSON.stringify(ids);
}
function valueOf(n: AnyNode, k: VarKey): string {
  if (k === 'fontSize' && n.type === 'TEXT') return JSON.stringify(textSegs(n).map((s) => [s.start, s.end, s.size]));
  const v = get(n, k);
  return typeof v === 'number' ? String(r2(v)) : 'x';
}
/** 원본 연결 → 옮길 대상: null = 연결 없음 · string = 변수 하나 · undefined = 옮길 수 없음. */
function sourceOf(t: AnyNode, k: VarKey): string | null | undefined {
  if (k === 'fontSize' && t.type === 'TEXT') {
    const ids = new Set(textSegs(t).map((s) => s.id));
    if (ids.size !== 1) return undefined; // 서로 다른 변수 · 연결 섞임
    return [...ids][0];
  }
  const ids = [...new Set(idsOf((get(t, 'boundVariables') as Rec | undefined)?.[k]))];
  if (!ids.length) return null;
  return ids.length === 1 ? ids[0] : undefined;
}

async function isIconSpot(t: AnyNode, i: AnyNode): Promise<boolean> {
  if (i.type !== 'INSTANCE' || (t.type !== 'FRAME' && t.type !== 'GROUP')) return false;
  try { const m = await (i as InstanceNode).getMainComponentAsync(); return !!m && !!m.getPluginData(GEN_ICON_KEY); } catch { return false; }
}

async function loadFonts(i: AnyNode): Promise<void> {
  const t = i as unknown as TextNode;
  const fonts = t.characters.length ? t.getRangeAllFontNames(0, t.characters.length) : (t.fontName === figma.mixed ? [] : [t.fontName as FontName]);
  for (const f of fonts) await figma.loadFontAsync(f);
}

/** §8.3-3 — Instance 쪽 연결을 원본에 맞춘다(값 옮기기가 모두 끝난 뒤). 옮길 수 없으면 넘어간다(4번 비교가 잡음). */
export async function syncVarLinks(t: AnyNode, i: AnyNode, root = true): Promise<void> {
  if (!root && (await isIconSpot(t, i))) return; // B.138 Icon 자리와 그 안쪽은 보지 않음
  for (const k of keysFor(t, i)) {
    if (linkOf(t, k) === linkOf(i, k)) continue;
    const src = sourceOf(t, k);
    if (src === undefined) continue;
    try {
      const v = src === null ? null : await figma.variables?.getVariableByIdAsync?.(src);
      if (src !== null && !v) continue;
      if (k === 'fontSize') await loadFonts(i);
      (i as unknown as { setBoundVariable: (f: string, v: Variable | null) => void }).setBoundVariable(k, v ?? null);
    } catch { /* 4번 비교가 다르다고 보아 kept */ }
  }
  const a = t.children ?? [];
  const b = i.children ?? [];
  for (let x = 0; x < Math.min(a.length, b.length); x++) await syncVarLinks(a[x] as AnyNode, b[x] as AnyNode, false);
}

/** §8.3-4 — 비교 키마다 연결 · 값이 원본과 같은가. */
export async function sameVarLinks(t: AnyNode, i: AnyNode, root = true, sizeOk?: ReadonlySet<string>, rel = ''): Promise<boolean> {
  if (!root && (await isIconSpot(t, i))) return true;
  const free = !!sizeOk?.has(rel); // B.159 §3.11 ⑥ — 글 크기 칸: 폭 · 높이 값 차이는 받아들임(연결은 그대로 비교)
  for (const k of keysFor(t, i)) {
    if (linkOf(t, k) !== linkOf(i, k)) return false;
    if (free && (k === 'width' || k === 'height')) continue;
    if (valueOf(t, k) !== valueOf(i, k)) return false;
  }
  const a = t.children ?? [];
  const b = i.children ?? [];
  for (let x = 0; x < Math.min(a.length, b.length); x++) if (!(await sameVarLinks(a[x] as AnyNode, b[x] as AnyNode, false, sizeOk, rel ? `${rel}.${x}` : String(x)))) return false;
  return true;
}
