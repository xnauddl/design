/*
 * JSON 가져오기 — 읽기 · 견주기 순수 함수(docs/json-import.md §3 · §4 — B.128).
 * figma 없이 시험한다(dist/pure.mjs). 읽기 `parseImport`는 UI에서, 견주기 `classifyImport`는 플러그인에서 부른다.
 */
import { readWeightStyle, compareNameNum, exportModeKey } from './exporters';
import { numberTokenName } from './tokens';
import { textFieldOf } from './varKind';

/* ---------- 값 ---------- */
export type ImportValue =
  | { t: 'color'; r: number; g: number; b: number; a: number }
  | { t: 'num'; n: number }
  | { t: 'str'; s: string }
  | { t: 'bool'; b: boolean }
  | { t: 'alias'; target: string };
export type ImportKind = 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';
export type TextField = 'fontSize' | 'fontWeight' | 'fontFamily' | 'lineHeight' | 'letterSpacing';
export type ImportTier = 'global' | 'semantic';
/** 못 받는 사유 — i18n 키 + 자리 값(§8). */
export interface ImportReason {
  key: string;
  vars?: Record<string, string | number>;
}

/** 읽은 잎 하나(§3). 모드 세트 잎은 mode = 키. */
export interface ImportItem {
  id: string;
  name: string;
  set: string;
  /** null = 잎마다(§3.4 규칙 4) — 값이면 Global · 별칭이면 Semantic으로 이미 정해 둔다. */
  tier: ImportTier;
  mode: string | null;
  kind: ImportKind | null;
  value?: ImportValue;
  /** 글자 종류(§3.5 종류 · 이름 규칙) — 용도 · 칸 찾기. */
  field?: TextField | null;
  /** 굵기 잎(숫자 ↔ 글 견주기 — §3.5). */
  weight?: { w: number; italic: boolean };
  description?: string;
  bad?: ImportReason;
  /** 묶음 글자 토큰의 칸 별칭(§3.8) — 대상을 못 찾을 때만 줄이 된다. */
  fieldAlias?: boolean;
  /** 별칭 잎의 적힌 종류(§3.6 rsAliasType). */
  declared?: ImportKind;
}
/** 묶음 글자 토큰의 칸 항목(§3.8). */
export interface FieldItem {
  style: string;
  field: TextField;
  value: ImportValue;
  name: string;
  weight?: { w: number; italic: boolean };
}
export interface ImportReadError {
  key: 'import.errJson' | 'import.errMany' | 'import.errEmpty' | 'import.errSize' | 'import.errDeep';
  detail?: string;
}
export interface ParsedImport {
  items: ImportItem[];
  fields: FieldItem[];
  sets: number;
  overridden: number;
  error?: ImportReadError;
}

export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const IMPORT_MAX_ITEMS = 5000;
/** B.142 SE-D4 — 객체 · 배열 겹 한도(맨 위 값이 1겹). 실제 토큰 파일은 4–8겹. */
export const IMPORT_MAX_DEPTH = 64;

/** 객체 · 배열이 max겹을 넘는가 — 되부름 없이(스택) 센다. 아주 깊은 파일에서도 스택을 넘기지 않는다. */
export function tooDeep(v: unknown, max = IMPORT_MAX_DEPTH): boolean {
  const stack: [unknown, number][] = [[v, 1]];
  while (stack.length) {
    const [x, d] = stack.pop() as [unknown, number];
    if (!x || typeof x !== 'object') continue;
    if (d > max) return true;
    for (const c of Array.isArray(x) ? x : Object.values(x as Record<string, unknown>)) if (c && typeof c === 'object') stack.push([c, d + 1]);
  }
  return false;
}

/* ---------- 세트 역할(§3.4) ---------- */
const GLOBAL_WORDS = new Set(['global', 'primitive', 'primitives', 'core', 'base', 'foundation', 'foundations', 'ref', 'reference', 'palette']);
const SEMANTIC_WORDS = new Set(['semantic', 'alias', 'aliases', 'sys', 'system', 'theme', 'themes', 'brand', 'component', 'components']);
export interface SetRole {
  /** null = 잎마다(규칙 4). */
  tier: ImportTier | null;
  mode: string | null;
}
export function setRole(name: string | null): SetRole {
  if (name == null) return { tier: null, mode: null };
  const low = name.trim().toLowerCase();
  const m = /^(global|semantic)-(.+)$/.exec(low);
  if (m && !low.includes('/')) return { tier: m[1] as ImportTier, mode: m[2] };
  const segs = low.split('/').map((s) => s.trim());
  let tier: ImportTier | null = null;
  if (GLOBAL_WORDS.has(segs[0])) tier = 'global';
  else if (SEMANTIC_WORDS.has(segs[0])) tier = 'semantic';
  else if (segs.includes('light') || segs.includes('dark')) tier = 'semantic';
  if (!tier) return { tier: null, mode: null };
  return { tier, mode: segs.includes('dark') ? 'dark' : null };
}
const SET_NAME_RE = /^(global|semantic|typography|global-.+|semantic-.+)$/i;

