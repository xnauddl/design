/**
 * 무료 — 후보가 없는 값은 연결할 때 Global로 만든다(ia-v4 §2.9c — B.69). 순수 함수만(figma 없음).
 * - 찾기 응답 전: 만들 값 후보의 이름을 만들기 화면과 같은 규칙으로 짓는다(`nameCreateCandidates`).
 * - 이름 → 토큰: 찾기의 파일 대조(`variables.ts` `plannedGlobalNames`)와 실제 연결의 만들기(`createTokens`)가 같은 토큰을 쓴다(`createDraftTokens`).
 */
import { nameColorsByHue } from './colorName';
import { alphaPct, type DraftToken, type SourceField, type TokenCategory } from './tokens';
import type { BindCandidate, CreateSpec } from '../shared/messages';

/** 만들 값 항목 — 후보 또는 `APPLY_SELECTED` 항목(만들 이름 + 만들 값). */
export interface CreateItem {
  variableName: string;
  create: CreateSpec;
}

/**
 * 만들 값 후보의 이름(§2.9c "이름" — 만들기 화면 `huefyTokenColors`와 같은 규칙). 색은 이번 만들 색 전체로 한 번 `nameColorsByHue`
 * (불투명 먼저 · 겹치면 반 단계 · 반투명은 `-a{투명도}` 꼬리), 숫자는 `bind.ts`가 실은 `{그룹}/{값}` 그대로. 같은 값의 후보는 같은 이름.
 */
export function nameCreateCandidates(cands: BindCandidate[]): void {
  const colors = cands.filter((c) => c.create && c.resolvedType === 'COLOR' && typeof c.create.value === 'string');
  if (!colors.length) return;
  const opaqueFirst = [...colors.filter((c) => c.create!.alpha == null), ...colors.filter((c) => c.create!.alpha != null)];
  const hexOf = (c: BindCandidate): string => (c.create!.value as string).toLowerCase();
  const uniq = [...new Set(opaqueFirst.map(hexOf))];
  const opaqueCount = new Set(colors.filter((c) => c.create!.alpha == null).map(hexOf)).size;
  const names = nameColorsByHue(uniq, opaqueCount);
  const nameOf = new Map(uniq.map((h, i) => [h, names[i]]));
  for (const c of colors) {
    const base = nameOf.get(hexOf(c));
    const a = c.create!.alpha;
    if (base) c.variableName = a != null && a < 1 ? `${base}-a${alphaPct(a)}` : base;
  }
}

/** 숫자 종류 → 토큰 분류(§2.9c "넘기는 토큰"). */
const NUM_CATEGORY: Record<string, TokenCategory> = { gap: 'gap', radius: 'radius', size: 'size', stroke: 'strokeWidth', opacity: 'opacity' };

/**
 * 만들 이름마다 `DraftToken` 하나(§2.9c "넘기는 토큰(D1)"). `uses`는 (쓰임, 배경) 쌍마다 한 항목 — 추출이 쓰임을 묶는 것과 같다(`extract.ts`).
 * `uses`가 있어야 `createTokens`가 같은 값 재사용 · 이름 덮지 않음을 한다(없으면 같은 이름의 기존 Global 값을 덮어쓴다).
 */
export function createDraftTokens(items: readonly CreateItem[]): DraftToken[] {
  const byName = new Map<string, CreateItem[]>();
  for (const it of items) {
    const arr = byName.get(it.variableName);
    if (arr) arr.push(it);
    else byName.set(it.variableName, [it]);
  }
  const out: DraftToken[] = [];
  for (const [name, list] of byName) {
    const first = list[0].create;
    const color = typeof first.value === 'string';
    const sources = [...new Set(list.map((it) => it.create.source))] as SourceField[];
    const category: TokenCategory = color ? (sources.every((s) => s === 'effectColor') ? 'effectColor' : 'color') : NUM_CATEGORY[first.kind] ?? 'gap';
    const freeBy: Record<string, number> = {};
    const uses = new Map<string, NonNullable<DraftToken['uses']>[number]>();
    for (const { create: c } of list) {
      freeBy[c.by] = (freeBy[c.by] ?? 0) + 1;
      const useName = color ? `color/${c.usage}` : c.usage;
      const k = `${useName}\u0000${c.bg ?? ''}`;
      let u = uses.get(k);
      if (!u) uses.set(k, (u = { name: useName, count: 0, free: 0, keys: [], by: {}, ...(c.bg ? { bg: c.bg } : {}) }));
      u.count++;
      u.free = (u.free ?? 0) + 1;
      if (!u.keys!.includes(c.by)) u.keys!.push(c.by);
      u.by![c.by] = (u.by![c.by] ?? 0) + 1;
    }
    out.push({
      name,
      category,
      sources,
      value: first.value,
      ...(first.alpha != null && first.alpha < 1 ? { alpha: first.alpha } : {}),
      count: list.length,
      uses: [...uses.values()],
      freeBy,
    });
  }
  return out;
}
