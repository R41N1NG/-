/**
 * @module      okh_ui_mount
 * @updated     2026-12-25 00:06
 * @status      active
 * @reason      分别按 D74 阅读游标与已揭示游标读取 A03 状态覆盖层，并订阅 okh:state-updated 事件使异步变量对账后怀表即时刷新
 * @deps        OKH.host, OKH.assets, OKH.scene, OKH.parse, OKH.shot, OKH.stage, OKH.watch, OKH.zero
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
  let peopleSig = '';
  let statusSig = '';
  let appliedSceneKey = '';
  let appliedClock = '';
  let appliedEnvSig = '';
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
      coverMode: '',
      enterPos: null
    };
    try {
      const saved = JSON.parse(hostWin.localStorage.getItem(PREF_KEY) || '{}');
      const merged = Object.assign(defaults, saved);
      // 导入角色卡或首次打开对话时始终默认进入剧场，禁止跨卡沿用旧的退出状态
      merged.layoutOff = false;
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
        coverMode: prefs.coverMode,
        enterPos: prefs.enterPos
      };
      hostWin.localStorage.setItem(PREF_KEY, JSON.stringify(toStore));
    } catch (err) {
      // 存储受限时忽略
    }
  }

  function _loadBookmarks() {
    try {
      const raw = hostWin.localStorage.getItem(MARK_PREFIX + host.chatKey());
      const arr = JSON.parse(raw || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (err) {
      return [];
    }
  }

  function _saveBookmarks(list) {
    try {
      hostWin.localStorage.setItem(MARK_PREFIX + host.chatKey(), JSON.stringify(list));
    } catch (err) {
      // 存储受限时忽略
    }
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

  function _openZeroManual(initialPage) {
    if (!view || !view.zero) return;
    zeroState = host.readZeroState();
    const flags = _chatProgressFlags();
    const alreadyBegun = Boolean(zeroState.begun || flags.hasProgress);
    view.zero.open(initialPage || 'home', {
      name: zeroState.name,
      about: zeroState.about,
      earlyNotes: zeroState.earlyNotes,
      hostUserName: host.userName(),
      alreadyBegun: alreadyBegun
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
      view.zero.open('home', {
        name: zeroState.name,
        about: zeroState.about,
        earlyNotes: zeroState.earlyNotes,
        hostUserName: host.userName(),
        alreadyBegun: false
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

  function _toggleCurrentBookmark() {
    const list = _loadBookmarks();
    const pos = list.findIndex(function (item) { return String(item.mesId) === String(currentActiveMesId); });
    if (pos >= 0) {
      list.splice(pos, 1);
    } else {
      list.push({
        mesId: String(currentActiveMesId),
        place: currentActivePlace,
        stamp: currentActiveStamp,
        snippet: currentActiveSnippet
      });
    }
    _saveBookmarks(list);
    statusSig = '';
    _schedule();
  }

  function _removeBookmark(mesId) {
    const list = _loadBookmarks().filter(function (item) { return String(item.mesId) !== String(mesId); });
    _saveBookmarks(list);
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
    const rect = chatEl.getBoundingClientRect();
    const maxScroll = Math.max(0, chatEl.scrollHeight - chatEl.clientHeight);
    const delta = targetMes.getBoundingClientRect().top - (rect.top + 18);
    chatEl.scrollTop = Math.max(0, Math.min(maxScroll, chatEl.scrollTop + delta));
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

  /* ───────── 阅读位置、无污染段落文本提取与跨楼连续时间线推算 ───────── */
  const BLOCK_TAGS = {
    P: 1, DIV: 1, BLOCKQUOTE: 1, LI: 1, UL: 1, OL: 1, PRE: 1,
    H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, HR: 1, SECTION: 1, ARTICLE: 1, HEADER: 1, TR: 1
  };
  const SKIP_TAGS = {
    SCRIPT: 1, STYLE: 1, DETAILS: 1, TEMPLATE: 1, NOSCRIPT: 1,
    WAVE_PLAN: 1, WAVE_WEATHER: 1, THINK: 1, THINKING: 1, MEMORY: 1, STATUS_BAR: 1
  };

  function _shouldSkipStoryNode(el) {
    if (!el || SKIP_TAGS[el.tagName]) return true;
    if (el.hidden || el.getAttribute('aria-hidden') === 'true') return true;
    const cls = typeof el.className === 'string' ? el.className : '';
    return /(?:^|\s)(?:mes_reasoning|custom-wave_plan|custom-think|custom-thinking|custom-memory)(?:\s|$)/i.test(cls);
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

  function _mesDialogueLines(mesEl) {
    if (!mesEl || mesEl.getAttribute('is_user') === 'true' || mesEl.getAttribute('is_system') === 'true') return [];
    const box = mesEl.querySelector('.mes_text');
    if (!box) return [];
    return Array.prototype.filter.call(
      box.querySelectorAll('.custom-okh-line[data-who]'),
      function (node) {
        return node.offsetParent !== null &&
          !node.closest('details, .mes_reasoning, wave_plan, think, thinking, memory, status_bar');
      }
    );
  }

  function _readOffset(rect) {
    return Math.min(108, rect.height * 0.32);
  }

  function _currentIndex(nodes) {
    if (!nodes.length || !chatEl) return -1;
    const rect = chatEl.getBoundingClientRect();
    const maxScroll = Math.max(0, chatEl.scrollHeight - chatEl.clientHeight);
    const start = _readOffset(rect);
    const ramp = Math.min(maxScroll, Math.max(100, rect.height * 0.7));
    const ratio = ramp > 0 ? Math.max(0, Math.min(1, 1 - (maxScroll - chatEl.scrollTop) / ramp)) : 1;
    const readY = rect.top + start + ratio * (rect.height - 28 - start);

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

  /**
   * 从宿主完整内存聊天数组预推算全档场景轨迹、已揭示同伴与有效楼层集合（抵御楼层折叠插件或虚拟列表卸载早期 DOM）
   */
  function _getHistoryIndex() {
    const rawChat = host.chatList();
    if (!Array.isArray(rawChat) || !rawChat.length) return null;
    const defaultId = assets ? assets.defaultScene : 's01';
    const sig = host.scopeKey() + '|' + defaultId + '|' + rawChat.length;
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
    const lastSeenPlace = { c1: OKH.scene.getScene(defaultId).place };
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
        const hitScene = OKH.scene.detectSingleText(rawText);
        if (hitScene) {
          if (visitedScenes.indexOf(hitScene) < 0) visitedScenes.push(hitScene);
          if (hitScene !== histScene) {
            histScene = hitScene;
            histEpoch++;
            histClock = '';
          }
        }
        const clk = OKH.scene.extractClockFromText(rawText);
        if (clk) histClock = clk;
        if (!m.is_user && speakerFn) {
          const curPlaceName = OKH.scene.getScene(histScene).place;
          RAW_SPEAKER_LINE_RE.lastIndex = 0;
          let spMatch = null;
          while ((spMatch = RAW_SPEAKER_LINE_RE.exec(rawText)) !== null) {
            const code = speakerFn(spMatch[1]);
            if (code) {
              if (revealedChars.indexOf(code) < 0) revealedChars.push(code);
              lastSeenPlace[code] = curPlaceName;
            }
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
  function _getTimeline() {
    const messages = _collectMessages();
    const hist = _getHistoryIndex();
    const defaultId = assets ? assets.defaultScene : 's01';
    const sigParts = [defaultId, hist ? historyCache.sig : 'nohist'];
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
      const hitScene = OKH.scene.detectSingleText(item.txt) || (histFloor ? histFloor.sceneId : null);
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

  function _formatMvuMoney(vars) {
    if (!vars || typeof vars !== 'object') return '';
    if (typeof vars.moneyText === 'string' && vars.moneyText) return vars.moneyText;
    if (typeof vars.travel_funds === 'string' && vars.travel_funds) return vars.travel_funds;
    if (typeof vars.silver === 'number' && Number.isFinite(vars.silver)) {
      const g = Math.floor(vars.silver / 100);
      const s = Math.abs(vars.silver % 100);
      return g + ' 金 ' + String(s).padStart(2, '0') + ' 银';
    }
    if (typeof vars.gold === 'number' && Number.isFinite(vars.gold)) {
      const totalSilver = Math.round(vars.gold * 100);
      return Math.floor(totalSilver / 100) + ' 金 ' + String(totalSilver % 100).padStart(2, '0') + ' 银';
    }
    return '';
  }

  /* ───────── 统一帧渲染 ───────── */
  function _schedule() {
    if (!frameId) frameId = hostWin.requestAnimationFrame(_update);
  }

  function _update() {
    frameId = 0;
    if (!active || !view || !chatEl) return;

    const tl = _getTimeline();
    const lines = tl.allLines;
    const idx = _currentIndex(lines);
    if (held && (Math.abs(chatEl.scrollTop - held.scrollTop) > 2 || (held.line !== hostDoc.body && !held.line.isConnected))) {
      held = null;
      pinnedWho = '';
    }

    // 优先按当前视口阅读到的消息楼层定位场景与钟点，确保纯旁白换景楼或流式开头段立即切景更新怀表
    let activeMesIdx = _currentIndex(tl.messages);
    if (activeMesIdx < 0 && tl.messages.length) activeMesIdx = 0;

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

    const defaultId = assets ? assets.defaultScene : 's01';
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
    const sceneObj = OKH.scene.getScene(finalSceneId);
    const clockText = (stateScene && stateScene.time) || (activeEntry ? activeEntry.clockText : '');
    currentActiveMesId = activeEntry ? activeEntry.mesId : '0';

    // D74 双游标：readIdx 跟随当前视口阅读楼层，maxRevealedNumericId 记录本档已读到过的最远有效楼层
    const totalSnaps = tl.floorSnaps.length;
    const readIdx = activeEntry ? Math.min(Math.max(0, activeEntry.histIndex), Math.max(0, totalSnaps - 1)) : 0;
    if (totalSnaps > 0 && maxRevealedNumericId > totalSnaps - 1) {
      maxRevealedNumericId = totalSnaps - 1;
    }
    if (readIdx > maxRevealedNumericId) {
      maxRevealedNumericId = readIdx;
    }

    const revHistEntry = tl.histFloorMap && tl.histFloorMap[String(maxRevealedNumericId)];
    const revDomEntry = !revHistEntry && tl.mesEntries[Math.min(maxRevealedNumericId, Math.max(0, tl.mesEntries.length - 1))];
    const revealedCharsNow = revHistEntry ? revHistEntry.revealedUpTo
      : (revDomEntry ? revDomEntry.revealedUpTo : tl.revealedChars);
    const visitedScenesNow = revHistEntry ? revHistEntry.visitedUpTo
      : (revDomEntry ? revDomEntry.visitedUpTo : tl.visitedScenes);
    const lastSeenPlacesNow = revHistEntry ? revHistEntry.lastSeenUpTo : null;

    const mvu = Object.assign({}, host.readVars(maxRevealedNumericId) || {}, stateStatus || {});
    const mvuRead = (readIdx === maxRevealedNumericId)
      ? mvu
      : Object.assign({}, host.readVars(readIdx) || {}, stateStatus || {});
    const effectiveUserName = zeroState.name || mvu.userName || host.userName();
    const moneyText = _formatMvuMoney(mvu) || '12 金 00 银';
    const aggregated = OKH.parse.aggregateTimelineState({
      floorSnaps: tl.floorSnaps,
      sources: tl.sources,
      readIdx: readIdx,
      revealedIdx: maxRevealedNumericId,
      sceneObj: sceneObj,
      assets: assets,
      mvu: mvu,
      mvuRead: mvuRead,
      memTable: host.readMemoryTable(),
      moneyText: moneyText,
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

    const sceneKey = sceneObj.id + '|' + manualSceneId;
    const envSig = aggregated.dateText + '|' + aggregated.weatherNow;
    if (sceneKey !== appliedSceneKey || clockText !== appliedClock || envSig !== appliedEnvSig) {
      const shouldAnimate = Boolean(appliedSceneKey) && sceneObj.id !== appliedSceneKey.split('|')[0];
      const wShort = aggregated.weatherNow ? String(aggregated.weatherNow).split(/[，,；;。]/)[0].trim().slice(0, 10) : '';
      view.stage.applyScene(sceneObj, clockText, shouldAnimate && sceneKey !== appliedSceneKey, wShort);
      view.watch.syncScene(sceneObj, clockText, manualSceneId, {
        dateText: aggregated.dateText,
        weatherNow: aggregated.weatherNow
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
    view.stage.render(shot, {
      hasPrev: state.idx > 0,
      hasNext: lines.length > 0 && state.idx < lines.length - 1
    });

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
      return {
        mesId: b.mesId,
        place: b.place,
        stamp: b.stamp || '',
        snippet: b.snippet,
        missing: tl.mesEntries.length > 0 && !tl.mesIdSet.has(String(b.mesId))
      };
    });
    const isMarked = rawBookmarks.some(function (b) { return String(b.mesId) === String(currentActiveMesId); });
    if (view.zero) {
      view.zero.syncFloorBanner(chatEl, {
        displayName: effectiveUserName,
        about: zeroState.about || '',
        layoutOff: Boolean(prefs.layoutOff)
      });
    }
    const statusPayload = {
      userName: effectiveUserName,
      userBio: zeroState.about || '',
      userRank: mvu.userRank || '二阶正规冒险者',
      place: sceneObj.place,
      subPlace: aggregated.subPlace || sceneObj.place,
      dateText: aggregated.dateText,
      clockText: clockText,
      periodLabel: sceneObj.label,
      climateZone: aggregated.climateZone,
      weatherNow: aggregated.weatherNow,
      weatherForecast: aggregated.weatherForecast,
      watchState: aggregated.watchState,
      money: moneyText,
      moneyNote: mvu.moneyNote || '',
      activity: aggregated.activityText,
      todos: aggregated.todos,
      items: aggregated.items,
      coverMode: prefs.coverMode || '',
      revealedChars: revealedCharsNow,
      visitedScenes: visitedScenesNow,
      bookmarks: bookmarks,
      currentMesId: currentActiveMesId,
      currentBookmarked: isMarked
    };
    const nextStatusSig = JSON.stringify(statusPayload);
    if (nextStatusSig !== statusSig) {
      view.watch.syncStatus(statusPayload);
      statusSig = nextStatusSig;
    }
  }

  function _holdLine(lineEl) {
    const tl = _getTimeline();
    const meta = tl.lineMeta.get(lineEl);
    if (!meta || !chatEl) return;
    pinnedWho = '';
    held = { line: lineEl, shot: meta.shot, people: meta.people, scrollTop: chatEl.scrollTop };
    _schedule();
  }

  function _gotoStep(step) {
    if (!chatEl) return;
    const lines = state.lines;
    let target = state.idx + step;
    if (state.idx < 0 && step > 0) target = 0;
    const lineEl = lines[target];
    if (!lineEl) return;
    const rect = chatEl.getBoundingClientRect();
    const maxScroll = Math.max(0, chatEl.scrollHeight - chatEl.clientHeight);
    const delta = lineEl.getBoundingClientRect().top - (rect.top + _readOffset(rect));
    chatEl.scrollTop = Math.max(0, Math.min(maxScroll, chatEl.scrollTop + delta));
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
    const tl = _getTimeline();
    const baseMeta = state.idx >= 0 && state.lines[state.idx] ? tl.lineMeta.get(state.lines[state.idx]) : null;
    const baseShot = held ? held.shot : (baseMeta ? baseMeta.shot : null);
    const pose = baseShot && baseShot.poses && baseShot.poses[who] ? baseShot.poses[who] : 'daily';
    pinnedWho = who;
    held = {
      line: (state.idx >= 0 && state.lines[state.idx]) || hostDoc.body,
      shot: { slots: [who], active: who, poses: { [who]: pose }, emos: baseShot ? baseShot.emos : {} },
      people: held ? held.people : (baseMeta ? baseMeta.people : [{ who: who, emo: '', pose: pose }]),
      scrollTop: chatEl.scrollTop
    };
    if (MOBILE_MQ.matches) _setDock(false);
    _schedule();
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
      onSelectScene: _selectManualScene,
      onSelectCover: _selectCoverMode,
      onToggleBookmark: _toggleCurrentBookmark,
      onRemoveBookmark: _removeBookmark,
      onJumpBookmark: _jumpToBookmark,
      onInsertDraft: _insertWaitDraft,
      onOpenZero: _openZeroManual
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
        zeroState = host.writeZeroState({ earlyNotes: Boolean(flag) });
      },
      onBegin: function (detail) {
        const prof = (detail && detail.profile) || {};
        zeroState = host.writeZeroState({
          begun: true,
          name: prof.name || '',
          about: prof.about || '',
          earlyNotes: Boolean(detail && detail.earlyNotes)
        });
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
    hostDoc.body.appendChild(stage.cutVeil);
    hostDoc.body.appendChild(fabLeft);
    hostDoc.body.appendChild(fabRight);

    return { stage: stage, watch: watch, zero: zero, fab: fab, fabLeft: fabLeft, fabRight: fabRight, mobileDockOpen: false };
  }

  function _injectStyle() {
    let styleEl = hostDoc.getElementById('okh-ui-style');
    if (!styleEl) {
      styleEl = hostDoc.createElement('style');
      styleEl.id = 'okh-ui-style';
      hostDoc.head.appendChild(styleEl);
    }
    styleEl.textContent = (OKH.CSS || '') + '\n' + (assets ? assets.buildDynamicCss() : '');
  }

  function _onChatClick(ev) {
    const lineEl = ev.target && ev.target.closest ? ev.target.closest('.custom-okh-line') : null;
    if (!lineEl) return;
    const sel = hostWin.getSelection ? hostWin.getSelection() : null;
    if (sel && String(sel).length > 0) return;
    _holdLine(lineEl);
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

  function _activate() {
    if (active || activating) return;
    activating = true;
    const myGen = ++generation;
    host.loadAssets().then(function (bundle) {
      if (myGen !== generation) return;
      activating = false;
      // 仅在确有内嵌剧场素材包时挂载界面，避免误挂在同名纯文字旧基线卡上
      if (active || !bundle || !host.isOurCard()) return;
      assets = OKH.assets.createAssetIndex(bundle);
      _injectStyle();
      view = _buildView();
      chatEl = hostDoc.getElementById('chat');
      if (chatEl) {
        _listen(chatEl, 'scroll', _schedule, { passive: true });
        _listen(chatEl, 'click', _onChatClick);
        observer = new hostWin.MutationObserver(_schedule);
        observer.observe(chatEl, { childList: true, subtree: true, characterData: true });
      }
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
    host.clearTimers();
    host.clearProfilePrompt();
    if (view) {
      if (view.zero) view.zero.destroy();
      view.watch.destroy();
      view.stage.destroy();
      view.fabLeft.remove();
      view.fabRight.remove();
    }
    view = null;
    const styleEl = hostDoc.getElementById('okh-ui-style');
    if (styleEl) styleEl.remove();
    for (const cls of BODY_CLASSES) hostDoc.body.classList.remove(cls);
    hostDoc.body.removeAttribute('data-okh-talk');
    active = false;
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
        manualSceneId = '';
        stateScene = null;
        stateStatus = null;
        maxRevealedNumericId = 0;
        appliedSceneKey = '';
        appliedClock = '';
        appliedEnvSig = '';
        if (view) {
          if (view.zero) view.zero.close(true);
          view.watch.resetView();
          view.stage.resetView();
        }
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
    version: '0.4.0-a03',
    stop: stop,
    setScene: setScene,
    setState: setState,
    openZero: _openZeroManual,
    enterTheater: function () { _setLayoutOff(false); },
    exitTheater: function () { _setLayoutOff(true); },
    refresh: _schedule
  };
  hostWin.__OKH_UI__ = api;
  globalOffs.push(host.on('CHAT_CHANGED', function () { hostWin.setTimeout(function () { _evaluate(true); }, 0); }));
  for (const evt of ['MESSAGE_RECEIVED', 'MESSAGE_SWIPED', 'MESSAGE_EDITED', 'MESSAGE_DELETED']) {
    globalOffs.push(host.on(evt, function () { hostWin.setTimeout(function () { _evaluate(false, evt === 'MESSAGE_RECEIVED'); }, 0); }));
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
