/* ============================================================
   darkRules.ts — 다크 D-T2의 순수 규칙 (figma 의존 없음 → node --test)
   ia-v3 13.7 "다크 — D-T2"(DK-D5–DK-D11 · A.30) · 재정의 2(DK-D12–DK-D20 · A.31):
   Global은 모드 없는 팔레트 하나, Semantic마다 Dark가 G의 값으로 계산한 목표색에 맞는 Global을 가리킨다.
   - lightStepOf: Light가 가리키는 Global(G)의 계열 · 단계 읽기(전체 스케일의 계열)
   - darkRuleOf · darkTargetFor: 목표 규칙(1–8)과 Dark 목표색
   - oklabDelta: 목표색과 Global 값의 거리(ΔE ≤ 0.02면 그 변수)
   - scaleStepColor: 전체 스케일(50–950)의 빈 단계 색(일반 팔레트 곡선)
   ============================================================ */
import { hexToOklch, oklchToHex, clampToGamut } from './color';
import { classifyColor } from './colorName';

/** 스케일 단계(자리 0–10). gray 0은 자리 −1 · 1000은 자리 11. */
export const DARK_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

/** 단계 → 자리(0–10, gray 0 → −1, 1000 → 11). 단계가 아니면 null. */
export function stepIndex(step: number): number | null {
  if (step === 0) return -1;
  if (step === 1000) return 11;
  const i = (DARK_STEPS as readonly number[]).indexOf(step);
  return i >= 0 ? i : null;
}

export interface LightStep {
  family: string;
  step: number;
  /** 값이 무채색인가(C < `ACHRO` 0.03 — B.99 GR-D4) — 회색 규칙 · 유채색 규칙을 가른다(DK-D9). */
  achromatic: boolean;
}

const STEP_NAMES = new Set<number>([...DARK_STEPS, 0, 1000]);

/**
 * Light 스텝 읽기(13.7 표): `color/{x}/{n}`(n이 단계)이면 x · n, `color/{x}/{y}`(x가 계열 꼴)이면 x · 분류 단계,
 * 그 밖이면 분류 계열 · 단계.
 */
export function lightStepOf(name: string, hex: string): LightStep {
  const cls = classifyColor(hex, ACHRO); // GR-D4 — 계열 · 단계 · 무채 모두 C < 0.03(밝은 경계 0.01을 쓰지 않음)
  const parts = name.split('/');
  if (parts.length === 3 && parts[0] === 'color') {
    const [, x, y] = parts;
    if (/^\d+$/.test(y) && STEP_NAMES.has(Number(y))) return { family: x, step: Number(y), achromatic: cls.achromatic };
    if (/^[a-z]+(-\d+)?$/.test(x)) return { family: x, step: cls.step, achromatic: cls.achromatic };
  }
  return { family: cls.family, step: cls.step, achromatic: cls.achromatic };
}

export interface DarkTargetInput {
  /** Semantic 이름의 둘째 마디(`color/{쓰임}/…`). 모르면 undefined. */
  use?: string;
  /** R 이름이 inverse인가(`isInverseRoleName`). */
  inverse: boolean;
  /** R 이름의 마디에 brand · primary가 들어가는가(`isBrandRoleName`). */
  brand: boolean;
  /** G의 투명도(0–1). */
  alpha: number;
  /** G의 색(`#rrggbb` — 투명도는 alpha로). */
  hex: string;
}

/** 목표 규칙(13.7 "Dark 목표색" 표). */
export type DarkRule = '1' | '2' | '3' | '4a' | '4b' | '5' | '6' | '7' | '8';

/** Dark 무채색 경계 — `classifyColor`의 밝은 경계(0.01)와 따로(ia-v4 §2.9d GR-D3 · GR-D4). */
const ACHRO = 0.03;
/** 서피스 무채 경계 — 이보다 작으면 무채 서피스. */
const SURF_NEUTRAL_C = 0.008;

/** 목표 규칙 고르기 — 위에서부터 처음 맞는 것. */
export function darkRuleOf(x: DarkTargetInput): DarkRule {
  if (x.use === 'shadow' || x.alpha < 1) return '1';
  const bg = x.use === 'background';
  if (!bg && x.inverse) return '2';
  const { l, c } = hexToOklch(x.hex);
  const achro = c < ACHRO;
  if (bg) {
    if (l >= 0.85) return '3';
    if (x.brand && !achro && l <= 0.3) return '4a';
    if (l <= 0.3 || (l < 0.6 && c < 0.06)) return '4b';
    if (!achro) return '5';
    return '6';
  }
  if (achro || l <= 0.3 || l >= 0.85) return '7';
  return '8';
}

/** Dark 서피스(13.7 규칙 3, DK-D13) — 순번 k(0부터), 넘치면 마지막. */
export const DARK_SURFACES = ['#1A1A1A', '#262626', '#2C2C2C', '#313131', '#363636', '#3A3A3A', '#3E3E3E', '#424242', '#464646', '#4A4A4A'] as const;

