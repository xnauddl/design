var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));

// src/lib/i18n.ts
var STRINGS = {
  // 공통 진행/상태
  "common.exporting": "\uB0B4\uBCF4\uB0B4\uB294 \uC911\u2026",
  "common.verifying": "\uAC80\uC99D \uC911\u2026",
  "common.running": "\uC2E4\uD589 \uC911\u2026",
  // 팔레트
  "palette.invalidHex": "\uBE0C\uB79C\uB4DC\uC0C9\uC744 #RRGGBB \uD615\uC2DD\uC73C\uB85C \uC785\uB825\uD558\uC138\uC694.",
  "palette.invalidHex2": "\uBCF4\uC870\uC0C9\uC744 #RRGGBB \uD615\uC2DD\uC73C\uB85C \uC785\uB825\uD558\uC138\uC694.",
  // 추출 / 토큰 생성
  // 바인딩(적용)
  "apply.cancelRequested": "\uCDE8\uC18C\uD558\uB294 \uC911\u2026",
  // 연결 목록의 속성 이름 — API 필드명 대신 디자인 말(원래 이름은 툴팁으로).
  "bind.layerSelectTip": "\uB204\uB974\uBA74 \uCE94\uBC84\uC2A4\uC5D0\uC11C \uC774 \uB808\uC774\uC5B4\uB97C \uC120\uD0DD\uD574\uC694",
  // 리네임
  "rename.none": "\uBC14\uAFC0 \uC774\uB984\uC774 \uC5C6\uC5B4\uC694",
  // 마법사
  // 다크 테마 생성
  "dark.hint": "Semantic\uB9C8\uB2E4 Dark\uC5D0\uC11C \uC4F8 Global \uC2A4\uD15D\uC744 \uC5F0\uACB0\uD574\uC694",
  "dark.hintTip": "Global\uC740 \uBAA8\uB4DC \uC5C6\uB294 \uD314\uB808\uD2B8 \uD558\uB098\uC608\uC694. Dark\uC5D0\uC11C \uBC1D\uC740 \uBC30\uACBD\uC740 \uC5B4\uB450\uC6B4 \uC11C\uD53C\uC2A4, \uC9D9\uC740 \uBC30\uACBD\uC740 \uBE44\uC2B7\uD55C \uBC1D\uAE30\uC758 \uC9D9\uC740 \uC0C9, \uAE00\uC790 \xB7 \uD14C\uB450\uB9AC\uB294 \uBC1D\uAE30\uB97C \uB4A4\uC9D1\uC740 \uC0C9(\uAC15\uC870\uC0C9\uC740 \uC870\uAE08 \uBC1D\uAC8C)\uC744 \uAC00\uB9AC\uD0A4\uACE0(\uAC15\uC870 \uBC30\uACBD \xB7 inverse \uAE00\uC790 \xB7 \uD14C\uB450\uB9AC\uB294 \uADF8\uB300\uB85C), \uD544\uC694\uD55C \uACC4\uC5F4\uC740 50\u2013950 \uC2A4\uD15D\uC744 \uCC44\uC6CC\uC694. \uD50C\uB7EC\uADF8\uC778 Semantic\uB9CC \uC5F0\uACB0\uD558\uACE0, \uC9C1\uC811 \uB9CC\uB4E0 \uBCC0\uC218 \xB7 \uC9C1\uC811 \uACE0\uCE5C Dark \uC5F0\uACB0\uC740 \uADF8\uB300\uB85C \uB46C\uC694.",
  "dark.genBtn": "\uB2E4\uD06C \uB9CC\uB4E4\uAE30",
  // 내보내기
  "export.saved": "{format} \u2014 {file}\uB85C \uC800\uC7A5\uD588\uC5B4\uC694.",
  "export.empty": "\uB0B4\uBCF4\uB0BC \uBCC0\uC218\uAC00 \uC5C6\uC5B4\uC694. \uBA3C\uC800 \uD1A0\uD070\uC744 \uB9CC\uB4DC\uC138\uC694.",
  "export.clash": "Global\uACFC \uC774\uB984\uC774 \uAC19\uC740 Semantic {n}\uAC1C\uB294 Global \uAC12\uB9CC \uB0C8\uC5B4\uC694: {names}",
  "export.dupGlobal": 'Global\uB07C\uB9AC \uC774\uB984\uC774 \uAC19\uC740 {n}\uAC1C\uB294 "{col}" \uAC83\uB9CC \uB0C8\uC5B4\uC694: {names}',
  "export.dupGlobalMixed": "Global\uB07C\uB9AC \uC774\uB984\uC774 \uAC19\uC740 {n}\uAC1C\uB294 \uC55E \uCEEC\uB809\uC158 \uAC83\uB9CC \uB0C8\uC5B4\uC694: {names}",
  // 라이선스
  "license.needKey": "\uB77C\uC774\uC120\uC2A4 \uD0A4\uB97C \uC785\uB825\uD558\uC138\uC694.",
  // 유료 게이팅
  // 마법사 단계 라벨(WIZARD_STEPS id 기준) + 건너뜀 사유
  "wizard.step.create": "\uB9CC\uB4E4\uAE30",
  "wizard.step.dark": "\uB2E4\uD06C \uBAA8\uB4DC",
  "wizard.step.textStyles": "\uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C",
  "wizard.step.bind": "\uC5F0\uACB0",
  "wizard.step.rename": "\uC774\uB984 \uC815\uB9AC",
  // 역할 매핑 단계 — 쓰임 역할은 만들기 단계가 이미 만들었을 때(§2.12 12.10).
  // 바인딩 스킵 사유(라벨 맵)
  "reason.no-match": "\uB9E4\uCE6D \uC5C6\uC74C",
  "reason.already-bound": "\uC774\uBBF8 \uC5F0\uACB0\uB428",
  "reason.deleted-var": "\uC0AD\uC81C\uB41C \uBCC0\uC218\uC5D0 \uC5F0\uACB0\uB428",
  "reason.changed": "\uADF8 \uC0AC\uC774 \uBC14\uB01C",
  "reason.error": "\uC5F0\uACB0 \uC2E4\uD328",
  "reason.size-fraction": "\uC18C\uC218 \uD06C\uAE30(\uC815\uD655 \uC77C\uCE58\uB9CC)",
  "reason.fraction": "\uC18C\uC218 \uAC12(\uC815\uC218\uB9CC)",
  // 마법사 시퀀서 단계 결과
  "wizard.seq.stoppedPrev": "\uC774\uC804 \uB2E8\uACC4 \uC911\uB2E8\uC73C\uB85C \uAC74\uB108\uB700",
  "wizard.seq.createDone": "\uC0DD\uC131 {created} \xB7 \uAC31\uC2E0 {updated}",
  "wizard.seq.dark": "\uB2E4\uD06C \uC5F0\uACB0 {filled}\uAC1C",
  "wizard.seq.darkScale": " \xB7 \uC2A4\uD15D {g}\uAC1C \uB9CC\uB4E6",
  "wizard.seq.darkModeCreated": " \xB7 \uB2E4\uD06C \uBAA8\uB4DC \uCD94\uAC00",
  "wizard.seq.darkKept": " \xB7 \uC9C1\uC811 \uACE0\uCE5C Semantic {n}\uAC1C\uB294 \uADF8\uB300\uB85C",
  "wizard.seq.darkUpToDate": "Dark \uC5F0\uACB0\uC774 \uBAA8\uB450 \uB418\uC5B4 \uC788\uC74C",
  "wizard.seq.darkMigrate": "\uB2E4\uD06C \uAD6C\uC870\uB97C \uC62E\uACA8\uC57C \uD574\uC694 \u2014 \uD14C\uB9C8 \uD654\uBA74\uC5D0\uC11C [\uB2E4\uD06C \uB9CC\uB4E4\uAE30]\uB97C \uB20C\uB7EC \uC8FC\uC138\uC694",
  "wizard.seq.darkNoTarget": "\uD50C\uB7EC\uADF8\uC778 Semantic\uC774 \uC5C6\uC5B4 \uAC74\uB108\uB700 \u2014 \uBA3C\uC800 \uD1A0\uD070\uC744 \uB9CC\uB4DC\uC138\uC694",
  "wizard.seq.darkNothing": "\uC5F0\uACB0\uD560 Semantic\uC774 \uC5C6\uC74C \u2014 \uD50C\uB7EC\uADF8\uC778 Global\uC744 \uAC00\uB9AC\uD0A4\uB294 Semantic \uC0C9 \uBCC0\uC218\uAC00 \uD544\uC694\uD574\uC694",
  "wizard.seq.textStyles": "\uC2A4\uD0C0\uC77C \uC0DD\uC131 {created} \xB7 \uAC31\uC2E0 {updated}",
  "wizard.seq.textStylesLinked": " \xB7 \uAE00\uC790 {a}\uAC1C\uC5D0 \uC5F0\uACB0",
  "wizard.seq.textStylesMissing": " \xB7 \uC54C\uB9BC {k}\uAC1C",
  "wizard.seq.renameDone": "{count}\uAC1C \uC774\uB984 \uC801\uC6A9",
  "wizard.seq.bindDone": "{n}\uACF3 \uC5F0\uACB0",
  "wizard.seq.bindRoles": " \xB7 \uC0C8 Semantic {k}\uAC1C",
  "wizard.seq.bindTs": " \xB7 Text Style {t}\uACF3",
  "wizard.seq.bindTsOnly": "Text Style {t}\uACF3 \uC5F0\uACB0",
  "wizard.seq.bindNoneOn": "\uC5F0\uACB0\uD560 \uCF20 \uAC12\uC774 \uC5C6\uC5B4\uC694",
  "wizard.seq.bindTsFail": " \xB7 \uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C \uC5F0\uACB0 \uBABB \uD568",
  "wizard.seq.bindNone": "\uC5F0\uACB0 0\uACF3 \u2014 \uBCC0\uC218\uC640 \uAC12\uC774 \uAC19\uC740 \uACF3\uC774 \uC5C6\uC5B4\uC694",
  "wizard.seq.bindAllBound": "\uC5F0\uACB0 0\uACF3 \u2014 \uC774\uBBF8 \uBAA8\uB450 \uC5F0\uACB0\uB3FC \uC788\uC5B4\uC694",
  "wizard.seq.bindAllOff": "\uC5F0\uACB0 0\uACF3 \u2014 \uB0A8\uC740 \uACF3\uC740 \uB048 \uAC12\uC774\uC5D0\uC694",
  // 마법사 완료 요약(summarize, wizard.ts)
  /* ---------- 정적 HTML 라벨(ui.html, data-i18n[-html]) ---------- */
  "common.cancel": "\uCDE8\uC18C",
  "v4.colEmpty": "\uC774 \uCEEC\uB809\uC158\uC5D4 \uBCC0\uC218\uAC00 \uC5C6\uC5B4\uC694",
  "apply.done": "\uB808\uC774\uC5B4 {n}\uAC1C\uC5D0 {name} \uC5F0\uACB0",
  "apply.changedColor": " \xB7 \uC0C9\uC774 \uBC14\uB00C\uC5C8\uC5B4\uC694",
  "apply.changedValue": " \xB7 \uAC12\uC774 \uBC14\uB00C\uC5C8\uC5B4\uC694",
  "apply.skipped": " \xB7 {m}\uAC1C\uB294 \uB9DE\uC9C0 \uC54A\uC544 \uAC74\uB108\uB700",
  "apply.undo": " \xB7 \u2318Z\uB85C \uB418\uB3CC\uB9AC\uAE30",
  "apply.none": "\uC120\uD0DD\uD55C \uB808\uC774\uC5B4\uC5D0 {name}\uC744 \uBD99\uC77C \uACF3\uC774 \uC5C6\uC5B4\uC694",
  "apply.otherKind": "\uC774 \uBCC0\uC218\uB294 \uBD99\uC77C \uC18D\uC131\uC744 \uC815\uD560 \uC218 \uC5C6\uC5B4\uC694",
  "apply.failed": "\uC5F0\uACB0\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "apply.elsewhere": "\uB2E4\uB978 \uACF3\uC5D0 \uC5F0\uACB0",
  "apply.notInScope": "\uC774 \uBCC0\uC218\uC758 \uC6A9\uB3C4\uC5D0 \uC5C6\uC5B4\uC694",
  "apply.t.fill": "\uCC44\uC6C0",
  "apply.t.stroke": "\uC120 \uC0C9",
  "apply.t.text": "\uAE00\uC790 \uC0C9",
  "apply.t.shadow": "\uADF8\uB9BC\uC790 \uC0C9",
  "apply.t.gap": "\uAC04\uACA9",
  "apply.t.padding": "\uC548\uCABD \uC5EC\uBC31(4\uBC29\uD5A5)",
  "apply.t.padding-top": "\uC704",
  "apply.t.padding-bottom": "\uC544\uB798",
  "apply.t.padding-left": "\uC67C\uCABD",
  "apply.t.padding-right": "\uC624\uB978\uCABD",
  "apply.t.radius": "\uBAA8\uC11C\uB9AC 4\uACF3",
  "apply.t.radius-tl": "\uC67C\uCABD \uC704",
  "apply.t.radius-tr": "\uC624\uB978\uCABD \uC704",
  "apply.t.radius-bl": "\uC67C\uCABD \uC544\uB798",
  "apply.t.radius-br": "\uC624\uB978\uCABD \uC544\uB798",
  "apply.reason.no-scope": "\uC6A9\uB3C4\uC5D0 \uB9DE\uB294 \uC18D\uC131\uC774 \uC5C6\uC74C",
  "apply.reason.no-prop": "\uADF8 \uC18D\uC131\uC774 \uC5C6\uB294 \uB808\uC774\uC5B4",
  "apply.reason.not-autolayout": "\uC624\uD1A0 \uB808\uC774\uC544\uC6C3 \uC544\uB2D8",
  "apply.reason.no-stroke": "\uBCF4\uC774\uB294 \uC120 \uC5C6\uC74C",
  "apply.reason.no-shadow": "\uADF8\uB9BC\uC790 \uC5C6\uC74C",
  "apply.reason.font": "\uAE00\uAF34\uC744 \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD568",
  "apply.reason.empty-text": "\uBE48 \uAE00\uC790",
  "apply.reason.other-kind": "\uBD99\uC77C \uC18D\uC131\uC744 \uC815\uD560 \uC218 \uC5C6\uC74C",
  "apply.reason.error": "\uD53C\uADF8\uB9C8\uAC00 \uAC70\uC808\uD568",
  "vm.duplicate": "\uBCF5\uC81C",
  "vm.delete": "\uC0AD\uC81C",
  "vm.copiedShort": "\uBCF5\uC0AC\uB428",
  "vm.copyFailedShort": "\uBCF5\uC0AC \uBABB \uD568",
  "list.createVar": "\uBCC0\uC218 \uB9CC\uB4E4\uAE30",
  "newVar.type": "\uD0C0\uC785",
  "newVar.tColor": "\uC0C9",
  "newVar.tNumber": "\uC22B\uC790",
  "newVar.tString": "\uAE00\uC790",
  "newVar.tBool": "\uCC38\uAC70\uC9D3",
  "newVar.create": "\uB9CC\uB4E4\uAE30",
  "newVar.creating": "\uB9CC\uB4DC\uB294 \uC911\u2026",
  "newVar.busy": "\uB9CC\uB4DC\uB294 \uC911\uC774\uC5D0\uC694",
  "newVar.created": "\uBCC0\uC218\uB97C \uB9CC\uB4E4\uC5C8\uC5B4\uC694 \xB7 \u2318Z\uB85C \uB418\uB3CC\uB9AC\uAE30",
  "newVar.failed": "\uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "newVar.dupFailed": "\uBCF5\uC81C\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "newVar.newCollection": "Variables (\uC0C8\uB85C \uB9CC\uB4E6)",
  "del.title": "{name} \uBCC0\uC218\uB97C \uC9C0\uC6B8\uAE4C\uC694?",
  "del.aliases": "\uC774 \uBCC0\uC218\uB97C \uAC00\uB9AC\uD0A4\uB294 \uBCC0\uC218 {m}\uAC1C\uB294 '\uC0AD\uC81C\uB41C \uBCC0\uC218'\uB97C \uAC00\uB9AC\uD0A4\uAC8C \uB3FC\uC694",
  "del.layers": "\uC5F0\uACB0\uB41C \uB808\uC774\uC5B4 \xB7 \uC2A4\uD0C0\uC77C\uC740 '\uC0AD\uC81C\uB41C \uBCC0\uC218'\uAC00 \uB3FC\uC694",
  "del.confirm": "\uC0AD\uC81C",
  "del.done": "\uBCC0\uC218\uB97C \uC9C0\uC6E0\uC5B4\uC694 \xB7 \u2318Z\uB85C \uB418\uB3CC\uB9AC\uAE30",
  "del.failed": "\uC9C0\uC6B0\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "detail.selectAll": "\uBAA8\uB450 \uC120\uD0DD",
  "detail.usesNoSel": "\uB808\uC774\uC5B4\uB97C \uC120\uD0DD\uD558\uBA74 \uADF8 \uC548\uC5D0\uC11C \uCC3E\uC544\uC694",
  "edit.goTarget": "\uAC00\uB9AC\uD0A4\uB294 \uBCC0\uC218\uB85C",
  "edit.pickFilterFit": "\uAC19\uC740 \uC18D\uC131 \uBCC0\uC218",
  "edit.pickFilterAll": "\uBAA8\uB450 \uBCF4\uAE30",
  "edit.pickFilterAria": "\uD6C4\uBCF4 \uAC70\uB974\uAE30",
  "op.applyVar": "\uD074\uB9AD \uC5F0\uACB0",
  "op.createVar": "\uC0C8 \uBCC0\uC218",
  "op.dupVar": "\uBCF5\uC81C",
  "op.delVar": "\uC0AD\uC81C",
  "create.sumManual": " \xB7 \uC9C1\uC811 \uB9CC\uB4E0 \uBCC0\uC218\uB77C \uAC74\uB108\uB700 {n}",
  "common.close": "\uB2EB\uAE30",
  // 변수 관리(넓은 화면)
  "vm.search": "\uBCC0\uC218 \uAC80\uC0C9",
  "vm.copyName": "\uC774\uB984 \uBCF5\uC0AC",
  "vm.copyCss": "CSS \uBCC0\uC218\uBA85 \uBCF5\uC0AC",
  "vm.detail": "\uC0C1\uC138",
  // 변수 고치기(§4.4 고치기, PR 3.5)
  "edit.name": "\uC774\uB984",
  "edit.nameAria": "\uC774\uB984(\uC804\uCCB4 \uACBD\uB85C)",
  "edit.valueAria": "{mode} \uAC12",
  "edit.save": "\uC800\uC7A5",
  "edit.savingBtn": "\uC800\uC7A5 \uC911\u2026",
  "edit.saving": "\uC800\uC7A5 \uC911\uC774\uC5D0\uC694",
  "edit.noChange": "\uACE0\uCE5C \uAC83\uC774 \uC5C6\uC5B4\uC694",
  "edit.checkInput": "\uC785\uB825\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694",
  "edit.deleted": "\uBCC0\uC218\uAC00 \uC0AD\uC81C\uB410\uC5B4\uC694",
  "edit.conflict": "\uB2E4\uB978 \uACF3\uC5D0\uC11C \uBC14\uB00C\uC5C8\uC5B4\uC694 \xB7 \uB2EB\uACE0 \uB2E4\uC2DC \uC5F4\uC5B4 \uC8FC\uC138\uC694",
  "edit.maybeSaved": "\uC800\uC7A5\uB410\uC744 \uC218 \uC788\uC5B4\uC694 \xB7 \uB2EB\uACE0 \uB2E4\uC2DC \uC5F4\uC5B4 \uC8FC\uC138\uC694",
  "edit.partial": "\uC77C\uBD80\uB9CC \uC800\uC7A5\uB410\uC5B4\uC694",
  "edit.closedMissing": "{name}\uC740 \uC9C0\uAE08 \uBAA9\uB85D\uC5D0 \uBCF4\uC774\uC9C0 \uC54A\uC544\uC694",
  "edit.closedPartialMissing": "\uC77C\uBD80\uB9CC \uC800\uC7A5\uB410\uC5B4\uC694 \xB7 {name}\uC740 \uC9C0\uAE08 \uBAA9\uB85D\uC5D0 \uBCF4\uC774\uC9C0 \uC54A\uC544\uC694",
  "edit.nameEmptySeg": "\uC774\uB984\uC758 '/' \uC0AC\uC774\uAC00 \uBE44\uC5B4 \uC788\uC5B4\uC694",
  "edit.nameDup": "\uC774 \uCEEC\uB809\uC158\uC5D0 \uAC19\uC740 \uC774\uB984\uC774 \uC788\uC5B4\uC694",
  "edit.nameRejected": "\uD53C\uADF8\uB9C8\uAC00 \uC774 \uC774\uB984\uC744 \uBC1B\uC9C0 \uC54A\uC544\uC694",
  "edit.valueRejected": "\uD53C\uADF8\uB9C8\uAC00 \uC774 \uAC12\uC744 \uBC1B\uC9C0 \uC54A\uC544\uC694",
  "edit.scopeRejected": "\uD53C\uADF8\uB9C8\uAC00 \uC774 \uC6A9\uB3C4\uB97C \uBC1B\uC9C0 \uC54A\uC544\uC694",
  "edit.tabProps": "\uC18D\uC131",
  // 상세 팝업 탭(§4.8 VF-D35)
  "edit.tabsAria": "\uBCC0\uC218 \uC815\uBCF4",
  "edit.saveFailed": "\uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "edit.errColor": "#RRGGBB \uD615\uC2DD\uC73C\uB85C \uC801\uC5B4 \uC8FC\uC138\uC694",
  "edit.errNumber": "\uC22B\uC790\uB97C \uC801\uC5B4 \uC8FC\uC138\uC694",
  "edit.errNeedValue": "\uAC12\uC744 \uC801\uC5B4 \uC8FC\uC138\uC694",
  "edit.targetDeleted": "\uAC00\uB9AC\uD0A4\uB358 \uBCC0\uC218\uAC00 \uC0AD\uC81C\uB410\uC5B4\uC694",
  "edit.deletedTarget": "(\uC0AD\uC81C\uB41C \uBCC0\uC218)",
  "edit.changesHead": "\uC800\uC7A5\uD558\uBA74 \uBC14\uB00C\uB294 \uAC83",
  "edit.groupMove": "\uADF8\uB8F9 \uC774\uB3D9: {from} \u2192 {to}",
  "edit.newGroup": "(\uC0C8 \uADF8\uB8F9)",
  "edit.groupEmptied": "\xB7 {group} \uADF8\uB8F9\uC740 \uBE44\uC5B4\uC11C \uC0AC\uB77C\uC838\uC694",
  "edit.cssLabel": "CSS:",
  "edit.cssClash": "\xB7 {name}\uACFC CSS \uC774\uB984\uC774 \uAC19\uC544\uC838\uC694",
  "edit.pickAria": "{mode} \uBCC4\uCE6D \uACE0\uB974\uAE30",
  "edit.pickSearch": "\uBCC0\uC218 \uC774\uB984\uC73C\uB85C \uCC3E\uAE30",
  "edit.writeValue": "\uAC12\uC73C\uB85C \uC801\uAE30",
  "edit.pickOutOfRules": "\uC9C0\uAE08 \uB300\uC0C1\uC740 \uADDC\uCE59 \uBC16\uC774\uB77C \uB2E4\uC2DC \uACE0\uB97C \uC218 \uC5C6\uC5B4\uC694 \xB7 \uADF8\uB300\uB85C \uB450\uBA74 \uBC14\uB00C\uC9C0 \uC54A\uC544\uC694",
  "edit.pickNoMatch": "\uB9DE\uB294 \uBCC0\uC218\uAC00 \uC5C6\uC5B4\uC694",
  "edit.confirm": "\uACE0\uCE5C \uB0B4\uC6A9\uC744 \uBC84\uB9B4\uAE4C\uC694?",
  "edit.discard": "\uBC84\uB9AC\uAE30",
  "edit.keep": "\uACC4\uC18D \uACE0\uCE58\uAE30",
  "vm.noTier": "\uACC4\uCE35 \uC544\uB2D8",
  "vm.tierWhyOwned": "\uD50C\uB7EC\uADF8\uC778 \uCEEC\uB809\uC158",
  "vm.tierWhyEmpty": "\uD310\uB2E8\uD560 \uBCC0\uC218 \uC5C6\uC74C \xB7 \uACC4\uCE35 \uC544\uB2D8",
  "vm.tierWhyName": "\uC774\uB984 \xB7 Component",
  "vm.tierWhyAlias": "\uBCC4\uCE6D {a}/{n} \xB7 {tier}",
  "vm.tierWhyDirect": "\uC9C1\uC811 \uAC12 {d}/{n} \xB7 Global",
  "vm.dCollection": "\uCEEC\uB809\uC158",
  "vm.dScopes": "\uC6A9\uB3C4",
  // 상세 팝업 용도 고르기(ia-v4 §4.8 V-F4) — 피그마 용도 23개의 한글 이름(층 목록). 채움 하위는 요약에서 scope.sum.*.
  "scope.ALL_SCOPES": "\uBAA8\uB4E0 \uC18D\uC131",
  "scope.ALL_FILLS": "\uCC44\uC6C0",
  "scope.FRAME_FILL": "\uD504\uB808\uC784",
  "scope.SHAPE_FILL": "\uB3C4\uD615",
  "scope.TEXT_FILL": "\uAE00\uC790",
  "scope.STROKE_COLOR": "\uC120",
  "scope.EFFECT_COLOR": "\uD6A8\uACFC",
  "scope.CORNER_RADIUS": "\uBAA8\uC11C\uB9AC \uBC18\uACBD",
  "scope.WIDTH_HEIGHT": "\uB108\uBE44\uC640 \uB192\uC774",
  "scope.GAP": "\uAC04\uACA9",
  "scope.STROKE_FLOAT": "\uC120 \uB450\uAED8",
  "scope.OPACITY": "\uB808\uC774\uC5B4 \uBD88\uD22C\uBA85\uB3C4",
  "scope.COLOR_OPACITY": "\uC0C9 \uBD88\uD22C\uBA85\uB3C4",
  "scope.EFFECT_FLOAT": "\uD6A8\uACFC",
  "scope.TEXT_CONTENT": "\uAE00\uC790 \uB0B4\uC6A9",
  "scope.FONT_WEIGHT": "\uAE00\uAF34 \uAD75\uAE30",
  "scope.FONT_SIZE": "\uAE00\uC790 \uD06C\uAE30",
  "scope.LINE_HEIGHT": "\uC904 \uB192\uC774",
  "scope.LETTER_SPACING": "\uC790\uAC04",
  "scope.PARAGRAPH_SPACING": "\uBB38\uB2E8 \uAC04\uACA9",
  "scope.PARAGRAPH_INDENT": "\uBB38\uB2E8 \uB4E4\uC5EC\uC4F0\uAE30",
  "scope.FONT_FAMILY": "\uAE00\uAF34",
  "scope.FONT_STYLE": "\uAE00\uAF34 \uC2A4\uD0C0\uC77C",
  "scope.sum.FRAME_FILL": "\uD504\uB808\uC784 \uCC44\uC6C0",
  "scope.sum.SHAPE_FILL": "\uB3C4\uD615 \uCC44\uC6C0",
  "scope.sum.TEXT_FILL": "\uAE00\uC790 \uCC44\uC6C0",
  "scope.textHead": "\uAE00\uC790",
  "scope.none": "\uC5C6\uC74C \u2014 \uC5B4\uB5A4 \uC18D\uC131\uC5D0\uB3C4 \uC548 \uBCF4\uC5EC\uC694",
  "scope.boolNone": "\uCC38\uAC70\uC9D3 \uBCC0\uC218\uB294 \uC6A9\uB3C4\uB97C \uC815\uD560 \uC218 \uC5C6\uC5B4\uC694",
  "scope.emptyNote": "\uC774 \uBCC0\uC218\uB294 \uC5B4\uB5A4 \uC18D\uC131\uC5D0\uB3C4 \uBCF4\uC774\uC9C0 \uC54A\uC544\uC694",
  "vm.dDesc": "\uC124\uBA85",
  "vm.dNoUses": "\uC120\uD0DD \uC548\uC5D0\uC11C\uB294 \uC4F0\uC774\uC9C0 \uC54A\uC544\uC694.",
  // 탭
  // IA v3 레이어 › 연결(§4.6)
  // 단계 표시 · 버튼(§4.6 그림 개편 — "찾기"는 이전의 "미리보기")
  "bind.link": "\uC5F0\uACB0",
  "bind.linkN": "{n}\uACF3 \uC5F0\uACB0",
  "bind.finding": "\uCC3E\uB294 \uC911\u2026",
  "bind.needOn": "\uC5F0\uACB0\uD560 \uBCC0\uC218\uB97C \uCF1C\uC138\uC694",
  // 빈 상태(목록 자리)
  // 배지 줄
  // 트리 목록(IA v4 §2.7)
  "tree.count": "{n}\uAC1C",
  "tree.places": "{n}\uACF3",
  "tree.expand": "\uD3BC\uCE58\uAE30",
  "tree.collapse": "\uC811\uAE30",
  "tree.headAria": "{name} \uBAA8\uB450 \uCF1C\uACE0 \uB044\uAE30",
  "v4.bindTop": "\uCF20 \uACF3\uB9CC \uC5F0\uACB0\uD574\uC694",
  "bind.allOn": "\uBAA8\uB450 \uCF1C\uAE30",
  "bind.allOff": "\uBAA8\uB450 \uB044\uAE30",
  // 변수 카드 "값 → 변수"
  "bind.count": "{k}\uACF3",
  "bind.switchAria": "{name} \uC5F0\uACB0",
  // 연결 후 결과 카드
  "bind.candChanged": "\uD6C4\uBCF4\uAC00 \uBC14\uB00C\uC5C8\uC5B4\uC694 \xB7 {a}\uACF3 \uCD94\uAC00 \xB7 {b}\uACF3 \uC81C\uC678",
  // IA v3 변수 탭(§4.2~§4.4)
  "var.loading": "\uBCC0\uC218 \uC815\uBCF4\uB97C \uBD88\uB7EC\uC624\uB294 \uC911\u2026",
  "wizard.toBind": "\uC5F0\uACB0\uD558\uAE30 \u2192",
  "list.big": "\uC120\uD0DD\uC774 \uCEE4\uC11C \uC790\uB3D9\uC73C\uB85C \uC77D\uC9C0 \uC54A\uC544\uC694",
  "list.bigCount": "\uB808\uC774\uC5B4 {n}\uAC1C",
  "list.bigCountCapped": "\uB808\uC774\uC5B4 {n}\uAC1C \uC774\uC0C1",
  "list.read": "\uC77D\uAE30",
  "list.sideColAria": "{name}, \uACC4\uCE35 {badge}, {num}",
  "list.noGroup": "(\uADF8\uB8F9 \uC5C6\uC74C)",
  "list.rebase": "\uB2E4\uC2DC \uC77D\uAE30",
  "list.noMatch": "'{q}'\uC640 \uB9DE\uB294 \uBCC0\uC218\uAC00 \uC5C6\uC5B4\uC694",
  "list.searchClear": "\uAC80\uC0C9 \uC9C0\uC6B0\uAE30",
  "list.libVar": "\uB77C\uC774\uBE0C\uB7EC\uB9AC \uBCC0\uC218\uC608\uC694 \xB7 \uC6D0\uBCF8 \uD30C\uC77C\uC5D0\uC11C \uAD00\uB9AC\uD574\uC694",
  "select.capped": "\uB808\uC774\uC5B4 {found}\uAC1C\uB9CC \uC120\uD0DD\uD588\uC5B4\uC694(\uC804\uCCB4 {requested}\uAC1C)",
  "select.none": "\uC120\uD0DD\uD560 \uB808\uC774\uC5B4\uB97C \uCC3E\uC9C0 \uBABB\uD588\uC5B4\uC694 \u2014 \uC0AD\uC81C\uB410\uAC70\uB098 \uB2E4\uB978 \uD398\uC774\uC9C0\uC608\uC694",
  "select.partial": "\uB808\uC774\uC5B4 {found}\uAC1C \uC120\uD0DD \u2014 {missing}\uAC1C\uB294 \uC0AD\uC81C\uB410\uAC70\uB098 \uB2E4\uB978 \uD398\uC774\uC9C0\uC608\uC694",
  "list.dUses": "\uC4F0\uC778 \uACF3",
  "list.detailBig": "\uC120\uD0DD\uC774 \uCEE4\uC11C \uC790\uB3D9\uC73C\uB85C \uCC3E\uC9C0 \uC54A\uC544\uC694",
  "list.find": "\uCC3E\uAE30",
  "list.usesMore": "\uC678 {n}\uAC1C",
  "tab.variables": "\uBCC0\uC218",
  "tab.select": "\uC120\uD0DD",
  "tab.tools": "\uB3C4\uAD6C",
  // 도구 탭(ia-v4 §4.11a "S-6b" — B.56)
  "tools.intro": "\uB808\uC774\uC5B4\uB97C \uC120\uD0DD\uD558\uC9C0 \uC54A\uC544\uB3C4 \uD30C\uC77C\uC5D0 \uBC14\uB85C \uB9CC\uB4E4\uC5B4\uC694",
  "tools.palette": "\uBE0C\uB79C\uB4DC \uD314\uB808\uD2B8",
  "tools.paletteSub": "\uAE30\uC900 \uC0C9\uC73C\uB85C \uD1A4 \uB2E8\uACC4 \xB7 \uC5B4\uC6B8\uB9AC\uB294 \uC0C9 \xB7 \uC911\uB9BD\uC0C9\uC744 \uB9CC\uB4E4\uC5B4\uC694",
  "tools.dark": "\uB2E4\uD06C \uBAA8\uB4DC",
  "tools.darkSub": "\uB77C\uC774\uD2B8 \uC0C9\uC744 \uB4A4\uC9D1\uC5B4 \uB2E4\uD06C \uBAA8\uB4DC \uAC12\uC744 \uCC44\uC6CC\uC694",
  "tools.textStyles": "\uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C",
  "tools.textStylesSub": "\uAE30\uBCF8 \uB2E8\uACC4\uB098 \uC120\uD0DD\uD55C \uAE00\uC790\uB97C \uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C\uB85C \uB9CC\uB4E4\uC5B4\uC694",
  "tools.paletteHint": "\uAE30\uC900 \uC0C9\uC73C\uB85C Global \uC0C9 \uBCC0\uC218\uB97C \uB9CC\uB4E4\uC5B4\uC694",
  // 다크 비교 목록(ia-v4 §4.11a S-6c1 T-D19)
  "tools.darkListHead": "Semantic {n}\uAC1C",
  "tools.darkColLight": "Light",
  "tools.darkColDark": "Dark",
  "tools.darkCalc": "\uC5F0\uACB0\uB428",
  "tools.darkUser": "\uC9C1\uC811",
  "tools.darkUserTip": "\uC9C1\uC811 \uACE0\uCE5C Dark \uC5F0\uACB0\uC774\uB77C [\uB2E4\uD06C \uB9CC\uB4E4\uAE30]\uAC00 \uADF8\uB300\uB85C \uB46C\uC694",
  "tools.darkNone": "\uC5C6\uC74C",
  "tools.darkNoneTip": "[\uB2E4\uD06C \uB9CC\uB4E4\uAE30]\uB85C \uC5F0\uACB0\uD574\uC694",
  "tools.darkStaleTip": "Light\uAC00 \uBC14\uB00C\uC5B4 \uB2E4\uC2DC \uC5F0\uACB0\uD574\uC694",
  "tools.darkNoLink": "Dark \uC5F0\uACB0 \uC5C6\uC74C",
  "tools.darkRowAria": "{name} \xB7 Light {light} \xB7 Dark {dark} \xB7 {state}",
  "tools.darkReadFail": "Dark \uC5F0\uACB0 \uBAA9\uB85D\uC744 \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "tools.darkRefreshFail": "Dark \uC5F0\uACB0 \uBAA9\uB85D\uC744 \uB2E4\uC2DC \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694",
  // 텍스트 스타일 도구(§4.11a S-6c1 ③-b)
  "tools.tsHint": "\uAE30\uBCF8 \uAE00\uC790 \uB2E8\uACC4\uB97C \uB9CC\uB4E4\uC5B4\uC694 \xB7 \uC774\uB984\uC744 \uB354\uBE14\uD074\uB9AD\uD558\uBA74 \uACE0\uCE60 \uC218 \uC788\uC5B4\uC694",
  "tools.tsFamily": "\uAE00\uAF34",
  "tools.tsVars": "\uAE00\uC790 \uBCC0\uC218\uB3C4 \uB9CC\uB4E4\uC5B4 \uC5F0\uACB0\uD558\uAE30",
  "tools.tsVarsHint": "\uB044\uBA74 \uC2A4\uD0C0\uC77C\uC5D0 \uAC12\uB9CC \uB123\uC5B4\uC694",
  "tools.tsVarsTip": "\uCF1C\uBA74 \uAE00\uC790 \uD06C\uAE30 \uBCC0\uC218\uB97C \uB9CC\uB4E4\uC5B4 \uC2A4\uD0C0\uC77C\uC5D0 \uC5F0\uACB0\uD574\uC694. \uC904 \uB192\uC774 \xB7 \uC790\uAC04\uC740 px \uC815\uC218\uC77C \uB54C\uB9CC \uBCC0\uC218\uB97C \uB9CC\uB4E4\uACE0(%\uC774\uAC70\uB098 0\uC774\uBA74 \uB9CC\uB4E4\uC9C0 \uC54A\uC74C), \uAE00\uAF34 \uBCC0\uC218\uB294 \uAC12\uC774 \uAC19\uC740 \uAC83\uC774 \uC788\uC744 \uB54C\uB9CC \uC5F0\uACB0\uD574\uC694",
  "tools.tsHasTip": "\uAC19\uC740 \uC774\uB984 \xB7 \uAC19\uC740 \uAC12\uC758 \uC2A4\uD0C0\uC77C\uC774 \uC774\uBBF8 \uC788\uC5B4\uC694 \u2014 \uCF1C\uACE0 \uB9CC\uB4E4\uBA74 \uADF8 \uC2A4\uD0C0\uC77C\uC744 \uAC31\uC2E0\uD574\uC694",
  "tools.tsMake": "\uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C {k}\uAC1C \uB9CC\uB4E4\uAE30",
  "tools.tsNeedOn": "\uB9CC\uB4E4 \uC2A4\uD0C0\uC77C\uC744 \uCF1C \uC8FC\uC138\uC694",
  "tools.tsReading": "\uC2A4\uD0C0\uC77C\uC744 \uC77D\uB294 \uC911\u2026",
  "tools.tsReadFail": "\uAE30\uC874 \uC2A4\uD0C0\uC77C\uC744 \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "tools.tsRefreshFail": "\uAE30\uC874 \uC2A4\uD0C0\uC77C\uC744 \uB2E4\uC2DC \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694 \xB7 \uC774\uB984 \uACB9\uCE68\uC740 \uC608\uC804 \uBAA9\uB85D\uC73C\uB85C \uBD10\uC694",
  "tools.tsDone": "\uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C\uC744 \uB9CC\uB4E4\uC5C8\uC5B4\uC694 \xB7 \uC0C8\uB85C {c}\uAC1C \xB7 \uAC31\uC2E0 {u}\uAC1C",
  "tools.tsDoneBound": " \xB7 \uBCC0\uC218 \uC5F0\uACB0 {b}\uAC1C",
  // TS-S(ia-v4 §4.11a "TS-S" · B.72) — [읽기]로 선택 글자 후보 · 만들고 바로 연결
  "tools.tsHintSel": "\uC77D\uC740 \uAE00\uC790\uB85C \uC2A4\uD0C0\uC77C\uC744 \uB9CC\uB4E4\uACE0 \uADF8 \uAE00\uC790\uC5D0 \uBC14\uB85C \uC5F0\uACB0\uD574\uC694 \xB7 \uC774\uB984\uC744 \uB354\uBE14\uD074\uB9AD\uD558\uBA74 \uACE0\uCE60 \uC218 \uC788\uC5B4\uC694",
  "tools.tsReadNote": "\uC120\uD0DD\uD55C \uAE00\uC790\uB85C \uB9CC\uB4E4\uB824\uBA74",
  "tools.tsReadFrom": "\uC5D0\uC11C \uC77D\uC740 \uAE00\uC790",
  "tools.tsMakeLink": "\uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C {k}\uAC1C \uB9CC\uB4E4\uACE0 \uC5F0\uACB0\uD558\uAE30",
  "tools.tsSelZero": "\uC77D\uC740 \uC120\uD0DD\uC5D0 \uB9CC\uB4E4 \uAE00\uC790\uAC00 \uC5C6\uC5B4\uC694",
  "tools.tsSelZeroHint": "\uB2E4\uB978 \uB808\uC774\uC5B4\uB97C \uACE0\uB974\uACE0 [\uC77D\uAE30]\uB97C \uB2E4\uC2DC \uB204\uB974\uAC70\uB098, \uB3C4\uAD6C \uBAA9\uB85D\uC5D0\uC11C \uB2E4\uC2DC \uB4E4\uC5B4\uC624\uBA74 \uAE30\uBCF8 \uB2E8\uACC4\uB97C \uB9CC\uB4E4 \uC218 \uC788\uC5B4\uC694",
  "tools.tsSelReadFail": "\uC120\uD0DD\uD55C \uAE00\uC790\uB97C \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "palette.seedLabel": "\uAE30\uC900 \uC0C9",
  "palette.seedHex": "\uAE30\uC900 \uC0C9 hex",
  "palette.brand2Pick": "\uBCF4\uC870\uC0C9 \uACE0\uB974\uAE30",
  "palette.brand2Hex": "\uBCF4\uC870\uC0C9 hex",
  "palette.use.primary": "\uC8FC\uC0C9",
  "palette.use.secondary": "\uBCF4\uC870\uC0C9",
  "palette.use.accent-1": "\uD558\uBAA8\uB2C8 1",
  "palette.use.accent-2": "\uD558\uBAA8\uB2C8 2",
  "palette.use.accent-3": "\uD558\uBAA8\uB2C8 3",
  "palette.use.neutral": "\uC911\uB9BD",
  "palette.use.success": "\uC131\uACF5",
  "palette.use.warning": "\uACBD\uACE0",
  "palette.use.error": "\uC624\uB958",
  "palette.use.info": "\uC815\uBCF4",
  "palette.rowAria": "{family} \xB7 {use} \xB7 11\uC0C9",
  "palette.count": "{f}\uACC4\uC5F4 \xB7 {k}\uC0C9",
  "palette.make": "\uBCC0\uC218 {k}\uAC1C \uB9CC\uB4E4\uAE30",
  "palette.counting": "\uBC14\uB00C\uB294 \uBCC0\uC218\uB97C \uC138\uB294 \uC911\u2026",
  "palette.overwriteN": "\uAE30\uC874 \uBCC0\uC218 {n}\uAC1C\uC758 \uAC12\uC774 \uBC14\uB00C\uC5B4\uC694",
  "palette.overwriteMore": " \uC678 {m}\uAC1C",
  "palette.countFail": "\uBC14\uB00C\uB294 \uBCC0\uC218\uB97C \uC138\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "palette.done": "\uBE0C\uB79C\uB4DC \uD314\uB808\uD2B8\uB97C \uB9CC\uB4E4\uC5C8\uC5B4\uC694 \xB7 \uC0C8\uB85C {c}\uAC1C \xB7 \uAC12 \uBC14\uB01C {u}\uAC1C",
  "op.palette": "\uBE0C\uB79C\uB4DC \uD314\uB808\uD2B8",
  // IA v4 선택 탭(§4.1)
  "v4.selMany": "{name} \uC678 {k}\uAC1C",
  "v4.loading": "\uBD88\uB7EC\uC624\uB294 \uC911\u2026",
  "v4.rebaseTip": "\uC9C0\uAE08 \uCE94\uBC84\uC2A4 \uC120\uD0DD\uC73C\uB85C \uB2E4\uC2DC \uC77D\uAE30",
  "v4.rebaseTipEmpty": "\uCE94\uBC84\uC2A4\uC5D0 \uC120\uD0DD\uC774 \uC5C6\uC5B4\uC694 \u2014 \uB204\uB974\uBA74 \uC120\uD0DD \uC548\uB0B4\uB85C \uBC14\uB00C\uC5B4\uC694",
  "v4.noSel": "\uB514\uC790\uC778\uC5D0\uC11C \uB808\uC774\uC5B4\uB97C \uC120\uD0DD\uD558\uC138\uC694",
  "v4.noVarsFile": "\uC774 \uD30C\uC77C\uC5D4 \uC544\uC9C1 \uBCC0\uC218\uAC00 \uC5C6\uC5B4\uC694",
  "v4.reading": "\uC120\uD0DD\uC744 \uC77D\uB294 \uC911\u2026",
  "v4.libOnly": "\uB77C\uC774\uBE0C\uB7EC\uB9AC \uBCC0\uC218\uB9CC \uC368\uC694 \xB7 \uC5F0\uACB0\uC740 \uD53C\uADF8\uB9C8 \uC624\uB978\uCABD \uD328\uB110\uC5D0\uC11C \uD574\uC694",
  "v4.libSame": "\uB77C\uC774\uBE0C\uB7EC\uB9AC\uC5D0 \uAC19\uC740 \uAC12 {k}\uACF3 \u2014 \uC624\uB978\uCABD \uD328\uB110\uC5D0\uC11C \uC5F0\uACB0\uD574\uC694",
  // 문구 임시 — UX 라이팅 단계에서 확정(2026-11-19 사용자, IA v4 §4.1 상태 5)
  "v4.makeArrow": "\uBCC0\uC218 \uB9CC\uB4E4\uAE30 \u2192",
  "v4.find0": "\uC5F0\uACB0\uD560 \uACF3",
  "v4.linkPlaces": "\uC5F0\uACB0\uD560 \uACF3 {m}\uACF3",
  "v4.makeValues": "\uC0C8\uB85C \uB9CC\uB4E4 \uAC12 {n}\uAC1C",
  "v4.makeLinkN": "{n}\uAC1C \uB9CC\uB4E4\uACE0 {p}\uACF3 \uC5F0\uACB0 \u2192",
  "v4.findTip": "\uC778\uC2A4\uD134\uC2A4 \uC548\uCABD \xB7 \uC228\uAE34 \uB808\uC774\uC5B4 \uC81C\uC678 \u2014 \uC778\uC2A4\uD134\uC2A4\uC758 \uBA54\uC778 \uCEF4\uD3EC\uB10C\uD2B8\uB294 \uD3EC\uD568",
  "v4.mainsLine": "\uC120\uD0DD \uBC16 \uBA54\uC778 \uCEF4\uD3EC\uB10C\uD2B8 {c}\uAC1C\uB3C4 \uD568\uAED8 \uC5F0\uACB0\uD574\uC694",
  "v4.mainsMore": "\uC678 {n}\uAC1C",
  "v4.allBoundMains": "\uBA54\uC778 \uCEF4\uD3EC\uB10C\uD2B8 {c}\uAC1C\uB3C4 \uD568\uAED8 \uC5F0\uACB0\uD588\uC5B4\uC694",
  "v4.linkN": "{n}\uACF3 \uC5F0\uACB0",
  "v4.allBound": "\u2713 \uCC3E\uC740 \uAC12\uC740 \uBAA8\uB450 \uC5F0\uACB0\uB3FC \uC788\uC5B4\uC694",
  "v4.allLinked": "\u2713 \uC5F0\uACB0\uD560 \uACF3\uC740 \uBAA8\uB450 \uC5F0\uACB0\uB410\uC5B4\uC694",
  // 삭제된 연결이 있을 때(카드 3의 값 — ia-v4 §4.1 B.65): m = n = 0이어도 ✓ 대신. ✓ 없음.
  "v4.noNewLinks": "\uC0C8\uB85C \uC5F0\uACB0\uD560 \uACF3\uC740 \uC5C6\uC5B4\uC694",
  "v4.viewVars": "\uBCC0\uC218 \uBCF4\uAE30",
  "v4.nothingToLink": "\uC5F0\uACB0\uD560 \uC218 \uC788\uB294 \uAC12\uC774 \uC5C6\uC5B4\uC694",
  "v4.fixPlacesChip": "\uC190\uBCFC \uACF3 {s}\uACF3",
  "v4.skipFixHead": "\uC190\uBCFC \uC218 \uC788\uB294 \uACF3",
  "v4.skippedTitle": "\uAC74\uB108\uB6F4 \uACF3",
  "reasonHelp.fraction": "\uC815\uC218\uB85C \uB9DE\uCD94\uBA74 \uB2E4\uC74C\uC5D0 \uC5F0\uACB0\uB3FC\uC694",
  "reasonHelp.size-fraction": "\uD06C\uAE30\uB97C \uC815\uC218\uB85C \uB9DE\uCD94\uBA74 \uC5F0\uACB0\uB3FC\uC694",
  "reasonHelp.deleted-var": "\uCCAB \uD654\uBA74 [\uC5F0\uACB0 \uD480\uAE30]\uB85C \uC815\uB9AC\uD574\uC694",
  "bind.skipSelectBtn": "\uC120\uD0DD \u203A",
  "v4.bindListAria": "\uC5F0\uACB0\uD560 \uBCC0\uC218",
  "v4.linked": "{n}\uACF3 \uC5F0\uACB0 \xB7 \u2318Z\uB85C \uB418\uB3CC\uB9AC\uAE30",
  "v4.linkedSkipped": " \xB7 \uAC74\uB108\uB700 {m}",
  "bind.swappedTail": " \xB7 Global \uC5F0\uACB0 {k}\uACF3\uC740 Semantic\uC73C\uB85C \uBC14\uAFE8\uC5B4\uC694",
  // ia-v4 §2.9a(SC-D58)
  "bind.createdTail": " \xB7 \uBCC0\uC218 {k}\uAC1C \uB9CC\uB4E6",
  // ia-v4 §2.9c(B.69) — 무료 연결이 만든 변수 수(재사용은 세지 않음)
  "v4.tsPlaces": "Text Style {t}\uACF3",
  "v4.readCancelled": "\uC77D\uAE30\uB97C \uCDE8\uC18C\uD588\uC5B4\uC694",
  "v4.reread": "\uB2E4\uC2DC \uC77D\uAE30",
  "v4.tsReadFailed": "\uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C\uC744 \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694",
  // B.73 — 로컬 변수 0개 텍스트 스타일 미리보기 실패 줄
  "v4.fixPlaces": "\uC190\uBCFC \uACF3 {s}\uACF3",
  "v4.view": "\uBCF4\uAE30",
  "v4.usesTip": "\uC778\uC2A4\uD134\uC2A4 \uC548\uCABD \uD3EC\uD568",
  "v4.places": "{n}\uACF3",
  "v4.deletedN": "\uC0AD\uC81C\uB41C \uBCC0\uC218 {n}\uACF3",
  "v4.select": "\uC120\uD0DD",
  "v4.unbind": "\uC5F0\uACB0 \uD480\uAE30",
  "v4.unbound": "\uC0AD\uC81C\uB41C \uBCC0\uC218 \uC5F0\uACB0 {k}\uACF3\uC744 \uD480\uC5C8\uC5B4\uC694 \xB7 \u2318Z\uB85C \uB418\uB3CC\uB9AC\uAE30",
  "v4.unboundFailed": " \xB7 {m}\uACF3\uC740 \uD480\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "v4.unbindFail.font": "\uAE00\uAF34\uC744 \uBD88\uB7EC\uC62C \uC218 \uC5C6\uC74C",
  "v4.unbindFail.error": "\uC624\uB958",
  "v4.rename": "\uC774\uB984 \uC815\uB9AC",
  "v4.back": "\uB3CC\uC544\uAC00\uAE30",
  "v4.backHome": "\u2190 \uB3CC\uC544\uAC00\uAE30",
  "v4.subBind": "\uC5F0\uACB0",
  "v4.varEmpty": "\uC544\uC9C1 \uBCC0\uC218\uAC00 \uC5C6\uC5B4\uC694",
  "v4.makeFromSel": "\uC120\uD0DD\uC5D0\uC11C \uBCC0\uC218 \uB9CC\uB4E4\uAE30",
  "tab.settings": "\uC124\uC815",
  // 최소화(IA v3 §4.9)
  "ui.minimize": "\uCD5C\uC18C\uD654",
  "ui.export": "\uCF54\uB4DC\uB85C \uB0B4\uBCF4\uB0B4\uAE30",
  "ui.enlarge": "\uCC3D \uD06C\uAC8C \uBCF4\uAE30",
  "ui.shrink": "\uCC3D \uC791\uAC8C \uBCF4\uAE30",
  "ui.expand": "\uD3BC\uCE58\uAE30",
  "ui.expandBusy": "\uD3BC\uCE58\uAE30 \xB7 \uC791\uC5C5 \uC911",
  "ui.expandFail": "\uD3BC\uCE58\uAE30 \xB7 \uC2E4\uD328\uD55C \uC791\uC5C5 \uC788\uC74C",
  // 선택 표시줄(§4.1)
  "sel.unnamed": "(\uC774\uB984 \uC5C6\uC74C)",
  // 변수 만들기 화면(IA v4 §4.3)
  "make.title": "\uBCC0\uC218 \uB9CC\uB4E4\uAE30",
  "make.noSelTip": "\uC120\uD0DD\uC774 \uC5C6\uC5B4\uC694 \u2014 \uC0C8 \uBCC0\uC218\uB294 \uBCC0\uC218 \uD0ED\uC5D0\uC11C \uB9CC\uB4E4\uC5B4\uC694",
  "make.subRight": "\uC5D0\uC11C \uCC3E\uC740 \uAC12",
  "make.top": "\uCF20 \uAC12\uB9CC \uB9CC\uB4E4\uAC70\uB098 \uC788\uB294 \uBCC0\uC218\uC5D0 \uC5F0\uACB0\uD574\uC694",
  "make.freeBox": "\uBB34\uB8CC: Global \uBCC0\uC218\uB9CC",
  "make.freeBoxPaid": "Semantic \xB7 \uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C \xB7 \uB2E4\uD06C \uBAA8\uB4DC",
  "make.freeSemTop": "\u{1F512} Semantic\uC740 \uC720\uB8CC\uC608\uC694",
  "make.globalN": "Global {g}\uAC1C",
  // 무료 규칙(IA v4 §4.9 F2 · §4.3a F8)
  "paid.semantic": "Semantic \uBCC0\uC218\uB294 \uC720\uB8CC\uC608\uC694",
  // 선택 탭 만들기 카드(IA v4 §4.1 "만들기 카드" — 상태 6)
  "mkc.subFree": "\uCC3E\uC740 \uAC12\uC73C\uB85C Global \uBCC0\uC218\uB97C \uB9CC\uB4E4\uC5B4\uC694 \xB7 \uAC1C\uC218 \uC81C\uD55C\uC740 \uC5C6\uC5B4\uC694",
  "mkc.subPaid": "\uCC3E\uC740 \uAC12\uC73C\uB85C Global \xB7 Semantic \uBCC0\uC218\uB97C \uB9CC\uB4E4\uACE0 \uC5F0\uACB0\uD574\uC694",
  "mkc.link": "{o}\uACF3 \uC5F0\uACB0 \u2192",
  "mkc.label": "{name}\uC5D0\uC11C \uB9CE\uC774 \uC4F4 \uAC12",
  "mkc.titleLib": "\uBCC0\uC218\uAC00 \uC548 \uBD99\uC740 \uAC12 {n}\uACF3",
  // 문구 임시 — UX 라이팅 단계에서 확정(2026-11-19 사용자, IA v4 §4.1 상태 5)
  "mkc.noDefault": "\uAE30\uBCF8\uC73C\uB85C \uB9CC\uB4E4 \uAC12\uC774 \uC5C6\uC5B4\uC694 \u2014 \uB9CC\uB4E4\uAE30 \uD654\uBA74\uC5D0\uC11C \uACE8\uB77C\uC694",
  "mkc.moreNote": "\uC678 {k}\uAC1C \u2014 \uB9CC\uB4E4\uAE30 \uD654\uBA74\uC5D0\uC11C \uBAA8\uB450 \uBCF4\uACE0 \uACE8\uB77C\uC694",
  "mkc.readFailed": "\uC120\uD0DD\uC744 \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "make.license": "\uB77C\uC774\uC120\uC2A4 \u2192",
  "make.tabsAria": "\uB9CC\uB4E4 \uAC83",
  "make.semTop": "\uCF20 Global\uC744 \uB530\uB77C \uD568\uAED8 \uB9CC\uB4E4\uC5B4\uC694",
  "make.tsTop": "\uCF20 \uC2A4\uD0C0\uC77C\uB9CC \uB4F1\uB85D\uD574\uC694",
  "make.semNone": "\uCF20 Global\uC774 \uC5C6\uC5B4 \uB9CC\uB4E4 Semantic\uC774 \uC5C6\uC5B4\uC694",
  "make.semZero": "\uB9CC\uB4E4 Semantic\uC774 \uC5C6\uC5B4\uC694",
  "make.after": "\uB9CC\uB4E0 \uB4A4",
  "make.optLink": "\uBC14\uB85C \uC5F0\uACB0",
  "make.optRename": "\uC774\uB984 \uC815\uB9AC",
  "make.optDark": "\uB2E4\uD06C \uBAA8\uB4DC",
  "common.paidTag": "\uC720\uB8CC",
  "make.run": "\uBCC0\uC218 \uB9CC\uB4E4\uAE30",
  "make.runN": "\uBCC0\uC218 {g}\uAC1C \uB9CC\uB4E4\uAE30",
  "make.runLinkN": "{g}\uAC1C \uB9CC\uB4E4\uACE0 {p}\uACF3 \uC5F0\uACB0",
  "make.needLink": "\uB9CC\uB4E4 \uBCC0\uC218\uAC00 \uC5C6\uC5B4\uC694 \u2014 \uBC14\uB85C \uC5F0\uACB0\uC744 \uCF1C \uC8FC\uC138\uC694",
  "make.nothing": "\uB9CC\uB4E4 \uBCC0\uC218\uB3C4 \uC5F0\uACB0\uD560 \uACF3\uB3C4 \uC5C6\uC5B4\uC694",
  "make.runStyles": "\uC2A4\uD0C0\uC77C {t}\uAC1C \uB9CC\uB4E4\uAE30",
  "make.needOn": "\uB9CC\uB4E4 \uAC12\uC744 \uCF1C \uC8FC\uC138\uC694",
  "make.counting": "\uC138\uB294 \uC911\u2026",
  "make.countFail": "\uC138\uC9C0 \uBABB\uD588\uC5B4\uC694",
  // 만들 수 미리보기 실패(ia-v4 §4.3 "만들 수" · B.46)
  "make.countGR": "Global {g}\uAC1C \xB7 Semantic {r}\uAC1C",
  "make.countStyles": " \xB7 \uC2A4\uD0C0\uC77C {t}\uAC1C",
  "make.tagHas": "\uC788\uC74C",
  "make.tagHasTip": "\uAC19\uC740 \uC774\uB984 \uBCC0\uC218\uAC00 \uC788\uC5B4 \uAC12\uB9CC \uB9DE\uCDB0\uC694",
  "make.tagReuse": "\uC788\uB294 \uBCC0\uC218",
  "make.tagReuseTip": "\uAC12\uC774 \uAC19\uC740 \uBCC0\uC218\uAC00 \uC788\uC5B4 \uC0C8\uB85C \uB9CC\uB4E4\uC9C0 \uC54A\uACE0 \uADF8\uAC83\uC744 \uC368\uC694",
  "make.tagManual": "\uC9C1\uC811 \uB9CC\uB4E0 \uBCC0\uC218",
  "make.tagManualTip": "\uC9C1\uC811 \uB9CC\uB4E0 \uBCC0\uC218\uB77C \uB36E\uC5B4\uC4F0\uC9C0 \uC54A\uC544\uC694",
  "make.rowAria": "{name} \uB9CC\uB4E4\uAE30",
  "make.semNote": "\uB808\uC774\uC5B4\uC5D0\uB294 Semantic\uC774 \uBD99\uC5B4\uC694 \xB7 Global\uC744 \uB044\uBA74 \uADF8 Semantic\uB3C4 \uBE60\uC838\uC694",
  "make.tsNote": "\uC774\uB984\uC744 \uB354\uBE14\uD074\uB9AD\uD558\uBA74 \uACE0\uCE60 \uC218 \uC788\uC5B4\uC694 \xB7 \uC2A4\uD0C0\uC77C\uC5D0 \uC4F8 \uAE00\uC790 \uD06C\uAE30 \xB7 \uC904 \uB192\uC774 \xB7 \uC790\uAC04 \uBCC0\uC218\uB3C4 \uD568\uAED8 \uB9CC\uB4E4\uC5B4\uC694",
  "make.tsDup": "\uC2A4\uD0C0\uC77C \uC774\uB984\uC774 \uACB9\uCCD0\uC694",
  "make.tsExists": "\uC774\uBBF8 \uC788\uB294 \uC2A4\uD0C0\uC77C \uC774\uB984\uC774\uC5D0\uC694",
  "make.tsHasTip": "\uAC19\uC740 \uAC12\uC758 \uC2A4\uD0C0\uC77C\uC774 \uC788\uC5B4 \uC774\uB984\uB9CC \uB9DE\uCDB0\uC694",
  "make.tsEditAria": "\uC2A4\uD0C0\uC77C \uC774\uB984",
  "make.zero": "\uC774 \uC120\uD0DD\uC5D0\uC11C \uCC3E\uC740 \uAC12\uC774 \uC5C6\uC5B4\uC694",
  "make.runLocked": "\uB9CC\uB4DC\uB294 \uB3D9\uC548\uC740 \uBC14\uAFC0 \uC218 \uC5C6\uC5B4\uC694",
  "make.partialTitle": "\uC77C\uBD80 \uB2E8\uACC4\uAC00 \uB05D\uB098\uC9C0 \uC54A\uC558\uC5B4\uC694",
  "make.partialKept": "\uB9CC\uB4E0 \uBCC0\uC218\uB294 \uB0A8\uC544 \uC788\uC5B4\uC694 \xB7 \uBCC0\uC218 \uD0ED\uC5D0\uC11C \uBCFC \uC218 \uC788\uC5B4\uC694",
  "make.partialStatus": "\uBCC0\uC218 \uB9CC\uB4E4\uAE30 \uC77C\uBD80 \uC2E4\uD328",
  "make.stepOf": "{i}/{n}\uB2E8\uACC4",
  "make.stepOff": "\uAED0\uC74C",
  "make.run.create": "\uB9CC\uB4DC\uB294 \uC911\u2026",
  "make.run.dark": "\uB2E4\uD06C \uBAA8\uB4DC \uB9CC\uB4DC\uB294 \uC911\u2026",
  "make.run.textStyles": "\uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C \uB4F1\uB85D\uD558\uB294 \uC911\u2026",
  "make.run.bind": "\uC5F0\uACB0\uD558\uB294 \uC911\u2026",
  "make.run.rename": "\uC774\uB984 \uBC14\uAFB8\uB294 \uC911\u2026",
  "make.cancelled": "\uCDE8\uC18C\uD588\uC5B4\uC694",
  "make.cancelledUpTo": "\uCDE8\uC18C\uD588\uC5B4\uC694 \xB7 {step}\uAE4C\uC9C0 \uB410\uC5B4\uC694",
  "make.done.create": "Global {g}\uAC1C \xB7 Semantic {r}\uAC1C",
  "make.done.semOnly": "Semantic {r}\uAC1C",
  "make.done.swapped": "Global \uC5F0\uACB0 {k}\uACF3\uC740 Semantic\uC73C\uB85C \uBC14\uAFE8\uC5B4\uC694",
  // ia-v4 §2.9a(SC-D58) — 다 됨 글 나머지 맨 앞
  "make.done.dark": "\uB2E4\uD06C {k}\uAC1C",
  "make.done.styles": "\uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C {s}\uAC1C",
  "make.done.missing": "\uC54C\uB9BC {k}\uAC1C",
  "make.done.stylesLinked": "\uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C {s}\uAC1C(\uAE00\uC790 {a}\uAC1C)",
  "make.done.rename": "\uC774\uB984 {c}\uAC1C \uC815\uB9AC",
  "make.done.manual": "\uC9C1\uC811 \uB9CC\uB4E0 \uBCC0\uC218\uB77C \uAC74\uB108\uB700 {m}",
  "make.done.notLinked": "\uC5F0\uACB0\uC740 \uC544\uC9C1 \uC548 \uD588\uC5B4\uC694",
  "make.done.madeG": "Global \uBCC0\uC218 {g}\uAC1C",
  "make.done.madeR": "Semantic \uBCC0\uC218 {r}\uAC1C",
  "make.done.places": "{n}\uACF3",
  "make.done.placesTs": "{n}\uACF3 \xB7 Text Style {t}\uACF3",
  "make.done.placesTsOnly": "Text Style {t}\uACF3",
  "make.done.noPlace": "\uBCC0\uC218\uB97C \uC5F0\uACB0\uD55C \uACF3\uC740 \uC5C6\uC5B4\uC694",
  "make.done.sentCreateBind": "{c}\uB97C \uB9CC\uB4E4\uACE0 {b}\uC5D0 \uC5F0\uACB0\uD588\uC5B4\uC694",
  "make.done.sentCreate": "{c}\uB97C \uB9CC\uB4E4\uC5C8\uC5B4\uC694",
  "make.done.sentBind": "{b}\uC5D0 \uC5F0\uACB0\uD588\uC5B4\uC694",
  "common.view": "\uBCF4\uAE30",
  // 공통 상태 줄(§4.1·§2.3)
  "status.paid": "\uC720\uB8CC \uAE30\uB2A5\uC774\uC5D0\uC694 \xB7 \uC124\uC815 \u203A \uB77C\uC774\uC120\uC2A4\uC5D0\uC11C \uD480 \uC218 \uC788\uC5B4\uC694",
  "status.paidAction": "\uB77C\uC774\uC120\uC2A4 \u2192",
  "lock.tipSuffix": "\uC720\uB8CC \uAE30\uB2A5 \xB7 \uC124\uC815 \u203A \uB77C\uC774\uC120\uC2A4",
  "status.noSelection": "\uC120\uD0DD\uC774 \uC5C6\uC5B4\uC694 \u2014 \uCE94\uBC84\uC2A4\uC5D0\uC11C \uB808\uC774\uC5B4\uB97C \uC120\uD0DD\uD558\uC138\uC694",
  "status.failed": "{op} \uC2E4\uD328",
  "status.view": "\uBCF4\uAE30",
  // 작업 이름 — 최소화 중 실패 안내("{op} 실패 · [보기]")
  "op.extract": "\uCD94\uCD9C",
  "op.dark": "\uB2E4\uD06C \uB9CC\uB4E4\uAE30",
  "op.textStyles": "\uD14D\uC2A4\uD2B8 \uC2A4\uD0C0\uC77C \uB9CC\uB4E4\uAE30",
  "op.bind": "\uC5F0\uACB0",
  "op.rename": "\uC774\uB984 \uC815\uB9AC",
  "op.export": "\uB0B4\uBCF4\uB0B4\uAE30",
  "op.unbind": "\uC0AD\uC81C\uB41C \uBCC0\uC218 \uC5F0\uACB0 \uD480\uAE30",
  "op.updateVar": "\uACE0\uCE58\uAE30",
  "op.wizard": "\uD55C \uBC88\uC5D0 \uC815\uB9AC",
  // 변수 탭 하위 화면(PR 1 중간 상태)
  // 단계 레일(#5) — 만들기 4단계 · 적용 3단계
  // 플러그인 설정(#19) — 설정 탭에만
  "settings.title": "\uAE30\uBCF8\uAC12",
  "settings.hint": "\uB9CC\uB4E4\uAE30 \xB7 \uC5F0\uACB0 \xB7 \uC774\uB984 \uC815\uB9AC\uC5D0 \uC4F0\uB294 \uAC12\uC774\uC5D0\uC694",
  "settings.base": "\uAE30\uC900 \uD06C\uAE30",
  "settings.depth": "\uC774\uB984 \uC815\uB9AC \uAE4A\uC774",
  // 수동·폴백 행의 값 입력 칸 툴팁(칸이 좁아 라벨 대신 툴팁으로 설명한다).
  // 격자로 옮긴 값이 허용오차 밖이면 스냅은 되고 연결만 실패한다 — 실제로 옮겼을 때만 붙이는 꼬리.
  // 격자는 설정에서 고르는 값이라 스냅은 정책이 아니라 선택이다 — 색 정리와 같은 되돌리기.
  // 마법사 카드
  // 칩의 「변수연결」과 체크박스의 「역할 매핑」을 가르는 범례 — 붙여 쓴 「변수연결」은
  // 파이프 칩(wizard.step.bind) 표기 그대로다(적용 탭 카드 제목은 띄어 쓴 「변수 연결」).
  // 공통(정적 라벨)
  // 온보딩 / 가이드
  // 첫 실행 배너(온보딩 흡수)
  // 진행(파이프라인 카드)
  // 브랜드 팔레트
  "palette.brand2": "\uBCF4\uC870\uC0C9",
  "palette.harmony": "\uD558\uBAA8\uB2C8",
  "palette.neutral": "\uC911\uB9BD",
  "palette.status": "\uC0C1\uD0DC",
  "palette.harmonyTip": "\uBCF4\uC870\uC0C9\uC744 \uCF1C\uBA74 \uACE0\uB97C \uC218 \uC788\uC5B4\uC694",
  // 하모니 선택지 — 보조색을 브랜드색에서 몇 도 돌려 뽑을지.
  "harmony.complementary": "\uBCF4\uC0C9",
  "harmony.analogous": "\uC720\uC0AC",
  "harmony.triadic": "\uC0BC\uAC01",
  "harmony.split": "\uBD84\uD560\uBCF4\uC0C9",
  "harmony.tetradic": "\uC0AC\uAC01",
  // 토큰 생성
  // 토큰 행 — 체크박스·등장 횟수(N×)는 라벨을 놓을 자리가 없어 툴팁으로만 뜻을 밝힌다.
  // 텍스트 스타일
  // 스캔의 옵션이 아니라 스캔 뒤에 누르는 동작(결정 2026-08-06) — 라벨도 「~으로」가 아니라 「~ 채우기」로,
  // 지금 무슨 일이 일어나는지를 적는다.
  // 스타일 행의 이름 칸 — 파랑(등록됨) / 앰버(신규)로 갈리는 뜻을 툴팁이 말한다.
  // ×N 배지 — 1개면 그 글자로 이동, 여럿이면 전부 선택.
  // 적용(바인딩)
  "bind.nothing": "\uC5F0\uACB0\uD560 \uACF3\uC774 \uC5C6\uC5B4\uC694",
  "bind.skipCappedTip": " \xB7 \uBAA9\uB85D\uC740 {shown}\uAC1C\uAE4C\uC9C0",
  // 스킵 칩 툴팁 — 사유 건수(속성 단위)와 레이어 수가 다를 수 있어 레이어 쪽을 따로 밝힌다.
  "bind.skipChipTip": "\uB808\uC774\uC5B4 {count}\uAC1C \uC120\uD0DD \u2014 {names}",
  "bind.skipChipTipMore": "\uB808\uC774\uC5B4 {count}\uAC1C \uC120\uD0DD \u2014 {names} \uC678",
  // 리네임
  // 이름 정리 화면(IA v4 §4.4)
  "rename.top": "\uCF20 \uC774\uB984\uB9CC \uBC14\uAFD4\uC694",
  "rename.treeAria": "\uBC14\uAFC0 \uC774\uB984",
  "rename.footNote": "\uB808\uC774\uC5B4 \uC774\uB984\uB9CC \uBC14\uB00C\uC5B4\uC694 \xB7 \u2318Z\uB85C \uB418\uB3CC\uB9B4 \uC218 \uC788\uC5B4\uC694",
  "rename.applyBtn": "\uC774\uB984 \uBC14\uAFB8\uAE30",
  "rename.applyN": "{k}\uAC1C \uC774\uB984 \uBC14\uAFB8\uAE30",
  "rename.switchAria": "{name}(\uC73C)\uB85C \uBC14\uAFB8\uAE30",
  "rename.needOn": "\uBC14\uAFC0 \uC774\uB984\uC744 \uCF1C \uC8FC\uC138\uC694",
  "rename.doneStatus": "\uC774\uB984 {k}\uAC1C \uBC14\uAFC8 \xB7 \u2318Z\uB85C \uB418\uB3CC\uB9AC\uAE30",
  "rename.subRight": "\uBC14\uAFC0 \uC774\uB984 {n}\uAC1C",
  // 이름을 지키는 사유(#7b) — 미리보기의 흐린 행에 붙는다. 키는 KeepReason과 1:1.
  // 내보내기
  "export.title": "\uCF54\uB4DC\uB85C \uB0B4\uBCF4\uB0B4\uAE30",
  "export.hint": "\uB204\uB974\uBA74 \uBC14\uB85C \uCF54\uB4DC \uD30C\uC77C\uB85C \uC800\uC7A5\uB3FC\uC694",
  "export.runBtn": "\uB0B4\uBCF4\uB0B4\uAE30",
  // 셀렉트는 값이 곧 라벨이라 머리말이 없다 — 무엇을 고르는 칸인지는 툴팁이 맡는다.
  "export.formatTip": "\uB0B4\uBCF4\uB0BC \uCF54\uB4DC \uD615\uC2DD",
  "export.fmtW3c": "W3C \uD1A0\uD070 JSON",
  "export.fmtCss": "CSS \uBCC0\uC218",
  "export.fontUnitTip": "\uD3F0\uD2B8 \uD06C\uAE30 \uB2E8\uC704 \u2014 rem\uC740 \uAE30\uC900 \uD06C\uAE30\uB85C \uB098\uB220\uC694",
  // 요금제 / 라이선스
  "license.title": "\uB77C\uC774\uC120\uC2A4",
  "license.keyPlaceholder": "\uB77C\uC774\uC120\uC2A4 \uD0A4 \uC785\uB825",
  "license.verify": "\uAC80\uC99D",
  "license.clear": "\uD574\uC81C",
  "license.clearTip": "\uC774 \uAE30\uAE30\uC758 \uD65C\uC131\uD654\uB97C \uBC18\uB0A9\uD574\uC694. \uC0C8 \uAE30\uAE30\uC5D0\uC11C \uAC19\uC740 \uD0A4\uB97C \uB2E4\uC2DC \uAC80\uC99D\uD558\uBA74 \uB3FC\uC694.",
  "license.hint": "\uC720\uB8CC\uB97C \uC4F0\uBA74 \u{1F512} \uC7A0\uAE34 \uAE30\uB2A5\uC774 \uD480\uB824\uC694",
  // 한 버튼이 티어에 따라 갈린다(결정 2026-08-06) — 라벨은 두 목적지를 함께 적는다.
  "license.manage": "\uAD6C\uB3C5 \uAD00\uB9AC \u2197",
  "license.manageTip": "\uACB0\uC81C \uC218\uB2E8 \xB7 \uAE30\uAE30 \uD65C\uC131\uD654\uB97C \uAD00\uB9AC\uD558\uB294 \uD398\uC774\uC9C0\uB97C \uC5F4\uC5B4\uC694",
  "license.buy": "\uC720\uB8CC \uAD6C\uB9E4\uD558\uAE30 \u2197",
  "license.buyTip": "\uACB0\uC81C \uD398\uC774\uC9C0\uB97C \uC5F4\uC5B4\uC694",
  "license.linkPending": "\uAD6C\uB3C5 \uAD00\uB9AC \uD398\uC774\uC9C0\uB294 \uC544\uC9C1 \uC900\uBE44 \uC911\uC774\uC5D0\uC694",
  "license.devTier": "\uAC1C\uBC1C\uC6A9 \uAC15\uC81C \uD2F0\uC5B4",
  "license.devTierNote": "(\uAC80\uC99D\uB41C \uD0A4\uAC00 \uC5C6\uC744 \uB54C\uB9CC \uC801\uC6A9)",
  // PR 4 — 코드에 직접 쓰던 문구를 옮김(docs/pr4-copy-table.md). 조각을 받는 자리는 {…Part}
  // 공통 · 접근성 이름
  "tab.listAria": "\uC791\uC5C5 \uD0ED",
  "list.sideAria": "\uBCC0\uC218 \uCEEC\uB809\uC158 \xB7 \uADF8\uB8F9",
  "list.gridAria": "\uBCC0\uC218 \uBAA9\uB85D",
  // 변수 탭 표(ia-v4 §4.6 "변수 탭 표 — V-F1")
  "list.allVars": "\uBAA8\uB4E0 \uBCC0\uC218",
  "list.colName": "\uC774\uB984",
  "list.modeDefaultTag": "\uAE30\uBCF8",
  "list.cellTip": "{mode}: {value}",
  "list.cellHint": "F2 \uAC12 \uACE0\uCE58\uAE30 \xB7 Enter \uC0C1\uC138 \xB7 Space \uC5F0\uACB0",
  "list.cellEdAria": "{name} \xB7 {mode}",
  "list.cellSaveFailed": "{name} \xB7 {mode} \uAC12\uC744 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "list.cellSaveFailedWhy": "{name} \xB7 {mode} \uAC12\uC744 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694 \u2014 {reason}",
  "list.cellConflict": "{name} \xB7 {mode} \u2014 \uB2E4\uB978 \uACF3\uC5D0\uC11C \uBC14\uB00C\uC5B4 \uC800\uC7A5\uD558\uC9C0 \uC54A\uC558\uC5B4\uC694",
  "list.cellDeleted": "{name} \u2014 \uBCC0\uC218\uAC00 \uC9C0\uC6CC\uC838 \uC800\uC7A5\uD558\uC9C0 \uC54A\uC558\uC5B4\uC694",
  "list.cpCustom": "\uC0AC\uC6A9\uC790 \uC9C0\uC815",
  "list.cpVars": "\uBCC0\uC218",
  "list.cpHex": "Hex",
  "list.cpSv": "\uCC44\uB3C4 \xB7 \uBC1D\uAE30",
  "list.cpSvText": "\uCC44\uB3C4 {s}% \xB7 \uBC1D\uAE30 {v}%",
  "list.cpHue": "\uC0C9\uC0C1",
  "list.cpAlpha": "\uD22C\uBA85\uB3C4",
  "list.cellMaybe": "{name} \xB7 {mode} \u2014 \uC800\uC7A5\uB410\uB294\uC9C0 \uC54C \uC218 \uC5C6\uC5B4\uC694 \xB7 \uD45C\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694",
  "common.retry": "\uB2E4\uC2DC \uC2DC\uB3C4",
  // 레이어 › 연결
  "bind.linking": "\uC5F0\uACB0 \uC911\u2026",
  "bind.progressOf": "{done} / {total} \uCC98\uB9AC \uC911\u2026 ({pct}%)",
  "bind.progressCount": "{done}\uAC1C \uCC98\uB9AC \uC911\u2026",
  // 레이어 › 연결 — 찾기 · 연결의 수(2026-11-05, pr4-copy-table.md 11)
  // 새 역할(§2.12, §4.6)
  "bind.newRole": "N",
  "bind.newRoleAria": "\uC0C8 Semantic",
  "bind.newRoleTip": "{global}\uC744 \uAC00\uB9AC\uCF1C\uC694",
  "bind.newNote": "\uC788\uB294 Global\uC744 \uAC00\uB9AC\uD0A4\uB294 \uC0C8 Semantic\uC744 \uB9CC\uB4E4\uC5B4 \uC5F0\uACB0\uD574\uC694",
  // N 안내 줄(ia-v4 §4.2 B.79)
  "bind.linkingOf": "\uC5F0\uACB0 \uC911\u2026 {done} / {total}",
  "bind.waitLink": "\uC5F0\uACB0\uC774 \uB05D\uB098\uBA74 \uB2E4\uC2DC \uD574 \uC8FC\uC138\uC694",
  "bind.waitOp": "{op} \uC791\uC5C5\uC774 \uB05D\uB098\uBA74 \uB2E4\uC2DC \uD574 \uC8FC\uC138\uC694",
  "bind.skipSelected": "{reason} \uB808\uC774\uC5B4 {n}\uAC1C \uC120\uD0DD",
  // 레이어 › 이름
  // 만들기 › 색 · 토큰
  // 만들기 결과 · 미리보기 꼬리 — 새로 만든(만들) 쓰임 역할 수(§2.12 12.10).
  "create.sumRoles": " \xB7 Semantic {n}\uAC1C",
  "palette.lowChroma": "\uBE0C\uB79C\uB4DC\uC0C9\uC758 \uCC44\uB3C4\uAC00 \uB108\uBB34 \uB0AE\uC544 hue\uAC00 \uD754\uB4E4\uB824\uC694 \u2014 \uC911\uB9BD(neutral) \uC2A4\uCF00\uC77C\uC744 \uAD8C\uD574\uC694",
  "create.sumGlobals": "Global {n}\uAC1C (\uC0DD\uC131 {c} / \uAC31\uC2E0 {u})",
  "create.sumPruned": " \xB7 \uC774\uC804 \uC0C9 {n}\uAC1C \uC815\uB9AC",
  "create.sumBase": " \xB7 base {base}px \uD658\uC0B0 {n}\uAC1C({examples}{morePart})",
  "create.sumBaseMore": " \uC678",
  "extract.skipHidden": "\uC228\uAE34 \uB808\uC774\uC5B4\uB294 \uD654\uBA74\uC5D0 \uC5C6\uB294 \uAC12\uC774\uB77C \uAC74\uB108\uB6F0\uC5C8\uC5B4\uC694 \u2014 \uBCF4\uC774\uAC8C \uD55C \uB4A4 \uB2E4\uC2DC \uCD94\uCD9C\uD558\uC138\uC694.",
  "extract.skipInstance": "\uC778\uC2A4\uD134\uC2A4 \uC548\uCABD\uC740 \uB9C8\uC2A4\uD130 \uBCF5\uC0AC\uBCF8\uC774\uB77C \uAC74\uB108\uB6F0\uC5C8\uC5B4\uC694 \u2014 \uAC12\uC774 \uD544\uC694\uD558\uBA74 \uCEF4\uD3EC\uB10C\uD2B8\uB97C \uC120\uD0DD\uD574 \uCD94\uCD9C\uD558\uC138\uC694.",
  "extract.skipGradient": "\uADF8\uB77C\uB514\uC5B8\uD2B8\xB7\uC774\uBBF8\uC9C0 \uCC44\uC6C0\uC740 \uBCC0\uC218\uB85C \uBB36\uC744 \uC218 \uC5C6\uC5B4 \uAC74\uB108\uB6F0\uC5C8\uC5B4\uC694.",
  "extract.skipFraction": "\uC18C\uC218 \uAC12(26.67px \uB4F1)\uC740 \uCC99\uB3C4\uAC00 \uC544\uB2C8\uB77C \uC2A4\uCF00\uC77C \uC794\uAC12\uC774\uB77C \uD1A0\uD070\uC5D0\uC11C \uBE90\uC5B4\uC694.",
  // 만들기 › 테마(역할 매핑 · 다크)
  "dark.prereqLoading": "\uBCC0\uC218 \uBAA9\uB85D\uC744 \uBD88\uB7EC\uC624\uB294 \uC911\u2026",
  "dark.prereqNoVars": "\uD50C\uB7EC\uADF8\uC778 Semantic\uC774 \uC5C6\uC5B4\uC694 \u2014 \uC120\uD0DD \uD0ED\uC5D0\uC11C \uB808\uC774\uC5B4\uB97C \uACE8\uB77C \uBCC0\uC218\uB97C \uBA3C\uC800 \uB9CC\uB4E4\uC5B4 \uC8FC\uC138\uC694",
  "dark.gotoSelect": "\uC120\uD0DD \uD0ED\uC73C\uB85C \u2192",
  "dark.modeAddedShort": "\uB2E4\uD06C \uBAA8\uB4DC \uCD94\uAC00 \xB7 ",
  // 다크 결과 · 띠 · 옮기기(ia-v3 13.7 D-T1 · A.25 — 임시 문구, UX 라이팅 단계에서 확정)
  "dark.doneFill": "{modePart}Semantic {n}\uAC1C\uC758 Dark\uB97C \uC5F0\uACB0\uD588\uC5B4\uC694{scalePart}{keptPart}",
  "dark.scalePart": " \xB7 Global \uC2A4\uD15D {g}\uAC1C\uB97C \uB9CC\uB4E4\uC5C8\uC5B4\uC694",
  "dark.keptPart": " \xB7 \uC9C1\uC811 \uACE0\uCE5C Semantic {k}\uAC1C\uB294 \uADF8\uB300\uB85C \uB480\uC5B4\uC694",
  "dark.upToDate": "Dark \uC5F0\uACB0\uC774 \uBAA8\uB450 \uB418\uC5B4 \uC788\uC5B4\uC694{scalePart}{keptPart}",
  "dark.nothing": "\uC5F0\uACB0\uD560 Semantic\uC774 \uC5C6\uC5B4\uC694 \u2014 \uD50C\uB7EC\uADF8\uC778 Global\uC744 \uAC00\uB9AC\uD0A4\uB294 Semantic \uC0C9 \uBCC0\uC218\uAC00 \uD544\uC694\uD574\uC694",
  "dark.unfilled": "Dark \uC5F0\uACB0\uC774 \uC5C6\uB294 Semantic {n}\uAC1C \u2014 [\uB2E4\uD06C \uB9CC\uB4E4\uAE30]\uB85C \uC5F0\uACB0\uD574\uC694",
  "dark.needMigrate": "Dark\uAC00 Global \uBAA8\uB4DC\uC5D0 \uC788\uC5B4\uC694 \u2014 [\uB2E4\uD06C \uB9CC\uB4E4\uAE30]\uB97C \uB204\uB974\uBA74 Semantic\uC73C\uB85C \uC62E\uACA8\uC694",
  "dark.migrateTitle": "\uB2E4\uD06C \uAD6C\uC870\uB97C \uC62E\uAE38\uAE4C\uC694?",
  "dark.migrateBody": "Global\uC740 \uBAA8\uB4DC \uC5C6\uB294 \uD314\uB808\uD2B8\uB85C \uB450\uACE0, Dark\uB294 Semantic \uBAA8\uB4DC\uC5D0\uC11C Global \uC2A4\uD15D\uC744 \uAC00\uB9AC\uD0A4\uAC8C \uC62E\uACA8\uC694. \uC9C1\uC811 \uACE0\uCE5C Dark \uC0C9\uC740 \uAC19\uC740 \uAC12\uC758 \uC2A4\uD15D\uC744 \uAC00\uB9AC\uD0A4\uACE0(\uC5C6\uC73C\uBA74 \uC2A4\uD15D\uC744 \uB9CC\uB4E4\uC5B4\uC694), Global\uC758 Dark \uBAA8\uB4DC\uB294 \uC9C0\uC6CC\uC694.",
  "dark.migrateLayers": " Global\uC5D0 \uBC14\uB85C \uC5F0\uACB0\uB41C \uB808\uC774\uC5B4\uB294 Dark\uC5D0\uC11C \uBC14\uB00C\uC9C0 \uC54A\uAC8C \uB3FC\uC694(\uC720\uB8CC [\uC5F0\uACB0]\uB85C Semantic\uC73C\uB85C \uBC14\uAFC0 \uC218 \uC788\uC5B4\uC694).",
  "dark.migrateLost": " \uC62E\uAE38 Semantic\uC774 \uC5C6\uB294 Global\uC758 \uC9C1\uC811 \uACE0\uCE5C Dark \uAC12 {x}\uAC1C\uB294 \uC9C0\uC6CC\uC838\uC694.",
  "dark.migrateUndo": " \u2318Z \uD55C \uBC88\uC73C\uB85C \uB418\uB3CC\uB9B4 \uC218 \uC788\uC5B4\uC694.",
  "dark.migrateGo": "\uC62E\uAE30\uACE0 \uB2E4\uD06C \uB9CC\uB4E4\uAE30",
  "dark.migrated": "\uB2E4\uD06C \uAD6C\uC870\uB97C \uC62E\uACBC\uC5B4\uC694(\uC62E\uAE34 Semantic {a}\uAC1C{addedPart}) \xB7 ",
  "dark.migratedAdded": " \xB7 \uB9CC\uB4E0 \uC2A4\uD15D {g}\uAC1C",
  "dark.errNoCol": "\uCEEC\uB809\uC158\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC5B4\uC694.",
  "dark.errAddMode": "\uB2E4\uD06C \uBAA8\uB4DC\uB97C \uCD94\uAC00\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694 \u2014 {why}",
  "dark.errAddModePlan": "\uD50C\uB79C\uC5D0\uC11C \uBAA8\uB4DC\uB97C \uB354 \uB9CC\uB4E4 \uC218 \uC5C6\uC744 \uC218 \uC788\uC5B4\uC694.",
  "dark.errSameMode": "Semantic \uAE30\uBCF8 \uBAA8\uB4DC \uC774\uB984\uC774 Dark\uC608\uC694 \u2014 \uD53C\uADF8\uB9C8\uC5D0\uC11C \uAE30\uBCF8 \uBAA8\uB4DC \uC774\uB984\uC744 Light \uB4F1\uC73C\uB85C \uBC14\uAFD4 \uC8FC\uC138\uC694",
  // 만들기 › 타이포(텍스트 스타일)
  // 안 쓰는 변수 찾기(docs/unused-vars.md)
  "unused.title": "\uC548 \uC4F0\uB294 \uBCC0\uC218 \uCC3E\uAE30",
  "unused.titleN": "\uC548 \uC4F0\uB294 \uBCC0\uC218 {n}\uAC1C",
  "unused.loading": "\uD398\uC774\uC9C0\uB97C \uBD88\uB7EC\uC624\uB294 \uC911\u2026",
  "unused.reading": "\uD30C\uC77C\uC744 \uC77D\uB294 \uC911\u2026 {done} / {total} \uD398\uC774\uC9C0",
  "unused.checking": "\uC9C0\uC6B0\uAE30 \uC804\uC5D0 \uD655\uC778\uD558\uB294 \uC911\u2026 {done} / {total} \uD398\uC774\uC9C0",
  "unused.summary": "\uD398\uC774\uC9C0 {p}\uAC1C \xB7 \uB808\uC774\uC5B4 {l}\uAC1C\uB97C \uC77D\uC5C8\uC5B4\uC694",
  "unused.libNote": "\uB2E4\uB978 \uD30C\uC77C\uC5D0\uC11C \uC4F0\uB294 \uBCC0\uC218\uB294 \uD655\uC778\uD558\uC9C0 \uBABB\uD574\uC694",
  "unused.none": "\uC548 \uC4F0\uB294 \uBCC0\uC218\uAC00 \uC5C6\uC5B4\uC694",
  "unused.top": "\uCF20 \uBCC0\uC218\uB9CC \uC9C0\uC6CC\uC694",
  "unused.chainTag": "\uC548 \uC4F0\uB294 \uBCC0\uC218\uB9CC \uAC00\uB9AC\uD0B4",
  "unused.chainTip": "\uC774\uAC83\uC744 \uAC00\uB9AC\uD0A4\uB294 \uBCC0\uC218 {m}\uAC1C\uB3C4 \uC548 \uC4F0\uC5EC\uC694 \u2014 \uADF8 \uBCC0\uC218\uB97C \uB0A8\uAE30\uACE0 \uC774\uAC83\uB9CC \uC9C0\uC6B0\uBA74 \uADF8 \uBCC0\uC218\uB294 '\uC0AD\uC81C\uB41C \uBCC0\uC218'\uB97C \uAC00\uB9AC\uCF1C\uC694",
  "unused.keepWarn": "\uB0A8\uAE30\uB294 \uBCC0\uC218 {m}\uAC1C\uAC00 '\uC0AD\uC81C\uB41C \uBCC0\uC218'\uB97C \uAC00\uB9AC\uD0A4\uAC8C \uB3FC\uC694",
  "unused.deleteBtn": "\uC120\uD0DD\uD55C {k}\uAC1C \uC9C0\uC6B0\uAE30",
  "unused.deleteNeed": "\uC9C0\uC6B8 \uBCC0\uC218\uB97C \uCF1C \uC8FC\uC138\uC694",
  "unused.readFail": "\uD30C\uC77C\uC744 \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "unused.deleted": "\uBCC0\uC218 {d}\uAC1C\uB97C \uC9C0\uC6E0\uC5B4\uC694 \xB7 \u2318Z\uB85C \uB418\uB3CC\uB9AC\uAE30",
  "unused.deletedNone": "\uC9C0\uC6B4 \uBCC0\uC218\uAC00 \uC5C6\uC5B4\uC694",
  "unused.skippedTail": " \xB7 \uAC74\uB108\uB700 {s}",
  "unused.skippedTip": "\uC77D\uC740 \uB4A4 \uC4F0\uC774\uAE30 \uC2DC\uC791\uD588\uAC70\uB098(\uC4F0\uB294 \uBCC0\uC218\uAC00 \uAC00\uB9AC\uD0A4\uB294 \uACBD\uC6B0 \uD3EC\uD568) \uC774\uBBF8 \uC9C0\uC6CC\uC84C\uC5B4\uC694",
  "unused.failedTail": " \xB7 \uBABB \uC9C0\uC6C0 {f}",
  "unused.deleteFail": "\uC548 \uC4F0\uB294 \uBCC0\uC218\uB97C \uC9C0\uC6B0\uC9C0 \uBABB\uD588\uC5B4\uC694",
  "op.deleteUnused": "\uC548 \uC4F0\uB294 \uBCC0\uC218 \uC9C0\uC6B0\uAE30",
  "textStyle.missRoleStuck": "{name}: Semantic \uBCC0\uC218 \uC774\uB984\uC744 \uB418\uB3CC\uB9AC\uC9C0 \uBABB\uD588\uC5B4\uC694 \u2014 {vars}",
  "textStyle.missingN": " \xB7 \uC54C\uB9BC {k}\uAC1C",
  "textStyle.warnMixed": "\uBD80\uBD84 \uC11C\uC2DD(\uD63C\uD569) \uD14D\uC2A4\uD2B8\uB294 \uAC74\uB108\uB6F0\uC5C8\uC5B4\uC694.",
  "textStyle.missRename": "\uC774\uB984 \uCDA9\uB3CC '{from}'\u2192'{to}' \u2014 \uAC19\uC740 \uC774\uB984 \uC2A4\uD0C0\uC77C\uC774 \uC788\uC5B4 \uC774\uB984\uC744 \uBC14\uAFB8\uC9C0 \uC54A\uC558\uC5B4\uC694",
  "textStyle.noteLhPx": "{name}: \uC5ED\uD560\uB9C8\uB2E4 \uD589\uAC04 \uC6D0\uBCF8\uC774 \uB2EC\uB77C px\uB85C \uAE30\uB85D(\uC6D0\uBCF8 \uD45C\uAE30 \uC0DD\uB7B5)",
  "textStyle.noteLsPx": "{name}: \uC5ED\uD560\uB9C8\uB2E4 \uC790\uAC04 \uC6D0\uBCF8\uC774 \uB2EC\uB77C px\uB85C \uAE30\uB85D(\uC6D0\uBCF8 \uD45C\uAE30 \uC0DD\uB7B5)",
  "textStyle.missStyle": "{name}: \uD3F0\uD2B8 {style}\u2192Regular",
  "textStyle.missFamily": "{name}: \uD3F0\uD2B8 '{family}' \uC5C6\uC74C",
  "textStyle.missFontKeep": "{name}: \uAE00\uAF34 '{font}'\uC744 \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD574 \uAC12 \xB7 \uBCC0\uC218 \uC5F0\uACB0\uC744 \uAC74\uB108\uB6F0\uC5C8\uC5B4\uC694",
  "textStyle.missError": "{name}: \uB05D\uAE4C\uC9C0 \uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC5B4\uC694(\uC77C\uBD80 \uAC12\uB9CC \uB4E4\uC5B4\uAC14\uC744 \uC218 \uC788\uC5B4\uC694) \u2014 {error}",
  "textStyle.missVar": "{name}: \uBCC0\uC218 '{var}'\uC774 \uC5C6\uC5B4 \uC5F0\uACB0\uD558\uC9C0 \uC54A\uC558\uC5B4\uC694",
  "textStyle.missDecimal": "{name}: \uAE00\uC790 \uD06C\uAE30\uAC00 \uC18C\uC218\uB77C \uB9CC\uB4E4\uC9C0 \uC54A\uC558\uC5B4\uC694({size}px)",
  "textStyle.decimalRow": "\uAE00\uC790 \uD06C\uAE30\uAC00 \uC18C\uC218\uB77C \uB9CC\uB4E4\uC9C0 \uC54A\uC544\uC694",
  "textStyle.noteKeepLh": "{name}: \uD589\uAC04 \uBCC0\uC218 \uC5F0\uACB0\uC744 \uC9C0\uCF30\uC5B4\uC694 \u2014 {n}% \uAD50\uC815 \uBCF4\uB958",
  "textStyle.noteKeepLs": "{name}: \uC790\uAC04 \uBCC0\uC218 \uC5F0\uACB0\uC744 \uC9C0\uCF30\uC5B4\uC694 \u2014 {n}% \uAD50\uC815 \uBCF4\uB958",
  "textStyle.noteLhPct": "{role}: \uD589\uAC04 {n}% \uC720\uC9C0 \u2014 \uBCC0\uC218 \uC5F0\uACB0 \uC548 \uD568",
  "textStyle.noteLsPct": "{role}: \uC790\uAC04 {n}% \uC720\uC9C0 \u2014 \uBCC0\uC218 \uC5F0\uACB0 \uC548 \uD568",
  // 설정 › 라이선스
  "license.priceHint": "\uBB34\uB8CC \xB7 \uC720\uB8CC \uC5F0 $39 \xB7 \uAE30\uAE30 1\uB300",
  "license.setupHint": "\uBC30\uD3EC \uC804\uC774\uB77C \uD0A4 \uAC80\uC99D\xB7\uAD6C\uB3C5 \uB9C1\uD06C\uB294 \uC544\uC9C1 \uB3D9\uC791\uD558\uC9C0 \uC54A\uC544\uC694",
  // “현재” 줄 — FREE / PAID는 그대로(§2.9 예외)
  "license.current": "\uD604\uC7AC: {tier} ({source}){expPart}",
  "license.srcKey": "\uB77C\uC774\uC120\uC2A4 \uD0A4{statusPart}",
  "license.srcKeyStatus": " \xB7 {status}",
  "license.status.active": "\uC0AC\uC6A9 \uC911",
  "license.status.grace": "\uC720\uC608 \uAE30\uAC04",
  "license.status.expired": "\uB9CC\uB8CC",
  "license.srcDev": "\uAC1C\uBC1C\uC6A9 \uAC15\uC81C",
  "license.srcNone": "\uC5C6\uC74C",
  "license.expires": " \xB7 \uB9CC\uB8CC {date}",
  // 알림(code.ts postLicense) — 상태 줄
  "license.noteApplied": "\uB77C\uC774\uC120\uC2A4\uB97C \uC801\uC6A9\uD588\uC5B4\uC694",
  "license.noteGrace": "\uC624\uD504\uB77C\uC778\uC774\uC5D0\uC694 \u2014 \uC774 \uAE30\uAE30\uC5D0 \uC800\uC7A5\uB41C \uB77C\uC774\uC120\uC2A4\uB85C \uACC4\uC18D \uC368\uC694",
  "license.noteOffline": "\uC624\uD504\uB77C\uC778\uC774\uC5D0\uC694 \u2014 \uD0A4\uB97C \uD655\uC778\uD560 \uC218 \uC5C6\uC5B4\uC694",
  "license.verifyFailed": "\uD0A4\uB97C \uD655\uC778\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694 \u2014 \uD0A4\uB97C \uB2E4\uC2DC \uD655\uC778\uD574 \uC8FC\uC138\uC694",
  "license.noteCleared": "\uB77C\uC774\uC120\uC2A4 \uD0A4\uB97C \uC9C0\uC6E0\uC5B4\uC694",
  // 서버가 code로 알려 준 사유 — 상태 줄(결정 5-(b))
  "license.err.server.expired": "\uAD6C\uB3C5\uC774 \uB05D\uB0AC\uC5B4\uC694 \u2014 \uACB0\uC81C \xB7 \uAD6C\uB3C5 \uAD00\uB9AC\uC5D0\uC11C \uAC31\uC2E0\uD558\uC138\uC694",
  "license.err.server.invalid": "\uD0A4\uAC00 \uB9DE\uC9C0 \uC54A\uC544\uC694 \u2014 \uD0A4\uB97C \uB2E4\uC2DC \uD655\uC778\uD558\uC138\uC694",
  "license.err.server.limit": "\uAE30\uAE30 \uD65C\uC131\uD654 \uD55C\uB3C4\uB97C \uB118\uC5C8\uC5B4\uC694 \u2014 \uB2E4\uB978 \uAE30\uAE30\uC5D0\uC11C [\uD574\uC81C]\uD55C \uB4A4 \uB2E4\uC2DC \uAC80\uC99D\uD558\uC138\uC694",
  "license.err.server.server": "\uAC80\uC99D \uC11C\uBC84\uC5D0 \uBB38\uC81C\uAC00 \uC788\uC5B4\uC694 \u2014 \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694",
  // 플러그인 쪽 기술 사유 — 툴팁(noteTip)에만
  "license.err.badBody": "\uC751\uB2F5 \uBCF8\uBB38\uC744 \uD574\uC11D\uD560 \uC218 \uC5C6\uC5B4\uC694",
  "license.err.noToken": "\uC11C\uBA85 \uD1A0\uD070\uC774 \uC5C6\uB294 \uC751\uB2F5",
  "license.err.b64Len": "\uC798\uBABB\uB41C base64url \uAE38\uC774",
  "license.err.b64Char": "\uC798\uBABB\uB41C base64url \uBB38\uC790",
  "license.err.notJwt": "JWT \uD615\uC2DD \uC544\uB2D8(\uC810 3\uBD84\uD560 \uD544\uC694)",
  "license.err.noExp": "exp \uD074\uB808\uC784 \uC5C6\uC74C",
  "license.err.expired": "\uD1A0\uD070 \uB9CC\uB8CC\uB428",
  "license.err.notYet": "\uC544\uC9C1 \uC720\uD6A8\uD558\uC9C0 \uC54A\uC740 \uD1A0\uD070(nbf)",
  "license.err.iss": "\uBC1C\uAE09\uC790(iss) \uBD88\uC77C\uCE58",
  "license.err.aud": "\uB300\uC0C1(aud) \uBD88\uC77C\uCE58",
  "license.err.tier": "\uC54C \uC218 \uC5C6\uB294 \uD2F0\uC5B4",
  "license.err.decode": "\uD1A0\uD070 \uB514\uCF54\uB4DC \uC2E4\uD328",
  "license.err.alg": "\uC11C\uBA85 \uC54C\uACE0\uB9AC\uC998 \uC5C6\uC74C(alg=none \uAC70\uBD80)",
  "license.err.sig": "\uC11C\uBA85 \uAC80\uC99D \uC2E4\uD328",
  // 오류 설명(errors.ts explainError) — 설명 · 할 일
  "err.font": "\uAE00\uAF34\uC744 \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC5B4\uC694.",
  "err.fontAction": "\uADF8 \uD3F0\uD2B8\uB97C \uC124\uCE58\xB7\uD65C\uC131\uD654\uD55C \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694.",
  "err.scope": "\uBCC0\uC218 \uC2A4\uCF54\uD504\uAC00 \uB9DE\uC9C0 \uC54A\uC544\uC694.",
  "err.scopeAction": "\u2018\uBCC0\uC218 \uB9CC\uB4E4\uAE30\u2019\uB97C \uB2E4\uC2DC \uC2E4\uD589\uD574 \uC6A9\uB3C4\uB97C \uACE0\uCCD0 \uC8FC\uC138\uC694",
  "err.prop": "\uC18D\uC131 \uAC12\uC774 \uB9DE\uC9C0 \uC54A\uC544\uC694(\uC608: \uBC1C\uD589 \uC548 \uD55C \uCEF4\uD3EC\uB10C\uD2B8).",
  "err.propAction": "\uCEF4\uD3EC\uB10C\uD2B8\uB97C \uBC1C\uD589\uD558\uAC70\uB098 \uB300\uC0C1 \uB808\uC774\uC5B4\uB97C \uD655\uC778\uD558\uC138\uC694.",
  "err.readonly": "\uD3B8\uC9D1 \uAD8C\uD55C\uC774 \uC5C6\uAC70\uB098 \uC77D\uAE30 \uC804\uC6A9 \uD30C\uC77C\uC774\uC5D0\uC694.",
  "err.readonlyAction": "\uD3B8\uC9D1 \uAC00\uB2A5\uD55C \uD30C\uC77C\uC5D0\uC11C \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694.",
  "err.network": "\uB124\uD2B8\uC6CC\uD06C \uC624\uB958\uAC00 \uB0AC\uC5B4\uC694.",
  "err.networkAction": "\uC5F0\uACB0\uC744 \uD655\uC778\uD558\uACE0 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694.",
  "err.storage": "\uB85C\uCEEC \uC800\uC7A5\uC18C\uC5D0 \uC811\uADFC\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694.",
  "err.storageAction": "\uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694.",
  "err.unknown": "\uC54C \uC218 \uC5C6\uB294 \uC624\uB958",
  "err.unknownAction": "\uC120\uD0DD\uC744 \uD655\uC778\uD558\uACE0 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uC138\uC694.",
  "err.badHex": "\uC798\uBABB\uB41C hex: {value}"
  // 접근성 · 국제화
};
function hasString(key) {
  return Object.prototype.hasOwnProperty.call(STRINGS, key);
}
function t(key, vars) {
  var _a;
  const tpl = (_a = STRINGS[key]) != null ? _a : key;
  if (!vars) return tpl;
  return tpl.replace(/\{(\w+)\}/g, (_, k) => k in vars ? String(vars[k]) : `{${k}}`);
}

