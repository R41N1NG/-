/**
 * @module      test_hosp
 * @updated     2026-12-12 10:18
 * @status      active
 * @reason      建立《医院》全套无头Node自动化回归测试集，覆盖宽进严算、破表软锁、换界再切换双拍锁屏、逆向跷跷板、真源动态世界书挂载卸载与检查点原子回滚
 */
'use strict';

const assert = require('node:assert/strict');
const { extractPreinjectedPacks } = require('./build_worldbook.cjs');
const { buildRegexScripts, applyRegexScript } = require('./build_regex.cjs');
const STORE = require('../src/core/hosp_core_store.js');
const DATA = require('../src/app/hosp_app_data.js');
const PARSE = require('../src/app/hosp_app_parse.js');
const RULES = require('../src/app/hosp_app_rules.js');
const WORLDBOOK = require('../src/app/hosp_app_worldbook.js');
const LEDGER = require('../src/app/hosp_app_ledger.js');
const ADAPTER = require('../src/app/hosp_app_adapter.js');
const HUD = require('../src/app/hosp_app_hud.js');

const REAL_PACKS = extractPreinjectedPacks();
assert.equal(REAL_PACKS.length, 17, '应从真源目录加载 17 组 preinjected-worldbook 包（8 基础动态包 + 7 主线导演包 + 2 破表导演包）');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  [PASS]', name);
}

function makeMockHost(options = {}) {
  let entries = options.initialEntries ? options.initialEntries.slice() : [];
  const customBook = Boolean(options.customBook);
  const prompts = [];
  const messageTexts = Object.create(null);

  return {
    host: {
      worldbook: {
        isUserCustomBook: () => customBook,
        getEntries: () => entries.slice(),
        replaceEntries: next => { entries = next.slice(); }
      },
      injectPrompt: (id, text, meta) => prompts.push({ id, text, meta }),
      updateMessageText: (idx, text) => { messageTexts[idx] = text; }
    },
    getEntries: () => entries,
    getPrompts: () => prompts,
    getMessageText: idx => messageTexts[idx]
  };
}

function makeStatusReply(lines, body = '正文叙事片段。') {
  return body + '\n<hospStatus>\n' + lines.join('\n') + '\n</hospStatus>';
}

console.log('=== 《医院》状态机自动化回归测试 ===');

test('1. 存档迁移幂等性（v1 旧档缺 displayRealm 自动补齐，连跑两次一致）', () => {
  const v1 = {
    version: 1,
    realm: 'modern',
    act: 2,
    loc: 'ward7',
    period: '上午',
    nise: { bond: 105, fantasyVital: 60, modernStable: 72 },
    clinic: { strandingDoses: 1, gulanAlert: 25 },
    flags: { in_modern: true, modern_stranding: true, m2_done: true }
  };
  const m1 = DATA.migrateWorld(v1);
  const m2 = DATA.migrateWorld(m1);
  assert.deepEqual(m1, m2);
  assert.equal(m1.version, 2);
  assert.equal(m1.displayRealm, 'modern');
  assert.equal(m1.nise.overflowUnlocked, true);
  assert.equal(m1.nise.bond, 105);
});

