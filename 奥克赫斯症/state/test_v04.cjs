/**
 * @module      test_v04
 * @updated     2026-12-25 12:25
 * @status      active
 * @reason      验证 v0.4 双界与主线闭环（M01 两次关键切换与本局回归、M02 怀表回响/安全夜晚凝神限次与换界取消换版冷启动恢复、M03 双线独立观察与追查线索、M04 六幕交接三要件/四步渐淡/断联双侧暂停续玩）
 * @deps        build_ui_card, png_card_codec
 * @provides    { runV04Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { decodePngCard } = require('../tools/asset_pipeline/png_card_codec.cjs');

const ROOT = path.resolve(__dirname, '..');
const CARD_PNG = path.join(ROOT, 'card', 'dist', '霜叶谷的初雪_融合界面测试卡.png');

function _clone(val) {
  return JSON.parse(JSON.stringify(val));
}

function _bootSession(card, chatId, savedChat) {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const extensionPrompts = {};
  const chats = {};
  const id = chatId || 'v04_main';
  chats[id] = savedChat ? _clone(savedChat) : [{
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
    chats: chats,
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

function _promptBundleText(extPrompts) {
  return Object.values(extPrompts).map(function (v) { return v && v.value ? v.value : ''; }).join('\n');
}

function runV04Tests() {
  const card = decodePngCard(fs.readFileSync(CARD_PNG));
  assert.match(card.data.character_version, /^(?:0\.(?:7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.\d+)$/);

  // ── 组 1（M01）：第二幕两步切换（收尾保原界 -> 入场切 r2 独立存档 + 锁定 switchCutSeq + D91 防提前贯通） ──
  {
    const s = _bootSession(card, 'v04_m01_act2_act4');
    // 第一幕走自定义路线：开海边面包店、攒下 1540 银币、许下看海旧约、好感升至 91
    const f2 = s.pushTurn('咱们干脆在暖海港边开一家小面包店吧。', '炉火暖融融地烧起来，两人把烤盘擦得锃亮。');
    s.sm.applyPatch(f2, {
      silver: 1540,
      locationText: '暖海港·炉边面包铺',
      dateText: '暖春十日',
      weather: '海风微晴',
      bondDelta: { c1: 6 },
      todos: ['明早六点开炉烤苹果派', '等开春休店一起去东岸看海']
    });
    s.sm.recordMemory(f2, { id: 'mem_sea_r1', topic: 'sea_promise', text: '答应等开春休店一起去东岸看海', actors: ['c1'] });

    // 收尾当楼：closing=true 保持 r1 原现场，不提前泄密现代条目
    const f4 = s.pushTurn('把明天要用的烤盘摆齐吧。', '她把围裙挂上木钩，烤箱计时器叮地响了一声。');
    const closeRes = s.sm.runStoryAction(f4, 'enter_act2', { closing: true, bridgeNote: '承接烤箱计时声的余韵' });
    assert.equal(closeRes.ok, true);
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const closingText = _promptBundleText(s.extensionPrompts);
    assert.doesNotMatch(closingText, /圣白桦|第七特护病房/, '收尾当楼必须维持原现场，零提前挂载第二幕条目');
    s.hostBus.emit('GENERATION_ENDED');

    // 下一楼正式入场第二幕（r2）
    const f6 = s.pushTurn('睁开眼。', '白大褂袖口沾着一点墨水，桌边放着写满问题的旧本子。');
    const act2Res = s.sm.runStoryAction(f6, 'enter_act2', {
      closing: false,
      bridgeNote: '借床边计时提示声自然接住上一刻牵挂',
      r2Seed: { locationText: '圣白桦特护区·七号房间', dateText: '十一月十二日', todos: ['陪妮丝参加明早治疗讨论'] }
    });
    assert.equal(act2Res.ok, true);
    assert.equal(s.sm.getEffectiveState().locationText, '圣白桦特护区·七号房间');
    assert.equal(s.sm.getEffectiveState().bonds.c1, 85, '进入另一侧须采用当地独立关系，不直接继承 r1 的 91');
    assert.equal(s.sm.getFloorState(f6, true)._act, 2);
    assert.equal(s.sm.getFloorState(f6, true)._realm, 'r2');
    assert.equal(s.sm.getFloorState(f6, true)._route.phase, 'a2_init');

    // 验证第二幕首轮挂载 07.01-A、不含 r1 银币字段、且可回忆切前看海旧约
    s.context.chat.push({ name: '旅人', is_user: true, mes: '我坐到你这边，顺便想起之前答应看海的事。' });
    s.hostBus.emit('MESSAGE_SENT', s.context.chat.length - 1);
    s.hostBus.emit('GENERATION_STARTED', 'normal', {}, false);
    const act2Prompt = _promptBundleText(s.extensionPrompts);
    assert.match(act2Prompt, /初到病房|圣白桦临床医学中心/);
    assert.match(act2Prompt, /东岸看海/, '第二幕应能想起切换前亲历的 r1 旧约（D44）');
    assert.doesNotMatch(act2Prompt, /共同旅费/, '进入 r2 后现场台账不得混入北境金银币');
    s.hostBus.emit('GENERATION_ENDED');

    // 强行偷记一条切后 r1 新事：第二、三幕绝不向哥哥召回（D45）
    const f8 = s.pushTurn('咱们慢慢核对问题本子。', '她一页页翻着算式草稿。');
    s.sm.runStoryAction(f8, 'settle_act2_intro', { toAct3: true });
    s.sm.recordMemory(f8, { id: 'mem_r1_after_cut', realm: 'r1', text: '切后才发生的雪谷新委托', actors: ['c1'] });
    assert.equal(s.sm.recallMemories({ viewer: 'user', realm: 'r2', queryText: '雪谷新委托' }).length, 0, 'D45：第二三幕不得获知切换后的 r1 新事');

    // D91：第三幕即便提前记线索，r1 仍无承担资格且两侧未贯通
    s.sm.runStoryAction(f8, 'record_clue', { side: 'r2', level: 'verified', note: '旧病历中的相似照护记录', revealsCore: true });
    const snapAct3 = s.sm.getStorySnapshot(f8);
    assert.equal(snapAct3.linked, false, 'D91：第三幕不得提前贯通记忆');
    assert.equal(snapAct3.duty.r1.qualUser, false, 'D91：第三幕不得提前赋予 r1 资格');
    // 在 r2 记一条真实经历（待第四幕带回）
    s.sm.recordMemory(f8, { id: 'mem_r2_formula', realm: 'r2', text: '妮丝在草稿本上圈出了周期计时的关键一步', actors: ['c1'] });

    // ── 组 2（M01）：第四幕首次异常亲自唤醒（D47）-> 还原第一幕海边面包店本局真实经历 -> 醒后如常再衰退 ──
    const f10 = s.pushTurn('叫醒她。', '旁人递来消息说她醒了。');
    const badWake = s.sm.runStoryAction(f10, 'enter_act4', { wokeByUser: false });
    assert.equal(badWake.ok, false);
    assert.equal(badWake.errors[0].code, 'ERR_ACT4_REQUIRE_USER_WAKE', 'D47：不得由旁人代劳第四幕亲自唤醒');

    const okWake = s.sm.runStoryAction(f10, 'enter_act4', { wokeByUser: true, bridgeNote: '握住她攥着怀表的手，终于叫醒了她' });
    assert.equal(okWake.ok, true);
    assert.equal(okWake.meta.syncedRecords.some(r => r.id === 'mem_r2_formula'), true, '第四幕首次回响应同步 r2 亲历记录');
    const effAct4 = s.sm.getEffectiveState();
    assert.equal(effAct4.locationText, '暖海港·炉边面包铺', '第四幕回归须无损还原第一幕本局真实地点');
    assert.equal(effAct4.silver, 1540, '第四幕回归须还原第一幕本局真实旅费');
    assert.equal(effAct4.bonds.c1, 91, '第四幕回归须还原第一幕本局真实好感');
    assert.equal(s.sm.getFloorState(f10, true)._route.phase, 'a4_calm');
    assert.equal(s.sm.getStorySnapshot(f10).duty.r1.qualUser, true);

    // 刚唤醒当楼禁止抢跑衰退；经平稳过渡后才切至 a4_wane（07.03-B）
    const earlyWane = s.sm.runStoryAction(f10, 'enter_act4_decline', { afterCalmPeriod: false });
    assert.equal(earlyWane.ok, false);
    assert.equal(earlyWane.errors[0].code, 'ERR_ACT4_CALM_REQUIRED');

    const f12 = s.pushTurn('度过几天安稳日子后，今天点灯试一下。', '光球闪了一下忽然灭了。');
    const okWane = s.sm.runStoryAction(f12, 'enter_act4_decline', { afterCalmPeriod: true });
    assert.equal(okWane.ok, true);
    assert.equal(s.sm.getFloorState(f12, true)._route.phase, 'a4_wane');
    s.sm.stop();
  }
  console.log('1/6 M01 第二幕两步切换、D44/D45/D91 记忆门禁、第四幕亲自唤醒与本局经历回归通过');

  // ── 组 2（M02）：第四幕仅听回响禁换界 -> 第五幕揭示解锁安全夜晚怀表限次凝神（D48/D51/D52/D56/D57） ──
  {
    const s = _bootSession(card, 'v04_m02_watch_shift');
    const f2 = s.pushTurn('进入第二幕。', '桌边摆着病历与本子。');
    s.sm.runStoryAction(f2, 'enter_act2', { closing: false });
    const f4 = s.pushTurn('第四幕唤醒她。', '她眨了眨眼，照常笑了起来。');
    s.sm.runStoryAction(f4, 'enter_act4', { wokeByUser: true });

    // 第四幕：怀表可以主动听回响（D52），但硬拦截主动换界（D48）
    s.sm.recordMemory(f4, { id: 'mem_r2_check', realm: 'r2', text: '复查指标比上月平稳些许', actors: ['c1'] });
    const echoRes = s.sm.runStoryAction(f4, 'listen_echo', {});
    assert.equal(echoRes.ok, true);
    assert.equal(echoRes.meta.syncedCount, 1);
    const lockShift4 = s.sm.runStoryAction(f4, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'n1' });
    assert.equal(lockShift4.ok, false);
    assert.equal(lockShift4.errors[0].code, 'ERR_SHIFT_LOCKED');

    // 第五幕开场揭示期（a5_open）仍未开自由换界，揭示完成（a5_link）才解锁
    const f6 = s.pushTurn('探出身上十余年的旧魔力。', '听着怀表走针数拍。');
    s.sm.runStoryAction(f6, 'act5_reveal', { unlockShift: false });
    assert.equal(s.sm.runStoryAction(f6, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'n1' }).errors[0].code, 'ERR_SHIFT_LOCKED');

    s.sm.runStoryAction(f6, 'act5_reveal', { unlockShift: true });
    // 四道门禁校验：险情、非夜晚/非主动、同夜二次
    assert.equal(s.sm.runStoryAction(f6, 'shift_watch', { isNight: true, deliberate: true, inDanger: true, nightKey: 'n1' }).errors[0].code, 'ERR_SHIFT_UNSAFE');
    assert.equal(s.sm.runStoryAction(f6, 'shift_watch', { isNight: false, deliberate: true, nightKey: 'n1' }).errors[0].code, 'ERR_SHIFT_NOT_DELIBERATE_NIGHT');
    assert.equal(s.sm.runStoryAction(f6, 'shift_watch', { isNight: true, deliberate: false, nightKey: 'n1' }).errors[0].code, 'ERR_SHIFT_NOT_DELIBERATE_NIGHT');

    // 安全夜晚主动凝神成功 -> r1 切 r2，targetBusyNight: true 保留当晚现场（D57），自动双向同步（D56）
    const f8 = s.pushTurn('夜里安顿好，握着怀表凝神。', '滴答声在耳畔放缓。');
    s.sm.recordMemory(f8, { id: 'mem_r1_clue_night', realm: 'r1', text: '古兰提到当年魔物袭村时的一段旧事', actors: ['c4'] });
    const shift1 = s.sm.runStoryAction(f8, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'night_01', targetBusyNight: true });
    assert.equal(shift1.ok, true);
    assert.equal(shift1.meta.toSide, 'r2');
    assert.equal(shift1.meta.arrivalMode, 'keep_night', '夜班或晚间约定须保留当晚现场（D57）');
    assert.ok(shift1.meta.syncedBothCount >= 1, '成功换界须自动双向同步未接收记忆（D56）');

    // 同一夜（即便跨过午夜）再试图凝神 -> ERR_SHIFT_NIGHT_LIMIT（D51）
    const shiftSameNight = s.sm.runStoryAction(f8, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'night_01' });
    assert.equal(shiftSameNight.ok, false);
    assert.equal(shiftSameNight.errors[0].code, 'ERR_SHIFT_NIGHT_LIMIT');

    // 次夜（night_02）恢复可用 -> 切回 r1，targetBusyNight: false 接到次晨醒来
    const f10 = s.pushTurn('次夜再次凝神。', '晨光透进木窗。');
    const shift2 = s.sm.runStoryAction(f10, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'night_02', targetBusyNight: false });
    assert.equal(shift2.ok, true);
    assert.equal(shift2.meta.toSide, 'r1');
    assert.equal(shift2.meta.arrivalMode, 'next_morning');
    s.sm.stop();
  }
  console.log('2/6 M02 第四幕听回响禁换界、第五幕安全夜晚凝神四道门禁与 D51/D56/D57 规则通过');

  // ── 组 3（M02 恢复）：换界时取消、换版（Swipe）、改写、冷启动重载与跨聊天续玩完整保留正确世界与双侧存档 ──
  {
    const s = _bootSession(card, 'v04_m02_recover');
    const f2 = s.pushTurn('入第二幕。', '医院的灯光很柔和。');
    s.sm.runStoryAction(f2, 'enter_act2', { closing: false, r2Seed: { locationText: '圣白桦·夜班值班室' } });
    const f4 = s.pushTurn('回第四幕并到第五幕。', '怀表走针清晰。');
    s.sm.runStoryAction(f4, 'enter_act4', { wokeByUser: true });
    s.sm.runStoryAction(f4, 'act5_reveal', { unlockShift: true });

    // 第 6 楼 A 版：用怀表换到 r2（占掉 night_A 额度）
    const f6 = s.pushTurn('夜深，握着怀表凝神。', '睁眼已回到值班室。');
    const ticketBeforeStop = s.sm.createUpdateTicket(f6);
    s.hostBus.emit('GENERATION_STOPPED');
    const staleTry = s.sm.runStoryAction(f6, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'night_A' }, { ticket: ticketBeforeStop });
    assert.equal(staleTry.ok, false);
    assert.equal(staleTry.status, 'stale_async_ticket', '换界中途停止后，旧异步凭据不得迟到落盘');

    const okShiftA = s.sm.runStoryAction(f6, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'night_A' });
    assert.equal(okShiftA.ok, true);
    assert.equal(s.sm.getFloorState(f6, true)._realm, 'r2');

    // 换版到 B 版（合上怀表留在 r1）：自动退回 r1 且 night_A 额度释放恢复可用
    const msg6 = s.context.chat[f6];
    msg6.swipes.push('我把怀表合上放回桌边，继续陪妮丝烤火。');
    msg6.swipe_id = 1;
    msg6.mes = msg6.swipes[1];
    s.hostBus.emit('MESSAGE_SWIPED', f6);
    assert.equal(s.sm.getFloorState(f6, true)._realm, 'r1', '换回未换界版本后须立即回到 r1');
    assert.equal(s.sm.getStorySnapshot(f6).lastShiftNightKey, '', '换回未换界版本后本夜凝神额度应恢复');

    // 切回 A 版并冷启动重载（全新 VM 会话）
    msg6.swipe_id = 0;
    msg6.mes = msg6.swipes[0];
    s.hostBus.emit('MESSAGE_SWIPED', f6);
    assert.equal(s.sm.getFloorState(f6, true)._realm, 'r2', '切回换界 A 版须无损恢复至 r2');

    const persistedChat = _clone(s.context.chat);
    s.sm.stop();

    const cold = _bootSession(card, 'v04_m02_recover', persistedChat);
    assert.equal(cold.sm.getFloorState(f6, true)._realm, 'r2', '冷启动重载须停在正确世界 r2');
    assert.equal(cold.sm.getEffectiveState().locationText, '圣白桦·夜班值班室');
    assert.equal(cold.sm.getStorySnapshot(f6).lastShiftNightKey, 'night_A');

    // 跨聊天续玩导出并导入全新空白聊天：保留 _story 双侧存档与已解锁换界权限
    const exp = cold.sm.exportResumePackage();
    assert.equal(exp.ok, true);
    cold.sm.stop();

    const fresh = _bootSession(card, 'v04_m02_resumed_chat');
    const imp = fresh.sm.importResumePackage(exp.bundle);
    assert.equal(imp.ok, true);
    assert.equal(fresh.sm.getFloorState(0, true)._realm, 'r2');
    assert.equal(fresh.sm.getStorySnapshot(0).watchShiftUnlocked, true);
    assert.ok(fresh.sm.getStorySnapshot(0).sides.r1, '跨聊天续玩须完整保留对侧 r1 的本地现场存档');
    fresh.sm.stop();
  }
  console.log('3/6 M02 换界取消、Swipe 往返、冷启动重载与跨聊天续玩恢复通过');

  // ── 组 4（M03）：双线独立观察日志（治疗不反噬魔力、D53 预警边界）与单侧独立线索查证 ──
  {
    const s = _bootSession(card, 'v04_m03_health_clues');
    const f2 = s.pushTurn('走主线。', '先记录阶段。');
    s.sm.runStoryAction(f2, 'enter_act2', { closing: false });
    const f4 = s.pushTurn('第四幕回归与第五幕揭示。', '开始各自核对资料。');
    s.sm.runStoryAction(f4, 'enter_act4', { wokeByUser: true });
    s.sm.runStoryAction(f4, 'act5_reveal', { unlockShift: true });

    const r1Before = _clone(s.sm.getEffectiveState());
    // 在 r2 登记临床治疗与指标好转 -> 严禁篡改或扣减 r1 任何数值
    const obs1 = s.sm.runStoryAction(f4, 'record_observation', { side: 'r2', kind: 'recovery', dateText: '十二月一日', note: '新阶段临床用药后头痛减轻，演算持续时间延长' });
    assert.equal(obs1.ok, true);
    assert.deepEqual(_clone(s.sm.getEffectiveState()), r1Before, 'r2 临床治疗不得暗中扣减或反噬 r1 状态');

    // D53：没有前期预警与实际干预窗口记录，硬拦凭空病逝
    const badFatal = s.sm.runStoryAction(f4, 'record_observation', { side: 'r2', kind: 'fatal', note: '结局旁白忽然恶化离世' });
    assert.equal(badFatal.ok, false);
    assert.equal(badFatal.errors[0].code, 'ERR_UNWARRANTED_FATAL');
    // 确有预警与干预窗口记录后才放行
    s.sm.runStoryAction(f4, 'record_observation', { side: 'r2', kind: 'episode', warning: true, note: '复发预警：影像异常扩大，已排会诊介入窗口' });
    assert.equal(s.sm.runStoryAction(f4, 'record_observation', { side: 'r2', kind: 'fatal', note: '经完整干预后仍未能挽回' }).ok, true);

    // 单侧独立查证（不靠跨界传话）：r1 核实线索即解锁 g_a5_core 与通用交接原理，且 r2 妮丝知情仍独立隔离
    const clueRes = s.sm.runStoryAction(f4, 'record_clue', {
      side: 'r1', level: 'verified', topic: 'old_archives',
      note: '学会古籍与亲历者口述相互印证，查明长夜承担与交接三要件',
      revealsCore: true, revealsMethod: true, informC1: true
    });
    assert.equal(clueRes.ok, true);
    assert.equal(clueRes.meta.methodKnown, true);
    assert.ok(s.sm.getFloorState(f4, true)._route.gates.includes('g_a5_core'));
    assert.equal(s.sm.getStorySnapshot(f4).c1Aware.r1, true);
    assert.equal(s.sm.getStorySnapshot(f4).c1Aware.r2, false, '一边知情不得自动等同另一边妮丝知情');
    s.sm.stop();
  }
  console.log('4/6 M03 双线独立观察记录、D53 预警边界与单侧独立查证通过');

  // ── 组 5（M04）：第六幕交接三要件（反例全拦 + 双方同意成功 + D60 体感对调 + D61 轮替换回） ──
  {
    const s = _bootSession(card, 'v04_m04_handover');
    const f2 = s.pushTurn('推进至第五幕。', '两人把事情摊开来说清。');
    s.sm.runStoryAction(f2, 'enter_act2', { closing: false });
    s.sm.runStoryAction(f2, 'enter_act4', { wokeByUser: true });
    s.sm.runStoryAction(f2, 'act5_reveal', { unlockShift: true });

    // 四类非法交接全拦截：无接手空档、趁睡偷换、单方牺牲未获同意、接手方无余力
    assert.equal(s.sm.runStoryAction(f2, 'attempt_handover', { side: 'r1', toHolder: 'none', userWilling: true, partnerConsented: true }).errors[0].code, 'ERR_HANDOVER_GAP');
    assert.equal(s.sm.runStoryAction(f2, 'attempt_handover', { side: 'r1', toHolder: 'user', userWilling: true, partnerConsented: true, partnerAwake: false }).errors[0].code, 'ERR_HANDOVER_PRECONDITION');
    assert.equal(s.sm.runStoryAction(f2, 'attempt_handover', { side: 'r1', toHolder: 'user', userWilling: true, partnerConsented: false }).errors[0].code, 'ERR_HANDOVER_PRECONDITION');
    assert.equal(s.sm.runStoryAction(f2, 'attempt_handover', { side: 'r1', toHolder: 'user', userWilling: true, partnerConsented: true, takerAble: false }).errors[0].code, 'ERR_HANDOVER_ABILITY');

    // 双方清醒真实同意（纯亲情、无恋人关系也可成功交接）
    const h1 = s.sm.runStoryAction(f2, 'attempt_handover', { side: 'r1', toHolder: 'user', userWilling: true, partnerConsented: true, partnerAwake: true });
    assert.equal(h1.ok, true);
    assert.equal(h1.meta.holder, 'user');
    assert.equal(h1.meta.nightSwapped, true, 'D60：交接后一夜长短体感对调');
    assert.equal(s.sm.getFloorState(f2, true)._act, 6);

    // D61：永久保留资格，支持双方同意下的换回与再次轮替
    const hBack = s.sm.runStoryAction(f2, 'attempt_handover', { side: 'r1', toHolder: 'c1', userWilling: true, partnerConsented: true, takerAble: true });
    assert.equal(hBack.ok, true);
    assert.equal(hBack.meta.holder, 'c1');
    assert.equal(hBack.meta.nightSwapped, false);
    const hAgain = s.sm.runStoryAction(f2, 'attempt_handover', { side: 'r1', toHolder: 'user', userWilling: true, partnerConsented: true, takerAble: true });
    assert.equal(hAgain.ok, true);
    assert.equal(hAgain.meta.handoverCount, 3);
    s.sm.stop();
  }
  console.log('5/6 M04 第六幕交接三要件反例拦截、D60 体感对调与 D61 自愿轮替通过');

  // ── 组 6（M04 完整六幕代表路径）：两边安顿 -> 四步渐淡 -> 末次完整同步断联 -> 断联后双侧暂停独立续玩（D62-D65） ──
  {
    const s = _bootSession(card, 'v04_m04_epilogue_path');
    const f2 = s.pushTurn('一幕暖海开店。', '海边小店日子平稳。');
    s.sm.applyPatch(f2, { locationText: '暖海港·炉边面包铺', dateText: '霜月三十日' });
    s.sm.runStoryAction(f2, 'enter_act2', { closing: false, r2Seed: { locationText: '老城区·阳台书桌', dateText: '十二月十日' } });
    s.sm.runStoryAction(f2, 'enter_act4', { wokeByUser: true });
    s.sm.runStoryAction(f2, 'act5_reveal', { unlockShift: true });
    s.sm.runStoryAction(f2, 'attempt_handover', { side: 'r1', toHolder: 'user', userWilling: true, partnerConsented: true });
    s.sm.runStoryAction(f2, 'attempt_handover', { side: 'r2', toHolder: 'user', userWilling: true, partnerConsented: true });

    // 仅 r1 安顿时：严禁启动渐淡（D62），夜间换界照常可用
    s.sm.runStoryAction(f2, 'mark_settled', { side: 'r1', note: '海边店铺重开，两人商定轮替休养' });
    assert.equal(s.sm.runStoryAction(f2, 'advance_fade', {}).errors[0].code, 'ERR_FADE_ONE_SIDED', 'D62：仅一边安顿时不得启动渐淡');

    // r2 也安顿后：settled === 2，四步渐淡推进至第 3 步（末次预感窗口）
    s.sm.runStoryAction(f2, 'mark_settled', { side: 'r2', note: '妮丝收到复学课表，恢复节奏稳定' });
    assert.equal(s.sm.getFloorState(f2, true)._route.settled, 2);
    assert.equal(s.sm.runStoryAction(f2, 'advance_fade', { stage: 1 }).meta.fadeStage, 1);
    assert.equal(s.sm.runStoryAction(f2, 'advance_fade', { stage: 2 }).meta.fadeStage, 2);
    assert.equal(s.sm.runStoryAction(f2, 'advance_fade', { stage: 3 }).meta.fadeStage, 3);

    // D65：处于末次预感窗口（fadeStage=3）的最后一次安全夜晚跨侧完整同步，随后自然停驻断联（fadeStage=4）
    const f4 = s.pushTurn('趁着最后一次微弱共鸣道个别吧。', '熟悉的声音在耳边清晰了最后一回，随后只剩准点的走针声。');
    s.sm.recordMemory(f4, { id: 'mem_last_bye', realm: 'r1', text: '临别前留给老城区那边的一句保重', actors: ['c1'] });
    const lastShift = s.sm.runStoryAction(f4, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'night_final' });
    assert.equal(lastShift.ok, true);
    assert.equal(lastShift.meta.toSide, 'r2');
    assert.equal(lastShift.meta.finalLinkCompleted, true, 'D65：末次跨侧应完整同步并自然落定为停驻断联');
    assert.equal(s.sm.getFloorState(f4, true)._route.unlinked, true);
    assert.equal(s.sm.getStorySnapshot(f4).fadeStage, 4);

    // 断联后：怀表不再允许凝神换界或听回响，且新增记忆不再跨侧同步（D63）
    assert.equal(s.sm.runStoryAction(f4, 'shift_watch', { isNight: true, deliberate: true, nightKey: 'night_after' }).errors[0].code, 'ERR_SHIFT_UNLINKED');
    assert.equal(s.sm.runStoryAction(f4, 'listen_echo', {}).errors[0].code, 'ERR_ECHO_UNLINKED');

    // 在 r2 推进几天（十二月十八日）后再切回 r1 独立续玩 -> r1 仍精确停留在离开时的霜月三十日，不追赶对侧日期（D64）
    const f6 = s.pushTurn('陪她去学校领新课表。', '十二月十八日的阳光洒满教学楼走廊。');
    s.sm.applyPatch(f6, { dateText: '十二月十八日', locationText: '临海大学·数理学院走廊' });
    s.sm.recordMemory(f6, { id: 'mem_r2_post_unlink', realm: 'r2', text: '断联后在校园新借了一本拓扑习题集', actors: ['c1'] });

    const swToR1 = s.sm.runStoryAction(f6, 'switch_epilogue_side', { targetSide: 'r1' });
    assert.equal(swToR1.ok, true);
    assert.equal(s.sm.getEffectiveState().locationText, '暖海港·炉边面包铺', 'D64：切回 r1 须原样续接离开当刻的现场');
    assert.equal(s.sm.getEffectiveState().dateText, '霜月三十日', 'D64：未游玩一侧暂停于离开当刻，不追赶对侧日期');
    assert.equal(s.sm.recallMemories({ viewer: 'user', realm: 'r1', queryText: '拓扑习题集' }).length, 0, 'D63：断联后对侧新记忆绝不跨侧同步');

    // 再切回 r2：精确回到暂停的十二月十八日与数理学院走廊，永不锁死任何一边
    const swBackR2 = s.sm.runStoryAction(f6, 'switch_epilogue_side', { targetSide: 'r2' });
    assert.equal(swBackR2.ok, true);
    assert.equal(s.sm.getEffectiveState().dateText, '十二月十八日');
    assert.equal(s.sm.getEffectiveState().locationText, '临海大学·数理学院走廊');
    s.sm.stop();
  }
  console.log('6/6 M04 六幕代表路径、D62 单边禁渐淡、D65 末次同步与 D63/D64 断联独立暂停续玩通过');
}

if (require.main === module) {
  runV04Tests();
}

module.exports = { runV04Tests: runV04Tests };
