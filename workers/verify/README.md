# 라이선스 검증 Worker (Cloudflare Workers · 무료)

LemonSqueezy 라이선스 키를 검증하고 **ES256 서명 JWT**를 발급한다. 플러그인은 공개키로
토큰을 검증하고 캐시한다(오프라인 grace). 고정비 ~$0(무료 티어). 키 ↔ 계정 묶음은 Durable Object(B.134 — 무료 플랜 SQLite 객체).

## 1. 서명 키쌍 생성
```
node scripts/gen-license-keys.mjs
```
- 출력된 **public JWK** → `src/lib/licenseConfig.ts`의 `LICENSE_PUBLIC_JWK`에 붙여넣기.
- 출력된 **private JWK** → 아래 Worker secret으로 주입(절대 커밋 금지).

## 2. LemonSqueezy
- 스토어 생성 → **구독(연) 제품** 추가 → **License keys 활성화**, **Activation limit 비움(무제한)** — B.126: 키 1개 = Figma 계정 1개는 이 Worker가 Durable Object `KeyBinding`으로 묶는다(B.134 RS-D9 — 키마다 객체 하나가 차례로 처리해 동시에 두 계정이 묶이지 않음).
- **API 키**(Settings › API) → `npx wrangler secret put LS_API_KEY` — 확인할 때마다 그 키의 주문이 환불됐는지 본다(B.126 LA-D7).
- 결제 페이지(체크아웃) URL → `licenseConfig.ts`의 `PURCHASE_URL`.
- Customer Portal URL → `PORTAL_URL`.
- **스토어 id · 상품 id** → `wrangler.toml` `[vars]`의 `LS_STORE_ID` · `LS_PRODUCT_ID`(연 구독) · `LS_LIFETIME_PRODUCT_ID`(평생 — B.126 LA-D8, 비우면 연 구독만). Worker는 LS 응답의 `meta.store_id` · `meta.product_id`가 이 값과 같은 키만 받는다 — 다른 판매자 · 다른 상품의 LemonSqueezy 키로 유료가 풀리지 않게. **비워 두면 모든 키를 거부한다**(관리자 키만 동작).

## 3. 배포
```
cd workers/verify
npx wrangler secret put LICENSE_PRIVATE_JWK   # 1)의 private JWK(JSON 한 줄)
npx wrangler secret put LS_API_KEY            # B.126 — 환불 확인용
npx wrangler secret put UNBIND_SECRET         # B.134 — 계정 옮기기(POST /admin/unbind) 비밀
npx wrangler secret put ADMIN_KEYS            # (선택) 오너 관리자 키, 쉼표 구분
npx wrangler deploy
```
- `wrangler.toml`의 `LICENSE_ISS`/`LICENSE_AUD`는 `licenseConfig.ts`와 **일치**시킬 것. `LS_STORE_ID` · `LS_PRODUCT_ID`를 채웠는지 확인할 것.

## 4. 플러그인 연결
- 배포 후 `*.workers.dev` URL을 `licenseConfig.ts`의 `VERIFY_URL`과
  `manifest.json`의 `networkAccess.allowedDomains`에 반영.

## 5. 테스트
- LemonSqueezy **test mode** 키로 검증 흐름 확인.
- 또는 `ADMIN_KEYS`에 넣은 오너 키로 즉시 `paid` 토큰 발급(스모크 테스트).
- 다른 상품(또는 다른 스토어)의 키 → `{ valid: false, code: "invalid" }`.
- 같은 키를 다른 Figma 계정에서 → `code: "taken"` · 환불한 키 → `code: "refunded"`.

