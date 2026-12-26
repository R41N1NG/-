/**
 * @module      sm_resume
 * @updated     2026-12-25 21:00
 * @status      active
 * @reason      1.1.0 跨聊天续玩包同步清洗 okh_whisper/okh_sparks 并迁移稀疏 _profile 双侧档案槽，保持零嵌套与原出处去重
 * @deps        sm_locator, sm_schema, sm_memory, sm_calibrate, sm_story, sm_economy, sm_diary
 * @provides    { RESUME_FORMAT, RESUME_CARD_ID, buildResumeBundle, validateResumeBundle, prepareResumedZeroState, createResumeFacade }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  const RESUME_FORMAT = 'okh_resume_v1';
  const RESUME_CARD_ID = 'okh_frostleaf_v2';
  // 1800 = 续玩 0 楼保留源聊天最后一段可见场景与对白的最大字符数，确保接住上一句提问且不拖带冗长旧楼
  const MAX_TAIL_SCENE_CHARS = 1800;

  const NON_VISIBLE_BLOCKS_RE = /<(?:UpdateVariable|status_bar|JSONPatch|Memory|wave_plan|wave_weather|think|thinking|details|okh_whisper|okh_sparks)\b[^>]*>[\s\S]*?(?:<\/(?:UpdateVariable|status_bar|JSONPatch|Memory|wave_plan|wave_weather|think|thinking|details|okh_whisper|okh_sparks)\s*>|$)/gi;
  const CUTAWAY_BLOCK_RE = /\x3c!--\s*cutaway:reader_only\s*--\x3e[\s\S]*?(?:\x3c!--\s*\/cutaway\s*--\x3e|$)/gi;
  const HTML_COMMENT_RE = /\x3c!--[\s\S]*?--\x3e/g;
  const CLOCK_EXTRACT_RE = /\b([01]?\d|2[0-3])[：:]([0-5]\d)\b/;

  function _isObj(val) {
    return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
  }

  function _clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  /**
   * 清洗单楼正文为纯粹玩家可见文本（剥离变量回执、思考链、记忆块、旁场私话与 HTML 注释）
   */
  function _cleanVisibleSceneText(rawText) {
    return String(rawText || '')
      .replace(NON_VISIBLE_BLOCKS_RE, '')
      .replace(CUTAWAY_BLOCK_RE, '')
      .replace(HTML_COMMENT_RE, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function _clipTailParagraphs(cleanText) {
    if (cleanText.length <= MAX_TAIL_SCENE_CHARS) return cleanText;
    const paras = cleanText.split(/\n{2,}/);
    const picked = [];
    let len = 0;
    for (let i = paras.length - 1; i >= 0; i--) {
      const p = paras[i].trim();
      if (!p) continue;
      if (picked.length > 0 && len + p.length + 2 > MAX_TAIL_SCENE_CHARS) break;
      picked.unshift(p);
      len += p.length + 2;
    }
    const joined = picked.join('\n\n');
    return joined.length <= MAX_TAIL_SCENE_CHARS ? joined : joined.slice(-MAX_TAIL_SCENE_CHARS).trim();
  }

  function _extractLastVisibleLine(visibleText) {
    const lines = String(visibleText || '')
      .split(/\r?\n/)
      .map(function (l) { return l.trim(); })
      .filter(Boolean);
    if (!lines.length) return '';
    const last = lines[lines.length - 1];
    return last.length > 96 ? (last.slice(0, 96) + '…') : last;
  }

  function _extractClockHint(visibleText) {
    const head = String(visibleText || '').slice(0, 240);
    const m = CLOCK_EXTRACT_RE.exec(head);
    return m ? (String(m[1]).padStart(2, '0') + ':' + m[2]) : '';
  }

  function _collectTrailingUserDraft(chat, afterAssistantId, extraDraft) {
    const drafts = [];
    if (Array.isArray(chat)) {
      for (let i = afterAssistantId + 1; i < chat.length; i++) {
        const info = NS.locator.inspectFloor(chat, i);
        if (info.ok && info.isUser && info.text.trim()) {
          drafts.push(info.text.trim());
        }
      }
    }
    const boxDraft = typeof extraDraft === 'string' ? extraDraft.trim() : '';
    if (boxDraft && drafts.indexOf(boxDraft) < 0) drafts.push(boxDraft);
    return drafts.join('\n');
  }

  /**
   * 折叠去重长期记忆记录：同一逻辑 id 仅保留最新有效态，剥离已取消记录，保留最原始 origin 以防连续换聊嵌套膨胀
   */
  function _collapseMemoryRecordsForMigration(rawMem) {
    const norm = NS.memory.normalizeMemState(rawMem);
    const firstOriginById = Object.create(null);
    for (let i = 0; i < norm.records.length; i++) {
      const r = norm.records[i];
      if (!firstOriginById[r.id] && r.origin && r.origin.chatScope) {
        firstOriginById[r.id] = _clone(r.origin);
      }
    }
    const latestById = [];
    const seen = Object.create(null);
    for (let j = norm.records.length - 1; j >= 0; j--) {
      const rec = norm.records[j];
      if (seen[rec.id]) continue;
      seen[rec.id] = true;
      if (rec.status === 'cancelled') continue;
      const copy = _clone(rec);
      if (firstOriginById[rec.id]) copy.origin = firstOriginById[rec.id];
      latestById.unshift(copy);
    }
    return { seq: norm.seq, records: latestById };
  }

  function _dedupeBookmarksForMigration(rawBookmarks, chat, scope, adoptedScope) {
    const list = Array.isArray(rawBookmarks) ? rawBookmarks : [];
    const seen = Object.create(null);
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const norm = NS.memory.normalizeBookmarkSpec(list[i], { chatScope: scope });
      if (!norm || seen[norm.id]) continue;
      const isActive = NS.calibrate.checkBookmarkOriginActive(chat, scope, adoptedScope, norm.origin);
      // 仅迁移当前有效分支或已从上游续玩继承的收藏，排除本聊天已换版废弃的另一分支残片
      if (!isActive && norm.origin.chatScope === scope) continue;
      seen[norm.id] = true;
      out.push(norm);
    }
    return out;
  }

  function _normalizeZeroProfile(rawProfile) {
    const src = _isObj(rawProfile) ? rawProfile : {};
    return {
      name: typeof src.name === 'string' ? src.name.trim().slice(0, 32) : '',
      about: typeof src.about === 'string' ? src.about.trim().slice(0, 1400) : '',
      earlyNotes: Boolean(src.earlyNotes)
    };
  }

  function _isUnrelayedReaderFloor(rawMsg) {
    if (!rawMsg) return false;
    const extra = _isObj(rawMsg.extra) ? rawMsg.extra : {};
    const aud = rawMsg.audience || extra.audience || '';
    const relayed = Boolean(rawMsg.relayedToUser || rawMsg.relayed_to_user || extra.relayed_to_user);
    return aud === 'reader_only' && !relayed;
  }

  function _locateExportAnchorFloor(chat) {
    if (!Array.isArray(chat) || !chat.length) return null;
    for (let i = chat.length - 1; i >= 0; i--) {
      const info = NS.locator.inspectFloor(chat, i);
      if (!info.ok || info.isUser) continue;
      if (i > 0 && _isUnrelayedReaderFloor(chat[i])) continue;
      return info;
    }
    return null;
  }

  function _buildProtectedResumeState(fullState, collapsedMem, migratedBookmarks, chat, scope, adoptedScope) {
    const storySnap = (NS.story && NS.story.isStoryNonDefault(fullState._story))
      ? NS.story.normalizeStoryState(fullState._story)
      : null;
    const econSnap = NS.economy ? NS.economy.exportEconomyForResume(fullState) : null;
    const diarySnap = NS.diary ? NS.diary.exportDiaryForResume(fullState, chat, scope, adoptedScope) : null;
    return {
      _act: Number.isInteger(fullState._act) ? fullState._act : 1,
      _realm: NS.schema.REALM_CODES.indexOf(fullState._realm) >= 0 ? fullState._realm : 'r1',
      _route: NS.schema.createInitialRouteMeta(fullState._route),
      _mem: collapsedMem,
      _story: storySnap,
      _economy: econSnap,
      _diary: diarySnap,
      _profile: _isObj(fullState._profile) ? _clone(fullState._profile) : null,
      _bookmarks: migratedBookmarks
    };
  }

  /**
   * 从源聊天构建无嵌套、零隐藏代码污染的跨聊天续玩数据包
   */
  function buildResumeBundle(params) {
    const p = _isObj(params) ? params : {};
    const chat = p.chat;
    const scope = typeof p.scope === 'string' ? p.scope : '';
    const anchorFloor = _locateExportAnchorFloor(chat);
    if (!anchorFloor || !scope) {
      return { ok: false, status: 'no_valid_floor', reason: '当前聊天尚无可导出的有效回复楼层' };
    }
    const fullState = _isObj(p.fullState) ? p.fullState : NS.schema.createInitialState({ chatScope: scope });
    const zeroState = _isObj(p.zeroFloorState) ? p.zeroFloorState : fullState;
    const cleanedScene = _clipTailParagraphs(_cleanVisibleSceneText(anchorFloor.text));
    if (!cleanedScene) {
      return { ok: false, status: 'empty_visible_scene', reason: '最近有效楼层缺少可见场景文本' };
    }

    const pendingDraft = _collectTrailingUserDraft(chat, anchorFloor.messageId, p.inputDraft);
    const collapsedMem = _collapseMemoryRecordsForMigration(fullState._mem);
    const migratedBookmarks = _dedupeBookmarksForMigration(zeroState._bookmarks, chat, scope, p.adoptedScope);
    const prevHop = (zeroState._meta && Number.isInteger(zeroState._meta.migrationHop)) ? zeroState._meta.migrationHop : 0;
    const publicView = NS.schema.projectPublicView(fullState);
    const clockHint = _extractClockHint(cleanedScene);

    const bundle = {
      format: RESUME_FORMAT,
      cardId: RESUME_CARD_ID,
      schemaVersion: NS.schema.SCHEMA_VERSION,
      exportedAt: Date.now(),
      source: {
        chatScope: scope,
        messageId: anchorFloor.messageId,
        swipeId: anchorFloor.swipeId,
        digest: anchorFloor.digest,
        migrationHop: prevHop + 1
      },
      preview: {
        locationText: publicView.locationText || '霜叶谷·松林空地',
        dateText: publicView.dateText || '',
        clockText: clockHint,
        lastLine: _extractLastVisibleLine(cleanedScene),
        hasPendingDraft: Boolean(pendingDraft)
      },
      tailSceneText: cleanedScene,
      pendingUserDraft: pendingDraft,
      zeroProfile: _normalizeZeroProfile(p.zeroProfile),
      publicData: publicView,
      protectedState: _buildProtectedResumeState(fullState, collapsedMem, migratedBookmarks, chat, scope, p.adoptedScope)
    };
    return { ok: true, status: 'exported', bundle: bundle };
  }

  /**
   * 校验导入的续玩包格式、角色卡身份、版本与必要字段（损坏或错误角色包立即拦截）
   */
  function validateResumeBundle(rawBundle) {
    let obj = rawBundle;
    if (typeof rawBundle === 'string') {
      try { obj = JSON.parse(rawBundle); } catch (err) {
        return { ok: false, status: 'invalid_json', reason: '续玩文件不是有效的 JSON 格式' };
      }
    }
    if (!_isObj(obj) || obj.format !== RESUME_FORMAT) {
      return { ok: false, status: 'unsupported_format', reason: '无法识别的续玩进度格式' };
    }
    if (obj.cardId !== RESUME_CARD_ID) {
      return { ok: false, status: 'wrong_card', reason: '该续玩进度属于其他角色卡，无法导入本卡' };
    }
    if (!Number.isInteger(obj.schemaVersion) || obj.schemaVersion > NS.schema.SCHEMA_VERSION || obj.schemaVersion < 1) {
      return { ok: false, status: 'incompatible_version', reason: '续玩进度版本与当前角色卡不兼容' };
    }
    if (typeof obj.tailSceneText !== 'string' || !_cleanVisibleSceneText(obj.tailSceneText)) {
      return { ok: false, status: 'missing_scene', reason: '续玩进度缺少衔接场景文本' };
    }
    if (!_isObj(obj.publicData) || !_isObj(obj.protectedState)) {
      return { ok: false, status: 'corrupted_payload', reason: '续玩进度状态字段残缺或已损坏' };
    }
    return { ok: true, bundle: obj };
  }

  function _isFreshTargetChat(chat) {
    if (!Array.isArray(chat) || chat.length !== 1) return false;
    const f0 = NS.locator.inspectFloor(chat, 0);
    return Boolean(f0.ok && !f0.isUser);
  }

  /**
   * 根据校验通过的续玩包与新聊天 0 楼信息组装干净的目标 0 楼完整状态（绑定新 chatScope，保留记忆原始来源）
   */
  function prepareResumedZeroState(validBundle, newScope, newFloor0, newChainDigest) {
    const base = NS.schema.createInitialState({
      chatScope: newScope,
      messageId: 0,
      swipeId: newFloor0.swipeId,
      digest: newFloor0.digest,
      chainDigest: newChainDigest
    });
    const pub = validBundle.publicData;
    const keys = NS.schema.PUBLIC_ROOT_KEYS;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (pub[k] !== undefined) base[k] = _clone(pub[k]);
    }
    const prot = validBundle.protectedState;
    base._act = (Number.isInteger(prot._act) && prot._act >= 1 && prot._act <= 6) ? prot._act : 1;
    base._realm = NS.schema.REALM_CODES.indexOf(prot._realm) >= 0 ? prot._realm : 'r1';
    // 跨聊天落定后清除转场收尾临时态与单轮 freshGates，直接以已落定场域接续
    const nextRoute = NS.schema.createInitialRouteMeta(prot._route);
    nextRoute.closing = false;
    nextRoute.fromRealm = '';
    nextRoute.freshGates = [];
    base._route = nextRoute;
    base._mem = _collapseMemoryRecordsForMigration(prot._mem);
    if (NS.story && _isObj(prot._story)) {
      const migratedStory = NS.story.normalizeStoryState(prot._story);
      migratedStory.pendingBridge = '';
      migratedStory.pendingArrivalMode = '';
      base._story = migratedStory;
    }
    if (NS.economy && _isObj(prot._economy)) {
      base._economy = NS.economy.normalizeEconomyState(prot._economy, base);
    }
    if (NS.diary && _isObj(prot._diary)) {
      base._diary = NS.diary.normalizeDiaryState(prot._diary);
    }
    base._profile = _isObj(prot._profile) ? _clone(prot._profile) : null;
    base._bookmarks = Array.isArray(prot._bookmarks)
      ? prot._bookmarks.map(function (b) { return NS.memory.normalizeBookmarkSpec(b, null); }).filter(Boolean)
      : [];
    base._calibrations = NS.calibrate.createInitialCalibrationState();
    return base;
  }

  /**
   * 构建协调器续玩导出与导入门面（严守不覆盖在玩非空聊天、失败无损回滚原开场）
   */
  function createResumeFacade(hooks) {
    function exportResumePackage(opts) {
      if (!hooks.isActive()) return { ok: false, status: 'inactive', reason: '当前并非本角色卡会话' };
      const options = _isObj(opts) ? opts : {};
      hooks.ensureInitialized();
      const chat = hooks.getChat();
      const scope = hooks.getScope();
      const anchor = _locateExportAnchorFloor(chat);
      if (!anchor) return { ok: false, status: 'no_valid_floor', reason: '当前聊天尚无有效楼层' };
      const fullState = hooks.resolveStateUpTo(anchor.messageId);
      const ctx0 = hooks.readZeroFloorFull();
      return buildResumeBundle({
        chat: chat,
        scope: scope,
        fullState: fullState,
        zeroFloorState: ctx0 ? ctx0.state0 : fullState,
        adoptedScope: hooks.getAdoptedScope(scope),
        zeroProfile: options.zeroProfile,
        inputDraft: options.inputDraft
      });
    }

    function importResumePackage(rawBundle, opts) {
      if (!hooks.isActive()) return { ok: false, status: 'wrong_card', reason: '当前角色卡不匹配，拒绝导入续玩进度' };
      const options = _isObj(opts) ? opts : {};
      const checked = validateResumeBundle(rawBundle);
      if (!checked.ok) return checked;

      const chat = hooks.getChat();
      const scope = hooks.getScope();
      if (!scope || !Array.isArray(chat) || !chat.length) {
        return { ok: false, status: 'empty_chat', reason: '目标聊天尚未就绪' };
      }
      if (!_isFreshTargetChat(chat) && !options.allowReplaceZeroOnly) {
        return {
          ok: false,
          status: 'chat_not_fresh',
          reason: '当前聊天已有对话推进，请先在酒馆新建本角色的空白聊天再导入续玩进度'
        };
      }

      const origMsg0 = _clone(chat[0]);
      const resumedText = _cleanVisibleSceneText(checked.bundle.tailSceneText);
      const replaced = hooks.replaceZeroMessage(resumedText);
      if (!replaced) {
        return { ok: false, status: 'replace_zero_failed', reason: '宿主未能更新首楼开场消息，原开场已保留' };
      }

      const f0 = NS.locator.inspectFloor(hooks.getChat(), 0);
      if (!f0.ok || f0.isUser) {
        hooks.restoreRawZeroMessage(origMsg0);
        return { ok: false, status: 'verify_zero_failed', reason: '首楼校验未通过，已回滚原开场' };
      }
      const nextChain0 = NS.locator.computeAssistantChainDigest(hooks.getChat(), 0);
      const nextState0 = prepareResumedZeroState(checked.bundle, scope, f0, nextChain0);
      const wr = hooks.writeFloorState(scope, f0, nextState0);
      if (!wr.ok) {
        hooks.restoreRawZeroMessage(origMsg0);
        return { ok: false, status: 'write_state_failed', reason: '写入续玩状态失败，已回滚原开场' };
      }

      hooks.bumpEpochAndResetGuard();
      hooks.emitUpdated(0, 'resume_imported');
      return {
        ok: true,
        status: 'resumed',
        preview: _clone(checked.bundle.preview),
        zeroProfile: _normalizeZeroProfile(checked.bundle.zeroProfile),
        pendingUserDraft: checked.bundle.pendingUserDraft || '',
        tailSceneText: resumedText
      };
    }

    return {
      exportResumePackage: exportResumePackage,
      importResumePackage: importResumePackage,
      validateResumePackage: validateResumeBundle
    };
  }

  NS.resume = Object.freeze({
    RESUME_FORMAT: RESUME_FORMAT,
    RESUME_CARD_ID: RESUME_CARD_ID,
    buildResumeBundle: buildResumeBundle,
    validateResumeBundle: validateResumeBundle,
    prepareResumedZeroState: prepareResumedZeroState,
    createResumeFacade: createResumeFacade
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
