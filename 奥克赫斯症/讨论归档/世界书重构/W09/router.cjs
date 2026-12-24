/**
 * @module      router
 * @updated     2026-12-24 15:12
 * @status      active
 * @reason      同步原版 SillyTavern checkWorldInfo 的 b.order - a.order 预算准入顺序与常驻基座 ignoreBudget 保席规则
 * @provides    { createInitialRouteState, resolveActiveEntries, filterHistoryForPrompt, simulateSillyTavernScan, matchWorldInfoKey }
 */
'use strict';

// 6 = 规范02 v3.0 第 1.3 节远期历史状态栏对外自动裁剪深度阈值（保留最近 6 条消息内的回执，隐去更早陈旧标签）
const STATUS_BAR_PRUNE_MIN_DEPTH = 6;
// 1.15 = 中文字符折算主流大模型（Qwen/Claude/Gemini）Token 的保守上限系数，用于离线校验 10000 Token 预算水位不截断
const CONSERVATIVE_TOKEN_PER_CHAR = 1.15;

const NISE_PROFILE_COMMENTS = new Set(['角色心智·妮丝', '角色全案·妮丝']);
const FRIENDSHIP_ENTRY_COMMENT = '四人的六对横向友谊';
const HEROINE_PATTERNS = Object.freeze([
  { id: 'nise', re: /妮丝|阿格莉|妮娅|妹妹/ },
  { id: 'isna', re: /伊丝娜|野猫/ },
  { id: 'aurora', re: /奥罗拉|护士长/ },
  { id: 'gulan', re: /古兰|母亲|古兰师傅|教授|导师/ }
]);

/**
 * 生成序章开场默认路由快照（未读退稿信、未入现代、无单次候选事件）
 * @param {Object} [overrides={}]
 * @returns {Object}
 */
function createInitialRouteState(overrides = {}) {
  const baseEvidence = {
    letterRead: false,
    niseConfessedRejection: false,
    nisePresentOnLetterRead: false,
    rejectionJustUnlocked: false,
    nightWatchTruthUncovered: false,
    leonActive: false,
    lynnActive: false
  };
  const baseHooks = {
    candidateOpeningActive: false,
    offscreenOrAftermathActive: false
  };
  return {
    world: 'fantasy',
    // 转场收尾当楼仍为 true，保持原现场快照，确认下一楼实际入场后才置为 false 切入目标场域
    transitionClosingFloor: false,
    outgoingWorld: null,
    act: 1,
    act2FirstArrival: false,
    act4Phase: 'waking_normal',
    act5Phase: 'opening_discovery',
    bothSidesSettled: false,
    disconnected: false,
    // null 代表未显式锁定在场名单（兼容零脚本静态基线默认妮丝在场）；传入数组如 ['gulan'] 时按实际在场名单过滤常驻
    presentNpcs: null,
    ...overrides,
    evidence: { ...baseEvidence, ...(overrides.evidence || {}) },
    turnHooks: { ...baseHooks, ...(overrides.turnHooks || {}) }
  };
}

function _resolveEffectiveWorld(state) {
  if (state.transitionClosingFloor && state.outgoingWorld) {
    return state.outgoingWorld;
  }
  return state.world || 'fantasy';
}

function _isNiseExplicitlyAbsent(state) {
  return Array.isArray(state.presentNpcs) && !state.presentNpcs.includes('nise');
}

/**
 * 对齐原版 SillyTavern parseRegexFromString 的单关键词匹配（支持 /pattern/flags 正则键与普通字面子串键）
 * @param {string} key
 * @param {string} text
 * @returns {boolean}
 */
function matchWorldInfoKey(key, text) {
  if (typeof key !== 'string' || !key) return false;
  const regexMatch = /^\/([\w\W]+?)\/([gimsuy]*)$/.exec(key);
  if (regexMatch) {
    return new RegExp(regexMatch[1], regexMatch[2]).test(text);
  }
  return text.includes(key);
}

function _countReferencedHeroines(scanBuffer, presentNpcs) {
  const found = new Set(Array.isArray(presentNpcs) ? presentNpcs.filter(id => HEROINE_PATTERNS.some(h => h.id === id)) : []);
  for (const h of HEROINE_PATTERNS) {
    if (h.re.test(scanBuffer)) {
      found.add(h.id);
    }
  }
  return found.size;
}

