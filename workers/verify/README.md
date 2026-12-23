# 라이선스 검증 Worker (Cloudflare Workers · 무료)

Polar 라이선스 키(License Keys 혜택)를 검증하고 **ES256 서명 JWT**를 발급한다. 플러그인은 공개키로
토큰을 검증하고 캐시한다(오프라인 grace). 고정비 ~$0(무료 티어). 키 ↔ 계정 묶음은 Durable Object(B.134 — 무료 플랜 SQLite 객체).

## 1. 서명 키쌍 생성
```
node scripts/gen-license-keys.mjs
```
- 출력된 **public JWK** → `src/lib/licenseConfig.ts`의 `LICENSE_PUBLIC_JWK`에 붙여넣기.
- 출력된 **private JWK** → 아래 Worker secret으로 주입(절대 커밋 금지).

## 2. Polar (B.135 — 명세 `docs/ia-v4.md` §4.10 "결제를 Polar로")
- 조직 만들기 → **License Keys 혜택** 하나(Expires 끔 · Limit Activations 끔 · Limit Usage 끔) → 상품에 이 혜택을 붙인다 — 지금 파는 것은 **평생 일회 하나, 출시가 $49.90**(B.141 LK-D7 · 2026-12-23). 연 구독은 결제 링크에서 뺐다(다시 열면 같은 혜택을 붙임). 키 1개 = Figma 계정 1개는 이 Worker가 Durable Object `KeyBinding`으로 묶는다(PL-D1 — 이름은 Polar 키 **id**라 고객이 포털에서 키를 바꿔도 같은 묶음).
- **조직 토큰**(Settings › Developers, scope `license_keys:write`) → `npx wrangler secret put POLAR_ACCESS_TOKEN`.
- `wrangler.toml` `[vars]`: `POLAR_ORGANIZATION_ID` · `POLAR_BENEFIT_ID` · `POLAR_API`(시험 `https://sandbox-api.polar.sh`) · `POLAR_API_VERSION`. **하나라도 비면 모든 키를 거부한다.** 조직 · 혜택 id가 틀리면 모든 키가 `invalid` — 배포 뒤 아는 좋은 키로 200을 먼저 확인할 것.
- 결제 페이지(체크아웃 링크 — 평생 상품만) URL → `licenseConfig.ts`의 `PURCHASE_URL` · 고객 포털 `https://polar.sh/{조직 slug}/portal` → `PORTAL_URL`.

### 환불(PL-D9 — 첫 구매 14일 안 · 이유 묻지 않음 · **일부 환불 없음**(B.141 LK-D6))
- **일부 환불은 하지 않는다** — 전액 환불만. 서버는 일부 환불(`partially_refunded`)을 따로 막지 않으므로(PRO 그대로) 판매자가 이 규칙을 지킨다.
- **평생:** 주문 › Refund, **Revoke Benefits 체크**(기본) → 키 revoked → 플러그인 `inactive`.
- **연 구독:** 주문 › Refund 뒤 구독 › **Revoke(즉시)** — 환불만으로는 혜택이 끊기지 않는다.
- Pro는 플러그인이 다음에 확인할 때 꺼진다(마지막 확인 + 24시간 뒤 첫 열기 · [Check key] 누르면 바로 · 오프라인은 최대 14일).

### 판 갈아 끼우기(PL-D7 — 분기마다 · B.141 LK-D4)
- **분기 체크리스트(1 · 4 · 7 · 10월 첫 주):**
  1. Polar 변경 기록에서 우리 판(`POLAR_API_VERSION`)의 단계(Next · Current · Deprecated)를 본다.
  2. Deprecated면 다음 판으로 `wrangler.toml`의 `POLAR_API_VERSION`을 바꾼다.
  3. 로컬 가짜 Polar로 확인: `npm run dev:license` · `npm test`.
  4. `cd workers/verify && npx wrangler deploy`
  5. 시험 키로 확인: `curl -s -X POST https://dsl-license-verify.rushlex.workers.dev/verify -H 'Content-Type: application/json' -d '{"key":"<시험 키>","user":"<해시>","pluginId":"design-system-linker"}'` → `token` 또는 알려진 `code`.
