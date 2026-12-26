/**
 * @module      test_v03
 * @updated     2026-12-25 11:38
 * @status      active
 * @reason      验证 v0.3 事件与关系闭环（C01 同源去重与改期保原约、C02 54/60/61/79 四则事件独立门禁、C03 旁场转镜接回与 C 类跳时、C04 同事件防刷分与追求者底线）
 * @deps        build_ui_card, png_card_codec, test_a03
 * @provides    { runV03Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');
const { OUT, CARD_BASENAME } = require('../frontend/build_ui_card.cjs');

const ROOT = path.resolve(__dirname, '..');
const CARD_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');

function _clone(val) {
  return JSON.parse(JSON.stringify(val));
}

function _bootSession(card, chatId) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const chats = {};
  const id = chatId || 'v03_main';
  chats[id] = [{
    name: card.data.name,
    is_user: false,
    mes: card.data.first_mes,
    swipes: [card.data.first_mes],
    swipe_id: 0,
    variables: []
  }];

  let activeChatId = id;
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
  const stateScript = card.data.extensions.tavern_helper.scripts[1].content;
  vm.runInNewContext(stateScript, {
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
        name: card.data.name,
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

function _ledgerText(extPrompts) {
  return Object.values(extPrompts).map(function (v) { return v && v.value ? v.value : ''; }).join('\n');
}

function runV03Tests() {
  const card = decodePngCard(fs.readFileSync(CARD_PNG));
  const rawJson = fs.readFileSync(path.join(OUT, CARD_BASENAME + '.json'), 'utf8');
  assert.doesNotMatch(rawJson, /我喜欢那条裙子|别把她写得那么可怜|要是他少讲了一句呢|如果你和奥罗拉在一起/, 'v0.3 四则代表事件原文与标题须密封于 okh_sp1，卡面 JSON 零明文泄露');

  // ── 组 1（C01）：第 54 则挑裙与同一次动态邀约合并去重、已知对象裁包袱、存疑暂缓与换版撤回已买下 ──
  {
    const s = _bootSession(card, 'v03_c01_e54');
    const f2 = s.pushTurn('夜深歇息。', '次日进入新阶段，暂定周末出门。');
    s.sm.applyRouteTransition(f2, { act: 2, realm: 'r2', phase: '' });
    // 奥罗拉本局产生私人打算：请妮丝帮挑周末见哥哥的裙子
    s.sm.recordOpportunity(f2, {
      id: 'dyn_c3_dress_sat',
      realm: 'r2',
      kind: 'plan',
      topicKey: 'dress_pick',
      inviteRef: 'sat_date',
      actors: ['c3', 'c1'],
      progress: 'active',
      note: '奥罗拉打算周末出门，请妮丝参详裙子颜色'
    });

    const plan1 = s.sm.previewTurnEvents({ preferEventId: 'e54' });
    assert.ok(plan1.candidate && plan1.candidate.id === 'e54' && plan1.candidate.phase === 'pick');
    assert.equal(plan1.candidate.mergedWith, 'dyn_c3_dress_sat', '动态挑裙打算与第 54 则须合并为同一次机会（D30/D31）');
    assert.equal(plan1.hook0801, true);
    assert.match(plan1.candidate.brief, /不替奥罗拉提前买下/);

    // 妮丝已知道约会对象时：自动裁去揭晓包袱，只聊裙子
    s.sm.recordOpportunity(f2, {
      id: 'dyn_c3_dress_sat',
      realm: 'r2',
      topicKey: 'dress_pick',
      inviteRef: 'sat_date',
      knowsTarget: true,
      progress: 'active'
    });
    const planKnown = s.sm.previewTurnEvents({ preferEventId: 'e54' });
    assert.equal(planKnown.candidate.knowsTarget, true);
    assert.match(planKnown.candidate.brief, /略去揭晓包袱/);

    // 不确定是否为同一次邀约时：保留原记录、暂缓重复提示（D31 失败处理）
    s.sm.recordOpportunity(f2, {
      id: 'dyn_c3_dress_sat',
      realm: 'r2',
      topicKey: 'dress_pick',
      inviteRef: 'sat_date',
      ambiguousInvite: true,
      progress: 'active'
    });
    const planAmb = s.sm.previewTurnEvents({ preferEventId: 'e54' });
    assert.equal(planAmb.candidate, null, '存疑邀约须暂缓重复提示');
    assert.equal(planAmb.deferred.length, 1);

    // 确认买下且赴约未成 -> 解锁后半段旧书市；切回未买版后自动撤回
    s.sm.recordOpportunity(f2, {
      id: 'dyn_c3_dress_sat',
      realm: 'r2',
      topicKey: 'dress_pick',
      inviteRef: 'sat_date',
      ambiguousInvite: false,
      progress: 'active'
    });
    const f4 = s.pushTurn('她们后来买下那条裙子了吗？', '奥罗拉买下了那条裙子，但周末那次约定碰巧没成。');
    s.sm.recordOpportunity(f4, {
      id: 'dyn_c3_dress_sat',
      realm: 'r2',
      topicKey: 'dress_pick',
      inviteRef: 'sat_date',
      progress: 'bought',
      flags: { dateMissed: true, wornToDate: false }
    });
    const planAfterMissed = s.sm.previewTurnEvents({ preferEventId: 'e54' });
    assert.equal(planAfterMissed.candidate.phase, 'solo_bookshop', '买下且约会未成后应解锁旧书市后续');

    // 换版至「只聊过颜色、没买下」的版本：后半段自动失效
    const msg4 = s.context.chat[f4];
    msg4.swipes.push('她们只是看了看样图，还没有买下。');
    msg4.swipe_id = 1;
    msg4.mes = msg4.swipes[1];
    s.hostBus.emit('MESSAGE_SWIPED', f4);
    const planReverted = s.sm.previewTurnEvents({ preferEventId: 'e54' });
    assert.equal(planReverted.candidate.phase, 'pick', '换回未买版后不得继承另一版的已购买状态');
    s.sm.stop();
  }
  console.log('1/6 C01 第 54 则同源机会合并去重、已知对象裁包袱、存疑暂缓与换版撤回测试通过');

  // ── 组 2（C01）：D32 拒绝改到周日仍保留周六原约，明确取消原约后停提醒且不自动退票 ──
  {
    const s = _bootSession(card, 'v03_c01_d32');
    const f2 = s.pushTurn('周六一起去旧书市吧。', '奥罗拉点头应下，顺手收好了两张提前买好的票。');
    s.sm.applyPatch(f2, {
      todos: ['周六和奥罗拉去旧书市'],
      items: [{ key: 'ticket', name: '旧书市展票', kind: '票券', holder: '奥罗拉', state: '已购', desc: '周六场次入场票' }],
      eventOps: [{
        id: 'opp_sat_bookshop',
        realm: 'r1',
        kind: 'invite',
        topicKey: 'bookshop_date',
        inviteRef: 'sat_bookshop',
        actors: ['c3'],
        request: 'accepted',
        progress: 'active',
        note: '周六和奥罗拉去旧书市'
      }]
    });
    const f4 = s.pushTurn('能不能把周六的安排改到周日？', '奥罗拉：“周日我值班。周六那场你还赶得上吗？”');
    s.sm.recordOpportunity(f4, {
      op: 'reschedule_declined',
      id: 'opp_sat_bookshop',
      proposedSlot: '周日',
      reason: '周日值班'
    });
    const stAfterDecline = s.sm.getFloorState(f4, true);
    assert.ok(stAfterDecline.todos.includes('周六和奥罗拉去旧书市'), 'D32：拒绝改到周日后，周六原约须继续保留');
    assert.equal(stAfterDecline._events.opportunities[0].request, 'reschedule_declined');
    assert.equal(stAfterDecline._events.opportunities[0].progress, 'active');

    // 哥哥明确说明周六去不了：停止周六提醒，但不自动删掉已买展票
    const f6 = s.pushTurn('周六我也实在抽不开身，这次先取消吧。', '奥罗拉轻轻点头，收起日程表。');
    s.sm.recordOpportunity(f6, {
      op: 'cancel_original',
      id: 'opp_sat_bookshop',
      todoMatch: '旧书市'
    });
    const stAfterCancel = s.sm.getFloorState(f6, true);
    assert.equal(stAfterCancel.todos.some(t => t.includes('旧书市')), false, '明确取消原约后应停止旧提醒');
    assert.equal(stAfterCancel.items.some(it => it.name === '旧书市展票'), true, '已购票券须待实际退票后再移除');
    s.sm.stop();
  }
  console.log('2/6 C01 D32 拒绝改期保原约与明确取消原约不自动退票测试通过');

  // ── 组 3（C02）：第 60、61、79 则独立前因门禁（不靠 54 也可公开 79；60/61 严格分开转述） ──
  {
    const s = _bootSession(card, 'v03_c02_60_61_79');
    const f2 = s.pushTurn('聊起从前。', '第三幕里，妮丝翻开旧本子。');
    s.sm.applyRouteTransition(f2, { act: 3, realm: 'r2' });
    // 第 79 则：未做第 54 则挑裙，只要与奥罗拉交往并商量好告诉妮丝，仍能独立触发（略去裙子细节）
    s.sm.applyPatch(f2, {
      memoryOps: [
        { op: 'upsert', item: { id: 'pair_c3_r2', topic: 'pair_c3_r2', text: '与奥罗拉在当地确认交往', actors: ['c3'], audience: ['user', 'c3'] } },
        { op: 'upsert', item: { id: 'agree_tell_c1_c3_r2', topic: 'agree_tell_c1_c3_r2', text: '商量好向妮丝说明交往', actors: ['c3'], audience: ['user', 'c3'] } }
      ]
    });
    const plan79Plain = s.sm.previewTurnEvents({ preferEventId: 'e79' });
    assert.equal(plan79Plain.candidate.id, 'e79');
    assert.equal(plan79Plain.candidate.phase, 'reveal_plain', '未发生第 54 则时第 79 则仍应独立成立并走无裙子分支');
    assert.equal(plan79Plain.candidate.withDressCallback, false);

    // 若第 54 则确实买下并穿去赴约，则第 79 则自动带上认出裙子细节
    s.sm.recordOpportunity(f2, {
      id: 'dyn_c3_dress_sat',
      realm: 'r2',
      topicKey: 'dress_pick',
      progress: 'worn_to_date',
      flags: { wornToDate: true }
    });
    const plan79Dress = s.sm.previewTurnEvents({ preferEventId: 'e79' });
    assert.equal(plan79Dress.candidate.phase, 'reveal_with_dress');
    assert.equal(plan79Dress.candidate.withDressCallback, true);

    // 第 60 则：第三幕愿意托话 -> 只留请求，不自动送达另一侧
    s.sm.recordOpportunity(f2, { id: 'e60', realm: 'r2', kind: 'relay', request: 'accepted', progress: 'active' });
    const plan60 = s.sm.previewTurnEvents({ preferEventId: 'e60' });
    assert.equal(plan60.candidate.id, 'e60');
    assert.equal(plan60.candidate.phase, 'entrust');

    // 第四幕回到 r1：未转述试卷故事前，第 61 则绝不提前触发
    const f4 = s.pushTurn('回到雪谷。', '第四幕平稳醒来。');
    s.sm.applyRouteTransition(f4, { act: 4, realm: 'r1', phase: 'a4_calm' });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e61' }).candidate, null, '未转述试卷前不得触发第 61 则');

    // 哥哥实际讲出试卷故事 -> 触发第 61 则前半段（r1 提问）
    s.sm.recordMemory(f4, { id: 'e60_relayed_to_r1', topic: 'e60_relayed_to_r1', text: '向小法师讲起替老师重出试卷的事', actors: ['c1'] });
    const plan61A = s.sm.previewTurnEvents({ preferEventId: 'e61' });
    assert.equal(plan61A.candidate.id, 'e61');
    assert.equal(plan61A.candidate.phase, 'r1_question');

    // 记下小法师的追问后回到 r2：哥哥未转述这句追问前，后半段绝不触发
    s.sm.recordMemory(f4, { id: 'e61_r1_question', topic: 'e61_r1_question', text: '小法师托问那张卷子有没有人拿满分', actors: ['c1'] });
    const f6 = s.pushTurn('切回另一侧。', '回到熟悉的桌边。');
    s.sm.applyRouteTransition(f6, { act: 4, realm: 'r2', phase: '' });
    assert.equal(s.sm.previewTurnEvents({ preferEventId: 'e61' }).candidate, null, '未把小法师追问实际转述前不得触发第 61 则后半段');

    // 哥哥实际转述后，触发第 61 则后半段（r2 回答与反问）
    s.sm.recordMemory(f6, { id: 'e61_question_relayed_to_r2', topic: 'e61_question_relayed_to_r2', text: '转述了关于那张卷子是否有人满分的追问', actors: ['c1'] });
    const plan61B = s.sm.previewTurnEvents({ preferEventId: 'e61' });
    assert.equal(plan61B.candidate.id, 'e61');
    assert.equal(plan61B.candidate.phase, 'r2_answer');
    s.sm.stop();
  }
  console.log('3/6 C02 第 60、61、79 则独立前因门禁与双段转述分界测试通过');

  // ── 组 4（C03）：D39/D40 玩家主动旁场转镜、多楼追问、接回主视角与私话隔离 ──
  {
    const s = _bootSession(card, 'v03_c03_cutaway');
    const f0Loc = s.sm.getEffectiveState().locationText;

    // 对比 1：主角亲自拨电话问候 -> 不切旁场，保持主视角
    s.context.chat.push({ name: '旅人', is_user: true, mes: '我打电话问问妮丝那边怎么样了。' });
    s.hostBus.emit('MESSAGE_SENT', s.context.chat.length - 1);
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    assert.equal(s.sm.getPovState().inPlayerCutaway, false, '主角亲自联系不得误判为读者旁场切镜');
    s.hostBus.emit('GENERATION_ENDED');

    // 对比 2：玩家主动写「与此同时，妮丝那边」-> 进入旁场、启用 08.02、不移动哥哥位置、支持连续追问
    s.context.chat.push({ name: '旅人', is_user: true, mes: '与此同时，妮丝那边正在做什么？' });
    s.hostBus.emit('MESSAGE_SENT', s.context.chat.length - 1);
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    assert.equal(s.sm.getPovState().inPlayerCutaway, true);
    assert.equal(s.sm.getPovState().cutawayTarget, 'c1');
    assert.match(_ledgerText(s.extensionPrompts), /旁场镜头提示/);
    assert.equal(s.sm.getEffectiveState().locationText, f0Loc, '切入旁场不得移动哥哥所在位置');
    s.hostBus.emit('GENERATION_ENDED');

    // 旁场落楼（标记 reader_only 且未转述）
    const cutFloor = s.pushTurn('她接着在纸条上写了什么？', '妮丝偷偷在纸条背面写了藏礼物的暗号。', { audience: 'reader_only', relayedToUser: false });
    s.sm.recordMemory(cutFloor, { text: '妮丝私下把暗号纸条夹进旧书里', actors: ['c1'] });
    assert.equal(s.sm.getPovState().inPlayerCutaway, true, '玩家持续追问旁场时应保持旁场连贯');

    // 玩家以哥哥身份回到主现场 -> 自动切回主视角，且旁场私话从对外历史与哥哥记忆中剥离
    s.context.chat.push({ name: '旅人', is_user: true, mes: '我买好了晚饭，回到旅店大堂。' });
    s.hostBus.emit('MESSAGE_SENT', s.context.chat.length - 1);
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    assert.equal(s.sm.getPovState().inPlayerCutaway, false, '哥哥行动输入应自然接回主视角');
    assert.match(_ledgerText(s.extensionPrompts), /回到主视角/);

    const outgoing = [
      { role: 'assistant', content: '妮丝偷偷在纸条背面写了藏礼物的暗号。', audience: 'reader_only', relayedToUser: false },
      { role: 'user', content: '我买好了晚饭，回到旅店大堂。' }
    ];
    s.hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: outgoing, dryRun: false });
    assert.equal(outgoing.some(m => m.content.includes('藏礼物的暗号')), false, '回到主视角后未转述旁场正文不得混入对外历史');
    assert.equal(s.sm.recallMemories({ viewer: 'user', queryText: '暗号纸条' }).length, 0, '未转述旁场记忆不得向哥哥召回');
    s.sm.stop();
  }
  console.log('4/6 C03 D39/D40 玩家主动旁场转镜、连续追问、接回主视角与私话剥离测试通过');

  // ── 组 5（C03）：D41 主动跳时选 C（普通约会直达不拦、共享概写单次、关键待决仅停一次且再跳直达） ──
  {
    const s = _bootSession(card, 'v03_c03_timeskip');
    const f2 = s.pushTurn('约好周六看雪。', '双方先记下了周六出门的计划。');
    s.sm.recordOpportunity(f2, {
      id: 'opp_ordinary_sat',
      realm: 'r1',
      kind: 'invite',
      request: 'accepted',
      progress: 'active',
      criticalPending: false,
      note: '周六普通散步'
    });

    // 普通约会 + 「转眼到了周一」：直接推进，绝不拦截
    s.context.chat.push({ name: '旅人', is_user: true, mes: '转眼到了周一。' });
    s.hostBus.emit('MESSAGE_SENT', s.context.chat.length - 1);
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const skipTxt1 = _ledgerText(s.extensionPrompts);
    assert.match(skipTxt1, /直接推进至目标时点/);
    assert.doesNotMatch(skipTxt1, /跳时停顿提示/, '普通约会不得阻拦主动跳时');
    assert.equal(s.sm.getPovState().skipPausedId, '');
    s.hostBus.emit('GENERATION_ENDED');

    // 附带共同经历的跳时：提示按整段计一次，不逐日刷分
    s.context.chat.push({ name: '旅人', is_user: true, mes: '这一周每天都陪她复盘术式，转眼到了下周一。' });
    s.hostBus.emit('MESSAGE_SENT', s.context.chat.length - 1);
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    assert.match(_ledgerText(s.extensionPrompts), /按整段计一次/);
    s.hostBus.emit('GENERATION_ENDED');

    // 存在重要待决（如当面表白等玩家答复）：首次跳时轻停一次，二次明确略过立即直达
    const f4 = s.pushTurn('她在炉火旁开口了。', '妮丝停在等你回答的地方。');
    s.sm.recordOpportunity(f4, {
      id: 'opp_crit_confess',
      realm: 'r1',
      kind: 'reveal',
      request: 'open',
      progress: 'active',
      criticalPending: true,
      note: '妮丝当面表白等待回答'
    });
    s.context.chat.push({ name: '旅人', is_user: true, mes: '直接跳到周一。' });
    s.hostBus.emit('MESSAGE_SENT', s.context.chat.length - 1);
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    assert.match(_ledgerText(s.extensionPrompts), /跳时停顿提示/, '关键待决首次跳时应允许轻停一次');
    assert.equal(s.sm.getPovState().skipPausedId, 'opp_crit_confess');
    s.hostBus.emit('GENERATION_ENDED');

    s.context.chat.push({ name: '旅人', is_user: true, mes: '这段也略过，直接到周一。' });
    s.hostBus.emit('MESSAGE_SENT', s.context.chat.length - 1);
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const skipTxtRepeat = _ledgerText(s.extensionPrompts);
    assert.match(skipTxtRepeat, /直接推进至目标时点/, '玩家再次明确跳过须立即放行，绝不反复拦截');
    assert.equal(s.sm.getPovState().skipPausedId, '');
    s.hostBus.emit('GENERATION_ENDED');
    s.sm.stop();
  }
  console.log('5/6 C03 D41 C 类主动跳时（普通直达、共享单次、关键待决轻停一次与再跳直达）测试通过');

  // ── 组 6（C04）：D12/D29 同事件防刷分、换版不双结、情绪与长期好感分离、D38 追求者底线 ──
  {
    const s = _bootSession(card, 'v03_c04_bond_d38');
    const f2 = s.pushTurn('一起吃顿晚饭。', '奥罗拉笑着盛好热汤。');
    s.sm.applyPatch(f2, { bondDelta: { c3: 2 }, bondEventKey: 'dinner_d12' });
    assert.equal(s.sm.getEffectiveState().bonds.c3, 67, '首次同事件结算应正常 +2');

    // 同一顿饭聊到下一楼、再用同一 bondEventKey 重复加分 -> 被防刷分去重拦截
    const f4 = s.pushTurn('续杯果茶继续聊。', '大家接着聊同一顿晚饭的趣事。');
    s.sm.applyPatch(f4, { bondDelta: { c3: 2 }, bondEventKey: 'dinner_d12' });
    assert.equal(s.sm.getEffectiveState().bonds.c3, 67, 'D12/D29：同一事件键跨楼重复加分须去重不刷分');

    // 换版重生成第 2 楼：旧版 bondGuard 令牌随旧版撤回，新版可干净结算一次（不双扣也不误锁）
    const msg2 = s.context.chat[f2];
    msg2.swipes.push('奥罗拉换了种方式替你递来热茶。');
    msg2.swipe_id = 1;
    msg2.mes = msg2.swipes[1];
    s.hostBus.emit('MESSAGE_SWIPED', f2);
    s.sm.applyPatch(f2, { bondDelta: { c3: 1 }, bondEventKey: 'dinner_d12' });
    assert.equal(s.sm.getFloorState(f2).bonds.c3, 66, '换版后应从父楼 65 干净单次结算 +1 到 66');

    // 情绪/边界摩擦不清空长期好感（D12）
    s.sm.recordMemory(f2, { kind: 'boundary', text: '奥罗拉今天对爽约仍有脾气，希望先给她一点独处时间', actors: ['c3'] });
    assert.equal(s.sm.getFloorState(f2).bonds.c3, 66, '当下情绪与边界记录不得自动扣清长期好感');

    // D38 追求者底线：严禁替角色答应他人追求，允许体面婉拒并继续合作
    const badMem = s.sm.recordMemory(f2, { text: '妮丝私下答应了林恩的告白并开始交往', actors: ['c1'] });
    assert.equal(badMem.errors.some(e => e.code === 'ERR_D38_SUITOR_BOUNDARY'), true, 'D38 须硬拦截替角色答应外部追求者');
    const badOpp = s.sm.recordOpportunity(f2, { id: 'bad_suitor', note: '她已经和莱昂悄悄在一起了' });
    assert.equal(badOpp.errors.some(e => e.code === 'ERR_D38_SUITOR_BOUNDARY'), true, 'D38 须在 eventOps 同步拦截第三方恋情');

    const okRefuse = s.sm.recordMemory(f2, { text: '妮丝体面婉拒了林恩的告白，两人继续合作解题', actors: ['c1'] });
    assert.equal(okRefuse.errors.length, 0, 'D38 允许记录体面婉拒追求者与正常共事');
    s.sm.stop();
  }
  console.log('6/6 C04 D12/D29 同事件防刷分、换版不双结、情绪分离与 D38 追求者底线测试通过');
}

if (require.main === module) {
  runV03Tests();
}

module.exports = { runV03Tests: runV03Tests };
