/* ============================================================
   component/preview.ts — 2 미리보기 줄 켜기 · 불러올 때 정리 · 켠 Set 고치기(B.115 — generator.md §3.7 ③ · ④)
   순수: 계획(CgPlan)만 받아 새 계획을 돌려준다. 계획 모양은 바꾸지 않는다(§3.7 범위).
   ============================================================ */

import type { CgAnalysis } from './model';
import {
  effectiveCombos, takenCombos, takeDraft, rejectDraft, setCheck, singleList, toggleSingle, toggleCombo,
  type CgPlan, type GroupDraft,
} from './plan';
import { validateDraft } from './validate';

/** 줄이 켜졌나 — 받음이고 만들 조합이 있으면(일부면 섞임 — 켬으로 셈). */
export function setOn(p: CgPlan, d: GroupDraft): boolean {
  return d.state === 'yes' && effectiveCombos(p, d).length > 0;
}
/** 켠 Set 중 지금 입력이 받기 검사를 못 통과하는 것("구성에서 고칠 것" — §3.7 ④). */
export function fixKeys(p: CgPlan): string[] {
  return p.drafts.filter((d) => d.kind !== 'blocked' && setOn(p, d) && validateDraft(d)).map((d) => d.key);
}
/** 받고 찾은 조합 전체를 고른다(검사 실패면 그대로). */
function turnOnSet(p: CgPlan, key: string): CgPlan {
  const d = p.drafts.find((x) => x.key === key);
  if (!d || d.kind === 'blocked' || validateDraft(d)) return p;
  const q = takeDraft(p, key);
  const d2 = q.drafts.find((x) => x.key === key)!;
  return { ...q, pickSets: { ...q.pickSets, [key]: takenCombos(d2).found.map((f) => f.combo) } };
}
/**
 * 목록 줄 체크(CG15-D3) — 끔 → 받기(지금 입력값으로 늘 다시) + 찾은 조합 전체 · 켬 → 받지 않음 · 섞임 → 전체.
 * 받기 검사를 못 통과하면 그대로(잠금 — 화면이 툴팁).
 */
export function togglePreviewSet(p: CgPlan, key: string): CgPlan {
  const d = p.drafts.find((x) => x.key === key);
  if (!d || d.kind === 'blocked') return p;
  if (!setOn(p, d)) return turnOnSet(p, key);
  if (setCheck(p, d) === 'mixed') return { ...p, pickSets: { ...p.pickSets, [key]: takenCombos(d).found.map((f) => f.combo) } };
  return rejectDraft(p, key);
}
/** 「구성」 만들 조합 체크 — 마지막 조합을 끄면 받지 않음(§3.7 ③ "받음 · 만들 조합 0 정리"). */
export function togglePreviewCombo(p: CgPlan, key: string, combo: string): CgPlan {
  const q = toggleCombo(p, key, combo);
  const d = q.drafts.find((x) => x.key === key);
  return d && d.state === 'yes' && effectiveCombos(q, d).length === 0 ? rejectDraft(q, key) : q;
}
/** 켠 Set을 고친 뒤 — 받기 검사를 통과하면 바로 받은 값에 반영(고른 조합 그대로 · 버전 오름). 못 통과하면 받은 값 그대로. */
export function syncOnSet(p: CgPlan, key: string): CgPlan {
  const d = p.drafts.find((x) => x.key === key);
  if (!d || !setOn(p, d) || validateDraft(d)) return p;
  return takeDraft(p, key);
}
/**
 * 불러올 때 정리 — 받음인데 만들 조합 0인 묶음은 받지 않음으로(메모리만 · 버전 · 저장 그대로 — §3.7 범위 · ③).
 * 바꿀 것이 없으면 같은 객체.
 */
export function normalizeLoaded(p: CgPlan): CgPlan {
  const stale = p.drafts.filter((d) => d.state === 'yes' && effectiveCombos(p, d).length === 0).map((d) => d.key);
  if (!stale.length) return p;
  const drop = new Set(stale);
  const pickSets = Object.fromEntries(Object.entries(p.pickSets).filter(([k]) => !drop.has(k)));
  const drafts = p.drafts.map((d) => {
    if (!drop.has(d.key)) return d;
    const { taken: _t, ...r } = d;
    return { ...r, state: 'no' as const };
  });
  return { ...p, drafts, pickSets };
}
/** 단위 id(`set:{key}` · `single:{key}`)를 켠 계획 — 이미 켜져 있으면 그대로, 켤 수 없으면 null(§3.7 ③ 예고 계산). */
export function planWithOn(a: CgAnalysis, p: CgPlan, unitId: string): CgPlan | null {
  if (unitId.startsWith('set:')) {
    const key = unitId.slice(4);
    const d = p.drafts.find((x) => x.key === key);
    if (!d) return null;
    if (setOn(p, d)) return p;
    const q = turnOnSet(p, key);
    return q === p ? null : q;
  }
  const key = unitId.slice('single:'.length);
  if (p.pickSingles.includes(key)) return p;
  if (!singleList(a, p).some((s) => s.key === key)) return null;
  return toggleSingle(p, key);
}
/** 아래 요약 "만들 단위 {k} · 조합 {n}" — 켠 Set + 켠 단일(강제 의존 빼고). */
export function previewSummary(a: CgAnalysis, p: CgPlan): { k: number; n: number } {
  let k = 0;
  let n = 0;
  for (const d of p.drafts) {
    const c = d.state === 'yes' ? effectiveCombos(p, d).length : 0;
    if (c) { k++; n += c; }
  }
  const list = new Set(singleList(a, p).map((s) => s.key));
  const s = p.pickSingles.filter((x) => list.has(x)).length;
  return { k: k + s, n: n + s };
}
