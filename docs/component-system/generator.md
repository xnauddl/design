# Component Generator — 기준 명세 (v2)

> 2026-12-10 사용자 브리프 "Component System 전면 교체 및 신규 아키텍처 구축"과 같은 날 사용자 결정 CG-D1–CG-D6 · 복구 규칙 CG-R1–CG-R3을 옮긴 **컴포넌트 기능의 유일한 기준 문서**다(B.105).
> 옛 기획(`docs/archive/component-system-v1/` — 여러 프레임 묶기 · D1–D11 · SC-D19)과 옛 기능 명세(`docs/archive/components-v1.md`)는 기록일 뿐 기준이 아니다. 둘의 규칙을 물려받지 않는다. 2026-12-11 개정(OD-2 ⓒ)으로 "선택한 Frame 안의 여러 후보를 묶어 Set으로 만드는" 방향이 되었지만, 규칙은 이 문서(본문 · 부록 B의 정본 ID)만 따른다.
> **2026-12-11 개정 요지:** 선택한 Frame은 **분석 컨테이너**이고 Component 후보가 아니다(SCAN-001). 그 안 모든 깊이의 FRAME(아이콘 Frame 포함)이 Component 후보다. 구조가 같고(STRUCT) 독립 근거가 둘 이상인(GROUP-003) 후보끼리 Component Set 후보가 된다. Variant는 **실제 찾은 값과 조합만** 쓴다(G-1 — 빠진 조합은 만들지 않음). 원본은 생성 중에 바꾸지 않고, 원본을 숨기고 Instance로 바꾸는 일은 따로 승인하는 B.111 적용에서만 한다. 규칙 ID 정본은 부록 A · B의 긴 ID이고, 이 문서의 CG-D · CG-R · CG6-D · OD · L ID도 그대로 둔다.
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
| CG-D2 | 메인 컴포넌트는 승인된 **후보마다 만든 작업용 복제본**으로 `Components` 페이지에 만든다(2026-12-11 개정 — 옛 문구 "기준 Frame의 복제본"). 선택한 Frame(분석 컨테이너) 자체는 복제 · Component화하지 않는다. 원본 후보 · 그 디자인 · 그 변수 연결은 바꾸지 않는다(ARCH-006 · ARCH-007 · GEN-003 · GEN-004) | §5 |
| CG-D3 | 입구는 **도구 탭의 독립 Component Generator**다. Variable Manager와 책임을 나눈다 | §3 · §9 |
| CG-D4 | 디자인에 적용할 때 원본은 **제자리에 숨기고** 그 위치 · 크기 기준으로 Instance를 둔다. 원본은 지우지 않는다. 실패하면 원본을 복구한다. **경계(2026-12-11 Q1 A):** 이 적용은 생성과 다른 단계(B.111)이고 생성 승인과 **따로 승인**받는다. 생성(GEN — B.108)은 원본을 바꾸거나 숨기거나 Instance로 바꾸지 않는다(GEN-003 · GEN-025) | §8 |
| CG-D5 | Size 등은 **Variant마다 변수를 직접 연결**한다(변수 모드를 쓰지 않음). Variant 속성과 변수 매핑은 다른 개념 · 다른 객체다. 값이 다른 변수는 연결하지 않는다 | §6 |
| CG-D6 | 주 색 `#0C8CE9` 유지 | §0 |

## 2. 원칙

1. **원본 불변** — 분석 · 계획 · 승인 · 생성은 선택한 Frame(분석 컨테이너) · 원본 후보 · 다른 기존 노드를 바꾸지 않는다(ARCH-006 · GEN-003). 기존 Frame · 기존 Component · 기존 Variable은 어떤 단계에서도 지우거나 바꾸지 않는다. 예외는 B.111 적용의 "원본 숨김"(CG-D4) 하나이며, 생성 승인과 따로 적용을 승인한 경우에만이다.
2. **읽기 · 계획 · 검증 · 실행 분리** — 화면은 계획(`GenerationPlan`)만 고치고, Figma 쓰기는 실행 모듈만 한다. 미리보기와 실행은 같은 계획 객체를 쓴다.
3. **추측 금지 · 찾은 것만(G-1)** — Variant의 값과 조합은 실제 후보에서 찾은 것만 쓴다. 빠진 조합은 만들지 않고, 기존 Variant를 복제해 채우지 않는다(VAR-016 · 017 · 020 · 021 · GEN-021). 각 Variant의 값은 **자기 원본 후보에서 읽은 값**(`analyzed`)이며, 다른 Variant의 값을 복제한 값(옛 `cloned`)은 없다(§4.4). 전체 조합 수와 찾은 조합 수는 따로 보인다.
4. **지원하지 않는 것은 보이지 않거나 사유와 함께 잠근다** — API가 안 되는 속성 · 필드를 되는 것처럼 보이지 않는다(§10).
5. **Variable Manager는 읽기만** — 변수를 만들거나 지우거나 이름 · 값 · 용도를 바꾸지 않는다. 변수 목록 · 값 · 용도는 기존 읽기 함수로 가져온다(§9).
6. **이번 실행이 만든 것만 정리** — 실패 때, 또는 취소 뒤 사용자가 되돌리기를 고른 때(GEN-037) 지우는 대상은 그 실행의 기록(생성 목록 · `dsl.cg.genRun` 표시 · 적용 기록)에 있는 노드뿐이다(§5.3 · §8 · ROLLBACK-001). 기록은 둘로 나눈다: **pluginData**(`dsl.cg.*` — 노드에 남는 공유 표시, 다른 편집자도 봄)와 **clientStorage**(로컬 진행 상태 · 복구 목록 — 이 사용자 컴퓨터에만). 복구는 둘과 실제 노드를 대조해 판단하고(RECOVERY-004), pluginData는 완전한 잠금이 아니다(동시 편집을 막지 못함 — TECH-012).
7. **분석 · 생성 · 적용의 승인 경계** — 분석(B.106)은 파일을 바꾸지 않고 승인도 없다. 생성(B.108–B.110)은 승인 계획(APPROVAL)에 있는 Set · 단일 Component만 만든다. 원본 적용(B.111)은 생성 승인과 별도로 승인받는다(CG-D4).

## 3. 흐름 (8화면)

도구 탭 목록(`#toolList`)에 줄 하나 `data-tool="component"`(이름 · 아이콘 · 문구는 §3.1). 들어가면 아래 단계를 차례로 간다. 앞 단계로 돌아가도 계획은 지우지 않는다(§4.6).

| 단계 | 화면 | 사용자가 정하는 것 | 파일 쓰기 | 승인 | 구현 |
|---|---|---|---|---|---|
| 1 | Frame 선택 · 분석 | 분석할 Frame 1개(분석 컨테이너 — 그 자체는 후보 아님) | 없음 | 없음 | B.106 |
| 2 | 분석 결과 | (확인만) 후보 · Set 후보와 근거 · Variant 제안 · 전체/찾은 조합 수 · 기존 Instance · 아이콘 두 목록 · 상태 | 없음 | 없음 | B.106 |
| 3 | Set · Variant 검토 | Set 묶음 받기/풀기 · 축 · 값 이름 · 기본 Variant(찾은 조합 중) · 단일 Component(하위 화면으로 — 한 화면 한 결정) | 없음 | 없음 | B.107 |
| 4 | 생성 범위 | 만들 Set · 단일 Component, Set 안에서는 **찾은 조합 중** 전체 / 일부(빠진 조합은 고를 수 없음) | 없음 | 없음 | B.107 |
| 5 | 변수 매핑 | Variant 값별 레이어 · 필드 → 변수 | 없음 | 없음 | B.109 |
| 6 | Text · Instance Swap · Boolean 속성 | 만들 속성과 이름 | 없음 | 없음 | B.110 |
| 7 | 미리보기 · 생성 승인 · 실행 | 승인 계획 확인 · Set 단위 승인(APPROVAL-009) · 실행 | **있음**(새 노드만 — 원본 불변) | **생성 승인** | B.108 |
| 8 | 적용(원본 숨김 + Instance) | 적용 방식 · 대상 · 조합 · 적용 승인 | **있음**(원본 숨김) | **적용 승인**(생성 승인과 별도 — CG-D4) | B.111 |

- 단계 5 · 6 · 8은 구현 전(B.108 시점)에는 화면에 없고, 실행은 "생성만"으로 동작한다. 단계가 생길 때마다 이 표를 고친다.
- 생성(7)과 적용(8)은 승인을 따로 받는다. 생성을 승인해도 원본은 바뀌지 않는다(§2 원칙 1 · 7).
- 한 화면에 한 가지 결정만 둔다. 자동 분석 값과 사용자가 고친 값은 표시를 달리한다(§4.4 출처 표시).
- 실행 중에는 다른 쓰기 작업과 함께 돌지 않는다(기존 쓰기 잠금 규칙을 따른다 — ia-v4 §4.11a S-6a).

### 3.1 B.106 화면 — 도구 탭 줄 · 1단계 분석 · 2단계 결과 (2026-12-10 사용자 결정 CG6-D1–CG6-D7)

**결정(B.106 0단계 · 대략 시안 승인):** CG6-D1 베타 동안 전부 무료(OD-1 = C — 잠금 없음) · CG6-D2 줄 이름 "컴포넌트 만들기" · CG6-D3 캔버스에서 고른 뒤 [분석] 버튼(선택이 바뀌어도 저절로 분석하지 않음) · CG6-D4 분석할 Frame(분석 컨테이너)은 FRAME만(2026-12-11 개정 — 옛 "기준은 FRAME만". 그 Frame 자체는 Component 후보가 아님 — SCAN-001) · CG6-D5 Variant 축은 Set 후보 멤버 이름의 낱말로만 제안하고 기본 미선택(2026-12-11 개정 — 옛 "레이어 · 변수 이름 낱말". 변수 이름 낱말은 속성 차이 근거의 보조로만 — §3.1 ⓓ) · CG6-D6 레이어 2,000개 상한(실기에서 속도를 보고 조정 — 2026-12-11: 상한은 그대로, 세는 범위는 선택한 Frame 아래 **탐색 대상 전체**(재귀)이며 넘으면 전체 분석을 거절하고 부분 결과는 내지 않음 · 안내 문구를 그 기준으로 고침) · CG6-D7 아직 만들지 않은 단계(3–8)는 화면에 보이지 않는다 · 줄 끝에 회색 글자 "베타 · 무료"(배지 모양 아님 — 2026-12-10 사용자 확정).

**① 도구 목록 줄** — `#toolList` 맨 아래에 넷째 줄 `data-tool="component"`. 아이콘 `component`(lucide — `scripts/gen-icons.mjs` 세트에 더함), 제목 `tools.component` "컴포넌트 만들기", 설명 `tools.componentSub` "고른 Frame 안의 Frame들로 Component와 Variant를 만들어요"(2026-12-11 개정), 끝에 회색 글 `tools.beta` "베타 · 무료"(배지 모양 아님 — 옛 주황 `.beta-badge`는 쓰지 않음) + `chevron-right`. 🔒 없음(CG6-D1). 누르면 1단계 화면, 머리 "‹ 컴포넌트 만들기"(`toolHead` 공통 머리 · `TOOL_TITLE`에 `component`).

**② 단계 줄** — 머리 아래 한 줄 "1 분석 › 2 결과". 지금 단계는 굵게, 갈 수 있는 다른 단계는 버튼(2는 결과가 있을 때만 버튼). 3단계 이후는 그 B가 구현될 때 더한다(CG6-D7). 카드로 감싸지 않는다. 단계를 오가는 길은 이 줄뿐이다(아래 ⑤). 화면 전체를 `.tool-panel` 클래스의 `#toolComponent`로 감싼다(공통 오류 상자의 "그 카드" 판정 `cardOf` — C-D14).

**③ 1단계 — 분석할 Frame 선택 · 분석**
- **고른 것 읽기(`CG_PEEK`)** — 조용한 읽기다. 보내는 때: 도구 탭이 보이고 · 이 화면 1단계이고 · 최소화가 아니고 · 분석 중이 아닐 때, ㉠ 1단계에 들어올 때 ㉡ 그동안 `SELECTION_STATE`가 올 때 ㉢ 탭 · 최소화에서 돌아올 때. 다른 쓰기 작업 중이면 보내지 않고 미뤘다가 쓰기가 끝나면 한 번 보낸다(도구 화면 조용한 읽기 규칙 — `toolRead` · `palRequestCount`와 같음). `CG_PEEK`는 `lastSentMsg`(오류 상자 [다시 시도] 대상)를 바꾸지 않는다.
- 코드는 지금 선택을 가볍게 읽어 `CG_PEEK_RESULT { reqId, frame?: { id, name, w, h, layers }, reason?: 'none' | 'multi' | 'notFrame' | 'tooMany' | 'error' }`로 답한다. `layers`는 선택한 Frame 아래 **탐색 대상 전체**(모든 깊이 · 인스턴스 자신은 세고 그 안쪽은 세지 않음 · 선택한 Frame 자신은 세지 않음)의 레이어 수다. 2,000개를 센 뒤 탐색 대상이 하나라도 더 남아 있으면 **2,001번째 레이어는 읽지 않고** 거기서 멈추고 `tooMany`로 답한다(지금 코드는 2,001번째를 센 뒤 멈춤 — 구현 대상). 읽다 실패하면 `reason: 'error'`(ERROR 메시지를 보내지 않음 — Toast 없음). 지난 `reqId`의 답은 버린다.
- 화면: 소제목 "분석할 Frame" + 줄 하나(위아래 구분선, 높이 32) — 이름 · 오른쪽 회색 "FRAME · 레이어 {n}개 · {w} × {h}". 아래 회색 안내 `cg.readOnlyNote` "분석은 파일을 바꾸지 않아요. 고른 Frame 안의 Frame들을 Component 후보로 찾아요. 만들 때도 원본은 그대로 두고 복제본으로 만들어요."(2026-12-11 개정)
- 첫 답을 기다리는 동안: 줄 자리에 회색 `cg.reading` "선택을 읽는 중…", [분석] 잠금(툴팁 같은 글).
- 막힘(줄 대신 회색 안내 한 줄, [분석] 잠금 `aria-disabled` + 같은 글 툴팁): `none` → `cg.pickFrame` "캔버스에서 Frame 하나를 선택하세요" · `multi` · `notFrame` → `cg.oneFrame` "Frame 하나만 분석할 수 있어요"(2026-12-11 개정 — 옛 "Frame 하나만 기준이 될 수 있어요") · `tooMany` → `cg.tooMany` "고른 Frame 안의 레이어가 너무 많아요 — 안쪽 레이어를 모두 합쳐 2,000개까지 분석할 수 있어요"(2026-12-11 개정 — 선택한 Frame의 전체 탐색 대상 기준) · `error` → `cg.peekError` "선택을 읽지 못했어요 — 다시 선택해 보세요". 다른 쓰기 작업 중이면(`writeLockReason()`) 줄은 마지막 답 그대로 두고 [분석] · [다시 분석]은 그 사유로 잠근다. 오류 상자의 [다시 시도]는 잠그지 않고 누르면 그 사유를 상태 자리에 보인다(지금 `showError`의 쓰기 잠금 처리와 같음 — 분석은 읽기지만 같은 규칙을 따른다).
- **분석(`CG_ANALYZE { reqId, nodeId }`)** — 아래 고정 줄 오른쪽 [분석](주 버튼). 누르면 버튼이 "분석 중…"으로 잠기고 **선택 줄을 그 Frame으로 고정**한다(분석 중에는 `CG_PEEK`를 보내지 않음 — 끝나면 다시 보냄). 답 `CG_ANALYSIS`가 오면 결과를 저장하고, 지금 이 화면 1단계가 보이면 2단계로 간다. 분석 중 다른 탭 · 도구 목록으로 나갔으면 결과만 저장하고(그 `reqId`가 마지막 분석이면) 다시 들어올 때 2단계를 보인다. 더 새 분석을 보냈으면 옛 답은 버린다.
- 실패: 코드는 `nodeId`를 다시 읽어 없거나 FRAME이 아니거나 탐색 대상이 2,000개를 넘거나(위와 같이 2,001번째를 읽기 전에 멈춤) 읽다 실패하면 `ERROR`(op `CG_ANALYZE`)로 답한다. 오류 문구: 없음 → `cg.err.gone` "분석할 Frame을 찾지 못했어요"(2026-12-11 개정 — 옛 "기준 Frame을 찾지 못했어요") · FRAME 아님 → `cg.err.notFrame` "Frame만 분석할 수 있어요" · 상한 → `cg.err.tooMany`(`cg.tooMany`와 같은 글로 바꿈 — 옛 "레이어가 너무 많아요(2,000개까지)") · 다음 할 일 `cg.errAction` "캔버스에서 Frame을 다시 고른 뒤 분석해 보세요". 상한을 넘으면 **전체 분석을 거절**하고 부분 결과는 만들지 않는다(그래서 B.106에는 "부분 완료"가 상한 때문에 생기지 않음 — ANALYSIS-003). UI는 그 오류를 상태 자리 `#cgStatus`(1단계 [분석] 위)에 공통 오류 상자로 보이고 1단계에 남는다. 상자의 [다시 시도]는 새 `reqId`로 **지금 선택 줄의 Frame**에 `CG_ANALYZE`를 보낸다(`lastSentMsg`를 다시 보내지 않음 — 특례로 둠). 실패 뒤 PEEK 답이 다른 Frame(또는 막힘)을 알려 오면 그 오류 상자를 지운다 — 상자는 늘 지금 보이는 줄의 Frame에 대한 것이다. 상자가 있는 동안 [다시 시도]가 그 카드의 유일한 주 버튼(C-D14).
- 분석은 읽기만 한다 — 노드 · 플러그인 데이터 · 선택 · 뷰포트 어느 것도 바꾸지 않는다. 쓰기 잠금 목록(`opPending`의 `write`)에 넣지 않는다. 인스턴스 안으로 들어가지 않는다(인스턴스 노드 자신만 `SnapNode`로 넣음 — 2,000개 상한이 읽는 양을 지킴). 분석 시간의 최종 수치는 정하지 않는다(실기로 상한과 함께 조정).

