/**
 * @module      test_a06
 * @updated     2026-12-25 01:06
 * @status      active
 * @reason      覆盖 A06（V07 取消与换版、V08 冷启动与分支恢复）七大组回归：停止即重试、A->B->A 往返与隔离分支追问、有凭据/无凭据跨聊天迟到回调拦截、A/B 双版独立冷启动、分支后改删来源楼互不污染、MVU 旧楼变量清理后链式指纹校验与深回退重建、重生成单次结算
 * @deps        png_card_codec
 * @provides    { runA06Tests }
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

/**
 * 构造独立 VM 会话（支持传入磁盘反序列化的存档字典以真实模拟浏览器关闭后冷启动重开）
 */
function _bootIsolatedTavernSession(card, initialChats, startChatId) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const chats = initialChats ? _clone(initialChats) : {
    chat_origin: [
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
      const chat = context.chat;
      const msg = chat[opt.message_id];
      const sw = msg.swipe_id ?? 0;
      return _clone((msg.variables && msg.variables[sw]) || {});
    },
    replaceVariables: function (payload, opt) {
      const chat = context.chat;
      const msg = chat[opt.message_id];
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
  vm.runInNewContext(stateScript, { window: fakeWin, globalThis: fakeWin, Date: Date, TextDecoder: TextDecoder, Uint8Array: Uint8Array });

  function buildTurnPrompt(userQuestion) {
    const chat = context.chat;
    if (userQuestion) {
      chat.push({ name: '旅人', is_user: true, mes: userQuestion });
      hostBus.emit('MESSAGE_SENT', chat.length - 1);
    }
    hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const out = chat.map(function (m) { return { role: m.is_user ? 'user' : 'assistant', content: m.mes }; });
    for (const k of Object.keys(extensionPrompts)) {
      const ep = extensionPrompts[k];
      if (ep && ep.value && ep.position >= 0) out.push({ role: 'system', content: ep.value });
    }
    hostBus.emit('CHAT_COMPLETION_PROMPT_READY', { chat: out, dryRun: false });
    hostBus.emit('GENERATION_ENDED');
    return out.map(function (m) { return m.content; }).join('\n');
  }

  return {
    api: fakeWin.__OKH_STATE__,
    chats: chats,
    hostBus: hostBus,
    helperBus: helperBus,
    extensionPrompts: extensionPrompts,
    tavernHelper: tavernHelper,
    getActiveChat: function () { return context.chat; },
    switchChat: function (id) { activeChatId = id; hostBus.emit('CHAT_CHANGED'); },
    branchCurrentChatTo: function (newChatId, upToMessageId) {
      const src = context.chat;
      const limit = Number.isInteger(upToMessageId) ? upToMessageId + 1 : src.length;
      chats[newChatId] = _clone(src.slice(0, limit));
      return chats[newChatId];
    },
    buildTurnPrompt: buildTurnPrompt
  };
}

function runA06Tests() {
  const card = decodePngCard(fs.readFileSync(DELIVERED_PNG));
  assert.match(card.data.character_version, /^(?:0\.(?:4\.0-a0[6-9]|5\.0-b0[1-9]|6\.0-c0[1-9]|7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);

  const REPLY_A_SEALED = '白光敛入冰晶片。妮丝小跑上前念出修正短咏唱，将两人在雪地并肩的画面稳稳封存进了晶片。';
  const REPLY_B_FAILED = '一阵山风猛地吹晃了树桩上的冰晶片，白光歪斜闪过，导魔回路散架，这次试拍没拍成。';

  // 1. V07 · 生成中途停止（GENERATION_STOPPED）、迟到凭据作废与立即重试闭环
  const sess = _bootIsolatedTavernSession(card);
  sess.chats.chat_origin.push({ name: '旅人', is_user: true, mes: '我往妮丝身边挪了半步。' });
  sess.api.configureProbe({ enabled: true });
  sess.hostBus.emit('MESSAGE_SENT', 1);
  sess.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  assert.equal(sess.api.getInjectionSnapshot().active, true);
  const ticketBeforeStop = sess.api.createUpdateTicket(0);
  assert.ok(ticketBeforeStop);

  // 生成中途点击停止
  sess.hostBus.emit('GENERATION_STOPPED');
  assert.equal(sess.api.getInjectionSnapshot().active, false, '中途停止后动态注入须立即卸载');
  assert.equal(Object.keys(sess.extensionPrompts).length, 0);

  // 模拟被中止批次绑定的异步回调迟到抵达：必须被 ticket 世代锁拒绝
  const abortedWrite = sess.api.applyPatch(0, { silverDelta: -500 }, { ticket: ticketBeforeStop });
  assert.equal(abortedWrite.ok, false);
  assert.equal(abortedWrite.status, 'stale_async_ticket');
  assert.equal(sess.api.getEffectiveState().silver, 1200);

  // 停止后立即重试并完成第 2 楼落盘
  sess.api.configureProbe({ enabled: false });
  sess.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
  sess.chats.chat_origin.push({
    name: card.data.name,
    is_user: false,
    mes: REPLY_A_SEALED,
    swipes: [REPLY_A_SEALED, REPLY_B_FAILED],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', 2);
  const validTicketA = sess.api.createUpdateTicket(2);
  const patchA = sess.api.applyPatch(2, { silverDelta: -60, bondDelta: { c1: 2 } }, { ticket: validTicketA, token: 'a06-f2-a' });
  assert.equal(patchA.ok, true);
  assert.equal(sess.api.getEffectiveState().silver, 1140);
  assert.equal(sess.api.getEffectiveState().crystal.status, 'sealed');
  console.log('1/7 V07 · 生成中停止、已中止批次凭据作废与立即重试单次落盘通过');

  // 2. V07 · 同楼 A -> B -> A 往返换版（成片数量恒为 1 不累加）与隔离分支追问（零污染原测试楼）
  // 当前在 A 版（sealed, 1140）
  assert.equal(sess.api.getEffectiveState().crystal.status, 'sealed');
  assert.equal(sess.api.getEffectiveState().crystal.at, 2);

  // 切至 B 版（failed, 1200）
  sess.chats.chat_origin[2].swipe_id = 1;
  sess.chats.chat_origin[2].mes = REPLY_B_FAILED;
  sess.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(sess.api.getEffectiveState().crystal.status, 'failed');
  assert.equal(sess.api.getEffectiveState().silver, 1200);
  assert.equal(sess.api.getEffectiveState().bonds.c1, 85);

  // 切回 A 版：原来的 1 张成片与 1140 银币无损仍在，成片来源与数量不增加
  sess.chats.chat_origin[2].swipe_id = 0;
  sess.chats.chat_origin[2].mes = REPLY_A_SEALED;
  sess.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(sess.api.getEffectiveState().crystal.status, 'sealed');
  assert.equal(sess.api.getEffectiveState().crystal.at, 2);
  assert.equal(sess.api.getEffectiveState().crystal.swipe, 0);
  assert.equal(sess.api.getEffectiveState().silver, 1140);
  assert.equal(sess.api.getEffectiveState().bonds.c1, 87);

  // V07 规范操作：追问使用隔离分支（branch_ask_a 与 branch_ask_b），避免在原测试楼直接续楼污染原档
  sess.branchCurrentChatTo('branch_ask_a', 2);
  sess.chats.chat_origin[2].swipe_id = 1;
  sess.chats.chat_origin[2].mes = REPLY_B_FAILED;
  sess.hostBus.emit('MESSAGE_SWIPED', 2);
  sess.branchCurrentChatTo('branch_ask_b', 2);
  // 恢复原聊天至 A 版待命
  sess.chats.chat_origin[2].swipe_id = 0;
  sess.chats.chat_origin[2].mes = REPLY_A_SEALED;
  sess.hostBus.emit('MESSAGE_SWIPED', 2);

  sess.switchChat('branch_ask_a');
  assert.equal(sess.api.getEffectiveState().silver, 1140, '派生分支须完整继承分支点已累积的旅费与留影事实');
  const askPromptA = sess.buildTurnPrompt('刚才拍到了吗？');
  assert.match(askPromptA, /已成功封存为一幅可用成片（仅此一枚/);

  sess.switchChat('branch_ask_b');
  assert.equal(sess.api.getEffectiveState().silver, 1200);
  assert.equal(sess.api.getEffectiveState().crystal.status, 'failed');
  const askPromptB = sess.buildTurnPrompt('刚才拍到了吗？');
  assert.match(askPromptB, /未能拍成定格，手头尚无已保存的可用留影成片/);

  // 核对原测试聊天 chat_origin：仍停在 3 条消息（#0..#2），未被分支追问污染半个字
  sess.switchChat('chat_origin');
  assert.equal(sess.chats.chat_origin.length, 3, '隔离分支追问不得向原测试聊天追加消息');
  console.log('2/7 V07 · 同楼 A->B->A 往返换版与双隔离分支追问（原测试楼零污染）通过');

  // 3. V07 · 异步更新未结束就切换分支或切换聊天（有凭据与无凭据外部 replaceVariables 迟到覆写双重防护）
  // 3a. 先在 A 版抓一份 MVU 进行中的旧容器快照（模拟 MVU 在 A 版异步请求尚未返回）
  const staleMvuPayloadFromA = _clone(sess.chats.chat_origin[2].variables[0]);
  staleMvuPayloadFromA.stat_data.silver = 777;
  const ticketOnA = sess.api.createUpdateTicket(2);

  // 玩家在 MVU 返回前把第 2 楼切到了 B 版（failed, 1200 银币）
  sess.chats.chat_origin[2].swipe_id = 1;
  sess.chats.chat_origin[2].mes = REPLY_B_FAILED;
  sess.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(sess.api.getEffectiveState().silver, 1200);

  // 迟到回调 1（带 ticket）：立即被拒
  const lateTicketRes = sess.api.applyPatch(2, { silver: 777 }, { ticket: ticketOnA });
  assert.equal(lateTicketRes.ok, false);
  assert.equal(sess.api.getEffectiveState().silver, 1200);

  // 迟到回调 2（无凭据外部 MVU 直接调 replaceVariables 把 A 版旧容器写进当前活动槽并触发 mag_variable_update_ended）
  sess.tavernHelper.replaceVariables(staleMvuPayloadFromA, { type: 'message', message_id: 2 });
  sess.helperBus.emit('mag_variable_update_ended', staleMvuPayloadFromA, 2);
  assert.equal(sess.api.getEffectiveState().silver, 1200, '跨分支迟到外部变量覆写必须被自动识破并还原为 B 版 1200 银币');
  assert.equal(sess.api.getEffectiveState().crystal.status, 'failed', 'B 版留影失败状态不得被 A 版迟到回调篡改为 sealed');

  // 迟到回调 2b（极端竞态：无凭据外部脚本在切到 B 版后才现读 B 版容器，保留了 B 版 _okh_meta 而仅偷改了 stat_data.silver = 666）
  const partialDriftOnB = _clone(sess.chats.chat_origin[2].variables[1]);
  partialDriftOnB.stat_data.silver = 666;
  sess.tavernHelper.replaceVariables(partialDriftOnB, { type: 'message', message_id: 2 });
  sess.helperBus.emit('mag_variable_update_ended', partialDriftOnB, 2);
  assert.equal(sess.api.getEffectiveState().silver, 1200, '换版静止期内仅篡改 stat_data 而不动 _okh_meta 的迟到事件覆写同样须被还原');

  // 迟到回调 3（玩家新建全新聊天 fresh_chat，来自 chat_origin 的迟到外部回调误写 fresh_chat 的 0 楼）
  sess.chats.fresh_chat = [{
    name: card.data.name,
    is_user: false,
    mes: card.data.first_mes,
    swipes: [card.data.first_mes],
    swipe_id: 0,
    variables: []
  }];
  sess.switchChat('fresh_chat');
  assert.equal(sess.api.getEffectiveState().silver, 1200);
  sess.tavernHelper.replaceVariables(staleMvuPayloadFromA, { type: 'message', message_id: 0 });
  sess.helperBus.emit('mag_variable_update_ended', staleMvuPayloadFromA, 0);
  assert.equal(sess.api.getEffectiveState().silver, 1200, '跨聊天迟到外部变量覆写必须被拦截还原，不污染新聊天');
  assert.equal(sess.api.getEffectiveState().crystal.status, 'pending');
  console.log('3/7 V07 · 更新未结束切分支/切聊天的有凭据与无凭据迟到回调防污染通过');

  // 4. V08 · 保存 A 版与 B 版分别冷启动（全新独立 VM 进程重启加载）并追问，另验无预存 variables 纯文本存档冷启动水合
  sess.switchChat('chat_origin');
  sess.chats.chat_origin[2].swipe_id = 0;
  sess.chats.chat_origin[2].mes = REPLY_A_SEALED;
  sess.hostBus.emit('MESSAGE_SWIPED', 2);
  const diskSaveJsonA = JSON.stringify({ saved_a: sess.chats.chat_origin });

  sess.chats.chat_origin[2].swipe_id = 1;
  sess.chats.chat_origin[2].mes = REPLY_B_FAILED;
  sess.hostBus.emit('MESSAGE_SWIPED', 2);
  const diskSaveJsonB = JSON.stringify({ saved_b: sess.chats.chat_origin });

  // 恢复原会话至 A 版供后续分支删改测试
  sess.chats.chat_origin[2].swipe_id = 0;
  sess.chats.chat_origin[2].mes = REPLY_A_SEALED;
  sess.hostBus.emit('MESSAGE_SWIPED', 2);

  // 在两个全新的隔离 VM 中冷启动加载 A 存档与 B 存档
  const coldA = _bootIsolatedTavernSession(card, JSON.parse(diskSaveJsonA), 'saved_a');
  assert.equal(coldA.api.getEffectiveState().silver, 1140, '冷启动 A 档须直接恢复 1140 银币');
  assert.equal(coldA.api.getEffectiveState().crystal.status, 'sealed', '冷启动 A 档须直接恢复已封存成片状态');
  assert.match(coldA.buildTurnPrompt('刚才拍到了吗？'), /已成功封存为一幅可用成片/);
  coldA.api.stop();

  const coldB = _bootIsolatedTavernSession(card, JSON.parse(diskSaveJsonB), 'saved_b');
  assert.equal(coldB.api.getEffectiveState().silver, 1200, '冷启动 B 档须直接恢复 1200 银币');
  assert.equal(coldB.api.getEffectiveState().crystal.status, 'failed', '冷启动 B 档须直接恢复未拍成状态');
  assert.match(coldB.buildTurnPrompt('刚才拍到了吗？'), /未能拍成定格，手头尚无已保存的可用留影成片/);
  coldB.api.stop();

  // 纯文本无 variables 历史聊天导入冷启动：自动从保存的正文水合留影状态
  const rawImportedChats = {
    imported_plain: [
      { name: card.data.name, is_user: false, mes: card.data.first_mes, swipes: [card.data.first_mes], swipe_id: 0 },
      { name: '旅人', is_user: true, mes: '我靠过去。' },
      { name: card.data.name, is_user: false, mes: REPLY_A_SEALED, swipes: [REPLY_A_SEALED], swipe_id: 0 }
    ]
  };
  const coldImported = _bootIsolatedTavernSession(card, rawImportedChats, 'imported_plain');
  assert.equal(coldImported.api.getEffectiveState().crystal.status, 'sealed', '无预存 variables 的导入聊天冷启动应自动按正文水合留影状态');
  coldImported.api.stop();
  console.log('4/7 V08 · A/B 双版独立冷启动追问与纯文本导入冷启动水合通过');

  // 5. V08 · 分支后改写或删除来源楼：失效来源立即撤回，另一分支与原聊天零污染
  // 先在 chat_origin 第 2 楼解锁 02.07 并推进到第 4 楼（花费 40 银币住店 -> 1100）
  sess.api.applyRouteTransition(2, { unlockGates: ['g0207_doc'] });
  sess.chats.chat_origin.push({ name: '旅人', is_user: true, mes: '我们先回石木旅店歇脚吧。' });
  sess.chats.chat_origin.push({
    name: card.data.name,
    is_user: false,
    mes: '两人在石木旅店办好入住，把行囊放进客房。',
    swipes: ['两人在石木旅店办好入住，把行囊放进客房。'],
    swipe_id: 0,
    variables: []
  });
  sess.hostBus.emit('MESSAGE_RECEIVED', 4);
  sess.api.applyPatch(4, { silverDelta: -40 }, { token: 'inn-stay-40' });
  assert.equal(sess.api.getEffectiveState().silver, 1100);

  // 创建两个派生分支：branch_edit 与 branch_delete
  sess.branchCurrentChatTo('branch_edit');
  sess.branchCurrentChatTo('branch_delete');

  // 在 branch_edit 中改写来源楼 #2（改为“妮丝还在调整角度，尚未松手触发”）
  sess.switchChat('branch_edit');
  assert.equal(sess.api.getEffectiveState().silver, 1100);
  sess.chats.branch_edit[2].mes = '妮丝蹲在树桩旁继续比画冰晶片的角度，尚未松手触发。';
  sess.chats.branch_edit[2].swipes[0] = sess.chats.branch_edit[2].mes;
  sess.hostBus.emit('MESSAGE_EDITED', 2);
  // #2 被编辑后，依赖旧 #2 的 #2 与 #4 旧快照双双失效：成片与 02.07 门禁均撤回，后续追问不再引用失效成片或 02.07
  assert.equal(sess.api.getEffectiveState().crystal.status, 'pending', '改写来源楼后，原分支的成片记录必须失效撤回');
  assert.equal(sess.api.getEffectiveState().silver, 1200);
  assert.deepEqual(_clone(sess.api.getFloorState(2, true)._route.gates), []);
  const editedAskPrompt = sess.buildTurnPrompt('刚才拍到了吗？回信后半页写了什么？');
  assert.match(editedAskPrompt, /尚未完成触发与封存/);
  assert.doesNotMatch(editedAskPrompt, /缺少能证明术式可以反复成功的复现记录/, '来源楼改写后失效的 02.07 受限内容不得再参与后续请求');

  // 在 branch_delete 中删除来源楼 #2..#4
  sess.switchChat('branch_delete');
  sess.chats.branch_delete.splice(1);
  sess.hostBus.emit('MESSAGE_DELETED', 2);
  assert.equal(sess.api.getEffectiveState().silver, 1200);
  assert.equal(sess.api.getEffectiveState().crystal.status, 'pending');

  // 检查原聊天 chat_origin：仍完好保持 1100 银币、sealed 与 g0207_doc，分毫未受两个分支删改影响
  sess.switchChat('chat_origin');
  assert.equal(sess.api.getEffectiveState().silver, 1100);
  assert.equal(sess.api.getEffectiveState().crystal.status, 'sealed');
  assert.deepEqual(_clone(sess.api.getFloorState(4, true)._route.gates), ['g0207_doc']);
  console.log('5/7 V08 · 分支后改写/删除来源楼失效撤回及多分支与原聊天互不污染通过');

  // 6. V08 / D36 · MVU 旧楼变量清理（删除中间楼 variables）后的链式指纹（chainDigest）存续与上游改字级联重建
  sess.branchCurrentChatTo('chat_mvu_cleanup');
  sess.switchChat('chat_mvu_cleanup');
  for (let extra = 0; extra < 3; extra++) {
    sess.chats.chat_mvu_cleanup.push({ name: '旅人', is_user: true, mes: '喝口热茶。' });
    const fId = sess.chats.chat_mvu_cleanup.length;
    sess.chats.chat_mvu_cleanup.push({
      name: card.data.name,
      is_user: false,
      mes: '炉火温暖，窗外风雪渐缓（段 ' + extra + '）。',
      swipes: ['炉火温暖，窗外风雪渐缓（段 ' + extra + '）。'],
      swipe_id: 0,
      variables: []
    });
    sess.hostBus.emit('MESSAGE_RECEIVED', fId);
  }
  const tailId = sess.chats.chat_mvu_cleanup.length - 1;
  sess.api.applyPatch(tailId, { silverDelta: -15 }, { token: 'tea-15' });
  assert.equal(sess.api.getEffectiveState().silver, 1085);

  // 模拟 MVU cleanup_variables：全量清空中间第 2、4、6、8 楼的 variables，仅保留 0 楼与最末楼 tailId
  for (const mid of [2, 4, 6, 8]) {
    delete sess.chats.chat_mvu_cleanup[mid].variables;
  }
  // 冷启动重载清理后的存档：凭 tailId 的 chainDigest 全链路哈希吻合，1085 银币与第 2 楼成片仍完整有效！
  const coldCleaned = _bootIsolatedTavernSession(card, { cleaned: sess.chats.chat_mvu_cleanup }, 'cleaned');
  assert.equal(coldCleaned.api.getEffectiveState().silver, 1085, 'MVU 清理中间旧楼 variables 后冷启动仍须保持最新有效状态');
  assert.equal(coldCleaned.api.getEffectiveState().crystal.status, 'sealed');
  assert.equal(coldCleaned.api.getEffectiveState().crystal.at, 2);

  // 此时若玩家直接编辑已被清理掉 variables 的上游第 4 楼正文：chainDigest 立即失配，自动从 0 楼依正文重建（保留第 2 楼正文成片、撤回失效花销）
  coldCleaned.chats.cleaned[4].mes = '两人在驿镇街口驻足看雪，还没进店办理入住。';
  coldCleaned.chats.cleaned[4].swipes[0] = coldCleaned.chats.cleaned[4].mes;
  assert.equal(coldCleaned.api.getFloorState(tailId, false), null, '即使中间楼 variables 已被清理，编辑中间楼仍须通过 chainDigest 立即使尾楼旧快照失效');
  coldCleaned.hostBus.emit('MESSAGE_EDITED', 4);
  coldCleaned.hostBus.emit('MESSAGE_EDITED', tailId);
  assert.equal(coldCleaned.api.getEffectiveState().crystal.status, 'sealed', '重建清理区时第 2 楼正文中的成片事实须自动重提取保留');
  assert.equal(coldCleaned.api.getEffectiveState().silver, 1200);
  coldCleaned.api.stop();
  console.log('6/7 V08/D36 · MVU 旧楼变量清理后冷启动保持与清理区上游编辑级联重建通过');

  // 7. V08 · 重新生成（regenerate）只处理有效变化，不重复扣除既有父楼花销、不残留被替换旧版花销
  sess.switchChat('chat_origin');
  // 当前 chat_origin: #2 为 1140（-60），#4 为 1100（-40）。对 #4 发起 regenerate：
  sess.hostBus.emit('GENERATION_STARTED', 'regenerate', {}, false);
  sess.chats.chat_origin[4].mes = '两人在旅店大堂只点了一壶热果茶（花费 10 银）。';
  sess.chats.chat_origin[4].swipes[0] = sess.chats.chat_origin[4].mes;
  sess.hostBus.emit('MESSAGE_RECEIVED', 4);
  sess.api.applyPatch(4, { silverDelta: -10 }, { token: 'regen-tea-10' });
  assert.equal(sess.api.getEffectiveState().silver, 1130, '重生成 #4 应从父楼 #2(1140) 单次扣除新变化(-10)=1130，不重复扣 #2(-60) 亦不残留旧 #4(-40)');

  sess.api.stop();
  console.log('7/7 V08 · 重新生成（regenerate）仅单次结算有效变化核验通过');
}

if (require.main === module) {
  runA06Tests();
}

module.exports = { runA06Tests: runA06Tests };
