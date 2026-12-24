# 플러그인 디자인 시스템 — 명세

> 2026-11-25 작성 · DS-1 검토 4회(중대 13 → 4 → 2 → 1 → 0), 디자인 방향 DS-D5–DS-D9. 2026-11-26 DS-2 명세(§5 · §6 · 부록 C — DS-D10–DS-D13) · 검토 3회(중대 19 → 5 → 0). 결정은 `docs/redesign/brief.md` §7 · §8. 리디자인 세션(SC-D30)의 첫 일이다.
> 이 문서가 토큰 · 컴포넌트 · 레이아웃 · 사용 규칙의 **단일 명세**다. 토큰 값의 **단일 원본**은 `design-tokens/tokens.json`이고, 이 문서의 표는 그 원본과 같아야 한다(다르면 원본이 맞고 표를 고친다).
> 본문 §3의 값은 **최종 값(DS-1 ② 단계 뒤)** 이다. ① 단계의 임시 값과 옮기기 규칙(옛 부록 A — A.0–A.4)은 DS-1 병합 뒤 지웠다(2026-11-27). 지운 표는 커밋 `3c618db`의 이 문서에 있다 — 아래 "A.n"은 그 표를 가리킨다.
> 기준: 본문 §0–§9에 중대 결함 0(CLAUDE.md 4단계). 부록 B는 DS-1 PR(#182 — 닫힘, 실기 확인 2026-11-27), 부록 C는 DS-2 PR에서 닫는다.

## 0. 결정 요약

| 항목 | 결정 |
|---|---|
| 디자인 방향 (DS-D5) | **Modern Minimalism · 모노크롬.** Primary `#111111`. 장식 · 과한 색 · 복잡한 카드를 줄이고 정보 구조 · 가독성 · 정렬 · 간격을 앞세운다. 상태색은 상태를 알릴 때만(brief §8). |
| 단계 (DS-D1 · DS-D6) | **DS-1(지금, 한 PR에 두 단계)** — ① 옮기기: 토큰 원본 + `src/ui.html` · `src/ui.ts` · `src/treeList.ts`의 직접 값을 토큰으로(값은 지금과 거의 같음 — 옛 부록 A) ② 새 값: 토큰 원본의 값만 §3의 최종 값으로. **DS-2** 공통 컴포넌트 30종 · 레이아웃 9종 + 개발용 모음 화면. **DS-3** 리디자인(작업별 탭 · Header · 하단 실행 줄 · 영어 문구, brief). |
| 컴포넌트 범위 (DS-D2) | 요청 목록 **30종 전부**(§6). 지금 화면에 없는 5종(Split Button · Radio · Breadcrumb · Table · Toast)도 만든다. |
| 간격 (DS-D3) | 4px 격자(4 · 8 · 12 · 16 · 20 · 24 · 32 · 40) + 2px. |
| DS-2 (DS-D10–DS-D13) | 새 브랜치 · 새 PR · 만드는 법은 CSS 클래스(`ds-`) + TS 함수 · 지금 화면은 기본 5종(Button · Icon Button · Input/Select · Checkbox · Badge/Tag)만 바꿈 · 아이콘은 Lucide 24개(ISC · 일부 MIT — §6.6) — §6 |
| Figma (DS-D4) | 코드 먼저. 원본을 JSON(DTCG)으로 두어 나중에 이 플러그인으로 Figma 변수를 만든다. |
| 상태색 대비 (DS-D7) | Success `#16845B` · Warning `#B7791F` · Error `#D64545`는 **지정 값 그대로** 글자에도 쓴다. 4.5:1 미달은 열린 결함(§9)으로 적고 대비 검사의 예외 목록에 둔다. |
| Information (DS-D8) | **모노크롬** — `#111111` 글자 + ⓘ 아이콘 + Neutral 100 바탕. |
| 둥글기 (DS-D9) | xs 4(16px 이하 작은 요소) · small 6 · medium 8 · large 10 · full. |
| 테마 (DK-UI) | **다크 고정**(2026-12-02 — Figma 「색 시스템 · 편집 프레임」 178:1169 톤). 색은 Semantic이 가리키는 Global로 바꾸고 화면 코드에 새로 쓰지 않는다 — 주 버튼 #0C8CE9 · 창 #2C2C2C · 선 #444444 · 글꼴 Pretendard 400 · 700. 결정 DK-D1–DK-D9는 §4. 라이트 전환 UI는 범위 밖. 아래 DS-D5 · DS-D8의 Primary #111111 · 모노크롬 Information은 라이트 값(지금 안 씀). |
| 기술 | 프레임워크 없이 지금 구조(순수 TS + 한 장의 HTML). 지금 id · 클래스 이름은 바꾸지 않는다. `scripts/verify-bind-flow.mjs`는 id · 클래스와 함께 **CSS 변수 이름 · 계산된 색 · 일부 px 값**도 읽는다 — DS-1이 그 검사를 새 이름 · 새 값에 맞춘다(부록 B.8). |

## 1. 원칙

1. **모든 스타일 값은 토큰에서 온다.** 색 · 글꼴 · 글자 크기 · 굵기 · 줄 높이 · 자간 · 간격 · 둥글기 · 그림자 · 테두리 굵기(0 · 1px 제외) · 겹침 순서 · 움직임 시간은 화면 코드에 직접 쓰지 않는다. 검사가 막는다(§8).
2. **화면 코드는 Semantic(과 꼭 필요한 Component) 토큰만 쓴다.** Global은 토큰 원본 안에서만.
3. **역할로 이름 짓는다.** `--color-text-secondary`는 "보조 글자"이지 "회색 700"이 아니다.
4. **색은 한 단계 참조.** Semantic · Component **색** 토큰은 Global 색 하나를 가리킨다. 색이 아닌 묶음 토큰(그림자 · 포커스 링)은 Semantic 색을 가리킬 수 있다(§2.2).
5. **필요한 상태만.** 컴포넌트마다 Default · Hover · Active · Focus · Disabled · Loading 중 뜻이 있는 것만(§6).
6. **색만으로 상태를 가르지 않는다.** 상태는 글자 또는 아이콘을 함께 쓴다. Information은 색이 모노크롬이라 ⓘ 아이콘이 필수다.
7. **카드 안에 카드를 넣지 않는다**(CLAUDE.md UI 규칙 · `docs/ia-v4.md` §2.8). Modal도 카드다 — Modal 안에는 Alert "상자"가 아니라 "띠"를 쓴다.
8. **새 값이 필요하면 토큰부터 더한다**(§7.2).
9. **사용자가 숫자로 정한 치수는 지킨다.** `docs/ia-v4.md`에 사용자 결정으로 적힌 px(트리 들여쓰기 V-D6 · 목록 줄 왼쪽 2px TR-D13 · 알약 글자 11.5px 등)는 간격 격자에 맞추지 않고 Component 토큰으로 옮긴다(§3.8). 바꾸려면 사용자 결정을 다시 받는다.

## 2. 토큰 구조

### 2.1 세 층

| 층 | 무엇 | 예 | 어디서 쓰나 |
|---|---|---|---|
| **Global** | 원재료 색 | `--global-neutral-800` = #333333 | 토큰 원본 안에서만 |
| **Semantic** | 역할 | `--color-text-primary` → `global.neutral-800` | 화면 코드 |
| **Component** | 한 컴포넌트 · 한 화면 전용 값 | `--chip-value-bg` · `--tree-content-x` | 그 컴포넌트 CSS에서만 |

- 색 이외(글자 · 간격 · 둥글기 · 크기 · 그림자 · 움직임 · 겹침)는 Global 층 없이 Semantic 층에 바로 둔다.
- 이 플러그인이 사용자 파일에 만드는 Global → Semantic 구조와 같은 방식이다.

### 2.2 원본 파일 · 이름 · 빌드

- **원본:** `design-tokens/tokens.json` — DTCG 형식(토큰마다 `$value` · `$type` · `$description`, Global은 `$description` 생략 가능). `$description` = §3 표의 "쓰임".
- **그룹(JSON 첫 마디 = CSS 이름 첫 마디):** `global` · `color` · `text`(글자 묶음) · `font-family` · `font-size` · `font-weight` · `line-height` · `letter-spacing` · `space` · `radius` · `border-width` · `focus-ring` · `elevation` · `size` · `motion` · `z` · `opacity` · `icon` · Component 그룹(`chip` · `swatch` · `checker` · `nav` · `tree` · `pill` · `toggle` · `list`).
- **그룹 안 키**는 하이픈으로 이은 한 단어다(`color.text-secondary`). 토큰이 그룹을 겸하지 않는다(DTCG 규칙) — 그래서 `focus-ring.default` · `focus-ring.field`처럼 둘 다 키로 둔다.
- **CSS 이름:** `--{그룹}-{키}`. 예: `global.neutral-800` → `--global-neutral-800`, `color.text-secondary` → `--color-text-secondary`, `focus-ring.default` → `--focus-ring-default`.
- **참조:** `$value` 안에 `{그룹.키}`(예: `{global.neutral-800}` · `{color.background-primary}`). 빌드가 `var(--그룹-키)`로 바꾼다(값을 복사하지 않음 — 개발자 도구에서 사슬이 보인다).
- **빌드:** `build.mjs`가 원본을 읽어 `:root { … }` CSS를 만들고 `src/ui.html` `<style>` 안의 자리 표시 `/* @design-tokens */`에 넣어 `dist/ui.html`을 만든다. `:root`의 `color-scheme: dark`(DK-D1)는 `ui.html`에 그대로 남긴다. watch 모드는 `tokens.json`이 바뀌어도 다시 빌드한다.
- Figma 변수 이름(`/` 나눔)은 DS-D4 때 정한다.
- **Figma 변수 컬렉션 이름에 접두사를 붙이지 않는다**(사용자 결정 — `DS · ` 삭제): Global 층은 `Global`, Semantic 층은 `Semantic`. 플러그인이 만드는 컬렉션 이름(`src/lib/tiers.ts` `CANONICAL_NAME`)과 같다. 정밀 시안 파일의 `DS · Global` · `DS · Semantic`은 2026-11-26에 `Global` · `Semantic`으로 바꿨다.

### 2.3 런타임 변수 (토큰이 아님)

화면이 재거나 그림으로 넣는 값은 토큰이 아니다. 아래 이름만 허용한다(검사 예외 — §8-3).

| 이름 | 넣는 곳 | 뜻 |
|---|---|---|
| `--tabs-h` · `--head-top` · `--side-top`(`--toolbar-top` · `--toolbar-h`는 S-6c2에서 값을 직접 고르기 색 카드와 함께 없앰) | `ui.ts`(고정 줄 높이 재기) | 붙어 다니는 줄의 top · 높이 |
| `--prog` | `ui.ts`(진행 표시) | 진행 비율(%) |
| `--band-ic` | `ui.html`(안내 띠 규칙) | 띠 앞 아이콘 그림(data URI) |
| `--tip-x` | `src/ui/components/tooltip.ts`(DS-2) | 툴팁 꼬리의 가로 위치(px) |
| `--toast-bottom` · `--toast-space-body` · `--toast-space-side` · `--toast-space-main` | `ui.ts`(Toast 자리 — DS-3b · `judgeToastSpace`) | Toast 아래 띄움 · Toast가 떠 있는 동안 비우는 높이 — 본문 아래(변수 목록이면 0) · 변수 탭 사이드바 안쪽 아래 여백(h + 하단 줄 40 — 상자 높이는 그대로) · 변수 탭 표 상자 안쪽 아래 여백(h)(ia-v4 §4.1b "자리" · §4.6 B.98 VB-D4) |
| `--vs-indent` | `ui.ts`(`renderSidebar`) | 변수 탭 사이드바 트리 줄의 들여쓰기(단마다 14 — ia-v4 §4.6 V-F1 VF-D3) |
| `--vf-name` · `--vf-val` | `ui.ts`(`sizeVarTables` · `tableColWidths`) | 변수 탭 표의 이름 열 · 값 열 폭(목록 폭에 따라 — ia-v4 §4.6 V-F1 "열 폭") |
| `--foot-h` | `ui.ts`(`syncFootShadow`) | 창 바닥에 고정된 아래 고정 줄의 높이 — 본문 아래 여백(ia-v4 §4.1b S3-D10). 변수 탭 목록이면 0(페이지가 스크롤하지 않고 표 상자가 하단 줄 위 끝 + 1에서 끝남 — ia-v4 §4.6 B.98 VB-D5) |
| `--vl-top` | `ui.ts`(`syncVarBox`) | 변수 탭 사이드바 · 표 상자 위 끝(위 1px 선 바로 아래 — 560 창 92). `.vl-split` · `.vl-main` 높이가 따른다(ia-v4 §4.6 B.98 VB-D5 · VB-D6) |
| `--vs-w` | `ui.html` `:root` · `body.is-large` | 변수 탭 사이드바 폭(작은 창 144 · 큰 창 160) — 사이드바 폭 · 경계선 x · 하단 줄 왼쪽 끝이 따른다(ia-v4 §4.6 V-F2 VF-D8) |
| `--app-bar-h` | `ui.html` `:root` | 하단 띠 높이 24(위 1px 선 포함 — B.135 PL-D10). 아래 고정 줄(`.sub-foot` · `.make-foot` · `.vf-create`) · 변수 목록 상자 · Toast 아래 띄움이 그 위에 선다 |

## 3. Design Tokens (최종 값)

### 3.1 Color

#### Global — Foundation (DS-D5 · 라이트 — DK-UI 뒤 Semantic이 가리키지 않음, 다크 Global은 §4.1)

| 토큰 | 값 | | 토큰 | 값 |
|---|---|---|---|---|
| `primary` | #111111 | | `success` | #16845B |
| `neutral-800` | #333333 | | `success-50` | #E8F3EF |
| `neutral-700` | #555555 | | `success-300` | #B9DACE |
| `neutral-500` | #999999 | | `warning` | #B7791F |
| `neutral-300` | #D9D9D9 | | `warning-50` | #F8F2E9 |
| `neutral-200` | #ECECEC | | `warning-300` | #E9D7BC |
| `neutral-100` | #F5F5F5 | | `error` | #D64545 |
| `white` | #FFFFFF | | `error-50` | #FBECEC |
| `black-a15` | rgba(0,0,0,.15) | | `error-300` | #F3C7C7 |
| `black-a30` | rgba(0,0,0,.3) | | | |

- 사용자가 준 Foundation 8색 + 상태색 3색이 기본이다. `-50` · `-300`은 상태색을 흰색에 10% · 30% 섞은 옅은 짝(알림 바탕 · 테두리용 — 지정 값이 없어 이 문서가 정함). `black-a*`는 견본 테두리 · 모달 막.

#### Semantic (다크 값 — ← Global 열은 §4.1 다크 Global. 표 밖의 `border-on-primary` · `state-error-hover`는 부록 D.3)

| 묶음 | 토큰 | ← Global | 쓰임 |
|---|---|---|---|
| Primary | `color-primary` | dark-blue | 주 실행 버튼 바탕 · 켠 스위치 · 진행 막대 · 고른 탭 표시 |
| | `color-primary-hover` | dark-blue-hover | 주 실행 버튼 hover · 누름 바탕 |
| | `color-primary-subtle` | dark-blue-50 | 고른 항목 · 강조 영역의 옅은 바탕 |
| | `color-text-on-primary` | white | 주 실행 버튼 위 글자 · 아이콘 |
| Secondary | `color-secondary-bg` | dark-bg | 보조 버튼 바탕 |
| | `color-secondary-border` | dark-border | 보조 버튼 테두리 |
| Background | `color-background-primary` | dark-bg | 플러그인 창 전체 바탕 |
| Surface | `color-surface-primary` | dark-bg | 카드 · 모달 · 메뉴처럼 바탕 위에 놓인 면 |
| | `color-surface-secondary` | dark-raised | 입력 칸 바탕 · 옅은 채움 · 트랙 · 보조 영역 |
| | `color-surface-selected` | dark-selected | 목록에서 고른 줄의 바탕 |
| | `color-surface-inverse` | dark-inverse | 툴팁 · 짙은 배지처럼 어두운 면 |
| Border | `color-border-default` | dark-border | 구분선 · 카드 · 입력 칸 기본 테두리 |
| | `color-border-strong` | dark-border-strong | hover한 입력 칸 · 체크박스 테두리 · 강조 구분선 |
| Text | `color-text-primary` | dark-text | 본문 · 제목 · 버튼 글자 |
| | `color-text-emphasis` | dark-text | 가장 중요한 글자 · 핵심 아이콘 · 고른 탭 · 고른 내비 글자 |
| | `color-text-secondary` | dark-text-2 | 보조 설명 · 목록 둘째 줄 · 라벨 |
| | `color-text-tertiary` | dark-text-3 | 자리 표시 글 · 비활성 · 장식 아이콘 **만** (⚠ DS-O1). 잠긴 체크박스의 체크 바탕 · 테두리에도 쓴다(흰 ✓가 보이는 같은 회색 — §6.2) |
| | `color-text-link` | dark-blue-text | 글자 링크 · 링크 버튼(밑줄로 구분) |
| | `color-text-inverse` | white | 어두운 면 · 오류 버튼 위 글자 |
| Success | `color-state-success` | dark-success | 완료 · 성공 글자와 아이콘 |
| | `color-state-success-solid` | dark-success-solid | 상태 숫자 원 성공 채움(흰 글자 — DK-D11) |
| | `color-state-success-subtle` | dark-success-50 | 성공 알림 바탕 |
| Warning | `color-state-warning` | dark-warning | 주의 글자와 아이콘 |
| | `color-state-warning-subtle` | dark-warning-50 | 주의 알림 바탕 |
| Error | `color-state-error` | dark-error | 오류 글자 · 오류 입력 칸 테두리 · 오류 진행 막대(삭제 버튼 바탕은 `-solid` — DK-D7) |
| | `color-state-error-subtle` | dark-error-50 | 오류 알림 바탕 |
| | `color-state-error-solid` | dark-error-solid | 삭제 버튼 바탕(흰 글자 — DK-D7) |
| | `color-state-error-border` | dark-error-300 | 오류 알림 상자 테두리(오류 입력 칸 테두리는 `color-state-error` — §6.2) |
| Information | `color-state-info` | dark-blue-text | 안내 글자와 아이콘(ⓘ 필수 — DS-D8) |
| | `color-state-info-subtle` | dark-blue-50 | 안내 알림 바탕 |
| | `color-state-info-border` | dark-blue-300 | 안내 알림 테두리 |
| Interactive | `color-tab-active-bg` · `color-tab-active-text` | white · dark-bg | 고른 탭 알약 바탕 · 글자(B.145 DK-D15) |
| Interactive | `color-interactive-hover` | dark-hover | 누를 수 있는 것을 hover할 때 바탕(B.145 DK-D14 — 창 바탕보다 두 단계 밝게) |
| | `color-interactive-focus` | dark-blue | 키보드 포커스 링 · 체크된 체크박스 · 고르개 테두리 |
| | `color-interactive-focus-hover` | dark-blue-text | 포커스 색 위 hover · 링크 hover |
| | `color-interactive-focus-subtle` | dark-blue-50 | 입력 칸 포커스의 옅은 띠 |
| Disabled | `color-disabled-bg` | dark-chip | 꺼진 · 잠긴 주 버튼 · 삭제 버튼 바탕 · 테두리(DK-D6) |
| Overlay | `color-overlay` | black-a50 | 모달 뒤를 가리는 막 |

#### Component 색 (15)

| 토큰 | ← Global | 쓰임 |
|---|---|---|
| `chip-value-bg` | dark-chip | 변수 칩 값 칸 바탕(짙음) |
| `chip-value-text` | dark-text-2 | 변수 칩 값 칸 글자 |
| `chip-alias-text` | dark-blue-text | 변수 칩 별칭 칸 글자 |
| `swatch-border` | dark-text | 목록 줄 색 동그라미 테두리(V-D5) |
| `swatch-outline` | white-a15 | 사용자 색 견본의 옅은 테두리 |
| `checker-color` | dark-border-strong | 투명 무늬(체커) 칸 |
| `nav-selected-badge-bg` | dark-blue | 고른 사이드 항목의 개수 배지 바탕(V-D5) |
| `toggle-knob` | white | 스위치 손잡이(DK-D8) |
| `picker-handle` | white | 변수 탭 색 고르개 손잡이 고리(DK-D8) |
| `mk-mark-bg` | dark-chip | 선택 탭 만들기 카드 숫자 줄 앞 칩 바탕(ia-v4 §2.10 DK-S7) |
| `dk-light-bg` · `dk-light-text` · `dk-light-outline` | neutral-100 · neutral-800 · black-a15 | 다크 비교 Light 열 띠 · 글 · Light 칸 견본 테두리(DK-D10) |
| `dk-dark-bg` · `dk-dark-text` | dark-inverse · white | 다크 비교 Dark 열 띠 · 글(DK-D10) |

- 쓰는 곳이 없어진 `--beta` · `--beta-subtle`(S-1b에서 지움)은 토큰으로 만들지 않는다.
- 사용자 데이터 색(변수 값 · 견본 · 팔레트)은 토큰이 아니다(§8-2 예외).

### 3.2 Typography

| 토큰 | 값 |
|---|---|
| `font-family-sans` | "Pretendard", "Inter", -apple-system, "Segoe UI", "Apple SD Gothic Neo", sans-serif (DK-D4 — Pretendard 400 · 700 내장) |
| `font-family-mono` | ui-monospace, "SF Mono", Menlo, monospace |
| `font-size-xs` · `-sm` · `-md` · `-lg` · `-xl` | 10 · 11 · 12 · 13 · 16px |
| `font-weight-regular` · `-medium` · `-semibold` · `-bold` | 400 · **400** · **700** · 700 (DK-D4 — 넣은 굵기가 둘이라 500 → 400, 600 → 700. 이름은 그대로) |
| `line-height-none` · `-tight` · `-snug` · `-normal` | 1 · 1.25 · 1.4 · 1.5 (배수 — 자식이 배수로 물려받음) |
| `line-height-xs` · `-sm` · `-md` | 12px · 14px · 16px (작은 글자를 줄 높이에 딱 맞출 때) |
| `letter-spacing-tight` · `-normal` | -0.1px · 0 |

**글자 묶음(DS-2부터 컴포넌트가 씀 — DS-1은 원재료 토큰으로 1:1 옮김)**

| 계층 | 토큰 | 굵기 / 크기 / 줄 높이 | 쓰임 |
|---|---|---|---|
| Display | `text-display` | 700 / 16 / 1.5 (DK-D4) | 빈 화면 · 완료 화면 큰 제목(창에 하나). 선택 탭 첫 화면 맨 위 카드 제목은 DK-UI 뒤 `text-heading`(ia-v4 §2.10 DK-S2) |
| Heading | `text-heading` | 700 / 13 / 1.5 | 하위 화면 제목 · 모달 제목 |
| | `text-heading-sm` | 700 / 12 / 1.4 | 카드 제목 · 묶음 머리 |
| Body | `text-body` | 400 / 12 / 1.5 | 본문 문장(기본 — `body`) |
| | `text-body-sm` | 400 / 11 / 1.4 | 보조 설명 · 목록 둘째 줄 · 툴팁 |
| Label | `text-label` | 700 / 12 / 1 | 버튼 · 탭 · 입력 라벨 |
| | `text-label-sm` | 700 / 11 / 1 | 작은 버튼 · 표 머리 |
| Caption | `text-caption` | 700 / 10 / 14px | 배지 · 개수 |
| (코드) | `text-mono` | 400 / 11 / 1.4 mono | 값 · 이름 · 코드 |

- 제목(`text-display` · `text-heading`)은 `letter-spacing-tight`, 나머지 0. 제목을 크게 키우지 않는다(최대 16px — DS-D5).
- 글자 묶음 토큰은 CSS `font` 한 줄 값이다(`font: var(--text-body)`). DS-1에서 `font:` 한 줄 직접 값은 같은 값의 원재료 토큰으로 바꾼다(예: `font: var(--font-weight-bold) var(--font-size-xs)/var(--line-height-sm) var(--font-family-sans)`) — 굵기 · 줄 높이가 바뀌지 않게.

### 3.3 Spacing

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `space-0-5` | 2px | 아이콘–글자 사이 · 칩 · 배지 안쪽 · 작은 붙임 |
| `space-1` | 4px | 붙은 요소 사이 · 작은 컨트롤 안쪽 |
| `space-2` | 8px | 한 줄 안 요소 사이(기본 gap) · 컨트롤 안쪽 |
| `space-3` | 12px | 카드 안쪽 · 창 양옆 여백 · 버튼 좌우 안쪽 |
| `space-4` | 16px | 묶음 사이 · 모달 안쪽 |
| `space-5` | 20px | 큰 묶음 사이 |
| `space-6` | 24px | 절 사이 |
| `space-8` | 32px | 빈 상태 위아래 |
| `space-10` | 40px | 빈 상태 · 모달 바깥 위 여백 |

- `padding*` · `margin*` · `gap` · `row-gap` · `column-gap`은 이 토큰 · Component 치수 토큰(§3.8) · `0` · `auto` · `-1px`(테두리 겹치기)만 쓴다. 그 밖의 음수는 `calc(-1 * var(--space-…))`.
- 옮길 때 값 맞추는 법은 옛 부록 A.3(DS-1에서 끝남 — 위 머리말).

### 3.4 Radius (DS-D9)

| 토큰 | 값 | 쓰는 컴포넌트 |
|---|---|---|
| `radius-none` | 0 | 구분선 줄 · Table · List Item |
| `radius-xs` | 4px | 16px 이하 작은 요소 — Checkbox · 색 견본 · Badge · 코드 조각 |
| `radius-small` | 6px | Button · Icon Button · Input · Textarea · Select · Search Field · Tab · Navigation Item · Tooltip |
| `radius-medium` | 8px | Card · 메뉴 · 고르개 · Alert 상자 |
| `radius-large` | 10px | Modal · Confirm Dialog(Toast는 DS-3b 뒤 `radius-small`) |
| `radius-full` | 9999px | Tag(칩) · 알약 · Toggle · Radio · 동그라미 견본 · 진행 막대 |

`border-radius`는 이 토큰 · `0` · `inherit`만.

### 3.5 Border · Shadow · Focus

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `border-width-medium` | 1.5px | 고른 견본 · 강조 테두리 |
| `border-width-thick` | 2px | 포커스 링 · 고른 밑줄 · 진행 돌기 |
| `focus-ring-default` | `0 0 0 2px {color.background-primary}, 0 0 0 4px {color.interactive-focus}` | 버튼 · 탭 · 체크 등 누르는 것의 `:focus-visible` |
| `focus-ring-field` | `0 0 0 3px {color.interactive-focus-subtle}` | 입력 칸 포커스 띠(테두리 색 `color-interactive-focus`는 각 규칙에서 따로 바꿈) |
| `elevation-0` | none | 바탕에 붙은 것 |
| `elevation-1` | `0 1px 1.5px rgba(0,0,0,.3)` | 주 버튼 · 고른 세그먼트 탭 |
| `elevation-2` | `0 1px 2px rgba(0,0,0,.35), 0 2px 6px rgba(0,0,0,.3)` | 메뉴 · 툴팁 · 고르개 · Toast |
| `elevation-3` | `0 8px 24px rgba(0,0,0,.5)` | Modal · Confirm Dialog |
| `elevation-sticky` | `0 -2px 8px rgba(0,0,0,.35)` | 하위 화면 아래 고정 줄(Bottom Action Bar) — **그 아래로 내용이 깔릴 때만**(DS-3a — ia-v4 §4.1b S3-D10). 위 1px 선은 늘 |
| `toggle-knob-shadow` | `0 1px 1px rgba(0,0,0,.2)` | Toggle 손잡이(Component) |

- 테두리 굵기(`border*`의 굵기)는 `0` · `1px` · 토큰만. 1px는 머리카락 선이라 직접 쓴다.
- `box-shadow` · `outline`은 `none` · `0` · `1px` · `inset` · `solid` · `inherit` · 토큰만(예: `inset 0 0 0 var(--border-width-medium) var(--color-interactive-focus)`, `outline: var(--border-width-thick) solid var(--color-interactive-focus)`).
- 그림자는 떠 있는 것(메뉴 · 툴팁 · 모달)에만. **카드에는 그림자를 쓰지 않는다**(DS-D5 — ② 단계에서 카드의 `elevation-1`을 뺀다, 옛 부록 A.4).

### 3.6 Size

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `size-control-sm` · `-md` · `-lg` | 24 · 28 · 32px | Button · Icon Button · Input · Select · Search Field 높이 |
| `size-icon-sm` · `-md` · `-lg` | 12 · 16 · 20px | 아이콘(선 굵기 1.5px로 통일 — DS-2) |
| `size-checkbox` | 14px | Checkbox · Radio |
| `size-toggle-w` × `size-toggle-h` | 28 × 16px | Toggle 트랙 |
| `size-avatar-sm` · `-md` | 16 · 24px | 사람 · 파일 표시(지금 쓰는 곳 없음 — 모음 화면에서만) |
| `size-modal-sm` · `-md` | 320 · 400px | Modal 너비(창이 좁으면 `100% - 2 × space-4`까지) |
| `size-header` | 40px | Plugin Header · Page Header |
| `size-nav` | 36px | 밑줄형 Tab(`.ds-tab`) · Navigation(`.ds-navbar`) |
| `size-tabs-bar` | 47px | 맨 위 탭 줄 띠(`.tabs` — Figma Plugin/Tabs 179:1087, DK-D12 · ia-v4 §4.1b S3-D20 · §8) |
| `size-action-bar` | 52px | Bottom Action Bar |
| `size-compact` | 26px | 촘촘한 칸 높이 — 알약 · 편집 팝업 칸 · 목록 머리 검색(ia-v4 §8 "검색 26") · 색 입력 (표 아래) |
| `size-hit-min` | 24px | 누르는 곳 최소(ia-v3 §2.10) |

- 버튼 · 입력의 높이는 **`height`로** 정한다(`height: var(--size-control-md)`, 좌우 `padding`만, 위아래 0). 지금처럼 위아래 padding + 줄 높이로 높이를 만들지 않는다.
  - 높이는 **기본 `button` 규칙과 한 줄 입력(`input[type=text]` · `input[type=number]` · `select`)에만** 준다. `textarea`는 높이를 주지 않는다.
  - 아래 버튼은 글자 안에 놓이거나 자기 모양이 있어 `height: auto`로 지금 높이를 지킨다: `button.link` · `button.link-btn`(`.sel-diff` 안 포함 — 24 이하) · `.step-chip` · `.ctx-menu button` · `.var-use` · `.ed-copy`. 작은 한 줄 입력 `.ts-edit input`(텍스트 스타일 편집 줄, 지금 약 21) · `select.r-role`(색 목록 역할 고르개, 지금 약 24)도 `height: auto`로 둔다(위아래 padding 3 → 4는 A.3대로 받아들여 약 2px 커짐). 자기 `height`를 이미 정한 버튼 · 칸(`.bv-switch` · `.mk-row button` · `.tr-edit` 22 · `.subtab` 32 등)은 맞는 크기 토큰이 있으면 토큰으로, 없으면 그 값 그대로(너비 · 높이는 검사 밖 — §3.6 마지막 줄).
  - 탭: `.tabs`는 창 위 · 좌우에 붙은 띠 — `min-height: var(--size-tabs-bar)`(47 — DK-D12) · 안쪽 왼쪽 `space-2` · 오른쪽 10(DK-D12 — 전에는 44 · 좌우 `space-3`) · 아래 1px 선(DS-3c S3-D20 — 전에는 `size-nav` 36 둥근 상자 · 안쪽 `space-0-5`), `.tab-btn`은 `height: var(--size-control-sm)`(24 — 지금과 같음), `.tab-min` 28은 `size-control-md`.
- **26px 칸**은 모두 `size-compact`로 한다(28로 올리지 않음 — 옆 줄과 맞춘 값이라): `.vp-pill .vp-item` · `.make-opts` · `.ed-field`(min-height) · `.ed-go` · `.ed-type` · `.list-head .search-box input` · `input[type="color"]`, 그리고 그 칸과 줄을 맞춘 `line-height: 26px`(`.ed-dl dt` · `dd.ed-plain`).
- 너비 · 높이의 다른 px(열 폭 88 · 견본 14 등)는 검사하지 않는다 — DS-2에서 컴포넌트로 옮길 때 정한다.

### 3.7 Motion · 겹침 · 투명도

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `motion-duration-fast` | 120ms | hover · 펼침 · 손잡이 이동 (지금 .1s · .12s) |
| `motion-duration-spin` | 900ms | 돌기 한 바퀴 (지금 .9s · 1s) |
| `motion-duration-highlight` | 1500ms | 잠깐 강조(`color-state-success-subtle` 바탕 — hover 바탕과 다른 색)가 원래 바탕으로 돌아가는 시간 — 변수 탭 [변수 보기] 도착 줄(DS-3a — ia-v4 §4.1b S3-D9). `prefers-reduced-motion: reduce`면 강조 없음 |
| `z-below` | -1 | 그림 뒤에 까는 장식 |
| `z-raised` | 1 | 붙는 카드 머리 · 도구 줄 |
| `z-sticky` | 2 | 붙는 목록 머리 · 아래 실행 줄(`.vl-head` · `.make-foot`) |
| `z-sticky-top` | 3 | 탭 줄 · 목록 머리(`#varList .list-head`) |
| `z-fixed` | 20 | 창 바닥 상태 줄 · 고르개 펼침 |
| `z-popover` | 30 | 고정 툴팁(`#uiTip`) |
| `z-modal` | 40 | 모달 막 |
| `z-menu` | 50 | ⋯ 메뉴(`.ctx-menu`) |
| `z-tooltip` | 60 | 표 툴팁(`.vt-tip`) · Toast |
| `opacity-disabled` | .5 | `:disabled` 버튼 · 꺼진 스위치 — 흐리되 읽힘(DS-D5 "과하게 흐리지 않게") |

- 투명도는 `opacity-disabled`만 토큰이다. 그 밖의 `opacity`는 검사하지 않는다.

### 3.8 Component 치수 (사용자 결정 숫자 — §1-9)

| 토큰 | 값 | 출처 |
|---|---|---|
| `tree-content-x` | 21px | 변수 탭 · 이름 정리 여러 단 트리 내용 x(V-D6 · TR-D7) |
| `tree-indent` | 9px | 단마다 들여쓰기(V-D6 · TR-D7) |
| `tree-line-x` | 12px | 세로 선 x(V-D6) |
| `list-row-pad-x` | 2px | 카드 안 목록 줄 · 건너뛴 곳 줄 글 왼쪽(ia-v4 §2.8 · TR-D13) |
| `list-row-pad-y` | 6px | 카드 안 목록 줄 위아래(ia-v4 §2.8) |
| `pill-gap` | 6px | 알약 줄 사이(V-D5) |
| `nav-item-gap` | 3px | 사이드바 항목 안 사이(V-D5 "항목 28 · 좌우 8 · 사이 3") |
| `pill-font-size` | 11.5px | 알약 글자(ia-v4 §8) |

- `src/treeList.ts`의 `21 + 9(n − 1)` · `12 + 9k` 계산은 같은 숫자를 쓴다. DS-1은 그 숫자를 바꾸지 않는다(TS의 계산된 위치 px는 검사 예외 — §8-2). CSS의 세로 선 위치(`.vt-grp.has-bar::before { left: 12px }`)는 `var(--tree-line-x)`로 바꾼다. 두 곳의 숫자가 같은지는 테스트가 확인한다(§8-7).
- V-D5 "목록 줄 위아래 6"(`.vt-row` padding)은 줄 높이 32가 고정이라 화면 차이가 없다 — A.3 규칙대로 옮겨도 된다(이 표에 넣지 않음).
- ia-v4 §8의 V-D4("11px 이상 이미 정한 크기는 그대로")는 V PR 범위의 결정이었다. DS-1의 글자 크기 맞추기(A.3-4)는 이 문서의 결정(DS-D5 "위계는 크기 · 굵기로, 단계 통일")을 따르고, 사용자가 숫자로 정한 알약 11.5만 §3.8로 지킨다.

## 4. 테마 — 다크 고정 (DK-UI · 2026-12-02 사용자 결정)

> 기준: Figma 파일 「색 시스템 · 편집 프레임」(node 178:1169)의 플러그인 화면 · 라이브러리(`Plugin/Button` · `Plugin/Switch` · `Plugin/Checkbox` · `Plugin/Tabs`). 그 프레임이 쓰는 플러그인 색은 6가지다(아래 "확인값"). 프레임에 없는 상태(hover · 고른 줄 · 상태색 등)는 이 문서가 정한 **추정값**이다 — 실기에서 어색하면 값만 바꾼다.

| 번호 | 결정 |
|---|---|
| DK-D1 | **다크 고정.** 라이트 전환 UI는 없다(범위 밖). `src/ui.html` `:root`의 `color-scheme`은 `dark`. 라이트 Foundation Global(§3.1 위 표)은 원본에 남기되 Semantic이 가리키지 않는다(나중 라이트 모드용). |
| DK-D2 | **색은 화면 코드에 새로 쓰지 않는다**(§2.1 · 원칙 1–4). 바탕은 Semantic이 가리키는 Global만 바꾸는 것이고, 토큰만으로 안 맞는 곳(DK-D5–DK-D11 · ia-v4 §2.10 DK-S1–DK-S7)만 CSS를 고친다. 새 역할이 필요하면 Semantic · Component 토큰을 더한다. |
| DK-D3 | **주 버튼 = Figma 파랑 #0C8CE9 + 흰 글자**(대비 3.53:1 — 열린 결함 DS-O6, 대비 검사 예외). 같은 파랑이 켠 스위치 · 체크 · 포커스 · 고른 탭 표시 · 진행 막대다. |
| DK-D4 | **글꼴 Pretendard, 굵기 둘(400 · 700)을 `ui.html`에 넣는다**(네트워크 없음 — `manifest.json` `networkAccess: none`). `font-weight-medium`(500)은 400, `font-weight-semibold`(600)은 700으로 값을 바꾼다 — **토큰 이름은 그대로**(쓰는 곳 — 화면 코드 38곳 · 토큰 안 참조 5곳 — 을 고치지 않게. 이름과 값이 어긋나는 것은 알고 둔다). 글자 크기 · 줄 높이 · 고정폭 글꼴(`font-family-mono`)은 그대로. |
| DK-D5 | **탭 줄 = Figma `Plugin/Tabs`(179:1087) 그대로**(2026-12-02 사용자 요청 "header 부분을 Figma와 동일하게" — DK-D12에 치수). 탭 줄 바탕 = 창 바탕(`color-background-primary`), 아래 1px `color-border-default`. 탭 단추는 바탕 · 그림자 · 둥근 칸 없이 글자만 — 고른 탭 `color-text-primary` 굵게(700), 나머지 `color-text-secondary`(#B3B3B3 — Figma `color/gray/150`) 보통(400), hover는 `color-text-primary`(바탕 없음). **→ B.145 DK-D15: 고른 탭은 흰 알약, 나머지 hover는 알약 바탕.** |
| DK-D12 | **탭 줄 치수 · 오른쪽 아이콘**(Figma 179:1087): 높이 47 · 안쪽 왼쪽 `space-2`(8) · 오른쪽 10(`space-2` + `space-0-5`). 탭 단추 높이 30 · 안쪽 왼쪽 `space-2`(8) · 오른쪽 `space-8`(32) · 글자 `font-size-lg`(13) / 줄 높이 `line-height-snug`(≈18) · 단추 사이 `space-0-5`(2)(**→ B.145 DK-D15: 좌우 12 같게 · 사이 4 · 알약**). 오른쪽 아이콘 넷(왼쪽부터): **[창 크게 · 작게]**(`maximize-2` · `minimize-2` — 지금 기능) · **[설정]**(아이콘 `settings` 톱니 → `sliders-horizontal` — Figma `Icon/sliders`) · **[내보내기]**(새 자리 — 아이콘 `external-link`(Figma `Icon/external`), 누르면 지금 변수 탭 ⋯ 메뉴의 "코드로 내보내기…"와 같은 팝업(`openExportPopup`), 이름 · 툴팁 "코드로 내보내기") · **[최소화]**(`minus` — Figma 시안은 Figma 창 제목 줄에 그렸지만 플러그인은 그 줄을 그릴 수 없어 탭 줄 맨 끝에 둔다, 2026-12-02 사용자 결정). 아이콘은 16 · `color-text-primary`, 누르는 곳은 24×24(`size-control-sm` — ia-v3 §2 10번 접근성 24 규칙) · 단추 사이 0이라 아이콘 사이가 Figma와 같은 8로 보인다. hover 바탕 `color-interactive-hover`. **변수 탭 머리 줄 [⋯](`#btnVarMore`)는 없앤다** — 항목이 "코드로 내보내기…" 하나뿐이었고 그 일을 탭 줄 [내보내기]가 맡는다(2026-12-02 사용자 결정 "변수 리스트에서 내보내기 버튼이 따로 노출되지 않아야 한다"). 머리 줄은 검색 · [안 쓰는 변수 찾기]만 남고, i18n `list.moreTip` · `list.menuExport`와 `openMoreMenu`를 지운다. **→ ia-v4 §2.13 B.119 EX-D1 · EX-D2(2026-12-17): 탭 줄 [내보내기]는 없애고 변수 탭 머리 줄(검색 뒤 · [안 쓰는 변수 찾기] 앞, 아이콘 `download`)로 옮긴다 — 탭 줄 오른쪽은 셋.** |
| DK-D13 | **설정 화면에 ← 단추가 없다**(2026-12-03 실기 — 사용자 "설정은 이전 화면이 없다" · "←만 없애기"). 설정은 탭 밖 화면이라 앞 화면이 없다 — 머리는 제목 "설정"만. 나가기: 탭 누름 · Esc · 탭 줄 [설정]을 다시 누름(설정을 연 탭으로). [설정]은 켜고 끄는 단추(`aria-pressed` — 설정 중 `true`), 누른 뒤 포커스는 단추에 그대로. `#btnSettingsBack`을 지운다. |
| DK-D6 | **꺼진 · 잠긴 주 버튼 · 삭제 버튼**(바탕은 Figma `style=Disabled`): 바탕 · 테두리 `color-disabled-bg`(남색 #394360), 글자 `color-text-tertiary`(#898989 — 남색 위 2.8:1. 2026-12-02 사용자 결정: Figma의 밝은 회색 글자 대신 흐린 글자로 "잠김이 흐려 보인다"(ia-v3 §2.3 · B.23)를 지킨다). 보조 · 고스트 버튼의 꺼짐은 지금 그대로(글자 tertiary). |
| DK-D7 | **삭제 버튼 바탕 = 새 토큰 `color-state-error-solid`**(#C13E3E — 흰 글자 5.22:1) · hover는 있던 `color-state-error-hover`(값 #A83636 — 흰 글자 6.47:1). 오류 **글자**(`color-state-error` #F0706A)와 나눈다 — 밝은 오류 글자색에 흰 글자를 얹으면 읽기 어렵다. |
| DK-D8 | **손잡이는 흰색 — 새 Component 토큰 `toggle-knob`(스위치 `.ds-toggle` · `.bv-switch` 손잡이) · `picker-handle`(변수 탭 색 고르개 `.vf-cp-sv > i` · `.vf-cp-hue > i` · `.vf-cp-al > i`의 테두리 고리)**. 지금은 `color-surface-primary`라 다크에서 #2C2C2C가 되어 트랙 · 어두운 색 면에서 사라진다. 꺼진 트랙은 `color-border-strong`(#555555) 그대로. |
| DK-D9 | **그림자는 검정 기준으로 진하게**(§3.5 값): 어두운 바탕에서 옅은 그림자가 보이지 않아서. |
| DK-D10 | **어두운 면(`color-surface-inverse` #1E1E1E)은 창 바탕과 1.19:1이라 구분 용도로 쓰지 않는다**(2026-12-02 사용자 결정). 툴팁(`.ds-tip` · `.vt-tip` 등)은 그대로 #1E1E1E(그림자로 떠 보임 — Figma 자체 툴팁 톤). **진한 배지 `.ds-badge--solid` · `--dot` 기본(연결 트리 "N" `.bv-new` · 최소화 숫자 원)은 `color-primary` 바탕 + `color-text-on-primary`**(DS-O6과 같은 짝). **도구 › 다크 모드 비교(§6.4 Dark Compare Row)는 새 Component 토큰**: Light 열 머리 · 칸 = `dk-light-bg`(#F5F5F5 — `global.neutral-100`) 띠 + 글 `dk-light-text`(#333333 — `global.neutral-800`) · Light 칸 견본 테두리 `dk-light-outline`(`global.black-a15` — 흰 15% `swatch-outline`은 밝은 띠에서 사라짐), Dark 열 머리 · 칸 = `dk-dark-bg`(#1E1E1E — `global.dark-inverse`) 띠 + 글 `dk-dark-text`(흰색). 두 기둥이 창 바탕과 12.8:1 · 1.19:1로 갈려 Light / Dark가 바로 구분된다(2026-12-01 "구분이 안 됨" 지시 유지). |
| DK-D11 | **상태 숫자 원(`.ds-badge--dot.ds-badge--success` · `--error` — 최소화 배지)의 채움은 진한 색**: 성공 `color-state-success-solid`(새 Semantic → `global.dark-success-solid` #1F7A50 — 흰 글자 5.31:1), 오류 `color-state-error-solid`(DK-D7). 밝은 상태 글자색(#4CC38A 2.22:1 · #F0706A 2.90:1)에 흰 글자를 얹지 않는다. |
| DK-D14 | **hover 바탕을 더 밝게**(B.145, 2026-12-23 사용자 「B」): `color-interactive-hover`를 `dark-raised` #383838에서 새 Global `dark-hover` #444444로 옮긴다 — 창 바탕 #2C2C2C 위에서 차이가 작아 잘 안 보였다. 고른 줄(`color-surface-selected` → `dark-selected`)은 #404040 → #4A4A4A로 올려 **바탕 #2C2C2C < 입력 칸 #383838 < hover #444444 < 고른 줄 #4A4A4A** 순서를 지킨다(Q1 사용자 A — hover가 고른 줄보다 밝으면 고름이 덜 보임). 토큰을 쓰는 모든 곳(도구 목록 · 변수 목록 · 트리 · 메뉴 · 단추 · 사이드바 · 돌기 테두리 · 지난 단계 원)이 함께 바뀐다. 함께 고치는 것 셋: ① **별칭 고르개 후보 줄 `.ed-opt:hover` · 쓰임 범위 줄 `.ed-scopes .ed-srow:hover`**는 지금 `color-surface-secondary`(#383838)라 → `color-interactive-hover`로 옮긴다(같이 밝아지게). ② **고른 것 위에 마우스를 올려도 고른 바탕 그대로** — `.ds-navitem[aria-current/aria-selected]` · `button.cg-quick[aria-pressed="true"]`는 지금 hover 규칙이 이겨 #444로 어두워지므로, 고름 선택자에 `:hover`도 붙여 #4A4A4A를 지킨다(`.vs-item` · `.ds-li` · `.var-use` · `.ed-opt`는 이미 고름이 이김). ③ **고른 줄 위 보조 글자는 `color-text-primary`** — `color-text-secondary` #B3B3B3은 #4A4A4A 위 4.23:1로 4.5:1 아래라, 고른 줄 안의 `.ed-opt[aria-selected="true"] .ed-oval`(별칭 고르개 값 — `.ed-ov`는 쓰지 않는 옛 선택자) · `.ds-li__sub`(목록 보조 글)는 고른 동안 흰 글자(8.86:1)로 바꾼다. hover #444 위 `-secondary`는 4.65:1로 기준을 넘는다. 받아들이는 것: hover 바탕 #444444가 `dark-border` #444444와 같아 hover한 줄의 아래 구분선 · 기본(Secondary) 단추 테두리 · hover한 트리 줄 안 꺼진 칩(`.tr.off .bv-val/.bv-var`) 테두리가 바탕에 묻힌다(면 전체가 밝아져 위치는 보임). 링크 글자 #5CB2F2는 hover #444 위 4.22:1 — hover는 잠깐인 상태라 받아들인다. 그 밖의 화면 코드 · 클래스는 바꾸지 않는다. |
| DK-D15 | **고른 탭 = 흰 알약**(B.145 ①, 2026-12-23 사용자 「응」 — Fountn 참고. DK-D5의 "글자만" 고른 탭을 바꾼다): 탭 단추 `.tab-btn` 안쪽 좌우 `space-3`(12) 같게 · 높이 30 그대로 · `radius-full` · 단추 사이 `space-1`(4). 고른 탭(`.active`) 바탕 `color-tab-active-bg`(새 Semantic → `global.white` #FFFFFF) · 글자 `color-tab-active-text`(새 Semantic → `global.dark-bg` #2C2C2C — 대비 14.4:1) · 굵게(700). 나머지는 지금처럼 `color-text-secondary` 보통(400) · 바탕 없음, hover는 글자 `color-text-primary` + 바탕 `color-interactive-hover`(알약 모양 — DK-D14). 고른 탭 hover · 누름도 바탕 · 글자 그대로(지금 `.tab-btn:hover` · 공통 `button:active`가 `.tab-btn.active`를 이기므로 hover 규칙에 `:not(.active)`를 붙이고 `.tab-btn.active:hover:not(:disabled):not([aria-disabled="true"])` · 같은 꼴의 `:active`(0,5,0 — 공통 `button:hover` 0,3,1을 이기도록, `.mk-tabs` 893과 같은 꼴)에도 흰 알약을 적는다). 안쪽 탭(`.mk-tabs` — 변수 만들기 · 상세)은 고른 알약이 파랑(DK-D3) 그대로다 — 맨 위 탭(화면 바꾸기)은 흰색, 안쪽 탭(종류 고르기)은 파랑으로 층을 나눈다(정한 것). `.mk-tabs` hover 바탕은 지금 `color-surface-secondary`라 DK-D14 ①과 같이 `color-interactive-hover`로 옮긴다. 탭 줄 높이 47 · 아래 1px 선 · 오른쪽 아이콘 셋(DK-D12)은 그대로. 탭 이름 · 개수 · 접근성(`role="tab"` · `aria-selected`)은 바꾸지 않는다. 스토어 이미지(커뮤니티 캐러셀)는 탭이 보이므로 다시 찍어야 한다. |
| DK-D16 | **도구 목록 아이콘 = 옅은 칸 안에**(B.145 ③, 2026-12-23 사용자 「응」 — Fountn 참고): `.tool-row`의 `.tool-ic`를 28×28 칸(바탕 `color-surface-secondary` #383838 · `radius-small` 6 · 테두리 없음)으로, 아이콘 16 · `color-text-primary` 가운데. 칸은 아이콘 받침이지 카드가 아니다(테두리 · 그림자 · 안에 다른 것 없음 — 카드 안 카드 규칙 해당 없음). 줄 높이 52 · 글자 · 🔒 · 배지 · `chevron-right` 자리는 그대로, 아이콘 칸 너비 24 → 28만큼 글자가 4 오른쪽으로 간다. hover한 줄(#444444) 위에서도 칸은 #383838 그대로(칸이 살짝 어둡게 보임 — 정한 것). 도구 목록에만 쓰고 다른 목록 아이콘은 바꾸지 않는다. |

### 4.1 다크 Global (확인값 · 추정값)

| 토큰 | 값 | 출처 | 쓰는 Semantic · Component |
|---|---|---|---|
| `dark-bg` | #2C2C2C | 확인(`color/gray/1000`) | background-primary · surface-primary · secondary-bg |
| `dark-border` | #444444 | 확인(`color/gray/800`) | border-default · secondary-border |
| `dark-text` | #FFFFFF | 확인(`color/gray/0`) | text-primary · text-emphasis · swatch-border |
| `dark-text-2` | #B3B3B3 | 확인(`color/gray/150`) | text-secondary · chip-value-text |
| `dark-text-3` | #898989 | 확인(`color/gray/400`) | text-tertiary |
| `dark-blue` | #0C8CE9 | 확인(`color/Blue/500`) | primary · interactive-focus · nav-selected-badge-bg |
| `dark-chip` | #394360 | 확인(`color/Blue/1000`) | chip-value-bg · disabled-bg · mk-mark-bg |
| `dark-raised` | #383838 | 추정 | surface-secondary |
| `dark-hover` | #444444 | 추정(B.145 DK-D14) | interactive-hover |
| `dark-selected` | #4A4A4A | 추정(B.145 DK-D14 — #404040에서 올림) | surface-selected |
| `dark-inverse` | #1E1E1E | 추정 | surface-inverse(툴팁 — 글자는 흰색 그대로) · dk-dark-bg (DK-D10) |
| `dark-border-strong` | #555555 | 추정 | border-strong · checker-color(투명 무늬 칸 — 바탕 `color-surface-primary` #2C2C2C와 어두운 바둑판이 된다. 정한 것) |
| `dark-blue-hover` | #0A7AD0 | 추정 | primary-hover |
| `dark-blue-text` | #5CB2F2 | 추정(바탕 대비 6.1:1) | text-link · state-info · interactive-focus-hover · chip-alias-text |
| `dark-blue-50` · `dark-blue-300` | #1E3447 · #2C5578 | 추정 | primary-subtle · state-info-subtle · interactive-focus-subtle / state-info-border |
| `dark-success` · `-50` · `-300` | #4CC38A · #1F3A2E · #2F5A46 | 추정(6.3:1) | state-success · -subtle / (테두리 예약) |
| `dark-success-solid` | #1F7A50 | 추정(흰 글자 5.31:1) | state-success-solid (DK-D11) |
| `dark-warning` · `-50` · `-300` | #E5A73B · #3D3220 · #5C4A2A | 추정(6.6:1) | state-warning · -subtle |
| `dark-error` · `-50` · `-300` | #F0706A · #45282A · #6B3A3C | 추정(4.8:1) | state-error · -subtle · -border |
| `dark-error-solid` · `dark-error-hover` | #C13E3E · #A83636 | 추정(흰 글자 5.22:1 · 6.47:1) | state-error-solid · state-error-hover (DK-D7) |
| `white-a15` | rgba(255,255,255,.15) | 추정 | swatch-outline(사용자 색 견본 테두리) |
| `black-a50` | rgba(0,0,0,.5) | 추정 | overlay |

- `text-on-primary` · `text-inverse` · `toggle-knob` · `picker-handle` · `dk-dark-text`는 `white`(#FFFFFF). `dk-light-bg` · `dk-light-text`는 라이트 Global `neutral-100` · `neutral-800`을 가리킨다.
- 원본에 있던 `dark-error-btn` · `dark-checker`(1단계 작업 중 값)는 지운다 — `checker-color`는 `dark-border-strong`, `dark-error-hover`는 #A83636(B.66).
- 고른 세그먼트(`.ds-seg__item[aria-selected]` · `.vf-cp-tabs .on` — `color-surface-primary`)는 트랙(`color-surface-secondary` #383838)보다 어둡다 — 라이트와 반대로 "파인 칸"으로 보이는 것은 받아들인다(글자 굵기 · 색으로 고름이 보임).
- 사용자 데이터 색(견본 · 팔레트 · 변수 값)은 토큰이 아니라 그대로다(§3.1).

### 4.2 글꼴 넣기 (DK-D4)

- 파일: `pretendard` npm 꾸러미 1.3.9(OFL-1.1)의 `dist/web/static/woff2-subset/Pretendard-Regular.subset.woff2`(267,096바이트) · `Pretendard-Bold.subset.woff2`(270,784바이트)를 `src/ui/fonts/`에 두고 라이선스 원문 `OFL.txt`를 함께 둔다(KS X 1001 한글 2,350자 + 라틴 — 그 밖의 글자는 다음 글꼴로).
- `build.mjs`가 두 파일을 base64 `data:font/woff2` URI로 바꿔 `@font-face`(family `Pretendard`, weight 400 · 700, `font-display: block`) 두 개를 `src/ui.html` `<style>` 맨 앞의 새 자리 표시 `/* @font-face */`에 넣는다(`:root` 밖 — `/* @design-tokens */`는 `:root` 안이라 쓸 수 없다). `dist/ui.html` 크기 약 0.69MB(694,236바이트) → 약 1.41MB(base64 두 파일 약 718KB 더함 — 계산). `assembleHtml`은 모음 화면(`gallery.html`)에도 쓰므로 `/* @font-face */` 자리는 **없으면 건너뛰는 자리**로 둔다(모음 화면은 글꼴 없이 다음 글꼴로 — `npm run gallery`가 깨지지 않게).
- `font-family-sans` = `"Pretendard", "Inter", -apple-system, "Segoe UI", "Apple SD Gothic Neo", sans-serif`.
- 검사(§8-1)의 "직접 값 금지"는 `@font-face` 블록(빌드가 넣음 · 원본 `ui.html`에 없음)에 해당하지 않는다.

### 4.3 화면 맞춤 — 토큰으로 안 맞는 곳만

화면별 모양 차이는 ia-v4 §2.10(다크 화면 맞춤)에 적는다. 이 문서의 공통 부품 변경은 DK-D5 탭 · DK-D6 꺼진 버튼 · DK-D7 삭제 버튼 · DK-D8 스위치 손잡이다.

## 5. 공통 Layout System (DS-2)

> DS-2는 아래 틀을 CSS 클래스로 만들고 모음 화면(§6.10)에서 보인다. **지금 화면은 옮기지 않는다** — 자리는 DS-3 리디자인 명세에서 확정한다(SC-D26 · SC-D27 · SC-D28, DS-D12).

창 560 × 510(ia-v4 §8). 틀(Header 40 + 탭 36 + 실행 줄 52 = 128px)이 세로의 약 25%. 하위 화면은 Page Header 40이 더해져 콘텐츠 약 342px.

| 레이아웃 | 클래스 · 짜임 | 토큰 | 지금 코드(DS-3에서 옮김) |
|---|---|---|---|
| **PluginLayout**(그릇) | `.ds-layout` — 세로 flex, 높이 100vh. 자식 순서 Header · Navigation · (Page Header) · `.ds-layout__body`(스크롤 — 이것만 `overflow: auto`) · Bottom Action Bar | `color-background-primary` · 본문 양옆 `space-3` | `body` · `.tab-section` |
| **Plugin Header** | `.ds-header` — 왼쪽 `.ds-header__brand`(로고 16 + 이름 `text-heading-sm`), 가운데 `.ds-header__scope`(선택 대상, 말줄임, `text-body-sm` `color-text-secondary`), 오른쪽 Icon Button(⚙ `settings` · 도움말 `circle-help`). 로고 그림은 DS-3에서 정함. 아래 1px 선 | `size-header` · 좌우 `space-3` · 사이 `space-2` | 없음(SC-D27) |
| **Navigation** | `.ds-navbar` — 밑줄형 Tab(§6.3)을 한 줄로. 왼쪽 맞춤, 탭 사이 `space-4`. 아래 1px 선 | `size-nav` · 좌우 `space-3` | `.tabs`(DS-3c S3-D20 뒤 창 위 · 좌우에 붙은 띠 — `size-tabs-bar` 44 · 바탕 `surface-secondary` · 아래 1px 선, 안의 탭은 세그먼트형 그대로) |
| **Page Header** | `.ds-page-header` — ← Icon Button(sm) · 제목(`text-heading`, 말줄임) · 오른쪽 보조 정보(`text-body-sm` `color-text-secondary`, 말줄임). 아래 1px 선 | `size-header` · 사이 `space-2` | `.sub-head` |
| **Content Section** | `.ds-section` — `.ds-section__title`(`text-heading-sm`) · `.ds-section__desc`(`text-body-sm` `color-text-secondary`) · 본문. 절 사이 `space-6`, 제목–본문 `space-2` | `space-2` · `space-6` | `.step`(DS-3c 뒤 연결 · 만들기 · 이름 정리 화면 `.step.bind-v4`는 카드 모양 없음 — 탭 패널 위에 바로, ia-v4 §4.1b S3-D18) |
| **Settings Section** | `.ds-settings` — `.ds-settings__row` 줄 목록: 라벨(왼쪽, `text-label` + 설명 `text-body-sm`) · 컨트롤(오른쪽). 줄 최소 높이 `size-control-md` + 위아래 `space-1`, 줄 사이 구분선 없음 | `text-label` | ⚙ 설정 화면 |
| **Result Section** | `.ds-result` — `.ds-result__summary`(한 줄 요약, `text-body`) + List Item 목록 + 빈 · 오류 상태 자리(§6.5 State) | `space-2` | 트리(`.results`는 S-6c2에서 값을 직접 고르기와 함께 없앰) |
| **Bottom Action Bar** | `.ds-actionbar` — 위 1px 선, 바탕 `color-background-primary`. `.ds-actionbar__start`(Ghost: 취소 · 뒤로) · `.ds-actionbar__end`(오른쪽 끝 Primary 하나, 그 왼쪽 Secondary). 창 바닥 · 가로 전체에 고정(지금 코드 — 카드 안에 있어도 `position: fixed`, 본문 아래 여백 = 줄 높이 `--foot-h`, ia-v4 §4.1b S3-D10 · 2026-11-27). PluginLayout으로 옮기면 flex 자식이 되어 아래 여백이 필요 없다 | `size-action-bar` · 버튼 `size-control-md` · 사이 `space-2` · 좌우 `space-6`(지금 코드 — DS-3c 뒤에도 그대로, 2026-11-27 사용자 결정) | `.sub-foot` · `.make-foot`(DS-3a 뒤 — 선택 탭 첫 화면의 `.sel-tools`는 아래 고정 줄이 아니라 카드 안 할 일 줄이 된다, ia-v4 §4.1b S3-D1) · 변수 탭 `.vf-create`(V-F2 — 오른쪽 표 영역 아래만 — ia-v4 B.98 VB-D8 뒤 사이드바 오른쪽부터 창 오른쪽 끝까지, 높이 40, 왼쪽 Ghost [＋ 변수 만들기] 하나). 내용이 밑에 깔릴 때만 `elevation-sticky`(S3-D10). V-F2 큰 창에서 `.sub-foot` · `.make-foot`은 최대 560 가운데 |
| **Modal Layout** | Modal(§6.5)의 짜임 — `.ds-modal__header`(제목 `text-heading` + 닫기 Icon Button sm) · `.ds-modal__body`(스크롤) · `.ds-modal__footer`(오른쪽 [취소(Ghost)] [확인(Primary 또는 Destructive)], 위 1px 선) | `size-modal-*` · `radius-large` · `elevation-3` · 안쪽 `space-4` · 머리 · 바닥 위아래 `space-3` | `.modal` |

PluginLayout은 그릇이고, 요청 목록의 레이아웃 8종(Plugin Header ~ Modal Layout)을 담는다(그래서 표는 9행).

**버튼 자리 규칙:** 주 실행은 실행 줄 오른쪽 끝, 화면에 Primary 하나. 취소 · 뒤로는 왼쪽 Ghost. 여러 단계의 이전 · 다음은 늘 같은 자리. 같은 목적의 버튼은 모든 화면에서 자리 · 크기가 같다(brief §4).

## 6. 공통 UI Component (DS-2)

### 6.0 모든 컴포넌트에 같은 규칙 (DS-D11)

**이름 · 쓰는 법**
- CSS 클래스 `.ds-{이름}`, 변형 `.ds-{이름}--{변형}`, 크기 `--sm` · `--md` · `--lg`(md가 기본 — 클래스를 생략하면 md). 안쪽 부분은 `.ds-{이름}__{부분}`.
- 정적 HTML(`ui.html`)은 클래스를 바로 쓴다. `ui.ts`는 같은 클래스를 붙이는 작은 함수(`src/ui/components/` — §6.7)를 쓴다. 함수는 DOM 요소를 돌려주고, 상태를 바꾸는 메서드가 필요한 것만 객체로 돌려준다(표의 "함수" 칸).
- **상태는 클래스가 아니라 HTML 속성으로** 표시한다: `:hover` · `:active` · `:focus-visible` · `:disabled` · `aria-disabled="true"`(잠김) · `aria-busy="true"`(Loading) · `aria-pressed` · `aria-checked` · `aria-selected` · `aria-current` · `aria-invalid`. 상태용 클래스(`.is-hover` 등)는 모음 화면(§6.10)의 "강제 상태" 칸에서만 쓰고 그 CSS는 모음 화면 파일에만 둔다.

**상태 모양(§6.1–§6.5의 상태 칸은 이 표를 따른다)**

| 상태 | 모양 | 비고 |
|---|---|---|
| Default | 각 컴포넌트 표 | |
| Hover | 바탕 `color-interactive-hover`. Primary는 `color-primary-hover`, Destructive는 `color-state-error-hover`(바탕은 `color-state-error-solid` — DK-D7) | 누를 수 있는 것만 |
| Active(누름) | Hover와 같다(토큰 하나 — DS-2 대략 시안 확인) | |
| Focus | 누르는 것: `focus-ring-default`(`:focus-visible`만 — 마우스 클릭엔 안 보임). 입력류: 테두리 `color-interactive-focus` + `focus-ring-field` + 바탕 `color-surface-primary` | |
| Disabled · 잠김 | **같은 모양**(DS-O4 해결) — ia-v3 §2.3(2026-11-18 사용자 결정)을 따른다: 글자 · 아이콘 `color-text-tertiary`, **hover 없음**, 투명도 쓰지 않음. 바탕: Primary · Destructive는 `color-disabled-bg`(남색 — 테두리도 같은 색 · 글자는 위와 같이 `color-text-tertiary` — DK-D6). Secondary는 바탕 그대로 · 테두리 `color-border-default`. Ghost · Link · Icon Button은 바탕 · 테두리 없음 그대로(회색 상자가 생기지 않게). 차이는 동작 · 커서: `aria-disabled="true"`(잠김)는 포커스를 받고 누르면 사유를 보이며 커서 `not-allowed`(ia-v3 §2.3), `:disabled`는 포커스 · 클릭 없음 · 커서 `default` | `opacity-disabled` 토큰은 Toggle · Checkbox · Radio의 꺼짐에만 남긴다. 잠긴 단추가 포커스를 받으면 `focus-ring-default`가 보여 구분된다 |
| Loading | `aria-busy="true"`: 글자 · 아이콘을 투명하게 해 너비를 지키고, 가운데 돌기(12px, `border-width-thick`, `motion-duration-spin`) — 돌기 색은 그 변형의 글자색. 마우스는 `pointer-events: none`으로, 키보드(Enter · Space)는 함수 `setLoading(true)`가 클릭 처리기를 막아서 누르기를 막는다 | Button · Icon Button · Split Button만 |

**공통**
- 누르는 곳은 최소 `size-hit-min`(24). 그보다 작은 것(Checkbox 14 등)은 라벨까지 누르는 곳에 넣는다.
- 아이콘만 있는 컴포넌트는 `aria-label`과 툴팁이 필수다. DS-2에서 지금 화면의 아이콘 단추는 지금 툴팁 장치(`title` 또는 `data-tip` → `#uiTip`)를 그대로 쓴다. 새 Tooltip 컴포넌트로 옮기는 일은 DS-3(§6.4).
- 색만으로 상태를 가르지 않는다(§1-6) — 상태 Badge · Alert · Toast는 아이콘을 함께 쓴다.
- 모든 값은 토큰(§8 — 컴포넌트 CSS도 검사 대상).

### 6.1 Action

| 컴포넌트 | 클래스 · 변형 · 크기 · 치수 | 함수 | 접근성 | 지금 코드 → DS-2 |
|---|---|---|---|---|
| **Button** | `.ds-btn` + `--primary` · (Secondary = 기본) · `--ghost` · `--danger` · `--link` / `--sm`(높이 24 · 좌우 `space-2` · `text-label-sm`) · md(28 · `space-3` · `text-label`) · `--lg`(32 · `space-4` · `text-label`). 둥글기는 세 크기 모두 `radius-small`(DS-D9 — xs는 16px 이하만). 아이콘 + 글자 사이 `space-1`, 버튼 안 아이콘 `size-icon-md`(sm은 `-sm`). Secondary 바탕 `color-secondary-bg` · 테두리 `color-secondary-border` · 글자 `color-text-primary`. Primary 바탕 · 테두리 `color-primary` · 글자 `color-text-on-primary` · `elevation-1`(§3.5). Ghost 테두리 · 바탕 없음 · 글자 `color-text-secondary` → hover `color-text-primary`. Destructive 바탕 `color-state-error` · 글자 `color-text-inverse`. Link: 높이 auto · 안쪽 0 · 테두리 · 바탕 없음 · 글자는 둘레를 따름(`font: inherit`, 굵기 `font-weight-semibold`) · `color-text-link` · **늘 밑줄**(아래 2px 띄움 — 링크 색이 #111111이라 글자와 밑줄로만 구분), hover 글자 `color-interactive-focus-hover` | `button({ variant, size, label, icon?, iconEnd?, onClick? })` → `{ el, setLoading(b), setDisabled(b), setLocked(reason) }` | `<button type="button">`. 잠김은 `aria-disabled` + 사유 | **바꿈**(§6.9) |
| **Icon Button** | `.ds-btn .ds-icbtn`(두 클래스 함께) + `--ghost`(기본으로 씀) · Secondary / `--sm` 24×24 · md 28×28. 아이콘 `size-icon-md`(sm도 16 — 누르는 곳만 작음), **안쪽 여백 0 · 가운데 맞춤 · 너비 = 높이**(`--sm`의 좌우 `space-2`를 덮음), 둥글기 `radius-small`, Ghost 글자 `color-text-secondary` | `iconButton({ icon, label, variant?, size? })` | `aria-label` = `label`, `data-tip` = `label` 필수 | **바꿈**(§6.9) |
| **Button Group** | `.ds-btngroup` — 붙임(이웃 테두리 겹침 `margin-left: -1px`, 바깥 모서리만 둥글게) · `.ds-btngroup--spaced`(사이 `space-2`) | `buttonGroup(buttons, { attached? })` | 붙임은 `role="group"` + `aria-label` | 클래스만(DS-3에서 씀) |
| **Split Button** | `.ds-split` = 주 버튼 + 펼침 Icon Button(▾). 둘 사이 나눔 선(펼침 단추의 왼쪽 테두리 1px): Primary는 `color-border-on-primary`(새 토큰 — 흰색 25%), Secondary는 `color-border-default` | `splitButton({ label, variant, onClick, menu: [{label, onClick}] })` | 펼침 단추 `aria-haspopup="menu"` · `aria-expanded` | 새로(모음 화면만) |

### 6.2 Form

| 컴포넌트 | 클래스 · 변형 · 크기 · 치수 | 함수 | 접근성 | 지금 코드 → DS-2 |
|---|---|---|---|---|
| **Input** | `.ds-input` — 높이 md 28 · `--sm` 24 · 좌우 `space-2` · `text-body` · 바탕 `color-surface-secondary` · 테두리 `color-border-default` → hover `color-border-strong` · `radius-small`. 오류: `aria-invalid="true"` → 테두리 `color-state-error`(옅은 `-border`가 아님 — 칸이 잘 보이게) + 아래 `.ds-help--error`(아이콘 `size-icon-sm` + 글, `color-state-error`). 꺼짐: 글자 `color-text-tertiary` · 커서 `default`(바탕은 기본과 같음 — 글자로 구분). 라벨 `.ds-label`(`text-label-sm` `color-text-secondary`) · 도움말 `.ds-help`(`text-body-sm`) · 묶음 `.ds-field`(세로, 사이 `space-1`) | `input({ value, placeholder, size?, invalid?, label?, help? })` | 라벨은 `<label for>` 또는 `aria-label` | **바꿈**(§6.9) |
| **Textarea** | `.ds-input .ds-textarea` — 높이 자유(최소 3줄 = 64), 위아래 `space-1`, `--mono`(`text-mono`), 세로로만 늘림. 기본 `textarea` 요소 규칙은 `--mono`와 같게(옛 사용처 `#semMap`은 S-6c2에서 없앰) | `textarea({ value, rows?, mono? })` | Input과 같음 | 기본 요소 규칙만 바꿈(mono 유지) |
| **Select** | `.ds-select` 그릇 + 안의 `<select class="ds-input">` + 오른쪽 `chevron-down` 아이콘(`size-icon-sm`, `color-text-secondary`, 오른쪽 `space-2`). 그릇 안에서만 브라우저 화살표를 숨기고(`.ds-select > select { appearance: none }`) 오른쪽 안쪽 `calc(var(--space-2) + var(--space-2) + var(--size-icon-sm))` | `select({ options, value, size? })` | 기본 `<select>` 그대로(키보드 · 화면 읽기) | 기본 `select` 요소 규칙만 Input 모양으로(브라우저 화살표 그대로 — 그릇 · 아이콘은 DS-3, §6.9) |
| **Checkbox** | `.ds-check` — **기본 `<input type="checkbox">`를 그대로 두고 모양만 그림**(`appearance: none`, 의사 요소 없이 입력 자체의 바탕으로 — Firefox에서도 그려짐): 14×14(`size-checkbox`) · `radius-xs` · 테두리 `color-border-strong` · 바탕 `color-surface-primary`. 체크(`:checked`): 바탕 · 테두리 `color-interactive-focus` + 가운데 ✓ 그림(`background-image`의 SVG data URI, 10px — CSS의 `vector-effect`가 닿지 않으므로 SVG 안 도형에 `vector-effect="non-scaling-stroke" stroke-width="1.5"`를 직접 쓴다). 일부(`:indeterminate`): ✓ 대신 가로 막대 그림. data URI 안 선 색은 #FFFFFF로 쓴다 — `color-text-on-primary`와 같은 값이어야 하고(§8-8 검사), 토큰 값이 바뀌면 함께 바꾼다. 꺼짐(`:disabled`): `opacity-disabled`. 잠김(`aria-disabled` — `makeOptLink` · `makeOptRename` · `makeOptDark` · `tsLinkNow`): **투명도 없이**(ia-v3 §2.3) — 안 체크 테두리 `color-border-default` · 바탕 `color-surface-secondary`, 체크 바탕 · 테두리 `color-text-tertiary` + 흰 ✓, 라벨 `color-text-tertiary`(지금 `label.inline:has(input[aria-disabled])` 규칙 그대로), 커서 `not-allowed`. 포커스 `focus-ring-default`. 라벨과 사이 `space-1`(지금 `label.inline`과 같음), 라벨까지 누르는 곳 | `checkbox({ label, checked, indeterminate? })` | 기본 체크박스라 키보드 · 화면 읽기 그대로 | **바꿈**(§6.9) |
| **Radio** | `.ds-radio` — Checkbox와 같은 방식 · `radius-full` · 고름: 테두리 굵기 `calc(var(--border-width-thick) + var(--border-width-thick))` `color-interactive-focus`(가운데 흰 점처럼) | `radioGroup({ name, options, value })` | `<fieldset>` + `<legend>` 또는 `role="radiogroup"` | 새로(모음 화면만) |
| **Toggle** | `.ds-toggle` — 트랙 `size-toggle-w` × `size-toggle-h` · `radius-full`, 끔 `color-border-strong` · 켬 `color-primary`. 손잡이 12 · `toggle-knob`(흰색 — DK-D8, `.bv-switch` 손잡이도) · `toggle-knob-shadow` · 이동 `motion-duration-fast`. 일부(mixed): 트랙 `color-primary` + 손잡이 대신 가운데 가로 막대 12×4(지금 `.bv-switch` mixed와 같음) | `toggle({ checked, mixed?, label })` | `<button role="switch" aria-checked>` | 클래스만(지금 `.bv-switch`는 DS-3) |
| **Search Field** | `.ds-search` — Input + 왼쪽 돋보기(`size-icon-md`, `color-text-tertiary`, 왼쪽 안쪽 `calc(var(--space-2) + var(--space-2) + var(--size-icon-md))`) + 값이 있으면 오른쪽 지우기 Icon Button(sm, `x`). 높이는 Input을 따르고, 목록 머리 검색은 `size-compact`(26 — ia-v4 §8 "검색 26") | `searchField({ placeholder, onInput, onClear })` | `type="search"`, 지우기 단추 `aria-label` | 클래스만(DS-3) — DS-2에서는 지우기 단추 글자 ✕만 `x` 아이콘으로(Icon Button, §6.9) |

### 6.3 Navigation

| 컴포넌트 | 클래스 · 변형 · 크기 · 치수 | 함수 | 접근성 | 지금 코드 → DS-2 |
|---|---|---|---|---|
| **Tab** | 밑줄형 `.ds-tabs` > `.ds-tab` — 높이 `size-nav`, 사이 `space-4`, `text-label`, 글자 `color-text-secondary` → hover `color-text-primary` → 고름 `color-text-emphasis` + 아래 `border-width-thick` `color-primary` 막대(줄 아래 1px 선과 겹침). 세그먼트형 `.ds-seg` > `.ds-seg__item` — 그릇 바탕 `color-surface-secondary` · 안쪽 `space-0-5` · `radius-small`, 항목 높이 `size-control-sm` · 좌우 `space-3` · `text-label-sm` · `radius-small`, 고름 바탕 `color-surface-primary` + `elevation-1` + `color-text-emphasis` 알약형(VF-D36) `.mk-tabs` > `button` — 만들기 화면 탭 · 상세 팝업 탭 · 합치기 탭, 사이 `space-1` · 높이 `size-control-sm` · 좌우 `space-2` · 글 `font-size-sm`(B.161 — ia-v4 §2.10 DK-S11. 전에는 사이 `space-2` · 높이 `size-control-md` · 좌우 `space-3`) · `radius-full` · 1px `color-border-default` · 글 `color-text-secondary` 굵게 → hover 바탕 `color-interactive-hover`(B.145 DK-D14) + 글 `color-text-primary` → 고름 바탕 · 테두리 `color-primary` + 글 · 수 `color-text-on-primary`(hover · 누름에도 그대로) · 줄 아래 선 없음. | `tabs({ items, value, onChange, kind: 'underline' \| 'segment' })` | `role="tablist"` · `tab` · `aria-selected` · 화살표 키로 이동(roving tabindex) | 클래스만(DS-3) |
| **Navigation Item** | `.ds-navitem` — 높이 `size-control-md` · 좌우 `space-2` · 사이 `nav-item-gap`(3) · `radius-small`, 2단 `--lv2`(왼쪽 `space-4` — 지금 `.vs-item.lv2`와 같음), 고름(`aria-current="true"`) 바탕 `color-surface-selected` · `color-text-emphasis` · 굵게 · 개수 배지 `nav-selected-badge-bg`, hover `color-interactive-hover`, 위험 `--danger`(글자 `color-state-error`) | `navItem({ label, count?, level?, selected? })` | 목록 `role="listbox"`면 `option` + `aria-selected` | 클래스만(지금 `.vs-item`은 DS-3) |
| **Breadcrumb** | `.ds-crumb` — 링크(`color-text-link` 밑줄) · 구분 `chevron-right` 12px `color-text-tertiary` · 마지막은 글자(굵게, `aria-current="page"`), 사이 `space-1`, `text-body-sm` | `breadcrumb(items)` | `<nav aria-label>` + `<ol>` | 새로(모음 화면만) |
| **Step Indicator** | `.ds-steps` > `.ds-step` — 원 16(번호 `text-caption`) + 글자 `text-label-sm`, 사이 선 20 × 1 `color-border-strong`. 남음: 원 테두리 `color-border-strong` · 글자 `color-text-tertiary`. 지금(`aria-current="step"`): 원 `color-primary` · 번호 `color-text-on-primary` · 글자 `color-text-emphasis`. 지남: 원 `color-surface-selected` + ✓ · 글자 `color-text-secondary` | `steps({ items, current })` | `<ol>` + 지금 단계 `aria-current="step"` | 새로(지금 `.steps`는 DS-3) |

### 6.4 Data Display

| 컴포넌트 | 클래스 · 변형 · 크기 · 치수 | 함수 | 접근성 | 지금 코드 → DS-2 |
|---|---|---|---|---|
| **Badge** | `.ds-badge` — 높이 16 · 좌우 `space-1` · `text-caption` · `radius-xs`. 아이콘은 `size-icon-sm`. 기본(숫자) 바탕 `color-surface-secondary` · 글자 `color-text-secondary`. `--success` · `--warning` · `--error` · `--info`: 바탕 상태 `-subtle` + 글자 상태색 + 아이콘 필수. `--solid`: 바탕 `color-primary` · 글자 `color-text-on-primary`(DK-D10). `--dot`(겹쳐 붙는 숫자 원, 14 · `radius-full` — 지금 `.mini-badge`): 색조를 **채움**으로 — 기본 `color-primary` + `color-text-on-primary`(DK-D10), `--dot.ds-badge--success` · `--dot.ds-badge--error`는 바탕 `color-state-success-solid` · `color-state-error-solid` + 글자 `color-text-inverse`(DK-D11). 안의 ✓ · ! 글자는 표시 기호라 아이콘 필수 규칙의 예외. `--outline`(바탕 없음 · 테두리 1px `color-border-strong` · 글자 `color-text-secondary` — 지금 `.lib-tag`) | `badge({ text, tone?, icon?, outline? })` · 아이콘 `size-icon-sm` | 숫자만이면 뜻을 `aria-label`로(예: "변수 24개") | **바꿈**(§6.9) |
| **Tag** | `.ds-tag` — 높이 20 · 좌우 `space-2` · `radius-full` · `text-body-sm` · 바탕 `color-surface-secondary` · 글자 `color-text-secondary`, `--warn`(주의 — 바탕 `color-state-warning-subtle` · 글자 `color-state-warning`), `--outline`(바탕 없음 · 테두리 `color-border-strong`). **변수 칩** `.ds-chip` — 옅은 칸 `.ds-chip__alias`(`chip-alias-text`) + 짙은 칸 `.ds-chip__value`(`chip-value-bg` · `chip-value-text`), mono 11 · 높이 20 · `radius-full` · 테두리 `color-border-default` | `tag({ text, tone? })` · `chip({ alias?, value? })` | 장식이면 그대로, 누를 수 있으면 `<button>` | **바꿈**(§6.9 — `.chip`만. 트리 태그 `.tr-tag` · 변수 칩 `.vchip`은 TR-D3 · TR-D9 모양이라 DS-3) |
| **Tooltip** | `.ds-tip` — 바탕 `color-surface-inverse` · 글자 `color-text-inverse` · `text-body-sm` · 안쪽 `space-1` `space-2` · `radius-small` · `elevation-2` · 최대 너비 240 · 꼬리 8 | `tooltip(el, text)` — 나중에 붙인 요소에도 걸리게(위임), `title`과 겹치지 않게 `title`을 옮겨 담고, 위아래 뒤집기 · 창 안 클램프에 맞춰 꼬리 위치를 계산, 모달 위에도 보이게 `z-tooltip` | 툴팁은 보조 — 뜻은 `aria-label`에 | 클래스 · 함수만. 지금 `#uiTip`(z 30 · 시작 때만 연결 · `title` 겹침)을 이것으로 옮기는 일은 DS-3 |
| **Card** | `.ds-card` — 테두리 `color-border-default` · `radius-medium` · 바탕 `color-surface-primary` · 안쪽 `space-3` · 그림자 없음. 머리 `.ds-card__title`(`text-heading-sm`) + `.ds-card__desc`. **안에 Card 금지**(§1-7). **lg 크기**(DS-3a — 선택 탭 첫 화면 카드만, ia-v4 §4.1b): 안쪽 · 묶음(머리 · 본문 · 할 일 줄) 사이 `space-4`, 제목–둘째 줄 `space-2`, 카드 제목은 모두 `text-heading`(13 — DK-UI 뒤 맨 위 카드도. ia-v4 §2.10 DK-S2) | `card({ title, desc?, body })` | | 클래스만(지금 `.step` · `.sel-card`는 DS-3. DS-3c 뒤 `.step` 카드는 값을 직접 고르기 · 설정 카드뿐 — 하위 화면 셋 `.step.bind-v4`는 카드가 아님) |
| **List Item** | `.ds-li` — 최소 높이 32 · 위아래 `space-1` · 좌우 `list-row-pad-x` · 사이 `space-2`, 줄 사이 구분선 `color-border-default`(`--plain`이면 없음 — TR 트리 모양), hover `color-interactive-hover`, 고름 `color-surface-selected`. 두 줄 `.ds-li__sub`(`text-body-sm` `color-text-secondary`) | `listItem({ lead?, title, sub?, trail? })` | 고를 수 있는 목록이면 `role="option"` | 클래스만(DS-3) |
| **Table** | `.ds-table` — 머리 줄 28(`text-label-sm` `color-text-secondary` · 아래 1px `color-border-strong`) · 줄 32(아래 1px `color-border-default`) · 좌우 `space-2` · 숫자 칸 `--num`(mono · 오른쪽 맞춤) · 고른 줄 `color-surface-selected` · `radius-none` | `table({ columns, rows })` | `<table>` + `<th scope>` | 새로(모음 화면만) |
| **Table — 변수 탭 표**(V-F1) | `.vf-tbl` — 열 머리 32(`font-size-sm` 굵게 `color-text-secondary` · 가로 스크롤 그릇 밖 sticky — ia-v4 B.98 VB-D7 뒤 표 상자 안 `sticky; top: 0`) · 줄 40 · 줄 아래 · 열 사이 1px `color-border-default`(§2.8 "줄 구분선 없음"의 예외 — ia-v4 §4.6 VF-P4) · 그룹 머리 44(경로 한 줄 · 굵게 `color-text-primary`) · 이름 칸 종류 상자 14 · 별칭 테두리 알약(높이 24 · `radius-small`) · 직접 값 본문 글 · 모드 2개 이상이면 이름 112 · 값 최소 88(넘치면 몸통만 가로 스크롤, 이름 칸 sticky — B.98 VB-D5 · VB-D7 뒤 표 상자(`.vl-main`) 하나가 위아래 · 좌우를 맡고 가로 막대는 상자 바닥) | `varTableEl` · `varRowEl` · `valueCellEl`(`ui.ts`) | `role="grid"` · `rowheader` · `columnheader` · `gridcell`(정지점 1개) | V-F1(ia-v4 §4.6 "변수 탭 표 — V-F1") |
| **Tree — 변수 탭 사이드바**(V-F1) | `.vs-item.vs-tree` — 줄 28 · 단마다 들여쓰기 14(`--vs-indent`) · [▸/▾] 12 · 단 2 이하 왼쪽 1px 세로 선 · 고른 줄 `color-surface-selected` | `renderSidebar`(`ui.ts`) | `role="tree"` · `treeitem` · `aria-level` · `aria-expanded` | V-F1(VF-D3) |
| **Alias Picker — 별칭 고르개**(V-F3) | `.ed-picker` — 검색 줄 `.ed-psrow` 40(앞 `search` 16 · 뒤 [✕] `.ed-pclear` 검색어 있을 때) · 그룹 머리 `.ed-phead` 32(경로 `.ed-phpath` 12 굵게 + 계층 배지 `.ed-phbadge` · 같은 머리면 `.ed-phcol` " · 컬렉션") · 후보 줄 `.ed-opt` 32(종류 상자 `.vf-tb` / 색 네모 `.ed-osq` 16 — 투명이면 반쪽 바둑판 · 이름 `.ed-onm` · 값 `.ed-oval` 오른쪽 최대 45%) · 지금 대상 `color-surface-selected` · 포커스 안쪽 테두리 `interactive-focus` · 최대 280 · 최소 160 | `edPicker`(`ui.ts`) | `listbox` · `option` · `aria-selected` · 정지점 1개(↑↓) | V-F3(VF-D25–VF-D27) |
| **Scope Box · Scope Layer — 용도 칸 · 용도 층**(V-F4) | 칸 `button.ed-scopebox` — `.ed-field` 모양(26 · `color-border-strong` · `radius-small` · 왼쪽 `space-1`) · 글 일반 글꼴 `font-size-sm` 요약 `.ed-slabel`(말줄임 + 툴팁) · 빈 용도면 앞 `triangle-alert` sm `.ed-swarn`(`color-state-warning` — 글은 `color-text-primary`) · 뒤 `chevron-down` sm · 바뀜 `.changed`(`state-warning-subtle`) · 거절 `.err` · 열림 포커스 테두리. 층 `.ed-picker.ed-scopes` — 칸 바로 뒤 DOM · **`position: fixed`(창 위에 뜸 — 팝업 본문에 잘리지 않음)** · `z-popover` · 목록 `.ed-sbody`(스크롤) · 줄 `.ed-srow` 28(`checkbox()` `.ds-check` · 하위 `.sub` 22 들여쓰기 · 흐림 `:has(input:disabled)`) · 구분선 `.ed-ssep` · 머리 글 `.ed-shead` 24 · 빈 용도 안내 `.ed-snote`(고정) · 최대 min(H,280) · 최소 min(H,160) · 창 기준 방향 | `edScopeRow` · `edOpenScopes` · `edPlaceScopes`(`ui.ts`) | 칸 `aria-expanded` · `aria-controls` · 층 `role="group"` · Tab으로 상자 · Space 켜고 끔 · Esc 층만 | V-F4(VF-D30–VF-D34) |
| **Detail Tabs — 상세 팝업 탭**(VF-D35) | `.mk-tabs.ed-tabs` — 만들기 화면 탭 재사용(VF-D36 뒤 알약 — 위 Tab 행 "알약형") · 아래 `space-3` · **고정 안 함**(제목과 함께 스크롤). 패널 `#edPanelProps` · `#edPanelUses`(`hidden`) · 둘을 감싼 `.ed-tabpanels` 최소 높이 = 열 때 [속성] 높이. [쓰인 곳] 패널 `.ed-usespanel` — 11 일반 글꼴 · 보조 색, 안의 `.var-uses` 왼쪽 선 · 여백 0, 레이어 줄 보통 굵기 | `edTabsBuild` · `edShowTab` · `edTabsMinHeight` · `edFocusCtl`(`ui.ts`) | `tablist`(`aria-label` "변수 정보") · `tab` · `tabpanel` · 정지점 하나 · ← → Home End(↑↓ 안 받음) | VF-D35 |
| **Tool Row — 도구 목록 줄**(S-6b) | `button.tool-row` 52 · 안쪽 위아래 `space-2` · 좌우 `space-0-5` · **아래 1px `color-border-default`만**(테두리 · 둥근 모서리 · 바탕 없음 — §2.8, 마우스 올림 `color-interactive-hover`) · 아이콘 칸 24(`.tool-ic` 16px `palette` · `moon` · `type`) · 이름 `font-size-md` semibold · 설명 `font-size-sm` 보조 색 한 줄 말줄임 · 끝 `.tool-end`(🔒 `.tool-lock` 무료만 · `chevron-right`). 위 `.tools-intro`(아래 `.tools-temp`는 S-6c1에서 없앰) | `renderToolRows` · `showToolScreen`(`ui.ts`) | `aria-label` "{이름} · {설명}"(+ " · 유료") · 줄마다 Tab 정지점 · Enter · Space | S-6b(T-D13) |
| **Palette Row — 팔레트 계열 줄**(S-6b) | `.pal-row` 32 · 아래 1px 선(목록 위 `.pal-list` 1px) · 이름 `.pn` 96 말줄임 · 쓰임 `.pu` 56 `font-size-sm` 보조 색 · 11칸 띠 `.ps`(높이 16 · 칸 사이 0 · 양 끝 `radius-xs` · 칸 툴팁 `color/{계열}/{단계} · {hex}`). 화면 아래 고정 줄 `#paletteFoot`(`.sub-foot`) — 수 `.pal-count` · 바뀌는 값 `.pal-over`(`color-state-warning`, 세기 실패 `.fail` 보조 색 · 한 줄 말줄임) · 실행 버튼 | `palRender`(`ui.ts`) | 줄 `role="img"` `aria-label` "{계열} · {쓰임} · 11색" · 정지점 아님 · 실행 버튼 `aria-describedby` 바뀌는 값 | S-6b(T-D14 · T-D6) |
| **Dark Compare Row — 다크 비교 줄**(S-6c1) | 열 머리 `.dk-cols` 28(`font-size-sm` semibold 보조 색 — 이름 · **Light 128 `dk-light-bg` 바탕 · `dk-light-text` 글 · Dark 128 `dk-dark-bg` 바탕 · `dk-dark-text` 글 · 둘 다 위 모서리 `radius-small`(DK-D10)** · 태그 44) · 줄 `.dk-row` 32 · 아래 1px 선 · 이름 `font-size-md` 말줄임 · Light 칸(Light 열과 같은 밝은 띠가 위아래로 이어진 기둥 · 글 `dk-light-text` · 색 칸 14 `radius-xs` 테두리 `dk-light-outline` + Global 이름 `font-size-sm`) · Dark 칸(Dark 열과 같은 짙은 띠(`dk-dark-bg`)가 위아래로 이어진 기둥 — 테두리 · 그림자 없는 배경 띠라 카드 아님 · 연결 없음은 점선 빈 칸 + 흐린 "없음") · 태그(직접 회색 · 없음 주황 `.tr-tag.warn`) | `renderDarkList`(`ui.ts`) | 줄 `role="img"` `aria-label` "{Semantic} · Light {이름} · Dark {이름} · {상태}" · 정지점 아님 | S-6c1(T-D19) |
| **Tool Lock — 도구 잠금 안내**(S-6c1) | `#toolLock` `.bind-empty`(점선 빈 자리 — 배경 없음) · 가운데 · 설명 `font-size-md` · 🔒 + `status.paid` `font-size-sm` 보조 색 · [라이선스 →] 링크 버튼 | `renderToolLock`(`ui.ts`) | 들어오면 [라이선스 →] 포커스 · 무료가 되면 숨는 요소의 포커스를 옮김 | S-6c1(T-D2) |
| **Progress Indicator** | 막대 `.ds-progress`(높이 4 · 트랙 `color-surface-secondary` · 채움 `color-primary` · 오류 `--error` 채움 `color-state-error` · `radius-full` · 너비 변화 `motion-duration-fast`), 돌기 `.ds-spinner`(16 · 12 sm · 테두리 `border-width-thick` `color-surface-selected` + 위 `color-primary` · `motion-duration-spin`), 단계 수 `.ds-progress__count`(`text-body-sm`) | `progress({ value, max })` · `spinner({ size })` | 막대 `role="progressbar"` + `aria-valuenow`, 돌기 `role="status"` + 숨은 글 | 클래스만(DS-3) |

### 6.5 Feedback

| 컴포넌트 | 클래스 · 변형 · 크기 · 치수 | 함수 | 접근성 | 지금 코드 → DS-2 |
|---|---|---|---|---|
| **Alert** | `.ds-alert` + `--info` · `--success` · `--warning` · `--error` — 아이콘(`size-icon-md`, `info` · `circle-check` · `triangle-alert` · `circle-alert`) + 글(`text-body-sm`, 머리말 굵게 선택). 바탕 상태 `-subtle`, 글 · 아이콘 상태색. 띠(기본 — 카드 · 모달 안): 테두리 없음 · `radius-small` · 안쪽 `space-2` `space-3`. 상자 `--box`(카드 밖): 테두리 1px — Info · Error는 상태 `-border`, Warning · Success는 `color-border-default`(상태 테두리 토큰 없음) · `radius-medium`. 닫기는 끝에 Icon Button sm | `alert({ tone, title?, text, onClose? })` | 오류는 `role="alert"`, 나머지 `role="status"` | 클래스만(지금 `.banner` · `.ux` 등은 DS-3) |
| **Toast** | (DS-3b 뒤 — ia-v4 §4.1b "결과 알림" S3-P4 · S3-D14–S3-D17) `.ds-toast` + `--success` · `--error` · `--warning` · `--info` — 창 아래 가운데, 아래 띄움 `--toast-bottom`(보이는 아래 고정 줄이 Toast 자리와 겹치면 그 줄의 실제 위 끝 + `space-3` — 스크롤 때도 다시 잼, 아니면 `space-3`), 너비 창 − 2 × `space-3`, 최대 536 가운데(V-F2 큰 창 880에서도 — ia-v4 §4.6 VF-D20). 바탕 연한 상태색(`color-state-*-subtle`) · 테두리 없음 · `radius-small` · `elevation-2` · `z-tooltip`. 안쪽 `space-2` `space-3` · 사이 `space-2` · 한 줄 높이 32(여러 줄이면 늘어남). 앞 아이콘 `size-icon-md` 상태색(성공 `circle-check` · 오류 `circle-alert` · 경고 `triangle-alert` · 안내 `info`) · 글 `font-size-md` 12 / `line-height-md` 16 **늘 `color-text-primary`**, 자르지 않고 모든 문구가 보이게 줄 수 제한 없이 줄바꿈(높이는 줄마다 16씩 늘어남 · 덧붙인 설명은 `title`) · 끝 동작 링크(같은 색 · 밑줄 · `font-weight-semibold`) · 끝 닫기 Icon Button sm(`x` 16 `color-text-secondary`, 누르는 자리 24, **모든 Toast**). 한 번에 하나(새 것이 옛 것을 바꿈). **남는 시간:** 동작이 없으면 4초, 동작이 있으면 누르거나 닫거나 다른 조작(ia-v4 §4.1b `dismissStickyOnAction` 규칙 — Toast 안 조작은 빼고)까지. 포인터가 위에 있거나 포커스가 안에 있는 동안 시간이 멈춤. 최소화 중 숨김. 진행은 띄우지 않음 | `toast({ tone, text, tip?, closeLabel, action?: {label, onClick}, sticky? })` → `{ close() }` — `action`이 있으면 `sticky`가 기본, `tip`이 있으면 Toast 글의 `title`(글은 잘리지 않아 따로 담지 않음) | 늘 있는 담는 곳 `#toastHost` `role="status"` `aria-live="polite"`(error tone은 넣기 전에 `assertive`) `aria-atomic="true"`. 포커스는 옮기지 않고, 닫기 뒤에는 들어오기 전 요소(없으면 탭 패널)로 | 새로(SC-D10) → DS-3b에서 공통 상태 줄(`.status-line`)을 모든 화면에서 없애고 결과 · 실패 · 잠금 사유 알림을 Toast 하나로(ia-v4 B.43) |
| **Modal** | `.ds-modal-scrim`(전체 · `color-overlay` · `z-modal` · 위 `space-10` 띄움) > `.ds-modal`(너비 `size-modal-md`, 좁으면 창 − 2 × `space-4`, 최대 높이 창 − 80 · 바탕 `color-surface-primary` · `radius-large` · `elevation-3`) + Modal Layout(§5) | `openModal({ title, body, actions, onClose })` → `{ close() }` — 처음 포커스를 첫 입력 또는 닫기에, Tab 가두기, Esc · 막 누르면 닫기(바뀐 내용이 있으면 확인), 닫으면 연 단추로 포커스 되돌림 | `role="dialog"` · `aria-modal="true"` · `aria-labelledby` | 클래스 · 함수만(지금 `.modal`은 DS-3) |
| **Confirm Dialog** | Modal `--sm`(`size-modal-sm`) + 본문 한두 문장 + [취소(Ghost)] [확인]. 위험한 일은 확인이 Destructive | `confirmDialog({ title, text, confirmLabel, danger? })` → `Promise<boolean>` — 처음 포커스는 위험하면 **취소**, 아니면 **확인** | `role="alertdialog"` | 새로(지금 `.ed-confirm` 확인 줄은 DS-3에서 정함) |
| **Empty State** | `.ds-state` — 가운데, 위아래 `space-8`, 아이콘 `size-icon-lg` `color-text-tertiary` · 제목 `text-display` `color-text-emphasis` · 설명 `text-body-sm` `color-text-secondary` · 동작 Button(Secondary) | `stateView({ kind: 'empty' \| 'error' \| 'success', icon, title, text, action? })` | 제목은 머리 요소(`h2` 등) | 클래스만(DS-3) |
| **Loading State** | `.ds-skeleton` 줄(높이 10 · `radius-full` · `color-surface-secondary`, 너비 60–90% 섞음) 또는 `.ds-state` + 돌기 | `skeleton(rows)` | `aria-busy="true"` + 숨은 "불러오는 중" | 클래스만(지금 `.tr-skel` · `.var-loading`은 DS-3) |
| **Error State** | `.ds-state--error` — 아이콘 `circle-alert` `color-state-error` + 다시 시도 Button(Secondary) | `stateView({ kind: 'error' })` | `role="alert"` | 클래스만(DS-3) |
| **Success State** | `.ds-state--success` — 아이콘 `circle-check` `color-state-success` | `stateView({ kind: 'success' })` | `role="status"` | 클래스만(DS-3) |

### 6.6 아이콘 (DS-D13)

- 원본: npm `lucide-static@1.79.0` — devDependency로만 둔다(플러그인 실행 때 쓰지 않음). **라이선스는 ISC이고, Feather에서 온 아이콘은 MIT(© Cole Bemis)다** — 이 세트에서는 `arrow-left` · `arrow-right` · `check` · `chevron-down` · `chevron-right` · `circle-alert` · `circle-help` · `download`(B.119 — `external-link` 대신) · `ellipsis` · `info` · `lock` · `minus` · `plus` · `search` · `trash-2` · `triangle-alert` · `x`(17개 — lucide LICENSE 기준) · V-F1 · V-F2에서 더한 `link` · `type` · `hash-plain`(Lucide `hash`) · `minimize-2`(21개 — `maximize-2`는 Feather 목록에 없음) · S-6b에서 더한 `moon`(22개 — `palette`는 Feather 목록에 없음. S-4의 `brush-cleaning`도 Feather 목록에 없음 — 22개 그대로) · B.128에서 더한 `upload`(23개). 두 고지 전문을 생성 파일 머리에 `/*! … */`로 남기고, 빌드는 `dist/ui.html`의 **`<style>` 안 맨 앞**에 같은 고지를 CSS 주석(`/*! … */`)으로 넣는다(`<style>` 밖에 두면 HTML 글자로 보인다). JS 번들 쪽 고지는 esbuild의 법적 주석 보존(기본값)으로 남는다.
- 생성: `scripts/gen-icons.mjs`가 아래 아이콘의 SVG 안쪽(`<path>` 등)만 뽑아 `src/ui/icons.json`(이름 → 안쪽 마크업)을 만든다(커밋함). `src/ui/icons.ts`는 그 JSON을 가져와(esbuild JSON 가져오기) `icon()`을 내보내고, `build.mjs`는 같은 JSON을 읽어 정적 HTML을 바꾼다. 아이콘을 더할 때만 다시 돌린다.
- 모양: `<svg class="ds-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`. 크기는 `size-icon-sm`(12) · `-md`(16, 기본) · `-lg`(20)만 쓴다. **선 굵기는 크기와 상관없이 1.5px** — 안쪽 모든 도형에 `vector-effect: non-scaling-stroke` + `stroke-width: var(--icon-stroke)`(새 토큰 1.5px). 색은 글자색(`currentColor`).
- 쓰는 법: TS `icon(name, size?)` → SVG 요소. 정적 HTML은 `<i data-ds-icon="settings"></i>`를 쓰면 빌드가 SVG로 바꾼다(없는 이름이면 빌드 실패). `data-i18n`으로 글자를 바꾸는 요소 안에는 넣지 않는다(i18n이 `textContent`로 지운다) — 그런 요소는 글자를 자식 `<span data-i18n>`에 둔다.
- 세트(처음 24개 — 지금 35개, 아래에 더한 순서대로): `chevron-down` · `chevron-right` · `arrow-left` · `arrow-right` · `x` · `check` · `plus` · `minus` · `settings` · `ellipsis` · `search` · `info` · `circle-alert` · `triangle-alert` · `circle-check` · `circle-help` · `copy` · `trash-2` · `refresh-cw` · `lock` · `external-link` · `loader-circle` · `eye` · `eye-off`. DS-3a에서 `hash` 하나를 더한다(25개 — 숫자 줄 종류 표시, ia-v4 §4.1b S3-D11). V-F2에서 `maximize-2` · `minimize-2`를 더한다(32개 — 탭 줄 창 크게 / 작게, ia-v4 §4.6 V-F2). S-6b에서 `palette` · `moon`을 더한다(34개 — 도구 목록 줄 아이콘, ia-v4 §4.11a "S-6b". 텍스트 스타일 줄은 있는 `type`). S-4에서 `brush-cleaning`을 더한다(35개 — 변수 탭 머리 줄 [안 쓰는 변수 찾기], ia-v4 §4.6 "변수 탭 머리 줄 — S-4"). B.119에서 `download`를 더하고 `external-link`를 뺀다(개수 그대로 — 변수 탭 머리 줄 [내보내기], ia-v4 §2.13 EX-D2. 둘 다 Feather 목록이라 고지 개수도 그대로). B.128에서 `upload`를 더한다(변수 탭 머리 줄 [가져오기] · 빈 상태 [Import JSON], docs/json-import.md §1 — Feather 목록). 2026-12-22 두 아이콘 자리를 서로 바꾼다 — [내보내기] = `upload` · [가져오기] · [Import JSON] = `download`(세트 · 개수 그대로). V-F1에서 `link` · `contrast` · `type` · `toggle-right`와 Lucide 원본 `hash`를 새 이름 `hash-plain`으로 더한다(30개 — 변수 탭 표 이름 칸 연결 아이콘 · 종류 상자, ia-v4 §4.6 V-F1. `hash-plain`은 `gen-icons.mjs`의 `RENAMED`로 이름을 바꿔 넣는다 — 직접 그린 `hash`와 겹치지 않게). **`hash`는 Lucide가 아니라 직접 그린 아이콘**(2026-11-26 사용자 디자인 — 정밀 시안 파일 컴포넌트 "Icon/hash": 둥근 네모 11×11 · 모서리 1.57 · 선 1.2 안에 작은 `#` 5×5 · 선 1, 16 틀 기준). `scripts/gen-icons.mjs`의 `CUSTOM_ICONS`에 24 틀 좌표(× 1.5)로 두고, 선 굵기는 디자인 값을 `style`로 둬 위 1.5px 규칙보다 앞선다(크기와 상관없이 1.2 · 1px). Lucide 고지 대상이 아니다.
- **DS-2에서 지금 화면의 기호를 바꾸는 곳은 아래뿐**(DS-D12 기본 5종 안). 나머지 기호는 그대로 두고 DS-3에서:

| 지금 | 자리 | DS-2 |
|---|---|---|
| ✕ 글자 | 변수 탭 검색 지우기 `#btnSearchClear`(`.icon-btn`) | `x` |
| ← 글자 | 돌아가기 `#btnSubBack` · `#btnToolBack`(`.sub-back` — `#btnSettingsBack`은 DK-D13에서 지움) | `arrow-left` → **DK-UI 2 뒤 `chevron-left`**(ia-v4 §2.10 DK-S8 — Figma `Icon/chevron-left`) |
| 인라인 SVG | ⚙ 설정 `#btnSettings` · — 최소화 `#btnMinimize`(`.tab-min`) · ＋ 새 변수 · ⋯ 메뉴(변수 탭 머리 줄 `.icon-btn`) | `settings` · `minus` · `plus` · `ellipsis` — 같은 자리 · 같은 단추 크기, 아이콘은 지금 12 · 14 → `size-icon-md` 16(★ — Icon Button 규칙 §6.1) |

- 그대로 두는 기호(DS-3): 트리 펼침 ▾/▸(`button.tr-car` — TR-D1 · TR-P5 글자 모양, 안 쓰는 변수 트리 ▼/▶ — TR-D12) · 변수 탭 그룹 ▾/▸(`.vt-group .tw`) · `#paletteCaret` · 건너뛴 곳 칩 글의 ▸ · 복사 ⧉(`.ed-copy` — 단추 글자를 바꿔 끼우는 코드라 라벨 span을 따로 둔 뒤에) · ⓘ "i"(`.mk-info`) · 이동 → (`.ed-go`) · 고르개 ▾/▴(`button.ed-dd`) · 문구 속 → · ↗ · 🔒 · ✓(글자의 일부 — DS-3 영어 문구 때).

### 6.7 만드는 방법 · 파일 (DS-D11)

| 파일 | 내용 |
|---|---|
| `src/ui/components/*.css` | 컴포넌트마다 한 파일(`button.css` · `input.css` …). 토큰만 쓴다(§8). |
| `src/ui/components/*.ts` | 같은 이름의 함수(§6.1–§6.5 "함수" 칸). DOM을 만들고 클래스 · 속성을 붙이며, 문구는 부르는 쪽이 `t()`로 넘긴다(컴포넌트 안에 한국어 · 영어 문구 없음). |
| `src/ui/components/index.ts` | 모두 내보냄. `ui.ts`는 여기서 가져온다. |
| `src/ui/layouts/layouts.css` | §5의 레이아웃 클래스. |
| `src/ui/icons.json` · `src/ui/icons.ts` | §6.6 생성 데이터(커밋) + `icon()` 함수. |
| `src/gallery/gallery.html` · `gallery.ts` | §6.10 모음 화면. |
| `build.mjs` | `src/ui/**/*.css`를 이름 순으로 이어 `ui.html`의 새 자리 표시 `/* @ds-components */`에 넣는다 — **`:root { … }` 묶음을 닫은 바로 뒤, 화면 CSS 앞**(그래서 화면 CSS가 뒤에 와 같은 특이도면 이긴다 — §6.9의 옛 규칙 지우기가 필요한 까닭). `<i data-ds-icon>`을 SVG로 바꾼다. 아이콘 고지를 넣는다. 새 스크립트 `npm run gallery`(`node build.mjs --gallery`)는 `dist/ds-gallery.html`을 만든다(`dist/`는 통째로 `.gitignore` — 커밋하지 않음). |

- 상태 · 모양 CSS는 컴포넌트 파일에만 둔다. 화면 CSS(`ui.html` `<style>`)는 자리 · 배치만 맡는다 — DS-2에서 옮긴 5종은 `ui.html`에서 모양 규칙을 지운다(§6.9).
- 런타임 의존을 더하지 않는다(Lucide는 생성 때만).

### 6.8 컴포넌트가 새로 쓰는 토큰

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `global.error-hover` | #C13E3E (`error`에 검정 10%) | Destructive hover |
| `color-state-error-hover` | → `global.error-hover`(DK-UI 뒤 → `global.dark-error-hover` #A83636) | Destructive 버튼 hover · 누름 바탕 |
| `global.white-a25` | rgba(255,255,255,.25) | 주 버튼 위 나눔 선 |
| `color-border-on-primary` | → `global.white-a25` | Split Button(Primary) 나눔 선 |
| `icon-stroke` | 1.5px (`$type: dimension`, 그룹 `icon` — §2.2) | 아이콘 선 굵기(`vector-effect: non-scaling-stroke`와 함께 — 모든 크기에서 1.5px) |

- 대비 검사(§8-6)에 `color-text-inverse` ↔ `color-state-error-hover`(4.5:1 이상 — #C13E3E 위 흰 글자 5.2:1)를 더한다.

### 6.9 지금 화면에서 바꾸는 기본 5종 (DS-D12)

**바꾸는 방법(모두 같음):**
1. 그 요소에 `ds-` 클래스를 더한다(HTML 본문 · `ui.ts` · `treeList.ts`의 만드는 곳). **옛 클래스 이름은 지우지 않는다** — 동작 코드와 `scripts/verify-bind-flow.mjs`가 그 이름으로 찾는다.
2. `ui.html` `<style>`에서 옛 클래스의 **모양 규칙**(색 · 테두리 · 높이 · 글자 · 안쪽 여백 · 둥글기 · 상태)을 지운다. 자리 규칙(`margin` · `flex` · `width` · `position`)은 남긴다.
3. 기본 요소 규칙(`button { … }` · `input[type=text] { … }` · `input[type=checkbox] { … }`)은 각 컴포넌트의 기본(Secondary md · Input md · Checkbox)과 **같은 선언**을 쓰게 바꾼다 — 클래스를 아직 안 붙인 요소도 같은 모양이 되게(같은 CSS를 두 번 쓰지 않도록 컴포넌트 CSS의 선택자에 기본 요소를 함께 적는다: `button, .ds-btn { … }`).

| 컴포넌트 | 바꾸는 것(옛 클래스 → 더할 클래스) | 바꾸지 않는 것(DS-3) |
|---|---|---|
| **Button** | 기본 `button` → Secondary md · `.primary`(`#btnApplyConfirm.bind-btn` 포함 — 아이콘 없음) → `ds-btn--primary` · `.danger` → `ds-btn--danger` · `.link` · `.link-btn` → `ds-btn--link`(`.link-btn`은 누르는 곳 24 유지 · 밑줄이 hover 때만에서 늘로 바뀜. 자리별로 낮춘 높이 — `.mk-lock … button.link-btn` 20 · `.ed-alert.paid button.link-btn` 18 · `.make-free .mfb2 button.link-btn` · `.mk-bar #makeSemLic` 18 · `.status-line .sl-action` 20 — 는 띠 줄 높이를 지키는 **자리 규칙으로 남긴다**) · `.btn-next` → `ds-btn--ghost` · `.mk-row button` → `ds-btn--sm` | `.step-chip`(Step) · `.ctx-menu button`(메뉴) · `.mk-tabs button` · `.tab-btn` · `.subtab`(Tab) · `.bv-switch`(Toggle) · `button.bd-skip`(`.bd` 알약 칩) · `.var-use` · `.ed-copy` · `.ed-pillbtn` · `.ed-plink` · `.ed-go` · `button.ed-dd` · `button.tr-car` · `.mk-info` · `.mini-mark` · `.bv-chip` · `.bv-val` · `.bv-var` |
| **Icon Button** | `.icon-btn` → `ds-btn ds-icbtn ds-btn--ghost ds-btn--sm`(지금 24) · `.tab-min` · `.sub-back` → `ds-btn ds-icbtn ds-btn--ghost`(지금 28 — md). 기호 → §6.6 표의 아이콘. 툴팁이 없는 `#btnSubBack` · `#btnSettingsBack` · `#btnSearchClear`에는 `aria-label`과 같은 문구 키로 `data-i18n-title`과 폴백 `title`을 함께 더한다(`title="돌아가기"` · `title="검색 지우기"` — `verify-i18n`이 폴백을 요구) | 위 칸의 아이콘처럼 생긴 단추들 |
| **Input · Select** | `input[type=text]` · `input[type=number]` · `select` · `textarea` 기본 규칙 → `.ds-input` 규칙(textarea는 `--mono`, select는 브라우저 화살표 그대로 — 그릇 · ▾ 아이콘은 DS-3). 포커스를 `focus-ring-field` 하나로(DS-O3): `.r-title input:focus`(지금 1px outline) · `.ed-field:focus-within`(이미 같음 — 확인만) · `.ts-edit input` · `select.r-role`(기본 규칙을 받음). 목록 머리 검색칸 `.list-head .search-box input`은 높이 `size-compact` 유지 | `.ed-picker input.ed-psearch`(`overflow: hidden` 고르개 안이라 바깥 띠가 잘림 — 안쪽 그림자 예외로 둠) · `.tr input.tr-edit`(늘 편집 중인 칸 — 자기 테두리) · `.palette-band` 안 입력의 흰 바탕(자리 규칙) · `.mode-select` · `input[type="color"]` |
| **Checkbox** | 모든 `input[type="checkbox"]`(HTML 8곳 · `ui.ts` 1곳) → `ds-check` 모양(기본 요소 규칙으로 — 클래스는 붙이지 않아도 됨). `accent-color` 규칙 지움 | 스위치(`.bv-switch`) |
| **Badge · Tag** | `.mini-badge` → `ds-badge ds-badge--dot`(`.ok` → `--success` · `.fail` → `--error` 색조, 글자 ✓ · ! 그대로) · `.bv-new` → `ds-badge ds-badge--solid` · `.vs-badge` → `ds-badge`(고른 항목 안에서는 Navigation Item 규칙으로 `nav-selected-badge-bg`) · `.lib-tag` → `ds-badge ds-badge--outline` · `.chip`(변수 고치기 팝업의 칩) → `ds-tag` | `.tr-tag`(트리 태그 — TR-D9 칩 열) · `.vchip`(TR-D3) · `.step-chip` · `.ed-ptag` · `.ed-pill` |

- **구현 메모(DS-2):** 지금 화면의 글자 버튼에는 변형 클래스만 더했다(`ds-btn--primary` · `--danger` · `--link` · `--ghost` · `--sm`) — `.ds-btn`의 `inline-flex`를 붙이면 문장 속 링크 버튼 · 줄 버튼의 배치가 바뀌어서. 모양은 기본 `button` 규칙(= Secondary md)과 변형 클래스로 같다. 아이콘 단추는 `ds-btn ds-icbtn`을 함께 붙였다(가운데 맞춤이 필요).
- **옛 규칙 지우기:** 옛 클래스를 포함하는 **모든** 선택자(겹친 선택자 · 상태 선택자 포함, 예: `button.primary:hover…` · `button[aria-disabled="true"]` · `.mk-row button`)에서 모양 선언을 지운다. 구현 때 `grep`으로 찾은 목록을 PR에 적는다.
- **바뀌는 굵기 · 크기:** Badge는 `text-caption`(10 · 700) — 지금 `.bv-new` 600 · `.vs-badge` · `.mini-badge` 700 · `.lib-tag` 700(10/12)이라 `.bv-new`만 600 → 700(verify "16 N 배지 … 600" 기대값을 700으로). `.lib-tag` 줄 높이 12 → 16(Badge 높이 — `.ed-pill` · 고르개 `.ed-opt` 안이라 줄이 늘지 않음). `.chip` 11 · 안쪽 4 → Tag 11 · 안쪽 8 · 높이 20. 화면 흐름 검사에서 깨지는 px 기대값은 PR에 목록으로 적고 고친다.
- **잠긴 · 꺼진 버튼:** §6.0 상태 표대로(ia-v3 §2.3과 같음 — verify "26 잠긴 주 버튼 모양(B.23)"은 그대로 통과). `:disabled` 버튼은 지금 투명도 .5 → 투명도 없이 흐린 글자로 바뀐다. 잠긴 Destructive(예: 0개일 때 [선택한 0개 지우기])는 지금 `button.danger`가 뒤에 와 빨간 바탕 그대로 보이던 것이 회색으로 바뀐다(버그 고침).
- **그 밖에 바뀌는 모양:** `.sub-back` 글자색 `color-text-primary` → Ghost `color-text-secondary`(hover에서 primary). 머리 줄 아이콘 12 · 14 → 16.

### 6.10 개발용 모음 화면 `dist/ds-gallery.html`

- 플러그인에 들어가지 않는다(`manifest.json` 바꾸지 않음). 빌드: `npm run gallery`. 브라우저로 바로 연다.
- 짜임: 왼쪽 목록(Foundations: Color · Typography · Spacing · Radius · Elevation · Icons / Components 30종 / Layouts 9종) · 오른쪽 본문. 폭 560 미리보기 틀 켜기/끄기(플러그인 창 크기로 보기).
- Foundations: 토큰 표 + 대략 시안 4판의 **변수 상세 패널**(참조 사슬 · 쓰임 · 쓰는 곳 · 대비 · 코드)을 `tokens.json`에서 그린다.
- 컴포넌트마다: 변형 × 크기 표 · 상태 줄(Default · Hover · Active · Focus · Disabled · 잠김 · Loading — 강제 상태 클래스) · 쓰는 토큰 목록 · 코드 예시(클래스 · 함수) · 접근성 메모.
- 검사: `scripts/verify-gallery.mjs`(Playwright) — 30종 · 9종 칸이 모두 그려지는지, 페이지 오류 0, 가로 스크롤 0(560 틀). `package.json`에 `"gallery": "node build.mjs --gallery"`를 더하고, CI에 한 단계(`npm run gallery && node scripts/verify-gallery.mjs` — verify-bind-flow 다음)를 더한다.

## 7. 사용 규칙

### 7.1 쓰는 사람

1. 색은 §3.1 Semantic 표의 **쓰임**에서 고른다. 없으면 7.2.
2. 상태색(Success · Warning · Error)은 상태를 알릴 때만 쓴다 — 장식 · 강조에 쓰지 않는다. 강조는 `color-text-emphasis` · 굵기 · 여백으로.
3. 글자는 묶음 토큰(DS-2부터)을 먼저, 크기만 다르면 원재료로 덮는다.
4. 간격은 `space-*`. 줄 안은 `space-2`, 묶음 사이는 `space-4` 이상. 답답하지 않게 여백을 넉넉히(DS-D5).
5. 높이가 있는 컨트롤은 `height: var(--size-control-*)`. 같은 줄의 버튼과 입력은 같은 크기.
6. 둥글기는 §3.4의 컴포넌트별 값. 같은 종류는 같은 둥글기.
7. 그림자는 떠 있는 것에만. 카드는 테두리만.
8. 상태는 색 + 글자 또는 아이콘. Information은 ⓘ 필수.
9. 카드 안 카드 금지. 테두리를 겹치지 않는다(카드 안 줄은 구분선 하나).

### 7.2 토큰을 더하거나 바꿀 때

1. 이 문서의 표에 먼저 더한다(쓰임 한 줄 필수).
2. `design-tokens/tokens.json`에 같은 이름 · 값 · `$description`으로 더한다.
3. 검사(§8)를 돌린다.
4. 같은 역할의 토큰이 있으면 더하지 않는다.
5. 지울 때는 쓰는 곳이 0인지 검사가 확인한다(§8-3).

## 8. 검증 (자동 검사)

`test/design-tokens.test.mjs` — `npm test`에 들어가 CI에서 돈다. 대상: `src/ui.html`의 `<style>`(주석 뺌) · 본문 `style="…"`, `src/ui.ts` · `src/treeList.ts`의 문자열(innerHTML 안 `style="…"` 포함) · `style.*` · `setProperty`. DS-2부터 `src/ui/**/*.css` · `src/ui/**/*.ts` · `src/gallery/*`(모음 화면 강제 상태 CSS 포함)도 같은 규칙으로 본다.

1. **직접 값 금지(CSS · `style="…"`):**
   - 색: 16진 색 · `rgb()` · `rgba()` · `hsl()` · 이름 색 금지(`transparent` · `currentColor` · `inherit` 허용).
   - `font` · `font-family` · `font-size` · `font-weight` · `letter-spacing` · `line-height`: `var()` · `inherit` · `normal`만(`font:` 한 줄은 `var()`로만 짠 값).
   - `padding*` · `margin*` · `gap` · `row-gap` · `column-gap`: `var()` · `0` · `auto` · `-1px` · `var()`만 든 `calc()`.
   - `border-radius`: `var()` · `0` · `inherit`.
   - `border*`의 굵기: `0` · `1px` · `var()`.
   - `box-shadow` · `outline`: `none` · `0` · `1px` · `inset` · `solid` · `inherit` · `var()`(`outline-offset`은 검사 안 함).
   - `z-index`: `var()`만. `transition` · `animation`의 시간: `var()`만(이름 · 곡선 `ease` · `linear`는 허용).
2. **TS 예외:** 사용자 데이터 색(`style.background = hex` 등 값이 변수에서 옴) · 너비 % · 계산된 위치 · 높이 px(툴팁 · 막대 · `maxHeight` · 트리 x · `num('40px')`처럼 변수로 넘는 너비)는 검사하지 않는다. 문자열에 직접 쓴 색 · 간격 · 둥글기만 본다.
3. **이름 확인:** 쓰인 `var(--x)`는 모두 원본 토큰이거나 런타임 변수(§2.3). Semantic · Component 토큰 중 쓰는 곳 0은 경고 — DS-2용으로 미리 둔 토큰은 원본의 `$extensions.reserved: true`로 표시해 예외.
4. **층 규칙:** 화면 코드에 `var(--global-*)`가 있으면 실패. 원본의 Semantic · Component 색은 Global 색 하나를 가리켜야 하고, 참조가 끊기거나 돌면 실패.
5. **원본 형식:** Global 밖 모든 토큰에 `$value` · `$type` · `$description`.
6. **대비(4.5:1):** `color-text-primary` · `-secondary` · `-emphasis` · `-link` · `-tertiary`(DS-O1 예외) · 상태 글자 ↔ `color-background-primary`, 상태 글자 ↔ 그 `-subtle`, `color-text-on-primary` ↔ `color-primary`, `color-text-inverse` ↔ `color-surface-inverse` · `color-state-error-solid` · `color-state-error-hover` · `color-state-success-solid`(DK-D7 · DK-D11 — 옛 `color-state-error` 짝 대신. test 예외 목록의 `color-text-inverse|color-state-error`는 짝이 없어져 지운다), `chip-value-text` ↔ `chip-value-bg`. 예외는 §9 목록에 적힌 짝만(목록에 없는 미달은 실패).
7. **같은 숫자:** `tree-content-x` · `tree-indent` · `tree-line-x`가 `src/treeList.ts`의 `21` · `9` · `12`와 같은지, CSS 세로 선 `left`가 `var(--tree-line-x)`인지.
8. (DS-2) **아이콘 데이터 URI 색:** 컴포넌트 CSS의 `url("data:image/svg+xml,…")` 안 색은 #FFFFFF만 허용하고 `color-text-on-primary`의 값과 같아야 한다(Checkbox ✓ · 막대).

## 9. 열린 결함

| 번호 | 결함 | 언제 |
|---|---|---|
| DS-O1 | `color-text-tertiary` 대비 미달 — 라이트 #999999 흰 바탕 2.85:1, **다크 #898989 #2C2C2C 바탕 3.99:1 · 입력 칸 바탕 #383838 위 3.35:1 · hover #444444 위 2.78:1 · 고른 줄 #4A4A4A 위 2.53:1(B.145) · 잠긴 주 버튼 남색 위 2.8:1(DK-D6)**(DK-UI). 자리 표시 글 · 비활성 · 장식에만 쓴다(보조 글자는 `-secondary` — 다크 #B3B3B3 6.66:1). 대비 검사 예외 | 쓰임 제한으로 유지 |
| DS-O2 | (라이트 값 — DK-UI 뒤 다크 상태색은 모두 4.5:1 이상이라 지금은 해당 없음. 예외 목록은 라이트 모드를 위해 남긴다) 상태 글자 대비(DS-D7 — 지정 값 그대로): Warning #B7791F 흰 바탕 3.6:1 · 옅은 바탕 3.3:1, Error #D64545 흰 바탕 4.4:1 · 옅은 바탕 3.8:1 · 흰 글자를 얹은 삭제 버튼 4.4:1, Success #16845B 옅은 바탕 4.1:1. 대비 검사 예외 | 사용자 결정으로 유지 |
| DS-O3 | 포커스 모양이 두 가지(`focus-ring-default` · `focus-ring-field`)이고, 스위치 · 일부 줄은 `outline`으로 따로 그린다 | DS-2에서 입력류는 `focus-ring-field` 하나로(§6.9). 누르는 것 · 입력 두 가지는 규칙으로 남김(§6.0). 스위치의 `outline` · 줄(`.tr` · `.vs-item` · `.vt-row`)의 안쪽 그림자 포커스는 DS-3 |
| DS-O4 | 잠긴 버튼(`aria-disabled`)과 꺼진 버튼(`:disabled`)의 모양이 다르다(글자 흐림 · 투명도) | DS-2에서 같은 모양으로(§6.0 상태 표) |
| DS-O5 | `.ed-copy` · `.ed-plink`가 포커스 색(`--accent` 2.9:1)을 글자에 썼다 — ① 단계에서 `color-text-link`로 옮김(옛 부록 A.1). ② 뒤 #111111로 해결 | 닫힘(DS-1) |
| DS-O6 | 주 버튼 흰 글자 `color-text-on-primary` ↔ `color-primary`(#0C8CE9) **3.53:1** — 4.5:1 미달. Figma 자체 UI와 같은 파랑을 쓰기로 함(DK-D3). 같은 짝(파랑 위 흰색)을 쓰는 곳: 주 버튼 · 만들기 화면 · 상세 팝업의 고른 알약 탭(`.mk-tabs`) · 단계 표시 현재 점(`.ds-step`) · 진한 배지("N" · 숫자 원 — DK-D10) · 켠 체크박스의 ✓ · 고른 사이드 개수 배지(이것은 `text-inverse` ↔ `nav-selected-badge-bg`라 검사 짝 밖). 대비 검사 예외 | 2026-12-02 사용자 결정으로 유지 |

---

## 부록 B. DS-1 체크리스트

- [x] B.1 `design-tokens/tokens.json` ① 단계(A.0) — §3의 모든 토큰, `$description` = 쓰임, DS-2 예약 토큰은 `$extensions.reserved`
- [x] B.2 `build.mjs` — 원본 → `:root` CSS를 `/* @design-tokens */`에, 참조는 `var()`로, watch가 원본 변경도 봄
- [x] B.3 `src/ui.html` `:root`의 옛 변수 지우고 자리 표시만(`color-scheme: light`는 남김)
- [x] B.4 `src/ui.html` CSS 전부 A.1–A.3대로(직접 값 0)
- [x] B.5 `src/ui.html` 본문 `style="font-size:…"` 2곳 → 토큰(나머지 `display:none` · 너비는 §8-1 대상 속성이 아님)
- [x] B.6 `src/ui.ts` · `src/treeList.ts`의 옛 변수 이름과 innerHTML · `style.margin*` 안 직접 간격 · 둥글기 · 색 → 토큰(`treeList.ts`의 4px · 16px 그룹 여백 → `var(--space-1)` · `var(--space-4)`)
- [x] B.7 `test/design-tokens.test.mjs` — §8의 1–7
- [x] B.8 `scripts/verify-bind-flow.mjs`가 읽는 옛 변수 이름(`--border` · `--text` · `--text-2` · `--muted` · `--swatch-line`)을 새 이름으로. 글자 크기 검사(`^[\d.]+px$`)는 계산된 값을 보도록. 바뀐 px 기대값(★ 입력 높이 등)은 고치고 목록을 PR에 적는다
- [x] B.9 ① 커밋: 검사 4개 통과 + 전후 스크린샷(선택 탭 · 변수 탭 · 연결 · 만들기 · 이름 정리 · 모달)으로 **★과 A.3 규칙(둥글기 · 줄 높이 · 글자 크기 · 간격 · 투명도 맞추기)에 따른 변화 밖**의 차이가 없는지
- [x] B.10 ② 커밋: A.4 + 검사 4개 통과 + 새 모양 스크린샷
- [x] B.11 `ROADMAP.md`에 DS-1 · DS-2 · DS-3 자리, `docs/ia-v4.md` §2.8 · §8에서 이 문서를 가리킴. ①에서 바뀌는 ia-v4 §8의 숫자(사용자 결정이 아닌 것 — 카드 안쪽 10 · 12 → 12 · 12, 만들기 아래 줄 위아래 6 · 8 → 8 · 8로 합계 80 → 82, 입력 높이 ≈31 → 28, 변수 탭 머리 줄 높이 등)를 ia-v4 §8에 적는다
- [x] B.12 쓰는 곳이 없는 규칙을 지운다(HTML 본문 · `ui.ts` · `treeList.ts`에 0곳 — 3회차 검토 확인): `.pipe-mini` · `.bind-steps` · `.bs` · `.bs-dot` · `.vs-tw` · `.bv-tw` · `.bd-all` · `.tier-chip` · `.subtabs`(`.subtab`은 남김) · `.vt-section` · `.vu-props` · `.col-role .sub` · `.icon-btn.spinning` · `.results.stale` · `.vusage` · `.alias-pill` · `.vt-line` · `.vt-lib` · `.tr-note` · `.bind-done` · `.situation`(4회차 검토 확인). 지우기 전에 한 번 더 grep. `scripts/verify-bind-flow.mjs`에 이름만 남은 `.tier-chip`(카드 찾기 제외) · `.tier-chip .badge` · `.bs-dot`(배지 예외)도 함께 정리. §5 · §6의 "지금 코드" 칸은 실제로 쓰는 클래스만 적는다

## 부록 C. DS-2 체크리스트

- [x] C.1 토큰 더함(§6.8) — `global.error-hover` · `global.white-a25` · `color-state-error-hover` · `color-border-on-primary` · `icon-stroke`(1.5px), 대비 검사 짝 하나 더함, `color-state-error-border`의 `$description`을 "오류 알림 상자 테두리"로
- [x] C.2 `scripts/gen-icons.mjs` + `src/ui/icons.json` · `src/ui/icons.ts`(24개 · ISC + MIT 고지) · devDependency `lucide-static@1.79.0` · 빌드 결과에 고지 주석
- [x] C.3 `src/ui/components/` 30종 CSS + TS 함수 · `index.ts`, `src/ui/layouts/layouts.css`(9종)
- [x] C.4 `build.mjs` — `/* @ds-components */` 자리에 컴포넌트 · 레이아웃 CSS, `<i data-ds-icon>` → SVG(없는 이름이면 실패), `npm run gallery`
- [x] C.5 토큰 검사(§8) 대상에 `src/ui/**` · `src/gallery/*` 더함, §8-8(데이터 URI 색) 더함, 간격 · 테두리 굵기 검사가 `var()`와 `+`만 든 `calc()`도 허용하게 넓힘(§8-1 "`var()`만 든 `calc()`"와 맞춤)
- [x] C.6 기본 5종 바꿈(§6.9) — `ds-` 클래스 더함 · 옛 클래스 이름 남김 · `ui.html`에서 옛 모양 규칙 지움 · 글자 기호 → 아이콘
- [x] C.7 `src/gallery/` + `dist/ds-gallery.html`(커밋 안 함) + `scripts/verify-gallery.mjs` + `package.json` `gallery` 스크립트 + CI 단계
- [x] C.8 검사 4개 + 모음 화면 검사 통과, `verify-bind-flow`에서 바뀐 기대값(배지 굵기 · px)은 PR에 목록
- [x] C.9 전후 스크린샷(선택 탭 · 변수 탭 · 연결 · 만들기 · 이름 정리 · 변수 상세 · 설정) + 모음 화면 스크린샷
- [x] C.10 `ROADMAP.md` DS-2 줄 · `docs/ia-v4.md` · `docs/ia-v3.md` §2.3에서 바뀐 모양(꺼진 버튼 · 체크박스 · 아이콘 단추 · 링크 밑줄)을 가리키는 한 줄

