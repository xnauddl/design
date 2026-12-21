/* ============================================================
   rename.ts — 레이어 역할·레이아웃 판정과 이름 정리.
   플러그인 경로는 Layer Renamer의 계층형 PascalCase 어휘를 사용하고,
   legacy 전략은 기존 동작을 위한 내부 호환 경로로 유지한다.
   - Layer Renamer 전략: 페이지 프리셋·레이아웃 역할에 따라 HomeIndex, Section, CardList, Card 1,
     ContentBlock 1 같은 정규 이름을 제안한다. preview/apply 계약과 dsRole 기록은 유지한다.
   - legacy 전략: 이전 kebab-case 이름 생성과 이름 보존 동작을 호환 목적으로 남긴다.
   ============================================================ */
import { parseTokenName, layerNameFromRole, pickScope, kebab, isKnownRole, isScopeRole, isDefaultName, nameKeyFor, EMITTED_ROLES, ROLE_KEY, NAME_KEY, KEPT_KEY } from './naming';
import { isIconFrame, shortOneLine } from './componentLike';
import { relativeLuminance } from './color';
import type { ParsedToken } from './naming';
import type { KeepReason, RenameChange, RenameNode } from '../shared/messages';
import { STRUCTURAL } from './usageRoles';
import { hasVisibleFill, hasImageFill, hasColorFill, hasVisibleStroke, VECTOR_TYPES } from './nodePaint'; // 스와치 판정의 색 채움 = 보이는 단색 · 그라데이션

/** 자식에게 내려보내는 위치 정보(영역 추론용). depth 0 = 선택 루트. */
interface Pos {
  /** 캔버스 화면(LR-D14) — Layer Renamer일 때만 채운다. 참이면 구조 카드 판정을 건너뛴다. */
  canvasScreen?: boolean;
  /** Layer Renamer — 썸네일 맥락에 `cell` · `slide`를 더한다(LR-D59 — legacy 그대로). */
  lrThumb?: boolean;
  index: number;
  total: number;
  parentLayout: 'vertical' | 'horizontal' | null;
  depth: number;
  /** 가로 부모에서 형제 최대폭 대비 비율(aside 판정용). 세로/없음이면 null. */
  widthFrac: number | null;
  /** 부모 높이 대비 비율 — 페이지의 절반을 넘는 블록은 header/footer가 아니라 본문(main)이다. */
  heightFrac: number | null;
  /** 부모 치수(풀블리드·면적비 판정용). 알 수 없으면 null. */
  parentDims: { w: number; h: number } | null;
  /** 랜드마크 슬롯 번호 — 보이는 컨테이너 형제만 센 순번(대상 아니면 -1). */
  regionIndex: number;
  /** 랜드마크 슬롯 총수. */
  regionTotal: number;
  /** 자신이 확정된 배경막인지. */
  isOverlay: boolean;
  /** 앞선 형제 중 확정된 배경막이 있는지(그 위에 얹힌 패널 → modal). */
  afterOverlay: boolean;
  /** 형제 중 아바타(이미지 원)가 있는지(작은 점 → status). */
  hasAvatarSibling: boolean;
  /**
   * 맥락을 정한 조상으로부터의 거리 — 그 조상의 직계 자식 = 0, passthrough 한 단계마다 +1.
   * 이름(node.parent.name)이 아니라 ctx 체인으로 센다: 미리보기에선 부모 이름이 아직 안 바뀐다.
   */
  ctxDepth: number;
  /** 실제 부모 노드(형제 배열의 주인) — logo · actions 화면 위치용(ia-v4 §4.4 A4). 선택 목록이면 null. */
  parentNode: SceneNode | null;
  /** 형제 배열(자신 포함). */
  siblings: readonly SceneNode[];
  /** 루트에서 온 접두사(B.22) — 아이콘 프레임의 "전에 붙인 이름" 판정용(A1 ⓑ). */
  rootPrefix: string | null;
}

interface Opts {
  apply: boolean;
  maxDepth: number;
  strategy?: 'legacy' | 'layer-renamer';
}

export interface RenameOutcome {
  changes: RenameChange[];
  /** 선택 서브트리 전체(미리보기 트리 #13용). 영향 노드는 `after` 보유. */
  nodes: RenameNode[];
  applied: boolean;
  /** 적용 때 바뀐 기록 수 — 역할 쓰기 · 지우기 + 떼기 전 이름 + 지킨 이름(B.134 RS-D5 — 이름이 그대로여도 ⌘Z 묶음을 닫는다). */
  recordWrites: number;
}

/** 순회 중 수집물(변경분 + 트리 노드). */
interface Collect {
  changes: RenameChange[];
  nodes: RenameNode[];
  /** 레이어 패널 순서용(LR-D53) — 노드가 실제 부모 자식 배열에서 몇 번째인지(Layer Renamer에서만 채움). */
  layerIdx?: Map<string, number>;
  /** 적용 때 바뀐 기록 수(RS-D5). */
  writes: number;
}

export async function renameSelection(
  selection: readonly SceneNode[],
  opts: Opts,
): Promise<RenameOutcome> {
  REPEAT_CACHE = new WeakMap(); // 한 번의 이름 정리 안에서만(RS-D4)
  const col: Collect = { changes: [], nodes: [], writes: 0, ...(opts.strategy === 'legacy' ? {} : { layerIdx: new Map<string, number>() }) };
  SEL_ROOTS = new Set(selection); // B.96 LR-D70 ⓓ — 실제 선택 경계
  const safeOpts: Opts = {
    ...opts,
    maxDepth: normalizeMaxDepth(opts.maxDepth),
    strategy: opts.strategy ?? 'layer-renamer',
  };
  await recurse(
    safeOpts.strategy === 'layer-renamer' ? sortLayerChildren(selection, null) : selection,
    null,
    safeOpts,
    col,
    0,
    null,
    null,
    null,
    null,
    0,
    null,
    null,
  );
  if (safeOpts.strategy === 'layer-renamer') panelOrder(col, selection);
  return { changes: col.changes, nodes: col.nodes, applied: opts.apply, recordWrites: col.writes };
}

/**
 * 선택 루트의 조상 가운데 가장 가까운 막는 조상(RA-D4) — 컴포넌트 · 세트 · 인스턴스 · 잠김 · 숨김.
 * 레이어 패널에서 안쪽 레이어를 직접 골라도 그 조상 안이면 이름을 바꾸지 않는다(메인 안쪽이면 인스턴스로 퍼지므로).
 */
function ancestorKeep(node: SceneNode): KeepReason | null {
  // 세트 안 변형을 고른 것은 세트는 건너뛰고 본다(B.94 LR-D68 "고른 변형" — 자기 판정이 이미 keep 'component').
  const start = node.type === 'COMPONENT' && node.parent?.type === 'COMPONENT_SET' ? node.parent.parent : node.parent;
  for (let p = start; p && p.type !== 'PAGE' && p.type !== 'DOCUMENT'; p = p.parent) {
    const n = p as SceneNode;
    if (n.type === 'COMPONENT' || n.type === 'COMPONENT_SET') return 'component';
    if (n.type === 'INSTANCE') return 'instance';
    if (n.locked) return 'locked';
    if (!isVisible(n)) return 'hidden';
  }
  return null;
}

/** 이번 정리의 맨 위 선택(B.96 LR-D70 ⓓ — 선택 밖 조부모를 보지 않으려고). */
let SEL_ROOTS: ReadonlySet<SceneNode> = new Set();

function normalizeMaxDepth(v: number): number {
  return Number.isFinite(v) ? Math.max(1, Math.round(v)) : 8;
}

const LR_ROLE_NAMES: Record<string, string> = {
  header: 'Header',
  footer: 'Footer',
  nav: 'Nav',
  section: 'Section',
  hero: 'SubHero',
  article: 'Article',
  figure: 'Figure',
  toast: 'Toast',
  'text-group': 'Title',
  title: 'Title',
  body: 'Body',
  caption: 'Caption',
  controls: 'Controls',
  media: 'Media',
  breadcrumb: 'Breadcrumb',
  tabs: 'Tabs',
  tab: 'Tab',
  button: 'Button',
  'button-group': 'ButtonGroup', // LR-D13
  // 폼 컨트롤 · 안쪽 부품(LR-D22)
  checkbox: 'Checkbox',
  radio: 'Radio',
  toggle: 'Toggle',
  'search-bar': 'SearchBar',
  select: 'Select',
  textarea: 'Textarea',
  slider: 'Slider',
  label: 'Label',
  box: 'Box',
  track: 'Track',
  thumb: 'Thumb',
  range: 'Range',
  // 탐색 역할 · 부품(LR-D30)
  pagination: 'Pagination',
  links: 'Links',
  'icon-group': 'IconGroup',
  menu: 'Menu',
  ellipsis: 'Ellipsis',
  prev: 'Prev',
  next: 'Next',
  // 탐색 역할 2 · 부품(LR-D38) — Logo는 헤더 첫 자리 logo(A4)도 같은 이름
  'segmented-control': 'SegmentedControl',
  stepper: 'Stepper',
  segment: 'Segment',
  step: 'Step',
  connector: 'Connector',
  logo: 'Logo',
  chip: 'Chip',
  table: 'Table',
  // 데이터 표시 역할 · 부품(LR-D59) — Row · Cell · Slide · Dot은 번호 갈래(layerRenamerName)
  accordion: 'Accordion',
  carousel: 'Carousel',
  'header-row': 'HeaderRow',
  'table-column': 'Column',
  'header-cell': 'HeaderCell',
  trigger: 'Trigger',
  panel: 'Panel',
  field: 'Field',
  input: 'Input',
  modal: 'Modal',
  overlay: 'Overlay',
  progress: 'Progress',
  indicator: 'Indicator',
  icon: 'Icon',
  image: 'Image',
  thumbnail: 'Thumbnail',
  background: 'Background',
  swatch: 'Swatch',
  border: 'Border',
  divider: 'Divider',
  badge: 'Badge',
  profile: 'Profile',
  status: 'Status',
  initials: 'Initials', // B.92 AV-D6 — 아바타 묶음 안 이니셜(이름 표에만 · naming.ts 어휘 아님)
  avatar: 'Avatar',
  more: 'More', // B.92 보강 AV-D10 — 아바타 곁 수 칸("+42")
  count: 'Count', // AV-D10 — More 안 수 글자 감싸개
  'avatar-group': 'AvatarGroup', // AV-D11 — 아바타 줄
};

function layerRenamerRoot(node: SceneNode): { name: string; role?: string } {
  const name = node.name.toLowerCase();
  const children = 'children' in node ? node.children : [];
  const childNames = children.map((child) => child.name.toLowerCase());
  const hasSidebar = childNames.some((n) => n.includes('sidebar') || n.includes('guide') || n === 'nav');
  const hasCategoryWrap = childNames.some((n) => n === 'wrap' || n === 'categorywrap' || n.includes('categorywrap'));
  const width = dims(node)?.w ?? 0;
  const isFullPage = isCanvasScreen(node) && width >= 320; // LR-D4 · LR-D14 — 페이지 · Figma 섹션 바로 아래

  if (isFullPage) {
    if (hasSidebar || name.includes('doc') || name.includes('guide')) return { name: 'Documentation' };
    if (hasCategoryWrap || name.includes('category')) return { name: 'CategoryIndex' };
    if (name.includes('editorial') || name.includes('feed')) return { name: 'EditorialFeed' };
    if (name.includes('dashboard') || name.includes('table')) return { name: 'DashboardTable' };
    if (name.includes('split')) return { name: 'Detail' };
    if (name.includes('home') || name.includes('main') || name.includes('landing') || name.includes('index')) {
      return { name: 'HomeIndex' };
    }
    return { name: 'SubPage' };
  }

  // LR-D27 맨 위 — 폼 컨트롤 1–7은 ① 이름 낱말보다 먼저(3번 ⓑ 없음 — 부모 없음).
  const rootHint = isContainerType(node) && !isIconFrameNode(node) ? hintRole(node, null) : null;
  const form = markForm(node, rootHint, null, null);
  if (form) return { name: LR_ROLE_NAMES[form], role: form };
  if (name.includes('gallery')) return { name: 'CardGallery', role: 'list' };
  if (name.includes('cardgrid') || name.includes('card-grid')) return { name: 'CardGrid', role: 'list' };
  if (name.includes('scroll') || name.includes('track')) return { name: 'ScrollSection', role: 'section' };
  const hc = highConfidenceRole(node);
  // LR-D36 · LR-D43 맨 위 ①′ — 탐색 역할(Pagination · Stepper · IconGroup · Links · Menu — 맥락 없음 · 판정 역할 조건은 고신뢰 역할로). 힌트만으로는 정하지 않는다.
  const nav = markNav(node, hc ?? '', null, rootHint);
  if (nav) return { name: LR_ROLE_NAMES[nav], role: nav };
  // LR-D59 맨 위 ①′ — Table → Accordion → Carousel(판정 역할 조건은 고신뢰 역할로 · 부모 없음).
  STRUCT_DATA.delete(node);
  const data = markData(node, hc ?? '', rootHint, null, null);
  if (data) return { name: LR_ROLE_NAMES[data], role: data };
  // 구조로 확실한 역할이면 그 역할 · 이름(LR-D4 — 카드 하나를 골라도 section이 아니라 card). list는 아래 Article 판정 그대로.
  if (isToastLike(node)) return { name: 'Toast', role: 'toast' }; // LR-D10 — 맨 위에도 다듬기
  // LR-D4 ①′ — 탭 줄 · 버튼 묶음은 고신뢰 판정(nav · card · list)보다 먼저(LR-D11 · LR-D13, 맥락 없음).
  const tabs = markTabs(node, null, rootHint, null); // LR-D11 → SegmentedControl 갈래(LR-D39)
  if (tabs) return { name: LR_ROLE_NAMES[tabs], role: tabs };
  if (isButtonGroupLike(node, null, null, rootHint)) return { name: 'ButtonGroup', role: 'button-group' };
  if (isLrIconFrame(node)) return { name: 'Icon', role: 'icon' }; // LR-D18 — 맨 위 아이콘 프레임도 Icon
  if (hc !== 'button' && hc !== 'chip' && isBadgeLike(node)) return { name: 'Badge', role: 'badge' }; // LR-D16
  if (hc === 'button' && isSmallTextChip(node)) return { name: 'Chip', role: 'chip' }; // LR-D9 · LR-D17
  if (hc && hc !== 'list') return { name: hc === 'card' ? 'Card' : LR_ROLE_NAMES[hc] ?? 'Section', role: hc };
  const isArticleLayout =
    name.includes('article') ||
    name.includes('editorial') ||
    name.includes('media') ||
    name.includes('profile') ||
    (children.length >= 2 && isListLike(node, children));
  if (isArticleLayout) return { name: 'Article', role: 'article' };
  return { name: 'Section', role: 'section' };
}

function isLayerSubCommonCandidate(node: SceneNode): boolean {
  if (!isContainerType(node) || !('children' in node)) return false;
  const name = node.name.toLowerCase();
  if (/(scroll|track|list|grid|card)/.test(name)) return false;
  const children = sortLayerChildren(node.children, node);
  if (!children.length || children.length > 4) return false;
  const firstHeading = children.findIndex((child) =>
    child.type === 'TEXT' &&
    ((typeof child.fontSize === 'number' && child.fontSize >= 20) ||
      /(^|[\s_-])(title|heading|h[1-4])([\s_-]|$)/i.test(child.name)),
  );
  if (firstHeading < 0 || firstHeading > 3) return false;
  return children.slice(0, firstHeading).every((child) => {
    const n = child.name.toLowerCase();
    return child.type === 'INSTANCE' || /(button|btn|control|icon|arrow|tab)/.test(n);
  });
}

function layerRenamerName(
  node: SceneNode,
  role: string,
  pos: Pos,
  parentRole: string | null,
  ancestorName: string | null,
): string {
  if (ancestorName === 'CardGallery' && (role === 'card' || role === 'article' || role === 'item')) {
    return 'GalleryItem #';
  }
  if (ancestorName === 'Article' && (role === 'card' || role === 'article' || role === 'item')) {
    return 'ArticleCard #';
  }
  if (parentRole === 'list' && role === 'article') return 'Card #';
  if (role === 'card') return 'Card #';
  if (role === 'item') return 'Item #';
  if (role === 'tab') return 'Tab #'; // LR-D12 — 칸끼리 번호(LR-D6)
  if (role === 'segment') return 'Segment #'; // LR-D38 — Tab과 같은 번호 갈래
  if (role === 'step') return 'Step #';
  if (role === 'table-row') return 'Row #'; // LR-D59 — 구조 이름 Row와 같은 갈래
  if (role === 'cell') return 'Cell #';
  if (role === 'table-column') return 'Column #'; // LR-D61 — 열끼리 번호
  if (role === 'slide') return 'Slide #';
  if (role === 'dot') return 'Dot #'; // 점 부품만(LR-D8 Dot은 번호 없음)
  if (ancestorName === 'SubCommon') {
    if (role === 'text-group' || role === 'title') return 'Title';
    if (role === 'body') return 'Body';
    if (role === 'button') return 'Button';
    if (role === 'chip') return 'Chip';
    if (role === 'toast') return 'Toast';
    if (FORM_ROLES.has(role)) return LR_ROLE_NAMES[role]; // 폼 역할은 SubCommon 안에서도 그 이름(LR-D27)
    if (NAV_ROLES.has(role) || NAV_PARTS.has(role)) return LR_ROLE_NAMES[role]; // 탐색 역할 · 부품도(LR-D36)
    if (isSideStruct(node, role)) return LR_ROLE_NAMES[role]; // 구조 사이드바 Logo · Nav · Profile도(LR-D38)
    if (DATA_ROLES.has(role) || DATA_PARTS.has(role)) return LR_ROLE_NAMES[role]; // 데이터 표시 역할 · 부품도(LR-D59)
    if (!['header', 'footer', 'section', 'article'].includes(role)) return 'Controls';
  }

  if (pos.depth === 1 && role === 'hero' && ancestorName) {
    return ancestorName === 'HomeIndex' ? 'Hero' : 'SubHero';
  }

  if (role === 'main') return 'Content';
  if (role === 'aside') return 'Sidebar';
  if (role === 'list') {
    return ancestorName === 'ScrollSection' || node.name.toLowerCase().includes('scroll')
      ? 'Scroll-CardList'
      : 'CardList';
  }

  if (role === 'swatch' && node.type === 'ELLIPSE') return 'Dot'; // LR-D8 — 작은 색 원
  if (role === 'row') return 'Row #'; // 세분화 1차 row — 모양과 상관없이 Row(LR-D5)
  if (LR_ROLE_NAMES[role]) return LR_ROLE_NAMES[role];

  // 표에 없는 역할 · 구조 폴백 넷 — 노드 모양 이름(LR-D5). 번호는 형제를 모두 판정한 뒤(LR-D6).
  return `${lrShapeName(node)} #`;
}

/** 구조 이름(ia-v4 §4.4 LR-D5) — 빈 상자 Spacer · 가로 Row · 세로 Stack · 그 밖 Group · 컨테이너 아님 Shape. */
function lrShapeName(node: SceneNode): string {
  if (!isContainerType(node)) return 'Shape';
  const kids = 'children' in node ? node.children.filter(isVisible) : [];
  if (!kids.length && !hasVisibleFill(node) && !hasVisibleStroke(node)) return 'Spacer';
  const lm = (node as { layoutMode?: string }).layoutMode;
  return lm === 'HORIZONTAL' ? 'Row' : lm === 'VERTICAL' ? 'Stack' : 'Group';
}

/** passthrough 이름(LR-D5) — 맥락을 자식에게 그대로 넘긴다. */
const LR_PASS_BASES = new Set(['Row', 'Stack', 'Group', 'Spacer', 'Shape']);

/** 구조 낱말 — 이름 전체가 이 낱말 하나면 보이는 이름을 지킨다(ia-v4 §4.4 LR-D7). */
const LR_KEEP_WORDS = new Set([
  'head', 'header', 'body', 'content', 'main', 'foot', 'footer', 'cols', 'columns', 'row', 'rows', 'list', 'grid',
  'nav', 'tabs', 'tab', 'toolbar', 'actions', 'title', 'copy', 'spacer', 'divider', 'sidebar', 'section', 'hero', 'dot',
]);

/** Toast(LR-D10) — 아이콘 + 글자, 떠 있는 둥근 가로 상자. */
function isToastLike(node: SceneNode): boolean {
  if (node.type !== 'FRAME' || (node as { layoutMode?: string }).layoutMode !== 'HORIZONTAL') return false;
  if (!hasDropShadow(node) || !(cornerRadiusOf(node) > 0) || !hasVisibleFill(node)) return false;
  const d = dims(node);
  if (!d || d.h > 96) return false;
  const kids = node.children.filter(isVisible);
  if (kids.length < 2 || kids.length > 3) return false;
  const [first, ...rest] = sortLayerChildren(kids, node);
  if (!isIconish(first)) return false;
  return rest.every(
    (k) => k.type === 'TEXT' || ((k.type === 'FRAME' || k.type === 'GROUP') && k.children.some(isVisible) && k.children.filter(isVisible).every((c) => c.type === 'TEXT')),
  );
}

/** Chip(LR-D9 · LR-D17) — 글자 하나뿐인 높이 28 이하 단추. */
function isSmallTextChip(node: SceneNode, maxH = 28): boolean {
  if (!('children' in node)) return false;
  const kids = node.children.filter(isVisible);
  const d = dims(node);
  return kids.length === 1 && kids[0].type === 'TEXT' && !!d && d.h <= maxH;
}

/** LR-D17로 새로 Chip이 된 높이 25–28 글자 단추 — ButtonGroup(LR-D13)은 B.81대로 버튼으로 본다. */
function isChip28Only(node: SceneNode): boolean {
  return isSmallTextChip(node) && !isSmallTextChip(node, 24) && !isChipLike(node);
}

const SHAPE_ICON_TYPES: ReadonlySet<string> = new Set(['ELLIPSE', 'RECTANGLE', ...VECTOR_TYPES]);

/** 도형 아이콘(LR-D18) — 24 이하 FRAME · GROUP, 자손이 원 · 사각형 · 벡터 계열(LINE 포함)과 그 묶음뿐, 도형 2개 이상(숨은 것도 셈). */
function isShapeIcon(node: SceneNode): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const d = dims(node);
  if (!d || d.w > 24 || d.h > 24 || hasImageFill(node)) return false;
  let shapes = 0;
  const ok = (x: SceneNode): boolean => {
    for (const c of (x as { children: readonly SceneNode[] }).children) {
      if (hasImageFill(c)) return false;
      if (SHAPE_ICON_TYPES.has(c.type)) shapes++;
      else if (c.type === 'FRAME' || c.type === 'GROUP') { if (!ok(c)) return false; }
      else return false;
    }
    return true;
  };
  return ok(node) && shapes >= 2;
}

/** LR 아이콘 프레임(LR-D18) — 지금 아이콘 프레임 또는 도형 아이콘. Layer Renamer에서만 쓴다(legacy는 `isIconFrameNode`). */
function isLrIconFrame(node: SceneNode): boolean {
  return isIconFrameNode(node) || isShapeIcon(node);
}

/** Badge · Title의 아이콘 같은 것 — LR 아이콘 프레임 · 벡터 계열(LINE 제외) · 인스턴스(maxInst 이하, 없으면 크기 무관). */
function isLrIconish(node: SceneNode, maxInst?: number): boolean {
  if (ICONISH_VECTORS.has(node.type) || isLrIconFrame(node)) return true;
  if (node.type !== 'INSTANCE') return false;
  if (maxInst === undefined) return true;
  const d = dims(node);
  return !!d && d.w <= maxInst && d.h <= maxInst;
}

/** 글자만 담은 묶음 — 보이는 자식이 모두 글자(1개 이상)인 FRAME · GROUP. */
function isTextOnlyBox(node: SceneNode): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const kids = node.children.filter(isVisible);
  return kids.length > 0 && kids.every((c) => c.type === 'TEXT');
}

/** Badge(LR-D16) — 작은 채운 둥근 상자(높이 28 · 폭 160 이하), 글자(또는 글자 묶음) + 아이콘 2–3개. */
function isBadgeLike(node: SceneNode): boolean {
  if (node.type !== 'FRAME') return false;
  const d = dims(node);
  if (!d || d.h > 28 || d.w > 160 || !(cornerRadiusOf(node) > 0)) return false;
  if ((!hasVisibleFill(node) && !hasVisibleStroke(node)) || hasImageFill(node)) return false;
  const kids = node.children.filter(isVisible);
  if (kids.length < 2 || kids.length > 3) return false;
  let texts = 0;
  for (const k of kids) {
    if (k.type === 'TEXT' || isTextOnlyBox(k)) texts++;
    else if (!isLrIconish(k, 48)) return false;
  }
  return texts >= 1;
}

/** Title(LR-D15) — 구조 폴백 묶음의 보이는 자식이 글자 2개 이상 + 24 이하 아이콘 하나, 글자만 보면 text-group. */
function isTitleLike(node: SceneNode, role: string): boolean {
  if (role !== 'container' && role !== 'stack-x' && role !== 'stack-y') return false;
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const kids = node.children.filter(isVisible);
  const texts = kids.filter((k) => k.type === 'TEXT');
  const others = kids.filter((k) => k.type !== 'TEXT');
  if (texts.length < 2 || others.length !== 1) return false;
  const d = dims(others[0]);
  if (!d || d.w > 24 || d.h > 24 || !isLrIconish(others[0])) return false;
  return isTextGroupLike(node, texts);
}

/** 글자 같은 것 — 글자 또는 글자만 담은 묶음. */
function isTextish(node: SceneNode): boolean {
  return node.type === 'TEXT' || isTextOnlyBox(node);
}

function textishChars(node: SceneNode): string {
  if (node.type === 'TEXT') return (node as unknown as { characters?: string }).characters ?? '';
  return 'children' in node ? node.children.filter(isVisible).map(textishChars).join('') : '';
}

/** 아바타(LR-D20) — 48 이하 사진 사각형 · 타원, 또는 채운 도형 + 2자 이하 글자인 글자 아바타. */
function isAvatarLike(node: SceneNode): boolean {
  const d = dims(node);
  if (!d || d.w > 48 || d.h > 48) return false;
  if (node.type === 'RECTANGLE' || node.type === 'ELLIPSE') return hasImageFill(node);
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const kids = node.children.filter(isVisible);
  if (kids.length !== 2) return false;
  const shape = kids.find((k) => (k.type === 'RECTANGLE' || k.type === 'ELLIPSE') && hasVisibleFill(k));
  const label = kids.find((k) => k !== shape && isTextish(k));
  return !!shape && !!label && textishChars(label).trim().length <= 2;
}

/** Profile(LR-D20) — 구조 폴백 묶음의 보이는 자식이 아바타 하나 + 글자 같은 것 둘. */
function isProfileLike(node: SceneNode, role: string): boolean {
  if (role !== 'container' && role !== 'stack-x' && role !== 'stack-y') return false;
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const kids = node.children.filter(isVisible);
  if (kids.length !== 3) return false;
  const avatars = kids.filter(isAvatarLike);
  return avatars.length === 1 && kids.filter((k) => k !== avatars[0]).every(isTextish);
}

/** 반복 항목 열쇠(LR-D19) — 자유 배치 FRAME · GROUP의 타입 + 직속 자식 타입(숨은 것 포함). 아니면 null. */
function lrItemKey(node: SceneNode): string | null {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return null;
  const lm = (node as { layoutMode?: string }).layoutMode;
  if (lm === 'HORIZONTAL' || lm === 'VERTICAL' || !node.children.length) return null;
  return `${node.type}:${node.children.map((c) => c.type).join(',')}`;
}

/** 형제 가운데 반복 항목(같은 열쇠 3개 이상 — 숨은 형제도 셈). */
/** 형제 배열 → 반복 항목(B.134 RS-D4 — 같은 무리는 한 배열을 함께 받으므로 한 번의 이름 정리 안에서 한 번만 센다). */
let REPEAT_CACHE = new WeakMap<readonly SceneNode[], Set<SceneNode>>();
function lrRepeatItems(siblings: readonly SceneNode[]): Set<SceneNode> {
  const hit = REPEAT_CACHE.get(siblings);
  if (hit) return hit;
  const byKey = new Map<string, SceneNode[]>();
  for (const n of siblings) {
    const k = lrItemKey(n);
    if (!k) continue;
    const list = byKey.get(k);
    if (list) list.push(n);
    else byKey.set(k, [n]);
  }
  const out = new Set<SceneNode>();
  for (const list of byKey.values()) if (list.length >= 3) for (const n of list) out.add(n);
  REPEAT_CACHE.set(siblings, out);
  return out;
}

/** List(LR-D19) — 자식 가운데 반복 항목 3개 이상, 반복 항목 아닌 보이는 자식 1개 이하. */
function isLrListParent(node: SceneNode): boolean {
  if (!('children' in node)) return false;
  const items = lrRepeatItems(node.children);
  return items.size >= 3 && node.children.filter((c) => !items.has(c) && isVisible(c)).length <= 1;
}

/** 역할 다듬기(LR-D8–LR-D20 · LR-D23 · LR-D31–LR-D34) — 폼 → 탐색 → Toast → Tabs → ButtonGroup → Icon → Chip → Badge → Title → Profile → Item → List → Dot/Swatch(Avatar는 부모 역할이 필요해 decideLayerRenamer에서). legacy 판정은 건드리지 않는다. */
function refineLayerRole(
  node: SceneNode,
  role: string,
  ctxScope: string | null,
  hinted: string | null,
  siblings?: readonly SceneNode[],
  parentNode: SceneNode | null = null,
  parentRole: string | null = null,
  pos: Pos | null = null,
): string {
  STRUCT_NAV.delete(node); // 구조 탐색 표시는 이번 판정으로만(LR-D36 · LR-D42)
  STRUCT_HEADER_NAV.delete(node);
  STRUCT_DATA.delete(node); // 구조 데이터 표시도 이번 판정으로만(LR-D59)
  DATA_GROUP_NAME.delete(node);
  // LR-D23 — 폼 컨트롤이 맨 앞. 폼 역할(구조 또는 이름 힌트)이면 뒤 다듬기가 덮지 않는다.
  const form = markForm(node, hinted, parentNode, parentRole);
  if (form) return form;
  if (FORM_ROLES.has(role)) return role;
  // B.96 LR-D70 — 가로 Field(ⓐ) · 감싸개 안 상자(ⓓ). 폼 역할은 앞에서 돌려줌 · 이름 힌트(button 등)는 조건을 채울 때만 덮음.
  if (isInlineFieldLike(node, parentNode, parentRole, ctxScope)) return 'field';
  if (isWrappedFieldBox(node, parentNode)) return 'input';
  // LR-D31–LR-D34 — 탐색 역할(폼 다음 · Toast 앞). 구조 판정 또는 ①의 힌트 반영으로 정한 탐색 역할이면 뒤 다듬기가 덮지 않는다.
  const inSide = inSidebarCtx(ctxScope, pos);
  const nav = markNav(node, role, ctxScope, hinted, !inSide); // LR-D47 — 사이드바에서는 Menu를 Sidebar 안 셋 뒤로
  if (nav) return nav;
  if (role === 'segmented-control') {
    // ①의 힌트 반영으로 정한 SegmentedControl — 탭 묶음이 서면 구조 표시(안쪽 Segment), 아니면 힌트만으로(LR-D39 · LR-D42).
    if (markTabs(node, ctxScope, hinted, pos?.rootPrefix ?? null) !== 'segmented-control') STRUCT_NAV.delete(node);
    return role;
  }
  if (NAV_ROLES.has(role)) return role;
  // LR-D41 — Sidebar 안 Logo → Nav → Profile(탐색 역할 뒤 · Toast 앞 — LR-D43).
  const side = markSidebar(node, role, ctxScope, pos);
  if (side) return side;
  if (markHeaderNav(node, role, ctxScope, hinted, pos)) return 'nav'; // LR-D54 — 헤더 맥락(Sidebar 안 자리)
  if (inSide && isMenuLike(node, role, hinted)) return 'menu'; // LR-D47
  const data = markData(node, role, hinted, parentNode, parentRole); // LR-D56–LR-D59 — Table → Accordion → Carousel(Toast 앞)
  if (data) return data;
  if (isToastLike(node)) return 'toast';
  const tabs = markTabs(node, ctxScope, hinted, pos?.rootPrefix ?? null); // LR-D11 → SegmentedControl 갈래(LR-D39)
  if (tabs) return tabs;
  if (isButtonGroupLike(node, role, ctxScope, hinted)) return 'button-group';
  if (isLrIconFrame(node) && role !== 'button') return 'icon'; // LR-D18 — 도형 아이콘 포함(아이콘 버튼 모양 Button · 탭 · 버튼 묶음은 앞에서)
  if (role === 'button' && isSmallTextChip(node)) return 'chip';
  if (!['button', 'chip', 'toast', 'icon'].includes(role) && isBadgeLike(node)) return 'badge';
  if (isTitleLike(node, role)) return 'text-group';
  if (isProfileLike(node, role)) return 'profile';
  if (isTallFieldLike(node, role)) return 'field'; // LR-D26
  if (role === 'container' && siblings && lrRepeatItems(siblings).has(node)) return 'item';
  if (role === 'container' && isLrListParent(node)) return 'list';
  if (role === 'background' && (node.type === 'ELLIPSE' || node.type === 'RECTANGLE') && !hasImageFill(node)) {
    const d = dims(node);
    if (d && d.w <= 24 && d.h <= 24) return 'swatch';
  }
  return role;
}