/* ---------- 글자 종류 이름 규칙(§3.8 `fontFieldOfPath`) ---------- */
export function fontFieldOfPath(name: string): TextField | null {
  const words = name
    .split('/')
    .flatMap((seg) => seg.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[\s_-]+/))
    .map((w) => w.toLowerCase())
    .filter(Boolean);
  const one: Record<string, TextField> = { fontsize: 'fontSize', fontsizes: 'fontSize', lineheight: 'lineHeight', lineheights: 'lineHeight', letterspacing: 'letterSpacing', fontweight: 'fontWeight', fontweights: 'fontWeight', fontfamily: 'fontFamily', fontfamilies: 'fontFamily' };
  for (let i = 0; i < words.length; i++) {
    const a = words[i];
    const b = words[i + 1] ?? '';
    if (one[a]) return one[a];
    if (a === 'font' && /^sizes?$/.test(b)) return 'fontSize';
    if (a === 'font' && /^weights?$/.test(b)) return 'fontWeight';
    if (a === 'font' && /^(family|families)$/.test(b)) return 'fontFamily';
    if (a === 'line' && /^heights?$/.test(b)) return 'lineHeight';
    if (a === 'letter' && /^spacings?$/.test(b)) return 'letterSpacing';
  }
  return null;
}

/* ---------- 값 읽기(§3.5) ---------- */
const TYPE_ALIASES: Record<string, string> = {
  spacing: 'dimension', sizing: 'dimension', borderRadius: 'dimension', borderWidth: 'dimension', fontSizes: 'fontSize',
  fontWeights: 'fontWeight', fontFamilies: 'fontFamily', lineHeights: 'lineHeight', text: 'string', other: 'string',
};
const UNSUPPORTED = new Set(['shadow', 'gradient', 'border', 'transition', 'cubicBezier', 'strokeStyle', 'duration', 'boxShadow', 'composition', 'fontStyle']);
const FIELD_OF_TYPE: Record<string, TextField> = { fontSize: 'fontSize', fontWeight: 'fontWeight', fontFamily: 'fontFamily', lineHeight: 'lineHeight', letterSpacing: 'letterSpacing' };

const ALIAS_RE = /^\{([^{}]+)\}$/;
export function aliasTarget(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const m = ALIAS_RE.exec(v.trim());
  return m ? m[1].trim().split('.').join('/') : null;
}
const hasPartialAlias = (v: unknown): boolean => typeof v === 'string' && /\{[^{}]*\}/.test(v) && !ALIAS_RE.test(v.trim());

function parseHex(s: string): ImportValue | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
  const n = (i: number): number => parseInt(h.slice(i, i + 2), 16) / 255;
  return { t: 'color', r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 };
}
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number): number => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number): number => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}
function parseColor(v: unknown): ImportValue | null {
  if (typeof v === 'string') return parseHex(v);
  if (v && typeof v === 'object') {
    const o = v as { colorSpace?: string; components?: unknown[]; alpha?: number; hex?: string };
    const alpha = typeof o.alpha === 'number' ? o.alpha : 1;
    const c = Array.isArray(o.components) ? o.components : null;
    if (o.colorSpace === 'srgb' && c && c.length === 3 && c.every((x) => typeof x === 'number')) {
      const [r, g, b] = c as number[];
      return { t: 'color', r, g, b, a: alpha };
    }
    if (o.colorSpace === 'hsl' && c && c.length === 3 && c.every((x) => typeof x === 'number')) {
      const [h, s, l] = c as number[];
      const [r, g, b] = hslToRgb(h, s / 100, l / 100);
      return { t: 'color', r, g, b, a: alpha };
    }
    if (o.colorSpace === 'srgb' && typeof o.hex === 'string') {
      const x = parseHex(o.hex);
      if (x && x.t === 'color') return { ...x, a: alpha };
    }
  }
  return null;
}
/** 치수 — px 그대로 · rem/em × base · 단위 없는 숫자. null = 못 읽음(%, vw …). */
function parseDimension(v: unknown, base: number): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (v && typeof v === 'object') {
    const o = v as { value?: unknown; unit?: unknown };
    if (typeof o.value === 'number') {
      if (o.unit === 'px' || o.unit == null) return o.value;
      if (o.unit === 'rem' || o.unit === 'em') return o.value * base;
    }
    return null;
  }
  if (typeof v !== 'string') return null;
  const m = /^(-?\d*\.?\d+)\s*(px|rem|em)?$/i.exec(v.trim());
  if (!m) return null;
  const n = Number(m[1]);
  const u = (m[2] ?? 'px').toLowerCase();
  return u === 'px' ? n : n * base;
}
const isPercentLike = (v: unknown): boolean => typeof v === 'string' && /%$|^normal$/i.test(v.trim());
const showValue = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v) ?? String(v));

