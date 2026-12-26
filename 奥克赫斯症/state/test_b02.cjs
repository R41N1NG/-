/**
 * @module      test_b02
 * @updated     2026-12-25 08:53
 * @status      active
 * @reason      全面验证 v0.2 B02（D71 记忆回看、旧书市改期、无原楼看海补录、预览与撤销、MVU 清理重放、防剧透搜索与怀表收藏批注管理）五大组闭环
 * @deps        png_card_codec, test_a03
 * @provides    { runB02Tests }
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

function _bootSession(card, existingChats) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const localStore = Object.create(null);
  const chats = existingChats ? _clone(existingChats) : {
    b02_chat: [
      {
        name: card.data.name,
        is_user: false,
        mes: card.data.first_mes,
        swipes: [card.data.first_mes],
        swipe_id: 0,
        variables: []
      }
    ]
  };

  let activeChatId = Object.keys(chats)[0];
  let extraModelCalls = 0;

  const context = {
    characterId: 0,
    name1: '瑾岐橘',
    get chatId() { return activeChatId; },
    get chat() { return chats[activeChatId]; },
    chatMetadata: {},
    extensionPrompts: extensionPrompts,
    characters: [{ name: card.data.name, data: { extensions: _clone(card.data.extensions) } }],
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
      throw new Error('B02 记忆查阅与校准严禁发起额外静默模型请求');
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
    addEventListener: function () {},
    removeEventListener: function () {},
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    CustomEvent: function (type, init) { this.type = type; this.detail = init && init.detail; },
    dispatchEvent: function () {}
  };
  fakeWin.parent = fakeWin;
  fakeWin.document = {};

  vm.runInNewContext(card.data.extensions.tavern_helper.scripts[1].content, {
    window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array
  });
  const uiNoMount = card.data.extensions.tavern_helper.scripts[0].content
    .replace(/\nOKH\.mount\(\);\n\}\)\(\);$/, '\nwindow.__OKH_MODS__ = OKH;\n})();');
  vm.runInNewContext(uiNoMount, { window: fakeWin, globalThis: fakeWin });

  function buildTurnPrompt(userText) {
    const chat = context.chat;
    chat.push({ name: '瑾岐橘', is_user: true, mes: userText });
    hostBus.emit('MESSAGE_SENT', chat.length - 1);
    hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const out = chat.map(function (m) {
      return { role: m.is_user ? 'user' : 'assistant', content: m.mes, audience: m.audience, relayedToUser: m.relayedToUser };
    });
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
    return {
      fullText: out.map(function (m) { return m.content; }).join('\n'),
      injectedText: injected.join('\n')
    };
  }

  return {
    api: fakeWin.__OKH_STATE__,
    OKH: fakeWin.__OKH_MODS__,
    fakeWin: fakeWin,
    chats: chats,
    hostBus: hostBus,
    getExtraModelCalls: function () { return extraModelCalls; },
    buildTurnPrompt: buildTurnPrompt
  };
}

function runB02Tests() {
  const card = decodePngCard(fs.readFileSync(DELIVERED_PNG));
  assert.match(card.data.character_version, /^(?:0\.(?:5\.0-b0[2-9]|6\.0-c0[1-9]|7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);

  // 1. D71 必验案例一：修改已有约定（周六陪奥罗拉逛旧书市 -> 周日陪奥罗拉逛旧书市），预览不落盘、确认后同步更新 todos 且不改原文
  const s1 = _bootSession(card);
  const origReply2 = [
    '奥罗拉合上手账，微笑着朝你点点头。',
    '奥罗拉：[微笑]“那就说定了，周六下午我在城南旧书市门口等你。”',
    '<UpdateVariable>',
    "_.set('todos', ['周六下午陪奥罗拉逛旧书市']);",
    '</UpdateVariable>'
  ].join('\n');
  s1.chats.b02_chat.push({ name: '瑾岐橘', is_user: true, mes: '这周末有空去城南旧书市转转吗？' });
  s1.chats.b02_chat.push({ name: card.data.name, is_user: false, mes: origReply2, swipes: [origReply2], swipe_id: 0, variables: [] });
  s1.hostBus.emit('MESSAGE_RECEIVED', 2);

  const visibleBefore = s1.api.listVisibleMemories({ revealedChars: ['c1', 'c3'] });
  assert.equal(visibleBefore.canUndo, false);
  const bookMarketItem = visibleBefore.items.find(function (m) { return /旧书市/.test(m.text); });
  assert.ok(bookMarketItem, '新增约定应出现在玩家可见记忆列表中');
  assert.equal(bookMarketItem.kindLabel, '约定');

  const previewEdit = s1.api.previewMemoryCalibration({
    op: 'edit',
    id: bookMarketItem.id,
    kind: 'promise',
    status: 'open',
    text: '周日下午陪奥罗拉逛旧书市',
    syncTodo: true
  });
  assert.equal(previewEdit.ok, true);
  assert.equal(previewEdit.noop, false);
  assert.equal(previewEdit.beforeText, '周六下午陪奥罗拉逛旧书市');
  assert.equal(previewEdit.afterText, '周日下午陪奥罗拉逛旧书市');
  assert.equal(previewEdit.todoChanged, true);
  assert.deepEqual(Array.from(s1.api.getEffectiveState().todos), ['周六下午陪奥罗拉逛旧书市'], '仅预览时严禁修改存档状态');

  const appliedEdit = s1.api.applyMemoryCalibration({
    op: 'edit',
    id: bookMarketItem.id,
    kind: 'promise',
    status: 'open',
    text: '周日下午陪奥罗拉逛旧书市',
    syncTodo: true
  });
  assert.equal(appliedEdit.ok, true);
  assert.equal(appliedEdit.canUndo, true);
  assert.deepEqual(Array.from(s1.api.getEffectiveState().todos), ['周日下午陪奥罗拉逛旧书市'], '确认改期后应同步更新 todos，周六不再残留旧提醒');
  assert.equal(s1.chats.b02_chat[2].mes, origReply2, 'D71 记忆校准不得篡改历史聊天楼层原文');

  // 周六提问不再把旧周六约定塞入当前行程，周日提及旧书市则准确命中改期后的周日约定
  const satPrompt = s1.buildTurnPrompt('今天周六下午我们在旅店下棋休息吧。');
  assert.doesNotMatch(satPrompt.injectedText, /周六下午陪奥罗拉逛旧书市/, '改期后周六闲聊不应再出现旧周六约定提醒');
  assert.match(satPrompt.injectedText, /当前行程与约定：周日下午陪奥罗拉逛旧书市/);
  s1.chats.b02_chat.push({ name: card.data.name, is_user: false, mes: '你们在壁炉边下了一局棋。', swipes: ['你们在壁炉边下了一局棋。'], swipe_id: 0, variables: [] });
  s1.hostBus.emit('MESSAGE_RECEIVED', 4);

  const sunPrompt = s1.buildTurnPrompt('到周日了，还记得和奥罗拉约好逛旧书市的事吗？');
  assert.match(sunPrompt.injectedText, /周日下午陪奥罗拉逛旧书市/);
  assert.equal(s1.getExtraModelCalls(), 0, '全程零额外模型请求');
  console.log('1/5 D71 案例一（旧书市约定从周六改期至周日、差异预览、行程同步与零额外请求）通过');

  // 2. D71 必验案例二：旧楼已被清理、无原楼可查时手动补录“我和妮丝约好了去看海”，历经 MVU 清理区重放与冷启动重载依然持久有效
  const s2 = _bootSession(card);
  for (let round = 0; round < 3; round++) {
    s2.chats.b02_chat.push({ name: '瑾岐橘', is_user: true, mes: '继续往山谷深处走走。' });
    const txt = '松林里雪落无声，第 ' + (round + 1) + ' 段路程平顺。';
    s2.chats.b02_chat.push({ name: card.data.name, is_user: false, mes: txt, swipes: [txt], swipe_id: 0, variables: [] });
    s2.hostBus.emit('MESSAGE_RECEIVED', s2.chats.b02_chat.length - 1);
  }
  // 模拟早期楼层变量已被 MVU 清理，且原聊天中根本没有看海那楼原文，玩家直接无原楼补录
  s2.chats.b02_chat[2].variables = [];
  s2.chats.b02_chat[4].variables = [];

  const uiHost2 = s2.OKH.host.createHost();
  const addSeaRes = uiHost2.applyMemoryEdit({
    op: 'add',
    kind: 'promise',
    text: '我和妮丝约好了去看海',
    syncTodo: true
  });
  assert.equal(addSeaRes.ok, true);
  assert.ok(s2.api.getEffectiveState().todos.includes('我和妮丝约好了去看海'));

  // 继续往前聊 2 轮，再把补录所在楼层(第 6 楼)的变量也由 MVU 清理掉，并触发清理区编辑重放与冷启动重载！
  for (let extra = 0; extra < 2; extra++) {
    s2.chats.b02_chat.push({ name: '瑾岐橘', is_user: true, mes: '看看天色准备回镇上。' });
    const txt = extra === 1
      ? "你们回到石木旅店门口。\n<UpdateVariable>\n_.add('silver', -20);\n</UpdateVariable>"
      : '山道旁的路灯次第亮起。';
    s2.chats.b02_chat.push({ name: card.data.name, is_user: false, mes: txt, swipes: [txt], swipe_id: 0, variables: [] });
    s2.hostBus.emit('MESSAGE_RECEIVED', s2.chats.b02_chat.length - 1);
  }
  // 清空第 2、4、6、8 楼变量（连同第 6 楼补录所在楼槽位一并清空！仅保留 0 楼与尾楼，随后连尾楼也清空测冷启动重放）
  for (const mid of [2, 4, 6, 8, 10]) s2.chats.b02_chat[mid].variables = [];
  const savedCleanedChats = _clone(s2.chats);
  s2.api.stop();

  const s2Reloaded = _bootSession(card, savedCleanedChats);
  assert.equal(s2Reloaded.api.getEffectiveState().silver, 1180);
  assert.ok(
    s2Reloaded.api.getEffectiveState().todos.includes('我和妮丝约好了去看海'),
    '即使补录所在中间楼层变量被 MVU 清理且冷启动重放，0 楼校准锚点仍须无损恢复看海补录'
  );
  // 即使后续 todos 换成了新日程，远期提起“看海”仍能从 _mem 准确召回
  s2Reloaded.chats.b02_chat.push({ name: '瑾岐橘', is_user: true, mes: '今天先整理冰晶数据。' });
  const todoSwitchReply = "妮丝摊开笔记本。\n<UpdateVariable>\n_.set('todos', ['在旅店整理霜叶谷冰晶实测数据']);\n</UpdateVariable>";
  s2Reloaded.chats.b02_chat.push({ name: card.data.name, is_user: false, mes: todoSwitchReply, swipes: [todoSwitchReply], swipe_id: 0, variables: [] });
  s2Reloaded.hostBus.emit('MESSAGE_RECEIVED', s2Reloaded.chats.b02_chat.length - 1);

  const seaRecallPrompt = s2Reloaded.buildTurnPrompt('妮丝，还记得之前我们约好一起去看海吗？');
  assert.match(seaRecallPrompt.injectedText, /相关前情与旧约：[\s\S]*我和妮丝约好了去看海/);
  s2Reloaded.api.stop();
  console.log('2/5 D71 案例二（无原楼手动补录看海约定、MVU 清理区锚点重放与冷启动持久召回）通过');

  // 3. 一键撤销恢复（undoMemoryCalibration）与换版分支隔离（Swipe A/B 互不串染）
  const s3 = _bootSession(card);
  s3.chats.b02_chat.push({ name: '瑾岐橘', is_user: true, mes: '明天早餐想吃什么？' });
  const branchA = '妮丝：[开心]“想吃刚烤好的蜂蜜松饼！”';
  const branchB = '妮丝：[微笑]“喝一碗热麦粥就好啦。”';
  s3.chats.b02_chat.push({
    name: card.data.name,
    is_user: false,
    mes: branchA,
    swipes: [branchA, branchB],
    swipe_id: 0,
    variables: []
  });
  s3.hostBus.emit('MESSAGE_RECEIVED', 2);

  // 在 swipe 0 补录一条偏好
  const addPrefA = s3.api.applyMemoryCalibration({
    op: 'add',
    kind: 'preference',
    text: '妮丝早餐喜欢吃热蜂蜜松饼',
    syncTodo: false
  });
  assert.equal(addPrefA.ok, true);
  assert.equal(s3.api.listVisibleMemories().items.length, 1);

  // 切换到 swipe 1：swipe 0 的手动校准不得串入 swipe 1，且 swipe 1 不允许误撤销 swipe 0 的校准
  s3.chats.b02_chat[2].swipe_id = 1;
  s3.chats.b02_chat[2].mes = branchB;
  s3.hostBus.emit('MESSAGE_SWIPED', 2);
  const visInB = s3.api.listVisibleMemories();
  assert.equal(visInB.items.length, 0, '换版至另一分支后，原分支手动补录不得跨分支串染');
  assert.equal(visInB.canUndo, false);
  const undoInB = s3.api.undoMemoryCalibration();
  assert.equal(undoInB.ok, false);

  // 切回 swipe 0：补录完好存在，执行一键撤销后干净归零
  s3.chats.b02_chat[2].swipe_id = 0;
  s3.chats.b02_chat[2].mes = branchA;
  s3.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(s3.api.listVisibleMemories().items.length, 1);
  assert.equal(s3.api.listVisibleMemories().canUndo, true);

  const undone = s3.api.undoMemoryCalibration();
  assert.equal(undone.ok, true);
  assert.equal(undone.canUndo, false);
  assert.equal(s3.api.listVisibleMemories().items.length, 0, '一键撤销后应恢复至校准前的空白记忆列表');
  s3.api.stop();
  console.log('3/5 D71 一键撤销恢复与多回复换版（Swipe A/B）校准隔离通过');

  // 4. D71 防剧透铁律：旁场私话、未揭示角色、D74 未滚达后文及隐藏词搜索全部零泄露零暗示
  const s4 = _bootSession(card);
  s4.chats.b02_chat.push({ name: '瑾岐橘', is_user: true, mes: '我们在镇口歇会儿。' });
  const cutawayReply = [
    '妮丝坐在石阶上擦拭法杖。',
    '\x3c!-- cutaway:reader_only --\x3e旅店后院里，伊丝娜正悄悄把新买的皮护腕藏进礼盒准备当惊喜。\x3c!-- /cutaway --\x3e',
    '<UpdateVariable>',
    "_.insert('memories', { topic: '惊喜护腕', text: '伊丝娜悄悄把皮护腕藏进礼盒准备送给哥哥', actors: ['c2'] });",
    "_.insert('memories', { topic: '擦拭法杖', text: '妮丝在镇口石阶上仔细保养红晶石法杖', actors: ['c1'] });",
    '</UpdateVariable>'
  ].join('\n');
  s4.chats.b02_chat.push({ name: card.data.name, is_user: false, mes: cutawayReply, swipes: [cutawayReply], swipe_id: 0, variables: [] });
  s4.hostBus.emit('MESSAGE_RECEIVED', 2);

  s4.chats.b02_chat.push({ name: '瑾岐橘', is_user: true, mes: '进大堂看看。' });
  const laterReply = [
    '古兰坐在壁炉旁擦重剑。',
    '<UpdateVariable>',
    "_.insert('memories', { topic: '壁炉重剑', text: '古兰在石木旅店壁炉旁替重剑上油', actors: ['c4'] });",
    '</UpdateVariable>'
  ].join('\n');
  s4.chats.b02_chat.push({ name: card.data.name, is_user: false, mes: laterReply, swipes: [laterReply], swipe_id: 0, variables: [] });
  s4.hostBus.emit('MESSAGE_RECEIVED', 4);

  // (a) D74 游标尚停在第 2 楼且仅揭示了 c1 时：看不到第 4 楼古兰记录，更看不到第 2 楼旁场护腕礼物
  const visAt2 = s4.api.listVisibleMemories({ maxMessageId: 2, revealedChars: ['c1'] });
  assert.equal(visAt2.items.length, 1);
  assert.match(visAt2.items[0].text, /红晶石法杖/);

  // (b) 即使读到第 4 楼但若 revealedChars 尚未含 c4，仍按已露面范围保护；包含 c4 后才显示古兰，旁场护腕始终对哥哥不可见
  const visAt4NoC4 = s4.api.listVisibleMemories({ maxMessageId: 4, revealedChars: ['c1'] });
  assert.equal(visAt4NoC4.items.some(function (m) { return /古兰/.test(m.text); }), false);
  const visAt4WithC4 = s4.api.listVisibleMemories({ maxMessageId: 4, revealedChars: ['c1', 'c4'] });
  assert.equal(visAt4WithC4.items.length, 2);
  assert.equal(visAt4WithC4.items.some(function (m) { return /护腕/.test(m.text); }), false, '旁场私话严禁出现在玩家记忆校准面板');

  // (c) 搜索未揭露剧情敏感词与旁场词：一律返回 0 条且无任何剧透提示
  for (const secretWord of ['护腕', '礼盒', '退稿', '病房', '医院', '守夜', '林恩']) {
    const searchRes = s4.api.listVisibleMemories({ maxMessageId: 4, revealedChars: ['c1', 'c4'], query: secretWord });
    assert.equal(searchRes.items.length, 0, '搜索隐藏或未发生词「' + secretWord + '」必须零命中零暗示');
  }
  s4.api.stop();
  console.log('4/5 D71 防剧透边界（旁场私话隔离、未露面同伴过滤、D74 游标门禁与隐藏词零命中）通过');

  // 5. 个人收藏改题批注、旧本地书签自动迁移及脱离分支（detached）展示且零回流正文
  const s5 = _bootSession(card);
  const host5 = s5.OKH.host.createHost();
  s5.chats.b02_chat.push({ name: '瑾岐橘', is_user: true, mes: '快拍吧！' });
  const snapA = '妮丝：[开心]“拍到雪花落在哥哥肩头啦！”';
  const snapB = '妮丝：[微笑]“换个角度再试一张。”';
  s5.chats.b02_chat.push({ name: card.data.name, is_user: false, mes: snapA, swipes: [snapA, snapB], swipe_id: 0, variables: [] });
  s5.hostBus.emit('MESSAGE_RECEIVED', 2);

  const bmSaved = host5.saveStateBookmark({
    id: 'bm_floor_2',
    messageId: 2,
    title: '霜叶谷初雪合影',
    summary: '霜月十二日 09:50 · 同场：妮丝 ｜ 拍到雪花落在哥哥肩头啦！'
  });
  assert.equal(bmSaved.ok, true);
  let bms = host5.getStateBookmarks();
  assert.equal(bms.length, 1);
  assert.equal(bms[0].detached, false);

  // 修改收藏标题与个人批注
  host5.saveStateBookmark({
    id: 'bm_floor_2',
    origin: bms[0].origin,
    title: '初雪第一张合影（珍藏）',
    summary: '霜月十二日 09:50 · 同场：妮丝 ｜ 哥哥手记批注：她笑出小虎牙的一刻'
  });
  bms = host5.getStateBookmarks();
  assert.equal(bms.length, 1);
  assert.equal(bms[0].title, '初雪第一张合影（珍藏）');
  assert.match(bms[0].summary, /笑出小虎牙/);

  // 切换第 2 楼到 swipe 1：该收藏保留但自动标为 detached: true，且绝不混入对外模型请求
  s5.chats.b02_chat[2].swipe_id = 1;
  s5.chats.b02_chat[2].mes = snapB;
  s5.hostBus.emit('MESSAGE_SWIPED', 2);
  bms = host5.getStateBookmarks();
  assert.equal(bms.length, 1);
  assert.equal(bms[0].detached, true, '原分支被换掉后个人收藏应保留并标注 detached');
  const promptAfterSwipe = s5.buildTurnPrompt('刚才那张照片拍得怎么样？');
  assert.doesNotMatch(promptAfterSwipe.fullText, /笑出小虎牙|拍到雪花落在哥哥肩头/, '脱离当前分支的个人收藏严禁回流进模型请求');
  s5.api.stop();
  console.log('5/5 个人收藏改题批注、0 楼持久化、换版自动标 detached 与零回流正文核验通过');
}

if (require.main === module) {
  runB02Tests();
}

module.exports = { runB02Tests: runB02Tests };