**④ 2단계 — 분석 결과** (`CG_ANALYSIS { reqId, snapshot: FrameSnapshot, analysis: CgAnalysis }` — §4.1 · 아래 "분석 규칙(2026-12-11 개정)". 지금 코드의 `candidates`는 구현 때 `analysis`로 바뀜)
- 두 칸(왼쪽 55% · 오른쪽 45%). 칸마다 자기 스크롤 상자(남은 높이를 채움 · `tabindex="0"` · 접근성 이름은 칸 제목)이고 포커스를 받으면 ↑↓ · PgUp · PgDn으로 스크롤한다. 칸 안 줄은 카드 없이(구분선 · 행 배경 · 테두리 없음) 나란히 서고 묶음 머리는 배경 없이 위 1px 선 하나(트리 3화면 줄 — `docs/ia-v4.md` §2.8 TR-D1 · TR-D2). 왼쪽 트리 줄은 높이 32의 한 줄(이름 · 오른쪽 꼬리)이다. **오른쪽 결과의 후보 · Instance · 속성 줄은 두 줄**이다 — 1줄째 종류 표시 + 이름(한 줄 말줄임), 2줄째 회색 작은 글로 꼬리(1줄째 이름 시작에 맞춰 들여 씀 · 길면 줄바꿈 · 꼬리가 없으면 1줄만). 높이는 내용에 따른다(2026-12-11 시안 확인).
- 왼쪽 "레이어 구조": 깊이 우선 줄, 들여쓰기 14 · 종류 표시(프레임 ▢ · 글자 T · 인스턴스 ◇ · 사진 채움 ▣ · 그 밖 ·) · 이름(한 줄 말줄임) · 오른쪽 회색 꼬리(오토 레이아웃 "가로" · "세로" · "격자" / "후보"(Component 후보 FRAME) · "아이콘"(아이콘 Frame 후보) / "인스턴스" / "숨김" · "잠금"(조상 상태 포함 — SCAN-012 · 013) / "사진 채움" / "변수 {n}" / "기존 Component — 바꾸지 않음" — 여럿이면 " · "로). 500줄을 넘으면 그 뒤는 "그 밖 {n}줄"로 줄인다. 아래 회색 요약 `cg.boundSummary`(아래 "변수 요약"). 사진 채움이 있으면 `cg.imageNote` "사진 채움은 속성으로 만들 수 없어요 — Instance에서 채움을 덮어써요".
- 오른쪽 "분석 결과" + 회색 "(제안 — 아직 고르지 않았어요)". 위에서부터 아래 부분을 차례로 둔다(Set · Variant 제안이 묻히지 않도록 Set 후보가 요약 바로 아래):
  1. **요약 · 상태** 한 줄 — "후보 {n} · Set 후보 {g} · 단일 {s} · 기존 Instance {i} · 보류 {h}"({h} = 보류 후보 수(`held` — 기존 Component 안 · 분석 중 바뀜) + 보류 묶음 수(분석 중 바뀜 · 충돌 · 축 없음) — 구별은 6번 부분에서. 바뀐 멤버가 있는 묶음은 후보 1 · 묶음 1로 따로 셈) + 상태 "분석 완료"(모든 후보가 완료 · 제외 · 보류로 분류됨 — ANALYSIS-001 · 002). {i} = 기존 Instance **노드 수**(같은 메인 묶음 줄 수가 아님 — 예 "Menu Item × 12" 한 줄이면 12. 기존 Component 안의 INSTANCE는 세지 않음 — §3.1 ⓐ). 빈 부분은 "없음"(회색). 보류가 있으면 "보류 {h}"는 6번 부분으로 가는 버튼.
  2. **Component Set 후보** — Set 후보마다 머리 줄 "{공통 이름} × {k}"(꼬리 "근거 {e}개") 아래에 들여 쓴 줄로 차례로 ⓐ 근거 — 지지한 종류마다 한 줄, 머리말 + 값("이름 패턴: Button / {Size} / {Type}" · "부모 경로: 같은 부모 {이름}" · "속성 차이: 크기 3종 · 채움 2종" — Set은 모두 지지이므로 "지지 —"를 붙이지 않음) ⓑ Variant 축 제안(첫 줄 머리말 "축:" — "축: Size = Small · Medium · Large", 둘째 축부터 머리말 없이 "Type = …" — 찾은 값만) ⓑ′ 축으로 만들지 못한 차이 "차이: 크기 {k}종 · 채움 {k}종 …"(VAR-008 — 어떤 축 값으로도 정해지지 않는 차이만. 글자 차이도 "글자 {k}종"으로 든다. 그런 차이가 없으면 이 줄을 두지 않음. 필드 이름은 크기 · 채움 · 선 · 보이기 · 인스턴스 메인 · 글자) ⓒ 늘 "찾은 조합 {m} / 전체 {p}"(축이 하나면 m = p), 빠진 조합이 있으면 "빠진 조합: {목록} — 만들지 않음"(회색 — G-1 · 조합은 " / ", 조합 사이는 " · "), 같은 조합 멤버가 있으면 "같은 조합 {k}개 — 하나만 쓸 수 있음"(회색) ⓓ "멤버: {이름} · {이름} …"(회색). 축이 0개면 Set이 아니라 보류(ⓒ).
  3. **단일 Component 후보** — Set에 들지 않은 `done` 후보(보류 후보는 6번에만). 묶음 머리 **"일반 후보"**와 **"아이콘 Frame 후보"**(아이콘 목록 ① — SCAN-004)로 나누고 머리 꼬리에 그 줄 수를 둔다. 꼬리: 숨김 · 잠금 · "부모 후보 {이름} 안"(포함 관계 — SCAN-008) · "Boolean 후보에도 있음"(아이콘 연결 — 아래).
  4. **기존 Instance** — 지금의 인스턴스 묶음(Q1 A 한 줄 · Q2 A 같은 메인 `key` "× n" — 아래 "기존 Instance").
  5. **속성 후보** — Text · **Boolean**(아이콘 목록 ② — 지금 숨김 · 아이콘 · 인스턴스). 줄 꼬리에 그 레이어를 품은 가장 가까운 후보 "· {후보 이름} 안". 그 후보와 이름이 같은 후보가 둘 이상이면 그 후보의 부모 후보 이름을 괄호로 붙여 구별한다 — "{후보 이름} 안 ({부모 후보 이름})"(예 "Body 안 (Card / Small)" · 부모 후보가 없으면 괄호 없이). 아이콘 Frame이 3번에도 있으면 꼬리 "· 후보에도 있음".
  6. **보류 · 제외** — 보류된 후보(기존 Component 안 · 분석 중 바뀜)와 보류 묶음(분석 중 바뀜 · 근거 충돌 · 축 없음)을 사유와 근거 줄로 보인다. 보류 묶음의 멤버는 단일 후보(3번)에도 보인다.
     - 보류 묶음: 머리 줄 = 멤버 이름을 " · "로 이은 것, 꼬리 = 사유 "보류 · 충돌" · "보류 · 축 없음" · "보류 · 분석 중 바뀜". 그 아래 들여 쓴 근거 줄 셋을 **모두**(지지 아닌 것도) 판정 머리말과 함께 — "이름 패턴: 지지 — Button / {Size}" · "충돌 — 기본 이름 Tag ≠ Chip" · "해당 없음 — 이름 단계 1" / "해당 없음 — 축 낱말 없음", "부모 경로: 지지 — 같은 부모 {이름}" · "해당 없음 — 부모가 다름", "속성 차이: 지지 — 채움 2종" · "충돌 — 멤버마다 다른 곳에 흩어진 차이: 채움 2종" · "해당 없음 — 차이 없음" · "해당 없음 — 글자만 다름". 끝에 회색 줄 하나 — 축 없음이면 "축을 제안할 수 없어 Set으로 만들지 않아요 — 멤버는 단일 후보에도 있어요", 그 밖은 "멤버는 단일 후보에도 있어요".
     - 보류 후보: 두 줄 — 이름 / 꼬리 "보류 · 기존 Component 안" · "보류 · 분석 중 바뀜". 제외는 지금 규칙에서 생기지 않는다(자리만 둠).
  부분 제목은 굵은 작은 글 한 줄(배경 · 테두리 없음), 그 아래 묶음 머리는 위 1px 선 하나 — 카드로 감싸지 않는다(들여 쓴 줄도 카드가 아님). 줄은 선택 칸 없이 목록만 보인다 — 묶음 받기 · 축 · 고르기는 3단계(B.107) · 속성은 B.110에서 하고 거기서도 기본은 미선택이다(CG6-D5).
- 아래 고정 줄: [다시 분석](보조 — 새 `reqId`로 같은 `rootId`(선택한 Frame)에 `CG_ANALYZE`, 그동안 버튼 "분석 중…") 하나. 3단계로 가는 버튼은 B.107에서 더한다. 실패하면 2단계에 남고 오류 상자는 2단계의 `#cgStatus2`(고정 줄 위)에 보인다. 그 상자의 [다시 시도]는 [다시 분석]과 같다 — 새 `reqId`로 `snapshot.rootId`에 `CG_ANALYZE`(1단계 줄의 Frame이 아님). 어느 자리에 보일지는 보낸 쪽이 정한다(`OP_STATUS` 고정 표가 아니라 `selectStatusTarget`처럼 — `CG_ANALYZE`를 보낼 때 그 단계의 자리를 기억해 두고 `ERROR`가 오면 그 자리로).
- 선택이 바뀌어도 2단계 결과는 그대로 둔다(결과는 `snapshot` 기준). B.106에는 사용자가 고친 계획이 없으므로 1단계에서 다른 Frame을 분석하면 확인 없이 새 결과로 바꾼다(§4.6의 "확인"은 B.107부터).

**⑤ 키보드 · 돌아가기** — 머리 ‹ 와 Esc는 다른 도구 화면과 같다: 늘 도구 목록으로 가고 포커스는 "컴포넌트 만들기" 줄(ia-v4 §2.1 T-D5 — 예외 없음). 단계를 오가는 길은 ② 단계 줄 버튼뿐이다 — "1 분석"을 누르면 1단계로 가고 포커스는 [분석], "2 결과"를 누르면 2단계로 가고 포커스는 "레이어 구조" 칸. 들어올 때 포커스: 1단계면 [분석](잠겨 있어도 `aria-disabled`라 받음), 2단계면 "레이어 구조" 칸. 분석 답으로 1→2로 넘어갈 때도 "레이어 구조" 칸. 다시 들어오면 마지막 단계 · 결과가 그대로다(화면 상태 기억 — 창 스크롤 위치 열쇠는 `tools:component:1` · `tools:component:2`로 단계마다. 2단계 두 칸 상자의 안쪽 스크롤도 결과가 같은 동안 기억해 되살리고, 새 결과가 오면 맨 위로).

**분석 규칙(2026-12-11 개정 — 옛 "역할 구분" A 자체 축 · B 내부 요소 · C 반복 묶음을 대체. 근거 규칙은 부록 B의 SCAN · STRUCT · GROUP · VAR · PROP · ANALYSIS):**

**ⓐ 노드 분류** — 분석 루트는 선택한 Frame(분석 컨테이너)이다. 루트 아래 노드를 실제 `type`으로 나눈다. 한 노드는 한 분류에만 들고, 겹치면 **기존 Component 안 > 기존 Instance > Component 후보 > 일반** 순으로 정한다 — 기존 Component(COMPONENT · COMPONENT_SET) 안의 FRAME은 "기존 Component 안 보류 후보"로만(후보 수 · 보류 수에 셈), 그 안의 INSTANCE는 기존 Instance 수 {i}에 세지 않고 트리에만 보인다.

| 분류 | 판정 | 화면 | 근거 |
|---|---|---|---|
| 분석 컨테이너 | 루트(선택한 Frame) | 후보 아님 · Variant 축을 뽑지 않음 | SCAN-001 |
| Component 후보 | 루트 아래 **모든 깊이의 FRAME**(아이콘 Frame 포함 · 숨김 · 잠금과 상관없이 — 인스턴스 안쪽 제외) | 2 · 3 부분 | SCAN-002–004 · 012 · 013 |
| 기존 Instance | `type = INSTANCE`(안쪽은 탐색하지 않음) | 4 부분 | SCAN-005 · 006 · PROP-001 |
| 기존 Component | 루트 아래 COMPONENT · COMPONENT_SET과 그 자손 | 트리 꼬리 "기존 Component — 바꾸지 않음"만. 그 안쪽 FRAME은 후보로 세되 **보류**(사유 "기존 Component 안" — §10 L8 실기 확인 전, TECH-017) | ARCH-006 |
| 일반 레이어 | 그 밖(TEXT · 도형 · 사진 채움 · GROUP) | 후보 구조 · 속성(Text · Boolean) · 변수 요약 · 사진 채움 안내 | SCAN-001 · STRUCT-001 |

- 부모 FRAME과 자식 FRAME은 **둘 다 후보**다(SCAN-007). 후보마다 가장 가까운 부모 후보와 자식 후보 목록을 데이터로 둔다(SCAN-008). 화면은 각자 한 줄이고 꼬리 "부모 후보 {이름} 안"으로 관계를 보인다.
- 중복 제거는 노드 id로 한다(SCAN-009). 한 번의 깊이 우선 탐색에서는 같은 노드가 두 번 나오지 않지만, 발견 경로(`LayerPath`)는 후보마다 그대로 둔다(SCAN-010). id를 읽지 못하면 합치지 않고 "중복 가능"으로 보인다(SCAN-011).
- 숨김 · 잠금은 후보에서 빼는 이유가 아니다. 조상까지 따라가 실제 상태를 구해 꼬리로 보인다(`visible` · `locked`는 부모와 따로이므로 — TECH 3차 검토). 작업용 복제가 되는지는 생성 직전에 따로 본다(SCAN-014 · APPROVAL-022).

**ⓑ 구조 지문(STRUCT-001–009)** — 후보의 지문 = 그 후보 아래 레이어의 `type` · 계층 · 자식 수 · 형제 순서를 깊이 우선으로 적은 열(예 `FRAME(TEXT,FRAME(INSTANCE,TEXT),FRAME(VECTOR))`). 이름 · 크기 · 색(채움 · 선) · 글자 내용 · 보이기 · 오토 레이아웃 값 · 인스턴스의 메인은 넣지 않고 **속성 차이**로 따로 모은다(STRUCT-006–009). 지문이 완전히 같을 때만 "구조가 같다".

**ⓒ Set 묶음(GROUP-001–011 · 2026-12-11 Q4 A)** — 구조가 같은 후보끼리만 묶음을 검토한다(GROUP-001). 아래 **독립 근거 중 2개 이상**이 같은 묶음을 지지해야 Set 후보다(GROUP-003). 구조가 같거나 이름이 비슷하다는 것만으로는 묶지 않는다(GROUP-008).

| 근거 | 지지 | 충돌 |
|---|---|---|
| 이름 패턴 | (단계 수가 서로 다르면 지지도 충돌도 아님) 이름을 `/`로 나눈 단계 수(2 이상)가 같고, **첫 단계(기본 이름)는 같으며** 다른 단계는 멤버마다 다를 수 있음. 다른 단계 값이 같은 자리끼리 축 낱말(아래 표)로 일관됨(예 "Card / Small" · "Card / Large", 축이 둘이면 "Button / Small / Primary" · "Button / Large / Secondary"도 지지) | 단계 수가 2 이상으로 같은데 첫 단계(기본 이름)가 서로 다름(예 "Card / Small" · "Chip / Small"). 단계가 1인 이름(`/` 없음 — 예 Body · Header)끼리는 충돌도 지지도 아님 |
| 부모 경로 | 같은 부모 아래이거나, 부모들의 이름 경로가 같음 | — (다른 부모는 충돌이 아님 — GROUP-005) |
| 속성 차이 | 멤버 사이 차이가 같은 경로 · 같은 필드 묶음(크기 · 채움 · 선 · 보이기 · 인스턴스 메인)에서 일관되게 남. 차이가 없거나 **글자 내용만** 다르면 지지하지 않음(VAR-005 — 글자는 Text 속성 후보) | 차이가 멤버마다 다른 경로 · 필드에 흩어짐 — 판정: 필드마다, 차이 난 경로들이 멤버를 나누는 방식이 서로 포개져야(어느 두 경로든 한쪽이 다른 쪽을 더 잘게 나눔 — 예 바깥 크기 3종 · 안쪽 아이콘 크기 2종은 일관) 일관이다. 포개지지 않는 경로가 하나라도 있는 필드(예 멤버 1은 A 경로 채움만, 멤버 2는 B 경로 채움만 다름)는 흩어짐 = 충돌. 서로 다른 필드끼리는 비교하지 않는다(크기 × 종류처럼 축이 둘일 수 있으므로) |

- 근거가 하나 이하면 각자 단일 후보로 둔다(GROUP-006).
- 근거가 2개 이상이어도 ⓓ에 따라 **축을 하나도 제안할 수 없으면 Set 후보로 만들지 않고 "보류(축 없음)"**로 두며 근거를 기록한다(VAR-002 · 007 — 축 없는 Set은 만들지 않음, §4.3 "VARIANT 0개 = Component 하나"와 같음). 멤버는 각자 단일 후보로도 보인다. 사용자가 축을 직접 정해 Set으로 받는 것은 B.107에서 정한다(부록 E). 그래서 이름 근거 없이 구조 · 부모 · 속성 차이만으로는 Set이 되지 않는다(GROUP-008).
- 근거가 하나라도 **충돌**이면 묶지 않고 "보류"(6 부분)로 보이며 근거를 모두 기록한다(GROUP-007 · 009). 멤버는 단일 후보로도 보인다.
- 부모 후보와 자식 후보는 각자 따로 묶일 수 있다(GROUP-010). 묶은 뒤에도 포함 관계는 그대로 둔다(GROUP-011).
- 같은 부모 아래가 아니어도 묶을 수 있다(GROUP-005). 수치(근거 판정의 세부 기준)는 실기 파일로 조정한다.

**ⓓ Variant 제안(VAR-001–021 · G-1)** — Set 후보에서만 만든다(단일 후보는 축 없음 — Component 하나).
- 축은 의미와 근거가 함께 있을 때만 제안한다(VAR-002 · 007): 멤버 이름의 다른 단계 낱말이 아래 축 낱말표에 맞고, 그 축에서 멤버마다 값이 다르면 축 하나. 이름에 축 낱말이 없이 크기만 다른 것(VAR-004) · 글자 내용만 다른 것(VAR-005)은 축으로 만들지 않고 "차이"로만 보인다(VAR-008).
- 값은 **멤버에서 찾은 값만**(VAR-010 · 018). 정렬은 Size처럼 순서가 분명한 값만 표 순서로, 아니면 트리에서 찾은 순서(VAR-012 · 013).
- 전체 조합 수 p(축마다 값 수의 곱)와 찾은 조합 수 m을 **늘 따로** 보인다(축이 하나면 m = p라 빠진 조합이 없음). 빠진 조합은 목록에만 둔다 — **만들지 않고 복제로 채우지 않는다**(VAR-016 · 017 · 020 · 021). 같은 조합의 멤버가 둘이면 "같은 조합 {k}개 — 하나만 쓸 수 있음"으로 보이고 고르기는 B.107(VAR-033).

| 축 | 낱말 → 값 |
|---|---|
| Size | xs → XS · sm, small → Small · md, medium → Medium · lg, large → Large · xl → XL |
| State | default → Default · hover → Hover · pressed, active → Pressed · disabled → Disabled · focus, focused → Focus · selected → Selected |
| Type | primary → Primary · secondary → Secondary · tertiary → Tertiary · ghost → Ghost · outline, outlined → Outline |
| Direction | horizontal → Horizontal · vertical → Vertical |

- 낱말 나누기는 `/` `=` `,` `-` `_` 공백과 camelCase 경계(대소문자 무시 — `cgWords`). 인스턴스의 이름 · 메인 이름 · 메인의 Variant 값은 축 출처가 아니다. 붙은 변수 이름에서 찾은 낱말은 "속성 차이" 근거의 보조로만 쓴다(변수 매핑은 B.109 — Variant 속성 ≠ 변수 매핑).

**ⓔ 기존 Instance(PROP-001 · 2026-12-10 Q1 A · Q2 A — 그대로)** — 신규 후보 분석과 데이터를 따로 둔다.
- 한 줄 = 후보 둘(Boolean 하나 + Instance Swap 하나 — 자동으로 만드는 것이 아님). 줄 = "{메인 이름}"(같은 메인 2개 이상이면 "× {n}") · 꼬리: 보이기("보임" · "숨김" · "숨김 {k}/{n}") · "교체" · 원격이면 "· 라이브러리". 예 "Menu Item × 12 — 숨김 1/12 · 교체".
- 같은 메인 = 메인 컴포넌트 `key`가 같은 것(이름이 같아도 key가 다르면 다른 줄 · 같은 Set의 다른 Variant도 다른 줄). 묶음은 표시만이고 노드마다 경로 · id · 보이기 · 메인 정보를 잃지 않는다. 왼쪽 트리는 반복 인스턴스를 모두 보인다. 같은 표시 이름은 " · {Variant 이름}" → " ({순번})"으로 구별(붙임 순서: 이름 → Variant 이름 → 순번 → 개수).
- 메인 이름 = Set 소속이면 Set 이름, 아니면 메인 이름. 메인을 못 읽은 인스턴스는 경로마다 한 줄, 꼬리 "메인을 읽지 못함"(Boolean 후보만).
- 기존 Instance가 이미 가진 속성(`componentProperties`)은 정보로만 읽고 새 Component의 속성 후보와 섞지 않는다(PROP-001 — 읽기는 구현 대상).

