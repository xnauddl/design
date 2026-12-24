/* ============================================================
   component/store.ts — Component Generator 분석 · 계획 기록(B.107b)
   docs/component-system/generator.md §3.2 ⑧ · §4.6 — clientStorage에 분석 스냅샷 · 버전과 3 · 4단계 계획을 저장 · 불러오기.
   figma에 기대지 않는다 — 저장소(`figma.clientStorage`와 같은 꼴)를 인자로 받아 목으로 시험한다.
   ============================================================ */

import type { CgAnalysis, FrameSnapshot } from './model';
import type { CgPlan } from './plan';

/** clientStorage와 같은 꼴(목으로 바꿀 수 있게). */
export interface CgKv {
  getAsync(key: string): Promise<unknown>;
  setAsync(key: string, value: unknown): Promise<void>;
  deleteAsync(key: string): Promise<void>;
  keysAsync(): Promise<string[]>;
}

/** B.138 §3.9 ⑯ — 분석 규칙 버전(묶음 · 지문 규칙이 바뀌면 올림). 없으면 1(B.138 전). 3 = B.158 아이콘 열쇠가 그라데이션 · 이미지를 구분(ia-v4 §2.27 FX-D3). */
export const CG_RULES = 4; // B.159 §3.11 ⑨ — B.158이 3을 먼저 씀
export interface CgSavedAnalysis {
  v: 1;
  rules?: number;
  fileName: string;
  analysisVersion: string;
  savedAt: number;
  snapshot: FrameSnapshot;
  analysis: CgAnalysis;
}
export interface CgSavedPlan {
  v: 1;
  analysisVersion: string;
  planVersion: number;
  plan: CgPlan;
}
/** 불러오기 답 — 계획은 분석과 버전이 같을 때만(아니면 없음 → 빈 계획). */
export interface CgLoaded {
  snapshot: FrameSnapshot; analysis: CgAnalysis; analysisVersion: string; plan?: CgPlan;
  /** B.138 §3.9 ⑮ — 불러온 뒤 후보 노드가 지금 Frame과 다름(없음 · 이름 · 보이기). 띠가 [Refresh]를 권함. */
  stale?: true;
}

export const CG_SAVED_PREFIX = 'cg.saved/';
export const cgFilePrefix = (fileName: string): string => `${CG_SAVED_PREFIX}${encodeURIComponent(fileName)}/`;
export const cgAnalysisKey = (fileName: string, rootId: string): string => `${cgFilePrefix(fileName)}${rootId}/analysis`;
export const cgPlanKey = (fileName: string, rootId: string): string => `${cgFilePrefix(fileName)}${rootId}/plan`;
/** 분석마다 새 값(ANALYSIS-016). */
export const cgAnalysisVersion = (s: Pick<FrameSnapshot, 'rootId' | 'takenAt'>): string => `${s.rootId}@${s.takenAt}`;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** 형식 확인 — 맞지 않으면 불러오지 않는다(추정해 고치지 않음 — RECOVERY-009). */
export function isSavedAnalysis(x: unknown): x is CgSavedAnalysis {
  if (!isObj(x) || x.v !== 1 || typeof x.fileName !== 'string' || typeof x.analysisVersion !== 'string' || typeof x.savedAt !== 'number') return false;
  const s = x.snapshot, a = x.analysis;
  if (!isObj(s) || typeof s.rootId !== 'string' || !Array.isArray(s.nodes) || !s.nodes.length || !isObj(s.nodes[0])) return false;
  if (!isObj(a) || !Array.isArray(a.candidates) || !Array.isArray(a.groups) || !Array.isArray(a.singles)) return false;
  return true;
}
export function isSavedPlan(x: unknown): x is CgSavedPlan {
  if (!isObj(x) || x.v !== 1 || typeof x.analysisVersion !== 'string' || typeof x.planVersion !== 'number') return false;
  const p = x.plan;
  if (!(isObj(p) && Array.isArray(p.drafts) && isObj(p.pickSets) && Array.isArray(p.pickSingles) && typeof p.version === 'number')) return false;
  // B.110 props — 있으면 객체이고 항목마다 on 불리언 · name 문자열 · origin 둘 중 하나(§4.6)
  if (p.props !== undefined && !(isObj(p.props) && Object.values(p.props).every((m) => isObj(m) && typeof m.on === 'boolean' && typeof m.name === 'string' && (m.origin === 'suggested' || m.origin === 'user')))) return false;
  // B.109 maps — 있으면 객체이고 항목마다 on 불리언 · variableId 문자열|null · origin 둘 중 하나(§4.6)
  if (p.maps === undefined) return true;
  if (!isObj(p.maps)) return false;
  return Object.values(p.maps).every((m) => isObj(m) && typeof m.on === 'boolean' && (m.variableId === null || typeof m.variableId === 'string') && (m.origin === 'suggested' || m.origin === 'user'));
}

