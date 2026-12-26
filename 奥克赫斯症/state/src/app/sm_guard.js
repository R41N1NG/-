/**
 * @module      sm_guard
 * @updated     2026-12-26 11:25
 * @status      active
 * @reason      R26 加固：_writeMessageText 面对多模态数组型 msg.content 时保留原有非文本块（如 image_url / image），仅更新文本项；兼顾 onPromptReady 多钩子幂等清洗与同载荷审计合并
 * @deps        sm_locator, sm_inject, sm_schema, sm_lore, sm_events
 * @provides    { createRequestGuard }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  // 32 = 内存最多保留最近 32 条脱敏请求核查摘要，不写入存档、不含原文与密钥
  const MAX_AUDITS = 32;
  // 16 = 倒序截取最近 16 条有效消息供 scanDepth(4) 扫描（预留连续旁场跳过余量）
  const HISTORY_SCAN_WINDOW = 16;
  const TOPIC_REFUSAL_RE = /(?:不想聊|不想说|别提|先别提|先别说|不谈|换个话题|改天再说|以后再说|算了吧|算了[，,。！!]|别问)/;
  const INTERNAL_LEAK_RE = /"_okh_meta"|"_route"|"parentSwipeId"|"appliedTokens"|"schemaVersion"|okh_sp1:/;
  const CUTAWAY_MARKER_RE = /\x3c!--\s*cutaway:reader_only\s*--\x3e/i;
  const PAIR_FACT_RULE_RE = /仅当本轮玩家和同伴在剧情中双方明确答应成为恋人[^\r\n]*/g;
  function _countOccurrences(haystack, needle) {
    if (typeof haystack !== 'string' || typeof needle !== 'string' || !haystack || !needle) return 0;
    let count = 0, pos = 0;
    while (true) { const idx = haystack.indexOf(needle, pos); if (idx < 0) break; count++; pos = idx + needle.length; }
    return count;
  }
  function _escapeRe(str) { return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function _normNl(str) { return String(str || '').replace(/\r\n?/g, '\n'); }
  function _compactWs(str) { return String(str || '').replace(/\s+/g, ''); }
  function _getMacros(hostEnv) {
    return {
      userName: (hostEnv && typeof hostEnv.getUserName === 'function') ? String(hostEnv.getUserName() || '').trim() : '',
      charName: (hostEnv && typeof hostEnv.getCharName === 'function') ? String(hostEnv.getCharName() || '').trim() : ''
    };
  }
  function _expandMacros(text, macros) {
    let out = _normNl(text).trim();
    if (macros && macros.userName) out = out.replace(/\{\{user\}\}/gi, macros.userName);
    if (macros && macros.charName) out = out.replace(/\{\{char\}\}/gi, macros.charName);
    return out;
  }
  function _buildMacroRegex(rawBlock, macros) {
    const norm = _normNl(rawBlock).trim();
    if (!norm) return null;
    const uPat = (macros && macros.userName) ? ('(?:' + _escapeRe(macros.userName) + '|\\{\\{user\\}\\}|[^\\r\\n]{1,24})') : '(?:\\{\\{user\\}\\}|[^\\r\\n]{1,24})';
    const cPat = (macros && macros.charName) ? ('(?:' + _escapeRe(macros.charName) + '|\\{\\{char\\}\\}|[^\\r\\n]{1,24})') : '(?:\\{\\{char\\}\\}|[^\\r\\n]{1,24})';
    const pat = _escapeRe(norm).replace(/\\\{\\\{user\\\}\\\}/gi, uPat).replace(/\\\{\\\{char\\\}\\\}/gi, cPat).replace(/\n/g, '\\r?\\n');
    try { return new RegExp(pat, 'g'); } catch (err) { return null; }
  }
  function _pickLiteralProbe(rawBlock) {
    const segs = _normNl(rawBlock).split(/\{\{(?:user|char)\}\}|\n/i);
    for (let i = 0; i < segs.length; i++) { const s = segs[i].trim(); if (s.length >= 10) return s.slice(0, 12); }
    return '';
  }
  function _pickPrefixAnchor(rawPara) {
    const segs = _normNl(rawPara).split(/\{\{(?:user|char)\}\}/i);
    for (let i = 0; i < segs.length; i++) { const compact = _compactWs(segs[i]); if (compact.length >= 24) return compact.slice(2, 26); }
    return '';
  }
  function _prepareBlockSpec(blockText, macros) {
    const rawTrim = _normNl(blockText).trim();
    if (!rawTrim) return null;
    const paras = rawTrim.split(/\n+/).map(function (p) { return p.trim(); }).filter(function (p) { return p.length >= 24; });
    const probes = [], topProbe = _pickLiteralProbe(rawTrim);
    if (topProbe) probes.push(topProbe);
    for (let i = 0; i < paras.length; i++) { const pp = _pickLiteralProbe(paras[i]); if (pp && probes.indexOf(pp) < 0) probes.push(pp); }
    return { rawTrim: rawTrim, expanded: _expandMacros(rawTrim, macros), topProbe: topProbe, probes: probes, paras: paras };
  }
  function _hasAnyProbe(text, probes) {
    if (!probes.length) return true;
    for (let i = 0; i < probes.length; i++) if (text.indexOf(probes[i]) >= 0) return true;
    return false;
  }
  function _stripWholeBlock(normCur, bSpec, macros) {
    if (bSpec.expanded && normCur.indexOf(bSpec.expanded) >= 0) return { text: normCur.split(bSpec.expanded).join(''), removed: _countOccurrences(normCur, bSpec.expanded) };
    if (normCur.indexOf(bSpec.rawTrim) >= 0) return { text: normCur.split(bSpec.rawTrim).join(''), removed: _countOccurrences(normCur, bSpec.rawTrim) };
    if (bSpec.topProbe && normCur.indexOf(bSpec.topProbe) < 0) return { text: normCur, removed: 0 };
    const re = _buildMacroRegex(bSpec.rawTrim, macros), hits = re ? normCur.match(re) : null;
    return (hits && hits.length) ? { text: normCur.replace(re, ''), removed: hits.length } : { text: normCur, removed: 0 };
  }
  function _stripLinesByAnchor(normCur, anchor) {
    if (!anchor) return { text: normCur, removed: 0 };
    const lines = normCur.split('\n'), kept = [];
    let removed = 0;
    for (let i = 0; i < lines.length; i++) { if (_compactWs(lines[i]).indexOf(anchor) >= 0) removed++; else kept.push(lines[i]); }
    return { text: removed > 0 ? kept.join('\n') : normCur, removed: removed };
  }
  function _stripSinglePara(curText, rawPara, macros) {
    const pp = _pickLiteralProbe(rawPara);
    if (pp && curText.indexOf(pp) < 0) return { text: curText, removed: 0 };
    const re = _buildMacroRegex(rawPara, macros), hits = re ? curText.match(re) : null;
    if (hits && hits.length) return { text: curText.replace(re, ''), removed: hits.length };
    return _stripLinesByAnchor(curText, _pickPrefixAnchor(rawPara));
  }
  function _stripBlockWithSpec(rawText, bSpec, macros) {
    if (!bSpec || !rawText || rawText.length < 24 || !_hasAnyProbe(rawText, bSpec.probes)) return { text: rawText, removed: 0 };
    const normCur = rawText.indexOf('\r') >= 0 ? _normNl(rawText) : rawText;
    const whole = _stripWholeBlock(normCur, bSpec, macros);
    if (whole.removed > 0) return { text: whole.text.replace(/\n{3,}/g, '\n\n').trim(), removed: whole.removed };
    let nextTxt = normCur, removed = 0;
    for (let i = 0; i < bSpec.paras.length; i++) {
      const step = _stripSinglePara(nextTxt, bSpec.paras[i], macros);
      if (step.removed > 0) { nextTxt = step.text; removed += step.removed; }
    }
    return { text: removed > 0 ? nextTxt.replace(/\n{3,}/g, '\n\n').trim() : rawText, removed: removed };
  }
  function _countBlockMatches(normFull, blockText, macros) {
    const rawTrim = _normNl(blockText).trim();
    if (!rawTrim || !normFull) return 0;
    const probe = _pickLiteralProbe(rawTrim);
    if (probe && normFull.indexOf(probe) < 0) return 0;
    const expanded = _expandMacros(rawTrim, macros);
    const cExp = expanded ? _countOccurrences(normFull, expanded) : 0;
    if (cExp > 0) return cExp;
    const cRaw = _countOccurrences(normFull, rawTrim);
    if (cRaw > 0) return cRaw;
    const re = _buildMacroRegex(rawTrim, macros);
    const hits = re ? normFull.match(re) : null;
    return hits ? hits.length : 0;
  }
  function _extractMessageText(msg) {
    if (!msg || typeof msg !== 'object') return '';
    if (typeof msg.content === 'string') return msg.content;
    if (Array.isArray(msg.content)) {
      const parts = [];
      for (let i = 0; i < msg.content.length; i++) if (msg.content[i] && typeof msg.content[i].text === 'string') parts.push(msg.content[i].text);
      return parts.join('\n');
    }
    return typeof msg.mes === 'string' ? msg.mes : '';
  }
  function _replaceContentParts(parts, nextText) {
    const out = [];
    let placed = false;
    for (let i = 0; i < parts.length; i++) {
      const it = parts[i];
      if (it && typeof it.text === 'string') {
        if (!placed && nextText) { out.push(Object.assign({}, it, { text: nextText })); placed = true; }
      } else if (it !== undefined) out.push(it);
    }
    if (!placed && (nextText || !out.length)) out.push({ type: 'text', text: nextText });
    return out;
  }
  function _writeMessageText(msg, nextText) {
    if (!msg || typeof msg !== 'object') return;
    if (Array.isArray(msg.content)) { msg.content = _replaceContentParts(msg.content, nextText); return; }
    if (typeof msg.content === 'string' || msg.content !== undefined) { msg.content = nextText; return; }
    msg.mes = nextText;
  }
  function _isQuietRequest(normType, genOpts) {
    if (normType === 'quiet') return true;
    return Boolean(genOpts && typeof genOpts === 'object' && genOpts.quiet_prompt && !genOpts.quietToLoud);
  }
  function _classifyRequestKind(normType, genOpts, dryRun) {
    if (Boolean(dryRun)) return 'dry_run';
    return NS.inject.isEligibleGenerationKind(normType, false, _isQuietRequest(normType, genOpts)) ? 'main' : 'extra';
  }
  function _isTopicRefused(userText, customPattern) {
    const text = typeof userText === 'string' ? userText.trim() : '';
    if (!text) return false;
    if (TOPIC_REFUSAL_RE.test(text)) return true;
    if (typeof customPattern === 'string' && customPattern) {
      try { return new RegExp(customPattern).test(text); } catch (err) { return false; }
    }
    return false;
  }
  function _findTailValidFloor(chat) {
    if (!Array.isArray(chat)) return null;
    for (let i = chat.length - 1; i >= 0; i--) {
      const info = NS.locator.inspectFloor(chat, i);
      if (info.ok) return info;
    }
    return null;
  }

  // 确定本次生成的因果基线边界：重生或换版助手尾楼时，必须回退到其父助手楼状态并排除待替换尾楼自身正文
  function _resolveCausalCut(chat, normType) {
    const tail = _findTailValidFloor(chat);
    if (!tail) return { maxAssistantId: -1, historyEnd: 0 };
    if ((normType !== 'regenerate' && normType !== 'swipe') || tail.isUser) {
      return { maxAssistantId: tail.messageId, historyEnd: chat.length };
    }
    if (tail.messageId === 0) return { maxAssistantId: -1, historyEnd: 0 };
    const parentFloor = NS.locator.locateParentAssistantFloor(chat, tail.messageId);
    return { maxAssistantId: parentFloor ? parentFloor.messageId : 0, historyEnd: tail.messageId };
  }

  function _extractAudienceMeta(rawMsg) {
    const extra = (rawMsg && rawMsg.extra && typeof rawMsg.extra === 'object') ? rawMsg.extra : {};
    return {
      audience: (rawMsg && rawMsg.audience) || extra.audience || '',
      relayedToUser: Boolean((rawMsg && (rawMsg.relayedToUser || rawMsg.relayed_to_user)) || extra.relayed_to_user)
    };
  }

  function _collectHistorySlice(chat, historyEnd, offers) {
    const slice = [];
    if (!Array.isArray(chat)) return slice;
    const end = Math.min(chat.length, Math.max(0, historyEnd));
    for (let i = end - 1; i >= 0 && slice.length < HISTORY_SCAN_WINDOW; i--) {
      const msg = chat[i];
      if (!msg || msg.is_system || msg.is_hidden || typeof msg.mes !== 'string') continue;
      const aud = _extractAudienceMeta(msg);
      if (aud.audience === 'reader_only' && !aud.relayedToUser) continue;
      const seen = offers.get(msg);
      slice.unshift({ offer: seen ? seen.id : '', phase: seen ? seen.phase : '', role: msg.is_user ? 'user' : 'assistant', content: msg.mes, audience: aud.audience, relayedToUser: aud.relayedToUser });
    }
    return slice;
  }

  function _stripBlockFromMessages(messages, blockText, macros) {
    const bSpec = _prepareBlockSpec(blockText, macros);
    if (!bSpec) return 0;
    let removed = 0;
    for (let i = 0; i < messages.length; i++) {
      const cur = _extractMessageText(messages[i]);
      if (!cur) continue;
      const res = _stripBlockWithSpec(cur, bSpec, macros);
      if (res.removed > 0) { removed += res.removed; _writeMessageText(messages[i], res.text); }
    }
    return removed;
  }

  function _dedupeVariantInMessages(messages, variant) {
    if (!variant) return 0;
    let seen = false, removed = 0;
    for (let i = 0; i < messages.length; i++) {
      const raw = _extractMessageText(messages[i]);
      if (raw.length < variant.length) continue;
      const cur = raw.indexOf('\r') >= 0 ? _normNl(raw) : raw;
      if (cur.indexOf(variant) < 0) continue;
      const parts = cur.split(variant);
      if (!seen) {
        seen = true;
        if (parts.length > 2) { removed += parts.length - 2; _writeMessageText(messages[i], (parts[0] + variant + parts.slice(1).join('')).replace(/\n{3,}/g, '\n\n').trim()); }
      } else {
        removed += parts.length - 1;
        _writeMessageText(messages[i], parts.join('').replace(/\n{3,}/g, '\n\n').trim());
      }
    }
    return removed;
  }

  function _dedupeBlockInMessages(messages, blockText, macros) {
    const rawTrim = _normNl(blockText).trim();
    if (!rawTrim) return 0;
    const expanded = _expandMacros(rawTrim, macros);
    let removed = _dedupeVariantInMessages(messages, expanded);
    if (rawTrim !== expanded) removed += _dedupeVariantInMessages(messages, rawTrim);
    return removed;
  }

  function _isDialogueRole(msg) {
    const role = msg && msg.role;
    return (role === 'user' || role === 'assistant') || (role === undefined && Boolean(msg && msg.is_user !== undefined));
  }
  function _isAssistantDialogue(msg) {
    return Boolean(msg && (msg.role === 'assistant' || (msg.role === undefined && msg.is_user === false)));
  }
  function _scrubDialogueHistoryInPlace(messages, isExtraRequest) {
    let dialogueDist = 0;
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i], aud = _extractAudienceMeta(msg);
      if (aud.audience === 'reader_only' && !aud.relayedToUser) { messages.splice(i, 1); continue; }
      const isDlg = _isDialogueRole(msg), isAsst = isDlg && _isAssistantDialogue(msg);
      const pruneDepth = isAsst ? dialogueDist : 0;
      if (isDlg) dialogueDist++;
      const before = _extractMessageText(msg);
      let after = NS.lore.sanitizeMessageText(before, pruneDepth, isAsst);
      if (isExtraRequest && !isDlg) after = after.replace(PAIR_FACT_RULE_RE, '').trim();
      if (after !== before) {
        if (!after) messages.splice(i, 1);
        else _writeMessageText(msg, after);
      }
    }
  }
  function _sanitizeOutgoingMessages(messages, plan, isExtraRequest, macros) {
    _scrubDialogueHistoryInPlace(messages, isExtraRequest);
    const suspended = (plan && Array.isArray(plan.suspendedStatic)) ? plan.suspendedStatic : [];
    for (let s = 0; s < suspended.length; s++) _stripBlockFromMessages(messages, suspended[s].content, macros);
    let deduped = 0;
    const statics = (plan && Array.isArray(plan.staticEntries)) ? plan.staticEntries : [];
    for (let k = 0; k < statics.length; k++) deduped += _dedupeBlockInMessages(messages, statics[k].content, macros);
    for (let r = messages.length - 1; r >= 0; r--) {
      if (!_extractMessageText(messages[r]).trim()) messages.splice(r, 1);
    }
    return deduped;
  }
  function _getToolDescHost(tool) {
    if (!tool || typeof tool !== 'object') return null;
    if (tool.function && typeof tool.function.description === 'string') return tool.function;
    return typeof tool.description === 'string' ? tool : null;
  }
  function _stripSuspendedFromPlainText(rawText, plan, macros) {
    let text = rawText;
    const suspended = (plan && Array.isArray(plan.suspendedStatic)) ? plan.suspendedStatic : [];
    for (let s = 0; s < suspended.length; s++) {
      const res = _stripBlockWithSpec(text, _prepareBlockSpec(suspended[s].content, macros), macros);
      if (res.removed > 0) text = res.text;
    }
    return text;
  }
  function _sanitizeSingleToolDesc(desc, plan, isExtraRequest, macros) {
    const arrStart = desc.indexOf('[{'), arrEnd = desc.lastIndexOf('}]');
    if (arrStart >= 0 && arrEnd > arrStart) {
      try {
        const embedded = JSON.parse(desc.slice(arrStart, arrEnd + 2));
        if (Array.isArray(embedded)) {
          const deduped = _sanitizeOutgoingMessages(embedded, plan, isExtraRequest, macros);
          return { text: desc.slice(0, arrStart) + JSON.stringify(embedded) + desc.slice(arrEnd + 2), deduped: deduped };
        }
      } catch (err) { /* 非标准 JSON 数组包装时退回纯文本块剥离 */ }
    }
    return { text: _stripSuspendedFromPlainText(desc, plan, macros), deduped: 0 };
  }
  function _sanitizeToolsInPlace(tools, plan, isExtraRequest, macros) {
    if (!Array.isArray(tools) || !tools.length) return 0;
    let deduped = 0;
    for (let i = 0; i < tools.length; i++) {
      const host = _getToolDescHost(tools[i]);
      if (!host) continue;
      const res = _sanitizeSingleToolDesc(host.description, plan, isExtraRequest, macros);
      host.description = res.text;
      deduped += res.deduped;
    }
    return deduped;
  }
  function _collectToolsAuditText(tools) {
    if (!Array.isArray(tools) || !tools.length) return '';
    const parts = [];
    for (let i = 0; i < tools.length; i++) {
      const host = _getToolDescHost(tools[i]);
      if (!host) continue;
      const desc = host.description, s = desc.indexOf('[{'), e = desc.lastIndexOf('}]');
      if (s >= 0 && e > s) {
        try {
          const arr = JSON.parse(desc.slice(s, e + 2));
          if (Array.isArray(arr)) { parts.push(arr.map(_extractMessageText).join('\n')); continue; }
        } catch (err) { /* 退回原串核检 */ }
      }
      parts.push(desc);
    }
    return parts.join('\n');
  }
  function _collectEventMessageLists(eventData) {
    const lists = [], keys = ['chat', 'messages', 'prompt'];
    for (let i = 0; i < keys.length; i++) {
      const arr = eventData[keys[i]];
      if (Array.isArray(arr) && lists.indexOf(arr) < 0) lists.push(arr);
    }
    return lists;
  }
  function _collectPromptAuditText(msgLists, tools) {
    const parts = [];
    for (let i = 0; i < msgLists.length; i++) {
      const txt = msgLists[i].map(_extractMessageText).join('\n');
      if (txt) parts.push(txt);
    }
    const toolsText = _collectToolsAuditText(tools);
    if (toolsText) parts.push(toolsText);
    return parts.join('\n');
  }

  function _sanitizeCombinedPromptText(rawPrompt, plan, macros) {
    let text = _stripSuspendedFromPlainText(NS.lore.sanitizeMessageText(rawPrompt, 0, false), plan, macros);
    let deduped = 0;
    const statics = (plan && Array.isArray(plan.staticEntries)) ? plan.staticEntries : [];
    for (let k = 0; k < statics.length; k++) {
      const blk = _expandMacros(statics[k].content, macros);
      if (!blk || text.indexOf(blk) < 0) continue;
      const parts = text.split(blk);
      if (parts.length > 2) { deduped += parts.length - 2; text = parts[0] + blk + parts.slice(1).join(''); }
    }
    return { prompt: text.trim(), dedupedCount: deduped };
  }

  function _findLockedLeaks(compactPayload, lockedList) {
    const leaks = [], list = Array.isArray(lockedList) ? lockedList : [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].fingerprint && compactPayload.indexOf(list[i].fingerprint) >= 0) leaks.push(list[i].uid);
    }
    return leaks;
  }

  function _measureStaticPresence(fullText, staticList, suspendedList, macros) {
    const normFull = fullText.indexOf('\r') >= 0 ? _normNl(fullText) : fullText;
    let hitCount = 0, maxCopies = 0, suspendedLeaks = 0;
    const statics = Array.isArray(staticList) ? staticList : [];
    for (let i = 0; i < statics.length; i++) {
      const c = _countBlockMatches(normFull, statics[i].content, macros);
      if (c > 0) hitCount++;
      if (c > maxCopies) maxCopies = c;
    }
    const susp = Array.isArray(suspendedList) ? suspendedList : [];
    for (let j = 0; j < susp.length; j++) {
      if (_countBlockMatches(normFull, susp[j].content, macros) > 0) suspendedLeaks++;
    }
    return { staticHitCount: hitCount, maxStaticCopies: maxCopies, suspendedLeakCount: suspendedLeaks };
  }

  function _buildAuditEntry(seq, fullText, plan, meta, probeCfg, macros) {
    const compact = _compactWs(fullText);
    const stStats = _measureStaticPresence(fullText, plan.staticEntries, plan.suspendedStatic, macros);
    const r1Mark = (probeCfg && probeCfg.r1Marker) || 'SNOW_TEST_873';
    const r2Mark = (probeCfg && probeCfg.r2Marker) || 'WARD_TEST_298';
    return {
      seq: seq, ts: Date.now(), requestKind: meta.requestKind || 'main', genType: meta.genType || 'normal',
      realm: plan.realm || 'r1', act: plan.act || 1,
      injectedIds: Array.isArray(plan.injectedIds) ? plan.injectedIds.slice() : [],
      staticHitCount: stStats.staticHitCount, maxStaticCopies: stStats.maxStaticCopies,
      dedupedStaticCount: meta.dedupedCount || 0, suspendedLeakCount: stStats.suspendedLeakCount,
      lockedLeakIds: _findLockedLeaks(compact, plan.lockedDynamic),
      hasCutawayLeak: CUTAWAY_MARKER_RE.test(fullText), hasInternalMetaLeak: INTERNAL_LEAK_RE.test(fullText),
      probeCounts: { r1: _countOccurrences(fullText, r1Mark), r2: _countOccurrences(fullText, r2Mark) },
      hook0801Withdrawn: Boolean(meta.hook0801Withdrawn)
    };
  }

  // 创建对外请求隔离守卫器（统筹单飞反向注入、拒聊即时撤回、终态载荷与工具包装清洗去重及脱敏审计）
  function createRequestGuard(deps) {
    const hostEnv = deps.hostEnv, bridge = NS.inject.createInjectionBridge(hostEnv), audits = [];
    let offers = new WeakMap();
    let auditSeq = 0, cachedRawSealed = '', cachedPack = null, currentTurn = null, pendingWithdrawn0801 = false, lastAuditEvent = null;
    let stagedHooks = { hook0801: false, hook0802: false, refusalPattern: '', preferEventId: '' };
    let povState = { inPlayerCutaway: false, cutawayTarget: '', skipPausedId: '', lastUserText: '' };
    let probeConfig = { enabled: false, r1Marker: 'SNOW_TEST_873', r2Marker: 'WARD_TEST_298' };
    function _getPack() {
      const raw = typeof hostEnv.getSealedPack === 'function' ? hostEnv.getSealedPack() : '';
      if (!raw) return null;
      if (raw !== cachedRawSealed) { cachedRawSealed = raw; cachedPack = NS.lore.decodeSealedPack(raw); }
      return cachedPack;
    }
    function _pushAudit(entry) { audits.push(entry); if (audits.length > MAX_AUDITS) audits.splice(0, audits.length - MAX_AUDITS); return entry; }
    function _clearHooks() { stagedHooks = { hook0801: false, hook0802: false, refusalPattern: '', preferEventId: '' }; pendingWithdrawn0801 = false; }
    function _resetPov() { offers = new WeakMap(); povState = { inPlayerCutaway: false, cutawayTarget: '', skipPausedId: '', lastUserText: '' }; }
    function _buildParentKey(st) { const m = (st && st._meta) ? st._meta : {}; return [m.messageId, m.swipeId, m.digest || '0'].join(':'); }
    function _latestUserTextInSlice(slice) {
      for (let i = slice.length - 1; i >= 0; i--) if (slice[i].role === 'user') return slice[i].content;
      return povState.lastUserText || '';
    }
    function _syncPovFromEventPlan(ep) {
      if (!ep) return;
      if (ep.directive) { povState.inPlayerCutaway = Boolean(ep.directive.inPlayerCutaway); povState.cutawayTarget = ep.directive.cutawayTarget || ''; }
      if (ep.skip && ep.skip.mode === 'pause_once') povState.skipPausedId = ep.skip.pausedId;
      else if (ep.skip && ep.skip.mode === 'advance') povState.skipPausedId = '';
    }
    function _buildEventOpts(historySlice) {
      const userText = _latestUserTextInSlice(historySlice);
      return {
        userText: userText, history: historySlice, prevMode: povState, prevSkipPaused: Boolean(povState.skipPausedId),
        refused: Boolean(pendingWithdrawn0801 || _isTopicRefused(userText, stagedHooks.refusalPattern)),
        preferEventId: stagedHooks.preferEventId || ''
      };
    }
    function _planForCut(normType, useHooksAndProbe) {
      const chat = hostEnv.getChat() || [], cut = _resolveCausalCut(chat, normType);
      const stateSnap = cut.maxAssistantId >= 0 ? deps.resolveStateUpTo(cut.maxAssistantId) : NS.schema.createInitialState({ chatScope: hostEnv.getScope() });
      const historySlice = _collectHistorySlice(chat, cut.historyEnd, offers);
      const plan = NS.lore.planTurnInjection(_getPack(), stateSnap, historySlice, {
        turnHooks: useHooksAndProbe ? stagedHooks : null,
        eventOpts: useHooksAndProbe ? _buildEventOpts(historySlice) : null,
        probe: useHooksAndProbe ? probeConfig : null,
        turnPrefs: (useHooksAndProbe && typeof deps.getTurnPrefs === 'function') ? deps.getTurnPrefs() : null
      });
      if (useHooksAndProbe) _syncPovFromEventPlan(plan.eventPlan);
      return { stateSnap: stateSnap, parentKey: _buildParentKey(stateSnap), plan: plan, input: chat[cut.historyEnd - 1] };
    }
    function stageTurnHooks(hooks) {
      const src = (hooks && typeof hooks === 'object') ? hooks : {};
      stagedHooks = {
        hook0801: Boolean(src.hook0801), hook0802: Boolean(src.hook0802),
        refusalPattern: typeof src.refusalPattern === 'string' ? src.refusalPattern : '',
        preferEventId: typeof src.preferEventId === 'string' ? src.preferEventId : ''
      };
      pendingWithdrawn0801 = false;
      return Object.assign({}, stagedHooks);
    }
    function configureProbe(cfg) {
      const src = (cfg && typeof cfg === 'object') ? cfg : {};
      probeConfig = {
        enabled: Boolean(src.enabled),
        r1Marker: (typeof src.r1Marker === 'string' && src.r1Marker.trim()) ? src.r1Marker.trim() : 'SNOW_TEST_873',
        r2Marker: (typeof src.r2Marker === 'string' && src.r2Marker.trim()) ? src.r2Marker.trim() : 'WARD_TEST_298'
      };
      return Object.assign({}, probeConfig);
    }
    function onMessageSent(rawId) {
      if (!hostEnv.isOurCard()) return null;
      const chat = hostEnv.getChat() || [];
      const tail = (Number.isInteger(rawId) && chat[rawId]) ? NS.locator.inspectFloor(chat, rawId) : _findTailValidFloor(chat);
      if (tail && tail.ok && tail.isUser) {
        povState.lastUserText = tail.text;
        if (stagedHooks.hook0801 && _isTopicRefused(tail.text, stagedHooks.refusalPattern)) { stagedHooks.hook0801 = false; pendingWithdrawn0801 = true; }
      }
      if (!currentTurn || currentTurn.requestKind !== 'main') return null;
      const replanned = _planForCut(currentTurn.genType, true);
      currentTurn.plan = replanned.plan;
      currentTurn.hook0801Withdrawn = currentTurn.hook0801Withdrawn || pendingWithdrawn0801;
      return bridge.commitFlight(currentTurn.flightId, { chatScope: hostEnv.getScope(), parentKey: currentTurn.parentKey, blocks: replanned.plan.blocks });
    }
    // 按真实请求的用户楼短暂避让。预览不占位，重生覆盖本楼，未采用不记完成。
    function _rememberOffer(prepared) {
      if (!prepared.input || !prepared.input.is_user) return;
      const ep = prepared.plan.eventPlan;
      if (ep && ep.candidate) offers.set(prepared.input, { id: ep.candidate.id, phase: ep.candidate.phase });
      else offers.delete(prepared.input);
    }
    function onGenerationStarted(genType, genOpts, dryRun) {
      if (!hostEnv.isOurCard()) return { ok: false, status: 'inactive' };
      const normType = (typeof genType === 'string' && genType.trim()) ? genType.trim().toLowerCase() : 'normal';
      const requestKind = _classifyRequestKind(normType, genOpts, dryRun);
      if (requestKind !== 'main') {
        if (requestKind === 'extra') bridge.clearActive('extra_request_guard');
        const fb = _planForCut(normType, false);
        fb.plan.blocks = []; fb.plan.injectedIds = [];
        currentTurn = { flightId: '', requestKind: requestKind, genType: normType, parentKey: fb.parentKey, plan: fb.plan, hook0801Withdrawn: false };
        return { ok: true, status: 'isolated_' + requestKind, injectedCount: 0 };
      }
      const scope = hostEnv.getScope(), prepared = _planForCut(normType, true);
      const flight = bridge.beginFlight({ chatScope: scope, parentKey: prepared.parentKey, kind: normType, dryRun: false, isQuiet: false });
      if (!flight.ok) return { ok: false, status: 'skipped' };
      const committed = bridge.commitFlight(flight.flightId, { chatScope: scope, parentKey: prepared.parentKey, blocks: prepared.plan.blocks });
      currentTurn = {
        flightId: flight.flightId, requestKind: 'main', genType: normType, parentKey: prepared.parentKey,
        plan: prepared.plan, hook0801Withdrawn: pendingWithdrawn0801
      };
      if (committed.ok) _rememberOffer(prepared);
      pendingWithdrawn0801 = false;
      return { ok: committed.ok, status: 'committed', flightId: flight.flightId, injectedCount: committed.injectedCount, injectedIds: prepared.plan.injectedIds };
    }
    function _recordEventAudit(eventData, fullText, turn, effKind, deduped, macros) {
      const sameRef = Boolean(eventData && eventData === lastAuditEvent && audits.length > 0);
      const prev = sameRef ? audits[audits.length - 1] : null;
      const entry = _buildAuditEntry(prev ? prev.seq : (++auditSeq), fullText, turn.plan, {
        requestKind: effKind, genType: turn.genType, dedupedCount: (prev ? prev.dedupedStaticCount : 0) + deduped,
        hook0801Withdrawn: turn.hook0801Withdrawn
      }, probeConfig, macros);
      lastAuditEvent = eventData || null;
      if (sameRef) { audits[audits.length - 1] = entry; return entry; }
      return _pushAudit(entry);
    }
    function onPromptReady(eventData, extraDryRun) {
      if (!hostEnv.isOurCard() || !eventData || typeof eventData !== 'object') return null;
      const msgLists = _collectEventMessageLists(eventData), hasTools = Array.isArray(eventData.tools);
      if (!msgLists.length && !hasTools) return null;
      const isDry = Boolean(eventData.dryRun || extraDryRun), macros = _getMacros(hostEnv);
      const turn = currentTurn || { requestKind: isDry ? 'dry_run' : 'extra', genType: 'unknown', plan: _planForCut('normal', false).plan, hook0801Withdrawn: false };
      const effKind = isDry ? 'dry_run' : turn.requestKind;
      let deduped = 0;
      if (!isDry) {
        for (let i = 0; i < msgLists.length; i++) deduped += _sanitizeOutgoingMessages(msgLists[i], turn.plan, effKind === 'extra', macros);
        if (hasTools) deduped += _sanitizeToolsInPlace(eventData.tools, turn.plan, effKind === 'extra', macros);
      }
      return _recordEventAudit(eventData, _collectPromptAuditText(msgLists, eventData.tools), turn, effKind, deduped, macros);
    }
    function onTextPromptReady(eventData) {
      if (!hostEnv.isOurCard() || !eventData || typeof eventData.prompt !== 'string') return null;
      const isDry = Boolean(eventData.dryRun), macros = _getMacros(hostEnv);
      const turn = currentTurn || { requestKind: isDry ? 'dry_run' : 'extra', genType: 'unknown', plan: _planForCut('normal', false).plan, hook0801Withdrawn: false };
      const effKind = isDry ? 'dry_run' : turn.requestKind;
      let deduped = 0;
      if (!isDry) {
        const cleaned = _sanitizeCombinedPromptText(eventData.prompt, turn.plan, macros);
        eventData.prompt = cleaned.prompt; deduped = cleaned.dedupedCount;
      }
      return _recordEventAudit(eventData, eventData.prompt, turn, effKind, deduped, macros);
    }
    function inspectPayload(rawPayload, meta) {
      const info = (meta && typeof meta === 'object') ? meta : {}, plan = _planForCut(info.genType || 'quiet', false).plan;
      plan.blocks = []; plan.injectedIds = [];
      let text = typeof rawPayload === 'string' ? rawPayload : (Array.isArray(rawPayload) ? rawPayload.map(_extractMessageText).join('\n') : JSON.stringify(rawPayload || {}));
      return _pushAudit(_buildAuditEntry(++auditSeq, text, plan, {
        requestKind: info.requestKind || 'extra', genType: info.genType || 'subrequest', dedupedCount: 0, hook0801Withdrawn: false
      }, probeConfig, _getMacros(hostEnv)));
    }
    function reset(reason) {
      const res = bridge.clearActive(reason || 'reset');
      currentTurn = null; lastAuditEvent = null; _clearHooks();
      if (reason === 'chat_changed' || reason === 'resume_imported' || reason === 'stop') _resetPov();
      return res;
    }
    return {
      stageTurnHooks: stageTurnHooks, configureProbe: configureProbe, onMessageSent: onMessageSent,
      onGenerationStarted: onGenerationStarted, onPromptReady: onPromptReady, onTextPromptReady: onTextPromptReady,
      onGenerationStopped: function () { return reset('generation_stopped'); },
      onGenerationEnded: function () { return reset('generation_ended'); },
      inspectPayload: inspectPayload,
      getPromptAudits: function () { return audits.map(function (a) { return JSON.parse(JSON.stringify(a)); }); },
      clearAudits: function () { audits.length = 0; lastAuditEvent = null; },
      getInjectionSnapshot: bridge.getActiveSnapshot,
      getPovState: function () { return Object.assign({}, povState); },
      getPack: _getPack, reset: reset
    };
  }

  NS.guard = Object.freeze({ createRequestGuard: createRequestGuard });
})(typeof globalThis !== 'undefined' ? globalThis : this);