// src/lib/tokens.ts
var clamp01 = (n) => Math.min(1, Math.max(0, n));
var to255 = (c) => Math.round(clamp01(c) * 255);
function rgbToHex(rgb) {
  const h = (c) => to255(c).toString(16).padStart(2, "0");
  return `#${h(rgb.r)}${h(rgb.g)}${h(rgb.b)}`.toLowerCase();
}
function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(t("err.badHex", { value: hex }));
  const n = parseInt(m[1], 16);
  return { r: (n >> 16 & 255) / 255, g: (n >> 8 & 255) / 255, b: (n & 255) / 255 };
}
function roundAlpha(a) {
  return Math.round(clamp01(a != null ? a : 1) * 100) / 100;
}
function colorKey(hex, alpha) {
  const a = roundAlpha(alpha);
  return a === 1 ? hex.toLowerCase() : `${hex.toLowerCase()}@${a}`;
}
function exportColorHex(c) {
  var _a;
  const a = Math.round(clamp01((_a = c.a) != null ? _a : 1) * 255);
  return a >= 255 ? rgbToHex(c) : `${rgbToHex(c)}${a.toString(16).padStart(2, "0")}`;
}
function alphaPct(alpha) {
  return Math.round(alpha * 100);
}
function resolvedTypeFor(category) {
  switch (category) {
    case "color":
    case "effectColor":
      return "COLOR";
    case "fontFamily":
      return "STRING";
    default:
      return "FLOAT";
  }
}
function resolvedTypeForToken(t2) {
  return resolvedTypeFor(t2.category);
}
function unitDescription(t2) {
  if ((t2.category === "lineHeight" || t2.category === "letterSpacing") && t2.unit && t2.unit !== "px" && typeof t2.value === "number") {
    return stringValueForUnit(t2.value, t2.unit);
  }
  return void 0;
}
function pxConversions(tokens, base) {
  var _a;
  const out = [];
  for (const t2 of tokens) {
    if (!t2.unit || t2.unit === "px" || typeof t2.value !== "number") continue;
    out.push({
      name: t2.name,
      from: stringValueForUnit(t2.value, t2.unit),
      // 토큰이 자기 폰트 크기를 알고 있으면 그것으로 환산(없으면 base) — setGlobalLiteral과 같은 규칙.
      to: toPx(t2.value, t2.unit, { base, fontSize: (_a = t2.fontSize) != null ? _a : base })
    });
  }
  return out;
}
function stringValueForUnit(value, unit) {
  switch (unit) {
    case "percent":
      return `${value}%`;
    case "em":
      return `${value}em`;
    case "rem":
      return `${value}rem`;
    case "ratio":
      return `${value}`;
    case "px":
      return `${value}px`;
  }
}
function scopesFor(source) {
  switch (source) {
    case "fill":
      return ["ALL_FILLS"];
    case "stroke":
      return ["STROKE_COLOR"];
    case "strokeWidth":
      return ["STROKE_FLOAT"];
    case "effectColor":
      return ["EFFECT_COLOR"];
    case "gap":
      return ["GAP"];
    case "size":
      return ["WIDTH_HEIGHT"];
    case "radius":
      return ["CORNER_RADIUS"];
    case "fontSize":
      return ["FONT_SIZE"];
    case "lineHeight":
      return ["LINE_HEIGHT"];
    case "letterSpacing":
      return ["LETTER_SPACING"];
    case "fontFamily":
      return ["FONT_FAMILY"];
    case "fontWeight":
      return ["FONT_WEIGHT"];
    case "effectFloat":
      return ["EFFECT_FLOAT"];
    case "opacity":
      return ["OPACITY"];
  }
}
function scopesForSources(sources) {
  const set = /* @__PURE__ */ new Set();
  for (const s of sources) for (const sc of scopesFor(s)) set.add(sc);
  return [...set];
}
var VALID_SCOPES = {
  COLOR: /* @__PURE__ */ new Set(["ALL_SCOPES", "ALL_FILLS", "FRAME_FILL", "SHAPE_FILL", "TEXT_FILL", "STROKE_COLOR", "EFFECT_COLOR"]),
  FLOAT: /* @__PURE__ */ new Set(["ALL_SCOPES", "TEXT_CONTENT", "GAP", "WIDTH_HEIGHT", "CORNER_RADIUS", "STROKE_FLOAT", "FONT_SIZE", "LINE_HEIGHT", "LETTER_SPACING", "FONT_WEIGHT", "EFFECT_FLOAT", "OPACITY", "COLOR_OPACITY", "PARAGRAPH_SPACING", "PARAGRAPH_INDENT"]),
  STRING: /* @__PURE__ */ new Set(["ALL_SCOPES", "TEXT_CONTENT", "FONT_FAMILY", "FONT_STYLE"]),
  BOOLEAN: /* @__PURE__ */ new Set(["ALL_SCOPES"])
};
function scopesForType(scopes, type) {
  const ok = VALID_SCOPES[type];
  return scopes.filter((s) => ok.has(s));
}
function scopesForTypeList(type) {
  return [...VALID_SCOPES[type]];
}
function scopeForSemanticRole(role) {
  const segs = role.toLowerCase().split("/");
  const prop = segs[0] === "color" && segs.length >= 2 ? segs[1] : segs[0];
  if (segs[0] !== "color") {
    switch (segs[0]) {
      case "spacing":
        return ["GAP"];
      case "radius":
        return ["CORNER_RADIUS"];
      case "stroke-width":
        return ["STROKE_FLOAT"];
      case "size":
        return ["WIDTH_HEIGHT"];
      case "opacity":
        return ["OPACITY"];
    }
  }
  switch (prop) {
    case "text":
      return ["TEXT_FILL"];
    case "border":
      return ["STROKE_COLOR"];
    case "icon":
      return ["SHAPE_FILL", "STROKE_COLOR"];
    case "shadow":
      return segs[0] === "color" ? ["EFFECT_COLOR"] : void 0;
    case "surface":
    case "background":
      return ["FRAME_FILL", "SHAPE_FILL"];
    default:
      return void 0;
  }
}
function toPx(value, unit, opts = {}) {
  var _a, _b;
  const base = (_a = opts.base) != null ? _a : 16;
  const fontSize = (_b = opts.fontSize) != null ? _b : base;
  switch (unit) {
    case "px":
      return value;
    case "rem":
      return value * base;
    case "em":
      return value * fontSize;
    case "percent":
      return fontSize * value / 100;
    case "ratio":
      return fontSize * value;
  }
}
function colorTokenName(hex) {
  return `color/${hex.replace("#", "").toLowerCase()}`;
}
var SNAP_CATEGORIES = /* @__PURE__ */ new Set(["gap"]);
var TOKEN_GROUP = { gap: "spacing" };
var cloneToken = (t2) => __spreadValues(__spreadProps(__spreadValues({}, t2), { sources: [...t2.sources] }), t2.uses ? { uses: t2.uses.map((u) => __spreadValues({}, u)) } : {});
function scaleLadder(base, max) {
  if (base <= 0) return [];
  const rungs = [];
  for (let v = base / 2; v >= 1; v /= 2) rungs.push(v);
  for (let k = 1; base * k <= max + base; k++) rungs.push(base * k);
  return rungs.sort((a, b) => a - b);
}
function tidyNumberTokens(tokens, opts) {
  var _a, _b, _c, _d, _e, _f, _g;
  const { base, ratio } = opts;
  const out = tokens.map(cloneToken);
  const targets = out.filter(
    (t2) => SNAP_CATEGORIES.has(t2.category) && typeof t2.value === "number" && (!t2.unit || t2.unit === "px")
  );
  const before = targets.length;
  if (base <= 0 || ratio <= 0 || before === 0) return { tokens: out, before, after: before, merged: 0, snapped: 0 };
  const rungs = scaleLadder(base, Math.max(...targets.map((t2) => t2.value)));
  const nearest = (v) => rungs.reduce((p, c) => Math.abs(c - v) < Math.abs(p - v) ? c : p);
  let snapped = 0;
  for (const t2 of targets) {
    const v = t2.value;
    if (v <= 0) continue;
    const target = nearest(v);
    if (target === v || Math.abs(target - v) / v > ratio) continue;
    const group = TOKEN_GROUP[t2.category];
    if (group && t2.name === numberTokenName(group, v)) t2.name = numberTokenName(group, target);
    t2.value = target;
    delete t2.uses;
    snapped++;
  }
  const seen = /* @__PURE__ */ new Map();
  const dropped = /* @__PURE__ */ new Set();
  for (const t2 of targets) {
    const k = `${t2.category}|${t2.value}|${(_a = t2.unit) != null ? _a : ""}`;
    const cur = seen.get(k);
    if (!cur) {
      seen.set(k, t2);
      continue;
    }
    const [rep, gone] = ((_b = t2.count) != null ? _b : 0) > ((_c = cur.count) != null ? _c : 0) ? [t2, cur] : [cur, t2];
    seen.set(k, rep);
    for (const s of gone.sources) if (!rep.sources.includes(s)) rep.sources.push(s);
    for (const u of (_d = gone.uses) != null ? _d : []) {
      const have = ((_e = rep.uses) != null ? _e : rep.uses = []).find((x) => x.name === u.name && x.bg === u.bg);
      if (have) have.count += u.count;
      else rep.uses.push(__spreadValues({}, u));
    }
    rep.count = Math.max((_f = rep.count) != null ? _f : 0, (_g = gone.count) != null ? _g : 0);
    dropped.add(gone);
  }
  return {
    tokens: out.filter((t2) => !dropped.has(t2)),
    before,
    after: before - dropped.size,
    merged: dropped.size,
    snapped
  };
}
function numberTokenName(group, value) {
  const v = Number.isInteger(value) ? String(value) : String(value).replace(".", "_");
  return `${group}/${v}`;
}

