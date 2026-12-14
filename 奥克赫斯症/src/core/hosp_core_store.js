/**
 * @module      hosp_core_store
 * @updated     2026-12-12 10:08
 * @status      active
 * @reason      建立领域无关的状态容器与24楼滑动检查点回滚器，保障按聊天会话隔离、原子落盘与删楼重roll无损恢复
 * @deps        无
 * @provides    { MAX_CHECKPOINTS, deepClone, createMemoryStorage, createStore }
 */
(function (root) {
  'use strict';

  // 24 = 默认检查点保留上限：覆盖重 roll / 删楼回退需求并控制单会话存档体积
  var MAX_CHECKPOINTS = 24;

  function deepClone(value) {
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(deepClone);
    var out = {};
    var keys = Object.keys(value);
    for (var i = 0; i < keys.length; i++) {
      out[keys[i]] = deepClone(value[keys[i]]);
    }
    return out;
  }

  /**
   * 创建内存存储适配器（用于无头自动化测试或宿主无持久化接口时的安全兜底）
   */
  function createMemoryStorage() {
    var bucket = Object.create(null);
    return {
      read: function (key) {
        return Object.prototype.hasOwnProperty.call(bucket, key) ? deepClone(bucket[key]) : null;
      },
      write: function (key, payload) {
        bucket[key] = deepClone(payload);
      },
      remove: function (key) {
        delete bucket[key];
      }
    };
  }

  function _normalizeRecord(raw, initialFactory, migrateFn) {
    var baseState = raw && raw.state ? migrateFn(deepClone(raw.state)) : initialFactory();
    var rawCps = raw && Array.isArray(raw.checkpoints) ? raw.checkpoints : [];
    var checkpoints = rawCps.map(function (cp) {
      return {
        messageIndex: Number(cp.messageIndex),
        state: migrateFn(deepClone(cp.state)),
        meta: cp.meta ? deepClone(cp.meta) : {}
      };
    });
    return { state: baseState, checkpoints: checkpoints };
  }

  /**
   * 创建按会话隔离的状态容器实例
   * @param {Object} options { initialFactory, migrateFn, maxCheckpoints, storage, keyPrefix }
   */
  function createStore(options) {
    var opts = options || {};
    var initialFactory = typeof opts.initialFactory === 'function' ? opts.initialFactory : function () { return {}; };
    var migrateFn = typeof opts.migrateFn === 'function' ? opts.migrateFn : function (s) { return s; };
    var maxCheckpoints = Number.isInteger(opts.maxCheckpoints) && opts.maxCheckpoints > 0
      ? opts.maxCheckpoints
      : MAX_CHECKPOINTS;
    var storage = opts.storage || createMemoryStorage();
    var keyPrefix = typeof opts.keyPrefix === 'string' ? opts.keyPrefix : 'hosp_chat_';
    var cache = Object.create(null);

    function _key(chatId) {
      return keyPrefix + String(chatId || 'default');
    }

    function _ensure(chatId) {
      var k = _key(chatId);
      if (cache[k]) return cache[k];
      var persisted = storage.read(k);
      cache[k] = _normalizeRecord(persisted, initialFactory, migrateFn);
      return cache[k];
    }

    function _persistAtomic(chatId, candidateRecord) {
      var k = _key(chatId);
      // 须先完成外部持久化写入，成功后才替换内存缓存，确保写入失败时原状态分毫不改
      storage.write(k, deepClone(candidateRecord));
      cache[k] = candidateRecord;
    }

    function load(chatId) {
      var k = _key(chatId);
      delete cache[k];
      return deepClone(_ensure(chatId).state);
    }

    function getState(chatId) {
      return deepClone(_ensure(chatId).state);
    }

    function listCheckpoints(chatId) {
      return _ensure(chatId).checkpoints.map(function (cp) {
        return { messageIndex: cp.messageIndex, meta: deepClone(cp.meta) };
      });
    }

    /**
     * 原子提交某楼结算结果并写入滑动检查点
     */
    function commitTurn(chatId, messageIndex, nextState, meta) {
      var idx = Number(messageIndex);
      if (!Number.isInteger(idx) || idx < 0) {
        throw new Error('Invalid messageIndex for commitTurn: ' + messageIndex);
      }
      var current = _ensure(chatId);
      var migratedNext = migrateFn(deepClone(nextState));
      var filtered = current.checkpoints.filter(function (cp) { return cp.messageIndex < idx; });
      filtered.push({
        messageIndex: idx,
        state: deepClone(migratedNext),
        meta: meta ? deepClone(meta) : {}
      });
      if (filtered.length > maxCheckpoints) {
        filtered = filtered.slice(filtered.length - maxCheckpoints);
      }
      var candidate = { state: migratedNext, checkpoints: filtered };
      _persistAtomic(chatId, candidate);
      return deepClone(migratedNext);
    }

    /**
     * 更新当前状态但不新建楼层检查点（用于本地胶囊直通动作）
     */
    function saveState(chatId, nextState) {
      var current = _ensure(chatId);
      var migratedNext = migrateFn(deepClone(nextState));
      var cps = deepClone(current.checkpoints);
      if (cps.length > 0) {
        cps[cps.length - 1].state = deepClone(migratedNext);
      }
      var candidate = { state: migratedNext, checkpoints: cps };
      _persistAtomic(chatId, candidate);
      return deepClone(migratedNext);
    }

    /**
     * 回滚至不晚于 targetMessageIndex 的最近检查点；若目标楼层早于全部检查点则恢复初始状态
     */
    function rollbackTo(chatId, targetMessageIndex) {
      var target = Number(targetMessageIndex);
      var current = _ensure(chatId);
      var kept = current.checkpoints.filter(function (cp) { return cp.messageIndex <= target; });
      var restored = kept.length > 0 ? deepClone(kept[kept.length - 1].state) : initialFactory();
      var candidate = { state: restored, checkpoints: kept };
      _persistAtomic(chatId, candidate);
      return deepClone(restored);
    }

    function reset(chatId) {
      var k = _key(chatId);
      var fresh = { state: initialFactory(), checkpoints: [] };
      _persistAtomic(chatId, fresh);
      return deepClone(fresh.state);
    }

    return Object.freeze({
      load: load,
      getState: getState,
      listCheckpoints: listCheckpoints,
      commitTurn: commitTurn,
      saveState: saveState,
      rollbackTo: rollbackTo,
      reset: reset
    });
  }

  var api = Object.freeze({
    MAX_CHECKPOINTS: MAX_CHECKPOINTS,
    deepClone: deepClone,
    createMemoryStorage: createMemoryStorage,
    createStore: createStore
  });

  root.HOSP_CORE_STORE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
