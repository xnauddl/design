/* ============================================================
   component/preview.ts — 2 미리보기 줄 켜기 · 불러올 때 정리 · 켠 Set 고치기(B.115 — generator.md §3.7 ③ · ④)
   순수: 계획(CgPlan)만 받아 새 계획을 돌려준다. 계획 모양은 바꾸지 않는다(§3.7 범위).
   ============================================================ */

import type { CgAnalysis, CgPeekFrame, CgPeekReason, FrameSnapshot } from './model';
import {
  initPlan, effectiveCombos, takenCombos, takeDraft, rejectDraft, setCheck, singleList, toggleSingle, toggleCombo, planTouched, rowLocks,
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
  if (unitId.startsWith('set:') || unitId.startsWith('swap:')) { // swap = B.138 §3.9 ⑥(초안 켬)
    const key = unitId.slice(unitId.indexOf(':') + 1);
    const d = p.drafts.find((x) => x.key === key);
    if (!d) return null;
    if (setOn(p, d)) return p;
    const q = turnOnSet(p, key);
    return q === p ? null : q;
  }
  const key = unitId.slice('single:'.length);
  if (rowLocks(a, p).singles.has(key)) return null; // B.138 — 잠긴 줄
  if (p.pickSingles.includes(key)) return p;
  if (!singleList(a, p).some((s) => s.key === key)) return null;
  return toggleSingle(p, key);
}
/** 아래 요약 "만들 단위 {k} · 조합 {n}" — 켠 Set + 켠 단일(강제 의존 빼고). */
export function previewSummary(a: CgAnalysis, p: CgPlan): { k: number; n: number } {
  let k = 0;
  let n = 0;
  const locks = rowLocks(a, p);
  for (const d of p.drafts) {
    const c = d.state === 'yes' && !locks.sets.has(d.key) ? effectiveCombos(p, d).length : 0;
    if (c) { k++; n += c; }
  }
  const list = new Set(singleList(a, p).map((s) => s.key));
  const s = p.pickSingles.filter((x) => list.has(x) && !locks.singles.has(x)).length;
  return { k: k + s, n: n + s };
}

/* ---------- B.137 처음 켬 · 그림 대상(generator.md §3.8 — CG37-D1 · D2) ---------- */
/**
 * 추천 계획 — 바탕 계획(기본 initPlan) 위에 바로 만들 수 있는 Set을 켠다(§3.8 ①).
 * 추천 = kind 'set' · 지금 입력 그대로 받기 검사 통과 · 찾은 조합 2개 이상(방어용). 단일 · 축 없음 · 막힌 묶음은 켜지 않는다.
 */
export function recommendPlan(snap: FrameSnapshot, a: CgAnalysis, base: CgPlan = initPlan(snap, a)): CgPlan {
  let p = base;
  // B.138 §3.9 ⑥ — swap 묶음 먼저(멤버 2+) · 그 안쪽 Set은 켜지 않는다
  base.drafts.forEach((d, gi) => {
    if (d.kind !== 'swap' || d.state === 'yes' || (a.groups[gi]?.members.length ?? 0) < 2) return;
    p = turnOnSet(p, d.key);
  });
  for (const d of base.drafts) {
    if (d.kind !== 'set' || d.state === 'yes') continue;
    if (rowLocks(a, p).sets.has(d.key)) continue;
    const q = turnOnSet(p, d.key);
    if (q !== p && (q.pickSets[d.key]?.length ?? 0) >= 2) p = q;
  }
  return p;
}
/** 순서와 상관없이 같게 — 객체 열쇠를 정렬해 문자열로. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v as Record<string, unknown>).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
/** 결정 칸만 — 계획 version · taken.version은 보지 않고 props · maps 없음 ≡ {}(§3.8 ① "같음"). */
function decisions(p: CgPlan): string {
  return stable({
    drafts: p.drafts.map((d) => (d.taken ? { ...d, taken: { ...d.taken, version: undefined } } : d)),
    pickSets: p.pickSets, pickSingles: p.pickSingles, props: p.props ?? {}, maps: p.maps ?? {},
  });
}
/** 두 계획의 결정이 같은가(§3.8 ① 다시 분석 확인). */
export function samePlanDecisions(x: CgPlan, y: CgPlan): boolean {
  return decisions(x) === decisions(y);
}
/** 다시 분석 전에 확인을 물을까 — 켜고 끈 것이 없거나 추천 계획과 같으면 묻지 않는다(§3.8 ①). */
export function needsReanalyzeConfirm(snap: FrameSnapshot, a: CgAnalysis, p: CgPlan): boolean {
  if (!planTouched(p)) return false;
  return !samePlanDecisions(p, recommendPlan(snap, a));
}