- 지금 `2027-01`은 2026-12에 Next(바뀔 수 있음) → 2027-01 첫 주 Current → 2027-07 첫 주 없어짐.
- 판이 없어지면 Polar가 `404 {"detail":"Not Found"}`로 답한다 → Worker가 `[polar] API version rejected` 로그를 남기고 502 `code:'server'`("Server error: Polar API version not accepted") — 플러그인은 캐시를 지우지 않고 오프라인처럼 버틴다(14일). `npx wrangler tail`로 이 줄이 보이면 바로 판을 바꿀 것.
- `POLAR_API_VERSION`을 Polar 판 목록의 Current로 바꾸고 sandbox에서 `/verify`를 확인한 뒤 배포. `2027-01`은 대략 2027-07 첫 주에 내려간다(추정) — 그 전에 바꿀 것. 판이 낮아 `subscription` · `order`가 없으면 키 줄 날짜와 환불 확인(`refunded`)이 빠진다(키 상태는 그대로 확인).

## 3. 배포
```
cd workers/verify
npx wrangler secret put LICENSE_PRIVATE_JWK   # 1)의 private JWK(JSON 한 줄)
npx wrangler secret put POLAR_ACCESS_TOKEN    # B.135 — Polar 조직 토큰
npx wrangler secret put UNBIND_SECRET         # B.134 — 계정 옮기기(POST /admin/unbind) 비밀
npx wrangler deploy
```
- `UNBIND_SECRET`은 **32자 이상 무작위**로 만든다 — `openssl rand -base64 32`(B.142 SE-D2).
- 관리자 키(`ADMIN_KEYS`)는 없앴다(B.142 SE-D1). 전에 넣었다면 배포 뒤 `npx wrangler secret delete ADMIN_KEYS`로 지운다(넣은 적이 없으면 "not found" 같은 오류가 나오는데 괜찮다). 시험은 100% 할인 코드로 받은 $0 주문 키로 한다.
- `wrangler.toml`의 `LICENSE_ISS`/`LICENSE_AUD`는 `licenseConfig.ts`와 **일치**시킬 것. `POLAR_ORGANIZATION_ID` · `POLAR_BENEFIT_ID`를 채웠는지 확인할 것.

## 4. 플러그인 연결
- 배포 후 `*.workers.dev` URL을 `licenseConfig.ts`의 `VERIFY_URL`과
  `manifest.json`의 `networkAccess.allowedDomains`에 반영.

## 5. 테스트
- Polar **sandbox** 키로 검증 흐름 확인(`POLAR_API` = sandbox). 로컬은 `npm run dev:license`(가짜 Polar — PL-D8).
- 실제 서버 시험은 100% 할인 코드로 받은 $0 주문 키로 한다(관리자 키는 B.142 SE-D1로 없앰).
- 다른 조직 · 다른 혜택의 키 → `{ valid: false, code: "invalid" }`.
- 같은 키를 다른 Figma 계정에서 → `code: "taken"` · 환불 · 끝난 키 → `code: "inactive"`(주문 환불만 보이면 `refunded`).

## API
`POST /verify` body `{ "key": "...", "user": "<사용자 해시>", "pluginId": "..."?, "confirm": true? }` — 자세한 순서는 아래 "B.126".
→ 성공 `{ "token": "<JWT>" }`(클레임 `sub` = user) · 실패 `{ "valid": false, "error": "...", "code": "expired" | "invalid" | "inactive" | "refunded" | "confirm" | "taken" | "server" }`
- `user` 없음 → 400 `{ valid:false, error }`(code 없음 — 옛 플러그인).
- `confirm` = 처음 묶기 전 확인 요청(플러그인이 띠를 연다). `confirm: true`로 다시 보내면 묶는다.
- **우리 키만:** validate에 `organization_id` · `benefit_id`를 함께 보내 Polar가 우리 혜택의 키만 찾는다. 404 `ResourceNotFound`(답 `Polar-Version`이 설정과 같을 때) detail: "no longer active" → `inactive` · "has expired" → `expired` · 그 밖 → `invalid`. 판이 틀린 404 · 401 · 403 · 422 · 429 · 5xx · 네트워크 · JSON 아님 · 200인데 `id` 없음 → `502 code server`(플러그인은 Pro 유지 · 다음에 다시). 토큰 클레임 `lexp` = `subscription.ends_at ?? current_period_end`(구독 키만, PL-D4) · 토큰 exp는 `ends_at`으로만 줄인다 · `ends_at`이 지났으면 `inactive` · `order.status === 'refunded'`면 `refunded`. 200인데 `status`가 `granted`가 아니면(revoked · disabled) `inactive`(B.142 SE-D8 — `status`가 없으면 지나감). 설정이 비면 Polar를 부르지 않고 `500 code server`. `KEY_BINDING`이 없어도 `500 code server`. 500 · 502 답의 `error`는 고정 글 `Server setup missing` · `Server error`이고 원인은 로그(`npx wrangler tail`)에만 남는다 — 판 거절 글만 예외(B.142 SE-D5).
- 모든 응답에 CORS 헤더(`Access-Control-Allow-Origin: *`)를 부여하고 `OPTIONS` 프리플라이트를 처리한다 — 플러그인 UI iframe에서 호출 가능. `*`인 까닭: 플러그인 창은 고정 출처가 없고 서버는 쿠키 · 로그인을 쓰지 않는다(B.142 SE-D7).
- `pluginId`는 읽지 않는다 — 누구나 꾸밀 수 있고, 게시 때 id가 바뀌어도 키 확인이 막히지 않게(B.142 SE-D9).
- 기기 수는 세지 않는다(같은 계정이면 몇 대든). 해제(deactivate) 요청도, 플러그인의 키 지우기 버튼도 없다(B.126 LA-D5 — 계정 단위).