function _matchDynamicGate(dynEntry, state, effectiveWorld) {
  const ev = state.evidence || {};
  const hooks = state.turnHooks || {};
  if (dynEntry.world !== 'any' && dynEntry.world !== effectiveWorld) {
    return { active: false };
  }
  const gateTable = {
    rejection_evidence: () => Boolean(ev.letterRead || ev.niseConfessedRejection),
    modern_active: () => effectiveWorld === 'modern' && state.act >= 2,
    modern_lynn_active: () => effectiveWorld === 'modern' && state.act >= 2 && Boolean(ev.lynnActive),
    act2_first_arrival: () => effectiveWorld === 'modern' && state.act === 2 && Boolean(state.act2FirstArrival),
    act2_3_modern: () => effectiveWorld === 'modern' && (state.act === 2 || state.act === 3),
    act4_waking_normal: () => effectiveWorld === 'fantasy' && state.act === 4 && state.act4Phase === 'waking_normal',
    act4_plus_decline: () => effectiveWorld === 'fantasy' && state.act >= 4 && state.act4Phase === 'decline',
    act5_opening_discovery: () => state.act === 5 && state.act5Phase === 'opening_discovery',
    // 尾声完全断联后卸载第五幕夜晚凝神与同步规则，仅保留各自独立续玩
    act5_plus_connected: () => state.act >= 5 && state.act5Phase !== 'opening_discovery' && !state.disconnected,
    // 守夜共鸣与清醒意志底里须在第五幕实际查明真相后（或进入第六幕交接期）才挂载，防调查首轮全知剧透
    act5_truth_uncovered: () => (state.act >= 5 && state.act5Phase !== 'opening_discovery' && Boolean(ev.nightWatchTruthUncovered)) || state.act >= 6,
    act6_plus: () => state.act >= 6,
    epilogue_both_settled: () => state.act >= 6 && Boolean(state.bothSidesSettled),
    turn_candidate_hook: () => Boolean(hooks.candidateOpeningActive),
    offscreen_or_aftermath: () => Boolean(hooks.offscreenOrAftermathActive)
  };
  const checker = gateTable[dynEntry.gate];
  const active = checker ? checker() : false;
  if (!active) return { active: false };

  // 02.07 知情细分：仅独自读到信纸后半页时只提供信件退稿事实，且解锁当轮直注、后续轮次退回话题词按需召回
  if (dynEntry.gate === 'rejection_evidence') {
    const contentOverride = (!ev.niseConfessedRejection && !ev.nisePresentOnLetterRead)
      ? (dynEntry.letterFactOnlyContent || dynEntry.content)
      : dynEntry.content;
    return { active: true, contentOverride, forceConstant: Boolean(ev.rejectionJustUnlocked) };
  }
  return { active: true };
}

/**
 * 根据当前分支有效状态快照，纯函数计算出本轮允许挂载的静态与动态世界书条目集合
 * @param {Object} staticCard   编译出的 Spec V2 静态角色卡对象
 * @param {Object} dynamicBundle 编译出的动态反向注入包对象
 * @param {Object} [rawState]   当前分支状态快照
 * @returns {Array<Object>}     标准化后的可扫描条目列表
 */
function resolveActiveEntries(staticCard, dynamicBundle, rawState = {}) {
  const state = createInitialRouteState(rawState);
  const effectiveWorld = _resolveEffectiveWorld(state);
  const niseAbsent = _isNiseExplicitlyAbsent(state);
  const ev = state.evidence || {};
  const activeList = [];

  for (const entry of staticCard.data.character_book.entries) {
    const scopeInfo = dynamicBundle.staticScopeMap[entry.id];
    const scope = scopeInfo ? scopeInfo.worldScope : 'fantasy';
    const isLeon = entry.comment === '学院旧识·莱昂';
    const enabledInBranch = isLeon ? Boolean(ev.leonActive) : Boolean(entry.enabled);
    const worldAllowed = scope === 'shared' || scope === effectiveWorld;

    if (enabledInBranch && worldAllowed) {
      // 妮丝不在场时将其双轨档案从常驻降为按名字/妹妹召回，避免与古兰/奥罗拉/伊丝娜单人独处时空耗预算
      const effectiveConstant = (NISE_PROFILE_COMMENTS.has(entry.comment) && niseAbsent) ? false : entry.constant;
      activeList.push({
        uid: 'static_' + entry.id,
        comment: entry.comment,
        keys: entry.keys,
        constant: effectiveConstant,
        ignoreBudget: Boolean(effectiveConstant && entry.extensions && entry.extensions.ignore_budget),
        depth: entry.extensions.depth,
        order: entry.insertion_order,
        content: entry.content
      });
    }
  }

  for (const dyn of dynamicBundle.entries) {
    const decision = _matchDynamicGate(dyn, state, effectiveWorld);
    if (decision.active) {
      const baseConstant = (NISE_PROFILE_COMMENTS.has(dyn.comment) && niseAbsent) ? false : dyn.constant;
      const effConst = Boolean(decision.forceConstant || baseConstant);
      activeList.push({
        uid: dyn.id,
        comment: dyn.comment,
        keys: dyn.keys,
        constant: effConst,
        ignoreBudget: effConst,
        depth: dyn.depth,
        order: dyn.order,
        content: decision.contentOverride || dyn.content
      });
    }
  }

  return activeList;
}

