/**
 * @module okh_app_adventure
 * @updated 2026-12-15 01:16
 * @status active
 * @reason 导出 syncRanks 供剧情同步校准（merit_sync / clear_conditions）立即刷新小队公会阶位与职业标签
 * @deps OKHBackgroundModules.utils, OKH_APP_DATA, OKH_APP_RUINS, OKH_APP_SKILLS, OKH_APP_TAGS
 */
(function (root) {
  'use strict'
  const u = root.OKHBackgroundModules.utils
  const DATA = root.OKH_APP_DATA
  const RUINS = root.OKH_APP_RUINS
  const SKILLS = root.OKH_APP_SKILLS
  const TAGS = root.OKH_APP_TAGS
  const guilds = Object.values(TAGS.catalog).filter(tag => tag.category === 'guild')
  const companionClasses = {
    gulan: 'class_heavy_vanguard4', isna: 'class_scout_stealth3',
    nise: 'class_arcane_blast2', aurora: 'class_holy_heal2',
    cecilia: 'class_holy_heal3', eileen: 'class_shield_guard3'
  }
  const scoutAbilities = { 侦查: 1, 潜行: 1 }
  const classAbilities = {
    class_scout_stealth: scoutAbilities,
    class_trap_breaker: { 开锁: 1, 拆陷: 1 },
    class_assassin: { 潜行: 1 },
    class_rune_decode: { 辨识: 1, 拆陷: 1 },
    class_holy_heal: { 治疗: 1 },
    class_purify_ward: { 治疗: 1 },
    class_heavy_vanguard: { 破障: 1 },
    class_bombardier: { 破障: 1 },
    class_arcane_blast: { 破障: 1 },
    class_elixir_alchemist: { 治疗: 1 }
  }
  const sleepTags = ['status_sleep_light', 'status_sleep_deep', 'status_sleep_comatose']
  const medicine = {
    antidote: ['debuff_poisoned'], healing_salve: ['debuff_bleeding'],
    paralysis_cure: ['debuff_paralyzed'], purify_vial: ['debuff_exhausted'],
    smelling_salts: sleepTags.slice(0, 2),
    church_blessed_salve: ['debuff_heavy_wound', 'debuff_light_wound', 'debuff_bleeding'],
    church_purify_incense: ['debuff_poisoned', 'debuff_paralyzed'],
    church_blessed_ration: ['debuff_starving', 'debuff_exhausted']
  }

  const shopMedicines = Object.freeze([...Object.keys(medicine), 'sleeping_draught'])

  const tagsOf = (world, id) => world.tags?.[id] || []
  const supply = world => countOf(world, 'supply')
  const countOf = (world, id) => world.playerState.inventory?.find(item => item?.custom !== true && item?.id === id)?.count || 0
  const guildRank = world => guilds.findLastIndex(tag => (world.playerState?.guild_merit ?? 0) >= tag.meritReq)
  const safe = SKILLS.isSafeLoadoutLocation
  const crew = raid => ['player', ...raid.partyMembers, ...(raid.escort ? [raid.escort] : [])]

  function syncRanks(world) {
    const ps = world.playerState
    const guild = guilds[guildRank(world)]
    const classTag = ps.currentClass + ps.tier
    const active = [guild.id, classTag]
    const old = TAGS.list(world, 'player').filter(tag => ['class', 'guild'].includes(tag.category) && !active.includes(tag.id))
    TAGS.apply(world, 'player', active, old.map(tag => tag.id))
  }

  /**
   * 按《设定_主角境界提升定稿.md》计算单次实战应得的境界积淀点数（III 阶面对 I~II 阶低阶战斗为 0）
   * @param {number} playerTier 主角当前阶位（2/3/4）
   * @param {number} enemyTier 敌方或挑战阶位（1~4）
   * @param {string} [source] 来源标识（'field' | 'ruin' | 'core' | 'commission' | 'event'）
   * @returns {number}
   */
  function calcTemperPoints(playerTier, enemyTier, source) {
    if (!Number.isInteger(enemyTier) || playerTier >= 4) return 0
    if (source === 'field') {
      // 自由叙事实战翻倍梯度：II 阶 I~II 敌 +2、III+ 敌 +4；III 阶 III 敌 +3、IV 敌 +5
      if (playerTier === 3) return enemyTier >= 4 ? 5 : enemyTier === 3 ? 3 : 0
      return enemyTier >= 3 ? 4 : 2
    }
    if (playerTier === 3) return enemyTier >= 4 ? 4 : enemyTier === 3 ? 2 : 0
    if (enemyTier >= 3 || source === 'core') return 3
    return 2
  }

  /**
   * 检查主角积淀是否已满且跨过沉淀冷却期，满足条件时自动晋升阶位并同步职业标签
   * @param {Object} world 当前世界状态
   * @returns {boolean} 是否在本次调用中发生了突破
   */
  function tryAdvanceRealm(world) {
    const ps = world.playerState
    if (!ps || ps.tier >= 4 || !ps.realmCap) return false
    if (ps.realmProgress < ps.realmCap || world.timeMin < (ps.realmCooldownUntilMin ?? 0)) return false
    ps.tier++
    ps.realmProgress = 0
    ps.realmCap = ps.tier === 3 ? 60 : 0
    // 5 * 1440 = 晋升 III 阶后冲击 IV 阶宗师所需的 5 日沉淀冷却分钟数
    ps.realmCooldownUntilMin = ps.tier === 3 ? world.timeMin + 5 * 1440 : 0
    ps.lastRealmAdvanceMin = world.timeMin
    ps.lastRealmAdvanceTier = ps.tier
    syncRanks(world)
    return true
  }

  function _addTemperPoints(world, points) {
    const ps = world.playerState
    if (points > 0 && ps.tier < 4 && ps.realmCap > 0) {
      ps.realmProgress = Math.min(ps.realmCap, ps.realmProgress + points)
    }
    if (!tryAdvanceRealm(world)) syncRanks(world)
  }

  function gain(world, { merit = 0, enemyTier, source }) {
    const ps = world.playerState
    ps.guild_merit += merit
    const points = calcTemperPoints(ps.tier, enemyTier, source)
    _addTemperPoints(world, points)
  }

  function initialize(world) {
    const ps = world.playerState ||= {}
    ps.tier = [2, 3, 4].includes(ps.tier) ? ps.tier : 2
    ps.currentClass = u.own(SKILLS.CLASSES, ps.currentClass) ? ps.currentClass : 'class_shield_guard'
    ps.guild_merit = Number.isSafeInteger(ps.guild_merit) && ps.guild_merit >= 0 ? ps.guild_merit : 0
    ps.realmProgress = Number.isSafeInteger(ps.realmProgress) && ps.realmProgress >= 0 ? ps.realmProgress : 0
    ps.realmCap = { 2: 30, 3: 60, 4: 0 }[ps.tier]
    SKILLS.migrate(world)
    RUINS.migrate(world)
    syncRanks(world)
    ps.adventureVersion = 1
    return world
  }

  function startingSkills(id) {
    const cls = SKILLS.CLASSES[id]
    const skills = Object.values(SKILLS.catalog)
    const starter = skills.find(skill => skill.branch === cls.branch) || SKILLS.catalog.skill_first_aid
    const specialty = skills.find(skill => skill.reqClass === id && skill.tier <= 2)
    return [starter, specialty || SKILLS.catalog.skill_basic_breach]
  }

  function chooseClass(world, id) {
    const ps = world.playerState
    u.check(u.own(SKILLS.CLASSES, id), '未知主职业')
    u.check(SKILLS.CLASSES[id].selectable !== false, '该主职业暂未开放')
    // 允许抵镇前偶发野战获得少量积淀后仍能补选一次初始主职，以 classChosen 锁定单次选择
    u.check(!ps.classChosen && ps.tier === 2 && !world.ruinState?.current, '主职业已定或已开始实战修行')
    ps.currentClass = id
    ps.classChosen = true
    ps.equippedSkills = startingSkills(id).map(skill => skill.id)
    for (const skillId of ps.equippedSkills) SKILLS.learn(world, skillId)
    syncRanks(world)
  }

  function isAvailable(world, id) {
    const npc = world.npcs[id]
    if (!npc || npc.monitored !== true || npc.alive === false || (npc.stage ?? 0) >= 3) return false
    if (id === 'aurora' && npc.flags?.manor_service_active && !npc.flags?.aurora_left_manor && !world.flags?.baron_purged) {
      const day = Math.floor((world?.timeMin ?? 0) / 1440) + 1
      if (!DATA.isWeekendDay(day) || npc.location !== 'inn') return false
    }
    return ['inn', 'town', 'wilds'].includes(npc.location) &&
      !npc.flags?.captured_orc && !npc.flags?.captured_manor && !npc.flags?.gulan_departed &&
      !npc.flags?.isna_captured_ed && !npc.flags?.isnaMudOutTonight && !npc.flags?.nise_fled_casino &&
      !(npc.activity && npc.activity.kind !== 'ordinary')
  }

  function members(world, raid) {
    return ['player', ...raid.partyMembers.filter(id => isAvailable(world, id))].filter(id =>
      !tagsOf(world, id).some(tag => sleepTags.includes(tag)))
  }

  function effectiveTier(world, id) {
    const tags = tagsOf(world, id)
    const professions = TAGS.list(world, id).filter(tag => tag.category === 'class')
    const fallback = TAGS.catalog[companionClasses[id]]?.tier ?? 1
    const tier = id === 'player' ? world.playerState.tier : Math.max(fallback, ...professions.map(tag => tag.tier))
    return Math.max(1, tier - Number(tags.includes('debuff_heavy_wound')))
  }

  function ability(world, id, name) {
    const tags = tagsOf(world, id)
    if (tags.includes('debuff_heavy_wound') || tags.includes('debuff_paralyzed')) return 0
    if (id === 'player') {
      const base = SKILLS.checkAbility(world, name)
      const rosary = countOf(world, 'church_silver_rosary') >= 1 && ['治疗', '辨识'].includes(name) ? 1 : 0
      return base + rosary
    }
    const professions = TAGS.list(world, id).filter(tag => tag.category === 'class')
    const fallback = TAGS.catalog[companionClasses[id]]
    if (fallback && professions.length === 0) professions.push(fallback)
    return Math.max(0, ...professions.map(tag =>
      classAbilities[tag.id.replace(/[1-5]$/, '')]?.[name] ? tag.tier : 0))
  }

  function roomOptions(world, raid) {
    const block = raid.blocks[raid.currentBlockIndex]
    if (!block) return []
    if (raid.shortage || tagsOf(world, 'player').some(tag => sleepTags.includes(tag))) return ['撤退']
    const ids = members(world, raid)
    const best = name => Math.max(0, ...ids.map(id => ability(world, id, name)))
    if (block.type === 'entrance') return ['前进', '撤退']
    if (block.type === 'obstacle') return [
      ...(best(block.reqAbility) >= block.reqDc || (block.altAbility && best(block.altAbility) >= (block.altDc ?? block.reqDc)) ? ['巧解'] : ['硬闯']),
      '绕行', '撤退'
    ]
    if (block.type === 'branch') return ['险路', '绕行', '撤退']
    if (block.type === 'sanctum') return ['开启', '撤退']
    const top = Math.max(0, ...ids.map(id => effectiveTier(world, id)))
    const front = ids.some(id => !tagsOf(world, id).includes('debuff_paralyzed') &&
      (id === 'player' ? SKILLS.getEquipped(world).some(skill => skill.tag === '前排护卫稳固') ||
        SKILLS.CLASSES[world.playerState.currentClass]?.branch === 'paladin'
        : TAGS.list(world, id).some(tag => /^class_(shield_guard|heavy_vanguard|devotion_paladin)/.test(tag.id)) ||
          /^class_(shield_guard|heavy_vanguard|devotion_paladin)/.test(companionClasses[id] || '')))
    return [
      ...(top > block.enemyTier || (top === block.enemyTier && (!block.tactics?.reqFrontline || front)) ? ['交锋'] : []),
      ...(top >= block.enemyTier - 1 ? ['周旋'] : []),
      ...(best('潜行') >= block.enemyTier ? ['潜行'] : []),
      '撤退'
    ]
  }

  function randomFor(key) {
    let state = 2166136261
    for (const char of key) state = Math.imul(state ^ char.charCodeAt(0), 16777619)
    return () => {
      state = (state + 0x6D2B79F5) | 0
      let value = Math.imul(state ^ state >>> 15, state | 1)
      value ^= value + Math.imul(value ^ value >>> 7, value | 61)
      return ((value ^ value >>> 14) >>> 0) / 4294967296
    }
  }

  function open(world, site, ids, key) {
    u.check(world.flags?.arrived_oakhaven && world.playerLocation === 'wilds' && !DATA.isEileenFugitive(world), '请在抵镇后从城外荒原进入遗迹')
    const tier = Number(site)
    const churchCommission = site === 'church_weekly'
    const weekly = churchCommission ? DATA.getChurchWeeklyRuin(world) : null
    if (churchCommission) u.check(weekly && !weekly.ready, '须先接取待完成的教堂周常委托')
    const opts = weekly ? { tier: weekly.biome.minTier, biome: weekly.biome.id }
      : [2, 3, 4].includes(tier) ? { tier } : { coreId: site }
    const raid = RUINS.assemble({ ...opts, key, rng: randomFor(key) })
    if (churchCommission) Object.assign(raid, { merit: 0, gold: 0, scrollId: null })
    u.check(guildRank(world) >= raid.tier, '当前公会阶位不足')
    u.check(!tagsOf(world, 'player').some(tag => tag === 'debuff_starving' || sleepTags.includes(tag)), '请先休整再进入遗迹')
    u.check(ids.every(id => isAvailable(world, id)), '随行者当前无法出发')
    if (!isAvailable(world, raid.escort)) raid.escort = null
    u.check(supply(world) >= 1 + ids.length + Number(Boolean(raid.escort)), '补给不足一日用量')
    if (!raid.id && !churchCommission) {
      const recent = DATA.recentGuildStarts(world, world.timeMin)
      u.check(recent.length < DATA.WORK_LIMITS.guildStarts && !DATA.workCooldownWait(world, 'lastGuildCommission', world.timeMin, DATA.WORK_LIMITS.guildCooldownDays), '公会委托额度未恢复')
      const start = world.timeMin
      Object.assign(world.flags, {
        lastGuildCommissionDay: Math.floor(start / 1440) + 1, lastGuildCommissionStartMin: start,
        guildCommissionStarts: [...recent, start]
      })
    }
    RUINS.enter(world, raid, ids)
    for (const id of crew(world.ruinState.current).slice(1)) world.npcs[id].location = 'wilds'
    return { message: '已进入' + raid.name }
  }

  function wound(world, id) {
    const tags = tagsOf(world, id)
    if (tags.includes('debuff_heavy_wound')) return
    const light = tags.includes('debuff_light_wound')
    if (light && id === 'player' && tags.includes('bond_gulan_90') && world.ruinState?.current && !world.ruinState.current.gulanShieldUsed) {
      world.ruinState.current.gulanShieldUsed = true
      return
    }
    TAGS.apply(world, id, [light ? 'debuff_heavy_wound' : 'debuff_light_wound'], light ? ['debuff_light_wound'] : [])
  }

  function hardPassChance(gap) {
    return gap <= 0 ? 1 : Math.max(0.15, 0.75 - 0.25 * (gap - 1))
  }

  function payRations(world, raid, days) {
    const party = crew(raid).filter(id => id === 'player' || isAvailable(world, id))
    const stock = supply(world)
    const required = party.length * days
    if (stock < required) {
      raid.shortage = true
      for (const id of party) TAGS.apply(world, id, ['debuff_starving'])
    }
    const spent = Math.min(stock, required)
    return spent ? [{ target: 'world', itemsRemove: [{ id: 'supply', count: spent }] }] : []
  }

  function explore(world, choice, key) {
    const raid = world.ruinState?.current
    u.check(raid, '当前不在遗迹中')
    if (choice === '撤退') {
      RUINS.retreat(world)
      return { message: '已撤出遗迹' }
    }
    const block = raid.blocks[raid.currentBlockIndex]
    const options = roomOptions(world, raid)
    const autoSkipped = choice === '自动'
    if (autoSkipped) {
      // 自动只处理没有分岔、剧情密室或均势战的安全节点；碾压自动跳过的房间不计实战积淀。
      const safeFight = block?.type === 'combat' && Math.max(0, ...members(world, raid).map(id => effectiveTier(world, id))) > block.enemyTier
      choice = options.includes('前进') ? '前进' : options.includes('巧解') ? '巧解' : safeFight && options.includes('交锋') ? '交锋' : null
    }
    u.check(choice && options.includes(choice), '当前可用行动：' + options.join('、'))
    const rng = randomFor(key)
    const penalty = choice === '绕行' ? 4 : ['硬闯', '周旋'].includes(choice) ? 2 : 0
    const hours = block.minHours + penalty
    const days = Math.floor((world.timeMin + hours * 60) / 1440) - Math.floor(world.timeMin / 1440)
    const effects = payRations(world, raid, days)
    let passed = !raid.shortage
    const isCrypt = RUINS.getBiome(raid.biome)?.id === 'biome_undead_crypt' || block.biome === 'crypt'
    const useHolyWater = passed && isCrypt && ['硬闯', '周旋'].includes(choice) && countOf(world, 'church_holy_water') >= 1
    if (useHolyWater) effects.push({ target: 'world', itemsRemove: ['church_holy_water'] })
    if (passed && choice === '硬闯') {
      const best = name => Math.max(0, ...members(world, raid).map(id => ability(world, id, name)))
      const gap = Math.min(block.reqDc - best(block.reqAbility), block.altAbility ? (block.altDc ?? block.reqDc) - best(block.altAbility) : Infinity) - (useHolyWater ? 2 : 0)
      passed = rng() < hardPassChance(gap)
      wound(world, 'player')
    } else if (passed && choice === '周旋') {
      if (!useHolyWater) wound(world, 'player')
    } else if (passed && choice === '险路') {
      const scout = Math.max(0, ...members(world, raid).map(id => ability(world, id, '侦查')))
      if (scout >= raid.tier) effects.push({ target: 'world', itemsAdd: ['supply'] })
      else wound(world, 'player')
    }
    const cleared = RUINS.advance(world, { hours, passed })
    const temperTier = !passed || autoSkipped ? null
      : block.type === 'combat' && ['交锋', '周旋'].includes(choice) ? block.enemyTier
        : block.type === 'obstacle' && choice === '硬闯' ? (block.reqDc || raid.tier) : null
    return {
      minutes: hours * 60, effects,
      message: raid.shortage ? '补给耗尽，队伍只能撤退' : passed ? block.name + '：' + choice + '成功' : block.name + '：硬闯未通过',
      complete(state) {
        if (temperTier !== null && !raid.temperedBlocks?.includes(block.id)) {
          (raid.temperedBlocks ||= []).push(block.id)
          gain(state, { enemyTier: temperTier, source: 'ruin' })
        }
        if (cleared) {
          gain(state, { merit: raid.merit, enemyTier: raid.tier, source: raid.id ? 'core' : 'ruin' })
          RUINS.finish(state)
          const bonusGold = tagsOf(state, 'player').includes('bond_isna_90') ? Math.floor(raid.gold * 1.2) : raid.gold
          const rewards = [{ target: 'world', goldDelta: bonusGold, itemsAdd: raid.scrollId ? [raid.scrollId] : [] }]
          if (raid.resonance && raid.escort && isAvailable(state, raid.escort)) {
            rewards.push({ target: raid.resonance.target, add: { blood_density: raid.resonance.bloodDelta } })
          }
          return rewards
        }
      }
    }
  }

  function use(world, item, target, key) {
    u.check(target === 'player' || world.npcs[target]?.location === world.playerLocation && world.npcs[target].alive !== false, '只能对自己或同地点的存活角色用药')
    u.check(u.own(medicine, item) || ['sleeping_draught', 'supply'].includes(item), '未知药剂')
    u.check(countOf(world, item) >= 1, '背包里没有该药剂')
    if (item === 'sleeping_draught') {
      TAGS.apply(world, target, ['status_sleep_comatose'], sleepTags.slice(0, 2))
      ;(world.playerState.sleepUntil ||= {})[target] = world.timeMin + 480
    } else if (item === 'smelling_salts' && tagsOf(world, target).includes('status_sleep_comatose')) {
      const woke = randomFor(key)() < hardPassChance(3 - ability(world, 'player', '治疗'))
      if (woke) {
        TAGS.apply(world, target, [], ['status_sleep_comatose'])
        if (world.playerState.sleepUntil) delete world.playerState.sleepUntil[target]
      }
      return { effects: [{ target: 'world', itemsRemove: [item] }], message: woke ? '沉眠已解除' : '使用嗅盐后仍未苏醒' }
    } else {
      const removed = (item === 'supply' ? medicine.healing_salve : medicine[item])
        .filter(tag => tagsOf(world, target).includes(tag))
      u.check(removed.length > 0, '该药剂无法解除目标当前的状态')
      TAGS.apply(world, target, [], removed)
      const timers = world.playerState.conditionTimers?.[target]
      if (timers && ['antidote', 'church_purify_incense'].includes(item)) delete timers.poisonSince
      if (timers && ['healing_salve', 'supply', 'church_blessed_salve'].includes(item)) delete timers.bleedingPhases
      if (timers && item === 'church_blessed_salve') delete timers.recoveryNights
      if (timers && item === 'church_blessed_ration') delete timers.hungerSince
    }
    return { effects: [{ target: 'world', itemsRemove: [item] }], message: '已使用' + DATA.ITEM_CATALOG[item].name }
  }

  function learnScroll(world, item, key) {
    const info = u.own(DATA.ITEM_CATALOG, item) ? DATA.ITEM_CATALOG[item] : null
    u.check(info?.skillTier && countOf(world, item) >= 1, '背包里没有该阶位的技能残卷')
    const learned = world.playerState.learnedSkills
    const pool = Object.values(SKILLS.catalog).filter(skill => skill.tier === info.skillTier && !learned.includes(skill.id))
    const effect = { target: 'world', itemsRemove: [item] }
    if (pool.length === 0) {
      const merit = 5
      gain(world, { merit })
      effect.goldDelta = info.unitPrice
      return { effects: [effect], message: '该阶位没有新的可学技能，残卷兑换为 ' + info.unitPrice + ' 金和 ' + merit + ' 功绩' }
    }
    const skill = pool[Math.floor(randomFor(key)() * pool.length)]
    SKILLS.learn(world, skill.id)
    return { effects: [effect], message: '已习得' + skill.name }
  }

  function order(world, input, key) {
    const words = input.slice('【冒险】'.length).trim().split(/\s+/)
    const [verb, item, extra] = words
    const limit = verb === '进入' ? 5 : ['装配', '用药'].includes(verb) ? 3 : verb === '休整' ? 1 : 2
    u.check(words.length <= limit && (verb === '休整' || item), '冒险指令参数不符')
    if (verb === '选职') { chooseClass(world, item); return { message: '已确定主职业' } }
    if (verb === '进入') return open(world, item, words.slice(2), key)
    if (verb === '行动') return explore(world, item, key)
    if (verb === '研读') return learnScroll(world, item, key)
    if (verb === '装配' || verb === '卸下') {
      if (verb === '装配') {
        u.check(extra === undefined || /^[1-6]$/.test(extra), '栏位须为 1 至 6')
        SKILLS.equip(world, item, extra === undefined ? -1 : Number(extra) - 1)
      } else SKILLS.unequip(world, item)
      return { message: '技能栏已调整，下轮生效' }
    }
    if (verb === '用药') return use(world, item, extra || 'player', key)
    if (verb === '疗伤') {
      u.check(!world.ruinState?.current && world.playerLocation === 'church', '须在圣辉大教堂处理伤势')
      const hasCecilia = DATA.churchAudience(world, world.npcs?.cecilia)
      const healer = hasCecilia ? '请塞西莉亚' : '由教堂医护'
      const target = item
      u.check(target === 'player' || u.own(world.npcs, target) &&
        world.npcs[target].alive !== false && world.npcs[target].location === world.playerLocation, '伤者须在场')
      const tags = tagsOf(world, target)
      if (tags.includes('debuff_heavy_wound')) {
        u.check(world.playerState.gold >= 10, '教堂处理重伤须准备 10 金药费')
        TAGS.apply(world, target, [], ['debuff_heavy_wound', 'debuff_light_wound'])
        if (world.playerState.conditionTimers?.[target]) delete world.playerState.conditionTimers[target].recoveryNights
        return { effects: [{ target: 'world', goldDelta: -10 }], message: `已在教堂${healer}支付 10 金处理重伤` }
      }
      u.check(tags.includes('debuff_light_wound'), '目标当前没有需要教堂处理的轻伤或重伤')
      TAGS.apply(world, target, [], ['debuff_light_wound'])
      return { message: `已在教堂${healer}免费包扎轻伤` }
    }
    if (verb === '买药') {
      u.check(['inn', 'town'].includes(world.playerLocation) && shopMedicines.includes(item), '请在镇上购买已登记药剂')
      const data = DATA.ITEM_CATALOG[item]
      u.check(countOf(world, item) < data.maxCount && world.playerState.gold >= data.unitPrice, '金币不足或药剂已满')
      return { effects: [{ target: 'world', goldDelta: -data.unitPrice, itemsAdd: [item] }], message: '已购买' + data.name }
    }
    if (verb === '休整') {
      u.check(!world.ruinState?.current && ['inn', 'wilds'].includes(world.playerLocation) && supply(world) > 0, '请撤到旅店或荒原营地后使用补给休整')
      const party = ['player', ...Object.values(world.npcs)
        .filter(npc => npc.location === world.playerLocation && npc.alive !== false && npc.monitored === true &&
          tagsOf(world, npc.id).includes('debuff_starving')).map(npc => npc.id)]
      u.check(supply(world) >= party.length, '须为休整中的每位断粮同伴准备一份补给')
      return {
        minutes: 240, effects: [{ target: 'world', itemsRemove: [{ id: 'supply', count: party.length }] }],
        message: '已用补给休整',
        complete(state) {
          if (state.playerLocation === 'wilds') state.playerState.campRestUntilMin = state.timeMin + 240
          const hasAuroraRest = tagsOf(state, 'player').includes('bond_aurora_90')
          for (const id of party) {
            const clearTags = id === 'player' && hasAuroraRest
              ? ['debuff_starving', 'debuff_exhausted', 'debuff_light_wound']
              : ['debuff_starving', 'debuff_exhausted']
            TAGS.apply(state, id, [], clearTags)
            if (state.playerState.conditionTimers?.[id]) delete state.playerState.conditionTimers[id].hungerSince
          }
        }
      }
    }
    throw Error('未知冒险指令')
  }

  function apply(world, input, key) {
    if (typeof input !== 'string' || !input.startsWith('【冒险】')) return null
    // 玩家输入不合法时恢复草稿，仍保存该楼的可重放反馈。
    const draft = u.clone(world)
    try {
      const result = order(draft, input, key)
      draft.playerState.lastAdventure = result.message
      Object.assign(world, draft)
      return result
    } catch (error) {
      if (error.constructor !== Error) throw error
      world.playerState.lastAdventure = error.message
      return { message: error.message }
    }
  }

  // 2 = 每日自由叙事实战磨砺结算上限，兼顾纯剧情游玩成长与防刷
  const DAILY_FIELD_TEMPER_LIMIT = 2

  /**
   * 结算系统认证剧情战事件或实战型羁绊回执的境界积淀
   * @param {Object} world 当前世界状态
   * @param {number|{tier?:number, points?:number, source?:string}} spec 敌方阶位或带来源规格
   */
  function temperFromEvent(world, spec) {
    if (!world || world.ruinState?.current) return
    const mode = typeof spec === 'object' && spec?.source ? spec.source : 'event'
    const ps = world.playerState ||= {}
    if (mode === 'gulan_spar') {
      const pts = Number.isInteger(spec?.points) ? spec.points : 1
      if (pts > 0) _addTemperPoints(world, pts)
      return
    }
    const tier = typeof spec === 'number' ? spec : spec?.tier
    if (!Number.isInteger(tier) || tier < 1 || tier > 4) return
    if (mode === 'field_shared') {
      if (world.playerLocation === 'training_grounds') return
      const day = Math.floor(world.timeMin / 1440)
      const used = ps.lastFieldTemperDay === day ? (ps.fieldTemperCountToday ?? 1) : 0
      if (used >= DAILY_FIELD_TEMPER_LIMIT) return
      const pts = calcTemperPoints(ps.tier, tier, 'field')
      ps.lastFieldTemperDay = day
      ps.fieldTemperCountToday = used + 1
      ps.lastFieldTemperPoints = pts
      _addTemperPoints(world, pts)
      return
    }
    gain(world, { enemyTier: tier, source: 'event' })
  }

  function settleFieldCombat(world, before, receipt) {
    if (!receipt || before.ruinState?.current || world.ruinState?.current ||
        world.playerLocation === 'training_grounds' || world.timeMin <= before.timeMin) return
    const day = Math.floor(world.timeMin / 1440)
    const beforeUsed = before.playerState?.lastFieldTemperDay === day ? (before.playerState?.fieldTemperCountToday ?? 1) : 0
    const ps = world.playerState
    const curUsed = ps.lastFieldTemperDay === day ? (ps.fieldTemperCountToday ?? 1) : 0
    const targetPts = calcTemperPoints(ps.tier, receipt, 'field')
    if (curUsed > beforeUsed) {
      // 本轮刚由 wilds_assist/shield_church 记入保底值，仅补齐同场战斗的高阶差额，不重复扣减当日次数
      const already = ps.lastFieldTemperPoints ?? 0
      ps.lastFieldTemperPoints = Math.max(already, targetPts)
      if (targetPts > already) _addTemperPoints(world, targetPts - already)
      return
    }
    if (beforeUsed >= DAILY_FIELD_TEMPER_LIMIT) return
    ps.lastFieldTemperDay = day
    ps.fieldTemperCountToday = beforeUsed + 1
    ps.lastFieldTemperPoints = targetPts
    if (targetPts > 0) _addTemperPoints(world, targetPts)
  }

  function phaseNumber(minute) {
    return Math.floor(minute / 1440) * DATA.PHASES.length +
      DATA.PHASES.findLastIndex(phase => phase.start <= minute % 1440)
  }

  function tick(world, beforeMin) {
    const ps = world.playerState
    const passedPhase = phaseNumber(world.timeMin) > phaseNumber(beforeMin)
    const passedDawn = Math.floor((world.timeMin - 360) / 1440) > Math.floor((beforeMin - 360) / 1440)
    for (const [id, tags] of Object.entries(world.tags || {})) {
      if (id !== 'player' && !u.own(world.npcs, id)) continue
      const timers = ps.conditionTimers?.[id] || {}
      const removed = []
      const location = id === 'player' ? world.playerLocation : world.npcs[id].location
      const resting = location === 'inn' && !world.ruinState?.current
      if (passedPhase) {
        removed.push('status_sleep_light', 'debuff_paralyzed')
        if (tags.includes('debuff_bleeding')) {
          timers.bleedingPhases = (timers.bleedingPhases ?? 0) + 1
          if (timers.bleedingPhases >= 2) {
            wound(world, id)
            removed.push('debuff_bleeding')
            delete timers.bleedingPhases
          }
        }
      }
      if (!resting || !tags.includes('debuff_heavy_wound')) delete timers.recoveryNights
      if (passedDawn) {
        removed.push('status_sleep_deep')
        if (id === 'player' && tags.includes('bond_aurora_90') && !world.ruinState?.current) {
          removed.push('debuff_light_wound')
        }
        if (resting) {
          removed.push('debuff_light_wound')
          if (tags.includes('debuff_heavy_wound')) {
            timers.recoveryNights = (timers.recoveryNights ?? 0) + 1
            if (timers.recoveryNights >= 3) {
              removed.push('debuff_heavy_wound')
              delete timers.recoveryNights
            }
          }
        }
      }
      for (const [tag, key] of [['debuff_poisoned', 'poisonSince'], ['debuff_starving', 'hungerSince']]) {
        if (!tags.includes(tag)) {
          delete timers[key]
          continue
        }
        timers[key] ??= beforeMin
        if (world.timeMin - timers[key] >= 1440) {
          wound(world, id)
          timers[key] += 1440
        }
      }
      if (world.timeMin >= (ps.sleepUntil?.[id] ?? Infinity)) {
        removed.push('status_sleep_comatose')
        delete ps.sleepUntil[id]
      }
      if (removed.some(tag => tags.includes(tag))) TAGS.apply(world, id, [], removed)
      if (Object.keys(timers).length) (ps.conditionTimers ||= {})[id] = timers
      else if (ps.conditionTimers) delete ps.conditionTimers[id]
    }
    tryAdvanceRealm(world)
  }

  function nextPhaseStart(timeMin) {
    const dayStart = Math.floor(timeMin / 1440) * 1440
    const local = timeMin % 1440
    const next = DATA.PHASES.find(phase => phase.start > local)
    return next ? dayStart + next.start : dayStart + 1440 + DATA.PHASES[0].start
  }

  function hasPendingResultEvent(world) {
    return (world.bg?.queue || []).some(e => e && e.status === 'pending' && e.mode === 'result')
  }

  function runAdvance(world, command) {
    const cfg = root.OKH_APP_CONFIG.buildConfig()
    const prevPending = new Set(Object.entries(world.bg?.eventStates || {})
      .filter(([, ev]) => ev?.status === 'pending').map(([k]) => k))
    const prevQueueIds = new Set((world.bg?.queue || [])
      .filter(e => e?.status === 'pending').map(e => e.id))
    const result = root.OKHBackground.advance(world, command, cfg)
    delete result.state.bg.receipts[command.id]
    const releasedInteractions = Object.entries(result.state.bg?.eventStates || {})
      .filter(([k, ev]) => ev?.status === 'pending' && !prevPending.has(k) &&
        cfg.events.find(def => def.id === ev.definitionId)?.mode === 'interaction')
      .map(([, ev]) => ev.definitionId)
    const releasedResults = (result.state.bg?.queue || [])
      .filter(e => e?.status === 'pending' && e.mode === 'result' && !prevQueueIds.has(e.id))
      .map(e => e.definitionId || e.id)
    if (releasedInteractions.length || releasedResults.length) {
      result.report = {
        ...(result.report || {}),
        ...(releasedInteractions.length ? { releasedInteractions } : {}),
        ...(releasedResults.length ? { releasedResults } : {})
      }
    }
    Object.assign(world, result.state)
    return result
  }

  /**
   * 计算零楼直结移动的路程耗时（分钟）：城内互转 30 分，涉山庄/荒原 60 分，涉黑兽人前哨 180 分
   * @param {string} from 出发地点 ID
   * @param {string} to 目标地点 ID
   * @returns {number}
   */
  function moveTravelMinutes(from, to) {
    if (!to || from === to) return 0
    if (from === 'wilds_camp' || to === 'wilds_camp') return 180
    if (from === 'wilds' || to === 'wilds' || from === 'manor' || to === 'manor') return 60
    return 30
  }

  function runLocal(world, spec, key = 'local:' + Date.now()) {
    u.check(spec && typeof spec === 'object', '无效的本地操作参数')
    const locLabel = root.OKH_APP_CONFIG?.LOCATIONS?.[world.playerLocation] || world.playerLocation
    if (spec.kind === 'adventure') {
      const cmd = String(spec.command || '').trim()
      u.check(cmd && !cmd.startsWith('选职'), '起始主职请在 0 楼开局确定')
      const verb = cmd.split(/\s+/)[0]
      order(u.clone(world), '【冒险】' + cmd, key)
      if (cmd === '行动 自动' || spec.autoSkip) {
        const steps = []
        let lastReport = null
        let storyPaused = false
        for (let i = 0; i < 12 && world.ruinState?.current; i++) {
          const raid = world.ruinState.current
          const block = raid.blocks[raid.currentBlockIndex]
          if (!block || ['branch', 'sanctum'].includes(block.type)) break
          const opts = roomOptions(world, raid)
          const safeFight = block.type === 'combat' && Math.max(0, ...members(world, raid).map(id => effectiveTier(world, id))) > block.enemyTier
          const choice = opts.includes('前进') ? '前进' : opts.includes('巧解') ? '巧解' : safeFight && opts.includes('交锋') ? '交锋' : null
          if (!choice) break
          const stepId = key + ':s' + i
          const res = runAdvance(world, { id: stepId, revision: 'local', toMin: world.timeMin, playerAction: '【冒险】行动 自动' })
          lastReport = res.report
          steps.push(world.playerState.lastAdventure || (block.name + '：' + choice))
          if (world.ruinState?.current?.shortage) break
          if (res.report?.releasedInteractions?.length || res.report?.releasedResults?.length) {
            storyPaused = true
            break
          }
        }
        u.check(steps.length > 0, '当前节点需要手动决策，请使用下方行动按钮或发楼演绎')
        const summary = steps.join('；')
        const nextRaid = world.ruinState?.current
        const nextBlock = nextRaid?.blocks?.[nextRaid.currentBlockIndex]
        const stopHint = storyPaused ? '途中触发了新的剧情动态，已暂停自动推进'
          : !nextRaid ? '遗迹已通关或已撤离'
            : nextRaid.shortage ? '补给耗尽被迫撤退'
              : nextBlock?.type === 'branch' ? `已在【${nextBlock.name}】停下（遇到分岔路口）`
                : nextBlock?.type === 'sanctum' ? `已在【${nextBlock.name}】停下（进入圣所密室）`
                  : nextBlock ? `已在【${nextBlock.name}】停下（需要手动决策）` : ''
        const fullMsg = stopHint ? `${summary}。${stopHint}，可直接发消息延续演绎或选择当前行动` : summary
        return { message: fullMsg, report: lastReport, digest: '在遗迹中推进：' + summary }
      }
      const beforeMin = world.timeMin
      const spent = Number.isSafeInteger(world.bg?.localTimeSpentMin) ? world.bg.localTimeSpentMin : 0
      if (verb === '休整') {
        u.check(!hasPendingResultEvent(world), '当前已有待演绎的新动态，请先发楼推进后再继续')
        u.check(!world.bg?.localRestUsed, '本轮已完成休整或休息，请先发送消息推进剧情')
        u.check(spent === 0 || spent + 240 <= 720, '本轮零楼累计耗时已达上限，请先发送消息推进剧情')
      }
      const res = runAdvance(world, { id: key, revision: 'local', toMin: world.timeMin, playerAction: '【冒险】' + cmd })
      const delta = Math.max(0, world.timeMin - beforeMin)
      if (delta > 0) {
        world.bg ||= {}
        world.bg.localTimeSpentMin = spent + delta
      }
      if (verb === '休整') {
        world.bg ||= {}
        world.bg.localRestUsed = true
      }
      const msg = world.playerState.lastAdventure || '操作已完成'
      const skipDigest = ['装配', '卸下'].includes(verb)
      return {
        message: msg,
        report: res.report,
        digest: skipDigest ? null : (verb === '进入' || verb === '行动' ? msg : `在${locLabel}${msg}`)
      }
    }
    if (spec.kind === 'economy') {
      const { op, tier, count, npc, item } = spec
      const minutes = op === 'work' ? (DATA.WORK_TERMS[tier]?.minutes ?? 0) : 0
      if (minutes > 0) {
        u.check(!hasPendingResultEvent(world), '当前已有待演绎的新动态，请先发楼推进后再继续')
      }
      const spent = Number.isSafeInteger(world.bg?.localTimeSpentMin) ? world.bg.localTimeSpentMin : 0
      if (minutes > 0 && spent > 0) {
        u.check(spent + minutes <= 720, '本轮零楼累计耗时已达上限（12 小时），请先发送消息推进剧情')
      }
      const goldBefore = world.playerState?.gold ?? 0
      const econ = { op, ...(tier ? { tier } : {}), ...(count !== undefined ? { count } : {}), ...(item ? { item } : {}), ...(npc ? { npc } : {}) }
      const res = runAdvance(world, {
        id: key, revision: 'local', toMin: world.timeMin + minutes, interactingIds: [],
        front: { economies: [econ] }
      })
      const goldGain = Math.max(0, (world.playerState?.gold ?? 0) - goldBefore)
      if (op === 'sell' && goldGain <= 0) {
        u.check(false, '该物品今日已达变卖上限或当前不可出售')
      }
      if (minutes > 0) {
        world.bg ||= {}
        world.bg.localTimeSpentMin = spent + minutes
      }
      const customEntry = item ? (world.playerState?.inventory || []).find(e => e?.custom === true && (e.id === item || e.name === item)) : null
      const itemLabel = item ? (DATA.ITEM_CATALOG?.[item]?.name || customEntry?.name || spec.label || item) : '战利品'
      const descMap = {
        buy_supply: `在${locLabel}购入 ${count || 1} 份补给`,
        donate: `在${locLabel}向塞西莉亚进行${tier === 'large' ? '大额' : '小额'}募捐`,
        sell: `在${locLabel}出售 ${count || 1} 件「${itemLabel}」，获得 ${goldGain} 金`,
        work: `在${locLabel}完成了${DATA.WORK_TERMS[tier]?.label || tier}（耗时 ${minutes / 60} 小时）`
      }
      const message = descMap[op] || '操作已完成'
      return { message, report: res.report, digest: message }
    }
    if (spec.kind === 'move') {
      u.check(u.own(root.OKH_APP_CONFIG?.LOCATIONS || {}, spec.to), '未知地点')
      if (world.playerLocation === spec.to) return { noChange: true, message: '已在当前地点' }
      u.check(!world.ruinState?.current, '探索遗迹途中无法直接移动至其他地点')
      u.check(!hasPendingResultEvent(world), '当前已有待演绎的新动态，请先发楼推进后再继续')
      const minutes = moveTravelMinutes(world.playerLocation, spec.to)
      const spent = Number.isSafeInteger(world.bg?.localTimeSpentMin) ? world.bg.localTimeSpentMin : 0
      if (minutes > 0 && spent > 0) {
        u.check(spent + minutes <= 720, '本轮零楼累计耗时已达上限（12 小时），请先发送消息推进剧情')
      }
      const res = runAdvance(world, {
        id: key, revision: 'local', toMin: world.timeMin + minutes, interactingIds: [],
        front: { playerLocation: spec.to }
      })
      if (minutes > 0) {
        world.bg ||= {}
        world.bg.localTimeSpentMin = spent + minutes
      }
      const targetName = root.OKH_APP_CONFIG.LOCATIONS[spec.to] || spec.to
      const costText = minutes >= 60 ? `${minutes / 60} 小时` : `${minutes} 分钟`
      return { message: `已前往${targetName}（耗时 ${costText}）`, report: res.report, digest: null }
    }
    if (spec.kind === 'inn_rest') {
      u.check(!world.ruinState?.current && world.playerLocation === 'inn', '须在断剑与麦酒旅店才可回房休息')
      u.check(!world.bg?.localRestUsed, '本轮已完成休整或休息，请先发送消息推进剧情')
      u.check(!hasPendingResultEvent(world), '当前已有待演绎的新动态，请先发楼推进后再继续')
      const hasPending = Object.values(world.bg?.eventStates || {}).some(ev => ev.status === 'pending')
      u.check(!hasPending, world.flags?.crystal_orb_unlocked
        ? '当前有待回应的异象浮想，请先在手札处理'
        : '当前尚有未了结的面对面事务，请先发楼回应')
      const targetMin = nextPhaseStart(world.timeMin)
      const delta = Math.max(0, targetMin - world.timeMin)
      const spent = Number.isSafeInteger(world.bg?.localTimeSpentMin) ? world.bg.localTimeSpentMin : 0
      if (delta > 0 && spent > 0) {
        u.check(spent + delta <= 720, '本轮零楼累计耗时已达上限，请先发送消息推进剧情')
      }
      const res = runAdvance(world, {
        id: key, revision: 'local', toMin: targetMin, interactingIds: [], front: {}
      })
      world.bg ||= {}
      world.bg.localRestUsed = true
      world.bg.localTimeSpentMin = spent + delta
      const message = '在断剑与麦酒旅店回房休息至下一时段'
      return { message, report: res.report, digest: message }
    }
    throw Error('未知的本地操作类型')
  }

  const _isEventPending = (world, defId) => (world.bg?.queue || []).some(q => q && (q.definitionId === defId || q.defId === defId) && q.status === 'pending')
  const _hasEventDelivered = (world, flagVal, ...pendingDefIds) => Boolean(flagVal) && !pendingDefIds.some(id => _isEventPending(world, id))

  /**
   * 计算当前公会委托是否处于冷却或 7 日额度上限，返回人类可读剩余时间
   * @param {Object} world 当前世界状态
   * @returns {string|null} 冷却提示文本，无冷却返回 null
   */
  function _guildCooldownHint(world) {
    const start = world.timeMin ?? 0
    const limits = DATA.WORK_LIMITS || { guildCooldownDays: 3, guildWindowDays: 7, guildStarts: 2 }
    const waitCd = DATA.workCooldownWait ? DATA.workCooldownWait(world, 'lastGuildCommission', start, limits.guildCooldownDays) : 0
    const recent = DATA.recentGuildStarts ? DATA.recentGuildStarts(world, start) : []
    const waitQuota = recent.length >= limits.guildStarts
      ? Math.max(0, Math.min(...recent) + limits.guildWindowDays * 1440 - start)
      : 0
    const waitMin = Math.max(waitCd, waitQuota)
    if (waitMin <= 0) return null
    const hours = Math.ceil(waitMin / 60)
    return hours >= 24 ? `${Math.ceil(hours / 24)} 天` : `${hours} 小时`
  }

  /**
   * 派生艾琳流亡期（counterattack < 100）的分步反攻筹备主目标
   * @param {Object} world 当前世界状态
   * @returns {Object} 主目标对象
   */
  function _deriveEileenFugitivePrimary(world) {
    const eileen = world.npcs?.eileen
    const ca = Math.round(eileen?.values?.counterattack ?? 0)
    if (ca >= 100) {
      return {
        tag: '反攻夺管',
        title: '潜回领主山庄夺回王室讯号管',
        detail: '反攻筹备已满（100/100），择机前往领主山庄展开夺管行动。',
        targetLoc: 'manor',
        actionLabel: '展开夺管',
        prompt: '反攻筹备已然就绪，我与艾琳商定按计划潜入领主山庄，伺机夺回王室魔能讯号管。'
      }
    }
    if (!eileen?.flags?.eileen_wilds_hunt_done) {
      return {
        tag: '流亡反攻',
        title: `筹备反攻，应对搜山追兵（${ca}/100）`,
        detail: '暂避城外荒原应对伯爵派出的搜山追兵并摸清换防动向，入夜注意避开城内宵禁。',
        targetLoc: 'wilds',
        actionLabel: '荒原戒备',
        prompt: '我与艾琳在城外荒原警戒周遭动静，提防伯爵派出的搜山追兵并伺机摸清山庄换防规律。'
      }
    }
    if (!eileen?.flags?.eileen_gulan_contacted && ca >= 30) {
      return DATA.availableGulan?.(world)
        ? {
            tag: '流亡反攻',
            title: `筹备反攻，白昼进城请托古兰（${ca}/100）`,
            detail: '白昼混在商旅中乔装进城，前往镇上请托古兰届时在外围牵制宗师供奉（入夜勿留城内）。',
            targetLoc: 'town',
            actionLabel: '乔装接头',
            prompt: '趁白昼商旅混杂，我与兜帽遮面的艾琳乔装进城，前往镇上寻找古兰商议外围牵制之事。'
          }
        : {
            tag: '流亡反攻',
            title: `筹备反攻，推演破局方案（${ca}/100）`,
            detail: '白昼在城外荒原与艾琳摊开草图，商定应对山庄宗师供奉的破局方案。',
            targetLoc: 'wilds',
            actionLabel: '推演方案',
            prompt: '趁白昼间隙，我与艾琳在城外荒原摊开山庄草图，细细推演应对山庄宗师供奉的破局方案。'
          }
    }
    const recon = eileen?.flags?.eileenReconCount ?? 0
    if (recon < 3) {
      return {
        tag: '流亡反攻',
        title: `筹备反攻，山庄外围踩点（${ca}/100）`,
        detail: `白昼赴城外荒原勘察领主山庄外围换防间隙（已完成 ${recon}/3 次），并留意在山庄当差的同伴情报。`,
        targetLoc: 'wilds',
        actionLabel: '外围踩点',
        prompt: '我与艾琳趁白昼摸到城外荒原高地，继续勘察领主山庄外围私兵的换防规律。'
      }
    }
    const aurora = world.npcs?.aurora
    const canAuroraIntel = Boolean(
      aurora && aurora.alive !== false && aurora.flags?.manor_service_active &&
      !aurora.flags?.aurora_left_manor && (aurora.values?.affection ?? 0) >= 80 &&
      !aurora.flags?.aurora_eileen_intel_given
    )
    return canAuroraIntel
      ? {
          tag: '流亡反攻',
          title: `筹备反攻，接头获取山庄内情（${ca}/100）`,
          detail: '外围踩点已齐，设法与在领主山庄当差的奥萝拉同地碰面，获取内室暗锁与换防情报。',
          targetLoc: 'inn',
          actionLabel: '私下接头',
          prompt: '外围踩点已就绪，我设法找个稳妥时机与奥萝拉私下碰面，探听领主山庄内室的暗锁与换防细节。'
        }
      : {
          tag: '流亡反攻',
          title: `筹备反攻，积蓄突破势能（${ca}/100）`,
          detail: '白昼可乔装入城接头或于城外荒原商议收拢线索，入夜注意避开城内宵禁。',
          targetLoc: 'wilds',
          actionLabel: '商议反攻',
          prompt: '我找艾琳低声商议接下来的反攻筹备，看看今日该去城内乔装接头还是先在城外荒原收拢线索。'
        }
  }

  /**
   * 派生常规公会五阶成长主目标（含委托冷却感知、已解锁核心遗迹点名与 3/3 收口）
   * @param {Object} world 当前世界状态
   * @param {number} rankIdx 当前公会阶位索引（0~4）
   * @param {number} merit 当前公会功绩
   * @returns {Object} 主目标对象
   */
  function _deriveRankPrimary(world, rankIdx, merit) {
    const cdHint = _guildCooldownHint(world)
    if (rankIdx === 0) {
      return {
        tag: '公会晋升',
        title: `积累功绩晋升青铜小队（${merit}/20）`,
        detail: cdHint
          ? `公会委托冷却中（约 ${cdHint} 后可再接），期间可先赴圣辉大教堂做差事、打零工或采买补给。`
          : '前往镇上承接见习委托，或赴圣辉大教堂做差事补贴盘缠。',
        targetLoc: cdHint ? 'church' : 'town'
      }
    }
    if (rankIdx === 1) {
      return {
        tag: '公会晋升',
        title: `积累功绩晋升白银小队（${merit}/60）`,
        detail: cdHint
          ? `公会委托冷却中（约 ${cdHint} 后可再接），期间可先赴教堂做差事或整备行囊补给。`
          : '前往镇上承接公会高难委托，晋升白银后可开放 II 阶遗迹勘探。',
        targetLoc: cdHint ? 'church' : 'town'
      }
    }
    const clearedCores = Array.isArray(world.ruinState?.clearedCores) ? world.ruinState.clearedCores : []
    if (rankIdx === 2) {
      const dragonCleared = clearedCores.includes('core_ruin_dragon_chasm')
      return {
        tag: '遗迹历练',
        title: `探索 II 阶遗迹并冲刺黄金小队（${merit}/120）`,
        detail: dragonCleared
          ? '前往城外荒原探索 II 阶遗迹积累功绩与实战积淀，冲刺黄金小队。'
          : '前往城外荒原探索 II 阶遗迹，也可挑战已解锁的核心遗迹「龙喉裂谷·先遣石殿」（古兰护送）。',
        targetLoc: 'wilds'
      }
    }
    if (rankIdx === 3) {
      const frostCleared = clearedCores.includes('core_ruin_frost_crypt')
      return {
        tag: '遗迹历练',
        title: `探索 III 阶遗迹并冲刺秘银小队（${merit}/200）`,
        detail: frostCleared
          ? '前往城外荒原挑战 III 阶遗迹与高阶魔物，积累功绩冲刺秘银小队。'
          : '前往城外荒原探索 III 阶遗迹，也可挑战已解锁的核心遗迹「寒霜墓道·殉道圣武士地宫」。',
        targetLoc: 'wilds'
      }
    }
    const cleared = clearedCores.length
    if (cleared >= 3) {
      return {
        tag: '秘银圆满',
        title: '三座边境核心遗迹均已首通（3/3）',
        detail: '边境深层核心遗迹已全部攻克，可自由探索高阶遗迹或专注同伴羁绊与局势收尾。',
        targetLoc: 'inn'
      }
    }
    const nextCoreId = ['core_ruin_dragon_chasm', 'core_ruin_frost_crypt', 'core_ruin_arcane_tower']
      .find(id => !clearedCores.includes(id))
    const nextCoreName = nextCoreId ? RUINS.catalog?.coreRuins?.[nextCoreId]?.name : null
    return {
      tag: '秘银试炼',
      title: `攻略边境深层核心遗迹（已首通 ${cleared}/3）`,
      detail: nextCoreName
        ? `前往城外荒原挑战尚未首通的核心遗迹「${nextCoreName}」，磨砺境界。`
        : '前往城外荒原进入深层核心遗迹，磨砺境界。',
      targetLoc: 'wilds'
    }
  }

  /**
   * 派生当前已接取委托与已曝光同伴明线（受防 1 回合抢跑剧透守卫约束）
   * @param {Object} world 当前世界状态
   * @returns {Array<Object>} 支线任务列表
   */
  function _deriveTasks(world) {
    const flags = world.flags || {}
    const tasks = []
    const weekly = DATA.getChurchWeeklyRuin(world)
    if (weekly) {
      tasks.push(weekly.ready
        ? { tag: '教堂周常', title: `回教堂交付「${weekly.biome.name}」采获物`, targetLoc: 'church' }
        : { tag: '教堂周常', title: `赴城外通关「${weekly.biome.name}」遗迹`, targetLoc: 'wilds' })
    }
    const ceciliaStage = world.npcs?.cecilia?.flags?.cecilia_quest_stage ?? 0
    if (ceciliaStage > 0 && !flags.baron_purged) {
      tasks.push(DATA.ceciliaReliefRuinCleared?.(world, world.npcs?.cecilia)
        ? { tag: '修道院救济', title: '回圣辉大教堂交付遗迹救济物资', targetLoc: 'church' }
        : { tag: '修道院救济', title: '赴城外荒原或对应遗迹筹措修道院救济物资', targetLoc: 'wilds' })
    }
    const ed = world.npcs?.ed
    const edWatchKnown = _hasEventDelivered(world, flags.ed_watch_store_done, 'ed_watch_store')
    if (flags.ed_permanently_joined && !flags.alice_rescued) {
      if (flags.alice_truth_revealed) {
        tasks.push({ tag: '爱丽丝线索', title: '携账目破绽赴镇上银月珠宝铺与席德对质营救爱丽丝', targetLoc: 'town' })
      } else if (edWatchKnown) {
        tasks.push({ tag: '爱丽丝线索', title: '白昼赴镇上银月珠宝铺探明爱丽丝受困真相', targetLoc: 'town' })
      } else if (ed?.flags?.ed_asked_sister_day) {
        tasks.push({ tag: '爱丽丝线索', title: '白昼带爱德赴镇上银月珠宝铺外观察动静', targetLoc: 'town' })
      }
    }
    const aurora = world.npcs?.aurora
    if (aurora && aurora.alive !== false && !aurora.flags?.aurora_left_manor && !aurora.flags?.aurora_purged_with_baron) {
      if (aurora.flags?.aurora_resign_failed && !flags.baron_purged) {
        tasks.push({
          tag: '同伴明线',
          title: '奥萝拉山庄辞职遭扣受阻，待推翻伯爵后解救',
          targetLoc: DATA.isEileenFugitive(world) ? 'wilds' : 'town'
        })
      } else if ((world.tags?.aurora || []).includes('tag_aurora_resign_determined')) {
        tasks.push({ tag: '同伴明线', title: '工作日陪同奥萝拉前往领主山庄交涉辞职', targetLoc: 'manor' })
      } else if (_hasEventDelivered(world, aurora.flags?.aurora_debt_disclosed, 'aurora_debt_disclose') && (aurora.values?.debt_pressure ?? 0) > 0) {
        tasks.push({ tag: '同伴明线', title: `协助奥萝拉筹措旧债（尚余 ${Math.round(aurora.values.debt_pressure * 10)} 金）`, targetLoc: 'town' })
      }
    }
    const nise = world.npcs?.nise
    if (nise && nise.alive !== false && !nise.flags?.casino_debt_frozen && !nise.flags?.nise_fled_casino &&
        _hasEventDelivered(world, nise.flags?.nise_debt_known, 'nise_debt_confess') && (nise.values?.gamble_debt ?? 0) > 0) {
      tasks.push({ tag: '同伴明线', title: `筹措金币清偿妮丝赌场欠款（尚余 ${Math.round(nise.values.gamble_debt * 10)} 金）`, targetLoc: 'town' })
    }
    const isna = world.npcs?.isna
    if (isna && isna.alive !== false && isna.monitored !== false) {
      const isnaHelpKnown = _hasEventDelivered(world, isna.flags?.isna_help_real, 'isna_camp_ambush_pendant', 'isna_rat_signal_arrive')
      if (isnaHelpKnown && (isna.flags?.isna_camp_distress || isna.flags?.captured_orc) &&
          !isna.flags?.isna_fallen_orc && !isna.flags?.isna_captured_ed) {
        tasks.push({
          tag: '同伴急援',
          title: DATA.availableGulan?.(world) ? '尽快会合古兰赴黑兽人前哨营救伊丝娜' : '尽快动身赴黑兽人前哨营救伊丝娜',
          targetLoc: 'wilds_camp'
        })
      } else if (isna.stage === 2 && isna.flags?.isnaMudTruthKnown &&
          !isna.flags?.isnaMudSealCleared && !isna.flags?.isna_fallen_orc && !isna.flags?.isna_mud_hopeless_fled) {
        tasks.push({ tag: '同伴明线', title: '白昼尽快请塞西莉亚或古兰为伊丝娜拔除兽人血契', targetLoc: 'church' })
      }
    }
    return tasks
  }

  /**
   * 纯函数派生当前小队的零剧透旅途指引（供手札指引栏与 LLM 动态账本共用同一真源）
   * @param {Object} world 当前世界状态
   * @returns {{ guild: Object, primary: Object, tasks: Array<Object>, alerts: Array<Object> }}
   */
  function deriveJourneyGuide(world) {
    const ps = world.playerState || {}
    const rankIdx = Math.max(0, guildRank(world))
    const curGuild = guilds[rankIdx] || guilds[0]
    const nextGuild = guilds[rankIdx + 1] || null
    const merit = Number.isFinite(ps.guild_merit) ? ps.guild_merit : 0
    const prevReq = curGuild?.meritReq ?? 0
    const nextReq = nextGuild?.meritReq ?? null
    const progressPct = nextReq !== null
      ? Math.max(0, Math.min(100, Math.round(((merit - prevReq) / Math.max(1, nextReq - prevReq)) * 100)))
      : 100
    const guild = {
      id: curGuild?.id || 'guild_novice',
      name: curGuild?.name || '见习小队',
      rankIdx,
      merit,
      nextName: nextGuild?.name || null,
      nextMerit: nextReq,
      progressPct
    }

    const flags = world.flags || {}
    const raid = world.ruinState?.current
    const arrivedKnown = _hasEventDelivered(world, flags.arrived_oakhaven, 'ed_arrive_oakhaven')
    const edJoinedKnown = _hasEventDelivered(world, flags.ed_joined, 'ed_wagon_rescue')
    let primary
    if (raid) {
      primary = {
        tag: '遗迹探索',
        title: `正在探索 · ${raid.name}`,
        detail: '前往「地点交互」页选择当前区域行动，推进探索或择机撤退。',
        targetLoc: world.playerLocation
      }
    } else if (!arrivedKnown) {
      if (!edJoinedKnown) {
        primary = {
          tag: '旅途启程',
          title: '沿官道赶赴奥克赫斯城落脚',
          detail: '趁天色未暗核点营地干粮与行囊，整队沿官道向东行进。',
          targetLoc: null,
          actionLabel: '整队启程',
          prompt: '我清点了一遍行囊干粮，招呼众人收拾营地，趁天色未暗沿官道继续赶往奥克赫斯城。'
        }
      } else {
        primary = {
          tag: '护送进城',
          title: '照看获救孩童并带队前往奥克赫斯城',
          detail: '沿官道尽快入城安顿，再做后续打算。',
          targetLoc: null,
          actionLabel: '带队入城',
          prompt: '我安顿好途中救下的孩童，招呼同伴沿官道加快脚步，尽快抵达奥克赫斯城落脚。'
        }
      }
    } else if (!flags.crystal_orb_unlocked) {
      primary = {
        tag: '初抵边城',
        title: '在奥克赫斯镇上落脚打探',
        detail: '先去镇上商业街逛逛，并前往冒险者公会了解委托与行情。',
        targetLoc: 'town',
        actionLabel: '镇上逛逛',
        prompt: '我在奥克赫斯镇上的商业街四处走走，顺便打探冒险者公会与镇内近况。'
      }
    } else if (DATA.hasEileenSignal(world) && !flags.baron_purged) {
      primary = {
        tag: '大势将至',
        title: '静候狮鹫骑士团明日抵达奥克赫斯',
        detail: '王室魔能讯号管已激发，妥善休整守候至明日清算落定。',
        targetLoc: 'inn',
        actionLabel: '静候天明',
        prompt: '我嘱咐同伴保持戒备、各自休整，静候兰开斯特狮鹫骑士团明日抵达奥克赫斯。'
      }
    } else if (DATA.isEileenFugitive(world)) {
      primary = _deriveEileenFugitivePrimary(world)
    } else if (DATA.eileenEscortOpen(world, world.npcs?.eileen) && !_isEventPending(world, 'eileen_escort_offer')) {
      primary = {
        tag: '限时委托',
        title: '城内公会告示板挂出王室特派护送委托',
        detail: '委托限时悬挂三日，可前往镇上冒险者公会查看详情。',
        targetLoc: 'town',
        actionLabel: '查看告示',
        prompt: '我走到镇上冒险者公会告示板前，仔细查看那份新挂出的密封护送委托。'
      }
    } else {
      primary = _deriveRankPrimary(world, rankIdx, merit)
    }

    const tasks = arrivedKnown && !raid ? _deriveTasks(world) : []

    const alerts = []
    if (arrivedKnown && !raid) {
      const gold = ps.gold ?? 0
      if (flags.inn_arrears || gold < 10) {
        alerts.push({
          tag: '盘缠吃紧',
          title: flags.inn_arrears ? `旅店已欠账（余 ${gold} 金），建议赴镇上做工或接委托` : `盘缠偏紧（余 ${gold} 金），建议赴镇上接委托或做散工`,
          targetLoc: 'town'
        })
      }
      const supplyCount = (ps.inventory || []).find(it => it && !it.custom && it.id === 'supply')?.count ?? 0
      if (flags.supply_shortage || (world.playerLocation === 'wilds' && supplyCount < 5)) {
        alerts.push({
          tag: '补给告急',
          title: `随身补给不足（当前 ${supplyCount} 份），建议赴镇上采买`,
          targetLoc: 'town'
        })
      }
      const wounded = ['player', ...Object.keys(world.npcs || {})].some(id => {
        const list = world.tags?.[id] || []
        return list.includes('debuff_heavy_wound') || list.includes('debuff_light_wound')
      })
      if (wounded) {
        alerts.push({ tag: '伤势待治', title: '队伍有人负伤，可赴圣辉大教堂疗伤或使用药膏', targetLoc: 'church' })
      }
    }

    return { guild, primary, tasks, alerts }
  }

  root.OKH_APP_ADVENTURE = Object.freeze({ guilds, guildRank, syncRanks, effectiveTier, moveTravelMinutes, deriveJourneyGuide, shopMedicines, usableMedicines: shopMedicines, initialize, startingSkills, chooseClass, calcTemperPoints, tryAdvanceRealm, temperFromEvent, gain, isAvailable, roomOptions, apply, runLocal, tick, settleFieldCombat })
})(globalThis)


