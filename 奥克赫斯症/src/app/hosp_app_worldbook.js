/**
 * @module      hosp_app_worldbook
 * @updated     2026-12-12 10:12
 * @status      active
 * @reason      实现动态反向注入世界书挂载同步器，按worldFlags与破表好感区间精准挂载/回档卸载，并在用户绑定自定义世界书时以scan_depth=4安全回退注入
 * @deps        HOSP_APP_DATA
 * @provides    { SCAN_DEPTH_FALLBACK, evaluatePackActive, selectActivePacks, collectFallbackInjection, syncChatWorldbook }
 */
(function (root) {
  'use strict';

  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);

  // 4 = 规范02 第2.3.4条规定的自定义世界书回退关键词扫描深度
  var SCAN_DEPTH_FALLBACK = 4;

  function _resolveFlag(world, flagName) {
    if (flagName === 'in_modern') return world.realm === DATA.REALMS.MODERN;
    return Boolean(world.flags && world.flags[flagName]);
  }

  function _matchFlagList(world, flagList) {
    for (var i = 0; i < flagList.length; i++) {
      var token = String(flagList[i] || '');
      var negate = token.charAt(0) === '!';
      var name = negate ? token.slice(1) : token;
      var actual = _resolveFlag(world, name);
      if (negate ? actual : !actual) return false;
    }
    return true;
  }

  /**
   * 判定单个 preinjected-worldbook 包在当前世界状态下是否应激活
   * @param {Object} pack 预注入包声明
   * @param {Object} world 当前状态
   */
  function evaluatePackActive(pack, world) {
    if (!pack || !world) return false;
    if (pack.requiredFlag && !_resolveFlag(world, pack.requiredFlag)) return false;
    if (Array.isArray(pack.worldFlags) && pack.worldFlags.length && !_matchFlagList(world, pack.worldFlags)) {
      return false;
    }
    var bond = world.nise ? Number(world.nise.bond) : DATA.LIMITS.BOND_INIT;
    if (typeof pack.minAffection === 'number' && bond < pack.minAffection) return false;
    if (typeof pack.maxAffection === 'number' && bond > pack.maxAffection) return false;
    return true;
  }

  /**
   * 从全量预注入包中筛选激活与待卸载列表
   */
  function selectActivePacks(world, packs) {
    var list = Array.isArray(packs) ? packs : [];
    var activePacks = [];
    var inactivePackIds = [];
    for (var i = 0; i < list.length; i++) {
      if (evaluatePackActive(list[i], world)) activePacks.push(list[i]);
      else inactivePackIds.push(list[i].id);
    }
    return { activePacks: activePacks, inactivePackIds: inactivePackIds };
  }

  function _matchesRecentText(keys, corpus) {
    if (!Array.isArray(keys) || !keys.length) return false;
    var hay = String(corpus || '').toLowerCase();
    for (var i = 0; i < keys.length; i++) {
      var kw = String(keys[i] || '').trim().toLowerCase();
      if (kw && hay.indexOf(kw) >= 0) return true;
    }
    return false;
  }

  /**
   * 宿主绑定自定义世界书或无写入权限时的安全回退拼接（不覆写用户书）
   * @param {Object} world 当前状态
   * @param {Array<Object>} packs 全部预注入包
   * @param {Array<string>} recentMessages 最近若干楼文本
   */
  function collectFallbackInjection(world, packs, recentMessages) {
    var selected = selectActivePacks(world, packs);
    var tail = Array.isArray(recentMessages) ? recentMessages.slice(-SCAN_DEPTH_FALLBACK) : [];
    var corpus = tail.join('\n');
    var chunks = [];

    for (var i = 0; i < selected.activePacks.length; i++) {
      var entries = selected.activePacks[i].entries || [];
      for (var j = 0; j < entries.length; j++) {
        var entry = entries[j];
        var isConst = entry.strategy && entry.strategy.type === 'constant';
        var keys = entry.strategy && Array.isArray(entry.strategy.keys) ? entry.strategy.keys : [];
        if (isConst || _matchesRecentText(keys, corpus)) {
          chunks.push(entry.content);
        }
      }
    }

    return {
      activePackIds: selected.activePacks.map(function (p) { return p.id; }),
      fallbackText: chunks.join('\n\n')
    };
  }

  /**
   * 同步当前聊天世界书（支持自动卸载旧界条目及用户自定义书安全降级）
   * @param {Object} world 当前状态
   * @param {Array<Object>} packs 预注入世界书包列表
   * @param {Object} [hostApi] { isUserCustomBook, getEntries, replaceEntries }
   * @param {Array<string>} [recentMessages] 最近消息（供降级扫描）
   */
  function syncChatWorldbook(world, packs, hostApi, recentMessages) {
    var selected = selectActivePacks(world, packs);
    var activePackIds = selected.activePacks.map(function (p) { return p.id; });
    var canWrite = Boolean(
      hostApi &&
      typeof hostApi.getEntries === 'function' &&
      typeof hostApi.replaceEntries === 'function' &&
      !(typeof hostApi.isUserCustomBook === 'function' && hostApi.isUserCustomBook())
    );

    if (!canWrite) {
      var fb = collectFallbackInjection(world, packs, recentMessages);
      return {
        mode: 'fallback',
        mountedCount: 0,
        removedCount: 0,
        activePackIds: activePackIds,
        fallbackText: fb.fallbackText
      };
    }

    var existing = hostApi.getEntries() || [];
    var preserved = [];
    var prevHospCount = 0;
    for (var i = 0; i < existing.length; i++) {
      var item = existing[i];
      if (item && item.extra && item.extra.hosp_preinjected_id) {
        prevHospCount += 1;
      } else {
        preserved.push(item);
      }
    }

    var nextManaged = [];
    for (var p = 0; p < selected.activePacks.length; p++) {
      var packEntries = selected.activePacks[p].entries || [];
      for (var e = 0; e < packEntries.length; e++) {
        nextManaged.push(packEntries[e]);
      }
    }

    hostApi.replaceEntries(preserved.concat(nextManaged));
    return {
      mode: 'chat_worldbook',
      mountedCount: nextManaged.length,
      removedCount: Math.max(0, prevHospCount - nextManaged.length),
      activePackIds: activePackIds,
      fallbackText: ''
    };
  }

  var api = Object.freeze({
    SCAN_DEPTH_FALLBACK: SCAN_DEPTH_FALLBACK,
    evaluatePackActive: evaluatePackActive,
    selectActivePacks: selectActivePacks,
    collectFallbackInjection: collectFallbackInjection,
    syncChatWorldbook: syncChatWorldbook
  });

  root.HOSP_APP_WORLDBOOK = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
