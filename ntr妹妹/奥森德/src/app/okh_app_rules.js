/**
 * @module okh_app_rules
 * @updated 2026-12-15 01:08
 * @status  active
 * @reason  零新标签后台智能化：直抵城镇自动按 ed_declined 承接、同地同行同伴自动跟随、全员六女角同房护夜防传送及奥萝拉跨地还债
 * @deps    OKH_APP_DATA
 * @provides { getAffectionTier, isFugitiveSyncedNpc, syncWorld, isMetricLocked, onStageChange, canMove, applyPrologueSteps, resolveRoom, resolveBonds, listAvailableBonds, resolveEconomy }
 */
(function (root) {
  'use strict'

  const DATA = root.OKH_APP_DATA
  const DAILY = root.OKH_APP_DAILY
  if (!DATA) throw Error('rules 缺少 OKH_APP_DATA')

  const TOWN_LOCATION_SET = new Set(DATA.TOWN_LOCATIONS)

  function getAffectionTier(value) {
    const score = Number.isFinite(value) ? value : 0
    if (score >= 90) return 'love'
    if (score >= 70) return 'intimate'
    if (score >= 40) return 'friendly'
    return 'ordinary'
  }

  const isFugitiveActive = DATA.isEileenFugitive

  function isFugitiveSyncedNpc(world, npc) {
    if (!isFugitiveActive(world) || !npc) return false
    if (npc.alive === false || npc.monitored === false || (npc.stage ?? 0) >= 3) return false
    if (npc.id === 'eileen') {
      return !npc.flags?.eileen_captured && !npc.flags?.eileen_returned_capital
    }
    if (npc.id === 'isna') {
      return Boolean(npc.flags?.eileen_isna_helped) &&
        !npc.flags?.captured_orc &&
        !npc.flags?.isna_fallen_orc &&
        !npc.flags?.isna_captured_ed &&
        !npc.flags?.isna_fallen_labyrinth
    }
    if (npc.id === 'nise') {
      return Boolean(npc.flags?.eileen_nise_helped) && !npc.flags?.nise_fled_casino
    }
    return false
  }

  function syncWorld(world, ctx) {
    if (!isFugitiveActive(world)) return
    for (const id of ['isna', 'nise', 'eileen']) {
      const npc = world?.npcs?.[id]
      if (!isFugitiveSyncedNpc(world, npc)) continue
      if (npc.location !== world.playerLocation) {
        if (npc.activity?.kind === 'ordinary' && ctx?.activity?.finish) {
          ctx.activity.finish(npc, world.timeMin, 'fugitive-squad-sync')
        }
        npc.location = world.playerLocation
      }
    }
  }

  function isMetricLocked(world, npc, name) {
    if (!npc || name !== 'affection' || npc.hasAffection === false) return false
    return Boolean((npc.stage ?? 0) >= 3 || npc.flags?.affection_locked)
  }

  function onStageChange(world, npc, prevStage, toStage) {
    if (!npc || toStage < 3 || npc.hasAffection === false) return
    if (npc.values && Object.hasOwn(npc.values, 'affection')) {
      npc.values.affection = Math.min(npc.values.affection, 50)
    }
    npc.flags = { ...(npc.flags || {}), affection_locked: true }
  }

  function canMove(world, to, npc) {
    if (!Object.hasOwn(DATA.LOCATIONS, to)) return false
    if (!npc && world.ruinState?.current && to !== world.playerLocation) return false
    if (!world?.flags?.arrived_oakhaven && TOWN_LOCATION_SET.has(to)) return false
    if (npc && isFugitiveSyncedNpc(world, npc) && to !== world.playerLocation) return false
    if (npc?.id === 'isna' && to === 'wilds_camp' && world?.tags?.isna?.includes('isna_orc_phobia')) return false
    return true
  }

  const SQUAD_FOLLOW_IDS = new Set(['gulan', 'isna', 'nise', 'aurora', 'eileen', 'ed'])
  const ROOM_COMPANION_IDS = new Set(['gulan', 'isna', 'nise', 'aurora', 'eileen', 'cecilia'])

  /**
   * 判断同伴是否处于可随玩家自动同行的自由在队状态（防误拉修女塞西莉亚或被俘/值守/重要活动中的角色）
   * @param {Object} world 当前世界状态
   * @param {Object} npc 同伴对象
   * @param {string} to 目标地点 ID
   * @returns {boolean}
   */
  function canFollowPlayer(world, npc, to) {
    if (!npc || !SQUAD_FOLLOW_IDS.has(npc.id)) return false
    if (npc.monitored !== true || npc.alive === false || (npc.stage ?? 0) >= 3) return false
    const f = npc.flags || {}
    if (f.captured_orc || f.captured_manor || f.eileen_captured || f.ed_home_visiting || f.nise_casino_busy_today) return false
    if (npc.activity && npc.activity.kind !== 'ordinary') return false
    const day = Math.floor((world?.timeMin ?? 0) / 1440) + 1
    if (npc.id === 'aurora' && f.manor_service_active && !f.aurora_left_manor && !world?.flags?.baron_purged &&
        !DATA.isWeekendDay(day) && npc.location === 'manor') return false
    return canMove(world, to, npc)
  }

  function applyPrologueSteps(world, steps) {
    const out = []
    let arrivedNow = Boolean(world.flags?.arrived_oakhaven)
    let edNow = Boolean(world.flags?.ed_joined)
    let edDeclinedNow = Boolean(world.flags?.ed_declined)

    for (const flag of steps || []) {
      if (flag === 'ed_joined' && !edNow) {
        edNow = true
        edDeclinedNow = false
        out.push({ target: 'world', worldFlags: { ed_joined: true, ed_declined: false, edJoinedAtMin: world.timeMin ?? 0 } })
        if (world.npcs?.ed) {
          out.push({ target: 'ed', monitored: true, move: world.playerLocation || 'wilds' })
        }
      } else if (flag === 'ed_declined' && !edDeclinedNow) {
        edDeclinedNow = true
        edNow = false
        out.push({
          target: 'world',
          worldFlags: {
            ed_declined: true,
            ed_joined: false,
            ed_custody_active: false,
            ed_permanently_joined: false,
            edJoinedAtMin: world.timeMin ?? 0
          }
        })
        if (world.npcs?.ed) {
          out.push({
            target: 'ed',
            monitored: false,
            npcFlags: { ed_custody_active: false, ed_home_visiting: false }
          })
        }
      } else if (flag === 'arrived_oakhaven' && !arrivedNow) {
        arrivedNow = true
        const day = Math.floor((world.timeMin ?? 0) / 1440) + 1
        const arriveFlags = { arrived_oakhaven: true, arrivedDay: day, arrivedOakhavenAtMin: world.timeMin }
        // 若玩家未触发/未理会路边马车直抵奥克赫斯，自动按未收留爱德（ed_declined）放行进镇并保持暗线运转，消除荒原死锁
        if (!edNow && !edDeclinedNow) {
          edDeclinedNow = true
          Object.assign(arriveFlags, {
            ed_declined: true,
            ed_joined: false,
            ed_custody_active: false,
            ed_permanently_joined: false,
            edJoinedAtMin: world.timeMin ?? 0
          })
          if (world.npcs?.ed) {
            out.push({ target: 'ed', monitored: false, npcFlags: { ed_custody_active: false, ed_home_visiting: false } })
          }
        }
        // 若提前救下爱德后未在野外过夜即直抵奥克赫斯，视为途中已转醒，避免抵镇托孤事件被 ed_awake 永久阻塞
        if (edNow && !world.flags?.ed_awake) {
          arriveFlags.ed_awake = true
          if (world.npcs?.ed) out.push({ target: 'ed', npcFlags: { ed_awake: true } })
        }
        out.push({ target: 'world', worldFlags: arriveFlags })
        for (const id of ['gulan', 'isna', 'nise', 'aurora', 'ed']) {
          const npc = world.npcs?.[id]
          if (id === 'ed') {
            if (edNow && npc && npc.location === 'wilds') out.push({ target: 'ed', move: 'inn' })
            else if (edDeclinedNow && npc) out.push({ target: 'ed', move: 'town', forceMove: true })
            continue
          }
          if (npc && npc.location === 'wilds') {
            out.push({ target: id, move: 'inn' })
          }
        }
      }
    }
    return out
  }

  function resolveRoom(world, room, ctx) {
    const current = world.flags?.playerRoomTarget
    const isNightPhase = ['night', 'deep_night'].includes(ctx.phase?.id)
    const canCoRoom = (id, requireGulan90) => {
      if (!ROOM_COMPANION_IDS.has(id) || !world.flags?.arrived_oakhaven || !isNightPhase) return false
      const npc = world.npcs?.[id]
      if (!npc || npc.monitored !== true || npc.alive === false || (npc.stage ?? 0) >= 3) return false
      if (id === 'gulan') {
        if (world.playerLocation !== 'inn' || npc.location !== 'inn') return false
        return requireGulan90
          ? (npc.values?.affection ?? 0) >= 90
          : ((npc.stage ?? 0) < 2 || (npc.values?.affection ?? 0) >= 90)
      }
      // 其余五位女角色允许在旅店或教堂（塞西莉亚）纯同住护夜，防跨夜排程误传走
      const allowedLocs = id === 'cecilia' ? ['inn', 'church'] : ['inn']
      return allowedLocs.includes(world.playerLocation) && npc.location === world.playerLocation
    }
    if (!room) {
      if (!current || !ROOM_COMPANION_IDS.has(current)) return []
      const stillValid = canCoRoom(current, false)
      if (!stillValid) return [{ target: 'world', worldFlags: { playerRoomTarget: null } }]
      return current === 'gulan' ? [{ target: 'world', worldFlags: { lastGulanRoomMin: world.timeMin } }] : []
    }
    if (room.state === 'separate') {
      return [{ target: 'world', worldFlags: { playerRoomTarget: null } }]
    }
    const ok = room.state === 'together' && canCoRoom(room.npc, true)
    return [{
      target: 'world',
      worldFlags: ok
        ? { playerRoomTarget: room.npc, ...(room.npc === 'gulan' ? { lastGulanRoomMin: world.timeMin } : {}) }
        : { playerRoomTarget: null }
    }]
  }

  function appendNovelty(flags, rawItem) {
    const item = typeof rawItem === 'string' ? rawItem.trim() : ''
    if (!item || item.length > 24) return null
    const list = Array.isArray(flags?.seenNovelties) ? flags.seenNovelties : []
    const norm = item.toLowerCase()
    if (list.some(entry => String(entry).trim().toLowerCase() === norm)) return null
    const nextList = list.concat(item).slice(-50)
    const totalNovelties = (Number.isFinite(flags?.totalNovelties) ? flags.totalNovelties : list.length) + 1
    return { seenNovelties: nextList, totalNovelties }
  }

  const BOND_HANDLERS = {
    gulan: {
      spar: ({ world, npc, phase }) => {
        if (!['morning', 'afternoon'].includes(phase.id) || npc.flags?.gulan_spar_today) return null
        if (world.flags?.arrived_oakhaven && npc.location === 'training_grounds') {
          return { add: { affection: 2 }, npcFlags: { gulan_spar_today: true } }
        }
        if (npc.location === 'wilds') {
          return { add: { affection: 1 }, npcFlags: { gulan_spar_today: true } }
        }
        return null
      },
      care: ({ npc, phase }) => {
        if (npc.flags?.gulan_care_today) return null
        if (npc.location === 'wilds' || (npc.location === 'inn' && ['morning', 'night'].includes(phase.id))) {
          return { add: { affection: 1 }, npcFlags: { gulan_care_today: true } }
        }
        return null
      },
      gear: ({ npc }) =>
        ['inn', 'training_grounds', 'wilds'].includes(npc.location) && !npc.flags?.gulan_gear_today
          ? { add: { affection: 1 }, npcFlags: { gulan_gear_today: true } } : null,
      guild_report: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && npc.flags?.player_guild_job_done
          ? { add: { affection: 2 }, npcFlags: { player_guild_job_done: false } } : null,
      wilds_assist: ({ world, npc }) =>
        ['wilds', 'wilds_camp'].includes(npc.location) &&
        !(npc.location === 'wilds_camp' && world?.tags?.isna?.includes('isna_orc_phobia'))
          ? { add: { affection: 3 }, exemptCap: true } : null,
      calm: ({ world, npc }) =>
        (npc.values.affection ?? 0) >= 70 && npc.stage >= 1 && npc.stage <= 2 &&
        (world.timeMin - (npc.flags?.lastCalmMin ?? -9999)) >= 4320
          ? { add: { affection: 2, blood_density: -2 }, npcFlags: { lastCalmMin: world.timeMin } } : null,
      confide: ({ npc }) =>
        !npc.flags?.gulan_confide_today
          ? { add: { affection: 2 }, npcFlags: { gulan_confide_today: true } } : null,
      watch: ({ npc, phase }) =>
        ['wilds', 'inn'].includes(npc.location) && ['night', 'deep_night'].includes(phase.id) &&
        !npc.flags?.gulan_watch_today
          ? { add: { affection: 1 }, npcFlags: { gulan_watch_today: true } } : null,
      duty: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && ['town', 'inn', 'wilds'].includes(npc.location) &&
        !npc.flags?.gulan_duty_today
          ? { add: { affection: 2 }, npcFlags: { gulan_duty_today: true } } : null,
      offend: () => ({ add: { affection: -5 }, exemptCap: true })
    },
    isna: {
      comfort: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && world.playerLocation === 'inn' && npc.location === 'inn' &&
        !npc.flags?.gold_desire_frozen && (npc.values.affection ?? 0) >= 60 &&
        (world.timeMin - (npc.flags?.lastComfortMin ?? -9999)) >= 2880
          ? {
              goldCost: 2,
              add: { gold_desire: -2, affection: 2 },
              npcFlags: { isna_comforted_today: true, lastComfortMin: world.timeMin }
            }
          : null,
      steady_work: ({ world, npc, phase }) =>
        world.flags?.arrived_oakhaven && ['morning', 'afternoon'].includes(phase.id) &&
        ['town', 'wilds'].includes(npc.location) && !npc.flags?.isna_steady_today
          ? { add: { affection: 2 }, npcFlags: { isna_worked_today: true, isna_steady_today: true } }
          : null,
      share_food: ({ npc }) =>
        ['wilds', 'inn'].includes(npc.location) && !npc.flags?.isna_share_food_today
          ? { add: { affection: 1 }, npcFlags: { isna_share_food_today: true } } : null,
      scout_chat: ({ npc }) =>
        ['wilds', 'inn', 'town'].includes(npc.location) && !npc.flags?.isna_scout_today
          ? { add: { affection: 1 }, npcFlags: { isna_scout_today: true } } : null,
      gift: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && ['inn', 'town'].includes(npc.location) && !npc.flags?.isna_gift_today
          ? { goldCost: 2, add: { affection: 2 }, npcFlags: { isna_gift_today: true } } : null,
      wilds_assist: ({ world, npc }) =>
        ['wilds', 'wilds_camp'].includes(npc.location) &&
        !(npc.location === 'wilds_camp' && world?.tags?.isna?.includes('isna_orc_phobia'))
          ? { add: { affection: 3 }, exemptCap: true } : null,
      offend: () => ({ add: { affection: -5 }, exemptCap: true })
    },
    nise: {
      tease_back: ({ npc }) =>
        ['wilds', 'inn', 'town'].includes(npc.location) && !npc.flags?.nise_tease_today
          ? { add: { affection: 1 }, npcFlags: { nise_tease_today: true } } : null,
      magic_help: ({ npc }) =>
        !npc.flags?.nise_magic_today
          ? { add: { affection: 1, curiosity: -1 }, npcFlags: { nise_magic_today: true } } : null,
      night_chat: ({ npc, phase }) =>
        ['wilds', 'inn'].includes(npc.location) && ['night', 'deep_night'].includes(phase.id) &&
        !npc.flags?.nise_night_today
          ? { add: { affection: 1 }, npcFlags: { nise_night_today: true } } : null,
      treat: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && ['inn', 'town'].includes(npc.location) && !npc.flags?.nise_treat_today
          ? { goldCost: 2, add: { affection: 2 }, npcFlags: { nise_treat_today: true } } : null,
      escort: ({ world, npc, phase }) =>
        world.flags?.arrived_oakhaven && ['morning', 'afternoon'].includes(phase.id) &&
        ['town', 'wilds', 'wilds_camp'].includes(npc.location) && !npc.flags?.nise_escort_today
          ? { add: { affection: 2 }, npcFlags: { nise_escort_today: true } } : null,
      wilds_assist: ({ world, npc }) =>
        ['wilds', 'wilds_camp'].includes(npc.location) &&
        !(npc.location === 'wilds_camp' && world?.tags?.isna?.includes('isna_orc_phobia'))
          ? { add: { affection: 3 }, exemptCap: true } : null,
      guide: ({ world, npc, item }) => {
        if ((world.timeMin - (npc.flags?.lastGuideMin ?? -9999)) < 2880) return null
        const noveltyPatch = item ? appendNovelty(npc.flags, item) : null
        return {
          add: { affection: 2, curiosity: -4 },
          npcFlags: { lastGuideMin: world.timeMin, ...(noveltyPatch || {}) }
        }
      },
      novelty: ({ npc, item, day }) => {
        const used = npc.flags?.nise_novelty_day === day ? (npc.flags?.nise_novelty_count ?? 0) : 0
        if (used >= 2) return null
        const noveltyPatch = appendNovelty(npc.flags, item)
        if (!noveltyPatch) return null
        return {
          add: { curiosity: 3, affection: 1 },
          npcFlags: { ...noveltyPatch, nise_novelty_day: day, nise_novelty_count: used + 1 }
        }
      },
      offend: () => ({ add: { affection: -5, curiosity: 5 }, exemptCap: true })
    },
    aurora: {
      help_chores: ({ npc }) =>
        ['wilds', 'inn', 'town'].includes(npc.location) && !npc.flags?.aurora_chores_today
          ? { add: { affection: 1 }, npcFlags: { aurora_chores_today: true } } : null,
      heal_care: ({ npc }) =>
        ['wilds', 'wilds_camp', 'inn', 'church'].includes(npc.location) &&
        !npc.flags?.aurora_heal_today
          ? { add: { affection: 2 }, npcFlags: { aurora_heal_today: true } } : null,
      reassure: ({ npc, phase }) =>
        ['wilds', 'inn', 'church'].includes(npc.location) && ['night', 'deep_night'].includes(phase.id) &&
        !npc.flags?.aurora_reassure_today
          ? { add: { affection: 2 }, npcFlags: { aurora_reassure_today: true } } : null,
      church_visit: ({ world, npc, day }) => {
        if (!world.flags?.arrived_oakhaven || npc.location !== 'church' || npc.flags?.aurora_church_today) return null
        return DATA.isWeekendDay(day)
          ? { add: { affection: 2 }, exemptAdd: { affection: 3 }, npcFlags: { aurora_church_today: true } }
          : { add: { affection: 2 }, npcFlags: { aurora_church_today: true } }
      },
      gift: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && ['inn', 'town', 'church'].includes(npc.location) && !npc.flags?.aurora_gift_today
          ? { goldCost: 2, add: { affection: 2 }, npcFlags: { aurora_gift_today: true } } : null,
      wilds_assist: ({ world, npc }) =>
        ['wilds', 'wilds_camp'].includes(npc.location) &&
        !(npc.location === 'wilds_camp' && world?.tags?.isna?.includes('isna_orc_phobia'))
          ? { add: { affection: 3 }, exemptCap: true } : null,
      offend: () => ({ add: { affection: -5 }, exemptCap: true })
    },
    eileen: {
      care_watch: ({ world, npc }) =>
        (DATA.isEileenFugitive(world) || (world.flags?.baron_purged && !npc.flags?.eileen_returned_capital)) &&
        !npc.flags?.eileen_captured &&
        (npc.values.affection ?? 0) < 70 && !npc.flags?.eileen_care_today
          ? { add: { affection: 1 }, npcFlags: { eileen_care_today: true } } : null,
      encourage: ({ world, npc }) =>
        (DATA.isEileenFugitive(world) || (world.flags?.baron_purged && !npc.flags?.eileen_returned_capital)) &&
        !npc.flags?.eileen_captured &&
        !npc.flags?.eileen_encourage_today
          ? { add: { affection: 2 }, npcFlags: { eileen_encourage_today: true } } : null,
      offend: ({ world, npc }) =>
        (DATA.isEileenFugitive(world) || world.flags?.baron_purged) &&
        !npc.flags?.eileen_captured && !npc.flags?.eileen_returned_capital
          ? { add: { affection: -3 }, exemptCap: true } : null
    },
    cecilia: {
      mass_pray: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && npc.location === 'church' && npc.stage < 3 && !npc.flags?.affection_locked && !npc.flags?.cecilia_mass_today
          ? { add: { affection: 1 }, npcFlags: { cecilia_mass_today: true } } : null,
      help_orphans: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && npc.location === 'church' && npc.stage < 3 && !npc.flags?.affection_locked && !npc.flags?.cecilia_orphans_today
          ? { add: { affection: 2 }, npcFlags: { cecilia_orphans_today: true } } : null,
      herb_assist: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && npc.location === 'church' && npc.stage < 3 && !npc.flags?.affection_locked && !npc.flags?.cecilia_herb_today
          ? { add: { affection: 2, orphanage_funds: 1 }, npcFlags: { cecilia_herb_today: true, ceciliaAppealDays: 0 } } : null,
      night_talk: ({ world, npc, phase }) =>
        world.flags?.arrived_oakhaven && npc.location === 'church' && npc.stage < 3 && !npc.flags?.affection_locked &&
        ['night', 'deep_night'].includes(phase.id) && (npc.values.affection ?? 0) >= 40 && !npc.flags?.cecilia_night_today
          ? { add: { affection: 2 }, npcFlags: { cecilia_night_today: true } } : null,
      church_gift: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && npc.location === 'church' && npc.stage < 3 && !npc.flags?.affection_locked && !npc.flags?.cecilia_gift_today
          ? { goldCost: 2, add: { affection: 2, orphanage_funds: 1 }, npcFlags: { cecilia_gift_today: true, ceciliaAppealDays: 0 } } : null,
      shield_church: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && npc.location === 'church' && npc.stage < 3 && !npc.flags?.affection_locked && !npc.flags?.cecilia_shield_today
          ? { add: { affection: 4 }, exemptCap: true, npcFlags: { cecilia_shield_today: true } } : null,
      offend: ({ world, npc }) =>
        world.flags?.arrived_oakhaven && npc.stage < 3 && !npc.flags?.affection_locked
          ? { add: { affection: -5 }, exemptCap: true } : null
    },
    ed: {
      ask_intel: ({ world, npc, day }) =>
        world.flags?.arrived_oakhaven && npc.monitored === true && npc.alive !== false && npc.flags?.ed_intel_day !== day
          ? { npcFlags: { ed_intel_day: day }, worldFlags: { ed_last_intel_day: day } } : null,
      teach_skills: ({ npc, day }) => {
        if (npc.monitored !== true || npc.alive === false) return null
        const curCount = npc.flags?.ed_teach_count ?? 0
        if (npc.flags?.ed_stealth_ready && curCount >= 3) return null
        const nextCount = curCount + 1
        // 3 = 定稿门槛：累计指导求生常识达 3 次解锁潜行放哨与掩护能力
        const stealthReady = Boolean(npc.flags?.ed_stealth_ready || nextCount >= 3)
        return {
          npcFlags: { ed_teach_day: day, ed_teach_count: nextCount, ed_stealth_ready: stealthReady },
          ...(stealthReady ? { worldFlags: { ed_stealth_ready: true } } : {})
        }
      },
      ask_sister: ({ world, npc, day }) =>
        world.flags?.ed_permanently_joined && npc.monitored === true && npc.alive !== false
          ? { npcFlags: { ed_asked_sister_day: day } } : null
    }
  }

  /**
   * 判定指定角色当前是否处于可参与日常羁绊的在队/在场状态
   * @param {Object} world 当前世界状态
   * @param {Object} npc 角色对象
   * @returns {boolean}
   */
  function _isBondCandidateNpc(world, npc) {
    if (!npc || npc.monitored !== true || npc.alive === false) return false
    const f = npc.flags || {}
    if (npc.id === 'gulan') return !f.gulan_departed && !f.captured_orc && !f.captured_manor
    if (npc.id === 'isna') return !f.captured_orc && !f.isna_fallen_orc && !f.isna_captured_ed && !f.isna_fallen_labyrinth
    if (npc.id === 'nise') return !f.nise_fled_casino
    if (npc.id === 'aurora') return !f.aurora_purged_with_baron && !((npc.stage ?? 0) >= 3 && f.manor_service_active)
    if (npc.id === 'eileen') {
      return (DATA.isEileenFugitive(world) || (world.flags?.baron_purged && !f.eileen_returned_capital)) && !f.eileen_captured
    }
    if (npc.id === 'cecilia') return Boolean(world.flags?.arrived_oakhaven) && (npc.stage ?? 0) < 3 && !f.affection_locked
    if (npc.id === 'ed') return true
    return false
  }

  /**
   * 从 BOND_HANDLERS 单一真源派生本轮可向 LLM 暴露的日常 <bond> 枚举提示（自动过滤未解锁、已冷却与日上限耗尽项，并标注是否同地）
   * @param {Object} world 当前世界状态
   * @returns {Array<{id: string, name: string, sameLoc: boolean, items: Array<string>}>}
   */
  function listAvailableBonds(world) {
    if (!world || world.ruinState?.current) return []
    const day = Math.floor((world.timeMin ?? 0) / 1440) + 1
    const localMin = ((world.timeMin ?? 0) % 1440 + 1440) % 1440
    const phase = DATA.PHASES.findLast(p => p.start <= localMin) || DATA.PHASES[0]
    // 傍晚(18:00)起开放夜间词条速查以兼顾晚饭闲聊入夜，上午与下午隐藏以防诱导快进时间
    const nightReachable = ['dusk', 'night', 'deep_night'].includes(phase.id)
    const arrived = Boolean(world.flags?.arrived_oakhaven)
    const inTownZone = TOWN_LOCATION_SET.has(world.playerLocation) && world.playerLocation !== 'manor'
    const wildsAssistOk = !(world.playerLocation === 'wilds_camp' && world.tags?.isna?.includes('isna_orc_phobia'))
    const result = []

    for (const id of ['gulan', 'isna', 'nise', 'aurora', 'eileen', 'cecilia', 'ed']) {
      const npc = world.npcs?.[id]
      if (!_isBondCandidateNpc(world, npc)) continue
      const edPartySameLoc = id === 'ed' && !npc.flags?.ed_home_visiting &&
        ['inn', 'town', 'wilds', 'training_grounds', 'church'].includes(world.playerLocation)
      const sameLoc = npc.location === world.playerLocation || edPartySameLoc
      const reachableTown = arrived && inTownZone && TOWN_LOCATION_SET.has(npc.location) && npc.location !== 'manor'
      if (!sameLoc && !reachableTown) continue

      const f = npc.flags || {}
      const aff = npc.values?.affection ?? 0
      const affLocked = isMetricLocked(world, npc, 'affection')
      const canGainDailyAff = !affLocked && DAILY.affectionRemaining(DAILY.affectionUsed(f, day)) > 0
      const items = []
      const pushAff = (cond, text) => { if (cond && canGainDailyAff) items.push(text) }

      if (id === 'gulan') {
        pushAff(!f.gulan_spar_today, 'spar(对练)')
        pushAff(!f.gulan_care_today, 'care(早晚照料)')
        pushAff(!f.gulan_gear_today, 'gear(打理剑甲)')
        pushAff(arrived && Boolean(f.player_guild_job_done), 'guild_report(委托复命)')
        if (!affLocked && wildsAssistOk && ['wilds', 'wilds_camp'].includes(world.playerLocation)) items.push('wilds_assist(实战解围)')
        // 4320 = 3 自然日冷却分钟数，仅在 70 好感且阶段 1~2 时揭示，避免 0 阶段剧透
        if (aff >= 70 && npc.stage >= 1 && npc.stage <= 2 && ((world.timeMin ?? 0) - (f.lastCalmMin ?? -9999)) >= 4320) {
          items.push('calm(陪伴调息)')
        }
        pushAff(!f.gulan_confide_today, 'confide(深入谈心)')
        pushAff(nightReachable && !f.gulan_watch_today, 'watch(夜间守夜)')
        pushAff(arrived && !f.gulan_duty_today, 'duty(分担队务)')
      } else if (id === 'isna') {
        // 2880 = 2 自然日冷却分钟数
        if (arrived && !f.gold_desire_frozen && aff >= 60 && ((world.timeMin ?? 0) - (f.lastComfortMin ?? -9999)) >= 2880 &&
            !(world.playerLocation === 'inn' && world.flags?.inn_arrears)) {
          items.push('comfort(小酌宽慰,2金)')
        }
        if (arrived && !DATA.isEileenFugitive(world) && !f.isna_steady_today &&
            world.flags?.playerOddJobDay !== day && !DATA.paidWorkSettledToday(world)) {
          items.push('steady_work(同行零工,6小时)')
        }
        pushAff(!f.isna_share_food_today, 'share_food(分食闲聊)')
        pushAff(!f.isna_scout_today, 'scout_chat(斥候探讨)')
        pushAff(arrived && !f.isna_gift_today, 'gift(赠酒肉小礼,2金)')
        if (!affLocked && wildsAssistOk && ['wilds', 'wilds_camp'].includes(world.playerLocation)) items.push('wilds_assist(实战解围)')
      } else if (id === 'nise') {
        pushAff(!f.nise_tease_today, 'tease_back(兄妹斗嘴)')
        if (!f.nise_magic_today) items.push('magic_help(探讨法术)')
        pushAff(nightReachable && !f.nise_night_today, 'night_chat(夜间伴谈)')
        pushAff(arrived && !f.nise_treat_today, 'treat(投喂甜食,2金)')
        pushAff(arrived && !f.nise_escort_today, 'escort(陪逛出勤)')
        if (!affLocked && wildsAssistOk && ['wilds', 'wilds_camp'].includes(world.playerLocation)) items.push('wilds_assist(实战护持)')
        if (((world.timeMin ?? 0) - (f.lastGuideMin ?? -9999)) >= 2880) {
          items.push('guide(引导见世面,可附item)')
        }
        const usedNovelty = f.nise_novelty_day === day ? (f.nise_novelty_count ?? 0) : 0
        if (usedNovelty < 2) items.push('novelty(初见新奇事物,须附item="短词")')
      } else if (id === 'aurora') {
        pushAff(!f.aurora_chores_today, 'help_chores(分担杂务)')
        pushAff(!f.aurora_heal_today, 'heal_care(疗伤致谢)')
        pushAff(nightReachable && !f.aurora_reassure_today, 'reassure(夜间宽慰)')
        if (arrived && !f.aurora_church_today && (canGainDailyAff || (!affLocked && DATA.isWeekendDay(day)))) {
          items.push('church_visit(陪赴教堂)')
        }
        pushAff(arrived && !f.aurora_gift_today, 'gift(赠草药茶点,2金)')
        if (!affLocked && wildsAssistOk && ['wilds', 'wilds_camp'].includes(world.playerLocation)) items.push('wilds_assist(实战护持)')
      } else if (id === 'eileen') {
        pushAff(aff < 70 && !f.eileen_care_today, 'care_watch(照料守夜)')
        pushAff(!f.eileen_encourage_today, 'encourage(宽慰打气)')
      } else if (id === 'cecilia') {
        pushAff(!f.cecilia_mass_today, 'mass_pray(参与弥撒)')
        pushAff(!f.cecilia_orphans_today, 'help_orphans(照看孤儿)')
        if (!f.cecilia_herb_today) items.push('herb_assist(炮制伤药)')
        pushAff(nightReachable && aff >= 40 && !f.cecilia_night_today, 'night_talk(夜廊深谈)')
        if (!f.cecilia_gift_today) items.push('church_gift(慰问孩童,2金)')
        if (!f.cecilia_shield_today) items.push('shield_church(护持教堂)')
      } else if (id === 'ed') {
        if (!f.ed_stealth_ready) items.push('teach_skills(指导求生常识)')
        if (arrived && f.ed_intel_day !== day) items.push('ask_intel(打听市井风声)')
        if (world.flags?.ed_permanently_joined && f.ed_asked_sister_day !== day) items.push('ask_sister(询问姐姐近况)')
      }

      if (items.length) result.push({ id, name: npc.name, sameLoc, items })
    }
    return result
  }

  function resolveBonds(world, bonds, ctx) {
    const out = []
    const day = Math.floor(world.timeMin / 1440) + 1
    const flagCache = {}
    let curGold = Number.isSafeInteger(world.playerState?.gold) ? world.playerState.gold : 0
    let innArrears = Boolean(world.flags?.inn_arrears)
    let oddJobUsed = world.flags?.playerOddJobDay === day
    let edTeachUsedThisTurn = false

    for (const item of bonds || []) {
      const npc = world.npcs?.[item.npc]
      const handlers = Object.hasOwn(BOND_HANDLERS, item.npc) ? BOND_HANDLERS[item.npc] : null
      const fn = handlers && Object.hasOwn(handlers, item.kind) ? handlers[item.kind] : null
      const edPartyLocOk = item.npc === 'ed' && !npc?.flags?.ed_home_visiting &&
        ['inn', 'town', 'wilds', 'training_grounds', 'church'].includes(world.playerLocation)
      const startLocs = ctx?.turnStartLocs || null
      const startedTogether = Boolean(startLocs && startLocs[item.npc] && startLocs[item.npc] === startLocs._player)
      const followEligible = Boolean(npc && npc.location !== world.playerLocation && startedTogether && canFollowPlayer(world, npc, world.playerLocation))
      if (!npc || npc.monitored !== true || npc.alive === false || !fn ||
          (npc.location !== world.playerLocation && !edPartyLocOk && !followEligible)) continue
      if (item.npc === 'ed' && item.kind === 'teach_skills' && edTeachUsedThisTurn) continue

      const viewNpc = { ...npc, flags: { ...npc.flags, ...(flagCache[npc.id] || {}) } }
      let res = null
      let followedMove = false
      if (followEligible) {
        // 同地出发但 AI 漏报同伴 <move> 时，先按目标地判定随行羁绊并自动跟行；若不适配再退回出发地判定告别类羁绊
        res = fn({ world, npc: { ...viewNpc, location: world.playerLocation }, phase: ctx.phase, item: item.item, day })
        if (res) followedMove = true
        else res = fn({ world, npc: viewNpc, phase: ctx.phase, item: item.item, day })
      } else {
        res = fn({ world, npc: viewNpc, phase: ctx.phase, item: item.item, day })
      }
      if (!res) continue
      if (item.npc === 'ed' && item.kind === 'teach_skills') edTeachUsedThisTurn = true

      const cost = res.goldCost ?? 0
      if (cost > 0) {
        if (curGold < cost || (world.playerLocation === 'inn' && innArrears)) continue
        curGold -= cost
        out.push({ target: 'world', goldDelta: -cost })
      }

      if (item.npc === 'isna' && item.kind === 'steady_work') {
        if (DATA.isEileenFugitive(world) || oddJobUsed || DATA.workStart({ ...ctx, world }, DATA.WORK_TERMS.odd.minutes, true, { allowAccumulated: true }) === null) continue
        oddJobUsed = true
        const wage = DATA.WORK_TERMS.odd.gold
        curGold += wage
        const worldFlags = { ...DATA.completedWorkFlags(world), playerOddJobDay: day }
        if (curGold >= 5 && innArrears) {
          innArrears = false
          worldFlags.inn_arrears = false
        }
        out.push({ target: 'world', goldDelta: wage, worldFlags })
      }

      const add = { ...(res.add || {}) }
      const npcFlags = { ...(res.npcFlags || {}) }
      const affLocked = isMetricLocked(world, npc, 'affection')
      if (npc.id === 'nise' && item.kind !== 'offend') npcFlags.lastInteractDay = day

      if (affLocked) {
        delete add.affection
      } else {
        if (npc.hasAffection !== false && add.affection > 0 && !res.exemptCap) {
          const used = DAILY.affectionUsed(viewNpc.flags, day)
          add.affection = Math.min(add.affection, DAILY.affectionRemaining(used))
          Object.assign(npcFlags, DAILY.affectionFlags(day, used + add.affection))
        }
        if (npc.hasAffection !== false && res.exemptAdd?.affection) {
          add.affection = (add.affection || 0) + res.exemptAdd.affection
        }
      }

      flagCache[npc.id] = { ...(flagCache[npc.id] || {}), ...npcFlags }
      out.push({ target: npc.id, ...(followedMove ? { move: world.playerLocation } : {}), add, npcFlags })
      if (res.worldFlags) out.push({ target: 'world', worldFlags: res.worldFlags })
      if (item.kind === 'wilds_assist' || (item.npc === 'cecilia' && item.kind === 'shield_church')) {
        out.push({ target: 'world', combatTemper: { tier: item.kind === 'wilds_assist' ? 2 : 1, source: 'field_shared' } })
      }
      if (item.npc === 'gulan' && item.kind === 'spar') {
        // 与 IV 阶宗师古兰对练：练武场正式对练 +2，荒原行军对练 +1（受 gulan_spar_today 每日限 1 次保护）
        out.push({ target: 'world', combatTemper: { tier: 4, source: 'gulan_spar', points: npc.location === 'training_grounds' ? 2 : 1 } })
      }
      if (item.npc === 'gulan' && item.kind === 'calm' && (add.blood_density ?? 0) < 0 &&
          (world.flags?.ed_joined || world.flags?.ed_declined) && world.npcs?.ed?.alive !== false) {
        out.push({ target: 'ed', add: { patience: -3 } })
      }
    }
    return out
  }

  function resolveEconomy(world, economies, ctx) {
    const out = []
    if (!world?.flags?.arrived_oakhaven || world.ruinState?.current) return out
    const day = Math.floor(world.timeMin / 1440) + 1
    let curGold = Number.isSafeInteger(world.playerState?.gold) ? world.playerState.gold : 0
    let innArrears = Boolean(world.flags?.inn_arrears)
    let workUsed = false
    let supplyCount = world.playerState?.inventory?.find(it => it.id === 'supply' && it.custom !== true)?.count ?? 0
    const supplyCapacity = DATA.ITEM_CATALOG.supply.maxCount
    const invSim = (world.playerState?.inventory || []).map(it => it ? { ...it } : null).filter(Boolean)
    let sellCountToday = world.flags?.lastSellDay === day ? (world.flags?.dailySellCount ?? 0) : 0
    let sellGoldToday = world.flags?.lastSellDay === day ? (world.flags?.dailySellGold ?? 0) : 0
    let earnCountToday = world.flags?.lastEarnDay === day ? (world.flags?.dailyEarnCount ?? 0) : 0
    let earnGoldToday = world.flags?.lastEarnDay === day ? (world.flags?.dailyEarnGold ?? 0) : 0

    const gulan = world.npcs?.gulan, isna = world.npcs?.isna
    const aurora = world.npcs?.aurora, nise = world.npcs?.nise, cecilia = world.npcs?.cecilia
    let auroraDebt = aurora?.values?.debt_pressure ?? 0
    let niseDebt = nise?.values?.gamble_debt ?? 0
    let cecFunds = cecilia?.values?.orphanage_funds ?? 0
    let cecAff = cecilia?.values?.affection ?? 0
    const cecLocked = isMetricLocked(world, cecilia, 'affection')
    let cecDaily = DAILY.affectionUsed(cecilia?.flags, day)

    const pushIncome = (delta, extraFlags) => {
      curGold += delta
      const worldFlags = { ...extraFlags }
      if (curGold >= 5 && innArrears) {
        innArrears = false
        worldFlags.inn_arrears = false
      }
      out.push({ target: 'world', goldDelta: delta, worldFlags })
    }

    for (let i = 0; i < (economies || []).length; i++) {
      const item = economies[i]
      if (!item) continue
      if (item.op === 'story_item') {
        out.push({ target: 'world', storyItemsAdd: [item] })
      } else if (item.op === 'work' && !DATA.isEileenFugitive(world)) {
        if (workUsed || !Object.hasOwn(DATA.WORK_TERMS, item.tier)) continue
        const { minutes, gold } = DATA.WORK_TERMS[item.tier]
        const paid = gold > 0
        const start = DATA.workStart({ ...ctx, world }, minutes, paid, { allowAccumulated: true })
        if (start === null) continue
        const workFlags = DATA.completedWorkFlags(world, paid)
        if (item.tier === 'odd' && ['town', 'wilds'].includes(world.playerLocation)) {
          workUsed = true
          pushIncome(gold, { ...workFlags, playerOddJobDay: day })
        } else if (['guild_normal', 'guild_high'].includes(item.tier) && ['town', 'wilds'].includes(world.playerLocation)) {
          const recent = DATA.recentGuildStarts(world, start)
          if (recent.length >= DATA.WORK_LIMITS.guildStarts || DATA.workCooldownWait(world, 'lastGuildCommission', start, DATA.WORK_LIMITS.guildCooldownDays)) continue
          if (item.tier === 'guild_high') {
            if (root.OKH_APP_ADVENTURE.guildRank(world) < 1) continue
            const gulanReady = Boolean(gulan && gulan.monitored === true && gulan.alive !== false && (gulan.stage ?? 0) < 3 && world.playerLocation === 'wilds' && gulan.location === 'wilds')
            const isnaReady = Boolean(isna && isna.monitored === true && isna.alive !== false && (isna.stage ?? 0) < 3 && !isna.flags?.captured_orc && !isna.flags?.isna_fallen_orc && !isna.flags?.isna_captured_ed && !isna.flags?.isna_fallen_labyrinth && isna.location === world.playerLocation)
            if (!gulanReady && !isnaReady) continue
          }
          workUsed = true
          root.OKH_APP_ADVENTURE.gain(world, { merit: item.tier === 'guild_high' ? 20 : 10, enemyTier: item.tier === 'guild_high' ? 3 : 2, source: 'commission' })
          pushIncome(gold, { ...workFlags, lastGuildCommissionDay: day, lastGuildCommissionStartMin: start, guildCommissionStarts: [...recent, start] })
          if (gulan && gulan.alive !== false && (gulan.stage ?? 0) < 3) {
            out.push({ target: 'gulan', npcFlags: { player_guild_job_done: true } })
          }
        } else if ((item.tier === 'church_paid' || item.tier === 'church_volunteer') &&
            ['church', 'wilds'].includes(world.playerLocation) &&
            cecilia && cecilia.alive !== false && !DATA.workCooldownWait(world, 'lastChurchErrand', start, DATA.WORK_LIMITS.churchCooldownDays)) {
          workUsed = true
          const volunteer = !paid
          const flags = { ...workFlags, lastChurchErrandDay: day, lastChurchErrandStartMin: start }
          if (volunteer) {
            out.push({ target: 'world', worldFlags: flags })
          } else {
            pushIncome(gold, flags)
          }
          const fundsGain = Math.min(volunteer ? 8 : 4, Math.max(0, 100 - cecFunds))
          cecFunds += fundsGain
          const capped = cecLocked ? 0 : Math.min(2, DAILY.affectionRemaining(cecDaily))
          cecDaily += capped
          const affGain = cecLocked ? 0 : (volunteer ? capped + 3 : capped)
          cecAff = Math.min(100, cecAff + affGain)
          const add = {}
          if (fundsGain > 0) add.orphanage_funds = fundsGain
          if (affGain > 0) add.affection = affGain
          out.push({
            target: 'cecilia',
            ...(Object.keys(add).length ? { add } : {}),
            npcFlags: { ...DAILY.affectionFlags(day, cecDaily), ceciliaAppealDays: 0 }
          })
        }
      } else if (item.op === 'repay') {
        // 允许玩家在城内/山庄/旅店/教堂直接替奥萝拉清债（不再硬卡奥萝拉本人必须站在身边）
        if (item.npc === 'aurora' && aurora && aurora.alive !== false && !aurora.flags?.aurora_purged_with_baron &&
            aurora.flags?.aurora_debt_disclosed && auroraDebt > 0 &&
            ['inn', 'town', 'church', 'manor'].includes(world.playerLocation)) {
          const pts = item.tier === 'all' ? auroraDebt : Math.min(auroraDebt, 10)
          const cost = pts * 10
          if (pts <= 0 || curGold < cost) continue
          curGold -= cost
          auroraDebt -= pts
          out.push({ target: 'world', goldDelta: -cost })
          out.push({
            target: 'aurora',
            add: { debt_pressure: -pts },
            ...(auroraDebt <= 0 ? { npcFlags: { aurora_debt_cleared: true } } : {})
          })
        } else if (item.npc === 'nise' && nise && nise.alive !== false && (nise.stage ?? 0) < 3 &&
            !nise.flags?.casino_debt_frozen && !nise.flags?.nise_fled_casino && niseDebt > 0 &&
            ['town', 'casino', 'inn'].includes(world.playerLocation) &&
            (nise.flags?.nise_debt_known || (nise.stage ?? 0) >= 1 || (world.playerLocation === 'casino' && nise.location === 'casino'))) {
          const pts = item.tier === 'all' ? niseDebt : Math.min(niseDebt, 10)
          const cost = pts * 10
          if (pts <= 0 || curGold < cost) continue
          curGold -= cost
          niseDebt -= pts
          out.push({ target: 'world', goldDelta: -cost })
          const npcFlags = {}
          if (world.playerLocation === 'casino') npcFlags.nise_debt_known = true
          let tagsAdd
          if (niseDebt <= 0) {
            npcFlags.debt_repaid_once = true
            npcFlags.casinoGapDays = 0
            npcFlags.nise_casino_busy_today = false
            if ((nise.values?.affection ?? 0) >= 90) {
              npcFlags.nise_gamble_immune = true
              tagsAdd = ['nise_gamble_immune']
            }
          }
          out.push({
            target: 'nise',
            add: { gamble_debt: -pts },
            ...(niseDebt <= 0 && nise.location === 'casino' ? { move: 'inn' } : {}),
            ...(Object.keys(npcFlags).length ? { npcFlags } : {}),
            ...(tagsAdd ? { tagsAdd } : {}),
            ...(niseDebt <= 0 ? { tagsRemove: ['tag_nise_dealer_shame', 'tag_nise_secretary_fall'] } : {})
          })
        }
      } else if (item.op === 'clear_casino') {
        const hasCasinoCrisis = niseDebt > 0 || Boolean(nise?.flags?.nise_casino_busy_today) ||
          (Boolean(nise?.flags?.tasted_casino) && !nise?.flags?.nise_gamble_immune)
        if (nise && nise.alive !== false && (nise.stage ?? 0) < 3 && hasCasinoCrisis &&
            ['town', 'casino', 'inn'].includes(world.playerLocation)) {
          const drop = niseDebt
          niseDebt = 0
          out.push({
            target: 'nise',
            ...(drop > 0 ? { add: { gamble_debt: -drop } } : {}),
            ...(nise.location === 'casino' ? { move: world.playerLocation === 'town' ? 'town' : 'inn' } : {}),
            npcFlags: {
              nise_debt_known: true,
              debt_repaid_once: true,
              casino_debt_frozen: true,
              nise_gamble_immune: true,
              nise_casino_busy_today: false,
              casinoGapDays: 0
            },
            tagsAdd: ['nise_gamble_immune'],
            tagsRemove: ['tag_nise_dealer_shame', 'tag_nise_secretary_fall']
          })
        }
      } else if (item.op === 'donate' && item.npc === 'cecilia' &&
          world.playerLocation === 'church' && cecilia && cecilia.location === 'church' &&
          cecilia.alive !== false && (cecilia.stage ?? 0) < 3 && !cecLocked && cecFunds < 100) {
        const isLarge = item.tier === 'large'
        const cost = isLarge ? 15 : 5
        const fundsGain = Math.min(isLarge ? 5 : 2, 100 - cecFunds)
        if (curGold < cost || fundsGain <= 0) continue
        const rawAff = isLarge ? 5 : 2
        const affGain = cecAff < 70 ? Math.max(0, Math.min(70 - cecAff, rawAff)) : 0
        curGold -= cost
        cecFunds += fundsGain
        cecAff += affGain
        const add = { orphanage_funds: fundsGain, donated_gold: cost }
        if (affGain > 0) add.affection = affGain
        out.push({ target: 'world', goldDelta: -cost })
        out.push({ target: 'cecilia', add, npcFlags: { ceciliaAppealDays: 0 } })
      } else if (item.op === 'sell' && ['inn', 'town'].includes(world.playerLocation)) {
        const limits = DATA.SELL_LIMITS || { customUnitPrice: 8, dailyFreeCount: 2, dailyFreeGoldCap: 30 }
        if (item.item) {
          const needle = String(item.item).trim()
          const want = Number.isSafeInteger(item.count) && item.count >= 1 ? Math.min(item.count, 99) : 1
          // 优先匹配已登记道具（按 ID 或中文名），再匹配自定义剧情物品
          const regEntry = invSim.find(e => e.custom !== true && e.count > 0 &&
            (e.id === needle || DATA.ITEM_CATALOG?.[e.id]?.name === needle))
          if (regEntry) {
            const unitSell = DATA.sellPriceOf(regEntry)
            if (unitSell <= 0) continue
            const qty = Math.min(want, regEntry.count)
            regEntry.count -= qty
            const gainGold = unitSell * qty
            pushIncome(gainGold, {})
            out.push({ target: 'world', itemsRemove: [{ id: regEntry.id, count: qty }] })
            continue
          }
          const customEntry = invSim.find(e => e.custom === true && (e.count ?? 1) > 0 &&
            (e.id === needle || e.name === needle))
          if (customEntry) {
            const remainingCap = Math.max(0, limits.dailyFreeGoldCap - sellGoldToday)
            const unitSell = DATA.sellPriceOf(customEntry)
            if (unitSell <= 0 || remainingCap < unitSell) continue
            const maxByCap = Math.floor(remainingCap / unitSell)
            const qty = Math.min(want, customEntry.count ?? 1, maxByCap)
            if (qty <= 0) continue
            customEntry.count = (customEntry.count ?? 1) - qty
            const gainGold = unitSell * qty
            sellGoldToday += gainGold
            pushIncome(gainGold, { lastSellDay: day, dailySellCount: sellCountToday, dailySellGold: sellGoldToday })
            out.push({ target: 'world', storyItemsRemove: [{ id: customEntry.id, name: customEntry.name, count: qty }] })
          }
        } else {
          // 正文纯档位变卖（零散兽皮/战利品等未入包杂物）：每日限 2 次且与自定义变卖共享 30 金日帽防刷钱
          const rawGain = DATA.SELL_TIERS?.[item.tier || 'small'] ?? 0
          const remainingCap = Math.max(0, limits.dailyFreeGoldCap - sellGoldToday)
          const gainGold = Math.min(rawGain, remainingCap)
          if (gainGold <= 0 || sellCountToday >= limits.dailyFreeCount) continue
          sellCountToday += 1
          sellGoldToday += gainGold
          pushIncome(gainGold, { lastSellDay: day, dailySellCount: sellCountToday, dailySellGold: sellGoldToday })
        }
      } else if (item.op === 'earn') {
        // 自由剧情进账（悬赏/摸尸/商贸/赢钱等）：小10/中25/大60金，日限 2 次且共享每日 60 金封顶
        const limits = DATA.EARN_LIMITS || { dailyCount: 2, dailyGoldCap: 60 }
        const rawGain = DATA.EARN_TIERS?.[item.tier || 'small'] ?? 0
        const remainingCap = Math.max(0, limits.dailyGoldCap - earnGoldToday)
        const gainGold = Math.min(rawGain, remainingCap)
        if (gainGold <= 0 || earnCountToday >= limits.dailyCount) continue
        earnCountToday += 1
        earnGoldToday += gainGold
        pushIncome(gainGold, { lastEarnDay: day, dailyEarnCount: earnCountToday, dailyEarnGold: earnGoldToday })
      } else if (item.op === 'buy_supply' && ['inn', 'town'].includes(world.playerLocation)) {
        const requested = Number.isSafeInteger(item.count) && item.count >= 1 && item.count <= 99 ? item.count : 0
        const count = Math.min(requested, Math.max(0, supplyCapacity - supplyCount))
        const unitPrice = DATA.ITEM_CATALOG?.supply?.unitPrice ?? 1
        const cost = count * unitPrice
        if (count <= 0 || curGold < cost) continue
        curGold -= cost
        supplyCount += count
        out.push({
          target: 'world',
          goldDelta: -cost,
          itemsAdd: [{ id: 'supply', count }],
          ...(world.flags?.supply_shortage ? { worldFlags: { supply_shortage: false } } : {})
        })
      }
    }
    return out
  }

  function recordDossier(world, receipts, ctx) {
    const seen = new Set()
    const startLocs = ctx?.turnStartLocs || null
    for (const { at, ...receipt } of receipts) {
      const npc = world.npcs[receipt.npc]
      if (npc?.monitored !== true || npc.alive === false) continue
      const sameAtEnd = npc.location === world.playerLocation
      const sameAtStart = Boolean(startLocs && startLocs[receipt.npc] && startLocs[receipt.npc] === startLocs._player)
      if (!sameAtEnd && !sameAtStart) continue
      const key = JSON.stringify(receipt)
      if (seen.has(key)) continue
      seen.add(key)
      world.playerState ||= {}
      const records = world.playerState.dossierRecords ||= []
      const loc = sameAtEnd ? world.playerLocation : startLocs._player
      records.push({ ...receipt, at: world.timeMin, location: loc, byPlayer: true })
      if (receipt.npc === 'nise' && receipt.type === 'encounter') {
        const touchDay = Math.floor((world.timeMin ?? 0) / 1440) + 1
        npc.flags ||= {}
        npc.flags.lastInteractDay = Math.max(npc.flags.lastInteractDay ?? 1, touchDay)
      }
    }
  }

  root.OKH_APP_RULES = Object.freeze({
    getAffectionTier,
    isFugitiveSyncedNpc,
    syncWorld,
    isMetricLocked,
    onStageChange,
    canMove,
    canFollowPlayer,
    applyPrologueSteps,
    resolveRoom,
    resolveBonds,
    listAvailableBonds,
    resolveEconomy,
    recordDossier
  })

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.OKH_APP_RULES
  }
})(typeof globalThis !== 'undefined' ? globalThis : this)

