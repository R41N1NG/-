/**
 * @module      test_v06
 * @updated     2026-12-25 18:02
 * @status      active
 * @reason      全面验证 v0.6 内容与生活生态（sm_economy 双界账目与分账防负债、sm_diary 私人记录 C+B 队列与防未来污染、第二批五则密封代表事件正反例、旧档幂等迁移及跨聊天续玩）
 * @deps        check_deps, build_state_script, build_sealed_pack, png_card_codec
 * @provides    { runV06Tests }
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
const BANNED_WORDS_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;

function _clone(val) {
  return JSON.parse(JSON.stringify(val));
}

/**
 * 在内存中以最新 v0.6 状态机脚本与密封包构造虚拟宿主会话（严禁改动 card/dist/ 正式卡）
 */
function _buildLiveCardFixture() {
  const baseCard = decodePngCard(fs.readFileSync(CARD_PNG));
  const compiled = compileStateScript();
  const pack = buildSealedRuntimePack();
  const liveCard = _clone(baseCard);
  liveCard.data.extensions.tavern_helper.scripts[1].content = compiled.script;
  liveCard.data.extensions.okh_state.sealedPack = pack.sealed;
  return { liveCard: liveCard, compiled: compiled, pack: pack };
}

function _bootV06Session(liveCard, chatId, savedChat) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const chats = {};
  const id = chatId || 'v06_main';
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