**ⓕ 속성 후보(PROP · 2026-12-10 Boolean A안 — 대상 범위만 바꿈)** — 속성 후보는 **그 레이어를 품은 후보가 Component가 될 때**의 후보다.
- 대상 레이어 = 어떤 후보의 자손(후보 자신은 아님)이고, 인스턴스 안쪽이 아니고, 기존 Component 안이 아닌 레이어(아이콘 Frame의 자손은 Text · Boolean · Swap 모두에서 뺀다 — 지금 코드와 같음). 어떤 후보에도 들지 않은 레이어(루트 바로 아래의 글자 등)는 속성 후보가 아니다 — 분석 컨테이너는 Component가 아니므로.
- **Text** = 대상 TEXT(이름 · 지금 글자 24자 · 서식 섞임 꼬리 — §10 L11).
- **Boolean** = 대상 중 ① 지금 숨긴 노드(숨긴 INSTANCE 포함) ② INSTANCE ③ 아이콘 프레임(`isIconFrame`). 하위 레이어만 `visible`을 속성에 연결할 수 있으므로(§10 L3) 제어 가능한 대상만 후보이고, 숨김만으로 확정하지 않는다(PROP-008–012). 아이콘 판정(`isIconFrame`)은 FRAME · GROUP 모두에 하지만 Component 후보는 FRAME만이다(GROUP 아이콘은 Boolean 후보만). 여러 레이어를 한 BOOLEAN에 묶는 것은 실기 확인 전 가정하지 않는다(경로마다 따로 — PROP-011 · 025 · B.110).
- **Instance Swap** = 대상 INSTANCE 중 메인을 읽은 것.
- 줄 꼬리 "· {후보 이름} 안" = 가장 가까운 후보. 바깥 후보에도 같은 레이어가 속성 후보가 될 수 있다 — 어느 후보 기준으로 만들지는 B.110.
- **아이콘 두 목록(2026-12-11 Q5 A)**: 아이콘 Frame은 **Component 후보(SCAN-004 — 3 부분)이면서 Boolean 후보("아이콘" — 5 부분)**일 수 있다. 둘 다 보이고, 같은 노드면 서로 꼬리로 연결한다("Boolean 후보에도 있음" ↔ "후보에도 있음"). 한쪽이 다른 쪽을 대체하거나 빼지 않는다.
- **속성 불가** = 사진 채움이 있는 레이어(`cg.imageNote`).

**ⓖ 분석 상태(ANALYSIS · STATE — 부록 C)** — 후보마다 `done`(분류 끝) · `excluded`(제외 — 지금 규칙에서는 생기지 않음) · `held`(보류 — 기존 Component 안 · 읽는 중 사라짐/바뀜). 바뀐 후보에 기대는 묶음 · 근거 충돌 · 축 없음은 **묶음**의 보류(`CgGroup.heldWhy`)이고, 바뀐 후보 자신 말고 나머지 멤버 후보는 `done`이다. 분석 전체는 모든 후보가 셋 중 하나일 때 "분석 완료"다. 상한 초과는 거절(오류)이라 부분 완료가 없다. 읽는 도중 노드가 사라지거나 바뀌면 그 후보와 그 후보에 기대는 묶음 판단만 `held`로 두고 나머지는 계속한다(SCAN-015–017 — 지금 코드는 전체 실패, 구현 대상). B.106 결과는 화면 메모리에만 두고 저장하지 않는다(저장 · 분석 버전 — ANALYSIS-014–017 — 은 B.107부터). 그래서 B.106의 "분석 완료"는 **모든 후보가 분류되고 결과가 화면 메모리에 온전히 들어온 것**을 뜻한다. ANALYSIS-002 · 004의 "정상 저장" 조건은 결과를 저장하기 시작하는 B.107부터 적용하고, 그때부터 저장 실패면 "분석 완료"로 보이지 않는다.

**사례(테스트 기준 — m0–m3은 2026-12-10 시안용 예시 구조이며 실제 사용자 파일이 아님. 2026-12-11 개정 규칙으로 다시 씀):**

| 사례 | 구조 요지 | Component 후보 | Set 후보 · Variant | 기존 Instance · 속성 후보 |
|---|---|---|---|---|
| m0 Button | Button / Primary(루트) › Icon / Leading(인스턴스) › Label(T) › Badge(FRAME) › Count(T) › Photo(사진 채움) › Icon / Trailing(인스턴스 · 라이브러리 · 숨김) | Badge 하나(단일) | 없음 — 루트 이름 "Primary"에서 축을 뽑지 않음(SCAN-001) | 인스턴스 2줄 그대로 · Text: Count(Badge 안) · Label은 어떤 후보에도 들지 않아 속성 후보 아님 · Boolean: 없음(Icon / Trailing은 루트 바로 아래라 제어할 후보가 없음) |
| m1 Card | Card / Product / Large(루트) › Thumbnail › Body(FRAME) › Title · Description › Meta(FRAME) › Avatar(인스턴스) · Author › Footer(FRAME) › Button 2개(같은 Set 다른 Variant) · Icon / Bookmark(인스턴스 · 숨김) | Body · Meta · Footer(각자 단일 — 지문이 서로 다름) | 없음 — 루트의 "Large"는 축이 아님 | 인스턴스 4줄 그대로 · Boolean: Avatar(인스턴스 · Meta 안) · Button 2개(인스턴스 · Footer 안) · Icon / Bookmark(지금 숨김 · 인스턴스 · Footer 안) — 후보 자손의 INSTANCE는 보여도 든다(ⓕ ②) |
| m2 Input | Input / Text Field / Disabled(루트) › Label(T) › Field(FRAME) › Icon / Search(인스턴스) · Placeholder(T) · Clear(숨긴 FRAME · 아이콘) › Vector › Helper Text(T) | Field(단일) · Clear(단일 · **아이콘 Frame 후보** · 숨김) | 없음 | 인스턴스 1줄 · Boolean: Clear(지금 숨김 · 아이콘 · Field 안 · **후보에도 있음**) — Clear 후보 줄 꼬리 "Boolean 후보에도 있음" |
| m3 List | List / Menu(루트) › Section Title(T) › Menu Item 1–12(인스턴스 · 같은 key · 12번 숨김) | 없음(FRAME 자식 없음) | 없음 | Menu Item × 12(숨김 1/12) 그대로 · Boolean: 없음(루트 바로 아래) |
| m4 Card 모음(새) | Cards(루트) › Card / Small · Card / Medium · Card / Large(FRAME · 같은 지문 · 같은 부모) | 셋 + 각 안쪽 FRAME | **Card × 3** — 근거 3개(이름 패턴 · 부모 경로 · 속성 차이 — 크기) · Size = Small · Medium · Large · 찾은 조합 3 / 전체 3 · 빠진 조합 없음. 각 Card 안쪽 FRAME은 Card마다 같은 자리끼리 지문이 같지만, 부모가 서로 다르고 부모 이름 경로도 달라(Card / Small · Card / Medium …) 부모 경로 근거가 없고, 이름 단계가 1이라(예 Body) 이름 근거도 없음 → 근거는 많아야 속성 차이 1개 → 각자 단일 후보(GROUP-006) | (각 Card 안 레이어 기준 — 속성 후보 꼬리 "· Card / Small 안" 등) |
| m5 2축(새) | Buttons(루트) › Button / Small / Primary · Button / Small / Secondary · Button / Large / Primary(같은 지문) | 셋 | Button × 3 — 근거 2개 이상(이름 패턴: 첫 단계 Button 같음 · 둘째 · 셋째 단계가 Size · Type 낱말 / 부모 경로: 같은 부모) · Size = Small · Large · Type = Primary · Secondary · **찾은 조합 3 / 전체 4** · 빠진 조합 Large / Secondary(만들지 않음) | — |
| m6 충돌(새) | Row(루트) › Card / Small · Chip / Small(같은 지문 · 같은 부모) | 둘 | 없음 — 이름 패턴 충돌(기본 이름 다름) → **보류** · 근거 기록 · 멤버 둘은 단일 후보에도 보임 | — |

**변수 요약(`cg.boundSummary`):** 루트와 루트 아래 대상 노드(인스턴스 안쪽 · 기존 Component 안 제외 — 기존 Component 제외는 구현 대상)를 센다. 세는 단위는 (노드, 필드) 한 쌍 = "자리" 하나. 문구 "변수가 붙은 자리 {n}곳 — 칠 {a} · 선 {b} · 여백 · 간격 {c} · 모서리 {d} · 크기 {e} · 글자 {f} · 그 밖 {g}"(0인 묶음은 뺌, 모두 0이면 `cg.boundNone` "변수가 붙은 자리가 없어요"). 묶음:

| 묶음 | `boundVariables` 필드 |
|---|---|
| 칠 | `fills` |
| 선 | `strokes` · `strokeWeight` · `strokeTopWeight` · `strokeRightWeight` · `strokeBottomWeight` · `strokeLeftWeight` |
| 여백 · 간격 | `paddingTop/Right/Bottom/Left` · `itemSpacing` · `counterAxisSpacing` · `gridRowGap` · `gridColumnGap` |
| 모서리 | `cornerRadius` · `topLeftRadius` · `topRightRadius` · `bottomLeftRadius` · `bottomRightRadius` |
| 크기 | `width` · `height` · `minWidth` · `maxWidth` · `minHeight` · `maxHeight` |
| 글자 | `fontSize` · `lineHeight` · `letterSpacing` · `fontWeight` · `fontFamily` · `fontStyle` · `paragraphSpacing` · `paragraphIndent` · `characters` |
| 그 밖 | 위에 없는 필드(`opacity` · `visible` · `effects` · `layoutGrids` 등) |

**접근성:** 도구 줄의 접근성 이름은 "컴포넌트 만들기 · {설명} · 베타 · 무료"(`.tool-end`가 `aria-hidden`이므로 버튼 `aria-label`로).

**메시지 · 파일:** `src/shared/messages.ts` `CG_PEEK` · `CG_PEEK_RESULT` · `CG_ANALYZE` · `CG_ANALYSIS`. 후보 탐색 · 중복 제거 · 포함 관계는 `src/component/scan.ts`, 구조 지문 · 묶음 근거 · Variant 제안은 `src/component/group.ts`(둘 다 순수 — 2026-12-11 추가). 코드 쪽 읽기는 `src/component/read.ts`(figma 의존 — `FrameSnapshot`을 만듦), 후보 계산은 `src/component/analyze.ts`(순수 — `src/lib/pure.ts`에서 다시 내보내 `node --test`), 타입은 `src/component/model.ts`(`PaintSummary = { kind: 'solid' | 'gradient' | 'image' | 'other'; visible: boolean }` 포함). Figma 목 테스트를 위해 `read.ts`를 `src/lib/figma-lib.ts`에서 다시 내보낸다. `ui.ts`의 `ToolId` · `ToolScreen` · `TOOL_TITLE`에 `component`를 더한다. 화면은 `src/ui/generator/screen.ts`(`ui.ts`는 줄 클릭 · `showToolScreen` · Esc 연결만), 마크업은 `src/ui.html` `#toolComponent`. 화면 글은 `src/lib/i18n.ts`(한 · 영). `@figma/plugin-typings`를 1.143.0으로 올린다.

## 4. 데이터 모델

모델은 순수 데이터다(figma 의존 없음 — `node --test`로 검증). 레이어는 **노드 id가 아니라 경로**로 가리킨다 — 복제하면 id가 바뀌기 때문이다. 분석 결과 안에서는 경로가 **선택한 Frame(분석 컨테이너) 기준**이고, 생성 계획(§4.2–§4.5) 안에서는 **그 Component가 될 후보 기준**(후보 경로를 앞에서 뗀 나머지 — 후보 자신 = `[]`)이다. 원본 후보는 노드 id로도 적는다(ARCH-008 · SCAN-009).

### 4.1 `FrameSnapshot` · `CgAnalysis` (분석 결과 — 읽기 전용)

```ts
type LayerPath = number[];            // 루트에서 자식 인덱스 열. 루트 = []
interface FrameSnapshot {
  rootId: string;                     // 선택한 Frame(분석 컨테이너) id — 다시 분석 · 생성 직전 다시 읽기에 씀(이 Frame 자체는 복제하지 않음)
  takenAt: number;                    // 분석 시각 — 실행 직전 다시 읽어 바뀌었으면 막음(§7)
  nodes: SnapNode[];                  // 깊이 우선 순서
  varNames: Record<string, string>;   // bound에 나온 변수 id → 이름(Variant 축 제안 · 표시용). 이름을 못 읽은 변수(지워짐 · 라이브러리 읽기 실패)는 넣지 않는다 — 축 제안에 쓰지 않고, 변수 요약에는 그대로 센다
}
interface SnapNode {
  path: LayerPath; id: string; name: string; type: string;
  visible: boolean; locked?: boolean; size: { w: number; h: number };   // locked는 2026-12-11 추가(구현 대상) — 실제 숨김 · 잠금은 조상까지 따라가 구함
  autoLayout?: { mode: 'HORIZONTAL' | 'VERTICAL' | 'GRID'; padding: [number, number, number, number]; gap: number; counterGap?: number; align: string; sizing: { h: string; v: string } };
  radius?: number | [number, number, number, number];
  fills?: PaintSummary[]; strokes?: PaintSummary[]; strokeWeight?: number;   // 사진 채움은 PaintSummary.kind = 'image'
  text?: { characters: string; mixed: boolean; styleId?: string; fontSize?: number; lineHeight?: string; letterSpacing?: string };
  instance?: { mainKey?: string; mainName?: string; variantName?: string; mainId?: string; remote: boolean; inSet: boolean };   // getMainComponentAsync()로 읽음. mainKey = 메인 key(같은 메인 판정 — 이름 아님). mainName = Set 소속이면 Set 이름, 아니면 메인 이름. variantName = Set 소속일 때 메인 이름(예 "Type=Primary"). 메인을 못 읽으면 mainKey · mainName · variantName 없음 · remote = false(§3.1 ⓔ)
  bound: Record<string, string>;      // 필드 → 변수 id (지금 붙어 있는 연결)
  insideInstance: boolean;            // 인스턴스 안쪽(속성 · 매핑 대상 판정에 씀)
  insideComponent?: boolean;          // 루트 아래 COMPONENT · COMPONENT_SET의 자손(2026-12-11 추가 — 구현 대상)
}
```

`CG_ANALYSIS.analysis`(`scan.ts` · `group.ts` · `analyze.ts`가 만듦 — 순수 · §3.1 "분석 규칙". 2026-12-11 개정 — 지금 코드의 `Candidates`는 아래 `props` · `instances`로 옮겨 쓰고, 루트 축 `axes`는 지움):

```ts
type CgAxis = 'Size' | 'State' | 'Type' | 'Direction';
type CandStatus = 'done' | 'excluded' | 'held';
interface CgCandidate {
  path: LayerPath; nodeId?: string;          // 컨테이너 기준 발견 경로 · 노드 id(못 읽으면 없음 → dupRisk)
  name: string; icon: boolean;               // icon = isIconFrame(아이콘 Frame 후보 — SCAN-004)
  hidden: boolean; locked: boolean;          // 조상까지 따라간 실제 상태(SCAN-012 · 013)
  parent?: LayerPath; children: LayerPath[]; // 가장 가까운 부모 후보 · 바로 아래 자식 후보(SCAN-007 · 008)
  fingerprint: string;                       // §3.1 ⓑ 구조 지문
  status: CandStatus; reasons: string[];     // held 사유(insideComponent · changed …) — 충돌 · 축 없음 · 바뀜에 따른 묶음 보류는 `CgGroup.heldWhy`
  dupRisk?: boolean;                         // id 확인 불가(SCAN-011)
  booleanLink?: LayerPath;                   // 같은 노드가 Boolean 후보이면 그 경로(아이콘 두 목록 연결 — Q5 A)
}
type EvidenceKind = 'namePattern' | 'parentPath' | 'propDiff';
interface CgEvidence { kind: EvidenceKind; verdict: 'support' | 'conflict'; detail: string }
interface CgGroup {
  label: string; members: LayerPath[];       // 같은 지문의 후보들(트리 순서)
  fingerprint: string; evidence: CgEvidence[];
  status: 'set' | 'held';                    // set = 지지 근거 2개 이상 · 충돌 0 · 축 1개 이상(GROUP-003 · VAR-002). held = 아래 사유
  heldWhy?: 'changed' | 'conflict' | 'noAxis';   // changed = 멤버가 분석 중 사라짐/바뀜(§3.1 ⓖ) · conflict = 충돌 있음(GROUP-007) · noAxis = 근거 2개 이상인데 축을 못 냄(§3.1 ⓒ). 겹치면 이 순서로 앞의 것 하나
  axes: { axis: CgAxis; values: string[]; byMember: (string | null)[] }[];   // 찾은 값만(VAR-010)
  diffs: { kind: 'size' | 'fill' | 'stroke' | 'visible' | 'text' | 'instanceMain'; kinds: number }[];  // 축이 아닌 차이(VAR-008)
  combos: { total: number; found: number; missing: string[][] };             // 늘 둠(VAR-016 · 017 — 축 하나면 total = found · missing 빈 목록) — missing은 표시만
}
interface CgAnalysis {
  status: 'complete';                        // 상한 초과는 오류로 거절 — 부분 결과 없음(§3.1 ③)
  candidates: CgCandidate[];
  groups: CgGroup[];                         // status 'set'인 것만 Set 후보, 'held'는 보류 부분
  singles: LayerPath[];                      // Set에 들지 않은 done 후보(보류 묶음의 멤버도 여기 — 후보 자체는 done)
  props: {                                   // 속성 후보(§3.1 ⓕ) — 옛 Candidates의 texts · booleans · swaps · imageBlocked
    texts: { path: LayerPath; owner: LayerPath; name: string; preview: string; mixed: boolean }[];
    booleans: { path: LayerPath; owner: LayerPath; name: string; why: ('hidden' | 'instance' | 'icon')[]; visible: boolean; candidateLink?: LayerPath }[];
    swaps: { path: LayerPath; owner: LayerPath; name: string; mainKey: string; remote: boolean }[];
    imageBlocked: LayerPath[];
  };
  instances: { label: string; mainKey?: string; paths: LayerPath[]; hidden: number; swap: boolean; remote: boolean }[];   // 옛 instanceGroups 그대로(Q1 · Q2 A — 표시용)
}
```

- `owner` = 그 레이어를 품은 가장 가까운 후보 경로. 어떤 후보에도 들지 않은 레이어는 `props`에 넣지 않는다(§3.1 ⓕ).
- 분석 결과는 B.106에서는 화면 메모리에만 있다. B.107부터 분석 스냅샷 · 버전(`analysisVersion` — ANALYSIS-014–017)을 붙여 저장한다.

### 4.2 속성 — 종류별로 따로

```ts
type PropertyDef =
  | { kind: 'VARIANT'; id: string; name: string; values: { id: string; name: string }[]; defaultValueId: string; origin: Origin }
  | { kind: 'TEXT'; id: string; name: string; layerPath: LayerPath; defaultText: string; origin: Origin }
  | { kind: 'BOOLEAN'; id: string; name: string; layerPaths: LayerPath[]; defaultOn: boolean; origin: Origin }
  | { kind: 'INSTANCE_SWAP'; id: string; name: string; layerPath: LayerPath; preferredKeys: string[]; origin: Origin };
type Origin = 'suggested' | 'user';   // 분석 제안 · 사용자가 만들거나 고침
```

- 경로 `layerPath(s)`는 **그 Component가 될 후보 기준**이다. Set의 멤버는 구조 지문이 같으므로(GROUP-001) 같은 경로가 모든 멤버에 있다.
- **나누는 기준**(API가 연결할 수 있는 것 — §10 L3): 하위 레이어의 `characters` → TEXT, `visible` → BOOLEAN, 하위 인스턴스의 `mainComponent` → INSTANCE_SWAP. 그 밖의 모양 차이(크기 · 여백 · 간격 · 색 · 모서리 · 구조)는 VARIANT 축으로만 표현한다.
- TEXT · BOOLEAN · INSTANCE_SWAP을 VARIANT로 바꾸지 않는다(브리프 4-2).
- 사진 채움은 어떤 속성으로도 만들 수 없다 → 후보 목록에 "속성 불가 — Instance에서 채움을 덮어써요"로만 보인다.

### 4.3 조합 (2026-12-11 개정 — G-1: 찾은 조합만)