// src/lib/naming.ts
var EMITTED_ROLES = [
  // 구조 폴백(역할을 못 정했을 때)
  "container",
  "wrapper",
  "stack-x",
  // 가로 오토레이아웃 묶음(ia-v3 §2.12 12.12 N-D6) — container처럼 맥락 없음 · 맥락 통과
  "stack-y",
  // 세로 오토레이아웃 묶음
  "shape",
  // HTML 랜드마크
  "header",
  "footer",
  "main",
  "aside",
  "nav",
  "section",
  "hero",
  // 본문 첫 블록(큰 제목 + 이미지) — section보다 구체적
  "logo",
  // 헤더 첫 자리의 작은 묶음(마크·워드마크)
  "actions",
  // 헤더 끝의 링크/버튼 2~3개(Sign in · Sign up)
  "article",
  "figure",
  // 역할 세분화 1차(ia-v4 §4.4 B1–B3) — 폴백 자리에서만, 자식에게는 맥락을 통과시킨다
  "row",
  // 이름표 글자 + 값 한 줄
  "text-group",
  // 글자만 2개 이상
  "media",
  // 사진(+ 작은 아이콘)만 담은 상자
  // 이름 힌트로만 붙는 역할(ia-v4 §4.4 "이름 힌트" · B.28) — 구조 판정은 없다
  "breadcrumb",
  // 이름 힌트 + Layer Renamer 구조 판정(ia-v4 §4.4 LR-D11 · LR-D12 · B.81)
  "tabs",
  "tab",
  "button-group",
  // 버튼 묶음 — Layer Renamer 구조 판정만(LR-D13)
  // 폼 컨트롤 — 이름 힌트 + Layer Renamer 구조 판정(ia-v4 §4.4 "폼 컨트롤" LR-D22 · LR-D28 · B.84)
  "checkbox",
  "radio",
  "toggle",
  "search-bar",
  "select",
  "textarea",
  "slider",
  "label",
  // 라벨 글자 — 인식 전용에서 옮김(LR-D25)
  // 탐색 역할 — 이름 힌트 + Layer Renamer 구조 판정(ia-v4 §4.4 "탐색 역할" LR-D30 · B.85). 부품 ellipsis · prev · next는 넣지 않는다.
  "pagination",
  "links",
  "icon-group",
  "menu",
  // 탐색 역할 2(ia-v4 §4.4 "탐색 역할 2" LR-D38 · B.86) — segment는 텍스트 스타일 label 판정이 읽는다. 부품 step · connector는 넣지 않는다.
  "segmented-control",
  "stepper",
  "segment",
  // 데이터 표시 역할(ia-v4 §4.4 "데이터 표시 역할" LR-D59 · B.88) — table은 아래 컴포넌트에 있음. 부품은 넣지 않는다.
  "accordion",
  "carousel",
  // 컴포넌트
  "button",
  "chip",
  "card",
  "table",
  "list",
  "item",
  "field",
  "input",
  "modal",
  "overlay",
  "progress",
  "indicator",
  // 요소
  "icon",
  "image",
  "thumbnail",
  "background",
  "swatch",
  "border",
  "divider",
  "badge",
  "status",
  "avatar"
];
var RECOGNIZED_ROLES = [
  "content",
  "group",
  "body",
  "leading",
  "trailing",
  "sidebar",
  "sheet",
  "drawer",
  "dialog",
  "popup",
  "title"
];
var ROLE_VOCAB = [...EMITTED_ROLES, ...RECOGNIZED_ROLES];
var ROLE_KEY = "dsRole";
var NAME_KEY = "dsNameKey";
var KEPT_KEY = "dsKept";
function nameKeyFor(name, stored) {
  if (!stored || !name) return void 0;
  return stored.length > name.length + 1 && stored.endsWith("-" + name) ? stored : void 0;
}
var ROLE_SET = new Set(ROLE_VOCAB);
function isKnownRole(seg) {
  return ROLE_SET.has(seg);
}
var REFINED_ROLES = /* @__PURE__ */ new Set(["row", "text-group", "media"]);
function isScopeRole(seg) {
  return ROLE_SET.has(seg) && !REFINED_ROLES.has(seg);
}
function kebab(input) {
  return input.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/[\s/]+/g, "-").replace(/_/g, (_m, i, s) => /\d/.test(s[i - 1] || "") && /\d/.test(s[i + 1] || "") ? "_" : "-").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
}
var ABBR = {
  btn: "button",
  img: "image",
  txt: "text",
  msg: "message",
  ico: "icon",
  pic: "picture",
  pwd: "password"
};
function pascalCase(input) {
  const tokens = kebab(input).split("-").filter(Boolean);
  const out = tokens.map((t2) => {
    var _a;
    const w = (_a = ABBR[t2]) != null ? _a : t2;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join("");
  return out || input;
}
function capitalize(input) {
  return input ? input.charAt(0).toUpperCase() + input.slice(1) : input;
}
var STYLE_LEAVES = /* @__PURE__ */ new Set([
  "fill",
  "color",
  "stroke",
  "bg",
  "text"
]);
function layerNameFromToken(tokenName, opts = {}) {
  let segs = tokenName.split("/").filter(Boolean);
  if (opts.stripStyleLeaf && segs.length > 1 && STYLE_LEAVES.has(segs[segs.length - 1].toLowerCase())) {
    segs = segs.slice(0, -1);
  }
  segs = limitDepth(segs, opts.maxDepth);
  return segs.map(kebab).filter(Boolean).join("-");
}
function layerNameFromRole(ancestorName, role, opts = {}) {
  const ctx = ancestorName ? kebab(ancestorName) : "";
  const parts = limitDepth([...ctx ? ctx.split("-") : [], kebab(role)], opts.maxDepth);
  return parts.filter(Boolean).join("-");
}
function limitDepth(segs, maxDepth = 8) {
  if (segs.length <= maxDepth) return segs;
  return segs.slice(segs.length - maxDepth);
}
var DEFAULT_NAME_RE = /^(Frame|Group|Rectangle|Ellipse|Line|Polygon|Star|Vector|Component|Instance|Slice|Section|Union|Subtract|Intersect|Exclude|Mask|Arrow)( ?\d+)?( copy( \d+)?)?$/;
function isDefaultName(name) {
  const n = name.trim();
  if (!n) return true;
  return DEFAULT_NAME_RE.test(n);
}
var PRIMITIVE_NS = /* @__PURE__ */ new Set([
  "color",
  "colour",
  "spacing",
  "space",
  "gap",
  "padding",
  "size",
  "sizing",
  "radius",
  "border-radius",
  "opacity",
  "font",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "number",
  "dimension",
  "width",
  "height",
  "elevation",
  "shadow",
  "z"
]);
var LEAF_ROLE = /* @__PURE__ */ new Map([
  ["background", "background"],
  ["bg", "background"],
  ["fill", "background"],
  ["surface", "background"],
  ["swatch", "swatch"],
  ["sample", "swatch"],
  ["border", "border"],
  ["stroke", "border"],
  ["outline", "border"],
  ["icon", "icon"],
  ["glyph", "icon"],
  ["divider", "divider"],
  ["separator", "divider"],
  ["rule", "divider"],
  ["image", "image"],
  ["img", "image"],
  ["picture", "image"],
  ["thumbnail", "thumbnail"],
  ["thumb", "thumbnail"],
  ["avatar", "avatar"],
  ["badge", "badge"],
  ["dot", "badge"],
  ["status", "status"],
  ["indicator", "indicator"],
  ["progress", "progress"],
  ["overlay", "overlay"],
  ["scrim", "overlay"],
  ["backdrop", "overlay"],
  ["input", "input"]
]);
function parseTokenName(tokenName) {
  var _a;
  const segs = tokenName.split("/").map((s) => s.trim()).filter(Boolean);
  if (!segs.length) return { roleLeaf: null, context: null, primitive: false };
  if (PRIMITIVE_NS.has(kebab(segs[0]))) return { roleLeaf: null, context: null, primitive: true };
  const roleLeaf = (_a = LEAF_ROLE.get(kebab(segs[segs.length - 1]))) != null ? _a : null;
  const ctxSegs = roleLeaf ? segs.slice(0, -1) : segs;
  const context = ctxSegs.length ? ctxSegs.map(kebab).filter(Boolean).join("-") : null;
  return { roleLeaf, context, primitive: false };
}
var UNIT_WORDS = /* @__PURE__ */ new Set(["percent", "px", "em", "rem", "ratio", "pt"]);
function isTokenValue(v) {
  if (/^[0-9a-f]{6}$/.test(v)) return true;
  return v.split("-").every((s) => /^\d+$/.test(s) || UNIT_WORDS.has(s));
}
var GENERIC_ROLES = /* @__PURE__ */ new Set(["frame", "container", "wrapper", "stack-x", "stack-y", "content", "group", "section", "body", "main", "shape"]);
var STRUCT_FALLBACK_WHOLE = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y"]);
function pickScope(name) {
  if (STRUCT_FALLBACK_WHOLE.has(kebab(name).replace(/(?:-\d+)+$/, ""))) return null;
  const segs = kebab(name).split("-").filter((s) => s && !/^\d+$/.test(s) && !UNIT_WORDS.has(s) && !/^[0-9a-f]{6}$/.test(s) && !GENERIC_ROLES.has(s));
  if (!segs.length) return null;
  const known = segs.filter(isScopeRole);
  return known.length ? known[known.length - 1] : segs[segs.length - 1];
}
function isTokenEchoName(name) {
  const n = name.trim().toLowerCase();
  for (const ns of PRIMITIVE_NS) {
    if (n.startsWith(ns + "-")) {
      const value = n.slice(ns.length + 1);
      if (value && isTokenValue(value)) return true;
    }
  }
  return false;
}
function dedupeName(name, taken) {
  if (!taken.has(name)) {
    taken.add(name);
    return name;
  }
  let i = 2;
  while (taken.has(`${name}-${i}`)) i++;
  const out = `${name}-${i}`;
  taken.add(out);
  return out;
}

// src/lib/color.ts
var mod360 = (h) => (h % 360 + 360) % 360;
function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function linearToSrgb(c) {
  return c <= 31308e-7 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}
function linearRgbToOklab(r, g, b) {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_
  };
}
function oklabToLinearRgb(lab) {
  const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  };
}
function oklabToOklch(lab) {
  const c = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  const h = c < 1e-7 ? 0 : mod360(Math.atan2(lab.b, lab.a) * 180 / Math.PI);
  return { l: lab.L, c, h };
}
function oklchToOklab(lch) {
  const hr = lch.h * Math.PI / 180;
  return { L: lch.l, a: lch.c * Math.cos(hr), b: lch.c * Math.sin(hr) };
}
function rgbToOklch(rgb) {
  return oklabToOklch(linearRgbToOklab(srgbToLinear(rgb.r), srgbToLinear(rgb.g), srgbToLinear(rgb.b)));
}
function oklchToRgb(lch) {
  const lin = oklabToLinearRgb(oklchToOklab(lch));
  return { r: clamp01(linearToSrgb(lin.r)), g: clamp01(linearToSrgb(lin.g)), b: clamp01(linearToSrgb(lin.b)) };
}
function hexToOklch(hex) {
  return rgbToOklch(hexToRgb(hex));
}
function oklchToHex(lch) {
  return rgbToHex(oklchToRgb(lch));
}
function inGamut(lch) {
  const lin = oklabToLinearRgb(oklchToOklab(lch));
  const eps = 1e-4;
  return lin.r >= -eps && lin.r <= 1 + eps && lin.g >= -eps && lin.g <= 1 + eps && lin.b >= -eps && lin.b <= 1 + eps;
}
function clampToGamut(lch) {
  if (inGamut(lch)) return lch;
  let lo = 0;
  let hi = lch.c;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut({ l: lch.l, c: mid, h: lch.h })) lo = mid;
    else hi = mid;
  }
  return { l: lch.l, c: lo, h: lch.h };
}
function relativeLuminance(rgb) {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}
function bestOnColor(bgHex) {
  const bg = hexToRgb(bgHex);
  const onBlack = contrastRatio(bg, { r: 0, g: 0, b: 0 });
  const onWhite = contrastRatio(bg, { r: 1, g: 1, b: 1 });
  return onWhite >= onBlack ? "#ffffff" : "#000000";
}
function meetsAA(fgHex, bgHex, large = false) {
  return contrastRatio(hexToRgb(fgHex), hexToRgb(bgHex)) >= (large ? 3 : 4.5);
}
function meetsAAA(fgHex, bgHex, large = false) {
  return contrastRatio(hexToRgb(fgHex), hexToRgb(bgHex)) >= (large ? 4.5 : 7);
}

