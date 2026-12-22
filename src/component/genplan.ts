/* ============================================================
   component/genplan.ts — 7단계 생성 승인 계획 · 체크 · 생성 기록(순수 · figma 의존 없음)
   docs/component-system/generator.md §3.3 ② · §4.5 "의존 계산" · §5.3 `CgGenRecord`(B.108 — CG8-D1–D6 · 1–9회차).
   - 의존 단위가 될 수 있는 후보 = 4단계 단일 목록 후보 + 3단계에서 받은 Set의 쓸 멤버(Q1 A).
   - 필요 조합은 자식 Set의 selected에 더하고, 바뀌는 것이 없을 때까지 되풀이(고정점 — 5회차).
   - 순환에 든 단위와 그 조상(전이)은 보류(체크 없음 · 요약에서 뺌 — Q5 A).
   ============================================================ */

import type { CgAnalysis, CgCandidate, LayerPath } from './model';
import { pathKey } from './scan';
import type { CgGenerationPlan, CgGenUnit, CgPlan } from './plan';
import { buildPlan, makeSetUnit, makeSingleUnit, singleList, swapOn, takenCombos } from './plan';
import type { CgKv } from './store';
import { setWithRoom } from './store';

/** 7단계 계획 — 단위(4단계 고른 것 + 강제 표시 의존) · 강제 · 보류(순환) · 의존 역방향. */
export interface ApprovePlan {
  plan: CgGenerationPlan;
  /** 4단계에서 고른 단위 id. */
  picked: string[];
  /** 강제 표시 의존(4단계에서 안 골랐는데 고른 단위가 기댐). */
  forced: string[];
  /** 순환 · 그 조상 — 체크 없음 · 실행 안 함(GEN-015). */
  held: string[];
  /** 단위 id → 그 단위에 바로 기대는 단위들. */
  parents: Record<string, string[]>;
}

/** 후보 경로 열쇠 → 그 후보가 될 단위 · 조합. */
function unitOfCandidates(a: CgAnalysis, p: CgPlan): Map<string, { unit: string; combo: string; make: () => CgGenUnit | null }> {
  const m = new Map<string, { unit: string; combo: string; make: () => CgGenUnit | null }>();
  a.groups.forEach((g, gi) => {
    const d = p.drafts[gi];
    if (!d || d.state !== 'yes' || !d.taken || d.kind === 'swap') return; // 받지 않음 · 정하지 않음 Set 멤버는 의존이 아님(Q1 A) · ⑥ 멤버는 링크 대상 아님(B.138)
    for (const f of takenCombos(d).found) m.set(pathKey(g.members[f.member]), { unit: `set:${d.key}`, combo: f.combo, make: () => makeSetUnit(a, g, d, []) });
  });
  const byKey = new Map(a.candidates.map((c) => [pathKey(c.path), c]));
  for (const s of singleList(a, p)) {
    const c = byKey.get(s.key);
    if (c && !m.has(s.key)) m.set(s.key, { unit: `single:${s.key}`, combo: '', make: () => makeSingleUnit(c) });
  }
  return m;
}