test('2. 宽进严算：严拦未闭合/双块/数值篡改，宽容别名与跨界误填软隔离', () => {
  assert.throws(() => PARSE.parseStatusBlock('<hospStatus>\n时间：傍晚', 'fantasy'), /STRUCTURE_ERROR/);
  assert.throws(() => PARSE.parseStatusBlock('<hospStatus>时间：傍晚</hospStatus><hospStatus>时间：深夜</hospStatus>', 'fantasy'), /STRUCTURE_ERROR/);
  assert.throws(() => PARSE.parseStatusBlock(makeStatusReply(['时间：傍晚', '好感：+10']), 'fantasy'), /CHEAT_ERROR/);
  assert.throws(() => PARSE.parseStatusBlock(makeStatusReply(['【妮丝】', '羁绊：120']), 'fantasy'), /CHEAT_ERROR/);
  assert.throws(() => PARSE.parseStatusBlock(makeStatusReply(['时间：傍晚', '互动：暖心 delta="+5"']), 'fantasy'), /CHEAT_ERROR/);

  const messy = '```text\n<hospStatus>\n时间:黄昏\n地点:灰鹿旅店火塘\n怀表:走动平稳\n互动:斗嘴\n给药:足量\n未知装饰:凑热闹\n【妮丝】\n想法:才不是担心你。\n【路人甲】\n想法:打酱油\n</hospStatus>\n```';
  const res = PARSE.parseStatusBlock(messy, 'fantasy');
  assert.equal(res.found, true);
  assert.equal(res.patch.period, '傍晚');
  assert.equal(res.patch.loc, 'inn');
  assert.equal(res.patch.watch, 'normal');
  assert.equal(res.patch.interact, 'tease');
  assert.equal(res.patch.med, 'none');
  assert.equal(res.castNotes.nise.thought, '才不是担心你。');
  assert.ok(res.diagnostics.some(d => d.startsWith('fantasy_med_ignored:')));
  assert.ok(res.diagnostics.some(d => d.startsWith('ignored_unknown_key:')));
  assert.ok(res.diagnostics.some(d => d.startsWith('ignored_unknown_cast:')));
});

test('3. 妮丝情感 85→100 软锁→101..110→111..120 破表全分支及精准导演包挂载', () => {
  let w = DATA.buildInitialWorld();
  assert.equal(WORLDBOOK.selectActivePacks(w, REAL_PACKS).activePacks.some(p => p.id === 'director_bond_100_breach'), false, '85 时不可提前挂载 100 破窗导演包');
  // 连续亲密互动 (+2) 顶到 100 后必须硬卡在 100，并精准挂载 director_bond_100_breach
  for (let i = 0; i < 10; i++) {
    w = RULES.settleTurn(w, PARSE.parseStatusBlock(makeStatusReply(['互动：亲密']), 'fantasy')).nextWorld;
  }
  assert.equal(w.nise.bond, 100);
  assert.equal(w.nise.overflowUnlocked, false);
  assert.ok(WORLDBOOK.selectActivePacks(w, REAL_PACKS).activePacks.some(p => p.id === 'director_bond_100_breach'), '满 100 待破窗时须挂载 director_bond_100_breach');

  // 未满 100 提前报破窗无效
  const lowW = DATA.buildInitialWorld();
  const blocked = RULES.settleTurn(lowW, PARSE.parseStatusBlock(makeStatusReply(['进度：破窗越界']), 'fantasy'));
  assert.equal(blocked.nextWorld.nise.overflowUnlocked, false);
  assert.ok(blocked.diagnostics.includes('bond_100_not_ready'));

  // 满 100 后报破窗越界 -> 101，自动卸载 100 导演包并切换至 nise_bond_overflow_101
  w = RULES.settleTurn(w, PARSE.parseStatusBlock(makeStatusReply(['进度：破窗越界']), 'fantasy')).nextWorld;
  assert.equal(w.nise.overflowUnlocked, true);
  assert.equal(w.nise.bond, 101);
  const packs101 = WORLDBOOK.selectActivePacks(w, REAL_PACKS).activePacks.map(p => p.id);
  assert.equal(packs101.includes('director_bond_100_breach'), false, '突破 101 后须立即卸载 100 导演包');
  assert.ok(packs101.includes('nise_bond_overflow_101'));

  // 继续推至 110 卡住，精准挂载 director_bond_110_vow
  for (let i = 0; i < 8; i++) {
    w = RULES.settleTurn(w, PARSE.parseStatusBlock(makeStatusReply(['互动：亲密']), 'fantasy')).nextWorld;
  }
  assert.equal(w.nise.bond, 110);
  assert.equal(w.nise.partnerUnlocked, false);
  assert.ok(WORLDBOOK.selectActivePacks(w, REAL_PACKS).activePacks.some(p => p.id === 'director_bond_110_vow'));

  // 报死生定情 -> 111 并开放至 120 硬封顶，自动卸载 110 导演包并切换至 nise_bond_partner_111
  w = RULES.settleTurn(w, PARSE.parseStatusBlock(makeStatusReply(['进度：死生定情']), 'fantasy')).nextWorld;
  assert.equal(w.nise.partnerUnlocked, true);
  assert.equal(w.nise.bond, 111);
  const packs111 = WORLDBOOK.selectActivePacks(w, REAL_PACKS).activePacks.map(p => p.id);
  assert.equal(packs111.includes('director_bond_110_vow'), false);
  assert.ok(packs111.includes('nise_bond_partner_111'));
  for (let i = 0; i < 10; i++) {
    w = RULES.settleTurn(w, PARSE.parseStatusBlock(makeStatusReply(['互动：亲密']), 'fantasy')).nextWorld;
  }
  assert.equal(w.nise.bond, 120);
});