// src/lib/colorCluster.ts
var DEFAULT_DELTA_E = 8;
function oklabPoint(hex) {
  const { l, c, h } = hexToOklch(hex);
  const r = h * Math.PI / 180;
  return { L: l, a: c * Math.cos(r), b: c * Math.sin(r), c, l };
}
function deltaEOK(hexA, hexB) {
  const x = oklabPoint(hexA);
  const y = oklabPoint(hexB);
  return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b) * 100;
}
function find(parent, i) {
  while (parent[i] !== i) {
    parent[i] = parent[parent[i]];
    i = parent[i];
  }
  return i;
}
function clusterColorsByDeltaE(colors, tolerance = DEFAULT_DELTA_E) {
  const n = colors.length;
  if (n === 0) return [];
  const pts = colors.map((c) => oklabPoint(c.hex));
  const parent = colors.map((_, i) => i);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = Math.hypot(pts[i].L - pts[j].L, pts[i].a - pts[j].a, pts[i].b - pts[j].b) * 100;
      if (d <= tolerance) {
        const ri = find(parent, i);
        const rj = find(parent, j);
        if (ri !== rj) parent[Math.max(ri, rj)] = Math.min(ri, rj);
      }
    }
  }
  const order = [];
  const groups = /* @__PURE__ */ new Map();
  for (let i = 0; i < n; i++) {
    const r = find(parent, i);
    let g = groups.get(r);
    if (!g) {
      g = [];
      groups.set(r, g);
      order.push(r);
    }
    g.push(i);
  }
  const pickRepresentative = (idxs) => {
    let best = idxs[0];
    for (const i of idxs) {
      const p = pts[i];
      const q = pts[best];
      if (p.c > q.c + 1e-9) best = i;
      else if (Math.abs(p.c - q.c) <= 1e-9) {
        const dp = Math.abs(p.l - 0.6);
        const dq = Math.abs(q.l - 0.6);
        if (dp < dq - 1e-9) best = i;
        else if (Math.abs(dp - dq) <= 1e-9 && colors[i].name < colors[best].name) best = i;
      }
    }
    return best;
  };
  const dist = (i, j) => Math.hypot(pts[i].L - pts[j].L, pts[i].a - pts[j].a, pts[i].b - pts[j].b) * 100;
  const out = [];
  for (const r of order) {
    let rest = groups.get(r);
    while (rest.length) {
      const best = pickRepresentative(rest);
      const near = [];
      const far = [];
      for (const i of rest) (i === best || dist(i, best) <= tolerance ? near : far).push(i);
      const members = near.map((i) => colors[i]);
      out.push({ representative: colors[best], members, isSingleton: members.length === 1 });
      rest = far;
    }
  }
  return out;
}
function clusterSummary(clusters) {
  const total = clusters.reduce((s, c) => s + c.members.length, 0);
  const representatives = clusters.length;
  return {
    total,
    representatives,
    merged: total - representatives,
    singletons: clusters.filter((c) => c.isSingleton).length
  };
}
function clusterColorTokens(tokens, tolerance = DEFAULT_DELTA_E) {
  const colors = [];
  for (const t2 of tokens) {
    if (t2.category === "color" && typeof t2.value === "string") colors.push({ name: t2.name, hex: t2.value });
  }
  const clusters = clusterColorsByDeltaE(colors, tolerance);
  const merges = {};
  for (const cl of clusters) {
    for (const m of cl.members) {
      if (m.name !== cl.representative.name) merges[m.name] = cl.representative.name;
    }
  }
  return { clusters, merges };
}

