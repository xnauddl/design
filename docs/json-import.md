# JSON 가져오기 — 코드의 변수 JSON을 Figma 변수로 (B.128, 2026-12-18)

> 대상: 변수 탭 머리 줄의 새 단추 [가져오기](`#btnHeadImport`)와 그 팝업, 변수 탭 빈 상태 아래 줄의 같은 입구. 화면 규칙은 `docs/ia-v4.md`(카드 · 띠 §2.8 · 영어 화면 글 §2.4 EN-P1–EN-P12 · 내보내기 §2.12 · §2.13 · 빈 상태 §2.14 · 변수 탭 §4.6 · 새 변수 §4.9 · 유료 §6 · 다시 읽기 §7)와 `docs/unused-vars.md`(팝업 모양)를 따른다.
> 왜: 코드(디자인 토큰 JSON)에 있는 값을 Figma 변수로 옮기는 길이 없다. 2026-12-18 가격 조사 "우리에 없는 것" 2번째. 처음엔 Pro "옮기기 묶음"으로 잡았으나 2026-12-18 사용자 결정으로 **들여오기는 무료**(JI-D1), 가져온 뒤 값 바꾸기 · 가져온 Semantic 자동 연결은 Pro(JI-D10).
> 순서: 이 명세 → 코드 대조 검토 중대 0(본문 §0–§9) → 정밀 시안 → 구현(CLAUDE.md). 부록 체크는 ia-v4 부록 B.128.
> 대략 시안: `/mnt/project-files/b128/rough/b128-rough.png` — 2026-12-18 사용자 「모두 추천」(Q1–Q7 A). 시안의 "Import tokens" · "Found 142 tokens" · "Added · Replaced"는 영어 금지어(EN-P2 token) · 용어표(EN-P1 create · update)에 걸려 §8 글로 바꾼다.

## 0. 결정 요약

**전제(확인한 사실, 2026-12-18):** Figma가 2025-11부터 DTCG JSON 가져오기를 자체 기능으로 준다(help.figma.com "Modes for variables" — 컬렉션에 파일을 끌어 넣으면 파일마다 모드 하나, 모드 오른쪽 클릭 "Import mode"는 이름 · 종류가 같은 변수를 바로 덮어씀, 미리보기 · 텍스트 스타일 없음, 같은 이름으로 모이는 둘은 첫 것만). 그래서 이 기능은 **겹침 미리보기 · 세트 여러 개가 든 파일 하나 · Global/Semantic 자동 배치 · 별칭 · 모드 한 번에**로 다르게 한다(텍스트 스타일은 만들지 않는다 — JI-D8).

| ID | 결정(2026-12-18 사용자 「모두 추천」) |
|---|---|
| **JI-D1** 무료 · Pro (2026-12-18 사용자 결정 카드 「무료도 전부 가져오기」 — Q1 A를 바꿈 · **JI-D10으로 좁힘**) | **들여오기는 무료** — 읽기 · 미리보기 · Global · Semantic 변수 만들기 · 모드 만들기 모두(있는 값 바꾸기 · 가져온 Semantic 자동 연결은 JI-D10 Pro). 가져온 **변수 · 모드는 끝나자마자 변수 탭 목록에 나오고** 바로 쓴다(§6.2 다시 읽기). F1 · §6의 "Semantic · 모드 만들기는 유료"에 대한 **예외**(브랜드 팔레트 무료 예외와 같은 꼴 — 파일에서 옮겨 오는 일이므로). 처음 Q1 A(새 Semantic · 새 모드 Pro)는 사용자 "가져왔으면 사용은 할 수 있어야지"로 뒤집힘 |
| **JI-D10** 가져온 다음 단계는 Pro (2026-12-18 사용자 project chat 「그래 A」 + 결정 카드 「위 + 가져온 Semantic 연결도 Pro」 — JI-D1을 좁힘) | **원칙:** 이미 정한 것을 옮겨 오는 일(새로 들여오기 — New 줄 전부, Semantic · 모드 포함)은 무료, 가져온 뒤 **반복해서 맞추거나 플러그인이 대신 해 주는 다음 단계**는 Pro. ① **다시 가져와 있는 값 바꾸기(Different 줄)** = Pro — 무료는 그 줄 스위치가 🔒로 잠김(§5). ② **가져온 Semantic을 선택 탭 자동 연결 후보로 쓰기** = Pro — 가져오기가 새로 만든 플러그인 Semantic 변수(`dsl.imported`)는 무료 찾기 · 연결 후보에서 빠진다(§5). ③ 가져온 Semantic으로 다크 만들기 = 이미 Pro(바뀜 없음). B.127 스타일 → 변수는 다시 맞추기 흐름이 없어 ST-D6 전부 무료 그대로(같은 원칙 — 그 스레드 확인 2026-12-18) |
| **JI-D8** 변수만 가져온다 (2026-12-18 사용자 "JSON을 가져오는데 텍스트 스타일은 없는 거 아니야? 텍스트에 사용한 변수를 가져오는 거지") | 텍스트 스타일은 만들지 않는다. 글자에 쓰는 값은 **변수로** 받는다 — 글꼴(`fontFamily` → 글) · 글자 크기(`fontSize` · dimension → 숫자) · 굵기(`fontWeight` → 숫자) · 줄 높이 · 자간(px → 숫자). 묶음 토큰 `$type: typography`는 JI-D9 |
| **JI-D9** 묶음 글자 토큰은 칸을 변수로 나눈다 (2026-12-18 사용자 결정 카드 「값을 변수로 나눠 가져오기」) | `typography` 묶음(우리 내보내기 `typography` 세트 · Tokens Studio)의 칸마다: 별칭(`{font.size.lg}`)이면 그 대상 변수가 따로 들어오므로 칸은 할 일 없음, **값**(`32px` · `Inter`)이면 같은 값의 Global 글자 변수로 받는다 — 이미 같은 값 변수가 있으면 그것을 쓰고(새로 안 만듦), 없으면 우리 이름 규칙(`font-size/32` 등)으로 새로 만든다(§3.8). 묶음 이름(`heading/h1`) 자체는 아무것도 만들지 않는다 |
| **JI-D2** 받는 형식 (Q2 A) | DTCG(`$value` · `$type`)와 옛 형식(`value` · `type` — Tokens Studio · Style Dictionary) 둘 다, 한 파일에 세트 여러 개(우리 내보내기 WJ-D1 · Tokens Studio)와 세트 없는 나무 하나 모두. Figma 자체 내보내기(`$extensions.com.figma`)도 받는다(§3) |
| **JI-D3** 어느 컬렉션 (Q3 A · 2026-12-18 사용자 결정 카드 「모양 규칙 + 흔한 다른 이름 표」로 넓힘) | 세트 이름을 먼저 본다 — `global` · `semantic`과 **흔한 다른 이름 표**(§3.4 — `primitive` · `core` · `base` … → Global, `alias` · `theme` · `brand` … → Semantic). 표에 없는 이름이면 값이면 Global · 별칭이면 Semantic(§3.4). 넣는 곳은 늘 **플러그인 컬렉션**(`ensureOwnedCollection` — ia-v4 §2.13 "플러그인 컬렉션에만") |
| **JI-D4** 이름 겹침 (Q4 A) | 넣을 컬렉션에 같은 이름이 있고 값이 다르면 그 줄은 **꺼진 채**(켜야 덮어씀) · 켠 채 [가져오기]를 누르면 확인 한 번. 종류가 다르면 못 받음 |
| **JI-D5** 모드 (Q5 A) | 한 파일 안 `{global|semantic}-{모드 키}` 세트 → 그 계층 컬렉션의 모드. 또 Tokens Studio 꼴로 이름 조각에 `light` · `dark`가 든 세트(`theme/light` · `dark`)는 기본 세트 · Dark 모드 세트로 읽는다(§3.4 세트 역할 · §3.7 — 그러지 않으면 같은 이름이라 뒤 세트가 덮어 light 값이 빠짐). 파일 여러 개는 받지 않는다 |
| **JI-D6** 입구 (Q6 A) | 변수 탭 머리 줄 [⤓] 바로 뒤 새 아이콘 단추 + 변수 탭 빈 상태 아래 줄 단추(B.119 EX-D4의 "빈 상태엔 내보내기 입구 없음"은 그대로 — 가져오기만 더함) |
| **JI-D7** 넣는 법 · 한도 (Q7 A) | 파일 고르기와 붙여넣기 둘 다(네트워크 없음) · 글 2 MB · 항목 5,000개 |

