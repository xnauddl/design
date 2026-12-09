/* ============================================================
   textStyles.ts — 텍스트 스타일(타이포) 순수 로직
   화면 텍스트 시그니처 군집 → KRDS 이름(krdsType.ts, docs/text-style-krds.md) → 스펙. Figma 호출은 variables.ts.
   ============================================================ */

import { nameKrdsStyles, type KrdsInput } from './krdsType';

/** 스캔으로 모은 텍스트 노드의 타이포 시그니처(1개 노드 = 1개 샘플). */
export interface TextSample {
  fontSize: number;
  /** px 환산 행간. 0 = AUTO(행간 없음). 시그니처·매칭의 단일 기준. */
  lineHeight: number;
  /** 행간 원본이 %였을 때의 값(150 = 150%). 0 = px 원본 또는 AUTO. 등록 단위 결정에만 쓴다. */
  lineHeightPercent: number;
  /** px 자간(없으면 0). 시그니처·매칭의 단일 기준. */
  letterSpacing: number;
  /** 자간 원본이 %였을 때의 값(2 = 2%). 0 = px 원본. 등록 단위 결정에만 쓴다. */
  letterSpacingPercent: number;
  family: string;
  style: string; // 'Regular','Bold' 등 Figma fontName.style
  /** 글자 굵기(정수일 때만 — ia-v4 §4.3 "굵기 값", B.100). 없으면 굵기 변수 없음. */
  fontWeight?: number;
  layerName: string;
  /** 노드에 이미 바인딩된 로컬 텍스트 스타일 id('' = 없음/혼합). 재스캔 rename 앵커. */
  styleId: string;
  /** 화면 글자 — 행 라벨 이름 옵션용. */
  characters?: string;
  /** 노드 id — 라벨/우측 제외용. */
  id?: string;
  /** HORIZONTAL 부모(행) id. 없으면 행 짝짓기 대상 아님. */
  rowId?: string;
  /** 부모 children 내 인덱스(왼쪽이 작음). */
  indexInParent?: number;
  /** UI 역할(button · chip · input · field) 안의 글자인지 — label 분류(docs/text-style-krds.md §3.2-1). */
  uiRole?: boolean;
}

/** 동일 시그니처를 묶은 후보(빈도 포함). */
export interface StyleCluster {
  fontSize: number;
  lineHeight: number;
  /** 군집의 행간 원본 %(0 = px). 섞이면 %가 이긴다 — 아래 clusterTextStyles 참고. */
  lineHeightPercent: number;
  letterSpacing: number;
  /** 군집의 자간 원본 %(0 = px). 섞이면 % 우선. */
  letterSpacingPercent: number;
  family: string;
  style: string;
  /** 군집 글자의 굵기(첫 표본 — 같은 글꼴 스타일이라 같다, B.100). */
  fontWeight?: number;
  count: number; // 같은 시그니처 노드 수
  /** 그중 UI 역할 안의 표본 수(`uiRole === true`) — label 분류(docs/text-style-krds.md §3.2-1). */
  uiCount: number;
  sample: string; // 대표 레이어 이름(명명 힌트)
  /** 이 군집에 속한 텍스트 노드 id — 지금 UI에서 읽지 않음(옛 ×N 배지용 · 메시지 모양 유지).
      손으로 만든 군집(테스트·기본 램프)에는 없을 수 있다. */
  nodeIds?: string[];
  /** 이 군집 노드들이 바인딩된 로컬 스타일 id(중복 제거, '' 제외). 정확히 1개면 rename 앵커. */
  styleIds: string[];
}

