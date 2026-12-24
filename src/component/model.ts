/* ============================================================
   component/model.ts — Component Generator 분석 데이터(순수 · figma 의존 없음)
   docs/component-system/generator.md §4.1 — B.106은 분석 · 제안만(만들기 · 연결은 B.107+).
   레이어는 노드 id가 아니라 경로(선택한 Frame — 분석 컨테이너 — 에서 자식 인덱스 열)로 가리킨다.
   ============================================================ */

/** 루트에서 자식 인덱스 열. 루트 = []. */
export type LayerPath = number[];

/** 분석할 수 있는 레이어 수 상한(CG6-D6 — 선택한 Frame 아래 탐색 대상 전체 · 실기에서 속도를 보고 조정). */
export const CG_LAYER_LIMIT = 2000;
/** 왼쪽 트리에 그리는 줄 상한 — 넘으면 "그 밖 {n}줄"(§3.1 ④). */
export const CG_TREE_ROWS = 500;

export interface PaintSummary {
  kind: 'solid' | 'gradient' | 'image' | 'other';
  visible: boolean;
  hex?: string;
  /** 단색 칠의 투명도(`roundAlpha(paint.opacity)` — B.109 매핑 색 값 키). B.109 전 스냅샷에는 없음. */
  alpha?: number;
  /** 칠에 붙은 색 변수 id. */
  boundVar?: string;
  /** B.159 §3.11 ① — IMAGE 칠의 imageHash(사진끼리 구별). B.159 전 스냅샷에는 없음. */
  imageHash?: string;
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
  /** 자기 잠금(조상 상태는 scan이 따라가 구함 — SCAN-013). */
  locked?: boolean;
  /** B.159 §3.11 ⑦ — 오토 레이아웃이 아닌 부모 안(또는 ABSOLUTE) 노드의 x · y(반올림). */
  pos?: { x: number; y: number };
  size: { w: number; h: number };
  /** layoutSizingHorizontal · Vertical(B.109 — 크기 매핑 줄은 그 축이 'FIXED'일 때만). */
  sizing?: { h: string; v: string };
  /** 반올림하지 않은 크기를 소수 둘째 자리로(B.109 매핑 값 — size는 Math.round). */
  exact?: { w: number; h: number };
  autoLayout?: { mode: 'HORIZONTAL' | 'VERTICAL' | 'GRID'; padding: [number, number, number, number]; gap: number; counterGap?: number; align: string; sizing: { h: string; v: string } };
  radius?: number | [number, number, number, number];
  fills?: PaintSummary[];
  strokes?: PaintSummary[];
  strokeWeight?: number;
  text?: { characters: string; mixed: boolean; styleId?: string; fontSize?: number; lineHeight?: string; letterSpacing?: string };
  instance?: SnapInstance;
  /** 필드 → 변수 id(지금 붙어 있는 연결). */
  bound: Record<string, string>;
  /** B.138 §3.9 ② — 아이콘(FRAME · GROUP) 노드만: 어떤 아이콘인지(크기 + 안쪽 지문 · 위치 · 채움 · 선 · 벡터 모양 해시). 이름은 넣지 않음. */
  iconKey?: string;
  /** 인스턴스 안쪽(B.106 분석은 인스턴스 안으로 들어가지 않으므로 늘 false — 모델 호환으로 둠). */
  insideInstance: boolean;
  /** 루트 아래 COMPONENT · COMPONENT_SET의 자손(§3.1 ⓐ — 후보면 보류). */
  insideComponent?: boolean;
  /** 읽는 도중 사라지거나 읽지 못한 노드(§3.1 ⓖ — 그 후보와 기대는 묶음만 보류). */
  changed?: boolean;
  /** B.138 §3.9 ⑭ — 4 적용으로 숨긴 원본(replacedBy가 살아 있는 노드를 가리킴). 그 아래까지 후보에서 뺀다. */
  applied?: true;
}

export interface FrameSnapshot {
  rootId: string;
  takenAt: number;
  /** 깊이 우선 순서. 첫 항목이 루트. */
  nodes: SnapNode[];
  /** bound에 나온 변수 id → 이름. 이름을 못 읽은 변수는 넣지 않는다(축 제안에 안 씀 · 요약에는 셈). */
  varNames: Record<string, string>;
  /** B.109 — sizing · exact · PaintSummary.alpha를 읽은 스냅샷 표시. 없으면 B.109 전 기록(크기 · 색 매핑 줄 없음). */
  mapFields?: 1;
}

export type CgAxis = 'Size' | 'State' | 'Type' | 'Direction' | 'Color'; // Color = B.138 §3.9 ③(이름에서 읽지 않음)
export type CgBoolWhy = 'hidden' | 'instance' | 'icon';
export type CandStatus = 'done' | 'excluded' | 'held';
export type CandHeldWhy = 'insideComponent' | 'changed';

