# 라이선스 검증 Worker (Cloudflare Workers · 무료)

LemonSqueezy 라이선스 키를 검증하고 **ES256 서명 JWT**를 발급한다. 플러그인은 공개키로
토큰을 검증하고 캐시한다(오프라인 grace). 고정비 ~$0(무료 티어), 별도 DB 불필요.

## 1. 서명 키쌍 생성
```
node scripts/gen-license-keys.mjs
```
- 출력된 **public JWK** → `src/lib/licenseConfig.ts`의 `LICENSE_PUBLIC_JWK`에 붙여넣기.
- 출력된 **private JWK** → 아래 Worker secret으로 주입(절대 커밋 금지).

## 2. LemonSqueezy
- 스토어 생성 → **구독(연) 제품** 추가 → **License keys 활성화**, **Activation limit 비움(무제한)** — B.126: 키 1개 = Figma 계정 1개는 이 Worker가 KV로 묶는다.
- **API 키**(Settings › API) → `npx wrangler secret put LS_API_KEY` — 확인할 때마다 그 키의 주문이 환불됐는지 본다(B.126 LA-D7).
- 결제 페이지(체크아웃) URL → `licenseConfig.ts`의 `PURCHASE_URL`.
- Customer Portal URL → `PORTAL_URL`.
- **스토어 id · 상품 id** → `wrangler.toml` `[vars]`의 `LS_STORE_ID` · `LS_PRODUCT_ID`. Worker는 LS 응답의 `meta.store_id` · `meta.product_id`가 이 값과 같은 키만 받는다 — 다른 판매자 · 다른 상품의 LemonSqueezy 키로 유료가 풀리지 않게. **비워 두면 모든 키를 거부한다**(관리자 키만 동작).

## 3. 배포
```
cd workers/verify
npx wrangler kv namespace create BINDINGS     # B.126 — 나온 id를 wrangler.toml [[kv_namespaces]]에
npx wrangler secret put LICENSE_PRIVATE_JWK   # 1)의 private JWK(JSON 한 줄)
npx wrangler secret put LS_API_KEY            # B.126 — 환불 확인용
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
- 다른 상품(또는 다른 스토어)의 키 → `{ valid: false, code: "invalid" }`이고 방금 잡은 활성화 슬롯은 반납되는지 확인.

## API
`POST /verify` body `{ "key": "...", "instanceName": "..."?, "instanceId": "..."?, "action": "verify"|"deactivate"? }`

**검증(`action` 생략 또는 `"verify"`)**
→ 성공 `{ "token": "<JWT>", "instanceId": "..."? }` · 실패 `{ "valid": false, "error": "..." }`
- `instanceId` 없음 → **activate**(신규 기기 등록, `activation_limit`으로 기기 수 제한). 응답의 `instanceId`를 플러그인이 캐시에 보관.
- `instanceId` 있음 → 해당 기기로 **validate**(재검증). 실패하면 activate로 재등록(한도 적용).
- **우리 키만:** LS가 유효하다고 해도 응답 `meta.store_id` · `meta.product_id`가 `LS_STORE_ID` · `LS_PRODUCT_ID`와 다르면(또는 meta가 없으면) 거부 `{ valid: false, code: "invalid" }`. 이번 요청에서 activate로 슬롯을 잡았으면 deactivate로 되돌린다(best-effort). 두 설정이 비어 있으면 LS를 부르지 않고 `500 { valid: false, code: "server" }`.

**해제(`action: "deactivate"`)** body `{ "action": "deactivate", "key": "...", "instanceId": "..." }`
→ 성공 `{ "deactivated": true }` · 실패 `{ "deactivated": false, "error": "..." }`
- 이 기기의 활성화 슬롯을 LS에서 반납 → 같은/다른 기기에서 재활성화 가능. 플러그인 「해제」 버튼이 호출(best-effort).

- 모든 응답에 CORS 헤더(`Access-Control-Allow-Origin: *`)를 부여하고 `OPTIONS` 프리플라이트를 처리한다 — 플러그인 UI iframe에서 호출 가능.

> ⚠️ 기기 1대(activation limit=1): instance 없는 validate로 폴백하지 않으므로 한도가 실제로 적용된다. 「해제」가 LS 슬롯을 반납하므로 기기 교체도 플러그인 내에서 처리(포털 수동 해제는 폴백).

## B.126 — 키 1개 = Figma 계정 1개 (명세: `docs/ia-v4.md` §4.10 "라이선스 키 = Figma 계정 1개")
> 아래 "API" 절은 B.126 구현 PR에서 이 내용으로 바꾼다(지금 코드는 아직 기기 방식).

`POST /verify { key, user, confirm? }` — `user` = `SHA-256("{PLUGIN_ID}:{figma.currentUser.id}")`(PLUGIN_ID = `design-system-linker`) base64url.
1. 관리자 키 → 토큰(`sub: user` · 묶지 않음)
2. LS `validate`(instance 없이) → 무효 `invalid` · 만료 `expired` · 다른 상품 `invalid`
3. LS API `GET /v1/orders/{meta.order_id}`(첫 주문) → `attributes.status === 'refunded'`면 `refunded`(부분 환불 `partial_refund`은 통과) · 호출 실패면 `server`
4. KV `BINDINGS`[SHA-256(key) base64url] = `{ user, boundAt, resets: [ISO 날짜…] }`
   - 없음(또는 `user` null) + `confirm` 없음 → `{ valid:false, code:'confirm', error:'confirm' }`(플러그인이 묶기 확인 띠를 연다)
   - 없음 + `confirm: true` → 적고 토큰
   - 같은 user → 토큰 · 다른 user → `{ valid:false, code:'taken' }`
5. 토큰 클레임에 `sub: user`. `action: 'deactivate'` · activate는 없다.

### 계정 옮기기(판매자 · 1년에 1번 — LA-D4)
```
cd workers/verify
node -e "crypto.subtle.digest('SHA-256',new TextEncoder().encode(process.argv[1])).then(b=>console.log(Buffer.from(b).toString('base64url')))" "<구매자 키>"
npx wrangler kv key get --binding BINDINGS "<위 해시>"      # resets에 1년 안 날짜가 있으면 거절
npx wrangler kv key put --binding BINDINGS "<위 해시>" '{"user":null,"boundAt":null,"resets":["<오늘 ISO 날짜>", …이전 날짜]}'
```
`user`가 null이면 "없음"과 같이 다룬다 → 구매자가 새 계정에서 키를 넣으면 묶기 확인 띠가 다시 뜬다.
