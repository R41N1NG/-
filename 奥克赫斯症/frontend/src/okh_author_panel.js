/**
 * @module      okh_author_panel
 * @updated     2026-12-25 19:28
 * @status      active
 * @reason      升级 v0.9 作者实机测试控制台：新增 v0.8 36 则分卷事件快速筛选（兼容 9/36 则）与 v0.9 日记 D70 预写队列状态、冷却重置及本地模拟补写演练（<=600 行、零禁词）
 * @deps        OKH_AUTHOR.DATA, window.__OKH_STATE__, window.__OKH_UI__, window.__OKH_AUTHOR_BRIDGE__
 * @provides    { OKH_AUTHOR.mount }
 */
(function () {
  'use strict';

  const NS = window.OKH_AUTHOR || (window.OKH_AUTHOR = {});
  const D = NS.DATA || {};

  function _resolveHostWin() {
    try { if (window.parent && window.parent !== window && window.parent.document) return window.parent; } catch (err) { /* ignore */ }
    return window;
  }
  function _el(doc, parent, tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }
  function _btn(doc, parent, label, onClick, cls) {
    const b = _el(doc, parent, 'button', 'at-btn' + (cls ? ' ' + cls : ''), label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function _parseRegexStr(raw) {
    const m = /^\/([\s\S]+)\/([gimsuy]*)$/.exec(String(raw || ''));
    if (!m) return null;
    try { return new RegExp(m[1], m[2]); } catch (err) { return null; }
  }
  function _fillSelect(doc, parent, list, val, onChange) {
    const sel = _el(doc, parent, 'select');
    (list || []).forEach(function (it) { const o = _el(doc, sel, 'option', '', it.name); o.value = it.code || it.key; });
    sel.value = val;
    sel.addEventListener('change', function () { onChange(sel.value); });
    return sel;
  }

  function mount() {
    const hostWin = _resolveHostWin();
    const doc = hostWin && hostWin.document;
    if (!doc || !doc.body) return null;
    try { if (hostWin.__OKH_AUTHOR__ && typeof hostWin.__OKH_AUTHOR__.stop === 'function') hostWin.__OKH_AUTHOR__.stop(); } catch (err) { /* ignore */ }

    const offs = [], timers = [];
    let stopped = false, mounted = false, drawerOpen = false, activeTab = 'audit';
    let probeEnabled = false, shiftSeq = 1, diagFloorId = '', avaChar = 'c1', avaRealm = 'r1', evVolFilter = 0, evPreferPicked = '';
    let regexSample = '妮丝：[smile]“哥哥，这里光线正好。”';
    let ui = { fab: null, drawer: null, body: null, toast: null, badge: null, tabBtns: {} };
    const stPick = { duo: false, c1: 'c1', p1: 'daily', c2: 'c2', p2: 'daily', active: 'left', niseOutfit: 'auto' };

    function _ctx() {
      try { return (hostWin.SillyTavern && typeof hostWin.SillyTavern.getContext === 'function') ? hostWin.SillyTavern.getContext() : null; } catch (err) { return null; }
    }
    function _currentChar() {
      const c = _ctx();
      if (!c || c.groupId || c.characterId === undefined || c.characterId === null || c.characterId === '') return null;
      return c.characters ? (c.characters[c.characterId] || null) : null;
    }
    function _isAuthorCard() {
      const ch = _currentChar();
      if (!ch) return false;
      const ext = ch.data && ch.data.extensions;
      if (ext && ext.okh_author_debug && ext.okh_author_debug.enabled === true) return true;
      return String(ch.name || (ch.data && ch.data.name) || '').indexOf('作者测试') >= 0;
    }
    function _sm() { return (hostWin && hostWin.__OKH_STATE__) || null; }
    function _uiApi() { return (hostWin && hostWin.__OKH_UI__) || null; }
    function _bridge() { return (hostWin && hostWin.__OKH_AUTHOR_BRIDGE__) || null; }

    function _latestAssistantFloorId() {
      const c = _ctx(), chat = (c && Array.isArray(c.chat)) ? c.chat : [];
      for (let i = chat.length - 1; i >= 0; i--) {
        const m = chat[i];
        if (m && !m.is_user && !m.is_system && !m.is_hidden) return i;
      }
      return -1;
    }
    function _toast(msg, isErr) {
      if (!ui.toast) return;
      ui.toast.textContent = String(msg || '');
      ui.toast.classList.toggle('err', Boolean(isErr));
    }
    function _readCurrentFull() {
      const sm = _sm(), id = _latestAssistantFloorId();
      if (!sm || id < 0 || typeof sm.getFloorState !== 'function') return null;
      return sm.getFloorState(id, true) || sm.getFloorState(0, true) || null;
    }
    function _refreshBadge() {
      const full = _readCurrentFull(), realm = (full && full._realm === 'r2') ? 'r2' : 'r1', act = (full && Number.isInteger(full._act)) ? full._act : 1;
      if (ui.fab) ui.fab.classList.toggle('is-r2', realm === 'r2');
      if (ui.badge) { ui.badge.textContent = 'Act ' + act + ' · ' + realm; ui.badge.classList.toggle('is-r2', realm === 'r2'); }
    }
    function _afterStateChange(msg) {
      const u = _uiApi();
      if (u && typeof u.refresh === 'function') u.refresh();
      _refreshBadge();
      if (msg) _toast(msg, false);
      renderBody();
    }
    function _runStory(action, spec, label) {
      const sm = _sm(), id = _latestAssistantFloorId();
      if (!sm || typeof sm.runStoryAction !== 'function' || id < 0) { _toast('状态机尚未就绪或无可用助手楼层', true); return null; }
      const res = sm.runStoryAction(id, action, spec || {});
      if (res && res.ok) _afterStateChange('已执行：' + label + '（#' + id + ' 楼）');
      else _toast('拒绝：' + ((res && res.errors && res.errors[0] && res.errors[0].detail) || (res && res.status) || action), true);
      return res;
    }
    function _runRoute(spec, label) {
      const sm = _sm(), id = _latestAssistantFloorId();
      if (!sm || typeof sm.applyRouteTransition !== 'function' || id < 0) { _toast('状态机尚未就绪或无可用助手楼层', true); return null; }
      const res = sm.applyRouteTransition(id, spec || {});
      if (res && res.ok) _afterStateChange('已更新路由：' + label + '（#' + id + ' 楼）');
      else _toast('路由被拦截：' + ((res && res.errors && res.errors[0] && res.errors[0].detail) || (res && res.status) || label), true);
      return res;
    }
    function _copyText(txt, okTip) {
      const nav = hostWin && hostWin.navigator;
      if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
        nav.clipboard.writeText(txt).then(function () { _toast(okTip, false); }).catch(function () { _toast('剪贴板受限，请直接从预览框复制', true); });
      } else _toast('当前环境无剪贴板接口，已输出至预览框', false);
    }
    function _buildDiagReport() {
      const sm = _sm(), c = _ctx(), id = _latestAssistantFloorId();
      return {
        ts: new Date().toISOString(), ua: (hostWin.navigator && hostWin.navigator.userAgent) || '',
        viewport: { w: hostWin.innerWidth || 0, h: hostWin.innerHeight || 0 },
        stateVersion: sm ? sm.version : '', uiVersion: (_uiApi() && _uiApi().version) || '',
        chatLen: (c && Array.isArray(c.chat)) ? c.chat.length : 0, latestAssistantId: id,
        publicState: (sm && id >= 0) ? sm.getFloorState(id, false) : null,
        fullState: (sm && id >= 0) ? sm.getFloorState(id, true) : null,
        economy: sm && typeof sm.getEconomySnapshot === 'function' ? sm.getEconomySnapshot(id)
          : (sm && typeof sm.getEconomySummary === 'function' ? sm.getEconomySummary(id) : null),
        diary: sm && typeof sm.listVisibleDiary === 'function' ? sm.listVisibleDiary({ maxMessageId: id, includeUnread: true }) : null,
        injection: sm && typeof sm.getInjectionSnapshot === 'function' ? sm.getInjectionSnapshot() : null,
        audits: sm && typeof sm.getPromptAudits === 'function' ? sm.getPromptAudits() : [],
        diagnostics: sm && typeof sm.getDiagnostics === 'function' ? sm.getDiagnostics() : []
      };
    }
    function _applyStageOverrideFromPick() {
      const br = _bridge();
      if (!br) { _toast('舞台桥接句柄尚未就绪', true); return; }
      const slots = (stPick.duo ? [stPick.c1, stPick.c2] : [stPick.c1]).filter(function (v, idx, arr) { return arr.indexOf(v) === idx; });
      const active = (stPick.active === 'right' && slots[1]) ? slots[1] : slots[0];
      const poses = {}; poses[stPick.c1] = stPick.p1; if (stPick.duo) poses[stPick.c2] = stPick.p2;
      const outfits = {}, full = _readCurrentFull();
      if ((!full || full._realm !== 'r2') && stPick.niseOutfit === 'winter') outfits.c1 = 'winter';
      else if ((!full || full._realm !== 'r2') && stPick.niseOutfit === 'dress') outfits.c1 = '';
      br.setStageOverride({ slots: slots, active: active, poses: poses, outfits: outfits });
      _toast('已覆盖舞台：' + slots.join('+') + '（' + stPick.p1 + (stPick.duo ? ' / ' + stPick.p2 : '') + '）', false);
    }
    function _stepPick(kind, delta) {
      const list = kind === 'char' ? D.CHARS : D.POSES;
      if (!Array.isArray(list) || !list.length) return;
      const curKey = kind === 'char' ? stPick.c1 : stPick.p1;
      const idx = (list.findIndex(function (x) { return (x.code || x.key) === curKey; }) + delta + list.length) % list.length;
      if (kind === 'char') stPick.c1 = list[idx].code; else stPick.p1 = list[idx].key;
      _applyStageOverrideFromPick(); renderBody();
    }
    function _toggleRealmCompare() {
      const full = _readCurrentFull(), target = (full && full._realm === 'r2') ? 'r1' : 'r2', u = _uiApi();
      const res = target === 'r2'
        ? _runRoute({ act: Math.max(2, (full && full._act) || 1), realm: 'r2', phase: '' }, '切换 r2 对照')
        : _runRoute({ act: 1, realm: 'r1', phase: '', closing: false, fromRealm: '' }, '切换 r1 对照');
      if (res && res.ok) {
        if (u && typeof u.setScene === 'function') u.setScene({ sceneId: target === 'r2' ? 's14' : 's01', inlay: target === 'r2' ? 'i14' : 'i01' });
        if (_bridge() && _bridge().getStageOverride()) _applyStageOverrideFromPick();
      }
    }

    function _renderAuditTab(box) {
      const sm = _sm(), c = _ctx(), id = _latestAssistantFloorId(), full = _readCurrentFull();
      const inj = sm && typeof sm.getInjectionSnapshot === 'function' ? sm.getInjectionSnapshot() : null;
      const route = (full && full._route) || {}, duty = (full && full._story && full._story.duty) || { r1: {}, r2: {} };
      const card1 = _el(doc, box, 'div', 'at-card');
      _el(doc, card1, 'div', 'at-sec-title', '实时状态总览');
      const kv = _el(doc, card1, 'div', 'at-kv');
      [
        ['版本', (sm ? sm.version : '-') + ' / ' + ((_uiApi() && _uiApi().version) || '-')],
        ['楼层锚点', '总 ' + ((c && Array.isArray(c.chat)) ? c.chat.length : 0) + ' 条 ｜ 末助手 #' + id + (full && full._meta ? ' (swipe ' + full._meta.swipeId + ')' : '')],
        ['幕次与场域', 'Act ' + ((full && full._act) || 1) + ' · ' + ((full && full._realm) || 'r1') + ' · phase=' + (route.phase || '常态') + (route.closing ? ' [closing]' : '')],
        ['安顿与联系', 'settled=' + (route.settled || 0) + ' · unlinked=' + Boolean(route.unlinked) + ' · fade=' + ((full && full._story && full._story.fadeStage) || 0)],
        ['承担者', 'r1:' + (duty.r1.holder || 'c1') + ' / r2:' + (duty.r2.holder || 'c1')],
        ['已开证据门', (Array.isArray(route.gates) && route.gates.length) ? route.gates.join(', ') : '无'],
        ['留影与注入', ((full && full.crystal && full.crystal.status) || 'pending') + ' ｜ 活跃注入块 ' + ((inj && inj.count) || 0)]
      ].forEach(function (pair) { _el(doc, kv, 'span', '', pair[0]); _el(doc, kv, 'strong', '', pair[1]); });

      const cardEco = _el(doc, box, 'div', 'at-card');
      _el(doc, cardEco, 'div', 'at-sec-title', '经济与日记状态 · D70 预写队列');
      const ecoKv = _el(doc, cardEco, 'div', 'at-kv');
      const ecoSnap = sm && sm.getEconomySnapshot ? sm.getEconomySnapshot(id) : null;
      const ecoCur = sm && sm.getEconomySummary ? sm.getEconomySummary(id) : null;
      const r1Eco = (ecoSnap && ecoSnap.r1) || (ecoCur && ecoCur.realm === 'r1' ? ecoCur : null);
      const r2Eco = (ecoSnap && ecoSnap.r2) || (ecoCur && ecoCur.realm === 'r2' ? ecoCur : null);
      const r1Text = (r1Eco && r1Eco.moneyText) || (full && typeof full.silver === 'number' ? (Math.floor(full.silver / 100) + ' 金 ' + String(Math.abs(full.silver % 100)).padStart(2, '0') + ' 银') : '-');
      const r1SfCnt = (r1Eco && Array.isArray(r1Eco.specialFunds)) ? r1Eco.specialFunds.length : 0;
      const r2Text = (r2Eco && r2Eco.moneyText) || (r2Eco && Number.isFinite(Number(r2Eco.rmb)) ? (r2Eco.rmb + ' 元') : '未初始化/未启用');
      const diaryInfo = sm && sm.listVisibleDiary ? sm.listVisibleDiary({ maxMessageId: id, includeUnread: true }) : null;
      const dPages = (diaryInfo && Array.isArray(diaryInfo.pages)) ? diaryInfo.pages : [];
      const readCnt = dPages.filter(function (p) { return p && p.read; }).length;
      const u = _uiApi(), dr = (u && u.getDiaryRunnerStatus) ? u.getDiaryRunnerStatus() : null;
      const drCd = dr ? ((dr.cooldownRemainingMs > 0 ? Math.ceil(dr.cooldownRemainingMs / 1000) + 's' : '0s') + ' / 余' + (dr.turnsRemaining || 0) + '轮') : '-';
      const drLast = (dr && dr.lastRun) ? (dr.lastRun.mode + ':' + dr.lastRun.status + ' (' + (dr.lastRun.committedCount || 0) + '页)') : '尚无记录';
      const preLbl = diaryInfo ? (diaryInfo.autoPrewrite !== false ? '开启 (D70)' : '已关闭 (保留页与素材)') : '未就绪';
      const drState = dr ? ((dr.costConsentAck ? '已确认' : '待确认') + (dr.inFlight ? ' · 执行中' : (dr.deferredAuto ? ' · 让路挂起' : '')) + ' ｜ 冷却 ' + drCd + ' ｜ ' + drLast) : '执行器未就绪';
      [
        ['r1 旅费', r1Text + (r1SfCnt ? (' ｜ 专项款 ' + r1SfCnt + ' 项') : '')],
        ['r2 生活费', r2Text],
        ['日记统计', diaryInfo ? (preLbl + ' ｜ 已读 ' + readCnt + '/' + dPages.length + ' ｜ 待写 ' + (diaryInfo.pendingCount || 0) + ' ｜ 素材 ' + (diaryInfo.materialCount || 0)) : 'v0.6 日记模块未就绪'],
        ['D70 队列', drState]
      ].forEach(function (pair) { _el(doc, ecoKv, 'span', '', pair[0]); _el(doc, ecoKv, 'strong', '', pair[1]); });
      const dBtns = _el(doc, cardEco, 'div', 'at-grid');
      _btn(doc, dBtns, '重置预写冷却', function () {
        if (!u || !u.resetDiaryCooldown) { _toast('日记执行器未就绪', true); return; }
        u.resetDiaryCooldown(); _toast('已重置 D70 预写冷却（8 轮 / 10 分钟清零）', false); renderBody();
      });
      _btn(doc, dBtns, '模拟补写演练', function () { _runDiaryDrySimulation(id, (full && full._realm === 'r2') ? 'r2' : 'r1'); }, 'gold');

      const card2 = _el(doc, box, 'div', 'at-card');
      _el(doc, card2, 'div', 'at-sec-title', '互斥探针与对外审计');
      const r2 = _el(doc, card2, 'div', 'at-grid');
      _btn(doc, r2, probeEnabled ? '探针：已开启 (点击关闭)' : '探针：已关闭 (SNOW/WARD)', function () {
        if (!sm || typeof sm.configureProbe !== 'function') { _toast('状态机无探针接口', true); return; }
        probeEnabled = !probeEnabled;
        sm.configureProbe({ enabled: probeEnabled, r1Marker: 'SNOW_TEST_873', r2Marker: 'WARD_TEST_298' });
        _toast(probeEnabled ? '已启用互斥探针 SNOW_TEST_873 / WARD_TEST_298' : '已关闭互斥探针', false);
        renderBody();
      }, probeEnabled ? 'on' : '');
      _btn(doc, r2, '刷新', renderBody);
      _btn(doc, r2, '清空审计', function () { if (sm && sm.clearAudits) sm.clearAudits(); _toast('已清空审计记录', false); renderBody(); }, 'warn');
      _btn(doc, r2, '复制诊断 JSON', function () { _copyText(JSON.stringify(_buildDiagReport(), null, 2), '已复制完整真机诊断 JSON'); });

      const audits = (sm && typeof sm.getPromptAudits === 'function') ? sm.getPromptAudits() : [];
      if (!audits.length) { _el(doc, card2, 'p', 'at-note', '暂无审计记录。发出一轮对话后，此处将显示每条主/副请求的注入块、去重数、跨界泄漏与探针命中计数。'); return; }
      const tbl = _el(doc, card2, 'table', 'at-table'), hr = _el(doc, _el(doc, tbl, 'thead'), 'tr');
      ['#', '类型', '幕/界', '注入ID', '静/重/悬/锁', '漏(旁/内)', '探针(r1/r2)'].forEach(function (h) { _el(doc, hr, 'th', '', h); });
      const tb = _el(doc, tbl, 'tbody');
      for (let i = audits.length - 1; i >= 0; i--) {
        const a = audits[i], tr = _el(doc, tb, 'tr'), pc = a.probeCounts || { r1: 0, r2: 0 };
        [String(a.seq), a.requestKind + '/' + a.genType, 'A' + a.act + ' ' + a.realm,
          (a.injectedIds && a.injectedIds.length) ? a.injectedIds.join(',') : '-',
          [a.staticHitCount, a.dedupedStaticCount, a.suspendedLeakCount, (a.lockedLeakIds || []).length].join('/'),
          (a.hasCutawayLeak ? 'Y' : 'N') + '/' + (a.hasInternalMetaLeak ? 'Y' : 'N'), pc.r1 + '/' + pc.r2
        ].forEach(function (txt) { _el(doc, tr, 'td', '', txt); });
      }
    }

    function _runDiaryDrySimulation(floorId, realm) {
      const sm = _sm(), u = _uiApi();
      if (!sm || !u || !u.backfillDiaryPage || floorId < 0) { _toast('日记执行器或状态机尚未就绪', true); return; }
      const batch = sm.prepareDiaryBatch ? sm.prepareDiaryBatch(floorId, { realm: realm, force: true, maxBatch: 1 }) : null;
      let target = (batch && batch.tasks && batch.tasks[0]) ? { pageId: batch.tasks[0].pageId, owner: batch.tasks[0].owner, dayKey: batch.tasks[0].dayKey } : null;
      if (!target && sm.runDiaryAction) {
        const dayOrd = 900 + shiftSeq++;
        const rec = sm.runDiaryAction(floorId, 'record_material', { owner: 'c1', realm: realm, dayKey: '演练日#' + dayOrd, dayOrder: dayOrd, text: '作者台演练：顺手记下一段当日日常，校验按需补写闭环。' });
        if (rec && rec.ok && rec.meta && rec.meta.queuedPageId) target = { pageId: rec.meta.queuedPageId, owner: 'c1', dayKey: '演练日#' + dayOrd };
      }
      if (!target) { _toast('未能准备演练素材页', true); return; }
      u.backfillDiaryPage(target, {
        generateFn: function (p, meta) {
          const pid = (meta && meta.pageIds && meta.pageIds[0]) || target.pageId;
          return Promise.resolve('===PAGE:' + pid + '===\n标题：作者台演练记录\n本地模拟副模型按当时素材补写完成（0 次真实 API 计费）。\n===END===');
        }
      }).then(function (res) {
        if (res && res.ok) _afterStateChange('模拟补写演练通过：' + target.pageId + '（0 真实计费）');
        else _toast('模拟补写未落盘：' + ((res && res.reason) || '未知状态'), true);
      });
    }

    function _renderStoryTab(box) {
      const full = _readCurrentFull(), realm = (full && full._realm) || 'r1';
      const card1 = _el(doc, box, 'div', 'at-card');
      _el(doc, card1, 'div', 'at-sec-title', '六幕与双界快捷跳转（仅用于作者实机跳测）');
      const g1 = _el(doc, card1, 'div', 'at-grid-2');
      [
        ['重置第一幕 (r1)', function () { _runRoute({ act: 1, realm: 'r1', phase: '', closing: false, fromRealm: '', unlinked: false, settled: 0 }, '重置第一幕'); }],
        ['二幕收尾保原界', function () { _runStory('enter_act2', { closing: true, bridgeNote: '作者测试：二幕收尾保原界' }, '二幕收尾保原界'); }],
        ['进入二幕 (r2)', function () { _runStory('enter_act2', { closing: false }, '进入二幕'); }],
        ['三幕日常 (r2)', function () { _runStory('settle_act2_intro', { toAct3: true }, '推进三幕日常'); }],
        ['四幕亲自唤醒 (a4_calm)', function () { _runStory('enter_act4', { wokeByUser: true }, '四幕亲自唤醒'); }],
        ['四幕偶发失手 (a4_wane)', function () { _runStory('enter_act4_decline', { afterCalmPeriod: true }, '四幕偶发失手'); }],
        ['五幕揭示 (a5_open)', function () { _runStory('act5_reveal', { unlockShift: false }, '五幕旧魔法揭示'); }],
        ['五幕解锁凝神 (a5_link)', function () { _runStory('act5_reveal', { unlockShift: true }, '五幕解锁凝神'); }],
        ['听怀表回响', function () { _runStory('listen_echo', {}, '听怀表回响'); }],
        ['夜晚凝神换侧', function () { _runStory('shift_watch', { inDanger: false, isNight: true, deliberate: true, nightKey: 'dbg_n_' + (shiftSeq++) }, '夜晚凝神换侧'); }],
        ['六幕清醒交接', function () { _runStory('attempt_handover', { side: realm, toHolder: 'user', userWilling: true, partnerConsented: true, partnerAwake: true, takerAble: true }, '清醒交接'); }],
        ['双侧皆安顿', function () { _runStory('mark_settled', { side: 'r1', settled: true }, 'r1 安顿'); _runStory('mark_settled', { side: 'r2', settled: true }, 'r2 安顿'); }],
        ['推进渐淡 +1', function () { const cur = (full && full._story && Number.isInteger(full._story.fadeStage)) ? full._story.fadeStage : 0; _runStory('advance_fade', { stage: Math.min(4, cur + 1) }, '推进渐淡'); }],
        ['断联切另一侧', function () { _runStory('switch_epilogue_side', { targetSide: realm === 'r1' ? 'r2' : 'r1' }, '断联切换'); }]
      ].forEach(function (pair) { _btn(doc, g1, pair[0], pair[1]); });

      const card2 = _el(doc, box, 'div', 'at-card');
      _el(doc, card2, 'div', 'at-sec-title', '证据门禁解锁（需 >= 1 楼助手回复）');
      const g2 = _el(doc, card2, 'div', 'at-grid-2');
      (D.EVIDENCE_GATES || []).forEach(function (g) {
        const on = Boolean(full && full._route && Array.isArray(full._route.gates) && full._route.gates.indexOf(g.code) >= 0);
        _btn(doc, g2, (on ? '✓ ' : '') + g.label, function () {
          if (_latestAssistantFloorId() < 1) { _toast('当前仅 0 楼，请先对话 1 轮产生 1 楼后再验实证门禁', true); return; }
          _runRoute({ unlockGates: [g.code] }, '解锁 ' + g.code);
        }, on ? 'on' : '');
      });

      const card3 = _el(doc, box, 'div', 'at-card');
      const sm = _sm(), previewPlan = (sm && sm.previewTurnEvents) ? sm.previewTurnEvents({ includeCatalogMeta: true }) : null;
      const liveMeta = (previewPlan && Array.isArray(previewPlan.catalogMeta) && previewPlan.catalogMeta.length)
        ? previewPlan.catalogMeta : ((sm && sm.listEventCatalog) ? sm.listEventCatalog() : null);
      const liveIds = Array.isArray(liveMeta) && liveMeta.length ? new Set(liveMeta.map(function (m) { return m && m.id; })) : null;
      const catalogCount = liveIds ? liveIds.size : 9;
      _el(doc, card3, 'div', 'at-sec-title', '下轮分卷事件 / 旁场钩子预设（当前加载 ' + catalogCount + ' 则）');
      const volRow = _el(doc, card3, 'div', 'at-grid');
      (D.EVENT_VOLUMES || []).forEach(function (v) {
        _btn(doc, volRow, v.label, function () { evVolFilter = v.vol; renderBody(); }, evVolFilter === v.vol ? 'on' : '');
      });
      const ctrlRow = _el(doc, card3, 'div', 'at-grid');
      _btn(doc, ctrlRow, '清除事件预设', function () {
        evPreferPicked = '';
        if (sm && sm.stageTurnHooks) sm.stageTurnHooks({ hook0801: false, hook0802: false, preferEventId: '' });
        _toast('已清除下轮钩子预设', false); renderBody();
      }, !evPreferPicked ? 'on' : '');
      _btn(doc, ctrlRow, '预设旁场转镜 (08.02)', function () {
        if (sm && sm.stageTurnHooks) { sm.stageTurnHooks({ hook0802: true }); _toast('已预设下轮旁场转镜 (08.02)', false); }
      });
      const g3 = _el(doc, card3, 'div', 'at-grid');
      const list = (D.EVENT_PREFERS || []).filter(function (ev) { return evVolFilter === 0 || ev.vol === evVolFilter; });
      list.forEach(function (ev) {
        const ready = liveIds ? liveIds.has(ev.id) : Boolean(ev.base9);
        _btn(doc, g3, (ready ? '' : '·') + ev.label, function () {
          if (!sm || typeof sm.stageTurnHooks !== 'function') return;
          evPreferPicked = ev.id;
          sm.stageTurnHooks({ hook0801: true, preferEventId: ev.id });
          _toast('已预设下轮起笔：' + ev.label + ' [' + ev.id + ']' + (ready ? '' : '（待 v0.8 扩容合拢生效）'), false);
          renderBody();
        }, evPreferPicked === ev.id ? 'on' : '');
      });
    }

    function _renderStageTab(box) {
      const br = _bridge(), u = _uiApi(), full = _readCurrentFull(), isR2 = Boolean(full && full._realm === 'r2');
      const card1 = _el(doc, box, 'div', 'at-card'), t1 = _el(doc, card1, 'div', 'at-sec-title');
      _el(doc, t1, 'span', '', '立绘覆盖与双界同姿态对照');
      _btn(doc, t1, isR2 ? '切回 r1 对比' : '切到 r2 对比', _toggleRealmCompare, 'gold');

      const ctl = _el(doc, card1, 'div', 'at-row');
      _fillSelect(doc, ctl, D.CHARS, stPick.c1, function (v) { stPick.c1 = v; _applyStageOverrideFromPick(); });
      _fillSelect(doc, ctl, D.POSES, stPick.p1, function (v) { stPick.p1 = v; _applyStageOverrideFromPick(); });
      const duoLbl = _el(doc, ctl, 'label', ''), duoChk = _el(doc, duoLbl, 'input');
      duoChk.type = 'checkbox'; duoChk.checked = stPick.duo;
      duoChk.addEventListener('change', function () { stPick.duo = duoChk.checked; _applyStageOverrideFromPick(); renderBody(); });
      _el(doc, duoLbl, 'span', '', ' 双人同屏');

      if (stPick.duo) {
        const ctl2 = _el(doc, card1, 'div', 'at-row');
        _fillSelect(doc, ctl2, D.CHARS, stPick.c2, function (v) { stPick.c2 = v; _applyStageOverrideFromPick(); });
        _fillSelect(doc, ctl2, D.POSES, stPick.p2, function (v) { stPick.p2 = v; _applyStageOverrideFromPick(); });
        _btn(doc, ctl2, '高亮左', function () { stPick.active = 'left'; _applyStageOverrideFromPick(); }, stPick.active === 'left' ? 'on' : '');
        _btn(doc, ctl2, '高亮右', function () { stPick.active = 'right'; _applyStageOverrideFromPick(); }, stPick.active === 'right' ? 'on' : '');
      }
      const stepRow = _el(doc, card1, 'div', 'at-grid');
      _btn(doc, stepRow, '上一角色', function () { _stepPick('char', -1); });
      _btn(doc, stepRow, '下一角色', function () { _stepPick('char', 1); });
      _btn(doc, stepRow, '上一姿态', function () { _stepPick('pose', -1); });
      _btn(doc, stepRow, '下一姿态', function () { _stepPick('pose', 1); });
      _btn(doc, stepRow, '应用覆盖', _applyStageOverrideFromPick, 'on');
      _btn(doc, stepRow, '恢复跟随对话', function () { if (br) br.clearStageOverride(); _toast('已清除立绘覆盖', false); });

      const outfitRow = _el(doc, card1, 'div', 'at-grid');
      [['auto', '妮丝：随景'], ['dress', '妮丝：白裙'], ['winter', '妮丝：冬装']].forEach(function (pair) {
        _btn(doc, outfitRow, pair[1], function () { stPick.niseOutfit = pair[0]; _applyStageOverrideFromPick(); renderBody(); }, stPick.niseOutfit === pair[0] ? 'on' : '');
      });

      const card2 = _el(doc, box, 'div', 'at-card'), curBg = br ? br.getInspectBg() : 'normal';
      _el(doc, card2, 'div', 'at-sec-title', '透明立绘抠图检视底色');
      const bgRow = _el(doc, card2, 'div', 'at-grid');
      (D.INSPECT_BGS || []).forEach(function (bg) {
        _btn(doc, bgRow, bg.name, function () { if (br) br.setInspectBg(bg.key); _toast('检视底色：' + bg.name, false); renderBody(); }, curBg === bg.key ? 'on' : '');
      });

      const card3 = _el(doc, box, 'div', 'at-card'), t3 = _el(doc, card3, 'div', 'at-sec-title');
      _el(doc, t3, 'span', '', '全场景与 21 幅怀表内盖');
      const topBtns = _el(doc, t3, 'div', 'at-grid');
      _btn(doc, topBtns, '打开怀表大盘', function () { if (!br || !br.openPocket()) _toast('怀表句柄尚未就绪', true); });
      _btn(doc, topBtns, '清除景覆盖', function () { if (u && u.setScene) u.setScene(null); _toast('已清除场景覆盖', false); });
      _btn(doc, topBtns, '模拟断图', function () { if (u && u.simulateBrokenImage) u.simulateBrokenImage(stPick.c1); _toast('已触发断图演练: ' + stPick.c1, false); });

      _el(doc, card3, 'p', 'at-note', '北境 5 大舞台场景与 13 幅内盖（i01–i13）：');
      const r1g = _el(doc, card3, 'div', 'at-grid');
      (D.R1_INLAYS || []).forEach(function (it) {
        _btn(doc, r1g, it.name, function () {
          if (isR2) _runRoute({ act: 1, realm: 'r1', phase: '', closing: false, fromRealm: '' }, '切回 r1');
          if (u && u.setScene) u.setScene({ sceneId: it.sceneId, inlay: it.id });
          _toast('已切至 ' + it.name, false);
        });
      });
      _el(doc, card3, 'p', 'at-note', '现代 8 处场景与内盖（s14–s21 / i14–i21，点击自动切 r2）：');
      const r2g = _el(doc, card3, 'div', 'at-grid');
      (D.R2_SCENES || []).forEach(function (it) {
        _btn(doc, r2g, it.name, function () {
          if (!isR2) _runRoute({ act: Math.max(2, (full && full._act) || 1), realm: 'r2', phase: '' }, '切入 r2');
          if (u && u.setScene) u.setScene({ sceneId: it.id, inlay: it.inlay });
          _toast('已切至 ' + it.name, false);
        });
      });
    }

    function _renderVarsTab(box) {
      const sm = _sm(), u = _uiApi(), id = _latestAssistantFloorId(), full = _readCurrentFull();
      const card1 = _el(doc, box, 'div', 'at-card');
      _el(doc, card1, 'div', 'at-sec-title', '数值、怀表与好感测试（作用于 #' + id + ' 楼）');
      const mRow = _el(doc, card1, 'div', 'at-grid');
      _btn(doc, mRow, '银币 -100', function () { const r = sm && sm.applyPatch(id, { silverDelta: -100 }); if (r && r.ok) _afterStateChange('银币 -100'); });
      _btn(doc, mRow, '银币 +100', function () { const r = sm && sm.applyPatch(id, { silverDelta: 100 }); if (r && r.ok) _afterStateChange('银币 +100'); });
      _btn(doc, mRow, '银币重置 1200', function () { const r = sm && sm.applyPatch(id, { silver: 1200 }); if (r && r.ok) _afterStateChange('银币已重置 1200'); });
      _btn(doc, mRow, '妮丝 101 预览', function () { if (u && u.setState) u.setState({ bonds: { c1: 101 } }); _toast('已开启妮丝 101/100 预览', false); }, 'gold');
      _btn(doc, mRow, '清除预览覆盖', function () { if (u && u.setState) u.setState({ bonds: null }); _toast('已清除 UI 好感预览', false); });

      const bRow = _el(doc, card1, 'div', 'at-grid-2');
      (D.CHARS || []).forEach(function (ch) {
        const cur = (full && full.bonds && typeof full.bonds[ch.code] === 'number') ? full.bonds[ch.code] : '-';
        const wrap = _el(doc, bRow, 'div', 'at-row'); _el(doc, wrap, 'span', '', ch.name + ': ' + cur);
        const g = _el(doc, wrap, 'div', 'at-grid');
        [-5, 5].forEach(function (dv) {
          _btn(doc, g, dv > 0 ? '+5' : '-5', function () { const d = {}; d[ch.code] = dv; const r = sm && sm.applyPatch(id, { bondDelta: d }); if (r && r.ok) _afterStateChange(ch.name + (dv > 0 ? ' +5' : ' -5')); });
        });
      });
      const wRow = _el(doc, card1, 'div', 'at-grid');
      (D.WATCH_STATES || []).forEach(function (ws) {
        _btn(doc, wRow, ws, function () { const r = sm && sm.applyPatch(id, { watchState: ws }); if (r && r.ok) _afterStateChange('怀表状态：' + ws); }, (full && full.watchState === ws) ? 'on' : '');
      });

      const card2 = _el(doc, box, 'div', 'at-card');
      _el(doc, card2, 'div', 'at-sec-title', '常用真机试句（仅填入输入框，不自动发送）');
      const sRow = _el(doc, card2, 'div', 'at-grid');
      (D.SAMPLE_INPUTS || []).forEach(function (sp) {
        _btn(doc, sRow, sp.label, function () {
          const ta = doc.getElementById('send_textarea');
          if (!ta) { _toast('未找到输入框 #send_textarea', true); return; }
          ta.value = sp.text; ta.dispatchEvent(new hostWin.Event('input', { bubbles: true })); _toast('已填入：' + sp.label, false);
        });
      });

      const card3 = _el(doc, box, 'div', 'at-card');
      _el(doc, card3, 'div', 'at-sec-title', '对白气泡正则实时测试器');
      const rxInput = _el(doc, card3, 'input'); rxInput.type = 'text'; rxInput.value = regexSample;
      const rxOut = _el(doc, card3, 'pre', 'at-pre', '');
      function evalRx() {
        regexSample = rxInput.value;
        const ch = _currentChar(), list = (ch && ch.data && ch.data.extensions && ch.data.extensions.regex_scripts) || [], hits = [];
        for (let i = 0; i < list.length; i++) {
          const r = list[i], re = (r && r.markdownOnly) ? _parseRegexStr(r.findRegex) : null;
          if (re && re.test(regexSample)) hits.push('✓ ' + r.scriptName);
        }
        rxOut.textContent = hits.length ? hits.join('\n') : '未命中任何前台气泡或隐藏正则（符合三合一防误伤预期）';
      }
      rxInput.addEventListener('input', evalRx); evalRx();

      const card4 = _el(doc, box, 'div', 'at-card');
      const br = _bridge(), raw = br && br.getRawBundle ? br.getRawBundle() : null;
      const r2All = (br && typeof br.getR2Avatars === 'function') ? br.getR2Avatars() : null;
      const r1Map = (raw && raw.avatars && raw.avatars[avaChar]) || {};
      const r2Map = (r2All && r2All[avaChar]) || {};
      const r1Count = Object.keys(r1Map).length, r2Count = Object.keys(r2Map).length;
      const avaMap = avaRealm === 'r2' ? r2Map : r1Map, keys = Object.keys(avaMap);
      const t4 = _el(doc, card4, 'div', 'at-sec-title');
      _el(doc, t4, 'span', '', '内嵌气泡头像图鉴（' + (avaRealm === 'r2' ? '现代 r2' : '西幻 r1') + ' · ' + keys.length + ' 张）');
      _el(doc, t4, 'small', '', 'r1:' + r1Count + ' / r2:' + r2Count);
      const realmBar = _el(doc, card4, 'div', 'at-grid');
      _btn(doc, realmBar, '西幻 r1 头像', function () { avaRealm = 'r1'; renderBody(); }, avaRealm === 'r1' ? 'on' : '');
      _btn(doc, realmBar, '现代 r2 头像', function () { avaRealm = 'r2'; renderBody(); }, avaRealm === 'r2' ? 'on' : '');
      const chBar = _el(doc, card4, 'div', 'at-grid');
      (D.CHARS || []).forEach(function (ch) { _btn(doc, chBar, ch.name, function () { avaChar = ch.code; renderBody(); }, avaChar === ch.code ? 'on' : ''); });
      if (!keys.length) {
        _el(doc, card4, 'p', 'at-note', avaRealm === 'r2' ? '现代气泡头像尚未编入当前密封包（r1 正常可用）。' : '未读取到内嵌头像包。');
      } else {
        const ag = _el(doc, card4, 'div', 'at-ava-grid');
        keys.forEach(function (k) { const cell = _el(doc, ag, 'div', 'at-ava-item'), im = _el(doc, cell, 'img'); im.alt = k; im.src = avaMap[k]; _el(doc, cell, 'span', '', k); });
      }
    }

    function _renderDiagTab(box) {
      const sm = _sm(), u = _uiApi(), c = _ctx(), chatLen = (c && Array.isArray(c.chat)) ? c.chat.length : 0;
      const defId = _latestAssistantFloorId(), picked = (diagFloorId !== '' && /^\d+$/.test(diagFloorId)) ? Number(diagFloorId) : defId;
      const card1 = _el(doc, box, 'div', 'at-card');
      _el(doc, card1, 'div', 'at-sec-title', '宿主便捷控制');
      const g1 = _el(doc, card1, 'div', 'at-grid');
      _btn(doc, g1, '打开 0 楼序幕', function () { if (u && u.openZero) u.openZero('home'); });
      _btn(doc, g1, '打开续玩面板', function () { if (u && u.openResume) u.openResume(); });
      _btn(doc, g1, '进入剧场', function () { if (u && u.enterTheater) u.enterTheater(); });
      _btn(doc, g1, '退出剧场(原版)', function () { if (u && u.exitTheater) u.exitTheater(); });
      _btn(doc, g1, '切换心声开关', function () { if (u && u.getTurnPrefs && u.setWhisperEnabled) { const p = u.getTurnPrefs(); u.setWhisperEnabled(!p.whisperEnabled); _toast('文末心声：' + (!p.whisperEnabled ? '已开启' : '已关闭')); } });
      _btn(doc, g1, '切换灵感开关', function () { if (u && u.getTurnPrefs && u.setSparksEnabled) { const p = u.getTurnPrefs(); u.setSparksEnabled(!p.sparksEnabled); _toast('D93 灵感：' + (!p.sparksEnabled ? '已开启' : '已关闭')); } });
      _btn(doc, g1, '触发回响自检', function () { const r = sm && sm.runWatchStoryCommand ? sm.runWatchStoryCommand('listen_echo', {}) : null; _toast(r ? (r.message || r.status) : '无回响命令'); renderBody(); });
      _btn(doc, g1, '复制完整报告', function () { _copyText(JSON.stringify(_buildDiagReport(), null, 2), '已复制完整真机诊断报告'); });

      const card2 = _el(doc, box, 'div', 'at-card'), head2 = _el(doc, card2, 'div', 'at-row');
      _el(doc, head2, 'span', 'at-sec-title', '双槽快照查看（总 ' + chatLen + ' 楼）');
      const fIn = _el(doc, head2, 'input'); fIn.type = 'number'; fIn.min = '0'; fIn.placeholder = '楼号 #' + defId; fIn.value = diagFloorId; fIn.style.width = '84px';
      fIn.addEventListener('change', function () { diagFloorId = fIn.value.trim(); renderBody(); });
      const pub = (sm && picked >= 0 && sm.getFloorState) ? sm.getFloorState(picked, false) : null;
      const full = (sm && picked >= 0 && sm.getFloorState) ? sm.getFloorState(picked, true) : null;
      _el(doc, card2, 'p', 'at-note', '公开槽 stat_data（#' + picked + ' 楼）：');
      _el(doc, card2, 'pre', 'at-pre', pub ? JSON.stringify(pub, null, 2) : '(该楼无公开快照)');
      _el(doc, card2, 'p', 'at-note', '完整双槽含 _okh_meta：');
      _el(doc, card2, 'pre', 'at-pre', full ? JSON.stringify(full, null, 2) : '(该楼无完整快照)');

      const card3 = _el(doc, box, 'div', 'at-card');
      _el(doc, card3, 'div', 'at-sec-title', '状态机诊断日志 (getDiagnostics)');
      const diags = (sm && typeof sm.getDiagnostics === 'function') ? sm.getDiagnostics() : [];
      _el(doc, card3, 'pre', 'at-pre', diags.length ? JSON.stringify(diags.slice(-12).reverse(), null, 2) : '暂无警告或拦截记录。');
    }

    function renderBody() {
      if (!ui.body || !drawerOpen) return;
      _refreshBadge(); ui.body.replaceChildren();
      Object.keys(ui.tabBtns).forEach(function (k) { ui.tabBtns[k].classList.toggle('on', k === activeTab); });
      if (activeTab === 'audit') _renderAuditTab(ui.body);
      else if (activeTab === 'story') _renderStoryTab(ui.body);
      else if (activeTab === 'stage') _renderStageTab(ui.body);
      else if (activeTab === 'vars') _renderVarsTab(ui.body);
      else _renderDiagTab(ui.body);
    }

    function _mountDom() {
      if (mounted) return;
      mounted = true;
      if (doc.head && !doc.getElementById('okh-author-panel-style')) {
        const st = doc.createElement('style'); st.id = 'okh-author-panel-style'; st.textContent = D.CSS || ''; doc.head.appendChild(st);
      }
      const fab = _el(doc, doc.body, 'button'); fab.id = 'okh-author-fab'; fab.type = 'button';
      _el(doc, fab, 'span', 'okh-at-dot'); _el(doc, fab, 'span', '', '作者测试');
      fab.addEventListener('click', function () { drawerOpen = !drawerOpen; if (ui.drawer) ui.drawer.hidden = !drawerOpen; if (drawerOpen) renderBody(); });
      const drawer = _el(doc, doc.body, 'section'); drawer.id = 'okh-author-drawer'; drawer.hidden = true;
      const head = _el(doc, drawer, 'div', 'at-head'), title = _el(doc, head, 'div', 'at-title', '实机测试控制台');
      const badge = _el(doc, title, 'span', 'at-badge', 'Act 1 · r1');
      _btn(doc, head, '收起', function () { drawerOpen = false; drawer.hidden = true; });
      const tabs = _el(doc, drawer, 'div', 'at-tabs'), tabBtns = {};
      [['audit', '实况审计'], ['story', '六幕双界'], ['stage', '舞台21景'], ['vars', '数值气泡'], ['diag', '存档诊断']].forEach(function (pair) {
        const tb = _el(doc, tabs, 'button', 'at-tab', pair[1]); tb.type = 'button';
        tb.addEventListener('click', function () { activeTab = pair[0]; renderBody(); }); tabBtns[pair[0]] = tb;
      });
      ui = { fab: fab, drawer: drawer, body: _el(doc, drawer, 'div', 'at-body'), toast: _el(doc, drawer, 'div', 'at-toast', '就绪：不手动跳幕/开探针时与正式版请求一致'), badge: badge, tabBtns: tabBtns };
      _refreshBadge();
    }

    function _unmountDom() {
      const br = _bridge(); if (br && br.cleanup) br.cleanup();
      if (ui.fab && ui.fab.remove) ui.fab.remove();
      if (ui.drawer && ui.drawer.remove) ui.drawer.remove();
      const st = doc.getElementById('okh-author-panel-style'); if (st && st.remove) st.remove();
      ui = { fab: null, drawer: null, body: null, toast: null, badge: null, tabBtns: {} };
      mounted = false; drawerOpen = false;
    }

    function _evaluate() {
      if (stopped) return;
      if (_isAuthorCard()) { _mountDom(); _refreshBadge(); if (drawerOpen) renderBody(); }
      else if (mounted) _unmountDom();
    }

    function _bindEvents() {
      const c = _ctx(), src = c && c.eventSource, types = c && (c.eventTypes || c.event_types), chatEvt = types && types.CHAT_CHANGED;
      if (src && chatEvt && typeof src.on === 'function') {
        const fn = function () { timers.push(hostWin.setTimeout(_evaluate, 60)); };
        src.on(chatEvt, fn);
        offs.push(function () { try { const offFn = src.removeListener || src.off; if (offFn) offFn.call(src, chatEvt, fn); } catch (e) { /* ignore */ } });
      }
      const onUpd = function () { _refreshBadge(); if (drawerOpen && activeTab !== 'vars') renderBody(); };
      hostWin.addEventListener('okh:state-updated', onUpd);
      offs.push(function () { hostWin.removeEventListener('okh:state-updated', onUpd); });
      hostWin.addEventListener('pagehide', stop, { once: true });
      offs.push(function () { hostWin.removeEventListener('pagehide', stop); });
    }

    function stop() {
      if (stopped) return; stopped = true;
      while (timers.length) hostWin.clearTimeout(timers.pop());
      while (offs.length) { const fn = offs.pop(); if (typeof fn === 'function') fn(); }
      _unmountDom(); if (hostWin.__OKH_AUTHOR__ === api) hostWin.__OKH_AUTHOR__ = null;
    }

    const api = {
      stop: stop, refresh: _evaluate, close: function () { drawerOpen = false; if (ui.drawer) ui.drawer.hidden = true; },
      open: function (tab) { if (tab) activeTab = tab; _evaluate(); if (mounted && ui.drawer) { drawerOpen = true; ui.drawer.hidden = false; renderBody(); } },
      isMounted: function () { return mounted; }
    };
    hostWin.__OKH_AUTHOR__ = api;
    _bindEvents(); _evaluate();
    [120, 420, 1000].forEach(function (ms) { timers.push(hostWin.setTimeout(function () { if (!stopped && !mounted) _evaluate(); }, ms)); });
    return api;
  }

  NS.mount = mount;
})();