/** 띠 공식 B(L) = 0.24 + (1 − L) × 0.73. */
const band = (l: number): number => 0.24 + (1 - l) * 0.73;

const toHex = (l: number, c: number, h: number): string => oklchToHex(clampToGamut({ l: Math.min(0.985, Math.max(0, l)), c: Math.max(0, c), h }));

/**
 * Dark 목표색(13.7 "Dark 목표색 — 값으로 계산", DK-D12–DK-D19).
 * 규칙 1 · 2 · 5면 `null`(Light와 같은 G). 규칙 3이면 `surfaceRank`(대상 역할 중 규칙 3 G 값의 L 내림차순 순번)가 필요하다.
 */
export function darkTargetFor(x: DarkTargetInput, surfaceRank = 0): string | null {
  const rule = darkRuleOf(x);
  if (rule === '1' || rule === '2' || rule === '5') return null;
  const { l, c, h } = hexToOklch(x.hex);
  const achro = c < ACHRO;
  switch (rule) {
    case '3': {
      const surf = DARK_SURFACES[Math.max(0, Math.min(DARK_SURFACES.length - 1, surfaceRank))];
      if (c < SURF_NEUTRAL_C) return surf.toLowerCase();
      return toHex(hexToOklch(surf).l + 0.06, 0.05, h);
    }
    case '4a':
      return toHex(l + 0.12, Math.max(c, 0.15), h);
    case '4b':
      return toHex(0.42 + (l - 0.18) * 0.3, c, h);
    case '6':
      return toHex(band(l), c * 0.6, h);
    case '7':
      return toHex(band(l), achro ? c * 0.6 : c, h);
    default: // '8'
      return toHex(l < 0.55 ? l + 0.16 : l + 0.08, c, h);
  }
}

/** R 이름이 inverse인가 — 끝 마디가 `inverse`이거나 `inverse-`로 시작. */
export function isInverseRoleName(name: string): boolean {
  const last = name.split('/').pop() ?? '';
  return last === 'inverse' || last.startsWith('inverse-');
}

/** R 이름의 마디에 brand · primary가 들어가는가(대소문자 무시). */
export function isBrandRoleName(name: string): boolean {
  return name.split('/').some((seg) => /brand|primary/i.test(seg));
}

/** OKLab 거리 ΔE = √(ΔL² + Δa² + Δb²). */
export function oklabDelta(hexA: string, hexB: string): number {
  const p = hexToOklch(hexA);
  const q = hexToOklch(hexB);
  const ar = (p.h * Math.PI) / 180;
  const br = (q.h * Math.PI) / 180;
  const da = p.c * Math.cos(ar) - q.c * Math.cos(br);
  const db = p.c * Math.sin(ar) - q.c * Math.sin(br);
  return Math.sqrt((p.l - q.l) ** 2 + da * da + db * db);
}

/** Semantic 이름의 쓰임(`color/{쓰임}/…`의 둘째 마디). 그 꼴이 아니면 undefined. */
export function useOfRoleName(name: string): string | undefined {
  const parts = name.split('/');
  return parts.length >= 3 && parts[0] === 'color' ? parts[1] : undefined;
}

/** 원형 평균(가중) — 도. */
function circularMean(items: readonly { h: number; w: number }[]): number {
  let x = 0;
  let y = 0;
  for (const it of items) {
    x += Math.cos((it.h * Math.PI) / 180) * it.w;
    y += Math.sin((it.h * Math.PI) / 180) * it.w;
  }
  const d = (Math.atan2(y, x) * 180) / Math.PI;
  return d < 0 ? d + 360 : d;
}

/** 일반 팔레트 곡선(13.7 전체 스케일 — 재정의 2 DK-D13, Tailwind neutral 밝기). DARK_STEPS와 같은 순서. */
export const SCALE_L = [0.985, 0.97, 0.922, 0.87, 0.708, 0.556, 0.439, 0.371, 0.269, 0.205, 0.145] as const;

export interface ScaleAnchor {
  step: number;
  hex: string;
  /** 같은 C일 때 고르는 순서(이름). */
  name: string;
}

/**
 * 전체 스케일의 빈 단계 색(13.7 DK-D7). L = 일반 팔레트 곡선 `SCALE_L`(재정의 2).
 * 회색 계열(기준이 모두 무채색): H = C 가중 원형 평균(C < 0.005 제외 — 모두 빠지면 C = 0), C = 기준 C 중앙값(≤ 0.02).
 * 유채색: 기준 중 C가 가장 큰 색의 H · C, C′ = C × (1 − 0.6 × |i − i_peak| / 10).
 */
