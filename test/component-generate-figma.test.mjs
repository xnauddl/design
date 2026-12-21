// B.108 생성 실행(figma 목) — docs/component-system/generator.md §3.3 ③–⑥ · §5.1 · §5.3 · §11 회귀.
// 원본 불변 · 자식 먼저 · 부모 안 자식 자리 → Instance · 기본 Variant 왼쪽 위 · 실패 주입 정리 · 취소(남기기 · 모두 되돌리기)
// · 기록 기반 지우기(Instance 남김) · 복구 목록(running · 고아) · Variable 스냅샷 그대로.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runGeneration, clearRun, scanRecovery, sectionNameFor, GEN_RUN_KEY, GEN_DONE_KEY } from '../dist/figma-lib.mjs';
import { analyzeSnapshot, initPlan, takeDraft, buildApprovePlan, initChecks, finalizeApproval, createGenStore } from '../dist/pure.mjs';

/* ---------- 아주 작은 figma 목 ---------- */
function makeFigma() {
  let seq = 0;
  const byId = new Map();
  const calls = [];
  const fail = { componentFromName: null, dropChild: null, scramble: false, propDefault: false };
  class N {
    constructor(type, name = '') {
      this.id = `${++seq}:0`; this.type = type; this.name = name; this.x = 0; this.y = 0; this.width = 100; this.height = 40;
      this.parent = null; this.removed = false; this.pd = {}; this.visible = true;
      if (['FRAME', 'PAGE', 'SECTION', 'COMPONENT', 'COMPONENT_SET', 'DOCUMENT'].includes(type)) this.children = [];
      byId.set(this.id, this);
    }
    appendChild(c) { this.insertChild(this.children.length, c); }
    insertChild(i, c) { if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); this.children.splice(i, 0, c); c.parent = this; }
    remove() { if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1); const kill = (n) => { n.removed = true; (n.children ?? []).forEach(kill); }; kill(this); this.parent = null; }
    setPluginData(k, v) { if (v === '') delete this.pd[k]; else this.pd[k] = v; }
    getPluginData(k) { return this.pd[k] ?? ''; }
    getPluginDataKeys() { return Object.keys(this.pd); }
    resize(w, h) { this.width = w; this.height = h; }
    resizeWithoutConstraints(w, h) { this.resize(w, h); }
    async loadAsync() {}
    clone() {
      const c = new N(this.type, this.name);
      Object.assign(c, { width: this.width, height: this.height, x: this.x, y: this.y, visible: this.visible, pd: { ...this.pd } });
      for (const ch of this.children ?? []) c.appendChild(ch.clone());
      return c;
    }
    createInstance() { const i = new N('INSTANCE', this.name); i.main = this; i.width = this.width; i.height = this.height; return i; }
    async getMainComponentAsync() { return this.main ?? null; }
    get componentPropertyDefinitions() { return (this._defs ??= {}); }
    addComponentProperty(name, type, def, opts) { const id = `${name}#${++seq}:0`; this.componentPropertyDefinitions[id] = { type, defaultValue: fail.propDefault ? (type === 'BOOLEAN' ? !def : 'x') : def, ...(opts ?? {}) }; return id; }
    async getInstancesAsync() { const out = []; const walk = (n) => { if (n.type === 'INSTANCE' && n.main === this && !n.removed) out.push(n); (n.children ?? []).forEach(walk); }; walk(root); return out; }
  }
  const root = new N('DOCUMENT', 'Doc');
  const page1 = new N('PAGE', 'Page 1');
  root.appendChild(page1);
  const variables = Object.freeze({ cols: Object.freeze(['Global', 'Semantic']), vars: Object.freeze(['color/primary=#0c8ce9']) });
  const figma = {
    root, _byId: byId, _calls: calls, _fail: fail, _N: N, _variables: variables,
    // B.112 G7 — 읽기 두 개만 허용(스냅샷) · 그 밖의 변수 API는 호출을 적고 던짐
    _vars: { cols: [{ id: 'c1', name: 'Global', modes: [{ modeId: 'm1', name: 'Value' }] }], vars: [{ id: 'v1', name: 'color/primary', variableCollectionId: 'c1', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { m1: { r: 0, g: 0.5, b: 0.9, a: 1 } } }] },
    variables: new Proxy({}, { get(_, k) {
      if (k === 'getLocalVariableCollectionsAsync') return async () => structuredClone(figma._vars.cols);
      if (k === 'getLocalVariablesAsync') return async () => { figma._onVarsRead?.(); return structuredClone(figma._vars.vars); };
      calls.push(`variables.${String(k)}`); return () => { throw new Error('변수 API를 건드림'); };
    } }),
    async getNodeByIdAsync(id) { const n = byId.get(id); return n && !n.removed ? n : null; },
    createPage() { const p = new N('PAGE'); root.appendChild(p); return p; },
    createSection() { const s = new N('SECTION'); s.width = 10; s.height = 10; return s; },
    createComponentFromNode(n) {
      if (fail.componentFromName && n.name === fail.componentFromName) throw new Error('boom');
      const c = new N('COMPONENT', n.name);
      Object.assign(c, { width: n.width, height: n.height, x: n.x, y: n.y });
      for (const ch of [...n.children]) c.appendChild(ch);
      const parent = n.parent; const i = parent.children.indexOf(n); parent.insertChild(i, c); n.remove();
      if (fail.dropChild && c.name === fail.dropChild) c.children[c.children.length - 1].remove(); // B.112 G1 주입
      return c;
    },
    combineAsVariants(list, parent) {
      const s = new N('COMPONENT_SET'); parent.appendChild(s); for (const c of list) s.appendChild(c);
      if (fail.scramble) s.resizeWithoutConstraints = function (w, h) { this.resize(w, h); const [a, b] = this.children; [a.x, b.x] = [b.x, a.x]; }; // B.112 G2 주입
      return s;
    },
  };
  return figma;
}

