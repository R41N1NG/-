/**
 * @module      okh_ui_watch
 * @updated     2026-12-26 00:35
 * @status      active
 * @reason      1.1.0 R25 怀表界面升级：拆分后台心声锚定与前台显隐双开关、可选起笔灵感开关、故事流转交互卡、D81 沿途风景夹入与 D14/D99 历练亲近笔记
 * @deps        OKH.stage, OKH.scene, OKH.parse, OKH.extras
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
    const keyEl = _el(doc, top, 'span', 'okh-stat-k', label);
    const valEl = _el(doc, top, 'strong', 'okh-stat-v', value);
    const subEl = subText !== undefined ? _el(doc, box, 'p', 'okh-stat-sub', subText) : null;
    return { box: box, keyEl: keyEl, valEl: valEl, subEl: subEl };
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
      img.onerror = function () { img.classList.add('is-broken'); };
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
    picture.onerror = function () { picture.classList.add('is-broken'); };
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
      _el(doc, line, 'span', 'okh-shortcut-lbl', label);
      _el(doc, line, 'i').innerHTML = ICONS.next;
      return _el(doc, btn, 'strong');
    }
    const moneyShortcutWrap = _el(doc, ledger, 'div', 'okh-shortcut-slot');
    const moneyValue = shortcut(moneyShortcutWrap, 'purse', '共同旅费', 1, () => selfMoneyCard.box);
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
    const selfMoneyDeltaEl = _el(doc, selfMoneyCard.box, 'p', 'okh-money-delta');
    selfMoneyDeltaEl.hidden = true;
    const selfSpecialFundsBox = _el(doc, selfMoneyCard.box, 'div', 'okh-special-funds');
    selfSpecialFundsBox.hidden = true;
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
    const selfAdvBox = _el(doc, paneSelf, 'div', 'okh-stat-card okh-adv-card');
    selfAdvBox.hidden = true;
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

    /* ── 栏 3：收藏（D82 内盖图案 + D81 沿途风景 + D71 记忆与约定校准 + D80/D22 段落收藏） ── */
    const paneAlbum = panes[3];
    _secHead(doc, paneAlbum, '怀表内盖', '点选更换');
    const coverPickerBox = _el(doc, paneAlbum, 'div', 'okh-cover-pickers');
    const visitedHead = _secHead(doc, paneAlbum, '沿途风景', '1 处');
    const visitedGrid = _el(doc, paneAlbum, 'div', 'okh-scene-grid');

    /* D71 本局已揭示记忆回看、修改与无原楼补录校准抽屉（零额外请求、零未揭露剧情暗示） */
    const memFold = _el(doc, paneAlbum, 'details', 'okh-fold-card okh-mem-fold');
    const memSum = _el(doc, memFold, 'summary');
    _el(doc, memSum, 'span', 'okh-stat-k', '记忆与约定');
    const memCountEl = _el(doc, memSum, 'small', '', '0 条 · 校准与补录');
    const memBody = _el(doc, memFold, 'div', 'okh-mem-body');

    const memSearchInput = _el(doc, memBody, 'input', 'okh-mem-search');
    memSearchInput.type = 'search';
    memSearchInput.name = 'okh_mem_search';
    memSearchInput.placeholder = '检索已记下的约定与经历…';
    memSearchInput.setAttribute('aria-label', '检索已记录的记忆与约定');

    const memTools = _el(doc, memBody, 'div', 'okh-mem-tools');
    const memAddBtn = _btn(doc, memTools, 'okh-action-btn', '无原楼补录经历或约定', function () {
      _openMemoryEditor(null);
    });
    memAddBtn.textContent = '+ 补录经历 / 约定';
    const memUndoBtn = _btn(doc, memTools, 'okh-action-btn okh-mem-undo', '撤销最近一次记忆校准', function () {
      if (!hooks.onUndoMemory) return;
      const res = hooks.onUndoMemory();
      if (res && res.ok) {
        _closeMemoryEditor();
        _showMemFeedback('已撤销上次校准，恢复原记忆与行程。');
      } else if (res && res.reason) {
        _showMemFeedback(res.reason);
      }
    });
    memUndoBtn.textContent = '撤销上次修改';
    memUndoBtn.hidden = true;

    const memFeedbackEl = _el(doc, memBody, 'p', 'okh-mem-feedback');
    memFeedbackEl.hidden = true;

    const memEditorBox = _el(doc, memBody, 'div', 'okh-mem-editor');
    memEditorBox.hidden = true;
    const memEditorTitle = _el(doc, memEditorBox, 'div', 'okh-mem-editor-head', '补录已发生的经历或约定');

    const memKindRow = _el(doc, memEditorBox, 'div', 'okh-seg-row');
    _el(doc, memKindRow, 'span', 'okh-seg-label', '记录类别');
    const memKindGroup = _el(doc, memKindRow, 'div', 'okh-seg');
    const memKindBtns = {};
    [['promise', '约定'], ['fact', '经历'], ['preference', '偏好']].forEach(function (pair) {
      const b = _btn(doc, memKindGroup, '', pair[1], function () {
        memEditDraft.kind = pair[0];
        if (!memEditDraft.id) memSyncCheck.checked = pair[0] === 'promise';
        _refreshMemEditorControls();
      });
      b.textContent = pair[1];
      memKindBtns[pair[0]] = b;
    });

    const memStatusRow = _el(doc, memEditorBox, 'div', 'okh-seg-row');
    _el(doc, memStatusRow, 'span', 'okh-seg-label', '当前状态');
    const memStatusGroup = _el(doc, memStatusRow, 'div', 'okh-seg');
    const memStatusBtns = {};
    [['open', '进行中'], ['done', '已践行'], ['cancelled', '已取消']].forEach(function (pair) {
      const b = _btn(doc, memStatusGroup, '', pair[1], function () {
        memEditDraft.status = pair[0];
        _refreshMemEditorControls();
      });
      b.textContent = pair[1];
      memStatusBtns[pair[0]] = b;
    });

    const memTextInput = _el(doc, memEditorBox, 'input', 'okh-mem-input');
    memTextInput.type = 'text';
    memTextInput.name = 'okh_mem_text';
    memTextInput.maxLength = 120;
    memTextInput.placeholder = '例如：我和妮丝约好了去看海';
    memTextInput.setAttribute('aria-label', '约定或经历内容');

    const memSyncLabel = _el(doc, memEditorBox, 'label', 'okh-mem-sync');
    const memSyncCheck = _el(doc, memSyncLabel, 'input');
    memSyncCheck.type = 'checkbox';
    memSyncCheck.name = 'okh_mem_sync_todo';
    memSyncCheck.checked = true;
    _el(doc, memSyncLabel, 'span', '', '同步更新至「自身 · 行程与约定」');

    const memPreviewBox = _el(doc, memEditorBox, 'div', 'okh-mem-preview');
    const memEditActions = _el(doc, memEditorBox, 'div', 'okh-self-actions okh-mem-actions');
    const memSaveBtn = _btn(doc, memEditActions, 'okh-action-btn okh-gold-btn', '确认保存校准', function () {
      if (!hooks.onApplyMemory) return;
      const spec = _currentMemSpec();
      const res = hooks.onApplyMemory(spec);
      if (res && res.ok) {
        _closeMemoryEditor();
        _showMemFeedback(spec.op === 'add' ? '已补录至本局记忆（未发起额外模型请求）。' : '已更新本局记忆（未发起额外模型请求）。');
      } else if (res && res.reason) {
        _showMemFeedback(res.reason);
      }
    });
    memSaveBtn.textContent = '确认保存';
    const memCancelBtn = _btn(doc, memEditActions, 'okh-action-btn', '取消编辑', function () {
      _closeMemoryEditor();
    });
    memCancelBtn.textContent = '取消';

    const memListBox = _el(doc, memBody, 'div', 'okh-mem-list');

    let latestMemories = [];
    let editingBookmarkId = '';
    const memEditDraft = { id: '', kind: 'promise', status: 'open', text: '' };

    function _showMemFeedback(msg) {
      if (!memFeedbackEl) return;
      memFeedbackEl.textContent = msg || '';
      memFeedbackEl.hidden = !msg;
    }

    function _currentMemSpec() {
      return {
        op: memEditDraft.id ? 'edit' : 'add',
        id: memEditDraft.id || undefined,
        kind: memEditDraft.kind,
        status: memEditDraft.status,
        text: memTextInput.value.trim(),
        syncTodo: Boolean(memSyncCheck.checked)
      };
    }

    function _refreshMemPreview() {
      memPreviewBox.replaceChildren();
      const text = memTextInput.value.trim();
      if (!text) {
        _el(doc, memPreviewBox, 'small', '', '输入内容后在此预览变动，确认前不会改动存档。');
        memSaveBtn.disabled = true;
        return;
      }
      const pv = hooks.onPreviewMemory ? hooks.onPreviewMemory(_currentMemSpec()) : null;
      if (!pv || !pv.ok) {
        _el(doc, memPreviewBox, 'small', '', (pv && pv.reason) || '请检查输入内容。');
        memSaveBtn.disabled = true;
        return;
      }
      memSaveBtn.disabled = Boolean(pv.noop);
      const statusMap = { open: '进行中', done: '已践行', cancelled: '已取消' };
      const titleLine = pv.op === 'add' ? '预览 · 新增补录（无需原楼）' : '预览 · 修改已有记录';
      _el(doc, memPreviewBox, 'b', '', titleLine);
      if (pv.beforeText) {
        _el(doc, memPreviewBox, 'small', '', '原记录：' + pv.beforeText + '（' + (statusMap[pv.beforeStatus] || '进行中') + '）');
      }
      _el(doc, memPreviewBox, 'small', 'okh-mem-after', '变更后：[' + pv.kindLabel + '] ' + pv.afterText + '（' + (statusMap[pv.afterStatus] || '进行中') + '）');
      if (pv.todoChanged) {
        _el(doc, memPreviewBox, 'small', '', '行程同步：将同步更新「行程与约定」列表（共 ' + pv.afterTodos.length + ' 项）');
      } else if (pv.noop) {
        _el(doc, memPreviewBox, 'small', '', '内容与当前记录一致，无需保存。');
      }
    }

    function _refreshMemEditorControls() {
      for (const k in memKindBtns) {
        memKindBtns[k].classList.toggle('on', k === memEditDraft.kind);
      }
      for (const s in memStatusBtns) {
        memStatusBtns[s].classList.toggle('on', s === memEditDraft.status);
      }
      memStatusRow.hidden = !memEditDraft.id;
      _refreshMemPreview();
    }

    function _openMemoryEditor(recordOrNull) {
      _showMemFeedback('');
      if (recordOrNull) {
        memEditDraft.id = recordOrNull.id;
        memEditDraft.kind = ['promise', 'fact', 'preference'].indexOf(recordOrNull.kind) >= 0 ? recordOrNull.kind : 'fact';
        memEditDraft.status = recordOrNull.status || 'open';
        memEditorTitle.textContent = '校准已有记录';
        memTextInput.value = recordOrNull.text || '';
        memSyncCheck.checked = recordOrNull.kind === 'promise';
      } else {
        memEditDraft.id = '';
        memEditDraft.kind = 'promise';
        memEditDraft.status = 'open';
        memEditorTitle.textContent = '补录已发生的经历或约定（旧楼已清理亦可直接补录）';
        memTextInput.value = '';
        memSyncCheck.checked = true;
      }
      memEditorBox.hidden = false;
      memFold.open = true;
      _refreshMemEditorControls();
      memTextInput.focus({ preventScroll: true });
    }

    function _closeMemoryEditor() {
      memEditorBox.hidden = true;
      memEditDraft.id = '';
      memTextInput.value = '';
    }

    function _renderMemoryList() {
      const q = memSearchInput.value.trim().toLowerCase();
      const filtered = latestMemories.filter(function (item) {
        if (!q) return true;
        return [item.text, item.kindLabel, item.topic].join(' ').toLowerCase().indexOf(q) >= 0;
      });
      memCountEl.textContent = latestMemories.length + ' 条 · 校准与补录';
      memListBox.replaceChildren();
      if (!filtered.length) {
        const emptyMsg = q
          ? '未在当前已记录的经历与约定中找到匹配项。'
          : '暂无已记下的跨场约定或长期经历；可随剧情自然积累，或点上方手动补录。';
        _el(doc, memListBox, 'p', 'okh-note', emptyMsg);
        return;
      }
      filtered.forEach(function (rec) {
        const row = _el(doc, memListBox, 'div', 'okh-mem-item' + (rec.status === 'done' ? ' is-done' : ''));
        const main = _el(doc, row, 'div', 'okh-mem-main');
        const badges = _el(doc, main, 'div', 'okh-mem-badges');
        _el(doc, badges, 'span', 'okh-mem-tag', rec.kindLabel || '经历');
        if (rec.status === 'done') _el(doc, badges, 'span', 'okh-mem-tag is-sub', '已践行');
        if (rec.manual) _el(doc, badges, 'span', 'okh-mem-tag is-sub', '手动校准');
        if (rec.crossRealm) _el(doc, badges, 'span', 'okh-mem-tag is-sub', '过往亲历');
        _el(doc, main, 'p', 'okh-mem-text', rec.text);
        const editBtn = _btn(doc, row, 'okh-mem-edit-btn', '修改该条记忆：' + rec.text, function () {
          _openMemoryEditor(rec);
        });
        editBtn.textContent = '修改';
      });
    }

    memSearchInput.oninput = function () { _renderMemoryList(); };
    memTextInput.oninput = function () { _refreshMemPreview(); };
    memSyncCheck.onchange = function () { _refreshMemPreview(); };

    /* D66/D69/D70 已揭示私人记录页只读浏览、首启费用确认、按需单页补写与自动预写开关（引擎未启用时优雅隐藏零报错） */
    const diaryFold = _el(doc, paneAlbum, 'details', 'okh-fold-card okh-diary-fold');
    diaryFold.hidden = true;
    const diarySum = _el(doc, diaryFold, 'summary');
    _el(doc, diarySum, 'span', 'okh-stat-k', '私人记录');
    const diaryCountEl = _el(doc, diarySum, 'small', '', '0 页 · 翻阅与设置');
    const diaryBody = _el(doc, diaryFold, 'div', 'okh-mem-body');
    const diaryFilterRow = _el(doc, diaryBody, 'div', 'okh-diary-filters');
    const diaryListBox = _el(doc, diaryBody, 'div', 'okh-diary-list');

    const diaryPendingBox = _el(doc, diaryBody, 'div', 'okh-diary-pending');
    diaryPendingBox.hidden = true;

    const diaryConsentBox = _el(doc, diaryBody, 'div', 'okh-diary-consent');
    diaryConsentBox.hidden = true;
    _el(doc, diaryConsentBox, 'b', 'okh-diary-consent-head', '首次启用自动预写说明');
    _el(doc, diaryConsentBox, 'p', 'okh-note', '开启后会在常规对话之外低频调用副模型合批预写私人记录（单批最多 3 页，至少间隔 8 轮且 10 分钟内至多 1 次），可能产生额外模型费用。随时可一键关闭，关闭后已有页与素材均保留。');
    const diaryConsentActs = _el(doc, diaryConsentBox, 'div', 'okh-self-actions okh-mem-actions');
    const diaryConsentOkBtn = _btn(doc, diaryConsentActs, 'okh-action-btn okh-gold-btn', '确认并开启自动预写', function () {
      if (!hooks.onConfirmDiaryConsent) return;
      const res = hooks.onConfirmDiaryConsent();
      consentPromptForced = false;
      if (res && res.ok) {
        latestDiaryState.autoPrewrite = true;
        if (latestDiaryState.runnerStatus) latestDiaryState.runnerStatus.costConsentAck = true;
        _renderDiaryView(latestDiaryRevealed);
        diaryFeedbackEl.textContent = '已确认说明并开启日记自动预写（正文优先、低频合批）。';
        diaryFeedbackEl.hidden = false;
      }
    });
    diaryConsentOkBtn.textContent = '确认并开启自动预写';
    const diaryConsentNoBtn = _btn(doc, diaryConsentActs, 'okh-action-btn', '暂不开启自动预写', function () {
      consentPromptForced = false;
      if (hooks.onDeclineDiaryConsent) hooks.onDeclineDiaryConsent();
      latestDiaryState.autoPrewrite = false;
      _renderDiaryView(latestDiaryRevealed);
      diaryFeedbackEl.textContent = '已暂不启用自动预写，已有页与素材均保留；翻阅缺页仍可按需单页补写。';
      diaryFeedbackEl.hidden = false;
    });
    diaryConsentNoBtn.textContent = '暂不开启';

    const diaryCtrlBox = _el(doc, diaryBody, 'div', 'okh-diary-ctrl');
    const diaryCtrlRow = _el(doc, diaryCtrlBox, 'div', 'okh-diary-ctrl-row');
    const diaryCtrlInfo = _el(doc, diaryCtrlRow, 'div', 'okh-diary-ctrl-info');
    _el(doc, diaryCtrlInfo, 'span', 'okh-seg-label', '日记自动预写');
    const diaryPrewriteStatus = _el(doc, diaryCtrlInfo, 'small', 'okh-diary-status', '已开启');
    const diaryPrewriteBtn = _btn(doc, diaryCtrlRow, 'okh-mem-edit-btn okh-diary-toggle', '切换日记自动预写', function () {
      if (!hooks.onToggleDiaryPrewrite) return;
      const nextVal = !latestDiaryState.autoPrewrite;
      const res = hooks.onToggleDiaryPrewrite(nextVal);
      if (res && res.needsConsent) {
        consentPromptForced = true;
        _renderDiaryView(latestDiaryRevealed);
        diaryFeedbackEl.textContent = res.reason || '首次启用自动预写前，请先确认上方的额外模型费用说明。';
        diaryFeedbackEl.hidden = false;
        return;
      }
      if (res && res.ok) {
        consentPromptForced = false;
        latestDiaryState.autoPrewrite = res.autoPrewrite !== undefined ? Boolean(res.autoPrewrite) : nextVal;
        _renderDiaryView(latestDiaryRevealed);
        diaryFeedbackEl.textContent = latestDiaryState.autoPrewrite
          ? '已开启日记自动预写（低频合批，正文优先）。'
          : '已关闭日记自动预写，已有记录页与积累素材均完好保留。';
        diaryFeedbackEl.hidden = false;
      } else if (res && res.reason) {
        diaryFeedbackEl.textContent = res.reason;
        diaryFeedbackEl.hidden = false;
      }
    });
    diaryPrewriteBtn.textContent = '关闭日记自动预写';
    const diaryRunnerTipEl = _el(doc, diaryCtrlBox, 'p', 'okh-diary-runner-tip');
    diaryRunnerTipEl.hidden = true;
    _el(doc, diaryCtrlBox, 'p', 'okh-note', '关闭后保留已有记录页与积累素材，仅暂停后台预写；故事中主动翻阅缺页时仍可按需单页补写。');
    const diaryFeedbackEl = _el(doc, diaryCtrlBox, 'p', 'okh-mem-feedback');
    diaryFeedbackEl.hidden = true;

    let diaryFilterWho = '';
    let consentPromptForced = false;
    let latestDiaryRevealed = ['c1'];
    let latestDiaryState = { available: false, autoPrewrite: true, pages: [], pendingItems: [], pendingCount: 0, materialCount: 0, runnerStatus: null };

    function _renderDiaryView(revealedChars) {
      latestDiaryRevealed = Array.isArray(revealedChars) && revealedChars.length ? revealedChars : ['c1'];
      const pages = Array.isArray(latestDiaryState.pages) ? latestDiaryState.pages : [];
      const pendingItems = Array.isArray(latestDiaryState.pendingItems) ? latestDiaryState.pendingItems : [];
      const rs = latestDiaryState.runnerStatus || null;
      const preOn = latestDiaryState.autoPrewrite !== false;
      const needAck = Boolean(rs && !rs.costConsentAck);
      const pendingTag = pendingItems.length ? (' · ' + pendingItems.length + ' 页待补') : '';
      const modeTag = !preOn ? '预写已关' : (needAck ? '待确认费用说明' : '预写开启');
      diaryCountEl.textContent = (pages.length ? (pages.length + ' 页') : '暂无已揭示页') + pendingTag + ' · ' + modeTag;
      diaryPrewriteStatus.textContent = !preOn ? '已关闭' : (needAck ? '待确认' : '已开启');
      diaryPrewriteStatus.classList.toggle('is-off', !preOn || needAck);
      diaryPrewriteBtn.textContent = preOn ? '关闭日记自动预写' : '开启日记自动预写';
      diaryPrewriteBtn.setAttribute('aria-pressed', String(!preOn));

      const showConsent = Boolean(rs && !rs.costConsentAck && (consentPromptForced || (preOn && !rs.consentDismissed)));
      diaryConsentBox.hidden = !showConsent;
      if (rs && rs.statusText) {
        diaryRunnerTipEl.textContent = '运行状态：' + rs.statusText;
        diaryRunnerTipEl.hidden = false;
      } else {
        diaryRunnerTipEl.hidden = true;
      }

      diaryPendingBox.replaceChildren();
      if (pendingItems.length && hooks.onBackfillDiaryPage) {
        diaryPendingBox.hidden = false;
        _el(doc, diaryPendingBox, 'small', 'okh-sf-head', '尚有未成文的已记素材页（点按可单页按需补写）');
        for (let pi = 0; pi < pendingItems.length; pi++) {
          const item = pendingItems[pi];
          const pRow = _el(doc, diaryPendingBox, 'div', 'okh-diary-pending-item');
          const pInfo = _el(doc, pRow, 'div', 'okh-diary-pending-info');
          const pWho = item.who ? assets.info(item.who).name : '同伴';
          _el(doc, pInfo, 'b', '', pWho + ' · ' + (item.dayKey || '未注日期'));
          _el(doc, pInfo, 'small', '', item.carrier || '私人记录');
          const fillBtn = _btn(doc, pRow, 'okh-mem-edit-btn okh-diary-backfill-btn', '按需补写 ' + pWho + ' 的记录页', function () {
            diaryFeedbackEl.textContent = '正在按当时素材补写此页，请稍候…';
            diaryFeedbackEl.hidden = false;
            Promise.resolve(hooks.onBackfillDiaryPage(item)).then(function (res) {
              if (!res) return;
              if (res.ok && res.cached) diaryFeedbackEl.textContent = '该页已直接从本地记录载入（0 次额外调用）。';
              else if (res.ok) diaryFeedbackEl.textContent = '已按当时素材补写完成并收录至上方列表。';
              else if (res.deferred) diaryFeedbackEl.textContent = res.message || '主对话正在生成中，请待正文结束后再试。';
              else diaryFeedbackEl.textContent = res.reason || '未能完成补写，原素材已完整保留。';
              diaryFeedbackEl.hidden = false;
            });
          });
          fillBtn.disabled = Boolean(rs && (rs.inFlight || rs.mainGenerating));
          fillBtn.textContent = (rs && rs.inFlight) ? '补写中…' : '按需补写';
        }
      } else {
        diaryPendingBox.hidden = true;
      }

      const whoWithPages = [];
      for (let i = 0; i < pages.length; i++) {
        const w = pages[i] && pages[i].who;
        if (w && latestDiaryRevealed.indexOf(w) >= 0 && whoWithPages.indexOf(w) < 0) whoWithPages.push(w);
      }
      if (diaryFilterWho && whoWithPages.indexOf(diaryFilterWho) < 0) diaryFilterWho = '';

      diaryFilterRow.replaceChildren();
      if (whoWithPages.length > 1) {
        diaryFilterRow.hidden = false;
        const allBtn = _btn(doc, diaryFilterRow, 'okh-diary-pill' + (!diaryFilterWho ? ' on' : ''), '查看全部已揭示记录页', function () {
          diaryFilterWho = '';
          _renderDiaryView(latestDiaryRevealed);
        });
        allBtn.textContent = '全部 (' + pages.length + ')';
        for (let k = 0; k < whoWithPages.length; k++) {
          const code = whoWithPages[k];
          const nm = assets.info(code).name;
          const fb = _btn(doc, diaryFilterRow, 'okh-diary-pill' + (diaryFilterWho === code ? ' on' : ''), '仅看' + nm + '的记录页', function () {
            diaryFilterWho = code;
            _renderDiaryView(latestDiaryRevealed);
          });
          fb.textContent = nm;
        }
      } else {
        diaryFilterRow.hidden = true;
      }

      const openIds = new Set(Array.from(diaryListBox.querySelectorAll('details[open]'), function (el) { return el.dataset.pageId; }));
      const shown = diaryFilterWho ? pages.filter(function (p) { return p && p.who === diaryFilterWho; }) : pages;
      diaryListBox.replaceChildren();
      if (!shown.length) {
        _el(doc, diaryListBox, 'p', 'okh-note', '当前尚无已翻阅或获展示的私人记录页；由同伴随身收着，在故事中读到后可在此重温，翻阅不触发额外请求。');
        return;
      }
      for (let j = 0; j < shown.length; j++) {
        const pg = shown[j];
        if (!pg) continue;
        const pid = String(pg.id || pg.pageId || ('pg_' + j));
        const card = _el(doc, diaryListBox, 'details', 'okh-diary-page');
        card.dataset.pageId = pid;
        card.open = openIds.has(pid);
        const sum = _el(doc, card, 'summary', 'okh-diary-head');
        const headMain = _el(doc, sum, 'div', 'okh-diary-head-main');
        const badges = _el(doc, headMain, 'div', 'okh-mem-badges');
        const authorName = pg.who ? assets.info(pg.who).name : '';
        if (authorName) _el(doc, badges, 'span', 'okh-mem-tag', authorName);
        if (pg.carrier) _el(doc, badges, 'span', 'okh-mem-tag is-sub', pg.carrier);
        if (pg.dateText || pg.date) _el(doc, badges, 'span', 'okh-mem-tag is-sub', pg.dateText || pg.date);
        _el(doc, headMain, 'b', 'okh-diary-title', pg.title || pg.excerpt || '私人记录页');
        _el(doc, sum, 'span', 'okh-chevron').innerHTML = ICONS.next;
        const bodyTxt = pg.content || pg.body || pg.text || pg.excerpt || '';
        _el(doc, card, 'p', 'okh-diary-content', bodyTxt);
      }
    }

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

    const storyBridgeCtrl = (OKH.extras && typeof OKH.extras.createStoryBridge === 'function')
      ? OKH.extras.createStoryBridge(win, doc, {
        onRunCommand: function (cmd, payload) {
          return hooks.onRunStoryCommand ? hooks.onRunStoryCommand(cmd, payload) : { ok: false, message: '状态引擎尚未就绪' };
        }
      })
      : null;
    if (storyBridgeCtrl && storyBridgeCtrl.cardEl) paneTime.appendChild(storyBridgeCtrl.cardEl);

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

    const whisperRow = _el(doc, paneTime, 'div', 'okh-seg-row');
    _el(doc, whisperRow, 'span', 'okh-seg-label', '角色后台心声锚定');
    const whisperGroup = _el(doc, whisperRow, 'div', 'okh-seg');
    const whisperOnBtn = _btn(doc, whisperGroup, '', '开启角色后台心声锚定', function () {
      if (hooks.onToggleWhisper) hooks.onToggleWhisper(true);
    });
    whisperOnBtn.textContent = '开启';
    const whisperOffBtn = _btn(doc, whisperGroup, '', '关闭角色后台心声锚定', function () {
      if (hooks.onToggleWhisper) hooks.onToggleWhisper(false);
    });
    whisperOffBtn.textContent = '关闭';
    _el(doc, paneTime, 'p', 'okh-seg-note', '供人物跨轮保持连贯心思，前台默认隐藏，靠神态动作演出来。');

    const whisperVisRow = _el(doc, paneTime, 'div', 'okh-seg-row');
    _el(doc, whisperVisRow, 'span', 'okh-seg-label', '前台显示心声折叠卡');
    const whisperVisGroup = _el(doc, whisperVisRow, 'div', 'okh-seg');
    const whisperVisOnBtn = _btn(doc, whisperVisGroup, '', '开启前台显示心声折叠卡', function () {
      if (hooks.onToggleWhisperVisible) hooks.onToggleWhisperVisible(true);
    });
    whisperVisOnBtn.textContent = '显示';
    const whisperVisOffBtn = _btn(doc, whisperVisGroup, '', '关闭前台显示心声折叠卡', function () {
      if (hooks.onToggleWhisperVisible) hooks.onToggleWhisperVisible(false);
    });
    whisperVisOffBtn.textContent = '隐藏';
    _el(doc, paneTime, 'p', 'okh-seg-note', '开启后才在回复下方展示可展开心声，关闭则默认隐藏。');

    const sparksRow = _el(doc, paneTime, 'div', 'okh-seg-row');
    _el(doc, sparksRow, 'span', 'okh-seg-label', '可选起笔灵感');
    const sparksGroup = _el(doc, sparksRow, 'div', 'okh-seg');
    const sparksOnBtn = _btn(doc, sparksGroup, '', '开启可选起笔灵感', function () {
      if (hooks.onToggleSparks) hooks.onToggleSparks(true);
    });
    sparksOnBtn.textContent = '开启';
    const sparksOffBtn = _btn(doc, sparksGroup, '', '关闭可选起笔灵感', function () {
      if (hooks.onToggleSparks) hooks.onToggleSparks(false);
    });
    sparksOffBtn.textContent = '关闭';

    const previewFold = _el(doc, paneTime, 'details', 'okh-fold-opt');
    const previewSum = _el(doc, previewFold, 'summary', '', '舞台背景手动预览');
    const previewTag = _el(doc, previewSum, 'small', '', '跟随正文');
    const sceneGrid = _el(doc, previewFold, 'div', 'okh-scene-grid');
    let sceneBtns = {};
    let gridRealm = '';
    function _rebuildSceneGrid(realmKey) {
      const targetRealm = realmKey === 'r2' ? 'r2' : 'r1';
      gridRealm = targetRealm;
      sceneGrid.replaceChildren();
      sceneBtns = {};
      const autoBtn = _btn(doc, sceneGrid, 'okh-scene-auto', '自动跟随正文场景', function () {
        if (hooks.onSelectScene) hooks.onSelectScene('');
      });
      autoBtn.textContent = '自动跟随正文场景';
      sceneBtns[''] = autoBtn;
      for (const sc of OKH.scene.listScenes(targetRealm)) {
        const cardBtn = _btn(doc, sceneGrid, 'okh-scene-card', sc.place + ' · ' + sc.label, function () {
          if (hooks.onSelectScene) hooks.onSelectScene(sc.id);
        });
        const bg = assets.sceneBg(sc.id);
        if (bg) cardBtn.style.setProperty('--okh-card-bg', 'url("' + bg + '")');
        _el(doc, cardBtn, 'b', '', sc.place);
        _el(doc, cardBtn, 'small', '', sc.label);
        sceneBtns[sc.id] = cardBtn;
      }
    }
    _rebuildSceneGrid('r1');

    const layoutOpt = _btn(doc, paneTime, 'okh-opt', '回到酒馆原版界面', function () {
      if (hooks.onToggleLayout) hooks.onToggleLayout();
    });
    _el(doc, layoutOpt, 'span', '', '回到酒馆原版界面');
    _el(doc, layoutOpt, 'small', '', '保留对白头像');

    /* 轻版配套离线美术图包（.okhp）导入与本地缓存管理（仅轻版显示，完整版默认隐藏） */
    const packFold = _el(doc, paneTime, 'details', 'okh-fold-card okh-pack-fold');
    const packSum = _el(doc, packFold, 'summary');
    _el(doc, packSum, 'span', 'okh-stat-k', '离线美术图包');
    const packStateSmall = _el(doc, packSum, 'small', '', '未导入');
    const packBody = _el(doc, packFold, 'div', 'okh-mem-body');
    _el(doc, packBody, 'p', 'okh-note', '轻版卡不内嵌高分辨率立绘与背景；可将随卡附带的 .okhp 图包直接拖到此卡片松手导入（网页酒馆亦可点下方按钮选择），导入后缓存在本机浏览器中。未导入时仍可流畅阅读与对话。');
    const packFeedbackEl = _el(doc, packBody, 'p', 'okh-mem-feedback');
    packFeedbackEl.hidden = true;
    const packTools = _el(doc, packBody, 'div', 'okh-mem-tools');
    let packBusy = false;
    const packImportBtn = _btn(doc, packTools, 'okh-action-btn okh-gold-btn', '导入本地 .okhp 美术图包', function () {
      if (packBusy || typeof hooks.onPickAndImportPack !== 'function') return;
      Promise.resolve(hooks.onPickAndImportPack(function () {
        packBusy = true;
        packImportBtn.disabled = true;
        packImportBtn.textContent = '导入中…';
      })).then(function (res) {
        packBusy = false;
        packImportBtn.disabled = false;
        packImportBtn.textContent = '导入 .okhp 图包';
        if (!res || res.cancelled) return;
        if (res.ok) {
          packFeedbackEl.textContent = res.cached ? '图包已加载并缓存在本机，下次打开自动生效。' : '图包已在本次会话中加载完成。';
        } else {
          packFeedbackEl.textContent = res.reason || '未能加载该图包文件，不影响当前阅读与对话。';
        }
        packFeedbackEl.hidden = false;
      }).catch(function () {
        packBusy = false;
        packImportBtn.disabled = false;
        packImportBtn.textContent = '导入 .okhp 图包';
        packFeedbackEl.textContent = '读取图包文件失败，请重试。';
        packFeedbackEl.hidden = false;
      });
    });
    packImportBtn.textContent = '导入 .okhp 图包';
    const packClearBtn = _btn(doc, packTools, 'okh-action-btn', '清除已缓存的本地图包', function () {
      if (!hooks.onClearPack || packBusy) return;
      Promise.resolve(hooks.onClearPack()).then(function () {
        packFeedbackEl.textContent = '已清除本地图包缓存，当前以轻量文字占位模式运行。';
        packFeedbackEl.hidden = false;
      });
    });
    packClearBtn.textContent = '清除缓存';
    packFold.addEventListener('dragover', function (ev) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      packFold.classList.add('is-dragover');
    });
    packFold.addEventListener('dragleave', function (ev) {
      if (!ev || ev.target === packFold) packFold.classList.remove('is-dragover');
    });
    packFold.addEventListener('drop', function (ev) {
      packFold.classList.remove('is-dragover');
      const f = ev && ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
      if (!f || packBusy || typeof hooks.onImportPack !== 'function') return;
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      packBusy = true;
      packImportBtn.disabled = true;
      packImportBtn.textContent = '导入中…';
      const readP = typeof f.arrayBuffer === 'function' ? f.arrayBuffer() : new Promise(function (resolve, reject) {
        const reader = new win.FileReader();
        reader.onload = function () { resolve(reader.result); };
        reader.onerror = function () { reject(new Error('read_failed')); };
        reader.readAsArrayBuffer(f);
      });
      Promise.resolve(readP).then(function (buf) {
        return Promise.resolve(hooks.onImportPack(buf));
      }).then(function (res) {
        packBusy = false;
        packImportBtn.disabled = false;
        packImportBtn.textContent = '导入 .okhp 图包';
        packFeedbackEl.textContent = (res && res.ok)
          ? (res.cached ? '图包已加载并缓存在本机，下次打开自动生效。' : '图包已在本次会话中加载完成。')
          : ((res && res.reason) || '未能加载该图包文件，不影响当前阅读与对话。');
        packFeedbackEl.hidden = false;
      }).catch(function () {
        packBusy = false;
        packImportBtn.disabled = false;
        packImportBtn.textContent = '导入 .okhp 图包';
        packFeedbackEl.textContent = '读取图包文件失败，请重试。';
        packFeedbackEl.hidden = false;
      });
    });
    const initPackInfo = assets.packStatus ? assets.packStatus() : { mode: 'full', loaded: true };
    packFold.hidden = initPackInfo.mode !== 'lite';

    /* D36 无插件跨聊天续玩准备与进度导出抽屉 */
    const resumeFold = _el(doc, paneTime, 'details', 'okh-fold-card okh-resume-fold');
    const resumeSum = _el(doc, resumeFold, 'summary');
    _el(doc, resumeSum, 'span', 'okh-stat-k', '跨聊天续玩');
    _el(doc, resumeSum, 'small', '', '暂存与导出');
    const resumeBody = _el(doc, resumeFold, 'div', 'okh-mem-body');
    _el(doc, resumeBody, 'p', 'okh-note', '对话较长时可在此暂存或导出当前进度；随后在酒馆新建本角色的空白聊天，于序幕页点「读取存档」即可接住最后一句对话继续。');
    const resumeFeedbackEl = _el(doc, resumeBody, 'p', 'okh-mem-feedback');
    resumeFeedbackEl.hidden = true;
    const resumeTools = _el(doc, resumeBody, 'div', 'okh-mem-tools');
    const resumeStageBtn = _btn(doc, resumeTools, 'okh-action-btn okh-gold-btn', '暂存当前进度至本机续玩槽', function () {
      if (!hooks.onStageResume) return;
      const res = hooks.onStageResume(false);
      if (res && res.ok && res.bundle && res.bundle.preview) {
        const pv = res.bundle.preview;
        resumeFeedbackEl.textContent = '已暂存续玩节点：' + [pv.locationText, pv.dateText, pv.clockText].filter(Boolean).join(' · ') + '。新建空白聊天后点「读取存档」即可继续。';
        resumeFeedbackEl.hidden = false;
      } else {
        resumeFeedbackEl.textContent = (res && res.reason) || '暂存未成功，请确认当前聊天已有有效楼层。';
        resumeFeedbackEl.hidden = false;
      }
    });
    resumeStageBtn.textContent = '准备续玩（暂存本机）';
    const resumeFileBtn = _btn(doc, resumeTools, 'okh-action-btn', '导出续玩进度文件', function () {
      if (!hooks.onStageResume) return;
      const res = hooks.onStageResume(true);
      if (res && res.ok) {
        resumeFeedbackEl.textContent = '已导出续玩文件并同步更新本机续玩槽。';
        resumeFeedbackEl.hidden = false;
      } else {
        resumeFeedbackEl.textContent = (res && res.reason) || '导出未成功。';
        resumeFeedbackEl.hidden = false;
      }
    });
    resumeFileBtn.textContent = '导出续玩文件';
    const openResumeModalBtn = _btn(doc, resumeBody, 'okh-action-btn', '打开续玩进度恢复面板', function () {
      if (hooks.onOpenResumeModal) hooks.onOpenResumeModal();
    });
    openResumeModalBtn.textContent = '继续上次 / 导入续玩进度';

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

    let currentRealm = 'r1';

    function _applyInlayUrl() {
      let url = currentSceneInlayUrl;
      if (customCoverMode) {
        if (customCoverMode.indexOf('char:') === 0) {
          const code = customCoverMode.slice(5);
          url = assets.avatar(code, '') || url;
        } else if (customCoverMode.indexOf('scene:') === 0) {
          const sc = OKH.scene.getScene(customCoverMode.slice(6), currentRealm);
          url = assets.inlay(sc.inlay) || url;
        }
      }
      for (const target of [smallClock, bigClock]) {
        if (!target.picture) continue;
        if (url) {
          target.picture.classList.remove('is-broken');
          target.picture.src = url;
        } else {
          target.picture.classList.add('is-broken');
          target.picture.removeAttribute('src');
        }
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
      const nextRealm = meta.realm === 'r2' ? 'r2' : 'r1';
      if (nextRealm !== currentRealm || nextRealm !== gridRealm) {
        currentRealm = nextRealm;
        _rebuildSceneGrid(nextRealm);
      }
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

      const inlayOverride = meta.inlayOverride || null;
      const targetInlayId = (inlayOverride && inlayOverride.inlay) || sceneObj.inlay;
      const targetTileId = (inlayOverride && inlayOverride.tile) || sceneObj.tile;
      currentSceneInlayUrl = assets.inlay(targetInlayId);
      _applyInlayUrl();

      const tileUrl = assets.tile(targetTileId);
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
      const options = assets.listLooks && assets.listLooks(who);
      if (options && options.length && hooks && hooks.onPickLook) {
        const label = _el(doc, outfitCard.box, 'label', 'okh-look-label', '本景试穿');
        const select = _el(doc, label, 'select', 'okh-look-select');
        select.setAttribute('aria-label', '本景试穿');
        const rows = [{key:'', name:'跟随剧情'}, {key:'base', name:'常服'}].concat(options);
        for (const row of rows) _el(doc, select, 'option', '', row.name).value = row.key;
        select.value = hooks.pickedLook(who);
        select.addEventListener('change', function () { hooks.onPickLook(who, select.value); });
        _el(doc, outfitCard.box, 'p', 'okh-stat-extra', '只改变立绘，切换场景后恢复。');
      }
      if (snap.gear) {
        _el(doc, outfitCard.box, 'p', 'okh-stat-extra', '随身佩具：' + snap.gear);
      }

      /* 5.5 D14/D99 亲近与身体笔记 / 负伤状态（仅在有实际记录时展示，零空框零剧透） */
      if (OKH.extras && typeof OKH.extras.renderPersonProfile === 'function' && latestProfile) {
        OKH.extras.renderPersonProfile(doc, panePeople, who, latestProfile);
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
    let latestProfile = null;

    function syncStatus(status) {
      if (!status) return;
      const realmNow = status.realm === 'r2' ? 'r2' : 'r1';
      const isR2 = realmNow === 'r2';
      const nextProf = (status.profile && typeof status.profile === 'object') ? status.profile : null;
      const profChanged = JSON.stringify(nextProf) !== JSON.stringify(latestProfile);
      latestProfile = nextProf;
      if (OKH.extras && typeof OKH.extras.renderSelfAdventure === 'function') {
        OKH.extras.renderSelfAdventure(doc, selfAdvBox, latestProfile, assets);
      }
      if (profChanged && detailWho) _renderPeopleView();
      if (storyBridgeCtrl) storyBridgeCtrl.sync(status.storyBridge || null, status.chatKey || '');
      selfRoleCard.valEl.textContent = (status.userName || '你') + ' · ' + (status.userRank || '二阶正规冒险者');
      if (selfRoleCard.subEl) {
        selfRoleCard.subEl.textContent = isR2
          ? '与身旁的亲友保持着日常往来。'
          : '由半龙重剑宗师古兰收养长大，与义妹妮丝结伴在北境游历。';
      }

      const r2Meta = (isR2 && assets && typeof assets.moneyMeta === 'function') ? assets.moneyMeta() : null;
      const r2FallbackMoney = (r2Meta && r2Meta.defaultAmount !== null && r2Meta.unit)
        ? (String(Math.round(Number(r2Meta.defaultAmount))).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' ' + r2Meta.unit)
        : '';
      const moneyLabelText = status.moneyLabel || (r2Meta && r2Meta.label) || (isR2 ? '' : '共同旅费');
      const moneyValText = status.money || (isR2 ? r2FallbackMoney : '12 金 00 银');
      const hasMoneyCard = isR2 ? Boolean(moneyValText) : true;
      selfMoneyCard.box.hidden = !hasMoneyCard;
      priceFold.hidden = isR2;
      moneyShortcutWrap.hidden = !hasMoneyCard;
      ledger.classList.toggle('is-single', !hasMoneyCard);
      if (selfMoneyCard.keyEl && moneyLabelText) selfMoneyCard.keyEl.textContent = moneyLabelText;
      const moneyShortcutLbl = moneyShortcutWrap.querySelector('.okh-shortcut-lbl');
      if (moneyShortcutLbl && moneyLabelText) moneyShortcutLbl.textContent = moneyLabelText;
      const moneyShortcutBtn = moneyShortcutWrap.querySelector('.okh-shortcut');
      if (moneyShortcutBtn && moneyLabelText) moneyShortcutBtn.setAttribute('aria-label', moneyLabelText + ' ' + moneyValText);
      selfMoneyCard.valEl.textContent = moneyValText;
      if (selfMoneyCard.subEl) {
        selfMoneyCard.subEl.textContent = status.moneyNote || (r2Meta && r2Meta.sub) || (isR2 ? '' : '兄妹共用钱袋（1 金兑 100 银）· 普通双人食宿约 40 银/天');
      }
      const moneyDeltaText = typeof status.moneyDeltaText === 'string' ? status.moneyDeltaText.trim() : '';
      selfMoneyDeltaEl.textContent = moneyDeltaText ? ('近期收支：' + moneyDeltaText) : '';
      selfMoneyDeltaEl.hidden = !moneyDeltaText;
      const sFunds = Array.isArray(status.specialFunds) ? status.specialFunds.filter(Boolean) : [];
      selfSpecialFundsBox.replaceChildren();
      if (hasMoneyCard && sFunds.length) {
        selfSpecialFundsBox.hidden = false;
        _el(doc, selfSpecialFundsBox, 'small', 'okh-sf-head', '独立专项款（不计入可用余额）');
        for (let sfIdx = 0; sfIdx < sFunds.length; sfIdx++) {
          const sf = sFunds[sfIdx];
          const sfRow = _el(doc, selfSpecialFundsBox, 'div', 'okh-sf-row');
          const sfName = sf.label || sf.name || '专项款';
          const sfSub = sf.purpose ? (' · ' + sf.purpose) : '';
          _el(doc, sfRow, 'span', '', sfName + sfSub);
          _el(doc, sfRow, 'b', '', sf.balanceText || sf.text || '');
        }
      } else {
        selfSpecialFundsBox.hidden = true;
      }

      const packInfo = status.packStatus || (assets.packStatus ? assets.packStatus() : null);
      if (packInfo) {
        packFold.hidden = packInfo.mode !== 'lite';
        packStateSmall.textContent = packInfo.loaded ? '已加载（本地缓存）' : '未导入（文字占位）';
        packClearBtn.hidden = !packInfo.loaded;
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
      const r2DefaultBag = (isR2 && assets && typeof assets.defaultItems === 'function') ? assets.defaultItems() : null;
      const fallbackItems = (isR2 && Array.isArray(r2DefaultBag) && r2DefaultBag.length)
        ? r2DefaultBag
        : ((OKH.parse && OKH.parse.DEFAULT_ITEMS) || []);
      const items = Array.isArray(status.items) && status.items.length ? status.items : fallbackItems;
      moneyValue.textContent = moneyValText;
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

      /* 沿途风景（D81：仅列出本档当前生活侧实际已到访过的场景，并排「设为内盖」与「夹入回忆册」） */
      const bookmarks = Array.isArray(status.bookmarks) ? status.bookmarks : [];
      const clippedSceneSet = new Set();
      for (let bi = 0; bi < bookmarks.length; bi++) {
        const b = bookmarks[bi];
        if (b && b.imageId) clippedSceneSet.add(String(b.imageId));
        if (b && typeof b.id === 'string' && b.id.indexOf('bm_scene_') === 0) clippedSceneSet.add(b.id.slice(9));
      }
      const realmSceneIds = new Set(OKH.scene.listScenes(realmNow).map(function (s) { return s.id; }));
      const filteredVisited = visitedIds.filter(function (sid) { return realmSceneIds.has(sid); });
      const displayVisited = filteredVisited.length ? filteredVisited : [OKH.scene.listScenes(realmNow)[0].id];
      if (visitedHead.tail) visitedHead.tail.textContent = displayVisited.length + ' 处';
      visitedGrid.replaceChildren();
      displayVisited.forEach(function (sid) {
        const sc = OKH.scene.getScene(sid, realmNow);
        const key = 'scene:' + sc.id;
        const bg = assets.sceneBg(sc.id);
        if (OKH.extras && typeof OKH.extras.renderSceneryCard === 'function') {
          OKH.extras.renderSceneryCard(doc, visitedGrid, sc, {
            bgUrl: bg,
            isCover: customCoverMode === key,
            isClipped: clippedSceneSet.has(sc.id),
            onSelectCover: function () {
              if (hooks.onSelectCover) hooks.onSelectCover(customCoverMode === key ? '' : key);
            },
            onClipScenery: function (sceneItem) {
              if (hooks.onClipScenery) hooks.onClipScenery(sceneItem);
            }
          });
        } else {
          const cardBtn = _btn(doc, visitedGrid, 'okh-scene-card', sc.place + '（点击设为怀表内盖）', function () {
            if (hooks.onSelectCover) hooks.onSelectCover(customCoverMode === key ? '' : key);
          });
          cardBtn.classList.toggle('on', customCoverMode === key);
          if (bg) cardBtn.style.setProperty('--okh-card-bg', 'url("' + bg + '")');
          _el(doc, cardBtn, 'b', '', sc.place);
          _el(doc, cardBtn, 'small', '', customCoverMode === key ? '已设为内盖' : sc.label);
        }
      });

      /* D71 本局已揭示记忆与约定列表及撤销按钮同步（保留搜索框与编辑器当前输入焦点） */
      latestMemories = Array.isArray(status.memories) ? status.memories : [];
      memUndoBtn.hidden = !Boolean(status.canUndoMemory);
      _renderMemoryList();
      if (!memEditorBox.hidden) _refreshMemPreview();

      /* D66/D69/D70 私人记录只读页浏览、缺页按需补写与自动预写开关（未接入引擎时隐藏） */
      const diaryData = (status.diary && typeof status.diary === 'object') ? status.diary : null;
      if (diaryData && diaryData.available) {
        diaryFold.hidden = false;
        latestDiaryState = {
          available: true,
          autoPrewrite: diaryData.autoPrewrite !== false,
          pages: Array.isArray(diaryData.pages) ? diaryData.pages : [],
          pendingItems: Array.isArray(diaryData.pendingItems) ? diaryData.pendingItems : [],
          pendingCount: Number(diaryData.pendingCount) || 0,
          materialCount: Number(diaryData.materialCount) || 0,
          runnerStatus: diaryData.runnerStatus || null
        };
        _renderDiaryView(revealedChars);
      } else {
        diaryFold.hidden = true;
        latestDiaryState = { available: false, autoPrewrite: true, pages: [], pendingItems: [], pendingCount: 0, materialCount: 0, runnerStatus: null };
      }

      /* 旅途段落收藏（附带 D80 日期时刻、D81 风景缩略图、已揭示伙伴署名、D22 改题批注与脱离当前分支标记） */
      if (markHead.tail) markHead.tail.textContent = bookmarks.length + ' 处';
      markToggleBtn.textContent = status.currentBookmarked
        ? ('取消收藏当前楼层（#' + status.currentMesId + '）')
        : ('收藏当前阅读楼层（#' + status.currentMesId + '）');
      markList.replaceChildren();
      if (!bookmarks.length) {
        _el(doc, markList, 'p', 'okh-note', '收藏喜欢的楼层或夹入沿途风景后，将连同当时的时地与同场伙伴一并记下，方便一键跳回重读或添加个人批注。');
      } else {
        bookmarks.forEach(function (bm) {
          const bmKey = bm.id || String(bm.mesId);
          const isSceneClip = Boolean(bm.imageId);
          const itemWrap = _el(doc, markList, 'div', 'okh-mark-card' + (bm.missing ? ' okh-mark-missing' : ''));
          const itemBox = _el(doc, itemWrap, 'div', 'okh-mark-item');
          const row = _btn(doc, itemBox, 'okh-mark-row' + (isSceneClip ? ' has-thumb' : ''), isSceneClip ? ('查看风景收藏 ' + (bm.place || '')) : ('跳回 #' + bm.mesId), function () {
            if (isSceneClip && hooks.onSelectCover) {
              hooks.onSelectCover('scene:' + bm.imageId);
              return;
            }
            if (!bm.missing && hooks.onJumpBookmark) hooks.onJumpBookmark(bm.mesId);
          });
          row.disabled = Boolean(bm.missing && !isSceneClip);
          if (isSceneClip) {
            const thumb = _el(doc, row, 'span', 'okh-mark-thumb');
            const thumbUrl = assets.sceneBg(bm.imageId) || assets.inlay(OKH.scene.getScene(bm.imageId, realmNow).inlay);
            if (thumbUrl) thumb.style.backgroundImage = 'url("' + thumbUrl + '")';
          }
          const textCol = _el(doc, row, 'span', 'okh-mark-text');
          const suffix = bm.detached ? '（另一分支收藏）' : (bm.missing && !isSceneClip ? '（不在当前视图）' : '');
          const headText = (isSceneClip ? '风景 · ' : ('#' + bm.mesId + '　')) + (bm.place || '旅途记录') + suffix;
          _el(doc, textCol, 'b', '', headText);
          const stampParts = [];
          if (bm.stamp) stampParts.push(bm.stamp);
          else if (Array.isArray(bm.peopleNames) && bm.peopleNames.length) {
            stampParts.push('关联：' + bm.peopleNames.join('、'));
          }
          if (bm.detached) stampParts.push('仅个人留存 · 不计入当前分支剧情');
          if (stampParts.length) _el(doc, textCol, 'em', 'okh-mark-stamp', stampParts.join(' · '));
          _el(doc, textCol, 'small', '', bm.snippet || '');

          const editMarkBtn = _btn(doc, itemBox, 'okh-mark-edit', '编辑收藏标题与批注 #' + bm.mesId, function () {
            editingBookmarkId = (editingBookmarkId === bmKey) ? '' : bmKey;
            syncStatus(status);
          });
          editMarkBtn.textContent = '批注';

          const delBtn = _btn(doc, itemBox, 'okh-mark-del', '移除书签 #' + bm.mesId, function () {
            if (editingBookmarkId === bmKey) editingBookmarkId = '';
            if (hooks.onRemoveBookmark) hooks.onRemoveBookmark(bmKey);
          });
          delBtn.title = '移除该条收藏';
          delBtn.innerHTML = ICONS.close;

          if (editingBookmarkId === bmKey) {
            const editBox = _el(doc, itemWrap, 'div', 'okh-mark-edit-box');
            const titleIn = _el(doc, editBox, 'input', 'okh-mem-input');
            titleIn.type = 'text';
            titleIn.name = 'okh_bm_title';
            titleIn.maxLength = 32;
            titleIn.value = bm.place || '';
            titleIn.placeholder = '收藏标题';
            titleIn.setAttribute('aria-label', '收藏标题');
            const noteIn = _el(doc, editBox, 'input', 'okh-mem-input');
            noteIn.type = 'text';
            noteIn.name = 'okh_bm_note';
            noteIn.maxLength = 160;
            noteIn.value = bm.snippet || '';
            noteIn.placeholder = '摘录或个人批注';
            noteIn.setAttribute('aria-label', '收藏摘录或个人批注');
            const actRow = _el(doc, editBox, 'div', 'okh-self-actions okh-mem-actions');
            const saveBmBtn = _btn(doc, actRow, 'okh-action-btn okh-gold-btn', '保存收藏批注', function () {
              editingBookmarkId = '';
              if (hooks.onEditBookmark) {
                hooks.onEditBookmark({
                  id: bmKey,
                  mesId: bm.mesId,
                  stamp: bm.stamp || '',
                  title: titleIn.value,
                  snippet: noteIn.value
                });
              }
            });
            saveBmBtn.textContent = '保存批注';
            const cancelBmBtn = _btn(doc, actRow, 'okh-action-btn', '取消修改批注', function () {
              editingBookmarkId = '';
              syncStatus(status);
            });
            cancelBmBtn.textContent = '取消';
          }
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
      const wOn = !prefs || prefs.whisperEnabled !== false;
      whisperOnBtn.classList.toggle('on', wOn);
      whisperOffBtn.classList.toggle('on', !wOn);
      const wVis = Boolean(prefs && prefs.whisperVisible === true);
      whisperVisOnBtn.classList.toggle('on', wVis);
      whisperVisOffBtn.classList.toggle('on', !wVis);
      const sOn = !prefs || prefs.sparksEnabled !== false;
      sparksOnBtn.classList.toggle('on', sOn);
      sparksOffBtn.classList.toggle('on', !sOn);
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
      memFold.open = false;
      diaryFold.open = false;
      diaryFilterWho = '';
      consentPromptForced = false;
      diaryFeedbackEl.hidden = true;
      resumeFold.open = false;
      resumeFeedbackEl.hidden = true;
      memSearchInput.value = '';
      editingBookmarkId = '';
      latestProfile = null;
      if (storyBridgeCtrl) storyBridgeCtrl.reset();
      _closeMemoryEditor();
      _showMemFeedback('');
      detailWho = '';
      closePocket();
      switchTab(0);
    }

    function destroy() {
      closePocket();
      if (storyBridgeCtrl) storyBridgeCtrl.destroy();
      doc.removeEventListener('keydown', _onKeyDown, true);
      shade.remove();
      dock.remove();
      pocket.remove();
    }

    return {
      shade: shade,
      dock: dock,
      pocket: pocket,
      storyBridgeModal: storyBridgeCtrl ? storyBridgeCtrl.modalEl : null,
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