/** 형제 번호(LR-D6) — 바꾸는 노드 가운데 같은 갈래가 2개 이상일 때만 시각 순서로 1부터. 맨 위는 번호 없음. */
function numberLayerSiblings(decided: Decided[], depth: number): void {
  const count = new Map<string, number>();
  const base = (d: Decided): string | null =>
    !d.skip && !d.keepName && d.name?.endsWith(' #') ? d.name.slice(0, -2) : null;
  for (const d of decided) {
    const b = base(d);
    if (b) count.set(b, (count.get(b) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  for (const d of decided) {
    const b = base(d);
    if (!b) continue;
    if (depth === 0 || (count.get(b) ?? 0) < 2) d.name = b;
    else {
      const n = (seen.get(b) ?? 0) + 1;
      seen.set(b, n);
      d.name = `${b} ${n}`;
    }
  }
}

async function decideLayerRenamer(
  node: SceneNode,
  ancestorName: string | null,
  pos: Pos,
  parentRole: string | null,
): Promise<Decided> {
  AVATAR_UNIT.delete(node); // LR-D62 · LR-D63 — 아바타 묶음 표시도 이번 판정으로만
  AVATAR_PIC.delete(node); // B.93 — 그림 자리 표시 · 감싸개 표시도
  AVATAR_WRAP.delete(node);
  clearColTableInfo(node); // LR-D61 — 열 표 정보는 이번 판정으로만(판정이 데이터 표시 다듬기에 닿기 전에 끝나도 남지 않게)
  if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') return withMainRole(node, { skip: true, keep: 'component' }); // B.94 LR-D68
  if (node.type === 'TEXT') {
    // LR-D12 보강 ⓒ(TB-D7) — 글자만 탭의 직속 글자는 Tab N(글자는 원래 건너뛰지만 이 경우만).
    if (!node.locked && parentRole === 'tabs' && pos.parentNode && isVisible(node) && isFlatTabsLike(pos.parentNode)) {
      return { skip: false, name: 'Tab #', role: 'tab' };
    }
    // LR-D39 — 글자만 탭인 구조 SegmentedControl의 직속 글자는 Segment N.
    if (!node.locked && parentRole === 'segmented-control' && pos.parentNode && STRUCT_NAV.has(pos.parentNode) && isVisible(node) && isFlatTabsLike(pos.parentNode)) {
      return { skip: false, name: 'Segment #', role: 'segment' };
    }
    // LR-D25(FC-D5) — 라벨 글자는 Label(글자 예외 둘째).
    if (isFormLabel(node, parentRole, pos.parentNode)) return { skip: false, name: 'Label', role: 'label' };
    return { skip: true, keep: 'text' };
  }
  if (node.type === 'INSTANCE') return withMainRole(node, { skip: true, keep: 'instance' }); // B.94 LR-D68
  if (node.locked) return { skip: true, keep: 'locked' };
  if (!isVisible(node)) return { skip: true, keep: 'hidden' }; // B.89 LR-D60 — 숨긴 레이어는 서브트리째 그대로(섹션 · 맨 위보다 먼저)
  // LR-D14 ⓐ(CS-D4) — Figma 섹션은 맨 위든 안쪽이든 이름을 지키고 받은 맥락만 넘긴다(역할 기록 없음 · 치수는 자기 것 — LR-D21).
  if (node.type === 'SECTION') return { skip: false, name: node.name, keepName: true, ctxPass: true };

  // 맨 위, 또는 섹션째 고른 캔버스 화면(LR-D14 ⓑ — CS-D3)은 맨 위 갈래(페이지 이름).
  if ((pos.depth === 0 || pos.canvasScreen) && isContainerType(node)) {
    // B.93 LR-D67 — 맨 앞: 고른 열이 부모 열 중심 표의 열이면 표째처럼 Column(구조 낱말 이름이면 이름만 지킴).
    const col = pos.depth === 0 && !pos.canvasScreen ? inheritColumn(node) : null;
    if (col) return { skip: false, name: col.name, role: 'table-column', ctxName: col.ctx, ...(col.keepName ? { keepName: true } : {}) };
    const root = layerRenamerRoot(node);
    const keepWord = LR_KEEP_WORDS.has(kebab(node.name)); // LR-D7 — 맨 위도 구조 낱말이면 보이는 이름만 지킴
    const ctx = keepWord && kebab(node.name) === 'sidebar' ? 'Sidebar' // LR-D45
      : keepWord && kebab(node.name) === 'header' ? 'Header' // LR-D55 맨 위 — 이름만 보고 넘김
      : root.name === 'CardGallery' || root.name === 'CardGrid' || keepWord ? root.name : undefined;
    return {
      skip: false,
      name: keepWord ? node.name : root.name,
      ...(keepWord ? { keepName: true } : {}),
      ...(root.role ? { role: root.role } : {}),
      ...(ctx ? { ctxName: ctx } : {}),
    };
  }

  const token = await primaryToken(node);
  const ctxScope = (ancestorName ? pickScope(ancestorName) : null) ?? (token?.context ? pickScope(token.context) : null);
  let role = resolveRole(node, token, pos, parentRole, ctxScope);
  // 이름 힌트는 아이콘 프레임에서도 구해 다듬기 · LR-D13 ④에 넘긴다 — 역할 반영은 아이콘 프레임이 아닐 때만(TB-D9 · TB-D10).
  const iconFrame = isIconFrameNode(node);
  const hintedRole = isContainerType(node) ? hintRole(node, pos.rootPrefix) : null;
  // `menu`는 반영하지 않는다 — 다듬기 4번(한 열)에서만 역할이 된다(LR-D34 · N4). `table` · `accordion` · `carousel`도(LR-D59 — 판정 신호로만).
  if (hintedRole && hintedRole !== 'menu' && !DATA_ROLES.has(hintedRole) && !iconFrame && (role === hintedRole || HINT_WEAK_ROLES.has(role))) role = hintedRole;
  // LR-D13 ④(TB-D10′) — 이름 힌트 button인 아이콘 버튼 모양은 Icon 대신 Button.
  if (role === 'icon' && hintedRole === 'button' && isIconButtonShape(node)) role = 'button';
  // LR-D46 — 부모가 오토레이아웃이 아니어도 기하로 aside(구조 폴백만 덮음 — 지금 regionRole은 가로 오토레이아웃 부모만).
  if (STRUCT_FALLBACK_ROLES.has(role) && isFreeAside(node, pos, ctxScope)) role = 'aside';
  const preRefine = role;
  role = refineLayerRole(node, role, ctxScope, hintedRole, pos.siblings, pos.parentNode, parentRole, pos);
  // ②″ 아바타 — 부모에 아바타 묶음 · 그림 자리 · 감싸개 표시가 있으면 아바타 갈래를 보지 않는다(B.92 — 묶음 안은 ②′ 부품만 · B.93).
  const inWrap = !!pos.parentNode && AVATAR_WRAP.has(pos.parentNode);
  const inAvatarGroup = !!pos.parentNode && (AVATAR_UNIT.has(pos.parentNode) || AVATAR_PIC.has(pos.parentNode) || inWrap);
  if (!inAvatarGroup && !AVATAR_SKIP_PARENT.has(parentRole ?? '') && AVATAR_ROW_FROM.has(role) && isAvatarRow(node)) role = 'avatar-group'; // LR-D65 — 아바타 줄(맨 앞 — 칸 갈래보다 먼저)
  else if (parentRole === 'profile' && isAvatarLike(node)) { role = 'avatar'; markProfileAvatar(node); } // LR-D20 — Profile 안의 아바타(부모 역할 기준)
  else if (parentRole === 'profile' && pos.parentNode && STRUCT_NAV.has(pos.parentNode) && isAvatarSpot(node)) { role = 'avatar'; markProfileAvatar(node); } // LR-D41 ③ — 구조 사이드바 Profile은 아바타 자리도
  else if (inWrap) { // B.93 LR-D66 감싸개 안쪽 C — 사진 프레임은 Image(그림 자리 표시), 넓힌 묶음은 표시만(역할 그대로), 사진 잎은 Image
    if (isPhotoFrame(node)) { role = 'image'; AVATAR_PIC.add(node); }
    else if (isPhotoLeaf(node)) role = 'image';
    else if (avatarParts(node, true)) AVATAR_UNIT.add(node);
  } else if (inAvatarGroup) { // 아바타 묶음 안 — ②′ 아바타 부품 · 그림 자리 사진 프레임 안의 사진 잎은 Image(B.93)
    if (pos.parentNode && AVATAR_PIC.has(pos.parentNode) && isPhotoLeaf(node)) role = 'image';
  } else if (parentRole === 'cell') { // LR-D62 — 표 칸 바로 아래 아바타(사진 · 그림) → ⓔ 큰 아바타 → LR-D66 감싸개(B.93)
    if (markCellAvatar(node) || markBigAvatar(node)) role = 'avatar';
    else if (avatarWrapChild(node, role, true)) { role = 'avatar'; AVATAR_WRAP.add(node); }
  } else if (!AVATAR_SKIP_PARENT.has(parentRole ?? '') && AVATAR_FROM.has(role) && markOuterAvatar(node, AVATAR_BACK_PARENT.has(parentRole ?? '') ? pos.siblings : undefined)) role = 'avatar'; // LR-D63 — 표 밖 아바타(ⓓ′ 둥근 뒤판 곁 사진은 허용 부모에서만 형제를 봄)
  else if (!AVATAR_SKIP_PARENT.has(parentRole ?? '') && (AVATAR_FROM.has(role) || role === 'card') && markBigAvatar(node)) role = 'avatar'; // LR-D63 ⓔ — 큰 아바타(B.93 — 덮는 역할 + card)
  else if (!AVATAR_SKIP_PARENT.has(parentRole ?? '') && (AVATAR_FROM.has(role) || role === 'button' || role === 'chip') && isCountCell(node) && (pos.siblings ?? []).some((k) => k !== node && isVisible(k) && isAvatarShape(k))) role = 'more'; // LR-D64 — 아바타 곁 수 칸(덮는 역할 + button · chip)
  else if (!AVATAR_SKIP_PARENT.has(parentRole ?? '') && avatarWrapChild(node, role, false)) { role = 'avatar'; AVATAR_WRAP.add(node); } // LR-D66 — 같은 크기 감싸개 › 아바타 → 바깥 Avatar(B.93 — 구조 폴백만)
  // ②′ 탭 칸 · 밑줄(LR-D12) — 부모 역할 tabs의 칸은 tab, 밑줄은 Divider(TB-D5). 구조 칸 안의 밑줄도 Divider.
  const parentNode = pos.parentNode;
  // ②′ 안쪽 부품(LR-D24) · 묶음의 글자 묶음 라벨(LR-D25) — 부모가 구조 폼 컨트롤일 때.
  const formPart = parentNode && STRUCT_FORM.has(parentNode)
    ? (isFormLabel(node, parentRole, parentNode) ? 'label' : formPartRole(node, parentRole, parentNode, pos.siblings))
    : null;
  // ②′ 데이터 표시 부품(LR-D56–LR-D58) — 다른 ②′ 갈래보다 먼저. 정하지 못하면 다른 갈래로.
  // LR-D61 — 부모에 열 표 정보가 있으면(부모 역할과 상관없이) 열 갈래가 먼저 · 행 표 갈래(TABLE_INFO)는 보지 않음.
  const colInfo = colTableInfoOf(parentNode);
  const dataPart = colInfo ? colPartRole(node, role, colInfo) : parentNode && STRUCT_DATA.has(parentNode) ? dataPartRole(node, role, parentNode, parentRole) : null;
  if (dataPart) role = dataPart;
  else if (formPart) role = formPart;
  else if (parentRole === 'tabs') {
    if (parentNode && isFlatTabsLike(parentNode)) {
      if (isVisible(node)) role = 'background'; // ⓒ 글자만 탭의 선택 배경(글자 아닌 보이는 직속 자식은 그것 하나)
    } else if (isUnderlineStrip(node)) role = 'divider';
    else if (isTabCell(node)) {
      role = 'tab';
      STRUCT_TAB_CELLS.add(node);
    }
  } else if (parentNode && STRUCT_TAB_CELLS.has(parentNode)) {
    if (isUnderlineStrip(node)) role = 'divider';
    else if (node === cellBackgroundOf(parentNode)) role = 'background'; // ⓓ 칸 배경(TB-D9)
  } else if (parentRole === 'button-group' && !FORM_ROLES.has(role) && (role !== 'chip' || isChip28Only(node)) && isGroupButton(node)) role = 'button'; // LR-D13 ③ — 칩 판정은 B.81 한도 24(LR-D17 받아들임)
  else if (parentNode && (parentRole === 'pagination' || parentRole === 'links') && STRUCT_NAV.has(parentNode)) {
    const part = navPartRole(node, parentRole, parentNode); // ②′ 탐색 부품(LR-D35)
    if (part) role = part;
  } else if (parentRole === 'menu' && isMenuItem(node, role)) role = 'item'; // ②′ 메뉴 항목(LR-D35)
  else if (parentNode && STRUCT_NAV.has(parentNode) && parentRole === 'segmented-control') {
    // ②′ Segment(LR-D39) — 탭 칸 → segment(구조 칸 표시 그대로), 글자만 탭의 선택 배경 → Background, 밑줄 후보 → Divider.
    if (isFlatTabsLike(parentNode)) {
      if (isVisible(node)) role = 'background';
    } else if (isUnderlineStrip(node)) role = 'divider';
    else if (isTabCell(node)) {
      role = 'segment';
      STRUCT_TAB_CELLS.add(node);
    }
  } else if (parentNode && STRUCT_NAV.has(parentNode) && parentRole === 'stepper') {
    const part = stepPartRole(node); // ②′ Step · Connector(LR-D40)
    if (part) role = part;
  } else if (parentNode && STRUCT_HEADER_NAV.has(parentNode) && parentRole === 'nav') {
    if (SIDE_ITEM_FROM.has(role) && isSideMenuRow(node, 2, 80)) role = 'item'; // ②′ 헤더 Nav Item(LR-D54)
  } else if (parentNode && STRUCT_NAV.has(parentNode) && parentRole === 'nav' && SIDE_ITEM_FROM.has(role) && isSideMenuItem(node)) role = 'item'; // ②′ 사이드바 Nav Item(LR-D41 ②)
  else if (parentNode && AVATAR_UNIT.has(parentNode)) {
    const part = avatarPartRole(node, parentNode); // ②′ 아바타 부품(LR-D62 · LR-D63) — Image · Background · Initials · Status
    if (part) role = part;
  }
  else if (parentRole === 'more' && (node.type === 'FRAME' || node.type === 'GROUP') && isCountText(node)) role = 'count'; // ②′ 수 칸 부품(LR-D64 · AV-D10) — 수 글자 감싸개 Count
  if (role !== 'avatar' && !inWrap) AVATAR_UNIT.delete(node); // B.92 — ②′ 다른 갈래가 역할을 바꾸면 아바타 묶음 표시를 지움(감싸개 안쪽 C는 남김 — B.93 LR-D66)
  const lrList = preRefine === 'container' && role === 'list'; // LR-D19 — 구조로 지은 List는 덮어쓰기 1을 받지 않음
  const dataGroup = DATA_GROUP_NAME.get(node); // DT-D7 — 구조 슬라이드 묶음 · 점 묶음
  let name = dataGroup ?? (lrList ? 'List' : layerRenamerName(node, role, pos, parentRole, ancestorName));
  const refinedName = name; // ④ 덮어쓰기가 이름을 바꿨는지 보려고(LR-D19 · LR-D20 맥락 통과는 바꾸지 않았을 때만)
  const originalName = node.name.toLowerCase();
  const formRole = FORM_ROLES.has(role); // 폼 역할은 덮어쓰기 1 · 2 · 3을 모두 건너뜀(LR-D27)
  const dataStruct = STRUCT_DATA.has(node);
  // 데이터 표시 역할 · 부품은 역할로, 아코디언 항목 · 묶음은 구조 표시로(LR-D59 — isSideStruct와 같은 방식).
  const dataRole = DATA_ROLES.has(role) || DATA_PARTS.has(role) || (dataStruct && (role === 'item' || !!dataGroup));
  const navRole = NAV_ROLES.has(role) || NAV_PARTS.has(role) || isSideStruct(node, role) || dataRole; // 탐색 역할 · 부품 · 구조 사이드바 셋도 덮어쓰기 1 · 2 · 3을 모두 건너뜀(LR-D36 · LR-D38)
  const newGroupRole = role === 'tabs' || role === 'tab' || role === 'button-group' || role === 'avatar-group' || formRole || navRole; // "그 밖" 덮어쓰기 1 · 3을 건너뜀(LR-D11–LR-D13)
  if (newGroupRole || lrList) {
    /* 덮어쓰기 1 건너뜀(List는 다시 정리해도 List — 이름 낱말 list → CardList 제외) */
  } else if (isContainerType(node) && /(scroll|track)/.test(originalName)) {
    name = 'Scroll';
    role = 'section';
  } else if (isContainerType(node) && /(list|grid)/.test(originalName) && role !== 'card') {
    name = ancestorName === 'ScrollSection' ? 'Scroll-CardList' : 'CardList';
    role = 'list';
  }
  if (
    !formRole &&
    !navRole &&
    ['Section', 'Article', 'ScrollSection', 'Content'].includes(ancestorName ?? '') &&
    isLayerSubCommonCandidate(node)
  ) {
    name = 'SubCommon';
    role = 'header';
  }
  if (newGroupRole) {
    /* 덮어쓰기 3 건너뜀 */
  } else if (
    ancestorName === 'CategoryIndex' &&
    pos.depth === 1 &&
    isContainerType(node) &&
    (node.name.toLowerCase().includes('wrap') || pos.total === 1)
  ) {
    name = 'CategoryWrap';
  } else if (ancestorName === 'EditorialFeed' && pos.depth === 1 && pos.index === 1) {
    name = 'SubInfo';
  }
  // 번호(' #')는 형제를 모두 판정한 뒤 numberLayerSiblings가 붙인다(LR-D6).
  const judged = name.endsWith(' #') ? name.slice(0, -2) : name;
  // LR-D19 · LR-D20 — 구조 폴백에서 Item · List · Profile이 된 노드는 지금(Group · Row · Stack)처럼 맥락을 통과시킨다.
  const lrPass = !dataStruct && ['container', 'stack-x', 'stack-y'].includes(preRefine) && ['item', 'list', 'profile'].includes(role) && name === refinedName && judged !== 'Controls';
  // 구조 낱말 이름은 보이는 이름만 지킨다 — 판정 · 역할 · 맥락은 바꾸는 노드와 같다(LR-D7).
  const keepWord = LR_KEEP_WORDS.has(kebab(node.name));
  // LR-D45 — 이름 `Sidebar`(지킨 이름 · 판정 이름)는 자식에게 사이드바 맥락을 넘긴다(passthrough 아님 — GROUP 사이드바).
  const sideCtx = judged === 'Sidebar' || (keepWord && kebab(node.name) === 'sidebar');
  // LR-D55 — 이름 `Header`(지킨 이름)가 페이지 수준 헤더 띠면 자식에게 헤더 맥락을 넘긴다(passthrough 아님 — GROUP 헤더).
  const headCtx = !sideCtx && keepWord && kebab(node.name) === 'header' && isPageHeaderBand(node, pos, ctxScope);
  // LR-D59 — 표 줄은 `Row`여도 passthrough가 아니고 맥락 `Table`(HeaderRow의 header 낱말을 맥락으로 넘기지 않게), 묶음 Slides · Dots는 passthrough.
  const rowCtx = role === 'header-row' || role === 'table-row';
  // LR-D61 — 열 · 머리 칸은 이름을 지켰어도 늘 맥락 `Table`(판정 이름 HeaderCell의 header 낱말을 넘기지 않게).
  const colCtx = role === 'table-column' || role === 'header-cell';
  const passthrough = !sideCtx && !headCtx && !rowCtx && !colCtx && (LR_PASS_BASES.has(judged) || lrPass || !!dataGroup || role === 'avatar-group'); // B.92 보강 — 아바타 줄은 맥락 통과
  const articleCardList = judged === 'CardList' && ancestorName === 'Article';
  const ctxName = articleCardList ? 'Article' : sideCtx ? 'Sidebar' : headCtx ? 'Header' : colCtx || (rowCtx && !keepWord) ? 'Table' : passthrough ? ancestorName ?? undefined : keepWord ? judged : undefined;
  return {
    skip: false,
    name: keepWord ? node.name : name,
    role,
    ...(lrList && role === 'list' ? { childParentRole: 'container' } : {}), // 덮어쓰기 2(header)만 빠짐
    ...(keepWord ? { keepName: true } : {}),
    ...(ctxName ? { ctxName } : {}),
    ...(passthrough ? { passthrough: true } : {}),
  };
}

/** 패널 열쇠를 못 찾은 줄(맨 뒤) — 유한한 값(-Infinity끼리 빼면 NaN). ia-v4 §4.4 B.97 구현 메모. */
const PANEL_MISS = -Number.MAX_SAFE_INTEGER;

/** 부모가 오토레이아웃(가로 · 세로 · 격자)인가 — `layoutOf`는 GRID를 null로 돌려주므로 `layoutMode` 값으로만 본다(B.97 PO-D1 · PO-D2). */
function isAutoLayoutParent(p: BaseNode | null | undefined): boolean {
  const m = p && 'layoutMode' in p ? (p as { layoutMode?: string }).layoutMode : undefined;
  return m === 'HORIZONTAL' || m === 'VERTICAL' || m === 'GRID';
}

/** 패널 정렬 열쇠 — 큰 값이 패널 위. 오토레이아웃 부모는 배열 순서(-i), 그 밖은 배열 역순(i). 못 찾음(-1)은 맨 뒤. */
function panelKey(i: number, parent: BaseNode | null | undefined): number {
  if (i < 0) return PANEL_MISS;
  return isAutoLayoutParent(parent) ? -i : i;
}

/** 패널 위가 앞인 비교 사슬 — 페이지에서 노드까지 각 단계의 패널 열쇠(그 단계 부모 모양별). 부모 없음이면 null(맨 뒤). */
function panelChain(n: SceneNode): number[] | null {
  if (!n.parent) return null;
  const chain: number[] = [];
  let cur: BaseNode = n;
  while (cur.parent && 'children' in cur.parent && Array.isArray((cur.parent as { children?: unknown }).children)) {
    const id = cur.id;
    chain.unshift(panelKey((cur.parent as ChildrenMixin).children.findIndex((k) => k.id === id), cur.parent));
    cur = cur.parent;
  }
  return chain;
}

/**
 * 미리보기 트리 줄 순서(ia-v4 §4.4 LR-D53) — 판정 · 번호는 시각 순서 그대로 두고, 내보내는 줄만 레이어 패널 순서
 * (같은 부모의 형제는 오토레이아웃 부모면 자식 배열 순서, 그 밖은 역순 — B.97 PO-D1 · 맨 위 여럿은 패널 위가 앞)로 다시 쌓는다. 깊이 우선 모양(부모 줄이 자식 줄 앞)은 지킨다.
 */
function panelOrder(col: Collect, selection: readonly SceneNode[]): void {
  type Entry = { n: RenameNode; kids: Entry[] };
  const roots: Entry[] = [];
  const stack: Entry[] = [];
  for (const n of col.nodes) {
    const e: Entry = { n, kids: [] };
    while (stack.length && stack[stack.length - 1].n.depth >= n.depth) stack.pop();
    if (stack.length) stack[stack.length - 1].kids.push(e);
    else roots.push(e);
    stack.push(e);
  }
  const idx = col.layerIdx ?? new Map<string, number>();
  const byLayer = (a: Entry, b: Entry): number => (idx.get(b.n.id) ?? PANEL_MISS) - (idx.get(a.n.id) ?? PANEL_MISS);
  const sortKids = (e: Entry): void => {
    e.kids.sort(byLayer); // Array.prototype.sort는 안정 정렬
    e.kids.forEach(sortKids);
  };
  roots.forEach(sortKids);
  const sel = new Map(selection.map((s) => [s.id, s]));
  const chains = new Map(roots.map((r) => { const s = sel.get(r.n.id); return [r, s ? panelChain(s) : null] as const; }));
  roots.sort((a, b) => {
    const ca = chains.get(a) ?? null, cb = chains.get(b) ?? null;
    if (!ca || !cb) return ca ? -1 : cb ? 1 : 0; // 부모 없음은 맨 뒤(받은 순서)
    for (let i = 0; i < Math.min(ca.length, cb.length); i++) if (ca[i] !== cb[i]) return cb[i] - ca[i]; // 열쇠가 큰 쪽 = 패널 위가 앞
    return ca.length - cb.length; // 조상이 앞
  });
  const out: RenameNode[] = [];
  const flat = (e: Entry): void => { out.push(e.n); e.kids.forEach(flat); };
  roots.forEach(flat);
  col.nodes = out;
  const pos = new Map<string, number>();
  out.forEach((n, i) => { if (!pos.has(n.id)) pos.set(n.id, i); });
  col.changes.sort((a, b) => (pos.get(a.id) ?? Infinity) - (pos.get(b.id) ?? Infinity));
}

/**
 * 시각 순서(ia-v4 §4.4 LR-D3). 오토레이아웃 부모의 자식은 레이어 순서 그대로(그 순서가 곧 화면 순서).
 * 그 밖은 위 모서리 순으로 놓고 지금 줄의 세로 범위(합집합)와 겹치면 같은 줄(맞닿음은 아님), 줄 안은 x 순.
 */
function sortLayerChildren(nodes: readonly SceneNode[], parent: SceneNode | null): readonly SceneNode[] {
  const lm = parent ? (parent as { layoutMode?: string }).layoutMode : undefined;
  if (lm === 'HORIZONTAL' || lm === 'VERTICAL') return nodes;
  const box = (n: SceneNode): { x: number; y: number; h: number } | null => {
    const r = n as { x?: number; y?: number; height?: number };
    return typeof r.x === 'number' && typeof r.y === 'number' && Number.isFinite(r.x) && Number.isFinite(r.y)
      ? { x: r.x, y: r.y, h: typeof r.height === 'number' && Number.isFinite(r.height) ? r.height : 0 }
      : null;
  };
  const sortable = nodes
    .map((node, index) => ({ node, index, b: box(node) }))
    .filter((e): e is { node: SceneNode; index: number; b: { x: number; y: number; h: number } } => e.b !== null);
  if (sortable.length < 2) return nodes;
  const byTop = [...sortable].sort((a, b) => a.b.y - b.b.y || a.b.x - b.b.x || a.index - b.index);
  const rows: (typeof byTop)[] = [];
  let bottom = -Infinity;
  for (const e of byTop) {
    if (rows.length && e.b.y < bottom) {
      rows[rows.length - 1].push(e);
      bottom = Math.max(bottom, e.b.y + e.b.h);
    } else {
      rows.push([e]);
      bottom = e.b.y + e.b.h;
    }
  }
  const visuallySorted = rows.flatMap((row) => [...row].sort((a, b) => a.b.x - b.b.x || a.index - b.index).map((e) => e.node));
  const result = [...nodes];
  sortable.forEach(({ index }, i) => { result[index] = visuallySorted[i]; });
  return result;
}

async function recurse(
  nodes: readonly SceneNode[],
  ancestorName: string | null,
  opts: Opts,
  col: Collect,
  depth: number,
  parentLayout: Pos['parentLayout'],
  parentId: string | null,
  parentRole: string | null,
  parentDims: { w: number; h: number } | null,
  ctxDepth: number,
  rootPrefix: string | null,
  parentNode: SceneNode | null,
  /** 판정 깊이 기준(LR-D14 ⓑ) — 섹션째 고른 캔버스 화면의 자손은 그 화면을 맨 위로 보고 깊이를 센다. */
  judgeBase = 0,
): Promise<void> {
  const orderedNodes = opts.strategy === 'layer-renamer' ? sortLayerChildren(nodes, parentNode) : nodes;
  // LR-D53 · B.97 — 실제 자식 배열 번호(패널 순서용 — 열쇠는 부모 모양별, `panelKey`). 객체 동일성이 아니라 id로 찾는다(Figma 노드 객체는 읽을 때마다 같다는 보장이 없음).
  const layerIndex = col.layerIdx && depth > 0 ? new Map(nodes.map((k, i) => [k.id, i])) : null;
  const total = orderedNodes.length;
  // 랜드마크 슬롯 — 실제로 리네임 대상이 되는 "보이는 컨테이너"만 센다.
  // 숨김 레이어·TEXT·인스턴스가 자리를 차지하면 header/footer가 엉뚱한 노드로 밀린다.
  const slotOf = new Map<number, number>();
  let slots = 0;
  for (let i = 0; i < total; i++) if (isLandmarkCandidate(orderedNodes[i])) slotOf.set(i, slots++);
  // 형제 신호: 배경막 위치(그 뒤 = modal 후보) · 아바타 존재(작은 점 = status 후보).
  const overlayAt = findOverlayIndex(orderedNodes, parentDims);
  const hasAvatarSibling = orderedNodes.some((n) => n.type === 'ELLIPSE' && hasImageFill(n));
  const posOf = (i: number): Pos => {
    const node = orderedNodes[i];
    // 좁은 컬럼(aside) 비율은 형제 최대폭이 아니라 부모 폭 대비로 잰다.
    const d = dims(node);
    const widthFrac = d != null && parentDims && parentDims.w > 0 ? d.w / parentDims.w : null;
    const heightFrac = d != null && parentDims && parentDims.h > 0 ? d.h / parentDims.h : null;
    return {
      index: i, total, parentLayout, depth: depth - judgeBase, widthFrac, heightFrac, parentDims,
      regionIndex: slotOf.get(i) ?? -1,
      regionTotal: slots,
      isOverlay: i === overlayAt,
      afterOverlay: overlayAt >= 0 && i > overlayAt,
      hasAvatarSibling,
      ctxDepth,
      parentNode,
      siblings: orderedNodes,
      rootPrefix,
      ...(opts.strategy === 'layer-renamer' && isCanvasScreen(node) ? { canvasScreen: true } : {}),
      ...(opts.strategy === 'layer-renamer' ? { lrThumb: true } : {}),
    };
  };
  // Layer Renamer — 형제를 모두 판정한 뒤 번호를 매긴다(ia-v4 §4.4 LR-D6 — 겹칠 때만). legacy는 지금처럼 한 노드씩.
  // 조상에 막힌 선택 루트(RA-D4) — 흐린 줄 하나(keep)로만, 서브트리 · 역할 기록 없음.
  const blocked: (KeepReason | null)[] = orderedNodes.map((n) => (depth === 0 ? ancestorKeep(n) : null));
  const decideAt = async (i: number): Promise<Decided> => {
    const b = blocked[i];
    return b ? { skip: true, keep: b } : decide(orderedNodes[i], ancestorName, posOf(i), opts, parentRole);
  };
  const pre: Decided[] = [];
  if (opts.strategy === 'layer-renamer') {
    for (let i = 0; i < total; i++) pre[i] = await decideAt(i);
    numberLayerSiblings(pre, depth);
  }
  for (let i = 0; i < total; i++) {
    const node = orderedNodes[i];
    const before = node.name; // apply 시 node.name이 바뀌므로 먼저 캡처
    const pos = posOf(i);
    const decided = pre[i] ?? (await decideAt(i));
    let contextForChildren: string | null = before;
    let ctxDepthForChildren = 0;
    let after: string | undefined;
    let nameKey: string | undefined;
    // 보존한 선택 루트의 접두사(ia-v4 §4.4) — 루트 이름의 pickScope가 역할 낱말이 아닐 때만. 자식에게 내려보낸다.
    let prefixForChildren = rootPrefix;
    if (depth === 0) {
      const sc = decided.keep === 'root' ? pickScope(before) : null;
      prefixForChildren = sc && !isScopeRole(sc) ? sc : null;
    }

    // 빈 이름('' — 기본명)을 지킨 노드도 이 블록을 타야 역할 기록 · 맥락 통과가 된다(S-2b — 이름이 아니라 undefined로 가른다)
    if (!decided.skip && decided.name !== undefined) {
      // 보이는 이름 = 판정 이름에서 루트 접두사를 뗀 것. 판정 이름은 그대로 맥락으로 쓴다(역할 · 토큰 맥락이 지금과 같게).
      // 아이콘 모양 이름을 그대로 두는 경우(A1)는 접두사를 떼지 않는다.
      const visible = decided.keepName ? decided.name : stripRootPrefix(decided.name, rootPrefix, decided.role);
      if (visible !== decided.name) nameKey = decided.name;
      // 이름 힌트로 이름을 둔 노드는 저장된 키가 지금 이름과 이어질 때만 남긴다(ia-v4 §4.4 "이름 힌트" — A1과 다름).
      if (decided.keepKey) nameKey = nameKeyFor(before, readPluginKey(node, NAME_KEY));
      // 숫자 접미사 없음 — 형제가 같은 이름이어도 그대로(Figma는 중복 이름 허용).
      if (visible !== before) {
        after = visible;
        col.changes.push({ id: node.id, before, after, ...(nameKey ? { nameKey } : {}) });
        if (opts.apply) node.name = after;
      }
      // 판정한 역할을 노드에 남긴다 — 다음 이름 정리와 텍스트 스타일 label 판정이 읽어 이름 파싱 추측을 없앤다.
      // 이름이 안 바뀐 재실행에서도 기록해 예전 리네임 결과에 값을 채운다(멱등).
      if (opts.apply && decided.role && writeRole(node, decided.role)) col.writes++;
      if (opts.apply && writeNameKey(node, nameKey ?? null)) col.writes++;
      // 지킨 이름 표시(S-2b SC-D51) — 사람 이름을 지킨 노드는 지금 이름, 아니면 지운다(다음 실행에서 ⓐ로 바뀌지 않게).
      if (opts.apply && writeKept(node, decided.kept ? before : null)) col.writes++;
      // 맥락: 일반 레이아웃(passthrough)은 받은 맥락을 그대로 통과, 그 외엔 내 새 이름.
      // 이름 힌트로 이름을 둔 노드는 이름이 아니라 기록한 역할 낱말을 넘긴다(디자이너 낱말을 자손이 베끼지 않게).
      contextForChildren = decided.ctxPass ? ancestorName : decided.ctxName ?? (decided.passthrough ? ancestorName : decided.name);
      if (decided.passthrough) ctxDepthForChildren = ctxDepth + 1;
    }
    // B.94 LR-D68 — 인스턴스 · 컴포넌트 · 세트는 이름 · keep 그대로, 메인 이름의 역할만 기록하거나 맞지 않는 옛 값을 지운다.
    if (opts.apply && decided.skip && (decided.keep === 'instance' || decided.keep === 'component')) {
      if (decided.role ? writeRole(node, decided.role) : decided.clearRole && clearRole(node)) col.writes++;
    }

    // 영향 여부와 무관하게 트리에 담는다(전체 서브트리 + 영향 노드 강조).
    if (col.layerIdx && depth > 0) col.layerIdx.set(node.id, panelKey(layerIndex?.get(node.id) ?? -1, parentNode));
    col.nodes.push({ id: node.id, name: before, type: node.type, depth, parentId, after, keep: decided.keep, role: decided.role, ...(nameKey ? { nameKey } : {}), ...(decided.kept ? { kept: true } : {}), ...(decided.clearRole ? { clearRole: true } : {}) });

    // 제외 대상은 서브트리째 건너뛴다 — decide()가 노드 자신만 스킵하면 내부는 그대로 리네임돼
    // 메인 컴포넌트 내부 이름(→ 모든 인스턴스에 전파)과 잠금 레이어까지 덮어쓰게 된다.
    // 아이콘 프레임은 안을 정리하지 않는다(인스턴스 안처럼 — ia-v4 §4.4 A1, 깊이 · 판정 역할과 무관).
    if (
      'children' in node &&
      !blocked[i] &&
      !isSkippedSubtree(node) &&
      // 아이콘 프레임은 안을 짓지 않는다 — LR은 도형 아이콘도(LR-D18), 아이콘 프레임 크기의 탭 · 버튼 묶음은 자식을 처리(LR-D12 보강).
      (opts.strategy === 'layer-renamer'
        ? !isLrIconFrame(node) || decided.role === 'tabs' || decided.role === 'button-group' || STRUCT_FORM.has(node) || decided.role === 'box' || decided.role === 'track' || (STRUCT_NAV.has(node) && NAV_ROLES.has(decided.role ?? '')) || STRUCT_DATA.has(node) || AVATAR_UNIT.has(node) // 구조 IconGroup도(LR-D35) · 구조 점 묶음도(LR-D58) · 아바타 묶음도(LR-D62 · LR-D63)
        : !isIconFrameNode(node)) &&
      (opts.strategy !== 'layer-renamer' || depth - judgeBase < opts.maxDepth)
    ) {
      // 자식 역할은 부모에게 "실제로 부여된" 역할에서만 파생한다(구조 재판정 금지) —
      // 그래야 nav처럼 list를 앞지르는 역할이 붙었을 때 자식이 엉뚱하게 item이 되지 않는다.
      const childDims = decided.passthrough ? parentDims : dims(node);
      const childBase = pos.canvasScreen && depth - judgeBase > 0 ? depth : judgeBase; // 페이지 이름을 받은 깊이 1+ 캔버스 화면
      await recurse(node.children, contextForChildren, opts, col, depth + 1, layoutOf(node), node.id, decided.childParentRole ?? decided.role ?? null, childDims, ctxDepthForChildren, prefixForChildren, node, childBase);
    }
  }
}

/** decide() 결과. keepKey = 저장된 dsNameKey를 맞으면 남김(이름 힌트), ctxName = 자식에게 넘길 맥락(이름 대신). */
interface Decided {
  skip: boolean;
  name?: string;
  passthrough?: boolean;
  role?: string;
  keep?: KeepReason;
  keepName?: boolean;
  keepKey?: boolean;
  ctxName?: string;
  /** 사람이 지은 이름이라 지킨 노드(S-2b) — `RenameNode.kept` · 적용 때 `dsKept`. */
  kept?: boolean;
  /** 받은 맥락만 그대로 넘김(치수 · ctxDepth는 자기 것 — 섹션 LR-D21). 맥락이 없으면 없음. */
  ctxPass?: boolean;
  /** 자식에게 넘길 부모 역할(기록 역할과 다를 때 — LR-D19 List는 자식이 지금 판정을 받게 container). */
  childParentRole?: string;
  /** 남은 `dsRole`을 지움(B.94 LR-D68 IC-D6 — 메인 이름이 역할 낱말이 아닌 인스턴스 · 컴포넌트 · 세트). */
  clearRole?: boolean;
}

/**
 * B.94 LR-D68 — 인스턴스 · 컴포넌트 · 세트의 메인 이름. INSTANCE는 메인 컴포넌트, COMPONENT · COMPONENT_SET은 자기.
 * 변형(`variantProperties`가 null이 아님)이면 세트 이름(IC-D4 — 부모가 아니라 변형 속성으로 가른다).
 * 읽지 못하면(메인 null · 오류 · 변형인데 세트를 못 읽음) null — 판정하지 않는다.
 */
async function mainNameOf(node: SceneNode): Promise<string | null> {
  try {
    let comp: BaseNode | null = node;
    if (node.type === 'INSTANCE') {
      const get = (node as { getMainComponentAsync?: () => Promise<ComponentNode | null> }).getMainComponentAsync;
      if (typeof get !== 'function') return null;
      comp = await get.call(node);
    }
    if (!comp) return null;
    if (comp.type === 'COMPONENT_SET') return comp.name;
    if (comp.type !== 'COMPONENT') return null;
    if ((comp as { variantProperties?: unknown }).variantProperties == null) return comp.name; // 단일 컴포넌트
    const set = comp.parent;
    return set && set.type === 'COMPONENT_SET' ? set.name : null;
  } catch {
    return null;
  }
}

/** B.94 LR-D68 3번 — 메인 이름이 출력 역할 어휘 한 낱말(구조 역할 제외)이면 그 역할, 아니면 null. */
export function mainNameRole(name: string): string | null {
  const k = kebab(name);
  if (!k || k.includes('-')) return null;
  return EMITTED.has(k) && !STRUCTURAL.has(k) ? k : null;
}

/** B.94 LR-D68 — 보이고 잠기지 않은 인스턴스 · 컴포넌트 · 세트에 메인 이름 역할(또는 지우기)을 싣는다. keep · skip은 그대로. */
async function withMainRole(node: SceneNode, d: Decided): Promise<Decided> {
  if (node.locked || !isVisible(node)) return d; // 잠김 · 숨김 — 기록도 지우기도 없음
  const name = await mainNameOf(node);
  if (name === null) return d;
  const role = mainNameRole(name);
  if (role) return { ...d, role };
  return readPluginKey(node, ROLE_KEY) ? { ...d, clearRole: true } : d;
}

async function decide(
  node: SceneNode,
  ancestorName: string | null,
  pos: Pos,
  opts: Opts,
  parentRole: string | null,
): Promise<Decided> {
  if (opts.strategy === 'layer-renamer') {
    return decideLayerRenamer(node, ancestorName, pos, parentRole);
  }

  // 제외 규칙(이름 유지). 일부 노드는 recurse()에서 서브트리째 중단한다.
  // keep은 미리보기에서 "왜 안 바뀌는지"를 보여 주려고 싣는다 — 조용히 빠지면 버그로 읽힌다.
  if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') return { skip: true, keep: 'component' };
  if (node.type === 'TEXT') return { skip: true, keep: 'text' };
  if (node.type === 'INSTANCE') return { skip: true, keep: 'instance' };
  if (node.locked) return { skip: true, keep: 'locked' };
  if (!isVisible(node)) return { skip: true, keep: 'hidden' }; // B.89 LR-D60 — 두 전략 모두(HL-D3)

  // #7b-1: 선택 루트(depth 0) 컨테이너는 보존 — 자식의 맥락 앵커로만 쓴다.
  // 단, 구조로 "확실한" 시멘틱(card/list/field/button/chip)이면 루트라도 역할명으로 교체.
  if (pos.depth === 0 && isContainerType(node)) {
    const hc = highConfidenceRole(node);
    if (!hc) return { skip: true, keep: 'root' };
    let hcScope = ancestorName ? pickScope(ancestorName) : null;
    if (hcScope === hc) hcScope = null;
    const hcName = layerNameFromRole(hcScope, hc, { maxDepth: opts.maxDepth });
    // S-2b R2B-P3 — 루트 이름이 사람 이름이면 이름은 그대로, 고신뢰 역할만 기록하고 자식에게는 바꿨을 때와 같은 맥락을 넘긴다.
    if ((await nameKindOf(node, pos.rootPrefix)) === 'human') return { skip: false, role: hc, name: node.name, keepName: true, ctxName: hcName, kept: true };
    return { skip: false, role: hc, name: hcName };
  }

  // 전체 정규화: 현재 이름과 무관하게 역할 기반 이름으로 교체(사람이 지은 이름도 덮어씀).
  // 구조적 제외(위)와 선택 루트 보존(#7b-1)만 예외 — 그 외엔 모두 역할명으로.
  const token = await primaryToken(node);
  // 맥락: 바로 위 의미 있는 이름에서 깨끗한 1단계 → 없으면 토큰 경로 접두사에서.
  // 역할 판정보다 먼저 구한다 — field→input, card→thumbnail처럼 맥락이 역할을 가르는 경우가 있다.
  const ctxScope = (ancestorName ? pickScope(ancestorName) : null) ?? (token?.context ? pickScope(token.context) : null);
  const role = resolveRole(node, token, pos, parentRole, ctxScope);
  // 이름 힌트(ia-v4 §4.4 · B.28) — 머리 낱말이 역할 낱말이고 구조 판정이 약하거나 같으면 이름 그대로, 역할만 기록.
  // FRAME · GROUP · SECTION만(아이콘 프레임은 A1 규칙 그대로). 자식에게는 부모 역할 = 힌트 역할 · 맥락 = 역할 낱말.
  if (isContainerType(node) && !isIconFrameNode(node)) {
    const h = hintRole(node, pos.rootPrefix);
    if (h && (role === h || HINT_WEAK_ROLES.has(role))) {
      return { skip: false, role: h, name: node.name, keepName: true, keepKey: true, ctxName: h, kept: true }; // 힌트 이름도 사람 이름 — 지킨 이름 표시(S-2b SC-D51)
    }
  }
  // 역할 없는 순수 레이아웃(container/wrapper 폴백)은 맥락 없는 plain 역할명으로 정리하되,
  // 상속 맥락은 자식에게 그대로 통과(passthrough)시켜 의미있는 후손이 카드 맥락을 받게.
  // S-2b R2B-P2 — 구조 폴백 넷은 이름으로 쓰지 않는다: 이름 그대로 · 역할만 기록(사람 이름이면 지킨 이름 표시도).
  if (PASSTHROUGH_ROLES.has(role)) return { skip: false, role, name: node.name, keepName: true, passthrough: true, ...((await nameKindOf(node, pos.rootPrefix)) === 'human' ? { kept: true } : {}) };
  // 아이콘 프레임은 모양 이름 그대로 — 뜻 없는 이름일 때만 맥락 + icon(ia-v4 §4.4 A1).
  if (role === 'icon' && isIconFrameNode(node) && !isMeaninglessIconName(node, pos.rootPrefix)) {
    return { skip: false, role, name: node.name, keepName: true, kept: true }; // 아이콘 모양 이름도 사람 이름 — 지킨 이름 표시(S-2b SC-D51)
  }
  const scope = ctxScope === role ? null : ctxScope; // 맥락==역할이면 중복 제거(button-button 방지)
  const name = layerNameFromRole(scope, role, { maxDepth: opts.maxDepth });
  // S-2b R2B-P2 · R2B-P4 — 사람이 지은 이름은 그대로 두고 역할만 기록. 자식에게는 바꿨다면 지었을 이름(판정 이름)을 넘겨
  // 자식 이름이 S-2b 전과 같다. 세분화 1차 역할은 지금처럼 맥락 통과(recurse는 ctxName을 passthrough보다 먼저 본다).
  if ((await nameKindOf(node, pos.rootPrefix)) === 'human') {
    return { skip: false, role, name: node.name, keepName: true, kept: true, ...(REFINED_PASSTHROUGH.has(role) ? { passthrough: true } : { ctxName: name }) };
  }
  // 세분화 1차 역할은 이름만 맥락 + 역할, 자식에게는 받은 맥락을 통과(B1–B3).
  if (REFINED_PASSTHROUGH.has(role)) return { skip: false, role, name, passthrough: true };
  return { skip: false, role, name };
}

/**
 * 판정한 역할을 노드 pluginData에 기록한다. 실패해도 리네임은 계속 — 이름이 본체고
 * 기록은 등록 단계의 보조 신호다. (테스트 목처럼 API가 없는 노드도 안전하게 통과)
 */
export function writeRole(node: SceneNode, role: string): boolean {
  const fn = (node as { setPluginData?: (key: string, value: string) => void }).setPluginData;
  if (typeof fn !== 'function') return false;
  try {
    // 이미 같은 값이면 쓰지 않는다. RENAME_APPLY는 이름이 그대로인 노드에도 역할을 남기므로
    // (멱등), 한 번 정리한 3천 레이어 서브트리를 다시 적용하면 3천 번을 도로 쓰게 된다.
    // 읽기는 싸고 쓰기는 문서를 더럽히니 — 실제로 바뀔 때만 쓴다.
    const read = (node as { getPluginData?: (key: string) => string }).getPluginData;
    if (typeof read === 'function' && read.call(node, ROLE_KEY) === role) return false;
    fn.call(node, ROLE_KEY, role);
    return true;
  } catch {
    return false; /* 기록 실패 무시 */
  }
}

/** 판정 이름에서 앞의 `{루트 접두사}-`를 뗀다(정확히 접두사뿐이면 그대로 — ia-v4 §4.4). */
export function stripRootPrefix(name: string, prefix: string | null, role?: string): string {
  if (role && name === role) return name; // 판정 이름이 역할 그 자체면 떼지 않는다(text-group → group 방지)
  return prefix && name.startsWith(prefix + '-') && name.length > prefix.length + 1 ? name.slice(prefix.length + 1) : name;
}

/**
 * 떼기 전 이름(`dsNameKey`)을 기록하거나(key) 지운다(null). 실제로 바뀐 경우만 쓰고 true —
 * `RENAME_APPLY`가 undo 묶음 판단(roleWrites)에 센다. API가 없거나 실패하면 false.
 */
export function writeNameKey(node: SceneNode, key: string | null): boolean {
  const n = node as { setPluginData?: (k: string, v: string) => void; getPluginData?: (k: string) => string };
  if (typeof n.setPluginData !== 'function') return false;
  try {
    const cur = typeof n.getPluginData === 'function' ? n.getPluginData.call(node, NAME_KEY) : '';
    const next = key ?? '';
    if (cur === next) return false;
    n.setPluginData.call(node, NAME_KEY, next);
    return true;
  } catch {
    return false;
  }
}

/**
 * 지킨 이름 표시(`dsKept` — S-2b SC-D51)를 기록하거나(name) 지운다(null). 실제로 바뀐 경우만 쓰고 true —
 * `RENAME_APPLY`가 undo 묶음 판단(roleWrites)에 센다. API가 없거나 실패하면 false.
 */
export function writeKept(node: SceneNode, name: string | null): boolean {
  const n = node as { setPluginData?: (k: string, v: string) => void; getPluginData?: (k: string) => string };
  if (typeof n.setPluginData !== 'function') return false;
  try {
    const cur = typeof n.getPluginData === 'function' ? n.getPluginData.call(node, KEPT_KEY) : '';
    const next = name ?? '';
    if (cur === next) return false;
    n.setPluginData.call(node, KEPT_KEY, next);
    return true;
  } catch {
    return false;
  }
}

/* ---------- 이름의 갈래(ia-v4 §4.4 "S-2b 이름 보존" R2B-P1) ---------- */
/** 레이어에 붙은 변수 이름 — 노드 속성(`boundVariables`)과 칠 · 선의 색 변수(SC-D52 ⓒ). 못 읽으면 빼고 넘어간다. */
async function boundVariableNames(node: SceneNode): Promise<string[]> {
  const ids = new Set<string>();
  const add = (e: unknown): void => {
    if (!e) return;
    if (Array.isArray(e)) for (const a of e) add(a);
    else if (typeof (e as VariableAlias).id === 'string') ids.add((e as VariableAlias).id);
  };
  const bv = (node as { boundVariables?: Record<string, unknown> }).boundVariables;
  if (bv && typeof bv === 'object') for (const v of Object.values(bv)) add(v);
  for (const f of ['fills', 'strokes'] as const) {
    const ps = (node as unknown as Record<string, unknown>)[f];
    if (Array.isArray(ps)) for (const p of ps) add((p as { boundVariables?: { color?: unknown } }).boundVariables?.color);
  }
  const out: string[] = [];
  for (const id of ids) {
    try {
      const v = await figma.variables.getVariableByIdAsync(id);
      if (v) out.push(v.name);
    } catch {
      /* 못 읽는 변수는 건너뛴다 */
    }
  }
  return out;
}
/** ASCII 밖 글자(한글 · 이모지 등) — 있으면 늘 사람 이름(`kebab`이 지워 빈 낱말이 되는 것을 막는다). */
const NON_ASCII = /[^\x00-\x7F]/;
/** 숫자 낱말(`2` · `1_5`). */
const NUM_WORD = /^[\d_]+$/;
/** 플러그인이 내는 역할 낱말 열(하이픈 역할은 낱말 여럿 — `text-group` · `stack-x`), 긴 것 먼저. */
const EMITTED_SEQS: readonly (readonly string[])[] = [...EMITTED_ROLES].map((r) => r.split('-')).sort((a, b) => b.length - a.length);
/** 낱말이 모두 역할 낱말 열로 나뉘는가(1개 이상). */
function allEmitted(toks: readonly string[]): boolean {
  if (!toks.length) return false;
  const ok = (i: number): boolean => i === toks.length || EMITTED_SEQS.some((seq) => seq.every((w, k) => toks[i + k] === w) && ok(i + seq.length));
  return ok(0);
}

/**
 * 레이어 지금 이름의 갈래 — 기본명 · 플러그인 이름 · 사람 이름(R2B-P1). 플러그인 이름 = ASCII 밖 글자가 없고
 * ⓐ 기록한 `dsRole`과 맞는 이름(`{역할}` · `{숫자 아닌 낱말 하나}-{역할}` · `namedByPlugin`, 지킨 이름 표시와 같으면 아님 — SC-D50 · SC-D51)
 * 또는 ⓑ 낱말이 모두 역할 낱말(맨 앞 한 낱말만 루트 접두사 · 숫자 낱말 없음 — SC-D47)
 * 또는 ⓒ 그 레이어에 붙은 변수 이름과 같은 이름(예전 토큰 경로 베낌 — SC-D52).
 */
async function nameKindOf(node: SceneNode, rootPrefix: string | null): Promise<'default' | 'plugin' | 'human'> {
  const name = node.name;
  if (isDefaultName(name)) return 'default';
  if (NON_ASCII.test(name)) return 'human';
  const toks = kebab(name).split('-').filter(Boolean);
  if (!toks.length) return 'human';
  const role = readPluginKey(node, ROLE_KEY);
  const kept = readPluginKey(node, KEPT_KEY);
  if (role && !(kept && kebab(kept) === toks.join('-'))) {
    const rt = kebab(role).split('-').filter(Boolean);
    if (rt.length && toks.length >= rt.length && toks.slice(toks.length - rt.length).join('-') === rt.join('-')) {
      const head = toks.slice(0, toks.length - rt.length);
      if (!head.length || (head.length === 1 && !NUM_WORD.test(head[0])) || namedByPlugin(name, role, rootPrefix)) return 'plugin';
    }
  }
  if (allEmitted(toks)) return 'plugin';
  if (rootPrefix && toks.length > 1 && toks[0] === rootPrefix && allEmitted(toks.slice(1))) return 'plugin';
  // ⓒ 예전 버전이 붙은 변수 경로를 베낀 이름(`color/121210` → `color-121210`) — 그 레이어에 붙은 변수 이름과 같으면 플러그인 이름(SC-D52).
  // 변수 읽기가 드니 동기 판정(ⓐ · ⓑ) 뒤, 사람 이름으로 떨어지기 직전에만 본다(숫자 낱말이 든 베낌 이름도 여기서 잡힌다).
  if ((await boundVariableNames(node)).some((v) => kebab(v) === toks.join('-'))) return 'plugin';
  return 'human';
}

/**
 * 리네임 결과 이름에서 역할 토큰을 뽑아 기록한다 — `RENAME_APPLY`(미리보기 체크 적용)용.
 * 전체 적용 경로(`renameSelection` apply:true)는 `decide().role`을 직접 쓰지만,
 * WYSIWYG 적용은 id→after만 받으므로 이름 말단(역할)을 복원한다.
 * `layerNameFromRole`이 역할을 항상 마지막 토큰에 두므로 말단만 보면 된다.
 */
/** 남은 `dsRole`을 지운다(빈 값 — B.94 LR-D68 IC-D6). 실제로 지웠으면 true. */
export function clearRole(node: SceneNode): boolean {
  const fn = (node as { setPluginData?: (key: string, value: string) => void }).setPluginData;
  const read = (node as { getPluginData?: (key: string) => string }).getPluginData;
  if (typeof fn !== 'function' || typeof read !== 'function') return false;
  try {
    if (!read.call(node, ROLE_KEY)) return false;
    fn.call(node, ROLE_KEY, '');
    return true;
  } catch {
    return false;
  }
}

export function writeRoleFromName(node: SceneNode, name: string): boolean {
  const toks = kebab(name).split('-').filter(Boolean);
  const two = toks.length >= 2 ? toks.slice(-2).join('-') : '';
  if (two && isKnownRole(two)) return writeRole(node, two); // 두 낱말 역할(text-group) 먼저
  const role = toks[toks.length - 1];
  return role && isKnownRole(role) ? writeRole(node, role) : false;
}

/** 역할 없는 순수 레이아웃 폴백 — 맥락 없는 plain 역할명으로 정리하고 맥락만 자식에게 통과. */
const PASSTHROUGH_ROLES = new Set(['container', 'wrapper', 'stack-x', 'stack-y']); // 오토레이아웃 묶음(ia-v3 §2.12 12.12 N-D6)도 container처럼
/** 세분화 1차 역할(ia-v4 §4.4 B1–B3) — 이름은 맥락 + 역할, 자식에게는 받은 맥락 통과. */
const REFINED_PASSTHROUGH = new Set(['row', 'text-group', 'media']);
/** 페인트(채움·선)에서 온 색 역할 — 자식 있는 컨테이너의 구조 역할을 덮지 못한다. */
const PAINT_ROLES = new Set(['background', 'border', 'surface']);
const hasChildren = (node: SceneNode): boolean => 'children' in node && node.children.length > 0;

/* ---------- 역할 판정: 전역 고우선 → 토큰 신호 → 컨테이너 시맨틱/랜드마크 → 타입/기하 ---------- */
function resolveRole(
  node: SceneNode,
  token: ParsedToken | null,
  pos: Pos,
  parentRole: string | null,
  ctxScope: string | null,
): string {
  // 확정된 모달 레이어는 최우선 — 배경막과 그 위 패널은 다른 무엇으로도 읽히면 안 된다.
  if (pos.isOverlay) return 'overlay';
  if (isModalLike(node, pos, ctxScope)) return 'modal';
  // 프로그레스 트랙 안의 채움 바 → indicator(얇은 막대 → divider 오검출 방지).
  if (ctxScope === 'progress' && isBarFill(node)) return 'indicator';
  // 탭 안의 얇은 색 띠 → indicator(ia-v4 §4.4 "이름 힌트" — 보강 divider보다 먼저).
  if (ctxScope === 'tab' && (node.type === 'FRAME' || node.type === 'RECTANGLE') && isThinColorStrip(node)) return 'indicator';
  // 입력은 field 맥락에서만 인정 — 맥락 없이는 아웃라인 버튼과 구분되지 않는다.
  if (ctxScope === 'field' && isInputBox(node)) return 'input';
  if (isButtonLike(node)) return isChipLike(node) ? 'chip' : 'button'; // 버튼은 토큰 채움색보다 우선
  if (isNavLike(node, pos.depth, ctxScope)) return 'nav'; // HTML 랜드마크: 페이지 수준·헤더 안 가로 링크행
  if (isLogoLike(node, pos, ctxScope)) return 'logo'; // 헤더 첫 자리의 작은 묶음
  if (isActionsLike(node, pos, ctxScope)) return 'actions'; // 헤더 끝의 링크·버튼 2~3개
  if (isStatusDot(node, pos)) return 'status'; // 아바타 곁의 작은 점(온라인 표시 등)
  if (isThumbnail(node, pos, ctxScope)) return 'thumbnail'; // 카드/항목 맥락의 작은 미리보기
  // 글자 버튼(A2) — list · nav 직속과 영역 자리는 빼고(지금 판정 그대로).
  if (parentRole !== 'list' && parentRole !== 'nav' && !atRegionSlot(node, pos, ctxScope, parentRole) && isTextButtonLike(node)) return 'button';
  if (isIconFrameNode(node)) return 'icon'; // 아이콘 프레임(A1)
  // 토큰 말단이 역할이면 신호로 사용 — 단, 자식이 있는 컨테이너에는 **색 역할**(background/border)을
  // 그대로 쓰지 않는다. 역할 별칭이 바인딩에서 거울을 이기게 되면서 페이지 본문 프레임의 채움이
  // `surface`(→background)에 붙고, 그 한 줄이 랜드마크 판정(main/section)을 덮어 본문이
  // `website-background`가 됐다. 컨테이너의 채움색은 그 안의 구조를 말해 주지 않는다.
  if (token?.roleLeaf && !(hasChildren(node) && PAINT_ROLES.has(token.roleLeaf))) return token.roleLeaf;

  switch (node.type) {
    case 'VECTOR':
    case 'BOOLEAN_OPERATION':
    case 'STAR':
    case 'POLYGON':
      return 'icon';
    case 'LINE':
      return 'divider';
    case 'RECTANGLE':
    case 'ELLIPSE': {
      if (isThin(node)) return 'divider';
      if (hasImageFill(node)) return node.type === 'ELLIPSE' ? 'avatar' : 'image';
      if (hasVisibleFill(node)) return 'background';
      if (hasVisibleStroke(node)) return 'border';
      return 'shape';
    }
    case 'FRAME':
    case 'GROUP':
    case 'SECTION': {
      const kids = 'children' in node ? node.children : [];
      if (kids.length === 0) {
        // 자식 없는 프레임: 색만 채웠으면 스와치(얇은 띠면 divider — ia-v4 §4.4 보강), 이미지면 image.
        if (hasImageFill(node)) return 'image';
        if (hasColorFill(node)) return node.type === 'FRAME' && isThinStrip(node) ? 'divider' : 'swatch';
        // 빈 컨테이너도 페이지 랜드마크 자리는 차지한다(자리표시 섹션).
        const emptyRegion = regionRole(node, pos, ctxScope, parentRole);
        if (emptyRegion) return emptyRegion;
        return 'container';
      }
      // 시맨틱 컨테이너(보수적): 명확한 패턴만 인정, 아니면 일반 container/wrapper.
      // 이 판정들은 랜드마크(header/footer/aside)보다 먼저다 — 그렇지 않으면 페이지 아래
      // 첫/마지막에 놓인 카드·필드가 전부 header/footer로 덮인다.
      // progress는 card보다 먼저 — 알약형 트랙은 라운드+채움이라 card 조건도 만족한다.
      if (isProgressLike(node, kids)) return 'progress';
      if (isCardLike(node, kids)) return parentRole === 'list' ? 'article' : 'card'; // 피드 안 카드형 → article
      if (isFigureLike(node, kids)) return 'figure'; // HTML 랜드마크: 이미지+캡션
      if (isFieldLike(node, kids)) return 'field';
      if (isListLike(node, kids)) return 'list';
      // 리스트·네비의 직속 컨테이너 자식 → item(= list-item / nav-item)
      if (parentRole === 'list' || parentRole === 'nav') return 'item';
      // 본문(main)의 첫 블록은 히어로 — section보다 구체적이고, header로 오인하지 않는다.
      if (parentRole === 'main' && pos.regionIndex === 0 && pos.parentLayout === 'vertical') return 'hero';
      const region = regionRole(node, pos, ctxScope, parentRole); // HTML 랜드마크: header/footer/main/aside
      if (region) return region;
      if (isPageSection(pos, ctxScope)) return 'section'; // 역할 없는 페이지 중간 블록
      // 세분화 1차(B1–B3) — 폴백 자리에서만, FRAME · GROUP만.
      if (node.type !== 'SECTION') {
        if (isRowLike(node, kids)) return 'row';
        if (isTextGroupLike(node, kids)) return 'text-group';
        if (isMediaLike(kids)) return 'media';
      }
      if (kids.length === 1) return 'wrapper';
      // 오토레이아웃 묶음은 방향으로 나눈다(ia-v3 §2.12 12.12 N-D6) — 격자 · 오토레이아웃 아님 · GROUP은 container 그대로.
      const lm = (node as { layoutMode?: string }).layoutMode;
      return lm === 'HORIZONTAL' ? 'stack-x' : lm === 'VERTICAL' ? 'stack-y' : 'container';
    }
    default:
      return kebab(node.type);
  }
}

/**
 * 선택 루트(보존 대상)라도 덮어쓸 만큼 "구조로 확실한" 시멘틱 역할만 반환(아니면 null → 보존).
 * 위치/토큰 같은 약한 신호나 일반 구조(container/wrapper)는 제외 —
 * 선택 루트를 바꾸려면 그 노드 자체가 명백히 그 시멘틱이어야 한다.
 */
function highConfidenceRole(node: SceneNode): string | null {
  if (isButtonLike(node)) return isChipLike(node) ? 'chip' : 'button';
  if (isNavLike(node, 0)) return 'nav';
  if ('children' in node && isContainerType(node)) {
    const kids = node.children;
    if (kids.length) {
      if (isProgressLike(node, kids)) return 'progress';
      if (isCardLike(node, kids)) return 'card';
      if (isFigureLike(node, kids)) return 'figure';
      if (isFieldLike(node, kids)) return 'field';
      if (isListLike(node, kids)) return 'list';
    }
  }
  return null;
}

/* ---------- 주(主) 바인딩 토큰 → 파싱된 신호 ---------- */
const FIELD_ORDER = [
  'fills',
  'strokes',
  'width',
  'height',
  'topLeftRadius',
  'itemSpacing',
  'paddingLeft',
  'paddingTop',
] as const;

async function primaryToken(node: SceneNode): Promise<ParsedToken | null> {
  const bv = (node as { boundVariables?: Record<string, unknown> }).boundVariables;
  if (!bv) return null;
  for (const field of FIELD_ORDER) {
    const id = firstAliasId(bv[field]);
    if (id) {
      const v = await figma.variables.getVariableByIdAsync(id);
      if (v) {
        const token = parseTokenName(v.name);
        if (!token.primitive) return token;
      }
    }
  }
  return null;
}

function firstAliasId(entry: unknown): string | undefined {
  if (!entry) return undefined;
  if (Array.isArray(entry)) return (entry[0] as VariableAlias | undefined)?.id;
  return (entry as VariableAlias).id;
}

/* ---------- 기하/페인트 신호(동기 · figma.mixed·미존재 안전) ---------- */
function dims(node: SceneNode): { w: number; h: number } | null {
  if (!('width' in node) || !('height' in node)) return null;
  const w = (node as LayoutMixin).width;
  const h = (node as LayoutMixin).height;
  if (typeof w !== 'number' || typeof h !== 'number') return null;
  return { w, h };
}

/** 얇은 막대(구분선) — 한 변이 ≤2px 또는 종횡비가 극단(≥25:1). */
function isThin(node: SceneNode): boolean {
  const d = dims(node);
  if (!d) return false;
  const min = Math.min(d.w, d.h);
  const max = Math.max(d.w, d.h);
  if (min <= 0) return false;
  return min <= 2 || max / min >= 25;
}

/** 얇은 띠 — `isThin`이면서 짧은 변 4 이하(1920×76 색 띠 · 자리표시 배너 제외 — ia-v4 §4.4 보강). */
function isThinStrip(node: SceneNode): boolean {
  const d = dims(node);
  return !!d && isThin(node) && Math.min(d.w, d.h) <= 4;
}

/** 자식 없는 색 채움(사진 아님) 얇은 띠 — 탭 밑줄(indicator) 판정용. */
function isThinColorStrip(node: SceneNode): boolean {
  if ('children' in node && node.children.length > 0) return false;
  if (hasImageFill(node) || !hasColorFill(node)) return false;
  return isThinStrip(node);
}

function paints(node: SceneNode, field: 'fills' | 'strokes'): Paint[] | null {
  if (!(field in node)) return null;
  const p = (node as unknown as Record<string, unknown>)[field];
  return Array.isArray(p) ? (p as Paint[]) : null; // figma.mixed → 배열 아님 → null
}

/* ---------- 시맨틱(영역/버튼) 추론 ---------- */
function layoutOf(node: SceneNode): Pos['parentLayout'] {
  if (!('layoutMode' in node)) return null;
  const m = (node as { layoutMode?: string }).layoutMode;
  return m === 'VERTICAL' ? 'vertical' : m === 'HORIZONTAL' ? 'horizontal' : null;
}

function isContainerType(node: SceneNode): boolean {
  return node.type === 'FRAME' || node.type === 'GROUP' || node.type === 'SECTION';
}

/** 캔버스 화면(ia-v4 §4.4 LR-D14) — 프레임 · 그룹이고 부모가 Figma 페이지 · 섹션이며 폭 320 이상(섹션은 이름 지킴 — ⓐ). */
function isCanvasScreen(node: SceneNode): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const pt = (node.parent as { type?: string } | null | undefined)?.type;
  if (pt !== 'PAGE' && pt !== 'SECTION') return false;
  return (dims(node)?.w ?? 0) >= 320;
}

/**
 * 서브트리째 건너뛸 노드인지 — 내부를 소유하지 않거나 건드리면 안 되는 트리.
 * 인스턴스(메인 컴포넌트 소유) · 메인 컴포넌트 내부(모든 인스턴스에 전파) · 잠금 레이어 · 숨긴 레이어(B.89 LR-D60).
 */
function isSkippedSubtree(node: SceneNode): boolean {
  return (
    node.type === 'INSTANCE' ||
    node.type === 'COMPONENT' ||
    node.type === 'COMPONENT_SET' ||
    node.locked ||
    !isVisible(node) // B.89 LR-D60
  );
}

/** 랜드마크 슬롯을 차지할 수 있는 형제인지 — 보이는, 리네임 대상 컨테이너만. */
function isLandmarkCandidate(node: SceneNode): boolean {
  if (!isContainerType(node)) return false;
  if (node.locked) return false;
  return (node as { visible?: boolean }).visible !== false;
}

/** 페이지 수준 가로 스플릿인지 — 툴바·카드 헤더 같은 납작한 행과 구분(aside 오검출 방지). */
function isPageSplit(pos: Pos): boolean {
  const p = pos.parentDims;
  return !!p && p.w >= 768 && p.h >= 400;
}

/**
 * 부모가 "페이지"로 볼 만한지 — header/footer/main/aside를 붙일 자격.
 * depth는 선택 기준 상대값이라, 이 게이트가 없으면 Hero·Card처럼 페이지가 아닌 걸
 * 선택하는 순간 그 자식들이 전부 depth 1 = 랜드마크 자리로 취급된다(hero-footer).
 * 두 가지로 거른다:
 *  - 이름: 부모 맥락이 알려진 역할(hero/card/nav/modal/sheet…)이면 페이지가 아니다.
 *    'Desktop'·'Home'처럼 역할 어휘가 아닌 이름이나, 일반 구조어(pickScope가 null)만 통과.
 *  - 형태: 좁은 모달/시트(폭 < 768)는 모바일 세로 화면만 예외로 통과.
 *    데스크톱 폭은 히어로 배너(~700)보다 큰 화면 높이(≥800)만 페이지로 본다.
 *    치수를 모르면 이름 판정에만 의존.
 */
function isPageParent(pos: Pos, ctxScope: string | null): boolean {
  if (ctxScope && isScopeRole(ctxScope)) return false;
  const p = pos.parentDims;
  if (!p || p.w <= 0 || p.h <= 0) return true; // 치수 미상 → 이름 판정에만 의존
  return isPageSized(p);
}

/** 치수만으로 "화면"인가 — 좁으면 세로 모바일 화면(≥700·세로형), 넓으면 화면 높이(≥800). */
function isPageSized(p: { w: number; h: number } | null): boolean {
  if (!p || p.w <= 0 || p.h <= 0) return false;
  // 좁은 프레임: 시트/드로어/다이얼로그 vs 세로 모바일 화면
  if (p.w < 768) return p.h >= 700 && p.h >= p.w;
  // 데스크톱·태블릿 폭: 납작한 히어로·패널은 배제, 화면 크롬만 통과
  return p.h >= 800;
}

/**
 * HTML 랜드마크 영역 추론(보수적, depth 1 컨테이너만).
 * 순번은 `regionIndex`/`regionTotal` — 숨김·TEXT·인스턴스 형제를 뺀 슬롯이라
 * 유령 레이어 하나가 header/footer 자리를 밀어내지 않는다.
 * - 가로: 페이지 수준 스플릿에서 부모 폭 대비 ≤35%인 좁은 컬럼 → aside
 * - 세로: 첫 → header, 마지막 → footer, 정확히 3분할이면 가운데 → main
 */
function regionRole(node: SceneNode, pos: Pos, ctxScope: string | null, parentRole: string | null): string | null {
  // 본문(main) 바로 아래도 페이지 수준이다 — 페이지가 [header, 본문] 둘로만 나뉜 파일에서
  // 본문의 자식들이 실제 섹션·푸터인데, depth 1만 보면 전부 container로 남는다.
  const underMain = parentRole === 'main';
  if ((pos.depth !== 1 && !underMain) || !isContainerType(node)) return null;
  if (pos.regionIndex < 0) return null;
  if (pos.parentLayout === 'horizontal') {
    if (!isPageParent(pos, ctxScope)) return null; // 카드·패널 안 좁은 열은 aside 아님
    if (!isPageSplit(pos)) return null;
    return pos.widthFrac != null && pos.widthFrac <= 0.35 ? 'aside' : null;
  }
  if (pos.parentLayout !== 'vertical' || pos.regionTotal < 2) return null;
  if (!isPageParent(pos, ctxScope)) return null; // 히어로·카드·시트 안에는 header/footer가 없다
  // 페이지 높이의 절반을 넘는 블록은 머리/꼬리가 아니라 본문이다 — [header 80px, 본문 4890px]
  // 같은 2분할에서 본문이 footer가 되고, 그 안의 히어로·기사 목록까지 footer-* 접두사를 받았다.
  const tall = pos.heightFrac != null && pos.heightFrac > 0.5;
  if (pos.regionIndex === 0 && !underMain) return tall ? 'main' : 'header';
  if (pos.regionIndex === pos.regionTotal - 1) return tall ? 'main' : 'footer';
  if (underMain) return 'section'; // 본문의 중간 블록(첫 블록은 히어로일 뿐 header가 아니다)
  if (pos.regionTotal === 3) return 'main'; // 가운데(0·마지막은 위에서 처리됨)
  return null;
}

/** 페이지(세로 스택, 슬롯 3개 초과)의 역할 없는 중간 블록인지 — section 폴백. */
function isPageSection(pos: Pos, ctxScope: string | null): boolean {
  return (
    pos.depth === 1 &&
    pos.parentLayout === 'vertical' &&
    pos.regionIndex > 0 &&
    pos.regionTotal > 3 &&
    pos.regionIndex < pos.regionTotal - 1 &&
    isPageParent(pos, ctxScope)
  );
}

/** 버튼 추론: 오토레이아웃 + 라운드 + 채움/외곽선 + 직속 텍스트 + 과대하지 않음. */
function isButtonLike(node: SceneNode): boolean {
  if (node.type !== 'FRAME') return false;
  if (layoutOf(node) === null) return false; // 오토레이아웃만
  if (!(cornerRadiusOf(node) > 0)) return false;
  if (!hasVisibleFill(node) && !hasVisibleStroke(node)) return false;
  if (!hasDirectText(node)) return false;
  const d = dims(node);
  if (d && d.h > 80) return false; // 너무 크면 버튼 아님(영역/카드)
  return true;
}

function cornerRadiusOf(node: SceneNode): number {
  const r = (node as { cornerRadius?: number | symbol }).cornerRadius;
  if (typeof r === 'number') return r;
  const tl = (node as { topLeftRadius?: number }).topLeftRadius; // mixed 라운드면 한 모서리로 판단
  return typeof tl === 'number' ? tl : 0;
}

function hasDirectText(node: SceneNode): boolean {
  return 'children' in node && node.children.some((c) => c.type === 'TEXT');
}

/* ---------- 시맨틱 컨테이너(카드/리스트/필드)·칩 추론 ---------- */
/** 칩: 작은(높이 ≤28) 알약형(반지름 ≥ 높이/2) — 버튼 중 작고 둥근 것. */
function isChipLike(node: SceneNode): boolean {
  const d = dims(node);
  if (!d || d.h > 28) return false;
  return cornerRadiusOf(node) >= d.h / 2 - 1;
}

/** 보이는 드롭섀도가 있는지(카드 판정용). */
function hasDropShadow(node: SceneNode): boolean {
  const eff = (node as { effects?: readonly Effect[] }).effects;
  return Array.isArray(eff) && eff.some((e) => e.visible !== false && e.type === 'DROP_SHADOW');
}

/** 카드: 표면(채움/외곽선) + 라운드 또는 그림자 + 자식 2개 이상인 프레임. */
function isCardLike(node: SceneNode, kids: readonly SceneNode[]): boolean {
  if (node.type !== 'FRAME') return false;
  if (kids.length < 2) return false;
  if (!hasVisibleFill(node) && !hasVisibleStroke(node)) return false;
  return cornerRadiusOf(node) > 0 || hasDropShadow(node);
}

/** 리스트 아이템이 될 수 있는(구조적) 자식 타입. */
const LIST_ITEM_TYPES = new Set(['FRAME', 'GROUP', 'INSTANCE', 'COMPONENT', 'RECTANGLE', 'ELLIPSE']);

/** 리스트: 오토레이아웃 + 같은 타입·유사 크기 자식 3개 이상(반복 아이템). */
function isListLike(node: SceneNode, kids: readonly SceneNode[]): boolean {
  if (node.type !== 'FRAME') return false;
  if (layoutOf(node) === null) return false; // 오토레이아웃만(우연한 겹침 배제)
  if (kids.length < 3) return false;
  const counts = new Map<string, number>();
  for (const k of kids) counts.set(k.type, (counts.get(k.type) ?? 0) + 1);
  let domType: string | null = null;
  let domCount = 0;
  for (const [t, c] of counts) if (c > domCount) { domCount = c; domType = t; }
  if (!domType || domCount / kids.length < 0.8) return false; // 8할 이상 같은 타입
  if (!LIST_ITEM_TYPES.has(domType)) return false;
  if (isSectionStack(kids)) return false; // 전폭·대형 블록의 반복은 페이지 구성이지 리스트가 아니다
  return dimsSimilar(kids); // 크기까지 유사해야 반복 아이템
}

/** 페이지 섹션 스택인지 — 자식이 모두 전폭(≥768)이면서 큰(≥400) 블록. */
function isSectionStack(kids: readonly SceneNode[]): boolean {
  return kids.every((k) => {
    const d = dims(k);
    return !!d && d.w >= 768 && d.h >= 400;
  });
}

/**
 * 모든 자식의 너비·높이가 서로 비슷한지(반복 행/카드 신호). 치수 없으면 보수적으로 false.
 * 높이 허용치는 좁게(1.25) — 전폭 페이지 섹션은 너비비가 항상 1.0이라 너비로는 걸러지지 않고,
 * 헐거운 높이 허용치면 랜딩 페이지 섹션 스택이 통째로 리스트가 된다.
 */
function dimsSimilar(kids: readonly SceneNode[]): boolean {
  const ws: number[] = [];
  const hs: number[] = [];
  for (const k of kids) {
    const d = dims(k);
    if (!d) return false;
    ws.push(d.w);
    hs.push(d.h);
  }
  return ratioWithin(ws, 1.5) && ratioWithin(hs, 1.25);
}

function ratioWithin(xs: number[], max: number): boolean {
  const mn = Math.min(...xs);
  const mx = Math.max(...xs);
  if (mn <= 0) return false;
  return mx / mn <= max;
}

/** 보이는 레이어인지(숨긴 에러/힌트 줄을 자식 수에서 빼기 위함). */
function isVisible(node: SceneNode): boolean {
  return (node as { visible?: boolean }).visible !== false;
}

/**
 * 필드: 세로 스택 안에 라벨(텍스트) + 입력박스.
 * 보이는 자식만 세고 힌트·에러 줄까지 허용한다 — 숨겨둔 에러 상태 레이어 하나 때문에
 * 필드가 통째로 container로 떨어지지 않도록.
 */
function isFieldLike(node: SceneNode, kids: readonly SceneNode[]): boolean {
  if (node.type !== 'FRAME') return false;
  if (layoutOf(node) !== 'vertical') return false; // 라벨 위, 입력 아래
  const shown = kids.filter(isVisible);
  if (shown.length < 2 || shown.length > 4) return false; // 라벨+입력(+힌트/에러)
  // 이름표 = 짧은 한 줄 글자(두 줄 안내 글은 이름표 아님 — ia-v4 §4.4 A3 실기 2).
  const hasLabel = shown.some((k) => k.type === 'TEXT' && shortOneLine(k as unknown as Parameters<typeof shortOneLine>[0]));
  const hasInput = shown.some(isInputBox);
  // 글자가 아닌 자식은 모두 입력 높이 안(≤72) — 목록 · 이미지 블록이 끼면 섹션이지 field가 아니다(A3).
  const shortBlocks = shown.every((k) => k.type === 'TEXT' || ((dims(k)?.h ?? Infinity) <= 72));
  return hasLabel && hasInput && shortBlocks;
}

/**
 * 입력박스: 외곽선/색 채움이 있는 가로로 긴(너비 ≥ 높이×2) 프레임·사각형.
 * 이미지 채움과 입력 높이를 벗어나는 크기는 제외 — 그러지 않으면 카드의 커버 사진이
 * 입력으로 인식돼 카드 전체가 field로 분류된다.
 */
function isInputBox(node: SceneNode): boolean {
  if (node.type !== 'FRAME' && node.type !== 'RECTANGLE') return false;
  if (hasImageFill(node)) return false; // 사진은 입력 상자가 아니다
  if (!hasVisibleStroke(node) && !hasColorFill(node)) return false;
  const d = dims(node);
  if (!d || d.h <= 0 || d.h > 72) return false; // 입력 높이 상한
  return d.w >= d.h * 2;
}

/* ---------- HTML 랜드마크(nav/figure) 추론 ---------- */
/**
 * 네비: 페이지 수준(depth ≤1)의 가로 오토레이아웃 + 링크형 자식 3개 이상, 과대하지 않음.
 * depth 제한과 버튼 크롬 제외가 없으면 카드 안 통계 행·테이블 헤더·세그먼트 라벨이
 * 전부 nav 랜드마크로 덮인다.
 */
function isNavLike(node: SceneNode, depth: number, ctxScope: string | null = null): boolean {
  if (node.type !== 'FRAME') return false;
  if (layoutOf(node) !== 'horizontal') return false;
  // 페이지 수준 링크 행, 또는 헤더 안이면 깊이 무관(헤더 > container > 링크행이 흔하다).
  if (depth > 1 && ctxScope !== 'header') return false;
  if (cornerRadiusOf(node) > 0 && (hasVisibleFill(node) || hasVisibleStroke(node))) return false; // 버튼 크롬
  const kids = node.children;
  if (kids.length < 3) return false;
  const d = dims(node);
  if (d && d.h > 80) return false; // 너무 크면 nav 아님(카드/섹션 행)
  return kids.every((k) => k.type === 'TEXT' || (k.type === 'FRAME' && hasDirectText(k)));
}

/**
 * 헤더 맥락의 가로(또는 자유 배치) 행에서 **첫 자리**의 작은 묶음 → logo(마크·워드마크).
 * header > logo, header > row > logo 까지만(ctxDepth ≤ 1) — 더 깊은 중첩 컨테이너의 첫 자식은 아니다.
 */
function isLogoLike(node: SceneNode, pos: Pos, ctxScope: string | null): boolean {
  if (ctxScope !== 'header' || pos.ctxDepth > 1) return false;
  if (!isContainerType(node) || !('children' in node) || node.children.length === 0) return false;
  if (pos.parentLayout === 'vertical') return false;
  const d = dims(node);
  if (!d || d.h > 80 || d.w > 320) return false; // 헤더 높이 안의 작은 묶음만
  // 레이어 순서가 아니라 화면 위치(A4): 보이는 형제 중 가장 왼쪽 + 가운데가 부모 폭 왼쪽 1/3 안.
  const box = boxIn(node, pos);
  const pw = parentWidth(pos);
  if (!box || pw == null) return false;
  for (const s of pos.siblings) {
    if (s === node || !isVisible(s)) continue;
    const sb = boxIn(s, pos);
    if (!sb) return false;
    if (sb.x < box.x - 1) return false;
  }
  if (box.x + box.w / 2 > pw / 3) return false;
  return countVisibleTexts(node, 2) < 2; // 글자 2개 이상은 링크 · 버튼 줄
}

/** 실제 부모 폭(숫자가 아니면 null). */
function parentWidth(pos: Pos): number | null {
  const w = pos.parentNode ? (pos.parentNode as { width?: unknown }).width : undefined;
  return typeof w === 'number' && w > 0 ? w : null;
}

/** 실제 부모 기준 x · 폭 — GROUP 부모는 자식 x가 GROUP의 부모 기준이라 부모 x를 뺀다. */
function boxIn(node: SceneNode, pos: Pos): { x: number; w: number } | null {
  const x = (node as { x?: unknown }).x;
  const w = (node as { width?: unknown }).width;
  if (typeof x !== 'number' || typeof w !== 'number') return null;
  let ox = 0;
  if (pos.parentNode && pos.parentNode.type === 'GROUP') {
    const px = (pos.parentNode as { x?: unknown }).x;
    if (typeof px !== 'number') return null;
    ox = px;
  }
  return { x: x - ox, w };
}

/** 보이는 자손 TEXT 수(limit에서 멈춤). */
function countVisibleTexts(node: SceneNode, limit: number): number {
  let n = 0;
  const walk = (x: SceneNode): void => {
    if (n >= limit || !isVisible(x)) return;
    if (x.type === 'TEXT') { n++; return; }
    if ('children' in x) for (const c of x.children) walk(c);
  };
  if ('children' in node) for (const c of node.children) walk(c);
  return n;
}

/** 헤더 맥락의 가로 행에서 **마지막 자리**의 텍스트·버튼 2~3개 → actions(Sign in · Sign up). 깊이 제한은 logo와 같다. */
function isActionsLike(node: SceneNode, pos: Pos, ctxScope: string | null): boolean {
  if (ctxScope !== 'header' || pos.ctxDepth > 1) return false;
  if (node.type !== 'FRAME' || layoutOf(node) !== 'horizontal') return false;
  if (pos.total < 2) return false;
  // 레이어 순서가 아니라 화면 위치(A4): 보이는 형제 중 가장 오른쪽.
  const box = boxIn(node, pos);
  if (!box || parentWidth(pos) == null) return false;
  for (const s of pos.siblings) {
    if (s === node || !isVisible(s)) continue;
    const sb = boxIn(s, pos);
    if (!sb) return false;
    if (sb.x + sb.w > box.x + box.w + 1) return false;
  }
  const kids = node.children;
  if (kids.length < 2 || kids.length > 3) return false;
  const d = dims(node);
  if (d && d.h > 80) return false;
  return kids.every((k) => k.type === 'TEXT' || (k.type === 'FRAME' && (isButtonLike(k) || hasDirectText(k))));
}

/** 피겨: 이미지(채움) 자식 + 캡션(텍스트)으로 이뤄진 프레임 — 카드 크롬이 없을 때만(카드 우선). */
function isFigureLike(node: SceneNode, kids: readonly SceneNode[]): boolean {
  if (node.type !== 'FRAME') return false;
  if (kids.length < 2 || kids.length > 3) return false;
  const hasImg = kids.some((k) => hasImageFill(k));
  const hasCaption = kids.some((k) => k.type === 'TEXT');
  return hasImg && hasCaption;
}

/* ---------- 오버레이/모달 · 입력 · 프로그레스 · 썸네일 · 상태 추론 ---------- */
/**
 * 스크림 페인트인지 — 반투명한 "단색" 표면.
 * 그라데이션 워시·틴트는 제외한다. 아무 반투명 면이나 배경막으로 보면
 * 장식용 배경을 깐 페이지의 히어로가 modal이 된다.
 */
function isScrimPaint(node: SceneNode): boolean {
  const f = paints(node, 'fills');
  if (!f) return false;
  const solid = f.filter((p) => p.visible !== false && p.type === 'SOLID');
  if (!solid.length) return false;
  const o = (node as { opacity?: number }).opacity;
  if (typeof o === 'number' && o < 1) return true;
  return solid.some((p) => typeof p.opacity === 'number' && p.opacity < 1);
}

/** 부모를 거의(≥95%) 덮는지 — 풀블리드 판정. 부모 치수를 모르면 false. */
function coversParent(node: SceneNode, parentDims: { w: number; h: number } | null): boolean {
  if (!parentDims || parentDims.w <= 0 || parentDims.h <= 0) return false;
  const d = dims(node);
  if (!d) return false;
  return d.w / parentDims.w >= 0.95 && d.h / parentDims.h >= 0.95;
}

/** 배경막 후보: 부모를 덮는 반투명 단색 면. */
function isScrimLike(node: SceneNode, parentDims: { w: number; h: number } | null): boolean {
  if (node.type !== 'FRAME' && node.type !== 'RECTANGLE') return false;
  if (!coversParent(node, parentDims)) return false;
  return isScrimPaint(node);
}

/** 부모보다 양 축 모두 뚜렷하게 작은지 — 가운데 띄운 패널 판정(전폭 header 배제). */
function isInsetPanel(node: SceneNode, parentDims: { w: number; h: number } | null): boolean {
  if (!parentDims || parentDims.w <= 0 || parentDims.h <= 0) return false;
  const d = dims(node);
  return !!d && d.w / parentDims.w <= 0.9 && d.h / parentDims.h <= 0.9;
}

/** 모달 패널: 표면(채움/외곽선)이 있고 부모보다 양 축 모두 작은 내용 컨테이너. */
function isPanelLike(node: SceneNode, parentDims: { w: number; h: number } | null): boolean {
  if (!isContainerType(node)) return false;
  if (!('children' in node) || node.children.length === 0) return false;
  if (!hasVisibleFill(node) && !hasVisibleStroke(node)) return false;
  return isInsetPanel(node, parentDims);
}

/**
 * 확정된 배경막의 인덱스(없으면 -1).
 * 반투명 면 하나만으로는 부족하고, 그 위(뒤 형제)나 그 안에 실제 패널이 있어야 배경막으로 인정한다.
 * 배경막과 패널이 서로를 뒷받침하게 해서 장식용 반투명 배경의 오검출을 막는다.
 */
function findOverlayIndex(nodes: readonly SceneNode[], parentDims: { w: number; h: number } | null): number {
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (!isScrimLike(n, parentDims)) continue;
    for (let j = i + 1; j < nodes.length; j++) if (isPanelLike(nodes[j], parentDims)) return i;
    if ('children' in n && n.children.some((k) => isPanelLike(k, dims(n)))) return i;
  }
  return -1;
}

/** 모달(패널): 확정된 배경막 뒤에 오거나 배경막 맥락 안에 있는 패널. */
function isModalLike(node: SceneNode, pos: Pos, ctxScope: string | null): boolean {
  if (!pos.afterOverlay && ctxScope !== 'overlay') return false;
  return isPanelLike(node, pos.parentDims);
}

/**
 * 프로그레스: 얇고 완전히 둥근 가로 트랙 + 그보다 "좁은" 채움 바 자식.
 * - 높이 하한 4px: 그 아래는 알약 검사가 공허해져(`r >= h/2`가 0 이상이면 통과) 구분선까지 걸린다
 * - 채움 바는 트랙보다 좁아야 함: 같은 폭이면 진행 표시가 아니라 장식용 액센트 바다
 */
function isProgressLike(node: SceneNode, kids: readonly SceneNode[]): boolean {
  if (node.type !== 'FRAME') return false;
  if (kids.length < 1 || kids.length > 2) return false;
  if (kids.some((k) => k.type === 'TEXT')) return false; // 텍스트가 있으면 칩/버튼 쪽
  const d = dims(node);
  if (!d || d.h < 4 || d.h > 24) return false;
  if (d.w < d.h * 4) return false; // 가로로 긴 바
  if (cornerRadiusOf(node) * 2 < d.h) return false; // 완전한 알약형 트랙
  if (!hasVisibleFill(node) && !hasVisibleStroke(node)) return false;
  return kids.some((k) => {
    const kd = dims(k);
    return !!kd && kd.w > 0 && kd.w < d.w && kd.h <= d.h + 1 && hasColorFill(k);
  });
}

/**
 * 프로그레스 트랙 안의 채움 바인지 — 색만 채운 납작한 가로 막대.
 * 맥락이 'progress'이기만 하면 인정하면 'Progress'라는 이름의 섹션 아래 색 있는
 * 모든 자식이 indicator가 된다. 형태까지 봐서 실제 바만 인정한다.
 */
function isBarFill(node: SceneNode): boolean {
  if (node.type !== 'RECTANGLE' && node.type !== 'FRAME') return false;
  if ('children' in node && node.children.length > 0) return false; // 내용이 있으면 바가 아님
  if (hasImageFill(node) || !hasColorFill(node)) return false;
  const d = dims(node);
  return !!d && d.h > 0 && d.h <= 24 && d.w >= d.h * 2;
}

/** 썸네일이 성립하는 맥락 — 카드/피드 항목 안의 미리보기. */
const THUMB_CONTEXTS = new Set(['card', 'article', 'item', 'list', 'figure']);
/** Layer Renamer만 — 표 칸 · 슬라이드 안 작은 사진(LR-D59). */
const LR_THUMB_CONTEXTS = new Set(['cell', 'slide']);

/** 썸네일: 카드/항목 맥락 안의 작은 이미지. 전면 이미지는 image, 둥근 이미지는 avatar. */
function isThumbnail(node: SceneNode, pos: Pos, ctxScope: string | null): boolean {
  if (!ctxScope || !(THUMB_CONTEXTS.has(ctxScope) || (pos.lrThumb && LR_THUMB_CONTEXTS.has(ctxScope)))) return false;
  if (node.type === 'ELLIPSE') return false; // 원형 이미지는 avatar
  if (!hasImageFill(node)) return false;
  const d = dims(node);
  if (!d) return false;
  if (Math.max(d.w, d.h) <= 96) return true; // 작은 미리보기
  const p = pos.parentDims;
  return !!p && p.w > 0 && p.h > 0 && (d.w * d.h) / (p.w * p.h) <= 0.35; // 부모 대비 작음
}

/** 상태 점: 아바타 형제 곁의 작은 단색 원(온라인 표시 등). */
function isStatusDot(node: SceneNode, pos: Pos): boolean {
  if (!pos.hasAvatarSibling) return false;
  if (node.type !== 'ELLIPSE' && node.type !== 'RECTANGLE' && node.type !== 'FRAME') return false;
  if (hasImageFill(node) || !hasColorFill(node)) return false;
  const d = dims(node);
  if (!d || d.w <= 0 || d.h <= 0) return false;
  if (Math.max(d.w, d.h) > 16) return false; // 작은 점
  // 원형이어야 한다 — 사각 타입이면 반지름이 반쪽 이상.
  return node.type === 'ELLIPSE' || cornerRadiusOf(node) >= Math.min(d.w, d.h) / 2 - 1;
}

/* ---------- 역할 세분화 1차(ia-v4 §4.4 A1–A2 · B1–B3) ---------- */
const ICONISH_VECTORS = new Set(['VECTOR', 'BOOLEAN_OPERATION', 'STAR', 'POLYGON']);

/** 아이콘 프레임 — `isIconFrame`(LINE 포함 벡터) + LINE이 아닌 벡터 1개 이상. */
function isIconFrameNode(node: SceneNode): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  if (!isIconFrame(node as unknown as Parameters<typeof isIconFrame>[0])) return false;
  const hasRealVector = (x: SceneNode): boolean =>
    'children' in x && x.children.some((c) => (VECTOR_TYPES.has(c.type) && c.type !== 'LINE') || hasRealVector(c));
  return hasRealVector(node);
}