/**
 * 对外发送与扫描前清洗聊天历史（不修改原始存档消息）：
 * 1. 剥除距离末尾 >= 6 楼的旧 <status_bar> 回执；
 * 2. 剔除标记为仅读者可见（{{user}} 未在场且未获转述）的旁场私聊段落或整楼旁场。
 * @param {Array<{role:string, content:string, audience?:string, relayedToUser?:boolean}>} messages
 * @returns {Array<{role:string, content:string}>}
 */
function filterHistoryForPrompt(messages) {
  const total = messages.length;
  const cleaned = [];

  for (let i = 0; i < total; i++) {
    const msg = messages[i];
    const distFromEnd = total - 1 - i;
    if (msg.audience === 'reader_only' && !msg.relayedToUser) {
      continue;
    }
    let text = String(msg.content || '');
    // 支持单楼内穿插旁场标记 <!-- cutaway:reader_only -->...<!-- /cutaway --> 的对外剥离
    text = text.replace(/<!--\s*cutaway:reader_only\s*-->[\s\S]*?<!--\s*\/cutaway\s*-->/g, '').trim();
    if (distFromEnd >= STATUS_BAR_PRUNE_MIN_DEPTH) {
      text = text.replace(/<status_bar>[\s\S]*?<\/status_bar>/g, '').trim();
    }
    if (text) {
      cleaned.push({ role: msg.role, content: text });
    }
  }
  return cleaned;
}

/**
 * 模拟原版 SillyTavern 非递归世界书扫描、预算核验与深度排序（禁止条目间互相递归唤起）
 * @param {Array<Object>} activeEntries 当前已挂载的可用条目（由 resolveActiveEntries 产出）
 * @param {Array<{role:string, content:string}>} rawMessages 原始聊天历史（含开场白与本轮用户输入）
 * @param {Object} [options={}]
 * @returns {{activated: Array<Object>, scanBuffer: string, estimatedTokens: number, budgetExceeded: boolean}}
 */
function simulateSillyTavernScan(activeEntries, rawMessages, options = {}) {
  const scanDepth = options.scanDepth ?? 4;
  const tokenBudget = options.tokenBudget ?? 10000;
  const presentNpcs = options.presentNpcs ?? null;
  const promptMessages = filterHistoryForPrompt(rawMessages);
  const scanWindow = promptMessages.slice(-scanDepth);
  const scanBuffer = scanWindow.map(m => m.content).join('\n');
  const referencedHeroines = _countReferencedHeroines(scanBuffer, presentNpcs);

  const matched = activeEntries.filter(entry => {
    if (entry.constant) return true;
    const hitKey = Array.isArray(entry.keys) && entry.keys.length > 0 && entry.keys.some(k => matchWorldInfoKey(k, scanBuffer));
    if (!hitKey) return false;
    // 06.02 六对横向友谊仅在点名“朋友们/姐妹”或同轮至少涉及两位女性角色时才激活，防止单人独处约会时误注群像摩擦
    if (entry.comment === FRIENDSHIP_ENTRY_COMMENT) {
      return /朋友们|姐妹/.test(scanBuffer) || referencedHeroines >= 2;
    }
    return true;
  });

  // 第一步：严格对齐原版 SillyTavern sortFn (b.order - a.order) 准入顺序，常驻核心条目通过 ignoreBudget 保障中小上下文不丢基座
  matched.sort((a, b) => b.order - a.order);

  let usedTokens = 0;
  let budgetExceeded = false;
  const activated = [];
  for (const entry of matched) {
    const est = Math.ceil(entry.content.length * CONSERVATIVE_TOKEN_PER_CHAR);
    if (!entry.ignoreBudget && (budgetExceeded || usedTokens + est > tokenBudget)) {
      budgetExceeded = true;
      continue;
    }
    usedTokens += est;
    activated.push(entry);
  }

  // 第二步：准入条目按实际注入深度由远及近（depth 数值大代表离末尾远、先排列；同深度按 order 升序）排布
  activated.sort((a, b) => (b.depth - a.depth) || (a.order - b.order));

  return { activated, promptMessages, scanBuffer, estimatedTokens: usedTokens, budgetExceeded };
}

module.exports = {
  STATUS_BAR_PRUNE_MIN_DEPTH,
  createInitialRouteState,
  resolveActiveEntries,
  filterHistoryForPrompt,
  simulateSillyTavernScan,
  matchWorldInfoKey
};
