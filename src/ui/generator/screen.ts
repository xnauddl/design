/* ============================================================
   ui/generator/screen.ts — 도구 탭 "컴포넌트 만들기" 1단계 분석 · 2단계 결과(B.106)
   docs/component-system/generator.md §3.1 — 분석 · 제안만(만들기 · 적용은 B.107+).
   상태는 여기서 들고, 공통(보내기 · 오류 상자 · 쓰기 잠금 · 탭 상태)은 ui.ts가 ctx로 넘긴다.
   ============================================================ */

import type { UiToCode, CodeToUi } from '../../shared/messages';
import type { Candidates, CgPeekFrame, CgPeekReason, FrameSnapshot } from '../../component/model';
import { BOUND_GROUPS, booleanAreaRows, boundSummary, treeRows, type TreeMark, type TreeTail } from '../../component/analyze';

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
  /** 단계가 바뀔 때 — 창 스크롤을 단계 열쇠로 기억 · 되살림. */
  switchStep: (apply: () => void) => void;
}

type Slot = 'cgStatus' | 'cgStatus2';
const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
const MARK: Record<TreeMark, string> = { frame: '▢', text: 'T', instance: '◇', image: '▣', other: '·' };

export function createGenerator(ctx: CgCtx) {
  const { t } = ctx;
  let step: 1 | 2 = 1;
  let peekReq = 0;
  /** null = 첫 답을 기다리는 중. */
  let peek: { frame?: CgPeekFrame; reason?: CgPeekReason } | null = null;
  let peekDeferred = false;
  /** 지금 분석 번호(0 = 분석 중 아님) · 그 분석의 상태 자리 · 1단계에서 고정한 줄. */
  let analyzeReq = 0;
  let analyzeSlot: Slot = 'cgStatus';
  let frozen: CgPeekFrame | null = null;
  let result: { snapshot: FrameSnapshot; candidates: Candidates } | null = null;
  /** 결과 DOM을 그린 결과(같으면 다시 짓지 않음 — 안쪽 스크롤 유지). */
  let drawn: { snapshot: FrameSnapshot; candidates: Candidates } | null = null;
  /** 1단계 오류 상자가 가리키는 Frame. */
  let errFrameId: string | null = null;
  const inner = { tree: 0, cands: 0 };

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
    analyzeReq = ctx.send({ type: 'CG_ANALYZE', nodeId }, false);
    render();
  }

  /* ---------- 응답 ---------- */
  function takes(msg: CodeToUi): boolean {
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
      result = { snapshot: msg.snapshot, candidates: msg.candidates };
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
    const item = (n: 1 | 2, key: string): HTMLElement => {
      const label = `${n} ${t(key)}`;
      const can = n !== step && (n === 1 || !!result);
      const el = document.createElement(can ? 'button' : 'span');
      el.className = can ? 'cg-step link ds-btn--link' : 'cg-step';
      el.textContent = label;
      if (n === step) { el.classList.add('is-current'); el.setAttribute('aria-current', 'step'); }
      if (can) {
        (el as HTMLButtonElement).type = 'button';
        el.addEventListener('click', () => goStep(n));
      }
      return el;
    };
    const sep = document.createElement('span');
    sep.className = 'cg-step-sep';
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '›';
    box.append(item(1, 'cg.stepAnalyze'), sep, item(2, 'cg.stepResult'));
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
    if (tl.k === 'instance') return t('cg.tailInstance');
    if (tl.k === 'hidden') return t('cg.tailHidden');
    if (tl.k === 'image') return t('cg.tailImage');
    return t('cg.tailVars', { n: tl.n });
  }
  function buildTree(snap: FrameSnapshot, c: Candidates): void {
    const box = $('cgTree');
    box.replaceChildren();
    const { rows, more } = treeRows(snap);
    for (const r of rows) box.appendChild(rowEl(r.depth, MARK[r.mark], r.name, r.tails.map(tailText).join(' · ')));
    if (more) box.appendChild(note(t('cg.moreRows', { n: more })));
    const sum = boundSummary(snap);
    const parts = BOUND_GROUPS.filter((g) => sum.groups[g] > 0).map((g) => t(`cg.bound.${g}`, { n: sum.groups[g] }));
    box.appendChild(note(sum.total ? t('cg.boundSummary', { n: sum.total, groupsPart: parts.join(' · ') }) : t('cg.boundNone')));
    if (c.imageBlocked.length) box.appendChild(note(t('cg.imageNote')));
  }
  function buildCands(snap: FrameSnapshot, c: Candidates): void {
    const box = $('cgCands');
    box.replaceChildren();
    const sec = (key: string): HTMLElement => {
      const d = document.createElement('div');
      d.className = 'cg-sec';
      d.textContent = t(key);
      return d;
    };
    const grp = (key: string): HTMLElement => {
      const d = document.createElement('div');
      d.className = 'cg-grp';
      d.textContent = t(key);
      return d;
    };
    const none = (): HTMLElement => {
      const d = document.createElement('div');
      d.className = 'cg-row cg-none';
      d.textContent = t('cg.none');
      return d;
    };
    const byPath = new Map(snap.nodes.map((n) => [n.path.join('.'), n]));
    // A — 컴포넌트 자체 Variant 축(맨 위)
    box.appendChild(sec('cg.secAxis'));
    if (!c.axes.length) box.appendChild(none());
    for (const a of c.axes) box.appendChild(rowEl(0, '', `${a.axis} = ${a.value}`, t(a.from === 'frame' ? 'cg.fromFrame' : a.from === 'layer' ? 'cg.fromLayer' : 'cg.fromVariable')));
    // B — 내부 요소 속성
    box.appendChild(sec('cg.secInner'));
    box.appendChild(grp('cg.grpText'));
    if (!c.texts.length) box.appendChild(none());
    for (const x of c.texts) box.appendChild(rowEl(0, MARK.text, x.name, x.mixed ? t('cg.mixed') : x.preview));
    box.appendChild(grp('cg.grpInstance'));
    if (!c.instanceGroups.length) box.appendChild(none());
    for (const g of c.instanceGroups) {
      const n = g.paths.length;
      const vis = g.hidden === 0 ? t('cg.tailShown') : g.hidden === n ? t('cg.tailHidden') : t('cg.tailHiddenOf', { k: g.hidden, n });
      const tail = [vis, g.swap ? t('cg.tailSwap') : t('cg.tailNoMain'), ...(g.remote ? [t('cg.tailLibrary')] : [])].join(' · ');
      box.appendChild(rowEl(0, MARK.instance, n > 1 ? `${g.label} × ${n}` : g.label, tail));
    }
    box.appendChild(grp('cg.grpBoolean'));
    const area = booleanAreaRows(c);
    if (!area.length) box.appendChild(none());
    for (const b of area) {
      const node = byPath.get(b.path.join('.'));
      const mark = node?.type === 'INSTANCE' ? MARK.instance : node?.type === 'TEXT' ? MARK.text : MARK.frame;
      const tail = [b.why.includes('hidden') ? t('cg.tailHiddenNow') : '', b.why.includes('icon') ? t('cg.tailIcon') : '', b.why.includes('instance') ? t('cg.tailInstance') : ''].filter(Boolean).join(' · ');
      box.appendChild(rowEl(0, mark, b.label, tail));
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
      buildTree(result.snapshot, result.candidates);
      buildCands(result.snapshot, result.candidates);
      drawn = result;
    }
    const btn = $('btnCgReanalyze');
    if (analyzeReq && analyzeSlot === 'cgStatus2') { btn.textContent = t('cg.analyzing'); lockBtn(btn, t('cg.analyzing')); }
    else { btn.textContent = t('cg.reanalyze'); lockBtn(btn, ctx.writeLockReason()); }
  }
  function render(): void {
    renderSteps();
    $('cgStep1').hidden = step !== 1;
    $('cgStep2').hidden = step !== 2;
    if (step === 1) renderStep1();
    else {
      renderStep2();
      fit();
      $('cgTree').scrollTop = inner.tree;
      $('cgCands').scrollTop = inner.cands;
    }
  }

  function goStep(n: 1 | 2): void {
    if (n === 2 && !result) return;
    ctx.switchStep(() => { step = n; });
    render();
    if (n === 1) { peekNow(); $('btnCgAnalyze').focus(); }
    else $('cgTree').focus();
  }

  /* ---------- 이벤트 연결(한 번) ---------- */
  $('btnCgAnalyze').addEventListener('click', (e) => {
    if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true') return;
    const f = peek?.frame;
    if (f) analyze(f.id, 'cgStatus', f);
  });
  $('btnCgReanalyze').addEventListener('click', (e) => {
    if ((e.currentTarget as HTMLElement).getAttribute('aria-disabled') === 'true' || !result) return;
    analyze(result.snapshot.rootId, 'cgStatus2', null);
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
    step: (): 1 | 2 => step,
    /** 화면에 들어옴(도구 목록에서 · 다른 도구에서). */
    enter(): void { render(); peekNow(); },
    /** 들어올 때 포커스 — 1단계 [분석](잠겨 있어도 aria-disabled라 받음), 2단계 "레이어 구조" 칸. */
    enterFocus(): void { (step === 1 ? $('btnCgAnalyze') : $('cgTree')).focus(); },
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