/** 아이콘 같은 것 — 벡터 계열(LINE 제외) · 아이콘 프레임 · 두 변 48 이하 인스턴스. */
function isIconish(node: SceneNode): boolean {
  if (ICONISH_VECTORS.has(node.type)) return true;
  if (isIconFrameNode(node)) return true;
  if (node.type === 'INSTANCE') {
    const d = dims(node);
    return !!d && d.w <= 48 && d.h <= 48;
  }
  return false;
}

const EMITTED = new Set<string>(EMITTED_ROLES);
const STRUCT_FALLBACK_NAMES = new Set(['container', 'wrapper', 'stack-x', 'stack-y', 'shape']);

/** 아이콘 프레임의 지금 이름이 뜻 없는 이름인지(A1 ① 자동 이름 · ② 전에 붙인 이름). */
function isMeaninglessIconName(node: SceneNode, rootPrefix: string | null): boolean {
  const name = node.name;
  if (isDefaultName(name)) return true; // ①
  if (STRUCT_FALLBACK_NAMES.has(name)) return true; // ⓐ 구조 폴백
  const toks = kebab(name).split('-').filter(Boolean);
  if (toks.length === 1 && toks[0] === 'icon') return true; // ⓐ Icon
  // ⓑ dsRole + 이름이 그 역할로 끝나고 앞 낱말이 출력 역할(맨 앞 한 낱말만 루트 접두사 허용)
  const role = readPluginKey(node, ROLE_KEY);
  return !!role && namedByPlugin(name, role, rootPrefix);
}

