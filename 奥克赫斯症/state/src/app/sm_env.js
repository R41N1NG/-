/**
 * @module      sm_env
 * @updated     2026-12-25 20:20
 * @status      active
 * @reason      补齐宿主管线小写事件名回退及助手总线 tavern_events/eventMakeLast 挂接支持，保障外部预设改写前后均可稳定清洗
 * @deps        sm_store
 * @provides    { resolveHostWindow, createLiveHostEnv }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});
  const CARD_TITLE_PREFIX = '霜叶谷的初雪';

  function resolveHostWindow(localWin) {
    try {
      if (localWin && localWin.parent && localWin.parent !== localWin && localWin.parent.document) {
        return localWin.parent;
      }
    } catch (err) { /* 跨域隔离环境安全退回当前窗口 */ }
    return localWin;
  }

  function _getActiveCharacter(context) {
    if (!context || context.groupId) return null;
    const cid = context.characterId;
    return (cid !== undefined && cid !== null && cid !== '' && context.characters) ? context.characters[cid] : null;
  }

  function _deleteExtensionPromptKey(context, promptId) {
    if (context && context.extensionPrompts && typeof context.extensionPrompts === 'object') {
      delete context.extensionPrompts[promptId];
    }
    if (context && context.extension_prompts && typeof context.extension_prompts === 'object') {
      delete context.extension_prompts[promptId];
    }
  }

  function _resolveEventKey(eventName, mapA, mapB) {
    if (mapA && mapA[eventName]) return mapA[eventName];
    if (mapB && mapB[eventName]) return mapB[eventName];
    return (typeof eventName === 'string' && /^[A-Z0-9_]+$/.test(eventName)) ? eventName.toLowerCase() : eventName;
  }

  function _pickHelperFn(localWin, hostWin, th, prop) {
    if (localWin && typeof localWin[prop] === 'function') return { fn: localWin[prop], ctx: localWin };
    if (th && typeof th[prop] === 'function') return { fn: th[prop], ctx: th };
    if (hostWin && typeof hostWin[prop] === 'function') return { fn: hostWin[prop], ctx: hostWin };
    return null;
  }

  function _getHelperProp(localWin, hostWin, th, prop) {
    if (localWin && localWin[prop]) return localWin[prop];
    if (th && th[prop]) return th[prop];
    return (hostWin && hostWin[prop]) || null;
  }

  function _wrapHelperStop(stopHandle, off, key, handler) {
    if (typeof stopHandle === 'function') return stopHandle;
    if (stopHandle && typeof stopHandle.stop === 'function') return function () { stopHandle.stop(); };
    return function () { try { if (off) off.fn.call(off.ctx, key, handler); } catch (err) { /* 卸载容错 */ } };
  }

  /**
   * 构造绑定到真实酒馆窗口的宿主环境连接器
   * @param {Object} localWin
   * @returns {Object}
   */
  function createLiveHostEnv(localWin) {
    const hostWin = resolveHostWindow(localWin);
    const th = (localWin && localWin.TavernHelper) || (hostWin && hostWin.TavernHelper) || null;

    function getContext() {
      try {
        return (hostWin && hostWin.SillyTavern && typeof hostWin.SillyTavern.getContext === 'function')
          ? hostWin.SillyTavern.getContext()
          : null;
      } catch (err) { return null; }
    }

    function isOurCard() {
      const ch = _getActiveCharacter(getContext());
      if (!ch) return false;
      const ext = ch.data && ch.data.extensions;
      if (ext && (ext.okh_state || ext.okh_ui)) return true;
      return String(ch.name || '').indexOf(CARD_TITLE_PREFIX) === 0 || String(ch.avatar || '').indexOf(CARD_TITLE_PREFIX) === 0;
    }

    function hasHostBus() {
      const context = getContext();
      return Boolean(context && context.eventSource && typeof context.eventSource.on === 'function');
    }

    function getSealedPack() {
      const ch = _getActiveCharacter(getContext());
      const ext = ch && ch.data && ch.data.extensions && ch.data.extensions.okh_state;
      return (ext && typeof ext.sealedPack === 'string') ? ext.sealedPack : '';
    }

    function getScope() {
      const context = getContext();
      if (!context) return '';
      const cid = context.characterId;
      const charPart = (cid !== undefined && cid !== null && cid !== '') ? String(cid) : CARD_TITLE_PREFIX;
      return charPart + '::' + String(context.chatId || context.chat_id || 'default');
    }

    function getChat() {
      const context = getContext();
      return (context && Array.isArray(context.chat)) ? context.chat : null;
    }

    function getUserName() {
      const context = getContext();
      const raw = context && (context.name1 || context.userName);
      return typeof raw === 'string' ? raw.trim() : '';
    }

    function getCharName() {
      const context = getContext();
      const ch = _getActiveCharacter(context);
      const raw = (context && context.name2) || (ch && ch.name) || '';
      return typeof raw === 'string' ? raw.trim() : '';
    }

    function readMessageVars(messageId, swipeId) {
      const chat = getChat();
      const msg = (chat && chat[messageId]) ? chat[messageId] : null;
      if (!msg) return {};
      const activeSwipe = Number.isInteger(msg.swipe_id) ? msg.swipe_id : 0;
      if (th && typeof th.getVariables === 'function' && swipeId === activeSwipe) {
        try {
          const res = th.getVariables({ type: 'message', message_id: messageId });
          if (res && typeof res === 'object') return res;
        } catch (err) { /* 助手接口异常时退回原消息 variables 槽位直读 */ }
      }
      return (Array.isArray(msg.variables) && msg.variables[swipeId] && typeof msg.variables[swipeId] === 'object')
        ? msg.variables[swipeId]
        : {};
    }

    function _requestHostSave() {
      const context = getContext();
      const saveFn = context && (context.saveChatConditional || context.saveChatDebounced || context.saveChat);
      if (typeof saveFn === 'function') {
        try { saveFn.call(context); } catch (err) { /* 离线环境忽略存盘异常 */ }
      }
    }

    function _canWriteRawMessage(msg, swipeId) {
      if (!msg || Boolean(msg.is_system) || Boolean(msg.is_hidden) || Boolean(msg.is_user)) return false;
      return swipeId === (Number.isInteger(msg.swipe_id) ? msg.swipe_id : 0);
    }

    function writeMessageVars(messageId, swipeId, nextContainer) {
      const chat = getChat();
      const msg = (chat && chat[messageId]) ? chat[messageId] : null;
      if (!_canWriteRawMessage(msg, swipeId)) return false;
      // 严禁传 'latest'，必须传明确非负整数 messageId，杜绝末尾有系统消息时写错楼层
      if (th && typeof th.replaceVariables === 'function') {
        try {
          th.replaceVariables(nextContainer, { type: 'message', message_id: messageId });
          return true;
        } catch (err) { /* 退回消息层槽位持久化 */ }
      }
      try {
        if (!Array.isArray(msg.variables)) msg.variables = [];
        msg.variables[swipeId] = NS.store.cloneValue(nextContainer);
        _requestHostSave();
        return true;
      } catch (err) {
        return false;
      }
    }

    function setPrompt(promptId, content, depth, role) {
      const context = getContext();
      if (!context || typeof context.setExtensionPrompt !== 'function') return false;
      // 1 = extension_prompt_types.IN_CHAT，scan=false 杜绝注入文本二次触发世界书递归扫描
      context.setExtensionPrompt(promptId, content, 1, depth, false, role);
      return true;
    }

    function clearPrompt(promptId) {
      const context = getContext();
      if (!context) return;
      if (typeof context.setExtensionPrompt === 'function') context.setExtensionPrompt(promptId, '', -1, 0, false, 0);
      _deleteExtensionPromptKey(context, promptId);
    }

    function injectOnce(items) {
      return (th && typeof th.injectPrompts === 'function') ? th.injectPrompts(items, { once: true }) : null;
    }

    function onHostEvent(eventName, handler, makeLast) {
      const context = getContext();
      const src = context && context.eventSource;
      const types = context && (context.eventTypes || context.event_types);
      const key = _resolveEventKey(eventName, types, null);
      if (!src || !key || typeof src.on !== 'function') return function () {};
      if (makeLast === true && typeof src.makeLast === 'function') src.makeLast(key, handler);
      else src.on(key, handler);
      return function () {
        try {
          const offFn = src.removeListener || src.off;
          if (typeof offFn === 'function') offFn.call(src, key, handler);
        } catch (err) { /* 卸载时宿主已释放则忽略 */ }
      };
    }

    function onHelperEvent(eventName, handler, makeLast) {
      const curTh = th || _getHelperProp(localWin, hostWin, null, 'TavernHelper');
      const reg = (makeLast === true && _pickHelperFn(localWin, hostWin, curTh, 'eventMakeLast'))
        || _pickHelperFn(localWin, hostWin, curTh, 'eventOn');
      if (!reg) return function () {};
      const off = _pickHelperFn(localWin, hostWin, curTh, 'eventRemoveListener');
      const tvEvents = _getHelperProp(localWin, hostWin, curTh, 'tavern_events');
      const context = getContext();
      const key = _resolveEventKey(eventName, tvEvents, context && (context.eventTypes || context.event_types));
      try {
        return _wrapHelperStop(reg.fn.call(reg.ctx, key, handler), off, key, handler);
      } catch (err) { return function () {}; }
    }

    function notifyUpdated(detail) {
      if (!hostWin || typeof hostWin.dispatchEvent !== 'function' || typeof hostWin.CustomEvent !== 'function') return;
      try {
        hostWin.dispatchEvent(new hostWin.CustomEvent('okh:state-updated', { detail: detail || null }));
      } catch (err) { /* 离线无 DOM 事件构造器时静默忽略 */ }
    }

    function replaceZeroFloorMessage(nextText) {
      const chat = getChat();
      const msg0 = (chat && chat[0]) ? chat[0] : null;
      if (!msg0 || Boolean(msg0.is_user) || Boolean(msg0.is_system) || typeof nextText !== 'string' || !nextText.trim()) {
        return false;
      }
      if (th && typeof th.setChatMessages === 'function') {
        try {
          th.setChatMessages([{ message_id: 0, message: nextText, swipes: [nextText], swipe_id: 0 }], { refresh: 'affected' });
        } catch (err) { /* 助手版本签名差异时由下方原生槽位同步兜底 */ }
      }
      msg0.mes = nextText;
      msg0.swipes = [nextText];
      msg0.swipe_id = 0;
      if (!Object.isFrozen(msg0.variables)) msg0.variables = [{}];
      _requestHostSave();
      return true;
    }

    function restoreRawZeroMessage(backupMsg0) {
      const chat = getChat();
      if (!chat || !chat[0] || !backupMsg0) return false;
      chat[0] = NS.store.cloneValue(backupMsg0);
      _requestHostSave();
      return true;
    }

    return {
      hostWin: hostWin, isOurCard: isOurCard, hasHostBus: hasHostBus, getSealedPack: getSealedPack,
      getScope: getScope, getChat: getChat, getUserName: getUserName, getCharName: getCharName,
      readMessageVars: readMessageVars, writeMessageVars: writeMessageVars,
      replaceZeroFloorMessage: replaceZeroFloorMessage, restoreRawZeroMessage: restoreRawZeroMessage,
      setPrompt: setPrompt, clearPrompt: clearPrompt, injectOnce: injectOnce,
      onHostEvent: onHostEvent, onHelperEvent: onHelperEvent, notifyUpdated: notifyUpdated
    };
  }

  NS.env = Object.freeze({
    resolveHostWindow: resolveHostWindow,
    createLiveHostEnv: createLiveHostEnv
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