/** Component 후보(§3.1 ⓐ — 루트 아래 모든 깊이의 FRAME). */
export interface CgCandidate {
  path: LayerPath;
  nodeId?: string;
  name: string;
  /** 아이콘 Frame 후보(SCAN-004 — isIconFrame). */
  icon: boolean;
  /** 조상까지 따라간 실제 상태(SCAN-012 · 013). */
  hidden: boolean;
  locked: boolean;
  /** 가장 가까운 부모 후보 · 바로 아래 자식 후보(SCAN-007 · 008). */
  parent?: LayerPath;
  children: LayerPath[];
  /** §3.1 ⓑ 구조 지문. */
  fingerprint: string;
  status: CandStatus;
  reasons: CandHeldWhy[];
  dupRisk?: boolean;
  /** 같은 노드가 Boolean 후보이면 그 경로(아이콘 두 목록 연결 — Q5 A). */
  booleanLink?: LayerPath;
}

export type EvidenceKind = 'namePattern' | 'parentPath' | 'propDiff';
/** detail은 표시용 짧은 값(UI가 문구로 감쌈). */
export interface CgEvidence {
  kind: EvidenceKind;
  verdict: 'support' | 'conflict' | 'none';
  detail: string;
}
export type DiffKind = 'size' | 'fill' | 'stroke' | 'visible' | 'text' | 'instanceMain' | 'icon' | 'image'; // icon = B.138 §3.9 ② · image = B.159 §3.11 ①
/** B.159 §3.11 ⑦ — 4 적용 때 바뀌는 모양 한 항목(숫자는 반올림 정수 · layer = 레이어 이름, 루트면 root). */
export type ReshapeItem = { kind: 'size'; layer: string; root?: true; axis: 'w' | 'h'; from: number; to: number; wrap?: true } | { kind: 'move'; layer: string; d: number };
export type CgReshape = { member: number; items: ReshapeItem[] }[];
export interface CgGroup {
  /** Set이면 공통 이름(첫 단계), 보류면 멤버 이름을 " · "로 이은 것. */
  label: string;
  members: LayerPath[];
  fingerprint: string;
  evidence: CgEvidence[];
  /** swap = B.138 §3.9 ⑥ 아이콘(+글)만 다른 묶음 — Component 하나 + Icon swap. */
  status: 'set' | 'held' | 'swap';
  /** B.138 §3.9 ③ — 이름 축 없이 색으로 미리 채운 Set(축 Color). */
  colorAxis?: true;
  /** B.138 §3.9 ④ — Icon 자리(후보 기준 상대 경로 열쇠 · 멤버마다 아이콘 열쇠, 멤버 사이 2종 이상). ③ · ⑥ 묶음에만. */
  iconSlots?: { rel: string; keys: string[] }[];
  /** B.159 §3.11 ⑤ — swap 묶음의 사진(IMAGE 채움) 차이 경로(상대 열쇠 · 나무 순서). */
  photoRels?: string[];
  /** B.159 §3.11 ④ — swap 묶음의 기본 멤버(글 크기가 가장 많은 멤버와 같은 것). 없으면 0. */
  defaultIndex?: number;
  /** B.159 §3.11 ⑦ — swap 묶음에서 4 적용 때 모양이 바뀌는 멤버. */
  reshape?: CgReshape;
  /** B.159 §3.11 ⑥ — swap 묶음 루트 크기를 비교하지 않을 축. */
  sizeFree?: { w: boolean; h: boolean };
  /** B.159 §3.11 ⑥ — 글 크기 칸(멤버 루트 기준 상대 경로 '0.1', 루트 = ''). 적용 비교에서 이 칸의 폭 · 높이 값은 보지 않는다. */
  sizeRels?: string[];
  heldWhy?: 'changed' | 'conflict' | 'noAxis';
  /** 이름 패턴 표시(예 "Button / {Size} / {Type}") — 이름 단계가 2 이상이고 첫 단계가 같을 때. */
  pattern?: string;
  axes: { axis: CgAxis; values: string[]; byMember: (string | null)[] }[];
  /** 축으로 만들지 못한 차이(VAR-008 — Set의 "차이:" 줄). 어떤 축 값으로 정해지는 칸은 뺀다. */
  diffs: { kind: DiffKind; kinds: number }[];
  /** 늘 둠(VAR-016 · 017 — 축 하나면 total = found · missing 빈 목록). missing은 표시만(만들지 않음 — G-1). */
  combos: { total: number; found: number; missing: string[][]; dupes: number };
}

export interface CgAnalysis {
  status: 'complete';
  candidates: CgCandidate[];
  groups: CgGroup[];
  singles: LayerPath[];
  props: {
    texts: { path: LayerPath; owner: LayerPath; name: string; preview: string; mixed: boolean }[];
    booleans: { path: LayerPath; owner: LayerPath; name: string; why: CgBoolWhy[]; visible: boolean; candidateLink?: LayerPath }[];
    swaps: { path: LayerPath; owner: LayerPath; name: string; mainKey: string; remote: boolean }[];
    imageBlocked: LayerPath[];
  };
  /** B.138 §3.9 ⑭ — 분석에서 뺀 적용한 원본 수(맨 위 것만). 없으면 0. */
  applied?: number;
  /** 기존 Instance 묶음(Q1 · Q2 A — 표시용). 기존 Component 안의 인스턴스는 넣지 않는다. */
  instances: { label: string; mainKey?: string; paths: LayerPath[]; hidden: number; swap: boolean; remote: boolean }[];
}

/** CG_PEEK_RESULT의 막힘 사유. */
export type CgPeekReason = 'none' | 'multi' | 'notFrame' | 'tooMany' | 'error';
export interface CgPeekFrame { id: string; name: string; w: number; h: number; layers: number }
