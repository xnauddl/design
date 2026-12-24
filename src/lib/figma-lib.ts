/* figma 의존 모듈 배럴 — node --test가 dist/figma-lib.mjs로 불러온다.
   런타임에서 전역 `figma`를 참조하므로, 테스트는 import 전에 globalThis.figma 목을 설치한다. */
export { backgroundOf, extractFromSelection, isIconOrAvatar } from './extract';
export type { ExtractResult } from './extract';
export {
  createTokens,
  previewCreateTokens,
  createUsageRoles,
  createSemanticAliases,
  scanTextStyles,
  scanExistingTextStyles,
  createSemanticTextStyles,
  renameTextRoleVars,
  applyExistingTextStyles,
  planExistingTextStyles,
  applyTextStyleRows,
  applyRegisteredTextStyles,
  textStyleCandidateTest,
  dropRemoteClusters,
  creationOrder,
  prunePaletteColors,
  isManualVar,
  createManualVariable,
  duplicateVariable,
  deleteVariable,
  editValueToFigma,
  VarNameError,
  VarGoneError,
  USER_COLLECTION_NAME,
  GLOBAL,
  SEMANTIC,
  COMPONENT,
} from './variables';
export type { CreateSummary, SemanticSummary, TextScanResult, TextStyleResult, ApplyTextStylesResult, ApplyRegisteredResult, RoleVarRenameResult } from './variables';
export { judgeUnused, collectAliasIds, scanUnusedVariables, deleteUnusedVariables } from './unusedVars';
export { readMergePlan, runMerge } from './mergeIo'; // Merge duplicates(ia-v4 §4.13 — B.143) — 목 테스트용
export { bindSelection, collectLiveVarIds, collectLocalMains, createRole, bindSelectedItems, countUsage, findUsers, boundVariableIds, deletedBindings, unbindDeleted, countDeleted, mergeScopes, readVarInfos, loadFontWithin, resetFontWait, remoteFlags, resetRemoteMemo, rememberedRemote, modeComboOf, nearestExplicitModes } from './bind';
export { assignNames, bgKindOf, byFamilyOrder, colorRoleBases, colorRoleRef, colorSlotKey, colorUse, familyRe, nameKindOf, paddingProp, radiusName, strokeName, isOldPluginName, pickOwner } from './usageRoles';
export type { BindResult } from './bind';
export { renameSelection, writeRole, writeRoleFromName, stripRootPrefix, nameHintRole, clearRole, mainNameRole } from './rename';
export type { RenameOutcome } from './rename';
export { generateDarkMode, generateLightFromDark, darkSource, LIGHT_MODE_NAME, ensureDarkMode, findModeByName, globalDarkMode, countDarkUnfilled, darkPrereq, darkList, readDarkFill, readDarkPick, hex8, darkChangedBeforeError, DARK_MODE_NAME, DARK_FILL_KEY, DARK_PICK_KEY, collectUserAliasTargets, countUserAliasFix, fixUserAliases, UA_DARK_KEY, darkModeOf, pickDarkMode, DARK_MODE_KEY } from './themeApply';
export type { DarkMigrated, DarkFillEntry, DarkFillRecord, DarkPickEntry, DarkPickRecord } from './themeApply';
export type { DarkModeResult, LightModeResult } from './themeApply';
export { applyVariableToNodes, pickWeightStyle, SKIP_REASONS } from './applyVar';
export type { ApplyVarResult, SkipReason } from './applyVar';
export { syncGlobalHiding, scopesOf, setScopes, isAutoHidden, keepScopes, ORIG_SCOPES_KEY, SCOPE_KEPT_KEY } from './hiddenScopes';
export { peekSelection, readFrameSnapshot, countLayers, CgReadError } from '../component/read'; // B.106 분석(읽기만)
export { runGeneration, removeRun, clearRun, scanRecovery, sectionNameFor, GEN_RUN_KEY, GEN_DONE_KEY, COMPONENTS_PAGE } from '../component/generate'; // B.108 생성
export type { GenIo, GenOutcome, GenLine, GenRecoveryRow } from '../component/generate';
export { checkTargets, pickTargets, runApply, revertApply, scanApplyRecovery, fixApplyRow, runVariants, sameStructure, copyValues, verifyBeforeHide, fitRoot, lastApplyRecord, JOURNAL_KEY, ORIGINAL_KEY, REPLACED_KEY, APPLY_RUN_KEY } from '../component/apply'; // B.111 적용
export { syncVarLinks, sameVarLinks, keysFor, VAR_KEYS } from '../component/applyvars'; // B.136
export type { ApplyCtx, ApplyIo, ApplyOutcome, RevertLine, RevertReason, RunVariant } from '../component/apply';
export { applyMappings, mappingsStillFit } from '../component/mapping'; // B.109 매핑 직전 검사 · 연결
export { applyProps, propsStillFit } from '../component/props'; // B.110 속성 직전 검사 · 만들기
export { previewImport, applyImport } from './importIo'; // B.128 JSON 가져오기(docs/json-import.md §6)
export { applyPaletteSemantics, paletteRoleKind, PALETTE_ROLE_KEY } from './paletteSem'; // B.153 팔레트 기본 Semantic(ia-v4 §4.11 ①)
