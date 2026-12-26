/**
 * @module      sm_lore
 * @updated     2026-12-25 21:00
 * @status      active
 * @reason      1.1.0 接入 sm_flow 档案摘记、items/diary/阶段推进/心声与灵感开关提示，并在 sanitizeMessageText 剥离全历史 okh_sparks 与 >=4 远期 okh_whisper
 * @deps        sm_schema, sm_crystal, sm_memory, sm_economy, sm_diary, sm_events, sm_story, sm_flow
 * @provides    { STATUS_BAR_PRUNE_MIN_DEPTH, decodeSealedPack, matchLoreKey, sanitizeMessageText, sanitizePromptHistory, resolveEffectiveRealm, evaluateDynamicGate, resolveActivePool, selectScannedEntries, buildTurnLedgerPrompt, planTurnInjection }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  const SEAL_PREFIX = 'okh_sp1:';
  // 0x6f6b6834 = 与构建期 build_sealed_pack.cjs 严格对齐的流掩码种子
  const STREAM_SEED = 0x6f6b6834;
  // 6 = 规范02 v3.0 §1.3 远期历史回执对外自动裁剪深度阈值；4 = 远期隐藏心声裁剪深度阈值
  const STATUS_BAR_PRUNE_MIN_DEPTH = 6;
  const WHISPER_PRUNE_MIN_DEPTH = 4;
  // 1.15 = 中文字符折算主流大模型 Token 的保守系数，用于 10000 预算准入核算
  const CONSERVATIVE_TOKEN_PER_CHAR = 1.15;
  const BASE64_ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  // 兼容流式中断导致未闭合的旁场块（匹配至闭合标签或单条消息末尾），杜绝半截旁场外泄
  const CUTAWAY_RE = /\x3c!--\s*cutaway:reader_only\s*--\x3e[\s\S]*?(?:\x3c!--\s*\/cutaway\s*--\x3e|$)/gi;
  const STATUS_BAR_RE = /<(?:status_bar|UpdateVariable|JSONPatch)\b[^>]*>[\s\S]*?<\/(?:status_bar|UpdateVariable|JSONPatch)\s*>/gi;
  const WHISPER_TAG_RE = /<okh_whisper\b[^>]*>[\s\S]*?(?:<\/okh_whisper\s*>|$)/gi;
  const SPARKS_TAG_RE = /<okh_sparks\b[^>]*>[\s\S]*?(?:<\/okh_sparks\s*>|$)/gi;

  function _base64ToBytes(b64) {
    const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
    const out = [];
    for (let i = 0; i < clean.length; i += 4) {
      const c0 = BASE64_ABC.indexOf(clean[i]);
      const c1 = BASE64_ABC.indexOf(clean[i + 1]);
      const c2 = clean[i + 2] === '=' ? -1 : BASE64_ABC.indexOf(clean[i + 2]);
      const c3 = clean[i + 3] === '=' ? -1 : BASE64_ABC.indexOf(clean[i + 3]);
      if (c0 < 0 || c1 < 0) break;
      const triple = (c0 << 18) | (c1 << 12) | ((c2 > 0 ? c2 : 0) << 6) | (c3 > 0 ? c3 : 0);
      out.push((triple >>> 16) & 0xff);
      if (c2 >= 0) out.push((triple >>> 8) & 0xff);
      if (c3 >= 0) out.push(triple & 0xff);
    }
    return new Uint8Array(out);
  }

  function _utf8BytesToString(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8').decode(bytes);
    }
    let str = '';
    let i = 0;
    while (i < bytes.length) {
      const b0 = bytes[i++];
      if (b0 < 0x80) {
        str += String.fromCharCode(b0);
      } else if (b0 < 0xe0) {
        str += String.fromCharCode(((b0 & 0x1f) << 6) | (bytes[i++] & 0x3f));
      } else if (b0 < 0xf0) {
        const b1 = bytes[i++];
        const b2 = bytes[i++];
        str += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
      } else {
        const cp = ((b0 & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f) - 0x10000;
        str += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      }
    }
    return str;
  }

  /**
   * 在私有内存中解码密封的动态世界书运行时数据包（非法或空输入返回 null）
   * @param {string} sealedStr
   * @returns {Object|null}
   */
  function decodeSealedPack(sealedStr) {
    if (typeof sealedStr !== 'string' || sealedStr.indexOf(SEAL_PREFIX) !== 0) return null;
    try {
      const cipher = _base64ToBytes(sealedStr.slice(SEAL_PREFIX.length));
      const plain = new Uint8Array(cipher.length);
      let s = STREAM_SEED >>> 0;
      for (let i = 0; i < cipher.length; i++) {
        s ^= (s << 13) >>> 0;
        s ^= (s >>> 17) >>> 0;
        s ^= (s << 5) >>> 0;
        s >>>= 0;
        plain[i] = cipher[i] ^ (s & 0xff);
      }
      const parsed = JSON.parse(_utf8BytesToString(plain));
      return (parsed && Array.isArray(parsed.dynamicEntries)) ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  /**
   * 对齐酒馆原生 parseRegexFromString 的单关键词匹配（支持正则键与字面子串键）
   * @param {string} key
   * @param {string} text
   * @returns {boolean}
   */
  function matchLoreKey(key, text) {
    if (typeof key !== 'string' || !key || typeof text !== 'string') return false;
    const regexMatch = /^\/([\w\W]+?)\/([gimsuy]*)$/.exec(key);
    if (regexMatch) {
      try {
        return new RegExp(regexMatch[1], regexMatch[2]).test(text);
      } catch (err) {
        return false;
      }
    }
    return text.indexOf(key) >= 0;
  }

  function _isAssistantMsg(msg) {
    return Boolean(msg && (msg.role === 'assistant' || (msg.role === undefined && msg.is_user === false)));
  }

  /**
   * 清洗单条对外发送消息正文（剥除未转述的旁场块；仅对助手历史楼剥离全量 okh_sparks、>=4 远期 okh_whisper 与 >=6 远期状态栏，保护 system 台账语法示例）
   * @param {string} rawText
   * @param {number} distFromEnd
   * @param {boolean} [isAssistant]
   * @returns {string}
   */
  function sanitizeMessageText(rawText, distFromEnd, isAssistant) {
    let text = String(rawText || '');
    if (text.indexOf('cutaway') >= 0) text = text.replace(CUTAWAY_RE, '');
    const scrubAsst = isAssistant !== false;
    if (scrubAsst && text.indexOf('okh_sparks') >= 0) text = text.replace(SPARKS_TAG_RE, '');
    if (scrubAsst && Number.isInteger(distFromEnd) && distFromEnd >= WHISPER_PRUNE_MIN_DEPTH && text.indexOf('okh_whisper') >= 0) {
      text = text.replace(WHISPER_TAG_RE, '');
    }
    if (scrubAsst && Number.isInteger(distFromEnd) && distFromEnd >= STATUS_BAR_PRUNE_MIN_DEPTH && text.indexOf('<') >= 0) {
      text = text.replace(STATUS_BAR_RE, '');
    }
    return text.trim();
  }

  /**
   * 清洗对外提示消息列表（跳过仅读者可见且未转述给主角的整楼旁场，剥除内嵌旁场与远期回执）
   * @param {Array<Object>} messages
   * @returns {Array<{role:string, content:string}>}
   */
  function sanitizePromptHistory(messages) {
    if (!Array.isArray(messages)) return [];
    const total = messages.length;
    const cleaned = [];
    for (let i = 0; i < total; i++) {
      const msg = messages[i];
      if (!msg || (msg.audience === 'reader_only' && !msg.relayedToUser)) continue;
      const text = sanitizeMessageText(msg.content !== undefined ? msg.content : msg.mes, total - 1 - i, _isAssistantMsg(msg));
      if (text) {
        cleaned.push({ role: msg.role || (msg.is_user ? 'user' : 'assistant'), content: text });
      }
    }
    return cleaned;
  }

  function resolveEffectiveRealm(stateSnap) {
    const st = (stateSnap && typeof stateSnap === 'object') ? stateSnap : {};
    const route = NS.schema.createInitialRouteMeta(st._route);
    if (route.closing && route.fromRealm) return route.fromRealm;
    return NS.schema.REALM_CODES.indexOf(st._realm) >= 0 ? st._realm : 'r1';
  }

  function _buildGateContext(stateSnap, turnHooks) {
    const st = (stateSnap && typeof stateSnap === 'object') ? stateSnap : {};
    const route = NS.schema.createInitialRouteMeta(st._route);
    const act = (Number.isInteger(st._act) && st._act >= 1) ? st._act : 1;
    const realm = resolveEffectiveRealm(st);
    const hooks = (turnHooks && typeof turnHooks === 'object') ? turnHooks : {};
    const isAct5Open = act === 5 && (route.phase === 'a5_open' || route.phase === '');
    return { act: act, realm: realm, route: route, hooks: hooks, isAct5Open: isAct5Open };
  }

  const GATE_PREDICATES = Object.freeze({
    g_0207: function (ctx, has) { return has('g0207_doc') || has('g0207_conf'); },
    g_r2: function (ctx) { return ctx.realm === 'r2' && ctx.act >= 2; },
    g_r2_lynn: function (ctx, has) { return ctx.realm === 'r2' && ctx.act >= 2 && has('g_lynn'); },
    g_a2_open: function (ctx) { return ctx.realm === 'r2' && ctx.act === 2 && ctx.route.phase === 'a2_init'; },
    g_a23_mem: function (ctx) { return ctx.realm === 'r2' && (ctx.act === 2 || ctx.act === 3); },
    g_a4_calm: function (ctx) { return ctx.realm === 'r1' && ctx.act === 4 && (ctx.route.phase === 'a4_calm' || ctx.route.phase === ''); },
    g_a4_wane: function (ctx) { return ctx.realm === 'r1' && ctx.act >= 4 && ctx.route.phase === 'a4_wane'; },
    g_a5_open: function (ctx) { return ctx.isAct5Open; },
    g_a5_link: function (ctx) { return ctx.act >= 5 && !ctx.isAct5Open && !ctx.route.unlinked; },
    g_a5_core: function (ctx, has) { return (ctx.act >= 5 && !ctx.isAct5Open && has('g_a5_core')) || ctx.act >= 6; },
    g_a6: function (ctx) { return ctx.act >= 6; },
    g_a6_end: function (ctx) { return ctx.act >= 6 && ctx.route.settled >= 2; },
    g_h0801: function (ctx) { return Boolean(ctx.hooks.hook0801); },
    g_h0802: function (ctx) { return Boolean(ctx.hooks.hook0802); }
  });

  function _checkGateFlag(gate, ctx) {
    const fn = GATE_PREDICATES[gate];
    if (typeof fn !== 'function') return false;
    const has = function (g) { return ctx.route.gates.indexOf(g) >= 0; };
    return Boolean(fn(ctx, has));
  }

  /**
   * 判定单条动态条目在当前分支快照下是否具备挂载资格及对应的知情裁剪文本
   */
  function evaluateDynamicGate(dyn, stateSnap, turnHooks) {
    const ctx = _buildGateContext(stateSnap, turnHooks);
    if (dyn.realm !== 'any' && dyn.realm !== ctx.realm) return { active: false };
    if (!_checkGateFlag(dyn.gate, ctx)) return { active: false };
    if (dyn.gate === 'g_0207') {
      const gates = ctx.route.gates;
      const fresh = ctx.route.freshGates;
      const docOnly = gates.indexOf('g0207_conf') < 0 && gates.indexOf('g0207_pres') < 0;
      const content = (docOnly && dyn.partialContent) ? dyn.partialContent : dyn.content;
      const forceConst = fresh.indexOf('g0207_doc') >= 0 || fresh.indexOf('g0207_conf') >= 0;
      return { active: true, content: content, forceConstant: forceConst };
    }
    return { active: true, content: dyn.content, forceConstant: false };
  }

  function _toPoolItem(entry, constantVal, ignoreBudgetVal, contentVal, fromDynamic) {
    return {
      uid: entry.uid,
      comment: entry.comment,
      keys: entry.keys,
      constant: Boolean(constantVal),
      ignoreBudget: Boolean(ignoreBudgetVal),
      depth: entry.depth,
      order: entry.order,
      isFriendship: Boolean(entry.isFriendship),
      fromDynamic: Boolean(fromDynamic),
      content: contentVal
    };
  }

  function _collectStaticPool(pack, ctx, leadAbsent, acc) {
    const leonActive = ctx.route.gates.indexOf('g_leon') >= 0;
    for (let i = 0; i < pack.staticEntries.length; i++) {
      const stEntry = pack.staticEntries[i];
      const enabledNow = stEntry.isOptLeon ? leonActive : stEntry.enabled;
      const realmOk = stEntry.realmScope === 'shared' || stEntry.realmScope === ctx.realm;
      if (enabledNow && realmOk) {
        const effConst = (stEntry.isLeadProfile && leadAbsent) ? false : stEntry.constant;
        const item = _toPoolItem(stEntry, effConst, effConst && stEntry.ignoreBudget, stEntry.content, stEntry.isOptLeon);
        acc.pool.push(item);
        if (stEntry.isOptLeon) acc.dynamicOnly.push(item);
      } else if (stEntry.enabled && !realmOk) {
        acc.suspendedStatic.push(stEntry);
      }
    }
  }

  function _collectDynamicPool(pack, stateSnap, turnHooks, leadAbsent, acc) {
    for (let j = 0; j < pack.dynamicEntries.length; j++) {
      const dyn = pack.dynamicEntries[j];
      const verdict = evaluateDynamicGate(dyn, stateSnap, turnHooks);
      if (verdict.active) {
        const baseConst = (dyn.isLeadProfile && leadAbsent) ? false : dyn.constant;
        const effConst = Boolean(verdict.forceConstant || baseConst);
        const dItem = _toPoolItem(dyn, effConst, effConst, verdict.content, true);
        acc.pool.push(dItem);
        acc.dynamicOnly.push(dItem);
      } else {
        acc.lockedDynamic.push(dyn);
      }
    }
  }

  /**
   * 计算当前分支的完整候选池（含静态与动态条目）及需拦截的未解锁特征串/异界静态块
   */
  function resolveActivePool(pack, stateSnap, turnHooks) {
    if (!pack) return { realm: 'r1', pool: [], dynamicOnly: [], suspendedStatic: [], lockedDynamic: [] };
    const ctx = _buildGateContext(stateSnap, turnHooks);
    const leadAbsent = Array.isArray(ctx.route.present) && ctx.route.present.indexOf('c1') < 0;
    const acc = { pool: [], dynamicOnly: [], suspendedStatic: [], lockedDynamic: [] };
    _collectStaticPool(pack, ctx, leadAbsent, acc);
    _collectDynamicPool(pack, stateSnap, turnHooks, leadAbsent, acc);

    return {
      realm: ctx.realm,
      act: ctx.act,
      present: ctx.route.present,
      leadAbsent: leadAbsent,
      pool: acc.pool,
      dynamicOnly: acc.dynamicOnly,
      suspendedStatic: acc.suspendedStatic,
      lockedDynamic: acc.lockedDynamic
    };
  }

  function _countHeroinesInBuffer(pack, scanBuffer, presentCodes) {
    const found = new Set(Array.isArray(presentCodes) ? presentCodes : []);
    const heroines = (pack && Array.isArray(pack.heroines)) ? pack.heroines : [];
    for (let i = 0; i < heroines.length; i++) {
      if (new RegExp(heroines[i].pattern).test(scanBuffer)) found.add(heroines[i].code);
    }
    return found.size;
  }

  function _matchesScanBuffer(pack, entry, scanBuffer, heroineCount) {
    if (entry.constant) return true;
    const keys = Array.isArray(entry.keys) ? entry.keys : [];
    let hit = false;
    for (let i = 0; i < keys.length; i++) {
      if (matchLoreKey(keys[i], scanBuffer)) { hit = true; break; }
    }
    if (!hit) return false;
    if (entry.isFriendship) {
      const friendRe = new RegExp((pack && pack.friendshipPattern) || '朋友们|姐妹');
      return friendRe.test(scanBuffer) || heroineCount >= 2;
    }
    return true;
  }

  function _extractRecentScanMessages(rawMessages, scanDepth) {
    if (!Array.isArray(rawMessages) || !rawMessages.length) return [];
    const total = rawMessages.length;
    const picked = [];
    for (let i = total - 1; i >= 0 && picked.length < scanDepth; i--) {
      const msg = rawMessages[i];
      if (!msg || (msg.audience === 'reader_only' && !msg.relayedToUser)) continue;
      const text = sanitizeMessageText(msg.content !== undefined ? msg.content : msg.mes, total - 1 - i, _isAssistantMsg(msg));
      if (text) {
        picked.unshift({ role: msg.role || (msg.is_user ? 'user' : 'assistant'), content: text });
      }
    }
    return picked;
  }

  /**
   * 对给定候选池执行非递归关键词扫描、预算准入与深度排序（对齐酒馆原生 b.order - a.order 准入）
   */
  function selectScannedEntries(pack, candidatePool, rawMessages, opts) {
    const options = (opts && typeof opts === 'object') ? opts : {};
    const scanDepth = options.scanDepth || (pack && pack.scanDepth) || 4;
    const tokenBudget = options.tokenBudget || (pack && pack.tokenBudget) || 10000;
    const promptMessages = _extractRecentScanMessages(rawMessages, scanDepth);
    const scanBuffer = promptMessages.map(function (m) { return m.content; }).join('\n');
    const heroineCount = _countHeroinesInBuffer(pack, scanBuffer, options.present);

    const matched = [];
    for (let i = 0; i < candidatePool.length; i++) {
      if (_matchesScanBuffer(pack, candidatePool[i], scanBuffer, heroineCount)) {
        matched.push(candidatePool[i]);
      }
    }
    matched.sort(function (a, b) { return b.order - a.order; });

    let usedTokens = 0;
    let budgetExceeded = false;
    const activated = [];
    for (let j = 0; j < matched.length; j++) {
      const entry = matched[j];
      const est = Math.ceil(entry.content.length * CONSERVATIVE_TOKEN_PER_CHAR);
      if (!entry.ignoreBudget && (budgetExceeded || usedTokens + est > tokenBudget)) {
        budgetExceeded = true;
        continue;
      }
      usedTokens += est;
      activated.push(entry);
    }
    activated.sort(function (a, b) { return (b.depth - a.depth) || (a.order - b.order); });

    return {
      activated: activated,
      promptMessages: promptMessages,
      scanBuffer: scanBuffer,
      estimatedTokens: usedTokens,
      budgetExceeded: budgetExceeded
    };
  }

  function _resolveProbeMarker(realm, probe) {
    if (!probe || !probe.enabled) return '';
    const marker = realm === 'r2' ? probe.r2Marker : probe.r1Marker;
    return (typeof marker === 'string' && marker.trim()) ? marker.trim() : '';
  }

  function _collectExtraSuspendedStatic(pack, resolved, activated) {
    const extra = resolved.suspendedStatic.slice();
    if (!resolved.leadAbsent || !pack) return extra;
    for (let s = 0; s < pack.staticEntries.length; s++) {
      const se = pack.staticEntries[s];
      if (se.isLeadProfile && !activated.some(function (a) { return a.uid === se.uid; })) {
        extra.push(se);
      }
    }
    return extra;
  }

  function _formatSilverHuman(silver) {
    const num = (typeof silver === 'number' && Number.isFinite(silver)) ? Math.max(0, Math.round(silver)) : 1200;
    return Math.floor(num / 100) + ' 金 ' + String(num % 100).padStart(2, '0') + ' 银（折合 ' + num + ' 银）';
  }

  function _appendOptionalLedgerLines(upper, ext) {
    const groups = [ext.recalledLines, ext.diaryLines, ext.eventLines, ext.storyLines, ext.flowUpperLines];
    for (let i = 0; i < groups.length; i++) {
      if (Array.isArray(groups[i]) && groups[i].length > 0) upper.push(groups[i].join('\n'));
    }
    if (ext.factLine) upper.push(ext.factLine);
  }

  function _buildLedgerUpperSection(st, resolvedRealm, ext) {
    const headParts = [
      '所在位置：' + (st.locationText || '霜叶谷·松林空地'),
      st.dateText ? ('日期：' + st.dateText) : '',
      '天象：' + (st.weather || '初雪微风'),
      '怀表：' + (st.watchState || '走针平稳')
    ].filter(Boolean);
    const upper = ['【当前现场台账】', headParts.join(' ｜ ')];
    if (NS.economy) {
      const ecoLines = NS.economy.buildEconomyLedgerLines(st, resolvedRealm, ext.r2EconomyLabels);
      if (ecoLines.length > 0) upper.push(ecoLines.join('\n'));
    } else if (resolvedRealm === 'r1') {
      upper.push('共同旅费：' + _formatSilverHuman(st.silver));
    }
    const todoText = (Array.isArray(st.todos) && st.todos.length) ? st.todos.join('；') : '自由行动';
    upper.push('当前行程与约定：' + todoText);
    _appendOptionalLedgerLines(upper, ext);
    return upper.join('\n');
  }

  function _buildLedgerLowerSection(resolvedRealm, ext) {
    const lower = [
      '---',
      '【期末变量同步速查（写完正文后按已发生事实选填；若本轮无下列客观变动则整块省略，严禁为凑更新快进时间或强行消费）】',
      '仅当本轮正文确已发生对应变化时，在回复最末尾附上单个 <UpdateVariable> 闭合块（只写有变动的行）：'
    ];
    if (resolvedRealm === 'r1') {
      lower.push("_.add('silver', -40); // 旅费银币增减整数（1金=100银，花销填负数，收入填正数）");
    } else if (resolvedRealm === 'r2') {
      const r2Hint = (ext.r2EconomyLabels && typeof ext.r2EconomyLabels.varHintLine === 'string' && ext.r2EconomyLabels.varHintLine.trim())
        ? ext.r2EconomyLabels.varHintLine.trim()
        : "_.add('rmb', -49); // 日常开销填负数、明确到账填正数（未实际付款或仅问价勿写）";
      lower.push(r2Hint);
    }
    lower.push(
      "_.set('locationText', '具体地点'); // 位置转移时填写",
      "_.set('dateText', '日期'); // 日期明确或推进时填写",
      "_.set('weather', '当前天象'); // 天气变化时填写",
      "_.set('activity', '一句话眼前处境'); // 阶段行动变化时填写",
      "_.add('bonds.c1', 1); // 同场关系确有起伏时填小幅整数（c1妮丝/c2伊丝娜/c3奥罗拉/c4古兰，日常±1~2）",
      "_.set('outfits.c1', '当前装束'); // 角色换装或衣着明显变化时填写（c1..c4）",
      "_.set('vitals.c1', '体感短语'); // 角色受寒、疲惫或恢复时填写（c1..c4）",
      "_.set('todos', ['当前有效约定']); // 约定新增、完成或改期时更新列表",
      "_.insert('memories', '简短长期事实'); // 许下跨场承诺、得知重要偏好/边界或完成转述时选填"
    );
    if (Array.isArray(ext.flowLowerLines) && ext.flowLowerLines.length > 0) {
      for (let i = 0; i < ext.flowLowerLines.length; i++) lower.push(ext.flowLowerLines[i]);
    }
    if (ext.probeMarker) lower.push(ext.probeMarker);
    return lower.join('\n');
  }

  /**
   * 构造遵循规范02 §1.2「上故事现场、下期末速查」物理分区的当轮台账与 MVU 变量选填契约（按场域隔离字段，零跨界词）
   * @param {Object} stateSnap
   * @param {string} resolvedRealm
   * @param {Object} [extra]
   * @returns {string}
   */
  function buildTurnLedgerPrompt(stateSnap, resolvedRealm, extra) {
    const ext = (extra && typeof extra === 'object') ? Object.assign({}, extra) : {};
    const st = (stateSnap && typeof stateSnap === 'object') ? stateSnap : NS.schema.createInitialState({});
    if (ext.flowLowerLines === undefined && NS.flow) {
      const autoFlow = NS.flow.buildFlowLedgerExtras(ext.pack || null, st, resolvedRealm, ext.eventPlan || null, ext.turnPrefs);
      ext.flowUpperLines = autoFlow.upperLines;
      ext.flowLowerLines = autoFlow.lowerLines;
    }
    return _buildLedgerUpperSection(st, resolvedRealm, ext) + '\n' + _buildLedgerLowerSection(resolvedRealm, ext);
  }

  function _resolveCrystalFactLine(injectedIds, resolvedRealm, stateSnap, scanBuffer) {
    if (resolvedRealm !== 'r1' || !NS.crystal) return '';
    const factLine = NS.crystal.buildCrystalFactPrompt(stateSnap, scanBuffer);
    if (factLine) injectedIds.push('fact_crystal');
    return factLine || '';
  }

  function _mergeEventTurnHooks(baseHooks, eventPlan) {
    const src = (baseHooks && typeof baseHooks === 'object') ? baseHooks : {};
    if (!eventPlan) return src;
    return {
      hook0801: Boolean(src.hook0801 || eventPlan.hook0801),
      hook0802: Boolean(src.hook0802 || eventPlan.hook0802)
    };
  }

  function _appendTurnContextBlocks(blocks, stateSnap, resolvedRealm, ctxInfo) {
    if (ctxInfo.includeLedger) {
      blocks.push({
        uid: 'mvu_ledger',
        depth: 1,
        role: 0,
        content: buildTurnLedgerPrompt(stateSnap, resolvedRealm, {
          factLine: ctxInfo.factLine,
          recalledLines: ctxInfo.recalledLines,
          diaryLines: ctxInfo.diaryLines,
          eventLines: ctxInfo.eventLines,
          storyLines: ctxInfo.storyLines,
          flowUpperLines: ctxInfo.flowUpperLines,
          flowLowerLines: ctxInfo.flowLowerLines,
          r2EconomyLabels: ctxInfo.r2EconomyLabels,
          probeMarker: ctxInfo.probeMarker
        })
      });
      return;
    }
    if (ctxInfo.factLine) blocks.push({ uid: 'fact_crystal', depth: 1, role: 0, content: ctxInfo.factLine });
    if (ctxInfo.probeMarker) blocks.push({ uid: 'v05_probe', depth: 1, role: 0, content: ctxInfo.probeMarker });
  }

  function _collectRecalledForTurn(stateSnap, realm, fullScan) {
    if (!NS.memory) return { recalled: [], lines: [] };
    const pMsgs = fullScan.promptMessages;
    const latestFocus = pMsgs.length > 0 ? pMsgs[pMsgs.length - 1].content : '';
    const recalled = NS.memory.recallFacts(stateSnap, {
      viewer: 'user',
      realm: realm,
      queryText: fullScan.scanBuffer,
      focusText: latestFocus
    });
    return { recalled: recalled, lines: NS.memory.formatRecalledLines(recalled, stateSnap && stateSnap.todos) };
  }

  function _collectSubsystemLedgerExtras(pack, stateSnap, resolvedRealm, eventPlan, options) {
    const flowExtras = NS.flow ? NS.flow.buildFlowLedgerExtras(pack, stateSnap, resolvedRealm, eventPlan, options.turnPrefs) : { upperLines: [], lowerLines: [] };
    return {
      diaryLines: NS.diary ? NS.diary.buildDiaryLedgerLines(stateSnap, resolvedRealm) : [],
      eventLines: (NS.events && eventPlan) ? NS.events.buildEventLedgerLines(eventPlan) : [],
      storyLines: NS.story ? NS.story.buildStoryLedgerLines(stateSnap) : [],
      flowUpperLines: flowExtras.upperLines,
      flowLowerLines: flowExtras.lowerLines,
      r2EconomyLabels: pack ? pack.r2EconomyLabels : null
    };
  }

  /**
   * 生成单次请求的最小反向注入计划（静态书在 r1 已原生生效，此处仅注入命中的动态增量与单槽近端现场台账）
   */
  function planTurnInjection(pack, stateSnap, rawMessages, opts) {
    const options = (opts && typeof opts === 'object') ? opts : {};
    const eventPlan = (NS.events && options.eventOpts) ? NS.events.selectTurnEventPlan(pack, stateSnap, options.eventOpts) : null;
    const resolved = resolveActivePool(pack, stateSnap, _mergeEventTurnHooks(options.turnHooks, eventPlan));
    const fullScan = selectScannedEntries(pack, resolved.pool, rawMessages, { present: resolved.present });
    const blocks = [], injectedIds = [];
    for (let i = 0; i < fullScan.activated.length; i++) {
      const item = fullScan.activated[i];
      if (item.fromDynamic) { blocks.push({ uid: item.uid, depth: item.depth, role: 0, content: item.content }); injectedIds.push(item.uid); }
    }
    const factLine = _resolveCrystalFactLine(injectedIds, resolved.realm, stateSnap, fullScan.scanBuffer);
    const memOut = _collectRecalledForTurn(stateSnap, resolved.realm, fullScan);
    const subExtras = _collectSubsystemLedgerExtras(pack, stateSnap, resolved.realm, eventPlan, options);
    if (eventPlan && eventPlan.candidate) injectedIds.push('ev_' + eventPlan.candidate.id);
    _appendTurnContextBlocks(blocks, stateSnap, resolved.realm, Object.assign({
      includeLedger: options.includeLedger !== false,
      factLine: factLine,
      recalledLines: memOut.lines,
      probeMarker: _resolveProbeMarker(resolved.realm, options.probe)
    }, subExtras));
    return {
      realm: resolved.realm, act: resolved.act, blocks: blocks, injectedIds: injectedIds,
      eventPlan: eventPlan, recalledMemories: memOut.recalled,
      suspendedStatic: _collectExtraSuspendedStatic(pack, resolved, fullScan.activated),
      lockedDynamic: resolved.lockedDynamic, staticEntries: pack ? pack.staticEntries : []
    };
  }

  NS.lore = Object.freeze({
    STATUS_BAR_PRUNE_MIN_DEPTH: STATUS_BAR_PRUNE_MIN_DEPTH,
    decodeSealedPack: decodeSealedPack,
    matchLoreKey: matchLoreKey,
    sanitizeMessageText: sanitizeMessageText,
    sanitizePromptHistory: sanitizePromptHistory,
    resolveEffectiveRealm: resolveEffectiveRealm,
    evaluateDynamicGate: evaluateDynamicGate,
    resolveActivePool: resolveActivePool,
    selectScannedEntries: selectScannedEntries,
    buildTurnLedgerPrompt: buildTurnLedgerPrompt,
    planTurnInjection: planTurnInjection
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
