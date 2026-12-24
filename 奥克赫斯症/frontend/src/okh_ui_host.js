/**
 * @module      okh_ui_host
 * @updated     2026-12-24 23:38
 * @status      active
 * @reason      优先从同卡 A03 状态机按 D74 已揭示楼层游标只读获取经校验的有效版本状态，无状态机时平滑回退宿主变量
 * @provides    { createHost }
 */
OKH.host = (function () {
  'use strict';

  const CARD_NAME = '霜叶谷的初雪';

  function createHost() {
    let hostWin = window;
    try {
      if (window.parent && window.parent !== window && window.parent.document) {
        hostWin = window.parent;
      }
    } catch (err) {
      // 跨域沙盒受限时安全退回当前窗口，保证预览页或隔离环境不抛未捕获异常
      hostWin = window;
    }
    const hostDoc = hostWin.document;
    let layoutTimer = 0;

    function ctx() {
      try {
        return hostWin.SillyTavern && typeof hostWin.SillyTavern.getContext === 'function'
          ? hostWin.SillyTavern.getContext()
          : null;
      } catch (err) {
        return null;
      }
    }
    function currentChar() {
      const context = ctx();
      if (!context || context.groupId) return null;
      const id = context.characterId;
      if (id === undefined || id === null || id === '') return null;
      return context.characters ? context.characters[id] || null : null;
    }
    function isOurCard() {
      const ch = currentChar();
      if (!ch) return false;
      const ext = ch.data && ch.data.extensions;
      if (ext && ext.okh_ui) return true;
      // 兼容重复导入自动加序号（如 霜叶谷的初雪2.png）且角色数据处于懒加载未展开态时的识别
      return String(ch.name || '').indexOf(CARD_NAME) === 0 || String(ch.avatar || '').indexOf(CARD_NAME) === 0;
    }
    function readAssets(ch) {
      const ext = ch && ch.data && ch.data.extensions;
      return (ext && ext.okh_ui && ext.okh_ui.assets) || null;
    }
    async function loadAssets() {
      let found = readAssets(currentChar());
      const context = ctx();
      // 兼容开启「懒加载角色数据」的酒馆配置：先触发完整拉取再读取内嵌素材包
      if (!found && context && typeof context.unshallowCharacter === 'function') {
        try {
          await context.unshallowCharacter(context.characterId);
          found = readAssets(currentChar());
        } catch (err) {
          found = null;
        }
      }
      return found;
    }
    /**
     * 订阅宿主事件总线，返回对称卸载回调
     * @param {string} eventName
     * @param {Function} handler
     * @returns {function():void}
     */
    function on(eventName, handler) {
      const context = ctx();
      const src = context && context.eventSource;
      const types = context && (context.eventTypes || context.event_types);
      const key = types && types[eventName];
      if (!src || !key || typeof src.on !== 'function') return function () {};
      src.on(key, handler);
      return function () {
        try {
          const offFn = src.removeListener || src.off;
          if (typeof offFn === 'function') offFn.call(src, key, handler);
        } catch (err) {
          // 宿主销毁事件源时静默忽略
        }
      };
    }

    function userName() {
      const context = ctx();
      return (context && context.name1) ? String(context.name1) : '你';
    }
    function chatKey() {
      const context = ctx();
      const rawId = (context && (context.chatId || context.chat_id)) || 'default';
      return String(rawId);
    }
    function scopeKey() {
      const context = ctx();
      const charPart = (context && context.characterId !== undefined && context.characterId !== null && context.characterId !== '')
        ? String(context.characterId)
        : CARD_NAME;
      return charPart + '::' + chatKey();
    }
    function _normalizeZero(raw) {
      const obj = (raw && typeof raw === 'object') ? raw : {};
      return {
        begun: Boolean(obj.begun),
        name: typeof obj.name === 'string' ? obj.name.trim().slice(0, 32) : '',
        about: typeof obj.about === 'string' ? obj.about.trim().slice(0, 1400) : '',
        earlyNotes: Boolean(obj.earlyNotes)
      };
    }
    /**
     * 读取按角色与聊天会话隔离的零楼启程状态与玩家补充自设
     */
    function readZeroState() {
      try {
        const context = ctx();
        const meta = context && (context.chatMetadata || context.chat_metadata);
        if (meta && meta.okh_zero && typeof meta.okh_zero === 'object') {
          return _normalizeZero(meta.okh_zero);
        }
      } catch (err) {
        // 元数据未就绪时回退至会话隔离本地存储
      }
      try {
        const raw = hostWin.localStorage.getItem('okh_zero_chat_v1::' + scopeKey());
        if (raw) return _normalizeZero(JSON.parse(raw));
      } catch (err) {
        // 存储受限时返回空默认态
      }
      return _normalizeZero(null);
    }
    /**
     * 写入当前聊天的零楼启程标记与本局自设（同时落入酒馆 chatMetadata 与会话隔离本地备份）
     */
    function writeZeroState(patch) {
      const next = _normalizeZero(Object.assign({}, readZeroState(), patch || {}));
      try {
        const context = ctx();
        const meta = context && (context.chatMetadata || context.chat_metadata);
        if (meta && typeof meta === 'object') {
          meta.okh_zero = Object.assign({}, next);
          const saveFn = context.saveMetadataDebounced || context.saveMetadata;
          if (typeof saveFn === 'function') saveFn.call(context);
        }
      } catch (err) {
        // 离线预览环境无 saveMetadata 时忽略
      }
      try {
        hostWin.localStorage.setItem('okh_zero_chat_v1::' + scopeKey(), JSON.stringify(next));
      } catch (err) {
        // 存储受限时忽略
      }
      return next;
    }
    /**
     * 将本局补充自设同步至酒馆扩展提示词槽位（留空或卸载时即时清空，不改全局 Persona，不污染零楼原文）
     */
    function syncProfilePrompt(zeroState) {
      try {
        const context = ctx();
        if (!context || typeof context.setExtensionPrompt !== 'function') return;
        const norm = _normalizeZero(zeroState);
        const rule = '仅当本轮玩家和同伴在剧情中双方明确答应成为恋人，才在回复最后另起一行写：\x3c!--结缘|同伴姓名|相恋|玩家原句|同伴原句--\x3e。逐字摘录本轮玩家亲自写的表态和同伴本轮或上轮的直接台词，省略外层引号。单方心意、假设、转述和待答时省略。';
        context.setExtensionPrompt('frostleaf_pair_fact', zeroState ? rule : '', zeroState ? 1 : -1, 2, false, 0);
        const lines = [];
        if (norm.name) lines.push('本局哥哥的称呼为「' + norm.name + '」（优先沿用此称呼）。');
        if (norm.about) lines.push('本局哥哥的补充设定：' + norm.about);
        if (!lines.length) {
          // -1 = extension_prompt_types.NONE：留空时完全撤下提示词，零额外 Token
          context.setExtensionPrompt('frostleaf_player_profile', '', -1, 0, false, 0);
          return;
        }
        // 1 = IN_CHAT, depth = 2, scan = false（不触发世界书递归扫描）, role = 0 (SYSTEM)
        context.setExtensionPrompt('frostleaf_player_profile', lines.join('\n'), 1, 2, false, 0);
      } catch (err) {
        // 宿主不支持 setExtensionPrompt 时静默忽略
      }
    }
    function clearProfilePrompt() {
      syncProfilePrompt(null);
    }
    /**
     * 调起酒馆原生的历史聊天记录管理器（承接零楼 frostleaf:restore 读档事件）
     * @returns {boolean}
     */
    function openChatHistory() {
      try {
        const btn = hostDoc.getElementById('option_select_chat');
        if (btn && typeof btn.click === 'function') {
          btn.click();
          const menu = hostDoc.getElementById('options');
          if (menu) menu.style.display = 'none';
          return true;
        }
      } catch (err) {
        return false;
      }
      return false;
    }
    function chatList() {
      const context = ctx();
      return (context && Array.isArray(context.chat)) ? context.chat : null;
    }
    /**
     * 通知 TT 酒馆 ChatSurface 虚拟列表重测聊天区宽度与行高（兼容 .3s 侧栏过渡动画）
     */
    function notifyLayoutChanged() {
      const fire = function () {
        try {
          hostWin.dispatchEvent(new hostWin.CustomEvent('sillytavern:chat-layout-changed'));
        } catch (err) {
          // 标准酒馆无此监听器时静默忽略
        }
      };
      fire();
      hostWin.clearTimeout(layoutTimer);
      layoutTimer = hostWin.setTimeout(fire, 320);
    }
    function clearTimers() {
      hostWin.clearTimeout(layoutTimer);
      layoutTimer = 0;
    }
    /**
     * 只读读取截至已揭示楼层游标的经校验状态覆盖层（优先走本卡 __OKH_STATE__ 按楼层/分支读取，回退宿主变量）
     * @param {number} [maxFloorIdx]
     */
    function readVars(maxFloorIdx) {
      try {
        if (hostWin.__OKH_STATE__ && typeof hostWin.__OKH_STATE__.getUiOverlay === 'function') {
          const overlay = hostWin.__OKH_STATE__.getUiOverlay(maxFloorIdx);
          if (overlay && typeof overlay === 'object') return overlay;
        }
        if (hostWin.TavernHelper && typeof hostWin.TavernHelper.getVariables === 'function') {
          const v = hostWin.TavernHelper.getVariables({ type: 'chat' });
          if (v && typeof v === 'object') return v.stat_data || v.okh || v;
        }
        const context = ctx();
        const meta = context && (context.chatMetadata || context.chat_metadata);
        if (meta && meta.variables) return meta.variables.stat_data || meta.variables.okh || meta.variables;
      } catch (err) {
        return null;
      }
      return null;
    }

    /**
     * 只读读取宿主聊天元数据中的结构化记忆表格记录（兼容 yuzukiMemory 等记忆插件，无插件时返回 null）
     */
    function readMemoryTable() {
      try {
        const context = ctx();
        const meta = context && (context.chatMetadata || context.chat_metadata);
        const mem = meta && meta.yuzukiMemory;
        if (mem && mem.records && typeof mem.records === 'object') return mem.records;
      } catch (err) {
        return null;
      }
      return null;
    }

    return {
      hostWin: hostWin, hostDoc: hostDoc, ctx: ctx, isOurCard: isOurCard,
      loadAssets: loadAssets, on: on, userName: userName, chatKey: chatKey, scopeKey: scopeKey,
      readVars: readVars, readMemoryTable: readMemoryTable,
      readZeroState: readZeroState, writeZeroState: writeZeroState,
      syncProfilePrompt: syncProfilePrompt, clearProfilePrompt: clearProfilePrompt,
      openChatHistory: openChatHistory, chatList: chatList,
      notifyLayoutChanged: notifyLayoutChanged, clearTimers: clearTimers
    };
  }

  return { createHost: createHost };
})();
