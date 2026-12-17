// B.111 8단계 적용 실행(figma 목) — docs/component-system/generator.md §3.6 · §8.2–§8.5 · CG-R2 · CG-R3 회귀.
// 생성 원본 목록 · 제외 순서 · 원본 숨김은 검증 + 상호 기록 뒤 · 숨기기 전/뒤 실패 주입 · 복구 미확인이면 Instance 남김
// · 기록 저장 실패 · 취소 · [원본 되돌리기] 두 번(멱등) · 끝나지 않은 적용 목록 · 정리.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runGeneration, checkTargets, pickTargets, runApply, revertApply, scanApplyRecovery, fixApplyRow, JOURNAL_KEY, ORIGINAL_KEY, REPLACED_KEY } from '../dist/figma-lib.mjs';
import { analyzeSnapshot, initPlan, takeDraft, buildApprovePlan, initChecks, finalizeApproval, cgApplyKey } from '../dist/pure.mjs';

function makeFigma() {
  let seq = 0;
  const swaps = []; const failSwap = { on: false };
  const byId = new Map();
  class N {
    constructor(type, name = '') {
      this.id = `${++seq}:0`; this.type = type; this.name = name; this.x = 0; this.y = 0; this.width = 100; this.height = 40;
      this.parent = null; this.removed = false; this.pd = {}; this._visible = true; this.locked = false;
      if (['FRAME', 'PAGE', 'SECTION', 'COMPONENT', 'COMPONENT_SET', 'DOCUMENT', 'INSTANCE'].includes(type)) this.children = [];
      byId.set(this.id, this);
    }
    get visible() { return this._visible; }
    set visible(v) { this._visible = v; }
    get absoluteBoundingBox() {
      let x = this.x; let y = this.y;
      for (let p = this.parent; p && p.type !== 'PAGE' && p.type !== 'DOCUMENT'; p = p.parent) { x += p.x; y += p.y; }
      return { x, y, width: this.width, height: this.height };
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
    findAll(fn) { const out = []; const walk = (n) => { for (const c of n.children ?? []) { if (fn(c)) out.push(c); walk(c); } }; walk(this); return out; }
    // B.121 — 적용 복구는 findAllWithCriteria(INSTANCE · dsl.cg.original 키)로 찾는다
    findAllWithCriteria({ types, pluginData }) { return this.findAll((n) => (!types || types.includes(n.type)) && (!pluginData?.keys || pluginData.keys.some((k) => n.pd[k] !== undefined))); }
    clone() {
      const c = new N(this.type, this.name);
      Object.assign(c, { width: this.width, height: this.height, x: this.x, y: this.y, _visible: this._visible, pd: { ...this.pd } });
      if (this.main) c.main = this.main;
      for (const ch of this.children ?? []) c.appendChild(ch.clone());
      return c;
    }
    createInstance() {
      const i = new N('INSTANCE', this.name); i.main = this; i.width = this.width; i.height = this.height;
      for (const ch of this.children ?? []) { const cc = ch.clone(); cc.pd = {}; i.appendChild(cc); }
      return i;
    }
    async getMainComponentAsync() { return this.main ?? null; }
    swapComponent(m) { swaps.push(this.id); if (failSwap.on) throw new Error('swap boom'); this.main = m; }
    async getInstancesAsync() { const out = []; const walk = (n) => { if (n.type === 'INSTANCE' && n.main === this && !n.removed) out.push(n); (n.children ?? []).forEach(walk); }; walk(root); return out; }
  }
  const root = new N('DOCUMENT', 'Doc');
  const page1 = new N('PAGE', 'Page 1');
  page1.selection = [];
  root.appendChild(page1);
  return {
    root, currentPage: page1, _byId: byId, _N: N, _swaps: swaps, _failSwap: failSwap,
    variables: {},
    async loadFontAsync() {},
    async getNodeByIdAsync(id) { const n = byId.get(id); return n && !n.removed ? n : null; },
    createPage() { const p = new N('PAGE'); root.appendChild(p); return p; },
    createSection() { const s = new N('SECTION'); s.width = 10; s.height = 10; return s; },
    createComponentFromNode(n) {
      const c = new N('COMPONENT', n.name);
      Object.assign(c, { width: n.width, height: n.height, x: n.x, y: n.y });
      for (const ch of [...n.children]) c.appendChild(ch);
      const parent = n.parent; const i = parent.children.indexOf(n); parent.insertChild(i, c); n.remove();
      return c;
    },
    combineAsVariants(list, parent) { const s = new N('COMPONENT_SET'); parent.appendChild(s); for (const c of list) s.appendChild(c); return s; },
  };
}
function build(figma, spec) {
  const nodes = []; const stack = []; const cc = new Map(); let rootNode;
  for (const [depth, name, type] of spec) {
    const n = new figma._N(type, name);
    let path;
    if (depth === 0) { path = []; figma.currentPage.appendChild(n); rootNode = n; }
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
  const fail = { setFrom: Infinity, n: 0 };
  return { m, fail, getAsync: async (k) => structuredClone(m.get(k)), setAsync: async (k, v) => { if (k.startsWith('cg.apply/') && ++fail.n >= fail.setFrom) throw new Error('quota'); m.set(k, structuredClone(v)); }, deleteAsync: async (k) => { m.delete(k); }, keysAsync: async () => [...m.keys()] };
}
const NOW = () => Date.UTC(2026, 11, 14, 1, 0);
const aio = (kv, o = {}) => ({ kv, now: NOW, yieldNow: async () => {}, cancelRequested: () => false, progress: () => {}, ...o });

/** Bar(안에 Button Small · Large) + Icon. 생성까지 마친 상태. */
async function generated() {
  const figma = makeFigma();
  globalThis.figma = figma;
  const { rootNode, snap } = build(figma, [[0, 'Screen', 'FRAME'], [1, 'Bar / Main', 'FRAME'], [2, 'Button / Small', 'FRAME'], [3, 'Label', 'TEXT'], [2, 'Button / Large', 'FRAME'], [3, 'Label', 'TEXT'], [1, 'Icon / Close', 'FRAME'], [2, 'Glyph', 'VECTOR']]);
  const a = analyzeSnapshot(snap);
  const p = { ...takeDraft(initPlan(snap, a), '0.0|0.1'), pickSingles: ['0', '1'], pickSets: {} };
  const ap = buildApprovePlan(a, p, 'v1');
  const plan = finalizeApproval(ap, initChecks(ap, null), 1);
  const names = { 'single:0': 'Bar / Main', 'single:1': 'Icon / Close', 'set:0.0|0.1': 'Button' };
  const kv = memKv();
  const out = await runGeneration({ plan, names, snapshot: snap, fileName: 'F' }, { kv, now: NOW, yieldNow: async () => {}, cancelRequested: () => false, askKeep: async () => true, progress: () => {} });
  assert.equal(out.ok, 3);
  const node = (name) => [...figma._byId.values()].find((n) => !n.removed && n.name === name && n.type === 'FRAME' && !n.getPluginData(ORIGINAL_KEY));
  const ctx = { fileName: 'F', generationRunId: out.runId, containerId: rootNode.id, kv, now: NOW };
  return { figma, kv, rootNode, ctx, node, runId: out.runId };
}
const journal = (figma) => JSON.parse(figma.root.getPluginData(JOURNAL_KEY) || '[]');

test('생성 원본 목록 — done 단위 멤버 원본 · 자기 Variant · 제외 없음', async () => {
  const { ctx } = await generated();
  const { seed, checks } = await checkTargets(ctx, [], true);
  assert.deepEqual(checks, []);
  assert.deepEqual(seed.map((c) => [c.name, c.label, c.ex]), [
    ['Button / Small', 'Button · Size=Small', null],
    ['Button / Large', 'Button · Size=Large', null],
    ['Bar / Main', 'Bar / Main', null],
    ['Icon / Close', 'Icon / Close', null],
  ]);
  const small = seed[0];
  assert.ok(small.options.find((o) => o.own && o.combo === small.combo), '자기 Variant가 own');
  assert.equal(seed[0].anc[0], seed[2].nodeId, '조상 id로 안쪽 대상을 계산');
});

test('제외 순서 — container · hidden · locked · inInstance · noMatch · structure', async () => {
  const { ctx, node, rootNode, figma } = await generated();
  const icon = node('Icon / Close');
  const small = node('Button / Small');
  const one = async (id, pick = {}) => (await checkTargets(ctx, [{ nodeId: id, unitId: pick.unitId ?? null, combo: pick.combo ?? null }], false)).checks[0];
  const seed = (await checkTargets(ctx, [], true)).seed;
  const iconPick = seed.find((c) => c.nodeId === icon.id);
  assert.equal((await one(rootNode.id)).ex, 'container');
  assert.equal((await one(icon.id)).ex, 'noMatch', '조합을 고르지 않음');
  icon.parent.visible = false;
  assert.equal((await one(icon.id, iconPick)).ex, 'hidden', '조상 숨김');
  icon.parent.visible = true;
  icon.locked = true;
  assert.equal((await one(icon.id, iconPick)).ex, 'locked');
  icon.locked = false;
  assert.equal((await one(icon.id, { unitId: seed[0].unitId, combo: seed[0].combo })).ex, 'structure', 'Icon에 Button Variant');
  assert.equal((await one(small.id, seed[0])).ex, null);
  const inst = new figma._N('INSTANCE', 'X'); figma.currentPage.appendChild(inst); const inner = new figma._N('FRAME', 'In'); inst.appendChild(inner);
  assert.equal((await one(inner.id, seed[0])).ex, 'inInstance');
  assert.equal((await one(inst.id, seed[0])).ex, 'isInstance');
  assert.equal((await one('999:0', seed[0])).ex, 'gone');
});

test('적용 — Instance는 원본 다음 자리 · 상호 기록 뒤 원본 숨김 · journal 비움 · 기록 저장 · 다시 검사하면 applied', async () => {
  const { ctx, node, figma, kv } = await generated();
  const seed = (await checkTargets(ctx, [], true)).seed;
  const icon = node('Icon / Close'); const small = node('Button / Small');
  const targets = [small, icon].map((n) => { const s = seed.find((c) => c.nodeId === n.id); return { nodeId: n.id, unitId: s.unitId, combo: s.combo, name: n.name }; });
  const prog = [];
  const out = await runApply({ ...ctx, targets }, aio(kv, { progress: (p) => prog.push(`${p.i}/${p.n} ${p.name}`) }));
  assert.deepEqual(prog, ['1/2 Button / Small', '2/2 Icon / Close']);
  assert.equal(out.form, 'done');
  assert.equal(out.ok, 2);
  assert.equal(out.revertable, 2);
  for (const o of [small, icon]) {
    assert.equal(o.visible, false, '원본 숨김');
    const inst = figma._byId.get(o.getPluginData(REPLACED_KEY));
    assert.equal(inst.type, 'INSTANCE');
    assert.equal(inst.getPluginData(ORIGINAL_KEY), o.id);
    assert.equal(o.parent.children.indexOf(inst), o.parent.children.indexOf(o) + 1, '원본 바로 다음');
    assert.deepEqual(inst.absoluteBoundingBox, o.absoluteBoundingBox, '같은 자리 · 크기');
  }
  assert.deepEqual(journal(figma), []);
  const rec = kv.m.get(cgApplyKey('F', out.applyRunId));
  assert.equal(rec.state, 'done');
  assert.deepEqual(rec.targets.map((t) => t.state), ['done', 'done']);
  const again = (await checkTargets(ctx, [{ nodeId: small.id, unitId: targets[0].unitId, combo: targets[0].combo }], false)).checks[0];
  assert.equal(again.ex, 'applied');
});

test('[원본 되돌리기] — 원본 보임 · Instance 지움 · 상호 기록 지움 · 두 번 눌러도 그대로(멱등)', async () => {
  const { ctx, node, figma, kv } = await generated();
  const seed = (await checkTargets(ctx, [], true)).seed;
  const icon = node('Icon / Close');
  const s = seed.find((c) => c.nodeId === icon.id);
  const out = await runApply({ ...ctx, targets: [{ nodeId: icon.id, unitId: s.unitId, combo: s.combo, name: icon.name }] }, aio(kv));
  const instId = icon.getPluginData(REPLACED_KEY);
  const r1 = await revertApply(out.applyRunId, kv, NOW);
  assert.deepEqual(r1.left, []);
  assert.equal(icon.visible, true);
  assert.equal(icon.getPluginData(REPLACED_KEY), '');
  assert.equal(await figma.getNodeByIdAsync(instId), null);
  assert.equal(kv.m.get(cgApplyKey('F', out.applyRunId)).targets[0].state, 'reverted');
  const count = figma._byId.size;
  const r2 = await revertApply(out.applyRunId, kv, NOW);
  assert.deepEqual(r2.left, []);
  assert.equal(figma._byId.size, count, '두 번째는 노드를 만들거나 바꾸지 않음');
  assert.equal(icon.visible, true);
});

test('숨기기 전 실패 — Instance 지움 · 원본 그대로 · "원래대로 두었어요"(kept)', async () => {
  const { ctx, node, figma, kv } = await generated();
  const seed = (await checkTargets(ctx, [], true)).seed;
  const icon = node('Icon / Close');
  const s = seed.find((c) => c.nodeId === icon.id);
  Object.defineProperty(icon, 'visible', { configurable: true, get() { return true; }, set(v) { if (v === false) throw new Error('hide boom'); } });
  const out = await runApply({ ...ctx, targets: [{ nodeId: icon.id, unitId: s.unitId, combo: s.combo, name: icon.name }] }, aio(kv));
  assert.equal(out.form, 'failed');
  assert.equal(out.lines[0].reason, 'kept');
  assert.equal(icon.getPluginData(REPLACED_KEY), '');
  assert.equal(figma.currentPage.findAll((n) => n.type === 'INSTANCE' && !!n.getPluginData(ORIGINAL_KEY)).length, 0);
  assert.deepEqual(journal(figma), []);
});

test('숨긴 뒤 실패 — 원본 먼저 다시 보이게 · 확인 뒤 Instance 지움(restored)', async () => {
  const { ctx, node, figma, kv } = await generated();
  const seed = (await checkTargets(ctx, [], true)).seed;
  const icon = node('Icon / Close');
  const s = seed.find((c) => c.nodeId === icon.id);
  // 숨긴 뒤 자리 확인이 어긋나게 — 숨기는 순간 Instance 자리가 옮겨짐(오토 레이아웃 흐름 변화 흉내)
  Object.defineProperty(icon, 'visible', { configurable: true, get() { return this._visible; }, set(v) { this._visible = v; if (v === false) { const sib = this.parent.children[this.parent.children.indexOf(this) + 1]; sib.x += 5; } } });
  const out = await runApply({ ...ctx, targets: [{ nodeId: icon.id, unitId: s.unitId, combo: s.combo, name: icon.name }] }, aio(kv));
  assert.equal(out.lines[0].reason, 'restored');
  assert.equal(icon.visible, true);
  assert.equal(figma.currentPage.findAll((n) => n.type === 'INSTANCE' && !!n.getPluginData(ORIGINAL_KEY)).length, 0);
  assert.deepEqual(journal(figma), []);
});

test('숨긴 뒤 실패 · 복구 미확인 — Instance 남김 · journal hidden 남김 · 다시 열면 "원본 숨김 · 확인 전"', async () => {
  const { ctx, node, figma, kv } = await generated();
  const seed = (await checkTargets(ctx, [], true)).seed;
  const icon = node('Icon / Close');
  const s = seed.find((c) => c.nodeId === icon.id);
  Object.defineProperty(icon, 'visible', { configurable: true, get() { return this._visible; }, set(v) { if (v === false) { this._visible = false; const sib = this.parent.children[this.parent.children.indexOf(this) + 1]; sib.x += 5; } } }); // 다시 보이게 하지 못함
  const out = await runApply({ ...ctx, targets: [{ nodeId: icon.id, unitId: s.unitId, combo: s.combo, name: icon.name }] }, aio(kv));
  assert.equal(out.lines[0].reason, 'restore');
  const inst = figma._byId.get(icon.getPluginData(REPLACED_KEY));
  assert.ok(inst && !inst.removed, 'Instance를 남김(소실 방지)');
  assert.deepEqual(journal(figma).map((e) => e.state), ['hidden']);
  assert.equal(out.form, 'failed');
  assert.equal(out.revertable, 1, '실패 꼴이어도 Instance가 남았으면 [원본 되돌리기] 대상');
  const rows = await scanApplyRecovery('F', kv, NOW);
  assert.deepEqual(rows.map((r) => [r.name, r.kind]), [['Icon / Close', 'hiddenUnchecked']]);
  // 되돌리기 — 여전히 원본을 보이게 하지 못하면 Instance를 남기고 띠 사유 restore
  const r1 = await revertApply(out.applyRunId, kv, NOW);
  assert.deepEqual(r1.left.map((x) => x.reason), ['restore']);
  assert.ok(!inst.removed);
  // 원본을 다시 보이게 할 수 있게 되면 되돌리기가 끝남 · 두 번째는 그대로(멱등)
  Object.defineProperty(icon, 'visible', { configurable: true, get() { return this._visible; }, set(v) { this._visible = v; } });
  const r2 = await revertApply(out.applyRunId, kv, NOW);
  assert.deepEqual(r2.left, []);
  assert.equal(icon.visible, true);
  assert.ok(inst.removed);
  assert.equal(r2.summary.revertable, 0);
  assert.deepEqual((await revertApply(out.applyRunId, kv, NOW)).left, []);
});

test('기록 저장 실패 — 그 대상은 실패(save) · journal hidden 남김 · 나머지는 취소 · 되돌릴 대상에 듦', async () => {
  const { ctx, node, figma, kv } = await generated();
  const seed = (await checkTargets(ctx, [], true)).seed;
  const icon = node('Icon / Close'); const small = node('Button / Small');
  const targets = [icon, small].map((n) => { const s = seed.find((c) => c.nodeId === n.id); return { nodeId: n.id, unitId: s.unitId, combo: s.combo, name: n.name }; });
  kv.fail.setFrom = 2; // 실행 전 저장은 성공 · 첫 대상 뒤 저장부터 실패
  const out = await runApply({ ...ctx, targets }, aio(kv));
  assert.deepEqual(out.lines.map((l) => `${l.name}:${l.reason ?? ''}`), ['Icon / Close:save', 'Button / Small:cancel']);
  assert.equal(out.revertable, 1);
  assert.equal(icon.visible, false);
  assert.equal(small.visible, true, '남은 대상은 시작하지 않음');
  assert.deepEqual(journal(figma).map((e) => [e.originalId, e.state]), [[icon.id, 'hidden']]);
  kv.fail.setFrom = Infinity;
  const r = await revertApply(out.applyRunId, kv, NOW);
  assert.deepEqual(r.left, []);
  assert.equal(icon.visible, true);
  assert.deepEqual(journal(figma), []);
});

test('실행 전 기록 저장 실패 — 아무 대상도 시작하지 않음', async () => {
  const { ctx, node, kv } = await generated();
  const seed = (await checkTargets(ctx, [], true)).seed;
  const icon = node('Icon / Close');
  const s = seed.find((c) => c.nodeId === icon.id);
  kv.fail.setFrom = 1;
  await assert.rejects(runApply({ ...ctx, targets: [{ nodeId: icon.id, unitId: s.unitId, combo: s.combo, name: icon.name }] }, aio(kv)), /cg\.err\.applySave/);
  assert.equal(icon.visible, true);
  assert.equal(icon.getPluginData(REPLACED_KEY), '');
});

test('취소 — 지금 대상을 끝낸 뒤 멈춤 · 나머지는 취소 줄', async () => {
  const { ctx, node, kv } = await generated();
  const seed = (await checkTargets(ctx, [], true)).seed;
  const icon = node('Icon / Close'); const small = node('Button / Small');
  const targets = [icon, small].map((n) => { const s = seed.find((c) => c.nodeId === n.id); return { nodeId: n.id, unitId: s.unitId, combo: s.combo, name: n.name }; });
  let cancel = false;
  const out = await runApply({ ...ctx, targets }, aio(kv, { cancelRequested: () => cancel, progress: () => { cancel = true; } }));
  assert.deepEqual([out.ok, out.cancel], [1, 1]);
  assert.equal(icon.visible, false);
  assert.equal(small.visible, true);
});

test('직전 검사 — 그새 숨겨진 대상은 실행하지 않음(changed) · 다른 대상은 계속', async () => {
  const { ctx, node, kv } = await generated();
  const seed = (await checkTargets(ctx, [], true)).seed;
  const icon = node('Icon / Close'); const small = node('Button / Small');
  const targets = [icon, small].map((n) => { const s = seed.find((c) => c.nodeId === n.id); return { nodeId: n.id, unitId: s.unitId, combo: s.combo, name: n.name }; });
  icon.locked = true;
  const out = await runApply({ ...ctx, targets }, aio(kv));
  assert.deepEqual(out.lines.map((l) => `${l.name}:${l.kind}:${l.reason ?? ''}`), ['Icon / Close:fail:changed', 'Button / Small:ok:']);
});

test('끝나지 않은 적용 — placed는 "Instance만 있음" → [Instance 지우기]는 그 Instance만 · 원본 그대로', async () => {
  const { figma, node, kv } = await generated();
  const icon = node('Icon / Close');
  const inst = new figma._N('INSTANCE', 'Icon / Close');
  icon.parent.insertChild(icon.parent.children.indexOf(icon) + 1, inst);
  inst.setPluginData(ORIGINAL_KEY, icon.id);
  figma.root.setPluginData(JOURNAL_KEY, JSON.stringify([{ runId: 'a1', originalId: icon.id, instanceId: inst.id, state: 'placed', originalVisible: true, name: icon.name }]));
  const rows = await scanApplyRecovery('F', kv, NOW);
  assert.deepEqual(rows.map((r) => r.kind), ['instOnly']);
  assert.equal(await fixApplyRow({ originalId: icon.id, instanceId: inst.id, kind: 'instOnly' }), 'done');
  assert.equal(inst.removed, true);
  assert.equal(icon.removed, false);
  assert.equal(icon.visible, true);
  assert.deepEqual(journal(figma), []);
  assert.deepEqual(await scanApplyRecovery('F', kv, NOW), []);
});

test('B.121 — [Instance 지우기]가 실패하면 deleteFail · 기록 · replacedBy 그대로 · 줄이 다시 보임', async () => {
  const { figma, node, kv } = await generated();
  const icon = node('Icon / Close');
  const inst = new figma._N('INSTANCE', 'Icon / Close');
  icon.parent.insertChild(icon.parent.children.indexOf(icon) + 1, inst);
  inst.setPluginData(ORIGINAL_KEY, icon.id);
  icon.setPluginData(REPLACED_KEY, inst.id);
  const j = [{ runId: 'a1', originalId: icon.id, instanceId: inst.id, state: 'placed', originalVisible: true, name: icon.name }];
  figma.root.setPluginData(JOURNAL_KEY, JSON.stringify(j));
  inst.remove = () => { throw new Error('locked'); };
  assert.equal(await fixApplyRow({ originalId: icon.id, instanceId: inst.id, kind: 'instOnly' }), 'deleteFail');
  assert.equal(inst.removed, false);
  assert.equal(icon.getPluginData(REPLACED_KEY), inst.id);
  assert.equal(journal(figma).length, 1);
  assert.equal((await scanApplyRecovery('F', kv, NOW)).length, 1);
});

test('끝나지 않은 적용 — 노드가 없거나 되돌린 뒤 기록만 남으면 기록만 지움(목록에 없음)', async () => {
  const { figma, node, kv } = await generated();
  const icon = node('Icon / Close');
  figma.root.setPluginData(JOURNAL_KEY, JSON.stringify([
    { runId: 'a1', originalId: '999:0', instanceId: null, state: 'hidden', originalVisible: true, name: 'gone' },
    { runId: 'a1', originalId: icon.id, instanceId: '998:0', state: 'hidden', originalVisible: true, name: icon.name },
  ]));
  assert.deepEqual(await scanApplyRecovery('F', kv, NOW), []);
  assert.deepEqual(journal(figma), []);
});

test('기록 없는 적용 Instance — 원본 숨김 · 상호 아님이면 "직접 확인"만(지우기 제안 없음)', async () => {
  const { figma, node, kv } = await generated();
  const icon = node('Icon / Close');
  const inst = new figma._N('INSTANCE', 'Icon / Close');
  icon.parent.appendChild(inst);
  inst.setPluginData(ORIGINAL_KEY, icon.id);
  icon.visible = false;
  const rows = await scanApplyRecovery('F', kv, NOW);
  assert.deepEqual(rows.map((r) => r.kind), ['manual']);
});

test('선택 읽기 — 없음 · 하나만 · 생성 원본은 자기 Variant(ⓐ)', async () => {
  const { figma, ctx, node } = await generated();
  figma.currentPage.selection = [];
  assert.equal((await pickTargets(ctx, false, {})).error, 'none');
  assert.equal((await pickTargets(ctx, true, {})).error, 'notOne');
  const small = node('Button / Small'); const large = node('Button / Large');
  figma.currentPage.selection = [small, large];
  assert.equal((await pickTargets(ctx, true, {})).error, 'notOne');
  const r = await pickTargets(ctx, false, {});
  assert.deepEqual(r.checks.map((c) => c.label), ['Button · Size=Small', 'Button · Size=Large']);
  figma.currentPage.selection = [small];
  const one = await pickTargets(ctx, true, {});
  assert.equal(one.checks[0].unitId, null, '수동은 자동으로 정하지 않음');
  assert.ok(one.checks[0].options.length >= 2);
});

// B.112 G5(CG12-D4) — 안쪽 Instance 메인을 원본에 맞춤. §12.2 ⑦ G5 · §8.3-3 · 4.
/** Icon / Close 원본과 그 Component의 Glyph 자리를 INSTANCE로 바꾼다(원본 = mOrig · Component = mComp). */
async function nested(sameMain = false) {
  const g = await generated();
  const { figma, node } = g;
  const mk = (key) => { const m = new figma._N('COMPONENT', `Glyph ${key}`); m.key = key; return m; };
  const mOrig = mk('kOrig'); const mComp = sameMain ? mOrig : mk('kComp');
  const icon = node('Icon / Close');
  const comp = [...figma._byId.values()].find((n) => !n.removed && n.type === 'COMPONENT' && n.name === 'Icon / Close');
  const put = (parent, m) => { const old = parent.children[0]; const i = new figma._N('INSTANCE', old.name); i.main = m; parent.insertChild(0, i); old.remove(); };
  put(icon, mOrig); put(comp, mComp);
  const seed = (await checkTargets(g.ctx, [], true)).seed;
  const s = seed.find((c) => c.nodeId === icon.id);
  assert.ok(s, 'Icon / Close가 대상 후보');
  return { ...g, icon, mOrig, mComp, target: { nodeId: icon.id, unitId: s.unitId, combo: s.combo, name: icon.name } };
}

test('B.112 G5 — 안쪽 메인이 다르면 원본 메인으로 바꾸고 적용 성공', async () => {
  const { ctx, kv, figma, icon, mOrig, target } = await nested();
  const out = await runApply({ ...ctx, targets: [target] }, aio(kv));
  assert.equal(out.ok, 1);
  assert.equal(icon.visible, false, '원본 숨김');
  const inst = figma._byId.get(icon.getPluginData(REPLACED_KEY));
  assert.equal(inst.children[0].main, mOrig, 'Instance 안 메인 = 원본 메인');
  assert.equal(figma._swaps.length, 1);
});

test('B.112 G5 — swapComponent 실패면 kept · 원본 그대로 · Instance 없음', async () => {
  const { ctx, kv, figma, icon, target } = await nested();
  figma._failSwap.on = true;
  const out = await runApply({ ...ctx, targets: [target] }, aio(kv));
  assert.equal(out.form, 'failed');
  assert.equal(out.lines[0].reason, 'kept');
  assert.equal(icon.visible, true);
  assert.equal(icon.getPluginData(REPLACED_KEY), '');
  assert.equal(figma.currentPage.findAll((n) => n.type === 'INSTANCE' && !!n.getPluginData(ORIGINAL_KEY)).length, 0);
});

test('B.112 G5 — 원본 쪽 메인을 읽지 못하면 바꾸지 않고 kept', async () => {
  const { ctx, kv, figma, icon, target } = await nested();
  icon.children[0].main = null;
  const out = await runApply({ ...ctx, targets: [target] }, aio(kv));
  assert.equal(out.lines[0].reason, 'kept');
  assert.equal(figma._swaps.length, 0);
  assert.equal(icon.visible, true);
});

test('B.112 G5 — 메인이 같으면 바꾸기 호출 없음 · 적용 성공', async () => {
  const { ctx, kv, figma, target } = await nested(true);
  const out = await runApply({ ...ctx, targets: [target] }, aio(kv));
  assert.equal(out.ok, 1);
  assert.equal(figma._swaps.length, 0);
});
