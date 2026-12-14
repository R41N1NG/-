/**
 * @module okh_app_config
 * @updated 2026-12-15 01:08
 * @status  active
 * @reason  玩家换地时对同地出发且本轮有移动后互动的在队同伴自动同步跟行，避免 AI 漏报同伴 move 导致掉队
 * @deps    OKH_APP_DATA, OKH_APP_RULES, OKH_APP_TIME, OKH_APP_MIGRATE
 * @provides { SCHEMA_VERSION, DAY, WEEKDAYS, weekdayOf, isWeekendDay, weekdayLabel, PHASES, LOCATIONS, TOWN_LOCATIONS, STAGES, AFFECTION_TIERS, ITEM_CATALOG, getAffectionTier, isFugitiveSyncedNpc, syncWorld, isMetricLocked, onStageChange, canMove, ACTIONS, NODES, EVENTS, ROSTER, buildConfig, buildInitialWorld, migrateWorld, settleTimeEffects, applyPrologueSteps, resolveRoom, resolveBonds, resolveEconomy }
 */
(function (root) {
  'use strict'

  const DATA = root.OKH_APP_DATA
  const RULES = root.OKH_APP_RULES
  const TIME = root.OKH_APP_TIME
  const MIG = root.OKH_APP_MIGRATE
  const ALBUM = root.OKH_APP_ALBUM
  const ECHO = root.OKH_APP_ECHOES
  if (!DATA || !RULES || !TIME || !MIG || !ALBUM || !ECHO) throw Error('config 缺少子模块依赖')

  function syncWorld(world, ctx) {
    RULES.syncWorld(world, ctx)
    ECHO.sync(world)
    ALBUM.sync(world)
  }

  function buildConfig() {
    const metricBounds = Object.fromEntries(DATA.ROSTER.map(n => [n.id, { ...n._metricBounds }]))
    return {
      schemaVersion: DATA.SCHEMA_VERSION,
      policy: { ordinaryGraceMin: 120 },
      phases: DATA.PHASES,
      maxSteps: 128,
      actions: DATA.ACTIONS,
      events: DATA.EVENTS,
      nodes: DATA.NODES,
      registerEcho: ECHO.register,
      itemCatalog: DATA.ITEM_CATALOG,
      metricBounds,
      releaseRules: { manualRelease: () => false },
      canMove: RULES.canMove,
      syncWorld,
      completeReply(world, before, command) {
        // 玩家换地且 AI 漏报同伴 <move> 时，将轮初同地且本轮移动后互动的自由在队同伴同步跟行
        if (before && before.playerLocation !== world.playerLocation && Array.isArray(command.front?.followNpcIds)) {
          for (const id of command.front.followNpcIds) {
            const npc = world.npcs?.[id]
            const prevNpc = before.npcs?.[id]
            const npcPatch = command.front?.npcs?.[id]
            if (!npc || !prevNpc || npcPatch?.location !== undefined || npcPatch?.moves) continue
            if (prevNpc.location === before.playerLocation && npc.location === before.playerLocation &&
                RULES.canFollowPlayer?.(world, npc, world.playerLocation)) {
              npc.location = world.playerLocation
            }
          }
        }
        if (!command.playerAction) root.OKH_APP_ADVENTURE.settleFieldCombat(world, before, command.front?.combatTemper)
        const nise = world.npcs?.nise
        const beforeNise = before?.npcs?.nise
        const sameAtEnd = Boolean(nise && nise.location === world.playerLocation)
        const sameAtStart = Boolean(
          before && beforeNise && beforeNise.monitored === true &&
          beforeNise.alive !== false && beforeNise.location === before.playerLocation
        )
        if (nise && nise.monitored === true && nise.alive !== false && (sameAtEnd || sameAtStart) &&
            Array.isArray(command.front?.interactingIds) && command.front.interactingIds.includes('nise') &&
            !(command.front?.bonds || []).some(b => b && b.npc === 'nise' && b.kind === 'offend')) {
          // 轮初同地后出门取轮初所在日，轮末同地取轮末所在日，确保同楼移动不漏刷且不跨日虚记
          const startDay = Math.floor(((before?.timeMin ?? world.timeMin) ?? 0) / 1440) + 1
          const endDay = Math.floor((world.timeMin ?? 0) / 1440) + 1
          const touchDay = sameAtEnd ? endDay : startDay
          nise.flags ||= {}
          nise.flags.lastInteractDay = Math.max(nise.flags.lastInteractDay ?? 1, touchDay)
        }
        if (ECHO.completeReplay(world, before, command, ALBUM.findImage)) ALBUM.sync(world)
        if (world.flags?.arrived_oakhaven && !world.ruinState?.current) {
          const fromMin = before?.timeMin ?? world.timeMin
          const workUntilMin = command.front?.workUntilMin ?? world.timeMin
          const floorMin = Math.max(world.flags.arrivedOakhavenAtMin ?? 0, world.flags.lastPlayerWorkEndMin ?? 0)
          const workedOrArrivedThisTurn = floorMin > fromMin
          const baseStart = Math.max(fromMin, floorMin)
          const tailCredit = Math.max(0, workUntilMin - baseStart)
          const prevCredit = workedOrArrivedThisTurn ? 0 : Math.max(0, world.flags.workCreditMin ?? 0)
          // 2880 = 48 小时累计工时封顶，足以覆盖 24h 高危委托且防止无限囤积
          world.flags.workCreditMin = Math.min(2880, prevCredit + tailCredit)
        }
        if (command.front?.clearLocalDigest && world.bg) {
          if (world.bg.localDigest?.length) world.bg.localDigest = []
          world.bg.localTimeSpentMin = 0
          world.bg.localRestUsed = false
        }
      },
      applyPlayerAction: root.OKH_APP_ADVENTURE.apply,
      afterTimeStep: root.OKH_APP_ADVENTURE.tick,
      onCombatTemper: (world, spec) => root.OKH_APP_ADVENTURE.temperFromEvent(world, spec),
      applyTags: root.OKH_APP_TAGS.apply,
      isMetricLocked: RULES.isMetricLocked,
      onStageChange: RULES.onStageChange,
      applyPrologueSteps: RULES.applyPrologueSteps,
      resolveRoom: RULES.resolveRoom,
      resolveBonds: RULES.resolveBonds,
      resolveEconomy: RULES.resolveEconomy,
      recordDossier: RULES.recordDossier,
      timeEffects: TIME.settleTimeEffects,
      prepareCheckpoint: MIG.migrateWorld,
      allowed(ctx, item) {
        if (!item?.effects?.move) return true
        return RULES.canMove(ctx.world, item.effects.move, ctx.npc)
      }
    }
  }

  root.OKH_APP_CONFIG = Object.freeze({
    SCHEMA_VERSION: DATA.SCHEMA_VERSION,
    DAY: DATA.DAY,
    WEEKDAYS: DATA.WEEKDAYS,
    weekdayOf: DATA.weekdayOf,
    isWeekendDay: DATA.isWeekendDay,
    weekdayLabel: DATA.weekdayLabel,
    PHASES: DATA.PHASES,
    LOCATIONS: DATA.LOCATIONS,
    TOWN_LOCATIONS: DATA.TOWN_LOCATIONS,
    STAGES: DATA.STAGES,
    AFFECTION_TIERS: DATA.AFFECTION_TIERS,
    ITEM_CATALOG: DATA.ITEM_CATALOG,
    getAffectionTier: RULES.getAffectionTier,
    isFugitiveSyncedNpc: RULES.isFugitiveSyncedNpc,
    syncWorld,
    isMetricLocked: RULES.isMetricLocked,
    onStageChange: RULES.onStageChange,
    canMove: RULES.canMove,
    ACTIONS: DATA.ACTIONS,
    NODES: DATA.NODES,
    EVENTS: DATA.EVENTS,
    DELAYED_ECHOES: ECHO.definitions,
    isEileenFugitive: DATA.isEileenFugitive,
    ROSTER: DATA.ROSTER,
    buildConfig,
    buildInitialWorld: () => root.OKH_APP_ADVENTURE.initialize(DATA.buildInitialWorld()),
    migrateWorld: MIG.migrateWorld,
    settleTimeEffects: TIME.settleTimeEffects,
    applyPrologueSteps: RULES.applyPrologueSteps,
    resolveRoom: RULES.resolveRoom,
    resolveBonds: RULES.resolveBonds,
    resolveEconomy: RULES.resolveEconomy
  })

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.OKH_APP_CONFIG
  }
})(typeof globalThis !== 'undefined' ? globalThis : this)