/** pluginData 값 읽기(API 없음 · 실패 → ''). */
function readPluginKey(node: SceneNode, key: string): string {
  try {
    const fn = (node as { getPluginData?: (k: string) => string }).getPluginData;
    return typeof fn === 'function' ? fn.call(node, key) || '' : '';
  } catch {
    return '';
  }
}

/** A1 ②ⓑ — 이름이 `dsRole` 낱말로 끝나고 앞 낱말이 모두 출력 역할(맨 앞 한 낱말만 루트 접두사 허용)인지. */
function namedByPlugin(name: string, role: string, rootPrefix: string | null): boolean {
  const toks = kebab(name).split('-').filter(Boolean);
  const rt = kebab(role).split('-').filter(Boolean);
  if (!rt.length || toks.length < rt.length) return false;
  if (toks.slice(toks.length - rt.length).join('-') !== rt.join('-')) return false;
  const head = toks.slice(0, toks.length - rt.length);
  return head.every((t, i) => EMITTED.has(t) || (i === 0 && rootPrefix != null && t === rootPrefix));
}

/* ---------- 이름 힌트(ia-v4 §4.4 "이름 힌트" · B.28) ---------- */
/** 영어 힌트 낱말 → 힌트 역할. */
const HINT_EN: Readonly<Record<string, string>> = {
  gnb: 'nav', lnb: 'nav', snb: 'nav', nav: 'nav', navigation: 'nav', navbar: 'nav', menubar: 'nav',
  breadcrumb: 'breadcrumb', breadcrumbs: 'breadcrumb',
  tabs: 'tabs', tabbar: 'tabs', tablist: 'tabs', tabmenu: 'tabs', tabgroup: 'tabs',
  tab: 'tab',
  divider: 'divider', separator: 'divider',
  button: 'button', btn: 'button', cta: 'button',
  // 폼 컨트롤(LR-D29) — 뜻이 넓은 slider · range · switch · dropdown은 넣지 않는다(FC-D4).
  checkbox: 'checkbox', checkboxes: 'checkbox', radio: 'radio', radiobutton: 'radio', toggle: 'toggle',
  searchbar: 'search-bar', searchbox: 'search-bar', searchfield: 'search-bar',
  select: 'select', selectbox: 'select', combobox: 'select', textarea: 'textarea', label: 'label',
  // 탐색 역할(LR-D37) — `menu` 낱말은 여기 넣지 않는다(꼬리 규칙 뒤 2′ — N3).
  pagination: 'pagination', paginator: 'pagination', pager: 'pagination', paging: 'pagination',
  links: 'links', linklist: 'links',
  icons: 'icon-group', icongroup: 'icon-group', iconset: 'icon-group',
  // 탐색 역할 2(LR-D44) — `segment` · `step` 단독은 넣지 않는다(뜻이 넓음).
  segmented: 'segmented-control', segmentedcontrol: 'segmented-control',
  stepper: 'stepper', steps: 'stepper', stepindicator: 'stepper',
  // 데이터 표시(LR-D59) — 뜻이 넓은 grid · slider · slides는 넣지 않는다. 셋은 Layer Renamer ①에서 반영하지 않음(판정 신호로만).
  table: 'table', datatable: 'table', accordion: 'accordion', collapse: 'accordion', faq: 'accordion', carousel: 'carousel', slideshow: 'carousel',
};
/** 앞 낱말 + 꼬리 짝(LR-D29) — 맨 뒤 낱말보다 먼저 본다(`radio-button` → radio). */
const HINT_PAIRS: ReadonlyArray<readonly [string, readonly string[], string]> = [
  ['check', ['box'], 'checkbox'],
  ['radio', ['button', 'btn'], 'radio'],
  ['toggle', ['switch', 'button', 'btn'], 'toggle'],
  ['search', ['bar', 'box', 'field', 'input'], 'search-bar'],
  ['select', ['box', 'field', 'input'], 'select'],
  ['combo', ['box'], 'select'],
  ['link', ['group', 'list', 'row'], 'links'], // LR-D37
  ['icon', ['group', 'list', 'set', 'row'], 'icon-group'],
  ['segmented', ['control', 'button', 'picker'], 'segmented-control'], // LR-D44
  ['segment', ['control', 'group'], 'segmented-control'],
  ['step', ['indicator', 'bar', 'list'], 'stepper'],
];
/** 2′ `menu` 힌트(LR-D37 · NV-D1) — nav · tab 꼬리 규칙 뒤에서만. */
const MENU_EN = new Set(['menu', 'submenu', 'dropdownmenu', 'contextmenu']);
const MENU_PAIR_TAILS = new Set(['list', 'group', 'panel']);
/** 한글 낱말을 코드 값으로 적는다 — src 문자열 리터럴에 한글을 두지 않는 규칙(terms 5b, 화면 문구는 i18n.ts에만). */
const ko = (hex: string): string => hex.split(' ').map((c) => String.fromCharCode(parseInt(c, 16))).join('');
const TAB_KO = ko('D0ED'); // 탭
/** 한글 힌트 낱말 — 긴 낱말 먼저(`탭메뉴`를 `탭`보다, `네비게이션`을 `네비`보다). */
const HINT_KO: ReadonlyArray<readonly [string, string]> = ([
  [ko('B0B4 BE44'), 'nav'], // 내비
  [ko('B124 BE44'), 'nav'], // 네비
  [ko('B124 BE44 AC8C C774 C158'), 'nav'], // 네비게이션
  [ko('B0B4 BE44 AC8C C774 C158'), 'nav'], // 내비게이션
  [ko('ACBD B85C'), 'breadcrumb'], // 경로
  [ko('D0ED BA54 B274'), 'tabs'], // 탭메뉴
  [ko('D0ED'), 'tab'], // 탭
  [ko('AD6C BD84 C120'), 'divider'], // 구분선
  [ko('BC84 D2BC'), 'button'], // 버튼
  [ko('CCB4 D06C BC15 C2A4'), 'checkbox'], // 체크박스
  [ko('B77C B514 C624'), 'radio'], // 라디오
  [ko('B77C B514 C624 BC84 D2BC'), 'radio'], // 라디오버튼
  [ko('D1A0 AE00'), 'toggle'], // 토글
  [ko('AC80 C0C9 CC3D'), 'search-bar'], // 검색창
  [ko('AC80 C0C9 BC14'), 'search-bar'], // 검색바
  [ko('C140 B809 D2B8'), 'select'], // 셀렉트
  [ko('C140 B809 D2B8 BC15 C2A4'), 'select'], // 셀렉트박스
  [ko('B77C BCA8'), 'label'], // 라벨
  [ko('B808 C774 BE14'), 'label'], // 레이블
  [ko('D398 C774 C9C0 B124 C774 C158'), 'pagination'], // 페이지네이션(LR-D37)
  [ko('D398 C774 C9D5'), 'pagination'], // 페이징
  [ko('C138 ADF8 BA3C D2B8'), 'segmented-control'], // 세그먼트(LR-D44)
  [ko('C2A4 D14C D37C'), 'stepper'], // 스테퍼
  [ko('D14C C774 BE14'), 'table'], // 테이블(LR-D59)
  [ko('C544 CF54 B514 C5B8'), 'accordion'], // 아코디언
  [ko('CE90 B7EC C140'), 'carousel'], // 캐러셀
  [ko('C2AC B77C C774 B4DC C1FC'), 'carousel'], // 슬라이드쇼
] as Array<readonly [string, string]>).sort((a, b) => b[0].length - a[0].length);
const NAV_EN = new Set(Object.keys(HINT_EN).filter((k) => HINT_EN[k] === 'nav'));
const NAV_KO = HINT_KO.filter(([, r]) => r === 'nav').map(([w]) => w);
/** 중립 꼬리 — nav · tab 낱말 바로 뒤에서만 힌트를 잇는다. */
const NEUTRAL_TAILS = new Set(['menu', 'bar', 'area', 'wrap', 'box']);
const MENU_KO = ko('BA54 B274'); // 메뉴
const KO_TAILS = new Set([MENU_KO, ko('C601 C5ED'), ko('BC14')]); // 메뉴 · 영역 · 바
const HANGUL = /[\u1100-\u11FF\u3131-\u318E\uAC00-\uD7A3]/;
/** 토막 나누기 — 글자 · 숫자가 아닌 모든 것(공백 · 문장부호 · `-` `_` `/` `.` `·`). 대상 Figma 런타임이 es2017이라 \p{L} 대신 범위로 적는다. */
const NON_WORD = /[^0-9A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u1100-\u11FF\u3040-\u30FF\u3131-\u318E\u4E00-\u9FFF\uAC00-\uD7A3]+/;
/** 약한 구조 판정 — 이름 힌트가 덮을 수 있다. */
const HINT_WEAK_ROLES = new Set(['container', 'wrapper', 'stack-x', 'stack-y', 'section', 'row', 'text-group', 'media', 'swatch', 'item']);

/** 이름의 머리 낱말(맨 뒤 낱말)에서 힌트 역할을 구한다(없으면 null). 단계 0–4는 ia-v4 §4.4 "머리 낱말 찾기". */
export function nameHintRole(name: string): string | null {
  const segs = name.split(NON_WORD).filter(Boolean);
  const lastSeg = segs[segs.length - 1] ?? '';
  // 0. 맨 뒤 토막에 한글이 있으면 한글만 본다(뒤에 오는 한글이 머리명사).
  if (!HANGUL.test(lastSeg)) {
    // 1. 영어 — 맨 뒤 숫자 낱말을 떼고 맨 뒤 낱말.
    const w = kebab(name).split('-').filter(Boolean);
    while (w.length && /^[\d_]+$/.test(w[w.length - 1])) w.pop();
    const last = w[w.length - 1];
    if (last) {
      const before = w[w.length - 2];
      for (const [head, tails, role] of HINT_PAIRS) if (before === head && tails.includes(last)) return role; // LR-D29 짝 먼저
      if (Object.prototype.hasOwnProperty.call(HINT_EN, last)) return HINT_EN[last]; // 자기 키만(RA-D2 — constructor 등)
      // 2. 꼬리 규칙은 nav · tab 낱말 뒤에만.
      const prev = w[w.length - 2];
      if (prev && NEUTRAL_TAILS.has(last) && NAV_EN.has(prev)) return 'nav';
      if (prev === 'tab' && (NEUTRAL_TAILS.has(last) || last === 'list' || last === 'group')) return 'tabs';
      // 2′ `menu`(LR-D37) — 꼬리 규칙 뒤라 `gnb-menu` · `tab-menu`는 nav · tabs 그대로.
      if ((before === 'menu' && MENU_PAIR_TAILS.has(last)) || MENU_EN.has(last)) return 'menu';
    }
    // 3. 그 밖이면 영어 힌트 없음 → 4. 한글
  }
  return koreanHint(segs);
}

/** 4. 한글 — ⓐ 맨 뒤 토막이 한글 낱말로 끝남 ⓑ 정확히 꼬리이고 바로 앞 토막이 nav · tab 낱말 ⓒ `메뉴`로 끝남(LR-D37). */
function koreanHint(segs: readonly string[]): string | null {
  const last = segs[segs.length - 1];
  if (!last) return null;
  for (const [word, role] of HINT_KO) if (last.endsWith(word)) return role;
  if (KO_TAILS.has(last) && segs.length >= 2) {
    const prev = segs[segs.length - 2];
    if (HANGUL.test(prev)) {
      if (NAV_KO.some((k) => prev.endsWith(k))) return 'nav';
      if (prev.endsWith(TAB_KO)) return 'tabs';
    } else {
      const p = prev.toLowerCase();
      if (NAV_EN.has(p)) return 'nav';
      if (p === 'tab') return 'tabs';
    }
  }
  // ⓒ `메뉴`(LR-D37) — 표 · 꼬리 규칙 뒤. 앞 부분이 한글 nav 낱말로 끝나면 nav(`상단내비메뉴`), 그 밖은 menu.
  if (last.endsWith(MENU_KO)) {
    const head = last.slice(0, -MENU_KO.length);
    const navHead = NAV_KO.some((k) => head.endsWith(k)) || NAV_EN.has(head.toLowerCase()); // `GNB메뉴`도 nav(ⓑ와 같게)
    return head && navHead ? 'nav' : 'menu';
  }
  return null;
}

/** 노드의 힌트 역할 — 이 플러그인이 전에 지은 이름(`dsRole` ≠ 힌트 역할 + A1 ②ⓑ)은 힌트가 아니다. */
function hintRole(node: SceneNode, rootPrefix: string | null): string | null {
  const h = nameHintRole(node.name);
  if (!h) return null;
  const stored = readPluginKey(node, ROLE_KEY);
  if (stored && stored !== h && namedByPlugin(node.name, stored, rootPrefix)) return null;
  return h;
}

