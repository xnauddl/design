/* 순수 로직 단위 테스트 — `npm test`가 build 후 dist/pure.mjs를 불러온다.
   만들기 화면 실행(IA v4 §4.3)의 단계 계획(planMake) · 다크 대상 · 다 됨 문구(makeDoneText). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAKE_STEP_ORDER, planMake, makeDoneText, makeDoneTip, joinTip, userOffSteps, makeCreatedText, hasDarkTarget, darkResultText } from '../dist/pure.mjs';

const BASE = { isPaid: true, globalsOn: 5, stylesOn: 2, link: true, rename: false, dark: false };

test('MAKE_STEP_ORDER — 만들기 → 다크 → 텍스트 스타일 → 연결 → 이름 정리', () => {
  assert.deepEqual([...MAKE_STEP_ORDER], ['create', 'dark', 'textStyles', 'bind', 'rename']);
});

test('planMake — 유료 · 옵션대로, 텍스트 스타일은 연결보다 먼저', () => {
  assert.deepEqual(planMake({ ...BASE, rename: true, dark: true }), ['create', 'dark', 'textStyles', 'bind', 'rename']);
  assert.deepEqual(planMake(BASE), ['create', 'textStyles', 'bind']);
  assert.deepEqual(planMake({ ...BASE, link: false }), ['create', 'textStyles']);
});

test('planMake — 켠 Global 0개면 만들기 없음, 켠 스타일 0개면 텍스트 스타일 없음', () => {
  assert.deepEqual(planMake({ ...BASE, globalsOn: 0 }), ['textStyles', 'bind']);
  assert.deepEqual(planMake({ ...BASE, stylesOn: 0 }), ['create', 'bind']);
  assert.deepEqual(planMake({ ...BASE, globalsOn: 0, stylesOn: 0, link: false }), []);
});

test('planMake — 무료도 만들기(Global만) · 다크 · 텍스트 스타일은 없음 (무료 규칙 F4)', () => {
  assert.deepEqual(planMake({ ...BASE, isPaid: false, dark: true, rename: true }), ['create', 'bind', 'rename']);
  assert.deepEqual(planMake({ ...BASE, isPaid: false, link: false }), ['create']);
  assert.deepEqual(planMake({ ...BASE, isPaid: false, globalsOn: 0, link: false }), []);
});

test('hasDarkTarget — 플러그인 Semantic이 있으면 참(ia-v3 13.7 D-T2)', () => {
  const light = { modeId: 'm1', name: 'Light' };
  assert.equal(hasDarkTarget([{ collectionId: 's', collection: 'Semantic', owned: 'semantic', modes: [light] }]), true);
  assert.equal(hasDarkTarget([
    { collectionId: 'g', collection: 'Global', owned: 'global', modes: [light] },
    { collectionId: 'u', collection: 'Primitives', tier: 1, modes: [light] },
  ]), false);
  assert.equal(hasDarkTarget([]), false);
});

test('darkResultText — 연결 · 스텝 · 그대로 둠 · 이미 연결 · 대상 없음 (D-T2)', () => {
  assert.deepEqual(darkResultText({ filled: 32, kept: 3, targets: 40, scaleAdded: 18 }), { text: 'Dark connected for 32 Semantic · 18 Global steps created · 3 edited Semantic kept', cls: 'ok' });
  assert.deepEqual(darkResultText({ filled: 5, kept: 0, targets: 5, modeCreated: true }), { text: 'Dark mode added · Dark connected for 5 Semantic', cls: 'ok' });
  assert.deepEqual(darkResultText({ filled: 0, kept: 0, targets: 5 }), { text: 'Dark is all connected', cls: 'ok' });
  assert.deepEqual(darkResultText({ filled: 0, kept: 2, targets: 5 }), { text: 'Dark is all connected · 2 edited Semantic kept', cls: 'ok' });
  assert.deepEqual(darkResultText({ filled: 0, kept: 0, targets: 0 }), { text: 'No Semantic to connect — none point to Global', cls: 'warn' });
});

test('darkResultText — 옮기기 줄(만든 스텝 0이면 생략) · 툴팁 없음 · 늘 앞에', () => {
  const r = darkResultText({ filled: 14, kept: 0, targets: 32, modeCreated: true, migrated: { moved: 18, added: 2 } });
  assert.deepEqual(r, { text: 'Dark setup moved (18 Semantic moved · 2 steps created) · Dark mode added · Dark connected for 14 Semantic', cls: 'ok' });
  assert.deepEqual(darkResultText({ filled: 0, kept: 0, targets: 4, migrated: { moved: 4, added: 0 } }), { text: 'Dark setup moved (4 Semantic moved) · Dark is all connected', cls: 'ok' });
});

test('makeDoneText — 한 단계씩 이어 붙이고, 하지 않은 부분은 뺀다', () => {
  assert.equal(makeDoneText({ created: { g: 24, r: 18, m: 0 }, bound: 97 }, { isPaid: true, linkOff: false }), 'Created 24 Global · 18 Semantic and connected 97 spots');
  assert.equal(
    makeDoneText({ created: { g: 24, r: 18, m: 2 }, darkFilled: 5, styles: { s: 3, a: 18 }, bound: 0, renamed: 6 }, { isPaid: true, linkOff: false }),
    'Created 24 Global · 18 Semantic · 5 Dark values · 3 text styles (18 text layers) · No spots connected · Renamed 6 layers · Skipped 2 of your own variables',
  );
  assert.equal(makeDoneText({ styles: { s: 3, a: 0 } }, { isPaid: true, linkOff: true }), '3 text styles · Not connected yet');
});

test('makeDoneText — 무료는 만들기 부분 "Global {g}개" · 무료 꼬리 없음 (무료 규칙 F4)', () => {
  assert.equal(makeDoneText({ created: { g: 12, r: 4, m: 0 }, bound: 85 }, { isPaid: false, linkOff: false }), 'Created 12 Global variables and connected 85 spots');
  assert.equal(makeDoneText({ bound: 4, renamed: 2 }, { isPaid: false, linkOff: false }), 'Connected 4 spots · Renamed 2 layers');
  assert.equal(makeDoneText({ renamed: 2 }, { isPaid: false, linkOff: true }), 'Renamed 2 layers · Not connected yet');
  assert.equal(makeCreatedText({ g: 3, r: 1 }, false), '3 Global');
  assert.equal(makeCreatedText({ g: 3, r: 1 }, true), '3 Global · 1 Semantic');
});

test('makeDoneText — 텍스트 스타일 알림은 "텍스트 스타일 {s}개" 바로 뒤 "알림 {k}개" (IA v4 §4.3 "글꼴")', () => {
  assert.equal(
    makeDoneText({ styles: { s: 2, a: 0, missing: ['a', 'b'] }, bound: 3 }, { isPaid: true, linkOff: false }),
    'Connected 3 spots · 2 text styles · 2 to check',
  );
  assert.equal(makeDoneText({ styles: { s: 1, a: 0, missing: [] } }, { isPaid: true, linkOff: false }), '1 text style');
});

test('A.18 결정 B — makeDoneText에 메인 컴포넌트 부분이 없다(메인 수는 카드 1 ✓ 아래 줄만)', () => {
  const s = makeDoneText({ created: { g: 2, r: 1, m: 0 }, styles: { s: 1, a: 3 }, bound: 5, mainsBound: ['a', 'b'] }, { isPaid: true, linkOff: false });
  assert.ok(!s.includes('메인'), s);
});

test('makeDoneText — B.35 연결 부분: n > 0 꼬리 · n = 0 · t > 0 독립 · 건너뜀 · 돌린 0 · 0은 "0곳 연결"', () => {
  const o = { isPaid: true, linkOff: false };
  assert.equal(makeDoneText({ created: { g: 1, r: 1, m: 0 }, bound: 15, tsBound: 9 }, o), 'Created 1 Global · 1 Semantic and connected 15 spots and 9 text style spots');
  assert.equal(makeDoneText({ created: { g: 1, r: 1, m: 0 }, bound: 0, tsBound: 9 }, o), 'Created 1 Global · 1 Semantic and connected 9 text style spots');
  assert.equal(makeDoneText({ created: { g: 1, r: 1, m: 0 }, tsBound: 9 }, o), 'Created 1 Global · 1 Semantic and connected 9 text style spots'); // 변수 연결 건너뜀
  assert.equal(makeDoneText({ created: { g: 1, r: 1, m: 0 }, bound: 0 }, o), 'Created 1 Global · 1 Semantic · No spots connected');
  assert.equal(makeDoneText({ created: { g: 1, r: 1, m: 0 } }, o), 'Created 1 Global · 1 Semantic'); // 건너뜀 · 스타일 0
});

// S-2(ia-v4 §2.9 "결과 문장") — 만든 것이 없으면 만들기 부분을 뺀다: g = 0 · r = 0이면 빼고, g = 0 · r > 0이면 "Semantic {r}개", 무료 g = 0이면 뺀다.
test('DS-3b S3-D16 makeDoneText — 문장형 예 표(ia-v4 §4.1b) 10줄', () => {
  const P = { isPaid: true, linkOff: false };
  const F = { isPaid: false, linkOff: false };
  assert.equal(makeDoneText({ created: { g: 5, r: 0, m: 0 }, bound: 97 }, F), 'Created 5 Global variables and connected 97 spots');
  assert.equal(makeDoneText({ created: { g: 24, r: 18, m: 0 }, bound: 97, styles: { s: 2, a: 0 }, renamed: 3 }, P), 'Created 24 Global · 18 Semantic and connected 97 spots · 2 text styles · Renamed 3 layers');
  assert.equal(makeDoneText({ created: { g: 0, r: 4, m: 0 }, bound: 12 }, P), 'Created 4 Semantic variables and connected 12 spots');
  assert.equal(makeDoneText({ created: { g: 1, r: 1, m: 0 }, bound: 15, tsBound: 9 }, P), 'Created 1 Global · 1 Semantic and connected 15 spots and 9 text style spots');
  assert.equal(makeDoneText({ created: { g: 1, r: 1, m: 0 }, bound: 0, tsBound: 9 }, P), 'Created 1 Global · 1 Semantic and connected 9 text style spots');
  assert.equal(makeDoneText({ created: { g: 1, r: 1, m: 0 }, bound: 0 }, P), 'Created 1 Global · 1 Semantic · No spots connected');
  assert.equal(makeDoneText({ created: { g: 5, r: 0, m: 0 } }, { isPaid: false, linkOff: true }), 'Created 5 Global variables · Not connected yet');
  assert.equal(makeDoneText({ bound: 4, renamed: 2 }, F), 'Connected 4 spots · Renamed 2 layers');
  assert.equal(makeDoneText({ created: { g: 24, r: 18, m: 2 }, darkFilled: 5, styles: { s: 3, a: 18, missing: ['x'] }, bound: 0, renamed: 6 }, P), 'Created 24 Global · 18 Semantic · 5 Dark values · 3 text styles (18 text layers) · 1 to check · No spots connected · Renamed 6 layers · Skipped 2 of your own variables');
  assert.equal(makeDoneText({ styles: { s: 3, a: 0 } }, { isPaid: true, linkOff: true }), '3 text styles · Not connected yet');
});

test('S-2 makeDoneText · makeCreatedText — g = 0이면 만들기 부분을 빼거나 "Semantic {r}개"만', () => {
  const paid = { isPaid: true, linkOff: false };
  const free = { isPaid: false, linkOff: false };
  assert.equal(makeDoneText({ created: { g: 0, r: 1, m: 0 }, bound: 3 }, paid), 'Created 1 Semantic variable and connected 3 spots'); // 예 (나) 유료
  assert.equal(makeDoneText({ created: { g: 0, r: 1, m: 0 }, bound: 3 }, free), 'Connected 3 spots'); // 예 (나) 무료
  assert.equal(makeDoneText({ created: { g: 0, r: 0, m: 0 }, bound: 2 }, paid), 'Connected 2 spots'); // 예 (다)
  assert.equal(makeDoneText({ created: { g: 2, r: 2, m: 0 }, bound: 5 }, paid), 'Created 2 Global · 2 Semantic and connected 5 spots'); // 예 (가)
  assert.equal(makeDoneText({ created: { g: 2, r: 0, m: 0 }, bound: 5 }, paid), 'Created 2 Global variables and connected 5 spots'); // 유료 r = 0은 무료와 같은 글(S3-D16)
  assert.equal(makeCreatedText({ g: 0, r: 0 }, true), '');
  assert.equal(makeCreatedText({ g: 0, r: 3 }, true), '3 Semantic');
  assert.equal(makeCreatedText({ g: 0, r: 3 }, false), '');
  // 직접 만든 변수라 건너뛴 수는 만들기 부분이 빠져도 남는다
  assert.equal(makeDoneText({ created: { g: 0, r: 0, m: 1 }, bound: 1 }, paid), 'Connected 1 spot · Skipped 1 of your own variable');
});

test('makeDoneText — Global에서 바꾼 자리는 머리 문장 바로 뒤 · 나머지 부분 맨 앞(다크 앞) "Global 연결 {k}곳은 Semantic으로 바꿨어요" (ia-v4 §2.9a — SC-D58)', () => {
  assert.equal(
    makeDoneText({ created: { g: 2, r: 1, m: 0 }, bound: 5, swapped: 3, darkFilled: 2 }, { isPaid: true, linkOff: false }),
    'Created 2 Global · 1 Semantic and connected 5 spots · Switched 3 Global spots to Semantic · 2 Dark values',
  );
  assert.equal(makeDoneText({ bound: 4, swapped: 0 }, { isPaid: true, linkOff: false }), makeDoneText({ bound: 4 }, { isPaid: true, linkOff: false }), 'k = 0이면 없음');
});

test('userOffSteps — "껐음"은 사용자가 끈 단계만(R8-D2 · B.16 B7)', () => {
  assert.deepEqual(userOffSteps({ isPaid: true, link: false, rename: false, dark: false }), ['dark', 'bind', 'rename']);
  assert.deepEqual(userOffSteps({ isPaid: false, link: false, rename: true, dark: false }), ['bind']); // 무료는 다크 줄 없음
  assert.deepEqual(userOffSteps({ isPaid: true, link: true, rename: true, dark: true }), []);
});

test('joinTip · makeDoneTip — 문단 사이 빈 줄, 빈 문단은 뺌 · 다 됨은 missing → notes(B.16 B4)', () => {
  assert.equal(joinTip('h', ['a', 'b'], ['n']), 'h\n\na\nb\n\nn');
  assert.equal(joinTip('', [], ['n']), 'n');
  assert.equal(joinTip('', [], []), '');
  assert.equal(makeDoneTip({ styles: { s: 1, a: 0, missing: ['F'], notes: ['a'] } }), 'F\n\na');
  assert.equal(makeDoneTip({ styles: { s: 1, a: 0, notes: ['a'] } }), 'a');
  assert.equal(makeDoneTip({}), '');
});
