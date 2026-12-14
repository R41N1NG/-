/**
 * @module okh_app_time
 * @updated 2026-12-15 01:08
 * @status  active
 * @reason  将全部六位女角色的同房护夜（playerRoomTarget）接入跨夜防传送与清晨自动解除逻辑
 * @deps    OKH_APP_DATA
 * @provides { settleTimeEffects }
 */
(function (root) {
  'use strict'

  const DATA = root.OKH_APP_DATA
  const DAILY = root.OKH_APP_DAILY
  if (!DATA) throw Error('time 缺少 OKH_APP_DATA')
  const GULAN_BLOOD_LIMIT = DATA.ROSTER.find(npc => npc.id === 'gulan')._metricBounds.blood_density[1]
  const GULAN_NIGHT_POSITIONS = ['传教士式', '后入式', '侧卧交缠', '骑乘位', '抱膝深压']
  const ISNA_FALLEN_POSITIONS = ['兽皮榻跪趴后入', '跨坐千夫长腰间', '悬空架腿深顶', '营帐木桌按压后入']
  const NISE_NIGHT_POSITIONS = ['账房长桌俯卧式', '石台跪坐后入', '沙发椅正面坐跨', '侧卧深压']
  const AURORA_NIGHT_POSITIONS = ['书房长椅抬裙后入', '丝绒扶手椅坐跨', '寝室大床传教士式', '窗台扶栏后入']

  function gulanRoomBlockedUntilMin(world, fromMin) {
    if (world.flags?.playerRoomTarget !== 'gulan') return -1
    const gulan = world.npcs?.gulan
    if (!gulan || world.playerLocation !== 'inn' || gulan.location !== 'inn') return -1
    if ((gulan.stage ?? 0) >= 3 || ((gulan.stage ?? 0) === 2 && (gulan.values?.affection ?? 0) < 90)) return -1
    // 同房保护持续至下一个 06:00 拂晓前（跨过该拂晓或离店后由 shouldClearRoomTarget 清零）
    return (Math.floor((fromMin - 360) / 1440) + 1) * 1440 + 360
  }

  function makeNightSim(world, fromMin, blockedIds, encounterIds) {
    const gulan = world.npcs?.gulan, isna = world.npcs?.isna, nise = world.npcs?.nise
    const aurora = world.npcs?.aurora, eileen = world.npcs?.eileen, cecilia = world.npcs?.cecilia, ed = world.npcs?.ed
    const others = {}
    for (const npc of Object.values(world.npcs || {})) {
      if (['gulan', 'isna', 'nise', 'aurora', 'eileen', 'cecilia', 'ed'].includes(npc.id)) continue
      others[npc.id] = {
        alive: npc.alive !== false,
        lastNight: Number.isFinite(npc.flags?.lastNightSettledDay) ? npc.flags.lastNightSettledDay : 0
      }
    }
    const inv = Array.isArray(world.playerState?.inventory) ? world.playerState.inventory : []
    const supplyEntry = inv.find(it => it && it.id === 'supply' && it.custom !== true)
    const supplyCount = Number.isSafeInteger(supplyEntry?.count) && supplyEntry.count > 0 ? supplyEntry.count : 0
    const presentNpcCount = Object.values(world.npcs || {}).filter(n =>
      n && n.monitored === true && n.alive !== false && n.location === world.playerLocation
    ).length
    // 1 = 玩家本人；非旅店过夜按在场总人数（玩家 + 同地存活且受监控的同行 NPC）每人消耗 1 份补给
    const partySizeHere = 1 + presentNpcCount
    return {
      arrived: Boolean(world.flags?.arrived_oakhaven),
      playerLoc: world.playerLocation,
      gold: Number.isSafeInteger(world.playerState?.gold) ? world.playerState.gold : 30,
      supplyCount,
      supplyShortage: Boolean(world.flags?.supply_shortage),
      partySizeHere,
      innArrears: Boolean(world.flags?.inn_arrears),
      innFreePassToday: Boolean(world.flags?.inn_free_pass_today),
      baronyGranted: Boolean(world.flags?.player_barony_granted),
      innLastNight: Number.isFinite(world.flags?.lastInnSettledDay) ? world.flags.lastInnSettledDay : 0,
      edJoined: Boolean(world.flags?.ed_joined),
      edDeclined: Boolean(world.flags?.ed_declined),
      edMonitored: Boolean(ed?.monitored),
      edAlive: Boolean(ed && ed.alive !== false),
      edPatience: ed?.values?.patience ?? 100,
      edLoc: ed?.location || null,
      edLastNight: Number.isFinite(ed?.flags?.lastNightSettledDay) ? ed.flags.lastNightSettledDay : 0,
      bloodyArena: Boolean(world.flags?.bloody_arena),
      bloodyArenaDay: Number.isFinite(world.flags?.bloodyArenaDay) ? world.flags.bloodyArenaDay : 0,
      martialLaw: Boolean(world.flags?.martial_law),
      panic: Boolean(world.flags?.panic),
      townLastNight: Number.isFinite(world.flags?.lastTownSettledDay) ? world.flags.lastTownSettledDay : 0,
      gulanAlive: Boolean(gulan && gulan.alive !== false),
      gulanStage: gulan?.stage ?? 0,
      gulanBloodDensity: gulan?.values?.blood_density ?? 0,
      gulanLoc: gulan?.location || null,
      gulanEncounterNight: Boolean(encounterIds?.has?.('gulan') && gulan?.location === world.playerLocation && (gulan?.stage ?? 0) < 3),
      gulanRoomProtectedUntil: gulanRoomBlockedUntilMin(world, fromMin),
      gulanLastNight: Number.isFinite(gulan?.flags?.lastNightSettledDay) ? gulan.flags.lastNightSettledDay : 0,
      orcCampDestroyed: Boolean(world.flags?.orc_camp_destroyed),
      isnaStage: isna?.stage ?? 0,
      isnaAlive: Boolean(isna && isna.alive !== false),
      isnaFrozen: Boolean(isna?.flags?.gold_desire_frozen),
      isnaWorked: Boolean(isna?.flags?.isna_worked_today),
      isnaComforted: Boolean(isna?.flags?.isna_comforted_today),
      isnaDistress: isna?.flags?.isna_camp_distress || null,
      isnaDistressDays: Number.isFinite(isna?.flags?.isnaDistressDays) ? isna.flags.isnaDistressDays : 0,
      isnaCapturedOrc: Boolean(isna?.flags?.captured_orc),
      isnaFallenOrc: Boolean(isna?.flags?.isna_fallen_orc),
      isnaCaptiveDays: Number.isFinite(isna?.flags?.orcCaptiveDays) ? isna.flags.orcCaptiveDays : 0,
      isnaMudDays: Number.isFinite(isna?.flags?.isnaMudDays) ? isna.flags.isnaMudDays : 0,
      isnaMudSealCleared: Boolean(isna?.flags?.isnaMudSealCleared),
      isnaLastNight: Number.isFinite(isna?.flags?.lastNightSettledDay) ? isna.flags.lastNightSettledDay : 0,
      niseAlive: Boolean(nise && nise.alive !== false && nise.monitored !== false && !nise.flags?.nise_fled_casino),
      niseStage: nise?.stage ?? 0,
      niseAff: nise?.values?.affection ?? 0,
      niseDebt: nise?.values?.gamble_debt ?? 0,
      niseTastedCasino: Boolean(nise?.flags?.tasted_casino),
      niseFirstDebtDone: Boolean(nise?.flags?.nise_first_debt_done),
      niseDebtRepaidOnce: Boolean(nise?.flags?.debt_repaid_once),
      niseDebtFrozen: Boolean(nise?.flags?.casino_debt_frozen),
      niseFledCasino: Boolean(nise?.flags?.nise_fled_casino),
      niseGambleImmune: Boolean(nise?.flags?.nise_gamble_immune),
      niseBlocked: Boolean(blockedIds?.has?.('nise') || (world.flags?.playerRoomTarget === 'nise' && nise?.location === world.playerLocation)),
      niseCasinoGapDays: Number.isFinite(nise?.flags?.casinoGapDays) ? nise.flags.casinoGapDays : 0,
      niseHasAff: nise?.hasAffection !== false,
      niseAffLocked: Boolean(nise?.flags?.affection_locked),
      niseLastNight: Number.isFinite(nise?.flags?.lastNightSettledDay) ? nise.flags.lastNightSettledDay : 0,
      niseLastInteract: Number.isFinite(nise?.flags?.lastInteractDay) ? nise.flags.lastInteractDay : 1,
      ceciliaAlive: Boolean(cecilia && cecilia.alive !== false && cecilia.monitored !== false),
      ceciliaStage: cecilia?.stage ?? 0,
      ceciliaFunds: cecilia?.values?.orphanage_funds ?? 0,
      ceciliaAff: cecilia?.values?.affection ?? 0,
      ceciliaStabilized: Boolean(cecilia?.flags?.cecilia_funding_stabilized),
      ceciliaMidgameCrisis: Boolean(cecilia?.flags?.cecilia_midgame_crisis),
      ceciliaQuestStage: cecilia?.flags?.cecilia_quest_stage ?? 0,
      ceciliaAppealDays: Number.isFinite(cecilia?.flags?.ceciliaAppealDays) ? cecilia.flags.ceciliaAppealDays : 0,
      ceciliaGoStage1: Boolean(cecilia?.flags?.cecilia_manor_go_stage1),
      ceciliaGoStage2: Boolean(cecilia?.flags?.cecilia_manor_go_stage2),
      ceciliaGoStage3: Boolean(cecilia?.flags?.cecilia_manor_go_stage3),
      ceciliaLastNight: Number.isFinite(cecilia?.flags?.lastNightSettledDay) ? cecilia.flags.lastNightSettledDay : 0,
      auroraAlive: Boolean(aurora && aurora.alive !== false && aurora.monitored !== false && !aurora.flags?.aurora_purged_with_baron),
      auroraStage: aurora?.stage ?? 0,
      auroraManorActive: Boolean(aurora?.flags?.manor_service_active),
      auroraLeftManor: Boolean(aurora?.flags?.aurora_left_manor),
      auroraDebtCleared: Boolean(aurora?.flags?.aurora_debt_cleared),
      auroraBlocked: Boolean(blockedIds?.has?.('aurora') || (world.flags?.playerRoomTarget === 'aurora' && aurora?.location === world.playerLocation)),
      auroraLoc: aurora?.location || null,
      auroraWorkedDay: Number.isFinite(aurora?.flags?.aurora_worked_manor_day) ? aurora.flags.aurora_worked_manor_day : 0,
      auroraDebt: aurora?.values?.debt_pressure ?? 0,
      auroraWorkDays: Number.isFinite(aurora?.flags?.manorWorkDays) ? aurora.flags.manorWorkDays : 0,
      auroraLastNight: Number.isFinite(aurora?.flags?.lastNightSettledDay) ? aurora.flags.lastNightSettledDay : 0,
      eileenMonitored: Boolean(eileen && eileen.alive !== false && eileen.monitored === true),
      eileenArrived: Boolean(world.flags?.eileen_arrived),
      eileenDeparted: Boolean(world.flags?.eileen_departed),
      eileenFugitive: DATA.isEileenFugitive(world),
      eileenCaptured: Boolean(eileen?.flags?.eileen_captured),
      eileenSignalFired: DATA.hasEileenSignal(world),
      baronPurged: Boolean(world.flags?.baron_purged),
      eileenBetrothed: Boolean(eileen?.flags?.eileen_betrothed || world.flags?.player_barony_granted),
      eileenReturnedCapital: Boolean(eileen?.flags?.eileen_returned_capital),
      eileenInspectDays: Number.isFinite(eileen?.flags?.eileenInspectDays) ? eileen.flags.eileenInspectDays : 0,
      eileenFugitiveDays: Number.isFinite(eileen?.flags?.eileenFugitiveDays) ? eileen.flags.eileenFugitiveDays : 0,
      eileenCaptiveDays: Number.isFinite(eileen?.flags?.eileenCaptiveDays) ? eileen.flags.eileenCaptiveDays : 0,
      eileenSignalDays: Number.isFinite(eileen?.flags?.eileenSignalDays) ? eileen.flags.eileenSignalDays : 0,
      eileenPostPurgeDays: Number.isFinite(eileen?.flags?.eileenPostPurgeDays) ? eileen.flags.eileenPostPurgeDays : 0,
      eileenLastNight: Number.isFinite(eileen?.flags?.lastNightSettledDay) ? eileen.flags.lastNightSettledDay : 0,
      others
    }
  }

  function settleGulanNight(sim, k, changes) {
    if (sim.gulanLastNight >= k) return false
    let bloodGain = 0
    const roomBlocked = k * 1440 < sim.gulanRoomProtectedUntil || sim.gulanEncounterNight
    const edNightReach = (sim.edJoined && sim.edMonitored && sim.gulanLoc === sim.edLoc) ||
      (sim.edDeclined && DATA.TOWN_LOCATIONS.includes(sim.gulanLoc))
    if (!roomBlocked && sim.arrived && sim.gulanAlive && sim.edAlive && edNightReach) {
      const nightlyGrowth = sim.gulanStage >= 2 ? 2 : 1
      bloodGain = Math.min(nightlyGrowth, GULAN_BLOOD_LIMIT - sim.gulanBloodDensity)
    }
    const change = {
      target: 'gulan',
      npcFlags: {
        gulan_spar_today: false,
        gulan_care_today: false,
        gulan_gear_today: false,
        gulan_confide_today: false,
        gulan_watch_today: false,
        gulan_duty_today: false,
        ...DAILY.affectionFlags(k + 1),
        lastNightSettledDay: k
      }
    }
    if (bloodGain > 0) {
      change.add = { blood_density: bloodGain }
      // 同次推进可能跨多个午夜，下一晚要从这次结算后的浓度计算。
      sim.gulanBloodDensity += bloodGain
    }
    if (sim.gulanStage === 2) {
      if (bloodGain > 0) {
        change.tagsAdd = ['mud_nightly_trace']
        change.dossierAdd = [{
          type: 'encounter',
          at: k * 1440,
          location: sim.gulanLoc,
          parts: ['chest', 'hips'],
          penetrative: true,
          internal: true,
          position: GULAN_NIGHT_POSITIONS[k % GULAN_NIGHT_POSITIONS.length],
          volumeMl: 8 + (k % 7)
        }]
      } else {
        change.tagsRemove = ['mud_nightly_trace']
      }
    } else if (sim.gulanStage >= 3) {
      change.tagsRemove = ['mud_nightly_trace']
      if (!roomBlocked && sim.arrived && sim.gulanAlive && sim.edAlive && edNightReach) {
        change.dossierAdd = [{
          type: 'encounter',
          at: k * 1440,
          location: sim.gulanLoc,
          parts: ['chest', 'hips'],
          penetrative: true,
          internal: true,
          position: GULAN_NIGHT_POSITIONS[k % GULAN_NIGHT_POSITIONS.length],
          volumeMl: 12 + (k % 9)
        }]
      }
    }
    changes.push(change)
    sim.gulanLastNight = k
    return bloodGain > 0
  }

  function settleIsnaNight(sim, k, changes) {
    if (sim.isnaLastNight >= k) return
    const change = {
      target: 'isna',
      npcFlags: {
        isna_worked_today: false,
        isna_steady_today: false,
        isna_comforted_today: false,
        isna_share_food_today: false,
        isna_scout_today: false,
        isna_gift_today: false,
        ...DAILY.affectionFlags(k + 1),
        lastNightSettledDay: k
      }
    }
    const fugitivePaused = Boolean(sim.eileenFugitive && !sim.baronPurged)
    if (sim.arrived && sim.isnaAlive && !sim.isnaFrozen && !sim.isnaWorked && !sim.isnaComforted && !fugitivePaused) {
      change.add = { gold_desire: 1 }
    }
    if (sim.isnaAlive && sim.isnaDistress && !sim.isnaCapturedOrc && !sim.isnaFallenOrc) {
      sim.isnaDistressDays += 1
      change.npcFlags.isnaDistressDays = sim.isnaDistressDays
    } else if (sim.isnaAlive && sim.isnaCapturedOrc && !sim.isnaFallenOrc) {
      sim.isnaCaptiveDays += 1
      change.npcFlags.orcCaptiveDays = sim.isnaCaptiveDays
    } else if (sim.isnaAlive && sim.isnaStage === 2 && !sim.isnaCapturedOrc && !sim.isnaFallenOrc && !sim.isnaMudSealCleared && !sim.orcCampDestroyed) {
      sim.isnaMudDays += 1
      change.npcFlags.isnaMudDays = sim.isnaMudDays
    } else if (sim.isnaAlive && sim.isnaFallenOrc && !sim.orcCampDestroyed) {
      change.dossierAdd = [{
        type: 'encounter',
        at: k * 1440,
        location: 'wilds_camp',
        parts: ['hips', 'legs'],
        penetrative: true,
        internal: true,
        position: ISNA_FALLEN_POSITIONS[k % ISNA_FALLEN_POSITIONS.length],
        volumeMl: 50 + (k % 5) * 10
      }]
    }
    changes.push(change)
    sim.isnaWorked = false
    sim.isnaComforted = false
    sim.isnaLastNight = k
  }

  function settleNiseNight(sim, k, changes) {
    if (sim.niseLastNight >= k) return
    const fugitivePaused = Boolean(sim.eileenFugitive && !sim.baronPurged)
    const affLocked = sim.niseStage >= 3 || sim.niseAffLocked
    const add = {}
    if (sim.niseAlive && sim.niseHasAff && !affLocked && !fugitivePaused && (k - sim.niseLastInteract) >= 5) {
      add.affection = -1
    }
    if (sim.niseAlive && sim.niseStage < 3 && !sim.niseDebtFrozen && sim.niseDebt > 0) {
      const interest = sim.niseDebt >= 60 ? 4 : 2
      add.gamble_debt = interest
      sim.niseDebt = Math.min(100, sim.niseDebt + interest)
    }
    const isCasinoShift = (sim.niseStage === 1 || sim.niseStage === 2) &&
      !sim.niseDebtFrozen && !sim.niseFledCasino && !sim.niseGambleImmune && sim.niseDebt > 0
    const npcFlags = {
      nise_browsed_today: false,
      nise_tease_today: false,
      nise_magic_today: false,
      nise_night_today: false,
      nise_treat_today: false,
      nise_escort_today: false,
      nise_casino_busy_today: isCasinoShift,
      ...DAILY.affectionFlags(k + 1),
      lastNightSettledDay: k
    }
    if (sim.arrived && sim.niseAlive && sim.niseStage < 3 && !fugitivePaused && !sim.niseDebtFrozen && !sim.niseGambleImmune &&
        sim.niseTastedCasino && (!sim.niseFirstDebtDone || sim.niseDebt > 0 || (sim.niseDebtRepaidOnce && sim.niseAff < 90))) {
      sim.niseCasinoGapDays += 1
      npcFlags.casinoGapDays = sim.niseCasinoGapDays
    }
    if (fugitivePaused) {
      sim.niseLastInteract = Math.max(sim.niseLastInteract, k)
      npcFlags.lastInteractDay = sim.niseLastInteract
    }
    const change = { target: 'nise', npcFlags }
    if (Object.keys(add).length) change.add = add
    // 玩家与妮丝同床/互动跨夜或赌债已清零/绝赌时，午夜不得凭空记入赌场侵犯记录
    const stage2CasinoNight = sim.niseStage === 2 && !sim.niseDebtFrozen && !sim.niseFledCasino &&
      !sim.niseGambleImmune && sim.niseDebt > 0 && !sim.niseBlocked && k % 2 === 0
    if (sim.arrived && sim.niseAlive && (stage2CasinoNight || sim.niseStage >= 3)) {
      change.dossierAdd = [{
        type: 'encounter',
        at: k * 1440,
        location: 'casino',
        parts: ['hips', 'legs'],
        penetrative: true,
        internal: true,
        position: NISE_NIGHT_POSITIONS[k % NISE_NIGHT_POSITIONS.length],
        volumeMl: (sim.niseStage >= 3 ? 14 : 10) + (k % 7)
      }]
    }
    changes.push(change)
    sim.niseLastNight = k
  }

  function settleAuroraNight(sim, k, kStart, changes) {
    if (sim.auroraLastNight >= k) return
    const npcFlags = {
      aurora_chores_today: false,
      aurora_heal_today: false,
      aurora_reassure_today: false,
      aurora_church_today: false,
      aurora_gift_today: false,
      ...DAILY.affectionFlags(k + 1),
      lastNightSettledDay: k
    }
    const workedToday = sim.auroraWorkedDay === k || sim.auroraLoc === 'manor' || k > kStart
    if (sim.arrived && sim.auroraAlive && !sim.baronPurged && sim.auroraManorActive && !sim.auroraLeftManor &&
        sim.auroraStage < 3 && sim.auroraDebt > 0 && !DATA.isWeekendDay(k) && workedToday) {
      sim.auroraWorkDays += 1
      npcFlags.manorWorkDays = sim.auroraWorkDays
    }
    const change = { target: 'aurora', npcFlags }
    // 奥萝拉在非山庄与玩家同床跨夜或旧债已清时，午夜不得凭空记入山庄伯爵侵犯记录
    const stage2ManorNight = sim.auroraStage === 2 && sim.auroraManorActive &&
      sim.auroraDebt > 0 && !sim.auroraDebtCleared && !DATA.isWeekendDay(k) && workedToday &&
      !(sim.auroraBlocked && sim.playerLoc !== 'manor')
    if (sim.arrived && sim.auroraAlive && !sim.baronPurged && !sim.auroraLeftManor &&
        (stage2ManorNight || sim.auroraStage >= 3)) {
      change.dossierAdd = [{
        type: 'encounter',
        at: k * 1440,
        location: 'manor',
        parts: ['chest', 'hips'],
        penetrative: true,
        internal: true,
        position: AURORA_NIGHT_POSITIONS[k % AURORA_NIGHT_POSITIONS.length],
        volumeMl: (sim.auroraStage >= 3 ? 14 : 11) + (k % 6)
      }]
    }
    changes.push(change)
    sim.auroraLastNight = k
  }

  function settleEileenNight(sim, k, changes) {
    if (sim.eileenLastNight >= k) return
    const npcFlags = {
      eileen_care_today: false,
      eileen_encourage_today: false,
      eileen_recon_today: false,
      ...DAILY.affectionFlags(k + 1),
      lastNightSettledDay: k
    }
    const change = { target: 'eileen', npcFlags }
    if (sim.eileenMonitored && !sim.baronPurged) {
      if (sim.eileenSignalFired) {
        sim.eileenSignalDays += 1
        npcFlags.eileenSignalDays = sim.eileenSignalDays
      } else if (sim.eileenFugitive) {
        sim.eileenFugitiveDays += 1
        npcFlags.eileenFugitiveDays = sim.eileenFugitiveDays
        change.add = { counterattack: 2 }
      } else if (sim.eileenCaptured) {
        sim.eileenCaptiveDays += 1
        npcFlags.eileenCaptiveDays = sim.eileenCaptiveDays
      } else if (sim.eileenArrived && !sim.eileenDeparted) {
        sim.eileenInspectDays += 1
        npcFlags.eileenInspectDays = sim.eileenInspectDays
      }
    } else if (sim.eileenMonitored && sim.baronPurged && !sim.eileenBetrothed && !sim.eileenReturnedCapital) {
      sim.eileenPostPurgeDays += 1
      npcFlags.eileenPostPurgeDays = sim.eileenPostPurgeDays
    }
    changes.push(change)
    sim.eileenLastNight = k
  }

  function settleInnNight(sim, k, changes) {
    if (sim.innLastNight >= k) return
    sim.innLastNight = k
    const clearShortage = sim.supplyShortage ? { supply_shortage: false } : {}

    // 互斥分支 1：在旅店过夜走宿费结算，不消耗野外补给
    if (sim.playerLoc === 'inn') {
      sim.supplyShortage = false
      if (sim.arrived && !sim.baronyGranted) {
        if (sim.innFreePassToday) {
          // 爱德当日帮工抵扣仅免除当晚一次宿费，核销后次日恢复正常计费
          sim.innFreePassToday = false
          changes.push({ target: 'world', worldFlags: { lastInnSettledDay: k, inn_free_pass_today: false, ...clearShortage } })
        } else if (sim.gold >= 5) {
          sim.gold -= 5
          const worldFlags = { lastInnSettledDay: k, ...clearShortage }
          if (sim.innArrears) {
            sim.innArrears = false
            worldFlags.inn_arrears = false
          }
          changes.push({ target: 'world', goldDelta: -5, worldFlags })
        } else {
          const delta = -sim.gold
          sim.gold = 0
          sim.innArrears = true
          changes.push({ target: 'world', ...(delta ? { goldDelta: delta } : {}), worldFlags: { lastInnSettledDay: k, inn_arrears: true, ...clearShortage } })
        }
      } else {
        const worldFlags = { lastInnSettledDay: k, ...clearShortage }
        if (sim.innFreePassToday) {
          sim.innFreePassToday = false
          worldFlags.inn_free_pass_today = false
        }
        changes.push({ target: 'world', worldFlags })
      }
      return
    }

    // 互斥分支 2：获封男爵后在自家领主山庄过夜，免宿费且免扣补给
    if (sim.baronyGranted && sim.playerLoc === 'manor') {
      const worldFlags = { lastInnSettledDay: k, ...clearShortage }
      sim.supplyShortage = false
      if (sim.innFreePassToday) {
        sim.innFreePassToday = false
        worldFlags.inn_free_pass_today = false
      }
      changes.push({ target: 'world', worldFlags })
      return
    }

    // 互斥分支 3：其他非旅店地点过夜，不扣旅店房费，改为按在场人数每人消耗 1 份补给
    const clearPass = sim.innFreePassToday ? { inn_free_pass_today: false } : {}
    sim.innFreePassToday = false
    const need = sim.partySizeHere
    if (sim.supplyCount >= need) {
      sim.supplyCount -= need
      sim.supplyShortage = false
      changes.push({
        target: 'world',
        itemsRemove: [{ id: 'supply', count: need }],
        worldFlags: { lastInnSettledDay: k, ...clearPass, ...clearShortage }
      })
    } else {
      const spent = sim.supplyCount
      sim.supplyCount = 0
      sim.supplyShortage = true
      changes.push({
        target: 'world',
        ...(spent > 0 ? { itemsRemove: [{ id: 'supply', count: spent }] } : {}),
        worldFlags: { lastInnSettledDay: k, supply_shortage: true, ...clearPass }
      })
    }
  }

  function settleCeciliaNight(sim, k, changes) {
    if (sim.ceciliaLastNight >= k) return
    const npcFlags = {
      cecilia_mass_today: false,
      cecilia_orphans_today: false,
      cecilia_herb_today: false,
      cecilia_night_today: false,
      cecilia_gift_today: false,
      cecilia_shield_today: false,
      ...DAILY.affectionFlags(k + 1),
      lastNightSettledDay: k
    }
    const add = {}
    if (sim.arrived && sim.ceciliaAlive && !sim.baronPurged && !sim.ceciliaStabilized && sim.ceciliaStage < 3) {
      if (sim.ceciliaFunds > 0) {
        const drain = sim.ceciliaMidgameCrisis ? 5 : 3
        const drop = Math.min(sim.ceciliaFunds, drain)
        sim.ceciliaFunds -= drop
        add.orphanage_funds = -drop
        if (sim.ceciliaAppealDays > 0) {
          sim.ceciliaAppealDays = 0
          npcFlags.ceciliaAppealDays = 0
        }
      } else if (!sim.ceciliaQuestStage) {
        const reqAff = sim.ceciliaStage === 0 ? 70 : sim.ceciliaStage === 1 ? 80 : 90
        const goFlag = sim.ceciliaStage === 0 ? sim.ceciliaGoStage1 : sim.ceciliaStage === 1 ? sim.ceciliaGoStage2 : sim.ceciliaGoStage3
        if (sim.ceciliaAff >= reqAff && !goFlag) {
          sim.ceciliaAppealDays += 1
          npcFlags.ceciliaAppealDays = sim.ceciliaAppealDays
        }
      }
    }
    const change = { target: 'cecilia', npcFlags }
    if (Object.keys(add).length) change.add = add
    changes.push(change)
    sim.ceciliaLastNight = k
  }

  function settleEdNight(sim, k, changes, bloodIncreased) {
    if (sim.edLastNight >= k) return
    const npcFlags = {
      ...DAILY.affectionFlags(k + 1),
      lastNightSettledDay: k
    }
    const change = { target: 'ed', npcFlags }
    // 只有血脉实际增加时，催熟补偿才抵消每晚的 1 点自然流失（未入队暗线同样衰减耐心以驱动大势与终局）。
    if (((sim.edJoined && sim.edMonitored) || (sim.edDeclined && sim.arrived)) && sim.edAlive && !bloodIncreased) {
      change.add = { patience: -1 }
    }
    changes.push(change)
    sim.edLastNight = k
  }

  function settleOtherNights(sim, k, changes) {
    for (const [id, st] of Object.entries(sim.others)) {
      if (!st.alive || st.lastNight >= k) continue
      changes.push({
        target: id,
        npcFlags: {
          ...DAILY.affectionFlags(k + 1),
          lastNightSettledDay: k
        }
      })
      st.lastNight = k
    }
  }

  function settleTownNight(sim, k, changes) {
    if (sim.townLastNight >= k) return
    sim.townLastNight = k
    if (sim.bloodyArena && (sim.martialLaw || sim.panic)) {
      // 6 = 案发日当天算第 1 天，历经 7 个自然日（案发日 + 6 个午夜跨入第 8 天）后全局 Tag 自动解除平息
      if (k - sim.bloodyArenaDay >= 6) {
        sim.martialLaw = false
        sim.panic = false
        changes.push({
          target: 'world',
          worldFlags: { martial_law: false, panic: false, lastTownSettledDay: k }
        })
      }
    }
  }

  function shouldClearRoomTarget(world, fromMin, toMin) {
    const target = world.flags?.playerRoomTarget
    if (!target) return false
    const npc = world.npcs?.[target]
    if (target === 'gulan') {
      const invalidNow =
        world.playerLocation !== 'inn' ||
        !npc ||
        npc.location !== 'inn' ||
        (npc.stage ?? 0) >= 3 ||
        ((npc.stage ?? 0) === 2 && (npc.values?.affection ?? 0) < 90)
      if (invalidNow) return true
    } else {
      const allowedLocs = target === 'cecilia' ? ['inn', 'church'] : ['inn']
      const invalidNow =
        !npc ||
        npc.alive === false ||
        (npc.stage ?? 0) >= 3 ||
        !allowedLocs.includes(world.playerLocation) ||
        npc.location !== world.playerLocation
      if (invalidNow) return true
    }
    const dawnStart = Math.floor((fromMin - 360) / 1440) + 1
    const dawnEnd = Math.floor((toMin - 360) / 1440)
    return dawnStart <= dawnEnd
  }

  function settleTimeEffects({ world, fromMin, toMin, blockedIds, encounterIds }) {
    if (!world || toMin < fromMin) return []
    const changes = []
    if (toMin > fromMin) {
      const sim = makeNightSim(world, fromMin, blockedIds, encounterIds)
      const dayNow = Math.floor(fromMin / 1440) + 1
      if (sim.arrived && sim.auroraAlive && !sim.baronPurged && sim.auroraManorActive && !sim.auroraLeftManor &&
          sim.auroraStage < 3 && sim.auroraDebt > 0 && !DATA.isWeekendDay(dayNow) &&
          sim.auroraLoc === 'manor' && sim.auroraWorkedDay !== dayNow) {
        sim.auroraWorkedDay = dayNow
        changes.push({ target: 'aurora', npcFlags: { aurora_worked_manor_day: dayNow } })
      }
      const kStart = Math.floor(fromMin / 1440) + 1
      const kEnd = Math.floor(toMin / 1440)
      for (let k = kStart; k <= kEnd; k++) {
        if (world.ruinState?.current) {
          changes.push({ target: 'world', worldFlags: { lastInnSettledDay: k, inn_free_pass_today: false } })
        } else settleInnNight(sim, k, changes)
        const bloodIncreased = settleGulanNight(sim, k, changes)
        settleIsnaNight(sim, k, changes)
        settleNiseNight(sim, k, changes)
        settleAuroraNight(sim, k, kStart, changes)
        settleEileenNight(sim, k, changes)
        settleCeciliaNight(sim, k, changes)
        settleEdNight(sim, k, changes, bloodIncreased)
        settleOtherNights(sim, k, changes)
        settleTownNight(sim, k, changes)
      }
    }
    const isna = world.npcs?.isna
    if (toMin > fromMin && isna?.stage === 2 && !isna.flags?.isnaMudSealCleared && !isna.flags?.isna_mud_hopeless_fled) {
      const day = Math.floor(toMin / 1440)
      const clock = toMin % 1440
      const mudDay = (isna.flags?.isnaMudDays ?? 0) + day - Math.floor(fromMin / 1440)
      const isnaWithPlayer = Boolean((blockedIds?.has?.('isna') || world.flags?.playerRoomTarget === 'isna') && world.playerLocation === isna.location)
      const away = !world.flags?.orc_camp_destroyed && !isnaWithPlayer &&
        !isna.flags?.captured_orc && !isna.flags?.isna_fallen_orc &&
        ((clock >= 1020 && [3, 6, 9].includes(mudDay)) || (clock < 360 && [3, 6, 9].includes(mudDay - 1)))
      if (away !== Boolean(isna.flags?.isnaMudOutTonight)) {
        changes.push({ target: 'isna', npcFlags: { isnaMudOutTonight: away } })
      }
    }
    if (shouldClearRoomTarget(world, fromMin, toMin)) {
      const clearFlags = { playerRoomTarget: null }
      if (world.flags?.playerRoomTarget === 'gulan') clearFlags.lastGulanRoomMin = toMin
      changes.push({ target: 'world', worldFlags: clearFlags })
    }
    const orbState = world.bg?.eventStates?.[JSON.stringify(['event', 'mystery_orb_merchant', null])]
    // 仅在神秘人事件早于本轮起点触发时才计入 1 轮问答，防止本轮刚入队就消耗掉第 1 轮问答机会
    if (orbState?.status === 'pending' &&
        (orbState.triggeredAt < fromMin || (world.bg?.queue || []).some(e => e.definitionId === 'mystery_orb_merchant' && e.status === 'delivered')) &&
        (world.flags?.orb_merchant_turns ?? 0) < 1) {
      changes.push({ target: 'world', worldFlags: { orb_merchant_turns: 1 } })
    }
    return changes
  }

  root.OKH_APP_TIME = Object.freeze({ settleTimeEffects })

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.OKH_APP_TIME
  }
})(typeof globalThis !== 'undefined' ? globalThis : this)