/** 등록할 텍스트 스타일 1개. name = 바인딩할 시맨틱 역할(font-size/{name}). */
export interface TextStyleSpec {
  name: string;
  fontSize: number;
  /** px 환산 행간(0 = AUTO). 시맨틱 변수 값·시그니처는 항상 이 값. */
  lineHeight: number;
  /** >0이면 스타일에 %로 등록하고 행간 변수 바인딩은 생략한다(Figma가 바인딩 시 px로 강제하므로). */
  lineHeightPercent?: number;
  letterSpacing: number;
  /** ≠0이면 스타일에 %로 등록하고 자간 변수 바인딩은 생략한다(행간과 동일 이유). */
  letterSpacingPercent?: number;
  family: string;
  style: string;
  /**
   * 굵기(ia-v4 §4.3 "굵기 값" — B.100 TY-D3). `TextStyle`은 굵기를 읽을 수 없어 스펙에 싣는다 — 스캔 군집 = 글자 레이어 `fontWeight`,
   * 기본 단계 = 그 줄의 `weight`. 없으면(손으로 더한 행) 굵기 변수를 만들지도 붙이지도 않는다.
   */
  fontWeight?: number;
  /** 재스캔 시 이미 바인딩된 기존 스타일 id. 있으면 등록=이 스타일 rename(신규 생성 아님). */
  boundStyleId?: string;
  /** 이 스타일로 묶인 화면 글자 수 — 편집 가능 판정(isEditableTextRow) · 만들기 화면 "Layer {n}". 수동 추가 행은 없음. */
  count?: number;
  /** 그 글자들의 노드 id — 지금 UI에서 읽지 않음(옛 ×N 배지용 · 메시지 모양 유지). */
  nodeIds?: string[];
  /**
   * 크기 단계 이름(KRDS `sizeKey` — `{분류}/{단계}[-크기]`, ia-v3 §2.12 12.12 N-D2). `nameKrdsStyles`가 이름과 함께 준다.
   * 역할 변수(`font-size/{step}` …)는 이것으로 짓는다. 없으면(앵커 · 사용자가 지은 이름 · 손으로 더한 행) 스타일 이름 전체.
   */
  step?: string;
}

/** 이미 존재하는 로컬 텍스트 스타일(시그니처 매칭용). px 환산된 행간·자간.
   원본이 %면 lineHeightPercent/letterSpacingPercent도 실어, 노드가 px로 해석돼도 등록 단위를 살린다. */
export interface ExistingTextStyle {
  id: string;
  name: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  family: string;
  style: string;
  /** 스타일 정의상 행간이 %일 때(150 = 150%). 0 = px/AUTO. */
  lineHeightPercent?: number;
  /** 스타일 정의상 자간이 %일 때(2 = 2%, 음수 가능). 0/없으면 px. */
  letterSpacingPercent?: number;
}

/**
 * 텍스트 스타일 값 열쇠(px 환산 행간 · 자간 + 글꼴) — 스캔 군집 · UI 이어받기(`tsSig`) ·
 * 만들기 화면의 이름 겹침 잠금(IA v4 §4.3 `TEXT_STYLE_CANDIDATES.existing[].sig`)이 같은 값을 쓴다.
 */
export function tsSig(s: { fontSize: number; lineHeight: number; letterSpacing: number; family: string; style: string }): string {
  return `${s.fontSize}|${s.lineHeight}|${s.letterSpacing}|${s.family}|${s.style}`;
}
const sigKey = tsSig;

/** 텍스트 샘플 → 동일 시그니처 군집(빈도순 누적). 바인딩된 스타일 id도 군집별로 모은다.
   시그니처는 px 환산 행간 기준이므로 `16px/150%`와 `24px` 노드가 한 군집으로 합쳐진다.
   이때 원본 단위는 **%가 이긴다** — px는 %의 환산 결과로도 설명되지만 그 반대는 아니고,
   %로 등록해 두면 크기를 바꿔도 비율이 따라오기 때문. */
export function clusterTextStyles(samples: TextSample[]): StyleCluster[] {
  const map = new Map<string, StyleCluster>();
  const ids = new Map<string, Set<string>>(); // sigKey → 바인딩된 styleId 집합('' 제외)
  for (const s of samples) {
    const k = sigKey(s);
    const ex = map.get(k);
    if (ex) {
      ex.count++;
      if (s.uiRole === true) ex.uiCount++;
      if (!ex.lineHeightPercent && s.lineHeightPercent) ex.lineHeightPercent = s.lineHeightPercent; // % 우선
      // 자간 %는 음수 가능(-2%) — 0만 "px 원본"으로 본다.
      if (!ex.letterSpacingPercent && s.letterSpacingPercent) ex.letterSpacingPercent = s.letterSpacingPercent;
      if (ex.fontWeight == null && s.fontWeight != null) ex.fontWeight = s.fontWeight;
    } else {
      map.set(k, {
        fontSize: s.fontSize,
        lineHeight: s.lineHeight,
        lineHeightPercent: s.lineHeightPercent,
        letterSpacing: s.letterSpacing,
        letterSpacingPercent: s.letterSpacingPercent ?? 0,
        family: s.family,
        style: s.style,
        ...(s.fontWeight != null ? { fontWeight: s.fontWeight } : {}),
        count: 1,
        uiCount: s.uiRole === true ? 1 : 0,
        sample: s.layerName,
        nodeIds: [],
        styleIds: [],
      });
      ids.set(k, new Set());
    }
    if (s.id) ((map.get(k) as StyleCluster).nodeIds as string[]).push(s.id);
    if (s.styleId) (ids.get(k) as Set<string>).add(s.styleId);
  }
  for (const [k, c] of map) c.styleIds = [...(ids.get(k) as Set<string>)];
  return [...map.values()];
}

