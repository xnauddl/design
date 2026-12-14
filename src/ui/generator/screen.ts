/* ============================================================
   ui/generator/screen.ts — 도구 탭 "컴포넌트 만들기" 1단계 분석 · 2단계 결과(B.106) · 3단계 검토 · 4단계 범위(B.107a)
   docs/component-system/generator.md §3.1 · §3.2 — 분석 · 제안 · 계획(화면 메모리만 — CG7-D5). 만들기 · 적용은 B.108+.
   상태는 여기서 들고, 공통(보내기 · 오류 상자 · 쓰기 잠금 · 탭 상태)은 ui.ts가 ctx로 넘긴다.
   ============================================================ */

import type { UiToCode, CodeToUi } from '../../shared/messages';
import type { CgAnalysis, CgEvidence, CgGroup, CgPeekFrame, CgPeekReason, FrameSnapshot, LayerPath } from '../../component/model';
import { BOUND_GROUPS, boundSummary, candidateNameHint, summaryCounts, treeRows, type TreeMark, type TreeTail } from '../../component/analyze';
import { pathKey } from '../../component/scan';
import {
  initPlan, planTouched, dupeCombos, comboKey, setAxisName, setValueName, setDefault, setUse, takeDraft, rejectDraft,
  takenCombos, effectiveCombos, setCheck, toggleSet, toggleCombo, comboLocked, singleList, toggleSingle, scopeSummary,
  type CgPlan, type GroupDraft, type SingleTag,
} from '../../component/plan';
import { validateDraft, validatePlan, type PlanIssue } from '../../component/validate';
import { buildApprovePlan, initChecks, toggleCheck, approveSummary, finalizeApproval, type ApprovePlan, type Checks } from '../../component/genplan';
import type { GenLine, GenOutcome, GenRecoveryRow } from '../../component/generate';
import { mapTables, mapSummary, mapIssues, mappingsOf, unitCounts, pickVar, toggleRow, showKey, isMapError, type MapUnitTable, type MappingRow } from '../../component/mapplan';
import { propTables, propSummary, propCounts, compPropsOf, toggleProp, renameProp, type PropUnitTable, type PropRow } from '../../component/propplan';
import type { VarInfo } from '../../lib/sameValue';
import { variantName } from '../../component/genplan';
import {
  addRows, applyCounts, hintSig, mergeChecks, nestedOf, rowExclude, toggleApplyRow,
  type ApplyExclude, type ApplyHint, type ApplyRecRow, type ApplyRow, type ApplySource, type ApplyCheck,
} from '../../component/applyplan';
import type { ApplyOutcome, RevertLine } from '../../component/apply';

export interface CgCtx {
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** 보내고 reqId를 돌려준다. quiet = 조용한 읽기(진행 테두리 · [다시 시도] 대상 밖). */
  send: (msg: UiToCode, quiet: boolean) => number;
  writeLockReason: () => string | null;
  /** 도구 탭이 보이고 · 이 화면이고 · 최소화가 아님. */
  visible: () => boolean;
  /** 공통 오류 상자(빨강 띠 + [다시 시도] — C-D14). */
  showError: (slotId: string, raw: string, onRetry: () => void) => void;
  dropError: (slotId: string) => void;
  /** 상태 자리에 주황 안내(쓰기 잠금 사유). */
  setWarn: (slotId: string, text: string) => void;
  /** 상태 자리에 회색 정보 띠(B.107b 불러옴 — 오류 아님). */
  setInfo: (slotId: string, text: string) => void;
  /** 단계가 바뀔 때 — 창 스크롤을 단계 열쇠로 기억 · 되살림. */
  switchStep: (apply: () => void) => void;
  /** 확인 상자 — [취소] [ok](§3.2 ⑥ 다시 분석 확인). */
  confirm: (text: string, ok: string, onOk: () => void) => void;
  /** 둘 중 하나 — [a] [b(주)] · 닫기 = b(B.108 취소 뒤 묻기 — [모두 되돌리기] [남기기]). */
  choose: (text: string, a: string, b: string, onA: () => void, onB: () => void) => void;
  /** Toast(B.108 자손 끔 — "하위 컴포넌트가 필요해요"). */
  toast: (text: string) => void;
}
/** 8 적용은 7단계 결과(성공 ≥ 1) 뒤에만(B.111 CG11-D3). */
export type CgStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

type Slot = 'cgStatus' | 'cgStatus2';
type PlanSlot = 'cgStatus3' | 'cgStatus4' | 'cgStatus5' | 'cgStatus6';
const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
const MARK: Record<TreeMark, string> = { frame: '▢', text: 'T', instance: '◇', image: '▣', other: '·' };