/** 잎 값 → Figma 종류 · 값(§3.5). */
const DECLARED: Record<string, ImportKind> = { color: 'COLOR', dimension: 'FLOAT', fontSize: 'FLOAT', number: 'FLOAT', opacity: 'FLOAT', fontWeight: 'FLOAT', lineHeight: 'FLOAT', letterSpacing: 'FLOAT', fontFamily: 'STRING', string: 'STRING', boolean: 'BOOLEAN' };
function readLeaf(rawType: string | undefined, v: unknown, base: number, path: string): Pick<ImportItem, 'kind' | 'value' | 'field' | 'weight' | 'bad' | 'declared'> {
  const type = rawType ? (TYPE_ALIASES[rawType] ?? rawType) : undefined;
  const target = aliasTarget(v);
  const field = (type && FIELD_OF_TYPE[type]) || fontFieldOfPath(path) || (textFieldOf(path, []) as TextField | null);
  if (target) return { kind: null, value: { t: 'alias', target }, field, ...(type && DECLARED[type] ? { declared: DECLARED[type] } : {}) };
  if (hasPartialAlias(v)) return { kind: null, bad: { key: 'import.rsValue', vars: { value: showValue(v) } } };
  const badValue = { kind: null, bad: { key: 'import.rsValue', vars: { value: showValue(v) } } };
  if (type && UNSUPPORTED.has(type)) return { kind: null, bad: { key: 'import.rsType', vars: { type } } };
  switch (type) {
    case 'color': {
      const c = parseColor(v);
      return c ? { kind: 'COLOR', value: c } : badValue;
    }
    case 'dimension':
    case 'fontSize': {
      const n = parseDimension(v, base);
      return n == null ? badValue : { kind: 'FLOAT', value: { t: 'num', n }, field: type === 'fontSize' ? 'fontSize' : field };
    }
    case 'number':
    case 'opacity': {
      if (typeof v === 'string' && /%$/.test(v.trim()) && type === 'opacity') {
        const n = Number(v.trim().slice(0, -1));
        return Number.isFinite(n) ? { kind: 'FLOAT', value: { t: 'num', n: n / 100 } } : badValue;
      }
      const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
      return Number.isFinite(n) ? { kind: 'FLOAT', value: { t: 'num', n }, field } : badValue;
    }
    case 'fontWeight': {
      const ws = typeof v === 'number' ? { weight: v, italic: false } : typeof v === 'string' ? readWeightStyle(v) : null;
      if (!ws) return badValue;
      return { kind: 'FLOAT', value: { t: 'num', n: ws.weight }, field: 'fontWeight', weight: { w: ws.weight, italic: ws.italic } };
    }
    case 'fontFamily': {
      const s = Array.isArray(v) ? v[0] : v;
      return typeof s === 'string' ? { kind: 'STRING', value: { t: 'str', s }, field: 'fontFamily' } : badValue;
    }
    case 'boolean':
      return typeof v === 'boolean' ? { kind: 'BOOLEAN', value: { t: 'bool', b: v } } : badValue;
    case 'string':
      return typeof v === 'string' ? { kind: 'STRING', value: { t: 'str', s: v }, field } : badValue;
    case 'lineHeight':
    case 'letterSpacing': {
      if (isPercentLike(v)) return { kind: null, bad: { key: 'import.rsPercent' } };
      const n = parseDimension(v, base);
      return n == null ? { kind: null, bad: { key: 'import.rsPercent' } } : { kind: 'FLOAT', value: { t: 'num', n }, field: type };
    }
    case undefined: {
      if (typeof v === 'boolean') return { kind: 'BOOLEAN', value: { t: 'bool', b: v } };
      if (typeof v === 'string' && v.trim().startsWith('#')) {
        const c = parseHex(v);
        return c ? { kind: 'COLOR', value: c } : badValue;
      }
      if (typeof v === 'number') return { kind: 'FLOAT', value: { t: 'num', n: v }, field };
      if (typeof v === 'string') {
        const n = /^-?\d*\.?\d+\s*px$/i.test(v.trim()) ? parseDimension(v, base) : null;
        if (n != null) return { kind: 'FLOAT', value: { t: 'num', n }, field };
        return { kind: 'STRING', value: { t: 'str', s: v }, field };
      }
      if (v && typeof v === 'object') {
        const c = parseColor(v);
        if (c) return { kind: 'COLOR', value: c };
      }
      return badValue;
    }
    default:
      return { kind: null, bad: { key: 'import.rsType', vars: { type: rawType ?? '' } } };
  }
}

