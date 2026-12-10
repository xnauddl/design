# Component Generator — 기준 명세 (v2)

> 2026-12-10 사용자 브리프 "Component System 전면 교체 및 신규 아키텍처 구축"과 같은 날 사용자 결정 CG-D1–CG-D6 · 복구 규칙 CG-R1–CG-R3을 옮긴 **컴포넌트 기능의 유일한 기준 문서**다(B.105).
> 옛 기획(`docs/archive/component-system-v1/` — 여러 프레임 묶기 · D1–D11 · SC-D19)과 옛 기능 명세(`docs/archive/components-v1.md`)는 기록일 뿐 기준이 아니다. 둘의 규칙을 물려받지 않는다.
> 화면 문구 · 와이어 · 상태별 모습은 단계마다(B.106–B.111) 이 문서와 `docs/ia-v4.md`에 먼저 적고 검토한 뒤 구현한다(`CLAUDE.md` "화면·기능을 바꿀 때의 순서").
> 표기: **확인됨** = 공식 타입 정의(`@figma/plugin-typings` 1.143.0 — 2026-12-10 최신. 저장소 잠금은 1.129.0)의 설명에 있음. **실기 확인 필요** = 타입 정의로 알 수 없어 Figma에서 돌려 봐야 함. 실기 확인 전에는 화면 문구 · 보고에서 확정된 동작처럼 쓰지 않는다.

## 0. 전제 (2026-12-10 감사 결과)