/** 불러오기 전 Frame 대조(CG7b-D6) — FRAME이고 이름 · 반올림한 크기가 스냅샷 루트와 같음. */
export function cgFrameMatches(rec: CgSavedAnalysis, live: { type: string; name: string; width: number; height: number } | null): boolean {
  if (!live || live.type !== 'FRAME') return false;
  const root = rec.snapshot.nodes[0];
  return root.name === live.name && root.size.w === Math.round(live.width) && root.size.h === Math.round(live.height);
}

/** 열쇠 → { 파일 접두, rootId, 종류 } (cg.saved/ 아래가 아니면 null). */
function parseKey(key: string): { file: string; rootId: string; kind: string } | null {
  if (!key.startsWith(CG_SAVED_PREFIX)) return null;
  const rest = key.slice(CG_SAVED_PREFIX.length).split('/');
  if (rest.length !== 3) return null;
  return { file: rest[0], rootId: rest[1], kind: rest[2] };
}

/** 공간 부족(CG7b-D7) — 실패하면 다른 파일의 cg.saved/ 기록을 지우고 다시(생성 기록 cg.gen/도 같은 길 — B.108 §5.3). 실패하면 다른 파일의 기록을 분석 기록의 savedAt이 오래된 것부터 한 파일씩 지우고 다시. */
export async function setWithRoom(kv: CgKv, fileName: string, key: string, value: unknown): Promise<void> {
  try { await kv.setAsync(key, value); return; } catch { /* 아래에서 자리를 만든다 */ }
  const mine = encodeURIComponent(fileName);
  const keys = await kv.keysAsync();
  const byFile = new Map<string, string[]>();
  for (const k of keys) {
    const p = parseKey(k);
    if (!p || p.file === mine) continue;
    (byFile.get(p.file) ?? byFile.set(p.file, []).get(p.file)!).push(k);
  }
  const ages: { file: string; at: number }[] = [];
  for (const [file, ks] of byFile) {
    let at = 0;
    for (const k of ks) {
      if (!k.endsWith('/analysis')) continue;
      const r = await kv.getAsync(k).catch(() => null);
      if (isObj(r) && typeof r.savedAt === 'number') at = Math.max(at, r.savedAt);
    }
    ages.push({ file, at });
  }
  ages.sort((a, b) => a.at - b.at);
  let lastErr: unknown = null;
  for (const { file } of ages) {
    for (const k of byFile.get(file)!) await kv.deleteAsync(k).catch(() => undefined);
    try { await kv.setAsync(key, value); return; } catch (e) { lastErr = e; }
  }
  throw lastErr ?? new Error('cg.err.save');
}


/**
 * 기록 저장소 — 쓰기는 한 줄로 세운다(앞 쓰기가 끝난 뒤 다음 — §3.2 ⑧ 2).
 * `current`는 마지막으로 저장(또는 불러오기)한 분석의 버전 — 계획은 이 버전일 때만 쓴다.
 */