/* ---------- 묶음 글자 토큰 칸(§3.8) ---------- */
const FIELD_KEYS: Record<string, TextField> = {
  fontFamily: 'fontFamily', fontFamilies: 'fontFamily', fontSize: 'fontSize', fontSizes: 'fontSize', fontWeight: 'fontWeight',
  fontWeights: 'fontWeight', lineHeight: 'lineHeight', lineHeights: 'lineHeight', letterSpacing: 'letterSpacing',
};
function readField(field: TextField, v: unknown, base: number): { value: ImportValue; name: string; weight?: { w: number; italic: boolean } } | null {
  switch (field) {
    case 'fontFamily': {
      const s = Array.isArray(v) ? v[0] : v;
      return typeof s === 'string' && s.trim() ? { value: { t: 'str', s }, name: `font-family/${s}` } : null;
    }
    case 'fontSize': {
      const n = parseDimension(v, base);
      return n == null ? null : { value: { t: 'num', n }, name: numberTokenName('font-size', n) };
    }
    case 'fontWeight': {
      const ws = typeof v === 'number' ? { weight: v, italic: false } : typeof v === 'string' ? readWeightStyle(v) : null;
      return ws ? { value: { t: 'num', n: ws.weight }, name: numberTokenName('font-weight', ws.weight), weight: { w: ws.weight, italic: ws.italic } } : null;
    }
    case 'lineHeight': {
      if (typeof v === 'number' || isPercentLike(v)) return null; // 단위 없는 숫자 = 배율
      const n = parseDimension(v, base);
      return n == null ? null : { value: { t: 'num', n }, name: numberTokenName('line-height', n) };
    }
    case 'letterSpacing': {
      if (isPercentLike(v)) return null;
      const n = parseDimension(v, base);
      return n == null || n === 0 ? null : { value: { t: 'num', n }, name: numberTokenName('letter-spacing', n) };
    }
  }
}

/* ---------- 읽기(§3.1–§3.3 · §3.5 · §3.7 · §3.8) ---------- */
interface RawLeaf {
  path: string[];
  type?: string;
  value: unknown;
  description?: string;
  figmaAlias?: string;
}
function collectLeaves(node: unknown, dtcg: boolean, path: string[], inherited: string | undefined, out: RawLeaf[]): void {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return;
  const o = node as Record<string, unknown>;
  const isLeaf = dtcg ? '$value' in o : 'value' in o && ('type' in o || ['string', 'number', 'boolean'].includes(typeof o.value));
  if (isLeaf) {
    const type = (dtcg ? o.$type : o.type) as string | undefined;
    const ext = o.$extensions as Record<string, { targetVariableName?: string }> | undefined;
    const fa = ext?.['com.figma.aliasData']?.targetVariableName;
    const desc = (dtcg ? o.$description : o.description) as unknown;
    out.push({
      path,
      type: typeof type === 'string' ? type : inherited,
      value: dtcg ? o.$value : o.value,
      ...(typeof desc === 'string' && desc ? { description: desc } : {}),
      ...(typeof fa === 'string' && fa ? { figmaAlias: fa } : {}),
    });
    return;
  }
  const groupType = typeof o.$type === 'string' ? (o.$type as string) : inherited;
  for (const [k, v] of Object.entries(o)) {
    if (k.startsWith('$')) continue;
    collectLeaves(v, dtcg, [...path, k], groupType, out);
  }
}
const hasKey = (node: unknown, key: string): boolean => {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some((x) => hasKey(x, key));
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) if (k === key || hasKey(v, key)) return true;
  return false;
};
const validName = (path: string[]): boolean => path.length > 0 && path.every((s) => s.trim() !== '' && !/[.{}]/.test(s));

