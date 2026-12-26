/**
 * @module      okh_ui_mount
 * @updated     2026-12-26 15:28
 * @status      active
 * @reason      1.1.0 R28.2：零楼封面、#0 顶部栏、怀表图包与跨聊续玩 .json 统一接入 host.pickLocalFile（兼容 TT 酒馆 Tauri 2 原生文件框）
 * @deps        OKH.host, OKH.assets, OKH.scene, OKH.parse, OKH.diaryRunner, OKH.extras, OKH.shot, OKH.stage, OKH.watch, OKH.zero
 * @provides    { mount }
 */
OKH.mount = function mount() {
  'use strict';

  const host = OKH.host.createHost();
  const hostWin = host.hostWin;
  const hostDoc = host.hostDoc;
  if (!hostDoc || !hostDoc.body) return;

  // 热插拔防线（规范01 §2.6）：先卸载旧实例再挂新闭包，严禁设顶层 return 死锁
  try {
    if (hostWin.__OKH_UI__ && typeof hostWin.__OKH_UI__.stop === 'function') {
      hostWin.__OKH_UI__.stop();
    }
  } catch (err) {
    // 旧 iframe 销毁时忽略异常
  }

  const PREF_KEY = 'okh_ui_prefs_v2';
  const MARK_PREFIX = 'okh_ui_marks_v1::';
  const MOBILE_MQ = hostWin.matchMedia('(max-width: 1000px)');
  const BODY_CLASSES = [
    'okh-on', 'okh-day', 'okh-dock-open', 'okh-stage-folded',
    'okh-typing', 'okh-off-layout', 'okh-font-lg', 'okh-zero-open'
  ];
  const prefs = _loadPrefs();

  let active = false;
  let activating = false;
  let stopped = false;
  let generation = 0;
  let assets = null;
  let view = null;
  let chatEl = null;
  let observer = null;
  let frameId = 0;
  let held = null;
  let pinnedWho = '';
  let readingEl = null;
  let previewLooks = Object.create(null);
  let previewScope = '';
  let peopleSig = '';
  let statusSig = '';
  let appliedSceneKey = '';
  let appliedClock = '';
  let appliedEnvSig = '';
  let appliedStyleSig = '';
  let activeRealm = 'r1';
  let lastRevealedChars = ['c1'];
  let diaryRunner = null;
  let manualSceneId = '';
  let stateScene = null;
  let stateStatus = null;
  let maxRevealedNumericId = 0;
  let currentActiveMesId = '0';
  let currentActivePlace = '霜叶谷';
  let currentActiveSnippet = '';
  let currentActiveStamp = '';
  let state = { lines: [], idx: -1 };
  let timelineCache = { sig: '', data: null };
  let historyCache = { sig: '', data: null };
  let zeroState = { begun: false, name: '', about: '', earlyNotes: false };
  const whisperOpenMap = new Map();
  const bootTimers = [];
  const globalOffs = [];
  const localOffs = [];

  function _loadPrefs() {
    const defaults = {
      dockOpen: true,
      stageFolded: false,
      layoutOff: false,
      talkStyle: 'mini',
      largeFont: false,
      whisperEnabled: true,
      whisperVisible: false,
      sparksEnabled: true,
      coverMode: '',
      enterPos: null
    };
    try {
      const saved = JSON.parse(hostWin.localStorage.getItem(PREF_KEY) || '{}');
      const merged = Object.assign(defaults, saved);
      // 导入角色卡或首次打开对话时始终默认进入剧场，禁止跨卡沿用旧的退出状态；心声前台显隐默认关闭遵循 Show Don't Tell
      merged.layoutOff = false;
      merged.whisperVisible = Boolean(saved && saved.whisperVisible === true);
      return merged;
    } catch (err) {
      return defaults;
    }
  }

  function _savePrefs() {
    try {
      const toStore = {
        dockOpen: prefs.dockOpen,
        stageFolded: prefs.stageFolded,
        talkStyle: prefs.talkStyle,
        largeFont: prefs.largeFont,
        whisperEnabled: prefs.whisperEnabled !== false,
        whisperVisible: Boolean(prefs.whisperVisible === true),
        sparksEnabled: prefs.sparksEnabled !== false,
        coverMode: prefs.coverMode,
        enterPos: prefs.enterPos
      };
      hostWin.localStorage.setItem(PREF_KEY, JSON.stringify(toStore));
    } catch (err) {
      // 存储受限时忽略
    }
  }

  function _loadLocalBookmarks() {
    try {
      const raw = hostWin.localStorage.getItem(MARK_PREFIX + host.chatKey());
      const arr = JSON.parse(raw || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (err) {
      return [];
    }
  }

  function _saveLocalBookmarks(list) {
    try {
      hostWin.localStorage.setItem(MARK_PREFIX + host.chatKey(), JSON.stringify(list));
    } catch (err) {
      // 存储受限时忽略
    }
  }

  let legacyMarksMigratedScope = '';
  function _loadBookmarks() {
    const localArr = _loadLocalBookmarks();
    const smArr = host.getStateBookmarks();
    if (!Array.isArray(smArr)) return localArr;
    const curScope = host.scopeKey();
    if (smArr.length === 0 && localArr.length > 0 && legacyMarksMigratedScope !== curScope) {
      legacyMarksMigratedScope = curScope;
      for (let i = 0; i < localArr.length; i++) {
        const old = localArr[i] || {};
        const mid = Number.isInteger(Number(old.mesId)) ? Number(old.mesId) : 0;
        host.saveStateBookmark({
          id: old.id || ('bm_floor_' + String(old.mesId || mid)),
          messageId: mid,
          title: old.title || old.place || '旅途片段',
          summary: [old.stamp, old.snippet].filter(Boolean).join(' ｜ ')
        });
      }
      return _mapStateBookmarks(host.getStateBookmarks() || [], localArr);
    }
    return _mapStateBookmarks(smArr, localArr);
  }

  function _mapStateBookmarks(smArr, localArr) {
    const localById = Object.create(null);
    for (let i = 0; i < localArr.length; i++) {
      const item = localArr[i];
      if (item && item.id) localById[item.id] = item;
      else if (item && item.mesId !== undefined) localById['bm_floor_' + String(item.mesId)] = item;
    }
    return smArr.map(function (b) {
      const mesId = (b.origin && Number.isInteger(b.origin.messageId)) ? String(b.origin.messageId) : '0';
      const locMeta = localById[b.id] || localById['bm_floor_' + mesId] || {};
      let stamp = locMeta.stamp || '';
      let snippet = b.summary || locMeta.snippet || '';
      if (!stamp && snippet.indexOf(' ｜ ') >= 0) {
        const sp = snippet.split(' ｜ ');
        stamp = sp[0];
        snippet = sp.slice(1).join(' ｜ ');
      }
      return {
        id: b.id,
        mesId: mesId,
        imageId: b.imageId || locMeta.imageId || '',
        place: b.title || locMeta.place || '旅途片段',
        stamp: stamp,
        snippet: snippet,
        people: Array.isArray(b.people) ? b.people : [],
        detached: Boolean(b.detached)
      };
    });
  }

  function _listen(target, type, handler, opt) {
    if (!target) return;
    target.addEventListener(type, handler, opt);
    localOffs.push(function () { target.removeEventListener(type, handler, opt); });
  }

  /* ───────── 布局与偏好控制 ───────── */
  function _dockOpenNow() {
    return MOBILE_MQ.matches ? Boolean(view && view.mobileDockOpen) : Boolean(prefs.dockOpen);
  }

  function _applyClasses() {
    const cl = hostDoc.body.classList;
    const dockOpen = active && !prefs.layoutOff && _dockOpenNow();
    cl.toggle('okh-on', active && !prefs.layoutOff);
    cl.toggle('okh-off-layout', active && Boolean(prefs.layoutOff));
    cl.toggle('okh-dock-open', dockOpen);
    cl.toggle('okh-stage-folded', active && Boolean(prefs.stageFolded));
    cl.toggle('okh-font-lg', active && Boolean(prefs.largeFont));
    if (active) {
      hostDoc.body.setAttribute('data-okh-talk', prefs.talkStyle || 'mini');
    } else {
      hostDoc.body.removeAttribute('data-okh-talk');
    }

    if (!view) return;
    view.watch.shade.hidden = !(MOBILE_MQ.matches && dockOpen);
    view.watch.syncPrefs(prefs);
    const fab = view.fab;
    fab.stage.classList.toggle('show', !prefs.layoutOff && Boolean(prefs.stageFolded));
    fab.watch.classList.toggle('show', !prefs.layoutOff && !dockOpen && (!MOBILE_MQ.matches || Boolean(prefs.stageFolded)));
    fab.exit.classList.toggle('show', !prefs.layoutOff && !dockOpen && (!MOBILE_MQ.matches || Boolean(prefs.stageFolded)));
    if (view.zero) view.zero.syncEnterBadge(Boolean(prefs.layoutOff));
  }

  function _setDock(open, targetTab) {
    if (view && typeof targetTab === 'number') view.watch.switchTab(targetTab);
    if (MOBILE_MQ.matches) {
      if (view) view.mobileDockOpen = open;
    } else {
      prefs.dockOpen = open;
      _savePrefs();
    }
    _applyClasses();
    host.notifyLayoutChanged();
    _schedule();
  }

  function _setStageFolded(folded) {
    prefs.stageFolded = folded;
    _savePrefs();
    _applyClasses();
    host.notifyLayoutChanged();
    _schedule();
  }

  function _setLayoutOff(off) {
    prefs.layoutOff = Boolean(off);
    if (view) view.mobileDockOpen = false;
    _applyClasses();
    host.notifyLayoutChanged();
    statusSig = '';
    _schedule();
  }

  function _chatProgressFlags() {
    const raw = host.chatList();
    const msgs = _collectMessages();
    const rawHasProgress = Array.isArray(raw) && (raw.length > 1 || (raw.length === 1 && Boolean(raw[0] && raw[0].is_user)));
    const domHasProgress = msgs.length > 1 || (msgs.length === 1 && msgs[0].getAttribute('is_user') === 'true');
    const hasOpening = (Array.isArray(raw) && raw.length >= 1) || msgs.length >= 1;
    return {
      hasProgress: Boolean(rawHasProgress || domHasProgress),
      hasOpening: Boolean(hasOpening)
    };
  }

  function _packMeta() {
    const st = (assets && typeof assets.packStatus === 'function') ? assets.packStatus() : null;
    return {
      packMode: (st && st.mode) || 'full',
      packLoaded: Boolean(st ? st.loaded : true),
      packId: (st && st.packId) || ''
    };
  }

  function _openZeroManual(initialPage) {
    if (!view || !view.zero) return;
    zeroState = host.readZeroState();
    const flags = _chatProgressFlags();
    const alreadyBegun = Boolean(zeroState.begun || flags.hasProgress);
    const pk = _packMeta();
    view.zero.open(initialPage || 'home', {
      name: zeroState.name,
      about: zeroState.about,
      earlyNotes: zeroState.earlyNotes,
      hostUserName: host.userName(),
      alreadyBegun: alreadyBegun,
      packMode: pk.packMode,
      packLoaded: pk.packLoaded,
      packId: pk.packId
    });
  }

  function _syncZeroForCurrentChat(autoOpenIfFresh) {
    zeroState = host.readZeroState();
    const flags = _chatProgressFlags();
    const context = host.ctx();
    const meta = context && (context.chatMetadata || context.chat_metadata);
    const needBackfillMeta = Boolean(meta && !meta.okh_zero && (zeroState.begun || zeroState.name || zeroState.about || zeroState.earlyNotes));
    if ((flags.hasProgress && !zeroState.begun) || needBackfillMeta) {
      // 已有推进楼层的历史存档自动记为已启程，并将本地备份同步回写 chatMetadata 以便随存档文件导出
      zeroState = host.writeZeroState(flags.hasProgress ? { begun: true } : {});
    }
    host.syncProfilePrompt(zeroState);
    if (autoOpenIfFresh && flags.hasOpening && !flags.hasProgress && !zeroState.begun && view && view.zero) {
      const pk = _packMeta();
      view.zero.open('home', {
        name: zeroState.name,
        about: zeroState.about,
        earlyNotes: zeroState.earlyNotes,
        hostUserName: host.userName(),
        alreadyBegun: false,
        packMode: pk.packMode,
        packLoaded: pk.packLoaded,
        packId: pk.packId
      });
    }
  }

  function _setTalkStyle(mode) {
    if (['mini', 'bubble', 'name'].indexOf(mode) < 0) return;
    prefs.talkStyle = mode;
    _savePrefs();
    _applyClasses();
    host.notifyLayoutChanged();
  }

  function _setFontSize(large) {
    prefs.largeFont = Boolean(large);
    _savePrefs();
    _applyClasses();
    host.notifyLayoutChanged();
    _schedule();
  }

  function _setWhisperEnabled(flag) {
    prefs.whisperEnabled = Boolean(flag);
    _savePrefs();
    if (host.syncTurnPrefs) host.syncTurnPrefs(prefs);
    _applyClasses();
    statusSig = '';
    _schedule();
  }

  function _setWhisperVisible(flag) {
    prefs.whisperVisible = Boolean(flag);
    _savePrefs();
    _applyClasses();
    statusSig = '';
    _schedule();
  }

  function _setSparksEnabled(flag) {
    prefs.sparksEnabled = Boolean(flag);
    _savePrefs();
    if (host.syncTurnPrefs) host.syncTurnPrefs(prefs);
    _applyClasses();
    statusSig = '';
    _schedule();
  }

  function _clipScenery(sceneObj) {
    if (!sceneObj || !sceneObj.id) return;
    const bmId = 'bm_scene_' + String(sceneObj.id);
    const localList = _loadLocalBookmarks();
    const smList = host.getStateBookmarks();
    const existingSm = Array.isArray(smList) ? smList.find(function (b) { return b.id === bmId || b.imageId === sceneObj.id; }) : null;
    const pos = localList.findIndex(function (it) { return it && (it.id === bmId || it.imageId === sceneObj.id); });
    if (existingSm || pos >= 0) {
      if (existingSm) host.removeStateBookmark(existingSm.id);
      if (pos >= 0) { localList.splice(pos, 1); _saveLocalBookmarks(localList); }
    } else {
      const midNum = /^\d+$/.test(String(currentActiveMesId)) ? Number(currentActiveMesId) : 0;
      const summary = [sceneObj.period || sceneObj.label || '', sceneObj.activity || sceneObj.place].filter(Boolean).join(' ｜ ');
      host.saveStateBookmark({
        id: bmId,
        messageId: midNum,
        imageId: sceneObj.id,
        title: sceneObj.place || '沿途风景',
        summary: summary || sceneObj.place
      });
      localList.push({
        id: bmId,
        mesId: String(midNum),
        imageId: sceneObj.id,
        place: sceneObj.place || '沿途风景',
        stamp: sceneObj.label || '',
        snippet: sceneObj.activity || sceneObj.place || ''
      });
      _saveLocalBookmarks(localList);
    }
    statusSig = '';
    _schedule();
  }

  function _selectManualScene(sceneId) {
    manualSceneId = sceneId || '';
    appliedSceneKey = '';
    _schedule();
  }

  function _selectCoverMode(mode) {
    prefs.coverMode = mode || '';
    _savePrefs();
    statusSig = '';
    _schedule();
  }

  function _isSceneryBookmark(b) {
    return Boolean(b && (b.imageId || String(b.id || '').indexOf('bm_scene_') === 0));
  }

  function _toggleCurrentBookmark() {
    const curId = 'bm_floor_' + String(currentActiveMesId);
    const localList = _loadLocalBookmarks();
    const smList = host.getStateBookmarks();
    const existingSm = Array.isArray(smList)
      ? smList.find(function (b) {
        if (_isSceneryBookmark(b)) return false;
        return b.id === curId || (!b.detached && b.origin && String(b.origin.messageId) === String(currentActiveMesId));
      })
      : null;
    const pos = localList.findIndex(function (item) {
      if (_isSceneryBookmark(item)) return false;
      return item.id === curId || String(item.mesId) === String(currentActiveMesId);
    });

    if (existingSm || pos >= 0) {
      if (existingSm) host.removeStateBookmark(existingSm.id);
      if (pos >= 0) {
        localList.splice(pos, 1);
        _saveLocalBookmarks(localList);
      }
    } else {
      const midNum = /^\d+$/.test(String(currentActiveMesId)) ? Number(currentActiveMesId) : 0;
      const summaryJoined = [currentActiveStamp, currentActiveSnippet].filter(Boolean).join(' ｜ ');
      host.saveStateBookmark({
        id: curId,
        messageId: midNum,
        title: currentActivePlace || '旅途片段',
        summary: summaryJoined || currentActivePlace || '旅途记录'
      });
      localList.push({
        id: curId,
        mesId: String(currentActiveMesId),
        place: currentActivePlace,
        stamp: currentActiveStamp,
        snippet: currentActiveSnippet
      });
      _saveLocalBookmarks(localList);
    }
    statusSig = '';
    _schedule();
  }

  function _editBookmark(spec) {
    if (!spec || typeof spec !== 'object') return;
    const targetKey = String(spec.id || spec.mesId || '');
    if (!targetKey) return;
    const nextTitle = typeof spec.title === 'string' ? spec.title.trim().slice(0, 32) : '';
    const nextSnippet = typeof spec.snippet === 'string' ? spec.snippet.trim().slice(0, 160) : '';
    const localList = _loadLocalBookmarks();
    let stampKeep = typeof spec.stamp === 'string' ? spec.stamp : '';
    for (let i = 0; i < localList.length; i++) {
      const it = localList[i];
      if (it && (it.id === targetKey || String(it.mesId) === targetKey)) {
        if (!stampKeep) stampKeep = it.stamp || '';
        if (nextTitle) it.place = nextTitle;
        it.snippet = nextSnippet;
      }
    }
    _saveLocalBookmarks(localList);

    const smList = host.getStateBookmarks();
    if (Array.isArray(smList)) {
      const found = smList.find(function (b) {
        return b.id === targetKey || (b.origin && String(b.origin.messageId) === targetKey);
      });
      if (found) {
        host.saveStateBookmark({
          id: found.id,
          origin: found.origin,
          people: found.people,
          imageId: found.imageId,
          title: nextTitle || found.title,
          summary: [stampKeep, nextSnippet].filter(Boolean).join(' ｜ ')
        });
      }
    }
    statusSig = '';
    _schedule();
  }

  function _removeBookmark(idOrMesId) {
    const key = String(idOrMesId || '');
    const smList = host.getStateBookmarks();
    if (Array.isArray(smList)) {
      for (let i = 0; i < smList.length; i++) {
        const b = smList[i];
        if (b.id === key || (b.origin && String(b.origin.messageId) === key)) {
          host.removeStateBookmark(b.id);
        }
      }
    }
    const list = _loadLocalBookmarks().filter(function (item) {
      return item.id !== key && String(item.mesId) !== key;
    });
    _saveLocalBookmarks(list);
    statusSig = '';
    _schedule();
  }

  function _jumpToBookmark(mesId) {
    if (!chatEl) return;
    const safeId = String(mesId || '').replace(/[^0-9a-zA-Z_-]/g, '');
    if (!safeId) return;
    const targetMes = chatEl.querySelector('.mes[mesid="' + safeId + '"]');
    if (!targetMes) return;
    if (targetMes.offsetParent === null) {
      // 兼容「自动隐藏楼层」插件将旧楼层 display:none 折叠的情形：仅在前端视图层临时展开供重读，不改动 is_system 以免增加对外上下文消耗
      targetMes.style.setProperty('display', 'block', 'important');
    }
    const sc = _resolveScrollBox(chatEl) || chatEl;
    const rect = sc.getBoundingClientRect();
    const maxScroll = Math.max(0, (sc.scrollHeight || 0) - (sc.clientHeight || rect.height || 0));
    const delta = targetMes.getBoundingClientRect().top - (rect.top + 18);
    sc.scrollTop = Math.max(0, Math.min(maxScroll, (sc.scrollTop || 0) + delta));
    held = null;
    pinnedWho = '';
    if (MOBILE_MQ.matches) _setDock(false);
    _schedule();
  }

  function _insertWaitDraft(text) {
    const textarea = hostDoc.getElementById('send_textarea');
    if (!textarea) return;
    const existing = textarea.value || '';
    textarea.value = existing ? (existing.replace(/\s+$/, '') + '\n' + text) : text;
    textarea.dispatchEvent(new hostWin.Event('input', { bubbles: true }));
    if (MOBILE_MQ.matches) _setDock(false);
    textarea.focus({ preventScroll: true });
  }

  function _downloadResumeJson(bundle) {
    try {
      const jsonStr = JSON.stringify(bundle, null, 2);
      const blob = new hostWin.Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = hostWin.URL.createObjectURL(blob);
      const a = hostDoc.createElement('a');
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      a.href = url;
      a.download = '霜叶谷旅途续玩_' + stamp + '.json';
      hostDoc.body.appendChild(a);
      a.click();
      a.remove();
      hostWin.setTimeout(function () { hostWin.URL.revokeObjectURL(url); }, 1200);
    } catch (err) { /* 受限沙盒无法下载时保留本机槽位 */ }
  }

  function _stageResumeExport(alsoDownload) {
    const res = host.exportResume({
      zeroProfile: zeroState,
      saveLocal: true
    });
    if (res && res.ok && alsoDownload && res.bundle) {
      _downloadResumeJson(res.bundle);
    }
    return res;
  }

  function _syncDomZeroFloorFallback(tailSceneText) {
    if (!chatEl || !tailSceneText) return;
    const mes0 = chatEl.querySelector('.mes[mesid="0"] .mes_text');
    if (!mes0) return;
    if (mes0.textContent && mes0.textContent.indexOf(tailSceneText.slice(-18)) >= 0) return;
    // 当宿主未通过 setChatMessages 自动刷新首楼 DOM 时，使用纯 textContent 构建可见段落与气泡行，零 HTML 注入风险
    mes0.replaceChildren();
    const lines = String(tailSceneText).split(/\r?\n/);
    const speakerFn = assets && typeof assets.speakerCodeOf === 'function' ? assets.speakerCodeOf : null;
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i].trim();
      if (!ln) continue;
      const m = /^\*{0,2}([^：:*\r\n]{1,18})\*{0,2}[ \t]*[：:][ \t]*(?:\[([^\]\r\n]{1,20})\][ \t]*)?([（(“"「『＂«][\s\S]*)$/.exec(ln);
      const code = (m && speakerFn) ? speakerFn(m[1]) : '';
      const p = hostDoc.createElement('p');
      if (code && m) {
        const span = hostDoc.createElement('span');
        span.className = 'okh-line custom-okh-line';
        span.setAttribute('data-okh-dlg', '1');
        span.setAttribute('data-who', code);
        span.setAttribute('data-emo', m[2] || '');
        const ava = hostDoc.createElement('span');
        ava.className = 'okh-ava custom-okh-ava';
        const nm = hostDoc.createElement('b');
        nm.className = 'okh-name custom-okh-name';
        nm.textContent = m[1];
        const say = hostDoc.createElement('span');
        say.className = 'okh-say custom-okh-say';
        say.textContent = m[3];
        span.append(ava, nm, say);
        p.appendChild(span);
      } else {
        p.textContent = ln;
      }
      mes0.appendChild(p);
    }
  }

  function _finalizeImportedResume(res) {
    zeroState = host.readZeroState();
    _syncDomZeroFloorFallback(res.tailSceneText);
    if (res.pendingUserDraft) {
      const textarea = hostDoc.getElementById('send_textarea');
      if (textarea && !textarea.value) {
        textarea.value = res.pendingUserDraft;
        textarea.dispatchEvent(new hostWin.Event('input', { bubbles: true }));
      }
    }
    if (view && view.zero) view.zero.close(false);
    prefs.layoutOff = false;
    timelineCache = { sig: '', data: null };
    historyCache = { sig: '', data: null };
    maxRevealedNumericId = 0;
    appliedSceneKey = '';
    appliedClock = '';
    appliedEnvSig = '';
    peopleSig = '';
    statusSig = '';
    _applyClasses();
    host.notifyLayoutChanged();
    _schedule();
  }

  function _createResumeModal() {
    const mask = hostDoc.createElement('div');
    mask.id = 'okh-resume-modal';
    mask.hidden = true;
    mask.setAttribute('role', 'dialog');
    mask.setAttribute('aria-modal', 'true');
    mask.setAttribute('aria-label', '继续上次或导入续玩进度');

    const panel = hostDoc.createElement('div');
    panel.className = 'okh-resume-dialog';
    mask.appendChild(panel);

    const head = hostDoc.createElement('div');
    head.className = 'okh-resume-head';
    const title = hostDoc.createElement('h3');
    title.textContent = '继续旅程 · 跨聊天续玩';
    const closeBtn = hostDoc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'okh-round';
    closeBtn.setAttribute('aria-label', '关闭续玩面板');
    closeBtn.innerHTML = OKH.stage.ICONS.close;
    head.append(title, closeBtn);
    panel.appendChild(head);

    const warnEl = hostDoc.createElement('p');
    warnEl.className = 'okh-resume-warn';
    warnEl.hidden = true;
    panel.appendChild(warnEl);

    const slotCard = hostDoc.createElement('div');
    slotCard.className = 'okh-resume-slot';
    panel.appendChild(slotCard);

    const msgEl = hostDoc.createElement('p');
    msgEl.className = 'okh-mem-feedback';
    msgEl.hidden = true;
    panel.appendChild(msgEl);

    const fileInput = hostDoc.createElement('input');
    fileInput.type = 'file';
    fileInput.name = 'okh_resume_file';
    fileInput.accept = '.json,application/json';
    fileInput.hidden = true;
    panel.appendChild(fileInput);

    const actions = hostDoc.createElement('div');
    actions.className = 'okh-resume-actions';
    const importFileBtn = hostDoc.createElement('button');
    importFileBtn.type = 'button';
    importFileBtn.className = 'okh-action-btn';
    importFileBtn.textContent = '导入续玩进度文件 (.json)';
    const historyBtn = hostDoc.createElement('button');
    historyBtn.type = 'button';
    historyBtn.className = 'okh-action-btn';
    historyBtn.textContent = '打开酒馆原聊天记录列表';
    const backBtn = hostDoc.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'okh-action-btn';
    backBtn.textContent = '返回当前画面';
    actions.append(importFileBtn, historyBtn, backBtn);
    panel.appendChild(actions);

    function close() { mask.hidden = true; }
    function showMsg(txt) { msgEl.textContent = txt || ''; msgEl.hidden = !txt; }

    function tryApplyBundle(rawBundle) {
      const flags = _chatProgressFlags();
      if (flags.hasProgress) {
        showMsg('当前聊天已有对话推进，为保护既有记录不会自动覆盖；请先在酒馆新建本角色的空白聊天再导入。');
        return;
      }
      const res = host.importResume(rawBundle, { allowReplaceZeroOnly: true });
      if (!res || !res.ok) {
        showMsg((res && res.reason) || '未能导入该续玩进度，原空白开场已完好保留。');
        return;
      }
      close();
      _finalizeImportedResume(res);
    }

    function open() {
      showMsg('');
      const flags = _chatProgressFlags();
      warnEl.hidden = !flags.hasProgress;
      if (flags.hasProgress) {
        warnEl.textContent = '提示：当前聊天已有后续对话。跨聊天续玩仅在新建空白聊天（仅含首楼）时导入，不会覆盖已在游玩的聊天。';
      }
      slotCard.replaceChildren();
      const slot = host.readLocalResumeSlot();
      if (slot && slot.ok && slot.bundle && slot.bundle.preview) {
        const pv = slot.bundle.preview;
        const badge = hostDoc.createElement('small');
        badge.className = 'okh-resume-k';
        badge.textContent = '本机最近暂存的续玩节点';
        const loc = hostDoc.createElement('strong');
        loc.textContent = [pv.locationText, pv.dateText, pv.clockText].filter(Boolean).join(' · ') || '旅途现场';
        const quote = hostDoc.createElement('p');
        quote.textContent = pv.lastLine ? ('末句：' + pv.lastLine) : '已记录当前有效状态与约定';
        slotCard.append(badge, loc, quote);
        if (pv.hasPendingDraft) {
          const draftNote = hostDoc.createElement('small');
          draftNote.textContent = '含一条尚未获回复的输入框草稿（恢复后将填回底部输入框，不会自动发送）。';
          slotCard.appendChild(draftNote);
        }
        const goBtn = hostDoc.createElement('button');
        goBtn.type = 'button';
        goBtn.className = 'okh-action-btn okh-gold-btn';
        goBtn.disabled = flags.hasProgress;
        goBtn.textContent = flags.hasProgress ? '请先新建空白聊天再继续' : '在此空白聊天继续上次旅程';
        goBtn.onclick = function () { tryApplyBundle(slot.bundle); };
        slotCard.appendChild(goBtn);
      } else {
        const emptyP = hostDoc.createElement('p');
        emptyP.textContent = '本机暂无已暂存的续玩节点。你可在旧聊天的右侧怀表「时间 → 跨聊天续玩」中点「准备续玩」，或直接将 .json 续玩文件拖入此弹窗松手导入（网页酒馆亦可点下方按钮选择）。';
        slotCard.appendChild(emptyP);
      }
      importFileBtn.disabled = flags.hasProgress;
      mask.hidden = false;
    }

    function _readDropText(f) {
      if (f && typeof f.text === 'function') return f.text();
      return new Promise(function (resolve, reject) {
        const reader = new hostWin.FileReader();
        reader.onload = function () { resolve(String(reader.result || '')); };
        reader.onerror = function () { reject(new Error('read_failed')); };
        reader.readAsText(f, 'utf-8');
      });
    }
    mask.addEventListener('dragover', function (ev) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      panel.classList.add('is-dragover');
    });
    mask.addEventListener('dragleave', function (ev) {
      if (!ev || ev.target === mask) panel.classList.remove('is-dragover');
    });
    mask.addEventListener('drop', function (ev) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      panel.classList.remove('is-dragover');
      const f = ev && ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
      if (!f) return;
      if (_chatProgressFlags().hasProgress) {
        showMsg('当前聊天已有对话推进，为保护既有记录不会自动覆盖；请先在酒馆新建本角色的空白聊天再导入。');
        return;
      }
      Promise.resolve(_readDropText(f)).then(function (txt) {
        tryApplyBundle(String(txt || ''));
      }).catch(function () {
        showMsg('读取续玩文件失败，请重试。');
      });
    });

    importFileBtn.onclick = function () {
      if (_chatProgressFlags().hasProgress) return;
      if (typeof host.pickLocalFile === 'function') {
        host.pickLocalFile({
          title: '选择续玩进度文件 (.json)',
          extensions: ['json'],
          accept: '.json,application/json',
          asText: true
        }).then(function (picked) {
          if (!picked || picked.cancelled) return;
          if (!picked.ok || typeof picked.text !== 'string') {
            showMsg((picked && picked.reason) || '读取续玩文件失败，请重试。');
            return;
          }
          tryApplyBundle(picked.text);
        }).catch(function () {
          showMsg('读取续玩文件失败，请重试。');
        });
        return;
      }
      fileInput.value = '';
      fileInput.click();
    };
    fileInput.onchange = function () {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      const reader = new hostWin.FileReader();
      reader.onload = function () { tryApplyBundle(String(reader.result || '')); };
      reader.onerror = function () { showMsg('读取续玩文件失败，请重试。'); };
      reader.readAsText(f, 'utf-8');
    };
    historyBtn.onclick = function () {
      close();
      if (view && view.zero) view.zero.close(true);
      prefs.layoutOff = false;
      _applyClasses();
      _schedule();
      host.openChatHistory();
    };
    closeBtn.onclick = close;
    backBtn.onclick = close;
    mask.addEventListener('click', function (ev) { if (ev.target === mask) close(); });

    hostDoc.body.appendChild(mask);
    return { el: mask, open: open, close: close, destroy: function () { mask.remove(); } };
  }

  /* ───────── 阅读位置、无污染段落文本提取与跨楼连续时间线推算 ───────── */
  const BLOCK_TAGS = {
    P: 1, DIV: 1, BLOCKQUOTE: 1, LI: 1, UL: 1, OL: 1, PRE: 1,
    H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, HR: 1, SECTION: 1, ARTICLE: 1, HEADER: 1, TR: 1
  };
  const SKIP_TAGS = {
    SCRIPT: 1, STYLE: 1, DETAILS: 1, TEMPLATE: 1, NOSCRIPT: 1,
    WAVE_PLAN: 1, WAVE_WEATHER: 1, THINK: 1, THINKING: 1, ANTTHINKING: 1, THOUGHT: 1,
    REASONING: 1, SCRATCHPAD: 1, INNER_MONOLOGUE: 1, REFLECTION: 1, COT: 1,
    MEMORY: 1, STATUS_BAR: 1, UPDATEVARIABLE: 1, JSONPATCH: 1,
    OKH_WHISPER: 1, OKH_SPARKS: 1
  };
  const SKIP_CLS_RE = /(?:^|\s)(?:mes_reasoning|mes_reasoning_content|okh-whisper|okh-whisper-card|custom-okh-whisper|okh-sparks|custom-okh-sparks|custom-wave_plan|custom-think|custom-thinking|custom-antthinking|custom-thought|custom-reasoning|custom-scratchpad|custom-memory|custom-status_bar|custom-updatevariable|custom-jsonpatch|custom-okh_whisper|custom-okh_sparks)(?:\s|$)/i;
  const SKIP_ANCESTOR_SEL = 'details, pre, code, .mes_reasoning, .mes_reasoning_content, [data-reasoning], .okh-whisper, .okh-whisper-card, .custom-okh-whisper, .okh-sparks, .custom-okh-sparks, .custom-think, .custom-thinking, .custom-wave_plan, .custom-reasoning, .custom-thought, .custom-memory, .custom-okh_whisper, .custom-okh_sparks, wave_plan, think, thinking, antthinking, thought, reasoning, scratchpad, inner_monologue, reflection, cot, memory, status_bar, updatevariable, jsonpatch, okh_whisper, okh_sparks';

  function _shouldSkipStoryNode(el) {
    if (!el || SKIP_TAGS[el.tagName]) return true;
    if (el.hidden || el.getAttribute('aria-hidden') === 'true' || el.getAttribute('data-reasoning') !== null) return true;
    const cls = typeof el.className === 'string' ? el.className : '';
    return SKIP_CLS_RE.test(cls);
  }

  function _extractMesText(mesEl) {
    const box = mesEl ? mesEl.querySelector('.mes_text') : null;
    if (!box) return '';
    // 递归提取可见正文并按块级元素补换行：既保留 div 状态头、避免 blockquote 嵌套重复，又跳过 style 与折叠 details 思考块
    const chunks = [];
    function walk(node) {
      if (!node) return;
      if (node.nodeType === 3) {
        chunks.push(node.nodeValue || '');
        return;
      }
      if (node.nodeType !== 1) return;
      const el = node;
      if (_shouldSkipStoryNode(el)) return;
      if (el.tagName === 'BR') {
        chunks.push('\n');
        return;
      }
      const isBlock = Boolean(BLOCK_TAGS[el.tagName]);
      if (isBlock) chunks.push('\n');
      for (let child = el.firstChild; child; child = child.nextSibling) walk(child);
      if (isBlock) chunks.push('\n');
    }
    walk(box);
    return chunks.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
  }

  function _collectMessages() {
    if (!chatEl) return [];
    return Array.prototype.filter.call(
      chatEl.querySelectorAll('.mes'),
      function (node) { return node.offsetParent !== null && node.getAttribute('is_system') !== 'true'; }
    );
  }

  function _queryDialogueNodes(box) {
    const combined = Array.prototype.slice.call(box.querySelectorAll('.custom-okh-line[data-who], .okh-line[data-who]'));
    if (combined.length) return combined;
    const a = Array.prototype.slice.call(box.querySelectorAll('.custom-okh-line[data-who]'));
    const b = Array.prototype.slice.call(box.querySelectorAll('.okh-line[data-who]'));
    if (!b.length) return a;
    if (!a.length) return b;
    const seen = new Set(a);
    const merged = a.slice();
    for (let i = 0; i < b.length; i++) if (!seen.has(b[i])) merged.push(b[i]);
    if (merged.length > 1) {
      merged.sort(function (x, y) {
        if (x === y) return 0;
        if (typeof x.compareDocumentPosition === 'function') return (x.compareDocumentPosition(y) & 4) ? -1 : 1;
        return (x.getBoundingClientRect().top || 0) - (y.getBoundingClientRect().top || 0);
      });
    }
    return merged;
  }

  function _mesDialogueLines(mesEl) {
    if (!mesEl || mesEl.getAttribute('is_user') === 'true' || mesEl.getAttribute('is_system') === 'true') return [];
    const box = mesEl.querySelector('.mes_text') || mesEl;
    if (!box) return [];
    return _queryDialogueNodes(box).filter(function (node) {
      return node.offsetParent !== null && !node.closest(SKIP_ANCESTOR_SEL);
    });
  }

  function _isScrollableBox(el) {
    if (!el || el === hostDoc) return false;
    const sh = Number(el.scrollHeight) || 0;
    const ch = Number(el.clientHeight) || 0;
    if (sh <= ch + 4 || ch <= 0) return false;
    if (typeof hostWin.getComputedStyle === 'function') {
      try {
        const oy = hostWin.getComputedStyle(el).overflowY;
        if (oy && oy !== 'auto' && oy !== 'scroll' && oy !== 'overlay') return false;
      } catch (err) { /* 沙盒环境按几何溢出判定 */ }
    }
    return true;
  }

  /**
   * 动态解析真实可滚动容器（兼容原版 #chat 与 TT 酒馆 ChatSurface 内/外层虚拟滚动容器）
   */
  function _resolveScrollBox(baseEl) {
    if (!baseEl) return null;
    if (_isScrollableBox(baseEl)) return baseEl;
    const queue = [];
    if (baseEl.children) {
      for (let i = 0; i < baseEl.children.length; i++) queue.push({ el: baseEl.children[i], depth: 1 });
    }
    while (queue.length) {
      const cur = queue.shift();
      const node = cur.el;
      if (!node || (node.classList && node.classList.contains('mes'))) continue;
      if (_isScrollableBox(node)) return node;
      if (cur.depth < 4 && node.children) {
        for (let j = 0; j < node.children.length; j++) queue.push({ el: node.children[j], depth: cur.depth + 1 });
      }
    }
    let anc = baseEl.parentNode;
    let guard = 0;
    while (anc && anc !== hostDoc && guard < 6) {
      if (_isScrollableBox(anc)) return anc;
      anc = anc.parentNode;
      guard++;
    }
    return baseEl;
  }

  function _readOffset(rect) {
    return Math.min(108, rect.height * 0.32);
  }

  function _currentIndex(nodes) {
    if (!nodes.length || !chatEl) return -1;
    const sc = _resolveScrollBox(chatEl) || chatEl;
    const rect = sc.getBoundingClientRect();
    const viewH = rect.height || sc.clientHeight || hostWin.innerHeight || 600;
    const maxScroll = Math.max(0, (sc.scrollHeight || 0) - (sc.clientHeight || viewH));
    const start = _readOffset({ height: viewH });
    const ramp = Math.min(maxScroll, Math.max(100, viewH * 0.7));
    const ratio = ramp > 0 ? Math.max(0, Math.min(1, 1 - (maxScroll - (sc.scrollTop || 0)) / ramp)) : 1;
    const readY = rect.top + start + ratio * (viewH - 28 - start);

    let lo = 0;
    let hi = nodes.length - 1;
    let ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (nodes[mid].getBoundingClientRect().top <= readY) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  function _lineOf(node) {
    const who = node.getAttribute('data-who') || '';
    const rawEmo = node.getAttribute('data-emo') || '';
    const key = assets ? assets.emoKey(who, rawEmo) : '';
    // 为复合神情词（如“有些害羞”）同步写入归一表情键，驱动 CSS 选择器切换对应气泡头像（MutationObserver 未监听 attributes，不会死循环）
    if (key && node.getAttribute('data-emo-key') !== key) {
      node.setAttribute('data-emo-key', key);
    }
    return { who: who, emo: key };
  }

  const RAW_SPEAKER_LINE_RE = /^[ \t\u3000]*(?:>[ \t\u3000]*)?\*{0,2}([^：:*\r\n]{1,18})\*{0,2}[ \t\u3000]*[：:]/gm;

  function _defaultSceneForRealm(realm) {
    if (realm === 'r2') {
      const list = OKH.scene.listScenes('r2');
      if (list && list.length) return list[0].id;
    }
    return assets ? assets.defaultScene : 's01';
  }

  function _syncRealmAssets(nextRealm) {
    const target = nextRealm === 'r2' ? 'r2' : 'r1';
    if (target === activeRealm && !(target === 'r2' && !OKH.scene.listScenes('r2').some(function (s) { return s.realm === 'r2'; }))) {
      return false;
    }
    previewScope = '';
    activeRealm = target;
    if (assets && typeof assets.setActiveRealm === 'function') {
      const r2Defs = assets.setActiveRealm(target);
      if (target === 'r2' && r2Defs) OKH.scene.registerDynamicScenes(r2Defs);
      else OKH.scene.clearDynamicScenes();
    } else {
      OKH.scene.clearDynamicScenes();
    }
    _injectStyle(false);
    manualSceneId = '';
    appliedSceneKey = '';
    appliedClock = '';
    appliedEnvSig = '';
    peopleSig = '';
    statusSig = '';
    timelineCache = { sig: '', data: null };
    historyCache = { sig: '', data: null };
    return true;
  }

  /**
   * 从宿主完整内存聊天数组预推算全档场景轨迹、已揭示同伴与有效楼层集合（抵御楼层折叠插件或虚拟列表卸载早期 DOM）
   */
  function _getHistoryIndex(realm) {
    const rawChat = host.chatList();
    if (!Array.isArray(rawChat) || !rawChat.length) return null;
    const targetRealm = realm === 'r2' ? 'r2' : 'r1';
    const defaultId = _defaultSceneForRealm(targetRealm);
    const sig = host.scopeKey() + '|' + targetRealm + '|' + defaultId + '|' + rawChat.length;
    const saved = historyCache.data;
    if (saved && historyCache.sig === sig && rawChat.every((m,i) => {
      const old = saved.keys[i];
      return old && old[0] === m?.mes && old[1] === m?.swipe_id && old[2] === m?.is_user &&
        old[6] === m?.name && old[3] === m?.is_system && old[4] === m?.is_hidden && old[5] === m?.swipes?.[m.swipe_id ?? 0];
    })) return saved;
    timelineCache = { sig: '', data: null };
    const keys = rawChat.map(m => [m?.mes,m?.swipe_id,m?.is_user,m?.is_system,m?.is_hidden,m?.swipes?.[m.swipe_id ?? 0],m?.name]);
    const sources = rawChat.map(OKH.parse.bondSource);

    let histScene = defaultId;
    let histClock = '';
    let histEpoch = 0;
    const visitedScenes = [defaultId];
    const revealedChars = ['c1'];
    const lastSeenPlace = { c1: OKH.scene.getScene(defaultId, targetRealm).place };
    const mesIdSet = new Set();
    const floorMap = Object.create(null);
    const floorSnaps = [];
    const speakerFn = assets && typeof assets.speakerCodeOf === 'function' ? assets.speakerCodeOf : null;

    for (let idx = 0; idx < rawChat.length; idx++) {
      const m = rawChat[idx];
      if (!m || typeof m !== 'object') {
        floorSnaps.push(null);
        continue;
      }
      mesIdSet.add(String(idx));
      const rawText = typeof m.mes === 'string' ? m.mes : '';
      if (rawText) {
        const cleanVisible = (OKH.parse && typeof OKH.parse.stripHiddenBlocks === 'function')
          ? OKH.parse.stripHiddenBlocks(rawText, { stripMeta: true, stripCodeFences: true })
          : rawText;
        const hitScene = OKH.scene.detectSingleTextInRealm(cleanVisible, targetRealm);
        if (hitScene) {
          if (visitedScenes.indexOf(hitScene) < 0) visitedScenes.push(hitScene);
          if (hitScene !== histScene) {
            histScene = hitScene;
            histEpoch++;
            histClock = '';
          }
        }
        const clk = OKH.scene.extractClockFromText(cleanVisible);
        if (clk) histClock = clk;
        if (!m.is_user && speakerFn) {
          const curPlaceName = OKH.scene.getScene(histScene, targetRealm).place;
          const speakers = (OKH.parse && typeof OKH.parse.extractDialogueSpeakers === 'function')
            ? OKH.parse.extractDialogueSpeakers(rawText, speakerFn)
            : (function () {
              const found = [];
              RAW_SPEAKER_LINE_RE.lastIndex = 0;
              let spMatch = null;
              while ((spMatch = RAW_SPEAKER_LINE_RE.exec(cleanVisible)) !== null) {
                const c = speakerFn(spMatch[1]);
                if (c && found.indexOf(c) < 0) found.push(c);
              }
              return found;
            })();
          for (let sIdx = 0; sIdx < speakers.length; sIdx++) {
            const code = speakers[sIdx];
            if (revealedChars.indexOf(code) < 0) revealedChars.push(code);
            lastSeenPlace[code] = curPlaceName;
          }
        }
      }
      const snap = OKH.parse.parseFloorSnapshot(rawText, Boolean(m.is_user), speakerFn);
      floorSnaps.push(snap);
      floorMap[String(idx)] = {
        index: idx,
        sceneId: histScene,
        clockText: histClock,
        sceneEpoch: histEpoch,
        visitedUpTo: visitedScenes.slice(),
        revealedUpTo: revealedChars.slice(),
        lastSeenUpTo: Object.assign({}, lastSeenPlace)
      };
    }

    const builtHist = {
      keys, sources,
      visitedScenes: visitedScenes,
      revealedChars: revealedChars,
      mesIdSet: mesIdSet,
      floorMap: floorMap,
      floorSnaps: floorSnaps
    };
    historyCache = { sig: sig, data: builtHist };
    return builtHist;
  }

  /**
   * 沿当前可见消息列表统一推算跨楼同场景连续镜头、在场人物、场景切换纪元与全档已揭示范围
   */
  function _getTimeline(realm, preCollected) {
    const targetRealm = realm === 'r2' ? 'r2' : 'r1';
    const messages = Array.isArray(preCollected) ? preCollected : _collectMessages();
    const hist = _getHistoryIndex(targetRealm);
    const defaultId = _defaultSceneForRealm(targetRealm);
    const sigParts = [targetRealm, defaultId, hist ? historyCache.sig : 'nohist'];
    const perMesRaw = [];

    for (let idx = 0; idx < messages.length; idx++) {
      const mesEl = messages[idx];
      const mesId = mesEl.getAttribute('mesid') || String(idx);
      const txt = _extractMesText(mesEl);
      const lineNodes = _mesDialogueLines(mesEl);
      const seq = lineNodes.map(_lineOf);
      const lineSig = seq.map(function (it) { return it.who + ':' + it.emo; }).join(',');
      sigParts.push(mesId + '#' + txt.length + '#' + txt.slice(0, 96) + '#' + txt.slice(-48) + '#' + lineSig);
      perMesRaw.push({ mesEl: mesEl, mesId: mesId, txt: txt, lineNodes: lineNodes, seq: seq });
    }

    const fullSig = sigParts.join('||');
    if (timelineCache.data && timelineCache.sig === fullSig) {
      const cachedNodes = timelineCache.data.allLines;
      let connected = timelineCache.data.messages.length === messages.length;
      for (let i = 0; connected && i < messages.length; i++) {
        if (timelineCache.data.messages[i] !== messages[i]) connected = false;
      }
      for (let j = 0; connected && j < cachedNodes.length; j++) {
        if (!cachedNodes[j].isConnected) connected = false;
      }
      if (connected) return timelineCache.data;
    }

    let runningScene = defaultId;
    let runningClock = '';
    let sceneEpoch = 0;
    let sceneSeed = OKH.shot.defaultShot('c1');
    let sceneSeenOrder = ['c1'];
    const visitedScenes = [defaultId];
    const revealedChars = ['c1'];
    const allLines = [];
    const lineMeta = new Map();
    const mesEntries = [];
    const domFloorSnaps = [];
    const speakerFn = assets && typeof assets.speakerCodeOf === 'function' ? assets.speakerCodeOf : null;

    for (let idx = 0; idx < perMesRaw.length; idx++) {
      const item = perMesRaw[idx];
      const isUser = item.mesEl.getAttribute('is_user') === 'true';
      const histFloor = hist && hist.floorMap[String(item.mesId)];
      const hitScene = OKH.scene.detectSingleTextInRealm(item.txt, targetRealm) || (histFloor ? histFloor.sceneId : null);
      if (hitScene) {
        if (visitedScenes.indexOf(hitScene) < 0) visitedScenes.push(hitScene);
        if (hitScene !== runningScene) {
          runningScene = hitScene;
          sceneEpoch = histFloor ? histFloor.sceneEpoch : (sceneEpoch + 1);
          // 切换到新场景时清空上一场景的站位与在场同伴名单，避免楼下大堂同伴残留进二楼客房
          sceneSeed = null;
          sceneSeenOrder = [];
          runningClock = '';
        } else if (histFloor && histFloor.sceneEpoch !== sceneEpoch) {
          sceneEpoch = histFloor.sceneEpoch;
          sceneSeed = null;
          sceneSeenOrder = [];
        }
      }
      const clk = OKH.scene.extractClockFromText(item.txt) || (histFloor ? histFloor.clockText : '');
      if (clk) runningClock = clk;
      const inlayOverride = OKH.scene.detectInlayOverride(item.txt, OKH.scene.getScene(runningScene, targetRealm), targetRealm);
      if (!hist) {
        const box = item.mesEl.querySelector('.mes_text');
        domFloorSnaps.push(OKH.parse.parseFloorSnapshot(box ? box.innerHTML : item.txt, isUser, speakerFn));
      }

      const shots = item.seq.length ? OKH.shot.computeShots(item.seq, assets.poseOf, sceneSeed) : [];
      for (let pos = 0; pos < item.seq.length; pos++) {
        const who = item.seq[pos].who;
        if (who && revealedChars.indexOf(who) < 0) revealedChars.push(who);
        if (who && sceneSeenOrder.indexOf(who) < 0) sceneSeenOrder.push(who);
        const shot = shots[pos];
        const peopleSnap = sceneSeenOrder.map(function (code) {
          return {
            who: code,
            emo: shot.emos[code] || '',
            pose: (shot.poses && shot.poses[code]) || 'daily'
          };
        });
        const lineNode = item.lineNodes[pos];
        allLines.push(lineNode);
        lineMeta.set(lineNode, {
          shot: shot,
          people: peopleSnap,
          mesEl: item.mesEl,
          mesIndex: idx,
          sceneEpoch: sceneEpoch
        });
      }
      if (shots.length) sceneSeed = shots[shots.length - 1];

      const endPeople = sceneSeenOrder.map(function (code) {
        return {
          who: code,
          emo: (sceneSeed && sceneSeed.emos[code]) || '',
          pose: (sceneSeed && sceneSeed.poses && sceneSeed.poses[code]) || 'daily'
        };
      });
      const cleanOneLine = item.txt.replace(/\s+/g, ' ').trim();
      mesEntries.push({
        mesEl: item.mesEl,
        mesId: item.mesId,
        histIndex: histFloor ? histFloor.index : idx,
        visitedUpTo: histFloor ? histFloor.visitedUpTo : visitedScenes.slice(),
        revealedUpTo: histFloor ? histFloor.revealedUpTo : revealedChars.slice(),
        sceneId: runningScene,
        inlayOverride: inlayOverride,
        sceneEpoch: sceneEpoch,
        clockText: runningClock,
        endShot: sceneSeed,
        endPeople: endPeople,
        snippet: cleanOneLine.slice(0, 26) + (cleanOneLine.length > 26 ? '…' : '')
      });
    }

    const validMesIds = hist ? hist.mesIdSet : new Set(mesEntries.map(function (m) { return String(m.mesId); }));
    const built = {
      messages: messages,
      mesEntries: mesEntries,
      allLines: allLines,
      lineMeta: lineMeta,
      sources: hist ? hist.sources : [],
      floorSnaps: hist ? hist.floorSnaps : domFloorSnaps,
      histFloorMap: hist ? hist.floorMap : null,
      visitedScenes: hist ? hist.visitedScenes.slice() : visitedScenes,
      revealedChars: hist ? hist.revealedChars.slice() : revealedChars,
      mesIdSet: validMesIds
    };
    timelineCache = { sig: fullSig, data: built };
    return built;
  }

  function _formatSilverAmount(silverVal) {
    const num = Math.max(0, Math.round(Number(silverVal) || 0));
    const g = Math.floor(num / 100);
    const s = Math.abs(num % 100);
    return g + ' 金 ' + String(s).padStart(2, '0') + ' 银';
  }

  function _formatGroupedInt(val) {
    const num = Math.round(Number(val) || 0);
    const sign = num < 0 ? '-' : '';
    return sign + String(Math.abs(num)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function _formatMvuMoney(vars) {
    if (!vars || typeof vars !== 'object') return '';
    if (typeof vars.moneyText === 'string' && vars.moneyText) return vars.moneyText;
    if (typeof vars.travel_funds === 'string' && vars.travel_funds) return vars.travel_funds;
    if (typeof vars.silver === 'number' && Number.isFinite(vars.silver)) {
      return _formatSilverAmount(vars.silver);
    }
    if (typeof vars.gold === 'number' && Number.isFinite(vars.gold)) {
      return _formatSilverAmount(Math.round(vars.gold * 100));
    }
    return '';
  }

  function _normalizeSpecialFunds(rawList, realm, unitText) {
    if (!Array.isArray(rawList) || !rawList.length) return [];
    const out = [];
    for (let i = 0; i < rawList.length; i++) {
      const sf = rawList[i];
      if (!sf || typeof sf !== 'object') continue;
      let balText = sf.balanceText || sf.text || '';
      if (!balText && Number.isFinite(Number(sf.balance))) {
        balText = realm === 'r2'
          ? (_formatGroupedInt(sf.balance) + (unitText ? (' ' + unitText) : ''))
          : _formatSilverAmount(sf.balance);
      }
      out.push({
        id: sf.id || ('sf_' + i),
        label: sf.label || sf.name || '专项款',
        purpose: sf.purpose || '',
        balanceText: balText
      });
    }
    return out;
  }

  function _resolveFundsView(realm, mvu, economy) {
    if (realm === 'r2') {
      const meta = (assets && typeof assets.moneyMeta === 'function') ? assets.moneyMeta() : null;
      const econ = (economy && economy.realm === 'r2') ? economy : null;
      const unit = (econ && econ.unit) || (meta && meta.unit) || '';
      let moneyText = (econ && (econ.moneyText || econ.balanceText)) || '';
      if (!moneyText && econ && econ.rmb !== undefined && Number.isFinite(Number(econ.rmb)) && unit) {
        moneyText = _formatGroupedInt(econ.rmb) + ' ' + unit;
      } else if (!moneyText && econ && (econ.rmbCents !== undefined || econ.cents !== undefined) && unit) {
        const rawCents = econ.rmbCents !== undefined ? econ.rmbCents : econ.cents;
        if (Number.isFinite(Number(rawCents))) {
          moneyText = _formatGroupedInt(Math.round(Number(rawCents) / 100)) + ' ' + unit;
        }
      } else if (!moneyText && meta && meta.defaultAmount !== null && unit) {
        moneyText = _formatGroupedInt(meta.defaultAmount) + ' ' + unit;
      }
      return {
        label: (econ && econ.label) || (meta && meta.label) || '',
        money: moneyText,
        note: (econ && econ.note) || (meta && meta.sub) || '',
        deltaText: (econ && econ.lastDeltaText) || '',
        specialFunds: _normalizeSpecialFunds(econ && econ.specialFunds, 'r2', unit)
      };
    }
    const econR1 = (economy && (!economy.realm || economy.realm === 'r1')) ? economy : null;
    const r1Money = (econR1 && (econR1.moneyText || econR1.balanceText))
      || (econR1 && Number.isFinite(Number(econR1.silver)) ? _formatSilverAmount(econR1.silver) : '')
      || _formatMvuMoney(mvu)
      || '12 金 00 银';
    return {
      label: '共同旅费',
      money: r1Money,
      note: (econR1 && econR1.note) || mvu.moneyNote || '',
      deltaText: (econR1 && econR1.lastDeltaText) || '',
      specialFunds: _normalizeSpecialFunds(econR1 && econR1.specialFunds, 'r1', '')
    };
  }

  function _isFloorEndRevealed(entry, entryIdx, totalEntries) {
    if (!entry || entry.histIndex <= 0) return true;
    if (entry.mesEl && entry.mesEl.getAttribute('is_user') === 'true') return true;
    if (!chatEl || !entry.mesEl) return true;
    const sc = _resolveScrollBox(chatEl) || chatEl;
    const chatRect = sc.getBoundingClientRect();
    const box = entry.mesEl.querySelector('.mes_text') || entry.mesEl;
    const boxRect = box.getBoundingClientRect();
    // 28 = 单行行高与底部内边距容差：短回复一屏可见时立即揭示，长回复尚在前半段时 bottom 远在视口底缘下方故不提前揭示
    if (boxRect.bottom <= chatRect.bottom + 28) return true;
    const atScrollEnd = ((sc.scrollHeight || 0) - (sc.clientHeight || 0) - (sc.scrollTop || 0)) <= 28;
    return atScrollEnd && entryIdx === totalEntries - 1;
  }

  function _probeHistIndex(mesEl, fallbackIdx, rawLen) {
    if (!mesEl) return 0;
    const rawAttr = mesEl.getAttribute('mesid');
    if (rawAttr !== null && rawAttr !== '' && /^\d+$/.test(rawAttr.trim())) {
      const num = Number(rawAttr.trim());
      return (rawLen > 0 && num >= rawLen) ? fallbackIdx : num;
    }
    return fallbackIdx;
  }

  /* ───────── 统一帧渲染 ───────── */
  function _schedule() {
    if (!frameId) frameId = hostWin.requestAnimationFrame(_update);
  }

  function _update() {
    frameId = 0;
    if (!active || !view || !chatEl) return;

    // 先依据可见楼层 DOM 与滚动视口推算揭示探针，仅同步一次场域资源，消除流式输出、新发用户楼与换版瞬间向 r1 的闪烁回跳
    const domMessages = _collectMessages();
    const rawChat = host.chatList();
    const rawLen = Array.isArray(rawChat) ? rawChat.length : 0;
    const maxFloorIdx0 = Math.max(0, (rawLen || domMessages.length) - 1);
    let activeMesIdx = _currentIndex(domMessages);
    if (activeMesIdx < 0 && domMessages.length) activeMesIdx = 0;
    const probeMesEl = activeMesIdx >= 0 ? domMessages[activeMesIdx] : null;
    const readIdx0 = probeMesEl ? Math.min(Math.max(0, _probeHistIndex(probeMesEl, activeMesIdx, rawLen)), maxFloorIdx0) : 0;
    const endReady0 = _isFloorEndRevealed(probeMesEl ? { mesEl: probeMesEl, histIndex: readIdx0 } : null, activeMesIdx, domMessages.length);
    const prevMesEl0 = activeMesIdx > 0 ? domMessages[activeMesIdx - 1] : null;
    const prevHist0 = prevMesEl0 ? _probeHistIndex(prevMesEl0, activeMesIdx - 1, rawLen) : Math.max(0, readIdx0 - 1);
    const settled0 = Math.min(Math.max(0, endReady0 ? readIdx0 : prevHist0), maxFloorIdx0);
    const effectiveRevealProbe = Math.max(maxRevealedNumericId > maxFloorIdx0 ? maxFloorIdx0 : maxRevealedNumericId, settled0);
    const confirmedRealm = host.readRealm ? host.readRealm(effectiveRevealProbe).realm : 'r1';
    _syncRealmAssets(confirmedRealm);

    const tl = _getTimeline(activeRealm, domMessages);
    const lines = tl.allLines;
    const idx = _currentIndex(lines);
    const scrollNow = (_resolveScrollBox(chatEl) || chatEl).scrollTop || 0;
    if (held && (Math.abs(scrollNow - held.scrollTop) > 2 || (held.line !== hostDoc.body && !held.line.isConnected))) {
      held = null;
      pinnedWho = '';
    }

    let shot = null;
    let people = [];
    let currentLine = null;

    if (held) {
      shot = held.shot;
      people = held.people;
      currentLine = held.line !== hostDoc.body ? held.line : null;
      if (currentLine) {
        const heldMeta = tl.lineMeta.get(currentLine);
        if (heldMeta) activeMesIdx = heldMeta.mesIndex;
      }
    } else if (idx >= 0) {
      const candLine = lines[idx];
      const meta = tl.lineMeta.get(candLine);
      const activeEntry = activeMesIdx >= 0 ? tl.mesEntries[activeMesIdx] : null;
      if (meta) {
        if (activeEntry && meta.sceneEpoch !== activeEntry.sceneEpoch) {
          // 阅读位置已跨入尚无人开口的新场景纯旁白楼层：不把旧场景人物带入新场景
          shot = activeEntry.endShot || { slots: [], active: '', poses: {}, emos: {} };
          people = activeEntry.endPeople || [];
          currentLine = null;
        } else {
          shot = meta.shot;
          people = meta.people;
          currentLine = candLine;
        }
      }
    }

    const defaultId = _defaultSceneForRealm(activeRealm);
    const activeEntry = (activeMesIdx >= 0 && tl.mesEntries[activeMesIdx]) ? tl.mesEntries[activeMesIdx] : null;
    const rawSceneId = activeEntry ? activeEntry.sceneId : defaultId;
    if (!shot) {
      if (rawSceneId === defaultId && (!activeEntry || activeEntry.sceneEpoch === 0)) {
        shot = OKH.shot.defaultShot('c1');
        people = [{ who: 'c1', emo: 'smile', pose: 'daily' }];
      } else {
        shot = { slots: [], active: '', poses: {}, emos: {} };
        people = [];
      }
    }

    const finalSceneId = manualSceneId || (stateScene && stateScene.sceneId) || rawSceneId;
    const sceneObj = OKH.scene.getScene(finalSceneId, activeRealm);
    const activeInlayOverride = (!manualSceneId && activeEntry && activeEntry.inlayOverride) ? activeEntry.inlayOverride : null;
    const clockText = (stateScene && stateScene.time) || (activeEntry ? activeEntry.clockText : '');
    currentActiveMesId = activeEntry ? activeEntry.mesId : '0';

    // D74 + V09 双游标：readIdx 跟随当前视口阅读楼层；settledIdx 仅在视口已滚达当前长回复末段时才推进，防止半段提前显示末段结果
    const totalSnaps = tl.floorSnaps.length;
    const maxSnapIdx = Math.max(0, totalSnaps - 1);
    const readIdx = activeEntry ? Math.min(Math.max(0, activeEntry.histIndex), maxSnapIdx) : 0;
    const activeEndReady = _isFloorEndRevealed(activeEntry, activeMesIdx, tl.mesEntries.length);
    const prevEntry = (activeMesIdx > 0 && tl.mesEntries[activeMesIdx - 1]) ? tl.mesEntries[activeMesIdx - 1] : null;
    const rawSettledIdx = activeEndReady ? readIdx : (prevEntry ? prevEntry.histIndex : Math.max(0, readIdx - 1));
    const settledIdx = Math.min(Math.max(0, rawSettledIdx), maxSnapIdx);
    if (totalSnaps > 0 && maxRevealedNumericId > maxSnapIdx) {
      maxRevealedNumericId = maxSnapIdx;
    }
    if (settledIdx > maxRevealedNumericId) {
      maxRevealedNumericId = settledIdx;
    }

    const revHistEntry = tl.histFloorMap && tl.histFloorMap[String(maxRevealedNumericId)];
    const revDomEntry = !revHistEntry && tl.mesEntries[Math.min(maxRevealedNumericId, Math.max(0, tl.mesEntries.length - 1))];
    const baseRevealedChars = revHistEntry ? revHistEntry.revealedUpTo
      : (revDomEntry ? revDomEntry.revealedUpTo : ['c1']);
    const revealedCharsNow = baseRevealedChars.slice();
    for (let pIdx = 0; pIdx < people.length; pIdx++) {
      const whoCode = people[pIdx] && people[pIdx].who;
      if (whoCode && revealedCharsNow.indexOf(whoCode) < 0) revealedCharsNow.push(whoCode);
    }
    lastRevealedChars = revealedCharsNow.slice();
    const baseVisitedScenes = revHistEntry ? revHistEntry.visitedUpTo
      : (revDomEntry ? revDomEntry.visitedUpTo : [defaultId]);
    const visitedScenesNow = baseVisitedScenes.slice();
    if (rawSceneId && visitedScenesNow.indexOf(rawSceneId) < 0) visitedScenesNow.push(rawSceneId);
    const lastSeenPlacesNow = revHistEntry ? revHistEntry.lastSeenUpTo : null;

    const mvu = Object.assign({}, host.readVars(maxRevealedNumericId) || {}, stateStatus || {});
    const effectiveReadVarsIdx = Math.min(readIdx, maxRevealedNumericId);
    const mvuRead = (effectiveReadVarsIdx === maxRevealedNumericId)
      ? mvu
      : Object.assign({}, host.readVars(effectiveReadVarsIdx) || {}, stateStatus || {});
    const effectiveUserName = zeroState.name || mvu.userName || host.userName();
    const econRaw = host.readEconomy ? host.readEconomy(maxRevealedNumericId) : (mvu.economy || null);
    const fundsView = _resolveFundsView(activeRealm, mvu, econRaw);
    const bagMoneyText = activeRealm === 'r2' ? fundsView.money : (fundsView.money || _formatMvuMoney(mvu) || '12 金 00 银');
    const aggregated = OKH.parse.aggregateTimelineState({
      realm: activeRealm,
      floorSnaps: tl.floorSnaps,
      sources: tl.sources,
      readIdx: readIdx,
      revealedIdx: maxRevealedNumericId,
      sceneObj: sceneObj,
      assets: assets,
      mvu: mvu,
      mvuRead: mvuRead,
      memTable: host.readMemoryTable(),
      moneyText: bagMoneyText,
      playerName: effectiveUserName,
      revealedChars: revealedCharsNow,
      lastSeenPlaces: lastSeenPlacesNow
    });

    currentActivePlace = aggregated.subPlace || sceneObj.place;
    currentActiveSnippet = activeEntry ? activeEntry.snippet : '';
    const castNames = people.map(function (p) { return assets.info(p.who).name; }).filter(Boolean);
    const stampParts = [];
    if (aggregated.dateText || clockText) {
      stampParts.push([aggregated.dateText, clockText].filter(Boolean).join(' '));
    }
    if (castNames.length) stampParts.push('同场：' + castNames.join('、'));
    currentActiveStamp = stampParts.join(' · ');

    const sceneKey = activeRealm + '|' + sceneObj.id + '|' + manualSceneId + '|' + (activeInlayOverride ? activeInlayOverride.inlay : '');
    const envSig = aggregated.dateText + '|' + aggregated.weatherNow;
    if (sceneKey !== appliedSceneKey || clockText !== appliedClock || envSig !== appliedEnvSig) {
      const prevParts = appliedSceneKey ? appliedSceneKey.split('|') : [];
      const shouldAnimate = Boolean(appliedSceneKey) && (sceneObj.id !== prevParts[1] || activeRealm !== prevParts[0]);
      const wShort = aggregated.weatherNow ? String(aggregated.weatherNow).split(/[，,；;。]/)[0].trim().slice(0, 10) : '';
      view.stage.applyScene(sceneObj, clockText, shouldAnimate && sceneKey !== appliedSceneKey, wShort);
      view.watch.syncScene(sceneObj, clockText, manualSceneId, {
        dateText: aggregated.dateText,
        weatherNow: aggregated.weatherNow,
        realm: activeRealm,
        inlayOverride: activeInlayOverride
      });
      if (stateScene && (stateScene.time || stateScene.inlay)) {
        view.watch.setCustomWatchOverride(stateScene);
      }
      appliedSceneKey = sceneKey;
      appliedClock = clockText;
      appliedEnvSig = envSig;
    }

    if (readingEl !== currentLine) {
      if (readingEl) readingEl.classList.remove('okh-reading');
      if (currentLine) currentLine.classList.add('okh-reading');
      readingEl = currentLine;
    }

    state = { lines: lines, idx: (held && currentLine) ? lines.indexOf(currentLine) : idx };
    const nextScope = JSON.stringify([host.chatKey(), activeRealm, sceneObj.id]);
    if (previewScope !== nextScope) {
      previewScope = nextScope;
      peopleSig = '';
      previewLooks = Object.create(null);
    }
    const stageOutfits = {};
    for (const cCode in aggregated.charStates) {
      if (aggregated.charStates[cCode] && aggregated.charStates[cCode].outfitKey) {
        stageOutfits[cCode] = aggregated.charStates[cCode].outfitKey;
      }
    }
    for (const code of Object.keys(previewLooks)) {
      const chosen = previewLooks[code];
      if (chosen === 'base') delete stageOutfits[code];
      else if (assets.hasOutfit(code, chosen)) stageOutfits[code] = chosen;
    }
    view.stage.render(shot, {
      hasPrev: state.idx > 0,
      hasNext: lines.length > 0 && state.idx < lines.length - 1
    }, stageOutfits);

    const nextPeopleSig = people.map(function (p) { return p.who + ':' + p.emo + ':' + p.pose; }).join(',') +
      '/' + (shot.active || '') + '/' + pinnedWho + '/' + revealedCharsNow.join(',') + '/' + JSON.stringify(aggregated.charStates);
    if (nextPeopleSig !== peopleSig) {
      view.watch.renderPeople(people, shot.active, pinnedWho, {
        revealedChars: revealedCharsNow,
        charStates: aggregated.charStates
      });
      peopleSig = nextPeopleSig;
    }

    const rawBookmarks = _loadBookmarks();
    const bookmarks = rawBookmarks.map(function (b) {
      const domMissing = tl.mesEntries.length > 0 && !tl.mesIdSet.has(String(b.mesId));
      const peopleNames = Array.isArray(b.people)
        ? b.people
          .filter(function (code) { return revealedCharsNow.indexOf(code) >= 0; })
          .map(function (code) { return assets.info(code).name; })
          .filter(Boolean)
        : [];
      return {
        id: b.id || ('bm_floor_' + String(b.mesId)),
        mesId: b.mesId,
        imageId: b.imageId || '',
        place: b.place,
        stamp: b.stamp || '',
        snippet: b.snippet,
        peopleNames: peopleNames,
        detached: Boolean(b.detached),
        missing: Boolean(b.detached || (!b.imageId && domMissing))
      };
    });
    const isMarked = rawBookmarks.some(function (b) {
      return !b.detached && !_isSceneryBookmark(b) && String(b.mesId) === String(currentActiveMesId);
    });
    const memView = host.listMemories({
      maxMessageId: maxRevealedNumericId,
      revealedChars: revealedCharsNow
    });
    const rawDiaryView = host.readDiary
      ? host.readDiary({ maxMessageId: maxRevealedNumericId, revealedChars: revealedCharsNow, realm: activeRealm })
      : { available: false, autoPrewrite: true, pages: [], pendingItems: [], pendingCount: 0, materialCount: 0 };
    const safeDiaryPages = Array.isArray(rawDiaryView.pages)
      ? rawDiaryView.pages.filter(function (pg) {
        if (!pg || typeof pg !== 'object') return false;
        if (pg.realm && pg.realm !== activeRealm) return false;
        if (pg.who && revealedCharsNow.indexOf(pg.who) < 0) return false;
        return true;
      })
      : [];
    const safePendingItems = Array.isArray(rawDiaryView.pendingItems)
      ? rawDiaryView.pendingItems.filter(function (it) {
        return Boolean(it && (!it.realm || it.realm === activeRealm) && (!it.who || revealedCharsNow.indexOf(it.who) >= 0));
      })
      : [];
    const diaryView = {
      available: Boolean(rawDiaryView.available),
      autoPrewrite: rawDiaryView.autoPrewrite !== false,
      pages: safeDiaryPages,
      pendingItems: safePendingItems,
      pendingCount: Number(rawDiaryView.pendingCount) || safePendingItems.length,
      materialCount: Number(rawDiaryView.materialCount) || 0,
      runnerStatus: diaryRunner ? diaryRunner.getStatus() : null
    };
    if (view.zero) {
      const pkBanner = _packMeta();
      view.zero.syncFloorBanner(chatEl, {
        displayName: effectiveUserName,
        about: zeroState.about || '',
        layoutOff: Boolean(prefs.layoutOff),
        packMode: pkBanner.packMode,
        packLoaded: pkBanner.packLoaded,
        packId: pkBanner.packId
      });
    }
    if (OKH.extras) {
      if (prefs.whisperVisible === true && typeof OKH.extras.syncFloorWhispers === 'function') {
        OKH.extras.syncFloorWhispers(hostDoc, chatEl, rawChat, assets, whisperOpenMap);
      } else if (typeof OKH.extras.clearFloorWhispers === 'function') {
        OKH.extras.clearFloorWhispers(hostDoc, chatEl, whisperOpenMap);
      }
    }
    if (view.sparksBar && OKH.extras && typeof OKH.extras.extractSparksFromText === 'function') {
      const latestAid = host.latestAssistantFloorId ? host.latestAssistantFloorId() : -1;
      const latestRaw = (latestAid >= 0 && Array.isArray(rawChat) && rawChat[latestAid]) ? String(rawChat[latestAid].mes || '') : '';
      const sparksList = latestRaw ? OKH.extras.extractSparksFromText(latestRaw) : [];
      view.sparksBar.sync(sparksList, prefs.sparksEnabled !== false && !prefs.layoutOff);
    }
    const storyBridge = host.readStoryBridge ? host.readStoryBridge(maxRevealedNumericId) : null;
    const statusPayload = {
      realm: activeRealm,
      chatKey: host.chatKey(),
      packStatus: assets && assets.packStatus ? assets.packStatus() : null,
      userName: effectiveUserName,
      userBio: zeroState.about || '',
      userRank: mvu.userRank || (assets && assets.userRank ? assets.userRank('二阶正规冒险者') : '二阶正规冒险者'),
      place: sceneObj.place,
      subPlace: aggregated.subPlace || sceneObj.place,
      dateText: aggregated.dateText,
      clockText: clockText,
      periodLabel: sceneObj.label,
      climateZone: aggregated.climateZone,
      weatherNow: aggregated.weatherNow,
      weatherForecast: aggregated.weatherForecast,
      watchState: aggregated.watchState,
      moneyLabel: fundsView.label,
      money: fundsView.money,
      moneyNote: fundsView.note,
      moneyDeltaText: fundsView.deltaText,
      specialFunds: fundsView.specialFunds,
      activity: aggregated.activityText,
      todos: aggregated.todos,
      items: aggregated.items,
      coverMode: prefs.coverMode || '',
      revealedChars: revealedCharsNow,
      visitedScenes: visitedScenesNow,
      bookmarks: bookmarks,
      currentMesId: currentActiveMesId,
      currentBookmarked: isMarked,
      memories: Array.isArray(memView.items) ? memView.items : [],
      canUndoMemory: Boolean(memView.canUndo),
      diary: diaryView,
      profile: (mvu && mvu.profile && typeof mvu.profile === 'object') ? mvu.profile : null,
      storyBridge: storyBridge
    };
    const nextStatusSig = JSON.stringify(statusPayload);
    if (nextStatusSig !== statusSig) {
      view.watch.syncStatus(statusPayload);
      statusSig = nextStatusSig;
    }
  }

  function _holdLine(lineEl) {
    const tl = _getTimeline(activeRealm);
    const meta = tl.lineMeta.get(lineEl);
    if (!meta || !chatEl) return;
    pinnedWho = '';
    const sc = _resolveScrollBox(chatEl) || chatEl;
    held = { line: lineEl, shot: meta.shot, people: meta.people, scrollTop: sc.scrollTop || 0 };
    _schedule();
  }

  function _gotoStep(step) {
    if (!chatEl) return;
    const lines = state.lines;
    let target = state.idx + step;
    if (state.idx < 0 && step > 0) target = 0;
    const lineEl = lines[target];
    if (!lineEl) return;
    const sc = _resolveScrollBox(chatEl) || chatEl;
    const rect = sc.getBoundingClientRect();
    const viewH = rect.height || sc.clientHeight || hostWin.innerHeight || 600;
    const maxScroll = Math.max(0, (sc.scrollHeight || 0) - (sc.clientHeight || viewH));
    const delta = lineEl.getBoundingClientRect().top - (rect.top + _readOffset({ height: viewH }));
    sc.scrollTop = Math.max(0, Math.min(maxScroll, (sc.scrollTop || 0) + delta));
    _holdLine(lineEl);
  }

  function _pickPerson(who) {
    if (!chatEl) return;
    if (pinnedWho === who) {
      pinnedWho = '';
      held = null;
      _schedule();
      return;
    }
    const tl = _getTimeline(activeRealm);
    const baseMeta = state.idx >= 0 && state.lines[state.idx] ? tl.lineMeta.get(state.lines[state.idx]) : null;
    const baseShot = held ? held.shot : (baseMeta ? baseMeta.shot : null);
    const pose = baseShot && baseShot.poses && baseShot.poses[who] ? baseShot.poses[who] : 'daily';
    pinnedWho = who;
    const sc = _resolveScrollBox(chatEl) || chatEl;
    held = {
      line: (state.idx >= 0 && state.lines[state.idx]) || hostDoc.body,
      shot: { slots: [who], active: who, poses: { [who]: pose }, emos: baseShot ? baseShot.emos : {} },
      people: held ? held.people : (baseMeta ? baseMeta.people : [{ who: who, emo: '', pose: pose }]),
      scrollTop: sc.scrollTop || 0
    };
    if (MOBILE_MQ.matches) _setDock(false);
    _schedule();
  }

  function _syncZeroEarlyNotes(flag) {
    if (flag === true) {
      if (diaryRunner && typeof diaryRunner.confirmConsentAndEnable === 'function') {
        diaryRunner.confirmConsentAndEnable();
      } else if (host.setDiaryAutoPrewrite) {
        host.setDiaryAutoPrewrite(true);
      }
    } else {
      if (diaryRunner && typeof diaryRunner.setAutoPrewrite === 'function') {
        diaryRunner.setAutoPrewrite(false);
      } else if (host.setDiaryAutoPrewrite) {
        host.setDiaryAutoPrewrite(false);
      }
    }
  }

  /* ───────── 挂载与卸载 ───────── */
  function _buildView() {
    const stage = OKH.stage.createStage(hostDoc, assets, {
      onPrev: function () { _gotoStep(-1); },
      onNext: function () { _gotoStep(1); },
      onFold: function () { _setStageFolded(true); },
      onExitTheater: function () { _setLayoutOff(true); },
      onCharm: function () {
        if (MOBILE_MQ.matches || !_dockOpenNow()) _setDock(true, 0);
        else view.watch.openPocket();
      },
      onPlaceClick: function () {
        _setDock(true, 3);
      }
    });

    const watch = OKH.watch.createWatch(hostWin, hostDoc, assets, {
      onPick: _pickPerson,
      onClose: function () { _setDock(false); },
      onToggleLayout: function () { _setLayoutOff(true); },
      onTalkStyle: _setTalkStyle,
      onFontSize: _setFontSize,
      onToggleWhisper: _setWhisperEnabled,
      onToggleWhisperVisible: _setWhisperVisible,
      onToggleSparks: _setSparksEnabled,
      onSelectScene: _selectManualScene,
      onSelectCover: _selectCoverMode,
      onClipScenery: _clipScenery,
      onRunStoryCommand: function (cmd, payload) {
        const res = host.runWatchStoryCommand ? host.runWatchStoryCommand(cmd, payload) : { ok: false, message: '状态引擎尚未就绪' };
        peopleSig = '';
        statusSig = '';
        _schedule();
        return res;
      },
      onToggleBookmark: _toggleCurrentBookmark,
      onEditBookmark: _editBookmark,
      onRemoveBookmark: _removeBookmark,
      onJumpBookmark: _jumpToBookmark,
      onPreviewMemory: function (spec) { return host.previewMemoryEdit(spec); },
      onApplyMemory: function (spec) {
        const res = host.applyMemoryEdit(spec);
        if (res && res.ok) {
          peopleSig = '';
          statusSig = '';
          _schedule();
        }
        return res;
      },
      onUndoMemory: function () {
        const res = host.undoMemoryEdit();
        if (res && res.ok) {
          peopleSig = '';
          statusSig = '';
          _schedule();
        }
        return res;
      },
      onInsertDraft: _insertWaitDraft,
      onToggleDiaryPrewrite: function (nextEnabled) {
        const res = diaryRunner
          ? diaryRunner.setAutoPrewrite(nextEnabled)
          : (host.setDiaryAutoPrewrite ? host.setDiaryAutoPrewrite(nextEnabled) : { ok: false });
        if (res && res.ok) {
          const finalOn = res.autoPrewrite !== undefined ? Boolean(res.autoPrewrite) : Boolean(nextEnabled);
          zeroState = host.writeZeroState({ earlyNotes: finalOn });
        }
        statusSig = '';
        _schedule();
        return res;
      },
      onConfirmDiaryConsent: function () {
        const res = diaryRunner
          ? diaryRunner.confirmConsentAndEnable()
          : (host.setDiaryAutoPrewrite ? host.setDiaryAutoPrewrite(true) : { ok: false });
        if (res && res.ok) zeroState = host.writeZeroState({ earlyNotes: true });
        statusSig = '';
        _schedule();
        return res;
      },
      onDeclineDiaryConsent: function () {
        const res = diaryRunner
          ? diaryRunner.declineConsent()
          : (host.setDiaryAutoPrewrite ? host.setDiaryAutoPrewrite(false) : { ok: false });
        if (res && res.ok) zeroState = host.writeZeroState({ earlyNotes: false });
        statusSig = '';
        _schedule();
        return res;
      },
      onBackfillDiaryPage: function (item) {
        if (!diaryRunner) return Promise.resolve({ ok: false, reason: '私人记录补写执行器尚未就绪' });
        return diaryRunner.backfillSinglePage(item).then(function (res) {
          statusSig = '';
          _schedule();
          return res;
        });
      },
      onStageResume: _stageResumeExport,
      onOpenResumeModal: function () { if (view && view.resumeModal) view.resumeModal.open(); },
      onOpenZero: _openZeroManual,
      pickedLook: function (who) { return previewLooks[who] || ''; },
      onPickLook: function (who, key) {
        if (key && key !== 'base' && !assets.hasOutfit(who, key)) return;
        if (key) previewLooks[who] = key;
        else delete previewLooks[who];
        _schedule();
      },
      onImportPack: _importArtPack,
      onPickAndImportPack: _pickAndImportArtPack,
      onClearPack: _clearArtPack
    });

    const zero = OKH.zero.createZero(hostWin, hostDoc, assets, {
      initialEnterPos: prefs.enterPos,
      onSaveEnterPos: function (pos) {
        prefs.enterPos = pos;
        _savePrefs();
      },
      onEnterTheater: function () {
        _setLayoutOff(false);
      },
      onOpenZero: _openZeroManual,
      onImportPack: _importArtPack,
      onPickAndImportPack: _pickAndImportArtPack,
      onSaveProfile: function (prof) {
        zeroState = host.writeZeroState({
          name: (prof && prof.name) || '',
          about: (prof && prof.about) || ''
        });
        host.syncProfilePrompt(zeroState);
        statusSig = '';
        _schedule();
      },
      onSaveEarly: function (flag) {
        const en = Boolean(flag);
        zeroState = host.writeZeroState({ earlyNotes: en });
        _syncZeroEarlyNotes(en);
        statusSig = '';
        _schedule();
      },
      onBegin: function (detail) {
        const prof = (detail && detail.profile) || {};
        const en = Boolean(detail && detail.earlyNotes);
        zeroState = host.writeZeroState({
          begun: true,
          name: prof.name || '',
          about: prof.about || '',
          earlyNotes: en
        });
        _syncZeroEarlyNotes(en);
        host.syncProfilePrompt(zeroState);
        prefs.layoutOff = false;
        zero.close(false);
        _applyClasses();
        statusSig = '';
        _schedule();
        const textarea = hostDoc.getElementById('send_textarea');
        if (textarea && !MOBILE_MQ.matches) textarea.focus({ preventScroll: true });
      },
      onRestore: function () {
        if (view && view.resumeModal) {
          view.resumeModal.open();
          return;
        }
        zero.close(true);
        prefs.layoutOff = false;
        _applyClasses();
        _schedule();
        host.openChatHistory();
      },
      onClose: function () {
        _applyClasses();
        _schedule();
      }
    });

    const fabLeft = hostDoc.createElement('div');
    fabLeft.id = 'okh-fab-left';
    const fabRight = hostDoc.createElement('div');
    fabRight.id = 'okh-fab-right';
    function mkFab(box, label, iconSvg, onClick) {
      const button = hostDoc.createElement('button');
      button.type = 'button';
      button.innerHTML = iconSvg + '<span>' + label + '</span>';
      button.onclick = onClick;
      box.appendChild(button);
      return button;
    }
    // 左侧收起的舞台在左侧原位恢复；退出剧场后由独立可拖动暖金怀表悬浮钮承接重返剧场
    const fab = {
      stage: mkFab(fabLeft, '展开舞台', OKH.stage.ICONS.next, function () { _setStageFolded(false); }),
      watch: mkFab(fabRight, '展开怀表', OKH.stage.ICONS.watch, function () { _setDock(true); }),
      exit: mkFab(fabRight, '退出剧场', OKH.stage.ICONS.exit, function () { _setLayoutOff(true); })
    };
    fab.exit.classList.add('okh-fab-exit');

    hostDoc.body.appendChild(stage.backdrop);
    hostDoc.body.appendChild(stage.root);
    hostDoc.body.appendChild(watch.shade);
    hostDoc.body.appendChild(watch.dock);
    hostDoc.body.appendChild(watch.pocket);
    if (watch.storyBridgeModal) hostDoc.body.appendChild(watch.storyBridgeModal);
    hostDoc.body.appendChild(stage.cutVeil);
    hostDoc.body.appendChild(fabLeft);
    hostDoc.body.appendChild(fabRight);

    const sparksBar = (OKH.extras && typeof OKH.extras.createSparksBar === 'function')
      ? OKH.extras.createSparksBar(hostWin, hostDoc, { onApplySparkFallback: _insertWaitDraft })
      : null;
    const resumeModal = _createResumeModal();
    return {
      stage: stage, watch: watch, zero: zero, resumeModal: resumeModal, sparksBar: sparksBar,
      fab: fab, fabLeft: fabLeft, fabRight: fabRight, mobileDockOpen: false
    };
  }

  function _currentStyleSig() {
    const hasR2Ava = Boolean(assets && typeof assets.hasR2Avatars === 'function' && assets.hasR2Avatars());
    const pk = assets && typeof assets.packStatus === 'function' ? assets.packStatus() : null;
    return activeRealm + '|' + (hasR2Ava ? 'r2a' : 'r1a') + '|' + (pk && pk.loaded ? '1' : '0');
  }

  function _injectStyle(force) {
    const nextSig = _currentStyleSig();
    if (!force && nextSig === appliedStyleSig && hostDoc.getElementById('okh-ui-style')) return;
    let styleEl = hostDoc.getElementById('okh-ui-style');
    if (!styleEl) {
      styleEl = hostDoc.createElement('style');
      styleEl.id = 'okh-ui-style';
      hostDoc.head.appendChild(styleEl);
    }
    styleEl.textContent = (OKH.CSS || '') + '\n' + (assets ? assets.buildDynamicCss() : '');
    appliedStyleSig = nextSig;
  }

  function _onChatClick(ev) {
    const lineEl = ev.target && ev.target.closest ? ev.target.closest('.custom-okh-line, .okh-line') : null;
    if (!lineEl) return;
    const sel = hostWin.getSelection ? hostWin.getSelection() : null;
    if (sel && String(sel).length > 0) return;
    _holdLine(lineEl);
  }

  function _onDocScroll(ev) {
    if (ev && ev.target && view && view.watch && view.watch.dock && typeof view.watch.dock.contains === 'function' && view.watch.dock.contains(ev.target)) {
      return;
    }
    _schedule();
  }

  function _onFocusIn(ev) {
    if (ev.target && ev.target.id === 'send_textarea' && MOBILE_MQ.matches) {
      hostDoc.body.classList.add('okh-typing');
    }
  }

  function _onFocusOut(ev) {
    if (ev.target && ev.target.id === 'send_textarea') {
      hostDoc.body.classList.remove('okh-typing');
    }
  }

  async function _pickAndImportArtPack(onBusy) {
    if (typeof host.pickLocalFile !== 'function') {
      return { ok: false, cancelled: false, reason: '当前环境不支持本地文件选择' };
    }
    const picked = await host.pickLocalFile({
      title: '选择离线美术图包 (.okhp)',
      extensions: ['okhp'],
      accept: '.okhp,application/octet-stream',
      asText: false
    });
    if (!picked || picked.cancelled) return { ok: false, cancelled: true };
    if (!picked.ok || !picked.buffer) {
      return { ok: false, cancelled: false, reason: (picked && picked.reason) || '未能读取所选图包文件' };
    }
    if (typeof onBusy === 'function') {
      try { onBusy(true); } catch (err) { /* ignore */ }
    }
    return _importArtPack(picked.buffer);
  }

  async function _importArtPack(rawBuffer) {
    if (!assets || typeof assets.importExternalPack !== 'function') return { ok: false, reason: '界面资源尚未就绪' };
    const res = await assets.importExternalPack(rawBuffer);
    if (res && res.ok) {
      if (activeRealm === 'r2') {
        const defs = assets.setActiveRealm('r2');
        if (defs) OKH.scene.registerDynamicScenes(defs);
      }
      _injectStyle(true);
      if (view && view.zero && typeof view.zero.syncPackState === 'function') {
        view.zero.syncPackState(assets.packStatus());
      }
      appliedSceneKey = '';
      peopleSig = '';
      statusSig = '';
      _schedule();
    }
    return res;
  }

  async function _clearArtPack() {
    previewScope = '';
    if (!assets || typeof assets.clearCachedPack !== 'function') return null;
    const st = await assets.clearCachedPack();
    _injectStyle(true);
    if (view && view.zero && typeof view.zero.syncPackState === 'function') {
      view.zero.syncPackState(st || assets.packStatus());
    }
    appliedSceneKey = '';
    peopleSig = '';
    statusSig = '';
    _schedule();
    return st;
  }

  function _activate() {
    if (active || activating) return;
    activating = true;
    const myGen = ++generation;
    host.loadAssets().then(function (bundle) {
      if (myGen !== generation) return;
      activating = false;
      // 仅在确有内嵌剧场素材包时挂载界面，避免误挂在同名纯文字旧基线卡上
      if (active || !bundle || !host.isOurCard()) return;
      assets = OKH.assets.createAssetIndex(bundle, hostWin);
      if (OKH.diaryRunner && typeof OKH.diaryRunner.createDiaryRunner === 'function') {
        diaryRunner = OKH.diaryRunner.createDiaryRunner({
          host: host,
          assets: assets,
          getRealm: function () { return activeRealm; },
          getRevealedChars: function () { return lastRevealedChars; },
          onStatusChange: function () { statusSig = ''; _schedule(); }
        });
      }
      _injectStyle(true);
      view = _buildView();
      if (typeof assets.hydrateCachedPack === 'function') {
        assets.hydrateCachedPack().then(function (hydrated) {
          if (!hydrated || myGen !== generation || !active) return;
          if (activeRealm === 'r2') {
            const defs = assets.setActiveRealm('r2');
            if (defs) OKH.scene.registerDynamicScenes(defs);
          }
          _injectStyle(true);
          if (view && view.zero && typeof view.zero.syncPackState === 'function') {
            view.zero.syncPackState(assets.packStatus());
          }
          appliedSceneKey = '';
          peopleSig = '';
          statusSig = '';
          _schedule();
        }).catch(function () {});
      }
      chatEl = hostDoc.getElementById('chat');
      if (chatEl) {
        _listen(chatEl, 'scroll', _schedule, { passive: true });
        _listen(chatEl, 'click', _onChatClick);
        observer = new hostWin.MutationObserver(_schedule);
        observer.observe(chatEl, { childList: true, subtree: true, characterData: true });
      }
      _listen(hostDoc, 'scroll', _onDocScroll, { passive: true, capture: true });
      _listen(hostWin, 'scroll', _schedule, { passive: true });
      _listen(hostWin, 'resize', function () {
        if (view && view.zero) view.zero.onResize();
        _applyClasses();
        _schedule();
      });
      _listen(hostWin, 'okh:state-updated', function () {
        peopleSig = '';
        statusSig = '';
        _schedule();
      });
      _listen(hostDoc, 'focusin', _onFocusIn);
      _listen(hostDoc, 'focusout', _onFocusOut);
      if (typeof MOBILE_MQ.addEventListener === 'function') {
        const onMqChange = function () { _applyClasses(); _schedule(); };
        MOBILE_MQ.addEventListener('change', onMqChange);
        localOffs.push(function () { MOBILE_MQ.removeEventListener('change', onMqChange); });
      }
      active = true;
      prefs.layoutOff = false;
      timelineCache = { sig: '', data: null };
      historyCache = { sig: '', data: null };
      maxRevealedNumericId = 0;
      appliedSceneKey = '';
      appliedClock = '';
      appliedEnvSig = '';
      peopleSig = '';
      statusSig = '';
      if (host.syncTurnPrefs) host.syncTurnPrefs(prefs);
      _syncZeroForCurrentChat(true);
      _applyClasses();
      host.notifyLayoutChanged();
      _schedule();
    }).catch(function () {
      if (myGen === generation) activating = false;
    });
  }

  function _deactivate() {
    generation++;
    activating = false;
    if (frameId) hostWin.cancelAnimationFrame(frameId);
    frameId = 0;
    while (localOffs.length) localOffs.pop()();
    if (observer) observer.disconnect();
    observer = null;
    if (readingEl) readingEl.classList.remove('okh-reading');
    readingEl = null;
    if (diaryRunner) { diaryRunner.stop(); diaryRunner = null; }
    host.clearTimers();
    host.clearProfilePrompt();
    if (OKH.extras && typeof OKH.extras.clearFloorWhispers === 'function') {
      OKH.extras.clearFloorWhispers(hostDoc, chatEl, whisperOpenMap);
    }
    if (view) {
      if (view.resumeModal) view.resumeModal.destroy();
      if (view.sparksBar) view.sparksBar.destroy();
      if (view.zero) view.zero.destroy();
      view.watch.destroy();
      view.stage.destroy();
      view.fabLeft.remove();
      view.fabRight.remove();
    }
    previewScope = '';
    previewLooks = Object.create(null);
    view = null;
    const styleEl = hostDoc.getElementById('okh-ui-style');
    if (styleEl) styleEl.remove();
    for (const cls of BODY_CLASSES) hostDoc.body.classList.remove(cls);
    hostDoc.body.removeAttribute('data-okh-talk');
    active = false;
    activeRealm = 'r1';
    OKH.scene.clearDynamicScenes();
    held = null;
    pinnedWho = '';
    manualSceneId = '';
    stateScene = null;
    stateStatus = null;
    timelineCache = { sig: '', data: null };
    historyCache = { sig: '', data: null };
    maxRevealedNumericId = 0;
    peopleSig = '';
    statusSig = '';
    appliedSceneKey = '';
    appliedClock = '';
    appliedEnvSig = '';
    appliedStyleSig = '';
    chatEl = null;
    host.notifyLayoutChanged();
  }

  function _evaluate(isChatSwitch, appended) {
    const ours = host.isOurCard();
    if (ours && !active) {
      _activate();
    } else if (!ours && (active || activating)) {
      _deactivate();
    } else if (ours && active) {
      if (isChatSwitch) {
        prefs.layoutOff = false;
        activeRealm = 'r1';
        OKH.scene.clearDynamicScenes();
        if (assets && typeof assets.setActiveRealm === 'function') assets.setActiveRealm('r1');
        _injectStyle(false);
        manualSceneId = '';
        stateScene = null;
        stateStatus = null;
        maxRevealedNumericId = 0;
        appliedSceneKey = '';
        appliedClock = '';
        appliedEnvSig = '';
        if (OKH.extras && typeof OKH.extras.clearFloorWhispers === 'function') {
          OKH.extras.clearFloorWhispers(hostDoc, chatEl, whisperOpenMap);
        }
        if (view) {
          if (view.resumeModal) view.resumeModal.close();
          if (view.zero) view.zero.close(true);
          if (view.sparksBar) view.sparksBar.reset();
          view.watch.resetView();
          view.stage.resetView();
        }
        if (host.syncTurnPrefs) host.syncTurnPrefs(prefs);
        _syncZeroForCurrentChat(true);
        _applyClasses();
        host.notifyLayoutChanged();
      } else {
        // 收到换版/编辑/删楼事件时将已揭示游标重置至当前视口实际阅读位置，确保被撤销分支的状态即时回退
        if (!appended) maxRevealedNumericId = 0;
        _syncZeroForCurrentChat(false);
      }
      timelineCache = { sig: '', data: null };
      historyCache = { sig: '', data: null };
      held = null;
      pinnedWho = '';
      peopleSig = '';
      statusSig = '';
      _schedule();
    }
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    while (bootTimers.length) hostWin.clearTimeout(bootTimers.pop());
    _deactivate();
    while (globalOffs.length) globalOffs.pop()();
    window.removeEventListener('pagehide', stop);
    if (hostWin !== window) hostWin.removeEventListener('pagehide', stop);
    if (hostWin.__OKH_UI__ === api) hostWin.__OKH_UI__ = null;
  }

  function setScene(nextScene) {
    stateScene = nextScene ? Object.assign({}, stateScene, nextScene) : null;
    appliedSceneKey = '';
    _schedule();
  }

  function setState(nextState) {
    stateStatus = nextState ? Object.assign({}, stateStatus, nextState) : null;
    peopleSig = '';
    statusSig = '';
    _schedule();
  }

  const api = {
    version: '1.1.0',
    stop: stop,
    setScene: setScene,
    setState: setState,
    setWhisperEnabled: _setWhisperEnabled,
    setWhisperVisible: _setWhisperVisible,
    setSparksEnabled: _setSparksEnabled,
    getTurnPrefs: function () {
      return {
        whisperEnabled: prefs.whisperEnabled !== false,
        whisperVisible: Boolean(prefs.whisperVisible === true),
        sparksEnabled: prefs.sparksEnabled !== false
      };
    },
    openZero: _openZeroManual,
    openResume: function () { if (view && view.resumeModal) view.resumeModal.open(); },
    stageResume: _stageResumeExport,
    enterTheater: function () { _setLayoutOff(false); },
    exitTheater: function () { _setLayoutOff(true); },
    importArtPack: _importArtPack,
    clearArtPack: _clearArtPack,
    getPackStatus: function () { return assets && assets.packStatus ? assets.packStatus() : null; },
    getActiveRealm: function () { return activeRealm; },
    getDiaryRunnerStatus: function () { return diaryRunner ? diaryRunner.getStatus() : null; },
    confirmDiaryConsent: function () {
      const res = diaryRunner ? diaryRunner.confirmConsentAndEnable() : { ok: false };
      if (res && res.ok) zeroState = host.writeZeroState({ earlyNotes: true });
      return res;
    },
    declineDiaryConsent: function () {
      const res = diaryRunner ? diaryRunner.declineConsent() : { ok: false };
      if (res && res.ok) zeroState = host.writeZeroState({ earlyNotes: false });
      return res;
    },
    runDiaryBatch: function (opts) { return diaryRunner ? diaryRunner.runAutoBatch(opts) : Promise.resolve({ ok: false, skipped: true, reason: 'runner_inactive' }); },
    backfillDiaryPage: function (spec, opts) { return diaryRunner ? diaryRunner.backfillSinglePage(spec, opts) : Promise.resolve({ ok: false, skipped: true, reason: 'runner_inactive' }); },
    resetDiaryCooldown: function () { return diaryRunner ? diaryRunner.resetCooldown() : null; },
    setDiaryGenerator: function (fn) { if (diaryRunner) diaryRunner.setGenerator(fn); },
    simulateBrokenImage: function (who) { return Boolean(view && view.stage && view.stage.simulateBrokenImage(who)); },
    refresh: _schedule
  };
  hostWin.__OKH_UI__ = api;
  globalOffs.push(host.on('CHAT_CHANGED', function () {
    if (diaryRunner) diaryRunner.onBranchInvalidated('chat_changed');
    hostWin.setTimeout(function () { _evaluate(true); }, 0);
  }));
  globalOffs.push(host.on('GENERATION_STARTED', function () {
    if (diaryRunner) diaryRunner.onGenerationStarted();
  }));
  for (const endEvt of ['GENERATION_ENDED', 'GENERATION_STOPPED']) {
    globalOffs.push(host.on(endEvt, function () {
      if (diaryRunner) diaryRunner.onGenerationEnded();
    }));
  }
  for (const evt of ['MESSAGE_RECEIVED', 'MESSAGE_SWIPED', 'MESSAGE_EDITED', 'MESSAGE_DELETED']) {
    globalOffs.push(host.on(evt, function () {
      if (diaryRunner) {
        if (evt === 'MESSAGE_RECEIVED') diaryRunner.onMessageReceived();
        else diaryRunner.onBranchInvalidated(evt.toLowerCase());
      }
      hostWin.setTimeout(function () { _evaluate(false, evt === 'MESSAGE_RECEIVED'); }, 0);
    }));
  }
  window.addEventListener('pagehide', stop, { once: true });
  _evaluate(false);
  // 兼容首次导入角色卡时酒馆助手沙箱早于 characterId 就绪的竞态：分段轻探确保冷导入自动入场
  for (const delayMs of [90, 320, 900]) {
    bootTimers.push(hostWin.setTimeout(function () {
      if (!active && !activating) _evaluate(false);
    }, delayMs));
  }
};
