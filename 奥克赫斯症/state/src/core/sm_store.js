/**
 * @module      sm_store
 * @updated     2026-12-25 00:35
 * @status      active
 * @reason      支持单次事务同时写入公开命名空间与并列内部元数据槽位，避免拆分双槽后产生双倍存盘调用并继续保留第三方兄弟字段
 * @deps        sm_locator
 * @provides    { cloneValue, readSlotContainer, writeSlotNamespace }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  /**
   * JSON 安全深拷贝，隔绝外部对象引用污染内部状态快照
   * @param {*} val
   * @returns {*}
   */
  function cloneValue(val) {
    if (val === null || typeof val !== 'object') return val;
    if (Array.isArray(val)) {
      const outArr = new Array(val.length);
      for (let i = 0; i < val.length; i++) outArr[i] = cloneValue(val[i]);
      return outArr;
    }
    const outObj = {};
    const keys = Object.keys(val);
    for (let k = 0; k < keys.length; k++) {
      const key = keys[k];
      if (val[key] !== undefined && typeof val[key] !== 'function') {
        outObj[key] = cloneValue(val[key]);
      }
    }
    return outObj;
  }

  function _validateBridge(bridge) {
    return Boolean(
      bridge &&
      typeof bridge.getChat === 'function' &&
      typeof bridge.getScope === 'function' &&
      typeof bridge.readMessageVars === 'function' &&
      typeof bridge.writeMessageVars === 'function'
    );
  }

  /**
   * 按明确数字楼号与期望分支读取整表消息变量容器（不触发任何写入）
   * @param {Object} bridge
   * @param {number} messageId
   * @param {number} [expectedSwipeId]
   * @returns {{ok:boolean, reason:string, floor:Object|null, container:Object|null}}
   */
  function readSlotContainer(bridge, messageId, expectedSwipeId) {
    if (!_validateBridge(bridge)) {
      return { ok: false, reason: 'invalid_bridge', floor: null, container: null };
    }
    const locator = NS.locator;
    const chat = bridge.getChat();
    const info = locator.inspectFloor(chat, messageId);
    if (!info.ok) {
      return { ok: false, reason: info.reason, floor: null, container: null };
    }
    if (Number.isInteger(expectedSwipeId) && info.swipeId !== expectedSwipeId) {
      return { ok: false, reason: 'swipe_changed', floor: info, container: null };
    }
    const rawVars = bridge.readMessageVars(messageId, info.swipeId);
    const container = (rawVars && typeof rawVars === 'object' && !Array.isArray(rawVars))
      ? cloneValue(rawVars)
      : {};
    return { ok: true, reason: '', floor: info, container: container };
  }

  function _verifyWritePreconditions(bridge, opts) {
    if (!_validateBridge(bridge) || !opts || typeof opts !== 'object') {
      return { ok: false, reason: 'invalid_write_args', floor: null };
    }
    if (!opts.namespaceKey || typeof opts.namespaceKey !== 'string') {
      return { ok: false, reason: 'invalid_namespace_key', floor: null };
    }
    // 写入前核对聊天作用域，拦截异步更新完成前玩家已切换聊天导致的跨档串写
    if (!opts.chatScope || bridge.getScope() !== opts.chatScope) {
      return { ok: false, reason: 'chat_scope_mismatch', floor: null };
    }
    const chat = bridge.getChat();
    const targetCheck = NS.locator.isWritableAssistantFloor(chat, opts.messageId);
    if (!targetCheck.ok) {
      return { ok: false, reason: targetCheck.reason, floor: null };
    }
    const floor = targetCheck.floor;
    if (Number.isInteger(opts.swipeId) && floor.swipeId !== opts.swipeId) {
      return { ok: false, reason: 'swipe_changed', floor: floor };
    }
    if (typeof opts.expectedDigest === 'string' && opts.expectedDigest && floor.digest !== opts.expectedDigest) {
      return { ok: false, reason: 'digest_changed', floor: floor };
    }
    return { ok: true, reason: '', floor: floor };
  }

  /**
   * 以明确整数楼号写入指定命名空间字段，保留同楼其他扩展字段并在写后二次读回校核
   * @param {Object} bridge
   * @param {Object} opts
   * @returns {{ok:boolean, reason:string, floor:Object|null, container:Object|null}}
   */
  function writeSlotNamespace(bridge, opts) {
    const pre = _verifyWritePreconditions(bridge, opts);
    if (!pre.ok) {
      return { ok: false, reason: pre.reason, floor: pre.floor, container: null };
    }
    const floor = pre.floor;
    const prevRead = readSlotContainer(bridge, floor.messageId, floor.swipeId);
    if (!prevRead.ok) {
      return { ok: false, reason: prevRead.reason, floor: floor, container: null };
    }

    // 先取整表，仅替换本卡受管槽位，原样保留其他扩展或插件在同楼存放的兄弟字段
    const nextContainer = prevRead.container;
    nextContainer[opts.namespaceKey] = cloneValue(opts.value);
    if (opts.extraEntries && typeof opts.extraEntries === 'object') {
      const extraKeys = Object.keys(opts.extraEntries);
      for (let i = 0; i < extraKeys.length; i++) {
        nextContainer[extraKeys[i]] = cloneValue(opts.extraEntries[extraKeys[i]]);
      }
    }

    const writeOk = bridge.writeMessageVars(floor.messageId, floor.swipeId, nextContainer);
    if (writeOk === false) {
      return { ok: false, reason: 'host_write_rejected', floor: floor, container: null };
    }

    // 宿主无法提供底层事务锁，写后立即读回核验作用域与目标分支未发生竞态漂移
    if (bridge.getScope() !== opts.chatScope) {
      return { ok: false, reason: 'post_write_scope_drift', floor: floor, container: null };
    }
    const afterRead = readSlotContainer(bridge, floor.messageId, floor.swipeId);
    if (!afterRead.ok || !afterRead.container || afterRead.container[opts.namespaceKey] === undefined) {
      return { ok: false, reason: 'post_write_verify_failed', floor: floor, container: null };
    }
    return { ok: true, reason: '', floor: floor, container: afterRead.container };
  }

  NS.store = Object.freeze({
    cloneValue: cloneValue,
    readSlotContainer: readSlotContainer,
    writeSlotNamespace: writeSlotNamespace
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