// src/lib/colorName.ts
var STEP_LIST = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
var STEP_L = STEP_LIST.map((_, i) => 0.97 + (0.16 - 0.97) * (i / (STEP_LIST.length - 1)));
var ACHROMATIC_C = 0.03;
var HUE_CENTERS = [
  { name: "red", h: 25 },
  { name: "orange", h: 65 },
  { name: "yellow", h: 100 },
  { name: "green", h: 145 },
  { name: "teal", h: 190 },
  { name: "blue", h: 250 },
  { name: "indigo", h: 285 },
  { name: "purple", h: 320 },
  { name: "pink", h: 355 }
];
var HUE_FAMILIES = [...HUE_CENTERS.map((c) => c.name), "gray"];
function angularDist(a, b) {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return Math.min(d, 360 - d);
}
function hueName(h) {
  let best = HUE_CENTERS[0];
  let bestD = Infinity;
  for (const c of HUE_CENTERS) {
    const d = angularDist(h, c.h);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best.name;
}
function stepForL(l) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < STEP_LIST.length; i++) {
    const d = Math.abs(STEP_L[i] - l);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return STEP_LIST[best];
}
function classifyColor(hex) {
  const o = hexToOklch(hex);
  const achromatic = o.c < ACHROMATIC_C;
  if (achromatic && o.l >= 0.985) return { family: "gray", step: 0, achromatic };
  if (achromatic && o.l <= 0.05) return { family: "gray", step: 1e3, achromatic };
  return { family: achromatic ? "gray" : hueName(o.h), step: stepForL(o.l), achromatic };
}
function stepRefL(step) {
  if (step === 0) return 1;
  if (step === 1e3) return 0;
  const i = STEP_LIST.indexOf(step);
  if (i >= 0) return STEP_L[i];
  for (let k = 0; k < STEP_LIST.length - 1; k++) if ((STEP_LIST[k] + STEP_LIST[k + 1]) / 2 === step) return (STEP_L[k] + STEP_L[k + 1]) / 2;
  return NaN;
}
function midSteps(step) {
  const i = STEP_LIST.indexOf(step);
  if (i < 0) return { lighter: null, darker: null };
  return { lighter: i > 0 ? (STEP_LIST[i - 1] + step) / 2 : null, darker: i < STEP_LIST.length - 1 ? (step + STEP_LIST[i + 1]) / 2 : null };
}
var cmpHex = (a, b) => a < b ? -1 : a > b ? 1 : 0;
function nameColorsByHue(hexes, opaqueCount = hexes.length, taken = /* @__PURE__ */ new Set()) {
  const used = new Set(taken);
  const out = /* @__PURE__ */ new Map();
  const info = new Map(hexes.map((h) => [h, __spreadProps(__spreadValues({}, classifyColor(h)), { l: hexToOklch(h).l })]));
  const nameOf = (fam, step) => `color/${fam}/${step}`;
  const fallback = (base) => {
    for (let i = 2; ; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`;
  };
  const phase = (list) => {
    var _a, _b, _c, _d;
    const groups = /* @__PURE__ */ new Map();
    for (const h of list) {
      const c = info.get(h);
      const k = nameOf(c.family, c.step);
      groups.set(k, [...(_a = groups.get(k)) != null ? _a : [], h]);
    }
    const owners = /* @__PURE__ */ new Map();
    const losers = [];
    for (const [k, hs] of groups) {
      const c = info.get(hs[0]);
      const ref = stepRefL(c.step);
      const sorted = [...hs].sort((a, b) => Math.abs(info.get(a).l - ref) - Math.abs(info.get(b).l - ref) || cmpHex(a, b));
      let ownerL;
      let rest = sorted;
      if (!used.has(k)) {
        owners.set(k, sorted[0]);
        out.set(sorted[0], k);
        used.add(k);
        ownerL = info.get(sorted[0]).l;
        rest = sorted.slice(1);
      } else {
        ownerL = (_b = ownerLOf.get(k)) != null ? _b : ref;
      }
      for (const h of rest) losers.push({ hex: h, stepName: k, ownerL, step: c.step, fam: c.family });
      if (owners.has(k)) ownerLOf.set(k, ownerL);
    }
    const wants = /* @__PURE__ */ new Map();
    const fallbackers = [];
    const byKeySide = /* @__PURE__ */ new Map();
    for (const x of losers) {
      const side = info.get(x.hex).l > x.ownerL ? "lighter" : "darker";
      const key = `${x.stepName}|${side}`;
      byKeySide.set(key, [...(_c = byKeySide.get(key)) != null ? _c : [], x]);
    }
    for (const [key, xs] of byKeySide) {
      const side = key.endsWith("|lighter") ? "lighter" : "darker";
      const sorted = [...xs].sort((a, b) => Math.abs(info.get(a.hex).l - a.ownerL) - Math.abs(info.get(b.hex).l - b.ownerL) || cmpHex(a.hex, b.hex));
      const first = sorted[0];
      const mid = midSteps(first.step)[side];
      if (mid != null) {
        const m = nameOf(first.fam, mid);
        wants.set(m, [...(_d = wants.get(m)) != null ? _d : [], { hex: first.hex, refL: stepRefL(mid) }]);
      } else fallbackers.push({ hex: first.hex, stepName: first.stepName, refL: stepRefL(first.step) });
      for (const x of sorted.slice(1)) fallbackers.push({ hex: x.hex, stepName: x.stepName, refL: stepRefL(x.step) });
    }
    const stepOfHex = new Map(losers.map((x) => [x.hex, x]));
    for (const [m, ws] of wants) {
      const sorted = [...ws].sort((a, b) => Math.abs(info.get(a.hex).l - a.refL) - Math.abs(info.get(b.hex).l - b.refL) || cmpHex(a.hex, b.hex));
      let i = 0;
      if (!used.has(m)) {
        out.set(sorted[0].hex, m);
        used.add(m);
        i = 1;
      }
      for (const w of sorted.slice(i)) {
        const x = stepOfHex.get(w.hex);
        fallbackers.push({ hex: w.hex, stepName: x.stepName, refL: stepRefL(x.step) });
      }
    }
    fallbackers.sort((a, b) => cmpHex(a.stepName, b.stepName) || Math.abs(info.get(a.hex).l - a.refL) - Math.abs(info.get(b.hex).l - b.refL) || cmpHex(a.hex, b.hex));
    for (const f of fallbackers) {
      const n = fallback(f.stepName);
      out.set(f.hex, n);
      used.add(n);
    }
  };
  const ownerLOf = /* @__PURE__ */ new Map();
  const uniq = [...new Set(hexes)];
  const opaque = uniq.filter((h) => hexes.indexOf(h) < opaqueCount);
  phase(opaque);
  phase(uniq.filter((h) => !out.has(h)));
  return hexes.map((h) => out.get(h));
}
var STEP_SET = /* @__PURE__ */ new Set([0, 1e3, ...STEP_LIST]);
var COLOR_NAME_RE = /^color\/([a-z]+)\/(\d+)((?:-[a-z0-9]+)*)$/;
function isExtractOnlyColorName(name) {
  const m = COLOR_NAME_RE.exec(name);
  if (!m) return false;
  if (!STEP_SET.has(Number(m[2]))) return true;
  return m[3].split("-").filter(Boolean).some((p) => /^\d+$/.test(p));
}
function resolveGlobalNames(reqs, file) {
  var _a, _b;
  const out = /* @__PURE__ */ new Map();
  const memo = /* @__PURE__ */ new Map();
  const reserved = /* @__PURE__ */ new Map();
  for (const r of reqs) reserved.set(r.name, /* @__PURE__ */ new Set([...(_a = reserved.get(r.name)) != null ? _a : [], r.key]));
  const assigned = /* @__PURE__ */ new Map();
  const hexBase = /* @__PURE__ */ new Map();
  const free = (name, key) => {
    if (file.has(name)) return false;
    const a = assigned.get(name);
    if (a != null && a !== key) return false;
    const rs = reserved.get(name);
    return !rs || rs.size === 1 && rs.has(key) || [...rs].every((k) => k === key);
  };
  const nextN = (base, key) => {
    for (let i = 2; ; i++) if (free(`${base}-${i}`, key)) return `${base}-${i}`;
  };
  const fileNames = [...file.keys()].sort();
  for (const r of reqs) {
    const mk = `${r.name}\0${r.key}`;
    const hit = memo.get(mk);
    if (hit) {
      out.set(r.name, hit);
      continue;
    }
    let res;
    if (((_b = file.get(r.name)) == null ? void 0 : _b.key) === r.key) res = { name: r.name, reuse: true };
    else if (r.hex) {
      const fam = classifyColor(r.hex).family;
      const n = fileNames.find((x) => {
        var _a2, _b2;
        return ((_a2 = file.get(x)) == null ? void 0 : _a2.key) === r.key && ((_b2 = COLOR_NAME_RE.exec(x)) == null ? void 0 : _b2[1]) === fam && isExtractOnlyColorName(x);
      });
      if (n) res = { name: n, reuse: true };
    }
    if (!res) {
      if (!r.hex) res = { name: free(r.name, r.key) ? r.name : nextN(r.name, r.key), reuse: false };
      else {
        const hex = r.hex;
        const a = r.alphaPct != null && r.alphaPct < 100 ? r.alphaPct : void 0;
        let base = hexBase.get(hex);
        if (!base) {
          const orig = r.name.replace(/-a\d+(-\d+)?$/, "");
          base = baseFor(orig, hex, r.key, file, free, nextN, a != null);
          hexBase.set(hex, base);
        }
        const want = a != null ? `${base}-a${a}` : base;
        res = { name: free(want, r.key) ? want : nextN(want, r.key), reuse: false };
      }
    }
    if (!res.reuse) assigned.set(res.name, r.key);
    if (res.reuse && r.hex && !(r.alphaPct != null && r.alphaPct < 100)) hexBase.set(r.hex, res.name);
    memo.set(mk, res);
    out.set(r.name, res);
  }
  return out;
}
function baseFor(orig, hex, key, file, free, nextN, translucent) {
  const f = file.get(orig);
  if (f ? !!f.hex && f.hex === hex : free(orig, key) || translucent) return orig;
  const m = COLOR_NAME_RE.exec(orig);
  if (!m) return orig;
  const fam = m[1];
  const step = Number(m[2]);
  const stepName = `color/${fam}/${step}`;
  const plain = m[3] === "";
  if (plain && STEP_LIST.includes(step)) {
    const ownerL = (f == null ? void 0 : f.hex) ? hexToOklch(f.hex).l : stepRefL(step);
    const side = hexToOklch(hex).l > ownerL ? "lighter" : "darker";
    const mid = midSteps(step)[side];
    if (mid != null && !file.has(`color/${fam}/${mid}`) && free(`color/${fam}/${mid}`, key)) return `color/${fam}/${mid}`;
  }
  if (plain && STEP_SET.has(step)) return nextN(stepName, key);
  const c = classifyColor(hex);
  return nextN(`color/${c.family}/${c.step}`, key);
}

// src/lib/palette.ts
var STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
var lerp = (a, b, t2) => a + (b - a) * t2;
var CHROMA_FALLOFF = 0.6;
var LOW_CHROMA = 0.03;
function swatchAt(step, l, c, h) {
  const lch = clampToGamut({ l, c, h });
  return { step, hex: oklchToHex(lch), oklch: lch };
}
function buildScale(family, brandHex, opts = {}) {
  var _a;
  const base = hexToOklch(brandHex);
  const [lLight, lDark] = (_a = opts.lightRange) != null ? _a : [0.97, 0.16];
  const n = STEPS.length;
  const targetL = STEPS.map((_, i) => lerp(lLight, lDark, i / (n - 1)));
  let peak = Math.round((n - 1) / 2);
  if (opts.anchor) {
    peak = 0;
    for (let i = 1; i < n; i++) {
      if (Math.abs(targetL[i] - base.l) < Math.abs(targetL[peak] - base.l)) peak = i;
    }
  }
  const swatches = STEPS.map((step, i) => {
    if (opts.anchor && i === peak) return { step, hex: brandHex.toLowerCase(), oklch: base };
    const falloff = 1 - CHROMA_FALLOFF * (Math.abs(i - peak) / (n - 1));
    return swatchAt(step, targetL[i], base.c * falloff, base.h);
  });
  return { family, swatches };
}
var HARMONY_OFFSETS = {
  complementary: [180],
  analogous: [-30, 30],
  triadic: [120, 240],
  split: [150, 210],
  tetradic: [90, 180, 270]
};
var rotate = (lch, deg) => ({ l: lch.l, c: lch.c, h: mod360(lch.h + deg) });
function harmonyHexes(brandHex, scheme) {
  const base = hexToOklch(brandHex);
  return HARMONY_OFFSETS[scheme].map((deg) => oklchToHex(clampToGamut(rotate(base, deg))));
}
function neutralScale(brandHex, tint = 8e-3) {
  const base = hexToOklch(brandHex);
  const [lLight, lDark] = [0.985, 0.15];
  const n = STEPS.length;
  const swatches = STEPS.map(
    (step, i) => swatchAt(step, lerp(lLight, lDark, i / (n - 1)), tint, base.h)
  );
  return { family: "neutral", swatches };
}
function statusScales() {
  const anchors = [
    { family: "success", h: 150 },
    { family: "warning", h: 85 },
    { family: "error", h: 28 },
    { family: "info", h: 250 }
  ];
  return anchors.map(({ family, h }) => {
    const seed = oklchToHex(clampToGamut({ l: 0.62, c: 0.16, h }));
    return buildScale(family, seed);
  });
}
function scaleHue(scale) {
  var _a;
  const mid = (_a = scale.swatches.find((s) => s.step === 500)) != null ? _a : scale.swatches[Math.floor(scale.swatches.length / 2)];
  return classifyColor(mid.hex).family;
}
function generatePalette(input) {
  var _a;
  const warnings = [];
  const base = hexToOklch(input.brand.primary);
  if (base.c < LOW_CHROMA) {
    warnings.push(t("palette.lowChroma"));
  }
  const built = [];
  built.push({ role: "primary", scale: buildScale("primary", input.brand.primary, { anchor: true }) });
  if (input.brand.secondary) built.push({ role: "secondary", scale: buildScale("secondary", input.brand.secondary, { anchor: true }) });
  if (input.harmony) {
    harmonyHexes(input.brand.primary, input.harmony).forEach((hex, i) => {
      built.push({ role: `accent-${i + 1}`, scale: buildScale(`accent-${i + 1}`, hex) });
    });
  }
  if (input.includeNeutral) built.push({ role: "neutral", scale: neutralScale(input.brand.primary) });
  if (input.includeStatus) for (const s of statusScales()) built.push({ role: roleForStatusHue(s), scale: s });
  const used = /* @__PURE__ */ new Map();
  const scales = [];
  const roles = [];
  for (const b of built) {
    const hue = scaleHue(b.scale);
    const n = ((_a = used.get(hue)) != null ? _a : 0) + 1;
    used.set(hue, n);
    const family = n === 1 ? hue : `${hue}-${n}`;
    scales.push({ family, swatches: b.scale.swatches });
    roles.push({ role: b.role, family });
  }
  return { scales, roles, warnings };
}
function roleForStatusHue(scale) {
  return scale.family;
}
function isPaletteColorName(name) {
  if (!name.startsWith("color/")) return false;
  const parts = name.split("/");
  if (parts.length !== 3) return false;
  const base = parts[1].replace(/-\d+$/, "");
  if (!HUE_FAMILIES.includes(base)) return false;
  return /^\d+$/.test(parts[2]) && STEPS.includes(Number(parts[2]));
}
function paletteFamilyOf(name) {
  if (!isPaletteColorName(name)) return null;
  return name.split("/")[1];
}
function paletteSemanticMap(p) {
  const byRole = new Map(p.roles.map((r) => [r.role, r.family]));
  const map = {};
  const primary = byRole.get("primary");
  if (primary) {
    map["color/background/brand"] = `color/${primary}/500`;
    map["color/background/brand-bold"] = `color/${primary}/700`;
    map["color/background/brand-subtle"] = `color/${primary}/100`;
    map["color/text/brand"] = `color/${primary}/600`;
    map["color/border/brand"] = `color/${primary}/500`;
  }
  const secondary = byRole.get("secondary");
  if (secondary) map["color/background/accent"] = `color/${secondary}/500`;
  for (const r of p.roles) if (r.role.startsWith("accent-")) map[`color/background/${r.role}`] = `color/${r.family}/500`;
  const neutral = byRole.get("neutral");
  if (neutral) {
    map["color/background/default"] = `color/${neutral}/50`;
    map["color/background/subtle"] = `color/${neutral}/100`;
    map["color/background/inverse"] = `color/${neutral}/900`;
    map["color/text/default"] = `color/${neutral}/900`;
    map["color/text/subtle"] = `color/${neutral}/600`;
    map["color/text/inverse"] = `color/${neutral}/50`;
    map["color/border/default"] = `color/${neutral}/200`;
    map["color/border/bold"] = `color/${neutral}/400`;
    map["color/icon/default"] = `color/${neutral}/700`;
  }
  for (const role of ["success", "warning", "error", "info"]) {
    const f = byRole.get(role);
    const name = role === "error" ? "danger" : role;
    if (f) {
      map[`color/background/${name}`] = `color/${f}/500`;
      map[`color/text/${name}`] = `color/${f}/700`;
    }
  }
  return map;
}
function suggestSemanticMap(colors) {
  const classed = colors.map((c) => ({ name: c.name, o: hexToOklch(c.hex), achromatic: hexToOklch(c.hex).c < LOW_CHROMA }));
  const map = {};
  const neutrals = classed.filter((c) => c.achromatic).sort((a, b) => b.o.l - a.o.l);
  if (neutrals.length) {
    map["color/background/default"] = neutrals[0].name;
    map["color/text/default"] = neutrals[neutrals.length - 1].name;
    if (neutrals.length >= 3) map["color/border/default"] = neutrals[Math.floor(neutrals.length / 2)].name;
  }
  const chroma = classed.filter((c) => !c.achromatic).sort((a, b) => b.o.c - a.o.c);
  if (chroma.length) map["color/background/brand"] = chroma[0].name;
  return map;
}
function paletteToDraftTokens(p) {
  const tokens = [];
  for (const scale of p.scales) {
    for (const sw of scale.swatches) {
      tokens.push({
        name: `color/${scale.family}/${sw.step}`,
        category: "color",
        value: sw.hex,
        sources: ["fill"]
      });
    }
  }
  return tokens;
}

// src/lib/roles.ts
var TSHIRT = ["3xs", "2xs", "xs", "sm", "md", "lg", "xl", "2xl", "3xl", "4xl"];
var TSHIRT_MID = TSHIRT.indexOf("md");
function tshirtRoles(values) {
  const n = values.length;
  if (!n) return [];
  let start = TSHIRT_MID - Math.floor((n - 1) / 2);
  start = Math.max(0, Math.min(start, Math.max(0, TSHIRT.length - n)));
  return values.map((_, i) => {
    const idx = start + i;
    return idx < TSHIRT.length ? TSHIRT[idx] : `${TSHIRT[TSHIRT.length - 1]}-${idx - TSHIRT.length + 2}`;
  });
}
function ladderRoles(values, ladder) {
  return values.map((v) => {
    var _a;
    return (_a = ladder.get(v)) != null ? _a : "";
  });
}
var SPACING_LADDER = /* @__PURE__ */ new Map([
  [0, "none"],
  [2, "3xs"],
  [4, "2xs"],
  [8, "xs"],
  [12, "sm"],
  [16, "md"],
  [24, "lg"],
  [32, "xl"],
  [48, "2xl"],
  [64, "3xl"],
  [80, "4xl"]
]);
var RADIUS_LADDER = /* @__PURE__ */ new Map([
  [0, "none"],
  [2, "xs"],
  [4, "sm"],
  [8, "md"],
  [12, "lg"],
  [16, "xl"],
  [24, "2xl"]
]);
var STROKE_LADDER = /* @__PURE__ */ new Map([
  // 변수는 정수만 — 0.5(hairline)는 없다(2026-11-04 사용자 결정, §2.11).
  [1, "thin"],
  [2, "thick"]
]);
function spacingRoles(values) {
  return ladderRoles(values, SPACING_LADDER);
}
function strokeRoles(values) {
  return ladderRoles(values, STROKE_LADDER);
}
function radiusRoles(values) {
  return values.map((v) => {
    var _a;
    return v >= 999 ? "full" : (_a = RADIUS_LADDER.get(v)) != null ? _a : "";
  });
}
var FS_UP = ["title", "h3", "h2", "h1", "display"];
var FS_DOWN = ["caption", "overline"];
function fontSizeRoles(values, base = 16) {
  const n = values.length;
  if (!n) return [];
  let bodyI = 0;
  let bd = Infinity;
  values.forEach((v, i) => {
    const d = Math.abs(v - base);
    if (d < bd) {
      bd = d;
      bodyI = i;
    }
  });
  return values.map((_, i) => {
    var _a, _b;
    if (i === bodyI) return "body";
    if (i > bodyI) return (_a = FS_UP[i - bodyI - 1]) != null ? _a : `display-${i - bodyI - FS_UP.length + 1}`;
    return (_b = FS_DOWN[bodyI - i - 1]) != null ? _b : `overline-${bodyI - i - FS_DOWN.length + 1}`;
  });
}
var WEIGHTS = [
  { v: 100, role: "thin" },
  { v: 200, role: "extralight" },
  { v: 300, role: "light" },
  { v: 400, role: "regular" },
  { v: 500, role: "medium" },
  { v: 600, role: "semibold" },
  { v: 700, role: "bold" },
  { v: 800, role: "extrabold" },
  { v: 900, role: "black" }
];
function weightRole(value) {
  let best = WEIGHTS[0];
  let bd = Infinity;
  for (const w of WEIGHTS) {
    const d = Math.abs(w.v - value);
    if (d < bd) {
      bd = d;
      best = w;
    }
  }
  return best.role;
}
function familyRole(name, index) {
  const lower = name.toLowerCase();
  if (/\bmono|mononoki|consol|courier|menlo|code\b/.test(lower)) return "mono";
  if (/serif/.test(lower) && !/sans/.test(lower)) return "serif";
  if (/sans|inter|roboto|helvetica|arial|pretendard/.test(lower)) return "sans";
  return index === 0 ? "body" : "heading";
}
function numericEntries(tokens, category) {
  const byVal = /* @__PURE__ */ new Map();
  for (const t2 of tokens) {
    if (t2.category === category && typeof t2.value === "number" && !byVal.has(t2.value)) byVal.set(t2.value, t2.name);
  }
  return [...byVal.keys()].sort((a, b) => a - b).map((value) => ({ value, name: byVal.get(value) }));
}
function suggestTokenRoles(tokens, base = 16) {
  const map = {};
  const fs = numericEntries(tokens, "fontSize");
  const fsRoles = fontSizeRoles(fs.map((e) => e.value), base);
  fs.forEach((e, i) => {
    if (fsRoles[i]) map[`font-size/${fsRoles[i]}`] = e.name;
  });
  for (const e of numericEntries(tokens, "fontWeight")) map[`font-weight/${weightRole(e.value)}`] = e.name;
  const families = tokens.filter((t2) => t2.category === "fontFamily" && typeof t2.value === "string");
  families.forEach((t2, i) => {
    map[`font-family/${familyRole(String(t2.value), i)}`] = t2.name;
  });
  return map;
}
function mergeTokenRoles(tokens, base = 16, overrides) {
  const auto = suggestTokenRoles(tokens, base);
  if (!overrides || !Object.keys(overrides).length) return auto;
  return __spreadValues(__spreadValues({}, auto), overrides);
}
function semanticMapToText(map) {
  return Object.entries(map).map(([role, global]) => `${role} = ${global}`).join("\n");
}
function textToSemanticMap(text) {
  const map = {};
  for (const line of text.split("\n")) {
    const m = /^\s*([^=]+?)\s*=\s*(.+?)\s*$/.exec(line);
    if (m) map[m[1]] = m[2];
  }
  return map;
}

// src/lib/entitlements.ts
var TIERS = ["free", "paid"];
function hasEntitlement(tier, _feature) {
  return tier === "paid";
}
function isTier(v) {
  return v === "free" || v === "paid";
}
function normalizeLegacyTier(v) {
  if (v === "free" || v === "paid") return v;
  if (v === "pro" || v === "team") return "paid";
  return null;
}

// src/lib/license.ts
var REVERIFY_MS = 24 * 60 * 60 * 1e3;
var GRACE_MS = 14 * 24 * 60 * 60 * 1e3;
function evaluateLicense(cache, now) {
  if (!cache) return { tier: "free", status: "none", stale: false };
  if (now > cache.expiresAt) return { tier: "free", status: "expired", stale: true };
  const age = now - cache.lastVerified;
  if (age <= REVERIFY_MS) return { tier: cache.tier, status: "active", stale: false };
  if (age <= GRACE_MS) return { tier: cache.tier, status: "grace", stale: true };
  return { tier: "free", status: "expired", stale: true };
}
var VERIFY_ERR_CODES = ["expired", "limit", "invalid", "server"];
function isVerifyErrCode(v) {
  return typeof v === "string" && VERIFY_ERR_CODES.includes(v);
}
function extractSignedToken(json) {
  if (!json || typeof json !== "object") return { ok: false, error: t("license.err.badBody") };
  const o = json;
  if (typeof o.token === "string" && o.token) return { ok: true, token: o.token };
  if (o.valid === false && typeof o.error === "string" && o.error) {
    return isVerifyErrCode(o.code) ? { ok: false, error: o.error, code: o.code } : { ok: false, error: o.error };
  }
  return { ok: false, error: t("license.err.noToken") };
}
function pickInstanceId(json, prev) {
  if (json && typeof json === "object") {
    const v = json.instanceId;
    if (typeof v === "string" && v) return v;
  }
  return prev;
}
function cacheFromVerify(key, v, now) {
  const cache = { key, tier: v.tier, expiresAt: v.expiresAt, lastVerified: now };
  if (v.instanceId) cache.instanceId = v.instanceId;
  return cache;
}
function normalizeLicenseCache(raw) {
  if (!raw || typeof raw !== "object") return null;
  const o = raw;
  if (typeof o.key !== "string") return null;
  const tier = normalizeLegacyTier(o.tier);
  if (!tier) return null;
  if (typeof o.expiresAt !== "number" || typeof o.lastVerified !== "number") return null;
  const cache = { key: o.key, tier, expiresAt: o.expiresAt, lastVerified: o.lastVerified };
  if (typeof o.instanceId === "string" && o.instanceId) cache.instanceId = o.instanceId;
  return cache;
}

// src/lib/licenseToken.ts
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var LOOKUP = {};
for (let i = 0; i < B64.length; i++) LOOKUP[B64[i]] = i;
function base64UrlToString(input) {
  let b64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const rem = b64.length % 4;
  if (rem === 1) throw new Error(t("license.err.b64Len"));
  if (rem === 2) b64 += "==";
  else if (rem === 3) b64 += "=";
  let out = "";
  for (let i = 0; i < b64.length; i += 4) {
    const c0 = LOOKUP[b64[i]];
    const c1 = LOOKUP[b64[i + 1]];
    const e2 = b64[i + 2];
    const e3 = b64[i + 3];
    const c2 = e2 === "=" ? -1 : LOOKUP[e2];
    const c3 = e3 === "=" ? -1 : LOOKUP[e3];
    if (c0 === void 0 || c1 === void 0 || e2 !== "=" && c2 === void 0 || e3 !== "=" && c3 === void 0) {
      throw new Error(t("license.err.b64Char"));
    }
    out += String.fromCharCode(c0 << 2 | c1 >> 4);
    if (c2 !== -1) out += String.fromCharCode((c1 & 15) << 4 | c2 >> 2);
    if (c3 !== -1) out += String.fromCharCode((c2 & 3) << 6 | c3);
  }
  return out;
}
function decodeJwt(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error(t("license.err.notJwt"));
  const [h, p, s] = parts;
  const header = JSON.parse(base64UrlToString(h));
  const payload = JSON.parse(base64UrlToString(p));
  return { header, payload, signingInput: `${h}.${p}`, signatureB64: s };
}
function validateLicenseClaims(payload, now, opts = {}) {
  if (typeof payload.exp !== "number") return { ok: false, error: t("license.err.noExp") };
  const expiresAt = payload.exp * 1e3;
  if (now >= expiresAt) return { ok: false, error: t("license.err.expired") };
  if (typeof payload.nbf === "number" && now < payload.nbf * 1e3) {
    return { ok: false, error: t("license.err.notYet") };
  }
  if (opts.issuer && payload.iss !== opts.issuer) return { ok: false, error: t("license.err.iss") };
  if (opts.audience && payload.aud !== opts.audience) return { ok: false, error: t("license.err.aud") };
  if (!isTier(payload.tier)) return { ok: false, error: t("license.err.tier") };
  return { ok: true, tier: payload.tier, expiresAt };
}
async function verifyLicenseToken(token, now, opts, verifySig) {
  let jwt;
  try {
    jwt = decodeJwt(token);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : t("license.err.decode") };
  }
  const alg = typeof jwt.header.alg === "string" ? jwt.header.alg : "";
  if (!alg || alg.toLowerCase() === "none") return { ok: false, error: t("license.err.alg") };
  let sigOk = false;
  try {
    sigOk = await verifySig(jwt.signingInput, jwt.signatureB64, alg);
  } catch (e) {
    sigOk = false;
  }
  if (!sigOk) return { ok: false, error: t("license.err.sig") };
  return validateLicenseClaims(jwt.payload, now, opts);
}

// src/lib/exporters.ts
var WEIGHT_NAMES = {
  thin: 100,
  hairline: 100,
  extralight: 200,
  ultralight: 200,
  light: 300,
  regular: 400,
  normal: 400,
  medium: 500,
  semibold: 600,
  demibold: 600,
  bold: 700,
  extrabold: 800,
  ultrabold: 800,
  black: 900,
  heavy: 900
};
function splitWeightStyle(value) {
  var _a;
  if (typeof value === "number") return { weight: value, italic: false };
  const s = String(value);
  const italic = /italic|oblique/i.test(s);
  const cleaned = s.replace(/italic|oblique/gi, "").replace(/[\s_-]/g, "").toLowerCase();
  const weight = (_a = WEIGHT_NAMES[cleaned]) != null ? _a : Number(cleaned) || 400;
  return { weight, italic };
}
function dimension(token, opts) {
  const n = Number(token.value);
  if (token.kind === "fontSize" && opts.fontSizeUnit === "rem") {
    const r = n / opts.base;
    return `${Number(r.toFixed(4))}rem`;
  }
  return `${n}px`;
}
function cssLiteral(token, opts) {
  var _a;
  switch (token.kind) {
    case "color":
      return String(token.value);
    case "fontFamily":
      return String(token.value);
    case "opacity":
      return String(token.value);
    case "lineHeight":
    case "letterSpacing":
      return (_a = token.description) != null ? _a : `${Number(token.value)}px`;
    case "fontWeight":
      return String(splitWeightStyle(token.value).weight);
    case "fontSize":
    case "spacing":
    case "radius":
    case "size":
    case "strokeWidth":
    case "effectFloat":
      return dimension(token, opts);
    default:
      return String(token.value);
  }
}
var cssVar = (name) => `--${kebab(name)}`;
function cssVarName(name) {
  return cssVar(name);
}
function tokenCssLines(t2, opts) {
  if (t2.aliasOf) return [`  ${cssVar(t2.name)}: var(${cssVar(t2.aliasOf)});`];
  const out = [`  ${cssVar(t2.name)}: ${cssLiteral(t2, opts)};`];
  if (t2.kind === "fontWeight" && splitWeightStyle(t2.value).italic) {
    out.push(`  ${cssVar(t2.name)}-style: italic;`);
  }
  return out;
}
var CSS_RULE = "=".repeat(74);
var cssBlockHead = (title) => [`/* ${CSS_RULE}`, `   ${title}`, `   ${CSS_RULE} */`];
var CSS_HEAD = {
  Global: "GLOBAL (Primitive) \u2014 raw values. Do not use directly in components.",
  Semantic: "SEMANTIC \u2014 UI roles mapped to Global. Use these in components.",
  textStyles: "TEXT STYLES"
};
var CSS_GROUP_ORDER = ["Color", "Typography", "Spacing", "Radius", "Size", "Stroke", "Opacity", "Other"];
var CSS_GROUP_OF = {
  color: "Color",
  fontSize: "Typography",
  lineHeight: "Typography",
  letterSpacing: "Typography",
  fontFamily: "Typography",
  fontWeight: "Typography",
  spacing: "Spacing",
  radius: "Radius",
  size: "Size",
  strokeWidth: "Stroke",
  opacity: "Opacity",
  effectFloat: "Other",
  other: "Other"
};
var byName = (a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
function groupBody(mine, opts) {
  const body = [];
  for (const g of CSS_GROUP_ORDER) {
    const inGroup2 = mine.filter((t2) => {
      var _a;
      return ((_a = CSS_GROUP_OF[t2.kind]) != null ? _a : "Other") === g;
    }).sort(byName);
    if (!inGroup2.length) continue;
    if (body.length) body.push("");
    body.push(`  /* ${g} */`);
    for (const t2 of inGroup2) body.push(...tokenCssLines(t2, opts));
  }
  return body;
}
function tierBlock(tokens, tier, opts) {
  const mine = tokens.filter((t2) => t2.collection === tier);
  if (!mine.length) return null;
  return [...cssBlockHead(CSS_HEAD[tier]), ":root {", ...groupBody(mine, opts), "}"];
}
var TIER_UPPER = { Global: "GLOBAL", Semantic: "SEMANTIC" };
var cssAttr = (v) => v.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
function modeBlock(base, mode, tier, opts) {
  const byId = new Map(mode.tokens.filter((t2) => t2.id !== void 0).map((t2) => [t2.id, t2]));
  const changed = [];
  for (const b of base) {
    if (b.collection !== tier || b.id === void 0) continue;
    const m = byId.get(b.id);
    if (!m) continue;
    if (tokenCssLines(m, opts).join("\n") !== tokenCssLines(b, opts).join("\n")) changed.push(m);
  }
  if (!changed.length) return null;
  const title = `${TIER_UPPER[tier]} \u2014 ${mode.titles[tier].replace(/\*\//g, "*\\/")} mode (only values that differ)`;
  return [...cssBlockHead(title), `[data-theme="${cssAttr(mode.key)}"] {`, ...groupBody(changed, opts), "}"];
}
function toCss(tokens, opts, textStyles, modes) {
  const blocks = [];
  for (const tier of ["Global", "Semantic"]) {
    const b = tierBlock(tokens, tier, opts);
    if (!b) continue;
    blocks.push(b);
    for (const m of modes) {
      const mb = modeBlock(tokens, m, tier, opts);
      if (mb) blocks.push(mb);
    }
  }
  if (textStyles.length) {
    const sorted = [...textStyles].sort(byName);
    blocks.push([...cssBlockHead(CSS_HEAD.textStyles), ":root {", ...textStylesToCss(sorted, opts), "}"]);
  }
  if (!blocks.length) return ":root {\n}";
  return blocks.map((b) => b.join("\n")).join("\n\n");
}
var W3C_TYPE = {
  color: "color",
  fontSize: "dimension",
  spacing: "dimension",
  radius: "dimension",
  size: "dimension",
  strokeWidth: "dimension",
  effectFloat: "dimension",
  fontFamily: "fontFamily",
  fontWeight: "fontWeight",
  opacity: "number",
  lineHeight: "lineHeight",
  // 비표준(DTCG 미정의) — 단위 보존 위해 문자열 값
  letterSpacing: "letterSpacing"
  // 비표준
};
var w3cRef = (name) => `{${name.split("/").filter(Boolean).join(".")}}`;
function w3cValue(token, opts) {
  var _a, _b;
  if (token.aliasOf) return w3cRef(token.aliasOf);
  switch (token.kind) {
    case "color":
    case "fontFamily":
      return String(token.value);
    case "lineHeight":
    case "letterSpacing":
      return (_a = token.description) != null ? _a : `${Number(token.value)}px`;
    case "opacity":
      return Number(token.value);
    case "fontWeight":
      return splitWeightStyle(token.value).weight;
    case "fontSize":
    case "spacing":
    case "radius":
    case "size":
    case "strokeWidth":
    case "effectFloat":
      return dimension(token, opts);
    default:
      return (_b = token.value) != null ? _b : "";
  }
}
function toW3C(tokens, opts) {
  var _a;
  const root = {};
  for (const t2 of tokens) {
    const segs = t2.name.split("/").filter(Boolean);
    let node = root;
    for (let i = 0; i < segs.length - 1; i++) {
      const key = segs[i];
      if (!node[key] || "$value" in node[key]) node[key] = (_a = node[key]) != null ? _a : {};
      node = node[key];
    }
    const leaf = { $value: w3cValue(t2, opts) };
    const ty = W3C_TYPE[t2.kind];
    if (ty) leaf.$type = ty;
    node[segs[segs.length - 1]] = leaf;
    if (!t2.aliasOf && t2.kind === "fontWeight" && splitWeightStyle(t2.value).italic) {
      node[`${segs[segs.length - 1]}-style`] = { $type: "fontStyle", $value: "italic" };
    }
  }
  return JSON.stringify(root, null, 2);
}
function dedupeByName(tokens) {
  const seen = /* @__PURE__ */ new Map();
  for (const t2 of tokens) {
    const prev = seen.get(t2.name);
    if (!prev || prev.collection === "Semantic" && t2.collection === "Global") seen.set(t2.name, t2);
  }
  return [...seen.values()];
}
var ALIAS_READ_LIMIT = 12;
function resolveExportTokens(vars) {
  return resolveWith(vars, (v) => v);
}
function exportModeKey(name) {
  return name.trim().toLowerCase().replace(/\s+/g, "-");
}
function resolveExportModes(vars, cols) {
  var _a;
  const modeOfKey = /* @__PURE__ */ new Map();
  const keys = [];
  const titles = /* @__PURE__ */ new Map();
  for (const c of cols) {
    const def = c.modes.find((m) => m.modeId === c.defaultModeId);
    const defKey = def ? exportModeKey(def.name) : "";
    const mine = /* @__PURE__ */ new Map();
    for (const m of c.modes) {
      if (m.modeId === c.defaultModeId) continue;
      const k = exportModeKey(m.name);
      if (!k || k === defKey || mine.has(k)) continue;
      mine.set(k, m.modeId);
      if (!keys.includes(k)) keys.push(k);
      const ti = (_a = titles.get(k)) != null ? _a : {};
      if (ti.any === void 0) ti.any = m.name;
      if (c.tier === 1 && ti.Global === void 0) ti.Global = m.name;
      if (c.tier === 2 && ti.Semantic === void 0) ti.Semantic = m.name;
      titles.set(k, ti);
    }
    modeOfKey.set(c.id, mine);
  }
  keys.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  return keys.map((k) => {
    var _a2, _b, _c, _d, _e;
    const ti = (_a2 = titles.get(k)) != null ? _a2 : {};
    const tokens = resolveWith(vars, (v) => {
      var _a3, _b2;
      const mid = v.collectionId !== void 0 ? (_a3 = modeOfKey.get(v.collectionId)) == null ? void 0 : _a3.get(k) : void 0;
      const mv = mid !== void 0 ? (_b2 = v.modeValues) == null ? void 0 : _b2[mid] : void 0;
      return mv ? __spreadProps(__spreadValues({}, v), { alias: mv.alias, value: mv.value }) : v;
    });
    return { key: k, titles: { Global: (_c = (_b = ti.Global) != null ? _b : ti.any) != null ? _c : k, Semantic: (_e = (_d = ti.Semantic) != null ? _d : ti.any) != null ? _e : k }, tokens };
  });
}
function resolveWith(vars, read) {
  const byId = new Map(vars.map((v) => [v.id, v]));
  const ok = passing(vars, byId);
  const winner = winnersOf(ok);
  const survivors = new Set([...winner.values()].map((v) => v.id));
  const resolveOne = (v, prime) => {
    const tok = { id: v.id, name: v.name, collection: v.tier === 1 ? "Global" : "Semantic", type: v.type, kind: v.kind };
    let cur = read(v);
    while (cur.alias !== void 0) {
      const next = byId.get(cur.alias);
      let point = survivors.has(next.id);
      if (!point && prime && next.tier === 1) {
        const s = winner.get(next.name);
        if (s && s.id !== next.id && s.tier === 1 && reaches(s, read, byId)) point = sameOutput(resolveOne(next, false), resolveOne(s, false));
      }
      if (point) {
        tok.aliasOf = next.name;
        if (v.description) tok.description = v.description;
        return tok;
      }
      cur = read(next);
    }
    tok.value = cur.value;
    if (cur.description) tok.description = cur.description;
    return tok;
  };
  const out = [];
  const primed = /* @__PURE__ */ new Map();
  for (const v of ok) {
    if (!reaches(v, read, byId)) continue;
    const tok = resolveOne(v, true);
    const plain = resolveOne(v, false);
    if (tok.aliasOf !== void 0 && plain.aliasOf !== tok.aliasOf) primed.set(tok, v);
    out.push(tok);
  }
  const outOf = /* @__PURE__ */ new Map();
  for (const tk of out) {
    const w = winner.get(tk.name);
    if (w && w.id === tk.id) outOf.set(tk.name, tk);
  }
  for (const start of out) {
    const path = [];
    let cur = start;
    while (cur && cur.aliasOf !== void 0 && !path.includes(cur)) {
      path.push(cur);
      cur = outOf.get(cur.aliasOf);
    }
    if (!cur || !path.includes(cur)) continue;
    for (const tk of path.slice(path.indexOf(cur))) {
      const v = primed.get(tk);
      if (!v) continue;
      const plain = resolveOne(v, false);
      delete tk.aliasOf;
      delete tk.description;
      Object.assign(tk, plain);
      primed.delete(tk);
    }
  }
  return out;
}
function sameOutput(a, b) {
  if (a.aliasOf !== void 0 || b.aliasOf !== void 0) return a.aliasOf !== void 0 && a.aliasOf === b.aliasOf;
  return a.value === b.value && a.description === b.description && a.kind === b.kind;
}
function reaches(start, rd, byId) {
  const seen = /* @__PURE__ */ new Set([start.id]);
  let cur = rd(start);
  for (let reads = 1; cur.alias !== void 0; reads++) {
    if (reads >= ALIAS_READ_LIMIT) return false;
    const next = byId.get(cur.alias);
    if (!next || seen.has(next.id)) return false;
    seen.add(next.id);
    cur = rd(next);
  }
  return true;
}
function passing(vars, byId) {
  return vars.filter((v) => (v.tier === 1 || v.tier === 2) && reaches(v, (x) => x, byId));
}
function winnersOf(ok) {
  const winner = /* @__PURE__ */ new Map();
  for (const v of ok) {
    const prev = winner.get(v.name);
    if (!prev || prev.tier === 2 && v.tier === 1) winner.set(v.name, v);
  }
  return winner;
}
var byCode = (a, b) => a < b ? -1 : a > b ? 1 : 0;
function exportGlobalDupes(vars) {
  const byId = new Map(vars.map((v) => [v.id, v]));
  const first = /* @__PURE__ */ new Map();
  const dup = /* @__PURE__ */ new Set();
  for (const v of passing(vars, byId)) {
    if (v.tier !== 1) continue;
    const prev = first.get(v.name);
    if (!prev) first.set(v.name, v);
    else if (prev.id !== v.id) dup.add(v.name);
  }
  const names = [...dup].sort(byCode);
  const cols = new Set(names.map((n) => {
    var _a;
    return (_a = first.get(n)) == null ? void 0 : _a.collectionName;
  }));
  const only = cols.size === 1 ? [...cols][0] : void 0;
  return only ? { names, from: only } : { names };
}
function shortNames(names) {
  const shown = names.slice(0, 3).join(", ");
  const rest = names.length - 3;
  return rest > 0 ? `${shown} ${t("list.usesMore", { n: rest })}` : shown;
}
function exportDupNotice(dupes, from) {
  if (!dupes.length) return "";
  const names = shortNames(dupes);
  return from ? t("export.dupGlobal", { n: dupes.length, col: from, names }) : t("export.dupGlobalMixed", { n: dupes.length, names });
}
function exportStatusTail(clashes, dupes, from) {
  return [exportClashNotice(clashes), exportDupNotice(dupes, from)].filter(Boolean).join(" ");
}
function exportClashes(tokens, modes = []) {
  if (modes.length) return [...new Set([tokens, ...modes.map((m) => m.tokens)].flatMap((l) => exportClashes(l)))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const globalOf = /* @__PURE__ */ new Map();
  for (const tk of tokens) if (tk.collection === "Global" && !globalOf.has(tk.name)) globalOf.set(tk.name, tk);
  const out = /* @__PURE__ */ new Set();
  for (const s of tokens) {
    if (s.collection !== "Semantic") continue;
    const g = globalOf.get(s.name);
    if (!g) continue;
    const mirror = s.aliasOf === s.name || (s.aliasOf !== void 0 && g.aliasOf !== void 0 ? s.aliasOf === g.aliasOf : s.aliasOf === void 0 && g.aliasOf === void 0 && s.value === g.value && s.description === g.description && s.kind === g.kind);
    if (!mirror) out.add(s.name);
  }
  return [...out].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
}
function exportClashNotice(clashes) {
  if (!clashes.length) return "";
  return t("export.clash", { n: clashes.length, names: shortNames(clashes) });
}
var TYPO_PREFIX = "typography";
var pct = (n) => `${Number(n.toFixed(2))}%`;
var lineHeightStr = (lh) => lh.unit === "auto" ? "normal" : lh.unit === "percent" ? pct(lh.value) : `${Number(lh.value.toFixed(2))}px`;
var letterSpacingStr = (ls) => ls.unit === "percent" ? pct(ls.value) : `${Number(ls.value.toFixed(2))}px`;
var fontSizeStr = (px, opts) => opts.fontSizeUnit === "rem" ? `${Number((px / opts.base).toFixed(4))}rem` : `${px}px`;
function textStylesToCss(styles, opts) {
  const lines = [];
  for (const st of styles) {
    const base = cssVar(`${TYPO_PREFIX}/${st.name}`);
    const { weight, italic } = splitWeightStyle(st.fontStyle);
    lines.push(`  ${base}-font-family: ${st.fontFamily};`);
    lines.push(`  ${base}-font-size: ${fontSizeStr(st.fontSize, opts)};`);
    lines.push(`  ${base}-font-weight: ${weight};`);
    if (italic) lines.push(`  ${base}-font-style: italic;`);
    lines.push(`  ${base}-line-height: ${lineHeightStr(st.lineHeight)};`);
    lines.push(`  ${base}-letter-spacing: ${letterSpacingStr(st.letterSpacing)};`);
  }
  return lines;
}
function textStylesToW3C(styles, opts, root) {
  var _a;
  for (const st of styles) {
    const segs = [TYPO_PREFIX, ...st.name.split("/").filter(Boolean)];
    let node = root;
    for (let i = 0; i < segs.length - 1; i++) {
      const key = segs[i];
      if (!node[key] || "$value" in node[key]) node[key] = (_a = node[key]) != null ? _a : {};
      node = node[key];
    }
    const { weight, italic } = splitWeightStyle(st.fontStyle);
    const value = {
      fontFamily: st.fontFamily,
      fontSize: fontSizeStr(st.fontSize, opts),
      fontWeight: weight,
      lineHeight: lineHeightStr(st.lineHeight),
      // DTCG는 number(배율)를 권하지만 원본 %를 그대로 보존(2026-10-28 결정)
      letterSpacing: letterSpacingStr(st.letterSpacing)
    };
    if (italic) value.fontStyle = "italic";
    node[segs[segs.length - 1]] = { $type: "typography", $value: value };
  }
}
function exportTokens(tokens, opts, textStyles = [], modes = []) {
  const list = dedupeByName(tokens);
  if (opts.format === "css") return toCss(list, opts, textStyles, modes);
  const root = JSON.parse(toW3C(list, opts));
  textStylesToW3C(textStyles, opts, root);
  return JSON.stringify(root, null, 2);
}
function exportHasTokens(content, format) {
  if (format === "css") return /--[\w-]+\s*:/.test(content);
  try {
    const root = JSON.parse(content);
    return !!root && typeof root === "object" && Object.keys(root).length > 0;
  } catch (e) {
    return false;
  }
}

// src/lib/darkRules.ts
var DARK_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
function stepIndex(step) {
  if (step === 0) return -1;
  if (step === 1e3) return 11;
  const i = DARK_STEPS.indexOf(step);
  return i >= 0 ? i : null;
}
var STEP_NAMES = /* @__PURE__ */ new Set([...DARK_STEPS, 0, 1e3]);
function lightStepOf(name, hex) {
  const cls = classifyColor(hex);
  const parts = name.split("/");
  if (parts.length === 3 && parts[0] === "color") {
    const [, x, y] = parts;
    if (/^\d+$/.test(y) && STEP_NAMES.has(Number(y))) return { family: x, step: Number(y), achromatic: cls.achromatic };
    if (/^[a-z]+(-\d+)?$/.test(x)) return { family: x, step: cls.step, achromatic: cls.achromatic };
  }
  return { family: cls.family, step: cls.step, achromatic: cls.achromatic };
}
var ACHRO = 0.03;
var SURF_NEUTRAL_C = 8e-3;
function darkRuleOf(x) {
  if (x.use === "shadow" || x.alpha < 1) return "1";
  const bg = x.use === "background";
  if (!bg && x.inverse) return "2";
  const { l, c } = hexToOklch(x.hex);
  const achro = c < ACHRO;
  if (bg) {
    if (l >= 0.85) return "3";
    if (x.brand && !achro && l <= 0.3) return "4a";
    if (l <= 0.3 || l < 0.6 && c < 0.06) return "4b";
    if (!achro) return "5";
    return "6";
  }
  if (achro || l <= 0.3 || l >= 0.85) return "7";
  return "8";
}
var DARK_SURFACES = ["#1A1A1A", "#262626", "#2C2C2C", "#313131", "#363636", "#3A3A3A", "#3E3E3E", "#424242", "#464646", "#4A4A4A"];
var band = (l) => 0.24 + (1 - l) * 0.73;
var toHex = (l, c, h) => oklchToHex(clampToGamut({ l: Math.min(0.985, Math.max(0, l)), c: Math.max(0, c), h }));
function darkTargetFor(x, surfaceRank = 0) {
  const rule = darkRuleOf(x);
  if (rule === "1" || rule === "2" || rule === "5") return null;
  const { l, c, h } = hexToOklch(x.hex);
  const achro = c < ACHRO;
  switch (rule) {
    case "3": {
      const surf = DARK_SURFACES[Math.max(0, Math.min(DARK_SURFACES.length - 1, surfaceRank))];
      if (c < SURF_NEUTRAL_C) return surf.toLowerCase();
      return toHex(hexToOklch(surf).l + 0.06, 0.05, h);
    }
    case "4a":
      return toHex(l + 0.12, Math.max(c, 0.15), h);
    case "4b":
      return toHex(0.42 + (l - 0.18) * 0.3, c, h);
    case "6":
      return toHex(band(l), c * 0.6, h);
    case "7":
      return toHex(band(l), achro ? c * 0.6 : c, h);
    default:
      return toHex(l < 0.55 ? l + 0.16 : l + 0.08, c, h);
  }
}
function isInverseRoleName(name) {
  var _a;
  const last = (_a = name.split("/").pop()) != null ? _a : "";
  return last === "inverse" || last.startsWith("inverse-");
}
function isBrandRoleName(name) {
  return name.split("/").some((seg) => /brand|primary/i.test(seg));
}
function oklabDelta(hexA, hexB) {
  const p = hexToOklch(hexA);
  const q = hexToOklch(hexB);
  const ar = p.h * Math.PI / 180;
  const br = q.h * Math.PI / 180;
  const da = p.c * Math.cos(ar) - q.c * Math.cos(br);
  const db = p.c * Math.sin(ar) - q.c * Math.sin(br);
  return Math.sqrt((p.l - q.l) ** 2 + da * da + db * db);
}
function useOfRoleName(name) {
  const parts = name.split("/");
  return parts.length >= 3 && parts[0] === "color" ? parts[1] : void 0;
}
function circularMean(items) {
  let x = 0;
  let y = 0;
  for (const it of items) {
    x += Math.cos(it.h * Math.PI / 180) * it.w;
    y += Math.sin(it.h * Math.PI / 180) * it.w;
  }
  const d = Math.atan2(y, x) * 180 / Math.PI;
  return d < 0 ? d + 360 : d;
}
var SCALE_L = [0.985, 0.97, 0.922, 0.87, 0.708, 0.556, 0.439, 0.371, 0.269, 0.205, 0.145];
function scaleStepColor(step, anchors) {
  var _a, _b;
  const i = (_a = stepIndex(step)) != null ? _a : 5;
  const l = SCALE_L[Math.max(0, Math.min(10, i))];
  const os = anchors.map((a) => ({ a, o: hexToOklch(a.hex), cls: classifyColor(a.hex) }));
  const gray = os.length === 0 || os.every((x) => x.cls.achromatic);
  if (gray) {
    const tinted = os.filter((x) => x.o.c >= 5e-3);
    if (!tinted.length) return oklchToHex(clampToGamut({ l, c: 0, h: 0 }));
    const h = circularMean(tinted.map((x) => ({ h: x.o.h, w: x.o.c })));
    const cs = os.map((x) => x.o.c).sort((a, b) => a - b);
    const mid = cs.length % 2 ? cs[(cs.length - 1) / 2] : (cs[cs.length / 2 - 1] + cs[cs.length / 2]) / 2;
    return oklchToHex(clampToGamut({ l, c: Math.min(0.02, mid), h }));
  }
  const peak = os.filter((x) => !x.cls.achromatic).sort((p, q) => q.o.c - p.o.c || (p.a.name < q.a.name ? -1 : p.a.name > q.a.name ? 1 : 0))[0];
  const ip = (_b = stepIndex(peak.a.step)) != null ? _b : 5;
  const ipc = Math.max(0, Math.min(10, ip));
  const c = peak.o.c * (1 - 0.6 * (Math.abs(i - ipc) / 10));
  return oklchToHex(clampToGamut({ l, c, h: peak.o.h }));
}

// src/lib/nodePaint.ts
var VECTOR_TYPES = /* @__PURE__ */ new Set(["VECTOR", "BOOLEAN_OPERATION", "STAR", "POLYGON", "LINE"]);
function paintsOf(node, field) {
  if (node == null || typeof node !== "object" || !(field in node)) return null;
  const p = node[field];
  return Array.isArray(p) ? p : null;
}
function hasImageFill(node) {
  const f = paintsOf(node, "fills");
  return !!f && f.some((p) => p.visible !== false && p.type === "IMAGE");
}

// src/lib/componentLike.ts
function dims(node) {
  const w = node.width;
  const h = node.height;
  if (typeof w !== "number" || typeof h !== "number") return null;
  return { w, h };
}
function isIconLike(n) {
  if (VECTOR_TYPES.has(n.type) || n.iconFrame) return true;
  if (n.type !== "FRAME" && n.type !== "GROUP") return false;
  const d = dims(n);
  if (!d || d.w > 96 || d.h > 96) return false;
  let vectors = 0;
  const ok = (x) => {
    var _a;
    return ((_a = x.children) != null ? _a : []).every((c) => {
      if (VECTOR_TYPES.has(c.type)) {
        vectors++;
        return true;
      }
      if (c.type === "ELLIPSE" || c.type === "RECTANGLE") return !hasImageFill(c);
      if (c.type === "FRAME" || c.type === "GROUP") return !hasImageFill(c) && ok(c);
      return false;
    });
  };
  return ok(n) && vectors > 0;
}
function isIconFrame(n) {
  if (n.type !== "FRAME" && n.type !== "GROUP") return false;
  if (n.iconFrame) return true;
  if (hasImageFill(n)) return false;
  return isIconLike(n);
}
function shortOneLine(t2) {
  const c = t2.characters;
  if (typeof c !== "string") return false;
  return !/[\n\r\u2028]/.test(c) && c.trim().length > 0 && c.trim().length <= 24;
}

// src/lib/krdsType.ts
var KRDS_STEPS = {
  display: [
    { step: "large", ref: 60, min: 52 },
    { step: "medium", ref: 44, min: -Infinity }
  ],
  heading: [
    { step: "xlarge", ref: 40, min: 36 },
    { step: "large", ref: 32, min: 28 },
    { step: "medium", ref: 24, min: 21.5 },
    { step: "small", ref: 19, min: 18 },
    // 16 미만은 heading이 되지 않는다(§3.2 — 2026-11-19 T4) — KRDS xxsmall(15)은 단계로 두지 않는다.
    { step: "xsmall", ref: 17, min: -Infinity }
  ],
  body: [
    { step: "large", ref: 19, min: 18 },
    { step: "medium", ref: 17, min: 16 },
    { step: "small", ref: 15, min: 14 },
    { step: "xsmall", ref: 13, min: -Infinity }
  ],
  label: [
    { step: "large", ref: 19, min: 18 },
    { step: "medium", ref: 17, min: 16 },
    { step: "small", ref: 15, min: 14 },
    { step: "xsmall", ref: 13, min: -Infinity }
  ]
};
function round1(n) {
  const r = Math.sign(n) * Math.round(Math.abs(n) * 10) / 10;
  return r === 0 ? 0 : r;
}
function krdsNum(n) {
  return String(round1(n)).replace("-", "m").replace(".", "_");
}
var WIDTH_OPTICAL_RE = /(?:semi|extra|ultra)?[\s_-]*(?:condensed|narrow|compressed|expanded|extended|wide|display|text|caption|micro)/gi;
function weightOf(style) {
  const stripped = String(style != null ? style : "").replace(WIDTH_OPTICAL_RE, " ");
  const r = splitWeightStyle(stripped);
  const weight = Number.isFinite(r.weight) && r.weight >= 1 && r.weight <= 1e3 ? r.weight : 400;
  return { weight, italic: r.italic };
}
function lineHeightPct(i) {
  if (!i.lineHeight) return "auto";
  const p = i.lineHeightPercent ? i.lineHeightPercent : i.fontSize ? i.lineHeight / i.fontSize * 100 : 0;
  return Math.round(p);
}
var LABEL_TOKENS = /* @__PURE__ */ new Set(["label", "button", "btn", "chip", "input", "field"]);
var HEADING_BY_SIZE = 21.5;
var HEADING_BOLD_MIN = 16;
function krdsCategory(input, path = "scan") {
  var _a, _b, _c;
  if (path === "scan") {
    const ui = (_a = input.uiCount) != null ? _a : 0;
    if (ui > 0 && ui * 2 >= ((_b = input.count) != null ? _b : 0)) return "label";
  } else {
    const tokens = String((_c = input.name) != null ? _c : "").split(/[/\-_\s]+/).map((t2) => t2.toLowerCase());
    if (tokens.some((t2) => LABEL_TOKENS.has(t2))) return "label";
  }
  const { weight } = weightOf(input.style);
  const size = round1(input.fontSize);
  if (weight >= 600 && size >= 42) return "display";
  if (size >= HEADING_BY_SIZE) return "heading";
  if (weight >= 600 && size >= HEADING_BOLD_MIN) return "heading";
  return "body";
}
function krdsStepDef(category, size) {
  var _a;
  const d = round1(size);
  const steps = KRDS_STEPS[category];
  return (_a = steps.find((s) => d >= s.min)) != null ? _a : steps[steps.length - 1];
}
function krdsStep(category, size) {
  return krdsStepDef(category, size).step;
}
var cmpStr = (a, b) => a < b ? -1 : a > b ? 1 : 0;
var slug = (s) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
var sigOf = (i) => `${i.fontSize}|${i.lineHeight}|${i.letterSpacing}|${i.family}|${i.style}`;
function groupBy(items, key) {
  const m = /* @__PURE__ */ new Map();
  for (const it of items) {
    const k = key(it);
    const l = m.get(k);
    if (l) l.push(it);
    else m.set(k, [it]);
  }
  return [...m.values()];
}
var cmpLast = (a, b) => {
  var _a, _b, _c, _d;
  return b.count - a.count || cmpStr(sigOf(a.input), sigOf(b.input)) || cmpStr((_a = a.input.name) != null ? _a : "", (_b = b.input.name) != null ? _b : "") || cmpStr((_c = a.input.id) != null ? _c : "", (_d = b.input.id) != null ? _d : "") || a.idx - b.idx;
};
var weightKey = (w) => `${w.weight}${w.italic ? "i" : ""}`;
var lhTail = (lh) => lh === "auto" ? "-auto" : lh === 150 ? "" : `-${lh}`;
function nameKrdsStyles(inputs, opts = {}) {
  var _a, _b, _c, _d;
  const path = (_a = opts.path) != null ? _a : "scan";
  const anchored = (_b = opts.anchored) != null ? _b : /* @__PURE__ */ new Map();
  const out = inputs.map((_, i) => {
    var _a2;
    return (_a2 = anchored.get(i)) != null ? _a2 : "";
  });
  const works = [];
  inputs.forEach((input, idx) => {
    if (anchored.has(idx)) return;
    const cat = krdsCategory(input, path);
    const size = round1(input.fontSize);
    const w = weightOf(input.style);
    works.push({
      idx,
      input,
      cat,
      step: krdsStepDef(cat, size),
      size,
      weight: w.weight,
      italic: w.italic,
      lh: lineHeightPct(input),
      ls: round1(input.letterSpacing || 0),
      count: input.count || 0,
      base: "",
      lastTail: "",
      name: ""
    });
  });
  const sizeKey = /* @__PURE__ */ new Map();
  for (const g of groupBy(works, (w) => `${w.cat}/${w.step.step}`)) {
    const sizes = groupBy(g, (w) => String(w.size));
    const ref = g[0].step.ref;
    const ranked = sizes.map((ws) => ({ size: ws[0].size, ws, used: ws.reduce((s, w) => s + w.count, 0) })).sort((a, b) => Math.abs(a.size - ref) - Math.abs(b.size - ref) || b.used - a.used || b.size - a.size);
    ranked.forEach((r, i) => {
      for (const w of r.ws) sizeKey.set(w, `${w.cat}/${w.step.step}${i === 0 ? "" : `-${krdsNum(w.size)}`}`);
    });
  }
  for (const g of groupBy(works, (w) => sizeKey.get(w))) {
    const heavy = g[0].cat === "display" || g[0].cat === "heading";
    const def = heavy ? 700 : 400;
    const inDefault = (w) => heavy ? w.weight >= 600 : w.weight <= 500;
    const weights = groupBy(g, weightKey).filter((ws) => inDefault(ws[0])).map((ws) => ({ w: ws[0], used: ws.reduce((s, x) => s + x.count, 0) })).sort(
      (a, b) => b.used - a.used || Math.abs(a.w.weight - def) - Math.abs(b.w.weight - def) || Number(a.w.italic) - Number(b.w.italic) || a.w.weight - b.w.weight
    );
    const winner = weights.length ? weightKey(weights[0].w) : null;
    for (const w of g) {
      const wt = weightKey(w) === winner ? "" : `-w${weightKey(w)}`;
      w.base = `${sizeKey.get(w)}${wt}${lhTail(w.lh)}`;
      w.name = w.base;
    }
  }
  for (const g of groupBy(works, (w) => w.name)) {
    const byLs = groupBy(g, (w) => String(w.ls));
    if (byLs.length < 2) continue;
    const ranked = byLs.map((ws) => ({ ls: ws[0].ls, ws, used: ws.reduce((s, w) => s + w.count, 0) })).sort(
      (a, b) => Number(b.ls === 0) - Number(a.ls === 0) || b.used - a.used || Math.abs(a.ls) - Math.abs(b.ls) || a.ls - b.ls
    );
    ranked.forEach((r, i) => {
      if (i === 0) return;
      for (const w of r.ws) {
        w.lastTail += `-ls${krdsNum(w.ls)}`;
        w.name = w.base + w.lastTail;
      }
    });
  }
  for (const g of groupBy(works, (w) => w.name)) {
    const byFam = groupBy(g, (w) => w.input.family);
    if (byFam.length < 2) continue;
    const ranked = byFam.map((ws) => ({ fam: ws[0].input.family, ws, used: ws.reduce((s, w) => s + w.count, 0) })).sort((a, b) => b.used - a.used || cmpStr(a.fam, b.fam));
    ranked.forEach((r, i) => {
      if (i === 0) return;
      for (const w of r.ws) {
        w.lastTail += `-${slug(w.input.family) || "font"}`;
        w.name = w.base + w.lastTail;
      }
    });
  }
  for (const g of groupBy(works, (w) => w.name)) {
    if (g.length < 2) continue;
    [...g].sort(cmpLast).forEach((w, i) => {
      if (i > 0) w.name = `${w.name}-${i + 1}`;
    });
  }
  const taken = new Set((_c = opts.reserved) != null ? _c : []);
  for (const n of anchored.values()) taken.add(n);
  const forced = [];
  const claimed = /* @__PURE__ */ new Set();
  for (const w of works) {
    if (taken.has(w.name) || claimed.has(w.name)) forced.push(w);
    else claimed.add(w.name);
  }
  for (const n of claimed) taken.add(n);
  for (const w of [...forced].sort(cmpLast)) {
    const wt = `-w${weightKey(w)}`;
    const lh = w.lh === "auto" ? "-auto" : `-${w.lh}`;
    const name = `${w.cat}/${w.step.step}-${krdsNum(w.size)}${wt}${lh}${w.lastTail}`;
    let final = name;
    for (let k = 2; taken.has(final); k++) final = `${name}-${k}`;
    taken.add(final);
    w.name = final;
  }
  for (const w of works) out[w.idx] = w.name;
  if (opts.steps) {
    opts.steps.length = inputs.length;
    for (let i = 0; i < inputs.length; i++) opts.steps[i] = "";
    for (const w of works) opts.steps[w.idx] = (_d = sizeKey.get(w)) != null ? _d : "";
  }
  return out;
}

// src/lib/textStyles.ts
function tsSig(s) {
  return `${s.fontSize}|${s.lineHeight}|${s.letterSpacing}|${s.family}|${s.style}`;
}
var sigKey = tsSig;
function clusterTextStyles(samples) {
  var _a;
  const map = /* @__PURE__ */ new Map();
  const ids = /* @__PURE__ */ new Map();
  for (const s of samples) {
    const k = sigKey(s);
    const ex = map.get(k);
    if (ex) {
      ex.count++;
      if (s.uiRole === true) ex.uiCount++;
      if (!ex.lineHeightPercent && s.lineHeightPercent) ex.lineHeightPercent = s.lineHeightPercent;
      if (!ex.letterSpacingPercent && s.letterSpacingPercent) ex.letterSpacingPercent = s.letterSpacingPercent;
    } else {
      map.set(k, {
        fontSize: s.fontSize,
        lineHeight: s.lineHeight,
        lineHeightPercent: s.lineHeightPercent,
        letterSpacing: s.letterSpacing,
        letterSpacingPercent: (_a = s.letterSpacingPercent) != null ? _a : 0,
        family: s.family,
        style: s.style,
        count: 1,
        uiCount: s.uiRole === true ? 1 : 0,
        sample: s.layerName,
        nodeIds: [],
        styleIds: []
      });
      ids.set(k, /* @__PURE__ */ new Set());
    }
    if (s.id) map.get(k).nodeIds.push(s.id);
    if (s.styleId) ids.get(k).add(s.styleId);
  }
  for (const [k, c] of map) c.styleIds = [...ids.get(k)];
  return [...map.values()];
}
function isIntegerSize(v) {
  const r = Math.round(v * 100) / 100;
  return Math.abs(r - Math.round(r)) < 1e-6;
}
function anchorOfFor(existing) {
  const nameById = /* @__PURE__ */ new Map();
  const sigById = /* @__PURE__ */ new Map();
  const idBySig = /* @__PURE__ */ new Map();
  for (const e of existing != null ? existing : []) {
    nameById.set(e.id, e.name);
    const k = sigKey(e);
    sigById.set(e.id, k);
    idBySig.set(k, idBySig.has(k) ? null : e.id);
  }
  return (c) => {
    if (!existing) return void 0;
    if (c.styleIds.length === 1) {
      const id = c.styleIds[0];
      if (nameById.has(id) && sigById.get(id) === sigKey(c)) return id;
    }
    const sigId = idBySig.get(sigKey(c));
    return sigId && nameById.has(sigId) ? sigId : void 0;
  };
}
function splitDecimalClusters(clusters, existing) {
  const anchorOf = anchorOfFor(existing);
  const rest = [];
  const decimalRows = [];
  for (const c of clusters) (isIntegerSize(c.fontSize) || anchorOf(c) ? rest : decimalRows).push(c);
  decimalRows.sort((a, b) => b.fontSize - a.fontSize || b.count - a.count || b.lineHeight - a.lineHeight);
  return { rest, decimalRows };
}
function nameTextStyles(clusters, existing) {
  const nameById = /* @__PURE__ */ new Map();
  for (const e of existing != null ? existing : []) nameById.set(e.id, e.name);
  const existingById = new Map((existing != null ? existing : []).map((e) => [e.id, e]));
  const boundIdOf = anchorOfFor(existing);
  const ordered = [...clusters].sort(
    (a, b) => b.fontSize - a.fontSize || b.count - a.count || b.lineHeight - a.lineHeight
  );
  const boundIds = ordered.map(boundIdOf);
  const anchored = /* @__PURE__ */ new Map();
  boundIds.forEach((id, i) => {
    if (id) anchored.set(i, nameById.get(id));
  });
  const anchoredNames = new Set(anchored.values());
  const reserved = new Set((existing != null ? existing : []).map((e) => e.name).filter((n) => !anchoredNames.has(n)));
  const inputs = ordered.map((c) => {
    var _a;
    return {
      fontSize: c.fontSize,
      lineHeight: c.lineHeight,
      lineHeightPercent: c.lineHeightPercent,
      letterSpacing: c.letterSpacing,
      family: c.family,
      style: c.style,
      count: c.count,
      uiCount: (_a = c.uiCount) != null ? _a : 0
    };
  });
  const steps = [];
  const names = nameKrdsStyles(inputs, { reserved, anchored, path: "scan", steps });
  return ordered.map((c, i) => {
    var _a, _b, _c;
    const boundId = boundIds[i];
    const ex = boundId ? existingById.get(boundId) : void 0;
    const lineHeightPercent = c.lineHeightPercent || (ex == null ? void 0 : ex.lineHeightPercent) || 0;
    const letterSpacingPercent = ((_a = c.letterSpacingPercent) != null ? _a : 0) !== 0 ? c.letterSpacingPercent : (_b = ex == null ? void 0 : ex.letterSpacingPercent) != null ? _b : 0;
    return __spreadValues(__spreadProps(__spreadValues(__spreadValues(__spreadValues(__spreadValues({
      name: names[i],
      fontSize: c.fontSize,
      lineHeight: c.lineHeight,
      letterSpacing: c.letterSpacing,
      family: c.family,
      style: c.style
    }, lineHeightPercent ? { lineHeightPercent } : {}), letterSpacingPercent !== 0 ? { letterSpacingPercent } : {}), boundId ? { boundStyleId: boundId } : {}), !boundId && steps[i] ? { step: steps[i] } : {}), {
      count: c.count
    }), ((_c = c.nodeIds) == null ? void 0 : _c.length) ? { nodeIds: c.nodeIds } : {});
  });
}
var LABEL_RAMP_RE = /^(display|heading|body|label|h[1-6]|title|caption|overline)(\/\S+)?$/i;
function isRowLabelNameLike(characters) {
  const t2 = characters.trim();
  if (!t2 || t2.includes("\n")) return false;
  if (t2.length <= 24) return true;
  return LABEL_RAMP_RE.test(t2);
}
function pairHorizontalRowLabel(row) {
  var _a, _b, _c, _d, _e, _f, _g;
  if (row.length < 2) return null;
  const byIndex = [...row].sort((a, b) => {
    var _a2, _b2;
    return ((_a2 = a.indexInParent) != null ? _a2 : 0) - ((_b2 = b.indexInParent) != null ? _b2 : 0);
  });
  const pool = isRowLabelNameLike((_a = byIndex[0].characters) != null ? _a : "") ? byIndex.slice(1) : byIndex;
  let specimen = pool[0];
  for (let i = 1; i < pool.length; i++) {
    const s = pool[i];
    const si = (_b = s.indexInParent) != null ? _b : 0;
    const pi = (_c = specimen.indexInParent) != null ? _c : 0;
    if (s.fontSize > specimen.fontSize || s.fontSize === specimen.fontSize && si > pi) {
      specimen = s;
    }
  }
  const specIdx = (_d = specimen.indexInParent) != null ? _d : 0;
  const left = row.filter((s) => {
    var _a2;
    return ((_a2 = s.indexInParent) != null ? _a2 : 0) < specIdx;
  });
  if (!left.length) return null;
  const cands = [];
  for (const s of left) {
    const nameLike = isRowLabelNameLike((_e = s.characters) != null ? _e : "");
    const smaller = s.fontSize < specimen.fontSize;
    if (!nameLike && !smaller) continue;
    const idx = (_f = s.indexInParent) != null ? _f : 0;
    let score = 1e3 - idx;
    if (nameLike) score += 100;
    if (smaller) score += 50;
    cands.push({ s, score });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => b.score - a.score);
  if (cands.length > 1 && cands[0].score === cands[1].score) return null;
  const label = cands[0].s;
  const labelName = ((_g = label.characters) != null ? _g : "").trim();
  if (!labelName) return null;
  return { label, specimen, labelName };
}
function nameTextStylesWithRowLabels(samples, existing) {
  var _a;
  const excludeIds = /* @__PURE__ */ new Set();
  const labelBySig = /* @__PURE__ */ new Map();
  const byRow = /* @__PURE__ */ new Map();
  for (const s of samples) {
    if (!s.rowId || s.id == null || s.indexInParent == null) continue;
    const list = (_a = byRow.get(s.rowId)) != null ? _a : [];
    list.push(s);
    byRow.set(s.rowId, list);
  }
  for (const row of byRow.values()) {
    if (row.length < 2) continue;
    const pair = pairHorizontalRowLabel(row);
    if (!pair || !pair.specimen.id) continue;
    const k = sigKey(pair.specimen);
    if (!labelBySig.has(k)) labelBySig.set(k, pair.labelName);
    for (const s of row) {
      if (!s.id || s.id === pair.specimen.id) continue;
      excludeIds.add(s.id);
    }
  }
  const forCluster = samples.filter((s) => !s.id || !excludeIds.has(s.id));
  const { rest, decimalRows } = splitDecimalClusters(clusterTextStyles(forCluster), existing);
  const styles = nameTextStyles(rest, existing);
  const used = /* @__PURE__ */ new Set();
  const unique = (n) => {
    const base = n || "text";
    if (!used.has(base)) {
      used.add(base);
      return base;
    }
    let i = 2;
    while (used.has(`${base}-${i}`)) i++;
    const u = `${base}-${i}`;
    used.add(u);
    return u;
  };
  for (const e of existing != null ? existing : []) used.add(e.name);
  for (const s of styles) {
    if (s.boundStyleId) used.add(s.name);
  }
  let labeled = 0;
  let fallback = 0;
  for (const style of styles) {
    if (style.boundStyleId) continue;
    const label = labelBySig.get(sigKey(style));
    if (label) {
      style.name = unique(label);
      delete style.step;
      labeled++;
    }
  }
  for (const style of styles) {
    if (style.boundStyleId) continue;
    if (labelBySig.has(sigKey(style))) continue;
    style.name = unique(style.name);
    fallback++;
  }
  return { styles, decimalRows, labeled, fallback };
}
var STYLE_BY_WEIGHT = {
  100: "Thin",
  200: "ExtraLight",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "SemiBold",
  700: "Bold",
  800: "ExtraBold",
  900: "Black"
};
function fontStyleForWeight(weight, italic = false) {
  var _a;
  const base = (_a = STYLE_BY_WEIGHT[weight]) != null ? _a : "Regular";
  if (!italic) return base;
  return base === "Regular" ? "Italic" : `${base} Italic`;
}
var DEFAULT_TYPE_RAMP = [
  { name: "display/large", fontSize: 60, weight: 700 },
  { name: "heading/large", fontSize: 32, weight: 700 },
  { name: "heading/medium", fontSize: 24, weight: 700 },
  { name: "heading/small", fontSize: 19, weight: 700 },
  { name: "body/medium", fontSize: 17, weight: 400 },
  { name: "body/small", fontSize: 15, weight: 400 }
];
function rampToSpecs(family, reserved) {
  const inputs = DEFAULT_TYPE_RAMP.map((r) => ({
    fontSize: r.fontSize,
    lineHeight: r.fontSize * 1.5,
    lineHeightPercent: 150,
    letterSpacing: 0,
    family,
    style: fontStyleForWeight(r.weight, false),
    count: 0,
    uiCount: 0
  }));
  const steps = [];
  const names = nameKrdsStyles(inputs, { reserved: new Set(reserved != null ? reserved : []), path: "scan", steps });
  return inputs.map((x, i) => __spreadProps(__spreadValues({
    name: names[i]
  }, steps[i] ? { step: steps[i] } : {}), {
    fontSize: x.fontSize,
    lineHeight: x.lineHeight,
    lineHeightPercent: 150,
    letterSpacing: 0,
    family,
    style: x.style
  }));
}

// src/lib/undo.ts
function commitUndo(f) {
  if (typeof f.commitUndo === "function") f.commitUndo();
}

// src/lib/errors.ts
function explainError(raw) {
  const s = (raw || "").toLowerCase();
  if (/loadfontasync|unloaded font|has not been loaded|font[^.]*could not be loaded|failed to load font/.test(s))
    return { message: t("err.font"), action: t("err.fontAction"), retryable: true };
  if (/invalid scope|scope/.test(s))
    return { message: t("err.scope"), action: t("err.scopeAction"), retryable: true };
  if (/incompatible|property value/.test(s))
    return { message: t("err.prop"), action: t("err.propAction"), retryable: false };
  if (/read[- ]?only|permission|not allowed|cannot edit/.test(s))
    return { message: t("err.readonly"), action: t("err.readonlyAction"), retryable: false };
  if (/network|fetch|timeout|offline/.test(s))
    return { message: t("err.network"), action: t("err.networkAction"), retryable: true };
  if (/storage|quota|exceeded/.test(s))
    return { message: t("err.storage"), action: t("err.storageAction"), retryable: true };
  return { message: raw || t("err.unknown"), action: t("err.unknownAction"), retryable: true };
}

// src/lib/a11y.ts
function nextTabIndex(key, current, count) {
  if (count <= 0) return -1;
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return (current + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return -1;
  }
}

// src/lib/wizard.ts
var MAKE_STEP_ORDER = ["create", "dark", "textStyles", "bind", "rename"];
function planMake(i) {
  const out = [];
  if (i.globalsOn > 0) out.push("create");
  if (i.isPaid && i.dark) out.push("dark");
  if (i.isPaid && i.stylesOn > 0) out.push("textStyles");
  if (i.link) out.push("bind");
  if (i.rename) out.push("rename");
  return out;
}
function hasDarkTarget(vars) {
  return vars.some((v) => v.owned === "semantic");
}
function makeDoneText(totals, opts) {
  var _a, _b, _c, _d;
  const c = totals.created;
  let made = "";
  if (c) {
    if (c.g > 0) made = opts.isPaid && c.r > 0 ? t("make.done.create", { g: c.g, r: c.r }) : t("make.done.madeG", { g: c.g });
    else if (opts.isPaid && c.r > 0) made = t("make.done.madeR", { r: c.r });
  }
  const n = (_a = totals.bound) != null ? _a : 0;
  const tsB = (_b = totals.tsBound) != null ? _b : 0;
  const places = n > 0 ? tsB > 0 ? t("make.done.placesTs", { n, t: tsB }) : t("make.done.places", { n }) : tsB > 0 ? t("make.done.placesTsOnly", { t: tsB }) : "";
  const noPlace = !places && totals.bound != null;
  const parts = [];
  if (made && places) parts.push(t("make.done.sentCreateBind", { c: made, b: places }));
  else if (made) parts.push(t("make.done.sentCreate", { c: made }));
  else if (places) parts.push(t("make.done.sentBind", { b: places }));
  if (totals.swapped) parts.push(t("make.done.swapped", { k: totals.swapped }));
  if (totals.darkFilled != null) parts.push(t("make.done.dark", { k: totals.darkFilled }));
  if (totals.styles) parts.push(totals.styles.a > 0 ? t("make.done.stylesLinked", { s: totals.styles.s, a: totals.styles.a }) : t("make.done.styles", { s: totals.styles.s }));
  if ((_d = (_c = totals.styles) == null ? void 0 : _c.missing) == null ? void 0 : _d.length) parts.push(t("make.done.missing", { k: totals.styles.missing.length }));
  if (noPlace) parts.push(t("make.done.noPlace"));
  if (totals.renamed != null) parts.push(t("make.done.rename", { c: totals.renamed }));
  if (c && c.m > 0) parts.push(t("make.done.manual", { m: c.m }));
  if (opts.linkOff) parts.push(t("make.done.notLinked"));
  return parts.join(" \xB7 ");
}
function makeCreatedText(c, isPaid) {
  if (!isPaid) return c.g > 0 ? t("make.globalN", { g: c.g }) : "";
  if (c.g > 0) return t("make.done.create", { g: c.g, r: c.r });
  return c.r > 0 ? t("make.done.semOnly", { r: c.r }) : "";
}
function darkResultText(r) {
  const keptPart = r.kept > 0 ? t("dark.keptPart", { k: r.kept }) : "";
  const scalePart = r.scaleAdded ? t("dark.scalePart", { g: r.scaleAdded }) : "";
  let cls = "ok";
  let body;
  if (r.targets === 0) {
    body = t("dark.nothing");
    cls = "warn";
  } else if (r.filled === 0) body = t("dark.upToDate", { scalePart, keptPart });
  else body = t("dark.doneFill", { modePart: r.modeCreated ? t("dark.modeAddedShort") : "", n: r.filled, scalePart, keptPart });
  const m = r.migrated;
  if (!m) return { text: body, cls };
  const head = t("dark.migrated", { a: m.moved, addedPart: m.added > 0 ? t("dark.migratedAdded", { g: m.added }) : "" });
  return { text: head + body, cls };
}

// src/lib/uiSize.ts
var UI_WIDTH = 560;
var UI_WIDTHS = { default: UI_WIDTH, mini: 140, large: 880 };
var UI_HEIGHT = { default: 570, mini: 104, large: 720 };
var UI_SIZE_KEY = "dsl.uiSize";
function normalizeUiSize(v) {
  return v === "mini" || v === "large" ? v : "default";
}
function uiWidth(mode) {
  return UI_WIDTHS[mode];
}
function uiHeight(mode) {
  return UI_HEIGHT[mode];
}

// src/lib/reread.ts
function createReentryScheduler(run, isHeld, clock, opts = {}) {
  var _a, _b;
  const debounceMs = (_a = opts.debounceMs) != null ? _a : 400;
  const minIntervalMs = (_b = opts.minIntervalMs) != null ? _b : 2e3;
  let debounce = null;
  let interval = null;
  let held = false;
  let lastRun = -Infinity;
  const attempt = () => {
    if (isHeld()) {
      held = true;
      return;
    }
    const wait = lastRun + minIntervalMs - clock.now();
    if (wait > 0) {
      if (interval === null) {
        interval = clock.set(() => {
          interval = null;
          attempt();
        }, wait);
      }
      return;
    }
    held = false;
    lastRun = clock.now();
    run();
  };
  return {
    signal() {
      if (debounce !== null) clock.clear(debounce);
      debounce = clock.set(() => {
        debounce = null;
        attempt();
      }, debounceMs);
    },
    release() {
      if (!held || debounce !== null || interval !== null) return;
      attempt();
    },
    cancel() {
      if (debounce !== null) clock.clear(debounce);
      if (interval !== null) clock.clear(interval);
      debounce = null;
      interval = null;
      held = false;
    },
    pending() {
      return held || debounce !== null || interval !== null;
    }
  };
}
function selectionSummary(count, scanned, capped) {
  if (count <= 0) return { kind: "none", sub: "" };
  const n = Math.max(0, scanned - count);
  return { kind: count === 1 ? "one" : "many", sub: `${n}${capped ? "+" : ""}` };
}

// src/lib/scopes.ts
var FIELD_SCOPE = {
  width: "WIDTH_HEIGHT",
  height: "WIDTH_HEIGHT",
  itemSpacing: "GAP",
  counterAxisSpacing: "GAP",
  gridRowGap: "GAP",
  gridColumnGap: "GAP",
  paddingLeft: "GAP",
  paddingRight: "GAP",
  paddingTop: "GAP",
  paddingBottom: "GAP",
  topLeftRadius: "CORNER_RADIUS",
  topRightRadius: "CORNER_RADIUS",
  bottomLeftRadius: "CORNER_RADIUS",
  bottomRightRadius: "CORNER_RADIUS",
  strokeWeight: "STROKE_FLOAT",
  strokeTopWeight: "STROKE_FLOAT",
  strokeRightWeight: "STROKE_FLOAT",
  strokeBottomWeight: "STROKE_FLOAT",
  strokeLeftWeight: "STROKE_FLOAT",
  fontSize: "FONT_SIZE",
  lineHeight: "LINE_HEIGHT",
  letterSpacing: "LETTER_SPACING",
  opacity: "OPACITY"
};
var FILL_SCOPES = ["ALL_FILLS", "FRAME_FILL", "SHAPE_FILL", "TEXT_FILL"];
var STROKE_SCOPES = ["STROKE_COLOR"];
var FRAME_LIKE = /* @__PURE__ */ new Set(["FRAME", "COMPONENT", "COMPONENT_SET", "INSTANCE", "SECTION"]);
var TEXT_FILLS = ["ALL_FILLS", "TEXT_FILL"];
var FRAME_FILLS = ["ALL_FILLS", "FRAME_FILL"];
var SHAPE_FILLS = ["ALL_FILLS", "SHAPE_FILL"];
function fillScopesFor(nodeType) {
  if (nodeType === "TEXT") return TEXT_FILLS;
  if (FRAME_LIKE.has(nodeType)) return FRAME_FILLS;
  return SHAPE_FILLS;
}
var EFFECT_SCOPES = ["EFFECT_COLOR"];
function fieldScopes(field) {
  if (field === "fills") return FILL_SCOPES;
  if (field === "strokes") return STROKE_SCOPES;
  if (field === "effects") return EFFECT_SCOPES;
  if (field === "fontFamily") return ["FONT_FAMILY"];
  const s = FIELD_SCOPE[field];
  return s ? [s] : null;
}
function fieldResolvedType(field) {
  if (field === "fills" || field === "strokes" || field === "effects") return "COLOR";
  if (field === "fontFamily") return "STRING";
  return FIELD_SCOPE[field] ? "FLOAT" : null;
}
function scopeFitsField(field, scopes) {
  const need = fieldScopes(field);
  if (!need) return true;
  return scopes.includes("ALL_SCOPES") || need.some((s) => scopes.includes(s));
}
var SCOPE_ORDER = {
  COLOR: ["ALL_FILLS", "FRAME_FILL", "SHAPE_FILL", "TEXT_FILL", "STROKE_COLOR", "EFFECT_COLOR"],
  FLOAT: ["CORNER_RADIUS", "WIDTH_HEIGHT", "GAP", "STROKE_FLOAT", "OPACITY", "COLOR_OPACITY", "EFFECT_FLOAT", "TEXT_CONTENT", "FONT_WEIGHT", "FONT_SIZE", "LINE_HEIGHT", "LETTER_SPACING", "PARAGRAPH_SPACING", "PARAGRAPH_INDENT"],
  STRING: ["TEXT_CONTENT", "FONT_FAMILY", "FONT_STYLE"],
  BOOLEAN: []
};
var SCOPE_TEXT_GROUP = /* @__PURE__ */ new Set(["TEXT_CONTENT", "FONT_WEIGHT", "FONT_SIZE", "LINE_HEIGHT", "LETTER_SPACING", "PARAGRAPH_SPACING", "PARAGRAPH_INDENT"]);
var FILL_PARTS = ["FRAME_FILL", "SHAPE_FILL", "TEXT_FILL"];
function normScopes(picked, type) {
  const set = new Set(scopesForType([...new Set(picked)], type));
  if (set.has("ALL_SCOPES")) return ["ALL_SCOPES"];
  if (type === "COLOR" && (set.has("ALL_FILLS") || FILL_PARTS.every((s) => set.has(s)))) {
    for (const s of FILL_PARTS) set.delete(s);
    set.add("ALL_FILLS");
  }
  return SCOPE_ORDER[type].filter((s) => set.has(s));
}
function sameScopes(a, b) {
  const sa = new Set(a);
  const sb = new Set(b);
  return sa.size === sb.size && [...sa].every((x) => sb.has(x));
}

// src/lib/tiers.ts
var TIER_ROLES = ["global", "semantic", "component"];
var TIER_NUM = { global: 1, semantic: 2, component: 3 };
var CANONICAL_NAME = { global: "Global", semantic: "Semantic" };
function hasComponentWord(name) {
  return /\bcomponents?\b/i.test(name);
}
function judgeUserTier(name, collectionId, samples) {
  let counted = 0;
  let alias = 0;
  for (const s of samples) {
    if (s.alias && s.targetCollection === collectionId) continue;
    counted++;
    if (s.alias) alias++;
  }
  if (counted === 0) return { tier: 0, why: { kind: "empty", alias, counted } };
  if (hasComponentWord(name)) return { tier: 3, why: { kind: "name", alias, counted } };
  const tier = 5 * alias >= 4 * counted ? 2 : 5 * alias <= counted ? 1 : 0;
  return { tier, why: { kind: "ratio", alias, counted } };
}
function pickOwned(cols, marker) {
  var _a;
  const out = { global: void 0, semantic: void 0 };
  for (const role of ["global", "semantic"]) {
    out[role] = (_a = cols.find((c) => marker(c) === role)) != null ? _a : cols.find((c) => !marker(c) && c.name === CANONICAL_NAME[role]);
  }
  return out;
}

// src/lib/bindDisplay.ts
var PADDING = ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"];
var RADIUS = ["topLeftRadius", "topRightRadius", "bottomRightRadius", "bottomLeftRadius"];
var STROKE_SIDES = ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"];
function familyOf(field) {
  if (PADDING.includes(field)) return "padding";
  if (RADIUS.includes(field)) return "radius";
  if (STROKE_SIDES.includes(field)) return "strokeSides";
  return null;
}
function familyLabel(fam, fields) {
  const has = (f) => fields.includes(f);
  if (fam === "padding") {
    if (fields.length === 4) return "padding";
    if (fields.length === 2 && has("paddingLeft") && has("paddingRight")) return "paddingX";
    if (fields.length === 2 && has("paddingTop") && has("paddingBottom")) return "paddingY";
    if (fields.length === 1) return fields[0];
    return "paddingSome";
  }
  if (fam === "radius") return fields.length === 4 ? "radius" : fields.length === 1 ? fields[0] : "radiusSome";
  return fields.length === 4 ? "strokeWeight" : fields.length === 1 ? fields[0] : "strokeSome";
}
function groupBindLines(items) {
  var _a;
  const lines = [];
  const byKey = /* @__PURE__ */ new Map();
  for (const it of items) {
    const fam = familyOf(it.field);
    const key = fam ? `${fam}|${it.variableId}` : `${it.field}|${(_a = it.index) != null ? _a : 0}|${it.variableId}`;
    const hit = byKey.get(key);
    if (hit) {
      hit.fields.push(it.field);
      hit.items.push(it);
      continue;
    }
    const line = { label: "", fields: [it.field], items: [it], variableId: it.variableId, variableName: it.variableName, currentValue: it.currentValue };
    byKey.set(key, line);
    lines.push(line);
  }
  for (const l of lines) {
    const fam = familyOf(l.fields[0]);
    l.label = fam ? familyLabel(fam, l.fields) : l.fields[0];
  }
  return lines;
}
function isHexColor(v) {
  return /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v.trim());
}

// src/lib/usageRoles.ts
var PILL_RADIUS = 9999;
function isPillRadius(v, width, height) {
  const short = Math.min(width, height);
  return v > 0 && Number.isFinite(short) && v >= short / 2;
}
function pillCorners(values, width, height, keep) {
  return values.map((v) => isPillRadius(v, width, height) && !(keep == null ? void 0 : keep.has(String(Math.round(v * 100) / 100))) ? PILL_RADIUS : v);
}
function colorSlotKey(hex, bg, alpha) {
  const k = colorKey(hex, alpha);
  return bg ? `${k}|${bg}` : k;
}
var INVERSE_USES = /* @__PURE__ */ new Set(["text", "icon", "border"]);
var STATUS_WORDS = ["success", "warning", "danger", "info"];
var STATUS_OF_HUE = { red: "danger", orange: "warning", yellow: "warning", green: "success", teal: "success", blue: "info" };
var STATUS_MIN_C = 8e-3;
function statusOf(hex, brandHue) {
  var _a;
  const o = hexToOklch(hex.split("@")[0]);
  if (o.c < STATUS_MIN_C) return null;
  const h = hueName(o.h);
  if (brandHue && h === brandHue) return null;
  return (_a = STATUS_OF_HUE[h]) != null ? _a : null;
}
var statusUse = (use) => use !== "shadow";
function brandPickOf(counts) {
  let best;
  for (const [raw, count] of counts) {
    const hex = raw.split("@")[0].toLowerCase();
    if (!(count > 0) || hexToOklch(hex).c < LOW_CHROMA) continue;
    if (!best || count > best.count || count === best.count && hex < best.hex) best = { hex, count };
  }
  return best == null ? void 0 : best.hex;
}
function brandHueOf(fileBrandHex, pickHex) {
  for (const raw of [fileBrandHex, pickHex]) {
    if (!raw) continue;
    const o = hexToOklch(raw.split("@")[0]);
    if (o.c >= LOW_CHROMA) return hueName(o.h);
  }
  return void 0;
}
var byCountThenHex = (a, b) => b.count - a.count || (a.hex < b.hex ? -1 : a.hex > b.hex ? 1 : 0);
function colorRoleRef(colors, existingDefaultHex, use, brandHue) {
  var _a, _b;
  if (existingDefaultHex) return existingDefaultHex.split("@")[0].toLowerCase();
  const totals = /* @__PURE__ */ new Map();
  const opaque = /* @__PURE__ */ new Set();
  for (const c of colors) {
    const hex = c.hex.toLowerCase();
    if (statusUse(use) && statusOf(hex, brandHue)) continue;
    totals.set(hex, ((_a = totals.get(hex)) != null ? _a : 0) + c.count);
    if (c.alpha == null || c.alpha >= 1) opaque.add(hex);
  }
  const all = [...totals].map(([hex, count]) => ({ hex, count }));
  if (use === "background" || use === "text" || use === "icon") {
    const neutral = all.filter((x) => opaque.has(x.hex) && hexToOklch(x.hex).c < LOW_CHROMA);
    if (neutral.length) {
      const sign = use === "background" ? -1 : 1;
      return neutral.sort((a, b) => sign * (lOf(a.hex) - lOf(b.hex)) || byCountThenHex(a, b))[0].hex;
    }
  }
  return (_b = all.sort(byCountThenHex)[0]) == null ? void 0 : _b.hex;
}
function colorRoleBases(colors, existingDefaultHex, use, brandHue) {
  const out = /* @__PURE__ */ new Map();
  const refHex = colorRoleRef(colors, existingDefaultHex, use, brandHue);
  const ref = refHex ? hexToOklch(refHex) : void 0;
  const refDark = !!ref && ref.l < 0.35;
  const refExtreme = !!ref && (refDark || ref.l >= 0.85);
  const sameSide = ref && ref.l < 0.5 ? "dark" : "light";
  const inverseUse = use == null || INVERSE_USES.has(use);
  for (const c of colors) {
    const hex = c.hex.toLowerCase();
    const key = colorSlotKey(hex, c.bg, c.alpha);
    if (hex === refHex) {
      out.set(key, "default");
      continue;
    }
    const o = hexToOklch(hex);
    const opposite = refDark ? o.l >= 0.85 : o.l < 0.35;
    if (ref && inverseUse && refExtreme && opposite && c.bg && (c.bg === "chroma" || c.bg === sameSide)) {
      out.set(key, "inverse");
      continue;
    }
    const st = statusUse(use) ? statusOf(hex, brandHue) : null;
    if (st) {
      out.set(key, st);
      continue;
    }
    if (!ref) continue;
    if (o.c >= LOW_CHROMA) {
      out.set(key, "brand");
      continue;
    }
    out.set(key, o.l > ref.l ? "subtle" : "strong");
  }
  return out;
}
function nameKindOf(base, value) {
  if (base.startsWith("color/")) {
    const last = base.slice(base.lastIndexOf("/") + 1);
    if (last === "brand") return "chroma";
    if (last === "subtle" || last === "strong") return "ladder";
    if (last === "inverse") return "inverse";
    if (STATUS_WORDS.includes(last)) return "status";
    return "default";
  }
  if (base === "radius/full") return "plain";
  if (value === "" || Number.isNaN(Number(value))) return "plain";
  return base.startsWith("line-height/") || base.startsWith("letter-spacing/") ? "leading" : "number";
}
var SIZE_SMALL = ["sm", "xs", "2xs"];
var SIZE_LARGE = ["lg", "xl", "2xl"];
var TIGHT = ["tight", "tighter", "tightest"];
var LOOSE = ["loose", "looser", "loosest"];
var isDefaultTail = (base) => base.endsWith("/default");
var tailName = (base, word) => isDefaultTail(base) ? `${base.slice(0, base.lastIndexOf("/"))}/${word}` : `${base}-${word}`;
var LIGHTER = ["subtle", "subtler", "subtlest"];
var DARKER = ["strong", "stronger", "strongest"];
var LADDER_WORDS = [...LIGHTER, ...DARKER];
var FAMILIES = ["red", "orange", "yellow", "green", "teal", "blue", "indigo", "purple", "pink"];
var esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function familyRe(base, kind) {
  const lad = LADDER_WORDS.join("|");
  const tail = `(?:-(?:${lad})|-a\\d+)?(?:-\\d+)?$`;
  switch (kind) {
    case "number":
    case "leading": {
      const words = (kind === "leading" ? [...TIGHT, ...LOOSE] : [...SIZE_SMALL, ...SIZE_LARGE]).join("|");
      if (isDefaultTail(base)) return new RegExp(`^${esc(base.slice(0, base.lastIndexOf("/")))}/(?:default|${words})(?:-\\d+)?$`);
      return new RegExp(`^${esc(base)}(?:-(?:${words}))?(?:-\\d+)?$`);
    }
    case "plain":
      return new RegExp(`^${esc(base)}(?:-\\d+)?$`);
    case "default":
      return new RegExp(`^${esc(base)}${tail}`);
    case "inverse":
    case "status":
      return new RegExp(`^${esc(base)}(?:-(?:${lad}))?${tail}`);
    case "chroma":
      return new RegExp(`^${esc(base)}(?:-(?:${FAMILIES.join("|")})(?:-(?:${lad}))?|-(?:${lad}))?${tail}`);
    case "ladder": {
      const i = base.lastIndexOf("/");
      const words = base.slice(i + 1) === "strong" ? DARKER : LIGHTER;
      return new RegExp(`^${esc(base.slice(0, i))}/(?:${words.join("|")})${tail}`);
    }
  }
}
function legacyStatusGroup(name, use) {
  const p = `color/${use}`;
  if (familyRe(`${p}/subtle`, "ladder").test(name)) return 0;
  if (familyRe(`${p}/strong`, "ladder").test(name)) return 1;
  if (familyRe(`${p}/brand`, "chroma").test(name)) return 2;
  return -1;
}
function byLegacyOrder(use) {
  const p = `color/${use}`;
  const baseOf = (g) => g === 0 ? `${p}/subtle` : g === 1 ? `${p}/strong` : `${p}/brand`;
  return (a, b) => {
    const ga = legacyStatusGroup(a, use);
    const gb = legacyStatusGroup(b, use);
    const ka = ga < 0 ? 9 : ga;
    const kb = gb < 0 ? 9 : gb;
    if (ka !== kb) return ka - kb;
    return ga < 0 ? cmpStr2(a, b) : byFamilyOrder(baseOf(ga))(a, b);
  };
}
function statusBaseUse(base) {
  const m = /^color\/([^/]+)\/([^/]+)$/.exec(base);
  return m && STATUS_WORDS.includes(m[2]) ? m[1] : void 0;
}
function familyRank(name, base) {
  if (name === base) return [0, 0, ""];
  const m = /-(\d+)$/.exec(name);
  return m ? [2, Number(m[1]), name] : [1, 0, name];
}
function byFamilyOrder(base) {
  return (a, b) => {
    const x = familyRank(a, base);
    const y = familyRank(b, base);
    return x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0);
  };
}
var hexOfKey = (v) => v.split("@")[0].toLowerCase();
var alphaOfKey = (v) => v.includes("@") ? Number(v.split("@")[1]) : void 0;
var lOf = (hex) => hexToOklch(hex).l;
var famOf = (hex) => classifyColor(hex).family;
var cmpStr2 = (a, b) => a < b ? -1 : a > b ? 1 : 0;
function assignNames(requests, existing, opts = {}) {
  var _a, _b, _c;
  const out = /* @__PURE__ */ new Map();
  const groups = /* @__PURE__ */ new Map();
  for (const r of requests) {
    let g = groups.get(r.base);
    if (!g) groups.set(r.base, g = { kind: (_a = r.kind) != null ? _a : nameKindOf(r.base, r.value), refHex: r.refHex, values: /* @__PURE__ */ new Map() });
    if (r.refHex && !g.refHex) g.refHex = r.refHex;
    g.values.set(r.value, ((_b = g.values.get(r.value)) != null ? _b : 0) + r.count);
  }
  const taken = new Map([...existing].map(([n, v]) => [n, typeof v === "string" ? v ? [v] : [] : v]));
  const canReuse = (_c = opts.canReuse) != null ? _c : () => true;
  for (const [base, g] of groups) {
    const fam = familyRe(base, g.kind);
    const left = [];
    for (const value of g.values.keys()) {
      if (opts.reuse !== false) {
        const names = [...taken].filter(([n, v]) => fam.test(n) && v.includes(value) && canReuse(n, value, base)).map(([n]) => n).sort(byFamilyOrder(base));
        if (names.length) {
          out.set(`${base}\0${value}`, names[0]);
          continue;
        }
      }
      left.push(value);
    }
    if (!left.length) continue;
    const assign = (value, name) => {
      out.set(`${base}\0${value}`, name);
      const arr = taken.get(name);
      taken.set(name, arr ? [...arr, value] : [value]);
    };
    const fallback = (name) => {
      for (let i = 2; ; i++) if (!taken.has(`${name}-${i}`)) return `${name}-${i}`;
    };
    if (g.kind === "number" || g.kind === "leading") assignNumbers(base, g.kind, g.values, left, taken, assign, fallback);
    else if (g.kind === "plain") {
      for (const value of sortByCount(left, g.values)) assign(value, taken.has(base) ? fallback(base) : base);
    } else assignColors(base, g.kind, g.refHex, g.values, left, taken, assign, fallback);
  }
  return out;
}
function sortByCount(values, counts) {
  return [...values].sort((a, b) => {
    var _a, _b;
    return ((_a = counts.get(b)) != null ? _a : 0) - ((_b = counts.get(a)) != null ? _b : 0) || cmpValue(a, b);
  });
}
function holderValue(taken, name) {
  const v = taken.get(name);
  return v && v.length ? v[0] : void 0;
}
function assignNumbers(base, kind, counts, left, taken, assign, fallback) {
  let rest = sortByCount(left, counts);
  let ref;
  const held = holderValue(taken, base);
  if (held != null && !Number.isNaN(Number(held))) ref = Number(held);
  else {
    const first = rest[0];
    rest = rest.slice(1);
    ref = Number(first);
    assign(first, taken.has(base) ? fallback(base) : base);
  }
  const side = (vals, words) => {
    const sorted = [...vals].sort((a, b) => Math.abs(Number(a) - ref) - Math.abs(Number(b) - ref) || Number(a) - Number(b));
    for (const v of sorted) {
      const free = words.map((w) => tailName(base, w)).find((n) => !taken.has(n));
      assign(v, free != null ? free : fallback(tailName(base, words[words.length - 1])));
    }
  };
  const same = rest.filter((v) => Math.abs(Number(v) - ref) < 5e-3);
  for (const v of same) assign(v, fallback(base));
  const lead = kind === "leading";
  side(rest.filter((v) => Number(v) < ref - 49e-4), lead ? TIGHT : SIZE_SMALL);
  side(rest.filter((v) => Number(v) > ref + 49e-4), lead ? LOOSE : SIZE_LARGE);
}
function assignColors(base, kind, refHex, counts, left, taken, assign, fallback) {
  var _a, _b, _c, _d, _e;
  const slotOf = /* @__PURE__ */ new Map();
  const slotAssigned = /* @__PURE__ */ new Set();
  const slotOwner = /* @__PURE__ */ new Map();
  const slotFree = (name, hex) => {
    const own = slotOwner.get(name);
    if (own) return own === hex;
    const v = taken.get(name);
    if (!v) return true;
    return v.length > 0 && v.every((x) => hexOfKey(x) === hex);
  };
  const setSlot = (hex, name) => {
    slotOf.set(hex, name);
    slotOwner.set(name, hex);
  };
  const hexCount = /* @__PURE__ */ new Map();
  for (const v of left) hexCount.set(hexOfKey(v), ((_a = hexCount.get(hexOfKey(v))) != null ? _a : 0) + ((_b = counts.get(v)) != null ? _b : 0));
  const hexes = [...hexCount.keys()].sort((a, b) => {
    var _a2, _b2;
    return ((_a2 = hexCount.get(b)) != null ? _a2 : 0) - ((_b2 = hexCount.get(a)) != null ? _b2 : 0) || cmpStr2(a, b);
  });
  const fellBack = /* @__PURE__ */ new Set();
  const pick = (hex, cands) => {
    const free = cands.find((n) => slotFree(n, hex));
    if (!free) fellBack.add(hex);
    setSlot(hex, free != null ? free : cands[cands.length - 1]);
  };
  const ladderSide = (list, refL, prefix) => {
    const lighter = list.filter((h) => lOf(h) > refL).sort((a, b) => Math.abs(lOf(a) - refL) - Math.abs(lOf(b) - refL) || cmpStr2(a, b));
    const darker = list.filter((h) => lOf(h) <= refL).sort((a, b) => Math.abs(lOf(a) - refL) - Math.abs(lOf(b) - refL) || cmpStr2(a, b));
    for (const h of lighter) pick(h, LIGHTER.map((w) => `${prefix}-${w}`));
    for (const h of darker) pick(h, DARKER.map((w) => `${prefix}-${w}`));
  };
  if (kind === "ladder") {
    const i = base.lastIndexOf("/");
    const words = base.slice(i + 1) === "strong" ? DARKER : LIGHTER;
    const refL = refHex ? lOf(refHex) : 0;
    const sorted = [...hexes].sort((a, b) => Math.abs(lOf(a) - refL) - Math.abs(lOf(b) - refL) || cmpStr2(a, b));
    for (const h of sorted) pick(h, words.map((w) => `${base.slice(0, i)}/${w}`));
  } else if (kind === "default") {
    for (const h of hexes) pick(h, [base]);
  } else {
    const held = holderValue(taken, base);
    let rest = hexes;
    let refH;
    if (held) refH = hexOfKey(held);
    else {
      refH = hexes[0];
      rest = hexes.slice(1);
      pick(refH, [base]);
    }
    if (kind === "inverse" || kind === "status") ladderSide(rest.filter((h) => h !== refH), lOf(refH), base);
    else {
      const refFam = famOf(refH);
      ladderSide(rest.filter((h) => h !== refH && famOf(h) === refFam), lOf(refH), base);
      const byFam = /* @__PURE__ */ new Map();
      for (const h of rest) {
        if (h === refH || famOf(h) === refFam) continue;
        const f = famOf(h);
        byFam.set(f, [...(_c = byFam.get(f)) != null ? _c : [], h]);
      }
      for (const [f, list] of byFam) {
        const famName = `${base}-${f}`;
        const famHeld = holderValue(taken, famName);
        let famRef;
        let others = list;
        if (famHeld) famRef = hexOfKey(famHeld);
        else {
          famRef = list[0];
          others = list.slice(1);
          pick(famRef, [famName]);
        }
        ladderSide(others.filter((h) => h !== famRef), lOf(famRef), famName);
      }
    }
    if (held && rest.includes(refH) && !slotOf.has(refH)) setSlot(refH, base);
  }
  const alphaOf = (v) => {
    var _a2;
    return (_a2 = alphaOfKey(v)) != null ? _a2 : 1;
  };
  const byHex = /* @__PURE__ */ new Map();
  for (const v of left) byHex.set(hexOfKey(v), [...(_d = byHex.get(hexOfKey(v))) != null ? _d : [], v]);
  const nameFree = (n, hex) => !taken.has(n) && (!slotOwner.has(n) || slotOwner.get(n) === hex);
  for (const [hex, vals] of byHex) {
    const slot = (_e = slotOf.get(hex)) != null ? _e : base;
    const fb = fellBack.has(hex);
    const order = [...vals].sort((a, b) => {
      var _a2, _b2;
      return ((_a2 = counts.get(b)) != null ? _a2 : 0) - ((_b2 = counts.get(a)) != null ? _b2 : 0) || alphaOf(b) - alphaOf(a) || cmpValue(a, b);
    });
    const fileVals = !fb ? taken.get(slot) : void 0;
    const held = fileVals && fileVals.length && fileVals.every((x) => hexOfKey(x) === hex) && !slotAssigned.has(slot) ? fileVals[0] : void 0;
    let refA;
    let rest = order;
    if (held != null) refA = alphaOf(held);
    else {
      const first = order[0];
      rest = order.slice(1);
      refA = alphaOf(first);
      assign(first, fb || taken.has(slot) ? fallback(slot) : slot);
      slotAssigned.add(slot);
    }
    const side = (list, words) => {
      const sorted = [...list].sort((a, b) => Math.abs(alphaOf(a) - refA) - Math.abs(alphaOf(b) - refA) || alphaOf(a) - alphaOf(b));
      sorted.forEach((v, i) => {
        const cands = words.map((w) => `${slot}-${w}`);
        if (fb) {
          assign(v, fallback(cands[Math.min(i, cands.length - 1)]));
          return;
        }
        const free = cands.find((n) => nameFree(n, hex));
        assign(v, free != null ? free : fallback(cands[cands.length - 1]));
      });
    };
    for (const v of rest.filter((x) => Math.abs(alphaOf(x) - refA) < 5e-3)) assign(v, fallback(slot));
    side(rest.filter((x) => alphaOf(x) < refA - 49e-4), LIGHTER);
    side(rest.filter((x) => alphaOf(x) > refA + 49e-4), DARKER);
  }
}
function cmpValue(a, b) {
  const na = Number(a);
  const nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  return a < b ? -1 : a > b ? 1 : 0;
}
var OLD_LADDER = /^(spacing|radius|size|stroke-width)\/(none|3xs|2xs|xs|sm|md|lg|xl|2xl|3xl|4xl|full|thin|thick)(-\d+)?$/;
var OLD_COLOR = /* @__PURE__ */ new Set(["color/background/default", "color/text/default", "color/border/default", "color/background/brand"]);
function isOldLadderName(name) {
  return OLD_LADDER.test(name);
}
function isOldColorName(name) {
  return OLD_COLOR.has(name);
}
function autoNameKept(name, autoName) {
  return !autoName || autoName === name;
}

// src/lib/sameValue.ts
var round2 = (n) => Math.round(n * 100) / 100;
function sameNumber(a, b) {
  return round2(a) === round2(b);
}
function valueKeyOf(kind, value, alpha) {
  if (kind === "color") {
    const s = String(value);
    return s.includes("@") ? s.toLowerCase() : colorKey(s, alpha);
  }
  if (kind === "num") return String(round2(Number(value)));
  return String(value);
}
function scopeFitsPlace(scopes, allowed) {
  return scopes.includes("ALL_SCOPES") || allowed.some((s) => scopes.includes(s));
}
var isRole = (v) => v.hops > 0 && (v.autoRole || isOldColorName(v.name));
var droppedAlias = (v) => v.hops > 0 && (v.mirror || !v.autoRole && isOldLadderName(v.name));
var cmpName = (a, b) => a < b ? -1 : a > b ? 1 : 0;
var cmpSameName = (a, b) => Number(b.user) - Number(a.user) || a.colIdx - b.colIdx;
function candidateOrder(a, b) {
  return Number(b.hops > 0) - Number(a.hops > 0) || a.hops - b.hops || cmpName(a.name, b.name) || cmpSameName(a, b);
}
function candidatePool(place, vars) {
  const aliases = [];
  const raws = [];
  const roles = [];
  for (const v of vars) {
    if (v.key == null || v.key !== place.key || v.type !== place.type) continue;
    if (!scopeFitsPlace(v.scopes, place.allowed)) continue;
    if (v.hops === 0) raws.push(v);
    else if (droppedAlias(v)) continue;
    else if (isRole(v)) roles.push(v);
    else if (!place.textGroup || v.name.startsWith(`${place.textGroup}/`)) aliases.push(v);
  }
  return { aliases, raws, roles };
}
function pickCandidate(place, vars) {
  var _a;
  const pool = candidatePool(place, vars);
  let role;
  if (pool.roles.length) {
    if (place.textGroup) {
      role = pool.roles.filter((v) => v.name.startsWith(`${place.textGroup}/`)).sort((a, b) => cmpName(a.name, b.name) || cmpSameName(a, b))[0];
    } else if (place.roleOk) {
      const ok = place.roleOk;
      role = pool.roles.filter((v) => ok(v.name)).sort((a, b) => cmpName(a.name, b.name) || cmpSameName(a, b))[0];
    } else if (place.usage) {
      const re = familyRe(place.usage, nameKindOf(place.usage, place.key));
      const ord = byFamilyOrder(place.usage);
      role = pool.roles.filter((v) => re.test(v.name)).sort((a, b) => ord(a.name, b.name) || cmpSameName(a, b))[0];
    }
    const lu = (_a = place.legacyUse) != null ? _a : place.usage ? statusBaseUse(place.usage) : void 0;
    if (!role && lu) {
      const ord = byLegacyOrder(lu);
      role = pool.roles.filter((v) => v.legacyOk && legacyStatusGroup(v.name, lu) >= 0).sort((a, b) => ord(a.name, b.name) || cmpSameName(a, b))[0];
    }
  }
  const all = [...pool.aliases, ...pool.raws, ...role ? [role] : []].sort(candidateOrder);
  if (all.length) return { variable: all[0], alias: all[0].hops > 0 };
  if (place.type !== "COLOR" && !(place.type === "FLOAT" && place.tokenName && !place.textGroup)) return null;
  const ex = vars.filter((v) => v.collection === "pluginGlobal" && v.hops === 0 && v.key === place.key && v.type === place.type && (place.type === "COLOR" || v.name === place.tokenName)).sort((a, b) => cmpName(a.name, b.name) || cmpSameName(a, b))[0];
  return ex ? { variable: ex, alias: false, scopeAdd: place.allowed[0] } : null;
}
function splitPlaces(places, vars) {
  var _a, _b, _c, _d;
  const link = [];
  const made = [];
  const none = [];
  const byValue = /* @__PURE__ */ new Map();
  const memo = /* @__PURE__ */ new Map();
  for (const p of places) {
    const mk = p.roleOk ? "" : `${p.type}\0${p.key}\0${p.allowed.join("|")}\0${(_a = p.usage) != null ? _a : ""}\0${(_b = p.tokenName) != null ? _b : ""}\0${(_c = p.textGroup) != null ? _c : ""}`;
    let pick = mk ? memo.get(mk) : void 0;
    if (pick === void 0) {
      pick = pickCandidate(p, vars);
      if (mk) memo.set(mk, pick);
    }
    if (pick) {
      link.push({ place: p, pick });
      continue;
    }
    if (!p.make) {
      none.push(p);
      continue;
    }
    made.push(p);
    const k = `${p.make.kind}\0${p.key}`;
    let mv = byValue.get(k);
    if (!mv) {
      mv = __spreadProps(__spreadValues({ kind: p.make.kind, value: p.make.value }, p.make.alpha != null && p.make.alpha < 1 ? { alpha: p.make.alpha } : {}), { by: {} });
      byValue.set(k, mv);
    }
    const g = p.allowed.join("|");
    mv.by[g] = ((_d = mv.by[g]) != null ? _d : 0) + 1;
  }
  return { link, make: [...byValue.values()], made, none };
}
function tokenReuse(groups, vars) {
  if (!groups.length) return null;
  const out = [];
  for (const g of groups) {
    const p = pickCandidate(g, vars);
    if (!p) return null;
    out.push(p);
  }
  return out;
}
function userRadiusKeys(vars) {
  const out = /* @__PURE__ */ new Set();
  for (const v of vars) {
    if (v.collection === "pluginGlobal" || v.autoRole || v.type !== "FLOAT" || v.key == null) continue;
    if (v.scopes.includes("ALL_SCOPES") || !v.scopes.includes("CORNER_RADIUS")) continue;
    if (droppedAlias(v)) continue;
    out.add(v.key);
  }
  return out;
}
function tokenable(kind, value) {
  if (kind === "color" || kind === "opacity") return true;
  const v = round2(Number(value));
  return v > 0 && Number.isInteger(v);
}
function aliasCovers(vars, q) {
  let re;
  return vars.some((v) => {
    if (v.hops === 0 || v.key !== q.key || v.type !== q.type || droppedAlias(v)) return false;
    if (!v.scopes.includes("ALL_SCOPES") && !q.need.every((s) => v.scopes.includes(s))) return false;
    if (!isRole(v)) return true;
    re != null ? re : re = familyRe(q.base, nameKindOf(q.base, q.key));
    return re.test(v.name);
  });
}

// src/lib/selCards.ts
var SEL_KINDS = ["gap", "radius", "size", "stroke", "opacity", "color", "text"];
var PADDING2 = /* @__PURE__ */ new Set(["paddingLeft", "paddingRight", "paddingTop", "paddingBottom"]);
var RADIUS2 = /* @__PURE__ */ new Set(["cornerRadius", "topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"]);
var STROKE = /* @__PURE__ */ new Set(["strokeWeight", "strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"]);
var TEXT = /* @__PURE__ */ new Set(["fontSize", "lineHeight", "letterSpacing", "fontFamily"]);
var COLOR = /* @__PURE__ */ new Set(["fills", "strokes", "effects"]);
function fieldKind(field) {
  if (!field) return "other";
  if (field === "itemSpacing" || field === "counterAxisSpacing" || PADDING2.has(field) || field.startsWith("grid")) return "gap";
  if (RADIUS2.has(field)) return "radius";
  if (field === "width" || field === "height") return "size";
  if (STROKE.has(field)) return "stroke";
  if (field === "opacity") return "opacity";
  if (COLOR.has(field)) return "color";
  if (TEXT.has(field)) return "text";
  return "other";
}
var NO_VAR_REASONS = ["no-match"];
var FIX_SKIP_REASONS = ["fraction", "size-fraction", "deleted-var"];
function skipRowCounts(reasons, skips, tsNodes, tsOnly = false) {
  var _a;
  if (tsOnly) return { fix: [] };
  const fix = [];
  for (const key of FIX_SKIP_REASONS) {
    const all = skips.filter((x) => x.reason === key);
    const items = all.filter((x) => !(tsNodes.has(x.nodeId) && fieldKind(x.field) === "text"));
    const n = Math.max(0, ((_a = reasons[key]) != null ? _a : 0) - (all.length - items.length));
    if (n > 0) fix.push({ key, n, items });
  }
  return { fix };
}
var sumKinds = (r) => Object.values(r != null ? r : {}).reduce((a, b) => a + (b != null ? b : 0), 0);
function cardCounts(candidateFields, counts, make = [], libs = []) {
  var _a;
  const byKind = /* @__PURE__ */ new Map();
  for (const f of candidateFields) byKind.set(fieldKind(f), ((_a = byKind.get(fieldKind(f))) != null ? _a : 0) + 1);
  let s = 0;
  for (const r of FIX_SKIP_REASONS) s += sumKinds(counts == null ? void 0 : counts[r]);
  let n = 0;
  let q = 0;
  for (const mv of make) {
    if (mv.kind === "text") continue;
    const lib = libs.length ? new Set(libSameGroups(makeToken(mv), libs)) : null;
    let left = 0;
    for (const [g, places] of Object.entries(mv.by)) if (places > 0 && !(lib == null ? void 0 : lib.has(g))) left += places;
    if (left > 0) {
      n++;
      q += left;
    }
  }
  const order = (map) => [...SEL_KINDS, "other"].map((kind) => {
    var _a2;
    return { kind, n: (_a2 = map.get(kind)) != null ? _a2 : 0 };
  }).filter((x) => x.n > 0);
  return { m: candidateFields.length, s, n, q, byKind: order(byKind) };
}
var makeToken = (mv) => __spreadProps(__spreadValues({
  name: "",
  category: mv.kind === "color" ? "color" : mv.kind,
  value: mv.value
}, mv.alpha != null ? { alpha: mv.alpha } : {}), {
  freeBy: mv.by
});
function placeGroupKey(field, nodeType) {
  var _a;
  if (field === "fills") return fillScopesFor(nodeType).join("|");
  if (field === "strokes") return STROKE_SCOPES.join("|");
  if (field === "effects") return EFFECT_SCOPES.join("|");
  if (field === "fontFamily") return "FONT_FAMILY";
  return (_a = FIELD_SCOPE[field]) != null ? _a : "ALL_SCOPES";
}
function linkPlacesForMake(cands, nodeTypeOf, libs = []) {
  var _a, _b;
  let p = 0;
  const libMemo = /* @__PURE__ */ new Map();
  for (const c of cands) {
    const kind = fieldKind(c.field);
    if (kind === "text" || kind === "other") continue;
    const isColor = kind === "color";
    const value = isColor ? c.currentValue : c.pillFrom != null ? 9999 : Number(c.currentValue);
    if (!tokenable(kind, value)) continue;
    if (libs.length && !c.fromId) {
      const g = placeGroupKey(c.field, (_a = nodeTypeOf(c.nodeId)) != null ? _a : "");
      const mk = `${kind}\0${value}\0${(_b = c.currentAlpha) != null ? _b : 1}\0${g}`;
      let same = libMemo.get(mk);
      if (same === void 0) {
        same = libSameGroups(makeToken(__spreadProps(__spreadValues({ kind, value }, c.currentAlpha != null ? { alpha: c.currentAlpha } : {}), { by: { [g]: 1 } })), libs).length > 0;
        libMemo.set(mk, same);
      }
      if (same) continue;
    }
    p++;
  }
  return p;
}
function withoutLibSameCreates(cands, libs) {
  if (!libs.length || !cands.some((c) => c.create)) return cands;
  const memo = /* @__PURE__ */ new Map();
  const out = cands.filter((c) => {
    if (!c.create) return true;
    const { kind, value, alpha, by } = c.create;
    const k = `${kind}\0${value}\0${alpha != null ? alpha : 1}\0${by}`;
    let same = memo.get(k);
    if (same === void 0) {
      same = libSameGroups(makeToken(__spreadProps(__spreadValues({ kind, value }, alpha != null ? { alpha } : {}), { by: { [by]: 1 } })), libs).length > 0;
      memo.set(k, same);
    }
    return !same;
  });
  return out.length === cands.length ? cands : out;
}
var COLOR_CATS = /* @__PURE__ */ new Set(["color", "effectColor"]);
function libValueSame(tk, v) {
  const val = v.value;
  if (!val || val.kind === "alias") return false;
  if (COLOR_CATS.has(tk.category)) {
    if (v.type !== "COLOR" || val.kind !== "color" || typeof val.hex !== "string" || typeof tk.value !== "string") return false;
    return valueKeyOf("color", tk.value, tk.alpha) === valueKeyOf("color", val.hex, val.alpha);
  }
  if (typeof tk.value !== "number" || v.type !== "FLOAT" || val.kind !== "number") return false;
  const x = Number(val.text);
  return Number.isFinite(x) && valueKeyOf("num", x) === valueKeyOf("num", tk.value);
}
function libScopeOk(v, key) {
  if (!v.scopes || !key) return true;
  return v.scopes.includes("ALL_SCOPES") || key.split("|").some((s) => v.scopes.includes(s));
}
var TEXT_GROUP = { fontSize: "FONT_SIZE", lineHeight: "LINE_HEIGHT", letterSpacing: "LETTER_SPACING", fontFamily: "FONT_FAMILY" };
var KIND_GROUPS = {
  color: ["ALL_FILLS|TEXT_FILL", "ALL_FILLS|FRAME_FILL", "ALL_FILLS|SHAPE_FILL", "STROKE_COLOR"],
  effectColor: ["EFFECT_COLOR"],
  gap: ["GAP"],
  radius: ["CORNER_RADIUS"],
  size: ["WIDTH_HEIGHT"],
  strokeWidth: ["STROKE_FLOAT"],
  opacity: ["OPACITY"]
};
function tokenGroups(tk) {
  var _a;
  if (tk.freeBy) return Object.entries(tk.freeBy).filter(([, n]) => n > 0).map(([k]) => k);
  const g = TEXT_GROUP[tk.category];
  return g ? [g] : [...(_a = KIND_GROUPS[tk.category]) != null ? _a : []];
}
function libSameGroups(tk, libs) {
  return tokenGroups(tk).filter((key) => libs.some((v) => libValueSame(tk, v) && libScopeOk(v, key)));
}
function withoutLibGroups(tokens, libs) {
  if (!libs.length) return [...tokens];
  return tokens.map((tk) => {
    var _a;
    const lib = libSameGroups(tk, libs);
    if (!lib.length || !((_a = tk.uses) == null ? void 0 : _a.some((u) => u.by))) return tk;
    const uses = tk.uses.map((u) => {
      var _a2, _b;
      if (!u.by) return u;
      const by = {};
      let cut = 0;
      for (const [k, n] of Object.entries(u.by)) if (lib.includes(k)) cut += n;
      else by[k] = n;
      return __spreadProps(__spreadValues({}, u), { by, free: Math.max(0, ((_a2 = u.free) != null ? _a2 : 0) - cut), keys: ((_b = u.keys) != null ? _b : []).filter((k) => !lib.includes(k)) });
    });
    return __spreadProps(__spreadValues({}, tk), { uses });
  });
}
function onlyItems(tokens, libs) {
  const out = [];
  for (const tk of tokens) {
    const lib = new Set(libSameGroups(tk, libs));
    const groups = tokenGroups(tk).filter((k) => !lib.has(k));
    if (!groups.length) continue;
    out.push(__spreadProps(__spreadValues({ value: tk.value }, tk.alpha != null && tk.alpha < 1 ? { alpha: tk.alpha } : {}), { groups }));
  }
  return out;
}
function libSameSplit(tokens, libs) {
  var _a, _b;
  const left = [];
  const leftPlaces = {};
  let n = 0;
  let L = 0;
  for (const tk of tokens) {
    const groups = (_b = tk.freeBy) != null ? _b : { "": (_a = tk.count) != null ? _a : 0 };
    let rest = 0;
    for (const [key, places] of Object.entries(groups)) {
      if (!(places > 0)) continue;
      if (libs.some((v) => libValueSame(tk, v) && libScopeOk(v, key))) L += places;
      else rest += places;
    }
    if (rest > 0) {
      left.push(tk);
      leftPlaces[tk.name] = rest;
      n += rest;
    }
  }
  return { left, leftPlaces, n, L };
}

// src/lib/bindGroups.ts
function placeKey(c) {
  var _a;
  return `${c.nodeId}|${c.field}|${(_a = c.index) != null ? _a : ""}|${c.variableId}`;
}
function groupByVariable(cands) {
  var _a, _b, _c, _d, _e;
  const byVar = /* @__PURE__ */ new Map();
  for (const c of cands) {
    const arr = byVar.get(c.variableId);
    if (arr) arr.push(c);
    else byVar.set(c.variableId, [c]);
  }
  const groups = [];
  for (const [variableId, list] of byVar) {
    const byNode = /* @__PURE__ */ new Map();
    for (const c of list) {
      const arr = byNode.get(c.nodeId);
      if (arr) arr.push(c);
      else byNode.set(c.nodeId, [c]);
    }
    const lines = [];
    for (const [nodeId, items] of byNode) {
      for (const l of groupBindLines(items)) {
        const its = l.items;
        lines.push({
          nodeId,
          label: l.label,
          fields: l.fields,
          keys: its.map((x) => placeKey(__spreadProps(__spreadValues({}, x), { nodeId }))),
          currentValue: l.currentValue
        });
      }
    }
    const variableValue = (_b = (_a = list.find((c) => c.variableValue != null)) == null ? void 0 : _a.variableValue) != null ? _b : list[0].currentValue;
    const keys = lines.flatMap((l) => l.keys);
    const nr = list.find((c) => c.newRole);
    const variableAlpha = (_c = list.find((c) => c.variableAlpha != null)) == null ? void 0 : _c.variableAlpha;
    const resolvedType = (_d = list.find((c) => c.resolvedType)) == null ? void 0 : _d.resolvedType;
    groups.push(__spreadValues(__spreadProps(__spreadValues(__spreadValues({ variableId, variableName: list[0].variableName, variableValue }, variableAlpha != null ? { variableAlpha } : {}), resolvedType ? { resolvedType } : {}), { count: keys.length, keys, lines }), nr ? { newRoleOf: (_e = nr.newRoleGlobalName) != null ? _e : "" } : {}));
  }
  groups.sort((a, b) => b.count - a.count || a.variableName.localeCompare(b.variableName));
  return groups;
}
function carryChecks(prev, prevChecked, next) {
  var _a, _b;
  const prevKeys = new Set(prev.map(placeKey));
  const varOn = /* @__PURE__ */ new Map();
  for (const c of prev) varOn.set(c.variableId, ((_a = varOn.get(c.variableId)) != null ? _a : false) || prevChecked.has(placeKey(c)));
  const checked = /* @__PURE__ */ new Set();
  const nextKeys = /* @__PURE__ */ new Set();
  let added = 0;
  for (const c of next) {
    const k = placeKey(c);
    nextKeys.add(k);
    if (!prevKeys.has(k)) added++;
    if ((_b = varOn.get(c.variableId)) != null ? _b : true) checked.add(k);
  }
  let removed = 0;
  for (const k of prevKeys) if (!nextKeys.has(k)) removed++;
  return { checked, added, removed };
}
function fieldIcon(field) {
  if (field === "fills") return "\u25A3";
  if (field === "strokes") return "\u25A2";
  if (field === "effects") return "\u25D0";
  if (field === "opacity") return "\u25D1";
  if (field === "strokeWeight" || /^stroke(Top|Right|Bottom|Left)Weight$/.test(field)) return "\u2503";
  if (field === "cornerRadius" || /^(topLeft|topRight|bottomRight|bottomLeft)Radius$/.test(field)) return "\u25F0";
  if (/^padding(Top|Right|Bottom|Left)$/.test(field) || ["itemSpacing", "counterAxisSpacing", "gridRowGap", "gridColumnGap"].includes(field)) return "\u21D4";
  if (/^(width|height|minWidth|maxWidth|minHeight|maxHeight)$/.test(field)) return "\u2194";
  if (["fontSize", "lineHeight", "letterSpacing", "fontFamily", "fontWeight", "fontStyle", "paragraphSpacing", "paragraphIndent"].includes(field)) return "T";
  return "\xB7";
}
var rowKeyOf = (variableId, kind) => `${variableId}|${kind}`;
function groupByVarKind(cands) {
  const byKind = /* @__PURE__ */ new Map();
  for (const c of cands) {
    const k = fieldKind(c.field);
    const arr = byKind.get(k);
    if (arr) arr.push(c);
    else byKind.set(k, [c]);
  }
  const out = [];
  for (const kind of [...SEL_KINDS, "other"]) {
    const list = byKind.get(kind);
    if (!list) continue;
    for (const g of groupByVariable(list)) out.push(__spreadProps(__spreadValues({}, g), { kind, rowKey: rowKeyOf(g.variableId, kind) }));
  }
  return out;
}
function carryRowChecks(prev, prevChecked, next) {
  var _a, _b;
  const prevKeys = new Set(prev.map(placeKey));
  const rowOn = /* @__PURE__ */ new Map();
  for (const c of prev) {
    const rk = rowKeyOf(c.variableId, fieldKind(c.field));
    rowOn.set(rk, ((_a = rowOn.get(rk)) != null ? _a : false) || prevChecked.has(placeKey(c)));
  }
  const checked = /* @__PURE__ */ new Set();
  const nextKeys = /* @__PURE__ */ new Set();
  let added = 0;
  for (const c of next) {
    const k = placeKey(c);
    nextKeys.add(k);
    if (!prevKeys.has(k)) added++;
    if ((_b = rowOn.get(rowKeyOf(c.variableId, fieldKind(c.field)))) != null ? _b : true) checked.add(k);
  }
  let removed = 0;
  for (const k of prevKeys) if (!nextKeys.has(k)) removed++;
  return { checked, added, removed };
}

// src/lib/varKind.ts
var VAR_KIND_ORDER = ["gap", "radius", "size", "stroke", "opacity", "color", "text", "other"];
var FIRST_FLOAT = {
  spacing: "gap",
  radius: "radius",
  size: "size",
  "stroke-width": "stroke",
  opacity: "opacity",
  "font-size": "text",
  "line-height": "text",
  "letter-spacing": "text"
};
var DIRS = ["top", "right", "bottom", "left"];
var CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];
function lastFloatKind(seg) {
  if (["gap", "row-gap", "column-gap", "spacing", "padding", "padding-x", "padding-y"].includes(seg)) return "gap";
  if (DIRS.some((d) => seg === `padding-${d}`)) return "gap";
  if (seg === "radius" || CORNERS.some((c) => seg === `radius-${c}`)) return "radius";
  if (["size", "width", "height"].includes(seg)) return "size";
  if (seg === "stroke-width" || DIRS.some((d) => seg === `stroke-width-${d}`)) return "stroke";
  if (seg === "opacity") return "opacity";
  if (["font-size", "line-height", "letter-spacing"].includes(seg)) return "text";
  return null;
}
var SCOPE_KIND = {
  GAP: "gap",
  CORNER_RADIUS: "radius",
  WIDTH_HEIGHT: "size",
  STROKE_FLOAT: "stroke",
  OPACITY: "opacity",
  FONT_SIZE: "text",
  LINE_HEIGHT: "text",
  LETTER_SPACING: "text",
  FONT_FAMILY: "text"
};
function varKind(v) {
  var _a, _b, _c, _d;
  if (v.type === "COLOR") return "color";
  if (v.type === "BOOLEAN") return "other";
  const segs = v.name.split("/").map((s) => s.trim().toLowerCase());
  const first = (_a = segs[0]) != null ? _a : "";
  const last = (_b = segs[segs.length - 1]) != null ? _b : "";
  if (v.type === "FLOAT" && FIRST_FLOAT[first]) return FIRST_FLOAT[first];
  if (v.type === "STRING" && first === "font-family") return "text";
  if (v.type === "FLOAT") {
    const k = lastFloatKind(last);
    if (k) return k;
  }
  if (v.type === "STRING" && last === "font-family") return "text";
  if (v.type === "FLOAT" || v.type === "STRING") {
    const kinds = new Set(((_d = (_c = v.origScopes) != null ? _c : v.scopes) != null ? _d : []).map((s) => SCOPE_KIND[s]).filter(Boolean));
    if (kinds.size === 1) return [...kinds][0];
  }
  return "other";
}
function textScope(name) {
  const segs = name.split("/").map((s) => s.trim().toLowerCase());
  for (const s of [segs[segs.length - 1], segs[0]]) {
    if (s === "font-size") return "FONT_SIZE";
    if (s === "line-height") return "LINE_HEIGHT";
    if (s === "letter-spacing") return "LETTER_SPACING";
    if (s === "font-family") return "FONT_FAMILY";
  }
  return null;
}
function scopesForNew(name, type) {
  const k = varKind({ name, type });
  switch (k) {
    case "gap":
      return ["GAP"];
    case "radius":
      return ["CORNER_RADIUS"];
    case "size":
      return ["WIDTH_HEIGHT"];
    case "stroke":
      return ["STROKE_FLOAT"];
    case "opacity":
      return ["OPACITY"];
    case "color":
      return ["ALL_FILLS", "STROKE_COLOR", "EFFECT_COLOR"];
    case "text": {
      const s = textScope(name);
      return s ? [s] : void 0;
    }
    default:
      return void 0;
  }
}
var FILL_SUB = ["FRAME_FILL", "SHAPE_FILL", "TEXT_FILL"];
function expand(scopes) {
  const out = /* @__PURE__ */ new Set();
  for (const s of scopes) {
    if (s === "ALL_FILLS") FILL_SUB.forEach((x) => out.add(x));
    else out.add(s);
  }
  return out;
}
function scopeFits(selfScopes, candScopes) {
  if (!selfScopes.length || selfScopes.includes("ALL_SCOPES")) return true;
  if (candScopes.includes("ALL_SCOPES")) return true;
  if (!candScopes.length) return false;
  const a = expand(selfScopes);
  for (const s of expand(candScopes)) if (a.has(s)) return true;
  return false;
}
var APPLY_TARGETS = {
  color: ["fill", "stroke", "text", "shadow"],
  gap: ["gap", "padding", "padding-top", "padding-bottom", "padding-left", "padding-right"],
  radius: ["radius", "radius-tl", "radius-tr", "radius-bl", "radius-br"]
};
var TARGET_SCOPES = {
  fill: ["FRAME_FILL", "SHAPE_FILL"],
  text: ["TEXT_FILL"],
  stroke: ["STROKE_COLOR"],
  shadow: ["EFFECT_COLOR"],
  gap: ["GAP"],
  padding: ["GAP"],
  "padding-top": ["GAP"],
  "padding-right": ["GAP"],
  "padding-bottom": ["GAP"],
  "padding-left": ["GAP"],
  radius: ["CORNER_RADIUS"],
  "radius-tl": ["CORNER_RADIUS"],
  "radius-tr": ["CORNER_RADIUS"],
  "radius-bl": ["CORNER_RADIUS"],
  "radius-br": ["CORNER_RADIUS"]
};
function targetAllowed(scopes, target) {
  if (scopes.includes("ALL_SCOPES")) return true;
  const ex = expand(scopes);
  return TARGET_SCOPES[target].some((s) => ex.has(s));
}
function nameWord(last, words) {
  let best = null;
  for (const w of words) if ((last === w || last.startsWith(`${w}-`)) && (!best || w.length > best.length)) best = w;
  return best;
}
var DIR_RE = /(?:^|-)(top|right|bottom|left)(?:-|$)/;
function strokeDirOf(last) {
  const m = DIR_RE.exec(last);
  return m ? m[1] : null;
}
var MANUAL_KEY = "dsl.manual";
function duplicateName(name, taken) {
  const base = `${name}-copy`;
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

// src/lib/varTable.ts
function groupPath(name) {
  const i = name.lastIndexOf("/");
  return i < 0 ? "" : name.slice(0, i);
}
function leafName(name) {
  const i = name.lastIndexOf("/");
  return i < 0 ? name : name.slice(i + 1);
}
function lastTwo(name) {
  return name.split("/").slice(-2).join("/");
}
function varValueText(cell) {
  if (!cell) return "\u2014";
  if (cell.kind === "color") {
    const p = cell.alpha != null ? alphaPct(cell.alpha) : 100;
    return cell.hex.toUpperCase() + (p < 100 ? ` ${p}%` : "");
  }
  if (cell.kind === "number") {
    const n = Number(cell.text);
    return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : cell.text;
  }
  if (cell.kind === "alias") return `\u2192 ${cell.aliasName}`;
  return cell.text;
}
function varTypeMark(type) {
  return type === "FLOAT" ? "#" : type === "STRING" ? "Aa" : type === "BOOLEAN" ? "\u2713" : "";
}
function tierBadge(c) {
  if (c.tier === 1) return "G";
  if (c.tier === 2) return "S";
  if (c.tier === 3) return "C";
  return "\u2013";
}
function tierWhyText(c) {
  const w = c.tierWhy;
  if (!w) return void 0;
  if (w.kind === "owned") return t("vm.tierWhyOwned");
  if (w.kind === "empty") return t("vm.tierWhyEmpty");
  if (w.kind === "name") return t("vm.tierWhyName");
  if (c.tier === 1) return t("vm.tierWhyDirect", { d: w.counted - w.alias, n: w.counted });
  return t("vm.tierWhyAlias", { a: w.alias, n: w.counted, tier: c.tier === 2 ? "Semantic" : t("vm.noTier") });
}
function orderCollections(cols) {
  const rank = (t2) => t2 === 3 ? 0 : t2 === 2 ? 1 : t2 === 1 ? 2 : 3;
  return cols.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c.tier) - rank(b.c.tier) || a.i - b.i).map((x) => x.c);
}
var NO_GROUP = t("list.noGroup");
function groupKey(collectionId, name) {
  return `${collectionId}|${groupPath(name)}`;
}
function matchesQuery(name, query) {
  const q = query.trim().toLowerCase();
  return !q || name.toLowerCase().includes(q);
}
function buildList(inp) {
  var _a, _b, _c;
  const known = inp.direct !== null;
  const searching = inp.query.trim() !== "";
  const cols = orderCollections(inp.collections).filter((c) => inp.chip === "all" || c.id === inp.chip);
  const stateOf = (v) => {
    var _a2;
    return !known ? "none" : ((_a2 = inp.direct.get(v.id)) != null ? _a2 : 0) > 0 ? "direct" : inp.indirect.has(v.id) ? "indirect" : "unused";
  };
  const byCol = /* @__PURE__ */ new Map();
  for (const c of cols) byCol.set(c.id, []);
  const idx = /* @__PURE__ */ new Map();
  for (const v of inp.vars) {
    const list = byCol.get(v.collectionId);
    if (!list) continue;
    if (searching && !matchesQuery(v.name, inp.query)) continue;
    const key = groupKey(v.collectionId, v.name);
    let g = idx.get(key);
    if (!g) {
      g = { key, path: groupPath(v.name), rows: [] };
      idx.set(key, g);
      list.push(g);
    }
    g.rows.push(v);
  }
  const groupCount = [...byCol.values()].reduce((n, gs) => n + gs.length, 0);
  const out = [];
  for (const c of cols) {
    const groups = (_a = byCol.get(c.id)) != null ? _a : [];
    if (searching && !groups.length) continue;
    const all = inp.vars.filter((v) => v.collectionId === c.id);
    const usedIn = (rows) => rows.filter((v) => {
      const s = stateOf(v);
      return s === "direct" || s === "indirect";
    }).length;
    out.push({ kind: "section", collection: c, used: known ? usedIn(all) : 0, total: all.length });
    const unusedGroups = [];
    for (const g of groups) {
      const used = usedIn(g.rows);
      const unused = known ? g.rows.length - used : 0;
      const label = g.path || NO_GROUP;
      if (searching) {
        out.push({ kind: "group", key: g.key, collectionId: c.id, path: g.path, label, used, total: g.rows.length, expanded: true, unused: 0, showingUnused: true });
        for (const v of g.rows) out.push({ kind: "row", v, state: stateOf(v), groupKey: g.key });
        continue;
      }
      if (known && used === 0) {
        unusedGroups.push(g);
        continue;
      }
      const auto = known ? true : groupCount <= 10;
      const expanded = (_b = inp.userExpanded.get(g.key)) != null ? _b : auto;
      const showingUnused = inp.showUnusedIn.has(g.key);
      out.push({ kind: "group", key: g.key, collectionId: c.id, path: g.path, label, used, total: g.rows.length, expanded, unused, showingUnused });
      if (!expanded) continue;
      for (const v of g.rows) {
        const st = stateOf(v);
        if (known && st === "unused" && !showingUnused) continue;
        out.push({ kind: "row", v, state: st, groupKey: g.key });
      }
    }
    if (unusedGroups.length) {
      if (inp.showUnusedGroups.has(c.id)) {
        for (const g of unusedGroups) {
          const expanded = (_c = inp.userExpanded.get(g.key)) != null ? _c : false;
          out.push({ kind: "group", key: g.key, collectionId: c.id, path: g.path, label: g.path || NO_GROUP, used: 0, total: g.rows.length, expanded, unused: g.rows.length, showingUnused: true });
          if (expanded) for (const v of g.rows) out.push({ kind: "row", v, state: "unused", groupKey: g.key });
        }
      } else out.push({ kind: "unusedGroups", collectionId: c.id, count: unusedGroups.length });
    }
  }
  return out;
}
var sideSelKey = (s) => s.kind === "col" ? `col:${s.id}` : s.kind === "grp" ? `grp:${s.key}` : s.kind;
function rowState(id, direct, indirect) {
  var _a;
  if (!direct) return "none";
  if (((_a = direct.get(id)) != null ? _a : 0) > 0) return "direct";
  if (indirect.has(id)) return "indirect";
  return "unused";
}
function countOf(vars, direct, indirect) {
  let d = 0;
  let i = 0;
  if (direct) for (const v of vars) {
    const s = rowState(v.id, direct, indirect);
    if (s === "direct") d++;
    else if (s === "indirect") i++;
  }
  return { used: d + i, total: vars.length, direct: d, indirect: i };
}
function sidebarCollections(cols, vars, direct, indirect) {
  return orderCollections(cols).map((c) => {
    const cv = vars.filter((v) => v.collectionId === c.id);
    const byKey = /* @__PURE__ */ new Map();
    for (const v of cv) {
      const k = groupKey(c.id, v.name);
      const arr = byKey.get(k);
      if (arr) arr.push(v);
      else byKey.set(k, [v]);
    }
    const groups = [...byKey.entries()].map(([key, gv]) => {
      const path = groupPath(gv[0].name);
      return __spreadValues({ key, path, label: path || NO_GROUP }, countOf(gv, direct, indirect));
    });
    return __spreadValues({ collection: c, groups }, countOf(cv, direct, indirect));
  });
}
function inspectCount(vars, direct, indirect) {
  return countOf(vars, direct, indirect).used;
}
function validSideSel(sel, cols, vars, hasLib, hasDeleted, initial) {
  if (sel.kind === "inspect") return sel;
  if (sel.kind === "col") return cols.some((c) => c.id === sel.id) ? sel : initial();
  if (sel.kind === "grp") {
    if (vars.some((v) => groupKey(v.collectionId, v.name) === sel.key)) return sel;
    const colId = sel.key.slice(0, sel.key.indexOf("|"));
    return cols.some((c) => c.id === colId) ? { kind: "col", id: colId } : initial();
  }
  if (sel.kind === "lib") return hasLib ? sel : initial();
  return hasDeleted ? sel : initial();
}
function normalizeVarName(name) {
  return name.trim().split("/").map((s) => s.trim()).join("/");
}
function nameError(name, self, vars) {
  const n = normalizeVarName(name);
  if (!n || n.split("/").some((s) => !s)) return "emptySegment";
  if (vars.some((v) => v.id !== self.id && v.collectionId === self.collectionId && v.name === n)) return "duplicate";
  return null;
}
var groupLabel = (name) => groupPath(name) || NO_GROUP;
function groupHasOthers(g, self, vars) {
  return vars.some((v) => v.id !== self.id && v.collectionId === self.collectionId && (g ? v.name.startsWith(`${g}/`) : !v.name.includes("/")));
}
function groupMove(oldName, newName, self, vars) {
  const from = groupPath(oldName);
  const to = groupPath(normalizeVarName(newName));
  if (from === to) return null;
  return { from: from || NO_GROUP, to: to || NO_GROUP, newGroup: !groupHasOthers(to, self, vars), emptied: !groupHasOthers(from, self, vars) };
}
function cssRename(oldName, newName, selfId, vars, cssName) {
  const from = cssName(oldName);
  const to = cssName(normalizeVarName(newName));
  if (from === to) return null;
  const other = vars.find((v) => v.id !== selfId && cssName(v.name) === to);
  return other ? { from, to, clash: other.name } : { from, to };
}
function cellKey(c) {
  var _a;
  if (!c) return "";
  switch (c.kind) {
    case "color":
      return `c:${c.hex.toUpperCase()}:${Math.round(((_a = c.alpha) != null ? _a : 1) * 255)}`;
    case "number":
      return `n:${Number("value" in c ? c.value : c.text)}`;
    case "string":
      return `s:${c.text}`;
    case "bool":
      return `b:${"value" in c ? String(c.value) : c.text}`;
    case "alias":
      return `a:${"targetId" in c ? c.targetId : c.aliasId}`;
  }
}
var sameCell = (a, b) => cellKey(a) === cellKey(b);
function colorText(hex, alpha = 1) {
  const a = Math.round(alpha * 255);
  return a >= 255 ? hex.toUpperCase() : `${hex.toUpperCase()}${a.toString(16).padStart(2, "0").toUpperCase()}`;
}
function parseColorInput(s) {
  const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s.trim());
  if (!m) return null;
  return { hex: `#${m[1].toUpperCase()}`, alpha: m[2] ? Math.round(parseInt(m[2], 16) / 255 * 1e6) / 1e6 : 1 };
}
function parseNumberInput(s) {
  const t2 = s.trim();
  if (!t2) return null;
  const n = Number(t2);
  return Number.isFinite(n) ? n : null;
}
function cellInputText(c) {
  if (!c || c.kind === "alias") return "";
  if (c.kind === "color") return colorText(c.hex, c.alpha);
  return c.text;
}
function resolveEditValue(cell, cols, vars, maxDepth = 5) {
  var _a, _b, _c;
  let c = cell;
  for (let d = 0; c && c.kind === "alias"; d++) {
    if (d >= maxDepth) return null;
    const id = c.aliasId;
    const t2 = vars.find((v) => v.id === id);
    if (!t2) return null;
    const col = cols.find((x) => x.id === t2.collectionId);
    c = t2.values[(_c = (_b = col == null ? void 0 : col.defaultModeId) != null ? _b : (_a = col == null ? void 0 : col.modes[0]) == null ? void 0 : _a.modeId) != null ? _c : ""];
  }
  return c != null ? c : null;
}
function reaches2(fromId, targetId, vars) {
  const byId = new Map(vars.map((v) => [v.id, v]));
  const seen = /* @__PURE__ */ new Set();
  const stack = [fromId];
  while (stack.length) {
    const id = stack.pop();
    if (id === targetId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    const v = byId.get(id);
    if (!v) continue;
    for (const c of Object.values(v.values)) if (c.kind === "alias") stack.push(c.aliasId);
  }
  return false;
}
function aliasCandidates(self, cols, vars, query = "") {
  var _a;
  const own = cols.find((c) => c.id === self.collectionId);
  const tier = (_a = own == null ? void 0 : own.tier) != null ? _a : 0;
  const groups = [];
  for (const side of sidebarCollections(cols, vars, null, /* @__PURE__ */ new Set())) {
    const badge = tierBadge(side.collection);
    for (const g of side.groups) {
      const rows = vars.filter((v) => v.collectionId === side.collection.id && groupKey(v.collectionId, v.name) === g.key && v.id !== self.id && v.type === self.type && matchesQuery(v.name, query) && !reaches2(v.id, self.id, vars));
      if (rows.length) groups.push({ collection: side.collection, label: `${badge} ${side.collection.name} \u203A ${g.label}`, path: g.path, rows });
    }
  }
  const rank = (g) => {
    const t2 = g.collection.tier;
    if (tier > 0 && t2 >= 1 && t2 < tier) return 0;
    if (g.collection.id === self.collectionId) return 1;
    if (tier > 0 && t2 === tier) return 2;
    return 3;
  };
  groups.sort((a, b) => rank(a) - rank(b));
  return { global: tier === 1, groups };
}
function paletteGroups(cols, vars, colId, query = "") {
  const q = query.trim();
  const order = q ? sidebarCollections(cols, vars, null, /* @__PURE__ */ new Set()).map((s) => s.collection) : cols.filter((c) => c.id === colId);
  const out = [];
  for (const col of order) {
    const rows = vars.filter((v) => v.collectionId === col.id && (!q || matchesQuery(v.name, q)));
    const byPath = /* @__PURE__ */ new Map();
    for (const v of rows) {
      const i = v.name.lastIndexOf("/");
      const path = i < 0 ? "" : v.name.slice(0, i);
      const arr = byPath.get(path);
      if (arr) arr.push(v);
      else byPath.set(path, [v]);
    }
    const groups = [...byPath.entries()].map(([path, rs], idx) => ({ path, rs, idx, kind: varKind(rs[0]) }));
    groups.sort((a, b) => {
      if (a.path === "" !== (b.path === "")) return a.path === "" ? -1 : 1;
      const k = VAR_KIND_ORDER.indexOf(a.kind) - VAR_KIND_ORDER.indexOf(b.kind);
      return k || a.idx - b.idx;
    });
    const badge = tierBadge(col);
    for (const g of groups) {
      const label = q ? `${badge} ${col.name}${g.path ? ` \u203A ${g.path}` : ""}` : g.path;
      out.push({ key: `${col.id}|${g.path}`, label, collectionId: col.id, head: q ? true : g.path !== "", kind: g.kind, rows: g.rs });
    }
  }
  return out;
}
function paletteTree(cols, vars, colId) {
  const col = cols.find((c) => c.id === colId);
  if (!col) return [];
  const mk = (path, label, depth, ancestors, first, firstKind) => ({ key: `${col.id}|${path}`, label, path, collectionId: col.id, depth, ancestors, rows: [], children: [], bar: false, first, firstKind, kids: /* @__PURE__ */ new Map() });
  let top = null;
  const roots = /* @__PURE__ */ new Map();
  vars.forEach((v, idx) => {
    if (v.collectionId !== col.id) return;
    const cut = v.name.lastIndexOf("/");
    const path = cut < 0 ? "" : v.name.slice(0, cut);
    const kind = varKind(v);
    if (!path) {
      (top != null ? top : top = mk("", "", 0, [], idx, kind)).rows.push(v);
      return;
    }
    const segs = path.split("/");
    let level = roots;
    let node = null;
    const anc = [];
    for (let i = 0; i < segs.length; i++) {
      const p = segs.slice(0, i + 1).join("/");
      let n = level.get(segs[i]);
      if (!n) {
        n = mk(p, segs[i], i + 1, [...anc], idx, kind);
        level.set(segs[i], n);
      }
      anc.push(n.key);
      node = n;
      level = n.kids;
    }
    node.rows.push(v);
  });
  const sortKids = (m) => [...m.values()].sort((a, b) => VAR_KIND_ORDER.indexOf(a.firstKind) - VAR_KIND_ORDER.indexOf(b.firstKind) || a.first - b.first);
  const finish = (n, bar) => {
    const children = sortKids(n.kids).map((k) => finish(k, bar));
    return { key: n.key, label: n.label, path: n.path, collectionId: n.collectionId, depth: n.depth, ancestors: n.ancestors, rows: n.rows, children, bar };
  };
  const out = [];
  if (top) out.push(finish(top, false));
  for (const r of sortKids(roots)) out.push(finish(r, r.kids.size > 0));
  return out;
}
function flattenPaletteTree(nodes) {
  const out = [];
  const walk = (n) => {
    out.push(n);
    n.children.forEach(walk);
  };
  nodes.forEach(walk);
  return out;
}
function varAncestorKeys(v) {
  const cut = v.name.lastIndexOf("/");
  if (cut <= 0) return [];
  const segs = v.name.slice(0, cut).split("/");
  return segs.map((_, i) => `${v.collectionId}|${segs.slice(0, i + 1).join("/")}`);
}
function inGroup(name, g) {
  if (!g) return true;
  const p = groupPath(name);
  return p === g || p.startsWith(g + "/");
}
var TABLE_NAME_W = 112;
var TABLE_VAL_MIN = 88;
var TABLE_NAME_MIN = 80;
function tableColWidths(w, modes, nameW) {
  const n = Math.max(1, modes);
  const name = nameW != null ? clampNameW(nameW, w) : n === 1 ? Math.round(w * 0.45) : TABLE_NAME_W;
  const fit = (w - name) / n;
  return fit >= TABLE_VAL_MIN ? { name, val: fit, scroll: false } : { name, val: TABLE_VAL_MIN, scroll: true };
}
function clampNameW(nameW, w) {
  return Math.round(Math.max(TABLE_NAME_MIN, Math.min(nameW, w - TABLE_VAL_MIN)));
}
function resolveForMode(cell, startColId, modeId, cols, vars, libVars, maxDepth = 8) {
  var _a, _b, _c, _d, _e, _f, _g;
  const modeName = (_b = (_a = cols.find((c2) => c2.id === startColId)) == null ? void 0 : _a.modes.find((m) => m.modeId === modeId)) == null ? void 0 : _b.name;
  let c = cell;
  for (let i = 0; i < maxDepth && c; i++) {
    if (c.kind !== "alias") return c;
    const id = c.aliasId;
    const local = vars.find((v) => v.id === id);
    if (local) {
      const col = cols.find((x) => x.id === local.collectionId);
      let m;
      if (local.collectionId === startColId) m = modeId;
      else m = (_f = (_d = modeName != null ? (_c = col == null ? void 0 : col.modes.find((x) => x.name === modeName)) == null ? void 0 : _c.modeId : void 0) != null ? _d : col == null ? void 0 : col.defaultModeId) != null ? _f : (_e = col == null ? void 0 : col.modes[0]) == null ? void 0 : _e.modeId;
      c = local.values[m != null ? m : ""];
      continue;
    }
    c = (_g = libVars.find((l) => l.id === id)) == null ? void 0 : _g.value;
  }
  return c && c.kind !== "alias" ? c : null;
}
function editToCell(ev, vars) {
  switch (ev.kind) {
    case "color": {
      const a = Math.round(ev.alpha * 255) / 255;
      const hex = ev.hex.toLowerCase();
      return a < 1 ? { kind: "color", hex, alpha: a } : { kind: "color", hex };
    }
    case "number":
      return { kind: "number", text: String(Math.round(Math.fround(ev.value) * 1e3) / 1e3) };
    case "string":
      return { kind: "string", text: ev.text };
    case "bool":
      return { kind: "bool", text: ev.value ? "true" : "false" };
    case "alias": {
      const t2 = vars.find((v) => v.id === ev.targetId);
      return { kind: "alias", aliasId: ev.targetId, aliasName: t2 ? t2.name : ev.targetId };
    }
  }
}
function tableValueText(c) {
  if (!c) return "\u2014";
  if (c.kind === "alias") return lastTwo(c.aliasName);
  return varValueText(c).replace(/^#/, "");
}
function hexToHsv(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? (g - b) / d % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s: max ? d / max * 100 : 0, v: max * 100 };
}
function hsvToHex(h, s, v) {
  const S = s / 100, V = v / 100;
  const f = (k) => {
    const x = (k + h / 60) % 6;
    return V - V * S * Math.max(0, Math.min(x, 4 - x, 1));
  };
  const to = (x) => Math.round(x * 255).toString(16).padStart(2, "0");
  return `#${to(f(5))}${to(f(3))}${to(f(1))}`.toUpperCase();
}
function parseHexInput(s) {
  const t2 = s.trim().replace(/^#/, "");
  if (/^[0-9a-f]{8}$/i.test(t2)) return { hex: `#${t2.slice(0, 6).toUpperCase()}`, alpha: Math.round(parseInt(t2.slice(6), 16) / 255 * 100) };
  if (/^[0-9a-f]{6}$/i.test(t2)) return { hex: `#${t2.toUpperCase()}` };
  if (/^[0-9a-f]{3}$/i.test(t2)) return { hex: `#${t2.split("").map((c) => c + c).join("").toUpperCase()}` };
  return null;
}

// src/lib/treeState.ts
function headState(rows) {
  const free = rows.filter((r) => !r.locked);
  if (!free.length) return null;
  const on = free.filter((r) => r.on).length;
  return on === free.length ? true : on === 0 ? false : "mixed";
}
function headToggleTarget(state) {
  return state === false;
}
function mergeSameNameTokens(tokens) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k;
  const out = [];
  const byName2 = /* @__PURE__ */ new Map();
  for (const t2 of tokens) {
    const prev = byName2.get(t2.name);
    if (!prev) {
      const copy = __spreadValues(__spreadValues(__spreadProps(__spreadValues({}, t2), { sources: [...t2.sources] }), t2.uses ? { uses: t2.uses.map((u) => __spreadValues(__spreadValues(__spreadValues({}, u), u.keys ? { keys: [...u.keys] } : {}), u.by ? { by: __spreadValues({}, u.by) } : {})) } : {}), t2.freeBy ? { freeBy: __spreadValues({}, t2.freeBy) } : {});
      byName2.set(t2.name, copy);
      out.push(copy);
      continue;
    }
    if (prev.category === "effectColor" || prev.category === "color") prev.category = "color";
    for (const s of t2.sources) if (!prev.sources.includes(s)) prev.sources.push(s);
    if ((_a = t2.uses) == null ? void 0 : _a.length) {
      const uses = (_b = prev.uses) != null ? _b : prev.uses = [];
      for (const u of t2.uses) {
        const same = uses.find((x) => x.name === u.name && x.bg === u.bg);
        if (same) {
          same.count += u.count;
          if (u.free != null) same.free = ((_c = same.free) != null ? _c : 0) + u.free;
          for (const k of (_d = u.keys) != null ? _d : []) if (!((_e = same.keys) != null ? _e : same.keys = []).includes(k)) same.keys.push(k);
          for (const [k, n] of Object.entries((_f = u.by) != null ? _f : {})) {
            const by = (_g = same.by) != null ? _g : same.by = {};
            by[k] = ((_h = by[k]) != null ? _h : 0) + n;
          }
        } else uses.push(__spreadValues(__spreadValues(__spreadValues({}, u), u.keys ? { keys: [...u.keys] } : {}), u.by ? { by: __spreadValues({}, u.by) } : {}));
      }
    }
    if (t2.count != null) prev.count = Math.max((_i = prev.count) != null ? _i : 0, t2.count);
    if (t2.freeBy) {
      const fb = (_j = prev.freeBy) != null ? _j : prev.freeBy = {};
      for (const [k, n] of Object.entries(t2.freeBy)) fb[k] = ((_k = fb[k]) != null ? _k : 0) + n;
    }
  }
  return out;
}
function buildRenameTree(nodes) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const keep = /* @__PURE__ */ new Set();
  for (const n of nodes) {
    if (n.after === void 0) continue;
    for (let cur = n; cur && !keep.has(cur.id); cur = cur.parentId ? byId.get(cur.parentId) : void 0) keep.add(cur.id);
  }
  const kept = nodes.filter((n) => keep.has(n.id));
  if (!kept.length) return [];
  const minDepth = Math.min(...kept.map((n) => n.depth));
  const items = /* @__PURE__ */ new Map();
  const roots = [];
  for (const n of kept) {
    const it = __spreadProps(__spreadValues({ id: n.id, kind: n.after !== void 0 ? "row" : "head", name: n.name }, n.after !== void 0 ? { after: n.after } : {}), { level: n.depth - minDepth, descendants: [], children: [] });
    items.set(n.id, it);
    const parent = n.parentId ? items.get(n.parentId) : void 0;
    if (parent) parent.children.push(it);
    else roots.push(it);
  }
  const fill = (it) => {
    const ds = [];
    for (const c of it.children) {
      if (c.kind === "row") ds.push(c.id);
      ds.push(...fill(c));
    }
    it.descendants = ds;
    return ds;
  };
  roots.forEach(fill);
  return roots;
}

