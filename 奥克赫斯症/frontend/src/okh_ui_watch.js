/**
 * @module      okh_ui_watch
 * @updated     2026-12-24 21:50
 * @status      active
 * @reason      人物列表、详情、好感刻度统一采用已核验的关系结果
 * @deps        OKH.stage, OKH.scene, OKH.parse
 * @provides    { createWatch }
 */
OKH.watch = (function () {
  'use strict';

  function _el(doc, parent, tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  // 同一套单线纹样。动态字段始终通过 textContent 填入。
  const glyphs = {
    pin:'M12 22S4.5 14 4.5 9A7.5 7.5 0 1 1 19.5 9C19.5 14 12 22 12 22ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    air:'M3 10h12a4 4 0 1 0-4-4M2 14h18a2 2 0 0 0 1-3.7M6 18h7a2 2 0 1 1-2 2',
    heart:'M12 21 3.6 12C-2 5 7 0 12 7c5-7 14-2 8.4 5Z',
    voice:'M3 10v4m4-8v12m5-15v18m5-13v8m4-6v4',
    purse:'M8 7 6 2l6 1 6-1-2 5M7 7h10M9 7C-1 17 3 22 12 22s13-5 3-15M12 11l3 4-3 4-3-4z',
    gear:'M4 9a8 7 0 0 1 16 0v11q0 2-2 2H6q-2 0-2-2ZM4 9q8 5 16 0M9 2V1h6v1M10 12v3h4v-3M7 18h10',
    book:'M5 3h14v18H5zM8 3v18M12 3v8l2-2 2 2V3',
    notebook:'M4 3h16v18H4zM8 3v18M2 8h4m-4 8h4M11 8h6m-6 4h4',
    crystal:'M12 1l8 8-8 14L4 9zM12 1 9 9l3 14 3-14ZM4 9h16',
    watch:'M9 2h6m-3 0v3M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 8v6l4 2'
  };
  function glyph(doc, parent, key) {
    const wrap = _el(doc, parent, 'span', 'okh-glyph');
    wrap.setAttribute('aria-hidden', 'true');
    const path = Object.prototype.hasOwnProperty.call(glyphs, key) ? glyphs[key] : glyphs.gear;
    wrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';
    return wrap;
  }

  function _btn(doc, parent, cls, label, onClick) {
    const button = _el(doc, parent, 'button', cls);
    button.type = 'button';
    if (label) button.setAttribute('aria-label', label);
    button.onclick = onClick;
    return button;
  }

  function _secHead(doc, parent, title, tailText) {
    const h = _el(doc, parent, 'h3', 'okh-sec-head');
    _el(doc, h, 'span', '', title);
    _el(doc, h, 'i');
    const tail = tailText !== undefined ? _el(doc, h, 'small', '', tailText) : null;
    return { root: h, tail: tail };
  }

  function _statCard(doc, parent, label, value, subText) {
    const box = _el(doc, parent, 'div', 'okh-stat-card');
    const top = _el(doc, box, 'div', 'okh-stat-top');
    _el(doc, top, 'span', 'okh-stat-k', label);
    const valEl = _el(doc, top, 'strong', 'okh-stat-v', value);
    const subEl = subText !== undefined ? _el(doc, box, 'p', 'okh-stat-sub', subText) : null;
    return { box: box, valEl: valEl, subEl: subEl };
  }

  function _shortWeather(raw) {
    if (!raw) return '';
    return String(raw).split(/[，,；;。]/)[0].trim().slice(0, 10);
  }

  function _buildLayeredClock(doc, parent, assets) {
    const clock = _el(doc, parent, 'div', 'okh-clock');
    function addLayer(box, name) {
      const url = assets.watchLayer(name);
      if (!url) return null;
      const img = _el(doc, box, 'img', name);
      img.alt = '';
      img.decoding = 'async';
      img.src = url;
      return img;
    }
    addLayer(clock, 'shell');
    addLayer(clock, 'numbers');
    const sec = addLayer(clock, 'second');
    const hour = addLayer(clock, 'hour');
    const minute = addLayer(clock, 'minute');
    addLayer(clock, 'pin');

    const cover = _el(doc, clock, 'div', 'okh-cover');
    addLayer(cover, 'lid_front');
    const inside = _el(doc, cover, 'div', 'okh-inside');
    const picture = _el(doc, inside, 'img', 'okh-picture');
    picture.alt = '';
    addLayer(inside, 'window');
    addLayer(clock, 'hinge');

    return { clock: clock, sec: sec, hour: hour, minute: minute, picture: picture };
  }

  /**
   * @param {Window} win
   * @param {Document} doc
   * @param {Object} assets
   * @param {Object} hooks
   */
  function createWatch(win, doc, assets, hooks) {
    const ICONS = OKH.stage.ICONS;

    const shade = _btn(doc, null, 'okh-shade', '收起怀表状态栏', function () {
      if (hooks.onClose) hooks.onClose();
    });
    shade.hidden = true;

    const dock = _el(doc, null, 'aside');
    dock.id = 'okh-dock';
    dock.setAttribute('aria-label', '怀表状态栏');
    _el(doc, dock, 'div', 'okh-engraving');

    /* 顶部开盖并排手绘怀表 + 左上显眼「退出剧场」开关 + 右上收起怀表 */
    const watchArt = _el(doc, dock, 'div', 'okh-watch-art');
    const exitTheaterBtn = _btn(doc, watchArt, 'okh-exit-pill', '退出剧场，切回酒馆原版界面', function () {
      if (hooks.onToggleLayout) hooks.onToggleLayout();
    });
    exitTheaterBtn.title = '切回酒馆原版界面（保留对白美化）';
    exitTheaterBtn.innerHTML = ICONS.exit + '<span>退出剧场</span>';

    const closeBtn = _btn(doc, watchArt, 'okh-round okh-x', '收起怀表状态栏', function () {
      if (hooks.onClose) hooks.onClose();
    });
    closeBtn.title = '收起右侧怀表状态栏';
    closeBtn.innerHTML = ICONS.close;

    const smallWatchBtn = _btn(doc, watchArt, 'okh-small-watch', '放大查看怀表特写', openPocket);
    smallWatchBtn.title = '点击放大怀表';
    const smallClock = _buildLayeredClock(doc, smallWatchBtn, assets);
    const dockHourEl = _el(doc, watchArt, 'p', 'okh-hour');
    const dockAddrEl = _el(doc, watchArt, 'div', 'okh-address');

    /* 五栏状态分类导航（人物 / 自身 / 随身 / 收藏 / 时间；手记已按 D95 取消） */
    const nav = _el(doc, dock, 'nav', 'okh-tabs');
    nav.setAttribute('aria-label', '状态栏分类');
    const TAB_DEFS = [
      { key: 'people', label: '人物', icon: ICONS.pair },
      { key: 'self', label: '自身', icon: ICONS.hero },
      { key: 'bag', label: '随身', icon: ICONS.bag },
      { key: 'album', label: '收藏', icon: ICONS.album },
      { key: 'time', label: '时间', icon: ICONS.watch }
    ];
    let activeTab = 0;
    let detailWho = '';
    const tabBtns = [];
    const panes = [];

    const body = _el(doc, dock, 'div', 'okh-dock-body');
    TAB_DEFS.forEach(function (def, idx) {
      const b = _btn(doc, nav, idx === 0 ? 'on' : '', def.label, function () {
        if (idx === 0 && activeTab === 0 && detailWho) {
          detailWho = '';
          body.scrollTop = 0;
          _renderPeopleView();
          return;
        }
        switchTab(idx);
      });
      b.innerHTML = def.icon + '<span>' + def.label + '</span>';
      b.setAttribute('aria-pressed', String(idx === 0));
      tabBtns.push(b);

      const pane = _el(doc, body, 'div', 'okh-pane');
      pane.hidden = idx !== 0;
      panes.push(pane);
    });

    /* ── 栏 0：人物（在场同伴 + 已结识暂离同伴 + D75/D76 完整角色状态详情） ── */
    const panePeople = panes[0];
    const trip = _el(doc, null, 'section', 'okh-trip');
    _secHead(doc, trip, '旅途速览');
    const ledger = _el(doc, trip, 'div', 'okh-ledger');
    function shortcut(parent, key, label, tab, target) {
      const btn = _btn(doc, parent, 'okh-shortcut', '', function () {
        switchTab(tab);
        const el = target && target();
        if (el) body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top - 12;
        tabBtns[tab].focus({preventScroll:true});
      });
      const line = _el(doc, btn, 'span');
      glyph(doc, line, key);
      _el(doc, line, 'span', '', label);
      _el(doc, line, 'i').innerHTML = ICONS.next;
      return _el(doc, btn, 'strong');
    }
    const moneyValue = shortcut(ledger, 'purse', '共同旅费', 1, () => selfMoneyCard.box);
    const itemValue = shortcut(ledger, 'gear', '随身行囊', 2);
    const taskValue = shortcut(trip, 'book', '行程与约定', 1, () => selfTodoBox);
    let lastPeopleState = {
      people: [],
      activeWho: '',
      pinnedWho: '',
      revealedChars: ['c1'],
      charStates: {}
    };

    /* ── 栏 1：自身（身份阶位、时序天象、D97 共同旅费与物价参照、眼前处境与约定、D86 本局自设） ── */
    const paneSelf = panes[1];
    _secHead(doc, paneSelf, '自身状态');
    const selfRoleCard = _statCard(
      doc, paneSelf, '称呼与阶位', '你 · 二阶正规冒险者',
      '由半龙重剑宗师古兰收养长大，与义妹妮丝结伴在北境游历。'
    );
    const selfMoneyCard = _statCard(
      doc, paneSelf, '共同旅费', '12 金 00 银',
      '兄妹共用钱袋（1 金兑 100 银）· 普通双人食宿约 40 银/天'
    );
    selfMoneyCard.box.classList.add('okh-coins');
    const priceFold = _el(doc, paneSelf, 'details', 'okh-fold-card');
    const priceSum = _el(doc, priceFold, 'summary', '', '北境旅途常见物价参照');
    const priceHint = _el(doc, priceSum, 'small', '', '展开参照');
    priceFold.ontoggle = function () {
      priceHint.textContent = priceFold.open ? '收起' : '展开参照';
    };
    const priceTable = _el(doc, priceFold, 'div', 'okh-price-list');
    const guideRows = (OKH.parse && OKH.parse.PRICE_GUIDE) || [];
    for (let gIdx = 0; gIdx < guideRows.length; gIdx++) {
      const pRow = _el(doc, priceTable, 'div', 'okh-price-row');
      _el(doc, pRow, 'span', '', guideRows[gIdx].item);
      _el(doc, pRow, 'b', '', guideRows[gIdx].price);
    }

    const selfActCard = _statCard(
      doc, paneSelf, '眼前处境',
      '在霜叶谷松林空地配合妮丝调试延时留影晶片。',
      ''
    );
    const selfTodoBox = _el(doc, paneSelf, 'div', 'okh-stat-card');
    const selfTodoTop = _el(doc, selfTodoBox, 'div', 'okh-stat-top');
    _el(doc, selfTodoTop, 'span', 'okh-stat-k', '行程与约定');
    const selfTodoCount = _el(doc, selfTodoTop, 'strong', 'okh-stat-v', '1 项');
    const selfTodoList = _el(doc, selfTodoBox, 'ul', 'okh-todo-list');

    paneSelf.insertBefore(selfTodoBox, selfMoneyCard.box);
    paneSelf.insertBefore(selfActCard.box, selfTodoBox);
    const selfBioCard = _statCard(
      doc, paneSelf, '旅途自设', '沿用酒馆基础设定',
      '未额外填写补充自设；可点下方随时补充，仅作用于当前聊天。'
    );
    const selfActions = _el(doc, paneSelf, 'div', 'okh-self-actions');
    const editBioBtn = _btn(doc, selfActions, 'okh-action-btn', '修改本局自设', function () {
      if (hooks.onOpenZero) hooks.onOpenZero('profile');
    });
    editBioBtn.textContent = '修改本局自设';
    const openCoverBtn = _btn(doc, selfActions, 'okh-action-btn', '查看零楼序幕与旅途指南', function () {
      if (hooks.onOpenZero) hooks.onOpenZero('home');
    });
    openCoverBtn.textContent = '序幕与指南';

    /* ── 栏 2：随身（行囊、法器与怀表器物状态） ── */
    const paneBag = panes[2];
    const bagHead = _secHead(doc, paneBag, '随身行囊', '');
    const bagList = _el(doc, paneBag, 'div', 'okh-item-list');

    /* ── 栏 3：收藏（D82 内盖图案 + D81 沿途风景 + D80 带时地署名的段落收藏） ── */
    const paneAlbum = panes[3];
    _secHead(doc, paneAlbum, '怀表内盖', '点选更换');
    const coverPickerBox = _el(doc, paneAlbum, 'div', 'okh-cover-pickers');
    const visitedHead = _secHead(doc, paneAlbum, '沿途风景', '1 处');
    const visitedGrid = _el(doc, paneAlbum, 'div', 'okh-scene-grid');
    const markHead = _secHead(doc, paneAlbum, '旅途收藏', '0 处');
    const markToggleBtn = _btn(doc, paneAlbum, 'okh-action-btn', '收藏当前阅读楼层', function () {
      if (hooks.onToggleBookmark) hooks.onToggleBookmark();
    });
    const markList = _el(doc, paneAlbum, 'div', 'okh-mark-list');

    /* ── 栏 4：时间（天象与怀表实况 + 驻留等待草稿 + 阅读与界面设置） ── */
    const paneTime = panes[4];
    const weatherHead = _secHead(doc, paneTime, '天象与怀表', '');
    const weatherNowCard = _statCard(
      doc, paneTime, '当前天象', '初雪微风',
      '旧黄铜怀表：走针平稳 · 表盖右下缘有一道月牙旧磕痕'
    );
    const forecastGrid = _el(doc, paneTime, 'div', 'okh-forecast-grid');
    forecastGrid.hidden = true;

    const waitHead = _secHead(doc, paneTime, '驻留与等待', '');
    const waitChoices = _el(doc, paneTime, 'div', 'okh-wait-choices');
    let waitChoice = '半小时';
    let waitTarget = '12:00';
    const waitTimeInput = _el(doc, paneTime, 'input', 'okh-time-input');
    waitTimeInput.type = 'time';
    waitTimeInput.value = waitTarget;
    waitTimeInput.hidden = true;
    waitTimeInput.setAttribute('aria-label', '指定等待时刻');
    waitTimeInput.oninput = function () { waitTarget = waitTimeInput.value; };

    const waitOptionBtns = [];
    ['十分钟', '半小时', '一小时', '指定时间'].forEach(function (label) {
      const b = _btn(doc, waitChoices, label === waitChoice ? 'on' : '', label, function () {
        waitChoice = label;
        waitTimeInput.hidden = label !== '指定时间';
        waitOptionBtns.forEach(function (btnEl) {
          btnEl.classList.toggle('on', btnEl.textContent === label);
          btnEl.setAttribute('aria-pressed', String(btnEl.textContent === label));
        });
      });
      b.textContent = label;
      b.setAttribute('aria-pressed', String(label === waitChoice));
      waitOptionBtns.push(b);
    });

    const waitSendBtn = _btn(doc, paneTime, 'okh-action-btn okh-gold-btn', '填入回复输入框', function () {
      if (waitChoice === '指定时间' && !waitTimeInput.value) {
        waitTimeInput.focus();
        return;
      }
      const phrase = waitChoice === '指定时间' ? ('等到 ' + waitTarget) : ('等' + waitChoice);
      if (hooks.onInsertDraft) hooks.onInsertDraft('我打算在这里' + phrase + '。');
    });
    waitSendBtn.textContent = '写入回复草稿';
    _el(doc, paneTime, 'p', 'okh-note', '仅填入酒馆底部输入框，保留已有草稿文字，不会自动发送。');

    _secHead(doc, paneTime, '阅读与显示', '');
    const talkRow = _el(doc, paneTime, 'div', 'okh-seg-row');
    _el(doc, talkRow, 'span', 'okh-seg-label', '对白样式');
    const talkGroup = _el(doc, talkRow, 'div', 'okh-seg');
    const talkBtns = {};
    [['mini', '小头像'], ['bubble', '气泡'], ['name', '彩名']].forEach(function (pair) {
      const mode = pair[0];
      const b = _btn(doc, talkGroup, '', pair[1], function () {
        if (hooks.onTalkStyle) hooks.onTalkStyle(mode);
      });
      b.textContent = pair[1];
      talkBtns[mode] = b;
    });

    const fontRow = _el(doc, paneTime, 'div', 'okh-seg-row');
    _el(doc, fontRow, 'span', 'okh-seg-label', '正文字号');
    const fontGroup = _el(doc, fontRow, 'div', 'okh-seg');
    const fontStdBtn = _btn(doc, fontGroup, '', '标准字号', function () {
      if (hooks.onFontSize) hooks.onFontSize(false);
    });
    fontStdBtn.textContent = '标准';
    const fontBigBtn = _btn(doc, fontGroup, '', '大号字号', function () {
      if (hooks.onFontSize) hooks.onFontSize(true);
    });
    fontBigBtn.textContent = '大字';

    const previewFold = _el(doc, paneTime, 'details', 'okh-fold-opt');
    const previewSum = _el(doc, previewFold, 'summary', '', '舞台背景手动预览');
    const previewTag = _el(doc, previewSum, 'small', '', '跟随正文');
    const sceneGrid = _el(doc, previewFold, 'div', 'okh-scene-grid');
    const sceneBtns = {};
    const autoBtn = _btn(doc, sceneGrid, 'okh-scene-auto', '自动跟随正文场景', function () {
      if (hooks.onSelectScene) hooks.onSelectScene('');
    });
    autoBtn.textContent = '自动跟随正文场景';
    sceneBtns[''] = autoBtn;
    for (const sc of OKH.scene.listScenes()) {
      const cardBtn = _btn(doc, sceneGrid, 'okh-scene-card', sc.place + ' · ' + sc.label, function () {
        if (hooks.onSelectScene) hooks.onSelectScene(sc.id);
      });
      const bg = assets.sceneBg(sc.id);
      if (bg) cardBtn.style.setProperty('--okh-card-bg', 'url("' + bg + '")');
      _el(doc, cardBtn, 'b', '', sc.place);
      _el(doc, cardBtn, 'small', '', sc.label);
      sceneBtns[sc.id] = cardBtn;
    }

    const layoutOpt = _btn(doc, paneTime, 'okh-opt', '回到酒馆原版界面', function () {
      if (hooks.onToggleLayout) hooks.onToggleLayout();
    });
    _el(doc, layoutOpt, 'span', '', '回到酒馆原版界面');
    _el(doc, layoutOpt, 'small', '', '保留对白头像');

    /* ── 全屏怀表特写 ── */
    const pocket = _el(doc, null, 'div');
    pocket.id = 'okh-pocket';
    pocket.setAttribute('role', 'dialog');
    pocket.setAttribute('aria-modal', 'true');
    pocket.setAttribute('aria-label', '怀表特写');

    const pocketClose = _btn(doc, pocket, 'okh-round okh-pocket-x', '关闭怀表特写', closePocket);
    pocketClose.innerHTML = ICONS.close;

    let dragX = null;
    let swiped = false;
    const bigWatchBtn = _btn(doc, pocket, 'okh-big-watch', '点击开合表盖', function (ev) {
      if (ev.detail && swiped) {
        swiped = false;
        return;
      }
      toggleClosed();
    });
    const bigClock = _buildLayeredClock(doc, bigWatchBtn, assets);
    const pocketHourEl = _el(doc, pocket, 'p', 'okh-hour');
    const pocketAddrEl = _el(doc, pocket, 'div', 'okh-address');
    const pocketNoteEl = _el(doc, pocket, 'p', 'okh-pocket-note', '旧黄铜怀表 · 走针平稳 ｜ 表盖右下缘有一道月牙旧磕痕');

    const bar = _el(doc, pocket, 'div', 'okh-pocket-bar');
    const caseBtn = _btn(doc, bar, '', '合上表盖', toggleClosed);
    caseBtn.textContent = '合上表盖';
    const lookBtn = _btn(doc, bar, 'okh-look-inside', '切换查看内盖与表盘', function () {
      const inspect = pocket.classList.toggle('inspect');
      lookBtn.textContent = inspect ? '看表盘' : '看内盖';
    });
    lookBtn.textContent = '看内盖';
    const listenBtn = _btn(doc, bar, '', '听走针', toggleSound);
    listenBtn.textContent = '听走针';
    listenBtn.setAttribute('aria-pressed', 'false');

    bigWatchBtn.onpointerdown = function (ev) { dragX = ev.clientX; swiped = false; };
    bigWatchBtn.onpointercancel = function () { dragX = null; };
    bigWatchBtn.onpointerup = function (ev) {
      const isNarrow = !bigWatchBtn.classList.contains('closed') && win.matchMedia('(max-aspect-ratio: 11/10)').matches;
      if (isNarrow && dragX !== null && Math.abs(ev.clientX - dragX) > 34) {
        swiped = true;
        if ((ev.clientX > dragX) !== pocket.classList.contains('inspect')) lookBtn.click();
      }
      dragX = null;
    };

    let secTimer = 0;
    let openDelay = 0;
    let audio = null;
    let tickFlip = false;
    let currentSceneInlayUrl = '';
    let customCoverMode = '';

    function switchTab(idx) {
      activeTab = (idx >= 0 && idx < TAB_DEFS.length) ? idx : 0;
      tabBtns.forEach(function (b, i) { b.classList.toggle('on', i === activeTab); b.setAttribute('aria-pressed', String(i === activeTab)); });
      panes.forEach(function (p, i) { p.hidden = i !== activeTab; });
      body.scrollTop = 0;
    }

    function _applyInlayUrl() {
      let url = currentSceneInlayUrl;
      if (customCoverMode) {
        if (customCoverMode.indexOf('char:') === 0) {
          const code = customCoverMode.slice(5);
          url = assets.avatar(code, '') || url;
        } else if (customCoverMode.indexOf('scene:') === 0) {
          const sc = OKH.scene.getScene(customCoverMode.slice(6));
          url = assets.inlay(sc.inlay) || url;
        }
      }
      for (const target of [smallClock, bigClock]) {
        if (target.picture && url) target.picture.src = url;
      }
    }

    function _applyDialHands(clockText) {
      const match = /^(\d{1,2}):(\d{2})/.exec(String(clockText || '09:15'));
      if (!match) return;
      const hr = Number(match[1]);
      const mi = Number(match[2]);
      const hDeg = 'rotate(' + (((hr % 12) + mi / 60) * 30).toFixed(2) + 'deg)';
      const mDeg = 'rotate(' + (mi * 6).toFixed(2) + 'deg)';
      for (const target of [smallClock, bigClock]) {
        if (target.hour) target.hour.style.transform = hDeg;
        if (target.minute) target.minute.style.transform = mDeg;
      }
    }

    function syncScene(sceneObj, clockText, manualSceneId, envMeta) {
      if (!sceneObj) return;
      const meta = envMeta || {};
      _applyDialHands(clockText || sceneObj.dialTime);
      // 有明确数字钟点时大字显示钟点；无钟点时显示场景时段名（如“初雪上午”），避免上下行重复“初雪”
      const displayHour = clockText || sceneObj.label || sceneObj.period;
      const addrParts = [];
      if (meta.dateText) addrParts.push(meta.dateText);
      addrParts.push(sceneObj.place);
      const wShort = _shortWeather(meta.weatherNow || sceneObj.weather || sceneObj.period);
      if (wShort && addrParts.indexOf(wShort) < 0) addrParts.push(wShort);
      const displayAddr = addrParts.join(' · ');

      dockHourEl.textContent = displayHour;
      pocketHourEl.textContent = displayHour;
      dockAddrEl.replaceChildren();
      if (meta.dateText) _el(doc, dockAddrEl, 'span', '', meta.dateText);
      function addressPart(icon, text) {
        if (!text) return;
        const part = _el(doc, dockAddrEl, 'span');
        glyph(doc, part, icon);
        _el(doc, part, 'span', '', text);
      }
      addressPart('pin', sceneObj.place);
      if (wShort && wShort !== sceneObj.place && wShort !== displayHour) addressPart('air', wShort);
      pocketAddrEl.textContent = displayAddr;
      if (waitHead.tail) waitHead.tail.textContent = clockText ? ('当前 ' + clockText) : sceneObj.place;

      currentSceneInlayUrl = assets.inlay(sceneObj.inlay);
      _applyInlayUrl();

      const tileUrl = assets.tile(sceneObj.tile);
      doc.documentElement.style.setProperty('--okh-tile', tileUrl ? 'url("' + tileUrl + '")' : 'none');

      const chosen = manualSceneId || '';
      previewTag.textContent = chosen ? '手动预览' : '跟随正文';
      for (const key in sceneBtns) {
        sceneBtns[key].classList.toggle('on', key === chosen || (!chosen && key === sceneObj.id));
      }
      if (!chosen && sceneBtns['']) sceneBtns[''].classList.add('on');
    }

    function _charSnapshotOf(who) {
      const info = assets.info(who);
      const st = (lastPeopleState.charStates && lastPeopleState.charStates[who]) || null;
      if (st) return st;
      const initBond = info.initBond !== undefined ? info.initBond : 60;
      return {
        bond: initBond,
        stage: assets.stageLabel ? assets.stageLabel(who, initBond) : '同行相伴',
        outfit: info.outfit || '旅途常服',
        gear: info.gear || '',
        vitalLabel: info.vitalLabel || '身心状态',
        vitalState: info.vitalState || '状态完好',
        vitalDesc: info.vitalDesc || '气息平稳如常。',
        knownLoc: '',
        todos: [],
        records: Array.isArray(info.initRecords) ? info.initRecords : []
      };
    }

    function _displayBond(who, snap) {
      const over = who === 'c1' && snap.confirmed === true && snap.over === true && snap.bond > 100;
      const value = over ? snap.bond : Math.min(100, snap.bond);
      return { over, value, label: over ? value + '/' + 100 : String(value) };
    }

    function _renderPersonRow(listBox, who, presentItem, activeWho, pinnedWho) {
      const info = assets.info(who);
      const snap = _charSnapshotOf(who);
      const isPresent = Boolean(presentItem);
      const row = _btn(doc, listBox, 'okh-person' + (isPresent ? '' : ' okh-person-away'), '查看' + info.name + '的详细状态', function () {
        body.scrollTop = 0;
        detailWho = who;
        _renderPeopleView();
      });
      row.style.setProperty('--okh-who', info.color);
      row.classList.toggle('speaking', isPresent && who === activeWho);
      row.classList.toggle('pinned', isPresent && who === pinnedWho);

      const face = _el(doc, row, 'span', 'okh-face');
      const avaUrl = assets.avatar(who, isPresent ? presentItem.emo : '');
      if (avaUrl) face.style.backgroundImage = 'url("' + avaUrl + '")';

      const meta = _el(doc, row, 'span', 'okh-person-meta');
      const titleLine = _el(doc, meta, 'span', 'okh-person-line');
      const nameGroup = _el(doc, titleLine, 'span', 'okh-person-name');
      _el(doc, nameGroup, 'b', '', info.name);
      if (isPresent && who === activeWho) {
        const tag = _el(doc, nameGroup, 'span', 'okh-speaking');
        glyph(doc, tag, 'voice');
        _el(doc, tag, 'span', '', '发言中');
      } else if (isPresent && who === pinnedWho) {
        _el(doc, nameGroup, 'span', 'okh-speaking', '已固定');
      }
      const bond = _displayBond(who, snap);
      const badge = _el(doc, titleLine, 'span', 'okh-bond-pill' + (bond.over ? ' is-over' : ''));
      glyph(doc, badge, 'heart');
      _el(doc, badge, 'span', '', bond.label);
      badge.title = '好感 ' + bond.label;
      _el(doc, meta, 'small', 'okh-rank', [info.rank, snap.stage].filter(Boolean).join(' · '));

      let subDesc = '';
      if (isPresent) {
        const mood = assets.emoName(who, presentItem.emo);
        const act = presentItem.note || assets.poseAction(who, presentItem.pose) || (who === activeWho ? '正在开口说话' : '同场在侧');
        subDesc = mood ? (mood + ' · ' + act) : act;
      } else {
        subDesc = snap.knownLoc ? ('暂不在场 · ' + snap.knownLoc) : '暂不在眼前';
      }
      _el(doc, meta, 'em', '', subDesc);
      row.setAttribute('aria-label', [row.getAttribute('aria-label'), nameGroup.querySelector('.okh-speaking')?.textContent, info.rank, snap.stage, badge.title, subDesc].filter(Boolean).join('，'));

      const arrow = _el(doc, row, 'span', 'okh-chevron');
      arrow.innerHTML = ICONS.next;
    }

    function _renderPersonDetail(who, presentItem, activeWho, pinnedWho) {
      const info = assets.info(who);
      const snap = _charSnapshotOf(who);
      const isPresent = Boolean(presentItem);

      const backBtn = _btn(doc, panePeople, 'okh-back-btn', '返回人物列表', function () {
        detailWho = '';
        body.scrollTop = 0;
        _renderPeopleView();
      });
      backBtn.innerHTML = ICONS.prev + '<span>人物列表</span>';

      /* 1. 顶部人物铭牌 */
      const profile = _el(doc, panePeople, 'div', 'okh-profile');
      profile.style.setProperty('--okh-who', info.color);
      const pic = _el(doc, profile, 'span', 'okh-profile-pic');
      const avaUrl = assets.avatar(who, isPresent ? presentItem.emo : '');
      if (avaUrl) pic.style.backgroundImage = 'url("' + avaUrl + '")';
      const titleBox = _el(doc, profile, 'div', 'okh-profile-title');
      const nameRow = _el(doc, titleBox, 'div', 'okh-profile-headline');
      _el(doc, nameRow, 'b', '', info.name);
      const presenceTag = _el(doc, nameRow, 'small', 'okh-presence-tag' + (isPresent ? ' on' : ''),
        isPresent ? (who === activeWho ? '正在发言' : '同场在侧') : '暂不在场');
      presenceTag.setAttribute('aria-label', '在场状态');
      _el(doc, titleBox, 'span', '', info.rank);
      const subBio = (info.fullName && info.fullName !== info.name ? (info.fullName + ' · ') : '') + (info.figure || '');
      if (subBio) _el(doc, titleBox, 'em', 'okh-profile-fig', subBio);

      /* 2. 关系阶段与好感刻度卡（遵循 D11/D29/D75：展示明确好感数值与进度条，不设上限分母或预留槽位提示） */
      const bond = _displayBond(who, snap);
      const isOver = bond.over;
      const bondCard = _el(doc, panePeople, 'div', 'okh-stat-card okh-bond-card' + (isOver ? ' is-over' : ''));
      const bondTop = _el(doc, bondCard, 'div', 'okh-stat-top');
      _el(doc, bondTop, 'span', 'okh-stat-k', info.relation || '同行伙伴');
      const bondRight = _el(doc, bondTop, 'span', 'okh-bond-head');
      _el(doc, bondRight, 'em', 'okh-stage-chip' + (isOver ? ' is-over' : ''), snap.stage);
      _el(doc, bondRight, 'strong', 'okh-stat-v', '好感 ' + bond.label);
      const track = _el(doc, bondCard, 'div', 'okh-bond-track');
      const fill = _el(doc, track, 'div', 'okh-bond-fill' + (isOver ? ' is-over' : ''));
      const pct = Math.max(0, Math.min(100, bond.value));
      fill.style.width = pct + '%';

      /* 3. 眼前神态、当场动作与公开约定（遵循 D75：仅展示可见姿态与已公开约定，不偷看未说出口的心机） */
      if (isPresent) {
        const actionDesc = presentItem.note || assets.poseAction(who, presentItem.pose) || '在一旁留意着这边的动静。';
        const moodLabel = assets.emoName(who, presentItem.emo) || '神色自然';
        const actCard = _statCard(doc, panePeople, '眼前神态', moodLabel, actionDesc);
        if (snap.todos && snap.todos.length) {
          const todoLine = _el(doc, actCard.box, 'p', 'okh-stat-extra', '近期约定：' + snap.todos.join('；'));
          todoLine.setAttribute('aria-label', '角色公开约定');
        }
      } else {
        const locDesc = snap.knownLoc
          ? ((snap.knownLoc.indexOf('上次') === 0 ? snap.knownLoc : ('上次已知位置：' + snap.knownLoc)) + '。')
          : '眼下未与你在同一处行动。';
        const awayCard = _statCard(doc, panePeople, '当前动向', '暂不在眼前', locDesc);
        if (snap.todos && snap.todos.length) {
          _el(doc, awayCard.box, 'p', 'okh-stat-extra', '近期约定：' + snap.todos.join('；'));
        }
      }

      /* 4. 魔力 / 体能与生理体感卡（遵循 D76：反映客观常态与当场体感或实测记录） */
      _statCard(doc, panePeople, snap.vitalLabel, snap.vitalState, snap.vitalDesc);

      /* 5. 当前着装与随身佩具（对齐 W02 画包真源与随楼换装） */
      const outfitCard = _statCard(doc, panePeople, '当前着装', '随身装束', snap.outfit);
      if (snap.gear) {
        _el(doc, outfitCard.box, 'p', 'okh-stat-extra', '随身佩具：' + snap.gear);
      }

      /* 6. 私人记录可展开翻阅抽屉（对齐 D66/D69） */
      const recList = Array.isArray(snap.records) ? snap.records : [];
      const recFold = _el(doc, panePeople, 'details', 'okh-fold-card okh-record-fold');
      recFold.open = shownRecords.has(who);
      recFold.ontoggle = function () {
        if (!recFold.isConnected) return;
        if (recFold.open) shownRecords.add(who);
        else shownRecords.delete(who);
      };
      const recSum = _el(doc, recFold, 'summary');
      _el(doc, recSum, 'span', 'okh-stat-k', '私人记录');
      _el(doc, recSum, 'strong', 'okh-stat-v', (info.recordTitle || '随身手札') + (recList.length ? (' · ' + recList.length + ' 则') : ''));
      const recBody = _el(doc, recFold, 'div', 'okh-record-list');
      if (recList.length) {
        for (let rIdx = 0; rIdx < recList.length; rIdx++) {
          _el(doc, recBody, 'p', 'okh-record-entry', recList[rIdx]);
        }
      } else {
        _el(doc, recBody, 'p', 'okh-stat-sub', '由本人随身收着，翻开展示或读到新页后在此重温。');
      }

      if (isPresent) {
        const isPinned = pinnedWho === who;
        const pinBtn = _btn(doc, panePeople, 'okh-action-btn', '切换舞台立绘', function () {
          if (hooks.onPick) hooks.onPick(who);
        });
        pinBtn.textContent = isPinned ? '恢复舞台跟随正文对白' : ('在舞台查看' + info.name + '的立绘');
      }
    }

    function _renderPeopleView() {
      panePeople.replaceChildren();
      const people = lastPeopleState.people || [];
      const activeWho = lastPeopleState.activeWho;
      const pinnedWho = lastPeopleState.pinnedWho;
      const revealed = Array.isArray(lastPeopleState.revealedChars) && lastPeopleState.revealedChars.length
        ? lastPeopleState.revealedChars
        : ['c1'];
      const presentMap = Object.create(null);
      for (let i = 0; i < people.length; i++) presentMap[people[i].who] = people[i];

      if (detailWho) {
        if (presentMap[detailWho] || revealed.indexOf(detailWho) >= 0) {
          _renderPersonDetail(detailWho, presentMap[detailWho] || null, activeWho, pinnedWho);
          return;
        }
        detailWho = '';
      }

      _secHead(doc, panePeople, '在场人物', people.length + ' 人');
      const list = _el(doc, panePeople, 'div', 'okh-people');
      if (!people.length) {
        _el(doc, list, 'p', 'okh-empty-tip', '这一处暂时只有你一人，或尚未有人现身交谈。');
      } else {
        for (let pIdx = 0; pIdx < people.length; pIdx++) {
          _renderPersonRow(list, people[pIdx].who, people[pIdx], activeWho, pinnedWho);
        }
      }

      panePeople.appendChild(trip);
      const awayCodes = revealed.filter(function (code) { return !presentMap[code]; });
      if (awayCodes.length) {
        _secHead(doc, panePeople, '已结识同伴', awayCodes.length + ' 人暂离');
        const awayList = _el(doc, panePeople, 'div', 'okh-people okh-people-away');
        for (let aIdx = 0; aIdx < awayCodes.length; aIdx++) {
          _renderPersonRow(awayList, awayCodes[aIdx], null, activeWho, pinnedWho);
        }
      }
    }

    function renderPeople(people, activeWho, pinnedWho, extra) {
      const ext = extra || {};
      lastPeopleState = {
        people: people || [],
        activeWho: activeWho || '',
        pinnedWho: pinnedWho || '',
        revealedChars: ext.revealedChars || ['c1'],
        charStates: ext.charStates || {}
      };
      _renderPeopleView();
    }

    /**
     * 刷新自身、随身、收藏与天象四栏的状态数据（多源汇总：MVU 变量 > 记忆/状态台账 > 第一幕真源基准）
     */
    function syncStatus(status) {
      if (!status) return;
      selfRoleCard.valEl.textContent = (status.userName || '你') + ' · ' + (status.userRank || '二阶正规冒险者');

      selfMoneyCard.valEl.textContent = status.money || '12 金 00 银';
      if (selfMoneyCard.subEl) {
        selfMoneyCard.subEl.textContent = status.moneyNote || '兄妹共用钱袋（1 金兑 100 银）· 普通双人食宿约 40 银/天';
      }

      selfActCard.valEl.textContent = status.subPlace || status.place || '当前现场';
      if (selfActCard.subEl) {
        selfActCard.subEl.textContent = status.activity || '在霜叶谷松林空地配合妮丝调试延时留影晶片。';
      }

      const todos = Array.isArray(status.todos) && status.todos.length
        ? status.todos
        : ['在霜叶谷协助妮丝完成延时留影术试拍'];
      selfTodoCount.textContent = todos.length + ' 项';
      selfTodoList.replaceChildren();
      for (let tIdx = 0; tIdx < todos.length; tIdx++) {
        _el(doc, selfTodoList, 'li', '', todos[tIdx]);
      }

      const hasBio = Boolean(status.userBio && String(status.userBio).trim());
      selfBioCard.valEl.textContent = hasBio ? '已记录本局自设' : '沿用酒馆基础设定';
      if (selfBioCard.subEl) {
        selfBioCard.subEl.textContent = hasBio
          ? String(status.userBio).trim()
          : '未额外填写补充自设；可点下方随时补充，仅作用于当前聊天。';
      }

      /* 随身行囊 */
      const fallbackItems = (OKH.parse && OKH.parse.DEFAULT_ITEMS) || [];
      const items = Array.isArray(status.items) && status.items.length ? status.items : fallbackItems;
      moneyValue.textContent = selfMoneyCard.valEl.textContent;
      itemValue.textContent = items.length + ' 项';
      taskValue.textContent = todos[0] + (todos.length > 1 ? '　等 ' + todos.length + ' 项' : '');
      if (bagHead.tail) bagHead.tail.textContent = items.length + ' 项' + (items.some(it => it.desc) ? ' · 点开查看' : '');
      const expanded = new Set(Array.from(bagList.querySelectorAll('details[open]'), el => el.dataset.item));
      bagList.replaceChildren();
      for (const it of items) {
        const card = _el(doc, bagList, it.desc ? 'details' : 'div', 'okh-item-card');
        const top = _el(doc, card, it.desc ? 'summary' : 'div', 'okh-item-top');
        const key = it.key || it.name || '';
        card.dataset.item = key;
        glyph(doc, top, key);
        const desc = _el(doc, top, 'span', 'okh-thing');
        _el(doc, desc, 'b', '', it.name || String(it));
        const tagsBox = _el(doc, desc, 'span', 'okh-item-tags');
        if (it.holder) _el(doc, tagsBox, 'em', 'okh-item-holder', it.holder);
        const badgeText = it.state || it.kind || '';
        if (badgeText) _el(doc, tagsBox, 'small', '', badgeText);
        if (it.desc) {
          _el(doc, top, 'span', 'okh-chevron').innerHTML = ICONS.next;
          _el(doc, card, 'p', '', it.desc);
          card.open = expanded.has(key);
        }
      }

      /* 时间栏天象与怀表实况 */
      const wState = status.watchState || '走针平稳';
      if (weatherHead.tail) weatherHead.tail.textContent = wState;
      weatherNowCard.valEl.textContent = status.weatherNow || '初雪微风';
      if (weatherNowCard.subEl) {
        const zonePrefix = status.climateZone ? ('气候区：' + status.climateZone + ' · ') : '';
        weatherNowCard.subEl.textContent = zonePrefix + '旧黄铜怀表的表盖右下缘有一道月牙旧磕痕。';
      }
      pocketNoteEl.textContent = '旧黄铜怀表 · ' + wState + ' ｜ 表盖右下缘有一道月牙旧磕痕';

      const fc = status.weatherForecast;
      forecastGrid.replaceChildren();
      if (fc && (fc.tomorrow || fc.dayAfter || fc.thirdDay)) {
        forecastGrid.hidden = false;
        [['明天', fc.tomorrow], ['后天', fc.dayAfter], ['大后天', fc.thirdDay]].forEach(function (pair) {
          if (!pair[1]) return;
          const cell = _el(doc, forecastGrid, 'div', 'okh-forecast-cell');
          _el(doc, cell, 'small', '', pair[0]);
          _el(doc, cell, 'b', '', pair[1]);
        });
      } else {
        forecastGrid.hidden = true;
      }

      /* 怀表内盖装饰选择器：随地点 + 已露面角色头像（防跨档泄密） */
      const revealedChars = Array.isArray(status.revealedChars) && status.revealedChars.length ? status.revealedChars : ['c1'];
      const visitedIds = Array.isArray(status.visitedScenes) && status.visitedScenes.length ? status.visitedScenes : ['s01'];
      let nextCover = status.coverMode || '';
      if (nextCover.indexOf('char:') === 0 && revealedChars.indexOf(nextCover.slice(5)) < 0) {
        nextCover = '';
      } else if (nextCover.indexOf('scene:') === 0 && visitedIds.indexOf(nextCover.slice(6)) < 0) {
        nextCover = '';
      }
      customCoverMode = nextCover;

      coverPickerBox.replaceChildren();
      const coverChoices = [{ key: '', label: '随地点', avatar: currentSceneInlayUrl }];
      for (const who of revealedChars) {
        const info = assets.info(who);
        coverChoices.push({ key: 'char:' + who, label: info.name, avatar: assets.avatar(who, '') });
      }
      coverChoices.forEach(function (choice) {
        const pill = _btn(doc, coverPickerBox, 'okh-cover-pill', '内盖设为' + choice.label, function () {
          if (hooks.onSelectCover) hooks.onSelectCover(choice.key);
        });
        pill.classList.toggle('on', customCoverMode === choice.key);
        const dot = _el(doc, pill, 'span', 'okh-cover-dot');
        if (choice.avatar) dot.style.backgroundImage = 'url("' + choice.avatar + '")';
        _el(doc, pill, 'small', '', choice.label);
      });
      _applyInlayUrl();

      /* 沿途风景（D81：仅列出本档实际已到访过的场景） */
      if (visitedHead.tail) visitedHead.tail.textContent = visitedIds.length + ' 处';
      visitedGrid.replaceChildren();
      visitedIds.forEach(function (sid) {
        const sc = OKH.scene.getScene(sid);
        const key = 'scene:' + sc.id;
        const cardBtn = _btn(doc, visitedGrid, 'okh-scene-card', sc.place + '（点击设为怀表内盖）', function () {
          if (hooks.onSelectCover) hooks.onSelectCover(customCoverMode === key ? '' : key);
        });
        cardBtn.classList.toggle('on', customCoverMode === key);
        const bg = assets.sceneBg(sc.id);
        if (bg) cardBtn.style.setProperty('--okh-card-bg', 'url("' + bg + '")');
        _el(doc, cardBtn, 'b', '', sc.place);
        _el(doc, cardBtn, 'small', '', customCoverMode === key ? '已设为内盖' : sc.label);
      });

      /* 旅途段落收藏（附带 D80 日期时刻与同场伙伴署名） */
      const bookmarks = Array.isArray(status.bookmarks) ? status.bookmarks : [];
      if (markHead.tail) markHead.tail.textContent = bookmarks.length + ' 处';
      markToggleBtn.textContent = status.currentBookmarked
        ? ('取消收藏当前楼层（#' + status.currentMesId + '）')
        : ('收藏当前阅读楼层（#' + status.currentMesId + '）');
      markList.replaceChildren();
      if (!bookmarks.length) {
        _el(doc, markList, 'p', 'okh-note', '收藏喜欢的楼层后，将连同当时的时地与同场伙伴一并记下，方便一键跳回重读。');
      } else {
        bookmarks.forEach(function (bm) {
          const itemBox = _el(doc, markList, 'div', 'okh-mark-item' + (bm.missing ? ' okh-mark-missing' : ''));
          const row = _btn(doc, itemBox, 'okh-mark-row', '跳回 #' + bm.mesId, function () {
            if (!bm.missing && hooks.onJumpBookmark) hooks.onJumpBookmark(bm.mesId);
          });
          row.disabled = Boolean(bm.missing);
          const headText = '#' + bm.mesId + '　' + (bm.place || '旅途记录') + (bm.missing ? '（不在当前视图）' : '');
          _el(doc, row, 'b', '', headText);
          if (bm.stamp) _el(doc, row, 'em', 'okh-mark-stamp', bm.stamp);
          _el(doc, row, 'small', '', bm.snippet || '');

          const delBtn = _btn(doc, itemBox, 'okh-mark-del', '移除书签 #' + bm.mesId, function () {
            if (hooks.onRemoveBookmark) hooks.onRemoveBookmark(bm.mesId);
          });
          delBtn.title = '移除该条收藏';
          delBtn.innerHTML = ICONS.close;
        });
      }
    }

    function setCustomWatchOverride(opts) {
      if (!opts) return;
      if (opts.time) {
        _applyDialHands(opts.time);
        dockHourEl.textContent = opts.time;
        pocketHourEl.textContent = opts.time;
      }
      if (opts.inlay) {
        currentSceneInlayUrl = assets.inlay(opts.inlay) || opts.inlay;
        _applyInlayUrl();
      }
    }

    function syncPrefs(prefs) {
      const style = (prefs && prefs.talkStyle) || 'mini';
      for (const key in talkBtns) talkBtns[key].classList.toggle('on', key === style);
      const isLarge = Boolean(prefs && prefs.largeFont);
      fontStdBtn.classList.toggle('on', !isLarge);
      fontBigBtn.classList.toggle('on', isLarge);
    }

    function setClosed(closed) {
      pocket.classList.remove('inspect');
      lookBtn.textContent = '看内盖';
      bigWatchBtn.classList.toggle('closed', closed);
      caseBtn.textContent = closed ? '打开表盖' : '合上表盖';
    }

    function toggleClosed() {
      setClosed(!bigWatchBtn.classList.contains('closed'));
    }

    function _tickPocketSound() {
      if (!audio || doc.hidden) return;
      tickFlip = !tickFlip;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'triangle';
      osc.frequency.value = tickFlip ? 2510 : 1940;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.052, now + 0.001);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      osc.connect(gain).connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    }

    function toggleSound() {
      if (audio) {
        stopSound();
        return;
      }
      try {
        const AudioCtor = win.AudioContext || win.webkitAudioContext;
        audio = new AudioCtor();
        audio.resume();
        listenBtn.setAttribute('aria-pressed', 'true');
        listenBtn.textContent = '静音';
        _tickPocketSound();
      } catch (err) {
        audio = null;
        listenBtn.textContent = '声音不可用';
      }
    }

    function stopSound() {
      if (audio) audio.close().catch(function () {});
      audio = null;
      listenBtn.setAttribute('aria-pressed', 'false');
      listenBtn.textContent = '听走针';
    }

    function openPocket() {
      win.clearTimeout(openDelay);
      setClosed(true);
      pocket.classList.add('open');
      win.clearInterval(secTimer);
      secTimer = win.setInterval(_tickPocketSound, 500);
      openDelay = win.setTimeout(function () { setClosed(false); }, 180);
      pocketClose.focus({ preventScroll: true });
    }

    function closePocket() {
      win.clearTimeout(openDelay);
      win.clearInterval(secTimer);
      secTimer = 0;
      stopSound();
      pocket.classList.remove('open', 'inspect');
    }

    function _onKeyDown(ev) {
      if (ev.key === 'Escape' && pocket.classList.contains('open')) {
        ev.stopPropagation();
        closePocket();
      }
    }

    pocket.addEventListener('click', function (ev) {
      if (ev.target === pocket) closePocket();
    });
    doc.addEventListener('keydown', _onKeyDown, true);

    const shownRecords = new Set();
    function resetView() {
      shownRecords.clear();
      bagList.querySelectorAll('details').forEach(el => { el.open = false; });
      detailWho = '';
      closePocket();
      switchTab(0);
    }

    function destroy() {
      closePocket();
      doc.removeEventListener('keydown', _onKeyDown, true);
      shade.remove();
      dock.remove();
      pocket.remove();
    }

    return {
      shade: shade,
      dock: dock,
      pocket: pocket,
      switchTab: switchTab,
      syncScene: syncScene,
      syncStatus: syncStatus,
      setCustomWatchOverride: setCustomWatchOverride,
      syncPrefs: syncPrefs,
      renderPeople: renderPeople,
      openPocket: openPocket,
      closePocket: closePocket,
      resetView: resetView,
      destroy: destroy
    };
  }

  return { createWatch: createWatch };
})();