export function scaleStepColor(step: number, anchors: readonly ScaleAnchor[]): string {
  const i = stepIndex(step) ?? 5;
  const l = SCALE_L[Math.max(0, Math.min(10, i))];
  const os = anchors.map((a) => ({ a, o: hexToOklch(a.hex), cls: classifyColor(a.hex, ACHRO) })); // GR-D4
  const gray = os.length === 0 || os.every((x) => x.cls.achromatic);
  if (gray) {
    const tinted = os.filter((x) => x.o.c >= 0.005);
    if (!tinted.length) return oklchToHex(clampToGamut({ l, c: 0, h: 0 }));
    const h = circularMean(tinted.map((x) => ({ h: x.o.h, w: x.o.c })));
    const cs = os.map((x) => x.o.c).sort((a, b) => a - b);
    const mid = cs.length % 2 ? cs[(cs.length - 1) / 2] : (cs[cs.length / 2 - 1] + cs[cs.length / 2]) / 2;
    return oklchToHex(clampToGamut({ l, c: Math.min(0.02, mid), h }));
  }
  const peak = os
    .filter((x) => !x.cls.achromatic)
    .sort((p, q) => q.o.c - p.o.c || (p.a.name < q.a.name ? -1 : p.a.name > q.a.name ? 1 : 0))[0];
  const ip = stepIndex(peak.a.step) ?? 5;
  const ipc = Math.max(0, Math.min(10, ip));
  const c = peak.o.c * (1 - 0.6 * (Math.abs(i - ipc) / 10));
  return oklchToHex(clampToGamut({ l, c, h: peak.o.h }));
}

/* ---------- B.103 어두운 기준 → Light 만들기(ia-v3 13.7 LS-D1 · LS-D4) ---------- */

/** Light 목표 규칙(13.7 LS-D4 표). */
export type LightRule = 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | 'L6' | 'L7';

/** Light 서피스(LS-D4 L3) — 순번 k(어두운 서피스 L 오름차순, 0부터), 넘치면 마지막. */
export const LIGHT_SURFACES = ['#FFFFFF', '#F5F5F5', '#EBEBEB', '#E0E0E0', '#D6D6D6', '#CCCCCC', '#C2C2C2', '#B8B8B8', '#ADADAD', '#A3A3A3'] as const;

/** 어두운 기준 판정 한도(LS-D1 — 판정에 드는 배경 L 중앙값). */
export const DARK_SOURCE_L = 0.35;

/** 거꾸로 띠 IB(x) = 1 − (x − 0.24) / 0.73(띠 공식 B의 역함수). */
const invBand = (x: number): number => 1 - (x - 0.24) / 0.73;

/** Light 목표 규칙 고르기(LS-D4) — 위에서부터 처음 맞는 것. */
export function lightRuleOf(x: DarkTargetInput): LightRule {
  if (x.use === 'shadow' || x.alpha < 1) return 'L1';
  const bg = x.use === 'background';
  if (!bg && x.inverse) return 'L2';
  const { l, c } = hexToOklch(x.hex);
  const achro = c < ACHRO;
  if (bg) {
    if (!achro) return 'L5';
    return l <= 0.5 ? 'L3' : 'L4';
  }
  if (achro || l <= 0.3 || l >= 0.85) return 'L6';
  return 'L7';
}

/**
 * Light 목표색(LS-D4). L1 · L2 · L5면 `null`(G 자신). L3이면 `surfaceRank`(대상 역할 중 L3 G 값의 L 오름차순 순번)가 필요하다.
 * 무채 서피스는 `LIGHT_SURFACES` hex 그대로(자르지 않음).
 */
export function lightTargetFor(x: DarkTargetInput, surfaceRank = 0): string | null {
  const rule = lightRuleOf(x);
  if (rule === 'L1' || rule === 'L2' || rule === 'L5') return null;
  const { l, c, h } = hexToOklch(x.hex);
  switch (rule) {
    case 'L3': {
      const surf = LIGHT_SURFACES[Math.max(0, Math.min(LIGHT_SURFACES.length - 1, surfaceRank))];
      if (c < SURF_NEUTRAL_C) return surf.toLowerCase();
      return toHex(hexToOklch(surf).l - 0.02, 0.02, h);
    }
    case 'L4':
    case 'L6':
      return toHex(invBand(l), c, h);
    default: // 'L7'
      return toHex(Math.max(0.3, l - 0.12), c, h);
  }
}

/** 판정에 드는 배경인가(LS-D1) — 쓰임 background · 불투명 · 무채(= L3 · L4). */
export function isDarkSourceBg(x: Pick<DarkTargetInput, 'use' | 'alpha' | 'hex'>): boolean {
  return x.use === 'background' && x.alpha >= 1 && hexToOklch(x.hex).c < ACHRO;
}

/** 어두운 기준인가(LS-D1) — L 목록(같은 G는 한 번)의 중앙값 ≤ 0.35. 짝수면 가운데 두 값의 평균. 빈 목록이면 거짓. */
export function isDarkSourceL(ls: readonly number[]): boolean {
  if (!ls.length) return false;
  const s = [...ls].sort((a, b) => a - b);
  const mid = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  return mid <= DARK_SOURCE_L;
}
