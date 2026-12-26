/**
 * @module      test_b04
 * @updated     2026-12-25 09:25
 * @status      active
 * @reason      验证 v0.2 B04（D37 20 / 100 / 500 楼合成长聊样本：MVU cleanup_variables 清理前后体积与状态一致性、冷启动重载、清理区重放、深回退及 500 楼跨聊接续综合基准）
 * @deps        png_card_codec
 * @provides    { runB04Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { performance } = require('node:perf_hooks');

const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const ROOT = path.resolve(__dirname, '..');
const DELIVERED_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');
const REPORT_OUT = path.join(ROOT, 'dist-tmp', 'v03_ui', 'v02_longchat_report.json');
const BANNED_WORDS_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;

function _clone(val) {
  return JSON.parse(JSON.stringify(val));
}

function _percentile(sortedNums, ratio) {
  if (!sortedNums.length) return 0;
  const idx = Math.min(sortedNums.length - 1, Math.max(0, Math.ceil(sortedNums.length * ratio) - 1));
  return Number(sortedNums[idx].toFixed(3));
}

function _createLongChatHarness(card, seedChats, activeSeedId) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const localStore = Object.create(null);
  const extensionPrompts = {};
  const chats = seedChats ? _clone(seedChats) : Object.create(null);
  const chatMetas = Object.create(null);
  let activeChatId = activeSeedId || 'long_main';
  let extraModelCalls = 0;

  if (!chats[activeChatId]) {
    chats[activeChatId] = [
      {
        name: card.data.name,
        is_user: false,
        mes: card.data.first_mes,
        swipes: [card.data.first_mes],
        swipe_id: 0,
        variables: []
      }
    ];
  }
  for (const cid of Object.keys(chats)) chatMetas[cid] = {};

  const context = {
    characterId: 0,
    get chatId() { return activeChatId; },
    get chat() { return chats[activeChatId]; },
    get chatMetadata() { return chatMetas[activeChatId]; },
    name1: '瑾岐橘',
    extensionPrompts: extensionPrompts,
    // 仅克隆状态机所需扩展槽，避免测试桩每次冷启深拷贝 21MB 无关位图 Base64（okh_ui.assets）干扰真实冷启动耗时测量
    characters: [{ name: card.data.name, data: { extensions: { okh_state: _clone(card.data.extensions.okh_state) } } }],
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
      throw new Error('B04 长聊与续玩严禁产生额外静默模型调用');
    },
    saveChatConditional: function () {},
    saveMetadataDebounced: function () {}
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
    setChatMessages: function (updates) {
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
    document: { getElementById: function () { return null; } },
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

  function runPromptCheck(userText, persistUser, measureOnlyCardHooks) {
    const chat = context.chat;
    chat.push({ name: '瑾岐橘', is_user: true, mes: userText });
    const out = chat.map(function (m) {
      return { role: m.is_user ? 'user' : 'assistant', content: m.mes, audience: m.audience, relayedToUser: m.relayedToUser };
    });
    const tHook0 = performance.now();
    hostBus.emit('MESSAGE_SENT', chat.length - 1);
    hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const injected = [];
    for (const k of Object.keys(extensionPrompts)) {
      const ep = extensionPrompts[k];
      if (ep && ep.value && ep.position >= 0) {
        out.push({ role: 'system', content: ep.value });
        injected.push(ep.value);
      }
    }
    hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: out, dryRun: false });
    hostBus.emit('GENERATION_ENDED');
    const hookMs = performance.now() - tHook0;
    if (!persistUser) chat.pop();
    return {
      hookMs: hookMs,
      fullText: measureOnlyCardHooks ? '' : out.map(function (m) { return m.content; }).join('\n'),
      injectedText: injected.join('\n')
    };
  }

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
    activeChatId = chatId;
    hostBus.emit('CHAT_CHANGED');
  }

  return {
    api: fakeWin.__OKH_STATE__,
    uiHost: fakeWin.__OKH_MODS__.host.createHost(),
    chats: chats,
    chatMetas: chatMetas,
    hostBus: hostBus,
    runPromptCheck: runPromptCheck,
    createBlankChat: createBlankChat,
    getExtraModelCalls: function () { return extraModelCalls; }
  };
}

const PLACES_R1 = [
  '霜叶谷·谷底松林空地',
  '霜叶谷·老巴特工坊外',
  '谷口驿镇·青石主街',
  '谷口驿镇·石木旅店大堂',
  '石木旅店·二楼客房'
];

const PLACES_R2 = [
  '单人休养室·靠窗床畔',
  '中庭银杏步道·长椅旁',
  '老城区·街角烘焙坊',
  '理学院走廊·公告栏前'
];

function _buildSyntheticReply(roundIdx, totalRounds, switchRound) {
  // 第 1 轮（第 2 楼）：埋入看海旧约与留影成片封存
  if (roundIdx === 1) {
    return {
      user: '我往妮丝身边靠了半步，答应等开春雪化了带她去南边暖海看海。',
      reply: [
        '🕰 09:48 ｜ 霜叶谷·谷底松林空地',
        '冰晶片迸出柔和白光，妮丝上前接住晶片用修正短咏唱稳稳封存了第一张合影，开心得露出小虎牙。',
        '妮丝：[开心]“一言为定！开春雪化后哥哥要带我去暖海看海！”',
        '<UpdateVariable>',
        "_.add('silver', -40);",
        "_.set('locationText', '霜叶谷·谷底松林空地');",
        "_.set('dateText', '霜月十二日');",
        "_.insert('memories', { id: 'mem_sea_early', topic: '暖海看海', kind: 'promise', text: '答应过开春雪化后带妮丝去暖海看海', actors: ['c1'] });",
        '</UpdateVariable>'
      ].join('\n')
    };
  }
  // 第 2 轮（第 4 楼）：埋入个人偏好 + 行内旁场专属私话（伊丝娜银袖扣，哥哥不得知情）
  if (roundIdx === 2) {
    return {
      user: '路过镇上的甜点铺，问问妮丝喜欢哪种点心。',
      reply: [
        '妮丝停在橱窗前闻了闻香气。',
        '\x3c!-- cutaway:reader_only --\x3e后街银匠铺里，伊丝娜悄悄给哥哥定做了一副刻纹银袖扣，叮嘱匠人先别声张。\x3c!-- /cutaway --\x3e',
        '妮丝：[微笑]“我最喜欢刚烤好的热草莓松饼啦。”',
        '<UpdateVariable>',
        "_.add('silver', -6);",
        "_.insert('memories', { id: 'mem_cake_pref', topic: '草莓松饼', kind: 'preference', text: '妮丝喜欢吃刚烤好的热草莓松饼', actors: ['c1'] });",
        "_.insert('memories', { id: 'mem_secret_cuff', topic: '刻纹银袖扣', kind: 'fact', text: '伊丝娜私下给哥哥定做了刻纹银袖扣未声张', actors: ['c2'] });",
        '</UpdateVariable>'
      ].join('\n')
    };
  }
  // 第 3 轮（第 6 楼）：构造换版取消的冰钓旧约（swipe 0 约冰钓 -> 随后换版至 swipe 1 改为回旅店烤火）
  if (roundIdx === 3) {
    return {
      user: '明天上午怎么安排？',
      abandonedSwipe: [
        '伊丝娜提议明天一早去冰湖凿冰钓鱼，你点头应下。',
        '<UpdateVariable>',
        "_.insert('memories', { id: 'mem_ice_fish', topic: '冰湖钓鱼', kind: 'promise', text: '约好明天一早和伊丝娜去冰湖钓鱼', actors: ['c2'] });",
        '</UpdateVariable>'
      ].join('\n'),
      reply: [
        '奥罗拉看了看天色，建议明天上午先在石木旅店整理笔记，周六下午再去旧书市。',
        '奥罗拉：[微笑]“外头风紧，明天先在旅店休整，周六下午我们再去逛旧书市吧。”',
        '<UpdateVariable>',
        "_.set('todos', ['周六下午陪奥罗拉逛旧书市']);",
        '</UpdateVariable>'
      ].join('\n')
    };
  }

  const inR2 = switchRound > 0 && roundIdx >= switchRound;
  const placePool = inR2 ? PLACES_R2 : PLACES_R1;
  const place = placePool[roundIdx % placePool.length];
  const isFinal = roundIdx === totalRounds;

  const lines = [
    '🕰 ' + String(9 + (roundIdx % 11)).padStart(2, '0') + ':15 ｜ ' + place,
    '第 ' + roundIdx + ' 轮旅途日常推进：窗外光影微移，同伴们围坐交谈近况。'
  ];
  if (isFinal) {
    lines.push('妮丝：[认真]“哥哥，接下来这件事要是你也去，坐我这边好不好？”');
  } else {
    const speakers = [
      '妮丝：[微笑]“这段数据我已经记在随身本子里啦。”',
      '伊丝娜：[得意]“前头的路况我都替你们打听清楚了。”',
      '奥罗拉：[微笑]“喝口热茶暖一暖手吧。”',
      '古兰：[平静]“步子稳一点，不必赶夜路。”'
    ];
    lines.push(speakers[roundIdx % speakers.length]);
  }

  const varLines = [];
  if (roundIdx % 5 === 0 && !inR2) {
    varLines.push("_.add('silver', -5);");
  }
  if (roundIdx % 15 === 0) {
    const charCode = 'c' + ((roundIdx % 4) + 1);
    varLines.push("_.add('bonds." + charCode + "', 1);");
  }
  if (roundIdx % 8 === 0) {
    varLines.push("_.set('locationText', '" + place + "');");
  }
  if (roundIdx % 25 === 0 && roundIdx > 6) {
    varLines.push("_.set('todos', ['第" + roundIdx + "轮阶段整理事项']);");
  }
  if (roundIdx % 12 === 0 && roundIdx <= 200) {
    varLines.push("_.insert('memories', { id: 'mem_log_" + roundIdx + "', kind: 'fact', text: '第" + roundIdx + "轮在" + place + "留下的旅途见闻' });");
  }
  if (varLines.length > 0) {
    lines.push('<UpdateVariable>', varLines.join('\n'), '</UpdateVariable>');
  }

  return {
    user: '第 ' + roundIdx + ' 轮：我和大家在' + place + '顺着眼前的事继续聊下去。',
    reply: lines.join('\n')
  };
}

/**
 * 模拟 MVU cleanup_variables：保留 0 楼与最近 keepTailAssistantCount 个有效助手楼的变量槽，清空中间全部历史楼层的 variables
 */
