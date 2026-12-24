/* ============================================================
   component/applyplan.ts — 8단계 적용 목록 · 안쪽 대상 · 자동 조합 · 결과 세기 · 적용 기록(순수 · figma 의존 없음)
   docs/component-system/generator.md §3.6 · §8.1 · §8.2 · §8.4(B.111 — CG11-D1–D5 · CG11-Q1–Q5).
   - 줄 = 생성 원본(기본 켬) → 넣은 대상(넣은 순서). 넣은 대상도 처음 켬(Q1 A).
   - "켠 줄" = 체크 켬 · nested 말고 제외 사유 없음. 켠 줄의 자손은 nested(가장 바깥 켠 줄만 남음).
   - 결과: 성공 · 취소 · 실패(0 칸 뺌) · 줄 실패 → 취소 → 성공(B.114와 같은 꼴).
   ============================================================ */

import type { CgKv } from './store';
import { setWithRoom } from './store';

/** 제외 사유(§8.2 — 위에서부터 먼저 맞는 하나). 화면 문구 `cg.applyEx.{code}`. */
export type ApplyExclude =
  | 'gone' | 'container' | 'applied' | 'isInstance' | 'inComponent' | 'inInstance'
  | 'hidden' | 'locked' | 'nested' | 'noMatch' | 'structure' | 'layout' | 'values' | 'vars' | 'iconMissing';
export type ApplySource = 'gen' | 'selection' | 'manual';
/** 대상에 둘 수 있는 Component(구조 지문이 같은 것만 — §3.6 ④). */
export interface ApplyOption { unitId: string; combo: string; label: string; isDefault: boolean; /** 이 대상 자신이 그 Variant의 생성 원본. */ own: boolean }
/** 코드 쪽 검사 결과 — 한 대상. */
export interface ApplyCheck {
  nodeId: string;
  name: string;
  /** 조상 id(가까운 것부터) — 안쪽 대상 계산(§3.6 ③). */
  anc: string[];
  /** 고른 Component(없으면 null — noMatch). */
  unitId: string | null;
  combo: string | null;
  label: string;
  /** nested를 뺀 제외 사유(없으면 null). */
  ex: ApplyExclude | null;
  options: ApplyOption[];
}
/** 8단계 목록 줄(화면 메모리 — 저장하지 않음). */
export interface ApplyRow extends ApplyCheck { source: ApplySource; on: boolean }

/** 같은 Set 묶음 멤버의 조합 힌트(ⓑ — 화면 계획에서 계산, 코드가 생성 기록과 같을 때만 씀 · §8.1). */
export interface ApplyHint { unitId: string; combo: string; /** 그 묶음의 찾은 멤버 "nodeId=combo"를 정렬해 이은 것. */ sig: string }
export const hintSig = (members: readonly { nodeId: string; combo: string }[]): string => members.map((m) => `${m.nodeId}=${m.combo}`).sort().join('|');

/**
 * 자동 조합(§3.6 ⑤ B): ⓐ 생성 원본 = 자기 Variant → ⓑ 힌트(같은 조합 멤버)가 맞으면 그 조합 → ⓒ 실행 순서 첫 단위의 기본 Variant
 * · 기본이 맞지 않으면 그 Set의 맞는 첫 Variant. options는 실행 순서 · Set 안 순서로 온다.
 */
export function autoOption(options: readonly ApplyOption[], hint?: { unitId: string; combo: string } | null): ApplyOption | null {
  const own = options.find((o) => o.own);
  if (own) return own;
  if (hint) { const h = options.find((o) => o.unitId === hint.unitId && o.combo === hint.combo); if (h) return h; }
  if (!options.length) return null;
  const first = options[0].unitId;
  return options.find((o) => o.unitId === first && o.isDefault) ?? options[0];
}

