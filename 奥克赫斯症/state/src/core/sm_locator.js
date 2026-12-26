/**
 * @module      sm_locator
 * @updated     2026-12-25 01:02
 * @status      active
 * @reason      新增自 0 楼至目标楼的全链路助手分支链式指纹 computeAssistantChainDigest，使 MVU 清理中间旧楼变量后仍能校验上游有无换版或删改
 * @provides    { digestText, inspectFloor, isWritableAssistantFloor, locateLatestValidFloor, locateLatestAssistantFloor, locateParentAssistantFloor, computeAssistantChainDigest }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  /**
   * 计算文本的确定性内容指纹（FNV-1a 32 位哈希加字符长度），用于识别同楼同分支下的同长度正文编辑
   * @param {string} rawText
   * @returns {string}
   */
  function digestText(rawText) {
    const str = typeof rawText === 'string' ? rawText : '';
    // 0x811c9dc5 = FNV-1a 32-bit 标准初始偏移基数
    let hash = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      // 0x01000193 = FNV-1a 32-bit 质数乘子，用 Math.imul 保证 32 位整数精度
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(16).padStart(8, '0') + ':' + str.length;
  }

  function _resolveSwipeState(msg) {
    const swipeId = (Number.isInteger(msg.swipe_id) && msg.swipe_id >= 0) ? msg.swipe_id : 0;
    if (!Array.isArray(msg.swipes) || msg.swipes.length === 0) {
      return { ok: true, swipeId: swipeId, reason: '' };
    }
    if (swipeId >= msg.swipes.length) {
      return { ok: false, swipeId: swipeId, reason: 'swipe_out_of_range' };
    }
    // 当宿主同时维护 swipes 数组与当前 mes 时，两者必须一致才视为已落稳的有效分支版本
    if (typeof msg.swipes[swipeId] === 'string' && msg.swipes[swipeId] !== msg.mes) {
      return { ok: false, swipeId: swipeId, reason: 'swipe_desync' };
    }
    return { ok: true, swipeId: swipeId, reason: '' };
  }

  /**
   * 检验单层消息的有效性并提取版本定位快照（纯函数，不改原消息）
   * @param {Array} chat
   * @param {number} messageId
   * @returns {Object}
   */
  function inspectFloor(chat, messageId) {
    if (!Array.isArray(chat) || !Number.isInteger(messageId) || messageId < 0 || messageId >= chat.length) {
      return { ok: false, reason: 'floor_out_of_range', messageId: messageId };
    }
    const msg = chat[messageId];
    if (!msg || typeof msg !== 'object') {
      return { ok: false, reason: 'floor_missing', messageId: messageId };
    }
    if (Boolean(msg.is_system) || Boolean(msg.is_hidden)) {
      // 系统通知楼与隐藏楼不参与角色剧情状态读写，防止 latest 写楼落入系统尾楼
      return {
        ok: false,
        reason: msg.is_system ? 'system_floor' : 'hidden_floor',
        messageId: messageId,
        isSystem: Boolean(msg.is_system),
        isHidden: Boolean(msg.is_hidden)
      };
    }
    if (typeof msg.mes !== 'string') {
      return { ok: false, reason: 'invalid_mes_text', messageId: messageId };
    }
    const swipeCheck = _resolveSwipeState(msg);
    if (!swipeCheck.ok) {
      return { ok: false, reason: swipeCheck.reason, messageId: messageId, swipeId: swipeCheck.swipeId };
    }
    return {
      ok: true,
      reason: '',
      messageId: messageId,
      isUser: Boolean(msg.is_user),
      isSystem: false,
      isHidden: false,
      swipeId: swipeCheck.swipeId,
      text: msg.mes,
      digest: digestText(msg.mes)
    };
  }

  /**
   * 判定指定楼层是否允许写入助手状态快照（系统楼、隐藏楼与玩家发言楼均禁止写入角色状态）
   * @param {Array} chat
   * @param {number} messageId
   * @returns {{ok:boolean, reason:string, floor:Object|null}}
   */
  function isWritableAssistantFloor(chat, messageId) {
    const info = inspectFloor(chat, messageId);
    if (!info.ok) {
      return { ok: false, reason: info.reason, floor: null };
    }
    if (info.isUser) {
      return { ok: false, reason: 'user_floor_readonly', floor: null };
    }
    return { ok: true, reason: '', floor: info };
  }

  function _clampUpperBound(chat, maxMessageId) {
    if (!Array.isArray(chat) || chat.length === 0) return -1;
    if (Number.isInteger(maxMessageId)) {
      return Math.min(chat.length - 1, maxMessageId);
    }
    return chat.length - 1;
  }

  /**
   * 倒序定位不晚于上界的最新一条有效消息楼层（含玩家楼或助手楼，自动跳过末尾系统楼与隐藏楼）
   * @param {Array} chat
   * @param {number} [maxMessageId]
   * @returns {Object|null}
   */
  function locateLatestValidFloor(chat, maxMessageId) {
    const start = _clampUpperBound(chat, maxMessageId);
    for (let idx = start; idx >= 0; idx--) {
      const info = inspectFloor(chat, idx);
      if (info.ok) return info;
    }
    return null;
  }

  /**
   * 倒序定位不晚于上界的最新一条有效助手回复楼层（跳过末尾系统楼、隐藏楼及尚未收到回复的玩家输入楼）
   * @param {Array} chat
   * @param {number} [maxMessageId]
   * @returns {Object|null}
   */
  function locateLatestAssistantFloor(chat, maxMessageId) {
    const start = _clampUpperBound(chat, maxMessageId);
    for (let idx = start; idx >= 0; idx--) {
      const info = inspectFloor(chat, idx);
      if (info.ok && !info.isUser) return info;
    }
    return null;
  }

  /**
   * 倒序定位指定目标楼之前的最近一条有效父助手状态楼（右端严格不包含 targetMessageId，与上游父楼搜索对齐）
   * @param {Array} chat
   * @param {number} targetMessageId
   * @returns {Object|null}
   */
  function locateParentAssistantFloor(chat, targetMessageId) {
    if (!Number.isInteger(targetMessageId) || targetMessageId <= 0) return null;
    return locateLatestAssistantFloor(chat, targetMessageId - 1);
  }

  /**
   * 计算从 0 楼至目标楼全部有效助手分支的滚动链式指纹（即使中间旧楼 variables 被清理，上游任意换版、改字或删楼仍会立即改变该指纹）
   * @param {Array} chat
   * @param {number} upToMessageId
   * @returns {string}
   */
  function computeAssistantChainDigest(chat, upToMessageId) {
    if (!Array.isArray(chat) || !Number.isInteger(upToMessageId) || upToMessageId < 0) return '';
    const limit = Math.min(chat.length - 1, upToMessageId);
    let hash = 0x811c9dc5;
    let count = 0;
    for (let i = 0; i <= limit; i++) {
      const info = inspectFloor(chat, i);
      if (!info.ok || info.isUser) continue;
      count++;
      const seg = info.messageId + ':' + info.swipeId + ':' + info.digest + '|';
      for (let k = 0; k < seg.length; k++) {
        hash ^= seg.charCodeAt(k);
        hash = Math.imul(hash, 0x01000193) >>> 0;
      }
    }
    return 'chain:' + count + ':' + hash.toString(16).padStart(8, '0');
  }

  NS.locator = Object.freeze({
    digestText: digestText,
    inspectFloor: inspectFloor,
    isWritableAssistantFloor: isWritableAssistantFloor,
    locateLatestValidFloor: locateLatestValidFloor,
    locateLatestAssistantFloor: locateLatestAssistantFloor,
    locateParentAssistantFloor: locateParentAssistantFloor,
    computeAssistantChainDigest: computeAssistantChainDigest
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