/** 군집 → 스펙. 이름은 KRDS 규칙(`nameKrdsStyles`, docs/text-style-krds.md §3) —
   `{분류}/{단계}` + 구분이 필요할 때만 꼬리(`-{크기}` · `-w{굵기}` · `-{줄 높이 %}` · 마지막 수단).
   같은 크기·굵기·패밀리라도 행간/자간이 다르면 별도 군집이므로 분리 유지(병합 금지).

   existing(이미 존재하는 로컬 텍스트 스타일들)을 주면, 군집을 기존 스타일에 **앵커**한다:
   (1) 노드가 그 스타일에 바인딩되고 **시그니처도 일치**하거나 (2) **시그니처가 같은 기존 스타일이 정확히 1개**.
   스타일 바인딩만 있고 로컬 오버라이드(크기·행간 등)로 시그니처가 어긋나면 앵커하지 않는다.
   앵커되면 자동 이름 대신 **기존 이름을 유지**하고 spec.boundStyleId를 채운다 — 재스캔/타프레임에서
   같은 타이포가 또 잡혀도 중복 생성 없이 그 스타일로 인식되고, 이름을 바꾸면 rename된다.
   앵커되지 않은 군집은 기존 스타일 이름 전부를 예약 이름으로 피한다(§3.4 — 겹치면 강제 꼬리).
   스펙 순서는 크기 내림차순 → 쓰인 곳 많은 순 → 행간 큰 순. */
/**
 * 글자 크기가 정수인가(§2.11 11번 "글자 크기도 정수만", docs/text-style-krds.md §0) — 소수 둘째 자리로 반올림한 값이
 * 1e-6 안에서 정수. 추출의 척도 판정(`extract.ts` `onScale`)과 같은 기준이다.
 */
export function isIntegerSize(v: number): boolean {
  const r = Math.round(v * 100) / 100;
  return Math.abs(r - Math.round(r)) < 1e-6;
}

/**
 * 군집 → 앵커할 기존 스타일 id를 돌려주는 판정(`nameTextStyles`와 소수 크기 나누기가 함께 쓴다).
 * (1) 노드가 그 스타일에 바인딩되고 시그니처도 일치하거나 (2) 시그니처가 같은 기존 스타일이 정확히 1개.
 */
export function anchorOfFor(existing?: ExistingTextStyle[]): (c: StyleCluster) => string | undefined {
  const nameById = new Map<string, string>();
  const sigById = new Map<string, string>();
  const idBySig = new Map<string, string | null>(); // null = 같은 시그니처 2개 이상(모호)
  for (const e of existing ?? []) {
    nameById.set(e.id, e.name);
    const k = sigKey(e);
    sigById.set(e.id, k);
    idBySig.set(k, idBySig.has(k) ? null : e.id);
  }
  return (c) => {
    if (!existing) return undefined;
    if (c.styleIds.length === 1) {
      const id = c.styleIds[0];
      if (nameById.has(id) && sigById.get(id) === sigKey(c)) return id;
    }
    const sigId = idBySig.get(sigKey(c));
    return sigId && nameById.has(sigId) ? sigId : undefined;
  };
}

/**
 * 후보 나누기(§2.11 11번 "글자 크기도 정수만" — A.18 3): 앵커가 없는 소수 크기 군집은 `decimalRows`(만들지 않는 흐린 줄),
 * 나머지(정수 + 앵커된 소수)는 `rest`(이름 짓기로). 이름 짓기 입력에서 소수 군집을 빼야 정수 스타일 이름에 소수 줄 때문에
 * 생기던 꼬리가 없어진다.
 */
