/* ============================================================
   component/model.ts — Component Generator 분석 데이터(순수 · figma 의존 없음)
   docs/component-system/generator.md §4.1 — B.106은 분석 · 제안만(만들기 · 연결은 B.107+).
   레이어는 노드 id가 아니라 경로(루트에서 자식 인덱스 열)로 가리킨다.
   ============================================================ */

/** 루트에서 자식 인덱스 열. 루트 = []. */
export type LayerPath = number[];

/** 분석할 수 있는 레이어 수 상한(CG6-D6 — 실기에서 속도를 보고 조정). */
export const CG_LAYER_LIMIT = 2000;
/** 왼쪽 트리에 그리는 줄 상한 — 넘으면 "그 밖 {n}줄"(§3.1 ④). */
export const CG_TREE_ROWS = 500;

export interface PaintSummary {
  kind: 'solid' | 'gradient' | 'image' | 'other';
  visible: boolean;
  hex?: string;
  /** 칠에 붙은 색 변수 id. */
  boundVar?: string;
}

export interface SnapInstance {
  /** 메인 컴포넌트 key — 같은 메인 판정(이름이 아님). 메인을 못 읽으면 없음. */
  mainKey?: string;
  /** Set 소속이면 Set 이름, 아니면 메인 이름. */
  mainName?: string;
  /** Set 소속일 때 메인 이름(예 "Type=Primary"). */
  variantName?: string;
  mainId?: string;
  /** 원격(라이브러리) 메인. 못 읽으면 false. */
  remote: boolean;
  inSet: boolean;
}

export interface SnapNode {
  path: LayerPath;
  id: string;
  name: string;
  type: string;
  visible: boolean;
  size: { w: number; h: number };
  autoLayout?: { mode: 'HORIZONTAL' | 'VERTICAL' | 'GRID'; padding: [number, number, number, number]; gap: number; counterGap?: number; align: string; sizing: { h: string; v: string } };
  radius?: number | [number, number, number, number];
  fills?: PaintSummary[];
  strokes?: PaintSummary[];
  strokeWeight?: number;
  text?: { characters: string; mixed: boolean; styleId?: string; fontSize?: number; lineHeight?: string; letterSpacing?: string };
  instance?: SnapInstance;
  /** 필드 → 변수 id(지금 붙어 있는 연결). */
  bound: Record<string, string>;
  /** 인스턴스 안쪽(B.106 분석은 인스턴스 안으로 들어가지 않으므로 늘 false — 모델 호환으로 둠). */
  insideInstance: boolean;
}

export interface FrameSnapshot {
  rootId: string;
  takenAt: number;
  /** 깊이 우선 순서. 첫 항목이 루트. */
  nodes: SnapNode[];
  /** bound에 나온 변수 id → 이름. 이름을 못 읽은 변수는 넣지 않는다(축 제안에 안 씀 · 요약에는 셈). */
  varNames: Record<string, string>;
}

export type CgAxis = 'Size' | 'State' | 'Type' | 'Direction';
export type CgAxisFrom = 'frame' | 'layer' | 'variable';
export type CgBoolWhy = 'hidden' | 'instance' | 'icon';

export interface Candidates {
  texts: { path: LayerPath; name: string; preview: string; mixed: boolean }[];
  booleans: { path: LayerPath; name: string; why: CgBoolWhy[]; visible: boolean }[];
  swaps: { path: LayerPath; name: string; mainKey: string; remote: boolean }[];
  imageBlocked: LayerPath[];
  axes: { axis: CgAxis; value: string; from: CgAxisFrom }[];
  /** 표시용 — label은 개수(× n)를 뺀 이름(구별 붙임까지). paths는 트리 순서. mainKey가 없으면 한 줄 = 경로 하나(swap = false). */
  instanceGroups: { label: string; mainKey?: string; paths: LayerPath[]; hidden: number; swap: boolean; remote: boolean }[];
}

/** CG_PEEK_RESULT의 막힘 사유. */
export type CgPeekReason = 'none' | 'multi' | 'notFrame' | 'tooMany' | 'error';
export interface CgPeekFrame { id: string; name: string; w: number; h: number; layers: number }