- 옛 컴포넌트 기능의 코드는 이미 없다 — S-1b(#181 · 2026-11-25, 마지막 코드 커밋 `1b1f419`). 이 문서는 **지운 코드를 다시 지우는 일을 계획하지 않는다.** 교체 대상은 옛 기획 문서뿐이었다(B.105에서 보관 · 대체 표시).
- 변수 계층은 **Global · Semantic · Component 셋**이다(`src/lib/tiers.ts`). 글자 모양은 텍스트 스타일이 맡는다. **Layout 계층은 없고 만들지 않는다.**
- 플러그인 UI 주 색은 semantic `primary` → **`#0C8CE9`**(`design-tokens/tokens.json`)이다. 바꾸지 않는다(CG-D6).
- 남기는 컴포넌트 관련 코드(컴포넌트 기능이 아님): `componentLike.ts` `isIconFrame` · `shortOneLine`(이름 정리), `bind.ts` `collectLocalMains` · `code.ts` `withLocalMains`(연결의 메인 컴포넌트 규칙 Q5-D1), 이름 정리 기록 `dsRole` · `dsNameKey`, 변수 Component 계층. 사용자 파일에 남은 옛 표시(`dsl.reuse` · `dsl.icon`)는 읽지도 지우지도 않는다.

## 1. 결정 (2026-12-10 사용자 — Q1–Q6 모두 A)

| # | 결정 | 이 문서에서 |
|---|---|---|
| CG-D1 | 이번 브리프로 옛 컴포넌트 기획을 **대체**한다. 기준 문서는 이 파일 하나다 | §0 · 머리 |
| CG-D2 | 메인 컴포넌트는 기준 Frame의 **복제본**으로 `Components` 페이지에 만든다. 원본 Frame · 그 디자인 · 그 변수 연결은 바꾸지 않는다 | §5 |
| CG-D3 | 입구는 **도구 탭의 독립 Component Generator**다. Variable Manager와 책임을 나눈다 | §3 · §9 |
| CG-D4 | 디자인에 적용할 때 원본은 **제자리에 숨기고** 그 위치 · 크기 기준으로 Instance를 둔다. 원본은 지우지 않는다. 실패하면 원본을 복구한다 | §8 |
| CG-D5 | Size 등은 **Variant마다 변수를 직접 연결**한다(변수 모드를 쓰지 않음). Variant 속성과 변수 매핑은 다른 개념 · 다른 객체다. 값이 다른 변수는 연결하지 않는다 | §6 |
| CG-D6 | 주 색 `#0C8CE9` 유지 | §0 |

## 2. 원칙

1. **원본 불변** — 분석 · 계획 · 생성은 기준 Frame과 다른 기존 노드를 바꾸지 않는다. 기존 Frame · 기존 Component · 기존 Variable은 어떤 단계에서도 지우거나 바꾸지 않는다(적용 단계의 "원본 숨김"(CG-D4)만 예외이며, 사용자가 적용을 고른 경우에만).
2. **읽기 · 계획 · 검증 · 실행 분리** — 화면은 계획(`GenerationPlan`)만 고치고, Figma 쓰기는 실행 모듈만 한다. 미리보기와 실행은 같은 계획 객체를 쓴다.
3. **추측 금지** — 다른 조합의 값은 기본적으로 기준 값을 복제(`cloned`)하고, 미리보기 · 결과에 "기준 값 복제"로 따로 보인다. 사용자가 "값이 달라야 함"을 표시했는데 정의(변수 · 사용자 값)가 없으면 "정의 필요"(`undefined`)로 남기고 완성된 것처럼 만들지 않는다(§4.4).
4. **지원하지 않는 것은 보이지 않거나 사유와 함께 잠근다** — API가 안 되는 속성 · 필드를 되는 것처럼 보이지 않는다(§10).
5. **Variable Manager는 읽기만** — 변수를 만들거나 지우거나 이름 · 값 · 용도를 바꾸지 않는다. 변수 목록 · 값 · 용도는 기존 읽기 함수로 가져온다(§9).
6. **이번 실행이 만든 것만 정리** — 실패 · 취소 때 지우는 대상은 그 실행의 기록(생성 목록 · `dsl.cg.genRun` 표시 · 적용 기록)에 있는 노드뿐이다(§5.3 · §8).

## 3. 흐름 (8화면)

도구 탭 목록(`#toolList`)에 줄 하나 `data-tool="component"`(이름 · 아이콘 · 문구는 B.106 명세에서 정함). 들어가면 아래 단계를 차례로 간다. 앞 단계로 돌아가도 계획은 지우지 않는다(§4.6).

| 단계 | 화면 | 사용자가 정하는 것 | 파일 쓰기 | 구현 |
|---|---|---|---|---|
| 1 | Frame 선택 · 분석 | 기준 Frame 1개 | 없음 | B.106 |
| 2 | 구조 분석 결과 | (확인만) 레이어 트리 · 속성 후보 · 변수 연결 현황 | 없음 | B.106 |
| 3 | Variant 속성 편집 | 속성 · 값 추가/삭제/이름 · 기본 값 · 값마다 달라지는 속성 표시(하위 화면으로 — 한 화면 한 결정) | 없음 | B.107 |
| 4 | 생성 범위 | 전체 / 선택한 조합 / 직접 고르기, 조합 수 확인 | 없음 | B.107 |
| 5 | 변수 매핑 | Variant 값별 레이어 · 필드 → 변수 | 없음 | B.109 |
| 6 | Text · Instance Swap · Boolean 속성 | 만들 속성과 이름 | 없음 | B.110 |
| 7 | 적용 방식 | 생성만 / 선택 영역 / 자동 / 수동, 대상 · 조합 | 없음 | B.111 |
| 8 | 미리보기 · 실행 | 실행 확인 | **있음** | B.108(생성) · B.111(적용) |

- 단계 5 · 6 · 7은 구현 전(B.108 시점)에는 화면에 없고, 실행은 "생성만"으로 동작한다. 단계가 생길 때마다 이 표를 고친다.
- 한 화면에 한 가지 결정만 둔다. 자동 분석 값과 사용자가 고친 값은 표시를 달리한다(§4.4 출처 표시).
- 실행 중에는 다른 쓰기 작업과 함께 돌지 않는다(기존 쓰기 잠금 규칙을 따른다 — ia-v4 §4.11a S-6a).

## 4. 데이터 모델

모델은 순수 데이터다(figma 의존 없음 — `node --test`로 검증). 레이어는 **노드 id가 아니라 경로**로 가리킨다 — 복제하면 id가 바뀌기 때문이다.

### 4.1 `FrameSnapshot` (분석 결과 — 읽기 전용)

```ts
type LayerPath = number[];            // 루트에서 자식 인덱스 열. 루트 = []
interface FrameSnapshot {
  rootId: string;                     // 원본 기준 Frame id(복제 원본을 찾는 데만 씀)
  takenAt: number;                    // 분석 시각 — 실행 직전 다시 읽어 바뀌었으면 막음(§7)
  nodes: SnapNode[];                  // 깊이 우선 순서
}
interface SnapNode {
  path: LayerPath; id: string; name: string; type: string;
  visible: boolean; size: { w: number; h: number };
  autoLayout?: { mode: 'HORIZONTAL' | 'VERTICAL' | 'GRID'; padding: [number, number, number, number]; gap: number; counterGap?: number; align: string; sizing: { h: string; v: string } };
  radius?: number | [number, number, number, number];
  fills?: PaintSummary[]; strokes?: PaintSummary[]; strokeWeight?: number;   // 사진 채움은 PaintSummary.kind = 'image'
  text?: { characters: string; mixed: boolean; styleId?: string; fontSize?: number; lineHeight?: string; letterSpacing?: string };
  instance?: { mainKey: string; mainId?: string; remote: boolean; inSet: boolean };
  bound: Record<string, string>;      // 필드 → 변수 id (지금 붙어 있는 연결)
  insideInstance: boolean;            // 인스턴스 안쪽(속성 · 매핑 대상 판정에 씀)
}
```

### 4.2 속성 — 종류별로 따로

```ts
type PropertyDef =
  | { kind: 'VARIANT'; id: string; name: string; values: { id: string; name: string }[]; defaultValueId: string; origin: Origin }
  | { kind: 'TEXT'; id: string; name: string; layerPath: LayerPath; defaultText: string; origin: Origin }
  | { kind: 'BOOLEAN'; id: string; name: string; layerPaths: LayerPath[]; defaultOn: boolean; origin: Origin }
  | { kind: 'INSTANCE_SWAP'; id: string; name: string; layerPath: LayerPath; preferredKeys: string[]; origin: Origin };
type Origin = 'suggested' | 'user';   // 분석 제안 · 사용자가 만들거나 고침
```

- **나누는 기준**(API가 연결할 수 있는 것 — §10 L3): 하위 레이어의 `characters` → TEXT, `visible` → BOOLEAN, 하위 인스턴스의 `mainComponent` → INSTANCE_SWAP. 그 밖의 모양 차이(크기 · 여백 · 간격 · 색 · 모서리 · 구조)는 VARIANT 축으로만 표현한다.
- TEXT · BOOLEAN · INSTANCE_SWAP을 VARIANT로 바꾸지 않는다(브리프 4-2).
- 사진 채움은 어떤 속성으로도 만들 수 없다 → 후보 목록에 "속성 불가 — Instance에서 채움을 덮어써요"로만 보인다.

### 4.3 조합

```ts
type ComboKey = string;               // VARIANT 속성 순서대로 값 id를 이은 키
interface VariantPlan {
  base: ComboKey;                     // 기준 조합 = 각 VARIANT 속성의 기본 값. 기준 Frame 복제본이 이 조합이 된다
  selected: ComboKey[];               // 실제로 만들 조합(base는 늘 포함)
  mode: 'all' | 'picked' | 'manual';  // 화면의 고르기 방식 — 결과는 selected 하나로 같다
}
```

- 가능한 조합 수 = VARIANT 속성마다 값 수의 곱. 화면은 "가능 {n}개 · 만들 {m}개"를 늘 보인다. 경고 · 상한 수치는 B.107 명세에서 정한다.
- VARIANT 속성이 0개면 조합은 기준 하나뿐이고, Component Set이 아니라 Component 하나를 만든다.

### 4.4 값의 출처 — `ValueSpec`

조합마다 레이어 · 필드의 값이 어디서 왔는지 기록한다(브리프 6절의 다섯 구분).

```ts
type ValueSource =
  | { src: 'analyzed' }                         // 기준 Frame에서 읽은 값(기준 조합)
  | { src: 'variable'; variableId: string }     // 변수 매핑(§6)으로 정해짐
  | { src: 'user'; value: number | string }     // 사용자가 직접 넣음
  | { src: 'cloned' }                           // 기준 값을 그대로 복제(바꿀 정의가 없음)
  | { src: 'undefined' };                       // 정의가 필요한데 아직 없음 — "정의 필요"
interface ValueSpec { match: Record<string, string>; layerPath: LayerPath; field: string; source: ValueSource }
// match: VARIANT 속성 id → 값 id 부분 일치(예: { size: 'sm' }) — 값 정하기 순서(아래 resolveValue)의 같은 단계 안에서만 더 많이 맞는 규칙이 이긴다. 같은 단계 · 같은 수로 맞는 규칙이 둘이면 검증 오류(단, `undefined` 표시끼리는 결과가 같으므로 오류가 아니다)
// values에 저장하는 출처는 'user' · 'undefined' 둘뿐이다. 'analyzed' · 'cloned' · 'variable'은 resolveValue가 계산해 붙이는 결과 출처다
```

- 기준 조합이 아닌 조합에서 정의가 없는 필드는 `cloned`다. 그 조합 · 레이어 · 필드에 맞는 매핑 규칙(§6)이 있으면 **매핑이 `cloned`보다 우선**한다(출처 `variable`).
- **"값이 달라야 함" 표시** = 사용자가 `{ match, layerPath, field }` 단위로 `source: { src: 'undefined' }`인 `ValueSpec`을 만드는 것이다(따로 저장할 자리 없이 `values`에 들어감). 예: `{ size: 'lg' }`의 루트 `height`. 화면은 단계 3(속성 편집)에서 값마다 "달라지는 속성"을 고르게 하고(모양 · 문구는 B.107 명세), 단계 5 매핑 · 사용자 값이 그 줄을 채우면 아래 값 정하기 순서에 따라 그 값이 쓰인다.
- **값 정하기 순서(`resolveValue` — 순수, 미리보기와 실행이 같이 씀):** 한 조합 · 레이어 · 필드의 값은 ① 맞는 `MappingRule`(§6) → ② 맞는 `ValueSpec` 중 `user` → ③ 맞는 `ValueSpec` 중 `undefined` → ④ 기준 조합이면 `analyzed`, 아니면 `cloned` 순서로 처음 나오는 것으로 정한다. 같은 단계 안에서는 `match`가 더 많이 맞는 것이 이기고, 같은 수면 검증 오류다(§7.1 — ③ `undefined`끼리는 결과가 같아 오류가 아님). 매핑 · 사용자 값을 넣어도 `undefined` 표시는 지우지 않고 가려질 뿐이다(나중에 매핑을 빼면 다시 "정의 필요"). 예: 표시 `{ size: lg, state: hover }`와 매핑 `{ size: lg }`가 함께 있으면 Large · Hover의 그 필드는 ①로 정해져 "정의 필요"가 아니다.
- 실행 때까지 값 정하기 결과가 `undefined`인 줄은 **막지 않고 경고**한다(§7.1). 그 Variant는 기준 값으로 만들고, 미리보기 · 결과 · 생성된 Variant 설명(`description`)에 "정의 필요: {레이어} {속성}"을 남긴다 — 완성된 디자인으로 보이지 않게.

### 4.5 `GenerationPlan`

```ts
interface GenerationPlan {
  snapshot: FrameSnapshot;
  properties: PropertyDef[];
  variants: VariantPlan;
  values: ValueSpec[];
  mappings: MappingRule[];            // §6
  apply: ApplyPlan;                   // §8
}
```

- 실행은 이 객체만 받는다. 실행 직전 `validate(plan)`이 오류 0이어야 한다(§7).

### 4.6 상태 · 되돌아가기

- 화면 상태 = `{ step, plan, dirty }`. 앞 단계로 돌아가도 `plan`은 그대로다.
- 앞 단계의 변경이 뒤 단계 데이터를 무효로 만들면(값 삭제 → 그 값을 쓰던 매핑 · 선택 조합) 지우지 않고 **"맞지 않음"으로 표시**해 사용자가 정리하게 한다. 검증(§7)이 그 줄을 오류로 센다.
- 기준 Frame을 바꾸면(단계 1에서 다른 Frame) 계획을 새로 시작한다 — 그 전에 확인을 받는다.

## 5. 생성 (CG-D2)

### 5.1 순서

1. 실행 직전 기준 Frame을 다시 읽어 `snapshot`과 구조가 같은지 본다(다르면 막고 다시 분석하게 함 — `validate`는 순수 함수라 이 검사는 실행 모듈이 한다).
2. `Components` 페이지를 찾는다(없으면 만들고 생성 목록에 적음). 그 안에 이번 실행의 Section을 만든다.
3. 기준 Frame을 `clone()` 해 Section으로 옮기고, 복제본과 그 안쪽의 `dsl.cg.*` 플러그인 데이터를 지운다(복제는 플러그인 데이터도 복사하므로 — §8.4 · §8.5 판정이 섞이지 않게) → `figma.createComponentFromNode(복제본)` = 기준 Component.
4. 선택한 나머지 조합마다 기준 Component를 복제하고, 그 조합의 `ValueSpec` · 매핑을 적용한다.
5. 컴포넌트 이름을 `속성=값, 속성=값` 형식으로 붙이고 `figma.combineAsVariants(컴포넌트들, Section)`.
6. TEXT · BOOLEAN · INSTANCE_SWAP 속성을 Set(또는 단일 Component)에 `addComponentProperty`로 만들고, **각 Variant의 같은 경로 레이어**에 `componentPropertyReferences`를 붙인다.
7. 결과를 검증한다(§7.2). 통과하면 끝, 아니면 §5.3.

- 원본 Frame은 1단계에서 읽기만 한다. 기존 Component(Swap 후보 · 안쪽 인스턴스의 메인)는 참조만 하고 바꾸지 않는다.
- 기준 Frame이 컴포넌트 · 인스턴스 안에 있으면 복제본을 Section으로 옮긴 뒤 만든다. 이 경우가 되는지는 **실기 확인 필요**(§10 L8).

### 5.2 기본 Variant

- 기본 Variant를 직접 지정하는 API는 없고, Figma는 **공간상 가장 왼쪽 위 Variant**를 기본으로 삼는다(`ComponentSetNode.defaultVariant` 설명 — 확인됨). 그래서 기준 조합을 Set의 왼쪽 위에 배치한다.

### 5.3 실패 · 취소 (CG-R1)

- 실행마다 **생성 목록**(메모리)에 이번 실행이 만든 노드 id를 만든 순서대로 적는다(페이지는 이번에 만들었을 때만). 동시에 만든 노드마다 플러그인 데이터 `dsl.cg.genRun = runId`를 적고, 실행이 끝까지 성공하면 Section에 `dsl.cg.genDone = runId`를 적는다.
- 실패 · 취소 시 생성 목록을 거꾸로 따라 그 노드만 지운다. 생성 목록에 없는 노드 — 기존 Frame · 기존 Component · 기존 Variable — 는 절대 지우거나 바꾸지 않는다.
- **중간에 플러그인이 꺼지면** 생성 목록은 사라지지만 표시가 남는다. 다음에 Component Generator를 열 때 `Components` 페이지에서 `dsl.cg.genRun`은 있고 `dsl.cg.genDone`이 없는 Section을 찾아 "끝나지 않은 생성 {n}개 — [지우기]"를 제안한다(자동으로 지우지 않음).
- 취소는 다음 양보 지점(노드 하나를 끝낸 뒤)에서 멈추고 위 정리를 한다.
- **⌘Z는 미확정이다.** 실행 앞뒤로 `figma.commitUndo()`를 불러 실행 하나를 되돌리기 한 단위로 묶는 것은 **목표**일 뿐이다. `commitUndo`는 플러그인 런타임 API다(지금 코드도 부른다). 2026-12-10 B.104 확인에서 `use_figma` 실행 환경이 `commitUndo is not a supported API`로 거절했는데, 이는 그 환경에 API가 없어서이며 플러그인 런타임과 무관하다 — 그래서 `use_figma` 결과로 ⌘Z 동작을 판단하지 않는다. "⌘Z 한 번으로 전체가 되돌아간다"는 Figma 플러그인 실기 실행 · 되돌리기로 확인하기 전에는 화면 문구 · 보고에 확정 기능으로 쓰지 않는다(B.108 실기 확인 항목). 
- **보조 수단 — 기록 기반 되돌리기(⌘Z와 별도):** 이번 실행이 만든 페이지 · Section · Component · Set에 플러그인 데이터 `dsl.cg.genRun = runId`를 적는다. 결과 화면의 [이번 생성 지우기]는 그 `runId`가 적힌 노드만 지운다(기존 노드는 이 표시가 없으므로 지워지지 않는다). 이번 실행이 만든 `Components` 페이지는 **안이 비었을 때만** 지운다(뒤 실행의 Section이 들어 있을 수 있으므로). 지우기 전에 그 Component의 Instance가 파일에 있는지 보고, 있으면 지우지 않고 사유를 보인다(적용(§8)으로 만든 Instance가 고아가 되는 것을 막음). ⌘Z 동작이 실기로 확인되기 전까지 화면의 되돌리기 안내는 이 버튼으로 한다(넣을지 · 문구는 B.108 명세에서 확정).

## 6. 변수 매핑 (CG-D5)

### 6.1 모델

```ts
interface MappingRule {
  id: string;
  match: Record<string, string>;      // VARIANT 속성 id → 값 id (예: { size: 'sm' }) — Variant 속성과 다른 객체
  layerPath: LayerPath;
  field: BindableField;               // §6.2 표의 필드만
  variableId: string;
}
interface MappingRow {                // 화면 표 한 줄(계산 결과)
  rule: MappingRule; currentValue: string; variableValue: string;
  status: 'ok' | 'mismatch' | 'unsupported' | 'scope' | 'existing' | 'missing';  // unsupported = 레이어에 그 필드가 없음(글자 아닌 레이어의 글자 크기 · 오토 레이아웃 아닌 프레임의 간격 등)
  reason?: string;                    // 연결 실패 이유
}
```

- 한 레이어 · 필드에 여러 규칙이 맞으면 `match`가 더 많이 맞는 규칙이 이긴다(§4.4와 같은 규칙). 같은 수로 맞는 규칙이 둘이면 검증 오류(§7.1).
- 한 Variant 값에 규칙 여러 개(높이 · 가로 여백 · 세로 여백 · 간격 · 글자 크기 · 모서리)를 둔다. 예: Small → `size.button.sm.height`, Medium → `…md.height`, Large → `…lg.height`.
- 변수 모드는 쓰지 않는다(`setExplicitVariableModeForCollection` 쓰지 않음 — CG-D5).
- 표의 열: 대상 속성 · 현재 값 · 연결할 변수 · 변수 값 · 상태 · 실패 이유(브리프 7-3).

### 6.2 붙일 수 있는 필드 (확인됨)

| 묶음 | 필드 | API |
|---|---|---|
| 크기 | `width` · `height` · `minWidth` · `maxWidth` · `minHeight` · `maxHeight` | `setBoundVariable` |
| 여백 · 간격 | `paddingTop/Right/Bottom/Left` · `itemSpacing` · `counterAxisSpacing` · `gridRowGap` · `gridColumnGap` | `setBoundVariable` |
| 모서리 | `cornerRadius` · 네 모서리 | `setBoundVariable` |
| 선 · 투명도 | `strokeWeight`(네 방향 포함) · `opacity` | `setBoundVariable` |
| 색 | 채움 · 선 단색의 `color` | `setBoundVariableForPaint` |
| 글자 | `fontSize` · `lineHeight` · `letterSpacing` · `fontWeight` · `fontFamily` · `fontStyle` · `paragraphSpacing` · `paragraphIndent` | 글자 노드 `setBoundVariable`(구간이 나뉜 글자는 `setRangeBoundVariable`) |
| 효과 | 그림자 `color` · `radius` · `spread` · `offsetX/Y` | 효과 연결 |

- 줄 높이 · 자간은 **px일 때만**(변수는 단위를 담지 못함 — 기존 규칙과 같음).
- 붙이기는 `mapping.ts`가 **필드를 지정해 직접** 한다. 기존 `applyVar.ts` `applyVariableToNodes`는 붙일 필드를 변수 이름 · 종류로 스스로 고르므로(호출 쪽이 필드를 정할 수 없음) 쓰지 않는다. 글꼴을 먼저 불러야 하는 점 · 건너뜀 사유 이름은 참고만 한다.
- 붙일 수 없는 것(정렬 · 방향 · hug/fill · 위치 · 회전 · 글자 정렬 · 케이스 · 꾸밈 · 사진)은 표에 줄을 만들지 않는다. 사용자가 그런 차이를 원하면 `ValueSpec`의 `user` 값으로만 넣는다.

### 6.3 안전 규칙

- **값 불일치 금지**: 변수 값은 기존 규칙대로 **별칭을 끝까지 따라간 기본 모드 값**이다(invariants §2 · `sameValue.ts` `valueKeyOf` · `sameNumber`). 그 조합에서 **매핑을 뺀** 값 정하기 결과(§4.4 ②–④)가 `analyzed`(기준 조합의 현재 값)이거나 `user`(사용자가 넣은 값)인데 변수 값과 다르면 `mismatch`로 막는다. 그 결과가 `cloned` · `undefined`인 조합에서는 비교하지 않고, 변수 값이 곧 그 조합의 정의가 된다(출처 `variable` — 미리보기에 그 값을 보인다).
- **용도(scopes)**: 변수 용도가 그 필드를 허용하지 않으면 `scope`로 막는다(기존 `scopes.ts` · `hiddenScopes.ts`).
- **기존 연결 보존**: 기준 Frame에서 이미 변수가 붙은 필드는 복제본에서도 그대로다. 그 필드에 다른 변수를 매핑하려 하면 `existing`으로 보이고 기본은 하지 않는다. 원본 Frame의 연결은 어떤 경우에도 바꾸지 않는다.
- **없는 변수**: 실행 직전 변수가 지워졌으면 `missing`으로 막는다.
- 매핑은 생성 단계 4에서 **새로 만든 Variant에만** 적용된다. 연결 뒤 `boundVariables`를 다시 읽어 그 변수인지, 값이 그대로인지 확인한다.

## 7. 검증

### 7.1 실행 전 (`validate(plan)` — 순수)

| 구분 | 검사 | 결과 |
|---|---|---|
| 속성 | 이름 빈칸 · 중복 · `=` `,` 포함 · 값 0개 · 값 이름 중복 · 기본 값 없음 | 오류 |
| 조합 | `selected`에 없는 값 · 중복 키 · 맞지 않음 표시(§4.6) | 오류 |
| 값 | 같은 레이어 · 필드에 같은 수로 맞는 `user` 값 둘(`undefined` 표시끼리의 겹침은 오류 아님) · 같은 수로 맞는 `MappingRule` 둘 | 오류 |
| 매핑 | `mismatch` · `scope` · `unsupported` · `missing` | 그 줄 오류(줄을 빼면 진행) |
| 속성 레이어 | 경로가 없음 · 인스턴스 안쪽 · 루트(§10 L3) · 혼합 서식 글자 | 오류 / 혼합 서식은 경고 |
| 규모 | 만들 조합 수 | 경고(수치는 B.107) |
| 정의 필요 | 값 정하기 결과가 `{ src: 'undefined' }`인 줄이 남음 | 경고(생성은 기준 값 + "정의 필요" 설명 — §4.4) |

### 7.2 실행 뒤

- 만든 Variant 수 · 이름 = 계획, 속성 정의(`componentPropertyDefinitions`) · 참조(`componentPropertyReferences`) = 계획, 매핑 연결 = 계획.
- 원본 Frame의 `boundVariables` · 크기 · 자식 수가 실행 전과 같다.
- Variable 스냅샷(컬렉션 · 모드 · 변수 수 · 이름 · 값)이 실행 전과 같다.
- 하나라도 다르면 §5.3으로 정리하고 실패로 보고한다.

## 8. 디자인 적용 (CG-D4)

### 8.1 방식

| 방식 | 대상 | 조합 |
|---|---|---|
| A 생성만 | 없음 — 기존 디자인을 바꾸지 않는다(기본) | — |
| B 선택 영역 | 사용자가 캔버스에서 고른 노드 | 대상마다 기본은 기준 조합, 바꿀 수 있음 |
| C 자동 | 기준 Frame과 구조 지문이 같은 노드(지금 페이지) — 검사를 모두 통과한 것만 | 기준 조합 |
| D 수동 | 사용자가 하나씩 고른 대상 | 대상마다 직접 고름 |

```ts
interface ApplyPlan { mode: 'none' | 'selection' | 'auto' | 'manual'; targets: ApplyTarget[] }
interface ApplyTarget { nodeId: string; combo: ComboKey; checks: CheckResult[]; include: boolean }
```

- 미리보기는 "바뀌는 대상"과 "제외 대상(사유)"을 나눠 보인다. 제외 대상은 실행하지 않는다.
- 이미 숨겨져 있는 노드 · 잠긴 노드 · 인스턴스 안쪽 노드 · 컴포넌트 자신, 그리고 **조상에 COMPONENT · COMPONENT_SET이 있는 노드**(기존 Component를 바꾸게 되므로 — §2 원칙 1)는 대상에서 뺀다.
- 기준 Frame 자신을 대상에 넣을지(기본값)는 B.111 명세 0단계에서 정한다.

### 8.2 대상 검사 (실행 전)

- 구조 지문 일치: 종류 · 자식 수 · 자식 순서 · 오토 레이아웃 방향(인스턴스에서는 자식을 더하거나 빼거나 순서를 바꿀 수 없음 — §10 L4).
- 크기 · 위치를 Instance로 재현할 수 있음(오토 레이아웃 자식이면 그 자식 설정 포함).
- 대상과 다른 값(글자 · 채움 · 보임 등)이 Instance 덮어쓰기 · 속성 값으로 모두 옮겨짐.
- 대상의 변수 연결이 Instance에서 같은 필드에 다시 붙을 수 있음.
- 하나라도 안 되면 "제외"(사유 표시). 자동(C)은 애매하면 제외한다.

### 8.3 대상 하나의 순서 (CG-R2 · CG-R3)

각 대상은 아래 순서를 지킨다. **원본을 숨기는 것은 Instance 생성 · 검증 · 상호 기록이 모두 끝난 뒤뿐이다.**

1. **적용 기록 시작** — 파일 루트 `dsl.cg.journal`(플러그인 데이터 — 이하 "적용 기록")에 `{ runId, originalId, instanceId: null, state: 'started', originalVisible }`를 적는다.
2. **Instance 생성** — 원본과 같은 부모에서 `parent.insertChild(원본 인덱스 + 1, instance)`로 넣고, 원본의 위치 · 크기 · 오토 레이아웃 자식 설정을 복사한다. 만든 바로 그 자리에서(사이에 `await` 없이) Instance에 `dsl.cg.original = originalId` · `dsl.cg.run = runId`를 적고 적용 기록에 `instanceId` · `state: 'placed'`를 적는다 — 고아 Instance를 다음 실행에서 찾을 수 있게.
3. **값 옮기기** — 덮어쓰기 · 속성 값 · 변수 연결을 넣는다.
4. **검증(숨기기 전)** — 크기 · 오토 레이아웃 자식 설정 · 보이는 값 · 변수 연결을 원본과 비교한다. 위치(경계 상자)는 비교하지 않는다 — 원본이 보이는 동안 오토 레이아웃 부모에서는 형제가 밀려 맞을 수 없다. 실패하면 7번(정리)으로 — 원본은 아직 손대지 않았으므로 Instance만 지운다.
5. **상호 기록** — 원본에 `dsl.cg.replacedBy = instanceId`를 적고(Instance 쪽은 2번에서 적음), 적용 기록에 `state: 'linked'`. 이 기록이 끝나야 다음으로 간다(CG-R3 — 숨기기 전에 복구 가능한 상태 확보).
6. **원본 숨김 · 위치 확인** — `original.visible = false`, 적용 기록에 `state: 'hidden'`. 숨긴 뒤 다시 읽어 원본이 숨겨졌는지, Instance의 경계 상자가 실행 전 원본의 경계 상자와 같은지 확인한다. 다르면 7번의 숨긴 뒤 순서로 복구한다. 맞으면 적용 기록에서 이 대상을 지운다.
7. **실패 시 정리 순서(CG-R2)**
   - 원본을 숨기기 전(1–5)에 실패: Instance가 있으면 지우고, 원본은 그대로 둔다. 원본에 `dsl.cg.replacedBy`가 적혀 있으면 지운다.
   - 원본을 숨긴 뒤(6 이후)에 실패: **먼저 원본을 다시 보이게 한다**(`visible = originalVisible`) → 다시 읽어 보이는지 **확인한다** → 확인되면 그다음에 이번 실행에서 만든 Instance를 지우고 → 원본의 `dsl.cg.replacedBy`를 지운다.
   - 원본 복구가 확인되지 않으면 **Instance를 지우지 않는다**(원본 · Instance가 모두 사라지는 상황 방지). 그 대상은 "복구 필요"로 적용 기록에 남기고 결과에 보인다.
   - 정리할 때 지우는 것은 이번 실행 적용 기록의 `instanceId`뿐이다.
8. 적용 실행 하나를 되돌리기 단위로 묶는 것도 `commitUndo`로 하되, "⌘Z 한 번"은 생성과 같이 실기 확인 전에는 확정 표현을 쓰지 않는다(§5.3).
9. 대상 하나가 끝난 뒤에만 취소를 받는다. 취소하면 다음 대상부터 하지 않는다(이미 끝난 대상은 "Instance + 숨긴 원본" 상태로 남고, [원본 되돌리기]로 되돌릴 수 있다).

### 8.4 중간 중단 · 다음 실행 (CG-R3)

- 플러그인이 중간에 꺼져도 `dsl.cg.journal`이 파일에 남는다. Component Generator를 열 때 적용 기록을 읽어 남은 대상이 있으면 "끝나지 않은 적용 {n}개"를 보이고 대상마다 상태에 맞는 복구를 제안한다.
  - `started` · `placed` · `linked`(원본 보임): Instance가 있으면 지우기 제안(원본은 그대로) · 원본의 `dsl.cg.replacedBy` 지움
  - 적용 기록에 없지만 `dsl.cg.original`이 있는 Instance(⌘Z 등으로 적용 기록만 되돌려진 경우)는 그 원본이 보이고 **원본의 `dsl.cg.replacedBy`가 이 Instance를 가리키지 않을 때만** 지우기 제안. 상호 기록이 맞으면 끝난 적용이다(사용자가 원본을 직접 다시 보이게 한 경우 포함) — 제안하지 않는다. 원본이 숨겨져 있는데 상호 기록이 없거나 원본의 `dsl.cg.replacedBy`가 다른 Instance를 가리키면 지우기를 제안하지 않고 "원본 숨김 · 기록 없음 — 직접 확인해 주세요"만 보인다(어느 쪽을 지워도 소실 위험이 있으므로). 찾는 범위는 지금 페이지뿐이다(문서 전체를 훑지 않음)
  - `hidden`(원본 숨김, 끝 기록 없음): 검증을 다시 하고 맞으면 완료로, 아니면 §8.3-7의 숨긴 뒤 순서로 복구
  - 적용 기록의 노드가 이미 없으면(사용자가 지움) 그 줄은 기록만 지운다 — 다른 노드를 찾아 지우지 않는다.
- 사용자 ⌘Z가 플러그인 데이터 기록까지 되돌릴 수 있다 — 그래서 적용 기록 판정은 늘 실제 노드(있음 · 보임 · 상호 기록)를 다시 읽고 한다.

### 8.5 [원본 되돌리기]

- 선택한 Instance(또는 그 원본)의 상호 기록을 읽어 ① 원본을 보이게 하고 ② 확인되면 ③ Instance를 지우고 ④ 원본의 `dsl.cg.replacedBy`를 지운다. 순서는 §8.3-7과 같다.
- **여러 번 눌러도 안전하다(멱등)**: 원본이 이미 보이고 Instance가 없으면 노드는 바꾸지 않고, 원본에 남은 `dsl.cg.replacedBy`만 지운 뒤 "이미 되돌렸어요"로 끝낸다(③과 ④ 사이에 중단된 경우). 상호 기록이 서로 맞지 않으면(다른 id를 가리킴) 아무것도 지우지 않고 사유를 보인다.

## 9. 모듈 · Variable Manager 경계 (CG-D3)

| 모듈(제안 경로) | 책임 | Figma 쓰기 |
|---|---|---|
| `src/component/model.ts` | §4 타입 · 순수 도우미 | 없음 |
| `src/component/analyze.ts` | 기준 Frame → `FrameSnapshot`, 속성 후보 제안 | 없음 |
| `src/component/plan.ts` | 조합 계산 · `ValueSpec` 풀이 · 매핑 표 계산 | 없음 |
| `src/component/validate.ts` | §7.1 | 없음 |
| `src/component/generate.ts` | §5 (생성 목록 · 표시 · 정리 포함) | 있음 |
| `src/component/mapping.ts` | §6 연결 실행 · 확인 | 있음(새 Variant에만) |
| `src/component/props.ts` | 속성 만들기 · 참조 붙이기 | 있음(새 Component에만) |
| `src/component/apply.ts` | §8 (적용 기록 · 복구 · [원본 되돌리기]) | 있음 |
| `src/ui/generator/*.ts` | 8화면 — `ui.ts`에는 도구 줄 입구만(`src/ui/components/`는 디자인 시스템 부품이라 이름을 나눔) | 없음(메시지만) |

- 메시지는 `CG_` 접두사로 `src/shared/messages.ts`에 더한다(목록은 단계마다 명세에서 정함). `code.ts`는 받은 메시지를 위 모듈로 넘기기만 한다.
- **Variable Manager에서 가져다 쓰는 것(읽기만)**: 변수 목록 · 값(`collectVars` / `GET_VARIABLES`, `varTable.ts`), 같은 값 판정(`sameValue.ts`), 용도 판정(`scopes.ts` · `hiddenScopes.ts` · `varKind.ts`), 붙이는 방식은 참고만(`applyVar.ts` — 부르지 않음, §6.2). 이 파일들의 동작 · 데이터 구조는 바꾸지 않는다. 바꿔야 하면 그 단계 명세에 따로 적고 회귀 검사를 더한다.
- 재사용하는 공용 기반: 쓰기 잠금 · `reqId` · 취소 신호(ia-v4 §4.11a S-6a), `src/ui/components/*`, 디자인 토큰.
- 옛 코드(`git show 1b1f419:…`)의 `structFingerprint`(§8.2 지문) · `placement.ts`(§8.3-2 자리 맞추기) · `exposeProperties`(§5.1-6)는 참고만 한다. 규칙은 이 문서를 따른다.

## 10. Figma Plugin API 제약

| # | 제약 | 대응 | 확인 |
|---|---|---|---|
| L1 | 빈 Component Set을 만들 수 없다(`combineAsVariants`는 Component 1개 이상). 기본 Variant 지정 API가 없고 왼쪽 위 Variant가 기본이다 | 기준 Component를 먼저 만들고 묶는다. 기준 조합을 왼쪽 위에 둔다 | 확인됨 |
| L2 | VARIANT 속성은 `deleteComponentProperty`로 지울 수 없다. 이름은 `editComponentProperty`로 바꿀 수 있다 | 계획 단계에서만 편집하고, 만든 뒤 값을 지우려면 그 Variant를 지운다(이 기능 범위 밖) | 확인됨 |
| L3 | 컴포넌트 속성은 **하위 레이어**의 `visible` · `characters` · `mainComponent` 셋에만 연결된다. 루트 · 색 · 크기 · 사진은 안 된다 | §4.2 나누는 기준. 루트 보임 · 사진은 후보에서 뺌 | 확인됨 |
| L4 | Instance에서 자식을 더하거나 빼거나 순서를 바꿀 수 없다(SLOT 제외) | 구조 차이는 Variant로만. 적용 대상은 구조 지문이 같아야 함 | 확인됨(SLOT은 이 기능에서 쓰지 않음) |
| L5 | 원자적 트랜잭션 · 롤백 API가 없다. `commitUndo`는 되돌리기 단위를 나누는 플러그인 API다(`use_figma` 환경에는 없음) | 생성 목록 · 적용 기록 + 보상 정리(§5.3 · §8.3) · `commitUndo`로 되돌리기 단위 묶기 · 보조로 기록 기반 [이번 생성 지우기] · [원본 되돌리기] | 트랜잭션 없음은 확인됨 · "실행 하나 = ⌘Z 한 번"은 플러그인 실기 확인 필요 |
| L6 | 정렬 · 방향 · hug/fill · 위치 · 회전 · 글자 정렬 · 케이스 · 꾸밈 · 사진은 변수를 붙일 수 없다. 줄 높이 · 자간은 px만 | §6.2 표에 없는 필드는 줄을 만들지 않음 | 확인됨 |
| L7 | 라이브러리(원격) 컴포넌트는 바꿀 수 없다. Swap 후보는 id가 아니라 **key**로 적는다(`preferredValues`) | Swap 후보는 key로 저장. 원격 컴포넌트는 참조만 | 확인됨 |
| L8 | 컴포넌트 · 인스턴스 안의 노드는 `createComponentFromNode`로 바꿀 수 없다 | 복제본을 Section으로 옮긴 뒤 만든다 | 오류 조건은 확인됨 · 옮긴 복제본으로 되는지는 실기 확인 필요 |
| L9 | Primary · Hover 같은 뜻은 멈춘 디자인에서 읽을 수 없다 | 속성 · 값 이름은 제안만, 사용자가 확정 | — |
| L10 | Variant를 바꿀 때 TEXT · BOOLEAN 값이 이어지는지는 각 Variant의 같은 역할 레이어에 같은 속성이 연결돼 있어야 한다 | §5.1-6 경로 기준으로 모든 Variant에 연결 | 속성을 Set에 만든다는 것은 확인됨 · 값 이어짐은 실기 확인 필요 |
| L11 | 혼합 서식 글자에 TEXT 속성을 붙이면 값을 바꿀 때 서식이 어떻게 되는지 알 수 없다 | 기본은 붙이지 않고 경고 | 실기 확인 필요 |
| L12 | 플러그인은 `documentAccess: dynamic-page` — 메인 컴포넌트 · 페이지는 비동기 함수로 읽는다(`getMainComponentAsync` · `loadAsync`) | 모든 읽기를 비동기로 | 확인됨 |

## 11. 테스트

| 종류 | 내용 | 단계 |
|---|---|---|
| 기존 4검사 | `npx tsc --noEmit` · `npm test` · `npm run verify:i18n` · `verify-bind-flow` — 매 단계 | 전부 |
| 순수 | 조합 수 · 중복 · 무효 · 기본 값 · 전체/선택/직접 고르기 · `ValueSpec` 우선순위 · 맞지 않음 표시 | B.107 |
| 순수 | 매핑 상태(`mismatch` · `scope` · `unsupported` · `existing` · `missing`) | B.109 |
| Figma 목 | 분석 전후 원본 불변 · 생성 성공 · 각 단계에 실패를 주입해 이번 실행이 만든 노드 0 · 기존 노드 불변 | B.106 · B.108 |
| Figma 목 | 적용 각 단계(§8.3 1–6)에 실패 주입 → 원본 보임 · Instance 없음, 또는 "복구 필요"로 둘 다 남음(둘 다 없음은 절대 아님) · 적용 기록 복구 · [원본 되돌리기] 두 번 | B.111 |
| 회귀 | **Variable 스냅샷**(컬렉션 · 모드 · 변수 수 · 이름 · 값 · 용도)과 대상 밖 노드의 `boundVariables`가 실행 전후로 같음 | B.108부터 매번 |
| 실기 | §10의 "실기 확인 필요" 항목 · "실행 하나 = ⌘Z 한 번"(플러그인 클릭으로 — `use_figma` 결과로 대신하지 않음) · 기본 Variant · 값 이어짐 — 자동 테스트와 따로 보고. 실기로 확인하지 않은 것은 "검증 완료"로 쓰지 않는다 | 각 단계 |

## 12. 단계

B 번호는 계획이며 PR을 열 때 확정한다(다른 작업과 겹치면 다음 번호). 각 단계는 `CLAUDE.md` 7단계(질문 묶기 → 대략 시안 → 명세 → 코드 대조 검토 → 정밀 시안 → 구현 → 실기 확인)를 따로 돈다. 앞 단계의 범위를 당겨 오지 않는다.

| B | 범위 | 파일 쓰기 | 완료 조건 |
|---|---|---|---|
| B.105 | 이 문서 · 옛 기획 보관과 대체 표시 · 가리킴 정리 | 문서만 | 기준 문서 하나 · 검토 중대 결함 0 |
| B.106 | 도구 탭 줄 · 단계 1–2(분석) · `model.ts` · `analyze.ts` · `@figma/plugin-typings` 1.143.0으로 올림 | 없음 | 분석 전후 원본 불변 테스트 · 실기 분석 확인 |
| B.107 | 단계 3–4(속성 편집 · 조합) · `plan.ts` · `validate.ts` | 없음 | 순수 테스트 · 조합 수 표시 |
| B.108 | 단계 8 생성(생성만) · `generate.ts` · [이번 생성 지우기] | 있음 | 실패 주입 정리 · 기록 기반 지우기 테스트 · Variable 스냅샷 · 실기(기본 Variant · ⌘Z 한 번) |
| B.109 | 단계 5 매핑 · `mapping.ts` | 있음(새 Variant만) | 상태 테스트 · 실기 연결 확인 |
| B.110 | 단계 6 속성(TEXT → BOOLEAN → INSTANCE_SWAP) · `props.ts` | 있음(새 Component만) | 참조 검증 · 실기 값 이어짐 |
| B.111 | 단계 7 적용(B · D 먼저, C 자동은 마지막) · `apply.ts` · 적용 기록 · [원본 되돌리기] | 있음 | §8 실패 주입 테스트 · 실기 복구 확인 |
| B.112 | 정리 · 전체 검증(브리프 13장 Phase 6의 14개 항목) | 있음 | 자동 테스트와 실기 확인을 나눈 보고 |

## 13. 열린 결정

- **OD-1 유료 범위** — 지금 규칙("기존 자산을 다루는 일은 Free, 새로 만드는 일은 Paid" — `src/lib/entitlements.ts`)대로면 분석 · 계획은 무료, 생성 · 적용은 유료다. 확정 전까지 이 문서는 잠금을 정하지 않는다(B.106 명세 0단계에서 묻는다).