/** 원본 트리 + 스냅샷(같은 경로 · id). spec: [깊이, 이름, 종류]. */
function build(figma, spec) {
  const nodes = [];
  const stack = [];
  const cc = new Map();
  let rootNode;
  for (const [depth, name, type] of spec) {
    const n = new figma._N(type, name);
    let path;
    if (depth === 0) { path = []; figma.root.children[0].appendChild(n); rootNode = n; }
    else {
      const parent = stack[depth - 1];
      const k = parent.path.join('.');
      const i = cc.get(k) ?? 0;
      cc.set(k, i + 1);
      path = [...parent.path, i];
      parent.node.appendChild(n);
    }
    stack[depth] = { path, node: n };
    stack.length = depth + 1;
    nodes.push({ path, id: n.id, name, type, visible: true, size: { w: 100, h: 40 }, ...(type === 'TEXT' ? { text: { characters: name, mixed: false } } : {}), bound: {}, insideInstance: false });
  }
  return { rootNode, snap: { rootId: rootNode.id, takenAt: 0, nodes, varNames: {} } };
}
function memKv() {
  const m = new Map();
  return { m, getAsync: async (k) => structuredClone(m.get(k)), setAsync: async (k, v) => { m.set(k, structuredClone(v)); }, deleteAsync: async (k) => { m.delete(k); }, keysAsync: async () => [...m.keys()] };
}
const io = (kv, o = {}) => ({ kv, now: () => Date.UTC(2026, 11, 14, 1, 0), yieldNow: async () => {}, cancelRequested: () => false, askKeep: async () => true, progress: () => {}, ...o });
/** 원본 트리 지문(이름 · 종류 · 자식 · 플러그인 데이터). */
const sig = (n) => JSON.stringify([n.name, n.type, n.pd, (n.children ?? []).map((c) => JSON.parse(sig(c)))]);