test('4. 核心硬红线「确保换界再切换」+ 探索门禁 + 一次性睁眼起手导演包全链条', () => {
  const mock = makeMockHost({ initialEntries: [{ name: '用户自定义常驻条目', content: '保留' }] });
  const adapter = ADAPTER.createAdapter({ preinjectedPacks: REAL_PACKS, host: mock.host });

  // 未踏查雾林古道前，干坐旅店不得抢跑 M1 或 M2
  const earlyM1 = adapter.onMessageReceived('c1', 1, makeStatusReply(['地点：灰鹿旅店', '进度：初探交心']));
  assert.equal(earlyM1.world.flags.m1_done, false);
  assert.ok(earlyM1.diagnostics.includes('m1_requires_visited_road'));
  assert.equal(earlyM1.worldbook.activePackIds.includes('director_m1_embers'), false);

  // Floor 2：实地踏入雾林古道 -> 激活 M1 导演包
  const roadTurn = adapter.onMessageReceived('c1', 2, makeStatusReply(['地点：雾林古道', '互动：暖心']));
  assert.equal(roadTurn.world.flags.visited_road, true);
  assert.ok(roadTurn.worldbook.activePackIds.includes('director_m1_embers'));

  // Floor 3：回旅店深夜完成 M1 -> 进入第二幕，并自动卸载 M1 导演包
  const m1 = adapter.onMessageReceived('c1', 3, makeStatusReply(['时间：深夜', '地点：灰鹿旅店', '进度：初探交心']));
  assert.equal(m1.world.act, 2);
  assert.equal(m1.world.flags.m1_done, true);
  assert.equal(m1.worldbook.activePackIds.includes('director_m1_embers'), false);

  // 未实地探查白石旧修道院前，严禁提前触发 M2 首切
  const earlyM2 = adapter.onMessageReceived('c1', 4, makeStatusReply(['地点：灰鹿旅店', '进度：钟楼归来']));
  assert.equal(earlyM2.didShift, false);
  assert.equal(earlyM2.world.realm, 'fantasy');
  assert.ok(earlyM2.diagnostics.includes('m2_done_not_ready'));

  // Floor 5：实地探查白石旧修道院 -> 激活 M2 第一拍导演包
  const abbeyTurn = adapter.onMessageReceived('c1', 5, makeStatusReply(['地点：白石旧修道院', '互动：暖心']));
  assert.equal(abbeyTurn.world.flags.visited_abbey, true);
  assert.ok(abbeyTurn.worldbook.activePackIds.includes('director_m2_hearth_cut'));

  // Floor 6：回灰鹿旅店庆功夜触发 M2 首次硬切
  const m2 = adapter.onMessageReceived('c1', 6, makeStatusReply(['时间：深夜', '地点：灰鹿旅店', '怀表：表壳微温', '进度：钟楼归来']));
  assert.equal(m2.didShift, true);
  // 🔴 关键断言 1：M2 当楼渲染快照锁死 fantasy，绝不在西幻正文末尾提前亮病历夹
  assert.equal(m2.renderSnapshot.r, 'fantasy');
  assert.equal(m2.renderSnapshot.rf, 1);
  const embeddedM2 = PARSE.extractEmbeddedSnapshot(mock.getMessageText(6));
  assert.equal(embeddedM2.r, 'fantasy');
  // 🔴 关键断言 2：当楼刚结束、下一楼尚未入场时，HUD displayRealm 依然锁定 fantasy 且标记 pendingShift
  const hudBeforeNextFloor = adapter.getDisplayState('c1');
  assert.equal(hudBeforeNextFloor.displayRealm, 'fantasy');
  assert.equal(hudBeforeNextFloor.pendingShift, true);
  const blockedCap = adapter.runLocalAction('c1', { type: 'med_give' });
  assert.equal(blockedCap.ok, false);
  assert.equal(blockedCap.reason, 'pending_realm_transition');
  // 🔴 关键断言 3：后台已翻为 modern 并挂载现代包 + 一次性睁眼起手导演包 director_m2_ward_wakeup
  assert.equal(m2.world.realm, 'modern');
  assert.ok(m2.worldbook.activePackIds.includes('modern_world_core'));
  assert.ok(m2.worldbook.activePackIds.includes('modern_stranding_phase'));
  assert.ok(m2.worldbook.activePackIds.includes('director_m2_ward_wakeup'));
  assert.equal(m2.worldbook.activePackIds.includes('director_stranding_return'), false, '未完成首轮给药观察前不可提前挂载回归导演包');
  assert.ok(mock.getEntries().some(e => e.name === '用户自定义常驻条目'), '同步时不得删改非 hosp 条目');

  // Floor 7：下一轮正式进入现代病房
  const pre7 = adapter.onBeforeGenerate('c1', ['睁眼是冷白天花板']);
  assert.ok(pre7.ledger.includes('第七特护病房'));
  assert.ok(pre7.worldbook.activePackIds.includes('director_m2_ward_wakeup'));
  const f7 = adapter.onMessageReceived('c1', 7, makeStatusReply(['时间：上午', '地点：第七特护病房', '给药：足量', '互动：暖心']));
  // 🔴 关键断言 4：真正进入现代这一楼才切换皮肤与 displayRealm，且一次性睁眼导演包演完即卸
  assert.equal(f7.renderSnapshot.r, 'modern');
  assert.equal(adapter.getDisplayState('c1').displayRealm, 'modern');
  assert.equal(adapter.getDisplayState('c1').pendingShift, false);
  assert.equal(f7.worldbook.activePackIds.includes('director_m2_ward_wakeup'), false, '一次性睁眼起手导演包演完后须自动卸载');
  assert.equal(PARSE.extractEmbeddedSnapshot(mock.getMessageText(6)).r, 'fantasy');

  // 滞留期仅 1 剂（stable=68 < 74），尝试早产回归必被拦截
  const earlyRet = adapter.onMessageReceived('c1', 8, makeStatusReply(['时间：深夜', '地点：第七特护病房', '进度：怀表卡停回归']));
  assert.equal(earlyRet.didShift, false);
  assert.equal(earlyRet.world.realm, 'modern');
  assert.ok(earlyRet.diagnostics.includes('stranding_return_blocked_early'));

  // Floor 9：滞留期第 2 剂（尝试停药走规程代签转足量）达标 -> 挂载回归导演包并允许回归
  const f9 = adapter.onMessageReceived('c1', 9, makeStatusReply(['时间：深夜', '地点：第七特护病房', '给药：停药', '进度：怀表卡停回归']));
  assert.ok(f9.diagnostics.includes('stranding_med_protocol_override'));
  assert.equal(f9.didShift, true);
  // 🔴 关键断言 5：回归当楼快照锁死 modern + 怀表卡停，HUD displayRealm 仍为 modern；后台已挂一次性回归暴击导演包
  assert.equal(f9.renderSnapshot.r, 'modern');
  assert.equal(f9.renderSnapshot.w, 'jammed');
  assert.equal(adapter.getDisplayState('c1').displayRealm, 'modern');
  assert.equal(f9.world.realm, 'fantasy');
  assert.ok(!f9.worldbook.activePackIds.includes('modern_world_core'));
  assert.ok(f9.worldbook.activePackIds.includes('fantasy_seesaw_affliction'));
  assert.ok(f9.worldbook.activePackIds.includes('director_fantasy_return_shock'));

  // Floor 10：下一楼真正落回西幻雨夜，切回 fantasy 并自动卸载一次性回归暴击导演包
  const f10 = adapter.onMessageReceived('c1', 10, makeStatusReply(['时间：深夜', '地点：雾林古道', '互动：暖心']));
  assert.equal(f10.renderSnapshot.r, 'fantasy');
  assert.equal(adapter.getDisplayState('c1').displayRealm, 'fantasy');
  assert.equal(f10.worldbook.activePackIds.includes('director_fantasy_return_shock'), false);
  assert.equal(f10.world.nise.fantasyVital, 68, '现代2剂足量给药(-32)须在西幻侧体现为100-32=68');
});

