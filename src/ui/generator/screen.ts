/* ============================================================
   ui/generator/screen.ts — 도구 탭 "컴포넌트 만들기" 1 분석 › 2 미리보기 › 3 만들기 › 4 적용(B.115 — generator.md §3.7)
   2 미리보기 = 목록(줄마다 Variant · 속성 · 변수 예고 · 켜기 하나) + 단위 하위 화면(탭 구성 · 속성 · 매핑) + 분석 자세히(옛 2 결과).
   내부 단계 번호는 1 · 2 · 7(만들기) · 8(적용) — 화면에 보이는 번호는 1 · 2 · 3 · 4(visNo).
   상태는 여기서 들고, 공통(보내기 · 오류 상자 · 쓰기 잠금 · 탭 상태)은 ui.ts가 ctx로 넘긴다.
   ============================================================ */

import type { UiToCode, CodeToUi } from '../../shared/messages';
import type { CgAnalysis, CgEvidence, CgGroup, CgPeekFrame, CgPeekReason, FrameSnapshot, LayerPath } from '../../component/model';
import { BOUND_GROUPS, boundSummary, candidateNameHint, summaryCounts, treeRows, type TreeMark, type TreeTail } from '../../component/analyze';
import { pathKey } from '../../component/scan';
import {
  initPlan, planTouched, dupeCombos, comboKey, setAxisName, setValueName, setDefault, setUse, rejectDraft,
  takenCombos, effectiveCombos, setCheck, comboLocked, singleList, toggleSingle, scopeSummary, rowLocks, swapOn,
  type CgPlan, type GroupDraft, type SingleTag,
} from '../../component/plan';
import { validateDraft, validatePlan, type PlanIssue } from '../../component/validate';
import { setOn, fixKeys, togglePreviewSet, togglePreviewCombo, syncOnSet, normalizeLoaded, planWithOn, previewSummary, recommendPlan, needsReanalyzeConfirm, thumbItems, refreshTarget } from '../../component/preview';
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
/** 내부 단계 — 7 = 화면의 3 만들기 · 8 = 4 적용(B.115 §3.7 ①). 8 적용은 7단계 결과(성공 ≥ 1) 뒤에만(B.111 CG11-D3). */
export type CgStep = 1 | 2 | 7 | 8;
/** 화면에 보이는 단계 번호(§3.7 ①). */
const visNo = (n: CgStep): number => (n === 7 ? 3 : n === 8 ? 4 : n);
/** 2 미리보기 단위 하위 화면의 탭(§3.7 ④). */
type Tab = 'config' | 'props' | 'map';

type Slot = 'cgStatus' | 'cgStatus2';
const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
const MARK: Record<TreeMark, string> = { frame: '▢', text: 'T', instance: '◇', image: '▣', other: '·' };