/** Bar(안에 Button Set 후보 Small · Large) + Icon 단일. 3단계에서 Button을 받고 4단계에서 Bar만 고름 → Button 강제 의존. */
function scenario() {
  const figma = makeFigma();
  globalThis.figma = figma;
  const { rootNode, snap } = build(figma, [[0, 'Screen', 'FRAME'], [1, 'Bar / Main', 'FRAME'], [2, 'Button / Small', 'FRAME'], [3, 'Label', 'TEXT'], [2, 'Button / Large', 'FRAME'], [3, 'Label', 'TEXT'], [1, 'Icon / Close', 'FRAME'], [2, 'Glyph', 'VECTOR']]);
  const a = analyzeSnapshot(snap);
  const p = { ...takeDraft(initPlan(snap, a), '0.0|0.1'), pickSingles: ['0', '1'], pickSets: {} };
  const ap = buildApprovePlan(a, p, 'v1');
  const plan = finalizeApproval(ap, initChecks(ap, null), 1);
  const names = { 'single:0': 'Bar / Main', 'single:1': 'Icon / Close', 'set:0.0|0.1': 'Button' };
  return { figma, rootNode, snap, plan, names };
}
const comps = (figma) => [...figma._byId.values()].filter((n) => !n.removed && (n.type === 'COMPONENT' || n.type === 'COMPONENT_SET'));

/** 결과 줄 중 성공 아닌 것(실패 → 취소 순) — B.114부터 성공 줄 · kind가 함께 옴. */
const bad = (out) => out.lines.filter((l) => l.kind !== 'ok').map((l) => ({ name: l.name, reason: l.reason }));

test('Section 이름 — 날짜 · 같은 이름이면 (2)', () => {
  const t = new Date(2026, 11, 14, 9, 5).getTime();
  assert.equal(sectionNameFor(t, []), 'Component Generator · 2026-12-14 09:05');
  assert.equal(sectionNameFor(t, ['Component Generator · 2026-12-14 09:05']), 'Component Generator · 2026-12-14 09:05 (2)');
});

test('생성 — 자식 먼저 · 부모 안 자식 자리는 Instance · 기본 Variant 왼쪽 위 · 원본 · 변수 그대로 · genDone · 기록 done', async () => {
  const { figma, rootNode, snap, plan, names } = scenario();
  const before = sig(rootNode);
  const kv = memKv();
  const prog = [];
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F', }, io(kv, { progress: (x) => prog.push(`${x.i}/${x.n} ${x.name}`) }));
  assert.equal(out.kind, 'result');
  assert.equal(out.form, 'done');
  assert.equal(out.ok, 3);
  assert.deepEqual(prog, ['1/3 Button', '2/3 Bar / Main', '3/3 Icon / Close']);
  assert.equal(sig(rootNode), before, '원본 불변(GEN-003)');
  assert.deepEqual(figma._calls, [], 'Variable API는 스냅샷 읽기만(쓰기 호출 없음)');
  assert.equal(out.varChanged, undefined, '변수 그대로 — 경고 없음(G7)');
  const page = figma.root.children.find((x) => x.name === 'Components');
  assert.ok(page);
  const section = page.children[0];
  assert.equal(section.type, 'SECTION');
  assert.ok(section.getPluginData(GEN_RUN_KEY) && section.getPluginData(GEN_DONE_KEY) === section.getPluginData(GEN_RUN_KEY));
  const set = section.children.find((x) => x.type === 'COMPONENT_SET');
  assert.equal(set.name, 'Button');
  assert.deepEqual(set.children.map((c) => c.name), ['Size=Small', 'Size=Large']);
  assert.equal(set.children[0].x, 24, '기본 Variant 왼쪽 위');
  const bar = section.children.find((x) => x.type === 'COMPONENT' && x.name === 'Bar / Main');
  assert.deepEqual(bar.children.map((c) => [c.type, c.main?.name]), [['INSTANCE', 'Size=Small'], ['INSTANCE', 'Size=Large']]);
  const rec = (await createGenStore(kv).list('F'))[0];
  assert.equal(rec.state, 'done');
  assert.ok(rec.units.every((u) => u.state === 'done' && u.nodeIds.length));
  for (const c of comps(figma)) assert.equal(c.getPluginData(GEN_RUN_KEY), rec.runId);
});

test('실패 주입 — 자식 실패면 그 단위 노드만 지우고 부모는 childFail · 다른 단위는 계속', async () => {
  const { figma, rootNode, snap, plan, names } = scenario();
  const before = sig(rootNode);
  figma._fail.componentFromName = 'Button / Large';
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv()));
  assert.equal(out.form, 'partial');
  assert.deepEqual(bad(out), [{ name: 'Button', reason: 'error' }, { name: 'Bar / Main', reason: 'childFail' }]);
  assert.deepEqual(comps(figma).map((c) => c.name), ['Icon / Close']);
  assert.equal(sig(rootNode), before);
});

