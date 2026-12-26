/**
 * @module      test_b01
 * @updated     2026-12-25 08:02
 * @status      active
 * @reason      验证 v0.2 首项任务 B01（长期事实记忆来源、人物受众知情、D44/D45 跨场域时序切点、旁场隔离、脱离分支收藏与 MVU 清理恢复）五大组闭环
 * @deps        png_card_codec, test_a03
 * @provides    { runB01Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');
const { _loadStateNamespace } = require('./test_a03.cjs');

const ROOT = path.resolve(__dirname, '..');
const DELIVERED_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');
const BANNED_WORDS_RE = /极其|极度|彻底|臣服|献祭|近乎于|近乎|绝对|尽数|不可或缺|顺从|终极|神坛/;
const BREAKWALL_RE = /西幻|现代|两界通用|双界|另一世界/;

function _clone(val) {
  return JSON.parse(JSON.stringify(val));
}

function _bootB01Session(card, initialChats, startChatId) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const chats = initialChats ? _clone(initialChats) : {
    b01_main: [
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

  let activeChatId = startChatId || Object.keys(chats)[0];
  const context = {
    characterId: 0,
    get chatId() { return activeChatId; },
    get chat() { return chats[activeChatId]; },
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

  vm.runInNewContext(card.data.extensions.tavern_helper.scripts[1].content, {
    window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array
  });

  function sendUserAndInspectPrompt(userText) {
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
    chats: chats,
    hostBus: hostBus,
    switchChat: function (id) { activeChatId = id; hostBus.emit('CHAT_CHANGED'); },
    sendUserAndInspectPrompt: sendUserAndInspectPrompt
  };
}

function runB01Tests() {
  const SM = _loadStateNamespace();
  const card = decodePngCard(fs.readFileSync(DELIVERED_PNG));
  assert.match(card.data.character_version, /^(?:0\.(?:5\.0-b0[1-9]|6\.0-c0[1-9]|7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);

  // 1. 看海旧约与个人偏好归档、跨多楼远期按需回忆、无关闲聊零打扰、愿望句防误记及换版取消后不再追认
  const sess = _bootB01Session(card);
  sess.chats.b01_main.push({ name: '瑾岐橘', is_user: true, mes: '等开春雪化了，哥哥带你去南边暖海看海，顺便给你买草莓蛋糕。' });

  const replySeaPromiseA = [
    '妮丝眼睛一下子亮了起来，用力点了点头。',
    '妮丝：[开心]“一言为定！哥哥可不许赖账，我还想吃小时候最喜欢的草莓蛋糕！”',
    '<UpdateVariable>',
    "_.set('todos', ['等开春雪化后带妮丝去暖海看海']);",
    "_.insert('memories', '妮丝从小偏爱草莓蛋糕');",
    '</UpdateVariable>'
  ].join('\n');

  const replyNoPromiseB = [
    '妮丝摇了摇头，把披肩拢紧了些。',
    '妮丝：[认真]“南边太远啦，眼下还是先把霜叶谷的留影术实测做完再说吧。”',
    '<UpdateVariable>',
    "_.set('todos', ['回石木旅店整理留影术算式']);",
    '</UpdateVariable>'
  ].join('\n');

  sess.chats.b01_main.push({
    name: card.data.name,
    is_user: false,
    mes: replySeaPromiseA,
    swipes: [replySeaPromiseA, replyNoPromiseB],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', 2);

  // 检验愿望句硬拦截：假想句绝不记入长期事实记忆
  const wishAttempt = sess.api.recordMemory(2, '要是明天能飞去海边看海就好了');
  assert.equal(wishAttempt.applied, false, '愿望或假想句严禁写入长期事实记忆');
  assert.ok(wishAttempt.errors.some(function (e) { return e.code === 'ERR_UNVERIFIED_FACT'; }));

  // 推进 4 轮普通日常并覆盖 todos 为近期琐事（把第 2 楼推远且让看海离开当前 todos 列表）
  for (let t = 0; t < 4; t++) {
    sess.chats.b01_main.push({ name: '瑾岐橘', is_user: true, mes: '添一根松柴烤烤火 ' + t });
    const fId = sess.chats.b01_main.length;
    const upd = t === 0 ? "\n<UpdateVariable>_.set('todos', ['整理今日导魔实测草图']);</UpdateVariable>" : '';
    sess.chats.b01_main.push({
      name: card.data.name,
      is_user: false,
      mes: '壁炉火光安静跳动（日常段 ' + t + '）。' + upd,
      swipes: ['壁炉火光安静跳动（日常段 ' + t + '）。' + upd],
      swipe_id: 0,
      variables: []
    });
    sess.hostBus.emit('MESSAGE_RECEIVED', fId);
  }

  // 无关日常发言：不召回旧约，保持近端台账零冗余噪音
  const unrelatedTurn = sess.sendUserAndInspectPrompt('外头松枝上的雪滑下来了。');
  assert.doesNotMatch(unrelatedTurn.injectedText, /相关前情与旧约/, '无关日常轮次不应强塞不相关旧记忆');
  sess.chats.b01_main.pop();

  // 玩家重提看海或蛋糕：即使 todos 已被日常琐事覆盖、第 2 楼变量块已被远期裁剪，仍精准召回至台账上半区
  const recallSeaTurn = sess.sendUserAndInspectPrompt('还记得之前答应带她去看海和买草莓蛋糕的事吗？');
  const upperHalf = recallSeaTurn.injectedText.split('\n---\n')[0];
  assert.match(upperHalf, /相关前情与旧约：\n· [\s\S]*带妮丝去暖海看海/, '提及看海时须在台账上半区纯中文召回旧约');
  assert.match(upperHalf, /草莓蛋糕/, '关联偏好细节须一并召回');
  assert.doesNotMatch(upperHalf, /<|>|_mem|audience/, '台账上半区召回文本须保持零标签与零代码污染');
  assert.doesNotMatch(recallSeaTurn.injectedText, BANNED_WORDS_RE);
  assert.doesNotMatch(recallSeaTurn.injectedText, BREAKWALL_RE, '召回文案严禁出现破壁分类词');
  sess.chats.b01_main.pop();

  // 将第 2 楼切换至未答应看海的 B 版：下游旧分支失效，再问看海不再追认被换掉的约定
  sess.chats.b01_main[2].swipe_id = 1;
  sess.chats.b01_main[2].mes = replyNoPromiseB;
  sess.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(sess.api.recallMemories({ queryText: '答应看海 草莓蛋糕' }).length, 0, '换版取消后旧分支约定不得继续被召回追认');

  // 切回第 2 楼 A 版并刷新下游链：原看海约定无损恢复
  sess.chats.b01_main[2].swipe_id = 0;
  sess.chats.b01_main[2].mes = replySeaPromiseA;
  sess.hostBus.emit('MESSAGE_EDITED', 2);
  assert.ok(sess.api.recallMemories({ queryText: '看海' }).some(function (m) { return /看海/.test(m.text); }), '切回 A 版后原看海旧约须无损恢复');
  console.log('1/5 看海旧约与偏好远期召回、无关闲聊零打扰、愿望句拦截及换版取消不再追认通过');

  // 2. 旁场私话（cutaway:reader_only 与整楼 reader_only）受众隔离 + 只转述前半句只接前半句（事件 54 / 60 / 61）
  sess.chats.b01_main.push({ name: '瑾岐橘', is_user: true, mes: '我去柜台端两碗热汤过来。' });
  const cutawayGiftFloorId = sess.chats.b01_main.length;
  const replyWithCutawayGift = [
    '你转身走向吧台点餐。',
    '\x3c!-- cutaway:reader_only --\x3e趁你离开桌边，奥罗拉小声请妮丝参考浅蓝长裙的颜色，妮丝顺手把准备送哥哥的银羽书签藏进了挎包夹层。\x3c!-- /cutaway --\x3e',
    '<UpdateVariable>',
    "_.insert('memories', '妮丝把准备送哥哥的银羽书签藏进了挎包夹层');",
    '</UpdateVariable>'
  ].join('\n');
  sess.chats.b01_main.push({
    name: card.data.name,
    is_user: false,
    mes: replyWithCutawayGift,
    swipes: [replyWithCutawayGift],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', cutawayGiftFloorId);

  // 妮丝本人视角（viewer: 'c1'）知道自己藏了银羽书签，但哥哥视角（viewer: 'user'）严禁获知旁场秘密
  assert.equal(sess.api.recallMemories({ viewer: 'c1', queryText: '银羽书签 挎包夹层' }).length, 1, '当事人妮丝自身视角应保留该私下行动记忆');
  assert.equal(sess.api.recallMemories({ viewer: 'user', queryText: '银羽书签 挎包夹层' }).length, 0, '旁场私下藏礼严禁进入哥哥本人的知情召回池');
  const askSecretPrompt = sess.sendUserAndInspectPrompt('妮丝是不是在挎包夹层里藏了银羽书签？');
  assert.doesNotMatch(askSecretPrompt.injectedText, /银羽书签/, '对外主请求台账严禁向哥哥泄露旁场私话记忆');
  sess.chats.b01_main.pop();

  // 测试整楼 reader_only 旁场与「只转述前半句就只接前半句」
  const wholeReaderFloorId = sess.chats.b01_main.length;
  sess.chats.b01_main.push({
    name: card.data.name,
    is_user: false,
    audience: 'reader_only',
    relayedToUser: false,
    mes: '另一间房里，伊丝娜与奥罗拉悄悄商量周末去旧书市挑礼物。\n<UpdateVariable>_.insert("memories", "伊丝娜与奥罗拉私下商量去旧书市挑礼物");</UpdateVariable>',
    swipes: ['另一间房里，伊丝娜与奥罗拉悄悄商量周末去旧书市挑礼物。\n<UpdateVariable>_.insert("memories", "伊丝娜与奥罗拉私下商量去旧书市挑礼物");</UpdateVariable>'],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', wholeReaderFloorId);
  assert.equal(sess.api.recallMemories({ viewer: 'user', queryText: '旧书市挑礼物' }).length, 0, '整楼 reader_only 旁场不得计入哥哥所知');
  assert.equal(sess.api.recallMemories({ viewer: 'c3', queryText: '旧书市挑礼物' }).length, 1, '在场当事人奥罗拉本人可知');

  // 半句转述：妮丝私下有两句话，哥哥只向古兰当面转述了前半句算式思路，后半句私房话未转述
  sess.api.recordMemory(wholeReaderFloorId, {
    id: 'msg_part2_private',
    kind: 'fact',
    topic: '口信',
    text: '妮丝私下嘀咕昨晚想哥哥想到半夜',
    audience: ['c1']
  });
  sess.chats.b01_main.push({ name: '瑾岐橘', is_user: true, mes: '我只把妮丝前半句关于分段导魔缓冲的算式思路转告给古兰。' });
  const relayFloorId = sess.chats.b01_main.length;
  const relayReply = [
    '古兰听完你转述的分段导魔缓冲思路，微微颔首。',
    '<UpdateVariable>',
    '_.insert("memories", { id: "msg_part1_relayed", kind: "relay", topic: "口信", text: "已向古兰转述妮丝关于分段导魔缓冲的算式思路", audience: ["user", "c1", "c4"] });',
    '</UpdateVariable>'
  ].join('\n');
  sess.chats.b01_main.push({
    name: card.data.name,
    is_user: false,
    mes: relayReply,
    swipes: [relayReply],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', relayFloorId);
  const gulanKnown = sess.api.recallMemories({ viewer: 'c4', queryText: '口信 算式 半夜' });
  assert.equal(gulanKnown.length, 1);
  assert.match(gulanKnown[0].text, /分段导魔缓冲/, '被转述人古兰仅获知实际转述的前半句');
  assert.doesNotMatch(gulanKnown[0].text, /半夜/, '未转述的后半句严禁串入古兰所知');
  console.log('2/5 旁场私话受众剥离（行内旁场 + 整楼旁场）与「只转述前半句只接前半句」知情边界通过');

  // 3. D44 / D45 第二、三幕跨场域记忆时序门禁（记得切换前亲历看海旧约、眼前同伴不自动知情、切换后不偷补新事）及 D63 断联冻结
  // 当前末尾楼 relayFloorId 仍在 r1，切入 Act 2 r2（自动锁定 switchCutSeq）
  const trAct2 = sess.api.applyRouteTransition(relayFloorId, { act: 2, realm: 'r2', phase: 'a2_init' });
  assert.equal(trAct2.ok, true);
  const stateAtR2 = sess.api.getFloorState(relayFloorId, true);
  assert.ok(stateAtR2._route.switchCutSeq > 0, '首次切入 r2 时必须自动锁定第一场域亲历记忆上限序号 switchCutSeq');
  assert.deepEqual(
    Object.keys(sess.chats.b01_main[relayFloorId].variables[0].stat_data).sort(),
    _clone(SM.schema.PUBLIC_ROOT_KEYS).sort(),
    '公开 stat_data 槽位仍严格保持 14 项当前状态字段，零 _mem 外泄至外部 MVU 副请求'
  );

  // 在 r2 玩家提起“我答应过带她去看海”
  const r2SeaPrompt = sess.sendUserAndInspectPrompt('我答应过带她去看海。');
  assert.match(
    r2SeaPrompt.injectedText,
    /\[仅你本人记得的过往经历，眼前同伴未亲历\] 等开春雪化后带妮丝去暖海看海/,
    'D44 第二幕哥哥须能记起首次切换前亲历的看海约定，且明确标注眼前同伴未亲历（不自动知道“她”是谁）'
  );
  assert.doesNotMatch(r2SeaPrompt.injectedText, BREAKWALL_RE, '跨场域回忆提示严禁使用破壁分类词');
  sess.chats.b01_main.pop();

  // r2 当地妮丝视角（viewer: 'c1'）不得拥有 r1 妮丝的看海约定或银羽书签记忆
  assert.equal(sess.api.recallMemories({ viewer: 'c1', queryText: '看海 草莓蛋糕 银羽书签' }).length, 0, 'r2 当地人物不得自动共享 r1 同名人物的记忆');
  // r1 旁场藏书签（哥哥未亲历）在 r2 哥哥视角下依然不可知
  assert.equal(sess.api.recallMemories({ viewer: 'user', queryText: '银羽书签' }).length, 0, '切换前仅读者可见的旁场私话在切入 r2 后哥哥依然不知情');

  // D45 对抗校验：即便构造一条 seq > switchCutSeq 的 r1 新记录（模拟切后虚构的赴约/失约），在 Act 2/3 r2 下亦必须被 switchCutSeq 拦截
  const forgedStateAct3 = _clone(stateAtR2);
  forgedStateAct3._act = 3;
  forgedStateAct3._mem.seq += 1;
  forgedStateAct3._mem.records.push({
    id: 'post_cut_r1_leak',
    seq: forgedStateAct3._mem.seq,
    realm: 'r1',
    act: 3,
    kind: 'fact',
    topic: '看海',
    text: '切换之后又在暖海失约了一次',
    actors: ['c1'],
    audience: ['user', 'c1'],
    status: 'open',
    origin: { chatScope: 'x', messageId: 99, swipeId: 0, digest: 'z' }
  });
  const act3Recalled = SM.memory.recallFacts(forgedStateAct3, { viewer: 'user', realm: 'r2', queryText: '看海 失约' });
  assert.equal(act3Recalled.some(function (m) { return m.id === 'post_cut_r1_leak'; }), false, 'D45 第二、三幕严禁召回首次切换切点之后的任何第一场域新增事件');
  assert.equal(act3Recalled.some(function (m) { return /带妮丝去暖海看海/.test(m.text); }), true, '首次切换前的看海约定在第三幕依然稳固保留');

  // D63 第六幕断联续玩冻结核验：断联前同步的 r2 记忆在回 r1 续玩时可回忆，断联后 r2 新增记忆不再跨界同步
  sess.chats.b01_main.push({ name: '瑾岐橘', is_user: true, mes: '陪她读完床头那本诗集。' });
  const r2BookFloorId = sess.chats.b01_main.length;
  sess.chats.b01_main.push({
    name: card.data.name,
    is_user: false,
    mes: '午后阳光落在书页上。\n<UpdateVariable>_.insert("memories", "在安静午后陪妮丝读完了床头诗集");</UpdateVariable>',
    swipes: ['午后阳光落在书页上。\n<UpdateVariable>_.insert("memories", "在安静午后陪妮丝读完了床头诗集");</UpdateVariable>'],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', r2BookFloorId);
  // 进入第六幕并在该切点断联（unlinked: true -> 锁定 unlinkCutSeq）
  sess.api.applyRouteTransition(r2BookFloorId, { act: 6, realm: 'r2', settled: 2, unlinked: true });
  // 断联后在 r2 新发生一件事
  sess.chats.b01_main.push({ name: '瑾岐橘', is_user: true, mes: '断联后的周末去海滨散步。' });
  const postUnlinkR2Floor = sess.chats.b01_main.length;
  sess.chats.b01_main.push({
    name: card.data.name,
    is_user: false,
    mes: '海鸥掠过防波堤。\n<UpdateVariable>_.insert("memories", "断联后独自在防波堤喂海鸥");</UpdateVariable>',
    swipes: ['海鸥掠过防波堤。\n<UpdateVariable>_.insert("memories", "断联后独自在防波堤喂海鸥");</UpdateVariable>'],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', postUnlinkR2Floor);
  // 切回 r1 独立续玩视角：断联前的“床头诗集”仍可回想，断联后的“防波堤喂海鸥”不得跨界进入 r1
  sess.api.applyRouteTransition(postUnlinkR2Floor, { act: 6, realm: 'r1', settled: 2, unlinked: true });
  assert.equal(sess.api.recallMemories({ queryText: '床头诗集' }).length, 1, 'D63 断联前既有记忆仍允许回想');
  assert.equal(sess.api.recallMemories({ queryText: '防波堤喂海鸥' }).length, 0, 'D63 断联后另一侧新发生的经历严禁跨侧同步');
  console.log('3/5 D44/D45 第二三幕跨场域旧约回忆与切后防偷补、D63 断联续玩记忆冻结全部通过');

  // 4. 玩家个人收藏（bookmarks）脱离当前分支保留（detached: true）、冷启动持久化与零正文回流（D79）
  const bmChatCard = _bootB01Session(card);
  bmChatCard.chats.b01_main.push({ name: '瑾岐橘', is_user: true, mes: '拉钩，开春带你去看海。' });
  bmChatCard.chats.b01_main.push({
    name: card.data.name,
    is_user: false,
    mes: replySeaPromiseA,
    swipes: [replySeaPromiseA, replyNoPromiseB],
    swipe_id: 0,
    variables: []
  });
  bmChatCard.hostBus.emit('MESSAGE_RECEIVED', 2);

  const savedBm = bmChatCard.api.addBookmark({
    messageId: 2,
    title: '初雪松林的看海拉钩',
    summary: '在霜叶谷答应开春雪化后带妮丝去看暖海与买草莓蛋糕',
    people: ['妮丝'],
    imageId: 'p01'
  });
  assert.equal(savedBm.ok, true);
  assert.equal(bmChatCard.api.getBookmarks().length, 1);
  assert.equal(bmChatCard.api.getBookmarks()[0].detached, false, '当前选中分支与收藏来源一致时 detached 应为 false');

  // 玩家将第 2 楼切换到未约定看海的 B 版，并序列化存档冷启动重开
  bmChatCard.chats.b01_main[2].swipe_id = 1;
  bmChatCard.chats.b01_main[2].mes = replyNoPromiseB;
  bmChatCard.hostBus.emit('MESSAGE_SWIPED', 2);

  const serializedBmSave = JSON.stringify({
    saved_main: bmChatCard.chats.b01_main,
    fresh_new_game: [
      { name: card.data.name, is_user: false, mes: card.data.first_mes, swipes: [card.data.first_mes], swipe_id: 0, variables: [] }
    ]
  });
  bmChatCard.api.stop();

  const coldBm = _bootB01Session(card, JSON.parse(serializedBmSave), 'saved_main');
  const bmsAfterSwipe = coldBm.api.getBookmarks();
  assert.equal(bmsAfterSwipe.length, 1, '换版后玩家个人收藏条目仍须保留供个人回看');
  assert.equal(bmsAfterSwipe[0].detached, true, '来源分支被换掉后收藏须准确标明 detached:true（已脱离当前故事线）');
  const promptOnB = coldBm.sendUserAndInspectPrompt('还记得我们看海拉钩的事吗？');
  assert.doesNotMatch(promptOnB.injectedText, /看海/, '已脱离当前分支的个人收藏严禁回流至正文提示词');
  coldBm.chats.saved_main.pop();

  // 切回第 2 楼 A 版后，收藏自动恢复为在位状态（detached: false）
  coldBm.chats.saved_main[2].swipe_id = 0;
  coldBm.chats.saved_main[2].mes = replySeaPromiseA;
  coldBm.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(coldBm.api.getBookmarks()[0].detached, false, '切回原分支后收藏应自动恢复 detached:false');

  // D79 新开一局（fresh_new_game）：不继承旧档个人收藏
  coldBm.switchChat('fresh_new_game');
  assert.equal(coldBm.api.getBookmarks().length, 0, 'D79 新开一局聊天不得串入旧档收藏');
  coldBm.api.stop();
  console.log('4/5 个人收藏跨分支脱离保留（detached:true）、零正文回流、冷启动恢复与新局隔离通过');

  // 5. MVU cleanup_variables 清理中间旧楼后的记忆存续与清理区上游编辑级联重放
  const cleanSess = _bootB01Session(card);
  cleanSess.chats.b01_main.push({ name: '瑾岐橘', is_user: true, mes: '答应开春带你去看海。' });
  cleanSess.chats.b01_main.push({
    name: card.data.name,
    is_user: false,
    mes: replySeaPromiseA,
    swipes: [replySeaPromiseA],
    swipe_id: 0,
    variables: []
  });
  cleanSess.hostBus.emit('MESSAGE_RECEIVED', 2);

  cleanSess.chats.b01_main.push({ name: '瑾岐橘', is_user: true, mes: '奥罗拉，周六一起去逛旧书市吧。' });
  const auroraPromiseReply = '奥罗拉：[微笑]“好呀，周六下午我刚好休班。”\n<UpdateVariable>_.insert("memories", "约好周六下午陪奥罗拉逛旧书市");</UpdateVariable>';
  cleanSess.chats.b01_main.push({
    name: card.data.name,
    is_user: false,
    mes: auroraPromiseReply,
    swipes: [auroraPromiseReply],
    swipe_id: 0,
    variables: []
  });
  cleanSess.hostBus.emit('MESSAGE_RECEIVED', 4);

  for (let k = 0; k < 4; k++) {
    cleanSess.chats.b01_main.push({ name: '瑾岐橘', is_user: true, mes: '旅途闲谈 ' + k });
    const idx = cleanSess.chats.b01_main.length;
    cleanSess.chats.b01_main.push({
      name: card.data.name,
      is_user: false,
      mes: '雪道宁静（段 ' + k + '）。',
      swipes: ['雪道宁静（段 ' + k + '）。'],
      swipe_id: 0,
      variables: []
    });
    cleanSess.hostBus.emit('MESSAGE_RECEIVED', idx);
  }

  // 模拟 MVU cleanup_variables 清空所有中间楼 variables（仅留 #0 与最末楼）并冷启动
  const lastAsst = cleanSess.chats.b01_main.length - 1;
  for (let m = 1; m < lastAsst; m++) {
    delete cleanSess.chats.b01_main[m].variables;
  }
  const coldAfterCleanup = _bootB01Session(card, { cleaned_mem: cleanSess.chats.b01_main }, 'cleaned_mem');
  assert.equal(coldAfterCleanup.api.recallMemories({ queryText: '看海' }).length, 1, 'MVU 清理中间旧楼后冷启动，第 2 楼看海约定仍须完好可查');
  assert.equal(coldAfterCleanup.api.recallMemories({ queryText: '旧书市' }).length, 1, 'MVU 清理中间旧楼后冷启动，第 4 楼旧书市约定仍须完好可查');

  // 直接编辑已被清理掉 variables 的第 2 楼正文（取消看海约定），单次 MESSAGE_EDITED(2) 级联重放后看海消失而第 4 楼旧书市完好保留
  coldAfterCleanup.chats.cleaned_mem[2].mes = replyNoPromiseB;
  coldAfterCleanup.chats.cleaned_mem[2].swipes[0] = replyNoPromiseB;
  coldAfterCleanup.hostBus.emit('MESSAGE_EDITED', 2);
  assert.equal(coldAfterCleanup.api.recallMemories({ queryText: '看海 草莓蛋糕' }).length, 0, '清理区编辑第 2 楼后失效的看海约定须立即撤除');
  assert.equal(coldAfterCleanup.api.recallMemories({ queryText: '旧书市' }).length, 1, '清理区级联重放后下游第 4 楼旧书市约定须完好保留');

  coldAfterCleanup.api.stop();
  cleanSess.api.stop();
  sess.api.stop();
  console.log('5/5 MVU 清理中间旧楼后冷启动记忆存续与清理区上游编辑级联重放通过');
}

if (require.main === module) {
  runB01Tests();
}

module.exports = { runB01Tests: runB01Tests };
