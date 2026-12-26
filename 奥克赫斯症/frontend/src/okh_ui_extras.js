/**
 * @module      okh_ui_extras
 * @updated     2026-12-25 22:30
 * @status      active
 * @reason      1.1.0 扩展互动与视图模块：原生楼层折叠心声卡（免疫宿主净化）、高辨识 D93 起笔灵感条、怀表故事流转桥与尾声弹窗、D81 风景夹入回忆册及 D14/D99 历练亲近笔记
 * @deps        OKH.stage
 * @provides    { extractSparksFromText, extractWhisperFromText, syncFloorWhispers, clearFloorWhispers, createSparksBar, createStoryBridge, renderSelfAdventure, renderPersonProfile, renderSceneryCard }
 */
OKH.extras = (function () {
  'use strict';

  function _el(doc, parent, tag, cls, text) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  function _btn(doc, parent, cls, label, onClick) {
    const b = _el(doc, parent, 'button', cls);
    b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    b.onclick = onClick;
    return b;
  }

  const THOUGHT_STRIP_RE = /<(?:wave_plan|think|thinking|antThinking|thought|reasoning|scratchpad|inner_monologue|reflection|cot)\b[^>]*>[\s\S]*?(?:<\/(?:wave_plan|think|thinking|antThinking|thought|reasoning|scratchpad|inner_monologue|reflection|cot)\s*>|$)/gi;
  const SPARKS_CLOSED_RE = /<okh_sparks\b[^>]*>([\s\S]*?)<\/okh_sparks\s*>/gi;
  const WHISPER_CLOSED_RE = /<okh_whisper\b[^>]*>([\s\S]*?)<\/okh_whisper\s*>/gi;
  const WHISPER_OPEN_RE = /<okh_whisper\b[^>]*>([\s\S]*)$/i;
  const WHISPER_SPEAKER_RE = /^\*{0,2}([^：:*\r\n]{1,12})\*{0,2}[ \t\u3000]*[：:][ \t\u3000]*([\s\S]+)$/;
  const NON_WHISPER_SPK_RE = /^(?:她|他|它|我|你|您|众人|旁白|对方|声音|心声|独白|此刻|刚才|当下|承上|启下|接下来|注意|提示|心里|心想|暗想)$/;

  function extractSparksFromText(rawText) {
    if (!rawText || typeof rawText !== 'string') return [];
    const clean = rawText.replace(THOUGHT_STRIP_RE, '');
    let lastInner = '';
    SPARKS_CLOSED_RE.lastIndex = 0;
    let m = null;
    while ((m = SPARKS_CLOSED_RE.exec(clean)) !== null) if (m[1]) lastInner = m[1];
    if (!lastInner) return [];
    const lines = lastInner.replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    for (let i = 0; i < lines.length && out.length < 3; i++) {
      const cleaned = lines[i].trim().replace(/^(?:[-*•·✦▪▫]+|\d+[.)、．])\s*/, '').replace(/^\[[^\]]{1,8}\]\s*/, '').trim();
      if (cleaned.length < 2) continue;
      const clipped = cleaned.slice(0, 64);
      if (out.indexOf(clipped) < 0) out.push(clipped);
    }
    return out;
  }

  function extractWhisperFromText(rawText, assets) {
    if (!rawText || typeof rawText !== 'string' || rawText.indexOf('okh_whisper') < 0) return null;
    const clean = rawText.replace(THOUGHT_STRIP_RE, '');
    let inner = '';
    let streaming = false;
    WHISPER_CLOSED_RE.lastIndex = 0;
    let m = null;
    while ((m = WHISPER_CLOSED_RE.exec(clean)) !== null) {
      const t = (m[1] || '').trim();
      if (t) inner = t;
    }
    if (!inner) {
      const om = WHISPER_OPEN_RE.exec(clean);
      if (!om) return null;
      const tail = (om[1] || '').replace(/<(?:okh_sparks|UpdateVariable|status_bar|JSONPatch)\b[\s\S]*$/i, '').trim();
      if (tail.length <= 8) return null;
      inner = tail;
      streaming = true;
    }
    const lines = inner.replace(/\r\n?/g, '\n').split('\n');
    const entries = [];
    const speakers = [];
    const seenSpk = Object.create(null);
    let cur = null;
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i].trim();
      if (!ln) continue;
      const sm = WHISPER_SPEAKER_RE.exec(ln);
      let spkCode = '';
      let spkName = '';
      let body = ln;
      if (sm) {
        const cand = sm[1].trim();
        const code = (assets && typeof assets.speakerCodeOf === 'function') ? assets.speakerCodeOf(cand) : '';
        const isPlainName = !code && !NON_WHISPER_SPK_RE.test(cand) && /^[\u4e00-\u9fa5A-Za-z·]{1,4}$/.test(cand) && !/[心里觉得想看说问道]/.test(cand);
        if (code || isPlainName) {
          spkCode = code || '';
          spkName = (code && assets && assets.info && assets.info(code) && assets.info(code).name) || cand;
          body = sm[2].trim();
        }
      }
      if (spkName) {
        cur = { code: spkCode, name: spkName, text: body };
        entries.push(cur);
        const key = spkCode || spkName;
        if (!seenSpk[key]) {
          seenSpk[key] = 1;
          speakers.push({ code: spkCode, name: spkName, avatar: (spkCode && assets && typeof assets.avatar === 'function') ? assets.avatar(spkCode, '') : '' });
        }
      } else if (cur) {
        cur.text += '\n' + ln;
      } else {
        cur = { code: '', name: '', text: ln };
        entries.push(cur);
      }
    }
    return entries.length ? { raw: inner, streaming: streaming, speakers: speakers, entries: entries } : null;
  }

  function _findWhisperCard(hostParent) {
    if (!hostParent || !hostParent.children) return null;
    for (let i = 0; i < hostParent.children.length; i++) {
      const c = hostParent.children[i];
      if (c && c.nodeType === 1 && c.getAttribute && c.getAttribute('data-okh-whisper') !== null) return c;
    }
    return null;
  }

  function syncFloorWhispers(doc, chatEl, rawChat, assets, openStateMap) {
    if (!doc || !chatEl || typeof chatEl.querySelectorAll !== 'function') return;
    const openMap = openStateMap || new Map();
    const mesNodes = chatEl.querySelectorAll('.mes');
    for (let i = 0; i < mesNodes.length; i++) {
      const mesEl = mesNodes[i];
      const mesText = mesEl.querySelector ? mesEl.querySelector('.mes_text') : null;
      const hostParent = (mesText && mesText.parentNode) ? mesText.parentNode : mesEl;
      const existing = _findWhisperCard(hostParent);
      const mesIdRaw = mesEl.getAttribute ? mesEl.getAttribute('mesid') : null;
      const isAssistant = mesEl.getAttribute('is_user') !== 'true' && mesEl.getAttribute('is_system') !== 'true' && mesEl.offsetParent !== null;
      const key = (mesIdRaw !== null && mesIdRaw !== '' && /^\d+$/.test(mesIdRaw.trim())) ? mesIdRaw.trim() : '';
      let parsed = null;
      if (isAssistant && key && Array.isArray(rawChat)) {
        const msg = rawChat[Number(key)];
        if (msg && !msg.is_user && typeof msg.mes === 'string' && msg.mes.indexOf('okh_whisper') >= 0) {
          parsed = extractWhisperFromText(msg.mes, assets);
        }
      }
      if (!parsed) {
        if (existing && existing.remove) existing.remove();
        if (key && openMap.delete) openMap.delete(key);
        continue;
      }
      const isOpen = Boolean(openMap.get && openMap.get(key));
      const avaSig = parsed.speakers.map(function (s) { return (s.code || s.name) + ':' + (s.avatar ? s.avatar.length : 0); }).join(',');
      const sig = key + '|' + (isOpen ? '1' : '0') + '|' + avaSig + '|' + parsed.raw;
      if (existing && existing.getAttribute('data-okh-whisper') === key && existing.getAttribute('data-okh-sig') === sig && (!mesText || mesText.nextSibling === existing)) continue;

      const card = existing || _el(doc, null, 'div', 'okh-whisper-card');
      card.className = 'okh-whisper-card' + (isOpen ? ' is-open' : '');
      card.setAttribute('data-okh-whisper', key);
      card.setAttribute('data-okh-sig', sig);
      card.replaceChildren();

      const namesStr = parsed.speakers.map(function (s) { return s.name; }).join(' / ');
      const titleStr = namesStr ? ('✦ 此刻心声 · ' + namesStr) : '✦ 此刻心声';
      const headBtn = _btn(doc, card, 'okh-whisper-head', titleStr, null);
      headBtn.setAttribute('aria-expanded', String(isOpen));
      const meta = _el(doc, headBtn, 'span', 'okh-whisper-meta');
      for (let s = 0; s < parsed.speakers.length && s < 2; s++) {
        const sp = parsed.speakers[s];
        if (!sp.avatar) continue;
        const dot = _el(doc, meta, 'span', 'okh-whisper-ava');
        if (sp.code) dot.setAttribute('data-who', sp.code);
        dot.style.backgroundImage = 'url("' + sp.avatar + '")';
      }
      _el(doc, meta, 'span', 'okh-whisper-title', titleStr);
      const hintEl = _el(doc, headBtn, 'span', 'okh-whisper-hint', isOpen ? '收起心声 ⌄' : '点击展开心声 ›');
      const panel = _el(doc, card, 'div', 'okh-whisper-panel');
      panel.hidden = !isOpen;
      for (let e = 0; e < parsed.entries.length; e++) {
        const ent = parsed.entries[e];
        const seg = _el(doc, panel, 'div', 'okh-whisper-seg');
        if (ent.code) seg.setAttribute('data-who', ent.code);
        if (ent.name) _el(doc, seg, 'span', 'okh-whisper-who', ent.name);
        _el(doc, seg, 'p', 'okh-whisper-text', ent.text);
      }
      headBtn.onclick = function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        const nextOpen = !Boolean(openMap.get && openMap.get(key));
        if (openMap.set) openMap.set(key, nextOpen);
        card.classList.toggle('is-open', nextOpen);
        headBtn.setAttribute('aria-expanded', String(nextOpen));
        hintEl.textContent = nextOpen ? '收起心声 ⌄' : '点击展开心声 ›';
        panel.hidden = !nextOpen;
        card.setAttribute('data-okh-sig', key + '|' + (nextOpen ? '1' : '0') + '|' + avaSig + '|' + parsed.raw);
      };
      if (mesText && mesText.parentNode) {
        if (mesText.nextSibling !== card) hostParent.insertBefore(card, mesText.nextSibling);
      } else if (card.parentNode !== hostParent) {
        hostParent.appendChild(card);
      }
    }
  }

  function clearFloorWhispers(doc, chatEl, openStateMap) {
    const scope = chatEl || (doc && doc.body);
    if (scope && typeof scope.querySelectorAll === 'function') {
      const cards = scope.querySelectorAll('.okh-whisper-card');
      for (let i = 0; i < cards.length; i++) if (cards[i] && cards[i].remove) cards[i].remove();
      const mesList = scope.querySelectorAll('.mes');
      for (let m = 0; m < mesList.length; m++) {
        const mt = mesList[m].querySelector ? mesList[m].querySelector('.mes_text') : null;
        const card = _findWhisperCard((mt && mt.parentNode) ? mt.parentNode : mesList[m]);
        if (card && card.remove) card.remove();
      }
    }
    if (openStateMap && typeof openStateMap.clear === 'function') openStateMap.clear();
  }

  function createSparksBar(win, doc, hooks) {
    const root = _el(doc, null, 'div', 'okh-sparks-bar');
    root.id = 'okh-sparks-bar';
    root.hidden = true;
    const headRow = _el(doc, root, 'div', 'okh-sparks-head');
    const toggleBtn = _btn(doc, headRow, 'okh-sparks-toggle', '展开或收起可选起笔灵感', function () { open = !open; _render(); });
    toggleBtn.setAttribute('aria-expanded', 'false');
    const undoBtn = _btn(doc, headRow, 'okh-sparks-undo', '撤回刚才填入的灵感起笔', function () { undo(); });
    undoBtn.textContent = '撤回填入';
    undoBtn.hidden = true;
    const listBox = _el(doc, root, 'div', 'okh-sparks-list');
    listBox.hidden = true;

    let open = false, enabled = true, sparks = [], undoPrevValue = null, undoAppliedValue = null, mounted = false, pulseTimer = 0;

    function _ensureMounted() {
      const sendForm = doc.getElementById ? doc.getElementById('send_form') : null;
      const ta = doc.getElementById ? doc.getElementById('send_textarea') : null;
      if (mounted && root.isConnected && !(root.classList.contains('is-float') && (sendForm || ta))) return;
      if (sendForm && sendForm.parentNode) {
        root.classList.remove('is-float');
        sendForm.parentNode.insertBefore(root, sendForm);
        mounted = true;
        return;
      }
      const taWrap = ta && ((ta.closest && ta.closest('form, #form_sheld, [class*="send_form"], [class*="input-bar"], [class*="composer"]')) || ta.parentNode);
      if (taWrap && taWrap.parentNode && taWrap !== doc.body) {
        root.classList.remove('is-float');
        taWrap.parentNode.insertBefore(root, taWrap);
        mounted = true;
        return;
      }
      if (doc.body) {
        root.classList.add('is-float');
        doc.body.appendChild(root);
        mounted = true;
      }
    }

    function _getTextarea() { return doc.getElementById ? doc.getElementById('send_textarea') : null; }
    function _dispatchInput(ta) {
      try { ta.dispatchEvent(new win.Event('input', { bubbles: true })); } catch (err) {
        if (typeof ta.dispatchEvent === 'function') ta.dispatchEvent({ type: 'input', target: ta });
      }
    }

    function applySpark(text) {
      if (!text) return false;
      const ta = _getTextarea();
      if (!ta) { if (hooks && hooks.onApplySparkFallback) hooks.onApplySparkFallback(text); return false; }
      const prev = typeof ta.value === 'string' ? ta.value : '';
      const next = prev ? (prev.replace(/\s+$/, '') + '\n' + text) : text;
      undoPrevValue = prev;
      undoAppliedValue = next;
      ta.value = next;
      _dispatchInput(ta);
      if (typeof ta.focus === 'function') ta.focus({ preventScroll: true });
      _render();
      return true;
    }

    function undo() {
      if (undoPrevValue === null) return false;
      const ta = _getTextarea();
      if (!ta) { undoPrevValue = null; undoAppliedValue = null; _render(); return false; }
      ta.value = undoPrevValue;
      undoPrevValue = null;
      undoAppliedValue = null;
      _dispatchInput(ta);
      if (typeof ta.focus === 'function') ta.focus({ preventScroll: true });
      _render();
      return true;
    }

    function _triggerPulse() {
      if (pulseTimer && win.clearTimeout) win.clearTimeout(pulseTimer);
      root.classList.remove('is-fresh');
      root.classList.add('is-fresh');
      if (win.setTimeout) pulseTimer = win.setTimeout(function () { pulseTimer = 0; root.classList.remove('is-fresh'); }, 1500);
    }

    function _render() {
      const showBar = Boolean(enabled && sparks.length > 0);
      if (showBar) _ensureMounted();
      root.hidden = !showBar;
      if (!showBar) { open = false; listBox.hidden = true; toggleBtn.setAttribute('aria-expanded', 'false'); undoBtn.hidden = true; return; }
      root.classList.toggle('is-open', open);
      toggleBtn.setAttribute('aria-expanded', String(open));
      toggleBtn.replaceChildren();
      if (open) {
        _el(doc, toggleBtn, 'span', 'okh-sparks-badge', '✦ 起笔灵感 · 收起');
      } else {
        _el(doc, toggleBtn, 'span', 'okh-sparks-badge', '✦ 起笔灵感 (' + sparks.length + ')');
        const first = String(sparks[0] || '');
        const preview = first.length > 16 ? (first.slice(0, 16) + '…') : first;
        if (preview) _el(doc, toggleBtn, 'span', 'okh-sparks-preview', '「' + preview + '」 · 点此展开');
      }
      const ta = _getTextarea();
      const canUndo = Boolean(undoPrevValue !== null && (!ta || ta.value === undoAppliedValue));
      if (!canUndo && undoPrevValue !== null && ta && ta.value !== undoAppliedValue) { undoPrevValue = null; undoAppliedValue = null; }
      undoBtn.hidden = !canUndo;
      listBox.hidden = !open;
      listBox.replaceChildren();
      if (open) {
        _el(doc, listBox, 'small', 'okh-sparks-tip', '点选填入草稿，可编辑可撤回，不自动发送');
        for (let i = 0; i < sparks.length; i++) {
          const line = sparks[i];
          const chip = _btn(doc, listBox, 'okh-spark-chip', '填入起笔：' + line, function () { applySpark(line); });
          _el(doc, chip, 'span', 'okh-spark-num', String(i + 1));
          _el(doc, chip, 'span', 'okh-spark-txt', line);
        }
      }
    }

    function sync(nextSparks, nextEnabled) {
      const arr = Array.isArray(nextSparks) ? nextSparks.slice(0, 3) : [];
      const en = nextEnabled !== false;
      const listChanged = arr.join('\n') !== sparks.join('\n');
      const sigChanged = listChanged || en !== enabled;
      if (listChanged) { open = false; undoPrevValue = null; undoAppliedValue = null; }
      sparks = arr;
      enabled = en;
      if (sigChanged || !mounted) {
        _render();
        if (listChanged && enabled && sparks.length > 0) _triggerPulse();
      }
    }

    function reset() {
      if (pulseTimer && win.clearTimeout) { win.clearTimeout(pulseTimer); pulseTimer = 0; }
      open = false; sparks = []; undoPrevValue = null; undoAppliedValue = null;
      root.classList.remove('is-fresh');
      _render();
    }
    function destroy() { reset(); if (root.remove) root.remove(); mounted = false; }
    return { root: root, sync: sync, applySpark: applySpark, undo: undo, isOpen: function () { return open; }, reset: reset, destroy: destroy };
  }

  function createStoryBridge(win, doc, hooks) {
    const ICONS = (OKH.stage && OKH.stage.ICONS) || { close: '×' };
    const cardEl = _el(doc, null, 'div', 'okh-stat-card okh-story-bridge');
    cardEl.hidden = true;
    const modalEl = _el(doc, null, 'div', 'okh-epilogue-mask');
    modalEl.id = 'okh-epilogue-modal';
    modalEl.hidden = true;
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    const modalBox = _el(doc, modalEl, 'div', 'okh-epilogue-dialog');
    const modalHead = _el(doc, modalBox, 'div', 'okh-epilogue-head');
    const modalTitle = _el(doc, modalHead, 'h3', '', '');
    const modalCloseBtn = _btn(doc, modalHead, 'okh-round', '关闭说明', closeModal);
    modalCloseBtn.innerHTML = ICONS.close;
    const modalBody = _el(doc, modalBox, 'p', 'okh-epilogue-body', '');
    const modalPause = _el(doc, modalBox, 'p', 'okh-note', '');
    const modalActions = _el(doc, modalBox, 'div', 'okh-self-actions okh-mem-actions');
    const modalSwitchBtn = _btn(doc, modalActions, 'okh-action-btn okh-gold-btn', '切换暂停续玩', function () {
      if (!latestBridge || !latestBridge.epilogue || !hooks.onRunCommand) return;
      const res = hooks.onRunCommand('epilogue_switch', { targetRealm: latestBridge.epilogue.otherRealm });
      if (res && res.ok) closeModal();
    });
    const modalDismissBtn = _btn(doc, modalActions, 'okh-action-btn', '留在这里继续', closeModal);
    modalDismissBtn.textContent = '留在这里继续';
    modalEl.addEventListener('click', function (ev) { if (ev.target === modalEl) closeModal(); });

    let latestBridge = null, arrivalPref = 'next_morning', feedbackText = '', autoShownChatKey = '';
    function openModal() { if (latestBridge && latestBridge.epilogue && latestBridge.epilogue.ready) modalEl.hidden = false; }
    function closeModal() { modalEl.hidden = true; }
    function _runCmd(cmd, payload) {
      if (!hooks || typeof hooks.onRunCommand !== 'function') return;
      const res = hooks.onRunCommand(cmd, payload || {});
      if (res && res.bridge && typeof res.bridge === 'object') latestBridge = res.bridge;
      feedbackText = (res && (res.message || res.reason)) || (res && res.ok ? '已完成操作。' : '');
      _render();
    }

    function _render() {
      cardEl.replaceChildren();
      if (!latestBridge || !latestBridge.unlocked) { cardEl.hidden = true; modalEl.hidden = true; return; }
      cardEl.hidden = false;
      const echo = latestBridge.echo || null;
      if (echo && !latestBridge.unlinked) {
        const sec = _el(doc, cardEl, 'div', 'okh-sb-sec' + (echo.emergency ? ' is-urgent' : ''));
        if (echo.emergency && echo.emergencyLabel) _el(doc, sec, 'b', 'okh-sb-urgent', echo.emergencyLabel);
        if (echo.available) {
          const btn = _btn(doc, sec, 'okh-action-btn' + (echo.emergency ? ' okh-gold-btn' : ''), echo.label || '查看', function () { _runCmd('listen_echo', {}); });
          btn.textContent = (echo.label || '查看') + (echo.pendingCount > 0 ? ('（' + echo.pendingCount + '）') : '');
        } else if (echo.emptyLabel) _el(doc, sec, 'p', 'okh-note', echo.emptyLabel);
      }
      const shift = latestBridge.shift || null;
      if (shift && shift.unlocked && !latestBridge.unlinked) {
        const sec = _el(doc, cardEl, 'div', 'okh-sb-sec');
        const arrLabels = shift.arrivalLabels;
        if (arrLabels && typeof arrLabels === 'object') {
          const keys = Object.keys(arrLabels);
          if (keys.length > 1) {
            if (keys.indexOf(arrivalPref) < 0) arrivalPref = keys[0];
            const segRow = _el(doc, sec, 'div', 'okh-seg okh-sb-arr');
            for (let i = 0; i < keys.length; i++) {
              const k = keys[i], lbl = String(arrLabels[k] || k);
              const ab = _btn(doc, segRow, k === arrivalPref ? 'on' : '', lbl, function () { arrivalPref = k; _render(); });
              ab.textContent = lbl;
            }
          }
        }
        const sBtn = _btn(doc, sec, 'okh-action-btn okh-gold-btn', shift.label || '触发', function () {
          _runCmd('watch_shift', { arrivalMode: arrivalPref, arrivalPref: arrivalPref, targetBusyNight: arrivalPref === 'keep_night' });
        });
        sBtn.textContent = shift.label || '触发';
        sBtn.disabled = !Boolean(shift.canShiftNow);
        if (!shift.canShiftNow && shift.blockReason) _el(doc, sec, 'p', 'okh-note', shift.blockReason);
      }
      if (latestBridge.unlinked && latestBridge.watchStillNote) _el(doc, cardEl, 'p', 'okh-sb-still', latestBridge.watchStillNote);
      const ep = latestBridge.epilogue || null;
      if (ep && ep.ready) {
        const sec = _el(doc, cardEl, 'div', 'okh-sb-sec okh-sb-epilogue');
        if (ep.pausedOtherText) _el(doc, sec, 'p', 'okh-note', ep.pausedOtherText);
        const acts = _el(doc, sec, 'div', 'okh-self-actions okh-mem-actions');
        const swBtn = _btn(doc, acts, 'okh-action-btn okh-gold-btn', ep.switchLabel || '切换', function () { _runCmd('epilogue_switch', { targetRealm: ep.otherRealm }); });
        swBtn.textContent = ep.switchLabel || '切换';
        const infoBtn = _btn(doc, acts, 'okh-action-btn', ep.title || '说明', openModal);
        infoBtn.textContent = ep.title || '查看说明';
        modalTitle.textContent = ep.title || '';
        modalBody.textContent = ep.body || '';
        modalPause.textContent = [ep.pausedOtherText, ep.pauseNote].filter(Boolean).join(' ');
        modalSwitchBtn.textContent = ep.switchLabel || '切换';
      }
      if (feedbackText) _el(doc, cardEl, 'p', 'okh-mem-feedback', feedbackText);
    }

    function sync(bridge, chatKey) {
      latestBridge = (bridge && typeof bridge === 'object') ? bridge : null;
      _render();
      if (latestBridge && latestBridge.unlocked && latestBridge.epilogue && latestBridge.epilogue.ready) {
        const ck = String(chatKey || 'default');
        if (autoShownChatKey !== ck) { autoShownChatKey = ck; openModal(); }
      }
    }
    function reset() { latestBridge = null; feedbackText = ''; autoShownChatKey = ''; closeModal(); _render(); }
    function destroy() { reset(); if (cardEl.remove) cardEl.remove(); if (modalEl.remove) modalEl.remove(); }
    return { cardEl: cardEl, modalEl: modalEl, sync: sync, openModal: openModal, closeModal: closeModal, reset: reset, destroy: destroy };
  }

  function _normalizeEntries(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) {
      return raw.map(function (it) {
        if (typeof it === 'string') return it.trim();
        return (it && typeof it === 'object') ? String(it.text || it.name || it.label || it.desc || '').trim() : '';
      }).filter(Boolean);
    }
    if (typeof raw === 'object') {
      return Object.keys(raw).map(function (k) {
        const v = raw[k];
        return !v ? '' : (typeof v === 'string' ? v.trim() : String(v.text || v.desc || v.state || '').trim());
      }).filter(Boolean);
    }
    return [];
  }

  function renderSelfAdventure(doc, container, profile, assets) {
    if (!container) return;
    container.replaceChildren();
    const adv = (profile && profile.adventure && typeof profile.adventure === 'object') ? profile.adventure : null;
    if (!adv) { container.hidden = true; return; }
    const injuries = [];
    if (Array.isArray(adv.injuries)) {
      adv.injuries.forEach(function (it) {
        const s = typeof it === 'string' ? it.trim() : String((it && (it.text || it.desc)) || '').trim();
        if (s) injuries.push(s);
      });
    } else if (adv.injuries && typeof adv.injuries === 'object') {
      Object.keys(adv.injuries).forEach(function (k) {
        const raw = adv.injuries[k];
        const s = typeof raw === 'string' ? raw.trim() : String((raw && (raw.text || raw.desc)) || '').trim();
        if (!s) return;
        const whoName = (k === 'self' || k === 'user') ? '自身' : ((assets && assets.info && assets.info(k) && assets.info(k).name) || k);
        injuries.push(whoName + '：' + s);
      });
    }
    const skills = _normalizeEntries(adv.skills);
    const certs = _normalizeEntries(adv.certs);
    if (!injuries.length && !skills.length && !certs.length) { container.hidden = true; return; }
    container.hidden = false;
    const top = _el(doc, container, 'div', 'okh-stat-top');
    _el(doc, top, 'span', 'okh-stat-k', '历练与状态');
    _el(doc, top, 'strong', 'okh-stat-v', (injuries.length + skills.length + certs.length) + ' 项');
    function addGroup(label, items, isWarn) {
      if (!items.length) return;
      const g = _el(doc, container, 'div', 'okh-prof-group');
      _el(doc, g, 'small', 'okh-sf-head', label);
      const chips = _el(doc, g, 'div', 'okh-prof-chips');
      for (let i = 0; i < items.length; i++) _el(doc, chips, 'span', 'okh-prof-chip' + (isWarn ? ' is-warn' : ''), items[i]);
    }
    addGroup('负伤与体况', injuries, true);
    addGroup('习得技艺', skills, false);
    addGroup('凭证与历练', certs, false);
  }

  function renderPersonProfile(doc, parent, who, profile) {
    if (!parent || !who || !profile || typeof profile !== 'object') return;
    const notes = _normalizeEntries(profile.intimacy && profile.intimacy[who]);
    let injuryText = '';
    const advInj = profile.adventure && profile.adventure.injuries;
    if (advInj && typeof advInj === 'object' && !Array.isArray(advInj) && advInj[who]) {
      const v = advInj[who];
      injuryText = typeof v === 'string' ? v.trim() : String((v && (v.text || v.desc)) || '').trim();
    }
    if (injuryText) {
      const card = _el(doc, parent, 'div', 'okh-stat-card okh-injury-card');
      const top = _el(doc, card, 'div', 'okh-stat-top');
      _el(doc, top, 'span', 'okh-stat-k', '负伤与体况');
      _el(doc, top, 'strong', 'okh-stat-v', '需留意');
      _el(doc, card, 'p', 'okh-stat-sub', injuryText);
    }
    if (notes.length) {
      const fold = _el(doc, parent, 'details', 'okh-fold-card okh-intimacy-fold');
      const sum = _el(doc, fold, 'summary');
      _el(doc, sum, 'span', 'okh-stat-k', '亲近与身体笔记');
      _el(doc, sum, 'strong', 'okh-stat-v', notes.length + ' 则');
      const list = _el(doc, fold, 'div', 'okh-record-list');
      for (let i = 0; i < notes.length; i++) _el(doc, list, 'p', 'okh-record-entry', notes[i]);
    }
  }

  function renderSceneryCard(doc, parent, sc, opts) {
    const o = opts || {};
    const wrap = _el(doc, parent, 'div', 'okh-scene-card okh-scenery-item' + (o.isCover ? ' on' : ''));
    if (o.bgUrl) wrap.style.setProperty('--okh-card-bg', 'url("' + o.bgUrl + '")');
    const infoBox = _el(doc, wrap, 'div', 'okh-scenery-meta');
    _el(doc, infoBox, 'b', '', sc.place);
    _el(doc, infoBox, 'small', '', o.isCover ? '当前内盖' : sc.label);
    const acts = _el(doc, wrap, 'div', 'okh-scenery-acts');
    const covBtn = _btn(doc, acts, 'okh-scenery-btn' + (o.isCover ? ' on' : ''), sc.place + ' 设为怀表内盖', function () { if (o.onSelectCover) o.onSelectCover(); });
    covBtn.textContent = o.isCover ? '已设内盖' : '设为内盖';
    const clipBtn = _btn(doc, acts, 'okh-scenery-btn' + (o.isClipped ? ' on' : ''), sc.place + ' 夹入回忆册', function () { if (o.onClipScenery) o.onClipScenery(sc); });
    clipBtn.textContent = o.isClipped ? '已夹入' : '夹入回忆册';
    return wrap;
  }

  return {
    extractSparksFromText: extractSparksFromText,
    extractWhisperFromText: extractWhisperFromText,
    syncFloorWhispers: syncFloorWhispers,
    clearFloorWhispers: clearFloorWhispers,
    createSparksBar: createSparksBar,
    createStoryBridge: createStoryBridge,
    renderSelfAdventure: renderSelfAdventure,
    renderPersonProfile: renderPersonProfile,
    renderSceneryCard: renderSceneryCard
  };
})();
