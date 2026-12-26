/**
 * @module      sm_flow
 * @updated     2026-12-26 11:25
 * @status      active
 * @reason      1.1.0 R26 修补：D51 凝神昼夜判定优先接入 timeText/dateText 时钟（06:00-18:59 白日 / 19:00-05:59 夜晚，回退词法）、自动日记素材取消 2 人截断支持 4 人全采集、升级无剧透短称谓与前置神情括号识别及纯对白摘要去标签净化
 * @deps        sm_schema, sm_crystal, sm_memory, sm_economy, sm_diary, sm_events, sm_story, sm_parse
 * @provides    { createInitialProfileState, normalizeProfileState, projectProfileForRealm, isProfileNonDefault, normalizeBridgeOps, applyPatchFlowOps, collectAutoDiaryOps, composeAutoFloorPatch, buildWatchStoryBridge, buildFlowLedgerExtras, createFlowFacade }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});
  const MAX_INTIMACY_PER_CHAR = 12;
  const MAX_LIST_ENTRIES = 16;
  const DAYTIME_CUE_RE = /(?:清晨|上午|正午|中午|晌午|午后|下午|大白天|白天)/;
  const DANGER_CUE_RE = /(?:交手|激战|追杀|遇袭|魔兽扑来|急救|抢救|险情|危急)/;
  const NON_PROSE_RE = /<(?:wave_plan|think|thinking|details|pre|code|wave_weather|Memory|status_bar|UpdateVariable|JSONPatch|okh_whisper|okh_sparks)\b[^>]*>[\s\S]*?(?:<\/(?:wave_plan|think|thinking|details|pre|code|wave_weather|Memory|status_bar|UpdateVariable|JSONPatch|okh_whisper|okh_sparks)\s*>|$)/gi;
  const CUTAWAY_RE = /\x3c!--\s*cutaway:reader_only\s*--\x3e[\s\S]*?(?:\x3c!--\s*\/cutaway\s*--\x3e|$)/gi;
  const COMMENT_RE = /\x3c!--[\s\S]*?(?:--\x3e|$)/g;
  const SPEAKER_TITLE_SUFFIX = '(?:(?![说道问答喊叫喝笑叹骂吼斥劝喃想写看听盯望瞧瞥走跑停站坐蹲拿递翻低抬转偏歪摇点眨皱抿轻小微微又也才刚却正还就都把被向朝对跟和与给在从到往来去])[\\u4e00-\\u9fff]{1,3})?';
  const SPEAKER_LINE_RE = new RegExp('(?:^|\\n)[ \\t]*(?:\\*{1,2}|__)?(妮丝|伊丝娜|奥罗拉|古兰)' + SPEAKER_TITLE_SUFFIX + '(?:\\*{1,2}|__)?(?:\\s*[\\[【][^\\]】\\r\\n]{1,12}[\\]】])?(?:\\*{1,2}|__)?\\s*[：:]', 'g');
  const SPEAKER_PREFIX_RE = new RegExp('^(?:\\*{1,2}|__)?(?:妮丝|伊丝娜|奥罗拉|古兰)' + SPEAKER_TITLE_SUFFIX + '(?:\\*{1,2}|__)?(?:\\s*[\\[【][^\\]】\\r\\n]{1,12}[\\]】])?(?:\\*{1,2}|__)?\\s*[：:](?:\\*{1,2}|__)?\\s*(?:[\\[【][^\\]】\\r\\n]{1,12}[\\]】]\\s*)?');
  const DIARY_CONTACT_RE = /(?:递过|递给|递来|翻开|翻看|翻阅|打开|借你看|给你看|凑过去看|摊开|展示)[^。！？\n]{0,18}(?:日记|手账|笔记|相册|小本子|本子|备忘录|随身本)|(?:日记|手账|笔记|相册|小本子|本子|备忘录|随身本)[^。！？\n]{0,12}(?:递过|递给|递来|翻开|翻看|翻阅|打开|借你看|给你看|摊开|展示)/;
  const DIARY_NEG_RE = /(?:没有|没能|未能|并未|不曾|别|不要|没打算|不想)[^，。！？\n]{0,6}(?:递过|递给|递来|翻开|翻看|翻阅|打开|摊开|展示)/;
  const OPP_REQUEST_SET = Object.freeze({ open: 1, accepted: 1, declined: 1, reschedule_declined: 1, withdrawn: 1 });
  const OPP_PROGRESS_SET = Object.freeze({ candidate: 1, active: 1, bought: 1, worn_to_date: 1, done: 1, expired: 1 });
  const CHAR_LABELS = Object.freeze({ c1: '妮丝', c2: '伊丝娜', c3: '奥罗拉', c4: '古兰' });
  const CMD_TO_STORY = Object.freeze({
    listen_echo: 'listen_echo', watch_shift: 'shift_watch', shift_watch: 'shift_watch',
    epilogue_switch: 'switch_epilogue_side', switch_epilogue_side: 'switch_epilogue_side'
  });

  function _isObj(val) { return Boolean(val) && typeof val === 'object' && !Array.isArray(val); }
  function _clone(val) { return JSON.parse(JSON.stringify(val)); }
  function _cleanStr(val, cap) { return typeof val === 'string' ? val.trim().slice(0, cap) : ''; }
  function _resolveRealm(st, fallback) {
    if (_isObj(st) && _isObj(st._route) && st._route.closing && st._route.fromRealm) return st._route.fromRealm;
    const raw = _isObj(st) ? st._realm : '';
    return NS.schema.REALM_CODES.indexOf(raw) >= 0 ? raw : (fallback || 'r1');
  }
  function _emptySideProfile() { return { intimacy: { c1: [], c2: [], c3: [], c4: [] }, injuries: {}, skills: [], certs: [] }; }
  function createInitialProfileState() { return { r1: _emptySideProfile(), r2: _emptySideProfile() }; }
  function _cleanStrArr(raw, cap, itemMax) {
    const out = [];
    if (!Array.isArray(raw)) return out;
    for (let i = 0; i < raw.length && out.length < cap; i++) {
      const s = _cleanStr(raw[i], itemMax);
      if (s && out.indexOf(s) < 0) out.push(s);
    }
    return out;
  }
  function _normalizeSideProfile(raw) {
    const src = _isObj(raw) ? raw : {}, out = _emptySideProfile();
    const rawInt = _isObj(src.intimacy) ? src.intimacy : {}, rawInj = _isObj(src.injuries) ? src.injuries : {};
    for (let i = 0; i < NS.schema.CHAR_CODES.length; i++) {
      const c = NS.schema.CHAR_CODES[i], inj = _cleanStr(rawInj[c], 120);
      out.intimacy[c] = _cleanStrArr(rawInt[c], MAX_INTIMACY_PER_CHAR, 120);
      if (inj) out.injuries[c] = inj;
    }
    out.skills = _cleanStrArr(src.skills, MAX_LIST_ENTRIES, 64);
    out.certs = _cleanStrArr(src.certs, MAX_LIST_ENTRIES, 64);
    return out;
  }
  function normalizeProfileState(raw) {
    return _isObj(raw) ? { r1: _normalizeSideProfile(raw.r1), r2: _normalizeSideProfile(raw.r2) } : createInitialProfileState();
  }
  function _isSideProfileUsed(side) {
    if (!_isObj(side)) return false;
    if ((side.skills && side.skills.length) || (side.certs && side.certs.length) || (side.injuries && Object.keys(side.injuries).length)) return true;
    for (let i = 0; i < NS.schema.CHAR_CODES.length; i++) {
      const arr = side.intimacy && side.intimacy[NS.schema.CHAR_CODES[i]];
      if (Array.isArray(arr) && arr.length > 0) return true;
    }
    return false;
  }
  function isProfileNonDefault(raw) {
    if (!_isObj(raw)) return false;
    const norm = normalizeProfileState(raw);
    return _isSideProfileUsed(norm.r1) || _isSideProfileUsed(norm.r2);
  }
  function projectProfileForRealm(stateSnap, resolvedRealm) {
    const realm = NS.schema.REALM_CODES.indexOf(resolvedRealm) >= 0 ? resolvedRealm : _resolveRealm(stateSnap, 'r1');
    const side = _normalizeSideProfile(_isObj(stateSnap && stateSnap._profile) ? stateSnap._profile[realm] : null);
    return { intimacy: side.intimacy, adventure: { injuries: side.injuries, skills: side.skills, certs: side.certs } };
  }
  function _applyIntimacyOp(side, op) {
    const code = NS.schema.resolveCharCode(op.charCode);
    if (!code) return false;
    const list = side.intimacy[code];
    if (op.op === 'remove') {
      const target = _cleanStr(op.value, 120), next = target ? list.filter(function (s) { return s !== target; }) : [];
      if (next.length === list.length) return false;
      side.intimacy[code] = next;
      return true;
    }
    if (op.op === 'set' && Array.isArray(op.value)) {
      const nextArr = _cleanStrArr(op.value, MAX_INTIMACY_PER_CHAR, 120);
      if (JSON.stringify(nextArr) === JSON.stringify(list)) return false;
      side.intimacy[code] = nextArr;
      return true;
    }
    const text = _cleanStr(op.value, 120);
    if (!text || list.indexOf(text) >= 0) return false;
    list.push(text);
    if (list.length > MAX_INTIMACY_PER_CHAR) side.intimacy[code] = list.slice(-MAX_INTIMACY_PER_CHAR);
    return true;
  }
  function _applyInjuryOp(side, op) {
    const code = NS.schema.resolveCharCode(op.charCode);
    if (!code) return false;
    const text = _cleanStr(op.value, 120);
    if (op.op === 'remove' || !text) {
      if (!Object.prototype.hasOwnProperty.call(side.injuries, code)) return false;
      delete side.injuries[code];
      return true;
    }
    if (side.injuries[code] === text) return false;
    side.injuries[code] = text;
    return true;
  }
  function _applyTagListOp(side, field, op) {
    const list = side[field];
    if (op.op === 'remove') {
      const target = _cleanStr(op.value, 64), next = target ? list.filter(function (s) { return s !== target; }) : [];
      if (next.length === list.length) return false;
      side[field] = next;
      return true;
    }
    if (op.op === 'set' && Array.isArray(op.value)) {
      const nextArr = _cleanStrArr(op.value, MAX_LIST_ENTRIES, 64);
      if (JSON.stringify(nextArr) === JSON.stringify(list)) return false;
      side[field] = nextArr;
      return true;
    }
    const text = _cleanStr(op.value, 64);
    if (!text || list.indexOf(text) >= 0) return false;
    list.push(text);
    if (list.length > MAX_LIST_ENTRIES) side[field] = list.slice(-MAX_LIST_ENTRIES);
    return true;
  }
  function _applyProfileOps(nextState, ops) {
    if (!Array.isArray(ops) || !ops.length) return false;
    const realm = _resolveRealm(nextState, 'r1'), profile = normalizeProfileState(nextState._profile), side = profile[realm];
    let changed = false;
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (!_isObj(op)) continue;
      if (op.kind === 'intimacy' && _applyIntimacyOp(side, op)) changed = true;
      else if (op.kind === 'injuries' && _applyInjuryOp(side, op)) changed = true;
      else if ((op.kind === 'skills' || op.kind === 'certs') && _applyTagListOp(side, op.kind, op)) changed = true;
    }
    if (changed) nextState._profile = isProfileNonDefault(profile) ? profile : null;
    return changed;
  }
  function _resolveSpecialFundOp(nextState, op) {
    const gid = _cleanStr(op.grantId, 36);
    const amt = typeof op.amount === 'number' && Number.isFinite(op.amount) ? op.amount : null;
    if (!gid || amt === null) return null;
    const realm = _resolveRealm(nextState, 'r1');
    const econ = NS.economy ? NS.economy.normalizeEconomyState(nextState._economy, nextState) : null;
    const acct = econ && econ[realm], hasGrant = Boolean(acct && acct.grants && acct.grants[gid]);
    if (op.mode === 'set' || (!hasGrant && amt >= 0)) return { action: 'create_grant', grantId: gid, label: _cleanStr(op.label, 48) || gid, amount: Math.max(0, amt) };
    if (amt < 0) return { action: 'pay', grantId: gid, amount: Math.abs(amt), label: gid };
    return amt > 0 ? { action: 'income', toGrantId: gid, amount: amt, label: gid } : null;
  }
  function _resolveEventStageOp(op) {
    const tKey = _cleanStr(op.topicKey, 32), stage = _cleanStr(op.stage, 32);
    if (!tKey || !stage) return null;
    if (stage === 'cancel_original') return { op: 'cancel_original', topicKey: tKey };
    if (OPP_REQUEST_SET[stage]) return { op: 'upsert', topicKey: tKey, request: stage };
    if (OPP_PROGRESS_SET[stage]) return { op: 'upsert', topicKey: tKey, progress: stage };
    return { op: 'upsert', topicKey: tKey, note: stage };
  }
  function _resolveOpenDiaryTarget(nextState, op) {
    if (op.pageId || op.dayKey) return op;
    const owner = NS.schema.resolveCharCode(op.owner);
    if (!owner || !NS.diary) return op;
    const realm = _resolveRealm(nextState, 'r1'), d = NS.diary.normalizeDiaryState(nextState._diary);
    for (let i = d.pages.length - 1; i >= 0; i--) {
      if (d.pages[i].realm === realm && d.pages[i].owner === owner && !d.pages[i].readByUser) return Object.assign({}, op, { owner: owner, pageId: d.pages[i].pageId });
    }
    for (let j = d.queue.length - 1; j >= 0; j--) {
      if (d.queue[j].realm === realm && d.queue[j].owner === owner && d.queue[j].status !== 'written') return Object.assign({}, op, { owner: owner, pageId: d.queue[j].pageId, dayKey: d.queue[j].dayKey });
    }
    return Object.assign({}, op, { owner: owner });
  }
  function normalizeBridgeOps(nextState, rawPatch) {
    if (!_isObj(rawPatch)) return rawPatch;
    let out = null;
    if (Array.isArray(rawPatch.economyOps)) {
      out = out || Object.assign({}, rawPatch);
      out.economyOps = rawPatch.economyOps.map(function (op) { return (_isObj(op) && op.action === 'special_fund_bridge') ? _resolveSpecialFundOp(nextState, op) : op; }).filter(Boolean);
    }
    if (Array.isArray(rawPatch.eventOps)) {
      out = out || Object.assign({}, rawPatch);
      out.eventOps = rawPatch.eventOps.map(function (op) { return (_isObj(op) && op.op === 'stage_bridge') ? _resolveEventStageOp(op) : op; }).filter(Boolean);
    }
    if (Array.isArray(rawPatch.diaryOps)) {
      out = out || Object.assign({}, rawPatch);
      out.diaryOps = rawPatch.diaryOps.map(function (op) { return (_isObj(op) && (op.action === 'open_page' || op.op === 'open_page')) ? _resolveOpenDiaryTarget(nextState, op) : op; });
    }
    return out || rawPatch;
  }
  function _copyStoryResult(nextState, updated) {
    const keys = Object.keys(updated);
    for (let i = 0; i < keys.length; i++) if (keys[i] !== '_meta') nextState[keys[i]] = updated[keys[i]];
  }
  function _applyStoryOps(nextState, storyOps, floorCtx, errors) {
    if (!NS.story || !Array.isArray(storyOps) || !storyOps.length) return false;
    let changed = false, cur = nextState;
    for (let i = 0; i < storyOps.length; i++) {
      const op = storyOps[i];
      if (!_isObj(op) || typeof op.action !== 'string') continue;
      const res = NS.story.runStoryAction(cur, op.action, op, floorCtx);
      if (!res.ok) errors.push.apply(errors, res.errors);
      else if (res.applied) { cur = res.state; changed = true; }
    }
    if (changed) _copyStoryResult(nextState, cur);
    return changed;
  }
  function _markPendingDiaryHighPriority(nextState, diaryOps) {
    if (!Array.isArray(diaryOps) || !nextState._diary || !Array.isArray(nextState._diary.queue)) return false;
    let marked = false;
    const realm = _resolveRealm(nextState, 'r1');
    for (let i = 0; i < diaryOps.length; i++) {
      const op = diaryOps[i];
      if (!_isObj(op) || (op.action !== 'open_page' && op.op !== 'open_page')) continue;
      const owner = NS.schema.resolveCharCode(op.owner);
      const q = nextState._diary.queue.find(function (it) {
        if (it.realm !== realm || it.status === 'written') return false;
        return op.pageId ? it.pageId === op.pageId : Boolean(owner && it.owner === owner && (!op.dayKey || it.dayKey === op.dayKey));
      });
      if (q && q.priority !== 'immediate') { q.priority = 'immediate'; marked = true; }
    }
    return marked;
  }
  function applyPatchFlowOps(nextState, rawPatch, isReconcile, floorCtx, errors) {
    if (isReconcile || !_isObj(rawPatch)) return false;
    const a = _applyProfileOps(nextState, rawPatch.profileOps);
    const b = _markPendingDiaryHighPriority(nextState, rawPatch.diaryOps);
    const c = _applyStoryOps(nextState, rawPatch.storyOps, floorCtx, errors);
    return a || b || c;
  }
  function _cleanVisibleText(rawText) {
    return String(rawText || '').replace(NON_PROSE_RE, '\n').replace(CUTAWAY_RE, ' ').replace(COMMENT_RE, ' ').trim();
  }
  function _extractPresentChars(basePatch, visibleText) {
    const out = [], pushCode = function (raw) { const c = NS.schema.resolveCharCode(raw); if (c && out.indexOf(c) < 0) out.push(c); };
    const mapKeys = ['bondDelta', 'bonds', 'outfits', 'vitals'];
    for (let i = 0; i < mapKeys.length; i++) {
      const m = basePatch && basePatch[mapKeys[i]];
      if (_isObj(m)) Object.keys(m).forEach(pushCode);
    }
    if (basePatch && Array.isArray(basePatch.bondEvents)) basePatch.bondEvents.forEach(function (ev) { if (ev) pushCode(ev.who); });
    SPEAKER_LINE_RE.lastIndex = 0;
    let hit;
    while ((hit = SPEAKER_LINE_RE.exec(visibleText)) !== null) pushCode(hit[1]);
    return out;
  }
  function _hasSubstantiveProgress(basePatch, visibleText, speakers) {
    if (_isObj(basePatch)) {
      const keys = ['memoryOps', 'bondDelta', 'bonds', 'bondEvents', 'crystal', 'outfits', 'vitals', 'locationText', 'activity', 'todos', 'items', 'storyOps', 'profileOps'];
      for (let i = 0; i < keys.length; i++) if (basePatch[keys[i]] !== undefined) return true;
    }
    return visibleText.length >= 45 && speakers.length > 0;
  }
  function _stripDialoguePrefix(line) {
    const body = line.replace(SPEAKER_PREFIX_RE, '').trim();
    return body.replace(/^([“"「『'])([^”"」』']+)([”"」』'])$/, '$2').trim();
  }
  function _pickVisibleSummaryLine(visibleText) {
    const lines = visibleText.split(/\r?\n/).map(function (s) { return s.trim().replace(/^(?:>\s*|[-*]\s+)/, ''); }).filter(Boolean);
    for (let i = 0; i < lines.length; i++) if (!SPEAKER_PREFIX_RE.test(lines[i]) && lines[i].length >= 10) return _cleanStr(lines[i], 96);
    let firstAny = '';
    for (let j = 0; j < lines.length; j++) {
      const stripped = _stripDialoguePrefix(lines[j]);
      if (!firstAny && stripped) firstAny = stripped;
      if (stripped.length >= 6) return _cleanStr(stripped, 96);
    }
    return _cleanStr(firstAny, 96);
  }
  function _buildAutoMaterialSummary(basePatch, visibleText) {
    if (_isObj(basePatch)) {
      if (typeof basePatch.activity === 'string' && basePatch.activity.trim()) return _cleanStr(basePatch.activity, 96);
      if (Array.isArray(basePatch.memoryOps) && basePatch.memoryOps.length) {
        const it = basePatch.memoryOps[0].item, txt = typeof it === 'string' ? it : (_isObj(it) ? it.text : '');
        if (txt) return _cleanStr(txt, 96);
      }
      if (basePatch.crystal && basePatch.crystal.status) return '霜叶谷延时留影状态推进为 ' + basePatch.crystal.status;
      if (typeof basePatch.locationText === 'string' && basePatch.locationText.trim()) return '一同行至' + _cleanStr(basePatch.locationText, 64);
    }
    return _pickVisibleSummaryLine(visibleText);
  }
  function _detectDiaryReadingOp(parentState, realm, visibleText, fallbackOwner) {
    const sents = visibleText.split(/[。！？!?\r\n]+/);
    for (let i = 0; i < sents.length; i++) {
      const s = sents[i].trim();
      if (!s || DIARY_NEG_RE.test(s) || !DIARY_CONTACT_RE.test(s)) continue;
      const who = /(妮丝|伊丝娜|奥罗拉|古兰)/.exec(s);
      const owner = (who && NS.schema.resolveCharCode(who[1])) || fallbackOwner || 'c1';
      return _resolveOpenDiaryTarget(parentState, { action: 'open_page', owner: owner, realm: realm, readVia: 'shown' });
    }
    return null;
  }
  function _buildAutoMatOpsForOwners(existingMats, realm, owners, summary, dayKey, floorCtx) {
    const ops = [];
    if (!summary) return ops;
    const targetOwners = owners.length ? owners : ['c1'], sw = floorCtx.swipeId || 0;
    for (let i = 0; i < targetOwners.length; i++) {
      const owner = targetOwners[i], matId = 'auto_' + realm + '_' + owner + '_m' + floorCtx.messageId + '_s' + sw;
      if (existingMats.some(function (m) { return m.id === matId; })) continue;
      ops.push({ action: 'record_material', id: matId, realm: realm, owner: owner, dayKey: dayKey, dayOrder: floorCtx.messageId, text: summary });
    }
    return ops;
  }
  function collectAutoDiaryOps(parentState, basePatch, floorCtx) {
    if (!floorCtx || !Number.isInteger(floorCtx.messageId) || floorCtx.messageId < 1) return [];
    if (floorCtx.audience === 'reader_only' && !floorCtx.relayedToUser) return [];
    const visibleText = _cleanVisibleText(floorCtx.text);
    if (!visibleText) return [];
    const realm = _resolveRealm(parentState, 'r1');
    const existing = NS.diary ? NS.diary.normalizeDiaryState(parentState && parentState._diary) : { materials: [] };
    const owners = _extractPresentChars(basePatch, visibleText);
    const dayKey = _cleanStr((basePatch && basePatch.dateText) || (parentState && parentState.dateText), 32) || ('第' + Math.max(1, Math.ceil(floorCtx.messageId / 2)) + '段');
    const ops = _hasSubstantiveProgress(basePatch, visibleText, owners)
      ? _buildAutoMatOpsForOwners(existing.materials, realm, owners, _buildAutoMaterialSummary(basePatch, visibleText), dayKey, floorCtx)
      : [];
    const readOp = _detectDiaryReadingOp(parentState, realm, visibleText, owners[0]);
    if (readOp) ops.push(readOp);
    return ops;
  }
  function _extractBaseTextPatch(parentState, floorCtx, shouldLogDiag, logErrorsFn) {
    const varRes = NS.parse ? NS.parse.parseVariableBlock(floorCtx.text, parentState) : { patch: null, diagnostics: [] };
    if (shouldLogDiag && typeof logErrorsFn === 'function') logErrorsFn(floorCtx, varRes.diagnostics);
    const bondPatch = (NS.parse && NS.parse.extractBondEventPatch) ? NS.parse.extractBondEventPatch(floorCtx) : null;
    const cryPatch = NS.crystal ? NS.crystal.buildAutoCrystalPatch(parentState, floorCtx) : null;
    if (!varRes.patch && !bondPatch && !cryPatch) return null;
    return Object.assign({}, varRes.patch || {}, bondPatch || {}, cryPatch || {});
  }
  function composeAutoFloorPatch(parentState, floorCtx, shouldLogDiag, logErrorsFn) {
    if (!floorCtx || floorCtx.messageId < 1) return null;
    const base = _extractBaseTextPatch(parentState, floorCtx, shouldLogDiag, logErrorsFn);
    const autoDiary = collectAutoDiaryOps(parentState, base, floorCtx);
    if (!base && !autoDiary.length) return null;
    const merged = base ? Object.assign({}, base) : {};
    if (autoDiary.length) merged.diaryOps = (Array.isArray(merged.diaryOps) ? merged.diaryOps : []).concat(autoDiary);
    return merged;
  }
  function _countPendingEchoes(stateSnap, otherRealm, lastSyncedSeq) {
    if (!NS.memory || !stateSnap) return 0;
    const mem = NS.memory.normalizeMemState(stateSnap._mem);
    let count = 0;
    for (let i = 0; i < mem.records.length; i++) {
      const r = mem.records[i];
      if (r.status !== 'cancelled' && r.realm === otherRealm && r.seq > lastSyncedSeq && r.audience.indexOf('user') >= 0) count++;
    }
    return count;
  }
  function _hasEmergencyEcho(stateSnap, story, otherRealm) {
    if (stateSnap.watchState && stateSnap.watchState !== '走针平稳') return true;
    return story.observations.some(function (o) { return o.side === otherRealm && o.warning; });
  }
  function _deriveNightKey(stateSnap) {
    const dt = _cleanStr(stateSnap && stateSnap.dateText, 32).replace(/\s*\d{1,2}[：:]\d{2}\s*/g, ' ').trim();
    if (dt) return dt;
    const mid = (stateSnap && stateSnap._meta && Number.isInteger(stateSnap._meta.messageId)) ? stateSnap._meta.messageId : 0;
    return 'n_' + Math.max(1, mid);
  }
  function _isClockDaytime(timeText) {
    const m = /(?:^|[^\d])([01]?\d|2[0-3])[：:]([0-5]\d)(?!\d)/.exec(String(timeText || ''));
    if (!m) return null;
    const hr = Number(m[1]);
    return hr >= 6 && hr < 19;
  }
  function _resolveClockDaytime(st, p) {
    const a = p ? _isClockDaytime(p.timeText || p.clockText) : null;
    if (a !== null) return a;
    const b = st ? _isClockDaytime(st.timeText) : null;
    return b !== null ? b : (st ? _isClockDaytime(st.dateText) : null);
  }
  function _pickShiftBlockReason(stateSnap, cooldownActive, ui) {
    const ctxText = (stateSnap.weather || '') + ' ' + (stateSnap.activity || '');
    if (DANGER_CUE_RE.test(ctxText)) return ui.blockDanger || '';
    const byClock = _resolveClockDaytime(stateSnap, null);
    if (byClock !== null ? byClock : DAYTIME_CUE_RE.test(ctxText)) return ui.blockDaytime || '';
    return cooldownActive ? (ui.blockCooldown || '') : '';
  }
  function _isShiftCooldownActive(story, stateSnap) {
    if (!story.lastShiftNightKey) return false;
    if (story.pendingArrivalMode === 'next_morning' || story.pendingArrivalMode === 'keep_night') return true;
    return story.lastShiftNightKey === _deriveNightKey(stateSnap);
  }
  function _resolveShiftBlockState(act, story, route, stateSnap, ui) {
    if (route.unlinked || story.fadeStage >= 4) return { unlocked: false, canShiftNow: false, cooldownActive: false, blockReason: ui.blockUnlinked || '' };
    if (act < 5 || !story.watchShiftUnlocked) return { unlocked: false, canShiftNow: false, cooldownActive: false, blockReason: ui.blockLocked || '' };
    const cooldownActive = _isShiftCooldownActive(story, stateSnap);
    const reason = _pickShiftBlockReason(stateSnap, cooldownActive, ui);
    return { unlocked: true, canShiftNow: !reason, cooldownActive: cooldownActive, blockReason: reason };
  }
  function _formatPausedOtherText(story, otherRealm, ui) {
    const snap = story.sides && story.sides[otherRealm], p = snap && snap.pausedAt;
    if (p && (p.locationText || p.dateText || p.activity)) return [p.dateText, p.locationText, p.activity].filter(Boolean).join(' · ');
    return ui.epilogueDefaultPause || '';
  }
  function _buildEchoSection(st, story, route, otherRealm, ui) {
    const avail = Boolean(story.linked && !route.unlinked);
    return {
      available: avail, pendingCount: _countPendingEchoes(st, otherRealm, story.lastSyncedSeq),
      emergency: Boolean(avail && _hasEmergencyEcho(st, story, otherRealm)),
      label: ui.echoLabel || '', emptyLabel: ui.echoEmptyLabel || '', emergencyLabel: ui.echoEmergencyLabel || ''
    };
  }
  function _buildShiftSection(act, story, route, st, ui) {
    const info = _resolveShiftBlockState(act, story, route, st, ui);
    return {
      unlocked: info.unlocked, canShiftNow: info.canShiftNow, blockReason: info.blockReason,
      cooldownActive: info.cooldownActive, lastShiftNightKey: story.lastShiftNightKey || '',
      label: ui.shiftLabel || '', arrivalLabels: _isObj(ui.arrivalLabels) ? _clone(ui.arrivalLabels) : { next_morning: '', keep_night: '' }
    };
  }
  function _buildEpilogueSection(story, route, realm, otherRealm, ui) {
    return {
      ready: Boolean(route.unlinked && story.fadeStage >= 4), otherRealm: otherRealm,
      pausedOtherText: _formatPausedOtherText(story, otherRealm, ui),
      title: ui.epilogueTitle || '', body: ui.epilogueBody || '',
      switchLabel: realm === 'r1' ? (ui.switchToR2Label || '') : (ui.switchToR1Label || ''),
      pauseNote: ui.epiloguePauseNote || ''
    };
  }
  function buildWatchStoryBridge(pack, stateSnap) {
    const st = _isObj(stateSnap) ? stateSnap : NS.schema.createInitialState({});
    const act = (Number.isInteger(st._act) && st._act >= 1) ? st._act : 1, realm = _resolveRealm(st, 'r1');
    const route = NS.schema.createInitialRouteMeta(st._route);
    const story = NS.story ? NS.story.normalizeStoryState(st._story) : { linked: false, watchShiftUnlocked: false, fadeStage: 0, lastShiftNightKey: '', lastSyncedSeq: 0, observations: [], sides: {} };
    if (!story.linked && !story.watchShiftUnlocked && !route.unlinked) return { unlocked: false, act: act, realm: realm };
    const ui = (_isObj(pack) && _isObj(pack.watchStoryUi)) ? pack.watchStoryUi : {}, otherRealm = realm === 'r1' ? 'r2' : 'r1';
    const epilogue = _buildEpilogueSection(story, route, realm, otherRealm, ui);
    return {
      unlocked: true, act: act, realm: realm, linked: Boolean(story.linked),
      watchShiftUnlocked: Boolean(story.watchShiftUnlocked), unlinked: Boolean(route.unlinked), fadeStage: story.fadeStage,
      echo: _buildEchoSection(st, story, route, otherRealm, ui),
      shift: _buildShiftSection(act, story, route, st, ui),
      epilogue: epilogue, watchStillNote: epilogue.ready ? (ui.watchStillNote || '') : ''
    };
  }
  function _isAct1ReadyForHint(stateSnap) {
    const mid = (stateSnap._meta && Number.isInteger(stateSnap._meta.messageId)) ? stateSnap._meta.messageId : 0;
    if (mid < 10) return false;
    const memLen = (stateSnap._mem && Array.isArray(stateSnap._mem.records)) ? stateSnap._mem.records.length : 0;
    const cryDone = Boolean(stateSnap.crystal && stateSnap.crystal.status && stateSnap.crystal.status !== 'pending');
    const bondCnt = _isObj(stateSnap.bondAt) ? Object.keys(stateSnap.bondAt).length : 0;
    return memLen >= 2 || cryDone || bondCnt >= 2;
  }
  function _resolveActHintKey(act, phase, stateSnap) {
    if (act === 1) return _isAct1ReadyForHint(stateSnap) ? 'act1Ready' : '';
    if (act === 2) return phase === 'a2_init' ? 'act2Init' : 'act2Daily';
    if (act === 3) return 'act3';
    if (act === 4) return phase === 'a4_wane' ? 'act4Wane' : 'act4Calm';
    if (act === 5) return (phase === 'a5_open' || !phase) ? 'act5Open' : 'act5Link';
    return 'act6';
  }
  function _pickActProgressionHint(pack, stateSnap) {
    const hints = (_isObj(pack) && _isObj(pack.actProgressionHints)) ? pack.actProgressionHints : null;
    if (!hints || !_isObj(stateSnap)) return '';
    const act = Number.isInteger(stateSnap._act) ? stateSnap._act : 1;
    const key = _resolveActHintKey(act, NS.schema.createInitialRouteMeta(stateSnap._route).phase, stateSnap);
    return key ? (hints[key] || '') : '';
  }
  function _buildProfileUpperLine(stateSnap, resolvedRealm) {
    const prof = projectProfileForRealm(stateSnap, resolvedRealm), parts = [], injKeys = Object.keys(prof.adventure.injuries);
    if (injKeys.length) parts.push('负伤：' + injKeys.map(function (c) { return (CHAR_LABELS[c] || c) + '(' + prof.adventure.injuries[c] + ')'; }).join('、'));
    if (prof.adventure.skills.length) parts.push('习得：' + prof.adventure.skills.join('、'));
    if (prof.adventure.certs.length) parts.push('凭证：' + prof.adventure.certs.join('、'));
    const intParts = [];
    for (let i = 0; i < NS.schema.CHAR_CODES.length; i++) {
      const c = NS.schema.CHAR_CODES[i];
      if (prof.intimacy[c].length) intParts.push((CHAR_LABELS[c] || c) + '(' + prof.intimacy[c].slice(-2).join('；') + ')');
    }
    if (intParts.length) parts.push('亲近笔记：' + intParts.join(' / '));
    return parts.length ? ('【当前档案摘记】' + parts.join(' ｜ ')) : '';
  }
  function _hasActiveGrantsOrOpps(stateSnap, resolvedRealm, eventPlan) {
    const econ = stateSnap && stateSnap._economy && stateSnap._economy[resolvedRealm];
    const hasGrant = Boolean(econ && ((econ.grants && Object.keys(econ.grants).length) || (econ.commissions && Object.keys(econ.commissions).length)));
    const hasOpp = Boolean((eventPlan && eventPlan.candidate) || (stateSnap && stateSnap._events && stateSnap._events.opportunities && stateSnap._events.opportunities.length));
    return { hasGrant: hasGrant, hasOpp: hasOpp };
  }
  function buildFlowLedgerExtras(pack, stateSnap, resolvedRealm, eventPlan, turnPrefs) {
    const prefs = _isObj(turnPrefs) ? turnPrefs : { whisperEnabled: true, sparksEnabled: true };
    const upperLines = [], lowerLines = [], profLine = _buildProfileUpperLine(stateSnap, resolvedRealm);
    if (profLine) upperLines.push(profLine);
    lowerLines.push(
      "_.insert('items', { name: '物品名', holder: '持有人', state: '状态', desc: '简短说明' }); // 新获随身物或状态更新时选填（支持纯字符串简写）",
      "_.remove('items', '物品名'); // 随身物耗尽、送出或不再持有时选填",
      "_.insert('diary', { owner: 'c1', text: '简记' }); _.set('diaryOpen', 'c1'); // 私人本子记录素材或对方翻开递看时选填",
      "_.insert('intimacy.c1', '笔记'); _.set('injuries.c1', '轻伤'); _.insert('skills', '技能'); _.insert('certs', '凭证'); // 仅据正文选填，严禁借记录自动改写同意或恋情"
    );
    const ctxFlags = _hasActiveGrantsOrOpps(stateSnap, resolvedRealm, eventPlan);
    if (ctxFlags.hasGrant) lowerLines.push("_.add('specialFund.编号', -50); _.insert('soldItems', { name: '旧物', amount: 20 }); // 动用专项款或售出旧物时选填");
    if (ctxFlags.hasOpp) lowerLines.push("_.set('opportunity.主题键', 'done'); // 群像事件或邀约阶段落定时选填");
    const actHint = _pickActProgressionHint(pack, stateSnap);
    if (actHint) lowerLines.push(actHint);
    if (prefs.whisperEnabled !== false) {
      lowerLines.push('【文末隐藏心声（前台默认隐藏不展示，仅供维持角色心理连贯与 Show Don\'t Tell 演出锚定）】写完正文（若外部预设使用 </content> 则紧接其后）、紧邻 <UpdateVariable> 之前，附单个 <okh_whisper>...</okh_whisper> 块：严格贴合每位在场角色各自的人设性格、说话口吻、自尊软肋与思考习惯来写她对眼前局面的真实想法（不写成千篇一律的文艺腔独白），写足 120～260 字（1～2 个自然段；若同场有两位主要角色可各写一小段，每段以「角色名：」起手），写出承上启下三层内容——①承上：接住本轮正文刚发生的具体动作、对白或小插曲，写出当场没说出口的真实感受、嘴硬反差或情绪余波；②当下：交代她此刻看着眼前人或手头事务时心里真正在意与掂量的事；③启下：自然带出她接下来暗暗期待、犹豫或打算试探的小念头，为下一轮互动铺垫情绪与动作桥接。前台默认不直接向玩家展示心声，正文必须靠神态、停顿、肢体节奏、话里带刺、嘴硬心软与眼神交锋把这些心思「演」出来（Show Don\'t Tell），不在正文直白说教，仅限眼前已知场景与人物真实心境，严禁透露未公开底牌或尚未发生的变故；即便外部预设正文采用黑箱写法不写心理，文末 <okh_whisper> 独立于正文之外仍完整输出。');
    }
    if (prefs.sparksEnabled !== false) {
      lowerLines.push('【可选起笔灵感（前台默认隐藏，仅填草稿框）】在整条回复最末尾（紧接 <UpdateVariable> 之后），附单个 <okh_sparks>...</okh_sparks> 块：给 2～3 行简短动作或台词开头（每行一句、不加编号、仅限眼前已知事实，不替代玩家作决定、不写未发生选项剧透）。');
    }
    return { upperLines: upperLines, lowerLines: lowerLines };
  }
  function _buildCommandMessage(cmd, res, ui) {
    if (!res.ok) { const e0 = res.errors && res.errors[0]; return (e0 && e0.detail) || '当前条件尚未满足'; }
    const meta = res.meta || {};
    if (cmd === 'listen_echo') return meta.syncedCount > 0 ? String(ui.echoReceivedTpl || '收到 {count} 条回响').replace('{count}', String(meta.syncedCount)) : (ui.echoNoneResult || '暂无新回响');
    if (cmd === 'shift_watch') return (meta.finalLinkCompleted ? ui.shiftFinalSuccess : ui.shiftSuccessTpl) || '';
    return ui.epilogueSwitchedTpl || '';
  }
  function _resolveDefaultNightKey(st) {
    const stStory = _isObj(st && st._story) ? st._story : null;
    if (stStory && stStory.lastShiftNightKey && (stStory.pendingArrivalMode === 'next_morning' || stStory.pendingArrivalMode === 'keep_night')) {
      return stStory.lastShiftNightKey;
    }
    return _deriveNightKey(st);
  }
  function _isKeepNightRequested(p) {
    const mode = p.arrivalMode || p.arrivalPref || '';
    return mode === 'keep_night' || mode === 'same_night' || Boolean(p.targetBusyNight);
  }
  function _buildWatchCommandSpec(action, st, p) {
    if (action === 'switch_epilogue_side') return { targetSide: p.targetRealm || p.targetSide };
    if (action !== 'shift_watch') return p;
    const ctxText = (st.weather || '') + ' ' + (st.activity || '');
    const byClock = _resolveClockDaytime(st, p);
    const isDaytime = byClock !== null ? byClock : DAYTIME_CUE_RE.test(ctxText);
    return {
      deliberate: p.deliberate !== false,
      isNight: typeof p.isNight === 'boolean' ? p.isNight : !isDaytime,
      inDanger: typeof p.inDanger === 'boolean' ? p.inDanger : DANGER_CUE_RE.test(ctxText),
      nightKey: _cleanStr(p.nightKey, 32) || _resolveDefaultNightKey(st),
      targetBusyNight: _isKeepNightRequested(p),
      bridgeNote: _cleanStr(p.bridgeNote, 160),
      targetSeed: _isObj(p.targetSeed) ? p.targetSeed : undefined
    };
  }
  function createFlowFacade(hooks) {
    const turnPrefs = { whisperEnabled: true, sparksEnabled: true };
    function getTurnPrefs() { return { whisperEnabled: turnPrefs.whisperEnabled, sparksEnabled: turnPrefs.sparksEnabled }; }
    function setTurnPrefs(patch) {
      if (_isObj(patch)) {
        if (typeof patch.whisperEnabled === 'boolean') turnPrefs.whisperEnabled = patch.whisperEnabled;
        if (typeof patch.sparksEnabled === 'boolean') turnPrefs.sparksEnabled = patch.sparksEnabled;
      }
      return getTurnPrefs();
    }
    function getWatchStoryBridge(maxMessageId) { return buildWatchStoryBridge(hooks.getPack(), hooks.resolveStateUpTo(maxMessageId)); }
    function runWatchStoryCommand(commandName, payload, opts) {
      const p = _isObj(payload) ? payload : {}, o = _isObj(opts) ? opts : {};
      const pack = hooks.getPack(), ui = (_isObj(pack) && _isObj(pack.watchStoryUi)) ? pack.watchStoryUi : {};
      const targetId = Number.isInteger(o.messageId) ? o.messageId : hooks.getLatestAssistantId();
      if (targetId < 0) return { ok: false, status: 'no_valid_floor', message: '尚无有效对话楼层', meta: {} };
      const action = CMD_TO_STORY[commandName];
      if (!action) return { ok: false, status: 'unknown_command', message: '未支持的怀表指令', meta: {} };
      const res = hooks.runStoryAction(targetId, action, _buildWatchCommandSpec(action, hooks.resolveStateUpTo(targetId), p), o);
      return { ok: Boolean(res.ok), status: res.status || (res.ok ? 'applied' : 'rejected'), message: _buildCommandMessage(action, res, ui), meta: res.meta || {}, bridge: getWatchStoryBridge(targetId) };
    }
    return { getTurnPrefs: getTurnPrefs, setTurnPrefs: setTurnPrefs, getWatchStoryBridge: getWatchStoryBridge, runWatchStoryCommand: runWatchStoryCommand };
  }

  NS.flow = Object.freeze({
    createInitialProfileState: createInitialProfileState, normalizeProfileState: normalizeProfileState,
    projectProfileForRealm: projectProfileForRealm, isProfileNonDefault: isProfileNonDefault,
    normalizeBridgeOps: normalizeBridgeOps, applyPatchFlowOps: applyPatchFlowOps,
    collectAutoDiaryOps: collectAutoDiaryOps, composeAutoFloorPatch: composeAutoFloorPatch,
    buildWatchStoryBridge: buildWatchStoryBridge, buildFlowLedgerExtras: buildFlowLedgerExtras,
    createFlowFacade: createFlowFacade
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
