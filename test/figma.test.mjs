/* figma 의존 모듈 테스트 — `npm test`가 build 후 dist/figma-lib.mjs를 불러온다.
   전역 `figma`를 목으로 주입해 extract·variables·bind·rename의 런타임 동작을 검증한다.
   순수 로직(tokens·naming)은 pure.test.mjs가 담당. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickScope as pickScopePure, isKnownRole as isKnownRolePure } from '../dist/pure.mjs';
import { instanceSkipCount, placeKey, groupByVarKind } from '../dist/pure.mjs';
import { lightRuleOf, lightTargetFor, isDarkSourceL, isDarkSourceBg, LIGHT_SURFACES, isDisabledRoleName, contrastFloorOf, contrastOfHex } from '../dist/pure.mjs';
import { rgbToHex, hexToRgb, isKnownRole, nameTextStyles, clusterTextStyles, nameColorsByHue, resolveGlobalNames, isExtractOnlyColorName, t, darkTargetFor, hexToOklch, oklabDelta, nameCreateCandidates, createDraftTokens, withoutLibSameCreates } from '../dist/pure.mjs';
import {
  collectLiveVarIds,
  extractFromSelection,
  isIconOrAvatar,
  createTokens,
  createUsageRoles,
  assignNames,
  familyRe,
  nameKindOf,
  colorRoleRef,
  colorRoleBases,
  colorSlotKey,
  bgKindOf,
  backgroundOf,
  colorUse,
  paddingProp,
  radiusName,
  strokeName,
  isOldPluginName,
  previewCreateTokens,
  createSemanticAliases,
  prunePaletteColors,
  scanTextStyles,
  createSemanticTextStyles,
  renameTextRoleVars,
  applyExistingTextStyles,
  planExistingTextStyles,
  applyTextStyleRows,
  applyRegisteredTextStyles,
  textStyleCandidateTest,
  dropRemoteClusters,
  creationOrder,
  bindSelection,
  readVarInfos,
  collectLocalMains,
  createRole,
  judgeUnused,
  collectAliasIds,
  scanUnusedVariables,
  deleteUnusedVariables,
  bindSelectedItems,
  countUsage,
  deletedBindings,
  unbindDeleted,
  countDeleted,
  boundVariableIds,
  findUsers,
  renameSelection as renameSelectionCore,
  nameHintRole,
  writeRole,
  writeRoleFromName,
  clearRole,
  mainNameRole,
  stripRootPrefix,
  pickOwner,
  generateDarkMode,
  generateLightFromDark,
  darkSource,
  LIGHT_MODE_NAME,
  countDarkUnfilled,
  darkPrereq,
  readDarkPick,
  findModeByName,
  DARK_FILL_KEY,
  ensureDarkMode,
  DARK_MODE_NAME,
  applyVariableToNodes,
  isManualVar,
  createManualVariable,
  duplicateVariable,
  deleteVariable,
  VarNameError,
  VarGoneError,
  previewImport,
  applyImport,
} from '../dist/figma-lib.mjs';
import { parseImport } from '../dist/pure.mjs';

const renameSelection = (selection, opts) =>
  renameSelectionCore(selection, { ...opts, strategy: opts.strategy ?? 'legacy' });

/* ---------------- figma 전역 목 ---------------- */
function installFigma() {
  const collections = [];
  const variables = [];
  const textStyles = [];
  let seq = 0;
  const mixed = Symbol('figma.mixed');

  // B.155 AD-D9 — 목 fixture의 `Global` · `Semantic`은 플러그인이 만든 것으로 본다(표시를 단 채 만든다).
  // 사용자가 직접 만든 컬렉션을 흉내 내려면 `figma._userCols = true`로 두거나 만든 뒤 `_pd`를 비운다.
  const createVariableCollection = (name) => {
    const col = {
      id: `col:${name}:${seq++}`,
      name,
      defaultModeId: `mode:${name}`,
      modes: [{ modeId: `mode:${name}`, name: 'Mode 1' }],
      _pd: !figma._userCols && (name === 'Global' || name === 'Semantic') ? { 'dsl.owned': name.toLowerCase() } : {},
      getPluginData(k) {
        return this._pd[k] ?? '';
      },
      setPluginData(k, val) {
        this._pd[k] = val;
      },
      // 실물처럼 새 모드 칸에 기본 모드 값을 복사한다(ia-v3 A.25 — 실기에서 다르면 목을 실기에 맞춘다).
      // `_addModeFails`면 플랜 한도처럼 던진다.
      addMode(modeName) {
        if (this._addModeFails) throw new Error(this._addModeFails);
        const modeId = `mode:${name}:${modeName}:${seq++}`;
        this.modes.push({ modeId, name: modeName });
        for (const v of variables) {
          if (this._addModeNoCopy || v.variableCollectionId !== this.id) continue;
          const def = v.valuesByMode[this.defaultModeId];
          if (def !== undefined) v.valuesByMode[modeId] = typeof def === 'object' && def ? { ...def } : def;
        }
        return modeId;
      },
      renameMode(modeId, newName) {
        const m = this.modes.find((x) => x.modeId === modeId);
        if (!m) throw new Error('no mode');
        m.name = newName;
      },
      // 실물 API와 같게 — 마지막 하나는 못 지운다(themeApply의 롤백이 이 실패를 삼킨다). 지운 모드의 값도 지운다.
      removeMode(modeId) {
        if (this.modes.length <= 1) throw new Error('마지막 모드는 지울 수 없습니다');
        this.modes = this.modes.filter((m) => m.modeId !== modeId);
        for (const v of variables) if (v.variableCollectionId === this.id) delete v.valuesByMode[modeId];
      },
      remove() {
        const i = collections.indexOf(this);
        if (i >= 0) collections.splice(i, 1);
      },
    };
    collections.push(col);
    return col;
  };
  const createVariable = (name, collection, type) => {
    const v = {
      id: `var:${seq++}`,
      name,
      variableCollectionId: collection.id,
      resolvedType: type,
      scopes: [],
      hiddenFromPublishing: false,
      description: '',
      codeSyntax: {},
      valuesByMode: {},
      _pd: {},
      setVariableCodeSyntax(platform, value) {
        this.codeSyntax = { ...this.codeSyntax, [platform]: value };
      },
      getPluginData(k) {
        return this._pd[k] ?? '';
      },
      setPluginData(k, val) {
        this._pd[k] = val;
      },
      setValueForMode(modeId, value) {
        this.valuesByMode[modeId] = value;
      },
      remove() {
        const i = variables.indexOf(this);
        if (i >= 0) variables.splice(i, 1);
      },
    };
    variables.push(v);
    return v;
  };

  // 색 변수의 첫 모드 값 alpha(별칭은 따라감) — 목 setBoundVariableFor*가 쓴다.
  const colorAlphaOf = (v) => {
    let cur = v;
    for (let i = 0; i < 12 && cur; i++) {
      const val = Object.values(cur.valuesByMode)[0];
      if (val && val.type === 'VARIABLE_ALIAS') cur = variables.find((x) => x.id === val.id);
      else return val && typeof val === 'object' && typeof val.a === 'number' ? val.a : undefined;
    }
    return undefined;
  };
  const figma = {
    mixed,
    variables: {
      getLocalVariableCollectionsAsync: async () => collections.slice(),
      getLocalVariablesAsync: async (type) =>
        type ? variables.filter((v) => v.resolvedType === type) : variables.slice(),
      createVariableCollection,
      createVariable,
      createVariableAlias: (v) => ({ type: 'VARIABLE_ALIAS', id: v.id }),
      getVariableByIdAsync: async (id) => variables.find((v) => v.id === id) ?? null,
      // v = null이면 연결을 뗀다(IA v4 연결 풀기).
      // 실제 피그마처럼 색 변수를 붙이면 칠 불투명도 · 그림자 alpha가 변수 값의 alpha로 바뀐다(ia-v3 §2.11 "색" 실험).
      setBoundVariableForPaint: (paint, field, v) => {
        const bv = { ...(paint.boundVariables ?? {}) };
        if (v) bv[field] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete bv[field];
        const a = v && field === 'color' ? colorAlphaOf(v) : undefined;
        return { ...paint, ...(a != null && a !== (paint.opacity ?? 1) ? { opacity: a } : {}), boundVariables: bv };
      },
      setBoundVariableForEffect: (effect, field, v) => {
        const bv = { ...(effect.boundVariables ?? {}) };
        if (v) bv[field] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete bv[field];
        const a = v && field === 'color' ? colorAlphaOf(v) : undefined;
        return { ...effect, ...(a != null && effect.color && a !== (effect.color.a ?? 1) ? { color: { ...effect.color, a } } : {}), boundVariables: bv };
      },
    },
    loadFontAsync: async () => {},
    createTextStyle: () => {
      const st = {
        id: `style:${seq++}`,
        type: 'TEXT',
        name: '',
        fontName: { family: '', style: '' },
        fontSize: 0,
        lineHeight: { unit: 'AUTO' },
        letterSpacing: { value: 0, unit: 'PIXELS' },
        boundVariables: {},
        setBoundVariable(field, v) {
          if (v == null) {
            delete this.boundVariables[field];
            return;
          }
          this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id };
        },
      };
      textStyles.push(st);
      return st;
    },
    getLocalTextStylesAsync: async () => textStyles.slice(),
    getStyleByIdAsync: async (id) => textStyles.find((s) => s.id === id) ?? null,
    _state: { collections, variables, textStyles },
  };
  globalThis.figma = figma;
  return figma;
}

const findVar = (figma, colName, varName) => {
  const col = figma._state.collections.find((c) => c.name === colName);
  return figma._state.variables.find((v) => v.name === varName && v.variableCollectionId === col?.id);
};

/**
 * §2.12 — 레이어에는 Semantic 역할만 붙는다. 붙은 변수가 Semantic이면 그 별칭이 가리키는 변수 id,
 * 아니면 undefined(Global에 바로 붙었으면 실패하게).
 */
const roleTarget = (figma, id) => {
  const v = figma._state.variables.find((x) => x.id === id);
  if (!v) return undefined;
  const col = figma._state.collections.find((c) => c.id === v.variableCollectionId);
  if (col?.name !== 'Semantic') return undefined;
  const val = Object.values(v.valuesByMode)[0];
  return val && val.type === 'VARIABLE_ALIAS' ? val.id : undefined;
};
const varName = (figma, id) => figma._state.variables.find((x) => x.id === id)?.name;

/* 크기 테스트용 — 크기 변수는 아이콘 · 아바타 레이어만(§2.11 "크기는 아이콘 · 아바타만"). */
const vec = (id = 'vec') => ({ type: 'VECTOR', id, name: 'Vector', fills: [] });
const IMG = { type: 'IMAGE', imageHash: 'h', scaleMode: 'FILL', visible: true };

/* ================= extract.ts ================= */
test('extractFromSelection — 색/타이포/간격/크기/반경 수집 + dedup', () => {
  installFigma();
  const text = {
    type: 'TEXT',
    id: 't1',
    name: 'Label',
    fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, visible: true }],
    fontSize: 24,
    fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PERCENT', value: 150 },
    letterSpacing: { unit: 'PIXELS', value: 2 },
    characters: 'Hi',
  };
  const rect = {
    type: 'RECTANGLE',
    id: 'r1',
    name: 'Rect',
    fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, visible: true }], // 같은 검정 → dedup
    strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 1 }, visible: true }],
    strokeWeight: 2,
    cornerRadius: 4, topLeftRadius: 4, topRightRadius: 4, bottomLeftRadius: 4, bottomRightRadius: 4,
  };
  const frame = {
    type: 'FRAME',
    id: 'f1',
    name: 'Frame',
    fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, visible: true }],
    opacity: 0.5,
    layoutMode: 'VERTICAL',
    itemSpacing: 16,
    paddingLeft: 8,
    paddingRight: 8,
    paddingTop: 0,
    paddingBottom: 0,
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 200,
    height: 100,
    cornerRadius: 8, topLeftRadius: 8, topRightRadius: 8, bottomLeftRadius: 8, bottomRightRadius: 8,
    children: [text, rect],
  };
  // 크기는 아이콘 · 아바타만 — 오토레이아웃 안의 24×24 아이콘
  const icon = {
    type: 'FRAME',
    id: 'ic1',
    name: 'Icon',
    layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 24,
    height: 24,
    children: [vec('ic1-v')],
    parent: frame,
  };
  frame.children.push(icon);

  const { tokens, warnings } = extractFromSelection([frame]);
  const byName = new Map(tokens.map((t) => [t.name, t]));

  assert.equal(warnings.length, 0);
  // 색상
  assert.equal(byName.get('color/ff0000')?.category, 'color');
  assert.equal(byName.get('color/000000')?.category, 'color');
  assert.equal(byName.get('color/0000ff')?.category, 'color');
  // 검정은 한 번만(dedup)
  assert.equal(tokens.filter((t) => t.name === 'color/000000').length, 1);
  // 타이포
  assert.equal(byName.get('font-size/24')?.category, 'fontSize');
  assert.equal(byName.get('font-family/Inter')?.category, 'fontFamily');
  assert.equal(byName.get('line-height/150'), undefined); // %행간은 변수 후보가 아니다(A안 — 텍스트 스타일이 보관)
  assert.equal(byName.get('letter-spacing/2')?.unit, 'px'); // px 정수 자간은 후보
  // 간격/크기/반경
  assert.equal(byName.get('spacing/16')?.category, 'gap');
  assert.equal(byName.get('spacing/8')?.category, 'gap');
  assert.equal(byName.get('size/24')?.category, 'size'); // 아이콘
  assert.equal(byName.get('size/200'), undefined); // 일반 프레임의 크기는 뽑지 않는다
  assert.equal(byName.get('size/100'), undefined);
  assert.equal(byName.get('radius/8')?.category, 'radius');
  assert.equal(byName.get('radius/4')?.category, 'radius');
  // 선 두께(border) — 보이는 선이 있을 때만
  assert.equal(byName.get('stroke-width/2')?.category, 'strokeWidth');
  assert.deepEqual(byName.get('stroke-width/2')?.sources, ['strokeWidth']);
  // 레이어 불투명도(<1)
  assert.equal(byName.get('opacity/50')?.category, 'opacity'); // 0–100(RA-D10)
  assert.equal(byName.get('opacity/50')?.value, 50);
  assert.deepEqual(byName.get('opacity/50')?.sources, ['opacity']);
});

test('extractFromSelection — HUG/FILL 축의 크기는 토큰화하지 않음(Fixed만)', () => {
  installFigma();
  // 가로 FILL(부모 채움), 세로 HUG(콘텐츠 맞춤) — 둘 다 동적 크기라 size 토큰 제외.
  const fillHug = {
    type: 'FRAME',
    id: 'f-fh',
    name: 'FillHug',
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FILL',
    layoutSizingVertical: 'HUG',
    width: 32,
    height: 32,
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    children: [],
  };
  // 가로만 Fixed(24) · 세로 HUG(24) 아이콘 → 그 축의 크기(width)만 토큰화.
  const fixedW = {
    type: 'FRAME',
    id: 'f-fw',
    name: 'FixedW',
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'HUG',
    width: 24,
    height: 24,
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    children: [vec('fw-v')],
  };
  fillHug.children = [vec('fh-v')];

  const { tokens } = extractFromSelection([fillHug, fixedW]);
  const names = new Set(tokens.map((t) => t.name));
  // FILL/HUG 축의 값은 모두 제외
  assert.equal(names.has('size/32'), false); // 가로 FILL · 세로 HUG
  // Fixed 축만 수집
  assert.equal(names.has('size/24'), true); // 가로 FIXED
});

test('extractFromSelection — 자유 배치(오토레이아웃 밖) 프레임의 크기는 제외', () => {
  installFigma();
  // 오토레이아웃이 아닌 프레임은 Hug/Fill이 될 수 없어 layoutSizing*가 항상 'FIXED'다.
  // 화면 프레임·장식 박스가 통째로 토큰이 되지 않도록 맥락으로 걸러야 한다.
  const decor = {
    type: 'FRAME',
    id: 'f-decor',
    name: 'Decoration',
    layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 1440,
    height: 812,
    children: [],
  };
  // 자유 배치 아이콘도 마찬가지
  const freeIcon = {
    type: 'FRAME',
    id: 'f-free-icon',
    name: 'FreeIcon',
    layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 20,
    height: 20,
    children: [vec('free-v')],
  };
  // 부모가 오토레이아웃이면 Fixed는 디자이너의 선택이므로 수집한다.
  const child = {
    type: 'FRAME',
    id: 'f-child',
    name: 'Child',
    layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 48,
    height: 48,
    children: [vec('child-v')], // 아이콘
  };
  const auto = {
    type: 'FRAME',
    id: 'f-auto',
    name: 'Auto',
    layoutMode: 'HORIZONTAL',
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    width: 60, // 정사각형이 아니라 아이콘 틀이 아님(가장 바깥 틀 규칙에 걸리지 않게)
    height: 48,
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    children: [child],
  };
  child.parent = auto;

  const names = new Set(extractFromSelection([decor, freeIcon, auto]).tokens.map((t) => t.name));
  assert.equal(names.has('size/1440'), false); // 자유 배치 — 화면 크기
  assert.equal(names.has('size/812'), false);
  assert.equal(names.has('size/20'), false); // 자유 배치 아이콘
  assert.equal(names.has('size/48'), true); // 오토레이아웃 자식의 Fixed
});

test('extractFromSelection — 소수 크기는 토큰화하지 않음', () => {
  installFigma();
  const node = {
    type: 'FRAME',
    id: 'f-frac',
    name: 'Frac',
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 23.5,
    height: 23.5,
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    children: [vec('frac-v')], // 아이콘
  };
  const whole = { ...node, id: 'f-whole', name: 'Whole', width: 64, height: 64, children: [vec('whole-v')] };

  const names = new Set(extractFromSelection([node, whole]).tokens.map((t) => t.name));
  assert.equal(names.has('size/23_5'), false); // 자유 리사이즈 잔값
  assert.equal(names.has('size/64'), true);
});

test('extractFromSelection — 숨긴 레이어와 인스턴스 내부는 순회하지 않음', () => {
  installFigma();
  const hidden = {
    type: 'FRAME',
    id: 'f-hidden',
    name: 'Hidden',
    visible: false,
    fills: [{ type: 'SOLID', color: { r: 0, g: 1, b: 0 }, visible: true }], // #00ff00 — 나오면 안 됨
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 32,
    height: 32,
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    children: [vec('hidden-v')], // 아이콘이어도 숨기면 제외
  };
  const inner = {
    type: 'FRAME',
    id: 'f-inner',
    name: 'Inner',
    fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 1 }, visible: true }], // #0000ff — 인스턴스 내부라 제외
    cornerRadius: 13,
    layoutMode: 'NONE',
    children: [vec('inner-v')],
  };
  const instance = {
    type: 'INSTANCE',
    id: 'i1',
    name: 'Button',
    fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, visible: true }], // #ff0000 — 인스턴스 자체는 수집
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 40,
    height: 40,
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    children: [inner], // 안쪽이 벡터뿐 — 아이콘 인스턴스
  };

  const { tokens, warnings } = extractFromSelection([hidden, instance]);
  const names = new Set(tokens.map((t) => t.name));
  assert.equal(names.has('color/00ff00'), false); // 숨긴 레이어
  assert.equal(names.has('size/32'), false);
  assert.equal(names.has('color/0000ff'), false); // 인스턴스 내부
  assert.equal(names.has('radius/13'), false);
  assert.equal(names.has('color/ff0000'), true); // 인스턴스 자체 속성은 수집
  assert.equal(names.has('size/40'), true); // 인스턴스 자체 크기(아이콘)
  assert.equal(warnings.length, 0); // 스킵은 조용히 — 안내 문구 없음
});

test('extractFromSelection — count는 값을 쓰는 레이어 수(한 레이어의 중복 사용은 1)', () => {
  installFigma();
  // 한 레이어가 padding 4방향에 모두 16을 써도 1로 센다.
  const mk = (id, gap) => ({
    type: 'FRAME',
    id,
    name: id,
    fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, visible: true }],
    layoutMode: 'VERTICAL',
    itemSpacing: gap,
    paddingLeft: 16,
    paddingRight: 16,
    paddingTop: 16,
    paddingBottom: 16,
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    children: [],
  });
  const a = mk('a', 16);
  const b = mk('b', 8); // 16은 패딩으로만, 8은 이 레이어에서만

  const byName = new Map(extractFromSelection([a, b]).tokens.map((t) => [t.name, t]));
  assert.equal(byName.get('spacing/16').count, 2); // 두 레이어 — 한 레이어의 padding 4회는 1
  assert.equal(byName.get('spacing/8').count, 1); // b에서만
  assert.equal(byName.get('color/ff0000').count, 2); // 같은 색을 쓰는 레이어 2개
});

test('extractFromSelection — 절대 배치 자식의 크기는 제외(오토레이아웃 흐름 밖)', () => {
  installFigma();
  // 부모가 오토레이아웃이어도 layoutPositioning:'ABSOLUTE'면 Hug/Fill을 고를 수 없어 항상 FIXED다.
  const badge = {
    type: 'FRAME',
    id: 'badge',
    name: 'Badge',
    layoutMode: 'NONE',
    layoutPositioning: 'ABSOLUTE',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 16,
    height: 16,
    children: [vec('badge-v')], // 아이콘
  };
  const flow = {
    type: 'FRAME',
    id: 'flow',
    name: 'Flow',
    layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 48,
    height: 48,
    children: [vec('flow-v')], // 아이콘
  };
  const card = {
    type: 'FRAME',
    id: 'card',
    name: 'Card',
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    children: [badge, flow],
  };
  badge.parent = card;
  flow.parent = card;

  const names = new Set(extractFromSelection([card]).tokens.map((t) => t.name));
  assert.equal(names.has('size/16'), false); // 절대 배치 — 오토레이아웃 흐름 밖
  assert.equal(names.has('size/48'), true); // 흐름 안의 Fixed는 그대로
});

test('extractFromSelection — 숨긴 조상 안의 레이어를 직접 선택해도 제외', () => {
  installFigma();
  const inner = {
    type: 'FRAME',
    id: 'inner',
    name: 'Inner',
    fills: [{ type: 'SOLID', color: { r: 0, g: 1, b: 0 }, visible: true }], // #00ff00 — 나오면 안 됨
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 77,
    height: 77,
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    children: [],
  };
  inner.parent = { type: 'GROUP', id: 'hiddenGroup', visible: false, parent: null };

  const { tokens } = extractFromSelection([inner]);
  assert.equal(tokens.length, 0); // 자신은 visible=true지만 조상이 숨김
});

test('bindSelection — 숨긴 조상 안의 선택 루트는 바인딩하지 않음', async () => {
  installFigma();
  await createTokens([{ name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' }], 16);
  const node = {
    type: 'FRAME',
    id: 'n',
    name: 'n',
    fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }],
    layoutMode: 'NONE',
    setBoundVariable() {},
  };
  node.parent = { type: 'GROUP', id: 'g', visible: false, parent: null };

  const res = await bindSelection([node]);
  assert.equal(res.bound, 0);
  assert.ok(res.reasons.hidden >= 1);
  assert.equal(node.fills[0].boundVariables, undefined);
});

test('extractFromSelection — 그리드 오토레이아웃은 gridRowGap/gridColumnGap을 수집', () => {
  installFigma();
  // display:inline-grid; padding:12px 20px; row-gap:12px; column-gap:5px
  // 그리드 모드에서는 itemSpacing/counterAxisSpacing이 아니라 grid*Gap이 실제 간격이다.
  const grid = {
    type: 'FRAME',
    id: 'g1',
    name: 'Grid',
    layoutMode: 'GRID',
    gridRowGap: 12,
    gridColumnGap: 5,
    itemSpacing: 0, // 그리드에서는 무의미 — 읽어도 안 됨
    counterAxisSpacing: 0,
    paddingTop: 12,
    paddingBottom: 12,
    paddingLeft: 20,
    paddingRight: 20,
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    children: [],
  };

  const names = new Set(extractFromSelection([grid]).tokens.map((t) => t.name));
  assert.equal(names.has('spacing/12'), true); // row-gap · 세로 패딩
  assert.equal(names.has('spacing/5'), true); // column-gap
  assert.equal(names.has('spacing/20'), true); // 가로 패딩
});

test('extractFromSelection — 그라디언트 채움은 토큰에 포함하지 않음(뽑은 게 있으면 조용히)', () => {
  installFigma();
  const node = {
    type: 'RECTANGLE',
    id: 'g1',
    name: 'Grad',
    fills: [
      { type: 'GRADIENT_LINEAR', visible: true },
      { type: 'SOLID', color: { r: 0, g: 0, b: 0 }, visible: true },
    ],
  };
  const { tokens, warnings } = extractFromSelection([node]);
  assert.equal(tokens.filter((t) => t.category === 'color').length, 1); // 그라디언트는 빠지고 솔리드만
  assert.equal(warnings.length, 0); // 성공한 추출에 스킵 경고를 얹지 않는다(114393d)
});

test('extractFromSelection — 빈손이면 지나친 이유를 말한다', () => {
  installFigma();
  // 그라디언트뿐이라 뽑을 게 없다. 여기서까지 조용하면 버튼이 고장 난 것처럼 보인다.
  const node = {
    type: 'RECTANGLE',
    id: 'g1',
    name: 'Grad',
    fills: [{ type: 'GRADIENT_LINEAR', visible: true }],
  };
  const { tokens, warnings } = extractFromSelection([node]);
  assert.equal(tokens.length, 0);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /gradient/);
});

test('extractFromSelection — 인스턴스 내부만 있으면 그 이유를 말한다', () => {
  installFigma();
  const node = {
    type: 'INSTANCE',
    id: 'i1',
    name: 'Card',
    children: [{ type: 'RECTANGLE', id: 'i1c', name: 'inner', fills: [] }],
  };
  const { tokens, warnings } = extractFromSelection([node]);
  assert.equal(tokens.length, 0);
  assert.match(warnings.join(' '), /inside instances/);
});

/* ================= variables.ts ================= */
test('createTokens — Global 리터럴 + scopes/hidden + px 환산 (Semantic 거울 없음)', async () => {
  const figma = installFigma();
  const summary = await createTokens(
    [
      { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
      { name: 'line-height/150', category: 'lineHeight', sources: ['lineHeight'], value: 150, unit: 'percent' },
      { name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 },
    ],
    16,
  );

  // 토큰당 Global 1개(거울 없음). 색1 + 라인하이트1 + 간격1 = created 3
  // conversions: base(16px) 환산 대상은 비-px인 lineHeight(150%)뿐
  const { globalOf, skippedManualNames, finalName, ...counts } = summary;
  assert.equal(finalName.size, 0, '쓰임 없는 토큰은 최종 이름을 정하지 않는다(12.11)');
  assert.deepEqual(counts, {
    created: 3,
    changedCount: 0,
    updated: 0,
    globals: 3,
    semantics: 0,
    conversions: [{ name: 'line-height/150', from: '150%', to: 24 }],
    skippedManual: 0,
  });
  assert.equal(skippedManualNames.size, 0);
  assert.equal(globalOf.size, 3); // 토큰 이름 → 만든 Global id(§2.13 13.6)

  // Global 색: 리터럴 + scope + hidden
  const gColor = findVar(figma, 'Global', 'color/0066ff');
  assert.equal(gColor.hiddenFromPublishing, true);
  assert.deepEqual(gColor.scopes, ['ALL_FILLS']);
  assert.equal(rgbToHex(gColor.valuesByMode['mode:Global']), '#0066ff');

  // Semantic 거울은 만들지 않는다 — 역할 별칭만 createSemanticAliases가 만든다.
  assert.equal(findVar(figma, 'Semantic', 'color/0066ff'), undefined);

  // #16: 비-px lineHeight는 px FLOAT 단일(value=24=16*150/100) + 원본 단위는 description
  const gLh = findVar(figma, 'Global', 'line-height/150');
  assert.equal(gLh.resolvedType, 'FLOAT');
  assert.equal(gLh.valuesByMode['mode:Global'], 24);
  assert.equal(gLh.description, '150%');
  assert.deepEqual(gLh.scopes, ['LINE_HEIGHT']); // FLOAT라 스코프 유지
  assert.equal(findVar(figma, 'Semantic', 'line-height/150'), undefined); // 거울 없음
  // 스냅샷(-px) 변수는 생성하지 않음
  assert.equal(findVar(figma, 'Global', 'line-height/150-percent-px'), undefined);
});

test('createTokens(#16) — letterSpacing(em)도 px FLOAT + description', async () => {
  const figma = installFigma();
  await createTokens(
    [{ name: 'letter-spacing/0_02', category: 'letterSpacing', sources: ['letterSpacing'], value: 0.02, unit: 'em' }],
    16,
  );
  const g = findVar(figma, 'Global', 'letter-spacing/0_02');
  assert.equal(g.resolvedType, 'FLOAT');
  assert.equal(g.valuesByMode['mode:Global'], 0.32); // 0.02*16
  assert.equal(g.description, '0.02em');
});

test('createTokens — 재실행 멱등(upsert): 두 번째는 모두 updated', async () => {
  const figma = installFigma();
  const tokens = [
    { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
    { name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 },
  ];
  const first = await createTokens(tokens, 16);
  const beforeCount = figma._state.variables.length;
  const second = await createTokens(tokens, 16);
  const afterCount = figma._state.variables.length;

  assert.equal(first.created, 2);
  assert.deepEqual(
    { created: second.created, updated: second.updated },
    { created: 0, updated: 2 },
  );
  assert.equal(beforeCount, afterCount); // 변수 개수 불변 → 중복 생성 없음
});

test('createSemanticAliases — Global 참조 별칭 생성 + 누락 보고 + 멱등', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/neutral/50', category: 'color', sources: ['fill'], value: '#fafafa' },
      { name: 'color/neutral/900', category: 'color', sources: ['fill'], value: '#1a1a1a' },
    ],
    16,
  );

  const map = {
    surface: 'color/neutral/50',
    text: 'color/neutral/900',
    'border/oops': 'color/neutral/999', // 없는 Global → 누락
  };
  const s1 = await createSemanticAliases(map);
  assert.equal(s1.aliased, 2);
  assert.equal(s1.created, 2);
  assert.deepEqual(s1.missing, ['color/neutral/999']);

  // Semantic 'surface'가 Global neutral/50을 별칭
  const gNeutral50 = findVar(figma, 'Global', 'color/neutral/50');
  const surface = findVar(figma, 'Semantic', 'surface');
  assert.equal(surface.valuesByMode['mode:Semantic'].type, 'VARIABLE_ALIAS');
  assert.equal(surface.valuesByMode['mode:Semantic'].id, gNeutral50.id);
  // 역할 기반 스코프: surface(background)→프레임·도형 채움, text→TEXT_FILL (원시 ALL_FILLS 상속 아님)
  assert.deepEqual(surface.scopes, ['FRAME_FILL', 'SHAPE_FILL']);
  assert.deepEqual(findVar(figma, 'Semantic', 'text').scopes, ['TEXT_FILL']);

  // 재실행 → 모두 updated, 변수 개수 불변
  const before = figma._state.variables.length;
  const s2 = await createSemanticAliases(map);
  assert.deepEqual({ created: s2.created, updated: s2.updated, aliased: s2.aliased }, { created: 0, updated: 2, aliased: 2 });
  assert.equal(figma._state.variables.length, before);
});

test('createSemanticAliases — Global 컬렉션 없으면 전부 누락', async () => {
  installFigma();
  const s = await createSemanticAliases({ surface: 'color/neutral/50' });
  assert.equal(s.aliased, 0);
  assert.deepEqual(s.missing, ['color/neutral/50']);
});

/* ================= bind.ts ================= */
test('bindSelection — 색/크기 바인딩, 미매칭 skip, 오토레이아웃 아님 플래그', async () => {
  const figma = installFigma();
  // Semantic 토큰 시드(별칭→Global 리터럴): 색 #0066ff, 크기 24(아이콘)
  await createTokens(
    [
      { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
      { name: 'size/24', category: 'size', sources: ['size'], value: 24 },
    ],
    16,
  );

  const node = {
    type: 'FRAME',
    id: 'box',
    name: 'box',
    fills: [
      { type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }, // #0066ff → 매칭
      { type: 'SOLID', color: { r: 0, g: 1, b: 0 } }, // 미매칭 → skip
    ],
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'HUG',
    width: 24,
    height: 24,
    children: [vec()], // 아이콘 — 크기는 아이콘 · 아바타만
    layoutMode: 'NONE',
    parent: { type: 'FRAME', layoutMode: 'VERTICAL' }, // 부모가 오토레이아웃 → Fixed는 디자이너의 선택
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  };

  const res = await bindSelection([node]);

  assert.equal(res.bound, 2); // 색 1 + width 1
  assert.equal(res.skipped, 1); // 미매칭 색 1
  assert.ok(res.reasons['no-autolayout'] >= 1); // 오토레이아웃 밖 여백·간격은 사유로만 남는다(flags 안내는 PR 4에서 지움)
  // 첫 채움에 변수 바인딩됨
  assert.equal(node.fills[0].boundVariables.color.type, 'VARIABLE_ALIAS');
  // width가 Semantic size 변수로 바인딩됨
  const sSize = findVar(figma, 'Global', 'size/24');
  assert.equal(roleTarget(figma, node._bound.width), sSize.id);
});

test('bindSelection — 이미 바인딩된 자리는 2회차 미리보기에 후보로 오르지 않음', async () => {
  installFigma();
  await createTokens(
    [
      { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
      { name: 'size/24', category: 'size', sources: ['size'], value: 24 },
    ],
    16,
  );
  const node = {
    type: 'FRAME',
    id: 'box',
    name: 'box',
    fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }],
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'HUG',
    width: 24,
    height: 24,
    children: [vec()], // 아이콘
    layoutMode: 'NONE',
    parent: { type: 'FRAME', layoutMode: 'VERTICAL' },
    boundVariables: {},
    setBoundVariable(field, v) {
      this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; // 실제 Figma와 같은 기록
    },
  };

  const first = await bindSelection([node]);
  assert.equal(first.bound, 2); // 색 1 + width 1

  // 바인딩 뒤에도 fills[0].color·width는 resolved 값 그대로다 — 값만 보면 다시 매칭된다.
  const second = await bindSelection([node], false);
  assert.equal(second.bound, 0);
  assert.equal(second.candidates.length, 0);
  assert.equal(second.reasons['already-bound'], 2); // 색 1 + width 1
  assert.equal(second.skipped, 0); // 실패가 아니므로 스킵 수는 늘지 않는다
  assert.ok(second.skips.some((s) => s.reason === 'already-bound')); // 칩에서 레이어로 이동 가능
});

/** 디자이너가 만든 Semantic 역할(Global 별칭) — 이미 붙은 역할은 바꾸지 않는다(§2.11 · §2.12 12.8). */
function designerRole(figma, name, global) {
  const col = figma._state.collections.find((c) => c.name === 'Semantic') ?? figma.variables.createVariableCollection('Semantic');
  const v = figma.variables.createVariable(name, col, global.resolvedType);
  v.scopes = ['ALL_SCOPES'];
  v.setValueForMode(col.defaultModeId, { type: 'VARIABLE_ALIAS', id: global.id });
  return v;
}

test('bindSelection — 이미 붙은 Semantic 역할은 같은 값의 상위 tier 변수로 덮어쓰지 않음', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' }], 16);
  const sColor = designerRole(figma, 'color/brand', findVar(figma, 'Global', 'color/0066ff'));
  // 같은 값의 Component tier 변수(매칭 우선순위가 더 높다) — 사용자가 고른 Semantic 바인딩을
  // 말없이 갈아치우면 안 된다.
  const comp = figma.variables.createVariableCollection('Component');
  const cv = figma.variables.createVariable('button/bg', comp, 'COLOR');
  cv.scopes = ['ALL_SCOPES'];
  cv.setValueForMode(comp.defaultModeId, { r: 0, g: 0.4, b: 1 });

  const node = {
    type: 'FRAME',
    id: 'box',
    name: 'box',
    fills: [
      {
        type: 'SOLID',
        color: { r: 0, g: 0.4, b: 1 },
        boundVariables: { color: { type: 'VARIABLE_ALIAS', id: sColor.id } },
      },
    ],
    layoutMode: 'NONE',
    setBoundVariable() {},
  };

  const res = await bindSelection([node]);
  assert.equal(res.bound, 0);
  assert.equal(node.fills[0].boundVariables.color.id, sColor.id); // 그대로 유지
  assert.equal(res.reasons['already-bound'], 1);
});

test('bindSelection — 플러그인 Global이 붙은 칠하기는 유료에서 바꾼다(S-3a — 12.8 결정 B를 뒤집음) — 같은 값의 사용자 변수가 먼저 뽑혀도 그 Global을 가리키는 Semantic(ia-v4 §2.9a)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' }], 16);
  const g = findVar(figma, 'Global', 'color/0066ff');
  const comp = figma.variables.createVariableCollection('Component');
  const cv = figma.variables.createVariable('button/bg', comp, 'COLOR');
  cv.scopes = ['ALL_SCOPES'];
  cv.setValueForMode(comp.defaultModeId, { r: 0, g: 0.4, b: 1 });
  const node = {
    type: 'FRAME', id: 'box', name: 'box', layoutMode: 'NONE', setBoundVariable() {},
    fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: g.id } } }],
  };
  const dry = await bindSelection([node], false);
  assert.equal(dry.candidates.length, 1);
  assert.equal(dry.candidates[0].fromId, g.id);
  assert.equal(dry.candidates[0].newRole.globalId, g.id, '사용자 변수(button/bg)가 아니라 붙어 있던 Global — 다크 모드 값 보존');
  assert.ok(!dry.reasons['already-bound']);
  const res = await bindSelection([node]);
  assert.equal(res.bound, 1);
  assert.equal(res.swapped, 1);
  const role = figma._state.variables.find((v) => v.id === node.fills[0].boundVariables.color.id);
  assert.equal(Object.values(role.valuesByMode)[0].id, g.id);
});

test('bindSelection — 노드 레벨 fills 바인딩만 있어도 이미 바인딩으로 보호', async () => {
  // paint.boundVariables.color는 비어 있고 node.boundVariables.fills[i]만 있는 경우
  // (테마 적용·외부 도구가 남기는 형태). paint만 보면 열린 자리로 오인해 덮어쓴다.
  const figma = installFigma();
  await createTokens([{ name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' }], 16);
  const sColor = designerRole(figma, 'color/brand', findVar(figma, 'Global', 'color/0066ff'));
  const comp = figma.variables.createVariableCollection('Component');
  const cv = figma.variables.createVariable('button/bg', comp, 'COLOR');
  cv.scopes = ['ALL_SCOPES'];
  cv.setValueForMode(comp.defaultModeId, { r: 0, g: 0.4, b: 1 });

  const node = {
    type: 'FRAME',
    id: 'box',
    name: 'box',
    fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }], // paint 쪽 boundVariables 없음
    boundVariables: { fills: [{ type: 'VARIABLE_ALIAS', id: sColor.id }] },
    layoutMode: 'NONE',
    setBoundVariable() {},
  };

  const res = await bindSelection([node]);
  assert.equal(res.bound, 0);
  assert.equal(res.reasons['already-bound'], 1);
  assert.equal(node.boundVariables.fills[0].id, sColor.id); // 노드 레벨 유지
  assert.equal(node.fills[0].boundVariables, undefined); // paint는 여전히 비어 있음(덮어쓰지 않음)
});

test('bindSelection — 텍스트 일부 구간에만 변수가 붙어 있으면 속성 전체를 건너뜀(빈 구간을 채우지 않음)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'font-size/16', category: 'fontSize', sources: ['fontSize'], value: 16 }], 16);
  const sizeVar = findVar(figma, 'Global', 'font-size/16');

  // 원래 "Hi"(0..2)만 바인딩된 뒤 글자를 "Hi!!!"로 늘린 상태 — 꼬리 2..5는 비어 있다.
  const ranges = new Map(); // field → [{start,end,id}]
  ranges.set('fontSize', [{ start: 0, end: 2, id: sizeVar.id }]);

  const node = {
    type: 'TEXT',
    id: 't',
    name: 't',
    characters: 'Hi!!!',
    fontSize: 16,
    fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'AUTO' },
    letterSpacing: { unit: 'PIXELS', value: 0 },
    fills: [],
    boundVariables: { fontSize: [{ type: 'VARIABLE_ALIAS', id: sizeVar.id }] }, // 비어 있지 않음(구 버그 트리거)
    getRangeBoundVariable(start, end, field) {
      const list = ranges.get(field) ?? [];
      const hits = list.filter((r) => r.start < end && r.end > start);
      if (!hits.length) return null;
      const cover = hits.length === 1 && hits[0].start <= start && hits[0].end >= end;
      if (!cover) return figma.mixed;
      // 구간 안 단일 변수
      const id = hits[0].id;
      if (hits.some((h) => h.id !== id)) return figma.mixed;
      return { type: 'VARIABLE_ALIAS', id };
    },
    setRangeBoundVariable(start, end, field, v) {
      const list = ranges.get(field) ?? [];
      list.push({ start, end, id: v.id });
      ranges.set(field, list);
      this.boundVariables[field] = list.map((r) => ({ type: 'VARIABLE_ALIAS', id: r.id }));
    },
  };

  const res = await bindSelection([node]);
  assert.equal(res.bound, 0);
  assert.equal(res.reasons['already-bound'], 1); // IA v3 §2.11 — 일부 구간 연결 = 이미 연결됨
  // 기존 0..2는 그대로, 꼬리 2..5도 채우지 않는다
  assert.deepEqual(ranges.get('fontSize').map((r) => [r.start, r.end, r.id]), [[0, 2, sizeVar.id]]);

  // 미리보기에도 후보로 오르지 않는다. boundVariables 배열이 비어 있어도 전 구간 조회가 mixed면 같다.
  node.boundVariables = {};
  const dry = await bindSelection([node], false);
  assert.equal(dry.candidates.length, 0);
  assert.equal(dry.reasons['already-bound'], 1);
});

test('bindSelection — "같은 값"만: 소수 둘째 자리까지 같으면 연결, 가까운 값에는 붙이지 않음', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'size/8', category: 'size', sources: ['size'], value: 8 },
      { name: 'size/12', category: 'size', sources: ['size'], value: 12 },
    ],
    16,
  );
  const node = {
    type: 'FRAME',
    id: 'n',
    name: 'n',
    fills: [],
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'HUG',
    width: 11, // 12와 1 차이 — 허용오차가 없으므로 붙이지 않는다(레이어 값을 바꾸지 않는다)
    height: 11,
    children: [vec()], // 아이콘 — 크기는 아이콘 · 아바타만
    layoutMode: 'NONE',
    parent: { type: 'FRAME', layoutMode: 'VERTICAL' },
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  };
  const r1 = await bindSelection([node]);
  assert.equal(node._bound, undefined);
  assert.equal(r1.reasons['no-match'], 1);

  // 11.996 → 소수 2자리 반올림 12.00 = 12 → 같은 값
  node.width = 11.996;
  node.height = 11.996; // 정사각형 유지
  await bindSelection([node]);
  const s12 = findVar(figma, 'Global', 'size/12');
  assert.equal(roleTarget(figma, node._bound.width), s12.id);

  // 12.01은 화면에 보이는 값이 달라 같은 값이 아니다
  const n2 = { ...node, id: 'n2', width: 12.01, height: 12.01, _bound: undefined };
  await bindSelection([n2]);
  assert.equal(n2._bound, undefined);
});

test('bindSelection — HUG/FILL 사유는 두 축 모두 집계', async () => {
  installFigma();
  await createTokens([{ name: 'size/32', category: 'size', sources: ['size'], value: 32 }], 16);
  // 가로 FILL · 세로 HUG — 두 축 모두 건너뛰었으니 사유도 2건이어야 한다.
  const node = {
    type: 'FRAME',
    id: 'n',
    name: 'n',
    fills: [],
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FILL',
    layoutSizingVertical: 'HUG',
    width: 32,
    height: 32,
    children: [vec()], // 아이콘
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    setBoundVariable() {},
  };

  const res = await bindSelection([node]);
  assert.equal(res.reasons['hug-fill'], 2); // 세로 축 사유가 빠지지 않는다
  assert.equal(res.bound, 0);
});

test('bindSelection — 소수 크기는 근처 정수 토큰에 스냅하지 않음(정확 일치만)', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'size/24', category: 'size', sources: ['size'], value: 24 },
      { name: 'size/40', category: 'size', sources: ['size'], value: 40 },
    ],
    16,
  );
  const mk = (id, w) => ({
    type: 'FRAME',
    id,
    name: id,
    fills: [],
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'HUG',
    width: w,
    height: w,
    children: [vec(`${id}-v`)], // 아이콘
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  });

  // 23.5는 허용오차(1) 안에 size/24가 있지만, extract가 소수 size를 토큰으로 만들지 않으므로
  // 바인딩도 스냅하지 않는다 — 그러지 않으면 추출이 거부한 값을 바인딩이 되살리며 폭까지 바꾼다.
  const frac = mk('frac', 23.5);
  const res = await bindSelection([frac]);
  assert.equal(frac._bound, undefined);
  assert.equal(res.reasons['size-fraction'], 1); // 사유가 '매칭 없음'에 섞이지 않고 따로 집계된다

  // 정수 크기는 기존대로 허용오차 스냅이 동작한다.
  const near = mk('near', 39.5);
  await bindSelection([near]);
  assert.equal(near._bound, undefined); // 39.5도 소수 → 스냅 안 함
  const exact = mk('exact', 24);
  await bindSelection([exact]);
  assert.equal(roleTarget(figma, exact._bound.width), findVar(figma, 'Global', 'size/24').id);
});

test('bindSelection — 소수 크기라도 같은 값의 토큰이 있으면 바인딩', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'size/23_5', category: 'size', sources: ['size'], value: 23.5 }], 16);
  const node = {
    type: 'FRAME',
    id: 'n',
    name: 'n',
    fills: [],
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'HUG',
    width: 23.5,
    height: 23.5,
    children: [vec()], // 아이콘
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  };

  await bindSelection([node]);
  assert.equal(roleTarget(figma, node._bound.width), findVar(figma, 'Global', 'size/23_5').id);
});

test('bindSelection — dry-run은 사유별 건너뛴 레이어를 노드×사유로 수집', async () => {
  installFigma();
  await createTokens([{ name: 'size/24', category: 'size', sources: ['size'], value: 24 }], 16);
  // 오토레이아웃 프레임 — padding 4방향이 모두 매칭 실패(GAP 변수 없음)지만 레이어는 1개다.
  const pad = {
    type: 'FRAME',
    id: 'pad',
    name: 'Padded',
    fills: [],
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    width: 24,
    height: 24,
    children: [vec('pad-v')], // 아이콘 — 크기 사유는 아이콘 · 아바타에서만
    itemSpacing: 7,
    paddingLeft: 7,
    paddingRight: 7,
    paddingTop: 7,
    paddingBottom: 7,
    setBoundVariable() {},
  };
  const free = {
    type: 'FRAME',
    id: 'free',
    name: 'Free',
    fills: [],
    layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 24,
    height: 24,
    children: [vec('free-v')], // 아이콘
    setBoundVariable() {},
  };
  // 아이콘 · 아바타가 아닌 카드 — 크기 사유를 내지 않는다
  const card = {
    type: 'FRAME',
    id: 'card',
    name: 'Card',
    fills: [],
    layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 356,
    height: 467,
    setBoundVariable() {},
  };

  const dry = await bindSelection([pad, free, card], false);

  const byReason = (r) => dry.skips.filter((s) => s.reason === r);
  // padding 5건이 모두 no-match지만 레이어는 1개 — 노드×사유로 중복 제거된다.
  assert.equal(byReason('no-match').length, 1);
  assert.equal(byReason('no-match')[0].nodeId, 'pad');
  assert.equal(byReason('no-match')[0].name, 'Padded');
  assert.ok(dry.reasons['no-match'] >= 5); // 건수는 속성 단위 그대로
  // 자유 배치·HUG/FILL도 각각 레이어와 함께 잡힌다(카드는 크기를 찾지 않으니 없다).
  assert.deepEqual(byReason('size-free-layout').map((s) => s.nodeId), ['free']);
  assert.deepEqual(byReason('hug-fill').map((s) => s.nodeId), ['pad']);
  assert.equal(byReason('hug-fill')[0].field, 'width'); // 첫 축의 필드가 남는다

  // 실제 적용(apply=true)에서도 사유 목록을 모은다(결과 트리의 사유 칩).
  const real = await bindSelection([pad, free], true);
  assert.ok(Array.isArray(real.skips)); // 적용 모드도 사유 목록을 싣는다(결과 트리의 사유 칩)
});

test('bindSelection — 스킵 목록·미리보기 트리는 고른 레이어 수가 아니라 상한에 묶인다', async () => {
  installFigma();
  await createTokens([{ name: 'size/24', category: 'size', sources: ['size'], value: 24 }], 16);
  // 매칭되는 레이어 1개 + 매칭 안 되는 자유배치 아이콘 500개(크기 사유는 아이콘 · 아바타에서만 난다).
  const hit = {
    type: 'FRAME', id: 'hit', name: 'Hit', fills: [], layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', width: 24, height: 24, children: [vec('hit-v')],
    setBoundVariable() {},
  };
  const misses = Array.from({ length: 500 }, (_, i) => ({
    type: 'FRAME', id: `m${i}`, name: `Miss ${i}`, fills: [], layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', width: 20, height: 20, children: [vec(`m${i}-v`)],
    setBoundVariable() {},
  }));

  const dry = await bindSelection([hit, ...misses], false);

  assert.ok(Object.values(dry.skipLayers).reduce((a, b) => a + b, 0) >= 500); // 실제 스킵 수(노드×사유)는 상한 전 그대로 보고
  assert.equal(dry.skips.length, 200); // 실어 보내는 목록은 상한까지
  assert.ok(dry.reasons['size-free-layout'] >= 500); // 사유 집계는 상한과 무관 — 칩 숫자는 진짜 수
  assert.ok(dry.skipLayers['size-free-layout'] >= 500 && dry.skipLayers['size-free-layout'] > dry.skips.length, '사유별 레이어 수는 상한 전 — 건너뛴 곳 목록의 "레이어 {n}개"(ia-v4 §4.2)');
  // 트리도 상한을 따른다 — 501개 레이어를 골랐어도 행은 상한(+후보)만큼만.
  assert.ok(dry.nodes.length <= 201);
  assert.ok(dry.nodes.some((n) => n.id === 'hit')); // 후보는 잘려 나가지 않는다
});

test('bindSelection — 스킵 상한을 사유별로 나눠 드문 사유도 레이어 목록을 지킨다', async () => {
  installFigma();
  await createTokens([
    { name: 'size/24', category: 'size', sources: ['size'], value: 24 },
    { name: 'spacing/12', category: 'gap', sources: ['gap'], value: 12 },
  ], 16);
  // 사유가 노드별로 갈려야 이 테스트가 뜻이 있다 — 한 노드가 두 사유를 다 내면 순회만으로
  // 자연히 섞여서, 앞에서 자르든 나눠 담든 결과가 같다.
  // 흔한 사유(매칭 없음) 400개가 먼저 순회되고, 드문 사유(HUG/FILL) 10개가 뒤에 온다.
  const common = Array.from({ length: 400 }, (_, i) => ({
    type: 'FRAME', id: `c${i}`, name: `NoMatch ${i}`, fills: [], layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', width: 24, height: 24, children: [vec(`c${i}-v`)],
    itemSpacing: 13, // 토큰 없는 간격 → no-match (아이콘 크기 24는 붙으므로 크기 사유는 안 난다)
    setBoundVariable() {},
  }));
  const rare = Array.from({ length: 10 }, (_, i) => ({
    type: 'FRAME', id: `r${i}`, name: `Hug ${i}`, fills: [], layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', width: 24, height: 24, children: [vec(`r${i}-v`)],
    itemSpacing: 12, // 토큰 있는 간격 → 붙는다. 남는 사유는 HUG/FILL뿐.
    setBoundVariable() {},
  }));

  const dry = await bindSelection([...common, ...rare], false);

  assert.equal(dry.skips.length, 200); // 상한은 그대로
  const reasonsInList = new Set(dry.skips.map((s) => s.reason));
  const reasonsCounted = Object.keys(dry.reasons).filter((k) => dry.reasons[k] > 0);
  // 사유가 하나뿐이면 이 테스트는 아무것도 안 지킨다 — 갈라지는지부터 확인한다.
  assert.ok(reasonsCounted.length >= 2, `사유가 ${reasonsCounted.length}종뿐이라 상한 분배를 검증할 수 없다`);
  // 집계에 잡힌 사유는 전부 목록에도 한 건 이상 남아야 한다 — 그래야 칩이 살아 있다.
  for (const r of reasonsCounted) assert.ok(reasonsInList.has(r), `사유 '${r}'의 레이어 목록이 비었다`);
});

test('bindSelection — 그리드 오토레이아웃의 row/column gap 바인딩', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'spacing/12', category: 'gap', sources: ['gap'], value: 12 },
      { name: 'spacing/5', category: 'gap', sources: ['gap'], value: 5 },
    ],
    16,
  );
  const grid = {
    type: 'FRAME',
    id: 'g',
    name: 'g',
    fills: [],
    layoutMode: 'GRID',
    gridRowGap: 12,
    gridColumnGap: 5,
    paddingTop: 12,
    paddingBottom: 12,
    paddingLeft: 0,
    paddingRight: 0,
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  };

  await bindSelection([grid]);
  const s12 = findVar(figma, 'Global', 'spacing/12');
  const s5 = findVar(figma, 'Global', 'spacing/5');
  assert.equal(roleTarget(figma, grid._bound.gridRowGap), s12.id);
  assert.equal(roleTarget(figma, grid._bound.gridColumnGap), s5.id);
  assert.equal(roleTarget(figma, grid._bound.paddingTop), s12.id); // 패딩은 모드와 무관하게 그대로
  assert.equal(grid._bound.itemSpacing, undefined); // 그리드에서는 시도하지 않음
});

test('bindSelection — 자유 배치 크기 제외 · 숨김/인스턴스 내부 미순회(extract.ts와 동일 기준)', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
      { name: 'size/24', category: 'size', sources: ['size'], value: 24 },
    ],
    16,
  );
  const blue = () => ({ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }); // #0066ff → 매칭

  // 1) 자유 배치(오토레이아웃 밖) — layoutSizing*는 항상 FIXED지만 크기는 대상 아님. 색은 그대로 바인딩.
  const free = {
    type: 'FRAME',
    id: 'free',
    name: 'free',
    fills: [blue()],
    layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'FIXED',
    width: 24,
    height: 24,
    children: [vec('free-v')], // 아이콘이어도 자유 배치면 크기 제외
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  };
  const r1 = await bindSelection([free]);
  assert.equal(r1.bound, 1); // 색 1건뿐
  assert.equal(free._bound, undefined); // width/height 미바인딩
  assert.ok(r1.reasons['size-free-layout'] >= 1);

  // 2) 숨긴 레이어 — 자신과 하위 모두 제외
  const hiddenChild = { type: 'FRAME', id: 'hc', name: 'hc', fills: [blue()], layoutMode: 'NONE', setBoundVariable() {} };
  const hidden = {
    type: 'FRAME',
    id: 'h',
    name: 'h',
    visible: false,
    fills: [blue()],
    layoutMode: 'NONE',
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    children: [hiddenChild],
    setBoundVariable() {},
  };
  const r2 = await bindSelection([hidden]);
  assert.equal(r2.bound, 0);
  assert.ok(r2.reasons.hidden >= 1);
  assert.equal(hiddenChild.fills[0].boundVariables, undefined);

  // 3) 인스턴스 — 자체 속성만 바인딩하고 내부는 건드리지 않음(오버라이드 방지)
  const inner = { type: 'FRAME', id: 'in', name: 'in', fills: [blue()], layoutMode: 'NONE', children: [vec('in-v')], setBoundVariable() {} };
  const inst = {
    type: 'INSTANCE',
    id: 'i',
    name: 'i',
    fills: [blue()],
    layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'HUG',
    width: 24,
    height: 24, // 안쪽이 벡터뿐 — 아이콘 인스턴스
    itemSpacing: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    children: [inner],
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  };
  const r3 = await bindSelection([inst]);
  const s24 = findVar(figma, 'Global', 'size/24');
  assert.equal(roleTarget(figma, inst._bound.width), s24.id); // 인스턴스 자체 크기는 바인딩
  assert.equal(inner.fills[0].boundVariables, undefined); // 내부는 미순회
  assert.ok(r3.reasons['instance-children'] >= 1);
});

test('bindSelection — 여백(padding/gap)은 GAP 변수에만 — size/line-height/letter-spacing 오매칭 방지', async () => {
  const figma = installFigma();
  // 값이 모두 24로 같은 네 변수: 간격(GAP)·크기(WIDTH_HEIGHT)·행간(LINE_HEIGHT)·자간(LETTER_SPACING)
  await createTokens(
    [
      { name: 'spacing/24', category: 'gap', sources: ['gap'], value: 24 },
      { name: 'size/24', category: 'size', sources: ['size'], value: 24 },
      { name: 'line-height/lg', category: 'lineHeight', sources: ['lineHeight'], value: 24, unit: 'px' },
      { name: 'letter-spacing/wide', category: 'letterSpacing', sources: ['letterSpacing'], value: 24, unit: 'px' },
    ],
    16,
  );
  const node = {
    type: 'FRAME',
    id: 'al',
    name: 'al',
    fills: [],
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    layoutMode: 'HORIZONTAL',
    itemSpacing: 24,
    paddingLeft: 24,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  };

  const res = await bindSelection([node]);

  const gap = findVar(figma, 'Global', 'spacing/24');
  // itemSpacing·paddingLeft는 GAP 변수로만 연결(크기/행간/자간으로 새지 않음)
  assert.equal(roleTarget(figma, node._bound.itemSpacing), gap.id);
  assert.equal(roleTarget(figma, node._bound.paddingLeft), gap.id);
  assert.equal(res.bound, 2); // itemSpacing + paddingLeft (0짜리 padding 3개는 만들 수 없는 값 — 세지 않는다, §4.1 k ①)
  assert.equal(res.reasons['no-match'] ?? 0, 0);
});

test('bindSelection — 선 두께(strokeWeight)는 STROKE_FLOAT 변수에 바인딩(여백 변수로 안 샘)', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'stroke-width/2', category: 'strokeWidth', sources: ['strokeWidth'], value: 2 },
      { name: 'spacing/2', category: 'gap', sources: ['gap'], value: 2 }, // 같은 값 2 — 오매칭 유혹
    ],
    16,
  );
  const node = {
    type: 'FRAME',
    id: 'bordered',
    name: 'bordered',
    fills: [],
    strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, visible: true }],
    strokeWeight: 2,
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    layoutMode: 'NONE',
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  };

  const res = await bindSelection([node]);

  const sw = findVar(figma, 'Global', 'stroke-width/2');
  assert.equal(roleTarget(figma, node._bound.strokeWeight), sw.id); // STROKE_FLOAT 변수로 연결
  assert.equal(res.bound, 1);
});

// S-2(ia-v4 §2.9 S2-P3 · SC-D31 ⑧)로 기대가 바뀜: 플러그인 Global은 용도가 달라도 같은 변수다 — 용도가 맞는 후보가 없으면 붙이고 용도를 더한다
// (전에는 "stroke 전용 색은 fill에 안 붙음"). 사용자 변수는 여전히 용도가 맞을 때만이다(아래 B.33 ②).
test('bindSelection — 색상의 용도: 용도가 맞는 변수가 먼저, 플러그인 Global은 용도만 다르면 붙이고 용도를 더함(S2-P3)', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/aa0000', category: 'color', sources: ['fill'], value: '#aa0000' }, // ALL_FILLS
      { name: 'color/0000aa', category: 'color', sources: ['stroke'], value: '#0000aa' }, // STROKE_COLOR
    ],
    16,
  );
  const node = {
    type: 'FRAME',
    id: 'c',
    name: 'c',
    fills: [
      { type: 'SOLID', color: { r: 0.6667, g: 0, b: 0 } }, // #aa0000 → fill 변수
      { type: 'SOLID', color: { r: 0, g: 0, b: 0.6667 } }, // #0000aa = stroke 전용 색 → fill엔 안 붙어야
    ],
    strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0.6667 }, visible: true }], // #0000aa → stroke 변수
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    layoutMode: 'NONE',
  };

  const res = await bindSelection([node]);

  const fillVar = findVar(figma, 'Global', 'color/aa0000');
  const strokeVar = findVar(figma, 'Global', 'color/0000aa');
  assert.equal(roleTarget(figma, node.fills[0].boundVariables.color.id), fillVar.id); // fill 매칭
  assert.equal(roleTarget(figma, node.fills[1].boundVariables.color.id), strokeVar.id); // 용도 예외 — 같은 값 플러그인 Global에(새 Semantic으로 감쌈)
  assert.deepEqual([...strokeVar.scopes].sort(), ['ALL_FILLS', 'STROKE_COLOR']); // 연결하며 용도를 더함
  assert.deepEqual([...fillVar.scopes], ['ALL_FILLS']); // 용도가 맞는 쪽은 그대로
  assert.equal(roleTarget(figma, node.strokes[0].boundVariables.color.id), strokeVar.id); // stroke 매칭
  assert.equal(res.bound, 3);
});

test('bindSelection — 반투명 칠하기 · 그림자는 hex · 투명도까지 같은 변수에만 붙고 레이어 값은 그대로(ia-v3 §2.11 "색")', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/000000', category: 'color', sources: ['fill', 'stroke', 'effectColor'], value: '#000000' },
      { name: 'color/ffffff', category: 'color', sources: ['fill'], value: '#ffffff' },
      { name: 'color/000000-a8', category: 'color', sources: ['fill'], value: '#000000', alpha: 0.08 },
      { name: 'color/000000-a25', category: 'effectColor', sources: ['effectColor'], value: '#000000', alpha: 0.25 },
    ],
    16,
  );
  const node = {
    type: 'FRAME',
    id: 'tr',
    name: 'tr',
    fills: [
      { type: 'SOLID', color: { r: 1, g: 1, b: 1 } }, // 불투명 → 붙는다
      { type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0.08 }, // 8% 검정 → 8% 변수
      { type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0.5 }, // 50% 검정 → 같은 투명도 변수 없음
      { type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0.004 }, // 투명도 0(반올림) → 찾지 않음
    ],
    strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0.12, visible: true }], // 12% → 같은 투명도 변수 없음
    effects: [
      { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.25 }, offset: { x: 0, y: 2 }, radius: 4, visible: true }, // 25% → 25% 변수
      { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 0, y: 1 }, radius: 0, visible: true }, // 불투명 → 붙는다
      { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0 }, offset: { x: 0, y: 1 }, radius: 0, visible: true }, // 투명도 0 → 찾지 않음
    ],
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    layoutMode: 'NONE',
  };

  const res = await bindSelection([node]);

  const white = findVar(figma, 'Global', 'color/ffffff');
  const black = findVar(figma, 'Global', 'color/000000');
  const a8 = findVar(figma, 'Global', 'color/000000-a8');
  const a25 = findVar(figma, 'Global', 'color/000000-a25');
  assert.deepEqual(Object.values(a8.valuesByMode)[0], { r: 0, g: 0, b: 0, a: 0.08 }, 'Global은 RGBA');
  assert.equal(roleTarget(figma, node.fills[0].boundVariables.color.id), white.id);
  assert.equal(roleTarget(figma, node.fills[1].boundVariables.color.id), a8.id, '같은 투명도 → 반투명 Global을 가리키는 역할');
  assert.equal(node.fills[1].opacity, 0.08, '레이어 값 그대로(목도 변수 alpha를 칠 불투명도로 옮긴다)');
  assert.equal(node.fills[2].boundVariables, undefined, '다른 투명도 → 붙지 않음');
  assert.equal(node.fills[2].opacity, 0.5);
  assert.equal(node.fills[3].boundVariables, undefined, '투명도 0 → 찾지 않음');
  assert.equal(node.strokes[0].boundVariables, undefined);
  assert.equal(roleTarget(figma, node.effects[0].boundVariables.color.id), a25.id);
  assert.equal(node.effects[0].color.a, 0.25, '그림자 alpha 그대로');
  assert.equal(roleTarget(figma, node.effects[1].boundVariables.color.id), black.id);
  assert.equal(node.effects[1].color.a, 1);
  assert.equal(node.effects[2].boundVariables, undefined);
  assert.equal(res.bound, 4);
  assert.equal(res.reasons['translucent'], undefined, '사유 translucent는 없어짐');
  assert.equal(res.reasons['no-match'], 2, '50% 칠 · 12% 선 — 투명도 0은 세지 않음');
});

test('bindSelection — 찾기 미리보기: 반투명 후보는 currentAlpha · variableAlpha, 불투명이면 없음', async () => {
  installFigma();
  await createTokens(
    [
      { name: 'color/000000', category: 'color', sources: ['fill'], value: '#000000' },
      { name: 'color/000000-a8', category: 'color', sources: ['fill'], value: '#000000', alpha: 0.08 },
    ],
    16,
  );
  const node = {
    type: 'RECTANGLE', id: 'r', name: 'r',
    fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0.08 }, { type: 'SOLID', color: { r: 0, g: 0, b: 0 } }],
  };
  const res = await bindSelection([node], false);
  const c = res.candidates.slice().sort((a, b) => a.index - b.index);
  assert.equal(c.length, 2);
  assert.equal(c[0].currentValue, '#000000');
  assert.equal(c[0].currentAlpha, 0.08);
  assert.equal(c[0].variableAlpha, 0.08);
  assert.equal('currentAlpha' in c[1], false);
  assert.equal('variableAlpha' in c[1], false);
  assert.notEqual(c[0].variableName, c[1].variableName, '값이 다르면 다른 역할');
});

test('bindSelection — 역할 별칭(text)이 같은 값의 Semantic 거울(color/gray/950)보다 먼저, 옛 이름(spacing/sm) 대신 쓰임 역할(§2.12)', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/gray/950', category: 'color', sources: ['fill'], value: '#000000' },
      { name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 },
    ],
    16,
  );
  await createSemanticAliases({ text: 'color/gray/950', 'spacing/sm': 'spacing/8' });
  designerRole(figma, 'color/gray/950', findVar(figma, 'Global', 'color/gray/950')); // 예전 거울 — 역할로 치지 않는다
  // FRAME(간격) 안에 TEXT 자식(채움) — 칠하기 용도는 레이어 종류를 따른다(§2.11, QA #4 불합격 1).
  const label = {
    type: 'TEXT', id: 'label', name: 'label', characters: 'Hi', fontSize: 13, fontName: { family: 'X', style: 'R' },
    lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PERCENT', value: 0 },
    fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }],
    boundVariables: {}, setRangeBoundVariable() {},
  };
  const node = {
    type: 'FRAME',
    id: 'role',
    name: 'role',
    fills: [],
    layoutMode: 'VERTICAL',
    itemSpacing: 8,
    paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    children: [label],
    boundVariables: {},
    setBoundVariable(field, v) { this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; },
  };
  label.parent = node;
  await bindSelection([node]);
  assert.equal(label.fills[0].boundVariables.color.id, findVar(figma, 'Semantic', 'text').id);
  const gap = node.boundVariables.itemSpacing.id;
  assert.equal(varName(figma, gap), 'spacing/gap'); // 옛 고정 칸 이름(spacing/sm)의 별칭은 후보에서 빠진다(12.7 · ia-v4 §2.9 S2-P4)
  assert.equal(roleTarget(figma, gap), findVar(figma, 'Global', 'spacing/8').id);
});

test('bindSelection — 피그마가 id로 돌려주는 지운 로컬 변수(원격 아님)도 삭제된 변수로 본다', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'color/aa0000', category: 'color', sources: ['fill'], value: '#aa0000' }], 16);
  // 피그마는 지운 로컬 변수도 getVariableByIdAsync로 돌려준다(로컬 목록에는 없고 remote 거짓). 라이브러리는 remote 참.
  const orig = figma.variables.getVariableByIdAsync;
  const ghost = { id: 'VariableID:soft', name: 'swatch/keep', remote: false, resolvedType: 'COLOR', valuesByMode: {} };
  const lib = { id: 'VariableID:lib', name: 'brand/accent', remote: true, resolvedType: 'COLOR', valuesByMode: {} };
  figma.variables.getVariableByIdAsync = async (id) => (id === ghost.id ? ghost : id === lib.id ? lib : orig(id));
  const mk = (id, vid) => ({
    type: 'FRAME', id, name: id,
    fills: [{ type: 'SOLID', color: { r: 0.6667, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: vid } } }],
    boundVariables: { fills: [{ type: 'VARIABLE_ALIAS', id: vid }] },
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', layoutMode: 'NONE',
  });
  const r1 = await bindSelection([mk('soft', ghost.id)], false);
  assert.equal(r1.reasons['deleted-var'], 1);
  const r2 = await bindSelection([mk('libn', lib.id)], false);
  assert.equal(r2.reasons['deleted-var'], undefined);
  assert.equal(r2.reasons['already-bound'], 1);
});

test('bindSelection — 지워진 변수를 가리키는 자리는 덮어쓰지 않고 "삭제된 변수에 연결됨"으로 건너뜀', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'color/aa0000', category: 'color', sources: ['fill'], value: '#aa0000' }], 16);
  // 살아 있는 Semantic 역할에 붙인 자리 — 마지막 '이미 연결됨' 확인(§2.11 · §2.12 12.8).
  const live = designerRole(figma, 'color/danger', findVar(figma, 'Global', 'color/aa0000'));
  const node = {
    type: 'FRAME', id: 'dg', name: 'dg',
    // 컬렉션을 지운 뒤 남은 잔상: 존재하지 않는 변수 id를 가리킨다.
    fills: [{ type: 'SOLID', color: { r: 0.6667, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'VariableID:deleted' } } }],
    boundVariables: { fills: [{ type: 'VARIABLE_ALIAS', id: 'VariableID:deleted' }] },
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', layoutMode: 'NONE',
  };
  const res = await bindSelection([node], false);
  assert.equal(res.bound, 0);
  assert.equal(res.candidates.length, 0);
  assert.equal(res.reasons['deleted-var'], 1);
  assert.equal(res.reasons['already-bound'], undefined);
  assert.ok(res.skips.some((s) => s.reason === 'deleted-var' && s.nodeId === 'dg' && s.field === 'fills'));
  const res1 = await bindSelection([node]);
  assert.equal(res1.bound, 0);
  assert.equal(node.fills[0].boundVariables.color.id, 'VariableID:deleted'); // 그대로 둔다(다시 붙이는 일은 피그마에서)

  // 스칼라 필드·글자 필드도 같다
  const frame = {
    type: 'FRAME', id: 'dg2', name: 'dg2', fills: [], layoutMode: 'VERTICAL', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
    itemSpacing: 8, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
    boundVariables: { itemSpacing: { type: 'VARIABLE_ALIAS', id: 'VariableID:gone' } },
    setBoundVariable(field, v) { this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; },
  };
  await createTokens([{ name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 }], 16);
  const r2 = await bindSelection([frame]);
  assert.equal(frame.boundVariables.itemSpacing.id, 'VariableID:gone');
  assert.equal(r2.reasons['deleted-var'], 1);

  // 살아 있는 변수에 붙어 있으면 '이미 연결됨'
  node.fills = [{ type: 'SOLID', color: { r: 0.6667, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: live.id } } }];
  node.boundVariables = {};
  const res3 = await bindSelection([node]);
  assert.equal(res3.bound, 0);
  assert.equal(res3.reasons['already-bound'], 1);
});

test('bindSelection — 레이어 불투명도(opacity)는 OPACITY 변수에 정밀 바인딩', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'opacity/50', category: 'opacity', sources: ['opacity'], value: 50 }, // OPACITY — 값은 0–100(RA-D10)
      { name: 'size/50', category: 'size', sources: ['size'], value: 50 }, // WIDTH_HEIGHT — 같은 값, 오매칭 유혹
      { name: 'opacity/0_5', category: 'opacity', sources: ['opacity'], value: 0.5 }, // 옛 0–1 변수 — 후보 아님
    ],
    16,
  );
  const node = {
    type: 'FRAME',
    id: 'op',
    name: 'op',
    fills: [],
    opacity: 0.5,
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    layoutMode: 'NONE',
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  };

  const res = await bindSelection([node]); // px 허용오차가 커도 opacity는 정밀 매칭

  const op = findVar(figma, 'Global', 'opacity/50');
  assert.equal(roleTarget(figma, node._bound.opacity), op.id); // OPACITY 0–100 변수로만 연결(size · 옛 0–1로 안 샘)
  assert.equal(res.bound, 1);
});

test('bindSelection — fontFamily(STRING)는 FONT_FAMILY 변수에 정확 일치 바인딩', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'font-family/Inter', category: 'fontFamily', sources: ['fontFamily'], value: 'Inter' }], 16);
  const node = {
    type: 'TEXT',
    id: 'txt',
    name: 'txt',
    fills: [],
    fontName: { family: 'Inter', style: 'Regular' },
    fontSize: 16,
    lineHeight: { unit: 'AUTO' },
    letterSpacing: { unit: 'PIXELS', value: 0 },
    characters: 'Hello',
    boundVariables: {},
    setRangeBoundVariable(start, end, field, v) {
      this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id };
    },
  };

  const res = await bindSelection([node]);

  const fam = findVar(figma, 'Global', 'font-family/Inter');
  assert.equal(roleTarget(figma, node.boundVariables.fontFamily.id), fam.id);
  assert.ok(res.bound >= 1);
});

test('bindSelection — dry-run(apply=false)은 변경 없이 동일 집계 + 사유', async () => {
  installFigma();
  await createTokens(
    [
      { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
      { name: 'size/24', category: 'size', sources: ['size'], value: 24 },
    ],
    16,
  );
  const mk = () => ({
    type: 'FRAME',
    id: 'box',
    name: 'box',
    fills: [
      { type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }, // #0066ff → 매칭
      { type: 'SOLID', color: { r: 0, g: 1, b: 0 } }, // 미매칭 → skip(no-match)
    ],
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'HUG',
    width: 24,
    height: 24,
    children: [vec()], // 아이콘 — 크기는 아이콘 · 아바타만
    layoutMode: 'NONE', // → 사유 no-autolayout
    parent: { type: 'FRAME', layoutMode: 'VERTICAL' }, // 크기 바인딩은 오토레이아웃 맥락에서만
    setBoundVariable(field, v) {
      (this._bound ??= {})[field] = v.id;
    },
  });

  const node = mk();
  const dry = await bindSelection([node], false);
  assert.equal(dry.bound, 2); // 색1 + width1 예정
  assert.equal(dry.skipped, 1); // 미매칭 색1
  assert.equal(dry.reasons['no-match'], 1);
  assert.ok(dry.reasons['no-autolayout'] >= 1);
  // 변경 없음(dry-run): 채움 바인딩/노드 필드 미설정
  assert.equal(node.fills[0].boundVariables, undefined);
  assert.equal(node._bound, undefined);

  // 실제 적용은 동일 수치 + 변경 발생
  const node2 = mk();
  const real = await bindSelection([node2], true);
  assert.equal(real.bound, 2);
  assert.equal(real.skipped, 1);
  assert.equal(node2.fills[0].boundVariables.color.type, 'VARIABLE_ALIAS');
  // 적용 모드도 '어디에 어느 변수가 붙었나' 목록을 싣는다(결과 트리). 실제로 붙은 것만.
  assert.equal(real.candidates.length, 2);
  assert.ok(real.nodes.length >= 1);
});

test('bindSelection — dry-run 후보(#6) + 트리 노드(#13): 영향+조상, 필드/변수/인덱스', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
      { name: 'size/24', category: 'size', sources: ['size'], value: 24 },
    ],
    16,
  );
  // 루트(매칭 없음) → 자식(색+width 매칭). 조상은 맥락으로 보존돼야 한다.
  const child = {
    type: 'FRAME',
    id: 'child',
    name: 'child',
    fills: [
      { type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }, // #0066ff → 후보(fills,0)
      { type: 'SOLID', color: { r: 0, g: 1, b: 0 } }, // 미매칭
    ],
    layoutSizingHorizontal: 'FIXED',
    layoutSizingVertical: 'HUG',
    width: 24, // → 후보(width)
    height: 24,
    children: [vec()], // 아이콘 — 크기는 아이콘 · 아바타만
    layoutMode: 'NONE',
    setBoundVariable() {},
  };
  // 루트는 오토레이아웃 — 자식의 Fixed 크기가 바인딩 대상이 되려면 맥락이 필요하다.
  const root = { type: 'FRAME', id: 'root', name: 'root', fills: [], layoutMode: 'VERTICAL', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', itemSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, children: [child], setBoundVariable() {} };
  child.parent = root;

  const dry = await bindSelection([root], false);

  // 후보 2건: fills[0] 색 + width
  assert.equal(dry.candidates.length, 2);
  const fillC = dry.candidates.find((c) => c.field === 'fills');
  assert.equal(fillC.nodeId, 'child');
  assert.equal(fillC.index, 0);
  assert.equal(fillC.currentValue, '#0066ff');
  // 역할 없는 색은 Global 대신 새 쓰임 역할(§2.12) — 프레임 채움 · 가장 많이 쓴 색 = background/default
  assert.equal(fillC.variableName, 'color/background/default');
  assert.equal(fillC.variableId, 'new:color/background/default');
  assert.equal(fillC.tier, 2);
  assert.deepEqual(fillC.newRole, { name: 'color/background/default', globalId: findVar(figma, 'Global', 'color/0066ff').id, scopes: ['FRAME_FILL', 'SHAPE_FILL'] });
  const widthC = dry.candidates.find((c) => c.field === 'width');
  assert.equal(widthC.variableName, 'size/icon');
  assert.equal(widthC.nodeId, 'child');
  assert.equal('distance' in widthC, false); // 허용오차가 없으므로 거리도 없다
  assert.equal(widthC.variableValue, '24');

  // 트리: 영향(child) + 조상(root)만, pre-order. 계층 복원.
  assert.deepEqual(dry.nodes.map((n) => n.id), ['root', 'child']);
  const byId = new Map(dry.nodes.map((n) => [n.id, n]));
  assert.equal(byId.get('root').parentId, null);
  assert.equal(byId.get('child').parentId, 'root');
  assert.equal(byId.get('child').depth, 1);
});

test('bindSelection — 건너뛴 레이어도 미리보기 트리에 남는다(사유 표시용)', async () => {
  installFigma();
  await createTokens([{ name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' }], 16);
  // 형제 둘: hit=매칭, miss=매칭 없음. miss는 후보가 0이라 예전 가지치기에선 트리에서 사라졌다.
  const mk = (id, g) => ({
    type: 'FRAME', id, name: id,
    fills: [{ type: 'SOLID', color: { r: 0, g: g, b: 1 } }],
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', layoutMode: 'NONE',
    setBoundVariable() {},
  });
  const hit = mk('hit', 0.4); // #0066ff
  const miss = mk('miss', 1); // #00ffff → 매칭 없음
  const root = { type: 'FRAME', id: 'root', name: 'root', fills: [], layoutMode: 'VERTICAL', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', itemSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, children: [hit, miss], setBoundVariable() {} };
  hit.parent = root;
  miss.parent = root;

  const dry = await bindSelection([root], false);

  assert.equal(dry.candidates.filter((c) => c.nodeId === 'miss').length, 0); // 후보 없음
  assert.ok(dry.skips.some((s) => s.nodeId === 'miss' && s.reason === 'no-match'));
  assert.ok(dry.nodes.some((n) => n.id === 'miss'), '건너뛴 레이어가 트리에서 빠지면 사유를 보여줄 자리가 없다');
  assert.deepEqual(dry.nodes.map((n) => n.id), ['root', 'hit', 'miss']); // pre-order 유지
});

test('bindSelection — 진행률 보고 + 취소(UX6)', async () => {
  installFigma();
  await createTokens([{ name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' }], 16);
  const mk = (id) => ({
    type: 'FRAME',
    id,
    name: id,
    fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }], // 매칭 → 노드당 1 바인딩
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    layoutMode: 'NONE',
    setBoundVariable() {},
  });

  // 진행률: onProgress 호출, 마지막엔 total 도달
  const sel = Array.from({ length: 120 }, (_, i) => mk('n' + i));
  let lastDone = 0;
  let total = 0;
  const res = await bindSelection(sel, true, {
    onProgress: (d, t) => {
      lastDone = d;
      total = t;
    },
    yieldToEvents: () => Promise.resolve(),
  });
  assert.equal(total, 120);
  assert.equal(lastDone, 120);
  assert.equal(res.cancelled, undefined);
  assert.equal(res.bound, 120);

  // 취소: shouldCancel true → 첫 양보 지점(50)에서 중단, 처리한 만큼만 적용
  const sel2 = Array.from({ length: 120 }, (_, i) => mk('m' + i));
  const res2 = await bindSelection(sel2, true, {
    onProgress: () => {},
    shouldCancel: () => true,
    yieldToEvents: () => Promise.resolve(),
  });
  assert.equal(res2.cancelled, true);
  assert.equal(res2.bound, 50);
});

test('bindSelection 찾기 — 걷기 전 단계에서도 양보 뒤 취소(ia-v4 §7 SP-D1) · 받은 메인을 그대로 걷는다(SP-D4)', async () => {
  installFigma();
  await createTokens([{ name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' }], 16);
  const mk = (id) => ({ type: 'RECTANGLE', id, name: id, fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }], layoutMode: 'NONE', setBoundVariable() {} });
  let yields = 0;
  const r1 = await bindSelection([mk('a')], false, { onProgress: () => {}, shouldCancel: () => true, yieldToEvents: () => { yields++; return Promise.resolve(); } });
  assert.equal(r1.cancelled, true);
  assert.equal(r1.candidates, undefined); // 걷지 않음
  assert.equal(yields, 1);
  // 받은 메인(선택 밖 단위 루트)도 걷는다 — collectLocalMains를 다시 하지 않는다
  const extra = mk('extra');
  const mains = { units: [{ id: 'u', name: 'U', page: '', roots: [extra] }], mainOf: new Map(), remote: new Set(), hiddenMains: [] };
  const r2 = await bindSelection([mk('b')], false, {}, { mains });
  assert.ok(r2.candidates.some((c) => c.nodeId === 'extra'), JSON.stringify(r2.candidates.map((c) => c.nodeId)));
  assert.ok(r2.candidates.some((c) => c.nodeId === 'b'));
});

test('previewCreateTokens — 변수 생성 없이 생성/갱신 예정 집계', async () => {
  const figma = installFigma();
  const tokens = [
    { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
    { name: 'size/200', category: 'size', sources: ['size'], value: 200 },
  ];
  // 컬렉션/변수 없는 초기 상태 — 모두 생성 예정.
  const before = figma._state.variables.length;
  const p = await previewCreateTokens(tokens, 16);
  assert.equal(figma._state.variables.length, before); // 미생성(읽기 전용)
  // 토큰 2개 → Global 2(거울 없음)
  assert.equal(p.globals, 2);
  assert.equal(p.semantics, 0);
  assert.equal(p.created, 2);
  assert.equal(p.updated, 0);

  // 실제 생성 후 다시 미리보기 → 모두 갱신 예정.
  await createTokens(tokens, 16);
  const p2 = await previewCreateTokens(tokens, 16);
  assert.equal(p2.created, 0);
  assert.equal(p2.updated, 2);
});

test('previewCreateTokens — base가 환산에 반영되고 실제 생성값과 일치', async () => {
  const figma = installFigma();
  const tokens = [
    { name: 'line-height/160', category: 'lineHeight', sources: ['lineHeight'], value: 160, unit: 'percent' },
    { name: 'letter-spacing/1-5', category: 'letterSpacing', sources: ['letterSpacing'], value: 1.5, unit: 'rem' },
    { name: 'size/200', category: 'size', sources: ['size'], value: 200 }, // 단위 없음 — 환산 대상 아님
  ];
  const p16 = await previewCreateTokens(tokens, 16);
  assert.deepEqual(p16.conversions, [
    { name: 'line-height/160', from: '160%', to: 25.6 },
    { name: 'letter-spacing/1-5', from: '1.5rem', to: 24 },
  ]);

  // base를 바꾸면 미리보기 환산도 따라 바뀐다(개수 집계는 그대로).
  const p20 = await previewCreateTokens(tokens, 20);
  assert.deepEqual(p20.conversions.map((c) => c.to), [32, 30]);
  assert.equal(p20.globals, p16.globals);
  assert.equal(p20.semantics, p16.semantics);

  // 미리보기 환산값 == 실제 생성된 Global 변수값(같은 규칙을 공유하는지 확인).
  const applied = await createTokens(tokens, 20);
  assert.deepEqual(applied.conversions.map((c) => c.to), [32, 30]);
  assert.equal(findVar(figma, 'Global', 'line-height/160').valuesByMode['mode:Global'], 32);
  assert.equal(findVar(figma, 'Global', 'letter-spacing/1-5').valuesByMode['mode:Global'], 30);
});

/* ================= rename.ts ================= */
test('renameSelection — 역할 기반·보존형·맥락 전파·형제 중복(숫자 없음)', async () => {
  const figma = installFigma();
  const col = figma.variables.createVariableCollection('Semantic');
  const tokenVar = figma.variables.createVariable('button/primary/background', col, 'COLOR');

  // 선택 루트(depth 0 컨테이너) → 보존하고 자식 맥락으로 사용.
  const bg = {
    type: 'RECTANGLE',
    id: 'bg',
    name: 'Rectangle 1',
    boundVariables: { fills: [{ type: 'VARIABLE_ALIAS', id: tokenVar.id }] },
    fills: [{ type: 'SOLID', visible: true }],
  };
  const icon1 = { type: 'VECTOR', id: 'ic1', name: 'Vector 2' };
  const icon2 = { type: 'VECTOR', id: 'ic2', name: 'Vector 3' };
  const txt = { type: 'TEXT', id: 'tx', name: 'KeepText', characters: 'x' };
  const inst = { type: 'INSTANCE', id: 'in', name: 'KeepInstance' };
  const bg2 = { type: 'RECTANGLE', id: 'bg2', name: 'Rectangle 9', fills: [{ type: 'SOLID', visible: true }] };

  const root = {
    type: 'FRAME',
    id: 'root',
    name: 'button', // 선택 루트 → 보존(자식 맥락 'button')
    children: [bg, icon1, icon2, txt, inst, bg2],
  };

  const { changes, applied } = await renameSelection([root], { apply: true, maxDepth: 3 });
  assert.equal(applied, true);

  const after = new Map(changes.map((c) => [c.id, c.after]));
  // 선택 루트 이름은 보존(변경 없음) → 자식 맥락 'button'
  assert.equal(after.has('root'), false);
  assert.equal(root.name, 'button');
  // 토큰 말단(background)이 역할 신호 → 토큰 경로 복사가 아니라 맥락(button)+역할
  assert.equal(after.get('bg'), 'button-background');
  // VECTOR → icon, 맥락 button. 형제가 같아도 숫자 안 붙음(Figma 중복 허용)
  assert.equal(after.get('ic1'), 'button-icon');
  assert.equal(after.get('ic2'), 'button-icon');
  // 토큰 없는 채움 사각형 → background, bg와 동일(중복 허용)
  assert.equal(after.get('bg2'), 'button-background');
  // 제외: Text·Instance는 변경 없음(이름 유지)
  assert.equal(after.has('tx'), false);
  assert.equal(after.has('in'), false);
  assert.equal(txt.name, 'KeepText');
  assert.equal(inst.name, 'KeepInstance');
});

test('renameSelection — nodes: 전체 서브트리 + 계층(depth/parentId) + 영향 노드만 after', async () => {
  installFigma();
  const icon = { type: 'VECTOR', id: 'ic', name: 'Vector 2' }; // 영향(→ icon)
  const keep = { type: 'TEXT', id: 'tx', name: 'KeepText', characters: 'x' }; // 보존(after 없음)
  const root = { type: 'FRAME', id: 'root', name: 'card', children: [icon, keep] }; // 선택 루트 → 보존

  const { nodes, changes } = await renameSelection([root], { apply: false, maxDepth: 3 });

  // 전체 서브트리(루트 + 자식 2)가 모두 트리에 담긴다.
  assert.deepEqual(nodes.map((n) => n.id).sort(), ['ic', 'root', 'tx']);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  // 계층: 루트 depth0·parentId null, 자식 depth1·parentId 'root'
  assert.equal(byId.get('root').depth, 0);
  assert.equal(byId.get('root').parentId, null);
  assert.equal(byId.get('ic').depth, 1);
  assert.equal(byId.get('ic').parentId, 'root');
  // 영향 노드만 after 보유(icon), 보존 노드(root·text)는 after 없음
  assert.equal(byId.get('ic').after, 'card-icon');
  assert.equal(byId.get('root').after, undefined);
  assert.equal(byId.get('tx').after, undefined);
  // name은 변경 전(before) — apply:false라 실제 이름 불변
  assert.equal(byId.get('ic').name, 'Vector 2');
  assert.equal(icon.name, 'Vector 2');
  // changes는 영향 노드만(=after 있는 노드 수와 일치)
  assert.equal(changes.length, nodes.filter((n) => n.after !== undefined).length);
});

test('renameSelection — 보존 노드는 사유(keep)를 싣고, 바뀌는 노드는 싣지 않는다', async () => {
  installFigma();
  const icon = { type: 'VECTOR', id: 'ic', name: 'Vector 2' }; // 영향 → keep 없음
  const text = { type: 'TEXT', id: 'tx', name: 'Label', characters: 'x' };
  const inst = { type: 'INSTANCE', id: 'in', name: 'Button', children: [{ type: 'VECTOR', id: 'deep', name: 'Vector 9' }] };
  const comp = { type: 'COMPONENT', id: 'cp', name: 'Chip' };
  const lock = { type: 'RECTANGLE', id: 'lk', name: 'Rectangle 3', locked: true };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 1', children: [icon, text, inst, comp, lock] };

  const { nodes } = await renameSelection([root], { apply: false, maxDepth: 3 });
  const keepOf = new Map(nodes.map((n) => [n.id, n.keep]));

  assert.equal(keepOf.get('root'), 'root'); // 선택 루트 보존
  assert.equal(keepOf.get('tx'), 'text');
  assert.equal(keepOf.get('in'), 'instance');
  assert.equal(keepOf.get('cp'), 'component');
  assert.equal(keepOf.get('lk'), 'locked');
  assert.equal(keepOf.get('ic'), undefined); // 바뀌는 노드엔 사유가 없다
  assert.equal(keepOf.has('deep'), false); // 인스턴스 하위는 서브트리째 제외 — 행 자체가 없다
});

test('renameSelection — 선택 루트 컨테이너는 사람이 지은 이름이어도 보존(맥락 기준)', async () => {
  installFigma();
  const node = { type: 'FRAME', id: 'f', name: 'OriginalName', children: [] };
  const { changes } = await renameSelection([node], { apply: true, maxDepth: 3 });
  assert.equal(changes.length, 0); // 선택 루트(depth 0 컨테이너)는 보존
  assert.equal(node.name, 'OriginalName');
});

test('renameSelection — S-2b: 사람이 지은 하위 레이어 이름은 그대로 · 역할 · 지킨 이름 표시만 기록(ia-v4 §4.4 R2B-P2 · SC-D51)', async () => {
  installFigma();
  const inner = withPluginData({ type: 'VECTOR', id: 'in', name: 'OriginalName' }); // 사람이 지은 이름
  // S-2b 전에는 역할(VECTOR → icon)로 덮어썼다. 이제는 이름을 지키고 역할만 기록한다.
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [inner] };
  const { changes, nodes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  assert.equal(changes.some((c) => c.id === 'in'), false);
  assert.equal(inner.name, 'OriginalName');
  const n = nodes.find((x) => x.id === 'in');
  assert.equal(n.role, 'icon');
  assert.equal(n.kept, true);
  assert.equal(inner.getPluginData('dsRole'), 'icon');
  assert.equal(inner.getPluginData('dsKept'), 'OriginalName');
});

test('renameSelection — 토큰 신호로 맥락/역할 결정(조상 없음 → 토큰 접두사 폴백, 원시 토큰은 무시)', async () => {
  const figma = installFigma();
  const col = figma.variables.createVariableCollection('Semantic');
  const semantic = figma.variables.createVariable('button/primary/background', col, 'COLOR');
  const glob = figma.variables.createVariableCollection('Global');
  const primitive = figma.variables.createVariable('color/blue-500', glob, 'COLOR');

  // 단독 선택(조상 없음) + 시맨틱 토큰 → 토큰 접두사에서 깨끗한 1단계(button)가 맥락, leaf가 역할
  const a = {
    type: 'RECTANGLE',
    id: 'a',
    name: 'Rectangle 1',
    boundVariables: { fills: [{ type: 'VARIABLE_ALIAS', id: semantic.id }] },
    fills: [{ type: 'SOLID', visible: true }],
  };
  // 원시(Global) 토큰 → 이름 신호 없음 → 기하 폴백(채움 → background), 맥락 없음
  const b = {
    type: 'RECTANGLE',
    id: 'b',
    name: 'Rectangle 1',
    boundVariables: { fills: [{ type: 'VARIABLE_ALIAS', id: primitive.id }] },
    fills: [{ type: 'SOLID', visible: true }],
  };

  const { changes } = await renameSelection([a, b], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('a'), 'button-background'); // button-primary → 1단계 button
  assert.equal(after.get('b'), 'background');
});

test('renameSelection — primaryToken은 먼저 만난 원시 토큰을 건너뛰고 뒤쪽 시맨틱 신호를 사용', async () => {
  const figma = installFigma();
  const glob = figma.variables.createVariableCollection('Global');
  const primitive = figma.variables.createVariable('color/blue-500', glob, 'COLOR');
  const sem = figma.variables.createVariableCollection('Semantic');
  const semantic = figma.variables.createVariable('card/media/image', sem, 'COLOR');

  const node = {
    type: 'RECTANGLE',
    id: 'r',
    name: 'Rectangle 1',
    boundVariables: {
      fills: [{ type: 'VARIABLE_ALIAS', id: primitive.id }],
      strokes: [{ type: 'VARIABLE_ALIAS', id: semantic.id }],
    },
    fills: [{ type: 'SOLID', visible: true }],
    strokes: [{ type: 'SOLID', visible: true }],
  };

  const { changes } = await renameSelection([node], { apply: true, maxDepth: 3 });
  assert.equal(changes[0].after, 'card-image');
});

test('renameSelection — maxDepth 입력 방어: 음수·소수·NaN은 안전한 정수 범위로 정규화', async () => {
  const figma = installFigma();
  const sem = figma.variables.createVariableCollection('Semantic');
  const semantic = figma.variables.createVariable('button/primary/background', sem, 'COLOR');
  const mk = (id) => ({
    type: 'RECTANGLE',
    id,
    name: 'Rectangle 1',
    boundVariables: { fills: [{ type: 'VARIABLE_ALIAS', id: semantic.id }] },
    fills: [{ type: 'SOLID', visible: true }],
  });

  const neg = mk('neg');
  const frac = mk('frac');
  const nan = mk('nan');
  const r1 = await renameSelection([neg], { apply: true, maxDepth: -3 });
  const r2 = await renameSelection([frac], { apply: true, maxDepth: 1.6 });
  const r3 = await renameSelection([nan], { apply: true, maxDepth: Number.NaN });

  assert.equal(r1.changes[0].after, 'background'); // 음수 → 1
  assert.equal(r2.changes[0].after, 'button-background'); // 1.6 → 2
  assert.equal(r3.changes[0].after, 'button-background'); // NaN → 기본 8
});

test('renameSelection — 구 리네임이 남긴 토큰 베낌 이름(color-121210)은 교체', async () => {
  const figma = installFigma();
  const glob = figma.variables.createVariableCollection('Global');
  const primitive = figma.variables.createVariable('color/121210', glob, 'COLOR');

  // 구 동작이 원시 토큰 경로를 베껴 만든 프레임 이름 → 보존하면 안 됨
  const frame = {
    type: 'FRAME',
    id: 'f',
    name: 'color-121210',
    fills: [{ type: 'SOLID', visible: true }],
    boundVariables: { fills: [{ type: 'VARIABLE_ALIAS', id: primitive.id }] },
    children: [],
  };
  // #7b: depth0 루트는 항상 보존되므로 대상 프레임을 루트 아래에 둔다.
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [frame] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  // 원시 토큰은 신호 없음 → 색만 채운 빈 프레임 → swatch, 'color-121210'에서 벗어남
  assert.equal(after.get('f'), 'swatch');
  assert.notEqual(frame.name, 'color-121210');
});

test('renameSelection — swatch 규칙: 색만 채운 빈 프레임 → swatch, 이미지 → image, 빈 → container', async () => {
  installFigma();
  const swatch = { type: 'FRAME', id: 's', name: 'Frame 1', fills: [{ type: 'SOLID', visible: true }], children: [] };
  const imageFrame = { type: 'FRAME', id: 'im', name: 'Frame 2', fills: [{ type: 'IMAGE', visible: true }], children: [] };
  const emptyFrame = { type: 'FRAME', id: 'e', name: 'Frame 3', children: [] };
  // #7b: 대상들을 루트(보존) 아래에 둬 역할 추론을 depth≥1에서 검증.
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [swatch, imageFrame, emptyFrame] };
  const { changes, nodes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('s'), 'swatch'); // 색만 채운 빈 프레임 → swatch
  assert.equal(after.get('im'), 'image'); // 이미지 채움 → image
  // 빈 프레임 → 역할 container. S-2b(ia-v4 §4.4 R2B-P2): 구조 폴백은 이름으로 쓰지 않는다 — 이름 그대로 · 역할만 기록
  assert.equal(after.has('e'), false);
  assert.equal(nodes.find((n) => n.id === 'e').role, 'container');
  assert.equal(emptyFrame.name, 'Frame 3');
});

test('renameSelection — 색이 있어도 자식이 있으면 스와치가 아니라 컨테이너', async () => {
  installFigma();
  const card = {
    type: 'FRAME', id: 'card', name: 'Frame 1',
    fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'VECTOR', id: 'ci', name: 'Vector 1' },
      { type: 'VECTOR', id: 'ci2', name: 'Vector 2' },
    ],
  };
  // #7b: card를 루트(보존) 아래에 둬 depth≥1에서 역할 추론 검증.
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [card] };
  const { changes, nodes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  // 색+자식 다수, 라운드/그림자 없음 → 역할 container(S-2b: 폴백은 이름 그대로 · 역할만 기록)
  assert.equal(after.has('card'), false);
  assert.equal(nodes.find((n) => n.id === 'card').role, 'container');
  assert.equal(after.get('ci'), 'icon'); // 부모가 일반 container → 맥락 접두사 안 붙임
});

test('renameSelection — 기하 신호: 얇은 막대→divider, 이미지 타원→avatar', async () => {
  installFigma();
  const divider = { type: 'RECTANGLE', id: 'd', name: 'Rectangle 1', width: 200, height: 1, fills: [{ type: 'SOLID', visible: true }] };
  const avatar = { type: 'ELLIPSE', id: 'av', name: 'Ellipse 1', width: 40, height: 40, fills: [{ type: 'IMAGE', visible: true }] };
  const { changes } = await renameSelection([divider, avatar], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('d'), 'divider');
  assert.equal(after.get('av'), 'avatar');
});

test('renameSelection — 멱등: 한 번 정돈한 이름은 재실행에도 불변', async () => {
  installFigma();
  const icon1 = { type: 'VECTOR', id: 'ic1', name: 'Vector 1' };
  const icon2 = { type: 'VECTOR', id: 'ic2', name: 'Vector 2' };
  const root = { type: 'FRAME', id: 'root', name: 'card', children: [icon1, icon2] };

  await renameSelection([root], { apply: true, maxDepth: 3 });
  assert.equal(icon1.name, 'card-icon');
  assert.equal(icon2.name, 'card-icon'); // 숫자 없이 형제 중복 허용
  // 2회차: 역할명은 기본명이 아니므로 보존 → 변경 0
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  assert.equal(changes.length, 0);
});

test('renameSelection — apply:false면 미리보기만(노드 이름 불변)', async () => {
  installFigma();
  // 색만 채운 빈 프레임 → swatch(S-2b 뒤 빈 프레임의 container는 이름으로 쓰지 않으므로 바뀌는 예로 swatch)
  const node = { type: 'FRAME', id: 'f', name: 'Frame 1', fills: [{ type: 'SOLID', visible: true }], children: [] };
  // #7b: depth0 루트는 보존이므로 대상을 루트 아래에 둔다(루트는 변경에 안 잡힘).
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [node] };
  const { changes, applied } = await renameSelection([root], { apply: false, maxDepth: 3 });
  assert.equal(applied, false);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].after, 'swatch');
  assert.equal(node.name, 'Frame 1'); // 적용 안 함
});

/** pluginData를 기억하는 목 노드(리네임의 역할 기록 검증용). */
const withPluginData = (node) => {
  const store = new Map();
  node.setPluginData = (k, v) => store.set(k, v);
  node.getPluginData = (k) => store.get(k) ?? '';
  return node;
};

test('renameSelection — 판정한 역할을 pluginData(dsRole)로 기록', async () => {
  installFigma();
  const icon = withPluginData({ type: 'VECTOR', id: 'v', name: 'Vector 1', width: 24, height: 24 });
  const thumb = withPluginData({
    type: 'RECTANGLE', id: 'r', name: 'Rectangle 1', width: 64, height: 64,
    fills: [{ type: 'IMAGE', visible: true, imageHash: 'x' }],
  });
  const text = withPluginData({ type: 'TEXT', id: 't', name: '제목', characters: '제목' });
  // 표면+라운드+자식 2개↑ → 루트라도 고신뢰 card로 교체된다.
  const card = withPluginData({
    type: 'FRAME', id: 'c', name: 'Frame 1', width: 300, height: 200, layoutMode: 'VERTICAL',
    cornerRadius: 12, fills: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 }, visible: true }],
    children: [icon, thumb, text],
  });
  await renameSelection([card], { apply: true, maxDepth: 3 });

  assert.equal(card.getPluginData('dsRole'), 'card');
  assert.equal(icon.getPluginData('dsRole'), 'icon');
  assert.equal(thumb.getPluginData('dsRole'), 'thumbnail'); // card 맥락 → thumbnail
  assert.equal(text.getPluginData('dsRole'), ''); // TEXT는 제외 대상 → 기록 없음
  // 이름과 역할이 함께 남아야 등록이 말단 일치 검사를 통과한다.
  assert.equal(thumb.name, 'card-thumbnail');
});

test('renameSelection — apply:false면 역할도 기록하지 않는다(미리보기 무해)', async () => {
  installFigma();
  const icon = withPluginData({ type: 'VECTOR', id: 'v', name: 'Vector 1', width: 24, height: 24 });
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [icon] };
  await renameSelection([root], { apply: false, maxDepth: 3 });
  assert.equal(icon.getPluginData('dsRole'), '');
});

test('writeRole — 같은 값이면 다시 쓰지 않고 false를 돌려준다', () => {
  installFigma();
  let writes = 0;
  const node = withPluginData({ type: 'FRAME', id: 'f', name: 'Card', width: 100, height: 40 });
  const raw = node.setPluginData;
  node.setPluginData = (k, v) => { writes++; return raw(k, v); };

  assert.equal(writeRole(node, 'card'), true); // 처음엔 쓴다
  assert.equal(writes, 1);
  // RENAME_APPLY는 이름이 그대로인 노드에도 역할을 남기므로(멱등), 재실행이면 같은 값이
  // 다시 온다. 그때마다 쓰면 3천 레이어 서브트리에 3천 번을 도로 쓰고, 이름 변경이 0이라
  // commitUndo도 안 걸려 그 쓰기가 다음 작업의 undo에 접혀 들어간다.
  assert.equal(writeRole(node, 'card'), false);
  assert.equal(writes, 1); // 늘지 않았다
  assert.equal(node.getPluginData('dsRole'), 'card');

  assert.equal(writeRole(node, 'icon'), true); // 값이 실제로 바뀌면 쓴다
  assert.equal(writes, 2);
  assert.equal(node.getPluginData('dsRole'), 'icon');

  // writeRoleFromName도 같은 판단을 물려받는다(내부에서 writeRole을 부른다).
  assert.equal(writeRoleFromName(node, 'header-icon'), false); // 이미 icon
  assert.equal(writes, 2);
});

test('writeRoleFromName — RENAME_APPLY 경로: 이름 말단 역할을 dsRole로 기록', () => {
  installFigma();
  const icon = withPluginData({ type: 'VECTOR', id: 'v', name: 'Vector 1', width: 24, height: 24 });
  writeRoleFromName(icon, 'header-icon');
  assert.equal(icon.getPluginData('dsRole'), 'icon');

  const thumb = withPluginData({ type: 'RECTANGLE', id: 'r', name: 'Rectangle 1', width: 64, height: 64 });
  writeRoleFromName(thumb, 'card-thumbnail');
  assert.equal(thumb.getPluginData('dsRole'), 'thumbnail');

  // 알려진 역할이 아니면 기록하지 않음(사람 이름 보존).
  const custom = withPluginData({ type: 'FRAME', id: 'f', name: 'Hero Banner', width: 100, height: 40 });
  writeRoleFromName(custom, 'Hero Banner');
  assert.equal(custom.getPluginData('dsRole'), '');
});

test('renameSelection — pluginData API가 없는 노드에서도 안전(기록 실패가 리네임을 막지 않음)', async () => {
  installFigma();
  const icon = { type: 'VECTOR', id: 'v', name: 'Vector 1', width: 24, height: 24 };
  const broken = {
    type: 'VECTOR', id: 'v2', name: 'Vector 2', width: 24, height: 24,
    setPluginData() { throw new Error('pluginData 실패'); },
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [icon, broken] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  assert.equal(changes.length, 2);
  assert.equal(icon.name, 'icon');
  assert.equal(broken.name, 'icon');
});

test('renameSelection — 영역 추론: 페이지 세로 스택의 첫=header, 마지막=footer', async () => {
  installFigma();
  const page = {
    type: 'FRAME', id: 'page', name: 'Frame 1', layoutMode: 'VERTICAL',
    children: [
      { type: 'FRAME', id: 'hd', name: 'Frame 2', children: [{ type: 'VECTOR', id: 'hi', name: 'Vector 1' }] },
      { type: 'FRAME', id: 'mid', name: 'Frame 3', children: [] },
      { type: 'FRAME', id: 'ft', name: 'Frame 4', children: [{ type: 'VECTOR', id: 'fi', name: 'Vector 2' }] },
    ],
  };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('hd'), 'header'); // 첫 자식
  assert.equal(after.get('ft'), 'footer'); // 마지막 자식
  assert.equal(after.get('mid'), 'main'); // 3분할 가운데 → main(HTML 랜드마크)
  assert.equal(after.get('hi'), 'header-icon'); // header 맥락 전파
  assert.equal(after.get('fi'), 'footer-icon');
});

test('renameSelection — 영역 추론: [header, 본문] 2분할에서 키 큰 블록은 footer가 아니라 main, 그 자식은 section/footer', async () => {
  installFigma();
  // Flightin QA 파일 형태: 1440x4970 페이지 = header 80px + 본문 4890px(섹션 4 + 진짜 푸터).
  const sec = (id, h) => ({ type: 'FRAME', id, name: 'Frame', layoutMode: 'VERTICAL', width: 1440, height: h,
    children: [{ type: 'VECTOR', id: `${id}-v`, name: 'Vector' }] });
  const body = {
    type: 'FRAME', id: 'body', name: 'Frame 9', layoutMode: 'VERTICAL', width: 1440, height: 4890,
    children: [sec('hero', 700), sec('s2', 900), sec('s3', 900), sec('s4', 900), sec('ft', 312)],
  };
  const page = {
    type: 'FRAME', id: 'page', name: 'Frame 1', layoutMode: 'VERTICAL', width: 1440, height: 4970,
    children: [
      { type: 'FRAME', id: 'hd', name: 'Frame 2', width: 1440, height: 80, children: [{ type: 'VECTOR', id: 'hi', name: 'Vector 1' }] },
      body,
    ],
  };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 4 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('hd'), 'header');
  assert.equal(after.get('body'), 'main'); // 페이지 높이 98% → footer 아님
  assert.equal(after.get('hero'), 'hero'); // 본문 첫 블록은 header가 아니라 hero
  assert.equal(after.get('s2'), 'section');
  assert.equal(after.get('ft'), 'footer'); // 본문 마지막 작은 블록 = 진짜 푸터
  assert.equal(after.get('ft-v'), 'footer-icon');
  assert.equal(after.get('hero-v'), 'hero-icon'); // hero는 역할 어휘라 맥락으로 번진다(section은 일반 구조어라 안 번짐)
});

test('renameSelection — 헤더 안 logo/nav/actions + 본문 첫 블록 hero (Flightin 헤더 형태)', async () => {
  installFigma();
  const txt = (id, ch) => ({ type: 'TEXT', id, name: ch, characters: ch, width: 50, height: 20 });
  const header = {
    type: 'FRAME', id: 'hd', name: 'Frame 2', layoutMode: 'VERTICAL', width: 1440, height: 80,
    children: [{
      type: 'FRAME', id: 'row', name: 'Frame 5', layoutMode: 'NONE', width: 1240, height: 20, // 자유 배치 행
      children: [
        { type: 'FRAME', id: 'logo', name: 'Frame 6', layoutMode: 'GRID', x: 0, width: 20, height: 20,
          children: [{ type: 'ELLIPSE', id: 'dot', name: 'Ellipse 1', width: 4, height: 4 }] },
        { type: 'FRAME', id: 'nav', name: 'Frame 7', layoutMode: 'HORIZONTAL', x: 400, width: 300, height: 20,
          children: [txt('n1', 'About'), txt('n2', 'Services'), txt('n3', 'Offers')] },
        // QA#1 불합격: header > row > container(H) > 첫 자식 — 깊은 중첩의 첫 자리는 logo가 아니다.
        { type: 'FRAME', id: 'util', name: 'Frame 10', layoutMode: 'HORIZONTAL', x: 860, width: 200, height: 20,
          children: [
            { type: 'FRAME', id: 'sup', name: 'Frame 11', layoutMode: 'HORIZONTAL', x: 0, width: 60, height: 20,
              children: [txt('s1', 'Support'), { type: 'VECTOR', id: 'sv', name: 'Vector 3', width: 8, height: 8 }] },
            { type: 'FRAME', id: 'lang', name: 'Frame 12', layoutMode: 'HORIZONTAL', x: 70, width: 80, height: 20,
              children: [{ type: 'VECTOR', id: 'lv', name: 'Vector 4', width: 8, height: 8 }, txt('l1', 'Language')] },
          ] },
        { type: 'FRAME', id: 'act', name: 'Frame 8', layoutMode: 'HORIZONTAL', x: 1096, width: 144, height: 20,
          children: [txt('a1', 'Sign In'), txt('a2', 'Sign Up')] },
      ],
    }],
  };
  const sec = (id, h) => ({ type: 'FRAME', id, name: 'Frame', layoutMode: 'VERTICAL', width: 1440, height: h,
    children: [{ type: 'VECTOR', id: `${id}-v`, name: 'Vector' }] });
  const body = { type: 'FRAME', id: 'body', name: 'Frame 9', layoutMode: 'VERTICAL', width: 1440, height: 4890,
    children: [sec('hero', 700), sec('s2', 900), sec('ft', 312)] };
  const page = { type: 'FRAME', id: 'page', name: 'Frame 1', layoutMode: 'VERTICAL', width: 1440, height: 4970, children: [header, body] };
  const { changes, nodes } = await renameSelection([page], { apply: true, maxDepth: 5 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('hd'), 'header');
  assert.equal(after.get('logo'), 'header-logo'); // 헤더 첫 자리의 작은 묶음
  assert.equal(after.get('nav'), 'header-nav'); // 헤더 안이면 깊이 3이어도 nav
  assert.equal(after.get('act'), 'header-actions'); // 마지막 자리의 텍스트 2개
  // 중첩 컨테이너(ctxDepth 2)의 첫·끝 자리는 logo/actions가 아니라 일반 구조어로 남는다.
  // 가로 오토레이아웃 묶음은 stack-x(ia-v3 §2.12 12.12 N-D6 — 전에는 container)
  // S-2b(ia-v4 §4.4 R2B-P2): 구조 폴백은 이름으로 쓰지 않는다 — 바꿀 줄 없이 역할만 실린다
  const utilRole = nodes.find((n) => n.id === 'util').role;
  assert.ok(['stack-x', 'wrapper'].includes(utilRole) && !after.has('util'), `util → ${utilRole} / ${after.get('util')}`);
  // 글자 1개 + 아이콘인 가로 묶음은 글자 버튼(ia-v4 §4.4 A2 — B.24에서 바뀜, 전에는 container/wrapper)
  assert.equal(after.get('sup'), 'header-button');
  assert.equal(after.get('lang'), 'header-button');
  assert.equal(after.get('hero'), 'hero'); // 본문 첫 블록
  assert.equal(after.get('s2'), 'section');
  assert.equal(after.get('ft'), 'footer');
});

test('renameSelection — 버튼 추론: 오토레이아웃+라운드+채움+텍스트 → button', async () => {
  installFigma();
  const btn = {
    type: 'FRAME', id: 'btn', name: 'Frame 1', layoutMode: 'HORIZONTAL',
    cornerRadius: 8, height: 40, fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'TEXT', id: 'bt', name: 'Label', characters: '확인' },
      { type: 'VECTOR', id: 'bi', name: 'Vector 1' },
    ],
  };
  // #7b: btn을 루트(보존) 아래에 둬 depth≥1에서 버튼 추론 검증.
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [btn] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('btn'), 'button'); // 구조로 버튼 인식
  assert.equal(after.has('bt'), false); // 텍스트는 불변
  assert.equal(after.get('bi'), 'button-icon'); // button 맥락 전파
});

test('renameSelection — 카드: 표면+라운드+자식 2개↑ → card', async () => {
  installFigma();
  const card = {
    type: 'FRAME', id: 'card', name: 'Frame 1',
    cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'VECTOR', id: 'c1', name: 'Vector 1' },
      { type: 'TEXT', id: 'c2', name: 'Title', characters: 'x' },
    ],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [card] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('card'), 'card'); // 둥근 표면 + 자식 다수 → card(container 아님)
});

test('renameSelection — 선택 루트라도 고신뢰 시멘틱(card)이면 역할명으로 교체', async () => {
  installFigma();
  const card = {
    type: 'FRAME', id: 'card', name: 'Frame 1',
    cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'VECTOR', id: 'c1', name: 'Vector 1' },
      { type: 'TEXT', id: 'c2', name: 'Title', characters: 'x' },
    ],
  };
  // 카드 프레임을 직접 선택(depth 0) — 일반 컨테이너면 보존이지만 카드는 교체.
  const { changes } = await renameSelection([card], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('card'), 'card'); // 루트여도 카드면 교체
  assert.equal(card.name, 'card');
  assert.equal(after.get('c1'), 'card-icon'); // 맥락 card 전파
});

test('renameSelection — 선택 루트가 일반 컨테이너면 보존(고신뢰 시멘틱 아님)', async () => {
  installFigma();
  const root = {
    type: 'FRAME', id: 'page', name: 'Desktop',
    children: [
      { type: 'VECTOR', id: 'v1', name: 'Vector 1' },
      { type: 'VECTOR', id: 'v2', name: 'Vector 2' },
    ],
  };
  // 라운드·그림자·오토레이아웃 없는 일반 프레임 → card/list 아님 → 루트 보존.
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.has('page'), false); // 일반 루트는 그대로
  assert.equal(root.name, 'Desktop');
  assert.equal(after.get('v1'), 'icon'); // 보존된 루트 'Desktop'이 자식 맥락(보이는 이름에서는 뗌 — IA v4 §4.4)
});

test('renameSelection — HTML 랜드마크 nav: 가로 링크행(텍스트 3개↑) → nav', async () => {
  installFigma();
  const nav = {
    type: 'FRAME', id: 'nav', name: 'Frame 1', layoutMode: 'HORIZONTAL', height: 48,
    children: [
      { type: 'TEXT', id: 'l1', name: 'Label', characters: '홈' },
      { type: 'TEXT', id: 'l2', name: 'Label', characters: '소개' },
      { type: 'TEXT', id: 'l3', name: 'Label', characters: '연락' },
    ],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [nav] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('nav'), 'nav'); // 가로 링크행 → nav(버튼/리스트보다 우선)
});

test('renameSelection — HTML 랜드마크 main: 세로 3분할 가운데 → main', async () => {
  installFigma();
  const page = {
    type: 'FRAME', id: 'page', name: 'Frame 1', layoutMode: 'VERTICAL',
    children: [
      { type: 'FRAME', id: 'hd', name: 'Frame 2', children: [{ type: 'VECTOR', id: 'hi', name: 'Vector 1' }] },
      { type: 'FRAME', id: 'mn', name: 'Frame 3', children: [{ type: 'VECTOR', id: 'mi', name: 'Vector 2' }] },
      { type: 'FRAME', id: 'ft', name: 'Frame 4', children: [{ type: 'VECTOR', id: 'fi', name: 'Vector 3' }] },
    ],
  };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('hd'), 'header');
  assert.equal(after.get('mn'), 'main'); // 가운데
  assert.equal(after.get('ft'), 'footer');
  assert.equal(after.get('mi'), 'icon'); // main은 광역 랜드마크(GENERIC_ROLES) — 맥락 접두사로 안 씀
});

test('renameSelection — HTML 랜드마크 figure: 이미지+캡션 → figure(카드 크롬 없을 때)', async () => {
  installFigma();
  const figure = {
    type: 'FRAME', id: 'fig', name: 'Frame 1',
    children: [
      { type: 'RECTANGLE', id: 'im', name: 'Rectangle 1', width: 200, height: 120, fills: [{ type: 'IMAGE', visible: true }] },
      { type: 'TEXT', id: 'cap', name: 'Caption', characters: '설명' },
    ],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [figure] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('fig'), 'figure'); // 이미지+캡션 → figure
  assert.equal(after.get('im'), 'figure-image'); // 맥락 figure 전파
});

test('renameSelection — HTML 랜드마크 aside: 페이지 가로 스플릿의 좁은 컬럼 → aside', async () => {
  installFigma();
  const side = { type: 'FRAME', id: 'side', name: 'Frame 2', width: 200, height: 900, children: [{ type: 'VECTOR', id: 'si', name: 'Vector 1' }] };
  const body = { type: 'FRAME', id: 'body', name: 'Frame 3', width: 1240, height: 900, children: [{ type: 'VECTOR', id: 'bi', name: 'Vector 2' }] };
  // 페이지 크롬(≥768×800)이어야 aside 게이트를 통과한다.
  const page = { type: 'FRAME', id: 'page', name: 'Desktop', layoutMode: 'HORIZONTAL', width: 1440, height: 900, children: [side, body] };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('side'), 'aside'); // 부모 폭 대비 200/1440 ≈ 0.14 ≤ 0.35 → aside
  assert.notEqual(after.get('body'), 'aside'); // 넓은 쪽은 aside 아님
});

test('renameSelection — aside: 납작한 툴바의 작은 자식은 aside 아님', async () => {
  installFigma();
  // 페이지 스플릿이 아니라 가로 툴바 — 로고·액션이 사이드바로 표기되면 안 된다.
  const logo = { type: 'FRAME', id: 'logo', name: 'Frame 2', width: 120, height: 64, children: [{ type: 'VECTOR', id: 'li', name: 'Vector 1' }] };
  const actions = { type: 'FRAME', id: 'act', name: 'Frame 3', width: 160, height: 64, children: [{ type: 'VECTOR', id: 'ai', name: 'Vector 2' }] };
  const bar = { type: 'FRAME', id: 'bar', name: 'Top Bar', layoutMode: 'HORIZONTAL', width: 1440, height: 64, children: [logo, actions] };
  const { changes } = await renameSelection([bar], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.notEqual(after.get('logo'), 'bar-aside');
  assert.notEqual(after.get('act'), 'bar-aside');
});

test('renameSelection — HTML 랜드마크 section: 페이지 중간 블록(3개 초과) → section', async () => {
  installFigma();
  const mk = (id, vid) => ({ type: 'FRAME', id, name: 'Frame', children: [{ type: 'VECTOR', id: vid, name: 'Vector' }] });
  const page = {
    type: 'FRAME', id: 'page', name: 'Frame 1', layoutMode: 'VERTICAL',
    children: [mk('hd', 'v0'), mk('s1', 'v1'), mk('s2', 'v2'), mk('s3', 'v3'), mk('ft', 'v4')],
  };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('hd'), 'header');
  assert.equal(after.get('ft'), 'footer');
  assert.equal(after.get('s1'), 'section'); // total>3 → 가운데 블록은 section
  assert.equal(after.get('s2'), 'section');
  assert.equal(after.get('s3'), 'section');
});

test('renameSelection — HTML 시맨틱 article: 피드(리스트) 안의 카드형 항목 → article', async () => {
  installFigma();
  const card = (id) => ({
    type: 'FRAME', id, name: 'Frame', width: 300, height: 120,
    cornerRadius: 8, fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'TEXT', id: id + 't', name: 'Title', characters: '제목' },
      { type: 'VECTOR', id: id + 'i', name: 'Vector' },
    ],
  });
  const feed = {
    type: 'FRAME', id: 'feed', name: 'Frame 1', layoutMode: 'VERTICAL',
    children: [card('a1'), card('a2'), card('a3')],
  };
  const { changes } = await renameSelection([feed], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('feed'), 'list'); // 반복 카드 컨테이너 → list
  assert.equal(after.get('a1'), 'list-article'); // 리스트 안 카드형 → article(맥락 list), item/header 아님
  assert.equal(after.get('a2'), 'list-article');
});

test('renameSelection — 카드 크롬이 있으면 figure보다 card 우선', async () => {
  installFigma();
  const card = {
    type: 'FRAME', id: 'card', name: 'Frame 1',
    cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'RECTANGLE', id: 'im', name: 'Rectangle 1', width: 200, height: 120, fills: [{ type: 'IMAGE', visible: true }] },
      { type: 'TEXT', id: 'cap', name: 'Caption', characters: '설명' },
    ],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [card] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('card'), 'card'); // 라운드+채움 → card(figure 아님)
});

test('renameSelection — 칩: 작은 알약형 버튼 → chip', async () => {
  installFigma();
  const chip = {
    type: 'FRAME', id: 'chip', name: 'Frame 1', layoutMode: 'HORIZONTAL',
    cornerRadius: 12, width: 60, height: 24, fills: [{ type: 'SOLID', visible: true }],
    children: [{ type: 'TEXT', id: 'ct', name: 'Label', characters: '태그' }],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [chip] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('chip'), 'chip'); // 높이 24 + 알약형 → chip(button 아님)
});

test('renameSelection — 리스트: 오토레이아웃+유사 반복 자식 3개↑ → list, 자식 → item', async () => {
  installFigma();
  const mkRow = (id) => ({
    type: 'FRAME', id, name: 'Frame', width: 300, height: 48,
    children: [{ type: 'TEXT', id: id + 't', name: 't', characters: 'x' }],
  });
  const list = {
    type: 'FRAME', id: 'list', name: 'Frame 1', layoutMode: 'VERTICAL',
    children: [mkRow('r1'), mkRow('r2'), mkRow('r3')],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [list] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('list'), 'list'); // 반복 아이템 컨테이너 → list
  assert.equal(after.get('r1'), 'list-item'); // 리스트 직속 컨테이너 자식 → item(맥락 list)
});

test('renameSelection — 일반 레이아웃은 plain 역할명으로 정리하되 맥락은 자식에게 통과(card-image)', async () => {
  installFigma();
  const img = { type: 'RECTANGLE', id: 'img', name: 'Rectangle 1', width: 100, height: 100, fills: [{ type: 'IMAGE', visible: true }] };
  const wrapper = { type: 'FRAME', id: 'wrap', name: 'Frame 8', children: [img] }; // 단일 자식 → wrapper 폴백
  const card = {
    type: 'FRAME', id: 'card', name: 'Frame 1',
    cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }],
    children: [wrapper, { type: 'TEXT', id: 'tt', name: 'Title', characters: 'x' }],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [card] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('card'), 'card'); // 카드는 정규화
  // 사진 하나를 담은 상자는 media(ia-v4 §4.4 B3 — B.24에서 바뀜, 전에는 plain wrapper). 맥락은 그대로 통과.
  assert.equal(after.get('wrap'), 'card-media');
  assert.equal(after.get('img'), 'card-image'); // 맥락(card)이 media를 통과해 손주에 전파
});

test('renameSelection — 필드: 세로 스택 라벨+입력박스 → field', async () => {
  installFigma();
  const field = {
    type: 'FRAME', id: 'field', name: 'Frame 1', layoutMode: 'VERTICAL',
    children: [
      { type: 'TEXT', id: 'lb', name: 'Label', characters: '이메일' },
      { type: 'RECTANGLE', id: 'box', name: 'Rectangle 1', width: 240, height: 40, strokes: [{ type: 'SOLID', visible: true }] },
    ],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [field] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('field'), 'field'); // 라벨+입력박스 세로 스택 → field
});

test('renameSelection — 스냅샷 토큰 베낌(line-height-150-percent-px)도 교체', async () => {
  installFigma();
  const frame = { type: 'FRAME', id: 'f', name: 'line-height-150-percent-px', children: [] };
  // #7b: depth0 루트는 보존이므로 대상을 루트 아래에 둔다.
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [frame] };
  const { changes, nodes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  // 역할은 container(토큰 베낌 이름에 끌려가지 않음). S-2b: 구조 폴백은 이름으로 쓰지 않으므로 이름은 그대로 두고 역할만 기록한다
  assert.equal(after.has('f'), false);
  assert.equal(nodes.find((n) => n.id === 'f').role, 'container');
});

test('renameSelection(#7b) — 선택 루트 컨테이너는 기본명이어도 보존, 자식은 정돈(맥락 누수 없음)', async () => {
  installFigma();
  const icon = { type: 'VECTOR', id: 'ic', name: 'Vector 1' };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 1', children: [icon] }; // 기본명 루트
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.has('root'), false); // depth0 루트는 기본명이어도 보존
  assert.equal(root.name, 'Frame 1');
  assert.equal(after.get('ic'), 'icon'); // 'Frame 1' 맥락이 'frame-icon'으로 새지 않음
});

test('renameSelection(#7b) — 인스턴스 서브트리는 통째 스킵(자식 미순회)', async () => {
  installFigma();
  const innerIcon = { type: 'VECTOR', id: 'inner', name: 'Vector 1' }; // 인스턴스 내부 → 불변
  const inst = { type: 'INSTANCE', id: 'inst', name: 'Button', children: [innerIcon] };
  const looseIcon = { type: 'VECTOR', id: 'loose', name: 'Vector 2' };
  const root = { type: 'FRAME', id: 'root', name: 'card', children: [inst, looseIcon] }; // 의미명 루트

  const { changes, nodes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const ids = new Set(changes.map((c) => c.id));
  assert.equal(ids.has('inner'), false); // 인스턴스 내부 미변경
  assert.equal(innerIcon.name, 'Vector 1');
  assert.equal(ids.has('loose'), true); // 인스턴스 밖은 정돈(card-icon)
  // 트리(nodes)에도 인스턴스 자식은 포함되지 않음(순회 중단), 인스턴스 자신은 맥락으로 표시
  assert.equal(nodes.some((n) => n.id === 'inner'), false);
  assert.equal(nodes.some((n) => n.id === 'inst'), true);
});

test('renameSelection — 입력: field 맥락의 입력 상자 → input', async () => {
  installFigma();
  const field = {
    type: 'FRAME', id: 'field', name: 'Frame 1', layoutMode: 'VERTICAL',
    children: [
      { type: 'TEXT', id: 'lb', name: 'Label', characters: '이메일' },
      { type: 'RECTANGLE', id: 'box', name: 'Rectangle 1', width: 240, height: 40, strokes: [{ type: 'SOLID', visible: true }] },
    ],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [field] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('field'), 'field');
  assert.equal(after.get('box'), 'field-input'); // 예전엔 border로 떨어지던 자리
});

test('renameSelection — 입력: 맥락 없는 테두리형 상자는 button 유지(아웃라인 버튼 보호)', async () => {
  installFigma();
  // 채움 없는 넓은 테두리 상자는 텍스트 입력과 아웃라인 버튼이 구조적으로 같다.
  // field 맥락이 없으면 button으로 둔다 — 세컨더리 버튼이 전부 input이 되는 쪽이 훨씬 나쁘다.
  const cancel = {
    type: 'FRAME', id: 'cancel', name: 'Frame 1', layoutMode: 'HORIZONTAL',
    cornerRadius: 24, width: 320, height: 48,
    strokes: [{ type: 'SOLID', visible: true }], // 채움 없이 외곽선만
    children: [{ type: 'TEXT', id: 'ct', name: 'Label', characters: '취소' }],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [cancel] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('cancel'), 'button');
});

test('renameSelection — 입력: 채움이 있으면 여전히 button(오검출 방지)', async () => {
  installFigma();
  const btn = {
    type: 'FRAME', id: 'btn', name: 'Frame 1', layoutMode: 'HORIZONTAL',
    cornerRadius: 6, width: 280, height: 44,
    fills: [{ type: 'SOLID', visible: true }],
    strokes: [{ type: 'SOLID', visible: true }],
    children: [{ type: 'TEXT', id: 't', name: 'Label', characters: '전송' }],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [btn] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('btn'), 'button');
});

test('renameSelection — 썸네일: 카드 맥락의 작은 이미지 → thumbnail, 큰 이미지는 image', async () => {
  installFigma();
  const mkCard = (id, imgId, w, h) => ({
    type: 'FRAME', id, name: 'Frame X', width: 320, height: 400,
    cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'RECTANGLE', id: imgId, name: 'Rectangle 1', width: w, height: h, fills: [{ type: 'IMAGE', visible: true }] },
      { type: 'TEXT', id: id + 't', name: 'Title', characters: '제목' },
    ],
  });
  const root = {
    type: 'FRAME', id: 'root', name: 'Frame 0',
    children: [mkCard('c1', 'small', 64, 64), mkCard('c2', 'big', 320, 240)],
  };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('small'), 'card-thumbnail'); // 64px 미리보기
  assert.equal(after.get('big'), 'card-image'); // 카드 폭을 채우는 전면 이미지는 image
});

test('renameSelection — 썸네일: 카드 맥락이 아니면 image 유지', async () => {
  installFigma();
  const img = { type: 'RECTANGLE', id: 'img', name: 'Rectangle 1', width: 64, height: 64, fills: [{ type: 'IMAGE', visible: true }] };
  const root = { type: 'FRAME', id: 'root', name: 'Desktop', children: [img] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('img'), 'image'); // 카드/항목 맥락 없음 → thumbnail 아님
});

test('renameSelection — 오버레이/모달: 풀블리드 반투명 → overlay, 그 위 패널 → modal', async () => {
  installFigma();
  const scrim = {
    type: 'RECTANGLE', id: 'scrim', name: 'Rectangle 1', width: 1440, height: 900,
    fills: [{ type: 'SOLID', visible: true, opacity: 0.5 }],
  };
  const panel = {
    type: 'FRAME', id: 'panel', name: 'Frame 2', width: 480, height: 320,
    cornerRadius: 16, fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'TEXT', id: 'pt', name: 'Title', characters: '확인' },
      { type: 'VECTOR', id: 'pi', name: 'Vector 1' },
    ],
  };
  const page = { type: 'FRAME', id: 'page', name: 'Desktop', width: 1440, height: 900, children: [scrim, panel] };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('scrim'), 'overlay'); // 부모를 덮는 반투명 면
  assert.equal(after.get('panel'), 'modal'); // 오버레이 뒤 컨테이너 → card 아님
});

test('renameSelection — 모달: 배경막 뒤라도 전폭 header는 modal 아님', async () => {
  installFigma();
  const scrim = {
    type: 'RECTANGLE', id: 'scrim', name: 'Rectangle 1', width: 1440, height: 900,
    fills: [{ type: 'SOLID', visible: true, opacity: 0.5 }],
  };
  const header = {
    type: 'FRAME', id: 'hd', name: 'Frame 2', width: 1440, height: 72,
    fills: [{ type: 'SOLID', visible: true }],
    children: [{ type: 'VECTOR', id: 'hi', name: 'Vector 1' }],
  };
  const panel = {
    type: 'FRAME', id: 'panel', name: 'Frame 3', width: 480, height: 320,
    cornerRadius: 16, fills: [{ type: 'SOLID', visible: true }],
    children: [{ type: 'VECTOR', id: 'pi', name: 'Vector 2' }],
  };
  const page = { type: 'FRAME', id: 'page', name: 'Desktop', width: 1440, height: 900, children: [scrim, header, panel] };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('scrim'), 'overlay');
  assert.equal(after.get('panel'), 'modal'); // 인셋 패널만 modal
  assert.notEqual(after.get('hd'), 'modal'); // 전폭이라 패널 아님
});

test('renameSelection — 오버레이: 패널 없는 반투명 배경은 overlay 아님', async () => {
  installFigma();
  // 장식용 틴트 워시 — 위에 얹힌 패널이 없으면 배경막으로 보지 않는다.
  const wash = {
    type: 'RECTANGLE', id: 'wash', name: 'Rectangle 1', width: 1440, height: 900,
    fills: [{ type: 'SOLID', visible: true, opacity: 0.6 }],
  };
  const hero = {
    type: 'FRAME', id: 'hero', name: 'Frame 2', width: 1200, height: 700,
    fills: [{ type: 'SOLID', visible: true }],
    children: [{ type: 'VECTOR', id: 'hv', name: 'Vector 1' }],
  };
  const page = { type: 'FRAME', id: 'page', name: 'Desktop', width: 1440, height: 900, children: [wash] };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  assert.equal(new Map(changes.map((c) => [c.id, c.after])).get('wash'), 'background');
  // 그라데이션 워시는 패널이 뒤따라도 배경막이 아니다(단색 스크림만 인정).
  const gradPage = {
    type: 'FRAME', id: 'gp', name: 'Desktop', width: 1440, height: 900,
    children: [{ ...wash, id: 'grad', fills: [{ type: 'GRADIENT_LINEAR', visible: true, opacity: 0.6 }] }, hero],
  };
  const r2 = await renameSelection([gradPage], { apply: true, maxDepth: 3 });
  const after2 = new Map(r2.changes.map((c) => [c.id, c.after]));
  assert.notEqual(after2.get('grad'), 'overlay');
  assert.notEqual(after2.get('hero'), 'modal');
});

test('renameSelection — 오버레이: 불투명한 풀블리드 면은 overlay 아님', async () => {
  installFigma();
  const bg = {
    type: 'RECTANGLE', id: 'bg', name: 'Rectangle 1', width: 1440, height: 900,
    fills: [{ type: 'SOLID', visible: true }], // 반투명 아님
  };
  const page = { type: 'FRAME', id: 'page', name: 'Desktop', width: 1440, height: 900, children: [bg] };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('bg'), 'background');
});

test('renameSelection — 프로그레스: 알약형 트랙 + 채움 바 → progress / indicator', async () => {
  installFigma();
  const bar = {
    type: 'FRAME', id: 'bar', name: 'Frame 1', width: 200, height: 8, cornerRadius: 4,
    fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'RECTANGLE', id: 'fillbar', name: 'Rectangle 1', width: 120, height: 8, fills: [{ type: 'SOLID', visible: true }] },
    ],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [bar] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('bar'), 'progress'); // card/wrapper 아님
  assert.equal(after.get('fillbar'), 'progress-indicator'); // 얇은 막대지만 divider 아님
});

test("renameSelection — 프로그레스: 'Progress' 이름의 섹션 아래 아무 색 자식이나 indicator가 되진 않음", async () => {
  installFigma();
  // 맥락만으로 indicator를 인정하면 여기 큰 사각형이 indicator가 된다 — 형태 조건으로 막는다.
  const box = { type: 'RECTANGLE', id: 'box', name: 'Rectangle 1', width: 200, height: 200, fills: [{ type: 'SOLID', visible: true }] };
  const root = { type: 'FRAME', id: 'root', name: 'Progress', children: [box] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('box'), 'progress-background'); // indicator 아님
});

test('renameSelection — 상태: 아바타 곁 작은 원 → status', async () => {
  installFigma();
  const avatar = { type: 'ELLIPSE', id: 'av', name: 'Ellipse 1', width: 40, height: 40, fills: [{ type: 'IMAGE', visible: true }] };
  const dot = { type: 'ELLIPSE', id: 'dot', name: 'Ellipse 2', width: 10, height: 10, fills: [{ type: 'SOLID', visible: true }] };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [avatar, dot] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('av'), 'avatar');
  assert.equal(after.get('dot'), 'status'); // 아바타 형제 없으면 background로 떨어질 자리
});

test('renameSelection — 상태: 아바타 형제가 없으면 status 아님', async () => {
  installFigma();
  const dot = { type: 'ELLIPSE', id: 'dot', name: 'Ellipse 1', width: 10, height: 10, fills: [{ type: 'SOLID', visible: true }] };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [dot] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('dot'), 'background');
});

/* ---- 리뷰 회귀: 순회 범위 · 검출기 게이팅 (실제 치수를 가진 픽스처) ---- */

test('renameSelection — 메인 컴포넌트·컴포넌트 세트·잠긴 서브트리는 통째로 건드리지 않음', async () => {
  installFigma();
  const inner = { type: 'VECTOR', id: 'ci', name: 'LeadingIcon' };
  const comp = { type: 'COMPONENT', id: 'comp', name: 'Button/Primary', children: [inner] };
  const setKid = { type: 'VECTOR', id: 'csi', name: 'Vector 2' };
  const set = { type: 'COMPONENT_SET', id: 'set', name: 'Button', children: [setKid] };
  const lockedKid = { type: 'VECTOR', id: 'lk', name: 'Vector 1' };
  const locked = { type: 'FRAME', id: 'lock', name: 'Locked Group', locked: true, children: [lockedKid] };
  const root = { type: 'FRAME', id: 'root', name: 'card', children: [comp, set, locked] };
  const { changes, nodes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const ids = new Set(changes.map((c) => c.id));
  assert.equal(ids.has('ci'), false); // 메인 컴포넌트 내부 → 모든 인스턴스에 전파되므로 불가침
  assert.equal(inner.name, 'LeadingIcon');
  assert.equal(ids.has('csi'), false);
  assert.equal(setKid.name, 'Vector 2');
  assert.equal(ids.has('lk'), false);
  assert.equal(lockedKid.name, 'Vector 1');
  assert.equal(nodes.some((n) => n.id === 'ci'), false); // 순회 자체를 하지 않음
  assert.equal(nodes.some((n) => n.id === 'csi'), false);
  assert.equal(nodes.some((n) => n.id === 'lk'), false);
});

test('renameSelection — 페이지 섹션 스택은 list가 아니라 랜드마크로', async () => {
  installFigma();
  const mk = (id, h) => ({
    type: 'FRAME', id, name: 'Frame', width: 1440, height: h,
    children: [{ type: 'VECTOR', id: id + 'v', name: 'Vector' }],
  });
  const page = {
    type: 'FRAME', id: 'page', name: 'Desktop', width: 1440, height: 3400, layoutMode: 'VERTICAL',
    children: [mk('s1', 600), mk('s2', 700), mk('s3', 800), mk('s4', 650), mk('s5', 650)],
  };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.has('page'), false); // 선택 루트 이름 보존(list로 덮이지 않음)
  assert.equal(after.get('s1'), 'header'); // 보존된 루트가 맥락(보이는 이름에서는 뗌 — IA v4 §4.4)
  assert.equal(after.get('s5'), 'footer');
  assert.equal(after.get('s2'), 'section');
});

test('Layer Renamer rules — full-page roots and regions use canonical names in visual order', async () => {
  installFigma();
  const footer = {
    type: 'FRAME', id: 'footer', name: 'Frame 3', x: 0, y: 1100, width: 1200, height: 80, children: [],
  };
  const header = {
    type: 'FRAME', id: 'header', name: 'Frame 1', x: 0, y: 0, width: 1200, height: 80, children: [],
  };
  const content = {
    type: 'FRAME', id: 'content', name: 'Frame 2', x: 0, y: 80, width: 1200, height: 900, children: [],
  };
  const page = {
    type: 'FRAME',
    id: 'page',
    name: 'main-landing',
    x: 0,
    y: 0,
    width: 1200,
    height: 1200,
    layoutMode: 'VERTICAL',
    // 오토레이아웃은 레이어 순서가 곧 화면 순서(LR-D3) — 실물처럼 y와 순서를 맞춘다.
    children: [header, content, footer],
    parent: { type: 'PAGE' },
  };

  const { changes } = await renameSelectionCore([page], {
    apply: false,
    maxDepth: 8,
  });
  const after = new Map(changes.map((change) => [change.id, change.after]));
  assert.equal(after.get('page'), 'HomeIndex');
  assert.equal(after.get('header'), 'Header');
  assert.equal(after.get('content'), 'Content');
  assert.equal(after.get('footer'), 'Footer');
  assert.equal(page.name, 'main-landing');
});

test('Layer Renamer rules — semantic controls are PascalCase and text names stay unchanged', async () => {
  installFigma();
  const label = { type: 'TEXT', id: 'label', name: 'Label text', characters: 'Continue' };
  const button = {
    type: 'FRAME',
    id: 'button',
    name: 'Frame 1',
    layoutMode: 'HORIZONTAL',
    cornerRadius: 8,
    fills: [{ type: 'SOLID', visible: true }],
    children: [label],
  };
  const section = {
    type: 'FRAME',
    id: 'section',
    name: 'Frame 0',
    layoutMode: 'VERTICAL',
    children: [button],
  };

  const { changes, nodes } = await renameSelection([section], {
    apply: false,
    maxDepth: 8,
    strategy: 'layer-renamer',
  });
  const after = new Map(changes.map((change) => [change.id, change.after]));
  assert.equal(after.get('section'), 'Section');
  assert.equal(after.get('button'), 'Button');
  assert.equal(after.has('label'), false);
  assert.equal(label.name, 'Label text');
  assert.equal(nodes.find((node) => node.id === 'button').role, 'button');
});

test('Layer Renamer rules — card numbering follows visual order', async () => {
  installFigma();
  const card = (id, y) => ({
    type: 'FRAME',
    id,
    name: 'Frame',
    x: 0,
    y,
    width: 300,
    height: 180,
    cornerRadius: 12,
    fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'TEXT', id: `${id}-title`, name: 'Text', characters: 'Title' },
      { type: 'RECTANGLE', id: `${id}-image`, name: 'Rectangle', width: 30, height: 30, fills: [{ type: 'SOLID', visible: true }] },
    ],
  });
  const lower = card('lower', 200);
  const upper = card('upper', 20);
  const grid = {
    type: 'FRAME',
    id: 'grid',
    name: 'card-grid',
    // 자유 배치 — 위치로 순서를 정한다(LR-D3. 오토레이아웃이면 레이어 순서 그대로).
    width: 600,
    height: 400,
    children: [lower, upper],
  };

  const { changes } = await renameSelectionCore([grid], { apply: false, maxDepth: 8 });
  const after = new Map(changes.map((change) => [change.id, change.after]));
  assert.equal(after.get('grid'), 'CardGrid');
  assert.equal(after.get('upper'), 'Card 1');
  assert.equal(after.get('lower'), 'Card 2');
});

/* ---------- Layer Renamer — 번호 갈래 · 시각 순서 · 맨 위 역할 (IA v4 §4.4 LR-D2–LR-D4 · B.78) ---------- */

const lrCard = (id, y, x = 0) => ({
  type: 'FRAME', id, name: 'Frame', x, y, width: 300, height: 120, cornerRadius: 12,
  fills: [{ type: 'SOLID', visible: true }],
  effects: [{ type: 'DROP_SHADOW', visible: true }],
  children: [
    { type: 'TEXT', id: `${id}-a`, name: 'Text', characters: 'Title', x: 16, y: 16, width: 60, height: 16 },
    { type: 'TEXT', id: `${id}-b`, name: 'Text', characters: 'Body', x: 16, y: 40, width: 60, height: 16 },
  ],
});
const lrRule = (id, y) => ({ type: 'RECTANGLE', id, name: 'Rectangle', x: 0, y, width: 300, height: 1, fills: [{ type: 'SOLID', visible: true }] });
const lrAfter = async (root) => {
  const { changes, nodes } = await renameSelectionCore([root], { apply: false, maxDepth: 8 });
  return { after: new Map(changes.map((c) => [c.id, c.after])), nodes };
};

test('LR-D3 — 번호는 같은 갈래끼리: 구분선 사이 카드도 Card 1 · 2 · 3', async () => {
  installFigma();
  const list = {
    type: 'FRAME', id: 'list', name: 'Frame', x: 0, y: 0, width: 300, height: 400, layoutMode: 'VERTICAL',
    children: [lrCard('c1', 0), lrRule('d1', 121), lrCard('c2', 122), lrRule('d2', 243), lrCard('c3', 244)],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame', x: 0, y: 0, width: 400, height: 500, layoutMode: 'VERTICAL', children: [list] };
  const { after } = await lrAfter(root);
  assert.deepEqual(['c1', 'c2', 'c3'].map((id) => after.get(id)), ['Card 1', 'Card 2', 'Card 3']);
  assert.equal(after.get('d1'), 'Divider');
});

test('LR-D3 — 오토레이아웃 가로 줄은 레이어 순서(키가 달라 y가 달라도 섞이지 않음)', async () => {
  installFigma();
  const row = {
    type: 'FRAME', id: 'row', name: 'Frame', x: 0, y: 0, width: 528, height: 20, layoutMode: 'HORIZONTAL',
    children: [
      { type: 'TEXT', id: 't', name: 'Text', characters: '5곳', x: 0, y: 2, width: 19, height: 16 },
      { type: 'FRAME', id: 'spacer', name: 'spacer', x: 153, y: 9.5, width: 331, height: 1, children: [] },
      { type: 'FRAME', id: 'tail', name: 'Frame', x: 492, y: 0, width: 36, height: 20, layoutMode: 'HORIZONTAL', children: [] },
    ],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame', x: 0, y: 0, width: 560, height: 100, layoutMode: 'VERTICAL', children: [row] };
  const { after, nodes } = await lrAfter(root);
  assert.equal(after.has('spacer'), false); // 구조 낱말 이름은 지킴(LR-D7)
  assert.equal(after.get('tail'), 'Spacer'); // 빈 상자 · 하나뿐이라 번호 없음(LR-D5 · LR-D6)
  const order = nodes.filter((n) => n.parentId === 'row').map((n) => n.id);
  assert.deepEqual(order, ['t', 'spacer', 'tail']); // 트리 줄 순서는 레이어 패널 순서(오토레이아웃은 배열 순서 — B.97 PO-D1)
});

test('LR-D3 — 자유 배치는 세로 범위로 줄을 묶고 줄 안은 왼쪽부터', async () => {
  installFigma();
  // 윗줄: 왼쪽 카드(y 10) · 오른쪽 카드(y 0 — 더 위지만 같은 줄). 아랫줄: 카드 하나(y 200).
  const grid = {
    type: 'FRAME', id: 'grid', name: 'Frame', x: 0, y: 0, width: 700, height: 400,
    children: [lrCard('low', 200, 0), lrCard('right', 0, 340), lrCard('left', 10, 0)],
  };
  const { after } = await lrAfter(grid);
  assert.equal(after.get('left'), 'Card 1');
  assert.equal(after.get('right'), 'Card 2');
  assert.equal(after.get('low'), 'Card 3');
});

test('LR-D4 — 카드 하나를 골라 정리하면 Card · 역할 card (section 아님)', async () => {
  installFigma();
  const card = lrCard('solo', 0);
  card.name = '상품 카드';
  const { after, nodes } = await lrAfter(card);
  assert.equal(after.get('solo'), 'Card'); // 사람 이름(한글)도 바꾼다(LR-D2) · 맨 위는 번호 없음
  assert.equal(nodes.find((n) => n.id === 'solo').role, 'card');
});

test('LR-D4 — 반복 목록 루트는 Article 그대로(list는 고신뢰 갈래를 타지 않음)', async () => {
  installFigma();
  const list = {
    type: 'FRAME', id: 'feed', name: 'Frame', x: 0, y: 0, width: 300, height: 400, layoutMode: 'VERTICAL',
    children: [lrCard('a', 0), lrCard('b', 130), lrCard('c', 260)],
  };
  const { after } = await lrAfter(list);
  assert.equal(after.get('feed'), 'Article');
});

test('LR-D2 — 사람 이름도 바꾸고 적용 때 dsKept를 지운다', async () => {
  installFigma();
  const pd = { dsKept: '상품 카드' };
  const card = { ...lrCard('k', 0), name: '상품 카드', getPluginData: (k) => pd[k] ?? '', setPluginData: (k, v) => { if (v) pd[k] = v; else delete pd[k]; } };
  const { changes } = await renameSelectionCore([card], { apply: true, maxDepth: 8 });
  assert.equal(changes.find((c) => c.id === 'k').after, 'Card');
  assert.equal(card.name, 'Card');
  assert.equal(pd.dsKept, undefined);
  assert.equal(pd.dsRole, 'card');
});

/* ---------- Layer Renamer 덧붙임 — 다크 모드 프레임 실기 (IA v4 §4.4 LR-D5–LR-D10 · B.78) ---------- */

/** 다크 모드 창 시안을 본뜬 픽스처(head · cols · 토큰 줄 n개 · Toast · foot). */
function darkModePanel(n = 3) {
  const fill = [{ type: 'SOLID', visible: true }];
  const T = (id, name, x = 0, y = 0) => ({ type: 'TEXT', id, name, characters: name, x, y, width: 60, height: 16, fontSize: 13 });
  const spacer = (id) => ({ type: 'FRAME', id, name: 'spacer', layoutMode: 'HORIZONTAL', width: 100, height: 1, fills: [], strokes: [], children: [] });
  const swatch = (id, name, x) => ({
    type: 'FRAME', id, name, layoutMode: 'HORIZONTAL', x, y: 0, width: 110, height: 18, fills: [], strokes: [],
    children: [{ type: 'ELLIPSE', id: id + '-dot', name: 'dot', width: 10, height: 10, fills: fill, strokes: [] }, T(id + '-t', 'gray/50', 16, 1)],
  });
  const tokenRow = (i) => ({
    type: 'FRAME', id: `tok${i}`, name: `bg/token-${i}`, layoutMode: 'HORIZONTAL', width: 526, height: 28, fills: [], strokes: [],
    children: [T(`tok${i}-t`, `bg/token-${i}`), spacer(`tok${i}-sp`), swatch(`tok${i}-l`, 'light', 300), swatch(`tok${i}-d`, 'dark', 400)],
  });
  const head = { type: 'FRAME', id: 'head', name: 'head', layoutMode: 'HORIZONTAL', width: 526, height: 24, fills: [], strokes: [],
    children: [{ type: 'INSTANCE', id: 'chev', name: 'Icon/chevron-left', width: 16, height: 16 }, T('head-t', '다크 모드', 24, 1)] };
  const pill = { type: 'FRAME', id: 'pill', name: 'Dark pill', layoutMode: 'HORIZONTAL', width: 132, height: 22, cornerRadius: 4, fills: fill, strokes: [],
    children: [T('pill-t', 'Dark', 8, 3)] };
  const cols = { type: 'FRAME', id: 'cols', name: 'cols', layoutMode: 'HORIZONTAL', width: 526, height: 22, fills: [], strokes: [],
    children: [T('cols-a', 'Semantic 11개'), spacer('cols-sp'), T('cols-b', 'Light', 300), pill] };
  const body = { type: 'FRAME', id: 'body', name: 'body', layoutMode: 'VERTICAL', width: 558, height: 442, fills: [], strokes: [],
    children: [head, cols, ...Array.from({ length: n }, (_, i) => tokenRow(i + 1))] };
  const toast = { type: 'FRAME', id: 'toast', name: 'Toast', layoutMode: 'HORIZONTAL', width: 268, height: 50, cornerRadius: 8, fills: fill, strokes: [],
    effects: [{ type: 'DROP_SHADOW', visible: true }],
    children: [{ type: 'INSTANCE', id: 'chk', name: 'Icon/check-green', x: 0, y: 0, width: 16, height: 16 },
      { type: 'FRAME', id: 'copy', name: 'copy', layoutMode: 'VERTICAL', x: 24, y: 0, width: 220, height: 30, fills: [], strokes: [], children: [T('c1', '연결했어요'), T('c2', '그대로 뒀어요', 0, 16)] }] };
  const icons = { type: 'FRAME', id: 'f1', name: 'Frame 1', layoutMode: 'HORIZONTAL', width: 37, height: 16, fills: [], strokes: [],
    children: [{ type: 'INSTANCE', id: 'x', name: 'Icon/close', width: 16, height: 16 }, { type: 'INSTANCE', id: 'm', name: 'Icon/minus', width: 16, height: 16 }] };
  return { type: 'FRAME', id: 'panel', name: '다크 모드', layoutMode: 'VERTICAL', width: 560, height: 600, fills: fill, strokes: [], children: [icons, body, toast] };
}

test('LR-D5–D10 — 다크 모드 프레임: 구조 낱말 지킴 · 토큰 줄 Row N · Dot · Chip · Toast · Row', async () => {
  installFigma();
  const { after, nodes } = await lrAfter(darkModePanel(3));
  for (const id of ['head', 'cols', 'body', 'copy', 'tok1-sp', 'cols-sp', 'tok1-l-dot']) assert.equal(after.has(id), false, id); // 이름 그대로(LR-D7)
  assert.deepEqual(['tok1', 'tok2', 'tok3'].map((id) => after.get(id)), ['Row 1', 'Row 2', 'Row 3']); // head · cols는 세지 않음(LR-D6)
  assert.equal(after.get('tok1-l'), 'Row 1');
  assert.equal(after.get('tok1-d'), 'Row 2');
  assert.equal(after.get('pill'), 'Chip'); // LR-D9
  assert.equal(after.has('toast'), false); // Toast 판정 = 지금 이름(LR-D10)
  assert.equal(nodes.find((n) => n.id === 'toast').role, 'toast');
  assert.equal(after.get('f1'), 'Row'); // 하나뿐이라 번호 없음
  assert.equal(nodes.find((n) => n.id === 'tok1-l-dot').role, 'swatch'); // dot은 이름만 지킴 · 역할 swatch(LR-D8)
  assert.equal(nodes.find((n) => n.id === 'body').role !== undefined, true); // 지킨 노드도 역할 기록
});

test('LR-D8 — 기본명 작은 색 원은 Dot, 사각형은 Swatch · 큰 채움은 Background', async () => {
  installFigma();
  const fill = [{ type: 'SOLID', visible: true }];
  const root = { type: 'FRAME', id: 'r', name: 'Frame', layoutMode: 'HORIZONTAL', width: 300, height: 40, fills: [], strokes: [], children: [
    { type: 'ELLIPSE', id: 'e', name: 'Ellipse 3', width: 10, height: 10, fills: fill, strokes: [] },
    { type: 'RECTANGLE', id: 'q', name: 'Rectangle 2', width: 14, height: 14, fills: fill, strokes: [] },
    { type: 'RECTANGLE', id: 'big', name: 'Rectangle 9', width: 200, height: 40, fills: fill, strokes: [] },
  ] };
  const { after } = await lrAfter(root);
  assert.equal(after.get('e'), 'Dot');
  assert.equal(after.get('q'), 'Swatch');
  assert.equal(after.get('big'), 'Background');
});

test('LR-D7 — 낱말이 둘 이상이면 지키지 않음 · 대소문자는 무시', async () => {
  installFigma();
  const box = (id, name) => ({ type: 'FRAME', id, name, layoutMode: 'VERTICAL', width: 100, height: 100, fills: [], strokes: [],
    children: [{ type: 'TEXT', id: id + 't', name: 'T', characters: 'a', width: 10, height: 10 }, { type: 'TEXT', id: id + 'u', name: 'U', characters: 'b', width: 10, height: 10 }, { type: 'FRAME', id: id + 'f', name: 'Frame', width: 10, height: 10, fills: [{ type: 'SOLID', visible: true }], children: [] }] });
  const root = { type: 'FRAME', id: 'r', name: 'Frame', layoutMode: 'HORIZONTAL', width: 400, height: 100, fills: [], strokes: [], children: [box('a', 'Header'), box('b', 'head-left')] };
  const { after } = await lrAfter(root);
  assert.equal(after.has('a'), false);
  assert.equal(after.has('b'), true);
});

/* ---------- Layer Renamer 덧붙임 — 화면 안 블록 어휘 (IA v4 §4.4 LR-D15–LR-D18 · B.82) ---------- */

/** B.81 실기 질문 목록 항목을 본뜬 픽스처(Footer[좋아요 수 · 꼬리표 2] · Text[제목 · 본문 · 24×18 도형 아이콘] · Sep). */
function questionItem() {
  const fill = [{ type: 'SOLID', visible: true }];
  const T = (id, characters, x, y, fontSize = 13, w = 60) => ({ type: 'TEXT', id, name: characters, characters, x, y, width: w, height: fontSize + 4, fontSize });
  const R = (id, name, x, y, w, h, extra = {}) => ({ type: 'RECTANGLE', id, name, x, y, width: w, height: h, fills: fill, strokes: [], ...extra });
  const like = { type: 'FRAME', id: 'like', name: 'Badge', x: 0, y: 5, width: 35, height: 26, cornerRadius: 6, fills: fill, strokes: [], children: [
    { type: 'FRAME', id: 'like-n', name: 'Frame 58', layoutMode: 'HORIZONTAL', x: 6, y: 5, width: 12, height: 16, fills: [], strokes: [], children: [T('like-t', '35', 0, 0, 12, 12)] },
    { type: 'VECTOR', id: 'like-ic', name: 'arr/arr003', x: 20, y: 6, width: 14, height: 14 },
  ] };
  const tag = (id, x, w, label) => ({ type: 'FRAME', id, name: 'Badge', layoutMode: 'HORIZONTAL', x, y: 5, width: w, height: 26, cornerRadius: 6, fills: fill, strokes: [],
    children: [T(id + '-t', label, 8, 5, 12, w - 16)] });
  const footer = { type: 'GROUP', id: 'footer', name: 'Footer', x: 0, y: 412, width: 580, height: 36, children: [like, tag('tag1', 400, 72, 'Metronic'), tag('tag2', 480, 80, '2 Answers')] };
  const icon = { type: 'FRAME', id: 'ic', name: 'arr/arr002', x: 556, y: 0, width: 24, height: 18, fills: [], strokes: [], children: [
    R('ic-a', 'Rectangle 350', 2, -1, 20, 20, { cornerRadius: 20 }), R('ic-b', 'Rectangle 354', 9, 8, 5, 2), R('ic-c', 'Rectangle 359', 9, 12, 2, 2),
  ] };
  const text = { type: 'GROUP', id: 'text', name: 'Text', x: 0, y: 0, width: 580, height: 380, children: [
    T('q', 'How to use Metronic with Django Framework?', 0, 0, 18, 500), T('b', 'I’ve been doing some ajax request…', 0, 40, 13, 580), icon,
  ] };
  const sep = { type: 'GROUP', id: 'sep', name: 'Sep', x: 0, y: 396, width: 580, height: 1, children: [R('sep-a', 'Line', 0, 0, 580, 1), R('sep-b', 'Line', 0, 0, 290, 1)] };
  const item = { type: 'GROUP', id: 'item', name: 'Item 6', x: 0, y: 0, width: 581, height: 448, children: [footer, text, sep] };
  return { type: 'FRAME', id: 'root', name: 'Frame 1', layoutMode: 'VERTICAL', width: 640, height: 500, fills: fill, strokes: [], children: [item] };
}

test('LR-D15–D18 — 질문 목록 항목: Title · Badge · Chip 28 · 도형 아이콘 Icon(안쪽 그대로) · Footer 그대로', async () => {
  installFigma();
  const { after, nodes } = await lrAfter(questionItem());
  assert.equal(after.get('text'), 'Title'); // LR-D15
  assert.equal(nodes.find((n) => n.id === 'text').role, 'text-group');
  assert.equal(after.get('ic'), 'Icon'); // LR-D18
  for (const id of ['ic-a', 'ic-b', 'ic-c']) assert.equal(nodes.some((n) => n.id === id), false, id); // 안쪽은 트리에도 없음
  assert.equal(after.has('like'), false); // 원래 이름도 Badge
  assert.equal(nodes.find((n) => n.id === 'like').role, 'badge'); // LR-D16
  assert.equal(after.get('like-n'), 'Row');
  assert.equal(after.get('like-ic'), 'Icon');
  assert.equal(after.get('tag1'), 'Chip'); // LR-D17 — 26px
  assert.equal(after.get('tag2'), 'Chip');
  assert.equal(after.has('footer'), false); // LR-D7
  assert.equal(after.get('sep'), 'Group'); // 형제 Group 하나뿐 — 번호 없음(LR-D6)
});

test('LR-D15 — 아이콘이 둘이면 Title 아님', async () => {
  installFigma();
  const root = questionItem();
  const text = root.children[0].children[1];
  text.children.push({ type: 'VECTOR', id: 'v2', name: 'Vector', x: 520, y: 0, width: 16, height: 16 });
  const { after } = await lrAfter(root);
  assert.notEqual(after.get('text'), 'Title');
});

test('LR-D16 — 직속 글자 + 아이콘 단추는 Button · LR-D17 — 높이 29면 Chip 아님', async () => {
  installFigma();
  const fill = [{ type: 'SOLID', visible: true }];
  const btn = { type: 'FRAME', id: 'btn', name: 'Frame 2', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 90, height: 26, cornerRadius: 6, fills: fill, strokes: [],
    children: [{ type: 'VECTOR', id: 'bv', name: 'Vector', x: 8, y: 6, width: 14, height: 14 }, { type: 'TEXT', id: 'bt', name: 'Like', characters: 'Like', x: 26, y: 5, width: 40, height: 16, fontSize: 12 }] };
  const tall = { type: 'FRAME', id: 'tall', name: 'Frame 3', layoutMode: 'HORIZONTAL', x: 100, y: 0, width: 72, height: 29, cornerRadius: 6, fills: fill, strokes: [],
    children: [{ type: 'TEXT', id: 'tt', name: 'Tag', characters: 'Tag', x: 8, y: 6, width: 40, height: 16, fontSize: 12 }] };
  const root = { type: 'FRAME', id: 'r', name: 'Frame', layoutMode: 'HORIZONTAL', width: 300, height: 40, fills: [], strokes: [], children: [btn, tall] };
  const { after } = await lrAfter(root);
  assert.equal(after.get('btn'), 'Button');
  assert.notEqual(after.get('tall'), 'Chip');
});

test('LR-D18 — 맨 위 아이콘 프레임은 Icon(벡터 · 도형 모두), legacy는 그대로', async () => {
  installFigma();
  const vec = { type: 'FRAME', id: 'vi', name: 'Frame 9', width: 24, height: 24, fills: [], strokes: [], children: [{ type: 'VECTOR', id: 'vi-v', name: 'Vector', width: 20, height: 20 }] };
  assert.equal((await lrAfter(vec)).after.get('vi'), 'Icon');
  const root = questionItem();
  const shape = root.children[0].children[1].children[2];
  shape.parent = { type: 'FRAME' };
  assert.equal((await lrAfter(shape)).after.get('ic'), 'Icon');
});

test('LR-D15–D18 — legacy 결과는 그대로', async () => {
  installFigma();
  const { changes } = await renameSelection([questionItem()], { apply: false });
  assert.equal(changes.map((c) => `${c.id}:${c.after}`).join(' '),
    'like:card tag1:button tag2:button ic-a:background ic-b:divider ic-c:divider sep-a:divider sep-b:divider');
});

/* ---------- Layer Renamer 덧붙임 — 반복 항목 · Profile · 섹션 (IA v4 §4.4 LR-D19–LR-D21 · B.83) ---------- */

/** B.82 실기 2차 섹션(5236:17047)을 줄여 본뜬 픽스처 — 압축 표기 [type, id, name, x, y, w, h, {l r f s h k t}, kids]. */
function b83Section() {
  const dec = (a, parentLm) => {
    const [type, id, name, x, y, width, height, ...rest] = a;
    const e = rest.find((r) => r && !Array.isArray(r)) ?? {};
    const kids = rest.find(Array.isArray);
    const n = { type, id, name, x, y, width, height, fills: (e.f ?? '').split('').filter((c) => c !== '-').map((c, i, all) => ({ type: c === 'I' ? 'IMAGE' : 'SOLID', visible: true })), strokes: e.s ? [{ type: 'SOLID', visible: true }] : [] };
    if (e.l) n.layoutMode = e.l === 'H' ? 'HORIZONTAL' : 'VERTICAL';
    if (e.r) n.cornerRadius = e.r;
    if (e.h) n.visible = false;
    if (e.k) n.locked = true;
    if (type === 'TEXT') { n.characters = e.t; n.fontSize = e.z ?? 13; }
    if (kids) n.children = kids.map((k) => dec(k, n.layoutMode));
    return n;
  };
  const T = (id, t, x, y, w, h, z = 13) => ['TEXT', id, t, x, y, w, h, { f: 'S', t, z }];
  const wrap = (id, t, x, y, w, h, z) => ['FRAME', id, `Row ${id}`, x, y, w, h, { l: 'H' }, [T(id + 't', t, 0, 0, w, h, z)]];
  const question = (i, y, withIcon = true) => ['GROUP', `q${i}`, `Group ${i}`, 429, y, 581, 160, [
    ['GROUP', `q${i}sep`, 'Group', 430, y + 159, 580, 1, [['RECTANGLE', `q${i}sepr`, 'Divider', 430, y + 159, 580, 1, { s: 1 }]]],
    ['GROUP', `q${i}foot`, 'Footer', 430, y + 110, 580, 36, [
      ['FRAME', `q${i}chip`, 'Chip', 898, y + 115, 72, 26, { l: 'H', r: 4, f: 'S' }, [T(`q${i}ct`, 'Metronic', 11, 5, 50, 16, 11)]],
      ['GROUP', `q${i}au`, 'Group', 430, y + 110, 123, 36, [
        wrap(`q${i}w1`, '24 minutes ago', 469, y + 129, 84, 17, 11), wrap(`q${i}w2`, 'James Hunt', 469, y + 110, 71, 18, 12),
        ['GROUP', `q${i}la`, 'Group', 430, y + 112, 32, 32, { h: 1 }, [['RECTANGLE', `q${i}lab`, 'Background', 430, y + 112, 32, 32, { r: 6, f: 'S' }], ['FRAME', `q${i}las`, 'Stack', 441, y + 120, 10, 16, { l: 'V' }, [T(`q${i}lat`, 'S', 0, 0, 10, 16, 15)]]]],
        ['RECTANGLE', `q${i}ph`, 'Thumbnail', 430, y + 112, 32, 32, { r: 6, f: 'I' }]]]]],
    ['GROUP', `q${i}title`, 'Title', 429, y, 581, 75, [T(`q${i}b`, 'Body text', 429, y + 31, 581, 44), ...(withIcon ? [['FRAME', `q${i}ic`, 'Icon', 841, y + 1, 24, 24, { f: '-S' }, [['RECTANGLE', `q${i}ica`, 'Rectangle 350', 2, 2, 20, 20, { r: 20, f: 'S' }], ['VECTOR', `q${i}icb`, 'Vector 2', 7, 16, 9, 12, { f: 'S' }]]]] : []), T(`q${i}h`, 'Heading', 429, y, 440, 29, 18)]]]];
  const page = (i, x, t) => ['GROUP', `pg${i}`, `Group ${i}`, x, 1325, 31, 31, [['RECTANGLE', `pg${i}b`, 'Background', x, 1325, 31, 31, { r: 6, f: 'S' }], T(`pg${i}t`, t, x + 13, 1334, 5, 14, 14)]];
  const cat = (i, y, hidden) => ['GROUP', `cat${i}`, `Group ${i}`, 175, y, 189, 21, hidden ? { h: 1 } : {}, [wrap(`cat${i}n`, String(i * 7), 342, y + 2, 22, 18, 12), wrap(`cat${i}l`, `Category ${i}`, 175, y, 120, 21, 14)]];
  const data = ['SECTION', 'sec', 'B.81 빌드', 0, 0, 3000, 1600, [['FRAME', 'card', 'Card', 30, 80, 1500, 1500, { r: 15, f: 'S' }, [
    ['GROUP', 'right', 'Right', 1050, 134, 300, 822, { k: 1 }, [['FRAME', 'rnt', 'Notable Tutorials', 1050, 596, 300, 360, { r: 9, f: 'S', s: 1 }, [['GROUP', 'ri', 'Item 5', 29, 285, 236, 40, [wrap('rit', 'How to', 55, 285, 210, 40)]]]]]],
    ['GROUP', 'qlist', 'Group 2', 429, 136, 581, 1220, [
      ['GROUP', 'pager', 'Group 7', 592, 1325, 256, 31, [page(1, 592, '1'), page(2, 633, '2'), page(3, 674, '3'), page(4, 715, '4'), page(5, 756, '5'), page(7, 817, '17'), ['GROUP', 'pg6', 'Group 6', 794, 1336, 15, 14, [T('pg6t', '..', 794, 1336, 15, 14, 14)]]]],
      ...[1, 2, 3, 4, 5, 6].map((i) => question(i, 200 + (i - 1) * 180, i !== 1)),
      ['GROUP', 'qhead', 'Header', 430, 136, 580, 38, [['FRAME', 'ask', 'Button', 884, 136, 126, 38, { l: 'H', r: 6, f: 'S' }, [T('askt', 'Ask Question', 16, 9, 94, 20, 14)]], T('qht', 'All Questions (6,234)', 430, 140, 206, 33, 22)]]]],
    ['GROUP', 'side', 'Group 1', 160, 130, 230, 1226, [['RECTANGLE', 'sdiv', 'Divider', 389, 134, 1, 1222, { f: 'S' }],
      ['GROUP', 'cats', 'Group 2', 175, 518, 189, 450, [['GROUP', 'more', 'Group 11', 175, 960, 109, 20, [wrap('morew', 'More Categories', 175, 960, 109, 20)]],
        ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => cat(i, 557 + (i - 1) * 40, i >= 7)), wrap('catsh', 'CATEGORIES', 175, 518, 78, 18, 12)]],
      ['GROUP', 'acts', 'Group 3', 175, 1000, 189, 120, [cat(11, 1040), cat(12, 1080), cat(13, 1120)]]]],
    ['FRAME', 'hdr', 'Header', 0, 0, 1500, 94, { f: 'S' }, [['GROUP', 'hello', 'Group 5', 1110, 30, 90, 34, [
      ['GROUP', 'hla', 'Group 2', 1158, 28, 38, 38, { h: 1 }, [['RECTANGLE', 'hlab', 'Background', 1158, 28, 38, 38, { r: 4, f: 'S' }], T('hlat', 'S', 1172, 35, 11, 24, 18)]],
      ['RECTANGLE', 'hph', 'Thumbnail', 1168, 31, 32, 32, { r: 6, f: 'I' }], T('hn', 'Richard', 1110, 46, 48, 18, 12), T('hh', 'Hello', 1128, 30, 30, 18, 12)]]]]]]]];
  const sec = dec(data);
  sec.parent = { type: 'PAGE' };
  return sec;
}

test('LR-D19–D21 — 실기 섹션: 섹션 이름 그대로 · 반복 항목 Item · List · Profile · Avatar · 잠긴 열 그대로', async () => {
  installFigma();
  const { after, nodes } = await lrAfter(b83Section());
  assert.equal(after.has('sec'), false); // LR-D21
  assert.equal(nodes.find((n) => n.id === 'sec').role, undefined); // LR-D14 ⓐ — 역할 기록 없음
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((i) => after.get(`q${i}`)), [1, 2, 3, 4, 5, 6].map((i) => `Item ${i}`)); // LR-D19
  assert.equal(after.has('qlist'), false); // 머리말 · 페이지 번호가 함께 — List 아님(번호 Group 2 그대로)
  assert.equal(after.get('q2au'), 'Profile'); // LR-D20
  assert.equal(after.get('q2ph'), 'Avatar');
  assert.equal(after.has('q2la'), false); // 숨은 글자 아바타는 그대로(B.89 LR-D60 — 예전 Avatar)
  assert.deepEqual([after.get('q2w1'), after.get('q2w2')], ['Row 1', 'Row 2']); // 글자 감싸개는 Row 그대로
  assert.equal(after.get('hello'), 'Profile');
  assert.equal(after.get('hph'), 'Avatar');
  assert.equal(after.get('pager'), 'Pagination'); // B.85 LR-D31 — 숫자 칸 1–5 · 줄임 칸 .. · 17(예전 List)
  assert.deepEqual([1, 2, 3, 4, 5, 7].map((i) => after.get(`pg${i}`)), ['Item 1', 'Item 2', 'Item 3', 'Item 4', 'Item 5', 'Item 6']);
  assert.equal(after.get('pg6'), 'Ellipsis'); // B.85 LR-D35 — 줄임 칸
  assert.deepEqual([1, 5, 6].map((i) => after.get(`cat${i}`)), ['Item 1', 'Item 5', 'Item 6']); // 숨은 줄(7–10)은 그대로 · 번호에서 빠짐(B.89 LR-D60)
  for (const i of [7, 8, 9, 10]) assert.equal(after.has(`cat${i}`), false, `cat${i}`);
  assert.equal(after.get('cats'), 'Group'); // 아닌 자식 2개(More · 제목)
  assert.equal(after.get('acts'), 'List');
  for (const id of ['right', 'rnt', 'ri', 'rit']) assert.equal(after.has(id), false, id); // 잠긴 Right — 안쪽 그대로
});

test('LR-D19 — 다시 정리해도 List · Item · Profile 그대로', async () => {
  installFigma();
  const sec = b83Section();
  const first = await lrAfter(sec);
  const rename = (n) => { if (first.after.has(n.id)) n.name = first.after.get(n.id); (n.children ?? []).forEach(rename); };
  rename(sec);
  const again = await lrAfter(sec);
  assert.equal(again.after.size, 0, JSON.stringify([...again.after]));
});

test('LR-D19–D21 — legacy 결과는 섹션 · 반복 항목에서 그대로', async () => {
  installFigma();
  const { changes } = await renameSelection([b83Section()], { apply: false });
  for (const id of ['q1', 'cat1', 'acts', 'q2au', 'hello']) assert.notEqual(changes.find((c) => c.id === id)?.after, id === 'acts' ? 'List' : 'Item');
});

/* ---------- Tab · ButtonGroup 역할 (IA v4 §4.4 LR-D11–LR-D13 · B.81) ---------- */
const tbFill = [{ type: 'SOLID', visible: true }];
const tbText = (id, s, x = 0) => ({ type: 'TEXT', id, name: s, characters: s, x, y: 0, width: 40, height: 16 });
/** 탭 칸(글자 1 + 덧붙임). */
const tbCell = (id, x, extra = {}, kids = []) => ({ type: 'FRAME', id, name: 'Frame', layoutMode: 'VERTICAL', x, y: 0, width: 80, height: 40, fills: [], strokes: [], paddingLeft: 12, paddingRight: 12, children: [tbText(id + 't', extra.label ?? 'Tab', 12), ...kids], ...extra });
const tbStrip = (id, x, y, w, h, extra = {}) => ({ type: 'RECTANGLE', id, name: 'Rectangle', x, y, width: w, height: h, fills: tbFill, strokes: [], ...extra });
const tbBtn = (id, x, filled = true, extra = {}) => ({ type: 'FRAME', id, name: 'Frame', layoutMode: 'HORIZONTAL', x, y: 0, width: 100, height: 40, cornerRadius: 8, fills: filled ? tbFill : [], strokes: filled ? [] : tbFill, children: [tbText(id + 't', 'OK')], ...extra });
const tbTextBtn = (id, x) => ({ type: 'FRAME', id, name: 'Frame', layoutMode: 'HORIZONTAL', x, y: 0, width: 60, height: 40, fills: [], strokes: [], paddingLeft: 8, paddingRight: 8, children: [tbText(id + 't', 'Link')] });
/** 가운데 세로 프레임 한 겹으로 감싸 정리(맨 위 판정과 떼어 보기). */
const tbWrap = (child) => ({ type: 'FRAME', id: 'W', name: 'Frame', layoutMode: 'VERTICAL', x: 0, y: 0, width: 400, height: 300, fills: [], strokes: [], children: [child] });
const tbRun = async (root, apply = false) => {
  const { changes, nodes } = await renameSelectionCore([root], { apply, maxDepth: 8 });
  return { after: new Map(changes.map((c) => [c.id, c.after])), role: (id) => nodes.find((n) => n.id === id)?.role };
};

test('LR-D11 · LR-D12 — 밑줄 탭: 칸 안 띠 → Tabs · Tab N · 밑줄 Divider(바닥선도 Divider)', async () => {
  installFigma();
  const row = { type: 'FRAME', id: 'U', name: 'Frame 12', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 320, height: 42, fills: [], strokes: [], children: [
    tbCell('a', 0, {}, [tbStrip('s', 0, 38, 48, 3)]), tbCell('b', 80), tbCell('c', 160), tbCell('d', 240),
    { type: 'LINE', id: 'base', name: 'Line', x: 0, y: 41, width: 320, height: 0, fills: [], strokes: tbFill, layoutPositioning: 'ABSOLUTE' },
  ] };
  const { after, role } = await tbRun(tbWrap(row));
  assert.equal(after.get('U'), 'Tabs');
  assert.equal(role('U'), 'tabs');
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => after.get(id)), ['Tab 1', 'Tab 2', 'Tab 3', 'Tab 4']);
  assert.equal(role('a'), 'tab');
  assert.equal(after.get('s'), 'Divider'); // TB-D5 — Indicator 아님(지금은 Input)
  assert.equal(role('s'), 'divider');
  assert.equal(after.get('base'), 'Divider');
});

test('LR-D11 — 칸 밖 짧은 띠 하나가 한 칸 아래 · 자유 배치 → Tabs, 띠는 Divider', async () => {
  installFigma();
  const cell = (id, x) => ({ ...tbCell(id, x), layoutMode: 'HORIZONTAL' });
  const row = { type: 'FRAME', id: 'O', name: 'Frame', x: 0, y: 0, width: 240, height: 42, fills: [], strokes: [], children: [cell('a', 0), cell('b', 80), cell('c', 160), tbStrip('s', 90, 40, 60, 2)] };
  const { after } = await tbRun(tbWrap(row));
  assert.equal(after.get('O'), 'Tabs');
  assert.deepEqual(['a', 'b', 'c'].map((id) => after.get(id)), ['Tab 1', 'Tab 2', 'Tab 3']);
  assert.equal(after.get('s'), 'Divider');
});

test('LR-D11 — 세그먼트: 트랙 안 한 칸만 채움 → SegmentedControl(B.86 LR-D39) · 트랙 없으면 링크 + CTA 줄은 ButtonGroup', async () => {
  installFigma();
  const cell = (id, x, extra = {}) => ({ ...tbCell(id, x), layoutMode: 'HORIZONTAL', height: 32, ...extra });
  const seg = { type: 'FRAME', id: 'S', name: 'Frame 8', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 240, height: 36, cornerRadius: 18, fills: tbFill, strokes: [], children: [cell('a', 0, { cornerRadius: 16, fills: tbFill }), cell('b', 80), cell('c', 160)] };
  let r = await tbRun(tbWrap(seg));
  assert.equal(r.after.get('S'), 'SegmentedControl'); // B.86 전 Tabs
  assert.deepEqual(['a', 'b', 'c'].map((id) => r.after.get(id)), ['Segment 1', 'Segment 2', 'Segment 3']);
  installFigma();
  const nav = { type: 'FRAME', id: 'N', name: 'Frame', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 240, height: 40, fills: [], strokes: [], children: [tbTextBtn('l1', 0), tbTextBtn('l2', 60), tbBtn('b', 130)] };
  r = await tbRun(tbWrap(nav));
  assert.equal(r.after.get('N'), 'ButtonGroup'); // 지금 Nav
  assert.equal(r.after.get('l1'), 'Button'); // 지금 Item 1 — 부모가 nav가 아니게 됨
});

test('LR-D11 — 탭 아님: 헤더 안 · 이름 gnb · 숫자 칸 · 돌린 세로선 · 모든 칸 버튼', async () => {
  installFigma();
  const tabRow = (id, name = 'Frame') => ({ type: 'FRAME', id, name, layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 240, height: 42, fills: [], strokes: [], children: [tbCell(id + 'a', 0, {}, [tbStrip(id + 's', 0, 38, 48, 3)]), tbCell(id + 'b', 80), tbCell(id + 'c', 160)] });
  // 헤더 안(맥락 header): 페이지 1440×900 · 첫 블록 header
  const header = { type: 'FRAME', id: 'H', name: 'Frame', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 1440, height: 64, fills: [], strokes: [], children: [tabRow('h')] };
  const body = { type: 'FRAME', id: 'B', name: 'Frame', layoutMode: 'VERTICAL', x: 0, y: 64, width: 1440, height: 836, fills: [], strokes: [], children: [] };
  const foot = { type: 'FRAME', id: 'F', name: 'Frame', layoutMode: 'VERTICAL', x: 0, y: 900, width: 1440, height: 100, fills: [], strokes: [], children: [] };
  const page = { type: 'FRAME', id: 'P', name: 'Frame', layoutMode: 'VERTICAL', x: 0, y: 0, width: 1440, height: 1000, fills: [], strokes: [], children: [header, body, foot] };
  let r = await tbRun(page);
  assert.equal(r.role('H'), 'header');
  assert.notEqual(r.role('h'), 'tabs');
  installFigma();
  r = await tbRun(tbWrap(tabRow('g', 'gnb')));
  assert.notEqual(r.role('g'), 'tabs'); // 이름 힌트 nav
  installFigma();
  const digits = { type: 'FRAME', id: 'D', name: 'Frame', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 240, height: 36, cornerRadius: 4, fills: tbFill, strokes: [], children: [
    { ...tbCell('d1', 0, { label: '1', cornerRadius: 4, fills: tbFill }), layoutMode: 'HORIZONTAL' }, { ...tbCell('d2', 80, { label: '2' }), layoutMode: 'HORIZONTAL' }, { ...tbCell('d3', 160, { label: '3' }), layoutMode: 'HORIZONTAL' }] };
  r = await tbRun(tbWrap(digits));
  assert.notEqual(r.role('D'), 'tabs'); // 페이지 번호
  installFigma();
  const cell = (id, x) => ({ ...tbCell(id, x), layoutMode: 'HORIZONTAL' });
  const toggle = { type: 'FRAME', id: 'T', name: 'Frame', x: 0, y: 0, width: 160, height: 40, fills: [], strokes: [], children: [cell('ta', 0), cell('tb', 80),
    { type: 'LINE', id: 'tv', name: 'Line', x: 80, y: 30, width: 20, height: 0, rotation: -90, fills: [], strokes: tbFill }] };
  r = await tbRun(tbWrap(toggle));
  assert.notEqual(r.role('T'), 'tabs'); // 돌린 세로선은 활성 띠 아님
  installFigma();
  const allBtn = { type: 'FRAME', id: 'A', name: 'Frame', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 300, height: 40, fills: [], strokes: [], children: [tbBtn('x', 0, true), tbBtn('y', 100, false), tbBtn('z', 200, false)] };
  r = await tbRun(tbWrap(allBtn));
  assert.equal(r.after.get('A'), 'ButtonGroup');
});

test('LR-D13 — ButtonGroup: 가로 · 세로 · 버튼 인스턴스 / 아님: 글자 버튼만 · 칩만 · 5개', async () => {
  installFigma();
  const grp = (id, lm, kids) => ({ type: 'FRAME', id, name: 'Frame', layoutMode: lm, x: 0, y: 0, width: 300, height: lm === 'VERTICAL' ? 100 : 40, fills: [], strokes: [], children: kids });
  let r = await tbRun(tbWrap(grp('H', 'HORIZONTAL', [tbBtn('x', 0, false), tbBtn('y', 112, true)])));
  assert.equal(r.after.get('H'), 'ButtonGroup');
  assert.equal(r.role('H'), 'button-group');
  assert.equal(r.after.get('x'), 'Button');
  installFigma();
  r = await tbRun(tbWrap(grp('V', 'VERTICAL', [tbBtn('x', 0, true), { ...tbTextBtn('y', 0), y: 52 }])));
  assert.equal(r.after.get('V'), 'ButtonGroup');
  installFigma();
  r = await tbRun(tbWrap(grp('I', 'HORIZONTAL', [{ type: 'INSTANCE', id: 'i1', name: 'Button', x: 0, y: 0, width: 100, height: 40 }, { type: 'INSTANCE', id: 'i2', name: 'Button', x: 112, y: 0, width: 100, height: 40 }])));
  assert.equal(r.after.get('I'), 'ButtonGroup');
  installFigma();
  r = await tbRun(tbWrap(grp('L', 'HORIZONTAL', [tbTextBtn('a', 0), tbTextBtn('b', 60)])));
  assert.notEqual(r.role('L'), 'button-group');
  installFigma();
  const chip = (id, x) => ({ ...tbBtn(id, x), width: 60, height: 24, cornerRadius: 12 });
  r = await tbRun(tbWrap(grp('C', 'HORIZONTAL', [chip('a', 0), chip('b', 70)])));
  assert.notEqual(r.role('C'), 'button-group');
  installFigma();
  r = await tbRun(tbWrap(grp('M', 'HORIZONTAL', [0, 1, 2, 3, 4].map((i) => tbBtn('m' + i, i * 60)))));
  assert.notEqual(r.role('M'), 'button-group');
});

test('LR-D13 · LR-D17 — 높이 26 채움 글자 단추 줄은 B.81대로 ButtonGroup › Button(혼자면 Chip)', async () => {
  installFigma();
  const grp = { type: 'FRAME', id: 'G', name: 'Frame', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 300, height: 26, fills: [], strokes: [], children: [0, 1, 2].map((i) => ({ ...tbBtn('g' + i, i * 90), width: 80, height: 26, cornerRadius: 4 })) };
  let r = await tbRun(tbWrap(grp));
  assert.equal(r.after.get('G'), 'ButtonGroup');
  for (const id of ['g0', 'g1', 'g2']) assert.equal(r.role(id), 'button', id); // 지금(병합 직후) Chip
  installFigma();
  r = await tbRun(tbWrap({ ...tbBtn('s', 0), width: 80, height: 26, cornerRadius: 4 }));
  assert.equal(r.after.get('s'), 'Chip');
});

test('LR-D4 ①′ — 맨 위로 고른 탭 줄 · 버튼 묶음', async () => {
  installFigma();
  const seg = { type: 'FRAME', id: 'S', name: 'Segmented', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 240, height: 36, cornerRadius: 18, fills: tbFill, strokes: [], children: [
    { ...tbCell('a', 0), layoutMode: 'HORIZONTAL', height: 32, cornerRadius: 16, fills: tbFill }, { ...tbCell('b', 80), layoutMode: 'HORIZONTAL', height: 32 }] };
  let r = await tbRun(seg);
  assert.equal(r.after.get('S'), 'SegmentedControl'); // B.86 — 이름 `Segmented`가 힌트(LR-D44), 전에는 Tabs
  assert.deepEqual(['a', 'b'].map((id) => r.after.get(id)), ['Segment 1', 'Segment 2']);
  installFigma();
  const bg = { type: 'FRAME', id: 'G', name: 'Footer buttons', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 212, height: 40, fills: [], strokes: [], children: [tbBtn('x', 0, false), tbBtn('y', 112, true)] };
  r = await tbRun(bg);
  assert.equal(r.after.get('G'), 'ButtonGroup');
});

test('LR-D12 — 적용 모드: 칸 이름이 먼저 바뀌어도 칸 안 밑줄은 Divider · 역할 기록', async () => {
  installFigma();
  const pd = new Map();
  const withPd = (n) => { const store = {}; pd.set(n.id, store); n.getPluginData = (k) => store[k] ?? ''; n.setPluginData = (k, v) => { store[k] = v; }; (n.children ?? []).forEach(withPd); return n; };
  const row = withPd({ type: 'FRAME', id: 'U', name: 'Frame', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 240, height: 42, fills: [], strokes: [], children: [tbCell('a', 0, {}, [tbStrip('s', 0, 38, 48, 3)]), tbCell('b', 80), tbCell('c', 160)] });
  const root = withPd(tbWrap(row));
  const { after } = await tbRun(root, true);
  assert.equal(after.get('s'), 'Divider');
  assert.equal(pd.get('U').dsRole, 'tabs');
  assert.equal(pd.get('a').dsRole, 'tab');
  assert.equal(pd.get('s').dsRole, 'divider');
});

test('LR-D13 — 판넬 적용의 역할 되읽기: ButtonGroup → button-group', () => {
  const store = {};
  const node = { getPluginData: (k) => store[k] ?? '', setPluginData: (k, v) => { store[k] = v; } };
  assert.equal(writeRoleFromName(node, 'ButtonGroup'), true);
  assert.equal(store.dsRole, 'button-group');
});

/* ---------- B.81 실기 보강 — Metronic8 실구조(TB-D7–TB-D10′) ---------- */
const mtS = (r, g, b, o) => [{ type: 'SOLID', visible: true, color: { r, g, b }, ...(o != null ? { opacity: o } : {}) }];
const mtHid = [{ type: 'SOLID', visible: false, color: { r: 0, g: 0, b: 0 } }];
const mtT = (id, s, x, y, w, h) => ({ type: 'TEXT', id, name: s, characters: s, x, y, width: w, height: h, fontSize: 12 });
const mtIcon = (id, x, y, w = 18) => ({ type: 'FRAME', id, name: 'Svg Icon', x, y, width: w, height: w, fills: mtHid, strokes: [], children: [{ type: 'VECTOR', id: id + 'v', name: 'Path', x: 4, y: 4, width: w - 8, height: w - 8, fills: mtS(0.2, 0.6, 1) }] });
/** 위젯 글자만 탭(A) — 선택 배경 RECT + 글자 셋. */
const mtPill = (nm = 'Group 7', n = 3) => ({ type: 'GROUP', id: 'P', name: nm, x: 380, y: 34, width: 170, height: 34, children: [
  { type: 'RECTANGLE', id: 'Pbg', name: 'Rectangle', x: 497, y: 34, width: 53, height: 34, cornerRadius: 6, fills: mtS(0.27, 0.31, 0.37), strokes: [] },
  mtT('Pd', 'Day', 511, 42, 24, 18), mtT('Pw', 'Week', 448, 42, 35, 18), ...(n >= 3 ? [mtT('Pm', 'Month', 380, 42, 39, 18)] : [])] });
/** 메뉴 칸 탭(C) — 칸마다 VECTOR 배경(비활성은 레이어 불투명도 0.1) + 글자 + 화살표. */
const mtMenu = (nm = 'Group 3') => {
  const item = (id, x, w, label, active) => ({ type: 'GROUP', id, name: 'Item', x, y: 90, width: w, height: 50, children: [
    { type: 'VECTOR', id: id + 'r', name: 'Rectangle', x, y: 90, width: w, height: 50, fills: mtS(1, 1, 1), ...(active ? {} : { opacity: 0.1 }) },
    mtT(id + 't', label, x + 20, 105, label.length * 7, 20), ...(active ? [] : [mtIcon(id + 'i', x + w - 36, 105)])] });
  return { type: 'GROUP', id: 'M', name: nm, x: 80, y: 90, width: 420, height: 50, children: [item('M1', 80, 100, 'APP', true), item('M2', 190, 100, 'CRUD'), item('M3', 300, 100, 'PAGES'), item('M4', 400, 100, 'HELP')] };
};
/** 아이콘 칸 탭(D) — 칸마다 모서리 없는 RECT 배경(활성만 크고 색 다름) + 아이콘. */
const mtIconTabs = () => {
  const cell = (id, x, active) => ({ type: 'GROUP', id, name: 'Group', x, y: active ? 0 : 8, width: active ? 70 : 57, height: active ? 86 : 70, children: [
    { type: 'RECTANGLE', id: id + 'b', name: 'Rectangle', x, y: active ? 0 : 8, width: active ? 70 : 57, height: active ? 86 : 70, fills: active ? mtS(0.1, 0.1, 0.15) : mtS(0.17, 0.17, 0.25), strokes: [] },
    mtIcon(id + 'i', x + 16, 30, 24)] });
  return { type: 'GROUP', id: 'D', name: 'Group 12', x: 0, y: 0, width: 358, height: 86, children: [cell('D1', 0, true), cell('D2', 77), cell('D3', 144), cell('D4', 211), cell('D5', 278)] };
};
/** 아이콘 버튼(E) — 32×32 둥근 RECT + 아이콘. */
const mtIbtn = (id, nm, x, y = 0, fill = mtS(0.95, 0.96, 0.98)) => ({ type: 'GROUP', id, name: nm, x, y, width: 32, height: 32, children: [
  { type: 'RECTANGLE', id: id + 'b', name: 'Rectangle', x, y, width: 32, height: 32, cornerRadius: 6, fills: fill, strokes: [] }, mtIcon(id + 'i', x + 7, y + 7)] });

test('B.81 TB-D7 — 글자만 탭: 이름 Group이어도 Tabs, 글자 → Tab 1–3, 선택 배경 → Background · 글자 2개는 아님', async () => {
  installFigma();
  let r = await tbRun(tbWrap(mtPill()));
  assert.equal(r.after.get('P'), 'Tabs');
  assert.deepEqual(['Pm', 'Pw', 'Pd'].map((id) => r.after.get(id)), ['Tab 1', 'Tab 2', 'Tab 3']);
  assert.equal(r.role('Pd'), 'tab');
  assert.equal(r.after.get('Pbg'), 'Background');
  installFigma();
  r = await tbRun(tbWrap(mtPill('Group 7', 2)));
  assert.notEqual(r.role('P'), 'tabs'); // 제목 + 배지와 구분 못 함 — 한계
  assert.equal(r.after.get('Pd'), undefined);
});

test('B.81 TB-D7 — 적용: 글자 레이어 이름 · dsRole tab, 텍스트 스타일 label(글자 자신의 역할)', async () => {
  installFigma();
  const pd = new Map();
  const withPd = (n) => {
    n.getPluginData = (k) => pd.get(n.id)?.[k] ?? '';
    n.setPluginData = (k, v) => pd.set(n.id, { ...(pd.get(n.id) ?? {}), [k]: v });
    for (const c of n.children ?? []) withPd(c);
    return n;
  };
  const root = withPd(tbWrap(mtPill()));
  await tbRun(root, true);
  const day = root.children[0].children.find((k) => k.id === 'Pd');
  assert.equal(day.name, 'Tab 3');
  assert.equal(pd.get('Pd').dsRole, 'tab');
  const t = { ...day, fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'PIXELS', value: 18 }, letterSpacing: { unit: 'PIXELS', value: 0 }, textStyleId: '', parent: null };
  const { samples } = await scanTextStyles([t]);
  assert.equal(samples[0].uiRole, true);
});

test('B.81 TB-D8 — 이름 힌트 Tabs면 헤더 안도 글자만 탭 · 힌트 없는 헤더 줄은 아님', async () => {
  const page = (nm) => {
    const tabs = { ...mtPill(nm), x: 0, y: 15 };
    for (const k of tabs.children) k.y += 0;
    const header = { type: 'FRAME', id: 'H', name: 'Frame', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 1440, height: 64, fills: [], strokes: [], children: [tabs] };
    const body = { type: 'FRAME', id: 'B', name: 'Frame', layoutMode: 'VERTICAL', x: 0, y: 64, width: 1440, height: 836, fills: [], strokes: [], children: [] };
    const foot = { type: 'FRAME', id: 'F', name: 'Frame', layoutMode: 'VERTICAL', x: 0, y: 900, width: 1440, height: 100, fills: [], strokes: [], children: [] };
    return { type: 'FRAME', id: 'PG', name: 'Frame', layoutMode: 'VERTICAL', x: 0, y: 0, width: 1440, height: 1000, fills: [], strokes: [], children: [header, body, foot] };
  };
  installFigma();
  let r = await tbRun(page('Tabs'));
  assert.equal(r.role('H'), 'header');
  assert.equal(r.role('P'), 'tabs');
  assert.equal(r.after.get('Pd'), 'Tab 3');
  installFigma();
  r = await tbRun(page('Group 7'));
  assert.notEqual(r.role('P'), 'tabs');
  assert.equal(r.after.get('Pd'), undefined);
});

test('B.81 TB-D9 — 한 칸만 배경 색 다름: 메뉴 칸(레이어 불투명도) · 아이콘 칸(높이 86) → Tabs, 칸 배경 → Background', async () => {
  installFigma();
  let r = await tbRun(tbWrap(mtMenu()));
  assert.equal(r.after.get('M'), 'Tabs');
  assert.deepEqual(['M1', 'M2', 'M3', 'M4'].map((id) => r.after.get(id)), ['Tab 1', 'Tab 2', 'Tab 3', 'Tab 4']);
  assert.equal(r.after.get('M2r'), 'Background'); // 칸 크기 VECTOR가 Icon이던 것
  assert.equal(r.after.get('M2t'), undefined); // 칸 안 글자는 그대로
  installFigma();
  r = await tbRun(tbWrap(mtIconTabs()));
  assert.equal(r.after.get('D'), 'Tabs');
  assert.deepEqual(['D1', 'D2', 'D3', 'D4', 'D5'].map((id) => r.after.get(id)), ['Tab 1', 'Tab 2', 'Tab 3', 'Tab 4', 'Tab 5']);
  assert.equal(r.after.get('D2b'), undefined); // 아이콘 칸 안은 정리하지 않음
  // 칸 2개는 이 신호로 보지 않음
  installFigma();
  const two = mtMenu();
  two.children = two.children.slice(0, 2);
  r = await tbRun(tbWrap(two));
  assert.notEqual(r.role('M'), 'tabs');
});

test('B.81 TB-D10 — 그룹 아이콘 버튼 줄(3개 · 아이콘 프레임 크기 2개) → ButtonGroup › Button, 한 개만 색 달라도 Tabs 아님', async () => {
  installFigma();
  const row = (n, red = false) => ({ type: 'GROUP', id: 'R', name: 'Row 5', x: 0, y: 0, width: 42 * n - 10, height: 32, children: [
    mtIbtn('Rs', 'Button Settings', 0), mtIbtn('Re', 'Button Edit', 42), ...(n === 3 ? [mtIbtn('Rt', 'Button Trash', 84, 0, red ? mtS(1, 0.2, 0.2) : undefined)] : [])] });
  let r = await tbRun(tbWrap(row(3)));
  assert.equal(r.after.get('R'), 'ButtonGroup');
  assert.deepEqual(['Rs', 'Re', 'Rt'].map((id) => r.after.get(id)), ['Button', 'Button', 'Button']);
  installFigma();
  r = await tbRun(tbWrap(row(2)));
  assert.equal(r.after.get('R'), 'ButtonGroup');
  assert.deepEqual(['Rs', 'Re'].map((id) => r.after.get(id)), ['Button', 'Button']);
  installFigma();
  r = await tbRun(tbWrap(row(3, true)));
  assert.equal(r.after.get('R'), 'ButtonGroup'); // 5번 — 모두 아이콘 버튼 모양이면 탭 아님
});

test('B.81 TB-D10 — 표 한 열 버튼(간격 46)은 묶음 아님 · 들쭉날쭉한 간격도 아님', async () => {
  installFigma();
  const tbtn = (id, y) => ({ type: 'GROUP', id, name: 'Button', x: 0, y, width: 92, height: 34, children: [
    { type: 'RECTANGLE', id: id + 'b', name: 'Background', x: 0, y, width: 92, height: 34, cornerRadius: 6, fills: mtS(0.8, 0.97, 0.96), strokes: [] }, mtT(id + 't', 'View Offer', 15, y + 8, 63, 18)] });
  let r = await tbRun(tbWrap({ type: 'GROUP', id: 'C', name: 'Col 6', x: 0, y: 0, width: 92, height: 274, children: [tbtn('C1', 0), tbtn('C2', 80), tbtn('C3', 160), tbtn('C4', 240)] }));
  assert.notEqual(r.role('C'), 'button-group');
  installFigma();
  r = await tbRun(tbWrap({ type: 'GROUP', id: 'C', name: 'Col 6', x: 0, y: 0, width: 92, height: 120, children: [tbtn('C1', 0), tbtn('C2', 38), tbtn('C3', 86)] }));
  assert.notEqual(r.role('C'), 'button-group'); // 간격 4 · 14 — 차이 2 초과
  installFigma();
  r = await tbRun(tbWrap({ type: 'GROUP', id: 'C', name: 'Col 6', x: 0, y: 0, width: 92, height: 110, children: [tbtn('C1', 0), tbtn('C2', 38), tbtn('C3', 76)] }));
  assert.equal(r.after.get('C'), 'ButtonGroup'); // 세로 간격 4 고름 — 배경 버튼
  assert.equal(r.after.get('C2'), undefined); // 이미 Button
  assert.equal(r.role('C2'), 'button');
});

test('B.81 TB-D10′ — 혼자 있는 아이콘 버튼: 이름 힌트 button이면 Button, Button Trash · 이름 없는 타일은 Icon', async () => {
  for (const [nm, want, role] of [['Trash Button', 'Button', 'button'], ['Button', undefined, 'button'], ['Button Trash', 'Icon', 'icon'], ['Group 9', 'Icon', 'icon']]) {
    installFigma();
    const holder = { type: 'FRAME', id: 'X', name: 'Frame', layoutMode: 'VERTICAL', x: 0, y: 0, width: 200, height: 120, fills: [], strokes: [], children: [mtIbtn('I', nm, 0), mtT('xt', 'Caption text', 0, 40, 80, 16)] };
    const r = await tbRun(tbWrap(holder));
    assert.equal(r.after.get('I'), want, nm);
    assert.equal(r.role('I'), role, nm);
  }
});

/* ---------- 캔버스 화면은 Card 아님 (IA v4 §4.4 LR-D14 · CS-D1 · CS-D2 · B.81) ---------- */
/** Metronic 「B.81 빌드」 — Figma 섹션(부모 페이지) 안 1500×1500 화면 둘(모서리 15 · 0), 화면 안에 진짜 카드 하나. */
function csCanvas(cardName = 'Frame 1', withPd = false) {
  const fill = [{ type: 'SOLID', visible: true, color: { r: 1, g: 1, b: 1 } }];
  const pd = new Map();
  const T = (id, s, x, y) => ({ type: 'TEXT', id, name: s, characters: s, x, y, width: 60, height: 20 });
  const screen = (id, nm, x, r) => ({ type: 'FRAME', id, name: nm, x, y: 80, width: 1500, height: 1500, cornerRadius: r, fills: fill, strokes: [], children: [
    { type: 'FRAME', id: id + 'h', name: 'Header', x: 0, y: 0, width: 1500, height: 94, fills: fill, strokes: [], children: [T(id + 'h1', 'Logo', 20, 30), T(id + 'h2', 'Menu', 200, 30)] },
    { type: 'FRAME', id: id + 'k', name: 'Frame 9', x: 160, y: 130, width: 400, height: 300, cornerRadius: 12, fills: fill, strokes: [], children: [T(id + 'k1', 'Title', 20, 20), T(id + 'k2', 'Body', 20, 60)] },
    { type: 'GROUP', id: id + 'g', name: 'Group 2', x: 600, y: 136, width: 581, height: 1220, children: [
      { type: 'RECTANGLE', id: id + 'gr', name: 'Rectangle', x: 600, y: 136, width: 581, height: 1220, fills: fill }, T(id + 'gt', 'Main', 610, 140)] }] });
  const page = { type: 'PAGE', id: 'PG', name: 'Demos', children: [] };
  const sec = { type: 'SECTION', id: 'SEC', name: 'B.81 build', x: 0, y: 0, width: 3610, height: 1660, fills: [], children: [] };
  const a = screen('A', cardName, 2030, 15);
  const b = screen('B', 'Frame 2', 80, 0);
  const link = (n, parent) => {
    n.parent = parent;
    if (withPd) {
      n.getPluginData = (k) => pd.get(n.id)?.[k] ?? '';
      n.setPluginData = (k, v) => pd.set(n.id, { ...(pd.get(n.id) ?? {}), [k]: v });
    }
    for (const c of n.children ?? []) link(c, n);
  };
  sec.children = [a, b];
  page.children = [sec];
  link(sec, page);
  if (withPd) a.setPluginData('dsRole', 'card');
  return { sec, a, b };
}
const csRun = async (roots, strategy = 'layer-renamer') => {
  const { changes, nodes } = await renameSelection(roots, { apply: false, maxDepth: 3, strategy });
  return { after: new Map(changes.map((c) => [c.id, c.after])), role: (id) => nodes.find((n) => n.id === id)?.role };
};

test('LR-D14 — 섹션 안 화면 하나 · 여럿을 맨 위로: 모서리와 상관없이 페이지 이름(CS-D2)', async () => {
  installFigma();
  let c = csCanvas();
  let r = await csRun([c.a]);
  assert.equal(r.after.get('A'), 'SubPage'); // 지금 Card
  assert.notEqual(r.role('A'), 'card');
  assert.equal(r.after.get('Ak'), 'Card'); // 화면 안 카드는 그대로
  installFigma();
  c = csCanvas();
  r = await csRun([c.a, c.b]);
  assert.equal(r.after.get('A'), 'SubPage');
  assert.equal(r.after.get('B'), 'SubPage'); // 맨 위는 번호 없음 — 지금 Section
});

test('LR-D14 — 섹션째: 섹션 이름 그대로(CS-D4) · 화면은 페이지 이름 번호 없음(CS-D3) · 이름 Card여도', async () => {
  for (const [nm, pd] of [['Frame 1', false], ['Card', true]]) {
    installFigma();
    const c = csCanvas(nm, pd);
    const r = await csRun([c.sec]);
    assert.equal(r.after.get('SEC'), undefined, nm); // 지금 SubPage
    assert.equal(r.role('SEC'), undefined, nm);
    assert.equal(r.after.get('B'), 'SubPage', nm); // 지금 Group 1
    assert.equal(r.after.get('A'), 'SubPage', nm); // 지금 Card · Group 2 — 번호 없음
    assert.notEqual(r.role('A'), 'card', nm);
    assert.equal(r.role('Ak'), 'card', nm); // 화면 안 카드는 그대로
  }
});

test('LR-D14 — 자식 Sidebar면 Documentation · 섹션 안 섹션도 이름 지킴 · 구조 낱말 이름', async () => {
  installFigma();
  let c = csCanvas();
  c.b.children.push({ type: 'GROUP', id: 'Bsb', name: 'Sidebar', x: 0, y: 0, width: 100, height: 1500, parent: c.b, children: [{ type: 'RECTANGLE', id: 'Bsbr', name: 'Rectangle', x: 0, y: 0, width: 100, height: 1500, fills: [{ type: 'SOLID', visible: true }], parent: null }] });
  let r = await csRun([c.sec]);
  assert.equal(r.after.get('B'), 'Documentation');
  assert.equal(r.after.get('A'), 'SubPage');
  // 섹션 안 섹션
  installFigma();
  c = csCanvas();
  const outer = { type: 'SECTION', id: 'OUT', name: 'Section', x: 0, y: 0, width: 4000, height: 2000, fills: [], children: [c.sec], parent: c.sec.parent };
  c.sec.parent = outer;
  r = await csRun([outer]);
  assert.equal(r.after.get('OUT'), undefined); // 구조 낱말 Section이어도 이름 그대로
  assert.equal(r.after.get('SEC'), undefined);
  assert.equal(r.after.get('A'), 'SubPage');
  // 깊이 1 화면 이름이 구조 낱말이면 보이는 이름만 지킴(LR-D7)
  installFigma();
  c = csCanvas('Content');
  r = await csRun([c.sec]);
  assert.equal(r.after.get('A'), undefined);
  assert.notEqual(r.role('A'), 'card');
});

test('LR-D14 — 섹션째 고른 화면 안도 맨 위로 고른 화면과 같은 판정 깊이(header 자리)', async () => {
  const mk = () => {
    const page = { type: 'PAGE', id: 'PG', name: 'Demos', children: [] };
    const sec = { type: 'SECTION', id: 'SEC', name: 'Build', x: 0, y: 0, width: 1600, height: 1100, fills: [], children: [] };
    const header = { type: 'FRAME', id: 'H', name: 'Frame', layoutMode: 'HORIZONTAL', x: 0, y: 0, width: 1440, height: 64, fills: [], strokes: [], children: [] };
    const body = { type: 'FRAME', id: 'BD', name: 'Frame', layoutMode: 'VERTICAL', x: 0, y: 64, width: 1440, height: 836, fills: [], strokes: [], children: [] };
    const foot = { type: 'FRAME', id: 'F', name: 'Frame', layoutMode: 'VERTICAL', x: 0, y: 900, width: 1440, height: 100, fills: [], strokes: [], children: [] };
    const scr = { type: 'FRAME', id: 'SCR', name: 'Frame 3', layoutMode: 'VERTICAL', x: 80, y: 80, width: 1440, height: 1000, fills: [], strokes: [], children: [header, body, foot] };
    for (const k of scr.children) k.parent = scr;
    scr.parent = sec; sec.children = [scr]; sec.parent = page; page.children = [sec];
    return { sec, scr };
  };
  installFigma();
  let m = mk();
  const alone = await csRun([m.scr]);
  installFigma();
  m = mk();
  const viaSec = await csRun([m.sec]);
  assert.equal(alone.role('H'), 'header');
  assert.equal(viaSec.role('H'), 'header'); // 판정 깊이를 화면부터 셈(judgeBase)
  assert.equal(viaSec.after.get('H'), alone.after.get('H'));
  assert.equal(viaSec.after.get('SCR'), 'SubPage');
});

test('LR-D14 — 섹션 안 폭 320 미만 프레임은 캔버스 화면 아님(카드 판정 그대로)', async () => {
  installFigma();
  const c = csCanvas();
  Object.assign(c.a, { width: 300, height: 400 });
  const r = await csRun([c.sec]);
  assert.equal(r.role('A'), 'card');
});

test('LR-D14 — legacy 전략은 그대로(섹션 안 화면 카드 판정)', async () => {
  installFigma();
  const c = csCanvas();
  const r = await csRun([c.sec], 'legacy');
  assert.equal(r.role('A'), 'card');
});

/* ---------- 맨 위 이름은 보이는 이름에 붙이지 않는다 (IA v4 §4.4 · B.22, 2026-11-18) ---------- */

/** 세로 페이지 스택(5섹션, 각 섹션 안 벡터) — 루트 이름만 바꿔 쓴다. pd=true면 pluginData 목을 단다. */
function stackPage(rootName, prefix = '', pd = false) {
  const store = new Map();
  const withPd = (n) => {
    if (!pd) return n;
    n.setPluginData = function (k, v) { store.set(`${this.id}|${k}`, v); };
    n.getPluginData = function (k) { return store.get(`${this.id}|${k}`) ?? ''; };
    for (const c of n.children ?? []) withPd(c);
    return n;
  };
  const mk = (id, h) => ({
    type: 'FRAME', id: prefix + id, name: 'Frame', width: 1440, height: h,
    children: [{ type: 'VECTOR', id: prefix + id + 'v', name: 'Vector' }],
  });
  const page = withPd({
    type: 'FRAME', id: prefix + 'page', name: rootName, width: 1440, height: 3400, layoutMode: 'VERTICAL',
    children: [mk('s1', 600), mk('s2', 700), mk('s3', 800), mk('s4', 650), mk('s5', 650)],
  });
  return { page, store };
}

test('B.22 ① 루트 "Flightin website (DSL 실기)" → 보이는 이름에서 dsl- 를 떼고 떼기 전 이름을 nameKey로', async () => {
  installFigma();
  const { page } = stackPage('Flightin website (DSL 실기)');
  const { changes, nodes } = await renameSelection([page], { apply: false, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  const key = new Map(nodes.map((n) => [n.id, n.nameKey]));
  assert.equal(after.get('s1'), 'header');
  assert.equal(after.get('s2'), 'section');
  assert.equal(after.get('s5'), 'footer');
  assert.equal(key.get('s1'), 'dsl-header');
  assert.equal(changes.find((c) => c.id === 's1').nameKey, 'dsl-header');
  // section 아래 벡터: 맥락은 떼기 전 이름(dsl-section → pickScope 'dsl')이라 판정 dsl-icon → 보이는 이름 icon
  assert.equal(after.get('s2v'), 'icon');
  assert.equal(key.get('s2v'), 'dsl-icon');
  // header 아래는 header 맥락(역할) — 떼지 않음
  assert.equal(after.get('s1v'), 'header-icon');
  assert.equal(key.get('s1v'), undefined);
  assert.equal(key.get('page'), undefined, '루트 자신은 그대로');
});

test('B.22 ② 루트 "원본-copy" → copy- 없음 · ⑦ 한글 루트는 지금 그대로(떼지 않음)', async () => {
  installFigma();
  const { page } = stackPage('원본-copy');
  const { changes } = await renameSelection([page], { apply: false, maxDepth: 3 });
  assert.equal(changes.some((c) => c.after.startsWith('copy-')), false);
  assert.equal(new Map(changes.map((c) => [c.id, c.after])).get('s1'), 'header');
  installFigma();
  const { page: ko } = stackPage('홈 화면');
  const r = await renameSelection([ko], { apply: false, maxDepth: 3 });
  assert.equal(r.nodes.some((n) => n.nameKey), false, 'R이 없으면 nameKey도 없다');
  assert.equal(new Map(r.changes.map((c) => [c.id, c.after])).get('s1'), 'header');
});

test('B.22 ③ 루트 이름이 역할 낱말(Pricing card)이면 떼지 않는다 · ⑤ 여럿 선택은 루트마다', async () => {
  installFigma();
  const root = {
    type: 'FRAME', id: 'pc', name: 'Pricing card',
    children: [{ type: 'VECTOR', id: 'pv', name: 'Vector 1' }],
  };
  const { changes, nodes } = await renameSelection([root], { apply: false, maxDepth: 3 });
  assert.equal(new Map(changes.map((c) => [c.id, c.after])).get('pv'), 'card-icon');
  assert.equal(nodes.some((n) => n.nameKey), false);
  installFigma();
  const a = stackPage('Desktop', 'a-').page;
  const b = stackPage('Mobile view', 'b-').page;
  const r = await renameSelection([a, b], { apply: false, maxDepth: 3 });
  const key = new Map(r.nodes.map((n) => [n.id, n.nameKey]));
  assert.equal(key.get('a-s1'), 'desktop-header');
  assert.equal(key.get('b-s1'), 'view-header');
  const after = new Map(r.changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('a-s1'), 'header');
  assert.equal(after.get('b-s1'), 'header');
});

test('B.22 ⑥ 역할은 그대로 — 떼어도 dsRole은 지금과 같다', async () => {
  installFigma();
  const { page } = stackPage('Desktop');
  const { nodes } = await renameSelection([page], { apply: false, maxDepth: 3 });
  const role = new Map(nodes.map((n) => [n.id, n.role]));
  assert.equal(role.get('s1'), 'header');
  assert.equal(role.get('s2'), 'section');
  assert.equal(role.get('s5'), 'footer');
});

test('B.22 ⑧ apply면 뗀 노드에 dsNameKey · 떼지 않은 노드는 없음 · ⑧-2 두 번 정리해도 남는다', async () => {
  installFigma();
  const { page, store } = stackPage('Flightin website (DSL 실기)', '', true);
  await renameSelection([page], { apply: true, maxDepth: 3 });
  assert.equal(store.get('s1|dsNameKey'), 'dsl-header');
  assert.equal(store.get('s2v|dsNameKey'), 'dsl-icon');
  assert.equal(store.get('s1v|dsNameKey') ?? '', '', 'header-icon은 떼지 않았다');
  assert.equal(page.children[0].name, 'header');
  // 다시 정리: 이름은 이미 header라 after가 없지만 nameKey는 싣고 기록도 그대로
  const r2 = await renameSelection([page], { apply: true, maxDepth: 3 });
  assert.equal(r2.changes.some((c) => c.id === 's1'), false);
  assert.equal(r2.nodes.find((n) => n.id === 's1').nameKey, 'dsl-header');
  assert.equal(store.get('s1|dsNameKey'), 'dsl-header');
});

test('renameSelection — depth 1의 카드가 header/footer로 덮이지 않음', async () => {
  installFigma();
  const mkCard = (id, h) => ({
    type: 'FRAME', id, name: 'Frame', width: 360, height: h,
    cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'TEXT', id: id + 't', name: 'Title', characters: 'x' },
      { type: 'VECTOR', id: id + 'v', name: 'Vector' },
    ],
  });
  const dash = {
    type: 'FRAME', id: 'dash', name: 'Dashboard', layoutMode: 'VERTICAL', width: 360, height: 460,
    children: [mkCard('c1', 120), mkCard('c2', 300)],
  };
  const { changes } = await renameSelection([dash], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('c1'), 'card'); // 첫 자식이지만 header 아님
  assert.equal(after.get('c2'), 'card'); // 마지막 자식이지만 footer 아님
});

test('renameSelection — 넓은 커버 이미지가 있어도 카드는 field가 아니라 card', async () => {
  installFigma();
  const card = {
    type: 'FRAME', id: 'card', name: 'Frame 5', layoutMode: 'VERTICAL', width: 320, height: 400,
    cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }],
    children: [
      { type: 'TEXT', id: 'tt', name: 'Title', characters: '제품' },
      { type: 'RECTANGLE', id: 'cover', name: 'Rectangle 1', width: 320, height: 160, fills: [{ type: 'IMAGE', visible: true }] },
    ],
  };
  const { changes } = await renameSelection([card], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('card'), 'card'); // 2:1 커버 사진이 입력 상자로 오인되지 않음
  assert.equal(after.get('cover'), 'card-image'); // 전면 커버 → image(thumbnail 아님)
});

test('renameSelection — 반복 필드 3개인 폼도 field/input 사슬 유지', async () => {
  installFigma();
  const mkField = (id) => ({
    type: 'FRAME', id, name: 'Frame', layoutMode: 'VERTICAL', width: 400, height: 70,
    children: [
      { type: 'TEXT', id: id + 'l', name: 'Label', characters: '라벨' },
      { type: 'RECTANGLE', id: id + 'i', name: 'Rectangle', width: 400, height: 44, strokes: [{ type: 'SOLID', visible: true }] },
    ],
  });
  const form = {
    type: 'FRAME', id: 'form', name: 'Signup Form', layoutMode: 'VERTICAL', width: 400, height: 240,
    children: [mkField('f1'), mkField('f2'), mkField('f3')],
  };
  const { changes } = await renameSelection([form], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.ok(after.get('f1').endsWith('field'), `field여야 하는데 ${after.get('f1')}`); // item 아님
  assert.equal(after.get('f1i'), 'field-input'); // border 아님
});

test('renameSelection — 숨긴 힌트·에러 줄이 있어도 field 유지', async () => {
  installFigma();
  const field = {
    type: 'FRAME', id: 'field', name: 'Frame 5', layoutMode: 'VERTICAL', width: 240, height: 70,
    children: [
      { type: 'TEXT', id: 'lb', name: 'Label', characters: '이메일' },
      { type: 'RECTANGLE', id: 'box', name: 'Rectangle 1', width: 240, height: 40, strokes: [{ type: 'SOLID', visible: true }] },
      { type: 'TEXT', id: 'hint', name: 'Hint', characters: '힌트' },
      { type: 'TEXT', id: 'err', name: 'Error', characters: '에러', visible: false },
    ],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [field] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('field'), 'field');
  assert.equal(after.get('box'), 'field-input');
});

test('renameSelection — 랜드마크 슬롯은 숨김·TEXT 형제를 세지 않음', async () => {
  installFigma();
  const mk = (id) => ({
    type: 'FRAME', id, name: 'Frame', width: 1000, height: 200,
    children: [{ type: 'VECTOR', id: id + 'v', name: 'Vector' }],
  });
  const ghost = { type: 'FRAME', id: 'ghost', name: 'Frame', visible: false, width: 1000, height: 10, children: [] };
  const page = {
    type: 'FRAME', id: 'page', name: 'Desktop', width: 1000, height: 900, layoutMode: 'VERTICAL',
    children: [ghost, mk('hd'), mk('mn'), mk('ft'), { type: 'TEXT', id: 'cp', name: 'c', characters: '© 2026' }],
  };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('hd'), 'header'); // 유령 프레임이 header 자리를 뺏지 않음
  assert.equal(after.get('mn'), 'main');
  assert.equal(after.get('ft'), 'footer'); // 뒤의 TEXT가 footer 자리를 삼키지 않음
});

test('renameSelection — 히어로 섹션 안에는 header/footer 랜드마크가 생기지 않음', async () => {
  installFigma();
  // depth는 선택 기준 상대값이라, 게이트가 없으면 Hero를 선택하는 순간 그 자식들이
  // 전부 depth 1 = 페이지 랜드마크 자리로 취급돼 마지막 자식이 hero-footer가 된다.
  const txt = (id, s) => ({ type: 'TEXT', id, name: 'Text', characters: s });
  const block = (id, h) => ({ type: 'FRAME', id, name: `Frame ${id}`, width: 1200, height: h, children: [txt(id + 't', '내용')] });
  const hero = {
    type: 'FRAME', id: 'hero', name: 'Hero', layoutMode: 'VERTICAL', width: 1200, height: 700,
    children: [block('b1', 120), block('b2', 300), block('b3', 80)],
  };
  const { changes } = await renameSelection([hero], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  for (const id of ['b1', 'b2', 'b3']) {
    const name = after.get(id);
    assert.ok(
      !/-(header|footer|main|section)$/.test(name ?? ''),
      `히어로 자식 ${id}가 랜드마크(${name})가 됐다`,
    );
  }
});

test('renameSelection — 페이지는 이름이 역할 어휘가 아니고 화면 크기일 때만 랜드마크', async () => {
  installFigma();
  const block = (id, h) => ({
    type: 'FRAME', id, name: 'Frame', width: 1440, height: h,
    children: [{ type: 'VECTOR', id: id + 'v', name: 'Vector' }],
  });
  // 'Desktop'은 역할 어휘가 아니고 1440x2400은 페이지 크롬 → 랜드마크 인정.
  const page = {
    type: 'FRAME', id: 'page', name: 'Desktop', layoutMode: 'VERTICAL', width: 1440, height: 2400,
    children: [block('h', 80), block('m', 2000), block('f', 320)],
  };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('h'), 'header');
  assert.equal(after.get('m'), 'main');
  assert.equal(after.get('f'), 'footer');
});

test('renameSelection — 카드 가로 스플릿의 좁은 열은 aside 아님', async () => {
  installFigma();
  const side = { type: 'FRAME', id: 'side', name: 'Frame S', width: 200, height: 500, children: [{ type: 'VECTOR', id: 'sv', name: 'Vector' }] };
  const body = { type: 'FRAME', id: 'body', name: 'Frame B', width: 760, height: 500, children: [{ type: 'VECTOR', id: 'bv', name: 'Vector' }] };
  const card = {
    type: 'FRAME', id: 'card', name: 'Card', layoutMode: 'HORIZONTAL', width: 1000, height: 500,
    children: [side, body],
  };
  const { changes } = await renameSelection([card], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.notEqual(after.get('side'), 'card-aside');
  assert.ok(!/aside$/.test(after.get('side') ?? ''), `카드 자식이 aside(${after.get('side')})가 됐다`);
});

test('renameSelection — 시트·드로어·무명 좁은 패널에는 header/footer가 생기지 않음', async () => {
  installFigma();
  const block = (id, h, w) => ({
    type: 'FRAME', id, name: `Frame ${id}`, width: w, height: h,
    children: [{ type: 'VECTOR', id: id + 'v', name: 'Vector' }],
  });
  for (const name of ['Sheet', 'Drawer', 'Dialog', 'Popup']) {
    const root = {
      type: 'FRAME', id: 'r', name, layoutMode: 'VERTICAL', width: 400, height: 640,
      children: [block('t', 64, 400), block('b', 520, 400), block('f', 56, 400)],
    };
    const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
    const after = new Map(changes.map((c) => [c.id, c.after]));
    for (const id of ['t', 'b', 'f']) {
      assert.ok(
        !/-(header|footer|main|section)$/.test(after.get(id) ?? ''),
        `${name} 자식 ${id}가 랜드마크(${after.get(id)})가 됐다`,
      );
    }
  }
  // 이름 없는 좁은 세로 패널도 형태 게이트로 막는다.
  const anon = {
    type: 'FRAME', id: 'r', name: 'Frame 9', layoutMode: 'VERTICAL', width: 400, height: 640,
    children: [block('t', 64, 400), block('b', 520, 400), block('f', 56, 400)],
  };
  const { changes } = await renameSelection([anon], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  for (const id of ['t', 'b', 'f']) {
    assert.ok(!/-(header|footer|main|section)$/.test(after.get(id) ?? ''), `좁은 패널 자식 ${id}→${after.get(id)}`);
  }
});

test('renameSelection — 모바일 Home 화면은 세로 랜드마크 유지', async () => {
  installFigma();
  const block = (id, h) => ({
    type: 'FRAME', id, name: 'Frame', width: 390, height: h,
    children: [{ type: 'VECTOR', id: id + 'v', name: 'Vector' }],
  });
  const home = {
    type: 'FRAME', id: 'home', name: 'Home', layoutMode: 'VERTICAL', width: 390, height: 844,
    children: [block('h', 64), block('m', 700), block('f', 80)],
  };
  const { changes } = await renameSelection([home], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('h'), 'header');
  assert.equal(after.get('m'), 'main');
  assert.equal(after.get('f'), 'footer');
});

test('renameSelection — 카드 안 통계 행은 nav가 아님', async () => {
  installFigma();
  const col = (id, t) => ({
    type: 'FRAME', id, name: 'Frame', width: 80, height: 48,
    children: [{ type: 'TEXT', id: id + 't', name: 'n', characters: t }],
  });
  const row = {
    type: 'FRAME', id: 'row', name: 'Frame', layoutMode: 'HORIZONTAL', width: 300, height: 48,
    children: [col('a', '12'), col('b', '34'), col('c', '56')],
  };
  const card = {
    type: 'FRAME', id: 'card', name: 'Frame', width: 320, height: 200, cornerRadius: 12,
    fills: [{ type: 'SOLID', visible: true }],
    children: [row, { type: 'TEXT', id: 'ct', name: 'Title', characters: 'x' }],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Desktop', width: 1440, height: 900, children: [card] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('card'), 'card');
  assert.notEqual(after.get('row'), 'card-nav'); // depth 2의 행은 페이지 랜드마크가 아님
});

test('renameSelection — nav의 링크 자식은 nav-item', async () => {
  installFigma();
  const link = (id) => ({
    type: 'FRAME', id, name: 'Frame', width: 80, height: 32,
    children: [{ type: 'TEXT', id: id + 't', name: 'l', characters: '링크' }],
  });
  const nav = {
    type: 'FRAME', id: 'nav', name: 'Frame', layoutMode: 'HORIZONTAL', width: 600, height: 48,
    children: [link('l1'), link('l2'), link('l3')],
  };
  const page = { type: 'FRAME', id: 'page', name: 'Desktop', width: 1440, height: 900, children: [nav] };
  const { changes } = await renameSelection([page], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('nav'), 'nav');
  assert.equal(after.get('l1'), 'nav-item'); // 의미 없는 wrapper가 아니라 nav-item(DS 표준 Nav Item)
});

test('renameSelection — 자식 역할은 부모에게 부여된 역할에서만 파생', async () => {
  installFigma();
  // 카드 크롬이 있어 card로 확정되지만, 구조만 보면 isListLike도 참인 프레임.
  // 구조를 재판정하면 자식이 item이 된다 — 확정 역할(card)에서만 파생해야 한다.
  const row = (id) => ({
    type: 'FRAME', id, name: 'Frame', width: 280, height: 48,
    children: [{ type: 'TEXT', id: id + 't', name: 't', characters: 'x' }],
  });
  const card = {
    type: 'FRAME', id: 'card', name: 'Frame', layoutMode: 'VERTICAL', width: 320, height: 200,
    cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }],
    children: [row('r1'), row('r2'), row('r3')],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Desktop', width: 1440, height: 900, children: [card] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.get('card'), 'card');
  assert.notEqual(after.get('r1'), 'card-item'); // 부여된 역할이 list가 아니므로 item 아님
});

test('renameSelection — 썸네일 판정은 통과 래퍼가 아니라 카드 기준으로', async () => {
  installFigma();
  const img = { type: 'RECTANGLE', id: 'img', name: 'Rectangle 1', width: 200, height: 150, fills: [{ type: 'IMAGE', visible: true }] };
  const hug = { type: 'FRAME', id: 'hug', name: 'Frame 8', width: 200, height: 150, children: [img] }; // 이미지를 hug하는 래퍼
  const card = {
    type: 'FRAME', id: 'card', name: 'Frame 1', width: 800, height: 600, cornerRadius: 12,
    fills: [{ type: 'SOLID', visible: true }],
    children: [hug, { type: 'TEXT', id: 'tt', name: 'Title', characters: 'x' }],
  };
  const { changes } = await renameSelection([card], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  // 래퍼(200x150) 대비면 면적비 1.0이라 thumbnail이 안 되지만, 카드(800x600) 대비면 6% → thumbnail.
  assert.equal(after.get('img'), 'card-thumbnail');
});

test('renameSelection — 장식 액센트 바·프레임 구분선은 progress 아님', async () => {
  installFigma();
  const accent = {
    type: 'FRAME', id: 'acc', name: 'Frame 1', width: 40, height: 4, cornerRadius: 2,
    fills: [{ type: 'SOLID', visible: true }],
    children: [{ type: 'RECTANGLE', id: 'accf', name: 'Rectangle 1', width: 40, height: 4, fills: [{ type: 'SOLID', visible: true }] }],
  };
  const rule = {
    type: 'FRAME', id: 'rule', name: 'Frame 2', width: 400, height: 2, cornerRadius: 0,
    fills: [{ type: 'SOLID', visible: true }],
    children: [{ type: 'RECTANGLE', id: 'rulef', name: 'Rectangle 2', width: 400, height: 2, fills: [{ type: 'SOLID', visible: true }] }],
  };
  const root = { type: 'FRAME', id: 'root', name: 'Desktop', width: 1440, height: 900, children: [accent, rule] };
  const { changes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.notEqual(after.get('acc'), 'desktop-progress'); // 채움 바가 트랙과 같은 폭 → 진행 표시 아님
  assert.notEqual(after.get('rule'), 'desktop-progress'); // 2px 트랙은 알약 검사가 공허해짐
});

test('renameSelection — 출력한 역할은 모두 어휘(ROLE_VOCAB) 안에 있다', async () => {
  installFigma();
  // 여러 역할을 한 씬에서 유도해 출력 이름의 말단 세그먼트를 어휘와 대조한다.
  const scene = {
    type: 'FRAME', id: 'page', name: 'Desktop', width: 1440, height: 900, layoutMode: 'VERTICAL',
    children: [
      { type: 'FRAME', id: 'hd', name: 'Frame 1', children: [{ type: 'VECTOR', id: 'v1', name: 'Vector' }] },
      {
        type: 'FRAME', id: 'card', name: 'Frame 2', width: 320, height: 400,
        cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }],
        children: [
          { type: 'RECTANGLE', id: 'th', name: 'Rectangle 1', width: 64, height: 64, fills: [{ type: 'IMAGE', visible: true }] },
          { type: 'ELLIPSE', id: 'av', name: 'Ellipse 1', width: 40, height: 40, fills: [{ type: 'IMAGE', visible: true }] },
          { type: 'ELLIPSE', id: 'dot', name: 'Ellipse 2', width: 10, height: 10, fills: [{ type: 'SOLID', visible: true }] },
          { type: 'LINE', id: 'ln', name: 'Line 1' },
          { type: 'RECTANGLE', id: 'sq', name: 'Rectangle 2', width: 40, height: 40 },
        ],
      },
      {
        type: 'FRAME', id: 'pg', name: 'Frame 3', width: 200, height: 8, cornerRadius: 4,
        fills: [{ type: 'SOLID', visible: true }],
        children: [{ type: 'RECTANGLE', id: 'pgf', name: 'Rectangle 3', width: 120, height: 8, fills: [{ type: 'SOLID', visible: true }] }],
      },
      { type: 'FRAME', id: 'ft', name: 'Frame 4', children: [{ type: 'VECTOR', id: 'v2', name: 'Vector' }] },
    ],
  };
  const { changes } = await renameSelection([scene], { apply: true, maxDepth: 3 });
  assert.ok(changes.length > 8, '충분한 역할이 유도되어야 한다');
  for (const c of changes) {
    const role = c.after.split('-').pop();
    assert.ok(isKnownRole(role), `출력한 역할 '${role}'(${c.after})이 어휘에 없다`);
  }
  // shape는 실제로 출력되는 역할 — 어휘 누락 회귀 방지(채움·외곽선 없는 사각형).
  assert.ok(changes.some((c) => c.after.endsWith('shape')), 'shape가 출력되어야 한다');
});

/* ================= prunePaletteColors (팔레트 재적용 정리) ================= */
test('prunePaletteColors(#3) — 재생성 hue 패밀리 안에서만 정리(다른 패밀리·추출 hex 보존)', async () => {
  const figma = installFigma();
  // 이전 팔레트(blue 2스텝 + green) + 추출 hex 색 + 비색
  await createTokens(
    [
      { name: 'color/blue/500', category: 'color', sources: ['fill'], value: '#3366ff' },
      { name: 'color/blue/700', category: 'color', sources: ['fill'], value: '#1133aa' },
      { name: 'color/green/500', category: 'color', sources: ['fill'], value: '#22aa55' },
      { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' }, // 추출 hex(2토막)
      { name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 },
    ],
    16,
  );
  // 새 팔레트가 blue/500만 → blue 패밀리의 다른 스텝(blue/700)만 정리. green·추출 hex·간격 보존.
  const keep = ['color/blue/500'];
  const removed = await prunePaletteColors(keep);

  assert.equal(removed, 1); // blue/700 의 Global(거울 없음)
  assert.ok(!findVar(figma, 'Global', 'color/blue/700'));
  assert.ok(findVar(figma, 'Global', 'color/blue/500')); // keep
  assert.ok(findVar(figma, 'Global', 'color/green/500')); // 다른 패밀리 보존
  assert.ok(findVar(figma, 'Global', 'color/0066ff')); // 추출 hex 보존
  assert.ok(findVar(figma, 'Global', 'spacing/16')); // 비색 보존
});

/* ================= textStyles.ts (Phase C) ================= */
test('scanTextStyles — TEXT 노드 시그니처 수집(+%행간 환산·mixed 스킵)', async () => {
  const figma = installFigma();
  const t1 = { type: 'TEXT', id: 't1', name: 'Title', fontSize: 32, fontName: { family: 'Inter', style: 'Bold' }, lineHeight: { unit: 'PIXELS', value: 40 }, letterSpacing: { unit: 'PIXELS', value: 0 }, characters: 'Hi', textStyleId: '' };
  const t2 = { type: 'TEXT', id: 't2', name: 'Body', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'PERCENT', value: 150 }, letterSpacing: { unit: 'PIXELS', value: 0 }, characters: 'x', textStyleId: '' };
  const tMixed = { type: 'TEXT', id: 't3', name: 'Mixed', fontSize: figma.mixed, fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, characters: 'y', textStyleId: '' };
  const frame = { type: 'FRAME', id: 'f', name: 'F', children: [t1, t2, tMixed] };

  const { samples, warnings } = await scanTextStyles([frame]);
  assert.equal(samples.length, 2); // mixed 제외
  assert.equal(samples.find((s) => s.fontSize === 16).lineHeight, 24); // 150% × 16
  assert.equal(samples.find((s) => s.fontSize === 32).style, 'Bold');
  assert.ok(warnings.length >= 1);
});

test('scanTextStyles — 세그먼트를 읽을 수 있어도 부분 서식 노드는 세지 않는다', async () => {
  // 두 적용 경로(applyTextStylesToSelection·createTextStyles)가 mixed 노드를 건너뛰므로,
  // 스캔이 가장 긴 세그먼트로 대표시켜 세면 ×N 배지와 '레이어 선택'이 손댈 수 없는 레이어를 가리킨다.
  const figma = installFigma();
  const plain = { type: 'TEXT', id: 'p1', name: 'Body', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PIXELS', value: 0 }, characters: 'aaa', textStyleId: '' };
  // 한 단어만 굵게 — 세그먼트 API는 멀쩡히 답하지만 노드 필드는 mixed.
  const partial = {
    type: 'TEXT', id: 'p2', name: 'Partial', fontSize: figma.mixed, fontName: figma.mixed,
    lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PIXELS', value: 0 }, characters: 'aaabb', textStyleId: '',
    getStyledTextSegments: () => [
      { start: 0, end: 3, fontSize: 16, fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PIXELS', value: 0 } },
      { start: 3, end: 5, fontSize: 16, fontName: { family: 'Inter', style: 'Bold' }, lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PIXELS', value: 0 } },
    ],
  };
  const frame = { type: 'FRAME', id: 'f', name: 'F', children: [plain, partial] };

  const { samples, warnings } = await scanTextStyles([frame]);
  assert.equal(samples.length, 1);
  assert.equal(samples[0].id, 'p1');
  assert.ok(warnings.some((w) => w.includes('mixed styles')));

  const clusters = clusterTextStyles(samples);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].count, 1); // ×2가 아니라 ×1 — 적용이 실제로 바꿀 수 있는 수
  assert.deepEqual(clusters[0].nodeIds, ['p1']);
});

test('scanTextStyles — 숨김 텍스트(visible=false)와 그 하위는 스캔하지 않음', async () => {
  installFigma();
  const visible = {
    type: 'TEXT', id: 'vis', name: 'Show', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PIXELS', value: 0 }, characters: 'a', textStyleId: '',
  };
  const hidden = {
    type: 'TEXT', id: 'hid', name: 'Hide', visible: false, fontSize: 48, fontName: { family: 'Inter', style: 'Bold' },
    lineHeight: { unit: 'PIXELS', value: 56 }, letterSpacing: { unit: 'PIXELS', value: 0 }, characters: 'b', textStyleId: '',
  };
  const nestedHidden = {
    type: 'FRAME', id: 'wrap', name: 'HiddenWrap', visible: false,
    children: [{
      type: 'TEXT', id: 'nested', name: 'Nested', fontSize: 20, fontName: { family: 'Inter', style: 'Regular' },
      lineHeight: { unit: 'PIXELS', value: 28 }, letterSpacing: { unit: 'PIXELS', value: 0 }, characters: 'c', textStyleId: '',
    }],
  };
  const { samples } = await scanTextStyles([{ type: 'FRAME', id: 'f', name: 'F', children: [visible, hidden, nestedHidden] }]);
  assert.equal(samples.length, 1);
  assert.equal(samples[0].layerName, 'Show');
});

test('createSemanticTextStyles — 변수 보장 + 시맨틱 바인딩 + 멱등(화면은 안 건드림)', async () => {
  const figma = installFigma();
  const specs = [{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' }];

  const r = await createSemanticTextStyles(specs);
  assert.equal(r.created, 1);
  assert.equal(r.bound, 2); // fontSize + lineHeight
  // 등록은 라이브러리를 만드는 데까지 — 화면 연결은 「기존만 연결」 몫(결정 2026-08-06).
  assert.equal(r.applied, 0);
  assert.deepEqual(r.missing, []);

  // 시맨틱 변수(역할명) 생성 + 스타일 바인딩
  assert.ok(findVar(figma, 'Semantic', 'font-size/body'));
  assert.ok(findVar(figma, 'Semantic', 'line-height/body'));
  const style = figma._state.textStyles.find((s) => s.name === 'body');
  assert.equal(style.fontSize, 16);
  assert.ok(style.boundVariables.fontSize);
  assert.ok(style.boundVariables.lineHeight);

  // 멱등: 재실행 → updated(신규 0)
  const r2 = await createSemanticTextStyles(specs);
  assert.equal(r2.created, 0);
  assert.equal(r2.updated, 1);
  assert.equal(figma._state.textStyles.length, 1); // 중복 생성 없음
});

test('applyExistingTextStyles — 시그니처가 같은 기존 스타일에만 붙이고 미등록은 보고', async () => {
  const figma = installFigma();
  // 등록으로 라이브러리를 만든 뒤(생성만), 연결은 별도 호출이 한다 — 두 단계가 갈렸음을 그대로 확인.
  await createSemanticTextStyles([
    { name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' },
  ]);
  const style = figma._state.textStyles.find((s) => s.name === 'body');

  const mkText = (id, fontSize) => ({
    type: 'TEXT', id, name: id, fontSize, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: fontSize * 1.5 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    characters: 'hi', visible: true,
    _styleId: null, async setTextStyleIdAsync(sid) { this._styleId = sid; },
  });
  const hit = mkText('n1', 16); // 등록된 시그니처
  const miss = mkText('n2', 40); // 라이브러리에 없는 크기

  const r = await applyExistingTextStyles([hit, miss]);
  assert.equal(r.applied, 1);
  assert.equal(hit._styleId, style.id);
  assert.equal(miss._styleId, null); // 없는 시그니처에 아무거나 붙이지 않는다
  assert.equal(figma._state.textStyles.length, 1); // 연결만 — 스타일을 새로 만들지 않는다
  assert.equal(r.skipped, 1);
  assert.equal(r.skipReasons.noStyle, 1);
});

test('applyExistingTextStyles — 추측 일치 없음: PIXELS 150을 150% 스타일에 붙이지 않는다(모양이 달라짐)', async () => {
  const figma = installFigma();
  // 단위만 PIXELS로 떨어진 150 — 스캔은 이걸 150%(=24px)로 읽어 스타일을 %로 등록한다.
  // 연결 쪽이 원값 150을 그대로 쓰면 키가 어긋나 방금 등록한 스타일을 '미등록'이라 보고했다.
  const node = {
    type: 'TEXT', id: 'n1', name: 'Raw', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: 150 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    characters: 'hi', visible: true, textStyleId: '',
    _styleId: null, async setTextStyleIdAsync(sid) { this._styleId = sid; },
  };
  const { samples } = await scanTextStyles([node]);
  const s = samples[0];
  assert.equal(s.lineHeight, 24); // 150% × 16
  await createSemanticTextStyles([{
    name: 'body', fontSize: s.fontSize, lineHeight: s.lineHeight, lineHeightPercent: s.lineHeightPercent,
    letterSpacing: s.letterSpacing, family: s.family, style: s.style,
  }]);
  const style = figma._state.textStyles.find((x) => x.name === 'body');
  assert.deepEqual(style.lineHeight, { value: 150, unit: 'PERCENT' }); // %로 등록됨

  // 노드의 실제 줄 높이는 150px, 스타일은 24px(150%) — 숫자를 다른 단위로 읽어야만 맞으므로 건너뛴다(§4.6).
  const r = await applyExistingTextStyles([node]);
  assert.equal(r.applied, 0);
  assert.equal(node._styleId, null);
  assert.equal(r.skipReasons.noStyle, 1);

  // 단위만 다르고 실제 높이가 같으면 같다 — 24px 글자는 150% 스타일에 붙는다.
  const px24 = { ...node, id: 'n2', lineHeight: { unit: 'PIXELS', value: 24 }, _styleId: null, async setTextStyleIdAsync(sid) { this._styleId = sid; } };
  const r2 = await applyExistingTextStyles([px24]);
  assert.equal(r2.applied, 1);
  assert.equal(px24._styleId, style.id);
});

test('applyExistingTextStyles — 일부러 넓게 잡은 px 행간 스타일이 평범한 문단을 삼키지 않는다', async () => {
  const figma = installFigma();
  // 16pt / 200px — 편집 의도로 넓게 잡은 진짜 px 행간. 추측(sigLhPx)은 200/16=12.5배를
  // px로는 비현실적이라 보고 200%(=32px)로 뒤집는다. 그 추측을 스타일 쪽에도 걸면
  // 이 스타일이 16/32 시그니처를 차지해, 평범한 32px 문단이 여기 묶이고 행간이 200px로 뛴다.
  await createSemanticTextStyles([{
    name: 'hero', fontSize: 16, lineHeight: 200, letterSpacing: 0, family: 'Inter', style: 'Regular',
  }]);
  const hero = figma._state.textStyles.find((x) => x.name === 'hero');
  assert.deepEqual(hero.lineHeight, { value: 200, unit: 'PIXELS' });

  const para = {
    type: 'TEXT', id: 'p1', name: 'Para', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: 32 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    characters: 'hi', visible: true, textStyleId: '',
    _styleId: null, async setTextStyleIdAsync(sid) { this._styleId = sid; },
  };
  const r = await applyExistingTextStyles([para]);
  assert.equal(para._styleId, null); // 캔버스를 건드리지 않는다
  assert.equal(r.applied, 0);
  assert.equal(r.skipReasons.noStyle, 1); // 대신 '같은 스타일 없음'으로 건너뜀

  // 같은 200px 문단은 제 스타일에 제대로 붙는다(원값끼리 만난다).
  const wide = { ...para, id: 'p2', lineHeight: { unit: 'PIXELS', value: 200 }, _styleId: null,
    async setTextStyleIdAsync(sid) { this._styleId = sid; } };
  const r2 = await applyExistingTextStyles([wide]);
  assert.equal(wide._styleId, hero.id);
  assert.equal(r2.applied, 1);
});

test('createSemanticTextStyles — 기존 역할로 rename은 충돌 보류(동명·시맨틱 보존)', async () => {
  const figma = installFigma();
  // body(16) · caption(13) 각각 등록
  await createSemanticTextStyles(
    [
      { name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' },
      { name: 'caption', fontSize: 13, lineHeight: 18, letterSpacing: 0, family: 'Inter', style: 'Regular' },
    ],
  );
  const bodySem = findVar(figma, 'Semantic', 'font-size/body');
  const bodyGlobalId = bodySem.valuesByMode['mode:Semantic'].id;
  const body = figma._state.textStyles.find((s) => s.name === 'body');
  const caption = figma._state.textStyles.find((s) => s.name === 'caption');
  assert.ok(body && caption);
  const bodyBound = body.boundVariables.fontSize.id;

  // caption → body: 대상 이름 점유 → rename 거부(동명 스타일·잘못된 바인딩 방지).
  const r = await createSemanticTextStyles(
    [{ name: 'body', fontSize: 13, lineHeight: 18, letterSpacing: 0, family: 'Inter', style: 'Regular', boundStyleId: caption.id }],
  );
  assert.equal(r.created, 0);
  assert.equal(r.updated, 0); // 충돌 스킵
  assert.ok(r.missing.some((m) => m.includes('Name clash')));
  assert.equal(caption.name, 'caption'); // 이름 유지
  assert.equal(caption.fontSize, 13);
  assert.equal(figma._state.textStyles.filter((s) => s.name === 'body').length, 1); // 동명 없음
  const bodySemAfter = findVar(figma, 'Semantic', 'font-size/body');
  assert.equal(bodySemAfter.valuesByMode['mode:Semantic'].id, bodyGlobalId);
  assert.equal(body.boundVariables.fontSize.id, bodyBound); // 기존 body 바인딩 불변
});

test('createSemanticTextStyles — 빈 이름으로 rename하면 시맨틱 별칭도 이동', async () => {
  const figma = installFigma();
  await createSemanticTextStyles(
    [{ name: 'caption', fontSize: 13, lineHeight: 18, letterSpacing: 0, family: 'Inter', style: 'Regular' }],
  );
  const caption = figma._state.textStyles.find((s) => s.name === 'caption');
  const oldSem = findVar(figma, 'Semantic', 'font-size/caption');
  const globalId = oldSem.valuesByMode['mode:Semantic'].id;

  const r = await createSemanticTextStyles(
    [{ name: 'display', fontSize: 13, lineHeight: 18, letterSpacing: 0, family: 'Inter', style: 'Regular', boundStyleId: caption.id }],
  );
  assert.equal(r.updated, 1);
  assert.equal(caption.name, 'display');
  assert.equal(caption.fontSize, 13); // rename: 타이포 보존
  assert.equal(findVar(figma, 'Semantic', 'font-size/caption'), undefined); // 옛 역할 이동됨
  const moved = findVar(figma, 'Semantic', 'font-size/display');
  assert.ok(moved);
  assert.equal(moved.valuesByMode['mode:Semantic'].id, globalId); // 같은 Global 별칭 유지
  assert.equal(caption.boundVariables.fontSize.id, moved.id);
});

test('createSemanticTextStyles — letterSpacing 0이면 기존 자간을 클리어', async () => {
  const figma = installFigma();
  await createSemanticTextStyles(
    [{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 2, family: 'Inter', style: 'Regular' }],
  );
  const body = figma._state.textStyles.find((s) => s.name === 'body');
  assert.equal(body.letterSpacing.value, 2);

  // stale 앵커 없이 동명 갱신 → 자간 0으로 클리어
  await createSemanticTextStyles(
    [{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' }],
  );
  assert.equal(body.letterSpacing.value, 0);
  assert.equal(body.letterSpacing.unit, 'PIXELS');
});

test('createSemanticTextStyles — stale boundStyleId는 rename 모드가 아님(타이포 기록)', async () => {
  const figma = installFigma();
  await createSemanticTextStyles(
    [{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' }],
  );
  const body = figma._state.textStyles.find((s) => s.name === 'body');
  // 존재하지 않는 id + 같은 이름 → 이름 폴백으로 body를 찾지만, stale 앵커라 타이포를 스펙으로 갱신해야 함.
  const r = await createSemanticTextStyles(
    [{ name: 'body', fontSize: 18, lineHeight: 28, letterSpacing: 0, family: 'Inter', style: 'Medium', boundStyleId: 'style:gone' }],
  );
  assert.equal(r.created, 0);
  assert.equal(r.updated, 1);
  assert.equal(body.fontSize, 18);
  assert.equal(body.fontName.style, 'Medium');
  assert.equal(body.lineHeight.value, 28);
});

/* ---------- 행간 %: 등록 단위 보존과 바인딩 생략 — 파일 끝에 모아 둠(동시 작업 브랜치 충돌 최소화) ---------- */

test('scanTextStyles — %행간은 px 환산과 원본 % 를 함께 싣는다', async () => {
  installFigma();
  const mk = (id, fontSize, lineHeight) => ({
    type: 'TEXT', id, name: id, fontSize, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight, letterSpacing: { unit: 'PIXELS', value: 0 }, characters: 'x', textStyleId: '',
  });
  const { samples } = await scanTextStyles([{
    type: 'FRAME', id: 'f', name: 'F', children: [
      mk('pct', 16, { unit: 'PERCENT', value: 150 }),
      mk('px', 20, { unit: 'PIXELS', value: 29 }), // 145% — 흔한 행간 % 목록 밖
      mk('auto', 24, { unit: 'AUTO' }),
    ],
  }]);
  const pct = samples.find((s) => s.fontSize === 16);
  assert.equal(pct.lineHeight, 24); // 시그니처는 px 환산
  assert.equal(pct.lineHeightPercent, 150); // 원본은 별도 축으로 보존
  assert.equal(samples.find((s) => s.fontSize === 20).lineHeightPercent, 0);
  assert.equal(samples.find((s) => s.fontSize === 24).lineHeightPercent, 0); // AUTO
});

test('scanTextStyles — 폰트 대비 말이 되는 px 행간은 %로 오인하지 않는다', async () => {
  installFigma();
  const mk = (id, fontSize, value) => ({
    type: 'TEXT', id, name: id, fontSize, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value }, letterSpacing: { unit: 'PIXELS', value: 0 },
    characters: 'x', textStyleId: '',
  });
  const { samples } = await scanTextStyles([{
    type: 'FRAME', id: 'f', name: 'F', children: [
      mk('display', 96, 104), // 1.08배 — 진짜 px 행간(104% = 99.84px로 줄던 값)
      mk('big', 48, 120), // 2.5배 — 진짜 px 행간(120% = 57.6px로 절반이 되던 값)
      mk('pctish', 16, 150), // 9.4배 — px로는 불가능 → 150% 의도로 읽는다
    ],
  }]);
  const at = (fs) => samples.find((s) => s.fontSize === fs);
  // 시그니처(px)가 입력값 그대로여야 한다 — 여기가 틀리면 화면 행간이 실제로 바뀐다.
  assert.equal(at(96).lineHeight, 104);
  assert.equal(at(96).lineHeightPercent, 0); // % 축도 안 붙는다
  assert.equal(at(48).lineHeight, 120);
  assert.equal(at(16).lineHeight, 24); // 150% → 24px
  assert.equal(at(16).lineHeightPercent, 150); // 이 경우만 % 의도
});

test('createSemanticTextStyles — %행간은 PERCENT로 등록하고 행간 바인딩은 생략(px 강제 회피)', async () => {
  const figma = installFigma();
  const r = await createSemanticTextStyles(
    [{ name: 'body', fontSize: 16, lineHeight: 24, lineHeightPercent: 150, letterSpacing: 0, family: 'Inter', style: 'Regular' }],
  );
  const style = figma._state.textStyles.find((s) => s.name === 'body');
  assert.deepEqual(style.lineHeight, { value: 150, unit: 'PERCENT' }); // %로 등록
  assert.ok(style.boundVariables.fontSize); // 크기는 그대로 바인딩
  assert.equal(style.boundVariables.lineHeight, undefined); // 행간만 미바인딩
  assert.equal(r.bound, 1); // fontSize 만
  assert.deepEqual(r.missing, []); // 의도된 미바인딩은 경고가 아니다
  assert.equal(r.notes.length, 1);
  assert.ok(r.notes[0].includes('150%'));

  // A안: %행간은 변수를 만들지 않는다(px 스냅샷·역할 별칭 모두 없음) — 스타일이 %를 보관한다.
  assert.equal(findVar(figma, 'Global', 'line-height/24'), undefined);
  assert.equal(findVar(figma, 'Semantic', 'line-height/body'), undefined);
});

test('createSemanticTextStyles — px 정수 행간만 변수·별칭이 되고 스타일에 바인딩된다(A안)', async () => {
  const figma = installFigma();
  const r = await createSemanticTextStyles(
    [
      { name: 'h1', fontSize: 24, lineHeight: 36, lineHeightPercent: 150, letterSpacing: 0, family: 'Inter', style: 'Bold' }, // % → 변수 없음
      { name: 'h2', fontSize: 20, lineHeight: 28, letterSpacing: 0, family: 'Inter', style: 'Bold' }, // px 정수 → 변수+바인딩
      { name: 'h3', fontSize: 13, lineHeight: 19.5, letterSpacing: 0, family: 'Inter', style: 'Bold' }, // px 소수 → 변수 없음, 누락 아님
    ],
  );
  assert.equal(findVar(figma, 'Global', 'line-height/36'), undefined);
  assert.equal(findVar(figma, 'Global', 'line-height/28').valuesByMode['mode:Global'], 28);
  assert.ok(findVar(figma, 'Semantic', 'line-height/h2'));
  assert.ok(figma._state.textStyles.find((s) => s.name === 'h2').boundVariables.lineHeight);
  assert.equal(findVar(figma, 'Global', 'line-height/19_5'), undefined);
  assert.deepEqual(r.missing, []);
});

test('createSemanticTextStyles — 기존 %스타일을 rename해도 %가 유지되고 바인딩되지 않는다', async () => {
  const figma = installFigma();
  await createSemanticTextStyles(
    [{ name: 'body', fontSize: 16, lineHeight: 24, lineHeightPercent: 150, letterSpacing: 0, family: 'Inter', style: 'Regular' }],
  );
  const style = figma._state.textStyles.find((s) => s.name === 'body');

  // 재스캔: 같은 스타일에 앵커된 채 이름만 바꿈
  const r = await createSemanticTextStyles(
    [{ name: 'text/base', fontSize: 16, lineHeight: 24, lineHeightPercent: 150, letterSpacing: 0, family: 'Inter', style: 'Regular', boundStyleId: style.id }],
  );
  assert.equal(style.name, 'text/base'); // rename 됨
  assert.deepEqual(style.lineHeight, { value: 150, unit: 'PERCENT' }); // 타이포 보존
  assert.equal(style.boundVariables.lineHeight, undefined); // 바인딩이 %를 px로 뭉개지 않았다
  assert.ok(r.notes.some((n) => n.includes('150%')));
});

test('createSemanticTextStyles — 같은 px 이름에 원본이 갈리면 px로 기록(다른 역할 내보내기 오염 방지)', async () => {
  const figma = installFigma();
  const r = await createSemanticTextStyles(
    [
      { name: 'body', fontSize: 16, lineHeight: 24, lineHeightPercent: 150, letterSpacing: 0, family: 'Inter', style: 'Regular' },
      { name: 'h2', fontSize: 24, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Bold' }, // 같은 24px, 원본은 px
    ],
  );
  // A안: 변수는 px 원본(h2)에서만 생기고 %(body)는 변수·설명을 남기지 않는다.
  const g = findVar(figma, 'Global', 'line-height/24');
  assert.equal(g.valuesByMode['mode:Global'], 24);
  assert.ok(!g.description);
  assert.ok(!r.notes.some((n) => n.includes('원본이 달라'))); // 충돌 자체가 없다
  assert.ok(findVar(figma, 'Semantic', 'line-height/h2'));
  assert.equal(findVar(figma, 'Semantic', 'line-height/body'), undefined);

  // 스타일 자체의 단위는 역할별로 각각 유지된다
  assert.deepEqual(figma._state.textStyles.find((s) => s.name === 'body').lineHeight, { value: 150, unit: 'PERCENT' });
  assert.deepEqual(figma._state.textStyles.find((s) => s.name === 'h2').lineHeight, { value: 24, unit: 'PIXELS' });
});

/* ---------- 자간 %: 행간과 동일 패턴(등록 단위 보존·바인딩 생략) ---------- */

test('scanTextStyles — %자간은 px 환산과 원본 % 를 함께 싣는다', async () => {
  installFigma();
  const mk = (id, fontSize, letterSpacing) => ({
    type: 'TEXT', id, name: id, fontSize, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing, characters: 'x', textStyleId: '',
  });
  const { samples } = await scanTextStyles([{
    type: 'FRAME', id: 'f', name: 'F', children: [
      mk('pct', 16, { unit: 'PERCENT', value: 2 }),
      mk('neg', 16, { unit: 'PERCENT', value: -2 }),
      mk('px', 20, { unit: 'PIXELS', value: 0.41 }), // 2.05% — 정수 % 복구 대상 아님
    ],
  }]);
  const pct = samples.find((s) => s.letterSpacingPercent === 2);
  assert.equal(pct.letterSpacing, 0.32); // 2% × 16
  assert.equal(pct.letterSpacingPercent, 2);
  const neg = samples.find((s) => s.letterSpacingPercent === -2);
  assert.equal(neg.letterSpacing, -0.32);
  assert.equal(neg.letterSpacingPercent, -2);
  assert.equal(samples.find((s) => s.fontSize === 20).letterSpacingPercent, 0);
});

test('scanTextStyles — 스타일 없이 변수만 묶여 있어도 description %를 복구', async () => {
  const figma = installFigma();
  const global = figma.variables.createVariableCollection('Global');
  const g = figma.variables.createVariable('line-height/24', global, 'FLOAT');
  g.setValueForMode(global.defaultModeId, 24);
  g.description = '150%';
  const ls = figma.variables.createVariable('letter-spacing/-0_32', global, 'FLOAT');
  ls.setValueForMode(global.defaultModeId, -0.32);
  ls.description = '-2%';
  const node = {
    type: 'TEXT', id: 't1', name: 'Bound', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    // 바인딩 때문에 해석값은 px
    lineHeight: { unit: 'PIXELS', value: 24 },
    letterSpacing: { unit: 'PIXELS', value: -0.32 },
    characters: 'x', textStyleId: '',
    boundVariables: {
      lineHeight: [{ type: 'VARIABLE_ALIAS', id: g.id }],
      letterSpacing: [{ type: 'VARIABLE_ALIAS', id: ls.id }],
    },
  };
  const { samples } = await scanTextStyles([node]);
  assert.equal(samples[0].lineHeightPercent, 150);
  assert.equal(samples[0].letterSpacingPercent, -2);
});

test('scanTextStyles — 노드가 px로 보여도 연결된 % 스타일 정의를 우선한다', async () => {
  const figma = installFigma();
  const st = figma.createTextStyle();
  st.name = 'body';
  st.fontName = { family: 'Inter', style: 'Regular' };
  st.fontSize = 16;
  st.lineHeight = { value: 150, unit: 'PERCENT' };
  st.letterSpacing = { value: -2, unit: 'PERCENT' };
  // 노드는 해석된 px만 들고 있음(변수/표시 경로). 스타일 id로 연결.
  const node = {
    type: 'TEXT', id: 't1', name: 'Body', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PIXELS', value: -0.32 },
    characters: 'x', textStyleId: st.id,
  };
  const { samples } = await scanTextStyles([node]);
  assert.equal(samples.length, 1);
  assert.equal(samples[0].lineHeightPercent, 150);
  assert.equal(samples[0].letterSpacingPercent, -2);
  assert.equal(samples[0].styleId, st.id);
});

test('scanTextStyles — 스타일 없는 텍스트도 PIXELS로 떨어진 % 행간 숫자를 복구', async () => {
  installFigma();
  const { samples } = await scanTextStyles([{
    type: 'TEXT', id: 't1', name: 'Raw', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    // Figma UI는 150%인데 단위만 PIXELS로 떨어지는 경우
    lineHeight: { unit: 'PIXELS', value: 150 },
    letterSpacing: { unit: 'PERCENT', value: -2 },
    characters: 'x', textStyleId: '',
  }]);
  assert.equal(samples[0].lineHeightPercent, 150);
  assert.equal(samples[0].lineHeight, 24); // 150% × 16
  assert.equal(samples[0].letterSpacingPercent, -2);
});

test('scanTextStyles — 흔한 비율(16→24=150%)이어도 px 행간은 px로 둔다', async () => {
  installFigma();
  // 24px 의도와 150% 의도는 이 값만으로 구분할 수 없다. %로 뒤집으면 등록 단위가 바뀌고
  // 행간 변수 바인딩이 생략돼, 같은 램프에서 24/32는 변수가 있고 24/36은 없는 상태가 된다.
  const { samples } = await scanTextStyles([{
    type: 'TEXT', id: 't1', name: 'PxRatio', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: 24 },
    letterSpacing: { unit: 'PIXELS', value: 1 },
    characters: 'x', textStyleId: '',
  }]);
  assert.equal(samples[0].lineHeightPercent, 0);
  assert.equal(samples[0].lineHeight, 24);
  assert.equal(samples[0].letterSpacingPercent, 0);
  assert.equal(samples[0].letterSpacing, 1);
});

test('createSemanticTextStyles — px 행간으로 스캔한 스타일은 행간 변수까지 연결한다', async () => {
  const figma = installFigma();
  const { samples } = await scanTextStyles([{
    type: 'TEXT', id: 't1', name: 'Body', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    characters: 'x', textStyleId: '',
  }]);
  const s = samples[0];
  const r = await createSemanticTextStyles([{
    name: 'body', fontSize: s.fontSize, lineHeight: s.lineHeight, lineHeightPercent: s.lineHeightPercent,
    letterSpacing: s.letterSpacing, family: s.family, style: s.style,
  }]);
  const style = figma._state.textStyles.find((x) => x.name === 'body');
  assert.equal(style.lineHeight.unit, 'PIXELS'); // %로 뒤집히지 않는다
  assert.equal(style.lineHeight.value, 24);
  assert.ok(style.boundVariables?.lineHeight, 'line-height 변수가 연결돼야 한다');
  assert.ok(!r.notes.some((n) => n.includes('연결 안 함'))); // %를 지키느라 변수를 안 붙인 알림이 없어야
});

test('scanTextStyles — 흔하지 않은 px 행간(23px)은 %로 오인하지 않는다', async () => {
  installFigma();
  const { samples } = await scanTextStyles([{
    type: 'TEXT', id: 't1', name: 'Odd', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: 23 },
    letterSpacing: { unit: 'PIXELS', value: 1 },
    characters: 'x', textStyleId: '',
  }]);
  assert.equal(samples[0].lineHeightPercent, 0);
  assert.equal(samples[0].lineHeight, 23);
});

test('scanTextStyles — 스타일 없는 환산 px 자간(-0.32)도 정수 %로 복구', async () => {
  installFigma();
  const { samples } = await scanTextStyles([{
    type: 'TEXT', id: 't1', name: 'Ls', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: 23 },
    letterSpacing: { unit: 'PIXELS', value: -0.32 },
    characters: 'x', textStyleId: '',
  }]);
  assert.equal(samples[0].letterSpacingPercent, -2);
  assert.equal(samples[0].letterSpacing, -0.32);
});

test('nameTextStyles — 앵커된 기존 % 스타일이면 노드가 px여도 스펙에 %를 싣는다', () => {
  const clusters = [{
    fontSize: 16, lineHeight: 24, lineHeightPercent: 0, letterSpacing: -0.32, letterSpacingPercent: 0,
    family: 'Inter', style: 'Regular', count: 1, sample: 'Body', styleIds: ['style:1'],
  }];
  const existing = [{
    id: 'style:1', name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: -0.32,
    family: 'Inter', style: 'Regular', lineHeightPercent: 150, letterSpacingPercent: -2,
  }];
  const specs = nameTextStyles(clusters, existing);
  assert.equal(specs.length, 1);
  assert.equal(specs[0].boundStyleId, 'style:1');
  assert.equal(specs[0].lineHeightPercent, 150);
  assert.equal(specs[0].letterSpacingPercent, -2);
});

test('createSemanticTextStyles — %자간은 PERCENT로 등록하고 자간 바인딩은 생략', async () => {
  const figma = installFigma();
  const r = await createSemanticTextStyles(
    [{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0.32, letterSpacingPercent: 2, family: 'Inter', style: 'Regular' }],
  );
  const style = figma._state.textStyles.find((s) => s.name === 'body');
  assert.deepEqual(style.letterSpacing, { value: 2, unit: 'PERCENT' });
  assert.ok(style.boundVariables.fontSize);
  assert.ok(style.boundVariables.lineHeight); // 행간은 px라 바인딩 유지
  assert.equal(style.boundVariables.letterSpacing, undefined);
  assert.equal(r.bound, 2); // fontSize + lineHeight
  assert.deepEqual(r.missing, []);
  assert.ok(r.notes.some((n) => n.includes('2%')));

  // A안: %자간은 변수를 만들지 않는다.
  assert.equal(findVar(figma, 'Global', 'letter-spacing/0_32'), undefined);
  assert.equal(findVar(figma, 'Semantic', 'letter-spacing/body'), undefined);
});

test('createSemanticTextStyles — 음수 %자간도 PERCENT로 등록·바인딩 생략', async () => {
  const figma = installFigma();
  const r = await createSemanticTextStyles(
    [{ name: 'tight', fontSize: 16, lineHeight: 24, letterSpacing: -0.32, letterSpacingPercent: -2, family: 'Inter', style: 'Regular' }],
  );
  const style = figma._state.textStyles.find((s) => s.name === 'tight');
  assert.deepEqual(style.letterSpacing, { value: -2, unit: 'PERCENT' });
  assert.equal(style.boundVariables.letterSpacing, undefined);
  assert.ok(r.notes.some((n) => n.includes('-2%')));
  assert.equal(findVar(figma, 'Global', 'letter-spacing/-0_32'), undefined); // A안: 변수 없음
});

test('createSemanticTextStyles — 기존 %자간 스타일을 rename해도 %가 유지되고 바인딩되지 않는다', async () => {
  const figma = installFigma();
  await createSemanticTextStyles(
    [{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0.32, letterSpacingPercent: 2, family: 'Inter', style: 'Regular' }],
  );
  const style = figma._state.textStyles.find((s) => s.name === 'body');
  const r = await createSemanticTextStyles(
    [{ name: 'text/base', fontSize: 16, lineHeight: 24, letterSpacing: 0.32, letterSpacingPercent: 2, family: 'Inter', style: 'Regular', boundStyleId: style.id }],
  );
  assert.equal(style.name, 'text/base');
  assert.deepEqual(style.letterSpacing, { value: 2, unit: 'PERCENT' });
  assert.equal(style.boundVariables.letterSpacing, undefined);
  assert.ok(r.notes.some((n) => n.includes('2%')));
});

test('createSemanticTextStyles — 이미 변수가 묶인 스타일은 스캔 %가 와도 연결을 지킨다', async () => {
  const figma = installFigma();
  // 1차: % 없이 px 정수로 등록 → PIXELS + letterSpacing 변수 바인딩(A안: px 정수만 변수)
  await createSemanticTextStyles(
    [{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 1, family: 'Inter', style: 'Regular' }],
  );
  const style = figma._state.textStyles.find((s) => s.name === 'body');
  assert.deepEqual(style.letterSpacing, { value: 1, unit: 'PIXELS' });
  assert.ok(style.boundVariables.letterSpacing, '1차에 자간 변수 연결');

  // 2차: 같은 앵커 + 스캔이 %를 실어 옴. %는 px 값을 보고 세운 추측이고 바인딩은 사실이라,
  // 값을 안 바꾼 재등록이 연결을 끊어선 안 된다 — 교정을 미루고 notes로 알린다.
  const r = await createSemanticTextStyles(
    [{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 1, letterSpacingPercent: 6, family: 'Inter', style: 'Regular', boundStyleId: style.id }],
  );
  assert.deepEqual(style.letterSpacing, { value: 1, unit: 'PIXELS' }); // 그대로
  assert.ok(style.boundVariables.letterSpacing, '연결 유지');
  assert.ok(r.notes.some((n) => n.includes('kept the letter spacing variable')));
});

test('createSemanticTextStyles — 묶인 변수가 없으면 스캔 %로 단위를 교정한다', async () => {
  const figma = installFigma();
  // 자간 역할 변수가 없으니 1차 등록에서 바인딩이 생기지 않는다.
  await createSemanticTextStyles(
    [{ name: 'solo', fontSize: 16, lineHeight: 24, letterSpacing: 0.32, family: 'Inter', style: 'Regular' }],
  );
  const style = figma._state.textStyles.find((s) => s.name === 'solo');
  style.boundVariables = {}; // 연결 없는 상태(사용자가 직접 만든 스타일)
  style.letterSpacing = { value: 0.32, unit: 'PIXELS' };

  await createSemanticTextStyles(
    [{ name: 'solo', fontSize: 16, lineHeight: 24, letterSpacing: 0.32, letterSpacingPercent: 2, family: 'Inter', style: 'Regular', boundStyleId: style.id }],
  );
  assert.deepEqual(style.letterSpacing, { value: 2, unit: 'PERCENT' }); // 잃을 게 없으면 교정
});

test('createSemanticTextStyles — 같은 px 자간 이름에 원본이 갈리면 px로 기록', async () => {
  const figma = installFigma();
  const r = await createSemanticTextStyles(
    [
      { name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 1, letterSpacingPercent: 6, family: 'Inter', style: 'Regular' }, // % → 변수 없음
      { name: 'label', fontSize: 32, lineHeight: 40, letterSpacing: 1, family: 'Inter', style: 'Bold' }, // 같은 1px, 원본은 px → 변수
    ],
  );
  const g = findVar(figma, 'Global', 'letter-spacing/1');
  assert.equal(g.valuesByMode['mode:Global'], 1);
  assert.ok(!g.description);
  assert.ok(!r.notes.some((n) => n.includes('원본이 달라'))); // A안: %는 변수를 안 만드니 충돌이 없다
  assert.ok(findVar(figma, 'Semantic', 'letter-spacing/label'));
  assert.equal(findVar(figma, 'Semantic', 'letter-spacing/body'), undefined);
  assert.deepEqual(figma._state.textStyles.find((s) => s.name === 'body').letterSpacing, { value: 6, unit: 'PERCENT' });
  assert.deepEqual(figma._state.textStyles.find((s) => s.name === 'label').letterSpacing, { value: 1, unit: 'PIXELS' });
});

/* themeApply.ts(다크) 테스트는 파일 끝 — D-T1(ia-v3 13.7 · A.25) */

/* ================= 플러그인 컬렉션 · 사용자 컬렉션(§2.13, A.12) ================= */
const withRoot = (figma) => {
  const data = {};
  figma.root = { getPluginData: (k) => data[k] ?? '', setPluginData: (k, v) => { data[k] = v; } };
  return data;
};
const rgbOf = (hex) => ({ r: parseInt(hex.slice(1, 3), 16) / 255, g: parseInt(hex.slice(3, 5), 16) / 255, b: parseInt(hex.slice(5, 7), 16) / 255 });
const colorTok = (hex, use = 'color/background') => ({ name: `color/${hex.slice(1)}`, category: 'color', sources: ['fill'], value: hex, uses: [{ name: use, count: 1 }] });

test('B.155 AD-D1 · AD-D2 — 표시 없는 Global은 이어받지 않고 DSL Global을 만든다 · 사용자 Global에는 쓰지 않음', async () => {
  const figma = installFigma();
  withRoot(figma);
  figma._userCols = true;
  const g1 = figma.variables.createVariableCollection('Global');
  figma._userCols = false;
  await createTokens([{ name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 }], 16);
  const v = figma._state.variables.find((x) => x.name === 'spacing/8');
  const col = figma._state.collections.find((c) => c.id === v.variableCollectionId);
  assert.notEqual(col.id, g1.id);
  assert.equal(col.name, 'DSL Global');
  assert.equal(col._pd['dsl.owned'], 'global');
  assert.equal(g1._pd['dsl.owned'], undefined); // 표시를 달지 않음
  assert.equal(figma._state.variables.filter((x) => x.variableCollectionId === g1.id).length, 0);
});

test('플러그인 컬렉션 — 이름을 Global로 바꾼 플러그인 Semantic은 이어받지 않고 새 Global을 만든다(이름 겹침 → DSL Global, B.155) · 예전 계층 지정은 무시', async () => {
  const figma = installFigma();
  const data = withRoot(figma);
  figma._userCols = true;
  const ps = figma.variables.createVariableCollection('Global');
  figma._userCols = false;
  ps.setPluginData('dsl.owned', 'semantic');
  const prim = figma.variables.createVariableCollection('Primitives');
  data['dsl.collectionRoles'] = JSON.stringify({ [prim.id]: 'global' }); // 예전 지정 — 읽지 않는다
  await createTokens([{ name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 }], 16);
  const v = figma._state.variables.find((x) => x.name === 'spacing/8');
  const col = figma._state.collections.find((c) => c.id === v.variableCollectionId);
  assert.notEqual(col.id, ps.id);
  assert.notEqual(col.id, prim.id);
  assert.equal(col.name, 'DSL Global');
  assert.equal(col._pd['dsl.owned'], 'global');
});

test('만들기 — 쓰임이 있는 토큰은 같은 값 사용자 Global을 재사용(플러그인 Global 안 생김) · 역할은 플러그인 Semantic에서 사용자 Global을 가리킴 · reuseMap', async () => {
  const figma = installFigma();
  const data = withRoot(figma);
  const prim = figma.variables.createVariableCollection('Primitives');
  const blue = figma.variables.createVariable('blue/500', prim, 'COLOR');
  blue.scopes = ['ALL_SCOPES'];
  blue.setValueForMode(prim.defaultModeId, rgbOf('#0066ff'));
  const before = figma._state.variables.filter((v) => v.variableCollectionId === prim.id).length;
  const toks = [colorTok('#0066ff')];
  const s = await createTokens(toks, 16);
  assert.equal(s.created, 0);
  assert.equal(s.globals, 0); // 재사용은 세지 않는다
  assert.equal(s.globalOf.get('color/0066ff'), blue.id);
  assert.equal(figma._state.collections.some((c) => c.name === 'Global'), false);
  assert.equal(JSON.parse(data['dsl.reuseMap'])['color/0066ff'], blue.id);
  const roles = await createUsageRoles(toks, false, s.globalOf);
  assert.equal(roles, 1);
  const sem = figma._state.collections.find((c) => c._pd['dsl.owned'] === 'semantic');
  assert.ok(sem);
  const role = figma._state.variables.find((v) => v.variableCollectionId === sem.id);
  assert.deepEqual(role.valuesByMode[sem.defaultModeId], { type: 'VARIABLE_ALIAS', id: blue.id });
  // 사용자 컬렉션에 변수 · 모드가 늘지 않는다
  assert.equal(figma._state.variables.filter((v) => v.variableCollectionId === prim.id).length, before);
  assert.equal(prim.modes.length, 1);
  // 미리보기도 같은 판단 — 재사용은 생성 수에 넣지 않는다
  const pv = await previewCreateTokens(toks, 16);
  assert.equal(pv.created + pv.updated, 0);
});

test('만들기 — 쓰임이 없는 토큰(글자 등)은 같은 값 사용자 Global이 있어도 플러그인 Global에 만든다', async () => {
  const figma = installFigma();
  withRoot(figma);
  const prim = figma.variables.createVariableCollection('Primitives');
  const n = figma.variables.createVariable('size/16', prim, 'FLOAT');
  n.scopes = ['ALL_SCOPES'];
  n.setValueForMode(prim.defaultModeId, 16);
  const s = await createTokens([{ name: 'font-size/16', category: 'fontSize', sources: ['fontSize'], value: 16 }], 16);
  assert.equal(s.created, 1);
  assert.equal(findVar(figma, 'Global', 'font-size/16').variableCollectionId !== prim.id, true);
});

test('역할 매핑 표 — 이름은 직접 값 Global에서, 없으면 reuseMap(별칭으로 바뀐 항목은 버림) · 플러그인 Semantic에 만든다', async () => {
  const figma = installFigma();
  const data = withRoot(figma);
  const prim = figma.variables.createVariableCollection('Primitives');
  const blue = figma.variables.createVariable('blue/500', prim, 'COLOR');
  blue.scopes = ['ALL_SCOPES'];
  blue.setValueForMode(prim.defaultModeId, rgbOf('#0066ff'));
  const red = figma.variables.createVariable('red/500', prim, 'COLOR');
  red.setValueForMode(prim.defaultModeId, rgbOf('#ff0000'));
  for (let i = 0; i < 6; i++) figma.variables.createVariable(`x/${i}`, prim, 'FLOAT').setValueForMode(prim.defaultModeId, i);
  data['dsl.reuseMap'] = JSON.stringify({ 'color/0066ff': blue.id, 'color/ff0000': red.id });
  // red를 별칭으로 바꾸면 그 항목은 낡은 것 — 쓰지 않는다
  red.setValueForMode(prim.defaultModeId, { type: 'VARIABLE_ALIAS', id: blue.id });
  const r = await createSemanticAliases({ 'color/background/default': 'color/0066ff', 'color/text/default': 'color/ff0000', 'color/border/default': 'red/500' });
  assert.deepEqual(r.missing.sort(), ['color/ff0000', 'red/500']); // 별칭 변수는 이름이 같아도 쓰지 않는다
  const sem = figma._state.collections.find((c) => c._pd['dsl.owned'] === 'semantic');
  const made = figma._state.variables.find((v) => v.variableCollectionId === sem.id && v.name === 'color/background/default');
  assert.deepEqual(made.valuesByMode[sem.defaultModeId], { type: 'VARIABLE_ALIAS', id: blue.id });
});

// S-2(ia-v4 §2.9 S2-P4 · S2-P5 · SC-D32 ②)로 기대가 바뀜: ① 플러그인 Global 컬렉션 안의 별칭 변수도 후보(사용자 변수 갈래)이고 별칭이 원시값보다 먼저다
// ② 원시값 후보끼리는 이름 오름차순 → 이름까지 같으면 사용자 컬렉션 먼저(전에는 "사용자 컬렉션 먼저 → 이름 순", 별칭 변수는 대상 아님).
test('연결 — 별칭이 먼저(플러그인 Global 안의 별칭도) · 원시값끼리는 이름 오름차순 → 같은 이름이면 사용자 컬렉션 먼저 · 새 역할은 플러그인 Semantic에(S2-P5)', async () => {
  const figma = installFigma();
  withRoot(figma);
  const g = figma.variables.createVariableCollection('Global'); // 이어받을 플러그인 Global
  const shortcut = figma.variables.createVariable('a/shortcut', g, 'COLOR'); // 별칭 변수
  const pg = figma.variables.createVariable('b/blue', g, 'COLOR');
  pg.setValueForMode(g.defaultModeId, rgbOf('#aa0000'));
  shortcut.setValueForMode(g.defaultModeId, { type: 'VARIABLE_ALIAS', id: pg.id });
  const prim = figma.variables.createVariableCollection('Primitives');
  const up = figma.variables.createVariable('z/red', prim, 'COLOR');
  up.setValueForMode(prim.defaultModeId, rgbOf('#aa0000'));
  for (const v of [shortcut, pg, up]) v.scopes = ['ALL_SCOPES'];
  const node = {
    type: 'FRAME', id: 'n', name: 'n',
    fills: [{ type: 'SOLID', color: { r: 0.6667, g: 0, b: 0 } }],
    layoutMode: 'NONE', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
    boundVariables: {}, setBoundVariable() {}, children: [],
  };
  const dry = await bindSelection([node], false);
  assert.equal(dry.candidates.length, 1);
  assert.equal(dry.candidates[0].variableId, shortcut.id); // 별칭 먼저 — 새 역할 없음
  assert.equal(dry.candidates[0].newRole, undefined);
  // 별칭이 없으면 원시값끼리 이름 오름차순(b/blue < z/red) — 유료는 그것을 가리키는 새 역할
  shortcut.remove();
  const dry2 = await bindSelection([node], false);
  assert.equal(dry2.candidates[0].newRole.globalId, pg.id);
  assert.equal(dry2.candidates[0].newRoleGlobalName, 'b/blue');
  // 이름까지 같으면 사용자 컬렉션 먼저
  const up2 = figma.variables.createVariable('b/blue', prim, 'COLOR');
  up2.setValueForMode(prim.defaultModeId, rgbOf('#aa0000'));
  up2.scopes = ['ALL_SCOPES'];
  const dry3 = await bindSelection([node], false);
  assert.equal(dry3.candidates[0].newRole.globalId, up2.id);
  // 무료는 그 원시값에 바로
  const free = await bindSelection([node], false, {}, { noNewRoles: true });
  assert.equal(free.candidates[0].variableId, up2.id);
});

test('팔레트 정리 — 플러그인 컬렉션 안에서만 지운다(사용자 컬렉션의 같은 패밀리 색은 보존)', async () => {
  const figma = installFigma();
  withRoot(figma);
  const g = figma.variables.createVariableCollection('Global');
  const prim = figma.variables.createVariableCollection('Primitives');
  figma.variables.createVariable('color/blue/100', g, 'COLOR').setValueForMode(g.defaultModeId, rgbOf('#ddeeff'));
  figma.variables.createVariable('color/blue/100', prim, 'COLOR').setValueForMode(prim.defaultModeId, rgbOf('#ddeeff'));
  const removed = await prunePaletteColors(['color/blue/500']);
  assert.equal(removed, 1);
  assert.equal(figma._state.variables.filter((v) => v.variableCollectionId === prim.id).length, 1);
});

test('A.18 팔레트 무료 — prunePaletteColors(globalOnly)는 Global의 옛 팔레트 색만 지우고 Semantic의 같은 이름 색은 남긴다', async () => {
  const mk = () => {
    const figma = installFigma();
    withRoot(figma);
    const g = figma.variables.createVariableCollection('Global');
    const sem = figma.variables.createVariableCollection('Semantic');
    figma.variables.createVariable('color/blue/100', g, 'COLOR').setValueForMode(g.defaultModeId, rgbOf('#ddeeff'));
    figma.variables.createVariable('color/blue/100', sem, 'COLOR').setValueForMode(sem.defaultModeId, rgbOf('#ddeeff'));
    return { figma, g, sem };
  };
  {
    const { figma, g, sem } = mk();
    const removed = await prunePaletteColors(['color/blue/500'], { globalOnly: true });
    assert.equal(removed, 1);
    assert.equal(figma._state.variables.filter((v) => v.variableCollectionId === g.id).length, 0);
    assert.equal(figma._state.variables.filter((v) => v.variableCollectionId === sem.id).length, 1, 'Semantic의 옛 거울은 남는다');
  }
  {
    const { figma } = mk();
    const removed = await prunePaletteColors(['color/blue/500']);
    assert.equal(removed, 2, '옵션 없으면 지금처럼 Global · Semantic 둘 다');
    assert.equal(figma._state.variables.length, 0);
  }
});

/* ---------- IA v3 §4.4: 변수 사용 수(보기 전용) — 인스턴스 안쪽 포함, 숨김 제외, 상한 없음 ---------- */
test('countUsage — 인스턴스 안쪽까지 세고 숨긴 레이어는 뺀다, 곳·레이어 수', async () => {
  const leaf = (id, varId, extra = {}) => ({ type: 'RECTANGLE', id, name: id, visible: true, fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: varId } } }], boundVariables: {}, ...extra });
  const inst = { type: 'INSTANCE', id: 'i', name: 'i', visible: true, boundVariables: {}, children: [leaf('in1', 'vA')] };
  const hidden = { ...leaf('h', 'vA'), visible: false };
  const two = { ...leaf('two', 'vA'), boundVariables: { itemSpacing: { type: 'VARIABLE_ALIAS', id: 'vB' }, paddingLeft: { type: 'VARIABLE_ALIAS', id: 'vB' } } };
  const root = { type: 'FRAME', id: 'r', name: 'r', visible: true, boundVariables: {}, children: [inst, hidden, two], parent: null };
  const r = countUsage([root]);
  assert.deepEqual(r.usage.get('vA'), { places: 2, layers: 2 }); // in1(인스턴스 안쪽) + two, 숨긴 h 제외
  assert.deepEqual(r.usage.get('vB'), { places: 2, layers: 1 }); // 한 레이어의 두 자리
  assert.deepEqual(r.nodesById.get('vA').sort(), ['in1', 'two']);
  assert.equal(r.scanned, 4); // r, i, in1, two
});
test('countUsage · findUsers — 700곳도 상한 없이 센다', async () => {
  const kids = Array.from({ length: 700 }, (_, i) => ({ type: 'RECTANGLE', id: `n${i}`, name: `n${i}`, visible: true, fills: [], boundVariables: { width: { type: 'VARIABLE_ALIAS', id: 'vW' } } }));
  const root = { type: 'FRAME', id: 'r', name: 'r', visible: true, boundVariables: {}, children: kids, parent: null };
  assert.deepEqual(countUsage([root]).usage.get('vW'), { places: 700, layers: 700 });
  const f = findUsers([root], new Set(['vW', 'other']));
  assert.equal(f.nodes.length, 700);
  assert.equal(f.places, 700);
});

/* ---------- IA v4 §4.1 카드 3 — 삭제된 변수 연결 풀기 ---------- */
test('boundVariableIds — 글자 구간 배열은 모든 원소를 읽는다(IA v4 B.1)', () => {
  const t = { type: 'TEXT', id: 't', name: 't', visible: true, fills: [], boundVariables: { fontSize: [{ type: 'VARIABLE_ALIAS', id: 'vA' }, { type: 'VARIABLE_ALIAS', id: 'vDel' }] } };
  assert.deepEqual(boundVariableIds(t).sort(), ['vA', 'vDel']);
});
/**
 * 실제 Figma처럼 getStyledTextSegments의 속성 이름을 검증하는 모의 — 허용 목록은 Figma가 돌려준 검증 오류 원문 그대로(B.63, 2026-12-02 실기).
 * 연결 이름(fontFamily)은 이 목록에 없다 — 넘기면 실제 Figma처럼 던진다.
 */
const SEGMENT_FIELDS = ['fontSize', 'fontName', 'fontWeight', 'fontStyle', 'textDecoration', 'textDecorationStyle', 'textDecorationSkipInk', 'textDecorationOffset', 'textDecorationThickness', 'textDecorationColor', 'textCase', 'lineHeight', 'letterSpacing', 'fills', 'textStyleId', 'fillStyleId', 'listOptions', 'indentation', 'hyperlink', 'openTypeFeatures', 'boundVariables', 'textStyleOverrides', 'paragraphSpacing', 'listSpacing', 'paragraphIndent', 'textWrapStyle'];
const strictSegments = (segs) => (fields) => {
  fields.forEach((f, i) => {
    if (!SEGMENT_FIELDS.includes(f)) throw new Error(`in getStyledTextSegments: Property "getStyledTextSegments" failed validation: Invalid option: expected one of ${SEGMENT_FIELDS.map((x) => `"${x}"`).join('|')} at index ${i}`);
  });
  return segs;
};
test('deletedBindings · countDeleted · unbindDeleted — 삭제된 자리만, 살아 있는 연결은 그대로', async () => {
  installFigma();
  const alias = (id) => ({ type: 'VARIABLE_ALIAS', id });
  const unboundFields = [];
  const ranges = [];
  const rect = {
    type: 'RECTANGLE', id: 'r1', name: 'r1', visible: true,
    fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias('vDel') } }, { type: 'SOLID', color: { r: 1, g: 1, b: 1 }, boundVariables: { color: alias('vLive') } }],
    strokes: [],
    effects: [{ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: alias('vDel') } }],
    boundVariables: { width: alias('vDel'), height: alias('vLive'), layoutGrids: [alias('vDel')] },
    setBoundVariable(f, v) { if (v === null) { unboundFields.push(f); delete this.boundVariables[f]; } },
  };
  const text = {
    type: 'TEXT', id: 't1', name: 't1', visible: true, characters: 'abcd', fontName: { family: 'Inter', style: 'Regular' },
    fills: [], boundVariables: { fontSize: [alias('vLive'), alias('vDel')], textRangeFills: [alias('vDel')] },
    getRangeAllFontNames: () => [{ family: 'Inter', style: 'Regular' }],
    getStyledTextSegments: strictSegments([{ start: 0, end: 2, boundVariables: { fontSize: alias('vLive') } }, { start: 2, end: 4, boundVariables: { fontSize: alias('vDel') } }]),
    setRangeBoundVariable(s, e, f, v) { ranges.push([s, e, f, v]); },
    setBoundVariable() { throw new Error('구간 속성에 레이어 전체를 부르면 안 됨'); },
  };
  const hidden = { ...rect, id: 'h', visible: false };
  const root = { type: 'FRAME', id: 'root', name: 'root', visible: true, fills: [], boundVariables: {}, children: [rect, text, hidden], parent: null };
  const del = new Set(['vDel']);
  const places = deletedBindings(rect, del);
  assert.deepEqual(places.map((p) => p.kind).sort(), ['effect', 'field', 'paint']); // layoutGrids는 범위 밖
  assert.deepEqual(deletedBindings(text, del), [{ kind: 'range', field: 'fontSize', start: 2, end: 4 }]); // textRangeFills는 범위 밖
  assert.deepEqual(countDeleted([root], del), { count: 4, nodeIds: ['t1', 'r1'] }); // 숨긴 레이어 제외
  const r = await unbindDeleted([root], del);
  assert.deepEqual(r, { unbound: 4, failed: 0, failReasons: {} });
  assert.equal(rect.fills[0].boundVariables.color, undefined);
  assert.equal(rect.fills[1].boundVariables.color.id, 'vLive'); // 살아 있는 연결은 그대로
  assert.equal(rect.effects[0].boundVariables.color, undefined);
  assert.deepEqual(unboundFields, ['width']);
  assert.equal(rect.boundVariables.height.id, 'vLive');
  assert.deepEqual(ranges, [[2, 4, 'fontSize', null]]);
});
test('B.63 deletedBindings — 글꼴 종류(fontFamily)에 삭제된 변수가 붙은 글자도 조회가 멈추지 않고 구간으로 센다 · 연결 풀기', async () => {
  installFigma();
  const alias = (id) => ({ type: 'VARIABLE_ALIAS', id });
  const ranges = [];
  const text = {
    type: 'TEXT', id: 'tf', name: 'tf', visible: true, characters: 'abcdef', fontName: { family: 'Inter', style: 'Regular' },
    fills: [], boundVariables: { fontFamily: [alias('vDel'), alias('vLive')], fontWeight: [alias('vDel')] },
    getRangeAllFontNames: () => [{ family: 'Inter', style: 'Regular' }],
    getStyledTextSegments: strictSegments([
      { start: 0, end: 3, boundVariables: { fontFamily: alias('vDel'), fontWeight: alias('vDel') } },
      { start: 3, end: 6, boundVariables: { fontFamily: alias('vLive') } },
    ]),
    setRangeBoundVariable(s, e, f, v) { ranges.push([s, e, f, v]); },
    setBoundVariable() { throw new Error('구간 속성에 레이어 전체를 부르면 안 됨'); },
  };
  const root = { type: 'FRAME', id: 'root', name: 'root', visible: true, fills: [], boundVariables: {}, children: [text], parent: null };
  const del = new Set(['vDel']);
  // 고치기 전에는 fontFamily를 구간 속성 이름으로 넘겨 여기서 검증 오류가 났다(SCAN_USAGE 전체 실패 → 카드 3 없음 · "글꼴" Toast)
  assert.deepEqual(deletedBindings(text, del), [
    { kind: 'range', field: 'fontFamily', start: 0, end: 3 },
    { kind: 'range', field: 'fontWeight', start: 0, end: 3 },
  ]);
  assert.deepEqual(countDeleted([root], del), { count: 2, nodeIds: ['tf'] });
  const r = await unbindDeleted([root], del);
  assert.deepEqual(r, { unbound: 2, failed: 0, failReasons: {} });
  assert.deepEqual(ranges, [[0, 3, 'fontFamily', null], [0, 3, 'fontWeight', null]]); // 살아 있는 3–6 fontFamily는 그대로
});

/* ================= IA v3 §2.11 — 레이어에 하는 일 ================= */
test('bindSelection — 색 "같은 값": 투명도 ≠ 1인 색 변수는 대상에서 빠지고 같은 색의 불투명 변수에 붙음', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'color/000000', category: 'color', sources: ['fill'], value: '#000000' }], 16);
  const g = figma._state.collections.find((c) => c.name === 'Global');
  // 같은 #000000이지만 alpha 0.5 — 높은 tier여도 대상이 아니다.
  const comp = figma.variables.createVariableCollection('Component');
  const half = figma.variables.createVariable('scrim', comp, 'COLOR');
  half.scopes = ['ALL_SCOPES'];
  half.setValueForMode(comp.defaultModeId, { r: 0, g: 0, b: 0, a: 0.5 });
  const mk = (id) => ({ type: 'FRAME', id, name: id, fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }], layoutMode: 'NONE', setBoundVariable() {} });

  const a = mk('a');
  await bindSelection([a]);
  assert.equal(roleTarget(figma, a.fills[0].boundVariables.color.id), findVar(figma, 'Global', 'color/000000').id);

  // 불투명 변수가 없으면 '매칭 없음'
  findVar(figma, 'Global', 'color/000000').remove();
  const b = mk('b');
  const r = await bindSelection([b]);
  assert.equal(b.fills[0].boundVariables, undefined);
  assert.equal(r.reasons['no-match'], 1);
  assert.ok(g); // Global 컬렉션은 그대로
});

test('bindSelection — 스타일이 붙은 칠하기·선·효과·글자는 "스타일 사용 중"으로 건너뜀(mixed 포함)', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/000000', category: 'color', sources: ['fill', 'stroke', 'effectColor'], value: '#000000' },
      { name: 'font-size/16', category: 'fontSize', sources: ['fontSize'], value: 16 },
    ],
    16,
  );
  const black = () => ({ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, visible: true });
  const frame = {
    type: 'FRAME', id: 'f', name: 'f', layoutMode: 'NONE',
    fills: [black()], fillStyleId: 'S:fill',
    strokes: [black()], strokeStyleId: '', // 스타일 없음 → 붙는다
    effects: [{ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 1 }, visible: true }], effectStyleId: 'S:fx',
    setBoundVariable() {},
  };
  const text = {
    type: 'TEXT', id: 't', name: 't', characters: 'Hi', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PERCENT', value: 0 },
    fills: [black()], fillStyleId: figma.mixed, textStyleId: 'S:text',
    setRangeBoundVariable() { throw new Error('붙이면 안 됨'); },
  };
  const dry = await bindSelection([frame, text], false);
  assert.deepEqual(dry.candidates.map((c) => `${c.nodeId}.${c.field}`), ['f.strokes']);
  assert.equal(dry.reasons.styled, 4); // f.fills · f.effects · t.fills(mixed) · t.fontSize
  assert.deepEqual(
    dry.skips.filter((s) => s.reason === 'styled').map((s) => s.nodeId).sort(),
    ['f', 't'],
  );
  await bindSelection([frame, text]);
  assert.equal(frame.fills[0].boundVariables, undefined);
  assert.equal(frame.effects[0].boundVariables, undefined);
  assert.ok(frame.strokes[0].boundVariables.color);
  assert.equal(text.fills[0].boundVariables, undefined);
});

/** 체크한 자리 연결용 노드 등록(getNodeByIdAsync). */
function registerNodes(figma, nodes) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  figma.getNodeByIdAsync = async (id) => byId.get(id) ?? null;
}

test('bindSelectedItems — 연결 직전 다시 확인: 붙음·삭제된 변수·스타일·값 변화·투명도 다름은 건너뛰고 사유로 돌려줌, 같은 투명도면 연결', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
      { name: 'color/0066ff-a50', category: 'color', sources: ['fill'], value: '#0066ff', alpha: 0.5 },
      { name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 },
      { name: 'font-size/16', category: 'fontSize', sources: ['fontSize'], value: 16 },
    ],
    16,
  );
  const blue = findVar(figma, 'Global', 'color/0066ff');
  const blue50 = findVar(figma, 'Global', 'color/0066ff-a50');
  const sp8 = findVar(figma, 'Global', 'spacing/8');
  const fs16 = findVar(figma, 'Global', 'font-size/16');
  const mkFrame = (id, extra = {}) => ({
    type: 'FRAME', id, name: id, layoutMode: 'VERTICAL', itemSpacing: 8,
    fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }],
    boundVariables: {},
    setBoundVariable(field, v) { this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; },
    ...extra,
  });
  const ok = mkFrame('ok');
  const bound = mkFrame('bound', { boundVariables: { itemSpacing: { type: 'VARIABLE_ALIAS', id: sp8.id } } });
  const deleted = mkFrame('deleted', { boundVariables: { itemSpacing: { type: 'VARIABLE_ALIAS', id: 'VariableID:gone' } } });
  const styled = mkFrame('styled', { fillStyleId: 'S:1' });
  const changed = mkFrame('changed', { itemSpacing: 9, fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 } }] });
  const translucent = mkFrame('translucent', { fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 }, opacity: 0.5 }] });
  const half = mkFrame('half', { fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 }, opacity: 0.5 }] }); // 같은 투명도 변수 → 연결
  const zero = mkFrame('zero', { fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 }, opacity: 0.001 }] }); // 투명도 0으로 바뀜 → changed
  const ranges = [];
  const partial = {
    type: 'TEXT', id: 'partial', name: 'partial', characters: 'Hello', fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, fills: [], textStyleId: '',
    boundVariables: { fontSize: [{ type: 'VARIABLE_ALIAS', id: fs16.id }] }, // 앞 구간에만 붙음
    setRangeBoundVariable(s, e, f, v) { ranges.push([s, e, f, v.id]); },
  };
  const text = { ...partial, id: 'text', name: 'text', boundVariables: {} };
  registerNodes(figma, [ok, bound, deleted, styled, changed, translucent, half, zero, partial, text]);

  const items = [
    { nodeId: 'ok', field: 'fills', index: 0, variableId: blue.id },
    { nodeId: 'ok', field: 'itemSpacing', variableId: sp8.id },
    { nodeId: 'bound', field: 'itemSpacing', variableId: sp8.id },
    { nodeId: 'deleted', field: 'itemSpacing', variableId: sp8.id },
    { nodeId: 'styled', field: 'fills', index: 0, variableId: blue.id },
    { nodeId: 'changed', field: 'itemSpacing', variableId: sp8.id },
    { nodeId: 'changed', field: 'fills', index: 0, variableId: blue.id },
    { nodeId: 'changed', field: 'fills', index: 3, variableId: blue.id }, // 칠하기 자리가 없어짐
    { nodeId: 'translucent', field: 'fills', index: 0, variableId: blue.id }, // 50% 칠 + 불투명 변수 → changed
    { nodeId: 'half', field: 'fills', index: 0, variableId: blue50.id },
    { nodeId: 'zero', field: 'fills', index: 0, variableId: blue.id },
    { nodeId: 'partial', field: 'fontSize', variableId: fs16.id },
    { nodeId: 'text', field: 'fontSize', variableId: fs16.id },
    { nodeId: 'gone', field: 'width', variableId: sp8.id }, // 레이어가 없어짐
  ];
  const r = await bindSelectedItems(items);
  assert.equal(r.bound, 4); // ok.fills · ok.itemSpacing · half.fills · text.fontSize
  assert.deepEqual(r.reasons, { 'already-bound': 2, 'deleted-var': 1, styled: 1, changed: 6 });
  assert.equal(r.skipped, 10);
  assert.equal(half.fills[0].boundVariables.color.id, blue50.id);
  assert.equal(half.fills[0].opacity, 0.5, '레이어 값 그대로');
  assert.equal(zero.fills[0].boundVariables, undefined);
  assert.equal(ok.fills[0].boundVariables.color.id, blue.id);
  assert.equal(ok.boundVariables.itemSpacing.id, sp8.id);
  assert.equal(bound.boundVariables.itemSpacing.id, sp8.id);
  assert.equal(deleted.boundVariables.itemSpacing.id, 'VariableID:gone'); // 덮어쓰지 않음
  assert.equal(styled.fills[0].boundVariables, undefined);
  assert.equal(translucent.fills[0].boundVariables, undefined);
  assert.deepEqual(ranges, [[0, 5, 'fontSize', fs16.id]]); // 일부 구간이 붙은 글자는 채우지 않음
  // 칩용 레이어 목록 — 노드×사유, 필드 포함
  const keyed = r.skips.map((s) => `${s.nodeId}:${s.reason}`).sort();
  assert.deepEqual(keyed, ['bound:already-bound', 'changed:changed', 'deleted:deleted-var', 'partial:already-bound', 'styled:styled', 'translucent:changed', 'zero:changed']);
  assert.equal(r.skips.find((s) => s.nodeId === 'styled').field, 'fills');
});

test('bindSelectedItems — 숫자는 소수 둘째 자리까지 같으면 연결, 색 변수 투명도가 바뀌었으면 changed', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
      { name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 },
    ],
    16,
  );
  const blue = findVar(figma, 'Global', 'color/0066ff');
  const sp = findVar(figma, 'Global', 'spacing/16');
  const n = {
    type: 'FRAME', id: 'n', name: 'n', layoutMode: 'VERTICAL', itemSpacing: 15.9999, paddingLeft: 16.02,
    fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } }], boundVariables: {},
    setBoundVariable(field, v) { this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; },
  };
  registerNodes(figma, [n]);
  const g = figma._state.collections.find((c) => c.name === 'Global');
  blue.setValueForMode(g.defaultModeId, { r: 0, g: 0.4, b: 1, a: 0.8 }); // 미리보기 뒤 변수 투명도가 바뀜
  const r = await bindSelectedItems([
    { nodeId: 'n', field: 'itemSpacing', variableId: sp.id },
    { nodeId: 'n', field: 'paddingLeft', variableId: sp.id },
    { nodeId: 'n', field: 'fills', index: 0, variableId: blue.id },
  ]);
  assert.equal(r.bound, 1);
  assert.equal(n.boundVariables.itemSpacing.id, sp.id);
  assert.equal(n.boundVariables.paddingLeft, undefined);
  assert.equal(r.reasons.changed, 2);
});

/* ---- 찾기 · 연결의 수(§4.6, 2026-11-05) — 찾기는 상한 없이, 연결은 300곳씩 ---- */
async function linkFixture() {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
      { name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 },
      { name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 },
    ],
    16,
  );
  return { figma, blue: findVar(figma, 'Global', 'color/0066ff'), sp8: findVar(figma, 'Global', 'spacing/8'), sp16: findVar(figma, 'Global', 'spacing/16') };
}
const blueFill = () => ({ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 } });
function gapFrame(id, extra = {}) {
  return {
    type: 'FRAME', id, name: id, layoutMode: 'VERTICAL', itemSpacing: 8, fills: [], boundVariables: {},
    setBoundVariable(field, v) { this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; },
    ...extra,
  };
}

test('bindSelection dry-run — 후보 1,000곳을 상한 없이 전부 싣는다(candidateTotal 없음)', async () => {
  await linkFixture();
  const nodes = Array.from({ length: 1000 }, (_, i) => gapFrame(`g${i}`));
  const r = await bindSelection(nodes, false);
  assert.equal(r.candidates.length, 1000);
  assert.equal(r.candidates.filter((c) => c.field === 'itemSpacing').length, 1000);
  assert.equal('candidateTotal' in r, false);
  assert.equal(r.nodes.length, 1000); // 영향 레이어 전부
});

test('bindSelectedItems — 1,000곳을 300곳씩 연결하고 묶음마다 진행률(300 · 600 · 900 · 1000)', async () => {
  const { figma, sp8 } = await linkFixture();
  const nodes = Array.from({ length: 1000 }, (_, i) => gapFrame(`g${i}`));
  registerNodes(figma, nodes);
  const progress = [];
  let yields = 0;
  let written = 0;
  const r = await bindSelectedItems(
    nodes.map((n) => ({ nodeId: n.id, field: 'itemSpacing', variableId: sp8.id })),
    { onProgress: (done, total) => progress.push([done, total]), yieldToEvents: async () => { yields++; }, onBound: (n) => { written = n; } },
  );
  assert.equal(written, 1000); // 실제로 쓴 자리 수(code.ts가 예외 때 ⌘Z 묶음을 닫는 기준)
  assert.equal(r.bound, 1000);
  assert.equal(r.skipped, 0);
  assert.deepEqual(progress, [[300, 1000], [600, 1000], [900, 1000], [1000, 1000]]);
  assert.equal(yields, 4);
  assert.ok(nodes.every((n) => n.boundVariables.itemSpacing?.id === sp8.id));
});

test('bindSelectedItems — 묶음 경계(300 · 600 · 900)를 넘는 같은 레이어의 칠하기 두 자리가 둘 다 연결', async () => {
  const { figma, blue, sp8 } = await linkFixture();
  const fillers = Array.from({ length: 994 }, (_, i) => gapFrame(`g${i}`));
  const pairs = ['p1', 'p2', 'p3'].map((id) => gapFrame(id, { fills: [blueFill(), blueFill()] }));
  registerNodes(figma, [...fillers, ...pairs]);
  const items = fillers.map((n) => ({ nodeId: n.id, field: 'itemSpacing', variableId: sp8.id }));
  // index 0은 앞 묶음의 끝(299 · 599 · 899), index 1은 다음 묶음의 처음(300 · 600 · 900)
  pairs.forEach((p, k) => {
    const at = 300 * (k + 1) - 1;
    items.splice(at, 0, { nodeId: p.id, field: 'fills', index: 0, variableId: blue.id }, { nodeId: p.id, field: 'fills', index: 1, variableId: blue.id });
  });
  assert.equal(items.length, 1000);
  pairs.forEach((p, k) => {
    assert.equal(items[300 * (k + 1) - 1].nodeId, p.id);
    assert.equal(items[300 * (k + 1)].nodeId, p.id);
  });
  const r = await bindSelectedItems(items);
  assert.equal(r.bound, 1000);
  assert.equal(r.skipped, 0);
  for (const p of pairs) {
    assert.equal(p.fills[0].boundVariables?.color?.id, blue.id, `${p.id} index 0`);
    assert.equal(p.fills[1].boundVariables?.color?.id, blue.id, `${p.id} index 1`);
  }
});

test('bindSelectedItems — 묶음마다 다시 확인: 묶음 2에서 값이 바뀐 자리만 changed', async () => {
  const { figma, sp8, sp16 } = await linkFixture();
  const nodes = Array.from({ length: 600 }, (_, i) => gapFrame(`g${i}`, i % 2 ? { itemSpacing: 16 } : {}));
  registerNodes(figma, nodes);
  const items = nodes.map((n, i) => ({ nodeId: n.id, field: 'itemSpacing', variableId: i % 2 ? sp16.id : sp8.id }));
  const g = figma._state.collections.find((c) => c.name === 'Global');
  const r = await bindSelectedItems(items, {
    onProgress: (done) => {
      if (done !== 300) return;
      nodes[400].itemSpacing = 9; // 묶음 2의 레이어 값이 바뀜(spacing/8 자리)
      sp16.setValueForMode(g.defaultModeId, 20); // 묶음 2부터 spacing/16 값이 바뀜 — 묶음마다 새로 읽는다
    },
  });
  // 묶음 1: 300곳 전부 연결. 묶음 2: spacing/8 자리 150곳 중 1곳(g400) changed, spacing/16 자리 150곳 changed.
  assert.equal(r.bound, 300 + 149);
  assert.deepEqual(r.reasons, { changed: 151 });
  assert.equal(nodes[299].boundVariables.itemSpacing.id, sp16.id); // 묶음 1의 spacing/16은 연결됨
  assert.equal(nodes[301].boundVariables.itemSpacing, undefined);
  assert.equal(nodes[400].boundVariables.itemSpacing, undefined);
  assert.equal(nodes[402].boundVariables.itemSpacing.id, sp8.id);
});

test('bindSelectedItems — 칠하기 배열 쓰기가 실패하면 bound에 세지 않고 error로 건너뜀', async () => {
  const { figma, blue, sp8 } = await linkFixture();
  const ok = gapFrame('ok', { fills: [blueFill()] });
  const bad = gapFrame('bad');
  let fills = [blueFill(), blueFill()];
  Object.defineProperty(bad, 'fills', {
    get: () => fills,
    set: () => { throw new Error('쓰기 실패'); },
    enumerable: true,
  });
  registerNodes(figma, [ok, bad]);
  let written = 0;
  const r = await bindSelectedItems([
    { nodeId: 'ok', field: 'fills', index: 0, variableId: blue.id },
    { nodeId: 'bad', field: 'fills', index: 0, variableId: blue.id },
    { nodeId: 'bad', field: 'fills', index: 1, variableId: blue.id },
    { nodeId: 'bad', field: 'itemSpacing', variableId: sp8.id },
  ], { onBound: (n) => { written = n; } });
  assert.equal(r.bound, 2); // ok.fills · bad.itemSpacing
  assert.equal(written, 2); // 쓰기에 실패한 배열은 쓴 자리로 세지 않는다
  assert.deepEqual(r.reasons, { error: 2 });
  assert.equal(r.skipped, 2);
  assert.deepEqual(r.skips.map((s) => `${s.nodeId}:${s.reason}`), ['bad:error']);
  assert.equal(fills[0].boundVariables, undefined);
  assert.equal(ok.fills[0].boundVariables.color.id, blue.id);
});

test('applyExistingTextStyles — 이미 스타일 · 인스턴스 안쪽 · 섞인 서식은 건너뛰고 사유별로 센다 · 글자 변수는 떼고 붙인다(§2.3-6)', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' }]);
  const style = figma._state.textStyles.find((s) => s.name === 'body');
  const mk = (id, extra = {}) => ({
    type: 'TEXT', id, name: id, fontSize: 16, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    characters: 'hi', visible: true, textStyleId: '',
    _styleId: null, async setTextStyleIdAsync(sid) { this._styleId = sid; },
    ...extra,
  });
  const ok = mk('ok');
  const hasStyle = mk('hasStyle', { textStyleId: 'S:remote' });
  const mixedStyle = mk('mixedStyle', { textStyleId: figma.mixed });
  const boundVars = mk('boundVars', {
    boundVariables: { letterSpacing: [{ type: 'VARIABLE_ALIAS', id: 'VariableID:x' }] },
    setRangeBoundVariable(s, e, f, v) { if (v == null) delete this.boundVariables[f]; },
    setBoundVariable(f, v) { if (v == null) delete this.boundVariables[f]; },
  });
  const mixed = mk('mixed', { fontSize: figma.mixed });
  const inInst = mk('inInst');
  const inst = { type: 'INSTANCE', id: 'inst', name: 'inst', visible: true, children: [inInst] };
  const deepInInst = mk('deep');
  const instFrame = { type: 'FRAME', id: 'if', name: 'if', visible: true, children: [deepInInst] };
  const inst2 = { type: 'INSTANCE', id: 'inst2', name: 'inst2', visible: true, children: [instFrame] };
  instFrame.parent = inst2;
  deepInInst.parent = instFrame;
  const root = { type: 'FRAME', id: 'root', name: 'root', visible: true, children: [ok, hasStyle, mixedStyle, boundVars, mixed, inst] };

  // 인스턴스 안쪽 프레임을 직접 고른 경우도 안쪽으로 본다.
  const r = await applyExistingTextStyles([root, instFrame]);
  assert.equal(r.applied, 2);
  assert.equal(ok._styleId, style.id);
  assert.equal(boundVars._styleId, style.id); // 글자 변수가 붙은 글자도 붙는다 — 연결은 뗀다
  assert.equal(boundVars.boundVariables.letterSpacing, undefined);
  for (const n of [hasStyle, mixedStyle, mixed, inInst, deepInInst]) assert.equal(n._styleId, null, n.id);
  assert.deepEqual(r.skipReasons, { hasStyle: 2, noStyle: 0, ambiguous: 0, mixed: 1, instance: 2 });
  assert.equal(r.skipped, 5);
});

test('applyExistingTextStyles — 스타일의 모든 글자 속성(대소문자·밑줄·문단 간격·들여쓰기)이 같아야 붙고, 같은 모양 둘이면 모호', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([{ name: 'label', fontSize: 12, lineHeight: 16, letterSpacing: 0, family: 'Inter', style: 'Medium' }]);
  const label = figma._state.textStyles.find((s) => s.name === 'label');
  label.textCase = 'UPPER';
  label.paragraphSpacing = 8;
  const mk = (id, extra = {}) => ({
    type: 'TEXT', id, name: id, fontSize: 12, fontName: { family: 'Inter', style: 'Medium' },
    lineHeight: { unit: 'PIXELS', value: 16 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    textCase: 'UPPER', textDecoration: 'NONE', paragraphSpacing: 8, paragraphIndent: 0,
    characters: 'hi', visible: true, textStyleId: '',
    _styleId: null, async setTextStyleIdAsync(sid) { this._styleId = sid; },
    ...extra,
  });
  const same = mk('same');
  const lower = mk('lower', { textCase: 'ORIGINAL' }); // 대소문자만 다름
  const underline = mk('underline', { textDecoration: 'UNDERLINE' });
  const para = mk('para', { paragraphSpacing: 0 });
  const indent = mk('indent', { paragraphIndent: 4 });
  const r = await applyExistingTextStyles([same, lower, underline, para, indent]);
  assert.equal(r.applied, 1);
  assert.equal(same._styleId, label.id);
  assert.equal(r.skipReasons.noStyle, 4);

  // 같은 모양의 스타일이 하나 더 생기면 모호 → 건너뜀
  await createSemanticTextStyles([{ name: 'caps', fontSize: 12, lineHeight: 16, letterSpacing: 0, family: 'Inter', style: 'Medium' }]);
  const caps = figma._state.textStyles.find((s) => s.name === 'caps');
  caps.textCase = 'UPPER';
  caps.paragraphSpacing = 8;
  const again = mk('again');
  const r2 = await applyExistingTextStyles([again]);
  assert.equal(r2.applied, 0);
  assert.equal(r2.skipReasons.ambiguous, 1);
  assert.equal(again._styleId, null);
});

/* ---------- QA #3 불합격 1 — 사이 간격 자동(Space between) (§2.11) ---------- */

/** Space between 카드 줄: 피그마는 itemSpacing(33)을 쓰지 않는다. 변수를 붙이면 정렬이 MIN으로 바뀐다(목이 흉내). */
function spaceBetweenRow(extra = {}) {
  return {
    type: 'FRAME', id: 'row', name: 'Row', fills: [],
    layoutMode: 'HORIZONTAL', primaryAxisAlignItems: 'SPACE_BETWEEN', itemSpacing: 33,
    paddingLeft: 16, paddingRight: 16, paddingTop: 8, paddingBottom: 8,
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
    children: [], boundVariables: {},
    setBoundVariable(field, v) {
      this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id };
      if (field === 'itemSpacing' && this.primaryAxisAlignItems === 'SPACE_BETWEEN') this.primaryAxisAlignItems = 'MIN';
    },
    ...extra,
  };
}

test('extractFromSelection — Space between의 itemSpacing은 토큰으로 뽑지 않는다(padding은 그대로)', () => {
  installFigma();
  const names = new Set(extractFromSelection([spaceBetweenRow()]).tokens.map((t) => t.name));
  assert.equal(names.has('spacing/33'), false, '피그마가 쓰지 않는 간격이 토큰이 됐다');
  assert.equal(names.has('spacing/16'), true);
  assert.equal(names.has('spacing/8'), true);
  // 같은 값이라도 Space between이 아니면 뽑는다(가드가 넓지 않은지)
  const plain = new Set(extractFromSelection([spaceBetweenRow({ primaryAxisAlignItems: 'MIN' })]).tokens.map((t) => t.name));
  assert.equal(plain.has('spacing/33'), true);
});

test('extractFromSelection — wrap의 줄 정렬이 Space between이면 counterAxisSpacing을 뽑지 않는다', () => {
  installFigma();
  const wrap = spaceBetweenRow({ primaryAxisAlignItems: 'MIN', itemSpacing: 12, layoutWrap: 'WRAP', counterAxisSpacing: 51, counterAxisAlignContent: 'SPACE_BETWEEN' });
  const names = new Set(extractFromSelection([wrap]).tokens.map((t) => t.name));
  assert.equal(names.has('spacing/51'), false);
  assert.equal(names.has('spacing/12'), true, '주 축 간격은 Space between이 아니라 그대로');
  const auto = new Set(extractFromSelection([{ ...wrap, counterAxisAlignContent: 'AUTO' }]).tokens.map((t) => t.name));
  assert.equal(auto.has('spacing/51'), true);
});

test('bindSelection — Space between 간격은 붙이지 않고 정렬도 그대로, 사유 space-between', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'spacing/33', category: 'gap', sources: ['gap'], value: 33 }, // 예전 추출이 만든 쓰레기 토큰이 있어도
      { name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 },
    ],
    16,
  );
  const row = spaceBetweenRow();
  const dry = await bindSelection([row], false);
  assert.equal(dry.reasons['space-between'], 1);
  assert.ok(!dry.candidates.some((c) => c.field === 'itemSpacing'), '간격이 후보로 나오면 안 된다');
  assert.ok(dry.skips.some((s) => s.nodeId === 'row' && s.reason === 'space-between' && s.field === 'itemSpacing'), '칩에서 레이어로 이어져야 한다');

  const res = await bindSelection([row]);
  assert.equal(row.primaryAxisAlignItems, 'SPACE_BETWEEN', '정렬이 바뀌었다 — 레이어 값 변경(§2.11 위반)');
  assert.equal(row.boundVariables.itemSpacing, undefined);
  assert.equal(roleTarget(figma, row.boundVariables.paddingLeft.id), findVar(figma, 'Global', 'spacing/16').id, 'padding은 그대로 붙는다');
  assert.equal(res.reasons['space-between'], 1);
});

test('bindSelection — wrap 줄 정렬 Space between이면 counterAxisSpacing을 건너뛴다', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/51', category: 'gap', sources: ['gap'], value: 51 }], 16);
  const wrap = spaceBetweenRow({ primaryAxisAlignItems: 'MIN', itemSpacing: 0, layoutWrap: 'WRAP', counterAxisSpacing: 51, counterAxisAlignContent: 'SPACE_BETWEEN' });
  const res = await bindSelection([wrap]);
  assert.equal(wrap.boundVariables.counterAxisSpacing, undefined);
  assert.equal(res.reasons['space-between'], 1);
  // 줄 정렬이 AUTO면 붙는다(가드가 넓지 않은지)
  const auto = spaceBetweenRow({ id: 'auto', primaryAxisAlignItems: 'MIN', itemSpacing: 0, layoutWrap: 'WRAP', counterAxisSpacing: 51, counterAxisAlignContent: 'AUTO' });
  await bindSelection([auto]);
  assert.equal(roleTarget(figma, auto.boundVariables.counterAxisSpacing.id), findVar(figma, 'Global', 'spacing/51').id);
});

test('bindSelectedItems — 찾은 뒤 Space between이 된 간격은 다시 확인에서 space-between으로 건너뜀', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/33', category: 'gap', sources: ['gap'], value: 33 }], 16);
  const sp = findVar(figma, 'Global', 'spacing/33');
  const row = spaceBetweenRow();
  registerNodes(figma, [row]);
  const r = await bindSelectedItems([{ nodeId: 'row', field: 'itemSpacing', variableId: sp.id }]);
  assert.equal(r.bound, 0);
  assert.deepEqual(r.reasons, { 'space-between': 1 });
  assert.equal(r.skipped, 1);
  assert.equal(row.primaryAxisAlignItems, 'SPACE_BETWEEN');
  assert.equal(row.boundVariables.itemSpacing, undefined);
});

/* ---------- 줄바꿈 아님 — counterAxisSpacing은 WRAP일 때만 (§2.11, 2026-11-04 사용자 결정) ---------- */

test('extractFromSelection — 줄바꿈이 아니면 counterAxisSpacing을 뽑지 않는다', () => {
  installFigma();
  const row = spaceBetweenRow({ primaryAxisAlignItems: 'MIN', itemSpacing: 12, layoutWrap: 'NO_WRAP', counterAxisSpacing: 51, counterAxisAlignContent: 'AUTO' });
  const names = new Set(extractFromSelection([row]).tokens.map((t) => t.name));
  assert.equal(names.has('spacing/51'), false, '피그마가 쓰지 않는 줄 사이 간격이 토큰이 됐다');
  assert.equal(names.has('spacing/12'), true);
  // layoutWrap이 아예 없어도(옛 목·세로 오토레이아웃) 줄바꿈 아님
  const noProp = spaceBetweenRow({ primaryAxisAlignItems: 'MIN', itemSpacing: 12, counterAxisSpacing: 51 });
  assert.equal(new Set(extractFromSelection([noProp]).tokens.map((t) => t.name)).has('spacing/51'), false);
});

test('bindSelection — 줄바꿈이 아니면 counterAxisSpacing은 후보도 건너뜀도 아니다', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/51', category: 'gap', sources: ['gap'], value: 51 }], 16);
  const row = spaceBetweenRow({ primaryAxisAlignItems: 'MIN', itemSpacing: 0, layoutWrap: 'NO_WRAP', counterAxisSpacing: 51, counterAxisAlignContent: 'SPACE_BETWEEN' });
  const dry = await bindSelection([row], false);
  assert.ok(!dry.candidates.some((c) => c.field === 'counterAxisSpacing'), '줄바꿈 아닌 줄 사이 간격이 후보로 나왔다');
  assert.ok(!dry.skips.some((s) => s.field === 'counterAxisSpacing'), '건너뜀으로 세지 않는다');
  assert.equal(dry.reasons['space-between'] ?? 0, 0, '줄바꿈 아님이 Space between보다 먼저');
  await bindSelection([row]);
  assert.equal(row.boundVariables.counterAxisSpacing, undefined);
  void figma;
});

test('bindSelectedItems — 찾은 뒤 줄바꿈이 꺼진 줄 사이 간격은 다시 확인에서 "그 사이 바뀜"', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/51', category: 'gap', sources: ['gap'], value: 51 }], 16);
  const sp = findVar(figma, 'Global', 'spacing/51');
  const row = spaceBetweenRow({ primaryAxisAlignItems: 'MIN', itemSpacing: 0, layoutWrap: 'NO_WRAP', counterAxisSpacing: 51, counterAxisAlignContent: 'AUTO' });
  registerNodes(figma, [row]);
  const r = await bindSelectedItems([{ nodeId: 'row', field: 'counterAxisSpacing', variableId: sp.id }]);
  assert.equal(r.bound, 0);
  assert.deepEqual(r.reasons, { changed: 1 });
  assert.equal(row.boundVariables.counterAxisSpacing, undefined);
});

/* ---------- 선 두께는 정수만 (§2.11, 2026-11-04 사용자 결정 · QA #3 실기 ② 항목 5) ---------- */

function strokedFrame(id, w) {
  return {
    type: 'FRAME', id, name: id, fills: [],
    strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, visible: true }],
    strokeWeight: w, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', layoutMode: 'NONE', children: [],
    setBoundVariable(field, v) { (this._bound ??= {})[field] = v.id; },
  };
}

test('extractFromSelection — 소수 선 두께(1.5)는 토큰이 없다, 정수(1·2)는 그대로', () => {
  installFigma();
  const names = new Set(extractFromSelection([strokedFrame('a', 1.5), strokedFrame('b', 1), strokedFrame('c', 2)]).tokens.map((t) => t.name));
  assert.equal(names.has('stroke-width/1_5'), false, 'stroke-width/1_5가 생겼다');
  assert.equal(names.has('stroke-width/1'), true);
  assert.equal(names.has('stroke-width/2'), true);
  assert.equal(names.has('stroke-width/0_5'), false);
});

test('bindSelection — 소수 선 두께는 이미 있는 1.5 변수에도, 가까운 정수에도 붙이지 않고 "소수 선 두께"로 건너뜀', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'stroke-width/1_5', category: 'strokeWidth', sources: ['strokeWidth'], value: 1.5 }, // 예전에 만든 변수(지우지 않음)
      { name: 'stroke-width/2', category: 'strokeWidth', sources: ['strokeWidth'], value: 2 },
    ],
    16,
  );
  const node = strokedFrame('thin', 1.5);
  const dry = await bindSelection([node], false);
  assert.equal(dry.reasons.fraction, 1);
  assert.ok(dry.skips.some((s) => s.nodeId === 'thin' && s.reason === 'fraction' && s.field === 'strokeWeight'));
  const res = await bindSelection([node]);
  assert.equal(node._bound?.strokeWeight, undefined, '소수 두께에 변수가 붙었다');
  assert.equal(node.strokeWeight, 1.5, '값을 바꾸지 않는다');
  assert.equal(res.bound, 0);
  assert.ok(findVar(figma, 'Global', 'stroke-width/1_5'), '이미 있는 변수는 지우지 않는다');
});

test('bindSelection — 이미 1.5 변수에 붙은 선 두께는 Semantic · Global 모두 "소수 선 두께"가 아니라 "이미 연결됨"(§2.12 12.8)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'stroke-width/1_5', category: 'strokeWidth', sources: ['strokeWidth'], value: 1.5 }], 16);
  const v15 = findVar(figma, 'Global', 'stroke-width/1_5');
  const role15 = designerRole(figma, 'stroke-width/hairline', v15);
  const node = strokedFrame('bound15', 1.5);
  node.boundVariables = { strokeWeight: { type: 'VARIABLE_ALIAS', id: role15.id } };
  const dry = await bindSelection([node], false);
  assert.equal(dry.reasons['already-bound'], 1);
  assert.equal(dry.reasons.fraction ?? 0, 0);
  assert.ok(dry.skips.some((s) => s.nodeId === 'bound15' && s.reason === 'already-bound' && s.field === 'strokeWeight'));
  // Global에 붙은 소수 선 두께도 이미 연결됨(바꾸지 않는다 — 결정 B).
  const g = strokedFrame('global15', 1.5);
  g.boundVariables = { strokeWeight: { type: 'VARIABLE_ALIAS', id: v15.id } };
  const dry2 = await bindSelection([g], false);
  assert.equal(dry2.reasons['already-bound'], 1);
  assert.equal(dry2.reasons.fraction ?? 0, 0);
  assert.equal(dry2.candidates.length, 0);
});

test('bindSelection — strokeWeight를 붙인 뒤 피그마가 방향별(strokeTopWeight …)로 기록해도 "이미 연결됨"(다시 연결할 곳으로 세지 않음)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'stroke-width/1', category: 'strokeWidth', sources: ['strokeWidth'], value: 1 }], 16);
  const v1 = findVar(figma, 'Global', 'stroke-width/1');
  const role = designerRole(figma, 'stroke-width/card', v1);
  const node = strokedFrame('sides', 1);
  const alias = { type: 'VARIABLE_ALIAS', id: role.id };
  node.boundVariables = { strokeTopWeight: alias, strokeRightWeight: alias, strokeBottomWeight: alias, strokeLeftWeight: alias };
  const dry = await bindSelection([node], false);
  assert.equal(dry.candidates.length, 0);
  assert.equal(dry.reasons['already-bound'], 1);
});

/* ---------- 만들기가 뽑지 않는 값은 "새로 만들 값"(no-match)이 아니다 (IA v4 §4.1 k ①~③, 2026-11-10 실기 확인) ---------- */
const alFrame = (id, extra = {}) => ({
  type: 'FRAME', id, name: id, fills: [], strokes: [], layoutMode: 'VERTICAL', primaryAxisAlignItems: 'MIN', layoutWrap: 'NO_WRAP',
  itemSpacing: 8, counterAxisSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
  layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', children: [], setBoundVariable(field, v) { (this._bound ??= {})[field] = v.id; }, ...extra,
});

test('k ① — 여백 0 네 방향은 no-match가 아니고 사유도 남기지 않는다', async () => {
  installFigma();
  await createTokens([{ name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 }], 16);
  const dry = await bindSelection([alFrame('z')], false);
  assert.equal(dry.reasons['no-match'] ?? 0, 0);
  assert.equal(dry.skips.length, 0);
  assert.equal(dry.candidates.length, 1); // itemSpacing 8만
});

test('k ① — 사용자가 만든 0 변수가 있으면 여백 0도 연결 후보', async () => {
  installFigma();
  await createTokens([{ name: 'spacing/0', category: 'gap', sources: ['gap'], value: 0 }, { name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 }], 16);
  const dry = await bindSelection([alFrame('z0')], false);
  assert.equal(dry.candidates.filter((c) => c.field.startsWith('padding')).length, 4);
});

test('k ① — 같은 값 변수가 별칭뿐(직접 값 Global 없음)인 0 여백은 버린다', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 }], 16);
  const col = figma.variables.createVariableCollection('Aliases');
  const g = figma.variables.createVariable('zero-src', col, 'FLOAT');
  g.setValueForMode(col.defaultModeId, 0);
  const a = figma.variables.createVariable('zero-alias', col, 'FLOAT');
  a.setValueForMode(col.defaultModeId, { type: 'VARIABLE_ALIAS', id: g.id });
  const dry = await bindSelection([alFrame('za')], false);
  assert.equal(dry.reasons['no-match'] ?? 0, 0);
});

test('k ① — 음수 간격은 버린다', async () => {
  installFigma();
  await createTokens([{ name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 }], 16);
  const dry = await bindSelection([alFrame('neg', { itemSpacing: -8 })], false);
  assert.equal(dry.reasons['no-match'] ?? 0, 0);
  assert.equal(dry.skips.length, 0);
});

test('k ② — 소수 여백 · 반경은 fraction(s), 4.004 여백은 만든 4 변수에 연결', async () => {
  installFigma();
  await createTokens([{ name: 'spacing/4', category: 'gap', sources: ['gap'], value: 4 }], 16);
  const dry = await bindSelection([alFrame('fr', { itemSpacing: 4.5, paddingLeft: 4.004, cornerRadius: 2.5, topLeftRadius: 2.5, topRightRadius: 2.5, bottomLeftRadius: 2.5, bottomRightRadius: 2.5 })], false);
  assert.equal(dry.reasons['no-match'] ?? 0, 0);
  assert.equal(dry.reasons.fraction, 5); // itemSpacing 4.5 + 모서리 4곳 2.5
  assert.ok(dry.candidates.some((c) => c.field === 'paddingLeft'));
});

test('k ① — 자간 0은 버리고, 스타일이 붙은 글자의 자간 0은 styled로도 세지 않는다', async () => {
  installFigma();
  await createTokens([{ name: 'font-size/16', category: 'fontSize', sources: ['fontSize'], value: 16 }], 16);
  const txt = (id, extra = {}) => ({
    type: 'TEXT', id, name: id, characters: 'Hi', fontName: { family: 'Inter', style: 'Regular' }, fontSize: 16,
    lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, fills: [], strokes: [],
    getRangeBoundVariable() { return null; }, setRangeBoundVariable() {}, ...extra,
  });
  const dry = await bindSelection([txt('t0')], false);
  assert.equal(dry.reasons['no-match'] ?? 0, 0);
  const styled = await bindSelection([txt('ts', { textStyleId: 'S:1' })], false);
  assert.equal(styled.reasons.styled, 1); // fontSize만
});

test('k ③ — 숨긴 칠은 찾지 않는다', async () => {
  installFigma();
  const node = { type: 'RECTANGLE', id: 'hid', name: 'hid', fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, visible: false }], strokes: [], setBoundVariable() {} };
  const dry = await bindSelection([node], false);
  assert.equal(dry.reasons['no-match'] ?? 0, 0);
  assert.equal(dry.candidates.length, 0);
});

/* ---------- 크기는 아이콘 · 아바타만 (§2.11, 2026-11-06 사용자 결정 · QA 대기 목록 1번) ---------- */

/** 오토레이아웃 부모 안의 FIXED 프레임 — 크기 판정 픽스처. */
function sizedFrame(id, w, h, extra = {}) {
  return {
    type: 'FRAME', id, name: id, fills: [], layoutMode: 'NONE',
    layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', width: w, height: h,
    children: [],
    setBoundVariable(field, v) { (this._bound ??= {})[field] = v.id; },
    ...extra,
  };
}

/** 크기 판정 픽스처 한 벌 — 맞는 것(아이콘 · 아바타)과 아닌 것. */
function sizeFixtures() {
  const ok = {
    icon: sizedFrame('icon', 24, 24, { children: [vec('icon-v')] }),
    // 아이콘 래퍼 인스턴스 안에 벡터 컴포넌트 인스턴스(크기 조건은 보지 않음)
    iconInst: sizedFrame('iconInst', 20, 20, {
      type: 'INSTANCE',
      children: [{ type: 'INSTANCE', id: 'glyph', name: 'Glyph', width: 18, height: 16, fills: [], children: [vec('glyph-v')] }],
    }),
    // 40×40 원형(cornerRadius 20) 사진 FRAME
    avatar: sizedFrame('avatar', 40, 40, { cornerRadius: 20, fills: [IMG] }),
    // 정사각 틀 + 같은 크기 사진 ELLIPSE
    avatarEllipse: sizedFrame('avatarEllipse', 32, 32, {
      children: [{ type: 'ELLIPSE', id: 'photo', name: 'Photo', width: 32, height: 32, fills: [IMG] }],
    }),
  };
  const no = {
    screen: sizedFrame('screen', 1440, 1440),
    card: sizedFrame('card', 356, 467, { children: [vec('card-v')] }),
    textButton: sizedFrame('textButton', 48, 48, {
      children: [{ type: 'TEXT', id: 'label', name: 'Label', fills: [], characters: 'OK', fontSize: 14, fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 } }],
    }),
    squarePhoto: sizedFrame('squarePhoto', 64, 64, { cornerRadius: 8, fills: [IMG] }), // 원이 아님
    icon72: sizedFrame('icon72', 72, 72, { children: [vec('icon72-v')] }), // 64 초과
  };
  const root = {
    type: 'FRAME', id: 'root', name: 'root', fills: [], layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
    itemSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
    children: [...Object.values(ok), ...Object.values(no)],
    setBoundVariable() {},
  };
  for (const c of root.children) c.parent = root;
  return { ok, no, root };
}

/* ---------- 비율 고정 레이어의 크기는 한 자리 (ia-v3 §2.11 "비율 고정", 2026-11-10 실기 확인 · 실험) ---------- */
/** 오토레이아웃 부모 안의 20×20 아이콘 — setBoundVariable은 피그마처럼 비율이 잠겼으면 다른 축 연결을 지운다. */
function lockedIcon(id, extra = {}) {
  const icon = sizedFrame(id, 20, 20, {
    children: [vec(`${id}-v`)],
    constrainProportions: true,
    setBoundVariable(field, v) {
      this.boundVariables ??= {};
      const locked = this.constrainProportions === true || this.targetAspectRatio != null;
      if (locked && (field === 'width' || field === 'height')) delete this.boundVariables[field === 'width' ? 'height' : 'width'];
      this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id };
    },
    ...extra,
  });
  const root = { type: 'FRAME', id: `${id}-root`, name: 'root', fills: [], layoutMode: 'HORIZONTAL', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', itemSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, children: [icon], setBoundVariable() {} };
  icon.parent = root;
  return icon;
}
const sizeCands = (r) => r.candidates.filter((c) => c.field === 'width' || c.field === 'height').map((c) => c.field);

test('비율 고정 — 비어 있으면 가로만 후보(세로는 찾지도 세지도 않음)', async () => {
  installFigma();
  await createTokens([{ name: 'size/20', category: 'size', sources: ['size'], value: 20 }], 16);
  const dry = await bindSelection([lockedIcon('a')], false);
  assert.deepEqual(sizeCands(dry), ['width']);
});

test('비율 고정 — 가로만 연결돼 있으면 후보 0 · already-bound 1(세로를 다시 연결할 곳으로 세지 않음)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'size/20', category: 'size', sources: ['size'], value: 20 }], 16);
  const v = findVar(figma, 'Global', 'size/20');
  const n = lockedIcon('b', { boundVariables: { width: { type: 'VARIABLE_ALIAS', id: v.id } } });
  const dry = await bindSelection([n], false);
  assert.deepEqual(sizeCands(dry), []);
  assert.equal(dry.reasons['already-bound'], 1);
});

test('비율 고정 — 가로 HUG · 세로 FIXED면 세로 1개, 가로 HUG(연결됨)면 후보 0 · already-bound 1', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'size/20', category: 'size', sources: ['size'], value: 20 }], 16);
  const dry = await bindSelection([lockedIcon('c', { layoutSizingHorizontal: 'HUG' })], false);
  assert.deepEqual(sizeCands(dry), ['height']);
  const v = findVar(figma, 'Global', 'size/20');
  const dry2 = await bindSelection([lockedIcon('c2', { layoutSizingHorizontal: 'HUG', boundVariables: { width: { type: 'VARIABLE_ALIAS', id: v.id } } })], false);
  assert.deepEqual(sizeCands(dry2), []);
  assert.equal(dry2.reasons['already-bound'], 1);
});

test('비율 고정 — 가로가 삭제된 변수에 연결돼 있으면 후보 0 · deleted-var 1', async () => {
  installFigma();
  await createTokens([{ name: 'size/20', category: 'size', sources: ['size'], value: 20 }], 16);
  const n = lockedIcon('d', { boundVariables: { width: { type: 'VARIABLE_ALIAS', id: 'VariableID:gone' } } });
  const dry = await bindSelection([n], false);
  assert.deepEqual(sizeCands(dry), []);
  assert.equal(dry.reasons['deleted-var'], 1);
});

test('비율 고정 — 잠김 꺼짐이면 두 축, targetAspectRatio로만 잠겨도 한 자리', async () => {
  installFigma();
  await createTokens([{ name: 'size/20', category: 'size', sources: ['size'], value: 20 }], 16);
  const off = await bindSelection([lockedIcon('e', { constrainProportions: false })], false);
  assert.deepEqual(sizeCands(off), ['width', 'height']);
  const tar = await bindSelection([lockedIcon('f', { constrainProportions: false, targetAspectRatio: { x: 1, y: 1 } })], false);
  assert.deepEqual(sizeCands(tar), ['width']);
});

test('비율 고정 — targetAspectRatio가 있는 노드(null 포함)는 constrainProportions를 읽지 않는다(피그마 콘솔 경고)', async () => {
  installFigma();
  await createTokens([{ name: 'size/20', category: 'size', sources: ['size'], value: 20 }], 16);
  let reads = 0;
  const watch = (n) => { delete n.constrainProportions; Object.defineProperty(n, 'constrainProportions', { get() { reads++; return true; }, configurable: true }); return n; };
  const open = await bindSelection([watch(lockedIcon('g', { targetAspectRatio: null }))], false);
  assert.deepEqual(sizeCands(open), ['width', 'height']);
  const tar = await bindSelection([watch(lockedIcon('h', { targetAspectRatio: { x: 1, y: 1 } }))], false);
  assert.deepEqual(sizeCands(tar), ['width']);
  assert.equal(reads, 0);
});

test('비율 고정 — 연결 직전 다시 확인: width · height를 함께 보내면 width만 붙고 height는 changed', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'size/20', category: 'size', sources: ['size'], value: 20 }], 16);
  const v = findVar(figma, 'Global', 'size/20');
  const n = lockedIcon('g');
  const known = new Map([[n.id, n]]);
  const r = await bindSelectedItems([{ nodeId: n.id, field: 'width', variableId: v.id }, { nodeId: n.id, field: 'height', variableId: v.id }], {}, known);
  assert.equal(r.bound, 1);
  assert.deepEqual(Object.keys(n.boundVariables), ['width']);
  assert.equal(r.reasons['already-bound'], 1); // 이미 연결이 먼저(방금 붙인 가로) — 세로를 붙여 가로를 풀지 않는다
  // 세로만 보내면(볼 축이 아님) changed
  const n2 = lockedIcon('g2');
  const r2 = await bindSelectedItems([{ nodeId: n2.id, field: 'height', variableId: v.id }], {}, new Map([[n2.id, n2]]));
  assert.equal(r2.bound, 0);
  assert.equal(r2.reasons.changed, 1);
});

test('isIconOrAvatar — 아이콘 · 아바타만 참', () => {
  const figma = installFigma();
  const { ok, no } = sizeFixtures();
  for (const [k, n] of Object.entries(ok)) assert.equal(isIconOrAvatar(n), true, `${k}가 아이콘 · 아바타로 판정되지 않았다`);
  for (const [k, n] of Object.entries(no)) assert.equal(isIconOrAvatar(n), false, `${k}가 아이콘 · 아바타로 판정됐다`);

  // 정사각형은 소수 둘째 자리로 반올림해 본다
  assert.equal(isIconOrAvatar(sizedFrame('r', 24.001, 23.999, { children: [vec()] })), true);
  assert.equal(isIconOrAvatar(sizedFrame('r2', 24, 23.9, { children: [vec()] })), false);
  assert.equal(isIconOrAvatar(sizedFrame('r64', 64, 64, { children: [vec()] })), true);
  // 대상 타입은 FRAME · COMPONENT · INSTANCE만
  assert.equal(isIconOrAvatar({ type: 'GROUP', id: 'g', width: 24, height: 24, children: [vec()] }), false);
  assert.equal(isIconOrAvatar({ type: 'ELLIPSE', id: 'e', width: 40, height: 40, fills: [IMG] }), false);
  // 아이콘: 벡터가 하나는 있어야 하고, GROUP · FRAME 안의 벡터도 센다
  assert.equal(isIconOrAvatar(sizedFrame('empty', 24, 24)), false);
  assert.equal(isIconOrAvatar(sizedFrame('rects', 24, 24, { children: [{ type: 'RECTANGLE', id: 'rc', fills: [] }] })), false);
  assert.equal(isIconOrAvatar(sizedFrame('grp', 24, 24, { children: [{ type: 'GROUP', id: 'gg', children: [{ type: 'RECTANGLE', id: 'bg', fills: [] }, vec()] }] })), true);
  // TEXT · 이미지 채움은 어디에도 없어야 한다(중첩 INSTANCE 안까지)
  assert.equal(isIconOrAvatar(sizedFrame('imgIn', 24, 24, { children: [vec(), { type: 'RECTANGLE', id: 'pic', fills: [IMG] }] })), false);
  assert.equal(
    isIconOrAvatar(sizedFrame('nestedText', 24, 24, { type: 'INSTANCE', children: [{ type: 'INSTANCE', id: 'in', fills: [], children: [vec(), { type: 'TEXT', id: 'tx', fills: [] }] }] })),
    false,
  );
  // 아바타 ①: 모서리가 서로 다르면 네 모서리 모두 절반 이상
  const mixedCorners = (bl) => sizedFrame('mx', 40, 40, { cornerRadius: figma.mixed, topLeftRadius: 20, topRightRadius: 20, bottomRightRadius: 20, bottomLeftRadius: bl, fills: [IMG] });
  assert.equal(isIconOrAvatar(mixedCorners(20)), true);
  assert.equal(isIconOrAvatar(mixedCorners(0)), false);
  // 아바타 ①: 이미지는 루트나 그 아래 두 단계 안
  const deep = (levels) => {
    let n = { type: 'RECTANGLE', id: 'img', fills: [IMG] };
    for (let i = 1; i < levels; i++) n = { type: 'FRAME', id: `w${i}`, fills: [], children: [n] };
    return sizedFrame('deep', 40, 40, { cornerRadius: 20, children: [n] });
  };
  assert.equal(isIconOrAvatar(deep(2)), true);
  assert.equal(isIconOrAvatar(deep(3)), false);
  // 아바타 ②: 같은 크기(±0.5) · 보이는 이미지 ELLIPSE
  const ell = (extra) => sizedFrame('el', 32, 32, { children: [{ type: 'ELLIPSE', id: 'p', width: 32, height: 32, fills: [IMG], ...extra }] });
  assert.equal(isIconOrAvatar(ell({ width: 31.5, height: 32.5 })), true);
  assert.equal(isIconOrAvatar(ell({ width: 28, height: 28 })), false);
  assert.equal(isIconOrAvatar(ell({ visible: false })), false);
  assert.equal(isIconOrAvatar(ell({ fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }] })), false);
});

test('extractFromSelection — 크기 토큰은 아이콘 · 아바타에서만(화면 · 카드 · 글자 버튼 · 사각 사진 · 72 아이콘 제외)', () => {
  installFigma();
  const { root } = sizeFixtures();
  const names = new Set(extractFromSelection([root]).tokens.filter((t) => t.category === 'size').map((t) => t.name));
  assert.deepEqual([...names].sort(), ['size/20', 'size/24', 'size/32', 'size/40']);
});

test('extractFromSelection — 아이콘이어도 HUG 축은 토큰으로 뽑지 않는다(FIXED 축만)', () => {
  installFigma();
  const { root, ok } = sizeFixtures();
  // 24 아이콘은 이 픽스처에 하나뿐이다 — 두 축이 모두 HUG면 size/24가 없어야 한다(축 하나라도 잘못 뽑으면 생긴다).
  ok.icon.layoutSizingHorizontal = 'HUG';
  ok.icon.layoutSizingVertical = 'HUG';
  assert.equal(extractFromSelection([root]).tokens.find((x) => x.name === 'size/24'), undefined);
});

test('bindSelection — 크기는 아이콘 · 아바타에만 붙고, 그 밖의 레이어는 찾지도 세지도 않음', async () => {
  const figma = installFigma();
  await createTokens(
    [20, 24, 32, 40, 48, 64, 72, 356, 467, 1440].map((v) => ({ name: `size/${v}`, category: 'size', sources: ['size'], value: v })),
    16,
  );
  const { ok, no, root } = sizeFixtures();
  ok.icon.layoutSizingVertical = 'HUG'; // 세로 HUG 축 → 사유 "HUG/FILL"
  const dry = await bindSelection([root], false);
  const sizeCands = dry.candidates.filter((c) => c.field === 'width' || c.field === 'height');
  const ids = (f) => sizeCands.filter((c) => c.field === f).map((c) => c.nodeId).sort();
  assert.deepEqual(ids('width'), ['avatar', 'avatarEllipse', 'icon', 'iconInst']);
  assert.deepEqual(ids('height'), ['avatar', 'avatarEllipse', 'iconInst']);
  const sizeReasons = ['hug-fill', 'size-free-layout', 'size-fraction'];
  const sizeSkips = dry.skips.filter((s) => sizeReasons.includes(s.reason));
  assert.deepEqual(sizeSkips.map((s) => [s.nodeId, s.reason, s.field]), [['icon', 'hug-fill', 'height']]);
  assert.equal(dry.reasons['hug-fill'], 1);
  // 매칭 없음에도 크기는 섞이지 않는다(그 밖의 레이어는 크기를 찾지 않음)
  for (const n of Object.values(no)) assert.ok(!dry.skips.some((s) => s.nodeId === n.id && (s.field === 'width' || s.field === 'height')));

  await bindSelection([root]);
  assert.equal(roleTarget(figma, ok.avatar._bound.width), findVar(figma, 'Global', 'size/40').id);
  assert.equal(roleTarget(figma, ok.avatarEllipse._bound.height), findVar(figma, 'Global', 'size/32').id);
  assert.equal(roleTarget(figma, ok.iconInst._bound.width), findVar(figma, 'Global', 'size/20').id);
  assert.equal(roleTarget(figma, ok.icon._bound.width), findVar(figma, 'Global', 'size/24').id);
  assert.equal(ok.icon._bound.height, undefined);
  for (const n of Object.values(no)) assert.equal(n._bound, undefined, `${n.id}에 크기 변수가 붙었다`);
});

test('bindSelectedItems — 찾은 뒤 아이콘 · 아바타가 아니게 된 레이어의 크기는 "그 사이 바뀜"', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'size/24', category: 'size', sources: ['size'], value: 24 }], 16);
  const s24 = findVar(figma, 'Global', 'size/24');
  const { ok, root } = sizeFixtures();
  const keep = ok.icon;
  const broken = sizedFrame('broken', 24, 24, { children: [vec('b-v')], parent: root });
  for (const n of [keep, broken]) n.boundVariables = {};
  registerNodes(figma, [keep, broken]);
  // 찾은 뒤 글자를 넣었다
  broken.children.push({ type: 'TEXT', id: 'bt', name: 'T', fills: [] });
  const r = await bindSelectedItems([
    { nodeId: 'icon', field: 'width', variableId: s24.id },
    { nodeId: 'icon', field: 'height', variableId: s24.id },
    { nodeId: 'broken', field: 'width', variableId: s24.id },
    { nodeId: 'broken', field: 'height', variableId: s24.id },
  ]);
  assert.equal(r.bound, 2);
  assert.deepEqual(r.reasons, { changed: 2 });
  assert.equal(broken._bound, undefined);
  assert.equal(keep._bound.width, s24.id);
});

/* ---- 크기 대상: 가장 바깥 틀만 · 보이는 벡터 · 아바타 ① 보이는 이미지 (코드 리뷰 2026-11-06, §2.11) ---- */
function linkParents(n) {
  for (const c of n.children ?? []) {
    c.parent = n;
    linkParents(c);
  }
  return n;
}

test('isIconOrAvatar — 가장 바깥 틀만: 아이콘 안쪽 틀은 대상이 아니다(GROUP 조상은 건너뜀 · 아바타 조상은 제외 안 함)', () => {
  installFigma();
  // 24 › 20 틀 › 벡터
  const inner = sizedFrame('inner20', 20, 20, { children: [vec('iv')] });
  const outer = linkParents(sizedFrame('outer24', 24, 24, { children: [inner] }));
  assert.equal(isIconOrAvatar(outer), true);
  assert.equal(isIconOrAvatar(inner), false);
  // 24 › 20 › 16 세 겹 — 가운데가 바깥 규칙으로 빠져도 16은 여전히 대상 아님
  const deep16 = sizedFrame('deep16', 16, 16, { children: [vec('d16')] });
  const mid20 = sizedFrame('mid20', 20, 20, { children: [deep16] });
  linkParents(sizedFrame('top24', 24, 24, { children: [mid20] }));
  assert.equal(isIconOrAvatar(mid20), false);
  assert.equal(isIconOrAvatar(deep16), false);
  // 24 › GROUP › 16 틀 › 벡터 — 바깥 24가 아이콘이라 16은 아님
  const g16 = sizedFrame('g16', 16, 16, { children: [vec('g16v')] });
  linkParents(sizedFrame('gOuter', 24, 24, { children: [{ type: 'GROUP', id: 'grp', width: 20, height: 18, children: [g16] }] }));
  assert.equal(isIconOrAvatar(g16), false);
  // 24 GROUP › 20 틀 › 벡터 — GROUP은 조상 아이콘으로 치지 않는다
  const inGroup = sizedFrame('inGroup20', 20, 20, { children: [vec('ig')] });
  linkParents({ type: 'GROUP', id: 'g24', width: 24, height: 24, children: [inGroup] });
  assert.equal(isIconOrAvatar(inGroup), true);
  // 48 아이콘 버튼(배경 사각형 + 24 아이콘) — 바깥 48만
  const btnIcon = sizedFrame('btnIcon', 24, 24, { children: [vec('bi')] });
  const btn = linkParents(sizedFrame('btn48', 48, 48, { children: [{ type: 'RECTANGLE', id: 'bg', fills: [] }, btnIcon] }));
  assert.equal(isIconOrAvatar(btn), true);
  assert.equal(isIconOrAvatar(btnIcon), false);
  // 아바타 안 16 상태 아이콘 — 아바타 조상은 이 규칙에 들지 않음
  const badge = sizedFrame('badge16', 16, 16, { children: [vec('bv')] });
  const av = linkParents(sizedFrame('av48', 48, 48, { cornerRadius: 24, fills: [IMG], children: [badge] }));
  assert.equal(isIconOrAvatar(av), true);
  assert.equal(isIconOrAvatar(badge), true);
  // 조상은 페이지 바로 아래에서 멈춘다
  const top = sizedFrame('onPage', 24, 24, { children: [vec('op')] });
  top.parent = { type: 'PAGE', id: 'page', width: 24, height: 24, children: [top] };
  assert.equal(isIconOrAvatar(top), true);
});

test('isIconOrAvatar — 벡터 수는 보이는 것만, 숨긴 TEXT · 이미지는 계속 탈락', () => {
  installFigma();
  assert.equal(isIconOrAvatar(sizedFrame('hidVec', 40, 40, { children: [{ ...vec('hv'), visible: false }] })), false);
  // 숨긴 GROUP 아래 벡터도 세지 않는다
  assert.equal(
    isIconOrAvatar(sizedFrame('hidGrp', 24, 24, { children: [{ type: 'GROUP', id: 'hg', visible: false, children: [vec('hgv')] }] })),
    false,
  );
  // 보이는 벡터가 하나라도 있으면 아이콘
  assert.equal(isIconOrAvatar(sizedFrame('mixVec', 24, 24, { children: [vec('mv'), { ...vec('mh'), visible: false }] })), true);
  // 숨긴 TEXT · 숨긴 사진은 여전히 탈락
  assert.equal(isIconOrAvatar(sizedFrame('hidTxt', 24, 24, { children: [vec('ht'), { type: 'TEXT', id: 'tt', fills: [], visible: false }] })), false);
  assert.equal(
    isIconOrAvatar(sizedFrame('hidImg', 24, 24, { children: [vec('hi'), { type: 'RECTANGLE', id: 'ri', fills: [IMG], visible: false }] })),
    false,
  );
  // 루트 자신이 숨었어도 판정은 아래 레이어로(숨김의 기준점)
  assert.equal(isIconOrAvatar(sizedFrame('hidRoot', 24, 24, { visible: false, children: [vec('hr')] })), true);
});

test('isIconOrAvatar — 아바타 ①은 루트 채움 또는 보이는 레이어의 이미지만', () => {
  installFigma();
  const round48 = (extra) => sizedFrame('r48', 48, 48, { cornerRadius: 24, ...extra });
  assert.equal(isIconOrAvatar(round48({ children: [{ type: 'RECTANGLE', id: 'p', fills: [IMG], visible: false }] })), false);
  assert.equal(
    isIconOrAvatar(round48({ children: [{ type: 'FRAME', id: 'w', fills: [], visible: false, children: [{ type: 'RECTANGLE', id: 'p2', fills: [IMG] }] }] })),
    false,
  );
  assert.equal(isIconOrAvatar(round48({ children: [{ type: 'RECTANGLE', id: 'p3', fills: [IMG] }] })), true);
  assert.equal(isIconOrAvatar(round48({ fills: [IMG], visible: false })), true); // 루트 채움은 숨김과 무관
});

test('extract · bind — 24 › 20 틀에서 크기는 바깥 24만(안쪽은 토큰 · 후보 · 크기 사유 없음), 안쪽만 골라도 없음', async () => {
  const figma = installFigma();
  const inner = sizedFrame('inner20', 20, 20, { children: [vec('iv')] });
  const outer = sizedFrame('outer24', 24, 24, { layoutMode: 'VERTICAL', itemSpacing: 0, paddingLeft: 2, paddingRight: 2, paddingTop: 2, paddingBottom: 2, children: [inner] });
  const root = linkParents({
    type: 'FRAME', id: 'root', name: 'root', fills: [], layoutMode: 'VERTICAL',
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
    itemSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
    children: [outer], setBoundVariable() {},
  });
  const sizes = (sel) => extractFromSelection(sel).tokens.filter((t) => t.category === 'size').map((t) => t.name).sort();
  assert.deepEqual(sizes([root]), ['size/24']);
  assert.deepEqual(sizes([inner]), []);

  await createTokens([20, 24].map((v) => ({ name: `size/${v}`, category: 'size', sources: ['size'], value: v })), 16);
  const dry = await bindSelection([root], false);
  const sizeIds = dry.candidates.filter((c) => c.field === 'width' || c.field === 'height').map((c) => c.nodeId);
  assert.deepEqual([...new Set(sizeIds)], ['outer24']);
  assert.ok(!dry.skips.some((s) => s.nodeId === 'inner20' && ['hug-fill', 'size-free-layout', 'size-fraction'].includes(s.reason)));
  const dryInner = await bindSelection([inner], false);
  assert.ok(!dryInner.candidates.some((c) => c.field === 'width' || c.field === 'height'));
  void figma;
});

test('bindSelectedItems — 찾은 뒤 아이콘 틀로 감싸진 아이콘의 크기는 "그 사이 바뀜"', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'size/24', category: 'size', sources: ['size'], value: 24 }], 16);
  const s24 = findVar(figma, 'Global', 'size/24');
  const { ok } = sizeFixtures();
  const icon = ok.icon;
  icon.boundVariables = {};
  registerNodes(figma, [icon]);
  // 찾은 뒤 28 아이콘 틀로 감쌌다
  const wrap = sizedFrame('wrap28', 28, 28, { children: [icon] });
  icon.parent = wrap;
  const r = await bindSelectedItems([{ nodeId: 'icon', field: 'width', variableId: s24.id }]);
  assert.equal(r.bound, 0);
  assert.deepEqual(r.reasons, { changed: 1 });
});

/* ---------- Semantic 역할 자동 생성 (§2.12) · 칠하기 용도 (§2.11, QA #4 불합격 1) ---------- */

test('usageRoles — 쓰임 이름 · 색 쓰임 · 번호 · 옛 이름(순수)', () => {
  assert.equal(paddingProp('paddingLeft', { left: 8, right: 8, top: 8, bottom: 8 }), 'padding');
  assert.equal(paddingProp('paddingLeft', { left: 16, right: 16, top: 8, bottom: 8 }), 'padding-x');
  assert.equal(paddingProp('paddingTop', { left: 16, right: 16, top: 8, bottom: 8 }), 'padding-y');
  assert.equal(paddingProp('paddingTop', { left: 16, right: 16, top: 8, bottom: 4 }), 'padding-top');
  // 주인(레이어 역할)은 쓰지 않는다(ia-v3 §2.12 12.12 N-D1 — 전에는 radius/card · stroke-width/input)
  assert.equal(radiusName('topLeftRadius', [8, 8, 8, 8]), 'radius/default');
  assert.equal(radiusName('topLeftRadius', [8, 8, 0, 0]), 'radius/default'); // 연결되는(>0) 모서리끼리만 비교
  assert.equal(radiusName('topLeftRadius', [8, 8, 4, 4]), 'radius/top-left');
  assert.equal(radiusName('topLeftRadius', [9999, 9999, 9999, 9999]), 'radius/full'); // 알약(N-D5)
  assert.equal(strokeName('strokeWeight', [0, 0, 0, 0]), 'stroke-width/default');
  assert.equal(strokeName('strokeBottomWeight', [0, 0, 2, 1]), 'stroke-width/bottom');
  assert.equal(colorUse('TEXT', 'fills', false), 'text');
  assert.equal(colorUse('VECTOR', 'strokes', false), 'icon');
  assert.equal(colorUse('RECTANGLE', 'fills', true), 'icon');
  assert.equal(colorUse('FRAME', 'fills', true), 'background'); // 프레임류는 아이콘 틀이어도 background
  assert.equal(colorUse('FRAME', 'strokes', false), 'border');
  assert.equal(colorUse('FRAME', 'effects', false), 'shadow');
  // 이름 꼬리(12.5): 기준 = 이미 있는 기본 이름 값(12), 쪽마다 가까운 순 · 같은 값 재사용
  const names = assignNames(
    [
      { base: 'spacing/gap', value: '24', count: 1 },
      { base: 'spacing/gap', value: '52', count: 4 },
      { base: 'spacing/gap', value: '10', count: 1 },
      { base: 'radius/card', value: '8', count: 1 },
    ],
    new Map([['radius/card', '8'], ['spacing/gap', '12']]),
  );
  assert.equal(names.get('spacing/gap\u000024'), 'spacing/gap-lg'); // 12보다 크고 가장 가까움
  assert.equal(names.get('spacing/gap\u000052'), 'spacing/gap-xl');
  assert.equal(names.get('spacing/gap\u000010'), 'spacing/gap-sm'); // 작은 쪽
  assert.equal(names.get('radius/card\u00008'), 'radius/card'); // 같은 값이 있으면 재사용
  assert.equal(isOldPluginName('spacing/md'), true);
  assert.equal(isOldPluginName('color/text/default'), true);
  assert.equal(isOldPluginName('spacing/card/gap'), false);
});

test('colorRoleBases — default · subtle · strong · brand · inverse 합친 판정(기준 극단 · 반대 극단 · 배경 유채 또는 같은 쪽)', () => {
  const k = colorSlotKey;
  const b = colorRoleBases(
    [
      { hex: '#111111', count: 9 }, // 가장 많이 씀 → default(어두운 극단 기준)
      { hex: '#6b7280', count: 3 }, // L 0.55 — 회색 보조 글자 → subtle(반대쪽 극단 아님)
      { hex: '#ffffff', count: 3, bg: 'chroma' }, // 파란 버튼 위 흰 글자 → inverse
      { hex: '#ffffff', count: 2, bg: 'dark' }, // 어두운 바 위 흰 글자 → inverse
      { hex: '#ffffff', count: 1, bg: 'light' }, // 밝은 회색 카드 위 흰 글자 → subtle(배경이 기준과 반대쪽)
      { hex: '#ffffff', count: 1 }, // 배경 모름(이미지 · 채움 없음) → subtle
      { hex: '#000000', count: 1 }, // 기준보다 어두움 → strong
      { hex: '#0066ff', count: 2 }, // 유채 → brand
    ],
    undefined,
    'border', // 곳 수 1위 기준을 보는 쓰임(12.12 N-D4 — text는 가장 진한 무채색 #000000이 기준이 된다)
    'blue', // 브랜드 색상 이름(12.13 SN-D8 — 이 목록의 유채색 #0066ff가 브랜드) — 푸른 회색 #6b7280도 info가 아니다
  );
  assert.equal(b.get(k('#111111')), 'default');
  assert.equal(b.get(k('#6b7280')), 'subtle');
  assert.equal(b.get(k('#ffffff', 'chroma')), 'inverse');
  assert.equal(b.get(k('#ffffff', 'dark')), 'inverse');
  assert.equal(b.get(k('#ffffff', 'light')), 'subtle');
  assert.equal(b.get(k('#ffffff')), 'subtle');
  assert.equal(b.get(k('#000000')), 'strong');
  assert.equal(b.get(k('#0066ff')), 'brand');
  // 기준색은 hex별 곳 수 합 — 흰색이 7곳으로 가장 많아도 파일에 color/text/default(#000)가 있으면 그것이 기준
  const f = colorRoleBases([{ hex: '#ffffff', count: 7, bg: 'dark' }, { hex: '#ffffff', count: 2, bg: 'light' }, { hex: '#000000', count: 1 }], '#000000', 'text');
  assert.equal(f.get(k('#ffffff', 'dark')), 'inverse');
  assert.equal(f.get(k('#ffffff', 'light')), 'subtle');
  assert.equal(f.get(k('#000000')), 'default');
  // 회색 기준(#7A7A7A, L 0.58 — 극단 아님): 연회색 바 위 검정 아이콘 → strong(inverse 없음)
  // (쓰임 border — 12.12 N-D4부터 icon은 가장 진한 무채색이 기준이라 곳 수 기준을 보려면 border로 본다)
  const g = colorRoleBases([{ hex: '#7a7a7a', count: 5 }, { hex: '#000000', count: 2, bg: 'light' }], undefined, 'border');
  assert.equal(g.get(k('#000000', 'light')), 'strong');
  // 흰 기준: #555(L 0.45)는 strong, 밝은 배경 위 #111은 inverse
  const w = colorRoleBases([{ hex: '#555555', count: 1 }, { hex: '#111111', count: 1, bg: 'light' }], '#ffffff', 'text');
  assert.equal(w.get(k('#555555')), 'strong');
  assert.equal(w.get(k('#111111', 'light')), 'inverse');
  // background · shadow에는 inverse가 없다(shadow로 본다 — 12.12 N-D4부터 background 기준은 가장 밝은 무채색)
  const bg = colorRoleBases([{ hex: '#111111', count: 3 }, { hex: '#ffffff', count: 1, bg: 'dark' }], undefined, 'shadow');
  assert.equal(bg.get(k('#ffffff', 'dark')), 'subtle');
  // 배경 종류
  assert.equal(bgKindOf('#3d5fdb'), 'chroma');
  assert.equal(bgKindOf('#2edcf3'), 'chroma');
  assert.equal(bgKindOf('#f3f3f3'), 'light');
  assert.equal(bgKindOf('#222222'), 'dark');
});

/** 실기 파일과 같은 모양 — 옛 Semantic 색 4개(background/default = 흰색 FRAME_FILL · SHAPE_FILL, text/default = 검정). */
async function legacyColorFile(figma) {
  await createTokens(
    [
      { name: 'color/gray/0', category: 'color', sources: ['fill'], value: '#ffffff' },
      { name: 'color/gray/1000', category: 'color', sources: ['fill'], value: '#000000' },
    ],
    16,
  );
  await createSemanticAliases({ 'color/background/default': 'color/gray/0', 'color/text/default': 'color/gray/1000' });
}

const textNode = (id, hex, extra = {}) => ({
  type: 'TEXT', id, name: id, characters: 'Hi', fontSize: 13, fontName: { family: 'X', style: 'R' },
  lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PERCENT', value: 0 },
  fills: [{ type: 'SOLID', color: hexToRgb(hex) }], boundVariables: {}, setRangeBoundVariable() {}, ...extra,
});

test('칠하기 용도는 레이어 종류(QA #4 불합격 1) — 흰 글자는 배경 역할이 아니라 color/text/inverse, 흰 프레임은 background/default', async () => {
  const figma = installFigma();
  await legacyColorFile(figma);
  const white = textNode('contact', '#ffffff');
  const body = textNode('body', '#000000');
  // 흰 글자는 파란 버튼(프레임 자신의 채움) 위 — 배경이 유채색이라 inverse(12.4 합친 판정)
  const button = { type: 'FRAME', id: 'button', name: 'button', layoutMode: 'NONE', fills: [{ type: 'SOLID', color: hexToRgb('#3d5fdb') }], children: [white], setBoundVariable() {} };
  const panel = { type: 'FRAME', id: 'panel', name: 'panel', layoutMode: 'NONE', fills: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }], children: [button, body], setBoundVariable() {} };
  white.parent = button;
  button.parent = panel;
  body.parent = panel;
  const dry = await bindSelection([panel], false);
  const fillOf = (id) => dry.candidates.find((c) => c.nodeId === id && c.field === 'fills');
  assert.equal(fillOf('panel').variableName, 'color/background/default');
  assert.equal(fillOf('body').variableName, 'color/text/default'); // 옛 색 이름도 순서 2에서는 쓴다(12.7)
  assert.equal(fillOf('contact').variableName, 'color/text/inverse');
  assert.equal(fillOf('contact').newRoleGlobalName, 'color/gray/0');
  await bindSelection([panel]);
  const inv = findVar(figma, 'Semantic', 'color/text/inverse');
  assert.equal(white.fills[0].boundVariables.color.id, inv.id);
  assert.deepEqual(inv.scopes, ['TEXT_FILL']);
  assert.equal(inv.getPluginData('dsl.autoRole'), '1');
  assert.equal(roleTarget(figma, inv.id), findVar(figma, 'Global', 'color/gray/0').id);
});

// S-2(ia-v4 §2.9 S2-P5 · 불변식 §3)로 고쳐 씀: "보는 순서 1 → 3 → 2 → 4"(디자이너가 만든 것이 플러그인 역할보다 먼저)는 없다.
// 별칭 후보(사용자 별칭 전부 + 플러그인이 만든 역할 가운데 가족 순서 첫 번째 하나)를 홉 → 이름 오름차순으로 줄 세운다.
test('고르는 순서(S2-P5) — 별칭 후보끼리는 이름 오름차순: 사용자 별칭과 플러그인이 만든 역할을 같은 줄에 세운다(디자이너 먼저 없음)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 }], 16);
  const g = findVar(figma, 'Global', 'spacing/16');
  const auto = designerRole(figma, 'spacing/gap', g);
  auto.setPluginData('dsl.autoRole', '1'); // 플러그인이 만든 쓰임 역할
  const zed = designerRole(figma, 'spacing/zed', g);
  const frame = {
    type: 'FRAME', id: 'f', name: 'f', fills: [], layoutMode: 'VERTICAL', itemSpacing: 16, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', setBoundVariable() {},
  };
  // 사용자 별칭 spacing/zed + 플러그인 역할 spacing/gap(가족) → 이름 오름차순이라 역할(전에는 디자이너 변수 zed가 먼저였다)
  const dry0 = await bindSelection([frame], false);
  assert.equal(dry0.candidates[0].variableId, auto.id);
  // 이름이 앞서는 사용자 별칭이 있으면 그것
  const alpha = designerRole(figma, 'spacing/alpha', g);
  const dry = await bindSelection([frame], false);
  assert.equal(dry.candidates[0].variableId, alpha.id);
  // 사용자 별칭이 없으면 쓰임 이름 역할
  alpha.remove();
  zed.remove();
  const dry2 = await bindSelection([frame], false);
  assert.equal(dry2.candidates[0].variableId, auto.id);
  // 가족이 아닌 플러그인 역할(spacing/padding)은 같은 값이어도 후보가 아니다 — 원시값을 감싸는 새 역할
  auto.remove();
  const pad = designerRole(figma, 'spacing/padding', g);
  pad.setPluginData('dsl.autoRole', '1');
  const dry3 = await bindSelection([frame], false);
  assert.equal(dry3.candidates[0].newRole.name, 'spacing/gap');
  assert.equal(dry3.candidates[0].newRole.globalId, g.id);
});

test('무료 자동 연결은 새 Semantic을 만들지 않는다 — 맞는 Semantic이 없으면 Global에 · 있으면 그대로 · 유료는 새 Semantic (IA v4 §2.3-7 · F6)', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'spacing/52', category: 'gap', sources: ['gap'], value: 52 },
      { name: 'spacing/10', category: 'gap', sources: ['gap'], value: 10 },
    ],
    16,
  );
  const mk = (id, gap) => ({
    type: 'FRAME', id, name: id, fills: [], layoutMode: 'VERTICAL', itemSpacing: gap, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', boundVariables: {},
    setBoundVariable(field, v) { this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; },
  });
  const g52 = findVar(figma, 'Global', 'spacing/52');
  // 무료 찾기(preview) — 새 역할 후보 없이 Global(계층 1)에 붙는 후보
  const free = [mk('a', 52), mk('b', 10)];
  const dryFree = await bindSelection(free, false, {}, { noNewRoles: true });
  assert.equal(dryFree.candidates.length, 2);
  for (const c of dryFree.candidates) {
    assert.equal(c.tier, 1);
    assert.equal(c.newRole, undefined);
    assert.ok(!c.variableId.startsWith('new:'));
  }
  assert.equal(dryFree.candidates.find((c) => c.nodeId === 'a').variableId, g52.id);
  // 무료 실제 연결 — Global에 바로, 새 Semantic 0개(N 배지 · newRoles 꼬리 없음)
  const rFree = await bindSelection(free, true, {}, { noNewRoles: true });
  assert.equal(rFree.bound, 2);
  assert.ok(!rFree.newRoles);
  assert.equal(free[0].boundVariables.itemSpacing.id, g52.id);
  assert.equal(findVar(figma, 'Semantic', 'spacing/gap'), undefined);
  // 유료(옵션 없음) — 지금처럼 새 Semantic을 만들어 붙인다
  const paid = [mk('c', 52)];
  const rPaid = await bindSelection(paid);
  assert.equal(rPaid.newRoles, 1);
  const v = findVar(figma, 'Semantic', 'spacing/gap');
  assert.ok(v);
  assert.equal(paid[0].boundVariables.itemSpacing.id, v.id);
  // 맞는 Semantic이 있으면 무료도 그것에 연결한다(보는 순서 2)
  const again = [mk('d', 52)];
  const dry2 = await bindSelection(again, false, {}, { noNewRoles: true });
  assert.equal(dry2.candidates[0].variableId, v.id);
});

/* ---- S-3a Global에서 바꾸기(ia-v4 §2.9a · B.47 — SC-D53–SC-D58) ---- */
const s3aFrame = (id, gap, extra = {}) => ({
  type: 'FRAME', id, name: id, fills: [], layoutMode: 'VERTICAL', itemSpacing: gap, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
  layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', boundVariables: {},
  setBoundVariable(field, v) { this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; },
  ...extra,
});
const s3aBound = (id) => ({ boundVariables: { itemSpacing: { type: 'VARIABLE_ALIAS', id } } });
test('S-3a 유료 찾기 — 플러그인 Global에만 붙은 숫자 자리는 후보(fromId) · 연결 뒤 그 Global을 가리키는 Semantic · swapped · 다시 찾으면 후보 없음 · 무료는 그대로', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/52', category: 'gap', sources: ['gap'], value: 52 }], 16);
  const g52 = findVar(figma, 'Global', 'spacing/52');
  const a = s3aFrame('a', 52, s3aBound(g52.id));
  const dryFree = await bindSelection([a], false, {}, { noNewRoles: true });
  assert.equal(dryFree.candidates.length, 0, '무료는 바꾸지 않는다');
  const dry = await bindSelection([a], false);
  assert.equal(dry.candidates.length, 1);
  const c = dry.candidates[0];
  assert.equal(c.fromId, g52.id);
  assert.equal(c.newRole.name, 'spacing/gap');
  assert.equal(c.newRole.globalId, g52.id);
  assert.equal(c.newRole.rawOf, undefined, '고른 원시값이 그 Global이면 폴백이 아니다');
  assert.ok(!dry.make?.length, '새로 만들 값에 넣지 않는다');
  const r = await bindSelection([a]);
  assert.equal(r.bound, 1);
  assert.equal(r.swapped, 1);
  const sem = findVar(figma, 'Semantic', 'spacing/gap');
  assert.equal(a.boundVariables.itemSpacing.id, sem.id);
  assert.equal(Object.values(sem.valuesByMode)[0].id, g52.id, '그 Global을 가리킨다');
  const dry2 = await bindSelection([a], false);
  assert.equal(dry2.candidates.length, 0, 'Semantic에 붙은 자리는 다시 바꾸지 않는다');
});

test('S-3a 다크 모드 보존 — 기본 값이 같은 다른 원시값(사용자 변수)이 먼저 뽑혀도 붙어 있던 Global을 가리키는 새 Semantic(rawOf) · 원시값이 다르면 다른 이름', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/52', category: 'gap', sources: ['gap'], value: 52 }], 16);
  const g52 = findVar(figma, 'Global', 'spacing/52');
  const prim = figma.variables.createVariableCollection('Primitives');
  const u = figma.variables.createVariable('a-space-52', prim, 'FLOAT'); // 이름이 앞서 원시값 후보에서 먼저 뽑힌다
  u.setValueForMode(prim.defaultModeId, 52);
  u.scopes = ['GAP'];
  const fresh = s3aFrame('fresh', 52); // 연결 안 된 자리 — 사용자 변수를 가리키는 새 역할
  const a = s3aFrame('a', 52, s3aBound(g52.id));
  const dry = await bindSelection([fresh, a], false);
  const ca = dry.candidates.find((x) => x.nodeId === 'a');
  const cf = dry.candidates.find((x) => x.nodeId === 'fresh');
  assert.equal(cf.newRole.globalId, u.id, '연결 안 된 자리는 지금 규칙 그대로');
  assert.equal(ca.newRole.globalId, g52.id, '바꿀 자리는 붙어 있던 Global을 가리킨다');
  assert.equal(ca.newRole.rawOf, g52.id);
  assert.notEqual(ca.variableName, cf.variableName, '원시값이 다르면 다른 이름(꼬리)');
  const r = await bindSelection([fresh, a]);
  assert.equal(r.swapped, 1);
  const roleOf = (n) => figma._state.variables.find((v) => v.id === n.boundVariables.itemSpacing.id);
  assert.equal(Object.values(roleOf(a).valuesByMode)[0].id, g52.id);
  assert.equal(Object.values(roleOf(fresh).valuesByMode)[0].id, u.id);
});

test('S-3a 소수 값도 바꾼다 — 소수 간격(10.5)에 붙은 플러그인 Global은 후보(fromId) · 0 이하만 이미 연결됨 (구현 검토 중대 1)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/10.5', category: 'gap', sources: ['gap'], value: 10.5 }], 16);
  const g = figma._state.variables.find((v) => Object.values(v.valuesByMode)[0] === 10.5);
  assert.ok(g, '소수 간격 Global');
  const a = s3aFrame('a', 10.5, s3aBound(g.id));
  const dry = await bindSelection([a], false);
  assert.equal(dry.candidates.length, 1);
  assert.equal(dry.candidates[0].fromId, g.id);
});

test('S-3a 바꾸지 않는 자리 — 사용자 컬렉션 변수 · Semantic에 붙은 자리는 이미 연결됨 그대로', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/52', category: 'gap', sources: ['gap'], value: 52 }], 16);
  const g52 = findVar(figma, 'Global', 'spacing/52');
  const prim = figma.variables.createVariableCollection('Primitives');
  const u = figma.variables.createVariable('space-52', prim, 'FLOAT');
  u.setValueForMode(prim.defaultModeId, 52);
  u.scopes = ['GAP'];
  const role = designerRole(figma, 'spacing/gap', g52);
  const x = s3aFrame('x', 52, s3aBound(u.id));
  const y = s3aFrame('y', 52, s3aBound(role.id));
  const dry = await bindSelection([x, y], false);
  assert.equal(dry.candidates.length, 0);
  assert.equal(dry.reasons['already-bound'], 2);
});

test('S-3a 연결 직전 다시 확인 — 바꿀 자리에 그 사이 다른 변수가 붙으면 already-bound · 그대로면 바꾸고 swapped', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/52', category: 'gap', sources: ['gap'], value: 52 }], 16);
  const g52 = findVar(figma, 'Global', 'spacing/52');
  const prim = figma.variables.createVariableCollection('Primitives');
  const other = figma.variables.createVariable('other-52', prim, 'FLOAT');
  other.setValueForMode(prim.defaultModeId, 52);
  const a = s3aFrame('a', 52, s3aBound(g52.id));
  const b = s3aFrame('b', 52, s3aBound(g52.id));
  registerNodes(figma, [a, b]);
  const dry = await bindSelection([a, b], false);
  const items = dry.candidates.map((c) => ({ nodeId: c.nodeId, field: c.field, variableId: c.variableId, newRole: c.newRole, fromId: c.fromId }));
  assert.equal(items.length, 2);
  b.boundVariables.itemSpacing = { type: 'VARIABLE_ALIAS', id: other.id }; // 그 사이 다른 변수
  const r = await bindSelectedItems(items);
  assert.equal(r.bound, 1);
  assert.equal(r.swapped, 1);
  assert.equal(r.reasons['already-bound'], 1);
  assert.equal(b.boundVariables.itemSpacing.id, other.id);
});

test('새 역할 — 곳 수 많은 값이 기본 이름, 나머지는 크기 꼬리(12.5), 모든 모드에 별칭, 역할을 만들면 다시 쓴다', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'spacing/52', category: 'gap', sources: ['gap'], value: 52 },
      { name: 'spacing/10', category: 'gap', sources: ['gap'], value: 10 },
    ],
    16,
  );
  const sem = figma._state.collections.find((c) => c.name === 'Semantic') ?? figma.variables.createVariableCollection('Semantic');
  sem.addMode('Dark'); // 다크 단계가 만든 모드 — 새 역할은 모든 모드에 같은 Global 별칭(12.6)
  const mk = (id, gap) => ({
    type: 'FRAME', id, name: id, fills: [], layoutMode: 'VERTICAL', itemSpacing: gap, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', boundVariables: {},
    setBoundVariable(field, v) { this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; },
  });
  const frames = [mk('a', 52), mk('b', 52), mk('c', 10)];
  const dry = await bindSelection(frames, false);
  const nameOf = (id) => dry.candidates.find((c) => c.nodeId === id).variableName;
  assert.equal(nameOf('a'), 'spacing/gap'); // 52가 두 곳 — 번호 없는 이름
  assert.equal(nameOf('c'), 'spacing/gap-sm'); // 52보다 작음(12.5 크기 꼬리)
  const r = await bindSelection(frames);
  assert.equal(r.newRoles, 2);
  const v = findVar(figma, 'Semantic', 'spacing/gap');
  assert.equal(frames[1].boundVariables.itemSpacing.id, v.id); // 같은 이름은 한 번만 만든다
  assert.equal(Object.keys(v.valuesByMode).length, 2); // 기본 + Dark 모드 모두 별칭
  for (const val of Object.values(v.valuesByMode)) assert.equal(val.id, findVar(figma, 'Global', 'spacing/52').id);
  // 다음 찾기는 만든 역할을 쓴다(새로 만들지 않음)
  frames.push(mk('d', 52));
  const dry3 = await bindSelection([frames[3]], false);
  assert.equal(dry3.candidates[0].variableId, v.id);
});

test('createUsageRoles — 만들기는 쓰임마다 역할, 같은 값이면 재사용, 다른 값이면 크기 꼬리(덮어쓰지 않음)', async () => {
  const figma = installFigma();
  const tokens = [
    { name: 'spacing/24', category: 'gap', sources: ['gap'], value: 24, uses: [{ name: 'spacing/card/gap', count: 3 }] },
    { name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16, uses: [{ name: 'spacing/card/gap', count: 1 }, { name: 'spacing/padding', count: 2 }] },
    { name: 'color/111111', category: 'color', sources: ['fill'], value: '#111111', uses: [{ name: 'color/text', count: 5 }] },
    { name: 'color/ffffff', category: 'color', sources: ['fill'], value: '#ffffff', uses: [{ name: 'color/text', count: 1, bg: 'dark' }] },
  ];
  await createTokens(tokens, 16);
  assert.equal(await createUsageRoles(tokens, true), 5); // 미리보기는 세기만
  assert.equal(findVar(figma, 'Semantic', 'spacing/card/gap'), undefined);
  assert.equal(await createUsageRoles(tokens), 5);
  assert.equal(roleTarget(figma, findVar(figma, 'Semantic', 'spacing/card/gap').id), findVar(figma, 'Global', 'spacing/24').id);
  assert.equal(roleTarget(figma, findVar(figma, 'Semantic', 'spacing/card/gap-sm').id), findVar(figma, 'Global', 'spacing/16').id);
  assert.ok(findVar(figma, 'Semantic', 'spacing/padding'));
  assert.ok(findVar(figma, 'Semantic', 'color/text/default'));
  assert.ok(findVar(figma, 'Semantic', 'color/text/inverse'));
  // 다시 돌려도 같은 값은 재사용 — 새로 만들지 않고 값도 그대로
  assert.equal(await createUsageRoles(tokens), 0);
  // 다른 선택에서 card/gap의 최빈값이 32로 바뀌어도 기존 역할은 덮지 않고 꼬리(기준 = 이미 있는 24 → 큰 쪽 -lg)
  await createTokens([{ name: 'spacing/32', category: 'gap', sources: ['gap'], value: 32 }], 16);
  assert.equal(await createUsageRoles([{ name: 'spacing/32', category: 'gap', sources: ['gap'], value: 32, uses: [{ name: 'spacing/card/gap', count: 9 }] }]), 1);
  assert.equal(roleTarget(figma, findVar(figma, 'Semantic', 'spacing/card/gap').id), findVar(figma, 'Global', 'spacing/24').id);
  assert.ok(findVar(figma, 'Semantic', 'spacing/card/gap-lg'));
});

test('extractFromSelection — 쓰임 목록(uses)을 모은다, 격자 정리로 옮긴 값은 쓰임을 버린다', () => {
  installFigma();
  const label = textNode('t', '#111111');
  const card = {
    type: 'FRAME', id: 'card', name: 'card', fills: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }], layoutMode: 'VERTICAL',
    itemSpacing: 24, paddingLeft: 16, paddingRight: 16, paddingTop: 16, paddingBottom: 16, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
    children: [label],
  };
  label.parent = card;
  const { tokens } = extractFromSelection([card]);
  const by = (name) => tokens.find((x) => x.name === name);
  // 주인(card)을 쓰지 않는다(ia-v3 §2.12 12.12 N-D1 — 전에는 spacing/card/gap · spacing/card/padding)
  assert.deepEqual(by('spacing/24').uses, [{ name: 'spacing/gap', count: 1, free: 1, keys: ['GAP'], by: { GAP: 1 } }]); // keys — 빈 자리가 있는 용도 묶음(SC-D41)
  assert.deepEqual(by('spacing/16').uses, [{ name: 'spacing/padding', count: 4, free: 4, keys: ['GAP'], by: { GAP: 4 } }]);
  assert.deepEqual(by('color/ffffff').uses, [{ name: 'color/background', count: 1, free: 1, keys: ['ALL_FILLS|FRAME_FILL'], by: { 'ALL_FILLS|FRAME_FILL': 1 } }]);
  assert.deepEqual(by('color/111111').uses, [{ name: 'color/text', count: 1, bg: 'light', free: 1, keys: ['ALL_FILLS|TEXT_FILL'], by: { 'ALL_FILLS|TEXT_FILL': 1 } }]); // 흰 카드 위 글자 — 배경 종류를 함께 센다(12.4)
});

/* ---------- A.10 (2026-11-06 실기 뒤): 용도가 틀린 연결 바꾸기 · 크기 연결 풀기 · inverse 합친 판정 · 옛 단계 이름 ---------- */

test('이미 붙은 연결(12.8 결정 B) — 흰 글자에 붙은 background/default(용도 틀림)도 바꾸지 않는다', async () => {
  const figma = installFigma();
  await legacyColorFile(figma);
  const bgDefault = findVar(figma, 'Semantic', 'color/background/default');
  const white = textNode('contact', '#ffffff', { fills: [{ type: 'SOLID', color: hexToRgb('#ffffff'), boundVariables: { color: { type: 'VARIABLE_ALIAS', id: bgDefault.id } } }] });
  const button = { type: 'FRAME', id: 'button', name: 'button', layoutMode: 'NONE', fills: [{ type: 'SOLID', color: hexToRgb('#e68e6c') }], children: [white], setBoundVariable() {} };
  white.parent = button;
  const dry = await bindSelection([button], false);
  assert.equal(dry.candidates.find((x) => x.nodeId === 'contact'), undefined);
  assert.ok(dry.reasons['already-bound'] >= 1);
  await bindSelection([button]);
  assert.equal(white.fills[0].boundVariables.color.id, bgDefault.id);
  assert.equal(findVar(figma, 'Semantic', 'color/text/inverse'), undefined);
});

test('이미 붙은 연결(12.8 결정 B) — 카드 width에 붙은 Global은 그대로(후보 없음 · 건너뜀으로도 안 셈)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'size/1440', category: 'size', sources: ['size'], value: 1440 }], 16);
  const g = findVar(figma, 'Global', 'size/1440');
  const label = textNode('label', '#000000');
  const card = {
    type: 'FRAME', id: 'card', name: 'card', fills: [], layoutMode: 'VERTICAL', itemSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
    width: 1440, height: 300, layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'HUG', children: [label],
    boundVariables: { width: { type: 'VARIABLE_ALIAS', id: g.id } }, setBoundVariable() {},
  };
  label.parent = card;
  const dry = await bindSelection([card], false);
  assert.equal(dry.candidates.find((x) => x.field === 'width'), undefined);
  assert.ok(!dry.skips.some((x) => x.nodeId === 'card' && x.field === 'width'));
  assert.equal(card.boundVariables.width.id, g.id);
});

test('카드 크기 — Semantic이 붙어 있어도 건드리지 않는다(찾지도 세지도 않음)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'size/1440', category: 'size', sources: ['size'], value: 1440 }], 16);
  const role = designerRole(figma, 'size/page', findVar(figma, 'Global', 'size/1440'));
  const label = textNode('label', '#000000');
  const card = {
    type: 'FRAME', id: 'card', name: 'card', fills: [], layoutMode: 'NONE', width: 1440, height: 300, children: [label],
    boundVariables: { width: { type: 'VARIABLE_ALIAS', id: role.id } }, setBoundVariable() {},
  };
  label.parent = card;
  const dry = await bindSelection([card], false);
  assert.equal(dry.candidates.find((x) => x.field === 'width'), undefined);
});

test('backgroundOf — 조상 첫 보이는 채움(불투명 SOLID만), 이미지 · 반투명 · 없음은 모름, 자기 채움은 보지 않음', () => {
  installFigma();
  const leaf = textNode('t', '#ffffff');
  const mid = { type: 'FRAME', id: 'mid', fills: [{ type: 'SOLID', color: hexToRgb('#000000'), visible: false }], children: [leaf] };
  const top = { type: 'FRAME', id: 'top', fills: [{ type: 'SOLID', color: hexToRgb('#ffffff') }, { type: 'SOLID', color: hexToRgb('#3d5fdb') }], children: [mid] };
  leaf.parent = mid;
  mid.parent = top;
  top.parent = { type: 'PAGE' };
  assert.equal(backgroundOf(leaf), '#3d5fdb'); // 숨긴 칠하기는 건너뛰고, 맨 위(배열 끝) 칠하기
  top.fills = [{ type: 'IMAGE', scaleMode: 'FILL' }];
  assert.equal(backgroundOf(leaf), undefined);
  top.fills = [{ type: 'SOLID', color: hexToRgb('#3d5fdb'), opacity: 0.5 }];
  assert.equal(backgroundOf(leaf), undefined);
  top.fills = [];
  assert.equal(backgroundOf(leaf), undefined); // 페이지까지 채움 없음
});

test('extractFromSelection — 같은 흰 글자가 버튼 위 · 카드 위에 있으면 배경 종류별로 따로 세고, 만들기는 inverse · subtle 두 역할', async () => {
  const figma = installFigma();
  const onButton = textNode('a', '#ffffff');
  const onCard = textNode('b', '#ffffff');
  const dark = textNode('c', '#111111');
  const dark2 = textNode('d', '#111111');
  const button = { type: 'FRAME', id: 'btn', name: 'btn', layoutMode: 'NONE', fills: [{ type: 'SOLID', color: hexToRgb('#3d5fdb') }], children: [onButton] };
  const card = { type: 'FRAME', id: 'card', name: 'card', layoutMode: 'NONE', fills: [{ type: 'SOLID', color: hexToRgb('#e9e9e9') }], children: [onCard, dark, dark2] };
  const root = { type: 'FRAME', id: 'root', name: 'root', layoutMode: 'NONE', fills: [], children: [button, card] };
  onButton.parent = button;
  onCard.parent = card;
  dark.parent = card;
  dark2.parent = card;
  button.parent = root;
  card.parent = root;
  const { tokens } = extractFromSelection([root]);
  const white = tokens.find((x) => x.name === 'color/ffffff');
  assert.deepEqual(white.uses, [{ name: 'color/text', count: 1, bg: 'chroma', free: 1, keys: ['ALL_FILLS|TEXT_FILL'], by: { 'ALL_FILLS|TEXT_FILL': 1 } }, { name: 'color/text', count: 1, bg: 'light', free: 1, keys: ['ALL_FILLS|TEXT_FILL'], by: { 'ALL_FILLS|TEXT_FILL': 1 } }]);
  await createTokens(tokens, 16);
  await createUsageRoles(tokens);
  const inv = findVar(figma, 'Semantic', 'color/text/inverse');
  const sub = findVar(figma, 'Semantic', 'color/text/subtle');
  assert.ok(inv && sub);
  assert.equal(roleTarget(figma, inv.id), roleTarget(figma, sub.id)); // 같은 Global 별칭
  assert.ok(findVar(figma, 'Semantic', 'color/text/default')); // #111(2곳)이 기준
});

test('옛 단계 이름(12.7) — size · 칸 밖 · -N 변형의 별칭도 후보에서 빼고 쓰임 역할을 만든다(S-2 — ia-v4 §2.9 S2-P4 "뺀다", 기대는 그대로)', async () => {
  for (const n of ['size/md', 'spacing/4xl-2', 'size/4xl-20', 'radius/full', 'radius/3xl', 'stroke-width/thin', 'spacing/none']) assert.equal(isOldPluginName(n), true, n);
  for (const n of ['size/icon', 'size/avatar', 'spacing/gap-2', 'radius/default', 'stroke-width/default', 'spacing/card/gap', 'radius/button']) assert.equal(isOldPluginName(n), false, n);
  const figma = installFigma();
  await createTokens([{ name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 }], 16);
  const g = findVar(figma, 'Global', 'spacing/16');
  designerRole(figma, 'spacing/4xl-2', g);
  const frame = {
    type: 'FRAME', id: 'f', name: 'f', fills: [], layoutMode: 'VERTICAL', itemSpacing: 16, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', setBoundVariable() {},
  };
  const dry = await bindSelection([frame], false);
  assert.equal(dry.candidates[0].variableName, 'spacing/gap');
  assert.ok(dry.candidates[0].newRole);
});

test('아이콘 크기에 붙은 플러그인 Global — HUG 축은 hug-fill, FIXED 축은 유료에서 바꿀 자리(S-3a — 12.8 결정 B를 뒤집음, ia-v4 §2.9a)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'size/24', category: 'size', sources: ['size'], value: 24 }], 16);
  const g = findVar(figma, 'Global', 'size/24');
  const vec = { type: 'VECTOR', id: 'v', name: 'v', visible: true, fills: [], strokes: [{ type: 'SOLID', color: hexToRgb('#000000') }], strokeWeight: 1.5 };
  const icon = {
    type: 'FRAME', id: 'icon', name: 'icon', fills: [], layoutMode: 'NONE', width: 24, height: 24, layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'HUG',
    children: [vec], boundVariables: { width: { type: 'VARIABLE_ALIAS', id: g.id }, height: { type: 'VARIABLE_ALIAS', id: g.id } }, setBoundVariable() {},
  };
  vec.parent = icon;
  const row = { type: 'FRAME', id: 'row', name: 'row', fills: [], layoutMode: 'HORIZONTAL', itemSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, children: [icon], setBoundVariable() {} };
  icon.parent = row;
  const dry = await bindSelection([row], false);
  const ic = dry.candidates.filter((c) => c.nodeId === 'icon');
  assert.equal(ic.length, 1);
  assert.equal(ic[0].field, 'width');
  assert.equal(ic[0].fromId, g.id);
  assert.ok(dry.skips.some((x) => x.nodeId === 'icon' && x.reason === 'hug-fill'));
  assert.ok(!dry.skips.some((x) => x.nodeId === 'icon' && x.reason === 'already-bound'));
});

test('planExistingTextStyles · applyTextStyleRows — 스타일 줄 미리보기(쓰지 않음) · 켠 줄만 연결 · 그 사이 스타일이 붙으면 건너뜀', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([
    { name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' },
    { name: 'title', fontSize: 24, lineHeight: 36, letterSpacing: 0, family: 'Inter', style: 'Regular' },
  ]);
  const body = figma._state.textStyles.find((s) => s.name === 'body');
  const title = figma._state.textStyles.find((s) => s.name === 'title');
  const mkText = (id, fontSize) => ({
    type: 'TEXT', id, name: id, fontSize, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: fontSize * 1.5 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    characters: 'hi', visible: true, textStyleId: '',
    _styleId: null, async setTextStyleIdAsync(sid) { this._styleId = sid; this.textStyleId = sid; },
  });
  const a = mkText('a', 16), b = mkText('b', 16), c = mkText('c', 24), d = mkText('d', 40);
  const plan = await planExistingTextStyles([a, b, c, d]);
  assert.deepEqual(plan.rows.map((r) => [r.name, r.nodeIds]).sort(), [['body', ['a', 'b']], ['title', ['c']]]);
  assert.equal(plan.skipReasons.noStyle, 1);
  assert.equal(a._styleId, null, '미리보기는 쓰지 않는다');
  registerNodes(figma, [a, b, c, d]);
  // 그 사이 b에 스타일이 붙었다 → 건너뜀. title 줄은 끔(보내지 않음).
  b.textStyleId = title.id;
  const r = await applyTextStyleRows([{ styleId: body.id, nodeIds: ['a', 'b'] }]);
  assert.equal(r.applied, 1);
  assert.equal(a._styleId, body.id);
  assert.equal(b._styleId, null);
  assert.equal(c._styleId, null, '끈 줄은 붙이지 않는다');
  assert.equal(r.skipped, 1);
  assert.equal(r.skipReasons.hasStyle, 1);
});

test('B.101 HS-D4 planExistingTextStyles.newKeys — 같은 값 스타일 없는 글자의 서로 다른 tsSig 수(소수 크기 · 로컬 스타일과 같은 tsSig · 인스턴스 안쪽 · 이미 스타일 뺌)', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' }]);
  const body = figma._state.textStyles.find((s) => s.name === 'body');
  const mkText = (id, fontSize, extra = {}) => ({
    type: 'TEXT', id, name: id, fontSize, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: fontSize * 1.5 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    characters: 'hi', visible: true, textStyleId: '', ...extra,
  });
  // 서로 다른 값 2개(20 · 24) — 같은 값 2글자는 1 · 대소문자만 다른 2글자도 1(tsSig는 대소문자를 보지 않음)
  const a = mkText('a', 20), b = mkText('b', 20), c = mkText('c', 24), d = mkText('d', 24, { textCase: 'UPPER' });
  assert.equal((await planExistingTextStyles([a, b, c, d])).newKeys, 2);
  // 소수 크기는 뺀다
  assert.equal((await planExistingTextStyles([mkText('e', 13.5)])).newKeys, 0);
  // 이미 스타일 · 같은 값 로컬 스타일 있음(연결 줄) = 0
  assert.equal((await planExistingTextStyles([mkText('f', 20, { textStyleId: body.id }), mkText('g', 16)])).newKeys, 0);
  // 대소문자만 다른 로컬 스타일 있음 — typoKey로는 못 붙지만(noStyle) 탭에서 "있음" 줄이라 세지 않는다
  const h = mkText('h', 16, { textCase: 'UPPER' });
  const planH = await planExistingTextStyles([h]);
  assert.equal(planH.skipReasons.noStyle, 1);
  assert.equal(planH.newKeys, 0);
  // 인스턴스 안쪽 글자는 세지 않는다
  const inner = mkText('i', 28);
  const inst = { type: 'INSTANCE', id: 'inst', name: 'inst', visible: true, children: [inner] };
  inner.parent = inst;
  const planI = await planExistingTextStyles([inst]);
  assert.equal(planI.skipReasons.instance, 1);
  assert.equal(planI.newKeys, 0);
});

/* ================= 클릭 연결 · 새 변수 · 복제 · 삭제(IA v4 §4.7 · §4.9, B.3) ================= */
const solid = (hex, extra = {}) => ({ type: 'SOLID', color: hexToRgb(hex), ...extra });
const GRAD = { type: 'GRADIENT_LINEAR', gradientStops: [], gradientTransform: [[1, 0, 0], [0, 1, 0]] };
const SHADOW = { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.25 }, offset: { x: 0, y: 2 }, radius: 4, visible: true, blendMode: 'NORMAL' };
/** 변수의 기본 모드 값(별칭은 따라간다) — 노드 목이 붙인 필드에 써 넣을 값. */
function varValueOf(v) {
  let cur = v;
  for (let i = 0; i < 12 && cur; i++) {
    const raw = Object.values(cur.valuesByMode ?? {})[0];
    if (raw && typeof raw === 'object' && raw.type === 'VARIABLE_ALIAS') cur = globalThis.figma._state.variables.find((x) => x.id === raw.id);
    else return raw;
  }
  return undefined;
}
/** 연결을 기록하는 노드 목. setBoundVariable(field, v) → boundVariables[field] = alias + 실제 피그마처럼 그 필드에 변수 값(숫자)을 써 넣는다. */
function node(type, extra = {}) {
  const n = {
    type, id: `${type}:${Math.random().toString(36).slice(2, 7)}`, name: type, boundVariables: {},
    setBoundVariable(field, v) {
      this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id };
      const val = varValueOf(v);
      if (typeof val === 'number') this[field] = val;
    },
    ...extra,
  };
  return n;
}
const frame = (extra = {}) => node('FRAME', { fills: [], strokes: [], effects: [], opacity: 1, width: 10, height: 10, strokeWeight: 0, strokeTopWeight: 0, strokeRightWeight: 0, strokeBottomWeight: 0, strokeLeftWeight: 0, topLeftRadius: 0, topRightRadius: 0, bottomLeftRadius: 0, bottomRightRadius: 0, layoutMode: 'NONE', itemSpacing: 0, counterAxisSpacing: 0, paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0, ...extra });
const rect = (extra = {}) => node('RECTANGLE', { fills: [], strokes: [], effects: [], opacity: 1, width: 10, height: 10, strokeWeight: 0, topLeftRadius: 0, topRightRadius: 0, bottomLeftRadius: 0, bottomRightRadius: 0, ...extra });
const ellipse = (extra = {}) => node('ELLIPSE', { fills: [], strokes: [], effects: [], opacity: 1, width: 10, height: 10, strokeWeight: 0, ...extra });
function text(chars = 'Hi', extra = {}) {
  return node('TEXT', {
    characters: chars, fontName: { family: 'Inter', style: 'Bold' }, fontSize: 13, fills: [solid('#000000')], strokes: [], effects: [], opacity: 1, width: 10, height: 10, strokeWeight: 0,
    ranges: [],
    getRangeAllFontNames() { return [{ family: 'Inter', style: 'Bold' }, { family: 'Inter', style: 'Regular' }]; },
    setRangeBoundVariable(start, end, field, v) { this.ranges.push({ start, end, field, id: v.id }); },
    ...extra,
  });
}
function mkVar(figma, name, type, scopes, value, colName = 'Tokens') {
  let col = figma._state.collections.find((c) => c.name === colName);
  if (!col) col = figma.variables.createVariableCollection(colName);
  const v = figma.variables.createVariable(name, col, type);
  if (scopes) v.scopes = scopes;
  else v.scopes = ['ALL_SCOPES'];
  if (value !== undefined) v.setValueForMode(col.defaultModeId, value);
  return v;
}
const bound = (paint) => paint?.boundVariables?.color?.id;

test('클릭 연결 색 — 맨 위 보이는 단색에, 숨긴 단색은 건너뛰고, 단색이 없으면 맨 위에 새 단색', async () => {
  const figma = installFigma();
  const v = mkVar(figma, 'color/brand', 'COLOR', null, hexToRgb('#3366ff'));
  const a = frame({ fills: [solid('#111111'), solid('#222222')] });
  const b = frame({ fills: [solid('#111111'), solid('#222222', { visible: false })] });
  const c = frame({ fills: [GRAD] });
  const d = frame({ fills: [] });
  const r = await applyVariableToNodes([a, b, c, d], v);
  assert.deepEqual(r, { applied: 4, skipped: 0, skipReasons: {}, changed: 4 }); // #222222 · #111111 → #3366ff 둘 + 새로 만든 단색 둘(늘 바뀜)
  assert.equal(bound(a.fills[1]), v.id);
  assert.equal(bound(a.fills[0]), undefined);
  assert.equal(bound(b.fills[0]), v.id, '숨긴 단색 아래의 보이는 단색');
  assert.equal(c.fills.length, 2);
  assert.equal(c.fills[0].type, 'GRADIENT_LINEAR', '그라디언트는 그대로');
  assert.equal(bound(c.fills[1]), v.id, '새 단색은 맨 위(배열 끝)');
  assert.equal(d.fills.length, 1);
  assert.equal(bound(d.fills[0]), v.id);
});

test('클릭 연결 색 — 글자 레이어는 글자 색, 구간마다 다르면 글자 전체를 단색 하나로 · 그룹은 건너뜀', async () => {
  const figma = installFigma();
  const v = mkVar(figma, 'color/text', 'COLOR', null, hexToRgb('#000000'));
  const t1 = text();
  const t2 = text('Mixed', { fills: figma.mixed });
  const g = node('GROUP', {});
  const r = await applyVariableToNodes([t1, t2, g], v);
  assert.equal(r.applied, 2);
  assert.deepEqual(r.skipReasons, { 'no-prop': 1 });
  assert.equal(bound(t1.fills[0]), v.id);
  assert.equal(Array.isArray(t2.fills), true);
  assert.equal(t2.fills.length, 1);
  assert.equal(bound(t2.fills[0]), v.id);
});

test('클릭 연결 색 — 채움 용도는 레이어 종류(글자 TEXT_FILL · 프레임 FRAME_FILL · 도형 SHAPE_FILL), 막히면 다음 속성(보이는 것만)', async () => {
  const figma = installFigma();
  const v = mkVar(figma, 'color/x', 'COLOR', ['FRAME_FILL', 'STROKE_COLOR'], hexToRgb('#ff0000'));
  const f = frame({ fills: [solid('#ffffff')] });
  const shapeNoStroke = rect({ fills: [solid('#ffffff')] });
  const shapeStroke = rect({ fills: [solid('#ffffff')], strokes: [solid('#cccccc')] });
  const t = text('Hi', { strokes: [] });
  const r = await applyVariableToNodes([f, shapeNoStroke, shapeStroke, t], v);
  assert.equal(r.applied, 2);
  assert.equal(r.skipped, 2);
  assert.deepEqual(r.skipReasons, { 'no-stroke': 2 }, '넘어간 선에는 새로 만들지 않는다');
  assert.equal(bound(f.fills[0]), v.id);
  assert.equal(bound(shapeNoStroke.fills[0]), undefined);
  assert.equal(shapeNoStroke.strokes.length, 0);
  assert.equal(bound(shapeStroke.strokes[0]), v.id);
  assert.equal(bound(shapeStroke.fills[0]), undefined);
  // ALL_FILLS는 셋 다
  const all = mkVar(figma, 'color/all', 'COLOR', ['ALL_FILLS'], hexToRgb('#00ff00'));
  const r2 = await applyVariableToNodes([rect({ fills: [solid('#fff000')] }), text(), frame({ fills: [solid('#fff000')] })], all);
  assert.equal(r2.applied, 3);
});

test('클릭 연결 — 빈 용도([])는 모든 레이어 no-scope, 그림자만 허용이면 그림자(없으면 no-shadow)', async () => {
  const figma = installFigma();
  const none = mkVar(figma, 'color/none', 'COLOR', [], hexToRgb('#ff0000'));
  const r = await applyVariableToNodes([frame({ fills: [solid('#ffffff')] }), text()], none);
  assert.deepEqual(r, { applied: 0, skipped: 2, skipReasons: { 'no-scope': 2 }, changed: 0 });
  const sh = mkVar(figma, 'color/shadow', 'COLOR', ['EFFECT_COLOR'], { r: 0, g: 0, b: 0, a: 0.3 });
  const withShadow = frame({ effects: [SHADOW] });
  const without = frame();
  const r2 = await applyVariableToNodes([withShadow, without], sh);
  assert.deepEqual(r2, { applied: 1, skipped: 1, skipReasons: { 'no-shadow': 1 }, changed: 1 }); // 그림자 투명도 0.25 → 0.3
  assert.equal(withShadow.effects[0].boundVariables.color.id, sh.id);
  // target도 용도 확인(no-scope)
  const r3 = await applyVariableToNodes([frame()], none, 'stroke');
  assert.deepEqual(r3.skipReasons, { 'no-scope': 1 });
});

test('클릭 연결 — 기존 연결을 바꾸고, Global 변수도 붙인다 · 숨긴 · 잠긴 선택 레이어도 한다', async () => {
  const figma = installFigma();
  const a = mkVar(figma, 'color/gray/100', 'COLOR', ['ALL_SCOPES'], hexToRgb('#eeeeee'), 'Global');
  const b = mkVar(figma, 'color/gray/900', 'COLOR', ['ALL_SCOPES'], hexToRgb('#111111'), 'Global');
  const f = frame({ visible: false, locked: true, fills: [figma.variables.setBoundVariableForPaint(solid('#eeeeee'), 'color', a)] });
  const r = await applyVariableToNodes([f], b);
  assert.equal(r.applied, 1);
  assert.equal(bound(f.fills[0]), b.id);
});

test('클릭 연결 target — 그 속성만: 선은 1px 안쪽 단색을 만들고, 그림자가 없으면 건너뜀(다른 속성으로 가지 않음)', async () => {
  const figma = installFigma();
  const v = mkVar(figma, 'color/border', 'COLOR', ['ALL_FILLS', 'STROKE_COLOR', 'EFFECT_COLOR'], hexToRgb('#cccccc'));
  const f = frame({ fills: [solid('#ffffff')], strokeWeight: 0 });
  const r = await applyVariableToNodes([f], v, 'stroke');
  assert.equal(r.applied, 1);
  assert.equal(f.strokes.length, 1);
  assert.equal(bound(f.strokes[0]), v.id);
  assert.equal(f.strokeWeight, 1);
  assert.equal(f.strokeAlign, 'INSIDE');
  assert.equal(bound(f.fills[0]), undefined, '채움은 그대로');
  const g = frame({ fills: [solid('#ffffff')] });
  const r2 = await applyVariableToNodes([g], v, 'shadow');
  assert.deepEqual(r2, { applied: 0, skipped: 1, skipReasons: { 'no-shadow': 1 }, changed: 0 });
  assert.equal(bound(g.fills[0]), undefined);
  // 글자 색 target은 글자 레이어만
  const r3 = await applyVariableToNodes([frame({ fills: [solid('#ffffff')] }), text()], v, 'text');
  assert.deepEqual(r3, { applied: 1, skipped: 1, skipReasons: { 'no-prop': 1 }, changed: 1 }); // 글자 색 #000000 → #cccccc
});

test('클릭 연결 간격 — 이름 끝 마디로 속성, 오토 레이아웃만 · 사용자 Component 이름(button/padding-x) · 용도로 판정(4)', async () => {
  const figma = installFigma();
  const al = () => frame({ layoutMode: 'HORIZONTAL' });
  const sp = mkVar(figma, 'spacing/16', 'FLOAT', ['GAP'], 16);
  const a = al();
  const none = frame();
  const grid = frame({ layoutMode: 'GRID' });
  const r = await applyVariableToNodes([a, none, grid], sp);
  assert.deepEqual(r, { applied: 1, skipped: 2, skipReasons: { 'not-autolayout': 2 }, changed: 1 }); // 간격 0 → 16
  assert.deepEqual(Object.keys(a.boundVariables), ['itemSpacing']);

  const px = mkVar(figma, 'button/padding-x', 'FLOAT', ['GAP'], 12, 'Component');
  const b = al();
  await applyVariableToNodes([b], px);
  assert.deepEqual(Object.keys(b.boundVariables).sort(), ['paddingLeft', 'paddingRight']);

  const pad = mkVar(figma, 'card/padding', 'FLOAT', ['ALL_SCOPES'], 8);
  const c = al();
  await applyVariableToNodes([c], pad);
  assert.deepEqual(Object.keys(c.boundVariables).sort(), ['paddingBottom', 'paddingLeft', 'paddingRight', 'paddingTop']);

  const rowGap = mkVar(figma, 'grid/row-gap', 'FLOAT', ['GAP'], 4);
  const wrap = frame({ layoutMode: 'HORIZONTAL', layoutWrap: 'WRAP' });
  const nowrap = al();
  await applyVariableToNodes([wrap, nowrap], rowGap);
  assert.deepEqual(Object.keys(wrap.boundVariables), ['counterAxisSpacing']);
  assert.deepEqual(Object.keys(nowrap.boundVariables), ['itemSpacing']);

  // 이름으로 못 정하면 용도(판정 4) — GAP 하나면 간격
  const byScope = mkVar(figma, 'misc/foo', 'FLOAT', ['GAP'], 4);
  const d = al();
  await applyVariableToNodes([d], byScope);
  assert.deepEqual(Object.keys(d.boundVariables), ['itemSpacing']);

  // target padding-top
  const e = al();
  await applyVariableToNodes([e], sp, 'padding-top');
  assert.deepEqual(Object.keys(e.boundVariables), ['paddingTop']);
  // 용도가 GAP을 막으면 no-scope
  const off = mkVar(figma, 'spacing/x', 'FLOAT', ['CORNER_RADIUS'], 4);
  const r2 = await applyVariableToNodes([al()], off);
  assert.deepEqual(r2.skipReasons, { 'no-scope': 1 });
});

test('클릭 연결 반경 · 크기 · 선 두께 · 투명도', async () => {
  const figma = installFigma();
  const rad = mkVar(figma, 'radius/8', 'FLOAT', ['CORNER_RADIUS'], 8);
  const f = frame();
  const el = ellipse();
  const r = await applyVariableToNodes([f, el, text()], rad);
  assert.deepEqual(r, { applied: 1, skipped: 2, skipReasons: { 'no-prop': 2 }, changed: 1 }); // 반경 0 → 8
  assert.deepEqual(Object.keys(f.boundVariables).sort(), ['bottomLeftRadius', 'bottomRightRadius', 'topLeftRadius', 'topRightRadius']);
  const tl = mkVar(figma, 'card/radius-top-left', 'FLOAT', ['CORNER_RADIUS'], 8);
  const f2 = frame();
  await applyVariableToNodes([f2], tl);
  assert.deepEqual(Object.keys(f2.boundVariables), ['topLeftRadius']);
  const f3 = frame();
  await applyVariableToNodes([f3], rad, 'radius-br');
  assert.deepEqual(Object.keys(f3.boundVariables), ['bottomRightRadius']);

  const size = mkVar(figma, 'size/24', 'FLOAT', ['WIDTH_HEIGHT'], 24);
  const hug = frame({ layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'FILL' });
  const g = node('GROUP', { width: 10, height: 10 });
  const r2 = await applyVariableToNodes([hug, g, text()], size);
  assert.deepEqual(r2, { applied: 1, skipped: 2, skipReasons: { 'no-prop': 2 }, changed: 1 }); // 크기 10 → 24
  assert.equal(hug.layoutSizingHorizontal, 'FIXED');
  assert.equal(hug.layoutSizingVertical, 'FIXED');
  assert.deepEqual(Object.keys(hug.boundVariables).sort(), ['height', 'width']);
  const w = mkVar(figma, 'icon/width', 'FLOAT', ['WIDTH_HEIGHT'], 24);
  const fw = frame({ layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'HUG' });
  await applyVariableToNodes([fw], w);
  assert.deepEqual(Object.keys(fw.boundVariables), ['width']);
  assert.equal(fw.layoutSizingVertical, 'HUG', '안 붙인 축은 그대로');

  const sw = mkVar(figma, 'stroke-width/1', 'FLOAT', ['STROKE_FLOAT'], 1);
  const stroked = frame({ strokes: [solid('#000000')], strokeWeight: 1 });
  const bare = frame();
  const r3 = await applyVariableToNodes([stroked, bare], sw);
  assert.deepEqual(r3, { applied: 1, skipped: 1, skipReasons: { 'no-stroke': 1 }, changed: 0 }); // 선 두께 1 → 1(같은 값)
  assert.deepEqual(Object.keys(stroked.boundVariables), ['strokeWeight']);
  const top = mkVar(figma, 'divider/stroke-width-top', 'FLOAT', ['STROKE_FLOAT'], 1);
  const s2 = frame({ strokes: [solid('#000000')], strokeWeight: 1 });
  await applyVariableToNodes([s2], top);
  assert.deepEqual(Object.keys(s2.boundVariables), ['strokeTopWeight']);

  const op = mkVar(figma, 'opacity/50', 'FLOAT', ['OPACITY'], 0.5);
  const o = rect();
  await applyVariableToNodes([o], op);
  assert.deepEqual(Object.keys(o.boundVariables), ['opacity']);
});

test('클릭 연결 글자 — 그 글자 속성, 모든 구간 글꼴을 먼저 불러옴 · 빈 글자 · 글꼴에 같은 스타일이 없으면 건너뜀', async () => {
  const figma = installFigma();
  const loaded = [];
  figma.loadFontAsync = async (f) => {
    if (f.family === 'Nope') throw new Error('no font');
    loaded.push(`${f.family}/${f.style}`);
  };
  const fs = mkVar(figma, 'font-size/14', 'FLOAT', ['FONT_SIZE'], 14);
  const t = text();
  const r = await applyVariableToNodes([t, text(''), frame()], fs);
  assert.deepEqual(r, { applied: 1, skipped: 2, skipReasons: { 'empty-text': 1, 'no-prop': 1 }, changed: 1 }); // 글자 크기 13 → 14
  assert.deepEqual(t.ranges, [{ start: 0, end: 2, field: 'fontSize', id: fs.id }]);
  assert.deepEqual(loaded, ['Inter/Bold', 'Inter/Regular']);

  const lh = mkVar(figma, 'body/line-height', 'FLOAT', ['LINE_HEIGHT'], 20, 'Component');
  const t2 = text();
  await applyVariableToNodes([t2], lh);
  assert.equal(t2.ranges[0].field, 'lineHeight');

  const famOk = mkVar(figma, 'font-family/body', 'STRING', ['FONT_FAMILY'], 'Pretendard');
  const famBad = mkVar(figma, 'font-family/nope', 'STRING', ['FONT_FAMILY'], 'Nope');
  const t3 = text();
  const t4 = text();
  const r3 = await applyVariableToNodes([t3], famOk);
  const r4 = await applyVariableToNodes([t4], famBad);
  assert.equal(r3.applied, 1);
  assert.ok(loaded.includes('Pretendard/Bold') && loaded.includes('Pretendard/Regular'));
  assert.deepEqual(r4, { applied: 0, skipped: 1, skipReasons: { font: 1 }, changed: 0 });
  assert.deepEqual(t4.ranges, []);
});

test('클릭 연결 — 종류를 못 정한 변수(참거짓 · 이름 · 용도로도 모름)는 붙이지 않는다(other-kind)', async () => {
  const figma = installFigma();
  const b = mkVar(figma, 'flag/on', 'BOOLEAN', ['ALL_SCOPES'], true);
  const n = mkVar(figma, 'misc/value', 'FLOAT', ['ALL_SCOPES'], 3);
  const f = frame({ layoutMode: 'HORIZONTAL' });
  assert.deepEqual(await applyVariableToNodes([f, rect()], b), { applied: 0, skipped: 2, skipReasons: { 'other-kind': 2 }, changed: 0 });
  assert.deepEqual(await applyVariableToNodes([f], n), { applied: 0, skipped: 1, skipReasons: { 'other-kind': 1 }, changed: 0 });
  assert.deepEqual(f.boundVariables, {});
  // 판정 3: 끝 마디로 — 사용자 Component 이름 `button/radius`
  const cr = mkVar(figma, 'button/radius', 'FLOAT', ['ALL_SCOPES'], 6, 'Component');
  const g = frame();
  assert.equal((await applyVariableToNodes([g], cr)).applied, 1);
  assert.ok(g.boundVariables.topLeftRadius);
});

/* ---------- 지정 결과 문장 — changed(IA v4 §4.7 "지정 결과 문장 — S-4" · B.58) ---------- */
test('S-4 changed — 같은 값 변수는 0(색 · 숫자 · 별칭 · 같은 값의 다른 변수로 바꿈 · 투명도까지 같음)', async () => {
  const figma = installFigma();
  const white = mkVar(figma, 'color/gray/0', 'COLOR', null, hexToRgb('#ffffff'), 'Global');
  const a = frame({ fills: [solid('#ffffff')] });
  const b = frame({ fills: [solid('#FFFFFF', { opacity: 1 })] });
  assert.deepEqual(await applyVariableToNodes([a, b], white), { applied: 2, skipped: 0, skipReasons: {}, changed: 0 });
  assert.equal(bound(a.fills[0]), white.id, '같은 값이어도 붙인다(지정)');
  // 별칭 변수 — 풀린 값으로 견준다
  const role = mkVar(figma, 'color/background/default', 'COLOR', null, { type: 'VARIABLE_ALIAS', id: white.id }, 'Semantic');
  assert.equal((await applyVariableToNodes([frame({ fills: [solid('#ffffff')] })], role)).changed, 0);
  // 이미 다른 변수가 붙어 있었어도 값만 본다 — 같은 값의 다른 변수로 바꾼 것은 바뀜이 아니다
  const white2 = mkVar(figma, 'color/white', 'COLOR', null, hexToRgb('#ffffff'));
  const c = frame({ fills: [figma.variables.setBoundVariableForPaint(solid('#ffffff'), 'color', white)] });
  const rc = await applyVariableToNodes([c], white2);
  assert.equal(bound(c.fills[0]), white2.id);
  assert.equal(rc.changed, 0);
  // 투명도(소수 둘째 자리)까지 같아야 같은 값
  const dim = mkVar(figma, 'color/dim', 'COLOR', null, { r: 0, g: 0, b: 0, a: 0.5 });
  assert.equal((await applyVariableToNodes([frame({ fills: [solid('#000000', { opacity: 0.5 })] })], dim)).changed, 0);
  assert.equal((await applyVariableToNodes([frame({ fills: [solid('#000000', { opacity: 0.504 })] })], dim)).changed, 0, '소수 둘째 자리로 반올림');
  assert.equal((await applyVariableToNodes([frame({ fills: [solid('#000000')] })], dim)).changed, 1, '색은 같고 투명도만 다름');
  // 숫자 — 소수 둘째 자리로 반올림해 같으면 같은 값
  const sp = mkVar(figma, 'spacing/8', 'FLOAT', ['GAP'], 8);
  assert.equal((await applyVariableToNodes([frame({ layoutMode: 'HORIZONTAL', itemSpacing: 8 }), frame({ layoutMode: 'VERTICAL', itemSpacing: 8.004 })], sp)).changed, 0);
  // 그림자 색(a 포함)
  const sh = mkVar(figma, 'color/shadow', 'COLOR', ['EFFECT_COLOR'], { r: 0, g: 0, b: 0, a: 0.25 });
  assert.equal((await applyVariableToNodes([frame({ effects: [SHADOW] })], sh)).changed, 0);
});

test('S-4 changed — 다른 색은 바뀐 레이어 수(applied 가운데) · 건너뜀과 함께 · 자리가 아닌 레이어로 센다', async () => {
  const figma = installFigma();
  const v = mkVar(figma, 'surface/strong', 'COLOR', null, hexToRgb('#111111'));
  const same = frame({ fills: [solid('#111111')] });
  const diff1 = frame({ fills: [solid('#ffffff')] });
  const diff2 = text('Hi', { fills: [solid('#222222')] });
  const g = node('GROUP', {});
  const r = await applyVariableToNodes([same, diff1, diff2, g], v);
  assert.deepEqual(r, { applied: 3, skipped: 1, skipReasons: { 'no-prop': 1 }, changed: 2 });
  // 숨긴 단색은 붙일 자리가 아니다 — 그 아래 보이는 단색의 값과 견준다
  const hid = frame({ fills: [solid('#111111'), solid('#ff0000', { visible: false })] });
  assert.equal((await applyVariableToNodes([hid], v)).changed, 0);
  // 넘어간 선 색(채움 용도가 막힘) — 선의 전 값과 견준다
  const st = mkVar(figma, 'border/default', 'COLOR', ['STROKE_COLOR'], hexToRgb('#cccccc'));
  const s1 = rect({ fills: [solid('#ffffff')], strokes: [solid('#cccccc')] });
  const s2 = rect({ fills: [solid('#cccccc')], strokes: [solid('#000000')] });
  assert.deepEqual(await applyVariableToNodes([s1, s2], st), { applied: 2, skipped: 0, skipReasons: {}, changed: 1 });
});

test('S-4 changed — 여러 필드를 붙이는 속성은 하나라도 다르면 바뀜(여백 4방향 · 모서리 4곳 · 가로 세로) · 레이어 하나로 센다', async () => {
  const figma = installFigma();
  const pad = mkVar(figma, 'card/padding', 'FLOAT', ['GAP'], 8);
  const all8 = frame({ layoutMode: 'HORIZONTAL', paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 });
  const one = frame({ layoutMode: 'HORIZONTAL', paddingTop: 8, paddingRight: 8, paddingBottom: 12, paddingLeft: 8 });
  const four = frame({ layoutMode: 'VERTICAL', paddingTop: 1, paddingRight: 2, paddingBottom: 3, paddingLeft: 4 });
  assert.deepEqual(await applyVariableToNodes([all8, one, four], pad), { applied: 3, skipped: 0, skipReasons: {}, changed: 2 });
  assert.equal(one.paddingBottom, 8, '목이 붙인 필드에 변수 값을 써 넣는다');
  const rad = mkVar(figma, 'radius/md', 'FLOAT', ['CORNER_RADIUS'], 8);
  const r8 = frame({ topLeftRadius: 8, topRightRadius: 8, bottomLeftRadius: 8, bottomRightRadius: 8 });
  const rMix = frame({ topLeftRadius: 8, topRightRadius: 8, bottomLeftRadius: 8, bottomRightRadius: 0 });
  assert.equal((await applyVariableToNodes([r8, rMix], rad)).changed, 1);
  const size = mkVar(figma, 'size/24', 'FLOAT', ['WIDTH_HEIGHT'], 24);
  assert.equal((await applyVariableToNodes([frame({ width: 24, height: 24 }), frame({ width: 24, height: 20 })], size)).changed, 1);
  // 값은 같고 동작만 바뀌는 경우는 말하지 않는다 — HUG / FILL → FIXED
  const hug = frame({ width: 24, height: 24, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'FILL' });
  const rh = await applyVariableToNodes([hug], size);
  assert.equal(hug.layoutSizingHorizontal, 'FIXED');
  assert.equal(rh.changed, 0);
});

test('S-4 changed — 늘 바뀜: 단색이 없어 새로 만든 채움 · 선 색(값이 새 단색과 같아도) · 글자 구간마다 다른 채움', async () => {
  const figma = installFigma();
  const black = mkVar(figma, 'color/black', 'COLOR', null, hexToRgb('#000000'));
  const empty = frame({ fills: [] });
  const grad = frame({ fills: [GRAD] });
  const hiddenOnly = frame({ fills: [solid('#000000', { visible: false })] });
  const mixed = text('Mixed', { fills: figma.mixed });
  assert.deepEqual(await applyVariableToNodes([empty, grad, hiddenOnly, mixed], black), { applied: 4, skipped: 0, skipReasons: {}, changed: 4 });
  // "다른 곳에 연결"의 선 색 — 보이는 단색 선이 없으면 새로 만든다(늘 바뀜), 있으면 값으로
  const noStroke = frame({ fills: [solid('#ffffff')] });
  const gradStroke = frame({ strokes: [GRAD], strokeWeight: 2 });
  const sameStroke = frame({ strokes: [solid('#000000')], strokeWeight: 1 });
  assert.deepEqual(await applyVariableToNodes([noStroke, gradStroke, sameStroke], black, 'stroke'), { applied: 3, skipped: 0, skipReasons: {}, changed: 2 });
});

test('S-4 changed — 값을 못 푼 변수는 0(모르면 말하지 않는다 — 새로 만든 단색도) · 전 값을 못 읽은 자리도 0', async () => {
  const figma = installFigma();
  const noValue = mkVar(figma, 'color/empty', 'COLOR', null, undefined);
  const r = await applyVariableToNodes([frame({ fills: [solid('#ffffff')] }), frame({ fills: [] })], noValue);
  assert.deepEqual(r, { applied: 2, skipped: 0, skipReasons: {}, changed: 0 });
  // 사라진 변수를 가리키는 별칭
  const dangling = mkVar(figma, 'color/dangling', 'COLOR', null, { type: 'VARIABLE_ALIAS', id: 'var:gone' });
  assert.equal((await applyVariableToNodes([frame({ fills: [solid('#ffffff')] })], dangling)).changed, 0);
  // 글자 숫자 속성 — 값을 못 푼 변수
  const fsNone = mkVar(figma, 'font-size/none', 'FLOAT', ['FONT_SIZE'], undefined);
  assert.deepEqual(await applyVariableToNodes([text()], fsNone), { applied: 1, skipped: 0, skipReasons: {}, changed: 0 });
  // 전 값을 읽지 못한 자리 — 줄 높이 필드가 없는 목
  const lh = mkVar(figma, 'body/line-height', 'FLOAT', ['LINE_HEIGHT'], 20, 'Component');
  assert.equal((await applyVariableToNodes([text()], lh)).changed, 0);
  // 숫자 필드 — 붙인 뒤 다시 읽지 못하면 변수 값으로 견주고, 그것도 없으면 세지 않는다
  const keep = { setBoundVariable(field, v) { this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; delete this[field]; } };
  const op = mkVar(figma, 'opacity/50', 'FLOAT', ['OPACITY'], 0.5);
  assert.equal((await applyVariableToNodes([rect({ opacity: 1, ...keep })], op)).changed, 1, '다시 읽지 못함 → 변수 값 0.5와 견줌');
  assert.equal((await applyVariableToNodes([rect({ opacity: 0.5, ...keep })], op)).changed, 0);
  const opNone = mkVar(figma, 'opacity/none', 'FLOAT', ['OPACITY'], undefined);
  assert.equal((await applyVariableToNodes([rect({ opacity: 1, ...keep })], opNone)).changed, 0);
});

test('B.99 C1 클릭 연결 — 용도 제한 없는 꼬리 이름은 4b 종류의 속성(card/padding-bottom-xl → 아래 여백) · 용도 []는 no-scope', async () => {
  const figma = installFigma();
  const al = (extra) => frame({ layoutMode: 'HORIZONTAL', ...extra });
  const pb = mkVar(figma, 'card/padding-bottom-xl', 'FLOAT', null, 24);
  const n = al({ paddingBottom: 8 });
  const r = await applyVariableToNodes([n], pb);
  assert.equal(r.applied, 1);
  assert.equal(n.boundVariables?.paddingBottom?.id, pb.id, '아래 여백에 붙음(지금은 기타라 막힘)');
  const sz = mkVar(figma, 'icon/size-sm', 'FLOAT', [], 16);
  assert.deepEqual((await applyVariableToNodes([frame()], sz)).skipReasons, { 'no-scope': 1 }, '용도 [] — 종류는 크기, 클릭은 no-scope');
});

test('S-4 changed — target("다른 곳에 연결") 길도 같은 판정', async () => {
  const figma = installFigma();
  const sp = mkVar(figma, 'spacing/8', 'FLOAT', ['GAP'], 8);
  const al = (extra) => frame({ layoutMode: 'HORIZONTAL', ...extra });
  assert.deepEqual(await applyVariableToNodes([al({ paddingTop: 8 }), al({ paddingTop: 4 }), frame()], sp, 'padding-top'), { applied: 2, skipped: 1, skipReasons: { 'not-autolayout': 1 }, changed: 1 });
  assert.equal((await applyVariableToNodes([al({ paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 9 })], sp, 'padding')).changed, 1);
  assert.equal((await applyVariableToNodes([al({ itemSpacing: 8 })], sp, 'gap')).changed, 0);
  const rad = mkVar(figma, 'radius/md', 'FLOAT', ['CORNER_RADIUS'], 8);
  assert.equal((await applyVariableToNodes([frame({ bottomRightRadius: 8 }), frame({ bottomRightRadius: 2 })], rad, 'radius-br')).changed, 1);
  const c = mkVar(figma, 'color/x', 'COLOR', null, { r: 0, g: 0, b: 0, a: 0.25 });
  assert.equal((await applyVariableToNodes([frame({ effects: [SHADOW] })], c, 'shadow')).changed, 0);
  assert.equal((await applyVariableToNodes([frame({ effects: [{ ...SHADOW, color: { r: 1, g: 0, b: 0, a: 0.25 } }] })], c, 'shadow')).changed, 1);
  assert.equal((await applyVariableToNodes([frame({ fills: [solid('#000000', { opacity: 0.25 })] })], c, 'fill')).changed, 0);
  assert.equal((await applyVariableToNodes([text('Hi', { fills: [solid('#000000')] })], c, 'text')).changed, 1);
});

test('S-4 changed — 선 두께 mixed는 늘 바뀜 · 투명도는 붙인 뒤 다시 읽은 값으로 견준다(단위 해석은 Figma)', async () => {
  const figma = installFigma();
  const sw = mkVar(figma, 'stroke-width/1', 'FLOAT', ['STROKE_FLOAT'], 1);
  const mixedW = frame({ strokes: [solid('#000000')], strokeWeight: figma.mixed });
  const same = frame({ strokes: [solid('#000000')], strokeWeight: 1 });
  const diff = frame({ strokes: [solid('#000000')], strokeWeight: 2 });
  assert.deepEqual(await applyVariableToNodes([mixedW, same, diff], sw), { applied: 3, skipped: 0, skipReasons: {}, changed: 2 });
  // 변 하나 — 그 변의 값으로
  const top = mkVar(figma, 'divider/stroke-width-top', 'FLOAT', ['STROKE_FLOAT'], 1);
  assert.equal((await applyVariableToNodes([frame({ strokes: [solid('#000000')], strokeWeight: figma.mixed, strokeTopWeight: 1 })], top)).changed, 0);
  assert.equal((await applyVariableToNodes([frame({ strokes: [solid('#000000')], strokeWeight: figma.mixed, strokeTopWeight: 3 })], top)).changed, 1);
  // 투명도 — 변수 값 50을 피그마가 0.5로 풀어 쓴다고 본 목: 변수 값(50)이 아니라 다시 읽은 필드 값(0.5)과 견준다
  const pct = { setBoundVariable(field, v) { this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; this[field] = varValueOf(v) / 100; } };
  const op = mkVar(figma, 'opacity/50', 'FLOAT', ['OPACITY'], 50);
  const half = rect({ opacity: 0.5, ...pct });
  const full = rect({ opacity: 1, ...pct });
  assert.deepEqual(await applyVariableToNodes([half, full], op), { applied: 2, skipped: 0, skipReasons: {}, changed: 1 });
  assert.equal(full.opacity, 0.5);
});

test('S-4 changed — 글자: 줄 높이 · 자간은 px일 때만 값으로(AUTO · %는 늘 바뀜) · 구간마다 다르면 늘 바뀜 · 글꼴 이름은 글자 그대로', async () => {
  const figma = installFigma();
  figma.loadFontAsync = async () => {};
  const lh = mkVar(figma, 'body/line-height', 'FLOAT', ['LINE_HEIGHT'], 20, 'Component');
  const px20 = text('Hi', { lineHeight: { unit: 'PIXELS', value: 20 } });
  const px24 = text('Hi', { lineHeight: { unit: 'PIXELS', value: 24 } });
  const auto = text('Hi', { lineHeight: { unit: 'AUTO' } });
  const pct = text('Hi', { lineHeight: { unit: 'PERCENT', value: 20 } });
  const mixedLh = text('Hi', { lineHeight: figma.mixed });
  assert.deepEqual(await applyVariableToNodes([px20, px24, auto, pct, mixedLh], lh), { applied: 5, skipped: 0, skipReasons: {}, changed: 4 });
  const ls = mkVar(figma, 'body/letter-spacing', 'FLOAT', ['LETTER_SPACING'], 0, 'Component');
  const ls0 = text('Hi', { letterSpacing: { unit: 'PIXELS', value: 0 } });
  const lsPct = text('Hi', { letterSpacing: { unit: 'PERCENT', value: 0 } });
  assert.deepEqual(await applyVariableToNodes([ls0, lsPct], ls), { applied: 2, skipped: 0, skipReasons: {}, changed: 1 });
  const fs = mkVar(figma, 'font-size/13', 'FLOAT', ['FONT_SIZE'], 13);
  assert.equal((await applyVariableToNodes([text(), text('Hi', { fontSize: 16 }), text('Hi', { fontSize: figma.mixed })], fs)).changed, 2);
  const fam = mkVar(figma, 'font-family/body', 'STRING', ['FONT_FAMILY'], 'Inter');
  const other = text('Hi', { fontName: { family: 'Pretendard', style: 'Bold' } });
  const mixedFont = text('Hi', { fontName: figma.mixed });
  assert.deepEqual(await applyVariableToNodes([text(), other, mixedFont], fam), { applied: 3, skipped: 0, skipReasons: {}, changed: 2 });
});

test('S-4 changed — 값은 같고 동작만 바뀌는 간격(공간 분배)은 말하지 않는다 · 전 값을 읽다 실패해도 붙인 것은 그대로', async () => {
  const figma = installFigma();
  const sp = mkVar(figma, 'spacing/8', 'FLOAT', ['GAP'], 8);
  const between = frame({ layoutMode: 'HORIZONTAL', primaryAxisAlignItems: 'SPACE_BETWEEN', itemSpacing: 8 });
  assert.equal((await applyVariableToNodes([between], sp)).changed, 0);
  // 전 값을 읽을 때(첫 읽기) 던지는 레이어 — 전 값은 모름(세지 않음), 연결은 된다
  const v = mkVar(figma, 'color/brand', 'COLOR', null, hexToRgb('#3366ff'));
  let reads = 0;
  let store = [solid('#ffffff')];
  const flaky = frame();
  Object.defineProperty(flaky, 'fills', { get() { if (reads++ === 0) throw new Error('read'); return store; }, set(x) { store = x; }, enumerable: true });
  const r = await applyVariableToNodes([flaky], v);
  assert.deepEqual(r, { applied: 1, skipped: 0, skipReasons: {}, changed: 0 });
  assert.equal(bound(store[0]), v.id);
});

test('새 변수 — 로컬 컬렉션 없으면 사용자 컬렉션 Variables(플러그인 표시 없음) · 값은 기본 모드 · 용도 · dsl.manual', async () => {
  const figma = installFigma();
  const { variable, newCollection } = await createManualVariable({ name: 'spacing/4', varType: 'FLOAT', values: { '*': { kind: 'number', value: 4 } }, scopes: ['GAP'] });
  assert.equal(newCollection, true);
  const col = figma._state.collections.find((c) => c.id === variable.variableCollectionId);
  assert.equal(col.name, 'Variables');
  assert.equal(col.getPluginData('dsl.owned'), '');
  assert.equal(variable.valuesByMode[col.defaultModeId], 4);
  assert.deepEqual(variable.scopes, ['GAP']);
  assert.equal(variable.getPluginData('dsl.manual'), '1');
  assert.equal(isManualVar(variable), true);

  // 모드 둘 — 비운 모드는 기본 모드 값, 별칭도
  const two = figma.variables.createVariableCollection('Theme');
  const dark = two.addMode('Dark');
  const { variable: c } = await createManualVariable({
    collectionId: two.id, name: 'color/bg', varType: 'COLOR',
    values: { [two.defaultModeId]: { kind: 'color', hex: '#ffffff', alpha: 1 } },
  });
  assert.deepEqual(c.valuesByMode[dark], c.valuesByMode[two.defaultModeId]);
  assert.deepEqual(c.scopes, [], '용도를 안 주면 건드리지 않는다');
  const { variable: al } = await createManualVariable({
    collectionId: two.id, name: 'color/fg', varType: 'COLOR',
    values: { [two.defaultModeId]: { kind: 'alias', targetId: c.id }, [dark]: { kind: 'color', hex: '#000000', alpha: 0.5 } },
  });
  assert.deepEqual(al.valuesByMode[two.defaultModeId], { type: 'VARIABLE_ALIAS', id: c.id });
  assert.equal(al.valuesByMode[dark].a, 0.5);

  // 이름 거절 — VarNameError, 새로 만든 Variables는 걷는다
  const before = figma._state.collections.length;
  const orig = figma.variables.createVariable;
  figma.variables.createVariable = () => { throw new Error('invalid name'); };
  await assert.rejects(createManualVariable({ name: 'bad.', varType: 'FLOAT', values: { '*': { kind: 'number', value: 1 } } }), (e) => e instanceof VarNameError && /invalid name/.test(e.message));
  figma.variables.createVariable = orig;
  assert.equal(figma._state.collections.length, before);
  // 없는 컬렉션
  await assert.rejects(createManualVariable({ collectionId: 'col:gone', name: 'x', varType: 'FLOAT', values: { '*': { kind: 'number', value: 1 } } }), VarGoneError);
});

test('복제 — 같은 컬렉션 · 이름 -copy/-copy-2 · 값(별칭) · 용도 · 설명 · 게시 숨김 · 코드 문법 복사, autoRole 대신 dsl.manual', async () => {
  const figma = installFigma();
  const col = figma.variables.createVariableCollection('Semantic');
  const dark = col.addMode('Dark');
  const g = mkVar(figma, 'color/gray/0', 'COLOR', ['ALL_FILLS'], hexToRgb('#ffffff'), 'Global');
  const src = figma.variables.createVariable('color/background/default', col, 'COLOR');
  src.setValueForMode(col.defaultModeId, { type: 'VARIABLE_ALIAS', id: g.id });
  src.setValueForMode(dark, { r: 0, g: 0, b: 0, a: 1 });
  src.scopes = ['FRAME_FILL'];
  src.description = '배경';
  src.hiddenFromPublishing = true;
  src.setVariableCodeSyntax('WEB', 'var(--bg)');
  src.setPluginData('dsl.autoRole', '1');
  figma.variables.createVariable('Color/background/default-copy', col, 'COLOR'); // 대소문자가 다르면 겹치지 않는다

  const a = await duplicateVariable(src.id);
  assert.equal(a.name, 'color/background/default-copy');
  assert.equal(a.variableCollectionId, col.id);
  assert.deepEqual(a.valuesByMode[col.defaultModeId], { type: 'VARIABLE_ALIAS', id: g.id });
  assert.deepEqual(a.valuesByMode[dark], { r: 0, g: 0, b: 0, a: 1 });
  assert.deepEqual(a.scopes, ['FRAME_FILL']);
  assert.notEqual(a.scopes, src.scopes, '배열은 새로');
  assert.equal(a.description, '배경');
  assert.equal(a.hiddenFromPublishing, true);
  assert.deepEqual(a.codeSyntax, { WEB: 'var(--bg)' });
  assert.equal(a.getPluginData('dsl.autoRole'), '');
  assert.equal(a.getPluginData('dsl.manual'), '1');
  const b = await duplicateVariable(src.id);
  assert.equal(b.name, 'color/background/default-copy-2');
  await assert.rejects(duplicateVariable('var:gone'), VarGoneError);
});

test('삭제 — 변수를 지우고, 다시 지우면 VarGoneError', async () => {
  const figma = installFigma();
  const v = mkVar(figma, 'spacing/8', 'FLOAT', ['GAP'], 8);
  assert.equal(await deleteVariable(v.id), 'spacing/8');
  assert.equal(figma._state.variables.includes(v), false);
  await assert.rejects(deleteVariable(v.id), VarGoneError);
});

test('직접 만든 변수 지키기 — createTokens(쓰임 없는 토큰): 같은 값이면 그 변수를 Global로 재사용, 다르면 건너뜀(skippedManual) · 값은 그대로', async () => {
  const figma = installFigma();
  const gcol = figma.variables.createVariableCollection('Global');
  const same = figma.variables.createVariable('color/ff0000', gcol, 'COLOR');
  same.setValueForMode(gcol.defaultModeId, { r: 1, g: 0, b: 0, a: 1 });
  same.setPluginData('dsl.manual', '1');
  same.scopes = ['STROKE_COLOR'];
  const diff = figma.variables.createVariable('color/00ff00', gcol, 'COLOR');
  diff.setValueForMode(gcol.defaultModeId, { r: 0, g: 0, b: 1, a: 1 });
  diff.setPluginData('dsl.manual', '1');
  const toks = [colorTok('#ff0000'), colorTok('#00ff00'), colorTok('#0000ff')].map(({ uses, ...t }) => t); // 쓰임 없음(팔레트 · 글자 경로) — 지금 규칙
  const pv = await previewCreateTokens(toks, 16);
  assert.equal(pv.skippedManual, 1);
  assert.equal(pv.created, 1);
  const s = await createTokens(toks, 16);
  assert.equal(s.skippedManual, 1);
  assert.deepEqual([...s.skippedManualNames], ['color/00ff00']);
  assert.equal(s.created, 1);
  assert.equal(s.globalOf.get('color/ff0000'), same.id);
  assert.equal(s.globalOf.has('color/00ff00'), false);
  assert.deepEqual(same.scopes, ['STROKE_COLOR'], '용도 · 값을 덮어쓰지 않는다');
  assert.equal(same.hiddenFromPublishing, false);
  assert.deepEqual(diff.valuesByMode[gcol.defaultModeId], { r: 0, g: 0, b: 1, a: 1 });
  assert.equal(figma._state.variables.filter((v) => v.name === 'color/00ff00').length, 1, '다른 이름으로 새로 만들지 않는다');
});

test('직접 만든 변수 지키기 — createTokens(쓰임 있는 토큰, 12.11): 같은 값이면 재사용 · 다르면 건너뛰지 않고 다음 이름 · 값은 그대로', async () => {
  const figma = installFigma();
  const gcol = figma.variables.createVariableCollection('Global');
  const same = figma.variables.createVariable('color/ff0000', gcol, 'COLOR');
  same.setValueForMode(gcol.defaultModeId, { r: 1, g: 0, b: 0, a: 1 });
  same.setPluginData('dsl.manual', '1');
  const diff = figma.variables.createVariable('color/00ff00', gcol, 'COLOR');
  diff.setValueForMode(gcol.defaultModeId, { r: 0, g: 0, b: 1, a: 1 });
  diff.setPluginData('dsl.manual', '1');
  const toks = [colorTok('#ff0000'), colorTok('#00ff00'), colorTok('#0000ff')];
  const pv = await previewCreateTokens(toks, 16);
  assert.equal(pv.skippedManual, 0);
  assert.equal(pv.tokenStates.get('color/00ff00').varName, 'color/00ff00-2');
  const s = await createTokens(toks, 16);
  assert.equal(s.skippedManual, 0);
  assert.equal(s.globalOf.get('color/ff0000'), same.id);
  assert.equal(s.finalName.get('color/00ff00'), 'color/00ff00-2');
  assert.equal(rgbToHex(findVar(figma, 'Global', 'color/00ff00-2').valuesByMode[gcol.defaultModeId]), '#00ff00');
  assert.deepEqual(diff.valuesByMode[gcol.defaultModeId], { r: 0, g: 0, b: 1, a: 1 }, '직접 만든 변수 값은 그대로');
  // 쓰임 역할은 최종 이름의 Global을 가리킨다
  await createUsageRoles(toks, false, s.globalOf, undefined, s.finalName);
  const sem = figma._state.variables.filter((v) => figma._state.collections.find((c) => c.id === v.variableCollectionId)?.name === 'Semantic');
  const targets = sem.map((v) => Object.values(v.valuesByMode)[0].id);
  assert.ok(targets.includes(same.id));
  assert.ok(targets.includes(findVar(figma, 'Global', 'color/00ff00-2').id));
  // S-2(ia-v4 §2.9 S2-P8 ① · SC-D38)로 기대가 바뀜: 재사용은 이름이 아니라 값으로 — 값이 #0000ff인 직접 만든 변수 `color/00ff00`은
  // #0000ff 토큰이 다시 쓴다(전에는 `color/0000ff`를 새로 만들어 diff를 가리키는 역할이 없었다). #00ff00 토큰은 여전히 다음 이름이다.
  assert.equal(s.globalOf.get('color/0000ff'), diff.id);
  assert.equal(findVar(figma, 'Global', 'color/0000ff'), undefined);
  assert.equal(s.globalOf.get('color/00ff00'), findVar(figma, 'Global', 'color/00ff00-2').id);
});

test('직접 만든 변수 지키기 — prunePaletteColors는 지우지 않고, createSemanticAliases는 덮어쓰지 않고 건너뜀으로 센다', async () => {
  const figma = installFigma();
  await createTokens([
    { name: 'color/blue/500', category: 'color', sources: ['fill'], value: '#3366ff' },
    { name: 'color/blue/600', category: 'color', sources: ['fill'], value: '#2255ee' },
  ], 16);
  const gcol = figma._state.collections.find((c) => c.name === 'Global');
  const manual = figma.variables.createVariable('color/blue/700', gcol, 'COLOR');
  manual.setValueForMode(gcol.defaultModeId, hexToRgb('#1144dd'));
  manual.setPluginData('dsl.manual', '1');
  const removed = await prunePaletteColors(['color/blue/500']);
  assert.equal(removed, 1, 'blue/600만 지움');
  assert.ok(figma._state.variables.includes(manual));

  await createSemanticAliases({ 'color/background/brand': 'color/blue/500' });
  const scol = figma._state.collections.find((c) => c.name === 'Semantic');
  const role = findVar(figma, 'Semantic', 'color/background/brand');
  role.setPluginData('dsl.manual', '1');
  role.setValueForMode(scol.defaultModeId, hexToRgb('#000000'));
  const s = await createSemanticAliases({ 'color/background/brand': 'color/blue/500' });
  assert.equal(s.skippedManual, 1);
  assert.equal(s.aliased, 0);
  assert.equal(rgbToHex(role.valuesByMode[scol.defaultModeId]), '#000000');
});

/* ================= B.4 — 텍스트 스타일 A+C · 바로 연결 · 만들기 미리보기 · reqId (IA v4 §2.3-6 · §4.3) ================= */
/** 스타일 연결 · 변수 연결 풀기를 기록하는 글자 목. ranges: 구간 연결 풀기 기록. */
function tsText(id, fontSize, extra = {}) {
  return {
    type: 'TEXT', id, name: id, visible: true, characters: 'Hello', fills: [],
    fontSize, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: fontSize * 1.5 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    textStyleId: '', boundVariables: {}, unbound: [],
    getRangeAllFontNames() { return [this.fontName]; },
    getRangeBoundVariable() { return null; },
    setBoundVariable(f, v) { if (v == null) { this.unbound.push(`node:${f}`); delete this.boundVariables[f]; } else this.boundVariables[f] = { type: 'VARIABLE_ALIAS', id: v.id }; },
    setRangeBoundVariable(st, en, f, v) { if (v == null) { this.unbound.push(`range:${f}:${st}-${en}`); delete this.boundVariables[f]; } },
    async setTextStyleIdAsync(sid) { this.textStyleId = sid; },
    ...extra,
  };
}
const BODY = { name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' };
const TITLE = { name: 'title', fontSize: 24, lineHeight: 36, letterSpacing: 0, family: 'Inter', style: 'Regular' };
const alias = (id) => ({ type: 'VARIABLE_ALIAS', id });

test('텍스트 스타일 규칙 C — 글자 변수(전체 · 구간)가 붙은 글자도 후보 · 붙일 때 8가지 연결을 모두 떼고 붙임 · 값이 다르면 건너뜀', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([BODY]);
  const body = figma._state.textStyles.find((s) => s.name === 'body');
  const bound = tsText('bound', 16, {
    boundVariables: { fontSize: [alias('v1')], fontFamily: alias('v2'), paragraphSpacing: [alias('v3')], fontWeight: [alias('v4')] },
  });
  const off = tsText('off', 17, { boundVariables: { fontSize: [alias('v1')] } });
  const plan = await planExistingTextStyles([bound, off]);
  assert.deepEqual(plan.rows.map((r) => [r.name, r.nodeIds]), [['body', ['bound']]]);
  assert.equal(plan.skipReasons.noStyle, 1);
  assert.equal('boundVars' in plan.skipReasons, false, 'boundVars 사유는 없다');
  registerNodes(figma, [bound, off]);
  const r = await applyTextStyleRows([{ styleId: body.id, nodeIds: ['bound', 'off'] }]);
  assert.equal(r.applied, 1);
  assert.equal(bound.textStyleId, body.id);
  assert.deepEqual(bound.boundVariables, {}, '스타일이 정하는 글자 속성 연결은 모두 뗀다');
  assert.ok(bound.unbound.includes('range:fontSize:0-5'), '구간 연결은 구간으로 뗀다');
  assert.ok(bound.unbound.includes('range:paragraphSpacing:0-5'));
  assert.ok(bound.unbound.includes('node:fontFamily'));
  assert.equal(off.textStyleId, '', '값이 다르면 붙이지 않는다');
  assert.deepEqual(off.boundVariables, { fontSize: [alias('v1')] }, '건너뛴 글자의 연결은 그대로');
});

test('createSemanticTextStyles — 글꼴: 값이 같은 Global STRING 변수(플러그인 Global 먼저 · 이름 순)를 스타일에 붙인다, 없으면 붙이지 않는다', async () => {
  // 없음 → 붙이지 않음(새로 만들지 않음)
  let figma = installFigma();
  await createSemanticTextStyles([BODY]);
  let st = figma._state.textStyles.find((s) => s.name === 'body');
  assert.equal(st.boundVariables.fontFamily, undefined);
  assert.equal(figma._state.variables.some((v) => v.resolvedType === 'STRING'), false);

  // 사용자 Global(값만 있는 컬렉션)에만 있음 → 그것. 이름 순.
  figma = installFigma();
  const prim = figma.variables.createVariableCollection('Primitives');
  const zz = figma.variables.createVariable('zz/inter', prim, 'STRING');
  zz.setValueForMode(prim.defaultModeId, 'Inter');
  const aa = figma.variables.createVariable('aa/inter', prim, 'STRING');
  aa.setValueForMode(prim.defaultModeId, 'Inter');
  const other = figma.variables.createVariable('a/roboto', prim, 'STRING');
  other.setValueForMode(prim.defaultModeId, 'Roboto');
  const r = await createSemanticTextStyles([BODY]);
  st = figma._state.textStyles.find((s) => s.name === 'body');
  assert.equal(st.boundVariables.fontFamily.id, aa.id);
  assert.deepEqual(r.styleIds, [st.id]);

  // 플러그인 Global에도 있으면 플러그인 Global 먼저
  await createTokens([{ name: 'font-family/Inter', category: 'fontFamily', sources: ['fontFamily'], value: 'Inter' }], 16);
  const mine = findVar(figma, 'Global', 'font-family/Inter');
  assert.ok(mine);
  await createSemanticTextStyles([BODY]);
  assert.equal(st.boundVariables.fontFamily.id, mine.id);
});

test('applyRegisteredTextStyles — 방금 등록한 스타일만 붙임(글자 변수는 뗌) · 값이 같은 글자만 셈 · 이미 그 스타일이면 세지 않음', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([TITLE]); // 다른 기존 스타일
  const title = figma._state.textStyles.find((s) => s.name === 'title');
  const r0 = await createSemanticTextStyles([BODY]);
  const body = figma._state.textStyles.find((s) => s.name === 'body');
  assert.deepEqual(r0.styleIds, [body.id]);
  const plain = tsText('plain', 16);
  const withVars = tsText('withVars', 16, { boundVariables: { lineHeight: [alias('v')] } });
  const already = tsText('already', 16, { textStyleId: body.id });
  const otherStyle = tsText('otherStyle', 16, { textStyleId: 'S:remote' });
  const titleText = tsText('titleText', 24); // 다른 기존 스타일에 맞음 — 건드리지도 세지도 않음
  const mixedText = tsText('mixedText', 16, { fontSize: figma.mixed }); // 범위 밖
  const notSame = tsText('notSame', 15); // 범위 밖
  const inInst = tsText('inInst', 16);
  const instTitle = tsText('instTitle', 24);
  const inst = { type: 'INSTANCE', id: 'inst', name: 'inst', visible: true, children: [inInst, instTitle] };
  const root = { type: 'FRAME', id: 'root', name: 'root', visible: true, children: [plain, withVars, already, otherStyle, titleText, mixedText, notSame, inst] };
  registerNodes(figma, [plain, withVars, already, otherStyle, titleText, mixedText, notSame, inInst, instTitle]);
  const r = await applyRegisteredTextStyles([root], r0.styleIds);
  assert.equal(r.applied, 2);
  assert.equal(plain.textStyleId, body.id);
  assert.equal(withVars.textStyleId, body.id);
  assert.deepEqual(withVars.boundVariables, {});
  assert.equal(titleText.textStyleId, '', '다른 기존 스타일 글자는 건드리지 않는다');
  assert.equal(inInst.textStyleId, '');
  assert.deepEqual(r.applyReasons, { hasStyle: 1, instance: 1, ambiguous: 0 });
  assert.equal(r.applySkipped, 2);
  assert.equal(title.id !== body.id, true);

  // 같은 모양 스타일이 둘이면 모호
  const dup = figma.createTextStyle();
  Object.assign(dup, { name: 'body-copy', fontName: { family: 'Inter', style: 'Regular' }, fontSize: 16, lineHeight: { value: 24, unit: 'PIXELS' }, letterSpacing: { value: 0, unit: 'PIXELS' } });
  const amb = tsText('amb', 16);
  registerNodes(figma, [amb]);
  const r2 = await applyRegisteredTextStyles([amb], [body.id]);
  assert.equal(r2.applied, 0);
  assert.deepEqual(r2.applyReasons, { hasStyle: 0, instance: 0, ambiguous: 1 });
  assert.equal(r2.applySkipped, 1);
});

test('createUsageRoles · previewCreateTokens — tokenStates(쓰임 있는 토큰: new + varName · reuse, 12.11) · roleRows(길이 = 역할 수, 최종 이름)', async () => {
  const figma = installFigma();
  withRoot(figma);
  const gcol = figma.variables.createVariableCollection('Global');
  const same = figma.variables.createVariable('color/ff0000', gcol, 'COLOR');
  same.setValueForMode(gcol.defaultModeId, { r: 1, g: 0, b: 0, a: 1 });
  same.setPluginData('dsl.manual', '1');
  const diff = figma.variables.createVariable('color/00ff00', gcol, 'COLOR');
  diff.setValueForMode(gcol.defaultModeId, { r: 0, g: 0, b: 1, a: 1 });
  diff.setPluginData('dsl.manual', '1');
  await createTokens([{ name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 }], 16);
  const prim = figma.variables.createVariableCollection('Primitives');
  const blue = figma.variables.createVariable('blue/500', prim, 'COLOR');
  blue.scopes = ['ALL_SCOPES'];
  blue.setValueForMode(prim.defaultModeId, rgbOf('#0066ff'));
  const toks = [
    colorTok('#0066ff', 'color/text'), // 사용자 Global 재사용
    colorTok('#ff0000', 'color/border'), // 같은 이름 · 같은 값 직접 만든 변수
    colorTok('#00ff00', 'color/icon'), // 같은 이름 · 값 다름 → 건너뛰지 않고 다음 이름(12.11)
    { name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8, uses: [{ name: 'spacing/card/gap', count: 2 }] }, // 같은 이름 · 같은 값 → 있는 변수(12.11 — update 없음)
    { name: 'spacing/12', category: 'gap', sources: ['gap'], value: 12, uses: [{ name: 'spacing/padding', count: 1 }] }, // 새로
  ];
  const s = await previewCreateTokens(toks, 16);
  assert.deepEqual(Object.fromEntries(s.tokenStates), {
    'color/0066ff': { state: 'reuse', varName: 'blue/500' },
    'color/ff0000': { state: 'reuse', varName: 'color/ff0000' }, // 목 변수 용도 [] — 실행 때 칠 용도를 더하지만 태그는 "있는 변수" 하나다(S-2 — `scopeAdd` 필드 삭제, ia-v4 §2.9)
    'color/00ff00': { state: 'new', varName: 'color/00ff00-2' },
    'spacing/8': { state: 'reuse', varName: 'spacing/8' },
    'spacing/12': { state: 'new' },
  });
  assert.equal(s.created + s.updated, 2); // spacing/12 · color/00ff00-2
  const rows = [];
  const roleToks = toks.filter((x) => !s.skippedManualNames.has(x.name));
  const roles = await createUsageRoles(roleToks, true, s.globalOf, rows, s.finalName);
  assert.equal(rows.length, roles);
  const byToken = Object.fromEntries(rows.map((r) => [r.token, r]));
  assert.equal(byToken['color/0066ff'].global, 'blue/500', 'globalOf의 변수 이름');
  assert.equal(byToken['spacing/12'].global, 'spacing/12', '없으면 토큰 이름');
  assert.equal(byToken['spacing/12'].name, 'spacing/padding');
  assert.equal(byToken['color/00ff00'].global, 'color/00ff00-2', '새 Global은 최종 이름(finalName)');
  // 실제 만들기에는 rowsOut을 채우지 않는다
  const rows2 = [];
  await createUsageRoles(roleToks, false, s.globalOf, rows2);
  assert.equal(rows2.length, 0);
});

test('bindSelection skipTextStyleNode — 텍스트 스타일 후보 글자의 글자 자리는 찾지 않는다(그 밖의 글자는 그대로)', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([BODY]);
  const styled = tsText('styledCand', 16); // body와 값이 같음 → 후보
  const notCand = tsText('notCand', 16, { lineHeight: { unit: 'PIXELS', value: 20 } }); // 값이 다름 → 후보 아님
  const root = { type: 'FRAME', id: 'root', name: 'root', visible: true, fills: [], children: [styled, notCand] };
  styled.parent = root;
  notCand.parent = root;
  const base = await bindSelection([root], false);
  assert.ok(base.candidates.some((c) => c.nodeId === 'styledCand' && c.field === 'fontSize'));
  const skipTextStyleNode = await textStyleCandidateTest();
  assert.equal(skipTextStyleNode(styled), true);
  assert.equal(skipTextStyleNode(notCand), false);
  const r = await bindSelection([root], false, {}, { skipTextStyleNode });
  assert.equal(r.candidates.some((c) => c.nodeId === 'styledCand'), false);
  assert.ok(r.candidates.some((c) => c.nodeId === 'notCand' && c.field === 'fontSize'));
});

/* ---------- code.ts 메시지 처리(플러그인을 개발 빌드로 묶어 목 figma 위에서 돌린다) ---------- */
// B.141: 빌드 define별로 묶음을 나눠 둔다(개발 · 배포 · 시험 키쌍 개발 빌드). 타이머는 본체에만 가짜로 넣는다
// (new Function('setInterval', 'clearInterval', src) — 전역은 건드리지 않고, 남는 진짜 타이머가 없다).
const pluginSrcs = new Map();
async function buildPlugin(define) {
  const k = JSON.stringify(define);
  if (!pluginSrcs.has(k)) {
    const esbuild = await import('esbuild');
    const { fileURLToPath } = await import('node:url');
    const entry = fileURLToPath(new URL('../src/code.ts', import.meta.url));
    const out = await esbuild.build({ entryPoints: [entry], bundle: true, write: false, format: 'iife', target: 'es2017', logLevel: 'silent', define: { __APP_VERSION__: '"0.0.0"', __html__: '""', ...define } });
    pluginSrcs.set(k, out.outputFiles[0].text);
  }
  return pluginSrcs.get(k);
}
/**
 * opts.dev(기본 true) · opts.devLicense(시험 키쌍 { verifyUrl, publicJwk }) · opts.store(저장소 — 다시 열기 시험) ·
 * opts.user(figma.currentUser) · opts.setLicense(기본 dev면 'paid' — 배포 빌드는 보내지 않음 · false면 보내지 않음) · opts.beforeGet(clientStorage 읽기 직전 — 키).
 */
async function loadPlugin(figma, opts = {}) {
  const dev = opts.dev ?? true;
  const pluginSrc = await buildPlugin({ __DEV__: String(dev), __DEV_LICENSE__: JSON.stringify(opts.devLicense ?? null) });
  const posted = [];
  const store = opts.store ?? {};
  const handlers = {};
  const timers = [];
  Object.assign(figma, {
    showUI() {},
    on(ev, fn) { (handlers[ev] ??= []).push(fn); },
    commitUndo() { figma._undo = (figma._undo ?? 0) + 1; },
    clientStorage: { getAsync: async (k) => { opts.beforeGet?.(k); return store[k]; }, setAsync: async (k, v) => { store[k] = JSON.parse(JSON.stringify(v)); }, deleteAsync: async (k) => { delete store[k]; } },
    ui: { postMessage: (m) => posted.push(m), onmessage: null },
    currentPage: { id: 'page', selection: [] },
    root: { children: [], getPluginData: () => '', setPluginData() {}, findAllWithCriteria: () => [] },
  });
  if (opts.user !== undefined) figma.currentUser = opts.user;
  if (!figma.getNodeByIdAsync) figma.getNodeByIdAsync = async () => null;
  const fakeSetInterval = (fn, ms) => { timers.push({ fn, ms, on: true }); return timers.length; };
  const fakeClearInterval = (id) => { if (timers[id - 1]) timers[id - 1].on = false; };
  new Function('setInterval', 'clearInterval', pluginSrc)(fakeSetInterval, fakeClearInterval);
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
  const send = async (m) => { posted.length = 0; await figma.ui.onmessage(m); return posted.slice(); };
  /** 켜진 타이머를 한 칸 돌린다(B.141 LK-D3) — 그동안 보낸 메시지를 돌려준다. */
  const tick = async () => {
    posted.length = 0;
    for (const t of timers) if (t.on) t.fn();
    for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
    return posted.slice();
  };
  const close = () => { for (const fn of handlers.close ?? []) fn(); };
  const setLicense = opts.setLicense ?? (dev ? 'paid' : null);
  if (setLicense) await send({ type: 'SET_LICENSE', tier: setLicense });
  return { send, posted, store, tick, timers, close };
}
const ofType = (msgs, type) => msgs.filter((m) => m.type === type);

test('S-6a code.ts — 요청에 답하는 메시지 · 유료 거절에 그 reqId(ia-v4 §4.11a ① ②)', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  let out = await p.send({ type: 'GET_VARIABLES', reqId: 11 });
  assert.equal(ofType(out, 'VARIABLES')[0].reqId, 11);
  out = await p.send({ type: 'GET_SETTINGS', reqId: 12 });
  assert.equal(ofType(out, 'SETTINGS')[0].reqId, 12);
  out = await p.send({ type: 'GET_LICENSE', reqId: 13 });
  assert.equal(ofType(out, 'LICENSE_STATUS')[0].reqId, 13);
  out = await p.send({ type: 'GET_PREREQ', reqId: 14 });
  assert.equal(ofType(out, 'PREREQ_STATE')[0]?.reqId, 14);
  figma.ui.resize = () => {};
  out = await p.send({ type: 'SET_UI_SIZE', mode: 'mini', reqId: 15 });
  assert.equal(ofType(out, 'UI_SIZE')[0].reqId, 15);
  out = await p.send({ type: 'GET_COLLECTIONS', reqId: 16 });
  assert.equal(ofType(out, 'COLLECTIONS')[0].reqId, 16);
  // 무료 — 유료 거절에도 reqId
  await p.send({ type: 'SET_LICENSE', tier: 'free' });
  out = await p.send({ type: 'CREATE_TOKENS', tokens: [], base: 16, reqId: 21 }); // 실제 만들기(미리보기 · globalOnly 아님)는 유료 — S-6c2에서 CREATE_SEMANTICS 대신
  assert.equal(ofType(out, 'PREMIUM_REQUIRED')[0].reqId, 21);
  out = await p.send({ type: 'GENERATE_DARK_MODE', reqId: 22 });
  assert.equal(ofType(out, 'PREMIUM_REQUIRED')[0].reqId, 22);
});

test('code.ts — reqId를 돌려준다: EXTRACT · CREATE_TOKENS(미리보기 · 실제) · RENAME · RENAME_APPLY, 없으면 싣지 않는다', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  const fr = { type: 'FRAME', id: 'f', name: 'Frame 1', visible: true, fills: [], children: [], parent: { type: 'PAGE' }, setPluginData() {}, getPluginData: () => '' };
  registerNodes(figma, [fr]);
  let out = await p.send({ type: 'EXTRACT', nodeIds: ['f'], reqId: 7 });
  assert.equal(ofType(out, 'EXTRACT_RESULT')[0].reqId, 7);
  out = await p.send({ type: 'EXTRACT', nodeIds: ['f'] });
  assert.equal('reqId' in ofType(out, 'EXTRACT_RESULT')[0], false);
  const toks = [{ name: 'spacing/12', category: 'gap', sources: ['gap'], value: 12, uses: [{ name: 'spacing/padding', count: 1 }] }];
  out = await p.send({ type: 'CREATE_TOKENS', tokens: toks, base: 16, preview: true, reqId: 8 });
  let cr = ofType(out, 'CREATE_RESULT')[0];
  assert.equal(cr.reqId, 8);
  assert.deepEqual(cr.tokenStates, { 'spacing/12': { state: 'new' } });
  assert.deepEqual(cr.roleRows, [{ name: 'spacing/padding', global: 'spacing/12', token: 'spacing/12' }]);
  assert.equal(cr.roleRows.length, cr.roles);
  out = await p.send({ type: 'CREATE_TOKENS', tokens: toks, base: 16, reqId: 9 });
  cr = ofType(out, 'CREATE_RESULT')[0];
  assert.equal(cr.reqId, 9);
  assert.equal(cr.tokenStates, undefined, '실제 만들기에는 싣지 않는다');
  assert.equal(cr.roleRows, undefined);
  out = await p.send({ type: 'RENAME', apply: false, maxDepth: 8, nodeIds: ['f'], reqId: 10 });
  assert.equal(ofType(out, 'RENAME_RESULT')[0].reqId, 10);
  out = await p.send({ type: 'RENAME_APPLY', items: [{ id: 'f', before: 'Frame 1', after: 'card' }], reqId: 11 });
  const rr = ofType(out, 'RENAME_RESULT')[0];
  assert.equal(rr.reqId, 11);
  assert.equal(rr.applied, true);
});

test('code.ts — CREATE_TOKENS 미리보기: 쓰임 있는 토큰은 값 다른 직접 만든 변수를 피해 다음 이름(new + varName) · roleRows도 최종 이름', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  const gcol = figma.variables.createVariableCollection('Global');
  const diff = figma.variables.createVariable('color/00ff00', gcol, 'COLOR');
  diff.setValueForMode(gcol.defaultModeId, { r: 0, g: 0, b: 1, a: 1 });
  diff.setPluginData('dsl.manual', '1');
  const out = await p.send({ type: 'CREATE_TOKENS', tokens: [colorTok('#00ff00', 'color/icon'), colorTok('#123456', 'color/text')], base: 16, preview: true, reqId: 1 });
  const cr = ofType(out, 'CREATE_RESULT')[0];
  assert.deepEqual(cr.tokenStates['color/00ff00'], { state: 'new', varName: 'color/00ff00-2' });
  assert.equal(cr.tokenStates['color/123456'].state, 'new');
  assert.equal(cr.roleRows.length, cr.roles);
  assert.equal(cr.roleRows.find((r) => r.token === 'color/00ff00').global, 'color/00ff00-2');
});

test('code.ts — SCAN_TEXT_STYLES: make 스캔(만들기 화면)은 기준 nodeIds를 읽음 · existing은 두 스캔 모두 (B.46 — S-6c1에서 「왼쪽 글자로 이름 채우기」 없앰)', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  await createSemanticTextStyles([TITLE]);
  const small = tsText('small', 16);
  const big = tsText('big', 40, { parent: { type: 'PAGE' } }); // resolveRoots는 붙어 있는 노드만
  figma.currentPage.selection = [small];
  registerNodes(figma, [small, big]);
  let out = await p.send({ type: 'SCAN_TEXT_STYLES' }); // 지금 선택(16px)
  let c = ofType(out, 'TEXT_STYLE_CANDIDATES')[0];
  assert.deepEqual(c.styles.map((s) => s.fontSize), [16]);
  assert.equal(c.reqId, undefined);
  assert.deepEqual(c.existing, [{ name: 'title', sig: '24|36|0|Inter|Regular' }]);
  out = await p.send({ type: 'SCAN_TEXT_STYLES', nodeIds: ['big'], reqId: 3, make: true });
  c = ofType(out, 'TEXT_STYLE_CANDIDATES')[0];
  assert.equal(c.reqId, 3);
  assert.deepEqual(c.styles.map((s) => s.fontSize), [40]);
  assert.deepEqual(c.existing, [{ name: 'title', sig: '24|36|0|Inter|Regular' }]);
});

test('code.ts — S-6c1 READ_TEXT_STYLES: 로컬 스타일 이름 · sig · 단위(선택은 읽지 않음)', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  await createSemanticTextStyles([TITLE, { name: 'pct', family: 'Inter', style: 'Regular', fontSize: 20, lineHeight: 30, lineHeightPercent: 150, letterSpacing: 0 }]);
  figma.currentPage.selection = [tsText('small', 16)];
  const out = await p.send({ type: 'READ_TEXT_STYLES', reqId: 4 });
  const r = ofType(out, 'TEXT_STYLES_EXISTING')[0];
  assert.equal(r.reqId, 4);
  assert.deepEqual(r.existing.find((e) => e.name === 'title'), { name: 'title', sig: '24|36|0|Inter|Regular' });
  assert.equal(r.existing.find((e) => e.name === 'pct').lineHeightPercent, 150);
});

test('code.ts — S-6c1 READ_DARK_LIST: DARK_LIST{reqId, hasSemantic, hasDarkMode, old, rows}', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  const out = await p.send({ type: 'READ_DARK_LIST', reqId: 6 });
  const r = ofType(out, 'DARK_LIST')[0];
  assert.equal(r.reqId, 6);
  assert.equal(r.hasSemantic, false);
  assert.deepEqual(r.rows, []);
});

test('code.ts — CREATE_TEXT_STYLES applyTo: 등록 + 방금 스타일만 붙임 · applied/applySkipped/applyReasons · reqId · ⌘Z 한 번', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  const t1 = tsText('t1', 16, { boundVariables: { fontSize: [alias('v')] } });
  const t2 = tsText('t2', 16, { textStyleId: 'S:remote' });
  const t3 = tsText('t3', 24);
  const root = { type: 'FRAME', id: 'root', name: 'root', visible: true, children: [t1, t2, t3], parent: { type: 'PAGE' } };
  registerNodes(figma, [root, t1, t2, t3]);
  figma._undo = 0;
  let out = await p.send({ type: 'CREATE_TEXT_STYLES', styles: [BODY], applyTo: ['root'], reqId: 5 });
  const res = ofType(out, 'TEXT_STYLES_RESULT')[0];
  const body = figma._state.textStyles.find((s) => s.name === 'body');
  assert.equal(res.reqId, 5);
  assert.equal(res.created, 1);
  assert.equal(res.applied, 1);
  assert.equal(res.applySkipped, 1);
  assert.deepEqual(res.applyReasons, { hasStyle: 1, instance: 0, ambiguous: 0 });
  assert.equal(t1.textStyleId, body.id);
  assert.deepEqual(t1.boundVariables, {});
  assert.equal(t3.textStyleId, '');
  assert.equal(figma._undo, 1, '등록과 적용이 ⌘Z 한 번');
  // applyTo 없으면 결과에 applied 없음
  out = await p.send({ type: 'CREATE_TEXT_STYLES', styles: [TITLE] });
  const res2 = ofType(out, 'TEXT_STYLES_RESULT')[0];
  assert.equal(res2.applied, undefined);
  assert.equal(res2.reqId, undefined);
  assert.equal(t3.textStyleId, '');
});

test('code.ts — APPLY skipTextStyleNodes: 실제 연결에서 텍스트 스타일 후보 글자의 글자 자리는 붙이지 않는다', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  await createSemanticTextStyles([BODY]);
  const styled = tsText('styledCand', 16);
  const notCand = tsText('notCand', 16, { lineHeight: { unit: 'PIXELS', value: 20 } });
  const root = { type: 'FRAME', id: 'root', name: 'root', visible: true, fills: [], children: [styled, notCand], parent: { type: 'PAGE' } };
  styled.parent = root;
  notCand.parent = root;
  const ranges = [];
  for (const t of [styled, notCand]) t.setRangeBoundVariable = function (st, en, f, v) { if (v) { ranges.push(`${this.id}:${f}`); this.boundVariables[f] = [alias(v.id)]; } };
  registerNodes(figma, [root, styled, notCand]);
  const out = await p.send({ type: 'APPLY', preview: false, nodeIds: ['root'], reqId: 4, skipTextStyleNodes: true });
  assert.equal(ofType(out, 'APPLY_RESULT')[0].reqId, 4);
  assert.equal(ranges.some((x) => x.startsWith('styledCand:')), false);
  assert.ok(ranges.includes('notCand:fontSize'));
});

/* ---- 반투명 색 토큰(ia-v3 §2.11 "반투명 색 토큰", ia-v4 B.7) ---- */
test('extractFromSelection — 반투명 칠하기 · 그림자는 불투명 색과 다른 토큰(-a{%} · alpha), 투명도 0은 버림', () => {
  installFigma();
  const rect = {
    type: 'RECTANGLE', id: 'r', name: 'Rect',
    fills: [
      { type: 'SOLID', color: { r: 0, g: 0, b: 0 } },
      { type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0.08 },
      { type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0.125 }, // 0.13 → -a13
      { type: 'SOLID', color: { r: 1, g: 0, b: 0 }, opacity: 0.004 }, // 투명도 0 → 버림
    ],
    effects: [
      { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.25 }, offset: { x: 0, y: 2 }, radius: 4, spread: 0, visible: true },
      { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 1, a: 0 }, offset: { x: 0, y: 3 }, radius: 6, spread: 0, visible: true }, // 투명도 0 → 그림자째 버림
    ],
  };
  const { tokens, warnings } = extractFromSelection([rect]);
  const colors = tokens.filter((t) => t.category === 'color' || t.category === 'effectColor').map((t) => ({ name: t.name, category: t.category, value: t.value, ...(t.alpha != null ? { alpha: t.alpha } : {}) }));
  assert.deepEqual(colors.sort((a, b) => a.name.localeCompare(b.name)), [
    { name: 'color/000000', category: 'color', value: '#000000' },
    { name: 'color/000000-a13', category: 'color', value: '#000000', alpha: 0.13 },
    { name: 'color/000000-a25', category: 'effectColor', value: '#000000', alpha: 0.25 },
    { name: 'color/000000-a8', category: 'color', value: '#000000', alpha: 0.08 },
  ]);
  assert.equal(tokens.some((t) => t.value === '#ff0000' || t.value === '#0000ff'), false, '투명도 0 색은 토큰 없음');
  assert.equal(tokens.some((t) => t.name === 'shadow-y/3' || t.name === 'shadow-blur/6'), false, '투명도 0 그림자는 숨긴 효과처럼');
  assert.equal(warnings.length, 0, '사유 없음');
});

test('mergeSameNameTokens — 반투명 토큰의 alpha는 그대로', async () => {
  const { mergeSameNameTokens } = await import('../dist/pure.mjs');
  const out = mergeSameNameTokens([
    { name: 'color/gray/1000-a8', category: 'color', sources: ['fill'], value: '#000000', alpha: 0.08, count: 2 },
    { name: 'color/gray/1000-a8', category: 'effectColor', sources: ['effectColor'], value: '#000000', alpha: 0.08, count: 1 },
    { name: 'color/gray/1000', category: 'color', sources: ['fill'], value: '#000000', count: 5 },
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].alpha, 0.08);
  assert.deepEqual(out[0].sources, ['fill', 'effectColor']);
  assert.equal('alpha' in out[1], false);
});

test('createTokens · previewCreateTokens — 반투명 Global은 RGBA, 재사용 · 직접 만든 변수 비교는 hex와 투명도', async () => {
  const figma = installFigma();
  const ucol = figma.variables.createVariableCollection('Brand');
  // 사용자 Global(계층 1 판정용 — 직접 값만) — 같은 hex · 다른 투명도는 재사용하지 않는다
  const u = figma.variables.createVariable('black', ucol, 'COLOR');
  u.scopes = ['ALL_SCOPES'];
  u.setValueForMode(ucol.defaultModeId, { r: 0, g: 0, b: 0, a: 1 });
  const tokens = [
    { name: 'color/000000-a8', category: 'color', sources: ['fill'], value: '#000000', alpha: 0.08, uses: [{ name: 'color/border', count: 1 }] },
    { name: 'color/000000', category: 'color', sources: ['fill'], value: '#000000', uses: [{ name: 'color/border', count: 3 }] },
  ];
  const pv = await previewCreateTokens(tokens, 16);
  assert.deepEqual(pv.tokenStates.get('color/000000'), { state: 'reuse', varName: 'black' });
  assert.deepEqual(pv.tokenStates.get('color/000000-a8'), { state: 'new' }, '투명도가 다르면 재사용하지 않음');
  const s = await createTokens(tokens, 16);
  const g = findVar(figma, 'Global', 'color/000000-a8');
  assert.deepEqual(Object.values(g.valuesByMode)[0], { r: 0, g: 0, b: 0, a: 0.08 });
  assert.equal(s.globalOf.get('color/000000'), u.id);
  // 같은 이름의 직접 만든 변수: 투명도까지 같으면 재사용, 다르면 건너뜀
  const f2 = installFigma();
  const gcol = f2.variables.createVariableCollection('Global');
  f2.variables.createVariableCollection('Semantic');
  const same = f2.variables.createVariable('color/000000-a8', gcol, 'COLOR');
  same.setValueForMode(gcol.defaultModeId, { r: 0, g: 0, b: 0, a: 0.0801 });
  same.setPluginData('dsl.manual', '1');
  const diff = f2.variables.createVariable('color/000000-a25', gcol, 'COLOR');
  diff.setValueForMode(gcol.defaultModeId, { r: 0, g: 0, b: 0, a: 1 });
  diff.setPluginData('dsl.manual', '1');
  const s2 = await createTokens([
    { name: 'color/000000-a8', category: 'color', sources: ['fill'], value: '#000000', alpha: 0.08 },
    { name: 'color/000000-a25', category: 'color', sources: ['fill'], value: '#000000', alpha: 0.25 },
  ], 16);
  assert.equal(s2.globalOf.get('color/000000-a8'), same.id, '소수 둘째 자리까지 같으면 같은 값');
  assert.deepEqual([...s2.skippedManualNames], ['color/000000-a25']);
});

test('createUsageRoles — 같은 hex · 다른 투명도는 투명도 단계(default · default-subtle, 12.5), 별칭은 반투명 Global', async () => {
  const figma = installFigma();
  const tokens = [
    { name: 'color/000000', category: 'color', sources: ['stroke'], value: '#000000', uses: [{ name: 'color/border', count: 30 }] },
    { name: 'color/000000-a8', category: 'color', sources: ['stroke'], value: '#000000', alpha: 0.08, uses: [{ name: 'color/border', count: 12 }] },
  ];
  const s = await createTokens(tokens, 16);
  const rows = [];
  assert.equal(await createUsageRoles(tokens, true, s.globalOf, rows), 2);
  assert.deepEqual(rows.map((r) => [r.name, r.token]).sort(), [['color/border/default', 'color/000000'], ['color/border/default-subtle', 'color/000000-a8']]);
  assert.equal(await createUsageRoles(tokens, false, s.globalOf), 2);
  assert.equal(roleTarget(figma, findVar(figma, 'Semantic', 'color/border/default').id), findVar(figma, 'Global', 'color/000000').id);
  assert.equal(roleTarget(figma, findVar(figma, 'Semantic', 'color/border/default-subtle').id), findVar(figma, 'Global', 'color/000000-a8').id);
  assert.equal(await createUsageRoles(tokens, false, s.globalOf), 0, '다시 돌리면 같은 값 재사용');
});

test('bindSelection — 새 역할도 같은 hex · 다른 투명도는 default · default-subtle(투명도 단계)', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/000000', category: 'color', sources: ['stroke'], value: '#000000' },
      { name: 'color/000000-a8', category: 'color', sources: ['stroke'], value: '#000000', alpha: 0.08 },
    ],
    16,
  );
  const mk = (id, opacity) => ({ type: 'RECTANGLE', id, name: id, strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, ...(opacity != null ? { opacity } : {}) }] });
  const nodes = [mk('a'), mk('b'), mk('c'), mk('t1', 0.08), mk('t2', 0.08)];
  const dry = await bindSelection(nodes, false);
  const nameOf = (id) => dry.candidates.find((c) => c.nodeId === id).variableName;
  assert.equal(nameOf('a'), 'color/border/default');
  assert.equal(nameOf('t1'), 'color/border/default-subtle');
  await bindSelection(nodes);
  assert.equal(roleTarget(figma, nodes[3].strokes[0].boundVariables.color.id), findVar(figma, 'Global', 'color/000000-a8').id);
  assert.equal(nodes[3].strokes[0].opacity, 0.08);
  // 다음 찾기는 만든 반투명 역할을 쓴다
  const again = await bindSelection([mk('t3', 0.08)], false);
  assert.equal(again.candidates[0].variableName, 'color/border/default-subtle');
});

test('colorSlotKey · colorRoleBases — 키는 투명도까지, 밝기는 hex로만', () => {
  assert.equal(colorSlotKey('#000000'), '#000000');
  assert.equal(colorSlotKey('#000000', 'light', 0.08), '#000000@0.08|light');
  assert.equal(colorSlotKey('#000000', undefined, 1), '#000000');
  const b = colorRoleBases([{ hex: '#000000', count: 30 }, { hex: '#000000', count: 12, alpha: 0.08 }, { hex: '#777777', count: 1, alpha: 0.5 }], undefined, 'border');
  assert.equal(b.get('#000000'), 'default');
  assert.equal(b.get('#000000@0.08'), 'default');
  assert.equal(b.get('#777777@0.5'), 'subtle');
  assert.equal(colorRoleBases([{ hex: '#ffffff', count: 1 }], '#000000@0.08', 'border').get('#ffffff'), 'subtle', '기준이 색 값 키여도 hex만 본다');
});

test('code.ts — EXPORT: 투명도가 1이 아닌 색은 #rrggbbaa, 1이면 #rrggbb', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  await createTokens(
    [
      { name: 'color/000000', category: 'color', sources: ['fill'], value: '#000000' },
      { name: 'color/000000-a8', category: 'color', sources: ['fill'], value: '#000000', alpha: 0.08 },
    ],
    16,
  );
  const out = await p.send({ type: 'EXPORT', format: 'w3c', fontSizeUnit: 'px', base: 16 });
  const content = ofType(out, 'EXPORT_RESULT')[0].content;
  assert.ok(content.includes('"#00000014"'), content);
  assert.ok(content.includes('"#000000"'));
});

test('code.ts — EXPORT: 텍스트 스타일 연결된 칸은 변수 참조로(B.131 ia-v4 §2.17)', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  await createSemanticTextStyles([{ name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' }]);
  const st = figma._state.textStyles.find((s) => s.name === 'body');
  assert.ok(st.boundVariables.fontSize, '도구가 글자 크기를 연결함');
  const fsVar = (await figma.variables.getLocalVariablesAsync()).find((v) => v.id === st.boundVariables.fontSize.id);
  const ref = `{${fsVar.name.split('/').join('.')}}`;
  const w3c = JSON.parse(ofType(await p.send({ type: 'EXPORT', format: 'w3c', fontSizeUnit: 'px', base: 16 }), 'EXPORT_RESULT')[0].content);
  assert.equal(w3c.typography.typography.body.$value.fontSize, ref);
  const css = ofType(await p.send({ type: 'EXPORT', format: 'css', fontSizeUnit: 'px', base: 16 }), 'EXPORT_RESULT')[0].content;
  assert.match(css, /--typography-body-font-size: var\(--[^)]+\);/);
});

test('createSemanticTextStyles — 다시 실행(앵커)은 지금 글꼴을 불러온 뒤 쓴다 · 못 불러오면 값 · 연결만 건너뜀 · 없는 글꼴의 새 스타일은 안 생김 (IA v4 §4.3 "글꼴")', async () => {
  const figma = installFigma();
  const body = { name: 'body', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' };
  await createSemanticTextStyles([body]);
  const st = figma._state.textStyles.find((s) => s.name === 'body');
  // 지금 글꼴이 없는 앵커 스타일 두 개(이름 같음 · 이름 바뀜)
  const gone = figma.createTextStyle();
  gone.name = 'title';
  gone.fontName = { family: 'Gone', style: 'Bold' };
  const gone2 = figma.createTextStyle();
  gone2.name = 'old-caption';
  gone2.fontName = { family: 'Gone', style: 'Light' };
  // 실제 피그마처럼: 불러온 글꼴을 기억하고, 안 불러온 글꼴의 스타일에 값 쓰기(이름 제외)는 던진다
  const loaded = new Set();
  figma.loadFontAsync = async (f) => {
    if (f.family === 'Gone' || f.family === 'Nope') throw new Error('no font');
    loaded.add(`${f.family}/${f.style}`);
  };
  for (const s of figma._state.textStyles) {
    const bind = s.setBoundVariable.bind(s);
    s.setBoundVariable = (field, v) => {
      if (!loaded.has(`${s.fontName.family}/${s.fontName.style}`)) throw new Error(`Cannot write to style with unloaded font. Font "${s.fontName.family} ${s.fontName.style}" has not been loaded`);
      bind(field, v);
    };
  }
  const r = await createSemanticTextStyles([
    { ...body, boundStyleId: st.id },
    { name: 'title', fontSize: 32, lineHeight: 40, letterSpacing: 0, family: 'Gone', style: 'Bold', boundStyleId: gone.id },
    { name: 'caption', fontSize: 12, lineHeight: 16, letterSpacing: 0, family: 'Gone', style: 'Light', boundStyleId: gone2.id },
    { name: 'display', fontSize: 48, lineHeight: 56, letterSpacing: 0, family: 'Nope', style: 'Bold' },
  ]);
  assert.equal(r.updated, 1, '앵커 body는 글꼴을 불러와 갱신 — 전에는 여기서 던져 단계가 멈췄다');
  assert.ok(loaded.has('Inter/Regular'));
  assert.ok(r.styleIds.includes(st.id) && !r.styleIds.includes(gone.id) && !r.styleIds.includes(gone2.id), '글꼴을 못 불러온 앵커는 styleIds에 없음');
  assert.ok(r.missing.includes("title: couldn't load font, skipped values — “Gone Bold”"), r.missing.join(' | '));
  assert.ok(r.missing.includes("caption: couldn't load font, skipped values — “Gone Light”"), r.missing.join(' | '));
  assert.equal(gone2.name, 'caption', '이름이 다르면 이름만 바꿈');
  assert.deepEqual(gone.boundVariables, {}, '값 · 연결은 건너뜀');
  assert.ok(r.missing.includes('display: font not found — “Nope”'));
  assert.equal(figma._state.textStyles.some((s) => s.name === 'display'), false, '없는 글꼴의 새 스타일은 생기지 않음');
});

test('createSemanticTextStyles — 스타일 하나의 도중 오류는 그 행만 건너뛰고(missError) 다음 행은 갱신 · 변수 없음은 missVar 글', async () => {
  const figma = installFigma();
  const a = { name: 'a', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' };
  const b = { name: 'b', fontSize: 20, lineHeight: 28, letterSpacing: 0, family: 'Inter', style: 'Regular' };
  await createSemanticTextStyles([a, b]);
  const sa = figma._state.textStyles.find((s) => s.name === 'a');
  sa.setBoundVariable = () => { throw new Error('boom'); };
  const r = await createSemanticTextStyles([a, b]);
  assert.equal(r.updated, 1, 'b는 갱신');
  assert.ok(!r.styleIds.includes(sa.id));
  assert.ok(r.missing.some((m) => m.startsWith("a: couldn't finish, may be partial — ")), r.missing.join(' | '));
  assert.equal(figma._state.textStyles.filter((s) => s.name === 'a').length, 1, '같은 이름을 또 만들지 않음');
  // 변수 없음 — 날것 경로 대신 missVar 글
  const v = findVar(figma, 'Semantic', 'line-height/b');
  figma._state.variables.splice(figma._state.variables.indexOf(v), 1);
  const sb = figma._state.textStyles.find((s) => s.name === 'b');
  const r2 = await createSemanticTextStyles([{ ...b, boundStyleId: sb.id }]);
  assert.ok(r2.missing.every((m) => !/^(font-size|line-height|letter-spacing)\//.test(m)), r2.missing.join(' | '));
});

/* ================= 역할 변수 · 등록 경로 되돌림 · UI 역할(docs/text-style-krds.md §3.2-1 · §6 "등록 순서") ================= */
/** 이름 쓰기를 기록하고, 쓸 때마다 로컬 스타일 이름이 겹치지 않는지 본다. guard(n, cur)가 던지면 그 쓰기는 실패. */
function watchNames(figma, guard = () => {}) {
  const log = [];
  let dup = null;
  for (const st of figma._state.textStyles) {
    let name = st.name;
    Object.defineProperty(st, 'name', {
      configurable: true,
      get: () => name,
      set: (n) => {
        guard(st, n, name);
        name = n;
        log.push([st.id, n]);
        const names = figma._state.textStyles.map((x) => x.name);
        if (new Set(names).size !== names.length && !dup) dup = names.slice();
      },
    });
  }
  return { log, dup: () => dup };
}

/** Semantic 변수의 이름 쓰기를 지켜본다 — 쓸 때마다 같은 이름이 둘 생기지 않는지 본다. guard(v, n, cur)가 던지면 그 쓰기는 실패. */
function watchVarNames(figma, guard = () => {}) {
  const sem = figma._state.collections.find((x) => x.name === 'Semantic');
  const vars = () => figma._state.variables.filter((v) => v.variableCollectionId === sem.id);
  let dup = null;
  for (const v of vars()) {
    let name = v.name;
    Object.defineProperty(v, 'name', {
      configurable: true,
      get: () => name,
      set: (n) => {
        guard(v, n, name);
        name = n;
        const names = vars().map((x) => x.name);
        if (new Set(names).size !== names.length && !dup) dup = names.slice();
      },
    });
  }
  return { dup: () => dup };
}
const roleSpec = (name, fontSize) => ({ name, fontSize, lineHeight: fontSize * 1.5, letterSpacing: 0, family: 'Inter', style: 'Regular' });

test('renameTextRoleVars — 최종 이름 집합 고정점: 남는 이름과 겹치면 taken, 빠진 변수의 이름을 원하던 변수도 함께 빠진다 · 연쇄는 바뀐다', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([roleSpec('p', 16), roleSpec('q', 18), roleSpec('r', 20), roleSpec('k1', 22), roleSpec('k2', 24)]); // 짝수 크기 — 줄 높이(×1.5)가 정수라야 line-height 변수가 생긴다
  const sem = figma._state.collections.find((x) => x.name === 'Semantic');
  figma.variables.createVariable('font-size/z', sem, 'FLOAT'); // 후보 아님 — 최종 집합 밖의 다른 변수
  const fs = (n) => findVar(figma, 'Semantic', `font-size/${n}`);
  const lh = (n) => findVar(figma, 'Semantic', `line-height/${n}`);
  const [fsP, fsQ, fsR, fsK1, fsK2] = ['p', 'q', 'r', 'k1', 'k2'].map(fs);
  const [lhP, lhQ, lhR, lhK1, lhK2] = ['p', 'q', 'r', 'k1', 'k2'].map(lh);
  const w = watchVarNames(figma);
  const r = await renameTextRoleVars([{ from: 'p', to: 'z' }, { from: 'q', to: 'p' }, { from: 'r', to: 's' }, { from: 'k1', to: 'same' }, { from: 'k2', to: 'same' }]);
  // font-size: z가 남아 p가 빠지고, p가 남으므로 q도 빠진다 · 같은 to를 원하는 k1 · k2는 함께 빠진다
  assert.deepEqual([fsP.name, fsQ.name, fsK1.name, fsK2.name], ['font-size/p', 'font-size/q', 'font-size/k1', 'font-size/k2']);
  assert.equal(fsR.name, 'font-size/s');
  // line-height: z가 없으니 p → z · q → p 연쇄가 된다(임시 이름 2단계) · k1 · k2는 여기서도 빠진다
  assert.deepEqual([lhP.name, lhQ.name, lhR.name], ['line-height/z', 'line-height/p', 'line-height/s']);
  assert.deepEqual([lhK1.name, lhK2.name], ['line-height/k1', 'line-height/k2']);
  assert.equal(r.taken, 6, 'font-size p · q · k1 · k2 + line-height k1 · k2');
  assert.equal(r.renamed, 4);
  assert.equal(r.error, 0);
  assert.deepEqual(r.moved.map((m) => m.id).sort(), [fsR.id, lhP.id, lhQ.id, lhR.id].sort());
  assert.equal(w.dup(), null, '같은 이름이 잠깐도 둘 생기지 않는다');
});

test('renameTextRoleVars — 오류는 되돌리고 그 이름을 원하던 변수도 연쇄로 되돌린다 · 1단계 오류는 그대로 · 되돌리지 못하면 stuck', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([roleSpec('a', 16), roleSpec('b', 18), roleSpec('d', 20), roleSpec('g', 22), roleSpec('f', 24)]);
  const [a, b, d, g, f] = ['a', 'b', 'd', 'g', 'f'].map((n) => findVar(figma, 'Semantic', `font-size/${n}`));
  const w = watchVarNames(figma, (v, n, cur) => {
    if (v === b && n === 'font-size/c') throw new Error('boom'); // 2단계 오류
    if (v === f && n.startsWith('__dsl_tmp_')) throw new Error('boom'); // 1단계 오류 — 이름은 그대로
    if (v === g && (n === 'font-size/h' || (n === 'font-size/g' && cur !== n))) throw new Error('boom'); // 되돌림도 실패
  });
  const r = await renameTextRoleVars([{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'd', to: 'e' }, { from: 'g', to: 'h' }, { from: 'f', to: 'f2' }]);
  // a는 b의 이름을 원했으므로 b가 되돌아올 때 함께 되돌린다(같은 이름이 둘 생기지 않게)
  assert.deepEqual([a.name, b.name, d.name, f.name], ['font-size/a', 'font-size/b', 'font-size/e', 'font-size/f']);
  assert.ok(g.name.startsWith('__dsl_tmp_'), g.name);
  assert.equal(r.error, 4, 'b(오류) · a(연쇄) · f(1단계 오류) · g(되돌리지 못함)');
  assert.deepEqual(r.stuck, [g.name], '되돌리지 못한 변수의 지금 이름');
  // 오류 없는 line-height 5개 + font-size d
  assert.equal(r.renamed, 6);
  assert.ok(r.moved.some((m) => m.id === d.id) && !r.moved.some((m) => [a.id, b.id, g.id, f.id].includes(m.id)), '되돌린 변수는 moved에 없다');
  assert.deepEqual(['b', 'c', 'e', 'h', 'f2'].map((n) => findVar(figma, 'Semantic', `line-height/${n}`)?.name), ['line-height/b', 'line-height/c', 'line-height/e', 'line-height/h', 'line-height/f2']);
  assert.equal(w.dup(), null, '되돌림도 임시 이름 2단계 — 같은 이름이 잠깐도 둘 생기지 않는다');
});

test('renameTextRoleVars — Semantic만 · 사용자 컬렉션 · 직접 만든 변수는 그대로', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([roleSpec('a', 16), roleSpec('b', 18)]);
  const a = figma._state.textStyles.find((s) => s.name === 'a');
  const user = figma.variables.createVariableCollection('Variables');
  const userVar = figma.variables.createVariable('font-size/a', user, 'FLOAT');
  findVar(figma, 'Semantic', 'line-height/b').setPluginData('dsl.manual', '1');
  const fsA = findVar(figma, 'Semantic', 'font-size/a');
  const r = await renameTextRoleVars([{ from: 'a', to: 'heading/large' }, { from: 'b', to: 'body/medium' }]);
  assert.equal(fsA.name, 'font-size/heading/large', '같은 변수(연결 유지)의 이름만');
  assert.equal(a.boundVariables.fontSize.id, fsA.id);
  assert.ok(findVar(figma, 'Semantic', 'line-height/heading/large'));
  assert.ok(findVar(figma, 'Semantic', 'font-size/body/medium'));
  assert.ok(findVar(figma, 'Semantic', 'line-height/b'), '직접 만든 변수는 그대로');
  assert.equal(userVar.name, 'font-size/a', '사용자 컬렉션은 그대로');
  assert.equal(r.renamed, 3);
  assert.equal(r.taken, 0);
});

test('renameTextRoleVars — onlyIds · 바꿀 변수 오류는 되돌리고 error · 되돌리지 못한 변수는 stuck', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([{ name: 'a', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' }]);
  const fs = findVar(figma, 'Semantic', 'font-size/a');
  const lh = findVar(figma, 'Semantic', 'line-height/a');
  let r = await renameTextRoleVars([{ from: 'a', to: 'b' }], { onlyIds: new Set([fs.id]) });
  assert.equal(r.renamed, 1);
  assert.deepEqual(r.moved, [{ id: fs.id, pair: 0 }]);
  assert.deepEqual([fs.name, lh.name], ['font-size/b', 'line-height/a']);
  // lh: 2단계에서 실패 + 되돌림(from)도 실패 → stuck
  let name = lh.name;
  Object.defineProperty(lh, 'name', { configurable: true, get: () => name, set: (n) => { if (n === 'line-height/c' || (n === 'line-height/a' && name !== n)) throw new Error('boom'); name = n; } });
  r = await renameTextRoleVars([{ from: 'b', to: 'c' }, { from: 'a', to: 'c' }]);
  assert.equal(fs.name, 'font-size/c');
  assert.equal(r.renamed, 1);
  assert.equal(r.error, 1);
  assert.ok(r.stuck[0].startsWith('__dsl_tmp_'), r.stuck.join());
});

test('createSemanticTextStyles — 등록 경로 되돌림: 0단계에서 바꾼 역할 변수를 스타일 이름이 안 바뀌면 되돌린다 · 되돌리지 못하면 missRoleStuck', async () => {
  const figma = installFigma();
  const spec = { name: 'a', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' };
  await createSemanticTextStyles([spec]);
  const st = figma._state.textStyles[0];
  watchNames(figma, (_s, n) => { if (n === 'heading/large') throw new Error('boom'); });
  const r = await createSemanticTextStyles([{ ...spec, name: 'heading/large', boundStyleId: st.id }]);
  assert.equal(st.name, 'a');
  assert.ok(r.missing.some((m) => m.startsWith("heading/large: couldn't finish")), r.missing.join(' | '));
  assert.ok(findVar(figma, 'Semantic', 'font-size/a') && findVar(figma, 'Semantic', 'line-height/a'), '변수 이름 되돌림');
  assert.equal(findVar(figma, 'Semantic', 'line-height/heading/large'), undefined);
  assert.equal(r.missing.some((m) => m.includes("couldn't restore Semantic variable names")), false);
  // 되돌림도 실패 — 변수 이름이 남으면 알린다
  const lh = findVar(figma, 'Semantic', 'line-height/a');
  let name = lh.name;
  Object.defineProperty(lh, 'name', { configurable: true, get: () => name, set: (n) => { if (n === 'line-height/a' && name !== n) throw new Error('boom'); name = n; } });
  const r2 = await createSemanticTextStyles([{ ...spec, name: 'heading/large', boundStyleId: st.id }]);
  // 되돌림 자체가 실패하면 그 되돌림의 2단계 되돌림이 변수를 0단계 뒤 이름(새 이름)으로 돌려 둔다 — 그 지금 이름을 알린다.
  assert.ok(r2.missing.includes("a: couldn't restore Semantic variable names — line-height/heading/large"), r2.missing.join(' | '));
  assert.ok(findVar(figma, 'Semantic', 'font-size/a'), '되돌린 변수는 돌아옴');
});

test('createSemanticTextStyles — 등록 경로: 직접 만든 역할 변수는 앵커 rename에서 옮기지 않는다(동작 변경)', async () => {
  const figma = installFigma();
  const spec = { name: 'a', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Regular' };
  await createSemanticTextStyles([spec]);
  const st = figma._state.textStyles[0];
  const fs = findVar(figma, 'Semantic', 'font-size/a');
  fs.setPluginData('dsl.manual', '1');
  const r = await createSemanticTextStyles([{ ...spec, name: 'body/medium', boundStyleId: st.id }]);
  assert.equal(st.name, 'body/medium');
  assert.equal(fs.name, 'font-size/a', '직접 만든 변수는 그대로');
  assert.ok(findVar(figma, 'Semantic', 'line-height/body/medium'), '플러그인 변수는 옮김');
  assert.equal(r.updated, 1);
});

test('scanTextStyles — uiRole: 부모부터 올라가 처음 역할이 있는 조상에서 멈춘다(인스턴스 경계는 넘고, 구조 역할은 지나친다)', async () => {
  installFigma();
  const node = (type, id, role, children = []) => {
    const n = { type, id, name: id, visible: true, children, getPluginData: (k) => (k === 'dsRole' && role ? role : '') };
    for (const c of children) c.parent = n;
    return n;
  };
  const text = (id, role) => ({ ...tsText(id, 16), getPluginData: (k) => (k === 'dsRole' && role ? role : '') });
  const t1 = text('inBtn');
  const t2 = text('inCard');
  const t3 = text('selfRole', 'button');
  const t4 = text('inChip');
  const page = { type: 'PAGE', id: 'page', getPluginData: () => '' };
  const btn = node('FRAME', 'btn', 'button', [node('FRAME', 'inner', 'container', [node('INSTANCE', 'inst', undefined, [t1])])]);
  const outer = node('FRAME', 'outer', 'button', [node('FRAME', 'card', 'card', [t2]), t3, node('FRAME', 'chip', 'chip', [t4])]);
  btn.parent = page;
  outer.parent = page;
  const { samples } = await scanTextStyles([btn, outer]);
  const ui = Object.fromEntries(samples.map((s) => [s.id, s.uiRole]));
  assert.deepEqual(ui, { inBtn: true, inCard: false, selfRole: true, inChip: true });
});

/* ---------- ia-v3 A.14 — 쓰임 역할 이름 꼬리(12.5) · Global 색 이름(12.11) ---------- */

const A = (reqs, ex = new Map(), o) => Object.fromEntries([...assignNames(reqs, ex, o)].map(([k, v]) => [k.split('\u0000')[1], v]));

test('A.14 숫자 꼬리 — 곳 수 첫 값이 기본 이름, 쪽마다 가까운 순 -sm · -xs · -2xs / -lg · -xl · -2xl, 다 차면 마지막 + -n', () => {
  const r = A([['16', 10], ['24', 4], ['12', 3], ['32', 2], ['20', 1]].map(([value, count]) => ({ base: 'spacing/card/gap', value, count })));
  assert.deepEqual(r, { 16: 'spacing/card/gap', 12: 'spacing/card/gap-sm', 20: 'spacing/card/gap-lg', 24: 'spacing/card/gap-xl', 32: 'spacing/card/gap-2xl' });
  const four = A([['10', 9], ['20', 1], ['30', 1], ['40', 1], ['50', 1]].map(([value, count]) => ({ base: 'radius/card', value, count })));
  assert.equal(four[50], 'radius/card-2xl-2');
  // 이미 있는 기본 이름 값이 기준 · 못 읽으면 새 값 곳 수 첫 값이 기준 + {기본}-2
  assert.equal(A([{ base: 'spacing/gap', value: '8', count: 5 }], new Map([['spacing/gap', '12']]))[8], 'spacing/gap-sm');
  const unread = A([{ base: 'spacing/gap', value: '8', count: 5 }, { base: 'spacing/gap', value: '16', count: 1 }], new Map([['spacing/gap', []]]));
  assert.deepEqual(unread, { 8: 'spacing/gap-2', 16: 'spacing/gap-lg' });
  // 기준과 같은 값인데 재사용 불가(용도 틀림) → {기본}-2
  assert.equal(A([{ base: 'spacing/gap', value: '12', count: 1 }], new Map([['spacing/gap', '12']]), { canReuse: () => false })[12], 'spacing/gap-2');
  // 글꼴은 -n
  assert.deepEqual(A([{ base: 'font-family/text', value: 'Inter', count: 3 }, { base: 'font-family/text', value: 'Roboto', count: 1 }]), { Inter: 'font-family/text', Roboto: 'font-family/text-2' });
});

test('A.14 유채색 꼬리 — QA 4색 → brand · brand-subtle · brand-red · brand-teal, 계열 기준 · 같은 계열 둘', () => {
  const B = 'color/background/brand';
  assert.deepEqual(A([['#3d5fdb', 12], ['#5576ee', 4], ['#e68e6c', 3], ['#2edcf3', 2]].map(([value, count]) => ({ base: B, value, count }))), {
    '#3d5fdb': B, '#5576ee': `${B}-subtle`, '#e68e6c': `${B}-red`, '#2edcf3': `${B}-teal`,
  });
  // 같은 다른 계열 둘 → -{계열} · -{계열}-subtle/strong
  const two = A([['#3d5fdb', 9], ['#e68e6c', 3], ['#f2b8a0', 1]].map(([value, count]) => ({ base: B, value, count })));
  assert.equal(two['#e68e6c'], `${B}-red`);
  assert.equal(two['#f2b8a0'], `${B}-red-subtle`);
  // 계열 기준 이름이 차 있어(다른 값) 되돌림으로 가도 그 값이 계열 기준
  const held = A([['#e68e6c', 3], ['#f2b8a0', 1]].map(([value, count]) => ({ base: B, value, count })), new Map([[B, '#3d5fdb'], [`${B}-red`, '#cc0000']]));
  assert.equal(held['#e68e6c'], `${B}-red-subtle`, '파일의 brand-red(#cc0000)가 계열 기준 — 더 밝으면 subtle');
  // 옛 brand-2가 같은 값이면 재사용
  assert.equal(A([{ base: B, value: '#5576ee', count: 1 }], new Map([[B, '#3d5fdb'], [`${B}-2`, '#5576ee']]))['#5576ee'], `${B}-2`);
});

test('A.14 사다리 · inverse · 투명도 — subtle · subtler · subtlest(-2), L 같으면 strong, -a8 자리', () => {
  const lad = A([['#4b5563', 8], ['#7a7a7a', 5], ['#9ca3af', 2], ['#d1d5db', 1]].map(([value, count]) => ({ base: 'color/text/subtle', value, count, refHex: '#000000' })));
  assert.deepEqual(lad, { '#4b5563': 'color/text/subtle', '#7a7a7a': 'color/text/subtler', '#9ca3af': 'color/text/subtlest', '#d1d5db': 'color/text/subtlest-2' });
  // inverse 둘 — 이미 있는 inverse 값이 기준
  const inv = A([{ base: 'color/text/inverse', value: '#f5f5f5', count: 5 }], new Map([['color/text/inverse', '#ffffff']]));
  assert.equal(inv['#f5f5f5'], 'color/text/inverse-strong');
  // 투명도 단계(A.14b): 불투명 + 8% → N · N-subtle, 반투명만 → N
  assert.deepEqual(A([{ base: 'color/border/default', value: '#000000', count: 30 }, { base: 'color/border/default', value: '#000000@0.08', count: 12 }]), { '#000000': 'color/border/default', '#000000@0.08': 'color/border/default-subtle' });
  assert.deepEqual(A([{ base: 'color/border/default', value: '#000000@0.08', count: 12 }]), { '#000000@0.08': 'color/border/default' });
  // 파일 기본 이름이 반투명(같은 hex) → 불투명은 default-strong · 파일 subtle = X@50% + 새 불투명 X → subtle-strong
  assert.equal(A([{ base: 'color/border/default', value: '#000000', count: 1 }], new Map([['color/border/default', '#000000@0.08']]))['#000000'], 'color/border/default-strong');
  assert.equal(A([{ base: 'color/text/subtle', value: '#777777', count: 1, refHex: '#000000' }], new Map([['color/text/subtle', '#777777@0.5']]))['#777777'], 'color/text/subtle-strong');
});

test('A.14 가족 — 꼬리 말 표만, padding-x · -top-left · brand-bold는 가족 아님', () => {
  assert.equal(familyRe('spacing/card/padding', 'number').test('spacing/card/padding-x'), false);
  assert.equal(familyRe('spacing/card/padding', 'number').test('spacing/card/padding-lg'), true);
  assert.equal(familyRe('radius/card', 'number').test('radius/card-top-left'), false);
  assert.equal(familyRe('color/background/brand', 'chroma').test('color/background/brand-bold'), false);
  assert.equal(familyRe('color/background/brand', 'chroma').test('color/background/brand-red-subtle-a8-2'), true);
  assert.equal(familyRe('color/text/subtle', 'ladder').test('color/text/subtlest-2'), true);
  assert.equal(familyRe('color/text/subtle', 'ladder').test('color/text/strong'), false);
  assert.equal(colorRoleRef([{ hex: '#111111', count: 3 }, { hex: '#777777', count: 1 }]), '#111111');
});

test('A.14 연결 — 같은 값이어도 용도가 틀린 가족 변수는 쓰지 않고(순서 2) 새 이름은 차지를 피함 · createRole도 용도 확인', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 }], 16);
  const g = findVar(figma, 'Global', 'spacing/16');
  const sem = figma.variables.createVariableCollection('Semantic');
  const wrong = figma.variables.createVariable('spacing/gap', sem, 'FLOAT');
  wrong.setValueForMode(sem.defaultModeId, { type: 'VARIABLE_ALIAS', id: g.id });
  wrong.scopes = ['CORNER_RADIUS']; // 용도 틀림
  const frame = {
    type: 'FRAME', id: 'card', name: 'card', fills: [], layoutMode: 'VERTICAL', itemSpacing: 16, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0,
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', boundVariables: {}, setBoundVariable(f, v) { this.boundVariables[f] = { type: 'VARIABLE_ALIAS', id: v.id }; },
  };
  const dry = await bindSelection([frame], false);
  const c = dry.candidates.find((x) => x.field === 'itemSpacing');
  assert.ok(c, '간격 자리가 찾아진다');
  assert.notEqual(c.variableId, wrong.id, '용도 틀린 변수를 붙이지 않는다');
  assert.equal(c.variableName, 'spacing/gap-2', '같은 값이어도 용도가 틀린 이름은 차 있음 → {기본}-2');
  await bindSelection([frame]);
  const made = findVar(figma, 'Semantic', 'spacing/gap-2');
  assert.ok(made && made.scopes.includes('GAP'));
  assert.equal(frame.boundVariables.itemSpacing.id, made.id);
});

test('A.14 Global — 반 단계(#3D5FDB · #5576EE → 500 · 450), 가운데 단계 다툼, 끝은 -2, 반투명은 불투명 다음', () => {
  assert.deepEqual(nameColorsByHue(['#3d5fdb', '#5576ee']), ['color/indigo/500', 'color/indigo/450']);
  assert.deepEqual(nameColorsByHue(['#ffffff', '#fefefe']), ['color/gray/0', 'color/gray/0-2']);
  // 반투명만 있는 hex(뒤)는 불투명 hex가 단계 주인을 먼저 받는다
  const n = nameColorsByHue(['#5576ee', '#3d5fdb'], 1);
  assert.equal(n[0], 'color/indigo/500', '불투명 #5576EE가 주인');
  assert.equal(n[1], 'color/indigo/550');
  assert.equal(isExtractOnlyColorName('color/indigo/450'), true);
  assert.equal(isExtractOnlyColorName('color/indigo/500-2-a8'), true);
  assert.equal(isExtractOnlyColorName('color/indigo/400'), false);
  assert.equal(isExtractOnlyColorName('color/indigo/400-a8'), false);
});

test('A.14 Global 파일과 견주기 — 다른 값이면 반 단계 · 이번 실행 이름과 겹치지 않음 · 같은 값 재사용 · 예전 -2 재사용 · 팔레트 정수 단계는 재사용 안 함', () => {
  const R = (reqs, file) => Object.fromEntries([...resolveGlobalNames(reqs, new Map(file))].map(([k, v]) => [k, `${v.name}${v.reuse ? ' (reuse)' : ''}`]));
  // 파일 indigo/500 = 다른 값(#3d5fdb) → 새 #5576ee는 450, 이번 실행의 다른 토큰 450과 겹치면 되돌림
  assert.deepEqual(R([{ name: 'color/indigo/500', key: '#5576ee', hex: '#5576ee' }], [['color/indigo/500', { key: '#3d5fdb', hex: '#3d5fdb' }]]), { 'color/indigo/500': 'color/indigo/450' });
  assert.deepEqual(
    R([{ name: 'color/indigo/500', key: '#5576ee', hex: '#5576ee' }, { name: 'color/indigo/450', key: '#6a88f5', hex: '#6a88f5' }], [['color/indigo/500', { key: '#3d5fdb', hex: '#3d5fdb' }]]),
    { 'color/indigo/500': 'color/indigo/500-2', 'color/indigo/450': 'color/indigo/450' },
  );
  // 같은 이름 · 같은 값 → 재사용, 예전 -2 = 같은 값 → 재사용, 팔레트 정수 단계(다른 이름) → 재사용 안 함
  assert.deepEqual(R([{ name: 'color/indigo/500', key: '#3d5fdb', hex: '#3d5fdb' }], [['color/indigo/500', { key: '#3d5fdb', hex: '#3d5fdb' }]]), { 'color/indigo/500': 'color/indigo/500 (reuse)' });
  assert.deepEqual(R([{ name: 'color/indigo/450', key: '#5576ee', hex: '#5576ee' }], [['color/indigo/500-2', { key: '#5576ee', hex: '#5576ee' }]]), { 'color/indigo/450': 'color/indigo/500-2 (reuse)' });
  assert.deepEqual(R([{ name: 'color/indigo/450', key: '#5576ee', hex: '#5576ee' }], [['color/indigo/400', { key: '#5576ee', hex: '#5576ee' }]]), { 'color/indigo/450': 'color/indigo/450' });
  // 반투명은 hex 이름을 따라감 — 불투명이 예전 -2를 재사용하면 반투명은 그 이름 + -a8
  assert.deepEqual(
    R([{ name: 'color/indigo/450', key: '#5576ee', hex: '#5576ee' }, { name: 'color/indigo/450-a8', key: '#5576ee@0.08', hex: '#5576ee', alphaPct: 8 }], [['color/indigo/500-2', { key: '#5576ee', hex: '#5576ee' }]]),
    { 'color/indigo/450': 'color/indigo/500-2 (reuse)', 'color/indigo/450-a8': 'color/indigo/500-2-a8' },
  );
  // 이미 반 단계 이름이 파일에 다른 값 → 단계 이름 + -2 · 숫자는 이름 + -2
  assert.deepEqual(R([{ name: 'color/indigo/450', key: '#5576ee', hex: '#5576ee' }], [['color/indigo/450', { key: '#6a88f5', hex: '#6a88f5' }]]), { 'color/indigo/450': 'color/indigo/500-2' });
  assert.deepEqual(R([{ name: 'spacing/16', key: '16' }], [['spacing/16', { key: '15' }]]), { 'spacing/16': 'spacing/16-2' });
});

test('B.99 C2 재사용 예외 — 파일 color/gray/50 = #ECFDF3(옮기지 않음) · 새 이름 color/green/50은 같은 값의 새 Global(§2.9d)', () => {
  const r = resolveGlobalNames([{ name: 'color/green/50', key: '#ecfdf3', hex: '#ecfdf3' }], new Map([['color/gray/50', { key: '#ecfdf3', hex: '#ecfdf3' }]]));
  assert.deepEqual({ ...r.get('color/green/50') }.name, 'color/green/50');
  assert.ok(!r.get('color/green/50').reuse, '다른 계열의 이름은 재사용 안 함(받아들임)');
});

test('A.14 createTokens — 쓰임 있는 토큰은 같은 이름 · 다른 값을 덮지 않음(연결된 레이어 색 그대로) · 같은 값은 재사용 + 용도 합침 · 미리보기 = 실제', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'color/indigo/500', category: 'color', sources: ['fill'], value: '#3d5fdb', uses: [{ name: 'color/background', count: 1 }] }], 16);
  const old = findVar(figma, 'Global', 'color/indigo/500');
  const tok = { name: 'color/indigo/500', category: 'color', sources: ['stroke'], value: '#5576ee', uses: [{ name: 'color/border', count: 1 }] };
  const pv = await previewCreateTokens([tok], 16);
  assert.deepEqual(pv.tokenStates.get('color/indigo/500'), { state: 'new', varName: 'color/indigo/450' });
  const s = await createTokens([tok], 16);
  assert.equal(s.finalName.get('color/indigo/500'), 'color/indigo/450');
  assert.equal(rgbToHex(old.valuesByMode['mode:Global']), '#3d5fdb', '덮지 않는다');
  assert.equal(rgbToHex(findVar(figma, 'Global', 'color/indigo/450').valuesByMode['mode:Global']), '#5576ee');
  // 같은 값 · 다른 용도 → 재사용 + 용도 합침
  await createTokens([{ name: 'color/indigo/500', category: 'color', sources: ['stroke'], value: '#3d5fdb', uses: [{ name: 'color/border', count: 1 }] }], 16);
  assert.ok(old.scopes.includes('STROKE_COLOR') && old.scopes.some((x) => x.includes('FILL')), JSON.stringify(old.scopes));
  // 쓰임 없는 토큰(팔레트)은 지금처럼 이름으로 맞춤
  await createTokens([{ name: 'color/indigo/500', category: 'color', sources: ['fill'], value: '#111188' }], 16);
  assert.equal(rgbToHex(old.valuesByMode['mode:Global']), '#111188');
});

test('A.14 팔레트 정리 — 정수 단계만 지우고 추출 경로의 -n · 반 단계 · -a · gray 0은 남김', async () => {
  const figma = installFigma();
  await createTokens(['color/indigo/400', 'color/indigo/500', 'color/indigo/500-2', 'color/indigo/450', 'color/indigo/450-a8', 'color/gray/0'].map((name, i) => ({ name, category: 'color', sources: ['fill'], value: `#0000${(10 + i).toString(16).padStart(2, '0')}` })), 16);
  const removed = await prunePaletteColors(['color/indigo/500', 'color/gray/50']);
  assert.equal(removed, 1);
  assert.equal(findVar(figma, 'Global', 'color/indigo/400'), undefined);
  for (const n of ['color/indigo/500', 'color/indigo/500-2', 'color/indigo/450', 'color/indigo/450-a8', 'color/gray/0']) assert.ok(findVar(figma, 'Global', n), n);
});

test('A.14 createRole — 같은 Global을 가리켜도 용도가 새 역할 용도를 덮지 않으면 쓰지 않고 다음 -n', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 }], 16);
  const g = findVar(figma, 'Global', 'spacing/16');
  const sem = figma.variables.createVariableCollection('Semantic');
  const wrong = figma.variables.createVariable('spacing/gap', sem, 'FLOAT');
  wrong.setValueForMode(sem.defaultModeId, { type: 'VARIABLE_ALIAS', id: g.id });
  wrong.scopes = ['CORNER_RADIUS'];
  const v = await createRole({ name: 'spacing/gap', globalId: g.id, scopes: ['GAP'] }, g);
  assert.notEqual(v.id, wrong.id);
  assert.equal(v.name, 'spacing/gap-2');
  wrong.scopes = ['ALL_SCOPES'];
  const again = await createRole({ name: 'spacing/gap', globalId: g.id, scopes: ['GAP'] }, g);
  assert.equal(again.id, wrong.id, 'ALL_SCOPES면 덮는 것으로 본다');
});

/* ---------- ia-v3 A.14b — Semantic 투명도 단계 ---------- */

test('A.14b 투명도 단계 — 그림자 2% · 4% · 5% · 넷째는 -subtlest-2 · 말 겹침은 다른 색 자리 먼저 · 자리 되돌림 · 같은 값 · 옛 -a8 재사용 · inverse', () => {
  const S = 'color/shadow/default';
  assert.deepEqual(A([['#000000@0.02', 1], ['#000000@0.04', 4], ['#000000@0.05', 3]].map(([value, count]) => ({ base: S, value, count }))), {
    '#000000@0.04': S, '#000000@0.02': `${S}-subtle`, '#000000@0.05': `${S}-strong`,
  });
  const many = A([['#000000@0.1', 9], ['#000000@0.08', 1], ['#000000@0.06', 1], ['#000000@0.04', 1], ['#000000@0.02', 1]].map(([value, count]) => ({ base: S, value, count })));
  assert.equal(many['#000000@0.02'], `${S}-subtlest-2`);
  const B = 'color/background/brand';
  assert.deepEqual(A([['#3d5fdb', 9], ['#3d5fdb@0.5', 3], ['#5576ee', 2]].map(([value, count]) => ({ base: B, value, count }))), {
    '#3d5fdb': B, '#5576ee': `${B}-subtle`, '#3d5fdb@0.5': `${B}-subtler`,
  });
  const fb = A([['#4b5563', 8], ['#7a7a7a', 5], ['#9ca3af', 2], ['#d1d5db', 1], ['#d1d5db@0.5', 1]].map(([value, count]) => ({ base: 'color/text/subtle', value, count, refHex: '#000000' })));
  assert.equal(fb['#d1d5db'], 'color/text/subtlest-2');
  assert.equal(fb['#d1d5db@0.5'], 'color/text/subtlest-subtle-2');
  // 자리 기준과 같은 값 · 재사용 불가 → N-2
  assert.equal(A([{ base: S, value: '#000000@0.04', count: 1 }], new Map([[S, '#000000@0.04']]), { canReuse: () => false })['#000000@0.04'], `${S}-2`);
  // 예전 구현의 default-a8이 같은 값이면 재사용(가족)
  assert.equal(A([{ base: 'color/border/default', value: '#000000@0.08', count: 1 }], new Map([['color/border/default', '#000000'], ['color/border/default-a8', '#000000@0.08']]))['#000000@0.08'], 'color/border/default-a8');
  // inverse 반투명 → inverse-subtle
  assert.deepEqual(A([{ base: 'color/text/inverse', value: '#ffffff', count: 5 }, { base: 'color/text/inverse', value: '#ffffff@0.6', count: 1 }]), { '#ffffff': 'color/text/inverse', '#ffffff@0.6': 'color/text/inverse-subtle' });
  assert.equal(familyRe('color/border/default', 'default').test('color/border/default-subtle'), true);
  assert.equal(familyRe('color/border/default', 'default').test('color/border/default-a8'), true);
});

test('A.14b 만들기 경로 — createUsageRoles 그림자 2% · 4% · 5% → default · default-subtle · default-strong', async () => {
  const figma = installFigma();
  const tok = (a, count) => ({ name: `color/000000-a${Math.round(a * 100)}`, category: 'effectColor', sources: ['effectColor'], value: '#000000', alpha: a, uses: [{ name: 'color/shadow', count }] });
  const tokens = [tok(0.02, 1), tok(0.04, 4), tok(0.05, 3)];
  const s = await createTokens(tokens, 16);
  assert.equal(await createUsageRoles(tokens, false, s.globalOf, undefined, s.finalName), 3);
  for (const [name, a] of [['color/shadow/default', 4], ['color/shadow/default-subtle', 2], ['color/shadow/default-strong', 5]]) {
    assert.equal(roleTarget(figma, findVar(figma, 'Semantic', name).id), findVar(figma, 'Global', `color/000000-a${a}`).id, name);
  }
});

/* ---------- A.18 결함 4 — 소수 크기 텍스트 스타일은 건너뜀(§2.11 11번 "글자 크기도 정수만") ---------- */
const DEC = { name: 'heading/large', fontSize: 26.67, lineHeight: 40, letterSpacing: 1, family: 'Inter', style: 'Regular' };
const INT24 = { name: 'heading/medium', fontSize: 24, lineHeight: 36, letterSpacing: 0, family: 'Inter', style: 'Regular' };
const allVarNames = (figma) => figma._state.variables.map((v) => v.name);

test('A.18 ①② 앵커 없는 26.67 스펙 → 스타일 · 글자 크기 · 줄 높이 · 자간 변수 없음 · missDecimal 1, 같은 실행의 24는 지금처럼', async () => {
  const figma = installFigma();
  const r = await createSemanticTextStyles([DEC, INT24]);
  assert.equal(r.created, 1);
  assert.ok(!figma._state.textStyles.some((s) => s.name === 'heading/large'), '소수 스타일 없음');
  const names = allVarNames(figma);
  assert.ok(!names.includes('font-size/26_67') && !names.includes('font-size/heading/large'), JSON.stringify(names));
  assert.ok(!names.includes('line-height/heading/large') && !names.includes('letter-spacing/heading/large') && !names.includes('line-height/40') && !names.includes('letter-spacing/1'));
  assert.deepEqual(r.missing.filter((m) => m.includes('fraction')), ['heading/large: fractional font size, not created (26.67px)']);
  assert.equal(r.missing.length, 1);
  const st24 = figma._state.textStyles.find((s) => s.name === 'heading/medium');
  assert.ok(st24?.boundVariables.fontSize, '정수 스펙은 만들고 연결');
  assert.ok(findVar(figma, 'Global', 'font-size/24'));
  assert.deepEqual(r.styleIds, [st24.id]);
});

test('A.18 ③ 이름이 같은 스타일이 이미 있고 앵커 없는 스펙이 소수 → 그 스타일 값이 바뀌지 않음 · missDecimal 1', async () => {
  const figma = installFigma();
  const st = figma.createTextStyle();
  Object.assign(st, { name: 'heading/large', fontName: { family: 'Inter', style: 'Regular' }, fontSize: 28, lineHeight: { value: 40, unit: 'PIXELS' }, letterSpacing: { value: 0, unit: 'PIXELS' } });
  const r = await createSemanticTextStyles([DEC]);
  assert.equal(st.fontSize, 28);
  assert.equal(r.updated, 0);
  assert.equal(r.missing.filter((m) => m.includes('fraction')).length, 1);
});

test('A.18 ④⑤ 앵커된 26.67 스타일 → 이름 · 값 그대로(updated) · 글자 크기 변수 새로 만들지 않음 · missing 0, 앵커 없는 26.67 글자는 바로 연결로 아무 스타일도 받지 않음', async () => {
  const figma = installFigma();
  const st = figma.createTextStyle();
  Object.assign(st, { name: 'old-name', fontName: { family: 'Inter', style: 'Regular' }, fontSize: 26.67, lineHeight: { value: 40, unit: 'PIXELS' }, letterSpacing: { value: 0, unit: 'PIXELS' } });
  const r = await createSemanticTextStyles([{ ...DEC, name: 'old-name', boundStyleId: st.id, letterSpacing: 0 }]);
  assert.equal(r.updated, 1);
  assert.equal(st.fontSize, 26.67);
  assert.equal(st.name, 'old-name');
  assert.deepEqual(r.missing, []);
  assert.ok(!allVarNames(figma).some((n) => n.startsWith('font-size/')), JSON.stringify(allVarNames(figma)));
  assert.deepEqual(r.styleIds, [st.id]);
  const anchoredText = tsText('a', 26.67, { lineHeight: { unit: 'PIXELS', value: 40 } });
  registerNodes(figma, [anchoredText]);
  const ap = await applyRegisteredTextStyles([anchoredText], r.styleIds);
  assert.equal(ap.applied, 1, '앵커된 스타일은 지금처럼 붙는다');
  assert.equal(anchoredText.textStyleId, st.id);
  // ⑤ 앵커 없는 26.67(스타일을 만들지 않음)
  const figma2 = installFigma();
  const r2 = await createSemanticTextStyles([DEC]);
  const lone = tsText('lone', 26.67, { lineHeight: { unit: 'PIXELS', value: 40 }, letterSpacing: { unit: 'PIXELS', value: 1 } });
  registerNodes(figma2, [lone]);
  const ap2 = await applyRegisteredTextStyles([lone], r2.styleIds);
  assert.equal(ap2.applied, 0);
  assert.equal(lone.textStyleId, '');
});

test('A.18 ⑥ 이미 있는 font-size/26_67은 지우지 않는다', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'font-size/26_67', category: 'fontSize', sources: ['fontSize'], value: 26.67 }], 16);
  assert.ok(findVar(figma, 'Global', 'font-size/26_67'));
  await createSemanticTextStyles([DEC]);
  assert.ok(findVar(figma, 'Global', 'font-size/26_67'));
});

/* ---------- A.18 결함 1 — 인스턴스의 메인 컴포넌트 연결(ia-v3 §2.11 11번) ---------- */
const BLUE = '#0066ff';
const RED = '#ff0000';
const a18solid = (hex) => [{ type: 'SOLID', visible: true, color: rgbOf(hex) }];
const mkRect = (id, hex = BLUE, extra = {}) => ({ type: 'RECTANGLE', id, name: id, visible: true, fills: a18solid(hex), strokes: [], effects: [], ...extra });
const a18parentize = (n) => { for (const c of n.children ?? []) { c.parent = n; a18parentize(c); } return n; };
const A18PAGE = { type: 'PAGE', id: 'p2', name: 'Components' };
/** 메인 컴포넌트(다른 페이지) — kids는 메인 안 레이어. */
const mkMain = (id, kids, extra = {}) => { const m = a18parentize({ type: 'COMPONENT', id, name: id, visible: true, fills: [], strokes: [], effects: [], children: kids, ...extra }); if (!m.parent) m.parent = A18PAGE; return m; };
/** 인스턴스 — 안쪽은 메인 레이어의 복제(id 앞에 인스턴스 id). */
const mkInst = (id, main, extra = {}) => {
  const clone = (n) => { const o = { ...n, id: `${id}:${n.id}`, parent: null }; if (n.children) o.children = n.children.map(clone); else delete o.children; return o; };
  const kids = (main.children ?? []).map(clone);
  return a18parentize({ type: 'INSTANCE', id, name: id, visible: true, fills: [], strokes: [], effects: [], children: kids, getMainComponentAsync: async () => main, ...extra });
};
const a18Frame = (id, kids, extra = {}) => a18parentize({ type: 'FRAME', id, name: id, visible: true, fills: [], strokes: [], effects: [], layoutMode: 'NONE', children: kids, parent: { type: 'PAGE', id: 'p1', name: 'Page 1' }, ...extra });
const candIds = (res) => res.candidates.map((c) => `${c.nodeId}${c.mainId ? '@' + c.mainId : ''}`);
async function mainsWorld() {
  const figma = installFigma();
  await createTokens([{ name: 'color/0066ff', category: 'color', sources: ['fill'], value: BLUE }, { name: 'color/ff0000', category: 'color', sources: ['fill'], value: RED }], 16);
  return figma;
}

test('A.18 ① 선택 = 인스턴스 하나 → 찾기 후보는 메인 안 레이어(mainId) · 인스턴스 안쪽 후보 0 ② 같은 메인 인스턴스 3개 → mains 1', async () => {
  await mainsWorld();
  const M = mkMain('M', [mkRect('mr')]);
  const F = a18Frame('F', [mkInst('I1', M), mkInst('I2', M), mkInst('I3', M)]);
  const res = await bindSelection([F], false);
  assert.deepEqual(candIds(res), ['mr@M']);
  assert.deepEqual(res.mains, [{ id: 'M', name: 'M', page: 'Components' }]);
  assert.equal(res.reasons['instance-children'], 3, '인스턴스 안쪽은 지금처럼 센다');
});

test('A.18 ③ 메인 안 인스턴스 → 그 메인도(중첩) ④ 라이브러리 메인 → 후보 0 · library-main · instance-children 0(자식 없어도)', async () => {
  await mainsWorld();
  const N = mkMain('N', [mkRect('nr')]);
  const M = mkMain('M', [mkRect('mr'), mkInst('J', N)]);
  let res = await bindSelection([a18Frame('F', [mkInst('I', M)])], false);
  assert.deepEqual(res.mains.map((m) => m.id), ['M', 'N']);
  assert.deepEqual(candIds(res), ['mr@M', 'nr@N']);
  const R = mkMain('R', [mkRect('rr')], { remote: true });
  const R0 = mkMain('R0', [], { remote: true });
  res = await bindSelection([a18Frame('F2', [mkInst('L', R), a18parentize({ ...mkInst('L0', R0), children: [] })])], false);
  assert.deepEqual(candIds(res), []);
  assert.equal(res.reasons['library-main'], 2);
  assert.equal(res.reasons['instance-children'], undefined);
  assert.equal(res.mains, undefined);
});

test('A.18 ⑤ 메인이 목록 기준 안 → 두 번 걷지 않음 ⑤′ 목록 기준 루트가 메인 안쪽 → 그 레이어 후보 한 번(mainId 없음)', async () => {
  await mainsWorld();
  const M = a18parentize({ type: 'COMPONENT', id: 'M', name: 'M', visible: true, fills: [], strokes: [], effects: [], children: [mkRect('mr'), mkRect('mr2')] });
  const F = a18Frame('F', [M, mkInst('I', M)]);
  let res = await bindSelection([F], false);
  assert.deepEqual(candIds(res), ['mr', 'mr2']);
  assert.equal(res.mains, undefined);
  const M2 = mkMain('M2', [mkRect('a'), mkRect('b')]);
  const I2 = mkInst('I2', M2);
  const prog = [];
  res = await bindSelection([M2.children[0], I2], false, { onProgress: (d, t) => prog.push([d, t]) });
  assert.deepEqual(candIds(res), ['a', 'b@M2']);
  assert.deepEqual(prog.at(-1), [prog.at(-1)[1], prog.at(-1)[1]], '진행률 100%로 끝남');
});

test('A.18 ⑥ 변형 세트 — 변형 1개 인스턴스 → 변형 3개 모두 후보(mainId = 세트) · mains 1 ⑥′ 다른 변형 인스턴스 둘 → 여전히 1', async () => {
  await mainsWorld();
  const V = [1, 2, 3].map((k) => ({ type: 'COMPONENT', id: `V${k}`, name: `size=${k}`, visible: true, fills: [], strokes: [], effects: [], children: [mkRect(`v${k}r`)] }));
  const S = a18parentize({ type: 'COMPONENT_SET', id: 'S', name: 'Button', visible: true, children: V, parent: A18PAGE });
  let res = await bindSelection([a18Frame('F', [mkInst('I', V[0])])], false);
  assert.deepEqual(candIds(res), ['v1r@S', 'v2r@S', 'v3r@S']);
  assert.deepEqual(res.mains.map((m) => m.id), ['S']);
  res = await bindSelection([a18Frame('F', [mkInst('I', V[0]), mkInst('J', V[1])])], false);
  assert.equal(res.mains.length, 1);
  assert.equal(S.children.length, 3);
});

/* ---------- B.70 — 손볼 곳(소수 값 · 소수 크기 · 삭제된 변수)은 고른 프레임 안만(ia-v4 §4.1 "손볼 곳(s) · [보기]의 범위") ---------- */
const B68_DEL = { type: 'VARIABLE_ALIAS', id: 'VariableID:deleted' };
/** 삭제된 변수에 칠이 연결된 사각형(컬렉션을 지운 뒤 남은 잔상). */
const b68Del = (id) => mkRect(id, BLUE, { fills: [{ type: 'SOLID', visible: true, color: rgbOf(BLUE), boundVariables: { color: B68_DEL } }], boundVariables: { fills: [B68_DEL] } });
/** 소수 선 두께 사각형(손볼 곳 fraction). */
const b68Thin = (id) => ({ type: 'RECTANGLE', id, name: id, visible: true, fills: [], strokes: [{ type: 'SOLID', visible: true, color: { r: 0, g: 0, b: 0 } }], strokeWeight: 1.5, effects: [] });
async function b68World() {
  const figma = installFigma();
  await createTokens([{ name: 'color/0066ff', category: 'color', sources: ['fill'], value: BLUE }, { name: 'stroke-width/2', category: 'strokeWidth', sources: ['strokeWidth'], value: 2 }, { name: 'size/24', category: 'size', sources: ['size'], value: 24 }], 16);
  return figma;
}
const b68Del0 = (res) => !res.reasons['deleted-var'] && !res.counts?.['deleted-var'] && !res.skips.some((x) => x.reason === 'deleted-var');

test('B.70 ① 선택 밖 메인의 삭제된 연결 → 사유 · 종류별 수 · 건너뜀 목록에 없음 ② 같은 메인의 소수 선 두께(fraction — note 경로)도 없음(⑤) ⑤ 메인 단위 후보(mainId)는 그대로', async () => {
  await b68World();
  const M = mkMain('M', [b68Del('md'), b68Thin('mt'), mkRect('mr')]);
  const res = await bindSelection([a18Frame('F', [mkInst('I', M)])], false);
  assert.ok(b68Del0(res), JSON.stringify(res.reasons));
  assert.ok(b68Fix0(res), JSON.stringify(res.reasons));
  assert.deepEqual(candIds(res), ['mr@M']);
  assert.deepEqual(res.mains.map((m) => m.id), ['M']);
});

/** 소수 간격 오토레이아웃(손볼 곳 fraction — 걷기 뒤 resolveSlots 경로). */
const b68Gap = (id) => ({ ...alFrame(id, { itemSpacing: 12.5 }), visible: true, effects: [] });
/** 소수 폭 고정 프레임(손볼 곳 size-fraction — resolveSlots 경로). */
const b68Size = (id) => ({ ...alFrame(id, { layoutSizingHorizontal: 'FIXED', width: 23.5, height: 23.5, itemSpacing: 0, children: [vec(`${id}-v`)] }), visible: true, effects: [] });
/** 소수 글자 크기(손볼 곳 fraction — tryBindText → resolveSlots 경로). */
const b68Txt = (id) => s2Text(id, { fontSize: 13.5 });
/** 손볼 곳 사유 셋이 사유 · 종류별 수 · 건너뜀 목록 어디에도 없다. */
const b68Fix0 = (res) => ['fraction', 'size-fraction', 'deleted-var'].every((k) => !res.reasons[k] && !res.counts?.[k] && !res.skips.some((x) => x.reason === k));
const b68FixIds = (res) => res.skips.filter((x) => ['fraction', 'size-fraction', 'deleted-var'].includes(x.reason)).map((x) => `${x.nodeId}:${x.reason}`).sort();

test('B.70 ⑤ 선택 밖 메인의 소수 값(간격 · 선 두께) · 소수 크기 · 소수 글자 → 손볼 곳에 없음 · skipped는 그대로 · no-match · 후보는 그대로', async () => {
  await b68World();
  const kids = () => [b68Gap('g'), b68Thin('t'), b68Size('z'), b68Txt('x')];
  // 같은 레이어를 선택 루트 안에 두면 넷 다 센다(기준값)
  const base = await bindSelection([a18Frame('F0', kids())], false);
  assert.deepEqual(b68FixIds(base), ['g:fraction', 't:fraction', 'x:fraction', 'z:size-fraction']);
  const M = mkMain('M', [...kids(), mkRect('mr'), mkRect('mn', '#123456')]);
  const res = await bindSelection([a18Frame('F', [mkInst('I', M)])], false);
  assert.ok(b68Fix0(res), JSON.stringify(res.skips));
  // skipped는 그대로 — 자리 경로 소수(간격 · 크기 · 글자) 3곳은 손볼 곳에서 빠져도 skipped에 남는다(no-match를 뺀 나머지가 기준값과 같음)
  assert.equal(res.skipped - (res.reasons['no-match'] ?? 0), base.skipped - (base.reasons['no-match'] ?? 0));
  assert.ok(res.skips.some((x) => x.nodeId === 'mn' && x.reason === 'no-match'), '메인 단위의 no-match는 그대로');
  assert.deepEqual(candIds(res), ['mr@M']);
});

test('B.70 ⑤ 선택 루트 안 소수 값은 셈 · 메인이 목록 기준 안이면 셈 · 변형 하나 + 다른 변형 인스턴스 → 고른 변형 것만(회귀 위험 ⑧)', async () => {
  await b68World();
  const M = mkMain('M', [b68Gap('mg')]);
  let res = await bindSelection([a18Frame('F', [b68Gap('fg'), b68Txt('fx'), mkInst('I', M)])], false);
  assert.deepEqual(b68FixIds(res), ['fg:fraction', 'fx:fraction']);
  const M2 = a18parentize({ type: 'COMPONENT', id: 'M2', name: 'M2', visible: true, fills: [], strokes: [], effects: [], children: [b68Gap('m2g')] });
  res = await bindSelection([a18Frame('F2', [M2, mkInst('I2', M2)])], false);
  assert.deepEqual(b68FixIds(res), ['m2g:fraction']);
  const V = [1, 2].map((k) => ({ type: 'COMPONENT', id: `V${k}`, name: `size=${k}`, visible: true, fills: [], strokes: [], effects: [], children: [b68Gap(`v${k}g`), b68Thin(`v${k}t`)] }));
  a18parentize({ type: 'COMPONENT_SET', id: 'S', name: 'Button', visible: true, children: V, parent: A18PAGE });
  res = await bindSelection([V[0], mkInst('J', V[1])], false);
  assert.deepEqual(res.mains?.map((m) => m.id), ['S']);
  assert.deepEqual(b68FixIds(res), ['v1g:fraction', 'v1t:fraction']);
});

test('B.70 ⑤ 메인 안 중첩 인스턴스 루트 자리의 소수 값(선 두께 · 간격)도 없음 · 다음 찾기는 다시 셈', async () => {
  await b68World();
  const N = mkMain('N', [b68Gap('ng')]);
  const J = mkInst('J', N, { strokes: [{ type: 'SOLID', visible: true, color: { r: 0, g: 0, b: 0 } }], strokeWeight: 1.5, layoutMode: 'VERTICAL', primaryAxisAlignItems: 'MIN', layoutWrap: 'NO_WRAP', itemSpacing: 6.5, counterAxisSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' });
  const M = mkMain('M', [J]);
  let res = await bindSelection([a18Frame('F', [mkInst('I', M)])], false);
  assert.deepEqual(res.mains.map((m) => m.id), ['M', 'N']);
  assert.ok(b68Fix0(res), JSON.stringify(res.skips));
  res = await bindSelection([a18Frame('G', [b68Gap('gg')])], false);
  assert.deepEqual(b68FixIds(res), ['gg:fraction']);
});

test('B.70 ③ 선택 루트 안의 삭제된 연결 → 그대로 1 (같은 찾기에서 선택 밖 메인의 것은 빠짐)', async () => {
  await b68World();
  const M = mkMain('M', [b68Del('md')]);
  const res = await bindSelection([a18Frame('F', [b68Del('fd'), mkInst('I', M)])], false);
  assert.equal(res.reasons['deleted-var'], 1);
  assert.deepEqual(res.skips.filter((x) => x.reason === 'deleted-var').map((x) => x.nodeId), ['fd']);
});

test('B.70 ④ 메인이 목록 기준 안(선택 루트의 자손) → 그 삭제된 연결은 셈 ④″ 선택 루트 자신이 메인 → 셈', async () => {
  await b68World();
  const M = a18parentize({ type: 'COMPONENT', id: 'M', name: 'M', visible: true, fills: [], strokes: [], effects: [], children: [b68Del('md')] });
  let res = await bindSelection([a18Frame('F', [M, mkInst('I', M)])], false);
  assert.equal(res.mains, undefined);
  assert.deepEqual(res.skips.filter((x) => x.reason === 'deleted-var').map((x) => x.nodeId), ['md']);
  const M2 = mkMain('M2', [b68Del('m2d')]);
  res = await bindSelection([M2], false);
  assert.deepEqual(res.skips.filter((x) => x.reason === 'deleted-var').map((x) => x.nodeId), ['m2d']);
});

test('B.70 ④′ 목록 기준 루트가 메인 단위 안쪽(변형 하나 + 그 세트 다른 변형 인스턴스) → 고른 변형의 것은 셈 · 나머지 변형의 것은 없음', async () => {
  await b68World();
  const V = [1, 2].map((k) => ({ type: 'COMPONENT', id: `V${k}`, name: `size=${k}`, visible: true, fills: [], strokes: [], effects: [], children: [b68Del(`v${k}d`)] }));
  a18parentize({ type: 'COMPONENT_SET', id: 'S', name: 'Button', visible: true, children: V, parent: A18PAGE });
  const res = await bindSelection([V[0], mkInst('J', V[1])], false);
  assert.deepEqual(res.mains?.map((m) => m.id), ['S'], '세트가 메인 단위로 걸림');
  assert.deepEqual(res.skips.filter((x) => x.reason === 'deleted-var').map((x) => x.nodeId), ['v1d']);
  assert.equal(res.reasons['deleted-var'], 1);
});

test('B.70 ⑥ 메인 안 중첩 인스턴스 루트 자리 · 중첩 메인의 삭제된 연결도 싣지 않음 · 찾기 뒤 깃발이 남지 않음', async () => {
  await b68World();
  const N = mkMain('N', [b68Del('nd')]);
  const J = mkInst('J', N, { fills: [{ type: 'SOLID', visible: true, color: rgbOf(BLUE), boundVariables: { color: B68_DEL } }], boundVariables: { fills: [B68_DEL] } });
  const M = mkMain('M', [J]);
  let res = await bindSelection([a18Frame('F', [mkInst('I', M)])], false);
  assert.deepEqual(res.mains.map((m) => m.id), ['M', 'N']);
  assert.ok(b68Del0(res), JSON.stringify(res.skips));
  res = await bindSelection([a18Frame('G', [b68Del('gd')])], false); // 다음 찾기(메인 없음)는 다시 셈
  assert.equal(res.reasons['deleted-var'], 1);
});

test('A.18 ⑦ 숨긴 메인 → hidden ⑦′ 인스턴스 루트 칠이 메인 루트와 같으면 인스턴스 루트 후보 없음, 덮어쓴 다른 색은 그대로', async () => {
  await mainsWorld();
  const H = mkMain('H', [mkRect('hr')], { visible: false });
  let res = await bindSelection([a18Frame('F', [mkInst('I', H)])], false);
  assert.equal(res.mains, undefined);
  assert.ok(res.reasons.hidden >= 1);
  assert.deepEqual(candIds(res), []);
  const M = mkMain('M', [], { fills: a18solid(BLUE) });
  res = await bindSelection([a18Frame('F', [mkInst('Isame', M, { fills: a18solid(BLUE) }), mkInst('Idiff', M, { fills: a18solid(RED) })])], false);
  assert.deepEqual(candIds(res), ['Idiff', 'M@M']);
});

test('A.18 ⑦″ 숨긴 변형을 쓰는 인스턴스 → 세트는 걷고 그 변형은 hidden · 인스턴스 루트는 지금처럼 후보 · 진행률 분모 = 걷기 수', async () => {
  await mainsWorld();
  const V = [1, 2, 3].map((k) => ({ type: 'COMPONENT', id: `V${k}`, name: `v${k}`, visible: k !== 2, fills: a18solid(BLUE), strokes: [], effects: [], children: [mkRect(`v${k}r`)] }));
  a18parentize({ type: 'COMPONENT_SET', id: 'S', name: 'Set', visible: true, children: V, parent: A18PAGE });
  const prog = [];
  const res = await bindSelection([a18Frame('F', [mkInst('I', V[1], { fills: a18solid(BLUE) })])], false, { onProgress: (d, t) => prog.push([d, t]) });
  assert.deepEqual(res.mains.map((m) => m.id), ['S']);
  assert.ok(candIds(res).includes('I'), '숨긴 변형을 쓰는 인스턴스 루트는 값이 같아도 후보');
  assert.ok(!candIds(res).includes('v2r@S'));
  assert.ok(candIds(res).includes('v1r@S') && candIds(res).includes('v3r@S'));
  assert.ok(res.reasons.hidden >= 1);
  const [d, t] = prog.at(-1);
  assert.equal(d, t, `countNodes(${t})가 걷기 수(${d})와 같다`);
});

test('A.18 ⑧ 실제 연결 → 메인 레이어에 변수 · 인스턴스 쪽 덮어쓴 값 없음 · mainsBound 1 ⑨ 덮어쓴 채움은 그대로', async () => {
  await mainsWorld();
  const M = mkMain('M', [mkRect('mr')]);
  const I = mkInst('I', M);
  const J = mkInst('J', M);
  J.children[0].fills = a18solid(RED); // 덮어쓴 채움
  const res = await bindSelection([a18Frame('F', [I, J])], true);
  assert.ok(M.children[0].fills[0].boundVariables?.color, '메인 레이어에 변수');
  assert.equal(I.children[0].fills[0].boundVariables, undefined, '인스턴스 안쪽은 건드리지 않음');
  assert.equal(J.children[0].fills[0].boundVariables, undefined);
  assert.deepEqual(J.children[0].fills, a18solid(RED), '덮어쓴 채움 그대로');
  assert.deepEqual(res.mainsBound, ['M']);
});

test('A.18 ⑫ scanTextStyles · ⑩ planExistingTextStyles — 메인 루트를 더하면 메인 안 글자, 인스턴스 안쪽 글자는 instance', async () => {
  const figma = installFigma();
  const mt = tsText('mt', 16);
  const M = mkMain('M', [mt]);
  const I = mkInst('I', M);
  const mains = await collectLocalMains([a18Frame('F', [I])]);
  assert.equal(mains.units.length, 1);
  assert.ok(mains.mainOf.has('I'));
  const roots = [a18Frame('F', [I]), ...mains.units.flatMap((u) => u.roots)];
  const { samples } = await scanTextStyles(roots);
  assert.ok(samples.some((s) => s.id === 'mt'), '메인 안 글자 표본');
  await createSemanticTextStyles([BODY]);
  registerNodes(figma, [mt]);
  const plan = await planExistingTextStyles(roots);
  assert.deepEqual(plan.rows.flatMap((r) => r.nodeIds), ['mt']);
  assert.equal(plan.skipReasons.instance, 1);
});

test('A.18 ⑬ applyRegisteredTextStyles가 메인 안 글자에 스타일을 붙이고 appliedIds에 그 글자', async () => {
  const figma = installFigma();
  const r0 = await createSemanticTextStyles([BODY]);
  const mt = tsText('mt', 16);
  const M = mkMain('M', [mt]);
  registerNodes(figma, [mt]);
  const ap = await applyRegisteredTextStyles([M], r0.styleIds);
  assert.equal(ap.applied, 1);
  assert.deepEqual(ap.appliedIds, ['mt']);
});

test('A.18 ⑪ 추출이 메인 안 값을 뽑고 "인스턴스 안쪽" 건너뜀은 메인을 더하지 않은 인스턴스만', () => {
  installFigma();
  const M = mkMain('M', [mkRect('mr', '#123456')]);
  const I = mkInst('I', M);
  I.children[0].fills = []; // 인스턴스 쪽 값은 읽지 않는다
  const F = a18Frame('F', [I]);
  const covered = extractFromSelection([F, M], new Set(['I'])); // 주인 인자는 없어졌다(12.12 N-D1)
  assert.ok(covered.tokens.some((t) => t.value === '#123456'));
  const empty = extractFromSelection([a18Frame('G', [mkInst('L', mkMain('R', [mkRect('rr', '#654321')], { remote: true }))])]);
  assert.equal(empty.tokens.length, 0);
  assert.ok(empty.warnings.some((w) => w.includes('instance')), JSON.stringify(empty.warnings));
});

test('A.18 ⑧′ code.ts APPLY_SELECTED — 메인 안 글자에 텍스트 스타일만 붙여도 mainsBound 1 ⑧″ CREATE_TEXT_STYLES 바로 연결 끔 → mainsApplied 없음', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  await createSemanticTextStyles([BODY]);
  const body = figma._state.textStyles.find((s) => s.name === 'body');
  const mt = tsText('mt', 16);
  mkMain('M', [mt]);
  registerNodes(figma, [mt]);
  let out = await p.send({ type: 'APPLY_SELECTED', items: [], textStyles: [{ styleId: body.id, nodeIds: ['mt'], mainIds: ['M'] }], reqId: 3 });
  const ar = ofType(out, 'APPLY_RESULT')[0];
  assert.equal(ar.textStylesApplied, 1);
  assert.deepEqual(ar.mainsBound, ['M']);
  out = await p.send({ type: 'CREATE_TEXT_STYLES', styles: [{ ...BODY, name: 'body2', fontSize: 17 }] });
  const tr = ofType(out, 'TEXT_STYLES_RESULT')[0];
  assert.equal(tr.mainsApplied, undefined);
  assert.equal(tr.applied, undefined);
});

/* ---------- docs/unused-vars.md — 안 쓰는 변수 찾기 ---------- */

test('unused 판정 — 직접 · 따라가기 · 순환 · 모드별 별칭 · 원격 대상 무시 · none / chain', () => {
  const vars = [
    { id: 'S1', targets: ['G1'] }, // 레이어가 씀 → G1도 쓰임
    { id: 'G1', targets: [] },
    { id: 'S2', targets: ['G2'] }, // 안 씀 → S2 none, G2 chain
    { id: 'G2', targets: [] },
    { id: 'D1', targets: ['G3', 'G4'] }, // 모드별로 다른 대상 — 쓰이면 둘 다 쓰임
    { id: 'G3', targets: [] },
    { id: 'G4', targets: [] },
    { id: 'A', targets: ['B'] }, // 순환
    { id: 'B', targets: ['A'] },
    { id: 'R', targets: ['remote:x'] }, // 원격 대상은 그래프 밖
    { id: 'Z', targets: [] },
  ];
  const k = judgeUnused(vars, new Set(['S1', 'D1', 'remote:y']));
  assert.deepEqual(Object.fromEntries(k), { S2: 'none', G2: 'chain', A: 'chain', B: 'chain', R: 'none', Z: 'none' });
});

test('unused 깊이 훑기 — 별칭 객체 · variableId · 그라디언트 · 효과 숫자 · componentProperties · 게터 예외', () => {
  const ids = new Set();
  const throwing = {};
  Object.defineProperty(throwing, 'bad', { enumerable: true, get() { throw new Error('nope'); } });
  collectAliasIds({
    fills: [{ type: 'GRADIENT_LINEAR', gradientStops: [{ boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'g1' } } }] }],
    effects: [{ boundVariables: { radius: { type: 'VARIABLE_ALIAS', id: 'e1' }, offsetX: { type: 'VARIABLE_ALIAS', id: 'e2' } } }],
    componentProperties: { 'Label#1': { boundVariables: { value: { type: 'VARIABLE_ALIAS', id: 'cp1' } } } },
    reactions: [{ actions: [{ type: 'CONDITIONAL', conditionalBlocks: [{ actions: [{ type: 'SET_VARIABLE', variableId: 'r1' }] }] }] }],
    throwing,
  }, ids);
  assert.deepEqual([...ids].sort(), ['cp1', 'e1', 'e2', 'g1', 'r1']);
});

function unusedFile(figma) {
  const g = figma.variables.createVariableCollection('Global');
  const s = figma.variables.createVariableCollection('Semantic');
  const mk = (col, name, val) => { const v = figma.variables.createVariable(name, col, 'COLOR'); v.setValueForMode(col.defaultModeId, val); return v; };
  const g1 = mk(g, 'color/gray/900', { r: 0, g: 0, b: 0, a: 1 });
  const g2 = mk(g, 'color/gray/300', { r: 0.8, g: 0.8, b: 0.8, a: 1 });
  const g3 = mk(g, 'color/gray/100', { r: 0.95, g: 0.95, b: 0.95, a: 1 });
  const s1 = mk(s, 'color/text/default', { type: 'VARIABLE_ALIAS', id: g1.id });
  const s2 = mk(s, 'color/text/subtlest', { type: 'VARIABLE_ALIAS', id: g2.id });
  const hidden = { type: 'RECTANGLE', id: 'h', name: 'h', visible: false, fills: [{ type: 'SOLID', visible: false, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: g3.id } } }] };
  const text = { type: 'TEXT', id: 't', name: 't', fills: [{ type: 'SOLID', boundVariables: { color: { type: 'VARIABLE_ALIAS', id: s1.id } } }] };
  const frame = { type: 'FRAME', id: 'f', name: 'f', children: [text, hidden] };
  figma.root = { children: [{ type: 'PAGE', id: 'p1', name: 'Page 1', children: [frame] }, { type: 'PAGE', id: 'p2', name: 'Page 2', children: [] }] };
  figma.loadAllPagesAsync = async () => {};
  return { g1, g2, g3, s1, s2, text };
}

test('unused 읽기 — 숨긴 레이어의 숨긴 칠하기도 쓰임, 안 쓰는 Semantic이 가리키는 Global은 chain, 진행 · 취소', async () => {
  const figma = installFigma();
  const f = unusedFile(figma);
  const prog = [];
  const r = await scanUnusedVariables({ onProgress: (d, t) => prog.push([d, t]) });
  assert.deepEqual(r.items.map((x) => [x.id, x.kind]).sort(), [[f.g2.id, 'chain'], [f.s2.id, 'none']].sort());
  assert.equal(r.pages, 2);
  assert.equal(r.layers, 3);
  assert.deepEqual(prog, [[0, 0], [1, 2], [2, 2]]);
  const c = await scanUnusedVariables({ cancelled: () => true });
  assert.equal(c.cancelled, true);
});

test('unused 지우기 — 다시 읽어 그 사이 쓰이기 시작한 변수 · 쓰이게 된 변수가 가리키는 켠 변수는 건너뜀, 이미 지워진 것도 건너뜀', async () => {
  const figma = installFigma();
  const f = unusedFile(figma);
  // 읽은 뒤 사용자가 s2를 레이어에 붙였다 → s2와 그것이 가리키는 g2 둘 다 건너뜀
  f.text.fills = [...f.text.fills, { type: 'SOLID', boundVariables: { color: { type: 'VARIABLE_ALIAS', id: f.s2.id } } }];
  const r = await deleteUnusedVariables([f.s2.id, f.g2.id, 'gone']);
  assert.deepEqual(r, { deleted: 0, skipped: 3, failed: 0, cancelled: false });
  // 다시 떼면 지워진다
  f.text.fills = f.text.fills.slice(0, 1);
  const r2 = await deleteUnusedVariables([f.s2.id, f.g2.id]);
  assert.equal(r2.deleted, 2);
  assert.equal(figma._state.variables.some((v) => v.id === f.s2.id), false);
  // 다시 확인 중 취소 → 지우지 않음
  const r3 = await deleteUnusedVariables([f.g3.id], { cancelled: () => true });
  assert.equal(r3.cancelled, true);
});

test('unused 지우기 — remove 실패는 못 지움으로 세고 나머지는 지운다', async () => {
  const figma = installFigma();
  const f = unusedFile(figma);
  f.s2.remove = () => { throw new Error('locked'); };
  const r = await deleteUnusedVariables([f.s2.id, f.g2.id]);
  assert.deepEqual(r, { deleted: 1, skipped: 0, failed: 1, cancelled: false });
});

test('code.ts — SCAN_UNUSED_VARS → 진행 · UNUSED_VARS, DELETE_VARIABLES → 지운 것 있을 때만 ⌘Z 한 번, CANCEL op unused는 찾기 플래그와 따로', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  const f = unusedFile(figma);
  let out = await p.send({ type: 'SCAN_UNUSED_VARS', reqId: 4 });
  const u = ofType(out, 'UNUSED_VARS')[0];
  assert.equal(u.reqId, 4);
  assert.deepEqual(u.items.map((x) => x.id).sort(), [f.g2.id, f.s2.id].sort());
  assert.ok(ofType(out, 'PROGRESS').every((x) => x.op === 'unused'));
  const before = figma._undo ?? 0;
  out = await p.send({ type: 'DELETE_VARIABLES', reqId: 5, ids: ['gone'] });
  assert.deepEqual(ofType(out, 'VARIABLES_DELETED')[0], { type: 'VARIABLES_DELETED', reqId: 5, deleted: 0, skipped: 1, failed: 0 });
  assert.equal(figma._undo ?? 0, before, '지운 것이 없으면 commitUndo 안 함');
  await p.send({ type: 'CANCEL', op: 'unused' }); // 남은 플래그는 다음 요청이 지운다
  out = await p.send({ type: 'DELETE_VARIABLES', reqId: 6, ids: [f.s2.id] });
  assert.equal(ofType(out, 'VARIABLES_DELETED')[0].deleted, 1);
  assert.equal((figma._undo ?? 0) - before, 1);
});

/* ---------- 역할 세분화 1차 (IA v4 §4.4 · B.24, 2026-11-18) ---------- */
const vis = [{ type: 'SOLID', visible: true }];
const imgFill = [{ type: 'IMAGE', visible: true }];
const T = (id, ch, extra = {}) => ({ type: 'TEXT', id, name: ch, characters: ch, width: 40, height: 20, ...extra });
const V = (id, extra = {}) => ({ type: 'VECTOR', id, name: 'Vector', width: 12, height: 12, ...extra });
const withPd = (n, pd = {}) => {
  const store = new Map(Object.entries(pd));
  n.getPluginData = (k) => store.get(k) ?? '';
  n.setPluginData = (k, v) => store.set(k, v);
  n._pd = store;
  return n;
};
/** 루트(보존) 아래 card 맥락에 노드를 넣어 돌린다. */
async function inCard(child, extraKids = []) {
  const card = { type: 'FRAME', id: 'card', name: 'Frame 1', cornerRadius: 12, fills: vis, width: 300, height: 400,
    children: [child, T('title', 'Title'), ...extraKids] };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', width: 800, height: 800, children: [card] };
  return renameSelection([root], { apply: true, maxDepth: 5 });
}

test('B.24 ① 아이콘 프레임 — 모양 이름 그대로 · 자동/전 정리 이름은 {맥락}-icon · 안은 정리 안 함', async () => {
  installFigma();
  const mk = (name, pd) => withPd({ type: 'FRAME', id: 'ic', name, width: 28, height: 28, children: [V('v1')] }, pd);
  // 모양 이름 → 그대로(바꿀 줄 아님), dsRole icon 기록, 남아 있던 dsNameKey 지움
  let ic = mk('arrow_left', { dsNameKey: 'dsl-arrow_left' });
  let r = await inCard(ic);
  assert.ok(!r.changes.some((c) => c.id === 'ic'));
  assert.equal(ic._pd.get('dsRole'), 'icon');
  assert.equal(ic._pd.get('dsNameKey') ?? '', '');
  assert.ok(!r.nodes.some((n) => n.id === 'v1'), '안쪽 벡터는 트리에 없음');
  // 자동 이름 · 구조 폴백 · Icon → card-icon
  for (const name of ['Frame 12', 'container', 'Icon']) {
    ic = mk(name);
    r = await inCard(ic);
    assert.equal(r.changes.find((c) => c.id === 'ic')?.after, 'card-icon', name);
  }
  // 전에 붙인 이름 ⓑ: list-item + dsRole item → card-icon
  ic = mk('list-item', { dsRole: 'item' });
  r = await inCard(ic);
  assert.equal(r.changes.find((c) => c.id === 'ic')?.after, 'card-icon');
  // 사람 이름(dsRole 없음)은 그대로
  for (const name of ['image', 'logo', 'leading-icon']) {
    ic = mk(name);
    r = await inCard(ic);
    assert.ok(!r.changes.some((c) => c.id === 'ic'), name);
  }
  // search-icon은 두 번 정리해도 그대로(멱등)
  ic = mk('search-icon');
  await inCard(ic);
  r = await inCard(ic);
  assert.ok(!r.changes.some((c) => c.id === 'ic'));
  // list 직속이어도 icon(item 아님)
  const list = { type: 'FRAME', id: 'list', name: 'Frame 3', layoutMode: 'HORIZONTAL', width: 100, height: 28,
    children: [0, 1, 2].map((i) => ({ type: 'FRAME', id: `li${i}`, name: `Frame ${20 + i}`, width: 28, height: 28, children: [V(`lv${i}`)] })) };
  r = await renameSelection([{ type: 'FRAME', id: 'root', name: 'Frame 0', width: 800, height: 800, children: [list] }], { apply: false, maxDepth: 5 });
  assert.equal(r.changes.find((c) => c.id === 'li0')?.after, 'list-icon');
  // LINE만 담은 프레임은 아이콘 프레임 아님
  const lineWrap = { type: 'FRAME', id: 'lw', name: 'Frame 9', width: 20, height: 2, children: [{ type: 'LINE', id: 'ln', name: 'Line 1', width: 20, height: 0, strokes: vis }] };
  r = await inCard(lineWrap);
  assert.notEqual(r.changes.find((c) => c.id === 'lw')?.after, 'card-icon');
});

test('B.24 ① 루트 접두사 이름 bk-header-icon + dsRole icon → 맥락 + icon', async () => {
  installFigma();
  const ic = withPd({ type: 'FRAME', id: 'ic', name: 'bk-header-icon', width: 24, height: 24, children: [V('v')] }, { dsRole: 'icon' });
  const header = { type: 'FRAME', id: 'hd', name: 'Frame 2', layoutMode: 'VERTICAL', width: 1440, height: 80, children: [
    { type: 'FRAME', id: 'row', name: 'Frame 5', layoutMode: 'HORIZONTAL', x: 0, width: 1440, height: 40, children: [ic] }] };
  const body = { type: 'FRAME', id: 'body', name: 'Frame 9', layoutMode: 'VERTICAL', width: 1440, height: 4000, children: [V('bv')] };
  const page = { type: 'FRAME', id: 'page', name: 'PC_main_BK', layoutMode: 'VERTICAL', width: 1440, height: 4080, children: [header, body] };
  const r = await renameSelection([page], { apply: false, maxDepth: 5 });
  assert.equal(r.changes.find((c) => c.id === 'ic')?.after, 'header-icon');
});

test('B.24 ② 글자 버튼 — 숨긴 앞뒤 아이콘 + 글자 1개 → button · list/nav 직속은 item · 줄바꿈은 아님 · 모바일 상단 바는 header', async () => {
  installFigma();
  const btn = (id, ch = '더보기') => ({ type: 'FRAME', id, name: 'button', layoutMode: 'HORIZONTAL', width: 160, height: 48, children: [
    { type: 'FRAME', id: `${id}-l`, name: 'arrow_left', visible: false, width: 20, height: 20, children: [V(`${id}-lv`)] },
    T(`${id}-t`, ch),
    { type: 'FRAME', id: `${id}-r`, name: 'arro_right', visible: false, width: 20, height: 20, children: [V(`${id}-rv`)] },
  ] });
  // 픽스처 이름이 `button`(힌트 낱말)이라 이름은 그대로 두고 역할 button만 기록한다(B.28 이름 힌트 — 전에는 card-button)
  const roleOf = (r, id) => r.nodes.find((n) => n.id === id)?.role;
  let r = await inCard(btn('b'));
  assert.ok(!r.changes.some((c) => c.id === 'b'));
  assert.equal(roleOf(r, 'b'), 'button');
  r = await inCard(btn('b2', '두 줄\n글자'));
  assert.notEqual(r.changes.find((c) => c.id === 'b2')?.after, 'card-button');
  const list = { type: 'FRAME', id: 'list', name: 'Frame 3', layoutMode: 'HORIZONTAL', width: 500, height: 48, children: [btn('x1'), btn('x2'), btn('x3')] };
  r = await renameSelection([{ type: 'FRAME', id: 'root', name: 'Frame 0', width: 800, height: 800, children: [list] }], { apply: false, maxDepth: 5 });
  // 깊이 1 가로 글자 칸 줄은 지금 규칙상 nav일 수 있다 — 어느 쪽이든 직속은 item(A2를 쓰지 않음)
  assert.ok(['list', 'nav'].includes(r.changes.find((c) => c.id === 'list')?.after));
  // 직속 판정은 item(A2를 쓰지 않음) — 약한 판정이라 이름 힌트 button이 덮어 이름 그대로(B.28 — 전에는 list/nav-item)
  assert.ok(!r.changes.some((c) => c.id === 'x1'));
  assert.equal(roleOf(r, 'x1'), 'button');
  // 모바일 화면 깊이 1 상단 바
  const bar = { type: 'FRAME', id: 'bar', name: 'Frame 2', layoutMode: 'HORIZONTAL', width: 375, height: 56, children: [
    { type: 'FRAME', id: 'bk', name: 'back', width: 24, height: 24, children: [V('bkv')] }, T('ttl', '설정'),
    { type: 'FRAME', id: 'mn', name: 'menu', width: 24, height: 24, children: [V('mnv')] }] };
  const content = { type: 'FRAME', id: 'ct', name: 'Frame 3', layoutMode: 'VERTICAL', width: 375, height: 700, children: [V('cv')] };
  const tab = { type: 'FRAME', id: 'tb', name: 'Frame 4', layoutMode: 'VERTICAL', width: 375, height: 56, children: [V('tv')] };
  const screen = { type: 'FRAME', id: 'scr', name: 'Frame 1', layoutMode: 'VERTICAL', width: 375, height: 812, children: [bar, content, tab] };
  r = await renameSelection([screen], { apply: false, maxDepth: 5 });
  assert.equal(r.changes.find((c) => c.id === 'bar')?.after, 'header');
});

test('B.24 ③ [제목 + 큰 목록 + 테두리 버튼] 섹션은 field 아님 · [라벨 + 입력 상자]는 field (rename)', async () => {
  installFigma();
  const item = (i) => ({ type: 'FRAME', id: `p${i}`, name: `Frame ${30 + i}`, width: 292, height: 490, children: [T(`pt${i}`, 'x')] });
  const list = { type: 'FRAME', id: 'lst', name: '3타입', layoutMode: 'HORIZONTAL', width: 1264, height: 490, children: [item(0), item(1), item(2)] };
  const more = { type: 'FRAME', id: 'more', name: 'button', layoutMode: 'HORIZONTAL', width: 248, height: 48, strokes: vis, children: [T('mt', '더보기')] };
  const sec = { type: 'FRAME', id: 'sec', name: '#새로', layoutMode: 'VERTICAL', width: 2182, height: 881, children: [T('st', '새로 나왔어요!', { fontSize: 36, width: 220, height: 47 }), list, more] };
  const r = await renameSelection([{ type: 'FRAME', id: 'root', name: 'Frame 0', width: 2182, height: 3000, children: [sec] }], { apply: false, maxDepth: 5 });
  const a = new Map(r.changes.map((c) => [c.id, c.after]));
  assert.notEqual(a.get('sec'), 'field');
  assert.ok(!String(a.get('lst')).startsWith('field'));
  assert.ok(!String(a.get('more')).startsWith('field'));
  const field = { type: 'FRAME', id: 'fd', name: 'Frame 1', layoutMode: 'VERTICAL', width: 300, height: 70, children: [
    T('lb', 'Email'), { type: 'FRAME', id: 'in', name: 'Frame 2', width: 300, height: 44, strokes: vis, children: [T('ph', 'you@x')] }] };
  const r2 = await renameSelection([{ type: 'FRAME', id: 'root', name: 'Frame 0', width: 800, height: 800, children: [field] }], { apply: false, maxDepth: 5 });
  assert.equal(r2.changes.find((c) => c.id === 'fd')?.after, 'field');
  // 실기 2: [두 줄 안내 글 + 76×30 테두리 버튼] → field 아님, 버튼은 button
  const app = { type: 'FRAME', id: 'app', name: 'Frame 29', layoutMode: 'VERTICAL', width: 151, height: 70, children: [
    T('desc', '일상구독 앱을 다운받고\n다양한 혜택을 만나보세요.', { width: 135, height: 32 }),
    { type: 'FRAME', id: 'ab', name: 'button', layoutMode: 'HORIZONTAL', width: 76, height: 30, cornerRadius: 4, strokes: vis, paddingLeft: 8, paddingRight: 8, children: [
      { type: 'FRAME', id: 'abl', name: 'arrow_left', visible: false, width: 12, height: 12, children: [V('ablv')] },
      T('abt', '앱다운로드'),
      { type: 'FRAME', id: 'abr', name: 'arro_right', visible: false, width: 12, height: 12, children: [V('abrv')] }] }] };
  const r3 = await inCard(app);
  const a3 = new Map(r3.changes.map((c) => [c.id, c.after]));
  assert.ok(!String(a3.get('app')).endsWith('field'), a3.get('app'));
  // 이름 `button` + 글자 버튼 판정 button → 이름 그대로(B.28 이름 힌트 r === h — 전에는 card-button)
  assert.ok(!a3.has('ab'));
  assert.equal(r3.nodes.find((n) => n.id === 'ab')?.role, 'button');
});

test('B.24 ④ 헤더 오른쪽 0번 묶음은 logo 아님 · 레이어 순서가 뒤집혀도 actions는 가장 오른쪽', async () => {
  installFigma();
  const links = { type: 'FRAME', id: 'links', name: 'Frame 4', // 실기 이름 top-inner — S-2b 뒤 사람 이름은 그대로라 판정을 보려고 기본명으로
    layoutMode: 'HORIZONTAL', x: 1412, width: 188, height: 24, children: [T('l1', '로그인'), T('l2', '회원가입')] };
  const logo = { type: 'FRAME', id: 'logo', name: 'Frame 6', x: 320, width: 130, height: 40, children: [V('lv', { width: 120, height: 40 })] };
  const row = { type: 'FRAME', id: 'row', name: 'Frame 5', x: 0, width: 1920, height: 40, children: [links, logo] };
  const header = { type: 'FRAME', id: 'hd', name: 'Frame 2', layoutMode: 'VERTICAL', width: 1920, height: 150, children: [row] };
  const body = { type: 'FRAME', id: 'body', name: 'Frame 9', layoutMode: 'VERTICAL', width: 1920, height: 4000, children: [V('bv')] };
  const page = { type: 'FRAME', id: 'page', name: 'Frame 1', layoutMode: 'VERTICAL', width: 1920, height: 4150, children: [header, body] };
  const r = await renameSelection([page], { apply: false, maxDepth: 5 });
  const a = new Map(r.changes.map((c) => [c.id, c.after]));
  assert.notEqual(a.get('links'), 'header-logo');
  assert.equal(a.get('links'), 'header-actions'); // 가장 오른쪽 + 글자 2개
  assert.equal(a.get('logo'), 'header-logo'); // 가장 왼쪽 · 왼쪽 1/3
});

test('B.24 ⑤ row — 이름표 + 값 나란히 · 좁으면 아님 · 값 글자 3개 이상이면 아님 · 페이지 번호 아님', async () => {
  installFigma();
  const price = { type: 'INSTANCE', id: 'pv', name: '금액', x: 228, y: 0, width: 124, height: 23, children: [T('pvt', '9,999원')] };
  // 실기 이름 '구독'(S-2b 뒤 사람 이름 그대로) — 판정을 보려고 기본명
  const row = { type: 'FRAME', id: 'row', name: 'Frame 3', width: 352, height: 28, children: [T('lab', '구독', { x: 0, y: 2 }), price] };
  let r = await inCard(row);
  assert.equal(r.changes.find((c) => c.id === 'row')?.after, 'card-row');
  const narrow = { type: 'FRAME', id: 'nr', name: 'Frame 5', width: 60, height: 28, children: [T('a', '구독', { x: 0, y: 0 }), T('b', '1', { x: 40, y: 0 })] };
  r = await inCard(narrow);
  assert.notEqual(r.changes.find((c) => c.id === 'nr')?.after, 'card-row');
  const big = { type: 'FRAME', id: 'bg', name: 'Frame 6', width: 400, height: 40, children: [T('c', '메뉴', { x: 0, y: 0 }),
    { type: 'FRAME', id: 'nav3', name: 'Frame 7', x: 100, y: 0, width: 300, height: 40, children: [T('d1', 'a'), T('d2', 'b'), T('d3', 'c')] }] };
  r = await inCard(big);
  assert.notEqual(r.changes.find((c) => c.id === 'bg')?.after, 'card-row');
  const pg = { type: 'FRAME', id: 'pg', name: 'swiper-num', layoutMode: 'HORIZONTAL', width: 60, height: 20, children: [T('p1', '01'), T('p2', '/ 03')] };
  r = await inCard(pg);
  assert.ok(!['card-row', 'card-text-group'].includes(r.changes.find((c) => c.id === 'pg')?.after));
});

test('B.24 ⑥ text-group — 글자 2개 세로 · 가로 3개(오토레이아웃 · 자유 배치)는 아님', async () => {
  installFigma();
  // 실기 이름 '상품명'(S-2b 뒤 그대로) — 기본명으로
  const tg = { type: 'FRAME', id: 'tg', name: 'Frame 3', layoutMode: 'VERTICAL', width: 292, height: 42, children: [T('b', 'Vipp'), T('n', '소파')] };
  let r = await inCard(tg);
  assert.equal(r.changes.find((c) => c.id === 'tg')?.after, 'card-text-group');
  const h3 = { type: 'FRAME', id: 'h3', name: 'menu', layoutMode: 'HORIZONTAL', width: 300, height: 20, children: [T('a', 'A'), T('b2', 'B'), T('c', 'C')] };
  r = await inCard(h3);
  assert.notEqual(r.changes.find((c) => c.id === 'h3')?.after, 'card-text-group');
  const free3 = { type: 'FRAME', id: 'f3', name: 'menu', width: 300, height: 20, children: [T('x', 'A', { x: 0, y: 0 }), T('y', 'B', { x: 100, y: 0 }), T('z', 'C', { x: 200, y: 0 })] };
  r = await inCard(free3);
  assert.notEqual(r.changes.find((c) => c.id === 'f3')?.after, 'card-text-group');
});

test('B.24 ⑦ media — 사진 + 아이콘 프레임 · 원형 사진만이면 아님', async () => {
  installFigma();
  // 실기 이름 img_box(S-2b 뒤 사람 이름 그대로) — 기본명으로
  const box = { type: 'FRAME', id: 'box', name: 'Frame 3', width: 292, height: 292, children: [
    { type: 'RECTANGLE', id: 'ph', name: 'image 18', width: 292, height: 292, fills: imgFill },
    { type: 'FRAME', id: 'ht', name: 'heart', width: 28, height: 28, children: [V('hv')] }] };
  let r = await inCard(box);
  const a = new Map(r.changes.map((c) => [c.id, c.after]));
  assert.equal(a.get('box'), 'card-media');
  assert.ok(!a.has('ht'), 'heart는 모양 이름 그대로');
  const av = { type: 'FRAME', id: 'av', name: 'Frame 4', width: 40, height: 40, children: [{ type: 'ELLIPSE', id: 'e', name: 'Ellipse 1', width: 40, height: 40, fills: imgFill }] };
  r = await inCard(av);
  assert.notEqual(r.changes.find((c) => c.id === 'av')?.after, 'card-media');
  // 글자를 얹은 사진 배너를 담은 줄은 media 아님
  const strip = { type: 'FRAME', id: 'strip', name: 'main-visual', layoutMode: 'HORIZONTAL', width: 1920, height: 700, children: [
    { type: 'FRAME', id: 'bn', name: 'Banner_01', width: 1280, height: 700, fills: imgFill, children: [T('bt', 'Galaxy')] }] };
  r = await inCard(strip);
  assert.notEqual(r.changes.find((c) => c.id === 'strip')?.after, 'card-media');
});

test('B.24 ⑧ 앞 판정(list 직속 → item)이 붙던 노드는 B1–B3 조건이어도 그대로', async () => {
  installFigma();
  const it = (i) => ({ type: 'FRAME', id: `it${i}`, name: `Frame ${i}`, layoutMode: 'VERTICAL', width: 100, height: 40, children: [T(`a${i}`, 'x'), T(`b${i}`, 'y')] });
  const list = { type: 'FRAME', id: 'list', name: 'Frame 3', layoutMode: 'HORIZONTAL', width: 320, height: 40, children: [it(0), it(1), it(2)] };
  const r = await renameSelection([{ type: 'FRAME', id: 'root', name: 'Frame 0', width: 800, height: 800, children: [list] }], { apply: false, maxDepth: 5 });
  assert.match(r.changes.find((c) => c.id === 'it0')?.after, /^(list|nav)-item$/); // text-group이 아니라 item
});

test('B.24 ⑨–⑬ 맥락 통과 · 판넬 역할 되읽기 · 접두사 · 쓰임 주인 · 토큰 맥락', async () => {
  installFigma();
  // ⑨ card > media > 사진 → 사진 이름은 지금과 같음(card-image)
  const box = { type: 'FRAME', id: 'box', name: 'img', width: 300, height: 200, children: [{ type: 'RECTANGLE', id: 'ph', name: 'image', width: 300, height: 200, fills: imgFill }] };
  const r = await inCard(box);
  assert.equal(r.changes.find((c) => c.id === 'ph')?.after, 'card-image');
  // ⑩ writeRoleFromName 두 낱말 역할
  const n = withPd({ type: 'FRAME', id: 'n', name: 'x' });
  writeRoleFromName(n, 'item-text-group');
  assert.equal(n._pd.get('dsRole'), 'text-group');
  // ⑪ 루트 접두사 text + 역할 그 자체
  assert.equal(stripRootPrefix('text-group', 'text', 'text-group'), 'text-group');
  assert.equal(stripRootPrefix('text-header', 'text', 'header'), 'header');
  // ⑫ 쓰임 이름 주인 아님
  for (const role of ['row', 'text-group', 'media']) assert.equal(pickOwner(role, undefined, isKnownRolePure), undefined, role);
  assert.equal(pickOwner('icon', undefined, isKnownRolePure), 'icon');
  // ⑬ 맥락에서 새 역할은 보통 낱말
  assert.equal(pickScopePure('card-media'), 'card');
});


/* ================= A.21 만드는 규칙 다시 정하기(ia-v3 §2.12 12.12 N-D1–N-D7 · N-D2a) ================= */
const semCount = (figma) => {
  const col = figma._state.collections.find((c) => c.name === 'Semantic');
  return col ? figma._state.variables.filter((v) => v.variableCollectionId === col.id).length : 0;
};
const semNamesOf = (figma) => {
  const col = figma._state.collections.find((c) => c.name === 'Semantic');
  return figma._state.variables.filter((v) => v.variableCollectionId === col?.id).map((v) => v.name).sort();
};
/** 숫자 Semantic 변수 하나(별칭 대상 Global 값 = value). mark면 새 규칙 표시. */
async function semNum(figma, name, value, { mark, cat = 'font-size', scopes } = {}) {
  const tok = { name: `${cat}/${value}`, category: cat === 'font-size' ? 'fontSize' : cat === 'line-height' ? 'lineHeight' : 'gap', sources: [cat === 'font-size' ? 'fontSize' : cat === 'line-height' ? 'lineHeight' : 'gap'], value };
  const s = await createTokens([tok], 16);
  const g = figma._state.variables.find((v) => v.id === s.globalOf.get(tok.name));
  const sem = figma._state.collections.find((c) => c.name === 'Semantic') ?? figma.variables.createVariableCollection('Semantic');
  const v = figma.variables.createVariable(name, sem, 'FLOAT');
  v.setValueForMode(sem.defaultModeId, { type: 'VARIABLE_ALIAS', id: g.id });
  v.scopes = scopes ?? ['ALL_SCOPES'];
  if (mark) v.setPluginData('dsl.textStep', mark);
  return v;
}
const a20Frame = (id, extra = {}) => withPd({
  type: 'FRAME', id, name: id, fills: [], strokes: [], layoutMode: 'NONE', width: 120, height: 40, cornerRadius: 0,
  topLeftRadius: 0, topRightRadius: 0, bottomLeftRadius: 0, bottomRightRadius: 0, children: [],
  setBoundVariable(field, v) { (this._bound ??= {})[field] = v.id; }, ...extra,
});

test('A.21 ① 카드 gap 16 · 버튼 gap 16 → 역할 하나 spacing/gap(주인 없음) · 만들기 쓰임도 같은 이름', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 }], 16);
  const card = withPd(alFrame('card', { itemSpacing: 16 }), { dsRole: 'card' });
  const button = withPd(alFrame('btn', { itemSpacing: 16, layoutMode: 'HORIZONTAL' }), { dsRole: 'button' });
  const dry = await bindSelection([card, button], false);
  const gaps = dry.candidates.filter((c) => c.field === 'itemSpacing');
  assert.deepEqual(gaps.map((c) => c.variableName), ['spacing/gap', 'spacing/gap']);
  const r = await bindSelection([card, button]);
  assert.equal(r.newRoles, 1);
  assert.equal(card._bound.itemSpacing, button._bound.itemSpacing);
  const uses = extractFromSelection([card, button]).tokens.find((t) => t.name === 'spacing/16').uses;
  assert.deepEqual(uses, [{ name: 'spacing/gap', count: 2, free: 2, keys: ['GAP'], by: { GAP: 2 } }]);
});

test('A.21 ② 반경 8(10곳) · 24(3곳) · 4(2곳) → radius/default · radius/lg · radius/sm · 가족 · 되돌림', () => {
  const A = (list, existing = new Map()) => Object.fromEntries([...assignNames(list.map(([value, count]) => ({ base: 'radius/default', value, count })), existing)].map(([k, v]) => [k.split('\u0000')[1], v]));
  assert.deepEqual(A([['8', 10], ['24', 3], ['4', 2]]), { 8: 'radius/default', 24: 'radius/lg', 4: 'radius/sm' });
  // 큰 쪽 4개 → 마지막 후보 + -n, 기준 값이 기본 이름을 받지 못하면 radius/default-2
  const big = A([['10', 9], ['20', 1], ['30', 1], ['40', 1], ['50', 1]]);
  assert.equal(big[50], 'radius/2xl-2');
  assert.equal(A([['8', 1]], new Map([['radius/default', '6']]))[8], 'radius/lg');
  assert.equal(A([['6', 1]], new Map([['radius/default', ['6']]]), )[6], 'radius/default'); // 같은 값 재사용
  const fam = familyRe('radius/default', 'number');
  for (const n of ['radius/default', 'radius/sm', 'radius/2xs', 'radius/lg', 'radius/2xl-2', 'radius/default-2']) assert.ok(fam.test(n), n);
  for (const n of ['radius/full', 'radius/top-left', 'radius/md', 'radius/default-sm']) assert.ok(!fam.test(n), n);
  assert.equal(nameKindOf('radius/full', '9999'), 'plain');
  assert.equal(nameKindOf('line-height/text', '24'), 'leading');
  assert.equal(nameKindOf('spacing/gap', '8'), 'number');
});

test('A.21 ③ 알약 반경 — radius/full = 9999 · 붙이면 레이어 반경 9999 · 반쪽 알약 · 갈린 모서리 · 원래 값의 사용자 변수(CORNER_RADIUS)가 있으면 보통 자리(S-2 SC-D36 ①)', async () => {
  let figma = installFigma();
  await createTokens([{ name: 'radius/9999', category: 'radius', sources: ['radius'], value: 9999 }], 16);
  const btn = a20Frame('btn', { cornerRadius: 150, topLeftRadius: 150, topRightRadius: 150, bottomLeftRadius: 150, bottomRightRadius: 150 });
  const dry = await bindSelection([btn], false);
  const rc = dry.candidates.filter((c) => c.field.endsWith('Radius'));
  assert.equal(rc.length, 4);
  for (const c of rc) {
    assert.equal(c.variableName, 'radius/full');
    assert.equal(c.pillFrom, 150);
    assert.equal(c.currentValue, '150');
    assert.equal(c.variableValue, '9999'); // 값 칩은 9999(레이어는 150)
  }
  const r = await bindSelection([btn]);
  assert.equal(r.bound, 4);
  const full = findVar(figma, 'Semantic', 'radius/full');
  assert.equal(roleTarget(figma, full.id), findVar(figma, 'Global', 'radius/9999').id);
  assert.equal(btn.topLeftRadius, 9999);
  assert.equal(btn._bound.topLeftRadius, full.id);
  // 연결 직전 다시 확인 — 그 사이 알약이 아니게 되면(높이 400) 그 사이 바뀜
  const btn2 = a20Frame('btn2', { cornerRadius: 150, topLeftRadius: 150, topRightRadius: 150, bottomLeftRadius: 150, bottomRightRadius: 150 });
  const d2 = await bindSelection([btn2], false);
  btn2.height = 400;
  btn2.width = 400;
  const known = new Map([[btn2.id, btn2]]);
  const r2 = await bindSelectedItems(d2.candidates.map((c) => ({ nodeId: c.nodeId, field: c.field, variableId: c.variableId, pillFrom: c.pillFrom })), {}, known);
  assert.equal(r2.bound, 0);
  assert.equal(r2.reasons.changed, 4);
  // 추출: 알약은 9999 하나로 셈 · 반쪽 알약 [20, 0, 0, 20] → radius/full · [20, 8, 20, 8] → top-left(9999) · top-right(8)
  installFigma();
  const mixed = globalThis.figma.mixed;
  const half = a20Frame('half', { cornerRadius: mixed, topLeftRadius: 20, topRightRadius: 0, bottomLeftRadius: 0, bottomRightRadius: 20 });
  const split = a20Frame('split', { cornerRadius: mixed, topLeftRadius: 20, topRightRadius: 8, bottomLeftRadius: 20, bottomRightRadius: 8 });
  const pill = a20Frame('pill', { cornerRadius: 150, topLeftRadius: 150, topRightRadius: 150, bottomLeftRadius: 150, bottomRightRadius: 150 });
  const toks = extractFromSelection([pill, half, split]).tokens;
  const by = (n) => toks.find((t) => t.name === n);
  assert.ok(!by('radius/150') && !by('radius/20'), '원래 값은 세지 않는다');
  assert.deepEqual(by('radius/9999').uses.map((u) => u.name).sort(), ['radius/bottom-left', 'radius/full', 'radius/top-left']);
  assert.deepEqual(by('radius/8').uses.map((u) => u.name).sort(), ['radius/bottom-right', 'radius/top-right']);
  // S-2(SC-D36 ① · SC-D37): 원래 값과 같고 용도에 CORNER_RADIUS를 직접 켠 사용자 변수가 있으면 알약이 아니다 — 150 변수에 그대로 붙는다(9999로 바꾸지 않음)
  figma = installFigma();
  const d = await semNum(figma, 'radius/pill', 150, { cat: 'radius', scopes: ['CORNER_RADIUS'] });
  const btn3 = a20Frame('btn3', { cornerRadius: 150, topLeftRadius: 150, topRightRadius: 150, bottomLeftRadius: 150, bottomRightRadius: 150 });
  const d3 = await bindSelection([btn3], false);
  const c3 = d3.candidates.filter((c) => c.field.endsWith('Radius'));
  assert.equal(c3.length, 4);
  assert.ok(c3.every((c) => c.variableId === d.id && c.pillFrom == null));
  // 좁아짐(SC-D37): 용도 제한이 없는(ALL_SCOPES) 디자이너 별칭은 더는 알약을 가져가지 못한다 — 알약(값 9999)이고 9999 후보가 없으면 새로 만들 값
  figma = installFigma();
  await semNum(figma, 'radius/pill', 150, { cat: 'radius' }); // ALL_SCOPES
  const btn4 = a20Frame('btn4', { cornerRadius: 150, topLeftRadius: 150, topRightRadius: 150, bottomLeftRadius: 150, bottomRightRadius: 150 });
  const d4 = await bindSelection([btn4], false);
  assert.equal(d4.candidates.filter((c) => c.field.endsWith('Radius')).length, 0);
  assert.deepEqual(d4.make, [{ kind: 'radius', value: 9999, by: { CORNER_RADIUS: 4 } }]);
});

test('A.21 ④ body/large-w500-120 · body/large-w700-150 → font-size/body/large 하나(표시) · 파일에 = 19가 있으면 18은 -sm(덮지 않음)', async () => {
  let figma = installFigma();
  const spec = (name, style, lh, pct) => ({ name, step: 'body/large', fontSize: 18, lineHeight: lh, lineHeightPercent: pct, letterSpacing: 0, family: 'Inter', style });
  await createSemanticTextStyles([spec('body/large-w500-120', 'Medium', 21.6, 120), spec('body/large-w700-150', 'Bold', 27, 150)]);
  const fs = findVar(figma, 'Semantic', 'font-size/body/large');
  assert.ok(fs);
  assert.equal(fs.getPluginData('dsl.textStep'), 'body/large');
  assert.deepEqual(semNamesOf(figma), ['font-size/body/large']);
  for (const st of figma._state.textStyles) assert.equal(st.boundVariables.fontSize.id, fs.id);
  await createSemanticTextStyles([spec('body/large-w500-120', 'Medium', 21.6, 120), spec('body/large-w700-150', 'Bold', 27, 150)]);
  assert.deepEqual(semNamesOf(figma), ['font-size/body/large'], '다시 등록해도 표시 있는 같은 값 변수를 재사용');
  // 앞선 실행이 만든 font-size/body/large = 19(표시 없음)
  figma = installFigma();
  const old = await semNum(figma, 'font-size/body/large', 19);
  const r = await createSemanticTextStyles([spec('body/large-w500-120', 'Medium', 21.6, 120)]);
  assert.deepEqual(r.missing, []);
  const sm = findVar(figma, 'Semantic', 'font-size/body/large-sm');
  assert.ok(sm);
  assert.equal(figma._state.textStyles[0].boundVariables.fontSize.id, sm.id);
  assert.equal(roleTarget(figma, old.id), findVar(figma, 'Global', 'font-size/19').id, '덮지 않음');
});

test('A.21 ⑤ 줄 높이 27(3) · 24 · 32(px) → line-height/body/large · -tight · -loose', async () => {
  const figma = installFigma();
  const spec = (name, style, lh) => ({ name, step: 'body/large', fontSize: 18, lineHeight: lh, letterSpacing: 0, family: 'Inter', style });
  await createSemanticTextStyles([spec('a', 'Regular', 27), spec('b', 'Medium', 27), spec('c', 'Bold', 27), spec('d', 'Light', 24), spec('e', 'Black', 32)]);
  const lh = (n) => figma._state.variables.find((v) => v.id === figma._state.textStyles.find((s) => s.name === n).boundVariables.lineHeight.id).name;
  assert.equal(lh('a'), 'line-height/body/large');
  assert.equal(lh('c'), 'line-height/body/large');
  assert.equal(lh('d'), 'line-height/body/large-tight');
  assert.equal(lh('e'), 'line-height/body/large-loose');
  assert.equal(semCount(figma), 4); // font-size 1 + line-height 3
  const fam = familyRe('line-height/body/large', 'leading');
  assert.ok(fam.test('line-height/body/large-tighter') && fam.test('line-height/body/large-loose-2') && !fam.test('line-height/body/large-sm'));
});

test('A.21 ⑥ 색 기준색 — 배경은 가장 밝은 불투명 무채색, 글자 · 아이콘은 가장 진한 색, 불투명 무채색이 없으면 곳 수 1위', async () => {
  const k = colorSlotKey;
  const bg = colorRoleBases([{ hex: '#a3a3a3', count: 10 }, { hex: '#ffffff', count: 2 }], undefined, 'background');
  assert.equal(bg.get(k('#ffffff')), 'default');
  assert.equal(bg.get(k('#a3a3a3')), 'strong');
  assert.equal(colorRoleRef([{ hex: '#a3a3a3', count: 10 }, { hex: '#ffffff', count: 2, alpha: 0.1 }], undefined, 'background'), '#a3a3a3', '유리 효과(#FFFFFF@10%)는 기준이 아님');
  assert.equal(colorRoleRef([{ hex: '#333333', count: 9 }, { hex: '#111111', count: 1 }], undefined, 'text'), '#111111');
  assert.equal(colorRoleRef([{ hex: '#000000', count: 5, alpha: 0.3 }, { hex: '#0066ff', count: 2 }], undefined, 'text'), '#000000', '불투명 무채색 없음 → 곳 수 1위');
  assert.equal(colorRoleRef([{ hex: '#000000', count: 1, alpha: 0.3 }, { hex: '#0066ff', count: 2 }], undefined, 'text', 'blue'), '#0066ff'); // 브랜드 파랑(12.13) — 상태 색이 아니라 기준 후보
  assert.equal(colorRoleRef([{ hex: '#000000', count: 1, alpha: 0.3 }, { hex: '#0066ff', count: 2 }], undefined, 'text'), '#000000', '브랜드 없음 → 파랑은 info(상태 색)라 기준 후보가 아님(12.13)');
  assert.equal(colorRoleRef([{ hex: '#a3a3a3', count: 10 }, { hex: '#ffffff', count: 2 }], undefined, 'border'), '#a3a3a3', 'border는 곳 수 1위');
  assert.equal(colorRoleRef([{ hex: '#a3a3a3', count: 10 }], '#123456', 'background'), '#123456', '파일의 default가 먼저');
  // 만들기 경로
  const figma = installFigma();
  const tokens = [
    { name: 'color/a3a3a3', category: 'color', sources: ['fill'], value: '#a3a3a3', uses: [{ name: 'color/background', count: 10 }] },
    { name: 'color/ffffff', category: 'color', sources: ['fill'], value: '#ffffff', uses: [{ name: 'color/background', count: 2 }] },
  ];
  const s = await createTokens(tokens, 16);
  await createUsageRoles(tokens, false, s.globalOf);
  assert.equal(roleTarget(figma, findVar(figma, 'Semantic', 'color/background/default').id), s.globalOf.get('color/ffffff'));
  assert.equal(roleTarget(figma, findVar(figma, 'Semantic', 'color/background/strong').id), s.globalOf.get('color/a3a3a3'));
});

test('A.21 ⑦ 이름 정리 — 가로 오토레이아웃 자식 2 → stack-x, 세로 → stack-y, 오토레이아웃 아님 → container, 자식 1 → wrapper · stack-x 루트의 자식은 맥락 없음', async () => {
  installFigma();
  const box = (id, layoutMode, kids) => ({ type: 'FRAME', id, name: 'Frame', ...(layoutMode ? { layoutMode } : {}), width: 600, height: 300, children: kids });
  const sq = (id, x) => ({ type: 'RECTANGLE', id, name: `Rectangle ${id}`, x, y: 0, width: 200, height: 200, fills: [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 }, visible: true }] });
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', width: 1600, height: 1600, children: [
    box('h', 'HORIZONTAL', [sq('h1', 0), sq('h2', 300)]),
    box('v', 'VERTICAL', [sq('v1', 0), sq('v2', 0)]),
    box('n', undefined, [sq('n1', 0), sq('n2', 300)]),
    box('w', 'HORIZONTAL', [sq('w1', 0)]),
  ] };
  const r = await renameSelection([root], { apply: false, maxDepth: 5 });
  // 역할 판정은 그대로. S-2b(ia-v4 §4.4 R2B-P2): 구조 폴백 넷은 이름으로 쓰지 않는다 — 바꿀 줄이 없고 역할만 실린다
  const roleOf = new Map(r.nodes.map((n) => [n.id, n.role]));
  assert.equal(roleOf.get('h'), 'stack-x');
  assert.equal(roleOf.get('v'), 'stack-y');
  assert.equal(roleOf.get('n'), 'container');
  assert.equal(roleOf.get('w'), 'wrapper');
  assert.equal(r.changes.some((c) => ['h', 'v', 'n', 'w'].includes(c.id)), false);
  // stack-x를 선택 루트로 다시 고르면 자식에게 x 맥락이 가지 않는다
  assert.equal(pickScopePure('stack-x'), null);
  assert.equal(pickScopePure('stack-y-2'), null);
  const tg = { type: 'FRAME', id: 'tg', name: 'Frame 9', layoutMode: 'VERTICAL', width: 292, height: 42, children: [T('b', 'Vipp'), T('n9', '소파')] };
  const again = await renameSelection([{ type: 'FRAME', id: 'sx', name: 'stack-x', layoutMode: 'HORIZONTAL', width: 600, height: 100, children: [tg, T('t2', '가격')] }], { apply: false, maxDepth: 5 });
  const after = again.changes.find((c) => c.id === 'tg')?.after;
  assert.ok(after && !after.startsWith('x-'), `tg → ${after}`);
  assert.equal(pickOwner('stack-x', undefined, isKnownRolePure), undefined); // 쓰임 주인 아님
  assert.equal(isKnownRolePure('stack-y'), true);
});

test('A.21 ⑧ 옛 이름 spacing/card/gap만 있는 파일 → 새 spacing/gap을 만들고 옛 것은 그대로', async () => {
  const figma = installFigma();
  const old = await semNum(figma, 'spacing/card/gap', 16, { cat: 'spacing', scopes: ['GAP'] });
  old.setPluginData('dsl.autoRole', '1'); // 옛 플러그인이 만든 쓰임 역할
  const card = withPd(alFrame('card', { itemSpacing: 16 }), { dsRole: 'card' });
  const dry = await bindSelection([card], false);
  assert.equal(dry.candidates.find((c) => c.field === 'itemSpacing').variableName, 'spacing/gap');
  await bindSelection([card]);
  const neu = findVar(figma, 'Semantic', 'spacing/gap');
  assert.equal(card._bound.itemSpacing, neu.id);
  assert.ok(findVar(figma, 'Semantic', 'spacing/card/gap'), '옛 이름은 그대로');
  assert.equal(roleTarget(figma, old.id), roleTarget(figma, neu.id));
});

test('A.21 ⑨ 등록 — 새 규칙 변수는 스타일 이름을 따라 바꾸지 않음 · 표시 없는 같은 이름은 재사용하지 않음', async () => {
  let figma = installFigma();
  const spec = (name, style, step = 'body/large', fontSize = 18) => ({ name, step, fontSize, lineHeight: 27, letterSpacing: 0, family: 'Inter', style });
  await createSemanticTextStyles([spec('body/large-w500-120', 'Medium'), spec('body/large-w700-150', 'Bold')]);
  // 새 규칙 변수(표시 있음 · 크기 단계 이름 — 여러 스타일이 씀)는 스타일 이름을 따라 바꾸지 않는다(12.12 N-D2)
  const large = findVar(figma, 'Semantic', 'font-size/body/large');
  assert.equal(large.getPluginData('dsl.textStep'), 'body/large');
  const rr = await renameTextRoleVars([{ from: 'body/large', to: 'body/medium' }]);
  assert.equal(rr.renamed, 0);
  assert.equal(large.name, 'font-size/body/large');
  // 옛 스타일 body/large가 쓰던 표시 없는 font-size/body/large = 18 → body/large-w700(18) 등록은 재사용하지 않고 -2(표시)
  figma = installFigma();
  await createSemanticTextStyles([{ name: 'body/large', fontSize: 18, lineHeight: 27, letterSpacing: 0, family: 'Inter', style: 'Regular' }]);
  const oldFs = findVar(figma, 'Semantic', 'font-size/body/large');
  await createSemanticTextStyles([spec('body/large-w700', 'Bold')]);
  const two = findVar(figma, 'Semantic', 'font-size/body/large-2');
  assert.ok(two);
  assert.equal(two.getPluginData('dsl.textStep'), 'body/large');
  assert.equal(figma._state.textStyles.find((s) => s.name === 'body/large-w700').boundVariables.fontSize.id, two.id);
  assert.equal(figma._state.textStyles.find((s) => s.name === 'body/large').boundVariables.fontSize.id, oldFs.id);
});

test('A.21 ⑩ QA 5 모양 입력 — 주인 여럿 × 같은 간격 값, 18px 글자 10개 → Semantic 수가 줄어든다', async () => {
  // 간격: 주인 8종 × 프레임 4개, gap 값 6가지 · padding 값 4가지(같은 값이 주인마다 반복)
  const owners = ['card', 'button', 'chip', 'list', 'nav', 'field', 'table', 'tab'];
  const gaps = [4, 8, 12, 16, 24, 32];
  const pads = [8, 12, 16, 24];
  const frames = [];
  owners.forEach((o, oi) => {
    for (let k = 0; k < 4; k++) {
      const p = pads[(oi + k) % pads.length];
      frames.push(withPd(alFrame(`${o}${k}`, { itemSpacing: gaps[(oi + k) % gaps.length], paddingLeft: p, paddingRight: p, paddingTop: p, paddingBottom: p }), { dsRole: o }));
    }
  });
  // 전(12.3 주인 이름): 같은 추출 결과의 쓰임 이름에 주인을 넣어 만든다
  let figma = installFigma();
  const toks = extractFromSelection(frames).tokens;
  const ownerOf = new Map(frames.map((f) => [f.id, f._pd.get('dsRole')]));
  const before = toks.map((t) => ({ ...t, uses: undefined }));
  const oldUses = new Map();
  for (const f of frames) {
    for (const [v, prop] of [[f.itemSpacing, 'gap'], [f.paddingLeft, 'padding']]) {
      const key = `spacing/${v}|spacing/${ownerOf.get(f.id)}/${prop}`;
      oldUses.set(key, (oldUses.get(key) ?? 0) + 1);
    }
  }
  for (const [key, count] of oldUses) {
    const [tok, use] = key.split('|');
    const t = before.find((x) => x.name === tok);
    (t.uses ??= []).push({ name: use, count });
  }
  let s = await createTokens(before, 16);
  await createUsageRoles(before, false, s.globalOf);
  const spacingBefore = semCount(figma);
  figma = installFigma();
  s = await createTokens(toks, 16);
  await createUsageRoles(toks, false, s.globalOf);
  const spacingAfter = semCount(figma);
  assert.equal(spacingAfter, 10); // gap 6 + padding 4
  assert.ok(spacingAfter < spacingBefore, `${spacingBefore} → ${spacingAfter}`);
  // 글자: 18px 10개(굵기 · 줄 높이만 다름)
  const clusters = [];
  const styles = ['Regular', 'Medium', 'SemiBold', 'Bold', 'Light'];
  for (const st of styles) for (const lh of [27, 24]) clusters.push({ fontSize: 18, lineHeight: lh, letterSpacing: 0, family: 'Inter', style: st, count: 1, uiCount: 0, nodeIds: [], styleIds: [] });
  const specs = nameTextStyles(clusters, []);
  assert.equal(specs.length, 10);
  // 굵은 글자는 heading 분류(KRDS §3.2) — 크기 단계 2개(body/large · heading/small)
  assert.deepEqual([...new Set(specs.map((x) => x.step))].sort(), ['body/large', 'heading/small']);
  figma = installFigma();
  await createSemanticTextStyles(specs.map(({ step, ...rest }) => rest)); // 전: 스타일 이름 전체(크기 단계 없음)
  const textBefore = semCount(figma);
  figma = installFigma();
  await createSemanticTextStyles(specs);
  const textAfter = semCount(figma);
  assert.equal(textBefore, 20); // font-size 10 + line-height 10
  assert.equal(textAfter, 6); // 단계마다 font-size 1 + line-height 2(기준 · -tight)
  console.log(`A.21 ⑩ Semantic — 간격 ${spacingBefore} → ${spacingAfter}, 글자 ${textBefore} → ${textAfter}`);
});

/* ---------- 6-1b ⑥ — 탭 모양 줄의 추출(EXTRACT)과 그 목 도우미 ---------- */

const hexRgb = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
const sn = (o) => ({ visible: true, getPluginData: () => '', setPluginData() {}, ...o });
const solid61 = (h) => [{ type: 'SOLID', visible: true, color: hexRgb(h) }];
const txt61 = (id, chars, color, o = {}) => sn({ type: 'TEXT', id, name: chars, characters: chars, width: 40, height: 20, fills: solid61(color),
  fontSize: 14, fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'PIXELS', value: 20 }, letterSpacing: { unit: 'PIXELS', value: 0 },
  textStyleId: '', boundVariables: {}, getRangeAllFontNames() { return [this.fontName]; }, getRangeBoundVariable() { return null; }, ...o });
function link(n, parent) {
  n.parent = parent;
  for (const c of n.children ?? []) link(c, n);
  return n;
}
function allNodes(n, out = []) { out.push(n); for (const c of n.children ?? []) allNodes(c, out); return out; }
const menu61 = (id, n = 5, active = 0, name = 'nav') => sn({ type: 'FRAME', id, name, layoutMode: 'HORIZONTAL', width: 400, height: 20, itemSpacing: 24, fills: [],
  children: ['About', 'Services', 'Offers', 'Seats', 'Destination'].slice(0, n).map((c, i) => txt61(`${id}-${i}`, c, i === active ? '#000000' : '#7a7a7a')) });

test('6-1b ⑥ — EXTRACT: 이름 tabs인 굵기 표지 줄 — 쓰임 이름에 주인이 새지 않음(6-2 N-D1 뒤)', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  const row = sn({ type: 'FRAME', id: 'w', name: 'tabs', layoutMode: 'HORIZONTAL', width: 300, height: 20, itemSpacing: 24, fills: [],
    children: ['Home', 'Trips', 'Deals'].map((c, i) => txt61(`w-${i}`, c, '#111111', { fontWeight: i === 0 ? 700 : 400 })) });
  const strict = menu61('m', 5);
  const root = link(sn({ type: 'FRAME', id: 'root', name: 'root', width: 900, height: 400, fills: [], children: [row, strict] }), { type: 'PAGE', id: 'page' });
  registerNodes(figma, allNodes(root));
  const out = await p.send({ type: 'EXTRACT', nodeIds: ['w', 'm'] });
  const uses = ofType(out, 'EXTRACT_RESULT')[0].tokens.flatMap((t) => (t.uses ?? []).map((u) => u.name));
  // 6-2(ia-v3 §2.12 12.12 N-D1)부터 쓰임 이름에 주인이 없다 — 탭 판정(엄격 · 넓힌 구조)이 이름에 새지 않는지만 본다.
  assert.ok(uses.includes('spacing/gap'), `주인 없는 gap: ${uses}`);
  assert.ok(!uses.some((u) => /\/(tab|nav)(\/|$)/.test(u)), `쓰임 이름에 주인(tab · nav) 없음: ${uses}`);
});

/* ---------- 이름 힌트 (IA v4 §4.4 "이름 힌트" · B.28, 2026-11-19) ---------- */
const solidFill = [{ type: 'SOLID', visible: true, color: { r: 0.9, g: 0.9, b: 0.9 } }];
/** 실기 파일(`PC_상품상세_FOCAL 유토피아`) 구조 — 헤더 > gnb, Breadcrumb, Product tabs, 본문, 바닥글. */
function focalPage() {
  const P = (n) => withPd(n);
  const gnb = P({ type: 'FRAME', id: 'gnb', name: 'gnb', x: 0, y: 80, width: 1920, height: 50, children: [
    P({ type: 'FRAME', id: 'gnbMenu', name: 'gnb-menu', layoutMode: 'HORIZONTAL', x: 360, y: 0, width: 800, height: 50, children: [
      P({ type: 'FRAME', id: 'catMenu', name: 'category-menu', width: 24, height: 24, children: [V('catV')] }),
      T('gm1', '베스트'), T('gm2', '신상품'), T('gm3', '이벤트'), T('gm4', '브랜드'),
    ] }),
    P({ type: 'FRAME', id: 'specialNav', name: 'special-nav', x: 1400, y: 0, width: 160, height: 50, children: [
      T('sn1', '고객센터', { x: 0, y: 15 }), T('sn2', '매장안내', { x: 80, y: 15 }),
    ] }),
  ] });
  const header = P({ type: 'FRAME', id: 'header', name: 'Shared storefront navigation', layoutMode: 'VERTICAL', width: 1920, height: 130, children: [gnb] });
  const crumb = P({ type: 'FRAME', id: 'crumb', name: 'Breadcrumb', width: 1920, height: 80, children: [T('crT', '홈 > 정수기')] });
  const divider = (id) => P({ type: 'FRAME', id, name: 'Divider', width: 1280, height: 1, fills: solidFill, children: [] });
  const cell = (id, name, kids) => P({ type: 'FRAME', id, name, width: 320, height: 72, children: kids });
  const tabs = P({ type: 'FRAME', id: 'tabs', name: 'Product tabs', width: 1920, height: 72, children: [
    divider('dv1'), divider('dv2'),
    cell('tab1', '상품상세 tab', [T('t1T', '상품상세'), P({ type: 'FRAME', id: 'underline', name: 'Active tab underline', y: 69, width: 320, height: 3, fills: solidFill, children: [] })]),
    cell('tab2', '상품정보 tab', [T('t2T', '상품정보')]),
    cell('tab3', '리뷰 tab', [T('t3T', '리뷰')]),
    cell('tab4', '문의 tab', [T('t4T', '문의')]),
  ] });
  const body = P({ type: 'FRAME', id: 'body', name: 'Frame 100', layoutMode: 'VERTICAL', width: 1920, height: 2000, children: [
    P({ type: 'FRAME', id: 'cart', name: 'Add to cart', width: 200, height: 56, children: [T('cartT', '장바구니')] }),
    P({ type: 'FRAME', id: 'spec1', name: 'Specification divider', width: 1200, height: 1, fills: solidFill, children: [] }),
    P({ type: 'FRAME', id: 'strip', name: 'Frame 3', width: 1280, height: 1, fills: solidFill, children: [] }),
  ] });
  const fbtn = (i) => P({ type: 'FRAME', id: `fb${i}`, name: 'Button', layoutMode: 'HORIZONTAL', paddingLeft: 8, paddingRight: 8, width: 90, height: 32, children: [T(`fb${i}T`, `링크${i}`)] });
  const footer = P({ type: 'FRAME', id: 'footer', name: 'Frame 200', width: 1920, height: 300, children: [
    fbtn(0), fbtn(1), fbtn(2), fbtn(3), fbtn(4),
    P({ type: 'FRAME', id: 'appBtn', name: 'button', layoutMode: 'HORIZONTAL', width: 76, height: 30, cornerRadius: 4, strokes: vis, paddingLeft: 8, paddingRight: 8, children: [T('appT', '앱다운로드')] }),
  ] });
  const page = { type: 'FRAME', id: 'page', name: 'PC_상품상세_FOCAL 유토피아', layoutMode: 'VERTICAL', width: 1920, height: 5000, children: [header, crumb, tabs, body, footer] };
  return page;
}

test('B.28 실기 파일 구조 — 힌트 낱말 이름은 그대로 · 역할만 기록, 두 번 정리해도 같다', async () => {
  installFigma();
  const page = focalPage();
  const byId = new Map();
  const walk = (n) => { byId.set(n.id, n); for (const c of n.children ?? []) walk(c); };
  walk(page);
  const r = await renameSelection([page], { apply: true, maxDepth: 8 });
  const after = new Map(r.changes.map((c) => [c.id, c.after]));
  const role = (id) => byId.get(id).getPluginData('dsRole');
  // 이름 그대로 + 역할 기록
  const kept = { gnb: 'nav', specialNav: 'nav', gnbMenu: 'nav', crumb: 'breadcrumb', tabs: 'tabs',
    tab1: 'tab', tab2: 'tab', tab3: 'tab', tab4: 'tab', dv1: 'divider', dv2: 'divider', spec1: 'divider',
    fb0: 'button', fb4: 'button', appBtn: 'button', catMenu: 'icon' };
  for (const [id, want] of Object.entries(kept)) {
    assert.ok(!after.has(id), `${id} 이름 그대로 — 실제 ${after.get(id)}`);
    assert.equal(role(id), want, id);
  }
  // S-2b(ia-v4 §4.4 R2B-P2 · SC-D51): 사람이 지은 이름(헤더 · 탭 밑줄 · 버튼 상자)은 그대로 두고 역할 · 지킨 이름 표시만 기록.
  // 바뀌는 것은 자동 이름 1px 띠뿐이다(S-2b 전에는 header · tab-indicator · wrapper로 바꿨다)
  for (const [id, want] of [['header', 'header'], ['underline', 'indicator'], ['cart', 'wrapper']]) {
    assert.ok(!after.has(id), `${id} 이름 그대로 — 실제 ${after.get(id)}`);
    assert.equal(role(id), want, id);
    assert.equal(byId.get(id).getPluginData('dsKept'), byId.get(id).name, id);
  }
  assert.match(after.get('strip'), /divider$/);
  assert.equal(role('strip'), 'divider');
  // 미리보기 트리 노드도 역할을 싣는다(판넬 roleOnly 적용이 쓰는 값)
  assert.equal(r.nodes.find((n) => n.id === 'gnb').role, 'nav');
  // 두 번째 정리 — 첫 정리의 dsRole을 둔 채 같은 결과(멱등)
  const names = new Map([...byId].map(([id, n]) => [id, n.name]));
  const roles = new Map([...byId].map(([id, n]) => [id, n.getPluginData?.('dsRole') ?? '']));
  const r2 = await renameSelection([page], { apply: true, maxDepth: 8 });
  assert.deepEqual(r2.changes, [], JSON.stringify(r2.changes));
  for (const [id, n] of byId) {
    assert.equal(n.name, names.get(id), id);
    assert.equal(n.getPluginData?.('dsRole') ?? '', roles.get(id), id);
  }
});

test('B.28 머리 낱말 찾기 — 영어 맨 뒤 낱말 · 중립 꼬리 · 한글 맨 뒤 토막', () => {
  const cases = {
    gnb: 'nav', 'special-nav': 'nav', 'gnb-menu': 'nav', 'gnb-area': 'nav', 'Product tabs': 'tabs', '상품상세 tab': 'tab',
    'Specification divider': 'divider', Breadcrumb: 'breadcrumb', Button: 'button', 'Button 2': 'button', CTA: 'button',
    'tab-menu': 'tabs', 'tab-area': 'tabs', 'tab-list': 'tabs', TabBar: 'tabs',
    'Tab 버튼': 'button', 'GNB 메뉴': 'nav', 'gnb-메뉴': 'nav', '탭 영역': 'tabs', '상단내비 바': 'nav', '상품상세탭': 'tab', '탭메뉴': 'tabs', '구분선': 'divider',
    'category-menu': 'menu', menu: 'menu', 'nav-item': null, 'nav-link': null, 'tab-item': null, 'button-group': null,
    'btn-wrap': null, 'btn-wrapper': null, 'button-area': null, 'divider-box': null, 'Active tab underline': null,
    'nav 항목': null, '카테고리메뉴': 'menu', '배송 경로 안내': null, 'GNB메뉴': 'nav', 'Frame 3': null, 'Add to cart': null,
  };
  for (const [name, want] of Object.entries(cases)) assert.equal(nameHintRole(name), want, name);
});

test('B.28 약한 판정 자리에서만 덮기 · 이 플러그인이 지은 이름 · 아이콘 프레임 · 선택 루트', async () => {
  installFigma();
  // 글자 2개 자유 배치(text-group 자리) — 힌트가 있으면 이름 그대로
  const tg = (name, pd) => withPd({ type: 'FRAME', id: 'n', name, width: 200, height: 60, children: [T('a', 'A', { y: 0 }), T('b', 'B', { y: 30 })] }, pd);
  for (const [name, want] of [['tab-list', 'tabs'], ['tab-area', 'tabs'], ['Tab 버튼', 'button'], ['GNB 메뉴', 'nav'], ['상품상세탭', 'tab']]) {
    const n = tg(name);
    const r = await inCard(n);
    assert.ok(!r.changes.some((c) => c.id === 'n'), name);
    assert.equal(n._pd.get('dsRole'), want, name);
  }
  // 힌트가 아닌 이름 — 역할은 구조 판정(text-group). S-2b(ia-v4 §4.4 R2B-P1 · P2): 플러그인 이름(기록과 맞는 nav-item · tab-list)만 바꾸고,
  // 사람 이름(nav-link · button-group · btn-wrap · divider-box · 한글)은 그대로 두고 역할만 기록한다(S-2b 전에는 모두 card-text-group)
  for (const [name, pd] of [['nav-item', { dsRole: 'item' }], ['tab-list', { dsRole: 'list' }]]) { // 이 플러그인이 지은 tab-list(dsRole list ≠ tabs · A1 ②ⓑ) → 힌트 아님
    const r = await inCard(tg(name, pd));
    assert.equal(r.changes.find((c) => c.id === 'n')?.after, 'card-text-group', name);
  }
  // ia-v4 B.81 — button-group이 출력 역할이 되어 legacy 이름 갈래(allEmitted)가 플러그인 이름으로 본다(받아들임 — LR-D13 "새 역할 어휘")
  assert.equal((await inCard(tg('button-group'))).changes.find((c) => c.id === 'n')?.after, 'card-text-group');
  for (const name of ['nav-link', 'btn-wrap', 'divider-box', 'nav 항목', '배송 경로 안내']) {
    const n = tg(name);
    const r = await inCard(n);
    assert.ok(!r.changes.some((c) => c.id === 'n'), name);
    assert.equal(n._pd.get('dsRole'), 'text-group', name);
  }
  // B.85 NV-D1 · LR-D37 — `…메뉴`는 menu 힌트. legacy에는 한 열 조건이 없어 약한 판정이면 역할 menu 기록(받아들임)
  const km = tg('카테고리메뉴');
  assert.ok(!(await inCard(km)).changes.some((c) => c.id === 'n'));
  assert.equal(km._pd.get('dsRole'), 'menu');
  // 확실한 판정(card)은 이름을 바꾼다
  const navCard = withPd({ type: 'FRAME', id: 'nc', name: 'nav', cornerRadius: 8, fills: vis, width: 300, height: 200, children: [T('x', 'x'), T('y', 'y')] });
  let r = await renameSelection([{ type: 'FRAME', id: 'root', name: 'Frame 0', width: 800, height: 800, children: [navCard] }], { apply: false, maxDepth: 5 });
  assert.equal(r.changes.find((c) => c.id === 'nc')?.after, 'card');
  // 아이콘 프레임은 힌트를 보지 않는다(A1) — 이름 Button이어도 역할 icon
  const icBtn = withPd({ type: 'FRAME', id: 'ib', name: 'Button', width: 24, height: 24, children: [V('ibv')] });
  r = await inCard(icBtn);
  assert.ok(!r.changes.some((c) => c.id === 'ib'));
  assert.equal(icBtn._pd.get('dsRole'), 'icon');
  // tab-icon(dsRole icon)은 전 정리 이름(tab이 출력 역할) → 맥락 + icon
  const tabIcon = withPd({ type: 'FRAME', id: 'ti', name: 'tab-icon', width: 24, height: 24, children: [V('tiv')] }, { dsRole: 'icon' });
  r = await inCard(tabIcon);
  assert.equal(r.changes.find((c) => c.id === 'ti')?.after, 'card-icon');
  // Product tabs를 선택 루트로 — 루트는 그대로(힌트 안 봄), tabs가 역할 낱말이라 루트 접두사 없음
  const cellKids = withPd({ type: 'FRAME', id: 'tg', name: 'Frame 5', width: 200, height: 60, children: [T('c', 'C', { y: 0 }), T('d', 'D', { y: 30 })] });
  const ptabs = { type: 'FRAME', id: 'pt', name: 'Product tabs', width: 1920, height: 72, children: [cellKids,
    withPd({ type: 'FRAME', id: 'pdv', name: 'Divider', width: 1280, height: 1, fills: solidFill, children: [] })] };
  r = await renameSelection([ptabs], { apply: false, maxDepth: 5 });
  assert.equal(r.nodes.find((n) => n.id === 'pt').keep, 'root');
  assert.equal(r.changes.find((c) => c.id === 'tg')?.after, 'tabs-text-group');
  assert.ok(!r.changes.some((c) => c.id === 'pdv'));
});

test('B.28 이름을 둘 때 dsNameKey — 맞는 키는 남기고(트리 노드에도 실음) 안 맞으면 지운다', async () => {
  installFigma();
  const mk = (key) => withPd({ type: 'FRAME', id: 'nv', name: 'nav', width: 300, height: 40, children: [T('a', 'A', { y: 0 }), T('b', 'B', { y: 20 })] }, { dsRole: 'nav', dsNameKey: key });
  let nv = mk('focal-nav');
  let r = await renameSelection([{ type: 'FRAME', id: 'root', name: 'FOCAL', width: 800, height: 800, children: [nv] }], { apply: true, maxDepth: 5 });
  assert.ok(!r.changes.some((c) => c.id === 'nv'));
  assert.equal(nv._pd.get('dsNameKey'), 'focal-nav');
  assert.equal(nv._pd.get('dsRole'), 'nav');
  assert.equal(r.nodes.find((n) => n.id === 'nv').nameKey, 'focal-nav', '판넬 roleOnly 적용이 같은 키를 싣는다');
  nv = mk('focal-header');
  r = await renameSelection([{ type: 'FRAME', id: 'root', name: 'FOCAL', width: 800, height: 800, children: [nv] }], { apply: true, maxDepth: 5 });
  assert.equal(nv._pd.get('dsNameKey'), '');
  assert.equal(r.nodes.find((n) => n.id === 'nv').nameKey, undefined);
});

test('B.28 보강 — 자식 없는 얇은 색 프레임은 divider · 두꺼운 띠는 swatch · 탭 맥락의 얇은 띠는 indicator', async () => {
  installFigma();
  const strip = (id, w, h, type = 'FRAME') => ({ type, id, name: type === 'FRAME' ? 'Frame 3' : 'Rectangle 4', width: w, height: h, fills: solidFill, ...(type === 'FRAME' ? { children: [] } : {}) });
  let r = await inCard(strip('s1', 1280, 1), [strip('s2', 1920, 76), strip('s3', 200, 4), { ...strip('s4', 300, 2), fills: imgFill }]);
  const a = new Map(r.changes.map((c) => [c.id, c.after]));
  assert.equal(a.get('s1'), 'card-divider');
  assert.equal(a.get('s2'), 'card-swatch');
  assert.equal(a.get('s3'), 'card-divider');
  assert.ok(!String(a.get('s4')).endsWith('divider'), '사진 채움은 사진 판정 먼저(card 맥락이라 thumbnail)');
  // 탭 맥락(힌트 tab 칸 안) — 프레임 · 사각형 모두 indicator
  const cell = withPd({ type: 'FRAME', id: 'cell', name: 'Tab', width: 320, height: 72, children: [T('ct', '리뷰'), strip('u1', 320, 3), strip('u2', 320, 2, 'RECTANGLE')] });
  r = await renameSelection([{ type: 'FRAME', id: 'root', name: 'Frame 0', width: 1920, height: 800, children: [cell] }], { apply: false, maxDepth: 5 });
  const b = new Map(r.changes.map((c) => [c.id, c.after]));
  assert.ok(!b.has('cell'));
  assert.equal(r.nodes.find((n) => n.id === 'cell').role, 'tab');
  assert.equal(b.get('u1'), 'tab-indicator');
  assert.equal(b.get('u2'), 'tab-indicator');
});

/* ---------- 상태 5 만들기 카드 — 추출 freeBy(IA v4 §4.1 "만들기 카드 — 상태 5" · B.30) ---------- */
const fbOf = (tokens, name) => tokens.find((tk) => tk.name === name)?.freeBy;

test('extract freeBy — 칠: 변수 붙은 페인트 쪽 · 노드 boundVariables.fills[i] 쪽 모두 붙은 자리, 안 붙은 칠만 센다', () => {
  installFigma();
  const a = frame({ id: 'fa', fills: [solid('#3366ff', { boundVariables: { color: alias('L1') } })] });
  const b = frame({ id: 'fb', fills: [solid('#3366ff')], boundVariables: { fills: [alias('L1')] } });
  const c = frame({ id: 'fc', fills: [solid('#3366ff')] });
  const { tokens } = extractFromSelection([a, b, c]);
  const tk = tokens.find((x) => x.name === 'color/3366ff');
  assert.equal(tk.count, 3); // count는 그대로 레이어 수(붙은 레이어도 든다)
  assert.deepEqual(tk.freeBy, { 'ALL_FILLS|FRAME_FILL': 1 });
});

test('extract freeBy — padding 한 방향만 붙음 → 나머지 3자리 · 모두 붙은 토큰은 빈 freeBy(free 0)', () => {
  installFigma();
  const f = frame({ id: 'pad', layoutMode: 'VERTICAL', paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16, itemSpacing: 4, boundVariables: { paddingLeft: alias('L2'), itemSpacing: alias('L3') } });
  const { tokens } = extractFromSelection([f]);
  assert.deepEqual(fbOf(tokens, 'spacing/16'), { GAP: 3 });
  assert.deepEqual(fbOf(tokens, 'spacing/4'), {}); // 이미 변수가 붙은 값 — 토큰은 남지만 free = 0
});

test('extract freeBy — 같은 반경은 모서리 4자리(연결 찾기와 같은 단위), 붙은 모서리는 뺀다', () => {
  installFigma();
  const r1 = rect({ id: 'r1', cornerRadius: 8, topLeftRadius: 8, topRightRadius: 8, bottomLeftRadius: 8, bottomRightRadius: 8, width: 100, height: 100 });
  const r2 = rect({ id: 'r2', cornerRadius: 8, topLeftRadius: 8, topRightRadius: 8, bottomLeftRadius: 8, bottomRightRadius: 8, width: 100, height: 100, boundVariables: { topLeftRadius: alias('L4') } });
  const { tokens } = extractFromSelection([r1, r2]);
  const tk = tokens.find((x) => x.name === 'radius/8');
  assert.equal(tk.count, 2);
  assert.deepEqual(tk.freeBy, { CORNER_RADIUS: 7 });
});

test('extract freeBy — 선 두께: 방향별이면 한 방향만 붙어도 나머지는 남음 · 한 값이면 한 방향이라도 붙으면 붙음', () => {
  installFigma();
  const sides = frame({ id: 'sd', strokes: [solid('#000000')], strokeWeight: figma.mixed, strokeTopWeight: 1, strokeRightWeight: 1, strokeBottomWeight: 1, strokeLeftWeight: 1, boundVariables: { strokeTopWeight: alias('L5') } });
  const one = frame({ id: 'one', strokes: [solid('#000000')], strokeWeight: 2, strokeTopWeight: 2, strokeRightWeight: 2, strokeBottomWeight: 2, strokeLeftWeight: 2, boundVariables: { strokeTopWeight: alias('L6') } });
  const { tokens } = extractFromSelection([sides, one]);
  assert.deepEqual(fbOf(tokens, 'stroke-width/1'), { STROKE_FLOAT: 3 });
  assert.deepEqual(fbOf(tokens, 'stroke-width/2'), {});
  assert.deepEqual(fbOf(tokens, 'color/000000'), { STROKE_COLOR: 2 }); // 선 색은 STROKE_COLOR 묶음
});

test('extract freeBy — 비율이 잠긴 크기는 한 자리(lockedSizeState), 잠기지 않으면 축마다', () => {
  installFigma();
  const lk = lockedIcon('lk');
  assert.deepEqual(fbOf(extractFromSelection([lk]).tokens, 'size/20'), { WIDTH_HEIGHT: 1 });
  const lkBound = lockedIcon('lkb', { boundVariables: { height: alias('L7') } });
  assert.deepEqual(fbOf(extractFromSelection([lkBound]).tokens, 'size/20'), {});
  const free = lockedIcon('fr', { constrainProportions: false });
  assert.deepEqual(fbOf(extractFromSelection([free]).tokens, 'size/20'), { WIDTH_HEIGHT: 2 });
});

test('extract freeBy — 글자 칠 TEXT_FILL과 프레임 칠 FRAME_FILL은 다른 묶음 · 그림자 색은 EFFECT_COLOR · 같은 이름 합치기는 같은 키끼리 더함', async () => {
  installFigma();
  const { mergeSameNameTokens, libSameSplit } = await import('../dist/pure.mjs');
  const tx = text('Hi', { id: 'tx', fills: [solid('#101828')], lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 } });
  const fr = frame({ id: 'fr2', fills: [solid('#101828')], effects: [{ ...SHADOW, color: { ...hexToRgb('#101828'), a: 1 } }] });
  const raw = extractFromSelection([tx, fr]).tokens;
  // 추출은 칠(color)과 그림자 색(effectColor)을 따로 토큰으로 — 칠 쪽은 글자 · 프레임 묶음이 나뉜다
  assert.deepEqual(raw.find((tk) => tk.category === 'color').freeBy, { 'ALL_FILLS|TEXT_FILL': 1, 'ALL_FILLS|FRAME_FILL': 1 });
  assert.deepEqual(raw.find((tk) => tk.category === 'effectColor').freeBy, { EFFECT_COLOR: 1 });
  const tokens = mergeSameNameTokens(raw);
  assert.deepEqual(fbOf(tokens, 'color/101828'), { 'ALL_FILLS|TEXT_FILL': 1, 'ALL_FILLS|FRAME_FILL': 1, EFFECT_COLOR: 1 });
  // 채움색과 그림자색이 다른 토큰으로 왔다고 쳐도 합치면 같은 키끼리 더한다
  const merged = mergeSameNameTokens([
    { name: 'color/x', category: 'color', value: '#101828', sources: ['fill'], count: 2, freeBy: { 'ALL_FILLS|FRAME_FILL': 2 } },
    { name: 'color/x', category: 'effectColor', value: '#101828', sources: ['effectColor'], count: 1, freeBy: { 'ALL_FILLS|FRAME_FILL': 1, EFFECT_COLOR: 1 } },
  ]);
  assert.deepEqual(merged[0].freeBy, { 'ALL_FILLS|FRAME_FILL': 3, EFFECT_COLOR: 1 });
  // FRAME_FILL 전용 라이브러리 색 → 프레임 칠 자리는 같은 값, 글자 칠 · 그림자 자리는 남은 자리
  const lib = [{ type: 'COLOR', value: { kind: 'color', hex: '#101828' }, scopes: ['FRAME_FILL'] }];
  const sp = libSameSplit(tokens.filter((tk) => tk.name === 'color/101828'), lib);
  assert.equal(sp.L, 1);
  assert.equal(sp.n, 2);
  assert.equal(sp.left.length, 1);
});

/* ================= themeApply.ts — 다크 D-T1(ia-v3 13.7 "다크" · A.25) ================= */
/** 플러그인 Global · Semantic(둘 다 모드 하나). Dark 모드는 Global에 생긴다. */
function darkFixture() {
  const figma = installFigma();
  withRoot(figma);
  const global = figma.variables.createVariableCollection('Global');
  const semantic = figma.variables.createVariableCollection('Semantic');
  const L = global.defaultModeId;
  const SL = semantic.defaultModeId;
  const mkGlobal = (name, hex, a) => {
    const v = figma.variables.createVariable(name, global, 'COLOR');
    v.scopes = ['FRAME_FILL'];
    v.setValueForMode(L, { ...hexToRgb(hex), ...(a != null ? { a } : {}) });
    return v;
  };
  const al = (v) => figma.variables.createVariableAlias(v);
  /** Semantic 역할 — Light만(또는 dark 칸까지). */
  const role = (name, g, dark) => {
    const v = figma.variables.createVariable(name, semantic, 'COLOR');
    v.setValueForMode(SL, al(g));
    if (dark) v.setValueForMode(dark.mode, dark.value);
    return v;
  };
  const sd = () => findModeByName(semantic.modes, 'Dark', SL)?.modeId;
  const byId = (id) => figma._state.variables.find((v) => v.id === id);
  /** 역할의 Dark가 가리키는 변수 이름. */
  const darkName = (r) => byId(r.valuesByMode[sd()]?.id)?.name;
  const unfilled = async () => countDarkUnfilled(await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getLocalVariablesAsync());
  const gvar = (name) => figma._state.variables.find((v) => v.variableCollectionId === global.id && v.name === name);
  /** 역할의 Dark가 가리키는 변수의 값(#rrggbb). */
  const darkHex = (r) => rgbToHex(byId(r.valuesByMode[sd()].id).valuesByMode[L]);
  /** 목표색에 맞춰졌는가(ΔE ≤ 0.02 — 13.7 "목표색 → Global"). */
  const near = (r, use, hex, o = {}) => oklabDelta(darkHex(r), darkTargetFor({ use, inverse: false, brand: false, alpha: 1, hex, ...o }, o.k ?? 0)) <= 0.02;
  return { figma, global, semantic, L, SL, mkGlobal, al, role, sd, byId, darkName, unfilled, gvar, darkHex, near };
}

test('다크 D-T2 재정의 2 — 처음 누름: Semantic에 Dark · Global 모드 하나 그대로 · 값으로 목표(서피스 · 짙은 배경 · brand · 글자 · 강조 배경 · inverse · 그림자) · 전체 스케일(일반 곡선 · 표시) · 기록 · 다시 누르면 그대로 (ia-v3 13.7)', async () => {
  const f = darkFixture();
  const g0 = f.mkGlobal('color/gray/0', '#ffffff');
  const g50 = f.mkGlobal('color/gray/50-2', '#f1f1f1');
  const g900 = f.mkGlobal('color/gray/900', '#101828');
  const g6 = f.mkGlobal('color/gray/600', '#555555');
  const b600 = f.mkGlobal('color/blue/600', '#2e90fa');
  const veil = f.mkGlobal('color/gray/1000-a8', '#000000', 0.08);
  const bg = f.role('color/background/default', g0);
  const bg2 = f.role('color/background/subtle', g50);
  const brand = f.role('color/background/brand', g900);
  const strong = f.role('color/background/strongest', g900);
  const tx = f.role('color/text/default', g900);
  const sub = f.role('color/text/subtle', g6);
  const accent = f.role('color/background/brand-subtle', b600);
  const inv = f.role('color/text/inverse', g0);
  const sh = f.role('color/shadow/default', veil);
  const before900 = rgbToHex(g900.valuesByMode[f.L]);
  const r = await generateDarkMode();
  assert.equal(r.filled, 9);
  assert.equal(r.targets, 9);
  assert.equal(r.modeCreated, true);
  assert.equal(f.global.modes.length, 1, 'Global은 모드 없음');
  assert.equal(f.semantic.modes.length, 2);
  const darkHex = f.darkHex;
  // 서피스 순번: #ffffff(0) → #1a1a1a · #f1f1f1(1) → #262626
  assert.ok(f.near(bg, 'background', '#ffffff'));
  assert.ok(f.near(bg2, 'background', '#f1f1f1', { k: 1 }));
  assert.notEqual(bg.valuesByMode[f.sd()].id, bg2.valuesByMode[f.sd()].id);
  // brand 이름(4a)과 그 밖 짙은 배경(4b)은 같은 G라도 다른 목표 · 다른 변수
  assert.ok(f.near(brand, 'background', '#101828', { brand: true }));
  assert.ok(f.near(strong, 'background', '#101828'), '#465063 근처');
  assert.notEqual(brand.valuesByMode[f.sd()].id, strong.valuesByMode[f.sd()].id);
  // 글자 — 밝기 뒤집기(규칙 7)
  assert.ok(f.near(sub, 'text', '#555555'));
  assert.ok(f.near(tx, 'text', '#101828'), '짙은 글자 → 밝기 뒤집은 글자');
  assert.ok(hexToOklch(darkHex(tx)).l > 0.8);
  // 강조 배경 · inverse 글자 · 그림자는 Light와 같은 G
  assert.equal(f.darkName(accent), 'color/blue/600');
  assert.equal(f.darkName(inv), 'color/gray/0', 'inverse 글자는 그대로(DK-D16)');
  assert.equal(f.darkName(sh), 'color/gray/1000-a8');
  // 전체 스케일 — 쓸 역할의 계열(gray)만 · 일반 곡선 · scale 표시. 강조 배경(규칙 5)의 blue는 만들지 않음
  for (const s of [50, 100, 200, 300, 400, 500, 700, 800, 950]) assert.ok(f.gvar(`color/gray/${s}`), `gray/${s}`);
  assert.equal(f.gvar('color/blue/50'), undefined, '규칙 5 계열은 스케일 없음');
  const g100 = f.gvar('color/gray/100');
  assert.ok(Math.abs(hexToOklch(rgbToHex(g100.valuesByMode[f.L])).l - 0.97) < 0.01, '일반 곡선 L');
  assert.equal(g100.getPluginData('dsl.darkScale'), `scale:${rgbToHex(g100.valuesByMode[f.L])}`);
  assert.equal(g900.getPluginData('dsl.darkScale'), '', '이미 있던 변수는 표시 없음');
  assert.equal(rgbToHex(g900.valuesByMode[f.L]), before900, '이미 있는 단계 값은 그대로');
  assert.equal(f.byId(strong.valuesByMode[f.sd()].id).getPluginData('dsl.darkScale'), 'target', '목표용으로 만든 스텝은 target 표시');
  assert.equal(r.scaleAdded, f.figma._state.variables.filter((v) => v.variableCollectionId === f.global.id && v.getPluginData('dsl.darkScale')).length);
  assert.deepEqual(readDarkPick(bg)[f.sd()], { l: `alias:${g0.id}`, d: bg.valuesByMode[f.sd()].id ? `alias:${bg.valuesByMode[f.sd()].id}` : '', by: 'calc' });
  assert.equal(await f.unfilled(), 0);
  const r2 = await generateDarkMode();
  assert.deepEqual(r2, { filled: 0, kept: 0, targets: 9, changed: false }, '다시 누르면 Global · Dark 그대로');
});

test('다크 재정의 2 — 목표 맞추기: ΔE ≤ 0.02면 기존 스텝 · 서로 다른 목표는 서로 다른 변수 · 후보에서 isManual · dark/ 빼기 · 쓰지 않는 역할의 변수는 쓸 역할이 가져가지 않음', async () => {
  const f = darkFixture();
  const g0 = f.mkGlobal('color/gray/0', '#ffffff');
  const g9 = f.mkGlobal('color/gray/900', '#111111');
  // #111111 글자의 목표 #cacaca에 가까운 기존 스텝(ΔE 작음) · dark/ 이름 · 직접 만든 변수는 후보 아님
  const near = f.mkGlobal('color/gray/250', '#cbcbcb');
  const dk = f.mkGlobal('dark/text', '#cacaca');
  const tx = f.role('color/text/default', g9);
  const r = await generateDarkMode();
  assert.equal(r.filled, 1);
  assert.equal(tx.valuesByMode[f.sd()].id, near.id, 'ΔE ≤ 0.02면 그 스텝(dark/ 이름은 후보 아님)');
  assert.notEqual(tx.valuesByMode[f.sd()].id, dk.id);
  // 같은 G를 가리키는 다른 쓰임(목표가 같으면 같은 변수)
  const ic = f.role('color/icon/default', g9, { mode: f.sd(), value: f.al(g9) });
  await generateDarkMode();
  assert.equal(ic.valuesByMode[f.sd()].id, near.id, '같은 목표 hex는 같은 변수');
  // 쓰지 않는 역할(tx · ic — calc 그대로)이 가진 변수를 다른 목표(#111827 글자 → 비슷한 회색)가 가져가지 않는다
  const g9b = f.mkGlobal('color/slate/900', '#141414');
  const tx2 = f.role('color/text/strong', g9b, { mode: f.sd(), value: f.al(g9b) });
  await generateDarkMode();
  assert.notEqual(tx2.valuesByMode[f.sd()].id, near.id, '서로 다른 목표는 서로 다른 변수');
  assert.equal(tx.valuesByMode[f.sd()].id, near.id);
  const r3 = await generateDarkMode();
  assert.equal(r3.filled, 0, '다시 누르면 그대로');
  void g0;
});

test('다크 재정의 2 — DK-D21 회색 목표는 회색 후보만: text #000 목표 #f5f5f5가 민트빛 #eff8f3(ΔE 0.0116)을 가리키지 않고 새 회색 스텝', async () => {
  const f = darkFixture();
  const g1000 = f.mkGlobal('color/gray/1000', '#000000');
  const mint = f.mkGlobal('color/gray/50', '#eff8f3');
  const tx = f.role('color/text/default', g1000);
  f.role('color/background/strong', mint);
  const r = await generateDarkMode();
  assert.notEqual(tx.valuesByMode[f.sd()].id, mint.id, '민트빛 후보는 회색 목표가 고르지 않음');
  assert.ok(hexToOklch(f.darkHex(tx)).c < 0.008, '회색 스텝');
  assert.ok(f.near(tx, 'text', '#000000'));
  // 색기 있는 목표는 후보를 가리지 않는다 — 성공 배경은 색기 있는 짙은 서피스
  assert.equal(r.filled, 2);
  const r2 = await generateDarkMode();
  assert.equal(r2.filled, 0, '다시 누르면 그대로');
});

test('다크 재정의 2 — DK-D20 갱신: scale 표시는 값이 표시와 같을 때만 곡선 값으로 · 직접 고친 값 · target · 표시 없는 변수는 그대로', async () => {
  const f = darkFixture();
  const g9 = f.mkGlobal('color/gray/900', '#111111');
  f.role('color/text/default', g9);
  await generateDarkMode();
  const s100 = f.gvar('color/gray/100');
  const s200 = f.gvar('color/gray/200');
  const v100 = rgbToHex(s100.valuesByMode[f.L]);
  // 옛 곡선으로 만든 것처럼 — 값과 표시를 함께 바꿈(갱신 대상) · s200은 사용자가 직접 고침(표시와 다름)
  s100.setValueForMode(f.L, hexToRgb('#d9d9d9'));
  s100.setPluginData('dsl.darkScale', 'scale:#d9d9d9');
  s200.setValueForMode(f.L, hexToRgb('#abcdef'));
  const r = await generateDarkMode();
  assert.equal(rgbToHex(s100.valuesByMode[f.L]), v100, '표시 있는 스케일은 곡선 값으로 갱신');
  assert.equal(s100.getPluginData('dsl.darkScale'), `scale:${v100}`);
  assert.equal(rgbToHex(s200.valuesByMode[f.L]), '#abcdef', '직접 고친 값은 그대로');
  assert.equal(r.changed, true);
});

test('다크 D-T2 — 다시 누름 표: Dark 직접 바꿈(k · user) · Light 바뀜(n) · 나중에 만든 역할(Dark = Light → n) · 기록 없이 Dark ≠ Light(k) · 사용자 팔레트를 가리키는 역할도 대상(B.154 DU-D1)', async () => {
  const f = darkFixture();
  const g0 = f.mkGlobal('color/gray/0', '#ffffff');
  const g900 = f.mkGlobal('color/gray/900', '#101828');
  const a = f.role('color/background/default', g0);
  const b = f.role('color/text/default', g900);
  const userCol = f.figma.variables.createVariableCollection('Brand');
  const uv = f.figma.variables.createVariable('brand/blue', userCol, 'COLOR');
  uv.setValueForMode(userCol.defaultModeId, hexToRgb('#0000ff'));
  f.role('color/text/link', uv);
  let r = await generateDarkMode();
  assert.equal(r.targets, 3, '사용자 팔레트(값 하나짜리 계층 1)를 가리키는 역할도 대상(B.154 DU-D1)');
  const d = f.sd();
  // Dark 직접 바꿈
  a.setValueForMode(d, f.al(g900));
  r = await generateDarkMode();
  assert.deepEqual([r.filled, r.kept], [0, 1]);
  assert.equal(readDarkPick(a)[d].by, 'user');
  // Light 바뀜
  b.setValueForMode(f.SL, f.al(f.gvar('color/gray/600')));
  assert.equal(await f.unfilled(), 1, 'calc인데 Light가 바뀌면 연결이 없는 역할');
  r = await generateDarkMode();
  assert.equal(r.filled, 1);
  assert.ok(f.near(b, 'text', '#555555') || f.near(b, 'text', rgbToHex(f.gvar('color/gray/600').valuesByMode[f.L])), 'Light가 바뀐 G로 다시 계산');
  // 나중에 만든 역할 — 모든 모드에 같은 별칭
  const c = f.role('color/border/default', f.gvar('color/gray/200'), { mode: d, value: f.al(f.gvar('color/gray/200')) });
  assert.equal(await f.unfilled(), 1);
  r = await generateDarkMode();
  assert.equal(r.filled, 1);
  assert.ok(f.near(c, 'border', rgbToHex(f.gvar('color/gray/200').valuesByMode[f.L])));
  // 기록 없이 Dark ≠ Light → user
  const e = f.role('color/icon/default', g900, { mode: d, value: f.al(g0) });
  assert.equal(await f.unfilled(), 0, '기록 없이 Dark ≠ Light는 연결된 역할');
  r = await generateDarkMode();
  assert.equal(r.filled, 0);
  assert.equal(readDarkPick(e)[d].by, 'user');
  assert.equal(f.darkName(e), 'color/gray/0');
});

test('다크 D-T2 — 거절 · 대상 없음: Semantic 없음 → errNoCol · Semantic 기본 모드 이름이 Dark뿐 → errSameMode · 모드 추가 실패 → 아무것도 안 바뀜 · 대상 0이면 만든 모드를 지운다', async () => {
  const figma = installFigma();
  figma.variables.createVariableCollection('Global');
  assert.equal((await generateDarkMode()).error, t('dark.errNoCol'));
  const f = darkFixture();
  f.semantic.modes[0].name = 'Dark';
  assert.equal((await generateDarkMode()).error, t('dark.errSameMode'));
  f.semantic.modes[0].name = 'Light';
  f.semantic._addModeFails = 'limit';
  const r = await generateDarkMode();
  assert.ok(r.error.includes('limit'));
  assert.equal(f.semantic.modes.length, 1);
  f.semantic._addModeFails = undefined;
  const r2 = await generateDarkMode();
  assert.deepEqual(r2, { filled: 0, kept: 0, targets: 0, changed: true });
  assert.equal(f.semantic.modes.length, 1, '쓴 칸이 없으면 만든 모드를 지운다');
});

test('다크 D-T2 — 옛 구조(Semantic Dark가 dark/… 를 가리킴)는 옮기기 없이 그대로(k) · 스텝을 만들지 않는다', async () => {
  const f = darkFixture();
  const g0 = f.mkGlobal('color/gray/0', '#ffffff');
  const dk = f.mkGlobal('dark/color/gray/0', '#121212');
  const d = f.semantic.addMode('Dark');
  const bg = f.role('color/background/default', g0, { mode: d, value: f.al(dk) });
  const n = f.figma._state.variables.length;
  const r = await generateDarkMode();
  assert.deepEqual(r, { filled: 0, kept: 1, targets: 1, changed: true, renamed: true });
  assert.equal(f.figma._state.variables.length, n, '쓸 역할이 없으면 스케일도 없음');
  assert.equal(f.darkName(bg), 'dark/color/gray/0');
});

test('B.113 ML-D1–ML-D5 — [다크 만들기] 끝에 Semantic 기본 모드 이름 Light', async () => {
  const names = (c) => c.modes.map((m) => m.name);
  const setup = (modes) => {
    const f = darkFixture();
    f.semantic.modes[0].name = modes[0];
    for (const m of modes.slice(1)) f.semantic.addMode(m);
    return f;
  };
  // Mode 1 → Light · Dark(새로 만듦)
  let f = setup(['Mode 1']);
  let bg = f.role('color/background/default', f.mkGlobal('color/gray/0', '#ffffff'));
  let r = await generateDarkMode();
  assert.equal(r.renamed, true);
  assert.equal(r.modeCreated, true);
  assert.equal(r.changed, true);
  assert.deepEqual(names(f.semantic), ['Light', 'Dark']);
  assert.deepEqual(names(f.global), ['Mode 1'], 'Global 모드 이름은 그대로');
  // 다시 누르면 이미 Light — 그대로 · renamed 없음
  r = await generateDarkMode();
  assert.equal(r.renamed, undefined);
  assert.deepEqual(names(f.semantic), ['Light', 'Dark']);
  // Mode 1 · Dark(이미 연결됨 — upToDate)도 이름만 맞춤 · changed(→ commitUndo 한 묶음)
  f.semantic.renameMode(f.SL, 'Mode 1');
  r = await generateDarkMode();
  assert.equal(r.filled, 0);
  assert.equal(r.renamed, true);
  assert.equal(r.changed, true);
  assert.deepEqual(names(f.semantic), ['Light', 'Dark']);
  // 기본이 이미 light(공백 · 대소문자 무시) — 그대로
  f.semantic.renameMode(f.SL, ' light ');
  r = await generateDarkMode();
  assert.equal(r.renamed, undefined);
  assert.equal(names(f.semantic)[0], ' light ');
  // 다른 모드에 Light — 그대로
  f = setup(['Mode 1', 'Light', 'Dark']);
  f.role('color/background/default', f.mkGlobal('color/gray/0', '#ffffff'));
  r = await generateDarkMode();
  assert.equal(r.error, undefined);
  assert.equal(r.renamed, undefined);
  assert.deepEqual(names(f.semantic), ['Mode 1', 'Light', 'Dark']);
  // 기본 Dark + 다른 Dark → 기본 Light(Q1 A)
  f = setup(['Dark', 'Dark']);
  f.role('color/background/default', f.mkGlobal('color/gray/0', '#ffffff'));
  r = await generateDarkMode();
  assert.equal(r.error, undefined);
  assert.equal(r.renamed, true);
  assert.deepEqual(names(f.semantic), ['Light', 'Dark']);
  // 기본 Dark만 — 지금 거절 · 이름 그대로
  f = setup(['Dark']);
  f.role('color/background/default', f.mkGlobal('color/gray/0', '#ffffff'));
  r = await generateDarkMode();
  assert.equal(r.error, t('dark.errSameMode'));
  assert.equal(r.renamed, undefined);
  assert.deepEqual(names(f.semantic), ['Dark']);
  // 모드 셋(Tablet) — 모드 수와 상관없이 바꿈
  f = setup(['Mode 1', 'Tablet', 'Dark']);
  f.role('color/background/default', f.mkGlobal('color/gray/0', '#ffffff'));
  r = await generateDarkMode();
  assert.equal(r.renamed, true);
  assert.deepEqual(names(f.semantic), ['Light', 'Tablet', 'Dark']);
  // 대상 역할 0 · 새 Dark를 지운 실행 — 이름 그대로
  f = setup(['Mode 1']);
  r = await generateDarkMode();
  assert.deepEqual(r, { filled: 0, kept: 0, targets: 0, changed: true });
  assert.deepEqual(names(f.semantic), ['Mode 1']);
  // 대상 역할 0 · Dark가 원래 있음(dark.nothing) — 이름 그대로
  f = setup(['Mode 1', 'Dark']);
  r = await generateDarkMode();
  assert.equal(r.targets, 0);
  assert.equal(r.renamed, undefined);
  assert.deepEqual(names(f.semantic), ['Mode 1', 'Dark']);
  // renameMode 예외 — 실행은 성공 · renamed 없음
  f = setup(['Mode 1']);
  bg = f.role('color/background/default', f.mkGlobal('color/gray/0', '#ffffff'));
  const orig = f.semantic.renameMode;
  f.semantic.renameMode = () => {
    throw new Error('rename failed');
  };
  r = await generateDarkMode();
  f.semantic.renameMode = orig;
  assert.equal(r.error, undefined);
  assert.equal(r.filled, 1);
  assert.equal(r.renamed, undefined);
  assert.equal(names(f.semantic)[0], 'Mode 1');
  assert.ok(f.darkName(bg));
  // 사용자 컬렉션 모드 이름은 그대로
  f = setup(['Mode 1']);
  const user = f.figma.variables.createVariableCollection('시맨틱 색');
  user.addMode('Dark');
  f.role('color/background/default', f.mkGlobal('color/gray/0', '#ffffff'));
  r = await generateDarkMode();
  assert.equal(r.renamed, true);
  assert.deepEqual(names(user), ['Mode 1', 'Dark']);
});

test('B.113 ML-D2 — needMigrate · darkSource 답에서는 이름을 바꾸지 않음', async () => {
  const f = darkFixture();
  const GD = f.global.addMode('Dark');
  const x = f.mkGlobal('color/gray/0', '#ffffff');
  x.setValueForMode(GD, hexToRgb('#123456'));
  x.setPluginData(DARK_FILL_KEY, JSON.stringify({ [GD]: { f: f.L, l: '#FFFFFFFF', d: '#123456FF', by: 'user' } }));
  f.role('color/background/default', x);
  const r = await generateDarkMode();
  assert.ok(r.needMigrate);
  assert.equal(r.renamed, undefined);
  assert.equal(f.semantic.modes[0].name, 'Mode 1');
  const r2 = await generateDarkMode(true);
  assert.equal(r2.renamed, true, '옮기기 승인 실행 — 끝에 Dark가 남고 대상이 있으면 바꿈');
  assert.equal(f.semantic.modes[0].name, 'Light');
});

test('다크 D-T2 D-T1 옮기기 — needMigrate.lost(쓰기 없음) · 승인 뒤 사용자 Dark 값: 같은 값 스텝(X 먼저 · 이름순) · 없으면 새 스텝 · 별칭 칸 대상 · calc 칸은 규칙 스텝 · Global Dark 모드 · darkFill 지움', async () => {
  const f = darkFixture();
  const GD = f.global.addMode('Dark');
  const fill = (x, rec) => x.setPluginData(DARK_FILL_KEY, JSON.stringify({ [GD]: rec }));
  const x1 = f.mkGlobal('color/gray/0', '#ffffff');
  x1.setValueForMode(GD, hexToRgb('#121212'));
  fill(x1, { f: f.L, l: '#FFFFFFFF', d: '#121212FF', by: 'calc' }); // 공식 값 — 옮기지 않음
  const x2 = f.mkGlobal('color/blue/600', '#1570ef');
  x2.setValueForMode(GD, hexToRgb('#aabbcc'));
  fill(x2, { f: f.L, l: '#1570EFFF', d: '#AABBCCFF', by: 'user' }); // 같은 값 없음 → 새 스텝
  const x3 = f.mkGlobal('color/red/500', '#f04438');
  x3.setValueForMode(GD, hexToRgb('#ffffff'));
  fill(x3, { f: f.L, l: '#F04438FF', d: '#000000FF', by: 'calc' }); // calc인데 GD ≠ d → 사용자 값 · 같은 값 gray/0
  const x4 = f.mkGlobal('color/green/500', '#12b76a');
  x4.setValueForMode(GD, hexToRgb('#00ff00'));
  fill(x4, { f: f.L, l: '#12B76AFF', d: '#00FF00FF', by: 'user' }); // 역할 없음 → 잃는 값
  const x5 = f.mkGlobal('color/teal/500', '#15b79e');
  x5.setValueForMode(GD, f.al(x1)); // 기록 없이 GD ≠ 기본 → 별칭 대상 그대로
  const bg = f.role('color/background/default', x1);
  const brand = f.role('color/background/brand', x2);
  const danger = f.role('color/text/danger', x3);
  const teal = f.role('color/text/teal', x5);
  const n0 = f.figma._state.variables.length;
  let r = await generateDarkMode();
  assert.deepEqual(r, { filled: 0, kept: 0, targets: 0, needMigrate: { lost: 1 } });
  assert.equal(f.global.modes.length, 2, '확인 전에는 아무것도 바꾸지 않음');
  assert.equal(f.semantic.modes.length, 1);
  assert.equal(f.figma._state.variables.length, n0);
  r = await generateDarkMode(true);
  assert.deepEqual(r.migrated, { moved: 3, added: 1 });
  assert.equal(f.global.modes.length, 1, 'Global Dark 모드 지움');
  for (const x of [x1, x2, x3, x4, x5]) assert.equal(x.getPluginData(DARK_FILL_KEY), '', 'D-T1 기록 지움');
  assert.equal(rgbToHex(f.byId(brand.valuesByMode[f.sd()].id).valuesByMode[f.L]), '#aabbcc', '새 스텝 값');
  assert.equal(f.darkName(danger), 'color/gray/0', '같은 값 스텝');
  assert.equal(f.darkName(teal), 'color/gray/0', '별칭 칸 대상 그대로');
  assert.ok(f.near(bg, 'background', '#ffffff'), 'calc 칸은 규칙 값(서피스)');
  assert.equal(readDarkPick(brand)[f.sd()].by, 'user');
  assert.equal(readDarkPick(bg)[f.sd()].by, 'calc');
  assert.equal(r.filled, 1);
  assert.equal(r.kept, 0);
  assert.equal(await f.unfilled(), 0);
});

test('다크 D-T2 — darkPrereq: D-T1 구조면 darkOld · hasDarkMode · Semantic 모드 둘이면 hasDarkMode · darkOldManual 늘 거짓', async () => {
  const f = darkFixture();
  f.mkGlobal('color/gray/0', '#ffffff');
  const cv = async () => darkPrereq(await f.figma.variables.getLocalVariableCollectionsAsync(), await f.figma.variables.getLocalVariablesAsync());
  assert.deepEqual(await cv(), { hasDarkMode: false, darkUnfilled: 0, darkOld: false, darkOldManual: false });
  const gd = f.global.addMode('Dark');
  assert.deepEqual(await cv(), { hasDarkMode: true, darkUnfilled: 0, darkOld: true, darkOldManual: false });
  f.global.removeMode(gd);
  f.semantic.addMode('Dark');
  f.role('color/background/default', f.gvar('color/gray/0'));
  assert.deepEqual(await cv(), { hasDarkMode: true, darkUnfilled: 1, darkOld: false, darkOldManual: false });
});

test('code.ts — GENERATE_DARK_MODE(D-T2): needMigrate는 커밋 · VARIABLES 없음 · 옮기기 + 연결이 ⌘Z 한 번 · changed 없음 · PREREQ darkOld · darkUnfilled · 바뀐 것 없으면 커밋 없음', async () => {
  const f = darkFixture();
  const GD = f.global.addMode('Dark');
  const w = f.mkGlobal('color/gray/0', '#ffffff');
  w.setValueForMode(GD, hexToRgb('#101010'));
  f.role('color/background/default', w);
  const p = await loadPlugin(f.figma);
  f.figma._undo = 0;
  let out = await p.send({ type: 'GET_PREREQ' });
  assert.equal(ofType(out, 'PREREQ_STATE')[0].darkOld, true);
  out = await p.send({ type: 'GENERATE_DARK_MODE' });
  assert.deepEqual(ofType(out, 'DARK_MODE_RESULT'), [{ type: 'DARK_MODE_RESULT', filled: 0, kept: 0, targets: 0, needMigrate: { lost: 0 } }]);
  assert.equal(f.figma._undo, 0);
  assert.equal(ofType(out, 'VARIABLES').length, 0);
  out = await p.send({ type: 'GENERATE_DARK_MODE', migrate: true });
  const r = ofType(out, 'DARK_MODE_RESULT')[0];
  assert.equal('changed' in r, false);
  assert.deepEqual(r.migrated, { moved: 1, added: 1 });
  assert.equal(f.figma._undo, 1, '옮기기 + 연결 전체가 ⌘Z 한 번');
  const pre = ofType(out, 'PREREQ_STATE')[0];
  assert.equal(pre.darkOld, false);
  assert.equal(pre.darkUnfilled, 0);
  await p.send({ type: 'GENERATE_DARK_MODE' });
  const u = f.figma._undo;
  await p.send({ type: 'GENERATE_DARK_MODE' });
  assert.equal(f.figma._undo, u, '바뀐 것 없으면 커밋 없음');
});

test('다크 D-T2 — createSemanticAliases: 새로 만드는 역할은 모든 모드에 같은 별칭 · 이미 있는 역할 값 바꾸기는 기본 모드만', async () => {
  const f = darkFixture();
  f.global.setPluginData('dsl.owned', 'global');
  f.semantic.setPluginData('dsl.owned', 'semantic');
  const a = f.mkGlobal('color/neutral/50', '#fafafa');
  const b = f.mkGlobal('color/neutral/900', '#171717');
  const d = f.semantic.addMode('Dark');
  await createSemanticAliases({ 'color/background/default': 'color/neutral/50' });
  const role = findVar(f.figma, 'Semantic', 'color/background/default');
  assert.deepEqual(role.valuesByMode[d], { type: 'VARIABLE_ALIAS', id: a.id }, '새 역할은 Dark 칸도 같은 별칭');
  role.setValueForMode(d, f.al(b));
  await createSemanticAliases({ 'color/background/default': 'color/neutral/900' });
  assert.deepEqual(role.valuesByMode[f.SL], { type: 'VARIABLE_ALIAS', id: b.id });
  assert.deepEqual(role.valuesByMode[d], { type: 'VARIABLE_ALIAS', id: b.id }, '이미 있는 역할의 Dark 칸은 그대로(사용자가 넣은 값)');
});

test('ensureDarkMode — 기본이 아닌 Dark(공백 · 대소문자 무시)를 쓰고, 없으면 만든다 · 기본 모드 이름이 Dark여도 집지 않는다', () => {
  const figma = installFigma();
  const col = figma.variables.createVariableCollection('Global');
  const first = ensureDarkMode(col);
  assert.equal(first.created, true);
  assert.equal(DARK_MODE_NAME, 'Dark');
  assert.equal(ensureDarkMode(col).modeId, first.modeId);
  const col2 = figma.variables.createVariableCollection('Other');
  col2.modes[0].name = 'Dark';
  const id = col2.addMode(' DARK ');
  assert.equal(ensureDarkMode(col2).modeId, id);
  assert.equal(findModeByName(col2.modes, 'dark').modeId, col2.defaultModeId, '빼는 모드를 주지 않으면 기본 모드도 집는다');
});

/* ---- 7-5 용도 어긋남(ia-v4 §2.3-7 "무료 · 용도 더함" · §4.1 u · B.33) ---- */
const blackFrame = (id = 'bf') => ({
  type: 'FRAME', id, name: id,
  fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }],
  strokes: [], effects: [],
  layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', layoutMode: 'NONE',
});
const strokeOnlyBlack = async () => {
  await createTokens([{ name: 'color/000000', category: 'color', sources: ['stroke'], value: '#000000', uses: [{ name: 'color/border', count: 1 }] }], 16);
  return globalThis.figma._state.variables.find((v) => v.name === 'color/000000');
};

// S-2(ia-v4 §2.9 S2-P3 · SC-D31 ⑧)로 기대가 바뀜: 유료도 붙인다 — 사유 `scope-add`(u)는 없어지고 후보 + `scopeAdd`가 된다(새 Semantic으로 감싸고 Global에 용도를 더함).
test('B.33 ① 유료 — 선 용도만 있는 플러그인 Global + 같은 색 칠 → 후보(새 Semantic) + scopeAdd · 미리보기는 변수 그대로 → 연결 뒤 Global 용도에 ALL_FILLS', async () => {
  const figma = installFigma();
  const g = await strokeOnlyBlack();
  assert.deepEqual(g.scopes, ['STROKE_COLOR']);
  const res = await bindSelection([blackFrame()], false);
  assert.equal(res.reasons['scope-add'], undefined);
  assert.equal(res.reasons['no-match'] ?? 0, 0);
  assert.equal(res.bound, 1);
  assert.equal(res.candidates[0].scopeAdd, 'ALL_FILLS');
  assert.equal(res.candidates[0].newRole.globalId, g.id);
  assert.equal(res.make, undefined, '새로 만들 값이 아니다');
  assert.deepEqual(g.scopes, ['STROKE_COLOR'], '미리보기는 변수를 바꾸지 않는다');
  const node = blackFrame('bf1');
  const run = await bindSelection([node], true);
  assert.equal(run.bound, 1);
  assert.equal(roleTarget(figma, node.fills[0].boundVariables.color.id), g.id);
  assert.deepEqual([...g.scopes].sort(), ['ALL_FILLS', 'STROKE_COLOR']);
});

test('B.33 ② 사용자 컬렉션 Global은 용도를 존중 — no-match 그대로', async () => {
  const figma = installFigma();
  mkVar(figma, 'black', 'COLOR', ['STROKE_COLOR'], { r: 0, g: 0, b: 0, a: 1 });
  const res = await bindSelection([blackFrame()], false);
  assert.equal(res.reasons['no-match'], 1);
  assert.equal(res.reasons['scope-add'] ?? 0, 0);
});

// SC-D38(2026-11-26 — SC-D32 ①을 뒤집음)로 기대가 바뀜: 직접 만든 변수도 용도 예외에 든다 — 유료 · 무료 모두 후보 + `scopeAdd`,
// 연결 뒤 그 변수의 용도가 더해진다(전의 "붙지 않음 · 용도 그대로"는 없앤다). 값은 바뀌지 않는다.
test('B.33 ②′ · ②″ 플러그인 Global 컬렉션의 직접 만든 변수 — 유료 · 무료 모두 후보 + scopeAdd, 연결 뒤 용도가 더해짐 · 값 그대로(SC-D38)', async () => {
  const figma = installFigma();
  const g = await strokeOnlyBlack();
  g.setPluginData('dsl.manual', '1');
  const value = JSON.stringify(g.valuesByMode);
  const paid = await bindSelection([blackFrame()], false);
  assert.equal(paid.reasons['scope-add'], undefined);
  assert.equal(paid.bound, 1);
  assert.equal(paid.candidates[0].scopeAdd, 'ALL_FILLS');
  assert.equal(paid.candidates[0].newRole.globalId, g.id);
  assert.deepEqual(g.scopes, ['STROKE_COLOR'], '미리보기는 변수를 바꾸지 않는다');
  const dryFree = await bindSelection([blackFrame()], false, {}, { noNewRoles: true });
  assert.equal(dryFree.candidates[0].variableId, g.id);
  assert.equal(dryFree.candidates[0].scopeAdd, 'ALL_FILLS');
  const node = blackFrame('bf2');
  const free = await bindSelection([node], true, {}, { noNewRoles: true });
  assert.equal(free.reasons['scope-add'], undefined);
  assert.equal(free.bound, 1);
  assert.equal(node.fills[0].boundVariables.color.id, g.id);
  assert.deepEqual([...g.scopes].sort(), ['ALL_FILLS', 'STROKE_COLOR']);
  assert.equal(JSON.stringify(g.valuesByMode), value, '값은 그대로');
  assert.equal(figma._state.variables.filter((v) => v.name.startsWith('color/000000')).length, 1, '같은 값의 Global을 새로 만들지 않는다');
});

// S-2: 기대는 그대로(이름이 다른 숫자 변수는 섞이지 않는다 — SC-D34) — 제목만 고침. 숫자 예외는 같은 이름 · 같은 값일 때만이다.
test('B.33 ③ 숫자 예외는 같은 이름일 때만 — 플러그인 spacing/16(GAP) + 반경 16 → no-match(섞이지 않음)', async () => {
  installFigma();
  await createTokens([{ name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 }], 16);
  const node = { ...blackFrame('r16'), fills: [], cornerRadius: 16, topLeftRadius: 16, topRightRadius: 16, bottomLeftRadius: 16, bottomRightRadius: 16 };
  const res = await bindSelection([node], false);
  assert.equal(res.reasons['scope-add'] ?? 0, 0);
  assert.ok((res.reasons['no-match'] ?? 0) >= 1);
});

test('B.33 ④ 무료 — 미리보기 후보 scopeAdd(ALL_FILLS) · 변수 그대로 → 실제 연결 뒤 용도 더함 · 붙음', async () => {
  installFigma();
  const g = await strokeOnlyBlack();
  const dry = await bindSelection([blackFrame()], false, {}, { noNewRoles: true });
  assert.equal(dry.bound, 1);
  assert.equal(dry.candidates[0].scopeAdd, 'ALL_FILLS');
  assert.equal(dry.candidates[0].variableId, g.id);
  assert.deepEqual(g.scopes, ['STROKE_COLOR'], '미리보기는 변수를 바꾸지 않는다');
  const node = blackFrame('bf3');
  const res = await bindSelection([node], true, {}, { noNewRoles: true });
  assert.equal(res.bound, 1);
  assert.equal(node.fills[0].boundVariables.color.id, g.id);
  assert.deepEqual([...g.scopes].sort(), ['ALL_FILLS', 'STROKE_COLOR']);
});

// S-2: ④의 유료 갈래(SC-D31 ⑧ — 유료는 새 Semantic으로 감싸고 Global에 용도를 더한다. Semantic의 용도는 역할 이름에서).
test('B.33 ④ 유료 — 후보는 새 Semantic(color/background/default) + scopeAdd → 연결 뒤 Semantic이 Global을 가리키고 Global 용도에 ALL_FILLS', async () => {
  const figma = installFigma();
  const g = await strokeOnlyBlack();
  const dry = await bindSelection([blackFrame()], false);
  assert.equal(dry.candidates[0].newRole.name, 'color/background/default');
  assert.equal(dry.candidates[0].scopeAdd, 'ALL_FILLS');
  const node = blackFrame('bf4');
  const res = await bindSelection([node], true);
  assert.equal(res.bound, 1);
  assert.equal(res.newRoles, 1);
  const role = figma._state.variables.find((v) => v.id === node.fills[0].boundVariables.color.id);
  assert.equal(role.name, 'color/background/default');
  assert.deepEqual([...role.scopes].sort(), ['FRAME_FILL', 'SHAPE_FILL']);
  assert.equal(Object.values(role.valuesByMode)[0].id, g.id);
  assert.deepEqual([...g.scopes].sort(), ['ALL_FILLS', 'STROKE_COLOR']);
});

test('V-F4 mergeScopes — 피그마에서 켠 TEXT_CONTENT · FONT_STYLE · 문단 · 색 불투명도 용도를 지우지 않는다(용도표 23개)', async () => {
  const { mergeScopes } = await import('../dist/figma-lib.mjs');
  assert.deepEqual(mergeScopes(['TEXT_CONTENT'], ['FONT_FAMILY'], 'STRING').sort(), ['FONT_FAMILY', 'TEXT_CONTENT']);
  assert.deepEqual(mergeScopes(['FONT_STYLE'], ['FONT_FAMILY'], 'STRING').sort(), ['FONT_FAMILY', 'FONT_STYLE']);
  assert.deepEqual(mergeScopes(['PARAGRAPH_SPACING', 'COLOR_OPACITY'], ['GAP'], 'FLOAT').sort(), ['COLOR_OPACITY', 'GAP', 'PARAGRAPH_SPACING']);
});

test('B.33 mergeScopes — ALL_FILLS가 들어가면 개별 칠 용도를 빼고, ALL_SCOPES면 그대로', async () => {
  const { mergeScopes } = await import('../dist/figma-lib.mjs');
  assert.deepEqual(mergeScopes(['FRAME_FILL', 'STROKE_COLOR'], ['ALL_FILLS'], 'COLOR').sort(), ['ALL_FILLS', 'STROKE_COLOR']);
  assert.deepEqual(mergeScopes(['ALL_SCOPES'], ['ALL_FILLS'], 'COLOR'), ['ALL_SCOPES']);
  assert.deepEqual(mergeScopes(['GAP'], ['CORNER_RADIUS'], 'FLOAT').sort(), ['CORNER_RADIUS', 'GAP']);
});

/* ---- 7-8 A 만들기 연결 단계 — only(ia-v4 §4.3 B.35 ①) ---- */
test('B.35 only — 켠 값 · 묶음만 붙고, 끈 값 · 같은 값 다른 용도 자리는 그대로', async () => {
  installFigma();
  await createTokens([
    { name: 'color/000000', category: 'color', sources: ['fill'], value: '#000000', uses: [{ name: 'color/background', count: 1 }] },
    { name: 'color/ff0000', category: 'color', sources: ['fill'], value: '#ff0000', uses: [{ name: 'color/background', count: 1 }] },
    { name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 },
  ], 16);
  const mk = (id, hex, gap) => ({
    type: 'FRAME', id, name: id, fills: [{ type: 'SOLID', color: hex === '#000000' ? { r: 0, g: 0, b: 0 } : { r: 1, g: 0, b: 0 } }], strokes: [], effects: [],
    layoutMode: 'HORIZONTAL', itemSpacing: gap, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', children: [], parent: { type: 'PAGE' },
    setBoundVariable(field, v) { (this._bound ??= {})[field] = v.id; },
  });
  const a = mk('a', '#000000', 16);
  const b = mk('b', '#ff0000', 16);
  const all = await bindSelection([mk('a0', '#000000', 16), mk('b0', '#ff0000', 16)], false, {}, { noNewRoles: true });
  assert.ok(all.bound >= 2, '거르지 않으면 두 색 모두 후보');
  // #000000(칠 · 프레임)만 켬 — #ff0000 · 간격 16은 끔
  const res = await bindSelection([a, b], true, {}, { noNewRoles: true, only: [{ value: '#000000', groups: ['ALL_FILLS|FRAME_FILL'] }] });
  assert.equal(res.bound, 1);
  assert.ok(a.fills[0].boundVariables?.color, '켠 값은 붙음');
  assert.equal(b.fills[0].boundVariables, undefined, '끈 값은 그대로');
  assert.equal(a._bound?.itemSpacing, undefined, '끈 간격은 그대로');
  assert.equal(res.reasons['no-match'] ?? 0, 0, '걸러진 자리는 사유 없이 버린다');
  // 같은 값이지만 다른 묶음(글자 칠) → 안 붙음
  const c = mk('c', '#000000', 16);
  const r2 = await bindSelection([c], true, {}, { noNewRoles: true, only: [{ value: '#000000', groups: ['ALL_FILLS|TEXT_FILL'] }] });
  assert.equal(r2.bound, 0);
  // 숫자 값만 같고 묶음이 다르면(글자 크기 16) 간격 16은 안 붙음
  const d = mk('d', '#000000', 16);
  const r3 = await bindSelection([d], true, {}, { noNewRoles: true, only: [{ value: 16, groups: ['FONT_SIZE'] }] });
  assert.equal(r3.bound, 0);
  assert.equal(d._bound?.itemSpacing, undefined);
  // 간격 16 켬 → 붙음
  const e = mk('e', '#000000', 16);
  const r4 = await bindSelection([e], true, {}, { noNewRoles: true, only: [{ value: 16, groups: ['GAP'] }] });
  assert.equal(r4.bound, 1);
  assert.ok(e._bound?.itemSpacing);
});

test('B.35 only — 알약 자리는 9999로 견준다(원래 값 150 아님)', async () => {
  installFigma();
  await createTokens([{ name: 'radius/9999', category: 'radius', sources: ['radius'], value: 9999 }], 16);
  const pill = () => a20Frame('p' + Math.random(), { cornerRadius: 150, topLeftRadius: 150, topRightRadius: 150, bottomLeftRadius: 150, bottomRightRadius: 150 });
  const n1 = pill();
  const r1 = await bindSelection([n1], true, {}, { only: [{ value: 9999, groups: ['CORNER_RADIUS'] }] });
  assert.equal(r1.bound, 4);
  const n2 = pill();
  const r2 = await bindSelection([n2], true, {}, { only: [{ value: 150, groups: ['CORNER_RADIUS'] }] });
  assert.equal(r2.bound, 0);
});

test('B.36 off — only가 버린 자리 중 꺼진 줄 값만 make-off로 센다(skipped 그대로) · ② 묶음 · 소수 · off에 없는 값은 안 셈', async () => {
  installFigma();
  await createTokens([
    { name: 'color/000000', category: 'color', sources: ['fill'], value: '#000000', uses: [{ name: 'color/background', count: 1 }] },
    { name: 'color/ff0000', category: 'color', sources: ['fill'], value: '#ff0000', uses: [{ name: 'color/background', count: 1 }] },
    { name: 'spacing/16', category: 'gap', sources: ['gap'], value: 16 },
  ], 16);
  const mk = (id, hex, gap) => ({
    type: 'FRAME', id, name: id, fills: [{ type: 'SOLID', color: hex === '#000000' ? { r: 0, g: 0, b: 0 } : { r: 1, g: 0, b: 0 } }], strokes: [], effects: [],
    layoutMode: 'HORIZONTAL', itemSpacing: gap, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', children: [], parent: { type: 'PAGE' },
    setBoundVariable(field, v) { (this._bound ??= {})[field] = v.id; },
  });
  const only = [{ value: '#000000', groups: ['ALL_FILLS|FRAME_FILL'] }];
  // 끈 줄: #ff0000(칠) · 간격 16 → 둘 다 make-off
  const base = await bindSelection([mk('a0', '#000000', 16), mk('b0', '#ff0000', 16)], true, {}, { noNewRoles: true, only });
  const r1 = await bindSelection([mk('a', '#000000', 16), mk('b', '#ff0000', 16)], true, {}, {
    noNewRoles: true, only, off: [{ value: '#ff0000', groups: ['ALL_FILLS|FRAME_FILL'] }, { value: 16, groups: ['GAP'] }],
  });
  assert.equal(r1.bound, 1);
  assert.equal(r1.reasons['make-off'], 3, '#ff0000 칠 1 + 간격 16 두 곳');
  assert.equal(r1.skipped, base.skipped, 'skipped는 그대로');
  assert.equal(base.reasons['make-off'] ?? 0, 0, 'off가 없으면 세지 않는다(B.35 그대로)');
  // off에 없는 값(간격 16 줄이 없음 — ② 묶음 · 줄 없는 값과 같음) → 세지 않음
  const r2 = await bindSelection([mk('c', '#000000', 16)], true, {}, { noNewRoles: true, only, off: [{ value: '#ff0000', groups: ['ALL_FILLS|FRAME_FILL'] }] });
  assert.equal(r2.reasons['make-off'] ?? 0, 0);
  // 같은 값이라도 묶음이 다르면 세지 않음(켠 줄의 ②로 빠진 묶음은 off에 없다)
  const r3 = await bindSelection([mk('d', '#ff0000', 0)], true, {}, { noNewRoles: true, only, off: [{ value: '#ff0000', groups: ['ALL_FILLS|TEXT_FILL'] }] });
  assert.equal(r3.reasons['make-off'] ?? 0, 0);
  // 소수 간격(16.5 — 줄이 없는 값)은 off에 16이 있어도 세지 않음
  const r4 = await bindSelection([mk('e', '#000000', 16.5)], true, {}, { noNewRoles: true, only, off: [{ value: 16, groups: ['GAP'] }] });
  assert.equal(r4.reasons['make-off'] ?? 0, 0);
});

/* ---- B.40 원격(라이브러리) 텍스트 스타일 후보(ia-v4 §4.2 RT-D1–RT-D5) ---- */
function remoteStyle(id, name, fontSize, family = 'Inter') {
  return { id, name, type: 'TEXT', remote: true, fontName: { family, style: 'Regular' }, fontSize, lineHeight: { unit: 'PIXELS', value: fontSize * 1.5 }, letterSpacing: { unit: 'PIXELS', value: 0 } };
}
function rtText(id, fontSize, extra = {}) {
  return {
    type: 'TEXT', id, name: id, fontSize, fontName: { family: 'Inter', style: 'Regular' },
    lineHeight: { unit: 'PIXELS', value: fontSize * 1.5 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    characters: 'hi', visible: true, textStyleId: '', _styleId: null,
    async setTextStyleIdAsync(sid) { this._styleId = sid; this.textStyleId = sid; },
    ...extra,
  };
}
/** 원격 스타일 목: getStyleByIdAsync가 원격도 찾고, 페이지는 findAllWithCriteria로 글자를 준다. */
function installRemote(figma, remotes, pageTexts, otherPages = []) {
  const local = figma.getStyleByIdAsync;
  figma.getStyleByIdAsync = async (id) => remotes.find((s) => s.id === id) ?? (await local(id));
  const page = { type: 'PAGE', id: 'page:cur', parent: null, findAllWithCriteria: () => pageTexts };
  for (const t of pageTexts) t.parent ??= page;
  figma.currentPage = page;
  for (const op of otherPages) {
    op.loaded = false;
    op.loadAsync = async () => { op.loaded = true; };
    op.findAllWithCriteria = () => { assert.ok(op.loaded, '다른 페이지는 loadAsync 뒤에 훑는다'); return op.texts; };
    for (const t of op.texts) t.parent ??= op;
  }
  return page;
}

test('B.40 원격 스타일 — 현재 페이지에 쓰인 원격만 후보 · 붙음 / 로컬 우선 / 원격 둘 같은 키는 모호', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([{ name: 'local/24', fontSize: 24, lineHeight: 36, letterSpacing: 0, family: 'Inter', style: 'Regular' }]);
  const local24 = figma._state.textStyles.find((s) => s.name === 'local/24');
  const R16 = remoteStyle('S:r16', 'Lib/Body', 16);
  const R24 = remoteStyle('S:r24', 'Lib/Title', 24);
  const R20a = remoteStyle('S:r20a', 'Lib/A', 20);
  const R20b = remoteStyle('S:r20b', 'Lib/B', 20);
  const R40 = remoteStyle('S:r40', 'Lib/Huge', 40); // 다른 페이지에만 쓰임 → 후보 아님
  const used = [16, 24, 20, 20].map((fs, i) => rtText(`used${i}`, fs, { textStyleId: [R16, R24, R20a, R20b][i].id }));
  installRemote(figma, [R16, R24, R20a, R20b, R40], used);
  const a = rtText('a', 16), b = rtText('b', 24), c = rtText('c', 20), d = rtText('d', 40);
  const plan = await planExistingTextStyles([a, b, c, d]);
  assert.deepEqual(plan.rows.map((r) => [r.name, r.nodeIds]).sort(), [['Lib/Body', ['a']], ['local/24', ['b']]]);
  assert.equal(plan.skipReasons.ambiguous, 1, '원격 둘이 같은 키 → 모호');
  assert.equal(plan.skipReasons.noStyle, 1, '다른 페이지에만 쓰인 원격은 후보 아님');
  registerNodes(figma, [a, b]);
  const r = await applyTextStyleRows([{ styleId: R16.id, nodeIds: ['a'] }, { styleId: local24.id, nodeIds: ['b'] }]);
  assert.equal(r.applied, 2);
  assert.equal(a._styleId, R16.id);
  assert.equal(b._styleId, local24.id);
  // 텍스트 스타일이 먼저(skipTextStyleNodes) 판정도 원격을 본다
  const test1 = await textStyleCandidateTest([rtText('e', 16)]);
  assert.equal(test1(rtText('f', 16)), true);
  assert.equal(test1(rtText('g', 40)), false);
});

test('B.40 원격 스타일 — 기준 루트가 있는 페이지도 훑는다(loadAsync) · 다시 확인은 줄 styleId를 더한다 · 구간 스타일은 모으지 않음', async () => {
  const figma = installFigma();
  const R18 = remoteStyle('S:r18', 'Lib/Eighteen', 18);
  const R30 = remoteStyle('S:r30', 'Lib/Thirty', 30);
  const other = { type: 'PAGE', id: 'page:other', parent: null, texts: [] };
  const onOther = rtText('o1', 18, { textStyleId: R18.id });
  const target = rtText('t', 18);
  other.texts.push(onOther, target);
  const mixedUser = rtText('m', 30, { textStyleId: figma.mixed });
  installRemote(figma, [R18, R30], [mixedUser], [other]);
  const plan = await planExistingTextStyles([target]);
  assert.deepEqual(plan.rows.map((r) => r.name), ['Lib/Eighteen'], '루트 페이지의 원격');
  assert.equal((await planExistingTextStyles([rtText('x', 30)])).rows.length, 0, '구간 스타일(mixed) 글자의 스타일은 모으지 않는다');
  // 다시 확인: 그 원격을 쓰던 글자가 사라져도 줄의 styleId로 남는다
  other.texts.splice(0, 1);
  registerNodes(figma, [target]);
  const r = await applyTextStyleRows([{ styleId: R18.id, nodeIds: ['t'] }]);
  assert.equal(r.applied, 1);
  assert.equal(target._styleId, R18.id);
});

test('B.40 원격 스타일 — 만들기 후보에서 원격과 같은 묶음만 뺀다(RT-D5)', async () => {
  const figma = installFigma();
  const R16 = remoteStyle('S:r16', 'Lib/Body', 16);
  const R20a = remoteStyle('S:r20a', 'Lib/A', 20);
  const R20b = remoteStyle('S:r20b', 'Lib/B', 20);
  const used = [rtText('u16', 16, { textStyleId: R16.id }), rtText('u20a', 20, { textStyleId: R20a.id }), rtText('u20b', 20, { textStyleId: R20b.id })];
  installRemote(figma, [R16, R20a, R20b], used);
  const nodes = {
    a: rtText('a', 16), b: rtText('b', 16), // 원격 16과 같음 → 빠짐
    up1: rtText('up1', 24, { textCase: 'UPPER' }), up2: rtText('up2', 24), // 24는 원격 없음 → 그대로
    c: rtText('c', 20), // 원격 둘(모호) → 그대로
    o1: rtText('o1', 16, { textStyleId: R16.id, fontSize: 17 }), // R이 붙었지만 크기를 바꿈 → 그대로
  };
  const nodeById = new Map(Object.entries(nodes).map(([, n]) => [n.id, n]));
  const clusters = [
    { key: 'r16', nodeIds: ['a', 'b'] },
    { key: 'mixUpper', nodeIds: ['up1', 'up2'] },
    { key: 'amb', nodeIds: ['c'] },
    { key: 'changed', nodeIds: ['o1'] },
    { key: 'r16+attached', nodeIds: ['a', 'u16'] },
    { key: 'anchored', nodeIds: ['b'] },
  ];
  nodeById.set('u16', used[0]);
  const inst = { type: 'INSTANCE', id: 'inst', parent: null };
  const inInst = rtText('ii', 16, { parent: inst });
  nodeById.set('ii', inInst);
  clusters.push({ key: 'instance', nodeIds: ['a', 'ii'] });
  const kept = await dropRemoteClusters(clusters, nodeById, [], (c) => c.key === 'anchored');
  assert.deepEqual(kept.map((c) => c.key), ['mixUpper', 'amb', 'changed', 'anchored', 'instance']);
});

test('B.41 creationOrder · createTokens — 그룹 안 숫자 값 작은 순 · 그룹은 처음 나온 순서 · px 값으로', async () => {
  const tk = (name, category, value, extra = {}) => ({ name, category, sources: [category], value, ...extra });
  assert.deepEqual(creationOrder([tk('spacing/16', 'gap', 16), tk('spacing/4', 'gap', 4), tk('spacing/8', 'gap', 8)], 16).map((t) => t.name), ['spacing/4', 'spacing/8', 'spacing/16']);
  assert.deepEqual(creationOrder([tk('radius/2', 'radius', 2), tk('spacing/4', 'gap', 4), tk('radius/1', 'radius', 1)], 16).map((t) => t.name), ['radius/1', 'radius/2', 'spacing/4']);
  const figma = installFigma();
  await createTokens([tk('spacing/16', 'gap', 16), tk('color/000000', 'color', '#000000', { sources: ['fill'] }), tk('spacing/4', 'gap', 4), tk('spacing/8', 'gap', 8)], 16);
  const order = figma._state.variables.map((v) => v.name);
  const sp = order.filter((n) => n.startsWith('spacing/'));
  assert.deepEqual(sp, ['spacing/4', 'spacing/8', 'spacing/16'], '새 숫자 변수는 값 작은 순으로 만든다');
});

/* ============================================================
   S-2 "같은 값" 함수 통합 — 회귀(ia-v4 §2.9 · B.39)
   찾기(카드) · 추출(만들기 화면) · 만들기 미리보기 · 실행이 같은 판정을 쓰는지 예 (가)(나)(다) · (i)–(v)와 결정 SC-D31–SC-D39로 본다.
   ============================================================ */
const { userRadiusKeys: s2Keys, cardCounts: s2CardCounts, linkPlacesForMake: s2LinkPlaces, onlyItems: s2OnlyItems, libSameGroups: s2LibSame, makeDoneText: s2DoneText, withoutLibSameCreates: s2NoLibCreates } = await import('../dist/pure.mjs');
const S2_PAGE = { type: 'PAGE', id: 's2p', name: 'Page 1' };
const s2Radius = (r) => ({ cornerRadius: r, topLeftRadius: r, topRightRadius: r, bottomLeftRadius: r, bottomRightRadius: r });
const s2Fill = (hex, extra = {}) => [{ type: 'SOLID', visible: true, opacity: 1, color: rgbOf(hex), ...extra }];
/** 오토레이아웃 없는 프레임 — 붙인 변수는 boundVariables에 남는다(다시 찾으면 "이미 연결됨"). */
const s2Frame = (id, extra = {}) => ({
  type: 'FRAME', id, name: id, visible: true, fills: [], strokes: [], effects: [], layoutMode: 'NONE',
  layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', width: 200, height: 80, ...s2Radius(0), children: [], parent: S2_PAGE, boundVariables: {},
  setBoundVariable(field, v) { if (v) this.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete this.boundVariables[field]; },
  ...extra,
});
const s2Chip = (id, extra = {}) => s2Frame(id, { width: 80, height: 24, ...s2Radius(12), ...extra }); // 알약 모양(반경 ≥ 짧은 변 / 2)
const s2Card = (id, extra = {}) => s2Frame(id, { width: 200, height: 80, ...s2Radius(12), ...extra }); // 알약 모양 아님
const s2Button = (id, extra = {}) => s2Frame(id, { width: 120, height: 40, ...s2Radius(150), ...extra });
const s2AutoFrame = (id, extra = {}) => s2Frame(id, { layoutMode: 'VERTICAL', primaryAxisAlignItems: 'MIN', layoutWrap: 'NO_WRAP', itemSpacing: 0, counterAxisSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', ...extra });
const s2Text = (id, extra = {}) => ({
  type: 'TEXT', id, name: id, visible: true, characters: 'Hi', fontSize: 14, fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'AUTO' },
  letterSpacing: { unit: 'PERCENT', value: 0 }, fills: [], strokes: [], effects: [], parent: S2_PAGE, boundVariables: {}, setRangeBoundVariable() {}, ...extra,
});
/** 사용자 컬렉션의 별칭 변수. */
const s2Alias = (figma, name, target, scopes = ['ALL_SCOPES'], colName = 'Tokens') => {
  const v = mkVar(figma, name, target.resolvedType, scopes, undefined, colName);
  const col = figma._state.collections.find((c) => c.id === v.variableCollectionId);
  v.setValueForMode(col.defaultModeId, { type: 'VARIABLE_ALIAS', id: target.id });
  return v;
};
/** 플러그인 Global 컬렉션(표시 있음)의 변수 — manual이면 직접 만든 변수(`dsl.manual`). */
const s2Global = (figma, name, type, scopes, value, manual = false) => {
  let col = figma._state.collections.find((c) => c._pd['dsl.owned'] === 'global');
  if (!col) { col = figma.variables.createVariableCollection('Global'); col.setPluginData('dsl.owned', 'global'); }
  const v = figma.variables.createVariable(name, col, type);
  v.scopes = scopes;
  if (value !== undefined) v.setValueForMode(col.defaultModeId, value);
  if (manual) v.setPluginData('dsl.manual', '1');
  return v;
};
const s2Sem = (figma) => figma._state.collections.find((c) => c._pd['dsl.owned'] === 'semantic');
const s2SemVars = (figma) => figma._state.variables.filter((v) => v.variableCollectionId === s2Sem(figma)?.id);
const s2Named = (figma, name) => figma._state.variables.filter((v) => v.name === name);
const S2_MAKE_CATS = new Set(['color', 'effectColor', 'gap', 'radius', 'size', 'strokeWidth', 'opacity']);
const s2FreeSum = (tk) => Object.values(tk.freeBy ?? {}).reduce((a, b) => a + (b > 0 ? b : 0), 0);
/** `EXTRACT` 처리와 같은 추출 — 찾기 색인과 같은 변수 읽기에서 알약 판정 집합을 내고 메인 · 인스턴스 루트 판정을 넘긴다. */
async function s2Extract(sel) {
  const mains = await collectLocalMains(sel);
  const roots = [...sel, ...mains.units.flatMap((u) => u.roots)];
  const { infos } = await readVarInfos();
  return extractFromSelection(roots, new Set(mains.mainOf.keys()), { userRadiusKeys: s2Keys(infos), mainOf: mains.mainOf }).tokens;
}
/** 만들기 화면을 연 직후 켜진 줄 — 글자 종류가 아니고 빈 자리가 있는 값. */
const s2OnTokens = async (sel) => (await s2Extract(sel)).filter((tk) => S2_MAKE_CATS.has(tk.category) && s2FreeSum(tk) > 0);
/** 카드 1의 숫자(찾기 응답에서) — m · n · q · s · p. */
async function s2CardOf(sel, free = false, libs = []) {
  const res = await bindSelection(sel, false, {}, free ? { noNewRoles: true } : {});
  // 무료 · 로컬 변수 1개 이상(B.69 — ia-v4 §2.9c): 후보 없는 값은 만들 값 후보 — UI처럼 라이브러리 같은 값을 거른 후보 목록 하나로 센다
  const cands = s2NoLibCreates(res.candidates, libs);
  const c = s2CardCounts(cands.map((x) => x.field), res.counts, res.make ?? [], libs);
  const types = new Map(res.nodes.map((x) => [x.id, x.type]));
  return { res, cands, m: c.m, n: c.n, q: c.q, s: c.s, p: s2LinkPlaces(cands, (id) => types.get(id), libs) + c.q };
}
/** 만들기 화면을 연 직후의 수 — g(미리보기 created + updated) · r(유료 Semantic 수) · p(켠 줄의 빈 자리 수 합). */
async function s2MakeOf(sel, free = false) {
  const toks = await s2OnTokens(sel);
  const pv = await previewCreateTokens(toks, 16);
  const r = free ? 0 : await createUsageRoles(toks, true, pv.globalOf, undefined, pv.finalName);
  return { toks, pv, g: pv.created + pv.updated, r, p: toks.reduce((a, tk) => a + s2FreeSum(tk), 0), by: (name) => toks.find((tk) => tk.name === name), state: (name) => pv.tokenStates.get(name) };
}
/** 만들기 실행(만들기 + 연결 단계 — 켠 줄만). */
async function s2Run(sel, free = false) {
  const toks = await s2OnTokens(sel);
  const s = await createTokens(toks, 16);
  const roles = free ? 0 : await createUsageRoles(toks, false, s.globalOf, undefined, s.finalName);
  const res = await bindSelection(sel, true, {}, { ...(free ? { noNewRoles: true } : {}), only: s2OnlyItems(toks, []) });
  return { s, roles, res };
}
/** 레이어 속성에 붙은 변수(이름). */
const s2Bound = (figma, node, field) => varName(figma, node.boundVariables?.[field]?.id);
const s2FillBound = (figma, node, i = 0) => varName(figma, node.fills[i]?.boundVariables?.color?.id);
const S2_CORNERS = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'];
/** 어느 레이어에도 붙지 않은 플러그인 Semantic 변수 이름. */
function s2UnusedRoles(figma, nodes) {
  const used = new Set();
  for (const n of nodes) {
    for (const a of Object.values(n.boundVariables ?? {})) if (a?.id) used.add(a.id);
    for (const p of n.fills ?? []) if (p.boundVariables?.color?.id) used.add(p.boundVariables.color.id);
  }
  return s2SemVars(figma).filter((v) => !used.has(v.id)).map((v) => v.name);
}

for (const free of [false, true]) {
  const tier = free ? '무료' : '유료';

  test(`S-2 예 (가) ${tier} — 로컬 변수 0개 · #111111 3곳 · #FFFFFF 2곳 → make 2값 5곳 · 카드 n = 만들기 g = 2 · p = 5 · 만들기 뒤 5곳 연결`, async () => {
    const figma = installFigma();
    const sel = [...[1, 2, 3].map((i) => s2Frame(`k${i}`, { fills: s2Fill('#111111') })), ...[1, 2].map((i) => s2Frame(`w${i}`, { fills: s2Fill('#ffffff') }))];
    const card = await s2CardOf(sel, free);
    assert.equal(card.m, 0);
    assert.deepEqual(card.res.make, [
      { kind: 'color', value: '#111111', by: { 'ALL_FILLS|FRAME_FILL': 3 } },
      { kind: 'color', value: '#ffffff', by: { 'ALL_FILLS|FRAME_FILL': 2 } },
    ]);
    assert.deepEqual([card.n, card.q, card.p], [2, 5, 5]);
    const make = await s2MakeOf(sel, free);
    assert.deepEqual(make.toks.map(s2FreeSum).sort(), [2, 3]); // 줄 "3곳" · "2곳"
    assert.equal(make.g, card.n);
    assert.equal(make.pv.updated, 0, '기본 상태의 미리보기 updated = 0');
    assert.equal(make.r, free ? 0 : 2);
    assert.equal(make.p, card.p);
    const run = await s2Run(sel, free);
    assert.equal(run.s.created, 2);
    assert.equal(run.res.bound, 5);
    assert.equal(s2DoneText({ created: { g: 2, r: run.roles, m: 0 }, bound: run.res.bound }, { isPaid: !free, linkOff: false }), free ? 'Created 2 Global variables and connected 5 spots' : 'Created 2 Global · 2 Semantic and connected 5 spots');
    const after = await s2CardOf(sel, free);
    assert.deepEqual([after.m, after.n], [0, 0]); // ✓
    assert.equal(figma._state.variables.length, free ? 2 : 4);
  });

  test(`S-2 예 (나) ${tier} — 선 색만 켠 플러그인 Global + 같은 색 채움 3곳 → 연결할 곳 3 · scopeAdd · 미리보기는 변수 그대로 · 만들기 reuse · created 0 · 연결 뒤 용도에 ALL_FILLS`, async () => {
    const figma = installFigma();
    const g = s2Global(figma, 'color/gray/950', 'COLOR', ['STROKE_COLOR'], { ...rgbOf('#111111'), a: 1 });
    const sel = [1, 2, 3].map((i) => s2Frame(`k${i}`, { fills: s2Fill('#111111') }));
    const card = await s2CardOf(sel, free);
    assert.deepEqual([card.m, card.n, card.p], [3, 0, 3]);
    assert.equal(card.res.make, undefined);
    assert.equal(card.res.reasons['scope-add'], undefined);
    assert.ok(card.res.candidates.every((c) => c.scopeAdd === 'ALL_FILLS'));
    if (free) assert.ok(card.res.candidates.every((c) => c.variableId === g.id));
    else assert.ok(card.res.candidates.every((c) => c.newRole?.name === 'color/background/default' && c.newRole.globalId === g.id));
    const make = await s2MakeOf(sel, free);
    assert.deepEqual(make.state(make.toks[0].name), { state: 'reuse', varName: 'color/gray/950' }); // "3곳 · 있는 변수"
    assert.equal(s2FreeSum(make.toks[0]), 3);
    assert.deepEqual([make.g, make.r, make.p], [0, free ? 0 : 1, 3]); // "Global 0개 · Semantic 1개" · [3곳 연결]
    assert.deepEqual(g.scopes, ['STROKE_COLOR'], '미리보기는 변수를 바꾸지 않는다');
    // 연결 화면에서 연결
    const linked = await bindSelection(sel, true, {}, free ? { noNewRoles: true } : {});
    assert.equal(linked.bound, 3);
    assert.deepEqual([...g.scopes].sort(), ['ALL_FILLS', 'STROKE_COLOR']);
    assert.equal(s2FillBound(figma, sel[0]), free ? 'color/gray/950' : 'color/background/default');
    if (!free) assert.equal(roleTarget(figma, sel[0].fills[0].boundVariables.color.id), g.id);
    assert.equal(s2Named(figma, 'color/gray/950').length, 1);
    assert.equal(figma._state.variables.length, free ? 1 : 2);
    assert.equal(s2DoneText({ created: { g: 0, r: free ? 0 : 1, m: 0 }, bound: 3 }, { isPaid: !free, linkOff: false }), free ? 'Connected 3 spots' : 'Created 1 Semantic variable and connected 3 spots');
  });

  test(`S-2 예 (나) ${tier} — 만들기 실행으로도 같은 결과: Global을 새로 만들지 않고 그 변수의 용도를 합쳐 3곳 연결`, async () => {
    const figma = installFigma();
    const g = s2Global(figma, 'color/gray/950', 'COLOR', ['STROKE_COLOR'], { ...rgbOf('#111111'), a: 1 });
    const sel = [1, 2, 3].map((i) => s2Frame(`k${i}`, { fills: s2Fill('#111111') }));
    const run = await s2Run(sel, free);
    assert.equal(run.s.created + run.s.updated, 0);
    assert.equal(run.roles, free ? 0 : 1);
    assert.equal(run.res.bound, 3);
    assert.ok(g.scopes.includes('ALL_FILLS') && g.scopes.includes('STROKE_COLOR'));
    assert.equal(figma._state.variables.filter((v) => v.variableCollectionId === g.variableCollectionId).length, 1);
    assert.deepEqual(s2UnusedRoles(figma, sel), []);
  });

  for (const sameCol of [true, false]) {
    test(`S-2 예 (다) ${tier} · ${sameCol ? '같은 컬렉션(별칭 50% — 계층이 섞임)' : '다른 컬렉션'} — 원시 ink/900 + 별칭 surface/strong · 채움 2곳 → surface/strong · 새 역할 0 · Semantic 미리보기 0`, async () => {
      const figma = installFigma();
      const ink = mkVar(figma, 'ink/900', 'COLOR', ['ALL_SCOPES'], { ...rgbOf('#111111'), a: 1 }, 'Brand');
      const strong = s2Alias(figma, 'surface/strong', ink, ['ALL_SCOPES'], sameCol ? 'Brand' : 'Theme');
      const sel = [1, 2].map((i) => s2Frame(`k${i}`, { fills: s2Fill('#111111') }));
      const card = await s2CardOf(sel, free);
      assert.deepEqual([card.m, card.n, card.p], [2, 0, 2]);
      assert.ok(card.res.candidates.every((c) => c.variableId === strong.id && !c.newRole)); // 별칭 먼저 — 유료 · 무료 같음
      const make = await s2MakeOf(sel, free);
      assert.deepEqual(make.state(make.toks[0].name), { state: 'reuse', varName: 'surface/strong' });
      assert.equal(make.pv.globalOf.get(make.toks[0].name), ink.id, '가리킬 원시값 = 별칭이 닿는 원시값 변수');
      assert.deepEqual([make.g, make.r, make.p], [0, 0, 2]); // "Global 0개 · Semantic 0개" · [2곳 연결]
      const run = await s2Run(sel, free);
      assert.equal(run.roles, 0);
      assert.equal(run.res.bound, 2);
      assert.equal(run.res.newRoles ?? 0, 0);
      assert.equal(s2FillBound(figma, sel[0]), 'surface/strong');
      assert.equal(figma._state.variables.length, 2, '안 쓰는 Semantic을 만들지 않는다');
    });
  }

  test(`S-2 SC-D38 ${tier} — 직접 만든 color/gray/950(선 색만) + 같은 색 채움 3곳 → 후보 3 · scopeAdd · make 없음 · 연결 뒤 용도에 ALL_FILLS · 값 그대로 · 새 Global 없음`, async () => {
    const figma = installFigma();
    const g = s2Global(figma, 'color/gray/950', 'COLOR', ['STROKE_COLOR'], { ...rgbOf('#111111'), a: 1 }, true);
    const value = JSON.stringify(g.valuesByMode);
    const sel = [1, 2, 3].map((i) => s2Frame(`k${i}`, { fills: s2Fill('#111111') }));
    const card = await s2CardOf(sel, free);
    assert.deepEqual([card.m, card.n], [3, 0]);
    assert.equal(card.res.make, undefined);
    assert.ok(card.res.candidates.every((c) => c.scopeAdd === 'ALL_FILLS'));
    const make = await s2MakeOf(sel, free);
    assert.deepEqual(make.state(make.toks[0].name), { state: 'reuse', varName: 'color/gray/950' });
    assert.equal(make.pv.created, 0);
    const linked = await bindSelection(sel, true, {}, free ? { noNewRoles: true } : {});
    assert.equal(linked.bound, 3);
    assert.deepEqual([...g.scopes].sort(), ['ALL_FILLS', 'STROKE_COLOR']);
    assert.equal(JSON.stringify(g.valuesByMode), value);
    assert.equal(s2FillBound(figma, sel[0]), free ? 'color/gray/950' : 'color/background/default'); // 유료는 새 Semantic으로 감쌈
    const gNames = figma._state.variables.filter((v) => v.variableCollectionId === g.variableCollectionId).map((v) => v.name);
    assert.deepEqual(gNames, ['color/gray/950'], '새 Global · -2 · 반 단계 이름 없음');
  });

  test(`S-2 SC-D34 · M9 ${tier} — 용도가 좁아진 플러그인 radius/16(직접 만든 변수여도) + 반경 16 자리 → 연결할 곳 · 새로 만들 값 0 · scopeAdd · 연결 뒤 CORNER_RADIUS · radius/16-2 없음`, async () => {
    for (const manual of [false, true]) {
      const figma = installFigma();
      const g = s2Global(figma, 'radius/16', 'FLOAT', ['GAP'], 16, manual);
      const node = s2Frame('c', s2Radius(16)); // 200 × 80 — 알약 모양 아님
      const card = await s2CardOf([node], free);
      assert.deepEqual([card.m, card.n, card.p], [4, 0, 4]);
      assert.ok(card.res.candidates.every((c) => c.scopeAdd === 'CORNER_RADIUS'));
      const make = await s2MakeOf([node], free);
      assert.deepEqual(make.state('radius/16'), { state: 'reuse', varName: 'radius/16' });
      assert.deepEqual([make.g, make.p], [0, 4]); // 카드 n = 만들기 g
      assert.deepEqual(g.scopes, ['GAP'], '미리보기는 변수를 바꾸지 않는다');
      const linked = await bindSelection([node], true, {}, free ? { noNewRoles: true } : {});
      assert.equal(linked.bound, 4);
      assert.deepEqual([...g.scopes].sort(), ['CORNER_RADIUS', 'GAP']);
      assert.equal(s2Bound(figma, node, 'topLeftRadius'), free ? 'radius/16' : 'radius/default'); // 유료는 새 Semantic + Global 용도, 무료는 Global 직접
      assert.equal(node.topLeftRadius, 16);
      assert.equal(s2Named(figma, 'radius/16-2').length, 0);
      assert.equal(s2Named(figma, 'radius/16').length, 1);
    }
  });

  test(`S-2 예 (i) ${tier} — 높이 24 · 반경 12 칩 + 사용자 corner/12(CORNER_RADIUS) → 보통 자리: 연결할 곳 4 · make 없음 · 토큰 radius/12 · 실행 뒤 반경 그대로`, async () => {
    const figma = installFigma();
    const corner = mkVar(figma, 'corner/12', 'FLOAT', ['CORNER_RADIUS'], 12);
    const chip = s2Chip('chip');
    const card = await s2CardOf([chip], free);
    assert.deepEqual([card.m, card.n, card.p], [4, 0, 4]);
    assert.equal(card.res.make, undefined);
    assert.ok(card.res.candidates.every((c) => c.pillFrom == null && c.currentValue === '12'));
    const make = await s2MakeOf([chip], free);
    assert.deepEqual(make.toks.map((tk) => tk.name), ['radius/12'], 'radius/9999 토큰 없음');
    assert.deepEqual(make.by('radius/12').uses.map((u) => u.name), ['radius/default']);
    assert.deepEqual(make.state('radius/12'), { state: 'reuse', varName: 'corner/12' });
    assert.deepEqual([make.g, make.r, make.p], [0, free ? 0 : 1, 4]);
    assert.equal(make.pv.created, 0);
    const run = await s2Run([chip], free);
    assert.equal(run.res.bound, 4);
    for (const c of S2_CORNERS) {
      assert.equal(s2Bound(figma, chip, c), free ? 'corner/12' : 'radius/default');
      assert.equal(chip[c], 12, '반경 그대로');
    }
    if (!free) assert.equal(roleTarget(figma, chip.boundVariables.topLeftRadius.id), corner.id);
    assert.equal(s2Named(figma, 'radius/9999').length + s2Named(figma, 'radius/full').length, 0);
    assert.equal(figma._state.variables.length, free ? 1 : 2);
  });

  test(`S-2 예 (ii) ${tier} — 반경 12 × 4(corner/12) + 반경 150 × 4 → 카드 m = 4 · n = 1 · p = 8, 만들기 g = 1 · r = 2 · p = 8, 실행 뒤 8곳 · 실행 전 찾기와 연결 단계 찾기의 자리 값이 같다`, async () => {
    const figma = installFigma();
    mkVar(figma, 'corner/12', 'FLOAT', ['CORNER_RADIUS'], 12);
    const chip = s2Chip('chip');
    const btn = s2Button('btn');
    const sel = [chip, btn];
    const card = await s2CardOf(sel, free);
    // 무료(B.69): 알약 자리는 만들 값 후보 — m에 들고 n = q = 0, p(합)는 같다
    assert.deepEqual([card.m, card.n, card.q, card.p], free ? [8, 0, 0, 8] : [4, 1, 4, 8]);
    assert.deepEqual(card.res.make, free ? undefined : [{ kind: 'radius', value: 9999, by: { CORNER_RADIUS: 4 } }]);
    const make = await s2MakeOf(sel, free);
    assert.deepEqual(make.toks.map((tk) => [tk.name, s2FreeSum(tk)]), [['radius/12', 4], ['radius/9999', 4]]);
    assert.deepEqual([make.g, make.r, make.p], [1, free ? 0 : 2, 8]);
    const run = await s2Run(sel, free);
    assert.equal(run.res.bound, 8);
    // 연결 단계의 새 찾기가 같은 자리를 같은 값으로 모았다 — 12 자리는 원래 값, 150 자리는 9999(pillFrom 150)
    const byNode = (id) => run.res.candidates.filter((c) => c.nodeId === id);
    assert.ok(byNode('chip').every((c) => c.pillFrom == null && c.variableValue === '12'));
    assert.ok(byNode('btn').every((c) => c.pillFrom === 150 && c.variableValue === '9999'));
    for (const c of S2_CORNERS) {
      assert.equal(s2Bound(figma, chip, c), free ? 'corner/12' : 'radius/default');
      assert.equal(chip[c], 12);
      assert.equal(s2Bound(figma, btn, c), free ? 'radius/9999' : 'radius/full');
      assert.equal(btn[c], 9999);
    }
    assert.deepEqual(s2UnusedRoles(figma, sel), []);
    const after = await s2CardOf(sel, free);
    assert.deepEqual([after.m, after.n], [0, 0]);
  });

  test(`S-2 예 (iii) ${tier} — [20, 8, 20, 8] 탭(corner/20) + 반경 150 버튼 → 토큰 radius/8(2) · radius/20(2) · radius/9999(4 · radius/full뿐), 카드 2 · 2 · 8, 만들기 2 · 5 · 8, 실행 뒤 8곳 · 안 쓰는 역할 0 · -2 이름 0`, async () => {
    const figma = installFigma();
    mkVar(figma, 'corner/20', 'FLOAT', ['CORNER_RADIUS'], 20);
    const tab = s2Frame('tab', { width: 120, height: 40, cornerRadius: figma.mixed, topLeftRadius: 20, topRightRadius: 8, bottomLeftRadius: 20, bottomRightRadius: 8 });
    const btn = s2Button('btn');
    const sel = [tab, btn];
    const card = await s2CardOf(sel, free);
    assert.deepEqual([card.m, card.n, card.q, card.p], free ? [8, 0, 0, 8] : [2, 2, 6, 8]); // 무료(B.69): 만들 값 후보가 m에
    const make = await s2MakeOf(sel, free);
    assert.deepEqual(make.toks.map((tk) => [tk.name, s2FreeSum(tk)]), [['radius/20', 2], ['radius/8', 2], ['radius/9999', 4]]);
    assert.deepEqual(make.by('radius/9999').uses.map((u) => u.name), ['radius/full']); // 탭의 20인 모서리는 radius/9999 토큰에 들지 않는다(4회차 Q1)
    assert.deepEqual(make.by('radius/20').uses.map((u) => u.name).sort(), ['radius/bottom-left', 'radius/top-left']);
    assert.deepEqual([make.g, make.r, make.p], [2, free ? 0 : 5, 8]);
    const run = await s2Run(sel, free);
    assert.equal(run.res.bound, 8);
    if (free) {
      assert.deepEqual(S2_CORNERS.map((c) => s2Bound(figma, tab, c)), ['corner/20', 'radius/8', 'corner/20', 'radius/8']);
      assert.ok(S2_CORNERS.every((c) => s2Bound(figma, btn, c) === 'radius/9999'));
    } else {
      assert.deepEqual(S2_CORNERS.map((c) => s2Bound(figma, tab, c)), ['radius/top-left', 'radius/top-right', 'radius/bottom-left', 'radius/bottom-right']);
      assert.ok(S2_CORNERS.every((c) => s2Bound(figma, btn, c) === 'radius/full'));
      assert.deepEqual(s2SemVars(figma).map((v) => v.name).sort(), ['radius/bottom-left', 'radius/bottom-right', 'radius/full', 'radius/top-left', 'radius/top-right']);
    }
    assert.deepEqual([tab.topLeftRadius, tab.topRightRadius, btn.topLeftRadius], [20, 8, 9999]);
    assert.deepEqual(s2UnusedRoles(figma, sel), []);
    assert.equal(figma._state.variables.some((v) => /-\d+$/.test(v.name)), false, '-2 이름 없음');
  });

  test(`S-2 예 (iv) · SC-D37 ${tier} — 높이 24 · 반경 12 칩 + 사용자 spacing/12(ALL_SCOPES)만 → 알약: m = 0 · make (Radius, 9999) · 토큰 radius/9999 · g = 1 · 실행 뒤 반경 9999 · spacing/12 그대로`, async () => {
    const figma = installFigma();
    const sp = mkVar(figma, 'spacing/12', 'FLOAT', ['ALL_SCOPES'], 12);
    const chip = s2Chip('chip');
    const card = await s2CardOf([chip], free);
    assert.deepEqual([card.m, card.n, card.q, card.p], free ? [4, 0, 0, 4] : [0, 1, 4, 4]); // 무료(B.69): 만들 값 후보 radius/9999
    assert.deepEqual(card.res.make, free ? undefined : [{ kind: 'radius', value: 9999, by: { CORNER_RADIUS: 4 } }]);
    if (free) assert.ok(card.res.candidates.every((c) => c.create && c.variableId === 'new:radius:9999' && c.pillFrom === 12));
    const make = await s2MakeOf([chip], free);
    assert.deepEqual(make.toks.map((tk) => tk.name), ['radius/9999']);
    assert.deepEqual([make.g, make.r, make.p], [1, free ? 0 : 1, 4]);
    const run = await s2Run([chip], free);
    assert.equal(run.res.bound, 4);
    for (const c of S2_CORNERS) {
      assert.equal(s2Bound(figma, chip, c), free ? 'radius/9999' : 'radius/full');
      assert.equal(chip[c], 9999);
    }
    assert.deepEqual(sp.scopes, ['ALL_SCOPES']);
    assert.equal(Object.values(sp.valuesByMode)[0], 12);
  });

  test(`S-2 예 (v) ${tier} — 알약 모양이 아닌 반경 12 + spacing/12(ALL_SCOPES) → 연결할 곳 4 · 그 변수가 후보 · g = 0`, async () => {
    const figma = installFigma();
    const sp = mkVar(figma, 'spacing/12', 'FLOAT', ['ALL_SCOPES'], 12);
    const cardNode = s2Card('card');
    const card = await s2CardOf([cardNode], free);
    assert.deepEqual([card.m, card.n, card.p], [4, 0, 4]);
    assert.ok(card.res.candidates.every((c) => (free ? c.variableId === sp.id : c.newRole?.globalId === sp.id && c.newRole.name === 'radius/default')));
    const make = await s2MakeOf([cardNode], free);
    assert.deepEqual(make.state('radius/12'), { state: 'reuse', varName: 'spacing/12' });
    assert.deepEqual([make.g, make.r, make.p], [0, free ? 0 : 1, 4]);
    const run = await s2Run([cardNode], free);
    assert.equal(run.res.bound, 4);
    assert.equal(s2Bound(figma, cardNode, 'topLeftRadius'), free ? 'spacing/12' : 'radius/default');
    assert.equal(figma._state.variables.length, free ? 1 : 2);
  });

  test(`S-2 SC-D39 ${tier} — 직접 만든 radius/12(CORNER_RADIUS 없음) + 알약이 아닌 반경 12 자리 + 알약 칩 → 실행 전 · 연결 단계 모두 칩은 알약, 실행 뒤 칩은 radius/full(무료 radius/9999) · 보통 자리는 radius/12(용도 더해짐) · 안 쓰는 변수 없음`, async () => {
    const figma = installFigma();
    const man = s2Global(figma, 'radius/12', 'FLOAT', ['GAP'], 12, true);
    const chip = s2Chip('chip');
    const cardNode = s2Card('card');
    const sel = [chip, cardNode];
    const card = await s2CardOf(sel, free);
    assert.deepEqual([card.m, card.n, card.q, card.p], free ? [8, 0, 0, 8] : [4, 1, 4, 8]); // 무료(B.69): 만들 값 후보가 m에
    assert.deepEqual(card.res.make, free ? undefined : [{ kind: 'radius', value: 9999, by: { CORNER_RADIUS: 4 } }]);
    const make = await s2MakeOf(sel, free);
    assert.deepEqual([make.g, make.p], [1, 8]);
    const run = await s2Run(sel, free);
    assert.equal(run.res.bound, 8);
    assert.ok(man.scopes.includes('CORNER_RADIUS'), '보통 자리에 붙으며 용도가 더해짐');
    assert.ok(run.res.candidates.filter((c) => c.nodeId === 'chip').every((c) => c.pillFrom === 12), '연결 단계에서도 칩은 알약(직접 만든 변수는 판정 집합에 들지 않는다)');
    for (const c of S2_CORNERS) {
      assert.equal(s2Bound(figma, chip, c), free ? 'radius/9999' : 'radius/full');
      assert.equal(chip[c], 9999);
      assert.equal(s2Bound(figma, cardNode, c), free ? 'radius/12' : 'radius/default');
      assert.equal(cardNode[c], 12);
    }
    assert.deepEqual(s2UnusedRoles(figma, sel), []);
    assert.equal(Object.values(man.valuesByMode)[0], 12);
  });
}

test('S-2 7-13의 11번 — 이름을 바꾼 플러그인 Global이 같은 값이면 다시 쓴다(다시 만들지 않음)', async () => {
  const figma = installFigma();
  const g = s2Global(figma, 'brand/ink', 'COLOR', ['ALL_FILLS'], { ...rgbOf('#111111'), a: 1 }); // 플러그인이 만든 뒤 사용자가 이름을 바꿈
  const sel = [s2Frame('k', { fills: s2Fill('#111111') })];
  const make = await s2MakeOf(sel);
  assert.deepEqual(make.state('color/111111'), { state: 'reuse', varName: 'brand/ink' });
  assert.equal(make.g, 0);
  const s = await createTokens(make.toks, 16);
  assert.equal(s.created, 0);
  assert.equal(s.globalOf.get('color/111111'), g.id);
  assert.equal(figma._state.variables.length, 1);
});

test('S-2 스타일이 붙은 칠 · 선 · 효과는 freeBy에 없다(연결 찾기의 styled와 같은 판정) — 토큰 · 쓰임은 그대로 모은다', async () => {
  installFigma();
  const styled = s2Frame('s', { fills: s2Fill('#111111'), fillStyleId: 'S:fill', strokes: s2Fill('#222222'), strokeStyleId: 'S:stroke', strokeWeight: 1, effects: [{ type: 'DROP_SHADOW', visible: true, color: { r: 0, g: 0, b: 0, a: 0.25 }, offset: { x: 0, y: 1 }, radius: 4, spread: 0 }], effectStyleId: 'S:fx' });
  const plain = s2Frame('p', { fills: s2Fill('#111111') });
  const toks = await s2Extract([styled, plain]);
  const by = (n) => toks.find((tk) => tk.name === n);
  assert.deepEqual(by('color/111111').freeBy, { 'ALL_FILLS|FRAME_FILL': 1 }); // 스타일 없는 칠 하나만
  assert.equal(by('color/111111').count, 2);
  assert.equal(s2FreeSum(by('color/222222')), 0);
  assert.equal(s2FreeSum(toks.find((tk) => tk.category === 'effectColor')), 0);
  const res = await bindSelection([styled, plain], false);
  assert.equal(res.reasons.styled, 3);
  assert.deepEqual(res.make, [{ kind: 'stroke', value: 1, by: { STROKE_FLOAT: 1 } }, { kind: 'color', value: '#111111', by: { 'ALL_FILLS|FRAME_FILL': 1 } }]); // 선 두께는 스타일과 무관한 자리
});

test('S-2 같은 이름 · 다른 값의 직접 만든 변수 → 그 변수 그대로이고 새 Global은 다음 이름(지금 그대로 — S2-P8)', async () => {
  const figma = installFigma();
  const man = s2Global(figma, 'spacing/16', 'FLOAT', ['GAP'], 20, true);
  const node = s2AutoFrame('al', { itemSpacing: 16 });
  const card = await s2CardOf([node]);
  assert.deepEqual([card.m, card.n], [0, 1]);
  const make = await s2MakeOf([node]);
  assert.deepEqual(make.state('spacing/16'), { state: 'new', varName: 'spacing/16-2' });
  assert.equal(make.g, card.n);
  await s2Run([node]);
  assert.equal(Object.values(man.valuesByMode)[0], 20);
  assert.deepEqual(man.scopes, ['GAP']);
  assert.equal(Object.values(s2Named(figma, 'spacing/16-2')[0].valuesByMode)[0], 16);
});

test('S-2 SC-D38 — 직접 만든 숫자 radius/16(용도 GAP만) + 알약 아닌 반경 16 → 붙고 CORNER_RADIUS가 더해진다 · spacing/16만 있으면 새로 만들 값 1(섞이지 않음)', async () => {
  let figma = installFigma();
  const man = s2Global(figma, 'radius/16', 'FLOAT', ['GAP'], 16, true);
  const node = s2Frame('c', s2Radius(16));
  const r = await bindSelection([node], true, {}, { noNewRoles: true });
  assert.equal(r.bound, 4);
  assert.equal(s2Bound(figma, node, 'topLeftRadius'), 'radius/16');
  assert.deepEqual([...man.scopes].sort(), ['CORNER_RADIUS', 'GAP']);
  figma = installFigma();
  s2Global(figma, 'spacing/16', 'FLOAT', ['GAP'], 16);
  const card = await s2CardOf([s2Frame('c2', s2Radius(16))]);
  assert.deepEqual([card.m, card.n], [0, 1]);
  const make = await s2MakeOf([s2Frame('c3', s2Radius(16))]);
  assert.equal(make.g, 1);
});

test('S-2 SC-D32 ⑥ — 글자 값만 후보 없는 선택 → m = n = 0이고 reasons["no-match"]는 그대로 · 소수 글자 크기 13.5는 손볼 곳 s 그대로', async () => {
  const figma = installFigma();
  mkVar(figma, 'x', 'FLOAT', ['GAP'], 4); // 로컬 변수는 있다
  const card = await s2CardOf([s2Text('t1'), s2Text('t2', { fontSize: 18 })]);
  assert.deepEqual([card.m, card.n, card.q, card.s], [0, 0, 0, 0]); // 카드는 "✓ 찾은 값은 모두 연결돼 있어요"
  assert.equal(card.res.make, undefined);
  assert.equal(card.res.reasons['no-match'], 2);
  assert.equal(card.res.counts['no-match'].text, 2);
  assert.ok(card.res.skips.some((x) => x.reason === 'no-match'));
  const dec = await s2CardOf([s2Text('t3', { fontSize: 13.5 })]);
  assert.deepEqual([dec.m, dec.n, dec.s], [0, 0, 1]);
  assert.equal(dec.res.reasons.fraction, 1);
});

test('S-2 M1 — 인스턴스 5개 + 선택 밖 메인(루트 채움) → 연결 1곳 · 추출 freeBy 1곳(인스턴스 루트는 메인을 따르는 자리)', async () => {
  installFigma();
  const M = mkMain('M', [], { fills: a18solid(BLUE), layoutMode: 'NONE', ...s2Radius(0) });
  const insts = [1, 2, 3, 4, 5].map((i) => mkInst(`I${i}`, M, { fills: a18solid(BLUE), layoutMode: 'NONE' }));
  const F = a18Frame('F', insts);
  const res = await bindSelection([F], false);
  assert.deepEqual(res.make, [{ kind: 'color', value: BLUE, by: { 'ALL_FILLS|FRAME_FILL': 1 } }]);
  const toks = await s2Extract([F]);
  const tk = toks.find((x) => x.value === BLUE);
  assert.equal(s2FreeSum(tk), 1);
  assert.equal(tk.count, 6, '토큰 · 쓰임은 지금처럼 모은다');
  // 값을 바꾼 인스턴스 루트는 제 자리다
  const over = mkInst('I9', M, { fills: a18solid(RED), layoutMode: 'NONE' });
  const F2 = a18Frame('F2', [mkInst('I8', M, { fills: a18solid(BLUE), layoutMode: 'NONE' }), over]);
  const res2 = await bindSelection([F2], false);
  const toks2 = await s2Extract([F2]);
  assert.equal(res2.make.reduce((a, m) => a + Object.values(m.by).reduce((x, y) => x + y, 0), 0), 2);
  assert.equal(toks2.reduce((a, x) => a + s2FreeSum(x), 0), 2);
});

test('S-2 M2 · M3 · SC-D36 ① — 소수 알약(높이 25 · 반경 12.5): 사용자 corner/12.5가 있으면 그 변수에 붙고 반경 그대로 · 토큰 없음 · p에 없음, 없으면 no-match · make (Radius, 9999) · 추출 radius/9999와 같은 수', async () => {
  let figma = installFigma();
  const c125 = mkVar(figma, 'corner/12.5', 'FLOAT', ['CORNER_RADIUS'], 12.5);
  const chip = s2Frame('chip', { width: 80, height: 25, ...s2Radius(12.5) });
  const card = await s2CardOf([chip], true);
  assert.deepEqual([card.m, card.n, card.p], [4, 0, 0]); // 연결할 곳이지만 만들기 화면에 줄이 없어 p에서 빠진다
  assert.ok(card.res.candidates.every((c) => c.variableId === c125.id && c.pillFrom == null));
  assert.deepEqual(await s2Extract([chip]), [], '그 값의 토큰 없음(보통 소수 반경)');
  const r = await bindSelection([chip], true, {}, { noNewRoles: true });
  assert.equal(r.bound, 4);
  assert.equal(chip.topLeftRadius, 12.5);
  figma = installFigma();
  mkVar(figma, 'x', 'FLOAT', ['GAP'], 4);
  const chip2 = s2Frame('chip2', { width: 80, height: 25, ...s2Radius(12.5) });
  const card2 = await s2CardOf([chip2]);
  assert.equal(card2.res.reasons.fraction, undefined, '알약으로 판정된 모서리는 값이 9999라 소수 사유가 없다');
  assert.equal(card2.res.reasons['no-match'], 4);
  assert.deepEqual(card2.res.make, [{ kind: 'radius', value: 9999, by: { CORNER_RADIUS: 4 } }]);
  assert.deepEqual([card2.m, card2.n, card2.s, card2.p], [0, 1, 0, 4]);
  const toks = await s2Extract([chip2]);
  assert.deepEqual(toks.map((tk) => [tk.name, s2FreeSum(tk)]), [['radius/9999', 4]]);
});

test('S-2 SC-D36 ① — 플러그인 radius/12 Global · 플러그인 역할 radius/default = 12만 있으면(사용자 변수 없음) 높이 24 · 반경 12는 알약: make (Radius, 9999) · 토큰 radius/9999 · 실행 뒤 radius/full · 반경 9999', async () => {
  const figma = installFigma();
  const g = s2Global(figma, 'radius/12', 'FLOAT', ['CORNER_RADIUS'], 12);
  const role = designerRole(figma, 'radius/default', g);
  figma._state.collections.find((c) => c.id === role.variableCollectionId).setPluginData('dsl.owned', 'semantic');
  role.scopes = ['CORNER_RADIUS'];
  role.setPluginData('dsl.autoRole', '1');
  const chip = s2Chip('chip');
  const card = await s2CardOf([chip]);
  assert.deepEqual([card.m, card.n], [0, 1]);
  assert.deepEqual(card.res.make, [{ kind: 'radius', value: 9999, by: { CORNER_RADIUS: 4 } }]);
  assert.deepEqual((await s2Extract([chip])).map((tk) => tk.name), ['radius/9999']);
  const run = await s2Run([chip]);
  assert.equal(run.res.bound, 4);
  assert.equal(s2Bound(figma, chip, 'topLeftRadius'), 'radius/full');
  assert.equal(chip.topLeftRadius, 9999);
});

test('S-2 SC-D39 — 플러그인 Global 컬렉션의 변수는 직접 만들었든 · 별칭이든 알약 판정 집합에 들지 않는다 · 플러그인 Semantic의 표시 없는 변수는 들고 실행이 그 값 · 용도를 바꾸지 않는다', async () => {
  const pillMake = [{ kind: 'radius', value: 9999, by: { CORNER_RADIUS: 4 } }];
  // 직접 만든 radius/12(CORNER_RADIUS 켬)만 → 알약 그대로
  let figma = installFigma();
  s2Global(figma, 'radius/12', 'FLOAT', ['CORNER_RADIUS'], 12, true);
  assert.deepEqual((await bindSelection([s2Chip('a')], false)).make, pillMake);
  // 플러그인 Global 컬렉션 안의 별칭 변수(CORNER_RADIUS 켬 — 직접 만든 것 · 플러그인 Global이 별칭으로 바뀐 것)
  for (const manual of [true, false]) {
    figma = installFigma();
    const raw = s2Global(figma, 'base/12', 'FLOAT', ['GAP'], 12);
    const al = s2Global(figma, 'radius/chip', 'FLOAT', ['CORNER_RADIUS'], { type: 'VARIABLE_ALIAS', id: raw.id }, manual);
    assert.equal(s2Keys((await readVarInfos()).infos).size, 0);
    assert.deepEqual((await bindSelection([s2Chip('b')], false)).make, pillMake);
    void al;
  }
  // 플러그인 Semantic의 표시 없는 변수(CORNER_RADIUS 켬) → 집합에 든다 — 칩은 보통 자리이고 그 변수에 붙는다
  figma = installFigma();
  const g = s2Global(figma, 'base/12', 'FLOAT', ['GAP'], 12);
  const own = designerRole(figma, 'radius/chip', g);
  figma._state.collections.find((c) => c.id === own.variableCollectionId).setPluginData('dsl.owned', 'semantic');
  own.scopes = ['CORNER_RADIUS'];
  assert.deepEqual([...s2Keys((await readVarInfos()).infos)], ['12']);
  const chip = s2Chip('c');
  const before = JSON.stringify([own.valuesByMode, own.scopes]);
  const run = await s2Run([chip]);
  assert.equal(run.res.bound, 4);
  assert.equal(s2Bound(figma, chip, 'topLeftRadius'), 'radius/chip');
  assert.equal(chip.topLeftRadius, 12);
  assert.equal(JSON.stringify([own.valuesByMode, own.scopes]), before, '실행은 집합에 드는 변수의 값 · 용도를 고치지 않는다');
});

test('S-2 SC-D36 ① — 원래 값 사용자 변수와 9999 사용자 변수가 함께 있으면 원래 값 쪽 · 원래 값 9999 + 사용자 9999 변수 → 그 변수 · radius/full', async () => {
  let figma = installFigma();
  const c12 = mkVar(figma, 'corner/12', 'FLOAT', ['CORNER_RADIUS'], 12);
  mkVar(figma, 'corner/pill', 'FLOAT', ['CORNER_RADIUS'], 9999);
  const res = await bindSelection([s2Chip('chip')], false, {}, { noNewRoles: true });
  assert.equal(res.candidates.length, 4);
  assert.ok(res.candidates.every((c) => c.variableId === c12.id && c.pillFrom == null));
  figma = installFigma();
  const pill = mkVar(figma, 'corner/pill', 'FLOAT', ['CORNER_RADIUS'], 9999);
  const big = s2Frame('big', { width: 120, height: 40, ...s2Radius(9999) });
  const paid = await bindSelection([big], false);
  assert.ok(paid.candidates.every((c) => c.newRole?.name === 'radius/full' && c.newRole.globalId === pill.id && c.pillFrom == null));
  const r = await bindSelection([big], true, {}, { noNewRoles: true });
  assert.equal(r.bound, 4);
  assert.equal(big.topLeftRadius, 9999);
  assert.equal(s2Bound(figma, big, 'topLeftRadius'), 'corner/pill');
});

test('S-2 SC-D37 — 용도 [] 사용자 변수는 집합에도 후보에도 없다 · 별칭의 용도는 그 변수 자신의 것 · ALL_SCOPES 디자이너 별칭뿐이면 알약(지금과 달라짐) · corner/12 + spacing/12면 보통 자리이고 둘 다 후보', async () => {
  const keys = async () => [...s2Keys((await readVarInfos()).infos)];
  // 용도 [] — 집합에 없음 · 어느 자리의 후보도 아님
  let figma = installFigma();
  mkVar(figma, 'corner/12', 'FLOAT', [], 12).scopes = [];
  assert.deepEqual(await keys(), []);
  assert.equal((await bindSelection([s2Card('c')], false)).candidates.length, 0);
  // CORNER_RADIUS를 켠 원시값을 가리키는 ALL_SCOPES 별칭 — 원시값이 집합에 든다(원시값 자신의 scopes)
  figma = installFigma();
  const raw = mkVar(figma, 'base/12', 'FLOAT', ['CORNER_RADIUS'], 12);
  s2Alias(figma, 'radius/chip', raw, ['ALL_SCOPES'], 'Theme');
  assert.deepEqual(await keys(), ['12']);
  // 거꾸로 ALL_SCOPES 원시값을 가리키는 CORNER_RADIUS 별칭 — 별칭이 집합에 든다
  figma = installFigma();
  const raw2 = mkVar(figma, 'base/12', 'FLOAT', ['ALL_SCOPES'], 12);
  const al2 = s2Alias(figma, 'radius/chip', raw2, ['CORNER_RADIUS'], 'Theme');
  assert.deepEqual(await keys(), ['12']);
  const r2 = await bindSelection([s2Chip('chip')], false);
  assert.ok(r2.candidates.length === 4 && r2.candidates.every((c) => c.variableId === al2.id && c.pillFrom == null));
  // ALL_SCOPES 디자이너 별칭 radius/chip = 12뿐 → 알약 칩은 9999(좁아짐)
  figma = installFigma();
  const raw3 = mkVar(figma, 'base/12', 'FLOAT', ['ALL_SCOPES'], 12);
  s2Alias(figma, 'radius/chip', raw3, ['ALL_SCOPES'], 'Theme');
  assert.deepEqual(await keys(), []);
  assert.deepEqual((await bindSelection([s2Chip('chip')], false)).make, [{ kind: 'radius', value: 9999, by: { CORNER_RADIUS: 4 } }]);
  // corner/12(CORNER_RADIUS) + spacing/12(ALL_SCOPES) → 보통 자리 · 둘 다 후보(S2-P5 — 둘 다 원시값이면 이름 오름차순, 범용 쪽이 별칭이면 별칭이 먼저)
  figma = installFigma();
  const c12 = mkVar(figma, 'corner/12', 'FLOAT', ['CORNER_RADIUS'], 12);
  const s12 = mkVar(figma, 'spacing/12', 'FLOAT', ['ALL_SCOPES'], 12);
  const { candidatePool } = await import('../dist/pure.mjs');
  const pool = candidatePool({ type: 'FLOAT', key: '12', allowed: ['CORNER_RADIUS'] }, (await readVarInfos()).infos);
  assert.deepEqual(pool.raws.map((v) => v.name).sort(), ['corner/12', 'spacing/12']);
  const both = await bindSelection([s2Chip('chip')], false, {}, { noNewRoles: true });
  assert.ok(both.candidates.every((c) => c.variableId === c12.id && c.pillFrom == null));
  const generic = s2Alias(figma, 'radius/any', s12, ['ALL_SCOPES'], 'Theme');
  const both2 = await bindSelection([s2Chip('chip')], false, {}, { noNewRoles: true });
  assert.ok(both2.candidates.every((c) => c.variableId === generic.id));
});

test('S-2 SC-D36 ① — 높이 40 · [20, 150, 20, 150] + corner/20 → [20, 9999, 20, 9999]: 모서리별 이름 · 9999 모서리의 역할도 모서리별 이름', async () => {
  const figma = installFigma();
  const c20 = mkVar(figma, 'corner/20', 'FLOAT', ['CORNER_RADIUS'], 20);
  const node = s2Frame('n', { width: 120, height: 40, cornerRadius: figma.mixed, topLeftRadius: 20, topRightRadius: 150, bottomLeftRadius: 20, bottomRightRadius: 150 });
  const dry = await bindSelection([node], false);
  const by = Object.fromEntries(dry.candidates.map((c) => [c.field, c]));
  assert.equal(by.topLeftRadius.newRole.name, 'radius/top-left');
  assert.equal(by.topLeftRadius.newRole.globalId, c20.id);
  assert.equal(by.topRightRadius, undefined);
  assert.deepEqual(dry.make, [{ kind: 'radius', value: 9999, by: { CORNER_RADIUS: 2 } }]);
  const toks = await s2Extract([node]);
  assert.deepEqual(toks.find((tk) => tk.name === 'radius/9999').uses.map((u) => u.name).sort(), ['radius/bottom-right', 'radius/top-right']);
  assert.deepEqual(toks.find((tk) => tk.name === 'radius/20').uses.map((u) => u.name).sort(), ['radius/bottom-left', 'radius/top-left']);
  await s2Run([node]);
  assert.deepEqual(S2_CORNERS.map((c) => s2Bound(figma, node, c)), ['radius/top-left', 'radius/top-right', 'radius/bottom-left', 'radius/bottom-right']);
  assert.deepEqual(S2_CORNERS.map((c) => node[c]), [20, 9999, 20, 9999]);
  // 높이 40 · 반경 20(넷 같음) + corner/20 → radius/default(20)
  const same = s2Frame('s', { width: 120, height: 40, ...s2Radius(20) });
  assert.ok((await bindSelection([same], false)).candidates.every((c) => c.pillFrom == null));
});

test('S-2 N1 — 여백 0 + 사용자 0 변수(용도 맞음) → 연결할 곳 m에 들고 카드 p · 만들기 화면 p에 없다 · 간격 12.5 + 사용자 12.5 변수도 같다', async () => {
  const figma = installFigma();
  mkVar(figma, 'space/0', 'FLOAT', ['GAP'], 0);
  mkVar(figma, 'space/12.5', 'FLOAT', ['GAP'], 12.5);
  const node = s2AutoFrame('al', { itemSpacing: 12.5, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 });
  const card = await s2CardOf([node], true);
  assert.deepEqual([card.m, card.n, card.p], [5, 0, 0]);
  const make = await s2MakeOf([node], true);
  assert.deepEqual([make.toks.length, make.p], [0, 0], '추출에 그 값의 토큰이 없다');
  // 후보가 없으면 지금 그대로 — 0은 버림, 소수는 손볼 곳
  installFigma();
  const bare = await s2CardOf([s2AutoFrame('al2', { itemSpacing: 12.5 })]);
  assert.deepEqual([bare.m, bare.n, bare.s], [0, 0, 1]);
  assert.equal(bare.res.reasons['no-match'], undefined);
});

test('S-2 M5 — 라이브러리 같은 값 묶음의 "연결할 곳"은 카드 p에서 빠지고 만들기 화면 p와 같다', async () => {
  const figma = installFigma();
  mkVar(figma, 'ink', 'COLOR', ['ALL_SCOPES'], { ...rgbOf('#111111'), a: 1 });
  const sel = [s2Frame('a', { fills: s2Fill('#111111') }), s2Frame('b', { fills: s2Fill('#111111') }), s2Frame('c', { fills: s2Fill('#333333'), ...s2Radius(8) })];
  const libs = [{ type: 'COLOR', value: { kind: 'color', hex: '#111111' }, scopes: ['ALL_FILLS'] }, { type: 'FLOAT', value: { kind: 'number', text: '8' }, scopes: ['CORNER_RADIUS'] }];
  const card = await s2CardOf(sel, true, libs);
  // 무료(B.69): 후보 없는 #333333 · 반경 8은 만들 값 후보 — 반경 8은 라이브러리 같은 값이라 후보 목록에서 빠진다. 연결할 #111111 두 곳은 m에서 빼지 않는다
  assert.equal(card.m, 3);
  assert.deepEqual([card.n, card.q, card.p], [0, 0, 1]); // p = #333333 한 곳(#111111은 라이브러리 같은 값 묶음)
  assert.deepEqual(card.res.candidates.filter((c) => c.create).map((c) => c.variableId).sort(), ['new:color:#333333', 'new:radius:8', 'new:radius:8', 'new:radius:8', 'new:radius:8']);
  const toks = await s2OnTokens(sel);
  const makeP = toks.reduce((a, tk) => { const lib = new Set(s2LibSame(tk, libs)); return a + Object.entries(tk.freeBy).reduce((x, [g, n]) => x + (lib.has(g) ? 0 : n), 0); }, 0);
  assert.equal(makeP, card.p);
  assert.equal((await s2CardOf(sel, true)).p, 7); // 라이브러리가 없으면 2 + 1 + 4
});

test('S-2 M8 — 묶음마다 다른 원시값을 골라도 가리킬 원시값은 첫 빈 묶음의 것 하나이고 만들기 실행 뒤 -2 역할이 없다', async () => {
  const figma = installFigma();
  const fillRaw = mkVar(figma, 'a/fill', 'COLOR', ['ALL_FILLS'], { ...rgbOf('#111111'), a: 1 });
  const lineRaw = mkVar(figma, 'b/line', 'COLOR', ['STROKE_COLOR'], { ...rgbOf('#111111'), a: 1 });
  const node = s2Frame('n', { fills: s2Fill('#111111'), strokes: s2Fill('#111111'), strokeWeight: 0 });
  const make = await s2MakeOf([node]);
  assert.deepEqual(make.state('color/111111'), { state: 'reuse', varName: 'a/fill' });
  assert.equal(make.pv.globalOf.get('color/111111'), fillRaw.id);
  assert.deepEqual([make.g, make.r], [0, 2]);
  const run = await s2Run([node]);
  assert.equal(run.res.bound, 2);
  assert.deepEqual(s2SemVars(figma).map((v) => v.name).sort(), ['color/background/default', 'color/border/default']);
  assert.equal(figma._state.variables.some((v) => /-\d+$/.test(v.name)), false);
  assert.equal(s2FillBound(figma, node), 'color/background/default');
  assert.equal(varName(figma, node.strokes[0].boundVariables.color.id), 'color/border/default');
  void lineRaw;
});

test('S-2 createRole — 같은 이름의 플러그인 Semantic 역할이 같은 값이면(가리키는 원시값이 달라도) 그것을 쓰고 -2를 만들지 않는다 · 사용자 컬렉션의 같은 이름은 돌려주지 않는다(S2-P6)', async () => {
  const figma = installFigma();
  const a = mkVar(figma, 'a/ink', 'COLOR', ['ALL_SCOPES'], { ...rgbOf('#111111'), a: 1 });
  const b = mkVar(figma, 'b/ink', 'COLOR', ['ALL_SCOPES'], { ...rgbOf('#111111'), a: 1 });
  const spec = { name: 'color/background/default', globalId: a.id, scopes: ['FRAME_FILL', 'SHAPE_FILL'] };
  const r1 = await createRole(spec, a);
  const r2 = await createRole({ ...spec, globalId: b.id }, b);
  assert.equal(r2.id, r1.id);
  assert.equal(s2SemVars(figma).length, 1);
  // 값이 다르면 다음 번호
  const c = mkVar(figma, 'c/ink', 'COLOR', ['ALL_SCOPES'], { ...rgbOf('#222222'), a: 1 });
  assert.equal((await createRole({ ...spec, globalId: c.id }, c)).name, 'color/background/default-2');
});

test('S-2 추출에 판정 집합을 넘기지 않으면 지금과 같은 토큰(알약 모양 모서리는 모두 9999)', async () => {
  const figma = installFigma();
  mkVar(figma, 'corner/12', 'FLOAT', ['CORNER_RADIUS'], 12);
  const chip = s2Chip('chip');
  assert.deepEqual(extractFromSelection([chip]).tokens.map((tk) => tk.name), ['radius/9999']);
  assert.deepEqual((await s2Extract([chip])).map((tk) => tk.name), ['radius/12']);
});

test('S-2 글자 토큰에도 freeBy — 변수 · 텍스트 스타일이 붙지 않았고 빈 글자 · 텍스트 스타일 후보 레이어가 아닌 글자 속성', async () => {
  installFigma();
  const plain = s2Text('a', { lineHeight: { unit: 'PIXELS', value: 20 } });
  const empty = s2Text('b', { characters: '' });
  const styled = s2Text('c', { textStyleId: 'S:1' });
  const cand = s2Text('d');
  const toks = extractFromSelection([plain, empty, styled, cand], undefined, { textStyleNode: (n) => n.id === 'd' }).tokens;
  const by = (n) => toks.find((tk) => tk.name === n);
  assert.deepEqual(by('font-size/14').freeBy, { FONT_SIZE: 1 });
  assert.equal(by('font-size/14').count, 4);
  assert.deepEqual(by('font-family/Inter').freeBy, { FONT_FAMILY: 1 }); // 같은 글꼴의 변수가 아직 없어도 빈 자리로 센다
  assert.deepEqual(by('line-height/20').freeBy, { LINE_HEIGHT: 1 });
});

/* ---------- S-2 코드 검토 반영(2026-11-26 SC-D40 · SC-D41) ---------- */

test('S-2 SC-D40 밝기 이름 대상 — 사용자 별칭이 붙을 색 자리도 넣는다: 만들기가 지은 strong을 연결 단계가 다시 쓰고 안 쓰는 Semantic이 없다', async () => {
  const figma = installFigma();
  const white = mkVar(figma, 'white', 'COLOR', ['ALL_SCOPES'], { ...rgbOf('#ffffff'), a: 1 }, 'Brand');
  s2Alias(figma, 'surface/base', white, ['ALL_SCOPES'], 'Brand');
  const sel = [...[1, 2, 3].map((i) => s2Frame(`w${i}`, { fills: s2Fill('#ffffff') })), ...[1, 2].map((i) => s2Frame(`g${i}`, { fills: s2Fill('#f5f5f5') }))];
  const card = await s2CardOf(sel, false);
  const make = await s2MakeOf(sel, false);
  assert.deepEqual([card.m, card.n, card.p], [3, 1, 5]);
  assert.deepEqual([make.g, make.r, make.p], [1, 1, 5]); // 카드 n = 만들기 g
  const run = await s2Run(sel, false);
  assert.equal(run.roles, 1);
  assert.equal(run.res.bound, 5);
  assert.deepEqual(s2SemVars(figma).map((v) => v.name), ['color/background/strong']); // 화면의 Semantic 1개 = 실제
  assert.deepEqual(s2UnusedRoles(figma, sel), []);
  assert.deepEqual(sel.map((n) => s2FillBound(figma, n)), ['surface/base', 'surface/base', 'surface/base', 'color/background/strong', 'color/background/strong']);
});

test('S-2 SC-D41 만들기 재사용의 가족 — 밝기까지 정한 밑이름으로 본다: 다른 밝기의 플러그인 역할(strong)은 default 자리의 후보가 아니라 카드 n = 만들기 g = 1', async () => {
  const figma = installFigma();
  const ink = mkVar(figma, 'brand/ink', 'COLOR', ['TEXT_FILL'], { ...rgbOf('#111111'), a: 1 }, 'Brand');
  const col = figma.variables.createVariableCollection('Semantic');
  col.setPluginData('dsl.owned', 'semantic');
  const role = figma.variables.createVariable('color/background/strong', col, 'COLOR');
  role.scopes = ['FRAME_FILL', 'SHAPE_FILL'];
  role.setValueForMode(col.defaultModeId, { type: 'VARIABLE_ALIAS', id: ink.id });
  role.setPluginData('dsl.autoRole', '1');
  const sel = [s2Frame('k1', { fills: s2Fill('#111111') })];
  for (const free of [false, true]) {
    const card = await s2CardOf(sel, free);
    const make = await s2MakeOf(sel, free);
    assert.deepEqual([card.m, card.n, card.p], free ? [1, 0, 1] : [0, 1, 1], free ? 'free card' : 'paid card'); // 무료(B.69): 만들 값 후보
    assert.deepEqual([make.g, make.p], [1, 1], free ? 'free make' : 'paid make');
    assert.equal(make.state(make.toks[0].name)?.state, 'new');
  }
  const run = await s2Run(sel, false);
  assert.equal(run.s.created, 1);
  assert.equal(run.res.bound, 1);
  assert.equal(s2FillBound(figma, sel[0]), 'color/background/default');
});

test('S-2 SC-D41 만들기 재사용 — 같은 묶음의 쓰임이 둘이면 쓰임마다 가족을 본다(radius/top-left 역할은 radius/default 자리의 후보가 아님)', async () => {
  const figma = installFigma();
  const raw = mkVar(figma, 'r/8', 'FLOAT', ['GAP'], 8, 'Brand'); // 반경 용도가 없는 원시값 — 반경 자리의 후보는 역할뿐
  const col = figma.variables.createVariableCollection('Semantic');
  col.setPluginData('dsl.owned', 'semantic');
  const role = figma.variables.createVariable('radius/top-left', col, 'FLOAT');
  role.scopes = ['CORNER_RADIUS'];
  role.setValueForMode(col.defaultModeId, { type: 'VARIABLE_ALIAS', id: raw.id });
  role.setPluginData('dsl.autoRole', '1');
  const mixed = s2Frame('m', { cornerRadius: figma.mixed, topLeftRadius: 8, topRightRadius: 4, bottomLeftRadius: 4, bottomRightRadius: 4 });
  const even = s2Frame('e', { cornerRadius: 8, topLeftRadius: 8, topRightRadius: 8, bottomLeftRadius: 8, bottomRightRadius: 8 });
  const sel = [mixed, even];
  const card = await s2CardOf(sel, false);
  const make = await s2MakeOf(sel, false);
  // 고치기 전: 만들기가 radius/8을 radius/top-left로 재사용해 g = 1 — 카드 n = 2와 달랐다
  assert.deepEqual([card.m, card.n, card.p], [1, 2, 8]);
  assert.deepEqual([make.g, make.p], [2, 8]);
  assert.equal(make.state('radius/8')?.state, 'new');
});

test('S-2 SC-D45 밝기 · 쓰임 역할은 빈 자리로 — 테두리 #222222(별칭이 덮음)가 3곳은 이미 붙고 1곳만 비면 기준색은 빈 자리가 많은 #444444: 만들기 · 연결 같은 이름 · 안 쓰는 Semantic 없음', async () => {
  const figma = installFigma();
  const ink = mkVar(figma, 'ink', 'COLOR', ['ALL_SCOPES'], { ...rgbOf('#222222'), a: 1 }, 'Brand');
  const lineInk = s2Alias(figma, 'line/ink', ink, ['ALL_SCOPES'], 'Brand');
  const line = (id, hex, v) => s2Frame(id, { strokes: s2Fill(hex).map((p) => (v ? { ...p, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: v.id } } } : p)), strokeWeight: 1 });
  const sel = [line('b1', '#222222', lineInk), line('b2', '#222222', lineInk), line('b3', '#222222', lineInk), line('b4', '#222222'), line('c1', '#444444'), line('c2', '#444444')];
  const make = await s2MakeOf(sel, false);
  assert.deepEqual([make.g, make.r], [2, 2]); // Semantic = stroke-width/default · color/border/default
  const run = await s2Run(sel, false);
  // 고치기 전: 만들기는 붙은 #222 3곳까지 세어 기준색 #222 → #444를 subtle로 지었고(안 쓰임), 연결은 빈 자리로 default를 또 만들었다(Semantic 3개)
  assert.deepEqual(s2SemVars(figma).map((v) => v.name).sort(), ['color/border/default', 'stroke-width/default']);
  assert.deepEqual(sel.map((n) => varName(figma, n.strokes[0].boundVariables?.color?.id)), ['line/ink', 'line/ink', 'line/ink', 'line/ink', 'color/border/default', 'color/border/default']);
});

/* ---------- S-2b 이름 보존(ia-v4 §4.4 "S-2b 이름 보존" · B.44 — SC-D21 · SC-D47–SC-D52) ---------- */
const s2bCard = (name, pd = {}, id = 'c') => withPd({ type: 'FRAME', id, name, cornerRadius: 8, fills: vis, width: 300, height: 200, children: [T(id + 'x', 'x'), T(id + 'y', 'y')] }, pd);
const s2bRun = (node, apply = true) => renameSelection([{ type: 'FRAME', id: 'root', name: 'Frame 0', width: 800, height: 800, children: [node] }], { apply, maxDepth: 5 });

test('S-2b R2B-P1 · P2 — 기본명 · 플러그인 이름(ⓑ 역할 낱말로만 · 모양 상관없이)은 바꾸고, 사람 이름은 그대로 · 역할 · 지킨 이름 표시만', async () => {
  installFigma();
  for (const name of ['Frame 12', 'Header', 'HEADER', 'card_header', 'cardHeader', 'stack-x', 'nav', 'header-card']) {
    const n = s2bCard(name);
    const r = await s2bRun(n);
    assert.equal(r.changes.find((c) => c.id === 'c')?.after, 'card', name);
    assert.equal(n._pd.get('dsKept') ?? '', '', `${name} — 바꾼 노드는 지킨 이름 표시 없음`);
  }
  // 사람 이름 — 역할 낱말 아닌 낱말(banner · title) · 숫자 낱말 · 한글 · 이모지 · 기록 없는 두 토막
  for (const name of ['Hero banner', 'Card Title', 'card-2', '상품 카드', '🔥 card', 'promo-card']) {
    const n = s2bCard(name);
    const r = await s2bRun(n);
    assert.ok(!r.changes.some((c) => c.id === 'c'), name);
    assert.equal(n.name, name);
    const rn = r.nodes.find((x) => x.id === 'c');
    assert.equal(rn.role, 'card', name);
    assert.equal(rn.kept, true, name);
    assert.equal(n._pd.get('dsRole'), 'card', name);
    assert.equal(n._pd.get('dsKept'), name, name);
  }
});

test('S-2b SC-D50 · SC-D51 — 역할 기록과 맞는 두 토막은 플러그인 이름 · 앞 낱말 숫자는 아님 · 지킨 이름 표시와 같으면(kebab) 아님', async () => {
  installFigma();
  let n = s2bCard('promo-card', { dsRole: 'card' });
  assert.equal((await s2bRun(n)).changes.find((c) => c.id === 'c')?.after, 'card');
  n = s2bCard('2-card', { dsRole: 'card' });
  assert.ok(!(await s2bRun(n)).changes.some((c) => c.id === 'c'), '2-card');
  n = s2bCard('promo-card', { dsRole: 'card', dsKept: 'promo-card' });
  assert.ok(!(await s2bRun(n)).changes.some((c) => c.id === 'c'), '지킨 이름');
  n = s2bCard('promo-card', { dsRole: 'card', dsKept: 'Promo Card' });
  assert.ok(!(await s2bRun(n)).changes.some((c) => c.id === 'c'), '대소문자만 다른 지킨 이름');
});

test('S-2b 표 14 — 지킨 이름은 두 번째 정리에서도 그대로 · 대소문자만 고쳐도 그대로 · 다른 두 토막으로 고치면 다시 판정해 바꾸고 표시를 지운다', async () => {
  installFigma();
  const n = s2bCard('promo-card');
  let r = await s2bRun(n);
  assert.ok(!r.changes.some((c) => c.id === 'c'));
  assert.equal(n._pd.get('dsRole'), 'card');
  assert.equal(n._pd.get('dsKept'), 'promo-card');
  r = await s2bRun(n);
  assert.deepEqual(r.changes.filter((c) => c.id === 'c'), [], '두 번째 정리');
  n.name = 'Promo Card';
  r = await s2bRun(n);
  assert.ok(!r.changes.some((c) => c.id === 'c'), '대소문자만');
  n.name = 'sale-card';
  r = await s2bRun(n);
  assert.equal(r.changes.find((c) => c.id === 'c')?.after, 'card');
  assert.equal(n.name, 'card');
  assert.equal(n._pd.get('dsKept'), '');
});

test('S-2b R2B-P3 — 선택 루트가 고신뢰 card여도 사람 이름이면 그대로 · 역할만, 자식은 바꿨을 때와 같은 맥락(card-icon) · 기본명 루트는 지금처럼 card', async () => {
  installFigma();
  const rootOf = (name) => withPd({ type: 'FRAME', id: 'root', name, cornerRadius: 12, fills: vis, width: 300, height: 400, layoutMode: 'VERTICAL',
    children: [T('t', '제목'), V('v', { width: 24, height: 24 })] });
  const human = rootOf('Pricing card');
  let r = await renameSelection([human], { apply: true, maxDepth: 5 });
  assert.ok(!r.changes.some((c) => c.id === 'root'));
  assert.equal(human.name, 'Pricing card');
  const rn = r.nodes.find((x) => x.id === 'root');
  assert.equal(rn.role, 'card');
  assert.equal(rn.kept, true);
  assert.equal(rn.keep, undefined, '보존(root)이 아니라 역할 기록 — 루트 접두사 없음');
  const childAfterHuman = r.changes.find((c) => c.id === 'v')?.after;
  assert.equal(childAfterHuman, 'card-icon');
  const plain = rootOf('Frame 1');
  r = await renameSelection([plain], { apply: true, maxDepth: 5 });
  assert.equal(r.changes.find((c) => c.id === 'root')?.after, 'card');
  assert.equal(r.changes.find((c) => c.id === 'v')?.after, childAfterHuman, '자식 이름은 루트를 바꿨을 때와 같다');
});

test('S-2b R2B-P4 표 10 — 사람 이름 카드(Pricing panel) 아래 자식은 지금과 같다(card-media · card-image)', async () => {
  installFigma();
  const img = { type: 'RECTANGLE', id: 'img', name: 'Rectangle 1', width: 100, height: 100, fills: [{ type: 'IMAGE', visible: true }] };
  const wrapper = { type: 'FRAME', id: 'wrap', name: 'Frame 8', children: [img] };
  const card = withPd({ type: 'FRAME', id: 'card', name: 'Pricing panel', cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }],
    children: [wrapper, { type: 'TEXT', id: 'tt', name: 'Title', characters: 'x' }] });
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', children: [card] };
  const { changes, nodes } = await renameSelection([root], { apply: true, maxDepth: 3 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(after.has('card'), false);
  assert.equal(nodes.find((n) => n.id === 'card').role, 'card');
  assert.equal(after.get('wrap'), 'card-media');
  assert.equal(after.get('img'), 'card-image');
});

test('S-2b 구조 폴백 — 기본명 · 플러그인 이름 · 사람 이름 모두 이름 그대로, 지킨 이름 표시는 사람 이름만', async () => {
  installFigma();
  for (const [name, kept] of [['Frame 7', false], ['container', false], ['Layout box', true]]) {
    const n = withPd({ type: 'FRAME', id: 'e', name, children: [] });
    const r = await s2bRun(n);
    assert.ok(!r.changes.some((c) => c.id === 'e'), name);
    assert.equal(r.nodes.find((x) => x.id === 'e').role, 'container', name);
    assert.equal(r.nodes.find((x) => x.id === 'e').kept ?? false, kept, name);
    assert.equal(n._pd.get('dsKept') ?? '', kept ? name : '', name);
  }
});

test('S-2b ⓑ 루트 접두사 — 루트 이름에서 온 접두사 한 낱말 + 역할 낱말(dsl-card)은 플러그인 이름', async () => {
  installFigma();
  const c = s2bCard('dsl-card');
  const root = { type: 'FRAME', id: 'root', name: 'Flightin website (DSL 실기)', width: 800, height: 800, children: [c] };
  const r = await renameSelection([root], { apply: false, maxDepth: 5 });
  assert.equal(r.nodes.find((x) => x.id === 'root').keep, 'root');
  assert.equal(r.changes.find((x) => x.id === 'c')?.after, 'card');
});

test('S-2b SC-D52 — 붙은 변수 이름과 같은 이름(예전 토큰 경로 베낌)은 플러그인 이름 · 붙은 변수와 다른 비슷한 이름은 사람 이름', async () => {
  const figma = installFigma();
  const glob = figma.variables.createVariableCollection('Global');
  const v = figma.variables.createVariable('brand/card-bg', glob, 'COLOR');
  const mk = (name) => withPd({ type: 'FRAME', id: 'c', name, cornerRadius: 8, fills: [{ type: 'SOLID', visible: true, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: v.id } } }],
    width: 300, height: 200, children: [T('cx', 'x'), T('cy', 'y')] });
  assert.equal((await s2bRun(mk('brand-card-bg'))).changes.find((c) => c.id === 'c')?.after, 'card');
  assert.ok(!(await s2bRun(mk('brand-card-bg-2'))).changes.some((c) => c.id === 'c'));
});

test('S-2b code.ts RENAME_APPLY — kept 항목은 dsKept를 기록하고, 없으면 지우며 바뀌면 roleWrites로 센다', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  const fr = withPd({ type: 'FRAME', id: 'h', name: 'Hero banner', visible: true, fills: [], children: [], parent: { type: 'PAGE' } });
  registerNodes(figma, [fr]);
  await p.send({ type: 'RENAME_APPLY', items: [{ id: 'h', before: 'Hero banner', after: 'Hero banner', role: 'section', kept: true }], reqId: 1 });
  assert.equal(fr.name, 'Hero banner');
  assert.equal(fr._pd.get('dsRole'), 'section');
  assert.equal(fr._pd.get('dsKept'), 'Hero banner');
  await p.send({ type: 'RENAME_APPLY', items: [{ id: 'h', before: 'Hero banner', after: 'section', role: 'section' }], reqId: 2 });
  assert.equal(fr.name, 'section');
  assert.equal(fr._pd.get('dsKept'), '');
  // 이름 · 역할이 그대로이고 지킨 이름 표시만 새로 쓰는 항목도 ⌘Z 묶음을 닫는다(roleWrites — 다음 작업의 undo에 섞이지 않게)
  const fr2 = withPd({ type: 'FRAME', id: 'k', name: 'Promo', visible: true, fills: [], children: [], parent: { type: 'PAGE' } }, { dsRole: 'card' });
  registerNodes(figma, [fr2]);
  const before = figma._undo ?? 0;
  await p.send({ type: 'RENAME_APPLY', items: [{ id: 'k', before: 'Promo', after: 'Promo', role: 'card', kept: true }], reqId: 3 });
  assert.equal(fr2._pd.get('dsKept'), 'Promo');
  assert.equal(figma._undo ?? 0, before + 1, 'dsKept만 바뀌어도 commitUndo');
});

test('S-2b 더 — 하이픈 역할 ⓑ(Text Group) · 표 6 예전 이름(card-wrapper) · 세 토막(card-header-icon) · ⓐ 두 토막(dialog-text-group · brand-background) · 힌트 낱말로 끝나는 이름(dialog-button)은 힌트', async () => {
  installFigma();
  const tgOf = (name, pd) => withPd({ type: 'FRAME', id: 'n', name, width: 200, height: 60, children: [T('a', 'A', { y: 0 }), T('b', 'B', { y: 30 })] }, pd);
  for (const name of ['Text Group', 'card-wrapper', 'card-header-icon']) {
    const r = await inCard(tgOf(name));
    assert.equal(r.changes.find((c) => c.id === 'n')?.after, 'card-text-group', name);
  }
  // ⓐ — 기록과 맞는 두 토막(앞 낱말은 역할 낱말이 아님)
  let r = await inCard(tgOf('dialog-text-group', { dsRole: 'text-group' }));
  assert.equal(r.changes.find((c) => c.id === 'n')?.after, 'card-text-group');
  r = await inCard(tgOf('dialog-text-group'));
  assert.ok(!r.changes.some((c) => c.id === 'n'), '기록이 없으면 사람 이름');
  const bg = withPd({ type: 'RECTANGLE', id: 'bg', name: 'brand-background', width: 300, height: 400, fills: vis }, { dsRole: 'background' });
  r = await inCard(bg);
  assert.ok(r.changes.some((c) => c.id === 'bg'), 'brand-background(기록 background) — 다시 정리');
  // 힌트 낱말 button으로 끝나는 이름 — B.28 조건이면 힌트가 먼저(이름 그대로 · 역할 button · 지킨 이름 표시)
  const db = tgOf('dialog-button');
  r = await inCard(db);
  assert.ok(!r.changes.some((c) => c.id === 'n'));
  assert.equal(db._pd.get('dsRole'), 'button');
  assert.equal(db._pd.get('dsKept'), 'dialog-button');
});

test('S-2b 빈 이름(기본명) + 구조 폴백 — 역할 기록 · 맥락 통과는 그대로(자식 이름에 card 맥락)', async () => {
  installFigma();
  const sq = { type: 'RECTANGLE', id: 'sq', name: 'Rectangle 1', x: 0, y: 0, width: 200, height: 200, fills: [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 }, visible: true }] };
  const blank = withPd({ type: 'FRAME', id: 'w', name: '', layoutMode: 'HORIZONTAL', width: 600, height: 300, children: [sq] }); // 자식 1 → wrapper(A.21 ⑦)
  const card = { type: 'FRAME', id: 'card', name: 'Frame 1', cornerRadius: 12, fills: [{ type: 'SOLID', visible: true }], width: 700, height: 500,
    children: [blank, { type: 'TEXT', id: 'tt', name: 'Title', characters: 'x' }] };
  const root = { type: 'FRAME', id: 'root', name: 'Frame 0', width: 1600, height: 1600, children: [card] };
  const { changes, nodes } = await renameSelection([root], { apply: true, maxDepth: 5 });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  assert.equal(nodes.find((n) => n.id === 'w').role, 'wrapper');
  assert.equal(after.has('w'), false, '폴백은 이름으로 쓰지 않는다');
  assert.equal(blank._pd.get('dsRole'), 'wrapper', '빈 이름 노드도 적용 때 역할 기록');
  assert.match(after.get('sq') ?? '', /^card-/, `맥락 통과 — ${after.get('sq')}`);
});


/* ---------- SN-1 상태 이름 자동(ia-v3 §2.12 12.13 · A.32) — 만들기 · 추출 · 연결 ---------- */
/** 플러그인 Semantic 컬렉션에 옛 이름 역할 하나 — 플러그인 표시 · 그 Global을 가리킴. */
function legacyRole(figma, name, global, over = {}) {
  let col = figma._state.collections.find((c) => c.name === 'Semantic');
  if (!col) { col = figma.variables.createVariableCollection('Semantic'); col.setPluginData('dsl.owned', 'semantic'); }
  const v = figma.variables.createVariable(name, col, 'COLOR');
  v.scopes = over.scopes ?? ['FRAME_FILL', 'SHAPE_FILL'];
  v.setValueForMode(col.defaultModeId, { type: 'VARIABLE_ALIAS', id: global.id });
  v.setPluginData('dsl.autoRole', '1');
  if (over.autoName != null) v.setPluginData('dsl.autoName', over.autoName);
  if (over.manual) v.setPluginData('dsl.manual', '1');
  return v;
}
const SN_COLORS = [
  { name: 'color/eff8f3', category: 'color', sources: ['fill'], value: '#eff8f3' },
  { name: 'color/f8f2e9', category: 'color', sources: ['fill'], value: '#f8f2e9' },
  { name: 'color/fbecec', category: 'color', sources: ['fill'], value: '#fbecec' },
  { name: 'color/f1f1f1', category: 'color', sources: ['fill'], value: '#f1f1f1' },
];

test('SN-1 다음 [변수 만들기] — 붙은 자리(boundUses)로 옛 이름 변수(strong · stronger · strongest-3)를 success · warning · danger로 옮김 · 회색은 그대로 · 미리보기는 옮기지 않음 · 새 역할로 세지 않음', async () => {
  const figma = installFigma();
  const s = await createTokens(SN_COLORS, 16);
  const G = (n) => findVar(figma, 'Global', n);
  const strong = legacyRole(figma, 'color/background/strong', G('color/eff8f3'));
  const stronger = legacyRole(figma, 'color/background/stronger', G('color/f8f2e9'));
  const s3 = legacyRole(figma, 'color/background/strongest-3', G('color/fbecec'));
  const gray = legacyRole(figma, 'color/background/strongest', G('color/f1f1f1'));
  const extras = { brandPick: '#2e90fa', boundUses: { 'color/background': { [strong.id]: 2, [stronger.id]: 1, [s3.id]: 1, [gray.id]: 1 } } };
  const n0 = await createUsageRoles([], true, s.globalOf, undefined, undefined, extras);
  assert.equal(n0, 0, '옮기기는 새 역할 수 r에 세지 않는다');
  assert.equal(strong.name, 'color/background/strong', '미리보기는 이름을 바꾸지 않는다');
  const n = await createUsageRoles([], false, s.globalOf, undefined, undefined, extras);
  assert.equal(n, 0);
  assert.equal(strong.name, 'color/background/success');
  assert.equal(stronger.name, 'color/background/warning');
  assert.equal(s3.name, 'color/background/danger');
  assert.equal(gray.name, 'color/background/strongest', '회색(C 0)은 그대로');
  assert.equal(strong.getPluginData('dsl.autoName'), 'color/background/success');
  assert.equal(Object.values(strong.valuesByMode)[0].id, G('color/eff8f3').id, '같은 변수 — 값(별칭) · 연결 그대로');
  assert.equal(figma._state.variables.filter((v) => v.name.startsWith('color/background/success')).length, 1, '같은 값 변수가 둘 생기지 않음');
});

test('SN-1 옮길 대상 — 이름을 고친 변수 · 직접 만든 변수 · default · 다른 쓰임 · 브랜드 색상 · 선택에 자리 없음은 옮기지 않음', async () => {
  const figma = installFigma();
  const s = await createTokens([...SN_COLORS, { name: 'color/2e90fa', category: 'color', sources: ['fill'], value: '#2e90fa' }], 16);
  const G = (n) => findVar(figma, 'Global', n);
  const edited = legacyRole(figma, 'color/background/strong', G('color/eff8f3'), { autoName: 'color/background/subtle' }); // 사용자가 이름을 고침
  const manual = legacyRole(figma, 'color/background/stronger', G('color/f8f2e9'), { manual: true });
  const def = legacyRole(figma, 'color/background/default', G('color/fbecec'));
  const brand = legacyRole(figma, 'color/background/brand-subtle', G('color/2e90fa'));
  const textUse = legacyRole(figma, 'color/text/strong', G('color/eff8f3'), { scopes: ['TEXT_FILL'] });
  const absent = legacyRole(figma, 'color/background/strongest', G('color/fbecec'));
  const boundUses = { 'color/background': { [edited.id]: 1, [manual.id]: 1, [def.id]: 1, [brand.id]: 1, [textUse.id]: 1 } }; // textUse는 쓰임이 다름 · absent는 자리 없음
  await createUsageRoles([], false, s.globalOf, undefined, undefined, { brandPick: '#2e90fa', boundUses });
  assert.equal(edited.name, 'color/background/strong');
  assert.equal(manual.name, 'color/background/stronger');
  assert.equal(def.name, 'color/background/default');
  assert.equal(brand.name, 'color/background/brand-subtle', '브랜드 파랑은 info가 아님');
  assert.equal(textUse.name, 'color/text/strong');
  assert.equal(absent.name, 'color/background/strongest');
});

test('SN-1 같은 값 빈 자리(b) — 새 상태 이름이면 같은 값 옛 이름 역할을 옮겨 쓰고 새로 만들지 않음 · 이미 상태 가족이 있으면 재사용(옮기지 않음)', async () => {
  const figma = installFigma();
  const tok = { name: 'color/eff8f3', category: 'color', sources: ['fill'], value: '#eff8f3', uses: [{ name: 'color/background', count: 2, free: 2 }] };
  const s = await createTokens([tok], 16);
  const g = findVar(figma, 'Global', 'color/eff8f3');
  const old = legacyRole(figma, 'color/background/strong', g);
  const r = await createUsageRoles([tok], false, s.globalOf, undefined, undefined, { brandPick: '#2e90fa' });
  assert.equal(r, 0, '옮겼으니 새로 만들지 않음');
  assert.equal(old.name, 'color/background/success');
  // 상태 가족이 이미 있으면 그것을 재사용 — 다른 옛 이름 변수는 그대로
  const old2 = legacyRole(figma, 'color/background/subtle', g);
  await createUsageRoles([tok], false, s.globalOf, undefined, undefined, { brandPick: '#2e90fa' });
  assert.equal(old2.name, 'color/background/subtle');
});

test('SN-1 새로 만들 때 — 옅은 민트 · 짙은 초록은 success 가족, 브랜드(파랑)는 brand, 만든 역할에 dsl.autoName', async () => {
  const figma = installFigma();
  const tk = (hex, n) => ({ name: `color/${hex.slice(1)}`, category: 'color', sources: ['fill'], value: hex, uses: [{ name: 'color/background', count: n, free: n }] });
  const toks = [tk('#ffffff', 20), tk('#16a34a', 10), tk('#eff8f3', 4), tk('#2e90fa', 6), tk('#dc2626', 2)];
  const s = await createTokens(toks, 16);
  await createUsageRoles(toks, false, s.globalOf, undefined, undefined, { brandPick: '#2e90fa' });
  const T = (n) => roleTarget(figma, findVar(figma, 'Semantic', n)?.id);
  assert.equal(T('color/background/default'), s.globalOf.get('color/ffffff'));
  assert.equal(T('color/background/success'), s.globalOf.get('color/16a34a'));
  assert.equal(T('color/background/success-subtle'), s.globalOf.get('color/eff8f3'));
  assert.equal(T('color/background/brand'), s.globalOf.get('color/2e90fa'));
  assert.equal(T('color/background/danger'), s.globalOf.get('color/dc2626'));
  assert.equal(findVar(figma, 'Semantic', 'color/background/success').getPluginData('dsl.autoName'), 'color/background/success');
  // brandPick 없이(팔레트 색 등) — 토큰 빈 자리 곳 수로 브랜드: 초록 10곳 > 파랑 6곳 → 초록이 브랜드
  const figma2 = installFigma();
  const s2 = await createTokens(toks, 16);
  await createUsageRoles(toks, false, s2.globalOf);
  assert.ok(findVar(figma2, 'Semantic', 'color/background/brand'), '브랜드 셈 없이 곳 수 첫 유채색(초록)이 브랜드');
  assert.ok(findVar(figma2, 'Semantic', 'color/background/info'), '그때 파랑은 info');
});

test('SN-1 추출 — boundUses(붙은 자리의 변수 id → 자리 수, 살아 있는 변수만 · 스타일 제외) · brandPick(빈 자리 + 붙은 자리, C ≥ 0.03 곳 수 첫 값)', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'color/2e90fa', category: 'color', sources: ['fill'], value: '#2e90fa' }], 16);
  const g = findVar(figma, 'Global', 'color/2e90fa');
  const bound = (id) => ({ type: 'SOLID', color: { r: 0x2e / 255, g: 0x90 / 255, b: 0xfa / 255 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id } } });
  const rect = (id, fills, extra = {}) => ({ type: 'RECTANGLE', id, name: id, width: 10, height: 10, fills, ...extra });
  const frame = { type: 'FRAME', id: 'f', name: 'f', fills: [], children: [
    rect('a', [bound(g.id)]), rect('b', [bound(g.id)]),
    rect('c', [{ type: 'SOLID', color: { r: 0.86, g: 0.15, b: 0.15 } }]), // 빈 자리 빨강 1
    rect('d', [bound('var:gone')]), // 삭제된 변수 — 셈에서 뺌
    rect('e', [bound(g.id)], { fillStyleId: 'S:1' }), // 스타일 — 뺌
  ] };
  const live = await collectLiveVarIds([frame], new Set(figma._state.variables.map((v) => v.id)));
  const r = extractFromSelection([frame], undefined, { liveVarIds: live });
  assert.deepEqual(r.boundUses, { 'color/background': { [g.id]: 2 } });
  assert.equal(r.brandPick, '#2e90fa', '붙은 자리 2 > 빈 빨강 1');
});

test('SN-1 연결 — 브랜드는 선택 전체로(이미 붙은 자리도 셈): 배경에 붙은 파랑이 브랜드면 테두리의 같은 파랑은 info가 아님', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'color/2e90fa', category: 'color', sources: ['fill'], value: '#2e90fa' }], 16);
  const g = findVar(figma, 'Global', 'color/2e90fa');
  const sem = designerRole(figma, 'color/brand', g); // 배경은 이미 Semantic에 붙음
  sem.scopes = ['FRAME_FILL']; // 테두리 자리 후보는 아님 — 테두리는 새 역할을 받는다
  const blue = { r: 0x2e / 255, g: 0x90 / 255, b: 0xfa / 255 };
  const btn = (id) => ({ type: 'FRAME', id, name: id, width: 40, height: 20, fills: [{ type: 'SOLID', color: blue, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: sem.id } } }], children: [] });
  const box = { type: 'RECTANGLE', id: 'r', name: 'r', width: 10, height: 10, fills: [], strokes: [{ type: 'SOLID', color: blue }], strokeWeight: 0 };
  const root = { type: 'FRAME', id: 'root', name: 'root', width: 200, height: 200, fills: [], children: [btn('b1'), btn('b2'), box] };
  const dry = await bindSelection([root], false);
  const c = dry.candidates.find((x) => x.nodeId === 'r' && x.field === 'strokes');
  assert.ok(c, '테두리 자리 후보');
  assert.equal(c.newRole?.name, 'color/border/default', '브랜드 파랑이라 info가 아니라 기준색(default)');
});

/* ---------- S-3b Global 패널 숨김(ia-v4 §2.9b · SB-D1–SB-D6) ---------- */
function hideFixture() {
  const f = darkFixture();
  f.global.setPluginData('dsl.owned', 'global');
  f.semantic.setPluginData('dsl.owned', 'semantic');
  return f;
}
const origOf = (v) => (v._pd['dsl.origScopes'] ? JSON.parse(v._pd['dsl.origScopes']) : undefined);

test('S-3b syncGlobalHiding — 유료만 숨김 · 가리키는 플러그인 Global만(Dark 모드 별칭 포함) · 사용자 컬렉션 · 가리킴 없음 · scopeKept · BOOLEAN · 사람이 비운 것은 그대로', async () => {
  const { syncGlobalHiding, scopesOf, isAutoHidden } = await import('../dist/figma-lib.mjs');
  const f = hideFixture();
  const a = f.mkGlobal('color/gray/0', '#ffffff');
  const loose = f.mkGlobal('color/gray/50', '#fafafa'); // 가리키는 Semantic 없음
  const kept = f.mkGlobal('color/gray/100', '#f5f5f5');
  kept.setPluginData('dsl.scopeKept', '1');
  const empty = f.mkGlobal('color/gray/200', '#eeeeee');
  empty.scopes = []; // 사람이 비움
  const darkOnly = f.mkGlobal('color/gray/900', '#111111');
  const user = f.figma.variables.createVariable('brand', f.figma.variables.createVariableCollection('Tokens'), 'COLOR');
  user.scopes = ['FRAME_FILL'];
  const gb = f.figma.variables.createVariable('flag/on', f.global, 'BOOLEAN');
  gb.scopes = ['ALL_SCOPES'];
  f.role('color/background/default', a);
  f.role('color/background/kept', kept);
  f.role('color/background/empty', empty);
  f.role('color/background/user', user);
  const sb = f.figma.variables.createVariable('flag/sem', f.semantic, 'BOOLEAN');
  sb.setValueForMode(f.SL, f.al(gb));
  const SD = f.semantic.addMode('Dark');
  f.role('color/text/default', f.mkGlobal('color/gray/800', '#222222'), { mode: SD, value: f.al(darkOnly) });

  assert.equal(await syncGlobalHiding(false), 0, '무료는 숨기지 않는다');
  assert.deepEqual(a.scopes, ['FRAME_FILL']);
  const n = await syncGlobalHiding(true);
  assert.deepEqual(a.scopes, [], '가리키는 플러그인 Global은 빈 용도');
  assert.deepEqual(origOf(a), ['FRAME_FILL'], '원래 용도는 dsl.origScopes');
  assert.deepEqual(darkOnly.scopes, [], 'Dark 모드에서만 가리켜도 숨김');
  assert.ok(isAutoHidden(a) && isAutoHidden(darkOnly));
  assert.deepEqual(scopesOf(a), ['FRAME_FILL'], '판단은 원래 용도');
  assert.deepEqual(loose.scopes, ['FRAME_FILL'], '가리키는 Semantic이 없으면 그대로');
  assert.deepEqual(kept.scopes, ['FRAME_FILL'], 'scopeKept는 그대로');
  assert.deepEqual(empty.scopes, [], '사람이 비운 것은 그대로');
  assert.equal(origOf(empty), undefined, '사람이 비운 것에 표시를 달지 않는다');
  assert.deepEqual(user.scopes, ['FRAME_FILL'], '사용자 컬렉션은 건드리지 않는다');
  assert.deepEqual(gb.scopes, ['ALL_SCOPES'], 'BOOLEAN은 숨기지 않는다');
  assert.equal(n, 3, 'a · Light 쪽 gray/800 · darkOnly');
  assert.equal(await syncGlobalHiding(true), 0, '다시 맞춰도 바뀌는 것 없음');
});

test('S-3b syncGlobalHiding — 가리키는 Semantic을 지우면 되돌림(무료에서도) · 다른 Global로 바꾸면 되돌림 · 플러그인 밖에서 용도를 켜면 scopeKept · 못 읽는 원래 용도는 ALL_SCOPES', async () => {
  const { syncGlobalHiding, isAutoHidden } = await import('../dist/figma-lib.mjs');
  const f = hideFixture();
  const a = f.mkGlobal('color/gray/0', '#ffffff');
  const b = f.mkGlobal('color/gray/50', '#fafafa');
  const r = f.role('color/background/default', a);
  await syncGlobalHiding(true);
  assert.deepEqual(a.scopes, []);
  r.setValueForMode(f.SL, f.al(b)); // 다른 Global로 바꿈
  await syncGlobalHiding(false);
  assert.deepEqual(a.scopes, ['FRAME_FILL'], '무료에서도 되돌림');
  assert.equal(origOf(a), undefined);
  assert.deepEqual(b.scopes, ['FRAME_FILL'], '무료는 새로 숨기지 않는다');
  await syncGlobalHiding(true);
  assert.deepEqual(b.scopes, []);
  r.remove(); // 가리키던 Semantic을 지움
  await syncGlobalHiding(true);
  assert.deepEqual(b.scopes, ['FRAME_FILL'], '가리키는 것이 없으면 되돌림');
  // 플러그인 밖(Figma 패널)에서 숨긴 변수의 용도를 켬 → 표시 정리 · 다시 숨기지 않음
  const r2 = f.role('color/background/subtle', a);
  await syncGlobalHiding(true);
  assert.ok(isAutoHidden(a));
  a.scopes = ['TEXT_FILL'];
  await syncGlobalHiding(true);
  assert.deepEqual(a.scopes, ['TEXT_FILL']);
  assert.equal(origOf(a), undefined);
  assert.equal(a._pd['dsl.scopeKept'], '1');
  await syncGlobalHiding(true);
  assert.deepEqual(a.scopes, ['TEXT_FILL'], '사람이 켠 용도는 다시 숨기지 않는다');
  // 못 읽는 원래 용도 — 빈 용도면 ALL_SCOPES로
  const c = f.mkGlobal('color/gray/900', '#111111');
  c.scopes = [];
  c.setPluginData('dsl.origScopes', '{oops');
  assert.equal(isAutoHidden(c), false);
  await syncGlobalHiding(false);
  assert.deepEqual(c.scopes, ['ALL_SCOPES']);
  assert.equal(origOf(c), undefined);
  assert.ok(r2);
});

test('S-3b 판단 · 합치기는 원래 용도 — readVarInfos 후보 용도 · setScopes는 숨긴 Global의 원래 용도에만 · 복제본은 원래 용도', async () => {
  const { syncGlobalHiding, setScopes, scopesOf } = await import('../dist/figma-lib.mjs');
  const f = hideFixture();
  const a = f.mkGlobal('color/gray/0', '#ffffff');
  f.role('color/background/default', a);
  await syncGlobalHiding(true);
  const read = await readVarInfos();
  assert.deepEqual(read.infos.find((x) => x.id === a.id).scopes, ['FRAME_FILL'], '찾기 · 연결 후보는 원래 용도로 본다');
  setScopes(a, ['FRAME_FILL', 'STROKE_COLOR']);
  assert.deepEqual(a.scopes, [], '숨긴 채');
  assert.deepEqual(origOf(a), ['FRAME_FILL', 'STROKE_COLOR'], '원래 용도에 합침');
  const dup = await duplicateVariable(a.id);
  assert.deepEqual(dup.scopes, ['FRAME_FILL', 'STROKE_COLOR'], '복제본은 표시 없이 원래 용도');
  assert.equal(origOf(dup), undefined);
  const loose = f.mkGlobal('color/gray/50', '#fafafa');
  setScopes(loose, ['TEXT_FILL']);
  assert.deepEqual(loose.scopes, ['TEXT_FILL'], '숨기지 않은 변수는 그대로 씀');
  assert.deepEqual(scopesOf(loose), ['TEXT_FILL']);
});

test('S-3b code.ts — 유료 쓰기(CREATE_TOKENS) 끝에 숨김(⌘Z 한 번) · VAR_TABLE origScopes · 상세 용도 저장은 scopeKept · 무료 쓰기는 되돌림만', async () => {
  // S-6c2(T-D22)에서 CREATE_SEMANTICS가 없어져 같은 syncHiding을 부르는 유료 CREATE_TOKENS로 옮겼다 — 가리키는 Semantic은 미리 둔다.
  const f = hideFixture();
  const a = f.mkGlobal('color/neutral/50', '#fafafa');
  f.role('color/background/default', a);
  const p = await loadPlugin(f.figma);
  f.figma._undo = 0;
  await p.send({ type: 'CREATE_TOKENS', reqId: 1, tokens: [], base: 16 });
  assert.equal(f.figma._undo, 1, '만들기 + 숨김이 ⌘Z 한 번');
  assert.deepEqual(a.scopes, []);
  let out = await p.send({ type: 'GET_VAR_TABLE', reqId: 2 });
  const row = ofType(out, 'VAR_TABLE')[0].vars.find((v) => v.id === a.id);
  assert.deepEqual(row.scopes, [], '실제 용도(상세 팝업이 보임)');
  assert.deepEqual(row.origScopes, ['FRAME_FILL'], '판단용 원래 용도');
  // 상세 팝업에서 용도를 체크해 저장 → scopeKept · 다시 숨기지 않음
  out = await p.send({ type: 'UPDATE_VARIABLE', reqId: 3, id: a.id, scopes: ['FRAME_FILL', 'SHAPE_FILL'], base: { name: a.name, values: {}, scopes: [] } });
  assert.equal(ofType(out, 'VARIABLE_UPDATED')[0].ok, true);
  assert.deepEqual(a.scopes, ['FRAME_FILL', 'SHAPE_FILL']);
  assert.equal(a._pd['dsl.scopeKept'], '1');
  assert.equal(origOf(a), undefined);
  await p.send({ type: 'CREATE_TOKENS', reqId: 4, tokens: [], base: 16 });
  assert.deepEqual(a.scopes, ['FRAME_FILL', 'SHAPE_FILL'], '사람이 고른 용도는 다시 숨기지 않는다');
  // 무료: 가리키는 Semantic을 지우면 되돌림
  const b = f.mkGlobal('color/neutral/900', '#171717');
  const rb = f.role('color/text/default', b);
  await p.send({ type: 'CREATE_TOKENS', reqId: 5, tokens: [], base: 16 });
  assert.deepEqual(b.scopes, []);
  await p.send({ type: 'SET_LICENSE', tier: 'free' });
  const u = f.figma._undo;
  out = await p.send({ type: 'DELETE_VARIABLE', reqId: 6, id: rb.id });
  assert.equal(ofType(out, 'VARIABLE_DELETED').length, 1);
  assert.deepEqual(b.scopes, ['FRAME_FILL'], '무료 쓰기에서도 되돌림');
  assert.equal(f.figma._undo, u + 1, '지우기 + 되돌림이 ⌘Z 한 번');
});

test('S-6b T-D6 — 팔레트 이름: 미리보기 valueDiffers는 값이 바뀌는 update만 · 실행 changedCount는 실제로 바뀐 수', async () => {
  installFigma();
  const pal = (h500, h600) => [
    { name: 'color/blue/500', category: 'color', sources: ['fill'], value: h500 },
    { name: 'color/blue/600', category: 'color', sources: ['fill'], value: h600 },
  ];
  const first = await createTokens(pal('#3366ff', '#204bd8'), 16);
  assert.equal(first.created, 2);
  assert.equal(first.changedCount, 0);
  // 같은 값 다시 — update지만 값은 그대로
  const same = await previewCreateTokens(pal('#3366ff', '#204bd8'), 16);
  const s1 = Object.fromEntries(same.tokenStates);
  assert.equal(s1['color/blue/500'].state, 'update');
  assert.equal(s1['color/blue/500'].valueDiffers, undefined);
  // 하나만 바뀜
  const diff = await previewCreateTokens(pal('#3366ff', '#1144cc'), 16);
  const s2 = Object.fromEntries(diff.tokenStates);
  assert.equal(s2['color/blue/500'].valueDiffers, undefined);
  assert.equal(s2['color/blue/600'].valueDiffers, true);
  const run = await createTokens(pal('#3366ff', '#1144cc'), 16);
  assert.deepEqual({ created: run.created, updated: run.updated, changedCount: run.changedCount }, { created: 0, updated: 2, changedCount: 1 });
  const again = await createTokens(pal('#3366ff', '#1144cc'), 16);
  assert.equal(again.changedCount, 0);
});

/* ================= S-6c1 — 다크 비교 목록 · 텍스트 스타일 noVars (ia-v4 §4.11a S-6c1) ================= */
test('S-6c1 T-D19 darkList — Dark 모드 없음 · calc · user · none · stale · 기록 없이 Dark ≠ Light', async () => {
  const { darkList } = await import('../dist/figma-lib.mjs');
  const f = darkFixture();
  const list = async () => darkList(await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getLocalVariablesAsync());
  // 플러그인 Semantic이 비어 있음 → hasSemantic 거짓
  let r = await list();
  assert.equal(r.hasSemantic, false);
  const g0 = f.mkGlobal('color/gray/0', '#ffffff');
  const g900 = f.mkGlobal('color/gray/900', '#101828');
  const bg = f.role('color/background/default', g0);
  const tx = f.role('color/text/default', g900);
  r = await list();
  assert.equal(r.hasSemantic, true);
  assert.equal(r.hasDarkMode, false);
  assert.equal(r.old, false);
  assert.deepEqual(r.rows.map((x) => [x.name, x.state, x.dark]), [['color/background/default', 'none', null], ['color/text/default', 'none', null]]);
  assert.deepEqual(r.rows[0].light, { name: 'gray/0', hex: '#ffffff' });
  // 다크를 만들면 모두 calc · Dark 칸이 채워짐
  await generateDarkMode();
  r = await list();
  assert.equal(r.hasDarkMode, true);
  assert.ok(r.rows.every((x) => x.state === 'calc' && x.dark && x.dark.hex));
  // Light가 바뀜 → stale(none)
  const g50 = f.mkGlobal('color/gray/50', '#f5f5f5');
  bg.setValueForMode(f.SL, f.al(g50));
  r = await list();
  const rbg = r.rows.find((x) => x.name === 'color/background/default');
  assert.equal(rbg.state, 'none');
  assert.equal(rbg.stale, true);
  // 기록 없는 역할의 Dark ≠ Light → user, Dark = Light → none(dark null)
  const ln = f.role('color/text/link', g900, { mode: f.sd(), value: f.al(g0) });
  const same = f.role('color/text/same', g900, { mode: f.sd(), value: f.al(g900) });
  r = await list();
  assert.equal(r.rows.find((x) => x.name === ln.name).state, 'user');
  assert.equal(r.rows.find((x) => x.name === ln.name).dark.name, 'gray/0');
  const rs = r.rows.find((x) => x.name === same.name);
  assert.equal(rs.state, 'none');
  assert.equal(rs.dark, null);
  assert.ok(tx);
});

test('S-6c1 T-D17 createSemanticTextStyles noVars — 변수를 만들지도 · 붙이지도 않음 · 있는 스타일의 붙은 칸은 그대로', async () => {
  const figma = installFigma();
  withRoot(figma);
  const spec = { name: 'heading/large', family: 'Inter', style: 'Bold', fontSize: 32, lineHeight: 48, lineHeightPercent: 150, letterSpacing: 0, step: 'large' };
  const before = figma._state.variables.length;
  const r = await createSemanticTextStyles([spec], { noVars: true });
  assert.equal(r.created, 1);
  assert.equal(r.bound, 0);
  assert.equal(figma._state.variables.length, before, '변수 없음');
  assert.ok(!r.missing.some((m) => /변수|var/i.test(m) && !/글꼴/.test(m)), '변수 없음 알림 없음');
  // 변수를 켜고 만든 뒤 noVars로 다시 — 붙은 글자 크기 연결이 남는다
  const figma2 = installFigma();
  withRoot(figma2);
  await createSemanticTextStyles([spec]);
  const st = (await figma2.getLocalTextStylesAsync()).find((s) => s.name === 'heading/large');
  const fsVarId = st.boundVariables?.fontSize?.id;
  assert.ok(fsVarId, '변수 켬 — 글자 크기 연결');
  const r2 = await createSemanticTextStyles([spec], { noVars: true });
  assert.equal(r2.updated, 1);
  assert.equal(st.boundVariables?.fontSize?.id, fsVarId, '떼지 않음');
});

/* ================= S-6c2 — 브랜드 팔레트 무영향(ia-v4 §4.11a "S-6c2" · B.62) — Figma API는 목(installFigma) ================= */
test('S-6c2 팔레트 — 플러그인 CREATE_TOKENS{globalOnly · replacePalette}: 무료로 Global 색만 · Semantic 0 · 같은 값 다시는 바뀜 0 · 응답 reqId', async () => {
  const { generatePalette, paletteToDraftTokens } = await import('../dist/pure.mjs');
  const figma = installFigma();
  const p = await loadPlugin(figma);
  await p.send({ type: 'SET_LICENSE', tier: 'free' });
  // UI 브랜드 팔레트 화면의 기본 입력(기준 색 #3366ff · 중립 · 상태 켬 · 보조색 끔)과 같은 토큰
  const tokens = paletteToDraftTokens(generatePalette({ brand: { primary: '#3366ff' }, includeNeutral: true, includeStatus: true }));
  assert.equal(tokens.length, 66, '6계열 · 66색');
  // 미리보기(조용한 세기) — 변수를 만들지 않는다
  let out = await p.send({ type: 'CREATE_TOKENS', tokens, base: 16, globalOnly: true, preview: true, reqId: 31 });
  let res = ofType(out, 'CREATE_RESULT')[0];
  assert.equal(res.reqId, 31);
  assert.equal(res.preview, true);
  assert.equal(ofType(out, 'PREMIUM_REQUIRED').length, 0, '무료도 미리보기');
  assert.equal((await figma.variables.getLocalVariablesAsync()).length, 0, '미리보기는 만들지 않음');
  // 만들기 — 무료 통과(globalOnly) · Global 색 66개 · Semantic 없음
  out = await p.send({ type: 'CREATE_TOKENS', tokens, base: 16, globalOnly: true, replacePalette: true, reqId: 32 });
  res = ofType(out, 'CREATE_RESULT')[0];
  assert.equal(ofType(out, 'PREMIUM_REQUIRED').length, 0, '무료도 만들기(globalOnly)');
  assert.equal(res.reqId, 32);
  assert.equal(res.created, 66);
  assert.equal(res.roles, 0, 'Semantic(쓰임 역할) 0');
  const vars = await figma.variables.getLocalVariablesAsync();
  assert.equal(vars.length, 66);
  assert.ok(vars.every((v) => v.name.startsWith('color/') && v.resolvedType === 'COLOR'), 'Global 색만');
  assert.equal(new Set(vars.map((v) => v.variableCollectionId)).size, 1, '컬렉션 하나(Global)');
  // 같은 입력으로 다시 — 바뀜 0 · 개수 그대로(replacePalette가 지우지 않음)
  out = await p.send({ type: 'CREATE_TOKENS', tokens, base: 16, globalOnly: true, replacePalette: true, reqId: 33 });
  res = ofType(out, 'CREATE_RESULT')[0];
  assert.deepEqual({ created: res.created, changedCount: res.changedCount }, { created: 0, changedCount: 0 });
  assert.equal((await figma.variables.getLocalVariablesAsync()).length, 66);
  // 삭제된 경로가 없다 — CREATE_SEMANTICS를 보내면 처리하지 않는다(응답 없음)
  out = await p.send({ type: 'CREATE_SEMANTICS', map: { 'color/background/default': 'color/blue/500' }, reqId: 34 });
  assert.equal(ofType(out, 'SEMANTICS_RESULT').length, 0, 'CREATE_SEMANTICS 처리기 없음');
  assert.equal((await figma.variables.getLocalVariablesAsync()).length, 66, '별칭을 만들지 않음');
});

/* ---------- B.69 무료 — 후보가 없는 값은 연결할 때 Global로 만든다(ia-v4 §2.9c) ---------- */

/** 칠 #3B82F6 프레임 둘(하나는 반경 12) + 사용자 spacing/8(GAP) — 로컬 변수 1개 이상. */
function b69Scene(figma) {
  const sp = mkVar(figma, 'spacing/8', 'FLOAT', ['GAP'], 8);
  const a = s2Frame('a', { fills: s2Fill('#3B82F6'), ...s2Radius(12) });
  const b = s2Frame('b', { fills: s2Fill('#3B82F6') });
  return { sp, sel: [a, b] };
}

test('B.69 bind — 무료 찾기: 후보 없는 색 · 숫자 자리는 만들 값 후보(new:{종류}:{값 키} · tier 1 · create) · bound로 셈 · make 빔 · 사유 없음', async () => {
  const figma = installFigma();
  const { sel } = b69Scene(figma);
  const res = await bindSelection(sel, false, {}, { noNewRoles: true });
  assert.equal(res.make, undefined);
  assert.equal(res.reasons['no-match'] ?? 0, 0);
  assert.equal(res.bound, 6);
  const fills = res.candidates.filter((c) => c.field === 'fills');
  assert.equal(fills.length, 2);
  assert.ok(fills.every((c) => c.variableId === 'new:color:#3b82f6' && c.tier === 1 && c.resolvedType === 'COLOR' && c.variableValue === '#3b82f6'));
  assert.deepEqual(fills[0].create, { kind: 'color', value: '#3b82f6', by: 'ALL_FILLS|FRAME_FILL', usage: 'background', source: 'fill' });
  const radius = res.candidates.filter((c) => c.field.endsWith('Radius'));
  assert.equal(radius.length, 4);
  assert.ok(radius.every((c) => c.variableId === 'new:radius:12' && c.variableName === 'radius/12' && c.create?.source === 'radius' && c.create.by === 'CORNER_RADIUS'));
  assert.equal(figma._state.variables.length, 1, '찾기는 만들지 않는다');
});

test('B.69 bind — 만들 값 후보를 내지 않는 경우: 유료 · 로컬 변수 0개 · 실제 연결(apply) · 만들기 연결 단계(only) → 지금처럼 make · no-match', async () => {
  for (const [label, setup, opts, apply] of [
    ['유료', true, {}, false],
    ['로컬 변수 0개', false, { noNewRoles: true }, false],
    ['실제 연결', true, { noNewRoles: true }, true],
    ['연결 단계(only)', true, { noNewRoles: true, only: [{ value: '#ffffff', groups: ['FRAME_FILL'] }] }, true],
  ]) {
    const figma = installFigma();
    const sel = setup ? b69Scene(figma).sel : [s2Frame('a', { fills: s2Fill('#3B82F6'), ...s2Radius(12) }), s2Frame('b', { fills: s2Fill('#3B82F6') })];
    const res = await bindSelection(sel, apply, {}, opts);
    assert.ok(res.candidates.every((c) => !c.create), label);
    if (!opts.only) {
      assert.ok((res.reasons['no-match'] ?? 0) > 0, label);
      if (!apply) assert.equal(res.make?.length, 2, label);
    }
    assert.equal(figma._state.variables.length, setup ? 1 : 0, label);
  }
});

test('B.69 createMissing — 이름(불투명 먼저 · 반투명 -a꼬리 · 같은 값 같은 이름) · 토큰(이름마다 하나 · (쓰임, 배경) 쌍 uses · freeBy · 그림자만이면 effectColor)', () => {
  const c = (variableId, value, create) => ({ nodeId: 'n', field: 'fills', currentValue: value, variableId, variableName: `color/${value.slice(1)}`, tier: 1, resolvedType: 'COLOR', create });
  const cands = [
    c('a', '#3B82F6', { kind: 'color', value: '#3B82F6', by: 'FRAME_FILL', usage: 'background', source: 'fill' }),
    c('b', '#3B82F6', { kind: 'color', value: '#3B82F6', by: 'STROKE_COLOR', usage: 'border', bg: 'light', source: 'stroke' }),
    c('c', '#000000', { kind: 'color', value: '#000000', alpha: 0.2, by: 'EFFECT_COLOR', usage: 'shadow', source: 'effectColor' }),
  ];
  nameCreateCandidates(cands);
  assert.equal(cands[0].variableName, 'color/blue/400');
  assert.equal(cands[1].variableName, 'color/blue/400');
  assert.match(cands[2].variableName, /^color\/[a-z]+\/\d+-a20$/);
  const toks = createDraftTokens(cands);
  assert.equal(toks.length, 2);
  const blue = toks.find((t) => t.name === 'color/blue/400');
  assert.equal(blue.category, 'color');
  assert.deepEqual(blue.sources, ['fill', 'stroke']);
  assert.deepEqual(blue.freeBy, { FRAME_FILL: 1, STROKE_COLOR: 1 });
  assert.deepEqual(blue.uses, [
    { name: 'color/background', count: 1, free: 1, keys: ['FRAME_FILL'], by: { FRAME_FILL: 1 } },
    { name: 'color/border', count: 1, free: 1, keys: ['STROKE_COLOR'], by: { STROKE_COLOR: 1 }, bg: 'light' },
  ]);
  const shadow = toks.find((t) => t.name !== 'color/blue/400');
  assert.equal(shadow.category, 'effectColor');
  assert.equal(shadow.alpha, 0.2);
  assert.equal(shadow.uses[0].name, 'color/shadow');
  const num = createDraftTokens([{ variableName: 'radius/12', create: { kind: 'radius', value: 12, by: 'CORNER_RADIUS', usage: 'radius/default', source: 'radius' } }]);
  assert.deepEqual([num[0].category, num[0].value, num[0].uses[0].name], ['radius', 12, 'radius/default']);
});

test('B.69 code.ts — 무료 찾기는 이름을 정하고(만들지 않음) [연결](APPLY_SELECTED)은 플러그인 Global에 만들어 붙인다 · created · ⌘Z 한 묶음 · 다시 찾으면 이미 연결됨', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  await p.send({ type: 'SET_LICENSE', tier: 'free' });
  const { sel } = b69Scene(figma);
  registerNodes(figma, sel);
  let out = await p.send({ type: 'APPLY', preview: true, nodeIds: ['a', 'b'], reqId: 1 });
  const pv = ofType(out, 'APPLY_RESULT')[0];
  const creates = pv.candidates.filter((c) => c.create);
  assert.equal(creates.length, 6);
  assert.deepEqual([...new Set(creates.map((c) => c.variableName))].sort(), ['color/blue/400', 'radius/12']);
  assert.equal(pv.make, undefined);
  assert.equal(figma._state.variables.length, 1, '찾기는 만들지 않는다');
  const items = pv.candidates.map((c) => ({ nodeId: c.nodeId, field: c.field, index: c.index, variableId: c.variableId, ...(c.create ? { create: c.create, variableName: c.variableName } : {}) }));
  const undo0 = figma._undo ?? 0;
  out = await p.send({ type: 'APPLY_SELECTED', items, reqId: 2 });
  const ar = ofType(out, 'APPLY_RESULT')[0];
  assert.deepEqual([ar.bound, ar.skipped, ar.created], [6, 0, 2]);
  assert.equal((figma._undo ?? 0) - undo0, 1, '만들기와 연결은 ⌘Z 한 번');
  const blue = s2Named(figma, 'color/blue/400')[0];
  const col = figma._state.collections.find((c) => c.id === blue.variableCollectionId);
  assert.equal(col._pd['dsl.owned'], 'global');
  assert.equal(s2FillBound(figma, sel[0]), 'color/blue/400');
  assert.equal(s2FillBound(figma, sel[1]), 'color/blue/400');
  for (const k of S2_CORNERS) assert.equal(s2Bound(figma, sel[0], k), 'radius/12');
  assert.equal(figma._state.variables.filter((v) => v.variableCollectionId === col.id && /^color\/|^radius\//.test(v.name)).length, 2, '같은 값은 변수 하나');
  assert.equal(figma._state.collections.some((c) => c._pd['dsl.owned'] === 'semantic' && figma._state.variables.some((v) => v.variableCollectionId === c.id)), false, 'Semantic 없음');
  out = await p.send({ type: 'APPLY', preview: true, nodeIds: ['a', 'b'], reqId: 3 });
  const again = ofType(out, 'APPLY_RESULT')[0];
  assert.equal(again.candidates.filter((c) => c.create).length, 0);
});

test('B.69 code.ts — 이름이 차 있으면 꼬리(값이 다른 플러그인 radius/12) · 실행 때 유료면 만들지 않고 no-match로 건너뜀(D13)', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  await p.send({ type: 'SET_LICENSE', tier: 'free' });
  s2Global(figma, 'radius/12', 'FLOAT', ['GAP'], 13);
  const node = s2Frame('a', s2Radius(12));
  registerNodes(figma, [node]);
  let out = await p.send({ type: 'APPLY', preview: true, nodeIds: ['a'], reqId: 1 });
  const pv = ofType(out, 'APPLY_RESULT')[0];
  const names = [...new Set(pv.candidates.filter((c) => c.create).map((c) => c.variableName))];
  assert.equal(names.length, 1);
  assert.notEqual(names[0], 'radius/12');
  assert.match(names[0], /^radius\/12/);
  const items = pv.candidates.map((c) => ({ nodeId: c.nodeId, field: c.field, variableId: c.variableId, create: c.create, variableName: c.variableName }));
  await p.send({ type: 'SET_LICENSE', tier: 'paid' });
  const n0 = figma._state.variables.length;
  out = await p.send({ type: 'APPLY_SELECTED', items, reqId: 2 });
  const ar = ofType(out, 'APPLY_RESULT')[0];
  assert.deepEqual([ar.bound, ar.skipped, ar.reasons['no-match'], ar.created], [0, 4, 4, undefined]);
  assert.equal(figma._state.variables.length, n0);
  await p.send({ type: 'SET_LICENSE', tier: 'free' });
  out = await p.send({ type: 'APPLY_SELECTED', items, reqId: 3 });
  const ar2 = ofType(out, 'APPLY_RESULT')[0];
  assert.deepEqual([ar2.bound, ar2.created], [4, 1]);
  assert.equal(s2Bound(figma, node, 'topLeftRadius'), names[0]);
  assert.equal(Object.values(s2Named(figma, 'radius/12')[0].valuesByMode)[0], 13, '값이 다른 변수는 덮지 않는다');
});

test('B.69 selCards — 라이브러리 같은 값인 만들 값 후보만 뺀다(보통 후보는 그대로 · 뺄 것이 없으면 같은 배열)', () => {
  const cands = [
    { field: 'fills', variableId: 'v1' },
    { field: 'fills', variableId: 'new:color:#111111', create: { kind: 'color', value: '#111111', by: 'ALL_FILLS', usage: 'background', source: 'fill' } },
    { field: 'topLeftRadius', variableId: 'new:radius:8', create: { kind: 'radius', value: 8, by: 'CORNER_RADIUS', usage: 'radius/default', source: 'radius' } },
  ];
  const libs = [{ type: 'COLOR', value: { kind: 'color', hex: '#111111' }, scopes: ['ALL_FILLS'] }];
  assert.deepEqual(withoutLibSameCreates(cands, libs).map((c) => c.variableId), ['v1', 'new:radius:8']);
  assert.equal(withoutLibSameCreates(cands, []), cands);
  assert.equal(withoutLibSameCreates(cands.slice(2), libs).length, 1);
});

test('B.69 code.ts — 만든 뒤 다시 확인에서 모두 건너뛰어도(값이 바뀜) ⌘Z 한 번으로 닫는다 · created는 실제로 만든 수', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  await p.send({ type: 'SET_LICENSE', tier: 'free' });
  const { sel } = b69Scene(figma);
  registerNodes(figma, sel);
  let out = await p.send({ type: 'APPLY', preview: true, nodeIds: ['a', 'b'], reqId: 1 });
  const pv = ofType(out, 'APPLY_RESULT')[0];
  const items = pv.candidates.filter((c) => c.create).map((c) => ({ nodeId: c.nodeId, field: c.field, index: c.index, variableId: c.variableId, create: c.create, variableName: c.variableName }));
  for (const n of sel) { n.fills = s2Fill('#ff0000'); Object.assign(n, s2Radius(5)); } // 찾은 뒤 값이 바뀜
  const undo0 = figma._undo ?? 0;
  out = await p.send({ type: 'APPLY_SELECTED', items, reqId: 2 });
  const ar = ofType(out, 'APPLY_RESULT')[0];
  assert.deepEqual([ar.bound, ar.skipped, ar.created], [0, 6, 2]);
  assert.equal((figma._undo ?? 0) - undo0, 1, '만든 변수가 다음 ⌘Z 묶음에 섞이지 않게');
});

/* ---------- 폼 컨트롤 (IA v4 §4.4 "폼 컨트롤" LR-D22–LR-D29 · B.84) ---------- */
/** 압축 표기 [type, id, name, x, y, w, h, {l r f s t z e}, kids] — f: 'S' 단색 · 'I' 사진, s: 선, e: 그림자. */
function fcDec(a) {
  const [type, id, name, x, y, width, height, ...rest] = a;
  const e = rest.find((r) => r && !Array.isArray(r)) ?? {};
  const kids = rest.find(Array.isArray);
  const n = { type, id, name, x, y, width, height, fills: (e.f ?? '').split('').map((c) => ({ type: c === 'I' ? 'IMAGE' : 'SOLID', visible: true, color: { r: 0, g: 0, b: 0 } })), strokes: e.s ? [{ type: 'SOLID', visible: true }] : [], effects: e.e ? [{ type: 'DROP_SHADOW', visible: true }] : [] };
  if (e.l) n.layoutMode = e.l === 'H' ? 'HORIZONTAL' : 'VERTICAL';
  if (e.r) n.cornerRadius = e.r;
  if (type === 'TEXT') { n.characters = e.t ?? name; n.fontSize = e.z ?? 14; }
  if (kids) n.children = kids.map(fcDec);
  return n;
}
const fcT = (id, t, x = 0, y = 0, w = 90, h = 20) => ['TEXT', id, t, x, y, w, h, { f: 'S', t }];
const fcV = (id, x, y, w, h, name = 'Vector') => ['VECTOR', id, name, x, y, w, h, { f: 'S' }];
/** 회원가입 폼 — 정밀 시안(B.84)의 컨트롤을 두 겹 아래에 둔다(맨 위 · 페이지 판정과 떼어 보기). */
function fcForm(extra = []) {
  const kids = [
    ['FRAME', 'sb', 'Frame 21', 0, 0, 320, 40, { l: 'H', r: 8, s: 1 }, [fcV('sbI', 12, 12, 16, 16), fcT('sbT', '검색', 36, 10, 200, 20)]],
    ['FRAME', 'f1', 'Frame 22', 0, 0, 320, 70, { l: 'V' }, [fcT('f1l', '이메일', 0, 0, 60, 20), ['FRAME', 'f1i', 'Frame 23', 0, 28, 320, 40, { r: 8, s: 1 }, [fcT('f1p', 'name@example.com', 12, 10, 200, 20)]]]],
    ['FRAME', 'f2', 'Frame 24', 0, 0, 240, 70, { l: 'V' }, [fcT('f2l', '지역', 0, 0, 60, 20), ['FRAME', 'sel', 'Frame 25', 0, 28, 240, 40, { l: 'H', r: 8, s: 1 }, [fcT('selT', '선택하세요', 12, 10, 100, 20), fcV('selI', 214, 17, 12, 7)]]]],
    ['FRAME', 'f3', 'Frame 26', 0, 0, 320, 150, { l: 'V' }, [fcT('f3l', '메모', 0, 0, 60, 20), ['FRAME', 'ta', 'Frame 27', 0, 28, 320, 120, { r: 8, s: 1 }, [fcT('taT', '내용을 입력하세요', 12, 12, 200, 20)]]]],
    ['FRAME', 'cb', 'Frame 28', 0, 0, 160, 20, { l: 'H' }, [['RECTANGLE', 'cbR', 'Rectangle 1', 0, 2, 16, 16, { r: 3, s: 1 }], fcT('cbT', '약관에 동의', 24, 0, 90, 20)]],
    ['FRAME', 'cbOn', 'Frame 31', 0, 0, 16, 16, { r: 3, f: 'S' }, [fcV('cbOnV', 3, 4, 10, 7)]],
    ['FRAME', 'rd', 'Frame 32', 0, 0, 120, 20, { l: 'H' }, [['FRAME', 'rdR', 'Frame 33', 0, 2, 16, 16, { r: 8, s: 1 }, [['ELLIPSE', 'rdD', 'Ellipse 1', 4, 4, 8, 8, { f: 'S' }]]], fcT('rdT', 'Option B', 24, 0, 90, 20)]],
    ['FRAME', 'tg', 'Frame 29', 0, 0, 200, 24, { l: 'H' }, [fcT('tgT', '알림 받기', 0, 2, 100, 20), ['FRAME', 'tgP', 'Frame 30', 156, 0, 44, 24, { r: 12, f: 'S' }, [['ELLIPSE', 'tgK', 'Ellipse 3', 22, 2, 20, 20, { f: 'S' }]]]]],
    ['GROUP', 'tgG', 'Group 9', 0, 0, 44, 24, [['RECTANGLE', 'tgGr', 'Rectangle 9', 0, 0, 44, 24, { r: 12, f: 'S' }], ['ELLIPSE', 'tgGk', 'Ellipse 9', 2, 2, 20, 20, { f: 'S' }]]],
    ['GROUP', 'sl', 'Group 4', 0, 0, 200, 20, [['RECTANGLE', 'slTr', 'Rectangle 3', 0, 8, 200, 4, { r: 2, f: 'S' }], ['RECTANGLE', 'slFill', 'Rectangle 4', 0, 8, 120, 4, { r: 2, f: 'S' }], ['ELLIPSE', 'slK', 'Ellipse 6', 110, 0, 20, 20, { f: 'S' }]]],
    ...extra,
  ];
  return fcDec(['FRAME', 'root', 'Frame 0', 0, 0, 800, 2400, { l: 'V' }, [['FRAME', 'card', 'Frame 99', 0, 0, 400, 2300, { l: 'V' }, [['FRAME', 'col', 'Frame 98', 0, 0, 400, 2200, { l: 'V' }, kids]]]]]);
}

test('B.84 — 폼 컨트롤 이름: SearchBar · Field › Label · Select · Textarea · Checkbox › Box · Radio · Toggle › Track › Thumb · Slider', async () => {
  installFigma();
  const { after, nodes } = await lrAfter(fcForm());
  const want = {
    sb: 'SearchBar', sbI: 'Icon',
    f1: 'Field', f1l: 'Label', f1i: 'Input',
    f2: 'Field', f2l: 'Label', sel: 'Select', selI: 'Icon',
    f3: 'Field', f3l: 'Label', ta: 'Textarea',
    cb: 'Checkbox', cbR: 'Box', cbT: 'Label',
    cbOn: 'Checkbox', cbOnV: 'Icon',
    rd: 'Radio', rdR: 'Box', rdD: 'Dot', rdT: 'Label',
    tg: 'Toggle', tgT: 'Label', tgP: 'Track', tgK: 'Thumb',
    tgG: 'Toggle', tgGr: 'Track', tgGk: 'Thumb',
    sl: 'Slider', slTr: 'Track', slFill: 'Range', slK: 'Thumb',
  };
  for (const [id, name] of Object.entries(want)) assert.equal(after.get(id), name, id);
  const role = (id) => nodes.find((n) => n.id === id).role;
  assert.equal(role('sb'), 'search-bar');
  assert.equal(role('cbT'), 'label'); // 글자에 역할 기록(LR-D25)
  assert.equal(role('tgP'), 'track');
  // 글자 그대로: 안내 글 · 입력 값
  for (const id of ['sbT', 'f1p', 'selT', 'taT']) assert.equal(after.has(id), false, id);
});

test('B.84 — 오판 막기: 범례 견본 · 아이콘 버튼 · 토스트 · 진행 막대 · 혼자 빈 칸 · 16 아이콘 끝 상자 · 혼자 높은 상자', async () => {
  installFigma();
  const extra = [
    ['FRAME', 'leg', 'Frame 40', 0, 0, 120, 20, { l: 'H' }, [['RECTANGLE', 'legS', 'Rectangle 40', 0, 4, 12, 12, { f: 'S' }], fcT('legT', 'Revenue', 20, 0)]],
    ['FRAME', 'btn', 'Frame 41', 0, 0, 120, 40, { l: 'H', r: 8, f: 'S' }, [fcV('btnI', 16, 12, 16, 16), fcT('btnT', 'Search', 40, 10, 60, 20)]],
    ['FRAME', 'toast', 'Frame 42', 0, 0, 300, 48, { l: 'H', r: 8, f: 'S', e: 1 }, [['FRAME', 'toastI', 'Frame 43', 12, 14, 20, 20, { r: 4, f: 'S' }, [fcV('toastV', 4, 6, 12, 8)]], fcT('toastT', '저장되었습니다', 40, 14, 200, 20)]],
    ['FRAME', 'prog', 'Frame 44', 0, 0, 200, 8, { r: 4, f: 'S' }, [['RECTANGLE', 'progB', 'Rectangle 44', 0, 0, 120, 8, { r: 4, f: 'S' }]]],
    ['RECTANGLE', 'lone', 'Rectangle 45', 0, 0, 16, 16, { r: 3, s: 1 }],
    ['FRAME', 'pw', 'Frame 46', 0, 0, 240, 40, { l: 'H', r: 8, s: 1 }, [fcT('pwT', '비밀번호', 12, 10, 100, 20), fcV('pwI', 212, 12, 16, 16)]],
    ['FRAME', 'box', 'Frame 47', 0, 0, 320, 120, { r: 8, s: 1 }, [fcT('boxT', '내용', 12, 12, 200, 20)]],
  ];
  const { after } = await lrAfter(fcForm(extra));
  assert.notEqual(after.get('leg'), 'Checkbox'); // 선 없는 채운 견본은 빈 칸 아님
  assert.equal(after.get('btn'), 'Button'); // 120×40 — 가로 < 높이 × 5
  assert.equal(after.get('toast'), 'Toast'); // 토스트 모양은 묶음 아님
  assert.equal(after.get('toastI'), 'Icon'); // 토스트 안 체크 타일(7번 — 부모 toast)
  assert.notEqual(after.get('prog'), 'Slider');
  assert.notEqual(after.get('lone'), 'Checkbox'); // 빈 칸 혼자
  assert.equal(after.get('pw'), 'Button'); // 16×16 끝 아이콘 — 펼침 표시 아님
  assert.notEqual(after.get('box'), 'Textarea'); // 둘째 신호 없음
});

test('B.84 — [검색창 + 검색 버튼] 줄은 ButtonGroup 아님 · 맨 위 하나는 그 이름', async () => {
  installFigma();
  const row = ['FRAME', 'row', 'Frame 50', 0, 0, 420, 40, { l: 'H' }, [
    ['FRAME', 'rsb', 'Frame 51', 0, 0, 320, 40, { l: 'H', r: 8, s: 1 }, [fcV('rsbI', 12, 12, 16, 16), fcT('rsbT', 'Search…', 36, 10, 200, 20)]],
    ['FRAME', 'rbt', 'Frame 52', 328, 0, 80, 40, { l: 'H', r: 8, f: 'S' }, [fcT('rbtT', '검색', 20, 10, 40, 20)]]]];
  const { after } = await lrAfter(fcForm([row]));
  assert.notEqual(after.get('row'), 'ButtonGroup');
  assert.equal(after.get('rsb'), 'SearchBar');
  assert.equal(after.get('rbt'), 'Button');
  // 맨 위로 토글 하나 · 이름이 slider-track인 슬라이더 하나(① 이름 낱말보다 먼저)
  const tg = fcDec(['FRAME', 'tgRoot', 'Frame 60', 0, 0, 44, 24, { r: 12, f: 'S' }, [['ELLIPSE', 'tgRootK', 'Ellipse 60', 2, 2, 20, 20, { f: 'S' }]]]);
  tg.parent = { type: 'FRAME' };
  assert.equal((await lrAfter(tg)).after.get('tgRoot'), 'Toggle');
  const sl = fcDec(['GROUP', 'slRoot', 'slider-track', 0, 0, 200, 20, [['RECTANGLE', 'a', 'Rectangle', 0, 8, 200, 4, { f: 'S' }], ['ELLIPSE', 'b', 'Ellipse', 90, 0, 20, 20, { f: 'S' }]]]);
  sl.parent = { type: 'FRAME' };
  const r = await lrAfter(sl);
  assert.equal(r.after.get('slRoot'), 'Slider');
  assert.equal(r.after.get('a'), 'Track');
  assert.equal(r.after.get('b'), 'Thumb');
});

test('B.84 — 다시 정리해도 폼 컨트롤 이름 그대로(멱등)', async () => {
  installFigma();
  const root = fcForm();
  const first = await lrAfter(root);
  const rename = (n) => { if (first.after.has(n.id)) n.name = first.after.get(n.id); (n.children ?? []).forEach(rename); };
  rename(root);
  const again = await lrAfter(root);
  assert.equal(again.after.size, 0, JSON.stringify([...again.after]));
});

test('B.84 — 이름 힌트: 폼 낱말 · 짝 꼬리 먼저 · 넓은 낱말 없음', () => {
  const cases = {
    Checkbox: 'checkbox', CheckBox: 'checkbox', 'check-box': 'checkbox', 'Radio Button': 'radio', radio: 'radio', 'toggle-btn': 'toggle', 'Toggle Switch': 'toggle',
    SearchBar: 'search-bar', 'search-input': 'search-bar', ComboBox: 'select', 'Country select': 'select', textarea: 'textarea', 'Field label': 'label',
    '체크박스': 'checkbox', '라디오버튼': 'radio', '토글': 'toggle', '검색창': 'search-bar', '라벨': 'label',
    'Main slider': null, 'Price range': null, 'Language switch': null, dropdown: null, 'Text area': null, search: null, '검색': null, 'btn-wrap': null, button: 'button',
  };
  for (const [name, want] of Object.entries(cases)) assert.equal(nameHintRole(name), want, name);
});

test('B.84 — 힌트만으로 정한 폼 역할은 이름만 · 안쪽 부품 없음 · 뒤 다듬기가 덮지 않음', async () => {
  installFigma();
  const extra = [
    ['GROUP', 'hc', 'checkbox', 0, 0, 120, 30, [['ELLIPSE', 'hcA', 'Ellipse', 0, 0, 30, 30, { f: 'I' }], fcT('hcT', 'A', 40, 0, 20, 20), fcT('hcU', 'B', 40, 20, 20, 10)]],
    ['GROUP', 'hs', 'Country select', 0, 0, 200, 40, [fcT('hsT', 'Country', 0, 0, 80, 20), fcT('hsU', 'Korea', 0, 20, 80, 20), fcV('hsI', 180, 12, 16, 16)]],
  ];
  const { after } = await lrAfter(fcForm(extra));
  assert.equal(after.get('hc'), 'Checkbox');
  assert.notEqual(after.get('hcA'), 'Box');
  assert.notEqual(after.get('hcT'), 'Label'); // 구조 묶음 아님
  assert.equal(after.get('hs'), 'Select'); // 약한 판정(글자 둘 + 아이콘 → Title 후보)에 힌트 select — Title이 덮지 않음
});

test('B.84 — legacy 전략은 구조 폼 판정 없음', async () => {
  installFigma();
  const { changes } = await renameSelection([fcForm()], { apply: false });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  for (const id of ['cb', 'tg', 'sl', 'sb']) assert.doesNotMatch(after.get(id) ?? '', /^(Checkbox|Toggle|Slider|SearchBar)$/, id);
  assert.equal(after.has('cbT'), false); // 글자 그대로
});

/* ---------- 탐색 역할 (IA v4 §4.4 "탐색 역할" LR-D30–LR-D37 · B.85) ---------- */
const nvIc = (id, x, y, s = 16, name = `Frame ${id}`) => ['FRAME', id, name, x, y, s, s, {}, [fcV(`${id}v`, 2, 2, s - 4, s - 4)]];
const nvCell = (id, t, x) => ['FRAME', id, `Frame ${id}`, x, 0, 32, 32, { r: 4 }, [['RECTANGLE', `${id}b`, 'Rectangle', 0, 0, 32, 32, { r: 4, f: 'S' }], fcT(`${id}t`, t, 10, 6, 12, 20)]];
const nvLink = (id, t, x) => ['FRAME', id, `Frame ${id}`, x, 0, 60, 20, { l: 'H' }, [fcT(`${id}t`, t, 0, 0, 40, 20), nvIc(`${id}i`, 44, 2)]];
const nvMenuItem = (id, t, y) => ['FRAME', id, `Frame ${id}`, 0, y, 200, 36, { l: 'H' }, [nvIc(`${id}i`, 8, 10), fcT(`${id}t`, t, 32, 8, 60, 20)]];
/** 정밀 시안(B.85)의 픽스처 — 본문 두 겹 아래 + 푸터 안 링크 줄. */
function nvPage(extra = [], footExtra = []) {
  const kids = [
    ['FRAME', 'pag', 'Frame 20', 0, 0, 300, 32, { l: 'H' }, [nvIc('pv', 0, 8, 16, 'chevron-left'), nvCell('p1', '1', 24), nvCell('p2', '2', 60), nvCell('p3', '3', 96), nvCell('pe', '…', 132), nvCell('p9', '10', 168), nvIc('nx', 210, 8, 16, 'chevron-right')]],
    ['FRAME', 'pagT', 'Frame 21', 0, 40, 300, 20, { l: 'H' }, [fcT('a', '‹', 0, 0, 10, 20), fcT('b', '1', 20, 0, 10, 20), fcT('c', '2', 40, 0, 10, 20), fcT('d', '3', 60, 0, 10, 20), fcT('e', '›', 80, 0, 10, 20)]],
    ['FRAME', 'num', 'Frame 22', 0, 70, 300, 32, { l: 'H' }, [nvCell('n1', '1', 0), nvCell('n2', '2', 36), nvCell('n3', '3', 72), nvCell('n4', '4', 108)]],
    ['FRAME', 'links', 'Frame 23', 0, 110, 300, 20, { l: 'H' }, [fcT('l1', 'Terms', 0, 0, 40, 20), fcT('s1', '·', 44, 0, 4, 20), fcT('l2', 'Privacy', 52, 0, 50, 20), fcT('s2', '·', 106, 0, 4, 20), fcT('l3', 'Cookies', 114, 0, 50, 20)]],
    ['FRAME', 'icons', 'Frame 24', 0, 140, 96, 24, { l: 'H' }, [nvIc('i1', 0, 0, 24, 'facebook'), nvIc('i2', 36, 0, 24, 'x'), nvIc('i3', 72, 0, 24, 'github')]],
    ['FRAME', 'mm', 'Main menu', 0, 170, 400, 20, { l: 'H' }, [fcT('mm1', 'Home', 0, 0, 40, 20), fcT('mm2', 'About', 60, 0, 40, 20)]],
    ['FRAME', 'menu', 'Dropdown menu', 0, 200, 200, 140, { l: 'V', r: 8, f: 'S', e: 1 }, [nvMenuItem('m1', 'Edit', 0), nvMenuItem('m2', 'Share', 36), ['RECTANGLE', 'md', 'Line', 0, 72, 200, 1, { f: 'S' }], nvMenuItem('m3', 'Delete', 73)]],
    ...extra,
    fcT('tail', 'Body copy', 0, 900, 400, 20),
  ];
  return fcDec(['FRAME', 'root', 'Docs page', 0, 0, 800, 1600, { l: 'V' }, [
    ['FRAME', 'body', 'Frame 99', 0, 0, 800, 1200, { l: 'V' }, [['FRAME', 'sec', 'Frame 98', 0, 0, 800, 1200, { l: 'V' }, kids]]],
    ['FRAME', 'ft', 'Footer', 0, 1200, 800, 200, { l: 'V' }, [['FRAME', 'fi', 'Frame 5', 0, 0, 800, 100, { l: 'V' }, [
      ['FRAME', 'r3', 'Frame 31', 0, 0, 300, 20, { l: 'H' }, [nvLink('la', 'Docs', 0), nvLink('lb', 'Blog', 70), nvLink('lc', 'GitHub', 140)]],
      ['FRAME', 'r2', 'Frame 32', 0, 40, 300, 20, { l: 'H' }, [nvLink('ld', 'Docs', 0), nvLink('le', 'Blog', 70)]],
      ...footExtra,
    ]]]],
  ]]);
}

test('B.85 — 탐색 역할 이름(정밀 시안): Pagination › Prev · Item · Ellipsis · Next · Links · IconGroup › Icon · Menu › Item', async () => {
  installFigma();
  const { after, nodes } = await lrAfter(nvPage());
  const want = {
    pag: 'Pagination', pv: 'Prev', p1: 'Item 1', p2: 'Item 2', p3: 'Item 3', pe: 'Ellipsis', p9: 'Item 4', nx: 'Next', p1b: 'Background',
    pagT: 'Pagination', links: 'Links', icons: 'IconGroup', i1: 'Icon', i2: 'Icon', i3: 'Icon',
    menu: 'Menu', m1: 'Item 1', m2: 'Item 2', md: 'Divider', m3: 'Item 3', m1i: 'Icon',
    r3: 'Links', la: 'Item 1', lb: 'Item 2', lc: 'Item 3', lai: 'Icon',
    // 그대로(보수적 판정): 숫자 칸만 · 가로 Main menu · 푸터 링크 둘
    num: 'ButtonGroup', n1: 'Button', mm: 'Row', r2: 'Row', ld: 'Button', le: 'Button',
  };
  for (const [id, name] of Object.entries(want)) assert.equal(after.get(id), name, id);
  const role = (id) => nodes.find((n) => n.id === id).role;
  assert.deepEqual(['pag', 'links', 'icons', 'menu', 'pe', 'pv', 'nx'].map(role), ['pagination', 'links', 'icon-group', 'menu', 'ellipsis', 'prev', 'next']);
  assert.notEqual(role('mm'), 'menu'); // N4 — ①에서 menu를 반영하지 않음
  for (const id of ['a', 'b', 'l1', 's1', 'p1t', 'pet']) assert.equal(after.has(id), false, id); // 글자 그대로
  assert.equal(after.has('i1v'), false); // IconGroup 안 아이콘 프레임의 안은 그대로
});

test('B.85 — 오판 막기: 경로 구분 · 내비 안 · 페이지 수준 링크 줄 · 아이콘 버튼 2–4 · 두 아이콘 채움 단추 · 날짜 줄 · 아이콘 크기 다름 · 가로 menu-list', async () => {
  installFigma();
  const ib = (id, x) => ['FRAME', id, `Frame ${id}`, x, 0, 32, 32, {}, [['RECTANGLE', `${id}b`, 'Rectangle', 0, 0, 32, 32, { r: 8, f: 'S' }], fcV(`${id}v`, 8, 8, 16, 16)]];
  const extra = [
    ['FRAME', 'bc', 'Frame 40', 0, 0, 300, 20, { l: 'H' }, [fcT('bc1', 'Home', 0, 0, 40, 20), fcT('bcs1', '/', 44, 0, 6, 20), fcT('bc2', 'Docs', 54, 0, 40, 20), fcT('bcs2', '/', 98, 0, 6, 20), fcT('bc3', 'API', 108, 0, 30, 20)]],
    ['FRAME', 'ibs', 'Frame 41', 0, 0, 104, 32, { l: 'H' }, [ib('ib1', 0), ib('ib2', 36), ib('ib3', 72)]],
    ['FRAME', 'two', 'Frame 42', 0, 0, 80, 40, { l: 'H', r: 8, f: 'S' }, [nvIc('tw1', 12, 12, 16), nvIc('tw2', 40, 12, 16)]],
    ['FRAME', 'date', 'Frame 43', 0, 0, 300, 32, { l: 'H' }, [nvCell('d1', '1', 0), nvCell('d2', '2', 36), nvCell('d3', '3', 72), nvCell('d4', '4', 108), nvCell('d5', '5', 144)]],
    ['FRAME', 'odd', 'Frame 44', 0, 0, 120, 40, { l: 'H' }, [nvIc('o1', 0, 8, 16), nvIc('o2', 24, 0, 40)]],
    ['FRAME', 'mlist', 'menu-list', 0, 0, 400, 20, { l: 'H' }, [fcT('ml1', 'Home', 0, 0, 40, 20), fcT('ml2', 'About', 60, 0, 40, 20)]],
  ];
  const { after } = await lrAfter(nvPage(extra));
  assert.notEqual(after.get('bc'), 'Links'); // `/` 는 구분 아님(경로와 구별 못 함)
  assert.equal(after.get('ibs'), 'ButtonGroup'); // 아이콘 버튼 3개 — IconGroup이 양보
  assert.equal(after.get('two'), 'Icon'); // 채운 둥근 틀 + 아이콘 둘 — 단추로 보고 지금 판정 그대로(아이콘 프레임 크기라 Icon)
  assert.notEqual(after.get('date'), 'Pagination'); // 숫자 칸만(화살 · 줄임 · 힌트 없음)
  assert.notEqual(after.get('odd'), 'IconGroup'); // 크기 비 > 1.25
  assert.equal(after.get('mlist'), 'CardList'); // N11 — 가로 menu-list는 지금처럼(덮어쓰기 1)
  // 내비(이름 힌트 gnb) 안 링크 줄 · 페이지 수준 가로 링크 줄(isNavLike)은 지금처럼 Nav 쪽(NV-D2)
  const row = (id, y, p) => ['FRAME', id, 'Frame 7', 200, y, 300, 20, { l: 'H' }, [fcT(`${p}1`, 'Docs', 0, 0, 40, 20), fcT(`${p}s1`, '·', 44, 0, 4, 20), fcT(`${p}2`, 'Blog', 52, 0, 40, 20), fcT(`${p}s2`, '·', 96, 0, 4, 20), fcT(`${p}3`, 'About', 104, 0, 40, 20)]];
  const hdr = fcDec(['FRAME', 'root', 'Frame 0', 0, 0, 800, 600, { l: 'V' }, [['FRAME', 'hd', 'GNB', 0, 0, 800, 64, { l: 'H' }, [row('hl', 20, 'h')]], row('pl', 70, 'k'),
    ['FRAME', 'bd', 'Frame 8', 0, 100, 800, 500, { l: 'V' }, [fcT('bdt', 'Body', 0, 0, 100, 20)]]]]);
  const h = (await lrAfter(hdr)).after;
  assert.deepEqual([h.get('hd'), h.get('hl'), h.get('pl')], ['Nav', 'Item', 'Nav']);
});

test('B.85 — 맨 위 하나 · 이름 힌트만으로(Pager) · 힌트 menu는 한 열만', async () => {
  installFigma();
  const icons = fcDec(['FRAME', 'ir', 'Frame 1', 0, 0, 96, 24, { l: 'H' }, [nvIc('a1', 0, 0, 24), nvIc('a2', 36, 0, 24), nvIc('a3', 72, 0, 24)]]);
  icons.parent = { type: 'FRAME' };
  let r = await lrAfter(icons);
  assert.equal(r.after.get('ir'), 'IconGroup');
  assert.equal(r.after.get('a1'), 'Icon'); // 맨 위 IconGroup도 안을 정리
  const panel = fcDec(['FRAME', 'mp', 'Context menu', 0, 0, 200, 110, { l: 'V', r: 8, f: 'S', e: 1 }, [nvMenuItem('q1', 'Copy', 0), nvMenuItem('q2', 'Paste', 36), nvMenuItem('q3', 'Cut', 72)]]);
  panel.parent = { type: 'FRAME' };
  r = await lrAfter(panel);
  assert.equal(r.after.get('mp'), 'Menu');
  assert.deepEqual(['q1', 'q2', 'q3'].map((id) => r.after.get(id)), ['Item 1', 'Item 2', 'Item 3']);
  // 이름 힌트만으로(약한 판정) — 구조는 못 맞춰도 Pagination, 안쪽 부품 없음
  const extra = [['GROUP', 'pgr', 'Pager', 0, 0, 200, 40, [fcT('pgrA', 'Page', 0, 0, 40, 20), fcT('pgrB', 'of 5', 0, 20, 40, 20)]]];
  r = await lrAfter(nvPage(extra));
  assert.equal(r.after.get('pgr'), 'Pagination'); // 지금 힌트 규칙(①)대로 그 이름
  assert.equal(r.nodes.find((n) => n.id === 'pgr').role, 'pagination');
});

test('B.85 — 다시 정리해도 탐색 이름 그대로(멱등)', async () => {
  installFigma();
  const root = nvPage();
  const first = await lrAfter(root);
  const rename = (n) => { if (first.after.has(n.id)) n.name = first.after.get(n.id); (n.children ?? []).forEach(rename); };
  rename(root);
  const again = await lrAfter(root);
  assert.equal(again.after.size, 0, JSON.stringify([...again.after]));
});

test('B.85 — 이름 힌트: 탐색 낱말 · 짝 · menu는 nav · tab 꼬리 뒤(영어 2′ · 한글 ⓒ)', () => {
  const cases = {
    Pagination: 'pagination', Pager: 'pagination', 'paginator 2': 'pagination', '페이지네이션': 'pagination', '하단 페이징': 'pagination',
    links: 'links', 'footer-links': 'links', 'nav-links': 'links', 'Link list': 'links', 'link-row': 'links', link: null,
    IconGroup: 'icon-group', icons: 'icon-group', 'icon-set': 'icon-group', 'Social icon list': 'icon-group', icon: null,
    menu: 'menu', 'Dropdown menu': 'menu', SubMenu: 'menu', 'menu-panel': 'menu', 'menu-list': 'menu', contextmenu: 'menu', 'category-menu': 'menu',
    'gnb-menu': 'nav', 'nav menu': 'nav', 'tab-menu': 'tabs', menubar: 'nav', tabmenu: 'tabs', 'menu-item': null, 'menu-icon': null, 'menu-button': 'button',
    '메뉴': 'menu', '카테고리메뉴': 'menu', '하위메뉴': 'menu', 'GNB 메뉴': 'nav', '탭 메뉴': 'tabs', '상단내비메뉴': 'nav', 'GNB메뉴': 'nav', '탭메뉴': 'tabs',
  };
  for (const [name, want] of Object.entries(cases)) assert.equal(nameHintRole(name), want, name);
});

test('B.85 — legacy 전략은 구조 탐색 판정 없음', async () => {
  installFigma();
  const { changes } = await renameSelection([nvPage()], { apply: false });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  for (const id of ['pag', 'links', 'icons', 'r3']) assert.doesNotMatch(after.get(id) ?? '', /(Pagination|Links|IconGroup)$/i, id);
  assert.equal(after.has('pv') && /prev/i.test(after.get('pv')), false);
});

/* ---------- 탐색 역할 2 (IA v4 §4.4 "탐색 역할 2" LR-D38–LR-D44 · B.86) ---------- */
const svIc = (id, x, y, s = 16) => ['FRAME', id, `Frame ${id}`, x, y, s, s, {}, [fcV(`${id}v`, 2, 2, s - 4, s - 4)]];
const svSeg = (id, t, x, on) => ['FRAME', id, `Frame ${id}`, x, 2, 76, 28, on ? { r: 6, f: 'S' } : { r: 6 }, [fcT(`${id}t`, t, 20, 4, 36, 20)]];
const svStep = (id, n, x, on) => ['FRAME', id, `Frame ${id}`, x, 0, 32, 32, { r: 16, f: on ? 'S' : '', s: !on }, [fcT(`${id}t`, n, 12, 6, 8, 20)]];
const svStepL = (id, n, lab, x) => ['FRAME', id, `Frame ${id}`, x, 0, 80, 56, { l: 'V' }, [svStep(`${id}c`, n, 24, n === '1'), fcT(`${id}l`, lab, 0, 36, 80, 20)]];
const svLine = (id, x) => ['RECTANGLE', id, 'Line', x, 15, 40, 2, { f: 'S' }];
const svItem = (id, t, y) => ['FRAME', id, `Frame ${id}`, 0, y, 240, 36, { l: 'H' }, [svIc(`${id}i`, 16, 10), fcT(`${id}t`, t, 40, 8, 100, 20)]];
/** 정밀 시안(B.86)의 픽스처 — 헤더 · 사이드바 · 본문(세그먼트 · 스테퍼 넷). */
function svPage({ side = null, main = [] } = {}) {
  const sideKids = side ?? [
    ['FRAME', 'logo', 'Frame logo', 0, 0, 240, 64, { l: 'H' }, [svIc('lg', 16, 20, 24), fcT('lgt', 'Acme', 48, 20, 80, 24)]],
    ['FRAME', 'nv', 'Frame nv', 0, 64, 240, 144, { l: 'V' }, [['FRAME', 's1', 'Frame s1', 8, 0, 224, 36, { l: 'H', r: 6, f: 'S' }, [svIc('s1i', 8, 10), fcT('s1t', 'Home', 32, 8, 100, 20)]], svItem('s2', 'Docs', 36), svItem('s3', 'API', 72), svItem('s4', 'Settings', 108)]],
    ['FRAME', 'usr', 'Frame usr', 0, 772, 240, 64, { l: 'H' }, [['ELLIPSE', 'av', 'Ellipse', 16, 16, 32, 32, { f: 'S' }], fcT('un', 'Kim', 56, 12, 80, 20), fcT('um', 'kim@acme.io', 56, 32, 120, 16)]],
  ];
  return fcDec(['FRAME', 'root', 'Frame 0', 0, 0, 1440, 900, { l: 'V' }, [
    ['FRAME', 'hd', 'Frame 1', 0, 0, 1440, 64, { l: 'H' }, [
      ['FRAME', 'hlg', 'Frame hlg', 16, 16, 120, 32, { l: 'H' }, [svIc('hlgi', 0, 4, 24), fcT('hlgt', 'Acme', 32, 4, 80, 24)]],
      ['FRAME', 'hnv', 'Frame hnv', 400, 20, 400, 24, { l: 'H' }, [fcT('ha', 'Home', 0, 0, 60, 24), fcT('hb', 'Docs', 80, 0, 60, 24), fcT('hc', 'Blog', 160, 0, 60, 24)]]]],
    ['FRAME', 'bd', 'Frame 2', 0, 64, 1440, 836, { l: 'H' }, [
      ['FRAME', 'side', 'Frame 3', 0, 0, 240, 836, { l: 'V', f: 'S' }, sideKids],
      ['FRAME', 'main', 'Frame 4', 240, 0, 1200, 836, { l: 'V' }, [
        ['FRAME', 'seg', 'Frame seg', 0, 0, 240, 32, { l: 'H', r: 8, f: 'S' }, [svSeg('g1', 'Day', 2, true), svSeg('g2', 'Week', 82, false), svSeg('g3', 'Month', 162, false)]],
        ['FRAME', 'stp', 'Frame stp', 0, 100, 400, 32, {}, [svStep('t1', '1', 0, true), svLine('k1', 36), svStep('t2', '2', 80, false), svLine('k2', 116), svStep('t3', '3', 160, false)]],
        ['FRAME', 'stp2', 'Frame stp2', 0, 160, 400, 56, {}, [svStepL('u1', '1', 'Cart', 0), svLine('j1', 84), svStepL('u2', '2', 'Ship', 128), svLine('j2', 212), svStepL('u3', '3', 'Pay', 256)]],
        ['FRAME', 'stp3', 'Steps', 0, 240, 400, 32, { l: 'H' }, [svStep('w1', '1', 0, true), svStep('w2', '2', 40, false), svStep('w3', '3', 80, false)]],
        ['FRAME', 'stp4', 'Frame stp4', 0, 300, 400, 32, { l: 'H' }, [svStep('x1', '1', 0, true), svStep('x2', '2', 40, false), svStep('x3', '3', 80, false)]],
        ...main,
      ]]]]]]);
}

test('B.86 — 탐색 역할 2 이름(정밀 시안): SegmentedControl › Segment · Stepper › Step · Connector · Sidebar › Logo · Nav › Item · Profile › Avatar · 헤더 Logo', async () => {
  installFigma();
  const { after, nodes } = await lrAfter(svPage());
  const want = {
    hlg: 'Logo', hd: 'Header', hnv: 'Nav', side: 'Sidebar',
    logo: 'Logo', lg: 'Icon', nv: 'Nav', s1: 'Item 1', s2: 'Item 2', s3: 'Item 3', s4: 'Item 4', s1i: 'Icon', usr: 'Profile', av: 'Avatar',
    seg: 'SegmentedControl', g1: 'Segment 1', g2: 'Segment 2', g3: 'Segment 3',
    stp: 'Stepper', t1: 'Step 1', k1: 'Connector', t2: 'Step 2', k2: 'Connector', t3: 'Step 3',
    stp2: 'Stepper', u1: 'Step 1', j1: 'Connector', u2: 'Step 2', j2: 'Connector', u3: 'Step 3', u1c: 'Group',
    stp3: 'Stepper', w1: 'Step 1', w2: 'Step 2', w3: 'Step 3',
    // 그대로(보수적 판정): 이름 없는 숫자 원 줄(잇개 · 단계 이름 · 힌트 없음)
    stp4: 'CardList', x1: 'Item 1',
  };
  for (const [id, name] of Object.entries(want)) assert.equal(after.get(id), name, id);
  const role = (id) => nodes.find((n) => n.id === id).role;
  assert.deepEqual(['seg', 'g1', 'stp', 't1', 'k1', 'logo', 'hlg', 'nv', 's1', 'usr', 'av'].map(role),
    ['segmented-control', 'segment', 'stepper', 'step', 'connector', 'logo', 'logo', 'nav', 'item', 'profile', 'avatar']);
  for (const id of ['g1t', 't1t', 'u1l', 's1t', 'un', 'lgt']) assert.equal(after.has(id), false, id); // 글자 그대로
});

test('B.86 — 오판 막기: 칸 6개 · 사람이 지은 Tabs · 트랙 없음 · 숫자 순서 틀림 · 잇개 끝 · 사이드바 맨 위 햄버거 · 헤더 안 아님', async () => {
  installFigma();
  const six = ['FRAME', 'six', 'Frame six', 0, 400, 480, 32, { l: 'H', r: 8, f: 'S' }, ['a', 'b', 'c', 'd', 'e', 'f'].map((c, i) => svSeg(`six${c}`, 'Tab', 2 + i * 80, i === 0))];
  const named = ['FRAME', 'tn', 'Tabs', 0, 440, 240, 32, { l: 'H', r: 8, f: 'S' }, [svSeg('tn1', 'Day', 2, true), svSeg('tn2', 'Week', 82, false), svSeg('tn3', 'Month', 162, false)]];
  const flat = ['FRAME', 'nt', 'Frame nt', 0, 480, 240, 32, { l: 'H', s: 1 }, [svSeg('nt1', 'Day', 2, true), svSeg('nt2', 'Week', 82, false), svSeg('nt3', 'Month', 162, false)]]; // 선은 있으나 모서리 없음 — 트랙 아님
  const order = ['FRAME', 'od', 'Frame od', 0, 520, 400, 32, {}, [svStep('od1', '1', 0, true), svLine('odk1', 36), svStep('od3', '3', 80, false), svLine('odk2', 116), svStep('od2', '2', 160, false)]];
  const edge = ['FRAME', 'eg', 'Frame eg', 0, 560, 400, 32, {}, [svLine('egk0', 0), svStep('eg1', '1', 44, true), svLine('egk1', 80), svStep('eg2', '2', 124, false)]];
  const side = [
    svIc('ham', 16, 16, 16),
    ['FRAME', 'nv', 'Frame nv', 0, 64, 240, 144, { l: 'V' }, [svItem('s1', 'Home', 0), svItem('s2', 'Docs', 36), svItem('s3', 'API', 72)]],
  ];
  const { after, nodes } = await lrAfter(svPage({ side, main: [six, named, flat, order, edge] }));
  const role = (id) => nodes.find((n) => n.id === id).role;
  assert.equal(role('six'), 'tabs'); // 칸 6개 이상
  assert.equal(after.get('tn'), undefined); // 사람이 지은 `Tabs`(힌트 tabs) — 구조 낱말 이름 지킴, 역할도 tabs
  assert.equal(role('tn'), 'tabs');
  assert.notEqual(role('nt'), 'segmented-control'); // 트랙 없음
  assert.notEqual(role('od'), 'stepper'); // k번째 숫자가 k가 아님
  assert.notEqual(role('eg'), 'stepper'); // 잇개가 맨 앞
  assert.notEqual(after.get('ham'), 'Logo'); // 마크만이면 28 이상
  assert.equal(after.get('nv'), 'Nav');
  assert.equal(after.get('hnv'), 'Nav'); // 헤더 Nav는 지금 그대로(구조 사이드바 아님 — 글자는 Item이 되지 않음)
  for (const id of ['ha', 'hb']) assert.equal(after.has(id), false, id);
});

test('B.86 — 글자만 SegmentedControl: 직속 글자도 Segment N · 선택 배경 Background · 텍스트 스타일 label', async () => {
  installFigma();
  const pd = new Map();
  const withPd = (n) => {
    n.getPluginData = (k) => pd.get(n.id)?.[k] ?? '';
    n.setPluginData = (k, v) => pd.set(n.id, { ...(pd.get(n.id) ?? {}), [k]: v });
    for (const c of n.children ?? []) withPd(c);
    return n;
  };
  const fs = fcDec(['FRAME', 'fs', 'Frame fs', 0, 0, 240, 32, { r: 8, f: 'S' }, [
    ['RECTANGLE', 'fsb', 'Rectangle', 2, 2, 76, 28, { r: 6, f: 'S' }], fcT('fs1', 'Day', 22, 6, 36, 20), fcT('fs2', 'Week', 102, 6, 36, 20), fcT('fs3', 'Month', 182, 6, 36, 20)]]);
  const root = withPd(tbWrap(fs));
  await tbRun(root, true);
  assert.deepEqual(fs.children.map((k) => k.name), ['Background', 'Segment 1', 'Segment 2', 'Segment 3']);
  assert.equal(pd.get('fs').dsRole, 'segmented-control');
  assert.equal(pd.get('fs1').dsRole, 'segment');
  const t = { ...fs.children[1], fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'PIXELS', value: 18 }, letterSpacing: { unit: 'PIXELS', value: 0 }, textStyleId: '', parent: null };
  const { samples } = await scanTextStyles([t]);
  assert.equal(samples[0].uiRole, true); // 글자 자신의 역할 segment도 label(LR-D38)
});

test('B.86 — 다시 정리: 멱등 · 지금 이름(CardList · 플러그인이 지은 Tabs)에서도 새 판정', async () => {
  installFigma();
  const root = svPage();
  const first = await lrAfter(root);
  const rename = (n) => { if (first.after.has(n.id)) n.name = first.after.get(n.id); (n.children ?? []).forEach(rename); };
  rename(root);
  const again = await lrAfter(root);
  assert.equal(again.after.size, 0, JSON.stringify([...again.after]));
  // 지금 결과 이름에서 — 사이드바 메뉴 `CardList`(덮어쓰기 1 건너뜀 — N3), 플러그인이 지은 `Tabs`(dsRole tabs) 세그먼트
  installFigma();
  const old = svPage();
  const find = (n, id) => n.id === id ? n : (n.children ?? []).map((c) => find(c, id)).find(Boolean);
  find(old, 'nv').name = 'CardList';
  const seg = find(old, 'seg');
  seg.name = 'Tabs';
  seg.getPluginData = (k) => (k === 'dsRole' ? 'tabs' : '');
  const r = await lrAfter(old);
  assert.equal(r.after.get('nv'), 'Nav');
  assert.equal(r.after.has('seg'), false); // 이름 전체가 구조 낱말 `tabs`라 보이는 이름은 지킴(LR-D7) — 역할은 segmented-control
  assert.equal(r.nodes.find((n) => n.id === 'seg').role, 'segmented-control');
  assert.equal(r.after.get('g1'), 'Segment 1');
});

test('B.86 — 맨 위 하나: Stepper · SegmentedControl · 이름 힌트만으로(Steps 약한 판정)', async () => {
  installFigma();
  const st = fcDec(['FRAME', 'st', 'Frame 1', 0, 0, 400, 32, {}, [svStep('a1', '1', 0, true), svLine('ak1', 36), svStep('a2', '2', 80, false)]]);
  st.parent = { type: 'FRAME' };
  let r = await lrAfter(st);
  assert.equal(r.after.get('st'), 'Stepper');
  assert.deepEqual(['a1', 'ak1', 'a2'].map((id) => r.after.get(id)), ['Step 1', 'Connector', 'Step 2']);
  installFigma();
  const sg = fcDec(['FRAME', 'sg', 'Frame 2', 0, 0, 160, 32, { l: 'H', r: 8, f: 'S' }, [svSeg('b1', 'On', 2, true), svSeg('b2', 'Off', 82, false)]]);
  sg.parent = { type: 'FRAME' };
  r = await lrAfter(sg);
  assert.equal(r.after.get('sg'), 'SegmentedControl');
  assert.deepEqual(['b1', 'b2'].map((id) => r.after.get(id)), ['Segment 1', 'Segment 2']);
  installFigma();
  const extra = [['GROUP', 'ps', 'Progress steps', 0, 600, 200, 40, [fcT('psA', 'Step 1 of 3', 0, 0, 80, 20), fcT('psB', 'Shipping', 0, 20, 80, 20)]]];
  r = await lrAfter(svPage({ main: extra }));
  assert.equal(r.after.get('ps'), 'Stepper'); // 이름 힌트만으로 — 안쪽 부품 없음
  assert.equal(r.after.has('psA'), false);
});

test('B.86 — 이름 힌트: segmented · stepper 낱말 · 짝 · 한글(segment · step 단독은 아님)', () => {
  const cases = {
    Segmented: 'segmented-control', SegmentedControl: 'segmented-control', 'segmented-button': 'segmented-control', 'Segmented picker': 'segmented-control',
    'segment-control': 'segmented-control', 'Segment group': 'segmented-control', '세그먼트': 'segmented-control', '기간 세그먼트': 'segmented-control', segment: null,
    Stepper: 'stepper', Steps: 'stepper', 'progress-steps': 'stepper', StepIndicator: 'stepper', 'step-indicator': 'stepper', 'step-list': 'stepper', 'step bar': 'stepper',
    '스테퍼': 'stepper', step: null, 'step-1': null,
  };
  for (const [name, want] of Object.entries(cases)) assert.equal(nameHintRole(name), want, name);
});

test('B.86 — legacy 전략은 구조 판정 없음 · 역할 되읽기 SegmentedControl → segmented-control', async () => {
  installFigma();
  const { changes } = await renameSelection([svPage()], { apply: false });
  const after = new Map(changes.map((c) => [c.id, c.after]));
  for (const id of ['seg', 'stp', 'stp2', 'nv', 'usr']) assert.doesNotMatch(after.get(id) ?? '', /(SegmentedControl|Stepper|^Profile)$/i, id);
  const store = {};
  const node = { getPluginData: (k) => store[k] ?? '', setPluginData: (k, v) => { store[k] = v; } };
  assert.equal(writeRoleFromName(node, 'SegmentedControl'), true);
  assert.equal(store.dsRole, 'segmented-control');
});

/* ---------- B.86 실기 1차 보강 — GROUP Sidebar(LR-D45–LR-D48) ---------- */
/** 자유 배치 페이지 안 GROUP 사이드바 — GROUP 자식 좌표는 부모(페이지) 기준. */
function svGroupPage(sideName = 'Sidebar', { rootLayout, nested = false } = {}) {
  const gIt = (id, t, y) => ['GROUP', id, 'Item', 16, y, 200, 36, [['FRAME', `${id}i`, `Frame ${id}i`, 16, y + 10, 16, 16, {}, [fcV(`${id}iv`, 18, y + 12, 12, 12)]], fcT(`${id}t`, t, 40, y + 8, 100, 20)]];
  const side = ['GROUP', 'side', sideName, 0, 0, 240, 900, [
    ['RECTANGLE', 'sbg', 'Rectangle', 0, 0, 240, 900, { f: 'S' }],
    ['GROUP', 'logo', 'Logo', 16, 20, 120, 24, [['FRAME', 'lg', 'Frame lg', 16, 20, 24, 24, {}, [fcV('lgv', 18, 22, 20, 20)]], fcT('lgt', 'Acme', 48, 20, 80, 24)]],
    ['GROUP', 'menu', 'Menu', 16, 80, 200, 144, [gIt('m1', 'Home', 80), gIt('m2', 'Docs', 116), gIt('m3', 'API', 152), gIt('m4', 'Settings', 188)]],
    ['GROUP', 'usr', 'User', 16, 820, 200, 48, [['ELLIPSE', 'av', 'Ellipse', 16, 828, 32, 32, { f: 'S' }], fcT('un', 'Kim', 56, 828, 80, 20), fcT('um', 'kim@acme.io', 56, 848, 120, 16)]],
  ]];
  const main = ['FRAME', 'main', 'Frame 2', 240, 0, 1200, 900, { l: 'V' }, [fcT('mt', 'Body', 0, 0, 200, 20)]];
  const kids = nested ? [['FRAME', 'wrap', 'Frame 9', 0, 0, 1440, 900, {}, [side, main]]] : [side, main];
  const root = fcDec(['FRAME', 'root', 'Frame 0', 0, 0, 1440, 900, rootLayout ? { l: rootLayout, f: 'S' } : { f: 'S' }, kids]);
  root.parent = { type: 'PAGE' };
  return root;
}
const svSideWant = { logo: 'Logo', lg: 'Icon', menu: 'Nav', m1: 'Item 1', m2: 'Item 2', m3: 'Item 3', m4: 'Item 4', usr: 'Profile', av: 'Avatar', sbg: 'Background' };

test('B.86 실기 1차 — GROUP Sidebar(자유 배치 · 배경 사각형): Logo · Nav › Item · Profile › Avatar, aside(LR-D45–LR-D48)', async () => {
  for (const [nm, opt] of [['Sidebar', {}], ['Group 3', {}], ['Sidebar', { rootLayout: 'H' }]]) {
    installFigma();
    const { after, nodes } = await lrAfter(svGroupPage(nm, opt));
    const label = `${nm} ${opt.rootLayout ?? 'free'}`;
    for (const [id, name] of Object.entries(svSideWant)) assert.equal(after.get(id) ?? (id === 'logo' ? 'Logo' : undefined), name, `${label} ${id}`); // `Logo`는 이름 그대로라 바뀜 없음
    assert.equal(nodes.find((n) => n.id === 'side').role, 'aside', label); // LR-D46(자유 배치) · 가로 오토레이아웃은 지금 regionRole
    assert.equal(nodes.find((n) => n.id === 'menu').role, 'nav', label); // LR-D47 — 사이드바에서는 Menu 힌트보다 Nav 먼저
    assert.equal(nodes.find((n) => n.id === 'logo').role, 'logo', label);
  }
  assert.equal((await lrAfter(svGroupPage('Group 3'))).after.get('side'), 'Sidebar');
});

test('B.86 실기 1차 — 지킨 이름 Sidebar는 깊이 1이 아니어도 사이드바 맥락(LR-D45) · 사이드바 밖 Menu는 그대로', async () => {
  installFigma();
  const { after, nodes } = await lrAfter(svGroupPage('Sidebar', { nested: true }));
  assert.notEqual(nodes.find((n) => n.id === 'side').role, 'aside'); // 깊이 2 — LR-D46 아님
  assert.equal(after.has('side'), false); // 이름 지킴(LR-D7)
  for (const [id, name] of Object.entries({ menu: 'Nav', m1: 'Item 1', usr: 'Profile', av: 'Avatar' })) assert.equal(after.get(id), name, id);
  assert.equal(nodes.find((n) => n.id === 'logo').role, 'logo');
  installFigma();
  const r = await lrAfter(nvPage()); // B.85 — 사이드바 밖 `Dropdown menu`는 그대로 Menu
  assert.equal(r.after.get('menu'), 'Menu');
});

test('B.86 실기 2차 — 감싼 메뉴 항목(Menu › Item N › Item Parent › 아이콘 + 글자)도 Nav › Item N(LR-D49)', async () => {
  installFigma();
  const nIt = (id, n, t, y, chev) => ['GROUP', id, `Item ${n}`, 16, y, 200, 36, [
    ['GROUP', `${id}p`, 'Item Parent', 16, y, 200, 36, [['FRAME', `${id}i`, `Frame ${id}i`, 24, y + 10, 16, 16, {}, [fcV(`${id}iv`, 26, y + 12, 12, 12)]], fcT(`${id}t`, t, 48, y + 8, 100, 20),
      ...(chev ? [['FRAME', `${id}c`, `Frame ${id}c`, 192, y + 10, 16, 16, {}, [fcV(`${id}cv`, 194, y + 12, 12, 12)]]] : [])]]]];
  const root = fcDec(['FRAME', 'root', 'Frame 0', 0, 0, 1440, 900, { f: 'S' }, [
    ['GROUP', 'side', 'Sidebar', 0, 0, 240, 900, [
      ['RECTANGLE', 'sbg', 'Rectangle', 0, 0, 240, 900, { f: 'S' }],
      ['GROUP', 'menu', 'Menu', 16, 80, 200, 144, [nIt('m1', 1, 'Home', 80), nIt('m2', 2, 'Docs', 116), nIt('m3', 3, 'API', 152, true), nIt('m4', 4, 'Settings', 188)]],
    ]],
    ['FRAME', 'main', 'Frame 2', 240, 0, 1200, 900, { l: 'V' }, [fcT('mt', 'Body', 0, 0, 200, 20)]],
  ]]);
  root.parent = { type: 'PAGE' };
  const { after, nodes } = await lrAfter(root);
  const role = (id) => nodes.find((n) => n.id === id).role;
  assert.equal(after.get('menu'), 'Nav'); // 지금 Menu(B.85 — 감싼 항목이 메뉴 항목 단위가 아니었음)
  assert.equal(role('menu'), 'nav');
  assert.deepEqual(['m1', 'm2', 'm3', 'm4'].map(role), ['item', 'item', 'item', 'item']); // 이름은 이미 Item N이라 바뀜 없음
  assert.equal(after.get('m1p'), 'Group'); // 감싸개 안은 지금 판정(구조 이름)
});

test('B.86 실기 3차 — Demo 15 사이드바(펼친 메뉴 항목 · 세로 프로필 카드 · 사진 Avatar)는 Nav · Profile › Avatar(LR-D50–52)', async () => {
  installFigma();
  const arr = (id, x, y) => ['INSTANCE', id, 'arr/arr001', x, y, 16, 16, {}, [fcV(`${id}a`, 1, 7, 8, 1), fcV(`${id}b`, 10, 3, 5, 11)]];
  const top = (id, n, t, y, w) => ['GROUP', id, `Item ${n}`, 30, y, w, 22, [fcT(`${id}t`, t, 54, y, w - 24, 22), arr(`${id}i`, 30, y + 3)]];
  const sub = (id, n, t, y, w) => ['GROUP', id, `Item ${n}`, 55, y, w, 22, [fcT(`${id}t`, t, 67, y, w - 12, 22), ['RECTANGLE', `${id}d`, 'Rectangle 367', 55, y + 10, 4, 4, { f: 'S', r: 10 }]]];
  const root = fcDec(['FRAME', 'root', 'Demo 15', 0, 0, 1600, 1300, { f: 'S' }, [
    ['GROUP', 'content', 'Content', 359, 44, 1181, 1480, [['FRAME', 'c1', 'Frame 1', 359, 44, 1181, 600, { f: 'S' }, [fcT('ct', 'Body', 0, 0, 200, 20)]], ['FRAME', 'c2', 'Frame 2', 359, 700, 1181, 824, { f: 'S' }, [fcT('ct2', 'Body', 0, 0, 200, 20)]]]],
    ['FRAME', 'side', 'Sidebar', 0, 0, 300, 1300, { f: 'S' }, [
      ['GROUP', 'foot', 'Footer', 27, 1248, 245, 24, [['INSTANCE', 'fc', 'cod/cod001', 248, 1248, 24, 24, {}, [fcV('fc1', 2, 2, 20, 20)]], ['FRAME', 'fa', 'arr/arr011', 51, 1248, 24, 24, {}, [fcV('fa1', 8, 3, 13, 18)]], fcT('flo', 'Log Out', 56, 1250, 51, 20)]],
      ['GROUP', 'menu', 'Menu', 30, 389, 180, 422, [
        top('i6', 6, 'Docs & Components', 789, 180), top('i5', 5, 'Changelog', 739, 109), top('i4', 4, 'Layout & Builder', 689, 146), top('i3', 3, 'Applications', 639, 119), top('i2', 2, 'Crafted Pages', 589, 132),
        ['GROUP', 'i1', 'Item 1', 30, 389, 131, 172, [sub('s5', 5, 'Landing Page', 539, 102), sub('s4', 4, 'Only Header', 509, 93), sub('s3', 3, 'White Sidebar', 479, 105), sub('s2', 2, 'No Subheader', 449, 106), sub('s1', 1, 'Default', 419, 60),
          ['GROUP', 'ip', 'Item Parent', 30, 389, 110, 22, [fcT('ipt', 'Dashboard', 54, 389, 86, 22), arr('ipi', 30, 392)]]]]]],
      ['GROUP', 'usr', 'User', 100, 139, 100, 134, [fcT('ur', 'Python Dev', 116, 255, 68, 18), fcT('un', 'Paul Melone', 100, 231, 100, 24),
        ['FRAME', 'av', 'Avatar', 110, 139, 80, 80, { r: 12 }, [['RECTANGLE', 'avi', '300-2 3', 0, 0, 80, 80, { f: 'I' }]]]]],
      ['FRAME', 'logo', 'Logo', 78, 55, 144, 30, {}, [fcV('l1', 50, 7, 94, 16), fcV('l2', 23, 0, 18, 30), fcV('l5', 1, 0, 18, 30)]],
    ]],
  ]]);
  root.parent = { type: 'PAGE' };
  const { after, nodes } = await lrAfter(root);
  const role = (id) => nodes.find((n) => n.id === id).role;
  assert.equal(after.get('menu'), 'Nav'); // 지금 Menu(펼친 Item 1이 메뉴 항목 단위가 아니었음 — LR-D50)
  assert.deepEqual(['i1', 'i2', 'i6'].map(role), ['item', 'item', 'item']);
  assert.equal(after.get('ip'), 'Group'); // 펼친 항목 안 머리 줄은 지금 판정
  assert.equal(after.get('usr'), 'Profile'); // 지금 Group(세로 카드 · 사진 80 — LR-D51)
  assert.equal(after.has('av'), false); // 이름 Avatar 그대로(지금 Logo — LR-D52)
  assert.equal(role('av'), 'avatar');
  assert.equal(role('logo'), 'logo');
});

/* ---------- 레이어 패널 순서 · 헤더 가로 메뉴 (IA v4 §4.4 LR-D53–LR-D55 · B.87) ---------- */
/** Demo 13 헤더 메뉴 항목 — GROUP [Highlighted 칸 배경(활성만 보임) · 글자 · 꺾쇠 벡터]. */
const hdItem = (id, t, x, w, on) => {
  const n = ['GROUP', id, t, x, on ? 0 : 23, w, on ? 65 : 18, [['RECTANGLE', `${id}h`, 'Highlighted', on ? x : x - 26, 0, on ? w : w + 51, 65, { f: 'S' }], fcT(`${id}t`, t, x + (on ? 25 : 0), 23, t.length * 6.5, 18), fcV(`${id}v`, x + w - (on ? 24 : 9), 34, 8.8, 5, 'Path')]];
  return n;
};
const hdHide = (n, ids) => { if (ids.includes(n.id)) n.visible = false; (n.children ?? []).forEach((k) => hdHide(k, ids)); return n; };
/** 페이지(1500) › GROUP Header(1252 × 65)[배경 · row] — 헤더 맥락(LR-D55) 픽스처. */
const hdPage = (row, hw = 1252) => {
  const root = fcDec(['FRAME', 'root', 'Demo', 0, 0, 1500, 1500, { f: 'S' }, [
    ['GROUP', 'body', 'Widgets', 281, 125, 1189, 1300, [['FRAME', 'w1', 'Frame 1', 281, 125, 1189, 600, { f: 'S' }, [fcT('w1t', 'Body', 0, 0, 200, 20)]]]],
    ['GROUP', 'hdr', 'Header', 249, 0, hw, 65, [['RECTANGLE', 'hbg', 'Background', 249, 0, hw, 65, { f: 'S' }], row]],
  ]]);
  root.parent = { type: 'PAGE' };
  return root;
};

test('B.87 — Demo 13 헤더 가로 메뉴는 Nav › Item N, 트리 줄은 레이어 패널 순서(LR-D53–LR-D55)', async () => {
  installFigma();
  const icon = (id, nm, x) => ['GROUP', id, nm, x, 26, 19, 19, [['RECTANGLE', `${id}h`, 'Highlighted', x - 3, 0, 65.1, 65, { f: 'S' }], ['FRAME', `${id}f`, 'glyph', x, 26, 19, 19, {}, [['GROUP', `${id}g`, 'Group', 0, 0, 19, 19, [fcV(`${id}v`, 0, 0, 19, 19)]]]]]];
  const root = fcDec(['FRAME', 'root', 'Demo 13', 0, 0, 1500, 1500, { f: 'S' }, [
    ['GROUP', 'wid', 'Widgets', 281, 125, 1189, 1634, [['FRAME', 'w1', 'Frame 1', 281, 125, 1189, 600, { f: 'S' }, [fcT('w1t', 'Body', 0, 0, 200, 20)]], ['FRAME', 'w2', 'Frame 2', 281, 760, 1189, 999, { f: 'S' }, [fcT('w2t', 'Body', 0, 0, 200, 20)]]]],
    ['GROUP', 'hdr', 'Header', 249, 0, 1252, 65, [
      ['RECTANGLE', 'hbg', 'Background', 249, 0, 1252, 65, { f: 'S' }],
      ['GROUP', 'right', 'Right', 1036.6, 0, 433.3, 65, [icon('cart', 'Shopping cart', 1204.8), icon('set', 'Settings', 1148.7), icon('noti', 'Notifications', 1092.7), icon('srch', 'Search', 1036.6),
        ['GROUP', 'cube', 'Cube', 1237.8, 0, 65.1, 65, [['RECTANGLE', 'cubeh', 'Highlighted', 1237.8, 0, 65.1, 65, { f: 'S' }], ['FRAME', 'cubef', 'glyph', 1260.8, 26, 19, 19, {}, [fcV('cubev', 0, 0, 19, 19)]]]],
        fcT('hi', 'Hi, Sean', 1373, 26, 59, 20), ['ELLIPSE', 'av', 'Ellipse', 1435.9, 19, 34, 34, { f: 'I' }]]],
      ['GROUP', 'menu', 'Menu', 249, 0, 320.3, 65, [hdItem('pg', 'Pages', 249, 112.1, true), hdItem('ft', 'Features', 387.1, 78.1, false), hdItem('ap', 'Apps', 513.2, 56, false)]],
    ]],
  ]]);
  hdHide(root, ['fth', 'aph', 'carth', 'seth', 'notih', 'srchh']);
  root.parent = { type: 'PAGE' };
  const { after, nodes } = await lrAfter(root);
  const role = (id) => nodes.find((n) => n.id === id).role;
  assert.equal(after.get('menu'), 'Nav'); // 지금 List(GROUP 헤더가 맥락을 넘기지 못함 — LR-D55)
  assert.equal(role('menu'), 'nav');
  assert.deepEqual(['pg', 'ft', 'ap'].map((id) => after.get(id)), ['Item 1', 'Item 2', 'Item 3']); // 번호는 시각 순서(LO-D2)
  assert.deepEqual(['pg', 'ft', 'ap'].map(role), ['item', 'item', 'item']);
  assert.equal(after.get('pgh'), 'Background');
  assert.equal(after.get('pgv'), 'Icon');
  assert.equal(after.get('right'), 'Group'); // 아이콘 칸 · 글자 · 원이 섞임
  assert.equal(after.get('srch'), 'Icon'); // A4 logo를 LR-D18이 덮음
  const kids = (pid) => nodes.filter((n) => n.parentId === pid).map((n) => n.id);
  assert.deepEqual(kids('root'), ['hdr', 'wid']); // 패널 순서(배열 역순 — LR-D53)
  assert.deepEqual(kids('hdr'), ['menu', 'right', 'hbg']);
  assert.deepEqual(kids('menu'), ['ap', 'ft', 'pg']); // 패널처럼 Item 3이 맨 위
  assert.deepEqual(kids('pg'), ['pgv', 'pgt', 'pgh']);
  for (let i = 1; i < nodes.length; i++) { // 깊이 우선 모양 — 부모 줄이 자식 줄 앞
    const pi = nodes.findIndex((n) => n.id === nodes[i].parentId);
    if (nodes[i].depth > 0) assert.ok(pi >= 0 && pi < i);
  }
  // 멱등 — 적용한 이름으로 다시 정리하면 바꿀 것이 없다
  const map = new Map(nodes.map((n) => [n.id, n.after]));
  const ren = (n) => { if (map.get(n.id)) n.name = map.get(n.id); (n.children ?? []).forEach(ren); };
  ren(root);
  const again = await lrAfter(root);
  assert.deepEqual([...again.after.keys()].filter((id) => ['menu', 'pg', 'ft', 'ap'].includes(id)), []);
});

test('B.87 — 트리 줄 순서는 패널 순서, 번호는 시각 순서(자유 배치 · 맨 위 여럿 — LR-D53 · LO-D2)', async () => {
  installFigma();
  const grid = {
    type: 'FRAME', id: 'grid', name: 'Frame', x: 0, y: 0, width: 700, height: 400,
    children: [lrCard('left', 10, 0), lrCard('low', 200, 0), lrCard('right', 0, 340)],
  };
  const { after, nodes } = await lrAfter(grid);
  assert.deepEqual(['left', 'right', 'low'].map((id) => after.get(id)), ['Card 1', 'Card 2', 'Card 3']); // 시각 순서 번호 그대로
  assert.deepEqual(nodes.filter((n) => n.parentId === 'grid').map((n) => n.id), ['right', 'low', 'left']); // 배열 역순
  // 맨 위 여럿 — 같은 페이지면 패널 위(배열 뒤)가 앞, 부모 없는 선택은 맨 뒤
  const a = lrCard('a', 0), b = lrCard('b', 200), c = lrCard('c', 400);
  const page = { type: 'PAGE', children: [a, b] };
  a.parent = page; b.parent = page;
  const { nodes: ns } = await renameSelectionCore([c, a, b], { apply: false, maxDepth: 8 });
  assert.deepEqual(ns.filter((n) => n.depth === 0).map((n) => n.id), ['b', 'a', 'c']);
});

test('B.87 — 노드 객체가 읽을 때마다 새로 나와도 줄 순서는 패널 순서(id로 찾음 — 실기 1차)', async () => {
  installFigma();
  // 자식 배열의 칸을 읽을 때마다 새 래퍼를 돌려주는 부모 — 객체 동일성(indexOf)으로는 번호를 못 찾는다.
  const wrap = (n) => new Proxy(n, {});
  const grid = { type: 'FRAME', id: 'grid', name: 'Frame', x: 0, y: 0, width: 700, height: 400 };
  const kids = [lrCard('left', 10, 0), lrCard('low', 200, 0), lrCard('right', 0, 340)];
  Object.defineProperty(grid, 'children', { get: () => new Proxy(kids, { get: (a, k) => (typeof k === 'string' && /^\d+$/.test(k) ? wrap(a[k]) : Reflect.get(a, k)) }) });
  const { after, nodes } = await lrAfter(grid);
  assert.deepEqual(['left', 'right', 'low'].map((id) => after.get(id)), ['Card 1', 'Card 2', 'Card 3']);
  assert.deepEqual(nodes.filter((n) => n.parentId === 'grid').map((n) => n.id), ['right', 'low', 'left']);
});

/* ---------- 오토레이아웃 패널 순서 (IA v4 §4.4 B.97 PO-D1 · PO-D2) ---------- */
test('B.97 — 오토레이아웃(세로 · 가로 · 격자) 부모 아래 트리 줄은 배열 순서, 자유 배치는 역순 그대로(PO-D1 · PO-D2)', async () => {
  installFigma();
  const kidsOf = (nodes, pid) => nodes.filter((n) => n.parentId === pid).map((n) => n.id);
  for (const layoutMode of ['VERTICAL', 'HORIZONTAL']) {
    const v = layoutMode === 'VERTICAL';
    const al = { type: 'FRAME', id: 'al', name: 'Frame', x: 0, y: 0, width: 1000, height: 500, layoutMode,
      children: [lrCard('a', v ? 0 : 0, 0), lrCard('b', v ? 140 : 0, v ? 0 : 320), lrCard('c', v ? 280 : 0, v ? 0 : 640)] };
    const { nodes } = await lrAfter(al);
    assert.deepEqual(kidsOf(nodes, 'al'), ['a', 'b', 'c'], layoutMode); // 패널과 같이 0번이 위
  }
  // 격자 — 트리는 배열 순서, 번호는 시각 순서(x · y — LO-D2 그대로)
  const grid = { type: 'FRAME', id: 'gr', name: 'Frame', x: 0, y: 0, width: 700, height: 400, layoutMode: 'GRID',
    children: [lrCard('r', 0, 340), lrCard('l', 0, 0)] };
  const g = await lrAfter(grid);
  assert.deepEqual(kidsOf(g.nodes, 'gr'), ['r', 'l']);
  assert.deepEqual(['l', 'r'].map((id) => g.after.get(id)), ['Card 1', 'Card 2']);
  // 같은 배치를 자유 배치로 — 역순 그대로(LR-D53)
  const free = { ...grid, id: 'fr', layoutMode: 'NONE', children: [lrCard('r2', 0, 340), lrCard('l2', 0, 0)] };
  const f = await lrAfter(free);
  assert.deepEqual(kidsOf(f.nodes, 'fr'), ['l2', 'r2']);
  assert.deepEqual(['l2', 'r2'].map((id) => f.after.get(id)), ['Card 1', 'Card 2']); // 번호는 같다
});

test('B.97 — 맨 위 여럿: 사슬의 단계마다 부모 모양으로 방향 · 못 찾은 줄은 맨 뒤(PO-D1 · 구현 메모)', async () => {
  installFigma();
  const a = lrCard('a', 0), b = lrCard('b', 140), x = lrCard('x', 0, 2000);
  const p = { type: 'FRAME', id: 'p', name: 'Frame', x: 0, y: 0, width: 400, height: 400, layoutMode: 'VERTICAL', children: [a, b] };
  const orphan = lrCard('o', 300); // 부모는 p인데 p의 자식 배열에 없음
  const page = { type: 'PAGE', children: [x, p] };
  a.parent = p; b.parent = p; orphan.parent = p; p.parent = page; x.parent = page;
  const { nodes } = await renameSelectionCore([orphan, b, x, a], { apply: false, maxDepth: 8 });
  // 페이지는 역순(p가 위) → p 안은 배열 순서(a · b) → 못 찾은 o는 p 안 맨 뒤 → x
  assert.deepEqual(nodes.filter((n) => n.depth === 0).map((n) => n.id), ['a', 'b', 'o', 'x']);
});

test('B.87 — 헤더 Nav 오판 막기: 헤더 밖 · 버튼 둘 · 트랙 · 힌트 tabs · 아이콘만 · 글자만 · 좁은 Header(LR-D54 · LR-D55)', async () => {
  installFigma();
  const items = (p) => [hdItem(`${p}1`, 'Pages', 249, 112.1, true), hdItem(`${p}2`, 'Features', 387.1, 78.1, false), hdItem(`${p}3`, 'Apps', 513.2, 56, false)];
  const roleOf = async (root, id) => (await lrAfter(root)).nodes.find((n) => n.id === id)?.role;
  // 양성 대조 — 같은 픽스처에서 메뉴는 Nav
  assert.equal(await roleOf(hdHide(hdPage(['GROUP', 'm', 'Group 7', 249, 0, 320, 65, items('m')]), ['m2h', 'm3h']), 'm'), 'nav');
  // 헤더 밖 — 같은 줄을 본문 GROUP 안에
  const out = fcDec(['FRAME', 'root', 'Demo', 0, 0, 1500, 1500, { f: 'S' }, [['GROUP', 'panel', 'Panel', 249, 300, 600, 65, [['GROUP', 'o', 'Group 7', 249, 300, 320, 65, items('o')], fcT('pt', 'Title', 700, 320, 100, 20)]]]]);
  out.parent = { type: 'PAGE' };
  assert.notEqual(await roleOf(hdHide(out, ['o2h', 'o3h']), 'o'), 'nav');
  // 버튼 둘 — 오토레이아웃 FRAME [Log in(선)] [Sign up(채움)]
  assert.notEqual(await roleOf(hdPage(['GROUP', 'b', 'Group 7', 1200, 12, 220, 40, [
    ['FRAME', 'b1', 'Frame 1', 1200, 12, 100, 40, { l: 'H', r: 8, s: 1 }, [fcT('b1t', 'Log in', 20, 10, 60, 20)]],
    ['FRAME', 'b2', 'Frame 2', 1310, 12, 110, 40, { l: 'H', r: 8, f: 'S' }, [fcT('b2t', 'Sign up', 20, 10, 70, 20)]]]]), 'b'), 'nav');
  // 버튼 둘 — GROUP [둥근 배경 사각형 + 글자]
  assert.notEqual(await roleOf(hdPage(['GROUP', 'g', 'Group 7', 1200, 12, 220, 40, [
    ['GROUP', 'g1', 'Group 1', 1200, 12, 100, 40, [['RECTANGLE', 'g1r', 'Rectangle', 1200, 12, 100, 40, { r: 8, f: 'S' }], fcT('g1t', 'Log in', 1220, 22, 60, 20)]],
    ['GROUP', 'g2', 'Group 2', 1310, 12, 110, 40, [['RECTANGLE', 'g2r', 'Rectangle', 1310, 12, 110, 40, { r: 8, f: 'S' }], fcT('g2t', 'Sign up', 1330, 22, 70, 20)]]]]), 'g'), 'nav');
  // 트랙 — 둥근 채움 FRAME 안 칸 둘
  assert.notEqual(await roleOf(hdPage(['FRAME', 'k', 'Frame 7', 600, 12, 200, 40, { r: 20, f: 'S' }, [
    ['GROUP', 'k1', 'Group 1', 4, 4, 96, 32, [['RECTANGLE', 'k1r', 'Rectangle', 4, 4, 96, 32, { r: 16, f: 'S' }], fcT('k1t', 'Monthly', 20, 10, 60, 20)]],
    ['GROUP', 'k2', 'Group 2', 100, 4, 96, 32, [fcT('k2t', 'Yearly', 120, 10, 60, 20), fcV('k2v', 180, 18, 8, 5)]]]]), 'k'), 'nav');
  // 이름 힌트 tabs
  assert.notEqual(await roleOf(hdHide(hdPage(['GROUP', 't', 'Tabs', 249, 0, 320, 65, items('t')]), ['t2h', 't3h']), 't'), 'nav');
  // 아이콘만
  const ic = (id, x) => ['GROUP', id, 'Group', x, 23, 19, 19, [fcV(`${id}v`, x, 23, 19, 19)]];
  assert.notEqual(await roleOf(hdPage(['GROUP', 'i', 'Group 7', 1000, 23, 120, 19, [ic('i1', 1000), ic('i2', 1050), ic('i3', 1100)]]), 'i'), 'nav');
  // 글자만
  assert.notEqual(await roleOf(hdPage(['GROUP', 'x', 'Group 7', 300, 23, 300, 18, [fcT('x1', 'Home', 300, 23, 40, 18), fcT('x2', 'About', 380, 23, 40, 18), fcT('x3', 'Pricing', 460, 23, 50, 18)]]), 'x'), 'nav');
  // 좁은 Header(맥락 부모 폭의 50% 미만 — 카드 · 대화상자 머리) → 헤더 맥락 없음
  assert.notEqual(await roleOf(hdHide(hdPage(['GROUP', 'n', 'Group 7', 249, 0, 320, 65, items('n')], 400), ['n2h', 'n3h']), 'n'), 'nav');
});

/* ---------- 데이터 표시 역할 Table · Accordion · Carousel (IA v4 §4.4 LR-D56–LR-D59 · B.88) ---------- */
const dtCell = (id, t, x, w = 160, h = 44) => ['FRAME', id, 'Frame', x, 0, w, h, { l: 'H' }, [fcT(`${id}t`, t, 12, 12, 100, 20)]];
const dtRow = (id, y, ts, f, cell = dtCell) => ['FRAME', id, 'Frame', 0, y, ts.length * 160, 44, { l: 'H', ...(f ? { f: 'S' } : {}) }, ts.map((t, i) => cell(`${id}c${i}`, t, i * 160))];
const dtTable = (name = 'Frame 10', id = 'tb', extra = {}) => ['FRAME', id, name, 40, 40, 640, 176, { l: 'V', r: 8, s: 1, ...extra }, [
  dtRow(`${id}h`, 0, ['Name', 'Email', 'Role', 'Status'], true), dtRow(`${id}r1`, 44, ['Kim', 'k@a.io', 'Admin', 'Active']),
  dtRow(`${id}r2`, 88, ['Lee', 'l@a.io', 'Editor', 'Invited']), dtRow(`${id}r3`, 132, ['Park', 'p@a.io', 'Viewer', 'Active'])]];
const dtHead = (id, t, y = 0, side = 'end', extra = {}) => ['FRAME', id, 'Frame', 0, y, 600, 48, { l: 'H', ...extra }, side === 'end'
  ? [fcT(`${id}t`, t, 16, 14, 200, 20), ['FRAME', `${id}i`, 'chevron', 568, 16, 16, 16, {}, [fcV(`${id}v`, 3, 5, 10, 6)]]]
  : [['FRAME', `${id}i`, 'chevron', 16, 16, 16, 16, {}, [fcV(`${id}v`, 3, 5, 10, 6)]], fcT(`${id}t`, t, 48, 14, 200, 20)]];
const dtAcc = (name = 'Frame 20', open = true, side2 = 'end') => ['FRAME', 'ac', name, 40, 300, 600, 260, { l: 'V' }, [
  ['FRAME', 'a1', 'Frame', 0, 0, 600, open ? 148 : 48, { l: 'V', s: 1 }, open
    ? [dtHead('a1h', 'What is it?'), ['FRAME', 'a1p', 'Frame', 0, 48, 600, 100, { l: 'V' }, [fcT('a1pt', 'Long answer text that explains the product in two lines.', 16, 0, 560, 40)]]]
    : [dtHead('a1h', 'What is it?')]],
  ['FRAME', 'a2', 'Frame', 0, 148, 600, 48, { l: 'V', s: 1 }, [dtHead('a2h', 'How much?', 0, side2)]],
  ['FRAME', 'a3', 'Frame', 0, 196, 600, 48, { l: 'V', s: 1 }, [dtHead('a3h', 'Refunds?')]]]];
const dtSlide = (id, x, w = 800, h = 400) => ['FRAME', id, 'Frame', x, 0, w, h, { r: 12 }, [['RECTANGLE', `${id}i`, 'image', 0, 0, w, h, { f: 'I' }], fcT(`${id}t`, 'Slide title', 32, h - 60, 300, 28)]];
const dtDot = (id, x, y = 420) => ['ELLIPSE', id, 'Ellipse', x, y, 8, 8, { f: 'S' }];
const dtCar = (kids, name = 'Frame 30', w = 800) => ['FRAME', 'cr', name, 40, 600, w, 428, {}, kids];
const dtTrack = (n = 3, w = 2432) => ['FRAME', 'track', 'Frame', 0, 0, w, 400, { l: 'H' }, Array.from({ length: n }, (_, i) => dtSlide(`s${i + 1}`, i * 816))];
const dtDots = (n = 3, pre = [], post = []) => ['FRAME', 'dots', 'Frame', 376, 420, 48 + (pre.length + post.length) * 32, 8, { l: 'H' }, [...pre, ...Array.from({ length: n }, (_, i) => dtDot(`d${i + 1}`, i * 20, 0)), ...post]];
const dtScreen = (kids) => { const r = fcDec(['FRAME', 'root', 'Screen', 0, 0, 1440, 1200, { f: 'S' }, kids]); r.parent = { type: 'PAGE' }; return r; };
const dtFind = (n, id) => (n.id === id ? n : (n.children ?? []).map((k) => dtFind(k, id)).find(Boolean));

test('B.88 — 표는 Table › HeaderRow · Row N › Cell N, 멱등 · 이름 힌트 table도 같음(LR-D56 · DT-D5)', async () => {
  installFigma();
  const root = dtScreen([dtTable()]);
  const { after, nodes } = await lrAfter(root);
  const role = (id) => nodes.find((n) => n.id === id).role;
  assert.equal(after.get('tb'), 'Table'); // 지금 Card
  assert.equal(role('tb'), 'table');
  assert.deepEqual(['tbh', 'tbr1', 'tbr2', 'tbr3'].map((id) => after.get(id)), ['HeaderRow', 'Row 1', 'Row 2', 'Row 3']); // 지금 CardList
  assert.deepEqual(['tbh', 'tbr1'].map(role), ['header-row', 'table-row']);
  assert.deepEqual([0, 1, 2, 3].map((i) => after.get(`tbr2c${i}`)), ['Cell 1', 'Cell 2', 'Cell 3', 'Cell 4']); // 지금 Item N
  assert.equal(role('tbhc0'), 'cell');
  assert.deepEqual(nodes.filter((n) => n.parentId === 'tb').map((n) => n.id), ['tbh', 'tbr1', 'tbr2', 'tbr3']); // 패널 순서(세로 오토레이아웃은 배열 순서 — B.97 PO-D1)
  // 멱등
  const map = new Map(nodes.map((n) => [n.id, n.after]));
  const ren = (n) => { if (map.get(n.id)) n.name = map.get(n.id); (n.children ?? []).forEach(ren); };
  ren(root);
  const again = await lrAfter(root);
  assert.deepEqual([...again.after.keys()].filter((id) => id.startsWith('tb')), []);
  // 이름 힌트 table — 판정 ①에서 반영하지 않아도 격자 + 머리 줄이라 Table
  const named = await lrAfter(dtScreen([dtTable('Users table')]));
  assert.equal(named.after.get('tb'), 'Table');
  assert.equal(named.after.get('tbh'), 'HeaderRow');
  // 맨 위로 표 하나만 골라도 Table(①′)
  const solo = fcDec(dtTable());
  const one = await lrAfter(solo);
  assert.equal(one.after.get('tb'), 'Table');
  assert.equal(one.after.get('tbr1'), 'Row 1');
});

test('B.88 — Table 판정: 힌트 + 느슨한 격자 · 굵은 머리 줄 · 줄 배경 · 칸이 덮지 않는 역할 · 칸 안 사진 Avatar(LR-D56 · DT-D6 · DT-D8 · B.91 LR-D62)', async () => {
  installFigma();
  // ⓐ 힌트 table + 2줄(머리 줄 없음)은 Table, 힌트가 없으면 아님
  const two = (name) => ['FRAME', 'tw', name, 40, 40, 320, 88, { l: 'V' }, [dtRow('twa', 0, ['Plan', 'Pro']), dtRow('twb', 44, ['Price', '$9'])]];
  assert.equal((await lrAfter(dtScreen([two('Data table')]))).after.get('tw'), 'Table');
  assert.equal((await lrAfter(dtScreen([two('Data table')]))).after.get('twa'), 'Row 1');
  assert.notEqual((await lrAfter(dtScreen([two('Frame 11')]))).after.get('tw'), 'Table');
  // ⓑ 굵은 머리 줄(채움 없음)
  const bold = fcDec(['FRAME', 'bt', 'Frame 12', 40, 40, 480, 132, { l: 'V' }, [dtRow('bth', 0, ['A', 'B', 'C']), dtRow('btr1', 44, ['1', '2', '3']), dtRow('btr2', 88, ['4', '5', '6'])]]);
  const setW = (n, w) => { if (n.type === 'TEXT') n.fontWeight = w; (n.children ?? []).forEach((k) => setW(k, w)); };
  setW(bold, 400); setW(bold.children[0], 700);
  const br = dtScreen([]); br.children = [bold];
  const b = await lrAfter(br);
  assert.equal(b.after.get('bt'), 'Table');
  assert.equal(b.after.get('bth'), 'HeaderRow');
  // 줄 배경 사각형은 칸이 아니라 Background, 버튼 모양 칸은 Button 그대로, 사진 칸 안 정사각 사진은 Avatar(B.91)
  const btnCell = (id, t, x) => ['FRAME', id, 'Frame', x, 6, 120, 32, { l: 'H', r: 6, f: 'S' }, [fcT(`${id}t`, t, 12, 6, 80, 20)]];
  const picCell = (id, t, x) => ['FRAME', id, 'Frame', x, 0, 160, 44, { l: 'H' }, [['RECTANGLE', `${id}i`, 'img', 8, 6, 32, 32, { f: 'I' }], fcT(`${id}t`, t, 48, 12, 100, 20)]];
  const mixRow = (id, y, f) => ['FRAME', id, 'Frame', 0, y, 480, 44, {}, [['RECTANGLE', `${id}bg`, 'Rectangle', 0, 0, 480, 44, { f: f ? 'S' : '' }], picCell(`${id}p`, 'Kim', 0), dtCell(`${id}m`, 'k@a.io', 160), btnCell(`${id}b`, 'Edit', 320)]];
  const mt = fcDec(['FRAME', 'mt', 'Members table', 40, 40, 480, 132, {}, [['FRAME', 'mth', 'Frame', 0, 0, 480, 44, { f: 'S' }, [dtCell('mthc0', 'Name', 0), dtCell('mthc1', 'Email', 160), dtCell('mthc2', 'Action', 320)]], mixRow('mr1', 44, true), mixRow('mr2', 88, true)]]);
  for (const r of mt.children.slice(1)) r.children[0].fills = [{ type: 'SOLID', visible: true, color: { r: 1, g: 1, b: 1 } }];
  const mroot = dtScreen([]); mroot.children = [mt];
  const m = await lrAfter(mroot);
  assert.equal(m.after.get('mt'), 'Table');
  assert.equal(m.after.get('mth'), 'Row 1'); // 줄마다 줄 배경이 있어 ⓐ 머리 줄 아님(아래 줄 절반 이상이 채움 없음이어야 함)
  assert.equal(m.after.get('mr1'), 'Row 2');
  assert.equal(m.after.get('mr1bg'), 'Background');
  assert.equal(m.after.get('mr1p'), 'Cell 1');
  assert.equal(m.after.get('mr1m'), 'Cell 2');
  assert.equal(m.after.get('mr1b'), 'Button'); // 칸이 덮지 않는 역할(N9)
  assert.equal(m.after.get('mr1pi'), 'Avatar'); // B.91 LR-D62 — 칸 바로 아래 정사각 사진(32)은 Avatar(예전 Thumbnail)
});

test('B.88 — Table 오판 막기: 카드 격자 · 폼 줄 · 키-값 목록 · 줄무늬 표 · 열 어긋남(LR-D56)', async () => {
  installFigma();
  const not = async (spec, id) => assert.notEqual((await lrAfter(dtScreen([spec]))).nodes.find((n) => n.id === id).role, 'table');
  // 카드 격자 — 줄 높이 200
  const card = (id, x) => ['FRAME', id, 'Frame', x, 0, 200, 200, { r: 8, s: 1, l: 'V' }, [fcT(`${id}a`, 'Title', 8, 8), fcT(`${id}b`, 'Body', 8, 40)]];
  const cardRow = (id, y) => ['FRAME', id, 'Frame', 0, y, 640, 200, { l: 'H' }, [card(`${id}1`, 0), card(`${id}2`, 216), card(`${id}3`, 432)]];
  await not(['FRAME', 'cg', 'Frame 1', 0, 0, 640, 640, { l: 'V' }, [cardRow('cg1', 0), cardRow('cg2', 216), cardRow('cg3', 432)]], 'cg');
  // 폼 줄([라벨 · 입력 상자] 셋 — 머리 줄 없음)
  const formRow = (id, y) => ['FRAME', id, 'Frame', 0, y, 400, 40, { l: 'H' }, [fcT(`${id}l`, 'Email', 0, 10, 100, 20), ['FRAME', `${id}i`, 'Frame', 120, 0, 280, 40, { r: 6, s: 1 }, [fcT(`${id}p`, 'name@example.com', 12, 10, 200, 20)]]]];
  await not(['FRAME', 'fm', 'Frame 2', 0, 0, 400, 140, { l: 'V' }, [formRow('fm1', 0), formRow('fm2', 50), formRow('fm3', 100)]], 'fm');
  // 키-값 목록(머리 줄 없음)
  await not(['FRAME', 'kv', 'Frame 3', 0, 0, 320, 220, { l: 'V' }, ['a', 'b', 'c', 'd', 'e'].map((k, i) => dtRow(`kv${k}`, i * 44, ['Key', 'Value'])) ], 'kv');
  // 줄무늬 표(맨 위 줄 색 = 줄무늬 색)
  await not(['FRAME', 'zb', 'Frame 4', 0, 0, 320, 220, { l: 'V' }, [0, 1, 2, 3, 4].map((i) => dtRow(`zb${i}`, i * 44, ['A', 'B'], i % 2 === 0))], 'zb');
  // 열 어긋남(칸 수는 같지만 둘째 칸 왼쪽 끝이 다름)
  const shift = (id, y, dx) => ['FRAME', id, 'Frame', 0, y, 400, 44, {}, [dtCell(`${id}a`, 'A', 0), dtCell(`${id}b`, 'B', 160 + dx)]];
  await not(['FRAME', 'sh', 'Frame 5', 0, 0, 400, 132, {}, [['FRAME', 'shh', 'Frame', 0, 0, 400, 44, { f: 'S' }, [dtCell('shha', 'H1', 0), dtCell('shhb', 'H2', 160)]], shift('sh1', 44, 10), shift('sh2', 88, 0)]], 'sh');
});

test('B.88 — 아코디언은 Accordion › Item N › Trigger · Panel(LR-D57 · DT-D2)', async () => {
  installFigma();
  const { after, nodes } = await lrAfter(dtScreen([dtAcc()]));
  const role = (id) => nodes.find((n) => n.id === id).role;
  assert.equal(after.get('ac'), 'Accordion'); // 지금 Stack
  assert.deepEqual(['a1', 'a2', 'a3'].map((id) => after.get(id)), ['Item 1', 'Item 2', 'Item 3']);
  assert.deepEqual(['a1h', 'a1p', 'a2h', 'a3h'].map((id) => after.get(id)), ['Trigger', 'Panel', 'Trigger', 'Trigger']);
  assert.deepEqual(['ac', 'a1', 'a1h', 'a1p'].map(role), ['accordion', 'item', 'trigger', 'panel']);
  assert.equal(after.get('a1hi'), 'Icon');
  // 둥근 채움 머리 줄 + 꺾쇠는 지금 Select(폼 역할) — 부품이 덮지 않는 역할이라 그대로(M1), 아코디언 판정은 그대로
  const r2 = dtScreen([dtAcc()]);
  dtFind(r2, 'a1h').cornerRadius = 8;
  dtFind(r2, 'a1h').fills = [{ type: 'SOLID', visible: true, color: { r: 1, g: 1, b: 1 } }];
  const sel = await lrAfter(r2);
  assert.equal(sel.after.get('ac'), 'Accordion');
  assert.equal(sel.after.get('a1h'), 'Select');
  assert.equal(sel.after.get('a2h'), 'Trigger');
  // 접힌 항목뿐이면 아님, 이름 힌트 FAQ가 있으면 Accordion(둘째 신호), 힌트만으로 정하지 않음(펼침 표시 없는 묶음은 그대로)
  assert.notEqual((await lrAfter(dtScreen([dtAcc('Frame 20', false)]))).after.get('ac'), 'Accordion');
  assert.equal((await lrAfter(dtScreen([dtAcc('FAQ', false)]))).after.get('ac'), 'Accordion');
  const plain = ['FRAME', 'pl', 'FAQ', 0, 0, 400, 100, { l: 'V' }, [fcT('pl1', 'Question one', 0, 0), fcT('pl2', 'Question two', 0, 40)]];
  const p = await lrAfter(dtScreen([plain]));
  assert.notEqual(p.nodes.find((n) => n.id === 'pl').role, 'accordion');
});

test('B.88 — Accordion 오판 막기: 꺾쇠 설정 목록 · 사이드바 펼친 메뉴 · 꺾쇠 쪽이 다름(LR-D57)', async () => {
  installFigma();
  const roleOf = async (spec, id) => (await lrAfter(dtScreen([spec]))).nodes.find((n) => n.id === id).role;
  // 꺾쇠 설정 목록 — 접힌 줄만
  assert.notEqual(await roleOf(['FRAME', 'st', 'Frame 1', 0, 0, 600, 144, { l: 'V' }, [dtHead('st1', 'Account', 0), dtHead('st2', 'Notifications', 48), dtHead('st3', 'Privacy', 96)]], 'st'), 'accordion');
  // 펼친 메뉴 — 머리 줄 + 짧은 하위 항목만(패널 아님)
  const sub = ['FRAME', 'sm1', 'Frame', 0, 0, 600, 140, { l: 'V' }, [dtHead('sm1h', 'Products'), ['FRAME', 'sm1p', 'Frame', 0, 48, 600, 92, { l: 'V' }, [fcT('sm1a', 'Shoes', 32, 0), fcT('sm1b', 'Bags', 32, 30), fcT('sm1c', 'Hats', 32, 60)]]]];
  assert.notEqual(await roleOf(['FRAME', 'sm', 'Frame 2', 0, 0, 600, 240, { l: 'V' }, [sub, ['FRAME', 'sm2', 'Frame', 0, 140, 600, 48, { l: 'V' }, [dtHead('sm2h', 'Support')]]]], 'sm'), 'accordion');
  // 꺾쇠가 항목마다 다른 쪽
  assert.notEqual(await roleOf(dtAcc('Frame 20', true, 'start'), 'ac'), 'accordion');
});

test('B.88 — 캐러셀은 Carousel › Slides › Slide N · Dots › Dot N(LR-D58 · DT-D3 · DT-D7)', async () => {
  installFigma();
  const { after, nodes } = await lrAfter(dtScreen([dtCar([dtTrack(), dtDots()])]));
  const role = (id) => nodes.find((n) => n.id === id).role;
  assert.equal(after.get('cr'), 'Carousel'); // 지금 Group
  assert.equal(after.get('track'), 'Slides');
  assert.equal(after.get('dots'), 'Dots'); // 지금 CardList
  assert.deepEqual(['s1', 's2', 's3'].map((id) => after.get(id)), ['Slide 1', 'Slide 2', 'Slide 3']);
  assert.deepEqual(['d1', 'd2', 'd3'].map((id) => after.get(id)), ['Dot 1', 'Dot 2', 'Dot 3']); // 지금 Dot(번호 없음)
  assert.deepEqual(['cr', 's1', 'd1'].map(role), ['carousel', 'slide', 'dot']);
  assert.equal(after.get('s1i'), 'Image');
  // 넘침만(점 없음) · 컨트롤 줄 [◀ ● ● ● ▶] · 한쪽에 화살 둘 [● ● ● ◀ ▶]
  assert.equal((await lrAfter(dtScreen([dtCar([dtTrack()])]))).after.get('cr'), 'Carousel');
  const arrow = (id, x) => ['FRAME', id, 'chevron', x, -4, 16, 16, {}, [fcV(`${id}v`, 4, 3, 8, 10)]];
  const ctl = await lrAfter(dtScreen([dtCar([dtTrack(3, 800), dtDots(3, [arrow('pv', -32)], [arrow('nx', 72)])])]));
  assert.equal(ctl.after.get('cr'), 'Carousel');
  assert.equal(ctl.after.get('dots'), 'Dots');
  assert.equal(ctl.after.get('d2'), 'Dot 2');
  assert.notEqual(ctl.after.get('pv'), 'Dot 1');
  const side = await lrAfter(dtScreen([dtCar([dtTrack(3, 800), dtDots(3, [], [arrow('pv', 72), arrow('nx', 96)])])]));
  assert.equal(side.after.get('cr'), 'Carousel');
  // 작은 점 묶음(8px 점 둘 = 24×8 — 도형 아이콘)도 안을 정리
  const tiny = ['FRAME', 'dots', 'Frame', 376, 420, 24, 8, {}, [dtDot('d1', 376), dtDot('d2', 392)]];
  const t2 = await lrAfter(dtScreen([dtCar([dtTrack(2, 800), tiny])]));
  assert.equal(t2.after.get('cr'), 'Carousel');
  assert.equal(t2.after.get('dots'), 'Dots');
  assert.deepEqual(['d1', 'd2'].map((id) => t2.after.get(id)), ['Dot 1', 'Dot 2']);
});

test('B.88 — Carousel 오판 막기: 사진 카드 줄 · 점만 · 점 수 ≠ 슬라이드 수 · 크기 다른 사진 · 제목 있는 구역(LR-D58)', async () => {
  installFigma();
  const roleOf = async (spec, id) => (await lrAfter(dtScreen([spec]))).nodes.find((n) => n.id === id).role;
  // 사진 카드 셋 줄(점 · 넘침 없음)
  assert.notEqual(await roleOf(dtCar([['FRAME', 'track', 'Frame', 0, 0, 800, 240, { l: 'H' }, [dtSlide('s1', 0, 256, 240), dtSlide('s2', 272, 256, 240), dtSlide('s3', 544, 256, 240)]]]), 'cr'), 'carousel');
  // 점 셋만
  const dotsOnly = await lrAfter(dtScreen([dtCar([dtDots()])]));
  assert.notEqual(dotsOnly.nodes.find((n) => n.id === 'cr').role, 'carousel');
  // 점 둘 ≠ 슬라이드 셋, 넘침 없음
  assert.notEqual(await roleOf(dtCar([dtTrack(3, 800), dtDots(2)], 'Frame 30', 2432), 'cr'), 'carousel');
  // 크기가 다른 사진 셋(갤러리) + 점 셋
  assert.notEqual(await roleOf(dtCar([['FRAME', 'track', 'Frame', 0, 0, 800, 400, { l: 'H' }, [dtSlide('s1', 0, 300, 400), dtSlide('s2', 316, 200, 300), dtSlide('s3', 532, 260, 200)]], dtDots()]), 'cr'), 'carousel');
  // 제목 줄 + 잘라 내는 슬라이드 묶음 — 구역은 아니고 안쪽 묶음이 Carousel
  const sec = ['FRAME', 'sec', 'Frame 40', 0, 0, 800, 480, { l: 'V' }, [fcT('sect', 'Featured', 0, 0, 200, 28), ['FRAME', 'clip', 'Frame', 0, 48, 800, 400, {}, [dtTrack()]]]];
  const s = await lrAfter(dtScreen([sec]));
  assert.notEqual(s.nodes.find((n) => n.id === 'sec').role, 'carousel');
  assert.equal(s.after.get('clip'), 'Carousel');
  assert.equal(s.after.get('track'), 'Slides');
});

test('B.88 — legacy는 데이터 표시 판정 없음 · 이름 힌트 낱말은 공용(LR-D59)', async () => {
  installFigma();
  const { changes } = await renameSelectionCore([dtScreen([dtTable(), dtAcc(), dtCar([dtTrack(), dtDots()])])], { apply: false, maxDepth: 8, strategy: 'legacy' });
  assert.ok(!changes.some((c) => /^(Table|HeaderRow|Row \d|Cell|Accordion|Trigger|Panel|Carousel|Slides?|Dots?)( \d+)?$/.test(c.after)));
  const { nameHintRole } = await import('../dist/figma-lib.mjs');
  assert.equal(nameHintRole('Users table'), 'table');
  assert.equal(nameHintRole('FAQ'), 'accordion');
  assert.equal(nameHintRole('Hero carousel'), 'carousel');
  assert.equal(nameHintRole('Main slider'), null); // 뜻이 넓은 낱말은 뺌
  assert.equal(nameHintRole('Card grid'), null);
});

test('B.88 — 덮지 않는 칸 · 인스턴스 칸 · HeaderRow 안 헤더 규칙 없음 · 여러 단 아코디언(LR-D56 · LR-D57)', async () => {
  installFigma();
  // 머리 줄 첫 칸에 작은 사진(헤더 맥락이면 Logo 후보) · 줄 첫 칸은 체크박스 · 마지막 칸은 인스턴스
  const cb = (id, x) => ['FRAME', id, 'Frame', x, 14, 16, 16, { r: 3, f: 'S' }, [fcV(`${id}v`, 3, 4, 10, 7)]]; // 켜진 칸(LR-D23 6)
  const inst = (id, x) => ({ type: 'INSTANCE', id, name: 'Status', x, y: 10, width: 80, height: 24, fills: [], strokes: [], effects: [], children: [fcDec(fcT(`${id}t`, 'Active', 8, 2, 60, 20))] });
  const root = dtScreen([dtTable()]);
  const tb = dtFind(root, 'tb');
  const hc0 = dtFind(root, 'tbhc0');
  hc0.children = [fcDec(['RECTANGLE', 'logo', 'img', 8, 6, 32, 32, { f: 'I' }]), ...hc0.children];
  for (const r of tb.children.slice(1)) {
    r.children[0] = fcDec(cb(`${r.id}cb`, 0));
    r.children[3] = inst(`${r.id}in`, 480);
  }
  const { after, nodes } = await lrAfter(root);
  assert.equal(after.get('tb'), 'Table');
  assert.equal(after.get('tbh'), 'HeaderRow');
  assert.notEqual(after.get('logo'), 'Logo'); // HeaderRow 맥락은 Table(헤더 아님)
  assert.equal(nodes.find((n) => n.id === 'tbr1cb').role, 'checkbox'); // 폼 역할은 칸이 덮지 않음
  assert.notEqual(after.get('tbr1cb'), 'Cell 1');
  assert.ok(!after.has('tbr1in')); // 인스턴스 칸은 건너뜀(이름 그대로)
  assert.equal(after.get('tbr1c1'), 'Cell 1'); // 번호는 칸끼리
  // 여러 단 FAQ — 바깥 항목 [카테고리 머리 줄 · 하위 아코디언]의 하위는 Accordion(Panel 아님)
  const inner = ['FRAME', 'in', 'Frame', 0, 48, 600, 196, { l: 'V' }, [
    ['FRAME', 'i1', 'Frame', 0, 0, 600, 100, { l: 'V' }, [dtHead('i1h', 'Q one'), ['FRAME', 'i1p', 'Frame', 0, 48, 600, 52, { l: 'V' }, [fcT('i1pt', 'Answer text that runs long enough to be a panel.', 16, 0, 560, 40)]]]],
    ['FRAME', 'i2', 'Frame', 0, 100, 600, 48, { l: 'V' }, [dtHead('i2h', 'Q two')]],
    ['FRAME', 'i3', 'Frame', 0, 148, 600, 48, { l: 'V' }, [dtHead('i3h', 'Q three')]]]];
  const outer = ['FRAME', 'ou', 'Frame 50', 0, 0, 600, 400, { l: 'V' }, [
    ['FRAME', 'o1', 'Frame', 0, 0, 600, 244, { l: 'V' }, [dtHead('o1h', 'Billing'), inner]],
    ['FRAME', 'o2', 'Frame', 0, 244, 600, 48, { l: 'V' }, [dtHead('o2h', 'Shipping')]]]];
  const n = await lrAfter(dtScreen([outer]));
  assert.equal(n.after.get('ou'), 'Accordion');
  assert.equal(n.after.get('o1'), 'Item 1');
  assert.equal(n.after.get('o1h'), 'Trigger');
  assert.equal(n.after.get('in'), 'Accordion');
  assert.equal(n.after.get('i1'), 'Item 1');
  assert.equal(n.after.get('i1p'), 'Panel');
});

test('B.88 — 고정 폭 슬라이드 묶음(슬라이드 하나 폭 · 자기 사진 채움이 있어도)은 묶음 → Carousel › Slides(I1)', async () => {
  installFigma();
  for (const f of [{}, { f: 'I' }]) {
    const track = ['FRAME', 'track', 'Frame', 0, 0, 800, 400, { l: 'H', ...f }, [dtSlide('s1', 0), dtSlide('s2', 816), dtSlide('s3', 1632)]];
    const r = await lrAfter(dtScreen([dtCar([track, dtDots()])]));
    assert.equal(r.after.get('cr'), 'Carousel');
    assert.equal(r.after.get('track'), 'Slides');
    assert.equal(r.after.get('s2'), 'Slide 2');
    assert.equal(r.after.get('dots'), 'Dots');
  }
});

/* ---------- 숨긴 레이어는 이름을 바꾸지 않음 (IA v4 §4.4 "숨긴 레이어" LR-D60 · B.89) ---------- */
const hlList = (hideId) => {
  const list = {
    type: 'FRAME', id: 'list', name: 'Frame', x: 0, y: 0, width: 300, height: 400, layoutMode: 'VERTICAL',
    children: [lrCard('c1', 0), lrCard('c2', 122), lrCard('c3', 244)],
  };
  if (hideId) list.children.find((c) => c.id === hideId).visible = false;
  return { type: 'FRAME', id: 'root', name: 'Frame', x: 0, y: 0, width: 400, height: 500, layoutMode: 'VERTICAL', children: [list] };
};
const hlKeep = (nodes, id) => nodes.find((n) => n.id === id)?.keep;

test('B.89 — 숨긴 자식은 서브트리째 그대로 · 번호는 보이는 형제끼리(LR-D60)', async () => {
  installFigma();
  const { after, nodes } = await lrAfter(hlList('c2'));
  assert.equal(after.has('c2'), false);
  assert.equal(hlKeep(nodes, 'c2'), 'hidden');
  assert.equal(nodes.some((n) => n.id === 'c2-a' || n.id === 'c2-b'), false); // 안쪽은 담기지 않음
  assert.deepEqual([after.get('c1'), after.get('c3')], ['Card 1', 'Card 2']); // 지금 Card 1 · Card 3
  assert.equal(nodes.find((n) => n.id === 'c2').role, undefined); // 역할 기록 없음
  // 숨김이 없으면 셋 다 번호
  const all = await lrAfter(hlList());
  assert.deepEqual(['c1', 'c2', 'c3'].map((id) => all.after.get(id)), ['Card 1', 'Card 2', 'Card 3']);
});

test('B.89 — 숨긴 조상 아래는 보여도 그대로 · 숨긴 맨 위 · 숨긴 섹션 · 트리에 없음(LR-D60 · HL-D2)', async () => {
  installFigma();
  const { buildRenameTree } = await import('../dist/pure.mjs');
  // 숨긴 조상: list를 숨기면 안쪽 카드(자신은 보임)도 그대로
  const r1 = hlList();
  r1.children[0].visible = false;
  const a = await lrAfter(r1);
  assert.equal(hlKeep(a.nodes, 'list'), 'hidden');
  assert.equal(a.nodes.some((n) => n.id === 'c1'), false);
  assert.deepEqual([...a.after.keys()].filter((id) => id !== 'root'), []); // 맨 위(보임)만 바뀔 수 있음(LR-D4)
  // 숨긴 레이어만 고르면 "바꿀 이름이 없어요"
  const only = await lrAfter(r1.children[0]);
  assert.deepEqual(only.nodes.map((n) => [n.id, n.keep]), [['list', 'hidden']]);
  assert.deepEqual(buildRenameTree(only.nodes), []);
  // 숨긴 맨 위 — 맨 위 갈래보다 먼저
  const r2 = hlList();
  r2.visible = false;
  const b = await lrAfter(r2);
  assert.deepEqual(b.nodes.map((n) => [n.id, n.keep]), [['root', 'hidden']]);
  assert.equal(b.after.size, 0);
  // 숨긴 Figma 섹션 — 이름 · 안쪽 모두 그대로
  const sec = { type: 'SECTION', id: 'sec', name: 'Build', x: 0, y: 0, width: 1600, height: 1100, fills: [], children: [hlList()], visible: false };
  const c = await lrAfter(sec);
  assert.deepEqual(c.nodes.map((n) => [n.id, n.keep]), [['sec', 'hidden']]);
  // 숨긴 줄은 트리에 없음(보이는 형제 줄만)
  const d = await lrAfter(hlList('c2'));
  const ids = [];
  const walk = (items) => items.forEach((it) => { ids.push(it.id); walk(it.children ?? []); });
  walk(buildRenameTree(d.nodes));
  assert.ok(ids.includes('c1') && ids.includes('c3'));
  assert.equal(ids.includes('c2'), false);
});

test('B.89 — 숨긴 글자 · 인스턴스 · 잠긴 레이어는 원래 사유 · legacy도 같음(LR-D60 · HL-D3)', async () => {
  installFigma();
  const r = hlList();
  const list = r.children[0];
  list.children.push(
    { type: 'TEXT', id: 'ht', name: 'Text', characters: 'Hidden', x: 0, y: 380, width: 60, height: 16, visible: false },
    { type: 'INSTANCE', id: 'hi', name: 'Button', x: 0, y: 400, width: 60, height: 32, visible: false, children: [] },
    { type: 'FRAME', id: 'hl', name: 'Frame', x: 0, y: 440, width: 60, height: 32, visible: false, locked: true, children: [] },
  );
  const { nodes } = await lrAfter(r);
  assert.deepEqual(['ht', 'hi', 'hl'].map((id) => hlKeep(nodes, id)), ['text', 'instance', 'locked']);
  // legacy — 숨긴 자식 · 숨긴 조상 아래 모두 그대로
  const lg = await renameSelectionCore([hlList('c2')], { apply: false, maxDepth: 8, strategy: 'legacy' });
  assert.equal(lg.changes.some((ch) => ch.id === 'c2' || ch.id.startsWith('c2-')), false);
  assert.equal(hlKeep(lg.nodes, 'c2'), 'hidden');
  assert.ok(lg.changes.some((ch) => ch.id === 'c1')); // 보이는 형제는 그대로 바뀜
  const r2 = hlList();
  r2.children[0].visible = false;
  const lg2 = await renameSelectionCore([r2], { apply: false, maxDepth: 8, strategy: 'legacy' });
  assert.equal(lg2.changes.length, 0);
});

/* ---------- 열 중심 표 Column · HeaderCell · Cell (IA v4 §4.4 "열 중심 표" LR-D61 · B.90) ---------- */
/** 열 — 머리 칸(FRAME · 짧은 글자 하나) + 몸 칸 n개(줄 간격 60 · 높이 44). dy는 열 안 몸 칸 어긋남. */
const ctCol = (id, x, { head = true, n = 4, y = 70, dy = 0, card = false } = {}) => ['FRAME', id, 'Frame', x, y, 150, 300, card ? { r: 12, s: 1, f: 'S', e: 1 } : {}, [
  ...(head ? [['FRAME', `${id}h`, 'Frame', 0, 0, 150, 18, { l: 'H' }, [fcT(`${id}ht`, 'NAME', 0, 0, 100, 18)]]] : []),
  ...Array.from({ length: n }, (_, k) => ['FRAME', `${id}b${k}`, 'Frame', 0, 40 + k * 60 + (k === 1 ? dy : 0), 150, 44, { l: 'V' }, [fcT(`${id}b${k}a`, 'Value', 0, 0, 100, 20), fcT(`${id}b${k}b`, 'Note', 0, 24, 100, 20)]]),
]];
/** 동작 열 — 머리 칸 없이 버튼 n개(몸 칸과 세로 가운데 맞춤). */
const ctBtnCol = (id, x, n = 4) => ['FRAME', id, 'Frame', x, 70, 92, 300, {}, Array.from({ length: n }, (_, k) =>
  ['FRAME', `${id}b${k}`, 'Frame', 0, 45 + k * 60, 92, 34, { l: 'H', r: 6, f: 'S' }, [fcT(`${id}b${k}t`, 'View', 20, 7, 52, 20)]])];
const ctBg = (id = 'bg', w = 1000) => ['RECTANGLE', id, 'Rectangle', 0, 60, w, 40, { f: 'S' }];
const ctHead = ['FRAME', 'hd', 'Frame', 0, 0, 400, 40, {}, [fcT('hdt', 'Top sellers', 0, 0, 200, 20), fcT('hds', 'Updated today', 0, 20, 200, 20)]];
/** 위젯 — 머리([제목 · 부제] — 열 후보 모양) · 머리 배경 · 열 다섯 · 동작 열. */
const ctWidget = (kids) => ['FRAME', 'w', 'Frame 40', 40, 40, 1000, 380, { r: 12, s: 1, f: 'S' }, kids ?? [
  ctHead, ctBg(), ...[0, 1, 2, 3, 4].map((i) => ctCol(`c${i}`, i * 170)), ctBtnCol('c5', 870)]];
const ctRun = async (spec, strategy) => {
  const root = dtScreen([spec]);
  const r = strategy ? await renameSelectionCore([root], { apply: false, maxDepth: 8, strategy }) : await renameSelectionCore([root], { apply: false, maxDepth: 8 });
  return { root, after: new Map(r.changes.map((c) => [c.id, c.after])), role: (id) => r.nodes.find((n) => n.id === id)?.role, nodes: r.nodes };
};

test('B.90 — 열 중심 표: Column N › HeaderCell · Cell N · 머리 배경 Background · 동작 열 버튼 그대로 · 부모는 그대로(LR-D61 · CT-D1–CT-D4)', async () => {
  installFigma();
  const { root, after, role, nodes } = await ctRun(ctWidget());
  assert.notEqual(role('w'), 'table'); // 머리(hd)가 함께 있어 부모는 지금 판정 그대로(CT-D2)
  assert.notEqual(after.get('w'), 'Table');
  assert.equal(after.get('bg'), 'Background'); // CT-D3
  assert.deepEqual(['c0', 'c1', 'c2', 'c3', 'c4', 'c5'].map((id) => after.get(id)), ['Column 1', 'Column 2', 'Column 3', 'Column 4', 'Column 5', 'Column 6']);
  assert.equal(role('c0'), 'table-column');
  assert.equal(after.get('c0h'), 'HeaderCell');
  assert.equal(role('c0h'), 'header-cell');
  assert.deepEqual([0, 1, 2, 3].map((k) => after.get(`c2b${k}`)), ['Cell 1', 'Cell 2', 'Cell 3', 'Cell 4']);
  assert.deepEqual([0, 1, 2, 3].map((k) => after.get(`c5b${k}`) ?? 'Button'), ['Button', 'Button', 'Button', 'Button']); // CT-D4 열이지만 버튼 칸은 그대로
  assert.equal(after.get('c5'), 'Column 6');
  assert.notEqual(role('hd'), 'table-column'); // 머리 글자 묶음은 격자의 열 무리에 들지 않음
  // 멱등
  const map = new Map(nodes.map((n) => [n.id, n.after]));
  const ren = (n) => { if (map.get(n.id)) n.name = map.get(n.id); (n.children ?? []).forEach(ren); };
  ren(root);
  const again = await renameSelectionCore([root], { apply: false, maxDepth: 8 });
  assert.deepEqual(again.changes.filter((c) => /^(w|bg|c\d)/.test(c.id)).map((c) => c.id), []);
});

test('B.90 — 자식이 열뿐이면 Table · GROUP 부모 좌표 · 숨긴 칸 · 지킨 이름 Title · 맨 위로 골라도 같음(LR-D61 · CT-D2 · LR-D7 · LR-D60)', async () => {
  installFigma();
  // 열 · 머리 배경뿐 → Table
  const only = await ctRun(['FRAME', 'w', 'Frame 41', 40, 40, 1000, 380, {}, [ctBg(), ctCol('c0', 0), ctCol('c1', 170), ctCol('c2', 340)]]);
  assert.equal(only.after.get('w'), 'Table');
  assert.equal(only.role('w'), 'table');
  assert.equal(only.after.get('c1'), 'Column 2');
  assert.equal(only.after.get('c1b0'), 'Cell 1');
  // GROUP 부모 — 직속 자식 좌표는 GROUP의 부모 기준(P x · y를 뺌)
  const off = (s) => { const [t, id, nm, x, y, ...r] = s; return [t, id, nm, x + 500, y + 300, ...r]; };
  const grp = await ctRun(['GROUP', 'g', 'Group 5', 500, 300, 1000, 380, [ctBg('gbg'), ctCol('g0', 0), ctCol('g1', 170), ctCol('g2', 340)].map(off)]);
  assert.equal(grp.after.get('g'), 'Table');
  assert.equal(grp.after.get('gbg'), 'Background');
  assert.equal(grp.after.get('g2h'), 'HeaderCell');
  // 숨긴 몸 칸 · 이름이 구조 낱말인 머리 칸(Title — 보이는 이름은 지킴, 판정은 header-cell · 맥락 Table)
  const w = fcDec(['FRAME', 'w', 'Frame 42', 40, 40, 1000, 380, {}, [ctBg(), ctCol('c0', 0, { n: 5 }), ctCol('c1', 170, { n: 5 })]]);
  for (const c of w.children.slice(1)) { c.children[0].name = 'Title'; c.children[5].visible = false; c.children[5].width = 0; c.children[5].height = 0; }
  const hroot = dtScreen([]); hroot.children = [w];
  const h = await renameSelectionCore([hroot], { apply: false, maxDepth: 8 });
  const ha = new Map(h.changes.map((c) => [c.id, c.after]));
  assert.equal(ha.get('w'), 'Table');
  assert.equal(ha.has('c0h'), false); // 이름 Title 그대로(LR-D7)
  assert.equal(h.nodes.find((n) => n.id === 'c0h').role, 'header-cell');
  assert.deepEqual([0, 1, 2, 3].map((k) => ha.get(`c1b${k}`)), ['Cell 1', 'Cell 2', 'Cell 3', 'Cell 4']);
  assert.equal(ha.has('c1b4'), false); // 숨긴 칸은 그대로(LR-D60)
  // 맨 위로 위젯 하나만 골라도 열 · 머리 칸은 같다(①′)
  const solo = fcDec(ctWidget());
  const s = await renameSelectionCore([solo], { apply: false, maxDepth: 8 });
  const sa = new Map(s.changes.map((c) => [c.id, c.after]));
  assert.equal(sa.get('c3'), 'Column 4');
  assert.equal(sa.get('c3h'), 'HeaderCell');
  assert.equal(sa.get('bg'), 'Background');
});

test('B.90 — 열 머리 신호 ⓑ 굵기 · ⓒ 힌트, 신호 없으면 그대로 · legacy 그대로(LR-D61)', async () => {
  installFigma();
  const cols = () => [ctCol('c0', 0), ctCol('c1', 170), ctCol('c2', 340)];
  const setW = (n, w) => { if (n.type === 'TEXT') n.fontWeight = w; (n.children ?? []).forEach((k) => setW(k, w)); };
  const bold = (bodyW) => {
    const p = fcDec(['FRAME', 'w', 'Frame 43', 40, 40, 600, 380, {}, cols()]);
    setW(p, bodyW);
    for (const c of p.children) setW(c.children[0], 700);
    const r = dtScreen([]); r.children = [p];
    return renameSelectionCore([r], { apply: false, maxDepth: 8 });
  };
  const b = await bold(400);
  assert.equal(b.changes.find((c) => c.id === 'w')?.after, 'Table');
  const bb = await bold(700); // 몸 칸도 굵음 → 신호 없음
  assert.notEqual(bb.changes.find((c) => c.id === 'w')?.after, 'Table');
  assert.equal(bb.changes.some((c) => c.after?.startsWith('Column')), false);
  const hint = await ctRun(['FRAME', 'w', 'Stats table', 40, 40, 600, 380, {}, cols()]);
  assert.equal(hint.after.get('w'), 'Table');
  assert.equal(hint.after.get('c0'), 'Column 1');
  const none = await ctRun(['FRAME', 'w', 'Frame 44', 40, 40, 600, 380, {}, cols()]);
  assert.notEqual(none.role('w'), 'table');
  assert.notEqual(none.role('c0'), 'table-column');
  const lg = await ctRun(ctWidget(), 'legacy');
  assert.equal([...lg.after.values()].some((v) => /^(Column|HeaderCell)/.test(v)), false);
});

test('B.90 — 열 중심 표 오판 막기: 카드 열 · 폼 두 단 · 줄 어긋남 · 몸 칸 수 차이 · 머리 칸 위치 · 열 하나(LR-D61)', async () => {
  installFigma();
  const not = async (kids, id = 'w') => {
    const r = await ctRun(['FRAME', id, 'Frame 45', 40, 40, 1000, 380, {}, kids]);
    assert.notEqual(r.role(id), 'table', JSON.stringify(kids.map((k) => k[1])));
    assert.equal([...r.after.values()].some((v) => /^(Column|HeaderCell)/.test(v)), false);
  };
  await not([ctBg(), ctCol('c0', 0, { card: true }), ctCol('c1', 170, { card: true }), ctCol('c2', 340, { card: true })]); // 카드 열
  // 폼 두 단 — [라벨 · 입력] 셋씩, 머리 배경 · 굵기 · 힌트 없음
  const formCol = (id, x) => ['FRAME', id, 'Frame', x, 0, 300, 300, { l: 'V' }, [0, 1, 2].flatMap((k) => [fcT(`${id}l${k}`, 'Email', 0, k * 80, 100, 20), ['FRAME', `${id}i${k}`, 'Frame', 0, k * 80 + 28, 300, 40, { r: 6, s: 1 }, [fcT(`${id}p${k}`, 'name@example.com', 12, 10, 200, 20)]]])];
  await not([formCol('f0', 0), formCol('f1', 340)]);
  await not([ctBg(), ctCol('c0', 0), ctCol('c1', 170, { dy: 12 }), ctCol('c2', 340)]); // 줄 어긋남(8 넘게)
  await not([ctBg(), ctCol('c0', 0, { n: 4 }), ctCol('c1', 170, { n: 6 }), ctCol('c2', 340)]); // 몸 칸 수 2 이상 차이
  await not([ctBg(), ctCol('c0', 0), ctCol('c1', 170, { y: 76 }), ctCol('c2', 340)]); // 머리 칸 위 끝 6 차이(몸 칸은 6 — 8 이내)
  const one = fcDec(ctCol('c0', 0)); // 열 하나만 고름
  const o = await renameSelectionCore([one], { apply: false, maxDepth: 8 });
  assert.equal(o.changes.some((c) => /^(Column|HeaderCell)/.test(c.after)), false);
});

/* ---------- 표 칸 안 아바타 Avatar › Image (IA v4 §4.4 "표 칸 안 아바타" LR-D62 · B.91) ---------- */
/** 그림 — FRAME 40 안 GROUP에 벡터 n개, 색 c가지(벡터마다 색을 돌려 씀). */
const avIllo = (id, x, y, { n = 8, c = 5, w = 40 } = {}) => ['FRAME', id, 'girl-12', x, y, w, w, {}, [['GROUP', `${id}g`, 'Group', 7, 0, 26, 40, {},
  Array.from({ length: n }, (_, k) => ['VECTOR', `${id}v${k}`, 'Vector', 7 + k, 4 * k % 30, 10, 10, { f: 'S' }])]]];
/** 벡터 색 칠하기 — id가 `…v<k>`인 벡터에 k % c번째 색. */
const avPaint = (n, c) => {
  const m = /v(\d+)$/.exec(n.id);
  if (n.type === 'VECTOR' && m) n.fills = [{ type: 'SOLID', visible: true, color: { r: (Number(m[1]) % c) / 10, g: 0.3, b: 0.2 } }];
  (n.children ?? []).forEach((k) => avPaint(k, c));
};
/** 칸 — GROUP 칸(Widget 7과 같음) [이름 · 설명 · 아바타 모양]. */
const avCell = (id, y, av) => ['GROUP', id, `Item ${id}`, 0, y, 290, 50, {}, [fcT(`${id}n`, 'Natali Trump', 60, 4, 120, 20), fcT(`${id}d`, 'Python, ReactJS', 60, 28, 120, 18), av(id, y)]];
/** 열 중심 표 — 열 머리 배경 · 아바타 열(머리 칸 + 칸 4) · 글자 열 하나. */
const avTable = (av, { c = 5 } = {}) => {
  const col0 = ['GROUP', 'k0', 'Col 1', 0, 60, 290, 300, {}, [['FRAME', 'k0h', 'Frame', 0, 60, 290, 18, { l: 'H' }, [fcT('k0ht', 'AUTHOR', 0, 0, 100, 18)]],
    ...[0, 1, 2, 3].map((k) => avCell(`k0c${k}`, 100 + k * 60, av))]];
  const col1 = ['GROUP', 'k1', 'Col 2', 320, 60, 150, 300, {}, [['FRAME', 'k1h', 'Frame', 320, 60, 150, 18, { l: 'H' }, [fcT('k1ht', 'PRICE', 0, 0, 100, 18)]],
    ...[0, 1, 2, 3].map((k) => ['FRAME', `k1c${k}`, 'Frame', 320, 103 + k * 60, 150, 44, { l: 'V' }, [fcT(`k1c${k}a`, '$90', 0, 0, 100, 20), fcT(`k1c${k}b`, 'Paid', 0, 24, 100, 20)]])]];
  const root = dtScreen([['FRAME', 'tw', 'Frame 40', 40, 40, 600, 400, {}, [['RECTANGLE', 'tbg', 'Rectangle', 0, 50, 600, 40, { f: 'S' }], col0, col1]]]);
  avPaint(root, c);
  return root;
};
const avRun = async (root, strategy = 'layer-renamer') => {
  const r = await renameSelectionCore([root], { apply: false, maxDepth: 10, strategy });
  return { after: new Map(r.changes.map((x) => [x.id, x.after])), role: (id) => r.nodes.find((n) => n.id === id)?.role, nodes: r.nodes };
};
/** Widget 7 묶음 — GROUP 50 [뒤판 사각 50 · 그림 40]. */
const avGroup = (id, y) => ['GROUP', `${id}a`, 'Avatar', 0, y, 50, 50, {}, [['RECTANGLE', `${id}ab`, 'Rectangle 172', 0, y, 50, 50, { f: 'S', r: 6 }], avIllo(`${id}ai`, 5, y + 10)]];

test('B.91 — 표 칸 안 그림 아바타: 묶음 Avatar › Background · Image · 그림 하나 Avatar · 묶음 없는 뒤판 그대로 · 그림 안쪽 그대로(LR-D62 · AV-D1–AV-D3)', async () => {
  installFigma();
  const { after, role, nodes } = await avRun(avTable(avGroup));
  assert.equal(after.get('k0'), 'Column 1');
  assert.equal(role('k0c0'), 'cell');
  assert.equal(role('k0c0a'), 'avatar'); // ⓐ — 이름이 이미 Avatar라 바꿀 줄은 없음
  assert.equal(after.get('k0c0a'), undefined);
  assert.equal(after.get('k0c0ab'), 'Background');
  assert.equal(after.get('k0c0ai'), 'Image');
  assert.equal(role('k0c0ai'), 'image');
  assert.equal(nodes.some((n) => n.id === 'k0c0aig'), false); // 그림 안쪽은 내려가지 않음(LR-D18)
  // 이름이 기본 이름이면 Avatar
  const t2 = avTable((id, y) => { const g = avGroup(id, y); g[2] = 'Group 12'; return g; });
  assert.equal((await avRun(t2)).after.get('k0c1a'), 'Avatar');
  // AV-D3 — 묶음 없이 뒤판 + 그림이 칸 바로 아래에 나란히
  const loose = (id, y) => avIllo(`${id}i`, 5, y + 5);
  const t3 = avTable(loose);
  t3.children[0].children[1].children.slice(1).forEach((cell) => cell.children.splice(2, 0, fcDec(['RECTANGLE', `${cell.id}r`, 'Rectangle 173', 0, cell.y, 50, 50, { f: 'S', r: 6 }])));
  const r3 = await avRun(t3);
  assert.equal(r3.after.get('k0c2i'), 'Avatar'); // ⓑ 그림 하나
  assert.equal(r3.nodes.some((n) => n.id === 'k0c2ig'), false); // 안쪽은 짓지 않음(그림 하나는 묶음 아님)
  assert.equal(r3.after.get('k0c2r'), 'Background'); // 뒤판은 지금 그대로
  // 멱등
  const root = avTable(avGroup);
  const first = await avRun(root);
  const ren = (n) => { if (first.after.get(n.id)) n.name = first.after.get(n.id); (n.children ?? []).forEach(ren); };
  ren(root);
  const again = await avRun(root);
  assert.deepEqual([...again.after.keys()].filter((id) => id.startsWith('k0')), []);
});

test('B.91 — 표 칸 안 사진 아바타: 사진 사각 · 원 · 원형 잘라내기 FRAME · 뒤판 + 사진 묶음(LR-D62 · AV-D1 · AV-D2)', async () => {
  installFigma();
  const rect = (id, y) => ['RECTANGLE', `${id}p`, 'img', 0, y + 9, 32, 32, { f: 'I', r: 6 }];
  assert.equal((await avRun(avTable(rect))).after.get('k0c0p'), 'Avatar'); // 지금 Thumbnail
  const oval = (id, y) => ['ELLIPSE', `${id}p`, 'img', 0, y + 5, 40, 40, { f: 'I' }];
  const ro = await avRun(avTable(oval));
  assert.equal(ro.after.get('k0c0p'), 'Avatar');
  assert.equal(ro.role('k0c0p'), 'avatar');
  const clip = (id, y) => ['FRAME', `${id}p`, 'Frame 7', 0, y + 5, 40, 40, { r: 20 }, [['RECTANGLE', `${id}pi`, 'photo', 0, 0, 40, 40, { f: 'I' }]]];
  const rc = await avRun(avTable(clip));
  assert.equal(rc.after.get('k0c0p'), 'Avatar'); // 지금 Media
  assert.equal(rc.after.get('k0c0pi'), 'Image');
  const backed = (id, y) => ['GROUP', `${id}p`, 'Group 3', 0, y + 5, 40, 40, {}, [['RECTANGLE', `${id}pb`, 'Rectangle', 0, y + 5, 40, 40, { f: 'S' }], ['RECTANGLE', `${id}pi`, 'photo', 2, y + 7, 36, 36, { f: 'I' }]]];
  const rb = await avRun(avTable(backed));
  assert.equal(rb.after.get('k0c0p'), 'Avatar'); // 지금 Group
  assert.equal(rb.after.get('k0c0pb'), 'Background');
  assert.equal(rb.after.get('k0c0pi'), 'Image'); // 지금 Thumbnail
});

test('B.91 — 표 칸 안 아바타 오판 막기: 보통 아이콘 · 아이콘 타일 · 색 적은 그림 · 가로로 긴 사진 · 칸 › 묶음 › 아바타 · 표 밖 · legacy(LR-D62)', async () => {
  installFigma();
  // 보통 아이콘(24 · 벡터 2개 · 한 색)
  const icon = (id, y) => ['FRAME', `${id}x`, 'icon', 0, y + 13, 24, 24, {}, [['VECTOR', `${id}xv0`, 'Vector', 2, 2, 20, 20, { f: 'S' }], ['VECTOR', `${id}xv1`, 'Vector', 8, 8, 8, 8, { f: 'S' }]]];
  assert.equal((await avRun(avTable(icon, { c: 1 }))).after.get('k0c0x'), 'Icon');
  // 아이콘 타일(채운 둥근 사각 40 + 20 단색 아이콘)
  const tile = (id, y) => ['GROUP', `${id}x`, 'Group 5', 0, y + 5, 40, 40, {}, [['RECTANGLE', `${id}xb`, 'Rectangle', 0, y + 5, 40, 40, { f: 'S', r: 8 }],
    ['FRAME', `${id}xi`, 'icon', 10, y + 15, 20, 20, {}, [['VECTOR', `${id}xiv0`, 'Vector', 2, 2, 16, 16, { f: 'S' }]]]]];
  assert.equal((await avRun(avTable(tile, { c: 1 }))).after.get('k0c0x'), 'Icon');
  // 조각은 많지만 색이 둘뿐인 그림 → 그림 아님
  assert.notEqual((await avRun(avTable(avGroup, { c: 2 }))).role('k0c0a'), 'avatar');
  // 가로로 긴 사진(80×48) → Thumbnail 그대로
  const wide = (id, y) => ['RECTANGLE', `${id}p`, 'img', 0, y + 1, 80, 48, { f: 'I' }];
  assert.equal((await avRun(avTable(wide))).after.get('k0c0p'), 'Thumbnail');
  // 칸 › 묶음 › 아바타(칸 바로 아래가 아님) — B.92: 바깥 [그림 묶음 + 6×6 점]이 넓힌 묶음 → Avatar › Image · Status, 안쪽 아바타는 Image(표시 없음 · 안은 짓지 않음)
  const nested = (id, y) => ['GROUP', `${id}w`, 'Group 9', 0, y, 50, 50, {}, [avGroup(id, y), ['RECTANGLE', `${id}wd`, 'Rectangle', 44, y, 6, 6, { f: 'S' }]]];
  const rn = await avRun(avTable(nested));
  assert.notEqual(rn.role('k0c0a'), 'avatar');
  assert.equal(rn.after.get('k0c0w'), 'Avatar');
  assert.equal(rn.after.get('k0c0a'), 'Image');
  assert.equal(rn.after.get('k0c0wd'), 'Status');
  assert.equal(rn.nodes.some((n) => n.id === 'k0c0ai' || n.id === 'k0c0ab'), false);
  // 표 밖(위젯에 열이 하나뿐이라 칸이 아님) — B.93 AV-D15: 표 밖 [판 + 그림] 묶음은 Icon(안은 짓지 않음 — B.92 Avatar › Background · Image에서 바뀜)
  const solo = dtScreen([['FRAME', 'sw', 'Frame 40', 40, 40, 400, 200, {}, [avCell('s0', 0, avGroup), avCell('s1', 60, avGroup)]]]);
  avPaint(solo, 5);
  const rs = await avRun(solo);
  assert.equal(rs.role('s0a'), 'icon');
  assert.equal(rs.after.get('s0ai'), undefined);
  assert.equal(rs.after.get('s0ab'), undefined);
  // legacy — 그대로
  const lg = await avRun(avTable(avGroup), 'legacy');
  assert.notEqual(lg.role('k0c0a'), 'avatar');
  assert.equal(lg.after.get('k0c0ai'), undefined);
});

/* ---------- 표 밖 아바타 · Initials · Status (IA v4 §4.4 "표 밖 아바타" LR-D63 · B.92) ---------- */
const obHide = (n, id) => { dtFind(n, id).visible = false; return n; };
/** 프로필 카드(Users - Card View `Item 4` 실제 구조) — Header › Avatar [뒤판 · 이니셜 감싸개 · 둥근 사진 · 0×0 상태 묶음(숨긴 점)]. */
const obCard = () => {
  const av = ['GROUP', 'av', 'Avatar', 144, 40, 64, 64, {}, [
    ['RECTANGLE', 'bk', 'Rectangle 283', 144, 40, 64, 64, { f: 'S', r: 50 }],
    ['FRAME', 'ini', 'Frame 18', 167, 55, 17, 33, { l: 'V' }, [fcT('iniT', 'S', 0, 0, 17, 33)]],
    ['RECTANGLE', 'ph', '150-25 1', 144, 40, 64, 64, { f: 'I', r: 60 }],
    ['GROUP', 'act', 'Active', 200, 96, 0, 0, {}, [['RECTANGLE', 'actR', 'Rectangle 281', 196, 92, 12, 12, { f: 'S', r: 10 }]]]]];
  const card = ['FRAME', 'card', 'Item 4', 0, 0, 353, 343, { f: 'S', r: 12, l: 'V' }, [
    ['GROUP', 'hd', 'Header', 144, 40, 64, 64, {}, [av]],
    fcT('nm', 'Robert Doe', 20, 130, 300, 30), fcT('em', 'Art Director at Novica Co.', 20, 170, 300, 24),
    ['FRAME', 'bt', 'Frame 9', 120, 280, 120, 40, { l: 'H', r: 6, f: 'S' }, [fcT('btT', 'Follow', 0, 0, 80, 20)]]]];
  return obHide(dtScreen([['FRAME', 'grid', 'Frame 1', 0, 0, 1200, 800, {}, [card, ['FRAME', 'card2', 'Item 5', 400, 0, 353, 343, { f: 'S', r: 12 }, [fcT('x1', 'a', 0, 0), fcT('x2', 'b', 0, 30)]]]]]), 'actR');
};

test('B.92 — 표 밖 아바타: 프로필 카드 Avatar › Background · Initials · Image · Status · 둥근 사진 · 둥근 사진 감싼 묶음 · FRAME 점 · 멱등(LR-D63 · AV-D4–AV-D7)', async () => {
  installFigma();
  const root = obCard();
  const { after, role, nodes } = await avRun(root);
  assert.equal(role('av'), 'avatar'); // 지금 Group — 이름이 이미 Avatar라 바꿀 줄 없음
  assert.equal(after.get('av'), undefined);
  assert.equal(after.get('bk'), 'Background');
  assert.equal(after.get('ini'), 'Initials'); // 지금 Stack
  assert.equal(role('ini'), 'initials');
  assert.equal(after.get('ph'), 'Image'); // 지금 Thumbnail
  assert.equal(after.get('act'), 'Status'); // 지금 Spacer
  assert.equal(role('act'), 'status');
  assert.equal(after.get('actR'), undefined); // 숨긴 점은 그대로(LR-D60)
  assert.equal(after.get('iniT'), undefined); // 글자는 그대로
  assert.equal(after.get('hd'), undefined); // Header 그대로
  assert.equal(nodes.find((n) => n.id === 'av').keep, undefined);
  // 멱등
  const ren = (n) => { if (after.get(n.id)) n.name = after.get(n.id); (n.children ?? []).forEach(ren); };
  ren(root);
  const again = await avRun(root);
  assert.deepEqual(['av', 'bk', 'ini', 'ph', 'act'].filter((id) => again.after.get(id)), []);
  // 둥근 사진 하나 · 둥근 잘라내기 FRAME + 사진 · 원 사진 감싼 GROUP · [원 사진 + 자식 없는 FRAME 점] · 사각 잘라내기 + 사각 사진(Img)
  const ph = dtScreen([['FRAME', 'c5', 'Frame 7', 0, 0, 500, 120, { f: 'S', r: 8 }, [
    ['RECTANGLE', 'rr', 'img', 0, 0, 40, 40, { f: 'I', r: 20 }],
    ['FRAME', 'clip', 'Frame 8', 60, 0, 40, 40, { r: 20 }, [['RECTANGLE', 'clipI', 'photo', 0, 0, 40, 40, { f: 'I' }]]],
    ['GROUP', 'ge', 'Group 4', 120, 0, 40, 40, {}, [['ELLIPSE', 'gep', 'photo', 120, 0, 40, 40, { f: 'I' }]]],
    ['FRAME', 'fc', 'Frame 13', 180, 0, 48, 48, {}, [['ELLIPSE', 'fcp', 'photo', 0, 0, 48, 48, { f: 'I' }], ['FRAME', 'fcd', 'Frame', 36, 36, 10, 10, { f: 'S', r: 5 }, []]]],
    ['FRAME', 'img', 'Img', 240, 0, 50, 50, {}, [['RECTANGLE', 'imgP', 'product7 1', -12, 0, 75, 50, { f: 'I' }]]],
    fcT('t5', 'KTR Mobile Application', 300, 0, 180, 20)]]]);
  const p = await avRun(ph);
  assert.equal(p.after.get('rr'), 'Avatar'); // ⓒ′ 둥근 사진 하나(지금 Thumbnail)
  assert.equal(p.after.get('clip'), 'Avatar'); // 노드가 둥글어 ⓐ
  assert.equal(p.after.get('clipI'), 'Image');
  assert.equal(p.after.get('ge'), 'Avatar'); // 사진 잎이 원(지금 Group › Avatar)
  assert.equal(p.after.get('gep'), 'Image');
  assert.equal(p.after.get('fc'), 'Avatar');
  assert.equal(p.after.get('fcp'), 'Image');
  assert.equal(p.after.get('fcd'), 'Status'); // FRAME 상태 점 (가)
  assert.notEqual(p.role('img'), 'avatar'); // AV-D5 — 사각 사진 하나 · 사각 잘라내기
});

test('B.92 — 칸 · Profile · 표 줄: 칸 [사진 + 점] · [뒤판 + 이니셜] · Profile 안 표시 · 20 이하 그대로 · 표 줄 아래 Cell N 번호 · 맨 위 선택(LR-D62 · LR-D63 · AV-D6)', async () => {
  installFigma();
  // 칸 [원 사진 40 + 점 10] · [뒤판 + 이니셜 감싸개]
  const dot = (id, y) => ['GROUP', `${id}x`, 'Group 5', 0, y + 5, 40, 40, {}, [['ELLIPSE', `${id}xp`, 'photo', 0, y + 5, 40, 40, { f: 'I' }], ['ELLIPSE', `${id}xd`, 'Ellipse', 30, y + 35, 10, 10, { f: 'S' }]]];
  const rd = await avRun(avTable(dot));
  assert.deepEqual(['k0c0x', 'k0c0xp', 'k0c0xd'].map((id) => rd.after.get(id)), ['Avatar', 'Image', 'Status']);
  const ini = (id, y) => ['GROUP', `${id}x`, 'Group 5', 0, y + 5, 40, 40, {}, [['ELLIPSE', `${id}xb`, 'Ellipse', 0, y + 5, 40, 40, { f: 'S' }], ['FRAME', `${id}xi`, 'Frame 3', 10, y + 15, 20, 20, { l: 'H' }, [fcT(`${id}xit`, '김', 0, 0, 20, 20)]]]];
  const ri = await avRun(avTable(ini));
  assert.deepEqual(['k0c0x', 'k0c0xb', 'k0c0xi'].map((id) => ri.after.get(id)), ['Avatar', 'Background', 'Initials']);
  // Profile 안(LR-D20) [원 40 + 이니셜 감싸개 "JD"] → 표시를 남겨 안쪽도 이름(지금 감싸개 Stack). 직속 글자 이니셜은 그대로.
  const prof = (av) => dtScreen([['FRAME', 'c3', 'Frame 3', 0, 0, 300, 120, {}, [['GROUP', 'pf', 'Group 1', 0, 0, 200, 40, {}, [
    av, fcT('pn', 'John Doe', 50, 0, 100, 20), fcT('pe', 'john@x.com', 50, 20, 100, 20)]], ['FRAME', 'xx', 'Frame 6', 0, 60, 280, 40, {}, [fcT('q1', 'a', 0, 0), fcT('q2', 'b', 0, 20)]]]]]);
  const pw = await avRun(prof(['GROUP', 'pa', 'Group 2', 0, 0, 40, 40, {}, [['ELLIPSE', 'pab', 'Ellipse', 0, 0, 40, 40, { f: 'S' }], ['FRAME', 'pai', 'Frame 5', 12, 4, 16, 32, { l: 'V' }, [fcT('paiT', 'JD', 0, 0, 16, 32)]]]]));
  assert.equal(pw.role('pf'), 'profile');
  assert.deepEqual(['pa', 'pab', 'pai'].map((id) => pw.after.get(id)), ['Avatar', 'Background', 'Initials']);
  const pt = await avRun(prof(['GROUP', 'pa', 'Group 2', 0, 0, 40, 40, {}, [['ELLIPSE', 'pab', 'Ellipse', 0, 0, 40, 40, { f: 'S' }], fcT('paT', 'JD', 12, 10, 16, 20)]]));
  assert.equal(pt.after.get('pab'), 'Background');
  assert.equal(pt.after.get('paT'), undefined); // 직속 글자 이니셜은 이름 · 역할 그대로
  // 24보다 작은 Profile 아바타(20×20)는 표시 없이 지금 그대로
  const ps = await avRun(prof(['GROUP', 'pa', 'Group 2', 0, 0, 20, 20, {}, [['ELLIPSE', 'pab', 'Ellipse', 0, 0, 20, 20, { f: 'S' }], fcT('paT', 'J', 5, 2, 10, 16)]]));
  assert.notEqual(ps.after.get('pab'), 'Background');
  // 구조 표 줄 바로 아래 [원 뒤판 + 둥근 사진] 칸 → Cell N 번호 그대로(LR-D63 보지 않음) · 칸 안 사진은 LR-D62
  const root = dtScreen([dtTable()]);
  for (const rid of ['tbr1', 'tbr2', 'tbr3']) {
    const row = dtFind(root, rid);
    row.children.unshift(fcDec(['GROUP', `${rid}av`, 'Group 4', 0, row.y + 4, 36, 36, {}, [['ELLIPSE', `${rid}avb`, 'Ellipse', 0, row.y + 4, 36, 36, { f: 'S' }], ['RECTANGLE', `${rid}avp`, 'photo', 2, row.y + 6, 32, 32, { f: 'I', r: 16 }]]]));
  }
  dtFind(root, 'tbh').children.unshift(fcDec(['FRAME', 'tbhav', 'Frame', 0, 12, 36, 20, { l: 'H' }, [fcT('tbhavt', '#', 0, 0, 20, 20)]]));
  const rt = await avRun(root);
  assert.equal(rt.after.get('tb'), 'Table');
  assert.deepEqual(['tbr1av', 'tbr1c0', 'tbr1c3'].map((id) => rt.after.get(id)), ['Cell 1', 'Cell 2', 'Cell 5']);
  assert.equal(rt.after.get('tbr1avp'), 'Avatar');
  // 맨 위로 고른 아바타 묶음 자신은 대상 아님 — 안쪽 둥근 사진은 ⓒ′로 Avatar(한계)
  const top = fcDec(['GROUP', 'sa', 'Group 7', 0, 0, 64, 64, {}, [['RECTANGLE', 'sab', 'Rectangle 283', 0, 0, 64, 64, { f: 'S', r: 50 }], ['RECTANGLE', 'sap', '150-25 1', 0, 0, 64, 64, { f: 'I', r: 60 }]]]);
  const rtop = await avRun(top);
  assert.notEqual(rtop.role('sa'), 'avatar');
  assert.equal(rtop.after.get('sap'), 'Avatar');
});

test('B.92 — 표 밖 아바타 오판 막기: 사각 사진 · 그림 하나 · 숫자 원 · 아이콘 타일 · 버튼 · 64 초과 · 인증 배지 · legacy(LR-D63 · AV-D5 · AV-D7 · AV-D8)', async () => {
  installFigma();
  const scr = (kids) => { const r = dtScreen([['FRAME', 'c', 'Frame 2', 0, 0, 600, 200, { f: 'S', r: 8 }, [...kids, fcT('t1', 'Name', 400, 10), fcT('t2', 'Desc', 400, 40)]]]); avPaint(r, 5); return r; };
  const r = await avRun(scr([
    ['RECTANGLE', 'sq', 'img', 0, 0, 32, 32, { f: 'I', r: 4 }], // 사각 사진 하나
    avIllo('il', 50, 0), // 그림 하나 → Icon(AV-D8)
    ['GROUP', 'num', 'Group 3', 100, 0, 32, 32, {}, [['ELLIPSE', 'numb', 'Ellipse', 100, 0, 32, 32, { f: 'S' }], fcT('numt', '1', 110, 6, 12, 20)]], // 숫자 원
    ['GROUP', 'tile', 'Group 5', 150, 0, 40, 40, {}, [['RECTANGLE', 'tileb', 'Rectangle', 150, 0, 40, 40, { f: 'S', r: 8 }], ['FRAME', 'tilei', 'icon', 160, 10, 20, 20, {}, [['VECTOR', 'tileiv', 'Vector', 2, 2, 16, 16, { f: 'S' }]]]]], // 아이콘 타일
    ['FRAME', 'big', 'Frame 4', 200, 0, 80, 80, {}, [['ELLIPSE', 'bigp', 'photo', 0, 0, 80, 80, { f: 'I' }], ['ELLIPSE', 'bigd', 'Ellipse', 64, 64, 12, 12, { f: 'S' }]]], // 64 초과 — B.93 ⓔ (가) 사진 + 상태 점이면 Avatar
    ['GROUP', 'bdg', 'Group 6', 300, 0, 40, 40, {}, [['ELLIPSE', 'bdgp', 'photo', 300, 0, 40, 40, { f: 'I' }], ['FRAME', 'bdgi', 'verified', 326, 26, 14, 14, {}, [['VECTOR', 'bdgiv', 'Vector', 1, 1, 12, 12, { f: 'S' }]]]]], // 인증 배지 그림
  ]));
  assert.notEqual(r.role('sq'), 'avatar');
  assert.equal(r.after.get('il'), 'Icon');
  assert.notEqual(r.role('num'), 'avatar');
  assert.equal(r.after.get('tile'), 'Icon');
  assert.equal(r.role('big'), 'avatar'); // B.93 AV-D13 — 80 사진 + 12 점(B.92 때 64 초과라 아님)
  assert.deepEqual(['bigp', 'bigd'].map((id) => r.after.get(id)), ['Image', 'Status']);
  assert.notEqual(r.role('bdg'), 'avatar');
  // legacy — 표 밖 아바타 판정 없음
  const lg = await avRun(obCard(), 'legacy');
  assert.notEqual(lg.after.get('ini'), 'Initials');
  assert.notEqual(lg.after.get('act'), 'Status');
});

/* ---------- 묶지 않은 뒤판 + 그림 (IA v4 §4.4 "묶지 않은 뒤판 + 그림" LR-D63 ⓓ · AV-D12 · B.92 보강 2) ---------- */
/** 묶지 않은 칸 — GROUP [이름 · 설명 · 뒤판 · 그림](Widget 7 `Item 3` 실제 구조). back(id, y)는 뒤판 노드 또는 null, il은 그림 옵션. */
const lbCell = (id, y, back, il = {}, ix = 5) => ['GROUP', id, `Item ${id}`, 0, y, 290, 50, {}, [fcT(`${id}n`, 'Natali Trump', 60, 4, 120, 20), fcT(`${id}d`, 'Python, ReactJS', 60, 28, 120, 18),
  ...(back ? [back(id, y)] : []), avIllo(`${id}i`, ix, y + 5 + (il.w ? (40 - il.w) / 2 : 0), il)]];
const lbBack = (r, w = 50) => (id, y) => ['RECTANGLE', `${id}b`, 'Rectangle 173', 0, y, w, w, { f: 'S', r }];
/** 열 하나뿐인 위젯(`Col 1`만 고른 것과 같음 — 표 아님) — 묶음 칸 · 주어진 칸들. */
const lbCol = (cells) => { const r = dtScreen([['FRAME', 'w7', 'Widget 7', 40, 40, 400, 400, { f: 'S', r: 12 }, [['GROUP', 'col', 'Col 1', 40, 40, 290, 300, {}, [avCell('a0', 40, avGroup), ...cells]]]]]); avPaint(r, 5); return r; };

test('B.92 보강 2 → B.93 AV-D15 — 표 밖 묶지 않은 둥근 뒤판 + 그림: 그림 Icon · 뒤판 Background · 원 뒤판 · 표 밖 [판 + 그림] 묶음 Icon · 사진이면 Avatar(LR-D63 ⓓ′)', async () => {
  installFigma();
  // 부모 `Widget 7`에 열이 하나뿐 — 격자가 아니라 표 아님 → 표 밖
  const root = lbCol([lbCell('c1', 100, lbBack(6)), lbCell('c2', 160, (id, y) => ['ELLIPSE', `${id}b`, 'Ellipse', 0, y, 50, 50, { f: 'S' }])]);
  const { after, role, nodes } = await avRun(root);
  assert.equal(after.get('c1i'), 'Icon'); // B.92 보강 2 Avatar → B.93 Icon(여러 색 그림 + 판)
  assert.equal(role('c1b'), 'background');
  assert.equal(after.get('c2i'), 'Icon');
  assert.equal(nodes.some((n) => n.id === 'c1ig'), false);
  assert.equal(role('a0a'), 'icon'); // 표 밖 [판 + 그림] 묶음 — 안은 짓지 않음
  assert.equal(after.get('a0ai'), undefined);
  // ⓓ′ 둥근 뒤판 곁 사진 잎 → Avatar
  const photo = lbCol([['GROUP', 'p1', 'Item p1', 0, 100, 290, 50, {}, [fcT('p1n', 'Natali Trump', 60, 4, 120, 20), fcT('p1d', 'Python, ReactJS', 60, 28, 120, 18),
    lbBack(6)('p1', 100), ['RECTANGLE', 'p1i', 'photo', 5, 105, 40, 40, { f: 'I' }]]]]);
  const rp = await avRun(photo);
  assert.equal(rp.role('p1i'), 'avatar');
  assert.equal(rp.role('p1b'), 'background');
});

test('B.92 보강 2 — 뒤판 곁 그림 오판 막기: 각진 뒤판 · 뒤판 없음 · 큰 판 · 단색 아이콘 · 떨어진 뒤판 · 작은 그림 · 버튼 안 · legacy(LR-D63 ⓓ · AV-D8 · AV-D12)', async () => {
  installFigma();
  const r = await avRun(lbCol([
    lbCell('sq', 100, lbBack(0)), // 각진 사각 뒤판 r0
    lbCell('no', 160, null), // 뒤판 없음
    lbCell('bg', 220, lbBack(8, 80)), // 큰 판 80
    lbCell('far', 280, lbBack(6), {}, 150), // 떨어진 뒤판
    lbCell('sm', 340, lbBack(6), { w: 24 }), // 그림이 뒤판의 50% 미만(24 < 25)
  ]));
  for (const id of ['sq', 'no', 'bg', 'far', 'sm']) assert.equal(r.after.get(`${id}i`), 'Icon', id);
  // 단색 아이콘(조각 8 · 색 1) — 그림 아님
  const mono = lbCol([lbCell('mo', 100, lbBack(6))]);
  avPaint(mono, 1);
  assert.equal((await avRun(mono)).after.get('moi'), 'Icon');
  // 버튼 안 [둥근 뒤판 32 + 그림 24 + 글자] — 부모 역할 button
  const btn = dtScreen([['FRAME', 'c', 'Frame 2', 0, 0, 600, 200, { f: 'S', r: 8 }, [
    ['FRAME', 'btn', 'Btn', 10, 10, 120, 40, { f: 'S', r: 20, l: 'H' }, [['ELLIPSE', 'btnb', 'Ellipse', 4, 4, 32, 32, { f: 'S' }], avIllo('btni', 8, 8, { w: 24 }), fcT('btnt', 'Share', 44, 12, 60, 16)]],
    fcT('t1', 'Name', 400, 10), fcT('t2', 'Desc', 400, 40)]]]);
  avPaint(btn, 5);
  const rb = await avRun(btn);
  assert.equal(rb.role('btn'), 'button');
  assert.notEqual(rb.role('btni'), 'avatar');
  // legacy — 판정 없음
  const lg = await avRun(lbCol([lbCell('c1', 100, lbBack(6))]), 'legacy');
  assert.notEqual(lg.after.get('c1i'), 'Avatar');
});

/* ---------- 큰 아바타 · 이름 힌트 · 그림 판 · 중첩 금지 · 열 맥락 (IA v4 §4.4 B.93 AV-D13–AV-D17 · LR-D63 ⓓ′ · ⓔ · LR-D66 · LR-D67) ---------- */
const b93Link = (n, p) => { if (p) n.parent = p; (n.children ?? []).forEach((k) => b93Link(k, n)); return n; };
/** Main Card 실제 구조 — `Avatar`(GROUP 167×160) › `Avatar`(GROUP) › [`Avatar` 사진 프레임 160 r12 · `Active` 점 16]. */
const b93Main = (activeVisible = true) => {
  const active = ['GROUP', 'act', 'Active', 151, 144, 16, 16, {}, [['RECTANGLE', 'actR', 'Rectangle 281', 151, 144, 16, 16, { f: 'S', r: 10 }]]];
  const inner = ['GROUP', 'in', 'Avatar', 0, 0, 167, 160, {}, [['FRAME', 'pf', 'Avatar', 0, 0, 160, 160, { f: 'S', r: 12 }, [['RECTANGLE', 'pfI', '150-13 7', 0, 0, 160, 160, { f: 'I' }]]], active]];
  const r = dtScreen([['FRAME', 'mc', 'Main Card', 0, 0, 1120, 273, { f: 'S', r: 12 }, [
    ['GROUP', 'out', 'Avatar', 30, 30, 167, 160, {}, [inner]],
    ['FRAME', 'top', 'Top', 230, 30, 800, 100, {}, [fcT('tn', 'Robert Doe', 0, 0, 200, 30), fcT('te', 'Art Director', 0, 40, 200, 20)]],
    ['FRAME', 'bot', 'Bottom', 230, 150, 800, 100, {}, [fcT('bn', '120', 0, 0, 100, 30), fcT('be', 'Posts', 0, 40, 100, 20)]]]]]);
  if (!activeVisible) dtFind(r, 'act').visible = false;
  return r;
};

test('B.93 — Main Card: 같은 크기 감싸개 바깥 Avatar · 안쪽 구조 이름 · 사진 프레임 Image · 상태 점 Status · Avatar 중첩 없음 · 멱등(LR-D66 · ⓔ · AV-D13 · AV-D14)', async () => {
  installFigma();
  const root = b93Main();
  const { after, role } = await avRun(root);
  assert.equal(role('out'), 'avatar');
  assert.equal(after.get('out'), undefined); // 이미 Avatar
  assert.equal(role('in'), 'container');
  assert.equal(after.get('in'), 'Group'); // 중첩 금지 — 안쪽은 구조 이름
  assert.equal(after.get('pf'), 'Image'); // 사진 프레임 = 그림 자리(지금 Media)
  assert.equal(after.get('pfI'), 'Image');
  assert.equal(after.get('act'), 'Status');
  // 멱등
  const ren = (n) => { if (after.get(n.id)) n.name = after.get(n.id); (n.children ?? []).forEach(ren); };
  ren(root);
  const again = await avRun(root);
  assert.deepEqual(['out', 'in', 'pf', 'pfI', 'act'].filter((id) => again.after.get(id)), []);
  assert.equal(again.role('out'), 'avatar');
  // Active를 숨긴 카드 — 사각 사진 하나뿐이라 힌트만으로는 아님(AV-D13′) → 지금 그대로
  const off = await avRun(b93Main(false));
  assert.notEqual(off.role('out'), 'avatar');
  assert.notEqual(off.role('in'), 'avatar');
  assert.equal(off.after.get('pf'), 'Media');
});

test('B.93 — 큰 사진 아바타: 사진 + 점 · 사진 + 이니셜 · 둥근 사진 프레임 이름 힌트 · 사각 사진 힌트만은 아님 · 신호 없는 큰 사진 · 240 초과 · 감싸개 › 둥근 사진 프레임(LR-D63 ⓔ · LR-D66)', async () => {
  installFigma();
  const r = await avRun(dtScreen([['FRAME', 'c', 'Frame 2', 0, 0, 1400, 400, { f: 'S', r: 8 }, [
    ['GROUP', 'pd', 'Group 3', 0, 0, 100, 100, {}, [['RECTANGLE', 'pdP', 'photo', 0, 0, 96, 96, { f: 'I', r: 8 }], ['ELLIPSE', 'pdD', 'Ellipse', 84, 84, 14, 14, { f: 'S' }]]], // 사각 사진 96 + 점
    ['GROUP', 'pi', 'Group 4', 120, 0, 96, 96, {}, [['ELLIPSE', 'piP', 'photo', 120, 0, 96, 96, { f: 'I' }], ['FRAME', 'piI', 'Frame 5', 150, 30, 36, 36, { l: 'H' }, [fcT('piT', 'JD', 0, 0, 36, 36)]]]], // 사진 + 이니셜
    ['FRAME', 'nr', 'Avatar', 240, 0, 120, 120, { r: 60 }, [['RECTANGLE', 'nrI', 'img', 0, 0, 120, 120, { f: 'I' }]]], // 둥근 사진 프레임 + 이름 힌트
    ['FRAME', 'nu', 'userAvatar', 380, 0, 100, 100, { r: 50 }, [['RECTANGLE', 'nuI', 'img', 0, 0, 100, 100, { f: 'I' }]]], // 낱말 경계 힌트
    ['FRAME', 'ns', 'Avatars', 500, 0, 100, 100, { r: 50 }, [['RECTANGLE', 'nsI', 'img', 0, 0, 100, 100, { f: 'I' }]]], // Avatars는 힌트 아님
    ['FRAME', 'sq', 'Avatar', 620, 0, 120, 120, { r: 8 }, [['RECTANGLE', 'sqI', 'img', 0, 0, 120, 120, { f: 'I' }]]], // 사각 + 힌트만 → 아님
    ['FRAME', 'bg', 'Frame 9', 760, 0, 160, 160, {}, [['RECTANGLE', 'bgI', 'img', 0, 0, 160, 160, { f: 'I' }]]], // 신호 없는 큰 사진
    ['GROUP', 'hu', 'Group 7', 940, 0, 300, 300, {}, [['RECTANGLE', 'huP', 'photo', 940, 0, 300, 300, { f: 'I' }], ['ELLIPSE', 'huD', 'Ellipse', 1220, 280, 14, 14, { f: 'S' }]]], // 240 초과
    ['GROUP', 'wr', 'Group 8', 0, 200, 48, 48, {}, [['FRAME', 'wrF', 'Frame 3', 0, 200, 48, 48, { r: 24 }, [['RECTANGLE', 'wrI', 'img', 0, 0, 48, 48, { f: 'I' }]]]]], // 감싸개 › 둥근 사진 프레임
    fcT('t1', 'Name', 1300, 10), fcT('t2', 'Desc', 1300, 40)]]]));
  assert.equal(r.role('pd'), 'avatar');
  assert.deepEqual(['pdP', 'pdD'].map((id) => r.after.get(id)), ['Image', 'Status']);
  assert.equal(r.role('pi'), 'avatar');
  assert.deepEqual(['piP', 'piI'].map((id) => r.after.get(id)), ['Image', 'Initials']);
  assert.equal(r.role('nr'), 'avatar');
  assert.equal(r.after.get('nrI'), 'Image');
  assert.equal(r.after.get('nu'), 'Avatar');
  assert.notEqual(r.role('ns'), 'avatar');
  assert.notEqual(r.role('sq'), 'avatar'); // AV-D13′
  assert.notEqual(r.role('bg'), 'avatar');
  assert.notEqual(r.role('hu'), 'avatar');
  assert.equal(r.after.get('wr'), 'Avatar'); // LR-D66
  assert.equal(r.after.get('wrF'), 'Image');
  assert.equal(r.after.get('wrI'), 'Image');
});

test('B.93 — 아바타 줄: [둥근 사진 프레임 + 점] 줄 AvatarGroup · 그림 판 줄은 아님(AV-D16 · LR-D65 보강)', async () => {
  installFigma();
  const unit = (k) => ['GROUP', `u${k}`, 'Group', k * 50, 0, 40, 40, {}, [['FRAME', `u${k}f`, 'Frame', k * 50, 0, 40, 40, { r: 20 }, [['RECTANGLE', `u${k}i`, 'img', 0, 0, 40, 40, { f: 'I' }]]], ['ELLIPSE', `u${k}d`, 'Ellipse', k * 50 + 30, 30, 10, 10, { f: 'S' }]]];
  const tile = (k) => avGroup(`t${k}`, 0).map((v, i) => (i === 3 ? k * 60 : v));
  const root = dtScreen([['FRAME', 'c', 'Frame 2', 0, 0, 600, 200, { f: 'S', r: 8 }, [
    ['FRAME', 'ar', 'Frame 4', 0, 0, 190, 40, { l: 'H' }, [0, 1, 2, 3].map(unit)],
    ['FRAME', 'tr', 'Frame 5', 0, 100, 230, 50, { l: 'H' }, [0, 1, 2, 3].map(tile)],
    fcT('t1', 'Name', 400, 10), fcT('t2', 'Desc', 400, 40)]]]);
  avPaint(root, 5);
  const r = await avRun(root);
  assert.equal(r.role('ar'), 'avatar-group');
  assert.deepEqual(['u0', 'u0f', 'u0i', 'u0d'].map((id) => r.after.get(id)), ['Avatar', 'Image', 'Image', 'Status']);
  assert.notEqual(r.role('tr'), 'avatar-group');
  assert.equal(r.role('t0a'), 'icon');
});

test('B.93 — 한글 힌트 · Leaf CRM 타일 Icon · 칸 안 큰 아바타 · legacy(ⓔ (다) · AV-D15 · LR-D62 → ⓔ)', async () => {
  installFigma();
  const r = await avRun(dtScreen([['FRAME', 'c', 'Frame 2', 0, 0, 600, 300, { f: 'S', r: 8 }, [
    ['FRAME', 'kh', '프로필 아바타', 0, 0, 100, 100, { r: 50 }, [['RECTANGLE', 'khI', 'img', 0, 0, 100, 100, { f: 'I' }]]],
    ['GROUP', 'lf', 'Icon', 150, 0, 46, 46, {}, [['RECTANGLE', 'lfb', 'Rectangle 283', 150, 0, 46, 46, { f: 'S', r: 6 }],
      ['FRAME', 'lfl', 'leaf', 162, 12, 23, 23, {}, [0, 1, 2, 3].map((k) => ['VECTOR', `lflv${k}`, 'Vector', 2 + k, 2 + k, 18, 18, { f: 'S' }])]]],
    fcT('t1', 'Name', 400, 10), fcT('t2', 'Desc', 400, 40)]]]));
  assert.equal(r.after.get('kh'), 'Avatar');
  assert.equal(r.after.get('khI'), 'Image');
  assert.equal(r.role('lf'), 'icon');
  assert.equal(r.nodes.some((n) => n.id === 'lfb' && n.role === 'background'), false);
  // 칸 안 80 사진 + 12 점 — LR-D62(24–64)가 아니면 ⓔ
  const big = (id, y) => ['GROUP', `${id}x`, 'Group 5', 0, y - 15, 80, 80, {}, [['RECTANGLE', `${id}xp`, 'photo', 0, y - 15, 80, 80, { f: 'I', r: 8 }], ['ELLIPSE', `${id}xd`, 'Ellipse', 68, y + 53, 12, 12, { f: 'S' }]]];
  const rc = await avRun(avTable(big));
  assert.equal(rc.role('k0c0'), 'cell');
  assert.equal(rc.role('k0c0x'), 'avatar');
  assert.equal(rc.after.get('k0c0xd'), 'Status');
  // legacy — 판정 없음
  const lg = await avRun(b93Main(), 'legacy');
  assert.notEqual(lg.role('out'), 'avatar');
  assert.notEqual(lg.after.get('act'), 'Status');
});

test('B.93 — 열만 골라도 표 맥락: Col 1만 고름 = 표째(Column 1 · HeaderCell · Cell · 칸 안 그림 아바타 Avatar) · 둘째 열 Column 2 · 부모가 표가 아니면 이어받지 않음(LR-D67 · AV-D17)', async () => {
  installFigma();
  const whole = await avRun(avTable(avGroup));
  const root = b93Link(avTable(avGroup), null);
  const col = await avRun(dtFind(root, 'k0'));
  assert.equal(col.after.get('k0'), 'Column 1');
  assert.equal(col.role('k0'), 'table-column');
  assert.equal(col.role('k0h'), 'header-cell');
  for (const id of ['k0c0', 'k0c1', 'k0c0a', 'k0c0ab', 'k0c0ai']) {
    assert.equal(col.role(id), whole.role(id), id);
    assert.equal(col.after.get(id), whole.after.get(id), id);
  }
  assert.equal(col.role('k0c0a'), 'avatar');
  assert.equal(col.after.get('k0c0ai'), 'Image');
  const c2 = await avRun(dtFind(b93Link(avTable(avGroup), null), 'k1'));
  assert.equal(c2.after.get('k1'), 'Column 2');
  // 부모 링크가 없거나(맥락 없음) 부모가 표가 아니면 표 밖 — 칸 안 [판 + 그림]은 Icon
  const lone = await avRun(dtFind(avTable(avGroup), 'k0'));
  assert.notEqual(lone.role('k0'), 'table-column');
  assert.equal(lone.role('k0c0a'), 'icon');
});

/* ---------- 아바타 줄 · More (IA v4 §4.4 "아바타 줄 · More" LR-D64 · LR-D65 · B.92 보강) ---------- */
/** 이니셜 묶음 34 [뒤판 원 · 감싸개 › 글자]. */
const agIni = (id, x, t = 'A') => ['GROUP', id, 'Item', x, 0, 34, 34, {}, [['RECTANGLE', `${id}b`, 'Rectangle 282', x, 0, 34, 34, { f: 'S', r: 30 }], ['FRAME', `${id}w`, 'Frame 13', x + 12, 10, 9, 15, { l: 'V' }, [fcT(`${id}t`, t, 0, 0, 9, 15)]]]];
const agPh = (id, x) => ['RECTANGLE', id, '150-24 1', x, 0, 34, 34, { f: 'I', r: 30 }];
/** Craft Clients 카드(실제 구조) — Text · Avatars [이니셜 · 사진 · +42] · Buttons. */
const agCard = (avKids, avName = 'Avatars') => dtScreen([['FRAME', 'grid', 'Frame 1', 0, 0, 1200, 800, {}, [
  ['FRAME', 'card', 'Item 2', 0, 0, 353, 250, { f: 'S', r: 12 }, [
    ['GROUP', 'tx', 'Text', 30, 23, 288, 74, {}, [['FRAME', 'tv', 'Value', 30, 23, 39, 40, { l: 'H' }, [fcT('tvt', '49', 0, 0, 39, 40)]], ['FRAME', 'tt', 'Texrt', 30, 67, 288, 30, { l: 'H' }, [fcT('ttt', 'Craft Clients', 0, 0, 288, 30)]]]],
    ['GROUP', 'avs', avName, 30, 120, 226, 34, {}, avKids],
    ['GROUP', 'bts', 'Buttons', 30, 184, 169, 34, {}, [['FRAME', 'b1', 'Btn 1 Blue', 30, 184, 88, 34, { f: 'S', r: 6, l: 'H' }, [['FRAME', 'b1t', 'Text', 16, 10, 56, 14, { l: 'H' }, [fcT('b1tt', 'All Clients', 0, 0, 56, 14)]]]], ['FRAME', 'b2', 'Frame 19', 142, 194, 57, 14, { l: 'H' }, [fcT('b2t', 'Invite New', 0, 0, 57, 14)]]]]]],
  ['FRAME', 'card2', 'Item 3', 400, 0, 353, 250, { f: 'S', r: 12 }, [fcT('x1', 'a', 0, 0), fcT('x2', 'b', 0, 30)]]]]]);
const agKids = () => [agIni('i1', 30, 'A'), agPh('p1', 54), agPh('p2', 78), agPh('p3', 102), agIni('i2', 126, 'S'), agPh('p4', 150), agIni('i3', 174, 'P'), agPh('p5', 198), agIni('mo', 222, '+42')];

test('B.92 보강 — 아바타 줄: Craft Clients 카드 AvatarGroup › Avatar › Initials · More › Count · 번호 당김 · 멱등(LR-D63 · LR-D64 · LR-D65 · AV-D9–AV-D11)', async () => {
  installFigma();
  const root = agCard(agKids());
  const { after, role } = await avRun(root);
  assert.equal(after.get('avs'), 'AvatarGroup'); // 지금 Group 2
  assert.equal(role('avs'), 'avatar-group');
  for (const id of ['i1', 'i2', 'i3']) {
    assert.equal(after.get(id), 'Avatar'); // 지금 Item N(AV-D9)
    assert.equal(after.get(`${id}w`), 'Initials'); // 지금 Stack
    assert.equal(after.get(`${id}b`), 'Background');
  }
  for (const id of ['p1', 'p2', 'p3', 'p4', 'p5']) assert.equal(after.get(id), 'Avatar'); // 번호 없음
  assert.equal(after.get('mo'), 'More'); // 지금 Item 1
  assert.equal(after.get('mow'), 'Count'); // AV-D10
  assert.equal(after.get('mot'), undefined); // 글자는 그대로
  assert.equal(after.get('tx'), 'Group 1');
  assert.equal(after.get('bts'), 'Group 2'); // 지금 Group 3 — Avatars가 Group에서 빠져 번호가 당겨짐
  // 멱등
  const ren = (n) => { if (after.get(n.id)) n.name = after.get(n.id); (n.children ?? []).forEach(ren); };
  ren(root);
  const again = await avRun(root);
  assert.deepEqual(['avs', 'i1', 'i1w', 'mo', 'mow', 'p1'].filter((id) => again.after.get(id)), []);
  // 이름 "Avatar List" — 덮어쓰기 1(list → CardList)을 건너뛰고 AvatarGroup
  assert.equal((await avRun(agCard(agKids(), 'Avatar List'))).after.get('avs'), 'AvatarGroup');
  // 줄 안 사각 사진은 맥락 통과로 Thumbnail 그대로(카드 맥락)
  const sq = await avRun(agCard([...agKids(), ['RECTANGLE', 'sq', 'img', 246, 0, 34, 34, { f: 'I', r: 4 }]]));
  assert.equal(sq.after.get('avs'), 'AvatarGroup');
  assert.equal(sq.after.get('sq'), 'Thumbnail');
});

test('B.92 보강 — More 모양 · 칸 안 아바타 줄 · list 줄 자식: (나) 둥근 채운 칸 · 오토레이아웃 글자 칸 · 칸 안 줄 Cell 그대로(LR-D64 · LR-D65)', async () => {
  installFigma();
  // (나) 둥근 채운 FRAME + 감싸개 › "+5" → More › Count, 오토레이아웃 + 글자가 바로 든 칸(① button) → More
  const n1 = ['FRAME', 'n1', 'Frame 5', 246, 0, 34, 34, { f: 'S', r: 17 }, [['FRAME', 'n1w', 'Frame 6', 8, 9, 18, 15, { l: 'V' }, [fcT('n1t', '+5', 0, 0, 18, 15)]]]];
  const r1 = await avRun(agCard([agPh('p1', 30), agPh('p2', 54), agPh('p3', 78), n1]));
  assert.equal(r1.after.get('n1'), 'More');
  assert.equal(r1.after.get('n1w'), 'Count');
  const n2 = ['FRAME', 'n2', 'Frame 5', 102, 0, 34, 34, { f: 'S', r: 17, l: 'H' }, [fcT('n2t', '+12', 8, 9, 18, 15)]];
  const r2 = await avRun(agCard([agPh('p1', 30), agPh('p2', 54), agPh('p3', 78), n2]));
  assert.equal(r2.after.get('n2'), 'More');
  assert.equal(r2.after.get('n2t'), undefined); // 직속 글자는 그대로
  // 칸 안 [원 사진 셋] 줄 → AvatarGroup, 칸은 Cell 그대로
  const row = (id, y) => ['GROUP', `${id}g`, 'Group 8', 0, y + 8, 90, 34, {}, [0, 1, 2].map((k) => ['ELLIPSE', `${id}g${k}`, 'photo', k * 28, y + 8, 34, 34, { f: 'I' }])];
  const rc = await avRun(avTable(row));
  assert.equal(rc.role('k0c0'), 'cell');
  assert.equal(rc.after.get('k0c0g'), 'AvatarGroup');
  assert.equal(rc.after.get('k0c0g0'), 'Avatar');
});

test('B.92 보강 — 아바타 줄 · More 오판 막기: 곁 아바타 없는 +12 · 알림 배지 · 아이콘 타일 줄 · 아바타 하나 줄 · 세로 목록 · 숫자 글자 · legacy(LR-D64 · LR-D65)', async () => {
  installFigma();
  // 곁이 사각 사진인 "+12" → More 아님, 사각 사진 줄 → AvatarGroup 아님
  const sqRow = await avRun(agCard([['RECTANGLE', 's1', 'img', 30, 0, 34, 34, { f: 'I', r: 4 }], ['RECTANGLE', 's2', 'img', 70, 0, 34, 34, { f: 'I', r: 4 }], agIni('mo', 110, '+12')]));
  assert.notEqual(sqRow.after.get('avs'), 'AvatarGroup');
  assert.notEqual(sqRow.role('mo'), 'more');
  // 알림 배지 "+3"(18) → 그대로
  const bd = await avRun(agCard([agPh('p1', 30), agPh('p2', 54), ['GROUP', 'bd', 'Group 9', 80, 0, 18, 18, {}, [['ELLIPSE', 'bdb', 'Ellipse', 80, 0, 18, 18, { f: 'S' }], fcT('bdt', '+3', 83, 2, 12, 14)]]]));
  assert.notEqual(bd.role('bd'), 'more');
  // "42"(+ 없음) → More 아님
  const nn = await avRun(agCard([agPh('p1', 30), agPh('p2', 54), agIni('mo', 78, '42')]));
  assert.notEqual(nn.role('mo'), 'more');
  // 아이콘 타일 줄
  const tile = (id, x) => ['GROUP', id, 'Group 5', x, 0, 34, 34, {}, [['RECTANGLE', `${id}b`, 'Rectangle', x, 0, 34, 34, { f: 'S', r: 8 }], ['FRAME', `${id}i`, 'icon', x + 7, 7, 20, 20, {}, [['VECTOR', `${id}iv`, 'Vector', 2, 2, 16, 16, { f: 'S' }]]]]];
  assert.notEqual((await avRun(agCard([tile('t1', 30), tile('t2', 70), tile('t3', 110)]))).after.get('avs'), 'AvatarGroup');
  // 아바타 하나 + 글자 둘 줄 → 아님
  const one = await avRun(agCard([agPh('p1', 30), fcT('on', 'John Doe', 70, 0, 100, 16), fcT('od', '2 days ago', 70, 18, 100, 16)]));
  assert.notEqual(one.after.get('avs'), 'AvatarGroup');
  // 세로로 쌓은 아바타 셋 → 한 가로 줄 아님
  const vert = dtScreen([['FRAME', 'c', 'Frame 2', 0, 0, 300, 300, { f: 'S', r: 8 }, [['GROUP', 'vl', 'Group 3', 10, 10, 34, 130, {}, [agPh('v1', 10), agPh('v2', 10), agPh('v3', 10)].map((k, i) => { k[4] = 10 + i * 48; return k; })], fcT('t1', 'Team', 100, 10)]]]);
  assert.notEqual((await avRun(vert)).after.get('vl'), 'AvatarGroup');
  // legacy — 판정 없음
  const lg = await avRun(agCard(agKids()), 'legacy');
  assert.notEqual(lg.after.get('avs'), 'AvatarGroup');
  assert.notEqual(lg.after.get('mo'), 'More');
});

/* ---------- B.94 LR-D68 — 인스턴스 · 컴포넌트 메인 이름으로 역할 기록(ia-v4 §4.4 "인스턴스 · 컴포넌트 역할 기록") ---------- */
const b94Comp = (name, extra = {}) => ({ type: 'COMPONENT', id: `m:${name}`, name, visible: true, children: [], ...extra });
const b94Variant = (setName, vName = 'Size=L, State=Default') => {
  const set = { type: 'COMPONENT_SET', id: `s:${setName}`, name: setName, visible: true, children: [] };
  const v = { type: 'COMPONENT', id: `v:${setName}`, name: vName, variantProperties: { Size: 'L', State: 'Default' }, parent: set, visible: true, children: [] };
  set.children.push(v);
  return v;
};
let b94Seq = 0;
const b94Inst = (name, main, pd, extra = {}) => {
  const id = `i${b94Seq++}`;
  return withPd({ type: 'INSTANCE', id, name, visible: true, x: 0, y: 0, width: 80, height: 32, fills: [], strokes: [], children: [{ type: 'TEXT', id: `${id}t`, name: 'Label', characters: 'x' }], getMainComponentAsync: async () => main, ...extra }, pd);
};
const b94Run = async (kids, opts = {}) => {
  const root = { type: 'FRAME', id: 'root', name: 'Frame 1', visible: true, x: 0, y: 0, width: 400, height: 400, layoutMode: 'VERTICAL', fills: [], strokes: [], children: kids };
  kids.forEach((k, i) => { k.parent = root; k.y = i * 40; });
  const r = await renameSelection([root], { apply: false, maxDepth: 8, strategy: 'layer-renamer', ...opts });
  return { ...r, node: (n) => r.nodes.find((x) => x.id === n.id) };
};

test('B.94 mainNameRole — 출력 역할 어휘 한 낱말(구조 역할 제외)만', () => {
  for (const [name, role] of [['Button', 'button'], ['checkbox', 'checkbox'], ['Icon', 'icon'], ['Avatar', 'avatar'], ['CARD', 'card'], ['(Button)', 'button'], ['Button ✨', 'button']]) assert.equal(mainNameRole(name), role, name);
  for (const name of ['Button 2', 'Primary Button', 'ButtonGroup', 'SearchBar', 'Button/Primary', 'Icons/24/arrow', '버튼', '🔘', 'Toast', 'Btn', 'Tooltip', 'Title', 'Sidebar', 'Row', 'Container', 'Wrapper', 'Media', 'Shape', '']) assert.equal(mainNameRole(name), null, name);
});

test('B.94 LR-D68 — 판정: 변형은 세트 이름 · 인스턴스 이름은 보지 않음 · 한 낱말 아님은 없음 · 이름 · keep · 안쪽 그대로', async () => {
  installFigma();
  const save = b94Inst('Save', b94Variant('Button'));
  const card = b94Inst('Card', b94Comp('Checkbox'));
  const arrow = b94Inst('arrow', b94Comp('Icons/24/arrow'));
  const grp = b94Inst('Group', b94Comp('ButtonGroup'));
  const ko = b94Inst('Button', b94Comp('버튼')); // 인스턴스 이름 Button이어도 메인이 버튼(한글)이면 없음
  const ttl = b94Inst('Title', b94Comp('Title'));
  const r = await b94Run([save, card, arrow, grp, ko, ttl]);
  assert.equal(r.node(save).role, 'button');
  assert.equal(r.node(card).role, 'checkbox');
  for (const n of [arrow, grp, ko, ttl]) {
    assert.equal(r.node(n).role, undefined, n.name);
    assert.equal(r.node(n).clearRole, undefined, n.name);
  }
  for (const n of [save, card, arrow]) {
    assert.equal(r.node(n).keep, 'instance');
    assert.equal(r.node(n).after, undefined);
    assert.ok(!r.nodes.some((x) => x.id === `${n.id}t`), '안쪽은 내려가지 않음');
  }
  assert.ok(!r.changes.some((c) => [save.id, card.id].includes(c.id)));
});

test('B.94 LR-D68 — 지우기 · 못 읽으면 판정 안 함 · 숨김 · 잠김 · 세트 · 고른 변형', async () => {
  installFigma();
  const hero = b94Inst('Hero', b94Comp('Hero Banner'), { dsRole: 'button' });
  const plain = b94Inst('Plain', b94Comp('Hero Banner')); // 남은 값 없음 → 아무것도
  const nul = b94Inst('Gone', null, { dsRole: 'button' });
  const thr = b94Inst('Err', null, { dsRole: 'button' }, { getMainComponentAsync: async () => { throw new Error('x'); } });
  const orphan = b94Variant('Button');
  orphan.parent = null; // 변형인데 세트를 못 읽음 — 변형 이름으로 지우지 않음
  const noSet = b94Inst('NoSet', orphan, { dsRole: 'button' });
  const hid = b94Inst('Hid', b94Comp('Button'), { dsRole: 'card' }, { visible: false });
  const lck = b94Inst('Lck', b94Comp('Hero Banner'), { dsRole: 'card' }, { locked: true });
  const r = await b94Run([hero, plain, nul, thr, noSet, hid, lck]);
  assert.equal(r.node(hero).clearRole, true);
  assert.equal(r.node(hero).role, undefined);
  for (const n of [plain, nul, thr, noSet, hid, lck]) {
    assert.equal(r.node(n).role, undefined, n.name);
    assert.equal(r.node(n).clearRole, undefined, n.name);
  }
  assert.equal(r.node(hid).keep, 'instance');
  // 세트 · 단일 컴포넌트 · 세트 안 변형을 고름
  const set = b94Variant('Avatar').parent;
  const single = b94Comp('Badge', { x: 0, y: 0, width: 40, height: 20 });
  Object.assign(set, { x: 0, y: 0, width: 100, height: 100 });
  const r2 = await b94Run([set, single]);
  assert.equal(r2.node(set).role, 'avatar');
  assert.equal(r2.node(set).keep, 'component');
  assert.ok(!r2.nodes.some((x) => x.id === 'v:Avatar'), '세트 안 변형은 보지 않음');
  assert.equal(r2.node(single).role, 'badge');
  const v = b94Variant('Chip');
  const r3 = await renameSelection([v], { apply: false, maxDepth: 8, strategy: 'layer-renamer' });
  assert.equal(r3.nodes.find((x) => x.id === v.id).role, 'chip');
});

test('B.94 LR-D68 — 적용(apply:true): 이름 그대로 · dsRole 기록 · 지우기, legacy는 그대로', async () => {
  installFigma();
  const save = b94Inst('Save', b94Variant('Button'));
  const hero = b94Inst('Hero', b94Comp('Hero Banner'), { dsRole: 'button' });
  await b94Run([save, hero], { apply: true });
  assert.equal(save.name, 'Save');
  assert.equal(save._pd.get('dsRole'), 'button');
  assert.equal(hero._pd.get('dsRole'), '');
  const lg = b94Inst('Save', b94Variant('Button'));
  const lh = b94Inst('Hero', b94Comp('Hero Banner'), { dsRole: 'button' });
  await b94Run([lg, lh], { apply: true, strategy: 'legacy' });
  assert.equal(lg._pd.get('dsRole') ?? '', '');
  assert.equal(lh._pd.get('dsRole'), 'button');
});

test('B.94 code.ts RENAME_APPLY — clearRole 항목은 역할을 지우고 이름에서 되읽지 않는다', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  const inst = withPd({ type: 'INSTANCE', id: 'pi', name: 'Primary Button', visible: true, children: [], parent: { type: 'PAGE' } }, { dsRole: 'card' });
  registerNodes(figma, [inst]);
  await p.send({ type: 'RENAME_APPLY', items: [{ id: 'pi', before: 'Primary Button', after: 'Primary Button', clearRole: true }], reqId: 1 });
  assert.equal(inst.name, 'Primary Button');
  assert.equal(inst._pd.get('dsRole'), '', '`button`으로 되읽지 않음');
  await p.send({ type: 'RENAME_APPLY', items: [{ id: 'pi', before: 'Primary Button', after: 'Primary Button', role: 'button' }], reqId: 2 });
  assert.equal(inst._pd.get('dsRole'), 'button');
});

test('B.94 scanTextStyles — 역할을 기록한 인스턴스에서 label 탐색이 멈춘다(Button 안 Icon 인스턴스 글자는 UI 아님)', async () => {
  installFigma();
  const node = (type, id, role, children = []) => {
    const n = { type, id, name: id, visible: true, children, getPluginData: (k) => (k === 'dsRole' && role ? role : '') };
    for (const c of children) c.parent = n;
    return n;
  };
  const tIcon = { ...tsText('inIcon', 16), getPluginData: () => '' };
  const tBtn = { ...tsText('inBtnInst', 16), getPluginData: () => '' };
  const page = { type: 'PAGE', id: 'page', getPluginData: () => '' };
  const frame = node('FRAME', 'card', 'card', [node('FRAME', 'btn', 'button', [node('INSTANCE', 'ic', 'icon', [tIcon])]), node('INSTANCE', 'bi', 'button', [tBtn])]);
  frame.parent = page;
  const { samples } = await scanTextStyles([frame]);
  const ui = Object.fromEntries(samples.map((s) => [s.id, s.uiRole]));
  assert.deepEqual(ui, { inIcon: false, inBtnInst: true });
});

/* ---------- 표 줄 안 글자 버튼 칸 (IA v4 §4.4 LR-D69 · TC-D1–TC-D4 · B.95) ---------- */
/** 실기 표 칸 모양 — 오토레이아웃 · 모서리 0 · 채움 · 선 없음 · 좌우 여백 6 · 글자 하나. */
const b95Pad = (n, p = 6) => { n.paddingLeft = p; n.paddingRight = p; n.paddingTop = 0; n.paddingBottom = 0; return n; };
const b95Cell = (id, t, x, w = 160, h = 44) => ['FRAME', id, 'Frame', x, 0, w, h, { l: 'H' }, [fcT(`${id}t`, t, 6, (h - 20) / 2, Math.min(100, w - 12), 20)]];
const b95Table = (cell = b95Cell, rows = [['Name', 'Email', 'Role', 'Status'], ['Kim', 'k@a.io', 'Admin', 'Active'], ['Lee', 'l@a.io', 'Editor', 'Invited'], ['Park', 'p@a.io', 'Viewer', 'Active']]) => {
  const t = fcDec(['FRAME', 'tb', 'Frame 10', 40, 40, 640, rows.length * 44, { l: 'V', r: 8, s: 1 }, rows.map((ts, i) => dtRow(i ? `tbr${i}` : 'tbh', i * 44, ts, i === 0, cell))]);
  for (const r of t.children) for (const c of r.children) if (c.type === 'FRAME' && c.layoutMode) b95Pad(c);
  return t;
};
const b95Root = (table) => { const r = dtScreen([]); r.children = [table]; return r; };

test('B.95 LR-D69 — 표 줄 · 머리 줄의 글자 버튼(A2) 칸은 Cell N(지금 Button) · 이름 힌트는 보지 않음 · 멱등', async () => {
  installFigma();
  const root = b95Root(b95Table());
  const { after, nodes } = await lrAfter(root);
  const role = (id) => nodes.find((n) => n.id === id)?.role;
  assert.equal(after.get('tb'), 'Table');
  assert.deepEqual(['tbh', 'tbr1', 'tbr2', 'tbr3'].map((id) => after.get(id)), ['HeaderRow', 'Row 1', 'Row 2', 'Row 3']);
  assert.deepEqual([0, 1, 2, 3].map((i) => after.get(`tbr1c${i}`)), ['Cell 1', 'Cell 2', 'Cell 3', 'Cell 4']);
  assert.deepEqual([0, 1, 2, 3].map((i) => after.get(`tbhc${i}`)), ['Cell 1', 'Cell 2', 'Cell 3', 'Cell 4']);
  assert.equal(role('tbr1c0'), 'cell');
  // 멱등
  const map = new Map(nodes.map((n) => [n.id, n.after]));
  const ren = (n) => { if (map.get(n.id)) n.name = map.get(n.id); (n.children ?? []).forEach(ren); };
  ren(root);
  assert.deepEqual([...(await lrAfter(root)).after.keys()].filter((id) => id.startsWith('tb')), []);
  // 이름 힌트 Button인 A2 칸도 Cell N(LR-D2)
  const named = b95Table();
  named.children[1].children[2].name = 'Button';
  assert.equal((await lrAfter(b95Root(named))).after.get('tbr1c2'), 'Cell 3');
});

test('B.95 LR-D69 — 덮는 칸 · 그대로인 칸: 작은 글자 칩(TC-D4) · 알약 칩 · 진짜 버튼 · 힌트만 · 선만 · 글자 + 꺾쇠', async () => {
  installFigma();
  const t = b95Table();
  const r1 = t.children[1].children;
  // ⓐ 높이 28 이하 · 글자 하나뿐(아이콘 없음) A2 칸 — 지금 Chip(LR-D9) → Cell N
  Object.assign(r1[0], { height: 24, y: 10 }); r1[0].children[0].y = 2;
  // ⓑ 둥근 채움 알약(isButtonLike 칩) — Chip 그대로
  Object.assign(r1[1], { height: 24, y: 10, cornerRadius: 12, fills: [{ type: 'SOLID', visible: true, color: { r: 0.9, g: 0.9, b: 0.9 } }] }); r1[1].children[0].y = 2;
  // ⓒ 진짜 버튼(모서리 6 · 채움 · 높이 32) — Button 그대로
  Object.assign(r1[2], { height: 32, y: 6, cornerRadius: 6, fills: [{ type: 'SOLID', visible: true, color: { r: 0.2, g: 0.4, b: 1 } }] }); r1[2].children[0].y = 6;
  // ⓓ 선만(모서리 0) · 여백 0 — A2(선) → Cell N
  Object.assign(r1[3], { strokes: [{ type: 'SOLID', visible: true }] }); b95Pad(r1[3], 0);
  const r2 = t.children[2].children;
  // ⓔ 이름 힌트만 button(여백 0 · 채움 · 선 없음 — A2 아님) — Button 그대로
  b95Pad(r2[0], 0); r2[0].name = 'Button';
  // ⓕ 글자 + 꺾쇠 아이콘 · 여백 0 · 채움 없음 — A2(아이콘) → Cell N
  b95Pad(r2[1], 0); r2[1].children.push(fcDec(['FRAME', 'tbr2c1i', 'chevron', 120, 14, 16, 16, {}, [fcV('tbr2c1v', 5, 3, 6, 10)]]));
  const { after, nodes } = await lrAfter(b95Root(t));
  const role = (id) => nodes.find((n) => n.id === id)?.role;
  assert.equal(after.get('tb'), 'Table');
  assert.equal(after.get('tbr1c0'), 'Cell 1'); // TC-D4
  assert.equal(role('tbr1c0'), 'cell');
  assert.equal(after.get('tbr1c1'), 'Chip');
  assert.equal(after.get('tbr1c2'), 'Button');
  assert.equal(after.get('tbr1c3'), 'Cell 2');
  assert.equal(after.has('tbr2c0'), false); // 이름 Button 그대로
  assert.equal(role('tbr2c0'), 'button');
  assert.equal(after.get('tbr2c1'), 'Cell 1');
  assert.equal(after.get('tbr2c2'), 'Cell 2');
});

test('B.95 LR-D69 — 표 밖 글자 버튼 · 열 표 · legacy는 그대로', async () => {
  installFigma();
  // 표 밖 — 같은 모양 칸을 담은 한 줄(표 아님)은 Button 그대로
  const solo = fcDec(['FRAME', 'bar', 'Frame 5', 40, 40, 320, 44, { l: 'H' }, [b95Cell('bx0', 'Save', 0), b95Cell('bx1', 'Cancel', 160)]]);
  for (const c of solo.children) b95Pad(c);
  const s = await lrAfter(b95Root(solo));
  assert.equal(s.after.get('bx0'), 'Button');
  // 열 중심 표(LR-D61) — 동작 열의 A2 글자 칸(모서리 0 · 채움 없음 · 여백 6)은 Button 그대로(열 갈래는 LR-D69 밖)
  const w = fcDec(ctWidget([ctHead, ctBg(), ...[0, 1, 2, 3, 4].map((i) => ctCol(`c${i}`, i * 170)), ['FRAME', 'c5', 'Frame', 870, 70, 92, 300, {}, Array.from({ length: 4 }, (_, k) =>
    ['FRAME', `c5b${k}`, 'Frame', 0, 45 + k * 60, 92, 34, { l: 'H' }, [fcT(`c5b${k}t`, 'View', 6, 7, 52, 20)]])]]));
  for (const c of w.children[7].children) b95Pad(c);
  const cr = await lrAfter(b95Root(w));
  assert.equal(cr.after.get('c5'), 'Column 6');
  assert.deepEqual([0, 1, 2, 3].map((k) => cr.after.get(`c5b${k}`)), ['Button', 'Button', 'Button', 'Button']);
  // legacy — 표 판정(LR-D56)이 없어 칸 덮기도 없음
  const lg = await renameSelectionCore([b95Root(b95Table())], { apply: false, maxDepth: 8, strategy: 'legacy' });
  const lgRole = (id) => lg.nodes.find((n) => n.id === id)?.role;
  assert.notEqual(lgRole('tbr1c0'), 'cell');
  assert.equal(lg.nodes.some((n) => n.role === 'cell' || n.role === 'table'), false);
});

test('B.95 LR-D69 — 적용하면 칸 dsRole cell · 표 칸 글자는 label 표본에서 빠진다(scanTextStyles)', async () => {
  installFigma();
  const pd = new Map();
  const withPd = (n) => {
    n.getPluginData = (k) => pd.get(n.id)?.[k] ?? '';
    n.setPluginData = (k, v) => pd.set(n.id, { ...(pd.get(n.id) ?? {}), [k]: v });
    for (const c of n.children ?? []) { c.parent = n; withPd(c); }
    return n;
  };
  const t = b95Table();
  const root = withPd(b95Root(t));
  await renameSelectionCore([root], { apply: true, maxDepth: 8 });
  assert.equal(pd.get('tb').dsRole, 'table');
  assert.equal(pd.get('tbr1c0').dsRole, 'cell'); // 지금 button
  const txt = t.children[1].children[0].children[0];
  Object.assign(txt, { fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'PIXELS', value: 18 }, letterSpacing: { unit: 'PIXELS', value: 0 }, textStyleId: '' });
  root.parent = { type: 'PAGE', id: 'page', getPluginData: () => '' };
  const { samples } = await scanTextStyles([txt]);
  assert.equal(samples[0].uiRole, false); // cell · table-row는 어휘 밖 → table(UI 아님)에서 멈춤
});

/* ---------- 가로 필드 · 글자 꺾쇠 (IA v4 §4.4 LR-D70 · LR-D71 · IF-D1–IF-D6 · B.96) ---------- */
const B96W = [{ type: 'SOLID', visible: true, color: { r: 1, g: 1, b: 1 } }];
const B96G = [{ type: 'SOLID', visible: true, color: { r: 0.2, g: 0.2, b: 0.2 } }];
const B96O = [{ type: 'SOLID', visible: true, color: { r: 0.94, g: 0.44, b: 0.13 } }];
const b96T = (id, c, x, y, w, h) => ({ type: 'TEXT', id, name: c, characters: c, x, y, width: w, height: h, fills: B96G, visible: true, fontSize: 12 });
const b96F = (id, name, x, y, w, h, kids, ex = {}) => ({ type: 'FRAME', id, name, x, y, width: w, height: h, layoutMode: 'HORIZONTAL', paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, fills: [], strokes: [], cornerRadius: 0, visible: true, children: kids, ...ex });
const b96Box = (id, name, x, w, kids, ex = {}) => b96F(id, name, x, 0, w, 28, kids, { paddingLeft: 10, paddingRight: 10, paddingTop: 6, paddingBottom: 6, fills: B96W, strokes: B96G, strokeWeight: 1, cornerRadius: 2, ...ex });
/** 실기 필터 줄(blk-process) — real이면 실기 이름(cmp-button · con-wrap · body · cmp-text-group). */
const b96Bar = (real = false) => {
  const n = (r, d) => (real ? r : d);
  const sel = (id, x, w, t) => b96Box(id, n('cmp-text-group', 'Frame'), x, w, [b96T(`${id}t`, t, 10, 9, t.length * 10, 11), b96T(`${id}c`, '▾', w - 15, 9, 5, 11)]);
  const proc = b96F('proc', n('blk-process', 'Frame'), 16, 48, 901, 30, [
    b96F('f1', n('cmp-button', 'Frame'), 0, 1, 162, 28, [b96T('f1l', '조회기간 *', 0, 8, 56, 12), b96Box('f1b', n('body', 'Frame'), 62, 100, [b96T('f1t', '2026-06-01', 10, 9, 62, 11)])]),
    b96T('tilde', '~', 178, 10, 8, 11),
    b96F('f2', n('con-wrap', 'Frame'), 202, 1, 100, 28, [b96Box('f2b', n('body', 'Frame'), 0, 100, [b96T('f2t', '2026-06-30', 10, 9, 62, 11)])]),
    b96F('f3', n('cmp-button-02', 'Frame'), 318, 1, 119, 28, [b96T('f3l', '채널', 0, 8, 23, 12), sel('f3b', 29, 90, '전체')]),
    b96F('f4', n('cmp-button-03', 'Frame'), 453, 1, 162, 28, [b96T('f4l', '진행상태', 0, 8, 46, 12), sel('f4b', 52, 110, '정상+보완')]),
    b96F('f5', n('cmp-button-04', 'Frame'), 631, 1, 174, 28, [b96T('f5l', '이어하기여부', 0, 8, 68, 12), sel('f5b', 74, 100, '전체')]),
    b96F('go', n('cmp-button-05', 'Frame'), 821, 0, 80, 30, [b96T('got', '조회', 30, 10, 21, 11)], { paddingLeft: 14, paddingRight: 14, paddingTop: 7, paddingBottom: 7, fills: B96O, cornerRadius: 2 }),
  ]);
  const hero = b96F('hero', 'Hero', 0, 0, 1600, 1000, [proc], { layoutMode: 'VERTICAL', fills: B96W });
  for (const walk of [hero]) (function par(p) { for (const c of p.children ?? []) { c.parent = p; par(c); } })(walk);
  hero.parent = { type: 'PAGE', id: 'page' };
  return hero;
};
const b96Run = async (root, strategy) => {
  const r = await renameSelectionCore([root], { apply: false, maxDepth: 8, ...(strategy ? { strategy } : {}) });
  return { after: new Map(r.changes.map((c) => [c.id, c.after])), role: (id) => r.nodes.find((x) => x.id === id)?.role };
};

test('B.96 LR-D70 · LR-D71 — 실기 필터 줄: 쌍 Field(번호 없음) · Label · Input · Select · 감싸개 상자 Input · 조회 Button · 줄 그대로', async () => {
  installFigma();
  const { after, role } = await b96Run(b96Bar());
  assert.deepEqual(['f1', 'f3', 'f4', 'f5'].map(role), ['field', 'field', 'field', 'field']);
  assert.deepEqual(['f1', 'f3', 'f4', 'f5'].map((id) => after.get(id)), ['Field', 'Field', 'Field', 'Field']); // IF-D4 번호 없음
  assert.equal(after.get('f1l'), 'Label');
  assert.equal(after.get('f3l'), 'Label');
  assert.equal(role('f1b'), 'input'); // 지금 chip
  assert.equal(after.get('f1b'), 'Input');
  assert.deepEqual(['f3b', 'f4b', 'f5b'].map(role), ['select', 'select', 'select']); // 지금 button — 꺾쇠 글자(LR-D71)
  assert.equal(after.get('f3b'), 'Select');
  assert.equal(role('f2b'), 'input'); // ⓓ 감싸개 안 상자
  assert.equal(after.get('f2'), 'Row'); // 감싸개 판정 그대로 · Row 형제가 하나라 번호 없음
  assert.equal(after.get('go'), 'Button');
  assert.equal(after.has('tilde'), false);
  assert.notEqual(role('proc'), 'button-group');
});

test('B.96 LR-D70 — 실기 이름(cmp-button · body)도: 힌트는 Field 조건을 채울 때만 덮음 · body는 이름 지킴(LR-D7)', async () => {
  installFigma();
  const { after, role } = await b96Run(b96Bar(true));
  assert.deepEqual(['f1', 'f3', 'f4', 'f5'].map(role), ['field', 'field', 'field', 'field']);
  assert.equal(after.get('f1'), 'Field');
  assert.equal(role('f1b'), 'input');
  assert.equal(after.has('f1b'), false); // 이름 body 그대로(LR-D7)
  assert.equal(role('f3b'), 'select');
  assert.equal(after.get('f3b'), 'Select');
  assert.equal(after.get('go'), 'Button'); // cmp-button-05 — Field 아님, 힌트 그대로
  // 조건을 못 채우면(라벨이 상자보다 넓음) 힌트 그대로 Button
  installFigma();
  const h = b96Bar(true);
  const f1 = h.children[0].children[0];
  f1.children[0].width = 120;
  f1.children[1].x = 124; f1.children[1].width = 100; f1.width = 224;
  assert.notEqual((await b96Run(h)).role('f1'), 'field');
});

test('B.96 IF-D6 — 오판 가드: 진한 CTA 상자 · 알약 · 선 없음 · 라벨 넓음 · 긴 라벨 · 자식 3개 · 라벨 오른쪽 · 채운 묶음은 Field 아님 · 옅은 회색은 Field', async () => {
  const pair = (box, label = '이름', lw = 30, lx = 0, extraKids = []) => {
    const f = b96F('p', 'Frame', 0, 0, 240, 32, [b96T('pl', label, lx, 9, lw, 14), box, ...extraKids]);
    return f;
  };
  const run = async (p, wrapEx = {}) => {
    installFigma();
    const root = b96F('root', 'Frame', 0, 0, 600, 200, [Object.assign(p, wrapEx)], { layoutMode: 'VERTICAL' });
    (function par(x) { for (const c of x.children ?? []) { c.parent = x; par(c); } })(root);
    return (await b96Run(root)).role;
  };
  const box = (ex = {}) => b96Box('pb', 'Frame', 40, 160, [b96T('pbt', '값', 10, 9, 20, 11)], { height: 32, ...ex });
  assert.equal((await run(pair(box())))('p'), 'field');
  assert.equal((await run(pair(box({ fills: [{ type: 'SOLID', visible: true, color: { r: 0.93, g: 0.93, b: 0.93 } }] }))))('p'), 'field'); // 옅은 회색
  const cta = await run(pair(box({ fills: B96O })));
  assert.notEqual(cta('p'), 'field'); // 선 있는 진한 CTA
  assert.equal(cta('pb'), 'button');
  assert.notEqual((await run(pair(box({ cornerRadius: 16 }))))('p'), 'field'); // 알약
  assert.notEqual((await run(pair(box({ strokes: [] }))))('p'), 'field'); // 선 없음
  assert.notEqual((await run(pair(box(), '이름', 170)))('p'), 'field'); // 라벨이 상자보다 넓음
  assert.notEqual((await run(pair(box(), '이 항목은 아주 긴 설명 문장이라서 라벨이 아닙니다', 30)))('p'), 'field'); // 25자 넘음
  assert.notEqual((await run(pair(box(), '이름', 30, 0, [b96T('pu', '원', 210, 9, 14, 14)])))('p'), 'field'); // 자식 3개
  assert.notEqual((await run(pair(box({ x: 0 }), '이름', 30, 200)))('p'), 'field'); // 라벨 오른쪽
  assert.notEqual((await run(pair(box()), { fills: B96W }))('p'), 'field'); // 묶음 자신 채움
});

test('B.96 IF-D6 ⑥ · LR-D71 — 표 줄 칸 · ButtonGroup 안은 안 봄 · Field 밖 꺾쇠 버튼 그대로 · v 아님 · 세로 Field 안 꺾쇠 상자 Select · legacy 그대로', async () => {
  // Field 밖 '정렬 ▾' 상자 — Select 아님
  installFigma();
  const sortBtn = b96Box('sb', 'Frame', 0, 120, [b96T('sbt', '정렬', 10, 9, 30, 11), b96T('sbc', '▾', 105, 9, 5, 11)]);
  const r0 = b96F('r0', 'Frame', 0, 0, 600, 100, [sortBtn], { layoutMode: 'VERTICAL' });
  (function par(x) { for (const c of x.children ?? []) { c.parent = x; par(c); } })(r0);
  assert.notEqual((await b96Run(r0)).role('sb'), 'select');
  // 세로 Field 안 꺾쇠 상자 → Select, 영문 v는 아님
  for (const [g, want] of [['▼', 'select'], ['⌄', 'select'], ['∨', 'select'], ['v', null]]) {
    installFigma();
    const vbox = b96Box('vb', 'Frame', 0, 200, [b96T('vbt', '전체', 10, 9, 30, 11), b96T('vbc', g, 185, 9, 6, 11)], { y: 24, height: 32 });
    const vf = b96F('vf', 'Frame', 0, 0, 200, 60, [b96T('vfl', '채널', 0, 0, 30, 16), vbox], { layoutMode: 'VERTICAL' });
    const vr = b96F('vr', 'Frame', 0, 0, 600, 300, [vf], { layoutMode: 'VERTICAL' });
    (function par(x) { for (const c of x.children ?? []) { c.parent = x; par(c); } })(vr);
    const r = await b96Run(vr);
    assert.equal(r.role('vf'), 'field');
    if (want) assert.equal(r.role('vb'), want, g); else assert.notEqual(r.role('vb'), 'select');
  }
  // legacy — 가로 Field 없음
  installFigma();
  const lg = await b96Run(b96Bar(), 'legacy');
  assert.notEqual(lg.role('f1'), 'field');
});

test('B.96 LR-D70 ⓓ — 곁에 Field 없는 감싸개 상자 · 감싸개를 맨 위로 고르면 그대로', async () => {
  installFigma();
  const h = b96Bar();
  const proc = h.children[0];
  proc.children = proc.children.filter((k) => k.id === 'f2' || k.id === 'go');
  assert.notEqual((await b96Run(h)).role('f2b'), 'input');
  installFigma();
  const h2 = b96Bar();
  const wrap = h2.children[0].children[2];
  const r = await renameSelectionCore([wrap], { apply: false, maxDepth: 8 });
  assert.notEqual(r.nodes.find((x) => x.id === 'f2b')?.role, 'input');
});

test('B.96 — 적용하면 라벨 글자가 label 표본에 든다(scanTextStyles — field에서 멈춤)', async () => {
  installFigma();
  const pd = new Map();
  const withPd = (n) => {
    n.getPluginData = (k) => pd.get(n.id)?.[k] ?? '';
    n.setPluginData = (k, v) => pd.set(n.id, { ...(pd.get(n.id) ?? {}), [k]: v });
    for (const c of n.children ?? []) withPd(c);
    return n;
  };
  const h = withPd(b96Bar());
  await renameSelectionCore([h], { apply: true, maxDepth: 8 });
  assert.equal(pd.get('f1').dsRole, 'field');
  const t = h.children[0].children[0].children[0];
  Object.assign(t, { fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'PIXELS', value: 16 }, letterSpacing: { unit: 'PIXELS', value: 0 }, textStyleId: '' });
  h.parent = { type: 'PAGE', id: 'page', getPluginData: () => '' };
  const { samples } = await scanTextStyles([t]);
  assert.equal(samples[0].uiRole, true);
});

test('B.96 IF-D6 ⑥ — 표 줄 칸 안의 [라벨 + 상자]는 가로 Field로 보지 않음(Cell)', async () => {
  installFigma();
  const pairCell = (id, t, x) => ['FRAME', id, 'Frame', x, 0, 160, 44, { l: 'H' }, [fcT(`${id}t`, t, 0, 12, 30, 20), ['FRAME', `${id}b`, 'Frame', 40, 8, 110, 28, { l: 'H', r: 2, s: 1 }, [fcT(`${id}v`, 'v', 8, 4, 20, 20)]]]];
  const t = fcDec(['FRAME', 'tb', 'Frame 10', 40, 40, 640, 176, { l: 'V', r: 8, s: 1 }, [
    dtRow('tbh', 0, ['Name', 'Email', 'Role', 'Status'], true), dtRow('tbr1', 44, ['A', 'B', 'C', 'D'], false, pairCell),
    dtRow('tbr2', 88, ['E', 'F', 'G', 'H'], false, pairCell), dtRow('tbr3', 132, ['I', 'J', 'K', 'L'], false, pairCell)]]);
  const root = dtScreen([]); root.children = [t];
  const { after, nodes } = await lrAfter(root);
  const role = (id) => nodes.find((n) => n.id === id)?.role;
  assert.equal(after.get('tb'), 'Table');
  assert.notEqual(role('tbr1c0'), 'field');
  assert.equal(role('tbr1c0'), 'cell');
  // ButtonGroup 자식은 모두 버튼(isGroupButton)이라 [라벨 + 상자] 쌍이 그 아래 놓이지 않는다 — 가드는 코드에만 둠.
});

/* ================= B.100 — 텍스트 스타일 글자 변수는 켠 속성만 · 굵기 변수(ia-v4 §4.3 · §4.7) ================= */
const B100_ROWS = ['font-family/Inter', 'font-size/16', 'font-size/24', 'font-weight/400', 'font-weight/700', 'line-height/24', 'line-height/32'];
const b100Spec = (extra = {}) => ({ name: 'body/medium', fontSize: 16, lineHeight: 24, letterSpacing: 0, family: 'Inter', style: 'Bold', fontWeight: 700, ...extra });
const b100Style = (figma, name = 'body/medium') => figma._state.textStyles.find((s) => s.name === name);
const b100Glob = (figma) => createTokens([{ name: 'font-family/Inter', category: 'fontFamily', sources: ['fontFamily'], value: 'Inter' }], 16);

test('B.100 추출 — 굵기 토큰 font-weight/{n}(category fontWeight · 자리 없음) · 소수 굵기는 SKIP_FRACTION', () => {
  installFigma();
  const tx = (id, extra) => ({ type: 'TEXT', id, name: id, fills: [], characters: 'Hi', fontSize: 16, fontName: { family: 'Inter', style: 'Bold' }, fontWeight: 700, lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, ...extra });
  const { tokens } = extractFromSelection([tx('a'), tx('b', { fontWeight: 400, fontName: { family: 'Inter', style: 'Regular' } })]);
  const fw = tokens.find((t) => t.name === 'font-weight/700');
  assert.equal(fw?.category, 'fontWeight');
  assert.equal(fw?.value, 700);
  assert.equal(fw?.freeBy, undefined, '레이어 자리 없음');
  assert.ok(tokens.some((t) => t.name === 'font-weight/400'));
  const names = tokens.map((t) => t.name);
  assert.ok(names.indexOf('font-size/16') < names.indexOf('font-weight/400') && names.indexOf('font-weight/700') < names.length, '이름 순서 — font-size 다음');
  // 소수 굵기 — 토큰 없음 · 빈손이면 "소수 값" 사유
  const frac = extractFromSelection([tx('c', { fontWeight: 450.5, fontSize: figma.mixed, fontName: figma.mixed })]);
  assert.ok(!frac.tokens.some((t) => t.category === 'fontWeight'));
  assert.ok(frac.warnings.includes(t('extract.skipFraction')));
});

test('B.100 켠 속성만 — 크기만 켬: 글자 크기 변수만 · 굵기 · 줄 높이 · 글꼴(같은 값 Global 있음)은 붙이지 않음', async () => {
  const figma = installFigma();
  await b100Glob(figma);
  const r = await createSemanticTextStyles([b100Spec()], { varTokens: ['font-size/16'], rowTokens: B100_ROWS });
  const st = b100Style(figma);
  assert.ok(st.boundVariables.fontSize, '글자 크기');
  assert.equal(st.boundVariables.lineHeight, undefined, '줄 높이 끔');
  assert.equal(st.boundVariables.fontFamily, undefined, '글꼴 끔 — 같은 값 Global이 있어도');
  assert.equal(st.boundVariables.fontWeight, undefined, '굵기 끔');
  assert.equal(findVar(figma, 'Global', 'line-height/24'), undefined);
  assert.equal(findVar(figma, 'Global', 'font-weight/700'), undefined);
  assert.deepEqual(r.missing, []);
  assert.equal(r.noRow, undefined);
});

test('B.100 켠 속성만 — 굵기만 켬: Global font-weight/700(FONT_WEIGHT)만 만들고 스타일 굵기에 붙임', async () => {
  const figma = installFigma();
  const r = await createSemanticTextStyles([b100Spec()], { varTokens: ['font-weight/700'], rowTokens: B100_ROWS });
  const st = b100Style(figma);
  const fw = findVar(figma, 'Global', 'font-weight/700');
  assert.ok(fw);
  assert.equal(fw.resolvedType, 'FLOAT');
  assert.deepEqual(fw.scopes, ['FONT_WEIGHT']);
  assert.equal(st.boundVariables.fontWeight?.id, fw.id);
  assert.equal(st.boundVariables.fontSize, undefined);
  assert.equal(figma._state.variables.filter((v) => v.name.startsWith('font-size/')).length, 0, '크기 변수 없음');
  assert.deepEqual(r.missing, []);
});

test('B.100 켠 속성만 — 줄(값) 단위: font-size/16만 켜면 24px 스타일은 값만', async () => {
  const figma = installFigma();
  await createSemanticTextStyles(
    [b100Spec(), b100Spec({ name: 'heading/small', fontSize: 24, lineHeight: 32 })],
    { varTokens: ['font-size/16'], rowTokens: B100_ROWS },
  );
  assert.ok(b100Style(figma).boundVariables.fontSize);
  assert.equal(b100Style(figma, 'heading/small').boundVariables.fontSize, undefined);
  assert.equal(b100Style(figma, 'heading/small').fontSize, 24, '값은 넣음');
});

test('B.100 끈 속성 — 이미 붙은 줄 높이 변수는 그대로(값을 쓰지 않음 · 떼지 않음 · missVar 없음)', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([b100Spec()]); // 도구 ③ 체크 켬 — 다섯 모두
  const st = b100Style(figma);
  const lhId = st.boundVariables.lineHeight?.id;
  assert.ok(lhId);
  const r = await createSemanticTextStyles([b100Spec({ lineHeight: 30 })], { varTokens: ['font-size/16'], rowTokens: B100_ROWS });
  assert.equal(st.boundVariables.lineHeight?.id, lhId, '떼지 않음');
  assert.deepEqual(st.lineHeight, { value: 24, unit: 'PIXELS' }, '끈 칸에 값을 쓰지 않음');
  assert.ok(!r.missing.some((m) => /line-height/.test(m)));
});

test('B.100 도구 ③ 체크 켬 = 굵기 포함 · fontStyle 변수가 붙은 스타일은 fontName을 쓰지 않고 굵기도 붙이지 않음', async () => {
  const figma = installFigma();
  await b100Glob(figma);
  const r = await createSemanticTextStyles([b100Spec()]);
  const st = b100Style(figma);
  assert.ok(st.boundVariables.fontWeight, '도구 체크 켬 — 굵기');
  assert.ok(st.boundVariables.fontFamily);
  assert.ok(findVar(figma, 'Global', 'font-weight/700'));
  assert.equal(r.noRow, undefined, '도구는 noRow를 세지 않음');
  // 사용자가 fontStyle에 변수를 붙인 스타일 — 도구로 다시 만들어도 풀리지 않는다
  const figma2 = installFigma();
  await createSemanticTextStyles([b100Spec({ fontWeight: undefined })]);
  const st2 = b100Style(figma2);
  st2.boundVariables.fontStyle = { type: 'VARIABLE_ALIAS', id: 'var:user' };
  st2.fontName = { family: 'Inter', style: 'Black' };
  await createSemanticTextStyles([b100Spec()]);
  assert.deepEqual(st2.fontName, { family: 'Inter', style: 'Black' }, 'fontName 쓰지 않음');
  assert.equal(st2.boundVariables.fontStyle?.id, 'var:user', '안 풀림');
  assert.equal(st2.boundVariables.fontWeight, undefined, 'fontName을 안 썼으면 굵기 안 붙임');
});

test('B.100 굵기 — Regular로 대신한 스타일은 굵기 없음(missStyle만)', async () => {
  const figma = installFigma();
  figma.loadFontAsync = async (f) => { if (f.style === 'Bold') throw new Error('no style'); };
  const r = await createSemanticTextStyles([b100Spec()], { varTokens: ['font-weight/700'], rowTokens: B100_ROWS });
  assert.equal(b100Style(figma).boundVariables.fontWeight, undefined);
  assert.equal(r.missing.length, 1, 'missStyle 한 줄');
  assert.ok(!r.missing.some((m) => /font-weight/.test(m)));
});

test('B.100 굵기 — 끈 글꼴 칸에 변수가 붙어 fontName을 안 쓴 기존 스타일은 굵기 안 붙임', async () => {
  const figma = installFigma();
  await b100Glob(figma);
  await createSemanticTextStyles([b100Spec({ fontWeight: undefined })]); // 글꼴 변수가 붙은 스타일
  const st = b100Style(figma);
  assert.ok(st.boundVariables.fontFamily);
  st.fontName = { family: 'Inter', style: 'Regular' };
  await createSemanticTextStyles([b100Spec()], { varTokens: ['font-weight/700'], rowTokens: B100_ROWS });
  assert.deepEqual(st.fontName, { family: 'Inter', style: 'Regular' }, '끈 글꼴에 변수 — fontName 쓰지 않음');
  assert.ok(st.boundVariables.fontFamily, '글꼴 연결 그대로');
  assert.equal(st.boundVariables.fontWeight, undefined);
});

test('B.100 굵기 — 플러그인 Global에 값이 다른 직접 만든 font-weight/700 → missVar', async () => {
  const figma = installFigma();
  await b100Glob(figma);
  const g = figma._state.collections.find((c) => c.name === 'Global');
  const manual = figma.variables.createVariable('font-weight/700', g, 'FLOAT');
  manual.setValueForMode(g.defaultModeId, 650);
  manual.setPluginData('dsl.manual', '1');
  const r = await createSemanticTextStyles([b100Spec()]);
  assert.equal(b100Style(figma).boundVariables.fontWeight, undefined);
  assert.ok(r.missing.some((m) => m.includes('font-weight/700')), 'missVar');
});

test('B.100 굵기 — 앵커: fontStyle 변수가 붙으면 안 붙임 · 아니면 spec.fontWeight로 붙임', async () => {
  const figma = installFigma();
  await createSemanticTextStyles([b100Spec({ fontWeight: undefined })], { noVars: true });
  const st = b100Style(figma);
  await createSemanticTextStyles([b100Spec({ name: 'body/renamed', boundStyleId: st.id })], { varTokens: ['font-weight/700'], rowTokens: B100_ROWS });
  assert.equal(st.name, 'body/renamed');
  assert.ok(st.boundVariables.fontWeight, '앵커 — 굵기 붙음');
  delete st.boundVariables.fontWeight;
  st.boundVariables.fontStyle = { type: 'VARIABLE_ALIAS', id: 'var:user' };
  await createSemanticTextStyles([b100Spec({ name: 'body/renamed', boundStyleId: st.id })], { varTokens: ['font-weight/700'], rowTokens: B100_ROWS });
  assert.equal(st.boundVariables.fontWeight, undefined, 'fontStyle 변수 — 굵기 안 붙임');
});

test('B.100 Global 줄이 없는 값 — rowTokens에 없는 크기(인스턴스 안에만)는 값만 · noRow 한 번', async () => {
  const figma = installFigma();
  const r = await createSemanticTextStyles(
    [b100Spec({ fontSize: 18, lineHeight: 24 }), b100Spec({ name: 'heading/small', fontSize: 24, lineHeight: 32 })],
    { varTokens: ['font-size/24', 'line-height/24', 'line-height/32'], rowTokens: B100_ROWS },
  );
  assert.equal(r.noRow, 1, '18px 스타일만');
  assert.equal(b100Style(figma).boundVariables.fontSize, undefined);
  assert.ok(b100Style(figma).boundVariables.lineHeight, '켠 줄 높이는 붙음');
  // noVars는 세지 않는다
  installFigma();
  const r2 = await createSemanticTextStyles([b100Spec({ fontSize: 18 })], { noVars: true });
  assert.equal(r2.noRow, undefined);
});

test('B.100 TY-D6 클릭 연결 굵기 — 글꼴 목록에서 굵기를 읽어 낸 스타일만 · 없으면 font · 지금 스타일이 못 읽으면 font', async () => {
  const figma = installFigma();
  const loaded = [];
  figma.loadFontAsync = async (f) => { loaded.push(`${f.family}/${f.style}`); };
  const fl = (family, styles) => styles.map((style) => ({ fontName: { family, style } }));
  figma.listAvailableFontsAsync = async () => [
    ...fl('Inter', ['Regular', 'Italic', 'Semi Bold', 'Bold', 'Bold Italic', 'Condensed Bold']),
    ...fl('Foo', ['Book', 'Condensed', 'Bold']),
  ];
  const w600 = mkVar(figma, 'font-weight/600', 'FLOAT', ['FONT_WEIGHT'], 600);
  const t1 = text('Hi', { fontWeight: 700 });
  const r = await applyVariableToNodes([t1], w600);
  assert.deepEqual(r, { applied: 1, skipped: 0, skipReasons: {}, changed: 1 });
  assert.deepEqual(t1.ranges, [{ start: 0, end: 2, field: 'fontWeight', id: w600.id }]);
  assert.ok(loaded.includes('Inter/Semi Bold'));
  // Book · Condensed만 있는 400 → 후보 아님
  const w400 = mkVar(figma, 'font-weight/400', 'FLOAT', ['FONT_WEIGHT'], 400);
  const t2 = text('Hi', { fontName: { family: 'Foo', style: 'Bold' }, getRangeAllFontNames() { return [{ family: 'Foo', style: 'Bold' }]; } });
  assert.deepEqual(await applyVariableToNodes([t2], w400), { applied: 0, skipped: 1, skipReasons: { font: 1 }, changed: 0 });
  // Condensed Bold 구간 → font
  const t3 = text('Hi', { fontName: { family: 'Inter', style: 'Condensed Bold' }, getRangeAllFontNames() { return [{ family: 'Inter', style: 'Condensed Bold' }]; } });
  assert.deepEqual(await applyVariableToNodes([t3], w600), { applied: 0, skipped: 1, skipReasons: { font: 1 }, changed: 0 });
  // 이탤릭은 이탤릭으로 · 목록 순서 첫 번째
  const { pickWeightStyle } = await import('../dist/figma-lib.mjs');
  const list = await figma.listAvailableFontsAsync();
  assert.deepEqual(pickWeightStyle(list, { family: 'Inter', style: 'Bold Italic' }, 400), { family: 'Inter', style: 'Italic' });
  assert.equal(pickWeightStyle(list, { family: 'Inter', style: 'Regular' }, 450), null);
});

/* ================= ia-v4 B.102 — 인스턴스 안쪽 줄(IK-D1–IK-D4) · 칠이 섞인 글자 구간(MX-D1–MX-D7) ================= */
test('B.102 IK-D3 k — 고른 프레임 안의 instance-children + library-main만 · 메인 단위 걷기의 인스턴스 · 숨긴 인스턴스 · 자식 없는 로컬 인스턴스는 안 듦', async () => {
  await mainsWorld();
  const N = mkMain('N', [mkRect('nr')]);
  const M = mkMain('M', [mkRect('mr'), mkInst('J', N)]); // J는 메인 단위 걷기에서 만남 → 세지 않음
  const E = mkMain('E', []);
  const R0 = mkMain('R0', [], { remote: true });
  const F = a18Frame('F', [
    mkInst('I', M), // 로컬 메인 · 자식 있음 → 1
    a18parentize({ ...mkInst('L0', R0), children: [] }), // 라이브러리 메인 · 자식 없음 → 1
    a18parentize({ ...mkInst('E0', E), children: [] }), // 로컬 메인 · 자식 없음 → 0
    mkInst('H', M, { visible: false }), // 숨김 → 0
    mkInst('X', M, { getMainComponentAsync: async () => null }), // 메인 없음 · 자식 있음 → 1
  ]);
  const res = await bindSelection([F], false);
  assert.equal(res.reasons['instance-children'], 2);
  assert.equal(res.reasons['library-main'], 1);
  assert.equal(instanceSkipCount(res.counts), 3);
  // 선택 루트 자신이 인스턴스(자식 있음) → 1
  const r2 = await bindSelection([mkInst('I2', M)], false);
  assert.equal(instanceSkipCount(r2.counts), 1);
  assert.equal(instanceSkipCount(undefined), 0);
});

const B102_PAGE = { type: 'PAGE', id: 'p102', name: 'Page' };
/** 칠이 섞인 글자 — segs: { text, hex?, fills?, styleId?, bound? }. 구간 API는 실제 Figma처럼 범위를 넘으면 던진다. */
function b102Text(figma, id, segs, extra = {}) {
  let pos = 0;
  const list = segs.map((s) => {
    const g = { start: pos, end: pos + s.text.length, fills: s.fills ?? [{ type: 'SOLID', visible: true, color: rgbOf(s.hex), ...(s.bound ? { boundVariables: { color: s.bound } } : {}) }], fillStyleId: s.styleId ?? '' };
    pos += s.text.length;
    return g;
  });
  const node = {
    type: 'TEXT', id, name: id, visible: true, characters: segs.map((s) => s.text).join(''),
    fontName: figma.mixed, fontSize: figma.mixed, lineHeight: figma.mixed, letterSpacing: figma.mixed, fontWeight: figma.mixed, textStyleId: '',
    fills: figma.mixed, fillStyleId: list.some((g) => g.fillStyleId) ? figma.mixed : '', strokes: [], effects: [],
    parent: B102_PAGE, _segs: list, writes: [], fontLoadFails: false,
    getStyledTextSegments: strictSegments(null),
    getRangeFills(s, e) {
      if (e > this.characters.length) throw new Error('out of range');
      const g = this._segs.find((x) => x.start <= s && e <= x.end);
      return g ? g.fills : figma.mixed;
    },
    getRangeFillStyleId(s, e) {
      const g = this._segs.find((x) => x.start <= s && e <= x.end);
      return g ? g.fillStyleId : figma.mixed;
    },
    getRangeAllFontNames() {
      return [{ family: this.fontLoadFails ? 'Missing' : 'Inter', style: 'Regular' }];
    },
    setRangeFills(s, e, arr) {
      this.writes.push([s, e]);
      const g = this._segs.find((x) => x.start === s && x.end === e);
      g.fills = arr;
    },
    ...extra,
  };
  node.getStyledTextSegments = (fields) => {
    strictSegments([])(fields);
    return node._segs.map((g) => ({ ...g }));
  };
  return node;
}
async function b102World() {
  const figma = installFigma();
  await createTokens([{ name: 'color/0066ff', category: 'color', sources: ['fill'], value: BLUE }, { name: 'color/ff0000', category: 'color', sources: ['fill'], value: RED }], 16);
  figma.loadFontAsync = async (f) => { if (f.family === 'Missing') throw new Error('font'); };
  return figma;
}
const fillCands = (res) => res.candidates.filter((c) => c.field === 'fills');

test('B.102 MX-D1–MX-D3 찾기 — 칠이 섞인 글자는 구간 × 페인트 하나가 자리 · 같은 hex 두 구간도 둘 · 구간 스타일 styled · 붙음 already-bound · 삭제된 변수 · 숨긴 칠 · 투명도 0은 사유 없음', async () => {
  const figma = await b102World();
  const live = findVar(figma, 'Global', 'color/0066ff');
  const t1 = b102Text(figma, 't1', [{ text: 'AB', hex: BLUE }, { text: 'CD', hex: RED }, { text: 'EF', hex: BLUE }]);
  let res = await bindSelection([t1], false);
  assert.deepEqual(fillCands(res).map((c) => [c.index, c.range]), [
    [0, { start: 0, end: 2, text: 'AB' }],
    [0, { start: 2, end: 4, text: 'CD' }],
    [0, { start: 4, end: 6, text: 'EF' }],
  ]);
  // 자리 열쇠는 구간 시작으로 갈린다(MX-D6)
  assert.equal(new Set(fillCands(res).map(placeKey)).size, 3);
  const t2 = b102Text(figma, 't2', [
    { text: 'A', hex: BLUE, styleId: 'S:1' }, // 일부 구간만 스타일 — 레이어 fillStyleId는 mixed지만 나머지 구간은 자리(MX-D2)
    { text: 'B', hex: BLUE, bound: { type: 'VARIABLE_ALIAS', id: live.id } },
    { text: 'C', hex: BLUE, bound: { type: 'VARIABLE_ALIAS', id: 'gone' } },
    { text: 'D', fills: [{ type: 'SOLID', visible: false, color: rgbOf(RED) }, { type: 'SOLID', visible: true, opacity: 0, color: rgbOf(RED) }] },
    { text: 'E', hex: RED },
  ]);
  res = await bindSelection([t2], false);
  assert.deepEqual(fillCands(res).map((c) => c.range.text), ['E']);
  assert.equal(res.reasons.styled, 1);
  assert.equal(res.reasons['already-bound'], 1);
  assert.equal(res.reasons['deleted-var'], undefined, '삭제된 변수는 s에 넣지 않는다(MX-D3)');
});

test('B.102 MX-D2 글꼴 — 찾을 때 글꼴을 불러오지 못하면 font · 구간 자리 없음 · 한 번만 센다', async () => {
  const figma = await b102World();
  const t1 = b102Text(figma, 't1', [{ text: 'AB', hex: BLUE }, { text: 'CD', hex: RED }], { fontLoadFails: true });
  const res = await bindSelection([t1], false);
  assert.deepEqual(fillCands(res), []);
  assert.equal(res.reasons.font, 1);
});

test('B.102 MX-D5 연결 — 구간마다 setRangeFills로 붙고(적용 모드도 range를 넘긴다) 같은 구간의 여러 자리는 한 번에 쓴다', async () => {
  const figma = await b102World();
  const t1 = b102Text(figma, 't1', [{ text: 'AB', hex: BLUE }, { text: 'CD', hex: RED }]);
  registerNodes(figma, [t1]);
  const res = await bindSelection([t1], true, {}, { noNewRoles: true });
  assert.equal(res.bound, 2);
  assert.deepEqual(t1.writes, [[0, 2], [2, 4]]);
  assert.equal(t1._segs[0].fills[0].boundVariables.color.id, findVar(figma, 'Global', 'color/0066ff').id);
  assert.equal(t1._segs[1].fills[0].boundVariables.color.id, findVar(figma, 'Global', 'color/ff0000').id);
  // 한 구간에 두 페인트 → 쓰기 한 번
  const t2 = b102Text(figma, 't2', [{ text: 'AB', fills: [{ type: 'SOLID', visible: true, color: rgbOf(BLUE) }, { type: 'SOLID', visible: true, color: rgbOf(RED) }] }, { text: 'C', hex: RED }]);
  registerNodes(figma, [t2]);
  const r2 = await bindSelection([t2], true, {}, { noNewRoles: true });
  assert.equal(r2.bound, 3);
  assert.deepEqual(t2.writes, [[0, 2], [2, 3]]);
});

test('B.102 MX-D5 연결 직전 다시 확인 ①–⑥ — 섞임 풀림 · 길이 넘음 · 구간 글 바뀜 · 경계 바뀜 → changed · 구간 스타일 → styled · 글꼴 실패 → error', async () => {
  const figma = await b102World();
  const blue = findVar(figma, 'Global', 'color/0066ff');
  const item = (id, start, end, text) => ({ nodeId: id, field: 'fills', index: 0, variableId: blue.id, range: { start, end, text } });
  const mk = (id, extra) => b102Text(figma, id, [{ text: 'AB', hex: BLUE }, { text: 'CD', hex: RED }], extra);
  const ok = mk('ok');
  const unmixed = mk('un', { fills: [{ type: 'SOLID', visible: true, color: rgbOf(BLUE) }] });
  const short = mk('sh');
  short.characters = 'A';
  const edited = mk('ed');
  edited.characters = 'XBCD';
  const moved = mk('mv');
  moved._segs = [{ start: 0, end: 1, fills: moved._segs[0].fills, fillStyleId: '' }, { start: 1, end: 4, fills: moved._segs[1].fills, fillStyleId: '' }];
  const styled = mk('st');
  styled._segs[0].fillStyleId = 'S:new';
  const noFont = mk('nf', { fontLoadFails: true });
  registerNodes(figma, [ok, unmixed, short, edited, moved, styled, noFont]);
  const r = await bindSelectedItems([item('ok', 0, 2, 'AB'), item('un', 0, 2, 'AB'), item('sh', 0, 2, 'AB'), item('ed', 0, 2, 'AB'), item('mv', 0, 2, 'AB'), item('st', 0, 2, 'AB'), item('nf', 0, 2, 'AB')]);
  assert.equal(r.bound, 1);
  assert.deepEqual(r.reasons, { changed: 4, styled: 1, error: 1 });
  assert.deepEqual(ok.writes, [[0, 2]]);
  assert.deepEqual(noFont.writes, []);
});

test('B.102 MX-D4 추출 — 칠이 섞인 글자의 구간 칠도 색 토큰 · 빈 자리(free)로 센다(찾기 자리와 같음 · 글꼴 있음)', () => {
  const figma = installFigma();
  const t1 = b102Text(figma, 't1', [{ text: 'AB', hex: BLUE }, { text: 'CD', hex: RED }, { text: 'E', hex: BLUE, styleId: 'S:1' }]);
  const { tokens } = extractFromSelection([t1]);
  const blue = tokens.find((x) => x.name === 'color/0066ff');
  const red = tokens.find((x) => x.name === 'color/ff0000');
  assert.ok(blue && red);
  assert.deepEqual(blue.freeBy, { 'ALL_FILLS|TEXT_FILL': 1 }); // 스타일 구간은 free 0
  assert.deepEqual(red.freeBy, { 'ALL_FILLS|TEXT_FILL': 1 });
});

test('B.102 MX-D6 연결 화면 — 구간 자리도 변수별 줄의 곳에 든다: 같은 변수 두 구간 → 그 줄 2곳 · 다른 변수 두 구간 → 두 줄', () => {
  const c = (start, variableId) => ({ nodeId: 't', field: 'fills', index: 0, variableId, variableName: variableId, currentValue: '#0066ff', range: { start, end: start + 1, text: 'x' } });
  let rows = groupByVarKind([c(0, 'vA'), c(1, 'vA')]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].count, 2);
  assert.equal(new Set(rows[0].keys).size, 2);
  rows = groupByVarKind([c(0, 'vA'), c(1, 'vB')]);
  assert.deepEqual(rows.map((r) => r.count), [1, 1]);
  // 구간이 없는 자리의 열쇠는 그대로
  assert.equal(placeKey({ nodeId: 'n', field: 'fills', index: 0, variableId: 'v' }), 'n|fills|0|v');
});


/* ---------- B.103 어두운 기준 → Light 만들기(ia-v3 13.7 LS-D1 – LS-D8) ---------- */

test('B.103 LS-D1 — 어두운 기준 판정: 중앙값 ≤ 0.35(짝수면 가운데 둘 평균) · 빈 목록 거짓 · 불투명 무채색 배경만', () => {
  assert.equal(isDarkSourceL([]), false);
  assert.equal(isDarkSourceL([0.35]), true, '경계 0.35는 어두운 기준');
  assert.equal(isDarkSourceL([0.351]), false);
  assert.equal(isDarkSourceL([0.293, 0.387]), true, '실기 파일 — 0.340');
  assert.equal(isDarkSourceL([0.2, 0.3, 0.9]), true);
  assert.equal(isDarkSourceL([0.2, 0.5, 0.9]), false);
  assert.equal(isDarkSourceBg({ use: 'background', alpha: 1, hex: '#2c2c2c' }), true);
  assert.equal(isDarkSourceBg({ use: 'background', alpha: 0.5, hex: '#2c2c2c' }), false, '반투명 제외');
  assert.equal(isDarkSourceBg({ use: 'background', alpha: 1, hex: '#2e90fa' }), false, '유채색 제외');
  assert.equal(isDarkSourceBg({ use: 'text', alpha: 1, hex: '#2c2c2c' }), false, '배경만');
  assert.equal(LIGHT_SURFACES[0], '#FFFFFF');
});

test('B.103 LS-D4 — Light 목표 규칙 L1–L7 예시(ia-v3 13.7)', () => {
  const x = (hex, use, o = {}) => ({ use, inverse: false, brand: false, alpha: 1, hex, ...o });
  const cases = [
    [x('#2C2C2C', 'background'), 0, 'L3', '#ffffff'],
    [x('#444444', 'background'), 1, 'L3', '#f5f5f5'],
    [x('#898989', 'text'), 0, 'L6', '#595959'],
    [x('#B3B3B3', 'text'), 0, 'L6', '#282828'],
    [x('#444444', 'border'), 0, 'L6', '#bdbdbd'],
    [x('#000000', 'icon'), 0, 'L6', '#949494'], // L6 #fafafa(1.04) → 하한 3(LS-D9)
    [x('#008E3F', 'text'), 0, 'L7', '#00662b'],
    [x('#7CC4F8', 'text'), 0, 'L7', '#337cad'], // L7 #569ed0(2.92) → 하한 4.5
    [x('#2e90fa', 'background'), 0, 'L5', null],
    [x('#000000', 'shadow', { alpha: 0.1 }), 0, 'L1', null],
    [x('#ffffff', 'text', { inverse: true }), 0, 'L2', '#000000'], // LS-D10 뒤집음 · 하한 없음
    [x('#575757', 'text'), 0, 'L6', '#767676'],
    [x('#000000', 'icon', { disabled: true }), 0, 'L6', '#fafafa'], // disabled — 하한 없음
  ];
  for (const [inp, k, rule, hex] of cases) {
    assert.equal(lightRuleOf(inp), rule, `${inp.hex} ${inp.use}`);
    assert.equal(lightTargetFor(inp, k), hex, `${inp.hex} ${inp.use}`);
  }
});

/** 어두운 기준 픽스처 — 실기 파일 같은 짙은 배경 둘 · 밝은 글자 · 강조 배경. */
function lightFixture() {
  const f = darkFixture();
  f.global.setPluginData('dsl.owned', 'global');
  f.semantic.setPluginData('dsl.owned', 'semantic');
  const g = {
    d1: f.mkGlobal('color/gray/900', '#2c2c2c'),
    d2: f.mkGlobal('color/gray/800', '#444444'),
    t: f.mkGlobal('color/gray/100', '#e0e0e0'),
    b: f.mkGlobal('color/blue/500', '#2e90fa'),
  };
  const r = {
    bg: f.role('color/background/default', g.d1),
    bg2: f.role('color/background/subtle', g.d2),
    tx: f.role('color/text/default', g.t),
    acc: f.role('color/background/brand-subtle', g.b),
  };
  return { ...f, g, r };
}
const cols = async (figma) => [await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getLocalVariablesAsync()];

test('B.103 LS-D2 — 어두운 기준이면 [다크 만들기]는 쓰지 않음(darkSource 거절) · darkSource()/darkList 참', async () => {
  const f = lightFixture();
  const { darkList } = await import('../dist/figma-lib.mjs');
  assert.equal(darkSource(...(await cols(f.figma))), true);
  assert.equal((await darkList(...(await cols(f.figma)))).darkSource, true);
  const r = await generateDarkMode();
  assert.equal(r.darkSource, true);
  assert.equal(r.error, t('dark.errDarkSource'));
  assert.equal(f.semantic.modes.length, 1, '모드를 만들지 않음');
  assert.equal(r.renamed, undefined, 'B.113 — 이름도 그대로');
  assert.notEqual(f.semantic.modes[0].name.trim().toLowerCase(), 'light');
});

test('B.103 LS-D3 · LS-D5 — [Light 만들기]: 이름 Light · Dark ← 원래 G · 기본 ← 계산 Light · 기록 user · L5는 그대로 · 다시 판정은 밝은 기준', async () => {
  const f = lightFixture();
  f.figma.currentPage = { id: 'page', children: [] };
  const r = await generateLightFromDark();
  assert.equal(r.error, undefined);
  assert.equal(r.modeCreated, true);
  assert.equal(r.renamed, true);
  assert.equal(r.targets, 4);
  assert.equal(r.moved, 4);
  assert.equal(r.filled, 3, '강조 배경(L5)은 기본 칸 그대로');
  const def = f.semantic.modes.find((m) => m.modeId === f.SL);
  assert.equal(def.name, LIGHT_MODE_NAME);
  const hexOf = (alias) => rgbToHex(f.byId(alias.id).valuesByMode[f.L]);
  // Dark 칸 = 원래 G
  assert.equal(f.darkName(f.r.bg), 'color/gray/900');
  assert.equal(f.darkName(f.r.tx), 'color/gray/100');
  assert.equal(f.darkName(f.r.acc), 'color/blue/500');
  // 기본 칸 = 계산 Light(ΔE ≤ 0.02)
  assert.ok(oklabDelta(hexOf(f.r.bg.valuesByMode[f.SL]), '#ffffff') <= 0.02);
  assert.ok(oklabDelta(hexOf(f.r.bg2.valuesByMode[f.SL]), '#f5f5f5') <= 0.02);
  assert.ok(hexToOklch(hexOf(f.r.tx.valuesByMode[f.SL])).l < 0.4, '밝은 글자 → 짙은 글자');
  assert.equal(f.r.acc.valuesByMode[f.SL].id, f.g.b.id);
  assert.equal(f.g.d1.valuesByMode[f.L].r, hexToRgb('#2c2c2c').r, 'Global 값은 그대로');
  // 기록 user
  const sd = f.sd();
  assert.equal(readDarkPick(f.r.bg)[sd].by, 'user');
  // 다시 판정 — 이제 밝은 기준
  assert.equal(darkSource(...(await cols(f.figma))), false);
  const again = await generateLightFromDark();
  assert.equal(again.error, t('dark.errNotDarkSource'));
});

test('B.103 LS-D3 — 기본 모드 이름이 Dark면 먼저 Light로 · Light가 따로 있으면 errSameMode · ensure 실패면 이름 되돌림', async () => {
  let f = lightFixture();
  f.figma.currentPage = { id: 'page', children: [] };
  f.semantic.renameMode(f.SL, 'Dark');
  let r = await generateLightFromDark();
  assert.equal(r.error, undefined);
  assert.equal(f.semantic.modes.find((m) => m.modeId === f.SL).name, 'Light');
  assert.ok(f.semantic.modes.some((m) => m.modeId !== f.SL && m.name === 'Dark'));

  f = lightFixture();
  f.semantic.renameMode(f.SL, 'Dark');
  f.semantic.addMode('Light');
  r = await generateLightFromDark();
  assert.equal(r.error, t('dark.errSameMode'));

  f = lightFixture();
  f.semantic.renameMode(f.SL, 'Dark');
  f.semantic._addModeFails = 'limit';
  r = await generateLightFromDark();
  assert.match(r.error, /limit/);
  assert.equal(f.semantic.modes[0].name, 'Dark', '이름 되돌림');
  assert.equal(f.semantic.modes.length, 1);
});

test('B.103 LS-D6 — 지금 페이지 맨 위 레이어에 Dark 고정: 이미 고정 존중 · 그룹은 실패 · 섹션 안 프레임 · 인스턴스 안쪽 연결', async () => {
  const f = lightFixture();
  const pins = [];
  const node = (type, extra = {}) => {
    const n = { type, children: [], explicitVariableModes: {}, ...extra };
    n.setExplicitVariableModeForCollection = (col, mode) => { n.explicitVariableModes[col.id] = mode; pins.push(n); };
    return n;
  };
  const kid = (parent, n) => { n.parent = parent; parent.children.push(n); return n; };
  const page = { id: 'page', type: 'PAGE', children: [] };
  const bound = (id) => ({ fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id } } }] });
  const fr = kid(page, node('FRAME'));
  kid(fr, node('RECTANGLE', bound(f.r.bg.id)));
  const pinned = kid(page, node('FRAME', { explicitVariableModes: { [f.semantic.id]: 'x' } }));
  kid(pinned, node('RECTANGLE', bound(f.r.bg.id)));
  const grp = kid(page, node('GROUP'));
  kid(grp, node('RECTANGLE', bound(f.r.tx.id)));
  const sec = kid(page, node('SECTION'));
  const inSec = kid(sec, node('COMPONENT'));
  kid(inSec, node('TEXT', { boundVariables: { textRangeFills: [{ type: 'VARIABLE_ALIAS', id: f.r.tx.id }] } }));
  const inst = kid(page, node('INSTANCE'));
  const deep = kid(inst, node('FRAME'));
  kid(deep, node('RECTANGLE', { boundVariables: { fills: [{ type: 'VARIABLE_ALIAS', id: f.r.bg2.id }] } }));
  kid(page, node('FRAME')); // 연결 없음
  f.figma.currentPage = page;
  const r = await generateLightFromDark();
  assert.equal(r.error, undefined);
  assert.equal(r.frames, 3, '프레임 · 섹션 안 컴포넌트 · 인스턴스');
  assert.equal(r.framesFailed, 1, '그룹');
  assert.deepEqual(pins, [fr, inSec, inst]);
  const sd = f.sd();
  assert.equal(fr.explicitVariableModes[f.semantic.id], sd);
  assert.equal(pinned.explicitVariableModes[f.semantic.id], 'x', '이미 고정 존중');
});

test('B.103 code.ts — GENERATE_LIGHT_MODE: LIGHT_MODE_RESULT(changed 없음) · ⌘Z 한 번 · VARIABLES · 거절은 커밋 없음', async () => {
  const f = lightFixture();
  const p = await loadPlugin(f.figma);
  f.figma._undo = 0;
  let out = await p.send({ type: 'GENERATE_LIGHT_MODE', reqId: 7 });
  const r = ofType(out, 'LIGHT_MODE_RESULT')[0];
  assert.equal('changed' in r, false);
  assert.equal(r.reqId, 7);
  assert.equal(r.filled, 3);
  assert.equal(f.figma._undo, 1);
  assert.equal(ofType(out, 'VARIABLES').length, 1);
  out = await p.send({ type: 'GENERATE_LIGHT_MODE' });
  assert.equal(ofType(out, 'LIGHT_MODE_RESULT')[0].error, t('dark.errNotDarkSource'));
  assert.equal(f.figma._undo, 1, '거절은 커밋 없음');
});


test('B.103 LS-D9 — 글자 대비 하한(Dark): text 4.5 · icon 3 · disabled · border · inverse 빠짐 · 이름 판정', () => {
  const x = (hex, use, o = {}) => ({ use, inverse: false, brand: false, alpha: 1, hex, ...o });
  const cases = [
    [x('#777777', 'text'), '#828282'],
    [x('#999999', 'text'), '#828282'],
    [x('#aaaaaa', 'text'), '#828282'],
    [x('#bbbbbb', 'icon'), '#666666'],
    [x('#1e3a8a', 'text'), '#5b7fd6'],
    [x('#333333', 'text'), '#a9a9a9'],
    [x('#999999', 'text', { disabled: true }), '#5b5b5b'],
    [x('#999999', 'border'), '#5b5b5b'],
    [x('#ffffff', 'text', { inverse: true }), null],
  ];
  for (const [inp, want] of cases) assert.equal(darkTargetFor(inp, 0), want, `${inp.hex} ${inp.use}`);
  assert.equal(isDisabledRoleName('color/text/disabled-strong'), true);
  assert.equal(isDisabledRoleName('color/icon/on-disabled'), true);
  assert.equal(isDisabledRoleName('color/text/default'), false);
  assert.equal(contrastFloorOf(x('#999999', 'text'), 'dark'), 4.5);
  assert.equal(contrastFloorOf(x('#999999', 'icon'), 'dark'), 3);
  assert.equal(contrastFloorOf(x('#ffffff', 'text', { inverse: true }), 'light'), 0, 'Light L2 하한 없음');
});

test('B.103 LS-D9 — 맞추기 후보도 하한 이상: ΔE ≤ 0.02여도 하한 아래 스텝은 고르지 않고 새 스텝(대비 ≥ 4.5)', async () => {
  const f = darkFixture();
  const g0 = f.mkGlobal('color/gray/0', '#ffffff');
  const g4 = f.mkGlobal('color/gray/400', '#999999');
  f.mkGlobal('color/gray/500-x', '#7e7e7e'); // 목표 #828282와 ΔE < 0.02 · #1a1a1a 위 대비 4.3
  f.role('color/background/default', g0);
  const t = f.role('color/text/info-subtle', g4);
  const r = await generateDarkMode();
  assert.equal(r.error, undefined);
  const hex = f.darkHex(t);
  assert.notEqual(hex, '#7e7e7e');
  assert.ok(contrastOfHex(hex, '#1a1a1a') >= 4.5, hex);
});

/* ---------- B.104 사용자 팔레트를 가리키는 Semantic — [별칭 맞추기](ia-v3 13.7 UA-D1–UA-D10) ---------- */
/** 사용자 팔레트(Base · Global 계층) + 플러그인 Global · Semantic(Dark 모드 있음). */
function uaFixture({ darkMode = true } = {}) {
  const f = darkFixture();
  f.global.setPluginData('dsl.owned', 'global');
  f.semantic.setPluginData('dsl.owned', 'semantic');
  const base = f.figma.variables.createVariableCollection('Base');
  const B = base.defaultModeId;
  const mkBase = (name, hex) => {
    const v = f.figma.variables.createVariable(name, base, 'COLOR');
    v.setValueForMode(B, hexToRgb(hex));
    return v;
  };
  const SD = darkMode ? f.semantic.addMode('Dark') : null;
  /** 모든 모드에 같은 별칭(Figma가 복사한 칸). */
  const roleBoth = (name, u) => {
    const v = f.figma.variables.createVariable(name, f.semantic, 'COLOR');
    v.setValueForMode(f.SL, f.al(u));
    if (SD) v.setValueForMode(SD, f.al(u));
    return v;
  };
  const nameOf = (raw) => f.byId(raw?.id)?.name;
  return { ...f, base, B, mkBase, SD, roleBoth, nameOf };
}
const uaCols = async (figma) => [await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getLocalVariablesAsync()];
const { collectUserAliasTargets, countUserAliasFix, fixUserAliases, UA_DARK_KEY } = await import('../dist/figma-lib.mjs');
const { softenToFloor, isSubtleRoleName } = await import('../dist/pure.mjs');

test('B.104 UA-D10 순수 — softenToFloor · isSubtleRoleName', () => {
  assert.equal(softenToFloor('#000000', '#FFFFFF', 3), '#949494');
  assert.ok(contrastOfHex(softenToFloor('#000000', '#FFFFFF', 4.5), '#ffffff') >= 4.5);
  assert.equal(isSubtleRoleName('color/icon/subtle'), true);
  assert.equal(isSubtleRoleName('color/text/info-subtle'), true);
  assert.equal(isSubtleRoleName('color/text/subtler'), false);
});

test('B.104 UA-D1 대상 — 사용자 Global 계층만 · 플러그인 Global · 모드마다 다른 값 · isManual · 직접 값은 빠짐', async () => {
  const f = uaFixture();
  const w = f.mkBase('base/white', '#ffffff');
  const g = f.mkGlobal('color/gray/500', '#737373');
  f.roleBoth('color/icon/subtle', w);
  f.roleBoth('color/icon/default', g); // 플러그인 Global → 대상 역할(B.104 밖)
  const multi = f.figma.variables.createVariableCollection('Theme');
  const m2 = multi.addMode('Dark');
  const tv = f.figma.variables.createVariable('theme/fg', multi, 'COLOR');
  tv.setValueForMode(multi.defaultModeId, hexToRgb('#111111'));
  tv.setValueForMode(m2, hexToRgb('#eeeeee'));
  f.roleBoth('color/text/theme', tv); // ⑤ 모드마다 값이 다름
  const direct = f.figma.variables.createVariable('color/text/raw', f.semantic, 'COLOR');
  direct.setValueForMode(f.SL, hexToRgb('#333333'));
  // B.154 DU-D11 — Light 방향은 [Create Dark]가 맡아 기본 모음에서 빠지고, { all: true }에서만 보인다.
  assert.deepEqual(collectUserAliasTargets(...(await uaCols(f.figma))), []);
  const ts = collectUserAliasTargets(...(await uaCols(f.figma)), { all: true });
  assert.deepEqual(ts.map((x) => x.r.name), ['color/icon/subtle']);
  assert.equal(ts[0].dir, 'light');
});

test('B.154 DU-D11 밝은 기준 — [Match aliases]는 0 · [Create Dark]가 사용자 팔레트 역할의 Dark를 사용자 팔레트 후보로 채움(기록 calc · 팔레트 그대로)', async () => {
  const f = uaFixture();
  const g4 = f.mkBase('base/gray-400', '#9ca3af');
  f.mkBase('base/dark', '#61666d'); // 규칙 7 목표 #61666D(3.01)와 ΔE 0 → 사용자 팔레트
  const g = f.mkGlobal('color/gray/0', '#ffffff');
  f.role('color/background/default', g, { mode: f.SD, value: f.al(g) });
  const r = f.roleBoth('color/icon/subtle', g4);
  assert.equal(countUserAliasFix(...(await uaCols(f.figma))), 0, 'Light 방향은 [Match aliases]가 맡지 않음');
  const res = await generateDarkMode();
  assert.equal(res.error, undefined);
  assert.equal(f.nameOf(r.valuesByMode[f.SL]), 'base/gray-400', 'Light 그대로');
  assert.equal(f.nameOf(r.valuesByMode[f.SD]), 'base/dark', '사용자 팔레트 후보가 먼저(UA-D5 순서)');
  assert.equal(readDarkPick(r)[f.SD].by, 'calc');
  assert.equal(rgbToHex(g4.valuesByMode[f.B]), '#9ca3af', '사용자 팔레트 값 그대로');
  const again = await generateDarkMode();
  assert.equal(again.filled, 0, '다시 누르면 0');
});

test('B.104 어두운 기준([Light 만들기] 표시) — Light ← Light 규칙 · Dark ← U · subtle은 default보다 옅게(UA-D10) · 새 스텝 표시', async () => {
  const f = uaFixture();
  const w = f.mkBase('base/white', '#ffffff');
  f.mkBase('base/gray-500', '#949494');
  const g5 = f.mkGlobal('color/gray/500', '#737373');
  f.role('color/icon/default', g5, { mode: f.SD, value: f.al(f.mkGlobal('color/gray/1000', '#000000')) });
  const sub = f.roleBoth('color/icon/subtle', w);
  sub.setPluginData(UA_DARK_KEY, w.id);
  const sw = f.mkBase('base/gray-900', '#1f1f1f');
  const card = f.roleBoth('color/background/card', sw);
  card.setPluginData(UA_DARK_KEY, sw.id);
  assert.equal(countUserAliasFix(...(await uaCols(f.figma))), 2);
  const res = await fixUserAliases();
  assert.equal(res.written, 2);
  assert.equal(f.nameOf(sub.valuesByMode[f.SL]), 'base/gray-500', 'L6 #000000 → default(4.74)보다 진해 → 하한 3 막 넘는 #949494');
  assert.equal(f.nameOf(sub.valuesByMode[f.SD]), 'base/white', 'Dark ← U');
  assert.equal(readDarkPick(sub)[f.SD].by, 'user');
  assert.equal(readDarkPick(sub)[f.SD].d, `alias:${w.id}`);
  // background/card #1F1F1F → L3 #FFFFFF — 사용자 팔레트 base/white(ΔE 0)
  assert.equal(f.nameOf(card.valuesByMode[f.SL]), 'base/white');
  assert.equal(res.added, 0);
  // 다시 읽어도 어두운 기준 유지(UA-D2 ②) · n 0
  const ts = collectUserAliasTargets(...(await uaCols(f.figma)));
  assert.ok(ts.every((x) => x.dir === 'dark'));
  assert.equal(countUserAliasFix(...(await uaCols(f.figma))), 0);
});

test('B.104 새 스텝 — 맞는 후보가 없으면 플러그인 Global에 target 표시 스텝 · Toast 수 added', async () => {
  const f = uaFixture();
  const u = f.mkBase('base/gray-400', '#a3a3a3');
  const r = f.roleBoth('color/text/subtle', u);
  r.setPluginData(UA_DARK_KEY, u.id); // 어두운 기준 — L6 #3a3a3a
  const res = await fixUserAliases();
  assert.deepEqual([res.written, res.added], [1, 1]);
  const lv = f.byId(r.valuesByMode[f.SL].id);
  assert.equal(lv.variableCollectionId, f.global.id);
  assert.equal(lv.getPluginData('dsl.darkScale'), 'target');
});

test('B.104 n = 0 · 거절 — Dark 모드 없음 · 어두운 기준(darkSource) · [Light 만들기]가 표시를 단다', async () => {
  let f = uaFixture({ darkMode: false });
  const w = f.mkBase('base/white', '#ffffff');
  f.roleBoth('color/icon/subtle', w);
  assert.equal(countUserAliasFix(...(await uaCols(f.figma))), 0);
  assert.equal((await fixUserAliases()).error, t('list.aliasFixNoDark'));
  // 어두운 기준 파일 — 띠 없음 · 거절 → [Light 만들기] 뒤 표시가 달려 어두운 기준 역할이 됨
  f = uaFixture({ darkMode: false });
  f.figma.currentPage = { id: 'page', children: [] };
  const d1 = f.mkGlobal('color/gray/900', '#2c2c2c');
  f.role('color/background/default', d1);
  const w2 = f.mkBase('base/white', '#ffffff');
  const sub = f.roleBoth('color/icon/subtle', w2);
  assert.equal(darkSource(...(await uaCols(f.figma))), true);
  const lr = await generateLightFromDark();
  assert.equal(lr.error, undefined);
  assert.equal(sub.getPluginData(UA_DARK_KEY), w2.id);
  const ts = collectUserAliasTargets(...(await uaCols(f.figma)));
  assert.equal(ts.find((x) => x.r.id === sub.id).dir, 'dark');
  assert.equal(countUserAliasFix(...(await uaCols(f.figma))), 1);
});

/* ---------- B.128 JSON 가져오기(docs/json-import.md §5 · §6) ---------- */
const IMPORT_JSON = JSON.stringify({
  $metadata: { tokenSetOrder: ['global', 'semantic', 'semantic-dark'] },
  global: { color: { gray: { 50: { $value: '#F9FAFB', $type: 'color' }, 900: { $value: '#111827', $type: 'color' } } }, space: { 4: { $value: '16px', $type: 'dimension' } }, ink: { $value: '{color.gray.900}', $type: 'color' } },
  semantic: { bg: { default: { $value: '{color.gray.50}', $type: 'color' } }, fg: { $value: '{bg.default}', $type: 'color' } },
  'semantic-dark': { bg: { default: { $value: '{color.gray.900}', $type: 'color' } } },
});
const importAll = async (paid = true, text = IMPORT_JSON) => {
  const parsed = parseImport(text);
  const rows = await previewImport(parsed);
  const on = rows.filter((r) => r.group === 'new' || r.group === 'diff').map((r) => ({ id: r.id, group: r.group }));
  return { rows, res: await applyImport(parsed, on, { paid, cancelled: () => false, onProgress: () => {} }) };
};

test('B.128 가져오기 — Global · Semantic · Dark 모드 · 별칭 · 표시(dsl.manual · dsl.imported)', async () => {
  const figma = installFigma();
  const { rows, res } = await importAll(false); // 무료도 New는 전부(JI-D1)
  assert.equal(rows.filter((r) => r.group === 'new').length, 7);
  assert.deepEqual([res.created, res.updated, res.failed.length], [7, 0, 0]);
  assert.equal(res.changed, true);
  const g = findVar(figma, 'Global', 'color/gray/900');
  const ink = findVar(figma, 'Global', 'ink');
  const bg = findVar(figma, 'Semantic', 'bg/default');
  const fg = findVar(figma, 'Semantic', 'fg');
  const sem = figma._state.collections.find((c) => c.name === 'Semantic');
  assert.ok(g && ink && bg && fg);
  assert.deepEqual(ink.valuesByMode[figma._state.collections.find((c) => c.name === 'Global').defaultModeId], { type: 'VARIABLE_ALIAS', id: g.id }); // Global → Global 별칭(대상 먼저 만듦)
  assert.equal(fg.valuesByMode[sem.defaultModeId].id, bg.id); // Semantic → Semantic
  const dark = sem.modes.find((m) => m.name === 'Dark');
  assert.ok(dark, 'Dark 모드를 만듦');
  assert.equal(bg.valuesByMode[dark.modeId].id, g.id);
  assert.equal(g.getPluginData('dsl.manual'), '1');
  assert.equal(g.getPluginData('dsl.imported'), '1'); // Global도 표시(다크 후보 — B.146 NS-D7)
  assert.equal(bg.getPluginData('dsl.imported'), '1');
  assert.deepEqual(findVar(figma, 'Global', 'space/4').valuesByMode[figma._state.collections.find((c) => c.name === 'Global').defaultModeId], 16);
});

test('B.128 다시 가져오기 — Same 건너뜀 · Different는 무료 failPro(JI-D10) · Pro는 바꿈', async () => {
  const figma = installFigma();
  await importAll(true);
  const changed = IMPORT_JSON.replace('#111827', '#000000');
  const free = await importAll(false, changed);
  const diff = free.rows.filter((r) => r.group === 'diff');
  assert.deepEqual(diff.map((r) => r.name), ['color/gray/900']);
  assert.equal(free.rows.filter((r) => r.group === 'new').length, 0);
  assert.deepEqual([free.res.created, free.res.updated], [0, 0]);
  assert.deepEqual(free.res.failed.map((f) => f.reason.key), ['import.failPro']);
  const g = findVar(figma, 'Global', 'color/gray/900');
  const gMode = figma._state.collections.find((c) => c.name === 'Global').defaultModeId;
  assert.equal(Math.round(g.valuesByMode[gMode].r * 255), 0x11);
  const pro = await importAll(true, changed);
  assert.deepEqual([pro.res.created, pro.res.updated, pro.res.failed.length], [0, 1, 0]);
  assert.equal(g.valuesByMode[gMode].r, 0);
  assert.equal(g.getPluginData('dsl.imported'), '1'); // 바꾼 변수 표시는 그대로(만들 때 단 표시 — B.146 NS-D7)
});

test('B.128 미리보기 뒤 같은 이름이 생기면 failChanged(§7)', async () => {
  const figma = installFigma();
  const parsed = parseImport(IMPORT_JSON);
  const rows = await previewImport(parsed);
  const gcol = figma.variables.createVariableCollection('Global');
  gcol.setPluginData('dsl.owned', 'global');
  figma.variables.createVariable('space/4', gcol, 'FLOAT').setValueForMode(gcol.defaultModeId, 8);
  const r = rows.find((x) => x.name === 'space/4');
  const res = await applyImport(parsed, [{ id: r.id, group: r.group }], { paid: true, cancelled: () => false, onProgress: () => {} });
  assert.deepEqual(res.failed.map((f) => f.reason.key), ['import.failChanged']);
  assert.equal(res.created, 0);
});

test('B.128 JI-D10 — 무료 자동 연결은 가져온 Semantic(dsl.imported)을 후보에서 뺀다 · Pro는 씀', async () => {
  const figma = installFigma();
  await importAll(true);
  const node = () => ({
    type: 'FRAME', id: 'n', name: 'n',
    fills: [{ type: 'SOLID', color: rgbOf('#F9FAFB') }],
    layoutMode: 'NONE', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
    boundVariables: {}, setBoundVariable() {}, children: [],
  });
  const g50 = findVar(figma, 'Global', 'color/gray/50');
  const bg = findVar(figma, 'Semantic', 'bg/default');
  const free = await bindSelection([node()], false, {}, { noNewRoles: true });
  assert.ok(free.candidates.length >= 1);
  assert.ok(free.candidates.every((c) => c.variableId !== bg.id && c.variableId !== findVar(figma, 'Semantic', 'fg').id), JSON.stringify(free.candidates.map((c) => c.variableName)));
  assert.equal(free.candidates[0].variableId, g50.id);
  // 표시가 없으면(직접 만든 Semantic처럼) 무료도 별칭 먼저
  bg.setPluginData('dsl.imported', '');
  findVar(figma, 'Semantic', 'fg').setPluginData('dsl.imported', '');
  const free2 = await bindSelection([node()], false, {}, { noNewRoles: true });
  assert.notEqual(free2.candidates[0].variableId, g50.id);
});

/* ---------- B.132 · B.133 (ia-v4 §2.18) ---------- */

test('B.133 RA-D12 — Dark를 고정한 Frame은 그 모드의 값으로 후보를 고르고, 연결 직전 다시 확인도 그 모드로 본다', async () => {
  const figma = installFigma();
  const theme = figma.variables.createVariableCollection('Theme');
  const dark = theme.addMode('Dark');
  const W = { r: 1, g: 1, b: 1, a: 1 };
  const K = { r: 0x12 / 255, g: 0x12 / 255, b: 0x12 / 255, a: 1 };
  const inverse = figma.variables.createVariable('color/icon/inverse', theme, 'COLOR');
  inverse.scopes = ['ALL_SCOPES'];
  inverse.setValueForMode(theme.defaultModeId, W);
  inverse.setValueForMode(dark, K);
  const bg = figma.variables.createVariable('color/background/default', theme, 'COLOR');
  bg.scopes = ['ALL_SCOPES'];
  bg.setValueForMode(theme.defaultModeId, K);
  bg.setValueForMode(dark, W);
  const mk = (id, modes) => ({
    type: 'FRAME', id, name: id, layoutMode: 'NONE', boundVariables: {}, setBoundVariable() {},
    fills: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 }, visible: true }],
    ...(modes ? { resolvedVariableModes: modes } : {}),
  });
  const darkFrame = mk('dark', { [theme.id]: dark });
  const lightFrame = mk('light', { [theme.id]: theme.defaultModeId });
  const plain = mk('plain');
  const dry = await bindSelection([darkFrame, lightFrame, plain], false, {}, { noNewRoles: true });
  const pickOf = (id) => dry.candidates.find((c) => c.nodeId === id)?.variableId;
  assert.equal(pickOf('dark'), bg.id, 'Dark에서 흰색인 변수');
  assert.equal(pickOf('light'), inverse.id, '기본 모드로 고정 = 지금과 같음');
  assert.equal(pickOf('plain'), inverse.id, '모드를 읽을 수 없는 레이어 = 기본 모드');
  assert.ok(dry.candidates.find((c) => c.nodeId === 'dark').modeSig, '모드를 고정한 자리만 modeSig');
  assert.equal(dry.candidates.find((c) => c.nodeId === 'light').modeSig, undefined);
  // 다시 확인 — Dark 자리에 Light만 흰 변수는 '그 사이 바뀜'
  registerNodes(figma, [darkFrame]);
  const r = await bindSelectedItems([
    { nodeId: 'dark', field: 'fills', index: 0, variableId: inverse.id },
  ]);
  assert.equal(r.bound, 0);
  assert.equal(r.reasons.changed, 1);
  const r2 = await bindSelectedItems([{ nodeId: 'dark', field: 'fills', index: 0, variableId: bg.id }]);
  assert.equal(r2.bound, 1);
});

test('B.133 RA-D10 — 레이어 투명도 다시 확인은 0–100으로 견준다', async () => {
  const figma = installFigma();
  await createTokens([{ name: 'opacity/50', category: 'opacity', sources: ['opacity'], value: 50 }], 16);
  const op = findVar(figma, 'Global', 'opacity/50');
  const node = { type: 'FRAME', id: 'o', name: 'o', opacity: 0.5, fills: [], boundVariables: {}, setBoundVariable(f, v) { this.boundVariables[f] = { type: 'VARIABLE_ALIAS', id: v.id }; } };
  registerNodes(figma, [node]);
  const r = await bindSelectedItems([{ nodeId: 'o', field: 'opacity', variableId: op.id }]);
  assert.equal(r.bound, 1);
  assert.equal(node.boundVariables.opacity.id, op.id);
});

test('B.132 RA-D3 — 모서리 넷이 없는 레이어(Star 등)는 반경을 찾거나 만들지 않는다', async () => {
  installFigma();
  const star = { type: 'STAR', id: 's', name: 'Star', cornerRadius: 4, fills: [] };
  const out = await extractFromSelection([star]);
  assert.ok(!out.tokens.some((t) => t.category === 'radius'));
  const res = await bindSelection([star], false);
  assert.ok(!res.candidates.some((c) => c.field === 'cornerRadius' || c.field === 'topLeftRadius'));
});

test('B.132 RA-D4 — 잠긴 조상 · 인스턴스 · 메인 컴포넌트 안 레이어를 직접 골라도 이름을 바꾸지 않는다(흐린 줄 하나)', async () => {
  installFigma();
  const mkChild = (id, parent) => ({ type: 'FRAME', id, name: 'Frame 1', parent, children: [], width: 100, height: 40, x: 0, y: 0, visible: true, locked: false, fills: [] });
  const page = { type: 'PAGE', id: 'p', name: 'Page' };
  const locked = { type: 'FRAME', id: 'L', name: 'Locked', locked: true, visible: true, parent: page };
  const inst = { type: 'INSTANCE', id: 'I', name: 'Inst', locked: false, visible: true, parent: page };
  const comp = { type: 'COMPONENT', id: 'C', name: 'Comp', locked: false, visible: true, parent: page };
  const hidden = { type: 'FRAME', id: 'H', name: 'Hid', locked: false, visible: false, parent: page };
  const kids = [mkChild('a', locked), mkChild('b', inst), mkChild('c', comp), mkChild('d', hidden)];
  const r = await renameSelection(kids, { apply: true, maxDepth: 8, strategy: 'layer-renamer' });
  const keepOf = (id) => r.nodes.find((n) => n.id === id)?.keep;
  assert.deepEqual(kids.map((k) => keepOf(k.id)), ['locked', 'instance', 'component', 'hidden']);
  assert.equal(r.changes.length, 0);
  assert.ok(kids.every((k) => k.name === 'Frame 1'));
});

test('B.133 RA-D12 모드 읽기 — resolvedVariableModes가 {}면 조상(페이지 포함) explicitVariableModes로 채운다(실기 3)', async () => {
  const figma = installFigma();
  const theme = figma.variables.createVariableCollection('Theme');
  const dark = theme.addMode('Dark');
  const W = { r: 1, g: 1, b: 1, a: 1 };
  const K = { r: 0x12 / 255, g: 0x12 / 255, b: 0x12 / 255, a: 1 };
  const inverse = figma.variables.createVariable('color/icon/inverse', theme, 'COLOR');
  inverse.scopes = ['ALL_SCOPES'];
  inverse.setValueForMode(theme.defaultModeId, W);
  inverse.setValueForMode(dark, K);
  const bg = figma.variables.createVariable('color/background/default', theme, 'COLOR');
  bg.scopes = ['ALL_SCOPES'];
  bg.setValueForMode(theme.defaultModeId, K);
  bg.setValueForMode(dark, W);
  const page = { type: 'PAGE', id: 'pg', name: 'Page', explicitVariableModes: {} };
  const frame = { type: 'FRAME', id: 'f', name: 'Dark', parent: page, resolvedVariableModes: {}, explicitVariableModes: { [theme.id]: dark } };
  const rect = {
    type: 'RECTANGLE', id: 'r', name: 'r', parent: frame, resolvedVariableModes: {}, explicitVariableModes: {}, boundVariables: {}, setBoundVariable() {},
    fills: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 }, visible: true }],
  };
  const dry = await bindSelection([rect], false, {}, { noNewRoles: true });
  assert.equal(dry.candidates.find((c) => c.nodeId === 'r')?.variableId, bg.id, '조상 Frame의 Dark로 — inverse 아님');
  // 페이지에 고정한 경우도
  page.explicitVariableModes = { [theme.id]: dark };
  frame.explicitVariableModes = {};
  const dry2 = await bindSelection([rect], false, {}, { noNewRoles: true });
  assert.equal(dry2.candidates.find((c) => c.nodeId === 'r')?.variableId, bg.id, '페이지 고정도 읽음');
  registerNodes(figma, [rect]);
  const r = await bindSelectedItems([{ nodeId: 'r', field: 'fills', index: 0, variableId: inverse.id }]);
  assert.equal(r.reasons.changed, 1, '다시 확인도 Dark로');
});

/* ---------- B.134 (ia-v4 §2.19) ---------- */
test('B.134 RS-D6 — 한 연결에서 새 역할 둘 → 플러그인 Semantic 컬렉션은 하나 · 변수 목록은 묶음마다 한 번 읽음', async () => {
  const figma = installFigma();
  await createTokens([
    { name: 'color/0066ff', category: 'color', sources: ['fill'], value: '#0066ff' },
    { name: 'color/ff0000', category: 'color', sources: ['stroke'], value: '#ff0000' },
  ], 16);
  const g1 = findVar(figma, 'Global', 'color/0066ff');
  const g2 = findVar(figma, 'Global', 'color/ff0000');
  const mk = (id, fills, strokes) => ({ type: 'RECTANGLE', id, name: id, fills, strokes, boundVariables: {}, setBoundVariable() {} });
  const a = mk('a', [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 }, visible: true }], []);
  const b = mk('b', [], [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, visible: true }]);
  registerNodes(figma, [a, b]);
  let reads = 0;
  const orig = figma.variables.getLocalVariablesAsync;
  figma.variables.getLocalVariablesAsync = async () => { reads++; return orig(); };
  const r = await bindSelectedItems([
    { nodeId: 'a', field: 'fills', index: 0, variableId: g1.id, newRole: { name: 'color/background/default', globalId: g1.id, scopes: ['SHAPE_FILL'] } },
    { nodeId: 'b', field: 'strokes', index: 0, variableId: g2.id, newRole: { name: 'color/border/default', globalId: g2.id, scopes: ['STROKE_COLOR'] } },
  ]);
  figma.variables.getLocalVariablesAsync = orig;
  assert.equal(r.bound, 2);
  assert.equal(r.newRoles, 2);
  const cols = (await figma.variables.getLocalVariableCollectionsAsync()).filter((c) => /semantic/i.test(c.name));
  assert.equal(cols.length, 1, 'Semantic 컬렉션이 둘 생기지 않음');
  assert.equal(reads, 1, '묶음 하나 = 변수 목록 한 번(새 역할마다 다시 읽지 않음)');
});

test('B.134 RS-D7 — 숫자 · 글자 자리도 연결 직전 용도를 다시 본다(찾은 뒤 용도를 줄이면 "그 사이 바뀜")', async () => {
  const figma = installFigma();
  const col = figma.variables.createVariableCollection('Mine');
  const w = figma.variables.createVariable('size/40', col, 'FLOAT');
  w.setValueForMode(col.defaultModeId, 40);
  w.scopes = ['CORNER_RADIUS']; // 크기에는 못 씀
  const fs = figma.variables.createVariable('font/16', col, 'FLOAT');
  fs.setValueForMode(col.defaultModeId, 16);
  fs.scopes = ['WIDTH_HEIGHT']; // 글자 크기에는 못 씀
  const box = { type: 'FRAME', id: 'w', name: 'w', width: 40, height: 40, fills: [], children: [], layoutMode: 'NONE', boundVariables: {}, setBoundVariable() { throw new Error('붙이면 안 됨'); } };
  const txt = { type: 'TEXT', id: 't', name: 't', characters: 'Hi', fontName: { family: 'Inter', style: 'Regular' }, fontSize: 16, fills: [], boundVariables: {}, setRangeBoundVariable() { throw new Error('붙이면 안 됨'); } };
  registerNodes(figma, [box, txt]);
  const r = await bindSelectedItems([
    { nodeId: 't', field: 'fontSize', variableId: fs.id },
    { nodeId: 'w', field: 'width', variableId: w.id },
  ]);
  assert.equal(r.bound, 0);
  assert.equal(r.reasons.changed, 2);
});

test('B.134 RS-D5 — 이름은 그대로고 역할 기록만 바뀌면 recordWrites > 0', async () => {
  installFigma();
  const store = new Map();
  const pd = (id) => ({ getPluginData: (k) => store.get(id + k) ?? '', setPluginData: (k, v) => { if (v) store.set(id + k, v); else store.delete(id + k); } });
  const page = { type: 'PAGE', id: 'p', name: 'Page' };
  const kid = { type: 'TEXT', id: 'k', name: 'Text', characters: 'Sign in', fontSize: 14, x: 0, y: 0, width: 50, height: 20, visible: true, locked: false, fills: [], ...pd('k') };
  const btn = { type: 'FRAME', id: 'b', name: 'Frame 9', layoutMode: 'HORIZONTAL', children: [kid], x: 0, y: 0, width: 120, height: 40, visible: true, locked: false, cornerRadius: 8, fills: [{ type: 'SOLID', color: { r: 0, g: 0.4, b: 1 }, visible: true }], parent: page, ...pd('b') };
  kid.parent = btn;
  const first = await renameSelection([btn], { apply: true, maxDepth: 8, strategy: 'layer-renamer' });
  assert.ok(first.changes.length > 0);
  const again = await renameSelection([btn], { apply: true, maxDepth: 8, strategy: 'layer-renamer' });
  assert.equal(again.changes.length, 0);
  assert.equal(again.recordWrites, 0, '같은 기록이면 0(멱등)');
  for (const k of [...store.keys()]) if (k.startsWith('b')) store.delete(k); // 역할 기록만 지움
  const third = await renameSelection([btn], { apply: true, maxDepth: 8, strategy: 'layer-renamer' });
  assert.equal(third.changes.length, 0);
  assert.ok(third.recordWrites > 0, '이름은 그대로 · 기록은 다시 씀');
});

test('B.134 RS-D4 — 자유 배치 같은 모양 프레임 2000개 이름 정리 미리보기가 멈추지 않는다', async () => {
  installFigma();
  const page = { type: 'PAGE', id: 'p', name: 'Page' };
  const root = { type: 'FRAME', id: 'root', name: 'Root', layoutMode: 'NONE', children: [], x: 0, y: 0, width: 4000, height: 4000, visible: true, locked: false, fills: [], parent: page };
  for (let i = 0; i < 2000; i++) {
    const r = { type: 'RECTANGLE', id: 'r' + i, name: 'Rectangle', x: 0, y: 0, width: 8, height: 8, visible: true, locked: false, fills: [] };
    const f = { type: 'FRAME', id: 'f' + i, name: 'Frame', layoutMode: 'NONE', children: [r], x: (i % 50) * 80, y: Math.floor(i / 50) * 80, width: 60, height: 60, visible: true, locked: false, fills: [], parent: root };
    r.parent = f;
    root.children.push(f);
  }
  const t0 = Date.now();
  const out = await renameSelection([root], { apply: false, maxDepth: 3, strategy: 'layer-renamer' });
  const ms = Date.now() - t0;
  assert.ok(out.nodes.length > 2000);
  assert.ok(ms < 3000, `미리보기 ${ms}ms`);
});

test('B.134 RS-D1 · RS-D2 — 쓰는 레이어 고르기는 지금 페이지만 · 실제 연결 도중 예외도 ⌘Z 묶음을 닫는다', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  figma.viewport = { scrollAndZoomIntoView() {} };
  const here = { type: 'FRAME', id: 'h', name: 'h', visible: true, fills: [], children: [], parent: { type: 'PAGE', id: 'page' }, boundVariables: { width: { type: 'VARIABLE_ALIAS', id: 'V1' } } };
  const there = { type: 'FRAME', id: 'x', name: 'x', visible: true, fills: [], children: [], parent: { type: 'PAGE', id: 'other' }, boundVariables: { width: { type: 'VARIABLE_ALIAS', id: 'V1' } } };
  registerNodes(figma, [here, there]);
  let out = await p.send({ type: 'SELECT_VAR_USERS', nodeIds: ['h', 'x'], varIds: ['V1'], reqId: 1 });
  const sr = ofType(out, 'SELECT_RESULT')[0];
  assert.equal(sr.found, 1);
  assert.equal(sr.requested, 2);
  assert.deepEqual(figma.currentPage.selection.map((n) => n.id), ['h']);
  // RS-D2 — 실제 연결이 예외로 끝나도 커밋, 미리보기는 커밋 안 함
  figma.variables.getLocalVariableCollectionsAsync = async () => { throw new Error('boom'); };
  const before = figma._undo ?? 0;
  out = await p.send({ type: 'APPLY', preview: true, nodeIds: ['h'], reqId: 2 }).catch(() => []);
  assert.equal(figma._undo ?? 0, before, '미리보기는 커밋 안 함');
  out = await p.send({ type: 'APPLY', preview: false, nodeIds: ['h'], reqId: 3 }).catch(() => []);
  assert.equal(figma._undo ?? 0, before + 1, '예외여도 한 번 커밋');
});

test('B.134 RS-D3 — 실제 연결이 잠금을 쥔 동안 기다리던 찾기에 [취소] → 걷지 않고 cancelled로 답한다', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma);
  const kids = [];
  for (let i = 0; i < 120; i++) kids.push({ type: 'RECTANGLE', id: 'k' + i, name: 'k', width: 10, height: 10, fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, visible: true }], boundVariables: {}, setBoundVariable() {} });
  const root = { type: 'FRAME', id: 'r', name: 'r', visible: true, fills: [], children: kids, parent: { type: 'PAGE', id: 'page' }, boundVariables: {}, setBoundVariable() {} };
  for (const k of kids) k.parent = root;
  registerNodes(figma, [root, ...kids]);
  p.posted.length = 0;
  const link = figma.ui.onmessage({ type: 'APPLY', preview: false, nodeIds: ['r'], reqId: 1 });
  const find = figma.ui.onmessage({ type: 'APPLY', preview: true, nodeIds: ['r'], reqId: 2 });
  await figma.ui.onmessage({ type: 'CANCEL' });
  await Promise.all([link, find]);
  const res = p.posted.filter((m) => m.type === 'APPLY_RESULT');
  const f = res.find((m) => m.reqId === 2);
  assert.equal(f.cancelled, true, '기다리던 찾기는 취소');
  assert.equal(f.candidates, undefined, '걷지 않음');
  assert.ok(!res.find((m) => m.reqId === 1).cancelled, '실제 연결은 취소하지 않음');
});

/* ---------- B.141 라이선스 강화 — 배포 빌드 잠금 · 본체 토큰 확인 · floor · seenAt · 타이머(ia-v4 §4.10 LK-D1–LK-D3) ---------- */
import { webcrypto as b141crypto } from 'node:crypto';
const B141 = {
  CACHE: 'dsl.licenseCache',
  FLOOR: 'dsl.licenseFloor',
  enc: new TextEncoder(),
  b64: (u8) => Buffer.from(u8).toString('base64url'),
};
async function b141Keys() {
  const kp = await b141crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await b141crypto.subtle.exportKey('jwk', kp.publicKey);
  return { priv: kp.privateKey, devLicense: { verifyUrl: 'http://127.0.0.1:1/verify', publicJwk: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y } } };
}
async function b141Sub(uid) {
  return B141.b64(new Uint8Array(await b141crypto.subtle.digest('SHA-256', B141.enc.encode(`design-system-linker:${uid}`))));
}
/** 시험 키쌍으로 서명한 토큰(Worker와 같은 모양). over로 클레임을 바꾼다. */
async function b141Token(priv, uid, over = {}) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { tier: 'paid', iss: 'design-system-linker-license', aud: 'design-system-linker', sub: await b141Sub(uid), iat: now, exp: now + 30 * 86400, ...over };
  const input = `${B141.b64(B141.enc.encode('{"alg":"ES256","typ":"JWT"}'))}.${B141.b64(B141.enc.encode(JSON.stringify(payload)))}`;
  const sig = B141.b64(new Uint8Array(await b141crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, B141.enc.encode(input))));
  return `${input}.${sig}`;
}
const U1 = { id: 'u1', name: 'Kim' };
const lic = (msgs) => ofType(msgs, 'LICENSE_STATUS').at(-1);

test('B.141 ① 배포 빌드 — 무료 잠금 7개 PREMIUM_REQUIRED · SET_LICENSE 무시 · 옛 모양 가짜 결과 · 가짜 서명 · 다른 sub → FREE · 저장 없음', async () => {
  const figma = installFigma();
  const p = await loadPlugin(figma, { dev: false, user: U1 });
  const locked = [
    { type: 'CREATE_TOKENS', tokens: [], base: 16 },
    { type: 'GENERATE_DARK_MODE' },
    { type: 'GENERATE_LIGHT_MODE' },
    { type: 'FIX_USER_ALIASES' },
    { type: 'SCAN_TEXT_STYLES' },
    { type: 'READ_TEXT_STYLES' },
    { type: 'CREATE_TEXT_STYLES', rows: [] },
  ];
  for (const m of locked) {
    const out = await p.send({ ...m, reqId: 1 });
    assert.equal(ofType(out, 'PREMIUM_REQUIRED').length, 1, m.type);
  }
  await p.send({ type: 'SET_LICENSE', tier: 'paid' });
  assert.equal(ofType(await p.send({ type: 'GENERATE_DARK_MODE' }), 'PREMIUM_REQUIRED').length, 1, 'SET_LICENSE는 배포 빌드에서 무시');
  // 검사 보고 M1 — 옛 모양 가짜 결과 {ok:true, tier, expiresAt}
  let out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: true, tier: 'paid', expiresAt: Date.now() + 1e12 } });
  assert.equal(lic(out).tier, 'free');
  // 서명 틀린 토큰(다른 키쌍으로 서명 — 배포 공개키와 맞지 않음)
  const { priv } = await b141Keys();
  out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: true, token: await b141Token(priv, 'u1') } });
  assert.equal(lic(out).tier, 'free');
  assert.equal(lic(out).note, t('license.verifyFailed'));
  assert.equal(lic(out).noteTip, t('license.err.sig'));
  out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: true, token: 'not.a.jwt' } });
  assert.equal(lic(out).tier, 'free');
  assert.equal(p.store[B141.CACHE], undefined, '저장 없음');
  assert.equal(ofType(await p.send({ type: 'GENERATE_DARK_MODE' }), 'PREMIUM_REQUIRED').length, 1);
});

test('B.141 ② 맞는 토큰 → PRO · 저장(token · seenAt) · 다시 열어도 PRO / 다른 sub → FREE / 저장된 토큰 바꿔치기 → 다시 열면 FREE · 지움', async () => {
  const { priv, devLicense } = await b141Keys();
  const store = {};
  let figma = installFigma();
  let p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free' });
  let out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: false, offline: false, error: 'x' } });
  out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: true, token: await b141Token(priv, 'u2') } });
  assert.equal(lic(out).tier, 'free', '다른 계정의 토큰');
  const tok = await b141Token(priv, 'u1');
  out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: true, token: tok } });
  assert.equal(lic(out).tier, 'paid');
  assert.equal(lic(out).note, t('license.noteApplied'), '사용자가 누른 확인은 글을 남긴다');
  assert.equal(store[B141.CACHE].token, tok);
  assert.equal(typeof store[B141.CACHE].seenAt, 'number');
  // 다시 열기
  figma = installFigma();
  p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free' });
  assert.equal(lic(await p.send({ type: 'GET_LICENSE' })).tier, 'paid');
  // 저장된 값을 바꿔치기(토큰 그대로 tier만) — 토큰에서 다시 읽으므로 상관없음
  store[B141.CACHE] = { ...store[B141.CACHE], expiresAt: Date.now() + 1e13 };
  figma = installFigma();
  p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free' });
  assert.ok(lic(await p.send({ type: 'GET_LICENSE' })).expiresAt < Date.now() + 31 * 864e5, '날짜는 토큰에서');
  // 토큰을 꾸밈(서명 그대로 다른 페이로드)
  const [h, , sig] = tok.split('.');
  const forged = `${h}.${B141.b64(B141.enc.encode(JSON.stringify({ tier: 'paid', exp: 9e9, iat: 9e9 })))}.${sig}`;
  store[B141.CACHE] = { ...store[B141.CACHE], token: forged };
  figma = installFigma();
  p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free' });
  assert.equal(lic(await p.send({ type: 'GET_LICENSE' })).tier, 'free');
  assert.equal(store[B141.CACHE], undefined, 'bad → 지움');
  // token 없는 옛 캐시 → FREE · 지움
  store[B141.CACHE] = { key: 'K', tier: 'paid', expiresAt: Date.now() + 864e5, lastVerified: Date.now(), userId: 'u1' };
  figma = installFigma();
  p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free' });
  assert.equal(lic(await p.send({ type: 'GET_LICENSE' })).tier, 'free');
  assert.equal(store[B141.CACHE], undefined);
});

test('B.141 ② 확인 예외(BigInt 없음 흉내) → 플러그인은 뜸 · 그 세션 FREE · 저장소는 둠 · 다시 열어 풀리면 PRO / 그 세션의 서버 거절 → floor 적고 지움', async () => {
  const { priv, devLicense } = await b141Keys();
  const store = {};
  let figma = installFigma();
  let p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free' });
  const tok = await b141Token(priv, 'u1');
  await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: true, token: tok } });
  const iat = store[B141.CACHE].iat;
  const realBigInt = globalThis.BigInt;
  const errs = [];
  const origErr = console.error;
  // 캐시를 처음 읽을 때 BigInt를 없앤다 — 늦게 불러오는 @noble이 던짐(Figma 본체에 BigInt가 없는 경우 흉내)
  let first = true;
  const breakOnCache = (k) => { if (first && k === B141.CACHE) { first = false; globalThis.BigInt = undefined; } };
  console.error = (...a) => errs.push(a.join(' '));
  figma = installFigma();
  try {
    p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free', beforeGet: breakOnCache });
  } finally {
    globalThis.BigInt = realBigInt;
    console.error = origErr;
  }
  assert.equal(lic(await p.send({ type: 'GET_LICENSE' })).tier, 'free');
  assert.ok(store[B141.CACHE], 'error는 저장소를 지우지 않는다');
  assert.ok(errs.some((e) => e.includes('[license]')), JSON.stringify(errs));
  assert.equal(ofType(await p.send({ type: 'GET_SETTINGS', reqId: 3 }), 'SETTINGS').length, 1, '플러그인의 나머지는 돈다');
  // 다시 열어 풀리면 PRO(저장소를 지우지 않았으므로)
  figma = installFigma();
  p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free' });
  assert.equal(lic(await p.send({ type: 'GET_LICENSE' })).tier, 'paid');
  let out;
  // 다시 error 세션을 만들고 서버 거절(refunded) → floor 적고 저장소 지움
  figma = installFigma();
  let once = true;
  try {
    console.error = () => {};
    p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free', beforeGet: (k) => { if (once && k === B141.CACHE) { once = false; globalThis.BigInt = undefined; } } });
  } finally {
    globalThis.BigInt = realBigInt;
    console.error = origErr;
  }
  assert.equal(lic(await p.send({ type: 'GET_LICENSE' })).tier, 'free');
  out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: false, code: 'refunded', error: 'Key was refunded' } });
  assert.equal(store[B141.CACHE], undefined);
  assert.equal(store[B141.FLOOR].u1, iat);
});

test('B.141 LK-D1b floor — 거절 뒤 옛 토큰은 키 글자를 바꿔도 받지 않음 · 새 iat 토큰은 PRO · 다른 계정 캐시는 안 지움 · server · 오프라인은 유지', async () => {
  const { priv, devLicense } = await b141Keys();
  const store = {};
  const figma = installFigma();
  const p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free' });
  const now = Math.floor(Date.now() / 1000);
  const old = await b141Token(priv, 'u1', { iat: now - 100 });
  await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: true, token: old } });
  for (const code of ['server']) {
    const out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: false, code, error: 'x' } });
    assert.equal(lic(out).tier, 'paid', code);
  }
  assert.equal(lic(await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: false, offline: true } })).tier, 'paid');
  // 다른 계정이 같은 키로 거절을 받음 → 주인의 캐시는 그대로
  figma.currentUser = { id: 'u2', name: 'Lee' };
  await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: false, code: 'taken', error: 'x' } });
  assert.ok(store[B141.CACHE]);
  figma.currentUser = U1;
  // 환불 → 지움 + floor
  let out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: false, code: 'refunded', error: 'x' } });
  assert.equal(lic(out).tier, 'free');
  assert.equal(store[B141.FLOOR].u1, now - 100);
  // 옛 토큰을 다른 키 글자로 다시 보냄 → 받지 않음
  out = await p.send({ type: 'LICENSE_VERIFIED', key: 'OTHER', result: { ok: true, token: old } });
  assert.equal(lic(out).tier, 'free');
  assert.equal(lic(out).noteTip, t('license.err.sig'));
  // 새로 서명된 토큰(iat 더 큼) → PRO
  out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K2', result: { ok: true, token: await b141Token(priv, 'u1', { iat: now }) } });
  assert.equal(lic(out).tier, 'paid');
});

test('B.141 LK-D3 타이머 — stale이면 6칸에 한 번 REQUEST_VERIFY · background 결과는 등급이 같으면 글 없음 · 저장소 받아들임 · floor면 버림 · close로 멈춤', async () => {
  const { priv, devLicense } = await b141Keys();
  const store = {};
  let figma = installFigma();
  let p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: 'free' });
  const tok = await b141Token(priv, 'u1');
  await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: true, token: tok } });
  // 마지막 확인을 25시간 전으로 → stale
  store[B141.CACHE] = { ...store[B141.CACHE], lastVerified: Date.now() - 25 * 3600e3, seenAt: Date.now() - 25 * 3600e3 };
  figma = installFigma();
  p = await loadPlugin(figma, { devLicense, user: U1, store, setLicense: false });
  assert.equal(ofType(p.posted, 'REQUEST_VERIFY').length, 1, '열 때 한 번');
  assert.equal(p.timers.filter((t) => t.on).length, 1);
  assert.equal(p.timers[0].ms, 10 * 60 * 1000);
  for (let i = 1; i <= 5; i++) assert.equal(ofType(await p.tick(), 'REQUEST_VERIFY').length, 0, `칸 ${i}`);
  assert.equal(ofType(await p.tick(), 'REQUEST_VERIFY').length, 1, '칸 6');
  assert.equal(ofType(await p.tick(), 'REQUEST_VERIFY').length, 0, '칸 7');
  // 본 시각 저장
  assert.ok(store[B141.CACHE].seenAt >= Date.now() - 5000);
  // background 결과 — 등급이 같으면 글 없음
  let out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: false, offline: true }, background: true });
  assert.equal(lic(out).note, undefined);
  out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: true, token: await b141Token(priv, 'u1') }, background: true });
  assert.equal(lic(out).note, undefined);
  const saved = { ...store[B141.CACHE] };
  // background인데 등급이 바뀜(환불) → 사유 글
  out = await p.send({ type: 'LICENSE_VERIFIED', key: 'K', result: { ok: false, code: 'refunded', error: 'x' }, background: true });
  assert.equal(lic(out).tier, 'free');
  assert.equal(lic(out).note, t('license.err.server.refunded'));
  // 다른 창이 새 캐시를 저장 → 다음 칸에 받아들이고 알림(note 없음)
  store[B141.CACHE] = { ...saved, token: await b141Token(priv, 'u1', { iat: Math.floor(Date.now() / 1000) + 5 }), iat: 0 };
  out = await p.tick();
  assert.equal(lic(out)?.tier, 'paid');
  assert.equal(lic(out).note, undefined);
  // floor가 그 iat 이상이 되면 다음 칸에 버림
  store[B141.FLOOR] = { u1: store[B141.CACHE].iat };
  out = await p.tick();
  assert.equal(lic(out)?.tier, 'free');
  assert.equal(store[B141.CACHE], undefined);
  p.close();
  assert.equal(p.timers.filter((t) => t.on).length, 0, 'close → clearInterval');
});

/* ---------- B.146 가져온 Semantic도 Dark 대상 · JSON Dark 값은 user 기록(ia-v4 §2.20 NS-D7 · NS-D8) ---------- */
test('B.146 NS-D7 · NS-D8 — 가져온 Semantic이 darkList에 나오고, JSON Dark 값은 [Create Dark]가 덮지 않음', async () => {
  const { darkList } = await import('../dist/figma-lib.mjs');
  const figma = installFigma();
  const json = JSON.stringify({
    $metadata: { tokenSetOrder: ['global', 'semantic', 'semantic-dark'] },
    global: { color: { gray: { 0: { $value: '#FFFFFF', $type: 'color' }, 50: { $value: '#F9FAFB', $type: 'color' }, 800: { $value: '#1F2937', $type: 'color' }, 900: { $value: '#111827', $type: 'color' } } } },
    semantic: { color: { background: { default: { $value: '{color.gray.0}', $type: 'color' } }, text: { default: { $value: '{color.gray.900}', $type: 'color' } } } },
    'semantic-dark': { color: { background: { default: { $value: '{color.gray.800}', $type: 'color' } } } },
  });
  const { res } = await importAll(false, json);
  assert.equal(res.failed.length, 0);
  const sem = figma._state.collections.find((c) => c.name === 'Semantic');
  const dark = sem.modes.find((m) => m.name === 'Dark');
  const bg = findVar(figma, 'Semantic', 'color/background/default');
  const tx = findVar(figma, 'Semantic', 'color/text/default');
  const g800 = findVar(figma, 'Global', 'color/gray/800');
  assert.equal(bg.getPluginData('dsl.manual'), '1'); // 가져온 변수는 여전히 직접 만든 변수
  assert.equal(readDarkPick(bg)[dark.modeId].by, 'user'); // NS-D8
  assert.equal(readDarkPick(tx)[dark.modeId], undefined); // JSON에 Dark 값이 없는 변수는 기록 없음
  const list = async () => darkList(await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getLocalVariablesAsync());
  const r = await list();
  assert.equal(r.hasSemantic, true); // NS-D7 — manual이어도 가져온 Semantic은 대상
  assert.deepEqual(r.rows.map((x) => x.name).sort(), ['color/background/default', 'color/text/default']);
  await generateDarkMode();
  assert.equal(bg.valuesByMode[dark.modeId].id, g800.id); // JSON Dark 값 그대로
  assert.equal(readDarkPick(bg)[dark.modeId].by, 'user');
  const txDark = tx.valuesByMode[dark.modeId];
  assert.equal(txDark?.type, 'VARIABLE_ALIAS'); // 가져온 Global 후보로 채움
  assert.equal(figma._state.variables.find((v) => v.id === txDark.id)?.variableCollectionId, findVar(figma, 'Global', 'color/gray/0').variableCollectionId);
});

test('B.146 NS-D8 — Dark가 아닌 모드 칸 · 색이 아닌 값은 기록하지 않음', async () => {
  const figma = installFigma();
  const json = JSON.stringify({
    $metadata: { tokenSetOrder: ['global', 'semantic', 'semantic-hc'] },
    global: { color: { gray: { 0: { $value: '#FFFFFF', $type: 'color' }, 900: { $value: '#111827', $type: 'color' } } } },
    semantic: { color: { background: { default: { $value: '{color.gray.0}', $type: 'color' } } } },
    'semantic-hc': { color: { background: { default: { $value: '{color.gray.900}', $type: 'color' } } } },
  });
  await importAll(false, json);
  const bg = findVar(figma, 'Semantic', 'color/background/default');
  assert.deepEqual(readDarkPick(bg), {});
});

/* ================= B.153 팔레트 기본 Semantic(ia-v4 §4.11 ① PS-D5) ================= */
import { applyPaletteSemantics, paletteRoleKind, PALETTE_ROLE_KEY } from '../dist/figma-lib.mjs';
import { DARK_PICK_KEY as B153_PICK } from '../dist/figma-lib.mjs';

test('B.153 paletteRoleKind — 없음 · 표시 없음 · manual · 값이 표시와 다름 · 같은 id · 다른 id', () => {
  assert.equal(paletteRoleKind({ exists: false, mark: '', manual: false, defAlias: null, target: 'g' }), 'make');
  assert.equal(paletteRoleKind({ exists: true, mark: '', manual: false, defAlias: 'g', target: 'g' }), 'kept');
  assert.equal(paletteRoleKind({ exists: true, mark: 'g', manual: true, defAlias: 'g', target: 'g' }), 'kept');
  assert.equal(paletteRoleKind({ exists: true, mark: 'g', manual: false, defAlias: 'x', target: 'h' }), 'kept');
  assert.equal(paletteRoleKind({ exists: true, mark: 'g', manual: false, defAlias: 'g', target: 'g' }), 'same');
  assert.equal(paletteRoleKind({ exists: true, mark: 'g', manual: false, defAlias: 'g', target: 'h' }), 'change');
});

test('B.153 applyPaletteSemantics — 미리보기는 쓰지 않음 · 만듦(표시) · 다시 = 그대로 · 레이어 역할은 kept · Dark 칸 옮김 규칙', async () => {
  const figma = installFigma();
  await createTokens(
    [
      { name: 'color/blue/500', category: 'color', sources: ['fill'], value: '#3366ff' },
      { name: 'color/violet/500', category: 'color', sources: ['fill'], value: '#7c3aed' },
      { name: 'color/gray/900', category: 'color', sources: ['fill'], value: '#1c1e22' },
      { name: 'color/gray/50', category: 'color', sources: ['fill'], value: '#f8faff' },
    ],
    16,
  );
  const g = (n) => findVar(figma, 'Global', n);
  const tgt = async (n) => (g(n) ? { id: g(n).id, v: g(n) } : null);
  const map = { 'color/background/brand': 'color/blue/500', 'color/text/brand': 'color/blue/500', 'color/background/default': 'color/gray/50' };

  const before = figma._state.variables.length;
  const pv = await applyPaletteSemantics(map, tgt, true);
  assert.deepEqual(pv, { made: 3, changed: 0, same: 0, kept: [], darkMode: false });
  assert.equal(figma._state.variables.length, before); // 미리보기는 쓰지 않음

  const r1 = await applyPaletteSemantics(map, tgt, false);
  assert.deepEqual(r1, { made: 3, changed: 0, same: 0, kept: [], darkMode: false });
  const brand = findVar(figma, 'Semantic', 'color/background/brand');
  assert.equal(brand.getPluginData(PALETTE_ROLE_KEY), g('color/blue/500').id);
  assert.deepEqual(brand.scopes, ['FRAME_FILL', 'SHAPE_FILL']);

  // 다시 = 그대로(세지 않음)
  assert.deepEqual(await applyPaletteSemantics(map, tgt, false), { made: 0, changed: 0, same: 3, kept: [], darkMode: false });

  // 레이어에서 만든 역할(표시 없음) — kept, 값 그대로
  const sem = figma._state.collections.find((c) => c.name === 'Semantic');
  const layerRole = figma.variables.createVariable('color/text/default', sem, 'COLOR');
  layerRole.setValueForMode(sem.defaultModeId, { type: 'VARIABLE_ALIAS', id: g('color/gray/50').id });
  // Dark 모드 — 기록 없는 칸(옛 별칭) · 기록 있는 칸
  const dk = sem.addMode('Dark');
  const textBrand = findVar(figma, 'Semantic', 'color/text/brand');
  textBrand.setPluginData(B153_PICK, JSON.stringify({ [dk]: { by: 'user', l: 'x', d: 'y' } }));
  textBrand.setValueForMode(dk, { type: 'VARIABLE_ALIAS', id: g('color/gray/900').id });
  brand.setValueForMode(dk, { type: 'VARIABLE_ALIAS', id: g('color/blue/500').id }); // 아직 계산하지 않은 칸

  const map2 = { ...map, 'color/background/brand': 'color/violet/500', 'color/text/brand': 'color/violet/500', 'color/text/default': 'color/gray/900' };
  const r2 = await applyPaletteSemantics(map2, tgt, false);
  assert.deepEqual(r2, { made: 0, changed: 2, same: 1, kept: ['color/text/default'], darkMode: true });
  assert.equal(brand.valuesByMode[sem.defaultModeId].id, g('color/violet/500').id);
  assert.equal(brand.valuesByMode[dk].id, g('color/violet/500').id); // 기록 없는 Dark 칸도 함께
  assert.equal(textBrand.valuesByMode[sem.defaultModeId].id, g('color/violet/500').id);
  assert.equal(textBrand.valuesByMode[dk].id, g('color/gray/900').id); // 직접 고른 Dark는 그대로
  assert.equal(layerRole.valuesByMode[sem.defaultModeId].id, g('color/gray/50').id); // kept — 그대로
});

/* ---------- B.154 Dark 대상 넓히기(ia-v4 §2.23 DU-D1–DU-D12) ---------- */
const B154 = await import('../dist/figma-lib.mjs');
const { useOfRoleName: useOf154, readAsOfRoleName, isInverseRoleName: inv154 } = await import('../dist/pure.mjs');
const listOf = async (figma) => B154.darkList(await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getLocalVariablesAsync());
/** 사용자 팔레트(표시 없는 계층 1 컬렉션)만 있는 파일 — 플러그인 Global 없음. */
function paletteOnlyFixture() {
  const figma = installFigma();
  withRoot(figma);
  const semantic = figma.variables.createVariableCollection('Semantic');
  semantic.setPluginData('dsl.owned', 'semantic');
  const SL = semantic.defaultModeId;
  const pal = figma.variables.createVariableCollection('Primitives');
  const P = pal.defaultModeId;
  const mkPal = (name, hex) => {
    const v = figma.variables.createVariable(name, pal, 'COLOR');
    v.scopes = ['ALL_FILLS'];
    v.setValueForMode(P, hexToRgb(hex));
    return v;
  };
  const al = (v) => figma.variables.createVariableAlias(v);
  const role = (name, val) => {
    const v = figma.variables.createVariable(name, semantic, 'COLOR');
    v.setValueForMode(SL, val && val.id ? al(val) : val);
    return v;
  };
  const byId = (id) => figma._state.variables.find((v) => v.id === id);
  const darkOf = (r) => {
    const m = B154.darkModeOf(semantic);
    return m && m !== 'pending' ? r.valuesByMode[m.modeId] : undefined;
  };
  return { figma, semantic, SL, pal, P, mkPal, al, role, byId, darkOf };
}

test('B.154 DU-D2 쓰임 읽기 — 대소문자 · 흔한 낱말 · 모름 · readAs · Inverse 대문자', () => {
  const ex = {
    'color/background/default': 'background',
    'color/Background/default': 'background',
    'bg/default': 'background',
    'brand/bg/primary': 'background',
    'color/Text/Primary': 'text',
    'color/text': 'text',
    'color/surface/raised': 'background',
    'color/fg/muted': 'text',
    'color/stroke/default': 'border',
    'color/Primary': undefined,
    'brand/primary': undefined,
    'color/Blue/500': undefined,
  };
  for (const [n, u] of Object.entries(ex)) assert.equal(useOf154(n), u, n);
  assert.equal(readAsOfRoleName('color/background/default'), undefined, '플러그인 모양은 안내 없음');
  assert.equal(readAsOfRoleName('color/Background/default'), 'background');
  assert.equal(readAsOfRoleName('bg/default'), 'background');
  assert.equal(readAsOfRoleName('color/text'), 'text', '두 마디는 안내');
  assert.equal(inv154('color/Background/Inverse'), true);
  assert.equal(inv154('color/background/inverse'), true);
});

test('B.154 DU-D1 사용자 팔레트만 · 플러그인 Global 없음 — Dark 모드 남고 채움 · 팔레트 값 · 이름 그대로 · 다시 누르면 0', async () => {
  const f = paletteOnlyFixture();
  const w = f.mkPal('white', '#ffffff');
  const ink = f.mkPal('ink', '#111827');
  const bg = f.role('color/background/default', w);
  const fg = f.role('color/text/default', ink);
  const r = await B154.generateDarkMode();
  assert.equal(r.error, undefined);
  assert.equal(r.targets, 2);
  assert.equal(r.filled, 2);
  assert.ok(B154.darkModeOf(f.semantic) && B154.darkModeOf(f.semantic) !== 'pending', 'Dark 모드를 지우지 않음');
  assert.ok(f.darkOf(bg)?.id && f.darkOf(bg).id !== w.id, 'background Dark는 다른 변수');
  assert.ok(f.darkOf(fg)?.id && f.darkOf(fg).id !== ink.id);
  assert.equal(rgbToHex(w.valuesByMode[f.P]), '#ffffff');
  assert.deepEqual(f.pal.modes.length, 1, '팔레트 모드 그대로');
  assert.equal(readDarkPick(bg)[B154.darkModeOf(f.semantic).modeId].by, 'calc');
  const again = await B154.generateDarkMode();
  assert.equal(again.filled, 0);
  assert.equal(await f.figma.variables.getLocalVariablesAsync().then((vs) => vs.filter((v) => v.variableCollectionId === f.pal.id).length), 2, '팔레트에 변수를 더하지 않음');
});

test('B.154 DU-D4 날 색 — 같은 색 Global 재사용 · 반투명 재사용 · 없으면 새로 · 같은 값이던 Dark 칸도 채움 · raw 수', async () => {
  const f = darkFixture();
  f.global.setPluginData('dsl.owned', 'global');
  f.semantic.setPluginData('dsl.owned', 'semantic');
  const g0 = f.mkGlobal('color/gray/0', '#ffffff');
  const veil = f.mkGlobal('color/gray/1000-a8', '#000000', 0.08);
  f.role('color/text/default', f.mkGlobal('color/gray/900', '#101828'));
  const D = f.semantic.addMode('Dark');
  const raw = (name, rgba) => {
    const v = f.figma.variables.createVariable(name, f.semantic, 'COLOR');
    v.setValueForMode(f.SL, rgba);
    v.setValueForMode(D, rgba); // 가져오기처럼 모든 모드에 같은 값
    return v;
  };
  const a = raw('color/background/default', hexToRgb('#ffffff'));
  const b = raw('color/shadow/default', { ...hexToRgb('#000000'), a: 0.08 });
  const c = raw('color/border/default', hexToRgb('#4a7b9d'));
  const r = await generateDarkMode();
  assert.equal(r.error, undefined);
  assert.equal(r.raw, 3);
  assert.equal(a.valuesByMode[f.SL].id, g0.id, '같은 색 Global 재사용');
  assert.equal(b.valuesByMode[f.SL].id, veil.id, '반투명도 colorKey로 재사용');
  const made = f.byId(c.valuesByMode[f.SL].id);
  assert.equal(made.variableCollectionId, f.global.id, '없으면 Global에 새로');
  assert.equal(rgbToHex(made.valuesByMode[f.L]), '#4a7b9d');
  assert.notEqual(a.valuesByMode[D].id, g0.id, '같은 값이던 Dark 칸도 채움(서피스)');
  assert.equal(readDarkPick(a)[D].by, 'calc');
});

test('B.154 DU-D3 쓰임 모름 — 건너뜀 · skipped 수 · 쓰임 모름뿐이면 targets 0 · Dark 모드 남김 없음', async () => {
  const f = paletteOnlyFixture();
  const p = f.mkPal('blue', '#2563eb');
  const x = f.role('color/Primary', p);
  const r = await B154.generateDarkMode();
  assert.deepEqual([r.targets, r.skipped], [0, 1]);
  assert.equal(x.valuesByMode[f.SL].id, p.id);
  assert.equal(readDarkPick(x)[Object.keys(x.valuesByMode).find((k) => k !== f.SL)], undefined, '기록 없음');
  const rows = await listOf(f.figma);
  assert.deepEqual(rows.rows.map((r) => [r.name, r.kind, r.state]), [['color/Primary', 'unknown', 'skipped']]);
});

test('B.154 DU-D6 후보 — 하나면 그 모드 · 둘이면 고르기 전(아무것도 안 바뀜) · 고르면 그 모드 · null이면 Dark 더함', async () => {
  const f = paletteOnlyFixture();
  const w = f.mkPal('white', '#ffffff');
  const bg = f.role('color/background/default', w);
  const dm = f.semantic.addMode('Dark mode');
  assert.equal(B154.darkModeOf(f.semantic).modeId, dm, '후보 하나');
  let r = await B154.generateDarkMode();
  assert.equal(r.error, undefined);
  assert.equal(f.semantic.modes.length, 2, 'Dark를 새로 만들지 않음');
  assert.ok(bg.valuesByMode[dm].id !== w.id);
  const night = f.semantic.addMode('Night');
  assert.equal(B154.darkModeOf(f.semantic), 'pending');
  const before = JSON.stringify(bg.valuesByMode);
  r = await B154.generateDarkMode();
  assert.equal(r.pickFirst, true);
  assert.equal(r.targets, 0);
  assert.equal(JSON.stringify(bg.valuesByMode), before);
  assert.equal(f.semantic.modes.length, 3);
  const lr = await B154.generateLightFromDark();
  assert.equal(lr.pickFirst, true);
  const list = await listOf(f.figma);
  assert.equal(list.hasDarkMode, true);
  assert.deepEqual(list.pick.modes.map((m) => m.name), ['Dark mode', 'Night']);
  assert.deepEqual(list.rows.map((x) => x.state), ['pending']);
  assert.equal(countDarkUnfilled(await f.figma.variables.getLocalVariableCollectionsAsync(), await f.figma.variables.getLocalVariablesAsync()), 0, '고르기 전은 띠 수 0');
  const pr = await B154.pickDarkMode(night);
  assert.equal(pr.changed, true);
  assert.equal(f.semantic.getPluginData(B154.DARK_MODE_KEY), night);
  assert.equal(B154.darkModeOf(f.semantic).modeId, night);
  const pn = await B154.pickDarkMode(null);
  assert.equal(pn.changed, true);
  assert.equal(f.semantic.modes.length, 4);
  assert.equal(B154.darkModeOf(f.semantic).name, 'Dark', '이름이 Dark인 모드가 먼저');
});

test('B.154 DU-D8 비교 목록 — 줄 종류 · 컬렉션 · readAs · 날 색 hex · 띠 수(countDarkUnfilled)', async () => {
  const f = paletteOnlyFixture();
  const w = f.mkPal('white', '#ffffff');
  f.role('color/background/default', w);
  f.role('color/background/raw', hexToRgb('#f4f6fa'));
  f.role('bg/subtle', w);
  f.role('color/Primary', w);
  f.semantic.addMode('Dark');
  const { rows } = await listOf(f.figma);
  const by = Object.fromEntries(rows.map((r) => [r.name, r]));
  assert.equal(rows.length, 4, '플러그인 · 팔레트 · 날 색 · 쓰임 모름 모두 줄');
  assert.deepEqual([by['color/background/default'].kind, by['color/background/default'].col, by['color/background/default'].state], ['palette', 'Primitives', 'none']);
  assert.deepEqual([by['color/background/raw'].kind, by['color/background/raw'].light.name], ['raw', '#F4F6FA']);
  assert.equal(by['bg/subtle'].readAs, 'background');
  assert.deepEqual([by['color/Primary'].kind, by['color/Primary'].state], ['unknown', 'skipped']);
  const cols = await f.figma.variables.getLocalVariableCollectionsAsync();
  const vars = await f.figma.variables.getLocalVariablesAsync();
  assert.equal(countDarkUnfilled(cols, vars), 3, '플러그인 · 팔레트 · 날 색만 셈');
});

test('B.154 DU-D5 어두운 기준 — 팔레트만이어도 판정 · [Create Light]가 Global 없이 돌고 uaDark 표시 · [Match aliases] 어두운 기준 방향', async () => {
  const f = paletteOnlyFixture();
  const d = f.mkPal('night', '#0b0f19');
  const t1 = f.mkPal('snow', '#f5f5f5');
  const bg = f.role('color/background/default', d);
  f.role('color/text/default', t1);
  const cols = async () => [await f.figma.variables.getLocalVariableCollectionsAsync(), await f.figma.variables.getLocalVariablesAsync()];
  assert.equal(darkSource(...(await cols())), true);
  const lr = await B154.generateLightFromDark();
  assert.equal(lr.error, undefined);
  assert.equal(bg.getPluginData(UA_DARK_KEY), d.id);
  assert.equal(darkSource(...(await cols())), false, '표시 뒤 어두운 기준 방향 역할은 판정에서 빠짐');
  assert.equal(collectUserAliasTargets(...(await cols())).find((x) => x.r.id === bg.id)?.dir, 'dark');
});

test('B.154 DU-D6 가져오기 — 고르기 전이면 dark · 새 dark/night/dim 세트 줄 Can\'t · 모드 수 그대로 · 다른 세트는 가져옴 · 후보 Night 하나면 겹치는 이름만 rsSameMode', async () => {
  const figma = installFigma();
  const sem = figma.variables.createVariableCollection('Semantic');
  sem.setPluginData('dsl.owned', 'semantic');
  sem.addMode('Dark mode');
  sem.addMode('Night');
  const json = JSON.stringify({
    global: { color: { gray: { 50: { $value: '#F9FAFB', $type: 'color' }, 900: { $value: '#111827', $type: 'color' } } } },
    semantic: { bg: { $value: '{color.gray.50}', $type: 'color' }, fg: { $value: '{color.gray.900}', $type: 'color' } },
    'semantic-dark': { bg: { $value: '{color.gray.900}', $type: 'color' } },
    'semantic-midnight': { bg: { $value: '{color.gray.900}', $type: 'color' } },
    'semantic-night': { fg: { $value: '{color.gray.50}', $type: 'color' } },
  });
  const { rows, res } = await importAll(true, json);
  const bad = rows.filter((r) => r.group === 'bad');
  assert.deepEqual(bad.map((r) => [r.name, r.mode, r.reason.key]).sort(), [['bg', 'dark', 'import.rsPickDark'], ['bg', 'midnight', 'import.rsPickDark']]);
  assert.equal(sem.modes.length, 3, '모드를 더하지 않음');
  assert.equal(res.failed.length, 0);
  const fg = findVar(figma, 'Semantic', 'fg');
  const nightId = sem.modes.find((m) => m.name === 'Night').modeId;
  assert.equal(fg.valuesByMode[nightId].id, findVar(figma, 'Global', 'color/gray/50').id, '맞는 후보 세트는 그 모드에');
  // 후보 Night 하나 + dark · night 세트
  const f2 = installFigma();
  const s2 = f2.variables.createVariableCollection('Semantic');
  s2.setPluginData('dsl.owned', 'semantic');
  s2.addMode('Night');
  const json2 = JSON.stringify({
    global: { color: { gray: { 50: { $value: '#F9FAFB', $type: 'color' }, 900: { $value: '#111827', $type: 'color' } } } },
    semantic: { bg: { $value: '{color.gray.50}', $type: 'color' }, fg: { $value: '{color.gray.900}', $type: 'color' } },
    'semantic-dark': { bg: { $value: '{color.gray.900}', $type: 'color' }, fg: { $value: '{color.gray.50}', $type: 'color' } },
    'semantic-night': { bg: { $value: '{color.gray.900}', $type: 'color' } },
  });
  const r2 = await importAll(true, json2);
  assert.deepEqual(r2.rows.filter((r) => r.group === 'bad').map((r) => [r.name, r.mode, r.reason.key]), [['bg', 'dark', 'import.rsSameMode']]);
  assert.equal(s2.modes.length, 2);
  const n2 = s2.modes.find((m) => m.name === 'Night').modeId;
  assert.equal(findVar(f2, 'Semantic', 'fg').valuesByMode[n2].id, findVar(f2, 'Global', 'color/gray/50').id, '겹치지 않는 dark 줄은 Night에');
});

/* ---------- B.155 이어받기 막기(ia-v4 §2.25 AD-D1–AD-D9) ---------- */
/** 예전 이어받기 파일 — 표시 없는 Global · Semantic, Semantic이 Global을 가리키고 Global 변수는 예전에 숨겨 둠. */
function legacyAdoptFixture() {
  const f = darkFixture();
  f.global._pd = {};
  f.semantic._pd = {};
  const a = f.mkGlobal('color/gray/0', '#ffffff');
  const b = f.mkGlobal('color/gray/900', '#111111');
  f.role('color/background/default', a);
  f.role('color/text/default', b);
  a._pd['dsl.origScopes'] = JSON.stringify(['FRAME_FILL']);
  a.scopes = [];
  return { ...f, a, b };
}

test('B.155 AD-D3 · AD-D5 — VAR_TABLE adopt(목록 순) · 고르기 전 쓰기(syncHiding)는 숨긴 용도 · 표시를 건드리지 않음 · 고르기 전 쓰기로 DSL Global이 생겨도 그대로', async () => {
  const f = legacyAdoptFixture();
  const p = await loadPlugin(f.figma);
  withRoot(f.figma);
  await p.send({ type: 'SET_LICENSE', tier: 'paid' });
  let out = await p.send({ type: 'GET_VAR_TABLE', reqId: 1 });
  assert.deepEqual(ofType(out, 'VAR_TABLE')[0].adopt, { names: ['Global', 'Semantic'] });
  // 고르기 전 쓰기 — 새 Global 토큰 → DSL Global(이름 겹침) · 사용자 Global의 숨김은 그대로
  await p.send({ type: 'CREATE_TOKENS', reqId: 2, tokens: [{ name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 }], base: 16 });
  const dsl = f.figma._state.collections.find((c) => c.name === 'DSL Global');
  assert.ok(dsl, 'DSL Global을 처음 쓸 때 만든다');
  assert.equal(dsl._pd['dsl.owned'], 'global');
  assert.equal(f.figma._state.collections.some((c) => c.name === 'DSL Semantic'), false, 'Semantic 쓰기가 없으면 DSL Semantic은 없음');
  assert.deepEqual(f.a.scopes, [], '숨김 그대로(쓰지 않음)');
  assert.deepEqual(origOf(f.a), ['FRAME_FILL']);
  assert.equal(f.global._pd['dsl.owned'], undefined);
  out = await p.send({ type: 'GET_VAR_TABLE', reqId: 3 });
  assert.deepEqual(ofType(out, 'VAR_TABLE')[0].adopt, { names: ['Semantic'] }, 'Global 역할은 플러그인 컬렉션이 생겨 묻지 않음');
});

test('B.155 AD-D4 · AD-D5 — Keep as mine: 기록(같은 이름 모두) · 숨긴 용도 되돌림 · ⌘Z 한 번 · 띠 없음 / 고르기 전 변수 탭 용도 고침은 Keep 뒤에도 유지', async () => {
  const f = legacyAdoptFixture();
  const p = await loadPlugin(f.figma);
  const data = withRoot(f.figma);
  // 고르기 전 변수 탭에서 b(숨김 아님)는 그대로, a의 용도를 모두 끔 → origScopes 지움(keepScopes)
  const c = f.mkGlobal('color/gray/500', '#777777');
  c._pd['dsl.origScopes'] = JSON.stringify(['FRAME_FILL']);
  c.scopes = [];
  let out = await p.send({ type: 'UPDATE_VARIABLE', reqId: 1, id: c.id, scopes: [], base: { name: c.name, values: {}, scopes: [] } });
  out = await p.send({ type: 'UPDATE_VARIABLE', reqId: 2, id: c.id, scopes: ['TEXT_FILL'], base: { name: c.name, values: {}, scopes: [] } });
  assert.equal(c._pd['dsl.scopeKept'], '1', '아직 고르지 않은 컬렉션이어도 숨긴 표시가 있으면 keepScopes');
  assert.equal(origOf(c), undefined);
  f.figma._undo = 0;
  out = await p.send({ type: 'ADOPT_COLLECTIONS', reqId: 3, use: false });
  assert.deepEqual(ofType(out, 'ADOPT_RESULT')[0], { type: 'ADOPT_RESULT', reqId: 3, use: false, names: ['Global', 'Semantic'] });
  assert.deepEqual(JSON.parse(data['dsl.adoptKeep']).sort(), [f.global.id, f.semantic.id].sort());
  assert.deepEqual(f.a.scopes, ['FRAME_FILL'], 'Keep 뒤 숨긴 용도 되돌림');
  assert.equal(origOf(f.a), undefined);
  assert.deepEqual(c.scopes, ['TEXT_FILL'], '사람이 고친 용도는 덮지 않음');
  assert.equal(f.figma._undo, 1, '⌘Z 한 번');
  assert.equal(ofType(out, 'PREREQ_STATE').length, 1);
  out = await p.send({ type: 'GET_VAR_TABLE', reqId: 4 });
  assert.equal(ofType(out, 'VAR_TABLE')[0].adopt, undefined, '띠 없음');
  // 다시 눌러도(물어볼 컬렉션 0) 아무것도 안 함
  f.figma._undo = 0;
  out = await p.send({ type: 'ADOPT_COLLECTIONS', reqId: 5, use: false });
  assert.deepEqual(ofType(out, 'ADOPT_RESULT')[0].names, []);
  assert.equal(f.figma._undo, 0);
});

test('B.155 AD-D4 — Use them: 표시를 단다(값 · 이름 그대로) · 유료는 가리킴 조건대로 숨김 유지 · 그 뒤 쓰기는 그 컬렉션에', async () => {
  const f = legacyAdoptFixture();
  const p = await loadPlugin(f.figma);
  const data = withRoot(f.figma);
  await p.send({ type: 'SET_LICENSE', tier: 'paid' });
  const out = await p.send({ type: 'ADOPT_COLLECTIONS', reqId: 1, use: true });
  assert.deepEqual(ofType(out, 'ADOPT_RESULT')[0].names, ['Global', 'Semantic']);
  assert.equal(f.global._pd['dsl.owned'], 'global');
  assert.equal(f.semantic._pd['dsl.owned'], 'semantic');
  assert.equal(data['dsl.adoptKeep'], undefined);
  assert.deepEqual(f.a.scopes, [], '가리킴 조건을 만족해 숨김 유지');
  assert.deepEqual(f.b.scopes, [], '유료 — 가리키는 Global은 새로 숨김(③)');
  await p.send({ type: 'CREATE_TOKENS', reqId: 2, tokens: [{ name: 'spacing/8', category: 'gap', sources: ['gap'], value: 8 }], base: 16 });
  assert.equal(f.figma._state.variables.find((v) => v.name === 'spacing/8').variableCollectionId, f.global.id);
  assert.equal(f.figma._state.collections.some((c) => c.name.startsWith('DSL ')), false);
});

test('B.155 AD-D6 · B.156 PL-D1 — DARK_LIST adoptSemantic · multiMode, IMPORT_PREVIEW_RESULT multiMode', async () => {
  const figma = installFigma();
  figma._userCols = true;
  const s = figma.variables.createVariableCollection('Semantic');
  figma._userCols = false;
  figma.variables.createVariable('color/background/default', s, 'COLOR').setValueForMode(s.defaultModeId, hexToRgb('#ffffff'));
  const p = await loadPlugin(figma);
  let out = await p.send({ type: 'READ_DARK_LIST', reqId: 1 });
  let dl = ofType(out, 'DARK_LIST')[0];
  assert.equal(dl.hasSemantic, false);
  assert.equal(dl.adoptSemantic, true);
  assert.equal(dl.multiMode, false);
  out = await p.send({ type: 'IMPORT_PREVIEW', reqId: 2, items: [], fields: [] });
  assert.equal(ofType(out, 'IMPORT_PREVIEW_RESULT')[0].multiMode, false);
  s.addMode('Dark');
  out = await p.send({ type: 'READ_DARK_LIST', reqId: 3 });
  dl = ofType(out, 'DARK_LIST')[0];
  assert.equal(dl.multiMode, true, '모드 2개 컬렉션(사용자 것이어도)');
  out = await p.send({ type: 'IMPORT_PREVIEW', reqId: 4, items: [], fields: [] });
  assert.equal(ofType(out, 'IMPORT_PREVIEW_RESULT')[0].multiMode, true);
});

// B.158 FX-D1 — 점검 재현(m1 · m2)과 반대: 합친 뒤에도 Dark 줄 · 팔레트 역할이 그대로
import { readMergePlan, runMerge, darkList as darkListB158 } from '../dist/figma-lib.mjs';
const mergeStubs = (figma) => Object.assign(figma, { async loadAllPagesAsync() {}, async getLocalPaintStylesAsync() { return []; }, async getLocalTextStylesAsync() { return []; }, async getLocalEffectStylesAsync() { return []; }, async getLocalGridStylesAsync() { return []; } });
test('B.158 FX-D1 — Create Dark 뒤 Light가 가리키는 Global을 합쳐도 "Light changed" 없음 · 다시 Create Dark는 바뀐 것 없음', async () => {
  const f = darkFixture();
  const g0 = f.mkGlobal('color/gray/0', '#ffffff');
  const g0b = f.mkGlobal('color/white', '#ffffff');
  const g9 = f.mkGlobal('color/gray/900', '#111111');
  f.role('color/background/default', g0b);
  f.role('color/text/default', g9);
  mergeStubs(f.figma);
  f.figma.root.children = [{ children: [] }];
  await generateDarkMode();
  assert.equal(await f.unfilled(), 0);
  const grp = (await readMergePlan({})).vars.find((g) => g.members.some((m) => m.name === 'color/white'));
  const res = await runMerge('vars', [{ key: grp.key, keepId: g0.id, removeIds: [g0b.id] }], {});
  assert.equal(res.merged, 1);
  assert.equal(await f.unfilled(), 0);
  const cols = await f.figma.variables.getLocalVariableCollectionsAsync();
  const list = darkListB158(cols, await f.figma.variables.getLocalVariablesAsync());
  assert.equal(list.rows.find((r) => r.name === 'color/background/default').state, 'calc');
  assert.equal(list.rows.some((r) => r.stale), false);
  const again = await generateDarkMode();
  assert.equal(again.filled ?? 0, 0);
});
test('B.158 FX-D1 — 팔레트가 가리키는 Global을 합쳐도 그 역할은 kept가 아니다', async () => {
  const f = darkFixture();
  const keep = f.mkGlobal('color/white-layers', '#ffffff');
  const palStep = f.mkGlobal('color/gray/0', '#ffffff');
  const newStep = f.mkGlobal('color/gray/50', '#fafafa');
  const bg = f.role('color/background/default', palStep);
  bg.setPluginData('dsl.paletteRole', palStep.id);
  mergeStubs(f.figma);
  f.figma.root.children = [{ children: [] }];
  const grp = (await readMergePlan({})).vars.find((g) => g.members.some((m) => m.id === palStep.id));
  await runMerge('vars', [{ key: grp.key, keepId: keep.id, removeIds: [palStep.id] }], {});
  assert.equal(bg.getPluginData('dsl.paletteRole'), keep.id);
  const pv = await applyPaletteSemantics({ 'color/background/default': 'x' }, async () => ({ id: newStep.id, v: newStep }), true);
  assert.deepEqual(pv.kept, []);
  assert.equal(pv.changed, 1);
});