export function splitDecimalClusters(clusters: StyleCluster[], existing?: ExistingTextStyle[]): { rest: StyleCluster[]; decimalRows: StyleCluster[] } {
  const anchorOf = anchorOfFor(existing);
  const rest: StyleCluster[] = [];
  const decimalRows: StyleCluster[] = [];
  for (const c of clusters) (isIntegerSize(c.fontSize) || anchorOf(c) ? rest : decimalRows).push(c);
  decimalRows.sort((a, b) => b.fontSize - a.fontSize || b.count - a.count || b.lineHeight - a.lineHeight);
  return { rest, decimalRows };
}

export function nameTextStyles(clusters: StyleCluster[], existing?: ExistingTextStyle[]): TextStyleSpec[] {
  const nameById = new Map<string, string>();
  for (const e of existing ?? []) nameById.set(e.id, e.name);
  const existingById = new Map((existing ?? []).map((e) => [e.id, e]));
  // 군집 → 앵커할 기존 스타일 id. 노드 바인딩은 시그니처 일치할 때만(오버라이드 어긋남 방지).
  const boundIdOf = anchorOfFor(existing);

  const ordered = [...clusters].sort(
    (a, b) => b.fontSize - a.fontSize || b.count - a.count || b.lineHeight - a.lineHeight,
  );
  const boundIds = ordered.map(boundIdOf);
  const anchored = new Map<number, string>();
  boundIds.forEach((id, i) => {
    if (id) anchored.set(i, nameById.get(id) as string);
  });
  // 예약 = 앵커되지 않은 모든 기존 스타일 이름(앵커 이름은 nameKrdsStyles가 사용 중으로 둔다).
  const anchoredNames = new Set(anchored.values());
  const reserved = new Set((existing ?? []).map((e) => e.name).filter((n) => !anchoredNames.has(n)));
  const inputs: KrdsInput[] = ordered.map((c) => ({
    fontSize: c.fontSize,
    lineHeight: c.lineHeight,
    lineHeightPercent: c.lineHeightPercent,
    letterSpacing: c.letterSpacing,
    family: c.family,
    style: c.style,
    count: c.count,
    uiCount: c.uiCount ?? 0,
  }));
  const steps: string[] = [];
  const names = nameKrdsStyles(inputs, { reserved, anchored, path: 'scan', steps });

  return ordered.map((c, i) => {
    const boundId = boundIds[i];
    // 노드가 px로 해석돼도, 앵커된 기존 스타일 정의가 %면 그 단위를 스펙에 살린다.
    const ex = boundId ? existingById.get(boundId) : undefined;
    const lineHeightPercent = c.lineHeightPercent || ex?.lineHeightPercent || 0;
    const letterSpacingPercent =
      (c.letterSpacingPercent ?? 0) !== 0 ? c.letterSpacingPercent! : (ex?.letterSpacingPercent ?? 0);
    return {
      name: names[i],
      fontSize: c.fontSize,
      lineHeight: c.lineHeight,
      letterSpacing: c.letterSpacing,
      family: c.family,
      style: c.style,
      ...(c.fontWeight != null ? { fontWeight: c.fontWeight } : {}),
      ...(lineHeightPercent ? { lineHeightPercent } : {}),
      ...(letterSpacingPercent !== 0 ? { letterSpacingPercent } : {}),
      ...(boundId ? { boundStyleId: boundId } : {}),
      ...(!boundId && steps[i] ? { step: steps[i] } : {}),
      count: c.count,
      ...(c.nodeIds?.length ? { nodeIds: c.nodeIds } : {}),
    };
  });
}

/** 램프/역할형 라벨 패턴(긴 문자열용) — KRDS 분류 · 옛 램프 이름 모두(docs/text-style-krds.md §3.9). 짧은 글자(≤24)는 패턴 없이도 이름성. */
const LABEL_RAMP_RE = /^(display|heading|body|label|h[1-6]|title|caption|overline)(\/\S+)?$/i;

/** 라벨 이름성 — trim ≤24·개행 없음, 또는 램프 패턴. */
export function isRowLabelNameLike(characters: string): boolean {
  const t = characters.trim();
  if (!t || t.includes('\n')) return false;
  if (t.length <= 24) return true;
  return LABEL_RAMP_RE.test(t);
}