/** 켠 줄(체크 켬 · nested 말고 제외 사유 없음) — 가장 바깥부터. 반환: nodeId → 감싸는 켠 줄 이름(nested). */
export function nestedOf(rows: readonly ApplyRow[]): Map<string, string> {
  const out = new Map<string, string>();
  const byId = new Map(rows.map((r) => [r.nodeId, r]));
  const order = [...rows].sort((a, b) => a.anc.length - b.anc.length);
  const live = new Set<string>(); // 켠 줄 중 nested가 아닌 것
  for (const r of order) {
    const up = r.anc.map((id) => byId.get(id)).find((x) => x && live.has(x.nodeId));
    if (up) { out.set(r.nodeId, up.name); continue; }
    if (r.on && !r.ex) live.add(r.nodeId);
  }
  return out;
}
/** 줄의 최종 제외 사유(nested 포함). */
export function rowExclude(r: ApplyRow, nested: ReadonlyMap<string, string>): ApplyExclude | null {
  return r.ex ?? (nested.has(r.nodeId) ? 'nested' : null);
}
/** 머리 "켬 {a} · 제외 {x}" · 실행할 줄. */
export function applyCounts(rows: readonly ApplyRow[]): { a: number; x: number; run: ApplyRow[] } {
  const nested = nestedOf(rows);
  let x = 0;
  const run: ApplyRow[] = [];
  for (const r of rows) {
    if (rowExclude(r, nested)) { x++; continue; }
    if (r.on) run.push(r);
  }
  return { a: run.length, x, run };
}
/** 목록에 줄 더하기 — 이미 있는 노드는 건너뜀(§3.6 ⑤). 반환 added = 새로 넣은 수. */
export function addRows(rows: readonly ApplyRow[], add: readonly ApplyRow[]): { rows: ApplyRow[]; added: number } {
  const have = new Set(rows.map((r) => r.nodeId));
  const fresh = add.filter((r) => !have.has(r.nodeId) && (have.add(r.nodeId), true));
  return { rows: [...rows, ...fresh], added: fresh.length };
}
/** 다시 검사한 결과를 목록에 반영(체크 · 출처는 그대로). 검사 결과에 없는 줄은 그대로 둔다. */
export function mergeChecks(rows: readonly ApplyRow[], checks: readonly ApplyCheck[]): ApplyRow[] {
  const by = new Map(checks.map((c) => [c.nodeId, c]));
  return rows.map((r) => { const c = by.get(r.nodeId); return c ? { ...r, ...c } : r; });
}
/** 체크 바꾸기 — 제외 줄(nested 포함)은 바꾸지 않음. */
export function toggleApplyRow(rows: readonly ApplyRow[], nodeId: string): ApplyRow[] {
  const nested = nestedOf(rows);
  return rows.map((r) => (r.nodeId === nodeId && !rowExclude(r, nested) ? { ...r, on: !r.on } : r));
}

/* ---------- 결과(§3.6 ⑦) ---------- */
/** 결과 사유 — 화면 문구 `cg.applyReason.{code}`. */
export type ApplyReason = 'changed' | 'kept' | 'restored' | 'restore' | 'save' | 'cancel' | 'error';
export type ApplyTargetState = 'todo' | 'done' | 'failed' | 'restore' | 'canceled' | 'reverted';
export interface ApplyTargetRec {
  originalId: string;
  instanceId: string | null;
  name: string;
  state: ApplyTargetState;
  /** 원본을 숨기기 전 보임 값(되돌릴 때 이 값으로). */
  originalVisible: boolean;
  error?: ApplyReason;
  /** 원본이 숨겨지고 Instance가 남은 채 기록 저장만 실패 — [원본 되돌리기] 대상(§3.6 ⑦ · ⑧). */
  hiddenLeft?: boolean;
}
export interface ApplyResLine { name: string; kind: 'ok' | 'cancel' | 'fail'; reason?: ApplyReason }
export interface ApplySummary { form: 'done' | 'partial' | 'failed'; ok: number; cancel: number; fail: number; lines: ApplyResLine[]; revertable: number }
export function applySummary(targets: readonly ApplyTargetRec[]): ApplySummary {
  const ok: ApplyResLine[] = [];
  const cancel: ApplyResLine[] = [];
  const fail: ApplyResLine[] = [];
  for (const t of targets) {
    if (t.state === 'done' || t.state === 'reverted') { ok.push({ name: t.name, kind: 'ok' }); continue; }
    if (t.state === 'canceled' || t.state === 'todo') { cancel.push({ name: t.name, kind: 'cancel', reason: 'cancel' }); continue; }
    fail.push({ name: t.name, kind: 'fail', reason: t.error ?? (t.state === 'restore' ? 'restore' : 'error') });
  }
  const bad = cancel.length + fail.length;
  return {
    form: bad === 0 ? 'done' : ok.length === 0 ? 'failed' : 'partial',
    ok: ok.length, cancel: cancel.length, fail: fail.length,
    lines: [...fail, ...cancel, ...ok],
    revertable: revertTargets(targets).length,
  };
}
/**
 * 되돌릴 대상 = 이번 적용으로 Instance가 남은 대상 — 성공 + 기록 저장만 실패(원본 숨김) + 복구 필요(원본 복구 미확인 · Instance 남김)
 * — 이미 되돌린 것은 뺌(§3.6 ⑧). 결과 꼴(완료 · 부분 · 실패)과 상관없이 하나라도 있으면 [원본 되돌리기]를 둔다.
 */
export function revertTargets<T extends ApplyTargetRec>(targets: readonly T[]): T[] {
  return targets.filter((t) => t.state !== 'reverted' && (t.state === 'done' || t.state === 'restore' || !!t.hiddenLeft));
}

