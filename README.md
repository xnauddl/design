# Design System Linker (Figma 플러그인)

선택한 레이어의 값(색 · 간격 · 반경 · 글자 등)을 찾아 **Figma 변수로 만들고**, 값이 같은 변수를 레이어 속성에 **연결**하고,
파일의 변수를 한 곳에서 **보고 고치고 내보내는** 플러그인이다. 레이어 이름을 역할에 맞게 정리하는 일도 한다.

이 문서는 **지금 코드가 하는 일**의 한 장 요약이다. 순서 · 결정 · 지난 기록은 [`ROADMAP.md`](ROADMAP.md)에 있다.

## 지키는 다섯 가지

기준은 [`docs/invariants.md`](docs/invariants.md)다. 이 문서와 어긋나면 그 문서가 맞다.

1. **맞추기**(자동 연결)는 같은 값만 붙이고, 화면을 바꾸지 않으며, 이미 붙은 연결을 건드리지 않는다.
2. **지정**은 사용자가 변수나 스타일을 집어 덮어쓰는 일이다. 값이 바뀌면 그 사실을 버튼과 결과 문장에 쓴다.
3. **만들기는 플러그인 컬렉션만** 고친다. 사용자 컬렉션은 후보로만 읽는다. 플러그인이 만드는 계층은 Global · Semantic 둘뿐이다. 예외: 도구 탭 Merge duplicates는 사용자가 [Merge]를 누를 때만 사용자 컬렉션 · 스타일을 고치고 지운다(ia-v4 §4.13 MG-D2).
4. **모르겠으면 이름을 두지 않는다.** 역할이 구조 폴백이면 레이어 이름은 그대로 둔다.
5. **컴포넌트는 원본을 바꾸지 않는다** — 고른 Frame은 분석 컨테이너이고 그 안의 후보를 작업용 복제본으로 만든다. 생성 중에는 원본을 바꾸거나 숨기지 않고, 원본을 숨기고 Instance를 두는 것은 따로 승인하는 적용 단계에서만 한다(원본은 지우지 않음). Variant는 실제 찾은 값과 조합만 쓰고 빠진 조합은 만들거나 복제로 채우지 않는다. 값의 출처(원본 후보의 값 · 변수 · 사용자 값)를 미리보기와 결과에 보인다(CG-D2 · CG-D4 · G-1 — `docs/invariants.md` §7).

아직 코드가 다 따르지 않는 곳은 아래 각 절에 "바뀔 예정(ROADMAP §0 S-x)"으로 적었다.

## 화면

- **창:** 560×570. 탭 줄의 확대 단추(Larger window)를 누르면 880×720, 최소화하면 140×104(펼치기 버튼만). 드래그로 크기를 바꿀 수는 없다(`src/lib/uiSize.ts` · W-D1 · VF-D16).
- **머리 줄:** 탭 셋 **Selection(선택) · Variables(변수) · Tools(도구)** + 확대 · ⚙ 설정 · 최소화 버튼. 설정은 탭이 아니라 따로 열리는 화면이다. 화면 글은 영어다(B.125).
- **선택 탭 첫 화면:** 카드 "연결할 곳 {m}곳 · 새로 만들 값 {n}개" · "쓰는 변수 {n}개" · "삭제된 변수 {n}곳"([선택] · [연결 풀기]), 아래 "할 일" 줄 [변수 만들기] · [이름 정리]. 첫 카드의 주 버튼은 하나다 — 새로 만들 값이 있으면 [{n}개 만들고 {p}곳 연결 →](만들기 화면으로), 없으면 [{m}곳 연결](연결 화면으로). "곳"은 레이어 속성 자리, "개"는 값이다(글자 값은 세지 않는다). 로컬 변수가 없는 파일에서는 만들기 카드가 나온다(값 줄 "{n}곳", 유료 버튼 [{n}개 만들고 {p}곳 연결 →]). 레이어가 300개를 넘는 선택은 자동으로 읽지 않고 [읽기]를 눌러야 읽는다.
  - 바뀔 예정: 카드 모음 대신 진행 줄 "만들기 → 연결 → 관리"로 다시 짠다(리디자인 단계 — S-2는 화면 자리 · 구조를 바꾸지 않았다, SC-D30).