/**
 * 한 HORIZONTAL 행의 TEXT 샘플에서 라벨↔표본 짝.
 * 실패(모호·조건 미달) 시 null — 호출측이 KRDS 이름 폴백.
 */
export function pairHorizontalRowLabel(
  row: readonly TextSample[],
): { label: TextSample; specimen: TextSample; labelName: string } | null {
  if (row.length < 2) return null;
  // 표본은 '가장 큰 글자'로 고르되, 맨 왼쪽이 이름성이면 표본 후보에서 뺀다.
  // 사양표는 라벨을 자기 스타일로 그리는 일이 흔해(왼쪽 'H1'을 40px로) 크기만 보면
  // 라벨이 표본으로 뽑히고, 그 왼쪽엔 아무것도 없어 행 전체가 실패한다.
  const byIndex = [...row].sort((a, b) => (a.indexInParent ?? 0) - (b.indexInParent ?? 0));
  const pool = isRowLabelNameLike(byIndex[0].characters ?? '') ? byIndex.slice(1) : byIndex;
  let specimen = pool[0];
  for (let i = 1; i < pool.length; i++) {
    const s = pool[i];
    const si = s.indexInParent ?? 0;
    const pi = specimen.indexInParent ?? 0;
    if (s.fontSize > specimen.fontSize || (s.fontSize === specimen.fontSize && si > pi)) {
      specimen = s;
    }
  }
  const specIdx = specimen.indexInParent ?? 0;
  const left = row.filter((s) => (s.indexInParent ?? 0) < specIdx);
  if (!left.length) return null;

  type Cand = { s: TextSample; score: number };
  const cands: Cand[] = [];
  for (const s of left) {
    const nameLike = isRowLabelNameLike(s.characters ?? '');
    const smaller = s.fontSize < specimen.fontSize;
    if (!nameLike && !smaller) continue;
    const idx = s.indexInParent ?? 0;
    // 왼쪽·이름성·더 작음 가산. 동점이면 행 실패.
    let score = 1000 - idx;
    if (nameLike) score += 100;
    if (smaller) score += 50;
    cands.push({ s, score });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => b.score - a.score);
  if (cands.length > 1 && cands[0].score === cands[1].score) return null;
  const label = cands[0].s;
  const labelName = (label.characters ?? '').trim();
  if (!labelName) return null;
  return { label, specimen, labelName };
}

export interface RowLabelNameResult {
  styles: TextStyleSpec[];
  /** 앵커 없는 소수 크기 군집 — 만들지 않는 흐린 줄(`splitDecimalClusters`). 라벨 거르기 뒤의 표본으로 만든다. */
  decimalRows: StyleCluster[];
  /** 라벨 characters로 이름 붙인 스펙 수(앵커 제외). */
  labeled: number;
  /** KRDS 이름(라벨 짝 없음)을 쓴 스펙 수. */
  fallback: number;
}

/**
 * 가로 행 라벨 → 스타일 이름. 확정 행의 라벨·표본 우측(및 미채택 형제)은 후보에서 제외.
 * 앵커(`boundStyleId`) 이름은 유지. 라벨 이름은 characters 그대로(trim) + unique().
 * unique()는 앵커 이름만이 아니라 기존 로컬 스타일 이름 전부를 "사용 중"으로 시작한다
 * (docs/text-style-krds.md §3.9 — 등록이 이름으로 찾아 남의 스타일 값을 덮어쓰지 않게).
 */