export function parseImport(text: string, opts: { base?: number } = {}): ParsedImport {
  const base = opts.base && opts.base > 0 ? opts.base : 16;
  const empty = (error: ImportReadError): ParsedImport => ({ items: [], fields: [], sets: 0, overridden: 0, error });
  if (new TextEncoder().encode(text).length > IMPORT_MAX_BYTES) return empty({ key: 'import.errSize' });
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch (e) {
    return empty({ key: 'import.errJson', detail: e instanceof Error ? e.message : String(e) });
  }
  // B.142 SE-D4: 맨 위 객체 확인 · 형식 판별(hasKey)보다 먼저 — 둘 다 되부름으로 걷는다.
  if (tooDeep(doc)) return empty({ key: 'import.errDeep' });
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return empty({ key: 'import.errEmpty' });
  const root = doc as Record<string, unknown>;
  const dtcg = hasKey(root, '$value');
  // 세트(§3.2)
  let sets: { name: string | null; node: unknown }[];
  const order = (root.$metadata as { tokenSetOrder?: unknown } | undefined)?.tokenSetOrder;
  if (Array.isArray(order)) sets = order.filter((n): n is string => typeof n === 'string' && n in root).map((n) => ({ name: n, node: root[n] }));
  else {
    const keys = Object.keys(root).filter((k) => !k.startsWith('$'));
    sets = keys.length && keys.every((k) => SET_NAME_RE.test(k)) ? keys.map((k) => ({ name: k, node: root[k] })) : [{ name: null, node: root }];
  }
  type Leaf = RawLeaf & { set: string; role: SetRole };
  // 세트 역할(§3.4) — B.156 JS-D1: 계층이 정해지지 않은 기본 세트가 없고 그 계층에 기본 세트가 없으면 `{계층}-light`를 기본으로 읽는다.
  const roles = sets.map((s) => setRole(s.name));
  const nullBase = roles.some((r) => !r.tier && !r.mode);
  const tierHasBase = (t: ImportTier): boolean => roles.some((r) => r.tier === t && !r.mode);
  if (!nullBase) {
    for (const t of ['global', 'semantic'] as const) {
      if (tierHasBase(t)) continue;
      sets.forEach((s, i) => { if (s.name != null && s.name.trim().toLowerCase() === `${t}-light`) roles[i] = { tier: t, mode: null }; });
    }
  }
  /** B.156 JS-D2 — 그 계층에 기본 세트가 하나도 없음(계층 없는 기본 세트도 없음). */
  const noBaseSet = (t: ImportTier): boolean => !nullBase && !tierHasBase(t);
  const leaves: Leaf[] = [];
  sets.forEach((s, i) => {
    const out: RawLeaf[] = [];
    collectLeaves(s.node, dtcg, [], undefined, out);
    for (const l of out) leaves.push({ ...l, set: s.name ?? '', role: roles[i] });
  });
  if (!leaves.length) return empty({ key: 'import.errEmpty' });
  // 뒤 세트가 이긴다(§3.2) — 기본 세트는 이름, 모드 세트는 (계층 · 키 · 이름)
  const lastIdx = new Map<string, number>();
  const keyOf = (l: Leaf): string => (l.role.mode ? `m|${l.role.tier}|${l.role.mode}|${l.path.join('/')}` : `b|${l.path.join('/')}`);
  leaves.forEach((l, i) => lastIdx.set(keyOf(l), i));
  const kept = leaves.filter((l, i) => lastIdx.get(keyOf(l)) === i);
  const overridden = leaves.length - kept.length;
  // 굵기 짝 잎 `{이름}-style`(우리 내보내기) — 기울임 합치기
  const italicOf = new Set<string>();
  for (const l of kept) {
    const last = l.path[l.path.length - 1];
    if (l.type === 'fontStyle' && last.endsWith('-style') && typeof l.value === 'string' && /italic/i.test(l.value)) {
      italicOf.add(`${keyOf(l).split('|').slice(0, -1).join('|')}|${[...l.path.slice(0, -1), last.slice(0, -6)].join('/')}`);
    }
  }
  const items: ImportItem[] = [];
  const fieldMap = new Map<string, FieldItem>();
  let fieldCount = 0;
  let seq = 0;
  for (const l of kept) {
    const name = l.path.join('/');
    const id = `i${seq++}`;
    const set = l.set;
    const isTypo = (l.type ?? '') === 'typography';
    if (isTypo) {
      const target = aliasTarget(l.value);
      if (target) {
        if (!kept.some((k) => k.path.join('/') === target && (k.type ?? '') === 'typography')) {
          items.push({ id, name, set, tier: 'global', mode: l.role.mode, kind: null, bad: { key: 'import.rsAlias', vars: { target } } });
        }
        continue;
      }
      if (!l.value || typeof l.value !== 'object' || Array.isArray(l.value)) {
        items.push({ id, name, set, tier: 'global', mode: l.role.mode, kind: null, bad: { key: 'import.rsValue', vars: { value: showValue(l.value) } } });
        continue;
      }
      for (const [k, v] of Object.entries(l.value as Record<string, unknown>)) {
        const field = FIELD_KEYS[k];
        if (!field) continue;
        const at = aliasTarget(v);
        if (at) {
          // 칸 별칭 — 대상은 파일의 다른 잎(못 찾으면 견주기에서 지금 변수까지 본다)
          items.push({ id: `i${seq++}`, name: `${name} · ${k}`, set, tier: 'global', mode: null, kind: null, value: { t: 'alias', target: at }, field, fieldAlias: true });
          continue;
        }
        const r = readField(field, v, base);
        if (!r) continue;
        fieldCount++;
        const fk = `${field}|${importValueKey(r.value)}`;
        if (!fieldMap.has(fk)) fieldMap.set(fk, { style: name, field, value: r.value, name: r.name, ...(r.weight ? { weight: r.weight } : {}) });
      }
      continue;
    }
    if (!validName(l.path)) {
      items.push({ id, name, set, tier: l.role.tier ?? 'global', mode: l.role.mode, kind: null, bad: { key: 'import.rsName' } });
      continue;
    }
    const raw = l.figmaAlias ? `{${l.figmaAlias.split('/').join('.')}}` : l.value;
    const r = readLeaf(l.type, raw, base, name);
    const tier: ImportTier = l.role.tier ?? (r.value?.t === 'alias' ? 'semantic' : 'global');
    const it: ImportItem = { id, name, set, tier, mode: l.role.mode, kind: r.kind, ...(r.value ? { value: r.value } : {}), ...(r.field ? { field: r.field } : {}), ...(r.weight ? { weight: r.weight } : {}), ...(r.bad ? { bad: r.bad } : {}), ...(r.declared ? { declared: r.declared } : {}), ...(l.description ? { description: l.description } : {}) };
    if (it.weight && italicOf.has(`${keyOf(l).split('|').slice(0, -1).join('|')}|${name}`)) it.weight = { ...it.weight, italic: true };
    items.push(it);
  }
  if (leaves.length + fieldCount > IMPORT_MAX_ITEMS) return empty({ key: 'import.errMany' });
  // 모드 세트 잎 — 그 계층 기본 세트에 같은 이름이 있을 때만(§3.7)
  const baseNames = new Map<ImportTier, Set<string>>([['global', new Set()], ['semantic', new Set()]]);
  for (const it of items) if (!it.mode && !it.bad && !it.fieldAlias) baseNames.get(it.tier)!.add(it.name);
  for (const it of items) if (it.mode && !it.bad && !baseNames.get(it.tier)!.has(it.name)) it.bad = { key: noBaseSet(it.tier) ? 'import.rsNoBaseSet' : 'import.rsNoBase' };
  return { items, fields: [...fieldMap.values()], sets: sets.filter((s) => s.name != null).length, overridden };
}