## 1. 입구

- **머리 줄 단추 `#btnHeadImport`:** 변수 탭 머리 줄에서 [코드로 내보내기](`#btnHeadExport`) 바로 뒤 · [안 쓰는 변수 찾기](`#btnVarUnused`) 앞. 모양은 이웃 단추와 같다(`icon-btn ds-btn ds-icbtn ds-btn--ghost ds-btn--sm`). 아이콘 Lucide **`download`**(2026-12-22 사용자 결정 — 처음엔 `upload`였으나 가져오기 = 받아 들임 ⤓ · 내보내기 = 내보냄 ⤒으로 서로 바꿈. `upload`의 짝 — 세트 `src/ui/icons.json`은 손으로 고치지 않고 `scripts/gen-icons.mjs`로 다시 만들며, `docs/design-system.md` §6.6의 세트 · 개수 · 고지 목록도 함께 고친다 — B.119 EX-D2 선례). 툴팁 · 접근성 이름 `import.title` "Import from JSON".
- **빈 상태 단추 `#btnVarEmptyImport`:** 빈 상태 아래 줄 `#varEmptyFoot`(VE-D3) 안 [＋ 변수 만들기](`#btnVarEmptyCreate`) 바로 뒤에 같은 모양(`ds-btn ds-btn--ghost` · 아이콘 `download`(2026-12-22 — 머리 줄과 같음) · 글 `import.emptyBtn` "Import JSON"). 줄 높이 · 폭 · 큰 창 규칙은 VE-D3 그대로. 키보드 순서: [선택에서 변수 만들기] → [＋ 변수 만들기] → [Import JSON](VE-D4에 하나 더함).
- **잠금:** 두 단추 모두 다른 쓰기 작업 중이면 잠근다 — [안 쓰는 변수 찾기]와 같은 길(`writeLockReason` · `WAIT_LINK_IDS` · `setWait`, 툴팁 "Import from JSON · {이유}", 누르면 그 이유를 warning Toast). 요금제로는 잠그지 않는다(무료도 들어감 — JI-D1).
- **닫은 뒤 포커스:** 가져오기 없이 닫으면 연 단추. **가져오기 뒤에는** 팝업을 닫는 순간 아직 변수를 다시 읽기 전이므로(빈 상태 → 목록 바뀜이 뒤에 옴) 포커스를 바로 정하지 않고 새 표시 `importFocusPending`을 둔다. **세우는 때는 하나뿐** — 쓴 것이 1개 이상인 `IMPORT_RESULT`로 팝업을 닫을 때(다시 읽기가 따라오는 경우). 쓴 것 0(`doneNone` · 취소로 0) · ⑤로 남음 · 오류에서는 세우지 않고 지금 규칙(연 단추)대로이며, 팝업을 다시 열거나 `onImportError`(`ERROR{op:'IMPORT_APPLY'}`)가 오면 표시를 지운다. 또 표시가 선 뒤 받는 첫 `VAR_TABLE`에서는 그리든 안 그리든(`vmOpen` 거짓 · `cellEd` 미룸 · 표가 같아 일찍 끝남) 표시를 지운다 — 옮기기는 그 응답으로 그렸을 때만. 표시가 선 뒤 **다시 읽기 응답(새 변수 표)으로 그리는** `renderVarScreen`에서(그 전에 다른 까닭으로 불린 그리기는 보지 않음) 화면이 목록이면 `#btnHeadImport`, 빈 상태면 `#btnVarEmptyImport`로 옮기고 표시를 지운다(지금 `renderVarScreen`에는 목록 → 빈 상태 `lostToEmpty`만 있고 반대 방향 규칙이 없어 새로 둔다). 옮기는 조건은 숨기기 **전에** 잰다 — 포커스가 `body`이거나, 숨는 `#varEmpty` 안이거나, 연 단추에 있을 때만(`closeModal`이 연 단추로 포커스를 돌려주므로 빈 상태에서 열었으면 `#btnVarEmptyImport`에 있다). 그 밖(사용자가 다른 곳으로 옮김)이면 옮기지 않는다.

## 2. 팝업 — 상태와 흐름

팝업은 `openModal`(안 쓰는 변수 찾기와 같은 틀 — 제목 · 본문 · 아래 고정 줄, 닫기 ✕, Esc · 바깥 누름 = 닫기)이다. 제목 `import.title` "Import from JSON".