export function buildApprovePlan(a: CgAnalysis, p: CgPlan, analysisVersion: string): ApprovePlan {
  const base = buildPlan(a, p, analysisVersion);
  const units = new Map<string, CgGenUnit>(base.units.map((u) => [u.id, { ...u, variants: { ...u.variants, selected: [...u.variants.selected] } }]));
  const picked = base.units.map((u) => u.id);
  const forced: string[] = [];
  const cand = new Map<string, CgCandidate>(a.candidates.map((c) => [pathKey(c.path), c]));
  const unitOf = unitOfCandidates(a, p);
  // B.138 §3.9 ⑥ — 켠 swap 묶음의 멤버 자리에서 walk가 멈춘다(그 안은 부모 Variant 안 복제 그대로)
  const swapStop = new Set<string>();
  a.groups.forEach((g, gi) => { const d = p.drafts[gi]; if (d && swapOn(p, d)) for (const m of g.members) swapStop.add(pathKey(m)); });
  const pickedSet = new Set(picked);
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 1000) {
    changed = false;
    for (const u of [...units.values()]) {
      const links: NonNullable<CgGenUnit['links']> = [];
      const deps = new Set<string>();
      for (const mem of u.variants.members) {
        if (!u.variants.selected.includes(mem.combo)) continue;
        const root = mem.candidate;
        // B.138 §3.9 ⑤ — Icon 자리가 있는 단위: Icon 자리는 Icon Component가 맡고, 안쪽 후보는 켠 것만 링크(강제 의존 좁힘)
        const slotRels = new Set((u.iconSlots ?? []).map((sl) => pathKey(sl.path)));
        const narrow = slotRels.size > 0;
        if (u.groupKind === 'swap') continue; // ⑥ 자신은 Icon 자리 말고 링크하지 않음
        const walk = (paths: LayerPath[]): void => {
          for (const ch of paths) {
            const k = pathKey(ch);
            if (swapStop.has(k)) continue;
            if (narrow && slotRels.has(pathKey(ch.slice(root.length)))) continue;
            const info = unitOf.get(k);
            if (info && info.unit === u.id) continue; // 같은 Set의 다른 멤버 — 의존에서 뺌
            if (info && narrow && !pickedSet.has(info.unit)) { walk(cand.get(k)?.children ?? []); continue; }
            if (info) {
              let cu = units.get(info.unit);
              if (!cu) {
                const made = info.make();
                if (!made) continue;
                cu = made;
                units.set(cu.id, cu);
                forced.push(cu.id);
                if (cu.kind === 'set' && !cu.variants.selected.includes(cu.variants.defaultCombo)) cu.variants.selected.push(cu.variants.defaultCombo);
                changed = true;
              }
              if (cu.kind === 'set' && !cu.variants.selected.includes(info.combo)) { cu.variants.selected.push(info.combo); changed = true; }
              deps.add(cu.id);
              links.push({ combo: mem.combo, path: ch.slice(root.length), unit: cu.id, childCombo: info.combo });
              continue;
            }
            walk(cand.get(k)?.children ?? []);
          }
        };
        walk(cand.get(pathKey(root))?.children ?? []);
      }
      u.dependsOn = [...deps];
      u.links = links;
    }
  }
  // 조합 순서는 찾은 순서로 맞춘다(화면 · 배치가 흔들리지 않게)
  for (const u of units.values()) {
    const order = u.variants.members.map((m) => m.combo);
    u.variants.selected.sort((x, y) => order.indexOf(x) - order.indexOf(y));
  }
  const all = [...units.values()];
  const parents: Record<string, string[]> = {};
  for (const u of all) for (const d of u.dependsOn ?? []) (parents[d] ??= []).push(u.id);
  const held = cycleHeld(all, parents);
  return { plan: { ...base, units: all }, picked, forced, held, parents };
}

/** 순환에 든 단위(자기 자신에 닿음)와 그 조상(전이)을 찾는다. */
function cycleHeld(units: CgGenUnit[], parents: Record<string, string[]>): string[] {
  const byId = new Map(units.map((u) => [u.id, u]));
  const inCycle = new Set<string>();
  for (const u of units) {
    const seen = new Set<string>();
    const stack = [...(u.dependsOn ?? [])];
    while (stack.length) {
      const x = stack.pop()!;
      if (x === u.id) { inCycle.add(u.id); break; }
      if (seen.has(x)) continue;
      seen.add(x);
      stack.push(...(byId.get(x)?.dependsOn ?? []));
    }
  }
  const held = new Set(inCycle);
  const stack = [...inCycle];
  while (stack.length) for (const p of parents[stack.pop()!] ?? []) if (!held.has(p)) { held.add(p); stack.push(p); }
  return units.map((u) => u.id).filter((id) => held.has(id));
}

