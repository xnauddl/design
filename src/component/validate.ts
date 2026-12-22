/* ============================================================
   component/validate.ts — 받을 수 있는 조건 · 생성 계획 검사(순수)
   docs/component-system/generator.md §3.2 ④ "받을 수 있는 조건" · §7.1 "속성" · "조합" 줄(B.107a 범위).
   값 · 매핑 · 속성 레이어 · 승인 줄은 뒤 B(B.108+)에서 더한다.
   ============================================================ */

import type { CgGenerationPlan, GroupDraft } from './plan';
import { dupeCombos } from './plan';

/**
 * 받을 수 없는 까닭(화면 안내 키 — 먼저 걸린 하나만 보인다).
 * blocked = 받을 수 없는 묶음 · dupPick = 같은 조합에서 쓸 멤버를 덜 고름 · axisEmpty = 축 이름 빈칸 ·
 * badChar = `=` `,` 포함 · axisDup = 축 이름 겹침 · values = 값 이름이 비거나 겹침 · noDefault = 기본 Variant 없음.
 */
export type DraftIssue = 'blocked' | 'dupPick' | 'axisEmpty' | 'badChar' | 'axisDup' | 'values' | 'noDefault';

const BAD = /[=,]/;

export function validateDraft(d: GroupDraft): DraftIssue | null {
  if (d.kind === 'blocked') return 'blocked';
  if (d.kind === 'swap') return d.defaultMember >= 0 && d.defaultMember < d.byMember.length ? null : 'noDefault'; // B.138 §3.9 ⑥ — 축 · dupPick 건너뜀
  const dupes = dupeCombos(d);
  if (Object.entries(dupes).some(([c, ms]) => !ms.includes(d.use[c] ?? -1))) return 'dupPick';
  const names = d.axes.map((a) => a.name.name.trim());
  if (!d.axes.length || names.some((n) => !n)) return 'axisEmpty';
  if (d.axes.some((a) => BAD.test(a.name.name) || a.values.some((v) => BAD.test(v.name)))) return 'badChar';
  if (new Set(names).size !== names.length) return 'axisDup';
  for (const a of d.axes) {
    const vs = a.values.map((v) => v.name.trim());
    if (!vs.length || vs.some((v) => !v) || new Set(vs).size !== vs.length) return 'values';
  }
  if (!(d.defaultMember >= 0 && d.defaultMember < d.byMember.length)) return 'noDefault';
  return null;
}

export type PlanIssueCode = 'propName' | 'propBadChar' | 'propDup' | 'noValues' | 'valueName' | 'valueDup' | 'noDefault' | 'notFound' | 'dupCombo' | 'defaultOutside' | 'mapping';
export interface PlanIssue { unitId: string; code: PlanIssueCode }

/** §7.1 "속성" · "조합" · "매핑" 줄 — 오류가 없으면 빈 목록. mapIssues = 단위 id → 켠 오류 매핑 줄 수(B.109 · 5단계 표 계산). */
export function validatePlan(plan: CgGenerationPlan, mapIssues: Record<string, number> = {}): PlanIssue[] {
  const out: PlanIssue[] = [];
  for (const u of plan.units) {
    const push = (code: PlanIssueCode): void => { if (!out.some((x) => x.unitId === u.id && x.code === code)) out.push({ unitId: u.id, code }); };
    const names = [...u.properties, ...(u.props ?? [])].map((p) => p.name.trim());
    for (const p of u.properties) {
      if (!p.name.trim()) push('propName');
      if (BAD.test(p.name) || p.values.some((v) => BAD.test(v.name))) push('propBadChar');
      if (!p.values.length) push('noValues');
      const vs = p.values.map((v) => v.name.trim());
      if (vs.some((v) => !v)) push('valueName');
      if (new Set(vs).size !== vs.length) push('valueDup');
      if (!p.values.some((v) => v.id === p.defaultValueId)) push('noDefault');
    }
    for (const p of u.props ?? []) { if (!p.name.trim()) push('propName'); if (BAD.test(p.name)) push('propBadChar'); } // B.110 §7.1
    if (new Set(names).size !== names.length) push('propDup');
    const v = u.variants;
    const found = new Set(v.members.map((m) => m.combo));
    if (found.size !== v.members.length) push('dupCombo');
    if (v.selected.some((c) => !found.has(c))) push('notFound');
    if (!v.selected.includes(v.defaultCombo)) push('defaultOutside');
    if ((mapIssues[u.id] ?? 0) > 0) push('mapping');
  }
  return out;
}