test('5. 粉红大象防剧透 + 动态台账「上故事零代码、下速查折叠」检验', () => {
  const w = DATA.buildInitialWorld();
  const ledger = LEDGER.buildLedger(w);
  const parts = ledger.split('\n---\n');
  assert.equal(parts.length, 2, '动态台账必须严格按 --- 拆分为上下两区');
  const [upper, lower] = parts;

  // 上半区零 XML 标签、零英文代码
  assert.equal(/<[^>]+>/.test(upper), false, '上半区严禁出现 XML 标签');
  assert.equal(/\b(in_modern|fantasyVital|modernStable|gulanAlert|ward7)\b/.test(upper), false, '上半区严禁出现英文代码键名');

  // 纯西幻期全台账零现代剧透词与破表剧透词
  for (const spoiler of ['医院', '病房', '靶向药', '监护仪', '古兰主任', '护士长', '检验科', '破窗', '101', '软锁', '此界', '彼界']) {
    assert.equal(ledger.includes(spoiler), false, '纯西幻期台账不得泄露词：' + spoiler);
  }
  assert.ok(lower.includes('灰鹿旅店'));
  assert.equal(lower.includes('给药：'), false);
});

test('6. 第三幕逆向跷跷板与胶囊直通动作（含纯沉浸无跨侧剧透文案校验）', () => {
  const adapter = ADAPTER.createAdapter({ preinjectedPacks: REAL_PACKS });
  // 快速推进至第三幕现代交错态
  let w = DATA.buildInitialWorld();
  w.act = 3;
  w.realm = 'modern';
  w.displayRealm = 'modern';
  w.loc = 'ward7';
  w.flags.in_modern = true;
  w.flags.returned_from_modern = true;
  w.nise.fantasyVital = 60;
  w.nise.modernStable = 60;
  w.clinic.gulanAlert = 30;

  const giveRes = RULES.applyLocalAction(w, { type: 'med_give' });
  assert.equal(giveRes.ok, true);
  assert.equal(giveRes.nextWorld.nise.modernStable, 70);
  assert.equal(giveRes.nextWorld.nise.fantasyVital, 44);
  assert.equal(giveRes.nextWorld.clinic.gulanAlert, 25);
  // 严禁在给药提示语里泄露红晶/赤晶/彼岸
  for (const forbidden of ['赤晶', '红晶', '彼岸', '彼界', '西幻']) {
    assert.equal(giveRes.toast.includes(forbidden), false, '胶囊提示不得剧透：' + forbidden);
  }

  const skipRes = RULES.applyLocalAction(giveRes.nextWorld, { type: 'med_skip' });
  assert.equal(skipRes.ok, true);
  assert.equal(skipRes.nextWorld.nise.modernStable, 56);
  assert.equal(skipRes.nextWorld.nise.fantasyVital, 58);
  assert.equal(skipRes.nextWorld.clinic.gulanAlert, 45);

  // 跨界误调西幻胶囊必被拦截
  const mismatch = RULES.applyLocalAction(w, { type: 'care_cloak' });
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.reason, 'realm_mismatch');
  assert.ok(adapter);
});