/* ---------- 적용 기록(§8.4 `CgApplyRecord` — clientStorage) ---------- */
export type ApplyRunState = 'running' | 'done' | 'partial' | 'failed' | 'canceled';
export interface CgApplyRecord {
  v: 1;
  applyRunId: string;
  generationRunId: string;
  fileName: string;
  startedAt: number;
  savedAt: number;
  state: ApplyRunState;
  targets: ApplyTargetRec[];
}
export const CG_APPLY_PREFIX = 'cg.apply/';
export const cgApplyFilePrefix = (fileName: string): string => `${CG_APPLY_PREFIX}${encodeURIComponent(fileName)}/`;
export const cgApplyKey = (fileName: string, applyRunId: string): string => `${cgApplyFilePrefix(fileName)}${applyRunId}`;
export const APPLY_KEEP_MS = 30 * 24 * 3600 * 1000;
export function isApplyRecord(x: unknown): x is CgApplyRecord {
  const r = x as CgApplyRecord;
  return !!r && typeof r === 'object' && r.v === 1 && typeof r.applyRunId === 'string' && Array.isArray(r.targets) && r.targets.every((t) => !!t && typeof t === 'object'); // 항목도(RA-D8 ④)
}
/** 적용 기록 저장소 — 공간이 부족하면 다른 파일의 `cg.saved/`만 지우고 다시(§8.4 — cg.gen/ · cg.apply/는 자동으로 지우지 않음). */
export function createApplyStore(kv: CgKv, now: () => number = () => Date.now()) {
  return {
    async save(rec: CgApplyRecord): Promise<void> {
      await setWithRoom(kv, rec.fileName, cgApplyKey(rec.fileName, rec.applyRunId), { ...rec, savedAt: now() });
    },
    async list(fileName: string): Promise<CgApplyRecord[]> {
      const out: CgApplyRecord[] = [];
      for (const k of await kv.keysAsync()) {
        if (!k.startsWith(cgApplyFilePrefix(fileName))) continue;
        const r = await kv.getAsync(k).catch(() => null);
        if (isApplyRecord(r)) out.push(r);
      }
      return out.sort((x, y) => y.startedAt - x.startedAt);
    },
    /** 끝난 기록(running 아님)은 30일 뒤 지운다(§8.4 — cg.gen/과 같은 보관). */
    async prune(fileName: string): Promise<void> {
      const t = now();
      for (const r of await this.list(fileName)) if (r.state !== 'running' && t - r.savedAt > APPLY_KEEP_MS) await kv.deleteAsync(cgApplyKey(fileName, r.applyRunId)).catch(() => undefined);
    },
  };
}

/* ---------- 파일 루트 적용 기록 `dsl.cg.journal`(§8.3 — 진행 중인 대상만) ---------- */
export type JournalState = 'started' | 'placed' | 'linked' | 'hidden';
export interface JournalEntry { runId: string; originalId: string; instanceId: string | null; state: JournalState; originalVisible: boolean; name: string; /** B.159 §3.11 ⑥ — 루트 크기를 비교하지 않을 축(swap 멤버만). */ sizeFree?: { w: boolean; h: boolean } }
export function parseJournal(raw: string): JournalEntry[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.filter((e): e is JournalEntry => !!e && typeof e === 'object' && typeof (e as JournalEntry).originalId === 'string') : [];
  } catch { return []; }
}
export const putJournal = (list: readonly JournalEntry[], e: JournalEntry): JournalEntry[] => [...list.filter((x) => x.originalId !== e.originalId), e];
export const dropJournal = (list: readonly JournalEntry[], originalId: string): JournalEntry[] => list.filter((x) => x.originalId !== originalId);

/* ---------- 끝나지 않은 적용(§3.6 ⑨ · §8.4) ---------- */
/** 줄 종류 — 화면 상태 말 `cg.applyRec.{kind}` · 버튼. */
export type ApplyRecKind = 'instOnly' | 'hiddenUnchecked' | 'manual';
export interface ApplyRecRow { originalId: string; instanceId: string | null; name: string; kind: ApplyRecKind }
/** 노드 상태 → 줄(또는 기록만 지움 'drop'). 노드를 읽은 결과만 받는다(순수). */
export function recoveryKind(x: {
  journal: JournalState | null;
  originalAlive: boolean; originalVisible: boolean;
  instanceAlive: boolean;
  /** 원본의 replacedBy가 이 Instance를 가리킴. */
  mutual: boolean;
}): ApplyRecKind | 'drop' | 'none' {
  if (!x.originalAlive) return x.journal ? 'drop' : 'none'; // 노드가 없으면 기록만(§8.4)
  if (x.originalVisible && !x.instanceAlive) return x.journal ? 'drop' : 'none'; // 되돌리기가 끝났는데 기록만 남음
  if (x.journal === 'hidden') return x.instanceAlive ? 'hiddenUnchecked' : 'manual';
  if (x.journal) return x.originalVisible ? 'instOnly' : 'manual'; // started · placed · linked — 원본 보임
  // 적용 기록에 없는 Instance(⌘Z 등) — 원본 보이고 상호 기록이 아니면 지우기 제안, 원본 숨김 + 상호 아님이면 직접 확인
  if (x.mutual) return 'none';
  return x.originalVisible ? 'instOnly' : 'manual';
}