export function createCgStore(kv: CgKv, now: () => number = () => Date.now()) {
  let current: string | null = null;
  let line: Promise<unknown> = Promise.resolve();
  function queued<T>(job: () => Promise<T>): Promise<T> {
    const run = line.then(job, job);
    line = run.catch(() => undefined);
    return run;
  }

  return {
    /** 지금 계획을 쓸 수 있는 분석 버전(없으면 null). */
    current: (): string | null => current,
    /**
     * 분석 완료 — 빈 계획 → 분석 기록 순서로 저장하고 버전을 돌려준다(§3.2 ⑧ 2). 실패하면 `cg.err.save`로 던진다(current 그대로).
     * 성공하면 같은 파일 이름의 다른 Frame 기록을 지운다(지우기 실패는 무시).
     */
    saveAnalysis(fileName: string, snapshot: FrameSnapshot, analysis: CgAnalysis, emptyPlan: CgPlan): Promise<string> {
      return queued(async () => {
        const version = cgAnalysisVersion(snapshot);
        const plan: CgSavedPlan = { v: 1, analysisVersion: version, planVersion: emptyPlan.version, plan: emptyPlan };
        const rec: CgSavedAnalysis = { v: 1, rules: CG_RULES, fileName, analysisVersion: version, savedAt: now(), snapshot, analysis };
        try {
          await setWithRoom(kv, fileName, cgPlanKey(fileName, snapshot.rootId), plan);
          await setWithRoom(kv, fileName, cgAnalysisKey(fileName, snapshot.rootId), rec);
        } catch {
          throw new Error('cg.err.save');
        }
        current = version;
        const keep = `${cgFilePrefix(fileName)}${snapshot.rootId}/`;
        const keys = await kv.keysAsync().catch(() => [] as string[]);
        for (const k of keys) if (k.startsWith(cgFilePrefix(fileName)) && !k.startsWith(keep)) await kv.deleteAsync(k).catch(() => undefined);
        return version;
      });
    },
    /** 확인 뒤 비움(⑥) — 먼저 받은 계획 쓰기가 끝난 뒤 이 파일 이름의 계획 기록을 모두 지운다. 실패하면 `cg.err.save`. */
    clearPlans(fileName: string): Promise<void> {
      return queued(async () => {
        try {
          const keys = await kv.keysAsync();
          for (const k of keys) if (k.startsWith(cgFilePrefix(fileName)) && k.endsWith('/plan')) await kv.deleteAsync(k);
        } catch {
          throw new Error('cg.err.save');
        }
      });
    },
    /** 계획 변경 — 버전이 다르면 버림('stale'). 쓰기 실패는 `cg.err.planSave`로 던진다. */
    savePlan(fileName: string, rootId: string, analysisVersion: string, plan: CgPlan): Promise<'ok' | 'stale'> {
      return queued(async () => {
        if (analysisVersion !== current) return 'stale' as const;
        const rec: CgSavedPlan = { v: 1, analysisVersion, planVersion: plan.version, plan };
        try { await setWithRoom(kv, fileName, cgPlanKey(fileName, rootId), rec); } catch { throw new Error('cg.err.planSave'); }
        return 'ok' as const;
      });
    },
    /**
     * 불러오기 — 이 파일 이름의 분석 기록 중 savedAt이 가장 최근인 것. `liveFrame`으로 Frame 대조(같지 않으면 null).
     * 불러오면 current를 그 기록의 버전으로 맞춘다.
     */
    load(fileName: string, liveFrame: (rootId: string) => Promise<{ type: string; name: string; width: number; height: number } | null>): Promise<CgLoaded | null> {
      return queued(async () => {
        const keys = await kv.keysAsync();
        let best: CgSavedAnalysis | null = null;
        for (const k of keys) {
          if (!k.startsWith(cgFilePrefix(fileName)) || !k.endsWith('/analysis')) continue;
          const r = await kv.getAsync(k).catch(() => null);
          if (isSavedAnalysis(r) && (!best || r.savedAt > best.savedAt)) best = r;
        }
        if (!best) return null;
        if (!cgFrameMatches(best, await liveFrame(best.snapshot.rootId).catch(() => null))) return null;
        const p = await kv.getAsync(cgPlanKey(fileName, best.snapshot.rootId)).catch(() => null);
        current = best.analysisVersion;
        const out: CgLoaded = { snapshot: best.snapshot, analysis: best.analysis, analysisVersion: best.analysisVersion, ...((best.rules ?? 1) < CG_RULES ? { stale: true as const } : {}) };
        if (isSavedPlan(p) && p.analysisVersion === best.analysisVersion) out.plan = p.plan;
        return out;
      });
    },
  };
}