- **하위 화면:** Connect(연결) · Create variables(변수 만들기) · Rename layers(이름 정리). 머리의 [←]로 돌아간다. 옛 "값을 직접 고르기" 화면은 S-6c2(#215)로 지웠다.
- **결과 알림:** 결과 · 잠금 사유 · 실패는 창 아래에 잠깐 뜨는 알림(Toast)으로 보인다(옛 공통 상태 줄은 없앰 — ia-v4 §4.1b).
- 피그마에서 바꾼 내용은 탭 · 화면에 들어올 때, 창에 다시 들어올 때, 플러그인 작업 직후에 자동으로 다시 읽는다.

## 기능 — 지금 동작

### 변수 만들기 (선택 탭 › [변수 만들기])
- 선택에서 찾은 값을 **Global**(원시값) · **Semantic**(Global을 가리키는 별칭) · **Text Style** 세 탭의 목록으로 보이고, 켠 줄만 만든다.
- 실행 순서는 만들기 → 다크 모드 → 텍스트 스타일 → 연결 → 이름 정리다. "만든 뒤" 옵션은 [바로 연결] · [이름 정리] · [다크 모드](`src/lib/wizard.ts`).
- 새 변수는 플러그인 컬렉션(`Global` · `Semantic`, 표시 `dsl.owned`)에만 넣는다. 같은 값의 변수가 이미 있으면 새로 만들지 않고 그것을 쓴다("있는 변수") — 이름이 아니라 **값**으로 정한다: 그 값의 빈 자리마다 연결과 같은 규칙의 후보가 있으면 있는 변수다(사용자 변수 · 플러그인 Global · 별칭 모두, 이름을 바꾼 플러그인 Global도). 같은 값 · 용도 맞는 별칭이 있으면 Semantic도 새로 만들지 않는다. 직접 만든 변수의 값은 바꾸지 않는다(값이 같으면 다시 쓰고 용도만 합친다). 쓰임 없는 토큰(글자 등)은 같은 이름으로 다시 실행하면 값만 맞춘다.
- 줄의 숫자는 "{n}곳"(그 값의 빈 자리 수 — 연결 찾기가 자리로 모으는 것과 같다)이다. 버튼은 새로 만들 변수가 있고 [바로 연결]이 켜져 있으면 [{g}개 만들고 {p}곳 연결], 모두 있는 변수면 [{p}곳 연결], [바로 연결]을 끄면 [변수 {g}개 만들기]다. 만들 변수도 연결할 곳도 없으면 잠근다.
- 플러그인이 만든 Global은 라이브러리 게시에서 숨긴다(`hiddenFromPublishing`). Figma 패널에서는 보인다 — 바뀔 예정: Semantic이 가리키는 Global만 패널에서 숨긴다(ROADMAP §0 S-3).
- `%` · `em` 행간 · 자간은 px 값 변수 하나로 만들고, 원래 단위는 변수 설명에 적는다.

### 변수 연결 (선택 탭 › [{n}곳 연결]) — 맞추기
- 값이 **같은** 변수만 찾는다(허용오차 없음 — 별칭을 끝까지 따라간 기본 모드 값. 색은 hex + 투명도, 숫자는 소수 둘째 자리, 글꼴은 이름). 판정은 함수 하나(`src/lib/sameValue.ts`)가 하고 찾기 · 카드 숫자 · 만들기의 재사용 · 연결이 모두 그것을 쓴다. 변수의 용도(scope)가 그 속성에 맞아야 한다 — 다만 플러그인 Global 컬렉션의 변수(직접 만든 변수 포함)는 용도가 맞는 후보가 하나도 없을 때 용도만 달라도 붙이고 연결할 때 용도를 더한다(색은 값만 같으면, 숫자는 이름까지 그 자리의 토큰 이름과 같을 때). 이미 변수나 스타일이 붙은 자리는 건너뛴다.
- 후보는 이 파일의 로컬 변수 전부다. 여럿이면 변수 하나 단위로 고른다 — 별칭 변수가 원시값 변수보다 먼저 → 별칭 홉이 짧은 것 → 이름 오름차순 → 같은 이름이면 사용자 컬렉션 먼저. 플러그인이 만든 역할은 그 자리 쓰임 이름과 맞을 때만 후보다.
- 알약처럼 보이는 모서리(반경 ≥ 짧은 변 / 2)는 9999로 보고 붙일 때 반경을 9999로 바꾼다(겉모습 그대로). 원래 값과 같고 용도에 Corner radius를 직접 켠 사용자 변수가 있으면 알약으로 보지 않고 원래 값의 반경으로 붙인다.
- 대상: 색(채움 · 선 · 그림자) · 간격 · 안쪽 여백 · 반경 · 선 두께 · 크기 · 레이어 투명도 · 글자 크기 · 행간 · 자간 · 글꼴. 크기는 Fixed일 때만, 여백 · 간격은 오토 레이아웃 프레임에서만.
- 변수별 줄과 스위치로 켠 곳만 연결한다. 값이 같은 기존 텍스트 스타일도 같은 화면의 줄로 연결한다. 300곳씩 나눠 연결하고 진행률을 보인다. 건너뛴 곳은 사유와 함께 따로 볼 수 있다.
- 고른 것이 별칭 변수면 유료 · 무료 모두 그 변수에 붙인다. 원시값 변수면(사용자 컬렉션의 것이든 플러그인 Global이든) 유료는 그것을 가리키는 새 Semantic을 쓰임에 맞는 이름으로 만들어 붙이고, 무료는 새 Semantic을 만들지 않고 그 변수에 바로 붙인다.
- 사용자 컬렉션은 고치지 않고 후보로만 읽는다. 컬렉션 단위의 계층 판정(별칭 80% · 직접 값 80% — `src/lib/tiers.ts`)은 붙일 대상을 고르는 데 쓰지 않는다 — 변수 탭의 계층 배지 · 내보내기의 Global · Semantic 가르기에만 남아 있다(SC-D20).
- 바뀔 예정: 무료로 Global에 붙인 자리에 표시를 남기고 "Semantic으로 올리기"를 둔다(S-3).

### 변수 탭
- 왼쪽 사이드바(로컬 컬렉션 · 그룹) + 오른쪽 목록, 변수 검색, 모드 고르기.
- **변수를 누르면** 지금 선택한 레이어에 그 변수를 붙인다 — 지정이라 이미 붙은 연결도 바꾼다. 우클릭 메뉴: "다른 곳에 연결"(채움 · 선 색 · 글자 색 · 그림자 색 · 간격 · 안쪽 여백 · 모서리) · "상세" · "복제" · "삭제".
  - 결과 문장은 "레이어 {n}개에 {name} 연결"이고, 붙인 자리의 값이 바뀌었으면 " · 색이 바뀌었어요"(색 변수) · " · 값이 바뀌었어요"(그 밖)를 덧붙인다(같은 값이면 덧붙이지 않는다).
- 상세 팝업에서 이름 · 모드별 값 · 별칭을 고친다(⌘Z 한 번으로 되돌림). 이름 · CSS 변수명 복사, 쓰인 곳 보기.
- **머리 줄:** 변수 검색 · 내보내기(Export) · 가져오기(Import from JSON) · 안 쓰는 변수 찾기(빗자루) 아이콘 단추. 목록 아래 [Create variable](새 변수). 옛 [＋] · [⋯] 메뉴는 없앴다(VF-D18 · EX-D1) — 다크 · 텍스트 스타일 만들기는 Tools 탭으로 옮겼다.

### 이름 정리 (선택 탭 › [이름 정리])
- 레이어 역할과 위치를 판정해 `HomeIndex`, `Header`, `Section`, `CardList`, `Card 1`, `ContentBlock 1` 같은 PascalCase 이름을 제안한다. 트리 미리보기에서 켠 이름만 적용하고, ⌘Z로 되돌릴 수 있다.
- 페이지 루트는 이름과 구조에 따라 `HomeIndex`, `SubPage`, `Detail`, `CategoryIndex`, `EditorialFeed`, `DashboardTable`, `Documentation`으로 분류한다. 페이지 내부는 `Header`/`Footer`, `Content`, `Sidebar`, `Hero`/`SubHero` 등 역할 이름을 쓴다. 제목 블록은 `SubCommon` 아래 `Title`, `Body`, `Button`, `Controls`로 정리한다.
- 시각적 위치(위→아래, 좌→우)가 역할·번호 판정에 반영되지만, 플러그인은 레이어 순서를 직접 재배치하지 않는다.
- 그대로 두는 것: 컴포넌트 · 컴포넌트 세트 · 인스턴스(안쪽 포함) · 글자 레이어 · 잠긴 레이어. 적용 결과의 `dsRole` 정보는 변수 연결의 역할 판정에도 사용한다.

### 다크 모드 (유료)
- 플러그인 **Semantic** 컬렉션에 `Dark` 모드를 더하고, 역할마다 Dark에 맞는 Global 단계를 가리킨다 — 역할(배경 · 글자 · 테두리 등)마다 규칙으로 계산한 Dark 목표색에 가까운(ΔE ≤ 0.02) Global이 있으면 그것, 없으면 만든다(그림자 · 반투명 · inverse 등 일부는 Light와 같은 Global — `src/lib/darkRules.ts`). 플러그인 Global은 모드 하나다.
- 먼저 플러그인 Semantic이 있어야 한다 — 레이어로 만들기(유료) · Brand palette의 Also create Semantic(유료) · JSON 가져오기. 없으면 Dark 화면 띠가 [Brand palette →] · [Import JSON →]을 보인다.
- 대상은 플러그인 Semantic의 색 역할이다 — 플러그인 Global을 가리키는 역할 · 사용자 팔레트 변수를 가리키는 역할 · 색 값을 바로 가진 역할(먼저 플러그인 Global을 가리키게 바꾼다). 이름으로 쓰임(background · text 등)을 알 수 없는 역할은 건너뛰고 "Skipped"로 보인다(ia-v4 §2.23 B.154).
- 직접 만든 변수(JSON으로 가져온 변수는 예외) · 직접 고친 Dark 칸은 그대로 둔다. Dark가 플러그인 Global에 있던 옛 구조는 확인을 받은 뒤 Semantic으로 옮긴다(`src/lib/themeApply.ts`).
- 입구: Tools 탭 Dark mode 줄 · 만들기 화면 "After creating" 줄의 Dark mode 체크.

### 텍스트 스타일 (등록은 유료 · 기존 스타일 연결은 무료)
- 선택의 글자에서 글꼴 · 크기 · 행간 · 자간 조합을 모아 텍스트 스타일로 등록하고, 스타일에 쓸 글자 크기 · 줄 높이 · 자간 변수도 함께 만든다. 이름은 KRDS 규칙 `{분류}/{단계}`를 따른다([`docs/text-style-krds.md`](docs/text-style-krds.md)).
- 입구: Tools 탭 Text styles 줄 · 만들기 화면 Text Style 탭.

### 코드로 내보내기 (무료)
- 변수 탭 머리 줄 내보내기 단추 → 팝업. 형식은 "W3C 토큰 JSON" 또는 "CSS 변수" 가운데 하나, 폰트 크기 단위는 px 또는 rem(기준 크기로 나눔).
- [내보내기]를 누르면 `tokens.json` 또는 `tokens.css` 파일로 저장한다. Semantic의 별칭은 참조(`{…}` · `var(--…)`)로 남는다.

### JSON 가져오기 (무료 — 고칠 값 덮어쓰기 · Semantic 자동 연결은 유료)
- 변수 탭 머리 줄 가져오기 단추 → W3C Design Tokens JSON · Tokens Studio · Figma 내보내기 파일을 읽어 새 값 · 다른 값 · 같은 값 · 못 가져오는 값으로 나눠 보이고, 켠 줄만 가져온다. 2 MB · 5,000개 · 64겹을 넘으면 읽지 않는다. 규칙은 [`docs/json-import.md`](docs/json-import.md).

### Tools 탭
선택 없이 파일에 만드는 도구 모음이다(ia-v4 §4.11 · §4.11b · §4.12 · §4.13).
- **Brand palette**(브랜드 팔레트 — 무료): 기준 색에서 단계 · 하모니 · 중립색을 만들어 Global 색 변수로. 유료는 Also create Semantic이 켜져 있으면 배경 · 글자 · 테두리 · 아이콘 Semantic도 함께 만들어 Dark mode로 이어진다(ia-v4 §4.11 ① PS-D1–PS-D10).
- **Dark mode**(다크 모드 — 유료): 아래 "다크 모드".
- **Text styles**(텍스트 스타일 — 등록 유료): 아래 "텍스트 스타일".
- **Styles to variables**(스타일 → 변수 — 무료): 로컬 스타일 값으로 변수를 만들고 스타일에 붙인다.
- **Merge duplicates**(중복 합치기 — 찾기 무료 · 합치기 유료): 값이 같은 변수 · 스타일을 하나로 합친다.
- **Create components**(컴포넌트 만들기 — Beta · Free): Frame 안의 Frame들을 분석해 Component · Set · 속성을 만든다(원본은 바꾸지 않음 — [`docs/component-system/generator.md`](docs/component-system/generator.md)).
- **Arrange variants**(변형 정리 — 무료): Set의 Variant를 라벨 붙은 격자로 늘어놓는다.

### 안 쓰는 변수 찾기 (무료)
- 변수 탭 머리 줄 [안 쓰는 변수 찾기] 단추(빗자루 아이콘). 파일의 모든 페이지를 읽어 어디에도 쓰이지 않는 로컬 변수를 찾고, 켠 변수만 지운다(⌘Z로 되돌림).
- 다른 파일에서 쓰는 변수는 확인하지 못한다. 규칙은 [`docs/unused-vars.md`](docs/unused-vars.md).

### 설정 (⚙)
- 기본값: 기준 크기(16px) · 이름 정리 깊이(8) · 여백 격자(8px). 기기에 저장한다(`clientStorage` `dsl.settings`).
- 라이선스(License): 키 칸 · [Check key](키 확인) · 처음 묶을 때 확인 띠의 [Tie key](이 Figma 계정에 묶기) · [Get Pro](구매) · [User Info](구매 · 키 페이지) · "Refund within 14 days"(환불 메일). 키 1개 = Figma 계정 1개(ia-v4 §4.10 B.126 · B.135 · B.141).

### 컴포넌트
Tools 탭 Create components(베타 · 무료)가 맡는다 — 위 "Tools 탭". 옛 기능(후보 찾기 · 등록 · 변형 세트 정리)은 S-1b에서 지웠고(2026-11-24 SC-D13, 옛 명세 [`docs/archive/components-v1.md`](docs/archive/components-v1.md)), 그때 만든 "Components" 페이지 · 컴포넌트는 파일에 그대로 둔다. 연결이 인스턴스의 메인 컴포넌트를 함께 다루는 규칙과, 이름 정리가 컴포넌트 · 인스턴스 이름을 그대로 두는 규칙은 바뀌지 않았다.

## 무료 / 유료

기준은 `src/lib/entitlements.ts`(`Tier = 'free' | 'paid'`)와 `src/code.ts`의 `requirePaid`다. 횟수 · 개수 한도는 없다.

| | 무료 | 유료 |
|---|---|---|
| 변수 만들기 | Global 변수(만들기 화면 Global 탭 · 브랜드 팔레트 · 새 변수 · 복제) | + Semantic 변수(플러그인 Semantic 컬렉션의 새 변수 · 복제 · 브랜드 팔레트 Also create Semantic 포함) |
| 연결 | 있는 변수에 연결(새 Semantic은 만들지 않음) · 기존 텍스트 스타일 연결 | + 맞는 Semantic이 없으면 만들어 연결 |
| 변수 탭 | 눌러서 붙이기 · 고치기 · 삭제 · 내보내기 · 안 쓰는 변수 찾기 | 같음 |
| 이름 정리 | ○ | ○ |
| 텍스트 스타일 등록(읽기 · 미리보기 포함) | — | ○ |
| 다크 모드 | — | ○ |
| JSON 가져오기 | 새 값 들여오기(Semantic · 모드 포함) | + 다른 값 덮어쓰기 · Semantic 자동 연결 |
| Tools 탭 | Brand palette · Styles to variables · Arrange variants · Create components(베타) · Merge duplicates 찾기 | + Dark mode · Text styles 등록 · Merge duplicates 합치기 |

- 유료 버튼은 무료에서 🔒로 잠겨 있고, 누르면 "Pro feature"(유료 기능이에요)와 [License →] 단추를 보인다(S5-D7).
- 가격 표기는 "Pro · Launch price $49.90 once · 1 Figma account"(평생권만 판다 · 출시가, 연 구독은 닫음 — B.141 LK-D7 · 환불은 14일 안 전액만, 일부 환불 없음)다(B.126 — 키 1개 = Figma 계정 1개, 값은 `licenseConfig.ts` `PRICE_LABEL`). 같은 계정이면 기기 수와 상관없다. 키는 Polar가 발급하고(B.135) 검증 서버(`workers/verify`, Cloudflare Worker)가 서명한 토큰을 준다. 오프라인이면 저장된 라이선스로 14일 동안 쓴다.
- **배포 준비:** 확인 서버 주소 · `manifest.json` `allowedDomains` · 공개키 · 구매 · 포털 링크는 채웠다. manifest `id` · 버전 1.0.0 · 게시 준비는 남았다(ROADMAP 배포 7–12번). 개발 빌드(`npm run build:dev` · `npm run watch`)에서만 티어를 강제로 바꿀 수 있다.
- 디자인 데이터는 밖으로 보내지 않는다. 밖으로 나가는 것은 라이선스 확인 요청(키 · Figma 계정 해시 · 플러그인 id)뿐이다.

## 개발

```bash
npm install
npm run build      # dist/code.js · dist/ui.html(스크립트 인라인) · dist/pure.mjs · dist/figma-lib.mjs
npm run watch      # 바뀌면 다시 빌드(개발 빌드)
```

Figma 데스크톱 › Plugins › Development › Import plugin from manifest…에서 `manifest.json`을 고른다.

검사는 넷이고 CI도 넷을 모두 돈다.

```bash
npx tsc --noEmit
npm test
npm run verify:i18n
CHROMIUM_PATH=/opt/pw-browsers/chromium node scripts/verify-bind-flow.mjs
```

- `dist/`는 커밋한다(`manifest.json`이 `dist/code.js` · `dist/ui.html`을 가리킨다). `.gitignore`에 있으므로 `git add -u`로 올린다.
- 화면에 보이는 글은 모두 `src/lib/i18n.ts`에 둔다. `verify:i18n`과 `test/terms.test.mjs`가 검사한다.

## 소스 구조

```
src/
  code.ts              플러그인 쪽 시작점 · 메시지 처리(figma.* 호출)
  ui.html · ui.ts      화면(HTML · CSS) · 화면 동작
  treeList.ts          트리 목록 그리기(연결 · 만들기 · 이름 정리가 함께 씀)
  shared/messages.ts   code ↔ ui 메시지 타입
  lib/
    extract.ts · tokens.ts          선택에서 값 찾기 · 토큰 모델과 단위 환산
    variables.ts                    변수 만들기 · 고치기 · 복제 · 삭제, 텍스트 스타일 읽기 · 등록
    usageRoles.ts · roles.ts        Semantic 이름 짓기(쓰임 이름) · 역할 이름 추천
    tiers.ts · collectionRoles.ts   플러그인 컬렉션 고르기 · 사용자 컬렉션 계층 판정
    bind.ts · scopes.ts             같은 값 찾기 · 연결 · 쓰는 곳 세기 · 용도 규칙
    bindGroups.ts · bindDisplay.ts  연결 후보를 변수별로 묶기 · 속성 이름을 읽는 말로
    selCards.ts                     선택 탭 카드의 숫자
    applyVar.ts · varKind.ts        변수 눌러 붙이기 · 변수 종류와 붙일 속성
    varTable.ts · treeState.ts      변수 탭 목록 계산 · 트리 스위치 계산
    unusedVars.ts                   안 쓰는 변수 찾기
    rename.ts · naming.ts           이름 정리(역할 판정 · 이름 규칙)
    nodePaint.ts                    칠하기 · 레이어 타입 판정 공용 부품
    textStyles.ts · krdsType.ts     텍스트 스타일 묶기 · KRDS 이름
    themeApply.ts · themeGen.ts     다크 모드 채우기 · 밝기 뒤집기
    color.ts · colorName.ts · colorCluster.ts · palette.ts   색 변환 · 색 이름 · 비슷한 색 묶기 · 브랜드 팔레트
    exporters.ts                    W3C 토큰 JSON · CSS 변수 내보내기
    wizard.ts                       만들기 화면 실행 순서 · 결과 문장
    entitlements.ts · license.ts · licenseToken.ts · licenseConfig.ts   무료 · 유료 · 라이선스
    i18n.ts · errors.ts             화면 글 · 오류를 읽는 말로
    uiSize.ts · reread.ts · a11y.ts · undo.ts   창 크기 · 다시 읽기 · 탭 키보드 · ⌘Z 한 번
    componentLike.ts                이름 정리가 쓰는 아이콘 프레임 · 짧은 한 줄 글 판정
    pure.ts · figma-lib.ts          테스트용 묶음(→ dist/pure.mjs · dist/figma-lib.mjs)
test/                  node --test — pure · palette · figma · tree · wizard · colorCluster · terms · verify
scripts/               verify-i18n · verify-bind-flow · update · gen-license-keys · sync-roadmap-notion
workers/verify/        라이선스 검증 서버(Cloudflare Worker)
build.mjs              esbuild 빌드
```

## 문서 길잡이

| 문서 | 내용 |
|---|---|
| [`docs/invariants.md`](docs/invariants.md) | 불변식 다섯 가지 — 다른 문서 · 코드와 어긋나면 이 문서가 기준 |
| [`docs/ia-v4.md`](docs/ia-v4.md) | 화면 명세(기준) |
| [`docs/ia-v3.md`](docs/ia-v3.md) | 토큰 · 연결 규칙 — 아직 유효한 절만 |
| [`ROADMAP.md`](ROADMAP.md) | 지금 할 일 순서(§0) · 요금 · 출시 · 완료 기록 |
| [`docs/qa/2026-11-24-scope-review.md`](docs/qa/2026-11-24-scope-review.md) | 범위 결정 SC-D1–SC-D39 |
| [`docs/component-system/generator.md`](docs/component-system/generator.md) | Component Generator 명세(옛 기획은 `docs/archive/component-system-v1/`) |
| [`docs/archive/components-v1.md`](docs/archive/components-v1.md) | 지운 옛 컴포넌트 기능의 명세 · 결정 기록(보관) |
| [`docs/text-style-krds.md`](docs/text-style-krds.md) · [`docs/unused-vars.md`](docs/unused-vars.md) | 텍스트 스타일 이름 규칙 · 안 쓰는 변수 찾기 명세 |
| [`CLAUDE.md`](CLAUDE.md) | 작업 순서 · UI 규칙 · 검사 |
| [`REDESIGN.md`](REDESIGN.md) | v2 기록(지금 기준 아님) |
