/**
 * @module okh_effects
 * @updated 2026-12-13 20:32
 * @status active
 * @reason 新增 storyItemsRemove 效果字段，支持安全核销背包中的自定义剧情物品以对接出售变现链路
 */
(function (root) {
  'use strict';

  function create({ utils: u }) {
    function one(world, npc, data, ctx, config) {
      const allowed = new Set([
        'move',
        'forceMove',
        'playerMove',
        'goldDelta',
        'itemsAdd',
        'storyItemsAdd',
        'storyItemsRemove',
        'itemsRemove',
        'add',
        'npcFlags',
        'worldFlags',
        'monitored',
        'alive',
        'stage',
        'tagsAdd',
        'tagsRemove',
        'dossierAdd',
        'combatTemper'
      ]);

      Object.keys(data).forEach(name => {
        u.check(
          allowed.has(name),
          '未知效果字段：' + name
        );
      });

      u.check(
        npc ||
        (!data.add && !data.move && data.forceMove === undefined && !data.npcFlags && data.monitored === undefined && data.alive === undefined && !data.tagsAdd && !data.tagsRemove),
        '世界效果不能隐式修改角色'
      );

      if (data.goldDelta !== undefined) {
        u.check(!npc && Number.isSafeInteger(data.goldDelta), 'goldDelta 只能用于世界目标且须为整数');
        world.playerState ||= {};
        const currentGold = Number.isSafeInteger(world.playerState.gold) ? world.playerState.gold : 0;
        world.playerState.gold = Math.max(0, currentGold + data.goldDelta);
      }

      if (data.combatTemper !== undefined) {
        const spec = data.combatTemper;
        const validSpec = (Number.isInteger(spec) && spec >= 1 && spec <= 4) ||
          (spec && typeof spec === 'object' && Number.isInteger(spec.tier) && spec.tier >= 1 && spec.tier <= 4 &&
            (spec.source === undefined || ['event', 'field_shared', 'gulan_spar'].includes(spec.source)));
        u.check(!npc && validSpec, 'combatTemper 只能用于世界目标且敌方阶位须为 1~4');
        if (typeof config?.onCombatTemper === 'function') {
          config.onCombatTemper(world, spec, ctx);
        }
      }

      if (data.itemsAdd !== undefined) {
        u.check(!npc && Array.isArray(data.itemsAdd), 'itemsAdd 只能用于世界目标且须为数组');
        world.playerState ||= {};
        world.playerState.inventory = Array.isArray(world.playerState.inventory) ? world.playerState.inventory : [];
        const inv = world.playerState.inventory;
        const catalog = config?.itemCatalog;
        for (const spec of data.itemsAdd) {
          const itemId = typeof spec === 'string' ? spec : spec?.id;
          const delta = typeof spec === 'string' ? 1 : (spec?.count ?? 1);
          u.check(u.id(itemId) && Number.isSafeInteger(delta) && delta >= 1, 'itemsAdd 条目非法');
          u.check(!catalog || u.own(catalog, itemId), '禁止发放未注册物品：' + itemId);
          const meta = catalog?.[itemId];
          const existing = inv.find(entry => entry && entry.id === itemId);
          u.check(!existing || existing.custom !== true, '已注册物品 ID 与外部自定义物品冲突：' + itemId);
          if (meta?.stackable === false) {
            if (!existing) inv.push({ id: itemId, count: 1 });
            else existing.count = 1;
          } else {
            const maxCount = Number.isSafeInteger(meta?.maxCount) && meta.maxCount >= 1 ? meta.maxCount : 999;
            if (!existing) inv.push({ id: itemId, count: Math.min(maxCount, delta) });
            else existing.count = Math.min(maxCount, existing.count + delta);
          }
        }
      }

      if (data.storyItemsAdd !== undefined) {
        u.check(!npc && Array.isArray(data.storyItemsAdd), '剧情物品仅用于玩家背包');
        world.playerState ||= {};
        const inv = world.playerState.inventory ||= [];
        const catalog = config?.itemCatalog || {};
        for (const item of data.storyItemsAdd) {
          const { name, evidence, count } = item;
          u.check(typeof name === 'string' && /^[\p{L}\p{N} ·—-]{1,32}$/u.test(name) &&
            typeof evidence === 'string' && evidence.length <= 120 && evidence.includes(name) &&
            Number.isSafeInteger(count) && count >= 1 && count <= 99, '剧情物品条目非法');
          const id = 'story_' + [...name].map(character => character.codePointAt(0).toString(16)).join('_');
          if (u.own(catalog, id) || u.own(catalog, name) || Object.values(catalog).some(meta => meta.name === name)) continue;
          const previous = inv.find(entry => entry?.id === id);
          if (previous?.custom && previous.source === 'story') previous.count = Math.min(999, previous.count + count);
          else if (!previous) inv.push({ id, name, count, custom: true, source: 'story', category: 'supply', desc: evidence });
        }
      }

      if (data.storyItemsRemove !== undefined) {
        u.check(!npc && Array.isArray(data.storyItemsRemove), 'storyItemsRemove 只能用于世界目标且须为数组');
        world.playerState ||= {};
        const inv = world.playerState.inventory = Array.isArray(world.playerState.inventory) ? world.playerState.inventory : [];
        for (const spec of data.storyItemsRemove) {
          const targetId = typeof spec === 'string' ? spec : spec?.id;
          const targetName = typeof spec === 'object' ? spec?.name : null;
          const delta = typeof spec === 'string' ? 1 : (spec?.count ?? 1);
          u.check((targetId || targetName) && Number.isSafeInteger(delta) && delta >= 1, 'storyItemsRemove 条目非法');
          const idx = inv.findIndex(entry => entry && entry.custom === true &&
            ((targetId && entry.id === targetId) || (targetName && entry.name === targetName)));
          if (idx < 0) continue;
          if ((inv[idx].count ?? 1) <= delta) inv.splice(idx, 1);
          else inv[idx].count -= delta;
        }
      }

      if (data.itemsRemove !== undefined) {
        u.check(!npc && Array.isArray(data.itemsRemove), 'itemsRemove 只能用于世界目标且须为数组');
        world.playerState ||= {};
        world.playerState.inventory = Array.isArray(world.playerState.inventory) ? world.playerState.inventory : [];
        const inv = world.playerState.inventory;
        const catalog = config?.itemCatalog;
        for (const spec of data.itemsRemove) {
          const itemId = typeof spec === 'string' ? spec : spec?.id;
          const removeAll = typeof spec === 'object' && spec?.all === true;
          const delta = typeof spec === 'string' ? 1 : (spec?.count ?? 1);
          u.check(u.id(itemId) && (removeAll || (Number.isSafeInteger(delta) && delta >= 1)), 'itemsRemove 条目非法');
          u.check(!catalog || u.own(catalog, itemId), '禁止核销未注册物品：' + itemId);
          const idx = inv.findIndex(entry => entry && entry.id === itemId && entry.custom !== true);
          if (idx < 0) continue;
          if (removeAll || inv[idx].count <= delta) {
            inv.splice(idx, 1);
          } else {
            inv[idx].count -= delta;
          }
        }
      }

      if (data.playerMove !== undefined) {
        u.check(!npc && u.id(data.playerMove), 'playerMove 只能用于世界目标');
        if (typeof config?.canMove === 'function') {
          u.check(
            config.canMove(world, data.playerMove, null),
            '当前阶段禁止玩家移动至该地点：' + data.playerMove
          );
        }
        world.playerLocation = data.playerMove;
      }

      if (data.move !== undefined) {
        u.check(u.id(data.move), '移动目标地点非法');
        if (data.forceMove === true) {
          // 强剧情事件转场：若仅被普通活动占用则自动归档结束，避免与日常打杂或互动冲突抛错
          if (npc.activity && npc.activity.kind === 'ordinary') {
            npc.activityHistory ||= {};
            npc.activityHistory[npc.activity.id] = {
              ...npc.activity,
              status: 'finished',
              endedAt: world.timeMin,
              endReason: 'story-force-move'
            };
            npc.activity = null;
          }
          u.check(!npc.activity, '强剧情转场不能打断重要或特殊活动');
        } else {
          u.check(
            !ctx.blockedIds?.has(npc.id) &&
            !npc.activity,
            '不能后台移动互动中或被活动占用的角色'
          );
        }

        if (typeof config?.canMove === 'function') {
          u.check(
            config.canMove(world, data.move, npc),
            '当前阶段禁止移动至该地点：' + data.move
          );
        }

        npc.location = data.move;
      }

      for (const [name, delta] of
        Object.entries(data.add || {})) {
        u.check(
          npc.values && u.own(npc.values, name),
          '角色未声明专属数值：' + name
        );

        u.check(
          Number.isFinite(delta),
          '数值变化非法'
        );

        if (typeof config?.isMetricLocked === 'function' &&
            config.isMetricLocked(world, npc, name)) {
          continue;
        }

        let value = npc.values[name] + delta;

        u.check(
          Number.isFinite(value),
          '数值变化非法'
        );

        const bounds =
          config.metricBounds?.[npc.id]?.[name];

        if (bounds) {
          u.check(
            bounds.length === 2 &&
            bounds.every(Number.isFinite) &&
            bounds[0] <= bounds[1],
            '数值边界非法'
          );

          value = Math.max(
            bounds[0],
            Math.min(bounds[1], value)
          );
        }

        npc.values[name] = value;
      }

      if (data.tagsAdd !== undefined || data.tagsRemove !== undefined) {
        u.check(npc && typeof config?.applyTags === 'function', '角色标签缺少管理模块');
        config.applyTags(world, npc.id, data.tagsAdd, data.tagsRemove);
      }

      if (data.dossierAdd !== undefined) {
        u.check(Array.isArray(data.dossierAdd), 'dossierAdd 必须是数组');
        world.playerState ||= {};
        const records = world.playerState.dossierRecords ||= [];
        for (const rec of data.dossierAdd) {
          u.check(rec && typeof rec === 'object', 'dossierAdd 条目必须为对象');
          const targetNpc = rec.npc || npc?.id;
          u.check(u.id(targetNpc), 'dossierAdd 必须关联合法角色 ID');
          records.push({
            ...rec,
            npc: targetNpc,
            type: rec.type || 'encounter',
            parts: Array.isArray(rec.parts) ? [...rec.parts] : [],
            at: rec.at ?? world.timeMin,
            location: rec.location || npc?.location || world.playerLocation
          });
        }
      }

      if (data.monitored !== undefined) {
        u.check(typeof data.monitored === 'boolean', 'monitored 必须是布尔值');
        npc.monitored = data.monitored;
      }

      if (data.alive !== undefined) {
        u.check(typeof data.alive === 'boolean', 'alive 必须是布尔值');
        npc.alive = data.alive;
        if (data.alive === false) {
          npc.monitored = false;
        }
      }

      if (data.stage !== undefined) {
        u.check(npc && Number.isInteger(data.stage) && data.stage >= 0 && data.stage <= 3, 'stage 必须是 0~3 的整数');
        npc.stage = data.stage;
      }

      if (npc) {
        npc.flags = {
          ...npc.flags,
          ...data.npcFlags
        };
      }

      world.flags = {
        ...world.flags,
        ...data.worldFlags
      };
    }

    function apply(world, actor, effect, ctx, config) {
      if (typeof effect === 'function') {
        effect = effect({ world, npc: actor, ctx });
      }
      if (!effect) return;

      if (Array.isArray(effect)) {
        for (const item of effect) {
          u.check(
            u.own(item, 'target'),
            '跨目标效果必须显式指定 target'
          );

          const { target, ...data } = item;

          u.check(
            target === 'world' ||
            target === 'player' ||
            u.own(world.npcs, target),
            '效果目标不存在'
          );

          if (target === 'player') {
            u.check(
              Object.keys(data).every(k => k === 'tagsAdd' || k === 'tagsRemove'),
              'player 目标仅支持 tagsAdd / tagsRemove'
            );
            u.check(typeof config?.applyTags === 'function', '角色标签缺少管理模块');
            config.applyTags(world, 'player', data.tagsAdd, data.tagsRemove);
            continue;
          }

          one(
            world,
            target === 'world'
              ? null
              : world.npcs[target],
            data,
            ctx,
            config
          );
        }
      } else {
        one(world, actor, effect, ctx, config);
      }
    }

    return { apply };
  }

  const registry =
    root.OKHBackgroundModules ||= Object.create(null);

  if (registry.effects) {
    throw Error('重复加载 okh_effects');
  }

  registry.effects = create;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = create;
  }
})(globalThis);