test('바뀐 원본 — 그 단위와 조상은 보류(changed) · 만들지 않음', async () => {
  const { figma, rootNode, snap, plan, names } = scenario();
  rootNode.children[0].children[1].name = 'Renamed';
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv()));
  assert.deepEqual(bad(out), [{ name: 'Button', reason: 'changed' }, { name: 'Bar / Main', reason: 'changed' }]);
  assert.deepEqual(comps(figma).map((c) => c.name), ['Icon / Close']);
});

test('B.109 매핑 직전 검사 — 켠 매핑의 변수가 없으면 그 단위와 조상은 보류(mapChanged) · 변수는 읽기만', async () => {
  const { figma, snap, plan, names } = scenario();
  const reads = [];
  figma.variables = { async getLocalVariableCollectionsAsync() { reads.push('cols'); return []; }, async getLocalVariablesAsync() { reads.push('vars'); return []; } };
  const units = plan.units.map((u) => (u.id === 'set:0.0|0.1' ? { ...u, mappings: [{ id: 'k', match: { p0: 'p0v0' }, layerPath: [], field: 'height', variableId: 'gone' }] } : u));
  const out = await runGeneration({ plan: { ...plan, units }, names, snapshot: snap, fileName: 'F' }, io(memKv()));
  assert.deepEqual(bad(out), [{ name: 'Button', reason: 'mapChanged' }, { name: 'Bar / Main', reason: 'mapChanged' }]);
  assert.deepEqual(comps(figma).map((c) => c.name), ['Icon / Close']);
  assert.ok(reads.length && reads.every((r) => r === 'cols' || r === 'vars'), '변수는 읽기만(매핑 직전 검사 · G7 스냅샷)');
});

test('B.110 속성 직전 검사 — 켠 속성 자리 값이 바뀌면 그 단위와 조상은 보류(propChanged)', async () => {
  const { figma, rootNode, snap, plan, names } = scenario();
  rootNode.children[0].children[0].children[0].characters = 'Changed';
  for (const b of [rootNode.children[0].children[0], rootNode.children[0].children[1]]) b.children[0].characters ??= 'Label';
  const props = [{ kind: 'TEXT', key: 't', name: 'Label', layerPath: [0], defaultText: 'Label', origin: 'suggested' }];
  const units = plan.units.map((u) => (u.id === 'set:0.0|0.1' ? { ...u, props } : u));
  const out = await runGeneration({ plan: { ...plan, units }, names, snapshot: snap, fileName: 'F' }, io(memKv()));
  assert.deepEqual(bad(out), [{ name: 'Button', reason: 'propChanged' }, { name: 'Bar / Main', reason: 'propChanged' }]);
  assert.deepEqual(comps(figma).map((c) => c.name), ['Icon / Close']);
});

test('B.110 순서 5 — 숨긴 자식 자리는 숨긴 Instance로(visible 옮김)', async () => {
  const { figma, rootNode, snap, plan, names } = scenario();
  rootNode.children[0].children[0].visible = false;
  snap.nodes.find((n) => n.name === 'Button / Small').visible = false;
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv()));
  assert.equal(out.form, 'done');
  const bar = comps(figma).find((c) => c.name === 'Bar / Main');
  assert.deepEqual(bar.children.map((c) => c.visible), [false, true]);
});

test('취소 → 남기기: 만들던 단위 cancelHalf · 안 한 단위 cancelNone', async () => {
  const { figma, snap, plan, names } = scenario();
  let k = 0;
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv(), { yieldNow: async () => { k++; }, cancelRequested: () => k >= 3, askKeep: async () => true }));
  assert.equal(out.kind, 'result');
  assert.deepEqual(bad(out), [{ name: 'Bar / Main', reason: 'cancelHalf' }, { name: 'Icon / Close', reason: 'cancelNone' }]);
  assert.equal(out.ok, 1);
  // B.114 CG14-D3 — 만들다 만 · 안 한 단위 = 취소(실패 아님) · 성공 줄은 끝에
  assert.deepEqual([out.cancel, out.fail, out.lines.map((l) => l.kind).join()], [2, 0, 'cancel,cancel,ok']);
  assert.ok(out.deletable);
  assert.ok(comps(figma).some((c) => c.name === 'Button'));
});