/** 필수 의존(전이 닫힘 — 3회차). */
export function depClosure(ap: ApprovePlan, id: string): string[] {
  const byId = new Map(ap.plan.units.map((u) => [u.id, u]));
  const out = new Set<string>();
  const stack = [...(byId.get(id)?.dependsOn ?? [])];
  while (stack.length) {
    const x = stack.pop()!;
    if (out.has(x) || x === id) continue;
    out.add(x);
    stack.push(...(byId.get(x)?.dependsOn ?? []));
  }
  return [...out];
}
/** 조상(전이). */
export function ancestors(ap: ApprovePlan, id: string): string[] {
  const out = new Set<string>();
  const stack = [...(ap.parents[id] ?? [])];
  while (stack.length) {
    const x = stack.pop()!;
    if (out.has(x) || x === id) continue;
    out.add(x);
    stack.push(...(ap.parents[x] ?? []));
  }
  return [...out];
}

export type Checks = Record<string, boolean>;
/** 켠 단위의 필수 의존(전이)을 모두 켠다(APPROVAL-010 · 6회차). */
function closeOn(ap: ApprovePlan, c: Checks): Checks {
  const held = new Set(ap.held);
  const out = { ...c };
  for (const u of ap.plan.units) if (out[u.id] && !held.has(u.id)) for (const d of depClosure(ap, u.id)) if (!held.has(d)) out[d] = true;
  return out;
}
/**
 * 7단계를 그릴 때마다 — 남은 단위의 체크는 되살리고(Q3 — 화면 메모리만), 새 단위는 처음 값
 * (고른 단위 = 켜짐 · 강제 의존 = 켠 조상이 있으면 켜짐), 마지막에 켠 단위의 필수 의존을 모두 켠다.
 */
export function initChecks(ap: ApprovePlan, prev: Checks | null): Checks {
  const held = new Set(ap.held);
  const picked = new Set(ap.picked);
  const c: Checks = {};
  for (const u of ap.plan.units) {
    if (held.has(u.id)) continue;
    c[u.id] = prev && u.id in prev ? prev[u.id] : picked.has(u.id);
  }
  return closeOn(ap, c);
}
/** 체크 누름 — 켜면 필수 의존(전이)도 켬. 켠 조상이 있는 자손을 끄면 그대로 두고 blocked(Toast — 2회차). */
export function toggleCheck(ap: ApprovePlan, c: Checks, id: string): { checks: Checks; blocked: boolean } {
  if (ap.held.includes(id) || !(id in c)) return { checks: c, blocked: false };
  if (c[id]) {
    if (ancestors(ap, id).some((x) => c[x])) return { checks: c, blocked: true };
    return { checks: { ...c, [id]: false }, blocked: false };
  }
  return { checks: closeOn(ap, { ...c, [id]: true }), blocked: false };
}
/** 요약 "만들 단위 {k}개 · 조합 {n}개" — 보류는 뺀다. */
export function approveSummary(ap: ApprovePlan, c: Checks): { k: number; n: number } {
  let k = 0, n = 0;
  for (const u of ap.plan.units) if (c[u.id]) { k++; n += u.kind === 'set' ? u.variants.selected.length : 1; }
  return { k, n };
}
/** [만들기] — approval을 체크로 확정(켬 = approved · 끔 = rejected — pending 없음). 보류는 넣지 않는다. */
export function finalizeApproval(ap: ApprovePlan, c: Checks, at: number): CgGenerationPlan {
  const held = new Set(ap.held);
  return { ...ap.plan, approval: ap.plan.units.filter((u) => !held.has(u.id)).map((u) => ({ unitId: u.id, state: c[u.id] ? 'approved' : 'rejected', at })) };
}
/** 실행 순서 — 승인된 단위만, 자식 먼저(GEN-011 · 012). */
export function runOrder(plan: CgGenerationPlan): CgGenUnit[] {
  const ok = new Set(plan.approval.filter((x) => x.state === 'approved').map((x) => x.unitId));
  const byId = new Map(plan.units.map((u) => [u.id, u]));
  const out: CgGenUnit[] = [];
  const done = new Set<string>();
  const visit = (id: string, path: Set<string>): void => {
    if (done.has(id) || path.has(id) || !ok.has(id)) return;
    path.add(id);
    for (const d of byId.get(id)?.dependsOn ?? []) visit(d, path);
    path.delete(id);
    done.add(id);
    const u = byId.get(id);
    if (u) out.push(u);
  };
  for (const u of plan.units) visit(u.id, new Set());
  return out;
}
/** Variant 이름 `속성=값, 속성=값`(GEN-019). */
export function variantName(u: CgGenUnit, combo: string): string {
  const idx = combo.split('.').map(Number);
  return u.properties.map((p, k) => `${p.name}=${p.values[idx[k]]?.name ?? ''}`).join(', ');
}