/* ---------- 폼 컨트롤(ia-v4 §4.4 "폼 컨트롤" LR-D22–LR-D29 · B.84) — Layer Renamer에서만 ---------- */
/** 폼 역할 열두 가지 — 컨트롤 여덟 + 안쪽 부품 넷(LR-D22). */
const FORM_ROLES: ReadonlySet<string> = new Set([
  'checkbox', 'radio', 'toggle', 'search-bar', 'select', 'textarea', 'slider', 'label', 'box', 'track', 'thumb', 'range',
]);
/** 구조 폼 컨트롤(LR-D23 1–7 · Track) — 안쪽 부품 규칙(LR-D24)이 부모로 읽는다. 판정마다 넣고 지운다. */
const STRUCT_FORM = new WeakSet<SceneNode>();
const KO_CHECK = ko('CCB4 D06C'); // 체크
const KO_SEARCH = ko('AC80 C0C9'); // 검색
const KO_LOUPE = ko('B3CB BCF4 AE30'); // 돋보기
const KO_EXPAND = ko('D3BC CE68'); // 펼침

const visKids = (n: SceneNode): SceneNode[] => ('children' in n ? n.children.filter(isVisible) : []);
const nameWords = (n: SceneNode): string[] => kebab(n.name).split('-').filter(Boolean);
const minSide = (d: { w: number; h: number }): number => Math.min(d.w, d.h);
const formPaint = (n: SceneNode): boolean => !hasImageFill(n) && (hasVisibleStroke(n) || hasColorFill(n));
const isShort = (t: SceneNode): boolean => t.type === 'TEXT' && shortOneLine(t as unknown as Parameters<typeof shortOneLine>[0]);
const roundEnough = (n: SceneNode, d: { w: number; h: number }): boolean =>
  n.type === 'ELLIPSE' || ((n.type === 'FRAME' || n.type === 'RECTANGLE') && cornerRadiusOf(n) >= minSide(d) / 2 - 1);

/** 보이는 벡터(LINE 포함)가 정확히 하나면 그 벡터 — 아이콘 프레임 안 ✓ · ⌄ 크기 판정용. */
function soleVector(n: SceneNode): SceneNode | null {
  const found: SceneNode[] = [];
  const walk = (x: SceneNode): void => {
    for (const c of visKids(x)) {
      if (VECTOR_TYPES.has(c.type)) found.push(c);
      else walk(c);
    }
  };
  walk(n);
  return found.length === 1 ? found[0] : null;
}

/** 칸 크기 — 12–28 · 거의 정사각형. */
function cellSize(n: SceneNode): { w: number; h: number } | null {
  const d = dims(n);
  return d && d.w >= 12 && d.w <= 28 && d.h >= 12 && d.h <= 28 && Math.abs(d.w - d.h) <= 1 ? d : null;
}

/** 체크 표시 — 이름(check · tick …) 또는 ✓ · − 모양 벡터 하나(아이콘 프레임이면 그 안 벡터 하나). */
function isCheckMark(k: SceneNode, box: { w: number; h: number }): boolean {
  const d = dims(k);
  const markType = VECTOR_TYPES.has(k.type) || isLrIconFrame(k) || (k.type === 'INSTANCE' && !!d && d.w <= 28 && d.h <= 28);
  if (!markType) return false;
  if (nameWords(k).some((w) => ['check', 'checkmark', 'tick', 'minus', 'done'].includes(w)) || k.name.includes(KO_CHECK)) return true;
  const v = VECTOR_TYPES.has(k.type) ? k : isLrIconFrame(k) ? soleVector(k) : null;
  const vd = v ? dims(v) : null;
  return !!vd && vd.w >= vd.h * 1.15 && vd.h <= box.h * 0.6 && vd.w <= box.w * 0.85;
}

/** 점(라디오 칸 안) — 둥근 색 채움, 지름 ≤ 바깥 × 0.7, 가운데 맞춤(같은 좌표계의 바깥 상자 box). */
function isRadioDot(k: SceneNode, box: { x: number; y: number; w: number; h: number }): boolean {
  const d = dims(k);
  if (!d || !roundEnough(k, d) || !hasColorFill(k)) return false;
  if (Math.max(d.w, d.h) > box.w * 0.7) return false;
  return Math.abs(xOf(k) + d.w / 2 - (box.x + box.w / 2)) <= 2 && Math.abs(yOf(k) + d.h / 2 - (box.y + box.h / 2)) <= 2;
}

/** 상자 모양 · 원 모양(자식 조건 포함) — 'box' · 'circle' 또는 null. */
function cellShape(n: SceneNode): 'box' | 'circle' | null {
  if (n.type !== 'FRAME' && n.type !== 'RECTANGLE' && n.type !== 'ELLIPSE') return null;
  const d = cellSize(n);
  if (!d || !formPaint(n)) return null;
  const kids = visKids(n);
  if (kids.length > 1) return null;
  if (roundEnough(n, d)) {
    return kids.every((k) => isRadioDot(k, { x: 0, y: 0, w: d.w, h: d.h })) ? 'circle' : null;
  }
  if (n.type === 'ELLIPSE' || cornerRadiusOf(n) >= minSide(d) * 0.35) return null;
  return kids.every((k) => isCheckMark(k, d)) ? 'box' : null;
}

/** 칸 — 빈 칸 · 켜진 칸. 체크 칸 'checkbox' · 라디오 칸 'radio'. on = 켜진 칸. */
function cellKind(n: SceneNode): { kind: 'checkbox' | 'radio'; on: boolean } | null {
  const shape = cellShape(n);
  if (shape) {
    const kind = shape === 'box' ? 'checkbox' : 'radio';
    if (visKids(n).length === 1) return { kind, on: true };
    return hasVisibleStroke(n) ? { kind, on: false } : null; // 빈 칸은 선이 있어야(범례 견본 · 상태 점 아님)
  }
  if (n.type !== 'GROUP') return null;
  const gd = dims(n);
  const kids = visKids(n);
  if (!gd || kids.length !== 2) return null;
  for (const s of kids) {
    const sd = dims(s);
    if (!sd || 'children' in s && visKids(s).length || Math.abs(sd.w - gd.w) > 1 || Math.abs(sd.h - gd.h) > 1) continue;
    const sh = cellShape(s);
    if (!sh) continue;
    const other = kids[0] === s ? kids[1] : kids[0];
    if (sh === 'box' && isCheckMark(other, sd)) return { kind: 'checkbox', on: true };
    if (sh === 'circle' && isRadioDot(other, { x: xOf(s), y: yOf(s), w: sd.w, h: sd.h })) return { kind: 'radio', on: true };
  }
  return null;
}

function isPill(n: SceneNode): boolean {
  if (n.type !== 'FRAME' && n.type !== 'RECTANGLE') return false;
  const d = dims(n);
  if (!d || d.h < 12 || d.h > 40 || d.w / d.h < 1.5 || d.w / d.h > 2.6) return false;
  return cornerRadiusOf(n) >= d.h / 2 - 1 && formPaint(n);
}

function isThumb(n: SceneNode): boolean {
  const d = dims(n);
  return !!d && Math.abs(d.w - d.h) <= 1 && roundEnough(n, d) && hasColorFill(n) && !hasImageFill(n);
}

/** 알약 위 손잡이 — 지름 0.5–1 × 높이, 세로 가운데 · 한쪽 끝(같은 좌표계의 알약 상자 p). */
function thumbOnPill(t: SceneNode, p: { x: number; y: number; w: number; h: number }): boolean {
  const d = dims(t);
  if (!d || !isThumb(t)) return false;
  const dia = d.w;
  if (dia < p.h * 0.5 || dia > p.h) return false;
  if (Math.abs(yOf(t) + d.h / 2 - (p.y + p.h / 2)) > 2) return false;
  const gap = (p.h - dia) / 2 + 2;
  return xOf(t) - p.x <= gap || p.x + p.w - (xOf(t) + dia) <= gap;
}

/** Toggle 모양(LR-D23 5) — ⓐ 알약 FRAME + 손잡이 ⓑ GROUP [알약 + 손잡이]. */
function isToggleShape(n: SceneNode): boolean {
  const kids = visKids(n);
  if (n.type === 'FRAME' && isPill(n)) {
    const d = dims(n) as { w: number; h: number };
    return kids.length === 1 && thumbOnPill(kids[0], { x: 0, y: 0, w: d.w, h: d.h });
  }
  if (n.type !== 'GROUP' || kids.length !== 2) return false;
  const gd = dims(n);
  if (!gd) return false;
  for (const p of kids) {
    const pd = dims(p);
    if (!pd || !isPill(p) || Math.abs(pd.w - gd.w) > 1 || Math.abs(pd.h - gd.h) > 1) continue;
    const t = kids[0] === p ? kids[1] : kids[0];
    if (thumbOnPill(t, { x: xOf(p), y: yOf(p), w: pd.w, h: pd.h })) return true;
  }
  return false;
}

/** 막대(LR-D23) — 얇고 긴 띠, 또는 막대 하나만 든 FRAME 트랙. */
function isFormBar(n: SceneNode): boolean {
  const d = dims(n);
  if (!d || Math.min(d.w, d.h) > 8 || d.w < 48 || d.w < d.h * 6) return false;
  if (n.type === 'FRAME' && n.children.length) {
    const kids = visKids(n);
    return n.children.length === 1 && kids.length === 1 && isFormBar(kids[0]);
  }
  if (n.type !== 'RECTANGLE' && n.type !== 'FRAME' && n.type !== 'LINE') return false;
  return hasColorFill(n) || hasVisibleStroke(n);
}

/** Slider(LR-D23 4) — 막대 1–2 + 그 위 손잡이 1–2. */
function isSliderShape(n: SceneNode): boolean {
  if (n.type !== 'FRAME' && n.type !== 'GROUP') return false;
  const kids = visKids(n);
  const bars = kids.filter(isFormBar);
  const thumbs = kids.filter((k) => !bars.includes(k) && isThumb(k));
  if (bars.length < 1 || bars.length > 2 || thumbs.length < 1 || thumbs.length > 2 || bars.length + thumbs.length !== kids.length) return false;
  const long = [...bars].sort((a, b) => (dims(b)?.w ?? 0) - (dims(a)?.w ?? 0))[0];
  const ld = dims(long) as { w: number; h: number };
  const lx = xOf(long), cy = yOf(long) + ld.h / 2;
  for (const t of thumbs) {
    const td = dims(t) as { w: number; h: number };
    if (td.w < 12 || td.w > 32 || td.w <= ld.h * 1.5) return false;
    if (Math.abs(yOf(t) + td.h / 2 - cy) > 3) return false;
    const cx = xOf(t) + td.w / 2;
    if (cx < lx || cx > lx + ld.w) return false;
  }
  if (bars.length === 2) {
    const s = bars[0] === long ? bars[1] : bars[0];
    const sd = dims(s) as { w: number; h: number };
    if (xOf(s) < lx || xOf(s) + sd.w > lx + ld.w) return false;
  }
  return true;
}

/** 입력 상자 모양 — 'short' SearchBar · Select(24–72) · 'tall' Textarea(80–320). */
function isInputShape(n: SceneNode, kind: 'short' | 'tall'): boolean {
  if (n.type !== 'FRAME' || !formPaint(n)) return false;
  const d = dims(n);
  if (!d) return false;
  return kind === 'short' ? d.h >= 24 && d.h <= 72 && d.w >= d.h * 3 : d.h >= 80 && d.h <= 320 && d.w >= 120;
}

/** Textarea 상자 — 비었거나 위쪽 글자 1 + 선택으로 오른쪽 아래 크기 조절 손잡이. grip = 손잡이 있음. */
function textareaBox(n: SceneNode): { grip: boolean } | null {
  if (!isInputShape(n, 'tall')) return null;
  const d = dims(n) as { w: number; h: number };
  const kids = visKids(n);
  if (!kids.length) return { grip: false };
  const texts = kids.filter((k) => k.type === 'TEXT');
  const rest = kids.filter((k) => k.type !== 'TEXT');
  if (texts.length !== 1 || rest.length > 1 || yOf(texts[0]) >= d.h * 0.4) return null;
  if (!rest.length) return { grip: false };
  const g = rest[0], gd = dims(g);
  if (!gd || gd.w > 16 || gd.h > 16 || !isLrIconish(g)) return null;
  return xOf(g) + gd.w >= d.w - 12 && yOf(g) + gd.h >= d.h - 12 ? { grip: true } : null;
}

/** 라벨 글자 — 짧은 한 줄 글자, 또는 글자 하나(짧은 한 줄)만 담은 FRAME · GROUP. */
function isLabelText(k: SceneNode): boolean {
  if (k.type === 'TEXT') return isShort(k);
  if (k.type !== 'FRAME' && k.type !== 'GROUP') return false;
  const kids = visKids(k);
  return kids.length === 1 && isShort(kids[0]);
}

function isSearchBarLike(n: SceneNode, hinted: string | null): boolean {
  if (!isInputShape(n, 'short')) return false;
  const d = dims(n) as { w: number; h: number };
  if (d.w < d.h * 5) return false;
  const kids = visKids(n);
  const texts = kids.filter((k) => k.type === 'TEXT');
  const icons = kids.filter((k) => k.type !== 'TEXT');
  if (texts.length !== 1 || !isShort(texts[0]) || icons.length < 1 || icons.length > 2 || !icons.every((k) => isLrIconish(k, 32))) return false;
  if (xOf(texts[0]) > d.w * 0.3) return false;
  const chars = ((texts[0] as unknown as { characters?: string }).characters ?? '');
  if (/search/i.test(chars) || chars.includes(KO_SEARCH)) return true;
  if (icons.some((k) => /search|magnif|loupe/i.test(k.name) || k.name.includes(KO_LOUPE) || k.name.includes(KO_SEARCH))) return true;
  return hinted === 'search-bar';
}

/** 펼침 표시 — 아래 방향 이름 또는 ⌄ 모양(높이 ≤ 10 · 납작). */
function isExpandIcon(k: SceneNode): boolean {
  const w = nameWords(k);
  if (w.includes('dropdown') || w.includes('expand') || k.name.includes(KO_EXPAND)) return true;
  if (w.includes('down') && ['chevron', 'caret', 'arrow', 'angle'].some((x) => w.includes(x))) return true;
  const v = VECTOR_TYPES.has(k.type) ? k : isLrIconFrame(k) ? soleVector(k) : null;
  const vd = v ? dims(v) : null;
  return !!vd && vd.h <= 10 && vd.h <= vd.w * 0.7;
}

function isSelectLike(n: SceneNode, hinted: string | null, parentRole: string | null = null): boolean {
  if (!isInputShape(n, 'short')) return false;
  const d = dims(n) as { w: number; h: number };
  const kids = visKids(n);
  if (kids.length !== 2) return false;
  // B.96 LR-D71 — 부모 판정 역할이 field일 때만 꺾쇠 글자(▾ ▼ ⌄ ∨)도 펼침 표시. 라벨은 꺾쇠가 아닌 쪽(순서에 기대지 않음).
  const glyph = parentRole === 'field' ? kids.find(isCaretGlyph) : undefined;
  const text = glyph ? kids.find((k) => k !== glyph && isLabelText(k)) : kids.find(isLabelText);
  const icon = glyph ?? kids.find((k) => k !== text);
  if (!text || !icon || (!glyph && !isLrIconish(icon, 32))) return false;
  const id = dims(icon) as { w: number; h: number };
  if (xOf(text) > 24 || xOf(icon) <= xOf(text) || xOf(icon) + id.w < d.w - 24) return false;
  return !!glyph || isExpandIcon(icon) || hinted === 'select';
}

/** 꺾쇠 글자(B.96 LR-D71) — 앞뒤 공백을 뺀 정확히 한 자가 ▾ ▼ ⌄ ∨ · 가로 16 이하 · 세로 32 이하. 영문 v는 아님. */
const CARET_GLYPHS: ReadonlySet<string> = new Set(['▾', '▼', '⌄', '∨']);
function isCaretGlyph(k: SceneNode): boolean {
  if (k.type !== 'TEXT') return false;
  const c = (k as { characters?: unknown }).characters;
  if (typeof c !== 'string' || !CARET_GLYPHS.has(c.trim())) return false;
  const d = dims(k);
  return !!d && d.w <= 16 && d.h <= 32;
}

/** 가로 Field 안 입력 상자(B.96 LR-D70 ⓐ 3 · IF-D6 ②) — 입력 상자 모양 · 보이는 선 · 알약 아님 · 채움 없거나 옅음. */
function isFieldBox(n: SceneNode): boolean {
  if (!isInputShape(n, 'short') || !hasVisibleStroke(n)) return false;
  const d = dims(n) as { w: number; h: number };
  if (cornerRadiusOf(n) >= d.h / 2 - 1) return false;
  return lightFill(n);
}

/** 채움 없음 또는 옅음(IF-D6 ②) — 보이는 채움이 모두 SOLID이고 상대 휘도 ≥ 0.7이거나 불투명도 < 0.3. 그라디언트 · 사진은 진함. */
function lightFill(n: SceneNode): boolean {
  const fills = (n as { fills?: unknown }).fills;
  if (!Array.isArray(fills)) return false;
  return fills.every((f: { type?: string; visible?: boolean; opacity?: number; color?: { r: number; g: number; b: number } }) => {
    if (f.visible === false) return true;
    const op = typeof f.opacity === 'number' ? f.opacity : 1;
    if (op <= 0) return true;
    if (f.type !== 'SOLID' || !f.color) return false;
    return op < 0.3 || relativeLuminance(f.color) >= 0.7;
  });
}

/** 가로 Field를 보지 않는 자리(IF-D6 ⑥) — 표 칸 · ButtonGroup · 헤더 Nav 안. */
const INLINE_FIELD_SKIP_PARENT: ReadonlySet<string> = new Set(['table-row', 'header-row', 'table-column', 'cell', 'header-cell', 'button-group']);

/** 가로 Field(B.96 LR-D70 ⓐ) — 가로 오토레이아웃 · 높이 72 이하 · 자신 채움 · 선 없음 · 보이는 직속 자식 = 라벨 글자 1 + 상자 1. */
function isInlineFieldLike(n: SceneNode, parentNode: SceneNode | null, parentRole: string | null, ctxScope: string | null): boolean {
  if (n.type !== 'FRAME' || layoutOf(n) !== 'horizontal') return false;
  if (INLINE_FIELD_SKIP_PARENT.has(parentRole ?? '')) return false;
  if (parentNode && STRUCT_HEADER_NAV.has(parentNode)) return false;
  if (parentRole === 'nav' && ctxScope === 'header') return false;
  return inlineFieldShape(n);
}

/** 가로 Field 모양만(자리 조건 빼고) — ⓓ가 곁 형제를 볼 때도 쓴다. */
function inlineFieldShape(n: SceneNode): boolean {
  if (n.type !== 'FRAME' || layoutOf(n) !== 'horizontal') return false;
  const d = dims(n);
  if (!d || d.h > 72) return false;
  if (hasVisibleFill(n) || hasVisibleStroke(n)) return false;
  const kids = visKids(n);
  if (kids.length !== 2) return false;
  const label = kids.find(isShort);
  const box = kids.find((k) => k !== label);
  if (!label || !box || !isFieldBox(box)) return false;
  const ld = dims(label), bd = dims(box);
  if (!ld || !bd) return false;
  return xOf(label) < xOf(box) && ld.w < bd.w;
}

/** 감싸개 안 상자(B.96 LR-D70 ⓓ · IF-D3) — 보이는 자식 1개인 FRAME 감싸개의 상자, 감싸개 곁에 가로 Field 형제가 있을 때. */
function isWrappedFieldBox(n: SceneNode, parentNode: SceneNode | null): boolean {
  if (!parentNode || parentNode.type !== 'FRAME' || SEL_ROOTS.has(parentNode)) return false;
  if (!isFieldBox(n) || isSelectLike(n, null, 'field') || isSearchBarLike(n, null)) return false;
  const pk = visKids(parentNode);
  if (pk.length !== 1 || pk[0] !== n) return false;
  const gp = parentNode.parent as (SceneNode & { children?: readonly SceneNode[] }) | null;
  if (!gp || !Array.isArray(gp.children)) return false;
  return gp.children.some((k) => k !== parentNode && isVisible(k) && !k.locked && inlineFieldShape(k));
}

function isTextareaLike(n: SceneNode, hinted: string | null, parentNode: SceneNode | null): boolean {
  const box = textareaBox(n);
  if (!box) return false;
  if (box.grip || hinted === 'textarea') return true;
  if (!parentNode || layoutOf(parentNode) !== 'vertical') return false;
  const order = sortLayerChildren(visKids(parentNode), parentNode);
  const i = order.indexOf(n);
  return i > 0 && isLabelText(order[i - 1]);
}

/** 묶음(LR-D23 6) — 컨트롤 하나 + 라벨 글자 하나(+ 설명 글 하나). */
function controlPair(n: SceneNode): { kind: 'checkbox' | 'radio' | 'toggle'; control: SceneNode; label: SceneNode } | null {
  if (n.type !== 'FRAME' && n.type !== 'GROUP') return null;
  const d = dims(n);
  if (!d || d.h > 64 || isToastLike(n)) return null;
  const kids = visKids(n);
  if (kids.length < 2 || kids.length > 3) return null;
  const order = sortLayerChildren(kids, n);
  for (const control of [order[0], order[order.length - 1]]) {
    const cell = cellKind(control);
    const kind = cell ? cell.kind : isToggleShape(control) ? 'toggle' : null;
    if (!kind) continue;
    const rest = order.filter((k) => k !== control);
    const [label, desc] = rest;
    if (!isLabelText(label) || (desc && !isTextish(desc))) continue;
    if (!sameLine(control, label)) continue;
    return { kind, control, label };
  }
  return null;
}

/** 폼 컨트롤 판정(LR-D23 1–7) — 맞으면 역할, 아니면 null. root = 맨 위(3번 ⓑ 없음). */
function formRoleOf(
  n: SceneNode,
  hinted: string | null,
  parentNode: SceneNode | null,
  parentRole: string | null,
): string | null {
  if (isSearchBarLike(n, hinted)) return 'search-bar';
  if (isSelectLike(n, hinted, parentRole)) return 'select';
  if (isTextareaLike(n, hinted, parentNode)) return 'textarea';
  if (isSliderShape(n)) return 'slider';
  if (isToggleShape(n)) return 'toggle';
  const pair = controlPair(n);
  if (pair) return pair.kind;
  if (parentRole !== 'toast') {
    const cell = cellKind(n);
    if (cell?.on) return cell.kind;
  }
  return null;
}

/** 폼 컨트롤을 판정하고 구조 폼 컨트롤 표시를 맞춘다. */
function markForm(n: SceneNode, hinted: string | null, parentNode: SceneNode | null, parentRole: string | null): string | null {
  const f = formRoleOf(n, hinted, parentNode, parentRole);
  if (f) STRUCT_FORM.add(n);
  else STRUCT_FORM.delete(n);
  return f;
}

/** Field 보강(LR-D26) — 세로 묶음 [짧은 한 줄 글자 + Textarea 상자(+ 글자)]. */
function isTallFieldLike(n: SceneNode, role: string): boolean {
  if (role !== 'stack-y' || n.type !== 'FRAME' || layoutOf(n) !== 'vertical') return false;
  const kids = visKids(n);
  if (kids.length < 2 || kids.length > 4) return false;
  const boxes = kids.filter((k) => textareaBox(k));
  return boxes.length === 1 && kids.some(isShort) && kids.every((k) => boxes.includes(k) || k.type === 'TEXT');
}

/** 안쪽 부품(LR-D24) — 부모가 구조 폼 컨트롤일 때. 부품 역할 또는 null(지금 판정). */
function formPartRole(n: SceneNode, parentRole: string | null, parentNode: SceneNode, siblings: readonly SceneNode[]): string | null {
  if (parentRole === 'checkbox' || parentRole === 'radio') {
    return cellKind(n) || cellShape(n) ? 'box' : null;
  }
  if (parentRole === 'toggle') {
    if (isToggleShape(n) || isPill(n)) {
      STRUCT_FORM.add(n);
      return 'track';
    }
    return isThumb(n) ? 'thumb' : null;
  }
  if (parentRole === 'track') {
    if (isThumb(n)) return 'thumb';
    return isFormBar(n) ? 'range' : null;
  }
  if (parentRole === 'slider') {
    if (isFormBar(n)) {
      const bars = siblings.filter((k) => isVisible(k) && isFormBar(k));
      const longest = [...bars].sort((a, b) => (dims(b)?.w ?? 0) - (dims(a)?.w ?? 0))[0];
      const track = bars.length >= 2 ? n === longest : !(hasVisibleFill(parentNode) || hasVisibleStroke(parentNode));
      if (track && n.type === 'FRAME' && n.children.length) STRUCT_FORM.add(n);
      return track ? 'track' : 'range';
    }
    return isThumb(n) ? 'thumb' : null;
  }
  return null;
}

/** 라벨 글자(LR-D25) — 구조 묶음의 라벨 · field의 입력 앞 첫 짧은 한 줄 글자. */
function isFormLabel(n: SceneNode, parentRole: string | null, parentNode: SceneNode | null): boolean {
  if (!parentNode || n.locked || !isVisible(n)) return false;
  if ((parentRole === 'checkbox' || parentRole === 'radio' || parentRole === 'toggle') && STRUCT_FORM.has(parentNode)) {
    return controlPair(parentNode)?.label === n;
  }
  if (parentRole === 'field' && n.type === 'TEXT') {
    const order = sortLayerChildren(visKids(parentNode), parentNode);
    const at = order.findIndex((k) => isInputBox(k) || isInputShape(k, 'short') || !!textareaBox(k));
    if (at <= 0) return false;
    return order.slice(0, at).find(isShort) === n;
  }
  return false;
}

/** 영역 자리인지 — 지금 코드가 hero · 영역 · section을 붙이는 자리면 글자 버튼 판정을 건너뛴다(A2). */
function atRegionSlot(node: SceneNode, pos: Pos, ctxScope: string | null, parentRole: string | null): boolean {
  if (!isContainerType(node)) return false;
  if (parentRole === 'main' && pos.regionIndex === 0 && pos.parentLayout === 'vertical') return true;
  if (regionRole(node, pos, ctxScope, parentRole)) return true;
  return isPageSection(pos, ctxScope);
}

/** 글자 버튼(A2) — 둥근 모서리 · 채움 없이 글자 1개 + 아이콘 자리인 오토레이아웃 프레임. */
function isTextButtonLike(node: SceneNode): boolean {
  if (node.type !== 'FRAME' || layoutOf(node) === null) return false;
  const d = dims(node);
  if (!d || d.h > 64 || d.w > 400) return false;
  const kids = node.children;
  const texts = kids.filter((k) => k.type === 'TEXT' && isVisible(k));
  if (texts.length !== 1 || !shortOneLine(texts[0] as unknown as Parameters<typeof shortOneLine>[0])) return false;
  const others = kids.filter((k) => k !== texts[0]);
  if (!others.every((k) => isIconish(k))) return false; // 숨긴 글자도 여기서 걸러짐(TEXT는 아이콘 아님)
  if (others.length > 0) return true;
  if (hasVisibleFill(node) || hasVisibleStroke(node)) return true;
  const pl = (node as { paddingLeft?: unknown }).paddingLeft;
  const pr = (node as { paddingRight?: unknown }).paddingRight;
  return typeof pl === 'number' && typeof pr === 'number' && pl >= 4 && pr >= 4;
}

const DIGITS_ONLY = /^[\d\s/]+$/;
const isDigitsText = (t: SceneNode): boolean => typeof (t as { characters?: unknown }).characters === 'string' && DIGITS_ONLY.test((t as TextNode).characters);

/** 세로 범위가 겹치는지(같은 줄). 치수를 모르면 false. */
function sameLine(a: SceneNode, b: SceneNode): boolean {
  const ay = (a as { y?: unknown }).y, by = (b as { y?: unknown }).y;
  const da = dims(a), db = dims(b);
  if (typeof ay !== 'number' || typeof by !== 'number' || !da || !db) return false;
  return Math.max(ay, by) < Math.min(ay + da.h, by + db.h);
}

function xOf(n: SceneNode): number {
  const x = (n as { x?: unknown }).x;
  return typeof x === 'number' ? x : 0;
}

/** 가로로 나란한지 — 이 노드가 가로 오토레이아웃이거나, 아니면 모두 서로 세로 범위가 겹침. */
function sideBySide(node: SceneNode, items: readonly SceneNode[]): boolean {
  if (layoutOf(node) === 'horizontal') return true;
  if (layoutOf(node) === 'vertical') return false;
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (!sameLine(items[i], items[j])) return false;
  return true;
}

/** B1 row — 이름표 글자 + 값 한 줄. */
function isRowLike(node: SceneNode, kids: readonly SceneNode[]): boolean {
  const shown = kids.filter(isVisible);
  if (shown.length !== 2) return false;
  const d = dims(node);
  if (!d || d.h > 64 || d.w < d.h * 2.5) return false;
  if (!sideBySide(node, shown)) return false;
  const [left, right] = xOf(shown[0]) <= xOf(shown[1]) ? [shown[0], shown[1]] : [shown[1], shown[0]];
  if (left.type !== 'TEXT' || !shortOneLine(left as unknown as Parameters<typeof shortOneLine>[0])) return false;
  if (right.type === 'TEXT') {
    if (isDigitsText(left) && isDigitsText(right)) return false; // 페이지 번호
    return true;
  }
  if (right.type !== 'INSTANCE' && right.type !== 'FRAME' && right.type !== 'GROUP') return false;
  const n = countVisibleTexts(right, 3);
  return n >= 1 && n <= 2;
}

/** B2 text-group — 보이는 자식이 모두 글자(2개 이상). 가로 3개 이상 · 숫자뿐은 아님. */
function isTextGroupLike(node: SceneNode, kids: readonly SceneNode[]): boolean {
  const shown = kids.filter(isVisible);
  if (shown.length < 2 || !shown.every((k) => k.type === 'TEXT')) return false;
  if (shown.length >= 3 && sideBySide(node, shown)) return false;
  if (shown.every(isDigitsText)) return false;
  return true;
}

/** B3 media — 사진(원 제외) 1개 이상 + 나머지는 아이콘 같은 것. */
function isMediaLike(kids: readonly SceneNode[]): boolean {
  const shown = kids.filter(isVisible);
  // 사진 = 사진 채움 사각형, 또는 보이는 자식 없는 사진 채움 프레임(글자를 얹은 배너는 아님).
  const isPhoto = (k: SceneNode): boolean =>
    hasImageFill(k) && (k.type === 'RECTANGLE' || (k.type === 'FRAME' && !k.children.some(isVisible)));
  if (!shown.some(isPhoto)) return false;
  return shown.every((k) => isPhoto(k) || isIconish(k));
}


/* ---------- 탭 · 버튼 묶음(ia-v4 §4.4 LR-D11–LR-D13 · B.81) ---------- */
/** 구조 탭 칸(LR-D12 ⓐ) — 자식 판정이 `pos.parentNode`로 찾는다(적용 모드는 칸 이름이 먼저 바뀌므로 이름으로 가르지 않음). */
const STRUCT_TAB_CELLS = new WeakSet<SceneNode>();

/** 회전을 반영한 띠 치수 — |sin(rotation)| > 0.5면 폭 · 높이를 바꾼다(세로로 돌린 LINE). */
function stripDims(node: SceneNode): { w: number; h: number; rotated: boolean } | null {
  const d = dims(node);
  if (!d) return null;
  const r = (node as { rotation?: unknown }).rotation;
  const rotated = typeof r === 'number' && Math.abs(Math.sin((r * Math.PI) / 180)) > 0.5;
  return rotated ? { w: d.h, h: d.w, rotated } : { w: d.w, h: d.h, rotated };
}

/** 밑줄 후보(LR-D11 2번) — 자식 없는 FRAME · RECTANGLE · LINE, 색 채움 또는 보이는 선, 짧은 변 ≤4 · 긴 변 ≥8 · 긴 변 ≥ 짧은 변 × 4. */
function isUnderlineStrip(node: SceneNode): boolean {
  if (node.type !== 'FRAME' && node.type !== 'RECTANGLE' && node.type !== 'LINE') return false;
  if ('children' in node && node.children.length > 0) return false;
  if (hasImageFill(node)) return false;
  if (!hasColorFill(node) && !hasVisibleStroke(node)) return false;
  const d = stripDims(node);
  if (!d) return false;
  const short = Math.min(d.w, d.h);
  const long = Math.max(d.w, d.h);
  return short <= 4 && long >= 8 && long >= short * 4;
}

/** 가로로 놓인 밑줄 후보(회전 없음 · 폭 ≥ 높이). */
function isHorizontalStrip(node: SceneNode): boolean {
  if (!isUnderlineStrip(node)) return false;
  const d = stripDims(node);
  return !!d && !d.rotated && d.w >= d.h;
}

const CELL_BG_TYPES = new Set(['RECTANGLE', 'ELLIPSE', 'VECTOR', 'FRAME']);

/** 칸 배경 모양(LR-D11 2번 · TB-D9) — 자식 없는 RECTANGLE · ELLIPSE · VECTOR · FRAME, 색 채움, 폭 · 높이 모두 칸의 90% 이상. */
function isCellBackground(shape: SceneNode, cell: SceneNode): boolean {
  if (!CELL_BG_TYPES.has(shape.type)) return false;
  if ('children' in shape && shape.children.length > 0) return false;
  if (!hasColorFill(shape)) return false;
  const d = dims(shape);
  const c = dims(cell);
  return !!d && !!c && c.w > 0 && c.h > 0 && d.w >= c.w * 0.9 && d.h >= c.h * 0.9;
}

/** 칸의 칸 배경 — 보이는 직속 칸 배경 모양 가운데 레이어 순서 첫째(맨 아래) 하나. */
function cellBackgroundOf(cell: SceneNode): SceneNode | null {
  if (!('children' in cell)) return null;
  return cell.children.find((k) => isVisible(k) && isCellBackground(k, cell)) ?? null;
}

/** 둥근 칸 배경(LR-D13 보강 ②) — 칸 배경이 둥근 모서리 > 0인 RECTANGLE · FRAME 또는 ELLIPSE(VECTOR 아님). */
function isRoundCellBackground(cell: SceneNode): SceneNode | null {
  const bg = cellBackgroundOf(cell);
  if (!bg) return null;
  if (bg.type === 'ELLIPSE') return bg;
  return (bg.type === 'RECTANGLE' || bg.type === 'FRAME') && cornerRadiusOf(bg) > 0 ? bg : null;
}

/** 탭 칸 모양(LR-D11 2번) — 프레임 · 그룹. 칸 배경(0–1)을 빼고 ⓐ 짧은 한 줄 글자 정확히 1개 + 아이콘 같은 것 · 밑줄 후보, 또는 ⓑ 아이콘 같은 것 정확히 1개(아이콘 칸 — TB-D9 ②). */
function isTabCell(node: SceneNode): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const bg = cellBackgroundOf(node);
  const rest = node.children.filter((k) => isVisible(k) && k !== bg);
  const texts = rest.filter((k) => k.type === 'TEXT');
  if (texts.length === 0) return rest.length === 1 && isIconish(rest[0]);
  if (texts.length !== 1 || !shortOneLine(texts[0] as unknown as Parameters<typeof shortOneLine>[0])) return false;
  return rest.every((k) => k === texts[0] || isIconish(k) || isUnderlineStrip(k));
}

function yOf(n: SceneNode): number {
  const y = (n as { y?: unknown }).y;
  return typeof y === 'number' ? y : 0;
}