test('취소 → 모두 되돌리기: 이번 실행 노드 · Section · 만든 페이지 지움 · 기록 지움', async () => {
  const { figma, snap, plan, names } = scenario();
  const kv = memKv();
  let k = 0;
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(kv, { yieldNow: async () => { k++; }, cancelRequested: () => k >= 3, askKeep: async () => false }));
  assert.equal(out.kind, 'rolled');
  assert.deepEqual(out.left, []);
  assert.deepEqual(comps(figma), []);
  assert.ok(!figma.root.children.some((x) => x.name === 'Components'));
  assert.equal(kv.m.size, 0);
});

test('[이번 생성 지우기] — 밖에 Instance가 있는 Component는 남김(hasInstance) · 기록은 canceled', async () => {
  const { figma, snap, plan, names } = scenario();
  const kv = memKv();
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(kv));
  const icon = comps(figma).find((c) => c.name === 'Icon / Close');
  figma.root.children[0].appendChild(icon.createInstance()); // 사용자가 쓴 Instance
  const left = await clearRun('F', out.runId, kv, () => 0);
  assert.deepEqual(left, [{ name: 'Icon / Close', reason: 'hasInstance' }]);
  assert.deepEqual(comps(figma).map((c) => c.name), ['Icon / Close']);
  const rec = await createGenStore(kv).get('F', out.runId);
  assert.equal(rec.state, 'canceled');
  await assert.rejects(() => clearRun('F', 'nope', kv, () => 0), /cg\.err\.genGone/);
});

test('복구 목록 — running 기록 줄(i/m) · 기록 없는 Section은 고아 줄 · 끝난 Section은 없음', async () => {
  const { figma, snap, plan, names } = scenario();
  const kv = memKv();
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(kv));
  assert.deepEqual(await scanRecovery('F', kv, () => 0), []);
  const st = createGenStore(kv);
  const rec = await st.get('F', out.runId);
  rec.state = 'running';
  rec.units[2].state = 'todo';
  await st.save(rec);
  const section = figma._byId.get(rec.sectionId);
  section.setPluginData(GEN_DONE_KEY, '');
  const page = section.parent;
  const orphan = figma.createSection();
  page.appendChild(orphan);
  orphan.name = 'Old';
  orphan.setPluginData(GEN_RUN_KEY, 'r-old');
  const rows = await scanRecovery('F', kv, () => 0);
  assert.deepEqual(rows.map((r) => [r.runId === out.runId ? 'me' : r.runId, r.i, r.m, r.orphan]), [['me', 2, 3, false], ['r-old', undefined, undefined, true]]);
});


test('B.132 RA-D7 — Section이 보이면 lostSection으로 failed가 된 기록을 running으로 되돌린다 · 사용자가 끝낸 failed는 그대로', async () => {
  const { figma, snap, plan, names } = scenario();
  const kv = memKv();
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(kv));
  const st = createGenStore(kv);
  const rec = await st.get('F', out.runId);
  figma._byId.get(rec.sectionId).setPluginData(GEN_DONE_KEY, '');
  rec.state = 'failed';
  await st.save(rec);
  assert.deepEqual(await scanRecovery('F', kv, () => 0), [], '사용자가 끝낸 failed(lostSection 없음)는 줄 없음');
  assert.equal((await st.get('F', out.runId)).state, 'failed');
  rec.lostSection = true;
  await st.save(rec);
  const rows = await scanRecovery('F', kv, () => 0);
  assert.deepEqual(rows.map((r) => r.runId), [out.runId]);
  const back = await st.get('F', out.runId);
  assert.equal(back.state, 'running');
  assert.equal('lostSection' in back, false);
});

/* ---------- B.112 만든 뒤 확인(§12.2 ⑦ · CG12-D1–D3) ---------- */
const sectionOf = (figma) => figma.root.children.find((x) => x.name === 'Components').children[0];

