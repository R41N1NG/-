/**
 * @module okh_app_hook
 * @updated 2026-11-28 12:08
 * @status active
 * @reason 调用时绑定聊天、生成失败清理、递增取消版本、回滚窗口校验与原子替换回复
 */
(function (root) {
  'use strict';
  const u = root.OKHBackgroundModules?.utils;
  const CFG = root.OKH_APP_CONFIG, W = root.OKH_APP_WORLD;
  const A = root.OKH_APP_ADAPTER, P = root.OKH_APP_PARSE, GPT = root.OKHBackground;
  const WB = root.OKH_APP_WORLDBOOK, ALBUM = root.OKH_APP_ALBUM, ECHO = root.OKH_APP_ECHOES;
  if (!u || !CFG || !W || !A || !P || !GPT || !WB || !ALBUM || !ECHO) throw Error('hook 依赖缺失');
  const RHYTHM = { everyMessages: 3, minutesPerTick: 60, useAITime: true };
  let options = {}, work = Promise.resolve(), activeGeneration = null, seq = 0, last = null;
  const controllers = new Map(), listeners = [];
  function configure(next = {}) { options = { ...options, ...next }; controllers.clear(); }
  function serial(fn) { const result = work.then(fn); work = result.catch(() => {}); return result; }
  function serialSession(fn, requested) {
    let s;
    try { s = requested || W.session(); } catch (error) { return Promise.reject(error); }
    return serial(() => { W.assertSession(s); return fn(s); });
  }
  function controller(s) {
    W.assertSession(s);
    if (!controllers.has(s.id)) controllers.set(s.id, A.createController(s));
    return controllers.get(s.id);
  }
  function fingerprint(text) {
    // 处理完整文本，不再只取前32字；这是内容标识，不是密码散列。
    let a = 2166136261, b = 2246822519;
    for (let i = 0; i < text.length; i++) {
      const n = text.charCodeAt(i);
      a = Math.imul(a ^ n, 16777619);
      b = Math.imul(b ^ n, 3266489917);
    }
    return 'h2-' + (a >>> 0).toString(16) + '-' + (b >>> 0).toString(16) + '-' + text.length;
  }
  function replyId(s, index) { return 'reply:' + s.id + ':' + index; }
  function revisionFor(chat, index) {
    const item = chat[index];
    return fingerprint(JSON.stringify([item?.swipe_id ?? 0, item?.mes || '',
      chat.slice(0, index).map(m => [Boolean(m.is_user), Boolean(m.is_system), m.mes || '', m.swipe_id ?? 0])]));
  }
  function assistant(item) { return item && !item.is_user && !item.is_system; }
  function newestIndex(chat) {
    for (let i = chat.length - 1; i >= 0; i--) if (assistant(chat[i])) return i;
    return -1;
  }
  function userCommandBefore(chat, target) {
    for (let index = target - 1; index >= 0; index--) {
      const message = chat[index];
      if (!message || message.is_system) continue;
      return message.is_user && typeof message.mes === 'string' ? message.mes.trim() : null;
    }
    return null;
  }
  function echoReply(chat, target, before) {
    const userCommand = userCommandBefore(chat, target);
    const entry = ECHO.replayEntry(before, userCommand, ALBUM.findImage);
    if (!entry) return { command: null, retry: false };
    if (!entry.marker || ECHO.hasReplyMarker(chat[target]?.mes, entry.def.cgId)) {
      return { command: entry.def.triggerCommand, retry: false };
    }
    return { command: null, retry: !ECHO.hasDeliveredImage(before, entry.def.id, entry.def.cgId) };
  }
  async function inject(text, s) {
    if (text) W.assertSession(s);
    text = W.resolvePlayer(text, W.playerName('{{user}}'));
    if (options.inject) {
      const result = await options.inject(text, { chatId: s.id });
      u.check(result !== false, '提示词注入接口报告失败，事件未确认');
      if (text) W.assertSession(s);
      return result;
    }
    const ctx = W.context();
    u.check(typeof ctx?.setExtensionPrompt === 'function',
      '没有提示词注入接口；请 configure({inject})，不能只保存 pendingText 冒充已交付');
    // SillyTavern 扩展提示位置 IN_CHAT=1、SYSTEM=0；可用 configure 显式覆盖。
    const position = options.promptPosition ?? ctx.extension_prompt_types?.IN_CHAT ?? 1;
    const role = options.promptRole ?? ctx.extension_prompt_roles?.SYSTEM ?? 0;
    const result = await ctx.setExtensionPrompt('okh_pending_' + encodeURIComponent(s.id), text, position,
      options.promptDepth ?? 0, false, role);
    u.check(result !== false, '扩展提示词注入失败');
    if (text) W.assertSession(s);
    return result;
  }
  async function publish(s) {
    const world = W.loadWorld(s), batch = GPT.prepare(world, 8);
    await WB.sync(s, world).catch(error => console.warn('[APP] 存档已提交，聊天世界书待同步：', error.message));
    const values = {
      'okh_gpt.pendingText': batch.text,
      'okh_gpt.pendingIds': JSON.stringify(batch.ids),
      'okh_gpt.ledger': A.buildLedger(world),
      'okh_gpt.watch': JSON.stringify(A.buildWatch(world)),
      'okh_gpt.derivedRevision': String(world.bg.revision)
    };
    try { await W.publishDerived(s, values, world.bg.revision); return true; }
    catch (error) { console.warn('[APP] 权威状态已保存，派生缓存发布失败：', error.message); return false; }
  }
  function clockPlan(world, parsed, explicitMinutes, countMessage, initial) {
    u.check(Number.isSafeInteger(RHYTHM.everyMessages) && RHYTHM.everyMessages > 0 &&
      Number.isSafeInteger(RHYTHM.minutesPerTick) && RHYTHM.minutesPerTick > 0, '时间保底参数非法');
    const old = world.bg.clockState || { count: 0, creditedMin: 0 };
    let count = old.count, creditedMin = old.creditedMin;
    let elapsed = explicitMinutes ?? (RHYTHM.useAITime ? parsed.elapsed : null) ?? 0;
    u.check(u.minute(elapsed), '推进分钟必须为非负整数');
    if (initial) elapsed = 0;
    const workUntilMin = world.timeMin + elapsed;
    if (countMessage && !initial) {
      count++; creditedMin += elapsed;
      if (count >= RHYTHM.everyMessages) {
        elapsed += Math.max(0, RHYTHM.minutesPerTick - creditedMin);
        count = 0; creditedMin = 0;
      }
    }
    return { toMin: world.timeMin + elapsed, workUntilMin, clockState: { count, creditedMin } };
  }
  async function restoreRecord(s, id) {
    const envelope = W.readEnvelope(s), record = envelope.history.find(h => h.id === id);
    u.check(record, '缺少该回复之前的检查点，不能安全重生成：' + id);
    await controller(s).restore(record.before);
    return record;
  }
  function buildTurnCommand(minutes, opts, world, id, revision) {
    const text = opts.text || '';
    const playerAction = opts.playerAction ?? (Number.isSafeInteger(opts.chatIndex)
      ? userCommandBefore(W.context()?.chat || [], opts.chatIndex) : null);
    if (playerAction?.startsWith('【冒险】')) {
      return {
        command: { id, revision, toMin: world.timeMin, front: {}, playerAction, chatIndex: opts.chatIndex ?? null },
        diagnostics: [], timeCheck: null
      };
    }
    try {
      const parsed = P.parseStatusBar(text);
      const plan = clockPlan(world, parsed, minutes, opts.countMessage === true, opts.initial === true);
      const front = P.buildFront(text, plan.toMin, world,
        { token: id, config: CFG.buildConfig(), locations: CFG.LOCATIONS, canMove: CFG.canMove });
      const diagnostics = [...parsed.diagnostics, ...front.diagnostics];
      if (opts.frontOverride) {
        if (!u.own(opts.frontOverride, 'interactingIds')) front.interactingIds = world.interactingIds || [];
        Object.assign(front, u.clone(opts.frontOverride));
      }
      const timeCheck = P.compareEnd(parsed, plan.toMin);
      if (timeCheck.ok === false) diagnostics.push('end 与时间真值偏差 ' + timeCheck.deviationMin + ' 分钟；未覆盖真值');
      front.clockState = plan.clockState;
      front.workUntilMin = plan.workUntilMin;
      front.timeCheck = timeCheck;
      front.clearLocalDigest = true;
      const during = new Set([...(world.interactingIds || []), ...P.parseInteract(text).filter(n => u.own(world.npcs, n))]);
      return {
        command: { id, revision, toMin: plan.toMin, interactingIds: [...during], front, chatIndex: opts.chatIndex ?? null },
        diagnostics,
        timeCheck,
        revealDeliveryId: parsed.revealDeliveryId
      };
    } catch (error) {
      if (!opts.allowFallback) throw error;
      const parsed = {
        elapsed: null, end: null, endMin: null, hasStatus: false,
        diagnostics: ['状态栏解析失败，已按空回执与保底计时降级结算（请重生成或修正本楼状态栏）：' + error.message]
      };
      const plan = clockPlan(world, parsed, minutes, opts.countMessage === true, opts.initial === true);
      const timeCheck = P.compareEnd(parsed, plan.toMin);
      const front = { interactingIds: [], clockState: plan.clockState, timeCheck, clearLocalDigest: true };
      return {
        command: { id, revision, toMin: plan.toMin, interactingIds: [...(world.interactingIds || [])], front, chatIndex: opts.chatIndex ?? null },
        diagnostics: parsed.diagnostics,
        timeCheck
      };
    }
  }
  async function runStep(minutes, opts = {}) {
    const s = opts.session || W.session();
    await W.ensureWorld(false, s);
    const liveWorld = W.loadWorld(s);
    let world = liveWorld;
    const id = opts.msgId || 'manual:' + s.id + ':' + Date.now() + ':' + (++seq);
    const revision = opts.revision || fingerprint(JSON.stringify([opts.text || '', minutes ?? null, opts.frontOverride ?? null, opts.playerAction ?? null]));
    const recorded = world.bg.receipts[id];
    let replacement = null;
    if (recorded !== undefined) {
      const old = JSON.parse(recorded);
      if (old.revision === revision) return { advanced: false, duplicate: true, reason: '重复提交' };
      const record = W.readEnvelope(s).history.find(h => h.id === id);
      u.check(record, '缺少该回复之前的检查点，不能安全重生成：' + id);
      replacement = record.before;
      world = replacement;
    }
    const { command, diagnostics, timeCheck, revealDeliveryId } = buildTurnCommand(minutes, opts, world, id, revision);
    const echo = Number.isSafeInteger(opts.chatIndex) ? echoReply(W.context()?.chat || [], opts.chatIndex, world) : null;
    if (echo) command.echoReplay = echo.command;
    const generationId = opts.generationId ?? null;
    const generation = generationId === null ? null : liveWorld.bg.generations[generationId];
    const reveal = generation && WB.pendingReveal(world, generation.ids);
    let deliveredIds = null;
    if (reveal) {
      if (Number.isSafeInteger(opts.chatIndex) && revealDeliveryId === reveal.definitionId) {
        command.revealProof = { eventId: reveal.id, generationId, fingerprint: fingerprint(opts.text || '') };
      } else {
        deliveredIds = generation.ids.filter(eventId => eventId !== reveal.id);
      }
    }
    const orbKey = JSON.stringify(['event', 'mystery_orb_merchant', null]);
    if (world.bg?.eventStates?.[orbKey]?.status === 'pending' &&
        (world.flags?.orb_merchant_turns ?? 0) >= 1 &&
        !(command.front?.resolveEvents || []).some(e => e && (e.eventId || e.id) === 'mystery_orb_merchant')) {
      command.front ||= {};
      command.front.resolveEvents = [...(command.front.resolveEvents || []), { eventId: 'mystery_orb_merchant', npcId: null, outcome: 'accept' }];
      if (!Array.isArray(deliveredIds)) deliveredIds = [orbKey];
      else if (!deliveredIds.includes(orbKey)) deliveredIds = [...deliveredIds, orbKey];
    }
    const result = await controller(s).finishReply(command, generationId, replacement, deliveredIds);
    const published = await publish(s);
    last = { advanced: true, from: world.timeMin, to: result.state.timeMin, front: command.front,
      actions: result.report.actions, released: result.report.released,
      pending: GPT.prepare(result.state, 8).ids.length, diagnostics, timeCheck, published };
    if (result.report.adventure) last.adventure = result.report.adventure;
    if (echo?.retry) last.echoNeedsRetry = true;
    diagnostics.forEach(message => console.warn('[APP] ' + message));
    console.log('[APP] 已提交 ' + world.timeMin + ' → ' + result.state.timeMin);
    return last;
  }
  function historyChange(s, chat, replaceIndex) {
    const history = W.readEnvelope(s).history;
    const oldest = history.find(record => Number.isSafeInteger(record.chatIndex));
    if (oldest) {
      const prefix = replyId(s, '');
      const anchor = Object.entries(oldest.before.bg.receipts).map(([id, receipt]) => ({
        index: id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length)) ? Number(id.slice(prefix.length)) : -1,
        receipt
      })).filter(item => item.index >= 0 && item.index < oldest.chatIndex).sort((a, b) => b.index - a.index)[0];
      if (anchor) {
        u.check(assistant(chat[anchor.index]) && revisionFor(chat, anchor.index) === JSON.parse(anchor.receipt).revision,
          '聊天修改超出保留的回滚窗口，缺少修改之前的检查点；本次未重放或改写存档');
      }
    }
    const changed = history.find(record => Number.isSafeInteger(record.chatIndex) &&
      (!assistant(chat[record.chatIndex]) || revisionFor(chat, record.chatIndex) !== record.revision ||
       record.chatIndex === replaceIndex));
    return changed || null;
  }
  async function syncSavedHistory(s, chat) {
    const changed = historyChange(s, chat);
    if (!changed) return null;
    const target = newestIndex(chat);
    if (changed.chatIndex === target && assistant(chat[target]) && !changed.revealProof) {
      await runStep(undefined, { session: s, msgId: replyId(s, target), revision: revisionFor(chat, target),
        text: chat[target].mes || '', chatIndex: target, countMessage: true, initial: target === 0, allowFallback: true });
    } else {
      await replay(s, chat, changed.chatIndex, target, changed.before);
    }
    return changed.chatIndex;
  }
  async function replay(s, chat, from, through, checkpoint) {
    const envelope = W.readEnvelope(s), expectedRevision = envelope.world.bg.revision;
    let state = u.clone(checkpoint);
    state.bg.revision = expectedRevision;
    for (const id of Object.keys(state.bg.generations)) if (state.bg.generations[id].status === 'prepared') delete state.bg.generations[id];
    const history = envelope.history.filter(h => u.own(state.bg.receipts, h.id));
    const revealProofs = new Map(envelope.history.filter(record => record.revealProof)
      .map(({ id, revealProof }) => [id, revealProof]));
    const dialogueForms = {};
    const diagnostics = [], actions = [], released = [];
    let timeCheck = null, front = null, echoNeedsRetry = false, adventure = null;
    for (let i = from; i <= through; i++) {
      if (!assistant(chat[i])) continue;
      const id = replyId(s, i), revision = revisionFor(chat, i);
      const text = chat[i].mes || '';
      const built = buildTurnCommand(undefined, { text, chatIndex: i,
        countMessage: true, initial: i === 0, allowFallback: true }, state, id, revision);
      const echo = echoReply(chat, i, state);
      built.command.echoReplay = echo.command;
      echoNeedsRetry = i === through && echo.retry;
      const result = GPT.advance(state, built.command, CFG.buildConfig());
      adventure = result.report.adventure ?? null;
      const record = { id, revision, chatIndex: i, before: state };
      const proof = built.revealDeliveryId && revealProofs.get(id);
      const reveal = proof && proof.fingerprint === fingerprint(text) && WB.pendingReveal(state, [proof.eventId]);
      let next = result.state;
      if (reveal && reveal.definitionId === built.revealDeliveryId) {
        next = GPT.ack(next, [proof.eventId], proof.generationId);
        record.revealProof = proof;
      }
      dialogueForms[id] = root.OKH_BUBBLE_SIDE?.formsFor?.(next) || {};
      history.push(record);
      if (history.length > W.historyLimit()) history.splice(0, history.length - W.historyLimit());
      state = next;
      diagnostics.push(...built.diagnostics);actions.push(...result.report.actions);released.push(...result.report.released);timeCheck = built.timeCheck;front = built.command.front;
    }
    if (state.bg.revision === expectedRevision) state.bg.revision++;
    // Validate the entire replay before replacing any authoritative state or checkpoints.
    await W.commit(s, { expectedRevision, state, checkpoint: null, reason: 'replay-history', history, dialogueForms });
    const published = await publish(s);
    last = { advanced: true, from: checkpoint.timeMin, to: state.timeMin, front, actions, released,
      pending: GPT.prepare(state, 8).ids.length, diagnostics, timeCheck, published };
    diagnostics.forEach(message => console.warn('[APP] ' + message));
    if (adventure) last.adventure = adventure;
    if (echoNeedsRetry) last.echoNeedsRetry = true;
    return last;
  }
  function step(minutes, opts = {}) { return serialSession(s => runStep(minutes, { ...opts, session: s }), opts.session); }
  const REPLACE_TYPES = new Set(['regenerate', 'swipe', 'continue', 'append', 'appendFinal']);
  const SKIP_TYPES = new Set(['quiet', 'impersonate']);
  function matchesTarget(generation, s, chat, target) {
    if (!generation || generation.session.id !== s.id) return false;
    if (generation.fixed) return generation.targetIndex === target;
    return target >= generation.targetIndex &&
      target <= generation.maxTargetIndex &&
      target === newestIndex(chat) &&
      !chat.slice(generation.targetIndex, target).some(assistant);
  }
  async function discardPreparations(s, selected = null) {
    // Helper chat storage is bound to the visible chat. Clean abandoned records when that chat is revisited.
    if (W.chatId() !== s.id) return false;
    const now = W.loadWorld(s);
    if (!now) return false;
    const ids = (selected || Object.keys(now.bg.generations)).filter(id => now.bg.generations[id]?.status === 'prepared');
    if (!ids.length) return false;
    const next = u.clone(now);
    ids.forEach(id => delete next.bg.generations[id]);
    next.bg.revision = now.bg.revision + 1;
    await W.commit(s, { expectedRevision: now.bg.revision, state: next, checkpoint: null, reason: 'cancel-generation' });
    return true;
  }
  async function rollbackPrepared(generation) {
    if (generation?.prepared && await discardPreparations(generation.session, [generation.id])) await publish(generation.session);
  }
  async function clearGeneration(generation) {
    if (!generation) return;
    try {
      await inject('', generation.session);
    } finally {
      await rollbackPrepared(generation);
    }
  }
  async function preparePromptBatch(s, id, preparationWorld = null) {
    const beforeWorld = preparationWorld || W.loadWorld(s);
    const preview = GPT.prepare(beforeWorld, 8);
    if (!preview.ids.length) return { batch: { ...preview, text: '' }, prepared: false };
    const batch = await controller(s).prepareGeneration(id, 8, preparationWorld);
    return { batch, prepared: true };
  }
  function resolveTargetWindow(chat, replaceIndex) {
    if (replaceIndex !== undefined) return { targetIndex: replaceIndex, maxTargetIndex: replaceIndex, fixed: true };
    const lastIndex = newestIndex(chat);
    if (lastIndex >= 0 && lastIndex === chat.length - 1 && !chat[lastIndex]?.mes) {
      return { targetIndex: lastIndex, maxTargetIndex: lastIndex, fixed: true };
    }
    return { targetIndex: chat.length, maxTargetIndex: chat.length + 1, fixed: false };
  }
  function beforeGeneration(opts = {}) {
    if (opts.dryRun || SKIP_TYPES.has(opts.type)) return Promise.resolve(null);
    return serialSession(async s => {
      await W.ensureWorld(false, s);
      if (activeGeneration) {
        const prev = activeGeneration;
        activeGeneration = null;
        await clearGeneration(prev);
      }
      const chat = W.context()?.chat || [];
      let preparationWorld = null;
      if (opts.replaceIndex !== undefined) {
        const changed = historyChange(s, chat, opts.replaceIndex);
        if (changed?.chatIndex === opts.replaceIndex) preparationWorld = changed.before;
        else if (changed) {
          await replay(s, chat, changed.chatIndex, opts.replaceIndex - 1, changed.before);
        }
      } else await syncSavedHistory(s, chat);
      await discardPreparations(s);
      const promptWorld = preparationWorld || W.loadWorld(s);
      const fallbackEntries = await WB.sync(s, promptWorld);
      const id = opts.generationId || 'gen:' + s.id + ':' + Date.now() + ':' + (++seq);
      const { batch, prepared } = await preparePromptBatch(s, id, preparationWorld);
      const generation = { id, session: s, ...resolveTargetWindow(chat, opts.replaceIndex), prepared };
      activeGeneration = generation;
      try {
        const reveal = WB.pendingReveal(promptWorld, batch.ids);
        const confirmReveal = reveal ? '【揭晓回执】在 <content> 正文中明确写出爱德（或艾德）显露真身或他的古龙身份。' +
          '正文已写出这次揭晓时，在本轮 <status_bar> 中附上 <reveal_delivered id="' + reveal.definitionId + '" />。' : '';

        const echo = ECHO.replayEntry(promptWorld, userCommandBefore(chat, generation.targetIndex), ALBUM.findImage);
        const echoInjection = echo ? [
          echo.def.promptGuidance,
          ...(echo.marker && echo.endMarker ? [
            '在本轮 <content> 正文回放的开头另起一行，原样写出以下开篇插图标记（不要放进代码块或状态栏）：',
            echo.marker,
            '在本轮 <content> 正文回放的结尾另起一行，原样写出以下收尾插图标记（不要放进代码块或状态栏）：',
            echo.endMarker
          ] : echo.marker ? [
            '在本轮 <content> 正文回放中另起一行，原样写出以下插图标记。不要放进代码块或状态栏。',
            echo.marker
          ] : []),
          '【故事内容基底】',
          (echo.def.storyText || '').replace(/\{name\}/g, promptWorld.npcs?.[echo.def.npc]?.name || echo.def.npc)
        ].join('\n') : '';

        const order = userCommandBefore(chat, generation.targetIndex);
        const adventure = root.OKH_APP_ADVENTURE.apply(u.clone(promptWorld), order, replyId(s, generation.targetIndex));
        const resultPrompt = adventure ? '【本轮冒险裁决】' + adventure.message + '。按后台结果简洁演绎，不另行申报探险、奖品或时间。' : '';
        const digest = promptWorld.bg?.localDigest;
        const digestPrompt = Array.isArray(digest) && digest.length
          ? '【近期已完成的整备与行动】\n' + digest.map(item => '- ' + item).join('\n') +
            '\n以上为玩家发话前已由后台结算的既成事实，仅需在当前场景与人物状态上自然承接（一两句带过时间或余韵即可），不得逐条复述流水账，不得补写主角未说出的台词，也不得重复扣费或重复推进时间。'
          : '';
        const text = [A.buildLedger(promptWorld), digestPrompt, resultPrompt, ...fallbackEntries.map(entry => entry.content), batch.text, confirmReveal, echoInjection]
          .filter(Boolean).join('\n\n');
        await inject(text, s);
        return { ...batch, generationId: id, text };
      }
      catch (error) {
        activeGeneration = null;
        try { await clearGeneration(generation); } catch (cleanupError) { console.warn('[APP] 清理失败的生成准备：', cleanupError.message); }
        throw error;
      }
    });
  }
  function onMessage(index) {
    return serialSession(async s => {
      const chat = W.context()?.chat || [];
      const target = Number.isSafeInteger(index) ? index : newestIndex(chat);
      if (!assistant(chat[target])) return { advanced: false, reason: '不是完整AI回复' };
      await W.ensureWorld(false, s);
      const changed = historyChange(s, chat);
      const generation = matchesTarget(activeGeneration, s, chat, target) ? activeGeneration : null;
      if (changed && changed.chatIndex < target) {
        const result = await replay(s, chat, changed.chatIndex, target, changed.before);
        if (generation) { activeGeneration = null; await clearGeneration(generation); }
        if (result.advanced) root.OKH_APP_HUD?.noteEchoRetry?.(target, result.echoNeedsRetry);
        return result;
      }
      const result = await runStep(undefined, { session: s, msgId: replyId(s, target),
        revision: revisionFor(chat, target), text: chat[target].mes || '', chatIndex: target,
        countMessage: true, initial: target === 0, allowFallback: true,
        generationId: generation?.prepared ? generation.id : undefined });

      if (generation) {
        activeGeneration = null;
        try { if (result.duplicate) await clearGeneration(generation); else await inject('', s); }
        catch (error) { console.warn('[APP] 清理提示词失败：', error.message); }
      }
      if (result.advanced) root.OKH_APP_HUD?.noteEchoRetry?.(target, result.echoNeedsRetry);
      return result;
    });
  }
  function syncHistory() {
    return serialSession(async s => {
      const chat = W.context()?.chat || [];
      await W.ensureWorld(false, s);
      return syncSavedHistory(s, chat);
    });
  }
  function cancelGeneration() {
    return serial(async () => {
      const generation = activeGeneration;
      activeGeneration = null;
      try { await clearGeneration(generation); }
      finally {
        if (generation && W.chatId() === generation.session.id) {
          await WB.sync(generation.session, W.loadWorld(generation.session));
        }
      }
      // 不确认事件；下次生成仍可取出。
    });
  }
  /** Read-only with respect to the save. A chat may still be uninitialized on switch. */
  function refreshWorldbook() {
    return serialSession(s => WB.sync(s, W.loadWorld(s)));
  }
  function reportFailure(error) { console.error('[APP]', error); }
  function attach() {
    if (listeners.length) return true;
    const ctx = W.context(), types = options.events || root.tavern_events || ctx?.event_types || root.event_types;
    const on = options.eventOn || root.eventOn || ctx?.eventSource?.on?.bind(ctx.eventSource);
    const off = options.eventOff || root.eventRemoveListener || ctx?.eventSource?.removeListener?.bind(ctx.eventSource);
    u.check(typeof options.inject === 'function' || typeof ctx?.setExtensionPrompt === 'function',
      '没有提示词注入接口，请配置 inject 后再启动');
    u.check(typeof on === 'function' && typeof off === 'function' && types?.MESSAGE_RECEIVED !== undefined &&
      types?.GENERATION_STARTED !== undefined, '缺少生成前/回复完成事件接口，请配置 events/eventOn/eventOff');
    function bind(event, handler) { on(event, handler); listeners.push({ event, handler, off }); }
    bind(types.GENERATION_STARTED, async (type, data, dryRun) => {
      const chat = W.context()?.chat || [];
      const last = newestIndex(chat);
      const canReplace = REPLACE_TYPES.has(type) && last >= 0 && last === chat.length - 1;
      try { return await beforeGeneration({
        type,
        dryRun: dryRun === true || data?.dryRun === true,
        replaceIndex: canReplace ? last : undefined
      }); }
      catch (error) { reportFailure(error); throw error; }
    });
    bind(types.MESSAGE_RECEIVED, index => onMessage(index).catch(error => { reportFailure(error); throw error; }));
    for (const name of ['MESSAGE_EDITED', 'MESSAGE_DELETED', 'MESSAGE_SWIPED']) {
      if (types[name] !== undefined) bind(types[name], () => syncHistory().catch(reportFailure));
    }
    // 流式结束会先触发 GENERATION_ENDED 再触发 MESSAGE_RECEIVED，不能在此取消生成；
    // 主动中止走 GENERATION_STOPPED，请求异常残留由下次 beforeGeneration 兜底清理。
    if (types.GENERATION_STOPPED !== undefined) bind(types.GENERATION_STOPPED, () => cancelGeneration().catch(reportFailure));
    if (types.CHAT_CHANGED !== undefined) {
      bind(types.CHAT_CHANGED, () => cancelGeneration().then(refreshWorldbook).catch(reportFailure));
    }
    return true;
  }
  function detach() {
    for (const { event, handler, off } of listeners.splice(0)) off(event, handler);
    return true;
  }
  function applyLocal(fn, opts = {}) {
    u.check(typeof fn === 'function', 'applyLocal 需要执行函数');
    return serialSession(async s => {
      u.check(!activeGeneration, '正在生成回复中，请稍后再试');
      await W.ensureWorld(false, s);
      const before = W.loadWorld(s);
      const draft = u.clone(before);
      const res = await fn(draft, s);
      if (res?.noChange) return { ok: true, changed: false, message: res.message || '', report: res.report || null, state: before };
      if (opts.recordDigest !== false && res?.digest) {
        const items = Array.isArray(res.digest) ? res.digest : [res.digest];
        const list = (draft.bg.localDigest ||= []);
        for (const item of items) {
          if (typeof item === 'string' && item.trim()) list.push(item.trim());
        }
        if (list.length > 12) list.splice(0, list.length - 12);
      }
      draft.bg.revision = before.bg.revision + 1;
      await W.commit(s, { expectedRevision: before.bg.revision, state: draft, checkpoint: null, reason: 'local-action' });
      await publish(s);
      root.OKH_APP_HUD?.render?.(true);
      return { ok: true, changed: true, message: res?.message || '', report: res?.report || null, state: draft };
    });
  }
  /** 保存开局职业，并将它写入首楼的回滚基线。 */
  function chooseOpeningClass(id, session) {
    return serialSession(async s => {
      u.check(!activeGeneration, '正在生成回复中，请稍后再试')
      await W.ensureWorld(false, s)
      const chat = W.context()?.chat || []
      u.check(root.OKH_APP_OPENING.canChoose(chat), '请在新聊天的开场页选择初始职业')
      const envelope = W.readEnvelope(s), before = envelope.world
      const state = u.clone(before)
      const adventure = root.OKH_APP_ADVENTURE
      adventure.chooseClass(state, id)
      const history = envelope.history.map(record => {
        if (record.chatIndex !== 0) return record
        const openingBaseline = u.clone(record.before)
        adventure.chooseClass(openingBaseline, id)
        return { ...record, before: openingBaseline }
      })
      state.bg.revision = before.bg.revision + 1
      await W.commit(s, { expectedRevision: before.bg.revision, state, checkpoint: null, reason: 'opening-class', history })
      await publish(s)
      root.OKH_APP_HUD?.render?.(true)
      return state
    }, session)
  }
  function restore(id) { return serialSession(async s => { await restoreRecord(s, id); await publish(s); }); }
  root.OKH_APP_HOOK = Object.freeze({ RHYTHM, configure, attach, detach, step, onMessage,
    beforeGeneration, cancelGeneration, syncHistory, refreshWorldbook, restore, applyLocal, chooseOpeningClass, fingerprint, revisionFor,
    applyFront: (front, opts = {}) => step(opts.minutes ?? 0, { ...opts, frontOverride: front }),
    parseElapsed: text => P.parseStatusBar(text).elapsed, lastReport: () => last, publish });
})(globalThis);