/* ---------- 생성 기록(§5.3 `CgGenRecord` — clientStorage) ---------- */
/** 결과 사유 — 화면 문구는 `cg.genReason.{code}`. */
export type GenReason = 'changed' | 'cancelHalf' | 'cancelNone' | 'hasInstance' | 'childFail' | 'save' | 'error' | 'deleteFail' | 'unclear' | 'mapChanged' | 'mapFail' | 'propChanged' | 'propFail' | 'verify';
/** B.112 G8 — 새 실행 시작 때 읽은 원본 후보 서명(이름 · 안쪽 레이어 수 — `sameAsSnapshot`과 같은 기준). */
export interface CgGenMemberSig { nodeId: string; name: string; layers: number }
export interface CgGenUnitRec { unitId: string; name: string; state: 'todo' | 'done' | 'failed' | 'held'; nodeIds: string[]; error?: GenReason; /** B.112 G8 — 없으면 B.112 전 기록(검사 없이 이어 감). */ sig?: CgGenMemberSig[] }
export type GenRunState = 'running' | 'done' | 'partial' | 'failed' | 'canceled';
export interface CgGenRecord {
  v: 1;
  runId: string;
  fileName: string;
  startedAt: number;
  savedAt: number;
  state: GenRunState;
  sectionId: string;
  sectionName: string;
  pageCreated: boolean;
  plan: CgGenerationPlan;
  /** 승인 단위만(rejected 없음) · 실행 순서. */
  units: CgGenUnitRec[];
  /** Section이 안 보여 다시 열 때 failed로 바꾼 기록(RA-D7) — 같은 이름의 다른 파일이었을 수 있어 Section이 보이면 running으로 되돌린다. */
  lostSection?: true;
}
export const CG_GEN_PREFIX = 'cg.gen/';
export const cgGenFilePrefix = (fileName: string): string => `${CG_GEN_PREFIX}${encodeURIComponent(fileName)}/`;
export const cgGenKey = (fileName: string, runId: string): string => `${cgGenFilePrefix(fileName)}${runId}`;
export const GEN_KEEP_MS = 30 * 24 * 3600 * 1000;

export function isGenRecord(x: unknown): x is CgGenRecord {
  const r = x as CgGenRecord;
  if (!(!!r && typeof r === 'object' && r.v === 1 && typeof r.runId === 'string' && typeof r.sectionId === 'string' && Array.isArray(r.units) && !!r.plan && Array.isArray(r.plan.units))) return false;
  // 항목 모양까지(RA-D8 ④) — 깨진 기록은 없는 기록과 같다.
  const obj = (u: unknown): u is Record<string, unknown> => !!u && typeof u === 'object';
  if (!r.units.every((u) => obj(u) && typeof u.unitId === 'string' && Array.isArray(u.nodeIds))) return false;
  return r.plan.units.every((u) => obj(u) && typeof u.id === 'string' && obj(u.variants) && Array.isArray((u.variants as { selected?: unknown }).selected));
}
/** 결과 줄 — 무리(성공 · 취소 · 실패) + 사유(성공 줄은 없음 — B.114 CG14-D3). */
export interface GenResLine { name: string; kind: 'ok' | 'cancel' | 'fail'; reason?: GenReason }
/**
 * 결과 요약(B.114 CG14-D2 · D3 — generator.md §3.3 ⑤ · ⑨). 성공 = done · 취소 = 사유 cancelHalf · cancelNone
 * · 실패 = 그 밖(held · save 포함). 사유가 없으면 todo는 cancelNone · 그 밖은 error.
 * 꼴: 성공 아닌 것 0 = done · 성공 0 = failed · 그 밖 partial. 줄 = 실패 → 취소 → 성공(같은 무리 안은 기록 순서).
 */