test('B.112 G1 — 만든 Variant 구조가 원본과 다르면 그 단위 verify · 노드 정리 · 부모 childFail · 다른 단위는 성공', async () => {
  const { figma, rootNode, snap, plan, names } = scenario();
  const before = sig(rootNode);
  figma._fail.dropChild = 'Button / Large';
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv()));
  assert.equal(out.form, 'partial');
  assert.deepEqual(bad(out), [{ name: 'Button', reason: 'verify' }, { name: 'Bar / Main', reason: 'childFail' }]);
  assert.deepEqual(comps(figma).map((c) => c.name), ['Icon / Close']);
  assert.equal(sig(rootNode), before, '원본 불변');
});

test('B.112 G2 — 기본 Variant가 왼쪽 위가 아니면 verify(수 · 이름 확인도 순서 9)', async () => {
  const { figma, snap, plan, names } = scenario();
  figma._fail.scramble = true;
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv()));
  assert.deepEqual(bad(out), [{ name: 'Button', reason: 'verify' }, { name: 'Bar / Main', reason: 'childFail' }]);
});

test('B.112 G3 — 속성 이름 · 기본값이 계획과 같으면 성공 · 기본값이 다르면 verify', async () => {
  const props = [{ kind: 'BOOLEAN', key: 'b', name: 'Show Label', layerPath: [0], defaultOn: true, origin: 'suggested' }];
  {
    const { figma, snap, plan, names } = scenario();
    const units = plan.units.map((u) => (u.id === 'set:0.0|0.1' ? { ...u, props } : u));
    const out = await runGeneration({ plan: { ...plan, units }, names, snapshot: snap, fileName: 'F' }, io(memKv()));
    assert.equal(out.form, 'done');
    const set = sectionOf(figma).children.find((x) => x.type === 'COMPONENT_SET');
    assert.deepEqual(Object.entries(set.componentPropertyDefinitions).map(([id, d]) => [id.split('#')[0], d.type, d.defaultValue]), [['Show Label', 'BOOLEAN', true]]);
  }
  {
    const { figma, snap, plan, names } = scenario();
    figma._fail.propDefault = true;
    const units = plan.units.map((u) => (u.id === 'set:0.0|0.1' ? { ...u, props } : u));
    const out = await runGeneration({ plan: { ...plan, units }, names, snapshot: snap, fileName: 'F' }, io(memKv()));
    assert.deepEqual(bad(out), [{ name: 'Button', reason: 'verify' }, { name: 'Bar / Main', reason: 'childFail' }]);
  }
});

test('B.112 G4 — 실행 중 원본 후보(회전 · 잠금 · 보이기 · 크기)나 분석 컨테이너가 바뀌면 그 단위 verify', async () => {
  const cases = [
    ['Button', (r) => { r.children[0].children[0].rotation = 15; }, [{ name: 'Button', reason: 'verify' }, { name: 'Bar / Main', reason: 'childFail' }]],
    ['Button', (r) => { r.children[0].children[1].locked = true; }, [{ name: 'Button', reason: 'verify' }, { name: 'Bar / Main', reason: 'childFail' }]],
    ['Icon / Close', (r) => { r.children[1].width = 120; }, [{ name: 'Icon / Close', reason: 'verify' }]],
    ['Icon / Close', (r) => { r.visible = false; }, [{ name: 'Icon / Close', reason: 'verify' }]],
    ['Icon / Close', (r) => { r.children[1].boundVariables = { width: { type: 'VARIABLE_ALIAS', id: 'v1' } }; }, [{ name: 'Icon / Close', reason: 'verify' }]],
  ];
  for (const [at, poke, want] of cases) {
    const { rootNode, snap, plan, names } = scenario();
    const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv(), { progress: (x) => { if (x.name === at) poke(rootNode); } }));
    assert.deepEqual(bad(out), want, at);
  }
});

