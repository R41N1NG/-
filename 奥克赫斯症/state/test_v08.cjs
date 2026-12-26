/**
 * @module      test_v08
 * @updated     2026-12-25 20:22
 * @status      active
 * @reason      全覆盖验证 v0.8 群像事件库扩充（60 则全六卷密封与门禁回归）及 TT 酒馆真机修复 S1 / S1-TT（SETTINGS_READY + GENERATE_AFTER_DATA + eventMakeLast 与小写事件名回退）与 S2（无外部 MVU 下 r2 rmb 内联自动结算）
 * @deps        check_deps, build_state_script, build_sealed_pack, png_card_codec
 * @provides    { runV08Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { runStateDepsCheck } = require('./scripts/check_deps.cjs');
const { compileStateScript } = require('./build_state_script.cjs');
const { buildSealedRuntimePack } = require('./build_sealed_pack.cjs');
const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const ROOT = path.resolve(__dirname, '..');
const CARD_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');

const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;
const FOURTH_WALL_RE = /奥克赫斯症|西幻|现代|两界通用|两界|双界|另一世界|换界|切幕/;
const MODERN_CURRENCY_RE = /人民币|生活费|¥/;
const BANNED_WORDS_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;
const HTML5_ESCAPE_RE = /<\/(?:script|style)|<script|<!--|-->/i;

function _clone(val) {
  return JSON.parse(JSON.stringify(val));
}

function _buildLiveV08Fixture() {
  const baseCard = decodePngCard(fs.readFileSync(CARD_PNG));
  const compiled = compileStateScript();
  const pack = buildSealedRuntimePack();
  const liveCard = _clone(baseCard);
  liveCard.data.extensions.tavern_helper.scripts[1].content = compiled.script;
  liveCard.data.extensions.okh_state.sealedPack = pack.sealed;
  return { liveCard: liveCard, compiled: compiled, pack: pack };
}

function _bootV08Session(liveCard, chatId) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const chats = {};
  const id = chatId || 'v08_main';

  chats[id] = [{
    name: liveCard.data.name,
    is_user: false,
    mes: liveCard.data.first_mes,
    swipes: [liveCard.data.first_mes],
    swipe_id: 0,
    variables: []
  }];

  let activeChatId = id;
  const context = {
    characterId: 0,
    name1: '瑾岐橘',
    name2: liveCard.data.name,
    get chatId() { return activeChatId; },
    get chat() { return chats[activeChatId]; },
    extensionPrompts: extensionPrompts,
    characters: [{ name: liveCard.data.name, data: { extensions: _clone(liveCard.data.extensions) } }],
    eventSource: hostBus,
    event_types: {
      CHAT_CHANGED: 'CHAT_CHANGED',
      MESSAGE_SENT: 'MESSAGE_SENT',
      GENERATION_STARTED: 'GENERATION_STARTED',
      CHAT_COMPLETION_PROMPT_READY: 'CHAT_COMPLETION_PROMPT_READY',
      GENERATION_STOPPED: 'GENERATION_STOPPED',
      GENERATION_ENDED: 'GENERATION_ENDED',
      MESSAGE_RECEIVED: 'MESSAGE_RECEIVED',
      MESSAGE_SWIPED: 'MESSAGE_SWIPED',
      MESSAGE_EDITED: 'MESSAGE_EDITED',
      MESSAGE_DELETED: 'MESSAGE_DELETED'
    },
    setExtensionPrompt: function (key, value, position, depth, scan, role) {
      if (position === -1 && !value) { delete extensionPrompts[key]; return; }
      extensionPrompts[key] = { value: value, position: position, depth: depth, scan: scan, role: role };
    },
    saveChatConditional: function () {}
  };

  const tavernHelper = {
    getVariables: function (opt) {
      const msg = context.chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      return _clone((msg.variables && msg.variables[sw]) || {});
    },
    replaceVariables: function (payload, opt) {
      const msg = context.chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      if (!Array.isArray(msg.variables)) msg.variables = [];
      msg.variables[sw] = _clone(payload);
    },
    eventOn: function (evt, fn) {
      helperBus.on(evt, fn);
      return function () { helperBus.off(evt, fn); };
    }
  };

  const fakeWin = {
    SillyTavern: { getContext: function () { return context; } },
    TavernHelper: tavernHelper,
    eventOn: tavernHelper.eventOn,
    addEventListener: function () {},
    CustomEvent: function (type, init) { this.type = type; this.detail = init && init.detail; },
    dispatchEvent: function () {}
  };
  fakeWin.parent = fakeWin;

  vm.runInNewContext(liveCard.data.extensions.tavern_helper.scripts[1].content, {
    window: fakeWin,
    globalThis: fakeWin,
    Date: Date,
    TextDecoder: TextDecoder,
    Uint8Array: Uint8Array,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout
  });

  return {
    sm: fakeWin.__OKH_STATE__,
    context: context,
    hostBus: hostBus,
    extensionPrompts: extensionPrompts,
    pushTurn: function (userText, replyText, extra) {
      context.chat.push({ name: '旅人', is_user: true, mes: userText });
      const msg = Object.assign({
        name: liveCard.data.name,
        is_user: false,
        mes: replyText,
        swipes: [replyText],
        swipe_id: 0,
        variables: []
      }, extra || {});
      context.chat.push(msg);
      const idNum = context.chat.length - 1;
      hostBus.emit('MESSAGE_RECEIVED', idNum);
      return idNum;
    }
  };
}

function _promptText(extPrompts) {
  return Object.values(extPrompts).map(function (v) { return v && v.value ? v.value : ''; }).join('\n');
}

function _allBriefStrings(entry) {
  const out = [];
  for (const k of Object.keys(entry)) {
    if (/brief$/i.test(k) && typeof entry[k] === 'string') out.push({ key: k, text: entry[k] });
  }
  return out;
}

function runV08Tests() {
  // ── 组 1：20 模块静态护栏、体积预算、60 则全六卷均衡分布与密封零明文泄露 ──
  const deps = runStateDepsCheck();
  assert.ok(deps.modules >= 19, 'v0.8+ 状态机须包含 >= 19 个合规单向依赖模块，实测: ' + deps.modules);

  const { liveCard, compiled, pack } = _buildLiveV08Fixture();
  assert.match(compiled.version, /^(?:1\.0\.0-v09|1\.1\.\d+)$/, '状态机构建版本须对齐 1.0.0-v09 或 1.1.x');
  // 520 KiB = 20 模块未压缩纯代码防 Base64 混入上限
  assert.ok(compiled.bytes < 520 * 1024, '20 模块编译态脚本总体积须 < 520 KiB，实测: ' + compiled.bytes);
  assert.equal(SPOILER_RE.exec(compiled.script), null, '编译态状态机脚本严禁含跨期剧透词');
  assert.equal(MODERN_CURRENCY_RE.exec(compiled.script), null, '编译态状态机脚本严禁含现代货币明文');
  assert.equal(BANNED_WORDS_RE.exec(compiled.script), null, '编译态状态机脚本严禁含 13 项禁用词');
  assert.equal(HTML5_ESCAPE_RE.exec(compiled.script), null, '编译态状态机脚本严禁含 HTML5 逃逸序列');

  assert.equal(SPOILER_RE.exec(pack.sealed), null, 'okh_sp1 密封载荷字面严禁含剧透词');
  assert.equal(MODERN_CURRENCY_RE.exec(pack.sealed), null, 'okh_sp1 密封载荷字面严禁含现代货币词');
  assert.equal(BANNED_WORDS_RE.exec(pack.sealed), null, 'okh_sp1 密封载荷字面严禁含 13 项禁用词');

  const catalog = pack.rawPack.eventCatalog;
  assert.equal(catalog.length, 60, '密封群像事件库须恰好包含 60 则事件');

  // 核验每卷数量（卷 1..6 全覆盖）、ID 唯一、且全部 60 则简报文本均密封不在编译脚本明文出现
  const perVol = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const idSet = new Set();
  const sampleProbes = [];
  for (let i = 0; i < catalog.length; i++) {
    const item = catalog[i];
    assert.ok(!idSet.has(item.id), '事件 ID 不得重复: ' + item.id);
    idSet.add(item.id);
    assert.ok(perVol[item.volume] !== undefined, '事件卷次须为 1..6: ' + item.id);
    perVol[item.volume] += 1;

    const briefs = _allBriefStrings(item);
    assert.ok(briefs.length >= 1, item.id + ' 须至少提供一条密封留白起笔简报');
    for (let b = 0; b < briefs.length; b++) {
      const txt = briefs[b].text;
      assert.ok(txt.length >= 45 && txt.length <= 240, item.id + '.' + briefs[b].key + ' 长度应为 2-3 句简报范围，实测: ' + txt.length);
      assert.equal(BANNED_WORDS_RE.exec(txt), null, item.id + ' 简报严禁命中 13 项禁用词');
      assert.equal(MODERN_CURRENCY_RE.exec(txt), null, item.id + ' 简报严禁含现代货币明文');
      assert.equal(FOURTH_WALL_RE.exec(txt), null, item.id + ' 简报严禁含破壁分类词');
      assert.equal(HTML5_ESCAPE_RE.exec(txt), null, item.id + ' 简报严禁含 HTML5 逃逸序列');
      const probe = txt.slice(6, 18);
      sampleProbes.push({ id: item.id, probe: probe });
      assert.equal(pack.sealed.indexOf(probe), -1, item.id + ' 简报片段不得以明文残留在 okh_sp1 中');
      assert.equal(compiled.script.indexOf(probe), -1, item.id + ' 简报片段不得以明文残留在状态机脚本中');
    }
  }
  for (let v = 1; v <= 6; v++) {
    assert.equal(perVol[v], [0, 28, 6, 6, 8, 6, 6][v], '卷 0' + v + ' 事件数量应正确，实测: ' + perVol[v]);
  }
  // 校验原有 9 则代表事件完整保留
  for (const legacyId of ['e54', 'e60', 'e61', 'e79', 'e47', 'e_chip', 'e123', 'e03', 'e130']) {
    assert.ok(idSet.has(legacyId), '原有代表事件须完整保留: ' + legacyId);
  }
  console.log('1/10 ' + deps.modules + ' 模块护栏、体积 (' + compiled.bytes + ' B < 520 KiB)、全 6 卷 60 则密封与零明文泄露校验通过');

  // ── 组 2：全部 36 则代表事件逐一正例触发验证 + 数字编号归一 + 分卷只读元信息 ──
  const POSITIVE_CASES = [
    // 卷 01
    { id: 'e54', vol: 1, act: 2, realm: 'r2', opp: { id: 'e54', realm: 'r2', topicKey: 'dress_pick', progress: 'active' }, phase: 'pick' },
    { id: 'e60', vol: 1, act: 3, realm: 'r2', opp: { id: 'e60', realm: 'r2', kind: 'relay', request: 'accepted', progress: 'active' }, phase: 'entrust' },
    { id: 'e61', vol: 1, act: 4, realm: 'r1', mem: { id: 'e60_relayed_to_r1', topic: 'e60_relayed_to_r1', text: '向小法师讲起替老师重出试卷的事', actors: ['c1'] }, phase: 'r1_question' },
    { id: 'e47', vol: 1, act: 1, realm: 'r1', opp: { id: 'e47', realm: 'r1', topicKey: 'scout_commission', flags: { commissionAgreed: true } }, phase: 'after_commission_agreed' },
    { id: 'e03', vol: 1, act: 2, realm: 'r2', opp: { id: 'e03', realm: 'r2', topicKey: 'old_notebook_quiz', flags: { hasOldNotebook: true, hasExistingQuiz: true } }, phase: 'existing_quiz' },
    { id: 'e53', vol: 1, act: 2, realm: 'r2', opp: { id: 'e53', realm: 'r2', topicKey: 'reclaim_entrust', flags: { priorEntrust: true } }, phase: 'reclaim_teasing', preferRaw: '53' },
    // 卷 02
    { id: 'e79', vol: 2, act: 2, realm: 'r2', opp: { id: 'e79', realm: 'r2', topicKey: 'pair_reveal_c3', flags: { datingC3: true, agreedTellC1: true } }, phase: 'reveal_plain' },
    { id: 'e73', vol: 2, act: 1, realm: 'r1', opp: { id: 'e73', realm: 'r1', topicKey: 'four_names_vote', flags: { rainyGroupNight: true } }, phase: 'playful_vote' },
    { id: 'e74', vol: 2, act: 2, realm: 'r2', opp: { id: 'e74', realm: 'r2', topicKey: 'ten_char_note_game', flags: { offDutyNightTalk: true } }, phase: 'plain_note' },
    { id: 'e77', vol: 2, act: 1, realm: 'r1', opp: { id: 'e77', realm: 'r1', topicKey: 'pair_reveal_c1', flags: { datingC1: true, agreedPublic: true } }, phase: 'reveal_slip' },
    { id: 'e85', vol: 2, act: 1, realm: 'r1', prereqOpp: { id: 'e73', realm: 'r1', progress: 'done' }, opp: { id: 'e85', realm: 'r1', flags: { sharedVoteGame: true } }, phase: 'extra_vote' },
    { id: 'e86', vol: 2, act: 2, realm: 'r2', prereqOpp: { id: 'e74', realm: 'r2', progress: 'done' }, opp: { id: 'e86', realm: 'r2', flags: { sharedNotes: true } }, phase: 'guess_round2' },
    // 卷 03
    { id: 'e89', vol: 3, act: 1, realm: 'r1', opp: { id: 'e89', realm: 'r1', flags: { datingC1: true, festivalAgreed: true } }, phase: 'separate_walk' },
    { id: 'e94', vol: 3, act: 2, realm: 'r2', opp: { id: 'e94', realm: 'r2', flags: { hasOldNotebook: true, datingC1: true, returnedToSchool: true } }, phase: 'romance_campus_schedule' },
    { id: 'e95', vol: 3, act: 2, realm: 'r2', opp: { id: 'e95', realm: 'r2', flags: { datingC2: true, differentShifts: true } }, phase: 'three_photos' },
    { id: 'e101', vol: 3, act: 1, realm: 'r1', opp: { id: 'e101', realm: 'r1', flags: { datingC3: true, twoPriorRequests: true } }, phase: 'third_request' },
    { id: 'e107', vol: 3, act: 1, realm: 'r1', loc: '青石镇·陶艺手工作坊', opp: { id: 'e107', realm: 'r1', flags: { datingC4: true } }, phase: 'romance_pottery' },
    { id: 'e108', vol: 3, act: 2, realm: 'r2', opp: { id: 'e108', realm: 'r2', flags: { datingC4: true, moviePlan: true } }, phase: 'move_front_row' },
    // 卷 04
    { id: 'e_chip', vol: 4, act: 1, realm: 'r1', loc: '霜叶谷·老巴特冰晶工坊', phase: 'pick_practice_and_refined' },
    { id: 'e123', vol: 4, act: 1, realm: 'r1', loc: '温泉镇·石砌浴场', opp: { id: 'e123', realm: 'r1', flags: { groupTicket: true } }, phase: 'group_ticket' },
    { id: 'e130', vol: 4, act: 2, realm: 'r2', opp: { id: 'e130', realm: 'r2', flags: { notesLentWithMargins: true } }, phase: 'margin_notes' },
    { id: 'e114', vol: 4, act: 2, realm: 'r2', opp: { id: 'e114', realm: 'r2', flags: { c2OffShift: true } }, phase: 'price_compare' },
    { id: 'e119', vol: 4, act: 1, realm: 'r1', opp: { id: 'e119', realm: 'r1', flags: { coatTailoring: true, knowsPendants: true } }, phase: 'pendant_pocket' },
    { id: 'e122', vol: 4, act: 2, realm: 'r2', opp: { id: 'e122', realm: 'r2', flags: { breakfastBusMet: true, repeatedMeet: true } }, phase: 'goose_emoji_code' },
    // 卷 05
    { id: 'e138', vol: 5, act: 2, realm: 'r2', opp: { id: 'e138', realm: 'r2', flags: { priorGroupProject: true } }, phase: 'group_review' },
    { id: 'e145', vol: 5, act: 1, realm: 'r1', opp: { id: 'e145', realm: 'r1', flags: { mathStoryRecognized: true } }, phase: 'silver_coin_detail' },
    { id: 'e146', vol: 5, act: 2, realm: 'r2', opp: { id: 'e146', realm: 'r2', topicKey: 'reclaim_entrust', flags: { priorEntrust: true, mutualFeelingsKnown: true } }, phase: 'reclaim_serious' },
    { id: 'e147', vol: 5, act: 4, realm: 'r1', opp: { id: 'e147', realm: 'r1', flags: { academyInvite: true, c4DeclinedForC1: true } }, phase: 'unilateral_decline' },
    { id: 'e150', vol: 5, act: 1, realm: 'r1', opp: { id: 'e150', realm: 'r1', flags: { publicLedgerDispute: true } }, phase: 'sit_farther' },
    { id: 'e160', vol: 5, act: 2, realm: 'r2', prereqOpp: { id: 'e138', realm: 'r2', progress: 'done' }, opp: { id: 'e160', realm: 'r2', flags: { newCollabChance: true } }, phase: 'waited_before_edit' },
    // 卷 06
    { id: 'e161', vol: 6, act: 4, realm: 'r1', opp: { id: 'e161', realm: 'r1', flags: { priorSpellSlip: true, c2CoveredBefore: true, newDemoInvite: true } }, phase: 'demo_quarrel' },
    { id: 'e162', vol: 6, act: 2, realm: 'r2', opp: { id: 'e162', realm: 'r2', flags: { c1ToldPlan: true, sameDayConflict: true, c3KnewExactDate: true } }, phase: 'knew_date' },
    { id: 'e166', vol: 6, act: 2, realm: 'r2', opp: { id: 'e166', realm: 'r2', flags: { sameMeeting: true, opinionSummarizedEarly: true } }, phase: 'let_me_finish' },
    { id: 'e179', vol: 6, act: 5, realm: 'r1', opp: { id: 'e179', realm: 'r1', flags: { c1AwareR1: true, hasResearchPlan: true } }, phase: 'with_research_plan' },
    { id: 'e180', vol: 6, act: 5, realm: 'r2', opp: { id: 'e180', realm: 'r2', flags: { c1AwareR2: true } }, phase: 'hesitating_ask' },
    { id: 'e181', vol: 6, act: 1, realm: 'r1', opp: { id: 'e181', realm: 'r1', flags: { unresolvedFriction: true } }, phase: 'light_tiff' }
  ];
  assert.equal(POSITIVE_CASES.length, 36, '正例测试覆盖矩阵须覆盖全部 36 则事件');

  for (let idx = 0; idx < POSITIVE_CASES.length; idx++) {
    const tc = POSITIVE_CASES[idx];
    const s = _bootV08Session(liveCard, 'v08_pos_' + tc.id);
    const f2 = s.pushTurn('继续眼前日程。', '一切按当下情理自然推进。');
    s.sm.applyRouteTransition(f2, { act: tc.act, realm: tc.realm });
    if (tc.loc) s.sm.applyPatch(f2, { locationText: tc.loc });
    if (tc.mem) s.sm.recordMemory(f2, tc.mem);
    if (tc.prereqOpp) s.sm.recordOpportunity(f2, tc.prereqOpp);
    if (tc.opp) s.sm.recordOpportunity(f2, tc.opp);

    const plan = s.sm.previewTurnEvents({ preferEventId: tc.preferRaw || tc.id, volume: tc.vol, includeCatalogMeta: idx === 0 });
    assert.ok(plan.candidate, '正例应触发事件: ' + tc.id);
    assert.equal(plan.candidate.id, tc.id);
    assert.equal(plan.candidate.volume, tc.vol);
    assert.equal(plan.candidate.phase, tc.phase, tc.id + ' 命中分支须为 ' + tc.phase);
    assert.equal(plan.hook0801, true);
    assert.ok(plan.candidate.brief && plan.candidate.brief.length >= 45, tc.id + ' 须返回完整密封起笔简报');

    // 验证实际生成管线将简报写入近端台账上半区且无剧透/无禁词
    s.sm.stageTurnHooks({ preferEventId: tc.preferRaw || tc.id });
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const ledger = _promptText(s.extensionPrompts);
    assert.ok(ledger.includes(plan.candidate.brief), tc.id + ' 起笔简报须注入近端台账');
    assert.equal(BANNED_WORDS_RE.exec(ledger), null);
    s.hostBus.emit('GENERATION_ENDED');

    if (idx === 0) {
      assert.equal(plan.catalogMeta.length, 28, '传 volume:1 + includeCatalogMeta 须返回该卷 28 条只读元信息');
      const allMeta = s.sm.previewTurnEvents({ includeCatalogMeta: true }).catalogMeta;
      assert.equal(allMeta.length, 60, '未传 volume 时 includeCatalogMeta 须返回全部 60 条只读元信息');
      assert.equal(allMeta.some(m => m.brief !== undefined), false, '只读元信息严禁夹带明文简报');
      // 校验 '3' / '03' 均能正确归一到 'e03'
      s.sm.recordOpportunity(f2, { id: 'e03', realm: 'r2', flags: { hasOldNotebook: true } });
      assert.equal(s.sm.previewTurnEvents({ preferEventId: '3' }).candidate.id, 'e03');
      assert.equal(s.sm.previewTurnEvents({ preferEventId: '03' }).candidate.id, 'e03');
    }
    s.sm.stop();
  }
  const scenes = [
    {"id": "e01", "act": 1, "cast": ["c1"], "loc": "驿镇·主街", "text": "妮丝，摊主刚才问我这留影术是谁想出来的。"},
    {"id": "e29", "act": 1, "cast": ["c1"], "loc": "旅店大堂", "text": "妮丝，咱们吃过早饭再退房吧。"},
    {"id": "e31", "act": 1, "cast": ["c1", "c2"], "loc": "镇上庆典", "text": "伊丝娜，妮丝说想逛灯会。"},
    {"id": "e125", "act": 1, "cast": ["c1", "c2", "c3"], "loc": "驿镇早市", "text": "妮丝，咱们一起去逛摊？"},
    {"id": "e194", "act": 1, "cast": ["c1"], "loc": "霜叶谷·松林空地", "text": "妮丝，沿着脚印走走吧。"},
    {"id": "e195", "act": 1, "cast": ["c1"], "loc": "霜叶谷·冰湖畔", "text": "妮丝，咱们在这儿歇歇脚。"},
    {"id": "e196", "act": 2, "cast": ["c1"], "loc": "七号房间", "text": "妮丝，窗外有什么好看的？"},
    {"id": "e197", "act": 2, "cast": ["c1"], "loc": "七号房间", "text": "妮丝，我在这儿陪你坐坐。"},
    {"id": "e185", "act": 1, "cast": ["c1"], "loc": "霜叶谷·松林空地", "text": "妮丝，我们再试一次？"},
    {"id": "e186", "act": 1, "cast": ["c1"], "loc": "霜叶谷·冰湖畔", "text": "妮丝，咱们再看看这张合照。"},
    {"id": "e187", "act": 1, "cast": ["c1"], "loc": "石木旅店大堂", "text": "妮丝，过来烤烤火吧。"},
    {"id": "e188", "act": 1, "cast": ["c1"], "loc": "谷口驿镇·早市", "text": "妮丝，陪我在面包摊前看看。"},
    {"id": "e189", "act": 1, "cast": ["c1"], "loc": "旅店二楼客房", "text": "妮丝，给我讲讲晶片的用法？"},
    {"id": "e05", "act": 1, "cast": ["c2"], "loc": "谷口驿镇·主街", "text": "伊丝娜，瞧那间空铺子。"},
    {"id": "e10", "act": 1, "cast": ["c3"], "loc": "家中", "text": "奥罗拉，刚才挑布还剩下多少？"},
    {"id": "e13", "act": 1, "cast": ["c4"], "loc": "驿镇·烤饼店", "text": "师傅，尝尝这块蜂蜜烤饼？"},
    {"id": "e190", "act": 2, "cast": ["c1"], "loc": "圣白桦特护区·七号房间", "text": "妮丝，等会儿查房你想问什么？"},
    {"id": "e191", "act": 2, "cast": ["c1"], "loc": "七号房间", "text": "妮丝，今天想听我讲个什么故事？"},
    {"id": "e192", "act": 2, "cast": ["c1"], "loc": "七号房间", "text": "妮丝，要不要一起做道题？"},
    {"id": "e04", "act": 2, "cast": ["c1"], "loc": "七号房间", "text": "妮丝，我去给你买盒牛奶吧。"},
    {"id": "e35", "act": 2, "cast": ["c1"], "loc": "第七特护病房", "text": "妮丝，来玩会儿扑克牌？"},
    {"id": "e22", "act": 2, "cast": ["c1", "c4"], "loc": "七号房间", "text": "妮丝，古兰教授也在，想不想考考老师？"},
    {"id": "e193", "act": 2, "cast": ["c3"], "loc": "特护区·休息室", "text": "奥罗拉，坐下来喝杯茶吧。"},
    {"id": "e08", "act": 2, "cast": ["c2"], "loc": "下班路上·公交车内", "text": "伊丝娜，下夜班还和我坐同一班车啊。"},
  ];
  assert.equal(scenes.length + POSITIVE_CASES.length, catalog.length);
  for (const tc of scenes) {
    const s = _bootV08Session(liveCard, 'scene_' + tc.id);
    const reply = tc.id === 'e185' ? '这次试拍没能拍成。' : tc.id === 'e186' ? '两人并肩的画面稳稳封存进了晶片。' : '大家坐下来歇了歇。';
    const f = s.pushTurn('稍等片刻。', reply);
    const route = { act: tc.act, realm: 'r' + tc.act, present: tc.cast, phase: '' };
    s.sm.applyRouteTransition(f, route);
    const q = { userText: tc.text, preferEventId: tc.id };
    const preview = extra => s.sm.previewTurnEvents(Object.assign({}, q, extra)).candidate;
    s.sm.applyPatch(f, { locationText: '异地' });
    assert.equal(preview(), null, tc.id + ' 地点不符');
    s.sm.applyPatch(f, { locationText: tc.loc });
    assert.equal(preview({ userText: '你好' }), null);
    assert.equal(preview({ userText: '先别。' + tc.text }), null);
    assert.equal(preview({ refused: true }), null);
    assert.equal(preview({ history: [{role:'user',content:tc.text},{role:'assistant',content:'好'},{role:'user',content:tc.text}] }), null);
    s.sm.applyRouteTransition(f, { present: tc.cast.slice(0, -1) });
    assert.equal(preview(), null, tc.id + ' 有人不在场');
    s.sm.applyRouteTransition(f, { act: tc.act + 2, present: tc.cast });
    assert.equal(preview(), null, tc.id + ' 幕次不符');
    if (tc.act === 2) {
      s.sm.applyRouteTransition(f, Object.assign({}, route, { phase: 'a2_init' }));
      assert.equal(preview(), null, tc.id + ' 让位给初见');
    }
    s.sm.applyRouteTransition(f, route);
    if (tc.id === 'e187') {
      s.sm.applyRouteTransition(f, { present: null });
      const history = [{role:'assistant',content:'妮丝：[笑]“烤会儿火吧。”她在壁炉旁坐下。'}, {role:'user',content:'继续'}];
      assert.equal(preview({ history, userText:'继续' }).id, 'e187');
      history[0].content = '有人说妮丝喜欢壁炉。';
      assert.equal(preview({ history, userText:'继续' }), null);
      history[0].content = '妮丝：我累了，不想烤火了。';
      assert.equal(preview({ history, userText:'继续' }), null);
      s.sm.applyRouteTransition(f, route);
    }
    if (tc.id === 'e35') {
      assert.equal(preview({userText:'有点无聊，玩点什么？'}).id, tc.id);
      assert.equal(preview({userText:'我不想打牌。'}), null);
    }
    if (tc.id === 'e185') assert.equal(preview({preferEventId:'e186',userText:'再看看合照'}), null);
    if (tc.id === 'e186') assert.equal(preview({preferEventId:'e185',userText:'再试一次'}), null);
    const hit = s.sm.previewTurnEvents({userText: tc.text}).candidate;
    assert.equal(hit && hit.id, tc.id, '自动命中 ' + tc.id);
    assert.equal(hit.phase, 'scene');
    s.context.chat.push({name:'旅人',is_user:true,mes:tc.text});
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const ledger = _promptText(s.extensionPrompts);
    assert.ok(ledger.includes(hit.brief), tc.id + ' 自动注入');
    for (const other of catalog) if (other.cue && other.id !== tc.id) assert.ok(!ledger.includes(other.brief));
    s.hostBus.emit('GENERATION_ENDED');
    s.sm.recordOpportunity(f, { id:tc.id, realm:route.realm, progress:'done' });
    assert.equal(preview(), null, tc.id + ' 已完成');
    s.sm.stop();
  }
  // 模拟真实多轮。哪怕模型略过上次起笔，也只短暂避让，不能写入已发生。
  {
    const s = _bootV08Session(liveCard, 'scene_cooldown');
    const f = s.pushTurn('等一等。', '妮丝：我们在这里坐坐吧。');
    s.sm.applyRouteTransition(f,{act:2,realm:'r2',phase:'',present:['c1']});
    s.sm.applyPatch(f,{locationText:'七号房间'});
    const ids=[];
    for (let i=0;i<7;i++) {
      s.context.chat.push({name:'旅人',is_user:true,mes:'继续'});
      s.hostBus.emit('GENERATION_STARTED','normal',{},false);
      const ledger=_promptText(s.extensionPrompts);
      const offered=catalog.filter(c=>c.cue && ledger.includes(c.brief));
      assert.ok(offered.length<=1);
      ids.push(offered.length ? offered[0].id : '');
      s.hostBus.emit('GENERATION_ENDED');
      s.context.chat.push({name:'妮丝',is_user:false,mes:'妮丝：我在听。',swipe_id:0,variables:[]});
      s.hostBus.emit('MESSAGE_RECEIVED',s.context.chat.length-1);
    }
    assert.ok(ids[0] && !ids[1] && !ids[2]);
    assert.ok(ids.filter(Boolean).length>=2);
    assert.equal(new Set(ids.filter(Boolean)).size,ids.filter(Boolean).length);
    assert.equal(s.sm.getFloorState(s.context.chat.length-1, true)._events.opportunities.length,0);
    s.sm.stop();
  }
  console.log('增补 24 则自动命中、近端台账、错幕、地点、缺席、拒绝、重入与初见保护通过');
  console.log('2/10 原有 36 则代表事件（每卷 6 则）正例触发、近端台账投喂、数字编号归一与只读元信息校验通过');

  // ── 组 3：场域错配、幕次未到与人物不在场守卫（_isCharExcluded）反例拦截 ──
  {
    const s = _bootV08Session(liveCard, 'v08_neg_stage_cast');
    const f2 = s.pushTurn('沿着山路走。', '雪松间风声轻缓。');

    // (a) 场域错配：r2 专属事件（e53 / e74 / e95 / e114 / e138 / e162 / e180）在 r1 全部拦截
    s.sm.applyRouteTransition(f2, { act: 5, realm: 'r1' });
    s.sm.recordOpportunity(f2, { id: 'e53', realm: 'r2', flags: { priorEntrust: true } });
    s.sm.recordOpportunity(f2, { id: 'e114', realm: 'r2', flags: { c2OffShift: true } });
    s.sm.recordOpportunity(f2, { id: 'e162', realm: 'r2', flags: { c1ToldPlan: true, sameDayConflict: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e53' }).candidate, null, 'r2 事件 e53 在 r1 必须被拦截');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e114' }).candidate, null, 'r2 事件 e114 在 r1 必须被拦截');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e162' }).candidate, null, 'r2 事件 e162 在 r1 必须被拦截');

    // (b) 幕次未到：e147 / e161 须 act>=4，e179 / e180 须 act>=5
    s.sm.applyRouteTransition(f2, { act: 1, realm: 'r1' });
    s.sm.recordOpportunity(f2, { id: 'e147', realm: 'r1', flags: { academyInvite: true, c4DeclinedForC1: true } });
    s.sm.recordOpportunity(f2, { id: 'e161', realm: 'r1', flags: { priorSpellSlip: true, c2CoveredBefore: true, newDemoInvite: true } });
    s.sm.recordOpportunity(f2, { id: 'e179', realm: 'r1', flags: { c1AwareR1: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e147' }).candidate, null, 'e147 在 Act 1 不得提前触发');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e161' }).candidate, null, 'e161 在 Act 1 不得提前触发');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e179' }).candidate, null, 'e179 在 Act 1 不得提前触发');
    s.sm.applyRouteTransition(f2, { act: 4, realm: 'r1' });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e179' }).candidate, null, 'e179 在 Act 4 仍须拦截（须 Act>=5）');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e147' }).candidate.id, 'e147', '进入 Act 4 后 e147 合法放行');

    // (c) 人物不在场守卫（_isCharExcluded）：缺任意必需角色即硬拦截
    s.sm.recordOpportunity(f2, { id: 'e73', realm: 'r1', flags: { rainyGroupNight: true } });
    s.sm.recordOpportunity(f2, { id: 'e119', realm: 'r1', flags: { coatTailoring: true } });
    s.sm.recordOpportunity(f2, { id: 'e150', realm: 'r1', flags: { publicLedgerDispute: true } });
    s.sm.applyRouteTransition(f2, { present: ['c1', 'c2', 'c3'] }); // 缺 c4
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e73' }).candidate, null, 'e73 缺 c4 在场必须拦截');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e147' }).candidate, null, 'e147 缺 c4 在场必须拦截');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e150' }).candidate, null, 'e150 缺 c4 在场必须拦截');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e119' }).candidate.id, 'e119', 'c2/c3 在场时 e119 正常放行');
    s.sm.applyRouteTransition(f2, { present: ['c1', 'c2'] }); // 缺 c3
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e119' }).candidate, null, 'e119 缺 c3 在场必须拦截');

    // (d) 切到 r2 后，r1 专属事件全部拦截，且 e180 在 Act 4 拦截
    s.sm.applyRouteTransition(f2, { act: 4, realm: 'r2', present: null });
    s.sm.recordOpportunity(f2, { id: 'e180', realm: 'r2', flags: { c1AwareR2: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e47' }).candidate, null, 'r1 事件 e47 在 r2 必须拦截');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e180' }).candidate, null, 'e180 在 Act 4 不得触发（须 Act>=5）');
    s.sm.stop();
  }
  console.log('3/10 场域错配、幕次下限与人物在场守卫（_isCharExcluded）反例拦截通过');

  // ── 组 4：第 2、3 卷恋爱前提拦截、双侧恋爱不跨界串通、bondEvents 实证采信与 e94/e107 家人双轨 ──
  {
    const s = _bootV08Session(liveCard, 'v08_neg_romance');
    const f2 = s.pushTurn('我答应你，以后作为恋人一起走下去。', '妮丝眼睛一亮，轻轻点头：“好，那从今天起我们就是恋人啦！”');

    // (a) 未相恋时，e77 / e89 / e101 全部拦截
    s.sm.recordOpportunity(f2, { id: 'e77', realm: 'r1', flags: { agreedPublic: true } });
    s.sm.recordOpportunity(f2, { id: 'e89', realm: 'r1', flags: { festivalAgreed: true } });
    s.sm.recordOpportunity(f2, { id: 'e101', realm: 'r1', flags: { twoPriorRequests: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e77' }).candidate, null, '未确认与 c1 相恋时严禁触发 e77 公开恋情');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e89' }).candidate, null, '未确认与 c1 相恋时严禁触发 e89 恋爱约会');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e101' }).candidate, null, '未确认与 c3 相恋时严禁触发 e101 恋爱约会');

    // 通过当楼原文实证 bondEvents 确认与 c1 在 r1 相恋 -> e77 与 e89 自动放行，e101 仍因 c3 未相恋被拦
    const pairOk = s.sm.applyPatch(f2, {
      bondEvents: [{
        who: 'c1', kind: '相恋', at: f2, swipe: 0,
        player: '我答应你，以后作为恋人一起走下去',
        partner: '那从今天起我们就是恋人啦',
        source: s.context.chat[f2].mes
      }]
    });
    assert.equal(pairOk.ok, true);
    assert.equal(s.sm.getEffectiveState().bondEvents[0].realm, 'r1', '新落盘结缘记录须自动标注来源场域 r1');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e77' }).candidate.id, 'e77', 'bondEvents 原文确认相恋后 e77 合法放行');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e89' }).candidate.id, 'e89', 'bondEvents 原文确认相恋后 e89 合法放行');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e101' }).candidate, null, 'c1 相恋不得放行 c3 恋爱事件 e101');

    // 转场收尾当楼（closing:true, fromRealm:'r1', _realm:'r2'）仍按有效场域 r1 判定，不得误失 e89 资格
    s.sm.applyRouteTransition(f2, { act: 2, realm: 'r2', closing: true, fromRealm: 'r1' });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e89' }).candidate.id, 'e89', 'r1 转场收尾当楼须沿用有效场域 r1 保留 e89 资格');
    // 即使经纯 applyRouteTransition 直接切至 r2（未清空 bondEvents），带 r1 场域标记的结缘绝不串通解锁 r2 的 e94
    const f3 = s.pushTurn('直接切场域边界检验。', '窗外天色微凉。');
    s.sm.applyRouteTransition(f3, { act: 2, realm: 'r2' });
    s.sm.recordOpportunity(f3, { id: 'e94', realm: 'r2', flags: { hasOldNotebook: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e94' }).candidate, null, '经纯 applyRouteTransition 切至 r2 后，r1 结缘严禁串通放行 r2 的 e94');
    // 切回 r1 继续检验 e107
    s.sm.applyRouteTransition(f3, { act: 1, realm: 'r1' });
    s.sm.recordOpportunity(f3, { id: 'e107', realm: 'r1', flags: {} });

    // (b) e107 在未相恋且未设 familyMode 时拦截；显式 familyMode 走家人学手艺分支（不含恋人称呼）
    s.sm.applyPatch(f3, { locationText: '青石镇·陶艺手工作坊' });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e107' }).candidate, null, 'e107 未确认相恋且未启家人同游时不得触发');
    s.sm.recordOpportunity(f3, { id: 'e107', realm: 'r1', flags: { familyMode: true } });
    const hit107Fam = s.sm.previewTurnEvents({ preferEventId: 'e107' });
    assert.equal(hit107Fam.candidate.phase, 'family_pottery');
    assert.match(hit107Fam.candidate.brief, /按同行家人与长辈日常相处留白/);

    // (c) 切入第二幕 r2：r1 的 c1 恋情绝不跨界串通解锁 r2 的 e94 恋爱分支！未相恋且未复学拦截，familyMode+复学走家人接放学
    const f4 = s.pushTurn('进入第二幕。', '桌边放着那本停在十九岁深秋的旧演算本。');
    s.sm.runStoryAction(f4, 'enter_act2', { closing: false });
    s.sm.recordOpportunity(f4, { id: 'e94', realm: 'r2', flags: { hasOldNotebook: true } });
    s.sm.recordOpportunity(f4, { id: 'e95', realm: 'r2', flags: { differentShifts: true } });
    s.sm.recordOpportunity(f4, { id: 'e108', realm: 'r2', flags: { moviePlan: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e94' }).candidate, null, 'r1 恋情不得跨界解锁 r2 的 e94 恋爱分支');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e95' }).candidate, null, '未确认与 c2 相恋时拦截 e95');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e108' }).candidate, null, '未确认与 c4 相恋时拦截 e108');
    s.sm.recordOpportunity(f4, { id: 'e94', realm: 'r2', flags: { hasOldNotebook: true, familyMode: true, returnedToSchool: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e94' }).candidate.phase, 'family_pickup', 'e94 亲情复学分支只写接放学');
    s.sm.stop();
  }
  console.log('4/10 第 2、3 卷相恋前提拦截、跨场域恋情隔离、bondEvents 采信与 e94/e107 亲情双轨校验通过');

  // ── 组 5：互斥组 53/146 双向去重 + 54/79 联动与 79 独立成立 ──
  {
    // (a) e53 先占位 -> e146 被互斥组严格拦截
    const s1 = _bootV08Session(liveCard, 'v08_mutex_53_blocks_146');
    const f2 = s1.pushTurn('聊起从前的托付。', '奥罗拉合上手里的书。');
    s1.sm.applyRouteTransition(f2, { act: 2, realm: 'r2' });
    s1.sm.recordOpportunity(f2, { id: 'e53', realm: 'r2', topicKey: 'reclaim_entrust', presetIds: ['e53'], progress: 'active', flags: { priorEntrust: true } });
    assert.equal(s1.sm.previewTurnEvents({ preferEventId: 'e53' }).candidate.id, 'e53');
    // 即使同时具备 e146 全部记忆前情，只要 e53 已在互斥组占位，e146 必被硬拦截
    s1.sm.recordMemory(f2, { id: 'c1_entrusted_c3_r2', topic: 'c1_entrusted_c3_r2', text: '病重时曾把哥哥托付给奥罗拉', actors: ['c1', 'c3'] });
    s1.sm.recordMemory(f2, { id: 'c1_c3_mutual_aware_r2', topic: 'c1_c3_mutual_aware_r2', text: '两人互相知晓彼此心意', actors: ['c1', 'c3'] });
    assert.equal(s1.sm.previewTurnEvents({ preferEventId: 'e146' }).candidate, null, '互斥组：e53 已发生/进行中时严禁再触发 e146');
    s1.sm.stop();

    // (a2) withdrawn 与 blockFlags 互斥边界：e53 withdrawn 既不触发自身也不锁死 e146；e53 被 heavyTone 拦住时亦不与 e146 形成双向死锁
    const sEdge = _bootV08Session(liveCard, 'v08_mutex_withdrawn_blockflags');
    const fe = sEdge.pushTurn('复核托付边界。', '窗边静悄悄的。');
    sEdge.sm.applyRouteTransition(fe, { act: 2, realm: 'r2' });
    sEdge.sm.recordMemory(fe, { id: 'c1_entrusted_c3_r2', topic: 'c1_entrusted_c3_r2', text: '病重时曾托付给奥罗拉', actors: ['c1', 'c3'] });
    sEdge.sm.recordMemory(fe, { id: 'c1_c3_mutual_aware_r2', topic: 'c1_c3_mutual_aware_r2', text: '两人互知心意', actors: ['c1', 'c3'] });
    sEdge.sm.recordOpportunity(fe, { id: 'e53', realm: 'r2', topicKey: 'reclaim_entrust', request: 'withdrawn', progress: 'active', flags: { priorEntrust: true } });
    assert.equal(sEdge.sm.previewTurnEvents({ preferEventId: 'e53' }).candidate, null, 'request=withdrawn 不得触发 e53');
    assert.equal(sEdge.sm.previewTurnEvents({ preferEventId: 'e146' }).candidate.id, 'e146', 'e53 withdrawn 不得误锁互斥兄弟 e146');
    sEdge.sm.recordOpportunity(fe, { id: 'e53', realm: 'r2', topicKey: 'reclaim_entrust', request: 'open', progress: 'active', flags: { priorEntrust: true, heavyTone: true } });
    assert.equal(sEdge.sm.previewTurnEvents({ preferEventId: 'e53' }).candidate, null, 'e53 命中自身 blockFlags.heavyTone 须被拦截');
    assert.equal(sEdge.sm.previewTurnEvents({ preferEventId: 'e146' }).candidate.id, 'e146', '未完成且被自身 blockFlags 拦截的 e53 不得死锁互斥兄弟 e146');
    // candidate 状态的 e54 尚未发生，e74 不得误走 with_dress_note
    sEdge.sm.recordOpportunity(fe, { id: 'e54', realm: 'r2', topicKey: 'dress_pick', progress: 'candidate' });
    sEdge.sm.recordOpportunity(fe, { id: 'e74', realm: 'r2', topicKey: 'ten_char_note_game', flags: { offDutyNightTalk: true } });
    assert.equal(sEdge.sm.previewTurnEvents({ preferEventId: 'e74' }).candidate.phase, 'plain_note', 'e54 为 candidate 尚未发生时 e74 不得误引挑裙细节');
    sEdge.sm.stop();

    // (b) 反向：e146 先占位 -> e53 被互斥组严格拦截
    const s2 = _bootV08Session(liveCard, 'v08_mutex_146_blocks_53');
    const f2b = s2.pushTurn('聊起从前的托付。', '妮丝这次没有笑。');
    s2.sm.applyRouteTransition(f2b, { act: 2, realm: 'r2' });
    s2.sm.recordOpportunity(f2b, { id: 'e146', realm: 'r2', topicKey: 'reclaim_entrust', presetIds: ['e146'], progress: 'done', flags: { priorEntrust: true, mutualFeelingsKnown: true } });
    s2.sm.recordMemory(f2b, { id: 'c1_entrusted_c3_r2', topic: 'c1_entrusted_c3_r2', text: '病重时曾托付给奥罗拉', actors: ['c1', 'c3'] });
    assert.equal(s2.sm.previewTurnEvents({ preferEventId: 'e53' }).candidate, null, '互斥组：e146 已完成后严禁再触发 e53');
    assert.equal(s2.sm.previewTurnEvents({ preferEventId: 'e146' }).candidate, null, '已完成事件本身也不再重触发');

    // (c) 54/79 联动且 79 可独立：无 e54 走 plain，有 e54 worn_to_date 走 with_dress；同时核验新引擎下 e54 三态（knowsTarget/ambiguous/solo_bookshop）与 e61 双段转述
    s2.sm.recordOpportunity(f2b, { id: 'e54', realm: 'r2', topicKey: 'dress_pick', progress: 'active', knowsTarget: true });
    const known54 = s2.sm.previewTurnEvents({ preferEventId: 'e54' });
    assert.equal(known54.candidate.knowsTarget, true);
    assert.match(known54.candidate.brief, /略去揭晓包袱/);
    s2.sm.recordOpportunity(f2b, { id: 'e54', realm: 'r2', topicKey: 'dress_pick', progress: 'active', ambiguousInvite: true });
    assert.equal(s2.sm.previewTurnEvents({ preferEventId: 'e54' }).deferred.length, 1, '新目录器下 e54 存疑邀约须暂缓重复提示');
    s2.sm.recordOpportunity(f2b, { id: 'e54', realm: 'r2', topicKey: 'dress_pick', progress: 'bought', ambiguousInvite: false, flags: { dateMissed: true, wornToDate: false } });
    assert.equal(s2.sm.previewTurnEvents({ preferEventId: 'e54' }).candidate.phase, 'solo_bookshop');
    s2.sm.recordOpportunity(f2b, { id: 'e54', realm: 'r2', topicKey: 'dress_pick', progress: 'expired' });
    s2.sm.recordMemory(f2b, { id: 'pair_c3_r2', topic: 'pair_c3_r2', text: '与奥罗拉确认交往', actors: ['c3'] });
    s2.sm.recordMemory(f2b, { id: 'agree_tell_c1_c3_r2', topic: 'agree_tell_c1_c3_r2', text: '商量好向妮丝说明交往', actors: ['c3'] });
    const plain79 = s2.sm.previewTurnEvents({ preferEventId: 'e79' });
    assert.equal(plain79.candidate.phase, 'reveal_plain');
    assert.equal(plain79.candidate.withDressCallback, false);
    s2.sm.recordOpportunity(f2b, { id: 'e54', realm: 'r2', topicKey: 'dress_pick', progress: 'worn_to_date', flags: { wornToDate: true } });
    const dress79 = s2.sm.previewTurnEvents({ preferEventId: 'e79' });
    assert.equal(dress79.candidate.phase, 'reveal_with_dress');
    assert.equal(dress79.candidate.withDressCallback, true);
    // e61 第二段（r2_answer）在新目录器下须先有 r1Asked 且实际转述到 r2 才放行
    s2.sm.applyRouteTransition(f2b, { act: 4, realm: 'r2' });
    s2.sm.recordOpportunity(f2b, { id: 'e61', realm: 'r2', flags: { r1Asked: true, questionRelayedToR2: false } });
    assert.equal(s2.sm.previewTurnEvents({ preferEventId: 'e61' }).candidate, null, 'e61 未实际转述追问前不得触发 r2_answer');
    s2.sm.recordOpportunity(f2b, { id: 'e61', realm: 'r2', flags: { r1Asked: true, questionRelayedToR2: true } });
    assert.equal(s2.sm.previewTurnEvents({ preferEventId: 'e61' }).candidate.phase, 'r2_answer');
    s2.sm.stop();
  }
  console.log('5/10 互斥组 53/146 双向去重与 54/79 联动兼独立触发校验通过');

  // ── 组 6：前置串联 73→85、74→86、138→160、161/181 防无据推断争执、守夜余波知情与细节护栏 ──
  {
    const s = _bootV08Session(liveCard, 'v08_chains_aftermath');
    const f2 = s.pushTurn('旅店夜话与早饭。', '众人各自落座。');

    // (a) 73 → 85：未完成 73 前，即便标记 sharedVoteGame 也严禁触发 85
    s.sm.recordOpportunity(f2, { id: 'e85', realm: 'r1', flags: { sharedVoteGame: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e85' }).candidate, null, '前置链拦截：未完成 e73 不得触发 e85');
    s.sm.recordOpportunity(f2, { id: 'e73', realm: 'r1', progress: 'done', flags: { rainyGroupNight: true, played: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e85' }).candidate.id, 'e85', 'e73 完成后 e85 合法放行');

    // (b) 161 / 181 禁无据推断争执：普通晚饭不触发 e181；有小别扭无 e161 仅走 light_tiff（且 c3 不在场时简报不指名奥罗拉）；e161 完成后且 Act>=4 才走 after_161_heavy
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e181' }).candidate, null, '无任何别扭前情的普通晚饭严禁触发 e181');
    s.sm.applyRouteTransition(f2, { present: ['c1', 'c2'] });
    s.sm.recordOpportunity(f2, { id: 'e181', realm: 'r1', flags: { unresolvedFriction: true } });
    const light181 = s.sm.previewTurnEvents({ preferEventId: 'e181' });
    assert.equal(light181.candidate.phase, 'light_tiff', '未发生 e161 时 e181 仅走轻巧拌嘴分支，绝不无据推断严重争执');
    assert.match(light181.candidate.brief, /不凭空推断此前发生过更重的争执/);
    assert.doesNotMatch(light181.candidate.brief, /奥罗拉/, 'c3 不在场时 e181 轻拌嘴简报不得指名奥罗拉出场');
    s.sm.applyRouteTransition(f2, { present: null });

    // e161 缺任一项前情均被拦截；补齐并在 Act 4 完成后，e181 升级为 after_161_heavy
    s.sm.applyRouteTransition(f2, { act: 4, realm: 'r1' });
    s.sm.recordOpportunity(f2, { id: 'e161', realm: 'r1', flags: { priorSpellSlip: true, newDemoInvite: true } }); // 缺 c2CoveredBefore
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e161' }).candidate, null, 'e161 缺解围前情不得触发');
    s.sm.recordOpportunity(f2, { id: 'e161', realm: 'r1', progress: 'done', flags: { priorSpellSlip: true, c2CoveredBefore: true, newDemoInvite: true } });
    const heavy181 = s.sm.previewTurnEvents({ preferEventId: 'e181' });
    assert.equal(heavy181.candidate.phase, 'after_161_heavy', 'e161 确已发生后 e181 才开放重话余波分支');

    // (c) e147 仅表担忧（concernOnly）反例 & e119 坠子知情拆分
    s.sm.recordOpportunity(f2, { id: 'e147', realm: 'r1', flags: { academyInvite: true, c4DeclinedForC1: true, concernOnly: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e147' }).candidate, null, 'e147 仅表达担忧而未擅自代答时严禁触发');
    s.sm.recordOpportunity(f2, { id: 'e119', realm: 'r1', flags: { coatTailoring: true } });
    const hit119Plain = s.sm.previewTurnEvents({ preferEventId: 'e119' });
    assert.equal(hit119Plain.candidate.phase, 'small_item_pocket', '奥罗拉不知坠子时 e119 不得提前剧透坠子');
    assert.doesNotMatch(hit119Plain.candidate.brief, /坠子/);

    // (d) 第 6 卷余波 e179：联动 sm_story.c1Aware.r1（未告知妮丝时即便 Act 5 也硬拦截，告知后放行）
    const f4 = s.pushTurn('查证线索。', '第五幕线索汇齐。');
    s.sm.runStoryAction(f4, 'act5_reveal', { unlockShift: true });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e179' }).candidate, null, 'Act 5 当地妮丝尚不知情时不得触发 e179');
    s.sm.runStoryAction(f4, 'record_clue', { side: 'r1', level: 'verified', revealsCore: true, informC1: true, note: 'r1 妮丝得知全部真相' });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e179' }).candidate.phase, 'general_aspiration', 'sm_story 标记 c1Aware.r1 后 e179 自动解锁');

    // (e) 切至 r2：测试 74 → 86、138 → 160、e162 不知日期分支、以及 e180 已表态 vs 轻版本分支
    const f6 = s.pushTurn('夜里凝神。', '来到熟悉房间。');
    s.sm.applyRouteTransition(f6, { act: 5, realm: 'r2' });
    s.sm.recordOpportunity(f6, { id: 'e86', realm: 'r2', flags: { sharedNotes: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e86' }).candidate, null, '前置链拦截：未完成 e74 不得触发 e86');
    s.sm.recordOpportunity(f6, { id: 'e74', realm: 'r2', progress: 'done', flags: { offDutyNightTalk: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e86' }).candidate.phase, 'guess_round2', 'e74 完成后 e86 放行');

    s.sm.recordOpportunity(f6, { id: 'e160', realm: 'r2', flags: { newCollabChance: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e160' }).candidate, null, '前置链拦截：无 e138 或相似旧事不得触发 e160');
    s.sm.recordOpportunity(f6, { id: 'e138', realm: 'r2', progress: 'done', flags: { priorGroupProject: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e160' }).candidate.id, 'e160', 'e138 完成后 e160 放行');

    s.sm.recordOpportunity(f6, { id: 'e162', realm: 'r2', flags: { c1ToldPlan: true, sameDayConflict: true, c3KnewExactDate: false } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e162' }).candidate.phase, 'unknowing_date', '奥罗拉不知具体日期时须走误会反问分支');

    // e180：未告知真相但开 lightTiredMode 走轻版本；告知真相且玩家已主动表态走 already_offered；已由玩家完成交接或已断联后均严禁触发犹豫/交接分支
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e180' }).candidate, null, 'e180 无知情且无轻版本前提时拦截');
    s.sm.recordOpportunity(f6, { id: 'e180', realm: 'r2', flags: { lightTiredMode: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e180' }).candidate.phase, 'light_tired');
    s.sm.recordOpportunity(f6, { id: 'e180', realm: 'r2', flags: { lightTiredMode: false, c1AwareR2: true, userAlreadyOffered: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e180' }).candidate.phase, 'already_offered', '玩家已主动表态接手时不得责问怎么还不开口');
    s.sm.recordOpportunity(f6, { id: 'e180', realm: 'r2', flags: { lightTiredMode: false, c1AwareR2: true, userAlreadyOffered: false } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e180' }).candidate.phase, 'hesitating_ask');
    const handOk = s.sm.runStoryAction(f6, 'attempt_handover', { side: 'r2', toHolder: 'user', userWilling: true, partnerConsented: true, partnerAwake: true, takerAble: true });
    assert.equal(handOk.ok, true);
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e180' }).candidate, null, 'r2 已由玩家正式接手后严禁再触发 e180 犹豫分支');
    const f8 = s.pushTurn('断联检验。', '怀表只余准点走针声。');
    s.sm.applyRouteTransition(f8, { act: 6, realm: 'r2', settled: 2, unlinked: true });
    s.sm.recordOpportunity(f8, { id: 'e180', realm: 'r2', flags: { lightTiredMode: false, c1AwareR2: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e180' }).candidate, null, '已断联（unlinked=true）后严禁触发 e180 交接犹豫分支');
    s.sm.stop();
  }
  console.log('6/10 串联链 73→85/74→86/138→160、161/181 防无据推断、e179/e180 余波知情与细节护栏通过');

  // ── 组 7：换版撤回（MESSAGE_SWIPED）后互斥锁、前置链与重话余波均完整回退零残留 ──
  {
    const s = _bootV08Session(liveCard, 'v08_swipe_rollback');
    const f2 = s.pushTurn('夜深聊旧事。', '第二幕平稳推进。');
    s.sm.applyRouteTransition(f2, { act: 2, realm: 'r2' });
    s.sm.recordMemory(f2, { id: 'c1_entrusted_c3_r2', topic: 'c1_entrusted_c3_r2', text: '病重时曾托付给奥罗拉', actors: ['c1', 'c3'] });
    s.sm.recordMemory(f2, { id: 'c1_c3_mutual_aware_r2', topic: 'c1_c3_mutual_aware_r2', text: '互相知晓心意', actors: ['c1', 'c3'] });

    // 在第 4 楼 swipe 0 触发并记录 e53（锁死 e146）及 e74 完成（放行 e86）
    const f4 = s.pushTurn('妮丝半开玩笑开口。', '第4楼版本0：走了 e53 与 e74。');
    s.sm.recordOpportunity(f4, { id: 'e53', realm: 'r2', topicKey: 'reclaim_entrust', presetIds: ['e53'], progress: 'done', flags: { priorEntrust: true } });
    s.sm.recordOpportunity(f4, { id: 'e74', realm: 'r2', progress: 'done', flags: { offDutyNightTalk: true } });
    s.sm.recordOpportunity(f4, { id: 'e86', realm: 'r2', flags: { sharedNotes: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e146' }).candidate, null, 'swipe 0 下 e53 已锁死 e146');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e86' }).candidate.id, 'e86', 'swipe 0 下 e74 已解锁 e86');

    // 换版至第 4 楼 swipe 1（未发生 e53 也未玩 e74）：e146 自动解封、e86 自动收回、无任何旧版残留！
    const msg4 = s.context.chat[f4];
    msg4.swipes.push('第4楼版本1：只是各自安安静静喝了杯热牛奶。');
    msg4.swipe_id = 1;
    msg4.mes = msg4.swipes[1];
    s.hostBus.emit('MESSAGE_SWIPED', f4);
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e146' }).candidate.id, 'e146', '换版撤回 e53 后互斥组自动解除，e146 重新可选');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e86' }).candidate, null, '换版撤回 e74 后前置链自动收回，e86 不得残留');

    // 切回 swipe 0：原分支状态无损恢复
    msg4.swipe_id = 0;
    msg4.mes = msg4.swipes[0];
    s.hostBus.emit('MESSAGE_SWIPED', f4);
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e146' }).candidate, null);
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e86' }).candidate.id, 'e86');
    s.sm.stop();
  }
  console.log('7/10 换版撤回（MESSAGE_SWIPED）互斥锁、前置链与分支恢复零残留校验通过');

  // ── 组 8（真机修复 S1）：{{user}} 宏替换为「瑾岐橘」+ CRLF + 浪潮 eventData.tools（wave_context_reference）r1 静态块全量剥离 ──
  {
    const s = _bootV08Session(liveCard, 'v08_s1_macro_tools');
    assert.equal(s.sm.version, compiled.version, 'sm_adapter 运行时版本号须与构建版本一致');
    const f2 = s.pushTurn('切入第二幕。', '窗边透进深秋微光。');
    s.sm.runStoryAction(f2, 'enter_act2', { closing: false });

    const r1Statics = pack.rawPack.staticEntries.filter(function (e) { return e.realmScope === 'r1'; });
    const r1Lead = r1Statics.find(function (e) { return e.content.indexOf('二阶正规法师') >= 0; });
    const r1Valley = r1Statics.find(function (e) { return e.content.indexOf('霜叶谷坐落在北境群山怀抱里') >= 0; });
    const r1World = r1Statics.find(function (e) { return e.content.indexOf('这片大陆自北向南') >= 0; });
    const r2LeadDyn = pack.rawPack.dynamicEntries.find(function (e) { return e.realm === 'r2' && e.content.indexOf('因病休学中的大学数理系优等生') >= 0; });
    const r2WardDyn = pack.rawPack.dynamicEntries.find(function (e) { return e.realm === 'r2' && e.content.indexOf('第七特护病房位于圣白桦特护住院楼') >= 0; });
    assert.ok(r1Lead && r1Valley && r1World && r2LeadDyn && r2WardDyn);

    const expandDemo = function (raw) {
      return raw.replace(/\{\{user\}\}/gi, '瑾岐橘').replace(/\{\{char\}\}/gi, liveCard.data.name);
    };
    const r1LeadCRLF = expandDemo(r1Lead.content).replace(/\n/g, '\r\n');
    const r1ValleyWrapped = '[附记前缀] ' + expandDemo(r1Valley.content) + ' [收尾标注]';
    const r2LeadExp = expandDemo(r2LeadDyn.content);
    const r2WardExp = expandDemo(r2WardDyn.content);

    // 复刻 TT 酒馆 + 浪潮预设真实载荷：eventData.chat 与 eventData.tools[0]（wave_context_reference JSON 数组包装）同含宏替换后的 r1 静态块与 r2 正文拼接
    const embeddedWaveMsgs = [
      { role: 'system', content: r1LeadCRLF + '\n' + r2LeadExp },
      { role: 'system', content: r1ValleyWrapped + '\n' + r2WardExp },
      { role: 'system', content: expandDemo(r1World.content) },
      { role: 'user', content: '我在病床边坐下，把温水递给妮丝。' }
    ];
    const outgoingChat = [
      { role: 'system', content: '写作约定\n' + r1LeadCRLF + '\n' + r2LeadExp },
      { role: 'user', content: '请读取 wave_context_reference 工具说明回应。' }
    ];
    const outgoingTools = [
      {
        type: 'function',
        function: {
          name: 'wave_context_reference',
          description: '本轮续写资料，无需调用。\n' + JSON.stringify(embeddedWaveMsgs),
          parameters: { type: 'object', properties: { acknowledged: { type: 'boolean' } } }
        }
      },
      {
        type: 'function',
        function: {
          name: 'plain_context_helper',
          description: '补充上下文：\n' + expandDemo(r1World.content) + '\n保留说明尾行',
          parameters: { type: 'object', properties: {} }
        }
      }
    ];

    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    s.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outgoingChat, tools: outgoingTools, dryRun: false });
    const audit = s.sm.getPromptAudits().pop();
    assert.equal(audit.realm, 'r2');
    assert.equal(audit.suspendedLeakCount, 0, 'S1：r2 下 chat 与 tools 包装中的宏替换 r1 静态块须全部剥离归零');

    // 验证 tools[0] JSON 结构完好、r1 全部消失且 r2 正文完整保留
    assert.deepEqual(outgoingTools[0].function.parameters, { type: 'object', properties: { acknowledged: { type: 'boolean' } } }, '工具参数 JSON 结构不得受损');
    const desc0 = outgoingTools[0].function.description;
    const cleanedArr = JSON.parse(desc0.slice(desc0.indexOf('[{'), desc0.lastIndexOf('}]') + 2));
    const joinedToolsText = cleanedArr.map(function (m) { return m.content; }).join('\n');
    assert.equal(joinedToolsText.indexOf('二阶正规法师'), -1, 'wave_context_reference 内不得残留 r1 二阶正规法师档案');
    assert.equal(joinedToolsText.indexOf('霜叶谷坐落在北境群山怀抱里'), -1, 'wave_context_reference 内不得残留 r1 霜叶谷地点说明');
    assert.equal(joinedToolsText.indexOf('这片大陆自北向南'), -1, 'wave_context_reference 内不得残留 r1 大陆世界背景');
    assert.ok(joinedToolsText.indexOf('第七特护病房') >= 0 && joinedToolsText.indexOf('数理系优等生') >= 0, 'r2 正文须完整保留不得误伤');
    assert.equal(outgoingChat[0].content.indexOf('二阶正规法师'), -1, 'chat 内带 CRLF 的宏替换 r1 块亦须剥离');
    assert.ok(outgoingChat[0].content.indexOf('数理系优等生') >= 0);
    assert.equal(outgoingTools[1].function.description.indexOf('这片大陆自北向南'), -1, '纯文本工具说明中的 r1 静态块亦须剥离');
    assert.ok(outgoingTools[1].function.description.indexOf('保留说明尾行') >= 0);
    s.hostBus.emit('GENERATION_ENDED');
    s.sm.stop();
  }
  console.log('8/10 真机修复 S1（{{user}}宏替换「瑾岐橘」+ CRLF + 浪潮 eventData.tools 包装 r1 静态块剥离）通过');

  // ── 组 9（真机修复 S2）：无外部 MVU 宿主下 r2 期末速查与 <UpdateVariable> _.add/set('rmb') 自动结算闭环 ──
  {
    const s = _bootV08Session(liveCard, 'v08_s2_r2_rmb_mvu');
    // r1 第一幕：台账只现 silver、零 rmb/现代货币词；在 r1 尝试 _.add('rmb', -49) 须被场域隔离拦截
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const r1Ledger = _promptText(s.extensionPrompts);
    assert.match(r1Ledger, /_\.add\('silver', -40\)/);
    assert.doesNotMatch(r1Ledger, /_\.add\('rmb'|人民币|生活费|¥/);
    s.hostBus.emit('GENERATION_ENDED');

    const f1R1 = s.pushTurn('路边看看。', "一切如常。\n<UpdateVariable>\n_.add('rmb', -49);\n</UpdateVariable>");
    assert.equal(s.sm.getEconomySnapshot(f1R1).r2, null, 'r1 下误写 rmb 不得提前创建 r2 账目');
    assert.equal(s.sm.getEffectiveState().silver, 1200, 'r1 下误写 rmb 不得改动银币');

    // 切入 r2（默认 8600 元）：台账期末速查须自动注入密封解码的 _.add('rmb', -49) 提示行
    const f2 = s.pushTurn('切入第二幕。', '秋日清冷光线照在床头。');
    s.sm.runStoryAction(f2, 'enter_act2', { closing: false });
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const r2Ledger = _promptText(s.extensionPrompts);
    assert.match(r2Ledger, /个人生活费：8600 元/);
    assert.match(r2Ledger, /_\.add\('rmb', -49\)/, 'r2 期末速查须包含密封解码的 rmb 增减提示行');
    assert.doesNotMatch(r2Ledger, /_\.add\('silver'/, 'r2 期末速查严禁混入北境 silver 提示');
    s.hostBus.emit('GENERATION_ENDED');

    // 无外部 MVU：一条 r2 回复末尾带 _.add('rmb', -49) 自动将 8600 更新为 8551 并刷新 getEconomySummary & getUiOverlay
    const f4 = s.pushTurn('下楼买了鲜果和温水。', "提着鲜果回到房间。\n<UpdateVariable>\n_.add('rmb', -49);\n_.set('activity', '买完鲜果回房间陪妮丝');\n</UpdateVariable>");
    assert.equal(s.sm.getEconomySummary(f4).rmb, 8551, 'S2：无外部 MVU 下 _.add("rmb", -49) 须自动将 8600 结算为 8551');
    assert.equal(s.sm.getEconomySummary(f4).moneyText, '8551 元');
    assert.equal(s.sm.getUiOverlay(f4).economy.rmb, 8551);
    assert.equal(Object.keys(s.context.chat[f4].variables[0].stat_data).length, 14, '公开 stat_data 仍严守 14 字段契约，不泄露 rmb 根键');

    // 小数与单位后缀宽进解析 + 正数入账 + 直接 set + 超额防负债 + 重复令牌幂等防双扣
    const f6 = s.pushTurn('买杯热饮。', "刷码付了十二块五。\n<UpdateVariable>\n_.add('rmb', '-12.5元');\n</UpdateVariable>");
    assert.equal(s.sm.getEconomySummary(f6).rmb, 8538.5);
    const f8 = s.pushTurn('报销到账。', "收到一笔两百元补助。\n<UpdateVariable>\n_.add('rmb', 200);\n</UpdateVariable>");
    assert.equal(s.sm.getEconomySummary(f8).rmb, 8738.5);
    const f10 = s.pushTurn('核对余额。', "记账确认。\n<UpdateVariable>\n_.set('rmb', 8500);\n</UpdateVariable>");
    assert.equal(s.sm.getEconomySummary(f10).rmb, 8500);

    const overRes = s.sm.applyPatch(f10, { rmbDelta: -99999 }, { token: 'rmb_overdraft_1' });
    assert.equal(overRes.errors.some(function (e) { return e.code === 'ERR_INSUFFICIENT_FUNDS'; }), true, 'r2 余额不足须硬拦截不负债');
    assert.equal(s.sm.getEconomySummary(f10).rmb, 8500);
    const dup1 = s.sm.applyPatch(f10, { rmbDelta: -49 }, { token: 'rmb_dup_tok' });
    const dup2 = s.sm.applyPatch(f10, { rmbDelta: -49 }, { token: 'rmb_dup_tok' });
    assert.equal(dup1.applied, true);
    assert.equal(dup2.status, 'duplicate_ignored', '重复令牌严禁二次扣款');
    assert.equal(s.sm.getEconomySummary(f10).rmb, 8451);

    // 换版撤回：将 f4 切到未付款版，f4 余额自动回退为 8600
    s.context.chat[f4].swipes.push('逛了一圈只问了价钱，没有付款。');
    s.context.chat[f4].swipe_id = 1;
    s.context.chat[f4].mes = s.context.chat[f4].swipes[1];
    s.hostBus.emit('MESSAGE_SWIPED', f4);
    assert.equal(s.sm.getEconomySummary(f4).rmb, 8600, '换版至未付款分支须回退至 8600 元');
    s.sm.stop();
  }
  console.log('9/10 真机修复 S2（无外部 MVU 下 r2 期末速查 + _.add/set("rmb") 自动结算、防负债、幂等与换版撤回）通过');

  // ── 组 10（真机修复 S1-TT）：TT 酒馆 2.5.0 + 浪潮预设 CHAT_COMPLETION_SETTINGS_READY / GENERATE_AFTER_DATA / eventMakeLast 与小写事件名回退 ──
  {
    const sharedBus = new EventEmitter();
    const helperCalls = [];
    const lastHandlers = {};
    const r1Statics = pack.rawPack.staticEntries.filter(function (e) { return e.realmScope === 'r1'; });
    const r1Lead = r1Statics.find(function (e) { return e.content.indexOf('二阶正规法师') >= 0; });
    const r1Currency = r1Statics.find(function (e) { return e.content.indexOf('市井买卖通用金') >= 0; });
    const r1World = r1Statics.find(function (e) { return e.content.indexOf('这片大陆自北向南') >= 0; });
    const r2WardDyn = pack.rawPack.dynamicEntries.find(function (e) { return e.realm === 'r2' && e.content.indexOf('第七特护病房位于圣白桦特护住院楼') >= 0; });
    assert.ok(r1Lead && r1Currency && r1World && r2WardDyn, '须能定位 llm-api-1281 同构的 3 条 r1 静态块与 r2 病房条目');

    const expandDemo = function (raw) {
      return raw.replace(/\{\{user\}\}/gi, '瑾岐橘').replace(/\{\{char\}\}/gi, liveCard.data.name);
    };

    // 模拟 TT 酒馆共享总线 + 缺失 eventTypes（检验全大写自动回退小写 snake_case）+ eventMakeLast 末位调度队列
    const emitWithLast = function (evName) {
      const args = Array.prototype.slice.call(arguments, 1);
      sharedBus.emit.apply(sharedBus, [evName].concat(args));
      const lasts = lastHandlers[evName] ? lastHandlers[evName].slice() : [];
      for (let i = 0; i < lasts.length; i++) lasts[i].apply(null, args);
    };
    const chatsTT = [{
      name: liveCard.data.name, is_user: false, mes: liveCard.data.first_mes,
      swipes: [liveCard.data.first_mes], swipe_id: 0, variables: []
    }];
    const extPromptsTT = {};
    const ctxTT = {
      characterId: 0, chatId: 'v08_s1_tt_1281', name1: '瑾岐橘', name2: liveCard.data.name,
      chat: chatsTT, extensionPrompts: extPromptsTT,
      characters: [{ name: liveCard.data.name, data: { extensions: _clone(liveCard.data.extensions) } }],
      eventSource: sharedBus,
      eventTypes: { CHAT_CHANGED: 'chat_changed' }, // 故意缺失 SETTINGS_READY / GENERATE_AFTER_DATA / PROMPT_READY / GENERATION_STARTED
      setExtensionPrompt: function (k, v, pos, d, sc, r) {
        if (pos === -1 && !v) { delete extPromptsTT[k]; return; }
        extPromptsTT[k] = { value: v, position: pos, depth: d, scan: sc, role: r };
      },
      saveChatConditional: function () {}
    };
    const fakeWinTT = {
      SillyTavern: { getContext: function () { return ctxTT; } },
      TavernHelper: {
        getVariables: function (opt) {
          const m = chatsTT[opt.message_id], sw = m.swipe_id ?? 0;
          return _clone((m.variables && m.variables[sw]) || {});
        },
        replaceVariables: function (payload, opt) {
          const m = chatsTT[opt.message_id], sw = m.swipe_id ?? 0;
          if (!Array.isArray(m.variables)) m.variables = [];
          m.variables[sw] = _clone(payload);
        }
      },
      eventOn: function (ev, fn) {
        helperCalls.push({ kind: 'eventOn', ev: ev });
        sharedBus.on(ev, fn);
        return { stop: function () { sharedBus.removeListener(ev, fn); } };
      },
      eventMakeLast: function (ev, fn) {
        helperCalls.push({ kind: 'eventMakeLast', ev: ev });
        (lastHandlers[ev] = lastHandlers[ev] || []).push(fn);
        return { stop: function () { lastHandlers[ev] = (lastHandlers[ev] || []).filter(function (f) { return f !== fn; }); } };
      },
      localStorage: { getItem: function () { return null; }, setItem: function () {} },
      addEventListener: function () {}, setTimeout: setTimeout, clearTimeout: clearTimeout,
      CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; },
      dispatchEvent: function () {}
    };
    fakeWinTT.parent = fakeWinTT;
    fakeWinTT.document = {};

    vm.runInNewContext(liveCard.data.extensions.tavern_helper.scripts[1].content, {
      window: fakeWinTT, globalThis: fakeWinTT, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array
    });
    const smTT = fakeWinTT.__OKH_STATE__;

    // 校验 (c)：eventTypes 缺失时自动回退小写 snake_case，CHAT_COMPLETION_SETTINGS_READY 走 eventMakeLast，mag_variable_* 保持原样
    assert.ok(helperCalls.some(function (c) { return c.kind === 'eventMakeLast' && c.ev === 'chat_completion_settings_ready'; }), 'CHAT_COMPLETION_SETTINGS_READY 须优先经 eventMakeLast 注册为小写 chat_completion_settings_ready');
    assert.ok(helperCalls.some(function (c) { return c.kind === 'eventOn' && c.ev === 'generate_after_data'; }), 'GENERATE_AFTER_DATA 须回退小写 generate_after_data');
    assert.ok(helperCalls.some(function (c) { return c.kind === 'eventOn' && c.ev === 'mag_variable_update_ended'; }), 'mag_variable_update_ended 须保持原样不改写');
    assert.ok(sharedBus.listenerCount('chat_completion_settings_ready') >= 1, 'hostBus 缺失 eventTypes 时亦须回退小写 chat_completion_settings_ready');

    // 推入 2 楼并切入 r2
    chatsTT.push({ name: '瑾岐橘', is_user: true, mes: '切入第二幕。' });
    chatsTT.push({ name: liveCard.data.name, is_user: false, mes: '深秋微光照进病房。', swipes: ['深秋微光照进病房。'], swipe_id: 0, variables: [] });
    emitWithLast('message_received', 2);
    smTT.runStoryAction(2, 'enter_act2', { closing: false });

    // 校验 (a1)：浪潮搬运前直接触发 chat_completion_settings_ready({ messages }) 清洗 messages 中 3 条 r1 静态块
    emitWithLast('generation_started', 'normal', {}, false);
    const settingsPreWave = {
      messages: [
        { role: 'system', content: expandDemo(r1Lead.content) },
        { role: 'system', content: expandDemo(r1Currency.content) },
        { role: 'system', content: expandDemo(r1World.content) },
        { role: 'system', content: expandDemo(r2WardDyn.content) },
        { role: 'system', content: '【当前现场台账】\n个人生活费：8600 元' },
        { role: 'user', content: '去外面蛋糕店买一个小蛋糕犒劳她' }
      ],
      tools: []
    };
    emitWithLast('chat_completion_settings_ready', settingsPreWave);
    const auditPre = smTT.getPromptAudits().pop();
    assert.equal(auditPre.realm, 'r2');
    assert.equal(auditPre.suspendedLeakCount, 0, 'S1-TT (a1)：chat_completion_settings_ready 须就地剥离 messages 中的 3 条 r1 静态块');
    const preJoined = settingsPreWave.messages.map(function (m) { return m.content; }).join('\n');
    assert.equal(preJoined.indexOf('二阶正规法师'), -1);
    assert.equal(preJoined.indexOf('市井买卖通用金'), -1);
    assert.equal(preJoined.indexOf('这片大陆自北向南'), -1);
    assert.ok(preJoined.indexOf('第七特护病房') >= 0 && preJoined.indexOf('个人生活费：8600 元') >= 0);
    // 同载荷二次命中（host + helper 共享总线）不得产生重复审计条目
    assert.equal(smTT.getPromptAudits().length, 1, '同一 eventData 引用在双总线触发须合并单条审计不重复膨胀');
    emitWithLast('generation_ended');

    // 校验 (a2)：模拟浪潮预设在 normal 阶段把含 3 条 r1 静态块的历史搬入 tools[0] wave_context_reference（与 llm-api-1281.request.json 同构），随后由 eventMakeLast 兜底剥离
    const wavePacker = function (data) {
      const packed = [
        { role: 'system', content: expandDemo(r1Lead.content) },
        { role: 'system', content: expandDemo(r1Currency.content) },
        { role: 'system', content: expandDemo(r1World.content) },
        { role: 'system', content: expandDemo(r2WardDyn.content) },
        { role: 'system', content: '【当前现场台账】\n所在位置：圣白桦特护区·七号房间\n个人生活费：8600 元' },
        { role: 'user', content: '去外面蛋糕店买一个小蛋糕犒劳她' }
      ];
      data.messages = [
        { role: 'system', content: '【当前世界状态参考 - 剧情摘要】' },
        { role: 'user', content: "Let's get started." },
        { role: 'assistant', content: '我即浪潮。' },
        { role: 'user', content: '<context_source>请读 wave_context_reference</context_source>' }
      ];
      data.tools = [{
        type: 'function',
        function: {
          name: 'wave_context_reference',
          description: '本轮续写资料，无需调用。\n' + JSON.stringify(packed),
          parameters: { type: 'object', properties: { acknowledged: { type: 'boolean' } } }
        }
      }];
    };
    sharedBus.on('chat_completion_settings_ready', wavePacker);
    smTT.clearAudits();
    emitWithLast('generation_started', 'normal', {}, false);
    const settingsPostWave = { messages: [{ role: 'user', content: '初始占位' }], tools: [] };
    emitWithLast('chat_completion_settings_ready', settingsPostWave);
    const auditPost = smTT.getPromptAudits().pop();
    assert.equal(auditPost.suspendedLeakCount, 0, 'S1-TT (a2)：浪潮搬运进 wave_context_reference 后，eventMakeLast 须将 3 条 r1 静态块剥离归零');
    assert.equal(smTT.getPromptAudits().length, 1, '浪潮改写前后同一载荷审计须合并更新为最终状态');
    const postDesc = settingsPostWave.tools[0].function.description;
    const postArr = JSON.parse(postDesc.slice(postDesc.indexOf('[{'), postDesc.lastIndexOf('}]') + 2));
    const postJoined = postArr.map(function (m) { return m.content; }).join('\n');
    assert.equal(postJoined.indexOf('二阶正规法师'), -1);
    assert.equal(postJoined.indexOf('市井买卖通用金'), -1);
    assert.equal(postJoined.indexOf('这片大陆自北向南'), -1);
    assert.ok(postJoined.indexOf('第七特护病房') >= 0 && postJoined.indexOf('个人生活费：8600 元') >= 0);
    assert.equal(settingsPostWave.messages.length, 4, '浪潮 4 条顶层包裹消息结构须保持完好');
    sharedBus.removeListener('chat_completion_settings_ready', wavePacker);
    emitWithLast('generation_ended');

    // 校验 (b)：GENERATE_AFTER_DATA(data, dryRun) 双参语义（dryRun=true 不篡改载荷、dryRun=false 清洗 messages/prompt/tools）
    emitWithLast('generation_started', 'normal', {}, false);
    const afterDataDry = {
      messages: [{ role: 'system', content: expandDemo(r1Currency.content) }],
      tools: []
    };
    emitWithLast('generate_after_data', afterDataDry, true);
    assert.equal(smTT.getPromptAudits().pop().requestKind, 'dry_run', 'GENERATE_AFTER_DATA(data, true) 须识别 dryRun 标记');
    assert.ok(afterDataDry.messages[0].content.indexOf('市井买卖通用金') >= 0, 'dryRun=true 不得原地篡改载荷');

    const afterDataLive = {
      prompt: [
        { role: 'system', content: expandDemo(r1Lead.content) },
        { role: 'system', content: expandDemo(r2WardDyn.content) }
      ],
      messages: [{ role: 'system', content: expandDemo(r1Currency.content) }]
    };
    emitWithLast('generate_after_data', afterDataLive, false);
    const auditAfterData = smTT.getPromptAudits().pop();
    assert.equal(auditAfterData.requestKind, 'main');
    assert.equal(auditAfterData.suspendedLeakCount, 0, 'GENERATE_AFTER_DATA(data, false) 须原地剥离 prompt 数组与 messages 中的 r1 静态块');
    assert.equal(afterDataLive.messages.length, 0);
    assert.equal(afterDataLive.prompt.length, 1);
    assert.ok(afterDataLive.prompt[0].content.indexOf('第七特护病房') >= 0);
    emitWithLast('generation_ended');

    // 校验 tavern_events 映射优先与 stop() 完整解绑零监听残留
    smTT.stop();
    assert.equal(sharedBus.listenerCount('chat_completion_settings_ready'), 0, 'stop() 后 host/helper 共享总线须零残留');
    assert.equal(sharedBus.listenerCount('generate_after_data'), 0, 'stop() 后 generate_after_data 须零残留');
    assert.equal((lastHandlers['chat_completion_settings_ready'] || []).length, 0, 'stop() 后 eventMakeLast 队列须零残留');
    assert.equal(sharedBus.listenerCount('mag_variable_update_ended'), 0, 'stop() 后 mag_variable_update_ended 须零残留');

    // 验证 tavern_events 自定义键映射被优先采用
    const customBus = new EventEmitter();
    let mappedKeySeen = '';
    const customWin = {
      SillyTavern: { getContext: function () { return Object.assign({}, ctxTT, { eventSource: customBus, eventTypes: {} }); } },
      tavern_events: { CHAT_COMPLETION_SETTINGS_READY: 'tt_custom_settings_ready' },
      eventMakeLast: function (ev, fn) { if (ev === 'tt_custom_settings_ready') mappedKeySeen = ev; customBus.on(ev, fn); return function () { customBus.removeListener(ev, fn); }; },
      eventOn: function (ev, fn) { customBus.on(ev, fn); return function () { customBus.removeListener(ev, fn); }; },
      localStorage: { getItem: function () { return null; }, setItem: function () {} },
      addEventListener: function () {}, setTimeout: setTimeout, clearTimeout: clearTimeout,
      CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; },
      dispatchEvent: function () {}
    };
    customWin.parent = customWin; customWin.document = {};
    vm.runInNewContext(liveCard.data.extensions.tavern_helper.scripts[1].content, {
      window: customWin, globalThis: customWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array
    });
    assert.equal(mappedKeySeen, 'tt_custom_settings_ready', '存在 tavern_events 映射时须优先采用其事件键名');
    customWin.__OKH_STATE__.stop();
    assert.equal(customBus.listenerCount('tt_custom_settings_ready'), 0, '自定义 tavern_events 键在 stop() 后须干净解绑');
  }
  console.log('10/10 真机修复 S1-TT（CHAT_COMPLETION_SETTINGS_READY + GENERATE_AFTER_DATA + eventMakeLast/tavern_events + 小写回退与零泄漏解绑）通过');
}

if (require.main === module) {
  runV08Tests();
}

module.exports = { runV08Tests, _bootV08Session, _buildLiveV08Fixture, _promptText };