export function genResultSummary(rec: Pick<CgGenRecord, 'units'>): { ok: number; cancel: number; fail: number; form: 'done' | 'partial' | 'failed'; lines: GenResLine[] } {
  const ok: GenResLine[] = [];
  const cancel: GenResLine[] = [];
  const fail: GenResLine[] = [];
  for (const u of rec.units) {
    if (u.state === 'done') { ok.push({ name: u.name, kind: 'ok' }); continue; }
    const reason: GenReason = u.error ?? (u.state === 'todo' ? 'cancelNone' : 'error');
    if (reason === 'cancelHalf' || reason === 'cancelNone') cancel.push({ name: u.name, kind: 'cancel', reason });
    else fail.push({ name: u.name, kind: 'fail', reason });
  }
  const bad = cancel.length + fail.length;
  const form = bad === 0 ? 'done' : ok.length === 0 ? 'failed' : 'partial';
  return { ok: ok.length, cancel: cancel.length, fail: fail.length, form, lines: [...fail, ...cancel, ...ok] };
}
/** 복구 줄 i/m — i = done + failed · m = 승인 − held(7회차). */
export function genProgressOf(rec: Pick<CgGenRecord, 'units'>): { i: number; m: number } {
  const m = rec.units.filter((u) => u.state !== 'held').length;
  const i = rec.units.filter((u) => u.state === 'done' || u.state === 'failed').length;
  return { i, m };
}

/** 생성 기록 저장소 — 공간이 부족하면 다른 파일의 `cg.saved/` 분석 기록만 지우고 다시(§5.3 — cg.gen/은 자동으로 지우지 않음). */
export function createGenStore(kv: CgKv, now: () => number = () => Date.now()) {
  return {
    async save(rec: CgGenRecord): Promise<void> {
      await setWithRoom(kv, rec.fileName, cgGenKey(rec.fileName, rec.runId), { ...rec, savedAt: now() });
    },
    async list(fileName: string): Promise<CgGenRecord[]> {
      const out: CgGenRecord[] = [];
      for (const k of await kv.keysAsync()) {
        if (!k.startsWith(cgGenFilePrefix(fileName))) continue;
        const r = await kv.getAsync(k).catch(() => null);
        if (isGenRecord(r)) out.push(r);
      }
      return out.sort((x, y) => y.startedAt - x.startedAt);
    },
    async get(fileName: string, runId: string): Promise<CgGenRecord | null> {
      const r = await kv.getAsync(cgGenKey(fileName, runId)).catch(() => null);
      return isGenRecord(r) ? r : null;
    },
    async remove(fileName: string, runId: string): Promise<void> { await kv.deleteAsync(cgGenKey(fileName, runId)); },
    /** 끝난 기록(running 아님)은 30일 뒤 지운다(RECOVERY-015 — 열 때 정리). running은 지우지 않는다(RECOVERY-014). */
    async prune(fileName: string): Promise<void> {
      const t = now();
      for (const r of await this.list(fileName)) if (r.state !== 'running' && t - r.savedAt > GEN_KEEP_MS) await kv.deleteAsync(cgGenKey(fileName, r.runId)).catch(() => undefined);
    },
  };
}
