/**
 * @module okh_app_worldbook
 * @updated 2026-12-09 09:18
 * @status active
 * @reason 支持方向 C 多角色群像卡的 activeNpcs 集体危机暂停（calmOnly）与回退模式双人以上同场匹配
 * @deps ['okh_app_world']
 * @provides { sync, isUnlocked, pendingReveal }
 */
(function (root) {
  'use strict';
  const W = root.OKH_APP_WORLD;
  const PACKS = /* __OKH_PREINJECTED_WORLDBOOK__ */ [];
  const REVEAL_IDS = new Set(PACKS.flatMap(pack => pack.afterEvents || []));
  const BOOK_PREFIX = 'OKH_Chat_Archive_';
  const entryId = entry => entry.extra?.okh_preinjected_id;
  const managedBook = name => typeof name === 'string' && name.startsWith(BOOK_PREFIX);

  function bookName(session) {
    const ctx = W.context();
    // Chat filenames can repeat across characters and may contain path characters.
    const identity = JSON.stringify([ctx?.groupId ?? ctx?.characters?.[ctx.characterId]?.avatar ?? '', session.id]);
    let a = 2166136261, b = 2246822519;
    for (let i = 0; i < identity.length; i++) {
      const code = identity.charCodeAt(i);
      a = Math.imul(a ^ code, 16777619);
      b = Math.imul(b ^ code, 3266489917);
    }
    return BOOK_PREFIX + (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
  }

  function _matchFlagItem(bag, spec) {
    const neg = spec.startsWith('!');
    const key = neg ? spec.slice(1) : spec;
    const hit = bag?.[key] === true;
    return neg ? !hit : hit;
  }

  function _matchTagItem(tags, spec) {
    const neg = spec.startsWith('!');
    const key = neg ? spec.slice(1) : spec;
    const hit = Array.isArray(tags) && tags.includes(key);
    return neg ? !hit : hit;
  }

  function _isNpcExited(npc) {
    const f = npc?.flags || {};
    return Boolean(
      f.eileen_returned_capital ||
      f.nise_fled_casino ||
      f.aurora_purged_with_baron ||
      f.isna_captured_ed ||
      (f.gulan_departed && npc?.monitored === false)
    );
  }

  function _isActiveCompanion(world, id) {
    const npc = world?.npcs?.[id];
    if (!npc || npc.alive === false || npc.monitored === false || (npc.stage ?? 0) >= 3) return false;
    const f = npc.flags || {};
    return !_isNpcExited(npc) && !f.captured_orc && !f.captured_manor && !f.eileen_captured && !f.gulan_departed;
  }

  function _isNpcInActiveCrisis(world, npc) {
    const f = npc?.flags || {};
    const st = npc?.stage ?? 0;
    const purged = Boolean(world?.flags?.baron_purged);
    if (f.captured_orc || f.captured_manor || (f.eileen_captured && !purged)) return true;
    if (npc.id === 'gulan' && (f.gulan_departed || (st >= 2 && !f.gulan_pure_bond_done && !world?.flags?.ed_revealed))) return true;
    if (npc.id === 'isna' && (f.isna_camp_distress || (st === 2 && !f.isnaMudSealCleared))) return true;
    if (npc.id === 'nise' && st >= 1 && !f.casino_debt_frozen && !f.nise_gamble_immune) return true;
    if (npc.id === 'aurora' && f.manor_service_active && !f.aurora_left_manor && !purged && st >= 1) return true;
    if (npc.id === 'cecilia' && !purged && st >= 1) return true;
    return false;
  }

  function _matchNpcRules(world, pack) {
    if (pack.activeNpcs) {
      if (!pack.activeNpcs.every(id => _isActiveCompanion(world, id))) return false;
      if (pack.calmOnly === true && pack.activeNpcs.some(id => _isNpcInActiveCrisis(world, world?.npcs?.[id]))) return false;
    }
    if (!pack.npc) return true;
    const npc = world?.npcs?.[pack.npc];
    if (!npc || npc.alive === false) return false;
    if (pack.maxStage !== undefined && pack.maxStage <= 2 && _isNpcExited(npc)) return false;
    if (pack.calmOnly === true && _isNpcInActiveCrisis(world, npc)) return false;
    const stage = npc.stage ?? 0;
    if (pack.minStage !== undefined && stage < pack.minStage) return false;
    if (pack.maxStage !== undefined && stage > pack.maxStage) return false;
    const aff = Number.isFinite(npc.values?.affection) ? npc.values.affection : 0;
    if (pack.minAffection !== undefined && aff < pack.minAffection) return false;
    if (pack.maxAffection !== undefined && aff > pack.maxAffection) return false;
    if (pack.npcFlags && !pack.npcFlags.every(f => _matchFlagItem(npc.flags, f))) return false;
    if (pack.anyNpcFlags && !pack.anyNpcFlags.some(f => _matchFlagItem(npc.flags, f))) return false;
    return true;
  }

  function _isPackUnlocked(world, pack, delivered) {
    if (!world) return false;
    if (pack.requiredFlag && world.flags?.[pack.requiredFlag] !== true) return false;
    if (pack.afterEvents && !pack.afterEvents.some(id => delivered.has(id))) return false;
    if (pack.worldFlags && !pack.worldFlags.every(f => _matchFlagItem(world.flags, f))) return false;
    if (pack.playerTags && !pack.playerTags.every(t => _matchTagItem(world.tags?.player, t))) return false;
    if (pack.anyPlayerTags && !pack.anyPlayerTags.some(t => _matchTagItem(world.tags?.player, t))) return false;
    if (pack.minPlayerTier !== undefined && (world.playerState?.tier ?? 2) < pack.minPlayerTier) return false;
    return _matchNpcRules(world, pack);
  }

  function unlockedPacks(world) {
    // The flag is set when the event settles, before the reveal reply is delivered.
    const delivered = new Set((world?.bg?.queue || [])
      .filter(event => event.kind === 'event' && event.status === 'delivered' && event.generationId)
      .map(event => event.definitionId));
    return PACKS.filter(pack => _isPackUnlocked(world, pack, delivered));
  }

  function isUnlocked(world, idOrFlag) {
    return unlockedPacks(world).some(pack => pack.id === idOrFlag || pack.requiredFlag === idOrFlag);
  }

  function pendingReveal(world, ids) {
    return world.bg.queue.find(event => event.kind === 'event' && event.status === 'pending' &&
      REVEAL_IDS.has(event.definitionId) && ids.includes(event.id));
  }

  function _filterFallbackEntries(entries, world) {
    const chat = W.context()?.chat || [];
    // 对齐主世界书 scan_depth=4，回退拼接时仅纳入常驻条目或近 4 楼提及/同地在场的关键词条目
    const recentText = chat.slice(-4).map(m => String(m?.mes || '')).join('\n').toLowerCase();
    return entries.filter(entry => {
      if (entry.strategy?.type === 'constant') return true;
      const groupIds = entry.extra?.okh_group_npcs;
      if (Array.isArray(groupIds)) {
        const presentCount = groupIds.filter(id => {
          const n = world?.npcs?.[id];
          return n?.monitored && n.alive !== false && n.location === world?.playerLocation;
        }).length;
        if (presentCount >= 2) return true;
      }
      const npcId = entry.extra?.okh_npc;
      const npc = npcId ? world?.npcs?.[npcId] : null;
      if (npc?.monitored && npc.alive !== false && npc.location === world?.playerLocation) return true;
      const keys = entry.strategy?.keys || [];
      return keys.some(k => k && recentText.includes(k.toLowerCase()));
    });
  }

  function sameEntry(current, wanted) {
    return entryId(current) === entryId(wanted) && current.name === wanted.name &&
      current.content === wanted.content && current.enabled === true &&
      current.strategy?.type === wanted.strategy.type &&
      JSON.stringify(current.strategy.keys) === JSON.stringify(wanted.strategy.keys) &&
      current.position?.type === wanted.position.type && current.position.role === wanted.position.role &&
      current.position.depth === wanted.position.depth && current.position.order === wanted.position.order &&
      current.probability === wanted.probability && current.recursion?.prevent_incoming === true &&
      current.recursion?.prevent_outgoing === true;
  }

  /**
   * Synchronize only the generated book for this chat, retaining independent entries.
   * @param {Object} session 当前聊天会话标识
   * @param {string} name 托管聊天世界书名称
   * @param {Array<Object>} wanted 当前世界快照解锁的条目集合
   * @returns {Promise<boolean>} Whether any entries will be active in the generated book.
   */
  async function updateBook(session, name, wanted) {
    if (!root.getWorldbookNames().includes(name)) {
      if (!wanted.length) return false;
      await root.createWorldbook(name, wanted);
    }
    const existing = await root.getWorldbook(name);
    W.assertSession(session);
    const generated = existing.filter(entry => entryId(entry));
    const other = existing.filter(entry => !entryId(entry));
    if (generated.length !== wanted.length ||
        !wanted.every(entry => generated.some(current => sameEntry(current, entry)))) {
      await root.replaceWorldbook(name, [...other, ...wanted]);
      W.assertSession(session);
    }
    return wanted.length > 0 || other.some(entry => entry.enabled);
  }

  /**
   * Reconcile the currently visible chat's book against the specified world snapshot.
   * @param {Object} session 当前聊天会话标识
   * @param {Object} world 当前世界状态快照
   * @returns {Promise<Array>} Entries to include in the prompt when no native book is available.
   */
  async function sync(session, world) {
    W.assertSession(session);
    const wanted = unlockedPacks(world).flatMap(pack => pack.entries);
    const apis = ['getChatWorldbookName', 'rebindChatWorldbook', 'getWorldbookNames',
      'createWorldbook', 'getWorldbook', 'replaceWorldbook'];
    if (!apis.every(api => typeof root[api] === 'function')) return _filterFallbackEntries(wanted, world);

    const currentBook = () => root.getChatWorldbookName('current');
    const name = bookName(session);
    try {
      let bound = currentBook();
      if (managedBook(bound) && bound !== name) {
        // A branched or copied chat can inherit the original chat's book binding.
        await root.rebindChatWorldbook('current', null);
        W.assertSession(session);
        bound = currentBook();
      }
      if (bound && bound !== name) return _filterFallbackEntries(wanted, world);
      if (!bound && !wanted.length) return [];
      const active = await updateBook(session, name, wanted);
      if (currentBook() === bound && bound !== (active ? name : null)) {
        await root.rebindChatWorldbook('current', active ? name : null);
        W.assertSession(session);
      }
      return currentBook() === name ? [] : _filterFallbackEntries(wanted, world);
    } catch (error) {
      W.assertSession(session);
      // If native entries may still be active, let the caller retry before generating.
      if (managedBook(currentBook())) throw error;
      console.warn('[APP] 聊天世界书同步失败，改用当轮档案：', error.message);
      return _filterFallbackEntries(wanted, world);
    }
  }

  root.OKH_APP_WORLDBOOK = Object.freeze({ sync, isUnlocked, pendingReveal });
})(globalThis);
