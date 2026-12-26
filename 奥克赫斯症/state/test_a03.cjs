/**
 * @module      test_a03
 * @updated     2026-12-25 21:05
 * @status      active
 * @reason      对齐 20 模块状态机拓扑（新增 sm_flow 游玩流转桥接器）与 1.1.0 版本，纯代码打包体积上限按 20 模块防 Base64 混入上调至 520 KiB
 * @deps        check_deps, build_state_script, node:vm
 * @provides    { runA03Tests }
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const { MODULE_SPECS, runStateDepsCheck } = require('./scripts/check_deps.cjs');
const { compileStateScript } = require('./build_state_script.cjs');

function _loadStateNamespace() {
  const sandbox = {
    OKH_SM: {},
    JSON: JSON,
    Object: Object,
    Array: Array,
    String: String,
    Number: Number,
    Boolean: Boolean,
    Math: Math,
    Date: Date
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const spec of MODULE_SPECS) {
    const file = path.join(__dirname, 'src', spec.relPath);
    vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: spec.id + '.js' });
  }
  return sandbox.OKH_SM;
}

/**
 * 复刻酒馆 + TavernHelper 4.13.x 的真实消息层变量行为：
 * - getVariables({type:'message', message_id:'latest'}) 跳过 is_system 读上一楼；
 * - replaceVariables(..., {type:'message', message_id:'latest'}) 却直接写到最末楼（即系统尾楼错位暗坑）；
 * - 传入明确非负整数 message_id 时精准读写 chat[message_id].variables[swipe_id]。
 */
function _createSimulatedTavernHost() {
  const hostBus = new EventEmitter();
  const helperBus = new EventEmitter();
  const chats = {
    chat_a: [
      {
        name: '霜叶谷的初雪',
        is_user: false,
        mes: '妮丝：[微笑]“哥哥，往左边一点。”',
        swipes: ['妮丝：[微笑]“哥哥，往左边一点。”', '妮丝：[开心]“第二版开场：晶片悬稳啦！”'],
        swipe_id: 0,
        variables: [{ otherPluginFlag: 'keep_me_0' }, { otherPluginFlag: 'keep_me_1' }]
      }
    ],
    chat_b: [
      {
        name: '霜叶谷的初雪',
        is_user: false,
        mes: '妮丝：[微笑]“哥哥，往左边一点。”',
        swipes: ['妮丝：[微笑]“哥哥，往左边一点。”'],
        swipe_id: 0,
        variables: []
      }
    ]
  };

  let activeChatId = 'chat_a';
  let activeCharacterId = 0;
  let saveCalls = 0;
  const replaceLog = [];

  const context = {
    get characterId() { return activeCharacterId; },
    get chatId() { return activeChatId; },
    get chat() { return chats[activeChatId]; },
    characters: [{ name: '霜叶谷的初雪', avatar: '霜叶谷的初雪.png', data: { extensions: { okh_state: true } } }, { name: '其他角色', data: {} }],
    eventSource: hostBus,
    event_types: {
      CHAT_CHANGED: 'CHAT_CHANGED',
      MESSAGE_RECEIVED: 'MESSAGE_RECEIVED',
      MESSAGE_SWIPED: 'MESSAGE_SWIPED',
      MESSAGE_EDITED: 'MESSAGE_EDITED',
      MESSAGE_DELETED: 'MESSAGE_DELETED'
    },
    saveChatConditional: function () { saveCalls++; }
  };

  const tavernHelper = {
    getVariables: function (opt) {
      const chat = context.chat;
      let idx = opt && opt.message_id;
      if (idx === 'latest' || idx === undefined) {
        idx = chat.length - 1;
        while (idx >= 0 && chat[idx].is_system) idx--;
      }
      assert.ok(Number.isInteger(idx) && idx >= 0 && idx < chat.length, '非法读取楼号: ' + idx);
      const msg = chat[idx];
      const sw = msg.swipe_id ?? 0;
      return JSON.parse(JSON.stringify((msg.variables && msg.variables[sw]) || {}));
    },
    replaceVariables: function (payload, opt) {
      const chat = context.chat;
      const rawId = opt && opt.message_id;
      replaceLog.push({ chatId: activeChatId, message_id: rawId });
      // 模拟上游真实暗坑：若有人误传 'latest'，则会写进 chat.length - 1（系统尾楼）！
      const idx = (rawId === 'latest' || rawId === undefined) ? (chat.length - 1) : rawId;
      assert.ok(Number.isInteger(idx) && idx >= 0 && idx < chat.length, '非法写入楼号: ' + rawId);
      const msg = chat[idx];
      const sw = msg.swipe_id ?? 0;
      if (!Array.isArray(msg.variables)) msg.variables = [];
      msg.variables[sw] = JSON.parse(JSON.stringify(payload));
      saveCalls++;
    },
    eventOn: function (evt, fn) {
      helperBus.on(evt, fn);
      return function () { helperBus.off(evt, fn); };
    }
  };

  let stateUpdateEvents = 0;
  const fakeWin = {
    SillyTavern: { getContext: function () { return context; } },
    TavernHelper: tavernHelper,
    eventOn: tavernHelper.eventOn,
    addEventListener: function () {},
    CustomEvent: function (type, init) { this.type = type; this.detail = init && init.detail; },
    dispatchEvent: function (ev) { if (ev && ev.type === 'okh:state-updated') stateUpdateEvents++; }
  };
  fakeWin.parent = fakeWin;

  return {
    chats: chats,
    hostBus: hostBus,
    helperBus: helperBus,
    fakeWin: fakeWin,
    replaceLog: replaceLog,
    getSaveCalls: function () { return saveCalls; },
    getUpdateEvents: function () { return stateUpdateEvents; },
    switchChat: function (nextId) {
      activeChatId = nextId;
      hostBus.emit('CHAT_CHANGED');
    },
    switchCharacter: function (cid) {
      activeCharacterId = cid;
      hostBus.emit('CHAT_CHANGED');
    }
  };
}

