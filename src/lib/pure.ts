/* 순수 로직 배럴 — node --test가 dist/pure.mjs로 불러온다(figma 의존 없음). */
export * from './tokens';
export * from './naming';
export * from './color';
export * from './colorCluster';
export * from './colorName';
export * from './palette';
export * from './roles';
export * from './i18n';
export * from './entitlements';
export * from './license';
export * from './licenseToken';
export * from './licenseCrypto';
export * from './licenseCheck';
export * from './exporters';
export * from './darkRules';
export * from './componentLike';
export * from './textStyles';
export * from './undo';
export * from './errors';
export * from './a11y';
export * from './wizard';
export * from './uiSize';
export * from './reread';
export * from './scopes';
export * from './tiers';
export * from './bindDisplay';
export * from './bindGroups';
export * from './varTable';
export * from './treeState';
export * from './selCards';
export * from './createMissing'; // 무료 — 후보 없는 값은 연결할 때 Global로(ia-v4 §2.9c — B.69)
export * from './sameValue';
export * from './varKind';
export * from './krdsType';
export { pillCorners, isPillRadius, colorSlotKey, statusOf, brandHueOf, brandPickOf, legacyStatusGroup, byLegacyOrder, statusBaseUse, autoNameKept, STATUS_MIN_C, colorRoleBases as colorRoleBasesPure, colorRoleRef as colorRoleRefPure, assignNames as assignNamesPure, nameKindOf as nameKindOfPure, familyRe as familyRePure } from './usageRoles'; // 알약 판정(sameValue.ts의 판정 집합을 받는다 — ia-v4 §2.9 S2-P2)
export * from '../component/model'; // Component Generator 분석(generator.md §4.1 — B.106)
export * from '../component/scan';
export * from '../component/group';
export * from '../component/analyze';
export * from '../component/iconkey'; // B.138 아이콘 열쇠 · Icon 이름(generator.md §3.9 ②)
export * from '../component/plan'; // 3단계 검토 · 4단계 범위 계획(generator.md §3.2 — B.107a)
export * from '../component/preview'; // 2 미리보기 줄 켜기 · 정리(generator.md §3.7 — B.115)
export * from '../component/validate';
export * from '../component/store'; // 분석 · 계획 기록(generator.md §3.2 ⑧ — B.107b)
export * from '../component/genplan'; // 7단계 생성 승인 · 생성 기록(generator.md §3.3 · §5.3 — B.108)
export * from '../component/applyplan'; // 8단계 적용 계획 · 기록(generator.md §3.6 · §8 — B.111)
export * from '../component/mapplan'; // 5단계 변수 매핑 표 계산(generator.md §3.4 · §6 — B.109)
export * from '../component/propplan'; // 6단계 속성 줄 계산(generator.md §3.5 — B.110)
export * from './styleVars'; // 도구 탭 스타일 → 변수 계획(ia-v4 §4.11b — B.127)
export * from './mergeDupes'; // 도구 탭 Merge duplicates 계획(ia-v4 §4.13 — B.143)
export * from './importers'; // JSON 가져오기 읽기 · 견주기(docs/json-import.md — B.128)
export * from '../component/arrange'; // 도구 탭 Arrange variants 배치 계산(ia-v4 §4.12 — B.130)
export * from './selectNodes'; // 레이어 고르기 부모 · 자식 겹침(ia-v4 §4.1 B.140 SD-D7)
export * from './sharedMains'; // 한 읽기의 메인 모으기 함께 쓰기(ia-v4 §7 "읽기 속도" SP-D4 — B.149)
