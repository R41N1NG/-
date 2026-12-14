/**
 * @module      hosp_app_rules
 * @updated     2026-12-12 10:08
 * @status      active
 * @reason      实现无副作用纯函数结算引擎，落实妮丝85→100软锁→101..120破表、现代给药逆向跷跷板、滞留单核回归门槛与「换界再切换」双拍锁屏硬红线
 * @deps        HOSP_APP_DATA
 * @provides    { settleTurn, applyLocalAction, calcClinicalBpm, getBondStageLabel }
 */
(function (root) {
  'use strict';

  var DATA = root.HOSP_APP_DATA || (typeof require === 'function' ? require('./hosp_app_data.js') : null);

  function _cloneWorld(world) {
    return DATA.migrateWorld(world);
  }

  function _currentBondCap(nise) {
    if (nise.partnerUnlocked) return DATA.LIMITS.BOND_HARD_MAX;
    if (nise.overflowUnlocked) return DATA.LIMITS.BOND_OVERFLOW_CAP;
    return DATA.LIMITS.BOND_SURFACE_MAX;
  }

  function _applyMedication(nextWorld, medType, diagnostics) {
    if (!medType || medType === 'none') {
      nextWorld.clinic.lastMed = 'none';
      return;
    }
    var effectiveMed = medType;
    // 滞留期内主角尚不知另一侧反噬，若尝试减/停药则按院方规程代签转足量并推高古兰警觉
    if (nextWorld.flags.modern_stranding && (medType === 'reduce' || medType === 'skip')) {
      effectiveMed = 'give';
      nextWorld.clinic.gulanAlert = DATA.clamp(
        nextWorld.clinic.gulanAlert + DATA.LIMITS.STRANDING_OVERRIDE_ALERT,
        DATA.LIMITS.ALERT_MIN,
        DATA.LIMITS.ALERT_MAX
      );
      diagnostics.push('stranding_med_protocol_override');
    }
    var delta = DATA.MED_EFFECTS[effectiveMed] || DATA.MED_EFFECTS.none;
    nextWorld.nise.modernStable = DATA.clamp(
      nextWorld.nise.modernStable + delta.stable,
      DATA.LIMITS.STABLE_MIN,
      DATA.LIMITS.STABLE_MAX
    );
    nextWorld.nise.fantasyVital = DATA.clamp(
      nextWorld.nise.fantasyVital + delta.vital,
      DATA.LIMITS.VITAL_MIN,
      DATA.LIMITS.VITAL_MAX
    );
    nextWorld.clinic.gulanAlert = DATA.clamp(
      nextWorld.clinic.gulanAlert + delta.alert,
      DATA.LIMITS.ALERT_MIN,
      DATA.LIMITS.ALERT_MAX
    );
    nextWorld.clinic.lastMed = effectiveMed;
    if (nextWorld.flags.modern_stranding && effectiveMed === 'give') {
      nextWorld.clinic.strandingDoses += 1;
    }
    if (nextWorld.flags.modern_stranding) {
      nextWorld.flags.stranding_return_ready =
        nextWorld.clinic.strandingDoses >= DATA.LIMITS.STRANDING_MIN_DOSES ||
        nextWorld.nise.modernStable >= DATA.LIMITS.STRANDING_MIN_STABLE;
    }
  }

  function _applyBondMilestone(nextWorld, milestone, diagnostics) {
    if (milestone === 'bond_100') {
      if (nextWorld.nise.bond >= DATA.LIMITS.BOND_SURFACE_MAX && !nextWorld.nise.overflowUnlocked) {
        nextWorld.nise.overflowUnlocked = true;
        nextWorld.nise.bond = DATA.LIMITS.BOND_SURFACE_MAX + 1;
      } else {
        diagnostics.push('bond_100_not_ready');
      }
      return true;
    }
    if (milestone === 'bond_110') {
      if (nextWorld.nise.bond >= DATA.LIMITS.BOND_OVERFLOW_CAP && nextWorld.nise.overflowUnlocked && !nextWorld.nise.partnerUnlocked) {
        nextWorld.nise.partnerUnlocked = true;
        nextWorld.nise.bond = DATA.LIMITS.BOND_OVERFLOW_CAP + 1;
      } else {
        diagnostics.push('bond_110_not_ready');
      }
      return true;
    }
    return false;
  }

  function _applyEndingMilestone(nextWorld, milestone, diagnostics) {
    if (milestone !== 'ending_modern' && milestone !== 'ending_fantasy' && milestone !== 'ending_dual') {
      return false;
    }
    if (nextWorld.act < 4) {
      diagnostics.push('ending_blocked_before_act4');
      return true;
    }
    if (milestone === 'ending_dual') {
      if (nextWorld.nise.bond >= DATA.LIMITS.DUAL_RESONANCE_BOND_MIN) {
        nextWorld.flags.ending = 'dual_resonance';
      } else {
        diagnostics.push('dual_resonance_bond_too_low');
      }
      return true;
    }
    nextWorld.flags.ending = milestone === 'ending_modern' ? 'modern_sky' : 'fantasy_hearth';
    return true;
  }

  function _applyStoryMilestone(nextWorld, beforeRealm, milestone, diagnostics) {
    var shift = { didShift: false, direction: null, riftHint: false };
    if (!milestone || milestone === 'none') return shift;
    if (_applyBondMilestone(nextWorld, milestone, diagnostics)) return shift;
    if (_applyEndingMilestone(nextWorld, milestone, diagnostics)) return shift;

    if (milestone === 'm1_done' && beforeRealm === DATA.REALMS.FANTASY) {
      // 须先实际踏查过雾林古道，防止在旅店干坐一楼抢跑第一幕大戏
      if (!nextWorld.flags.visited_road) {
        diagnostics.push('m1_requires_visited_road');
        return shift;
      }
      nextWorld.flags.m1_done = true;
      if (nextWorld.act < 2) nextWorld.act = 2;
      return shift;
    }

    if (milestone === 'm2_done') {
      // 一幕未完或尚未实地探查白石旧修道院前，严禁提前触发首次换界
      if (beforeRealm !== DATA.REALMS.FANTASY || nextWorld.flags.m2_done ||
          (!nextWorld.flags.m1_done && nextWorld.act < 2) || !nextWorld.flags.visited_abbey) {
        diagnostics.push('m2_done_not_ready');
        return shift;
      }
      nextWorld.flags.m2_done = true;
      nextWorld.flags.in_modern = true;
      nextWorld.flags.modern_stranding = true;
      nextWorld.flags.modern_entry_pending = true;
      nextWorld.flags.stranding_return_ready = false;
      nextWorld.realm = DATA.REALMS.MODERN;
      // 换界再切换硬红线：本楼刚完成换界准备，屏幕与 HUD 仍锁定旧现实层，待下一楼入场再切换
      nextWorld.displayRealm = beforeRealm;
      nextWorld.loc = 'ward7';
      nextWorld.period = '上午';
      nextWorld.watch = 'sync';
      return { didShift: true, direction: 'to_modern', riftHint: true };
    }

    if (milestone === 'stranding_return') {
      var ready = nextWorld.clinic.strandingDoses >= DATA.LIMITS.STRANDING_MIN_DOSES ||
        nextWorld.nise.modernStable >= DATA.LIMITS.STRANDING_MIN_STABLE;
      if (beforeRealm !== DATA.REALMS.MODERN || !nextWorld.flags.modern_stranding || !ready) {
        diagnostics.push('stranding_return_blocked_early');
        return shift;
      }
      nextWorld.flags.modern_stranding = false;
      nextWorld.flags.stranding_return_ready = false;
      nextWorld.flags.modern_entry_pending = false;
      nextWorld.flags.in_modern = false;
      nextWorld.flags.returned_from_modern = true;
      nextWorld.flags.fantasy_return_pending = true;
      nextWorld.act = Math.max(nextWorld.act, 3);
      nextWorld.realm = DATA.REALMS.FANTASY;
      nextWorld.displayRealm = beforeRealm;
      nextWorld.loc = 'road';
      nextWorld.period = '深夜';
      nextWorld.watch = 'jammed';
      return { didShift: true, direction: 'to_fantasy', riftHint: true };
    }

    if (milestone === 'realm_shift') {
      if (!nextWorld.flags.returned_from_modern) {
        diagnostics.push('realm_shift_blocked_before_act3');
        return shift;
      }
      var targetRealm = beforeRealm === DATA.REALMS.FANTASY ? DATA.REALMS.MODERN : DATA.REALMS.FANTASY;
      nextWorld.realm = targetRealm;
      nextWorld.flags.in_modern = targetRealm === DATA.REALMS.MODERN;
      nextWorld.displayRealm = beforeRealm;
      nextWorld.loc = targetRealm === DATA.REALMS.MODERN ? 'ward7' : 'inn';
      nextWorld.watch = targetRealm === DATA.REALMS.FANTASY ? 'jammed' : 'sync';
      return { didShift: true, direction: targetRealm === DATA.REALMS.MODERN ? 'to_modern' : 'to_fantasy', riftHint: true };
    }

    if (milestone === 'm3_done' && nextWorld.act >= 3) {
      nextWorld.flags.m3_done = true;
      return shift;
    }
    if (milestone === 'm4_done' && nextWorld.act >= 3) {
      nextWorld.flags.m4_done = true;
      nextWorld.act = 4;
      return shift;
    }

    diagnostics.push('milestone_skipped:' + milestone);
    return shift;
  }

  /**
   * 临床心率公式（与前端 ICU 示波器同源）
   */
  function calcClinicalBpm(world) {
    var w = world || DATA.buildInitialWorld();
    var base = 62 + Math.round((100 - w.nise.modernStable) * 0.24) + Math.round(w.clinic.gulanAlert * 0.18);
    if (w.nise.bond > DATA.LIMITS.BOND_SURFACE_MAX) {
      base += 12 + Math.round((w.nise.bond - DATA.LIMITS.BOND_SURFACE_MAX) * 0.72);
    }
    return DATA.clamp(base, 58, 128);
  }

  /**
   * 纯沉浸阶段称谓（严禁出现软锁/破表/此界彼界黑话）
   */
  function getBondStageLabel(bond, realm) {
    var isModern = realm === DATA.REALMS.MODERN;
    if (bond >= 111) return isModern ? '生死相托' : '死生同心';
    if (bond > 100) return isModern ? '界线失守' : '越界相守';
    if (bond === 100) return '满弦临界';
    if (bond >= 85) return isModern ? '深度依赖' : '偏爱相依';
    return '试探犹疑';
  }

  /**
   * 无副作用单楼结算引擎：返回 nextWorld 与本楼不可变 renderSnapshot
   * @param {Object} world 轮前世界状态
   * @param {Object} parsed parseStatusBlock 返回值
   */
  function settleTurn(world, parsed) {
    var before = _cloneWorld(world);
    var nextWorld = _cloneWorld(world);
    var diagnostics = [];
    var beforeRealm = before.realm;
    var beforeLoc = before.loc;
    var beforePeriod = before.period;

    // 须先将本楼入场时的展示层对齐为当前真实所在的 beforeRealm（完成上一楼遗留的换界落地切换）
    nextWorld.displayRealm = beforeRealm;
    // 一次性睁眼起手导演包在本楼演完后自动清零卸载，防下楼重复触发
    if (beforeRealm === DATA.REALMS.MODERN && before.flags.modern_entry_pending) {
      nextWorld.flags.modern_entry_pending = false;
    }
    if (beforeRealm === DATA.REALMS.FANTASY && before.flags.fantasy_return_pending) {
      nextWorld.flags.fantasy_return_pending = false;
    }

    var patch = parsed && parsed.patch ? parsed.patch : null;
    if (patch) {
      if (patch.period) nextWorld.period = patch.period;
      if (patch.loc && DATA.LOCATIONS[patch.loc] && DATA.LOCATIONS[patch.loc].realm === beforeRealm) {
        nextWorld.loc = patch.loc;
      }
      if (beforeRealm === DATA.REALMS.FANTASY) {
        if (nextWorld.loc === 'road' || beforeLoc === 'road') nextWorld.flags.visited_road = true;
        if (nextWorld.loc === 'abbey' || beforeLoc === 'abbey') nextWorld.flags.visited_abbey = true;
      }
      if (patch.watch && DATA.WATCH_STATES[patch.watch]) {
        nextWorld.watch = patch.watch;
      }
      if (beforeRealm === DATA.REALMS.MODERN && patch.archiveChecked === true) {
        nextWorld.clinic.archiveChecked = true;
      }

      var bondDelta = DATA.INTERACT_EFFECTS[patch.interact] || 0;
      nextWorld.nise.bond = DATA.clamp(
        nextWorld.nise.bond + bondDelta,
        DATA.LIMITS.BOND_MIN,
        _currentBondCap(nextWorld.nise)
      );

      if (beforeRealm === DATA.REALMS.MODERN) {
        _applyMedication(nextWorld, patch.med, diagnostics);
      } else {
        nextWorld.clinic.lastMed = 'none';
      }
    }

    var shift = patch
      ? _applyStoryMilestone(nextWorld, beforeRealm, patch.milestone, diagnostics)
      : { didShift: false, direction: null, riftHint: false };

    // 换界当楼快照强制锁死 beforeRealm，确保不在旧世界正文末尾提前露出新世界皮肤
    var snapWatch = shift.didShift
      ? (shift.direction === 'to_fantasy' ? 'jammed' : 'sync')
      : nextWorld.watch;
    var severeSeesaw = nextWorld.flags.returned_from_modern &&
      ((beforeRealm === DATA.REALMS.FANTASY && nextWorld.nise.fantasyVital <= 45) ||
       (beforeRealm === DATA.REALMS.MODERN && (nextWorld.nise.bond > 100 || nextWorld.clinic.gulanAlert >= DATA.LIMITS.GULAN_ALERT_CRITICAL)));

    var renderSnapshot = {
      v: DATA.SCHEMA_VERSION,
      r: beforeRealm,
      a: shift.didShift ? before.act : nextWorld.act,
      loc: shift.didShift ? beforeLoc : nextWorld.loc,
      p: shift.didShift ? beforePeriod : nextWorld.period,
      b: nextWorld.nise.bond,
      vt: nextWorld.nise.fantasyVital,
      st: nextWorld.nise.modernStable,
      ga: nextWorld.clinic.gulanAlert,
      w: snapWatch,
      m: beforeRealm === DATA.REALMS.MODERN ? nextWorld.clinic.lastMed : 'none',
      rf: (shift.riftHint || severeSeesaw) ? 1 : 0
    };

    return {
      nextWorld: nextWorld,
      renderSnapshot: renderSnapshot,
      didShift: shift.didShift,
      diagnostics: diagnostics
    };
  }

  /**
   * 独立怀表抽屉的结构化动作胶囊直通结算（无副作用，按 displayRealm 鉴权防串界）
   */
  function applyLocalAction(world, action) {
    var nextWorld = _cloneWorld(world);
    var actType = action && typeof action.type === 'string' ? action.type : '';
    var viewRealm = nextWorld.displayRealm;
    var diagnostics = [];

    // 若正处于换界当楼刚落盘、下一楼尚未入场的过渡拍，禁止执行需落地的实体业务操作（上发条检视除外）
    var isPendingShift = nextWorld.realm !== nextWorld.displayRealm;

    if (actType === 'watch_wind') {
      nextWorld.watch = nextWorld.watch === 'jammed' ? 'normal' : 'sync';
      return {
        ok: true,
        nextWorld: nextWorld,
        toast: '表冠拧紧，右下缘那道月牙旧磕痕在指腹下微温。',
        diagnostics: diagnostics
      };
    }

    if (isPendingShift) {
      return {
        ok: false,
        nextWorld: nextWorld,
        reason: 'pending_realm_transition',
        toast: '眼下气息未定，先缓一口气再看。',
        diagnostics: ['blocked_during_pending_shift']
      };
    }

    if (actType === 'care_cloak') {
      if (viewRealm !== DATA.REALMS.FANTASY) {
        return { ok: false, nextWorld: nextWorld, reason: 'realm_mismatch', toast: '', diagnostics: ['realm_mismatch'] };
      }
      nextWorld.nise.bond = DATA.clamp(nextWorld.nise.bond + 1, DATA.LIMITS.BOND_MIN, _currentBondCap(nextWorld.nise));
      return {
        ok: true,
        nextWorld: nextWorld,
        toast: '已替妮丝拢紧斗篷：兄妹羁绊上升（当前 ' + nextWorld.nise.bond + ' / 100）。',
        diagnostics: diagnostics
      };
    }

    if (actType === 'med_give' || actType === 'med_skip') {
      if (viewRealm !== DATA.REALMS.MODERN) {
        return { ok: false, nextWorld: nextWorld, reason: 'realm_mismatch', toast: '', diagnostics: ['realm_mismatch'] };
      }
      _applyMedication(nextWorld, actType === 'med_give' ? 'give' : 'skip', diagnostics);
      var msg = nextWorld.clinic.lastMed === 'give'
        ? (diagnostics.indexOf('stranding_med_protocol_override') >= 0
          ? '课题组规程已自动复核代签：本轮按嘱完成给药，主治督导警觉上升。'
          : '已登记按嘱给药：临床指标回稳，主治督导警觉下降。')
        : '已暂缓本次给药：临床指标波动，主治督导警觉上升。';
      return { ok: true, nextWorld: nextWorld, toast: msg, diagnostics: diagnostics };
    }

    return { ok: false, nextWorld: nextWorld, reason: 'unknown_action', toast: '', diagnostics: ['unknown_action'] };
  }

  var api = Object.freeze({
    settleTurn: settleTurn,
    applyLocalAction: applyLocalAction,
    calcClinicalBpm: calcClinicalBpm,
    getBondStageLabel: getBondStageLabel
  });

  root.HOSP_APP_RULES = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