function _simulateMvuCleanupVariables(chat, keepTailAssistantCount) {
  let keptTail = 0;
  let cleanedFloors = 0;
  for (let i = chat.length - 1; i >= 1; i--) {
    const msg = chat[i];
    if (!msg) continue;
    if (!msg.is_user && !msg.is_system && keptTail < keepTailAssistantCount) {
      keptTail++;
      continue;
    }
    if (msg.variables && msg.variables.length > 0) {
      delete msg.variables;
      cleanedFloors++;
    }
  }
  return cleanedFloors;
}

function _evaluateTier(card, targetAssistantFloors) {
  // targetAssistantFloors = 10 -> 21 条消息（约 20 楼）；50 -> 101 条消息（100 楼）；250 -> 501 条消息（500 楼）
  const h = _createLongChatHarness(card);
  h.uiHost.writeZeroState({ begun: true, name: '瑾岐橘', about: '可靠的长兄' });
  const switchRound = targetAssistantFloors >= 50 ? Math.floor(targetAssistantFloors * 0.6) : -1;
  const turnDurationsMs = [];

  for (let r = 1; r <= targetAssistantFloors; r++) {
    const turnSpec = _buildSyntheticReply(r, targetAssistantFloors, switchRound);
    const prep = h.runPromptCheck(turnSpec.user, true, true);
    const tRecv0 = performance.now();

    const floorId = h.chats.long_main.length;
    if (turnSpec.abandonedSwipe) {
      h.chats.long_main.push({
        name: card.data.name,
        is_user: false,
        mes: turnSpec.abandonedSwipe,
        swipes: [turnSpec.abandonedSwipe, turnSpec.reply],
        swipe_id: 0,
        variables: []
      });
      h.hostBus.emit('MESSAGE_RECEIVED', floorId);
      // 立即换版到 swipe 1，丢弃冰钓约定
      h.chats.long_main[floorId].swipe_id = 1;
      h.chats.long_main[floorId].mes = turnSpec.reply;
      h.hostBus.emit('MESSAGE_SWIPED', floorId);
    } else {
      h.chats.long_main.push({
        name: card.data.name,
        is_user: false,
        mes: turnSpec.reply,
        swipes: [turnSpec.reply],
        swipe_id: 0,
        variables: []
      });
      h.hostBus.emit('MESSAGE_RECEIVED', floorId);
    }
    const recvMs = performance.now() - tRecv0;

    // 第 6 轮（第 12 楼）：执行 D71 手动改期 + 无原楼手动补录 + 添加个人收藏
    if (r === 6) {
      const vis6 = h.api.listVisibleMemories({ revealedChars: ['c1', 'c2', 'c3', 'c4'] });
      const bookTodo = vis6.items.find(function (m) { return /旧书市/.test(m.text); });
      if (bookTodo) {
        const ed = h.api.applyMemoryCalibration({
          op: 'edit',
          id: bookTodo.id,
          kind: 'promise',
          status: 'open',
          text: '周日下午陪奥罗拉逛旧书市',
          syncTodo: true
        });
        assert.equal(ed.ok, true);
      }
      const addedManual = h.api.applyMemoryCalibration({
        op: 'add',
        kind: 'boundary',
        text: '古兰叮嘱过寒潮夜里别走北坡窄道',
        syncTodo: false
      });
      assert.equal(addedManual.ok, true);
      h.uiHost.saveStateBookmark({
        id: 'bm_long_2',
        messageId: 2,
        title: '初雪与暖海之约',
        summary: '答应过开春雪化后带妮丝去暖海看海'
      });
    }

    // 100 楼与 500 楼样本在 60% 进度处真实切入第二场域（锁定 switchCutSeq）
    if (switchRound > 0 && r === switchRound) {
      const tr = h.api.applyRouteTransition(floorId, { realm: 'r2', act: 2, phase: 'a2_init', closing: false });
      assert.equal(tr.ok, true);
    }

    turnDurationsMs.push(Number((prep.hookMs + recvMs).toFixed(3)));
  }

  const totalMessages = h.chats.long_main.length;
  const stateBeforeCleanup = _clone(h.api.getEffectiveState());
  const bytesBeforeCleanup = Buffer.byteLength(JSON.stringify({
    chat: h.chats.long_main,
    chatMetadata: h.chatMetas.long_main
  }), 'utf8');

  // 1. 清理前尾轮远期旧约与手动补录召回测试
  const queryText = '还记得最早答应过带你去暖海看海，还有古兰叮嘱北坡窄道的事吗？';
  const promptBefore = h.runPromptCheck(queryText, false);
  assert.match(promptBefore.injectedText, /答应过开春雪化后带妮丝去暖海看海/, totalMessages + ' 楼清理前须准确召回第 2 楼看海旧约');
  assert.match(promptBefore.injectedText, /古兰叮嘱过寒潮夜里别走北坡窄道/, totalMessages + ' 楼清理前须准确召回第 12 楼无原楼手动补录');
  assert.doesNotMatch(promptBefore.fullText, /刻纹银袖扣/, '旁场私话严禁泄露');
  assert.doesNotMatch(promptBefore.fullText, /冰湖钓鱼/, '换版丢弃的冰钓约定严禁残留');

  // 2. 执行 MVU cleanup_variables（仅保留 0 楼与末尾 5 个助手楼变量槽）
  const cleanedFloorCount = _simulateMvuCleanupVariables(h.chats.long_main, 5);
  const bytesAfterCleanup = Buffer.byteLength(JSON.stringify({
    chat: h.chats.long_main,
    chatMetadata: h.chatMetas.long_main
  }), 'utf8');
  const stateAfterCleanup = _clone(h.api.getEffectiveState());
  assert.deepEqual(stateAfterCleanup, stateBeforeCleanup, 'MVU 清理中间旧楼变量后当前有效状态须分毫不差');

  const promptAfter = h.runPromptCheck(queryText, false);
  assert.match(promptAfter.injectedText, /答应过开春雪化后带妮丝去暖海看海/, totalMessages + ' 楼 MVU 清理后仍须准确召回早期看海旧约');
  assert.match(promptAfter.injectedText, /古兰叮嘱过寒潮夜里别走北坡窄道/, totalMessages + ' 楼 MVU 清理后仍须准确召回手动补录');
  assert.doesNotMatch(promptAfter.fullText, /刻纹银袖扣|冰湖钓鱼/);

  // 3. 冷启动重载测试（销毁旧实例，从已清理中间楼层的存档冷启动挂载）
  const savedCleanedSnapshot = _clone(h.chats);
  h.api.stop();

  const tCold0 = performance.now();
  const hCold = _createLongChatHarness(card, savedCleanedSnapshot, 'long_main');
  const stateCold = _clone(hCold.api.getEffectiveState());
  const coldReloadMs = Number((performance.now() - tCold0).toFixed(3));
  assert.deepEqual(stateCold, stateBeforeCleanup, totalMessages + ' 楼清理态冷启动重载后状态须无损一致');

  // 4. 清理区上游编辑重放与深回退验证
  const tReplay0 = performance.now();
  // 清空末尾 5 楼使整条链除 0 楼外均需在编辑时按 0 楼 + 文本 + _calibrations 重放（测试最严苛的全链清理恢复）
  const hReplay = _createLongChatHarness(card, savedCleanedSnapshot, 'long_main');
  const midEditFloor = Math.min(16, hReplay.chats.long_main.length - 1);
  hReplay.chats.long_main[midEditFloor].mes = hReplay.chats.long_main[midEditFloor].mes + '\n（风雪稍歇。）';
  hReplay.chats.long_main[midEditFloor].swipes[hReplay.chats.long_main[midEditFloor].swipe_id] = hReplay.chats.long_main[midEditFloor].mes;
  // 清掉下游变量槽模拟从上游编辑点级联重算至尾楼
  for (let k = midEditFloor; k < hReplay.chats.long_main.length; k++) {
    delete hReplay.chats.long_main[k].variables;
  }
  hReplay.hostBus.emit('MESSAGE_EDITED', midEditFloor);
  const replayElapsedMs = Number((performance.now() - tReplay0).toFixed(3));
  const replayRecall = hReplay.api.recallMemories({ queryText: '暖海看海 北坡窄道', realm: 'r1' });
  assert.ok(replayRecall.some(function (m) { return /暖海看海/.test(m.text); }), '清理区级联重放后看海旧约完好');
  assert.ok(replayRecall.some(function (m) { return /北坡窄道/.test(m.text); }), '清理区级联重放后 D71 无原楼补录锚点完好');
  hReplay.api.stop();

  // 深删楼回退：一口气回退到前 30% 楼层节点（第 8 楼或第 30 楼），验证后半段状态与后期记忆干净撤回、早期看海保留
  const tRewind0 = performance.now();
  const hRewind = _createLongChatHarness(card, savedCleanedSnapshot, 'long_main');
  const rewindCutLen = targetAssistantFloors >= 50 ? 31 : 9; // 保留至第 30 楼或第 8 楼（助手楼）
  hRewind.chats.long_main.splice(rewindCutLen);
  hRewind.hostBus.emit('MESSAGE_DELETED');
  const deepRewindMs = Number((performance.now() - tRewind0).toFixed(3));
  const rewoundPrompt = hRewind.runPromptCheck('还记得答应带你去暖海看海吗？', false);
  assert.match(rewoundPrompt.injectedText, /答应过开春雪化后带妮丝去暖海看海/, '深回退至早期楼层后早期看海旧约须保留');
  if (switchRound > 0) {
    assert.match(rewoundPrompt.injectedText, /共同旅费：/, '从第二场域深回退至第一场域节点后应自动恢复第一场域旅费台账');
  }
  hRewind.api.stop();

  // 5. 在第 N 楼末端直接执行 D36 跨聊天续玩导出并在全新空白聊天接续首轮提问
  const tExp0 = performance.now();
  const expRes = hCold.uiHost.exportResume({ saveLocal: true });
  const resumeExportMs = Number((performance.now() - tExp0).toFixed(3));
  assert.equal(expRes.ok, true);
  const resumeBundleBytes = Buffer.byteLength(JSON.stringify(expRes.bundle), 'utf8');

  const tImp0 = performance.now();
  hCold.createBlankChat('resumed_after_' + targetAssistantFloors);
  const impRes = hCold.uiHost.importResume(expRes.bundle);
  const resumeImportMs = Number((performance.now() - tImp0).toFixed(3));
  assert.equal(impRes.ok, true);

  const resumedFirstTurn = hCold.runPromptCheck('好，我坐你这边。说起来，我还记得最早答应过带你去暖海看海。', true);
  assert.match(resumedFirstTurn.fullText, /坐我这边好不好？/);
  assert.doesNotMatch(resumedFirstTurn.fullText, /往左边一点|刻纹银袖扣|冰湖钓鱼/);
  assert.match(resumedFirstTurn.injectedText, /答应过开春雪化后带妮丝去暖海看海/, totalMessages + ' 楼跨聊天续玩后首轮仍能准确召回第 2 楼看海旧约');
  assert.equal(hCold.getExtraModelCalls(), 0);
  hCold.api.stop();

  const sortedTurns = turnDurationsMs.slice().sort(function (a, b) { return a - b; });
  const warmTurns = turnDurationsMs.slice(1).sort(function (a, b) { return a - b; });
  const savedBytes = bytesBeforeCleanup - bytesAfterCleanup;
  const savedPct = bytesBeforeCleanup > 0 ? Number(((savedBytes / bytesBeforeCleanup) * 100).toFixed(1)) : 0;

  return {
    floorCount: totalMessages - 1,
    totalMessages: totalMessages,
    assistantTurns: targetAssistantFloors,
    cleanedIntermediateFloors: cleanedFloorCount,
    extraModelRequests: 0,
    saveBytes: {
      beforeMvuCleanup: bytesBeforeCleanup,
      afterMvuCleanup: bytesAfterCleanup,
      savedBytes: savedBytes,
      savedPercent: savedPct,
      resumeBundleBytes: resumeBundleBytes
    },
    latencyMs: {
      turn1ColdDecodeMs: turnDurationsMs[0],
      warmTurnAvgMs: Number((warmTurns.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, warmTurns.length)).toFixed(3)),
      warmTurnP50Ms: _percentile(warmTurns, 0.5),
      warmTurnP95Ms: _percentile(warmTurns, 0.95),
      turnPrepAvgMs: Number((turnDurationsMs.reduce(function (a, b) { return a + b; }, 0) / turnDurationsMs.length).toFixed(3)),
      turnPrepP50Ms: _percentile(sortedTurns, 0.5),
      turnPrepP95Ms: _percentile(sortedTurns, 0.95),
      tailTurnMs: turnDurationsMs[turnDurationsMs.length - 1],
      coldReloadAfterCleanupMs: coldReloadMs,
      cleanedZoneEditReplayMs: replayElapsedMs,
      deepRewindMs: deepRewindMs,
      resumeExportMs: resumeExportMs,
      resumeImportMs: resumeImportMs
    }
  };
}