export function createGenerator(ctx: CgCtx) {
  const { t } = ctx;
  let step: CgStep = 1;
  /** 2 미리보기 — 목록 · 분석 자세히(옛 2 결과) · 단위 하위 화면(§3.7 ③ · ④). */
  let view2: 'list' | 'detail' | 'unit' = 'list';
  /** 하위 화면의 단위 id(`set:{묶음 열쇠}` — 받을 수 없는 묶음도 · `single:{경로 열쇠}`). */
  let unit2: string | null = null;
  let tab2: Tab = 'config';
  /** 같은 단위를 다시 열면 마지막 탭(§3.7 ④). */
  const lastTab = new Map<string, Tab>();
  /** #cgStatus2 한 자리(§3.7 ③ 우선순위) — 분석 오류(또는 쓰기 잠금 경고) > 계획 저장 실패 > 변수 읽기 실패 > 불러옴 띠. */
  let anaErr2: { raw: string } | { warn: string } | null = null;
  let saveErr2: string | null = null;
  let painted2 = '';
  /** 2 미리보기 계획(화면 메모리 — 분석 결과가 오면 새로 시작). */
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
  /** B.163 §3.12 ⑥ — 2 미리보기에서 마지막으로 분석을 보낸 Frame([Try again] 대상). */
  let retry2Id: string | null = null;
  /** 불러오기 — 0 = 아직 안 물음, -1 = 물었고 끝남, 그 밖 = 기다리는 번호. */
  let loadReq = 0;
  /** 불러옴 띠를 보일 차례(화면이 안 보일 때 답이 오면 다시 들어올 때 보임). */
  let loadedBand = false;
  /** B.138 §3.9 ⑮ — 불러온 분석이 지금 Frame과 다름. */
  let loadedStale = false;
  let planSaveReq = 0;
  /* B.137 그림(§3.8 ④) — 노드 id → objectURL(null = 못 찍음). 같은 분석 동안 기억. */
  const thumbs = new Map<string, string | null>();
  let thumbQueue: string[] = [];
  /** 보낸 요청에 든 id(답을 기다림 — 다시 넣지 않음). */
  let thumbFlight: string[] = [];
  let thumbReq = 0;
  let thumbIo: IntersectionObserver | null = null;
  /** 2 미리보기 「더 보기」 펼침(§3.8 ② — 새 분석 · 불러오기에서 닫힘). */
  let moreOpen = false;
  /** B.139 §3.10 ① — 사용자가 바꾼 펼침(켠 Set 줄 · 바꿀 때마다 새 Map — drawn2 ===) · ② 꺼진 Components 펼침. 수명 = moreOpen. */
  let fold2 = new Map<string, boolean>();
  let offOpen2 = false;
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
  /** 들어온 직후 읽기 — 답이 오면 첫 칸에 포커스(§3.4 ⑦ — 3 만들기). */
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
  let aRecLeft: { name: string; reason: string }[] = []; // B.121 — 사유는 줄마다(복구 못함 · 지우지 못함)
  const applyBusy = (): boolean => mode8 === 'running' || mode8 === 'stopping';
  /** 계획이 바뀌었으면 저장을 보낸다 — render · editSub에서 부름. */
  function persist(): void {
    if (!plan || plan === savedPlan || !result || !analysisVersion) return;
    savedPlan = plan;
    planSaveReq = ctx.send({ type: 'CG_SAVE_PLAN', rootId: result.snapshot.rootId, analysisVersion, plan }, true);
  }
  function dropLoadedBand(): void {
    if (!loadedBand) return;
    loadedBand = false;
    paint2();
  }
  /** #cgStatus2 — 맨 앞 하나만 그린다. 같은 것이면 다시 그리지 않음(§3.7 ③). */
  function paint2(): void {
    const a = anaErr2;
    const key = a ? ('raw' in a ? `a:${a.raw}` : `w:${a.warn}`) : saveErr2 ? `s:${saveErr2}` : mapFail ? 'm' : loadedBand ? (loadedStale ? 'ls' : 'l') : '';
    if (key === painted2) return;
    painted2 = key;
    if (a && 'raw' in a) ctx.showError('cgStatus2', a.raw, () => retry('cgStatus2'));
    else if (a) ctx.setWarn('cgStatus2', a.warn);
    else if (saveErr2) ctx.showError('cgStatus2', saveErr2, () => { savedPlan = null; persist(); });
    else if (mapFail) ctx.showError('cgStatus2', 'cg.err.mapRead', () => readMap());
    else if (loadedBand) ctx.setInfo('cgStatus2', t(loadedStale ? 'cg.loadedStale' : 'cg.loaded'));
    else ctx.dropError('cgStatus2');
  }

  /* ---------- 보내기 ---------- */
  function peekNow(): void {
    if (!ctx.visible() || analyzeReq || !(step === 1 || (step === 2 && view2 === 'list' && result))) return; // B.163 — 2 미리보기 목록에서도(§3.12 ③)
    if (ctx.writeLockReason()) { peekDeferred = true; return; }
    peekDeferred = false;
    peekReq = ctx.send({ type: 'CG_PEEK' }, true);
  }
  function analyze(nodeId: string, slot: Slot, frame: CgPeekFrame | null): void {
    if (slot === 'cgStatus2') { anaErr2 = null; loadedBand = false; paint2(); }
    else ctx.dropError(slot);
    analyzeSlot = slot;
    if (slot === 'cgStatus2') retry2Id = nodeId;
    frozen = frame;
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
      anaErr2 = null; saveErr2 = null;
      result = { snapshot: msg.snapshot, analysis: msg.analysis };
      plan = recommendPlan(msg.snapshot, msg.analysis);
      savedPlan = plan; // 추천 계획은 분석과 함께 저장됨(§3.2 ⑧ 2 · B.137 §3.8 ①)
      resetThumbs();
      moreOpen = false;
      fold2 = new Map();
      offOpen2 = false;
      ap = null; checks = null; band7 = []; planIssues = [];
      if (!genBusy()) { mode7 = 'approve'; outcome = null; drop8(); }
      analysisVersion = msg.analysisVersion;
      pendingClear = false;
      if (loadReq > 0) loadReq = -1; // 늦은 불러오기 답은 버림
      loadedBand = false;
      inner.tree = 0;
      inner.cands = 0;
      const shown = ctx.visible();
      const toList = (): void => { step = 2; view2 = 'list'; unit2 = null; };
      if (step === 1 || step === 2) {
        if (shown) ctx.switchStep(toList);
        else toList(); // 나가 있었음 — 다시 들어올 때 2 미리보기 목록
      }
      readMap(); // 2 미리보기 목록에 들어옴 — 변수 읽기(§3.7 ③)
      if (shown && step === 2) focusList();
      peekNow(); // B.163 §3.12 ③ — 분석이 끝났으니 선택을 다시 읽음(안내 줄)
      return true;
    }
    if (msg.type === 'CG_LOADED') {
      if (msg.reqId !== loadReq) return true;
      loadReq = -1;
      if (!msg.loaded || result || analyzeReq) return true; // 없음 · 이미 분석함 — 1단계 그대로
      const l = msg.loaded;
      // B.138 §3.9 ⑯ — 지금 Frame과 다르거나 옛 규칙 분석이고, 사용자 결정이 추천과 같으면 저절로 다시 분석
      if (l.stale && !needsReanalyzeConfirm(l.snapshot, l.analysis, normalizeLoaded(l.plan ?? initPlan(l.snapshot, l.analysis))) && !ctx.writeLockReason()) {
        analyze(l.snapshot.rootId, 'cgStatus', null);
        return true;
      }
      result = { snapshot: l.snapshot, analysis: l.analysis };
      // 받음 · 만들 조합 0 묶음은 메모리에서만 받지 않음으로(§3.7 ③ — 버전 · 저장 그대로)
      const base = normalizeLoaded(l.plan ?? initPlan(l.snapshot, l.analysis));
      savedPlan = base;
      analysisVersion = l.analysisVersion;
      // B.137 — 켜고 끈 것이 없는 계획이면 그 위에 추천을 켜고 저장(§3.8 ①(ㄴ) — 고친 이름은 그대로)
      plan = planTouched(base) ? base : recommendPlan(l.snapshot, l.analysis, base);
      persist();
      resetThumbs();
      moreOpen = false;
      fold2 = new Map();
      offOpen2 = false;
      inner.tree = 0;
      inner.cands = 0;
      loadedBand = true;
      loadedStale = l.stale === true;
      const shown = ctx.visible();
      const toList = (): void => { step = 2; view2 = 'list'; unit2 = null; };
      if (shown) ctx.switchStep(toList);
      else toList();
      readMap();
      if (shown) focusList();
      peekNow(); // B.163 §3.12 ③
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
    if (msg.type === 'CG_THUMBS_RESULT') {
      if (msg.reqId !== thumbReq) return true; // 옛 답 — 버림(§3.8 ④)
      thumbReq = 0;
      thumbFlight = [];
      for (const it of msg.items) {
        const url = it.png ? URL.createObjectURL(new Blob([new Uint8Array(it.png)], { type: 'image/png' })) : null;
        thumbs.set(it.id, url);
        fillThumb(it.id);
      }
      pumpThumbs();
      return true;
    }
    if (msg.type === 'CG_PLAN_SAVED') {
      if (msg.reqId === planSaveReq && saveErr2) { saveErr2 = null; paint2(); }
      return true;
    }
    if (msg.type === 'CG_MAP_VARS') {
      if (msg.reqId !== mapReq) return true; // 더 새 읽기를 보냈음
      mapReq = 0;
      mapFail = false;
      mapVars = msg.vars;
      // 다시 그려도 포커스는 같은 칸(3 만들기에 들어온 직후면 ⑦의 첫 칸)
      const ae = document.activeElement as HTMLElement | null;
      const body = step === 2 || step === 7 ? $(`cgBody${step}`) : null;
      const key = body && ae && body.contains(ae) ? ae.dataset.key : undefined;
      render();
      if (!body || !ctx.visible()) return true;
      if (focusAfterRead && step === 7) { focusAfterRead = false; focus7(); }
      else if (key) body.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
      return true;
    }
    if (msg.type === 'ERROR' && msg.op === 'CG_MAP_READ') {
      if (msg.reqId !== mapReq) return true;
      mapReq = 0;
      mapFail = true;
      mapVars = null;
      render(); // 2 미리보기는 paint2 · 3 만들기는 paint7이 오류 상자를 그림
      return true;
    }
    if (msg.type === 'ERROR' && msg.op === 'CG_SAVE_PLAN') {
      if (msg.reqId !== planSaveReq) return true; // 더 새 저장을 보냈음
      saveErr2 = msg.message;
      paint2();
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
      if (slot === 'cgStatus') { errFrameId = target?.id ?? null; ctx.showError(slot, msg.message, () => retry(slot)); }
      else { anaErr2 = { raw: msg.message }; savedPlan = null; persist(); } // B.163 §3.12 ⑤ — 저장 순서(계획 먼저) 때문에 덮였을 수 있는 계획을 다시 저장
      render();
      peekNow(); // 분석이 끝났으니 다시 읽는다(1단계면)
      return true;
    }
    return false;
  }
  /** 오류 상자 [다시 시도] — 1단계는 지금 줄의 Frame, 2단계는 결과의 rootId(특례 — lastSentMsg를 다시 보내지 않음). */
  function retry(slot: Slot): void {
    const wl = ctx.writeLockReason();
    if (wl) {
      if (slot === 'cgStatus2') { anaErr2 = { warn: wl }; paint2(); } else ctx.setWarn(slot, wl);
      return;
    }
    if (slot === 'cgStatus') {
      const f = peek?.frame;
      if (f) analyze(f.id, 'cgStatus', f);
    } else if (result) analyze(retry2Id ?? result.snapshot.rootId, 'cgStatus2', null); // B.163 §3.12 ⑥ — 실패한 대상 그대로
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
      const label = `${visNo(n)} ${t(key)}`;
      // 분석 중에는 2 · 3 · 4 칸도 잠근다(§3.7 ①)
      const can = !current && !genBusy() && !applyBusy() && (n === 1 || (!analyzeReq && (n === 8 ? canStep8() : n === 7 ? canStep7() || mode7 === 'result' : !!result)));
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
    const subLine = (back: HTMLElement, name: string): void => {
      const nm = document.createElement('span');
      nm.className = 'cg-step is-current';
      nm.setAttribute('aria-current', 'page');
      nm.textContent = name;
      box.append(back, sep(), nm);
    };
    // 2 미리보기 하위 화면 — "2 미리보기 › {단위 이름}" · "2 미리보기 › 분석 자세히"(앞 칸 = 목록으로 · 분석 중에도 누름 — §3.7 ①)
    if (step === 2 && view2 !== 'list') {
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'cg-step link ds-btn--link';
      back.textContent = `${visNo(2)} ${t('cg.stepPreview')}`;
      back.addEventListener('click', () => closeSub2());
      subLine(back, view2 === 'detail' ? t('cg.detailName') : unitName(unit2 ?? ''));
      return;
    }
    // 4 적용 하위 화면 — "4 적용 › {대상 이름}"(§3.6 ①)
    if (step === 8 && sub8) {
      subLine(item(8, 'cg.stepApply', false, () => { sub8 = null; render(); focus8(); }), sub8.check.name);
      return;
    }
    box.append(item(1, 'cg.stepAnalyze', step === 1), sep(), item(2, 'cg.stepPreview', step === 2), sep(), item(7, 'cg.stepMake', step === 7), sep(), item(8, 'cg.stepApply', step === 8));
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
    $('cgPickHint').hidden = !!f || peek === null || peek.reason !== 'none'; // B.146 NS-D9 — 아무것도 고르지 않았을 때만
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
    const sets = a.groups.filter((g) => g.status === 'set' || g.status === 'swap'); // swap = B.138 §3.9 ⑥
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
      if (g.status === 'swap') box.appendChild(ind('', t(swapTailKey(!!g.iconSlots?.length, !!g.photoRels?.length))));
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
    return g.status === 'set' || g.status === 'swap' ? t('cg.setHead', { label: g.label, k: g.members.length }) : g.label;
  }
  const comboCount = (d: GroupDraft): { m: number; p: number } => ({
    m: new Set(d.byMember.map((_, i) => comboKey(d, i))).size,
    p: d.axes.reduce((s2, a) => s2 * a.values.length, 1),
  });
  /** 목록 줄 버튼(받을 수 없는 묶음 · 분석 자세히) — 이름 · 꼬리 둘째 줄 · ›. */
  function itemBtn(name: string, tail: string, key: string, onOpen: () => void, cls = ''): HTMLButtonElement {
    const b = el('button', `cg-item${cls ? ` ${cls}` : ''}`);
    b.type = 'button';
    b.dataset.key = key;
    const main = el('span', 'cg-item-main');
    const l1 = el('span', 'cg-item-l1', name);
    l1.style.display = 'block';
    main.appendChild(l1);
    if (tail) { const l2 = el('span', 'cg-item-l2', tail); l2.style.display = 'block'; main.appendChild(l2); }
    const chev = el('span', 'cg-chev', '›');
    chev.setAttribute('aria-hidden', 'true');
    b.append(main, chev);
    b.addEventListener('click', onOpen);
    return b;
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
  /* ---------- B.159 §3.11 ⑦ ⑧ — 꼬리 · 모양 바뀜 ---------- */
  function swapTailKey(icon: boolean, photo: boolean): string {
    return photo ? (icon ? 'cg.anSwapPhotoTail' : 'cg.anPhotoTail') : 'cg.anSwapTail';
  }
  /** 모양 바뀜 — swap 단위의 멤버 nodeId → 자세한 줄(툴팁용). */
  function reshapeByNode(u: GenUnitT | null | undefined): Map<string, string[]> {
    const out = new Map<string, string[]>();
    if (!u?.reshape || !u.swapMembers) return out;
    for (const r of u.reshape) {
      const m = u.swapMembers[r.member];
      if (!m) continue;
      const card = nodeName(m.candidate);
      out.set(m.nodeId, r.items.map((it) => it.kind === 'move'
        ? t('cg.reshapeMove', { card, layer: it.layer, d: it.d })
        : (it.root ? t('cg.reshapeSizeRoot', { card, axis: t(`cg.reshapeAxis.${it.axis}`), from: it.from, to: it.to }) : t('cg.reshapeSize', { card, layer: it.layer, axis: t(`cg.reshapeAxis.${it.axis}`), from: it.from, to: it.to })) + (it.kind === 'size' && it.wrap ? t('cg.reshapeWrap') : '')));
    }
    return out;
  }
  /** 한 줄 "n cards change shape when applied"(노란 글 · 툴팁에 자세히). 바뀌는 카드가 없으면 null. */
  function reshapeLine(u: GenUnitT | null | undefined, hover: boolean): HTMLElement | null {
    const by = reshapeByNode(u);
    if (!by.size) return null;
    const l = el('div', 'cg-reshape');
    l.appendChild(el('span', 'cg-reshape-h', t('cg.reshapeCount', { n: by.size })));
    if (hover) l.appendChild(el('span', 'cg-g', t('cg.reshapeHover')));
    l.title = [...by.values()].flat().join('\n');
    return l;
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

  /* ---------- 2 미리보기 — 예고 계산(§3.7 ③) ---------- */
  type GenUnitT = ApprovePlan['plan']['units'][number];
  /**
   * 단위 하나의 예고 — p = 켠 것으로 친 계획(켜져 있거나 강제 의존이면 지금 계획) · u = 그 계획의 단위(null = 구성을 정해야 켤 수 있음)
   * · editable = 지금 계획의 단위(켬 · 강제 의존 — 탭에서 고칠 수 있음) · 속성 · 매핑 표(매핑은 변수를 읽은 뒤).
   */
  interface Prev { p: CgPlan; u: GenUnitT | null; editable: boolean; forced: boolean; pt: PropUnitTable | null; mt: MapUnitTable | null }
  let prevMemo: { plan: CgPlan; vars: VarInfo[] | null; cur: ReturnType<typeof units5>; rows: Map<string, Prev> } | null = null;
  function prevOf(id: string): Prev | null {
    if (!result || !plan) return null;
    if (!prevMemo || prevMemo.plan !== plan || prevMemo.vars !== mapVars) prevMemo = { plan, vars: mapVars, cur: units5(), rows: new Map() };
    const hit = prevMemo.rows.get(id);
    if (hit) return hit;
    const cur = prevMemo.cur;
    let p: CgPlan = plan;
    let u: GenUnitT | null = cur?.units.find((x) => x.id === id) ?? null;
    const editable = !!u;
    if (!u) {
      const p2 = planWithOn(result.analysis, plan, id);
      if (p2) {
        p = p2;
        const ap2 = buildApprovePlan(result.analysis, p2, analysisVersion ?? '');
        if (!ap2.held.includes(id)) u = ap2.plan.units.find((x) => x.id === id) ?? null;
      }
    }
    const pt = u ? propTables(result.snapshot, result.analysis, [u], p.props ?? {})[0] ?? null : null;
    const mt = u && mapVars ? mapTables(result.snapshot, [u], mapVars, p.maps ?? {})[0] ?? null : null;
    const r: Prev = { p, u, editable, forced: !!cur?.ap5.forced.includes(id), pt, mt };
    prevMemo.rows.set(id, r);
    return r;
  }
  const ln = (cls = ''): HTMLElement => el('span', `cg-pv-ln${cls ? ` ${cls}` : ''}`);
  /** "Variant {v}" · 일부만 켰으면 "Variant {s} / {m}"(§3.7 ③ ⓐ). null = 아직 받을 수 없음. */
  function variantOf(d: GroupDraft, pv: Prev): { text: string; axes: { name: string; n: number; values: string[] }[]; def: string } | null {
    const dd = pv.p.drafts.find((x) => x.key === d.key);
    const tk = dd?.taken;
    if (!dd || !tk || !plan) return null;
    const { found } = takenCombos(dd);
    const m = found.length;
    const s = setOn(plan, d) ? effectiveCombos(plan, d).length : m;
    return {
      text: s === m ? t('cg.pvVariant', { v: m }) : t('cg.pvVariantOf', { s, m }),
      axes: tk.axes.map((a) => ({ name: a.name, n: a.values.length, values: a.values })),
      def: found.find((f) => f.isDefault)?.label ?? '',
    };
  }
  const PROP_ORDER = ['TEXT', 'BOOLEAN', 'INSTANCE_SWAP'] as const;
  /** 켠 줄 — B.138 Icon 자리 줄이 맨 앞(시안 "Swap Icon · Text Title …"), 나머지는 종류 순. */
  const propsOn = (pt: PropUnitTable): PropRow[] => [...pt.rows.filter((r) => r.on && r.iconSlot), ...PROP_ORDER.flatMap((k) => pt.rows.filter((r) => r.on && r.kind === k && !r.iconSlot))];
  /** 변수 연결 말 — 읽는 중 · 실패 · "변수 연결 {r}곳" · "붙일 변수 없음" + 오류(§3.7 ③ ⓒ). */
  function mapPart(mt: MapUnitTable | null, into: HTMLElement): void {
    if (!mt) { into.append(mapFail ? t('cg.err.mapRead') : t('cg.mapReading')); return; }
    const c = unitCounts(mt);
    into.append(c.a ? t('cg.mapSummary', { r: c.a }) : t('cg.mapNone'));
    if (c.x) into.appendChild(el('span', 'cg-warn', t('cg.mapTailErr', { x: c.x })));
  }
  /* ---------- B.137 그림 줄(§3.8 ② · ③ · ④) ---------- */
  function resetThumbs(): void {
    for (const u of thumbs.values()) if (u) URL.revokeObjectURL(u);
    thumbs.clear();
    thumbQueue = [];
    thumbFlight = [];
    thumbReq = 0;
    thumbIo?.disconnect();
    thumbIo = null;
  }
  function pumpThumbs(): void {
    if (thumbReq || !thumbQueue.length) return;
    const ids = thumbQueue.splice(0, 12);
    thumbFlight = ids;
    thumbReq = ctx.send({ type: 'CG_THUMBS', ids }, true);
  }
  /** 찍을 id를 줄에 넣는다 — 보내기는 모은 뒤 한 번(pumpThumbs). */
  function wantThumb(id: string): void {
    if (thumbs.has(id) || thumbQueue.includes(id) || thumbFlight.includes(id)) return;
    thumbQueue.push(id);
  }
  /** 받은 그림을 그 id의 칸들에 채운다(없으면 "—"). */
  function fillThumb(id: string): void {
    const url = thumbs.get(id);
    for (const box of Array.from(document.querySelectorAll<HTMLElement>(`[data-thumb="${CSS.escape(id)}"]`))) {
      if (box.dataset.filled) continue;
      box.dataset.filled = '1';
      box.replaceChildren();
      if (url) {
        const im = new Image();
        im.alt = '';
        im.addEventListener('load', () => { im.style.width = `${im.naturalWidth / 2}px`; im.style.height = `${im.naturalHeight / 2}px`; });
        im.src = url;
        box.classList.add('cg-th-img');
        box.appendChild(im);
      } else { box.classList.add('cg-th-none'); box.textContent = '—'; }
    }
  }
  /** 그림 줄 — max개까지 + "+n". wrap = 하위 화면 띠(줄바꿈). */
  function thumbStrip(id: string, pv: Prev, max: number, wrap: boolean): HTMLElement | null {
    if (!plan || !result) return null;
    const items = thumbItems(result.snapshot, result.analysis, plan, pv.p, id);
    if (!items.length) return null;
    const strip = el('span', `cg-th-row${wrap ? ' cg-th-wrap' : ''}`);
    strip.setAttribute('aria-hidden', 'true');
    if (!thumbIo && 'IntersectionObserver' in window) {
      thumbIo = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const b = e.target as HTMLElement; thumbIo?.unobserve(b); if (b.dataset.thumb) wantThumb(b.dataset.thumb); } pumpThumbs(); }, { rootMargin: '200px 0px' });
    }
    const chg = wrap ? reshapeByNode(pv.u) : new Map<string, string[]>(); // B.159 §3.11 ⑧
    for (const it of items.slice(0, max)) {
      const n = result.snapshot.nodes.find((x) => x.id === it.id);
      const w = n && n.size.h > 0 ? Math.min(96, Math.round((40 * n.size.w) / n.size.h)) : 56;
      const cell = el('span', `cg-th${it.dim ? ' cg-th-dim' : ''}`);
      cell.style.width = `${Math.max(56, w)}px`;
      const box = el('span', 'cg-th-box');
      box.dataset.thumb = it.id;
      box.style.width = `${Math.max(1, w)}px`;
      cell.appendChild(box);
      if (it.label !== null) cell.appendChild(el('span', 'cg-th-lb', it.label));
      const why = chg.get(it.id);
      if (why) { // 바뀌는 카드 — 노란 테두리 · 이름표 끝 " · Changes" · 툴팁에 자세히
        cell.classList.add('cg-th-chg');
        cell.style.width = 'auto'; // 이름표 + " · Changes"가 잘리지 않게
        const lb = cell.querySelector('.cg-th-lb');
        if (lb) lb.appendChild(el('span', 'cg-reshape-h', t('cg.reshapeTag')));
        cell.title = why.join('\n');
      }
      strip.appendChild(cell);
      if (thumbs.has(it.id)) queueMicrotask(() => fillThumb(it.id));
      else if (thumbIo) thumbIo.observe(box);
      else { wantThumb(it.id); queueMicrotask(pumpThumbs); }
    }
    if (items.length > max) strip.appendChild(el('span', 'cg-th-more', t('cg.thumbMore', { n: items.length - max })));
    return strip;
  }
  /** 요약 1줄(§3.8 ②) — Variant · 속성 · 변수(" · "), 꺼져 있고 검사 못 통과면 "Finish the variants first"(경고). */
  function summaryLine(d: GroupDraft | null, pv: Prev): HTMLElement {
    const l = ln();
    const parts: (string | Node)[][] = [];
    if (d) {
      const v = variantOf(d, pv);
      if (!v) { l.appendChild(el('span', 'cg-warn', t('cg.offFixNote'))); return l; }
      const dd = pv.p.drafts.find((x) => x.key === d.key)!;
      const miss = takenCombos(dd).missing.length;
      parts.push([v.text + (miss ? t('cg.setScopeMissing', { x: miss }) : '')]);
    }
    const tail: Node[] = [];
    if (pv.u && pv.pt) {
      const on = propsOn(pv.pt);
      if (!pv.pt.rows.length) parts.push([t('cg.pvPropNone')]);
      else if (!on.length) parts.push([t('cg.propNoneOn')]);
      else {
        const seg: (string | Node)[] = [];
        on.slice(0, 3).forEach((r, i) => { if (i) seg.push(' · '); seg.push(el('span', 'cg-pv-k', t(`cg.pvKind.${r.kind}`)), ` ${r.name}`); });
        if (on.length > 3) seg.push(t('cg.pvMore', { n: on.length - 3 }));
        parts.push(seg);
      }
      const x = propCounts(pv.pt).x;
      if (x) tail.push(el('span', 'cg-warn', t('cg.pvNameErr', { x })));
      const m = el('span');
      mapPart(pv.mt, m);
      parts.push([m]);
    } else if (!d) parts.push([t('cg.pvAfterConfig')]);
    parts.forEach((seg, i) => { if (i) l.append(' · '); l.append(...seg); });
    l.append(...tail);
    if (d && plan && fixKeys(plan).includes(d.key)) l.appendChild(el('span', 'cg-warn', t('cg.pvFix')));
    return l;
  }
  /** B.139 §3.10 ① — 펼친 켠 Set의 읽기만 표(Variant 축 · 켠 속성 · 최대 8 + "+n more") + 끝 줄(변수 · 오류). */
  function propTableLines(d: GroupDraft, pv: Prev): HTMLElement[] {
    const out: HTMLElement[] = [];
    const dd = pv.p.drafts.find((x) => x.key === d.key);
    const tk = dd?.taken;
    const rows: [string, string, string][] = [];
    if (dd && tk && plan) {
      const on = new Set(setOn(plan, d) ? effectiveCombos(plan, d) : takenCombos(dd).found.map((f) => f.combo));
      tk.axes.forEach((ax, k) => {
        const used = new Set([...on].map((c) => Number(c.split('.')[k])));
        rows.push([t('cg.pvKind.VARIANT'), ax.name, ax.values.filter((_, i) => used.has(i)).join(' · ')]);
      });
    }
    const on = pv.pt ? propsOn(pv.pt) : [];
    const sel = new Set(pv.u?.variants.selected ?? []);
    for (const r of on) {
      let v = '';
      if (r.iconSlot) {
        const sl = (pv.u?.iconSlots ?? []).find((x) => pathKey(x.path) === pathKey(r.iconSlot!.path));
        const keys = new Set(Object.entries(sl?.byCombo ?? {}).filter(([c]) => !sel.size || sel.has(c)).map(([, k]) => k));
        v = (r.mainName ?? '') + (keys.size > 1 ? t('cg.pvIconMore', { n: keys.size - 1 }) : '');
      } else if (r.kind === 'TEXT') v = `“${(r.text ?? '').replace(/\s+/g, ' ').trim()}”`;
      else if (r.kind === 'BOOLEAN') v = t(r.visible === false ? 'cg.pvBoolOff' : 'cg.pvBoolOn');
      else v = (r.mainName ?? '') + (r.variantName ? ` · ${r.variantName}` : '');
      rows.push([t(`cg.pvKind.${r.kind}`), r.name, v]);
    }
    if (rows.length) {
      const tb = el('span', 'cg-pt');
      for (const [k, n, v] of rows.slice(0, 8)) {
        const tr = el('span', 'cg-pt-r');
        tr.append(el('span', 'cg-pt-k', k), el('span', 'cg-pt-n', n), el('span', 'cg-pt-v', v));
        tb.appendChild(tr);
      }
      if (rows.length > 8) tb.appendChild(el('span', 'cg-pt-r cg-pt-more', t('cg.pvRowsMore', { n: rows.length - 8 })));
      out.push(tb);
    }
    // 끝 줄 — 속성 없음 말(켠 속성 0) · 변수 · 오류 꼬리(지금 요약과 같은 조건)
    const l = ln('cg-pt-end');
    const parts: (string | Node)[] = [];
    if (pv.pt && !on.length) parts.push(t(pv.pt.rows.length ? 'cg.propNoneOn' : 'cg.pvPropNone'));
    if (pv.u && pv.pt) { const m = el('span'); mapPart(pv.mt, m); parts.push(m); }
    parts.forEach((x, i) => { if (i) l.append(' · '); l.append(x); });
    if (pv.pt) { const x = propCounts(pv.pt).x; if (x) l.appendChild(el('span', 'cg-warn', t('cg.pvNameErr', { x }))); }
    if (plan && fixKeys(plan).includes(d.key)) l.appendChild(el('span', 'cg-warn', t('cg.pvFix')));
    if (l.childNodes.length) out.push(l);
    return out;
  }
  /** 목록 줄 — [체크] + 이름 · 예고 줄 · ›(누르면 하위 화면). 체크 잠금은 aria-disabled + 툴팁(누르면 아무 일 없음). */
  function previewRow(id: string, name: string, tail: string, state: 'on' | 'off' | 'mixed', lock: string | null, onToggle: () => void, lines: HTMLElement[], fold?: { open: boolean; toggle: () => void }): HTMLElement {
    const row = el('div', 'cg-pv');
    const cb = el('input');
    cb.type = 'checkbox';
    cb.checked = state === 'on';
    cb.indeterminate = state === 'mixed';
    if (state === 'mixed') cb.setAttribute('aria-checked', 'mixed');
    cb.dataset.key = `cb:${id}`;
    cb.setAttribute('aria-label', name);
    if (lock) { cb.setAttribute('aria-disabled', 'true'); cb.title = lock; }
    cb.addEventListener('click', (e) => { if (lock) e.preventDefault(); });
    cb.addEventListener('change', onToggle);
    const open = el('button', 'cg-pv-open');
    open.type = 'button';
    open.dataset.key = `open:${id}`;
    const main = el('span', 'cg-item-main');
    const l1 = el('span', 'cg-pv-l1');
    l1.appendChild(el('span', 'cg-pv-name', name));
    if (tail) l1.appendChild(el('span', 'cg-pv-tail', tail));
    main.append(l1, ...lines);
    if (!fold) {
      const chev = el('span', 'cg-chev', '›');
      chev.setAttribute('aria-hidden', 'true');
      open.append(main, chev);
      open.addEventListener('click', () => openUnit(id));
      row.append(cb, open);
      return row;
    }
    // B.139 §3.10 ① — 펼칠 수 있는 줄: ▸/▾ · 본문 누르면 펼침 · [Edit] = 하위 화면
    const fb = el('button', 'cg-pv-fold', fold.open ? '▾' : '▸');
    fb.type = 'button';
    fb.dataset.key = `fold:${id}`;
    fb.setAttribute('aria-expanded', String(fold.open));
    fb.setAttribute('aria-label', t('cg.pvFoldAria', { name }));
    fb.addEventListener('click', fold.toggle);
    open.append(main);
    open.addEventListener('click', fold.toggle);
    const edit = el('button', 'ds-btn ds-btn--secondary ds-btn--sm cg-pv-edit', t('cg.pvEdit'));
    edit.type = 'button';
    edit.dataset.key = `edit:${id}`;
    edit.addEventListener('click', () => openUnit(id));
    row.classList.add('cg-pv-fd');
    row.append(cb, fb, open, edit);
    return row;
  }
  /** 목록에서 켜고 끈 뒤 — 다시 그리고 포커스는 같은 칸. */
  function redraw2(focusKey: string): void {
    render();
    const box2 = $('cgBody2');
    (box2.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`) ?? (focusKey.startsWith('cb:') ? box2.querySelector<HTMLElement>('[data-key="offMore"]') : null))?.focus({ preventScroll: true }); // B.139 ② 끈 줄이 접히면 단추로
  }
  function renderList(box: HTMLElement): void {
    if (!plan || !result) return;
    const a = result.analysis;
    const p = plan;
    const rows = p.drafts.map((d, i) => ({ d, g: a.groups[i] }));
    const sets = [...rows.filter((x) => x.d.kind === 'set'), ...rows.filter((x) => x.d.kind === 'noAxis')];
    const blocked = rows.filter((x) => x.d.kind === 'blocked');
    const singles = singleList(a, p);
    const swaps = rows.filter((x) => x.d.kind === 'swap'); // B.138 §3.9 ⑥ — 「Components」 부분 맨 앞
    const locks = rowLocks(a, p);
    const lockTail = (l: { tail: 'icon' | 'swapInner'; unit: string }): string => t(l.tail === 'icon' ? 'cg.iconSlotTail' : 'cg.swapInnerTail', { name: unitName(l.unit) });
    const forced = new Set(units5()?.ap5.forced ?? []);
    const setsOn = sets.filter((x) => setOn(p, x.d) && !locks.sets.has(x.d.key)).length;
    const singlesOn = singles.filter((x) => p.pickSingles.includes(x.key) && !locks.singles.has(x.key)).length + swaps.filter((x) => swapOn(p, x.d)).length;
    box.appendChild(el('div', 'cg-pv-head', t('cg.pvHead', { name: result.snapshot.nodes[0]?.name ?? '', a: sets.length, b: singles.length + swaps.length }) + (a.applied ? t('cg.pvApplied', { a: a.applied }) : ''))); // B.138 §3.9 ⑭
    box.appendChild(el('div', 'cg-hint', setsOn || swaps.some((x) => swapOn(p, x.d)) ? t('cg.previewHint') : t('cg.previewHintNone'))); // B.137 — 켠 Set 기준(§3.8 ①) · B.138 swap 묶음 포함
    // 1 Set(Set 후보 · 축 없음 묶음)
    box.appendChild(el('div', 'cg-sec2', t('cg.pvSecSet', { s: setsOn, a: sets.length })));
    if (!sets.length) box.appendChild(el('div', 'cg-line', t('cg.none')));
    let nOn = 0; // B.139 §3.10 ① — 켠 Set 순번(처음 상태: 켠 Set 4개+면 첫 줄만 펼침)
    for (const { d, g } of sets) {
      const id = `set:${d.key}`;
      const pv = prevOf(id);
      if (!pv) continue;
      const lk = locks.sets.get(d.key); // B.138 — ⑥ 안쪽 Set은 잠금 · 끔으로 보임
      const on = setOn(p, d) && !lk;
      const issue = on || lk ? null : validateDraft(d);
      const toggle = (): void => { plan = togglePreviewSet(plan!, d.key); redraw2(`cb:${id}`); };
      if (on) {
        const open = fold2.get(id) ?? (setsOn <= 3 || nOn === 0);
        nOn++;
        const fold = { open, toggle: (): void => { fold2 = new Map(fold2).set(id, !open); redraw2(`fold:${id}`); } };
        if (!open) {
          const lines: HTMLElement[] = [summaryLine(d, pv)];
          const th = thumbStrip(id, pv, 6, false);
          if (th) lines.push(th);
          box.appendChild(previewRow(id, groupName(g), '', setCheck(p, d), null, toggle, lines, fold));
          continue;
        }
        const v = variantOf(d, pv);
        const dd = pv.p.drafts.find((x) => x.key === d.key);
        const miss = dd ? takenCombos(dd).missing.length : 0;
        const lines: HTMLElement[] = [];
        const th = thumbStrip(id, pv, 6, false);
        if (th) lines.push(th);
        lines.push(...propTableLines(d, pv));
        box.appendChild(previewRow(id, groupName(g), v ? v.text + (miss ? t('cg.setScopeMissing', { x: miss }) : '') : '', setCheck(p, d), null, toggle, lines, fold));
        continue;
      }
      const lines: HTMLElement[] = [summaryLine(d, pv)];
      const th = thumbStrip(id, pv, 6, false);
      if (th) lines.push(th);
      box.appendChild(previewRow(id, groupName(g), lk ? lockTail(lk) : '', 'off', lk ? lockTail(lk) : issue ? t(`cg.issue.${issue}`) : null, toggle, lines));
    }
    // 2 단일 Component(옛 4단계 단일 목록 — 강제 의존은 끈 채 "필요 · 하위")
    box.appendChild(el('div', 'cg-sec2', t('cg.pvSecSingle', { s: singlesOn, b: singles.length + swaps.length })));
    if (!singles.length && !swaps.length) box.appendChild(el('div', 'cg-line', t('cg.none')));
    // B.139 §3.10 ② — 켠 줄 · 강제 의존 줄은 보이고, 나머지(꺼진 · 잠긴)는 "{n} more components (off)" 아래로 접는다
    const shown: HTMLElement[] = [];
    const folded: HTMLElement[] = [];
    for (const { d, g } of swaps) {
      const id = `swap:${d.key}`;
      const pv = prevOf(id);
      if (!pv) continue;
      const isOn = swapOn(p, d);
      const issue = isOn ? null : validateDraft(d);
      const lines: HTMLElement[] = [summaryLine(null, pv)];
      const th = thumbStrip(id, pv, 6, false);
      if (th) lines.push(th);
      (isOn ? shown : folded).push(previewRow(id, groupName(g), '', isOn ? 'on' : 'off', issue ? t(`cg.issue.${issue}`) : null, () => { plan = togglePreviewSet(plan!, d.key); redraw2(`cb:${id}`); }, lines));
    }
    for (const sgl of singles) {
      const id = `single:${sgl.key}`;
      const pv = prevOf(id);
      if (!pv) continue;
      const lk = locks.singles.get(sgl.key); // B.138 — Icon 자리 · ⑥ 안쪽은 잠금 · 끔으로 보임
      const isF = !lk && forced.has(id) && !p.pickSingles.includes(sgl.key);
      const isOn = !lk && p.pickSingles.includes(sgl.key);
      const tail = lk ? lockTail(lk) : [isF ? t('cg.makeForced') : '', singleTail(isF ? sgl.tags.filter((x) => x.k !== 'parent') : sgl.tags)].filter(Boolean).join(' · ');
      const lines: HTMLElement[] = [summaryLine(null, pv)];
      const th = thumbStrip(id, pv, 1, false);
      if (th) lines.push(th);
      (isOn || isF ? shown : folded).push(previewRow(id, nodeName(sgl.path), tail, isOn ? 'on' : 'off', lk ? lockTail(lk) : null, () => { plan = toggleSingle(plan!, sgl.key); redraw2(`cb:${id}`); }, lines));
    }
    box.append(...shown);
    if (folded.length) {
      const off = el('button', 'cg-pv-detail cg-pv-more cg-pv-off');
      off.type = 'button';
      off.dataset.key = 'offMore';
      off.setAttribute('aria-expanded', String(offOpen2));
      off.append(el('span', 'cg-pv-caret', offOpen2 ? '▾' : '▸'), t('cg.pvOffMore', { n: folded.length }));
      off.addEventListener('click', () => { offOpen2 = !offOpen2; redraw2('offMore'); });
      box.appendChild(off);
      if (offOpen2) box.append(...folded);
    }
    // B.137 「더 보기」 — 3 · 4부분을 접는다(§3.8 ②)
    const more = el('button', 'cg-pv-detail cg-pv-more');
    more.type = 'button';
    more.dataset.key = 'more';
    more.setAttribute('aria-expanded', String(moreOpen));
    more.append(el('span', 'cg-pv-caret', moreOpen ? '▾' : '▸'), blocked.length ? t('cg.pvMoreBtn', { c: blocked.length }) : t('cg.pvMoreBtn0'));
    more.addEventListener('click', () => { moreOpen = !moreOpen; redraw2('more'); });
    box.appendChild(more);
    if (!moreOpen) return;
    // 3 Set으로 만들 수 없는 묶음(없으면 부분째 없음)
    if (blocked.length) {
      box.appendChild(el('div', 'cg-sec2', t('cg.pvSecBlocked', { c: blocked.length })));
      for (const { d, g } of blocked) box.appendChild(itemBtn(groupName(g), t(`cg.blocked.${g.heldWhy === 'changed' ? 'changed' : 'conflict'}`), `open:set:${d.key}`, () => openUnit(`set:${d.key}`), 'cg-pv-blocked'));
    }
    // 4 분석 자세히(옛 2 결과)
    const detail = el('button', 'cg-pv-detail');
    detail.type = 'button';
    detail.dataset.key = 'open:detail';
    detail.append(t('cg.pvDetail', { i: summaryCounts(a).i, j: a.candidates.filter((c) => c.icon).length }), el('span', 'cg-chev', '›'));
    detail.addEventListener('click', () => openDetail());
    box.appendChild(detail);
  }

  /* ---------- 2 미리보기 — 단위 하위 화면(§3.7 ④) ---------- */
  /** 하위 화면에서 바뀌는 곳(입력할 때 다시 짓지 않고 고침 — 포커스 유지). */
  let subRefresh: (() => void) | null = null;
  /** 하위 화면에서 고침 — 켠 Set이면 맞을 때마다 받은 값에 반영(syncOnSet). DOM은 subRefresh가 맞추므로 그린 상태도 옮긴다. */
  function editSub(next: CgPlan): void {
    plan = unit2?.startsWith('set:') ? syncOnSet(next, unit2.slice(4)) : next;
    if (drawn2) drawn2.plan = plan;
    subRefresh?.();
    persist();
  }
  function renderBlocked(box: HTMLElement, g: CgGroup): void {
    box.appendChild(el('div', 'cg-hint', t(`cg.blockedHint.${g.heldWhy === 'changed' ? 'changed' : 'conflict'}`)));
    for (const e of g.evidence) box.appendChild(ind(t(`cg.ev.${e.kind}`), evidenceText(e, true)));
    box.appendChild(ind(t('cg.membersLabel'), g.members.map(nodeName).join(' · '), true));
  }
  /** 예고 띠 + 탭(§3.7 ④) — 고칠 때마다 다시 칠한다. */
  function paintHead(band: HTMLElement, tabs: HTMLElement, id: string): void {
    const pv = prevOf(id);
    band.replaceChildren();
    tabs.replaceChildren();
    if (!pv) return;
    const isSet = id.startsWith('set:');
    const l1 = el('div');
    l1.append(el('b', '', t(isSet ? 'cg.pvBandSet' : 'cg.pvBandOne')), ` · ${unitName(id)}`);
    band.appendChild(l1);
    if (isSet) {
      const d = draftOf(id.slice(4))?.d;
      const v = d ? variantOf(d, pv) : null;
      band.appendChild(el('div', '', v ? t('cg.pvBandAxes', { axes: v.axes.map((a) => `${a.name}(${a.n})`).join(' × '), variant: v.text, combo: v.def }) : t('cg.offFixNote')));
    }
    const l3 = el('div');
    if (pv.u && pv.pt) {
      const c = propCounts(pv.pt);
      const p = c.t + c.b + c.w;
      l3.append(p ? t('cg.pvBandProps', { p }) : t('cg.pvPropNone'), ' · ');
      mapPart(pv.mt, l3);
    } else l3.textContent = t('cg.pvAfterConfig');
    band.appendChild(l3);
    const th = thumbStrip(id, pv, 12, true); // B.137 — 띠 안 그림 줄(§3.8 ③)
    if (th) band.appendChild(th);
    // 탭 — Set 「구성」 · 「속성 {p}」 · 「매핑 {r}」(읽는 중 · 실패 · 계산 못 함이면 숫자 없이) · 오류는 " · 오류 {x}"
    const tabDefs: { k: Tab; label: string; x: number }[] = [];
    if (isSet) tabDefs.push({ k: 'config', label: t('cg.tabConfig'), x: 0 });
    const pc = pv.pt ? propCounts(pv.pt) : null;
    tabDefs.push({ k: 'props', label: pc ? t('cg.tabPropsN', { p: pc.t + pc.b + pc.w }) : t('cg.stepProps'), x: pc?.x ?? 0 });
    const mc = pv.mt ? unitCounts(pv.mt) : null;
    tabDefs.push({ k: 'map', label: mc ? t('cg.tabMapN', { r: mc.a }) : t('cg.stepMap'), x: mc?.x ?? 0 });
    for (const d of tabDefs) {
      const b = el('button', 'ds-tab');
      b.type = 'button';
      b.id = `cgTab-${d.k}`;
      b.dataset.tab = d.k;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(d.k === tab2));
      b.setAttribute('aria-controls', 'cgTabPanel');
      b.tabIndex = d.k === tab2 ? 0 : -1;
      b.append(d.label);
      if (d.x) b.appendChild(el('span', 'cg-warn', t('cg.mapTailErr', { x: d.x })));
      b.addEventListener('click', () => switchTab(d.k));
      tabs.appendChild(b);
    }
  }
  function switchTab(k: Tab): void {
    if (!unit2) return;
    tab2 = k;
    lastTab.set(unit2, k);
    render();
    document.getElementById(`cgTab-${k}`)?.focus({ preventScroll: true });
  }
  function renderUnit(box: HTMLElement): void {
    if (!plan || !result || !unit2) return;
    const id = unit2;
    const isSet = id.startsWith('set:');
    const x = isSet ? draftOf(id.slice(4)) : null;
    if (isSet && !x) return;
    if (x && x.d.kind === 'blocked') { renderBlocked(box, x.g); return; }
    const band = el('div', 'cg-band2');
    const tabs = el('div', 'ds-tabs cg-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', unitName(id));
    tabs.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const ks = Array.from(tabs.querySelectorAll<HTMLElement>('[role="tab"]'), (b) => b.dataset.tab as Tab);
      const i = ks.indexOf(tab2);
      e.preventDefault();
      switchTab(ks[(i + (e.key === 'ArrowRight' ? 1 : ks.length - 1)) % ks.length]);
    });
    const panel = el('div', 'cg-tabpanel');
    panel.id = 'cgTabPanel';
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', `cgTab-${tab2}`);
    box.append(band, tabs, panel);
    if (!isSet && tab2 === 'config') tab2 = 'props';
    paintHead(band, tabs, id);
    { const rl = reshapeLine(prevOf(id)?.u, true); if (rl) band.after(rl); } // B.159 §3.11 ⑧ — 띠 아래 한 줄
    if (tab2 === 'config' && x) { renderConfig(panel, x.d.key, () => paintHead(band, tabs, id)); return; }
    const pv = prevOf(id);
    if (!pv) return;
    if (!pv.u) { panel.appendChild(el('div', 'cg-line', t('cg.pvAfterConfig'))); return; }
    if (!pv.editable) panel.appendChild(el('div', 'cg-hint', t('cg.previewOffHint')));
    if (tab2 === 'props') renderPropTab(panel, pv);
    else renderMapTab(panel, pv);
  }
  /** 「구성」 탭 — 옛 3단계 하위 화면(축 · 멤버 표 · 조합 줄) + 켠 동안 "만들 조합"(옛 4단계 하위 — §3.7 ④). */
  function renderConfig(box: HTMLElement, key: string, onChange: () => void): void {
    const x = draftOf(key);
    if (!x || !result) return;
    const { g } = x;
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
    const combos = el('div', 'cg-combos');
    box.appendChild(combos);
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
      renderCombos(combos, key);
      onChange();
      renderFoot2();
      renderSteps();
    };
    subRefresh();
  }
  /** "만들 조합 · {s} / {m}"(켠 동안) · 꺼져 있으면 "켜면 찾은 조합을 모두 만들어요". */
  function renderCombos(box: HTMLElement, key: string): void {
    box.replaceChildren();
    const x = draftOf(key);
    if (!x || !plan) return;
    const { d, g } = x;
    if (!setOn(plan, d)) { box.appendChild(el('div', 'cg-line cg-combos-off', t('cg.pvCombosOff'))); return; }
    const { found, missing } = takenCombos(d);
    const sel = new Set(effectiveCombos(plan, d));
    box.appendChild(el('div', 'cg-sec2', t('cg.pvCombosHead', { s: sel.size, m: found.length })));
    for (const f of found) {
      const member = nodeName(g.members[f.member]);
      const locked = comboLocked(plan, d, f.combo);
      box.appendChild(checkRow(f.label, f.isDefault ? t('cg.defaultTail', { name: member }) : member, sel.has(f.combo) ? 'on' : 'off', () => toggleCombo2(key, f.combo), { key: `combo:${f.combo}`, ...(locked ? { disabled: t('cg.defaultLocked') } : {}) }).row);
    }
    for (const m of missing) box.appendChild(el('div', 'cg-line cg-line--row', t('cg.notMade', { combo: m })));
  }
  /** 만들 조합 체크 — 마지막 조합을 끄면 받지 않음 · 포커스는 [Set으로 만들기](§3.7 ④). */
  function toggleCombo2(key: string, combo: string): void {
    if (!plan) return;
    plan = togglePreviewCombo(plan, key, combo);
    if (drawn2) drawn2.plan = plan;
    subRefresh?.();
    persist();
    const x = draftOf(key);
    const target = x && setOn(plan, x.d) ? $('cgBody2').querySelector<HTMLElement>(`input[data-key="${CSS.escape(`combo:${combo}`)}"]`) : $('btnCgSetOn');
    target?.focus({ preventScroll: true });
  }

  /* ---------- 2 미리보기 — 그리기 · 이동 ---------- */
  /** 2 미리보기 DOM을 그린 상태(같으면 다시 짓지 않음 — 선택 · 잠금 알림이 와도 입력 포커스 유지). */
  let drawn2: { view: string; unit: string | null; tab: Tab; plan: CgPlan | null; vars: VarInfo[] | null; reading: boolean; fail: boolean; result: unknown; more: boolean; fold: Map<string, boolean>; off: boolean } | null = null;
  /** 하위 화면 스크롤 열쇠 — 열 때마다 새로(위에서 시작 · 2의 목록 열쇠를 덮어쓰지 않음 — §3.7 ⑦). */
  let subSeq = 0;
  /** [3 만들기 →] 잠금(앞의 것 하나 — §3.7 ③). */
  function nextLock2(): string | null {
    if (!result || !plan || !scopeSummary(result.analysis, plan).n) return t('cg.nextNone');
    if (fixKeys(plan).length) return t('cg.pvLockFix');
    const cur = units5();
    if (!cur) return null;
    if (propSummary(ptables(cur.units) ?? []).x) return t('cg.propLockName');
    const tbs = tables(cur.units);
    if (tbs && mapSummary(tbs).x) return t('cg.mapLockErr');
    return null;
  }
  /** 아래 고정 줄 — 목록: 요약 · [다시 분석] · [3 만들기 →] / 하위: [‹ 목록으로](+ 「구성」 탭 [Set으로 만들기] · [Set으로 만들지 않기]). */
  function renderFoot2(): void {
    const list = view2 === 'list';
    const re = $('btnCgReanalyze');
    const next = $('btnCgNext2');
    $('btnCgBack2').hidden = list;
    re.hidden = !list;
    next.hidden = !list;
    $('cgSum2').textContent = list && result && plan ? t('cg.pvSummary', previewSummary(result.analysis, plan)) : '';
    if (analyzeReq && analyzeSlot === 'cgStatus2') { $('cgReLabel').textContent = t('cg.analyzing'); lockBtn(re, t('cg.analyzing')); }
    else { $('cgReLabel').textContent = t('cg.reanalyze'); lockBtn(re, ctx.writeLockReason()); }
    lockBtn(next, analyzeReq ? t('cg.analyzing') : nextLock2()); // 분석 중에는 둘 다 잠금
    // B.163 §3.12 ② — 고정 줄 위 안내 한 줄(목록 · 분석 중 아님)
    const tg = list && result && !(analyzeReq && analyzeSlot === 'cgStatus2') ? refreshTarget(peek, result.snapshot.rootId) : null;
    const noteText = tg?.note === 'other' ? t('cg.refreshTarget', { name: tg.frame!.name }) : tg?.note === 'tooLarge' ? t('cg.refreshTooLarge') : '';
    const noteEl = $('cgRefreshNote');
    noteEl.hidden = !noteText;
    $('cgRefreshNoteText').textContent = noteText;
    if (noteText) { noteEl.title = noteText; re.setAttribute('aria-describedby', 'cgRefreshNote'); }
    else { noteEl.removeAttribute('title'); re.removeAttribute('aria-describedby'); }
    const x = view2 === 'unit' && tab2 === 'config' && unit2?.startsWith('set:') ? draftOf(unit2.slice(4)) : null;
    const cfg = !!x && x.d.kind !== 'blocked' && !!plan;
    const on = cfg && setOn(plan!, x!.d);
    const bOn = $('btnCgSetOn');
    bOn.hidden = !cfg || on;
    $('btnCgSetOff').hidden = !cfg || !on;
    if (cfg && !on) { const iss = validateDraft(x!.d); lockBtn(bOn, iss ? t(`cg.issue.${iss}`) : null); }
  }
  /** 두 칸 상자가 남은 높이를 채운다(분석 자세히). */
  function fit(): void {
    if ($('cgStep2').hidden || view2 !== 'detail') return;
    const foot = $('cgFoot2').getBoundingClientRect().height || 52;
    const status = $('cgStatus2').getBoundingClientRect().height;
    for (const id of ['cgTree', 'cgCands']) {
      const box = $(id);
      const top = box.getBoundingClientRect().top + window.scrollY;
      box.style.height = `${Math.max(120, Math.floor(window.innerHeight - top - foot - status - 16))}px`;
    }
  }
  function renderStep2(): void {
    const detail = view2 === 'detail';
    $('cgBody2').hidden = detail;
    $('cgDetail').hidden = !detail;
    if (detail) {
      if (result && drawn !== result) {
        buildTree(result.snapshot, result.analysis);
        buildCands(result.snapshot, result.analysis);
        drawn = result;
      }
    } else {
      const k = { view: view2, unit: unit2, tab: tab2, plan, vars: mapVars, reading: !!mapReq, fail: mapFail, result, more: moreOpen, fold: fold2, off: offOpen2 };
      const same = !!drawn2 && (Object.keys(k) as (keyof typeof k)[]).every((x) => drawn2![x] === k[x]);
      if (!same) {
        drawn2 = k;
        const box = $('cgBody2');
        box.replaceChildren();
        subRefresh = null;
        if (view2 === 'unit') renderUnit(box);
        else renderList(box);
      }
    }
    renderFoot2();
  }
  function focusList(): void {
    ($('cgBody2').querySelector<HTMLElement>('input[type="checkbox"]') ?? $('btnCgReanalyze')).focus({ preventScroll: true });
  }
  /** 하위 화면 열기 — 위에서 시작 · 포커스는 지금 탭(받을 수 없는 묶음은 [‹ 목록으로]). 불러옴 띠는 지운다. */
  function openUnit(id: string): void {
    dropLoadedBand();
    subSeq++;
    ctx.switchStep(() => { view2 = 'unit'; unit2 = id; tab2 = lastTab.get(id) ?? (id.startsWith('set:') ? 'config' : 'props'); });
    render();
    window.scrollTo(0, 0);
    ($('cgBody2').querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ?? $('btnCgBack2')).focus();
  }
  function openDetail(): void {
    dropLoadedBand();
    subSeq++;
    ctx.switchStep(() => { view2 = 'detail'; unit2 = null; });
    render();
    window.scrollTo(0, 0);
    $('cgTree').focus();
  }
  /** 하위 화면에서 목록으로 — 포커스는 그 줄의 체크 칸(받을 수 없는 묶음 · 분석 자세히는 그 줄). */
  function closeSub2(): void {
    const id = view2 === 'detail' ? 'detail' : unit2;
    ctx.switchStep(() => { view2 = 'list'; unit2 = null; });
    render();
    const body = $('cgBody2');
    const q = (k: string): HTMLElement | null => body.querySelector<HTMLElement>(`[data-key="${CSS.escape(k)}"]`);
    const target = id ? q(`cb:${id}`) ?? q(`open:${id}`) : null;
    if (target) target.focus(); else focusList();
    peekNow(); // B.163 §3.12 ③ — 목록으로 돌아옴
  }
  function render(): void {
    persist();
    renderSteps();
    $('cgStep1').hidden = step !== 1;
    $('cgStep2').hidden = step !== 2;
    $('cgStep7').hidden = step !== 7;
    $('cgStep8').hidden = step !== 8;
    renderRecover();
    if (step === 8) { renderStep8(); paint8(); }
    else if (step === 7) { renderStep7(); paint7(); }
    else if (step === 1) renderStep1();
    else {
      renderStep2();
      if (view2 === 'detail') {
        fit();
        $('cgTree').scrollTop = inner.tree;
        $('cgCands').scrollTop = inner.cands;
      }
    }
    paint2();
  }

  /* ---------- 변수 읽기 · 매핑 탭(§3.4 — 자리는 2 미리보기 「매핑」 탭 · §3.7 ④) ---------- */
  /** 변수 읽기(§3.7 ③ — 2 미리보기 목록 · 3 만들기에 들어올 때 · [다시 시도]). */
  function readMap(): void {
    mapVars = null;
    mapFail = false;
    mapReq = ctx.send({ type: 'CG_MAP_READ' }, true);
    render();
  }
  /** 지금 계획의 만들 단위(= 3 만들기와 같은 단위 · 순서, 순환 보류 제외) · 강제 표시. */
  function units5(): { ap5: ApprovePlan; units: ApprovePlan['plan']['units'] } | null {
    if (!result || !plan) return null;
    const ap5 = buildApprovePlan(result.analysis, plan, analysisVersion ?? '');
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
    $('cgBody2').querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
  }
  const varName = (id: string | null | undefined): string => (id ? mapVars?.find((v) => v.id === id)?.name ?? result?.snapshot.varNames[id] ?? '' : '');
  function fieldText(r: MappingRow, u: GenUnitT): string {
    const f = r.field;
    if (f.startsWith('fill.') || f.startsWith('stroke.')) {
      const [kind, i] = f.split('.');
      const m = u.variants.members.find((x) => x.combo === r.combo);
      const node = result?.snapshot.nodes.find((n) => pathKey(n.path) === pathKey([...(m?.candidate ?? []), ...r.layerPath]));
      const many = ((kind === 'fill' ? node?.fills : node?.strokes) ?? []).length > 1;
      return t(`cg.mapField.${kind}`) + (many ? ` ${Number(i) + 1}` : '');
    }
    return t(`cg.mapField.${f}`);
  }
  /** 「매핑」 탭 = 옛 5단계 하위 화면(§3.4 ③). 꺼진 단위는 예고만(고르기 · 체크 잠금 — §3.7 ④). */
  function renderMapTab(box: HTMLElement, pv: Prev): void {
    const u = pv.u;
    if (!u || !result) return;
    if (!result.snapshot.mapFields) box.appendChild(el('div', 'cg-hint', t('cg.mapOld')));
    const hint = el('div', 'cg-hint', t('cg.mapSubHint'));
    hint.appendChild(el('span', 'cg-auto', t('cg.auto')));
    box.appendChild(hint);
    const tb = pv.mt;
    if (!tb) { if (mapReq) box.appendChild(el('div', 'cg-line', t('cg.mapReading'))); return; }
    const byId = new Map((mapVars ?? []).map((v) => [v.id, v]));
    const lock = !pv.editable;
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
        const target = `${r.layerPath.length ? r.layerName : t('cg.mapRoot')} · ${fieldText(r, u)}`;
        // 체크
        const td0 = el('td', 'cg-col-c');
        const cb = el('input');
        cb.type = 'checkbox';
        cb.checked = r.pick.on;
        cb.disabled = lock;
        cb.dataset.key = `cb:${r.key}`;
        cb.setAttribute('aria-label', target);
        if (lock) td0.title = t('cg.previewOffHint');
        else if (!r.pick.on && !r.pick.variableId && (r.existingVar || !r.candidates.length)) td0.title = t('cg.mapPickFirst');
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
        if (lock) { sel.disabled = true; td3.title = t('cg.previewOffHint'); }
        else if (!r.candidates.length && !r.pick.variableId) { sel.disabled = true; td3.title = t('cg.mapNoOther'); }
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
    if (anyErr && !lock) box.appendChild(el('div', 'cg-line cg-err', t('cg.mapLockErr')));
  }

  /* ---------- 속성 탭(§3.5 — 자리는 2 미리보기 「속성」 탭 · §3.7 ④) ---------- */
  /** 지금 계획으로 계산한 속성 표(노드 · 변수 읽기 없음, 분석 스냅샷만). */
  function ptables(units: ApprovePlan['plan']['units']): PropUnitTable[] | null {
    if (!result || !plan) return null;
    return propTables(result.snapshot, result.analysis, units, plan.props ?? {});
  }
  function editProps(props: NonNullable<CgPlan['props']>, focusKey: string | null): void {
    if (!plan) return;
    plan = { ...plan, props };
    render();
    if (focusKey) $('cgBody2').querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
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
  /** 「속성」 탭 = 옛 6단계 하위 화면(§3.5 ③). 꺼진 단위는 예고만(체크 · 이름 잠금 — §3.7 ④). */
  function renderPropTab(box: HTMLElement, pv: Prev): void {
    const hint = el('div', 'cg-hint', t('cg.propSubHint'));
    hint.appendChild(el('span', 'cg-auto', t('cg.auto')));
    box.appendChild(hint);
    const tb = pv.pt;
    if (!tb || !tb.rows.length) { box.appendChild(el('div', 'cg-line', t('cg.propNone'))); photoSec(box, pv); return; }
    const lock = !pv.editable;
    for (const kind of PROP_ORDER) {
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
        cb.disabled = r.locked || lock;
        cb.dataset.key = `cb:${r.key}`;
        cb.setAttribute('aria-label', layer);
        if (r.locked) td0.title = t('cg.propDiffersTip');
        else if (lock) td0.title = t('cg.previewOffHint');
        cb.addEventListener('change', () => { if (plan) editProps(toggleProp(plan.props ?? {}, r), `cb:${r.key}`); });
        td0.appendChild(cb);
        const td1 = el('td');
        const inp = el('input', 'cg-propname');
        inp.type = 'text';
        inp.value = r.name;
        inp.disabled = r.locked || lock;
        inp.dataset.key = `nm:${r.key}`;
        inp.setAttribute('aria-label', layer);
        if (r.origin === 'suggested') inp.classList.add('cg-propname--auto');
        if (r.nameIssue) inp.classList.add('cg-propname--bad');
        if (r.locked) td1.title = t('cg.propDiffersTip');
        else if (lock) td1.title = t('cg.previewOffHint');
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
    photoSec(box, pv);
  }
  /** B.159 §3.11 ⑧ — 「Photos」 부분: 회색 한 줄(속성 아님 · 입력 없음). 5칸 표 — 이름 칸 = 레이어 수 · 기본값 칸 = 안내. */
  function photoSec(box: HTMLElement, pv: Prev): void {
    const n = pv.u?.photoPaths?.length ?? 0;
    if (!n) return;
    box.appendChild(el('div', 'cg-sec2', t('cg.pvPhotoSec')));
    const tbl = el('table', 'cg-tbl cg-proptbl cg-phototbl');
    const tbody = el('tbody');
    const tr = el('tr', 'cg-g');
    tr.append(el('td', 'cg-col-c'), el('td', '', t('cg.pvPhotoLayers', { n })), el('td'));
    const note = el('td', '', t('cg.pvPhotoNote'));
    note.colSpan = 2;
    tr.appendChild(note);
    tbody.appendChild(tr);
    tbl.appendChild(tbody);
    box.appendChild(tbl);
  }

  /* ---------- 7단계 만들기(§3.3 ②–⑤) ---------- */
  /** 3 만들기로 갈 수 있나 — 켠 것 1개 이상 · 켠 Set 중 구성에서 고칠 것 없음(§3.7 ①). */
  function canStep7(): boolean {
    return !!result && !!plan && scopeSummary(result.analysis, plan).n > 0 && !fixKeys(plan).length;
  }
  /** 단위 이름 — Set = 묶음 이름, 단일 = 후보 이름. */
  function unitName(id: string): string {
    if (id.startsWith('set:')) { const x = draftOf(id.slice(4)); return x ? groupName(x.g) : id; }
    if (id.startsWith('swap:')) { const x = draftOf(id.slice(5)); return x ? groupName(x.g) : id; } // B.138 §3.9 ⑥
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
      if (o.varChanged) box.appendChild(el('div', 'cg-res-warn', t('cg.resVarChanged'))); // B.112 CG12-D3 — 머리 줄 아래 · 결과 줄 위(§12.2 ⑦ G7)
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
    back.textContent = t('cg.backPreview');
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
      else if (u.groupKind === 'swap') parts.push(t(swapTailKey(!!u.iconSlots?.length, !!u.photoPaths?.length)));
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
      { const rl = reshapeLine(u, false); if (rl) row.querySelector('.cg-item-main')?.appendChild(rl); } // B.159 §3.11 ⑧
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
    // B.138 — 켠 단위의 Icon Component 수(" · {n} icons")
    const ni = ap.plan.units.filter((u) => checks![u.id]).reduce((s2, u) => s2 + new Set((u.iconSlots ?? []).flatMap((sl) => Object.values(sl.byCombo).length && u.swapMembers ? u.swapMembers.map((m) => m.iconKeys[sl.path.join('.')]) : u.variants.selected.map((c) => sl.byCombo[c]))).size, 0);
    box.appendChild(el('div', 'cg-cmb', t('cg.makeSummary', sm) + mapTail + (pp ? t('cg.makePropTail', { p: pp }) : '') + (ni ? t('cg.makeIcons', { n: ni }) : '')));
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
    ctx.switchStep(() => { step = 7; view2 = 'list'; unit2 = null; });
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
        { // B.159 §3.11 ⑧ — 바뀌는 카드 줄 끝 " · Changes"(툴팁에 자세히)
          const why = reshapeByNode(ap?.plan.units.find((u) => u.id === r.unitId)).get(r.nodeId);
          const l2 = row.querySelector('.cg-item-l2');
          if (why && l2) { const tg = el('span', 'cg-reshape-h', t('cg.reshapeTag')); tg.title = why.join('\n'); l2.appendChild(tg); l2.setAttribute('title', why.join('\n')); }
        }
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
      if (msg.result === 'restore' || msg.result === 'deleteFail') {
        const r = aRec.find((x) => x.originalId === msg.originalId);
        if (r) aRecLeft = [...aRecLeft, { name: r.name, reason: msg.result === 'restore' ? 'cg.applyReason.restore' : 'cg.genReason.deleteFail' }];
      }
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
    if (aRecLeft.length) for (const x of aRecLeft) box.appendChild(el('div', 'cg-band-ln', t('cg.resLine', { name: x.name, reason: t(x.reason) })));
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
      ctx.switchStep(() => { step = 8; view2 = 'list'; unit2 = null; sub8 = null; });
      // 8에 들어올 때마다 검사(§3.6 ③) — 목록 모드일 때만
      if (mode8 === 'list') { focusAfter8 = true; check8(); }
      render();
      focus8();
      return;
    }
    band8 = []; sub8 = null;
    if (n === 2 && !result) return;
    if (n === 7 && !genBusy() && mode7 !== 'result' && !canStep7()) return;
    if (n !== 2) dropLoadedBand();
    if (n !== 7) { band7 = []; planIssues = []; err7 = null; warn7 = null; paint7(); }
    ctx.switchStep(() => { step = n; view2 = 'list'; unit2 = null; });
    // 2 미리보기 목록 · 3 만들기에 들어올 때마다 변수를 읽는다(§3.7 ③ · §3.4 ⑤)
    if (n === 2 || (n === 7 && mode7 === 'approve')) { focusAfterRead = n === 7; readMap(); }
    else render();
    if (n === 7) focus7();
    else if (n === 1) { peekNow(); $('btnCgAnalyze').focus(); }
    else { focusList(); if (n === 2) peekNow(); } // B.163 §3.12 ③
  }
  /** 분석 — 2 미리보기에서 정한 것이 있으면 먼저 확인(§3.2 ⑥). 확인하면 계획을 비운다. */
  function guardAnalyze(run: () => void): void {
    const leave = revertable8() > 0;
    if (!plan || !result || !needsReanalyzeConfirm(result.snapshot, result.analysis, plan)) { if (leave) leave8(run); else run(); return; }
    ctx.confirm(leave ? `${t('cg.reanalyzeConfirm')} ${t('cg.applyLeaveAsk')}` : t('cg.reanalyzeConfirm'), t('cg.reanalyze'), () => {
      if (result) { plan = recommendPlan(result.snapshot, result.analysis); savedPlan = plan; } // 저장소의 계획은 clearPlan이 지운다(§3.2 ⑧ 2) · 메모리는 추천(B.137 §3.8 ①)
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
    const id = refreshTarget(peek, result.snapshot.rootId).id; // B.163 §3.12 ① — 고른 Frame 하나가 다르면 그 Frame
    const run = (): void => analyze(id, 'cgStatus2', null);
    leave8(run); // B.163 CG63-D5 — 계획 확인 창 없음(4 적용 되돌림이 있을 때 그 확인만)
  });
  const locked = (e: Event): boolean => (e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true';
  $('btnCgNext2').addEventListener('click', (e) => { if (!locked(e)) goStep(7); }); // [3 만들기 →]
  // 2 미리보기 하위 화면 아래 줄 — [‹ 목록으로] · 「구성」 탭 [Set으로 만들기] / [Set으로 만들지 않기](§3.7 ④)
  $('btnCgBack2').addEventListener('click', () => closeSub2());
  $('btnCgSetOn').addEventListener('click', (e) => {
    if (locked(e) || !plan || !unit2) return;
    const key = unit2.slice(4);
    const x = draftOf(key);
    if (!x || validateDraft(x.d)) return;
    plan = togglePreviewSet(plan, key);
    closeSub2();
  });
  $('btnCgSetOff').addEventListener('click', () => {
    if (!plan || !unit2) return;
    plan = rejectDraft(plan, unit2.slice(4));
    closeSub2();
  });
  $('btnCgBack7').addEventListener('click', (e) => {
    if (locked(e)) return;
    if (mode7 === 'result') { clearAsk(); return; } // [이번 생성 지우기]
    if (mode7 === 'approve') goStep(2); // [‹ 2 미리보기]
  });
  $('btnCgNext7').addEventListener('click', (e) => {
    if (locked(e)) return;
    if (mode7 === 'approve') { make(); return; }
    if (mode7 === 'running') { mode7 = 'stopping'; ctx.send({ type: 'CG_GEN_CANCEL' }, true); render(); return; } // [취소]
    if (mode7 === 'result') leave8(() => { outcome = null; drop8(); mode7 = 'approve'; goStep(1); }); // [처음으로] — 계획 · 분석은 그대로
  });
  $('btnCgGo7').addEventListener('click', (e) => { if (!locked(e)) goStep(8); }); // [4 적용 →]
  // 4 적용 아래 줄 — 목록: [‹ 3 만들기] [적용] · 하위: [‹ 4 적용] [넣기]/[바꾸기] · 실행: [취소] · 결과: [원본 되돌리기] [목록으로] [처음으로]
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
  window.addEventListener('resize', () => { if (ctx.visible() && step === 2 && view2 === 'detail') fit(); });

  return {
    step: (): CgStep => step,
    /** 창 스크롤 열쇠 — 화면에 보이는 단계마다 하나(1 · 2 · 3 · 4), 2의 하위 화면은 열 때마다 새로(§3.7 ⑦). */
    scrollKey: (): string => (step === 2 && view2 !== 'list' ? `2s:${subSeq}` : String(visNo(step))),
    /** 화면을 떠남 — 그림 기억을 비운다(B.137 §3.8 ④). */
    leave(): void { resetThumbs(); },
    /** 화면에 들어옴(도구 목록에서 · 다른 도구에서). */
    enter(): void {
      render();
      peekNow();
      scanRecovery(); // 끝나지 않은 생성(§3.3 ⑥ — 들어올 때마다 · 조용한 읽기)
      scanApply(); // 끝나지 않은 적용(§3.6 ⑨)
      if ((step === 2 && view2 === 'list' && result) || (step === 7 && mode7 === 'approve')) readMap(); // 변수 읽기(§3.7 ③ · §3.4 ⑤)
      // 다시 열 때 한 번 — 결과가 없고 분석 중이 아닐 때(조용한 읽기 — §3.2 ⑧ 4)
      if (loadReq === 0 && !result && !analyzeReq) loadReq = ctx.send({ type: 'CG_LOAD' }, true);
      else if (loadReq === 0) loadReq = -1;
    },
    /** 들어올 때 포커스 — 1단계 [분석](잠겨 있어도 aria-disabled라 받음), 2 미리보기 목록 첫 체크 칸 · 하위 화면 지금 탭.  */
    enterFocus(): void {
      if (step === 8) focus8();
      else if (step === 7) focus7();
      else if (step === 1) $('btnCgAnalyze').focus();
      else if (view2 === 'detail') $('cgTree').focus();
      else if (view2 === 'unit') ($('cgBody2').querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ?? $('btnCgBack2')).focus();
      else focusList();
    },
    /** SELECTION_STATE · 탭 · 최소화에서 돌아옴(back) · 작업 뒤 다시 읽기. 2 미리보기 목록으로 돌아오면 변수를 다시 읽는다(§3.7 ③). */
    reread(back = false): void {
      if (!ctx.visible()) return;
      if (back && step === 2 && view2 === 'list' && result) readMap(); else render();
      peekNow();
    },
    /** 쓰기 잠금이 바뀜 — 버튼 잠금 · 미룬 읽기 한 번. */
    onLocks(): void {
      if (!ctx.visible()) return;
      render();
      if (peekDeferred && !ctx.writeLockReason()) peekNow();
    },
    takes,
  };
}