## B.126 — 키 1개 = Figma 계정 1개 (명세: `docs/ia-v4.md` §4.10 "라이선스 키 = Figma 계정 1개")

`POST /verify { key, user, confirm? }` — `user` = `SHA-256("{PLUGIN_ID}:{figma.currentUser.id}")`(PLUGIN_ID = `design-system-linker`) base64url.
1. `/verify` 요청 한도(B.141 LK-D5) — `VERIFY_LIMIT` 바인딩(IP마다 60초에 30번) 넘으면 429 `code:'server'`
2. Polar `POST /v1/license-keys/validate` → 위 "우리 키만" 판정(B.135 PL-D5)
3. `status`가 `granted`가 아님 → `inactive`(B.142 SE-D8) · `subscription.ends_at` 지남 → `inactive` · `order.status === 'refunded'` → `refunded`(부분 환불은 통과 — 규정상 일부 환불은 하지 않음, B.141 LK-D6)
4. Durable Object `KEY_BINDING`(이름 = SHA-256("polar:" + Polar 키 id) base64url — B.135 PL-D1) 안 `rec` = `{ user, boundAt, resets: [ISO 날짜…] }` — 읽기 · 판정 · 쓰기를 객체 하나가 차례로(B.134 RS-D9)
   - 없음(또는 `user` null) + `confirm` 없음 → `{ valid:false, code:'confirm', error:'confirm' }`(플러그인이 묶기 확인 띠를 연다)
   - 없음 + `confirm: true` → 적고 토큰
   - 같은 user → 토큰 · 다른 user → `{ valid:false, code:'taken' }`
5. 토큰 클레임에 `sub: user`. `action: 'deactivate'` · activate는 없다.

### 계정 옮기기(판매자 · 1년에 1번 — LA-D4 · B.134 RS-D9)
```
curl -X POST "https://<worker 주소>/admin/unbind" -H "Authorization: Bearer <UNBIND_SECRET>" -H "Content-Type: application/json" -d '{"key":"<구매자 키>"}'
```
- 먼저 Polar validate로 키 id를 얻는다(묶음 이름). 키가 Polar에 없거나 끝났으면 `404 { code }` · Polar 문제 `502`.
- `200 { ok, resets }` = 비움(오늘 날짜가 `resets` 맨 앞) · `404 { error, resets }` = 묶이지 않았거나 이미 비움 · `401` = 비밀 틀림(서버에 비밀이 없어도 401) · `400` = 본문/키 없음.
- **1년 1번은 판매자가 본다**(서버는 막지 않음): 먼저 `-d '{"key":"<구매자 키>","check":true}'`로 보면 바꾸지 않고 `200 { bound, resets }`만 온다. `resets`에 365일 안 날짜가 있으면 거절한다. 묶인 키 전체 목록은 없다(알려진 한계).
- 관리 경로는 curl 전용(CORS에 Authorization을 열지 않음).
- 요청 한도(B.142 SE-D2): `UNBIND_LIMIT` 바인딩 — IP마다 60초에 5번, 비밀이 틀려도 센다. 넘으면 `429`. 1분 뒤 다시.
`user`가 null이면 "없음"과 같이 다룬다 → 구매자가 새 계정에서 키를 넣으면 묶기 확인 띠가 다시 뜬다.