test('B.112 G6 — 단위끼리 겹치면 verify · Section 크기는 자식을 담음(위치 그대로)', async () => {
  {
    const { figma, snap, plan, names } = scenario();
    const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv()));
    assert.equal(out.form, 'done');
    const s = sectionOf(figma);
    assert.equal(s.y, 0);
    for (const c of s.children) assert.ok(c.x + c.width <= s.width && c.y + c.height <= s.height, `${c.name} 안에 있음`);
  }
  {
    const { figma, snap, plan, names } = scenario();
    const poke = () => { const s = sectionOf(figma); const set = s.children.find((x) => x.type === 'COMPONENT_SET'); set.y += set.height + 80; };
    const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv(), { progress: (x) => { if (x.name === 'Bar / Main') poke(); } }));
    assert.deepEqual(bad(out), [{ name: 'Bar / Main', reason: 'verify' }]);
  }
});

test('B.112 G7 — 실행 중 변수가 바뀌면 varChanged(단위 상태 · 숫자 그대로) · 읽기 실패면 경고 없음', async () => {
  {
    const { figma, snap, plan, names } = scenario();
    const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv(), { progress: (x) => { if (x.name === 'Icon / Close') figma._vars.vars[0].valuesByMode.m1 = { r: 1, g: 0, b: 0, a: 1 }; } }));
    assert.equal(out.varChanged, true);
    assert.equal(out.form, 'done');
    assert.equal(out.ok, 3);
  }
  {
    const { figma, snap, plan, names } = scenario();
    const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv(), { progress: (x) => { if (x.name === 'Icon / Close') figma._vars.cols[0].modes[0].name = 'Light'; } }));
    assert.equal(out.varChanged, true, '모드 이름');
  }
  {
    const { figma, snap, plan, names } = scenario();
    figma._onVarsRead = () => { throw new Error('read'); };
    const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv()));
    assert.equal(out.varChanged, undefined);
    assert.equal(out.ok, 3);
  }
});

test('B.112 G8 — [이어서 하기] 전에 원본이 바뀌면 그 단위 보류(changed) · sig 없는 옛 기록은 그대로 이어 감', async () => {
  const interrupted = async () => {
    const s = scenario();
    const kv = memKv();
    let stop = false;
    await runGeneration({ plan: s.plan, names: s.names, snapshot: s.snap, fileName: 'F' }, io(kv, { progress: (x) => { if (x.name === 'Bar / Main') stop = true; }, cancelRequested: () => stop, askKeep: async () => true }));
    const rec = (await createGenStore(kv).list('F'))[0];
    rec.state = 'running';
    return { ...s, kv, rec };
  };
  {
    const { rootNode, names, kv, rec } = await interrupted();
    assert.deepEqual(rec.units.map((u) => [u.name, u.state, !!u.sig]), [['Button', 'done', true], ['Bar / Main', 'failed', true], ['Icon / Close', 'todo', true]]);
    rootNode.children[1].name = 'Icon / Renamed';
    const out = await runGeneration({ plan: rec.plan, names, snapshot: { rootId: '', takenAt: 0, nodes: [], varNames: {} }, fileName: 'F', resume: rec }, io(kv));
    assert.deepEqual(bad(out), [{ name: 'Icon / Close', reason: 'changed' }]);
  }
  {
    const { rootNode, names, kv, rec } = await interrupted();
    for (const u of rec.units) delete u.sig;
    rootNode.children[1].name = 'Icon / Renamed';
    const out = await runGeneration({ plan: rec.plan, names, snapshot: { rootId: '', takenAt: 0, nodes: [], varNames: {} }, fileName: 'F', resume: rec }, io(kv));
    assert.ok(!bad(out).some((l) => l.reason === 'changed'), '옛 기록은 검사 없이');
  }
});

/* ---------- B.121 — 꺼진 실행의 남은 조각(generator.md §5.3 B.121) ---------- */
/** 다 만든 실행을 "Bar를 만들던 중 꺼짐"으로 바꾼다 — Bar 기록은 todo · nodeIds [] 인데 노드는 Section에 표시와 함께 남음. */
async function crashedMidBar() {
  const s = scenario();
  const kv = memKv();
  const out = await runGeneration({ plan: s.plan, names: s.names, snapshot: s.snap, fileName: 'F' }, io(kv));
  const rec = await createGenStore(kv).get('F', out.runId);
  rec.state = 'running';
  const bar = rec.units.find((u) => u.name === 'Bar / Main');
  const barNode = s.figma._byId.get(bar.nodeIds[0]);
  bar.state = 'todo'; bar.nodeIds = []; delete bar.error;
  await createGenStore(kv).save(rec);
  return { ...s, kv, rec, barNode };
}
const named = (figma, name) => comps(figma).filter((c) => c.name === name);