/** 글자만 탭(LR-D11 6번 · TB-D7) — 높이 64 이하, 보이는 직속 자식이 짧은 한 줄 글자 3–8개 + 선택 배경 1개. */
function isFlatTabsLike(node: SceneNode): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const d = dims(node);
  if (!d || d.h > 64) return false;
  const shown = node.children.filter(isVisible);
  const texts = shown.filter((k) => k.type === 'TEXT');
  const others = shown.filter((k) => k.type !== 'TEXT');
  if (texts.length < 3 || texts.length > 8 || others.length !== 1) return false;
  if (!texts.every((t) => shortOneLine(t as unknown as Parameters<typeof shortOneLine>[0]))) return false;
  if (texts.every(isDigitsText)) return false;
  if (!sideBySide(node, texts)) return false;
  const bg = others[0];
  if (!CELL_BG_TYPES.has(bg.type) || ('children' in bg && bg.children.length > 0) || !hasColorFill(bg)) return false;
  const bd = dims(bg);
  if (!bd || bd.w >= d.w * 0.6) return false;
  const bx = xOf(bg), by = yOf(bg);
  const inside = texts.filter((t) => {
    const td = dims(t);
    if (!td) return false;
    const cx = xOf(t) + td.w / 2, cy = yOf(t) + td.h / 2;
    return bx <= cx && cx <= bx + bd.w && by <= cy && cy <= by + bd.h;
  });
  return inside.length === 1;
}

/** 표면 색 열쇠(LR-D11 7번) — 칸 자신, 없으면 칸 배경의 첫 보이는 SOLID 채움. 불투명도 = 채움 × 표면 노드. */
function surfaceKey(cell: SceneNode): string | null {
  const solid = (n: SceneNode): SolidPaint | null => {
    const f = (n as { fills?: unknown }).fills;
    if (!Array.isArray(f)) return null;
    return (f as Paint[]).find((p): p is SolidPaint => p.type === 'SOLID' && p.visible !== false) ?? null;
  };
  let surface: SceneNode | null = cell;
  let p = solid(cell);
  if (!p) {
    surface = cellBackgroundOf(cell);
    p = surface ? solid(surface) : null;
  }
  if (!p || !surface || !p.color) return null;
  const nodeOp = (surface as { opacity?: unknown }).opacity;
  const op = (typeof p.opacity === 'number' ? p.opacity : 1) * (typeof nodeOp === 'number' ? nodeOp : 1);
  const r2 = (v: number): string => (Math.round(v * 100) / 100).toFixed(2);
  return [p.color.r, p.color.g, p.color.b, op].map(r2).join(',');
}

/** ⓓ(LR-D11 7번 · TB-D9 ①) — 칸 3개 이상, 모두 표면이 있고, 색 열쇠가 다른 칸이 정확히 1개. */
function oneCellColorDiffers(cells: readonly SceneNode[]): boolean {
  if (cells.length < 3) return false;
  const keys = cells.map(surfaceKey);
  if (keys.some((k) => k === null)) return false;
  const count = new Map<string, number>();
  for (const k of keys) count.set(k as string, (count.get(k as string) ?? 0) + 1);
  if (count.size !== 2) return false;
  return [...count.values()].includes(1);
}

/** 배경 버튼(LR-D13 보강 ②) — 프레임 · 그룹, 높이 64 이하, 둥근 칸 배경 1 + 짧은 한 줄 글자 1 + 아이콘 같은 것. */
function isBgButtonLike(node: SceneNode): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const d = dims(node);
  if (!d || d.h > 64) return false;
  const bg = isRoundCellBackground(node);
  if (!bg) return false;
  const rest = node.children.filter((k) => isVisible(k) && k !== bg);
  const texts = rest.filter((k) => k.type === 'TEXT');
  if (texts.length !== 1 || !shortOneLine(texts[0] as unknown as Parameters<typeof shortOneLine>[0])) return false;
  return rest.every((k) => k === texts[0] || isIconish(k));
}

/** 아이콘 버튼 모양(LR-D13 보강 ②) — 프레임 · 그룹, 두 변 16–48 · 비 1.25 이하, 둥근 칸 배경 1 + 아이콘 같은 것 정확히 1(글자 없음). */
function isIconButtonShape(node: SceneNode): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const d = dims(node);
  if (!d || d.w < 16 || d.h < 16 || d.w > 48 || d.h > 48) return false;
  if (Math.max(d.w, d.h) / Math.min(d.w, d.h) > 1.25) return false;
  const bg = isRoundCellBackground(node);
  if (!bg) return false;
  const rest = node.children.filter((k) => isVisible(k) && k !== bg);
  return rest.length === 1 && isIconish(rest[0]);
}

/** 맥락 · 힌트 제외(헤더 · nav 안, nav · breadcrumb 이름) — LR-D11 1번 · LR-D13. */
function inNavContext(ctxScope: string | null, hinted: string | null): boolean {
  return ctxScope === 'header' || ctxScope === 'nav' || hinted === 'nav' || hinted === 'breadcrumb';
}

/** 탭 묶음이 선 갈래(LR-D11) — 6번 글자만 탭 · 7번 ⓓ 한 칸만 색이 다름 · 4번 ⓐ 밑줄 · 4번 ⓑ 세그먼트. SegmentedControl(LR-D39)이 읽는다. */
type TabsKind = 'flat' | 'color' | 'underline' | 'segment';

/** 탭 묶음(LR-D11) — 나란한 탭 칸 2–8개 가운데 정확히 한 칸만 밑줄 · 채움 · 선. 선 갈래를 돌려준다(아니면 null). */
function tabsKind(node: SceneNode, ctxScope: string | null, hinted: string | null): TabsKind | null {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return null;
  if (hinted !== 'tabs' && inNavContext(ctxScope, hinted)) return null; // TB-D8 — 이름 힌트 tabs면 맥락 제외 안 봄
  const d = dims(node);
  if (!d || d.h > 96) return null; // 64 초과 96 이하는 ⓓ만
  if (isFlatTabsLike(node)) return 'flat'; // 6번 글자만 탭(TB-D7)
  const tall = d.h > 64;
  const shown = node.children.filter(isVisible);
  const strips = shown.filter(isUnderlineStrip);
  const cells = shown.filter((k) => !isUnderlineStrip(k));
  if (cells.length < 2 || cells.length > 8 || !cells.every(isTabCell)) return null;
  // 페이지 번호 · 단계 표시 — 글자 칸이 1개 이상이고 그 글자가 모두 숫자(아이콘 칸은 셈에서 뺌)
  const cellTexts = cells
    .map((c) => ('children' in c ? c.children.find((k) => k.type === 'TEXT' && isVisible(k)) : undefined))
    .filter((t): t is SceneNode => !!t);
  if (cellTexts.length > 0 && cellTexts.every(isDigitsText)) return null;
  if (!sideBySide(node, cells)) return null;
  const hs: number[] = [];
  for (const c of cells) {
    const cd = dims(c);
    if (!cd) return null;
    hs.push(cd.h);
  }
  if (!ratioWithin(hs, 1.25)) return null;
  // 5번 — 모두 버튼 모양이면 탭 아님(ButtonGroup 쪽)
  if (cells.every((c) => isButtonLike(c) || isBgButtonLike(c) || isIconButtonShape(c))) return null;
  if (oneCellColorDiffers(cells)) return 'color'; // ⓓ(TB-D9 ①) — 높이 96까지
  if (tall) return null;
  // ⓐ 밑줄 — 칸 안 가로 띠가 정확히 한 칸, 또는 칸 밖 짧은 가로 띠 하나가 정확히 한 칸 아래.
  const marked = cells.filter((c) => 'children' in c && c.children.some((k) => isVisible(k) && isHorizontalStrip(k)));
  if (marked.length === 1) return 'underline';
  if (marked.length === 0) {
    const short = strips.filter((st) => isHorizontalStrip(st) && (dims(st)?.w ?? Infinity) < d.w * 0.6);
    if (short.length === 1) {
      const st = short[0];
      const cx = xOf(st) + (dims(st)?.w ?? 0) / 2;
      const under = cells.filter((c) => xOf(c) <= cx && cx <= xOf(c) + (dims(c)?.w ?? 0));
      if (under.length === 1) return 'underline';
    }
  }
  // ⓑ 세그먼트 — 트랙(이 노드의 채움 · 선) 안에서 채움 · 선이 있는 칸이 정확히 하나. 트랙이 없으면 링크 + CTA 줄과 구분되지 않는다.
  if (!hasVisibleFill(node) && !hasVisibleStroke(node)) return null;
  return cells.filter((c) => hasVisibleFill(c) || hasVisibleStroke(c)).length === 1 ? 'segment' : null;
}

/** 이름 힌트가 button인 인스턴스(LR-D13). */
const isButtonInstance = (k: SceneNode): boolean => k.type === 'INSTANCE' && nameHintRole(k.name) === 'button';

/** 버튼 묶음(LR-D13) — 오토레이아웃(가로 · 세로) 프레임의 보이는 자식 2–4개가 모두 버튼, 칩 아닌 채움 · 선 버튼(또는 버튼 인스턴스) 1개 이상. */
function isButtonGroupLike(node: SceneNode, role: string | null, ctxScope: string | null, hinted: string | null): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  if (role === 'actions' || role === 'tabs' || role === 'tab') return false;
  if (inNavContext(ctxScope, hinted)) return false;
  const shown = node.children.filter(isVisible);
  if (shown.length < 2 || shown.length > 4) return false;
  const auto = node.type === 'FRAME' && layoutOf(node) !== null;
  if (!auto && !evenRowOrColumn(node, shown)) return false; // 보강 ① — 오토레이아웃 아닌 틀만 간격 조건
  if (!shown.every(isGroupButton)) return false;
  if (shown.some((k) => formRoleOf(k, null, null, null))) return false; // 폼 컨트롤이 낀 줄은 묶음 아님(LR-D27)
  return shown.some(
    (k) => (isButtonLike(k) && !isChipLike(k) && !isSmallTextChip(k, 24)) || isButtonInstance(k) || isBgButtonLike(k) || isIconButtonShape(k),
  );
}

/** 묶음 안 버튼으로 세는 것(LR-D13 · 보강 ②). */
function isGroupButton(k: SceneNode): boolean {
  return isButtonLike(k) || isTextButtonLike(k) || isButtonInstance(k) || isBgButtonLike(k) || isIconButtonShape(k);
}

/** 보강 ① 묶음 틀 — 한 줄 또는 한 열, 이웃 간격 모두 0–16 · 가장 큰 − 가장 작은 ≤ 2. */
function evenRowOrColumn(node: SceneNode, items: readonly SceneNode[]): boolean {
  const boxes = items.map((k) => ({ x: xOf(k), y: yOf(k), d: dims(k) }));
  if (boxes.some((b) => !b.d)) return false;
  const evenGaps = (gaps: number[]): boolean =>
    gaps.every((g) => g >= 0 && g <= 16) && Math.max(...gaps) - Math.min(...gaps) <= 2;
  if (sideBySide(node, items)) {
    const s = [...boxes].sort((a, b) => a.x - b.x);
    return evenGaps(s.slice(1).map((b, i) => b.x - (s[i].x + (s[i].d as { w: number }).w)));
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (Math.max(a.x, b.x) >= Math.min(a.x + (a.d as { w: number }).w, b.x + (b.d as { w: number }).w)) return false;
    }
  const s = [...boxes].sort((a, b) => a.y - b.y);
  return evenGaps(s.slice(1).map((b, i) => b.y - (s[i].y + (s[i].d as { h: number }).h)));
}

/* ---------- 탐색 역할(ia-v4 §4.4 "탐색 역할" LR-D30–LR-D37 · B.85) — Layer Renamer에서만 ---------- */
/** 탐색 역할 넷(LR-D30) — 판정 순서 Pagination → IconGroup → Links → Menu(LR-D31–LR-D34). */
const NAV_ROLES: ReadonlySet<string> = new Set(['pagination', 'icon-group', 'links', 'menu', 'segmented-control', 'stepper']); // + 탐색 역할 2(LR-D38)
/** 탐색 부품 셋(LR-D35) — 어휘에 넣지 않는다(폼 부품처럼). */
const NAV_PARTS: ReadonlySet<string> = new Set(['ellipsis', 'prev', 'next', 'segment', 'step', 'connector']); // + 탐색 역할 2 부품(LR-D38)
/** 구조 탐색 역할(LR-D31–LR-D33 — 1–3번) — 안쪽 부품 규칙과 `recurse` 예외(LR-D35)가 읽는다. 판정마다 넣고 지운다. */
const STRUCT_NAV = new WeakSet<SceneNode>();
/** 구조 헤더 Nav(LR-D54) — `STRUCT_NAV`에도 넣는다. ②′는 헤더 메뉴 항목(높이 80)으로 본다. */
const STRUCT_HEADER_NAV = new WeakSet<SceneNode>();
/** 사이드바 Nav 안에서 Item이 덮는 판정 역할(LR-D41 ②). */
const SIDE_ITEM_FROM: ReadonlySet<string> = new Set(['button', 'item', 'row', 'container', 'wrapper', 'stack-x', 'stack-y']);
/** 메뉴 판정에서 빼는 판정 역할(LR-D34 — 랜드마크 · 단추 · 떠 있는 판). */
const MENU_EXCLUDED = new Set(['header', 'footer', 'main', 'aside', 'nav', 'hero', 'button', 'chip', 'toast', 'modal', 'overlay']);

const NUM_TEXT = /^\d{1,4}$/;
const ELLIPSIS_TEXTS = new Set(['…', '...', '..', '⋯', '···']);
const ARROW_TEXTS = new Set(['<', '>', '‹', '›', '«', '»', '<<', '>>', '←', '→']);
const ARROW_WORDS = new Set(['prev', 'previous', 'next', ko('C774 C804'), ko('B2E4 C74C')]); // … 이전 · 다음
const SEP_TEXTS = new Set(['·', '•', '|']);

/** 글자 내용(앞뒤 공백 뗌) — 글자가 아니면 null. */
function trimmedChars(n: SceneNode): string | null {
  if (n.type !== 'TEXT') return null;
  const c = (n as unknown as { characters?: unknown }).characters;
  return typeof c === 'string' ? c.trim() : null;
}
const isNumText = (n: SceneNode): boolean => NUM_TEXT.test(trimmedChars(n) ?? '');
const isEllipsisText = (n: SceneNode): boolean => ELLIPSIS_TEXTS.has(trimmedChars(n) ?? '');
const isArrowText = (n: SceneNode): boolean => {
  const c = trimmedChars(n);
  return c !== null && (ARROW_TEXTS.has(c) || ARROW_WORDS.has(c.toLowerCase()));
};
const isSepText = (n: SceneNode): boolean => SEP_TEXTS.has(trimmedChars(n) ?? '');

/** 두 변 max 이하. */
function within(n: SceneNode, max: number): boolean {
  const d = dims(n);
  return !!d && d.w <= max && d.h <= max;
}

/** 한 열 — 세로 오토레이아웃, 또는 오토레이아웃이 아닐 때 자식끼리 가로 범위가 모두 겹침(LR-D13 보강 ①과 같음). */
function inColumn(node: SceneNode, items: readonly SceneNode[]): boolean {
  if (layoutOf(node) === 'vertical') return true;
  if (layoutOf(node) === 'horizontal') return false;
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      const da = dims(a), db = dims(b);
      if (!da || !db) return false;
      if (Math.max(xOf(a), xOf(b)) >= Math.min(xOf(a) + da.w, xOf(b) + db.w)) return false;
    }
  return true;
}

/** 칸(LR-D31 모양) — FRAME · GROUP, 높이 48 이하, 칸 배경(0–1)을 빼면 글자 정확히 1 + 두 변 24 이하 아이콘 같은 것. */
function navCell(n: SceneNode): 'num' | 'ellipsis' | 'arrow' | null {
  if ((n.type !== 'FRAME' && n.type !== 'GROUP') || !within(n, Infinity) || (dims(n) as { h: number }).h > 48) return null;
  const bg = cellBackgroundOf(n);
  const rest = n.children.filter((k) => isVisible(k) && k !== bg);
  const texts = rest.filter((k) => k.type === 'TEXT');
  if (texts.length !== 1) return null;
  const others = rest.filter((k) => k !== texts[0]);
  if (!others.every((k) => isLrIconish(k, 24) && within(k, 24))) return null;
  const t = texts[0];
  if (isNumText(t)) return others.length ? null : 'num';
  if (isEllipsisText(t)) return others.length ? null : 'ellipsis';
  if (isArrowText(t)) return 'arrow';
  return null;
}

/** 화살 단위 — ⓐ 아이콘 같은 것(32) ⓑ 아이콘 버튼 모양 · 칸 배경 + 아이콘 하나 ⓒ 화살 글자 · 화살 칸. */
function isArrowUnit(n: SceneNode): boolean {
  if (isLrIconish(n, 32)) return true;
  if (isIconButtonShape(n)) return true;
  if ((n.type === 'FRAME' || n.type === 'GROUP') && (dims(n)?.h ?? Infinity) <= 48) {
    const bg = cellBackgroundOf(n);
    const rest = n.children.filter((k) => isVisible(k) && k !== bg);
    if (rest.length === 1 && isLrIconish(rest[0])) return true;
  }
  return isArrowText(n) || navCell(n) === 'arrow';
}

type PageUnit = { kind: 'page'; n: number } | { kind: 'ellipsis' } | { kind: 'arrow' };

/** 페이지 · 줄임 · 화살 단위 가르기(아니면 null). */
function pageUnitOf(k: SceneNode): PageUnit | null {
  const cell = navCell(k);
  if (isNumText(k) || cell === 'num') {
    const t = k.type === 'TEXT' ? k : (k as FrameNode).children.find((c) => c.type === 'TEXT' && isVisible(c));
    return { kind: 'page', n: parseInt(trimmedChars(t as SceneNode) ?? '', 10) };
  }
  if (isEllipsisText(k) || cell === 'ellipsis') return { kind: 'ellipsis' };
  if (isArrowUnit(k)) return { kind: 'arrow' };
  return null;
}

/** Pagination(LR-D31) — 한 줄 3–15개가 모두 페이지 · 줄임 · 화살 단위, 수가 커지고, 둘째 신호(화살 · 줄임 · 힌트). */
function isPaginationLike(node: SceneNode, hinted: string | null): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const d = dims(node);
  if (!d || d.h > 64) return false;
  const shown = node.children.filter(isVisible);
  if (shown.length < 3 || shown.length > 15 || !sideBySide(node, shown)) return false;
  const units = sortLayerChildren(shown, node).map(pageUnitOf);
  if (units.some((u) => u === null)) return false;
  const us = units as PageUnit[];
  const pages = us.map((u, i) => (u.kind === 'page' ? i : -1)).filter((i) => i >= 0);
  if (pages.length < 2) return false;
  const first = pages[0], last = pages[pages.length - 1];
  let before = 0, after = 0, ellipses = 0;
  for (let i = 0; i < us.length; i++) {
    if (us[i].kind === 'ellipsis') ellipses++;
    if (us[i].kind !== 'arrow') continue;
    if (i < first) before++;
    else if (i > last) after++;
    else return false; // 페이지 사이 화살
  }
  if (before > 2 || after > 2) return false;
  for (let j = 1; j < pages.length; j++) {
    const a = (us[pages[j - 1]] as { n: number }).n, b = (us[pages[j]] as { n: number }).n;
    const gap = us.slice(pages[j - 1] + 1, pages[j]).some((u) => u.kind === 'ellipsis');
    if (gap ? !(b > a) : b !== a + 1) return false;
  }
  return before + after > 0 || ellipses > 0 || hinted === 'pagination';
}

/** 아이콘 단위(LR-D33) — LR 아이콘 프레임, 또는 두 변 48 이하 인스턴스(맨 벡터는 아님). */
const isIconUnit = (k: SceneNode): boolean => isLrIconFrame(k) || (k.type === 'INSTANCE' && within(k, 48));

/** IconGroup(LR-D32) — 아이콘 단위 2–8개, 한 줄 · 한 열, 같은 크기(비 1.25) · 고른 간격(4–48 · 차 2 이하). */
function isIconGroupLike(node: SceneNode, role: string): boolean {
  if (role === 'button' || role === 'chip' || role === 'tab') return false;
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const shown = node.children.filter(isVisible);
  if (shown.length < 2 || shown.length > 8 || !shown.every(isIconUnit)) return false;
  const row = sideBySide(node, shown);
  if (!row && !inColumn(node, shown)) return false;
  const ds = shown.map((k) => dims(k));
  if (ds.some((x) => !x || x.w < 12 || x.h < 12)) return false;
  if (!ratioWithin(ds.map((x) => Math.max((x as { w: number }).w, (x as { h: number }).h)), 1.25)) return false;
  const boxes = shown.map((k, i) => ({ s: row ? xOf(k) : yOf(k), len: row ? (ds[i] as { w: number }).w : (ds[i] as { h: number }).h })).sort((a, b) => a.s - b.s);
  const gaps = boxes.slice(1).map((b, i) => b.s - (boxes[i].s + boxes[i].len));
  if (!gaps.every((g) => g >= 4 && g <= 48) || Math.max(...gaps) - Math.min(...gaps) > 2) return false;
  if (shown.length <= 4 && shown.some(isIconButtonShape)) return false; // ButtonGroup에 양보
  if (shown.length <= 4 && cornerRadiusOf(node) > 0 && (hasVisibleFill(node) || hasVisibleStroke(node))) return false; // 채운 둥근 틀에 아이콘 2–4 — 단추(지금 판정 그대로)
  return true;
}

/** 링크 단위의 글자 — ⓐ 글자 자신 ⓑ 크롬 없는 묶음의 글자 하나(+ 24 이하 아이콘 하나). 아니면 null. */
function linkTextOf(k: SceneNode): SceneNode | null {
  if (k.type === 'TEXT') {
    return isShort(k) && !isNumText(k) && !isArrowText(k) && !isSepText(k) ? k : null;
  }
  if (k.type !== 'FRAME' && k.type !== 'GROUP') return null;
  if (hasVisibleFill(k) || hasVisibleStroke(k) || isButtonLike(k) || isChipLike(k)) return null;
  const kids = k.children.filter(isVisible);
  const texts = kids.filter(isShort);
  if (texts.length !== 1 || kids.length > 2) return null;
  const other = kids.find((c) => c !== texts[0]);
  if (other && !(isLrIconish(other, 24) && within(other, 24))) return null;
  return texts[0];
}

/** 구분(LR-D33) — 구분 글자, 또는 세로 밑줄 후보(긴 변 24 이하). */
function isLinkSeparator(k: SceneNode): boolean {
  if (isSepText(k)) return true;
  if (!isUnderlineStrip(k)) return false;
  const d = stripDims(k);
  return !!d && d.h > d.w && d.h <= 24;
}

/** Links(LR-D33) — 한 줄의 링크 단위 2–8 + 구분, 둘째 신호(구분마다 · 모두 밑줄 · 푸터 3개 이상 · 힌트). */
function isLinksLike(node: SceneNode, role: string, ctxScope: string | null, hinted: string | null): boolean {
  if (role === 'nav' || inNavContext(ctxScope, hinted)) return false;
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const d = dims(node);
  if (!d || d.h > 48) return false;
  const shown = node.children.filter(isVisible);
  if (shown.length < 2 || !sideBySide(node, shown)) return false;
  const seq = sortLayerChildren(shown, node);
  const texts: SceneNode[] = [];
  let seps = 0;
  for (let i = 0; i < seq.length; i++) {
    const k = seq[i];
    if (isLinkSeparator(k)) {
      if (i === 0 || i === seq.length - 1 || isLinkSeparator(seq[i - 1])) return false;
      seps++;
      continue;
    }
    const t = linkTextOf(k);
    if (!t) return false;
    texts.push(t);
  }
  if (texts.length < 2 || texts.length > 8) return false;
  if (seps === texts.length - 1) return true; // ⓐ
  if (texts.every((t) => (t as unknown as { textDecoration?: unknown }).textDecoration === 'UNDERLINE')) return true; // ⓑ
  if (ctxScope === 'footer' && texts.length >= 3) return true; // ⓒ
  return hinted === 'links'; // ⓓ
}

/** Menu(LR-D34) — 이름 힌트 `menu` + 한 열 2개 이상, 랜드마크 · 단추 · 떠 있는 판 아님. */
function isMenuLike(node: SceneNode, role: string, hinted: string | null): boolean {
  if (hinted !== 'menu' || MENU_EXCLUDED.has(role) || !('children' in node)) return false;
  const shown = node.children.filter(isVisible);
  return shown.length >= 2 && inColumn(node, shown);
}

/** 탐색 역할 판정(LR-D31–LR-D34 · LR-D40) — Pagination · Stepper · IconGroup · Links는 구조 탐색 역할로 표시(판정마다 넣고 지움). */
function markNav(n: SceneNode, role: string, ctxScope: string | null, hinted: string | null, withMenu = true): string | null {
  const r = isPaginationLike(n, hinted) ? 'pagination'
    : isStepperLike(n, hinted) ? 'stepper' // LR-D40 — Pagination 바로 다음(LR-D43)
    : isIconGroupLike(n, role) ? 'icon-group'
    : isLinksLike(n, role, ctxScope, hinted) ? 'links'
    : null;
  if (r) {
    STRUCT_NAV.add(n);
    return r;
  }
  STRUCT_NAV.delete(n);
  return withMenu && isMenuLike(n, role, hinted) ? 'menu' : null;
}

/** 안쪽 부품(LR-D35) — 부모가 구조 Pagination · 구조 Links일 때. 아니면 null(지금 판정). */
function navPartRole(n: SceneNode, parentRole: string, parentNode: SceneNode): string | null {
  if (n.type === 'TEXT' || !isVisible(n)) return null;
  if (parentRole === 'links') return (n.type === 'FRAME' || n.type === 'GROUP') && linkTextOf(n) ? 'item' : null;
  const cell = navCell(n);
  if (cell === 'num') return 'item';
  if (cell === 'ellipsis') return 'ellipsis';
  if (!isArrowUnit(n)) return null;
  const seq = sortLayerChildren((parentNode as FrameNode).children.filter(isVisible), parentNode);
  const i = seq.indexOf(n);
  const firstPage = seq.findIndex((k) => pageUnitOf(k)?.kind === 'page');
  return i >= 0 && firstPage >= 0 && i < firstPage ? 'prev' : 'next';
}

/** 메뉴 항목(LR-D35) — 부모 역할 `menu`의 보이는 FRAME · GROUP(자식 1개 이상), 아이콘 · 구분선 · 폼 · 탐색 역할이 아님. */
function isMenuItem(n: SceneNode, role: string): boolean {
  if ((n.type !== 'FRAME' && n.type !== 'GROUP') || !isVisible(n) || !n.children.some(isVisible)) return false;
  return role !== 'icon' && role !== 'divider' && !FORM_ROLES.has(role) && !NAV_ROLES.has(role);
}

/* ---------- 탐색 역할 2(ia-v4 §4.4 "탐색 역할 2" LR-D38–LR-D44 · B.86) — Layer Renamer에서만 ---------- */

/** SegmentedControl(LR-D39) — 탭 묶음이 밑줄(ⓐ) 아닌 갈래로 섰고, 트랙 · 고른 칸 2–5개 · 사람이 지은 `tabs` 힌트 아님. */
function isSegmented(node: SceneNode, kind: TabsKind, hinted: string | null, rootPrefix: string | null): boolean {
  if (kind === 'underline' || !('children' in node)) return false;
  if (hinted === 'tabs' && !(readPluginKey(node, ROLE_KEY) === 'tabs' && namedByPlugin(node.name, 'tabs', rootPrefix))) return false;
  if (hinted === 'segmented-control') return true; // 트랙 · 칸 수 · 폭 조건을 보지 않음
  if (!(cornerRadiusOf(node) > 0) || (!hasVisibleFill(node) && !hasVisibleStroke(node))) return false; // 트랙
  const shown = node.children.filter(isVisible);
  const cells = kind === 'flat' ? shown.filter((k) => k.type === 'TEXT') : shown.filter((k) => !isUnderlineStrip(k));
  if (cells.length < 2 || cells.length > 5) return false;
  return ratioWithin(cells.map((c) => dims(c)?.w ?? 0), 1.25);
}

/** Tabs 자리(LR-D11 → LR-D39) — 탭 묶음이면 SegmentedControl(구조 표시) 또는 tabs, 아니면 null. */
function markTabs(node: SceneNode, ctxScope: string | null, hinted: string | null, rootPrefix: string | null): 'segmented-control' | 'tabs' | null {
  const kind = tabsKind(node, ctxScope, hinted);
  if (!kind) return null;
  if (isSegmented(node, kind, hinted, rootPrefix)) {
    STRUCT_NAV.add(node);
    return 'segmented-control';
  }
  STRUCT_NAV.delete(node);
  return 'tabs';
}

/** 단계 표지(LR-D40) — FRAME · GROUP 16–48 · 비 1.25 이하, 칸 배경을 빼면 숫자 글자 하나(그 수) 또는 아이콘 같은 것 하나(0). */
function stepMarker(n: SceneNode): number | null {
  if (n.type !== 'FRAME' && n.type !== 'GROUP') return null;
  const d = dims(n);
  if (!d || d.w < 16 || d.h < 16 || d.w > 48 || d.h > 48 || Math.max(d.w, d.h) / Math.min(d.w, d.h) > 1.25) return null;
  const bg = cellBackgroundOf(n);
  const rest = n.children.filter((k) => isVisible(k) && k !== bg);
  if (rest.length !== 1) return null;
  if (isNumText(rest[0])) return parseInt(trimmedChars(rest[0]) ?? '', 10);
  return isLrIconish(rest[0], 24) ? 0 : null;
}

/** 단계 묶음(LR-D40) — FRAME · GROUP 높이 96 이하, 단계 표지 정확히 1 + 짧은 한 줄 글자 1–2뿐. 표지의 수(아이콘 0), 아니면 null. */
function stepGroup(n: SceneNode): number | null {
  if (n.type !== 'FRAME' && n.type !== 'GROUP') return null;
  const d = dims(n);
  if (!d || d.h > 96) return null;
  const kids = n.children.filter(isVisible);
  const markers = kids.filter((k) => stepMarker(k) !== null);
  if (markers.length !== 1) return null;
  const rest = kids.filter((k) => k !== markers[0]);
  if (rest.length < 1 || rest.length > 2) return null;
  if (!rest.every((k) => k.type === 'TEXT' && shortOneLine(k as unknown as Parameters<typeof shortOneLine>[0]))) return null;
  return stepMarker(markers[0]);
}

/** Stepper(LR-D40) — 한 줄의 단계 단위 2–8 + 잇개, 숫자 표지 1개 이상(k번째는 k), 둘째 신호(잇개마다 · 모두 단계 묶음 · 힌트). */
function isStepperLike(node: SceneNode, hinted: string | null): boolean {
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const d = dims(node);
  if (!d || d.h > 120) return false;
  const shown = node.children.filter(isVisible);
  if (shown.length < 2 || !sideBySide(node, shown)) return false;
  const seq = sortLayerChildren(shown, node);
  let units = 0, numeric = 0, groups = 0, connectors = 0;
  for (let i = 0; i < seq.length; i++) {
    const k = seq[i];
    const m = stepMarker(k);
    const g = m === null ? stepGroup(k) : null;
    if (m !== null || g !== null) {
      units++;
      const n = (m ?? g) as number;
      if (g !== null) groups++;
      if (n > 0) {
        if (n !== units) return false; // k번째 숫자 표지는 k
        numeric++;
      }
      continue;
    }
    if (!isHorizontalStrip(k)) return false;
    if (i === 0 || i === seq.length - 1 || isHorizontalStrip(seq[i - 1])) return false; // 맨 앞 · 맨 뒤 · 이웃 잇개 없음
    connectors++;
  }
  if (units < 2 || units > 8 || numeric < 1) return false;
  return connectors === units - 1 || groups === units || hinted === 'stepper';
}

/** Stepper 안쪽 부품(LR-D40) — 단계 단위 → step, 잇개 → connector. 아니면 null(지금 판정). */
function stepPartRole(n: SceneNode): string | null {
  if (!isVisible(n)) return null;
  if (stepMarker(n) !== null || stepGroup(n) !== null) return 'step';
  return isHorizontalStrip(n) ? 'connector' : null;
}

/** 구조 사이드바 Logo · Nav · Profile(LR-D41)인가 — 덮어쓰기 1 · 2 · 3 · SubCommon을 건너뛴다(LR-D38). */
function isSideStruct(n: SceneNode, role: string): boolean {
  return (role === 'logo' || role === 'nav' || role === 'profile') && STRUCT_NAV.has(n);
}

/** 실제 부모 기준 y · 높이 — GROUP 부모는 부모 y를 뺀다(`boxIn`과 같은 방식). */
function boxYIn(node: SceneNode, pos: Pos): { y: number; h: number } | null {
  const y = (node as { y?: unknown }).y;
  const h = (node as { height?: unknown }).height;
  if (typeof y !== 'number' || typeof h !== 'number') return null;
  let oy = 0;
  if (pos.parentNode && pos.parentNode.type === 'GROUP') {
    const py = (pos.parentNode as { y?: unknown }).y;
    if (typeof py !== 'number') return null;
    oy = py;
  }
  return { y: y - oy, h };
}

/** 보이는 형제 가운데 맨 위(edge 'top') · 맨 아래(edge 'bottom')인가(1 이내 같음은 그 자리로 친다). */
function atEdge(node: SceneNode, pos: Pos, edge: 'top' | 'bottom'): boolean {
  const me = boxYIn(node, pos);
  if (!me) return false;
  for (const s of pos.siblings) {
    if (s === node || !isVisible(s)) continue;
    if (pos.parentNode && isCellBackground(s, pos.parentNode)) continue; // LR-D48 — 부모를 덮는 배경은 자리 비교에서 뺌
    const b = boxYIn(s, pos);
    if (!b) return false;
    if (edge === 'top' ? b.y < me.y - 1 : b.y + b.h > me.y + me.h + 1) return false;
  }
  return true;
}

/** 마크 자손 — 아이콘 같은 것 · 벡터 계열 · 사진 채움이 하나 이상. */
function hasMark(node: SceneNode): boolean {
  const walk = (x: SceneNode): boolean => {
    if (!isVisible(x)) return false;
    if (isLrIconish(x) || VECTOR_TYPES.has(x.type) || hasImageFill(x)) return true;
    return 'children' in x && x.children.some(walk);
  };
  return 'children' in node && node.children.some(walk);
}

/** 판정 역할이 채움 · 선 버튼 · 폼 · 탐색 역할이면 사이드바 안 셋이 덮지 않는다. */
function sideBlocked(node: SceneNode, role: string): boolean {
  return (role === 'button' && isButtonLike(node)) || FORM_ROLES.has(role) || NAV_ROLES.has(role);
}

/** Sidebar 안 Logo(LR-D41 ①). */
function isSideLogo(node: SceneNode, role: string, pos: Pos): boolean {
  if (role === 'chip' || sideBlocked(node, role) || isAvatarSpot(node)) return false; // LR-D52 사진은 Logo 아님
  const d = dims(node);
  const pw = parentWidth(pos);
  if (!d || d.h > 80 || pw == null || d.w > pw || pos.parentLayout === 'horizontal') return false;
  if (!atEdge(node, pos, 'top')) return false;
  const texts = countVisibleTexts(node, 2);
  if (texts >= 2 || !hasMark(node)) return false;
  return texts === 1 || (d.w >= 28 && d.h >= 28); // 마크만이면 28 이상(햄버거 · 접기 아이콘 제외)
}

/** 점(LR-D50) — 보이는 채움이 있는 자식 없는 ELLIPSE · RECTANGLE, 두 변 8 이하(하위 메뉴 글머리표). */
function isBulletDot(n: SceneNode): boolean {
  if (n.type !== 'ELLIPSE' && n.type !== 'RECTANGLE') return false;
  const d = dims(n);
  return !!d && d.w <= 8 && d.h <= 8 && hasVisibleFill(n);
}

