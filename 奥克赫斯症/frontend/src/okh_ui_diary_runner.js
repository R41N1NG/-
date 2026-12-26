/**
 * @module      okh_ui_diary_runner
 * @updated     2026-12-25 19:30
 * @status      active
 * @reason      实现 D70 副模型私人记录自动预写与按需单页补写执行器：首启费用确认、正文生成优先让路、8 轮与 10 分钟硬冷却频控、单批合写最多 3 页、分支与楼层二次校验防迟到覆盖及失败保素材降级
 * @deps        OKH.parse
 * @provides    { MAX_BATCH_PAGES, MIN_TURN_GAP, COOLDOWN_MS, CONSENT_KEY, buildDiaryPrompt, parseDiaryOutput, createDiaryRunner }
 */
OKH.diaryRunner = (function () {
  'use strict';

  // D70 硬性成本保护常数：单批最多合写 3 页、至少间隔 8 轮、10 分钟内至多 1 次自动合批
  const MAX_BATCH_PAGES = 3;
  const MIN_TURN_GAP = 8;
  const COOLDOWN_MS = 10 * 60 * 1000;
  const CONSENT_KEY = 'okh_diary_d70_consent_v1';
  const MAX_HISTORY = 10;
  const CHAR_NAMES = Object.freeze({ c1: '妮丝', c2: '伊丝娜', c3: '奥罗拉', c4: '古兰' });

  const CLEAN_XML_RE = /<(wave_plan|think|thinking|antThinking|thought|reasoning|scratchpad|inner_monologue|reflection|cot|details|Memory|wave_weather|status_bar|UpdateVariable|JSONPatch)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi;
  const CLEAN_THOUGHT_FENCE_RE = /(?:\x60{3}|~{3})(?:think|thinking|thought|reasoning|cot|plan)\b[\s\S]*?(?:\x60{3}|~{3}|$)/gi;
  const CLEAN_WRAPPER_RE = /<\/?(?:content|response|story|output)\b[^>]*>/gi;
  const CLEAN_UNWRAP_FENCE_RE = /(?:\x60{3}|~{3})(?:markdown|md|text|json)?[ \t]*\r?\n([\s\S]*?)\r?\n(?:\x60{3}|~{3})/gi;

  function _cleanText(raw) {
    return String(raw || '')
      .replace(CLEAN_XML_RE, ' ')
      .replace(/\x3c!--[\s\S]*?(?:--\x3e|$)/g, ' ')
      .replace(CLEAN_THOUGHT_FENCE_RE, ' ')
      .replace(CLEAN_WRAPPER_RE, '\n')
      .replace(CLEAN_UNWRAP_FENCE_RE, '$1')
      .trim();
  }

  function _speakerName(owner, assets) {
    if (assets && typeof assets.info === 'function') {
      const info = assets.info(owner);
      if (info && info.name) return info.name;
    }
    return CHAR_NAMES[owner] || '同伴';
  }

  /** 仅将当页时间与知情边界内已裁剪好的材料组装为静默补写简报（严禁注入晚于当页或跨场域内容） */
  function buildDiaryPrompt(tasks, assets) {
    const list = Array.isArray(tasks) ? tasks.slice(0, MAX_BATCH_PAGES) : [];
    const lines = [
      '请根据下方已按日期与知情范围裁好的素材，用第一人称手记笔调补写人物的私人记录页。',
      '硬性要求：只使用每页各自列出的素材，不得引入晚于该页日期的新事、不得编造未列出的他人私密、不得添加额外说明文字。',
      '若某页标有「必须原样保留锚点句」，正文须原字包含该句。每页正文约 60 至 240 字。'
    ];
    for (let i = 0; i < list.length; i++) {
      const t = list[i], name = _speakerName(t.owner, assets);
      lines.push('', '【待写第 ' + (i + 1) + ' 页】pageId=' + t.pageId + ' ｜ 执笔人=' + name + ' ｜ 载体=' + (t.carrierName || '私人记录') + ' ｜ 日期=' + (t.dayKey || '未注日期'));
      if (t.fixedAnchorText) lines.push('必须原样保留锚点句：' + t.fixedAnchorText);
      if (t.torn) lines.push('页态说明：此页留有折痕或残缺，笔触自然留白即可。');
      const mats = Array.isArray(t.materials) ? t.materials : [];
      if (!mats.length) { lines.push('当时可用素材：仅保留简短日常起笔与上述锚点。'); continue; }
      lines.push('当时可用素材：');
      for (let m = 0; m < mats.length; m++) {
        const it = mats[m];
        if (!it || !it.text) continue;
        if (it.realm && t.realm && it.realm !== t.realm) continue;
        if (it.owner && t.owner && it.owner !== t.owner) continue;
        if (Number.isInteger(t.cutoffDayOrder) && Number.isInteger(it.dayOrder) && it.dayOrder > t.cutoffDayOrder) continue;
        lines.push('- ' + it.text + (it.isGuess ? '（个人猜想，非既定事实）' : '') + (it.tone ? (' [' + it.tone + ']') : ''));
      }
    }
    lines.push('', '请严格按以下分段标签返回各页结果（每页一组）：');
    for (let j = 0; j < list.length; j++) {
      lines.push('===PAGE:' + list[j].pageId + '===', '标题：一句简短页题', '第一人称记录正文', '===END===');
    }
    return lines.join('\n');
  }

  function _splitTitleAndBody(rawBlock, fallbackTitle) {
    const text = String(rawBlock || '').trim();
    if (!text) return { title: fallbackTitle || '', body: '' };
    const lines = text.split(/\r?\n/), m = /^\s*(?:标题|页题)[：:]\s*(.+)$/.exec(lines[0] || '');
    const title = m ? m[1].trim().slice(0, 48) : '';
    const body = lines.slice(m ? 1 : 0).join('\n').trim().slice(0, 1200);
    return { title: title || fallbackTitle || '', body: body };
  }

  function _tryParseJsonPages(cleaned, tasks) {
    const s = String(cleaned || '').trim();
    if (!s || (s[0] !== '{' && s[0] !== '[')) return null;
    try {
      const parsed = JSON.parse(s);
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.pages) ? parsed.pages : [parsed]);
      const byId = Object.create(null);
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (!it || typeof it !== 'object') continue;
        const pid = String(it.pageId || it.id || (tasks.length === 1 ? tasks[0].pageId : '')).trim();
        const body = String(it.body || it.content || it.text || '').trim().slice(0, 1200);
        if (pid && body) byId[pid] = { title: String(it.title || '').trim().slice(0, 48), body: body };
      }
      return Object.keys(byId).length ? byId : null;
    } catch (err) { return null; }
  }

  /** 从静默副模型返回文本中清洗思考块并解析单页/合批页面映射 */
  function parseDiaryOutput(rawText, tasks) {
    const list = Array.isArray(tasks) ? tasks : [], cleaned = _cleanText(rawText), out = Object.create(null);
    if (!cleaned || !list.length) return out;
    const jsonMap = _tryParseJsonPages(cleaned, list);
    if (jsonMap) return jsonMap;
    const tagRe = /===PAGE:\s*([^=\r\n]+?)\s*===\s*([\s\S]*?)(?====END===|===PAGE:|$)/g;
    let hit = null;
    while ((hit = tagRe.exec(cleaned)) !== null) {
      const pid = hit[1].trim(), task = list.find(function (t) { return t.pageId === pid; });
      const parsed = _splitTitleAndBody(hit[2].replace(/===END===\s*$/, '').trim(), task ? task.dayKey : '');
      if (pid && parsed.body) out[pid] = parsed;
    }
    if (!Object.keys(out).length && list.length === 1) {
      const solo = _splitTitleAndBody(cleaned, list[0].dayKey || '');
      if (solo.body) out[list[0].pageId] = solo;
    }
    return out;
  }

  function createDiaryRunner(deps) {
    const cfg = (deps && typeof deps === 'object') ? deps : {}, host = cfg.host, assets = cfg.assets || null;
    const nowFn = typeof cfg.nowFn === 'function' ? cfg.nowFn : function () { return Date.now(); };
    const getRealm = typeof cfg.getRealm === 'function' ? cfg.getRealm : function () { return (host && host.readRealm) ? host.readRealm().realm : 'r1'; };
    const getRevealed = typeof cfg.getRevealedChars === 'function' ? cfg.getRevealedChars : function () { return ['c1']; };
    const cooldownMs = (typeof cfg.cooldownMs === 'number' && cfg.cooldownMs >= 0) ? cfg.cooldownMs : COOLDOWN_MS;
    const minTurnGap = (typeof cfg.minTurnGap === 'number' && cfg.minTurnGap >= 0) ? Math.floor(cfg.minTurnGap) : MIN_TURN_GAP;
    const deferDelayMs = (typeof cfg.deferDelayMs === 'number' && cfg.deferDelayMs >= 0) ? cfg.deferDelayMs : 240;

    let customGenerator = typeof cfg.generateFn === 'function' ? cfg.generateFn : null;
    let costConsentAck = _loadConsent(), consentDismissed = false, mainGenerating = false, inFlight = false;
    let deferredAuto = false, runnerEpoch = 1, lastBatchAt = 0, lastBatchTurn = -1, lastBatchScope = '', recentBatchTimes = [];
    let flushTimer = 0, stopped = false, lastRun = null;
    const history = [];

    function _storage() { try { return (host && host.hostWin && host.hostWin.localStorage) || null; } catch (e) { return null; } }
    function _loadConsent() { try { const s = _storage(); return Boolean(s && s.getItem(CONSENT_KEY) === '1'); } catch (e) { return false; } }
    function _saveConsent(val) { try { const s = _storage(); if (s) { if (val) s.setItem(CONSENT_KEY, '1'); else s.removeItem(CONSENT_KEY); } } catch (e) {} }
    function _notify() { if (typeof cfg.onStatusChange === 'function') { try { cfg.onStatusChange(getStatus()); } catch (e) {} } }
    function _clearTimer() { if (flushTimer && host && host.hostWin && host.hostWin.clearTimeout) host.hostWin.clearTimeout(flushTimer); flushTimer = 0; }
    function _recordRun(entry) {
      lastRun = Object.assign({ ts: nowFn() }, entry);
      history.push(lastRun);
      if (history.length > MAX_HISTORY) history.splice(0, history.length - MAX_HISTORY);
      _notify();
      return lastRun;
    }

    function _assistantTurnCount() {
      const list = (host && host.chatList) ? host.chatList() : null;
      if (!Array.isArray(list)) return 0;
      let n = 0;
      for (let i = 1; i < list.length; i++) {
        const m = list[i];
        if (m && !m.is_user && !m.is_system && !m.is_hidden) n++;
      }
      return n;
    }
    function _latestFloorId() {
      if (host && typeof host.latestAssistantFloorId === 'function') return host.latestAssistantFloorId();
      const list = (host && host.chatList) ? host.chatList() : null;
      if (!Array.isArray(list)) return -1;
      for (let i = list.length - 1; i >= 0; i--) {
        const m = list[i];
        if (m && !m.is_user && !m.is_system && !m.is_hidden) return i;
      }
      return -1;
    }
    function _isBusy() { return Boolean(mainGenerating || (host && host.isGenerating && host.isGenerating()) || inFlight); }
    function _isAutoPrewriteOn() {
      if (!host || typeof host.readDiary !== 'function') return false;
      const v = host.readDiary({ realm: getRealm(), revealedChars: getRevealed() });
      return Boolean(v && v.available && v.autoPrewrite !== false);
    }

    function _checkCooldown(now, curTurns) {
      recentBatchTimes = recentBatchTimes.filter(function (t) { return (now - t) < cooldownMs; });
      const curScope = (host && host.scopeKey) ? host.scopeKey() : '';
      const effectiveLastTurn = (lastBatchTurn >= 0 && (!lastBatchScope || lastBatchScope === curScope) && curTurns >= lastBatchTurn) ? lastBatchTurn : -1;
      const turnsRemain = effectiveLastTurn >= 0 ? Math.max(0, minTurnGap - (curTurns - effectiveLastTurn)) : 0;
      if (recentBatchTimes.length >= 1) return { allowed: false, reason: 'cooldown_time', remainingMs: Math.max(0, cooldownMs - (now - recentBatchTimes[0])), remainingTurns: turnsRemain };
      if (lastBatchAt > 0 && (now - lastBatchAt) < cooldownMs) return { allowed: false, reason: 'cooldown_time', remainingMs: cooldownMs - (now - lastBatchAt), remainingTurns: turnsRemain };
      if (effectiveLastTurn >= 0 && turnsRemain > 0) return { allowed: false, reason: 'cooldown_turns', remainingMs: 0, remainingTurns: turnsRemain };
      return { allowed: true, reason: '', remainingMs: 0, remainingTurns: 0 };
    }

    function _captureDispatchSnap(floorId, realm) {
      const list = (host && host.chatList) ? host.chatList() : null, msg = (Array.isArray(list) && floorId >= 0) ? list[floorId] : null;
      if (!msg || msg.is_user || msg.is_system || msg.is_hidden) return null;
      return {
        epoch: runnerEpoch, chatScope: (host && host.scopeKey) ? host.scopeKey() : '', floorId: floorId,
        swipeId: Number.isInteger(msg.swipe_id) ? msg.swipe_id : 0, rawMes: typeof msg.mes === 'string' ? msg.mes : '',
        realm: realm, ticket: (host && host.createStateTicket) ? host.createStateTicket(floorId) : null
      };
    }

    function _verifyDispatchSnap(snap) {
      if (!snap || stopped || !host || (host.isOurCard && !host.isOurCard())) return { ok: false, reason: '会话已切出或停用' };
      if (runnerEpoch !== snap.epoch) return { ok: false, reason: '检测到换版、删改或切换聊天，迟到草稿已作废' };
      if (host.scopeKey && host.scopeKey() !== snap.chatScope) return { ok: false, reason: '当前聊天已切换，迟到草稿已作废' };
      if (getRealm() !== snap.realm) return { ok: false, reason: '当前所处场域已变更，迟到草稿已作废' };
      if (_latestFloorId() !== snap.floorId) return { ok: false, reason: '已有新楼层推进，旧楼迟到草稿已作废' };
      const list = host.chatList ? host.chatList() : null, msg = Array.isArray(list) ? list[snap.floorId] : null;
      if (!msg || msg.is_user || msg.is_system || msg.is_hidden) return { ok: false, reason: '目标楼层已不存在，迟到草稿已作废' };
      const curSwipe = Number.isInteger(msg.swipe_id) ? msg.swipe_id : 0, curMes = typeof msg.mes === 'string' ? msg.mes : '';
      if (curSwipe !== snap.swipeId || curMes !== snap.rawMes) return { ok: false, reason: '目标楼层分支或正文已改动，迟到草稿已作废' };
      return { ok: true, reason: '' };
    }

    async function _invokeSideModel(promptText, meta, overrideGen) {
      const fn = typeof overrideGen === 'function' ? overrideGen : customGenerator;
      if (typeof fn === 'function') {
        const res = await fn(promptText, meta);
        if (typeof res === 'string') return { ok: true, text: res, via: 'custom_stub' };
        if (res && typeof res === 'object') {
          if (res.ok === false) return { ok: false, text: '', via: res.via || 'custom_stub', reason: res.reason || '副模型返回失败' };
          return { ok: true, text: String(res.text || res.output || ''), via: res.via || 'custom_stub' };
        }
        return { ok: false, text: '', via: 'custom_stub', reason: '副模型未返回有效文本' };
      }
      if (host && typeof host.callQuietModel === 'function') return await host.callQuietModel(promptText, meta);
      return { ok: false, text: '', via: 'none', reason: '当前宿主未提供静默副模型接口，已完整保留原素材' };
    }

    async function _executeTasks(mode, tasks, snap, opts) {
      const options = (opts && typeof opts === 'object') ? opts : {}, pageIds = tasks.map(function (t) { return t.pageId; });
      const baseMeta = { mode: mode, realm: snap.realm, floorId: snap.floorId, swipeId: snap.swipeId };
      let genRes;
      try {
        genRes = await _invokeSideModel(buildDiaryPrompt(tasks, assets), Object.assign({ pageIds: pageIds, tasks: tasks }, baseMeta), options.generateFn);
      } catch (err) {
        return _recordRun(Object.assign({ ok: false, status: 'failed', reason: ((err && err.message) || '静默副模型调用异常') + '（原素材已完整保留）', pageIds: pageIds, committedCount: 0, failedCount: tasks.length, preservedMaterials: true, via: 'error' }, baseMeta));
      }
      if (!genRes || !genRes.ok) {
        return _recordRun(Object.assign({ ok: false, status: (genRes && genRes.via === 'none') ? 'generator_unavailable' : 'failed', reason: (genRes && genRes.reason) || '副模型未能生成内容，原素材已完整保留', pageIds: pageIds, committedCount: 0, failedCount: tasks.length, preservedMaterials: true, via: (genRes && genRes.via) || 'none' }, baseMeta));
      }
      const check = _verifyDispatchSnap(snap);
      if (!check.ok) {
        return _recordRun(Object.assign({ ok: false, status: 'discarded_stale_branch', reason: check.reason, pageIds: pageIds, committedCount: 0, failedCount: tasks.length, preservedMaterials: true, via: genRes.via || 'quiet' }, baseMeta));
      }
      const parsedMap = parseDiaryOutput(genRes.text, tasks), committedIds = [];
      let committed = 0, failed = 0;
      const commitOpts = snap.ticket
        ? { ticket: snap.ticket, expectedScope: snap.ticket.chatScope, expectedSwipeId: snap.swipeId, expectedDigest: snap.ticket.digest }
        : { expectedScope: snap.chatScope, expectedSwipeId: snap.swipeId };
      for (let i = 0; i < tasks.length; i++) {
        const t = tasks[i], drafted = parsedMap[t.pageId];
        if (!drafted || !drafted.body || (t.fixedAnchorText && drafted.body.indexOf(t.fixedAnchorText) < 0)) { failed++; continue; }
        const res = host.runDiaryAction(snap.floorId, 'commit_page', {
          pageId: t.pageId, realm: t.realm, owner: t.owner, dayKey: t.dayKey, dayOrder: t.cutoffDayOrder,
          title: drafted.title || t.dayKey, body: drafted.body, source: mode,
          materialIds: Array.isArray(t.materialIds) ? t.materialIds.slice() : [],
          markRead: mode === 'on_demand_b', readVia: mode === 'on_demand_b' ? (options.readVia || 'shown') : '',
          sourceOrigin: t.origin, origin: t.origin
        }, commitOpts);
        if (res && res.ok && res.applied) { committed++; committedIds.push(t.pageId); } else failed++;
      }
      const okAll = committed > 0;
      return _recordRun(Object.assign({
        ok: okAll, status: okAll ? 'committed' : 'failed',
        reason: okAll ? ('已补写 ' + committed + ' 页私人记录') : '未能解析或落盘有效页面，原素材已完整保留',
        pageIds: committedIds.length ? committedIds : pageIds, committedCount: committed, failedCount: failed,
        preservedMaterials: true, via: genRes.via || 'quiet'
      }, baseMeta));
    }

    async function runAutoBatch(opts) {
      const options = (opts && typeof opts === 'object') ? opts : {};
      if (stopped || !host || (host.isOurCard && !host.isOurCard())) return { ok: false, skipped: true, reason: 'inactive' };
      if (typeof host.prepareDiaryBatch !== 'function' || typeof host.runDiaryAction !== 'function') return { ok: false, skipped: true, reason: 'diary_api_unavailable' };
      if (!_isAutoPrewriteOn()) return { ok: false, skipped: true, reason: 'auto_prewrite_disabled' };
      if (!costConsentAck) return { ok: false, skipped: true, reason: 'consent_required', needsConsent: true };
      if (_isBusy()) { deferredAuto = true; _notify(); return { ok: false, skipped: true, deferred: true, reason: 'deferred_busy' }; }
      const now = nowFn(), curTurns = _assistantTurnCount(), cd = _checkCooldown(now, curTurns);
      if (!cd.allowed) return { ok: false, skipped: true, reason: cd.reason, remainingMs: cd.remainingMs, remainingTurns: cd.remainingTurns };
      const floorId = _latestFloorId(), realm = getRealm(), snap = _captureDispatchSnap(floorId, realm);
      if (!snap) return { ok: false, skipped: true, reason: 'no_valid_floor' };
      const plan = host.prepareDiaryBatch(floorId, { realm: realm, maxBatch: MAX_BATCH_PAGES }), revealed = getRevealed();
      const tasks = ((plan && plan.ok && Array.isArray(plan.tasks)) ? plan.tasks : [])
        .filter(function (t) { return t && t.realm === realm && revealed.indexOf(t.owner) >= 0; }).slice(0, MAX_BATCH_PAGES);
      if (!tasks.length) { deferredAuto = false; return { ok: true, skipped: true, reason: 'no_pending_tasks', committedCount: 0 }; }
      if (typeof options.generateFn === 'function' || customGenerator || (host.hasQuietModel && host.hasQuietModel())) {
        lastBatchAt = now; lastBatchTurn = curTurns; lastBatchScope = snap.chatScope; recentBatchTimes.push(now);
      }
      inFlight = true; deferredAuto = false; _notify();
      try { return await _executeTasks('batch_c', tasks, snap, options); }
      finally { inFlight = false; _notify(); }
    }

    async function backfillSinglePage(pageSpec, opts) {
      const options = (opts && typeof opts === 'object') ? opts : {}, spec = (pageSpec && typeof pageSpec === 'object') ? pageSpec : {};
      if (stopped || !host || (host.isOurCard && !host.isOurCard())) return { ok: false, skipped: true, reason: 'inactive' };
      if (typeof host.runDiaryAction !== 'function') return { ok: false, skipped: true, reason: 'diary_api_unavailable' };
      if (_isBusy()) return { ok: false, skipped: true, deferred: true, reason: 'deferred_busy', message: '主对话正在生成中，请待正文结束后再补写此页' };
      const floorId = _latestFloorId(), realm = getRealm(), snap = _captureDispatchSnap(floorId, realm);
      if (!snap) return { ok: false, skipped: true, reason: 'no_valid_floor' };
      const openRes = host.runDiaryAction(floorId, 'open_page', {
        pageId: spec.pageId || spec.id || '', realm: realm, owner: spec.owner || spec.who || '',
        dayKey: spec.dayKey || spec.dateText || '', readVia: spec.readVia || options.readVia || 'shown'
      });
      if (!openRes || !openRes.ok) return { ok: false, status: (openRes && openRes.status) || 'open_failed', reason: (openRes && openRes.errors && openRes.errors[0] && openRes.errors[0].detail) || '当前尚未找到该页记录素材' };
      if (!openRes.needsWrite) return { ok: true, cached: true, status: openRes.status, page: openRes.meta && openRes.meta.page, modelCalls: 0 };
      const brief = openRes.meta && openRes.meta.brief;
      if (!brief) return { ok: false, status: 'missing_brief', reason: '无法组装该页补写简报' };
      inFlight = true; _notify();
      try { return await _executeTasks('on_demand_b', [brief], snap, Object.assign({}, options, { readVia: spec.readVia || options.readVia || 'shown' })); }
      finally { inFlight = false; _notify(); }
    }

    function _scheduleDeferredFlush() {
      _clearTimer();
      if (stopped || !host || !host.hostWin || !host.hostWin.setTimeout) return;
      const epochAtSchedule = runnerEpoch;
      flushTimer = host.hostWin.setTimeout(function () {
        flushTimer = 0;
        if (!stopped && epochAtSchedule === runnerEpoch && !_isBusy()) runAutoBatch().catch(function () {});
      }, deferDelayMs);
    }

    function confirmConsentAndEnable() {
      costConsentAck = true; consentDismissed = false; _saveConsent(true);
      const res = (host && host.setDiaryAutoPrewrite) ? host.setDiaryAutoPrewrite(true) : { ok: true, autoPrewrite: true };
      _notify();
      return Object.assign({ ok: true, costConsentAck: true, autoPrewrite: true }, res);
    }
    function declineConsent() {
      costConsentAck = false; consentDismissed = true; _saveConsent(false); deferredAuto = false;
      const res = (host && host.setDiaryAutoPrewrite) ? host.setDiaryAutoPrewrite(false) : { ok: true, autoPrewrite: false };
      _notify();
      return Object.assign({ ok: true, costConsentAck: false, autoPrewrite: false }, res);
    }
    function setAutoPrewrite(enabled) {
      if (!enabled) {
        deferredAuto = false;
        const offRes = (host && host.setDiaryAutoPrewrite) ? host.setDiaryAutoPrewrite(false) : { ok: true, autoPrewrite: false };
        _notify();
        return Object.assign({ ok: true, autoPrewrite: false }, offRes);
      }
      if (!costConsentAck) {
        consentDismissed = false; _notify();
        return { ok: false, needsConsent: true, autoPrewrite: false, reason: '首次启用自动预写前，请先阅读并确认额外模型费用说明。' };
      }
      const onRes = (host && host.setDiaryAutoPrewrite) ? host.setDiaryAutoPrewrite(true) : { ok: true, autoPrewrite: true };
      _notify();
      return Object.assign({ ok: true, autoPrewrite: true }, onRes);
    }

    function _formatStatusText(autoOn, cd) {
      if (inFlight) return '正在补写私人记录页…';
      if (mainGenerating && deferredAuto) return '正文生成中，记录预写已自动让路';
      if (!autoOn) return '自动预写已关（已有页与素材均保留，可随时单页补写）';
      if (!costConsentAck) return '待确认首次开启的额外模型费用说明';
      if (lastRun && lastRun.status === 'discarded_stale_branch') return '分支或楼层已变动，迟到草稿已作废';
      if (lastRun && (lastRun.status === 'failed' || lastRun.status === 'generator_unavailable')) return lastRun.reason || '上次未完成补写，原素材已完整保留';
      if (lastRun && lastRun.status === 'committed') return '最近已补写 ' + lastRun.committedCount + ' 页';
      if (!cd.allowed) {
        const mins = Math.max(1, Math.ceil(cd.remainingMs / 60000));
        return cd.reason === 'cooldown_time' ? ('合批冷却中（约 ' + mins + ' 分钟后再试，可随时手动单页补写）') : ('合批间隔中（尚余 ' + cd.remainingTurns + ' 轮，可随时手动单页补写）');
      }
      return '空闲（低频合批，最多 3 页/次，正文优先）';
    }

    function getStatus() {
      const now = nowFn(), curTurns = _assistantTurnCount(), cd = _checkCooldown(now, curTurns), autoOn = _isAutoPrewriteOn();
      return {
        costConsentAck: costConsentAck, consentDismissed: consentDismissed, autoPrewrite: autoOn,
        effectiveAutoEnabled: Boolean(autoOn && costConsentAck), mainGenerating: mainGenerating,
        inFlight: inFlight, deferredAuto: deferredAuto, runnerEpoch: runnerEpoch, assistantTurns: curTurns,
        cooldownRemainingMs: cd.remainingMs, turnsRemaining: cd.remainingTurns, minTurnGap: minTurnGap,
        cooldownMs: cooldownMs, maxBatchPages: MAX_BATCH_PAGES, lastBatchAt: lastBatchAt, lastBatchTurn: lastBatchTurn,
        lastRun: lastRun ? Object.assign({}, lastRun) : null, history: history.slice(), statusText: _formatStatusText(autoOn, cd)
      };
    }

    return {
      getStatus: getStatus, confirmConsentAndEnable: confirmConsentAndEnable, declineConsent: declineConsent,
      setAutoPrewrite: setAutoPrewrite, runAutoBatch: runAutoBatch, backfillSinglePage: backfillSinglePage,
      onGenerationStarted: function () { mainGenerating = true; _notify(); },
      onGenerationEnded: function () { mainGenerating = false; _notify(); if (deferredAuto && !stopped) _scheduleDeferredFlush(); },
      onMessageReceived: function () { mainGenerating = false; _notify(); if ((deferredAuto || (costConsentAck && _isAutoPrewriteOn())) && !stopped) _scheduleDeferredFlush(); },
      onBranchInvalidated: function () { runnerEpoch++; deferredAuto = false; _clearTimer(); _notify(); },
      resetCooldown: function () { lastBatchAt = 0; lastBatchTurn = -1; lastBatchScope = ''; recentBatchTimes = []; _notify(); return getStatus(); },
      resetConsent: function () { costConsentAck = false; consentDismissed = false; _saveConsent(false); _notify(); return getStatus(); },
      setGenerator: function (fn) { customGenerator = typeof fn === 'function' ? fn : null; },
      stop: function () { stopped = true; runnerEpoch++; deferredAuto = false; _clearTimer(); }
    };
  }

  return {
    MAX_BATCH_PAGES: MAX_BATCH_PAGES, MIN_TURN_GAP: MIN_TURN_GAP, COOLDOWN_MS: COOLDOWN_MS,
    CONSENT_KEY: CONSENT_KEY, buildDiaryPrompt: buildDiaryPrompt, parseDiaryOutput: parseDiaryOutput,
    createDiaryRunner: createDiaryRunner
  };
})();