// src/lib/createMissing.ts
function nameCreateCandidates(cands) {
  const colors = cands.filter((c) => c.create && c.resolvedType === "COLOR" && typeof c.create.value === "string");
  if (!colors.length) return;
  const opaqueFirst = [...colors.filter((c) => c.create.alpha == null), ...colors.filter((c) => c.create.alpha != null)];
  const hexOf = (c) => c.create.value.toLowerCase();
  const uniq = [...new Set(opaqueFirst.map(hexOf))];
  const opaqueCount = new Set(colors.filter((c) => c.create.alpha == null).map(hexOf)).size;
  const names = nameColorsByHue(uniq, opaqueCount);
  const nameOf = new Map(uniq.map((h, i) => [h, names[i]]));
  for (const c of colors) {
    const base = nameOf.get(hexOf(c));
    const a = c.create.alpha;
    if (base) c.variableName = a != null && a < 1 ? `${base}-a${alphaPct(a)}` : base;
  }
}
var NUM_CATEGORY = { gap: "gap", radius: "radius", size: "size", stroke: "strokeWidth", opacity: "opacity" };
function createDraftTokens(items) {
  var _a, _b, _c, _d, _e;
  const byName2 = /* @__PURE__ */ new Map();
  for (const it of items) {
    const arr = byName2.get(it.variableName);
    if (arr) arr.push(it);
    else byName2.set(it.variableName, [it]);
  }
  const out = [];
  for (const [name, list] of byName2) {
    const first = list[0].create;
    const color = typeof first.value === "string";
    const sources = [...new Set(list.map((it) => it.create.source))];
    const category = color ? sources.every((s) => s === "effectColor") ? "effectColor" : "color" : (_a = NUM_CATEGORY[first.kind]) != null ? _a : "gap";
    const freeBy = {};
    const uses = /* @__PURE__ */ new Map();
    for (const { create: c } of list) {
      freeBy[c.by] = ((_b = freeBy[c.by]) != null ? _b : 0) + 1;
      const useName = color ? `color/${c.usage}` : c.usage;
      const k = `${useName}\0${(_c = c.bg) != null ? _c : ""}`;
      let u = uses.get(k);
      if (!u) uses.set(k, u = __spreadValues({ name: useName, count: 0, free: 0, keys: [], by: {} }, c.bg ? { bg: c.bg } : {}));
      u.count++;
      u.free = ((_d = u.free) != null ? _d : 0) + 1;
      if (!u.keys.includes(c.by)) u.keys.push(c.by);
      u.by[c.by] = ((_e = u.by[c.by]) != null ? _e : 0) + 1;
    }
    out.push(__spreadProps(__spreadValues({
      name,
      category,
      sources,
      value: first.value
    }, first.alpha != null && first.alpha < 1 ? { alpha: first.alpha } : {}), {
      count: list.length,
      uses: [...uses.values()],
      freeBy
    }));
  }
  return out;
}
export {
  ACHROMATIC_C,
  APPLY_TARGETS,
  CANONICAL_NAME,
  DARK_STEPS,
  DARK_SURFACES,
  DEFAULT_DELTA_E,
  DEFAULT_TYPE_RAMP,
  EFFECT_SCOPES,
  EMITTED_ROLES,
  FIELD_SCOPE,
  FILL_PARTS,
  FILL_SCOPES,
  FIX_SKIP_REASONS,
  GRACE_MS,
  HUE_FAMILIES,
  KEPT_KEY,
  KRDS_STEPS,
  LOW_CHROMA,
  MAKE_STEP_ORDER,
  MANUAL_KEY,
  NAME_KEY,
  NO_GROUP,
  NO_VAR_REASONS,
  RADIUS_LADDER,
  RECOGNIZED_ROLES,
  REVERIFY_MS,
  ROLE_KEY,
  ROLE_VOCAB,
  SCALE_L,
  SCOPE_ORDER,
  SCOPE_TEXT_GROUP,
  SEL_KINDS,
  SPACING_LADDER,
  STATUS_MIN_C,
  STEPS,
  STRINGS,
  STROKE_LADDER,
  STROKE_SCOPES,
  TABLE_NAME_MIN,
  TABLE_NAME_W,
  TABLE_VAL_MIN,
  TIERS,
  TIER_NUM,
  TIER_ROLES,
  UI_HEIGHT,
  UI_SIZE_KEY,
  UI_WIDTH,
  UI_WIDTHS,
  VAR_KIND_ORDER,
  VERIFY_ERR_CODES,
  aliasCandidates,
  aliasCovers,
  alphaPct,
  anchorOfFor,
  assignNames as assignNamesPure,
  autoNameKept,
  base64UrlToString,
  bestOnColor,
  brandHueOf,
  brandPickOf,
  buildList,
  buildRenameTree,
  buildScale,
  byLegacyOrder,
  cacheFromVerify,
  candidateOrder,
  candidatePool,
  capitalize,
  cardCounts,
  carryChecks,
  carryRowChecks,
  cellInputText,
  cellKey,
  clamp01,
  clampNameW,
  clampToGamut,
  classifyColor,
  clusterColorTokens,
  clusterColorsByDeltaE,
  clusterSummary,
  clusterTextStyles,
  colorKey,
  colorRoleBases as colorRoleBasesPure,
  colorRoleRef as colorRoleRefPure,
  colorSlotKey,
  colorText,
  colorTokenName,
  commitUndo,
  contrastRatio,
  createDraftTokens,
  createReentryScheduler,
  cssRename,
  cssVarName,
  darkResultText,
  darkRuleOf,
  darkTargetFor,
  decodeJwt,
  dedupeName,
  deltaEOK,
  duplicateName,
  editToCell,
  evaluateLicense,
  explainError,
  exportClashNotice,
  exportClashes,
  exportColorHex,
  exportDupNotice,
  exportGlobalDupes,
  exportHasTokens,
  exportModeKey,
  exportStatusTail,
  exportTokens,
  extractSignedToken,
  familyRe as familyRePure,
  familyRole,
  fieldIcon,
  fieldKind,
  fieldResolvedType,
  fieldScopes,
  fillScopesFor,
  flattenPaletteTree,
  fontSizeRoles,
  fontStyleForWeight,
  generatePalette,
  groupBindLines,
  groupByVarKind,
  groupByVariable,
  groupKey,
  groupLabel,
  groupMove,
  groupPath,
  harmonyHexes,
  hasComponentWord,
  hasDarkTarget,
  hasEntitlement,
  hasString,
  headState,
  headToggleTarget,
  hexToHsv,
  hexToOklch,
  hexToRgb,
  hsvToHex,
  hueName,
  inGroup,
  inspectCount,
  isBrandRoleName,
  isDefaultName,
  isExtractOnlyColorName,
  isHexColor,
  isIconFrame,
  isIntegerSize,
  isInverseRoleName,
  isKnownRole,
  isPaletteColorName,
  isPillRadius,
  isRowLabelNameLike,
  isScopeRole,
  isTier,
  isTokenEchoName,
  isVerifyErrCode,
  judgeUserTier,
  kebab,
  krdsCategory,
  krdsNum,
  krdsStep,
  krdsStepDef,
  ladderRoles,
  lastTwo,
  layerNameFromRole,
  layerNameFromToken,
  leafName,
  legacyStatusGroup,
  libSameGroups,
  libSameSplit,
  lightStepOf,
  lineHeightPct,
  linearToSrgb,
  linkPlacesForMake,
  makeCreatedText,
  makeDoneText,
  matchesQuery,
  meetsAA,
  meetsAAA,
  mergeSameNameTokens,
  mergeTokenRoles,
  midSteps,
  mod360,
  nameColorsByHue,
  nameCreateCandidates,
  nameError,
  nameKeyFor,
  nameKindOf as nameKindOfPure,
  nameKrdsStyles,
  nameTextStyles,
  nameTextStylesWithRowLabels,
  nameWord,
  neutralScale,
  nextTabIndex,
  normScopes,
  normalizeLegacyTier,
  normalizeLicenseCache,
  normalizeUiSize,
  normalizeVarName,
  numberTokenName,
  oklabDelta,
  oklchToHex,
  oklchToRgb,
  onlyItems,
  orderCollections,
  pairHorizontalRowLabel,
  paletteFamilyOf,
  paletteGroups,
  paletteSemanticMap,
  paletteToDraftTokens,
  paletteTree,
  parseColorInput,
  parseHexInput,
  parseNumberInput,
  parseTokenName,
  pascalCase,
  pickCandidate,
  pickInstanceId,
  pickOwned,
  pickScope,
  pillCorners,
  placeGroupKey,
  placeKey,
  planMake,
  pxConversions,
  radiusRoles,
  rampToSpecs,
  relativeLuminance,
  resolveEditValue,
  resolveExportModes,
  resolveExportTokens,
  resolveForMode,
  resolveGlobalNames,
  resolvedTypeFor,
  resolvedTypeForToken,
  rgbToHex,
  rgbToOklch,
  round1,
  round2,
  roundAlpha,
  rowState,
  sameCell,
  sameNumber,
  sameScopes,
  scaleLadder,
  scaleStepColor,
  scopeFits,
  scopeFitsField,
  scopeFitsPlace,
  scopeForSemanticRole,
  scopesFor,
  scopesForNew,
  scopesForSources,
  scopesForType,
  scopesForTypeList,
  selectionSummary,
  semanticMapToText,
  shortOneLine,
  sideSelKey,
  sidebarCollections,
  skipRowCounts,
  spacingRoles,
  splitDecimalClusters,
  splitPlaces,
  splitWeightStyle,
  srgbToLinear,
  statusBaseUse,
  statusOf,
  statusScales,
  stepForL,
  stepIndex,
  stepRefL,
  stringValueForUnit,
  strokeDirOf,
  strokeRoles,
  suggestSemanticMap,
  suggestTokenRoles,
  t,
  tableColWidths,
  tableValueText,
  targetAllowed,
  textToSemanticMap,
  tidyNumberTokens,
  tierBadge,
  tierWhyText,
  toPx,
  tokenGroups,
  tokenReuse,
  tokenable,
  tsSig,
  tshirtRoles,
  uiHeight,
  uiWidth,
  unitDescription,
  useOfRoleName,
  userRadiusKeys,
  validSideSel,
  validateLicenseClaims,
  valueKeyOf,
  varAncestorKeys,
  varKind,
  varTypeMark,
  varValueText,
  verifyLicenseToken,
  weightOf,
  weightRole,
  withoutLibGroups,
  withoutLibSameCreates
};