function runA03Tests() {
  // 1. 静态依赖、职责短语、core 纯洁度、复杂度三指标与防剧透扫描
  const depRes = runStateDepsCheck();
  assert.equal(depRes.modules, MODULE_SPECS.length);
  const compiled = compileStateScript();
  // 520 KiB = 20 模块未压缩纯代码上限（含双侧经济账目、私人记录队列、全六卷群像事件目录与调度、六幕主线、长期记忆、手动校准、续玩衔接、变量解析、游玩流转桥接与请求隔离），防误混入静态 Base64 资源
  assert.ok(compiled.bytes < 520 * 1024, '状态机打包脚本应保持轻量 (<520 KiB)，实测: ' + compiled.bytes);
  new vm.Script(compiled.script, { filename: 'okh_state_bundle.js' });
  console.log('1/9 静态依赖方向、职责短语、core 纯洁度、复杂度三指标与脚本编译核验通过 (' + compiled.bytes + ' B)');

  // 2. V03 · 0 楼幂等初始化、多开场分支独立与兄弟扩展字段无损保留
  const host = _createSimulatedTavernHost();
  vm.runInNewContext(compiled.script, { window: host.fakeWin, globalThis: host.fakeWin, Date: Date });
  const api = host.fakeWin.__OKH_STATE__;
  assert.ok(api && /^(?:0\.(?:4\.0-a0[4-9]|5\.0-b0[1-9]|6\.0-c0[1-9]|7\.0-m0[1-9]|8\.0-v0[1-9])|1\.0\.0-v0[7-9]|1\.1\.\d+)$/.test(api.version));
  assert.equal(host.chats.chat_a[0].variables[0].stat_data._meta, undefined, '公开 stat_data 槽位严禁存放内部 _meta 锚点');
  assert.ok(host.chats.chat_a[0].variables[0]._okh_meta._meta, '受保护元数据应独立存于并列 _okh_meta 槽位');

  const savesAfterBoot = host.getSaveCalls();
  assert.equal(savesAfterBoot, 1, '首次挂载应对 0 楼 swipe 0 执行 1 次初始化写入');
  assert.ok(host.replaceLog.every(r => Number.isInteger(r.message_id)), '所有 replaceVariables 调用必须传明确整数 message_id，严禁传 latest');
  assert.equal(host.chats.chat_a[0].variables[0].otherPluginFlag, 'keep_me_0', '初始化必须保留同楼其他扩展字段');
  assert.equal(api.getEffectiveState().silver, 1200);
  assert.equal(api.getEffectiveState().bonds.c1, 85);
  assert.equal(api.getEffectiveState().crystal.status, 'pending', '开场倒数留白，留影状态须为 pending');

  // 重复调用初始化（模拟重载、离开重进、MVU 初始化信号重发）：严格幂等，零重置、零多余存盘
  const reInit = api.ensureInitialized();
  assert.equal(reInit.status, 'already_initialized');
  assert.equal(host.getSaveCalls(), savesAfterBoot, '重复初始化必须零额外写盘');

  // 切换 0 楼到开场 swipe 1：独立初始化 swipe 1 且保留其兄弟字段，切回 swipe 0 状态完好
  host.chats.chat_a[0].swipe_id = 1;
  host.chats.chat_a[0].mes = host.chats.chat_a[0].swipes[1];
  host.hostBus.emit('MESSAGE_SWIPED', 0);
  assert.equal(host.chats.chat_a[0].variables[1].otherPluginFlag, 'keep_me_1');
  assert.equal(api.getTrace().swipeId, 1);
  host.chats.chat_a[0].swipe_id = 0;
  host.chats.chat_a[0].mes = host.chats.chat_a[0].swipes[0];
  host.hostBus.emit('MESSAGE_SWIPED', 0);
  assert.equal(api.getTrace().swipeId, 0);
  console.log('2/9 V03 · 0 楼多开场分支幂等初始化与第三方兄弟扩展字段保留通过');

  // 3. V03 · 有效回复识别、系统尾楼隔离、回复多分支切换与溯源指纹核验
  host.chats.chat_a.push({ name: '旅人', is_user: true, mes: '我往妮丝身边靠了半步。' });
  host.chats.chat_a.push({
    name: '霜叶谷的初雪',
    is_user: false,
    mes: '妮丝用修正术式稳住纹路，成片顺利封存进去了！',
    swipes: ['妮丝用修正术式稳住纹路，成片顺利封存进去了！', '一阵山风吹歪了晶片，这次没能拍成。'],
    swipe_id: 0,
    variables: []
  });
  host.hostBus.emit('MESSAGE_RECEIVED', 2);

  // 在第 2 楼 swipe 0 产生合法状态变更
  const patchResA = api.applyPatch(2, {
    silverDelta: -60,
    locationText: '霜叶谷·树桩旁雪地',
    crystal: { status: 'sealed' },
    bondDelta: { 妮丝: 2 }
  }, { token: 'turn2-swipe0-a' });
  assert.equal(patchResA.ok, true);
  assert.equal(patchResA.applied, true);
  assert.equal(api.getEffectiveState().silver, 1140);
  assert.equal(api.getEffectiveState().bonds.c1, 87);
  assert.equal(api.getEffectiveState().crystal.status, 'sealed');

  // 插入系统尾楼（floor 3: is_system = true）与尚未回复的玩家尾楼（floor 4: is_user = true）
  host.chats.chat_a.push({ is_system: true, mes: '[系统通知：自动存档完成]' });
  host.chats.chat_a.push({ is_user: true, mes: '刚才拍到了吗？' });

  // 企图向系统尾楼(3)或玩家楼(1/4)写入角色状态均被硬性拦截，系统尾楼 variables 保持为空
  const sysWrite = api.applyPatch(3, { silver: 9999 });
  const usrWrite = api.applyPatch(4, { silver: 9999 });
  assert.equal(sysWrite.ok, false);
  assert.equal(sysWrite.status, 'system_floor');
  assert.equal(usrWrite.ok, false);
  assert.equal(usrWrite.status, 'user_floor_readonly');
  assert.equal(host.chats.chat_a[3].variables, undefined, '系统尾楼严禁接收任何角色状态写入');

  // 存在系统尾楼与玩家尾楼时，读取最新有效状态与溯源链仍精准命中第 2 楼 swipe 0
  const traceA = api.getTrace();
  assert.equal(traceA.chatScope, '0::chat_a');
  assert.equal(traceA.messageId, 2);
  assert.equal(traceA.swipeId, 0);
  assert.equal(traceA.parentMessageId, 0);
  assert.ok(traceA.rev >= 1 && traceA.digest.includes(':'));
  assert.equal(api.getEffectiveState().silver, 1140);
  // D74 游标兼容：当阅读游标尚在 0 楼（maxMessageId=0）时，不提前泄露第 2 楼变更
  assert.equal(api.getEffectiveState(0).silver, 1200);
  assert.equal(api.getEffectiveState(0).crystal.status, 'pending');

  // 切换第 2 楼到 swipe 1（“这次没能拍成”分支）：银币立即回退至父楼基线 1200，留影按该分支原文核定为 failed；再切回 swipe 0 原 sealed 完好恢复
  host.chats.chat_a[2].swipe_id = 1;
  host.chats.chat_a[2].mes = host.chats.chat_a[2].swipes[1];
  host.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(api.getEffectiveState().silver, 1200);
  assert.equal(api.getEffectiveState().crystal.status, 'failed');

  host.chats.chat_a[2].swipe_id = 0;
  host.chats.chat_a[2].mes = host.chats.chat_a[2].swipes[0];
  host.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(api.getEffectiveState().silver, 1140);
  assert.equal(api.getEffectiveState().crystal.status, 'sealed');
  console.log('3/9 V03 · 系统尾楼隔离、回复多分支独立切换、D74 游标读取与溯源指纹核验通过');

  // 4. V03 · 跨聊天完全隔离、防脏克隆污染与迟到异步回调拦截
  // 模拟极端宿主 bug：chat_b 的 0 楼意外带了 chat_a 的 variables 克隆引用
  host.chats.chat_b[0].variables[0] = JSON.parse(JSON.stringify(host.chats.chat_a[2].variables[0]));
  host.switchChat('chat_b');
  assert.equal(api.getTrace().chatScope, '0::chat_b');
  assert.equal(api.getEffectiveState().silver, 1200, '切换到新聊天 chat_b 绝不继承 chat_a 的 1140 银币与留影状态');
  assert.equal(api.getEffectiveState().crystal.status, 'pending');

  // 模拟来自 chat_a 的迟到异步回调在已切入 chat_b 后到达：必须被 expectedScope 拦截，不污染 chat_b
  const lateCrossChat = api.applyPatch(0, { silver: 500 }, { expectedScope: '0::chat_a' });
  assert.equal(lateCrossChat.ok, false);
  assert.equal(lateCrossChat.status, 'chat_scope_mismatch');
  assert.equal(api.getEffectiveState().silver, 1200);

  // 切回 chat_a：此前进度（1140 银币、sealed、好感 87）分毫不损
  host.switchChat('chat_a');
  assert.equal(api.getEffectiveState().silver, 1140);
  assert.equal(api.getEffectiveState().bonds.c1, 87);
  assert.equal(api.getEffectiveState().crystal.status, 'sealed');
  console.log('4/9 V03 · 双聊天存取隔离、脏引用自愈与跨聊天迟到回调拦截通过');

  // 5. V04 · 重复提交幂等（合法变化只记一次）与缺块平滑承接（缺更新能继续聊）
  const dupRes = api.applyPatch(2, {
    silverDelta: -60,
    bondDelta: { 妮丝: 2 }
  }, { token: 'turn2-swipe0-a' });
  assert.equal(dupRes.ok, true);
  assert.equal(dupRes.status, 'duplicate_ignored');
  assert.equal(api.getEffectiveState().silver, 1140, '重复提交同一令牌不得二次扣钱或重复加好感');
  assert.equal(api.getEffectiveState().bonds.c1, 87);

  // 追加一轮完全没有状态更新块的普通聊天回复（缺块）
  host.chats.chat_a.pop(); // 移除刚才的尾玩家楼
  host.chats.chat_a.pop(); // 移除系统楼
  host.chats.chat_a.push({ is_user: true, mes: '我们收拾一下准备去驿镇吧。' });
  host.chats.chat_a.push({ is_user: false, mes: '妮丝：[开心]“好呀，我把笔记本装好！”', swipes: ['妮丝：[开心]“好呀，我把笔记本装好！”'], swipe_id: 0 });
  host.hostBus.emit('MESSAGE_RECEIVED', 4);
  const emptyBlockRes = api.applyPatch(4, null);
  assert.equal(emptyBlockRes.ok, true);
  assert.equal(emptyBlockRes.status, 'inherited');
  assert.equal(api.getEffectiveState().silver, 1140, '缺更新块时须无损承接上一有效楼状态并正常继续对话');
  assert.equal(api.getTrace().messageId, 4);
  assert.equal(api.getTrace().parentMessageId, 2);
  console.log('5/9 V04 · 重复提交单次幂等防重与缺块无损承接通过');

  // 6. V04 · 错类型、越界值、未知键、无依据破限混合输入校验与错误精确定位
  const mixedBad = api.applyPatch(4, {
    silverDelta: -20,                // 唯一合法项：1140 -> 1120
    watchState: '原地起飞',           // 非法枚举 -> ERR_ENUM
    weather: 12345,                  // 错类型 -> ERR_TYPE
    unknownField: 'leak',            // 未知根键 -> ERR_UNKNOWN_KEY
    '': { hack: 1 },                 // 空键 -> ERR_PROTECTED_KEY
    _act: 5,                         // 受保护字段 -> ERR_PROTECTED_KEY
    '_meta.rev': 999,                // 带点受保护路径 -> ERR_PROTECTED_KEY
    bonds: { c1: 115, c2: 108, 路人: 60 }, // 未确认破限 x2 + 未知角色 -> 3 项错误
    crystal: { status: 'sealed', at: 99 }  // 伪造来源楼号
  }, { token: 'mixed-v04-check' });

  assert.equal(mixedBad.applied, true, '同包合法增量 silverDelta:-20 应正常保留一次');
  assert.equal(api.getEffectiveState().silver, 1120);
  assert.equal(api.getEffectiveState().watchState, '走针平稳', '非法枚举不得覆盖原怀表状态');
  assert.equal(api.getEffectiveState().weather, '初雪微风', '错类型不得覆盖原天气');
  assert.equal(api.getEffectiveState().unknownField, undefined, '未知根键不得进入公开状态');
  assert.equal(api.getFloorState(4, true)._act, 1, '受保护 _act 字段不得被外部补丁改写');
  assert.equal(api.getEffectiveState().bonds.c1, 87, '无双方原文确认时好感 >100 越权覆写必须被拒');
  assert.equal(api.getEffectiveState().bonds.c2, 62);
  assert.ok(mixedBad.errors.length >= 9, '所有非法项均须精确定位错误码与路径');

  // 连续多次小幅好感增长测试：未达成双方原文确认前严格封顶表面上限 100
  for (let step = 0; step < 20; step++) {
    api.applyPatch(4, { bondDelta: { c1: 2, c4: 3 } }, { token: 'cap-step-' + step });
  }
  assert.equal(api.getEffectiveState().bonds.c1, 100);
  assert.equal(api.getEffectiveState().bonds.c4, 100);
  console.log('6/9 V04 · 错类型、未知键、受保护字段、无据破限拦截与错误定位通过');

  // 7. V04 · 模拟外部 MVU 整表覆盖（set("", {...})）攻击后的自动对账还原
  host.chats.chat_a[4].variables[0].stat_data = {
    _act: 4,
    _realm: 'tampered_realm',
    _meta: { chatScope: 'tampered_scope', schemaVersion: 99 },
    silver: 1100,                    // 合法改动：从父楼 1140 变为 1100
    bonds: { c1: 130, c2: -5, c3: 65, c4: 82 }, // c1 未确认破限 130 + c2 负数 -> 均应回退至父楼可信值 (87, 62)
    extraLooseKey: 'should_be_stripped',
    watchState: '表壳微温'            // 合法枚举改动
  };
  host.helperBus.emit('mag_variable_update_ended', host.chats.chat_a[4].variables[0], 4);

  const afterReconcileFull = api.getFloorState(4, true);
  const afterReconcilePub = api.getEffectiveState();
  assert.equal(afterReconcileFull._act, 1, '整表覆盖篡改的 _act 必须从可信父楼强制恢复为 1');
  assert.equal(afterReconcileFull._realm, 'r1', '整表覆盖篡改的 _realm 必须从可信父楼强制恢复');
  assert.equal(afterReconcileFull._meta.chatScope, '0::chat_a', '整表覆盖篡改的 _meta 必须强制恢复');
  assert.equal(afterReconcilePub.extraLooseKey, undefined, 'MVU 宽松对象放行的未知根键必须被剥离');
  assert.equal(afterReconcilePub.silver, 1100, '整表更新中的合法银币变化应予保留');
  assert.equal(afterReconcilePub.watchState, '表壳微温');
  assert.equal(afterReconcilePub.bonds.c1, 87, '整表更新中无证据的破限值 130 必须回退至父楼可信值 87');
  assert.equal(afterReconcilePub.bonds.c2, 62, '整表更新中的负好感必须回退至父楼可信值 62');
  assert.ok(api.getDiagnostics().some(d => d.code === 'ERR_PROTECTED_KEY' && d.path === '_act'));
  console.log('7/9 V04 · 外部整表覆盖攻击（_act/_meta/未知键/越界好感）对账恢复通过');

  // 8. V03/V07/V08 · 上游中间楼层换版/改字级联失效、切回原分支无损恢复与事件空参防护
  // 先在第 4 楼写入一笔属于第 2 楼 swipe 0 分支线的独立消费（1100 -> 1080）
  api.applyPatch(4, { silverDelta: -20 }, { token: 'turn4-under-f2s0' });
  assert.equal(api.getEffectiveState().silver, 1080);

  // 此时玩家回到上游第 2 楼切换到 swipe 1（未拍成分支：1200 银币、pending），第 4 楼仍留在栈尾但父分支已变
  host.chats.chat_a[2].swipe_id = 1;
  host.chats.chat_a[2].mes = host.chats.chat_a[2].swipes[1];
  host.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(api.getFloorState(4, false), null, '上游第 2 楼切换分支后，依赖旧分支的下游第 4 楼快照须立即判失效');
  assert.equal(api.getEffectiveState().silver, 1200, '上游第 2 楼切至未拍成分支时，不得残留旧分支下游的 1080 银币');
  assert.equal(api.getEffectiveState().crystal.status, 'failed');

  // 玩家将第 2 楼切回 swipe 0：因未破坏第 4 楼槽位且父溯源链重新吻合，第 4 楼 1080 银币与 sealed 无损恢复！
  host.chats.chat_a[2].swipe_id = 0;
  host.chats.chat_a[2].mes = host.chats.chat_a[2].swipes[0];
  host.hostBus.emit('MESSAGE_SWIPED', 2);
  assert.equal(api.getEffectiveState().silver, 1080, '切回上游原分支后，未改动的下游有效进度应无损恢复');
  assert.equal(api.getEffectiveState().crystal.status, 'sealed');

  // 宿主事件空参/布尔/对象载荷防护：传 null、空串或 undefined 不得被 Number() 误当成 0 楼，传布尔标志给 MVU 事件亦能正常定位最新有效助手楼
  host.hostBus.emit('MESSAGE_SWIPED');
  host.hostBus.emit('MESSAGE_EDITED', null);
  host.hostBus.emit('MESSAGE_RECEIVED', '');
  host.helperBus.emit('mag_variable_update_ended', host.chats.chat_a[4].variables[0], true);
  assert.equal(api.getEffectiveState().silver, 1080);
  assert.ok(host.getUpdateEvents() >= 4, '状态落盘后应发出 okh:state-updated 事件通知前端即时重绘');
  console.log('8/9 V03/V07/V08 · 上游父楼换版级联失效、切回无损恢复与事件空参防护通过');

  // 9. V03/V04 · 正文编辑修订失效重算（含上游编辑级联失效）与热插拔重挂载零双监听核验
  // 编辑第 4 楼正文（同长度替换字符），原第 4 楼基于旧 digest 的状态应失效并在 MESSAGE_EDITED 后从父楼(第 2 楼: 1140 银币)重算
  host.chats.chat_a[4].mes = '妮丝：[微笑]“好呀，咱们先回旅店！”';
  host.chats.chat_a[4].swipes[0] = host.chats.chat_a[4].mes;
  assert.equal(api.getFloorState(4, false), null, '正文被编辑但尚未重算时，旧 digest 状态立即判失效');
  host.hostBus.emit('MESSAGE_EDITED', { message_id: '4' });
  assert.equal(api.getEffectiveState().silver, 1140, '编辑旧回复后失效改动撤回，恢复父楼可信状态 1140');

  // 再直接编辑上游第 2 楼正文：下游第 4 楼因 parentDigest 失配同步失效，回退至 0 楼初值 1200
  host.chats.chat_a[2].mes = '妮丝蹲在雪地里继续调整晶片角度。';
  host.chats.chat_a[2].swipes[0] = host.chats.chat_a[2].mes;
  assert.equal(api.getFloorState(4, false), null, '上游父楼正文被编辑后，下游子楼 parentDigest 失配立即失效');
  host.hostBus.emit('MESSAGE_EDITED', 2);
  assert.equal(api.getEffectiveState().silver, 1200, '上游父楼编辑改字后全链失效事实撤回至 0 楼基线 1200');
  assert.equal(api.getEffectiveState().crystal.status, 'pending');

  // 热插拔重运行脚本：必须自动调用旧实例 stop() 清理监听，监听器数量不增长
  const listenerCountBefore = host.hostBus.listenerCount('MESSAGE_RECEIVED');
  vm.runInNewContext(compiled.script, { window: host.fakeWin, globalThis: host.fakeWin, Date: Date });
  const listenerCountAfter = host.hostBus.listenerCount('MESSAGE_RECEIVED');
  assert.equal(listenerCountAfter, listenerCountBefore, '热插拔重挂载不得导致事件监听器累积泄漏');

  // 切换到其他角色卡时自动静默，不读写其他角色聊天
  host.switchCharacter(1);
  assert.equal(host.fakeWin.__OKH_STATE__.getEffectiveState(), null);
  host.fakeWin.__OKH_STATE__.stop();
  assert.equal(host.hostBus.listenerCount('MESSAGE_RECEIVED'), 0, 'stop() 后宿主事件监听器须归零');
  console.log('9/9 上下游正文同长度编辑级联失效、热插拔零重复监听与换卡隔离核验通过');
}

if (require.main === module) {
  runA03Tests();
}

module.exports = { _loadStateNamespace: _loadStateNamespace, runA03Tests: runA03Tests };