/** 그림 하나 — 노드 id · 이름표(null = 없음) · 흐림. */
export interface ThumbItem { id: string; label: string | null; dim: boolean }
/**
 * 줄의 그림 대상(§3.8 ② 그림 줄). pv = 켠 것으로 친 계획(꺼진 줄이면 planWithOn — 지금 화면 prevOf(id).p).
 * Set(받을 수 있음): 찾은 조합 순서 · 조합마다 쓰는 멤버 · 이름표 = 값 " · " · 지금 계획에서 켠 줄이 섞임이면 꺼진 조합 흐림.
 * Set(꺼져 있고 받을 수 없음): 멤버마다 · 이름표 = 레이어 이름. 단일: 하나 · 이름표 없음.
 */
export function thumbItems(snap: FrameSnapshot, a: CgAnalysis, now: CgPlan, pv: CgPlan | null, unitId: string): ThumbItem[] {
  const idOf = (path: number[]): string | null => snap.nodes.find((n) => n.path.length === path.length && n.path.every((x, i) => x === path[i]))?.id ?? null;
  const nameOf = (path: number[]): string => snap.nodes.find((n) => n.path.length === path.length && n.path.every((x, i) => x === path[i]))?.name ?? '';
  if (unitId.startsWith('swap:')) { // B.138 §3.9 ⑥ — 멤버마다 · 이름표 = 멤버 이름
    const g = a.groups[now.drafts.findIndex((x) => x.key === unitId.slice(5))];
    return (g?.members ?? []).flatMap((m) => { const id = idOf(m); return id ? [{ id, label: nameOf(m), dim: false }] : []; });
  }
  if (unitId.startsWith('set:')) {
    const key = unitId.slice(4);
    const gi = now.drafts.findIndex((x) => x.key === key);
    const g = a.groups[gi];
    if (!g) return [];
    const d = pv?.drafts.find((x) => x.key === key);
    if (d?.taken) {
      const nowD = now.drafts[gi];
      const on = nowD.state === 'yes' && nowD.taken ? new Set(effectiveCombos(now, nowD)) : null;
      return takenCombos(d).found.flatMap((f) => {
        const id = idOf(g.members[f.member]);
        return id ? [{ id, label: f.label.split(' / ').join(' · '), dim: !!on && !on.has(f.combo) }] : [];
      });
    }
    return g.members.flatMap((m) => { const id = idOf(m); return id ? [{ id, label: nameOf(m), dim: false }] : []; });
  }
  const key = unitId.slice('single:'.length);
  const c = a.candidates.find((x) => x.path.join('.') === key);
  const path = c?.path ?? null;
  const id = path ? idOf(path) : null;
  return id ? [{ id, label: null, dim: false }] : [];
}

/** B.163 — 2 미리보기 [Refresh]가 분석할 Frame과 고정 줄 위 안내(generator.md §3.12 ①). 단추와 줄이 같은 함수를 쓴다. */
export function refreshTarget(
  peek: { frame?: CgPeekFrame; reason?: CgPeekReason } | null,
  rootId: string,
): { id: string; frame: CgPeekFrame | null; note: 'other' | 'tooLarge' | null } {
  const f = peek?.frame;
  if (f && f.id !== rootId) return { id: f.id, frame: f, note: 'other' };
  if (!f && peek?.reason === 'tooMany') return { id: rootId, frame: null, note: 'tooLarge' };
  return { id: rootId, frame: null, note: null };
}