/* ---------- 견주기(§3.6 · §3.8 · §4) ---------- */
/** 값 키 — 색은 8비트 반올림, 숫자는 소수 4자리(§4 Same). */
export function importValueKey(v: ImportValue): string {
  switch (v.t) {
    case 'color': {
      const b8 = (x: number): number => Math.round(Math.max(0, Math.min(1, x)) * 255);
      return `c:${b8(v.r)},${b8(v.g)},${b8(v.b)},${b8(v.a)}`;
    }
    case 'num':
      return `n:${Number(v.n.toFixed(4))}`;
    case 'str':
      return `s:${v.s}`;
    case 'bool':
      return `b:${v.b}`;
    case 'alias':
      return `a:${v.target}`;
  }
}
/** 지금 로컬 변수(플러그인이 만들어 넘김 — §7). values = 모드 키 → 값(별칭은 대상 이름). */
export interface ExistingVar {
  id: string;
  name: string;
  collection: 'pluginGlobal' | 'pluginSemantic' | 'other';
  type: ImportKind;
  scopes: string[];
  /** 기본 모드 값. */
  value?: ImportValue;
  /** 모드 키 → 값(기본 모드 포함). */
  modes: Record<string, ImportValue>;
}
/** 플러그인 컬렉션의 모드(이름 · 키). 컬렉션이 없으면 null. */
export interface ExistingColInfo {
  modes: { key: string; name: string }[];
  defaultKey: string;
}
export interface ExistingCollections {
  global: ExistingColInfo | null;
  /** darkKey = Dark로 쓸 모드(`darkModeOf` — B.154 DU-D6) · darkPending = 후보 여럿, 고르기 전. */
  semantic: (ExistingColInfo & { darkKey?: string; darkPending?: true }) | null;
}
/** Dark 후보 낱말(B.154 DU-D6 — themeApply `darkModeCandidates`와 같음). */
const DARK_WORD_RE = /dark|night|dim/i;
export type ImportGroup = 'new' | 'diff' | 'same' | 'bad';
export interface ImportRow {
  id: string;
  group: ImportGroup;
  name: string;
  tier: ImportTier;
  /** 모드 줄이면 키 · 모드 이름(§3.7). */
  mode: string | null;
  modeName: string | null;
  kind: ImportKind | null;
  value?: ImportValue;
  old?: ImportValue;
  reason?: ImportReason;
  /** 따라 켜지는 파일 줄(§3.6 "Needs") — 이 줄의 대상이 파일 안 줄이고 지금 변수에 없음. */
  dep?: string;
  depName?: string;
  /** 칸 항목에서 온 줄(§3.8) — 묶음 이름. */
  from?: string;
  field?: TextField | null;
  weight?: { w: number; italic: boolean };
  description?: string;
  /** 바꿀 지금 변수(Different · Same). */
  varId?: string;
  /** 가져올 때 모드를 새로 더하는 줄(B.156 PL-D3). */
  addsMode?: true;
}

const capMode = (key: string): string => (key ? key[0].toUpperCase() + key.slice(1) : key);
const tierCol = (t: ImportTier): ExistingVar['collection'] => (t === 'global' ? 'pluginGlobal' : 'pluginSemantic');

/** 지금 값과 같은가 — 굵기는 (굵기, 기울임)으로(§3.5). */
function sameValue(row: { value?: ImportValue; weight?: { w: number; italic: boolean } }, now: ImportValue | undefined, nowType: ImportKind): boolean {
  if (!row.value || !now) return false;
  if (row.weight && nowType === 'STRING' && now.t === 'str') {
    const ws = readWeightStyle(now.s);
    return !!ws && ws.weight === row.weight.w && ws.italic === row.weight.italic;
  }
  return importValueKey(row.value) === importValueKey(now);
}
const KIND_WORD: Record<ImportKind, string> = { COLOR: 'color', FLOAT: 'number', STRING: 'string', BOOLEAN: 'boolean' };