export function createGenerator(ctx: CgCtx) {
  const { t } = ctx;
  let step: CgStep = 1;
  /** 3 · 4단계 하위 화면의 묶음 열쇠(null = 목록). */
  let sub: string | null = null;
  /** 3 · 4단계 계획(화면 메모리 — 분석 결과가 오면 새로 시작). */
  let plan: CgPlan | null = null;
  let peekReq = 0;
  /** null = 첫 답을 기다리는 중. */
  let peek: { frame?: CgPeekFrame; reason?: CgPeekReason } | null = null;
  let peekDeferred = false;
  /** 지금 분석 번호(0 = 분석 중 아님) · 그 분석의 상태 자리 · 1단계에서 고정한 줄. */
  let analyzeReq = 0;
  let analyzeSlot: Slot = 'cgStatus';
  let frozen: CgPeekFrame | null = null;
  let result: { snapshot: FrameSnapshot; analysis: CgAnalysis } | null = null;
  /** 결과 DOM을 그린 결과(같으면 다시 짓지 않음 — 안쪽 스크롤 유지). */
  let drawn: { snapshot: FrameSnapshot; analysis: CgAnalysis } | null = null;
  /** 1단계 오류 상자가 가리키는 Frame. */
  let errFrameId: string | null = null;
  const inner = { tree: 0, cands: 0 };
  /* ---------- 저장 · 복구(B.107b — generator.md §3.2 ⑧) ---------- */
  /** 지금 결과의 분석 버전(CG_ANALYSIS · 불러오기 답에서). */
  let analysisVersion: string | null = null;
  /** 마지막으로 저장을 보낸(또는 받은) 계획 — 다르면 계획이 바뀐 것. */
  let savedPlan: CgPlan | null = null;
  /** ⑥ 확인 뒤 — CG_ANALYSIS를 받아들일 때까지 모든 CG_ANALYZE에 clearPlan. */
  let pendingClear = false;
  /** 불러오기 — 0 = 아직 안 물음, -1 = 물었고 끝남, 그 밖 = 기다리는 번호. */
  let loadReq = 0;
  /** 불러옴 띠를 보일 차례(화면이 안 보일 때 답이 오면 다시 들어올 때 보임). */
  let loadedBand = false;
  let planSaveReq = 0;
  let planSaveSlot: PlanSlot = 'cgStatus3';
  /* ---------- 7단계 만들기(B.108 — generator.md §3.3) ---------- */
  /** 7단계 계획(그릴 때마다 buildApprovePlan) · 체크(화면 메모리만 — Q3 A). */
  let ap: ApprovePlan | null = null;
  let checks: Checks | null = null;
  /** approve = 승인 · running = 실행 중 · stopping = 취소 누름(묻기 전) · result = 결과. */
  let mode7: 'approve' | 'running' | 'stopping' | 'result' = 'approve';
  let genReq = 0;
  let prog: { i: number; n: number; name: string } | null = null;
  let outcome: GenOutcome | null = null;
  /** 7단계 위 띠 — 지우지 못한 항목(Q6 A). 다른 단계로 가면 사라짐. */
  let band7: GenLine[] = [];
  let planIssues: PlanIssue[] = [];
  let clearReq = 0;
  /** 복구(§3.3 ⑥) — 미완료 · 고아 줄 · 복구 [지우기]에서 남은 것. */
  let recReq = 0;
  let recRows: GenRecoveryRow[] = [];
  let recLeft: GenLine[] = [];
  let recClearReq = 0;
  /* ---------- 5단계 매핑(B.109 — generator.md §3.4) ---------- */
  /** 마지막으로 읽은 변수(읽는 중 · 실패면 null). */
  let mapVars: VarInfo[] | null = null;
  let mapReq = 0;
  let mapFail = false;
  /** 5단계 하위 화면의 단위 id(null = 목록). */
  let sub5: string | null = null;
  /** 6단계 하위 화면의 단위 id(null = 목록 — B.110 §3.5). */
  let sub6: string | null = null;
  /** 들어온 직후 읽기 — 답이 오면 첫 칸에 포커스(§3.4 ⑦). */
  let focusAfterRead = false;
  /** #cgStatus7 한 자리(§3.4 ⑤ 우선순위) — 생성 · 지우기 오류 > 변수 읽기 실패 > 쓰기 잠금 경고 > planIssues. */
  let err7: { raw: string; retry: () => void } | null = null;
  let warn7: string | null = null;
  let painted7 = '';
  const genBusy = (): boolean => mode7 === 'running' || mode7 === 'stopping';
  /* 8단계 적용(B.111) — 화면 메모리만(CG11-Q3). gen8 = 목록이 딸린 생성 실행. */
  let mode8: 'list' | 'running' | 'stopping' | 'result' = 'list';
  let gen8 = '';
  let rows8: ApplyRow[] = [];
  let seeded8 = false;
  let checkSeed8 = false;
  let checkReq8 = 0;
  let pickReq8 = 0;
  let applyReq8 = 0;
  let revertReq8 = 0;
  let applyMode8: 'selection' | 'manual' = 'selection';
  let sub8: { check: ApplyCheck; adding: boolean; pick: string | null } | null = null;
  let prog8: { i: number; n: number; name: string } | null = null;
  let res8: ApplyOutcome | null = null;
  let band8: RevertLine[] = [];
  let err8: { raw: string; retry: () => void } | null = null;
  let painted8 = '';
  let focusAfter8 = false;
  let aRec: ApplyRecRow[] = [];
  let aRecReq = 0;
  let aFixReq = 0;
  let aRecLeft: string[] = [];
  const applyBusy = (): boolean => mode8 === 'running' || mode8 === 'stopping';
  /** 계획이 바뀌었으면 저장을 보낸다 — render · editSub에서 부름. */
  function persist(): void {
    if (!plan || plan === savedPlan || !result || !analysisVersion) return;
    savedPlan = plan;
    planSaveSlot = step === 6 ? 'cgStatus6' : step === 5 ? 'cgStatus5' : step === 4 ? 'cgStatus4' : 'cgStatus3';
    planSaveReq = ctx.send({ type: 'CG_SAVE_PLAN', rootId: result.snapshot.rootId, analysisVersion, plan }, true);
  }
  function dropLoadedBand(): void {
    if (!loadedBand) return;
    loadedBand = false;
    ctx.dropError('cgStatus2');
  }

  /* ---------- 보내기 ---------- */
  function peekNow(): void {
    if (!ctx.visible() || step !== 1 || analyzeReq) return;
    if (ctx.writeLockReason()) { peekDeferred = true; return; }
    peekDeferred = false;
    peekReq = ctx.send({ type: 'CG_PEEK' }, true);
  }
  function analyze(nodeId: string, slot: Slot, frame: CgPeekFrame | null): void {
    ctx.dropError(slot);
    analyzeSlot = slot;
    frozen = frame;
    if (slot === 'cgStatus2') dropLoadedBand();
    analyzeReq = ctx.send({ type: 'CG_ANALYZE', nodeId, ...(pendingClear ? { clearPlan: true } : {}) }, false);
    render();
  }

  /* ---------- 응답 ---------- */
  function takes(msg: CodeToUi): boolean {
    if (takes8(msg)) return true;
    if (msg.type === 'CG_PEEK_RESULT') {
      if (msg.reqId !== peekReq) return true; // 지난 번호 — 버림
      peek = { ...(msg.frame ? { frame: msg.frame } : {}), ...(msg.reason ? { reason: msg.reason } : {}) };
      // 오류 상자는 늘 지금 보이는 줄의 Frame에 대한 것 — 다른 Frame(또는 막힘)이면 지운다.
      if (errFrameId && peek.frame?.id !== errFrameId) { ctx.dropError('cgStatus'); errFrameId = null; }
      render();
      return true;
    }
    if (msg.type === 'CG_ANALYSIS') {
      if (msg.reqId !== analyzeReq) return true; // 더 새 분석을 보냈음 — 옛 답은 버림
      analyzeReq = 0;
      frozen = null;
      errFrameId = null;
      ctx.dropError('cgStatus');
      ctx.dropError('cgStatus2');
      result = { snapshot: msg.snapshot, analysis: msg.analysis };
      plan = initPlan(msg.snapshot, msg.analysis);
      savedPlan = plan; // 빈 계획은 분석과 함께 저장됨(§3.2 ⑧ 2)
      ap = null; checks = null; band7 = []; planIssues = []; sub5 = null;
      if (!genBusy()) { mode7 = 'approve'; outcome = null; drop8(); }
      analysisVersion = msg.analysisVersion;
      pendingClear = false;
      if (loadReq > 0) loadReq = -1; // 늦은 불러오기 답은 버림
      loadedBand = false;
      for (const s of ['cgStatus3', 'cgStatus4'] as const) ctx.dropError(s);
      sub = null;
      inner.tree = 0;
      inner.cands = 0;
      const shown = ctx.visible();
      if (step === 1) {
        if (shown) ctx.switchStep(() => { step = 2; });
        else step = 2; // 나가 있었음 — 다시 들어올 때 2단계
      }
      render();
      if (shown) $('cgTree').focus({ preventScroll: true });
      return true;
    }
    if (msg.type === 'CG_LOADED') {
      if (msg.reqId !== loadReq) return true;
      loadReq = -1;
      if (!msg.loaded || result || analyzeReq) return true; // 없음 · 이미 분석함 — 1단계 그대로
      const l = msg.loaded;
      result = { snapshot: l.snapshot, analysis: l.analysis };
      plan = l.plan ?? initPlan(l.snapshot, l.analysis);
      savedPlan = plan;
      analysisVersion = l.analysisVersion;
      sub = null;
      sub5 = null;
      inner.tree = 0;
      inner.cands = 0;
      loadedBand = true;
      const shown = ctx.visible();
      if (shown) ctx.switchStep(() => { step = 2; });
      else step = 2;
      render();
      if (shown) $('cgTree').focus({ preventScroll: true });
      return true;
    }
    if (msg.type === 'CG_GEN_PROGRESS') {
      if (msg.reqId !== genReq) return true;
      prog = { i: msg.i, n: msg.n, name: msg.name };
      if (mode7 !== 'stopping') mode7 = 'running';
      render();
      return true;
    }
    if (msg.type === 'CG_GEN_STOPPED') {
      if (msg.reqId !== genReq) return true;
      // 취소로 멈춤 — 남길지 · 모두 되돌릴지 묻는다(GEN-037). 묻기 전에는 지우지 않는다.
      ctx.choose(t('cg.keepAsk'), t('cg.rollback'), t('cg.keep'),
        () => ctx.send({ type: 'CG_GEN_DECIDE', keep: false }, true),
        () => ctx.send({ type: 'CG_GEN_DECIDE', keep: true }, true));
      return true;
    }
    if (msg.type === 'CG_GEN_RESULT') {
      if (msg.reqId !== genReq) return true;
      genReq = 0;
      prog = null;
      if (msg.kind === 'rolled') {
        // [모두 되돌리기] 뒤 7단계 승인(목록 · 체크 유지 — 1회차 5 A) · 남은 것은 띠(Q6 A)
        mode7 = 'approve';
        outcome = null;
        band7 = msg.left;
      } else {
        mode7 = 'result';
        outcome = msg;
        band7 = [];
      }
      drop8(); // 새 7단계 결과 — 지난 적용 목록은 버린다(§3.6 ①)
      if (step === 7 && ctx.visible()) { render(); focus7(); } else render();
      return true;
    }
    if (msg.type === 'CG_GEN_CLEARED') {
      if (msg.reqId === clearReq) {
        clearReq = 0;
        mode7 = 'approve';
        outcome = null;
        drop8();
        band7 = msg.left;
        render();
        if (step === 7 && ctx.visible()) focus7();
      } else if (msg.reqId === recClearReq) {
        recClearReq = 0;
        recLeft = msg.left;
        scanRecovery();
      }
      return true;
    }
    if (msg.type === 'CG_GEN_RECOVERY') {
      if (msg.reqId !== recReq) return true;
      recReq = 0;
      recRows = msg.rows;
      render();
      return true;
    }
    if (msg.type === 'ERROR' && (msg.op === 'CG_GENERATE' || msg.op === 'CG_GEN_RESUME')) {
      if (msg.reqId !== genReq) return true;
      genReq = 0;
      prog = null;
      mode7 = 'approve';
      err7 = { raw: msg.message, retry: () => { err7 = null; render(); } };
      render();
      return true;
    }
    if (msg.type === 'ERROR' && msg.op === 'CG_GEN_CLEAR') {
      if (msg.reqId === clearReq) { clearReq = 0; err7 = { raw: msg.message, retry: () => { err7 = null; clearRun(); } }; render(); }
      else if (msg.reqId === recClearReq) { recClearReq = 0; render(); }
      return true;
    }
    if (msg.type === 'ERROR' && msg.op === 'CG_GEN_SCAN') {
      if (msg.reqId === recReq) recReq = 0;
      return true;
    }
    if (msg.type === 'CG_PLAN_SAVED') {
      if (msg.reqId === planSaveReq) {
        for (const s of ['cgStatus3', 'cgStatus4'] as const) ctx.dropError(s);
        if (!mapFail) ctx.dropError('cgStatus5');
      }
      return true;
    }
    if (msg.type === 'CG_MAP_VARS') {
      if (msg.reqId !== mapReq) return true; // 더 새 읽기를 보냈음
      mapReq = 0;
      if (mapFail) { mapFail = false; ctx.dropError('cgStatus5'); }
      mapVars = msg.vars;
      // 다시 그려도 포커스는 같은 칸(들어온 직후면 ⑦의 첫 칸)
      const ae = document.activeElement as HTMLElement | null;
      const body = step === 5 || step === 7 ? $(`cgBody${step}`) : null;
      const key = body && ae && body.contains(ae) ? ae.dataset.key : undefined;
      render();
      if (!body || !ctx.visible()) return true;
      if (focusAfterRead) { focusAfterRead = false; if (step === 7) focus7(); else ($('cgBody5').querySelector<HTMLElement>(sub5 ? 'input' : 'button.cg-item') ?? $(sub5 ? 'btnCgBack5' : 'btnCgNext5')).focus({ preventScroll: true }); }
      else if (key) body.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
      return true;
    }
    if (msg.type === 'ERROR' && msg.op === 'CG_MAP_READ') {
      if (msg.reqId !== mapReq) return true;
      mapReq = 0;
      mapFail = true;
      mapVars = null;
      if (step === 5) ctx.showError('cgStatus5', msg.message, () => readMap()); // 7단계는 paint7이 같은 상자를 그림
      render();
      return true;
    }
    if (msg.type === 'ERROR' && msg.op === 'CG_SAVE_PLAN') {
      if (msg.reqId !== planSaveReq) return true; // 더 새 저장을 보냈음
      const slot = planSaveSlot;
      ctx.showError(slot, msg.message, () => { savedPlan = null; persist(); });
      return true;
    }
    if (msg.type === 'ERROR' && (msg.op === 'CG_ANALYZE' || msg.op === 'CG_PEEK')) {
      if (msg.op === 'CG_PEEK') {
        if (msg.reqId === peekReq) { peek = { reason: 'error' }; render(); }
        return true;
      }
      if (msg.reqId !== analyzeReq) return true;
      analyzeReq = 0;
      const slot = analyzeSlot;
      const target = slot === 'cgStatus' ? (frozen ?? peek?.frame ?? null) : null;
      frozen = null;
      if (slot === 'cgStatus') errFrameId = target?.id ?? null;
      ctx.showError(slot, msg.message, () => retry(slot));
      render();
      peekNow(); // 분석이 끝났으니 다시 읽는다(1단계면)
      return true;
    }
    return false;
  }
  /** 오류 상자 [다시 시도] — 1단계는 지금 줄의 Frame, 2단계는 결과의 rootId(특례 — lastSentMsg를 다시 보내지 않음). */
  function retry(slot: Slot): void {
    const wl = ctx.writeLockReason();
    if (wl) { ctx.setWarn(slot, wl); return; }
    if (slot === 'cgStatus') {
      const f = peek?.frame;
      if (f) analyze(f.id, 'cgStatus', f);
    } else if (result) analyze(result.snapshot.rootId, 'cgStatus2', null);
  }

  /* ---------- 그리기 ---------- */
  function lockBtn(btn: HTMLElement, reason: string | null): void {
    if (reason) { btn.setAttribute('aria-disabled', 'true'); btn.title = reason; }
    else { btn.removeAttribute('aria-disabled'); btn.removeAttribute('title'); }
  }
  function blockedText(r: CgPeekReason): string {
    if (r === 'none') return t('cg.pickFrame');
    if (r === 'tooMany') return t('cg.tooMany');
    if (r === 'error') return t('cg.peekError');
    return t('cg.oneFrame');
  }
  function renderSteps(): void {
    const box = $('cgSteps');
    box.replaceChildren();
    const sep = (): HTMLElement => {
      const el = document.createElement('span');
      el.className = 'cg-step-sep';
      el.setAttribute('aria-hidden', 'true');
      el.textContent = '›';
      return el;
    };
    const item = (n: CgStep, key: string, current: boolean, onClick: () => void = () => goStep(n)): HTMLElement => {
      const label = `${n} ${t(key)}`;
      const can = !current && !genBusy() && !applyBusy() && (n === 8 ? canStep8() : n === 7 ? canStep7() || mode7 === 'result' : n === 6 || n === 5 ? canStep7() : n === 1 || (!!result && !(analyzeReq && n > 2)));
      const el = document.createElement(can ? 'button' : 'span');
      el.className = can ? 'cg-step link ds-btn--link' : 'cg-step';
      el.textContent = label;
      if (current) { el.classList.add('is-current'); el.setAttribute('aria-current', 'step'); }
      if (can) {
        (el as HTMLButtonElement).type = 'button';
        el.addEventListener('click', onClick);
      }
      return el;
    };
    // 하위 화면 — "3 검토 › {묶음 이름}" · "4 범위 › {Set 이름}"(앞 칸이 돌아가기 버튼 — §3.2 ①)
    const d = sub && plan ? draftOf(sub) : null;
    if (d && (step === 3 || step === 4)) {
      const back = item(step, step === 3 ? 'cg.stepReview' : 'cg.stepScope', false, () => closeSub());
      const nm = document.createElement('span');
      nm.className = 'cg-step is-current';
      nm.setAttribute('aria-current', 'page');
      nm.textContent = groupName(d.g);
      box.append(back, sep(), nm);
      return;
    }
    // 5단계 하위 화면 — "5 매핑 › {단위 이름}"(§3.4 ①)
    if (step === 5 && sub5) {
      const back = item(5, 'cg.stepMap', false, () => closeSub5());
      const nm = document.createElement('span');
      nm.className = 'cg-step is-current';
      nm.setAttribute('aria-current', 'page');
      nm.textContent = unitName(sub5);
      box.append(back, sep(), nm);
      return;
    }
    // 6단계 하위 화면 — "6 속성 › {단위 이름}"(§3.5 ①)
    if (step === 6 && sub6) {
      const back = item(6, 'cg.stepProps', false, () => closeSub6());
      const nm = document.createElement('span');
      nm.className = 'cg-step is-current';
      nm.setAttribute('aria-current', 'page');
      nm.textContent = unitName(sub6);
      box.append(back, sep(), nm);
      return;
    }
    // 8단계 하위 화면 — "8 적용 › {대상 이름}"(§3.6 ①)
    if (step === 8 && sub8) {
      const back = item(8, 'cg.stepApply', false, () => { sub8 = null; render(); focus8(); });
      const nm = document.createElement('span');
      nm.className = 'cg-step is-current';
      nm.setAttribute('aria-current', 'page');
      nm.textContent = sub8.check.name;
      box.append(back, sep(), nm);
      return;
    }
    box.append(item(1, 'cg.stepAnalyze', step === 1), sep(), item(2, 'cg.stepResult', step === 2), sep(), item(3, 'cg.stepReview', step === 3), sep(), item(4, 'cg.stepScope', step === 4), sep(), item(5, 'cg.stepMap', step === 5), sep(), item(6, 'cg.stepProps', step === 6), sep(), item(7, 'cg.stepMake', step === 7), sep(), item(8, 'cg.stepApply', step === 8));
  }
  function renderStep1(): void {
    const row = $('cgFrameRow');
    row.replaceChildren();
    const f = analyzeReq && analyzeSlot === 'cgStatus' ? frozen : peek?.frame;
    let lock: string | null = null;
    if (f) {
      row.className = 'cg-frame';
      const nm = document.createElement('span');
      nm.className = 'cg-frame-name';
      nm.textContent = f.name;
      const meta = document.createElement('span');
      meta.className = 'cg-tail';
      meta.textContent = t('cg.frameMeta', { n: f.layers.toLocaleString('en-US'), w: f.w, h: f.h });
      row.append(nm, meta);
    } else {
      row.className = 'cg-frame cg-frame--empty';
      const text = peek === null ? t('cg.reading') : blockedText(peek.reason ?? 'error');
      row.textContent = text;
      lock = text;
    }
    const btn = $('btnCgAnalyze');
    if (analyzeReq && analyzeSlot === 'cgStatus') { btn.textContent = t('cg.analyzing'); lockBtn(btn, t('cg.analyzing')); return; }
    btn.textContent = t('cg.analyze');
    lockBtn(btn, ctx.writeLockReason() ?? lock);
  }
  function rowEl(depth: number, mark: string, name: string, tail: string): HTMLElement {
    const r = document.createElement('div');
    r.className = 'cg-row';
    r.style.paddingLeft = `${2 + depth * 14}px`;
    const m = document.createElement('span');
    m.className = 'cg-mark';
    m.setAttribute('aria-hidden', 'true');
    m.textContent = mark;
    const n = document.createElement('span');
    n.className = 'cg-name';
    n.textContent = name;
    r.append(m, n);
    if (tail) {
      const tl = document.createElement('span');
      tl.className = 'cg-tail';
      tl.textContent = tail;
      r.appendChild(tl);
    }
    return r;
  }
  const note = (text: string): HTMLElement => {
    const d = document.createElement('div');
    d.className = 'cg-note';
    d.textContent = text;
    return d;
  };
  function tailText(tl: TreeTail): string {
    if (tl.k === 'auto') return t(tl.mode === 'HORIZONTAL' ? 'cg.tailHorizontal' : tl.mode === 'VERTICAL' ? 'cg.tailVertical' : 'cg.tailGrid');
    if (tl.k === 'cand') return t('cg.tailCand');
    if (tl.k === 'icon') return t('cg.tailIcon');
    if (tl.k === 'locked') return t('cg.tailLocked');
    if (tl.k === 'component') return t('cg.tailComponent');
    if (tl.k === 'instance') return t('cg.tailInstance');
    if (tl.k === 'hidden') return t('cg.tailHidden');
    if (tl.k === 'image') return t('cg.tailImage');
    return t('cg.tailVars', { n: tl.n });
  }
  function buildTree(snap: FrameSnapshot, a: CgAnalysis): void {
    const box = $('cgTree');
    box.replaceChildren();
    const { rows, more } = treeRows(snap, a);
    for (const r of rows) box.appendChild(rowEl(r.depth, MARK[r.mark], r.name, r.tails.map(tailText).join(' · ')));
    if (more) box.appendChild(note(t('cg.moreRows', { n: more.toLocaleString('en-US') })));
    const sum = boundSummary(snap);
    const parts = BOUND_GROUPS.filter((g) => sum.groups[g] > 0).map((g) => t(`cg.bound.${g}`, { n: sum.groups[g] }));
    box.appendChild(note(sum.total ? t('cg.boundSummary', { n: sum.total, groupsPart: parts.join(' · ') }) : t('cg.boundNone')));
    if (a.props.imageBlocked.length) box.appendChild(note(t('cg.imageNote')));
  }
  /* 오른쪽 칸 줄 — 이름 한 줄 + 꼬리 둘째 줄(칸이 좁아 — 시안 v4). */
  function row2(mark: string, name: string, tail: string): HTMLElement {
    const r = document.createElement('div');
    r.className = 'cg-row2';
    const l1 = document.createElement('div');
    l1.className = 'cg-row2-l1';
    const m = document.createElement('span');
    m.className = 'cg-mark';
    m.setAttribute('aria-hidden', 'true');
    m.textContent = mark;
    const n = document.createElement('span');
    n.className = 'cg-name';
    n.textContent = name;
    l1.append(m, n);
    r.appendChild(l1);
    if (tail) {
      const l2 = document.createElement('div');
      l2.className = 'cg-row2-l2';
      l2.textContent = tail;
      r.appendChild(l2);
    }
    return r;
  }
  function ind(k: string, v: string, muted = false): HTMLElement {
    const d = document.createElement('div');
    d.className = muted ? 'cg-ind cg-ind--muted' : 'cg-ind';
    if (k) {
      const kk = document.createElement('span');
      kk.className = 'cg-ind-k';
      kk.textContent = k;
      d.appendChild(kk);
    }
    const vv = document.createElement('span');
    vv.textContent = v;
    d.appendChild(vv);
    return d;
  }
  const sec = (key: string, id?: string): HTMLElement => {
    const d = document.createElement('div');
    d.className = 'cg-sec';
    d.textContent = t(key);
    if (id) d.id = id;
    return d;
  };
  function grp(label: string, tail: string): HTMLElement {
    const d = document.createElement('div');
    d.className = 'cg-grp';
    const l = document.createElement('span');
    l.className = 'cg-name';
    l.textContent = label;
    l.title = label; // 한 줄 말줄임 — 전체 이름은 툴팁
    d.appendChild(l);
    if (tail) {
      const tl = document.createElement('span');
      tl.className = 'cg-tail';
      tl.textContent = tail;
      d.appendChild(tl);
    }
    return d;
  }
  const none = (): HTMLElement => {
    const d = document.createElement('div');
    d.className = 'cg-row cg-none';
    d.textContent = t('cg.none');
    return d;
  };
  function diffText(detail: string): string {
    return detail.split(',').map((x) => { const [k, n] = x.split(':'); return t(`cg.diff.${k}`, { k: n }); }).join(' · ');
  }
  /** 근거 줄 값 — Set은 값만, 보류는 "지지 — " · "충돌 — " · "해당 없음 — "을 붙임. */
  function evidenceText(e: CgEvidence, held: boolean): string {
    if (e.verdict === 'none') return t(`cg.evNone.${e.kind === 'parentPath' ? 'parent' : e.detail}`);
    if (e.verdict === 'conflict') return e.kind === 'propDiff' ? t('cg.evConflictDiff', { d: diffText(e.detail) }) : t('cg.evConflictName', { names: e.detail });
    const v = e.kind === 'parentPath' ? t('cg.evParent', { name: e.detail }) : e.kind === 'propDiff' ? diffText(e.detail) : e.detail;
    return held ? t('cg.evSupport', { d: v }) : v;
  }
  function buildCands(snap: FrameSnapshot, a: CgAnalysis): void {
    const box = $('cgCands');
    box.replaceChildren();
    const byPath = new Map(snap.nodes.map((n) => [pathKey(n.path), n]));
    const nameOf = (p: LayerPath): string => byPath.get(pathKey(p))?.name ?? '';
    const candOf = new Map(a.candidates.map((c) => [pathKey(c.path), c]));
    // 1 요약 · 상태
    const sc = summaryCounts(a);
    box.appendChild(sec('cg.secSummary'));
    const sum = document.createElement('div');
    sum.className = 'cg-sum';
    sum.append(document.createTextNode(t('cg.summary', sc)));
    if (sc.h) {
      sum.append(document.createTextNode(' · '));
      const hb = document.createElement('button');
      hb.type = 'button';
      hb.className = 'link ds-btn--link';
      hb.textContent = t('cg.summaryHeld', { h: sc.h });
      hb.addEventListener('click', () => { const el = document.getElementById('cgHeldSec'); if (el) box.scrollTop = el.offsetTop - box.offsetTop; });
      sum.append(hb);
    } else sum.append(document.createTextNode(` · ${t('cg.summaryHeld', { h: 0 })}`));
    sum.append(document.createElement('br'), document.createTextNode(t('cg.statusDone')));
    box.appendChild(sum);
    // 2 Component Set 후보
    box.appendChild(sec('cg.secSets'));
    const sets = a.groups.filter((g) => g.status === 'set');
    if (!sets.length) box.appendChild(none());
    const evLines = (g: CgGroup, held: boolean): void => {
      for (const e of g.evidence) {
        if (!held && e.verdict !== 'support') continue;
        box.appendChild(ind(t(`cg.ev.${e.kind}`), evidenceText(e, held)));
      }
    };
    for (const g of sets) {
      box.appendChild(grp(t('cg.setHead', { label: g.label, k: g.members.length }), t('cg.evCount', { e: g.evidence.filter((e) => e.verdict === 'support').length })));
      evLines(g, false);
      g.axes.forEach((ax, i) => box.appendChild(ind(i ? '' : t('cg.axisLabel'), t('cg.axisLine', { axis: ax.axis, values: ax.values.join(' · ') }))));
      // 축으로 만들지 못한 차이(VAR-008) — 없으면 줄을 두지 않는다.
      if (g.diffs.length) box.appendChild(ind(t('cg.diffLabel'), g.diffs.map((d) => t(`cg.diff.${d.kind}`, { k: d.kinds })).join(' · ')));
      box.appendChild(ind('', t('cg.combos', { m: g.combos.found, p: g.combos.total })));
      if (g.combos.missing.length) box.appendChild(ind(t('cg.missingLabel'), t('cg.missingTail', { list: g.combos.missing.map((c) => c.join(' / ')).join(' · ') }), true));
      if (g.combos.dupes) box.appendChild(ind('', t('cg.dupes', { k: g.combos.dupes }), true));
      box.appendChild(ind(t('cg.membersLabel'), g.members.map(nameOf).join(' · '), true));
    }
    // 3 단일 Component 후보 — 일반 · 아이콘 Frame 후보(아이콘 목록 ①)
    box.appendChild(sec('cg.secSingles'));
    const singles = a.singles.map((p) => candOf.get(pathKey(p))!).filter(Boolean);
    const plain = singles.filter((c) => !c.icon);
    const iconC = singles.filter((c) => c.icon);
    if (!singles.length) box.appendChild(none());
    const candTail = (c: (typeof singles)[number]): string => [
      c.hidden ? t('cg.tailHidden') : '',
      c.locked ? t('cg.tailLocked') : '',
      c.parent ? t('cg.tailParent', { name: nameOf(c.parent) }) : '',
      c.booleanLink ? t('cg.tailBoolLink') : '',
    ].filter(Boolean).join(' · ');
    if (plain.length) {
      box.appendChild(grp(t('cg.grpPlain'), String(plain.length)));
      for (const c of plain) box.appendChild(row2(MARK.frame, c.name, candTail(c)));
    }
    if (iconC.length) {
      box.appendChild(grp(t('cg.grpIcon'), String(iconC.length)));
      for (const c of iconC) box.appendChild(row2(MARK.frame, c.name, candTail(c)));
    }
    // 4 기존 Instance
    box.appendChild(sec('cg.secInstances'));
    if (!a.instances.length) box.appendChild(none());
    for (const g of a.instances) {
      const n = g.paths.length;
      const vis = g.hidden === 0 ? t('cg.tailShown') : g.hidden === n ? t('cg.tailHidden') : t('cg.tailHiddenOf', { k: g.hidden, n });
      const tail = [vis, g.swap ? t('cg.tailSwap') : t('cg.tailNoMain'), ...(g.remote ? [t('cg.tailLibrary')] : [])].join(' · ');
      box.appendChild(row2(MARK.instance, n > 1 ? `${g.label} × ${n}` : g.label, tail));
    }
    // 5 속성 후보 — Text · Boolean(아이콘 목록 ②)
    box.appendChild(sec('cg.secProps'));
    const ownerText = (owner: LayerPath): string => {
      const hint = candidateNameHint(a, owner);
      return hint ? t('cg.tailInHint', { name: nameOf(owner), hint }) : t('cg.tailIn', { name: nameOf(owner) });
    };
    box.appendChild(grp(t('cg.grpText'), String(a.props.texts.length)));
    if (!a.props.texts.length) box.appendChild(none());
    for (const x of a.props.texts) box.appendChild(row2(MARK.text, x.name, [x.mixed ? t('cg.mixed') : '', ownerText(x.owner)].filter(Boolean).join(' · ')));
    // Boolean = 후보 자손 중 지금 숨김 · INSTANCE(보이는 것 포함) · 아이콘 Frame(§3.1 ⓕ) — 거르지 않고 모두 보인다.
    const boolRows = a.props.booleans;
    box.appendChild(grp(t('cg.grpBoolean'), String(boolRows.length)));
    if (!boolRows.length) box.appendChild(none());
    for (const b of boolRows) {
      const node = byPath.get(pathKey(b.path));
      const mark = node?.type === 'INSTANCE' ? MARK.instance : node?.type === 'TEXT' ? MARK.text : MARK.frame;
      const tail = [b.why.includes('hidden') ? t('cg.tailHiddenNow') : '', b.why.includes('icon') ? t('cg.tailIcon') : '', b.why.includes('instance') ? t('cg.tailInstance') : '', ownerText(b.owner), b.candidateLink && b.why.includes('icon') ? t('cg.tailCandLink') : ''].filter(Boolean).join(' · ');
      box.appendChild(row2(mark, b.name, tail));
    }
    // 6 보류 · 제외
    box.appendChild(sec('cg.secHeld', 'cgHeldSec'));
    const heldC = a.candidates.filter((c) => c.status === 'held');
    const heldG = a.groups.filter((g) => g.status === 'held');
    if (!heldC.length && !heldG.length) box.appendChild(none());
    for (const g of heldG) {
      // 머리 = 멤버 이름. 모두 같으면 "{이름} × {k}"(Set 머리와 같은 꼴), 다르면 " · "로 이음 — 한 줄 말줄임.
      const mn = g.members.map(nameOf);
      const head = mn.every((x) => x === mn[0]) ? t('cg.setHead', { label: mn[0], k: mn.length }) : g.label;
      box.appendChild(grp(head, t(`cg.held.${g.heldWhy}`)));
      evLines(g, true);
      box.appendChild(ind('', t(g.heldWhy === 'noAxis' ? 'cg.noAxisNote' : 'cg.heldMembersNote'), true));
    }
    for (const c of heldC) box.appendChild(row2(MARK.frame, c.name || '—', t(`cg.held.${c.reasons[0]}`)));
  }
  /* ---------- 3단계 검토 · 4단계 범위(§3.2 ③–⑤ — B.107a) ---------- */
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  function draftOf(key: string): { d: GroupDraft; g: CgGroup } | null {
    if (!plan || !result) return null;
    const i = plan.drafts.findIndex((x) => x.key === key);
    return i < 0 ? null : { d: plan.drafts[i], g: result.analysis.groups[i] };
  }
  const nodeName = (p: LayerPath): string => result?.snapshot.nodes.find((n) => pathKey(n.path) === pathKey(p))?.name ?? '';
  /** 묶음 이름 — 멤버 이름이 모두 같으면 "{이름} × {k}", Set 후보는 "{공통 이름} × {k}", 그 밖은 멤버 이름을 " · "로(§3.1 ④). */
  function groupName(g: CgGroup): string {
    const mn = g.members.map(nodeName);
    if (mn.every((x) => x === mn[0])) return t('cg.setHead', { label: mn[0], k: mn.length });
    return g.status === 'set' ? t('cg.setHead', { label: g.label, k: g.members.length }) : g.label;
  }
  const comboCount = (d: GroupDraft): { m: number; p: number } => ({
    m: new Set(d.byMember.map((_, i) => comboKey(d, i))).size,
    p: d.axes.reduce((s2, a) => s2 * a.values.length, 1),
  });
  /** 3단계 목록 꼬리(§3.2 ③) — 끝은 상태. 받은 묶음은 받은 이름으로. */
  function draftTail(d: GroupDraft, g: CgGroup): string {
    if (d.kind === 'blocked') return t(`cg.blocked.${g.heldWhy === 'changed' ? 'changed' : 'conflict'}`);
    const state = t(`cg.state.${d.state}`);
    if (d.state === 'yes' && d.taken) {
      const tk = d.taken;
      return [t('cg.tailAxes', { axes: tk.axes.map((a) => a.name).join(' · ') }), t('cg.combos', comboCount(d)), state].join(' · ');
    }
    if (d.kind === 'noAxis') {
      const diffs = g.diffs.length ? [t('cg.tailDiffs', { list: g.diffs.map((x) => t(`cg.diff.${x.kind}`, { k: x.kinds })).join(' · ') })] : [];
      return [t('cg.tailNoAxis'), ...diffs, state].join(' · ');
    }
    return [t('cg.tailAxes', { axes: d.axes.map((a) => a.name.name).join(' · ') }), t('cg.combos', comboCount(d)), state].join(' · ');
  }
  function itemBtn(name: string, tail: string, key: string, dim: boolean): HTMLButtonElement {
    const b = el('button', dim ? 'cg-item cg-item--dim' : 'cg-item');
    b.type = 'button';
    b.dataset.key = key;
    const main = el('span', 'cg-item-main');
    const l1 = el('span', 'cg-item-l1', name);
    l1.style.display = 'block';
    const l2 = el('span', 'cg-item-l2', tail);
    l2.style.display = 'block';
    main.append(l1, l2);
    const chev = el('span', 'cg-chev', '›');
    chev.setAttribute('aria-hidden', 'true');
    b.append(main, chev);
    b.addEventListener('click', () => openSub(key));
    return b;
  }
  /** Set 후보 줄 — 이름(하위 화면) · [받기] [받지 않기] · ›(§3.2 ③ 바로 정하기 — 2026-12-11 사용자 결정 A). */
  function setItemRow(d: GroupDraft, g: CgGroup): HTMLElement {
    const row = el('div', 'cg-itemrow');
    const open = itemBtn(groupName(g), draftTail(d, g), d.key, false);
    open.querySelector('.cg-chev')?.remove();
    const quick = (label: string, which: 'take' | 'reject', pressed: boolean, lock: string | null): HTMLButtonElement => {
      const b2 = el('button', 'cg-quick ds-btn--secondary', label);
      b2.type = 'button';
      b2.dataset.quick = `${which}:${d.key}`;
      b2.setAttribute('aria-pressed', String(pressed));
      b2.setAttribute('aria-label', `${groupName(g)} — ${label}`);
      lockBtn(b2, lock);
      b2.addEventListener('click', () => {
        if (b2.getAttribute('aria-disabled') === 'true' || !plan) return;
        const cur = draftOf(d.key)?.d;
        if (!cur) return;
        if (which === 'take') { if (validateDraft(cur)) return; plan = takeDraft(plan, d.key); }
        else plan = rejectDraft(plan, d.key);
        render();
        $('cgBody3').querySelector<HTMLElement>(`button[data-quick="${CSS.escape(`${which}:${d.key}`)}"]`)?.focus();
      });
      return b2;
    };
    const issue = validateDraft(d);
    const go = el('button', 'cg-chev', '›');
    go.type = 'button';
    go.setAttribute('aria-label', groupName(g));
    go.tabIndex = -1; // 이름 버튼과 같은 동작 — 탭 순서에서는 한 번만
    go.addEventListener('click', () => openSub(d.key));
    row.append(open, quick(t('cg.takeShort'), 'take', d.state === 'yes', issue ? t(`cg.issue.${issue}`) : null), quick(t('cg.reject'), 'reject', d.state === 'no', null), go);
    return row;
  }
  function footButtons(back: HTMLElement, backText: string, next: HTMLElement | null, nextText: string, lock: string | null): void {
    back.textContent = backText;
    if (next) {
      next.hidden = !nextText;
      next.textContent = nextText;
      lockBtn(next, lock);
    }
  }
  function renderStep3List(box: HTMLElement): void {
    if (!plan || !result) return;
    const a = result.analysis;
    const any = plan.drafts.some((d) => d.state === 'yes');
    box.appendChild(el('div', 'cg-hint', t('cg.reviewHint') + (any ? '' : t('cg.reviewHintNone'))));
    const part = (titleKey: string, kinds: GroupDraft['kind'][]): void => {
      box.appendChild(el('div', 'cg-sec2', t(titleKey)));
      const rows = plan!.drafts.map((d, i) => ({ d, g: a.groups[i] })).filter((x) => kinds.includes(x.d.kind));
      if (!rows.length) box.appendChild(el('div', 'cg-line', t('cg.none')));
      for (const { d, g } of rows) box.appendChild(d.kind === 'set' ? setItemRow(d, g) : itemBtn(groupName(g), draftTail(d, g), d.key, d.kind === 'blocked'));
    };
    part('cg.secSetCands', ['set']);
    part('cg.secNoAxis', ['noAxis']);
    part('cg.secBlocked', ['blocked']);
    box.appendChild(el('div', 'cg-sec2', t('cg.secSingleComp')));
    box.appendChild(el('div', 'cg-line', t('cg.singleCount', { n: singleList(a, plan).length }))); // = 4단계 단일 줄 수
    footButtons($('btnCgBack3'), t('cg.backResult'), $('btnCgNext3'), t('cg.nextScope'), null);
  }
  /** 하위 화면에서 바뀌는 곳(입력할 때 다시 짓지 않고 고침 — 포커스 유지). */
  let subRefresh: (() => void) | null = null;
  /** 3 · 4단계 DOM을 그린 상태(같으면 다시 짓지 않음 — 선택 · 잠금 알림이 와도 입력 포커스 유지). */
  let drawn34: { step: CgStep; sub: string | null; plan: CgPlan | null } | null = null;
  /** 하위 화면에서 고침 — DOM은 subRefresh가 맞추므로 그린 상태도 함께 옮긴다. */
  function editSub(next: CgPlan): void {
    plan = next;
    if (drawn34) drawn34.plan = next;
    subRefresh?.();
    persist();
  }
  function renderStep3Sub(box: HTMLElement, key: string): void {
    const x = draftOf(key);
    if (!x || !result) return;
    const { g } = x;
    const back = $('btnCgBack3');
    const next = $('btnCgNext3');
    if (x.d.kind === 'blocked') {
      box.appendChild(el('div', 'cg-hint', t(`cg.blockedHint.${g.heldWhy === 'changed' ? 'changed' : 'conflict'}`)));
      for (const e of g.evidence) box.appendChild(ind(t(`cg.ev.${e.kind}`), evidenceText(e, true)));
      box.appendChild(ind(t('cg.membersLabel'), g.members.map(nodeName).join(' · '), true));
      footButtons(back, t('cg.backReview'), next, '', null);
      subRefresh = null;
      return;
    }
    const d0 = x.d;
    const noAxis = d0.kind === 'noAxis';
    const hint = el('div', 'cg-hint');
    const anyAuto = d0.axes.some((a) => a.name.origin === 'suggested' || a.values.some((v) => v.origin === 'suggested'));
    hint.textContent = noAxis ? (d0.prefill ? t('cg.subHintNoAxis', { from: t(`cg.prefill.${d0.prefill}`) }) : t('cg.subHintNoAxisPlain')) : t('cg.subHintSet');
    if (anyAuto) hint.appendChild(el('span', 'cg-auto', t('cg.auto')));
    box.appendChild(hint);
    const input = (val: { name: string; origin: string }, label: string, onInput: (v: string) => void, wide = false, ph = ''): HTMLInputElement => {
      const i = el('input', `cg-in${wide ? ' cg-in--wide' : ''}${val.origin === 'suggested' ? ' is-auto' : ''}`);
      i.type = 'text';
      i.value = val.name;
      i.setAttribute('aria-label', label);
      if (ph) i.placeholder = ph;
      i.addEventListener('input', () => { i.classList.remove('is-auto'); onInput(i.value); });
      return i;
    };
    // 축 칸
    d0.axes.forEach((ax, k) => {
      const row = el('div', 'cg-ax');
      row.appendChild(el('span', 'cg-ax-k', t('cg.axisName')));
      row.appendChild(input(ax.name, t('cg.axisAria', { n: k + 1 }), (v) => editSub(setAxisName(plan!, key, k, v)), noAxis, noAxis ? t('cg.axisPlaceholder') : ''));
      if (!noAxis) {
        row.appendChild(el('span', 'cg-ax-k', t('cg.axisValues')));
        ax.values.forEach((v, j) => row.appendChild(input(v, t('cg.valueOfAria', { n: k + 1, v: j + 1 }), (nv) => editSub(setValueName(plan!, key, k, j, nv)))));
      }
      box.appendChild(row);
    });
    // 멤버 표 — 기본 · 멤버 · 조합(같은 조합이 있으면 · 쓸 멤버) / 축 없음은 기본 · 멤버 · 값
    const dupes = dupeCombos(d0);
    const hasDupes = Object.keys(dupes).length > 0;
    const tbl = el('table', 'cg-tbl');
    const head = el('tr');
    const th = (text: string, cls = ''): void => { const c = el('th', cls, text); c.scope = 'col'; head.appendChild(c); };
    th(t('cg.colDefault'), 'cg-col-r');
    th(t('cg.colMember'));
    th(noAxis ? t('cg.colValue') : t('cg.colCombo'));
    if (hasDupes) th(t('cg.colUse'));
    const thead = el('thead');
    thead.appendChild(head);
    const tbody = el('tbody');
    const comboCells: { member: number; cell: HTMLElement }[] = [];
    for (const m of d0.order) {
      const tr = el('tr');
      const nm = nodeName(g.members[m]);
      const r = el('input');
      r.type = 'radio';
      r.name = 'cgDefault';
      r.checked = d0.defaultMember === m;
      r.setAttribute('aria-label', t('cg.defaultAria', { name: nm }));
      r.addEventListener('change', () => editSub(setDefault(plan!, key, m)));
      const c0 = el('td', 'cg-col-r');
      c0.appendChild(r);
      const c1 = el('td', '', nm);
      if (noAxis && d0.hints[m]) c1.appendChild(el('span', 'cg-sub', d0.hints[m]));
      const c2 = el('td', noAxis ? '' : 'cg-g');
      if (noAxis) c2.appendChild(input(d0.axes[0].values[m], t('cg.valueAria', { name: nm }), (v) => editSub(setValueName(plan!, key, 0, m, v))));
      else comboCells.push({ member: m, cell: c2 });
      tr.append(c0, c1, c2);
      if (hasDupes) {
        const c3 = el('td', 'cg-g');
        const ck = comboKey(d0, m);
        if (dupes[ck]) {
          const u = el('input');
          u.type = 'radio';
          u.name = `cgUse-${ck}`;
          u.checked = d0.use[ck] === m;
          u.setAttribute('aria-label', t('cg.useAria', { name: nm }));
          u.addEventListener('change', () => editSub(setUse(plan!, key, ck, m)));
          c3.appendChild(u);
        } else c3.textContent = '—';
        tr.appendChild(c3);
      }
      tbody.appendChild(tr);
    }
    tbl.append(thead, tbody);
    box.appendChild(tbl);
    const cmb = el('div', 'cg-cmb');
    const miss = el('div', 'cg-cmb cg-cmb--g');
    box.append(cmb, miss);
    for (const ms of Object.values(dupes)) box.appendChild(el('div', 'cg-cmb cg-cmb--g', t('cg.dupes', { k: ms.length })));
    const msg = el('div', 'cg-msg');
    msg.id = 'cgSubMsg';
    box.appendChild(msg);
    footButtons(back, t('cg.reject'), next, t('cg.take'), null);
    subRefresh = (): void => {
      const d = draftOf(key)?.d;
      if (!d) return;
      const label = (m: number): string => d.byMember[m].map((v, k) => d.axes[k].values[v].name).join(' / ');
      for (const c of comboCells) c.cell.textContent = label(c.member);
      cmb.textContent = t('cg.combos', comboCount(d));
      // 빠진 조합(만들지 않음 — 지금 입력한 이름으로)
      const seen = new Set(d.byMember.map((_, i) => comboKey(d, i)));
      const missing: string[] = [];
      const walk = (k: number, acc: number[]): void => {
        if (k === d.axes.length) { if (!seen.has(acc.join('.'))) missing.push(acc.map((v, kk) => d.axes[kk].values[v].name).join(' / ')); return; }
        for (let v = 0; v < d.axes[k].values.length; v++) walk(k + 1, [...acc, v]);
      };
      if (!noAxis) walk(0, []);
      miss.hidden = !missing.length;
      miss.textContent = missing.length ? t('cg.missingLine', { list: missing.join(' · ') }) : '';
      const issue = validateDraft(d);
      const why = issue ? t(`cg.issue.${issue}`) : null;
      msg.hidden = !why;
      msg.textContent = why ?? '';
      lockBtn(next, why);
    };
    subRefresh();
  }
  function singleTail(tags: SingleTag[]): string {
    return tags.map((x) => {
      if (x.k === 'icon') return t('cg.tailIcon');
      if (x.k === 'hidden') return t('cg.tailHidden');
      if (x.k === 'locked') return t('cg.tailLocked');
      if (x.k === 'parent') return t('cg.tailParent', { name: nodeName(x.path) });
      if (x.k === 'bool') return t('cg.tailBoolLink');
      if (x.k === 'conflict') return t('cg.tailConflictMember');
      return t('cg.tailChangedMember');
    }).join(' · ');
  }
  function checkRow(name: string, tail: string, state: 'on' | 'off' | 'mixed', onToggle: () => void, opts: { disabled?: string; key?: string } = {}): { row: HTMLElement; box: HTMLInputElement } {
    const row = el('div', 'cg-row4');
    const lab = el('label', 'cg-check');
    const cb = el('input');
    cb.type = 'checkbox';
    cb.checked = state === 'on';
    cb.indeterminate = state === 'mixed';
    if (state === 'mixed') cb.setAttribute('aria-checked', 'mixed');
    if (opts.key) cb.dataset.key = opts.key;
    if (opts.disabled) { cb.disabled = true; cb.checked = true; lab.title = opts.disabled; }
    cb.addEventListener('change', onToggle);
    const main = el('span', 'cg-item-main');
    const l1 = el('span', 'cg-item-l1', name);
    l1.style.display = 'block';
    main.appendChild(l1);
    if (tail) { const l2 = el('span', 'cg-item-l2', tail); l2.style.display = 'block'; main.appendChild(l2); }
    lab.append(cb, main);
    row.appendChild(lab);
    return { row, box: cb };
  }
  /** 4단계에서 고른 뒤 다시 그리고 포커스를 같은 칸에 둔다. */
  function redraw4(focusKey: string): void {
    render();
    const target = $('cgBody4').querySelector<HTMLElement>(`input[data-key="${CSS.escape(focusKey)}"]`);
    target?.focus({ preventScroll: true });
  }
  function renderStep4List(box: HTMLElement): void {
    if (!plan || !result) return;
    const a = result.analysis;
    box.appendChild(el('div', 'cg-hint', t('cg.scopeHint')));
    box.appendChild(el('div', 'cg-sec2', t('cg.secTakenSets')));
    const taken = plan.drafts.map((d, i) => ({ d, g: a.groups[i] })).filter((x) => x.d.state === 'yes' && x.d.taken);
    if (!taken.length) box.appendChild(el('div', 'cg-line', t('cg.noTakenSets')));
    for (const { d, g } of taken) {
      const { found, missing } = takenCombos(d);
      const s = effectiveCombos(plan, d).length;
      const tail = t('cg.setScopeTail', { m: found.length, s }) + (missing.length ? t('cg.setScopeMissing', { x: missing.length }) : '');
      const { row } = checkRow(groupName(g), tail, setCheck(plan, d), () => { plan = toggleSet(plan!, d.key); redraw4(`set:${d.key}`); }, { key: `set:${d.key}` });
      const go = el('button', 'cg-chev', '›');
      go.type = 'button';
      go.setAttribute('aria-label', t('cg.openCombos', { name: groupName(g) }));
      go.addEventListener('click', () => openSub(d.key));
      row.appendChild(go);
      box.appendChild(row);
    }
    box.appendChild(el('div', 'cg-sec2', t('cg.secSingleComp')));
    const list = singleList(a, plan);
    if (!list.length) box.appendChild(el('div', 'cg-line', t('cg.none')));
    for (const sgl of list) {
      const on = plan.pickSingles.includes(sgl.key);
      box.appendChild(checkRow(nodeName(sgl.path), singleTail(sgl.tags), on ? 'on' : 'off', () => { plan = toggleSingle(plan!, sgl.key); redraw4(`single:${sgl.key}`); }, { key: `single:${sgl.key}` }).row);
    }
    const sum = el('div', 'cg-cmb', t('cg.scopeSummary', scopeSummary(a, plan)));
    box.appendChild(sum);
    footButtons($('btnCgBack4'), t('cg.backReview'), $('btnCgNext4'), t('cg.next'), scopeSummary(a, plan).n ? null : t('cg.nextNone'));
  }
  function renderStep4Sub(box: HTMLElement, key: string): void {
    const x = draftOf(key);
    if (!x || !plan || !x.d.taken) return;
    const { d, g } = x;
    const { found, missing } = takenCombos(d);
    const sel = new Set(effectiveCombos(plan, d));
    for (const f of found) {
      const member = nodeName(g.members[f.member]);
      const locked = comboLocked(plan, d, f.combo);
      box.appendChild(checkRow(f.label, f.isDefault ? t('cg.defaultTail', { name: member }) : member, sel.has(f.combo) ? 'on' : 'off', () => { plan = toggleCombo(plan!, key, f.combo); redraw4(`combo:${f.combo}`); }, { key: `combo:${f.combo}`, ...(locked ? { disabled: t('cg.defaultLocked') } : {}) }).row);
    }
    for (const m of missing) box.appendChild(el('div', 'cg-line cg-line--row', t('cg.notMade', { combo: m })));
    footButtons($('btnCgBack4'), t('cg.backScope'), $('btnCgNext4'), '', null);
  }
  function renderStep34(): void {
    if (drawn34 && drawn34.step === step && drawn34.sub === sub && drawn34.plan === plan) return;
    drawn34 = { step, sub, plan };
    const n = step === 3 ? 3 : 4;
    const box = $(`cgBody${n}`);
    box.replaceChildren();
    subRefresh = null;
    if (n === 3) { if (sub) renderStep3Sub(box, sub); else renderStep3List(box); }
    else if (sub) renderStep4Sub(box, sub);
    else renderStep4List(box);
  }
  /** 하위 화면 들어가기 — 3단계는 첫 입력 칸(받을 수 없는 묶음은 [‹ 3 검토]), 4단계는 첫 체크 칸. */
  function openSub(key: string): void {
    ctx.switchStep(() => { sub = key; });
    render();
    window.scrollTo(0, 0);
    if (step === 3) {
      const first = $('cgBody3').querySelector<HTMLElement>('input');
      (first ?? $('btnCgBack3')).focus();
    } else $('cgBody4').querySelector<HTMLElement>('input:not(:disabled)')?.focus();
  }
  /** 하위 화면에서 목록으로 — 포커스는 그 줄. */
  function closeSub(): void {
    const key = sub;
    ctx.switchStep(() => { sub = null; });
    render();
    focusRow(key);
  }
  function focusRow(key: string | null): void {
    if (step === 3) {
      const row = key ? $('cgBody3').querySelector<HTMLElement>(`button[data-key="${CSS.escape(key)}"]`) : null;
      (row ?? $('cgBody3').querySelector<HTMLElement>('button.cg-item') ?? $('cgBody3')).focus();
    } else {
      const cb = key ? $('cgBody4').querySelector<HTMLElement>(`input[data-key="${CSS.escape(`set:${key}`)}"]`) : null;
      (cb ?? $('cgBody4').querySelector<HTMLElement>('input:not(:disabled)') ?? $('cgBody4')).focus();
    }
  }
  /** 두 칸 상자가 남은 높이를 채운다. */
  function fit(): void {
    if ($('cgStep2').hidden) return;
    const foot = $('cgFoot2').getBoundingClientRect().height || 52;
    const status = $('cgStatus2').getBoundingClientRect().height;
    for (const id of ['cgTree', 'cgCands']) {
      const box = $(id);
      const top = box.getBoundingClientRect().top + window.scrollY;
      box.style.height = `${Math.max(120, Math.floor(window.innerHeight - top - foot - status - 16))}px`;
    }
  }
  function renderStep2(): void {
    if (result && drawn !== result) {
      buildTree(result.snapshot, result.analysis);
      buildCands(result.snapshot, result.analysis);
      drawn = result;
    }
    const btn = $('btnCgReanalyze');
    if (analyzeReq && analyzeSlot === 'cgStatus2') { btn.textContent = t('cg.analyzing'); lockBtn(btn, t('cg.analyzing')); }
    else { btn.textContent = t('cg.reanalyze'); lockBtn(btn, ctx.writeLockReason()); }
    lockBtn($('btnCgNext2'), analyzeReq ? t('cg.analyzing') : null); // 분석 중에는 둘 다 잠금(§3.2 ②)
  }
  function render(): void {
    persist();
    renderSteps();
    $('cgStep1').hidden = step !== 1;
    $('cgStep2').hidden = step !== 2;
    $('cgStep3').hidden = step !== 3;
    $('cgStep4').hidden = step !== 4;
    $('cgStep5').hidden = step !== 5;
    $('cgStep6').hidden = step !== 6;
    $('cgStep7').hidden = step !== 7;
    $('cgStep8').hidden = step !== 8;
    renderRecover();
    if (step === 8) { renderStep8(); paint8(); }
    else if (step === 7) { renderStep7(); paint7(); }
    else if (step === 5) renderStep5();
    else if (step === 6) renderStep6();
    else if (step === 1) renderStep1();
    else if (step >= 3) renderStep34();
    else {
      renderStep2();
      if (loadedBand) ctx.setInfo('cgStatus2', t('cg.loaded'));
      fit();
      $('cgTree').scrollTop = inner.tree;
      $('cgCands').scrollTop = inner.cands;
    }
  }

  /* ---------- 5단계 매핑(§3.4) ---------- */
  /** 변수 읽기(§3.4 ② — 5 · 7단계에 들어올 때 · [다시 시도]). 읽는 동안 목록 · [다음 →] · [만들기]를 잠근다. */
  function readMap(): void {
    mapVars = null;
    if (mapFail) { mapFail = false; ctx.dropError('cgStatus5'); }
    mapReq = ctx.send({ type: 'CG_MAP_READ' }, true);
    render();
  }
  /** 5단계 단위(= 7단계와 같은 단위 · 순서, 순환 보류 제외) · 강제 표시. */
  function units5(): { ap5: ApprovePlan; units: ApprovePlan['plan']['units'] } | null {
    if (!result || !plan || !analysisVersion) return null;
    const ap5 = buildApprovePlan(result.analysis, plan, analysisVersion);
    const held = new Set(ap5.held);
    return { ap5, units: ap5.plan.units.filter((u) => !held.has(u.id)) };
  }
  /** 지금 계획 · 지금 변수로 계산한 표(읽기 전 · 실패면 null). */
  function tables(units: ApprovePlan['plan']['units']): MapUnitTable[] | null {
    if (!result || !plan || !mapVars) return null;
    return mapTables(result.snapshot, units, mapVars, plan.maps ?? {});
  }
  function editMaps(maps: NonNullable<CgPlan['maps']>, focusKey: string): void {
    if (!plan) return;
    plan = { ...plan, maps };
    render();
    $('cgBody5').querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
  }
  const varName = (id: string | null | undefined): string => (id ? mapVars?.find((v) => v.id === id)?.name ?? result?.snapshot.varNames[id] ?? '' : '');
  function fieldText(r: MappingRow): string {
    const f = r.field;
    if (f.startsWith('fill.') || f.startsWith('stroke.')) {
      const [kind, i] = f.split('.');
      const node = result?.snapshot.nodes.find((n) => pathKey(n.path) === pathKey([...(memberOf(r)?.candidate ?? []), ...r.layerPath]));
      const many = ((kind === 'fill' ? node?.fills : node?.strokes) ?? []).length > 1;
      return t(`cg.mapField.${kind}`) + (many ? ` ${Number(i) + 1}` : '');
    }
    return t(`cg.mapField.${f}`);
  }
  function memberOf(r: MappingRow): { candidate: LayerPath } | undefined {
    const u = units5()?.units.find((x) => x.id === r.unitId);
    return u?.variants.members.find((m) => m.combo === r.combo);
  }
  function unitTail5(tb: MapUnitTable, forced: boolean): string {
    const c = unitCounts(tb);
    let tail = c.rows ? t('cg.mapTail', { a: c.a }) + (c.e ? t('cg.mapTailExisting', { e: c.e }) : '') + (c.x ? t('cg.mapTailErr', { x: c.x }) : '') : t('cg.mapNone');
    if (forced) tail = `${t('cg.makeForced')} · ${tail}`;
    return tail;
  }
  function renderStep5(): void {
    const box = $('cgBody5');
    box.replaceChildren();
    const back = $('btnCgBack5');
    const next = $('btnCgNext5');
    const u5 = units5();
    if (!u5 || !result) return;
    if (sub5) { renderStep5Sub(box, u5.units.find((u) => u.id === sub5) ?? null); return; }
    if (!result.snapshot.mapFields) box.appendChild(el('div', 'cg-hint', t('cg.mapOld')));
    box.appendChild(el('div', 'cg-hint', t('cg.mapHint')));
    const tbs = tables(u5.units);
    const forced = new Set(u5.ap5.forced);
    if (!tbs) {
      if (mapReq) box.appendChild(el('div', 'cg-line', t('cg.mapReading')));
      footButtons(back, t('cg.backScope'), next, t('cg.next'), t('cg.mapLockRead'));
      return;
    }
    tbs.forEach((tb) => {
      const b = el('button', 'cg-item');
      b.type = 'button';
      b.dataset.key = tb.unitId;
      const main = el('span', 'cg-item-main');
      const l1 = el('span', 'cg-item-l1', unitName(tb.unitId)); l1.style.display = 'block';
      const l2 = el('span', 'cg-item-l2'); l2.style.display = 'block';
      const tail = unitTail5(tb, forced.has(tb.unitId));
      const c = unitCounts(tb);
      if (c.x) {
        const errPart = t('cg.mapTailErr', { x: c.x });
        l2.append(document.createTextNode(tail.slice(0, tail.length - errPart.length)), el('span', 'cg-err', errPart));
      } else l2.textContent = tail;
      main.append(l1, l2);
      const chev = el('span', 'cg-chev', '›'); chev.setAttribute('aria-hidden', 'true');
      b.append(main, chev);
      b.addEventListener('click', () => openSub5(tb.unitId));
      box.appendChild(b);
    });
    const sm = mapSummary(tbs);
    const sum = el('div', 'cg-cmb', t('cg.mapSummary', { r: sm.r }));
    if (sm.x) sum.appendChild(el('span', 'cg-err', t('cg.mapSummaryErr', { x: sm.x })));
    box.appendChild(sum);
    footButtons(back, t('cg.backScope'), next, t('cg.next'), sm.x ? t('cg.mapLockErr') : null);
  }
  function renderStep5Sub(box: HTMLElement, u: ApprovePlan['plan']['units'][number] | null): void {
    footButtons($('btnCgBack5'), t('cg.backMap'), $('btnCgNext5'), '', null);
    if (!u || !result) return;
    const hint = el('div', 'cg-hint', t('cg.mapSubHint'));
    hint.appendChild(el('span', 'cg-auto', t('cg.auto')));
    box.appendChild(hint);
    const tbs = tables([u]);
    if (!tbs) { if (mapReq) box.appendChild(el('div', 'cg-line', t('cg.mapReading'))); return; }
    const tb = tbs[0];
    const byId = new Map((mapVars ?? []).map((v) => [v.id, v]));
    let anyErr = false;
    for (const sec of tb.sections) {
      if (u.kind === 'set') {
        const h = el('div', 'cg-sec2', variantName(u, sec.combo));
        if (sec.isDefault) h.appendChild(el('span', 'cg-g', t('cg.mapDefault')));
        box.appendChild(h);
      }
      if (!sec.rows.length) { box.appendChild(el('div', 'cg-line', t('cg.mapNone'))); continue; }
      const tbl = el('table', 'cg-tbl cg-maptbl');
      const head = el('tr');
      const th = (text: string, cls = ''): void => { const c = el('th', cls, text); c.scope = 'col'; head.appendChild(c); };
      th('', 'cg-col-c'); th(t('cg.mapColTarget')); th(t('cg.mapColCur')); th(t('cg.mapColVar')); th(t('cg.mapColVal')); th(t('cg.mapColState'));
      const thead = el('thead'); thead.appendChild(head); tbl.appendChild(thead);
      const tbody = el('tbody');
      for (const r of sec.rows) {
        const tr = el('tr');
        const target = `${r.layerPath.length ? r.layerName : t('cg.mapRoot')} · ${fieldText(r)}`;
        // 체크
        const td0 = el('td', 'cg-col-c');
        const cb = el('input');
        cb.type = 'checkbox';
        cb.checked = r.pick.on;
        cb.dataset.key = `cb:${r.key}`;
        cb.setAttribute('aria-label', target);
        if (!r.pick.on && !r.pick.variableId && (r.existingVar || !r.candidates.length)) td0.title = t('cg.mapPickFirst');
        cb.addEventListener('change', () => {
          if (!plan) return;
          const x = toggleRow(plan.maps ?? {}, r);
          if (x.blocked) { cb.checked = false; return; }
          editMaps(x.maps, `cb:${r.key}`);
        });
        td0.appendChild(cb);
        // 고르기
        const td3 = el('td');
        const sel = el('select', 'cg-mapsel');
        sel.dataset.key = `sel:${r.key}`;
        sel.setAttribute('aria-label', target);
        const opt = (value: string, label: string): void => { const o = el('option', '', label); o.value = value; sel.appendChild(o); };
        opt('', t('cg.mapPickNone'));
        const ids = [...r.candidates];
        if (r.pick.variableId && !ids.includes(r.pick.variableId)) ids.unshift(r.pick.variableId);
        for (const id of ids) opt(id, varName(id) || '—');
        sel.value = r.pick.variableId ?? '';
        if (r.pick.on && r.pick.origin === 'suggested') sel.classList.add('cg-mapsel--auto');
        if (!r.pick.variableId) sel.classList.add('cg-mapsel--none');
        if (!r.candidates.length && !r.pick.variableId) { sel.disabled = true; td3.title = t('cg.mapNoOther'); }
        sel.addEventListener('change', () => { if (plan) editMaps(pickVar(plan.maps ?? {}, r, sel.value || null), `sel:${r.key}`); });
        td3.appendChild(sel);
        // 값 · 상태
        const v = r.pick.variableId ? byId.get(r.pick.variableId) : undefined;
        const err = isMapError(r);
        if (err) anyErr = true;
        const stText = r.status === 'existing' ? t('cg.mapSt.existing', { name: varName(r.existingVar) }) : t(`cg.mapSt.${r.status}`);
        const stCls = err ? 'cg-err' : r.pick.on ? '' : 'cg-g';
        tr.append(td0, el('td', '', target), el('td', '', showKey(r.currentValue)), td3, el('td', '', v?.key ? showKey(v.key) : '—'), el('td', stCls, stText));
        tbody.appendChild(tr);
      }
      tbl.appendChild(tbody);
      box.appendChild(tbl);
    }
    if (anyErr) box.appendChild(el('div', 'cg-line cg-err', t('cg.mapLockErr')));
  }
  function openSub5(id: string): void {
    ctx.switchStep(() => { sub5 = id; });
    render();
    window.scrollTo(0, 0);
    ($('cgBody5').querySelector<HTMLElement>('input') ?? $('btnCgBack5')).focus();
  }
  function closeSub5(): void {
    const id = sub5;
    ctx.switchStep(() => { sub5 = null; });
    render();
    const row = id ? $('cgBody5').querySelector<HTMLElement>(`button[data-key="${CSS.escape(id)}"]`) : null;
    (row ?? $('cgBody5').querySelector<HTMLElement>('button.cg-item') ?? $('btnCgNext5')).focus();
  }

  /* ---------- 6단계 속성(§3.5 — B.110) ---------- */
  /** 지금 계획으로 계산한 속성 표(6 · 7단계 — 노드 · 변수 읽기 없음, 분석 스냅샷만). */
  function ptables(units: ApprovePlan['plan']['units']): PropUnitTable[] | null {
    if (!result || !plan) return null;
    return propTables(result.snapshot, result.analysis, units, plan.props ?? {});
  }
  function editProps(props: NonNullable<CgPlan['props']>, focusKey: string | null): void {
    if (!plan) return;
    plan = { ...plan, props };
    render();
    if (focusKey) $('cgBody6').querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
  }
  function propTail(tb: PropUnitTable, forced: boolean): { text: string; err: string } {
    const c = propCounts(tb);
    const parts: string[] = [];
    if (c.t) parts.push(t('cg.propTailText', { n: c.t }));
    if (c.b) parts.push(t('cg.propTailBool', { n: c.b }));
    if (c.w) parts.push(t('cg.propTailSwap', { n: c.w }));
    let text = !c.rows ? t('cg.propNone') : parts.length ? parts.join(' · ') : t('cg.propNoneOn');
    if (forced) text = `${t('cg.makeForced')} · ${text}`;
    return { text, err: c.x ? t('cg.propTailErr', { x: c.x }) : '' };
  }
  function renderStep6(): void {
    const box = $('cgBody6');
    box.replaceChildren();
    const back = $('btnCgBack6');
    const next = $('btnCgNext6');
    const u5 = units5();
    if (!u5 || !result) return;
    if (sub6) { renderStep6Sub(box, u5.units.find((u) => u.id === sub6) ?? null); return; }
    box.appendChild(el('div', 'cg-hint', t('cg.propHint')));
    const tbs = ptables(u5.units) ?? [];
    const forced = new Set(u5.ap5.forced);
    tbs.forEach((tb) => {
      const b = el('button', 'cg-item');
      b.type = 'button';
      b.dataset.key = tb.unitId;
      const main = el('span', 'cg-item-main');
      const l1 = el('span', 'cg-item-l1', unitName(tb.unitId)); l1.style.display = 'block';
      const l2 = el('span', 'cg-item-l2'); l2.style.display = 'block';
      const tl = propTail(tb, forced.has(tb.unitId));
      l2.textContent = tl.text;
      if (tl.err) l2.appendChild(el('span', 'cg-err', tl.err));
      main.append(l1, l2);
      const chev = el('span', 'cg-chev', '›'); chev.setAttribute('aria-hidden', 'true');
      b.append(main, chev);
      b.addEventListener('click', () => openSub6(tb.unitId));
      box.appendChild(b);
    });
    const sm = propSummary(tbs);
    const sum = el('div', 'cg-cmb', t('cg.propSummary', { p: sm.p }));
    if (sm.x) sum.appendChild(el('span', 'cg-err', t('cg.propSummaryErr', { x: sm.x })));
    box.appendChild(sum);
    footButtons(back, t('cg.backMap'), next, t('cg.next'), sm.x ? t('cg.propLockName') : null);
  }
  /** 레이어 칸 — "{레이어} · {가장 가까운 후보} 안"(멤버면 단위 이름). */
  function propLayerText(r: PropRow): string {
    return t('cg.propIn', { layer: r.layerName, owner: r.ownerPath ? nodeName(r.ownerPath) : unitName(r.unitId) });
  }
  function propDefaultText(r: PropRow): string {
    let s: string;
    if (r.kind === 'TEXT') { const x = r.text ?? ''; s = `"${x.length > 24 ? `${x.slice(0, 24)}…` : x}"`; }
    else if (r.kind === 'BOOLEAN') s = r.visible ? t('cg.propShown') : t('cg.propHidden');
    else s = `${r.mainName ?? ''}${r.variantName ? ` · ${r.variantName}` : ''}${r.remote ? t('cg.propLibrary') : ''}`;
    return r.state === 'differs' ? `${s} …` : s;
  }
  function renderStep6Sub(box: HTMLElement, u: ApprovePlan['plan']['units'][number] | null): void {
    footButtons($('btnCgBack6'), t('cg.backProps'), $('btnCgNext6'), '', null);
    if (!u || !result) return;
    const hint = el('div', 'cg-hint', t('cg.propSubHint'));
    hint.appendChild(el('span', 'cg-auto', t('cg.auto')));
    box.appendChild(hint);
    const tb = (ptables([u]) ?? [])[0];
    if (!tb || !tb.rows.length) { box.appendChild(el('div', 'cg-line', t('cg.propNone'))); return; }
    for (const kind of ['TEXT', 'BOOLEAN', 'INSTANCE_SWAP'] as const) {
      const rows = tb.rows.filter((r) => r.kind === kind);
      if (!rows.length) continue;
      box.appendChild(el('div', 'cg-sec2', t(`cg.propKind.${kind}`)));
      const tbl = el('table', 'cg-tbl cg-proptbl');
      const head = el('tr');
      const th = (text: string, cls = ''): void => { const c = el('th', cls, text); c.scope = 'col'; head.appendChild(c); };
      th('', 'cg-col-c'); th(t('cg.propColName')); th(t('cg.propColLayer')); th(t('cg.propColDefault')); th(t('cg.propColState'));
      const thead = el('thead'); thead.appendChild(head); tbl.appendChild(thead);
      const tbody = el('tbody');
      for (const r of rows) {
        const tr = el('tr');
        const layer = propLayerText(r);
        const td0 = el('td', 'cg-col-c');
        const cb = el('input');
        cb.type = 'checkbox';
        cb.checked = r.on;
        cb.disabled = r.locked;
        cb.dataset.key = `cb:${r.key}`;
        cb.setAttribute('aria-label', layer);
        if (r.locked) td0.title = t('cg.propDiffersTip');
        cb.addEventListener('change', () => { if (plan) editProps(toggleProp(plan.props ?? {}, r), `cb:${r.key}`); });
        td0.appendChild(cb);
        const td1 = el('td');
        const inp = el('input', 'cg-propname');
        inp.type = 'text';
        inp.value = r.name;
        inp.disabled = r.locked;
        inp.dataset.key = `nm:${r.key}`;
        inp.setAttribute('aria-label', layer);
        if (r.origin === 'suggested') inp.classList.add('cg-propname--auto');
        if (r.nameIssue) inp.classList.add('cg-propname--bad');
        if (r.locked) td1.title = t('cg.propDiffersTip');
        inp.addEventListener('change', () => { if (plan) editProps(renameProp(plan.props ?? {}, r, inp.value), null); });
        td1.appendChild(inp);
        const st = r.nameIssue ? t(`cg.planIssue.${r.nameIssue}`) : r.state === 'differs' ? t('cg.propSt.differs') : r.state === 'mixed' ? t('cg.propSt.mixed') : '';
        const stCls = r.nameIssue ? 'cg-err' : r.state === 'mixed' ? 'cg-warn' : 'cg-g';
        const tdL = el('td', 'cg-proplayer', layer);
        tdL.title = layer;
        const tdD = el('td', 'cg-propdef', propDefaultText(r));
        tdD.title = tdD.textContent ?? '';
        const tdS = el('td', stCls, st);
        if (r.locked) tdS.title = t('cg.propDiffersTip');
        tr.append(td0, td1, tdL, tdD, tdS);
        tbody.appendChild(tr);
      }
      tbl.appendChild(tbody);
      box.appendChild(tbl);
    }
  }
  function openSub6(id: string): void {
    ctx.switchStep(() => { sub6 = id; });
    render();
    window.scrollTo(0, 0);
    ($('cgBody6').querySelector<HTMLElement>('input[type="checkbox"]:not(:disabled)') ?? $('btnCgBack6')).focus();
  }
  function closeSub6(): void {
    const id = sub6;
    ctx.switchStep(() => { sub6 = null; });
    render();
    const row = id ? $('cgBody6').querySelector<HTMLElement>(`button[data-key="${CSS.escape(id)}"]`) : null;
    (row ?? $('cgBody6').querySelector<HTMLElement>('button.cg-item') ?? $('btnCgNext6')).focus();
  }

  /* ---------- 7단계 만들기(§3.3 ②–⑤) ---------- */
  function canStep7(): boolean {
    return !!result && !!plan && scopeSummary(result.analysis, plan).n > 0;
  }
  /** 단위 이름 — Set = 묶음 이름, 단일 = 후보 이름. */
  function unitName(id: string): string {
    if (id.startsWith('set:')) { const x = draftOf(id.slice(4)); return x ? groupName(x.g) : id; }
    const key = id.slice('single:'.length);
    return nodeName(key ? key.split('.').map(Number) : []);
  }
  /** 7단계를 그릴 때마다 계획을 다시 만들고 체크를 되살린다(Q3 · 6회차). */
  function rebuild7(): void {
    if (!result || !plan || !analysisVersion) { ap = null; return; }
    ap = buildApprovePlan(result.analysis, plan, analysisVersion);
    checks = initChecks(ap, checks);
  }
  function focus7(): void {
    if (mode7 === 'approve') ($('cgBody7').querySelector<HTMLElement>('input:not(:disabled)') ?? $('btnCgNext7')).focus({ preventScroll: true });
    else if (mode7 === 'running' || mode7 === 'stopping') $('btnCgNext7').focus({ preventScroll: true });
    else (canStep8() ? $('btnCgGo7') : $('btnCgNext7')).focus({ preventScroll: true }); // 결과 — [8 적용 →](CG11-Q4)
  }
  function renderBand7(): void {
    const b = $('cgBand7');
    b.replaceChildren();
    b.hidden = !band7.length;
    if (!band7.length) return;
    b.appendChild(el('div', '', t('cg.leftBand', { n: band7.length })));
    for (const x of band7) b.appendChild(el('div', 'cg-band-ln', t('cg.resLine', { name: x.name, reason: t(`cg.genReason.${x.reason}`) })));
  }
  function renderStep7(): void {
    const box = $('cgBody7');
    box.replaceChildren();
    renderBand7();
    const back = $('btnCgBack7');
    const next = $('btnCgNext7');
    if (mode7 === 'running' || mode7 === 'stopping') {
      const p = prog ?? { i: 0, n: 0, name: '' };
      const w = el('div', 'cg-prog');
      w.appendChild(el('div', 'cg-prog-n', mode7 === 'stopping' ? t('cg.stopping') : t('cg.making', { name: p.name })));
      w.appendChild(el('div', 'cg-prog-c', p.n ? `${p.i}/${p.n}` : ''));
      const bar = el('div', 'cg-prog-bar');
      const fill = el('i');
      fill.style.width = `${p.n ? Math.round(((p.i - 1) / p.n) * 100) : 0}%`;
      bar.appendChild(fill);
      w.appendChild(bar);
      box.appendChild(w);
      back.hidden = true;
      next.hidden = false;
      next.className = 'ds-btn--secondary';
      next.textContent = t('cg.cancel');
      lockBtn(next, mode7 === 'stopping' ? t('cg.stopping') : null);
      $('btnCgGo7').hidden = true;
      return;
    }
    const go7 = $('btnCgGo7');
    go7.hidden = !canStep8(); // 결과(성공 ≥ 1)의 주 버튼 [8 적용 →](§3.6 ② · CG11-Q4)
    lockBtn(go7, clearReq ? t('cg.clearRun') : null);
    next.className = go7.hidden ? 'primary ds-btn--primary' : 'ds-btn--secondary';
    if (mode7 === 'result' && outcome) {
      const o = outcome;
      // B.114 CG14-D2 · D3 — 머리 말 + 성공 · 취소 · 실패(0 뺌) · 줄 실패 → 취소 → 성공(§3.3 ⑤ · ⑨)
      const head = o.form === 'done' ? t('cg.resDone') : o.form === 'partial' ? t('cg.resPartial') : t('cg.resFailed');
      const counts = [o.ok ? t('cg.resOkN', { n: o.ok }) : '', o.cancel ? t('cg.resCancelN', { n: o.cancel }) : '', o.fail ? t('cg.resFailN', { n: o.fail }) : ''].filter(Boolean);
      box.appendChild(el('div', 'cg-res-h', [head, ...counts].join(' · ')));
      for (const x of o.lines) box.appendChild(el('div', 'cg-res-ln', t('cg.resLine', { name: x.name, reason: x.kind === 'ok' || !x.reason ? t('cg.resMade') : t(`cg.genReason.${x.reason}`) })));
      back.hidden = !o.deletable; // 지울 노드가 0이면 두지 않음(7회차)
      back.textContent = t('cg.clearRun');
      lockBtn(back, clearReq ? t('cg.clearRun') : ctx.writeLockReason());
      next.hidden = false;
      next.textContent = t('cg.toStart');
      lockBtn(next, null);
      return;
    }
    // 승인 — 변수를 아직 안 읽었으면(생성 오류 · 지우기 · 되돌리기 뒤 승인으로 돌아옴) 읽는다(§3.4 ⑤)
    if (!mapVars && !mapReq && !mapFail) mapReq = ctx.send({ type: 'CG_MAP_READ' }, true);
    rebuild7();
    back.hidden = false;
    back.textContent = t('cg.backProps');
    lockBtn(back, null);
    next.hidden = false;
    next.textContent = t('cg.make');
    if (!ap || !checks) { lockBtn(next, t('cg.makeNone')); return; }
    box.appendChild(el('div', 'cg-hint', t('cg.makeHint')));
    const held = new Set(ap.held);
    const forced = new Set(ap.forced);
    for (const u of ap.plan.units) {
      const name = unitName(u.id);
      const parts: string[] = [];
      if (held.has(u.id)) parts.push(t('cg.makeCycle'));
      else if (forced.has(u.id)) parts.push(t('cg.makeForced'));
      if (u.kind === 'set') parts.push(t('cg.makeSetTail', { m: u.variants.members.length, p: u.variants.total, s: u.variants.selected.length }));
      else {
        const sg = result && plan ? singleList(result.analysis, plan).find((x) => `single:${x.key}` === u.id) : null;
        if (sg) { const tl = singleTail(forced.has(u.id) ? sg.tags.filter((x) => x.k !== 'parent') : sg.tags); if (tl) parts.push(tl); } // 강제 의존은 "필요 · 하위"가 부모를 대신 말함(시안 1)
      }
      if (held.has(u.id)) {
        const r = el('div', 'cg-row4 cg-row4--held');
        const main = el('span', 'cg-item-main');
        const l1 = el('span', 'cg-item-l1', name); l1.style.display = 'block';
        const l2 = el('span', 'cg-item-l2', parts.join(' · ')); l2.style.display = 'block';
        main.append(l1, l2);
        r.appendChild(main);
        box.appendChild(r);
        continue;
      }
      const { row } = checkRow(name, parts.join(' · '), checks[u.id] ? 'on' : 'off', () => {
        const r = toggleCheck(ap!, checks!, u.id);
        if (r.blocked) ctx.toast(t('cg.needChild'));
        checks = r.checks;
        render();
        $('cgBody7').querySelector<HTMLElement>(`input[data-key="${CSS.escape(u.id)}"]`)?.focus({ preventScroll: true });
      }, { key: u.id });
      box.appendChild(row);
    }
    const sm = approveSummary(ap, checks);
    // 요약 뒤 " · 변수 연결 {r}곳"(켠 단위만) — 읽는 중이면 " · 변수를 읽는 중…"(§3.4 ⑤)
    const tbs = tables(ap.plan.units.filter((u) => !held.has(u.id)));
    const on = new Set(Object.keys(checks).filter((id) => checks![id]));
    const mapTail = tbs ? t('cg.makeMapTail', { r: mapSummary(tbs, on).r }) : mapReq ? t('cg.makeMapReading') : '';
    // 속성 " · 속성 {p}개"(켠 단위만 · 0이면 뺌 — §3.5 ⑤)
    const pts = ptables(ap.plan.units.filter((u) => !held.has(u.id)));
    const pp = pts ? propSummary(pts, on).p : 0;
    box.appendChild(el('div', 'cg-cmb', t('cg.makeSummary', sm) + mapTail + (pp ? t('cg.makePropTail', { p: pp }) : '')));
    // [만들기] 잠금 툴팁 순서: 단위 0 → 쓰기 잠금 → 변수 읽는 중 · 실패
    lockBtn(next, sm.k ? (ctx.writeLockReason() ?? (tbs ? null : t('cg.mapLockMake'))) : t('cg.makeNone'));
  }
  /** #cgStatus7 — 생성 · 지우기 오류 > 변수 읽기 실패 > 쓰기 잠금 경고 > planIssues(§3.4 ⑤). 같은 것이면 다시 그리지 않음. */
  function paint7(): void {
    const approve = mode7 === 'approve';
    const key = err7 ? `e:${err7.raw}` : mapFail && approve ? 'm' : warn7 ? `w:${warn7}` : planIssues.length && approve ? `p:${JSON.stringify(planIssues)}` : '';
    if (key === painted7) return;
    painted7 = key;
    if (err7) { const e = err7; ctx.showError('cgStatus7', e.raw, () => e.retry()); return; }
    if (key === 'm') { ctx.showError('cgStatus7', 'cg.err.mapRead', () => readMap()); return; }
    if (warn7) { ctx.setWarn('cgStatus7', warn7); return; }
    ctx.dropError('cgStatus7');
    if (!key) return;
    // 오류 상자(4회차 Q4 A) — validate 오류만
    const pe = el('div', 'cg-planerr');
    pe.setAttribute('role', 'alert');
    pe.appendChild(el('div', '', t('cg.planErr')));
    for (const x of planIssues) pe.appendChild(el('div', 'cg-planerr-ln', t('cg.resLine', { name: unitName(x.unitId), reason: t(`cg.planIssue.${x.code}`) })));
    $('cgStatus7').appendChild(pe);
  }
  /** [만들기] — approval 확정 → validate(오류면 실행 안 함) → CG_GENERATE. */
  function make(): void {
    if (!ap || !checks || !result) return;
    const wl = ctx.writeLockReason();
    if (wl) { warn7 = wl; render(); return; }
    const gp0 = finalizeApproval(ap, checks, Date.now());
    const approved = new Set(gp0.approval.filter((x) => x.state === 'approved').map((x) => x.unitId));
    // 매핑(§3.4 ⑤) — 지금 계획 · 지금 변수로 계산한 줄 중 켠 것을 켠 단위에 싣는다
    const tbs = tables(gp0.units.filter((u) => approved.has(u.id)));
    if (!tbs) return; // 읽는 중 · 실패 — [만들기] 잠금
    const tbOf = new Map(tbs.map((x) => [x.unitId, x]));
    // 속성(§3.5 ⑤) — 지금 계획으로 계산한 줄 중 잠기지 않고 켠 것
    const ptOf = new Map((ptables(gp0.units.filter((u) => approved.has(u.id))) ?? []).map((x) => [x.unitId, x]));
    const gp = { ...gp0, units: gp0.units.map((u) => { const tb = tbOf.get(u.id); const pt = ptOf.get(u.id); return { ...u, ...(tb ? { mappings: mappingsOf(u, tb) } : {}), ...(pt ? { props: compPropsOf(pt) } : {}) }; }) };
    planIssues = validatePlan({ ...gp, units: gp.units.filter((u) => approved.has(u.id)) }, mapIssues(tbs));
    if (planIssues.length) { warn7 = null; err7 = null; render(); return; }
    warn7 = null;
    err7 = null;
    band7 = [];
    const names = Object.fromEntries(gp.units.map((u) => [u.id, unitName(u.id)]));
    mode7 = 'running';
    prog = null;
    genReq = ctx.send({ type: 'CG_GENERATE', rootId: result.snapshot.rootId, plan: gp, names }, false);
    render();
    focus7();
  }
  function clearAsk(): void {
    if (!outcome) return;
    const runId = outcome.runId;
    const text = revertable8() ? `${t('cg.clearConfirm')} ${t('cg.applyLeaveAsk')}` : t('cg.clearConfirm');
    ctx.confirm(text, t('cg.clearOk'), () => { clearRunId = runId; clearRun(); });
  }
  let clearRunId = '';
  function clearRun(): void {
    const wl = ctx.writeLockReason();
    if (wl) { warn7 = wl; render(); return; }
    warn7 = null;
    err7 = null;
    clearReq = ctx.send({ type: 'CG_GEN_CLEAR', runId: clearRunId }, false);
    render();
  }
  /* ---------- 복구(§3.3 ⑥) ---------- */
  function scanRecovery(): void {
    if (genBusy() || recReq || !ctx.visible()) return;
    recReq = ctx.send({ type: 'CG_GEN_SCAN' }, true);
  }
  function renderRecover(): void {
    const box = $('cgRecover');
    box.replaceChildren();
    const show = step < 7 && (recRows.length > 0 || recLeft.length > 0 || aRec.length > 0 || aRecLeft.length > 0);
    box.hidden = !show;
    if (!show) return;
    genRec(box);
    renderApplyRec(box); // 끝나지 않은 적용은 생성 복구 아래(§3.6 ⑨)
  }
  function genRec(box: HTMLElement): void {
    if (recLeft.length) {
      box.appendChild(el('div', '', t('cg.leftBand', { n: recLeft.length })));
      for (const x of recLeft) box.appendChild(el('div', 'cg-band-ln', t('cg.resLine', { name: x.name, reason: t(`cg.genReason.${x.reason}`) })));
    }
    if (!recRows.length) return;
    const busy = !!recClearReq || genBusy();
    const actions = (r: GenRecoveryRow, row: HTMLElement): void => {
      if (r.orphan) return; // 고아 결과는 표시만(RECOVERY-017 · 018)
      const go = el('button', 'link ds-btn--link', t('cg.resume'));
      go.type = 'button';
      const del = el('button', 'link ds-btn--link', t('cg.discard'));
      del.type = 'button';
      const wl = busy ? t('op.cgGenerate') : ctx.writeLockReason();
      lockBtn(go, wl); lockBtn(del, wl);
      go.addEventListener('click', (e) => { if (!locked(e)) leave8(() => resume(r.runId)); });
      del.addEventListener('click', (e) => {
        if (locked(e)) return;
        ctx.confirm(t('cg.clearConfirm'), t('cg.clearOk'), () => { recLeft = []; recClearReq = ctx.send({ type: 'CG_GEN_CLEAR', runId: r.runId }, false); render(); });
      });
      row.append(go, del);
    };
    const one = recRows.length === 1 && !recRows[0].orphan;
    if (one) {
      const row = el('div', 'cg-rec-row');
      row.appendChild(el('span', 'grow', t('cg.recOne')));
      actions(recRows[0], row);
      box.appendChild(row);
      return;
    }
    box.appendChild(el('div', 'cg-rec-head', t('cg.recMany', { n: recRows.length })));
    for (const r of recRows) {
      const row = el('div', 'cg-rec-row');
      const at = r.startedAt ? new Date(r.startedAt) : null;
      const p2 = (x: number): string => String(x).padStart(2, '0');
      const when = at ? `${p2(at.getMonth() + 1)}-${p2(at.getDate())} ${p2(at.getHours())}:${p2(at.getMinutes())}` : '';
      row.appendChild(el('span', 'grow', r.orphan ? t('cg.recOrphan', { name: r.sectionName }) : t('cg.recRow', { name: r.sectionName, at: when, i: r.i ?? 0, m: r.m ?? 0 })));
      actions(r, row);
      box.appendChild(row);
    }
  }
  function resume(runId: string): void {
    const wl = ctx.writeLockReason();
    if (wl) return;
    recRows = recRows.filter((x) => x.runId !== runId);
    recLeft = [];
    mode7 = 'running';
    prog = null;
    outcome = null;
    drop8();
    genReq = ctx.send({ type: 'CG_GEN_RESUME', runId }, false);
    ctx.switchStep(() => { step = 7; sub = null; });
    render();
    focus7();
  }

  /* ---------- 8단계 적용(§3.6 — B.111) ---------- */
  /** 8단계 목록 · 결과는 7단계 결과(outcome)의 실행에 딸림 — 7단계 결과가 사라지면 함께 버린다(§3.6 ①). */
  function drop8(): void {
    gen8 = ''; rows8 = []; seeded8 = false; res8 = null; band8 = []; err8 = null; sub8 = null; painted8 = '';
    if (!applyBusy()) { mode8 = 'list'; prog8 = null; }
    checkReq8 = 0; pickReq8 = 0;
  }
  const canStep8 = (): boolean => mode7 === 'result' && !!outcome && outcome.ok >= 1;
  /** 이번 적용에 되돌릴 대상이 남아 있으면 떠나기 전에 묻는다(§3.6 ① · ⑦). */
  const revertable8 = (): number => (mode8 === 'result' && res8 ? res8.revertable : 0);
  function leave8(run: () => void): void {
    if (!revertable8()) { run(); return; }
    ctx.confirm(t('cg.applyLeaveAsk'), t('cg.applyLeaveGo'), run);
  }
  /** ⓑ 힌트 — 화면 계획의 받은 Set 묶음 멤버 → 그 조합(같은 조합의 쓰지 않은 멤버 포함 — VAR-033 · §8.1). */
  function hints8(): Record<string, ApplyHint> {
    const out: Record<string, ApplyHint> = {};
    if (!result || !plan) return out;
    const nid = (p: LayerPath): string => result!.analysis.candidates.find((c) => pathKey(c.path) === pathKey(p))?.nodeId ?? '';
    for (const d of plan.drafts) {
      const tk = d.taken;
      if (!tk) continue;
      const g = draftOf(d.key)?.g;
      if (!g) continue;
      const sig = hintSig(takenCombos(d).found.map((f) => ({ nodeId: nid(g.members[f.member]), combo: f.combo })));
      g.members.forEach((m, i) => { const id = nid(m); if (id && tk.byMember[i]) out[id] = { unitId: `set:${d.key}`, combo: comboKey(tk, i), sig }; });
    }
    return out;
  }
  function check8(): void {
    if (!outcome) return;
    if (gen8 !== outcome.runId) { drop8(); gen8 = outcome.runId; }
    err8 = null;
    const targets = rows8.map((r) => ({ nodeId: r.nodeId, unitId: r.unitId, combo: r.combo }));
    checkSeed8 = !seeded8;
    checkReq8 = ctx.send({ type: 'CG_APPLY_CHECK', generationRunId: outcome.runId, containerId: result?.snapshot.rootId ?? null, targets, seed: checkSeed8 }, true);
  }
  function pick8(one: boolean): void {
    if (!outcome || checkReq8 || pickReq8) return;
    err8 = null;
    pickReq8 = ctx.send({ type: 'CG_APPLY_PICK', generationRunId: outcome.runId, containerId: result?.snapshot.rootId ?? null, one, hints: one ? {} : hints8() }, true);
  }
  function run8(): void {
    if (!outcome) return;
    const wl = ctx.writeLockReason();
    if (wl) { ctx.setWarn('cgStatus8', wl); painted8 = `w:${wl}`; return; }
    const { run } = applyCounts(rows8);
    if (!run.length) return;
    err8 = null;
    band8 = [];
    mode8 = 'running';
    prog8 = null;
    applyReq8 = ctx.send({ type: 'CG_APPLY_RUN', generationRunId: outcome.runId, containerId: result?.snapshot.rootId ?? null, targets: run.map((r) => ({ nodeId: r.nodeId, unitId: r.unitId!, combo: r.combo!, name: r.name })) }, false);
    render();
    focus8();
  }
  function revert8(): void {
    if (!res8) return;
    const wl = ctx.writeLockReason();
    if (wl) { ctx.setWarn('cgStatus8', wl); painted8 = `w:${wl}`; return; }
    err8 = null;
    revertReq8 = ctx.send({ type: 'CG_APPLY_REVERT', applyRunId: res8.applyRunId }, false);
    render();
  }
  function srcText(s: ApplySource): string { return t(`cg.applySrc.${s}`); }
  function exText(r: ApplyRow, ex: ApplyExclude, nested: ReadonlyMap<string, string>): string {
    return t('cg.applyExTail', { reason: ex === 'nested' ? t('cg.applyEx.nested', { name: nested.get(r.nodeId) ?? '' }) : t(`cg.applyEx.${ex}`) });
  }
  function focus8(): void {
    const body = $('cgBody8');
    if (mode8 === 'running' || mode8 === 'stopping' || mode8 === 'result') { $('btnCgNext8').focus({ preventScroll: true }); return; }
    if (sub8) { (body.querySelector<HTMLElement>('input[type="radio"]:checked') ?? body.querySelector<HTMLElement>('input[type="radio"]') ?? $('btnCgBack8')).focus({ preventScroll: true }); return; }
    (body.querySelector<HTMLElement>('input[type="checkbox"]:not(:disabled)') ?? body.querySelector<HTMLElement>('#btnCgAdd8') ?? $('btnCgNext8')).focus({ preventScroll: true });
  }
  function renderBand8(): void {
    const b = $('cgBand8');
    b.replaceChildren();
    b.hidden = !band8.length;
    if (!band8.length) return;
    const n = band8.filter((x) => x.reason !== 'saveOnly').length;
    if (n) b.appendChild(el('div', '', t('cg.revertLeft', { n })));
    for (const x of band8) b.appendChild(el('div', 'cg-band-ln', t('cg.resLine', { name: x.name, reason: t(`cg.revertReason.${x.reason}`) })));
  }
  function renderStep8(): void {
    const box = $('cgBody8');
    box.replaceChildren();
    renderBand8();
    const back = $('btnCgBack8');
    const mid = $('btnCgMid8');
    const next = $('btnCgNext8');
    mid.hidden = true;
    if (mode8 === 'running' || mode8 === 'stopping') {
      const p = prog8 ?? { i: 0, n: 0, name: '' };
      const w = el('div', 'cg-prog');
      w.appendChild(el('div', 'cg-prog-n', mode8 === 'stopping' ? t('cg.stopping') : p.n ? t('cg.applying', { name: p.name, i: p.i, n: p.n }) : ''));
      const bar = el('div', 'cg-prog-bar');
      const fill = el('i');
      fill.style.width = `${p.n ? Math.round(((p.i - 1) / p.n) * 100) : 0}%`;
      bar.appendChild(fill);
      w.appendChild(bar);
      box.appendChild(w);
      back.hidden = true;
      next.hidden = false;
      next.className = 'ds-btn--secondary';
      next.textContent = t('cg.cancel');
      lockBtn(next, mode8 === 'stopping' ? t('cg.stopping') : null);
      return;
    }
    next.className = 'primary ds-btn--primary';
    next.hidden = false;
    if (mode8 === 'result' && res8) {
      const o = res8;
      const head = o.form === 'done' ? t('cg.applyResDone') : o.form === 'partial' ? t('cg.applyResPartial') : t('cg.applyResFailed');
      const counts = [o.ok ? t('cg.resOkN', { n: o.ok }) : '', o.cancel ? t('cg.resCancelN', { n: o.cancel }) : '', o.fail ? t('cg.resFailN', { n: o.fail }) : ''].filter(Boolean);
      box.appendChild(el('div', 'cg-res-h', [head, ...counts].join(' · ')));
      for (const x of o.lines) box.appendChild(el('div', 'cg-res-ln', t('cg.resLine', { name: x.name, reason: t(`cg.applyReason.${x.kind === 'ok' ? 'ok' : x.reason ?? 'error'}`) })));
      back.hidden = !o.revertable;
      back.textContent = t('cg.revert');
      lockBtn(back, revertReq8 ? t('cg.revert') : ctx.writeLockReason());
      mid.hidden = false;
      mid.textContent = t('cg.applyToList');
      lockBtn(mid, revertReq8 ? t('cg.revert') : null);
      next.textContent = t('cg.toStart');
      lockBtn(next, null);
      return;
    }
    // 하위 화면 — 조합 고르기(§3.6 ④)
    if (sub8) {
      const s = sub8;
      box.appendChild(el('div', 'cg-hint', t('cg.applySubHint')));
      if (!s.check.options.length) box.appendChild(el('div', 'cg-hint', t('cg.applyNoOpt')));
      for (const o of s.check.options) {
        const k = `${o.unitId}|${o.combo}`;
        const row = el('div', 'cg-row4');
        const lab = el('label', 'cg-check');
        const r = el('input');
        r.type = 'radio';
        r.name = 'cgApplyOpt';
        r.checked = s.pick === k;
        r.dataset.key = k;
        r.addEventListener('change', () => { s.pick = k; render(); $('cgBody8').querySelector<HTMLElement>(`input[data-key="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); });
        const main = el('span', 'cg-item-main');
        const l1 = el('span', 'cg-item-l1', o.label); l1.style.display = 'block';
        main.appendChild(l1);
        if (o.own) { const l2 = el('span', 'cg-item-l2', t('cg.applyOwn')); l2.style.display = 'block'; main.appendChild(l2); }
        lab.append(r, main);
        row.appendChild(lab);
        box.appendChild(row);
      }
      back.hidden = false;
      back.textContent = t('cg.backApply');
      lockBtn(back, null);
      const cur = s.adding ? null : `${s.check.unitId}|${s.check.combo}`;
      next.textContent = s.adding ? t('cg.applyPut') : t('cg.applyChange');
      lockBtn(next, !s.pick ? t('cg.applyNoOpt') : !s.adding && s.pick === cur ? t('cg.applyChange') : null);
      return;
    }
    // 목록(§3.6 ③)
    box.appendChild(el('div', 'cg-hint', t('cg.applyHint')));
    const modeRow = el('div', 'cg-apply-mode');
    modeRow.setAttribute('role', 'radiogroup');
    modeRow.setAttribute('aria-label', t('cg.applyMode'));
    modeRow.appendChild(el('span', 'cg-apply-mode-k', t('cg.applyMode')));
    for (const m of ['selection', 'manual'] as const) {
      const lab = el('label', 'cg-apply-radio');
      const r = el('input');
      r.type = 'radio';
      r.name = 'cgApplyMode';
      r.checked = applyMode8 === m;
      r.addEventListener('change', () => { applyMode8 = m; render(); $('cgBody8').querySelector<HTMLElement>('input[name="cgApplyMode"]:checked')?.focus({ preventScroll: true }); });
      lab.append(r, document.createTextNode(m === 'selection' ? t('cg.applyModeSel') : t('cg.applyModeMan')));
      modeRow.appendChild(lab);
    }
    box.appendChild(modeRow);
    const checking = !!checkReq8 && !err8;
    const cnt = applyCounts(rows8);
    const nested = nestedOf(rows8);
    if (checking) box.appendChild(el('div', 'cg-hint cg-apply-wait', t('cg.applyChecking')));
    else if (!rows8.length) box.appendChild(el('div', 'cg-hint cg-apply-wait', t('cg.applyEmpty')));
    else {
      box.appendChild(el('div', 'cg-sec', t('cg.applyHead', { a: cnt.a, x: cnt.x })));
      for (const r of rows8) {
        const ex = rowExclude(r, nested);
        if (ex) {
          const row = el('div', 'cg-row4 cg-row4--held');
          const main = el('span', 'cg-item-main');
          const l1 = el('span', 'cg-item-l1', `— ${r.name}`); l1.style.display = 'block';
          const l2 = el('span', 'cg-item-l2', exText(r, ex, nested)); l2.style.display = 'block';
          main.append(l1, l2);
          row.appendChild(main);
          box.appendChild(row);
          continue;
        }
        const { row } = checkRow(r.name, `${srcText(r.source)} · ${r.label}`, r.on ? 'on' : 'off', () => {
          rows8 = toggleApplyRow(rows8, r.nodeId);
          render();
          $('cgBody8').querySelector<HTMLElement>(`input[data-key="${CSS.escape(r.nodeId)}"]`)?.focus({ preventScroll: true });
        }, { key: r.nodeId });
        const chev = el('button', 'cg-chev', '›');
        chev.type = 'button';
        chev.setAttribute('aria-label', t('cg.applySubAria', { name: r.name }));
        chev.addEventListener('click', () => { sub8 = { check: r, adding: false, pick: `${r.unitId}|${r.combo}` }; render(); focus8(); });
        row.appendChild(chev);
        box.appendChild(row);
      }
    }
    const add = el('button', 'ds-btn--secondary cg-apply-add', applyMode8 === 'selection' ? t('cg.applyAddSel') : t('cg.applyAddOne'));
    add.type = 'button';
    add.id = 'btnCgAdd8';
    lockBtn(add, checking || pickReq8 ? t('cg.applyChecking') : null);
    add.addEventListener('click', (e) => { if (!locked(e)) pick8(applyMode8 === 'manual'); });
    box.appendChild(add);
    box.appendChild(el('div', 'cg-hint cg-apply-note', t('cg.applyNote')));
    back.hidden = false;
    back.textContent = t('cg.backMake');
    lockBtn(back, null);
    next.textContent = t('cg.apply');
    lockBtn(next, checking ? t('cg.applyChecking') : !cnt.a ? t('cg.applyNone') : ctx.writeLockReason());
  }
  /** #cgStatus8 — 오류 상자(검사 · 넣기 · 적용 · 되돌리기). 같은 것이면 다시 그리지 않음. */
  function paint8(): void {
    const key = err8 ? `e:${err8.raw}` : '';
    if (key === painted8) return;
    if (!key && painted8.startsWith('w:') && ctx.writeLockReason()) return;
    painted8 = key;
    if (err8) { const e = err8; ctx.showError('cgStatus8', e.raw, () => e.retry()); return; }
    ctx.dropError('cgStatus8');
  }
  /** 8단계 메시지(§3.6 ⑪). */
  function takes8(msg: CodeToUi): boolean {
    if (msg.type === 'CG_APPLY_CHECKED') {
      if (msg.reqId !== checkReq8) return true;
      checkReq8 = 0;
      if (checkSeed8) {
        const seeds: ApplyRow[] = msg.seed.map((c) => ({ ...c, source: 'gen', on: true }));
        rows8 = addRows(seeds, rows8).rows;
        seeded8 = true;
      }
      rows8 = mergeChecks(rows8, msg.checks);
      render();
      if (step === 8 && ctx.visible() && focusAfter8) { focusAfter8 = false; focus8(); }
      return true;
    }
    if (msg.type === 'CG_APPLY_PICKED') {
      if (msg.reqId !== pickReq8) return true;
      pickReq8 = 0;
      if (msg.error) { ctx.toast(msg.one ? t('cg.applyPickOne') : t('cg.applyPickNone')); render(); return true; }
      const have = new Set(rows8.map((r) => r.nodeId));
      if (msg.one) {
        const c = msg.checks[0];
        if (!c) { render(); return true; }
        if (have.has(c.nodeId)) { ctx.toast(t('cg.applyHave')); render(); return true; }
        sub8 = { check: c, adding: true, pick: null };
        render();
        focus8();
        return true;
      }
      const r = addRows(rows8, msg.checks.map((c) => ({ ...c, source: 'selection' as const, on: true })));
      if (!r.added) ctx.toast(t('cg.applyHave'));
      rows8 = r.rows;
      render();
      return true;
    }
    if (msg.type === 'CG_APPLY_PROGRESS') {
      if (msg.reqId !== applyReq8) return true;
      prog8 = { i: msg.i, n: msg.n, name: msg.name };
      if (mode8 !== 'stopping') mode8 = 'running';
      render();
      return true;
    }
    if (msg.type === 'CG_APPLY_RESULT') {
      if (msg.reqId !== applyReq8) return true;
      applyReq8 = 0;
      prog8 = null;
      mode8 = 'result';
      res8 = msg;
      render();
      if (step === 8 && ctx.visible()) focus8();
      return true;
    }
    if (msg.type === 'CG_APPLY_REVERTED') {
      if (msg.reqId !== revertReq8) return true;
      revertReq8 = 0;
      band8 = msg.left;
      res8 = null;
      mode8 = 'list';
      focusAfter8 = true;
      check8();
      render();
      return true;
    }
    if (msg.type === 'CG_APPLY_RECOVERY') {
      if (msg.reqId !== aRecReq) return true;
      aRecReq = 0;
      aRec = msg.rows;
      render();
      return true;
    }
    if (msg.type === 'CG_APPLY_FIXED') {
      if (msg.reqId !== aFixReq) return true;
      aFixReq = 0;
      if (msg.result === 'restore') { const r = aRec.find((x) => x.originalId === msg.originalId); if (r) aRecLeft = [...aRecLeft, r.name]; }
      scanApply();
      render();
      return true;
    }
    if (msg.type !== 'ERROR') return false;
    if (msg.op === 'CG_APPLY_CHECK') {
      if (msg.reqId !== checkReq8) return true;
      checkReq8 = 0;
      err8 = { raw: 'cg.err.applyCheck', retry: () => { err8 = null; check8(); render(); } };
      render();
      return true;
    }
    if (msg.op === 'CG_APPLY_PICK') {
      if (msg.reqId !== pickReq8) return true;
      pickReq8 = 0;
      err8 = { raw: 'cg.err.applyCheck', retry: () => { err8 = null; render(); } };
      render();
      return true;
    }
    if (msg.op === 'CG_APPLY_RUN') {
      if (msg.reqId !== applyReq8) return true;
      applyReq8 = 0;
      prog8 = null;
      mode8 = 'list';
      err8 = { raw: msg.message, retry: () => { err8 = null; run8(); } };
      render();
      return true;
    }
    if (msg.op === 'CG_APPLY_REVERT') {
      if (msg.reqId !== revertReq8) return true;
      revertReq8 = 0;
      err8 = { raw: msg.message, retry: () => { err8 = null; revert8(); } };
      render();
      return true;
    }
    if (msg.op === 'CG_APPLY_SCAN') { if (msg.reqId === aRecReq) aRecReq = 0; return true; }
    if (msg.op === 'CG_APPLY_FIX') { if (msg.reqId === aFixReq) { aFixReq = 0; scanApply(); render(); } return true; }
    return false;
  }
  /* ---------- 끝나지 않은 적용(§3.6 ⑨) ---------- */
  function scanApply(): void {
    if (applyBusy() || aRecReq || !ctx.visible()) return;
    aRecReq = ctx.send({ type: 'CG_APPLY_SCAN' }, true);
  }
  function renderApplyRec(box: HTMLElement): void {
    if (aRecLeft.length) for (const name of aRecLeft) box.appendChild(el('div', 'cg-band-ln', t('cg.resLine', { name, reason: t('cg.applyReason.restore') })));
    if (!aRec.length) return;
    const busy = !!aFixReq || applyBusy() || genBusy();
    const action = (r: ApplyRecRow, row: HTMLElement, label: string | null): void => {
      if (r.kind === 'manual') return;
      const b = el('button', 'link ds-btn--link', label ?? (r.kind === 'instOnly' ? t('cg.applyRecDel') : t('cg.applyRecCheck')));
      b.type = 'button';
      lockBtn(b, busy ? t('op.cgApply') : ctx.writeLockReason());
      b.addEventListener('click', (e) => {
        if (locked(e)) return;
        const kind = r.kind as 'instOnly' | 'hiddenUnchecked';
        ctx.confirm(t(kind === 'instOnly' ? 'cg.applyRecDelAsk' : 'cg.applyRecCheckAsk', { name: r.name }), kind === 'instOnly' ? t('cg.applyRecDel') : t('cg.applyRecCheck'), () => {
          aRecLeft = [];
          aFixReq = ctx.send({ type: 'CG_APPLY_FIX', originalId: r.originalId, instanceId: r.instanceId, kind }, false);
          render();
        });
      });
      row.appendChild(b);
    };
    if (aRec.length === 1 && aRec[0].kind !== 'manual') {
      const row = el('div', 'cg-rec-row');
      row.appendChild(el('span', 'grow', t('cg.applyRecOne', { name: aRec[0].name })));
      action(aRec[0], row, t('cg.applyRecFix'));
      box.appendChild(row);
      return;
    }
    box.appendChild(el('div', 'cg-rec-head', t('cg.applyRecMany', { n: aRec.length })));
    for (const r of aRec) {
      const row = el('div', 'cg-rec-row');
      row.appendChild(el('span', 'grow', `${r.name} · ${t(`cg.applyRec.${r.kind}`)}`));
      action(r, row, null);
      box.appendChild(row);
    }
  }

  function goStep(n: CgStep): void {
    if (n === 8) {
      if (!canStep8() && !applyBusy() && mode8 !== 'result') return;
      dropLoadedBand();
      band7 = []; planIssues = []; err7 = null; warn7 = null; paint7();
      ctx.switchStep(() => { step = 8; sub = null; sub5 = null; sub6 = null; sub8 = null; });
      // 8에 들어올 때마다 검사(§3.6 ③) — 목록 모드일 때만
      if (mode8 === 'list') { focusAfter8 = true; check8(); }
      render();
      focus8();
      return;
    }
    band8 = []; sub8 = null;
    if (n >= 2 && n !== 7 && !result) return;
    if (n === 7 && !genBusy() && mode7 !== 'result' && !canStep7()) return;
    if ((n === 5 || n === 6) && !canStep7()) return;
    if (n !== 2) dropLoadedBand();
    if (n !== 7) { band7 = []; planIssues = []; err7 = null; warn7 = null; paint7(); }
    ctx.switchStep(() => { step = n; sub = null; sub5 = null; sub6 = null; });
    // 5 · 7단계에 들어올 때마다 변수를 읽는다(§3.4 ② · ⑤ — 하위 화면에서 돌아올 때는 빼고)
    if (n === 5 || (n === 7 && mode7 === 'approve')) { focusAfterRead = true; readMap(); }
    else render();
    if (n === 7) focus7();
    else if (n === 5) ($('cgBody5').querySelector<HTMLElement>('button.cg-item') ?? $('btnCgNext5')).focus();
    else if (n === 6) ($('cgBody6').querySelector<HTMLElement>('button.cg-item') ?? $('btnCgNext6')).focus();
    else if (n === 1) { peekNow(); $('btnCgAnalyze').focus(); }
    else if (n === 2) $('cgTree').focus();
    else focusRow(null);
  }
  /** 분석 — 3 · 4단계에서 정한 것이 있으면 먼저 확인(§3.2 ⑥). 확인하면 계획을 비운다. */
  function guardAnalyze(run: () => void): void {
    const leave = revertable8() > 0;
    if (!plan || !result || !planTouched(plan)) { if (leave) leave8(run); else run(); return; }
    ctx.confirm(leave ? `${t('cg.reanalyzeConfirm')} ${t('cg.applyLeaveAsk')}` : t('cg.reanalyzeConfirm'), t('cg.reanalyze'), () => {
      if (result) { plan = initPlan(result.snapshot, result.analysis); savedPlan = plan; } // 저장소의 계획은 clearPlan이 지운다(§3.2 ⑧ 2)
      pendingClear = true;
      run();
    });
  }

  /* ---------- 이벤트 연결(한 번) ---------- */
  $('btnCgAnalyze').addEventListener('click', (e) => {
    if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true') return;
    const f = peek?.frame;
    if (f) guardAnalyze(() => analyze(f.id, 'cgStatus', f));
  });
  $('btnCgReanalyze').addEventListener('click', (e) => {
    if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true' || !result) return;
    const id = result.snapshot.rootId;
    guardAnalyze(() => analyze(id, 'cgStatus2', null));
  });
  const locked = (e: Event): boolean => (e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true';
  $('btnCgNext2').addEventListener('click', (e) => { if (!locked(e)) goStep(3); });
  // 3단계 아래 줄 — 목록: [‹ 2 결과] [다음 — 범위 →] · 하위: [받지 않기] [Set으로 받기] · 받을 수 없는 묶음: [‹ 3 검토]
  $('btnCgBack3').addEventListener('click', () => {
    if (!sub) { goStep(2); return; }
    const x = draftOf(sub);
    if (x && x.d.kind !== 'blocked') plan = rejectDraft(plan!, sub);
    closeSub();
  });
  $('btnCgNext3').addEventListener('click', (e) => {
    if (locked(e)) return;
    if (!sub) { goStep(4); return; }
    const x = draftOf(sub);
    if (!x || validateDraft(x.d)) return;
    plan = takeDraft(plan!, sub);
    closeSub();
  });
  $('btnCgBack4').addEventListener('click', () => { if (sub) closeSub(); else goStep(3); });
  $('btnCgNext4').addEventListener('click', (e) => { if (!locked(e) && !sub) goStep(5); }); // CG9-D1 — 4 → 5
  $('btnCgBack5').addEventListener('click', () => { if (sub5) closeSub5(); else goStep(4); });
  $('btnCgNext5').addEventListener('click', (e) => { if (!locked(e) && !sub5) goStep(6); }); // CG10-D1 — 5 → 6
  $('btnCgBack6').addEventListener('click', () => { if (sub6) closeSub6(); else goStep(5); });
  $('btnCgNext6').addEventListener('click', (e) => { if (!locked(e) && !sub6) goStep(7); }); // 6 → 7
  $('btnCgBack7').addEventListener('click', (e) => {
    if (locked(e)) return;
    if (mode7 === 'result') { clearAsk(); return; } // [이번 생성 지우기]
    if (mode7 === 'approve') goStep(6); // [‹ 6 속성]
  });
  $('btnCgNext7').addEventListener('click', (e) => {
    if (locked(e)) return;
    if (mode7 === 'approve') { make(); return; }
    if (mode7 === 'running') { mode7 = 'stopping'; ctx.send({ type: 'CG_GEN_CANCEL' }, true); render(); return; } // [취소]
    if (mode7 === 'result') leave8(() => { outcome = null; drop8(); mode7 = 'approve'; goStep(1); }); // [처음으로] — 계획 · 분석은 그대로
  });
  $('btnCgGo7').addEventListener('click', (e) => { if (!locked(e)) goStep(8); }); // [8 적용 →]
  // 8단계 아래 줄 — 목록: [‹ 7 만들기] [적용] · 하위: [‹ 8 적용] [넣기]/[바꾸기] · 실행: [취소] · 결과: [원본 되돌리기] [목록으로] [처음으로]
  $('btnCgBack8').addEventListener('click', (e) => {
    if (locked(e)) return;
    if (mode8 === 'result') {
      if (!res8) return;
      ctx.confirm(t('cg.revertAsk', { n: res8.revertable }), t('cg.revertOk'), () => revert8());
      return;
    }
    if (sub8) { sub8 = null; render(); focus8(); return; }
    goStep(7);
  });
  $('btnCgMid8').addEventListener('click', (e) => {
    if (locked(e) || mode8 !== 'result') return;
    const go = (): void => { res8 = null; mode8 = 'list'; focusAfter8 = true; check8(); render(); };
    if (revertable8()) ctx.confirm(t('cg.applyToListAsk'), t('cg.applyToList'), go);
    else go();
  });
  $('btnCgNext8').addEventListener('click', (e) => {
    if (locked(e)) return;
    if (mode8 === 'running') { mode8 = 'stopping'; ctx.send({ type: 'CG_APPLY_CANCEL' }, true); render(); return; }
    if (mode8 === 'result') { goStep(1); return; } // [처음으로] — 7 · 8단계 결과는 그대로
    if (sub8) {
      const s = sub8;
      const o = s.check.options.find((x) => `${x.unitId}|${x.combo}` === s.pick);
      if (!o) return;
      const upd = { unitId: o.unitId, combo: o.combo, label: o.label };
      if (s.adding) rows8 = addRows(rows8, [{ ...s.check, ...upd, source: 'manual', on: true }]).rows;
      else rows8 = rows8.map((r) => (r.nodeId === s.check.nodeId ? { ...r, ...upd } : r));
      sub8 = null;
      focusAfter8 = true;
      check8();
      render();
      return;
    }
    run8();
  });
  for (const [id, key] of [['cgTree', 'tree'], ['cgCands', 'cands']] as const) {
    const box = $(id);
    box.addEventListener('scroll', () => { if (drawn === result) inner[key] = box.scrollTop; });
    box.addEventListener('keydown', (e) => {
      const page = Math.max(32, box.clientHeight - 32);
      const d = e.key === 'ArrowDown' ? 32 : e.key === 'ArrowUp' ? -32 : e.key === 'PageDown' ? page : e.key === 'PageUp' ? -page : 0;
      if (!d) return;
      e.preventDefault();
      box.scrollTop += d;
    });
  }
  window.addEventListener('resize', () => { if (ctx.visible() && step === 2) fit(); });

  return {
    step: (): CgStep => step,
    /** 화면에 들어옴(도구 목록에서 · 다른 도구에서). */
    enter(): void {
      render();
      peekNow();
      scanRecovery(); // 끝나지 않은 생성(§3.3 ⑥ — 들어올 때마다 · 조용한 읽기)
      scanApply(); // 끝나지 않은 적용(§3.6 ⑨)
      if (step === 5 || (step === 7 && mode7 === 'approve')) readMap(); // 변수 읽기(§3.4 ② · ⑤)
      // 다시 열 때 한 번 — 결과가 없고 분석 중이 아닐 때(조용한 읽기 — §3.2 ⑧ 4)
      if (loadReq === 0 && !result && !analyzeReq) loadReq = ctx.send({ type: 'CG_LOAD' }, true);
      else if (loadReq === 0) loadReq = -1;
    },
    /** 들어올 때 포커스 — 1단계 [분석](잠겨 있어도 aria-disabled라 받음), 2단계 "레이어 구조" 칸. */
    enterFocus(): void {
      if (step === 8) focus8();
      else if (step === 7) focus7();
      else if (step === 1) $('btnCgAnalyze').focus();
      else if (step === 2) $('cgTree').focus();
      else if (step === 5) ($('cgBody5').querySelector<HTMLElement>(sub5 ? 'input' : 'button.cg-item') ?? $(sub5 ? 'btnCgBack5' : 'btnCgNext5')).focus();
      else if (step === 6) ($('cgBody6').querySelector<HTMLElement>(sub6 ? 'input[type="checkbox"]:not(:disabled)' : 'button.cg-item') ?? $(sub6 ? 'btnCgBack6' : 'btnCgNext6')).focus();
      else if (sub) { const b = $(`cgBody${step}`).querySelector<HTMLElement>('input:not(:disabled)'); (b ?? $(step === 3 ? 'btnCgBack3' : 'btnCgBack4')).focus(); }
      else focusRow(null);
    },
    /** SELECTION_STATE · 탭 · 최소화에서 돌아옴 · 작업 뒤 다시 읽기. */
    reread(): void { if (ctx.visible()) { render(); peekNow(); } },
    /** 쓰기 잠금이 바뀜 — 버튼 잠금 · 미룬 읽기 한 번. */
    onLocks(): void {
      if (!ctx.visible()) return;
      render();
      if (peekDeferred && !ctx.writeLockReason()) peekNow();
    },
    takes,
  };
}