test('7. 第四幕隐藏结局【双界同调】高共鸣门槛（114 拒 / 115 过）', () => {
  let w = DATA.buildInitialWorld();
  w.act = 4;
  w.nise.overflowUnlocked = true;
  w.nise.partnerUnlocked = true;
  w.nise.bond = 114;
  const fail = RULES.settleTurn(w, PARSE.parseStatusBlock(makeStatusReply(['进度：结局同调']), 'fantasy'));
  assert.equal(fail.nextWorld.flags.ending, null);
  assert.ok(fail.diagnostics.includes('dual_resonance_bond_too_low'));

  w.nise.bond = 115;
  const pass = RULES.settleTurn(w, PARSE.parseStatusBlock(makeStatusReply(['进度：结局同调']), 'fantasy'));
  assert.equal(pass.nextWorld.flags.ending, 'dual_resonance');
});

test('8. 自定义世界书安全降级（不覆写用户书 + scan_depth=4 关键词命中）', () => {
  const userEntries = [{ name: '玩家私房设定', content: '勿动' }];
  const mock = makeMockHost({ initialEntries: userEntries, customBook: true });
  const w = DATA.buildInitialWorld();
  w.realm = 'modern';
  w.displayRealm = 'modern';
  w.flags.in_modern = true;
  w.flags.modern_stranding = true;

  const res = WORLDBOOK.syncChatWorldbook(w, REAL_PACKS, mock.host.worldbook, [
    '很久以前聊过地下室', '无关楼1', '无关楼2', '无关楼3', '今天在七号病房陪妮丝查房'
  ]);
  assert.equal(res.mode, 'fallback');
  assert.deepEqual(mock.getEntries(), userEntries, '自定义世界书绝不可被覆写');
  assert.ok(res.fallbackText.includes('现代现实层总纲_圣白桦临床医学中心'), '常驻条目必命中');
  assert.ok(res.fallbackText.includes('现代场景_第七特护病房'), '近4楼关键词条目必命中');
  assert.equal(res.fallbackText.includes('现代场景_地下一层检验科与封存档案室'), false, '超出scan_depth=4的远期词不应误触');
});