```ts
type ComboKey = string;               // VARIANT 속성 순서대로 값 id를 이은 키
interface VariantPlan {               // Set 하나마다(단일 Component는 VARIANT 0개)
  members: { candidate: LayerPath; nodeId: string; combo: ComboKey }[];   // 찾은 조합 = 원본 후보 하나씩(VAR-019)
  selected: ComboKey[];               // 실제로 만들 조합 — members의 combo 안에서만(빠진 조합은 고를 수 없음)
  defaultCombo: ComboKey;             // 기본 Variant — selected 안에서(Set의 왼쪽 위에 둠 — §5.2)
  total: number;                      // 전체 조합 수(VARIANT 속성마다 값 수의 곱) — 표시만(VAR-016)
}
```

- 화면은 "찾은 조합 {m} / 전체 {p} · 만들 {k}개"와 빠진 조합 목록을 늘 보인다(VAR-016 · 017). 빠진 조합은 **만들지 않고 복제로 채우지 않는다**(VAR-020 · 021 · GEN-021). 필요하면 나중에 별도 사용자 동작으로 더한다(이 문서 범위 밖).
- 한 조합에 멤버가 둘 이상이면 검증 오류(§7.1 — VAR-033). 어느 멤버를 쓸지는 B.107에서 사용자가 고른다.
- VARIANT 속성이 0개면(단일 후보) Component Set이 아니라 Component 하나를 만든다.
- 옛 "기준 조합(`base`) — 기준 Frame 복제본이 이 조합이 됨"은 지운다. 모든 Variant가 자기 원본 후보를 가진다.

### 4.4 값의 출처 — `ValueSpec` (2026-12-11 개정 — G-1)

조합마다 레이어 · 필드의 값이 어디서 왔는지 기록한다.

```ts
type ValueSource =
  | { src: 'analyzed' }                         // 그 Variant의 원본 후보에서 읽은 값(모든 Variant)
  | { src: 'variable'; variableId: string }     // 변수 매핑(§6)으로 정해짐
  | { src: 'user'; value: number | string };    // 사용자가 직접 넣음
interface ValueSpec { match: Record<string, string>; layerPath: LayerPath; field: string; source: ValueSource }
// match: VARIANT 속성 id → 값 id 부분 일치 — 같은 단계 안에서만 더 많이 맞는 규칙이 이긴다. 같은 단계 · 같은 수로 맞는 규칙이 둘이면 검증 오류
// values에 저장하는 출처는 'user'뿐이다. 'analyzed' · 'variable'은 resolveValue가 계산해 붙이는 결과 출처다
```

- **값 정하기 순서(`resolveValue` — 순수, 미리보기와 실행이 같이 씀):** ① 맞는 `MappingRule`(§6) → ② 맞는 `ValueSpec`(`user`) → ③ `analyzed`(그 Variant 원본 후보의 값). 같은 단계 안에서는 `match`가 더 많이 맞는 것이 이기고, 같은 수면 검증 오류다(§7.1).
- 옛 출처 `cloned`(기준 값 복제)와 `undefined`(정의 필요 · "값이 달라야 함" 표시)는 **지운다** — 빠진 조합을 만들지 않으므로 모든 Variant가 자기 원본 값을 가진다(G-1 · VAR-021).

### 4.5 `GenerationPlan` · 승인 계획 (2026-12-11 개정)

```ts
interface GenUnit {                   // 생성 단위 = Set 하나 또는 단일 Component 하나(APPROVAL-009 · 011)
  id: string; kind: 'set' | 'single';
  properties: PropertyDef[];
  variants: VariantPlan;              // 단일이면 members 1개 · VARIANT 0개
  values: ValueSpec[];
  mappings: MappingRule[];            // §6
  dependsOn: string[];                // 자식 후보가 다른 단위로 만들어지면 그 단위(GEN-011 · 012 — 자식 먼저)
}
interface GenerationPlan {
  analysisVersion: string;            // 기댄 분석 스냅샷(ANALYSIS-014)
  planVersion: number;                // 고칠 때마다 새 버전(APPROVAL-002 · 003)
  snapshot: FrameSnapshot;            // 컨테이너 스냅샷(생성 직전 다시 읽어 비교 — §5.1-1)
  units: GenUnit[];
  approval: { unitId: string; state: 'pending' | 'approved' | 'rejected'; at?: number }[];   // Set 단위 승인(APPROVAL-009 · 019)
}
interface ApplyPlanDoc { generationRunId: string; apply: ApplyPlan; approval: { state: 'pending' | 'approved'; at?: number } }   // §8 — 적용은 생성과 다른 계획 · 다른 승인(CG-D4)
```

- 실행은 이 객체만 받고, 승인된 단위만 만든다(APPROVAL-007 · PROP-034). 실행 직전 `validate(plan)`이 오류 0이어야 한다(§7).
- 적용 계획(`ApplyPlanDoc`)은 생성 계획에 들지 않는다 — 생성을 승인해도 적용은 따로 승인한다(§8).

### 4.6 상태 · 되돌아가기

- 화면 상태 = `{ step, plan, dirty }`. 앞 단계로 돌아가도 `plan`은 그대로다.
- 앞 단계의 변경이 뒤 단계 데이터를 무효로 만들면(값 삭제 → 그 값을 쓰던 매핑 · 선택 조합) 지우지 않고 **"맞지 않음"으로 표시**해 사용자가 정리하게 한다. 검증(§7)이 그 줄을 오류로 센다.
- 분석할 Frame을 바꾸면(단계 1에서 다른 Frame) 계획을 새로 시작한다 — 그 전에 확인을 받는다. 같은 Frame을 다시 분석하면 새 분석 버전이 되고, 바뀐 후보에 기대는 단위만 "맞지 않음"으로 표시한다(ANALYSIS-016 · 019).

## 5. 생성 (CG-D2 — 2026-12-11 개정 · 규칙 GEN · LAYOUT · 부록 B)

### 5.1 순서

1. **생성 직전 검사**(GEN-001 · 002 · APPROVAL-022) — 승인 계획의 최신 버전인지, 승인된 단위의 원본 후보를 다시 읽어 분석 스냅샷과 구조가 같은지(다르면 그 단위와 기대는 단위만 보류 — APPROVAL-023), 복제가 되는지, 다른 쓰기 작업이 없는지 본다. `validate`는 순수 함수라 이 검사는 실행 모듈이 한다.
2. `Components` 페이지를 찾는다(없으면 만들고 생성 목록에 적음 — LAYOUT-001 · 002 · 003). 그 안에 이번 실행의 Section을 만든다(LAYOUT-004 · 005).
3. 단위를 의존 순서로 정렬한다(자식 단위 먼저 — GEN-011 · 012. 순환이면 그 범위 보류 — GEN-015).
4. 단위마다, 승인된 Variant(찾은 조합)의 **원본 후보마다** `clone()` 해 Section으로 옮기고, 복제본과 그 안쪽의 `dsl.cg.*` 플러그인 데이터를 지운다(복제가 플러그인 데이터도 복사하는지는 실기 확인 필요 — 복사되어도 남지 않도록 지움) → `figma.createComponentFromNode(복제본)`(GEN-004 · 018). 원본 후보 · 분석 컨테이너는 읽기만 한다(GEN-003).
5. 부모 단위의 작업용 복제본 안에서, 이미 만들고 검증한 자식 단위의 자리를 그 Component의 Instance로 바꾼다(GEN-024). 바꾸기 전에 보존할 덮어쓰기를 적고(GEN-026), 바꾼 뒤 항목별로 확인한다(GEN-027 — 실기 확인 필요 · FT-009). 실패하면 그 부모는 미완료로 두고 자식 Component는 지우지 않는다(GEN-028 · 029). 원본 부모의 자식은 바꾸지 않는다(GEN-025).
6. 컴포넌트 이름을 `속성=값, 속성=값` 형식으로 붙이고, 같은 페이지 · 같은 부모에서 `figma.combineAsVariants(그 단위의 컴포넌트들, Section)`(GEN-019 · 020). **빠진 조합은 만들지 않는다** — 기존 Variant를 복제해 채우지 않는다(GEN-021 · G-1).
7. TEXT · BOOLEAN · INSTANCE_SWAP 속성을 Set(또는 단일 Component)에 `addComponentProperty`로 만들고, **각 Variant의 같은 경로 레이어**(후보 기준 경로)에 `componentPropertyReferences`를 붙인다.
8. 변수 매핑(§6)을 각 Variant에 적용한다.
9. 결과를 검증한다(§7.2 · VERIFY). 통과하면 그 단위 완료, 아니면 §5.3. 독립 단위의 결과는 서로 지키고(VERIFY-013 · GEN-006), 단위마다 성공 · 실패 · 부분 완료를 따로 적는다(GEN-038).

- **생성은 원본을 바꾸지 않는다** — 원본 후보를 숨기거나 Instance로 바꾸는 일은 생성 단계에 없고, 따로 승인하는 B.111 적용(§8 · CG-D4)에서만 한다(GEN-003 · Q1 A). 기존 Component(Swap 후보 · 안쪽 인스턴스의 메인)는 참조만 한다.
- 원본 후보가 컴포넌트 · 인스턴스 안에 있으면 복제본을 Section으로 옮긴 뒤 만든다. 이 경우가 되는지는 **실기 확인 필요**(§10 L8) — 확인 전에는 그 후보를 분석에서 보류로 둔다(§3.1 ⓐ).
- 단계마다 끝나면 상태를 저장하고(GEN-031), 저장이 확인되지 않은 단계는 완료로 치지 않는다(GEN-032 · 부록 C).

### 5.2 기본 Variant

- 기본 Variant를 직접 지정하는 API는 없고, Figma는 **공간상 가장 왼쪽 위 Variant**를 기본으로 삼는다(`ComponentSetNode.defaultVariant` 설명 — 확인됨). 그래서 `defaultCombo`(찾은 조합 중 사용자가 고른 것)를 Set의 왼쪽 위에 배치한다. 나머지는 의미 순서 · 발견 순서로 주 정렬 가로 · 보조 정렬 세로(LAYOUT-007 · 008 · VAR-012–014).

### 5.3 실패 · 취소 (CG-R1 — 2026-12-11 보충: ROLLBACK · RECOVERY · STATE · 저장 위치 Q2 A)

- 실행마다 **생성 목록**(메모리)에 이번 실행이 만든 노드 id를 만든 순서대로 적는다(페이지는 이번에 만들었을 때만). 동시에 만든 노드마다 플러그인 데이터 `dsl.cg.genRun = runId`를 적고, 실행이 끝까지 성공하면 Section에 `dsl.cg.genDone = runId`를 적는다.
- 실패 시, 또는 취소 뒤 사용자가 **되돌리기를 고른 경우에만**(아래 GEN-037) 생성 목록을 거꾸로 따라 그 노드만 지운다. 취소만으로는 지우지 않는다. 생성 목록에 없는 노드 — 기존 Frame · 기존 Component · 기존 Variable — 는 절대 지우거나 바꾸지 않는다.
- **중간에 플러그인이 꺼지면** 생성 목록은 사라지지만 표시가 남는다. 다음에 Component Generator를 열 때 `Components` 페이지에서 `dsl.cg.genRun`은 있고 `dsl.cg.genDone`이 없는 Section을 찾고, clientStorage의 작업 기록과 대조해 "끝나지 않은 생성 {n}개 — [이어서 하기] · [지우기]"를 제안한다(자동으로 지우지 않음 — 이어서 하기는 실제 노드와 기록을 대조해 미완료 항목만 — GEN-039 · RECOVERY-003–007. 기록이 없는 결과는 고아 결과로 표시만 — RECOVERY-017 · 018 · ROLLBACK-010).
- 취소는 다음 양보 지점(노드 하나를 끝낸 뒤)에서 멈춘다 — 다음 항목을 시작하지 않고(GEN-035), 진행 중인 요청은 끝까지 기다린 뒤(GEN-036) **이번 결과를 남길지 · 모두 되돌릴지 사용자에게 묻는다**(GEN-037 — 2026-12-11 정본 규칙이 옛 "멈추고 위 정리"를 대체). 되돌리기를 고르면 위 정리(생성 목록 거꾸로)를 한다. 다른 부모 · 다른 작업이 쓰는 자식 Component와 소유가 불분명한 노드는 지우지 않는다(ROLLBACK-003 · 004). 지우다 실패한 노드가 있어도 나머지는 계속 지우고, 실패 항목을 이름 · 위치 · 사유로 보인다(ROLLBACK-007 · 008).
- **기록 두 곳(2026-12-11 Q2 A):** ① **pluginData** `dsl.cg.genRun` · `dsl.cg.genDone` = 노드에 남는 공유 표시(다른 편집자도 봄 · 항목당 100 kB — 확인됨). ② **clientStorage**(이 사용자 컴퓨터에만) = 작업 ID별 진행 상태 · 항목별 결과 · 복구 목록(RECOVERY-001 · 002). 다시 열 때 복구는 **둘과 실제 노드를 대조**한다 — clientStorage만으로 생성 여부를 확정하지 않고, pluginData만으로 작업 상태를 정하지 않는다(RECOVERY-004 · TECH-011). pluginData는 동시 편집을 막는 잠금이 아니다(TECH-012).
- **보관(RECOVERY-013–016 · Q3 A):** 완료 기록은 30일 뒤 지울 수 있다. 끝나지 않은 작업은 90일 뒤 고아 작업이 되고, 고아 기록은 무기한 보존한다(자동 삭제 금지). clientStorage가 한도에 가까워지면 사용자에게 정리를 요청한다. 저장에 실패하면 그 단계는 완료로 치지 않고 복구 보류한다(GEN-032). 기록을 지워도 만든 Component는 지우지 않는다(RECOVERY-016).
- **⌘Z는 미확정이다.** 실행 앞뒤로 `figma.commitUndo()`를 불러 실행 하나를 되돌리기 한 단위로 묶는 것은 **목표**일 뿐이다. `commitUndo`는 플러그인 런타임 API다(지금 코드도 부른다). 2026-12-10 B.104 확인에서 `use_figma` 실행 환경이 `commitUndo is not a supported API`로 거절했는데, 이는 그 환경에 API가 없어서이며 플러그인 런타임과 무관하다 — 그래서 `use_figma` 결과로 ⌘Z 동작을 판단하지 않는다. "⌘Z 한 번으로 전체가 되돌아간다"는 Figma 플러그인 실기 실행 · 되돌리기로 확인하기 전에는 화면 문구 · 보고에 확정 기능으로 쓰지 않는다(B.108 실기 확인 항목). 
- **보조 수단 — 기록 기반 되돌리기(⌘Z와 별도):** 이번 실행이 만든 페이지 · Section · Component · Set에 플러그인 데이터 `dsl.cg.genRun = runId`를 적는다. 결과 화면의 [이번 생성 지우기]는 그 `runId`가 적힌 노드만 지운다(기존 노드는 이 표시가 없으므로 지워지지 않는다). 이번 실행이 만든 `Components` 페이지는 **안이 비었을 때만** 지운다(뒤 실행의 Section이 들어 있을 수 있으므로). 지우기 전에 그 Component의 Instance가 파일에 있는지 보고, 있으면 지우지 않고 사유를 보인다(적용(§8)으로 만든 Instance가 고아가 되는 것을 막음). ⌘Z 동작이 실기로 확인되기 전까지 화면의 되돌리기 안내는 이 버튼으로 한다(넣을지 · 문구는 B.108 명세에서 확정).

## 6. 변수 매핑 (CG-D5)

### 6.1 모델

