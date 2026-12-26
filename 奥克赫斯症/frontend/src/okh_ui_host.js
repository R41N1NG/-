/**
 * @module      okh_ui_host
 * @updated     2026-12-26 15:58
 * @status      active
 * @reason      1.1.0 R28.4：移除受限桌面文件接口与易挂起的文件选择器，统一同步调用原生 input[type=file]，并在客户端屏蔽弹框时于 500ms 内返回纯人话拖拽引导
 * @deps        none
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
    function _cleanupEmptyPromptKey(context, key) {
      if (context && context.extensionPrompts && typeof context.extensionPrompts === 'object') delete context.extensionPrompts[key];
      if (context && context.extension_prompts && typeof context.extension_prompts === 'object') delete context.extension_prompts[key];
    }

    function syncProfilePrompt(zeroState) {
      try {
        const context = ctx();
        if (!context || typeof context.setExtensionPrompt !== 'function') return;
        const norm = _normalizeZero(zeroState);
        const rule = '仅当本轮玩家和同伴在剧情中双方明确答应成为恋人，才在回复最后另起一行写：\x3c!--结缘|同伴姓名|相恋|玩家原句|同伴原句--\x3e。逐字摘录本轮玩家亲自写的表态和同伴本轮或上轮的直接台词，省略外层引号。单方心意、假设、转述和待答时省略。';
        context.setExtensionPrompt('frostleaf_pair_fact', zeroState ? rule : '', zeroState ? 1 : -1, 2, false, 0);
        if (!zeroState) _cleanupEmptyPromptKey(context, 'frostleaf_pair_fact');
        const lines = [];
        if (norm.name) lines.push('本局哥哥的称呼为「' + norm.name + '」（优先沿用此称呼）。');
        if (norm.about) lines.push('本局哥哥的补充设定：' + norm.about);
        if (!lines.length) {
          // -1 = extension_prompt_types.NONE：留空时完全撤下提示词并清理空键，零额外 Token
          context.setExtensionPrompt('frostleaf_player_profile', '', -1, 0, false, 0);
          _cleanupEmptyPromptKey(context, 'frostleaf_player_profile');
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
        const raw = chatList();
        const atTail = !Array.isArray(raw) || !Number.isInteger(maxFloorIdx) || maxFloorIdx >= raw.length - 1;
        if (hostWin.TavernHelper && typeof hostWin.TavernHelper.getVariables === 'function') {
          if (Number.isInteger(maxFloorIdx) && maxFloorIdx >= 0 && Array.isArray(raw) && maxFloorIdx < raw.length) {
            const mv = hostWin.TavernHelper.getVariables({ type: 'message', message_id: maxFloorIdx });
            if (mv && typeof mv === 'object' && (mv.stat_data || mv.okh)) return mv.stat_data || mv.okh;
          }
          if (atTail) {
            const v = hostWin.TavernHelper.getVariables({ type: 'chat' });
            if (v && typeof v === 'object') return v.stat_data || v.okh || v;
          }
        }
        if (atTail) {
          const context = ctx();
          const meta = context && (context.chatMetadata || context.chat_metadata);
          if (meta && meta.variables) return meta.variables.stat_data || meta.variables.okh || meta.variables;
        }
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

    function _stateApi() {
      return (hostWin && hostWin.__OKH_STATE__ && typeof hostWin.__OKH_STATE__ === 'object')
        ? hostWin.__OKH_STATE__
        : null;
    }

    function _realmFromFloorState(st) {
      if (!st || typeof st !== 'object') return null;
      const route = st._route || {};
      const effRealm = (route.closing && route.fromRealm) ? route.fromRealm : (st._realm === 'r2' ? 'r2' : 'r1');
      const effAct = (Number.isInteger(st._act) && st._act >= 1) ? st._act : 1;
      return { realm: effAct >= 2 ? effRealm : 'r1', act: effAct };
    }

    function readRealm(maxMessageId) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.getFloorState === 'function') {
          const raw = chatList();
          const maxIdx = Array.isArray(raw) && raw.length ? (raw.length - 1) : -1;
          const hasExplicit = Number.isInteger(maxMessageId) && maxMessageId >= 0;
          const startId = hasExplicit ? (maxIdx >= 0 ? Math.min(maxMessageId, maxIdx) : maxMessageId) : maxIdx;
          if (startId >= 0) {
            for (let fid = startId; fid >= 0; fid--) {
              const hit = _realmFromFloorState(sm.getFloorState(fid, true));
              if (hit) return hit;
            }
          } else {
            const hit = _realmFromFloorState(sm.getFloorState(undefined, true));
            if (hit) return hit;
          }
        }
      } catch (err) { /* 状态机离线时安全回退 r1 */ }
      return { realm: 'r1', act: 1 };
    }

    function listMemories(opts) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.listVisibleMemories === 'function') {
          return sm.listVisibleMemories(opts || {});
        }
      } catch (err) { /* 状态机离线时安全降级 */ }
      return { items: [], canUndo: false };
    }

    function readEconomy(maxMessageId) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.getEconomySummary === 'function') {
          const res = sm.getEconomySummary(maxMessageId);
          if (res && typeof res === 'object') return res;
        }
        if (sm && typeof sm.getEconomyView === 'function') {
          const res = sm.getEconomyView(maxMessageId);
          if (res && typeof res === 'object') return res;
        }
        const ov = readVars(maxMessageId);
        if (ov && ov.economy && typeof ov.economy === 'object') return ov.economy;
      } catch (err) { /* 资金引擎未就绪时静默降级 */ }
      return null;
    }

    function _tavernHelper() {
      return (typeof window !== 'undefined' && window.TavernHelper) || (hostWin && hostWin.TavernHelper) || null;
    }

    function isGenerating() {
      try {
        const context = ctx();
        if (context && (context.isStreaming || context.isGenerating || context.is_send_press)) return true;
        if (hostWin && (hostWin.is_send_press || hostWin.isStreaming)) return true;
      } catch (err) { /* ignore */ }
      return false;
    }

    function latestAssistantFloorId() {
      const list = chatList();
      if (!Array.isArray(list)) return -1;
      for (let i = list.length - 1; i >= 0; i--) {
        const m = list[i];
        if (m && !m.is_user && !m.is_system && !m.is_hidden) return i;
      }
      return -1;
    }

    function createStateTicket(targetMessageId) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.createUpdateTicket === 'function') return sm.createUpdateTicket(targetMessageId);
      } catch (err) { /* ignore */ }
      return null;
    }

    function prepareDiaryBatch(maxMessageId, opts) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.prepareDiaryBatch === 'function') return sm.prepareDiaryBatch(maxMessageId, opts || {});
      } catch (err) { /* ignore */ }
      return { ok: false, skipped: true, reason: 'diary_api_unavailable', tasks: [] };
    }

    function runDiaryAction(targetMessageId, actionName, spec, opts) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.runDiaryAction === 'function') return sm.runDiaryAction(targetMessageId, actionName, spec || {}, opts || {});
      } catch (err) { /* ignore */ }
      return { ok: false, applied: false, status: 'diary_api_unavailable', needsWrite: false, errors: [] };
    }

    function hasQuietModel() {
      const th = _tavernHelper();
      if (th && (typeof th.generateQuietPrompt === 'function' || typeof th.generateRaw === 'function')) return true;
      const context = ctx();
      return Boolean(context && typeof context.generateQuietPrompt === 'function');
    }

    async function callQuietModel(promptText) {
      const th = _tavernHelper();
      try {
        if (th && typeof th.generateQuietPrompt === 'function') {
          const out = await th.generateQuietPrompt({ quiet_prompt: promptText, quietPrompt: promptText, skipWIAN: true, removeReasoning: true });
          const txt = typeof out === 'string' ? out : String((out && (out.text || out.output || out.message)) || '');
          return { ok: Boolean(txt.trim()), text: txt, via: 'TavernHelper.generateQuietPrompt', reason: txt.trim() ? '' : '副模型返回空白' };
        }
        if (th && typeof th.generateRaw === 'function') {
          const outRaw = await th.generateRaw({ user_input: promptText, should_stream: false, overrides: { world_info_before: '', world_info_after: '' } });
          const txtRaw = typeof outRaw === 'string' ? outRaw : String((outRaw && (outRaw.text || outRaw.output || outRaw.message)) || '');
          return { ok: Boolean(txtRaw.trim()), text: txtRaw, via: 'TavernHelper.generateRaw', reason: txtRaw.trim() ? '' : '副模型返回空白' };
        }
        const context = ctx();
        if (context && typeof context.generateQuietPrompt === 'function') {
          const outCtx = await context.generateQuietPrompt({ quietPrompt: promptText, quiet_prompt: promptText });
          const txtCtx = typeof outCtx === 'string' ? outCtx : String((outCtx && (outCtx.text || outCtx.output)) || '');
          return { ok: Boolean(txtCtx.trim()), text: txtCtx, via: 'SillyTavern.generateQuietPrompt', reason: txtCtx.trim() ? '' : '副模型返回空白' };
        }
      } catch (err) {
        return { ok: false, text: '', via: 'error', reason: (err && err.message) ? String(err.message) : '静默副模型调用失败' };
      }
      return { ok: false, text: '', via: 'none', reason: '当前宿主未提供静默副模型接口，已完整保留原素材' };
    }

    function readDiary(opts) {
      const q = (opts && typeof opts === 'object') ? opts : {};
      try {
        const sm = _stateApi();
        let raw = null;
        if (sm && typeof sm.listVisibleDiary === 'function') raw = sm.listVisibleDiary(q);
        else if (sm && typeof sm.listVisibleDiaryPages === 'function') raw = sm.listVisibleDiaryPages(q);
        else if (sm && typeof sm.getDiaryView === 'function') raw = sm.getDiaryView(q);
        else {
          const ov = readVars(q.maxMessageId);
          if (ov && ov.diary && typeof ov.diary === 'object') raw = ov.diary;
        }
        if (raw && typeof raw === 'object') {
          const list = Array.isArray(raw.pages) ? raw.pages : (Array.isArray(raw.items) ? raw.items : []);
          let preFlag = raw.autoPrewrite !== undefined ? Boolean(raw.autoPrewrite) : true;
          // autoPrewrite 由 setDiaryAutoPrewrite 写入当前分支最新助手楼；仅对页表/素材保留 maxMessageId D74 门禁，开关状态读取最新楼防滚动在旧楼时弹回死锁
          if (Number.isInteger(q.maxMessageId) && sm && typeof sm.getDiarySnapshot === 'function') {
            const latestSnap = sm.getDiarySnapshot();
            if (latestSnap && typeof latestSnap === 'object' && latestSnap.autoPrewrite !== undefined) {
              preFlag = Boolean(latestSnap.autoPrewrite);
            }
          }
          let pendingItems = [];
          if (sm && typeof sm.prepareDiaryBatch === 'function') {
            const plan = sm.prepareDiaryBatch(Number.isInteger(q.maxMessageId) ? q.maxMessageId : undefined, { realm: q.realm, force: true, maxBatch: 8 });
            const tasks = (plan && plan.ok && Array.isArray(plan.tasks)) ? plan.tasks : [];
            const revealed = (Array.isArray(q.revealedChars) && q.revealedChars.length) ? q.revealedChars : null;
            pendingItems = tasks
              .filter(function (t) { return t && (!q.realm || t.realm === q.realm) && (!revealed || revealed.indexOf(t.owner) >= 0); })
              .map(function (t) {
                return { pageId: t.pageId, who: t.owner, realm: t.realm, carrier: t.carrierName || '私人记录', dayKey: t.dayKey || '未注日期', dayOrder: t.cutoffDayOrder || 0 };
              });
          }
          return {
            available: true,
            autoPrewrite: preFlag,
            pages: list,
            pendingItems: pendingItems,
            pendingCount: Number(raw.pendingCount) || pendingItems.length,
            materialCount: Number(raw.materialCount) || 0
          };
        }
      } catch (err) { /* 日记引擎未就绪时静默隐藏 */ }
      return { available: false, autoPrewrite: true, pages: [], pendingItems: [], pendingCount: 0, materialCount: 0 };
    }

    function setDiaryAutoPrewrite(enabled) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.setDiaryAutoPrewrite === 'function') {
          return sm.setDiaryAutoPrewrite(Boolean(enabled));
        }
        if (sm && typeof sm.setDiarySettings === 'function') {
          return sm.setDiarySettings({ autoPrewrite: Boolean(enabled) });
        }
      } catch (err) { /* ignore */ }
      return { ok: false, autoPrewrite: Boolean(enabled), reason: '当前状态引擎尚未启用自动预写控制' };
    }

    function previewMemoryEdit(spec) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.previewMemoryCalibration === 'function') {
          return sm.previewMemoryCalibration(spec);
        }
      } catch (err) { /* ignore */ }
      return { ok: false, reason: '状态引擎尚未就绪' };
    }

    function applyMemoryEdit(spec) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.applyMemoryCalibration === 'function') {
          return sm.applyMemoryCalibration(spec);
        }
      } catch (err) { /* ignore */ }
      return { ok: false, reason: '状态引擎尚未就绪' };
    }

    function undoMemoryEdit() {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.undoMemoryCalibration === 'function') {
          return sm.undoMemoryCalibration();
        }
      } catch (err) { /* ignore */ }
      return { ok: false, reason: '状态引擎尚未就绪' };
    }

    function getStateBookmarks() {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.getBookmarks === 'function') {
          const list = sm.getBookmarks();
          return Array.isArray(list) ? list : null;
        }
      } catch (err) { /* ignore */ }
      return null;
    }

    function saveStateBookmark(spec) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.addBookmark === 'function') return sm.addBookmark(spec);
      } catch (err) { /* ignore */ }
      return null;
    }

    function removeStateBookmark(bookmarkId) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.removeBookmark === 'function') return sm.removeBookmark(bookmarkId);
      } catch (err) { /* ignore */ }
      return null;
    }

    const RESUME_SLOT_KEY = 'okh_resume_slot_v1';

    function exportResume(opts) {
      const options = (opts && typeof opts === 'object') ? opts : {};
      try {
        const sm = _stateApi();
        if (!sm || typeof sm.exportResumePackage !== 'function') {
          return { ok: false, reason: '状态引擎尚未就绪' };
        }
        const textarea = hostDoc && hostDoc.getElementById ? hostDoc.getElementById('send_textarea') : null;
        const inputDraft = options.inputDraft !== undefined
          ? options.inputDraft
          : (textarea && typeof textarea.value === 'string' ? textarea.value : '');
        const res = sm.exportResumePackage({
          zeroProfile: options.zeroProfile || readZeroState(),
          inputDraft: inputDraft
        });
        if (res && res.ok && options.saveLocal !== false) {
          try {
            hostWin.localStorage.setItem(RESUME_SLOT_KEY, JSON.stringify(res.bundle));
          } catch (err) { /* 存储满额时仅返回内存包供文件下载 */ }
        }
        return res;
      } catch (err) {
        return { ok: false, reason: '导出续玩进度时发生异常' };
      }
    }

    function readLocalResumeSlot() {
      try {
        const raw = hostWin.localStorage.getItem(RESUME_SLOT_KEY);
        if (!raw) return { ok: false, status: 'empty_slot' };
        const sm = _stateApi();
        if (sm && typeof sm.validateResumePackage === 'function') {
          return sm.validateResumePackage(raw);
        }
        const parsed = JSON.parse(raw);
        if (parsed && parsed.format === 'okh_resume_v1' && parsed.preview) {
          return { ok: true, bundle: parsed };
        }
      } catch (err) {
        return { ok: false, status: 'corrupted_slot' };
      }
      return { ok: false, status: 'empty_slot' };
    }

    function clearLocalResumeSlot() {
      try { hostWin.localStorage.removeItem(RESUME_SLOT_KEY); } catch (err) { /* ignore */ }
    }

    function importResume(rawBundle, opts) {
      try {
        const sm = _stateApi();
        if (!sm || typeof sm.importResumePackage !== 'function') {
          return { ok: false, reason: '状态引擎尚未就绪，请确认已启用随卡助手脚本' };
        }
        const res = sm.importResumePackage(rawBundle, opts || {});
        if (res && res.ok) {
          const prof = res.zeroProfile || {};
          const nextZero = writeZeroState({
            begun: true,
            name: prof.name || '',
            about: prof.about || '',
            earlyNotes: Boolean(prof.earlyNotes)
          });
          syncProfilePrompt(nextZero);
        }
        return res;
      } catch (err) {
        return { ok: false, reason: '导入续玩进度失败，原聊天未受影响' };
      }
    }

    function readStoryBridge(maxMessageId) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.getWatchStoryBridge === 'function') {
          const res = sm.getWatchStoryBridge(maxMessageId);
          if (res && typeof res === 'object') return res;
        }
      } catch (err) { /* 状态机离线时安全降级 */ }
      return { unlocked: false, act: 1, realm: 'r1' };
    }

    function runWatchStoryCommand(commandName, payload, opts) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.runWatchStoryCommand === 'function') {
          return sm.runWatchStoryCommand(commandName, payload || {}, opts || {});
        }
      } catch (err) { /* ignore */ }
      return { ok: false, status: 'unavailable', message: '状态引擎尚未就绪' };
    }

    function syncTurnPrefs(prefsPatch) {
      try {
        const sm = _stateApi();
        if (sm && typeof sm.setTurnPrefs === 'function') {
          return sm.setTurnPrefs({
            whisperEnabled: prefsPatch ? prefsPatch.whisperEnabled !== false : true,
            sparksEnabled: prefsPatch ? prefsPatch.sparksEnabled !== false : true
          });
        }
      } catch (err) { /* ignore */ }
      return null;
    }

    function _isTauriWebview() {
      const holders = [];
      if (hostWin) holders.push(hostWin);
      try { if (hostWin && hostWin.top && hostWin.top !== hostWin) holders.push(hostWin.top); } catch (err) { /* ignore */ }
      if (typeof window !== 'undefined' && holders.indexOf(window) < 0) holders.push(window);
      for (let i = 0; i < holders.length; i++) {
        const h = holders[i];
        try {
          if (h && (h.__TAURI__ || h.__TAURI_INTERNALS__)) return true;
        } catch (err) { /* ignore */ }
      }
      return false;
    }

    function _pickViaInput(o, isTauri) {
      return new Promise(function (resolve) {
        if (!hostDoc || !hostDoc.body) {
          resolve({ ok: false, cancelled: false, via: 'input', reason: '当前环境不支持文件选择' });
          return;
        }
        let settled = false;
        let sawBlur = false;
        let focusTimer = 0;
        let tauriTimer = 0;
        const inp = hostDoc.createElement('input');
        inp.type = 'file';
        if (o.accept) inp.accept = o.accept;
        inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
        function finish(res) {
          if (settled) return;
          settled = true;
          if (focusTimer) hostWin.clearTimeout(focusTimer);
          if (tauriTimer) hostWin.clearTimeout(tauriTimer);
          try { hostWin.removeEventListener('blur', onWinBlur); } catch (e) { /* ignore */ }
          try { hostWin.removeEventListener('focus', onWinFocus); } catch (e) { /* ignore */ }
          try { inp.remove(); } catch (e) { /* ignore */ }
          resolve(res);
        }
        function onWinBlur() {
          sawBlur = true;
          if (tauriTimer) {
            hostWin.clearTimeout(tauriTimer);
            tauriTimer = 0;
          }
        }
        function onWinFocus() {
          if (settled) return;
          if (focusTimer) hostWin.clearTimeout(focusTimer);
          focusTimer = hostWin.setTimeout(function () {
            if (!settled && (!inp.files || !inp.files.length)) {
              finish({ ok: false, cancelled: true, via: 'input' });
            }
          }, 420);
        }
        inp.addEventListener('cancel', function () {
          finish({ ok: false, cancelled: true, via: 'input' });
        });
        inp.addEventListener('change', function () {
          const file = inp.files && inp.files[0];
          if (!file) { finish({ ok: false, cancelled: true, via: 'input' }); return; }
          const readP = o.asText
            ? (typeof file.text === 'function' ? file.text() : new Promise(function (res, rej) {
              const fr = new hostWin.FileReader();
              fr.onload = function () { res(String(fr.result || '')); };
              fr.onerror = function () { rej(new Error('read_failed')); };
              fr.readAsText(file, 'utf-8');
            }))
            : (typeof file.arrayBuffer === 'function' ? file.arrayBuffer() : new Promise(function (res, rej) {
              const fr = new hostWin.FileReader();
              fr.onload = function () { res(fr.result); };
              fr.onerror = function () { rej(new Error('read_failed')); };
              fr.readAsArrayBuffer(file);
            }));
          Promise.resolve(readP).then(function (data) {
            finish(o.asText
              ? { ok: true, cancelled: false, name: file.name || '', text: String(data || ''), via: 'input' }
              : { ok: true, cancelled: false, name: file.name || '', buffer: data, via: 'input' });
          }).catch(function () {
            finish({ ok: false, cancelled: false, via: 'input', reason: '读取所选文件失败，请重试' });
          });
        });
        hostDoc.body.appendChild(inp);
        try { hostWin.addEventListener('blur', onWinBlur); } catch (e) { /* ignore */ }
        try { hostWin.addEventListener('focus', onWinFocus); } catch (e) { /* ignore */ }
        try {
          inp.click();
        } catch (err) {
          finish({
            ok: false,
            cancelled: false,
            via: isTauri ? 'drag_hint' : 'input',
            reason: o.asText
              ? '当前客户端暂不支持按钮弹框，请直接将 .json 续玩文件拖入此弹窗松手导入。'
              : '当前客户端暂不支持按钮弹框，请直接将电脑里的 .okhp 图包拖到本画面松手即可导入。'
          });
          return;
        }
        if (isTauri && !settled) {
          tauriTimer = hostWin.setTimeout(function () {
            if (!settled && !sawBlur) {
              finish({
                ok: false,
                cancelled: false,
                via: 'drag_hint',
                reason: o.asText
                  ? '当前客户端暂不支持按钮弹框，请直接将 .json 续玩文件拖入此弹窗松手导入。'
                  : '当前客户端暂不支持按钮弹框，请直接将电脑里的 .okhp 图包拖到本画面松手即可导入。'
              });
            }
          }, 500);
        }
      });
    }

    function pickLocalFile(opts) {
      const o = (opts && typeof opts === 'object') ? opts : {};
      return _pickViaInput(o, _isTauriWebview());
    }

    return {
      hostWin: hostWin, hostDoc: hostDoc, ctx: ctx, isOurCard: isOurCard,
      loadAssets: loadAssets, on: on, userName: userName, chatKey: chatKey, scopeKey: scopeKey,
      pickLocalFile: pickLocalFile,
      readVars: readVars, readRealm: readRealm, readEconomy: readEconomy,
      readStoryBridge: readStoryBridge, runWatchStoryCommand: runWatchStoryCommand, syncTurnPrefs: syncTurnPrefs,
      readDiary: readDiary, setDiaryAutoPrewrite: setDiaryAutoPrewrite,
      prepareDiaryBatch: prepareDiaryBatch, runDiaryAction: runDiaryAction, createStateTicket: createStateTicket,
      hasQuietModel: hasQuietModel, callQuietModel: callQuietModel, isGenerating: isGenerating, latestAssistantFloorId: latestAssistantFloorId,
      readMemoryTable: readMemoryTable,
      listMemories: listMemories, previewMemoryEdit: previewMemoryEdit,
      applyMemoryEdit: applyMemoryEdit, undoMemoryEdit: undoMemoryEdit,
      getStateBookmarks: getStateBookmarks, saveStateBookmark: saveStateBookmark, removeStateBookmark: removeStateBookmark,
      exportResume: exportResume, readLocalResumeSlot: readLocalResumeSlot,
      clearLocalResumeSlot: clearLocalResumeSlot, importResume: importResume,
      readZeroState: readZeroState, writeZeroState: writeZeroState,
      syncProfilePrompt: syncProfilePrompt, clearProfilePrompt: clearProfilePrompt,
      openChatHistory: openChatHistory, chatList: chatList,
      notifyLayoutChanged: notifyLayoutChanged, clearTimers: clearTimers
    };
  }

  return { createHost: createHost };
})();