/** 메뉴 항목 단위 ⓑ(LR-D41 ②) — FRAME · GROUP 높이 56 이하, 짧은 한 줄 글자 1 + 아이콘 · 점 0–2 + 칸 배경 0–1 + 배지 0–1. 감싸개(자식 FRAME · GROUP 하나)는 2겹까지 안을 본다(LR-D49). */
function isSideMenuRow(n: SceneNode, wraps = 2, maxH = 56): boolean {
  if (n.type !== 'FRAME' && n.type !== 'GROUP') return false;
  const d = dims(n);
  if (!d || d.h > maxH) return false;
  const bg = cellBackgroundOf(n);
  const rest = n.children.filter((k) => isVisible(k) && k !== bg);
  if (rest.length === 1 && (rest[0].type === 'FRAME' || rest[0].type === 'GROUP') && wraps > 0) return isSideMenuRow(rest[0], wraps - 1, maxH);
  const texts = rest.filter((k) => k.type === 'TEXT');
  if (texts.length !== 1 || !shortOneLine(texts[0] as unknown as Parameters<typeof shortOneLine>[0])) return false;
  const others = rest.filter((k) => k !== texts[0]);
  const icons = others.filter((k) => isIconish(k) || isBulletDot(k));
  const badges = others.filter((k) => !icons.includes(k) && isBadgeLike(k));
  return icons.length <= 2 && badges.length <= 1 && icons.length + badges.length === others.length;
}

/** 메뉴 항목 단위 ⓒ 펼친 항목(LR-D50) — 맨 위 머리 줄 ⓑ + 그 아래 한 열 하위 항목 ⓑ 2–20(감싸개 1겹). 높이 조건 없음. */
function isSideMenuExpanded(n: SceneNode): boolean {
  if (n.type !== 'FRAME' && n.type !== 'GROUP') return false;
  const bg = cellBackgroundOf(n);
  const rest = n.children.filter((k) => isVisible(k) && k !== bg);
  if (rest.length < 2) return false;
  const ys = rest.map((k) => (k as { y?: unknown }).y);
  if (ys.some((y) => typeof y !== 'number')) return false;
  const top = Math.min(...(ys as number[]));
  const heads = rest.filter((_, i) => (ys[i] as number) <= top + 1);
  if (heads.length !== 1 || !isSideMenuRow(heads[0])) return false;
  const head = heads[0];
  const hd = dims(head);
  if (!hd) return false;
  const headBottom = top + hd.h;
  let host: SceneNode = n;
  let subs = rest.filter((k) => k !== head);
  if (subs.length === 1 && (subs[0].type === 'FRAME' || subs[0].type === 'GROUP')) {
    if (((subs[0] as { y: number }).y) < headBottom - 1) return false;
    host = subs[0];
    subs = subs[0].children.filter(isVisible);
  } else if (subs.some((k) => (k as { y: number }).y < headBottom - 1)) return false;
  if (subs.length < 2 || subs.length > 20 || !inColumn(host, subs)) return false;
  return subs.every((k) => isSideMenuRow(k));
}

/** 메뉴 항목 단위 ⓑ · ⓒ(LR-D41 ② · LR-D50). */
function isSideMenuItem(n: SceneNode): boolean {
  return isSideMenuRow(n) || isSideMenuExpanded(n);
}

/** Sidebar 안 Nav(LR-D41 ②) — 한 열 3–20개가 메뉴 항목 단위 · 가로 구분뿐, 단위 ⓑ 2개 이상. */
function isSideNav(node: SceneNode, role: string): boolean {
  if (sideBlocked(node, role) || !('children' in node)) return false;
  const shown = node.children.filter(isVisible);
  if (shown.length < 3 || shown.length > 20 || !inColumn(node, shown)) return false;
  let items = 0;
  for (const k of shown) {
    if (isSideMenuItem(k)) items++;
    else if (!(k.type === 'TEXT' && shortOneLine(k as unknown as Parameters<typeof shortOneLine>[0])) && !isHorizontalStrip(k)) return false;
  }
  return items >= 2;
}

/* ---------- 표 칸 안 아바타(ia-v4 §4.4 "표 칸 안 아바타" LR-D62) ---------- */
/** 아바타 묶음 표시(ⓐ — 아바타 하나를 이루는 묶음, 칸 · 표 밖 공통) — 이번 판정으로만. 안으로 내려가 부품을 짓는다. 아바타 줄 역할 `avatar-group`과 다름. */
const AVATAR_UNIT = new WeakSet<SceneNode>();
/** 그림 자리 표시(B.93 AV-D13) — 그림 자리가 된 사진 프레임. 안은 ②″ 아바타 갈래 · LR-D66을 보지 않고 사진 잎은 Image. 이번 판정으로만. */
const AVATAR_PIC = new WeakSet<SceneNode>();
/** 감싸개 표시(B.93 LR-D66) — 같은 크기 감싸개 › 아바타의 바깥. 안쪽 C는 아바타 갈래를 보지 않는다. 이번 판정으로만. */
const AVATAR_WRAP = new WeakSet<SceneNode>();

/** 사진 잎 — RECTANGLE · ELLIPSE, 또는 보이는 자식이 없는 FRAME + 자기 채움에 보이는 사진 채움. */
function isPhotoLeaf(n: SceneNode): boolean {
  if (n.type === 'RECTANGLE' || n.type === 'ELLIPSE') return hasImageFill(n);
  return n.type === 'FRAME' && !n.children.some(isVisible) && hasImageFill(n);
}

/** 사진 프레임(B.93 AV-D13) — FRAME, 자기 사진 채움 없음, 보이는 자식이 사진 채움 RECTANGLE · ELLIPSE 하나뿐이고 가로 · 세로가 각각 95% 이상(크기만 — 위치 · 잘라내기는 보지 않음). */
function isPhotoFrame(n: SceneNode): boolean {
  if (n.type !== 'FRAME' || hasImageFill(n)) return false;
  const kids = n.children.filter(isVisible);
  if (kids.length !== 1) return false;
  const k = kids[0];
  return (k.type === 'RECTANGLE' || k.type === 'ELLIPSE') && hasImageFill(k) && coversAtLeast(k, n, 0.95);
}

/** 사진(B.93) — 사진 잎 또는 사진 프레임. */
const isPhoto = (n: SceneNode): boolean => isPhotoLeaf(n) || isPhotoFrame(n);

/** 그림 — 아이콘 프레임이고 보이는 그림 조각(벡터 계열, LINE 제외) 6개 이상 · 조각의 보이는 단색 채움 색 3가지 이상. */
function isIllustration(n: SceneNode): boolean {
  if ((n.type !== 'FRAME' && n.type !== 'GROUP') || !isIconFrameNode(n)) return false;
  let pieces = 0;
  const colors = new Set<string>();
  const walk = (x: SceneNode): void => {
    for (const c of (x as { children: readonly SceneNode[] }).children) {
      if (!isVisible(c)) continue;
      if (ICONISH_VECTORS.has(c.type)) {
        pieces++;
        const fills = (c as { fills?: unknown }).fills;
        if (Array.isArray(fills)) {
          for (const f of fills as { type?: string; visible?: boolean; color?: { r: number; g: number; b: number } }[]) {
            if (f.type === 'SOLID' && f.visible !== false && f.color) colors.add([f.color.r, f.color.g, f.color.b].map((v) => Math.round(v * 255)).join(','));
          }
        }
      } else if ('children' in c) walk(c); // BOOLEAN_OPERATION 안쪽은 세지 않음(위에서 조각 하나)
    }
  };
  walk(n);
  return pieces >= 6 && colors.size >= 3;
}

/** 정사각 자리 — 두 변 24–64 · 긴 변 ÷ 짧은 변 1.1 이하. */
function isSquareSpot(n: SceneNode): boolean {
  const d = dims(n);
  return !!d && d.w >= 24 && d.h >= 24 && d.w <= 64 && d.h <= 64 && Math.max(d.w, d.h) / Math.min(d.w, d.h) <= 1.1;
}

/** 크기 비율 — 자식 두 변이 각각 노드의 ratio 이상. */
function coversAtLeast(k: SceneNode, n: SceneNode, ratio: number): boolean {
  const a = dims(k);
  const b = dims(n);
  return !!a && !!b && a.w >= b.w * ratio && a.h >= b.h * ratio;
}

interface AvatarParts { pic: SceneNode | null; back: SceneNode | null; ini: SceneNode | null; dot: SceneNode | null; count: number }

/** 이니셜(B.92 AV-D6) — 글자, 또는 보이는 자식이 글자 하나뿐인 감싸개. 앞뒤 공백을 떼고 NFC로 맞춘 것이 문자 1–2개. */
function isInitials(k: SceneNode): boolean {
  let t: SceneNode = k;
  if (k.type === 'FRAME' || k.type === 'GROUP') {
    if (hasImageFill(k)) return false;
    const vs = k.children.filter(isVisible);
    if (vs.length !== 1) return false;
    t = vs[0];
  }
  if (t.type !== 'TEXT') return false;
  const str = (t.characters ?? '').trim().normalize('NFC');
  return /^\p{L}{1,2}$/u.test(str);
}

/** 상태 점 모양 (가) — 자식 없는 원 · 사각형, 또는 보이는 자식 없는 FRAME. 보이는 채움 · 사진 채움 없음. */
function isDotShape(k: SceneNode): boolean {
  const shape = k.type === 'RECTANGLE' || k.type === 'ELLIPSE' || (k.type === 'FRAME' && !k.children.some(isVisible));
  return shape && hasVisibleFill(k) && !hasImageFill(k);
}

/** 가로 · 세로가 각각 n의 ratio 이하(0×0 포함). */
function withinRatio(k: SceneNode, n: SceneNode, ratio: number): boolean {
  const a = dims(k);
  const b = dims(n);
  return !!a && !!b && a.w <= b.w * ratio && a.h <= b.h * ratio;
}

/** ⓐ 넓힌 아바타 묶음(B.92 AV-D6) — 아니면 null. 그림 자리는 사진(사진 잎 · 사진 프레임 — B.93), illo면 그림도(칸 · ②′ 부품 판정 — 표 밖 묶음 판정은 사진 · 이니셜만, AV-D15 · AV-D17). */
function avatarParts(n: SceneNode, illo: boolean): AvatarParts | null {
  if ((n.type !== 'FRAME' && n.type !== 'GROUP') || hasImageFill(n)) return null;
  const kids = n.children.filter(isVisible);
  if (kids.length < 1 || kids.length > 4) return null;
  const isPic = (k: SceneNode): boolean => (isPhoto(k) || (illo && isIllustration(k))) && coversAtLeast(k, n, 0.5);
  const isBack = (k: SceneNode): boolean =>
    (k.type === 'RECTANGLE' || k.type === 'ELLIPSE') && hasVisibleFill(k) && !hasImageFill(k) && coversAtLeast(k, n, 0.95);
  // (나) 점 묶음 — 자식(숨긴 것 포함)이 모두 (가) 모양. 꺼 둔 온라인 표시(`Active`)도.
  const isDot = (k: SceneNode): boolean => {
    if (isDotShape(k)) return withinRatio(k, n, 0.4);
    if (k.type !== 'FRAME' && k.type !== 'GROUP') return false;
    return k.children.length > 0 && k.children.every((c) => isDotShape(c) && withinRatio(c, n, 0.4)) && withinRatio(k, n, 0.4);
  };
  const out: AvatarParts = { pic: null, back: null, ini: null, dot: null, count: kids.length };
  for (const k of kids) {
    const slot = isPic(k) ? 'pic' : isBack(k) ? 'back' : isInitials(k) ? 'ini' : isDot(k) ? 'dot' : null;
    if (!slot || out[slot]) return null; // 어느 갈래에도 들지 않거나 한 갈래가 둘
    out[slot] = k;
  }
  if (!out.pic && !out.ini) return null; // 그림 자리나 이니셜이 있어야
  // 자식 하나는 사진만(사진 잎 · 사진 프레임) — 그림 하나를 담은 프레임(Widget 7 `boy-22` › Group)은 ⓑ 그림 하나다.
  if (kids.length === 1 && !(out.pic && isPhoto(out.pic))) return null;
  return out;
}

/** 칸 아바타(LR-D62) — 정사각 자리이고 ⓐ 아바타 묶음 · ⓑ 그림 하나 · ⓒ 사진 하나. ⓐ면 묶음 표시를 남긴다. */
function markCellAvatar(n: SceneNode): boolean {
  if (!isSquareSpot(n)) return false;
  if (avatarParts(n, true)) {
    AVATAR_UNIT.add(n);
    return true;
  }
  return isIllustration(n) || isPhotoLeaf(n);
}

/** 둥글다(LR-D63) — 원, 또는 모서리 반경이 짧은 변의 절반 − 1 이상. GROUP은 모서리가 없어 아님. */
function isRound(n: SceneNode): boolean {
  if (n.type === 'ELLIPSE') return true;
  if (n.type === 'GROUP') return false;
  const d = dims(n);
  return !!d && cornerRadiusOf(n) >= Math.min(d.w, d.h) / 2 - 1;
}

/** LR-D63 덮는 역할 — 구조 폴백과 그림 · 미디어 계열. */
const AVATAR_FROM: ReadonlySet<string> = new Set(['container', 'wrapper', 'stack-x', 'stack-y', 'row', 'figure', 'media', 'image', 'thumbnail', 'icon', 'avatar', 'item']);
/** LR-D63을 보지 않는 부모 역할 — 구조 표 줄 · 구조 열(②′가 Cell N · HeaderCell을 줌). */
const AVATAR_SKIP_PARENT: ReadonlySet<string> = new Set(['header-row', 'table-row', 'table-column']);

/** ⓓ(AV-D12) 둥근 뒤판 곁 그림을 보는 부모 판정 역할 — 구조 폴백 · item · row · list · card · article. 버튼 · 로고 · 랜드마크 · profile 안은 아님. */
const AVATAR_BACK_PARENT: ReadonlySet<string> = new Set(['container', 'wrapper', 'stack-x', 'stack-y', 'item', 'row', 'list', 'card', 'article']);

/** ⓓ(AV-D12) 둥근 뒤판 — 자식 없는 RECTANGLE · ELLIPSE, 보이는 채움 · 사진 채움 없음, 정사각 자리, 원 또는 모서리 반경 > 0. 그림 넓이 95% 이상을 덮고 그림이 뒤판의 50% 이상(형제끼리라 좌표 기준이 같음). */
function isRoundBackFor(k: SceneNode, pic: SceneNode): boolean {
  if (k.type !== 'RECTANGLE' && k.type !== 'ELLIPSE') return false;
  if (!hasVisibleFill(k) || hasImageFill(k) || !isSquareSpot(k)) return false;
  if (k.type === 'RECTANGLE' && !(cornerRadiusOf(k) > 0)) return false;
  const a = dims(pic);
  const b = dims(k);
  if (!a || !b) return false;
  const ix = Math.max(0, Math.min(pic.x + a.w, k.x + b.w) - Math.max(pic.x, k.x));
  const iy = Math.max(0, Math.min(pic.y + a.h, k.y + b.h) - Math.max(pic.y, k.y));
  return ix * iy >= a.w * a.h * 0.95 && coversAtLeast(pic, k, 0.5);
}

/** 표 밖 아바타(LR-D63) — 정사각 자리이고 ⓐ(사진 잎 하나뿐이면 둥글 때만 · 그림 자리는 사진 · 이니셜만) · ⓒ′ 둥근 사진 하나 · ⓓ′ 둥근 뒤판 곁 사진 잎(형제를 받았을 때만 — 표시 없음, B.93 AV-D15). ⓐ면 묶음 표시. */
function markOuterAvatar(n: SceneNode, siblings?: readonly SceneNode[]): boolean {
  if (!isAvatarShape(n)) return !!siblings && isSquareSpot(n) && isPhotoLeaf(n) && siblings.some((k) => k !== n && isVisible(k) && isRoundBackFor(k, n)); // ⓓ′ AV-D15
  if (avatarParts(n, false)) AVATAR_UNIT.add(n);
  return true;
}

/** 아바타 이름(B.93 ⓔ (다)) — 공백 · `/` · `_` · `-` · `.`와 소문자(숫자)→대문자 경계로 나눈 낱말 가운데 `avatar`(대소문자 무관)가 있거나 이름에 아바타가 든다. */
function isAvatarName(name: string): boolean {
  if (name.includes(ko('C544 BC14 D0C0'))) return true;
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[\s/_.\-]+/).some((w) => w.toLowerCase() === 'avatar');
}

/** ⓔ 큰 아바타(B.93 AV-D13 · AV-D13′) — 사진(노드 자신이 사진 잎이거나 넓힌 묶음의 그림 자리가 사진) 24–240 · 비 1.1 이하 · 노드가 사진의 1.25배 이하, 그리고 신호 (가) 24 이하 상태 점 · (나) 이니셜 · (다) 이름 힌트(사진 하나뿐이면 둥글 때만). name = 힌트로 볼 이름. 묶음이면 부품을 돌려준다. */
function bigAvatarParts(n: SceneNode, name: string): { parts: AvatarParts | null } | null {
  const parts = isPhotoLeaf(n) ? null : avatarParts(n, false);
  const pic = parts ? parts.pic : isPhotoLeaf(n) ? n : null;
  if (!pic || !isPhoto(pic)) return null;
  const pd = dims(pic);
  const nd = dims(n);
  if (!pd || !nd || pd.w < 24 || pd.h < 24 || pd.w > 240 || pd.h > 240 || Math.max(pd.w, pd.h) / Math.min(pd.w, pd.h) > 1.1) return null;
  if (nd.w > pd.w * 1.25 || nd.h > pd.h * 1.25) return null;
  const dot = parts?.dot ? dims(parts.dot) : null;
  if (dot && dot.w <= 24 && dot.h <= 24) return { parts };
  if (parts?.ini) return { parts };
  if (!isAvatarName(name)) return null;
  const single = !parts || parts.count === 1;
  return !single || isRound(n) || isRound(pic) ? { parts } : null;
}

/** ⓔ 큰 아바타 판정 — 맞으면 넓힌 묶음 표시를 남긴다. */
function markBigAvatar(n: SceneNode): boolean {
  const big = bigAvatarParts(n, n.name);
  if (!big) return false;
  if (big.parts) AVATAR_UNIT.add(n);
  return true;
}

/** LR-D66 감싸개(B.93 AV-D14) — FRAME · GROUP, 자기 사진 채움 없음, 판정 역할 구조 폴백, LR-D7 구조 낱말 이름 아님, 보이는 자식 C 하나가 95% 이상이고 C가 아바타 모양(cell이면 C의 ⓐ는 칸 기준). 맞으면 C. */
function avatarWrapChild(n: SceneNode, role: string, cell: boolean): SceneNode | null {
  if ((n.type !== 'FRAME' && n.type !== 'GROUP') || hasImageFill(n) || !STRUCT_FALLBACK_ROLES.has(role)) return null;
  if (LR_KEEP_WORDS.has(kebab(n.name))) return null; // LR-D7 구조 낱말 이름(`Header` 등)은 이름을 지켜 바깥 Avatar가 될 수 없음 — 안쪽이 그대로 Avatar
  const kids = n.children.filter(isVisible);
  if (kids.length !== 1) return null;
  const c = kids[0];
  if (!coversAtLeast(c, n, 0.95)) return null;
  const shape = cell ? isSquareSpot(c) && !!avatarParts(c, true) : isAvatarShape(c);
  if (shape || (c.type === 'ELLIPSE' && hasImageFill(c)) || bigAvatarParts(c, c.name)) return c;
  return null;
}

/** LR-D65 아바타 줄의 판정 역할 — 구조 폴백 · list · row. */
const AVATAR_ROW_FROM: ReadonlySet<string> = new Set(['container', 'wrapper', 'stack-x', 'stack-y', 'list', 'row']);
/** 수 글자(LR-D64) — 글자, 또는 보이는 자식이 글자 하나뿐인 감싸개. 공백을 뗀 것이 `+` 다음 숫자 1–4개. */
function isCountText(k: SceneNode): boolean {
  let t: SceneNode = k;
  if (k.type === 'FRAME' || k.type === 'GROUP') {
    if (hasImageFill(k)) return false;
    const vs = k.children.filter(isVisible);
    if (vs.length !== 1) return false;
    t = vs[0];
  }
  if (t.type !== 'TEXT') return false;
  return /^\+\d{1,4}$/.test((t.characters ?? '').replace(/\s+/g, ''));
}
/** 수 칸(LR-D64) — 24–64 정사각, (가) 뒤판 + 수 글자 · (나) 둥근 채운 칸 + 수 글자 하나. */
function isCountCell(n: SceneNode): boolean {
  if ((n.type !== 'FRAME' && n.type !== 'GROUP') || !isSquareSpot(n) || hasImageFill(n)) return false;
  const kids = n.children.filter(isVisible);
  const isBack = (k: SceneNode): boolean =>
    (k.type === 'RECTANGLE' || k.type === 'ELLIPSE') && hasVisibleFill(k) && !hasImageFill(k) && coversAtLeast(k, n, 0.95);
  if (kids.length === 2) return kids.filter(isBack).length === 1 && kids.filter(isCountText).length === 1;
  if (kids.length === 1) return isCountText(kids[0]) && isRound(n) && hasVisibleFill(n);
  return false;
}
/** 아바타 모양 — 정사각 자리이고 LR-D63 ⓐ(사진 잎 하나뿐이면 둥글 때만) · ⓒ′. 표시는 남기지 않는다. */
function isAvatarShape(n: SceneNode): boolean {
  if (!isSquareSpot(n)) return false;
  const p = avatarParts(n, false);
  if (p && (p.count > 1 || (!!p.pic && (isRound(p.pic) || isRound(n))))) return true;
  return isPhotoLeaf(n) && isRound(n);
}
/** 아바타 줄(LR-D65) — 보이는 자식 3+ · 한 가로 줄(세로 범위가 서로 겹침 · 가로 ≥ 세로 × 1.5) · 아바타 모양 · 수 칸이 2+이고 절반 이상. */
function isAvatarRow(n: SceneNode): boolean {
  if (n.type !== 'FRAME' && n.type !== 'GROUP') return false;
  const kids = n.children.filter(isVisible);
  if (kids.length < 3) return false;
  const d = dims(n);
  if (!d || d.w < d.h * 1.5) return false;
  const box = kids.map((k) => ({ y: (k as { y?: number }).y ?? 0, h: dims(k)?.h ?? 0 }));
  for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
    if (!(box[i].y < box[j].y + box[j].h && box[j].y < box[i].y + box[i].h)) return false;
  }
  const av = kids.filter((k) => isAvatarShape(k) || isCountCell(k)).length;
  return av >= 2 && av * 2 >= kids.length;
}

/** LR-D20 · LR-D41 ③으로 아바타가 된 노드 — 정사각 자리(24–64)이고 넓힌 묶음이면 표시(B.92). */
function markProfileAvatar(n: SceneNode): void {
  if (isSquareSpot(n) && avatarParts(n, false)) AVATAR_UNIT.add(n);
}

/** ②′ 아바타 부품(LR-D62 · LR-D63) — 부모가 아바타 묶음일 때 그림 자리 · 뒤판 · 이니셜 · 상태 점. */
function avatarPartRole(node: SceneNode, parent: SceneNode): string | null {
  const parts = avatarParts(parent, true); // B.93 — 부품 판정은 자리와 상관없이 그림도(표 밖 묶음은 그림이면 처음부터 표시가 없음)
  if (!parts) return null;
  if (node === parts.pic) {
    if (isPhotoFrame(node)) AVATAR_PIC.add(node); // 그림 자리 표시 — 안의 사진도 Image
    return 'image';
  }
  if (node === parts.back) return 'background';
  if (node === parts.ini) return 'initials';
  return node === parts.dot ? 'status' : null;
}

/** 아바타 자리(LR-D41 ③) — 아바타, 또는 자식 없는 채운 원 · 둥근 사각 24–48(비 1.1 이하). */
function isAvatarSpot(n: SceneNode): boolean {
  if (isAvatarLike(n) || isPhotoSpot(n)) return true;
  if (n.type !== 'ELLIPSE' && n.type !== 'RECTANGLE' && n.type !== 'FRAME') return false;
  if ('children' in n && n.children.length > 0) return false;
  if (!hasVisibleFill(n)) return false;
  const d = dims(n);
  if (!d || d.w < 24 || d.h < 24 || d.w > 48 || d.h > 48 || Math.max(d.w, d.h) / Math.min(d.w, d.h) > 1.1) return false;
  return n.type === 'ELLIPSE' || cornerRadiusOf(n) >= Math.min(d.w, d.h) / 2 - 1;
}

/** 사진 자리(LR-D51) — FRAME · RECTANGLE · ELLIPSE 두 변 24–96 · 비 1.1 이하, 자기 사진 채움 또는 덮는(95% 이상) 사진 채움 자식 하나. 모서리 무관. */
function isPhotoSpot(n: SceneNode): boolean {
  if (n.type !== 'ELLIPSE' && n.type !== 'RECTANGLE' && n.type !== 'FRAME') return false;
  const d = dims(n);
  if (!d || d.w < 24 || d.h < 24 || d.w > 96 || d.h > 96 || Math.max(d.w, d.h) / Math.min(d.w, d.h) > 1.1) return false;
  if (hasImageFill(n)) return true;
  if (n.type !== 'FRAME') return false;
  const kids = n.children.filter(isVisible);
  if (kids.length !== 1 || (kids[0].type !== 'RECTANGLE' && kids[0].type !== 'ELLIPSE') || !hasImageFill(kids[0])) return false;
  const kd = dims(kids[0]);
  return !!kd && kd.w >= d.w * 0.95 && kd.h >= d.h * 0.95;
}

/** Sidebar 안 Profile ⓑ 세로 카드(LR-D51) — 높이 160 이하, 맨 위 아바타 자리 1 + 그 아래 글자 같은 것 1–2, 아바타 가로 가운데 맞춤(4 이내). */
function isSideProfileCard(node: SceneNode): boolean {
  if (!('children' in node)) return false;
  const d = dims(node);
  if (!d || d.h > 160) return false;
  const kids = node.children.filter(isVisible);
  const spots = kids.filter(isAvatarSpot);
  if (spots.length !== 1) return false;
  const av = spots[0];
  const texts = kids.filter((k) => k !== av);
  if (texts.length < 1 || texts.length > 2 || !texts.every(isTextish)) return false;
  const ad = dims(av);
  const ay = (av as { y?: unknown }).y;
  const ax = (av as { x?: unknown }).x;
  if (!ad || typeof ay !== 'number' || typeof ax !== 'number') return false;
  if (texts.some((t) => { const ty = (t as { y?: unknown }).y; return typeof ty !== 'number' || ty < ay + ad.h - 1; })) return false;
  const nx = (node as { x?: unknown }).x;
  const mid = node.type === 'GROUP' ? (typeof nx === 'number' ? nx + d.w / 2 : NaN) : d.w / 2;
  return Math.abs(ax + ad.w / 2 - mid) <= 4;
}

/** Sidebar 안 Profile(LR-D41 ③) — 높이 80 이하 · 맨 아래, 아바타 자리 1 + 글자 같은 것 1–2 + 아이콘 0–1. */
function isSideProfile(node: SceneNode, role: string, pos: Pos): boolean {
  if (role === 'nav' || sideBlocked(node, role) || !('children' in node)) return false;
  if (isSideProfileCard(node)) return true; // ⓑ 세로 카드(LR-D51)
  const d = dims(node);
  if (!d || d.h > 80 || !atEdge(node, pos, 'bottom')) return false;
  const kids = node.children.filter(isVisible);
  const spots = kids.filter(isAvatarSpot);
  if (spots.length !== 1) return false;
  const rest = kids.filter((k) => k !== spots[0]);
  const texts = rest.filter(isTextish);
  const icons = rest.filter((k) => !isTextish(k) && isIconish(k));
  return texts.length >= 1 && texts.length <= 2 && icons.length <= 1 && texts.length + icons.length === rest.length;
}

/** Sidebar 안 Logo → Nav → Profile(LR-D41) — 사이드바 맥락(ctxDepth ≤ 1)에서. 정하면 구조 사이드바로 표시. */
function markSidebar(node: SceneNode, role: string, ctxScope: string | null, pos: Pos | null): string | null {
  if (!inSidebarCtx(ctxScope, pos) || !pos) return null;
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return null;
  const r = isSideLogo(node, role, pos) ? 'logo' : isSideNav(node, role) ? 'nav' : isSideProfile(node, role, pos) ? 'profile' : null;
  if (r) STRUCT_NAV.add(node);
  return r;
}

/* ---------- 헤더 가로 메뉴(ia-v4 §4.4 LR-D54 · LR-D55 · B.87) — Layer Renamer에서만 ---------- */

/** LR-D55 ⓐ 페이지 이름 맥락 값(LR-D14 페이지 이름의 pickScope — `table`은 실제 표와 같아 뺌). */
const PAGE_CTX_SCOPES: ReadonlySet<string> = new Set(['documentation', 'index', 'feed', 'detail', 'page']);

/** 페이지 수준 헤더 띠(LR-D55) — 받은 맥락 없음 · 페이지 이름 맥락, 높이 120 이하, 맥락 부모 폭의 50% 이상. */
function isPageHeaderBand(node: SceneNode, pos: Pos, ctxScope: string | null): boolean {
  if (ctxScope !== null && !PAGE_CTX_SCOPES.has(ctxScope)) return false;
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  const d = dims(node);
  const p = pos.parentDims;
  return !!d && !!p && p.w > 0 && d.h <= 120 && d.w >= p.w * 0.5;
}

/** 버튼 모양(LR-D54) — 채움 · 선 버튼 · 둥근 배경 버튼 · 자기 크롬이 있는 FRAME. */
function isHeaderButtonShape(n: SceneNode): boolean {
  if (isButtonLike(n) || isBgButtonLike(n)) return true;
  return n.type === 'FRAME' && cornerRadiusOf(n) > 0 && (hasVisibleFill(n) || hasVisibleStroke(n));
}

/** 헤더 Nav(LR-D54) — 헤더 맥락 · 한 줄 2–8, 헤더 메뉴 항목(높이 80) 2개 이상 + 짧은 글자뿐, 트랙 · 버튼 둘 · 힌트 tabs 아님. */
function isHeaderNav(node: SceneNode, role: string, ctxScope: string | null, hinted: string | null, pos: Pos | null): boolean {
  if (ctxScope !== 'header' || !pos || pos.ctxDepth > 1) return false;
  if (node.type !== 'FRAME' && node.type !== 'GROUP') return false;
  if (FORM_ROLES.has(role) || NAV_ROLES.has(role) || role === 'logo' || role === 'actions') return false;
  if (hinted === 'tabs' || hinted === 'segmented-control') return false;
  const d = dims(node);
  if (!d || d.h > 80) return false;
  if (cornerRadiusOf(node) > 0 && (hasVisibleFill(node) || hasVisibleStroke(node))) return false; // 트랙 · 버튼 크롬
  const shown = node.children.filter(isVisible);
  if (shown.length < 2 || shown.length > 8 || !sideBySide(node, shown)) return false;
  let items = 0, buttons = 0;
  for (const k of shown) {
    if (isSideMenuRow(k, 2, 80)) {
      items++;
      if (isHeaderButtonShape(k)) buttons++;
    } else if (!(k.type === 'TEXT' && shortOneLine(k as unknown as Parameters<typeof shortOneLine>[0]))) return false;
  }
  return items >= 2 && buttons <= 1;
}

/** 헤더 Nav 판정 + 구조 표시(STRUCT_NAV · STRUCT_HEADER_NAV — 판정마다 넣고 지움). */
function markHeaderNav(node: SceneNode, role: string, ctxScope: string | null, hinted: string | null, pos: Pos | null): boolean {
  if (!isHeaderNav(node, role, ctxScope, hinted, pos)) return false;
  STRUCT_NAV.add(node);
  STRUCT_HEADER_NAV.add(node);
  return true;
}

/** 사이드바 맥락(LR-D41) — 맥락 `sidebar` · `aside`, ctxDepth ≤ 1. */
function inSidebarCtx(ctxScope: string | null, pos: Pos | null): boolean {
  return !!pos && (ctxScope === 'sidebar' || ctxScope === 'aside') && pos.ctxDepth <= 1;
}

const STRUCT_FALLBACK_ROLES: ReadonlySet<string> = new Set(['container', 'wrapper', 'stack-x', 'stack-y']);

/** 자유 배치 aside(LR-D46) — 오토레이아웃 아닌 부모의 깊이 1 좁은 열(폭 35% 이하 · 높이 60% 이상), 왼쪽 · 오른쪽 끝, 옆에 컨테이너 형제. */
function isFreeAside(node: SceneNode, pos: Pos, ctxScope: string | null): boolean {
  if (pos.depth !== 1 || pos.parentLayout != null || (node.type !== 'FRAME' && node.type !== 'GROUP')) return false;
  if (!isPageParent(pos, ctxScope) || !isPageSplit(pos)) return false;
  if (pos.widthFrac == null || pos.widthFrac > 0.35 || pos.heightFrac == null || pos.heightFrac < 0.6) return false;
  const box = boxIn(node, pos);
  const by = boxYIn(node, pos);
  const pw = parentWidth(pos);
  if (!box || !by || pw == null) return false;
  if (!(box.x <= 1 || box.x + box.w >= pw - 1)) return false;
  return pos.siblings.some((sib) => {
    if (sib === node || !isVisible(sib) || !isContainerType(sib)) return false;
    const sx = boxIn(sib, pos);
    const sy = boxYIn(sib, pos);
    if (!sx || !sy) return false;
    const xOverlap = Math.max(box.x, sx.x) < Math.min(box.x + box.w, sx.x + sx.w);
    const yOverlap = Math.max(by.y, sy.y) < Math.min(by.y + by.h, sy.y + sy.h);
    return !xOverlap && yOverlap;
  });
}

/* ---------- 데이터 표시 역할(ia-v4 §4.4 "데이터 표시 역할" LR-D56–LR-D59 · B.88) — Layer Renamer에서만 ---------- */
/** 데이터 표시 역할 셋 — 겹친 표 · 하위 아코디언은 그 이름을 지킨다(부품이 덮지 않음). */
const DATA_ROLES: ReadonlySet<string> = new Set(['table', 'accordion', 'carousel']);
/** 데이터 표시 부품 — 덮어쓰기 1 · 2 · 3 · SubCommon을 건너뛴다(역할로 검). */
const DATA_PARTS: ReadonlySet<string> = new Set(['header-row', 'table-row', 'cell', 'trigger', 'panel', 'slide', 'dot', 'table-column', 'header-cell']);
/** 구조 데이터 표시 — 셋 · 덮은 부품(HeaderRow · Row · Item · Trigger · Panel · Slide) · Slides · Dots. 판정마다 넣고 지운다. */
const STRUCT_DATA = new WeakSet<SceneNode>();
/** 구조 Table → 머리 줄 id · 줄 id들(자식 판정이 읽음 — 노드 객체가 아니라 id로 비교). */
const TABLE_INFO = new WeakMap<SceneNode, { header: string | null; rows: ReadonlySet<string>; bg: string | null }>();
/** 구조 Carousel → 슬라이드 묶음 · 점 묶음 id. */
const CAROUSEL_INFO = new WeakMap<SceneNode, { slides: string | null; dots: string | null }>();
/** 묶음 이름(DT-D7) — 구조 슬라이드 묶음 `Slides` · 점 묶음 `Dots`. */
const DATA_GROUP_NAME = new WeakMap<SceneNode, string>();
/** 셋 자신의 판정 역할 제외 목록(폼 · 탐색 역할은 다듬기 앞에서 이미 끝남). */
const DATA_SELF_EXCLUDE: ReadonlySet<string> = new Set(['header', 'footer', 'main', 'aside', 'nav', 'modal', 'overlay', 'button', 'chip', 'toast']);
/** 칸이 덮는 판정 역할(좁게 — 체크박스 · 배지 · 버튼 칸은 그대로. 행 표 줄 안 글자 버튼 칸은 `isTextButtonCell` — LR-D69). */
const CELL_FROM: ReadonlySet<string> = new Set(['container', 'wrapper', 'stack-x', 'stack-y', 'row', 'item', 'list', 'card', 'section', 'text-group', 'figure', 'media', 'image']);

