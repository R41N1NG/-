/**
 * @module      test_v07
 * @updated     2026-12-25 18:04
 * @status      active
 * @reason      验证 1.0.0-v07 状态机发行就绪：500 楼全生态长聊压测（双界经济 + 日记 C+B + 九则密封事件 + 双侧切换）、MVU 旧楼清理冷启动与双跳跨聊续玩恢复、以及 0.4.0-a08 / 0.5.0-b04 / 0.8.0-v05 旧档幂等无损升级至 1.0.0-v07
 * @deps        check_deps, build_state_script, build_sealed_pack, png_card_codec
 * @provides    { runStateV07Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { performance } = require('node:perf_hooks');

const { runStateDepsCheck } = require('./scripts/check_deps.cjs');
const { compileStateScript } = require('./build_state_script.cjs');
const { buildSealedRuntimePack } = require('./build_sealed_pack.cjs');
const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const ROOT = path.resolve(__dirname, '..');
const CARD_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');
const SPOILER_RE = /奥克赫斯症|西幻|现代|两界通用|双界|另一世界|医院|病房|管床|守夜|昏迷|衰退|病程|退稿|退了稿|换界|切幕/;
const MODERN_CURRENCY_RE = /人民币|生活费|¥/;
const BANNED_WORDS_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;

function _clone(val) {
  return JSON.parse(JSON.stringify(val));
}

function _percentile(sortedNums, ratio) {
  if (!sortedNums.length) return 0;
  const idx = Math.min(sortedNums.length - 1, Math.max(0, Math.ceil(sortedNums.length * ratio) - 1));
  return Number(sortedNums[idx].toFixed(3));
}

function _buildLiveV07Fixture() {
  const baseCard = decodePngCard(fs.readFileSync(CARD_PNG));
  const compiled = compileStateScript();
  const pack = buildSealedRuntimePack();
  const liveCard = _clone(baseCard);
  liveCard.data.extensions.tavern_helper.scripts[1].content = compiled.script;
  liveCard.data.extensions.okh_state.sealedPack = pack.sealed;
  return { liveCard: liveCard, compiled: compiled, pack: pack };
}

function _bootV07Session(liveCard, chatId, savedChat) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const chats = {};
  const id = chatId || 'v07_stress_main';
  let replaceCount = 0;

  chats[id] = savedChat ? _clone(savedChat) : [{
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
      replaceCount += 1;
      const msg = context.chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      if (!Array.isArray(msg.variables)) msg.variables = [];
      msg.variables[sw] = _clone(payload);
    },
    setChatMessages: function (updates) {
      for (let i = 0; i < updates.length; i++) {
        const u = updates[i];
        const msg = context.chat[u.message_id];
        if (!msg) continue;
        msg.mes = u.message;
        msg.swipes = [u.message];
        msg.swipe_id = 0;
      }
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
    chats: chats,
    hostBus: hostBus,
    extensionPrompts: extensionPrompts,
    getReplaceCount: function () { return replaceCount; },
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

function runStateV07Tests() {
  // ── 组 1：1.0.0-v07 合规门禁与 500 楼全生态长聊压测（经济 + 日记 C+B + 九则事件 + 双侧切换） ──
  const deps = runStateDepsCheck();
  assert.ok(deps.modules >= 18, '状态机须保持 >= 18 模块单向依赖拓扑，实测: ' + deps.modules);
  const { liveCard, compiled, pack } = _buildLiveV07Fixture();
  assert.match(compiled.version, /^(?:1\.0\.0-v0[7-9]|1\.1\.\d+)$/);
  assert.equal(SPOILER_RE.exec(compiled.script), null, '编译态状态机脚本严禁含跨期剧透词');
  assert.equal(MODERN_CURRENCY_RE.exec(compiled.script), null, '编译态状态机脚本严禁含明文现代货币词');
  assert.equal(BANNED_WORDS_RE.exec(compiled.script), null, '编译态状态机脚本严禁含 13 项禁用词');
  assert.ok(pack.rawPack.eventCatalog.length >= 9);
  assert.ok(pack.rawPack.r2EconomyLabels && pack.rawPack.r2EconomyLabels.balanceLabel === '个人生活费');

  let persistedCleanedChat = null;
  let expectedR1Silver = 0;
  let expectedR2Rmb = 0;
  let expectedDiaryPageCount = 0;

  {
    const s = _bootV07Session(liveCard, 'v07_500_ecosystem');
    assert.match(s.sm.version, /^(?:1\.0\.0-v0[7-9]|1\.1\.\d+)$/);

    // 共推进 250 轮对话（含 0 楼共 501 条消息 = 500 楼长聊规模），贯穿一幕 -> 二幕 -> 四幕 -> 五幕安全夜晚凝神往返
    const turnMs = [];
    const totalTurns = 250;
    let r1Expected = 1200;
    let r2Expected = 9200; // 测试首次入 r2 自设初始额 9200 元
    let r1EnteredAct2 = false;
    let enteredAct4 = false;
    let act5Unlocked = false;
    let r1PagesCommitted = 0;
    let r2PagesCommitted = 0;

    for (let t = 1; t <= totalTurns; t++) {
      const t0 = performance.now();
      const userLine = '第' + t + '轮同行记录：沿着眼前的安排照常推进，聊起近况。';
      const replyLine = '🕰 霜月' + ((t % 28) + 1) + '日 ｜ 第' + t + '轮场景平稳推进，众人各自料理眼前事务。';
      const fid = s.pushTurn(userLine, replyLine);

      // 关键生态节点：
      if (t === 1) {
        // r1 专项研究款 + 委托预付/尾款 + 工坊挑片事件前置
        s.sm.runEconomyAction(fid, 'create_grant', { grantId: 'g_res_500', label: '学会试验专款', amount: 400 });
        s.sm.runEconomyAction(fid, 'pay', { grantId: 'g_res_500', amount: 120, label: '试验精制片', txKey: 'g_spend_1' });
        s.sm.runEconomyAction(fid, 'commission_accept', { commissionId: 'comm_north_500', title: '北境雪路护送', totalReward: 480, partySize: 4, pairShares: 2 });
        s.sm.runEconomyAction(fid, 'commission_advance', { commissionId: 'comm_north_500', amount: 100 });
        r1Expected += 50;
        s.sm.recordOpportunity(fid, { id: 'opp_e47_500', realm: 'r1', topicKey: 'scout_commission', presetIds: ['e47'], flags: { commissionAgreed: true } });
        assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e47' }).candidate.id, 'e47');
        s.sm.recordMemory(fid, { id: 'mem_500_sea', topic: 'sea_promise', text: '答应等开春一起去东岸海边看灯塔', actors: ['c1'] });
      } else if (t === 15) {
        s.sm.runEconomyAction(fid, 'commission_settle', { commissionId: 'comm_north_500' });
        r1Expected += 190;
        s.sm.runEconomyAction(fid, 'settle_period', { periodKey: 'p_500_week1', days: 3, nights: 3, paidNights: 1 });
        r1Expected -= 96;
        s.sm.runEconomyAction(fid, 'sell_item', { itemId: 'old_lantern_500', name: '旧铜灯', salePrice: 40 });
        r1Expected += 40;
      } else if (t === 30) {
        // 温泉镇澡票互动事件验证
        s.sm.applyPatch(fid, { locationText: '温泉镇·石砌浴场' });
        s.sm.recordOpportunity(fid, { id: 'opp_e123_500', realm: 'r1', topicKey: 'hotspring_bath', presetIds: ['e123'], flags: { groupTicket: true } });
        assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e123' }).candidate.phase, 'group_ticket');
        s.sm.runEconomyAction(fid, 'pay', { amount: 20, label: '十次澡票一册', txKey: 'bath_ticket_500' });
        r1Expected -= 20;
      } else if (t === 60 && !r1EnteredAct2) {
        // 进入第二幕 r2，自设初始额 9200 元
        s.sm.runStoryAction(fid, 'enter_act2', { closing: false, r2Seed: { rmb: 9200, locationText: '圣白桦特护区·七号房间' } });
        r1EnteredAct2 = true;
        s.sm.runEconomyAction(fid, 'pay', { amount: 125, label: '晚餐与水果', txKey: 'r2_food_60' });
        r2Expected -= 125;
        s.sm.runEconomyAction(fid, 'create_grant', { grantId: 'r2_study_500', label: '课题专款', amount: 3000 });
        // 验证 e03 / e130 在 r2 触发
        s.sm.recordOpportunity(fid, { id: 'opp_e03_500', realm: 'r2', topicKey: 'old_notebook_quiz', presetIds: ['e03'], flags: { hasOldNotebook: true, hasExistingQuiz: true } });
        assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e03' }).candidate.phase, 'existing_quiz');
      } else if (t === 130 && !enteredAct4) {
        // 第四幕亲自唤醒回 r1（零收支，r1 还原 r1Expected，r2 保持 r2Expected）
        s.sm.runStoryAction(fid, 'enter_act4', { wokeByUser: true });
        enteredAct4 = true;
        assert.equal(s.sm.getEffectiveState().silver, r1Expected);
      } else if (t === 160 && !act5Unlocked) {
        s.sm.runStoryAction(fid, 'act5_reveal', { unlockShift: true });
        act5Unlocked = true;
      } else if (t === 190) {
        // 第五幕安全夜晚凝神切至 r2，零收支
        const sw1 = s.sm.runStoryAction(fid, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'n_500_1' });
        assert.equal(sw1.ok, true);
        s.sm.runEconomyAction(fid, 'pay', { amount: 45, label: '书店购书', txKey: 'r2_book_190' });
        r2Expected -= 45;
      } else if (t === 220) {
        // 次夜凝神切回 r1，零收支
        const sw2 = s.sm.runStoryAction(fid, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'n_500_2' });
        assert.equal(sw2.ok, true);
        s.sm.runEconomyAction(fid, 'pay', { amount: 15, label: '练习晶片', txKey: 'r1_chip_220' });
        r1Expected -= 15;
      }

      // 周期性随楼积累日记素材与低频合批提交（每 25 轮记一次，覆盖 r1/r2 双侧）
      if (t % 25 === 0) {
        const curRealm = s.sm.getFloorState(fid, true)._realm;
        const owner = ['c1', 'c2', 'c3', 'c4'][(t / 25) % 4];
        s.sm.runDiaryAction(fid, 'record_material', {
          id: 'mat_500_' + t, owner: owner, dayKey: '第' + t + '日', dayOrder: t,
          text: '第' + t + '日留在' + curRealm + '的一段日常记录'
        });
        const cm = s.sm.runDiaryAction(fid, 'commit_page', {
          owner: owner, dayKey: '第' + t + '日', dayOrder: t, source: 'batch_c',
          title: '第' + t + '日手记', body: '第' + t + '日落笔：眼下的安稳值得记下来。',
          markRead: t <= 100
        });
        assert.equal(cm.ok, true);
        if (curRealm === 'r1') r1PagesCommitted += 1;
        else r2PagesCommitted += 1;
      }

      // 每 50 轮触发一次完整主请求注入与防剧透校验
      if (t % 50 === 0 || t === 1 || t === totalTurns) {
        s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
        const promptTxt = _promptText(s.extensionPrompts);
        const curRealm = s.sm.getFloorState(fid, true)._realm;
        if (curRealm === 'r1') {
          assert.match(promptTxt, /共同旅费：/);
          assert.doesNotMatch(promptTxt, MODERN_CURRENCY_RE, 'r1 主请求台账严禁泄露现代货币词');
        } else {
          assert.match(promptTxt, /个人生活费：/);
          assert.doesNotMatch(promptTxt, /共同旅费：/, 'r2 主请求台账严禁泄露北境金银币');
        }
        s.hostBus.emit('GENERATION_ENDED');
      }

      turnMs.push(Number((performance.now() - t0).toFixed(3)));
    }

    assert.equal(s.context.chat.length, 501, '应完成完整 500 楼（含 0 楼共 501 消息）压测');
    const finalEco = s.sm.getEconomySnapshot();
    assert.equal(finalEco.r1.silver, r1Expected);
    assert.equal(finalEco.r2.rmb, r2Expected);
    assert.equal(finalEco.r1.specialFunds.length, 1);
    assert.equal(finalEco.r1.specialFunds[0].balance, 280);
    assert.equal(finalEco.r2.specialFunds.length, 1);
    assert.equal(finalEco.r2.specialFunds[0].balance, 3000);

    // 验证已写已读页在 500 楼尾重复翻阅零写盘
    const savesBeforeRead = s.getReplaceCount();
    const cachedRead = s.sm.runDiaryAction(500, 'open_page', { owner: 'c2', dayKey: '第25日', readVia: 'shown' });
    assert.equal(cachedRead.status, 'read_cached');
    assert.equal(cachedRead.diskWritten, false);
    assert.equal(s.getReplaceCount(), savesBeforeRead, '500 楼下重复翻阅已读页须零写盘');

    // 计算 500 楼 MVU cleanup_variables 清理前后体积缩减
    const bytesBefore = Buffer.byteLength(JSON.stringify(s.context.chat), 'utf8');
    const cleaned = _clone(s.context.chat);
    for (let i = 1; i < cleaned.length - 1; i++) delete cleaned[i].variables;
    const bytesAfter = Buffer.byteLength(JSON.stringify(cleaned), 'utf8');
    const savedPct = Number((((bytesBefore - bytesAfter) / bytesBefore) * 100).toFixed(1));
    assert.ok(savedPct >= 75, '500 楼清理中间旧楼 variables 后体积缩减应 >= 75%，实测: ' + savedPct + '%');

    const warmSorted = turnMs.slice(1).sort(function (a, b) { return a - b; });
    const warmP95 = _percentile(warmSorted, 0.95);
    assert.ok(warmP95 < 120, '500 楼全生态热态单轮 P95 应 < 120ms，实测: ' + warmP95 + 'ms');

    persistedCleanedChat = cleaned;
    expectedR1Silver = r1Expected;
    expectedR2Rmb = r2Expected;
    expectedDiaryPageCount = r1PagesCommitted + r2PagesCommitted;
    s.sm.stop();
    console.log('1/3 1.0.0-v07 · 500 楼全生态长聊压测通过（清理缩减 ' + savedPct + '%，热态 P95 ' + warmP95 + 'ms，r1=' + r1Expected + '银 / r2=' + r2Expected + '元 / 日记 ' + expectedDiaryPageCount + ' 页）');
  }

  // ── 组 2：500 楼 MVU 清理态冷启动重载 + 双跳跨聊天续玩恢复（防重扣/防重卖/防日记膨胀） ──
  {
    const cold = _bootV07Session(liveCard, 'v07_500_ecosystem', persistedCleanedChat);
    assert.equal(cold.sm.getEffectiveState().silver, expectedR1Silver, '清理态冷启动须精准还原 r1 旅费');
    const coldEco = cold.sm.getEconomySnapshot();
    assert.equal(coldEco.r1.silver, expectedR1Silver);
    assert.equal(coldEco.r2.rmb, expectedR2Rmb);
    assert.equal(coldEco.r1.specialFunds[0].balance, 280);
    assert.equal(coldEco.r2.specialFunds[0].balance, 3000);
    assert.equal(cold.sm.getDiarySnapshot().pages.length, expectedDiaryPageCount);
    assert.equal(cold.sm.recallMemories({ viewer: 'user', queryText: '海边看灯塔' }).length, 1);

    // 导出续玩包 -> 导入全新空白聊天（Hop 1）
    const exp1 = cold.sm.exportResumePackage();
    assert.equal(exp1.ok, true);
    cold.sm.stop();

    const hop1 = _bootV07Session(liveCard, 'v07_resume_hop1');
    const imp1 = hop1.sm.importResumePackage(exp1.bundle);
    assert.equal(imp1.ok, true);
    assert.equal(hop1.sm.getEconomySnapshot(0).r1.silver, expectedR1Silver);
    assert.equal(hop1.sm.getEconomySnapshot(0).r2.rmb, expectedR2Rmb);
    assert.equal(hop1.sm.getDiarySnapshot(0).pages.length, expectedDiaryPageCount);
    // 验证续玩后旧已结时段不双扣、已售旧物防重卖、已写页防覆写
    assert.equal(hop1.sm.runEconomyAction(0, 'settle_period', { realm: 'r1', periodKey: 'p_500_week1', days: 3 }).applied, false);
    assert.equal(hop1.sm.runEconomyAction(0, 'sell_item', { realm: 'r1', itemId: 'old_lantern_500', salePrice: 40 }).errors[0].code, 'ERR_ITEM_ALREADY_SOLD');
    assert.equal(hop1.sm.runDiaryAction(0, 'commit_page', { owner: 'c2', dayKey: '第25日', dayOrder: 25, body: '企图覆盖旧页' }).errors[0].code, 'ERR_DIARY_PAGE_IMMUTABLE');

    // 再次跨聊续玩（Hop 2）：零重复膨胀
    const exp2 = hop1.sm.exportResumePackage();
    assert.equal(exp2.ok, true);
    hop1.sm.stop();

    const hop2 = _bootV07Session(liveCard, 'v07_resume_hop2');
    assert.equal(hop2.sm.importResumePackage(exp2.bundle).ok, true);
    assert.equal(hop2.sm.getEconomySnapshot(0).r1.silver, expectedR1Silver);
    assert.equal(hop2.sm.getEconomySnapshot(0).r2.rmb, expectedR2Rmb);
    assert.equal(hop2.sm.getDiarySnapshot(0).pages.length, expectedDiaryPageCount);
    hop2.sm.stop();
    console.log('2/3 1.0.0-v07 · 500 楼 MVU 清理冷启动与双跳跨聊续玩恢复（防重扣/防重卖/零膨胀）通过');
  }

  // ── 组 3：三代旧档（0.4.0-a08 / 0.5.0-b04 / 0.8.0-v05）幂等无损升级至 1.0.0-v07 并继续游玩 ──
  {
    const firstMes = liveCard.data.first_mes;
    const probe = _bootV07Session(liveCard, 'v07_legacy_probe');
    const f0Digest = probe.sm.getTrace(0).digest;
    const f0Chain = probe.sm.getTrace(0).chainDigest;
    probe.sm.stop();

    const legacyCases = [
      {
        label: '0.4.0-a08',
        chatId: 'mig_a08',
        expectedR1: 1096,
        expectedR2: null,
        stat_data: {
          silver: 1096, locationText: '石木旅店·二楼客房', dateText: '霜月十二日', weather: '雪夜',
          watchState: '走针平稳', activity: '整理笔记', bonds: { c1: 86, c2: 63, c3: 67, c4: 82 },
          bondAt: {}, bondEvents: [], outfits: {}, vitals: {}, todos: ['整理留影草图'], items: [],
          crystal: { status: 'sealed', at: 0, swipe: 0, digest: f0Digest }
        },
        _okh_meta: {
          _act: 1, _realm: 'r1',
          _meta: { schemaVersion: 2, chatScope: '0::mig_a08', messageId: 0, swipeId: 0, digest: f0Digest, chainDigest: f0Chain, parentMessageId: -1, parentSwipeId: -1, parentDigest: '', rev: 5, appliedTokens: [] },
          _route: { closing: false, fromRealm: '', phase: '', settled: 0, unlinked: false, present: null, gates: [], freshGates: [] }
        }
      },
      {
        label: '0.5.0-b04',
        chatId: 'mig_b04',
        expectedR1: 1180,
        expectedR2: null,
        stat_data: {
          silver: 1180, locationText: '谷口驿镇·旧书摊', dateText: '霜月十三日', weather: '多云',
          watchState: '走针平稳', activity: '逛旧书摊', bonds: { c1: 86, c2: 62, c3: 66, c4: 82 },
          bondAt: {}, bondEvents: [], outfits: {}, vitals: {}, todos: ['周日逛旧书市'], items: [],
          crystal: { status: 'pending', at: -1, swipe: -1, digest: '' }
        },
        _okh_meta: {
          _act: 1, _realm: 'r1',
          _meta: { schemaVersion: 2, chatScope: '0::mig_b04', messageId: 0, swipeId: 0, digest: f0Digest, chainDigest: f0Chain, parentMessageId: -1, parentSwipeId: -1, parentDigest: '', rev: 7, appliedTokens: [] },
          _route: { closing: false, fromRealm: '', phase: '', settled: 0, unlinked: false, switchCutSeq: -1, unlinkCutSeq: -1, present: null, gates: [], freshGates: [] },
          _mem: { seq: 1, records: [{ id: 'm_b04_old', seq: 1, realm: 'r1', act: 1, kind: 'promise', topic: 'bookshop', text: '周日逛旧书市', actors: ['c1'], audience: ['user', 'c1'], status: 'open', origin: { chatScope: '0::mig_b04', messageId: 0, swipeId: 0, digest: f0Digest } }] }
        }
      },
      {
        label: '0.8.0-v05',
        chatId: 'mig_v05',
        expectedR1: 1540,
        expectedR2: 8600,
        stat_data: {
          silver: 0, locationText: '圣白桦特护区·七号房间', dateText: '十一月十二日', weather: '深秋清冷',
          watchState: '走针平稳', activity: '陪妮丝核对本子', bonds: { c1: 85, c2: 60, c3: 64, c4: 72 },
          bondAt: {}, bondEvents: [], outfits: {}, vitals: {}, todos: ['陪妮丝参加讨论'], items: [],
          crystal: { status: 'pending', at: -1, swipe: -1, digest: '' }
        },
        _okh_meta: {
          _act: 2, _realm: 'r2',
          _meta: { schemaVersion: 2, chatScope: '0::mig_v05', messageId: 0, swipeId: 0, digest: f0Digest, chainDigest: f0Chain, parentMessageId: -1, parentSwipeId: -1, parentDigest: '', rev: 9, appliedTokens: [] },
          _route: { closing: false, fromRealm: '', phase: '', settled: 0, unlinked: false, switchCutSeq: 3, unlinkCutSeq: -1, present: null, gates: [], freshGates: [] },
          _mem: { seq: 3, records: [] },
          _story: { sides: { r1: { silver: 1540, locationText: '暖海港·炉边面包铺' }, r2: null }, linked: false }
        }
      }
    ];

    for (let i = 0; i < legacyCases.length; i++) {
      const lc = legacyCases[i];
      const savedChat = [{
        name: liveCard.data.name, is_user: false, mes: firstMes, swipes: [firstMes], swipe_id: 0,
        variables: [{ stat_data: lc.stat_data, _okh_meta: lc._okh_meta }]
      }];
      const sess = _bootV07Session(liveCard, lc.chatId, savedChat);
      assert.match(sess.sm.version, /^(?:1\.0\.0-v0[7-9]|1\.1\.\d+)$/);
      const snap = sess.sm.getEconomySnapshot(0);
      assert.equal(snap.r1.silver, lc.expectedR1, lc.label + ' 升级至 1.0.0-v07 须保留 r1 银币');
      if (lc.expectedR2 === null) assert.equal(snap.r2, null, lc.label + ' 第一幕升级不得提前建 r2');
      else assert.equal(snap.r2.rmb, lc.expectedR2, lc.label + ' r2 旧档升级须补齐默认 8600 元');

      // 连续两次 ensureInitialized 严格幂等零多余写盘
      const saves0 = sess.getReplaceCount();
      assert.equal(sess.sm.ensureInitialized().status, 'already_initialized');
      assert.equal(sess.sm.ensureInitialized().status, 'already_initialized');
      assert.equal(sess.getReplaceCount(), saves0, lc.label + ' 升级后重复初始化须零写盘');
      assert.equal(Object.keys(sess.context.chat[0].variables[0].stat_data).length, 14, lc.label + ' 公开槽严守 14 字段');

      // 在升级后的旧档上继续推进 1 楼经济 + 日记新功能完全正常
      const f2 = sess.pushTurn('继续接下来的行程。', '按约定稳步推进。');
      const payOk = sess.sm.runEconomyAction(f2, 'pay', { amount: 10, label: '升级后首笔花销', txKey: 'mig_pay_' + lc.label });
      assert.equal(payOk.ok, true);
      const matOk = sess.sm.runDiaryAction(f2, 'record_material', { owner: 'c1', dayKey: '升级次日', dayOrder: 1, text: '迁移至 1.0.0-v07 后首条记录' });
      assert.equal(matOk.ok, true);
      sess.sm.stop();
    }
    console.log('3/3 1.0.0-v07 · 三代旧档（0.4.0-a08 / 0.5.0-b04 / 0.8.0-v05）幂等升级与无缝续玩通过');
  }
}

if (require.main === module) {
  runStateV07Tests();
}

module.exports = { runStateV07Tests: runStateV07Tests };
