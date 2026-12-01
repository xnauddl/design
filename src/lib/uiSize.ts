/* ============================================================
   uiSize.ts — 플러그인 창 크기 (순수, figma 의존 없음)
   IA v3: 560 × 510 고정(2026-12-01 W-D1 → 560 × 570, 2026-11-06 가로 400 → 480, 2026-11-12 V2 480 → 560) + 최소화(140 × 104, 가운데 펼치기 버튼만 — Tokens Studio처럼 창 자체가 작은 사각형).
   높이 전환(660 ↔ 860)과 넓은 창(760)은 없앴다.
   최소화는 기억하지 않는다 — 다시 열면 늘 펼친 크기다(§4.9).
   V-F2(ia-v4 §4.6 "변수 탭 — V-F2" VF-D8 · VF-D16): 큰 창 880 × 720(탭 줄 [확대] — 창 전체, 기억하지 않음, 최소화하면 풀림).
   예전 높이 전환의 'large'는 clientStorage에서 읽지 않으므로 이 이름을 큰 창에 다시 쓴다.
   드래그 리사이즈는 #14에서 철회(iframe 밖으로 포인터가 나가면 pointermove가 끊긴다).
   ============================================================ */

export type UiSizeMode = 'default' | 'mini' | 'large';

export const UI_WIDTH = 560;
/** 모드별 폭 — 최소화는 폭도 줄인다(피그마 창 최소 폭 70 이상). */
export const UI_WIDTHS: Record<UiSizeMode, number> = { default: UI_WIDTH, mini: 140, large: 880 };
/** 기본 높이 570(2026-12-01 사용자 결정 W-D1 "세로를 570으로" — 510에서 늘림, ia-v4 §0). */
export const UI_HEIGHT: Record<UiSizeMode, number> = { default: 570, mini: 104, large: 720 };
/** 예전 높이 전환이 쓰던 clientStorage 키 — v3에서는 읽지 않고 시작할 때 지운다. */
export const UI_SIZE_KEY = 'dsl.uiSize';

/** 요청값 → 모드. 'mini' · 'large'만 그대로, 그 밖(예전 {h} · 깨진 값)은 전부 기본. */
export function normalizeUiSize(v: unknown): UiSizeMode {
  return v === 'mini' || v === 'large' ? v : 'default';
}

export function uiWidth(mode: UiSizeMode): number {
  return UI_WIDTHS[mode];
}

export function uiHeight(mode: UiSizeMode): number {
  return UI_HEIGHT[mode];
}
