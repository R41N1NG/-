/**
 * @module      sm_events
 * @updated     2026-12-25 19:05
 * @status      active
 * @reason      对接 sm_event_catalog 60 则全六卷声明式门禁目录（支持事件号归一与分卷筛选），保持稀疏 _events 机会去重、旁场转镜、C 类跳时与关系边界
 * @deps        sm_schema, sm_memory, sm_event_catalog, sm_scene_follow
 * @provides    { MAX_OPPORTUNITIES, MAX_BOND_GUARD, createInitialEventsState, normalizeEventsState, classifyPlayerDirective, checkSuitorBoundaryText, evaluateBondDedupe, applyPatchEvents, selectTurnEventPlan, buildEventLedgerLines, listEventCatalogMeta, createEventsFacade }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  // 32 = 稀疏活跃机会上限（不预建空表，仅保留本局确实发生过讨论、邀约、转述或公开记录的条目）
  const MAX_OPPORTUNITIES = 32;
  // 32 = 近期已结算好感事件指纹上限，防止同一场饭局或同一件旧事跨楼重复加减分
  const MAX_BOND_GUARD = 32;

  const REQUEST_STATES = Object.freeze(['open', 'accepted', 'declined', 'reschedule_declined', 'withdrawn']);
  const PROGRESS_STATES = Object.freeze(['candidate', 'active', 'bought', 'worn_to_date', 'done', 'expired']);
  const OPP_KINDS = Object.freeze(['plan', 'invite', 'relay', 'reveal', 'preset']);

  // 识别玩家主动切入旁场视角（同时排除“打电话问问/发消息问问”这类主角亲自行动句）
  const PLAYER_CUTAWAY_RE = /(?:与此同时|同一时间|镜头切到|切去看看|看看[^，。！？\n]{0,8}那边|转到[^，。！？\n]{0,8}那边|(?:妮丝|伊丝娜|奥罗拉|古兰)那边(?:现在|此刻|在干嘛|怎么样了)?)/;
  const DIRECT_CONTACT_RE = /(?:我|哥哥|本人)(?:给|向|朝)?[^，。！？\n]{0,8}(?:打电话|拨电话|发消息|传讯|写信|过去找|去见|敲门|走进)/;
  const RETURN_MAIN_POV_RE = /(?:^|[，,。\s])(?:我|哥哥)(?:买好|提着|端着|回到|推开|走进|坐回|抬头|开口|说道|笑着|转回|切回|回到自己|回到我这边)|(?:视角|镜头)(?:切回|转回|回到)(?:我|哥哥|主视角)/;

  // 识别玩家主动跳时（D41 选 C）与附带共同经历概写
  const TIME_SKIP_RE = /(?:转眼到了|一转眼到了|直接(?:跳到|跳过到|快进到|来到|到)|略过[^，。！？\n]{0,12}(?:直接到|到)|跳过(?:这(?:段|天|几日|一周|场)|这段直接到)|(?:三天|两天|一周|几天|次日|第二天)(?:后|之后|很快过去)|这一周(?:每天|天天))/;
  const SKIP_REPEAT_RE = /(?:也略过|照样跳过|继续跳过|别停|直接跳过去|直接到)/;
  const SHARED_SKIP_RE = /(?:我们|一起|陪她|陪着她|每天都去|看完(?:了)?电影|逛完(?:了)?)/;

  // D38 追求者幕后边界：禁止在幕后替四位主要女性答应他人追求或补出第三方恋情（婉拒与正常共事合法）
  const SUITOR_ACCEPT_RE = /(?:答应|接受|同意)(?:了)?(?:他|林恩|莱昂|追求者|对方|别人|旁人)[^，。！？\n]{0,10}(?:追求|告白|表白|交往|在一起)|(?:和|与|同)(?:林恩|莱昂|追求者|别人)(?:开始|已经|悄悄|私下)?(?:交往|相恋|谈恋爱|成为恋人|在一起了)/;
  const SUITOR_REFUSE_RE = /(?:婉拒|拒绝|回绝|没有答应|没答应|没接受|不接受|只当同学|普通往来|继续合作)/;
  const SUITOR_TOPIC_RE = /追求|告白|表白|情书|林恩|莱昂|约会|相亲|吵架|冷战|别扭|和好|私下|背地里|与此同时/;

  function _isPlainObj(val) { return Boolean(val) && typeof val === 'object' && !Array.isArray(val); }
  function _clone(val) { return JSON.parse(JSON.stringify(val)); }
  function _fnvHex(text) {
    const str = String(text || '');
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16);
  }
  function createInitialEventsState() { return { opportunities: [], bondGuard: [] }; }

  function _cleanActors(rawActors) {
    const out = [];
    if (!Array.isArray(rawActors)) return out;
    for (let i = 0; i < rawActors.length; i++) {
      const code = NS.schema.resolveCharCode(rawActors[i]);
      if (code && out.indexOf(code) < 0) out.push(code);
    }
    return out;
  }
  function _cleanStrList(rawList, maxLen, itemCap) {
    const out = [];
    if (!Array.isArray(rawList)) return out;
    for (let i = 0; i < rawList.length && out.length < maxLen; i++) {
      if (typeof rawList[i] !== 'string') continue;
      const s = rawList[i].trim().slice(0, itemCap);
      if (s && out.indexOf(s) < 0) out.push(s);
    }
    return out;
  }
  function _normalizeOrigin(rawOrigin, fallbackCtx) {
    const src = _isPlainObj(rawOrigin) ? rawOrigin : {}, fb = _isPlainObj(fallbackCtx) ? fallbackCtx : {};
    return {
      chatScope: typeof src.chatScope === 'string' && src.chatScope ? src.chatScope : String(fb.chatScope || ''),
      messageId: Number.isInteger(src.messageId) ? src.messageId : (Number.isInteger(fb.messageId) ? fb.messageId : 0),
      swipeId: Number.isInteger(src.swipeId) ? src.swipeId : (Number.isInteger(fb.swipeId) ? fb.swipeId : 0),
      digest: typeof src.digest === 'string' && src.digest ? src.digest : String(fb.digest || '')
    };
  }
  function _normalizeFlags(rawFlags) {
    const out = {};
    if (!_isPlainObj(rawFlags)) return out;
    const keys = Object.keys(rawFlags);
    for (let i = 0; i < keys.length && i < 12; i++) {
      const k = keys[i].trim().slice(0, 32), v = rawFlags[keys[i]];
      if (!k) continue;
      if (typeof v === 'boolean' || typeof v === 'number') out[k] = v;
      else if (typeof v === 'string') out[k] = v.trim().slice(0, 64);
    }
    return out;
  }
  function _normalizeOpportunity(raw, fallbackCtx, defaultRealm) {
    if (!_isPlainObj(raw)) return null;
    const topicKey = typeof raw.topicKey === 'string' ? raw.topicKey.trim().slice(0, 32) : '';
    const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 120) : '';
    const idSeed = (typeof raw.id === 'string' && raw.id.trim()) ? raw.id.trim().slice(0, 48) : ('opp_' + (topicKey || _fnvHex(note || JSON.stringify(raw))));
    return {
      id: idSeed,
      realm: NS.schema.REALM_CODES.indexOf(raw.realm) >= 0 ? raw.realm : (defaultRealm || 'r1'),
      kind: OPP_KINDS.indexOf(raw.kind) >= 0 ? raw.kind : 'plan',
      topicKey: topicKey,
      inviteRef: typeof raw.inviteRef === 'string' ? raw.inviteRef.trim().slice(0, 36) : '',
      actors: _cleanActors(raw.actors),
      presetIds: _cleanStrList(raw.presetIds, 6, 24),
      request: REQUEST_STATES.indexOf(raw.request) >= 0 ? raw.request : 'open',
      progress: PROGRESS_STATES.indexOf(raw.progress) >= 0 ? raw.progress : 'active',
      knowsTarget: Boolean(raw.knowsTarget),
      criticalPending: Boolean(raw.criticalPending),
      ambiguousInvite: Boolean(raw.ambiguousInvite),
      flags: _normalizeFlags(raw.flags),
      note: note,
      origin: _normalizeOrigin(raw.origin, fallbackCtx)
    };
  }
  function _normalizeBondGuardEntry(raw) {
    if (!_isPlainObj(raw) || typeof raw.key !== 'string' || !raw.key.trim()) return null;
    const code = NS.schema.resolveCharCode(raw.charCode || raw.who);
    return code ? { key: raw.key.trim().slice(0, 48), charCode: code, at: Number.isInteger(raw.at) ? raw.at : 0 } : null;
  }
  function normalizeEventsState(rawEvents) {
    if (!_isPlainObj(rawEvents)) return createInitialEventsState();
    const opps = [], guard = [];
    if (Array.isArray(rawEvents.opportunities)) {
      for (let i = 0; i < rawEvents.opportunities.length; i++) {
        const item = _normalizeOpportunity(rawEvents.opportunities[i], null, 'r1');
        if (item) opps.push(item);
      }
    }
    if (Array.isArray(rawEvents.bondGuard)) {
      for (let j = 0; j < rawEvents.bondGuard.length; j++) {
        const g = _normalizeBondGuardEntry(rawEvents.bondGuard[j]);
        if (g) guard.push(g);
      }
    }
    return { opportunities: opps.slice(-MAX_OPPORTUNITIES), bondGuard: guard.slice(-MAX_BOND_GUARD) };
  }

  function _resolveCutawayTransition(text, inPlayerCutaway, prevTarget) {
    const wantsCutaway = PLAYER_CUTAWAY_RE.test(text) && !DIRECT_CONTACT_RE.test(text);
    if (wantsCutaway) {
      const m = /(妮丝|伊丝娜|奥罗拉|古兰)/.exec(text);
      const nextTarget = m ? (NS.schema.resolveCharCode(m[1]) || prevTarget) : prevTarget;
      return { action: 'enter', active: true, target: nextTarget, entered: true };
    }
    if (inPlayerCutaway && RETURN_MAIN_POV_RE.test(text)) {
      return { action: 'return', active: false, target: '', entered: false };
    }
    return { action: inPlayerCutaway ? 'continue' : 'none', active: inPlayerCutaway, target: prevTarget, entered: false };
  }

  /**
   * 解析玩家自然语言指令中的视角切换（D39/D40）与主动跳时意图（D41），纯函数零副作用
   * @param {string} userText
   * @param {Object} [prevMode]
   * @returns {Object}
   */
  function classifyPlayerDirective(userText, prevMode) {
    const text = typeof userText === 'string' ? userText.trim() : '';
    const prev = _isPlainObj(prevMode) ? prevMode : {};
    const inCut = Boolean(prev.inPlayerCutaway);
    const prevTarget = prev.cutawayTarget || '';
    if (!text) {
      return {
        cutawayAction: 'none', inPlayerCutaway: inCut, cutawayTarget: prevTarget,
        timeSkip: false, repeatSkip: false, sharedSkip: false, suitorOrAftermathTopic: false
      };
    }
    const cut = _resolveCutawayTransition(text, inCut, prevTarget);
    const isSkip = TIME_SKIP_RE.test(text);
    return {
      cutawayAction: cut.action,
      inPlayerCutaway: cut.active,
      cutawayTarget: cut.target,
      timeSkip: isSkip,
      repeatSkip: isSkip && SKIP_REPEAT_RE.test(text),
      sharedSkip: isSkip && SHARED_SKIP_RE.test(text),
      suitorOrAftermathTopic: SUITOR_TOPIC_RE.test(text) || cut.entered
    };
  }

  /**
   * D38 追求者幕后边界检查：拦截任何替角色答应外部追求者或补出第三方恋情的陈述
   */
  function checkSuitorBoundaryText(text) {
    const s = typeof text === 'string' ? text.trim() : '';
    if (!s || SUITOR_REFUSE_RE.test(s)) return true;
    return !SUITOR_ACCEPT_RE.test(s);
  }

  /**
   * D12/D29 同事件防刷分核验：同一 bondEventKey 对同一角色只允许结算一次好感变更
   */
  function evaluateBondDedupe(eventsState, bondEventKey, charCode) {
    const key = typeof bondEventKey === 'string' ? bondEventKey.trim().slice(0, 48) : '';
    if (!key || !charCode) return { duplicate: false, key: '' };
    const list = (eventsState && Array.isArray(eventsState.bondGuard)) ? eventsState.bondGuard : [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].key === key && list[i].charCode === charCode) {
        return { duplicate: true, key: key };
      }
    }
    return { duplicate: false, key: key };
  }

  function _recordBondGuard(eventsState, key, charCode, messageId) {
    if (!key || !charCode) return;
    eventsState.bondGuard.push({ key: key, charCode: charCode, at: messageId });
    if (eventsState.bondGuard.length > MAX_BOND_GUARD) {
      eventsState.bondGuard = eventsState.bondGuard.slice(-MAX_BOND_GUARD);
    }
  }

  function _findOpportunityIndex(list, id, topicKey, inviteRef, realm) {
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (id && it.id === id) return i;
      if (topicKey && inviteRef && it.realm === realm && it.topicKey === topicKey && it.inviteRef === inviteRef) {
        return i;
      }
    }
    return -1;
  }

  function _mergeOpportunityFields(existing, incoming, floorCtx) {
    const merged = _clone(existing);
    if (incoming.topicKey) merged.topicKey = incoming.topicKey;
    if (incoming.inviteRef) merged.inviteRef = incoming.inviteRef;
    if (incoming.actors.length) merged.actors = incoming.actors;
    for (let i = 0; i < incoming.presetIds.length; i++) {
      if (merged.presetIds.indexOf(incoming.presetIds[i]) < 0) merged.presetIds.push(incoming.presetIds[i]);
    }
    if (incoming.request) merged.request = incoming.request;
    if (incoming.progress) merged.progress = incoming.progress;
    if (incoming.knowsTarget) merged.knowsTarget = true;
    merged.criticalPending = incoming.criticalPending;
    merged.ambiguousInvite = incoming.ambiguousInvite;
    merged.flags = Object.assign({}, merged.flags, incoming.flags);
    if (incoming.note) merged.note = incoming.note;
    merged.origin = _normalizeOrigin(null, floorCtx);
    return merged;
  }

  function _applyRescheduleDeclined(evState, op, floorCtx) {
    const idx = _findOpportunityIndex(evState.opportunities, op.id, op.topicKey, op.inviteRef, '');
    if (idx < 0) return false;
    const item = evState.opportunities[idx];
    // D32：拒绝改到新时段时保留原定安排（不改成 declined/cancelled，仅记录改期未成）
    item.request = 'reschedule_declined';
    if (typeof op.proposedSlot === 'string' && op.proposedSlot.trim()) item.flags.declinedSlot = op.proposedSlot.trim().slice(0, 32);
    if (typeof op.reason === 'string' && op.reason.trim()) item.flags.declineReason = op.reason.trim().slice(0, 48);
    item.origin = _normalizeOrigin(null, floorCtx);
    return true;
  }
  function _applyCancelOriginal(nextState, evState, op, floorCtx) {
    const idx = _findOpportunityIndex(evState.opportunities, op.id, op.topicKey, op.inviteRef, '');
    if (idx < 0) return false;
    const item = evState.opportunities[idx];
    item.request = 'declined'; item.progress = 'expired'; item.origin = _normalizeOrigin(null, floorCtx);
    if (typeof op.todoMatch === 'string' && op.todoMatch.trim() && Array.isArray(nextState.todos)) {
      const needle = op.todoMatch.trim();
      nextState.todos = nextState.todos.filter(function (t) { return t.indexOf(needle) < 0; });
    }
    return true;
  }
  function _resolveEffectiveRealm(nextState) {
    const r = nextState && nextState._route;
    return (r && r.closing && r.fromRealm) ? r.fromRealm : ((nextState && nextState._realm) || 'r1');
  }
  function _upsertOpportunityRecord(evState, cand, floorCtx) {
    const idx = _findOpportunityIndex(evState.opportunities, cand.id, cand.topicKey, cand.inviteRef, cand.realm);
    if (idx >= 0) { evState.opportunities[idx] = _mergeOpportunityFields(evState.opportunities[idx], cand, floorCtx); return true; }
    evState.opportunities.push(cand);
    if (evState.opportunities.length > MAX_OPPORTUNITIES) evState.opportunities = evState.opportunities.slice(-MAX_OPPORTUNITIES);
    return true;
  }
  function _applySingleEventOp(nextState, evState, op, floorCtx, errors) {
    if (!_isPlainObj(op)) return false;
    if (!checkSuitorBoundaryText((op.item && op.item.note) || op.note || '')) {
      errors.push({ code: 'ERR_D38_SUITOR_BOUNDARY', path: 'eventOps', detail: 'D38 边界：禁止替角色答应他人追求或补出第三方恋情' });
      return false;
    }
    if (op.op === 'reschedule_declined') return _applyRescheduleDeclined(evState, op, floorCtx);
    if (op.op === 'cancel_original') return _applyCancelOriginal(nextState, evState, op, floorCtx);
    const cand = _normalizeOpportunity(op.item || op, floorCtx, _resolveEffectiveRealm(nextState));
    return cand ? _upsertOpportunityRecord(evState, cand, floorCtx) : false;
  }
  function _checkD38OnPatchMemories(rawPatch, errors) {
    if (!Array.isArray(rawPatch.memoryOps)) return true;
    for (let i = 0; i < rawPatch.memoryOps.length; i++) {
      const op = rawPatch.memoryOps[i];
      const txt = typeof op === 'string' ? op : (op && (typeof op.item === 'string' ? op.item : (op.item && op.item.text)));
      if (!checkSuitorBoundaryText(txt)) {
        errors.push({ code: 'ERR_D38_SUITOR_BOUNDARY', path: 'memoryOps[' + i + ']', detail: 'D38 边界：禁止记录替角色答应他人追求的第三方恋情' });
        return false;
      }
    }
    return true;
  }
  function applyPatchEvents(nextState, rawPatch, isReconcile, floorCtx, errors) {
    nextState._events = normalizeEventsState(nextState._events);
    let changed = false;
    if (!isReconcile && !_checkD38OnPatchMemories(rawPatch, errors)) return false;
    if (!isReconcile && typeof rawPatch.bondEventKey === 'string' && rawPatch.bondEventKey.trim() && _isPlainObj(rawPatch.bondDelta)) {
      const bKey = rawPatch.bondEventKey.trim().slice(0, 48), ks = Object.keys(rawPatch.bondDelta);
      for (let i = 0; i < ks.length; i++) {
        const code = NS.schema.resolveCharCode(ks[i]);
        if (code && !evaluateBondDedupe(nextState._events, bKey, code).duplicate) { _recordBondGuard(nextState._events, bKey, code, floorCtx ? floorCtx.messageId : 0); changed = true; }
      }
    }
    if (!isReconcile && Array.isArray(rawPatch.eventOps)) {
      for (let j = 0; j < rawPatch.eventOps.length; j++) if (_applySingleEventOp(nextState, nextState._events, rawPatch.eventOps[j], floorCtx, errors)) changed = true;
    }
    return changed;
  }

  function _findCriticalPending(opps, realm) {
    for (let i = opps.length - 1; i >= 0; i--) {
      const o = opps[i];
      if (o.realm === realm && o.criticalPending && o.request === 'open' && o.progress !== 'done' && o.progress !== 'expired') {
        return o;
      }
    }
    return null;
  }

  function _buildSkipGuidance(directive, opps, realm, prevSkipPaused) {
    if (!directive.timeSkip) return { mode: 'none', line: '', pausedId: '' };
    const crit = _findCriticalPending(opps, realm);
    if (crit && !directive.repeatSkip && !prevSkipPaused) {
      return {
        mode: 'pause_once',
        pausedId: crit.id,
        line: '【跳时停顿提示】眼前仍有一件须由玩家亲自作答的重要事项（' + (crit.note || '等待当面回应') + '），可在此轻停一步留给玩家决定；若玩家再次要求跳过则直接推进，不替玩家作答。'
      };
    }
    const base = directive.sharedSkip
      ? '【跳时接续提示】玩家已交代途中共同经历，请直接推进至目标时点并概写整段相处留下的自然变化（按整段计一次，不按天数逐日刷分）。'
      : '【跳时接续提示】玩家主动略过普通日常时段，请直接推进至目标时点，不再拦截或催促已过期的常规邀约；勿凭略过叙述擅自判失约、扣好感或虚构未说出口的承诺。';
    return { mode: 'advance', pausedId: '', line: base };
  }

  function _buildCutawayGuidance(directive) {
    if (directive.cutawayAction === 'enter' || directive.cutawayAction === 'continue') {
      return '【旁场镜头提示】玩家主动将镜头转向他处日常，请自然续写对方当下的生活片段，不移动主角位置、不替主角作答，且本段私下见闻不自动变为哥哥已知。';
    }
    if (directive.cutawayAction === 'return') {
      return '【回到主视角】镜头回到哥哥身边，沿用哥哥原先所在地点与眼前未完之事接续；此前旁场中的私密对话若未经实际转述，哥哥并不知情。';
    }
    return '';
  }

  function _matchesFilter(spec, preferred, volFilter) {
    if (preferred && spec.id !== preferred) return false;
    if (Number.isInteger(volFilter) && spec.volume !== volFilter) return false;
    return true;
  }

  // 未维护到场列表时只认直接称呼或上一楼的署名对白，提及名字不算在场。
  function _sceneCast(rule, route, last, text) {
    if (Array.isArray(route.present)) return rule.actors.every(function (id) { return route.present.indexOf(id) >= 0; });
    const aliases = { c1: '妮丝', c2: '伊丝娜', c3: '奥罗拉', c4: rule.realm === 'r1' ? '古兰|师傅|母亲' : '古兰|教授|古兰教授' };
    return rule.actors.every(function (id) {
      const who = '(?:' + aliases[id] + ')';
      return new RegExp('^(?:[“「]?)' + who + '[，,！!、：:]').test(text) ||
        new RegExp('(?:^|\\n)\\s*' + who + '[：:]').test(last);
    });
  }

  function _recentScene(history, cue, words) {
    for (let j = history.length - 2; j >= 0; j--) {
      const h = history[j];
      if (h.role === 'user' && words.test(h.content)) return true;
      if (h.role === 'assistant' && new RegExp(cue.echo).test(h.content)) return true;
    }
    return false;
  }

  function _sceneHit(spec, st, options, act, realm, last) {
    const route = st._route || {}, cue = spec.cue;
    if (!cue || spec.realm !== realm || realm !== 'r' + act || route.closing || route.phase) return 0;
    if (cue.status && (!st.crystal || st.crystal.status !== cue.status)) return 0;
    const place = String(st.locationText);
    if (!new RegExp(cue.place).test(place)) return 0;
    if (cue.snow && !/雪/.test(place + st.weather + last + options.userText)) return 0;
    if (cue.window && /拉上窗帘|窗帘紧闭|没有窗|看不见窗外/.test(last + options.userText)) return 0;
    return _sceneTextHit(spec, cue, st, options, last);
  }

  function _lastSceneLine(prior) {
    if (!prior || prior.role !== 'assistant') return '';
    return prior.content.split(/<(?:Memory|UpdateVariable|okh_)/i)[0]
      .replace(/<([a-z_]+)[^>]*>[\s\S]*?<\/\1>/gi, '').slice(-320);
  }

  function _openBeat(text) {
    return /^(?:继续|然后呢|接下来呢|还有呢|随便聊聊|你说|嗯|好呀|好啊|好|行啊|陪你坐坐|四处看看|没什么事|闲着也是闲着|随便逛逛|坐一会儿)[。？?！!…]*$/.test(text);
  }

  function _busy(text) {
    const intent = text.replace(/(想|要|去|玩|做|买|用)不\1/g, '$1');
    return /拒绝|不想|不要|不去|不玩|不做|不买|不用|别再|先别|算了|改天|下次|以后|要是|假如|如果|没空|累了|困了|难受|不舒服|疼痛|抢救|呼救|电话|发消息|不在场|不打算|不方便|不愿意|不了|没兴趣|没力气|不必|别玩|别去|别买|不讲|不听|休息吧|睡着了|忙着|谢绝|不再|想睡|暂缓|离开|没在|已经走|昏倒|正事|说正经|别打岔|先安静|赶时间|赶路|不打牌|很累|好累|手术中|救命/.test(intent);
  }

  function _signal(cue, st, text, last) {
    if (_busy(text) || /哭得|昏倒|抢救|喘不过气|困得|精疲力尽|再也撑不住/.test(last)) return 0;
    const words = new RegExp(cue.words);
    if (words.test(text)) return 3;
    if (!_openBeat(text) || _busy(last) || !last) return 0;
    if (words.test(last)) return 2;
    if (/[？?][”」]?\s*$|倒数|正要开口|等.{0,5}回答|泪水|争执|哽咽/.test(last)) return 0;
    if (st._act === 1 && st.crystal && st.crystal.status === 'pending' && /松林|霜叶谷/.test(st.locationText)) return 0;
    return cue.idle && new RegExp(cue.idle).test(st.locationText) ? 1 : 0;
  }

  function _sceneTextHit(spec, cue, st, options, last) {
    const history = options.history || [], text = String(options.userText || '').trim();
    if (history.length && history[history.length - 1].role !== 'user') return 0;
    const signal = _signal(cue, st, text, last);
    if (!signal || !_sceneCast(_rules[spec.id], st._route || {}, last, text)) return 0;
    return _recentScene(history, cue, new RegExp(cue.words)) ? 0 : signal;
  }

  const _rules = Object.create(null);
  if (NS.eventCatalog) NS.eventCatalog.CATALOG_RULES.forEach(function (r) { _rules[r.id] = r; });

  function _recentOffers(history) {
    const recent = [];
    for (let i = history.length - 2; i >= 0 && recent.length < 7; i--) {
      if (history[i].role === 'user') recent.push(history[i].offer || '');
    }
    return recent;
  }

  // 同一分支重算不掷新骰。按编号排序后带权抽取，目录重排不会改变结果。
  function _draw(pool, st, text) {
    if (!pool.length) return null;
    pool.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    const meta = st._meta || {};
    const seed = [meta.messageId, meta.swipeId, meta.digest, st.locationText, text].join('|');
    let n = 2166136261;
    for (let i = 0; i < seed.length; i++) n = Math.imul(n ^ seed.charCodeAt(i), 16777619);
    let point = (n >>> 0) / 4294967296 * pool.reduce(function (sum, p) { return sum + p.weight; }, 0);
    for (let i = 0; i < pool.length; i++) {
      point -= pool[i].weight;
      if (point < 0) return pool[i].hit;
    }
    return pool[pool.length - 1].hit;
  }

  function _weight(rule, st, signal, age) {
    const present = (st._route || {}).present, actors = rule.actors || [];
    let w = 2;
    if (signal || (rule.location && rule.location.re.test(st.locationText))) w += 4;
    if (Array.isArray(present) && present.length === actors.length && actors.length) w += 4;
    if (actors.length > 1) w += 2;
    return age < 0 ? w : w * (age - 2) / 5;
  }

  function _rank(hit, signal, recent, preferred, st) {
    const rule = _rules[hit.id], age = recent.indexOf(hit.id);
    if (!preferred && age >= 0 && (signal === 1 || age < 3)) return null;
    if (!preferred && signal < 2 && recent.slice(0, 2).some(Boolean)) return null;
    const tier = signal >= 2 ? signal + 1 : hit.mergedWith ? 2 : 1;
    return { id: hit.id, hit: hit, tier: tier, weight: _weight(rule, st, signal, age) };
  }

  function _blocked(st, options, last, preferred) {
    if (preferred) return false;
    const text = String(options.userText || '').trim(), route = st._route || {};
    if (route.closing || route.phase === 'a2_init' || _busy(text)) return true;
    return _openBeat(text) && (_busy(last) || /哽咽|争执|泪水|倒数|等.{0,5}回答/.test(last));
  }

  function _follow(catalog, st, opps, act, realm, preferred, volFilter, options) {
    if (act !== 1 || realm !== 'r1' || !Array.isArray(options.history)) return null;
    const route = st._route || {};
    if (route.closing || route.phase) return null;
    const next = NS.sceneFollow.pick(catalog, st, options.history, options.userText);
    if (!next || !_matchesFilter(next.spec, preferred, volFilter)) return null;
    const spec = next.spec;
    if (!_sceneCast(_rules[spec.id], route, next.visible, options.userText)) return null;
    const hit = NS.eventCatalog.evaluateCatalogEvent(spec, st, opps, act, realm, true);
    if (!hit) return null;
    return { candidate: next.brief ? Object.assign({}, hit, {phase: next.phase, brief: next.brief}) : null, deferred: [] };
  }

  function _scanCatalogCandidates(catalog, st, opps, act, realm, preferred, volFilter, options) {
    const deferred = [], pool = [], history = options.history || [];
    const last = _lastSceneLine(history[history.length - 2]), recent = _recentOffers(history);
    const evalFn = NS.eventCatalog ? NS.eventCatalog.evaluateCatalogEvent : null;
    if (!evalFn || _blocked(st, options, last, preferred)) return { candidate: null, deferred: deferred };
    const continuation = _follow(catalog, st, opps, act, realm, preferred, volFilter, options);
    if (continuation) return continuation;
    for (let i = 0; i < catalog.length; i++) {
      const spec = catalog[i];
      if (!_matchesFilter(spec, preferred, volFilter)) continue;
      const signal = _sceneHit(spec, st, options, act, realm, last);
      const res = evalFn(spec, st, opps, act, realm, signal);
      if (!res) continue;
      if (res.deferred) { deferred.push(res); continue; }
      const row = _rank(res, signal, recent, preferred, st);
      if (row) pool.push(row);
    }
    const tier = pool.reduce(function (v, p) { return Math.max(v, p.tier); }, 0);
    const best = pool.filter(function (p) { return p.tier === tier; });
    // 没有明确话题时保留安静的可能。首个空闲段不稀释。
    if (tier === 1 && !preferred && recent.some(Boolean)) {
      best.push({id: '~', weight: 3, hit: null});
    }
    const selected = _draw(best, st, options.userText);
    return { candidate: selected, deferred: deferred };
  }

  function _normalizePreferId(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return '';
    return NS.eventCatalog ? NS.eventCatalog.normalizeEventId(raw) : raw.trim();
  }

  /**
   * 单轮事件调度入口（纯函数）：遵循 W08 四道闸门，每轮最多投喂 1 条起笔简报，处理去重、旁场与 C 类跳时
   */
  function selectTurnEventPlan(pack, stateSnap, opts) {
    const options = _isPlainObj(opts) ? opts : {};
    const st = _isPlainObj(stateSnap) ? stateSnap : {};
    const realm = _resolveEffectiveRealm(st);
    const act = Number.isInteger(st._act) ? st._act : 1;
    const evState = normalizeEventsState(st._events);
    const directive = _isPlainObj(options.directive) ? options.directive : classifyPlayerDirective(options.userText || '', options.prevMode);
    const skip = _buildSkipGuidance(directive, evState.opportunities, realm, Boolean(options.prevSkipPaused));
    const cutawayLine = _buildCutawayGuidance(directive);
    const need0802 = Boolean(directive.suitorOrAftermathTopic || directive.inPlayerCutaway);
    if (options.refused || directive.timeSkip || directive.inPlayerCutaway) {
      return { candidate: null, deferred: [], hook0801: false, hook0802: need0802, directive: directive, skip: skip, cutawayLine: cutawayLine };
    }
    const catalog = (pack && Array.isArray(pack.eventCatalog)) ? pack.eventCatalog : [];
    const preferred = _normalizePreferId(options.preferEventId);
    const volFilter = Number.isInteger(options.volume) ? options.volume : undefined;
    const pick = _scanCatalogCandidates(catalog, st, evState.opportunities, act, realm, preferred, volFilter, options);
    return {
      candidate: pick.candidate, deferred: pick.deferred, hook0801: Boolean(pick.candidate),
      hook0802: need0802, directive: directive, skip: skip, cutawayLine: cutawayLine
    };
  }

  /**
   * 生成注入近端台账上半区的简洁纯中文事件/旁场/跳时提示行（零作者注记、零破壁词）
   */
  function buildEventLedgerLines(eventPlan) {
    if (!_isPlainObj(eventPlan)) return [];
    const lines = [];
    if (eventPlan.cutawayLine) lines.push(eventPlan.cutawayLine);
    if (eventPlan.skip && eventPlan.skip.line) lines.push(eventPlan.skip.line);
    if (eventPlan.candidate && eventPlan.candidate.brief) {
      if (String(eventPlan.candidate.phase).indexOf('follow_') === 0) lines.push('【顺着眼前动作接一句，玩家改口时随他走】' + eventPlan.candidate.brief);
      else lines.push('【可选生活起笔（若现场恰有自然空隙可顺势带出开头并留白；玩家未接或正忙则直接略过）】' + eventPlan.candidate.brief);
    }
    return lines;
  }

  function listEventCatalogMeta(volumeFilter) {
    return NS.eventCatalog ? NS.eventCatalog.listCatalogMeta(volumeFilter) : [];
  }

  /**
   * 供 sm_adapter 挂载的轻量事件调度门面（不膨胀协调器主文件行数）
   */
  function createEventsFacade(deps) {
    return {
      recordOpportunity: function (targetMessageId, opSpec, opts) {
        return deps.applyPatch(targetMessageId, { eventOps: [opSpec] }, opts);
      },
      previewTurnEvents: function (queryOpts) {
        const q = _isPlainObj(queryOpts) ? queryOpts : {};
        const st = deps.resolveStateUpTo(Number.isInteger(q.maxMessageId) ? q.maxMessageId : undefined);
        const plan = selectTurnEventPlan(deps.getPack(), st, q);
        if (q.includeCatalogMeta) plan.catalogMeta = listEventCatalogMeta(Number.isInteger(q.volume) ? q.volume : undefined);
        return plan;
      }
    };
  }

  NS.events = Object.freeze({
    MAX_OPPORTUNITIES: MAX_OPPORTUNITIES,
    MAX_BOND_GUARD: MAX_BOND_GUARD,
    createInitialEventsState: createInitialEventsState,
    normalizeEventsState: normalizeEventsState,
    classifyPlayerDirective: classifyPlayerDirective,
    checkSuitorBoundaryText: checkSuitorBoundaryText,
    evaluateBondDedupe: evaluateBondDedupe,
    applyPatchEvents: applyPatchEvents,
    selectTurnEventPlan: selectTurnEventPlan,
    buildEventLedgerLines: buildEventLedgerLines,
    listEventCatalogMeta: listEventCatalogMeta,
    createEventsFacade: createEventsFacade
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
