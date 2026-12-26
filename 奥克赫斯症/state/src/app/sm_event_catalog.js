/**
 * @module      sm_event_catalog
 * @updated     2026-12-25 19:18
 * @status      active
 * @reason      修复 e180 已交接/断联门禁、withdrawn/candidate/blockFlags 互斥与引用判据、以及跨场域结缘与收尾楼有效场域归属
 * @deps        sm_schema
 * @provides    { TOTAL_EVENTS, VOLUME_COUNT, MUTEX_GROUPS, CATALOG_RULES, normalizeEventId, listCatalogMeta, evaluateCatalogEvent }
 */
(function (root) {
  'use strict';

  const NS = root.OKH_SM || (root.OKH_SM = {});

  const TOTAL_EVENTS = 60;
  const VOLUME_COUNT = 6;
  // 同次谈话严格互斥组：组内任一条目在本分支进入活跃或完成后，其余兄弟条目立即锁定
  const MUTEX_GROUPS = Object.freeze({
    reclaim_entrust: Object.freeze(['e53', 'e146'])
  });

  function _isObj(val) { return Boolean(val) && typeof val === 'object' && !Array.isArray(val); }

  function _isCharExcluded(stateSnap, code) {
    const pres = stateSnap && stateSnap._route && stateSnap._route.present;
    return Array.isArray(pres) && pres.indexOf(code) < 0;
  }

  function _areActorsPresent(stateSnap, actors) {
    if (!Array.isArray(actors) || !actors.length) return true;
    for (let i = 0; i < actors.length; i++) {
      if (_isCharExcluded(stateSnap, actors[i])) return false;
    }
    return true;
  }

  function _isClosedOpp(cur) {
    return Boolean(cur && (
      cur.progress === 'done' || cur.progress === 'expired' ||
      cur.request === 'declined' || cur.request === 'withdrawn'
    ));
  }

  function _hasVerifiedFact(stateSnap, topicOrKeyword, reqRealm) {
    const records = (stateSnap && stateSnap._mem && Array.isArray(stateSnap._mem.records)) ? stateSnap._mem.records : [];
    for (let i = records.length - 1; i >= 0; i--) {
      const r = records[i];
      if (!r || r.status === 'cancelled') continue;
      if (reqRealm && r.realm !== reqRealm) continue;
      if (r.topic === topicOrKeyword || r.id === topicOrKeyword) return true;
      if (typeof r.text === 'string' && r.text.indexOf(topicOrKeyword) >= 0) return true;
    }
    return false;
  }

  function _hasFlagOrFact(cur, flagName, stateSnap, factKey, realm) {
    if (flagName && cur && cur.flags && cur.flags[flagName]) return true;
    if (factKey && _hasVerifiedFact(stateSnap, factKey, realm)) return true;
    return false;
  }

  function _hasR2DiaryForC1(stateSnap) {
    const d = stateSnap && stateSnap._diary;
    if (!_isObj(d)) return false;
    const hasMat = Array.isArray(d.materials) && d.materials.some(function (m) { return m && m.realm === 'r2' && m.owner === 'c1'; });
    const hasPg = Array.isArray(d.pages) && d.pages.some(function (p) { return p && p.realm === 'r2' && p.owner === 'c1'; });
    return hasMat || hasPg;
  }

  function _resolveEffectiveRealm(stateSnap) {
    const rt = stateSnap && stateSnap._route;
    return (rt && rt.closing && rt.fromRealm) ? rt.fromRealm : ((stateSnap && stateSnap._realm) || 'r1');
  }

  function _hasConfirmedBondEvent(stateSnap, charCode, realm) {
    const list = stateSnap && stateSnap.bondEvents;
    if (!Array.isArray(list) || !list.length) return false;
    const effRealm = _resolveEffectiveRealm(stateSnap);
    for (let i = list.length - 1; i >= 0; i--) {
      const ev = list[i];
      if (!_isObj(ev) || ev.kind !== '相恋') continue;
      if (NS.schema.resolveCharCode(ev.who) !== charCode) continue;
      const evRealm = ev.realm || (effRealm === 'r1' ? 'r1' : '');
      if (evRealm === realm) return true;
    }
    return false;
  }

  function _isRomanceConfirmed(stateSnap, cur, charCode, realm) {
    if (!charCode) return false;
    const flagKey = 'dating' + charCode.toUpperCase();
    if (cur && cur.flags && cur.flags[flagKey]) return true;
    if (_hasVerifiedFact(stateSnap, 'pair_' + charCode + '_' + realm, realm)) return true;
    return _hasConfirmedBondEvent(stateSnap, charCode, realm);
  }

  function _isStoryC1Aware(stateSnap, cur, realm) {
    const aware = stateSnap && stateSnap._story && stateSnap._story.c1Aware;
    if (_isObj(aware) && aware[realm] === true) return true;
    const flagKey = realm === 'r1' ? 'c1AwareR1' : 'c1AwareR2';
    return _hasFlagOrFact(cur, flagKey, stateSnap, 'c1_aware_' + realm, realm);
  }

  function _isStoryHandedOver(stateSnap, realm) {
    const duty = stateSnap && stateSnap._story && stateSnap._story.duty;
    const side = _isObj(duty) ? duty[realm] : null;
    return Boolean(side && (side.holder === 'user' || side.handoverCount > 0));
  }

  function _isStoryUnlinked(stateSnap) {
    const rt = stateSnap && stateSnap._route;
    const st = stateSnap && stateSnap._story;
    return Boolean((rt && rt.unlinked) || (st && st.fadeStage >= 4));
  }

  function _matchesOppId(o, eventId) {
    if (!o) return false;
    return o.id === eventId || (Array.isArray(o.presetIds) && o.presetIds.indexOf(eventId) >= 0);
  }

  function _isEventDone(eventId, stateSnap, opps) {
    for (let i = opps.length - 1; i >= 0; i--) {
      const o = opps[i];
      if (!_matchesOppId(o, eventId)) continue;
      if (o.progress === 'done') return true;
      if (o.flags && (o.flags.completed || o.flags.played || o.flags.happened)) return true;
    }
    if (_hasVerifiedFact(stateSnap, eventId + '_done', '')) return true;
    if (_hasVerifiedFact(stateSnap, eventId + '_played', '')) return true;
    return _hasVerifiedFact(stateSnap, eventId + '_happened', '');
  }

  function _isEventReferenced(eventId, topicKey, stateSnap, opps, realm) {
    for (let i = opps.length - 1; i >= 0; i--) {
      const o = opps[i];
      if (realm && o.realm !== realm) continue;
      if (!_matchesOppId(o, eventId) && (!topicKey || o.topicKey !== topicKey)) continue;
      if (o.request === 'declined' || o.request === 'withdrawn') continue;
      if (o.progress !== 'expired' && o.progress !== 'candidate') return true;
    }
    return _hasVerifiedFact(stateSnap, eventId + '_done', realm) || _hasVerifiedFact(stateSnap, eventId + '_active', realm);
  }

  function _isEventClaimed(sibId, stateSnap, opps) {
    const sibRule = RULE_BY_ID[sibId];
    for (let i = opps.length - 1; i >= 0; i--) {
      const o = opps[i];
      if (!_matchesOppId(o, sibId)) continue;
      if (o.progress === 'candidate' || o.progress === 'expired') continue;
      if (o.request === 'declined' || o.request === 'withdrawn') continue;
      if (o.progress !== 'done' && sibRule && _hasBlockedFlag(o, sibRule.blockFlags)) continue;
      return true;
    }
    if (_hasVerifiedFact(stateSnap, sibId + '_done', '')) return true;
    if (_hasVerifiedFact(stateSnap, sibId + '_taken', '')) return true;
    return _hasVerifiedFact(stateSnap, sibId + '_happened', '');
  }

  function _isMutexBlocked(rule, stateSnap, opps) {
    if (!rule.mutexGroup) return false;
    const members = MUTEX_GROUPS[rule.mutexGroup];
    if (!Array.isArray(members)) return false;
    for (let i = 0; i < members.length; i++) {
      if (members[i] !== rule.id && _isEventClaimed(members[i], stateSnap, opps)) return true;
    }
    return false;
  }

  function _isOwnedByMutexSibling(opp, rule) {
    if (!rule.mutexGroup) return false;
    const members = MUTEX_GROUPS[rule.mutexGroup];
    if (!Array.isArray(members)) return false;
    for (let i = 0; i < members.length; i++) {
      if (members[i] !== rule.id && _matchesOppId(opp, members[i])) return true;
    }
    return false;
  }

  function _findOppForRule(opps, rule, realm) {
    const reqRealm = rule.realm === 'any' ? '' : realm;
    for (let i = opps.length - 1; i >= 0; i--) {
      const o = opps[i];
      if (reqRealm && o.realm !== reqRealm) continue;
      if (_matchesOppId(o, rule.id)) return o;
    }
    if (!rule.topicKey) return null;
    for (let j = opps.length - 1; j >= 0; j--) {
      const o = opps[j];
      if (reqRealm && o.realm !== reqRealm) continue;
      if (o.topicKey === rule.topicKey && !_isOwnedByMutexSibling(o, rule)) return o;
    }
    return null;
  }

  function _hasBlockedFlag(cur, blockFlags) {
    if (!cur || !cur.flags || !Array.isArray(blockFlags)) return false;
    for (let i = 0; i < blockFlags.length; i++) {
      if (cur.flags[blockFlags[i]]) return true;
    }
    return false;
  }

  function _checkPrereqs(rule, stateSnap, cur, opps, realm) {
    if (!Array.isArray(rule.prereqEvents) || !rule.prereqEvents.length) return true;
    for (let i = 0; i < rule.prereqEvents.length; i++) {
      if (_isEventDone(rule.prereqEvents[i], stateSnap, opps)) continue;
      if (rule.altPrereq && _hasFlagOrFact(cur, rule.altPrereq.flag, stateSnap, rule.altPrereq.fact, realm)) continue;
      return false;
    }
    return true;
  }

  function _checkLocation(locSpec, stateSnap, cur, realm) {
    if (!locSpec) return true;
    if (_hasFlagOrFact(cur, locSpec.flag, stateSnap, locSpec.fact, realm)) return true;
    if (locSpec.re && locSpec.re.test(String((stateSnap && stateSnap.locationText) || ''))) return true;
    return false;
  }

  function _checkStoryClause(clause, ctx) {
    if (clause.storyAware) return _isStoryC1Aware(ctx.state, ctx.cur, clause.storyAware);
    if (clause.notHandedOver) return !_isStoryHandedOver(ctx.state, clause.notHandedOver);
    if (clause.notUnlinked) return !_isStoryUnlinked(ctx.state);
    return null;
  }

  function _checkSpecialClause(clause, ctx) {
    if (clause.diaryR2C1 && _hasR2DiaryForC1(ctx.state)) return true;
    if (clause.eventDone) return _isEventDone(clause.eventDone, ctx.state, ctx.opps);
    if (clause.eventRef) return _isEventReferenced(clause.eventRef, clause.refTopic || '', ctx.state, ctx.opps, ctx.realm);
    if (clause.romance) return _isRomanceConfirmed(ctx.state, ctx.cur, clause.romance, ctx.realm);
    return _checkStoryClause(clause, ctx);
  }

  function _checkClause(clause, ctx) {
    const special = _checkSpecialClause(clause, ctx);
    if (special !== null) return special;
    if (clause.minAct !== undefined) return ctx.act >= clause.minAct;
    if (clause.tightSilver !== undefined) return typeof (ctx.state && ctx.state.silver) === 'number' && ctx.state.silver < clause.tightSilver;
    if (clause.notFlag) return !(ctx.cur && ctx.cur.flags && ctx.cur.flags[clause.notFlag]);
    return _hasFlagOrFact(ctx.cur, clause.flag, ctx.state, clause.fact, ctx.realm);
  }

  function _matchAllClauses(list, ctx) {
    if (!Array.isArray(list) || !list.length) return true;
    for (let i = 0; i < list.length; i++) {
      if (!_checkClause(list[i], ctx)) return false;
    }
    return true;
  }

  function _matchAnyClause(list, ctx) {
    if (!Array.isArray(list) || !list.length) return true;
    for (let i = 0; i < list.length; i++) {
      if (_checkClause(list[i], ctx)) return true;
    }
    return false;
  }

  function _selectBranch(rule, spec, ctx) {
    const branches = rule.branches || [];
    for (let i = 0; i < branches.length; i++) {
      const br = branches[i];
      if (br.actors && !_areActorsPresent(ctx.state, br.actors)) continue;
      if (!_matchAllClauses(br.all, ctx)) continue;
      if (!_matchAnyClause(br.any, ctx)) continue;
      const brief = spec[br.briefKey] || spec.brief || '';
      return { id: rule.id, volume: rule.volume, phase: br.phase, mergedWith: ctx.cur ? ctx.cur.id : '', brief: brief };
    }
    return null;
  }

  function _evalCustomE54(rule, spec, ctx) {
    const cur = ctx.cur;
    if (cur) {
      if (cur.ambiguousInvite) return { deferred: true, id: 'e54', volume: 1, reason: 'ambiguous_invite' };
      if (cur.progress === 'bought') {
        return (cur.flags.dateMissed && !cur.flags.wornToDate)
          ? { id: 'e54', volume: 1, phase: 'solo_bookshop', mergedWith: cur.id, brief: spec.afterMissedBrief }
          : null;
      }
      if (cur.progress === 'worn_to_date') return null;
    } else if (!_hasVerifiedFact(ctx.state, 'c3_outing_plan', 'r2')) {
      return null;
    }
    const knows = Boolean((cur && cur.knowsTarget) || _hasVerifiedFact(ctx.state, 'c1_knows_c3_date', 'r2'));
    return {
      id: 'e54', volume: 1, phase: 'pick', mergedWith: cur ? cur.id : '',
      knowsTarget: knows, brief: knows ? spec.knownTargetBrief : spec.pickBrief
    };
  }

  function _evalCustomE61(rule, spec, ctx) {
    const cur = ctx.cur;
    const askedInR1 = _hasFlagOrFact(cur, 'r1Asked', ctx.state, 'e61_r1_question', 'r1');
    if (ctx.realm === 'r1') {
      const relayed = _hasFlagOrFact(cur, 'paperRelayedToR1', ctx.state, 'e60_relayed_to_r1', 'r1');
      return (relayed && !askedInR1)
        ? { id: 'e61', volume: 1, phase: 'r1_question', mergedWith: cur ? cur.id : '', brief: spec.r1QuestionBrief }
        : null;
    }
    const qRelayed = _hasFlagOrFact(cur, 'questionRelayedToR2', ctx.state, 'e61_question_relayed_to_r2', 'r2');
    return (ctx.realm === 'r2' && askedInR1 && qRelayed)
      ? { id: 'e61', volume: 1, phase: 'r2_answer', mergedWith: cur ? cur.id : '', brief: spec.r2AnswerBrief }
      : null;
  }

  function _evalCustomE79(rule, spec, ctx) {
    const cur = ctx.cur;
    if (!_hasFlagOrFact(cur, 'agreedTellC1', ctx.state, 'agree_tell_c1_c3_r2', 'r2')) return null;
    const dressOpp = _findOppForRule(ctx.opps, { id: 'e54', realm: 'r2', topicKey: 'dress_pick' }, 'r2');
    const woreDress = Boolean(dressOpp && (dressOpp.progress === 'worn_to_date' || (dressOpp.flags && dressOpp.flags.wornToDate)));
    return {
      id: 'e79', volume: 2, phase: woreDress ? 'reveal_with_dress' : 'reveal_plain',
      withDressCallback: woreDress, mergedWith: cur ? cur.id : '',
      brief: woreDress ? spec.withDressBrief : spec.plainBrief
    };
  }

  const CUSTOM_EVALUATORS = Object.freeze({
    e54: _evalCustomE54,
    e61: _evalCustomE61,
    e79: _evalCustomE79
  });

  function _early(id, volume, act, actors) {
    return { id: id, num: Number(id.slice(1)), volume: volume, realm: 'r' + act, actors: actors,
      minAct: act, maxAct: act, early: true, topicKey: id, branches: [{ phase: 'scene', briefKey: 'brief' }] };
  }
  const CATALOG_RULES = Object.freeze([
    _early('e01', 1, 1, ['c1']), _early('e29', 1, 1, ['c1']),
    _early('e31', 1, 1, ['c1', 'c2']), _early('e125', 4, 1, ['c1', 'c2', 'c3']),
    _early('e194', 1, 1, ['c1']), _early('e195', 1, 1, ['c1']),
    _early('e196', 1, 2, ['c1']), _early('e197', 1, 2, ['c1']),
    _early('e185', 1, 1, ['c1']), _early('e186', 1, 1, ['c1']),
    _early('e187', 1, 1, ['c1']), _early('e188', 4, 1, ['c1']),
    _early('e189', 1, 1, ['c1']), _early('e05', 1, 1, ['c2']),
    _early('e10', 1, 1, ['c3']), _early('e13', 1, 1, ['c4']),
    _early('e190', 1, 2, ['c1']), _early('e191', 1, 2, ['c1']),
    _early('e192', 1, 2, ['c1']), _early('e04', 1, 2, ['c1']),
    _early('e35', 1, 2, ['c1']), _early('e22', 1, 2, ['c1', 'c4']),
    _early('e193', 1, 2, ['c3']), _early('e08', 1, 2, ['c2']),
    // ── 卷 01（6 则）：相处与回声 ──
    { id: 'e54', num: 54, volume: 1, realm: 'r2', minAct: 2, actors: ['c1', 'c3'], topicKey: 'dress_pick', custom: 'e54' },
    { id: 'e60', num: 60, volume: 1, realm: 'r2', minAct: 3, actors: ['c1'], topicKey: 'exam_paper_entrust', requireAccepted: true, blockFlags: ['entrusted'],
      branches: [{ phase: 'entrust', briefKey: 'entrustBrief' }] },
    { id: 'e61', num: 61, volume: 1, realm: 'any', minAct: 4, actors: ['c1'], topicKey: 'exam_paper_reply', custom: 'e61' },
    { id: 'e47', num: 47, volume: 1, realm: 'r1', minAct: 1, actors: ['c2'], topicKey: 'scout_commission',
      requires: [{ flag: 'commissionAgreed', fact: 'e47_commission_agreed' }],
      branches: [{ phase: 'after_commission_agreed', briefKey: 'agreedBrief' }] },
    { id: 'e03', num: 3, volume: 1, realm: 'r2', minAct: 2, actors: ['c1'], topicKey: 'old_notebook_quiz', blockFlags: ['c1Fatigued'],
      requires: [{ flag: 'hasOldNotebook', fact: 'c1_old_notebook', diaryR2C1: true }],
      branches: [
        { phase: 'existing_quiz', briefKey: 'existingBrief', all: [{ flag: 'hasExistingQuiz', fact: 'c1_old_quiz_established' }] },
        { phase: 'fresh_quiz', briefKey: 'freshBrief' }
      ] },
    { id: 'e53', num: 53, volume: 1, realm: 'r2', minAct: 2, actors: ['c1', 'c3'], topicKey: 'reclaim_entrust', mutexGroup: 'reclaim_entrust', blockFlags: ['heavyTone'],
      requires: [{ flag: 'priorEntrust', fact: 'c1_entrusted_c3_r2' }],
      branches: [
        { phase: 'reclaim_colleague', briefKey: 'colleagueBrief', all: [{ flag: 'colleagueOnly' }] },
        { phase: 'reclaim_teasing', briefKey: 'teasingBrief' }
      ] },

    // ── 卷 02（6 则）：私话与恋情公开 ──
    { id: 'e79', num: 79, volume: 2, realm: 'r2', minAct: 2, actors: ['c1', 'c3'], topicKey: 'pair_reveal_c3', requireRomance: 'c3', custom: 'e79' },
    { id: 'e73', num: 73, volume: 2, realm: 'r1', minAct: 1, actors: ['c1', 'c2', 'c3', 'c4'], topicKey: 'four_names_vote',
      requires: [{ flag: 'rainyGroupNight', fact: 'r1_group_night_talk' }],
      branches: [
        { phase: 'family_budget_vote', briefKey: 'familyBrief', all: [{ flag: 'familyOnly' }] },
        { phase: 'playful_vote', briefKey: 'playfulBrief' }
      ] },
    { id: 'e74', num: 74, volume: 2, realm: 'r2', minAct: 2, actors: ['c1', 'c2', 'c3'], topicKey: 'ten_char_note_game', blockFlags: ['c1Fatigued'],
      requires: [{ flag: 'offDutyNightTalk', fact: 'r2_friends_note_game' }],
      branches: [
        { phase: 'with_dress_note', briefKey: 'withDressBrief', all: [{ eventRef: 'e54', refTopic: 'dress_pick' }] },
        { phase: 'plain_note', briefKey: 'plainBrief' }
      ] },
    { id: 'e77', num: 77, volume: 2, realm: 'r1', minAct: 1, actors: ['c1', 'c2', 'c3'], topicKey: 'pair_reveal_c1', requireRomance: 'c1',
      requires: [{ flag: 'agreedPublic', fact: 'agree_tell_group_c1_r1' }],
      branches: [
        { phase: 'reveal_settled', briefKey: 'settledBrief', all: [{ flag: 'publicScopeSettled' }] },
        { phase: 'reveal_slip', briefKey: 'slipBrief' }
      ] },
    { id: 'e85', num: 85, volume: 2, realm: 'r1', minAct: 1, actors: ['c1', 'c2'], topicKey: 'extra_vote_morning', prereqEvents: ['e73'],
      requires: [{ flag: 'sharedVoteGame', fact: 'e73_shared_with_user' }],
      branches: [{ phase: 'extra_vote', briefKey: 'brief' }] },
    { id: 'e86', num: 86, volume: 2, realm: 'r2', minAct: 2, actors: ['c1', 'c2', 'c3'], topicKey: 'note_game_round2', prereqEvents: ['e74'],
      branches: [
        { phase: 'guess_round2', briefKey: 'sharedBrief', all: [{ flag: 'sharedNotes', fact: 'e74_shared_with_user' }] },
        { phase: 'user_prompt_only', briefKey: 'promptOnlyBrief', all: [{ flag: 'inviteUserPrompt', fact: 'e74_user_prompt_only' }] }
      ] },

    // ── 卷 03（6 则）：恋爱以后的生活 ──
    { id: 'e89', num: 89, volume: 3, realm: 'r1', minAct: 1, actors: ['c1'], topicKey: 'separate_festival_date', requireRomance: 'c1', blockFlags: ['firstDateDone'],
      requires: [{ flag: 'festivalAgreed', fact: 'r1_festival_date_plan' }],
      branches: [{ phase: 'separate_walk', briefKey: 'brief' }] },
    { id: 'e94', num: 94, volume: 3, realm: 'r2', minAct: 2, actors: ['c1'], topicKey: 'wednesday_schedule',
      requires: [{ flag: 'hasOldNotebook', fact: 'c1_old_notebook', diaryR2C1: true }],
      branches: [
        { phase: 'romance_campus_schedule', briefKey: 'campusRomanceBrief', all: [{ romance: 'c1' }, { flag: 'returnedToSchool', fact: 'c1_returned_school_r2' }] },
        { phase: 'romance_ward_plan', briefKey: 'wardRomanceBrief', all: [{ romance: 'c1' }] },
        { phase: 'family_pickup', briefKey: 'familyPickupBrief', all: [{ flag: 'familyMode', fact: 'c1_family_campus_r2' }, { flag: 'returnedToSchool', fact: 'c1_returned_school_r2' }] }
      ] },
    { id: 'e95', num: 95, volume: 3, realm: 'r2', minAct: 2, actors: ['c2'], topicKey: 'three_photos_miss_you', requireRomance: 'c2',
      requires: [{ flag: 'differentShifts', fact: 'c2_shift_mismatch_r2' }],
      branches: [{ phase: 'three_photos', briefKey: 'brief' }] },
    { id: 'e101', num: 101, volume: 3, realm: 'r1', minAct: 1, actors: ['c3'], topicKey: 'third_request_date', requireRomance: 'c3',
      requires: [{ flag: 'twoPriorRequests', fact: 'c3_date_two_requests_r1' }],
      branches: [{ phase: 'third_request', briefKey: 'brief' }] },
    { id: 'e107', num: 107, volume: 3, realm: 'r1', minAct: 1, actors: ['c4'], topicKey: 'pottery_workshop',
      location: { flag: 'atCraftWorkshop', fact: 'pottery_workshop_visit', re: /陶艺|手工作坊/ },
      branches: [
        { phase: 'romance_pottery', briefKey: 'romanceBrief', all: [{ romance: 'c4' }] },
        { phase: 'family_pottery', briefKey: 'familyBrief', all: [{ flag: 'familyMode', fact: 'c4_family_craft_r1' }] }
      ] },
    { id: 'e108', num: 108, volume: 3, realm: 'r2', minAct: 2, actors: ['c4'], topicKey: 'movie_front_row', requireRomance: 'c4',
      requires: [{ flag: 'moviePlan', fact: 'c4_movie_plan_r2' }],
      branches: [{ phase: 'move_front_row', briefKey: 'brief' }] },

    // ── 卷 04（6 则）：六对友谊与街坊 ──
    { id: 'e_chip', num: 0, volume: 4, realm: 'r1', minAct: 1, actors: ['c1'], topicKey: 'crystal_workshop_pick',
      location: { flag: 'atWorkshop', fact: 'workshop_visit', re: /工坊(?!外)|材料铺/ },
      branches: [
        { phase: 'pick_tight_budget', briefKey: 'tightBudgetBrief', any: [{ flag: 'tightBudget' }, { tightSilver: 135 }] },
        { phase: 'pick_practice_and_refined', briefKey: 'normalBrief' }
      ] },
    { id: 'e123', num: 123, volume: 4, realm: 'r1', minAct: 1, actors: [], topicKey: 'hotspring_bath',
      location: { flag: 'atHotspring', fact: 'hotspring_visit', re: /温泉|浴场/ },
      branches: [
        { phase: 'group_ticket', briefKey: 'groupTicketBrief', actors: ['c2'], all: [{ flag: 'groupTicket', fact: 'hotspring_group_ticket' }] },
        { phase: 'bath_stay', briefKey: 'bathStayBrief', actors: ['c3', 'c4'], all: [{ flag: 'dinnerCovered', fact: 'e123_dinner_covered' }] }
      ] },
    { id: 'e130', num: 130, volume: 4, realm: 'r2', minAct: 2, actors: ['c1'], topicKey: 'borrowed_notes_margin',
      requires: [{ flag: 'notesLentWithMargins', fact: 'c1_notes_lent' }],
      branches: [
        { phase: 'respect_copy', briefKey: 'boundaryBrief', all: [{ flag: 'mindMarginNotes' }] },
        { phase: 'margin_notes', briefKey: 'warmBrief' }
      ] },
    { id: 'e114', num: 114, volume: 4, realm: 'r2', minAct: 2, actors: ['c1', 'c2'], topicKey: 'supermarket_price_check', blockFlags: ['c1Fatigued'],
      requires: [{ flag: 'c2OffShift', fact: 'c2_off_night_shift_r2' }],
      branches: [{ phase: 'price_compare', briefKey: 'brief' }] },
    { id: 'e119', num: 119, volume: 4, realm: 'r1', minAct: 1, actors: ['c2', 'c3'], topicKey: 'tailor_tail_pocket',
      requires: [{ flag: 'coatTailoring', fact: 'c2_coat_alter_r1' }],
      branches: [
        { phase: 'pendant_pocket', briefKey: 'pendantBrief', all: [{ flag: 'knowsPendants', fact: 'c3_knows_c2_pendants' }] },
        { phase: 'small_item_pocket', briefKey: 'plainBrief' }
      ] },
    { id: 'e122', num: 122, volume: 4, realm: 'r2', minAct: 2, actors: ['c2', 'c4'], topicKey: 'secret_bus_breakfast',
      requires: [{ flag: 'breakfastBusMet', fact: 'c2_c4_bus_breakfast_r2' }],
      branches: [
        { phase: 'goose_emoji_code', briefKey: 'codeBrief', all: [{ flag: 'repeatedMeet', fact: 'c2_c4_goose_code_r2' }] },
        { phase: 'first_breakfast_meet', briefKey: 'firstBrief' }
      ] },

    // ── 卷 05（6 则）：偏心与失和 ──
    { id: 'e138', num: 138, volume: 5, realm: 'r2', minAct: 2, actors: ['c1'], topicKey: 'group_assignment_80',
      requires: [{ flag: 'priorGroupProject', fact: 'c1_group_project_r2' }],
      branches: [{ phase: 'group_review', briefKey: 'brief' }] },
    { id: 'e145', num: 145, volume: 5, realm: 'r1', minAct: 1, actors: ['c1', 'c2'], topicKey: 'math_problem_tease',
      requires: [{ flag: 'mathStoryRecognized', fact: 'c2_calc_slip_r1' }],
      branches: [{ phase: 'silver_coin_detail', briefKey: 'brief' }] },
    { id: 'e146', num: 146, volume: 5, realm: 'r2', minAct: 2, actors: ['c1', 'c3'], topicKey: 'reclaim_entrust', mutexGroup: 'reclaim_entrust',
      requires: [{ flag: 'priorEntrust', fact: 'c1_entrusted_c3_r2' }, { flag: 'mutualFeelingsKnown', fact: 'c1_c3_mutual_aware_r2' }],
      branches: [{ phase: 'reclaim_serious', briefKey: 'brief' }] },
    { id: 'e147', num: 147, volume: 5, realm: 'r1', minAct: 4, actors: ['c1', 'c4'], topicKey: 'declined_without_asking', blockFlags: ['concernOnly'],
      requires: [{ flag: 'academyInvite', fact: 'r1_academy_invite' }, { flag: 'c4DeclinedForC1', fact: 'c4_declined_academy_r1' }],
      branches: [{ phase: 'unilateral_decline', briefKey: 'brief' }] },
    { id: 'e150', num: 150, volume: 5, realm: 'r1', minAct: 1, actors: ['c3', 'c4'], topicKey: 'ledger_dispute_seat',
      requires: [{ flag: 'publicLedgerDispute', fact: 'r1_ledger_dispute' }],
      branches: [{ phase: 'sit_farther', briefKey: 'brief' }] },
    { id: 'e160', num: 160, volume: 5, realm: 'r2', minAct: 2, actors: ['c1'], topicKey: 'she_waited_this_time',
      prereqEvents: ['e138'], altPrereq: { flag: 'similarPriorProject', fact: 'c1_group_project_conflict_r2' },
      requires: [{ flag: 'newCollabChance', fact: 'c1_new_collab_r2' }],
      branches: [{ phase: 'waited_before_edit', briefKey: 'brief' }] },

    // ── 卷 06（6 则）：争吵与次日余波 ──
    { id: 'e161', num: 161, volume: 6, realm: 'r1', minAct: 4, actors: ['c1', 'c2'], topicKey: 'spell_demo_quarrel',
      requires: [
        { flag: 'priorSpellSlip', fact: 'r1_spell_slip' },
        { flag: 'c2CoveredBefore', fact: 'c2_covered_spell_r1' },
        { flag: 'newDemoInvite', fact: 'r1_demo_invite' }
      ],
      branches: [{ phase: 'demo_quarrel', briefKey: 'brief' }] },
    { id: 'e162', num: 162, volume: 6, realm: 'r2', minAct: 2, actors: ['c1', 'c3'], topicKey: 'same_day_invite_clash',
      requires: [{ flag: 'c1ToldPlan', fact: 'c1_shared_plan_r2' }, { flag: 'sameDayConflict', fact: 'c1_c3_date_clash_r2' }],
      branches: [
        { phase: 'knew_date', briefKey: 'knewDateBrief', all: [{ flag: 'c3KnewExactDate' }] },
        { phase: 'unknowing_date', briefKey: 'unknowingDateBrief' }
      ] },
    { id: 'e166', num: 166, volume: 6, realm: 'r2', minAct: 2, actors: ['c3', 'c4'], topicKey: 'finish_my_sentence',
      requires: [{ flag: 'sameMeeting', fact: 'r2_joint_discussion' }, { flag: 'opinionSummarizedEarly', fact: 'c4_early_summary_r2' }],
      branches: [{ phase: 'let_me_finish', briefKey: 'brief' }] },
    { id: 'e179', num: 179, volume: 6, realm: 'r1', minAct: 5, actors: ['c1'], topicKey: 'watch_cost_r1_doubt',
      requires: [{ storyAware: 'r1' }],
      branches: [
        { phase: 'with_research_plan', briefKey: 'planBrief', all: [{ flag: 'hasResearchPlan', fact: 'c1_research_plan_r1' }] },
        { phase: 'general_aspiration', briefKey: 'generalBrief' }
      ] },
    { id: 'e180', num: 180, volume: 6, realm: 'r2', minAct: 5, actors: ['c1'], topicKey: 'watch_handover_r2_doubt',
      branches: [
        { phase: 'already_offered', briefKey: 'offeredBrief', all: [{ storyAware: 'r2' }, { notHandedOver: 'r2' }, { notUnlinked: true }, { flag: 'userAlreadyOffered', fact: 'user_offered_handover_r2' }] },
        { phase: 'hesitating_ask', briefKey: 'askBrief', all: [{ storyAware: 'r2' }, { notHandedOver: 'r2' }, { notUnlinked: true }] },
        { phase: 'light_tired', briefKey: 'lightBrief', all: [{ flag: 'lightTiredMode', fact: 'c1_light_tired_r2' }] }
      ] },
    { id: 'e181', num: 181, volume: 6, realm: 'r1', minAct: 1, actors: ['c1', 'c2'], topicKey: 'pass_the_salt',
      branches: [
        { phase: 'after_161_heavy', briefKey: 'after161Brief', all: [{ minAct: 4 }, { eventDone: 'e161' }] },
        { phase: 'light_tiff', briefKey: 'lightBrief', all: [{ flag: 'unresolvedFriction', fact: 'c1_c2_friction_r1' }] }
      ] }
  ]);

  const RULE_BY_ID = Object.create(null);
  for (let rIdx = 0; rIdx < CATALOG_RULES.length; rIdx++) {
    RULE_BY_ID[CATALOG_RULES[rIdx].id] = CATALOG_RULES[rIdx];
  }
  // 兼容数字编号（如 '54' / '03'）与标准标识（'e54' / 'e03' / 'e_chip'）的事件标识归一
  function normalizeEventId(rawId) {
    const s = typeof rawId === 'string' ? rawId.trim() : '';
    if (!s) return '';
    if (RULE_BY_ID[s]) return s;
    if (/^\d+$/.test(s)) {
      const direct = 'e' + s;
      if (RULE_BY_ID[direct]) return direct;
      const padded = 'e' + (s.length < 2 ? '0' + s : s);
      if (RULE_BY_ID[padded]) return padded;
    }
    return s;
  }
  // 导出无剧透只读目录元信息（仅含编号、卷次、场域、最低幕次与角色编码，不含简报原文）
  function listCatalogMeta(volumeFilter) {
    const out = [];
    for (let i = 0; i < CATALOG_RULES.length; i++) {
      const r = CATALOG_RULES[i];
      if (Number.isInteger(volumeFilter) && r.volume !== volumeFilter) continue;
      out.push({
        id: r.id,
        num: r.num,
        volume: r.volume,
        realm: r.realm,
        minAct: r.minAct,
        actors: r.actors.slice(),
        topicKey: r.topicKey,
        mutexGroup: r.mutexGroup || '',
        prereqEvents: Array.isArray(r.prereqEvents) ? r.prereqEvents.slice() : [],
        requireRomance: r.requireRomance || ''
      });
    }
    return out;
  }

  function _passesStageAndCast(rule, stateSnap, act, realm) {
    if (rule.realm !== 'any' && rule.realm !== realm) return false;
    if (act < (rule.minAct || 1)) return false;
    if (rule.maxAct && act > rule.maxAct) return false;
    return _areActorsPresent(stateSnap, rule.actors);
  }

  function _passesRuleGuards(rule, stateSnap, cur, opps, realm) {
    if (_isClosedOpp(cur)) return false;
    if (rule.requireAccepted && (!cur || cur.request !== 'accepted')) return false;
    if (_hasBlockedFlag(cur, rule.blockFlags)) return false;
    if (_isMutexBlocked(rule, stateSnap, opps)) return false;
    if (!_checkPrereqs(rule, stateSnap, cur, opps, realm)) return false;
    if (rule.requireRomance && !_isRomanceConfirmed(stateSnap, cur, rule.requireRomance, realm)) return false;
    return _checkLocation(rule.location, stateSnap, cur, realm);
  }
  // 评估单条密封事件在当前状态下是否满足全部门禁并返回命中的起笔分支（纯函数）
  function evaluateCatalogEvent(spec, stateSnap, opps, act, realm, sceneHit) {
    if (!spec || !spec.id) return null;
    const rule = RULE_BY_ID[spec.id];
    if (!rule) return null;
    if (!_passesStageAndCast(rule, stateSnap, act, realm)) return null;
    const cur = _findOppForRule(opps, rule, realm);
    if (rule.early && (!sceneHit || cur)) return null;
    if (!_passesRuleGuards(rule, stateSnap, cur, opps, realm)) return null;
    const ctx = { state: stateSnap, cur: cur, opps: opps, act: act, realm: realm };
    if (rule.custom) {
      const fn = CUSTOM_EVALUATORS[rule.custom];
      return typeof fn === 'function' ? fn(rule, spec, ctx) : null;
    }
    if (!_matchAllClauses(rule.requires, ctx)) return null;
    return _selectBranch(rule, spec, ctx);
  }

  NS.eventCatalog = Object.freeze({
    TOTAL_EVENTS: TOTAL_EVENTS,
    VOLUME_COUNT: VOLUME_COUNT,
    MUTEX_GROUPS: MUTEX_GROUPS,
    CATALOG_RULES: CATALOG_RULES,
    normalizeEventId: normalizeEventId,
    listCatalogMeta: listCatalogMeta,
    evaluateCatalogEvent: evaluateCatalogEvent
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