export function nameTextStylesWithRowLabels(
  samples: readonly TextSample[],
  existing?: ExistingTextStyle[],
): RowLabelNameResult {
  const excludeIds = new Set<string>();
  const labelBySig = new Map<string, string>();

  const byRow = new Map<string, TextSample[]>();
  for (const s of samples) {
    if (!s.rowId || s.id == null || s.indexInParent == null) continue;
    const list = byRow.get(s.rowId) ?? [];
    list.push(s);
    byRow.set(s.rowId, list);
  }

  for (const row of byRow.values()) {
    if (row.length < 2) continue;
    const pair = pairHorizontalRowLabel(row);
    if (!pair || !pair.specimen.id) continue;
    const k = sigKey(pair.specimen);
    if (!labelBySig.has(k)) labelBySig.set(k, pair.labelName);
    for (const s of row) {
      if (!s.id || s.id === pair.specimen.id) continue;
      excludeIds.add(s.id); // 라벨·우측·미채택 왼쪽 — 표본만 표에 남김
    }
  }

  const forCluster = samples.filter((s) => !s.id || !excludeIds.has(s.id));
  const { rest, decimalRows } = splitDecimalClusters(clusterTextStyles(forCluster), existing);
  const styles = nameTextStyles(rest, existing);

  const used = new Set<string>();
  const unique = (n: string): string => {
    const base = n || 'text';
    if (!used.has(base)) {
      used.add(base);
      return base;
    }
    let i = 2;
    while (used.has(`${base}-${i}`)) i++;
    const u = `${base}-${i}`;
    used.add(u);
    return u;
  };

  for (const e of existing ?? []) used.add(e.name); // 예약 이름(§3.4 · §3.9)
  for (const s of styles) {
    if (s.boundStyleId) used.add(s.name);
  }

  let labeled = 0;
  let fallback = 0;
  for (const style of styles) {
    if (style.boundStyleId) continue;
    const label = labelBySig.get(sigKey(style));
    if (label) {
      style.name = unique(label);
      delete style.step; // 라벨 이름은 사용자가 지은 이름 — 역할 변수는 스타일 이름 전체(12.12 N-D2)
      labeled++;
    }
  }
  for (const style of styles) {
    if (style.boundStyleId) continue;
    if (labelBySig.has(sigKey(style))) continue;
    style.name = unique(style.name);
    fallback++;
  }

  return { styles, decimalRows, labeled, fallback };
}

const STYLE_BY_WEIGHT: Record<number, string> = {
  100: 'Thin',
  200: 'ExtraLight',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
  900: 'Black',
};

/** 굵기(+italic) → Figma fontName.style 문자열. splitWeightStyle(exporters)의 역방향. */
export function fontStyleForWeight(weight: number, italic = false): string {
  const base = STYLE_BY_WEIGHT[weight] ?? 'Regular';
  if (!italic) return base;
  return base === 'Regular' ? 'Italic' : `${base} Italic`;
}

interface RampEntry {
  name: string;
  fontSize: number;
  weight: number;
}

/** 선택이 없을 때 쓰는 기본 타입 램프 — KRDS PC 값(docs/text-style-krds.md §6). label 줄은 넣지 않는다
   (body/medium과 값이 같아 앵커 · 기존 스타일 연결이 모호해지므로). 줄 높이 150% · 자간 0. */
export const DEFAULT_TYPE_RAMP: readonly RampEntry[] = [
  { name: 'display/large', fontSize: 60, weight: 700 },
  { name: 'heading/large', fontSize: 32, weight: 700 },
  { name: 'heading/medium', fontSize: 24, weight: 700 },
  { name: 'heading/small', fontSize: 19, weight: 700 },
  { name: 'body/medium', fontSize: 17, weight: 400 },
  { name: 'body/small', fontSize: 15, weight: 400 },
];

/** 기본 램프 → 스펙(주어진 패밀리로). reserved(이 파일의 로컬 텍스트 스타일 이름)와 같은 이름은
   §3.4 강제 꼬리(`{분류}/{단계}-{크기}-w{굵기}-{줄높이}`, 그래도 겹치면 -2 · -3)로 피한다. */
export function rampToSpecs(family: string, reserved?: ReadonlySet<string> | readonly string[]): TextStyleSpec[] {
  const inputs: KrdsInput[] = DEFAULT_TYPE_RAMP.map((r) => ({
    fontSize: r.fontSize,
    lineHeight: r.fontSize * 1.5,
    lineHeightPercent: 150,
    letterSpacing: 0,
    family,
    style: fontStyleForWeight(r.weight, false),
    count: 0,
    uiCount: 0,
  }));
  const steps: string[] = [];
  const names = nameKrdsStyles(inputs, { reserved: new Set(reserved ?? []), path: 'scan', steps });
  return inputs.map((x, i) => ({
    name: names[i],
    ...(steps[i] ? { step: steps[i] } : {}),
    fontSize: x.fontSize,
    lineHeight: x.lineHeight,
    lineHeightPercent: 150,
    letterSpacing: 0,
    family,
    style: x.style,
    fontWeight: DEFAULT_TYPE_RAMP[i].weight,
  }));
}