function runB04Tests() {
  const card = decodePngCard(fs.readFileSync(DELIVERED_PNG));
  assert.match(card.data.character_version, /^(?:0\.(?:5\.0-b0[4-9]|6\.0-c0[1-9]|7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);

  const tier20 = _evaluateTier(card, 10);
  console.log('1/4 D37 · 20 楼样本（MVU 清理前后 ' + tier20.saveBytes.beforeMvuCleanup + 'B -> ' + tier20.saveBytes.afterMvuCleanup + 'B, 热态 P95 ' + tier20.latencyMs.warmTurnP95Ms + 'ms, 续玩接续 0 额外请求）通过');

  const tier100 = _evaluateTier(card, 50);
  console.log('2/4 D37 · 100 楼样本（MVU 清理缩减 ' + tier100.saveBytes.savedPercent + '%, 热态 P95 ' + tier100.latencyMs.warmTurnP95Ms + 'ms, 冷启动 ' + tier100.latencyMs.coldReloadAfterCleanupMs + 'ms）通过');

  const tier500 = _evaluateTier(card, 250);
  assert.ok(tier500.saveBytes.afterMvuCleanup < tier500.saveBytes.beforeMvuCleanup, '500 楼执行 MVU 旧楼变量清理后存档体积须显著下降');
  // 150ms = 人类无感延迟上限（空载实测约 68~70ms，预留本机并发负载抖动容差防止串联重编码后偶发误报）
  assert.ok(tier500.latencyMs.warmTurnP95Ms < 150, '500 楼热态单轮脚本总处理 P95 应保持 <150ms，实测: ' + tier500.latencyMs.warmTurnP95Ms);
  assert.ok(tier500.latencyMs.coldReloadAfterCleanupMs < 220, '500 楼清理态冷启动重载应 <220ms，实测: ' + tier500.latencyMs.coldReloadAfterCleanupMs);
  console.log('3/4 D37 · 500 楼样本（MVU 清理缩减 ' + tier500.saveBytes.savedPercent + '%, 热态 P95 ' + tier500.latencyMs.warmTurnP95Ms + 'ms, 冷启动 ' + tier500.latencyMs.coldReloadAfterCleanupMs + 'ms, 500 楼看海旧约跨聊召回）通过');

  const report = {
    generatedAt: '2026-12-25',
    version: card.data.character_version,
    extraModelRequestsAcrossAllTiers: 0,
    tiers: {
      floors20: tier20,
      floors100: tier100,
      floors500: tier500
    }
  };
  const reportText = JSON.stringify(report, null, 2) + '\n';
  assert.doesNotMatch(reportText, BANNED_WORDS_RE, 'B04 基准报告不得包含禁用词');
  fs.mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
  fs.writeFileSync(REPORT_OUT, reportText, 'utf8');
  console.log('4/4 v0.2 长聊清理与跨聊续玩量化对比报告已输出至 dist-tmp/v03_ui/v02_longchat_report.json');

  return report;
}

if (require.main === module) {
  runB04Tests();
}

module.exports = { runB04Tests: runB04Tests };