test('B.121 — 만든 복제본 · Component · Set에 genRun · genUnit 표시', async () => {
  const { figma, snap, plan, names } = scenario();
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, io(memKv()));
  for (const c of comps(figma).filter((c) => c.parent?.type === 'SECTION')) {
    assert.equal(c.getPluginData(GEN_RUN_KEY), out.runId);
    assert.ok(c.getPluginData('dsl.cg.genUnit'), `${c.name} 단위 표시`);
  }
});

test('B.121 — [이어서 하기]는 남은 조각을 먼저 지움 · 중복 없음', async () => {
  const { figma, names, kv, rec, barNode } = await crashedMidBar();
  assert.equal(named(figma, 'Bar / Main').length, 1);
  const out = await runGeneration({ plan: rec.plan, names, snapshot: { rootId: '', takenAt: 0, nodes: [], varNames: {} }, fileName: 'F', resume: rec }, io(kv));
  assert.ok(barNode.removed, '옛 조각은 지움');
  assert.equal(named(figma, 'Bar / Main').length, 1, '한 벌만');
  assert.deepEqual(bad(out), []);
});

test('B.121 — [지우기]는 남은 조각도 지움(기록 노드보다 먼저) · Section까지 비움', async () => {
  const { figma, kv, rec, barNode } = await crashedMidBar();
  const left = await clearRun('F', rec.runId, kv, () => 0);
  assert.deepEqual(left, []);
  assert.ok(barNode.removed);
  assert.deepEqual(comps(figma), [], '부모 조각 안의 자식 Instance가 자식 Component를 붙잡지 않음');
});

test('B.121 — Instance가 있는 조각 · 끝난 단위의 사용자 사본 · 다른 runId는 남김', async () => {
  {
    const { figma, kv, rec, barNode } = await crashedMidBar();
    figma.root.children[0].appendChild(barNode.createInstance());
    const left = await clearRun('F', rec.runId, kv, () => 0);
    // 남긴 Bar 조각 안의 Button Instance가 Button도 붙잡는다(지금 규칙 그대로)
    assert.deepEqual(left, [{ name: 'Bar / Main', reason: 'hasInstance' }, { name: 'Button', reason: 'hasInstance' }]);
    assert.ok(!barNode.removed);
  }
  {
    const { figma, names, kv, rec, barNode } = await crashedMidBar();
    const set = named(figma, 'Button')[0];
    const copy = set.clone(); set.parent.appendChild(copy); // 사용자가 Section 안에서 복제(표시도 복사됨)
    const other = barNode.clone(); barNode.parent.appendChild(other); other.setPluginData(GEN_RUN_KEY, 'r-other');
    await runGeneration({ plan: rec.plan, names, snapshot: { rootId: '', takenAt: 0, nodes: [], varNames: {} }, fileName: 'F', resume: rec }, io(kv));
    assert.ok(!copy.removed, 'done 단위 표시 사본은 남김');
    assert.ok(!other.removed, '다른 runId는 남김');
  }
});

test('B.121 — [이어서 하기]에서 미완료 기록 노드를 못 지우면 그 단위 held · unclear · nodeIds 유지', async () => {
  const { figma, names, kv, rec, barNode } = await crashedMidBar();
  const bar = rec.units.find((u) => u.name === 'Bar / Main');
  bar.state = 'failed'; bar.error = 'error'; bar.nodeIds = [barNode.id];
  barNode.remove = () => { throw new Error('locked'); };
  const out = await runGeneration({ plan: rec.plan, names, snapshot: { rootId: '', takenAt: 0, nodes: [], varNames: {} }, fileName: 'F', resume: rec }, io(kv));
  assert.deepEqual(bad(out), [{ name: 'Bar / Main', reason: 'unclear' }]);
  assert.equal(named(figma, 'Bar / Main').length, 1, '다시 만들지 않음');
  const saved = await createGenStore(kv).get('F', rec.runId);
  assert.deepEqual(saved.units.find((u) => u.name === 'Bar / Main').nodeIds, [barNode.id]);
});