function runV06Tests() {
  // 0. 静态依赖与状态机结构护栏核验（兼容 v0.6 18 模块及 v0.8 19 模块扩充）
  const depsRes = runStateDepsCheck();
  assert.ok(depsRes.modules >= 18, '状态机须至少包含 18 个合规模块，实测: ' + depsRes.modules);
  const { liveCard, compiled, pack } = _buildLiveCardFixture();
  assert.match(compiled.version, /^(?:0\.8\.0-v06|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);
  assert.equal(/人民币|生活费|¥/.exec(compiled.script), null, '编译态状态机脚本严禁出现明文现代货币词');
  assert.ok(pack.rawPack.eventCatalog.length >= 9, '密封事件目录应至少包含既有 9 则代表事件');
  assert.equal(SPOILER_RE.exec(pack.sealed), null, '密封包字面零明文剧透词');
  assert.equal(BANNED_WORDS_RE.exec(pack.sealed), null, '密封包字面零禁用词');

  // ── 组 1：sm_economy 实付交易、问价不扣、合并时段结算、防负债与旧物防重复出售 ──
  {
    const s = _bootV06Session(liveCard, 'v06_econ_core');
    assert.match(s.sm.version, /^(?:0\.8\.0-v06|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);
    const pub0 = s.context.chat[0].variables[0].stat_data;
    assert.equal(Object.keys(pub0).length, 14, '公开 stat_data 恒定保持 14 字段契约');
    assert.equal(pub0._economy, undefined);
    assert.equal(pub0._diary, undefined);
    assert.equal(s.sm.getEconomySnapshot(0).r1.silver, 1200);
    assert.equal(s.sm.getEconomySnapshot(0).r2, null, '第一幕初始化严禁提前建出 r2 现代账目');

    // (a) 问价不扣款 vs 明确实付买精制晶片（120 银） + Swipe 往返撤回恢复
    const f2 = s.pushTurn('去老巴特工坊看看晶片。', '妮丝挑出一枚精制晶片买下装进绒布袋。');
    const quoteRes = s.sm.runEconomyAction(f2, 'pay', { quoteOnly: true, amount: 120, label: '精制晶片问价' });
    assert.equal(quoteRes.ok, true);
    assert.equal(quoteRes.applied, false);
    assert.equal(s.sm.getEffectiveState().silver, 1200, '问价放回不得扣款');

    const buyRes = s.sm.runEconomyAction(f2, 'pay', {
      amount: 120, label: '精制晶片', txKey: 'tx_chip_01',
      item: { id: 'item_refined_chip_1', name: '精制留影晶片', kind: '材料' }
    });
    assert.equal(buyRes.ok, true);
    assert.equal(s.sm.getEffectiveState().silver, 1080, '12 金买 1 金 20 银精制晶片后须余 10 金 80 银');
    assert.equal(s.sm.getEffectiveState().items.some(i => i.name === '精制留影晶片'), true);
    // 重复 txKey 不双扣
    const dupBuy = s.sm.runEconomyAction(f2, 'pay', { amount: 120, label: '精制晶片', txKey: 'tx_chip_01' });
    assert.equal(dupBuy.applied, false);
    assert.equal(dupBuy.status, 'duplicate_ignored');
    assert.equal(s.sm.getEffectiveState().silver, 1080);

    // 切到只问价的 Swipe 1 -> 恢复 1200 银且无新增晶片；切回 Swipe 0 恢复 1080 银与晶片
    s.context.chat[f2].swipes.push('妮丝问了价钱后把晶片放回托盘，没有买。');
    s.context.chat[f2].swipe_id = 1;
    s.context.chat[f2].mes = s.context.chat[f2].swipes[1];
    s.hostBus.emit('MESSAGE_SWIPED', f2);
    assert.equal(s.sm.getEffectiveState().silver, 1200);
    assert.equal(s.sm.getEffectiveState().items.length, 0);
    s.context.chat[f2].swipe_id = 0;
    s.context.chat[f2].mes = s.context.chat[f2].swipes[0];
    s.hostBus.emit('MESSAGE_SWIPED', f2);
    assert.equal(s.sm.getEffectiveState().silver, 1080);
    assert.equal(s.sm.getEffectiveState().items.length, 1);

    // (b) 合并时段结算：三天三晚共 120 银，第一晚 24 银已付 -> 补扣 96 银（1080 -> 984）
    const f4 = s.pushTurn('退房结清这三天的食宿吧。', '掌柜核对第一晚房费已付，补收九十六枚银币。');
    const p1 = s.sm.runEconomyAction(f4, 'settle_period', { periodKey: 'inn_3days', days: 3, nights: 3, paidNights: 1 });
    assert.equal(p1.ok, true);
    assert.equal(p1.meta.gross, 120);
    assert.equal(p1.meta.excluded, 24);
    assert.equal(p1.meta.charged, 96);
    assert.equal(s.sm.getEffectiveState().silver, 984);
    // 同一时段再次结算 -> 幂等忽略不重复扣款
    assert.equal(s.sm.runEconomyAction(f4, 'settle_period', { periodKey: 'inn_3days', days: 3, nights: 3, paidNights: 1 }).applied, false);

    // 哥哥晚饭花 6 银（已付），其余照常两人住一晚 -> 共 43 银，排除已付 6 银补扣 37 银（984 -> 947）
    const p2 = s.sm.runEconomyAction(f4, 'settle_period', {
      periodKey: 'day4_mixed',
      entries: [
        { label: '双人房', amount: 24, tag: 'normal' },
        { label: '早午与妹妹晚饭', amount: 13, tag: 'normal' },
        { label: '哥哥晚饭', amount: 6, tag: 'already_paid' }
      ]
    });
    assert.equal(p2.meta.gross, 43);
    assert.equal(p2.meta.excluded, 6);
    assert.equal(p2.meta.charged, 37);
    assert.equal(s.sm.getEffectiveState().silver, 947);

    // 露营吃自带干粮 / 雇主包食宿 -> 扣 0 银；模糊“过了三天”不造账单；推进日期无自动每日扣费
    const pCamp = s.sm.runEconomyAction(f4, 'settle_period', { periodKey: 'camp_d5', days: 1, camping: true, rationsDays: 1 });
    assert.equal(pCamp.meta.charged, 0);
    assert.equal(s.sm.getEffectiveState().silver, 947);
    const pUnclear = s.sm.runEconomyAction(f4, 'settle_period', { unclear: true, days: 3 });
    assert.equal(pUnclear.applied, false);
    assert.equal(pUnclear.status, 'unclear_no_charge');
    s.sm.applyPatch(f4, { dateText: '霜月二十日' });
    assert.equal(s.sm.getEffectiveState().silver, 947, '仅推进日期严禁触发后台每日自动扣费');

    // (c) 余额不足硬拦截（不凭空负债、保留原款原物）
    const poorRes = s.sm.runEconomyAction(f4, 'pay', {
      amount: 5000, label: '高价古董剑',
      item: { id: 'item_too_costly', name: '附魔长剑' }
    });
    assert.equal(poorRes.ok, false);
    assert.equal(poorRes.errors[0].code, 'ERR_INSUFFICIENT_FUNDS');
    assert.equal(s.sm.getEffectiveState().silver, 947);
    assert.equal(s.sm.getEffectiveState().items.some(i => i.name === '附魔长剑'), false);

    // (d) 旧物防重复出售（按唯一 itemId 标记，新品 160 银默认半价估收 80 银）+ 同名双件精准按 key 移出不误删
    s.sm.runEconomyAction(f4, 'pay', { amount: 60, label: '空白晶片A', item: { id: 'chip_a', name: '空白晶片', kind: '材料' } });
    s.sm.runEconomyAction(f4, 'pay', { amount: 60, label: '空白晶片B', item: { id: 'chip_b', name: '空白晶片', kind: '材料' } });
    const sellChipA = s.sm.runEconomyAction(f4, 'sell_item', { itemId: 'chip_a', name: '空白晶片', salePrice: 30 });
    assert.equal(sellChipA.ok, true);
    assert.equal(s.sm.getEffectiveState().items.some(i => i.key === 'chip_a'), false, '已售出的 chip_a 应移出背包');
    assert.equal(s.sm.getEffectiveState().items.some(i => i.key === 'chip_b'), true, '同名未售出的 chip_b 严禁被连带误删');
    // 还原余额基线（-120 + 30 = -90 -> 补 90 保持后续断言基线 947）
    s.sm.runEconomyAction(f4, 'income', { amount: 90, label: '测试对账补平', txKey: 'tx_balance_restore' });
    const sell1 = s.sm.runEconomyAction(f4, 'sell_item', { itemId: 'old_sword_01', name: '旧铁剑', newPrice: 160 });
    assert.equal(sell1.ok, true);
    assert.equal(sell1.meta.received, 80);
    assert.equal(s.sm.getEffectiveState().silver, 1027);
    const sellDup = s.sm.runEconomyAction(f4, 'sell_item', { itemId: 'old_sword_01', name: '旧铁剑', newPrice: 160 });
    assert.equal(sellDup.ok, false);
    assert.equal(sellDup.errors[0].code, 'ERR_ITEM_ALREADY_SOLD');
    assert.equal(s.sm.getEffectiveState().silver, 1027);

    // (e) 缺金额待核保护：无 amount 也无报价时保原款记 pendingReviews；有唯一 quotedPrice 按报价结算
    const pendRes = s.sm.runEconomyAction(f4, 'pay', { label: '路边修补扣件', txKey: 'tx_missing_amt' });
    assert.equal(pendRes.ok, true);
    assert.equal(pendRes.meta.pendingReview, true);
    assert.equal(s.sm.getEffectiveState().silver, 1027, '缺金额时保留上次可靠余额');
    assert.equal(s.sm.getEconomySnapshot(f4).r1.pendingReviews.length, 1);
    const quotedPay = s.sm.runEconomyAction(f4, 'pay', { label: '苹果派一角', quotedPrice: 1, txKey: 'tx_pie_quote' });
    assert.equal(quotedPay.ok, true);
    assert.equal(s.sm.getEffectiveState().silver, 1026);
    // 补丁通道 economyOps 与主状态共用分支落盘
    const patchEco = s.sm.applyPatch(f4, { economyOps: [{ action: 'income', amount: 15, label: '城镇短工', txKey: 'tx_job_1' }] });
    assert.equal(patchEco.ok, true);
    assert.equal(s.sm.getEffectiveState().silver, 1041);
    s.sm.stop();
  }
  console.log('1/6 sm_economy 实付/问价不扣/合并去重结算/无日扣/防负债/旧物防重卖通过');

  // ── 组 2：专项研究款子账户、委托预付尾款与多人分成、7 日对照验算、双界隔离与台账防剧透 ──
  {
    const s = _bootV06Session(liveCard, 'v06_econ_grants_dual');
    const f2 = s.pushTurn('接单顺便看看研究专款。', '学会拨了一笔晶片专项研究款，工会也挂出一单二阶委托。');

    // 专项研究款：不计入可用旅费，独立核销，超支不挪用旅费
    const gCreate = s.sm.runEconomyAction(f2, 'create_grant', { grantId: 'g_crystal', label: '自主留影专款', amount: 300, purpose: '试验耗材' });
    assert.equal(gCreate.ok, true);
    assert.equal(s.sm.getEffectiveState().silver, 1200, '专项研究款不得计入可用旅费');
    const gSpend = s.sm.runEconomyAction(f2, 'pay', { grantId: 'g_crystal', amount: 120, label: '试验精制片' });
    assert.equal(gSpend.ok, true);
    assert.equal(gSpend.meta.grantBalance, 180);
    assert.equal(s.sm.getEffectiveState().silver, 1200, '专款支出不得扣减共同旅费');
    const gOver = s.sm.runEconomyAction(f2, 'pay', { grantId: 'g_crystal', amount: 200, label: '超支晶芯' });
    assert.equal(gOver.ok, false);
    assert.equal(gOver.errors[0].code, 'ERR_INSUFFICIENT_GRANT');
    assert.equal(s.sm.getEffectiveState().silver, 1200);

    // 7 日对照验算（1200 - 7天食宿280 + 二阶委托预付100/尾款380 - 精制晶片120 = 1280 银）
    s.sm.runEconomyAction(f2, 'settle_period', { periodKey: 'week1', days: 7, nights: 7 });
    assert.equal(s.sm.getEffectiveState().silver, 920);
    const acc = s.sm.runEconomyAction(f2, 'commission_accept', { commissionId: 'c_tier2', title: '北境路线测绘', totalReward: 480 });
    assert.equal(acc.meta.received, 0, '接单不发钱');
    assert.equal(s.sm.getEffectiveState().silver, 920);
    const adv = s.sm.runEconomyAction(f2, 'commission_advance', { commissionId: 'c_tier2', amount: 100 });
    assert.equal(adv.meta.pairReceived, 100);
    assert.equal(adv.meta.remainingTotal, 380);
    assert.equal(s.sm.getEffectiveState().silver, 1020);
    // 预付重复领取幂等跳过
    assert.equal(s.sm.runEconomyAction(f2, 'commission_advance', { commissionId: 'c_tier2', amount: 100 }).applied, false);
    const fin = s.sm.runEconomyAction(f2, 'commission_settle', { commissionId: 'c_tier2' });
    assert.equal(fin.meta.pairReceived, 380, '尾款只结剩余 380 银，不重复发全款 480');
    assert.equal(s.sm.getEffectiveState().silver, 1400);
    s.sm.runEconomyAction(f2, 'pay', { amount: 120, label: '精制晶片' });
    assert.equal(s.sm.getEffectiveState().silver, 1280, '7 日食宿 + 二阶委托 + 1 精制晶片须精确余 12 金 80 银');

    // 四人平分委托：480 银四人平分，兄妹合得 240 银（预付 100 分 50 + 尾款 380 分 190）
    s.sm.runEconomyAction(f2, 'commission_accept', { commissionId: 'c_party4', title: '商队护送', totalReward: 480, partySize: 4, pairShares: 2 });
    const adv4 = s.sm.runEconomyAction(f2, 'commission_advance', { commissionId: 'c_party4', amount: 100 });
    assert.equal(adv4.meta.pairReceived, 50);
    const fin4 = s.sm.runEconomyAction(f2, 'commission_settle', { commissionId: 'c_party4' });
    assert.equal(fin4.meta.pairReceived, 190);
    assert.equal(s.sm.getEffectiveState().silver, 1520, '四人平分 480 银兄妹合得 240 银：1280 + 240 = 1520');

    // 验证 r1 第一幕台账与 UI 摘要：含金银与专项研究款，零现代货币/剧透词
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const r1Prompt = _promptText(s.extensionPrompts);
    assert.match(r1Prompt, /共同旅费：15 金 20 银（折合 1520 银）/);
    assert.match(r1Prompt, /专项研究款（自主留影专款）：1 金 80 银/);
    assert.doesNotMatch(r1Prompt, /个人生活费|8600|元|人民币|rmb/i, 'r1 台账严禁混入现代货币');
    assert.doesNotMatch(r1Prompt, SPOILER_RE, '第一幕台账严禁含剧透词');
    const r1Ov = s.sm.getUiOverlay(f2);
    assert.equal(r1Ov.economy.realm, 'r1');
    assert.equal(r1Ov.economy.silver, 1520);
    assert.equal(r1Ov.economy.rmb, undefined, 'r1 UI 摘要不得暴露 rmb 字段');
    assert.equal(r1Ov.economy.specialFunds.length, 1);
    s.hostBus.emit('GENERATION_ENDED');

    // 切入第二幕 r2：首次初始化哥哥生活费 8600 元、跨界零收支、两界严格不串账
    const f4 = s.pushTurn('睁开眼。', '秋日清冷的光线落在窗台。');
    s.sm.runStoryAction(f4, 'enter_act2', { closing: false });
    const r2Sum0 = s.sm.getEconomySummary(f4);
    assert.equal(r2Sum0.realm, 'r2');
    assert.equal(r2Sum0.rmb, 8600, '首次入 r2 生活费默认 8600 元');
    assert.equal(r2Sum0.silver, undefined, 'r2 摘要严禁暴露金银币字段');
    assert.equal(s.sm.getEconomySnapshot(f4).r1.silver, 1520, '切入 r2 零收支，r1 旅费保持 1520 银');

    // r2 消费简餐 25 + 便饭 100 + 打车 30 = 155 元 -> 8445 元；独立课题款不混入生活费
    s.sm.runEconomyAction(f4, 'pay', { amount: 25, label: '简餐', txKey: 'r2_lunch' });
    s.sm.runEconomyAction(f4, 'pay', { amount: 100, label: '两人便饭', txKey: 'r2_dinner' });
    s.sm.runEconomyAction(f4, 'pay', { amount: 30, label: '短途打车', txKey: 'r2_taxi' });
    s.sm.runEconomyAction(f4, 'create_grant', { grantId: 'r2_proj', label: '临床课题经费', amount: 5000 });
    assert.equal(s.sm.getEconomySummary(f4).rmb, 8445);
    const snapInR2 = s.sm.getEconomySnapshot(f4);
    assert.equal(snapInR2.r1.silver, 1520, 'r2 消费绝不影响 r1 旅费');
    assert.equal(snapInR2.r1.moneyText, '15 金 20 银', 'getEconomySnapshot.r1 须提供 moneyText 供作者台消费');
    assert.equal(snapInR2.r1.specialFunds.length, 1, 'getEconomySnapshot.r1 须提供 specialFunds 数组');
    assert.equal(snapInR2.r2.moneyText, '8445 元', 'getEconomySnapshot.r2 须提供 moneyText');
    assert.equal(snapInR2.r2.specialFunds.length, 1, 'getEconomySnapshot.r2 须提供 specialFunds 数组');

    // 独立会话验证首次入 r2 若提供自设初始金额（r2Seed.rmb），优先采用自设额而非写死 8600
    const sCustom = _bootV06Session(liveCard, 'v06_custom_r2seed');
    const fc2 = sCustom.pushTurn('切入第二幕自设金额。', '窗外起风。');
    sCustom.sm.runStoryAction(fc2, 'enter_act2', { closing: false, r2Seed: { rmb: 12000 } });
    assert.equal(sCustom.sm.getEconomySummary(fc2).rmb, 12000, '首次入 r2 提供 r2Seed.rmb 须优先采用自设初始额');
    sCustom.sm.stop();

    // r2 近端台账仅现个人生活费（元）与 r2 专项款，零金银币
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const r2Prompt = _promptText(s.extensionPrompts);
    assert.match(r2Prompt, /个人生活费：8445 元/);
    assert.match(r2Prompt, /专项经费（临床课题经费）：5000 元/);
    assert.doesNotMatch(r2Prompt, /共同旅费|15 金 20 银|silver/, 'r2 台账严禁混入北境金银币');
    s.hostBus.emit('GENERATION_ENDED');

    // 第四幕回 r1 零收支：r1 精准恢复 1520 银、r2 精准保留 8445 元；回看旧楼零收支
    const f6 = s.pushTurn('唤醒她。', '熟悉的晨光洒进木窗。');
    s.sm.runStoryAction(f6, 'enter_act4', { wokeByUser: true });
    assert.equal(s.sm.getEffectiveState().silver, 1520);
    assert.equal(s.sm.getEconomySnapshot(f6).r2.rmb, 8445);
    const savesBeforePeek = s.getReplaceCount();
    assert.equal(s.sm.getEconomySummary(f4).rmb, 8445);
    assert.equal(s.getReplaceCount(), savesBeforePeek, '回看旧楼经济摘要必须零写盘零收支');
    s.sm.stop();
  }
  console.log('2/6 专项研究款隔离、委托预付尾款/四人分账、7日验算、双界隔离与台账防剧透通过');

  // ── 组 3：sm_diary 私人记录 C+B 队列、防未来事实污染、首次补写、重复翻阅零写盘与最小知情 ──
  {
    const s = _bootV06Session(liveCard, 'v06_diary_cb');
    // 先在 r1 积累一条待写素材（供后续在 r2 检验跨场域队列隔离）
    const f1R1 = s.pushTurn('霜叶谷午后小憩。', '妮丝在法术手记里草草记了两行。');
    const mR1 = s.sm.runDiaryAction(f1R1, 'record_material', {
      id: 'mat_r1_c1_d1', owner: 'c1', dayKey: '霜月十二日', dayOrder: 1, text: '霜叶谷松林初雪留影排练'
    });
    const r1QueuedPageId = mR1.meta.queuedPageId;
    assert.ok(r1QueuedPageId);

    const f2 = s.pushTurn('进入第二幕。', '削了一只苹果放在床头柜上。');
    s.sm.runStoryAction(f2, 'enter_act2', { closing: false });

    // 同时记录一条 c2 同日素材，用于验证跨角色素材混用拦截
    s.sm.runDiaryAction(f2, 'record_material', {
      id: 'mat_r2_c2_d20', owner: 'c2', dayKey: '第20天', dayOrder: 20, text: '伊丝娜下夜班拍了一张便利店烤肠照片'
    });

    // 第 20 天素材积累（零额外模型请求）+ 留白日（canWrite: false）
    const m20 = s.sm.runDiaryAction(f2, 'record_material', {
      id: 'mat_r2_c1_d20', owner: 'c1', dayKey: '第20天', dayOrder: 20,
      text: '哥哥今天没捧着报告进来，而是留下来削了一个苹果。', tone: '轻快'
    });
    assert.equal(m20.ok, true);
    assert.equal(m20.needsWrite, false);
    const m21Blank = s.sm.runDiaryAction(f2, 'record_material', {
      id: 'mat_r2_c1_d21', owner: 'c1', dayKey: '第21天', dayOrder: 21,
      text: '下午犯困睡了很久', canWrite: false
    });
    assert.equal(m21Blank.meta.queuedPageId, '', '允许留白日不强制入待写队列');

    // 正文提前念出过一句锚点，先锁定锚点
    s.sm.runDiaryAction(f2, 'lock_prose_anchor', {
      owner: 'c1', dayKey: '第20天', dayOrder: 20, anchorText: '今天是苹果。'
    });

    // 推进到第 100 天（记录新事实与第 30 天另一页）
    const f4 = s.pushTurn('转眼过了一个季度。', '第100天大家一起去旧书店。');
    s.sm.runDiaryAction(f4, 'record_material', {
      id: 'mat_r2_c1_d30', owner: 'c1', dayKey: '第30天', dayOrder: 30,
      text: '第30天解开了一道旧演算本上的难题。'
    });
    s.sm.runDiaryAction(f4, 'record_material', {
      id: 'mat_r2_c1_d100', owner: 'c1', dayKey: '第100天', dayOrder: 100,
      text: '第100天得知的远期新秘密与未来真相'
    });

    // C 路径低频合批计划：第 20 天任务严格隔离，零未来素材污染
    const batchC = s.sm.prepareDiaryBatch(f4);
    assert.equal(batchC.skipped, false);
    const task20 = batchC.tasks.find(t => t.owner === 'c1' && t.dayKey === '第20天');
    assert.ok(task20);
    assert.equal(task20.materialIds.includes('mat_r2_c1_d20'), true);
    assert.equal(task20.materialIds.includes('mat_r2_c2_d20'), false, 'C 合批 c1 任务严禁混入 c2 同日素材');
    assert.equal(task20.materialIds.includes('mat_r2_c1_d100'), false, 'C 合批旧页严禁混入第 100 天新素材');

    // B 路径：在第 100 天首次翻阅第 20 天缺页 -> 仅提供 <=20 天素材，不写盘
    const savesBeforeB = s.getReplaceCount();
    const openMiss = s.sm.runDiaryAction(f4, 'open_page', { owner: 'c1', dayKey: '第20天', readVia: 'shown' });
    assert.equal(openMiss.ok, true);
    assert.equal(openMiss.status, 'needs_backfill');
    assert.equal(openMiss.needsWrite, true);
    assert.equal(openMiss.diskWritten, false);
    assert.equal(s.getReplaceCount(), savesBeforeB, '缺页请求补写简报不产生多余写盘');
    assert.equal(openMiss.meta.brief.materialIds.includes('mat_r2_c1_d100'), false, 'B 路径补第 20 天严禁带入第 100 天新事实');

    // 反例 1：企图混入第 100 天素材 -> ERR_DIARY_FUTURE_POLLUTION 硬拦
    const badFuture = s.sm.runDiaryAction(f4, 'commit_page', {
      owner: 'c1', dayKey: '第20天', dayOrder: 20, source: 'on_demand_b',
      materialIds: ['mat_r2_c1_d20', 'mat_r2_c1_d100'], body: '今天是苹果。其实第100天会怎样呢'
    });
    assert.equal(badFuture.ok, false);
    assert.equal(badFuture.errors[0].code, 'ERR_DIARY_FUTURE_POLLUTION');

    // 反例 1b：跨角色/跨场域素材混入 -> ERR_DIARY_MATERIAL_SCOPE 硬拦
    const badCrossOwnerMat = s.sm.runDiaryAction(f4, 'commit_page', {
      owner: 'c1', dayKey: '第20天', dayOrder: 20, source: 'on_demand_b',
      materialIds: ['mat_r2_c1_d20', 'mat_r2_c2_d20'], body: '今天是苹果。还有便利店烤肠'
    });
    assert.equal(badCrossOwnerMat.ok, false);
    assert.equal(badCrossOwnerMat.errors[0].code, 'ERR_DIARY_MATERIAL_SCOPE', '严禁向 c1 日记页混入 c2 素材');
    const badCrossRealmMat = s.sm.runDiaryAction(f4, 'commit_page', {
      owner: 'c1', dayKey: '第20天', dayOrder: 20, source: 'on_demand_b',
      materialIds: ['mat_r2_c1_d20', 'mat_r1_c1_d1'], body: '今天是苹果。霜叶谷初雪'
    });
    assert.equal(badCrossRealmMat.ok, false);
    assert.equal(badCrossRealmMat.errors[0].code, 'ERR_DIARY_MATERIAL_SCOPE', '严禁向 r2 日记页混入 r1 素材');

    // 反例 2：遗漏正文已锁定原句锚点 -> ERR_DIARY_ANCHOR_MISMATCH 硬拦
    const badAnchor = s.sm.runDiaryAction(f4, 'commit_page', {
      owner: 'c1', dayKey: '第20天', dayOrder: 20, source: 'on_demand_b',
      materialIds: ['mat_r2_c1_d20'], body: '今天天气不错，睡了个午觉。'
    });
    assert.equal(badAnchor.ok, false);
    assert.equal(badAnchor.errors[0].code, 'ERR_DIARY_ANCHOR_MISMATCH');

    // 合法提交第 20 天与第 30 天页面（均先未读）
    const okCommit20 = s.sm.runDiaryAction(f4, 'commit_page', {
      owner: 'c1', dayKey: '第20天', dayOrder: 20, source: 'on_demand_b',
      materialIds: ['mat_r2_c1_d20'], title: '削苹果的一天', body: '今天是苹果。希望明天也是。'
    });
    assert.equal(okCommit20.ok, true);
    s.sm.runDiaryAction(f4, 'commit_page', {
      owner: 'c1', dayKey: '第30天', dayOrder: 30, source: 'batch_c',
      materialIds: ['mat_r2_c1_d30'], title: '旧题解开了', body: '卡了半个月的那道题终于解通了。'
    });

    // 已写页固定保存，企图重写覆盖 -> ERR_DIARY_PAGE_IMMUTABLE
    const badOverwrite = s.sm.runDiaryAction(f4, 'commit_page', {
      owner: 'c1', dayKey: '第20天', dayOrder: 20, body: '今天是苹果。篡改版'
    });
    assert.equal(badOverwrite.ok, false);
    assert.equal(badOverwrite.errors[0].code, 'ERR_DIARY_PAGE_IMMUTABLE');

    // 首次翻阅第 20 天页：仅开放第 20 天知情，第 30 天未读页保持保密
    const read1 = s.sm.runDiaryAction(f4, 'open_page', { owner: 'c1', dayKey: '第20天', readVia: 'shown' });
    assert.equal(read1.status, 'opened_first_time');
    assert.equal(read1.diskWritten, true);
    assert.equal(read1.needsWrite, false);
    const known = s.sm.getDiaryReadKnowledge({ realm: 'r2' });
    assert.equal(known.length, 1, '只读到第 20 天页则仅开放该页知情');
    assert.equal(known[0].dayKey, '第20天');
    const visUi = s.sm.listVisibleDiary({ revealedChars: ['c1'] });
    assert.equal(visUi.pages.length, 1);
    assert.equal(visUi.pages[0].content, '今天是苹果。希望明天也是。');

    // 重复翻阅第 20 天页：直接读缓存，严格零写盘、零额外请求！
    const savesBeforeRepeat = s.getReplaceCount();
    const read2 = s.sm.runDiaryAction(f4, 'open_page', { owner: 'c1', dayKey: '第20天', readVia: 'shown' });
    const read3 = s.sm.runDiaryAction(f4, 'open_page', { owner: 'c1', dayKey: '第20天', readVia: 'shown' });
    assert.equal(read2.status, 'read_cached');
    assert.equal(read2.diskWritten, false);
    assert.equal(read2.needsWrite, false);
    assert.equal(read3.status, 'read_cached');
    assert.equal(s.getReplaceCount(), savesBeforeRepeat, '重复翻阅已读页必须严格零写盘');

    // 跨场域实物隔离：在 r2 企图直接翻阅或提交 r1 实体载体/待写队列 -> ERR_DIARY_REALM_MISMATCH 硬拦
    const badCross = s.sm.runDiaryAction(f4, 'open_page', { realm: 'r1', owner: 'c1', dayKey: '第1天' });
    assert.equal(badCross.ok, false);
    assert.equal(badCross.errors[0].code, 'ERR_DIARY_REALM_MISMATCH');
    const badCrossQueueOpen = s.sm.runDiaryAction(f4, 'open_page', { pageId: r1QueuedPageId, owner: 'c1' });
    assert.equal(badCrossQueueOpen.ok, false);
    assert.equal(badCrossQueueOpen.errors[0].code, 'ERR_DIARY_REALM_MISMATCH', '在 r2 按 pageId 打开 r1 待写队列页必须被拦截');
    const badCrossQueueCommit = s.sm.runDiaryAction(f4, 'commit_page', { pageId: r1QueuedPageId, owner: 'c1', body: '越界补写 r1 页面' });
    assert.equal(badCrossQueueCommit.ok, false);
    assert.equal(badCrossQueueCommit.errors[0].code, 'ERR_DIARY_REALM_MISMATCH', '在 r2 按 pageId 提交 r1 待写队列页必须被拦截');
    s.sm.stop();
  }
  console.log('3/6 sm_diary 四人双侧载体、C+B 旧页防未来污染、锚点固定、重复零写盘与最小知情通过');

  // ── 组 4：日记 D70 关闭自动预写、换版/删楼/断联分支撤回、以及跨聊天续玩完整迁移（经济 + 日记） ──
  {
    const s = _bootV06Session(liveCard, 'v06_diary_branch_resume');
    const f2 = s.pushTurn('在霜叶谷记一页手记。', '妮丝合上法术手记塞回挎包。');
    s.sm.runEconomyAction(f2, 'pay', { amount: 60, label: '空白晶片', txKey: 'tx_resume_chip' });
    s.sm.runEconomyAction(f2, 'settle_period', { periodKey: 'p_resume_d1', days: 1, nights: 1 });
    s.sm.runEconomyAction(f2, 'sell_item', { itemId: 'sold_cloak_1', name: '旧披风', salePrice: 20 });
    s.sm.runDiaryAction(f2, 'record_material', { id: 'm_r1_1', owner: 'c1', dayKey: '霜月十二日', dayOrder: 1, text: '初雪试拍留影晶片顺利成功' });
    s.sm.runDiaryAction(f2, 'commit_page', { owner: 'c1', dayKey: '霜月十二日', dayOrder: 1, source: 'batch_c', body: '初雪里的第一张留影成片封存好了。', markRead: true });
    s.sm.runDiaryAction(f2, 'record_material', { id: 'm_r1_2', owner: 'c2', dayKey: '霜月十三日', dayOrder: 2, text: '伊丝娜在旅店后门挑了张晒太阳的小凳子' });

    // D70：关闭自动预写后，C 合批自动跳过，但既有页与素材完整保留，且 B 首次翻阅仍可按需补写
    const offRes = s.sm.setDiaryAutoPrewrite(false);
    assert.equal(offRes.ok, true);
    assert.equal(offRes.autoPrewrite, false);
    const skippedBatch = s.sm.prepareDiaryBatch(f2);
    assert.equal(skippedBatch.skipped, true);
    assert.equal(skippedBatch.reason, 'auto_prewrite_disabled');
    assert.equal(s.sm.getDiarySnapshot(f2).pages.length, 1, '关闭自动预写必须保留既有已写页');
    assert.equal(s.sm.getDiarySnapshot(f2).materials.length, 2, '关闭自动预写必须保留已积累素材');
    const manualB = s.sm.runDiaryAction(f2, 'open_page', { owner: 'c2', dayKey: '霜月十三日', readVia: 'glimpse' });
    assert.equal(manualB.status, 'needs_backfill');
    assert.equal(manualB.needsWrite, true, '关闭自动预写后主动翻阅缺页仍支持 B 路径按需补写');

    // 删楼撤回：在第 4 楼写入新页后删除该楼（MESSAGE_DELETED），状态自动回退至第 2 楼，无残留
    const f4Del = s.pushTurn('夜里再记一条临时感想。', '她随手折了一张书签。');
    s.sm.runDiaryAction(f4Del, 'record_material', { id: 'm_del_floor', owner: 'c4', dayKey: '霜月十五日', dayOrder: 4, text: '删楼后应撤回的批注' });
    assert.equal(s.sm.getDiarySnapshot(f4Del).materials.some(m => m.id === 'm_del_floor'), true);
    s.context.chat.splice(f4Del - 1, 2);
    s.hostBus.emit('MESSAGE_DELETED');
    assert.equal(s.sm.getDiarySnapshot().materials.some(m => m.id === 'm_del_floor'), false, '删楼后该楼日记素材须同步撤回');

    // 换版撤回 & 迟到补写源分支校验拦截
    const f4 = s.pushTurn('夜里听奥罗拉聊手账。', '奥罗拉在手账里贴了一张干燥的雪松叶。');
    const rec4 = s.sm.runDiaryAction(f4, 'record_material', { id: 'm_r1_f4_sw0', owner: 'c3', dayKey: '霜月十四日', dayOrder: 3, text: '夹进手账的一片雪松叶' });
    const sw0Origin = rec4.meta.material.origin;
    s.context.chat[f4].swipes.push('奥罗拉早早回房歇息，今晚没有打开手账。');
    s.context.chat[f4].swipe_id = 1;
    s.context.chat[f4].mes = s.context.chat[f4].swipes[1];
    s.hostBus.emit('MESSAGE_SWIPED', f4);
    assert.equal(s.sm.getDiarySnapshot(f4).materials.some(m => m.id === 'm_r1_f4_sw0'), false, '换版后旧分支素材须自动撤回');
    const staleCommit = s.sm.runDiaryAction(f4, 'commit_page', {
      owner: 'c3', dayKey: '霜月十四日', dayOrder: 3, body: '夹了一片雪松叶', sourceOrigin: sw0Origin
    });
    assert.equal(staleCommit.ok, false);
    assert.equal(staleCommit.errors[0].code, 'ERR_DIARY_BRANCH_MISMATCH', '迟到补写对应旧分支须撤回拦截');

    // 断联后跨侧日记写入拦截
    s.sm.applyRouteTransition(f4, { act: 6, realm: 'r2', settled: 2, unlinked: true });
    const unlinkCross = s.sm.runDiaryAction(f4, 'record_material', { realm: 'r1', owner: 'c1', dayKey: '断联后', dayOrder: 99, text: '试图越界写入对侧' });
    assert.equal(unlinkCross.ok, false);
    assert.equal(unlinkCross.errors[0].code, 'ERR_DIARY_REALM_ISOLATED');

    // 跨聊天续玩导出与新空白聊天导入：验证经济 + 日记无损继承且旧结算不重触
    const exp = s.sm.exportResumePackage();
    assert.equal(exp.ok, true);
    s.sm.stop();

    const fresh = _bootV06Session(liveCard, 'v06_resumed_chat');
    const imp = fresh.sm.importResumePackage(exp.bundle);
    assert.equal(imp.ok, true);
    const snapEcon = fresh.sm.getEconomySnapshot(0);
    assert.equal(snapEcon.r1.silver, 1120, '跨聊续玩保留 r1 余额 1200 - 60 - 40 + 20 = 1120');
    assert.equal(snapEcon.r2.rmb, 8600, '跨聊续玩保留 r2 余额 8600 元');
    assert.equal(fresh.sm.runEconomyAction(0, 'settle_period', { realm: 'r1', periodKey: 'p_resume_d1', days: 1 }).applied, false, '续玩后旧已结时段不重复扣费');
    assert.equal(fresh.sm.runEconomyAction(0, 'sell_item', { realm: 'r1', itemId: 'sold_cloak_1', salePrice: 20 }).errors[0].code, 'ERR_ITEM_ALREADY_SOLD', '续玩后已售旧物防二次重卖');

    const snapDiary = fresh.sm.getDiarySnapshot(0);
    assert.equal(snapDiary.autoPrewrite, false, '跨聊续玩保留 D70 关闭预写偏好');
    assert.equal(snapDiary.pages.length, 1);
    assert.equal(snapDiary.pages[0].body, '初雪里的第一张留影成片封存好了。', '跨聊续玩保留已写页固定原文');
    assert.equal(snapDiary.pages[0].readByUser, true, '跨聊续玩保留阅读进度');
    assert.equal(snapDiary.materials.some(m => m.id === 'm_r1_f4_sw0'), false, '跨聊续玩自动剔除废弃分支残片');
    // 连续二次跨聊天续玩：经济与日记均按唯一键去重，零嵌套零膨胀
    const exp2 = fresh.sm.exportResumePackage();
    assert.equal(exp2.ok, true);
    fresh.sm.stop();
    const fresh2 = _bootV06Session(liveCard, 'v06_resumed_chat_hop2');
    assert.equal(fresh2.sm.importResumePackage(exp2.bundle).ok, true);
    assert.equal(fresh2.sm.getDiarySnapshot(0).pages.length, 1);
    assert.equal(fresh2.sm.getDiarySnapshot(0).materials.length, 2);
    assert.equal(fresh2.sm.getEconomySnapshot(0).r1.silver, 1120);
    fresh2.sm.stop();
  }
  console.log('4/6 D70 预写开关、换版/断联撤回防线及经济/日记跨聊天续玩迁移通过');

  // ── 组 5：第二批五则密封代表群像与委托/生活事件正反例门禁（e47 / e_chip / e123 / e03 / e130） ──
  {
    const s = _bootV06Session(liveCard, 'v06_events_batch2');
    const f2 = s.pushTurn('沿着驿路逛逛。', '街角飘来烤派与松木香。');

    // (1) e47 北境委托分账：未谈妥委托前反例不触发 -> 谈妥后正例触发
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e47' }).candidate, null, 'e47 反例：未谈妥委托与报酬前不得触发');
    s.sm.recordOpportunity(f2, { id: 'opp_e47', realm: 'r1', topicKey: 'scout_commission', presetIds: ['e47'], flags: { commissionAgreed: true } });
    const hit47 = s.sm.previewTurnEvents({ preferEventId: 'e47' });
    assert.equal(hit47.candidate && hit47.candidate.id, 'e47');
    assert.equal(hit47.hook0801, true);
    assert.match(hit47.candidate.brief, /商队领队与伊丝娜.*公事与私邀分开留白/);

    // (2) e_chip 霜叶谷工坊挑片：不在工坊或仅路过工坊外反例不触发 -> 进工坊且按预算分支触发
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e_chip' }).candidate, null, 'e_chip 反例：不在工坊不得触发');
    s.sm.applyPatch(f2, { locationText: '霜叶谷·老巴特工坊外' });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e_chip' }).candidate, null, 'e_chip 反例：仅路过工坊外不得抢跑触发');
    s.sm.applyPatch(f2, { locationText: '霜叶谷·老巴特冰晶工坊' });
    const hitChipNorm = s.sm.previewTurnEvents({ preferEventId: 'e_chip' });
    assert.equal(hitChipNorm.candidate && hitChipNorm.candidate.phase, 'pick_practice_and_refined');
    assert.match(hitChipNorm.candidate.brief, /一连退回三块.*不自动扣款/);
    s.sm.applyPatch(f2, { silver: 100 });
    const hitChipTight = s.sm.previewTurnEvents({ preferEventId: 'e_chip' });
    assert.equal(hitChipTight.candidate && hitChipTight.candidate.phase, 'pick_tight_budget');

    // (3) e123 温泉镇澡票/生活互动：不在温泉镇反例 -> 仅在温泉镇缺前提反例 -> 凑澡票正例 & 晚饭照管正例
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e123' }).candidate, null, 'e123 反例：不在温泉镇不触发');
    s.sm.applyPatch(f2, { locationText: '温泉镇·石砌浴场外' });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e123' }).candidate, null, 'e123 反例：缺少凑票或晚饭照管前提不强行触发');
    s.sm.recordOpportunity(f2, { id: 'opp_e123', realm: 'r1', topicKey: 'hotspring_bath', presetIds: ['e123'], flags: { groupTicket: true } });
    const hit123Ticket = s.sm.previewTurnEvents({ preferEventId: 'e123' });
    assert.equal(hit123Ticket.candidate && hit123Ticket.candidate.phase, 'group_ticket');
    assert.match(hit123Ticket.candidate.brief, /十次澡票一册二十银/);
    s.sm.recordOpportunity(f2, { id: 'opp_e123', realm: 'r1', topicKey: 'hotspring_bath', presetIds: ['e123'], flags: { groupTicket: false, dinnerCovered: true } });
    const hit123Stay = s.sm.previewTurnEvents({ preferEventId: 'e123' });
    assert.equal(hit123Stay.candidate && hit123Stay.candidate.phase, 'bath_stay');
    assert.match(hit123Stay.candidate.brief, /奥罗拉与古兰.*酸梅水/);
    // e123 在场守卫反例：c3/c4 不在场时 bath_stay 拦截，c2 不在场时 group_ticket 拦截
    s.sm.applyRouteTransition(f2, { present: ['c1'] });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e123' }).candidate, null, 'e123 反例：c3/c4 不在场不得触发 bath_stay');
    s.sm.recordOpportunity(f2, { id: 'opp_e123', realm: 'r1', topicKey: 'hotspring_bath', presetIds: ['e123'], flags: { groupTicket: true, dinnerCovered: false } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e123' }).candidate, null, 'e123 反例：c2 不在场不得触发 group_ticket');
    s.sm.applyRouteTransition(f2, { present: null });

    // r2 专属事件 e03/e130 在 r1 严禁触发
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e03' }).candidate, null, 'e03 反例：r1 第一幕严禁触发');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e130' }).candidate, null, 'e130 反例：r1 第一幕严禁触发');

    // 切入第二幕 r2：测试 e03 旧本子记录交互 & e130 借笔记批注交互（且 r1 的 e47 在 r2 必屏蔽）
    const f4 = s.pushTurn('进入第二幕。', '桌边摆着一叠笔记。');
    s.sm.runStoryAction(f4, 'enter_act2', { closing: false });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e47' }).candidate, null, 'e47 反例：r2 不得触发北境委托');
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e03' }).candidate, null, 'e03 反例：无旧本子或日记前提不触发');
    s.sm.recordOpportunity(f4, { id: 'opp_e03', realm: 'r2', topicKey: 'old_notebook_quiz', presetIds: ['e03'], flags: { hasOldNotebook: true, c1Fatigued: true } });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e03' }).candidate, null, 'e03 反例：精神不济时不得强拉出题');
    s.sm.recordOpportunity(f4, { id: 'opp_e03', realm: 'r2', topicKey: 'old_notebook_quiz', presetIds: ['e03'], flags: { hasOldNotebook: true, c1Fatigued: false, hasExistingQuiz: true } });
    const hit03 = s.sm.previewTurnEvents({ preferEventId: 'e03' });
    assert.equal(hit03.candidate && hit03.candidate.phase, 'existing_quiz');
    assert.match(hit03.candidate.brief, /旧演算本.*姓名栏旁/);

    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e130' }).candidate, null, 'e130 反例：未借过笔记不凭空编批注');
    s.sm.recordOpportunity(f4, { id: 'opp_e130', realm: 'r2', topicKey: 'borrowed_notes_margin', presetIds: ['e130'], flags: { notesLentWithMargins: true, mindMarginNotes: true } });
    const hit130 = s.sm.previewTurnEvents({ preferEventId: 'e130' });
    assert.equal(hit130.candidate && hit130.candidate.phase, 'respect_copy');
    assert.match(hit130.candidate.brief, /复印副本/);
    s.sm.stop();
  }
  console.log('5/6 第二批五则密封代表事件（e47/e_chip/e123/e03/e130）正反例与跨界隔离通过');

  // ── 组 6：旧档（0.4.0-a08 / 0.5.0-b04 / 0.8.0-v05）幂等无损迁移校验 ──
  {
    const firstMes = liveCard.data.first_mes;
    const f0Digest = (function () {
      const tmp = _bootV06Session(liveCard, 'v06_digest_probe');
      const d = tmp.sm.getTrace(0).digest;
      const c = tmp.sm.getTrace(0).chainDigest;
      tmp.sm.stop();
      return { digest: d, chainDigest: c };
    })();

    // (a) 0.4.0-a08 旧档（无 _mem/_events/_story/_economy/_diary，仅保留 1096 银币）
    const legacyA08Chat = [{
      name: liveCard.data.name, is_user: false, mes: firstMes, swipes: [firstMes], swipe_id: 0,
      variables: [{
        stat_data: {
          silver: 1096, locationText: '石木旅店·二楼客房', dateText: '霜月十二日', weather: '雪夜',
          watchState: '走针平稳', activity: '整理笔记', bonds: { c1: 86, c2: 63, c3: 67, c4: 82 },
          bondAt: {}, bondEvents: [], outfits: {}, vitals: {}, todos: ['整理草图'], items: [],
          crystal: { status: 'sealed', at: 0, swipe: 0, digest: f0Digest.digest }
        },
        _okh_meta: {
          _act: 1, _realm: 'r1',
          _meta: { schemaVersion: 2, chatScope: '0::legacy_a08', messageId: 0, swipeId: 0, digest: f0Digest.digest, chainDigest: f0Digest.chainDigest, parentMessageId: -1, parentSwipeId: -1, parentDigest: '', rev: 5, appliedTokens: [] },
          _route: { closing: false, fromRealm: '', phase: '', settled: 0, unlinked: false, present: null, gates: [], freshGates: [] }
        }
      }]
    }];
    const sA08 = _bootV06Session(liveCard, 'legacy_a08', legacyA08Chat);
    assert.equal(sA08.sm.getEffectiveState().silver, 1096, '0.4.0-a08 旧档 1096 银币无损保留不重置');
    assert.equal(sA08.sm.getEconomySummary(0).silver, 1096);
    assert.equal(sA08.sm.listVisibleDiary().pages.length, 0);
    // 再次 ensureInitialized 严格幂等
    const savesBefore = sA08.getReplaceCount();
    assert.equal(sA08.sm.ensureInitialized().status, 'already_initialized');
    assert.equal(sA08.getReplaceCount(), savesBefore, '旧档迁移后重复初始化零多余写盘');
    sA08.sm.stop();

    // (b) 0.5.0-b04 旧档（含 _mem / _calibrations / _bookmarks，无 _story / _economy / _diary）
    const legacyB04Chat = [{
      name: liveCard.data.name, is_user: false, mes: firstMes, swipes: [firstMes], swipe_id: 0,
      variables: [{
        stat_data: {
          silver: 1180, locationText: '谷口驿镇·旧书摊', dateText: '霜月十三日', weather: '多云',
          watchState: '走针平稳', activity: '逛旧书摊', bonds: { c1: 86, c2: 62, c3: 66, c4: 82 },
          bondAt: {}, bondEvents: [], outfits: {}, vitals: {}, todos: ['周日逛旧书市'], items: [],
          crystal: { status: 'pending', at: -1, swipe: -1, digest: '' }
        },
        _okh_meta: {
          _act: 1, _realm: 'r1',
          _meta: { schemaVersion: 2, chatScope: '0::legacy_b04', messageId: 0, swipeId: 0, digest: f0Digest.digest, chainDigest: f0Digest.chainDigest, parentMessageId: -1, parentSwipeId: -1, parentDigest: '', rev: 7, appliedTokens: [] },
          _route: { closing: false, fromRealm: '', phase: '', settled: 0, unlinked: false, switchCutSeq: -1, unlinkCutSeq: -1, present: null, gates: [], freshGates: [] },
          _mem: { seq: 1, records: [{ id: 'm_b04_1', seq: 1, realm: 'r1', act: 1, kind: 'promise', topic: 'bookshop', text: '周日一起逛旧书市', actors: ['c1'], audience: ['user', 'c1'], status: 'open', origin: { chatScope: '0::legacy_b04', messageId: 0, swipeId: 0, digest: f0Digest.digest } }] }
        }
      }]
    }];
    const sB04 = _bootV06Session(liveCard, 'legacy_b04', legacyB04Chat);
    assert.equal(sB04.sm.getEffectiveState().silver, 1180, '0.5.0-b04 旧档 1180 银币无损保留');
    assert.equal(sB04.sm.getEconomySnapshot(0).r1.silver, 1180);
    assert.equal(sB04.sm.getEconomySnapshot(0).r2, null);
    assert.equal(sB04.sm.recallMemories({ viewer: 'user', queryText: '旧书市' }).length, 1);
    sB04.sm.stop();

    // (c) 0.8.0-v05 旧档（已在 r2 第二幕且 _story.sides.r1 保存了 1540 银，无 _economy/_diary）
    const legacyV05Chat = [{
      name: liveCard.data.name, is_user: false, mes: firstMes, swipes: [firstMes], swipe_id: 0,
      variables: [{
        stat_data: {
          silver: 0, locationText: '圣白桦特护区·七号房间', dateText: '十一月十二日', weather: '深秋清冷',
          watchState: '走针平稳', activity: '陪妮丝核对本子', bonds: { c1: 85, c2: 60, c3: 64, c4: 72 },
          bondAt: {}, bondEvents: [], outfits: {}, vitals: {}, todos: ['陪妮丝参加讨论'], items: [],
          crystal: { status: 'pending', at: -1, swipe: -1, digest: '' }
        },
        _okh_meta: {
          _act: 2, _realm: 'r2',
          _meta: { schemaVersion: 2, chatScope: '0::legacy_v05', messageId: 0, swipeId: 0, digest: f0Digest.digest, chainDigest: f0Digest.chainDigest, parentMessageId: -1, parentSwipeId: -1, parentDigest: '', rev: 9, appliedTokens: [] },
          _route: { closing: false, fromRealm: '', phase: '', settled: 0, unlinked: false, switchCutSeq: 3, unlinkCutSeq: -1, present: null, gates: [], freshGates: [] },
          _mem: { seq: 3, records: [] },
          _story: { sides: { r1: { silver: 1540, locationText: '暖海港·炉边面包铺' }, r2: null }, linked: false }
        }
      }]
    }];
    const sV05 = _bootV06Session(liveCard, 'legacy_v05', legacyV05Chat);
    const snapV05 = sV05.sm.getEconomySnapshot(0);
    assert.equal(snapV05.r1.silver, 1540, '0.8.0-v05 旧档须从 _story.sides.r1 无损继承 1540 银');
    assert.equal(snapV05.r2.rmb, 8600, '0.8.0-v05 r2 旧档自动补足默认 8600 元个人生活费');
    assert.equal(Object.keys(sV05.context.chat[0].variables[0].stat_data).length, 14, '迁移后公开 stat_data 严守 14 字段契约');
    sV05.sm.stop();
  }
  console.log('6/6 旧档（0.4.0-a08 / 0.5.0-b04 / 0.8.0-v05）幂等无损迁移与 14 字段公开槽隔离通过');
}

if (require.main === module) {
  runV06Tests();
}

module.exports = { runV06Tests: runV06Tests };