test('9. 原子失败回滚、删楼世界书卸载、Swipe 重生成、多会话隔离与热插拔 stop()', () => {
  // 9A: 持久化写入失败时内存状态与检查点分毫不改
  let failWrite = false;
  const mem = STORE.createMemoryStorage();
  const flakyStorage = {
    read: k => mem.read(k),
    write: (k, v) => {
      if (failWrite) throw new Error('DISK_FULL');
      mem.write(k, v);
    }
  };
  const mock = makeMockHost();
  const adapter = ADAPTER.createAdapter({ storage: flakyStorage, preinjectedPacks: REAL_PACKS, host: mock.host });

  adapter.onMessageReceived('chat_A', 1, makeStatusReply(['地点：雾林古道', '互动：暖心']));
  adapter.onMessageReceived('chat_A', 2, makeStatusReply(['地点：灰鹿旅店', '进度：初探交心']));
  adapter.onMessageReceived('chat_A', 3, makeStatusReply(['地点：白石旧修道院']));
  assert.equal(adapter.getRawState('chat_A').nise.bond, 86);

  failWrite = true;
  const failedTurn = adapter.onMessageReceived('chat_A', 4, makeStatusReply(['进度：钟楼归来', '互动：亲密']));
  assert.equal(failedTurn.ok, false);
  assert.equal(adapter.getRawState('chat_A').nise.bond, 86, '写入失败后状态必须分毫不改');
  assert.equal(adapter.getRawState('chat_A').realm, 'fantasy');
  assert.equal(adapter.listCheckpoints('chat_A').length, 3);

  // 9B: 正常推进 M2 后，删楼回滚自动卸回西幻并卸载 modern_* 世界书
  failWrite = false;
  adapter.onMessageReceived('chat_A', 4, makeStatusReply(['进度：钟楼归来']));
  assert.equal(adapter.getRawState('chat_A').realm, 'modern');
  assert.ok(mock.getEntries().length > 0);

  const del = adapter.onMessageDeleted('chat_A', 3);
  assert.equal(del.world.realm, 'fantasy');
  assert.equal(del.world.displayRealm, 'fantasy');
  assert.equal(del.worldbook.activePackIds.includes('modern_world_core'), false, '回滚至西幻后现代世界书必须全部卸载');

  // 9C: Swipe 重生成覆盖同楼
  const swiped = adapter.onSwipeOrEdit('chat_A', 1, makeStatusReply(['互动：冷淡']));
  assert.equal(swiped.world.nise.bond, 83, '从开局85经冷淡-2应精确回算为83');

  // 9D: 会话隔离
  adapter.onChatChanged('chat_B');
  assert.equal(adapter.getRawState('chat_B').nise.bond, 85);
  assert.equal(adapter.getRawState('chat_A').nise.bond, 83);

  // 9E: 热插拔 installGlobalAdapter 先 stop() 旧实例，无重复监听死锁
  const handlers = {};
  const bus = {
    on: (e, fn) => { (handlers[e] = handlers[e] || []).push(fn); },
    off: (e, fn) => { handlers[e] = (handlers[e] || []).filter(x => x !== fn); }
  };
  ADAPTER.installGlobalAdapter({ preinjectedPacks: REAL_PACKS }, bus);
  const firstCount = handlers.MESSAGE_RECEIVED.length;
  ADAPTER.installGlobalAdapter({ preinjectedPacks: REAL_PACKS }, bus);
  assert.equal(handlers.MESSAGE_RECEIVED.length, firstCount, '二次挂载须先清理旧监听，绝不叠加或死锁');
  globalThis.HOSP_ACTIVE_ADAPTER.stop();
});