const isFG = (n: SceneNode): boolean => n.type === 'FRAME' || n.type === 'GROUP';
/** 표 줄 안 글자 버튼 칸(LR-D69 · TC-D1–TC-D4) — 글자 버튼(A2)으로만 `button`(또는 다듬기의 작은 글자 칩 `chip`)이 된 칸. 진짜 버튼 모양(`isButtonLike`)은 그대로. 이름 힌트는 보지 않는다. */
const isTextButtonCell = (n: SceneNode, role: string): boolean =>
  (role === 'button' || role === 'chip') && isTextButtonLike(n) && !isButtonLike(n);
const numOr0 = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** 줄 · 머리 줄 · 항목 · Trigger · Panel · Slide · Dot이 덮는가 — 폼 · 탐색(segmented-control 말고) · icon(점은 덮음) · divider · 데이터 역할이 아니면. */
function dataCoverable(role: string, dot = false): boolean {
  if (FORM_ROLES.has(role) || DATA_ROLES.has(role) || role === 'divider') return false;
  if (NAV_ROLES.has(role) && role !== 'segmented-control') return false;
  return dot || role !== 'icon';
}

/** 칸 모양 — 글자, 또는 FRAME · GROUP · INSTANCE로 높이가 줄 높이 이하이고 카드 모양이 아님. */
function isTableCell(c: SceneNode, rowH: number): boolean {
  if (c.type === 'TEXT') return true;
  if (!isFG(c) && c.type !== 'INSTANCE') return false;
  const d = dims(c);
  return !!d && d.h <= rowH + 0.5 && !isCardLike(c, visKids(c));
}

/** 줄 묶음 — FRAME · GROUP, 높이 64 이하, 줄 배경 0–1을 빼면 칸 2–12개가 한 줄. 칸(시각 순서)을 돌려준다. */
function tableRowCells(n: SceneNode): SceneNode[] | null {
  if (!isFG(n)) return null;
  const d = dims(n);
  if (!d || d.h > 64) return null;
  const bg = cellBackgroundOf(n);
  const cells = visKids(n).filter((k) => k !== bg);
  if (cells.length < 2 || cells.length > 12 || !sideBySide(n, cells)) return null;
  if (!cells.every((c) => isTableCell(c, d.h))) return null;
  return [...cells].sort((a, b) => xOf(a) - xOf(b));
}

/** 칸 왼쪽 끝(표 좌표계 — 표 x 차이는 모든 줄에 같아 비교에서 빠짐). */
function cellLeft(row: SceneNode, c: SceneNode): number {
  return (row.type === 'FRAME' ? numOr0((row as { x?: unknown }).x) : 0) + xOf(c);
}

/** 줄의 채움 색 열쇠 — 자기 보이는 단색 채움, 없으면 줄 배경의 것. 채움 없음이면 null. */
function rowFillKey(row: SceneNode): string | null {
  const key = (n: SceneNode): string | null => {
    const f = (n as { fills?: unknown }).fills;
    if (!Array.isArray(f)) return null;
    const p = (f as Array<{ visible?: boolean; type?: string; color?: { r: number; g: number; b: number }; opacity?: number }>).find((x) => x.visible !== false);
    if (!p) return null;
    return p.type === 'SOLID' && p.color ? `${p.color.r},${p.color.g},${p.color.b},${p.opacity ?? 1}` : p.type ?? 'fill';
  };
  if (hasVisibleFill(row)) return key(row);
  const bg = cellBackgroundOf(row);
  return bg ? key(bg) : null;
}

/** 칸 글자 — 글자 칸 자신과 FRAME · GROUP 칸의 보이는 자손 글자(인스턴스 칸 안은 보지 않음). */
function cellTexts(cells: readonly SceneNode[]): SceneNode[] {
  const out: SceneNode[] = [];
  const walk = (x: SceneNode): void => {
    if (!isVisible(x)) return;
    if (x.type === 'TEXT') out.push(x);
    else if (isFG(x)) for (const k of (x as FrameNode).children) walk(k);
  };
  for (const c of cells) walk(c);
  return out;
}

/** 머리 줄(LR-D56) — 맨 위 줄이 ⓐ 채움(아래 줄 절반 이상은 없음 · 줄무늬 색 아님) 또는 ⓑ 칸 글자 모두 600 이상(아래는 모두 600 미만). */
function tableHeaderRow(rows: readonly { node: SceneNode; cells: SceneNode[] }[]): SceneNode | null {
  const [top, ...below] = rows;
  if (!top || !below.length) return null;
  const topKey = rowFillKey(top.node);
  if (topKey !== null) {
    const keys = below.map((r) => rowFillKey(r.node));
    const filled = keys.filter((k) => k !== null);
    if (below.length - filled.length >= below.length / 2 && !filled.includes(topKey)) return top.node;
  }
  const weights = (r: { cells: SceneNode[] }): number[] | null => {
    const ts = cellTexts(r.cells);
    if (!ts.length) return null;
    const ws = ts.map((t) => (t as { fontWeight?: unknown }).fontWeight);
    return ws.every((w) => typeof w === 'number') ? (ws as number[]) : null;
  };
  const tw = weights(top);
  if (tw && tw.every((w) => w >= 600)) {
    const bw = below.map(weights);
    if (bw.every((w) => w !== null && w.every((x) => x < 600))) return top.node;
  }
  return null;
}

/** 표 격자 — 줄 묶음 · 가로 구분 · 표 배경 0–1뿐, 줄은 한 열 · 칸 수 같음 · 열 왼쪽 끝 맞음(단순 3–50줄 · 2 이내, 느슨 2줄+ · 4 이내). */
function tableGrid(n: SceneNode, loose: boolean): { rows: { node: SceneNode; cells: SceneNode[] }[]; bg: SceneNode | null } | null {
  if (!isFG(n)) return null;
  const bg = cellBackgroundOf(n);
  const rows: { node: SceneNode; cells: SceneNode[] }[] = [];
  for (const k of visKids(n)) {
    if (k === bg || isHorizontalStrip(k)) continue;
    const cells = tableRowCells(k);
    if (!cells) return null;
    rows.push({ node: k, cells });
  }
  if (rows.length < (loose ? 2 : 3) || rows.length > 50) return null;
  if (!inColumn(n, rows.map((r) => r.node))) return null;
  const count = rows[0].cells.length;
  if (!rows.every((r) => r.cells.length === count)) return null;
  const tol = loose ? 4 : 2;
  for (let i = 0; i < count; i++) {
    const lefts = rows.map((r) => cellLeft(r.node, r.cells[i]));
    if (Math.max(...lefts) - Math.min(...lefts) > tol) return null;
  }
  const order = sortLayerChildren(rows.map((r) => r.node), n);
  const byNode = new Map(rows.map((r) => [r.node, r]));
  return { rows: order.map((o) => byNode.get(o) as { node: SceneNode; cells: SceneNode[] }), bg };
}

/** Table(LR-D56) — ⓐ 힌트 table + 느슨한 격자 또는 ⓑ 단순 격자 + 머리 줄. 맞으면 구조 표시 · 표 정보를 남긴다. */
function markTable(node: SceneNode, role: string, hinted: string | null): boolean {
  if (DATA_SELF_EXCLUDE.has(role)) return false;
  const strict = tableGrid(node, false);
  let grid = strict;
  let header = strict ? tableHeaderRow(strict.rows) : null;
  if (!header) {
    if (hinted !== 'table') return false;
    grid = tableGrid(node, true);
    if (!grid) return false;
    header = tableHeaderRow(grid.rows);
  }
  if (!grid) return false;
  STRUCT_DATA.add(node);
  TABLE_INFO.set(node, { header: header ? header.id : null, rows: new Set(grid.rows.map((r) => r.node.id)), bg: grid.bg ? grid.bg.id : null });
  return true;
}

/** 펼침 표시 — 두 변 24 이하 아이콘 같은 것. */
function isAccToggleIcon(n: SceneNode): boolean {
  const d = dims(n);
  return !!d && d.w <= 24 && d.h <= 24 && (isIconish(n) || isLrIconFrame(n));
}

/** 아코디언 머리 줄 — FRAME · GROUP, 높이 80 이하, 칸 배경 0–1을 빼면 짧은 한 줄 글자 1–2 + 펼침 표시 1(맨 앞 또는 맨 뒤). 펼침 표시 쪽을 돌려준다. */
function accHeadSide(n: SceneNode): 'start' | 'end' | null {
  if (!isFG(n)) return null;
  const d = dims(n);
  if (!d || d.h > 80) return null;
  const bg = cellBackgroundOf(n);
  const rest = visKids(n).filter((k) => k !== bg);
  const icons = rest.filter(isAccToggleIcon);
  const texts = rest.filter(isShort);
  if (icons.length !== 1 || texts.length < 1 || texts.length > 2 || icons.length + texts.length !== rest.length) return null;
  const order = [...rest].sort((a, b) => xOf(a) - xOf(b));
  if (order[0] === icons[0]) return 'start';
  if (order[order.length - 1] === icons[0]) return 'end';
  return null;
}

/** 패널 — FRAME · GROUP · 글자로, 그 안(자기 포함)에 짧은 한 줄이 아닌 글자가 1개 이상. */
function isAccPanel(n: SceneNode): boolean {
  if (n.type === 'TEXT') return !isShort(n);
  if (!isFG(n)) return false;
  let found = false;
  const walk = (x: SceneNode): void => {
    if (found || !isVisible(x)) return;
    if (x.type === 'TEXT') { if (!isShort(x)) found = true; return; }
    if ('children' in x) for (const k of x.children) walk(k);
  };
  for (const k of (n as FrameNode).children) walk(k);
  return found;
}

/** 아코디언 항목 — ⓐ 머리 줄 자체 · ⓑ 머리 줄 + 그 아래 패널 · ⓒ 머리 줄 하나뿐인 감싸개. */
function accItem(n: SceneNode): { kind: 'a' | 'b' | 'c'; side: 'start' | 'end'; head: SceneNode; panel: SceneNode | null } | null {
  const own = accHeadSide(n);
  if (own) return { kind: 'a', side: own, head: n, panel: null };
  if (!isFG(n)) return null;
  const bg = cellBackgroundOf(n);
  const rest = sortLayerChildren(visKids(n).filter((k) => k !== bg), n);
  const yTop = (k: SceneNode): number => numOr0((k as { y?: unknown }).y);
  const ordered = [...rest].sort((a, b) => yTop(a) - yTop(b));
  if (ordered.length === 1) {
    const side = accHeadSide(ordered[0]);
    return side ? { kind: 'c', side, head: ordered[0], panel: null } : null;
  }
  if (ordered.length !== 2) return null;
  const [head, panel] = ordered;
  const side = accHeadSide(head);
  const hd = dims(head);
  if (!side || !hd) return null;
  if (yTop(panel) < yTop(head) + hd.h - 1 || !isAccPanel(panel)) return null;
  return { kind: 'b', side, head, panel };
}

/** Accordion(LR-D57) — 한 열 항목 2–20(가로 구분 허용) · 펼침 표시 같은 쪽 · 펼친 항목 또는 힌트 accordion. 바깥 항목 자리면 아님. */
function markAccordion(node: SceneNode, role: string, hinted: string | null, parentNode: SceneNode | null, parentRole: string | null): boolean {
  if (DATA_SELF_EXCLUDE.has(role) || !isFG(node)) return false;
  if (parentNode && parentRole === 'accordion' && STRUCT_DATA.has(parentNode)) return false;
  const kids = visKids(node);
  if (kids.length < 2 || kids.length > 20 || !inColumn(node, kids)) return false;
  let items = 0;
  let open = false;
  let side: string | null = null;
  for (const k of kids) {
    const it = accItem(k);
    if (!it) {
      if (isHorizontalStrip(k)) continue;
      return false;
    }
    if (side && side !== it.side) return false;
    side = it.side;
    items++;
    if (it.kind === 'b') open = true;
  }
  if (items < 2 || !(open || hinted === 'accordion')) return false;
  STRUCT_DATA.add(node);
  return true;
}

/** 슬라이드 — FRAME · GROUP · RECTANGLE, 두 변 120 이상, 사진 채움 또는 60% 이상 크기의 사진 자손. */
function isSlide(n: SceneNode): boolean {
  if (!isFG(n) && n.type !== 'RECTANGLE') return false;
  const d = dims(n);
  if (!d || d.w < 120 || d.h < 120) return false;
  if (isFG(n)) {
    const kids = visKids(n);
    if (kids.length >= 2 && kids.every(isSlide)) return false; // 고정 폭 슬라이드 묶음(I1 — 자기 사진 채움이 있어도)
  }
  if (hasImageFill(n)) return true;
  let found = false;
  const walk = (x: SceneNode): void => {
    if (found || !isVisible(x)) return;
    if (hasImageFill(x)) {
      const e = dims(x);
      if (e && e.w >= d.w * 0.6 && e.h >= d.h * 0.6) { found = true; return; }
    }
    if ('children' in x) for (const k of x.children) walk(k);
  };
  if ('children' in n) for (const k of n.children) walk(k);
  return found;
}

/** 점 — ELLIPSE · RECTANGLE · 자식 없는 FRAME, 보이는 채움, 높이 4–16, 폭 ≤ 높이 × 4. */
function isCarouselDot(n: SceneNode): boolean {
  if (n.type !== 'ELLIPSE' && n.type !== 'RECTANGLE' && !(n.type === 'FRAME' && n.children.length === 0)) return false;
  if (!hasVisibleFill(n)) return false;
  const d = dims(n);
  return !!d && d.h >= 4 && d.h <= 16 && d.w <= d.h * 4;
}

const isArrowTextNode = (n: SceneNode): boolean =>
  n.type === 'TEXT' && ARROW_TEXTS.has(((n as unknown as { characters?: string }).characters ?? '').trim());

/** 캐러셀 화살 — 두 변 64 이하이면서 ⓐ 아이콘 같은 것 ⓑ 아이콘 버튼 모양 ⓒ 칸 배경 + 아이콘 · 화살 글자 하나 ⓓ 화살 글자. */
function isCarouselArrow(n: SceneNode): boolean {
  const d = dims(n);
  if (!d || d.w > 64 || d.h > 64) return false;
  if (isLrIconish(n) || isIconButtonShape(n) || isArrowTextNode(n)) return true;
  if (!isFG(n)) return false;
  const bg = cellBackgroundOf(n);
  const rest = visKids(n).filter((k) => k !== bg);
  return rest.length === 1 && (isLrIconish(rest[0]) || isArrowTextNode(rest[0]));
}

/** 점 묶음 — FRAME · GROUP, 점 2–20 + 점 사이에 끼지 않은 캐러셀 화살 0–2, 한 줄. 점 수를 돌려준다. */
function dotGroupCount(n: SceneNode): number {
  if (!isFG(n)) return 0;
  const kids = visKids(n);
  const order = [...kids].sort((a, b) => xOf(a) - xOf(b));
  const isDot = order.map(isCarouselDot);
  const dots = isDot.filter(Boolean).length;
  if (dots < 2 || dots > 20 || kids.length - dots > 2 || !sideBySide(n, kids)) return 0;
  const first = isDot.indexOf(true);
  const last = isDot.lastIndexOf(true);
  for (let i = 0; i < order.length; i++) {
    if (isDot[i]) continue;
    if ((i > first && i < last) || !isCarouselArrow(order[i])) return 0;
  }
  return dots;
}

/** 슬라이드 묶음 — FRAME · GROUP, 보이는 직속 자식이 모두 슬라이드 2–20, 한 줄. */
function slideGroupSlides(n: SceneNode): SceneNode[] | null {
  if (!isFG(n)) return null;
  const kids = visKids(n);
  return kids.length >= 2 && kids.length <= 20 && kids.every(isSlide) && sideBySide(n, kids) ? kids : null;
}

/** Carousel(LR-D58) — 직속 자식이 슬라이드(묶음) · 점(묶음) · 화살 0–2 · 배경 0–1뿐, 같은 크기 슬라이드 2–20 + (점 수 = 슬라이드 수 · 넘침 · 힌트). 묶음 자리면 아님. */
function markCarousel(node: SceneNode, role: string, hinted: string | null, parentNode: SceneNode | null, parentRole: string | null): boolean {
  if (DATA_SELF_EXCLUDE.has(role) || !isFG(node)) return false;
  if (parentNode && parentRole === 'carousel' && STRUCT_DATA.has(parentNode)) return false;
  const slides: SceneNode[] = [];
  const dots: SceneNode[] = [];
  let slideGroup: SceneNode | null = null;
  let groupSlides: SceneNode[] = [];
  let dotGroup: SceneNode | null = null;
  let groupDots = 0;
  let bgs = 0;
  let arrows = 0;
  for (const k of visKids(node)) {
    if (isSlide(k)) slides.push(k);
    else if (!slideGroup && slideGroupSlides(k)) { slideGroup = k; groupSlides = slideGroupSlides(k) as SceneNode[]; }
    else if (isCarouselDot(k)) dots.push(k);
    else if (!dotGroup && dotGroupCount(k)) { dotGroup = k; groupDots = dotGroupCount(k); }
    else if (bgs === 0 && isCellBackground(k, node)) bgs++;
    else if (arrows < 2 && isCarouselArrow(k)) arrows++;
    else return false;
  }
  if ((slides.length && slideGroup) || (dots.length && dotGroup)) return false;
  const all = slideGroup ? groupSlides : slides;
  if (all.length < 2 || all.length > 20) return false;
  if (!slideGroup && !sideBySide(node, slides)) return false;
  const d0 = dims(all[0]);
  if (!d0 || !all.every((s) => { const d = dims(s); return !!d && Math.abs(d.w - d0.w) <= d0.w * 0.02 && Math.abs(d.h - d0.h) <= d0.h * 0.02; })) return false;
  const dotCount = dotGroup ? groupDots : dots.length >= 2 && dots.length <= 20 && sideBySide(node, dots) ? dots.length : 0;
  let signal = dotCount === all.length || hinted === 'carousel';
  if (!signal && node.type === 'FRAME') {
    const nw = dims(node)?.w ?? 0;
    const off = slideGroup && slideGroup.type === 'FRAME' ? numOr0((slideGroup as { x?: unknown }).x) : 0;
    const lefts = all.map((s) => off + xOf(s));
    const rights = all.map((s, i) => lefts[i] + (dims(s)?.w ?? 0));
    signal = Math.max(...rights) - nw >= d0.w * 0.5 || -Math.min(...lefts) >= d0.w * 0.5;
  }
  if (!signal) return false;
  STRUCT_DATA.add(node);
  CAROUSEL_INFO.set(node, { slides: slideGroup ? slideGroup.id : null, dots: dotGroup ? dotGroup.id : null });
  return true;
}

/* ---------- 열 중심 표(ia-v4 §4.4 "열 중심 표" LR-D61 · B.90) ---------- */
/** 열의 칸 구성 — 머리 칸 id(없으면 null) · 몸 칸 id들. */
type ColCells = { head: string | null; bodies: ReadonlySet<string> };
/** 열 표 정보 — 노드 P → 격자의 열(id → 칸 구성) · 머리 배경 id. `decideLayerRenamer` 맨 앞에서 지우고 판정이 맞을 때만 넣는다. */
const COL_TABLE_INFO = new WeakMap<SceneNode, { cols: ReadonlyMap<string, ColCells>; bg: string | null }>();
/** 덮은 열(`table-column`) → 칸 구성(열 안 ②′가 읽음). 덮을 때마다 새로 넣는다. */
const COL_CELLS = new WeakMap<SceneNode, ColCells>();

/** 열 표 정보 지우기 — 판정 맨 앞(LR-D61 "지우기"). */
function clearColTableInfo(node: SceneNode): void {
  COL_TABLE_INFO.delete(node);
}

/** 열 머리 칸 모양 — 짧은 한 줄 글자, 또는 보이는 자손이 모두 짧은 한 줄 글자(1개 이상)인 FRAME · GROUP. */
function isColHeadShape(n: SceneNode): boolean {
  if (n.type === 'TEXT') return isShort(n);
  if (!isFG(n)) return false;
  const kids = visKids(n);
  return kids.length > 0 && kids.every(isShort);
}

/** 열 후보 — FRAME · GROUP, 카드 모양 아님, 보이는 직속 자식 2–51개가 모두 열 칸(높이 64 이하)이고 한 열. */
function colCandidateCells(n: SceneNode): SceneNode[] | null {
  if (!isFG(n) || isCardLike(n, visKids(n))) return null;
  const kids = visKids(n);
  if (kids.length < 2 || kids.length > 51) return null;
  if (!kids.every((c) => isTableCell(c, 64)) || !inColumn(n, kids)) return null;
  const yTop = (k: SceneNode): number => numOr0((k as { y?: unknown }).y);
  return [...kids].sort((a, b) => yTop(a) - yTop(b));
}

/** 열 중심 격자(LR-D61) — 격자의 열 · 머리 칸 · 몸 칸 · 머리 배경. 아니면 null. */
function colTableGrid(P: SceneNode): { cols: { node: SceneNode; head: SceneNode | null; bodies: SceneNode[] }[]; bg: SceneNode | null } | null {
  if (!isFG(P) || layoutOf(P) === 'vertical') return null;
  const pg = P.type === 'GROUP';
  const px = pg ? xOf(P) : 0;
  const py = pg ? numOr0((P as { y?: unknown }).y) : 0;
  const yOf = (n: SceneNode): number => numOr0((n as { y?: unknown }).y);
  // P 좌표 상자 — 직속 자식은 자기 x · y, 열 안 칸은 FRAME 열이면 열 x · y를 더함. GROUP P면 P x · y를 뺌.
  const boxP = (n: SceneNode, col: SceneNode | null): { x: number; y: number; w: number; h: number } | null => {
    const d = dims(n);
    if (!d) return null;
    const ox = col && col.type === 'FRAME' ? xOf(col) : 0;
    const oy = col && col.type === 'FRAME' ? yOf(col) : 0;
    return { x: ox + xOf(n) - px, y: oy + yOf(n) - py, w: d.w, h: d.h };
  };
  const kids = visKids(P);
  const cand = new Map<SceneNode, SceneNode[]>();
  for (const k of kids) {
    const cells = colCandidateCells(k);
    if (cells) cand.set(k, cells);
  }
  if (cand.size < 2) return null;
  // 격자의 열 — 서로 세로 범위가 겹치는 가장 큰 무리(구간이라 한 점을 함께 지나는 무리). 가로 오토레이아웃이면 전부.
  const cs = [...cand.keys()];
  let group: SceneNode[];
  if (layoutOf(P) === 'horizontal') group = cs;
  else {
    let best: SceneNode[] = [];
    const lead = (g: SceneNode[]): [number, number] => {
      const top = [...g].sort((a, b) => yOf(a) - yOf(b) || xOf(a) - xOf(b))[0];
      return [yOf(top), xOf(top)];
    };
    for (const a of cs) {
      const t = yOf(a);
      const g = cs.filter((b) => { const d = dims(b); return !!d && yOf(b) <= t && t < yOf(b) + d.h; });
      if (g.length > best.length) best = g;
      else if (g.length === best.length && g.length) {
        const [gy, gx] = lead(g), [by, bx] = lead(best);
        if (gy < by || (gy === by && gx < bx)) best = g;
      }
    }
    group = best;
  }
  if (group.length < 2 || group.length > 12) return null;
  group.sort((a, b) => xOf(a) - xOf(b));
  const counts = group.map((c) => (cand.get(c) as SceneNode[]).length);
  const min = Math.min(...counts);
  const n = min - (counts.every((c) => c === min) ? 1 : 0);
  if (n < 2 || n > 50 || !counts.every((c) => c === n || c === n + 1)) return null;
  const cols: { node: SceneNode; head: SceneNode | null; bodies: SceneNode[] }[] = [];
  for (const col of group) {
    const cells = cand.get(col) as SceneNode[];
    if (cells.length === n) { cols.push({ node: col, head: null, bodies: cells }); continue; }
    const [head, next] = cells;
    const hd = dims(head);
    if (!isColHeadShape(head) || !hd || yOf(head) + hd.h > yOf(next) + 1) return null;
    cols.push({ node: col, head, bodies: cells.slice(1) });
  }
  const heads = cols.filter((c) => c.head);
  if (heads.length < 2) return null;
  const headBoxes = heads.map((c) => boxP(c.head as SceneNode, c.node));
  if (headBoxes.some((b) => !b)) return null;
  const hb = headBoxes as { x: number; y: number; w: number; h: number }[];
  if (Math.max(...hb.map((b) => b.y)) - Math.min(...hb.map((b) => b.y)) > 4) return null;
  let firstBodyTop = Infinity;
  for (let k = 0; k < n; k++) {
    const mids: number[] = [];
    for (const c of cols) {
      const b = boxP(c.bodies[k], c.node);
      if (!b) return null;
      mids.push(b.y + b.h / 2);
      if (k === 0) firstBodyTop = Math.min(firstBodyTop, b.y);
    }
    if (Math.max(...mids) - Math.min(...mids) > 8) return null;
  }
  // 머리 배경(ⓐ 모양) — 열 후보가 아닌 채운 RECTANGLE · 자식 없는 FRAME, 머리 칸을 2 여유로 덮고 폭 90% 이상 · 아래 끝 ≤ 첫 몸 줄 위 끝 + 1.
  const colBoxes = cols.map((c) => boxP(c.node, null) as { x: number; w: number });
  const left = Math.min(...colBoxes.map((b) => b.x));
  const span = Math.max(...colBoxes.map((b) => b.x + b.w)) - left;
  const bgs = kids.filter((k) => {
    if (cand.has(k) || !(k.type === 'RECTANGLE' || (k.type === 'FRAME' && (k as FrameNode).children.length === 0)) || !hasVisibleFill(k)) return false;
    const b = boxP(k, null);
    if (!b || b.w < span * 0.9 || b.y + b.h > firstBodyTop + 1) return false;
    return hb.every((h) => b.x - 2 <= h.x && h.x + h.w <= b.x + b.w + 2 && b.y - 2 <= h.y && h.y + h.h <= b.y + b.h + 2);
  });
  const bg = bgs.length ? [...bgs].sort((a, b) => yOf(a) - yOf(b))[0] : null;
  return { cols, bg };
}

/** 열 머리 신호 ⓑ 굵기 — 머리 칸 글자 모두 600 이상, 몸 칸 글자(인스턴스 · 버튼 모양 칸 빼고) 모두 600 미만. */
function colHeadBold(cols: readonly { head: SceneNode | null; bodies: SceneNode[] }[]): boolean {
  const ws = (ts: SceneNode[]): number[] | null => {
    if (!ts.length) return null;
    const w = ts.map((t) => (t as { fontWeight?: unknown }).fontWeight);
    return w.every((x) => typeof x === 'number') ? (w as number[]) : null;
  };
  const hw = ws(cellTexts(cols.flatMap((c) => (c.head ? [c.head] : []))));
  if (!hw || !hw.every((w) => w >= 600)) return false;
  const body = cols.flatMap((c) => c.bodies).filter((b) => b.type === 'TEXT' || (isFG(b) && !isButtonLike(b) && !isTextButtonLike(b)));
  const bw = ws(cellTexts(body));
  return !!bw && bw.every((w) => w < 600);
}

/** 열 중심 표(LR-D61) — 격자 + 열 머리 신호(ⓐ 머리 배경 · ⓑ 굵기 · ⓒ 힌트 table). 맞으면 열 표 정보를 남기고, P의 자식이 열 · 머리 배경 · 가로 구분뿐이면 true(→ Table). */
/** 열 중심 표 판정(순수 — 표시 없음): 판정 역할이 제외 목록이 아니고 격자가 맞고 머리 배경 · 굵은 머리 · 힌트 `table` 가운데 하나. */
function colTableOf(node: SceneNode, role: string, hinted: string | null): NonNullable<ReturnType<typeof colTableGrid>> | null {
  if (DATA_SELF_EXCLUDE.has(role)) return null;
  const grid = colTableGrid(node);
  if (!grid) return null;
  return grid.bg || colHeadBold(grid.cols) || hinted === 'table' ? grid : null;
}

function markColTable(node: SceneNode, role: string, hinted: string | null): boolean {
  const grid = colTableOf(node, role, hinted);
  if (!grid) return false;
  const cols = new Map<string, ColCells>(grid.cols.map((c) => [c.node.id, { head: c.head ? c.head.id : null, bodies: new Set(c.bodies.map((b) => b.id)) }]));
  COL_TABLE_INFO.set(node, { cols, bg: grid.bg ? grid.bg.id : null });
  const only = visKids(node).every((k) => cols.has(k.id) || k === grid.bg || isHorizontalStrip(k));
  if (only) STRUCT_DATA.add(node);
  return only;
}

/** ②′ 열 중심 표 부품 — 부모에 열 표 정보가 있을 때: 격자의 열 → table-column · 머리 배경 → background. 정하지 못하면 null. */
function colPartRole(node: SceneNode, role: string, info: { cols: ReadonlyMap<string, ColCells>; bg: string | null }): string | null {
  if (info.bg === node.id) return coverDataPart(node, 'background');
  const cells = info.cols.get(node.id);
  if (!cells || !dataCoverable(role)) return null;
  COL_CELLS.set(node, cells);
  return coverDataPart(node, 'table-column');
}

/** LR-D67(B.93 AV-D17) — 맨 위로 고른 열 R이 선택 밖 부모 P의 열 중심 표 격자의 열이면 열 맥락을 이어받는다. 맞으면 칸 구성 · 구조 데이터 표시를 남기고 이름(번호 — P의 열 가운데 Column이 될 열끼리 센 차례)을 돌려준다. P에는 표시를 남기지 않는다. */
function inheritColumn(node: SceneNode): { name: string; keepName: boolean; ctx: string } | null {
  const p = node.parent as SceneNode | null | undefined;
  if (!p || (p as { type?: string }).type === 'PAGE' || p.type === 'SECTION' || !('children' in p) || isCanvasScreen(p)) return null;
  const pHint = isContainerType(p) && !isIconFrameNode(p) ? hintRole(p, null) : null;
  const grid = colTableOf(p, highConfidenceRole(p) ?? '', pHint);
  if (!grid) return null;
  const covers = (k: SceneNode): boolean => dataCoverable(highConfidenceRole(k) ?? '');
  const col = grid.cols.find((c) => c.node === node);
  if (!col || !covers(node)) return null;
  const keep = (k: SceneNode): boolean => LR_KEEP_WORDS.has(kebab(k.name));
  COL_CELLS.set(node, { head: col.head ? col.head.id : null, bodies: new Set(col.bodies.map((b) => b.id)) });
  coverDataPart(node, 'table-column');
  const kw = keep(node) ? kebab(node.name) : null;
  const ctx = kw === 'sidebar' ? 'Sidebar' : 'Table';
  if (kw) return { name: node.name, keepName: true, ctx };
  const ids = new Set(grid.cols.map((c) => c.node.id));
  const numbered = sortLayerChildren(p.children, p).filter((k) => ids.has(k.id) && isVisible(k) && !k.locked && covers(k) && !keep(k));
  const i = numbered.indexOf(node);
  return { name: numbered.length >= 2 && i >= 0 ? `Column ${i + 1}` : 'Column', keepName: false, ctx };
}

/** 열 표 정보(②′ 들어오는 조건). */
function colTableInfoOf(node: SceneNode | null): { cols: ReadonlyMap<string, ColCells>; bg: string | null } | undefined {
  return node ? COL_TABLE_INFO.get(node) : undefined;
}

/** 데이터 표시 다듬기(LR-D59 차례 — 헤더 Nav 뒤 · Toast 앞): Table → Accordion → Carousel → 열 중심 표(LR-D61). */
function markData(node: SceneNode, role: string, hinted: string | null, parentNode: SceneNode | null, parentRole: string | null): string | null {
  if (markTable(node, role, hinted)) return 'table';
  if (markAccordion(node, role, hinted, parentNode, parentRole)) return 'accordion';
  if (markCarousel(node, role, hinted, parentNode, parentRole)) return 'carousel';
  if (markColTable(node, role, hinted)) return 'table'; // 자식이 열뿐일 때만 Table(CT-D2) — 아니면 정보만 남기고 뒤 다듬기로
  return null;
}

/** 덮은 부품 표시 — 앞선 탭 · 탐색 표시를 지우고, 안쪽 규칙이 읽는 부품이면 구조 데이터 표시. */
function coverDataPart(node: SceneNode, part: string): string {
  STRUCT_NAV.delete(node);
  STRUCT_TAB_CELLS.delete(node);
  if (part !== 'cell' && part !== 'dot' && part !== 'background' && part !== 'header-cell') STRUCT_DATA.add(node);
  return part;
}

/** ②′ 데이터 표시 부품(LR-D56–LR-D58) — 부모가 구조 데이터 표시일 때. 정하지 못하면 null(다른 ②′ 갈래로). 묶음이면 이름도 남긴다. */
function dataPartRole(node: SceneNode, role: string, parent: SceneNode, parentRole: string | null): string | null {
  if (DATA_GROUP_NAME.has(parent)) {
    if (isSlide(node) && dataCoverable(role)) return coverDataPart(node, 'slide');
    if (isCarouselDot(node) && dataCoverable(role, true)) return coverDataPart(node, 'dot');
    return null; // 점 묶음 안 화살 등 — 다른 ②′ 갈래 · 판정 그대로
  }
  if (parentRole === 'table') {
    const info = TABLE_INFO.get(parent);
    if (!info) return null;
    if (info.bg === node.id) return coverDataPart(node, 'background');
    if (!info.rows.has(node.id) || !dataCoverable(role)) return null;
    return coverDataPart(node, info.header === node.id ? 'header-row' : 'table-row');
  }
  if (parentRole === 'table-column') {
    // LR-D61 열 안 — 머리 칸 → HeaderCell · 몸 칸 → Cell(덮는 역할은 칸과 같음 · 인스턴스 · 글자 칸은 그대로).
    const cells = COL_CELLS.get(parent);
    if (!cells || !isFG(node) || !CELL_FROM.has(role)) return null;
    if (cells.head === node.id) return coverDataPart(node, 'header-cell');
    return cells.bodies.has(node.id) ? coverDataPart(node, 'cell') : null;
  }
  if (parentRole === 'header-row' || parentRole === 'table-row') {
    const bg = cellBackgroundOf(parent);
    if (bg && bg.id === node.id) return coverDataPart(node, 'background');
    return isFG(node) && (CELL_FROM.has(role) || isTextButtonCell(node, role)) ? coverDataPart(node, 'cell') : null;
  }
  if (parentRole === 'accordion') return accItem(node) && dataCoverable(role) ? coverDataPart(node, 'item') : null;
  if (parentRole === 'item') {
    const it = accItem(parent);
    if (!it || it.kind === 'a' || !dataCoverable(role)) return null;
    if (it.head.id === node.id) return coverDataPart(node, 'trigger');
    if (it.panel && it.panel.id === node.id && isFG(node)) return coverDataPart(node, 'panel');
    return null;
  }
  if (parentRole === 'carousel') {
    const info = CAROUSEL_INFO.get(parent);
    if (info && (info.slides === node.id || info.dots === node.id)) {
      DATA_GROUP_NAME.set(node, info.slides === node.id ? 'Slides' : 'Dots');
      STRUCT_DATA.add(node);
      return null; // 역할은 지금 판정 그대로(이름만 — DT-D7)
    }
    if (isSlide(node) && dataCoverable(role)) return coverDataPart(node, 'slide');
    if (isCarouselDot(node) && dataCoverable(role, true)) return coverDataPart(node, 'dot');
  }
  return null;
}