| 상태 | 본문 | 아래 고정 줄 |
|---|---|---|
| ① 넣기 | [파일 고르기](`import.chooseFile` "Choose file…") + 붙여넣기 칸(`textarea`, 자리표시자 `import.pastePh` "Paste JSON here") + 회색 안내 `import.formats` "W3C Design Tokens JSON · Tokens Studio · Figma export" | [Cancel] [Read](주 — 칸이 비면 잠금, 사유 `import.needInput` "Choose a file or paste JSON") |
| ② 읽는 중 | 진행 띠(§2.8) `import.reading` "Reading JSON…" | [Cancel] |
| ③ 미리보기 | 요약 줄 · (무료만, 조건 §5) 회색 안내 줄 `import.proNote` · 맨 위 한 줄 켜기 링크(§4) · 묶음 목록(§4) | [Back] [Import {k}](주 — k = 켠 줄 수, 0이면 잠금 사유 `import.noneOn` "Turn on at least one item" — 받을 줄이 Can't import뿐이어도 ③으로 보여 사유를 읽게 한다) |
| ③′ 모두 같음 | `import.nothing` "Nothing to import — it all matches"(New · Different · Can't import가 모두 0이고 Same이 1개 이상일 때만) | [Back] [Close] |
| ③c 바꿀지 확인 | ③ 목록 위에 주의 띠(§2.8 주황) `import.confirmTitle` "Update {d} {d#value|values}?" + 둘째 줄 `import.confirmBody` "Layers using them will change", 목록 · 스위치 잠금(`aria-disabled`) | [Cancel] [Update](주) |
| ④ 가져오는 중 | 진행 띠 `import.applying` "Importing… {done} / {total}", 목록 잠금(`aria-disabled`) | [Cancel] |
| ⑤ 오류 | 오류 띠(§2.8 빨강) — 읽기 오류(§3.6) 또는 가져오기 오류(`explainError` 한 줄) | [Back] |

- **파일 고르기:** 숨긴 `<input type="file" accept=".json,application/json">` — 고르면 `FileReader.readAsText`로 칸에 채우고 곧바로 [Read]와 같은 일을 한다(②). 붙여넣기는 [Read]를 눌러야 읽는다.
- **읽기는 UI에서(순수 함수 — §7):** 글을 JSON으로 풀고 항목 목록을 만든다. 그다음 목록을 플러그인에 보내 지금 변수와 견준 줄(§4)을 받는다 — ②는 이 왕복 동안이다.
- **[Back]:** ③ · ③′ · ⑤ → ①(칸의 글은 그대로 둔다).
- **[Import {k}]:** Different 줄이 하나라도 켜져 있으면 같은 팝업 안에서 ③c로 간다(§6.1 — 따로 확인 팝업을 띄우지 않는다: `openModal`은 팝업 하나만 두고 새로 열면 앞 팝업을 닫으므로 · 안 쓰는 변수 찾기도 같은 이유로 팝업 안에서 확인한다). 없으면 바로 ④.
- **닫힘:** ① · ③ · ③′ · ⑤는 그냥 닫는다(아무것도 쓰지 않음). ③c는 ✕ · 바깥 누름이면 닫고, **Esc만** ③으로 돌아간다(`openModal`의 `beforeClose`로 Esc를 가로챔 — §6.1). ②에서 닫으면 결과를 버린다. **④에서 닫힘(✕ · Esc · 바깥 · [Cancel] · 최소화) = 취소 요청** — 이미 만든 것은 남기고 남은 줄은 하지 않는다(결과 줄에 "{c} canceled" — §6.3). 취소가 닿기 전에 끝나면 끝난 결과 그대로.

```
┌ Import from JSON ────────────────────────────────── ✕ ┐
│ Found 140 items · 4 sets                               │  요약 줄(회색)
│ Only items turned on are imported      Turn all on · off │  맨 위 한 줄
│ ▾ New 96                                               │  묶음 머리(위 1px 선)
│ [●] ● color/primary/500        #3B82F6        Global   │
│ [●]   space/4                  16             Global   │
│ [●]   font-size/32   32 · from “heading/h1”   Global   │
│ [●]   bg/default               → color/gray/50  Semantic │
│ [●]   bg/default · Dark        → color/gray/900 Dark     │
│ ▾ Different 12                                         │
│ [ ] ● color/gray/900           #111111 → #0F0F0F Global │
│ ▸ Same 30                                              │  처음 접힘
│ ▾ Can't import 2                                       │
│       radius/sm   Type differs — number in file, color now│
│       shadow/md   Not supported: shadow                │
├─────────────────────────────────────────────────────── ┤
│                                  [Back] [Import 96]    │
└────────────────────────────────────────────────────────┘
```

## 3. 읽기 규칙(순수 — `src/lib/importers.ts`)

### 3.1 형식 판별
1. JSON으로 풀지 못하면 ⑤ `import.errJson` "Couldn't read JSON — {detail}"(`detail` = 브라우저 오류 글, 툴팁 아님 — 줄 끝에 이어 붙임).
2. 잎 = 객체 안에 `$value`가 있는 것(DTCG). 문서 어디에도 `$value`가 없으면 `value`가 있고 그 형제에 `type`이 있거나 값이 글 · 숫자 · 참거짓인 객체를 잎으로 본다(옛 형식). 한 문서에 둘이 섞이면 DTCG만 잎으로 본다.
3. `$`로 시작하는 키(`$metadata` · `$themes` · `$extensions` · `$description` · `$type` 등)는 이름 조각이 아니다. 그룹의 `$type`은 아래 잎들의 기본 종류(DTCG 상속).

### 3.2 세트
- 맨 위에 `$metadata.tokenSetOrder`(배열)가 있으면 **그 이름들이 세트**이고 그 순서로 읽는다(우리 내보내기 WJ-D1 · Tokens Studio). 목록에 없는 맨 위 키는 세트가 아니고 읽지 않는다(요약 줄에 안 셈). `$themes`는 읽지 않는다.
- 없으면 맨 위 키가 모두 **세트 이름 꼴**(`global` · `semantic` · `typography` · `global-…` · `semantic-…`)일 때만 그것들을 세트로 본다. 아니면 문서 전체가 이름 없는 세트 하나다. §3.4 다른 이름 표의 낱말과 `light` · `dark`는 여기서 세트 이름 꼴로 보지 않는다(`{"palette":{…}}` 같은 세트 없는 나무의 그룹 이름을 지우지 않게 — 그런 이름은 `tokenSetOrder`가 있을 때만 세트).
- 세트 이름은 대소문자를 가리지 않고 본다(`Global` = `global`).
- **같은 이름이 두 기본 세트에 있거나, 같은 (계층 · 모드 키 · 이름)이 두 모드 세트에 있으면** 세트 순서 뒤쪽이 이긴다(Tokens Studio 규칙 — 기본 세트 · 모드 세트는 §3.4 세트 역할로 정한다). 진 쪽은 목록에 나오지 않는다(요약 줄 꼬리 `import.sumOverridden` " · {n} overridden by later sets" — n에 둘 다 센다).

### 3.3 이름
- 경로 조각을 `/`로 잇는다(`color.primary.500` 나무 → `color/primary/500`). 세트 이름은 이름에 넣지 않는다.
- 이름 조각이 빈 글이거나 Figma가 받지 않는 글자(`.` · `{` · `}` — 조각 안에 남을 때)를 담으면 Can't import `import.rsName` "Name isn't valid in Figma".

### 3.4 계층(넣을 컬렉션 — JI-D3)
0. 종류가 `typography`인 잎(`$type` · 옛 `type` · 그룹 `$type` 상속 모두 — 묶음 글자 토큰)은 어느 세트든 그 자체로는 줄이 되지 않고 §3.8로 칸을 나눈다(JI-D9). 아래 1 · 2는 그 밖 잎만 본다.
**세트 역할**(계층 · 기본/모드)은 세트 이름을 소문자로 바꾸고 `/`로 나눈 조각으로 정한다. 아래 순서로 먼저 맞는 것을 쓴다.

1. 이름 전체가 `global-{키}` · `semantic-{키}`(우리 내보내기 WJ-D1) → 그 계층의 {키} **모드 세트**(§3.7). **(B.156 ia-v4 §2.26로 바뀜 — JS-D1 · JS-D2.)**
2. **계층:** 첫 조각이 `global` 또는 아래 표의 Global 낱말 → Global. 첫 조각이 `semantic` 또는 표의 Semantic 낱말 → Semantic. 그 밖이면서 어느 조각이 `light` 또는 `dark`이면 → Semantic(Tokens Studio 테마 꼴). 이렇게 정한 계층은 별칭 잎 · 값 잎 모두에 쓴다(Global 변수가 다른 변수를 가리키는 꼴도 됨 · light/dark 세트의 날 값(#hex)도 Semantic).
3. **기본/모드:** 2로 계층이 정해진 세트에서 어느 조각이 `dark`이면 그 계층의 `dark` 모드 세트(`global-dark` · `semantic-dark`와 같음 — `core/dark` → Global Dark), 그 밖(`light` 포함)은 그 계층의 기본 세트(§3.7). **(B.156 ia-v4 §2.26로 바뀜 — JS-D1 · JS-D2.)**
4. 그 밖(이름 없는 세트 · `typography` 세트 안 다른 잎(Tokens Studio `fontSizes` 등) · 표에 없는 이름): 기본 세트이고, 계층은 잎마다 — 값이 별칭이면 Semantic, 값이면 Global.

**다른 이름 표(JI-D3)** — 첫 조각이 이 낱말과 똑같을 때:

| 넣는 곳 | 낱말 |
|---|---|
| Global | `primitive` · `primitives` · `core` · `base` · `foundation` · `foundations` · `ref` · `reference` · `palette` |
| Semantic | `alias` · `aliases` · `sys` · `system` · `theme` · `themes` · `brand` · `component` · `components` |

예: `core/colors` → Global 기본 · `theme/light` → Semantic 기본 · `theme/dark` → Semantic Dark · `light` · `dark` → Semantic 기본 · Dark · `dark/colors` → Semantic Dark · `global/colors` → Global 기본 · `semantic-dark` → Semantic Dark(1) · `typography` → 4.

- 계층이 어긋나도 Figma는 변수를 다른 컬렉션으로 옮기지 못한다 — 바로잡으려면 지우고 세트 이름을 고쳐 다시 가져온다(§9 받아들인 한계).
- 모드 세트(위 1 · 3)는 §3.7.

### 3.5 종류 · 값 (DTCG `$type` · 옛 `type` → Figma 종류)

| 받는 종류 | Figma | 값 읽기 | 못 받는 것 |
|---|---|---|---|
| `color` | 색 | `#RGB` · `#RRGGBB` · `#RRGGBBAA` 글, 또는 DTCG 객체 `{colorSpace, components, alpha?, hex?}` 중 `colorSpace` `srgb` · `hsl` | 다른 색 공간 · `rgb()` 같은 CSS 글 → `import.rsValue` "Value isn't supported: {value}" |
| `dimension` · `fontSize`(DTCG 밖 — 우리 · Tokens Studio가 씀) · 옛 `spacing` · `sizing` · `borderRadius` · `borderWidth` · `fontSizes` | 숫자 | `"16px"` · `16` · `{value, unit}`. 단위 `px` 그대로, `rem` · `em`은 × 설정 기준 크기(`#base`, 기본 16 — 우리 내보내기 rem과 같은 기준) | `%` · `vw` 등 → rsValue |
| `number` · `opacity` · 옛 `number` · `opacity` | 숫자 | 숫자 또는 숫자 글. 옛 `opacity`의 `"50%"`는 0.5 | |
| `fontWeight` · 옛 `fontWeights` | 숫자(같은 이름 지금 변수가 **글**이면 글) | 새로 만들 때는 숫자 — 숫자 그대로, 이름(`Bold` · `Semi Bold Italic` 등)은 `exporters.ts` `readWeightStyle`로 숫자(기울임은 버림 — §9 받아들임). 같은 이름 지금 변수가 글(예 "Semi Bold")이면 **견주기는 양쪽을 `readWeightStyle`로 (굵기, 기울임)으로 바꿔** 같으면 Same(글 모양 "Semi Bold" · "SemiBold" 차이는 같음 — 사용자 글을 덮지 않음), 다르면(지금 글이 `readWeightStyle`로 null인 "Book" 같은 글이어도) Different이고 바꿀 때만 글로 쓴다 — `fontStyleForWeight`(`textStyles.ts`)로 이름 글. 같은 경로 짝 잎 `{이름}-style`이 `italic`이면 기울임으로 합친다(우리 내보내기 왕복) | `readWeightStyle`이 null(모르는 이름) → rsValue |
| `fontFamily` · 옛 `fontFamilies` | 글 | 글, 배열이면 첫 글 | |
| `boolean` · 옛 `boolean` | 참거짓 | `true` · `false` | |
| `string` · 옛 `text` · `other`(글 값) | 글 | 글 | |
| `lineHeight` · `letterSpacing`(우리 비표준) · 옛 `lineHeights` · `letterSpacing` | 숫자 | px 값 · 단위 없는 숫자(px로 봄) | `%` · 배율 · `normal` → `import.rsPercent` "Percent needs a font size — skipped" |
| `typography`(복합) | — | 칸을 나눠 글자 변수로(§3.8 — JI-D9) | 값이 객체가 아니면 rsValue |
| `shadow` · `gradient` · `border` · `transition` · `cubicBezier` · `strokeStyle` · `duration` · 옛 `boxShadow` · `composition` 등 | — | — | `import.rsType` "Not supported: {type}" |
| 종류 없음(`$type`도 상속도 없음) | 값으로 짐작 | `#…` 글 → 색 · 숫자/`px` 글 → 숫자 · 참거짓 → 참거짓 · 그 밖 글 → 글 | |
| 위 표에 없는 종류(`paragraphSpacing` · `textCase` · `textDecoration` · `asset` 등 — 이름이 무엇이든) | — | — | rsType "Not supported: {type}" |

- 우리 내보내기의 굵기 italic 짝 잎(`{이름}-style` — `$type: fontStyle`)은 따로 변수로 받지 않는다(Can't import rsType "Not supported: fontStyle").
- `$description`(옛 `description`)이 **파일에 있을 때만** 새 변수 설명으로 넣는다(바꿀 때도 그때만 덮고, 없으면 지금 설명을 둔다 — 우리 내보내기는 설명을 내지 않으므로 왕복해도 단위 메모(#16)가 지워지지 않는다).

### 3.6 별칭 · 읽기 오류
- 별칭 = 값 전체가 `{a.b.c}` 하나(DTCG · 옛 형식 같음). 대상 이름 `a/b/c`. 값 일부만 `{…}`(예 `"{size.base} * 2"`)면 rsValue.
- Figma 내보내기 잎에 `$extensions["com.figma.aliasData"].targetVariableName`이 있으면 그 이름을 별칭 대상으로 본다(id는 쓰지 않는다 — 다른 파일 id라서).
- **대상 찾기(가져올 때 — 플러그인 쪽):** ① 이 파일 안의 같은 이름 항목(켜져서 함께 만들어질 때) ② 지금 로컬 변수 — 플러그인 Global → 플러그인 Semantic → 그 밖 로컬 컬렉션 순으로 같은 이름 첫 것. 없으면 Can't import `import.rsAlias` "Points to “{target}” — not found". 대상 종류가 다르면 `import.rsAliasType` "Points to “{target}” — different type".
- 별칭이 별칭을 가리켜도 된다(Semantic → Semantic). 고리(돌아오는 별칭)는 고리 안 모두 rsAlias.
- ①의 대상 줄이 꺼졌거나 잠겼으면 그 대상을 가리키는 줄은 지금 변수에 같은 이름이 없을 때 끔 · 잠금, 꼬리 `import.needs` "Needs “{target}”"(대상을 켜면 다시 풀림 — 처음 켬 상태로 돌아감). 지금 변수에 있으면 그 변수를 가리키고 잠그지 않는다.
- **읽기 오류(⑤):** 글 2 MB 넘음 `import.errSize` "Couldn't read — file is over 2 MB" · 항목(잎 — 모드 세트 잎 포함) 5,000개 넘음 `import.errMany` "Couldn't read — over 5,000 items" · 잎 0개 `import.errEmpty` "Couldn't find variables in this JSON" · **객체 · 배열이 64겹을 넘음 `import.errDeep` "This file is nested too deeply to read."(B.142 SE-D4 — 맨 위 값이 1겹, 확인 순서 errSize → errJson → errDeep → errEmpty → errMany)**. 5,000은 잎 수 + 칸 항목 수(§3.8)로 센다. 잎은 있는데 줄이 하나도 없으면(묶음 칸이 모두 별칭 · 건너뜀) — Same 줄이 있으면 ③′, 없으면 errEmpty.

### 3.7 모드 세트(JI-D5)
- 모드 세트(§3.4 1 · 3 — {키} = `global-`/`semantic-` 뒤 전부, light/dark 꼴은 `dark`)의 잎은 그 계층 **기본 세트들**(§3.4로 그 계층 기본이 된 세트 — `global` · `semantic` · `core` · `theme/light` 등, 같은 이름은 §3.2대로 뒤 세트가 이긴 것)에 **같은 이름이 있을 때만** 그 변수의 {키} 모드 값이 된다. 없으면 Can't import `import.rsNoBase` "Not in the base set".
- 넣을 모드 = 그 컬렉션에서 `exportModeKey(모드 이름) === 키`인 첫 모드. 없으면 새 모드를 만든다 — 이름은 키의 첫 글자만 대문자(`dark` → `Dark`, `high-contrast` → `High-contrast`). 기본 세트에 있고 모드 세트에 없는 변수는 새 모드에서 Figma가 넣는 기본 모드 값 그대로(WJ-D3 "다른 값만"의 되돌리기). 기본 모드 이름은 지금 규칙 그대로(새 컬렉션이면 B.113 Light).
- 모드 세트 줄은 목록에서 `{이름} · {모드 이름}` 한 줄이다(시안 "bg/default · Dark").
- **다크 기록(B.146 — ia-v4 §2.20 NS-D8):** 모드 세트 줄이 플러그인 Semantic **색** 변수의 **이름이 `Dark`인 모드** 칸에 값을 쓰면 그 칸의 `dsl.darkPick` 기록을 `{ l: cellKey(기본 칸), d: cellKey(쓴 값), by: 'user' }`로 적는다(다른 모드에는 적지 않음) — [Create Dark]가 덮어쓰지 않는다. 가져온 Semantic(`dsl.imported`)은 manual이어도 다크 · 라이트 대상이고, 가져오기는 새로 만든 플러그인 Global에도 `dsl.imported`를 달아 다크 목표 맞추기 후보로 쓰게 한다(값은 바꾸지 않음 — NS-D7).
- 그 계층 기본 세트 없이 모드 세트만 있으면 그 줄들은 모두 rsNoBase(`dark`만 있는 파일 포함). **(B.156 ia-v4 §2.26로 바뀜 — JS-D1 · JS-D2.)**
- 같은 모드로 가는 모드 세트가 둘 이상이면(`theme/dark` + `brand/dark`, `semantic-dark` + `dark`) 같은 이름은 §3.2대로 뒤 세트가 이긴다.

### 3.8 묶음 글자 토큰 나누기(JI-D9)
**칸 → 항목(읽기 — `parseImport`):**
- 묶음 `$value`의 칸 다섯: `fontFamily` · `fontSize` · `fontWeight` · `lineHeight` · `letterSpacing`(옛 이름 `fontFamilies` · `fontSizes` · `fontWeights` · `lineHeights`도 같은 칸으로 읽음). 그 밖 칸(`fontStyle` · `paragraphSpacing` · `textCase` · `textDecoration` 등)은 보지 않는다(요약에 세지 않음).
- 묶음 `$value` 전체가 별칭(`{typography.h1}` — 다른 묶음을 가리킴)이면 할 일 없음 — 대상 묶음이 자기 칸을 나눈다. 대상이 파일에 없으면 그 묶음 이름으로 Can't import rsAlias 한 줄.
- **칸이 별칭**(`{…}` 하나)이면 할 일 없음 — 대상은 파일의 다른 잎이라 그 잎이 줄이 된다. 대상을 파일 · 지금 변수 어디서도 못 찾으면 그 묶음 이름으로 Can't import 한 줄 `import.rsAlias`(이름 칸에 `{묶음 이름} · {칸}`).
- **칸이 값**이면 §3.5 그 종류 규칙으로 읽되 두 가지가 다르다(묶음은 DTCG `typography` 규칙 — `lineHeight`는 number = 배율): 단위 없는 **줄 높이 숫자는 배율이라 건너뜀**(낱 잎은 px — §3.5) · 자간 **0은 건너뜀**(플러그인 추출 `extract.ts`와 같음, 낱 잎 0은 받음). 그 밖 건너뜀: `%` 줄 높이 · 자간 · `normal` · 읽지 못한 값. 건너뛴 칸은 줄도 요약 수도 없다.
- 읽은 칸은 **칸 항목** `{style, field, value, name}` 하나 — `name`은 플러그인 추출 이름 규칙: `font-family/{글꼴}` · `numberTokenName('font-size' | 'font-weight' | 'line-height' | 'letter-spacing', 값)`(`tokens.ts` — 예 `font-size/32` · 소수는 `_`). 굵기 이름 글은 `readWeightStyle` 숫자. 같은 `field` · 같은 값 칸 항목은 하나로 합친다(처음 묶음 이름을 `style`로).

**받을 변수 찾기(견주기 — `classifyImport`, 넣을 곳은 늘 플러그인 Global):** 칸 항목마다 차례로
1. **파일의 다른 잎:** 넣을 곳이 Global이고 기본 세트의 **값** 잎(별칭 · 모드 세트 · Can't import 줄 제외) 가운데 글자 종류가 같고 값이 같은 것. 글자 종류 = §3.5 종류(`fontSize` 등)가 있으면 그것, 없으면(`dimension` · `number` 등) **이름 규칙**(새 순수 함수 `fontFieldOfPath` — `importers.ts`): 경로 마디를 camelCase · `-` · `_`로 더 쪼개 소문자 낱말 줄로 만들고, 이웃한 두 낱말이 `font`+`size(s)` → 글자 크기 · `font`+`weight(s)` → 굵기 · `font`+`family`/`families` → 글꼴 · `line`+`height(s)` → 줄 높이 · `letter`+`spacing(s)` → 자간이면 그 종류(예 `font/size/lg` · `fontSizes.lg` · `line-height/24`. 붙여 쓴 한 낱말 `fontsize` · `lineheight` · `letterspacing` · `fontweight` · `fontfamily`도 같은 종류로 봄. 경로 어디에 있든 본다 — `icon/font/size`도 글자 크기로 보지만 값까지 같아야 따르므로 받아들임). 그래도 없으면 `textFieldOf(이름, [])`(`varKind.ts` — 플러그인 이름 꼴). 찾으면 칸 항목은 그 줄을 따른다 — 새 줄 없음, 그 줄이 꺼져 있으면(사용자가 끔 · **Different 묶음이라 처음 꺼짐**(JI-D4)) 이 칸도 들어오지 않는다.
2. **지금 플러그인 Global 변수:** 기본 모드 값이 별칭이 아닌 값이고 글자 종류(`textFieldOf(이름, 용도)`)가 같고 값이 같은 것(굵기 글 변수는 `readWeightStyle` 숫자로 견줌). 여럿이면 이름 순(`compareNameNum`) 첫 것. 찾으면 **Same** 묶음에 그 변수 이름으로 한 줄(같은 변수는 한 번만, 꼬리 `import.fromStyle`) — 새로 만들지 않는다.
3. **없으면 새 줄**(New · Global, 이름 = 칸 항목 `name`, 꼬리 `import.fromStyle` "from “{style}”", 켬 · 끌 수 있음). 그 이름이 **파일의 다른 잎**이나 **지금 플러그인 Global**에 이미 있으면: 값이 같으면(종류 판정만 달라 1 · 2에서 못 찾은 경우) 파일 잎이면 1처럼 그 줄을 따르고, 지금 변수면 2처럼 Same 한 줄, 값이 다르면 덮지 않고 Can't import `import.rsTaken` "“{name}” already holds another value".

## 4. 견주기 · 묶음(플러그인 — `IMPORT_PREVIEW`)

**견줄 곳** = 넣을 컬렉션(플러그인 Global · Semantic — 아직 없으면 빈 것으로 본다)의 같은 이름 변수. 사용자 컬렉션의 같은 이름 변수는 견주지 않는다(플러그인 컬렉션에 새로 만든다 — §2.13 규칙).

| 묶음 | 조건 | 처음 | 줄 오른쪽 |
|---|---|---|---|
| **New** `import.grpNew` | 견줄 곳에 같은 이름 없음 | 켬 | 값 · 넣을 곳(`Global` · `Semantic` · 모드 이름) |
| **Different** `import.grpDiff` | 같은 이름 · 같은 종류(굵기의 숫자 ↔ 글은 같은 종류로 봄 — §3.5) · 값 다름(별칭이면 대상 이름이 다름 · 값과 별칭 사이 바뀜도 다름) | **끔**(JI-D4) · 무료는 🔒 잠김(JI-D10 · §5) | `지금 → 파일` 값 · 넣을 곳 |
| **Same** `import.grpSame` | 같은 이름 · 같은 종류 · 같은 값(굵기는 (굵기, 기울임) — §3.5 · 색은 8비트 반올림 뒤 같음, 숫자는 소수 4자리) | 스위치 없음 · 묶음 접힘 | 값 |
| **Can't import** `import.grpBad` | §3의 rs… 사유 · 종류 다름 `import.rsKind` "Type differs — {file} in file, {now} now" | 스위치 없음 | 사유(빨강 글) |

- 줄 모양은 §2.7 트리 줄과 같다(카드 아님 — 높이 · 들여쓰기로만, 묶음 머리 위 1px 선, 머리 ▾/▸로 접기). 이름은 고정폭, 색은 동그라미 견본.
- **켜기 링크:** 안 쓰는 변수 찾기 팝업의 맨 위 한 줄(`unused.top` — 왼쪽 안내 · 오른쪽 링크 둘 `bind.allOn` · `bind.allOff`)과 같은 모양 · 자리로 목록 위 한 줄. 왼쪽 `import.onlyOn` "Only items turned on are imported". 링크 둘은 New · Different의 잠기지 않은 줄 모두에 듣는다(잠긴 줄은 그대로). 묶음 머리에는 링크를 두지 않는다. `bind.allOn` · `bind.allOff` 글은 B.125 영역 PR(선택 탭)이 정한 영어를 따른다.
- 묶음 순서 New → Different → Same → Can't import, 묶음 안 순서는 파일에서 읽은 순서. 0개인 묶음은 나오지 않는다.
- 요약 줄 `import.sum` "Found {n} {n#item|items}{setsPart}"(n = 목록 줄 수 — 모드 줄 포함, 덮여 빠진 것 빼고 · `setsPart` " · {s} sets" — 읽은 세트(모드 세트 포함 · 이름 없는 세트 하나면 없음)가 2개 이상일 때) + 3.2 꼬리.
- 3.6 "Needs" 잠금 줄은 스위치가 꺼진 채 `aria-disabled`(포커스 받음, 누르면 사유 Toast).

## 5. 무료 · Pro (JI-D1 · JI-D10)

- **무료로 되는 것:** 읽기 · 미리보기 · New 줄 전부(Global · Semantic 변수 · 모드 만들기 — 잠금 없음). 가져온 Semantic 변수 · 모드는 다른 기존 변수와 같다 — 무료도 변수 탭에서 보기 · 고치기 · 지우기 · 클릭 연결 · 다른 곳에 연결(F7 · 사용자가 직접 고르는 연결). 글자 값 변수(글꼴 · 글자 크기 · 굵기 · 줄 높이 · 자간)도 변수 탭에 나오고, 용도를 종류로 받아(§6.2) Figma 변수 고르개 · 플러그인 별칭 고르개의 글자 칸에 나온다(`varKind` · `textFieldOf`가 이름 다음에 용도 하나를 보므로 이름이 `fontSizes/body`여도 글자 크기로 판정).
- **① Different 줄 = Pro(JI-D10):** 무료(`LICENSE_STATUS` tier `free`)에서 Different 줄은 꺼진 채 스위치가 잠긴다 — 스위치 앞에 `PAID_LOCK` 🔒(다른 유료 줄과 같은 꼴), `aria-disabled`(포커스 받음), 누르면(Space · Enter 포함) `showPaidReason`(다른 유료 잠금과 같은 안내). [Turn all on]은 잠긴 줄을 건너뛴다(§4 "잠긴 줄은 그대로"). 무료에서는 켠 Different가 없으므로 ③c가 나오지 않는다. Pro는 지금 명세 그대로(처음 꺼짐 · 켜면 ③c).
- **② 가져온 Semantic 자동 연결 = Pro(JI-D10):** 가져오기가 **새로 만든** 플러그인 Semantic 변수에 `dsl.imported = 1`을 단다(§6.2 — Pro가 가져와도 단다). 무료이면 플러그인이 스스로 고르는 길 모두에서 그 변수를 뺀다 — ⓐ 자동 연결 후보 풀(선택 탭 찾기 · 카드 1 · 연결 화면 · 만들기 화면 연결 단계 — `APPLY`의 `noNewRoles`, ia-v4 §2.3-7 · §2.9 S2-P4 예외) ⓑ 만들기 재사용(`variables.ts` `pickReusable` → `sameValue.ts` `tokenReuse` — 무료 미리보기 수와 연결 단계 결과가 어긋나지 않게). 코드: `readVarInfos`의 `VarInfo`에 `imported`(`readFlag(v, IMPORTED_KEY)` · 플러그인 Semantic만)를 더하고, `bindSelection`이 `noNewRoles`를 `buildIndex(opts)`에 넘겨 `entries`(후보)에서 뺀다(`semNames`는 그대로). 만들기 재사용은 `createTokens` · `previewCreateTokens` · `plannedGlobalNames`에 새 매개변수 `excludeImported`를 더해 `pickReusable`까지 나르고, `code.ts`의 CREATE_TOKENS · APPLY 미리보기 B.69 이름 · B.69 실행 세 길이 `!isPaid()`로 넘긴다(텍스트 스타일 길은 유료라 넘기지 않음). B.69 두 길에서 빠뜨리면 가져온 Semantic이 재사용돼 아래 "빠진 뒤 결과"가 틀어진다. Pro는 빼지 않는다.
  - **빠진 뒤 결과:** 가져온 Semantic이 별칭이면 같은 값의 Global(그 별칭의 대상 등)이 후보로 남아 무료는 그 Global에 붙는다. 날 값 Semantic(§3.4 — light/dark 세트의 `#hex` 등)뿐이면 후보가 0이라 지금 무료 규칙 B.69(ia-v4 §2.9c)대로 연결 화면 [연결]이 같은 값의 플러그인 Global을 새로 만들어 붙인다(받아들임 — 무료는 Global로 일한다는 F1 · F6과 같음). 만들기 화면 연결 단계는 B.69가 없어 그 자리를 남긴다(지금과 같음).
  - **잠그지 않는 길:** 변수 탭 클릭 연결 · 다른 곳에 연결 · Figma 자체 변수 고르개(사용자가 직접 고르는 길 — 카드 범위는 "자동 연결 후보") · 컴포넌트 만들기의 변수 연결 후보(`mapplan.ts` `candidatesFor` — 베타 · 무료 도구, 유료 전환은 B.129 몫이라 여기서 건드리지 않음).
  - 이미 있던 Semantic을 Different로 바꾼 경우는 새로 만든 것이 아니므로 표시를 달지 않는다.
- **③ 무료 안내 줄:** 무료에서 ③에 Different 줄이 1개 이상이거나 Semantic 컬렉션으로 가는 New 줄(그 모드 줄 포함)이 1개 이상이면 요약 줄 아래 회색 한 줄 `import.proNote` "Updates and Semantic auto-connect need Pro"(6단어 — EN-P5 · EN-P6 안), 툴팁 `import.proTip` "On Free, existing values stay as they are. Imported Semantic variables aren't used for auto-connect." 카드 아님 — 요약 줄과 같은 회색 정보 줄이다. 잠금 줄(EN-P10 · UW-P20의 🔒 + [License →])이 아니다: 이 줄은 아무것도 막지 않고 미리 알리기만 하며, 실제 잠금은 Different 줄의 🔒가 맡는다. Pro에는 없다.
- **등급이 바뀌면**(`LICENSE_STATUS`) ③을 다시 그린다(잠금 · 안내 줄 · 켠 상태 — 무료로 내려가면 켠 Different를 끈다). ③c · ④에서 바뀌면 그 상태는 그대로 두고(③c에서 Esc로 ③에 돌아오면 그때 등급대로 다시 그린다), 플러그인이 §7 다시 견줌으로 막는다.
- **코드 길:** `IMPORT_APPLY`는 Figma API(`createVariable` · `addMode`)를 직접 부른다. 유료 검사가 든 기존 메시지 처리(`CREATE_VARIABLE` · `DUPLICATE`의 `paidSemanticTarget` · `GENERATE_DARK_MODE`)를 다시 쓰지 않는다. 대신 플러그인이 `isPaid()`가 거짓이면 켠 줄 가운데 Different(§7 다시 견줌으로 정함)를 쓰지 않고 실패 `import.failPro` "Updating values needs Pro"로 센다(UI는 보내지 않지만 등급이 바뀐 틈 막기). 사유 순서: 미리보기 뒤 바뀜 `failChanged`가 먼저, 그다음 `failPro`. 가져온 뒤 **무료가 플러그인 Semantic 컬렉션에 새 변수 · 복제**를 만드는 일은 지금처럼 유료(F2 — 이 예외는 가져오기 팝업 안에서만).

## 6. 가져오기

### 6.1 확인(켠 Different가 있을 때 — ③c · Pro만, 무료는 Different가 잠겨 나오지 않음 §5)
같은 팝업 안 ③c(§2 표). 처음 포커스는 [Cancel](§4.9 확인 팝업과 같은 규칙). [Cancel] · Esc → ③(켠 상태 · 스크롤 그대로 — ③c의 Esc는 팝업을 닫지 않고 ③으로). [Update] → ④. 위험 색은 쓰지 않는다(지우기가 아님).

### 6.2 순서(플러그인 `IMPORT_APPLY`)
1. 넣을 컬렉션을 `ensureOwnedCollection`으로 얻는다(Global 줄이 있으면 Global, Semantic · 모드 줄이 있으면 Semantic — 필요한 것만).
2. **Global**: 새 변수 만들기(용도 · 설명 — 용도는 글자 종류면 **종류로**(§3.8 칸 줄은 칸 이름으로, 종류 없는 잎은 `fontFieldOfPath`로 본 종류로): `fontSize` · 옛 `fontSizes` → `FONT_SIZE` · `fontFamily` → `FONT_FAMILY` · `fontWeight` → `FONT_WEIGHT` · `lineHeight` → `LINE_HEIGHT` · `letterSpacing` → `LETTER_SPACING`. 그 밖은 `scopesForNew(이름, 종류)`) / Different는 기본 모드 값 바꾸기.
3. **Semantic**: 같은 방식. 별칭은 §3.6 대상(1에서 만든 것 포함)을 가리킨다.
4. **모드**: 필요한 모드를 만든 뒤(§3.7) 값 넣기. 모드 수 한도(Figma 요금제)로 만들지 못하면 그 모드의 줄 모두 실패 `import.failMode` "Couldn't add mode “{mode}” — Figma plan limit"(Figma 원문은 툴팁).
- 새로 만든 변수에 `dsl.manual = 1`을 단다(ia-v4 §4.9 "직접 만든 변수 지키기" — 자동 만들기가 덮어쓰거나 지우지 않게). 새로 만든 **플러그인 Semantic** 변수에는 `dsl.imported = 1`도 단다(§5 ② — 키는 `varKind.ts` `IMPORTED_KEY`로 둔다, `MANUAL_KEY` 곁). 바꾼 기존 변수의 표시는 건드리지 않는다.
- 줄 하나가 실패해도 나머지는 한다. 진행은 `PROGRESS{op:'import', done, total}`(줄 단위).
- 끝나면 하나라도 썼으면 다른 변수 쓰기와 같은 길로 `syncHiding()`(S-3b — 무료는 표시 정리 · 되돌리기만, Pro는 숨기기까지: `syncGlobalHiding(paid)`) 뒤 `commitUndo` 한 번(숨김 맞춤 수가 0보다 커도 — 다른 쓰기 길과 같음)(다른 변수 쓰기와 같은 — ⌘Z 묶음은 Figma가 정함) → 변수 다시 읽기(§7 "플러그인 작업 직후").

### 6.3 결과
- 팝업을 닫고 Toast(`notify` — 안 쓰는 변수 지우기 결과와 같은 길)에 `import.done` "{c} new · {u} updated"(EN-P1 결과 꼴) + 꼬리 `import.skippedPart` " · {s} skipped"(Same + Can't import + 끈 줄 + 잠긴 줄) · `import.failedPart` " · {f} failed" · `import.canceledPart` " · {x} canceled"(꼬리는 0이면 없음) + 맨 끝 `import.undoPart` " · {undo} to undo"(`{undo}` UW-D2 — 쓴 것이 1개 이상일 때만. 다른 `{undo}` 글처럼 끝에. 쓴 것 0이면 `import.done` 대신 `import.doneNone` "Nothing imported"). tone: 실패 0 — 쓴 것 > 0 success · 0 info / 실패 > 0 — 쓴 것 > 0 warning · 0 error(unused 규칙과 같음). 실패 이름 목록은 Toast `tip`(처음 5개 "이름 — 사유" + "…").
- 쓴 것이 0이고 실패만 있으면 팝업을 닫지 않고 ⑤(오류 띠 `import.errAll` "Couldn't import anything" + 첫 실패 사유).
- 최소화 중에 끝나면 다른 쓰기 작업과 같은 최소화 결과 규칙(ia-v4 §2.6 — `OPS` 결과 줄)을 따르되, `opReceived`의 `IMPORT_RESULT` 판정을 따로 둔다(unused `VARIABLES_DELETED`처럼): `canceled > 0`이면 취소 꼴(표시 없음), `failed.length > 0`이면 ⚠(실패), 그 밖 ✓. 다시 읽기는 `created + updated > 0`일 때.

## 7. 코드 자리 · 메시지

- **순수 `src/lib/importers.ts`**(새): `parseImport(text, base) → { items: ImportItem[]; sets: string[]; overridden: number; error?: ImportReadError }`(§3.1–§3.3 · §3.5 · §3.7 이름 짝 · §3.8 칸 → 칸 항목까지, 별칭 대상은 이름만) · `classifyImport(items, existing) → ImportRow[]`(§3.6 대상 찾기 · §3.8 받을 변수 찾기 · §4 — 플러그인이 부르되 figma 없이 시험). `existing` = 로컬 변수마다 `{id, name, collection('pluginGlobal' | 'pluginSemantic' | 'other'), type, scopes, modes: {키 → 값 또는 별칭 대상 이름}}`(기본 모드 표시 포함). `readWeightStyle` · `exportModeKey`는 `exporters.ts`에서 가져다 쓴다(둘 다 이미 export).
- **메시지(`shared/messages.ts`):** UI → 플러그인 `IMPORT_PREVIEW{reqId, items}` · `IMPORT_APPLY{reqId, items, on: string[]}`(켠 줄 id) · `CANCEL{op:'import'}`. 플러그인 → UI `IMPORT_PREVIEW_RESULT{reqId, rows}` · `PROGRESS{op:'import'}` · `IMPORT_RESULT{reqId, created, updated, skipped, failed: {name, reason}[], canceled}` · `ERROR{op:'IMPORT_APPLY'}`.
- 플러그인은 `IMPORT_APPLY` 때 `classifyImport`를 **다시** 돌려 미리보기 뒤 바뀐 것(그새 누가 변수를 바꿈)을 막는다 — 켠 줄이 이제 Same이면 건너뜀, 이제 Can't import면 실패(사유 그대로), New였는데 같은 이름이 생겼으면 Different로 보고 확인 없이 바꾸지 않고 실패 `import.failChanged` "Changed since preview — read again".
- 쓰기 잠금 · 작업 이름: `ui.ts` `OPS` 표에 `IMPORT_APPLY: { results: ['IMPORT_RESULT'], label: 'op.import', go: () => showTab('variables'), write: true, rereadOnError: true }`(다른 쓰기와 같은 줄 서기 — 잠금 사유는 `bind.waitOp`의 `{op}` 자리에 `op.import` "Import from JSON"). 오류는 `case 'ERROR'`에서 `onUnusedError`처럼 먼저 도는 새 `onImportError`가 `ERROR{op:'IMPORT_APPLY'}`를 가로챈다(`OP_STATUS`는 쓰지 않음): ⓐ 팝업이 열려 있으면 ⑤ ⓑ 닫혔고 최소화가 아니면 error Toast `import.errApply` "Couldn't import"(`explainError` 한 줄은 `tip`) ⓒ 최소화 중이면 다른 쓰기 작업의 최소화 오류 규칙(OPS). 진행은 `case 'PROGRESS'`에서 `op === 'import'`를 팝업 띠로(unused `onUnusedProgress`와 같은 길). 읽기 왕복 `IMPORT_PREVIEW`는 쓰지 않으므로 `OPS`가 아니다(unused 읽기와 같음).

## 8. 문구(새 키 — 영어, EN-P1–EN-P12)

| 키 | 글 |
|---|---|
| `import.title` | Import from JSON |
| `op.import` | Import from JSON |
| `import.emptyBtn` | Import JSON |
| `import.chooseFile` | Choose file… |
| `import.pastePh` | Paste JSON here |
| `import.formats` | W3C Design Tokens JSON · Tokens Studio · Figma export(형식 이름 — EN-P2 예외에 이 키를 더함: `test/terms.test.mjs` `EN_EXEMPT` · ia-v4 §2.4 EN-P2) |
| `import.read` | Read |
| `import.needInput` | Choose a file or paste JSON |
| `import.reading` | Reading JSON… |
| `import.sum` | Found {n} {n#item\|items}{setsPart} |
| `import.setsPart` | ` · {s} sets` |
| `import.sumOverridden` | ` · {n} overridden by later sets` |
| `import.onlyOn` | Only items turned on are imported |
| `import.grpNew` · `grpDiff` · `grpSame` · `grpBad` | New · Different · Same · Can't import |
| `import.applyN` | Import {k} |
| `import.noneOn` | Turn on at least one item |
| `import.nothing` | Nothing to import — it all matches |
| `import.needs` | Needs “{target}” |
| `import.rsName` | Name isn't valid in Figma |
| `import.rsValue` | Value isn't supported: {value} |
| `import.rsPercent` | Percent needs a font size — skipped |
| `import.rsType` | Not supported: {type} |
| `import.rsAlias` | Points to “{target}” — not found |
| `import.rsAliasType` | Points to “{target}” — different type |
| `import.rsNoBase` | Not in the base set |
| `import.rsNoBaseSet` | Add a light or base set(B.156 JS-D2 — 그 계층 기본 세트가 없을 때) |
| `import.rsKind` | Type differs — {file} in file, {now} now |
| `import.errJson` | Couldn't read JSON — {detail} |
| `import.errSize` | Couldn't read — file is over 2 MB |
| `import.errMany` | Couldn't read — over 5,000 items |
| `import.errEmpty` | Couldn't find variables in this JSON |
| `import.errDeep` | This file is nested too deeply to read. |
| `import.confirmTitle` | Update {d} {d#value\|values}? |
| `import.confirmBody` | Layers using them will change |
| `import.confirmOk` | Update |
| `import.applying` | Importing… {done} / {total} |
| `import.done` | {c} new · {u} updated |
| `import.undoPart` | ` · {undo} to undo` |
| `import.errApply` | Couldn't import |
| `import.doneNone` | Nothing imported |
| `import.skippedPart` · `failedPart` · `canceledPart` | ` · {s} skipped` · ` · {f} failed` · ` · {x} canceled` |
| `import.failMode` | Couldn't add mode “{mode}” — Figma plan limit |
| `import.rsTaken` | “{name}” already holds another value |
| `import.fromStyle` | from “{style}” |
| `import.failChanged` | Changed since preview — read again |
| `import.errAll` | Couldn't import anything |
| `import.proNote` | Updates and Semantic auto-connect need Pro |
| `import.proTip` | On Free, existing values stay as they are. Imported Semantic variables aren't used for auto-connect. |
| `import.planNote` | Mode rows need a Figma plan with modes: Professional, Education, Organization, Government or Enterprise(B.156 PL-D3) |
| `import.failPro` | Updating values needs Pro |

- [Cancel] `common.cancel` · [Close] `common.close` · 켜기 링크 `bind.allOn` · `bind.allOff`는 있는 키를 쓴다. [Back]은 있는 키가 없으면 `import.back` "Back"을 새로 둔다(구현 때 `common.*`에 같은 글이 있으면 그것).
- **용어(EN-P1에 한 줄 더함):** 파일에서 변수를 들여오는 일 = **import**(버튼 · 제목 · 작업 이름), 쓰지 않는 말 load · upload(이 뜻) · sync. 이미 있는 값을 파일 값으로 바꾸는 일은 결과 꼴과 같게 **update**(replace · overwrite 안 씀), 세트끼리 이름이 겹쳐 뒤가 이기는 일은 **overridden**.
- 넣을 곳 `Global` · `Semantic` · 모드 이름은 이름 그대로(번역 없음).

## 9. 범위 밖 · 받아들임 · 시험

- **하지 않는 것:** 텍스트 스타일 만들기 · 바꾸기(JI-D8) · CSS · SCSS · JS 가져오기 · URL · GitHub에서 받기(네트워크 — 뒤의 Git 동기화 몫) · 파일 여러 개 한 번에(JI-D5) · 그림자 · 그라디언트 같은 복합 토큰 · 파일에 없는 변수 지우기 · 사용자 컬렉션에 넣기 · `$themes` · 다른 파일 변수 id(Figma `aliasData`의 id) · 용도(scopes)를 파일에서 읽기(`$extensions.com.figma.scopes`가 있어도 §6.2 규칙 — 글자 종류는 종류로, 그 밖은 `scopesForNew`).
- **받아들임:** 새로 만드는 굵기 변수는 숫자라 이름의 기울임(italic)이 빠짐(§3.5) · 사용자 컬렉션에 같은 이름이 있어도 플러그인 컬렉션에 또 생긴다 · 우리 내보내기의 `%` 줄 높이 · 자간 변수(설명 값)는 다시 받지 못한다(rsPercent) · 모드 세트로 읽는 이름은 `{global|semantic}-{키}`와 조각 `dark`뿐(`light`는 기본 세트 · `high-contrast` 같은 다른 테마 이름은 표 · 값 모양으로 계층만) · 여러 테마(`brand-a/light` · `brand-b/light`)는 한 컬렉션으로 합쳐지고 같은 이름은 뒤 세트가 이긴다(요약 꼬리에 셈 — 여러 브랜드는 범위 밖) · `tokenSetOrder` 없는 `{"light":…,"dark":…}` 파일은 세트로 읽지 않아(§3.2) 이름 없는 세트 하나(`light/…` 이름 · 모드 없음) · 계층이 어긋나면 지우고 다시 가져와야 한다(Figma는 컬렉션 옮기기 없음) · Figma 자체 내보내기는 모드마다 파일이 따로라 기본 모드 파일만 받으면 모드 하나만. **(B.156 ia-v4 §2.26로 바뀜 — 모드 요금제 회색 줄 PL-D3.)**
- **시험(구현 PR):** `test/importers.test.mjs` — 우리 내보내기 왕복(세트 · 모드 · rem, `typography` 세트 칸 나누기 — 같은 값 재사용 · 새 이름 · 이름 겹침 rsTaken · % 건너뜀) · Tokens Studio 옛 형식(`fontSizes` · `fontWeights` · `fontFamilies` 변수) · Figma 내보내기(`aliasData`) · 세트 덮기 · 세트 역할(§3.4 예 줄 모두 · `dark`만 → rsNoBase · `{"palette":{…}}`는 세트 아님 · 같은 모드 세트 둘 덮기) · 종류 표 각 줄 · 별칭 못 찾음/고리 · 한도 2. `verify-bind-flow`에 팝업 ①→③→④ 흐름 · 무료 등급에서도 Semantic · 모드 New 줄이 켜짐(잠금 없음) · 무료 Different 🔒 · [Turn all on]이 건너뜀 · 안내 줄 · 등급 바뀌면 다시 그림 · 무료 자동 연결이 `dsl.imported` Semantic을 후보에서 뺌(Pro는 씀) · ③c 확인 · 빈 상태 입구.
- **PR 나누기(추정 — B 3개):** PR 1 이 명세 · PR 2 `importers.ts`(읽기 · 견주기 순수 + 시험) + 팝업 ①–③ · PR 3 가져오기(§6 — 변수 · 모드) + 입구 단추.