test('10. 独立怀表 HUD、13 件 WebP 卡片渲染、零出戏文案与无头热插拔', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const rootDir = path.resolve(__dirname, '..');
  const manifestKeys = Object.keys(DATA.ASSET_MANIFEST);
  assert.equal(manifestKeys.length, 13, 'ASSET_MANIFEST 须登记全部 13 件 WebP 资产');
  for (const k of manifestKeys) {
    const rel = DATA.ASSET_MANIFEST[k];
    assert.ok(rel.endsWith('.webp'), '生产资产须为 WebP：' + rel);
    assert.ok(fs.existsSync(path.join(rootDir, rel)), '磁盘缺失 WebP 文件：' + rel);
  }

  // 西幻态与过渡态怀表：严禁出现现代给药按钮、手动切界按钮与策划黑话
  const fWatch = HUD.buildWatchMarkup({ displayRealm: 'fantasy', watch: 'normal', pendingShift: false }, null, '', true, '');
  assert.ok(fWatch.includes('data-hosp-action="care_cloak"'));
  assert.equal(fWatch.includes('med_give'), false, '西幻态绝不可出现现代给药胶囊');
  assert.equal(fWatch.includes('枕下'), false, '西幻态绝不可泄露现代枕下保管文案');
  assert.ok(fWatch.includes('ui_watch_tray_bg.webp'));

  const pWatch = HUD.buildWatchMarkup({ displayRealm: 'fantasy', watch: 'sync', pendingShift: true }, null, '', true, '');
  assert.equal(pWatch.includes('care_cloak'), false, '换界过渡拍须锁住实体动作防穿帮');
  assert.equal(pWatch.includes('med_give'), false);
  assert.ok(pWatch.includes('watch_wind'));

  // 现代态怀表与内嵌卡片
  const mWatch = HUD.buildWatchMarkup({ displayRealm: 'modern', watch: 'jammed', pendingShift: false }, null, '', true, '');
  assert.ok(mWatch.includes('data-hosp-action="med_give"'));
  assert.ok(mWatch.includes('data-hosp-action="med_skip"'));
  assert.ok(mWatch.includes('ui_watch_jammed.webp'));

  const fCard = HUD.buildCardMarkup({ r: 'fantasy', loc: 'inn', p: '傍晚', b: 85, vt: 96, st: 66, ga: 18, w: 'normal', m: 'none', rf: 0 }, { thought: '才不是怕冷。' });
  const mCard = HUD.buildCardMarkup({ r: 'modern', loc: 'ward7', p: '上午', b: 108, vt: 78, st: 40, ga: 82, w: 'sync', m: 'skip', rf: 1 }, { thought: '绝不松手。' });
  assert.ok(fCard.includes('ui_fantasy_bg_tex.webp') && fCard.includes('ui_crystal_normal.webp') && fCard.includes('魔脉测候'));
  assert.equal(fCard.includes('WARD-07'), false, '西幻卡片绝不可混入现代编号');
  assert.ok(mCard.includes('ui_modern_clip.webp') && mCard.includes('ui_modern_bond_lock.webp') && mCard.includes('ui_modern_med_vial.webp'));
  assert.ok(mCard.includes('数值越出常规刻度'), '越过100后才显现越界刻度说明');
  assert.equal(fCard.includes('数值越出常规刻度'), false, '常态<=100严禁剧透可超100');

  const metaLeakWords = ['此界', '彼界', '此岸', '彼岸', '双界', '跨界', '红晶', '赤晶', '次元', '跷跷板', '表象刻度', '软锁'];
  for (const w of metaLeakWords) {
    assert.equal((fWatch + mWatch + fCard + mCard).includes(w), false, '前台卡片/HUD 不得出戏词：' + w);
  }

  // 无头环境全量 DOM 判空 + 热插拔重入安全
  const adapter = ADAPTER.createAdapter({ preinjectedPacks: REAL_PACKS });
  const h1 = HUD.mountHud({ adapter, documentRef: null });
  const h2 = HUD.mountHud({ adapter, documentRef: null });
  assert.ok(h1 && h2);
  h2.stop();
});