```ts
interface MappingRule {
  id: string;
  match: Record<string, string>;      // VARIANT 속성 id → 값 id (예: { size: 'sm' }) — Variant 속성과 다른 객체. 규칙은 생성 단위(Set) 안에서만 쓴다(GenUnit.mappings)
  layerPath: LayerPath;               // 후보 기준 경로(§4)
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

- **값 불일치 금지**: 변수 값은 기존 규칙대로 **별칭을 끝까지 따라간 기본 모드 값**이다(invariants §2 · `sameValue.ts` `valueKeyOf` · `sameNumber`). 그 Variant에서 **매핑을 뺀** 값 정하기 결과(§4.4 ② · ③)는 늘 `user`(사용자가 넣은 값)이거나 `analyzed`(**그 Variant의 원본 후보** 현재 값)이므로, 변수 값과 다르면 언제나 `mismatch`로 막는다(2026-12-11 개정 — 옛 "`cloned` · `undefined`인 조합은 비교하지 않음"은 G-1로 없어짐).
- **용도(scopes)**: 변수 용도가 그 필드를 허용하지 않으면 `scope`로 막는다(기존 `scopes.ts` · `hiddenScopes.ts`).
- **기존 연결 보존**: 원본 후보에서 이미 변수가 붙은 필드는 복제본에서도 그대로다. 그 필드에 다른 변수를 매핑하려 하면 `existing`으로 보이고 기본은 하지 않는다. 원본 후보의 연결은 어떤 경우에도 바꾸지 않는다.
- **없는 변수**: 실행 직전 변수가 지워졌으면 `missing`으로 막는다.
- 매핑은 §5.1-8에서 **새로 만든 Variant에만** 적용된다. 연결 뒤 `boundVariables`를 다시 읽어 그 변수인지, 값이 그대로인지 확인한다.

## 7. 검증

### 7.1 실행 전 (`validate(plan)` — 순수)

| 구분 | 검사 | 결과 |
|---|---|---|
| 속성 | 이름 빈칸 · 중복 · `=` `,` 포함 · 값 0개 · 값 이름 중복 · 기본 값 없음 | 오류 |
| 조합 | `selected`에 찾은 조합(`members`)이 아닌 키 — 빠진 조합 포함(G-1) · 한 조합에 멤버 둘 이상(VAR-033) · `defaultCombo`가 `selected` 밖 · 맞지 않음 표시(§4.6) | 오류 |
| 값 | 같은 레이어 · 필드에 같은 수로 맞는 `user` 값 둘 · 같은 수로 맞는 `MappingRule` 둘 | 오류 |
| 매핑 | `mismatch` · `scope` · `unsupported` · `missing` | 그 줄 오류(줄을 빼면 진행) |
| 속성 레이어 | 경로가 없음 · 인스턴스 안쪽 · 루트(§10 L3) · 혼합 서식 글자 | 오류 / 혼합 서식은 경고 |
| 규모 | 만들 Variant 수(찾은 조합 중 고른 것) | 경고(수치는 B.107) |
| 승인 · 의존 | 승인되지 않은 단위 · 기대는 단위(`dependsOn`)가 승인 안 됨 또는 보류(ANALYSIS-012 · APPROVAL-010 · 013) | 그 단위 오류(다른 독립 단위는 진행 — APPROVAL-014) |

### 7.2 실행 뒤

- 만든 Variant 수 · 이름 = 계획의 **찾은 조합 중 고른 것**이고 빠진 조합이 만들어지지 않았다(VERIFY-002 · 003), 속성 정의(`componentPropertyDefinitions`) · 참조(`componentPropertyReferences`) = 계획, 매핑 연결 = 계획.
- 분석 컨테이너와 이번 단위의 **모든 원본 후보**의 `boundVariables` · 크기 · 자식 수 · 보이기 · 잠금이 실행 전과 같다(VERIFY-005 · 008 — 생성은 원본을 숨기지 않음).
- Variable 스냅샷(컬렉션 · 모드 · 변수 수 · 이름 · 값)이 실행 전과 같다.
- 하나라도 다르면 그 단위를 미완료로 두고(VERIFY-011) §5.3으로 처리하며, 자동으로 고치거나 다시 만들지 않는다(VERIFY-010). 독립 단위의 완료 결과는 지킨다(VERIFY-013).

## 8. 디자인 적용 (CG-D4 · B.111 — 생성과 따로 승인)

- **경계(2026-12-11 Q1 A):** 이 절은 생성(§5 · B.108)이 끝난 Component를 원본 디자인에 적용하는 **별도 단계**다. 원본을 숨기고 Instance를 두는 것은 이 절에서만 하며, 생성 승인과 따로 **적용 승인**을 받는다(`ApplyPlanDoc.approval` — §4.5). 생성 규칙 GEN-003(원본 불변)은 생성 단계에 대한 것이고, 적용은 CG-D4 · CG-R2 · CG-R3(이 절의 정본 ID — 긴 ID 없음)를 따른다.

### 8.1 방식

| 방식 | 대상 | 조합 |
|---|---|---|
| A 생성만 | 없음 — 기존 디자인을 바꾸지 않는다(기본) | — |
| B 선택 영역 | 사용자가 캔버스에서 고른 노드 | 대상이 생성에 쓴 원본 후보면 그 후보로 만든 Variant, 아니면 Set의 기본 Variant — 바꿀 수 있음 |
| C 자동 | 이번에 만든 Component(Set이면 그 Variant 중 하나)와 구조 지문이 같은 노드(지금 페이지) — 검사를 모두 통과한 것만 | 생성에 쓴 원본 후보면 그 Variant, 아니면 기본 Variant |
| D 수동 | 사용자가 하나씩 고른 대상 | 대상마다 직접 고름 |

```ts
interface ApplyPlan { mode: 'none' | 'selection' | 'auto' | 'manual'; targets: ApplyTarget[] }
interface ApplyTarget { nodeId: string; combo: ComboKey; checks: CheckResult[]; include: boolean }
```

- 미리보기는 "바뀌는 대상"과 "제외 대상(사유)"을 나눠 보인다. 제외 대상은 실행하지 않는다.
- 이미 숨겨져 있는 노드 · 잠긴 노드 · 인스턴스 안쪽 노드 · 컴포넌트 자신, 그리고 **조상에 COMPONENT · COMPONENT_SET이 있는 노드**(기존 Component를 바꾸게 되므로 — §2 원칙 1)는 대상에서 뺀다.
- 생성에 쓴 원본 후보들을 대상에 넣을지(기본값)는 B.111 명세 0단계에서 정한다. 분석 컨테이너(선택한 Frame) 자신은 Component가 아니므로 대상이 아니다.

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
- **기록 두 곳(2026-12-11 Q2 A):** 파일의 `dsl.cg.journal` · `dsl.cg.original` · `dsl.cg.replacedBy`(pluginData — 공유 표시)에 더해, 적용 실행의 진행 상태와 복구 목록을 clientStorage(로컬)에 적는다. 다시 열 때 둘과 실제 노드를 대조하고, 셋이 어긋나면 실제 노드를 기준으로 위 상태별 복구를 제안한다(자동으로 지우지 않음). 다른 편집자의 컴퓨터에는 clientStorage 기록이 없으므로, 그쪽에서는 pluginData 표시와 실제 노드만으로 판정한다. pluginData는 잠금이 아니다(TECH-012).

### 8.5 [원본 되돌리기]

- 선택한 Instance(또는 그 원본)의 상호 기록을 읽어 ① 원본을 보이게 하고 ② 확인되면 ③ Instance를 지우고 ④ 원본의 `dsl.cg.replacedBy`를 지운다. 순서는 §8.3-7과 같다.
- **여러 번 눌러도 안전하다(멱등)**: 원본이 이미 보이고 Instance가 없으면 노드는 바꾸지 않고, 원본에 남은 `dsl.cg.replacedBy`만 지운 뒤 "이미 되돌렸어요"로 끝낸다(③과 ④ 사이에 중단된 경우). 상호 기록이 서로 맞지 않으면(다른 id를 가리킴) 아무것도 지우지 않고 사유를 보인다.

## 9. 모듈 · Variable Manager 경계 (CG-D3)

| 모듈(제안 경로) | 책임 | Figma 쓰기 |
|---|---|---|
| `src/component/model.ts` | §4 타입 · 순수 도우미 | 없음 |
| `src/component/read.ts` | 선택한 Frame(분석 컨테이너) → `FrameSnapshot`(figma 의존 · `figma-lib.ts`에서 다시 내보냄 · 2,000개 상한 · 인스턴스 안쪽 안 읽음) | 없음 |
| `src/component/scan.ts` | `FrameSnapshot` → 후보 · 중복 제거 · 포함 관계 · 숨김/잠금 실제 상태(순수 — 2026-12-11 추가) | 없음 |
| `src/component/group.ts` | 구조 지문 · 묶음 근거 · Variant 제안 · 조합 수(순수 — 2026-12-11 추가) | 없음 |
| `src/component/analyze.ts` | `FrameSnapshot` → 속성 후보(Text · Boolean · Swap — 후보 기준) · 기존 Instance 묶음 · 변수 요약 · 트리 줄(순수) — 옛 루트 축 제안은 지움 | 없음 |
| `src/component/plan.ts` | 조합 계산 · `ValueSpec` 풀이 · 매핑 표 계산 | 없음 |
| `src/component/validate.ts` | §7.1 | 없음 |
| `src/component/generate.ts` | §5 (생성 목록 · 표시 · 정리 포함) | 있음 |
| `src/component/mapping.ts` | §6 연결 실행 · 확인 | 있음(새 Variant에만) |
| `src/component/props.ts` | 속성 만들기 · 참조 붙이기 | 있음(새 Component에만) |
| `src/component/apply.ts` | §8 (적용 기록 · 복구 · [원본 되돌리기]) | 있음 |
| `src/ui/generator/*.ts` | 8화면(B.106은 `screen.ts`) — `ui.ts`에는 도구 줄 입구만(`src/ui/components/`는 디자인 시스템 부품이라 이름을 나눔) | 없음(메시지만) |

- 메시지는 `CG_` 접두사로 `src/shared/messages.ts`에 더한다(목록은 단계마다 명세에서 정함). `code.ts`는 받은 메시지를 위 모듈로 넘기기만 한다.
- **Variable Manager에서 가져다 쓰는 것(읽기만)**: 변수 목록 · 값(`collectVars` / `GET_VARIABLES`, `varTable.ts`), 같은 값 판정(`sameValue.ts`), 용도 판정(`scopes.ts` · `hiddenScopes.ts` · `varKind.ts`), 붙이는 방식은 참고만(`applyVar.ts` — 부르지 않음, §6.2). 이 파일들의 동작 · 데이터 구조는 바꾸지 않는다. 바꿔야 하면 그 단계 명세에 따로 적고 회귀 검사를 더한다.
- 재사용하는 공용 기반: 쓰기 잠금 · `reqId` · 취소 신호(ia-v4 §4.11a S-6a), `src/ui/components/*`, 디자인 토큰.
- 작업 기록: 노드 표시는 pluginData(`dsl.cg.*`), 진행 상태 · 복구 목록은 `figma.clientStorage`(§5.3 · §8.4 — Q2 A). clientStorage를 읽고 쓰는 곳은 `generate.ts` · `apply.ts`뿐이다.
- 옛 코드(`git show 1b1f419:…`)의 `structFingerprint`(§8.2 지문 · §3.1 ⓑ 구조 지문 참고) · `placement.ts`(§8.3-2 자리 맞추기) · `exposeProperties`(§5.1-7)는 참고만 한다. 규칙은 이 문서를 따른다.

## 10. Figma Plugin API 제약

| # | 제약 | 대응 | 확인 |
|---|---|---|---|
| L1 | 빈 Component Set을 만들 수 없다(`combineAsVariants`는 Component 1개 이상). 기본 Variant 지정 API가 없고 왼쪽 위 Variant가 기본이다 | 후보마다 Component를 먼저 만들고 같은 페이지에서 묶는다. 고른 기본 Variant(`defaultCombo`)를 왼쪽 위에 둔다 | 확인됨 |
| L2 | VARIANT 속성은 `deleteComponentProperty`로 지울 수 없다. 이름은 `editComponentProperty`로 바꿀 수 있다 | 계획 단계에서만 편집하고, 만든 뒤 값을 지우려면 그 Variant를 지운다(이 기능 범위 밖) | 확인됨 |
| L3 | 컴포넌트 속성은 **하위 레이어**의 `visible` · `characters` · `mainComponent` 셋에만 연결된다. 루트 · 색 · 크기 · 사진은 안 된다 | §4.2 나누는 기준. 루트 보임 · 사진은 후보에서 뺌 | 확인됨 |
| L4 | Instance에서 자식을 더하거나 빼거나 순서를 바꿀 수 없다(SLOT 제외) | 구조 차이는 Variant로만. 적용 대상은 구조 지문이 같아야 함 | 확인됨(SLOT은 이 기능에서 쓰지 않음) |
| L5 | 원자적 트랜잭션 · 롤백 API가 없다. `commitUndo`는 되돌리기 단위를 나누는 플러그인 API다(`use_figma` 환경에는 없음) | 생성 목록 · 적용 기록 + 보상 정리(§5.3 · §8.3) · `commitUndo`로 되돌리기 단위 묶기 · 보조로 기록 기반 [이번 생성 지우기] · [원본 되돌리기] | 트랜잭션 없음은 확인됨 · "실행 하나 = ⌘Z 한 번"은 플러그인 실기 확인 필요 |
| L6 | 정렬 · 방향 · hug/fill · 위치 · 회전 · 글자 정렬 · 케이스 · 꾸밈 · 사진은 변수를 붙일 수 없다. 줄 높이 · 자간은 px만 | §6.2 표에 없는 필드는 줄을 만들지 않음 | 확인됨 |
| L7 | 라이브러리(원격) 컴포넌트는 바꿀 수 없다. Swap 후보는 id가 아니라 **key**로 적는다(`preferredValues`) | Swap 후보는 key로 저장. 원격 컴포넌트는 참조만 | 확인됨 |
| L8 | 컴포넌트 · 인스턴스 안의 노드는 `createComponentFromNode`로 바꿀 수 없다 | 복제본을 Section으로 옮긴 뒤 만든다 | 오류 조건은 확인됨 · 옮긴 복제본으로 되는지는 실기 확인 필요 |
| L9 | Primary · Hover 같은 뜻은 멈춘 디자인에서 읽을 수 없다 | 속성 · 값 이름은 제안만, 사용자가 확정 | — |
| L10 | Variant를 바꿀 때 TEXT · BOOLEAN 값이 이어지는지는 각 Variant의 같은 역할 레이어에 같은 속성이 연결돼 있어야 한다 | §5.1-7 경로 기준으로 모든 Variant에 연결 | 속성을 Set에 만든다는 것은 확인됨 · 값 이어짐은 실기 확인 필요 |
| L11 | 혼합 서식 글자에 TEXT 속성을 붙이면 값을 바꿀 때 서식이 어떻게 되는지 알 수 없다 | 기본은 붙이지 않고 경고 | 실기 확인 필요 |
| L12 | 플러그인은 `documentAccess: dynamic-page` — 메인 컴포넌트 · 페이지는 비동기 함수로 읽는다(`getMainComponentAsync` · `loadAsync`) | 모든 읽기를 비동기로 | 확인됨 |
| L13 | 페이지(`PageNode`)에는 잠금(`locked`) 속성이 없다. `visible` · `locked`는 조상과 따로이므로 실제 상태는 조상까지 따라가 구한다. 잠금은 플러그인 쓰기를 막지 않는다 | 페이지 잠금 개념을 쓰지 않음(LAYOUT-003) · 잠긴 노드는 플러그인이 스스로 바꾸지 않음 | 확인됨(저장소 typings 1.129 — `PageNode` 상속 목록 · `locked` 설명) |
| L14 | pluginData는 항목(키 · 값)당 100 kB까지. clientStorage는 이 사용자 로컬 · 다른 편집자와 공유 안 됨 · 플러그인당 용량 한도(5MB — 사용자 3차 기술 검토의 공식 문서) | 노드 표시와 로컬 진행을 나눔(§5.3 · Q2 A) · 한도 근접 시 정리 요청(RECOVERY-014) | 100 kB는 확인됨(typings) · 5MB는 저장소 typings에 없어 공식 문서 기준 |

## 11. 테스트

| 종류 | 내용 | 단계 |
|---|---|---|
| 기존 4검사 | `npx tsc --noEmit` · `npm test` · `npm run verify:i18n` · `verify-bind-flow` — 매 단계 | 전부 |
| 순수 | 후보 탐색(컨테이너 제외 · 모든 깊이 · 아이콘 · 숨김/잠금 · 부모·자식 · id 중복) · 구조 지문(순서 다름 = 다름 · 이름/크기/색 제외) · 묶음(근거 2개 · 1개면 단일 · 충돌이면 보류) · Variant(찾은 값만 · 크기만 다름은 축 아님 · 전체/찾은 조합 수 · 빠진 조합 비생성) · 아이콘 두 목록 연결 · m0–m6 | B.106 |
| 순수 | 조합(찾은 조합 안에서만 · 한 조합 멤버 둘 · 기본 Variant) · `ValueSpec` 우선순위 · 맞지 않음 표시 | B.107 |
| 순수 | 매핑 상태(`mismatch` · `scope` · `unsupported` · `existing` · `missing`) | B.109 |
| Figma 목 | 분석 전후 원본 불변 · 2,000개 상한(2,001번째를 읽지 않고 거절) · 생성 중 원본 불변(숨김 · Instance 교체 없음) · 생성 성공 · 각 단계에 실패를 주입해 이번 실행이 만든 노드 0 · 기존 노드 불변 | B.106 · B.108 |
| Figma 목 | 적용 각 단계(§8.3 1–6)에 실패 주입 → 원본 보임 · Instance 없음, 또는 "복구 필요"로 둘 다 남음(둘 다 없음은 절대 아님) · 적용 기록 복구 · [원본 되돌리기] 두 번 | B.111 |
| 회귀 | **Variable 스냅샷**(컬렉션 · 모드 · 변수 수 · 이름 · 값 · 용도)과 대상 밖 노드의 `boundVariables`가 실행 전후로 같음 | B.108부터 매번 |
| 실기 | §10의 "실기 확인 필요" 항목 · "실행 하나 = ⌘Z 한 번"(플러그인 클릭으로 — `use_figma` 결과로 대신하지 않음) · 기본 Variant · 값 이어짐 — 자동 테스트와 따로 보고. 실기로 확인하지 않은 것은 "검증 완료"로 쓰지 않는다 | 각 단계 |

## 12. 단계

B 번호는 계획이며 PR을 열 때 확정한다(다른 작업과 겹치면 다음 번호). 각 단계는 `CLAUDE.md` 7단계(질문 묶기 → 대략 시안 → 명세 → 코드 대조 검토 → 정밀 시안 → 구현 → 실기 확인)를 따로 돈다. 앞 단계의 범위를 당겨 오지 않는다.

| B | 범위 | 파일 쓰기 | 완료 조건 |
|---|---|---|---|
| B.105 | 이 문서 · 옛 기획 보관과 대체 표시 · 가리킴 정리 | 문서만 | 기준 문서 하나 · 검토 중대 결함 0 |
| B.106 | 도구 탭 줄 · 단계 1–2(분석 — 컨테이너 · 후보 · 묶음과 근거 · Variant 제안 · 전체/찾은 조합 수 · 기존 Instance · 아이콘 두 목록 · 상태) · `model.ts` · `read.ts` · `scan.ts` · `group.ts` · `analyze.ts` · `@figma/plugin-typings` 1.143.0으로 올림 | 없음 | 분석 전후 원본 불변 테스트 · 실기 분석 확인 |
| B.107 | 단계 3–4(Set · Variant 검토 · 생성 범위 — 찾은 조합 안에서) · 분석 스냅샷 · 승인 계획 버전 저장 · `plan.ts` · `validate.ts` | 없음 | 순수 테스트 · 찾은/전체 조합 수 표시 |
| B.108 | 단계 7 생성 승인 · 생성(원본 불변 — 자식 먼저) · `generate.ts` · clientStorage 진행 기록 · [이번 생성 지우기] | 있음(새 노드만) | 실패 주입 정리 · 기록 기반 지우기 테스트 · Variable 스냅샷 · 실기(기본 Variant · ⌘Z 한 번) |
| B.109 | 단계 5 매핑 · `mapping.ts` | 있음(새 Variant만) | 상태 테스트 · 실기 연결 확인 |
| B.110 | 단계 6 속성(TEXT → BOOLEAN → INSTANCE_SWAP) · `props.ts` | 있음(새 Component만) | 참조 검증 · 실기 값 이어짐 |
| B.111 | 단계 8 적용(원본 숨김 + Instance — **생성과 따로 승인**, B · D 먼저, C 자동은 마지막) · `apply.ts` · 적용 기록(pluginData + clientStorage) · [원본 되돌리기] | 있음(원본 숨김) | §8 실패 주입 테스트 · 실기 복구 확인 |
| B.112 | 정리 · 전체 검증(브리프 13장 Phase 6의 14개 항목) | 있음 | 자동 테스트와 실기 확인을 나눈 보고 |

## 13. 열린 결정

- **OD-1 유료 범위** — 2026-12-10 C로 정함: 베타 동안 전부 무료(CG6-D1). 도구 줄에 회색 글자 "베타 · 무료"를 보인다(2026-12-10 사용자 확정). 베타가 끝날 때의 잠금 범위는 그때 다시 묻는다.
- **OD-2 안쪽 후보를 생성에 쓰는가** — 2026-12-11 ⓒ로 정함: 선택한 Frame 안의 여러 후보를 각자 Variant로 묶어 Set을 만든다(이 개정의 바탕).
- **2026-12-11 확정(이 개정에 반영):** G-1 찾은 조합만 생성 · Q1 생성과 적용 분리(B.111 별도 승인) · Q2 pluginData = 공유 노드 표시, clientStorage = 로컬 진행 · 복구 · Q3 정본 ID 유지 + STATE 추가(CANCEL · STORAGE 만들지 않음) · Q4 독립 근거 2개 이상 · 충돌 시 보류 · Q5 아이콘 두 목록 유지 · 연결 · TEST는 FT 별칭 · CG-D4 · D5 · R2 · R3는 긴 ID 없이 정본 · RECOVERY-014 무기한 보존 + 한도 근접 시 정리 요청 · 2,000 상한 유지(재귀 전체 · 초과 시 거절).
- 남은 미결정은 부록 E.

---

# 부록 (2026-12-11 — 본문 §0–§13의 상세. 규칙 ID 정본은 부록 B의 긴 ID)

## 부록 A. 규칙 ID 체계 · 매핑표

**정본 계열(15):** 아래 계열의 긴 ID가 정본이다. 한 번 붙인 ID는 이름 · 번호 · 접두어를 바꾸지 않고, 뜻이 바뀌면 내용만 개정하며 "(개정)"과 원문을 남긴다. 쓰이지 않게 된 규칙도 번호를 지우지 않는다.

| 계열 | 범위 | 영역 | 본문 |
|---|---|---|---|
| ARCH | 001–008 | 시스템 책임 · 원본 보호 · 작업용 복제 · 추적 | §0 · §2 · §9 |
| SCAN | 001–019 | 후보 탐색 · 중복 · 숨김/잠금 · 분석 중 변경 | §3.1 ⓐ · ⓖ |
| STRUCT | 001–009 | 구조 동일성 | §3.1 ⓑ |
| GROUP | 001–011 | 후보 묶음 · 근거 | §3.1 ⓒ |
| VAR | 001–038 | Variant 축 · 값 · 조합(G-1) | §3.1 ⓓ · §4.3 |
| PROP | 001–034 | Component Property | §3.1 ⓔ · ⓕ · §4.2 |
| ANALYSIS | 001–021 | 분석 결과 · 버전 | §3.1 ⓖ · §4.1 |
| APPROVAL | 001–027 | 승인 계획 · Set 단위 승인 | §3 · §4.5 · §5.1 |
| GEN | 001–039 | 생성 · 의존 순서 · 취소 | §5 |
| VERIFY | 001–013 | 생성 결과 검증 | §7.2 |
| LAYOUT | 001–029 | Components 페이지 · Section 배치 | §5.1-2 · §5.2 |
| ROLLBACK | 001–013 | 롤백 · 공유 결과 보호 | §5.3 |
| RECOVERY | 001–019 | 작업 저장 · 복구 · 보관 | §5.3 · §8.4 |
| TECH | 001–020 | Figma 기술 제약 · 검증 | §10 · 부록 D |
| STATE | 001–010 | 상태 · 전이(2026-12-11 Q3 A로 새로 더함) | 부록 C |

- 취소 규칙은 GEN-035–037 · ROLLBACK, 저장 규칙은 RECOVERY(및 그 규칙을 가진 영역 — GEN-031 · 032)에 둔다. **CANCEL · STORAGE 계열은 만들지 않는다.**

**별칭(정본을 대체하지 않음 — 이 표에서만 씀):**

| 별칭 | 정본 |
|---|---|
| ANL | ANALYSIS |
| GRP | GROUP |
| PRP | PROP |
| APR | APPROVAL |
| VAL | VERIFY |
| LAY | LAYOUT |
| RBK | ROLLBACK |
| REC | RECOVERY |
| API | TECH |
| TEST | FT-001–016(부록 D 실기 테스트) — 별도 TEST 계열은 만들지 않음 |

- **CNL · STO · STS는 정본과 연결하지 않고, 별칭으로도 두지 않으며, 새 ID도 만들지 않는다**(2026-12-11 사용자 결정).

**이 저장소의 기존 ID(그대로 정본):**

| 기존 ID | 뜻 | 긴 ID와의 관계 |
|---|---|---|
| CG-D1 | 옛 기획 대체 · 기준 문서 하나 | — |
| CG-D2 | 작업용 복제본으로 메인 생성(2026-12-11 개정) | ARCH-007 · GEN-004와 같은 뜻 |
| CG-D3 | 독립 입구 · Variable Manager 분리 | ARCH-001과 같은 뜻 |
| CG-D4 | 적용 = 원본 숨김 + Instance(B.111 · 별도 승인) | **긴 ID 없음 — CG-D4가 정본** |
| CG-D5 | Variant마다 변수 직접 연결(B.109) | **긴 ID 없음 — CG-D5가 정본** |
| CG-D6 | 주 색 유지 | — |
| CG-R1 | 생성 실패 · 취소 정리 | ROLLBACK-001–013 · GEN-035–037이 자세히 정함 |
| CG-R2 · CG-R3 | 적용 실패 정리 · 숨기기 전 상호 기록 | **긴 ID 없음 — CG-R2 · R3가 정본** |
| CG6-D1–D7 | B.106 0단계 결정(D4 · D6 문구는 2026-12-11 개정) | — |
| OD-1 · OD-2 | 열린 결정(§13) | — |
| L1–L14 | API 제약(§10) | TECH-003–013이 검증 규칙 |
| FT-001–016 | 실기 테스트(부록 D) | 별칭 TEST |

## 부록 B. 상세 규칙 전문 (2026-12-11 사용자 확정 1–6단위 · 개정 표시 포함)

- 출처: 1–5단위는 2026-12-11 사용자 메시지, 6단위는 같은 날 원문(`GEN` · `VERIFY` · `LAYOUT` · `ROLLBACK` · `RECOVERY` · `TECH`). "(G-1 개정)" · "(개정)"은 원문을 괄호로 남겼다.

### B.1 ARCH (ARCH-001 – ARCH-008)

| ID | 규칙 | 내용 |
|---|---|---|
| ARCH-001 | 시스템 역할 분리 | Variable Manager와 Component Generator의 책임을 분리한다. |
| ARCH-002 | 신규 Component System | 기존 Component 구현을 재사용하지 않고 신규 Component System을 구축한다. |
| ARCH-003 | Component Generator 위치 | 신규 Component Generator 코드는 `src/component/`를 기준으로 구성한다. |
| ARCH-004 | 처리 단계 분리 | 분석 · 계획 · 승인 · 실행 · 검증 · 복구를 분리한다. |
| ARCH-005 | 기존 기능 보호 | Variable Manager, 공용 코드, Binding 및 기존 생성 기능을 훼손하지 않는다. |
| ARCH-006 | 원본 보호 | 원본 후보 Frame 및 기존 Component를 직접 변경하지 않는다. |
| ARCH-007 | 작업용 복제본 | 사용자 승인 후 후보 Frame을 복제하고 복제본을 생성 작업에 사용한다. |
| ARCH-008 | 작업 추적 | 원본 · 복제본 · 생성 결과의 관계를 작업 ID와 항목 ID로 기록한다. |

### B.2 SCAN (SCAN-001 – SCAN-019)

| ID | 규칙 | 내용 |
|---|---|---|
| SCAN-001 | 분석할 Frame(표현 개정 — 원래 이름 "기준 Frame") | 사용자가 선택한 하나의 Frame을 분석 컨테이너로 사용한다. 그 Frame 자체는 Component 후보가 아니다. (원문: 사용자가 선택한 하나의 Frame을 분석 기준(컨테이너)으로 사용한다. 기준 Frame 자체는 Component 후보가 아니다.) |
| SCAN-002 | 하위 Frame 탐색 | 선택한 Frame(분석 컨테이너)의 모든 깊이에 있는 하위 Frame을 재귀 탐색한다. (표현 개정 — 원문: 기준 Frame의 모든 깊이에 있는 하위 Frame을 재귀 탐색한다.) |
| SCAN-003 | 일반 Frame 후보 | 일반 Frame은 Component 후보로 분석한다. |
| SCAN-004 | 아이콘 Frame 후보 | 아이콘 Frame도 일반 Frame과 동등하게 후보로 분석한다. |
| SCAN-005 | 기존 Instance 구분 | 기존 Component Instance를 신규 Component 후보와 구분한다. |
| SCAN-006 | Instance 내부 탐색 | 기존 Component Instance 내부는 신규 후보 탐색 대상에서 제외한다. |
| SCAN-007 | 부모 · 자식 후보 | 부모 Frame과 자식 Frame을 각각 독립 후보로 유지한다. |
| SCAN-008 | 후보 포함 관계 | 부모 · 자식 후보 사이의 포함 관계를 별도 데이터로 보존한다. |
| SCAN-009 | 노드 중복 제거 | 실제 Figma 노드 ID를 기준으로 동일 노드를 중복 제거한다. |
| SCAN-010 | 발견 경로 보존 | 중복 제거 후에도 발견 경로와 부모 · 자식 관계를 보존한다. |
| SCAN-011 | ID 확인 불가 | 노드 ID를 확인할 수 없으면 합치지 않고 중복 가능성을 표시한다. |
| SCAN-012 | 숨김 Frame | 숨김 상태와 관계없이 분석 대상으로 유지하고 상태를 표시한다. |
| SCAN-013 | 잠금 Frame | 잠금 상태와 관계없이 분석 대상으로 유지하고 상태를 표시한다. |
| SCAN-014 | 복제 가능성 검사 | 숨김 · 잠금 후보도 분석하되, 작업용 복제본 생성 가능 여부는 별도로 검사한다. |
| SCAN-015 | 분석 불가 후보 | 분석할 수 없는 후보와 그 후보에 의존하는 그룹화 · Variant 판단을 보류한다. 독립 후보 분석은 계속한다. |
| SCAN-016 | 분석 중 계층 변경 | 계층이 변경된 후보와 의존 판단만 보류하고, 영향 없는 후보 분석은 계속한다. |
| SCAN-017 | 분석 중 속성 변경 | 구조 · Variant · Property 판단 중 변경 영향을 받는 항목만 보류한다. |
| SCAN-018 | 변경 이력 | 변경 전후 값과 영향받는 판단을 기록하며 원본을 자동 복원하지 않는다. |
| SCAN-019 | 분석 재개 | 원본 노드 ID와 분석에 사용한 구조 · 속성을 비교해 변경이 없는 결과는 재사용하고 변경된 부분만 재분석한다. |

### B.3 STRUCT (STRUCT-001 – STRUCT-009)

| ID | 규칙 | 내용 |
|---|---|---|
| STRUCT-001 | 구조 비교 대상 | Component 후보 Frame의 내부 레이어 구조를 비교한다. |
| STRUCT-002 | 레이어 종류 비교 | 레이어 종류가 동일해야 구조가 같다고 판단한다. |
| STRUCT-003 | 계층 구조 비교 | 부모 · 자식 관계와 계층 단계가 동일해야 한다. |
| STRUCT-004 | 자식 구성 비교 | 하위 레이어의 구성과 개수가 동일해야 한다. |
| STRUCT-005 | 형제 순서 비교 | 같은 부모 아래 형제 레이어의 순서까지 동일해야 한다. |
| STRUCT-006 | 이름 제외 | 레이어 이름은 구조 동일성 판단에서 제외한다. |
| STRUCT-007 | 크기 제외 | 크기와 치수 차이는 구조 동일성 판단에서 제외한다. |
| STRUCT-008 | 시각 속성 제외 | 색상 · Fill · Stroke 등 시각 속성은 구조 동일성에서 제외하고 별도로 분석한다. |
| STRUCT-009 | 속성 분석 분리 | 구조 동일성 결과와 속성 차이 분석 결과를 별도로 보존한다. |

### B.4 GROUP (GROUP-001 – GROUP-011)

| ID | 규칙 | 내용 |
|---|---|---|
| GROUP-001 | 구조 동일성 필수 | 동일 Component Set 후보로 그룹화하려면 구조 동일성을 충족해야 한다. |
| GROUP-002 | 복수 근거 판단(Q4 A 개정) | 독립 근거는 이름 패턴 · 상위(부모) 경로 · 속성 차이 셋만 센다. 이름이 비슷한 것 · 역할 추정은 독립 근거로 세지 않는다(GROUP-003 · 008). (원문: 이름, 명명 패턴, 상위 경로, 역할, 속성 차이를 종합 분석한다.) |
| GROUP-003 | 그룹화 근거 | 서로 독립적인 근거(이름 패턴 · 부모 경로 · 속성 차이) 2개 이상이 같은 그룹화를 지지할 때만 Set 후보로 제안한다(2026-12-11 Q4 A). |
| GROUP-004 | 이름 차이 허용(Q4 A 개정) | 이름이 다르다는 것만으로 후보를 버리지 않는다 — 단계 수가 같은데 기본 이름이 다르면 이름 패턴 **충돌**로 보고 묶음을 보류하며 근거를 기록한다. "같은 역할" 판단으로 묶지 않는다(GROUP-003 · 007 · 008). (원문: 이름이 달라도 같은 역할이라는 근거가 충분하면 그룹화할 수 있다.) |
| GROUP-005 | 위치 독립성 | 같은 부모 아래에 있지 않아도 그룹화 조건을 충족하면 묶을 수 있다. |
| GROUP-006 | 근거 부족 | 그룹화 근거가 부족하면 별도 후보로 유지한다. |
| GROUP-007 | 근거 충돌 | 근거가 서로 충돌하면 자동으로 한쪽을 선택하지 않고 해당 범위를 보류한다. |
| GROUP-008 | 의미 추측 금지 | 이름이나 시각적 유사성만으로 역할을 임의 추측하지 않는다. |
| GROUP-009 | 근거 표시 | 그룹화에 사용한 근거와 불확실성을 사용자에게 표시한다. |
| GROUP-010 | 부모 · 자식 독립성 | 부모 후보와 자식 후보는 각각 독립적으로 그룹화할 수 있다. |
| GROUP-011 | 포함 관계 보존 | 그룹화 후에도 후보 간 부모 · 자식 포함 관계를 별도로 보존한다. |

### B.5 VAR (VAR-001 – VAR-038)

| ID | 규칙 | 내용 |
|---|---|---|
| VAR-001 | 차이 분석 분리 | 후보 간 발견된 차이와 Variant 축 제안을 별도로 관리한다. |
| VAR-002 | 의미 기반 축 제안 | 의미와 근거가 명확한 차이만 Variant 축으로 제안한다. |
| VAR-003 | 축 이름 판단 | Size, Type, State 등 의미가 명확한 속성을 축으로 제안한다. |
| VAR-004 | 단순 크기 차이 제한 | 크기만 다르다는 이유로 Size 축을 자동 추론하지 않는다. |
| VAR-005 | 텍스트 내용 차이 제한 | 단순 텍스트 내용 차이만으로 Variant 축을 만들지 않는다. |
| VAR-006 | 우연한 차이 제한 | 우연히 발생한 속성 차이를 자동 Variant 축으로 만들지 않는다. |
| VAR-007 | 복수 근거 판단 | 이름, 명명 패턴, 실제 속성 차이 등 여러 근거가 같은 의미를 지지할 때 축을 제안한다. |
| VAR-008 | 불확실한 축 처리 | 축 의미가 불확실하면 축으로 제안하지 않고 발견된 차이만 표시한다. |
| VAR-009 | 축 승인 | Variant 축은 사용자 승인 전 확정하지 않는다. |
| VAR-010 | 발견된 값 사용 | 실제 후보에서 발견된 값만 사용하며 새로운 값 자체를 발명하지 않는다. |
| VAR-011 | 의미 추론 | 값의 의미가 명확한 경우에만 의미를 부여한다. |
| VAR-012 | 의미 기반 정렬 | Small → Medium → Large처럼 순서가 명확한 값만 자동 정렬한다. |
| VAR-013 | 불확실한 정렬 | Type A → Type B처럼 의미상 순서가 불확실하면 발견 순서를 유지한다. |
| VAR-014 | 축 정렬 우선순위 | 여러 축이 있으면 첫 번째 축을 주 정렬, 나머지를 보조 정렬로 사용한다. |
| VAR-015 | 사용자 승인 전 보존 | 축과 값의 최종 결정은 승인 계획에 반영된 사용자 승인 결과를 따른다. |
| VAR-016 | 전체 조합 생성(G-1 개정) | 발견된 축 값의 전체 조합 **수**를 계산해 찾은 조합 수와 축 수와 상관없이 늘 따로 보인다(축이 하나면 둘이 같음). 전체 조합을 생성하지 않는다. (원문: 여러 Variant 축이 있으면 발견된 모든 축 값의 Cartesian 조합을 생성한다.) |
| VAR-017 | 미발견 조합 포함(G-1 개정) | 실제 원본에서 발견하지 못한 조합은 생성 대상에 넣지 않고 "빠진 조합"으로 목록에만 보인다. 필요하면 나중에 별도 사용자 동작으로 더한다. (원문: 실제 원본에서 발견하지 못한 조합도 생성 대상에 포함한다.) |
| VAR-018 | 값 발명 금지 | 새로운 축 값 자체는 만들지 않는다. |
| VAR-019 | 실제 조합 보존 | 실제 존재하는 조합은 해당 원본 후보를 사용한다. |
| VAR-020 | 미발견 조합 복제(G-1 개정) | 존재하지 않는 조합은 생성하지 않는다. 기존 Variant를 복제해 채우지 않는다. (원문: 존재하지 않는 조합은 가장 가까운 기존 Variant를 복제해 생성한다.) |
| VAR-021 | 확인된 속성만 변경(G-1 개정) | 생성하는 Variant는 각자의 원본 후보 디자인을 그대로 옮긴다. 다른 Variant의 값으로 바꾸거나 채우지 않는다. (원문: 복제본에는 확인된 Variant 속성만 변경한다.) |
| VAR-022 | 미확인 속성 유지 | 확인되지 않은 디자인 속성은 복제 원본의 값을 유지한다. — **G-1(2026-12-11) 뒤 적용 대상 없음**: 미발견 조합을 만들지 않으므로 쓰이지 않는다(ID · 원문 보존). |
| VAR-023 | 생성 출처 기록 | 자동 생성된 조합, 복제 원본, 변경 속성 및 미확인 유지 항목을 기록한다. — **G-1(2026-12-11) 뒤 적용 대상 없음**: 미발견 조합을 만들지 않으므로 쓰이지 않는다(ID · 원문 보존). 생성된 Variant마다 원본 후보(노드 ID)는 계속 기록한다(ARCH-008). |
| VAR-024 | 일치 속성 최대화 | 목표 조합과 Variant 속성값이 가장 많이 일치하는 기존 Variant를 선택한다. — **G-1(2026-12-11) 뒤 적용 대상 없음**: 미발견 조합을 만들지 않으므로 쓰이지 않는다(ID · 원문 보존). |
| VAR-025 | 축별 우선순위 금지 | 특정 축을 임의로 더 우선하지 않는다. — **G-1(2026-12-11) 뒤 적용 대상 없음**: 미발견 조합을 만들지 않으므로 쓰이지 않는다(ID · 원문 보존). |
| VAR-026 | 동률 처리 | 복제 원본 후보가 동률이면 후보를 사용자에게 보여주고 직접 선택받는다. — **G-1(2026-12-11) 뒤 적용 대상 없음**: 미발견 조합을 만들지 않으므로 쓰이지 않는다(ID · 원문 보존). |
| VAR-027 | 자동 선택 금지 | 동률 상태에서는 시스템이 임의로 복제 원본을 결정하지 않는다. — **G-1(2026-12-11) 뒤 적용 대상 없음**: 미발견 조합을 만들지 않으므로 쓰이지 않는다(ID · 원문 보존). |
| VAR-028 | 전체 결과 미리보기 | 생성 전 전체 Component Set과 Variant 결과를 보여준다. |
| VAR-029 | 원본 · 자동 생성 구분 | 실제 원본과 자동 생성 예정 Variant를 구분해서 표시한다. — **G-1(2026-12-11) 뒤 적용 대상 없음**: 미발견 조합을 만들지 않으므로 쓰이지 않는다(ID · 원문 보존). 대신 빠진 조합 표시 · 조합 수 표시는 VAR-016 · VAR-017을 따른다. |
| VAR-030 | 복제 출처 표시 | 자동 생성 Variant마다 복제 원본을 표시한다. — **G-1(2026-12-11) 뒤 적용 대상 없음**: 미발견 조합을 만들지 않으므로 쓰이지 않는다(ID · 원문 보존). |
| VAR-031 | 변경 속성 표시 | 자동 변경 속성과 원본에서 유지되는 속성을 구분한다. — **G-1(2026-12-11) 뒤 적용 대상 없음**: 미발견 조합을 만들지 않으므로 쓰이지 않는다(ID · 원문 보존). 대신 빠진 조합 표시 · 조합 수 표시는 VAR-016 · VAR-017을 따른다. |
| VAR-032 | 승인 전 생성 금지 | 전체 결과를 사용자에게 보여주고 승인받기 전에는 실제 생성하지 않는다. |
| VAR-033 | 중복 조합 검사 | 동일한 Variant 속성 조합을 중복 생성하지 않는다. |
| VAR-034 | 중복 발견 시 중단 | 중복 조합이 발견되면 기존 Variant의 이름 · 속성 · 작업 ID를 확인한다. |
| VAR-035 | 중복 해결 사용자 결정 | 기존 Variant 재사용 또는 생성 계획 수정 여부를 사용자에게 묻고 결정 전 해당 Set의 다음 단계를 중단한다. |
| VAR-036 | 사용자 수정 감지 | 사용자가 Variant 속성값을 직접 변경하면 저장 당시와 현재 값을 비교한다. |
| VAR-037 | 사용자 수정 보존 | 사용자 수정 값을 보존하고 자동 복원하지 않는다. |
| VAR-038 | 수정된 Set 보류 | 현재 값 유지 또는 계획 수정 여부를 결정하기 전 해당 Set의 추가 생성을 보류한다. |

### B.6 PROP (PROP-001 – PROP-034)

| ID | 규칙 | 내용 |
|---|---|---|
| PROP-001 | 기존 Instance 분석 분리 | 기존 Component Instance의 속성 분석과 신규 Component Property 설계를 별도 작업으로 관리한다. |
| PROP-002 | Property 유형 구분 | Boolean, Text, Instance Swap, Variant Property를 구분한다. |
| PROP-003 | 근거 기반 제안 | 실제 구조와 제어 가능성에 근거해 Property를 제안한다. |
| PROP-004 | 추측 금지 | 이름이나 시각적 유사성만으로 Property 생성 가능성을 추측하지 않는다. |
| PROP-005 | 제어 대상 확인 | Property가 실제로 제어할 수 있는 대상과 범위를 확인한다. |
| PROP-006 | 기술 지원 확인 | Figma API가 지원하지 않거나 지원 여부를 확인할 수 없는 기능은 자동 제안하지 않는다. |
| PROP-007 | 사용자 승인 | Property 제안은 생성 승인 단계에서 사용자에게 확인받는다. |
| PROP-008 | Boolean 제안 조건 | 특정 레이어의 표시 · 숨김을 독립적으로 제어할 수 있을 때 제안한다. |
| PROP-009 | 현재 가시성 무관 | 대상 레이어가 현재 보이거나 숨겨져 있다는 사실만으로 후보에서 제외하지 않는다. |
| PROP-010 | 독립 제어 검증 | Property가 실제로 특정 레이어의 가시성을 독립적으로 제어할 수 있는지 확인한다. |
| PROP-011 | 복수 레이어 제어 | 여러 레이어를 하나의 Boolean Property로 묶으려면 실제로 함께 제어된다는 근거가 필요하다. |
| PROP-012 | 숨김 상태 추측 금지 | 숨겨진 레이어라는 이유만으로 Boolean Property 생성 가능성을 확정하지 않는다. |
| PROP-013 | Text Property 제안 | 텍스트 레이어를 변경 가능한 Text Property로 분리할 수 있을 때 제안한다. |
| PROP-014 | 대상 텍스트 확인 | Property가 제어할 텍스트 레이어와 연결 관계를 확인한다. |
| PROP-015 | 텍스트 내용 차이 구분 | 텍스트 내용 차이만으로 Variant 축과 Text Property를 혼동하지 않는다. |
| PROP-016 | 다중 텍스트 처리 | 여러 텍스트 레이어가 발견되면 각각의 제어 가능성과 역할을 개별 분석한다. |
| PROP-017 | 불확실한 연결 보류 | 어떤 텍스트 레이어를 제어해야 하는지 불분명하면 제안하지 않는다. |
| PROP-018 | Swap 제안 조건 | 내부 Component Instance를 호환 가능한 Component로 교체할 수 있을 때 제안한다. |
| PROP-019 | 내부 Instance 확인 | 교체 대상의 기존 메인 Component와 연결 정보를 확인한다. |
| PROP-020 | 호환성 확인 | 교체 후보 Component 간 구조 및 Property 호환성을 검사한다. |
| PROP-021 | 임의 교체 금지 | 이름이나 외형이 비슷하다는 이유만으로 교체 후보를 확정하지 않는다. |
| PROP-022 | 교체 대상 보존 | Swap 대상과 기존 연결 관계를 생성 계획에 기록한다. |
| PROP-023 | API 제한 처리 | Instance Swap을 지원하지 않거나 호환성을 확인할 수 없으면 제안하지 않고 이유를 표시한다. |
| PROP-024 | Property별 제어 대상 | 각 Property가 제어하는 레이어 목록을 별도로 관리한다. |
| PROP-025 | 그룹 제어 근거 | 여러 레이어를 하나의 Property로 묶으려면 함께 제어된다는 실제 근거가 있어야 한다. |
| PROP-026 | 개별 제어 유지 | 그룹 제어 근거가 없으면 개별 Property 후보로 유지한다. |
| PROP-027 | Property 중복 검사 | 동일한 제어 대상을 여러 Property가 중복 제어하는지 검사한다. |
| PROP-028 | 충돌 처리 | Property 제어 대상이 서로 충돌하면 자동으로 하나를 선택하지 않고 해당 범위를 보류한다. |
| PROP-029 | 제안 근거 표시 | Property 유형과 제안 이유를 사용자에게 표시한다. |
| PROP-030 | 제어 대상 표시 | 실제 제어 대상 레이어와 연결 관계를 확인할 수 있도록 한다. |
| PROP-031 | 불확실성 표시 | 기술적 제한 또는 판단 불가 사유를 명확하게 표시한다. |
| PROP-032 | 사용자 수정 반영 | 사용자가 Property 제안을 수정하면 자동 분석 결과와 수동 수정 결과를 구분해 저장한다. |
| PROP-033 | 수정 영향 재검증 | Property 변경에 영향을 받는 승인 계획과 의존 항목만 재검증한다. |
| PROP-034 | 승인 전 생성 금지 | Property 생성은 승인된 계획에 포함된 항목만 수행한다. |

### B.7 ANALYSIS (ANALYSIS-001 – ANALYSIS-021)

| ID | 규칙 | 내용 |
|---|---|---|
| ANALYSIS-001 | 후보별 분석 상태 | 모든 후보를 완료 · 제외 · 보류 중 하나로 분류한다. |
| ANALYSIS-002 | 전체 분석 완료 | 모든 후보가 분류되고 결과가 정상 저장되어야 전체 분석 완료로 판정한다. |
| ANALYSIS-003 | 부분 완료 | 미분석 후보가 남아 있으면 전체 분석 완료가 아닌 부분 완료로 표시한다. |
| ANALYSIS-004 | 저장 실패 처리 | 저장되지 않은 결과가 있으면 분석 완료로 처리하지 않는다. |
| ANALYSIS-005 | 오류 표시 | 오류 및 해결되지 않은 판단은 정상 완료 결과와 구분한다. |
| ANALYSIS-006 | 독립 결과 보존 | 일부 후보가 보류되어도 영향 없는 독립 분석 결과는 유지한다. |
| ANALYSIS-007 | 상세 결과 제공 | 후보별 상세 결과와 전체 요약을 함께 제공한다. |
| ANALYSIS-008 | 결과 요약 항목 | 후보 수, 처리 상태, 신규 후보, 기존 Instance, Set, Variant, Property, 보류 · 제외 · 충돌 및 포함 · 의존 관계를 표시한다. |
| ANALYSIS-009 | 분석 출처 구분 | 자동 분석 결과와 사용자가 직접 수정한 결과를 구분해 보존한다. |
| ANALYSIS-010 | 승인 전달 조건 | 승인 가능한 결과만 승인 계획에 전달한다. |
| ANALYSIS-011 | 승인 보류 항목 | 보류 · 제외 항목은 승인 가능한 결과와 분리한다. |
| ANALYSIS-012 | 의존성 미해결 | 의존 관계가 해결되지 않은 Set은 승인 보류한다. |
| ANALYSIS-013 | 독립 Set 승인 | 다른 Set과 독립적인 Set은 별도로 승인할 수 있다. |
| ANALYSIS-014 | 분석 스냅샷 | 분석 완료 시점의 결과를 스냅샷으로 보존한다. |
| ANALYSIS-015 | 분석 결과 불변성 | 승인 단계에서 수정하더라도 원본 분석 결과는 변경하지 않는다. |
| ANALYSIS-016 | 새 분석 버전 | 원본을 다시 분석하면 새로운 분석 버전을 생성한다. |
| ANALYSIS-017 | 버전 간 연결 | 이전 분석 결과, 신규 분석 결과, 사용자 수정 이력을 연결한다. |
| ANALYSIS-018 | 추가 후보 분석 | 기존 분석 및 승인 계획을 유지하면서 새로 발견된 후보만 별도로 분석한다. |
| ANALYSIS-019 | 기존 Set 영향 검사 | 추가 후보가 기존 Set에 영향을 주면 해당 Set만 재검토한다. |
| ANALYSIS-020 | 독립 Set 유지 | 추가 후보와 관계없는 기존 Set의 승인은 유지한다. |
| ANALYSIS-021 | 계획 변경 이력 | 분석 결과가 기존 승인 계획에 영향을 주면 변경 범위와 관계를 기록한다. |

### B.8 APPROVAL (APPROVAL-001 – APPROVAL-027)

| ID | 규칙 | 내용 |
|---|---|---|
| APPROVAL-001 | 승인 계획 생성 | 승인 가능한 분석 결과를 바탕으로 승인 계획을 생성한다. |
| APPROVAL-002 | 계획 버전 | 승인 계획에 독립적인 버전을 부여한다. |
| APPROVAL-003 | 계획 수정 | 승인 계획을 수정하면 새로운 계획 버전을 생성한다. |
| APPROVAL-004 | 이전 계획 보존 | 이전 승인 계획과 변경 이력을 보존한다. |
| APPROVAL-005 | 영향 범위 재승인 | 변경된 계획과 의존 관계에 영향을 받는 Set만 재승인한다. |
| APPROVAL-006 | 영향 없는 승인 유지 | 변경과 관계없는 독립 Set의 승인은 유지한다. |
| APPROVAL-007 | 최신 계획 사용 | 실제 생성은 최신 승인 계획 버전만 사용한다. |
| APPROVAL-008 | 생성 중 계획 변경 | 생성 중 계획이 변경되면 진행 중인 요청을 안전하게 종료하고 영향받는 작업을 보류한다. |
| APPROVAL-009 | Set 단위 승인 | Component Set을 기본 승인 단위로 사용한다. |
| APPROVAL-010 | 의존 항목 포함 | 승인한 Set에 필요한 의존 항목은 승인 범위에 자동 포함한다. |
| APPROVAL-011 | 단일 Component 승인 | Component Set에 속하지 않는 단일 Component는 독립 승인 단위로 취급한다. |
| APPROVAL-012 | 승인 일부 거절 | 사용자가 일부 Set 승인을 거절하면 해당 범위를 제외한다. |
| APPROVAL-013 | 의존성 재계산 | 승인 거절 후 의존 관계를 다시 계산한다. |
| APPROVAL-014 | 독립 Set 유지 | 승인 거절의 영향을 받지 않는 독립 Set은 유지한다. |
| APPROVAL-015 | 간단한 승인 화면 | 기본 승인 화면에는 Component Set 이름과 Variant 목록을 간단히 표시한다. |
| APPROVAL-016 | 상세 정보 분리 | 기술 정보와 위험 항목은 기본 화면에서 과도하게 노출하지 않고 별도 상세 화면에서 확인할 수 있게 한다. |
| APPROVAL-017 | 승인 취소 | 생성 시작 전 승인 취소는 해당 Set을 승인 대기 상태로 되돌린다. |
| APPROVAL-018 | 생성 후 취소 구분 | 생성 시작 후 취소는 기존 생성 취소 및 롤백 규칙을 적용한다. |
| APPROVAL-019 | 승인 이력 | 승인 여부, 결정 시점, 계획 버전 및 사용자 변경 사항을 기록한다. |
| APPROVAL-020 | 승인 만료 없음 | 승인 자체에는 시간에 따른 만료 기간을 두지 않는다. |
| APPROVAL-021 | 상태 기반 유효성 | 원본이나 승인 계획의 상태가 변경되면 승인 유효성을 다시 판단한다. |
| APPROVAL-022 | 생성 직전 검사 | 생성 직전에 승인 계획, 원본, Component Property 충돌, 복제 가능성, 배치 공간, 작업 잠금 및 저장 상태를 대조한다. |
| APPROVAL-023 | 영향 범위 보류 | 검사에서 문제가 발견되면 영향받는 Set만 보류한다. |
| APPROVAL-024 | 종료 후 승인 보존 | 플러그인 종료 후에도 승인 기록을 보존한다. |
| APPROVAL-025 | 재실행 시 유효성 확인 | 플러그인 재실행 시 저장된 승인과 현재 문서 상태를 비교한다. |
| APPROVAL-026 | 기존 승인 재사용 | 변경이 없다면 기존 승인을 재사용한다. |
| APPROVAL-027 | 변경 시 재승인 | 변경이 확인되면 영향받는 Set만 재승인한다. |

### B.9 GEN (GEN-001 – GEN-039)

| ID | 규칙 | 내용 |
|---|---|---|
| GEN-001 | 생성 전 승인 확인 | 최신 승인 계획에 포함된 항목만 생성한다. |
| GEN-002 | 생성 직전 재검증 | 원본, 계획, Property 충돌, 복제 가능성, 배치 공간, 작업 잠금 및 저장 상태를 검사한다. |
| GEN-003 | 원본 Frame 보호 | 원본 후보 Frame을 Component 생성이나 Instance 교체 목적으로 직접 변경하지 않는다. — (2026-12-11 경계: 생성 단계(B.108–B.110)에서는 원본을 바꾸거나 **숨기거나** Instance로 교체하지 않는다. 원본 숨김 + Instance는 B.111 적용에서 생성 승인과 따로 승인받을 때만 — CG-D4 · GEN-025) |
| GEN-004 | 작업용 복제본 생성 | 승인 후 후보 Frame을 복제하고 복제본만 생성 작업에 사용한다. |
| GEN-005 | 복제본 관계 기록 | 원본 ID, 복제본 ID, 작업 ID 및 작업 항목 ID를 기록한다. |
| GEN-006 | 복제 실패 처리 | 복제에 실패하면 해당 후보와 의존 범위만 중단하고 독립 Set은 계속 진행한다. |
| GEN-007 | 원본 변경 감지 | 복제 이후 원본이 변경되면 영향받는 범위를 보류하고 복제본을 자동 수정하지 않는다. |
| GEN-008 | 생성 결과 소유권 | 생성 Component마다 작업 ID와 생성 항목 ID를 기록한다. |
| GEN-009 | 사용 관계 기록 | 부모·자식 관계와 실제 사용 위치를 별도로 기록한다. |
| GEN-010 | 공유 자식 보호 | 여러 부모가 사용하는 자식 Component는 다른 사용 관계가 유지되는 동안 보존한다. |
| GEN-011 | 의존성 기반 순서 | 생성 대상의 의존 관계를 기준으로 위상 정렬한다. |
| GEN-012 | 자식 우선 생성 | 자식 Component를 먼저 생성하고 검증한 뒤 부모 Component를 처리한다. |
| GEN-013 | 독립 Set 병렬 처리 | 서로 영향을 주지 않는 독립 Set은 병렬 실행할 수 있다. |
| GEN-014 | 병렬 실행 안전성 | 동일 노드·위치·공유 자원에 영향을 주거나 API·저장 동시성이 불명확하면 순차 실행한다. |
| GEN-015 | 순환 의존성 | 순환 의존성이 발견되면 해당 의존 범위를 보류한다. |
| GEN-016 | 작업 간 노드 충돌 | 서로 다른 작업이 같은 노드를 대상으로 하면 충돌 범위만 보류한다. |
| GEN-017 | 실행 중 작업 보호 | 이미 실행 중인 작업을 다른 작업이 임의로 수정하거나 재사용하지 않는다. |
| GEN-018 | Component 생성 | 승인된 복제본을 기준으로 Component를 생성한다. |
| GEN-019 | Component Set 구성 | 승인된 그룹화 및 Variant 계획에 따라 Component Set을 구성한다. |
| GEN-020 | Variant 생성(G-1 개정) | 승인된 축 · 값 중 **실제 발견된 조합**만 Variant로 생성한다. (원문: 승인된 축과 값의 조합을 기준으로 Variant를 생성한다.) |
| GEN-021 | 미발견 조합 생성(G-1 개정) | 미발견 조합은 생성하지 않는다. 기존 Variant를 복제해 채우지 않고, 결과에 "빠진 조합"으로만 기록한다. (원문: 가장 가까운 기존 Variant를 복제하고 확인된 속성만 변경한다.) |
| GEN-022 | 이름 충돌 처리 | 기존 Component 이름은 보존하고 새 Component에 고유한 이름을 부여한다. |
| GEN-023 | Set 이름 충돌 | Set 이름만 고유하게 변경하고 Variant 속성명과 값은 보존한다. |
| GEN-024 | 자식 Instance 교체 | 자식 Component 검증 후 작업용 부모 복제본 안에서 해당 자식을 Instance로 교체한다. |
| GEN-025 | 원본 부모 보호 | 원본 부모 Frame의 자식 레이어는 교체하지 않는다. |
| GEN-026 | Override 사전 검사 | 교체 전 보존해야 하는 Override와 대상 속성을 기록한다. |
| GEN-027 | Override 사후 검증 | 교체 후 승인된 Override 보존 여부를 항목별로 검증한다. |
| GEN-028 | 교체 실패 | 교체에 실패하면 해당 부모는 미완료로 유지하고 기존 디자인과 자식 Component를 보호한다. |
| GEN-029 | 소유권 확인 | 부모 생성이 취소되어도 다른 부모가 사용하는 자식 Component는 삭제하지 않는다. |
| GEN-030 | 생성 결과 중복 방지 | 이미 생성된 결과는 작업 ID, 항목 ID 및 Variant 조합을 확인해 중복 생성을 방지한다. |
| GEN-031 | 단계별 저장 | 복제·Component·Variant·교체·검증·배치 각 단계가 끝날 때마다 상태를 저장한다. |
| GEN-032 | 저장 확인 | 저장 성공이 확인되지 않은 단계는 완료로 처리하지 않는다. |
| GEN-033 | 화면 이동 | 화면이나 탭을 이동해도 생성 작업은 계속 진행한다. |
| GEN-034 | 중복 실행 방지 | 동일 작업의 중복 실행을 방지하고 재진입 시 마지막 상태를 표시한다. |
| GEN-035 | 생성 중 취소 | 취소 요청 즉시 다음 생성 항목을 시작하지 않는다. |
| GEN-036 | 진행 중 요청 대기 | 이미 실행 중인 요청은 완료 또는 실패까지 안전하게 기다린다. |
| GEN-037 | 취소 후 결과 선택 | 진행 중 요청의 결과를 확정한 뒤 생성 결과 보존 또는 전체 롤백을 사용자에게 요청한다. |
| GEN-038 | 일부 Variant 생성 | 성공한 Variant는 보존하고 미생성 Variant와 실패 원인을 기록한다. |
| GEN-039 | 생성 재개 | 재개 시 실제 Figma 문서와 저장 기록을 대조해 미완료 항목만 이어서 처리한다. |

### B.10 VERIFY (VERIFY-001 – VERIFY-013)

| ID | 규칙 | 내용 |
|---|---|---|
| VERIFY-001 | Component 검증 | 생성 직후 종류, ID, 이름, Set, Variant, 구조, 순서 및 복제 관계를 검사한다. |
| VERIFY-002 | Variant 조합 검증(G-1 개정) | 승인된 **발견 조합**과 실제 생성 결과를 대조한다(빠진 조합이 생성되지 않았는지도 확인). (원문: 승인된 전체 조합과 실제 생성 결과를 대조한다.) |
| VERIFY-003 | 중복·누락 검사 | 중복, 누락 및 예상하지 못한 Variant를 탐지한다. |
| VERIFY-004 | Property 검증 | Boolean, Text, Instance Swap 등의 실제 제어 동작과 이름·자료형·값·제어 대상을 확인한다. |
| VERIFY-005 | 원본 보호 검증 | 원본 Frame과 기존 Component·Instance가 임의 변경되지 않았는지 확인한다. |
| VERIFY-006 | Override 검증 | 승인된 보존 대상 Override를 개별 항목별로 확인한다. |
| VERIFY-007 | 배치 검증 | 최종 좌표, 간격, 겹침 여부를 검사한다. |
| VERIFY-008 | 콘텐츠 보호 검증 | 숨김·잠금·회전된 콘텐츠 및 기존 레이어가 변경되지 않았는지 확인한다. |
| VERIFY-009 | 제한적 재시도 | 안전성이 확인된 일시적인 API 오류만 제한적으로 재시도한다. |
| VERIFY-010 | 구조적 오류 처리 | 구조·Property·디자인 불일치는 자동 수정하거나 재생성하지 않는다. |
| VERIFY-011 | 검증 실패 기록 | 실패 항목과 원인을 기록하고 영향받는 Set을 미완료로 유지한다. |
| VERIFY-012 | 전체 완료 판정 | 승인 계획의 필수 생성·Variant·Property·Override·배치·기록 검증을 모두 통과해야 완료로 처리한다. |
| VERIFY-013 | 독립 결과 보존 | 일부 Set이 실패해도 독립적으로 완료된 Set의 결과는 보존한다. |

### B.11 LAYOUT (LAYOUT-001 – LAYOUT-029)

| ID | 규칙 | 내용 |
|---|---|---|
| LAYOUT-001 | Components 페이지 재사용 | 기존 Components 페이지가 있으면 재사용하고 기존 콘텐츠를 보존한다. |
| LAYOUT-002 | 페이지 생성 | Components 페이지가 없으면 새로 생성한다. |
| LAYOUT-003 | 페이지 생성 불가(개정) | Components 페이지를 만들 수 없으면(`createPage` 실패) 사용자에게 해결을 요청한다. Figma 페이지(`PageNode`)에는 잠금(`locked`) 속성이 없다(확인됨 — 저장소 typings). (원문: 페이지가 잠겨 있거나 생성할 수 없으면 사용자에게 해결을 요청한다.) |
| LAYOUT-004 | Section 이름 충돌 | 기존 Section을 보존하고 새 Section에 고유 이름을 부여한다. |
| LAYOUT-005 | Section 배치 | Component Set 단위로 그룹화하고 단일 Component도 독립 그룹으로 배치한다. |
| LAYOUT-006 | 기존 Section 보호 | 기존 Section 내부에 새 결과를 임의로 합치지 않는다. |
| LAYOUT-007 | Variant 정렬 | 의미상 순서가 명확하면 해당 순서를 사용하고 불명확하면 원본 발견 순서를 유지한다. |
| LAYOUT-008 | Variant 배치 방향 | 주 정렬은 가로, 보조 정렬은 세로로 배치한다. |
| LAYOUT-009 | Set 사이 간격 | Set 사이에는 Set 내부 Variant 간격보다 넓은 고정 기본 간격을 적용한다. |
| LAYOUT-010 | 기존 콘텐츠 보호 | 기존 콘텐츠의 위치·크기·가시성·잠금 상태를 변경하지 않는다. |
| LAYOUT-011 | 충돌 검사 대상 | 생성 대상 Components 페이지의 모든 기존 콘텐츠를 충돌 검사 대상으로 한다. |
| LAYOUT-012 | 보호 경계 | 숨김·잠금·회전 레이어, Section, Component Set, 일반 Frame 및 개별 레이어의 보호 영역을 포함한다. |
| LAYOUT-013 | Bounding Box | 회전 레이어는 AABB 전체를 보호 영역으로 취급한다. |
| LAYOUT-014 | 숨김·잠금 콘텐츠 | 숨김 또는 잠금 여부와 관계없이 기존 콘텐츠를 보호 영역에 포함한다. |
| LAYOUT-015 | Section 내부 공간 | 기존 Section의 내부 빈 공간도 새 결과 배치에 사용하지 않는다. |
| LAYOUT-016 | 컨테이너 경계 | 기존 Group 및 일반 Frame의 전체 Bounding Box를 보호한다. |
| LAYOUT-017 | 개별 레이어 경계 | 텍스트·도형·이미지·벡터 등 모든 개별 레이어를 보호한다. |
| LAYOUT-018 | 다른 페이지 | 다른 페이지의 콘텐츠는 충돌 검사에서 제외하고 수정하지 않는다. |
| LAYOUT-019 | 빈 페이지 배치 | 빈 Components 페이지에서는 첫 그룹을 (0,0)에서 시작한다. |
| LAYOUT-020 | 기존 콘텐츠가 있는 페이지 | 기존 전체 Bounding Box 오른쪽을 우선하고 안전하지 않으면 아래쪽을 탐색한다. |
| LAYOUT-021 | 추가 공간 탐색 | 오른쪽과 아래쪽이 불가능하면 바깥쪽 빈 영역을 탐색한다. |
| LAYOUT-022 | 탐색 한계 | 탐색 횟수와 좌표 범위에 안전 한계를 두며 공간을 찾지 못하면 생성을 중단한다. |
| LAYOUT-023 | 복수 공간 선택 | 전체 생성 결과를 수용할 수 있는 공간 중 기존 콘텐츠와 가장 가까운 공간을 선택한다. |
| LAYOUT-024 | 동률 처리 | 공간 후보 거리가 같으면 오른쪽을 우선한다. |
| LAYOUT-025 | 생성 그룹 순서 | 분석 결과 후보 목록 순서대로 배치한다. |
| LAYOUT-026 | 생성 결과 점유 | 먼저 생성된 결과도 다음 배치의 점유 영역에 포함한다. |
| LAYOUT-027 | 좌표 계획 저장 | 배치 순서와 좌표를 작업 기록에 저장하고 복구 시 유지한다. |
| LAYOUT-028 | 생성 중 페이지 변경 | 작업 시작 시 전체 좌표를 확정하며 생성 도중 기존 콘텐츠가 변경되어도 좌표를 재계산하지 않는다. |
| LAYOUT-029 | 생성 중 겹침 위험 | 다른 사용자의 콘텐츠가 생성 도중 추가되어 겹칠 수 있는 위험을 명시하고 기존 콘텐츠를 덮어쓰거나 삭제하지 않는다. |

### B.12 ROLLBACK (ROLLBACK-001 – ROLLBACK-013)

| ID | 규칙 | 내용 |
|---|---|---|
| ROLLBACK-001 | 전체 롤백 범위 | 이번 작업에서 생성한 결과만 롤백한다. |
| ROLLBACK-002 | 원본 보호 | 원본 Frame과 기존 Component는 롤백 대상에서 제외한다. |
| ROLLBACK-003 | 공유 결과 보호 | 다른 작업이나 부모가 사용하는 공유 자식 Component는 보존한다. |
| ROLLBACK-004 | 소유권 불명확 | 소유권 또는 사용 관계가 불명확하면 삭제를 보류한다. |
| ROLLBACK-005 | 일부 Set 롤백 | 선택한 Set과 그 Set에만 종속된 결과만 롤백한다. |
| ROLLBACK-006 | 독립 Set 유지 | 부분 롤백에서 영향 없는 독립 Set은 유지한다. |
| ROLLBACK-007 | 삭제 실패 처리 | 삭제 가능한 항목은 모두 처리하고 첫 실패에서 전체 작업을 중단하지 않는다. |
| ROLLBACK-008 | 삭제 실패 안내 | 실패 항목의 이름·위치·원인 및 수동 복구 방법을 안내한다. |
| ROLLBACK-009 | 생성 결과와 기록 분리 | 작업 기록 삭제와 실제 Component 결과 삭제를 별도 처리한다. |
| ROLLBACK-010 | 고아 결과 삭제 승인 | 고아 결과의 실제 삭제는 별도 사용자 승인을 받는다. |
| ROLLBACK-011 | 롤백 기록 | 삭제 성공·실패 및 보존된 결과를 작업 이력에 기록한다. |
| ROLLBACK-012 | Undo와 자체 롤백 | 가능한 경우 Undo 그룹화를 검증하고, 불가능한 경우 자체 롤백을 사용한다. |
| ROLLBACK-013 | 중복 실행 방지 | Undo와 자체 롤백이 중복으로 실행되지 않도록 관리한다. |

### B.13 RECOVERY (RECOVERY-001 – RECOVERY-019)

| ID | 규칙 | 내용 |
|---|---|---|
| RECOVERY-001 | 작업 상태 저장 | 작업 ID별 진행 상태를 저장한다. |
| RECOVERY-002 | 항목별 저장 | 각 생성 항목의 진행 상태와 결과를 별도로 저장한다. |
| RECOVERY-003 | 마지막 안전 단계 | 플러그인 종료 후 마지막으로 안전하게 저장된 단계부터 복구한다. |
| RECOVERY-004 | 실제 문서 대조 | 저장 기록과 실제 Figma 문서의 노드 ID 및 상태를 비교한다. |
| RECOVERY-005 | 중복 생성 방지 | 이미 완료된 항목은 중복 생성하지 않는다. |
| RECOVERY-006 | 진행 중 요청 확인 | 종료 당시 진행 중이던 요청의 실제 완료 여부를 확인한다. |
| RECOVERY-007 | 불명확한 요청 | 완료 여부를 확인할 수 없으면 재실행하지 않고 보류한다. |
| RECOVERY-008 | 기록 손상 | 작업 기록이 손상되거나 일부 누락되면 확인 가능한 범위만 복구한다. |
| RECOVERY-009 | 누락 정보 추정 금지 | 확인할 수 없는 기록을 임의로 추정하거나 생성하지 않는다. |
| RECOVERY-010 | 변경된 결과 | 저장 기록과 다른 생성 결과만 복구 보류하고 사용자 확인을 요청한다. |
| RECOVERY-011 | 사용자 수정 보호 | 사용자가 수정한 결과를 자동으로 덮어쓰거나 삭제하지 않는다. |
| RECOVERY-012 | 여러 작업 복구 | 미완료 작업이 여러 개면 작업별 복구 목록을 보여주고 한 번에 하나씩 선택받는다. |
| RECOVERY-013 | 고아 작업 전환 | 미완료 작업이 90일 경과하면 고아 작업으로 전환한다. |
| RECOVERY-014 | 고아 작업 보존(Q3 A 보충) | 고아 작업 기록은 무기한 보존하고 자동 삭제하지 않는다. 로컬 저장 공간(clientStorage)이 한도에 가까워지면 사용자에게 정리를 요청한다. 저장에 실패하면 그 작업은 완료로 처리하지 않고 복구 보류한다. |
| RECOVERY-015 | 완료 기록 보관 | 정상 완료 기록은 완료 시점부터 30일 보관한 뒤 자동 삭제할 수 있다. |
| RECOVERY-016 | 기록 삭제와 결과 보존 | 완료 또는 고아 작업 기록을 삭제해도 실제 Component는 자동 삭제하지 않는다. |
| RECOVERY-017 | 고아 결과 표시 | 작업 기록 없이 생성 결과만 남아 있으면 고아 결과로 표시한다. |
| RECOVERY-018 | 고아 결과 자동 처리 금지 | 고아 결과를 자동 삭제하거나 재사용하지 않는다. |
| RECOVERY-019 | 복구 선택 기록 | 사용자가 선택한 복구·보존·정리 결과와 변경 내역을 기록한다. |

### B.14 TECH (TECH-001 – TECH-020)

| ID | 규칙 | 내용 |
|---|---|---|
| TECH-001 | 공식 문서 검증 | Figma 공식 API 문서를 기준으로 지원 범위를 확인한다. |
| TECH-002 | 실제 실행 검증 | 실제 Figma 문서에서 기능별 실행 테스트를 병행한다. |
| TECH-003 | Component 생성 | Component 생성 API의 동작과 제약을 검증한다. |
| TECH-004 | Component Set 생성 | Set 구성과 Variant 추가 과정을 단계별로 검증한다. |
| TECH-005 | Variant 속성 | Variant 속성 지정 및 조합 생성 가능 범위를 검증한다. |
| TECH-006 | Override | 중첩 Instance의 텍스트·Fill·Stroke·크기·위치·가시성·Instance 연결 등을 유형별로 검증한다. |
| TECH-007 | Property | Boolean·Text·Instance Swap·Variant Property의 생성·변경·적용 가능 범위를 검증한다. |
| TECH-008 | Undo | 실제 ⌘Z 한 번으로 작업을 되돌릴 수 있는지 검증한다. |
| TECH-009 | 자체 롤백 | Undo가 지원되지 않거나 충분하지 않은 작업의 자체 롤백을 검증한다. |
| TECH-010 | 저장 안정성 | clientStorage의 저장 한계와 대량 데이터·중간 저장·비정상 종료 복구를 검증한다. |
| TECH-011 | 노드 추적 | pluginData 및 노드 ID 조회를 통한 작업 복구 가능성을 검증한다. |
| TECH-012 | 잠금과 동시성 | 동일 작업 중복 실행, 동일 노드 충돌, 동시 편집 및 잠금 복구를 검증한다. |
| TECH-013 | 좌표 계산 | 회전·숨김·잠금·Section·Bounding Box 계산의 실제 동작을 검증한다. |
| TECH-014 | 기술 상태 분류 | 기능별로 지원·제한적 지원·미지원·확인 불가를 구분한다. |
| TECH-015 | 미지원 기능 처리 | 미지원 기능은 사용자에게 알리고 해당 기능을 제외한다. |
| TECH-016 | 제한적 지원 | 확인된 지원 범위 내에서만 기능을 실행한다. |
| TECH-017 | 확인 불가 | 확인할 수 없는 기능은 추측하지 않고 보류한다. |
| TECH-018 | 대체 동작 승인 | 대체 동작이 디자인을 변경한다면 사용자 승인을 받는다. |
| TECH-019 | 독립 기능 유지 | 한 기능의 기술 검증 실패가 독립적인 다른 기능까지 불필요하게 중단시키지 않도록 한다. |
| TECH-020 | 검증 결과 기록 | 기술 검증 결과와 실제 구현 가능 범위를 문서에 기록한다. |

## 부록 C. STATE — 상태 · 전이 (2026-12-11 Q3 A · 감사 결정 — 취소 완료 · 롤백 완료 · 롤백 부분 완료 포함)

| ID | 규칙 | 내용 |
|---|---|---|
| STATE-001 | 상태 소유 | 분석 후보 · 승인 단위 · 생성 작업 · 생성 항목 · 적용 대상은 각자 상태를 가진다. 한 대상은 한 때에 한 상태다. |
| STATE-002 | 후보 상태 | 분석 후보는 `done` · `excluded` · `held` 중 하나다(ANALYSIS-001). |
| STATE-003 | 분석 상태 | 분석 실행은 `분석 중` → `분석 완료` · `거절`(상한 초과 · FRAME 아님 · 없음) · `실패`(읽기 오류). 상한 초과는 부분 완료가 아니라 거절이다. |
| STATE-004 | 승인 단위 상태 | `승인 대기` → `승인` · `거절` · `보류`(의존 미해결 · 검사 실패). 계획이 바뀌면 영향받는 단위만 `승인 대기`로 돌아간다(APPROVAL-005 · 027). |
| STATE-005 | 생성 작업 상태 | `대기` → `진행 중` → `완료` · `부분 완료` · `실패`. 진행 중 취소 요청은 `취소 중` → `취소 완료`(결과 보존을 고름) 또는 `롤백 중`(GEN-037). |
| STATE-006 | 롤백 상태 | `롤백 중` → `롤백 완료`(이번 작업 결과를 모두 지움) · `롤백 부분 완료`(지우지 못한 항목이 남음 — ROLLBACK-007 · 008). |
| STATE-007 | 복구 상태 | 끝나지 않은 작업은 다시 열 때 `복구 필요`. 90일이 지나면 `고아 작업`(RECOVERY-013). 기록 없이 결과만 있으면 `고아 결과`(RECOVERY-017). |
| STATE-008 | 저장 확인 | 다음 상태로 넘어가는 것은 저장 성공을 확인한 뒤다. 저장 실패면 다음 상태로 넘기지 않고 `복구 필요`로 둔다(GEN-032 · RECOVERY-014). |
| STATE-009 | 독립성 | 한 단위 · 항목의 실패 · 보류는 독립 단위의 상태를 바꾸지 않는다(VERIFY-013 · APPROVAL-014). |
| STATE-010 | 적용 상태 | 적용 대상은 CG-R2 · R3의 `started` → `placed` → `linked` → `hidden` → 완료, 실패 시 `복구 필요`(§8.3 · §8.4). 생성 작업 상태와 따로 센다. |

| 대상 | 전이 |
|---|---|
| 분석 실행 | 분석 중 → 분석 완료 / 거절 / 실패 |
| 후보 | (분석) → done / excluded / held |
| 승인 단위 | 승인 대기 ⇄ 승인 / 거절 / 보류 |
| 생성 작업 | 대기 → 진행 중 → 완료 / 부분 완료 / 실패 · 진행 중 → 취소 중 → 취소 완료 / 롤백 중 → 롤백 완료 / 롤백 부분 완료 · (종료) → 복구 필요 → (90일) 고아 작업 |
| 적용 대상 | started → placed → linked → hidden → 완료 · 어디서든 실패 → 복구 필요 |

## 부록 D. 기술 판정 · 실기 테스트 (2026-12-11 3차 기술 검토 — 판정: 지원 · 제한적 · 미지원 · 확인 불가)

| 기능 | 판정 | 주요 제약 |
|---|---|---|
| Component 생성 | 지원 | 생성 대상 노드 유형 · 부모 관계 제한(L8) |
| Component Set 생성 | 지원 | 빈 Set 불가(L1) |
| Variant 조합 | 지원 | Component만 · 같은 페이지 |
| 기본 Variant 지정 | 제한적 | 왼쪽 위 Variant가 기본 |
| Boolean · Text · Instance Swap Property | 지원 | 하위 레이어 연결(L3) · 글꼴 로드 · 호환성 |
| 작업용 복제 | 지원 | 복제 뒤 노드 id 다시 확인 |
| 작업 상태 저장(clientStorage) | 제한적 | 로컬 · 5MB(L14) |
| 노드 표시(pluginData) | 제한적 | 항목당 100 kB(L14) |
| 노드 id 복구 | 지원 | 지워진 노드는 찾을 수 없음 |
| Undo 묶기 | 제한적 | 작업 전체의 단일 Undo 보장 없음 |
| 자체 롤백 | 제한적 | 소유권 · 삭제 가능 여부 확인 필요 |
| 숨김 · 잠금 검사 | 지원 | 조상까지 검사(L13) |
| 회전 · 경계 상자 | 제한적 | AABB 기반 보호 영역 |
| 문서 변경 감지 | 제한적 | 비동기 · 일괄 전달 · 예외 있음 |
| 중첩 Override 보존 | 확인 불가 | 속성 유형별 실기 필요 |
| 동시 편집 충돌 방지 | 확인 불가 | 원자적 잠금 없음 |
| 비정상 종료 복구 | 제한적 | 마지막 저장 기록과 실제 문서 대조 |

| 테스트 | 내용 | 통과 조건 |
|---|---|---|
| FT-001 | 중첩 Frame을 Component로 전환 | 원본과 복제본 구조 보존 |
| FT-002 | 부모 · 자식 Component 생성 | 자식 Instance 교체와 관계 보존 |
| FT-003 | 여러 Component의 Set 구성 | 페이지 · 부모 관계 오류 없음 |
| FT-004 | Variant 조합(G-1로 개정 — 찾은 조합만) | 찾은 조합이 누락 · 중복 없이 생성되고 빠진 조합은 생성되지 않음 |
| FT-005 | 기본 Variant 배치 | 고른 Variant가 왼쪽 위 |
| FT-006 | Boolean Property | 실제 가시성 제어 |
| FT-007 | Text Property | 글자 변경과 스타일 보존 |
| FT-008 | Instance Swap | 호환 Component로 교체 |
| FT-009 | 중첩 Override | 교체 전후 승인된 Override 보존 |
| FT-010 | 대량 작업 저장 | 5MB 안 저장 · 실패 처리 · 한도 근접 안내 |
| FT-011 | 종료 후 재실행 | 중복 없이 마지막 안전 단계부터 복구 |
| FT-012 | ⌘Z | Undo 범위와 실제 결과 |
| FT-013 | 롤백 중 삭제 실패 | 나머지 삭제 가능한 결과 처리 |
| FT-014 | 공동 편집 중 변경 | REMOTE 변경 감지 · 실제 상태 재검증 |
| FT-015 | 회전 · 숨김 · 잠금 콘텐츠 | 기존 콘텐츠 보호 · 겹침 검사 |
| FT-016 | 배치 도중 충돌 | 충돌 항목 보류 · 독립 항목 유지 |

- 위 FT는 계획이다. 실기로 통과하기 전에는 "검증 완료"로 쓰지 않는다(§11).

## 부록 E. 미결정 (2026-12-11)

- 근거 2개 이상인데 축을 제안할 수 없는 묶음("보류(축 없음)" — §3.1 ⓒ)을 사용자가 축을 직접 정해 Set으로 받을 수 있게 할지 — B.107.
- 분석 시간의 최종 수치 · 화면 단위 선택의 수치는 적지 않는다(2,000 상한과 함께 실기로 조정 — CG6-D6).
- 묶음 근거(§3.1 ⓒ)의 세부 판정 기준(이름 패턴의 단계 비교 · 속성 차이의 일관성) — 실기 파일로 조정.
- clientStorage "한도 근접"의 수치(RECOVERY-014).
- 기존 Component 안의 FRAME 후보(§3.1 ⓐ 보류)를 L8 실기 뒤 풀지.
- 바깥 · 안쪽 후보 중 어느 후보 기준으로 속성을 만들지(§3.1 ⓕ — B.110).