## API
`POST /verify` body `{ "key": "...", "user": "<사용자 해시>", "pluginId": "..."?, "confirm": true? }` — 자세한 순서는 아래 "B.126".
→ 성공 `{ "token": "<JWT>" }`(클레임 `sub` = user) · 실패 `{ "valid": false, "error": "...", "code": "expired" | "invalid" | "refunded" | "confirm" | "taken" | "server" }`
- `user` 없음 → 400 `{ valid:false, error }`(code 없음 — 옛 플러그인).
- `confirm` = 처음 묶기 전 확인 요청(플러그인이 띠를 연다). `confirm: true`로 다시 보내면 묶는다.
- **우리 키만:** 응답 `meta.store_id` · `meta.product_id`가 `LS_STORE_ID` · `LS_PRODUCT_ID` · `LS_LIFETIME_PRODUCT_ID` 어느 쪽과도 다르면 `invalid`. 토큰 클레임 `lexp` = 키 만료(초) — LS `expires_at`이 있을 때만(평생 · 관리자 키는 없음)(B.126 LA-D8 Q2). 평생 키도 토큰은 30일마다 다시 받는다(환불 · 묶음 확인은 같음). 두 설정이 비어 있으면 LS를 부르지 않고 `500 code server`. `KEY_BINDING`이 없어도 `500 code server`.
- 모든 응답에 CORS 헤더(`Access-Control-Allow-Origin: *`)를 부여하고 `OPTIONS` 프리플라이트를 처리한다 — 플러그인 UI iframe에서 호출 가능.
- 기기 수는 세지 않는다(같은 계정이면 몇 대든). 해제(deactivate) 요청도, 플러그인의 키 지우기 버튼도 없다(B.126 LA-D5 — 계정 단위).

## B.126 — 키 1개 = Figma 계정 1개 (명세: `docs/ia-v4.md` §4.10 "라이선스 키 = Figma 계정 1개")

`POST /verify { key, user, confirm? }` — `user` = `SHA-256("{PLUGIN_ID}:{figma.currentUser.id}")`(PLUGIN_ID = `design-system-linker`) base64url.
1. 관리자 키 → 토큰(`sub: user` · 묶지 않음)
2. LS `validate`(instance 없이) → 무효 `invalid` · 만료 `expired` · 다른 상품 `invalid`
3. LS API `GET /v1/orders/{meta.order_id}`(첫 주문) → `attributes.status === 'refunded'`면 `refunded`(부분 환불 `partial_refund`은 통과) · 호출 실패면 `server`
4. Durable Object `KEY_BINDING`(이름 = SHA-256(key) base64url) 안 `rec` = `{ user, boundAt, resets: [ISO 날짜…] }` — 읽기 · 판정 · 쓰기를 객체 하나가 차례로(B.134 RS-D9)
   - 없음(또는 `user` null) + `confirm` 없음 → `{ valid:false, code:'confirm', error:'confirm' }`(플러그인이 묶기 확인 띠를 연다)
   - 없음 + `confirm: true` → 적고 토큰
   - 같은 user → 토큰 · 다른 user → `{ valid:false, code:'taken' }`
5. 토큰 클레임에 `sub: user`. `action: 'deactivate'` · activate는 없다.

### 계정 옮기기(판매자 · 1년에 1번 — LA-D4 · B.134 RS-D9)
```
curl -X POST "https://<worker 주소>/admin/unbind" -H "Authorization: Bearer <UNBIND_SECRET>" -H "Content-Type: application/json" -d '{"key":"<구매자 키>"}'
```
- `200 { ok, resets }` = 비움(오늘 날짜가 `resets` 맨 앞) · `404 { error, resets }` = 묶이지 않았거나 이미 비움 · `401` = 비밀 틀림(서버에 비밀이 없어도 401) · `400` = 본문/키 없음.
- **1년 1번은 판매자가 본다**(서버는 막지 않음): 먼저 `-d '{"key":"<구매자 키>","check":true}'`로 보면 바꾸지 않고 `200 { bound, resets }`만 온다. `resets`에 365일 안 날짜가 있으면 거절한다. 묶인 키 전체 목록은 없다(알려진 한계).
- 관리 경로는 curl 전용(CORS에 Authorization을 열지 않음). LemonSqueezy는 부르지 않는다.
`user`가 null이면 "없음"과 같이 다룬다 → 구매자가 새 계정에서 키를 넣으면 묶기 확인 띠가 다시 뜬다.