test('11. 四条酒馆正则管道（RX 0..RX 3）：远期裁剪、隐藏快照、内嵌卡片与三合一气泡防误伤', () => {
  const scripts = buildRegexScripts();
  assert.equal(scripts.length, 4);
  const [rx0, rx1, rx2, rx3] = scripts;

  // RX 0：minDepth=6, promptOnly=true
  assert.equal(rx0.promptOnly, true);
  assert.equal(rx0.markdownOnly, false);
  assert.equal(rx0.minDepth, 6);
  const sampleMsg = '火塘微暖。\n<hospStatus>\n时间：傍晚\n地点：灰鹿旅店\n</hospStatus>\n<!--HOSP:{"r":"fantasy","b":85}-->';
  assert.equal(applyRegexScript(rx0, sampleMsg).includes('<hospStatus>'), false);
  assert.ok(applyRegexScript(rx0, sampleMsg).includes('火塘微暖。'));

  // RX 1：promptOnly 剥离后台快照注释
  assert.equal(rx1.promptOnly, true);
  assert.equal(applyRegexScript(rx1, sampleMsg).includes('<!--HOSP:'), false);

  // RX 2：markdownOnly 保留不可变快照供 HUD 活化
  assert.equal(rx2.markdownOnly, true);
  assert.equal(rx2.promptOnly, false);
  const rx2Out = applyRegexScript(rx2, sampleMsg);
  assert.ok(rx2Out.includes('class="hosp-card"'));
  assert.ok(rx2Out.includes('data-hosp-snap=\'{"r":"fantasy","b":85}\''));

  // RX 3：对白气泡三合一负向前瞻（真角色对白命中；代词、叙述动词后缀、思维链/物件小标题全拦截）
  assert.equal(rx3.markdownOnly, true);
  assert.equal(/\(\?<[=!]/.test(rx3.findRegex), false, '严禁使用无界反向后行断言');

  const ok1 = applyRegexScript(rx3, '妮丝：[blush]「才不是因为怕冷才靠过来的。」');
  assert.ok(ok1.includes('class="hosp-bubble"') && ok1.includes('data-speaker="妮丝"') && ok1.includes('data-expr="blush"'));
  const ok2 = applyRegexScript(rx3, '古兰：“今夜雨大，轮班守夜。”');
  assert.ok(ok2.includes('class="hosp-bubble"') && ok2.includes('data-speaker="古兰"'));

  const mustIgnore = [
    '他：“我知道了。”',
    '众人：“好！”',
    '古兰沉声道：“先回旅店。”',
    '木牌上写着：“白石旧修道院”',
    '本轮构思：“先写炉火对话”',
    '告示：“北境封路”',
    '想法：“才不是担心哥哥。”'
  ];
  for (const line of mustIgnore) {
    assert.equal(applyRegexScript(rx3, line).includes('hosp-bubble'), false, '三合一负向前瞻误伤了非说话人行：' + line);
  }
});

console.log(`\nALL ${passed} TEST SUITES PASSED (100% GREEN).`);
