/**
 * @module      test_b03
 * @updated     2026-12-25 09:16
 * @status      active
 * @reason      全面验证 v0.2 B03（D36 + D86 无插件跨聊天续玩：「第二幕的空椅子」首轮衔接、停止重试/换版、连续二次换聊去重防嵌套、未回复草稿取回与五类失败回滚保护）
 * @deps        png_card_codec
 * @provides    { runB03Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const ROOT = path.resolve(__dirname, '..');
const DELIVERED_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');

function _clone(val) {
  return JSON.parse(JSON.stringify(val));
}

function _createMultiChatHarness(card) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const localStore = Object.create(null);
  const chatMetas = Object.create(null);
  const chats = Object.create(null);
  const extensionPrompts = {};

  let activeCharacterId = 0;
  let activeChatId = '';
  let extraModelCalls = 0;
  let setChatMessagesCalls = 0;
  let failNextVarWrite = false;

  function createBlankChat(chatId) {
    chats[chatId] = [
      {
        name: card.data.name,
        is_user: false,
        mes: card.data.first_mes,
        swipes: [card.data.first_mes],
        swipe_id: 0,
        variables: []
      }
    ];
    chatMetas[chatId] = {};
    return chats[chatId];
  }

  createBlankChat('chat_origin');
  activeChatId = 'chat_origin';

  const context = {
    get characterId() { return activeCharacterId; },
    get chatId() { return activeChatId; },
    get chat() { return chats[activeChatId]; },
    get chatMetadata() { return chatMetas[activeChatId]; },
    name1: '旅人',
    extensionPrompts: extensionPrompts,
    characters: [
      { name: card.data.name, data: { extensions: _clone(card.data.extensions) } },
      { name: '无关测试角色', data: { extensions: {} } }
    ],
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
    generateQuietPrompt: function () {
      extraModelCalls += 1;
      throw new Error('D36 跨聊天续玩严禁发起额外模型请求');
    },
    saveChatConditional: function () {},
    saveMetadataDebounced: function () {}
  };

  const textareaEl = { value: '', dispatchEvent: function () {} };

  const tavernHelper = {
    getVariables: function (opt) {
      const msg = context.chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      return _clone((msg.variables && msg.variables[sw]) || {});
    },
    replaceVariables: function (payload, opt) {
      if (failNextVarWrite) {
        failNextVarWrite = false;
        throw new Error('simulated_var_write_error');
      }
      const msg = context.chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      if (!Array.isArray(msg.variables)) msg.variables = [];
      msg.variables[sw] = _clone(payload);
    },
    setChatMessages: function (updates) {
      setChatMessagesCalls += 1;
      for (const u of updates) {
        const msg = context.chat[u.message_id];
        if (msg) {
          msg.mes = u.message;
          msg.swipes = Array.isArray(u.swipes) ? u.swipes.slice() : [u.message];
          msg.swipe_id = Number.isInteger(u.swipe_id) ? u.swipe_id : 0;
        }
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
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(localStore, k) ? localStore[k] : null; },
      setItem: function (k, v) { localStore[k] = String(v); },
      removeItem: function (k) { delete localStore[k]; }
    },
    document: {
      getElementById: function (id) { return id === 'send_textarea' ? textareaEl : null; }
    },
    Event: function (t) { this.type = t; },
    CustomEvent: function (t, init) { this.type = t; this.detail = init && init.detail; },
    dispatchEvent: function () {},
    addEventListener: function () {},
    removeEventListener: function () {},
    setTimeout: setTimeout,
    clearTimeout: clearTimeout
  };
  fakeWin.parent = fakeWin;

  vm.runInNewContext(card.data.extensions.tavern_helper.scripts[1].content, {
    window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array
  });
  const uiNoMount = card.data.extensions.tavern_helper.scripts[0].content
    .replace(/\nOKH\.mount\(\);\n\}\)\(\);$/, '\nwindow.__OKH_MODS__ = OKH;\n})();');
  vm.runInNewContext(uiNoMount, { window: fakeWin, globalThis: fakeWin });

  const uiHost = fakeWin.__OKH_MODS__.host.createHost();

  function switchToChat(chatId, createIfMissing) {
    if (createIfMissing && !chats[chatId]) createBlankChat(chatId);
    activeChatId = chatId;
    hostBus.emit('CHAT_CHANGED');
  }

  function simulateOutgoingPrompt(genType) {
    hostBus.emit('GENERATION_STARTED', genType || 'normal', {}, false);
    const out = [{ role: 'system', content: [card.data.description, card.data.personality, card.data.scenario].filter(Boolean).join('\n') }];
    for (let i = 0; i < card.data.character_book.entries.length; i++) {
      const e = card.data.character_book.entries[i];
      if (e.enabled !== false && e.constant) {
        out.push({ role: 'system', content: e.content });
      }
    }
    for (let m = 0; m < context.chat.length; m++) {
      const msg = context.chat[m];
      out.push({
        role: msg.is_user ? 'user' : 'assistant',
        content: msg.mes,
        audience: msg.audience,
        relayedToUser: msg.relayedToUser
      });
    }
    const injected = [];
    for (const k of Object.keys(extensionPrompts)) {
      const ep = extensionPrompts[k];
      if (ep && ep.value && ep.position >= 0) {
        out.push({ role: 'system', content: ep.value });
        injected.push(ep.value);
      }
    }
    const audit = fakeWin.__OKH_STATE__.getPromptAudits;
    hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: out, dryRun: false });
    const latestAudits = audit ? audit() : [];
    return {
      fullText: out.map(function (x) { return x.content; }).join('\n'),
      injectedText: injected.join('\n'),
      latestAudit: latestAudits[latestAudits.length - 1] || null
    };
  }

  return {
    api: fakeWin.__OKH_STATE__,
    uiHost: uiHost,
    chats: chats,
    hostBus: hostBus,
    textareaEl: textareaEl,
    switchToChat: switchToChat,
    createBlankChat: createBlankChat,
    simulateOutgoingPrompt: simulateOutgoingPrompt,
    setCharacterId: function (id) { activeCharacterId = id; },
    triggerNextVarWriteFailure: function () { failNextVarWrite = true; },
    getExtraModelCalls: function () { return extraModelCalls; },
    getSetChatMessagesCalls: function () { return setChatMessagesCalls; }
  };
}

function _countOccurrences(haystack, needle) {
  if (!haystack || !needle) return 0;
  return haystack.split(needle).length - 1;
}

function runB03Tests() {
  const card = decodePngCard(fs.readFileSync(DELIVERED_PNG));
  assert.match(card.data.character_version, /^(?:0\.(?:5\.0-b0[3-9]|6\.0-c0[1-9]|7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);

  // 1. D36 必验用例 · 「第二幕的空椅子」：跨聊天导出 -> 新空白聊天恢复 -> 玩家直接回“好。” / “我只能打电话” / 转去打牌提起旧约
  const h = _createMultiChatHarness(card);
  h.uiHost.writeZeroState({ begun: true, name: '瑾岐橘', about: '沉稳细致的兄长' });

  // 在源聊天先完成第一幕看海旧约 + 一条旁场私话，随后进入第二幕停在妮丝问空椅子
  h.chats.chat_origin.push({ name: '瑾岐橘', is_user: true, mes: '等以后有机会，我一定带你去暖海边看海。' });
  const act1Reply = [
    '妮丝眼睛弯成月牙，用力点头答应下来。',
    '\x3c!-- cutaway:reader_only --\x3e走廊拐角处，伊丝娜悄悄把替哥哥求来的平安护符塞进信封里没吭声。\x3c!-- /cutaway --\x3e',
    '妮丝：[开心]“那哥哥可要记牢啦，我们要一起去看海！”',
    '<UpdateVariable>',
    "_.insert('memories', { topic: '看海之约', kind: 'promise', text: '答应过以后带妮丝一起去看海', actors: ['c1'] });",
    "_.insert('memories', { topic: '秘密护符', kind: 'fact', text: '伊丝娜私下把平安护符塞进信封未告诉哥哥', actors: ['c2'] });",
    '</UpdateVariable>'
  ].join('\n');
  h.chats.chat_origin.push({ name: card.data.name, is_user: false, mes: act1Reply, swipes: [act1Reply], swipe_id: 0, variables: [] });
  h.hostBus.emit('MESSAGE_RECEIVED', 2);

  // 切入第二幕（r2 / act 2），尾楼停在妮丝提问“你要是也去，坐我这边好不好？”（哥哥尚未回答），且尾楼之后附带一条系统提示尾楼干扰项
  h.chats.chat_origin.push({ name: '瑾岐橘', is_user: true, mes: '我推门走近床边，看看她手里折起来的单子。' });
  const act2ChairReply = [
    '🕰 14:20 ｜ 单人休养室·靠窗床畔',
    '午后的微光落在浅色床单与空着的陪护椅上。妮丝把写着几行问题的纸页往旁边推了推，抬头望向你。',
    '\x3c!-- cutaway:reader_only --\x3e门外走廊尽头，奥罗拉正低声核对下午的排班表。\x3c!-- /cutaway --\x3e',
    '妮丝：[认真]“你要是也去，坐我这边好不好？”',
    '<UpdateVariable>',
    "_.set('locationText', '单人休养室·靠窗床畔');",
    "_.set('dateText', '十一月十四日');",
    "_.set('weather', '晴朗微凉');",
    "_.set('todos', ['下午的治疗方案讨论会']);",
    '</UpdateVariable>'
  ].join('\n');
  h.chats.chat_origin.push({ name: card.data.name, is_user: false, mes: act2ChairReply, swipes: [act2ChairReply], swipe_id: 0, variables: [] });
  h.hostBus.emit('MESSAGE_RECEIVED', 4);
  h.api.applyRouteTransition(4, { realm: 'r2', act: 2, phase: 'a2_init', closing: false });
  // 附加一条 is_system 尾楼验证导出能准确跳过系统尾楼
  h.chats.chat_origin.push({ name: 'System', is_user: false, is_system: true, mes: '[系统通知：自动备份完成]' });

  const exported1 = h.uiHost.exportResume({ saveLocal: true });
  assert.equal(exported1.ok, true);
  assert.equal(exported1.bundle.preview.locationText, '单人休养室·靠窗床畔');
  assert.equal(exported1.bundle.preview.clockText, '14:20');
  assert.match(exported1.bundle.preview.lastLine, /你要是也去，坐我这边好不好？/);
  assert.doesNotMatch(exported1.bundle.tailSceneText, /UpdateVariable|cutaway|排班表/, '续玩尾段必须剥离变量指令与旁场私话');

  // 新建空白聊天 chat_chair_yes：验证默认不自动覆盖（保留新游戏初雪开场），玩家主动导入后才替换 0 楼
  h.switchToChat('chat_chair_yes', true);
  assert.match(h.chats.chat_chair_yes[0].mes, /往左边一点/, '未主动点击继续上次前，新建聊天必须保持默认新游戏开场');

  const slotRead = h.uiHost.readLocalResumeSlot();
  assert.equal(slotRead.ok, true);
  const impYes = h.uiHost.importResume(slotRead.bundle, { allowReplaceZeroOnly: true });
  assert.equal(impYes.ok, true);
  assert.ok(h.getSetChatMessagesCalls() >= 1, '恢复 0 楼应调用 TavernHelper.setChatMessages 同步宿主首楼');
  assert.equal(h.uiHost.readZeroState().name, '瑾岐橘', '源聊天的本局自设称呼应随续玩恢复，不被空白新局覆盖');
  assert.equal(h.uiHost.readZeroState().about, '沉稳细致的兄长');
  assert.doesNotMatch(h.chats.chat_chair_yes[0].mes, /往左边一点|三秒/, '续玩 0 楼不得残留第一幕初雪倒数默认问候');
  assert.match(h.chats.chat_chair_yes[0].mes, /妮丝：\[认真\]“你要是也去，坐我这边好不好？”/);

  // 玩家在新聊天首轮直接回一句：“好。”
  h.chats.chat_chair_yes.push({ name: '瑾岐橘', is_user: true, mes: '好。' });
  h.hostBus.emit('MESSAGE_SENT', 1);
  const pYes = h.simulateOutgoingPrompt('normal');
  h.hostBus.emit('GENERATION_ENDED');

  assert.equal(_countOccurrences(pYes.fullText, '你要是也去，坐我这边好不好？'), 1, '末句问话应准确出现 1 次，无重复末句');
  assert.doesNotMatch(pYes.fullText, /往左边一点|冰晶片边缘，三点金光/, '第一幕默认开场严禁混入续玩首轮请求');
  assert.doesNotMatch(pYes.fullText, /<UpdateVariable>[\s\S]*?<\/UpdateVariable>|排班表|平安护符/, '旧变量指令闭合块与未转述旁场私话严禁混入续玩首轮请求');
  assert.doesNotMatch(pYes.injectedText, /共同旅费：.*银/, '第二幕 r2 现场台账不得混入第一场域金银币');
  assert.match(pYes.injectedText, /所在位置：单人休养室·靠窗床畔[\s\S]*当前行程与约定：下午的治疗方案讨论会/);
  assert.equal(pYes.latestAudit.realm, 'r2');
  assert.equal(pYes.latestAudit.act, 2);
  assert.equal(pYes.latestAudit.suspendedLeakCount, 0, '第一场域静态世界书须在续玩首轮被完整挂起隔离');
  assert.deepEqual(Array.from(pYes.latestAudit.lockedLeakIds), []);

  // 平行分支测试 B & C：同一续玩包导入新聊天，玩家回“我只能打电话”或“先打牌吧，顺便还记得以前答应你的看海吗？”
  h.switchToChat('chat_chair_cards', true);
  assert.equal(h.uiHost.importResume(slotRead.bundle).ok, true);
  h.chats.chat_chair_cards.push({ name: '瑾岐橘', is_user: true, mes: '今天先不提这个，来打牌吧。说起来，我还记得以前答应过带你去看海。' });
  h.hostBus.emit('MESSAGE_SENT', 1);
  const pCards = h.simulateOutgoingPrompt('normal');
  h.hostBus.emit('GENERATION_ENDED');
  assert.match(pCards.injectedText, /\[仅你本人记得的过往经历，眼前同伴未亲历\] 答应过以后带妮丝一起去看海/, '跨聊天后第二幕仍能按 D44/D45 单次召回切前看海旧约');
  assert.equal(h.getExtraModelCalls(), 0);
  console.log('1/5 D36「第二幕的空椅子」跨聊天首轮“好。”接话、零默认开场/旧指令/旁场混入与跨界旧约召回通过');

  // 2. 首轮停止重试（GENERATION_STOPPED）、重生成（regenerate）与换回复（swipe）前情一致性
  h.switchToChat('chat_retry', true);
  assert.equal(h.uiHost.importResume(slotRead.bundle).ok, true);
  h.chats.chat_retry.push({ name: '瑾岐橘', is_user: true, mes: '好，我坐你左手边。' });
  h.hostBus.emit('MESSAGE_SENT', 1);
  const pTry1 = h.simulateOutgoingPrompt('normal');
  // 模拟首轮流式中途点击停止，随后重新点击发送
  h.hostBus.emit('GENERATION_STOPPED');
  assert.equal(h.api.getInjectionSnapshot().ids.length, 0, '停止生成后单飞注入槽必须清零无残留');
  const pTry2 = h.simulateOutgoingPrompt('normal');
  h.hostBus.emit('GENERATION_ENDED');
  assert.equal(pTry1.injectedText, pTry2.injectedText, '首轮停止后重试应重建完全一致的前情与台账');

  // 首轮落地 swipe 0 后再换回复至 swipe 1
  const r2Swipe0 = "妮丝松了口气，把椅子往床边拉近了些。\n<UpdateVariable>\n_.add('bonds.c1', 2);\n</UpdateVariable>";
  const r2Swipe1 = "妮丝抿嘴一笑，拍了拍身旁的椅垫。\n<UpdateVariable>\n_.add('bonds.c1', 1);\n</UpdateVariable>";
  h.chats.chat_retry.push({ name: card.data.name, is_user: false, mes: r2Swipe0, swipes: [r2Swipe0, r2Swipe1], swipe_id: 0, variables: [] });
  h.hostBus.emit('MESSAGE_RECEIVED', 2);
  assert.equal(h.api.getEffectiveState().bonds.c1, 87);

  const pRegen = h.simulateOutgoingPrompt('regenerate');
  h.hostBus.emit('GENERATION_ENDED');
  assert.equal(pRegen.latestAudit.realm, 'r2', '重生成首轮回复不得退回第一幕初值');
  h.chats.chat_retry[2].swipe_id = 1;
  h.chats.chat_retry[2].mes = r2Swipe1;
  h.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(h.api.getEffectiveState().bonds.c1, 86, '首轮换回复应基于 0 楼续玩起点 85 准确结算为 86 而非叠加');
  console.log('2/5 续玩首轮停止重试、重生成与换回复（Swipe）因果基线核验通过');

  // 3. 连续换两次聊天（chat_origin -> chat_hop1 -> chat_hop2）：按原始出处去重、零嵌套、废弃分支告白零残留
  h.switchToChat('chat_hop_base', true);
  h.chats.chat_hop_base.push({ name: '瑾岐橘', is_user: true, mes: '记一下我们的约定。' });
  const hopConfessAbandoned = [
    '奥罗拉在廊下轻声向你表白了心意。',
    '<UpdateVariable>',
    "_.insert('memories', { id: 'm_confess_c3', kind: 'bond', text: '奥罗拉在廊下向哥哥表白心意', actors: ['c3'] });",
    '</UpdateVariable>'
  ].join('\n');
  const hopNormalKept = [
    '妮丝和你约好周末一起去海岬看海。',
    '<UpdateVariable>',
    "_.insert('memories', { id: 'm_sea_promise', kind: 'promise', text: '和妮丝约好周末一起去海岬看海', actors: ['c1'] });",
    '</UpdateVariable>'
  ].join('\n');
  h.chats.chat_hop_base.push({
    name: card.data.name,
    is_user: false,
    mes: hopConfessAbandoned,
    swipes: [hopConfessAbandoned, hopNormalKept],
    swipe_id: 0,
    variables: []
  });
  h.hostBus.emit('MESSAGE_RECEIVED', 2);
  // 换版丢弃 swipe 0 的表白，保留 swipe 1 的看海约定，并添加一条 D71 手动补录与一条收藏
  h.chats.chat_hop_base[2].swipe_id = 1;
  h.chats.chat_hop_base[2].mes = hopNormalKept;
  h.hostBus.emit('MESSAGE_SWIPED', 2);
  h.api.applyMemoryCalibration({ op: 'add', kind: 'preference', text: '妮丝偏爱刚出炉的苹果派', syncTodo: false });
  h.uiHost.saveStateBookmark({ id: 'bm_sea_2', messageId: 2, title: '海岬之约', summary: '和妮丝约好周末去海岬看海' });

  // 第一次迁移：chat_hop_base -> chat_hop1
  const bundleHop1 = h.uiHost.exportResume().bundle;
  h.switchToChat('chat_hop1', true);
  assert.equal(h.uiHost.importResume(bundleHop1).ok, true);
  // 在 chat_hop1 中再次写入同一 id 的微调进展并推进一轮
  h.chats.chat_hop1.push({ name: '瑾岐橘', is_user: true, mes: '把防风披风也带上吧。' });
  const hop1Reply = [
    '妮丝把防风披风叠好放进行囊。',
    '<UpdateVariable>',
    "_.add('silver', -30);",
    "_.insert('memories', { id: 'm_sea_promise', kind: 'promise', text: '和妮丝约好周末带防风披风一起去海岬看海', actors: ['c1'] });",
    '</UpdateVariable>'
  ].join('\n');
  h.chats.chat_hop1.push({ name: card.data.name, is_user: false, mes: hop1Reply, swipes: [hop1Reply], swipe_id: 0, variables: [] });
  h.hostBus.emit('MESSAGE_RECEIVED', 2);

  // 第二次迁移：chat_hop1 -> chat_hop2
  const bundleHop2 = h.uiHost.exportResume().bundle;
  assert.equal(bundleHop2.bundle, undefined, '连续迁移严禁嵌套上一次的续玩包');
  const seaRecsInHop2 = bundleHop2.protectedState._mem.records.filter(function (r) { return r.id === 'm_sea_promise'; });
  assert.equal(seaRecsInHop2.length, 1, '连续换两次聊天后同一约定必须折叠去重为唯一 1 份');
  assert.equal(seaRecsInHop2[0].origin.chatScope, '0::chat_hop_base', '去重后仍须保留最原始的来源聊天标识');
  assert.equal(
    bundleHop2.protectedState._mem.records.some(function (r) { return /表白/.test(r.text); }),
    false,
    '已在源聊天换版丢弃的另一版告白不得带入后续聊天'
  );

  h.switchToChat('chat_hop2', true);
  assert.equal(h.uiHost.importResume(bundleHop2).ok, true);
  assert.equal(h.api.getEffectiveState().silver, 1170);
  const visHop2 = h.api.listVisibleMemories({ revealedChars: ['c1', 'c3'] });
  assert.equal(visHop2.items.filter(function (m) { return /海岬看海/.test(m.text); }).length, 1);
  assert.equal(visHop2.items.filter(function (m) { return /苹果派/.test(m.text); }).length, 1, 'D71 手动补录经历跨两次换聊仍完好保留 1 份');
  assert.equal(h.uiHost.getStateBookmarks().length, 1, '源聊天有效个人收藏随续玩保留文本可读');
  console.log('3/5 连续换两次聊天（0 嵌套、按原始出处唯一去重、换版废弃告白零残留、收藏迁移）通过');

  // 4. 最后一轮中止或仅发出玩家消息尚未获回复：从最近可信助手楼恢复，并保留未处理玩家输入供取回（不自动重发）
  h.switchToChat('chat_interrupted', true);
  h.chats.chat_interrupted.push({ name: '瑾岐橘', is_user: true, mes: '我们先去工坊门口看看。' });
  const okAssistantFloor = "妮丝在工坊木牌前停下脚步。\n<UpdateVariable>\n_.add('silver', -10);\n</UpdateVariable>";
  h.chats.chat_interrupted.push({ name: card.data.name, is_user: false, mes: okAssistantFloor, swipes: [okAssistantFloor], swipe_id: 0, variables: [] });
  h.hostBus.emit('MESSAGE_RECEIVED', 2);
  // 玩家又发了一条消息但生成中断，尚未产生第 4 楼助手回复，且底部输入框还有半句补充
  h.chats.chat_interrupted.push({ name: '瑾岐橘', is_user: true, mes: '我顺手帮她拂去披肩上的雪沫。' });
  h.textareaEl.value = '问问她冷不冷。';

  const interruptedExport = h.uiHost.exportResume();
  assert.equal(interruptedExport.ok, true);
  assert.equal(interruptedExport.bundle.source.messageId, 2, '应以最近可信助手楼(#2)作为状态恢复落点');
  assert.match(interruptedExport.bundle.pendingUserDraft, /拂去披肩上的雪沫/);
  assert.match(interruptedExport.bundle.pendingUserDraft, /问问她冷不冷/);

  h.textareaEl.value = '';
  h.switchToChat('chat_interrupted_dst', true);
  const impInterrupted = h.uiHost.importResume(interruptedExport.bundle);
  assert.equal(impInterrupted.ok, true);
  assert.equal(h.chats.chat_interrupted_dst.length, 1, '恢复续玩不得自动代玩家重发末尾未完成消息');
  assert.equal(h.api.getEffectiveState().silver, 1190);
  assert.match(impInterrupted.pendingUserDraft, /拂去披肩上的雪沫/);
  console.log('4/5 末尾中断未获回复轮次的可信落点回退与未处理玩家输入草稿保留（不自动重发）通过');

  // 5. 五类失败处理保护：损坏 JSON、错误角色卡包、不兼容高版本、已在玩非空聊天防覆盖、底层写入异常原子回滚原开场
  h.switchToChat('chat_guard', true);
  const origDefaultOpening = h.chats.chat_guard[0].mes;

  // (a) 损坏 JSON
  const badJsonRes = h.uiHost.importResume('{broken_json');
  assert.equal(badJsonRes.ok, false);
  assert.equal(badJsonRes.status, 'invalid_json');
  assert.equal(h.chats.chat_guard[0].mes, origDefaultOpening);

  // (b) 其他角色卡导出的包或非本卡当前激活角色
  const wrongCardBundle = Object.assign({}, _clone(bundleHop2), { cardId: 'other_character_card' });
  assert.equal(h.uiHost.importResume(wrongCardBundle).status, 'wrong_card');
  h.setCharacterId(1);
  assert.equal(h.uiHost.importResume(bundleHop2).status, 'wrong_card');
  h.setCharacterId(0);

  // (c) 超前不兼容 schemaVersion
  const futureBundle = Object.assign({}, _clone(bundleHop2), { schemaVersion: 999 });
  assert.equal(h.uiHost.importResume(futureBundle).status, 'incompatible_version');

  // (d) 模拟底层变量写入完全失败（助手接口报错且消息 variables 槽被只读冻结）时，必须原子回滚已改动的 chat[0] 开场正文
  Object.defineProperty(h.chats.chat_guard[0], 'variables', { value: Object.freeze([]), writable: false, configurable: true });
  h.triggerNextVarWriteFailure();
  const writeFailRes = h.uiHost.importResume(bundleHop2);
  assert.equal(writeFailRes.ok, false);
  assert.equal(writeFailRes.status, 'write_state_failed');
  assert.equal(h.chats.chat_guard[0].mes, origDefaultOpening, '变量写入失败时必须将 0 楼开场原子回滚至原默认开场');

  // (e) 已在游玩的非空聊天严禁被续玩导入覆盖
  h.chats.chat_guard.push({ name: '瑾岐橘', is_user: true, mes: '我已经在玩这局新游戏了。' });
  const nonFreshRes = h.uiHost.importResume(bundleHop2);
  assert.equal(nonFreshRes.ok, false);
  assert.equal(nonFreshRes.status, 'chat_not_fresh');
  assert.equal(h.chats.chat_guard.length, 2, '已在游玩的聊天记录分毫不得被覆盖');

  h.api.stop();
  console.log('5/5 五类失败保护（损坏文件、错误角色、版本不兼容、写盘异常回滚与非空在玩聊天防覆盖）通过');
}

if (require.main === module) {
  runB03Tests();
}

module.exports = { runB03Tests: runB03Tests };