export function classifyImport(parsed: Pick<ParsedImport, 'items' | 'fields'>, existing: ExistingVar[], cols: ExistingCollections): ImportRow[] {
  const rows: ImportRow[] = [];
  const byColName = new Map<string, ExistingVar>();
  for (const v of existing) if (v.collection !== 'other' && !byColName.has(`${v.collection}|${v.name}`)) byColName.set(`${v.collection}|${v.name}`, v);
  const findExisting = (name: string): ExistingVar | undefined =>
    byColName.get(`pluginGlobal|${name}`) ?? byColName.get(`pluginSemantic|${name}`) ?? existing.find((v) => v.collection === 'other' && v.name === name);
  const fileBase = new Map<string, ImportItem>();
  for (const it of parsed.items) if (!it.mode && !it.bad && !it.fieldAlias && !fileBase.has(it.name)) fileBase.set(it.name, it);
  // 별칭 종류 · 고리(§3.6)
  const resolveKind = (name: string, seen: Set<string>): ImportKind | 'loop' | 'missing' => {
    if (seen.has(name)) return 'loop';
    const f = fileBase.get(name);
    if (f) {
      if (f.value?.t === 'alias') {
        seen.add(name);
        return resolveKind(f.value.target, seen);
      }
      return f.kind ?? 'missing';
    }
    const e = findExisting(name);
    return e ? e.type : 'missing';
  };
  const aliasCheck = (it: ImportItem): { kind?: ImportKind; reason?: ImportReason } => {
    if (it.value?.t !== 'alias') return { kind: it.kind ?? undefined };
    const target = it.value.target;
    const k = resolveKind(target, new Set([it.name]));
    if (k === 'loop' || k === 'missing') return { reason: { key: 'import.rsAlias', vars: { target } } };
    if (it.declared && it.declared !== k) return { reason: { key: 'import.rsAliasType', vars: { target } } };
    return { kind: k };
  };
  /** 세트 모드 키 → 지금 모드. Semantic `dark` 세트는 Dark로 쓸 모드(B.154 DU-D6). */
  const modeOf = (tier: ImportTier, key: string): { key: string; name: string } | undefined => {
    const c = cols[tier];
    if (!c) return undefined;
    const dk = tier === 'semantic' ? cols.semantic?.darkKey : undefined;
    if (dk && key === 'dark') return c.modes.find((m) => m.key === dk);
    return c.modes.find((m) => exportModeKey(m.name) === key);
  };
  const modeName = (tier: ImportTier, key: string): string => modeOf(tier, key)?.name ?? capMode(key);
  const modeKeyOf = (tier: ImportTier, key: string): string | undefined => modeOf(tier, key)?.key;
  // B.154 DU-D6 — 고르기 전이면 Semantic `dark` 세트 · 새 모드를 만들 dark/night/dim 세트 줄은 Can't(모드를 더하지 않음).
  const pendingDark = (it: ImportItem): boolean =>
    !!cols.semantic?.darkPending && it.tier === 'semantic' && !!it.mode && (it.mode === 'dark' || (!modeOf('semantic', it.mode) && DARK_WORD_RE.test(it.mode)));
  // 한 모드에 두 세트 — 정해진 모드 이름과 맞는 세트가 있으면 그 세트가 맡고, `dark` 세트의 같은 이름 줄은 Can't(rsSameMode).
  const sameModeNames = new Set<string>();
  let sameModeName = '';
  {
    const dk = cols.semantic?.darkKey;
    const dmode = dk ? cols.semantic?.modes.find((m) => m.key === dk) : undefined;
    const mk = dmode ? exportModeKey(dmode.name) : '';
    if (dmode && mk !== 'dark') {
      sameModeName = dmode.name;
      for (const it of parsed.items) if (it.tier === 'semantic' && it.mode === mk && !it.bad) sameModeNames.add(it.name);
    }
  }
  const idByName = new Map<string, string>();
  for (const it of parsed.items) if (!it.mode && !it.bad && !it.fieldAlias && !idByName.has(it.name)) idByName.set(it.name, it.id);

  for (const it of parsed.items) {
    const base: ImportRow = { id: it.id, group: 'bad', name: it.name, tier: it.tier, mode: it.mode, modeName: it.mode ? modeName(it.tier, it.mode) : null, kind: it.kind, ...(it.value ? { value: it.value } : {}), ...(it.field ? { field: it.field } : {}), ...(it.weight ? { weight: it.weight } : {}), ...(it.description ? { description: it.description } : {}) };
    if (it.fieldAlias) {
      // 묶음 칸 별칭 — 대상을 파일 · 지금 변수에서 못 찾을 때만 한 줄(§3.8)
      const target = (it.value as { target: string }).target;
      if (!fileBase.has(target) && !findExisting(target)) rows.push({ ...base, kind: null, reason: { key: 'import.rsAlias', vars: { target } } });
      continue;
    }
    if (it.bad) { rows.push({ ...base, reason: it.bad }); continue; }
    const ac = aliasCheck(it);
    if (ac.reason) { rows.push({ ...base, reason: ac.reason }); continue; }
    if (pendingDark(it)) { rows.push({ ...base, modeName: null, reason: { key: 'import.rsPickDark' } }); continue; }
    if (it.tier === 'semantic' && it.mode === 'dark' && sameModeNames.has(it.name)) { rows.push({ ...base, reason: { key: 'import.rsSameMode', vars: { mode: sameModeName } } }); continue; }
    const kind = ac.kind ?? null;
    if (it.value?.t === 'alias') {
      const tgt = findExisting(it.value.target);
      const t = fileBase.get(it.value.target);
      if (!tgt && t) { base.dep = idByName.get(it.value.target); base.depName = it.value.target; }
    }
    base.kind = kind;
    const now = byColName.get(`${tierCol(it.tier)}|${it.name}`);
    if (!now) { rows.push({ ...base, group: 'new' }); continue; }
    const kindsMatch = now.type === kind || (!!it.weight && now.type === 'STRING');
    if (!kindsMatch) {
      rows.push({ ...base, reason: { key: 'import.rsKind', vars: { file: kind ? KIND_WORD[kind] : '?', now: KIND_WORD[now.type] } } });
      continue;
    }
    const mk = it.mode ? modeKeyOf(it.tier, it.mode) : cols[it.tier]?.defaultKey;
    const nowVal = mk ? now.modes[mk] : undefined;
    if (it.mode && !nowVal) { rows.push({ ...base, group: 'new', varId: now.id }); continue; }
    if (sameValue(it, nowVal, now.type)) rows.push({ ...base, group: 'same', varId: now.id, old: nowVal });
    else rows.push({ ...base, group: 'diff', varId: now.id, ...(nowVal ? { old: nowVal } : {}) });
  }
  // 칸 항목(§3.8)
  const fieldOfItem = (it: ImportItem): TextField | null => it.field ?? fontFieldOfPath(it.name) ?? (textFieldOf(it.name, []) as TextField | null);
  const fileValueLeaves = parsed.items.filter((it) => !it.mode && !it.bad && it.tier === 'global' && it.value && it.value.t !== 'alias' && !it.fieldAlias);
  const sameSeen = new Set<string>();
  for (const f of parsed.fields) {
    const fv = { value: f.value, ...(f.weight ? { weight: f.weight } : {}) };
    // 1 파일의 다른 잎
    if (fileValueLeaves.some((it) => fieldOfItem(it) === f.field && it.value && importValueKey(it.value) === importValueKey(f.value))) continue;
    // 2 지금 플러그인 Global
    const cands = existing
      .filter((v) => v.collection === 'pluginGlobal' && v.value && v.value.t !== 'alias' && textFieldOf(v.name, v.scopes) === f.field && sameValue(fv, v.value, v.type))
      .sort((a, b) => compareNameNum(a.name, b.name));
    const pushSame = (v: ExistingVar): void => {
      if (sameSeen.has(v.id)) return;
      sameSeen.add(v.id);
      rows.push({ id: `f:${v.name}`, group: 'same', name: v.name, tier: 'global', mode: null, modeName: null, kind: v.type, value: v.value, old: v.value, from: f.style, field: f.field, varId: v.id });
    };
    if (cands.length) { pushSame(cands[0]); continue; }
    // 3 새 줄 — 이름이 이미 있으면
    const kind: ImportKind = f.field === 'fontFamily' ? 'STRING' : 'FLOAT';
    const sameFile = fileBase.get(f.name);
    if (sameFile && sameFile.tier === 'global') {
      if (sameFile.value && importValueKey(sameFile.value) === importValueKey(f.value)) continue;
      rows.push({ id: `f:${f.name}`, group: 'bad', name: f.name, tier: 'global', mode: null, modeName: null, kind, value: f.value, from: f.style, reason: { key: 'import.rsTaken', vars: { name: f.name } } });
      continue;
    }
    const nowG = byColName.get(`pluginGlobal|${f.name}`);
    if (nowG) {
      if (sameValue(fv, nowG.value, nowG.type)) pushSame(nowG);
      else rows.push({ id: `f:${f.name}`, group: 'bad', name: f.name, tier: 'global', mode: null, modeName: null, kind, value: f.value, from: f.style, reason: { key: 'import.rsTaken', vars: { name: f.name } } });
      continue;
    }
    rows.push({ id: `f:${f.name}`, group: 'new', name: f.name, tier: 'global', mode: null, modeName: null, kind, value: f.value, from: f.style, field: f.field, ...(f.weight ? { weight: f.weight } : {}) });
  }
  const order: Record<ImportGroup, number> = { new: 0, diff: 1, same: 2, bad: 3 };
  // B.156 PL-D3 — 모드를 더할 줄: 그 계층 플러그인 컬렉션에 그 키의 모드가 없음(컬렉션이 없으면 늘) — applyImport modeIdFor가 addMode를 부르는 경우
  for (const r of rows) if (r.mode && (r.group === 'new' || r.group === 'diff') && (!cols[r.tier] || !modeKeyOf(r.tier, r.mode))) r.addsMode = true;
  return rows.map((r, i) => ({ r, i })).sort((a, b) => order[a.r.group] - order[b.r.group] || a.i - b.i).map((x) => x.r);
}

/** 화면에 보일 값 글(§2 와이어). 색은 #RRGGBB(투명도가 1이 아니면 #RRGGBBAA), 별칭은 대상 이름. */
export function importValueText(v: ImportValue | undefined): string {
  if (!v) return '';
  switch (v.t) {
    case 'color': {
      const h = (x: number): string => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0').toUpperCase();
      return `#${h(v.r)}${h(v.g)}${h(v.b)}${v.a < 1 ? h(v.a) : ''}`;
    }
    case 'num':
      return String(Number(v.n.toFixed(4)));
    case 'str':
      return v.s;
    case 'bool':
      return v.b ? 'true' : 'false';
    case 'alias':
      return v.target;
  }
}
